// Writes STL files: one body in each, as triangles in millimetres, in the binary form that every printer program and viewer takes. The format holds no colour and no name. Nothing here knows what a motor is.
import type { Solid } from './threemf.ts';

/** One solid where its first copy stands. `head`: what the file says of itself; there is room for 80 plain letters, and it may not begin with "solid", or a reader takes the file for a text. */
export function stl(s: Solid, head: string): Uint8Array {
  const n = s.t.length / 3, out = new DataView(new ArrayBuffer(84 + 50 * n)), { turn: m = [1, 0, 0, 0, 1, 0, 0, 0, 1], shift } = s.at[0], p = new Float32Array(s.v.length); for (let i = 0; i < 80; i++) out.setUint8(i, i < head.length ? head.charCodeAt(i) & 127 : 32); out.setUint32(80, n, true);
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) p[i + k] = m[3 * k] * s.v[i] + m[3 * k + 1] * s.v[i + 1] + m[3 * k + 2] * s.v[i + 2] + shift[k];
  for (let i = 0, o = 84; i < s.t.length; i += 3, o += 50) {
    const [a, b, c] = [3 * s.t[i], 3 * s.t[i + 1], 3 * s.t[i + 2]], u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k]), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...w) || 1; // its normal looks outward, as the corners go round
    for (let k = 0; k < 3; k++) { out.setFloat32(o + 4 * k, w[k] / l, true); out.setFloat32(o + 12 + 4 * k, p[a + k], true); out.setFloat32(o + 24 + 4 * k, p[b + k], true); out.setFloat32(o + 36 + 4 * k, p[c + k], true); }
  } return new Uint8Array(out.buffer);
}
