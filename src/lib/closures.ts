// Motor case closures held by shear joints: a lock ring in matching grooves, radial pins through the case wall, and a
// threaded closure. Each joint carries the pressure end load over the seal diameter. Every check is a stress per unit
// of chamber pressure, so the tool can show it at MEOP and then at proof (against yield) and design burst (against
// ultimate), with the fitting factor on both. Units: MPa, mm, N. Shown and derived on /motor/closures/. Screening only.
import { internalShearArea, externalShearArea } from './threads.ts';

export interface JointMaterial { uts: number; yield: number }

/** End load on a closure sealed at diameter ds, N (p in MPa). */
export const endLoad = (p: number, ds: number) => (p * Math.PI * ds * ds) / 4;

/** Screening allowables: shear ultimate 0.6·Ftu, shear yield 0.577·Fty (von Mises). */
export const shearAllow = (m: JointMaterial) => ({ u: 0.6 * m.uts, y: 0.577 * m.yield });
/** Flat bearing of a ring on a groove face: Ftu and Fty (no credit for confinement). */
export const flatBearingAllow = (m: JointMaterial) => ({ u: m.uts, y: m.yield });
/**
 * Bearing of a pin in a hole, from the usual ratios of MMPDS bearing to tensile values: Fbru ≈ 1.5·Ftu and
 * Fbry ≈ 1.4·Fty at e/D = 1.5, rising to 1.9·Ftu and 1.7·Fty at e/D = 2 (linear between, held outside).
 */
export function pinBearingAllow(m: JointMaterial, eOverD: number) {
  const k = Math.min(1, Math.max(0, (eOverD - 1.5) / 0.5));
  return { u: m.uts * (1.5 + 0.4 * k), y: m.yield * (1.4 + 0.3 * k) };
}
const vonMises = (a: number, h: number) => Math.sqrt(a * a - a * h + h * h);

/**
 * One check of a joint: its stress per MPa of chamber pressure (so stress = s·p) and its allowables. The margin at
 * a pressure p with the fitting factor ff is allowable / (s·p·ff) − 1.
 */
export interface Check { key: string; label: string; part: string; s: number; allow: { u: number; y: number } }

/** Margins of safety of each check, at proof (yield) and design burst (ultimate). Factors null → margins null. */
export function margins(checks: Check[], meop: number, f: { proof: number | null; burst: number | null; fitting: number | null }) {
  const ok = f.proof !== null && f.burst !== null && f.fitting !== null;
  const rows = checks.map((c) => ({
    ...c,
    atMeop: c.s * meop,
    msProof: ok ? c.allow.y / (c.s * meop * f.proof! * f.fitting!) - 1 : null,
    msBurst: ok ? c.allow.u / (c.s * meop * f.burst! * f.fitting!) - 1 : null,
  }));
  const minOf = (r: (typeof rows)[number]) => Math.min(r.msProof ?? Infinity, r.msBurst ?? Infinity);
  const governing = ok ? rows.reduce((a, b) => (minOf(b) < minOf(a) ? b : a)) : null;
  return { rows, governing, ms: governing ? minOf(governing) : null };
}

export interface CaseJoint {
  ds: number; // seal diameter, mm: the pressure acts inside it
  D: number; // case bore at the joint, mm (the closure fits in it)
  t: number; // case wall at the joint (the joint ring), mm
  caseMat: JointMaterial; closureMat: JointMaterial;
}

/**
 * Lock ring (shear ring, segmented key or inserted wire) in a groove of depth g1 in the case bore and g2 in the closure.
 * h is the axial height of the ring, L the case land from the groove to the end of the case, L2 the closure land on
 * the pressure side of its groove. The net section takes the gas pressure at the groove: conservative when the seal is
 * on the pressure side of the ring.
 */
export function lockRing(j: CaseJoint & { h: number; g1: number; g2: number; L: number; L2: number; ringMat: JointMaterial }) {
  const P = endLoad(1, j.ds); // N per MPa
  const R = j.D / 2;
  const axialArea = (Math.PI / 4) * ((j.D + 2 * j.t) ** 2 - (j.D + 2 * j.g1) ** 2);
  const sA = P / axialArea, sH = (R + j.g1) / (j.t - j.g1); // per MPa: axial and hoop at the groove
  const checks: Check[] = [
    { key: 'ring', label: 'Ring shear', part: 'ring', s: P / (Math.PI * j.D * j.h), allow: shearAllow(j.ringMat) },
    { key: 'bc', label: 'Groove bearing, case', part: 'case', s: P / (Math.PI * j.g1 * (j.D + j.g1)), allow: flatBearingAllow(j.caseMat) },
    { key: 'bk', label: 'Groove bearing, closure', part: 'closure', s: P / (Math.PI * j.g2 * (j.D - j.g2)), allow: flatBearingAllow(j.closureMat) },
    { key: 'lc', label: 'Land shear-out, case', part: 'case', s: P / (Math.PI * (j.D + 2 * j.g1) * j.L), allow: shearAllow(j.caseMat) },
    { key: 'lk', label: 'Land shear-out, closure', part: 'closure', s: P / (Math.PI * (j.D - 2 * j.g2) * j.L2), allow: shearAllow(j.closureMat) },
    { key: 'net', label: 'Case net section at the groove', part: 'case', s: vonMises(sA, sH), allow: { u: j.caseMat.uts, y: j.caseMat.yield } },
  ];
  return { P, checks, valid: j.g1 < j.t && j.g2 < j.D / 2 && j.h > 0 && j.L > 0 && j.L2 > 0, sA, sH };
}

/**
 * Radial pins: n pins of diameter d through the case joint ring and the closure skirt (wall t2), in single shear. e and
 * e2 are the distances from the pin centres to the end of the case and of the skirt.
 */
export function radialPins(j: CaseJoint & { n: number; d: number; e: number; t2: number; e2: number; pinMat: JointMaterial }) {
  const P = endLoad(1, j.ds), V = P / j.n; // per pin, N per MPa
  const Dm = j.D + j.t, pitch = (Math.PI * Dm) / j.n;
  const sA = P / ((Math.PI * Dm - j.n * j.d) * j.t); // axial, across the row of holes
  const sH = ((j.D / 2) / j.t) * (pitch / Math.max(pitch - j.d, 1e-9)); // hoop in the ligaments between holes
  const checks: Check[] = [
    { key: 'pin', label: 'Pin shear', part: 'pin', s: V / ((Math.PI * j.d * j.d) / 4), allow: shearAllow(j.pinMat) },
    { key: 'bc', label: 'Bearing, case', part: 'case', s: V / (j.d * j.t), allow: pinBearingAllow(j.caseMat, j.e / j.d) },
    { key: 'bk', label: 'Bearing, closure skirt', part: 'closure', s: V / (j.d * j.t2), allow: pinBearingAllow(j.closureMat, j.e2 / j.d) },
    { key: 'sc', label: 'Shear-out, case', part: 'case', s: V / (2 * (j.e - j.d / 2) * j.t), allow: shearAllow(j.caseMat) },
    { key: 'sk', label: 'Shear-out, closure skirt', part: 'closure', s: V / (2 * (j.e2 - j.d / 2) * j.t2), allow: shearAllow(j.closureMat) },
    { key: 'net', label: 'Case net section at the pins', part: 'case', s: vonMises(sA, sH), allow: { u: j.caseMat.uts, y: j.caseMat.yield } },
  ];
  return { P, V, pitch, checks, valid: j.n >= 1 && j.d > 0 && j.e > j.d / 2 && j.e2 > j.d / 2 && pitch > j.d, sA, sH };
}

/**
 * Threaded closure: the case has the internal thread (major diameter dT, pitch P, 60° form), the closure the external
 * thread, engaged over Le. Basic-size stripping areas (FED-STD-H28 form). The case wall t is measured from the thread
 * major diameter outward. The 30° flanks also push the case outward with F·tan 30°: over the engagement that adds a
 * hoop stress F·tan 30° / (2π·Le·t), on top of the gas pressure (taken to reach the thread, which is conservative).
 */
export function threadedClosure(j: Omit<CaseJoint, 'D'> & { dT: number; pitch: number; Le: number }) {
  const P = endLoad(1, j.ds);
  const th = { d: j.dT, P: j.pitch, d2: j.dT - 0.649519 * j.pitch } as Parameters<typeof internalShearArea>[0];
  const aInt = internalShearArea(th, j.Le), aExt = externalShearArea(th, j.Le);
  const axialArea = (Math.PI / 4) * ((j.dT + 2 * j.t) ** 2 - j.dT ** 2);
  const sFlank = (P * Math.tan(Math.PI / 6)) / (2 * Math.PI * j.Le * j.t);
  const sA = P / axialArea, sH = (j.dT / 2) / j.t + sFlank;
  const checks: Check[] = [
    { key: 'tc', label: 'Thread shear, case (internal)', part: 'case', s: P / aInt, allow: shearAllow(j.caseMat) },
    { key: 'tk', label: 'Thread shear, closure (external)', part: 'closure', s: P / aExt, allow: shearAllow(j.closureMat) },
    { key: 'net', label: 'Case net section at the thread', part: 'case', s: vonMises(sA, sH), allow: { u: j.caseMat.uts, y: j.caseMat.yield } },
  ];
  // The internal minor diameter dT − 1.082532·P must be positive, or the stripping areas have no meaning.
  return { P, aInt, aExt, checks, sFlank, valid: j.pitch > 0 && j.Le > 0 && j.t > 0 && j.dT - 1.082532 * j.pitch > 0, threads: j.Le / j.pitch };
}

/**
 * A flat closure plate of the seal diameter under the chamber pressure, uniform load over the whole plate (Roark's
 * Formulas for Stress and Strain, Table 11.2, cases 10a and 10b). Simply supported: the peak stress is at the centre,
 * 3(3 + ν)·p·a²/(8t²). Clamped: at the edge, 3·p·a²/(4t²). a = ds/2. The bending stress is checked against Fty and Ftu,
 * with no credit for plastic bending.
 */
export function closurePlate(ds: number, tp: number, nu: number, edge: 'ss' | 'fixed', m: JointMaterial): Check {
  const a = ds / 2;
  const s = edge === 'fixed' ? (3 * a * a) / (4 * tp * tp) : (3 * (3 + nu) * a * a) / (8 * tp * tp);
  return { key: 'plate', label: `Closure plate bending, ${edge === 'fixed' ? 'clamped edge' : 'simply supported'}`, part: 'closure', s, allow: { u: m.uts, y: m.yield } };
}

// ---- The front end: lids, the flat end in one piece, the bolts of a flange and the end ring. The design game uses the same functions.

/** The thickness of a flat closure plate that just holds p (MPa) at a stress of `stress` (MPa): closurePlate() the other way round. A lid on a ring, a thread or pins can turn at its edge: 'ss'. */
export const plateThickness = (p: number, ds: number, stress: number, nu: number, edge: 'ss' | 'fixed' = 'ss') => (ds / 2) * Math.sqrt(((edge === 'fixed' ? 6 : 3 * (3 + nu)) * p) / (8 * stress));

/**
 * A dished lid, half an ellipsoid that curves outwards: the membrane stress of its crown, or of its rim round the axis if that is larger (AFFDL Stress Analysis Manual, table 8-1), times DISH_RIM.
 * depth: the height of the dish ÷ its radius; 0.5 is the usual 2:1 dish. DISH_RIM is an estimate of this site for the bending where the dish meets its rim: no source gives it.
 */
export const DISH_RIM = 1.25;
export function dishedLid(ds: number, t: number, m: JointMaterial, depth = 0.5): Check {
  return { key: 'dish', label: 'Dished lid', part: 'closure', s: (DISH_RIM * dishFactor(depth) * ds) / 2 / t, allow: { u: m.uts, y: m.yield } };
}
/** Stress of a dish ÷ (p·radius ÷ thickness): at the crown 1 ÷ (2·depth), round the rim 1 − 1 ÷ (2·depth²). */
export const dishFactor = (depth: number) => Math.max(1 / (2 * depth), Math.abs(1 - 1 / (2 * depth * depth)));
/** The thickness of a dished lid that just holds p at a stress of `stress`. */
export const dishedThickness = (p: number, ds: number, stress: number, depth = 0.5) => (p * DISH_RIM * dishFactor(depth) * ds) / 2 / stress;

/**
 * A flat end in one piece with the case (KAPL-M-LD-5, equations 9 to 14, for a Poisson's ratio of 0.3): tc is the wall of the case at the corner, tp the plate. M is the bending moment that the two give each other at
 * the corner, N·mm for each mm round, for 1 MPa. Three places: the case at the corner (bending and the pull along it), the centre of the plate, and its edge.
 * Limits: a thin elastic wall, longer than 4·√(a·tc) at that thickness. The stress peak in the inside corner is not in it.
 */
export function flatEnd(j: { ds: number; tc: number; tp: number; mat: JointMaterial }) {
  const { tc, tp } = j, a = j.ds / 2 + tc / 2, slim = a / tc, q = (tc / tp) ** 3, allow = { u: j.mat.uts, y: j.mat.yield };
  const M = (a * tc * (0.257 + 0.247 * slim ** 1.5 * q)) / (1 + 1.98 * Math.sqrt(slim) * q), edge = (6 * M) / tp ** 2;
  const checks: Check[] = [
    { key: 'corner', label: 'Case at the corner, bending and pull', part: 'case', s: (6 * M) / tc ** 2 + a / (2 * tc), allow },
    { key: 'centre', label: 'Flat end, centre', part: 'case', s: Math.abs(1.24 * (a / tp) ** 2 - edge), allow },
    { key: 'edge', label: 'Flat end, edge', part: 'case', s: edge, allow },
  ];
  return { M, a, checks, runout: 4 * Math.sqrt(a * tc), valid: j.ds > 0 && tc > 0 && tp > 0 && slim > 1 };
}
/** The thickness of a flat end and of the case at its corner, both the same, that just holds p at a stress of `stress`. The lightest pair is within a few per cent of equal. */
export function flatEndThickness(p: number, ds: number, stress: number) {
  const most = (t: number) => p * Math.max(...flatEnd({ ds, tc: t, tp: t, mat: { uts: 1, yield: 1 } }).checks.map((c) => c.s));
  let lo = 1e-4 * ds, hi = 0.45 * ds; for (let i = 0; i < 60; i++) { const t = (lo + hi) / 2; if (most(t) > stress) lo = t; else hi = t; }
  return hi;
}

/**
 * The bolts of a flange, n of stress area `area`, mm². The flange bends and prises the bolts, so each carries more than its share of the end load: `pry` times as much. A design review of one large bolted closure
 * (TID/SNA-2094) needed 1.6 to 2.1 times the plain share after the flange was improved, and 2.7 times before. FLANGE_PRY is the lower end of that: for a first size only.
 */
export const FLANGE_PRY = 1.6;
/**
 * The same for the narrow flange with flat faces of a small motor, where the bolts stand near the outside of the flange and the faces pivot on its outer edge: near the strength of the bolts each carried 2.2 to 2.5 times the plain
 * share in axisymmetric finite elements with contact (50 to 500 mm, 7 and 15 MPa). With 1.6 they stretch by 2 to 9% at the pressure that they are sized for, and the joint stands open.
 */
export const FLANGE_PRY_NARROW = 2.2;
/** The same at the nozzle end, where the closure is a stiff funnel and the nozzle takes a part of the load; `plate`: a closure that is a flat plate, for a submerged nozzle or several nozzles, bends more. From finite elements of this site (January 2027): with these the bolts stretch less than 1% at the design burst pressure. */
export const TAIL_PRY = { usual: 1.3, plate: 1.8 };
export function flangeBolts(j: { ds: number; n: number; area: number; boltMat: JointMaterial; pry?: number }): Check {
  return { key: 'bolts', label: 'Flange bolts', part: 'bolt', s: ((j.pry ?? FLANGE_PRY) * endLoad(1, j.ds)) / (j.n * j.area), allow: { u: j.boltMat.uts, y: j.boltMat.yield } };
}

/** Bolts of a size that fit round a flange on a case of diameter D, mm: 2.6 bolt diameters apart, so that a spanner gets to them, on a circle 1.2 bolt diameters outside the case. An even number. */
export const flangeRoom = (D: number, size: number) => 2 * Math.floor((Math.PI * (D + 2.4 * size)) / (2.6 * size) / 2);
/** How far a flange stands out from the case for bolts of that size, mm. `least`: what a small bolt still needs for the O-ring. */
export const flangeWide = (size: number, least = 0) => Math.max(2.25 * size, least + 1.4 * size);
/**
 * The row of bolts for a narrow flange that has to hold p, MPa: of the sizes of which enough fit, the one with the lightest flange. Two sizes lie close together, so a little more pressure can take the row from 26 of M10 to 20 of M12. A player may set the
 * size (one in the list) or the number `n`. `fits`: whether as many as it takes, or as were asked for, have room. `p`: what the row holds.
 */
export function flangeRow(j: { D: number; ds: number; p: number; bolts: { size: number; area: number; uts: number }[]; least?: number; n?: number }): { n: number; size: number; wide: number; fits: boolean; p: number } {
  const all = j.bolts.map((b) => { const s = flangeBolts({ ds: j.ds, n: 1, area: b.area, boltMat: { uts: b.uts, yield: 0.9 * b.uts }, pry: FLANGE_PRY_NARROW }).s, need = Math.max(8, 2 * Math.ceil((j.p * s) / b.uts / 2)), room = flangeRoom(j.D, b.size), wide = flangeWide(b.size, j.least); return { ...b, s, need, room, wide, heavy: ((j.D / 2 + wide) ** 2 - (j.ds / 2) ** 2) * b.size }; });
  const ok = all.filter((b) => b.need <= b.room), b = ok.length ? ok.reduce((u, v) => (v.heavy < u.heavy ? v : u)) : all[all.length - 1], ask = j.n ?? b.need, n = Math.min(b.room, ask); return { n, size: b.size, wide: b.wide, fits: ask <= b.room, p: (n * b.uts) / b.s };
}

/**
 * The pressure, MPa, at which a spring ring tips in its groove, and the case with it. The end load N, per mm round the bore, comes in on the lid side of the bore and goes out on the groove side. So the ring tips until its back also bears on the
 * groove, and the wall outside the groove bends, because its middle lies further out than the load. Neither is in the shear, the bearing and the net section of `lockRing`. Two limits, both plastic:
 *   the ring: with n = N ÷ (σu·g) and every contact at its strength, (σu ÷ 2σlid + ¼)·n² + n ÷ 2 = ¼ + M ÷ (σu·g²), with M = σring·w·h² ÷ a, the hoop stress in the ring that holds it straight, and w = g + 0.03a its width;
 *   the wall: N = 1.25·σu·(tn² + 2·T·L² ÷ a) ÷ (4(g + tn ÷ 2)), with tn = T − g, and the land L beyond the groove that helps as a hoop.
 * They act together as 1/N² = 1/N1² + 1/N2². The form is a hand balance; 0.85 on the ring, the 1 in M, 1.25 and 2 are fitted to 382 axisymmetric elastic-plastic solutions with contact (lids of 570 and 1100 MPa in a steel case, 50 and 200 mm):
 * every one carried more than this before it gave way, 1.3 times as much in the middle.
 * a: bore radius. T: the wall with its end ring. g: depth of the groove. h: height of the ring. L: land of the case. All mm.
 */
export function ringTips(j: { a: number; T: number; g: number; h: number; L: number; caseMat: JointMaterial; closureMat: JointMaterial; ringMat: JointMaterial }): { p: number; first: 'ring' | 'wall' } {
  const { a, T, g, h, L } = j, su = j.caseMat.uts, tn = T - g; if (!(tn > 0 && g > 0)) return { p: 0, first: 'wall' };
  const M = (j.ringMat.uts * (g + 0.03 * a) * h * h) / a, A = su / (2 * j.closureMat.uts) + 0.25, n = (Math.sqrt(0.25 + 4 * A * (0.25 + M / (su * g * g))) - 0.5) / (2 * A);
  const ring = 0.85 * su * g * n, wall = (1.25 * su * (tn * tn + (2 * T * L * L) / a)) / (4 * (g + tn / 2)); return { p: (2 / a) / Math.hypot(1 / ring, 1 / wall), first: wall < ring ? 'wall' : 'ring' };
}

/** `ringTips` as one more check beside those of `lockRing`, in MPa of chamber pressure: the pressure itself against the one at which the ring tips, with the ultimate strengths, and with the yield strengths in their place. `lockRing` leaves it out, because it holds for a ring in one wall only. */
export function ringTipCheck(j: Parameters<typeof ringTips>[0]): Check {
  const at = (k: 'uts' | 'yield') => { const m = (q: JointMaterial) => ({ uts: q[k], yield: q[k] }); return ringTips({ ...j, caseMat: m(j.caseMat), closureMat: m(j.closureMat), ringMat: m(j.ringMat) }).p; };
  return { key: 'tip', label: 'Ring tips in its groove: pressure', part: 'ring', s: 1, allow: { u: at('uts'), y: at('yield') } };
}
/** The height at which a ring just does not tip at p, by the same rule; NaN if 8 times the depth of its groove is not enough. */
export function ringHeight(p: number, j: Omit<Parameters<typeof ringTips>[0], 'h'>): number {
  const ok = (h: number) => ringTips({ ...j, h }).p >= p; let lo = 0.1 * j.g, hi = 8 * j.g; if (!ok(hi)) return NaN; for (let i = 0; i < 50; i++) { const h = (lo + hi) / 2; if (ok(h)) hi = h; else lo = h; } return hi;
}
/** How far the edge of a flat closure draws in at its seal, mm, while the case swells: the plate turns at its edge by 1.5(1 − ν)p·a³ ÷ (E·t³), and the seal lies z from its middle plane, towards the pressure. */
export const lidDrawsIn = (j: { p: number; ds: number; t: number; E: number; nu: number; z: number }) => ((1.5 * (1 - j.nu) * j.p * (j.ds / 2) ** 3) / (j.E * j.t ** 3)) * j.z;

/** Where the extra metal of an end ring is: outside the case, inside it, or half on each side. */
export type RingSide = 'outside' | 'inside' | 'both';
/**
 * Stress along the tube ÷ round it, beside an end ring whose run-out is so many times as long as its rise: the higher of two solved cases, a 200 mm steel tube of 0.8 mm at 7 MPa and of 1.65 mm at 15 MPa with a
 * rise of 3 mm (axisymmetric finite elements). Below 1 the plain tube is the weaker place. A ring outside never decides: the lid sits at the bore, so the pull runs straight on into it.
 */
export const RUN_STRESS: Record<RingSide, [run: number, ratio: number][]> = { outside: [[0.5, 0.93], [1, 0.88], [2, 0.79], [3, 0.76], [5, 0.84], [8, 0.84]], inside: [[0.5, 2.34], [1, 2.03], [2, 1.52], [3, 1.29], [5, 0.97], [8, 0.7]], both: [[0.5, 1.77], [1, 1.41], [2, 1.07], [3, 0.9], [5, 0.67], [8, 0.65]] };
export function runOutStress(side: RingSide, run: number): number { const q = RUN_STRESS[side], i = q.findIndex(([x]) => x >= run); if (i < 0) return q[q.length - 1][1]; if (!i) return q[0][1]; const [a, u] = q[i - 1], [b, v] = q[i]; return u + ((v - u) * (run - a)) / (b - a); }
/** The least length of the run-out from the ring to the thin wall ÷ the step that it has to climb on one face (for 'both', ÷ the whole rise). Finite elements of this site, for steel cases of 50 to 500 mm with a rise of 1.5% of the diameter. */
export const RING_RUNOUT: Record<RingSide, number> = { outside: 3, inside: 5, both: 5 };
export interface EndRing {
  R: number; t: number; // bore radius and wall of the thin case, mm
  side: RingSide; rise: number; L: number; runout: number; // the metal that the ring adds to the wall, its full length, and its run-out, mm
  seal: number; // from the start of the full ring to the seal, mm: the pressure acts that far
  E: number; nu: number; p: number; // MPa, –, MPa
}
/**
 * An end ring and the thin case, each by hand: the case as a beam on an elastic foundation, the ring as a stiff body that can grow and turn. The lid pulls at the bore of the ring. A lid held there makes a turning couple if the
 * middle of the thin wall is on another radius. The run-out counts as half of it ring and half of it wall, with a sharp step between: the real stress with a long run-out is lower.
 * bend: the largest bending stress in the thin wall, along the axis; hoop, axial: its plain stresses; seal: how far the bore grows at the seal, mm; turn: how far the ring turns, rad; free: how far the thin case grows alone.
 */
export function endRing(q: EndRing) {
  const { R, t, E, nu, p } = q, inner = q.side === 'outside' ? 0 : q.side === 'inside' ? 1 : 0.5, r0 = R - inner * q.rise, r1 = R + t + (1 - inner) * q.rise, rw = R + t / 2, rc = (r0 + r1) / 2;
  const L = q.L + q.runout / 2, mid = L / 2, xs = q.seal + q.runout / 2, D = (E * t ** 3) / (12 * (1 - nu * nu)), b = ((3 * (1 - nu * nu)) / (rw * t) ** 2) ** 0.25, free = (p * R * rw * (1 - nu / 2)) / (E * t);
  // the couple of the pulls along the axis about the middle of the ring: in the wall, at the lid, and of the gas on the step
  const N = (p * R * R) / 2 / rc, lid = (p * r0 * r0) / 2 / rc, couple = N * (rw - rc) - lid * (r0 - rc) - (N - lid) * ((r0 + R) / 2 - rc), P = (p * xs * r0) / rc;
  // the edge of the thin wall: w = free + a, slope = b(B − a); its force 2b³D(a + B) and moment 2b²DB act on the ring, which grows by u and turns by phi = b(a − B)
  const k = E / (rc * rc), A = (r1 - r0) * L, I = ((r1 - r0) * L ** 3) / 12, f = 2 * b ** 3 * D;
  const a11 = k * A * (1 + b * mid) + f, a12 = f - k * A * b * mid, c1 = P - k * A * free, a21 = k * I * b - f * mid, a22 = -k * I * b - f * mid - 2 * b * b * D, c2 = P * (xs / 2 - mid) + couple;
  const det = a11 * a22 - a12 * a21, a = (c1 * a22 - a12 * c2) / det, B = (a11 * c2 - a21 * c1) / det, turn = b * (a - B);
  let bend = 0; for (let s = 0; s < 6; s += 0.02) bend = Math.max(bend, ((12 * b * b * D * Math.exp(-s)) / t ** 2) * Math.abs(B * Math.cos(s) - a * Math.sin(s)));
  const hoop = (p * R) / t, axial = hoop / 2;
  return { bend, hoop, axial, along: bend + axial, turn, seal: free + a + turn * xs, free, zone: 2.4 * Math.sqrt(rw * t), least: RING_RUNOUT[q.side] * q.rise, valid: q.rise > 0 && q.L > 0 && q.runout >= 0 && q.seal > 0 && q.seal <= q.L && R > inner * q.rise && t > 0 };
}
