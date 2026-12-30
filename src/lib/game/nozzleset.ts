// The aft end of the motor as solid parts, of a 200 mm case: the joint on the case, the closure, and the nozzle or the ring of nozzles in it, with the wall behind the gas for the heat model.
// The gas path comes from nozzlepath.ts. A nozzle is drawn about its own axis; a piece with `n` stands n times on a circle of radius `at`, and one with `holes` has them through it.
// Which kinds there are: today's nozzle, with a straight cone or a contoured one; two to six small ones in a flat closure; one that reaches into the case; one at the end of a blast tube.
import { closurePlate } from '../closures.ts';
import type { Station } from './heat.ts';
import { closureOf, coneOf, insertWall, lined, liningOf, pinsOf, ringOf, strengths, type MotorDesign } from './motor.ts';
import { at200, caseRi, liningOd, sizeOf } from './size.ts';
import { bellOnly, oneOf, shaped, special, wallAt, wideOf, type Pt } from './nozzlepath.ts';
import type { Piece } from './outline.ts';
import { EDGE } from './pins.ts';
import { metalWord } from './stock.ts';

const Ro = 100, held = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// ---- the joint between the case and the closure ----
/** Where the case ends and how far its ring stands out, of a 200 mm case. A pinned joint has one row of pins at `x`, through the ring and a skirt of the closure that ends at `back`. */
export interface Joint { kind: 'flange' | 'thread' | 'pins'; fx: number; fw: number; pin: { x: number; n: number; dia: number; skirt: number; back: number } | null }
export function jointOf(real: MotorDesign): Joint {
  const k = sizeOf(real), L = at200(real).grainLength / 2; if (real.joint === 'thread') return { kind: 'thread', fx: L + 54, fw: ringOf(real) / k, pin: null };
  if (real.joint !== 'pins') return { kind: 'flange', fx: L + 50, fw: Math.max(18, 2.25 * ((real.bolts?.size ?? 8) / k)), pin: null };
  // two diameters of metal in front of the pins, and 3 mm more for what the seal groove takes away, and the pins clear of the groove; two diameters behind them in the case
  const j = pinsOf(real), dia = j.size / k, x = L + Math.max(24.4 + EDGE * dia + 3, 43 + dia / 2); return { kind: 'pins', fx: x + EDGE * dia, fw: ringOf(real) / k, pin: { x, n: j.n, dia, skirt: j.skirt / k, back: x + dia } };
}
/** The outside of the closure from its end face round the joint and the seal groove, to the front: `top` is where the end face would stand for a plate as thick as t. */
function edgeOf(real: MotorDesign, j: Joint, top: number): Pt[] {
  const L = at200(real).grainLength / 2, Ri = caseRi(at200(real)), { fx, fw } = j, groove: Pt[] = [[L + 40, Ri - 0.1], [L + 40, Ri - 4], [L + 34, Ri - 4], [L + 34, Ri - 0.1]];
  const by: Pt[] = j.kind === 'thread' ? [[top, Ro + 3], [fx + 0.2, Ro + 3], [fx + 0.2, Ri - 0.1], ...Array.from({ length: 6 }, (_, i): Pt[] => [[fx - 0.4 - 2 * i, Ri - 0.1], [fx - 1.4 - 2 * i, Ri - 1.5]]).flat()] : j.kind === 'pins' ? [[top, Ri - 0.1]] : [[top, Ro + fw], [fx, Ro + fw], [fx, Ri - 0.1]];
  return [...by, ...groove];
}
/** The end face for a plate of t: behind the flange, behind the thread, or at the end of the skirt round the pins. */
const topOf = (j: Joint, t: number) => (j.kind === 'thread' ? j.fx + (8 * t) / 14 : j.kind === 'pins' ? j.pin!.back : j.fx + t);

/**
 * Thickness of the plate of the aft closure, of a 200 mm case: what a flat plate held at its edge needs in order to be as
 * strong as the case (closures.ts), so a case for more pressure gets a heavier closure. The hole for the nozzle, which
 * weakens the plate, and the cone behind it, which stiffens it, are left out. It stays between 7 and 35 mm.
 */
export function closurePlateOf(real: MotorDesign) {
  const d = at200(real), S = strengths(d), uts = closureOf(d).uts, t = 14, stress = Math.min(S.case, S.dome) * closurePlate(2 * caseRi(d), t, 0.33, 'fixed', { uts, yield: uts }).s; return held(t * Math.sqrt(stress / uts), 7, 35);
}
/** A flat closure with several nozzles, of a 200 mm case: the hole for each of them, the share of the metal that is left on the circle through the holes, and the plate that it needs for that, at most 45 mm, and never past the end of the cones or so far that a hole for them would meet the seal. The net section is a screen and not a code check. */
export function plateOf(real: MotorDesign): { t: number; hole: number; left: number } {
  const t0 = closurePlateOf(real), o = oneOf(real); if (o.n < 2) return { t: t0, hole: 0, left: 1 }; const face = at200(real).grainLength / 2 + 38, room = caseRi(at200(real)) - 6 - o.pitch; let t = t0, hole = o.hole, left = 1, most = Math.min(45, o.exitX - 1 - face); while (most > 7 && face + most > o.throatX + 24 * o.q && o.out(face + most) > room) most -= 0.5;
  for (let i = 0; i < 6; i++) { hole = Math.max(o.hole, face + t > o.throatX + 24 * o.q ? o.out(Math.min(o.exitX, face + t)) + 0.5 : 0); left = Math.max(0.15, 1 - (o.n * hole) / (Math.PI * o.pitch)); t = Math.min(most, t0 / Math.sqrt(left)); } return { t, hole, left };
}
/**
 * The closure by hand, for those that the finite-element model leaves out: a flat plate held at its edge, with the metal that the holes leave. `t`: mm in the real size. `p`: the pressure at which its stress reaches
 * the strength of the metal, MPa. `say`: how that was worked out. Nothing in the game is judged by it.
 */
export function plateByHand(real: MotorDesign): { t: number; left: number; p: number; say: string } {
  const { t, left } = plateOf(real), k = sizeOf(real), m = closureOf(real), uts = m.uts, p = (uts * left) / closurePlate(2 * caseRi(real), t * k, 0.33, 'fixed', { uts, yield: uts }).s, n = oneOf(real).n;
  return { t: t * k, left, p, say: `A flat plate of ${metalWord(m)}, ${(t * k).toFixed(1)} mm thick and held at its edge${n > 1 ? `, of which the ${n} holes leave ${Math.round(100 * left)}% on the circle through them` : ''}, reaches its strength of ${uts} MPa at ${p.toFixed(1)} MPa.` };
}
/** The wall of a blast tube, of a 200 mm motor: as strong as the case, in the metal of the closure, and at least 1.5 mm in the real size. */
export const tubeWall = (real: MotorDesign) => { const d = at200(real), o = oneOf(real), S = strengths(real), p = Math.min(S.case, S.dome), r = o.bore + o.liner; return Math.max(1.5 / sizeOf(real), r * (Math.exp(p / closureOf(d).uts) - 1)); };

const inletR = (d: MotorDesign) => Math.min(91, caseRi(d) - 6), kneeOf = (d: MotorDesign) => Math.max(77, Math.min(inletR(d), 67 + wideOf(d))); // the funnel in front of the insert: at its mouth, and where it bends. A very wide throat pushes the metal round it outwards
/** The metal of the aft closure of a 200 mm motor with one nozzle behind it: the line that carries the nozzle parts, the line outside it, and the plate. */
export function closureShape(real: MotorDesign) {
  const d = at200(real), j = jointOf(real), { throatX: T, exitX, out: cone } = oneOf(real), t = closurePlateOf(real), f = t / 14, end = Math.min(T + 64, exitX), mid = Math.min(T + 34, (T + 24 + end) / 2), start = d.grainLength / 2 + 24.4, Ri = caseRi(d), wide = wideOf(d), knee = kneeOf(d);
  const inner: Pt[] = [[start, Math.min(liningOd(d) / 2 - 0.2, Ri - 7)], [T - 64, inletR(d)], [T - 50, knee], [T - 36, 61 + wide], [T + 24, cone(T + 24)], [end, cone(end)]];
  const outer: Pt[] = [[T - 50 + 16 * f, wide ? Math.min(100, knee + 9 * f) : 77 + 9 * f], [T - 36 + 18 * f, wide ? Math.min(99, 61 + wide + 9 * f) : 61 + 9 * f], [Math.max(mid, T - 34 + 18 * f), 0], [end, cone(end) + 7.8 * f]]; outer[2][1] = Math.max(cone(outer[2][0]) + 6.5 * f, cone(T + 24) + 5 * f);
  if (j.kind !== 'pins') return { t, inner, outer, start, rim: [topOf(j, t), j.kind === 'thread' ? Math.max(Ri - 8, outer[0][1] + 1) : 102] as Pt }; // the end face, down to where the plate turns into the housing
  outer[0][1] = Math.min(outer[0][1], Ri - 2); const r = held(outer[0][1] + 1, Ri - j.pin!.skirt, Ri - 1), x = start + 29.6 + 8 * f, rim: Pt = [Math.max(x, j.pin!.back), r]; return { t, inner, outer: rim[0] > x ? [[x, r] as Pt, ...outer] : outer, start, rim }; // the skirt round the pins stands behind the plate
}

// ---- the parts that see the gas ----
/** The parts of one nozzle that wear, of a 200 mm motor. `worn`: how much the wall has gone back at a place along the axis, mm, less than 0 under a deposit. `also`: places at which the line needs a point, because the loss changes there. `backing` is there for a sleeve of metal, whose room graphite fills, and behind a thin insert, where phenolic does. */
export function wearing(real: MotorDesign, worn: (x: number) => number, also: number[] = []): { insert: Pt[]; backing: Pt[] | null; cone: Pt[] } {
  const d = at200(real), o = oneOf(real), { throatX: T, exitX: X, q: k, ins, out } = o, more = also.filter((x) => x > o.path[0][0] && x < X && !o.path.some(([v]) => Math.abs(v - x) < 1e-3)).map((x): Pt => [x, wallAt(o.path, x)]), path = more.length ? [...o.path, ...more].sort((a, b) => a[0] - b[0]) : o.path, lip = path.indexOf(o.path[o.lip]), after = path.indexOf(o.path[o.after]), A = T + 24 * k, share = liningOf(d, o), q = path.map(([x, r], i): Pt => [x, Math.min(r + worn(x), (x > A + 0.1 * k ? out(x) : share < 1 && i >= lip ? r + share * (ins(x) - r) : ins(x)) - 0.8 * k * share)]), line = path.slice(lip, after + 1).reverse().map(([x, r]): Pt => [x, r + share * (ins(x) - r)]), rim: Pt[] = [[A, ins(A)], [T - 36 * k, ins(T - 36 * k)]];
  const back: Pt[] = shaped(d) ? path.slice(after + 1).filter(([x]) => x > A + 0.5 * k).reverse().map(([x]): Pt => [x, out(x)]) : [[X, out(X)]]; return { insert: [...q.slice(lip, after + 1), ...(share < 1 ? line : rim)], backing: share < 1 ? [...line.slice().reverse(), ...rim] : null, cone: [...q.slice(after), ...back, [A + 0.2 * k, out(A)]] };
}

/** The solid parts behind the case: the closure, the phenolic, the insert and the cone. */
export function solidsAft(real: MotorDesign): Piece[] {
  const d = at200(real), o = oneOf(real), { path, q, throatX: T, exitX: X, lip, n, ins, sleeve, out } = o, j = jointOf(real), list: Piece[] = [], many = n > 1 ? { n, at: o.pitch } : {}, add = (part: Piece['part'], stuff: Piece['stuff'], outline: Pt[], more: Partial<Piece> = {}) => { list.push({ part, stuff, outline, ...more }); };
  const L = d.grainLength / 2, Ri = caseRi(d), t0 = closurePlateOf(real), A = T + 24 * q, F = T - 36 * q, shell = (x: number) => (x <= A ? sleeve(x) : out(x));
  const hot = () => { const h = wearing(real, () => 0); add('throat', 'insert', h.insert, many); if (h.backing) add('throat', lined(d) ? 'backing' : 'wrap', h.backing, many); add('cone', 'cone', h.cone, many); };
  if (!special(d) || bellOnly(d)) {
    const c = closureShape(real); add('closure', 'closure', [...c.outer.slice().reverse(), c.rim, ...edgeOf(real, j, c.rim[0]), [c.start, Ri - 0.1], ...c.inner]);
    add('throat', 'wrap', [...path.slice(0, 4), ...c.inner.slice(0, 4).reverse()]); add('throat', 'wrap', [[F, ins(F) + 0.1], [A, ins(A) + 0.1], [A, sleeve(A)], [F, 60.8 + wideOf(d)]]); hot(); return list;
  }
  const end = Math.min(T + 64 * q, X), start = path[0][1], front: Pt[] = [[L + 24.4, start], [L + 24.4, Ri - 0.3], [L + 29.9, Ri - 0.3]]; // `front`: the phenolic between the insulation and the seal
  /** Metal round the sleeve and the first part of the cone, f of 9 mm thick there, and never into the next nozzle. */
  const housing = (from: number, f: number): Pt[] => { const room = n > 1 ? Math.min(o.pitch * Math.sin(Math.PI / n) - 0.5, Ri - (j.pin ? 8.5 : 1) - o.pitch) : Infinity, xs = [from, ...[A, (A + end) / 2, end].filter((x) => x > from + 0.5)], thick = (x: number) => f * (x <= A ? 9 - (3 * (x - F)) / (A - F) : 6 + (1.8 * (x - A)) / (end - A)); return xs.map((x): Pt => [x, Math.max(shell(x) + 1, Math.min(room, shell(x) + thick(x)))]); }, within = (from: number): Pt[] => [from, ...[A, (A + end) / 2, end].filter((x) => x > from + 0.5)].map((x): Pt => [x, shell(x)]);

  if (n > 1) {
    // a flat plate with a hole for each nozzle, phenolic in front of it, and the joint round it
    const { t, hole } = plateOf(real), a = L + 38, b = a + t, r = held(o.pitch + hole + 1, Ri - 8, Ri - 5), top = j.kind === 'pins' ? Math.max(b, j.pin!.back) : topOf(j, t0), m = Math.max(b, j.kind === 'pins' ? top : j.fx), holes = { n, r: hole, at: o.pitch };
    add('closure', 'closure', [[a, 0], [a, r], [b, r], [b, 0]], { holes }); add('closure', 'closure', [[L + 30, r], [m, r], ...(j.kind === 'pins' ? [] : [[m, Ri - 0.5], [top, Ri - 0.5]]) as Pt[], ...edgeOf(real, j, top), [L + 30, Ri - 0.1]]); if (end > b + 1) add('closure', 'closure', [...within(b), ...housing(b, Math.max(0.5, (t0 / 14) * q)).reverse()], many);
    add('throat', 'wrap', [[F, 0], [F, r - 0.1], [a - 0.1, r - 0.1], [a - 0.1, 0]], { holes }); add('throat', 'wrap', [front[0], [F, start], [F, r - 0.1], [L + 29.9, r - 0.1], front[2], front[1]]);
    // the sleeve fills the hole
    const c = Math.min(b, A); add('throat', 'wrap', [[F, ins(F) + 0.1 * q], [A, ins(A) + 0.1 * q], ...(b > A ? [...[A + 0.1, ...path.map(([x]) => x).filter((x) => x > A + 0.5 && x < b - 0.5), b].map((x): Pt => [x, out(x)]), [b, hole - 0.1]] : [[A, sleeve(A) - 0.1], [c, sleeve(c) - 0.1], [c, hole - 0.1]]) as Pt[], [F, hole - 0.1]], many);
  } else if (d.submerged) {
    // a dished closure from the joint to the end of the insert, with 10 mm of phenolic on it, and 6 mm more over the outside of the nose, which the gas reaches
    const seat = T + 8, tilt = Math.hypot(1, (seat - L - 34) / (Ri - 8 - sleeve(seat))), off = t0 * tilt, x1 = L + 34 + off, top = j.kind === 'pins' ? Math.max(x1, j.pin!.back) : topOf(j, t0), b0: Pt = [L + 24.4, start], b1: Pt = [seat - 10 * tilt, sleeve(seat - 10 * tilt)], from = Math.min(seat + off, end - 2);
    add('closure', 'closure', [[L + 30, Ri - 8], [L + 34, Ri - 8], ...within(seat), ...housing(from, t0 / 14).reverse(), [x1, Ri - 8], ...(top > x1 || j.kind !== 'pins' ? [[top, Ri - 8]] : []) as Pt[], ...edgeOf(real, j, top), [L + 30, Ri - 0.1]]);
    const w = (x: number) => b0[1] + ((x - b0[0]) * (b1[1] - b0[1])) / (b1[0] - b0[0]); let lo = F, hi = b1[0]; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (m < b0[0] || w(m) > sleeve(m) + 6) lo = m; else hi = m; }
    add('throat', 'wrap', [b0, b1, [seat - 0.1, sleeve(seat)], [L + 34, Ri - 8.1], [L + 29.9, Ri - 8.1], front[2], front[1]]); add('throat', 'wrap', [[F, ins(F) + 0.1], [A, ins(A) + 0.1], [A, sleeve(A) - 0.1], [F, sleeve(F) - 0.1]]);
    const top6 = (x: number) => Math.max(sleeve(Math.max(F, x)) + 0.5, Math.min(sleeve(Math.max(F, x)) + 6, x > b0[0] ? w(x) : Infinity)); // thick insulation leaves less room beside the nose
    add('throat', 'wrap', [[F - 4, ins(F) - 6], [F - 4, top6(F - 4)], [F, top6(F)], [Math.max(lo, F + 0.1), top6(Math.max(lo, F + 0.1))], b1, [F, sleeve(F)], [F, ins(F) - 6]]);
  } else {
    // the funnel of today's closure, the tube, and a cup at its end that holds the insert
    const f = t0 / 14, tw = tubeWall(real), r = o.bore + o.liner, xe = L + 70, w = Math.max(77, r + 6), tp = Math.max(5, 6 * f), top = j.kind === 'pins' ? Math.max(L + 54 + 8 * f, j.pin!.back) : topOf(j, t0), wide = r >= sleeve(F), rim = held(w + 9 * f + 1, Ri - 8, Ri - 1), x0 = L + 56 + 16 * f;
    const funnel: Pt[] = [[L + 24.4, Math.min(liningOd(d) / 2 - 0.2, Ri - 7)], [L + 42, inletR(d)], [L + 56, w], [xe, r], [F, r], [F + 0.1, sleeve(F)]], cup = housing(wide ? F + tp : F - tp, f), back = Math.max(xe + 18 * f + 9 * f, x0 + 12); if (!wide) cup[0][1] = sleeve(F) + 9 * f;
    const outside: Pt[] = [[x0, Math.min(w + 9 * f, Ri - 2)], [Math.max(x0 + 2, xe + 18 * f), r + Math.max(tw, 9 * f)], [back, r + tw], [cup[0][0], r + tw], ...cup];
    add('closure', 'closure', [...funnel, ...within(F + 0.2).slice(1), ...outside.reverse(), ...(j.kind === 'flange' ? [[top, 102]] : j.kind === 'thread' ? [[top, Math.max(Ri - 8, Math.min(w + 9 * f, Ri - 2) + 1)]] : [[Math.min(top, L + 54 + 8 * f), rim], [top, rim]]) as Pt[], ...edgeOf(real, j, top), [L + 24.4, Ri - 0.1]]);
    add('throat', 'wrap', [...path.slice(0, lip + 1), [F, r - 0.1], ...funnel.slice(0, 4).reverse()]); add('throat', 'wrap', [[F, ins(F) + 0.1], [A, ins(A) + 0.1], [A, sleeve(A) - 0.1], [F + 0.1, sleeve(F) - 0.1]]);
  }
  hot(); return list;
}

/** The wall behind the gas at any place along one nozzle, mm from the middle of the charge. `insert`: is it that of the insert, or else of the phenolic in front of it or of the cone? */
export function wallAft(real: MotorDesign, path: Pt[], throatX: number): (x: number) => Pick<Station, 'ratio' | 'layers'> & { r: number; insert: boolean } {
  const k = sizeOf(real), d = at200(real), o = oneOf(real), g = Math.sqrt(o.n), wrap = coneOf(d).heat, metal = closureOf(d).heat, x0 = path[0][0], plain = !special(d) || bellOnly(d), long = 60 * o.q * k;
  const Rg = liningOd(real) / 2, back: Pt[] = [[x0, Rg], [throatX - 64 * k, inletR(d) * k], [throatX - 50 * k, kneeOf(d) * k], [throatX - 36 * k, (61 + wideOf(d)) * k], [throatX + 24 * k, o.out(o.throatX + 24 * o.q) * k]];
  return (x) => {
    const u = x / k, wide = wallAt(path, x), nose = u >= o.throatX - 36 * o.q - 1e-9, r = nose ? wide / g : wide, carbon = nose && u <= o.throatX + 24 * o.q + 1e-9;
    // behind the gas in front of the insert: today's funnel, or 10 mm of phenolic on the closure, or the liner of the tube on its wall
    const t = Math.max(3, plain ? (carbon || !nose ? wallAt(back, x) : o.out(u) * k) - r : carbon ? o.sleeve(u) * k - r : nose ? o.out(u) * k - r : o.tube && u > o.tube[0] ? o.liner * k : 10 * k), behind = o.tube && !nose && u > o.tube[0] ? tubeWall(real) : plain || nose ? 25 * o.q : closurePlateOf(real);
    return { ratio: (wide / (real.throatD / 2)) ** 2, r, insert: carbon, layers: carbon ? insertWall(real, u, r) : [{ m: wrap, t }, ...(x < throatX + long ? [{ m: metal, t: behind * k }] : [])] }; // where the insert stands, the wall is that of the wear during the burn (motor.ts)
  };
}
/** The same at places along one nozzle, for the heat model: rings round the gas, one of them at the throat. `count`: how many places. */
export function stationsAft(real: MotorDesign, path: Pt[], throatX: number, exitX: number, count: number): Station[] {
  const at = wallAft(real, path, throatX), x0 = path[0][0], atThroat = Math.round(((throatX - x0) / (exitX - x0)) * (count - 1)), own = special(at200(real)); return Array.from({ length: count }, (_, i) => { const { ratio, r, layers } = at(own && i === atThroat ? throatX : x0 + ((exitX - x0) * i) / (count - 1)); return { ratio, r, throat: i === atThroat, before: i < atThroat, layers }; });
}
