// How light spreads, as formulas without a picture: the light of a glowing line (a flame) in clear air, on a face and in haze,
// and the way it diffuses through smoke. Light that has been scattered many times forgets where it came from and moves like
// heat: ∇·(D∇φ) − σₐφ + S = 0, with D = 1 ÷ 3σₜ′. S is the light that smoke scatters for the first time, so what the flame
// sends straight to a point is kept apart, weakened by the smoke between (Ishimaru, Wave Propagation and Scattering in Random
// Media, 1978). The cells and the smoke in them come from veil.ts. All sums are for a flame of 1: of 1 cd in every direction.

export interface Grid { nx: number; ny: number; nz: number; X: ArrayLike<number>; Y: ArrayLike<number>; Z: ArrayLike<number> } // the middles of the cells, m
/** A flame: a line along x from x0 to x1 at y, z, m. */
export interface Glow { x0: number; x1: number; y: number; z: number }

/** ∫ ds ÷ (h² + s²) from a to b: the light of a line at the distance h from it, m⁻¹, for each candela in a metre of it. */
export const lineSum = (h: number, a: number, b: number) => Math.atan2(h * (b - a), h * h + a * b) / h;
/** The light on a face with the normal n from a line from a to b (seen from the point; 1 cd in all, spread evenly along it): ∫ cos ÷ r² along the line, of which the part behind the face counts for nothing. */
export function lineFace(a: readonly number[], b: readonly number[], n: readonly number[]) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], dot = (p: readonly number[], q: readonly number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], na = dot(n, a), nd = dot(n, d), cut = Math.abs(nd) > 1e-9 ? -na / nd : -1;
  let s = 0, e = 1; if (nd > 0) s = Math.min(1, Math.max(0, cut)); else if (nd < 0 && cut >= 0) e = Math.min(1, cut); if (e <= s || na + nd * 0.5 * (s + e) <= 0) return 0;
  const c = dot(a, a), m = dot(a, d), l = dot(d, d), D = Math.max(c * l - m * m, 1e-6 * l), at = (t: number) => (na * (l * t + m) - nd * (m * t + c)) / Math.sqrt(c + 2 * m * t + l * t * t); return Math.max(0, (at(e) - at(s)) / D); // R² = c + 2mt + lt²
}
/** The part of a line of sight that lies in the light of a lamp, as [from, to] in m along it, or null. w: the eye as seen from the lamp, d: where it looks, u: where the lamp shines (both of length 1), c: cosine at the edge of its light, far: where the line ends. */
export function inCone(w: readonly number[], d: readonly number[], u: readonly number[], c: number, far: number): [number, number] | null {
  const dot = (p: readonly number[], q: readonly number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], wa = dot(w, u), da = dot(d, u), wd = dot(w, d), c2 = c * c, b = wa * da - wd * c2, e = wa * wa - dot(w, w) * c2, k = da * da - c2, a = Math.abs(k) < 1e-6 ? 1e-6 : k, q = b * b - k * e; if (q <= 0) return null; // the edge of the light: a·t² + 2b·t + e = 0
  const r = b < 0 ? Math.sqrt(q) - b : -Math.sqrt(q) - b, p0 = Math.min(r / a, e / r), p1 = Math.max(r / a, e / r); // this way round neither root is the small difference of two large numbers, and a line that runs along the edge (a = 0) gives no 0 ÷ 0
  const s = a < 0 ? Math.max(0, p0) : da > 0 ? Math.max(0, p1) : 0, t = a < 0 ? Math.min(far, p1) : da > 0 ? far : Math.min(far, p0); return t <= s || wa + 0.5 * (s + t) * da <= 0 ? null : [s, t]; // the last: the other half of the double cone, behind the lamp
}
/** The same for the graphics card. x ≥ y: nowhere. */
export const CONE_GLSL = /* glsl */ `vec2 inCone(vec3 w, vec3 d, vec3 u, float c, float far){ vec2 s = vec2(0.0); float wa = dot(w, u), da = dot(d, u), c2 = c * c, b = wa * da - dot(w, d) * c2, e = wa * wa - dot(w, w) * c2, k = da * da - c2, a = abs(k) < 1e-6 ? 1e-6 : k, q = b * b - k * e;
    if (q > 0.0) { float r = b < 0.0 ? sqrt(q) - b : -sqrt(q) - b, p0 = min(r / a, e / r), p1 = max(r / a, e / r); s = a < 0.0 ? vec2(max(0.0, p0), min(far, p1)) : da > 0.0 ? vec2(max(0.0, p1), far) : vec2(0.0, min(far, p0)); if (wa + 0.5 * (s.x + s.y) * da <= 0.0) s = vec2(0.0); } return s; }`;
/** What haze scatters, 1/m: country air is clear for about 15 km (a game value; 3.9 ÷ the distance at which a dark hill is lost, Koschmieder), and its droplets swell as the air gets damp (Hänel, 1976, with a growth of 0.6). At 100 % the formula would end in fog: it is held at 98 %. */
export const hazeOf = (humidity: number) => (3.9 / 15000) * (0.5 / (1 - Math.min(98, Math.max(20, humidity)) / 100)) ** 0.6;

const AIR = 1 / 18; // clear air as the solver sees it, 1/m: light crosses it almost freely, and what gets to the walls of the box is gone
const FLOOR = 0.3; // the share of light that the ground sends back

/** The light of a flame in a box of smoke. Give it the smoke, call `reach` once and `sweep` a few times for each new state of the smoke. It goes on from the last answer, so a slow change needs few sweeps. */
export function makeSpread(nx: number, ny: number, nz: number) {
  const n = nx * ny * nz, f = () => new Float32Array(n), ext = f(), soak = f(), depth = f(), first = f(), phi = f(), gx = f(), gy = f(), gz = f(), all = f(), wx = new Float32Array(nx), wy = new Float32Array(ny), wz = new Float32Array(nz); let G: Grid | null = null, way = 0;
  const widths = (w: Float32Array, C: ArrayLike<number>) => { const m = C.length; for (let i = 0; i < m; i++) w[i] = m < 2 ? 1 : i === 0 ? C[1] - C[0] : i === m - 1 ? C[m - 1] - C[m - 2] : (C[i + 1] - C[i - 1]) / 2; };
  return {
    /** Per cell. ext: σₜ′, what the smoke turns aside or swallows, 1/m; soak: σₐ, the part of it that it swallows. You fill them. depth: smoke between the cell and the flame (optical depth). phi: diffused light. */
    ext, soak, depth, phi, first, clear() { phi.fill(0); depth.fill(0); },
    grid(g: Grid) { G = g; widths(wx, g.X); widths(wy, g.Y); widths(wz, g.Z); },
    /** The two halves of the work of a new state, `trace` and `join`. The straight light: how much smoke lies between each cell and the nearest point of the flame, found from cell to cell outwards (upwind), and what is scattered for the first time. Then the exchange between the cells. */
    reach(s: Glow) { this.trace(s); this.join(); },
    /** Instead of `trace`, for smoke that burns: what each cell sends out by itself, its volume counted in. There is no line of light then, and nothing comes straight from one. */
    burn(s: Float32Array) { for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + nx * (j + ny * k); first[c] = s[c] / this.volume(i, j, k); depth[c] = 30; } }, volume: (i: number, j: number, k: number) => wx[i] * wy[j] * wz[k],
    trace(s: Glow) {
      const { X, Y, Z } = G!, len = Math.max(0.05, s.x1 - s.x0); let k0 = 0, j0 = 0; while (k0 < nz - 1 && Math.abs(Z[k0 + 1] - s.z) < Math.abs(Z[k0] - s.z)) k0++; while (j0 < ny - 1 && Math.abs(Y[j0 + 1] - s.y) < Math.abs(Y[j0] - s.y)) j0++;
      let ia = 0; while (ia < nx - 1 && X[ia] < s.x0) ia++; let ib = ia; while (ib < nx - 1 && X[ib + 1] <= s.x1) ib++; // the cells beside the flame
      const line = (j: number, k: number) => {
        const row = nx * (j + ny * k), dy = Y[j] - s.y, dz = Z[k] - s.z, dj = j > j0 ? -nx : j < j0 ? nx : 0, dk = k > k0 ? -nx * ny : k < k0 ? nx * ny : 0, h2 = dy * dy + dz * dz, h = Math.sqrt(Math.max(h2, (0.18 * (wy[j] + wz[k])) ** 2)), ay = dj ? Math.abs(dy) / wy[j] : 0, az = dk ? Math.abs(dz) / wz[k] : 0;
        const cell = (i: number, di: number, dx: number) => { const c = row + i, r = Math.sqrt(dx * dx + h2), ax = di ? Math.abs(dx) / wx[i] : 0, sum = ax + ay + az, t = sum > 0 ? (ext[c] * r + (di ? ax * depth[c + di] : 0) + (dj ? ay * depth[c + dj] : 0) + (dk ? az * depth[c + dk] : 0)) / sum : 0.25 * ext[c] * wx[i]; depth[c] = t;
          first[c] = ext[c] > 0 ? (ext[c] - soak[c]) * Math.exp(-t) * (Math.atan2(h * len, h * h + (s.x0 - X[i]) * (s.x1 - X[i])) / (h * len)) : 0; };
        for (let i = ia; i <= ib; i++) cell(i, 0, 0); for (let i = ib + 1; i < nx; i++) cell(i, -1, Math.max(0, X[i] - s.x1)); for (let i = ia - 1; i >= 0; i--) cell(i, 1, Math.max(0, s.x0 - X[i]));
      };
      for (let a = 0; a < nz; a++) for (const k of a ? [k0 - a, k0 + a] : [k0]) if (k >= 0 && k < nz) for (let b = 0; b < ny; b++) for (const j of b ? [j0 - b, j0 + b] : [j0]) if (j >= 0 && j < ny) line(j, k);
    },
    join() {
      // what goes from cell to cell for each step of φ: the area of the wall ÷ (half a cell of each side ÷ its D). A wall of the box lets light out and none in (Marshak): it counts as 2 more
      const out = (area: number, half: number, back = 0) => area / (half + (2 * (1 + back)) / (1 - back));
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const c = i + nx * (j + ny * k), r = 1.5 * (ext[c] + AIR), hx = wx[i] * r, hy = wy[j] * r, hz = wz[k] * r, Ax = wy[j] * wz[k], Ay = wx[i] * wz[k], Az = wx[i] * wy[j]; let d = soak[c] * wx[i] * Ax; // r: half of 1 ÷ D
        if (i < nx - 1) gx[c] = Ax / (hx + wx[i + 1] * 1.5 * (ext[c + 1] + AIR)); else d += gx[c] = out(Ax, hx); if (j < ny - 1) gy[c] = Ay / (hy + wy[j + 1] * 1.5 * (ext[c + nx] + AIR)); else d += gy[c] = out(Ay, hy); if (k < nz - 1) gz[c] = Az / (hz + wz[k + 1] * 1.5 * (ext[c + nx * ny] + AIR)); else d += gz[c] = out(Az, hz);
        if (!i) d += out(Ax, hx); if (!j) d += out(Ay, hy, FLOOR); if (!k) d += out(Az, hz); all[c] = d; }
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + nx * (j + ny * k); all[c] = 1 / (all[c] + (i < nx - 1 ? gx[c] : 0) + (i ? gx[c - 1] : 0) + (j < ny - 1 ? gy[c] : 0) + (j ? gy[c - nx] : 0) + (k < nz - 1 ? gz[c] : 0) + (k ? gz[c - nx * ny] : 0)); first[c] *= wx[i] * wy[j] * wz[k]; }
    },
    /** One sweep over all cells (Gauss and Seidel, pushed a little further each time), each time from another corner. Returns the largest step. */
    sweep(push = 1.5) {
      const slab = nx * ny, back = way++ & 1; let most = 0;
      for (let a = 0; a < nz; a++) { const k = back ? nz - 1 - a : a; for (let b = 0; b < ny; b++) { const j = back ? ny - 1 - b : b, row = nx * (j + ny * k);
        for (let e = 0; e < nx; e++) { const i = back ? nx - 1 - e : e, c = row + i, v = (first[c] + (i < nx - 1 ? gx[c] * phi[c + 1] : 0) + (i ? gx[c - 1] * phi[c - 1] : 0) + (j < ny - 1 ? gy[c] * phi[c + nx] : 0) + (j ? gy[c - nx] * phi[c - nx] : 0) + (k < nz - 1 ? gz[c] * phi[c + slab] : 0) + (k ? gz[c - slab] * phi[c - slab] : 0)) * all[c], s = push * (v - phi[c]); phi[c] += s; if (s > most) most = s; else if (-s > most) most = -s; } } }
      return most;
    },
    /** Where the scattered light goes: what comes in, what the smoke swallows and what leaves the box. Of a settled answer the first is the sum of the others. */
    balance() {
      let put = 0, eaten = 0, gone = 0; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + nx * (j + ny * k), p = phi[c]; put += first[c]; eaten += p * soak[c] * wx[i] * wy[j] * wz[k]; const r = 1.5 * (ext[c] + AIR), Ax = wy[j] * wz[k], Ay = wx[i] * wz[k], Az = wx[i] * wy[j];
        if (!i) gone += (p * Ax) / (wx[i] * r + 2); if (i === nx - 1) gone += p * gx[c]; if (!j) gone += (p * Ay) / (wy[j] * r + (2 * (1 + FLOOR)) / (1 - FLOOR)); if (j === ny - 1) gone += p * gy[c]; if (!k) gone += (p * Az) / (wz[k] * r + 2); if (k === nz - 1) gone += p * gz[c]; } return { put, eaten, gone };
    },
  };
}
export type Spread = ReturnType<typeof makeSpread>;
