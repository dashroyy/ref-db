// The shapes that the animated drawings of the guide are made of (src/game/scene.ts draws them). They come from the geometry that the game computes with, so a drawing shows a real motor.
// No page and no canvas in here.
//   chargeAt(d, y)   the charge cut along its axis after a web of y mm, as outlines: above the axis through a point of the port, below it between two
//   flameAt(d, y)    the faces that burn then, as lines
//   coreAt(d, y)     what the gas fills: from the front of the charge through the nozzle to the exit
//   burnsAt(f, u)    the state of a firing after the share u of its time
import { frontRadii } from '../grain.ts';
import { radiiAt } from '../grain3d.ts';
import { chargeOf, type Firing, type MotorDesign } from './motor.ts';
import { nozzlePath, wallAt, type Pt } from './outline.ts';

type Cut = { rear: boolean; line: Pt[] };
const fan = (d: MotorDesign, l: { port: MotorDesign['port'] | null }) => { const p = l.port as { kind: string; arms?: number; points?: number; slots?: number } | null; return p?.kind === 'drawn' ? Math.PI / p.arms! : p?.kind === 'star' ? Math.PI / p.points! : p?.kind === 'slots' ? Math.PI / p.slots! : 0; };
/** x from the middle of the charge, r from the axis, both in mm. `s`: 1 above the axis, −1 below it. What has burned away is left out. */
function halves(d: MotorDesign, y: number, s: 1 | -1): { rear: boolean; x: number[]; r: number[]; R: number }[] {
  const c = chargeOf(d), L = d.grainLength / 2, back = d.rear ? d.grainLength * (1 - d.rear.share) - 1e-6 : Infinity, out: { rear: boolean; x: number[]; r: number[]; R: number }[] = [];
  if (d.port.kind === 'end') { const x1 = d.grainLength - y, R = c.od / 2; return x1 > 0 ? [{ rear: false, x: [-L, x1 - L], r: [0, 0], R }] : []; }
  for (const p of c.pieces) for (const l of p.lengths) { const a = Math.max(l.from, p.fore && l.from <= p.from + 1e-6 ? p.from + y : l.from), b = Math.min(l.to, p.aft && l.to >= p.to - 1e-6 ? p.to - y : l.to), R = (l.od ?? c.od) / 2; if (!l.port || b <= a) continue;
    const n = Math.max(2, Math.min(24, Math.ceil((b - a) / 12))), e = Math.min(0.01, (b - a) / 4), x = Array.from({ length: n + 1 }, (_, i) => a + e + ((b - a - 2 * e) * i) / n), q = fan(d, l as never), r = x.map((v) => Math.min(R, radiiAt(c, p, v, y, [s > 0 ? 0 : q], frontRadii)[0]));
    if (r.every((v) => v >= R - 1e-6)) continue; out.push({ rear: l.from >= back, x: x.map((v) => v - L), r, R }); }
  return out;
}
export const chargeAt = (d: MotorDesign, y: number): Cut[] => ([1, -1] as const).flatMap((s) => halves(d, y, s).map(({ rear, x, r, R }) => ({ rear, line: [...x.map((v, i): Pt => [v, s * r[i]]), [x[x.length - 1], s * R] as Pt, [x[0], s * R] as Pt] })));
export const flameAt = (d: MotorDesign, y: number): Pt[][] => ([1, -1] as const).flatMap((s) => halves(d, y, s).map(({ x, r, R }): Pt[] => (d.port.kind === 'end' ? [[x[1], 0], [x[1], s * R]] : x.map((v, i): Pt => [v, s * r[i]]))));
/** Half the height of the room for the gas, from the head to the exit, mm. Through a point of the port, as the upper half of the drawing is. */
export function coreAt(d: MotorDesign, y: number): Pt[] {
  const all = halves(d, y, 1).sort((a, b) => a.x[0] - b.x[0]), L = d.grainLength / 2, R = chargeOf(d).od / 2, { path, exitX } = nozzlePath(d), out: Pt[] = [], end = d.port.kind === 'end';
  if (!end) for (let i = 0; i <= 40; i++) { const x = -L + (2 * L * i) / 40, q = all.find((a) => x >= a.x[0] - 1e-6 && x <= a.x[a.x.length - 1] + 1e-6); if (!q) { out.push([x, R]); continue; } let j = 0; while (j < q.x.length - 2 && q.x[j + 1] < x) j++; const u = (x - q.x[j]) / (q.x[j + 1] - q.x[j] || 1); out.push([x, q.r[j] + u * (q.r[j + 1] - q.r[j])]); }
  else out.push([(all[0]?.x[1] ?? -L), R], [L, R]);
  const from = Math.max(L + 1, path[0][0]); for (let i = 0; i <= 30; i++) { const x = from + ((exitX - from) * i) / 30; out.push([x, wallAt(path, x)]); } return out;
}
/** Share 0 to 1 of the burn, from ignition to the last frame. */
export function burnsAt(f: Firing, u: number): { t: number; p: number; F: number; y: number } {
  const q = f.frames, T = q[q.length - 1].t, t = Math.min(1, Math.max(0, u)) * T; let i = 0; while (i < q.length - 2 && q[i + 1].t < t) i++; const a = q[i], b = q[i + 1], k = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1))), m = (x: number, z: number) => x + k * (z - x); return { t, p: m(a.p, b.p), F: m(a.F, b.F), y: m(a.y, b.y) };
}
