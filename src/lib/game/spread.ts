// How heat spreads in the metal at the end of the case: along and through the closure, over the joint into the end of the case, and out to the air. The heat model (heat.ts) has walls in one dimension, each place for itself, so there the
// closure stays hot beside the throat and cold at its rim. Real aluminium carries that heat across in a minute or two. For the pictures of the stress and the strain only (plastic.ts): no score and no line that is judged reads it.
//
// The elements are those of the stress model, eight nodes each, with a mass in every node (the diagonal, scaled to the whole), so that no value can swing below its neighbours at a sudden start. The steps are implicit. Steps of the same length share
// one factor of the matrix, so a few lengths are quick. For that the loss to the air has one film in the matrix, and what the true one differs from it is taken from the step before.
import { T_AIR } from './heat.ts';

/** A body of revolution that conducts. All in m, W, J, K, and for one radian round the axis. */
export interface Metal {
  x: ArrayLike<number>; r: ArrayLike<number>;
  parts: { el: ArrayLike<number>[]; k: number; rc: number }[]; // elements of eight nodes, W/mK and J/m³K
  air: ArrayLike<number>; // m² of each node that the air outside sees
  ref: ArrayLike<number>; // the temperature at which a node loses nothing, °C: that of the air, or 0 where the values are only a rise above those of the heat model
  joints: { a: number; b: number; g: number }[]; // W/K between two nodes that touch
}
export interface Spread { times: number[]; u: Float64Array[]; given: number; held: number; lost: number } // the values at each time; and J: the heat that was given, that is held at the end, and that has gone to the air
const H_AIR = 12, DULL = 0.85; // W/m²K, and the emissivity outside, as in heat.ts
/** What the air and the radiation take from a surface, W/m²K. */
export const film = (T: number): number => { const a = T + 273, b = T_AIR + 273; return H_AIR + DULL * 5.67e-8 * (a * a + b * b) * (a + b); };
const G3 = Math.sqrt(0.6), POINTS = [[-G3, 5 / 9], [0, 8 / 9], [G3, 5 / 9]], CX = [-1, 1, 1, -1], CY = [-1, -1, 1, 1];
/** The eight functions of an element and their slopes, in the order of fem.ts: the corners, then the middles of the sides after them. */
function shape(a: number, b: number): [N: number[], A: number[], B: number[]] {
  const N: number[] = [], A: number[] = [], B: number[] = []; for (let i = 0; i < 4; i++) { const p = CX[i], q = CY[i]; N.push(((1 + a * p) * (1 + b * q) * (a * p + b * q - 1)) / 4); A.push((p * (1 + b * q) * (2 * a * p + b * q)) / 4); B.push((q * (1 + a * p) * (a * p + 2 * b * q)) / 4); }
  N.push(((1 - a * a) * (1 - b)) / 2, ((1 + a) * (1 - b * b)) / 2, ((1 - a * a) * (1 + b)) / 2, ((1 - a) * (1 - b * b)) / 2); A.push(-a * (1 - b), (1 - b * b) / 2, -a * (1 + b), -(1 - b * b) / 2); B.push(-(1 - a * a) / 2, -b * (1 + a), (1 - a * a) / 2, -b * (1 - a)); return [N, A, B];
}
const AT = POINTS.flatMap(([a, u]) => POINTS.map(([b, v]) => ({ s: shape(a, b), w: u * v })));

/**
 * The values of every node at `times`. `given`: J that have gone into each node from outside up to a time. `base`: what has to be added to a value to have the temperature, for the nodes whose values are only a rise; the joints and the radiation see the sum, and with `runs` all of the metal does.
 */
export function spread(m: Metal, times: number[], start: ArrayLike<number>, given: (t: number) => ArrayLike<number>, base?: (t: number) => ArrayLike<number>, runs = false): Spread {
  const n = m.x.length, C = new Float64Array(n), near: Map<number, number>[] = Array.from({ length: n }, () => new Map()), add = (i: number, j: number, v: number) => near[i].set(j, (near[i].get(j) ?? 0) + v);
  for (const { el, k, rc } of m.parts) for (const e of el) {
    const D = new Float64Array(8); let whole = 0; for (const { s: [N, A, B], w } of AT) {
      let xa = 0, xb = 0, ra = 0, rb = 0, r = 0; for (let i = 0; i < 8; i++) { const v = e[i]; xa += A[i] * m.x[v]; xb += B[i] * m.x[v]; ra += A[i] * m.r[v]; rb += B[i] * m.r[v]; r += N[i] * m.r[v]; }
      const det = xa * rb - xb * ra, W = Math.abs(det) * w * r, gx = N.map((_, i) => (A[i] * rb - B[i] * ra) / det), gr = N.map((_, i) => (B[i] * xa - A[i] * xb) / det); whole += W;
      for (let i = 0; i < 8; i++) { D[i] += W * N[i] * N[i]; for (let j = 0; j < 8; j++) add(e[i], e[j], k * W * (gx[i] * gx[j] + gr[i] * gr[j])); }
    }
    let sum = 0; for (const v of D) sum += v; for (let i = 0; i < 8; i++) C[e[i]] += (rc * whole * D[i]) / sum;
  }
  for (const { a, b, g } of m.joints) { add(a, a, g); add(b, b, g); add(a, b, -g); add(b, a, -g); }
  // neighbours get numbers close to each other (Cuthill and McKee), so that the rows of the factor are short
  const place = new Int32Array(n).fill(-1), order: number[] = []; for (;;) { let s = -1; for (let i = 0; i < n; i++) if (place[i] < 0 && (s < 0 || near[i].size < near[s].size)) s = i; if (s < 0) break; place[s] = order.length; order.push(s); for (let q = place[s]; q < order.length; q++) for (const j of [...near[order[q]].keys()].filter((v) => place[v] < 0).sort((a, b) => near[a].size - near[b].size)) { place[j] = order.length; order.push(j); } }
  order.reverse().forEach((v, i) => { place[v] = i; }); // backwards the rows are shorter still
  const from_ = new Int32Array(n + 1), to_ = Int32Array.from(near.flatMap((q) => [...q.keys()])), by = Float64Array.from(near.flatMap((q) => [...q.values()])); near.forEach((q, i) => { from_[i + 1] = from_[i] + q.size; }); // the same in flat rows, for a product
  const first = new Int32Array(n), head = new Int32Array(n + 1); for (let i = 0; i < n; i++) { let f = i; for (const j of near[order[i]].keys()) f = Math.min(f, place[j]); first[i] = f; head[i + 1] = head[i] + i - f + 1; }
  const K = new Float64Array(head[n]), y = new Float64Array(n); for (let i = 0; i < n; i++) for (const [j, v] of near[order[i]]) if (place[j] <= i) K[head[i] + place[j] - first[i]] = v;
  const usual = film(100), made = new Map<string, Float64Array>(), factor = (dt: number) => {
    const key = dt.toPrecision(9), have = made.get(key); if (have) return have; const L = K.slice(); made.set(key, L); for (let i = 0; i < n; i++) L[head[i + 1] - 1] += C[order[i]] / dt + usual * m.air[order[i]];
    for (let i = 0; i < n; i++) { const fi = first[i], hi = head[i] - fi; for (let j = fi; j <= i; j++) { const fj = first[j], hj = head[j] - fj; let v = L[hi + j]; for (let k = Math.max(fi, fj); k < j; k++) v -= L[hi + k] * L[hj + k]; if (j < i) L[hi + j] = v / L[hj + j]; else { if (!(v > 0)) throw new Error('The heat in the closure has no answer'); L[hi + i] = Math.sqrt(v); } } } return L;
  };
  let u = Float64Array.from(start), was = given(times[0]), lost = 0; const at0 = u, u_: Float64Array[] = [u], none = new Float64Array(n);
  for (let s = 1; s < times.length; s++) {
    const dt = times[s] - times[s - 1], now = given(times[s]), b = base?.(times[s]) ?? none, h = new Float64Array(n), L = factor(dt); for (let i = 0; i < n; i++) if (m.air[i]) h[i] = m.air[i] * (film(u[i] + b[i]) - usual) * (u[i] - m.ref[i]); // what leaves beyond the usual film
    for (let i = 0; i < n; i++) { const v = order[i]; y[i] = (C[v] * u[v] + now[v] - was[v]) / dt + usual * m.air[v] * m.ref[v] - h[v]; } if (runs) for (let i = 0; i < n; i++) { let v = 0; for (let j = from_[i]; j < from_[i + 1]; j++) v += by[j] * b[to_[j]]; y[place[i]] -= v; } else for (const { a, b: c, g } of m.joints) { const q = g * (b[a] - b[c]); y[place[a]] -= q; y[place[c]] += q; }
    for (let i = 0; i < n; i++) { const fi = first[i], hi = head[i] - fi; let v = y[i]; for (let k = fi; k < i; k++) v -= L[hi + k] * y[k]; y[i] = v / L[hi + i]; }
    const next = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { const hi = head[i] - first[i], v = (y[i] /= L[hi + i]); for (let k = first[i]; k < i; k++) y[k] -= L[hi + k] * v; next[order[i]] = v; }
    for (let i = 0; i < n; i++) lost += dt * (usual * m.air[i] * (next[i] - m.ref[i]) + h[i]); u = next; was = now; u_.push(u);
  }
  let held = 0, all = 0; const from = given(times[0]), to = given(times[times.length - 1]); for (let i = 0; i < n; i++) { held += C[i] * (u[i] - at0[i]); all += to[i] - from[i]; } return { times, u: u_, given: all, held, lost };
}
