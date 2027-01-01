// Where the camera of the range may go while the player turns it. One swipe down on the picture of a phone lifted the camera through the corrugated roof of the shelter, and the motor was gone.
//
//   keepIn(pos, target, roof, motor)   the place nearest to `pos`, at the same distance and from the same side, from which the roof hides neither what the camera looks at nor the middle of the motor, and which lies
//                               over the ground. Null where `pos` is right
//   aimIn(target, roof)         what it may look at: a picture that is moved with two fingers stays at the range. Null where it is right
//
// Lengths in m, as in site.ts: x along the motor, y up, z across it.
import type { Roof } from './site.ts';

export type At = readonly [x: number, y: number, z: number];
/** How near the camera comes to the ground, and how far it stays under the line of the roof: the beams, the crane rail and the lamps hang there. */
export const GROUND = 0.12, UNDER = 0.45;
const LIP = 0.3, STEP = Math.PI / 360;
/** The underside that the camera keeps to, at `x`. */
const ceiling = (r: Roof, x: number) => r.low + ((x - r.x0) / (r.x1 - r.x0)) * (r.high - r.low) - UNDER;
/** Is the place wrong: in the ground, or with the roof between it and what it looks at, or the motor? The far views look at a place down the range, and from over the roof they showed a nozzle and no motor. */
export const hidden = (p: At, t: At, r: Roof, motor: At = t): boolean => p[1] < GROUND - 1e-6 || behind(p, t, r) || (motor !== t && behind(p, motor, r));
function behind(p: At, t: At, r: Roof): boolean {
  const a = t[1] - ceiling(r, t[0]), b = p[1] - ceiling(r, p[0]); if (a * b > 0 || b <= 0) return false;
  const s = a / (a - b), x = t[0] + s * (p[0] - t[0]), z = t[2] + s * (p[2] - t[2]); return x > r.x0 - LIP && x < r.x1 + LIP && Math.abs(z) < r.z + LIP;
}
export function keepIn(p: At, t: At, r: Roof, motor: At = t): At | null {
  if (!hidden(p, t, r, motor)) return null; const v = [p[0] - t[0], p[1] - t[1], p[2] - t[2]], far = Math.hypot(...v), flat = Math.hypot(v[0], v[2]), c = flat > 1e-9 ? v[0] / flat : 0, s = flat > 1e-9 ? v[2] / flat : 1, e0 = Math.atan2(v[1], flat);
  const at = (e: number): At => [t[0] + far * Math.cos(e) * c, t[1] + far * Math.sin(e), t[2] + far * Math.cos(e) * s], free = (e: number) => Math.abs(e) < Math.PI / 2 && !hidden(at(e), t, r, motor);
  // the nearest free height, up or down: so a camera that slides along the roof stays on its side of it
  for (let n = 1; n * STEP < Math.PI; n++) for (const e of [e0 - n * STEP, e0 + n * STEP]) if (free(e)) { let good = e, bad = e0 + Math.sign(e - e0) * (n - 1) * STEP; for (let i = 0; i < 12; i++) { const m = (good + bad) / 2; if (free(m)) good = m; else bad = m; } return at(good); }
  return null;
}
export function aimIn(t: At, r: Roof): At | null {
  const x = Math.min(25, Math.max(r.x0, t[0])), z = Math.min(8, Math.max(-8, t[2])), in_ = x < r.x1 + LIP && Math.abs(z) < r.z + LIP, y = Math.min(in_ ? ceiling(r, x) - 0.05 : 8, Math.max(0.2, t[1])); return x === t[0] && y === t[1] && z === t[2] ? null : [x, y, z];
}
