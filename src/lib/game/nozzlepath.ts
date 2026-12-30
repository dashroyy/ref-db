// The gas path of the nozzles: today's straight cone, and those that are not one: several nozzles, a contoured cone, a submerged nozzle, a blast tube. It imports only sizes and types,
// because motor.ts reads it: the solid parts and the heat stations, which need motor.ts, stand in nozzleset.ts.
import type { MotorDesign } from './motor.ts';
import { at200, caseRi, liningOd, nozzlesOf, sizeOf } from './size.ts';
import { cone15, wallOf, wayIn } from './profile.ts';
export type Pt = [x: number, r: number]; // mm
export const special = (d: MotorDesign) => nozzlesOf(d) > 1 || !!d.contour || !!d.submerged || !!d.tubeL || !!d.profile;
/** Is the wall behind the throat another one than a straight cone at `coneDeg`? */
export const shaped = (d: MotorDesign) => !!d.contour || !!d.profile;
/** Is only the cone another one? Then all in front of it, and the closure, stays today's. */
export const bellOnly = (d: MotorDesign) => shaped(d) && nozzlesOf(d) === 1 && !d.submerged && !d.tubeL;
const RAD = Math.PI / 180, T15 = Math.tan(15 * RAD);
export const GAP = 6; // mm between the exits, of a 200 mm case

/** The radius of a wall at an axial position (mm). */
export const wallAt = (path: Pt[], x: number) => { for (let i = 1; i < path.length; i++) if (x <= path[i][0]) { const [a, b] = [path[i - 1], path[i]], k = Math.max(0, (x - a[0]) / (b[0] - a[0])); return a[1] + k * (b[1] - a[1]); } return path[path.length - 1][1]; };
/** Volume of a closed outline turned about the axis, mm³. */
export const volumeOf = (o: Pt[]) => { let v = 0; for (let i = 0; i < o.length; i++) { const [x, r] = o[i], [X, R] = o[(i + 1) % o.length]; v += (x * R - X * r) * (r + R); } return Math.abs((v * Math.PI) / 3); };

/** Wall angles of a contoured cone, degrees: at its start and at its lip. Two lines through the published table of optimised parabolas, within 2 degrees for a length of 0.6 to 1 and area ratios of 5 to 16. */
export function bellAngles(l: number, eps: number) { const a = Math.atan(T15 / l) / RAD, k = 4 * Math.log(eps / 8); return { from: a + 10 + k, to: Math.max(2, a - 7 - k) }; }
/**
 * The wall of a contoured cone after the throat, x from there: an arc of 0.382 throat radii, then a parabola that leaves it at the angle `from` and comes to the lip, `len` further on, at the angle `to`.
 * The section, the mass and the flow solver (cfd.ts) all take it from here.
 */
export interface Bell { len: number; arc: { r: number; x: number }; at(t: number): Pt; wall(x: number): number } // arc: its radius and where it ends. at: the parabola from 0 to 1. wall: the radius at x
export function bellOf(rt: number, re: number, len: number, share: number): Bell {
  // a very short cone, with little more than the throat at its lip, is nearly straight: there the angles keep 15% away from its mean slope, or no parabola fits between them
  const { from, to } = bellAngles(share, (re / rt) ** 2), mean = (re - rt) / len, a = Math.max(from * RAD, Math.atan(1.15 * mean)), rd = 0.382 * rt, xn = rd * Math.sin(a), rn = rt + rd * (1 - Math.cos(a)), tn = Math.tan(a), te = Math.min(Math.tan(to * RAD), (0.85 * (re - rn)) / (len - xn)), xq = (re - rn + xn * tn - len * te) / (tn - te), rq = rn + (xq - xn) * tn;
  const at = (t: number): Pt => { const u = 1 - t; return [u * u * xn + 2 * u * t * xq + t * t * len, u * u * rn + 2 * u * t * rq + t * t * re]; };
  return { len, arc: { r: rd, x: xn }, at, wall(x) { if (x <= xn) return rt + rd - Math.sqrt(rd * rd - x * x); let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (at(m)[0] < x) lo = m; else hi = m; } return at((lo + hi) / 2)[1]; } };
}

/** The way in from the front of the insert, x = `from`, to the throat: never wider there than the `wide` that the closure has for it. x from the throat. */
function inOf(way: ReturnType<typeof wayIn>, from: number, wide: number): Pt[] {
  const at = way.at(wide), a = Math.max(from, way.end), out: Pt[] = [[from, Math.min(wide, way.wall(from))]]; if (at > from + 0.05 && at < a - 0.05) out.push([at, wide]); if (a > from + 0.05) out.push([a, Math.min(wide, way.wall(a))]); for (const k of [0.75, 0.5, 0.25]) out.push([a * k, Math.min(wide, way.wall(a * k))]); return out;
}
const INS = 53.8, SLEEVE = 7, FACE = 28; // of a 200 mm case with one nozzle: outside of the insert at its front, the phenolic round it, and where the inner face of a closure with several nozzles stands behind the charge
/** The hole in such a closure for one nozzle, at least: the sleeve of the insert where it goes through. */
const holeOf = (q: number) => (INS + SLEEVE) * q - 2.5, lipOf = (q: number) => Math.max(3, 5.5 * q); // and the thickness of a cone at its lip
const WIDE = 34; // half of the widest throat that today's closure has room for, of a 200 mm case
/** How much further out the insert, its sleeve and the closure round it stand for a throat that is wider than that, of a 200 mm case. Only a bundle of sticks makes so much gas, and only one plain nozzle or a contoured one can be so wide. */
export const wideOf = (d: MotorDesign) => (nozzlesOf(d) > 1 ? 0 : Math.max(0, d.throatD / 2 / sizeOf(d) - WIDE));
/** The widest throat for which the closure still has room, mm. */
export const throatMax = (real: MotorDesign) => { const d = at200(real); return 2 * (nozzlesOf(d) > 1 || d.submerged || d.tubeL ? WIDE : Math.max(WIDE, Math.min(56, caseRi(d) - 35, liningOd(d) / 2 - 26))) * sizeOf(real); };
/** Where the insulation behind the charge ends, as in today's nozzle: with room for the seal groove. `d` is a 200 mm motor. */
const startOf = (d: MotorDesign) => { const ends = Math.min(d.aftInsulation ?? d.endInsulation ?? 2 * d.insulation, d.insulation + 0.1 * liningOd(d), 100 * (d.dome ?? 0.5) - ((d.domeWall ?? 1) - 1) * d.wall - 4); return Math.min(liningOd(d) / 2 - Math.max(4, ends - d.insulation), caseRi(d) - 9); };

/**
 * One real nozzle of a 200 mm motor, whatever its kind, in real radii about its own axis. `lip` and `after` are the places in the path where the insert starts and ends, and `q` its size against one nozzle as large as all.
 * `ins(x)`: outside of the insert. `sleeve(x)`: of the phenolic round it. `out(x)`: of the cone. `at`: how far its axis stands from that of the motor, `hole`: the hole it needs in the closure.
 */
export interface One { path: Pt[]; q: number; throatX: number; exitX: number; lip: number; after: number; n: number; pitch: number; ins(x: number): number; sleeve(x: number): number; out(x: number): number; liner: number; bore: number; hole: number; tube: [number, number] | null }
export function oneOf(real: MotorDesign): One {
  const d = at200(real), n = nozzlesOf(d), q = 1 / Math.sqrt(n), L = d.grainLength / 2, rt = (d.throatD / 2) * q, re = (d.exitD / 2) * q, Ri = liningOd(d) / 2, S = 200 * (d.submerged ?? 0), long = 200 * (d.tubeL ?? 0), bore = (d.throatD / 2) * Math.sqrt(d.tubeA ?? 3), s = Math.sin(Math.PI / n), t1 = lipOf(q);
  // a wide blast tube comes together in front of the insert, over 16 mm, and so does one in front of a way in that is drawn and narrower there
  const way = d.profile ? wayIn(d.profile, rt) : null, neck = long && (bore > 50 || (way && way.wall(-36 * q) < bore - 1)) ? 16 : 0, r3 = long ? (neck ? Math.max(50, rt + 7) : bore) : n > 1 ? Math.min(rt + 19 * q, 50 * q) : Math.max(Ri * 0.43, rt + 7), r2 = Math.max(Ri * 0.66, r3 + 5), T = n > 1 ? L + FACE + 36 * q : L + 106 - S + long, lipX = T - 36 * q, r1 = rt + 4.2 * q;
  const drawn = d.profile, cone = d.contour ?? drawn?.len;
  // the length of a contoured cone is a share of that of the ideal cone of 15 degrees with the same arc behind the throat, as in the published fits; a very short one still has to get past the insert
  const X = T + (cone ? Math.max(cone * cone15(rt, re), 26 * q) : 24 * q + (re - r1) / Math.tan(d.coneDeg * RAD));
  // a contoured cone opens faster at first, and a wide throat leaves little insert behind it: the insert, its sleeve and the start of the cone are that much wider there. Today's nozzle stays as it is
  const bell = drawn ? wallOf(drawn, rt, re, X - T) : d.contour ? bellOf(rt, re, X - T, d.contour) : null, wide = wideOf(d), extra = special(d) ? Math.max(0, (bell ? bell.wall(24 * q) : r1) - 36 * q - wide) : 0, hole = holeOf(q) + extra / 6 + wide, pitch = n > 1 ? (Math.max(re + t1, hole) + GAP / 2) / s : 0;
  const start = n > 1 ? Math.min(caseRi(d) - 9, Math.max(startOf(d), pitch + r3 + 2)) : S ? Math.max(startOf(d), 70) : startOf(d); // the insulation never stands in front of an inlet, or against the nose
  const front: Pt[] = n > 1 || S > 0 ? [[Math.min(L + 1, lipX - 9 * q), start], [lipX - 1, start]] : [[L + 24, start], [L + 34, Math.min(start - 3, Ri - 12)], ...(long ? [[L + 50, Math.max(r2, bore + 6)], [L + 70, bore], ...(neck ? [[lipX - neck, bore]] : [])] : [[L + 50, r2]]) as Pt[]];
  const path: Pt[] = [...front, ...(way ? inOf(way, -36 * q, r3).map(([x, r]): Pt => [T + x, r]) : ([[lipX, r3], [T - 18 * q, rt + 4.4 * q], [T - 8 * q, rt + 0.7 * q]] as Pt[])), [T, rt]], lip = front.length;
  if (!bell) path.push([T + 6 * q, rt + 0.3 * q], [T + 14 * q, rt + 1.7 * q], [T + 24 * q, r1], [X, re]);
  else {
    const b = bell, pts: Pt[] = [...[1, 2, 3].map((i): Pt => { const x = b.arc.r * Math.sin((Math.asin(b.arc.x / b.arc.r) * i) / 4); return [x, b.wall(x)]; }), ...('knots' in b ? b.knots.flatMap(([x, r], i, all): Pt[] => (!i ? [[x, r]] : drawn!.curve ? Array.from({ length: 5 }, (_, j): Pt => { const u = all[i - 1][0] + ((x - all[i - 1][0]) * (j + 1)) / 5; return [u, b.wall(u)]; }) : [[x, r]])) : Array.from({ length: 25 }, (_, i) => b.at(i / 24)))], cut = 24 * q, j = pts.findIndex(([x]) => x >= cut);
    pts.splice(j, pts[j][0] - cut < 1e-9 ? 1 : 0, [cut, wallAt(pts, cut)]); for (const [x, r] of pts) path.push([T + x, r]);
  }
  // the outside of the cone: straight as far as the closure holds it, and then it follows the gas, thinner and thinner
  const after = path.findIndex(([x]) => x >= T + 24 * q - 1e-9), A = T + 24 * q, out0 = 46 * q + extra + wide, E = Math.min(T + 64 * q, X), t0 = Math.max(3, out0 - path[after][1]), follow = (x: number) => wallAt(path, x) + t0 + ((x - A) * (t1 - t0)) / (X - A), ins = (x: number) => INS * q + wide - ((x - T + 36 * q) * (15 - extra / q)) / 60;
  return { path, q, throatX: T, exitX: X, lip, after, n, pitch, bore, liner: 8, hole, tube: long ? [L + 70, lipX - neck] : null, ins, sleeve: (x) => ins(x) + SLEEVE * q, out: bell ? (x) => (x < E ? out0 + ((x - A) * (follow(E) - out0)) / (E - A) : follow(x)) : (x) => out0 + ((x - A) * (re + t1 - out0)) / (X - A) };
}
/** The length of a drawn nozzle ÷ a cone of 15 degrees, as built: a very short one still has to get past the insert. */
export const drawnShare = (real: MotorDesign) => { const k = sizeOf(real), n = Math.sqrt(nozzlesOf(real)), c = cone15(real.throatD / 2, real.exitD / 2) / n; return Math.max(real.profile!.len, +((26 * k) / n / c).toFixed(4)); };
/** The gas path with the radii of one nozzle as large as all, in the real size: what the chamber, the Mach numbers and the ratios of the heat read. The places along the axis are the real ones. */
export function setOf(real: MotorDesign): { path: Pt[]; throatX: number; exitX: number } {
  const o = oneOf(real), k = sizeOf(real), w = Math.sqrt(o.n); return { throatX: o.throatX * k, exitX: o.exitX * k, path: o.path.map(([x, r], i): Pt => [x * k, r * k * (i >= o.lip ? w : 1)]) };
}
export const entranceSet = (d: MotorDesign): [number, number][] => { const s = setOf(d), L = d.grainLength / 2, seen = s.path.filter(([x]) => x <= s.throatX + 1e-9).map(([x, r]): [number, number] => [x - L, r]); return nozzlesOf(d) > 1 || d.submerged ? [[0, seen[0][1]], ...seen] : seen; };

/**
 * The largest exit diameter (of one nozzle as large as all) with which the ring of nozzles stays inside the case, mm: 1 mm inside a thick wall, and inside the skirt of a pinned closure. With two nozzles
 * the holes in the closure can be the limit first.
 */
export function exitMax(real: MotorDesign) {
  const n = nozzlesOf(real); if (n < 2) return 0.95 * real.caseOd; const d = at200(real), q = 1 / Math.sqrt(n), s = Math.sin(Math.PI / n), t1 = lipOf(q), Ri = caseRi(d), room = d.joint === 'pins' ? Ri - 9 : Math.min(98, Ri - 0.8);
  return ((2 * Math.min((room - t1 - (t1 + GAP / 2) / s) / (1 + 1 / s), (Ri - 5.5 - holeOf(q)) * s - t1 - GAP / 2)) / q) * sizeOf(real);
}
