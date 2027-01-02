// The front end of the motor, in this one place: what closes it, its igniter port, how strong it is, and the room that it leaves for the gas.
// `headEndOf` has the sizes of the boss and the plug of a dome. Everything that draws, weighs, loads or meshes the front asks here, so no size of it is typed in twice.
// Units: where it says "of a 200 mm case" the lengths are those of a case of 200 mm, as in outline.ts: multiply them by sizeOf(d). Everything else is mm in the real size, MPa and N.
import { FLANGE_PRY_NARROW, RING_RUNOUT, closurePlate, dishedLid, dishedThickness, endRing, flangeBolts, flatEnd, flatEndThickness, lockRing, plateThickness, ringTips, threadedClosure, type Check, type JointMaterial, type RingSide } from '../closures.ts';
import { closureOf, domeWallOf, endsOf, insulationZones, metalOf, wallStrengths, type MotorDesign } from './motor.ts';
import { EDGE, pinHolds, pinRing, pinRoom, type PinJoint } from './pins.ts';
import { at200, caseRi, liningOd, sizeOf } from './size.ts';
import { BOLT_AREA, ELASTIC, boltUts } from './stock.ts';

type Pt = [number, number];
/** How the front is closed, where it is not a closed dome. Sizes are mm in the real size. One that is not there is worked out from what the case holds, so that the front is 5% stronger. */
export type FrontKind = 'flat' | 'ring' | 'bolts' | 'thread' | 'pins';
export interface Front {
  kind: FrontKind; // a flat end in one piece with the case, or a lid: held by a spring ring, by bolts through a flange, by its own thread, or by a row of pins
  lid?: 'flat' | 'dished'; // the other shape than the usual one, which is flat up to 250 mm and dished above
  t?: number; // thickness of the flat end or of the lid
  corner?: number; // radius inside the corner of a flat end
  h?: number; g?: number; // the spring ring: its height along the axis, and how deep it sits in the groove
  le?: number; // length of the thread
  n?: number; size?: number; // pins or bolts: how many, and their diameter
  ring?: 'in' | 'both'; // where the metal of the end ring stands: absent is outside
  rise?: number; run?: number; // how much thicker the wall is there, mm, and the length of its run-out ÷ that
}

/** The port in the front dome, of a 200 mm case: the hole, the boss round it and the plug in it. Radii, unless it says otherwise. */
export interface HeadEnd {
  bore: number; // of the hole. The gas pushes the plug off over this area
  pole: number; // where the dome meets the boss; the fibres of a wound dome turn round here
  split: number; // where a wound dome starts
  foot: { out: number; in: number }; blend: { out: number; in: number }; // where the faces of the boss end, and the width of the fillet after them
  proud: number; sunk: number; // how far the faces of the boss stand in front of and behind the place where the dome meets it, along the axis
  seat: number; // as far out as this the plug sits on the boss, and pulls at it
  o?: { r: number; section: number }; // the O-ring under the plug: its radius and that of its section. The port of the first games has none
  plug: { long: number; rim: number; edge: number; stem: number; play: number }; // how far the plug stands out in front of that place, its radius, the chamfer of its edge, how far it reaches in behind that place, and the play round it
  bolts: { pcd: number; n: number; dia: number; length: number } | null; // what holds it
}
/** The port of the first games: one shape for every pressure, and heavy. Every motor without a `plug` of its own has it, to the gram. */
const FIRST: HeadEnd = { bore: 24, pole: 30, split: 51, foot: { out: 47, in: 42 }, blend: { out: 18, in: 14 }, proud: 20, sunk: 6, seat: 46.5, plug: { long: 34, rim: 46, edge: 2, stem: 8, play: 0.2 }, bolts: { pcd: 38, n: 8, dia: 8, length: 38 } };
/** As much stronger than the case as the front is made where the player gives no size: then the case goes first. The aft ring has the same. */
export const SPARE = 1.05;
/** The steel of a spring ring, and the class of the bolts of the front. */
const SPRING: JointMaterial = { uts: 1070, yield: 1000 }, CLASS = '10.9';
const WIDE = 250; // mm: above it a dished lid is the usual one
export const usualLid = (D: number): 'flat' | 'dished' => (D > WIDE ? 'dished' : 'flat'), lidOf = (d: MotorDesign): 'flat' | 'dished' => d.front?.lid ?? usualLid(d.caseOd), hasLid = (d: MotorDesign) => !!d.front && d.front.kind !== 'flat', sideOf = (d: MotorDesign): RingSide => (metalOf(d).look === 'wound' || !d.front?.ring ? 'outside' : d.front.ring === 'in' ? 'inside' : 'both');
/** The port that is sized for its pressure: a motor that has a `plug` of its own, and every one without a dome. The others have the heavy one of the first games. */
export const sizedPort = (d: MotorDesign) => !!d.plug || !!d.front;
export const usualHole = (D: number) => 0.24 * D, holeOf = (d: MotorDesign) => (sizedPort(d) ? (d.plug?.hole ?? usualHole(d.caseOd)) : usualHole(d.caseOd)); // diameter, mm

/** The pressure that the front is sized for, MPa: 5% more than the case holds on paper. With a dome that is flatter than 2:1 the dome sets it. */
const wanted = (d: MotorDesign) => { const s = wallStrengths(d); return SPARE * Math.min(s.case, s.dome); };
const metals = (d: MotorDesign): { body: JointMaterial; lid: JointMaterial; nu: number; wound: boolean } => { const m = closureOf(d), lid = { uts: m.uts, yield: ELASTIC[d.closureMat ?? 'al'].fy }, wound = metalOf(d).look === 'wound'; return { lid, nu: ELASTIC[d.closureMat ?? 'al'].nu, wound, body: wound ? lid : { uts: d.uts, yield: ELASTIC[d.caseMat ?? 'd6ac'].fy } }; }; // the ring has no seam, so the metal counts in full. Round a wound case it is a metal ring, glued and pinned to the fibres, of the metal of the closure

// ---- the port: a hole with a thicker rim, and a plug that is screwed into it from outside and seals on its face ----
/** mm. `b`: radius of the hole. `seat`: width of the face that the plug sits on. `plate`: thickness of the plug there. `rim`: thickness of the metal round the hole. */
export interface PortSizes { b: number; seat: number; plate: number; rim: number; o: { r: number; section: number } }
/**
 * `t`: the wall that the hole is in, and `uts` its strength; `rimUts`: that of the metal round the hole; `lid`: that of the plug. The plug is a flat plate that is free to turn, out to its O-ring. Round the hole stands 1.2 times the metal that the
 * hole took away (area replacement), on the width of the seat; and the plug has enough thread to hold the push on it, with half of the thread counting, at 0.6 of the strength. Least sizes are game values.
 */
export function portSizes(D: number, hole: number, p: number, t: number, uts: number, rimUts: number, plugUts: number, nu: number, flat = false): PortSizes {
  const k = D / 200, b = hole / 2, took = 1.2 * b * t * (uts / rimUts), seat = Math.max(10 * k, flat ? 0 : Math.sqrt(took)), section = 1.2 * k, r = b + 4.2 * k, plate = Math.max(4.4 * k, 2, plateThickness(p, 2 * r, plugUts, nu)), thread = (p * r * r) / (2 * b * 0.5 * 0.6 * Math.min(plugUts, rimUts));
  return { b, seat, plate, rim: flat ? t : Math.max(t + took / seat, thread, 4 * k, 2), o: { r, section } };
}
export const portOf = (d: MotorDesign): PortSizes => { const m = metals(d), s = d.front ? frontOf(d)! : null, wound = m.wound; return !s ? portSizes(d.caseOd, holeOf(d), wanted(d), d.wall * domeWallOf(d), wound ? d.uts : d.uts * d.jointEff, wound ? m.lid.uts : d.uts * d.jointEff, m.lid.uts, m.nu) : portSizes(d.caseOd, holeOf(d), s.want, s.t, s.kind === 'flat' ? m.body.uts : m.lid.uts, s.kind === 'flat' ? m.body.uts : m.lid.uts, m.lid.uts, m.nu, s.flat); };

/** The boss and the plug of a dome. For a motor with a lid or a flat end it is those of the dome that the stress model solves in its place. */
export function headEndOf(d: MotorDesign): HeadEnd {
  if (!sizedPort(d)) return FIRST; const q: MotorDesign = d.front ? { ...d, front: undefined } : d, k = sizeOf(d), P = portSizes(d.caseOd, d.front ? usualHole(d.caseOd) : holeOf(d), wanted(q), q.wall * domeWallOf(q), q.uts * (metalOf(q).look === 'wound' ? 1 : q.jointEff), metalOf(q).look === 'wound' ? closureOf(q).uts : q.uts * q.jointEff, closureOf(q).uts, metals(q).nu);
  const b = P.b / k, seat = P.seat / k, rim = P.rim / k, Ri = caseRi(d) / k, Ro = 100, w = d.wall / k, a = 100 * (d.dome ?? 0.5), pole = b + 0.6 * seat, sunk = 0.4, foot = { out: b + seat, in: b + seat - 2 };
  const crown = (a + w) * Math.sin(Math.acos(b / Ro)) - a * Math.sin(Math.acos(pole / Ri)), proud = Math.max(rim - sunk, crown + 0.5); // the seat of the plug is a flat face, so it stands clear of the round of the dome
  return { bore: b, pole, split: b + seat + 5, foot, blend: { out: Math.max(12, 0.8 * seat), in: 9 }, proud, sunk, seat: b + seat + 0.1, plug: { long: proud + P.plate / k, rim: b + seat - 0.5, edge: 1.2, stem: sunk + 0.4, play: 0 }, bolts: null, o: { r: P.o.r / k, section: P.o.section / k } };
}

// ---- the sizes of a front, and what it holds ----
export type FrontCheck = { key: 'plate' | 'corner' | 'ring' | 'groove' | 'land' | 'net' | 'thread' | 'pins' | 'bolts' | 'run'; p: number }; // the pressure that it holds, MPa
/** All of the sizes of a front, mm in the real size. What a kind does not have is 0. */
export interface FrontSizes {
  kind: FrontKind; flat: boolean; side: RingSide; a: number; // a: radius of the bore in the end ring, where the lid seals
  want: number; holds: number; first: FrontCheck['key']; checks: FrontCheck[]; fits: boolean; // the pressure that it was sized for and what it holds, MPa; what gives way first; is there room for what holds it?
  t: number; tc: number; corner: number; // the plate or the dish; the corner of a flat end and its inner radius
  seal: number; joint: number; depth: number; rimT: number; // along the axis: room for the O-rings, room for what holds the lid, and the depth of the lid at its edge; and the thickness of that edge
  h: number; g: number; land: number; le: number; n: number; size: number; skirt: number; w: number; tf: number; cf: number; // w: width of the flange outside the case; tf and cf: thickness of the flange of the lid and of the case
  rise: number; out: number; in: number; run: number; // the end ring: in all, outside and inside, and the length of its run-out
}
const grow = (ok: (v: number) => boolean, lo: number, hi: number) => { if (ok(lo)) return lo; if (!ok(hi)) return hi; let a = lo, b = hi; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (ok(m)) b = m; else a = m; } return b; };
const kept = new Map<string, FrontSizes>();
export const frontKey = (d: MotorDesign) => JSON.stringify([d.front, d.plug, d.caseOd, d.wall, d.uts, d.jointEff, d.caseMat, d.closureMat]);
/** The front of a motor that has no dome there; null for one that has. */
export function frontOf(d: MotorDesign): FrontSizes | null {
  if (!d.front) return null; const key = frontKey(d), had = kept.get(key); if (had) return had; const s = sized(d, d.front); if (kept.size > 400) kept.clear(); kept.set(key, s); return s;
}
/** What the front holds, MPa, or Infinity with a dome, which has its own. */
export const frontHolds = (d: MotorDesign) => frontOf(d)?.holds ?? Infinity;
/** Bolts of a size that fit round the flange, 2.6 diameters apart, so that a spanner gets to them. */
export const frontBoltRoom = (D: number, size: number) => 2 * Math.floor((Math.PI * (D + 2.4 * size)) / (2.6 * size) / 2);
const LAP = 0.12; // GAME: how far the metal ring goes over a wound tube, in diameters. It is glued and pinned there, and that is not worked out
/** What a front of each kind keeps of the sizes in a design. Everything else goes with the kind that it belongs to. */
const KEEPS: Record<FrontKind, (keyof Front)[]> = { flat: ['t', 'corner'], ring: ['lid', 't', 'h', 'g', 'ring', 'rise', 'run'], bolts: ['lid', 't', 'n', 'size'], thread: ['lid', 't', 'le', 'ring', 'rise', 'run'], pins: ['lid', 't', 'n', 'size', 'ring', 'rise', 'run'] };
export const FRONTS = Object.keys(KEEPS) as FrontKind[];
/** The sizes of a front that a player can set, by their key behind `front.`; those that are mm grow with the motor. */
export const FRONT_SIZES = ['t', 'corner', 'h', 'g', 'le', 'size', 'n', 'rise', 'run'] as const;
export const hasSize = (d: MotorDesign, key: keyof Front) => !!d.front && KEEPS[d.front.kind].includes(key) ;
/** A front without what its kind does not have, and without what says only the usual. Null: this motor cannot have it. A wound tube and a flat end cannot be one piece, and the metal ring round fibres always stands outside. */
export function soundFront(d: MotorDesign, f: Front): Front | null {
  if (!Object.hasOwn(KEEPS, f.kind) || (f.kind === 'flat' && metalOf(d).look === 'wound')) return null; const out: Front = { kind: f.kind }, keep = KEEPS[f.kind];
  if (keep.includes('lid') && (f.lid === 'flat' || f.lid === 'dished') && f.lid !== usualLid(d.caseOd)) out.lid = f.lid; if (keep.includes('ring') && (f.ring === 'in' || f.ring === 'both') && metalOf(d).look !== 'wound') out.ring = f.ring;
  for (const k of FRONT_SIZES) { const v = f[k]; if (keep.includes(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = v; } return out;
}
/** The nearest thread that there is, mm. */
export const nearBolt = (v: number) => SIZES.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
/**
 * Stress along the tube ÷ round it, beside an end ring whose run-out is so many times as long as its rise: the higher of two solved cases, a 200 mm steel tube of 0.8 mm at 7 MPa and of 1.65 mm at 15 MPa with a
 * rise of 3 mm (axisymmetric finite elements). Below 1 the plain tube is the weaker place. A ring outside never decides: the lid sits at the bore, so the pull runs straight on into it.
 */
const RUN_STRESS: Record<RingSide, [run: number, ratio: number][]> = { outside: [[0.5, 0.93], [1, 0.88], [2, 0.79], [3, 0.76], [5, 0.84], [8, 0.84]], inside: [[0.5, 2.34], [1, 2.03], [2, 1.52], [3, 1.28], [5, 0.97], [8, 0.7]], both: [[0.5, 1.77], [1, 1.41], [2, 1.07], [3, 0.9], [5, 0.67], [8, 0.65]] };
function runOutStress(side: RingSide, run: number): number { const q = RUN_STRESS[side], i = q.findIndex(([x]) => x >= run); if (i < 0) return q[q.length - 1][1]; if (!i) return q[0][1]; const [a, u] = q[i - 1], [b, v] = q[i]; return u + ((v - u) * (run - a)) / (b - a); }
/** The pressure at which the first of these checks reaches the strength of its metal, MPa. */
const bears = (...all: Check[]) => Math.min(...all.map((c) => (c.s > 0 ? c.allow.u / c.s : 0)));
const SIZES = Object.keys(BOLT_AREA).map(Number).sort((a, b) => a - b);

/** The lid itself gives way first, and not what holds it: it bends outwards until it lets go. */
export const lidBends = (d: MotorDesign) => { const s = frontOf(d); return !!s && s.kind !== 'flat' && s.first === 'plate'; };
/** The size to change where this place gives way first. */
const WEAK_SIZE: Record<FrontCheck['key'], (typeof FRONT_SIZES)[number]> = { plate: 't', corner: 't', ring: 'h', groove: 'g', land: 'h', net: 'rise', thread: 'le', pins: 'n', bolts: 'n', run: 'run' };
export const weakSize = (d: MotorDesign) => { const s = frontOf(d); return s ? `front.${WEAK_SIZE[s.first]}` : null; };
/** A front as the case needs it: without the sizes that the player has set. */
export const usualFront = (d: MotorDesign): MotorDesign => { const f = d.front; return f ? { ...d, front: { kind: f.kind, ...(f.lid ? { lid: f.lid } : {}), ...(f.ring ? { ring: f.ring } : {}) } } : d; };
/** What the front is called in a sentence, and what it does when it gives way. */
export const FRONT_NAMES: Record<FrontKind, string> = { flat: 'flat end', ring: 'lid with a spring ring', bolts: 'bolted lid', thread: 'screwed lid', pins: 'pinned lid' };
/** What a player should know of this front before it is made. None of it forbids anything. */
export function frontWarns(d: MotorDesign): string[] {
  const s = frontOf(d); if (!s) return []; const D = d.caseOd, out: string[] = [];
  if (!s.fits) out.push(s.kind === 'bolts' ? 'No room for enough bolts. Take a larger size.' : 'No room for enough pins. Take a larger size.');
  if ((s.kind === 'ring' && D > WIDE) || (s.kind === 'thread' && D > 350)) out.push(`Possible, but ${s.kind === 'ring' ? 'a spring ring' : 'a thread'} pays less and less at this size.`); if (s.kind === 'flat' && D > 200) out.push('A flat end is heavy at this size.');
  if (s.holds < s.want / SPARE - 1e-9) out.push('This front is weaker than the case. It would go first.'); return out;
}
function sized(d: MotorDesign, f: Front): FrontSizes {
  const D = d.caseOd, k = D / 200, { body, lid, nu, wound } = metals(d), want = wanted(d), flatLid = lidOf(d) === 'flat', side: RingSide = f.kind === 'flat' || f.kind === 'bolts' ? 'outside' : sideOf(d), Ri = caseRi(d), wall = d.wall, share = side === 'inside' ? 1 : side === 'both' ? 0.5 : 0, run = Math.max(0.5, f.run ?? RING_RUNOUT[side]);
  const s: FrontSizes = { kind: f.kind, flat: f.kind === 'flat' || flatLid, side, a: Ri, want, holds: 0, first: 'plate', checks: [], fits: true, t: 0, tc: 0, corner: 0, seal: Math.max(6, 0.06 * D), joint: 0, depth: 0, rimT: 0, h: 0, g: 0, land: 0, le: 0, n: 0, size: 0, skirt: 0, w: 0, tf: 0, cf: 0, rise: 0, out: 0, in: 0, run: 0 };
  const done = () => { const least = s.checks.reduce((a, b) => (b.p < a.p ? b : a)); s.holds = least.p; s.first = least.key; return s; };
  if (f.kind === 'flat') {
    const t = Math.max(wall, f.t ?? flatEndThickness(want, 2 * Ri, body.uts)), c = f.corner ?? 0.04 * D, peak = 1 + 0.15 * Math.max(0, (0.5 * t) / Math.max(0.1, c) - 1); // the corner of the case is as thick as the plate. GAME: a corner that is rounder than half its wall adds nothing; a sharper one raises the stress there
    Object.assign(s, { t, tc: t, corner: c, depth: t, seal: 0, out: t - wall, rise: t - wall, run: 3 * t, checks: [{ key: 'corner', p: bears(...flatEnd({ ds: 2 * Ri, tc: t, tp: t, mat: body }).checks) / peak }] }); return done();
  }
  /** What the lid itself needs and holds, for a bore of `a`. */
  const plate = (a: number) => { s.a = a; s.t = f.t ?? Math.max(flatLid ? 0.015 * D : Math.max(0.8, 0.004 * D), flatLid ? plateThickness(want, 2 * a, lid.uts, nu) : dishedThickness(want, 2 * a, lid.uts)); s.checks.unshift({ key: 'plate', p: bears(flatLid ? closurePlate(2 * a, s.t, nu, 'ss', lid) : dishedLid(2 * a, s.t, lid)) }); };
  if (f.kind === 'bolts') {
    plate(Ri); const grip = (n: number, z: number) => bears(flangeBolts({ ds: 2 * Ri, n, area: BOLT_AREA[z], pry: FLANGE_PRY_NARROW, boltMat: { uts: boltUts(CLASS, z), yield: 0.9 * boltUts(CLASS, z) } })), need = (z: number) => Math.max(8, 2 * Math.ceil(want / grip(1, z) / 2)), wide = (z: number) => Math.max(2.25 * z, 6.5 * k + 1.4 * z), weighs = (z: number) => ((D / 2 + wide(z)) ** 2 - Ri * Ri) * 1.3 * z, list = SIZES.filter((z) => z <= 0.09 * D + 1);
    let z = f.size ?? 0; if (!z) { const ok = list.filter((v) => need(v) <= frontBoltRoom(D, v)); z = ok.length ? ok.reduce((a, b) => (weighs(b) < weighs(a) ? b : a)) : list[list.length - 1]; } else z = nearBolt(z);
    const room = frontBoltRoom(D, z), n = Math.min(room, f.n ?? need(z)); s.fits = (f.n ?? need(z)) <= room; Object.assign(s, { n, size: z, w: wide(z), cf: 1.3 * z, tf: Math.max(1.2 * z, flatLid ? 0.6 * s.t : 1.5 * z), rimT: 0, out: wide(z), rise: wide(z), run: Math.max(wide(z), wound ? LAP * D : 0) }); s.depth = s.tf; s.joint = s.tf; s.checks.push({ key: 'bolts', p: grip(n, z) }); return done();
  }
  /** The least rise of the end ring for which the checks of the case hold. The bore gets smaller with a ring that stands inside, so it is asked again. */
  const risen = (lo: number, ok: (a: number, rise: number) => boolean) => f.rise ?? grow((r) => ok(Ri - share * r, r), lo, 0.12 * D), set = (r: number) => { s.rise = r; s.in = share * r; s.out = r - s.in; s.run = Math.max(run * r, wound ? LAP * D : 0); s.a = Ri - s.in; };
  if (f.kind === 'ring') {
    const landOf = (a: number, h: number) => Math.max(h, (1.5 * a * want) / (2 * 0.6 * body.uts)), tips = (a: number, rise: number, q: { g: number; h: number; land: number }) => ringTips({ a, T: wall + rise, g: q.g, h: q.h, L: q.land, caseMat: body, closureMat: lid, ringMat: SPRING }), least = f.rise ?? 0.015 * D;
    const sizes = (a: number) => { const u = Math.min(lid.uts, body.uts), g = f.g ?? Math.max(0.5, 0.008 * D, a - Math.sqrt(Math.max(0, a * a - (a * a * want) / u))), high = grow((v) => tips(a, least, { g, h: v, land: landOf(a, v) }).p >= want, Math.max(1.2, 2.5 * g, (a * want) / (2 * 0.6 * SPRING.uts)), 8 * g), h = f.h ?? high; return { g, h, high: Math.max(h, high), land: landOf(a, h) }; }; // as high as it must be not to tip, and where that is not enough the end ring gets thicker. Not for a lower ring that the player has set: then the front is weaker, and says so
    const checks = (a: number, rise: number) => { const q = sizes(a); return lockRing({ ds: 2 * a, D: 2 * a, t: wall + rise, caseMat: body, closureMat: lid, h: q.h, g1: q.g, g2: q.g, L: q.land, L2: 1e3 * D /* the whole lid stands behind the ring */, ringMat: SPRING }).checks; }, holds = (c: { s: number; allow: { u: number } }) => (c.s > 0 ? c.allow.u / c.s : 0);
    set(risen(0.015 * D, (a, r) => wall + r > 1.3 * sizes(a).g && ((q) => tips(a, r, { ...q, h: q.high, land: landOf(a, q.high) }).p)(sizes(a)) >= want * (1 - 1e-6) && checks(a, r).filter((c) => c.key === 'net').every((c) => holds(c) >= want))); const { high: _, ...q } = sizes(s.a), c = checks(s.a, s.rise), of = (key: string) => c.find((v) => v.key === key)!; Object.assign(s, { ...q, joint: q.h + q.land, rimT: Math.max(3 * q.g, 0.04 * D) }); plate(s.a);
    const tip = tips(s.a, s.rise, q); s.checks.push({ key: 'ring', p: Math.min(holds(of('ring')), tip.first === 'ring' ? tip.p : Infinity) }, { key: 'groove', p: Math.min(holds(of('bc')), holds(of('bk'))) }, { key: 'land', p: holds(of('lc')) }, { key: 'net', p: wall + s.rise > q.g ? Math.min(holds(of('net')), tip.first === 'wall' ? tip.p : Infinity) : 0 }); s.depth = Math.max(flatLid ? s.t : 0, s.seal + Math.max(0.01 * D, q.h));
  } else if (f.kind === 'thread') {
    let le = f.le ?? 0.06 * D; const pitch = 0.01 * D, checks = (a: number, rise: number) => threadedClosure({ ds: 2 * a, dT: 2 * a, t: wall + rise, pitch, Le: le, caseMat: body, closureMat: lid }).checks, holds = (c: { s: number; allow: { u: number } }) => c.allow.u / c.s, grips = (a: number, rise: number) => Math.min(...checks(a, rise).filter((c) => c.key !== 'net').map(holds)) / 2;
    if (!f.le) le = grow((v) => { le = v; return grips(Ri - share * 0.02 * D, 0.02 * D) >= want * 1.01; }, 0.06 * D, 0.2 * D); // longer where a strong case asks for it
    set(risen(0.02 * D, (a, r) => checks(a, r).filter((c) => c.key === 'net').every((c) => holds(c) >= want))); const c = checks(s.a, s.rise); Object.assign(s, { le, joint: le, rimT: Math.max(2 * pitch, 0.04 * D) }); plate(s.a); s.checks.push({ key: 'thread', p: grips(s.a, s.rise) }, { key: 'net', p: holds(c.find((v) => v.key === 'net')!) }); s.depth = Math.max(flatLid ? s.t : 0, s.seal + le); // half of the thread counts, as at the back: the first turns carry the most
  } else {
    const at = (a: number, n: number, size: number): PinJoint => ({ Ri: a, wall, skirt: Math.max(0.04 * D, 0.5 * size), n, size, case: body, closure: lid }), lo = 0.01 * D, hi = 0.09 * D; let n = f.n ?? 0, z = f.size ?? 0;
    if (!n || !z) { // the lightest row that holds: the ring, the skirt and the pins themselves
      let best: { n: number; z: number; v: number; ok: boolean } | null = null; const zs = z ? [z] : [2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 30, 36, 42, 48, 56].filter((v) => v >= 0.015 * D && v <= 0.07 * D + 1);
      for (const q of zs) for (let m = n || 8; m <= (n || Math.max(8, Math.min(12 + 0.05 * D, pinRoom(Ri, q)))); m += 2) { const j = at(Ri, m, q), r = pinRing(j, want, lo, hi), p = pinHolds(j, r).p, ok = p >= want * (1 - 1e-6), v = (wall + r) * 4 * q + 0.36 * j.skirt * 4 * q + (m * q * q * 0.25 * (wall + r + j.skirt)) / (2 * Ri); if (!best || (ok && (!best.ok || v < best.v)) || (!ok && !best.ok && v > best.v)) best = { n: m, z: q, v, ok }; }
      n = best!.n; z = best!.z; s.fits = best!.ok;
    }
    n = Math.min(n, 2 * Math.floor(pinRoom(Ri, z) / 2)); const room = (a: number) => at(a, n, z); set(f.rise ?? pinRing(room(Ri), want, lo, hi)); const j = room(s.a), q = pinHolds(j, s.rise); Object.assign(s, { n, size: z, skirt: j.skirt, joint: 2 * EDGE * z, rimT: j.skirt }); plate(s.a); s.checks.push({ key: q.first === 'net' ? 'net' : 'pins', p: q.p }); s.depth = Math.max(flatLid ? s.t : 0, s.seal + 2 * EDGE * z);
  }
  const bent = runOutStress(side, run); if (bent > 1) s.checks.push({ key: 'run', p: wallStrengths(d).case / bent }); return done(); // with a run-out of the usual length the plain tube is the weaker place
}

// ---- its shape, of a 200 mm case ----
/** The front of a motor without a dome, as outlines (x, r) of a 200 mm case, with the front at −x. */
export interface FrontShape {
  s: FrontSizes; x: number; end: number; head: number; // x: the inside of the lid at its edge, or of a flat end. end: where the case ends in front. head: the foremost point of the motor
  from: number; tube(x: number): [inside: number, outside: number]; xs: number[]; // the wall of the case behind \`end\`: its radii at a place, which are those of the plain tube from \`from\` on, and the places that a line through it needs
  face: Pt[]; // the front end of the case from its bore to its outside: a flat end comes in to the hole in it
  lid: Pt[] | null; lock: Pt[] | null; // the lid, and the spring ring
  plug: Pt[]; rings: { at: 'lid' | 'plug'; x: number; r: number; section: number }[]; // the plug, and the O-rings of the front
  lining: Pt[] | null; coat: { inner: Pt[]; outer: Pt[] }; bare: Pt[]; // the insulation on the lid; the two lines of that of the tube in front of the charge, from the front backwards; and the line of the free space, from the axis to the front end of the charge
  held: { kind: 'bolts'; x: number; pcd: number; n: number; dia: number; length: number } | { kind: 'pins'; x: number; n: number; dia: number; from: number; to: number } | null;
  wide: number; // the largest radius
  fine: Set<Pt>; // the points of the O-ring grooves and of the thread: a model in plastic leaves them out
}
const ease = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); }, even = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), fillet = (u: number) => (1 - Math.min(1, Math.max(0, u))) ** 2;
const SECTION = 1.95, GROOVE = { wide: 4.6, deep: 3.2, lip: 0.9 }, CLEAR = 10, GAP = 0.3; // the O-rings of the lid, as the one at the back, and their grooves; room between the charge and the insulation in front of it; and the gap between the insulation of the lid and that of the tube
/** A groove with its O-ring in a cylinder of radius r that faces the bore, from x forwards. */
const grooveIn = (x: number, r: number): Pt[] => [[x, r], [x, r - GROOVE.deep], [x - GROOVE.wide, r - GROOVE.deep], [x - GROOVE.wide, r]];
/** A half ellipse that bulges forwards from x, of the half axes A and B, from the radius \`to\` at its edge in to the radius \`from\`, with n steps. */
const dish = (x: number, A: number, B: number, from: number, to: number, n = 24): Pt[] => { const q0 = Math.acos(Math.min(1, from / A)), q1 = Math.acos(Math.min(1, to / A)); return even(q0, q1, n).map((q): Pt => [x - B * Math.sin(q), A * Math.cos(q)]); }; // from the hole outwards
/** An outline without a point that stands on the one before it. */
const once = (p: Pt[]) => p.filter((q, i) => { const w = p[(i + p.length - 1) % p.length]; return Math.hypot(q[0] - w[0], q[1] - w[1]) > 1e-6; });
const shapes = new Map<string, FrontShape>();
export function frontShape(real: MotorDesign): FrontShape | null {
  const s = frontOf(real); if (!s) return null; const key = `${frontKey(real)}${real.grainLength} ${real.insulation} ${real.endInsulation} ${JSON.stringify(real.mount ?? '')} ${real.hotInsulation ? JSON.stringify(insulationZones(real)[0]) : ''}`, had = shapes.get(key); if (had) return had;
  const q = shapeOf(real, s); if (shapes.size > 200) shapes.clear(); shapes.set(key, q); return q;
}
function shapeOf(real: MotorDesign, S: FrontSizes): FrontShape {
  const k = sizeOf(real), d = at200(real), z = (v: number) => v / k, L = d.grainLength / 2, Ri = caseRi(d), Ro = 100, P = portOf(real), b = z(P.b), seat = z(P.seat), plate = z(P.plate), a = z(S.a), t = z(S.t), run = z(S.run), tE = endsOf(d), thin = insulationZones(d)[0].t, dished = S.kind !== 'flat' && !S.flat, out = z(S.out), inn = z(S.in), depth = z(S.depth), joint = z(S.joint);
  const fine = new Set<Pt>(), finely = (p: Pt[]) => { for (const q of p) fine.add(q); return p; }, x = -L - Math.max(CLEAR + (dished ? 0 : tE), inn ? run + 1 : 0), c = z(S.corner), kind = S.kind, xs: number[] = [], rings: FrontShape['rings'] = []; let end = x, face: Pt[] = [], lid: Pt[] | null = null, lock: Pt[] | null = null, held: FrontShape['held'] = null, front = x - t, tube: FrontShape['tube'], from: number, back = x; // back: the inside of the plate round the port
  // the plate of the lid round its hole: two lines from the hole outwards, the inside and the outside. A dish has a thicker rim there, with a flat face for the plug
  let inside: Pt[], outside: Pt[]; const rim = z(P.rim);
  if (!dished) { inside = [[x, b]]; outside = [[x - t, b]]; } else {
    const A = a - z(S.rimT), B = A / 2, xc = kind === 'bolts' ? x : x - z(S.seal), r0 = b + 0.6 * seat, sunk = 0.4, x0 = xc - B * Math.sin(Math.acos(r0 / A)) + sunk, crown = xc - (B + t) * Math.sin(Math.acos(b / (A + t))), f = Math.min(x0 - rim, crown - 0.5), R0 = b + seat, wide = Math.max(12, 0.8 * seat);
    inside = dish(xc, A, B, b, A, 40).map(([u, r]): Pt => [u + Math.max(0, x0 - u) * fillet((r - R0 + 2) / 9), r]); if (xc < x) inside.push([x, A]); back = x0;
    const xr = x - (kind === 'bolts' ? z(S.tf) : depth), rr = Math.max(A, Math.sqrt(Math.max(0, 1 - ((xc - xr) / (B + t)) ** 2)) * (A + t)), up = Math.min(A + t, rr); outside = dish(xc, A + t, B + t, b, up, 40).map(([u, r]): Pt => [u - Math.max(0, u - f) * fillet((r - R0) / wide), r]); outside.push([xr, up]); /* a shallow dish of a small lid lies wholly behind the front of its rim, and stays a dish */ front = f;
  }
  const rest = a - 0.1, xr = x - depth; // the cylinder of the lid in the bore, and its front face
  if (kind === 'flat') {
    const full = c, wide = Ro + out, e = Math.min(0.5 * t, 0.5 * (wide - Ri)); end = x - t; from = x + full + run; tube = (u) => [u < x ? b : Ri - (u < x + c ? c - Math.sqrt(Math.max(0, c * c - (x + c - u) ** 2)) : 0), u < end + e ? wide - (e - Math.sqrt(Math.max(0, e * e - (end + e - u) ** 2))) : wide - out * ease((u - x - full) / run)];
    face = [[x, b], [end, b], ...even(0, Math.PI / 2, 8).map((q): Pt => [end + e - e * Math.cos(q), wide - e + e * Math.sin(q)])]; xs.push(...even(0, Math.PI / 2, 10).map((q) => x + c - c * Math.cos(q)).filter((u) => u > x + 1e-6), ...even(x + full, x + full + run, 12));
  } else if (kind === 'bolts') {
    const w = z(S.w), cf = z(S.cf), tf = z(S.tf), dia = z(S.size), o = Ri + 1 + GROOVE.wide / 2; from = x + cf + run; tube = (u) => [Ri, u <= x + cf ? Ro + w : Ro + w * Math.max(0, 1 - (u - x - cf) / run) ** 3]; face = [[x, Ri], [x, Ro + w]]; xs.push(x + cf, x + cf + 1e-3, ...even(x + cf, x + cf + run, 12));
    const seal: Pt[] = finely([[x, o - GROOVE.wide / 2], [x - GROOVE.deep, o - GROOVE.wide / 2], [x - GROOVE.deep, o + GROOVE.wide / 2], [x, o + GROOVE.wide / 2]]); rings.push({ at: 'lid', x: x - GROOVE.deep + SECTION * 0.85, r: o, section: SECTION });
    const step: Pt[] = dished ? [] : t > tf + 0.2 ? [[x - tf, Ri - 1], [x - t, Ri - 1 - 0.6 * (t - tf)]] : []; lid = [...inside, ...seal, [x, Ro + w], [x - tf, Ro + w], ...step, ...outside.slice().reverse()]; if (!dished && !step.length) lid = [[x, b], ...seal, [x, Ro + w], [x - Math.max(tf, t), Ro + w], [x - Math.max(tf, t), b]]; if (!dished) front = x - (step.length ? t : Math.max(tf, t));
    held = { kind: 'bolts', x: x - (dished || step.length ? tf : Math.max(tf, t)), pcd: Ro + w - Math.max(1.05 * dia, 0.472 * w), n: S.n, dia, length: tf + cf + 1.2 * dia };
  } else {
    // a lid in the bore: O-rings next to the gas, and in front of them what holds it
    end = kind === 'ring' ? xr - z(S.h) - z(S.land) : kind === 'thread' ? x - z(S.seal) - joint - 1 : x - z(S.seal) - joint; from = x + run + 1; const A = a, W = Ro + out, zone = x + 1; // the ring is full as far as the lid goes
    tube = (u) => { const v = 1 - ease((u - zone) / run); return [Ri - inn * v, Ro + out * v]; }; face = [[end, A], [end, W]]; xs.push(...even(zone, zone + run, 12));
    const g1 = x - 1, g2 = g1 - GROOVE.wide - GROOVE.lip; for (const g of [g1, g2]) rings.push({ at: 'lid', x: g - GROOVE.wide / 2, r: a - SECTION * 0.95, section: SECTION });
    const teeth: Pt[] = finely(kind === 'thread' ? even(0, 1, 6).slice(0, 6).flatMap((u): Pt[] => { const p = joint / 6, v = x - z(S.seal) - u * joint; return [[v - 0.15 * p, rest], [v - 0.65 * p, rest - Math.min(1.5, 0.9 * p)]]; }) : []), skirt = rest - z(S.rimT), over = !dished && depth > t + 0.3;
    const rimTop: Pt[] = dished ? [[xr, rest], ...outside.slice().reverse()] : over ? [[xr, rest], [xr, skirt], [x - t, skirt], [x - t, b]] : [[xr, rest], [x - t, b]];
    lid = [...inside, [x, rest], ...finely(grooveIn(g1, rest)), ...finely(grooveIn(g2, rest)), ...teeth, ...rimTop]; if (!dished) front = Math.min(xr, x - t) === x - t ? x - t : x - t;
    if (kind === 'ring') { const h = z(S.h), g = z(S.g); lock = [[xr - h, a - Math.max(g, 0.03 * Ro)], [xr - 0.05, a - Math.max(g, 0.03 * Ro)], [xr - 0.05, a + g], [xr - h, a + g]]; face = [[xr, A], [xr, A + g], [xr - h, A + g], [xr - h, A], [end, A], [end, W]]; }
    if (kind === 'pins') held = { kind: 'pins', x: end + EDGE * z(S.size), n: S.n, dia: z(S.size), from: a - z(S.rimT), to: W };
  }
  // the plug: a plate on the face of the lid, and a stem that fills the hole
  const top = front, shoulder = b + seat - 0.5, o = z(P.o.r), sec = z(P.o.section), gw = 1.25 * sec, stem = b - 0.1; rings.push({ at: 'plug', x: top - 0.75 * sec, r: o, section: sec });
  const plug: Pt[] = [[top - plate, 0], [top - plate, shoulder - 1.2], [top - plate + 1.2, shoulder], [top, shoulder], ...finely([[top, o + gw], [top - 1.6 * sec, o + gw], [top - 1.6 * sec, o - gw], [top, o - gw]]), [top, stem], [back, stem], [back, 0]], head = Math.min(top - plate, end);
  // the insulation on the lid as far as the tube, and the free space in front of the charge, which everything reads that asks how much gas there is
  const more = (u: number) => Ri - thin - (tE - thin) * ease((-u - L - 1) / 22), line = (u: number) => tube(u)[0] - (Ri - more(u)), r1 = b + 2; let lining: Pt[] | null, bare: Pt[], coat: FrontShape['coat']; const under = (u0: number): Pt[] => [...new Set([u0, ...xs.filter((u) => u > u0 && u < -L - 1)])].sort((p, q) => p - q).map((u): Pt => [u, tube(u)[0] - 0.15]), beside = (u0: number): Pt[] => even(u0, -L - 1, 8).map((u): Pt => [u, line(u)]);
  if (dished) {
    const A = a - z(S.rimT), B = A / 2, xc = kind === 'bolts' ? x : x - z(S.seal), edge = Math.max(z(S.rimT) + 2, tE), A2 = a - edge, B2 = Math.max(0.2 * A2, B - tE), skin = inside.filter(([, r]) => r >= r1).map(([u, r]): Pt => [u + 0.15, r - 0.1]), inner = dish(xc, A2, B2, r1, A2, 30).map(([u, r]): Pt => [u + Math.max(0, back + tE - u) * fillet((r - b - seat + 2) / 9), r]);
    lining = [[Math.max(back + 0.15, skin[0][0]), r1], ...skin, [x, A2], ...inner.slice().reverse()]; bare = [[back, 0], [back, r1], ...inner, [x, A2], [x, line(x)], ...even(x, -L, 8).slice(1).map((u): Pt => [u, line(u)])]; coat = { inner: beside(x + GAP), outer: under(x + GAP) };
  } else {
    const xi = x + tE, R1 = line(xi), cr = Math.min(0.4 * R1, Math.max(3, c - tE)), arc = even(0, Math.PI / 2, 6).map((q): Pt => [xi + cr - cr * Math.cos(q), R1 - cr + cr * Math.sin(q)]);
    lining = kind === 'flat' ? null : [[x + 0.15, r1], [x + 0.15, tube(x)[0] - 0.3], [xi, tube(x)[0] - 0.3], [xi, r1]]; // that of a flat end is one piece with that of the tube
    bare = [[back, 0], [back, r1], [xi, r1], ...(kind === 'flat' ? arc : [[xi, line(xi)] as Pt]), ...even(xi, -L, 8).filter((u) => u > xi + (kind === 'flat' ? cr : 0) + 1e-6).map((u): Pt => [u, line(u)])];
    coat = kind === 'flat' ? { inner: [[xi, r1], ...arc, ...beside(xi + cr).slice(1)], outer: [[x + 0.15, r1], [x + 0.15, Ri - c], ...even(0, Math.PI / 2, 8).slice(1).map((q): Pt => [x + c - c * Math.cos(q) + 0.15 * Math.cos(q), Ri - c + c * Math.sin(q) - 0.15 * Math.sin(q)])] } : { inner: beside(xi + GAP), outer: under(xi + GAP) };
  }
  return { s: S, x, end, head, from, tube, xs, face, lid: lid && once(lid), lock, plug, rings, lining: lining && once(lining), coat, bare, held, wide: Ro + out, fine };
}
/** The free space in front of the charge, mm in the real size: how far it goes along the axis, and how long a piece of the whole bore holds as much gas. The one place that says it: the chamber, the burn and the picture read this. */
export function headSpace(d: MotorDesign): { deep: number; room: number } | null {
  const q = frontShape(d); if (!q) return null; const k = sizeOf(d), R = liningOd(at200(d)) / 2; let v = 0; for (let i = 1; i < q.bare.length; i++) { const [x0, r0] = q.bare[i - 1], [x1, r1] = q.bare[i]; v += ((x1 - x0) * (r0 * r0 + r0 * r1 + r1 * r1)) / 3; } return { deep: (-d.grainLength / 2 / k - q.bare[0][0]) * k, room: (v / (R * R)) * k };
}
/** How far the faces of a bolted front stand apart at the O-ring, of a 200 mm motor, mm for each MPa above a fifth of what its bolts hold: till there the tightening keeps them shut. Then the narrow flange pivots on its outer edge. Finite elements with contact, lids of 7075. */
const PIVOT = { flat: 0.022, dished: 0.013 };
/** How far the edge of a lid in the bore draws in at its seal, mm. A flat lid turns at its edge like a plate that is free there. A dish pulls at the inside of its rim while the joint holds the outside, so the rim rolls in, against its own hoop stiffness and that of the dish. Within about half to one and a half times of finite elements with contact. */
function drawsIn(s: FrontSizes, m: { E: number; nu: number }, p: number): number {
  const { a, t } = s, at = 0.45 * s.seal; if (s.flat) return ((1.5 * (1 - m.nu) * p * a ** 3) / (m.E * t ** 3)) * Math.max(0, t / 2 - at);
  const lever = Math.max(0, (s.kind === 'pins' ? s.rimT / 2 : s.rimT) - t / 2), stiff = (m.E * s.rimT * s.depth ** 3) / (12 * a * a) + ((m.E * t ** 3) / (12 * (1 - m.nu ** 2))) * (1.285 / Math.sqrt(a * t)); return ((p * a * lever) / 2 / stiff) * Math.max(0, s.depth / 2 - at);
}
/** How a joint opens at the seal under a pressure p, MPa: mm, and as a share of the section of its O-ring. Null where there is no joint. Nothing is lost by it in the game: it is shown. */
export function frontOpens(d: MotorDesign, p: number): { mm: number; share: number; say: 'small' | 'much' | 'too much' } | null {
  const s = frontOf(d); if (!s || s.kind === 'flat') return null; const m = ELASTIC[metalOf(d).look === 'wound' ? (d.closureMat ?? 'al') : (d.caseMat ?? 'd6ac')], k = sizeOf(d);
  const mm = s.kind === 'bolts' ? k * PIVOT[s.flat ? 'flat' : 'dished'] * Math.max(0, p - 0.2 * s.checks.find((c) => c.key === 'bolts')!.p) : endRing({ R: caseRi(d), t: d.wall, side: s.side, rise: s.rise, L: s.seal + s.joint, runout: s.run, seal: 0.55 * s.seal, E: m.E, nu: m.nu, p }).seal + drawsIn(s, ELASTIC[d.closureMat ?? 'al'], p), share = mm / (2 * SECTION * k); return { mm, share, say: share > 0.1 ? 'too much' : share > 0.05 ? 'much' : 'small' };
}
