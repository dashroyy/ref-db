// Smoke that goes round things. The parcels of smoke (veil.ts) are points with a size, and what stands on the range is boxes: the shelter's roof and its two clad sides, the thrust block, the bed under the motor, the
// buildings, the barriers at the end. A parcel that would pass through a face stops at it and slides along it; one that comes close is turned aside before it touches, and goes round the nearer edge; and the smoke
// of a parcel beside a wall stays on its side of the wall. Near the ground the air is slower than above it. No flow is solved: these are the simple rules that such a flow keeps to. Pure: no DOM and no three.js.
import type { Site } from './site.ts';

/** A box, m: x from, to, y from, to, z from, to. `thin`: the axis across a sheet (0, 1 or 2), or −1 for a solid body. */
export interface Solid { b: [number, number, number, number, number, number]; thin: number }
export interface Drifter { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number }

const SHEET = 0.12; // half of what a sheet counts for, m: smoke stops that far from it
/** What stands in the way at the place for this motor. `far`: buildings as [x, z, half width, half depth, height]. */
export function solidsOf(q: Site, long: number, far: readonly (readonly [number, number, number, number, number])[]): Solid[] {
  const R = q.roof, y = (x: number) => R.low + ((x - R.x0) / (R.x1 - R.x0)) * (R.high - R.low), all: Solid[] = [], put = (b: Solid['b'], thin = -1) => { all.push({ b, thin }); };
  for (let i = 0; i < 3; i++) { const a = R.x0 + ((R.x1 - R.x0) * i) / 3, b = R.x0 + ((R.x1 - R.x0) * (i + 1)) / 3, h = y((a + b) / 2); put([a, b, h - SHEET, h + SHEET, -R.z, R.z], 1); } // the roof rises to its mouth: three steps
  put([R.x0 + 0.3 - SHEET, R.x0 + 0.3 + SHEET, 0.4, R.low, -R.z, R.z], 0); put([R.x0 + 0.3, R.x1 - 2.82, 0.4, R.low - 0.3, -R.z + 0.12 - SHEET, -R.z + 0.12 + SHEET], 2); put([R.x1 + 0.05 - SHEET, R.x1 + 0.05 + SHEET, R.high - 0.12, R.high + 0.66, -R.z, R.z], 0); // the back, the far side, and the boards over the mouth
  put([q.face - q.block.long, q.face, 0, q.block.high, -q.block.wide / 2, q.block.wide / 2]); put([q.face, q.head + long + 0.2 * q.s, 0, q.axis - 0.12 * q.s, -0.45 * q.s, 0.45 * q.s]); // the thrust block, and the bed with its plinth
  for (const [x, z, w, d, h] of far) put([x - w, x + w, 0, h, z - d, z + d]); put([31.2, 31.8, 0, 0.85, -8, 9.2]); return all;
}

/** The share of the wind at a height, against that at 3 m: the ground holds the air back (a power law, exponent 0.2; its lowest value is a game value). */
export const windAt = (y: number) => Math.min(1.25, Math.max(0.5, (Math.max(0.05, y) / 3) ** 0.2));

/** Move a parcel by its speed for dt seconds, round what stands there. */
export function drift(p: Drifter, dt: number, solids: readonly Solid[]) {
  for (const { b } of solids) { // close to a face, and on the way to it: the part of the speed that goes into it is turned along it
    const near = 0.2 + 0.7 * Math.min(p.r, 1.6), dx = p.x < b[0] ? p.x - b[0] : p.x > b[1] ? p.x - b[1] : 0, dy = p.y < b[2] ? p.y - b[2] : p.y > b[3] ? p.y - b[3] : 0, dz = p.z < b[4] ? p.z - b[4] : p.z > b[5] ? p.z - b[5] : 0; if (Math.abs(dx) > near || Math.abs(dy) > near || Math.abs(dz) > near) continue; const d = Math.hypot(dx, dy, dz); if (d <= 1e-6 || d >= near) continue;
    const nx = dx / d, ny = dy / d, nz = dz / d, into = p.vx * nx + p.vy * ny + p.vz * nz; if (into >= 0) continue; const k = 1 - (1 - (1 - d / near) ** 2) ** Math.max(0.2, (-into * dt * 3) / near), was = Math.hypot(p.vx, p.vy, p.vz); p.vx -= k * into * nx; p.vy -= k * into * ny; p.vz -= k * into * nz;
    let left = Math.hypot(p.vx, p.vy, p.vz); if (left < 0.3 * was) { const up = Math.abs(ny) < 0.5, top = b[3] - p.y, side = p.z - (b[4] + b[5]) / 2, half = (b[5] - b[4]) / 2, over = up && top < half - Math.abs(side); if (over) p.vy += 0.4 * was; else if (Math.abs(nz) < 0.5) p.vz += (side < 0 ? -1 : 1) * 0.4 * was; else p.vx += 0.4 * was; left = Math.hypot(p.vx, p.vy, p.vz); } // straight against a wall: over its top or round its nearer end
    if (left > 1e-3) { const keep = Math.min(1.6, (0.6 * was + 0.4 * left) / left); p.vx *= keep; p.vy *= keep; p.vz *= keep; }
  }
  const from = [p.x, p.y, p.z], v = [p.vx, p.vy, p.vz], to = [p.x + p.vx * dt, p.y + p.vy * dt, p.z + p.vz * dt];
  for (const { b } of solids) { if (Math.min(from[0], to[0]) > b[1] || Math.max(from[0], to[0]) < b[0] || Math.min(from[1], to[1]) > b[3] || Math.max(from[1], to[1]) < b[2] || Math.min(from[2], to[2]) > b[5] || Math.max(from[2], to[2]) < b[4]) continue; let t0 = -Infinity, t1 = Infinity, axis = -1, out = 0; for (let a = 0; a < 3 && t0 < t1; a++) { const d = to[a] - from[a], lo = b[2 * a] - from[a], hi = b[2 * a + 1] - from[a]; if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) t0 = Infinity; continue; } const s = Math.min(lo / d, hi / d), e = Math.max(lo / d, hi / d); if (s > t0) { t0 = s; axis = a; out = d > 0 ? -1 : 1; } t1 = Math.min(t1, e); }
    if (t0 >= t1 || t1 <= 0 || t0 >= 1) continue;
    if (t0 < 0) { let best = Infinity; for (let a = 0; a < 3; a++) for (const s of [0, 1]) { if (a === 1 && !s && b[2] <= 0) continue; /* not into the ground */ const d = Math.abs(from[a] - b[2 * a + s]); if (d < best) { best = d; axis = a; out = s ? 1 : -1; } } } // it is inside already: out by the nearest face
    if (axis < 0) continue; to[axis] = b[2 * axis + (out > 0 ? 1 : 0)] + out * 0.004; if (v[axis] * out < 0) v[axis] = 0; }
  p.x = to[0]; p.y = to[1]; p.z = to[2]; p.vx = v[0]; p.vy = v[1]; p.vz = v[2];
}

const room = [0, 0, 0, 0, 0, 0];
/** How far the smoke of a parcel with the radius R reaches: [x from, to, y from, to, z from, to]. A sheet that it stands before cuts it off, or it would show on the other side. The answer is used again by the next call. */
export function reachOf(p: { x: number; y: number; z: number }, R: number, L: number, solids: readonly Solid[]): readonly number[] {
  const at = [p.x, p.y, p.z], half = [L, R, R]; for (let a = 0; a < 3; a++) { room[2 * a] = at[a] - half[a]; room[2 * a + 1] = at[a] + half[a]; }
  for (const { b, thin: a } of solids) { if (a < 0) continue; const m = (b[2 * a] + b[2 * a + 1]) / 2, u = (a + 1) % 3, w = (a + 2) % 3; if (at[u] < b[2 * u] || at[u] > b[2 * u + 1] || at[w] < b[2 * w] || at[w] > b[2 * w + 1]) continue; if (at[a] < m) room[2 * a + 1] = Math.min(room[2 * a + 1], m); else room[2 * a] = Math.max(room[2 * a], m); }
  return room;
}
