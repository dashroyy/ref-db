// The gas path of the nozzles that are not today's one straight cone: several nozzles, a contoured cone, a submerged nozzle, a blast tube. It imports only sizes and types,
// because motor.ts reads it: the solid parts and the heat stations, which need motor.ts, stand in nozzleset.ts.
import type { MotorDesign } from './motor.ts';
import { at200, caseRi, grainOd, nozzlesOf, sizeOf } from './size.ts';
export type Pt = [number, number];
export const special = (d: MotorDesign) => nozzlesOf(d) > 1 || !!d.contour || !!d.submerged || !!d.tubeL;
const RAD = Math.PI / 180, T15 = Math.tan(15 * RAD);
export const GAP = 6; // mm between the exits, of a 200 mm case
/** Wall angles of a contoured cone, degrees: at its start and at its lip. Two lines through the published table of optimised parabolas, within 2 degrees for a length of 0.6 to 1 and area ratios of 5 to 16. */
export function bellAngles(l: number, eps: number) { const a = Math.atan(T15 / l) / RAD, k = 4 * Math.log(eps / 8); return { from: a + 10 + k, to: Math.max(2, a - 7 - k) }; }

export interface One { path: Pt[]; q: number; throatX: number; exitX: number; lip: number; after: number; n: number; pitch: number; out(x: number): number; liner: number; bore: number; tube: [number, number] | null }
/** One nozzle of a 200 mm motor: its gas path in real radii. `lip` and `after` are the places in the path where the insert starts and ends. */
export function oneOf(real: MotorDesign): One {
  const d = at200(real), n = nozzlesOf(d), q = 1 / Math.sqrt(n), L = d.grainLength / 2, rt = (d.throatD / 2) * q, re = (d.exitD / 2) * q, Ri = grainOd(d) / 2, start = caseRi(d) - 10, S = 200 * (d.submerged ?? 0), long = 200 * (d.tubeL ?? 0), bore = (d.throatD / 2) * Math.sqrt(d.tubeA ?? 3);
  const r3 = long ? bore : n > 1 ? rt + 19 * q : Math.max(Ri * 0.43, rt + 7), r2 = Math.max(Ri * 0.66, r3 + 5), T = n > 1 ? L + 28 + 36 * q : L + 106 - S + long, lipX = T - 36 * q;
  const cone15 = 24 * q + (re - rt - 4.2 * q) / T15, straight = 24 * q + (re - rt - 4.2 * q) / Math.tan(d.coneDeg * RAD), len = d.contour ? d.contour * cone15 : straight, X = T + len;
  const front: Pt[] = n > 1 || S > 0 ? [[Math.min(L + 1, lipX - 9 * q), start], [lipX - 1, start]] : long ? [[L + 24, start], [L + 34, Math.min(start - 3, Ri - 12)], [L + 50, Math.max(r2, bore + 6)], [L + 70, bore]] : [[L + 24, start], [L + 34, Math.min(start - 3, Ri - 12)], [L + 50, r2]];
  const path: Pt[] = [...front, [lipX, r3], [T - 18 * q, rt + 4.4 * q], [T - 8 * q, rt + 0.7 * q], [T, rt]], lip = front.length;
  if (!d.contour) path.push([T + 6 * q, rt + 0.3 * q], [T + 14 * q, rt + 1.7 * q], [T + 24 * q, rt + 4.2 * q], [X, re]);
  else {
    const { from, to } = bellAngles(d.contour, (re / rt) ** 2), a = from * RAD, rd = 0.382 * rt, xn = rd * Math.sin(a), rn = rt + rd * (1 - Math.cos(a)), tn = Math.tan(a), te = Math.tan(to * RAD), xq = (re - rn + xn * tn - len * te) / (tn - te), rq = rn + (xq - xn) * tn, pts: Pt[] = [];
    for (let i = 1; i < 4; i++) pts.push([rd * Math.sin((a * i) / 4), rt + rd * (1 - Math.cos((a * i) / 4))]);
    for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t; pts.push([u * u * xn + 2 * u * t * xq + t * t * len, u * u * rn + 2 * u * t * rq + t * t * re]); }
    const cut = 24 * q, j = pts.findIndex(([x]) => x >= cut), [x0, r0] = pts[j - 1], [x1, r1] = pts[j]; pts.splice(j, pts[j][0] - cut < 1e-9 ? 1 : 0, [cut, r0 + ((r1 - r0) * (cut - x0)) / (x1 - x0)]); for (const [x, r] of pts) path.push([T + x, r]);
  }
  const after = path.findIndex(([x]) => x >= T + 24 * q - 1e-9), ra = path[after][1], t0 = Math.max(3, 46 * q - ra), t1 = Math.max(3, 5.5 * q), pitch = n > 1 ? Math.max((re + t1 + GAP / 2) / Math.sin(Math.PI / n), (50 * q + 2) / Math.sin(Math.PI / n)) : 0;
  const at = (x: number) => { let i = 1; while (i < path.length - 1 && x > path[i][0]) i++; const [a, b] = [path[i - 1], path[i]]; return a[1] + ((x - a[0]) / (b[0] - a[0] || 1)) * (b[1] - a[1]); };
  return { path, q, throatX: T, exitX: X, lip, after, n, pitch, bore, liner: 8, tube: long ? [L + 70, lipX] : null, out: (x) => at(x) + t0 + ((x - T - 24 * q) * (t1 - t0)) / (X - T - 24 * q) };
}
/** The gas path with the radii of one nozzle as large as all, in the real size. */
export function setOf(real: MotorDesign): { path: Pt[]; throatX: number; exitX: number } {
  const o = oneOf(real), k = sizeOf(real), w = Math.sqrt(o.n); return { throatX: o.throatX * k, exitX: o.exitX * k, path: o.path.map(([x, r], i): Pt => [x * k, r * k * (i >= o.lip ? w : 1)]) };
}
export const entranceSet = (d: MotorDesign): [number, number][] => { const s = setOf(d), L = d.grainLength / 2; return [[0, s.path[0][1]] as [number, number], ...s.path.filter(([x]) => x <= s.throatX + 1e-9).map(([x, r]): [number, number] => [x - L, r])]; };

/** The largest exit diameter (of one nozzle as large as all) with which the ring of nozzles stays inside the case, mm. */
export function exitMax(real: MotorDesign) { const n = nozzlesOf(real), q = 1 / Math.sqrt(n), s = Math.sin(Math.PI / n), t1 = Math.max(3, 5.5 * q), k = sizeOf(real); return n > 1 ? ((2 * (98 - t1 - (t1 + GAP / 2) / s)) / (1 + 1 / s) / q) * k : 0.95 * real.caseOd; }

