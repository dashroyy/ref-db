// The gas in a nozzle of any shape, fast enough to follow a hand. It solves the same equations as the flow solver of the CFD view (cfd.ts), with the same fluxes between cells, but in two parts.
// Round the throat the gas is slow or near the speed of sound, and feels what is downstream: there the solver takes steps in time until the flow has settled. That part hangs only on the way in,
// on the round of the throat and on the gas, so it is solved once and kept. Behind it the gas is faster than sound and does not feel what comes, so one march from the throat to the lip is enough.
// The march is conservative: mass and momentum are the same at every station, less what the wall takes.
// Units: throat radius, chamber pressure, chamber density, and √(p/ρ) of the chamber. Left out: the slow layer at the wall, particles, and gas that leaves the wall.
import { f0, f1, f2, f3, hllc, lim } from './cfd.ts';
import { OPENS, STEEP, cone15, steepOf, wallOf, wayIn, type Profile, type Wall } from './profile.ts';
import { machFromArea, thrustCoefficient } from '../nozzle.ts';

/** A surface across the flow: nodes from the axis to the wall, and between them density, velocity along the axis and outwards, and pressure. */
export interface Station { x: Float64Array; r: Float64Array; W: Float64Array[] }
const FOOT = 8 * (Math.PI / 180), DEEP = 0.5; // where the march starts: at the wall where the arc behind the throat has 8 degrees, and on the axis half a throat radius behind the throat, where the gas is above Mach 1.1
/** The nodes of a surface that stands on the wall at x, and bulges downstream by b on the axis, because the gas on the axis is the last to reach the speed of sound. */
function nodes(x: number, R: number, b: number, M: number): Station { const s: Station = { x: new Float64Array(M + 1), r: new Float64Array(M + 1), W: [0, 1, 2, 3].map(() => new Float64Array(M)) }; for (let j = 0; j <= M; j++) { const q = j / M; s.r[j] = q * R; s.x[j] = x + b * (1 - q * q); } return s; }
/** The pressure on a wall that the gas runs against with the speed q across it: a weak wave takes that speed away. */
const onWall = (g: number, r: number, p: number, q: number) => { const a = Math.sqrt((g * p) / r); return p * Math.max(0.05, 1 + ((g - 1) / 2) * (q / a)) ** ((2 * g) / (g - 1)); };

// ---- round the throat ----
/** What the march starts with: the gas in the surface behind the throat as the fluxes of mass and momentum through each of its cells, and `cells`, the settled flow in front of it for the picture. `mass`: ÷ that of a one-dimensional throat. */
export interface Throat { M: number; b: number; foot: number; start: Station; flux: Float64Array[]; mass: number; cells: Station[]; steps: number; push: number }
interface Block { N: number; M: number; S: Station[]; W: Float64Array[] }
const TOP = 2.2; // the radius from which the gas comes, throat radii
function throatBlock(p: Pick<Profile, 'deg' | 'in' | 'out'>, N: number, M: number): Block {
  const front = wayIn(p, 1), x0 = front.at(TOP) - 0.5, foot = p.out * Math.sin(FOOT), wall = (x: number) => (x > 0 ? 1 + p.out - Math.sqrt(p.out ** 2 - x * x) : Math.min(TOP, front.wall(x))), S = Array.from({ length: N + 1 }, (_, i) => { const q = i / N, u = 1 - q, x = x0 * (0.45 * u + 0.55 * u * u) + foot * q; return nodes(x, wall(x), (DEEP - foot) * q ** 3, M); });
  return { N, M, S, W: [0, 1, 2, 3].map(() => new Float64Array(N * M)) };
}
/** Settle the flow in a block: steps in time, each cell with its own, second order in space. */
function settle(B: Block, g: number, steps: number, cfl = 0.6) {
  const { N, M, S, W } = B, [r, u, v, p] = W, n = N * M, U = W.map(() => new Float64Array(n)), U0 = W.map(() => new Float64Array(n)), D = W.map(() => new Float64Array(n)), area = new Float64Array(n), vol = new Float64Array(n), dt = new Float64Array(n), gg = g / (g - 1), k1 = 1 / (g - 1); let change = 1;
  const I = Array.from({ length: 3 }, () => new Float64Array((N + 1) * M)), J = Array.from({ length: 3 }, () => new Float64Array(N * (M + 1))); // normals and areas of the faces across the flow and along it
  for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) { const s = S[i], dx = s.x[j + 1] - s.x[j], dr = s.r[j + 1] - s.r[j], l = Math.hypot(dx, dr), k = i * M + j; I[0][k] = dr / l; I[1][k] = -dx / l; I[2][k] = (l * (s.r[j] + s.r[j + 1])) / 2; }
  for (let i = 0; i < N; i++) for (let j = 0; j <= M; j++) { const a = S[i], b = S[i + 1], dx = b.x[j] - a.x[j], dr = b.r[j] - a.r[j], l = Math.hypot(dx, dr), k = i * (M + 1) + j; J[0][k] = -dr / l; J[1][k] = dx / l; J[2][k] = (l * (a.r[j] + b.r[j])) / 2; }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const k = i * M + j, a = S[i], b = S[i + 1]; area[k] = ((b.x[j + 1] - a.x[j]) * (a.r[j + 1] - b.r[j]) - (a.x[j + 1] - b.x[j]) * (b.r[j + 1] - a.r[j])) / 2; vol[k] = (area[k] * (a.r[j] + a.r[j + 1] + b.r[j] + b.r[j + 1])) / 4; }
  const conserve = () => { for (let k = 0; k < n; k++) { U[0][k] = r[k]; U[1][k] = r[k] * u[k]; U[2][k] = r[k] * v[k]; U[3][k] = p[k] * k1 + 0.5 * r[k] * (u[k] * u[k] + v[k] * v[k]); } };
  const fluxes = () => {
    const [d0, d1, d2, d3] = D; for (let k = 0; k < n; k++) { d0[k] = d1[k] = d3[k] = 0; d2[k] = p[k] * area[k]; }
    for (let i = 0; i <= N; i++) for (let j = 0; j < M; j++) {
      const f = i * M + j, m = f - M, nx = I[0][f], nr = I[1][f], s = I[2][f];
      if (i === 0) { const q = Math.min(0.9995, p[f]), T = q ** (1 / gg); hllc(g, nx, nr, q / T, Math.sqrt(2 * gg * (1 - T)), 0, q, 1, r[f], u[f], v[f], p[f], 1); }
      else if (i === N) { const a = 1.5, e = m - M, R = Math.max(0.3 * r[m], a * r[m] - 0.5 * r[e]), A = a * u[m] - 0.5 * u[e], B_ = a * v[m] - 0.5 * v[e], P = Math.max(0.3 * p[m], a * p[m] - 0.5 * p[e]); hllc(g, nx, nr, R, A, B_, P, 1, R, A, B_, P, 1); }
      else { const e = i === 1 ? m : m - M, o = i === N - 1 ? f : f + M; hllc(g, nx, nr, lim(r[e], r[m], r[f]), lim(u[e], u[m], u[f]), lim(v[e], v[m], v[f]), lim(p[e], p[m], p[f]), 1, lim(r[o], r[f], r[m]), lim(u[o], u[f], u[m]), lim(v[o], v[f], v[m]), lim(p[o], p[f], p[m]), 1); }
      if (i) { d0[m] -= s * f0; d1[m] -= s * f1; d2[m] -= s * f2; d3[m] -= s * f3; } if (i < N) { d0[f] += s * f0; d1[f] += s * f1; d2[f] += s * f2; d3[f] += s * f3; }
    }
    for (let i = 0; i < N; i++) for (let j = 1; j <= M; j++) {
      const f = i * (M + 1) + j, nx = J[0][f], nr = J[1][f], s = J[2][f], k = i * M + j, m = k - 1;
      if (j === M) { const P = onWall(g, r[m], Math.max(0.5 * p[m], 1.5 * p[m] - 0.5 * p[m - 1]), u[m] * nx + v[m] * nr - 0.5 * (u[m - 1] * nx + v[m - 1] * nr - u[m] * nx - v[m] * nr)); d1[m] -= s * P * nx; d2[m] -= s * P * nr; continue; }
      const e = j > 1 ? m - 1 : m, o = j < M - 1 ? k + 1 : k; hllc(g, nx, nr, lim(r[e], r[m], r[k]), lim(u[e], u[m], u[k]), lim(v[e], v[m], v[k]), lim(p[e], p[m], p[k]), 1, lim(r[o], r[k], r[m]), lim(u[o], u[k], u[m]), lim(v[o], v[k], v[m]), lim(p[o], p[k], p[m]), 1);
      d0[m] -= s * f0; d1[m] -= s * f1; d2[m] -= s * f2; d3[m] -= s * f3; d0[k] += s * f0; d1[k] += s * f1; d2[k] += s * f2; d3[k] += s * f3;
    }
  };
  const primitive = () => { for (let k = 0; k < n; k++) { const q = (U[0][k] = Math.max(1e-6, U[0][k])), a = U[1][k] / q, b = U[2][k] / q, e = 0.5 * q * (a * a + b * b); let P = (U[3][k] - e) / k1; if (!(P > 1e-5)) { P = 1e-5; U[3][k] = P * k1 + e; } r[k] = q; u[k] = a; v[k] = b; p[k] = P; } };
  conserve(); for (let t = 0; t < steps; t++) {
    if (t % 5 === 0) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const k = i * M + j, q = k + M, a = i * (M + 1) + j, c = Math.sqrt((g * p[k]) / r[k]), U_ = u[k], V = v[k]; dt[k] = (2 * cfl * vol[k]) / ((Math.abs(U_ * I[0][k] + V * I[1][k]) + c) * I[2][k] + (Math.abs(U_ * I[0][q] + V * I[1][q]) + c) * I[2][q] + (Math.abs(U_ * J[0][a] + V * J[1][a]) + c) * J[2][a] + (Math.abs(U_ * J[0][a + 1] + V * J[1][a + 1]) + c) * J[2][a + 1]); }
    for (let q = 0; q < 4; q++) U0[q].set(U[q]); fluxes(); for (let q = 0; q < 4; q++) for (let k = 0; k < n; k++) U[q][k] += (dt[k] * D[q][k]) / vol[k]; primitive();
    fluxes(); let sum = 0; for (let q = 0; q < 4; q++) for (let k = 0; k < n; k++) { U[q][k] = 0.5 * (U0[q][k] + U[q][k] + (dt[k] * D[q][k]) / vol[k]); if (!q) sum += (U[0][k] / U0[0][k] - 1) ** 2; } primitive(); change = Math.sqrt(sum / n);
  }
  fluxes(); return { change, I };
}
export const FINE = { N: 32, M: 24 }, ROUGH = { N: 16, M: 12 };
export function throatFlow(p: Pick<Profile, 'deg' | 'in' | 'out'>, g: number, size = FINE, n1 = 500, n2 = 400): Throat {
  const half = { N: size.N / 2, M: size.M / 2 }; let B = throatBlock(p, half.N, half.M), steps = 0; const start = (Q: Block, from: Block | null) => {
    for (let i = 0; i < Q.N; i++) for (let j = 0; j < Q.M; j++) { const k = i * Q.M + j; if (from) { const o = Math.min(from.N - 1, i >> 1) * from.M + Math.min(from.M - 1, j >> 1); for (let q = 0; q < 4; q++) Q.W[q][k] = from.W[q][o]; continue; }
      const a = Q.S[i], b = Q.S[i + 1], x = (a.x[j] + b.x[j + 1]) / 2, R = (a.r[Q.M] + b.r[Q.M]) / 2, M = machFromArea(Math.max(1, R * R), g, x > 0.15), T = 1 / (1 + ((g - 1) / 2) * M * M), V = M * Math.sqrt(g * T), tilt = Math.atan(((b.r[Q.M] - a.r[Q.M]) / (b.x[Q.M] - a.x[Q.M])) * ((j + 0.5) / Q.M)), rho = T ** (1 / (g - 1)); Q.W[0][k] = rho; Q.W[1][k] = V * Math.cos(tilt); Q.W[2][k] = V * Math.sin(tilt); Q.W[3][k] = rho * T; }
  };
  start(B, null); settle(B, g, n1); steps += n1; const F = throatBlock(p, size.N, size.M); start(F, B); B = F; settle(B, g, n2); steps += n2;
  // the fluxes through the last surface, as the block itself has them
  const { N, M, S, W } = B, last = S[N], flux = [0, 1, 2].map(() => new Float64Array(M)), begin: Station = { ...last, W: W.map(() => new Float64Array(M)) }; let mass = 0;
  for (let j = 0; j < M; j++) { const m = (N - 1) * M + j, e = m - M, q = (k: number) => Math.max(0.3 * Math.abs(W[k][m]), 1.5 * W[k][m] - 0.5 * W[k][e]), R = q(0), P = q(3), u = 1.5 * W[1][m] - 0.5 * W[1][e], v = 1.5 * W[2][m] - 0.5 * W[2][e], dx = last.x[j + 1] - last.x[j], dr = last.r[j + 1] - last.r[j], w = (last.r[j] + last.r[j + 1]) / 2, m_ = R * (u * dr - v * dx) * w; flux[0][j] = m_; flux[1][j] = m_ * u + P * dr * w; flux[2][j] = m_ * v - P * dx * w; mass += m_; }
  const cells = Array.from({ length: N }, (_, i) => ({ ...S[i], W: W.map((q) => q.slice(i * M, (i + 1) * M)) })); decode(begin, flux, g);
  return { M, b: DEEP - p.out * Math.sin(FOOT), foot: p.out * Math.sin(FOOT), start: begin, flux, mass: mass / (0.5 * Math.sqrt(g) * (2 / (g + 1)) ** ((g + 1) / (2 * (g - 1)))), cells, steps, push: 0 };
}

// ---- from the throat to the lip ----
/** The gas in a surface from its fluxes. The heat content is the same everywhere, so mass and momentum are enough. False where the gas would be slower than sound across the surface. */
function decode(s: Station, F: Float64Array[], g: number): boolean {
  const k = g / (g - 1), [R, U, V, P] = s.W; for (let j = 0; j < R.length; j++) {
    const dx = s.x[j + 1] - s.x[j], dr = s.r[j + 1] - s.r[j], l = Math.hypot(dx, dr), nx = dr / l, nr = -dx / l, S = (l * (s.r[j] + s.r[j + 1])) / 2, m = F[0][j], q = (F[1][j] * nx + F[2][j] * nr) / m, t = (F[2][j] * nx - F[1][j] * nr) / m, a = k - 0.5, D = k * k * q * q - 4 * a * (k - (t * t) / 2); if (!(m > 0) || !(D > 0)) return false;
    const n = (k * q + Math.sqrt(D)) / (2 * a); R[j] = m / (S * n); P[j] = (m * (q - n)) / S; if (!(P[j] > 0)) return false; U[j] = n * nx - t * nr; V[j] = n * nr + t * nx;
  } return true;
}
/** The flow behind the throat, station by station. `push`: the force of the wall on the gas along the axis. `ok`: false where the march came to an end before the lip, at `x`. */
export interface March { ok: boolean; x: number; stations: Station[]; wall: { x: number; p: number }[]; push: number; flux: Float64Array[] }
export function march(T: Pick<Throat, 'M' | 'b' | 'foot' | 'start' | 'flux'>, w: Pick<Wall, 'len' | 'wall'>, g: number, cfl = 0.7): March {
  const { M, b } = T; let s = T.start, x = T.foot, push = 0; const F = T.flux.map((q) => q.slice()), G = F.map((q) => q.slice()), stations = [s], wall: March['wall'] = [], H = [0, 1, 2].map(() => new Float64Array(M + 1)), K = [0, 1, 2].map(() => new Float64Array(M + 1));
  /** The fluxes through the sides, from the state in one surface. */
  const sides = (o: Float64Array[], [R, U, V, P]: Float64Array[], NX: Float64Array, NR: Float64Array) => {
    for (let j = 1; j <= M; j++) { const nx = NX[j], nr = NR[j], m = j - 1;
      if (j === M) { const q = 1.5 * (U[m] * nx + V[m] * nr) - 0.5 * (U[m - 1] * nx + V[m - 1] * nr), p = onWall(g, R[m], lim(P[m - 1], P[m], 2 * P[m] - P[m - 1]), q); o[0][j] = 0; o[1][j] = p * nx; o[2][j] = p * nr; continue; }
      const e = j > 1 ? m - 1 : m, k = j < M - 1 ? j + 1 : j; hllc(g, nx, nr, lim(R[e], R[m], R[j]), lim(U[e], U[m], U[j]), lim(V[e], V[m], V[j]), lim(P[e], P[m], P[j]), 1, lim(R[k], R[j], R[m]), lim(U[k], U[j], U[m]), lim(V[k], V[j], V[m]), lim(P[k], P[j], P[m]), 1); o[0][j] = f0; o[1][j] = f1; o[2][j] = f2; }
  }, NX = new Float64Array(M + 1), NR = new Float64Array(M + 1), A = new Float64Array(M + 1);
  for (let n = 0; n < 20000 && x < w.len - 1e-9; n++) {
    // the longest step in which no wave crosses more than a part of a cell
    const Rw = s.r[M], h = Rw / M, up = (w.wall(Math.min(w.len, x + h)) - Rw) / Math.min(h, w.len - x); let most = 0;
    for (let j = 0; j < M; j++) { const [R, U, V, P] = s.W, c2 = (g * P[j]) / R[j], q2 = U[j] * U[j] + V[j] * V[j], q = (j + 0.5) / M, tilt = (2 * b * q) / Rw, line = q * up, sin = Math.sqrt(c2 / q2), cos = Math.sqrt(Math.max(0, 1 - c2 / q2)), v = Math.sqrt(q2), cx = U[j] / v, sx = V[j] / v; if (!(c2 < q2)) return { ok: false, x, stations, wall, push, flux: F };
      for (const m of [1, -1]) { const dx = cx * cos - m * sx * sin, dr = sx * cos + m * cx * sin, d = dx + tilt * dr; if (d < 1e-3) return { ok: false, x, stations, wall, push, flux: F }; most = Math.max(most, Math.abs(dr / d - line / (1 + tilt * line))); } }
    let dx = Math.min((cfl * h) / most, 0.05 * w.len); if (x + 1.5 * dx > w.len) dx = x + dx > w.len - 1e-9 ? w.len - x : (w.len - x) / 2; const X = x + dx, e = nodes(X, w.wall(X), b, M);
    for (let j = 1; j <= M; j++) { const a = e.x[j] - s.x[j], c = e.r[j] - s.r[j], l = Math.hypot(a, c); NX[j] = -c / l; NR[j] = a / l; A[j] = (l * (s.r[j] + e.r[j])) / 2; }
    const area = (j: number) => ((e.x[j + 1] - s.x[j]) * (s.r[j + 1] - e.r[j]) - (s.x[j + 1] - e.x[j]) * (e.r[j + 1] - s.r[j])) / 2;
    sides(H, s.W, NX, NR); for (let j = 0; j < M; j++) for (let k = 0; k < 3; k++) G[k][j] = F[k][j] + A[j] * H[k][j] - A[j + 1] * H[k][j + 1] + (k === 2 ? s.W[3][j] * area(j) : 0); if (!decode(e, G, g)) return { ok: false, x: X, stations, wall, push, flux: F };
    sides(K, e.W, NX, NR); for (let j = 0; j < M; j++) for (let k = 0; k < 3; k++) F[k][j] += (A[j] * (H[k][j] + K[k][j]) - A[j + 1] * (H[k][j + 1] + K[k][j + 1]) + (k === 2 ? (s.W[3][j] + e.W[3][j]) * area(j) : 0)) / 2; if (!decode(e, F, g)) return { ok: false, x: X, stations, wall, push, flux: F };
    const p = Math.hypot(H[1][M] + K[1][M], H[2][M] + K[2][M]) / 2; push -= (A[M] * (H[1][M] + K[1][M])) / 2; wall.push({ x: (x + X) / 2, p }); s = e; x = X; stations.push(s);
  }
  return { ok: x >= w.len - 1e-9, x, stations, wall, push, flux: F };
}
/** Thrust in a vacuum ÷ (pressure · throat area), and the share of the push along the axis: what the gas has left of the momentum of a one-dimensional flow, for the mass that goes through. */
export function shareOf(F: Float64Array[], eps: number, g: number) {
  let m = 0, f = 0; for (let j = 0; j < F[0].length; j++) { m += F[0][j]; f += F[1][j]; } const one = 0.5 * Math.sqrt(g) * (2 / (g + 1)) ** ((g + 1) / (2 * (g - 1))), id = thrustCoefficient(g, eps, 1, 0, 1), cf = (2 * f * one) / m; return { cf, lambda: 1 - (id.cfVac - cf) / id.cfMom, mass: m / one };
}

// ---- the whole nozzle ----
/** The settled throats, by way in, round and gas. Each takes about a fifth of a second. */
const throats = new Map<string, Throat>(), keep = <K, V>(m: Map<K, V>, k: K, v: V, most: number) => { if (m.size >= most) m.delete(m.keys().next().value!); m.set(k, v); return v; };
export const throatFor = (p: Pick<Profile, 'deg' | 'in' | 'out'>, g: number, rough = false): Throat => { const k = [p.deg, p.in, p.out, g, rough].join(); return throats.get(k) ?? keep(throats, k, rough ? throatFlow(p, g, ROUGH, 200, 150) : throatFlow(p, g), 60); };
/** The flow through a nozzle with this area ratio. `share`: its length ÷ a cone of 15 degrees, where that is not the one that was drawn. `rough`: a coarse throat, for a way in that is being dragged. `lambda`: the share of the push along the axis, NaN where the solver has no answer. */
export interface NozzleFlow { p: Profile; eps: number; g: number; wall: Wall; throat: Throat; m: March; cf: number; lambda: number }
export function flowOf(p: Profile, eps: number, g: number, rough = false, share = p.len): NozzleFlow {
  const re = Math.sqrt(eps), wall = wallOf(p, 1, re, share * cone15(1, re)), throat = throatFor(p, g, rough), m = march(throat, wall, g), s = shareOf(m.flux, eps, g); return { p, eps, g, wall, throat, m, cf: s.cf, lambda: m.ok && s.lambda > 0.5 && s.lambda < 1 ? s.lambda : NaN };
}
/** GAME: what a nozzle keeps of its push along the axis where the solver has no answer. The drawing board takes no such shape, but a link or another exit can make one of it. */
export const NO_ANSWER = 0.85;
/** GAME: how far the pressure may climb again on its way down the wall. A real flow leaves the wall before that. */
export const MOST_CLIMB = 2;
/** The share for the firing, by the same rules as on the board: NaN for a wall that is too steep or too flat at the throat, and for one on which the pressure climbs. */
const shareFor = (f: NozzleFlow) => { const { steep, first } = steepOf(f.wall); return steep > STEEP + 0.05 || first < OPENS || f.wall.knots.length < f.p.pts.length + 2 || climbOf(f).most > MOST_CLIMB ? NaN : f.lambda; };
const STEP = 1.2, FINER = 1.02, GAS = 0.04, shares = new Map<string, number>(), names = new WeakMap<Profile, string>();
/** `from`: the area ratio of the new throat. The wear takes the round behind the throat with it, so where the drawing has no answer for a worn throat, its last answer goes on.
 * The share along the axis for the firing: solved at fixed area ratios, and a straight line between them, because the throat wears and the firing asks for it at every step. The gas is taken at the next of 1.12, 1.16, 1.20 and so on, which moves it by less than 0.0004. */
export function lambdaOf(p: Profile, g: number, eps: number, share = p.len, from = eps): number {
  let name = names.get(p); if (!name) names.set(p, (name = [p.deg, p.in, p.out, p.curve ? 1 : 0, ...p.pts.flat()].join())); const G = +(Math.round(g / GAS) * GAS).toFixed(2), at = (r: number) => { const key = `${name}|${share}|${G}|${r.toFixed(4)}`; return shares.get(key) ?? keep(shares, key, shareFor(flowOf(p, r, G, false, share)), 5000); };
  const both = (step: number) => { const x = Math.log(Math.max(1.2, eps)) / Math.log(step), k = Math.floor(x), f = x - k; return [at(step ** k), at(step ** (k + 1)), f]; }, [a, b, f] = both(STEP); if (!Number.isNaN(a) && !Number.isNaN(b)) return a + f * (b - a);
  // near the edge of what it can answer the steps are finer, and the side that has an answer counts
  const [c, e, h] = both(FINER); if (Number.isNaN(c) && Number.isNaN(e)) { const n = (r: number) => Math.log(Math.max(1.2, r)) / Math.log(FINER); for (let k = Math.floor(n(eps)) + 2; k <= Math.floor(n(from)) + 1; k++) { const v = at(FINER ** k); if (!Number.isNaN(v)) return v; } return NO_ANSWER; }
  return Number.isNaN(c) ? e : Number.isNaN(e) ? c : c + h * (e - c);
}

// ---- where the gas lets go of the wall ----
/** The wall pressure ÷ chamber pressure from the throat to the lip, x in throat radii, with the last value at the lip. */
export const wallPressure = (f: NozzleFlow) => { const w = f.m.wall, n = w.length; return n > 1 ? [...w, { x: f.m.x, p: Math.max(0.5 * w[n - 1].p, w[n - 1].p + ((w[n - 1].p - w[n - 2].p) * (f.m.x - w[n - 1].x)) / (w[n - 1].x - w[n - 2].x)) }] : w; };
/** By how much the pressure climbs again on its way down the wall: 1 where it only falls. A steep climb stops the slow layer at the wall, and the gas lets go there. */
export function climbOf(f: NozzleFlow): { most: number; x: number } { let low = Infinity, most = 1, x = 0; for (const v of f.m.wall) { low = Math.min(low, v.p); if (v.p / low > most) { most = v.p / low; x = v.x; } } return { most, x }; }
/** Where the gas leaves the wall at a chamber and an outside pressure: the first place behind the throat with less than p_i = (2/3)·pa·(pa/pc)^0.2 (Kalt and Badal, in NASA SP-8039, as leavesWall of the firing). NaN: it stays on to the lip. */
export function letsGo(f: NozzleFlow, pc: number, pa: number): number { const lim_ = ((2 / 3) * pa * (pa / pc) ** 0.2) / pc, w = wallPressure(f); for (let i = 1; i < w.length; i++) if (w[i].p < lim_) { const a = w[i - 1], b = w[i]; return a.p <= lim_ ? a.x : a.x + ((b.x - a.x) * (a.p - lim_)) / (a.p - b.p); } return NaN; }

// ---- for the picture ----
/** The columns of cells between the way in and the lip, each with the two surfaces beside it: first those round the throat, then those of the march. */
export function columnsOf(f: NozzleFlow, most = 90): { a: Station; b: Station; W: Float64Array[] }[] {
  const { cells, start } = f.throat, S = f.m.stations, out = cells.map((c, i) => ({ a: c, b: cells[i + 1] ?? start, W: c.W })), step = Math.max(1, Math.ceil(S.length / most)); for (let i = 0; i < S.length - 1; i += step) { const a = S[i], b = S[Math.min(S.length - 1, i + step)]; out.push({ a, b, W: a.W.map((q, k) => q.map((v, j) => (v + b.W[k][j]) / 2)) }); } return out;
}
export const machIn = (W: Float64Array[], j: number, g: number) => Math.sqrt((W[0][j] * (W[1][j] ** 2 + W[2][j] ** 2)) / (g * W[3][j]));
/** Lines that the gas follows: between the axis and each of them flows this share of the gas. */
export function linesOf(f: NozzleFlow, parts: number[]): [x: number, r: number][][] {
  const all: Station[] = [...f.throat.cells.slice(1).map((c, i) => ({ x: c.x, r: c.r, W: c.W.map((q, k) => q.map((v, j) => (v + f.throat.cells[i].W[k][j]) / 2)) })), ...f.m.stations], out = parts.map((): [number, number][] => []);
  for (const { x, r, W } of all) { const n = W[0].length, sum = [0]; for (let j = 0; j < n; j++) sum.push(sum[j] + W[0][j] * (W[1][j] * (r[j + 1] - r[j]) - W[2][j] * (x[j + 1] - x[j])) * ((r[j] + r[j + 1]) / 2)); parts.forEach((q, i) => { const want = q * sum[n]; let j = 0; while (j < n - 1 && sum[j + 1] < want) j++; const k = (want - sum[j]) / (sum[j + 1] - sum[j]), R = Math.sqrt(r[j] ** 2 + k * (r[j + 1] ** 2 - r[j] ** 2)), u = (R - r[j]) / (r[j + 1] - r[j]); out[i].push([x[j] + u * (x[j + 1] - x[j]), R]); }); } return out;
}
/** Where the gas goes at the lip: the angle to the axis against the way out from the axis to the wall, 0 to 1, degrees. */
export const leavesAt = (f: NozzleFlow): [out: number, deg: number][] => { const s = f.m.stations[f.m.stations.length - 1], M = s.W[0].length; return Array.from({ length: M }, (_, j) => [(j + 0.5) / M, (Math.atan2(s.W[2][j], s.W[1][j]) * 180) / Math.PI]); };
