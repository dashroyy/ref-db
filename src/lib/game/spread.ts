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
  joints: { a: number; b: number; g: number }[]; // W/K between two nodes that touch
  sends(i: number, top: number): number; // the emissivity of the outside at a node that has been at `top` °C: bare metal sends out a fifth or less of what a black body does, and more once heat has darkened it (radiate.ts)
  hot?: { a: ArrayLike<number>; h(t: number): ArrayLike<number>; T(t: number): number }; // m² of each node that the gas sees, what the gas gives it, W/m²K, and how hot the gas is, °C: for a wall that is solved together with the metal behind it
}
/** What a stretch of time brings: `base` is what has to be added to a value to have the temperature, where a value is only a rise above the heat model. The joints and the radiation see the sum, and with `runs` all of the metal does. `ref`: the temperature at which a node loses nothing, °C, that of the air, or 0 for a rise. */
export interface Stretch { given?(t: number): ArrayLike<number>; /* J that have gone into each node from outside up to a time */ base?(t: number): ArrayLike<number>; runs?: boolean; ref(i: number): number }
export interface Spread { times: number[]; u: Float64Array[]; T: Float64Array[]; given: number; held: number; lost: number } // the values at each time, and the temperatures; and J: the heat that was given, that is held at the end, and that has gone to the air
const H_AIR = 12; // W/m²K, as in heat.ts
/** What the air and the radiation take from a surface of an emissivity `e`, W/m²K. */
export const film = (T: number, e: number): number => { const a = T + 273, b = T_AIR + 273; return H_AIR + e * 5.67e-8 * (a * a + b * b) * (a + b); };
const G3 = Math.sqrt(0.6), POINTS = [[-G3, 5 / 9], [0, 8 / 9], [G3, 5 / 9]], CX = [-1, 1, 1, -1], CY = [-1, -1, 1, 1];
/** The eight functions of an element and their slopes, in the order of fem.ts: the corners, then the middles of the sides after them. */
function shape(a: number, b: number): [N: number[], A: number[], B: number[]] {
  const N: number[] = [], A: number[] = [], B: number[] = []; for (let i = 0; i < 4; i++) { const p = CX[i], q = CY[i]; N.push(((1 + a * p) * (1 + b * q) * (a * p + b * q - 1)) / 4); A.push((p * (1 + b * q) * (2 * a * p + b * q)) / 4); B.push((q * (1 + a * p) * (a * p + 2 * b * q)) / 4); }
  N.push(((1 - a * a) * (1 - b)) / 2, ((1 + a) * (1 - b * b)) / 2, ((1 - a * a) * (1 + b)) / 2, ((1 - a) * (1 - b * b)) / 2); A.push(-a * (1 - b), (1 - b * b) / 2, -a * (1 + b), -(1 - b * b) / 2); B.push(-(1 - a * a) / 2, -b * (1 + a), (1 - a * a) / 2, -b * (1 - a)); return [N, A, B];
}
const AT = POINTS.flatMap(([a, u]) => POINTS.map(([b, v]) => ({ s: shape(a, b), w: u * v })));

/** The values of every node at `times`, and on from there by another call: the matrix is made once. */
export function conductor(m: Metal): (times: number[], start: ArrayLike<number>, o: Stretch) => Spread {
  const n = m.x.length, C = new Float64Array(n), near: Map<number, number>[] = Array.from({ length: n }, () => new Map()), add = (i: number, j: number, v: number) => near[i].set(j, (near[i].get(j) ?? 0) + v);
  const D = new Float64Array(8), E = new Float64Array(64), gx = new Float64Array(8), gr = new Float64Array(8); for (const { el, k, rc } of m.parts) for (const e of el) { // an element is summed first and then put in its place once
    D.fill(0); E.fill(0); let whole = 0; for (const { s: [N, A, B], w } of AT) {
      let xa = 0, xb = 0, ra = 0, rb = 0, r = 0; for (let i = 0; i < 8; i++) { const v = e[i], X = m.x[v], R = m.r[v]; xa += A[i] * X; xb += B[i] * X; ra += A[i] * R; rb += B[i] * R; r += N[i] * R; }
      const det = xa * rb - xb * ra, W = Math.abs(det) * w * r, c = (k * W) / (det * det); whole += W; for (let i = 0; i < 8; i++) { gx[i] = A[i] * rb - B[i] * ra; gr[i] = B[i] * xa - A[i] * xb; D[i] += W * N[i] * N[i]; }
      for (let i = 0; i < 8; i++) for (let j = 0; j <= i; j++) E[8 * i + j] += c * (gx[i] * gx[j] + gr[i] * gr[j]);
    }
    let sum = 0; for (let i = 0; i < 8; i++) sum += D[i]; for (let i = 0; i < 8; i++) { C[e[i]] += (rc * whole * D[i]) / sum; add(e[i], e[i], E[9 * i]); for (let j = 0; j < i; j++) { add(e[i], e[j], E[8 * i + j]); add(e[j], e[i], E[8 * i + j]); } }
  }
  for (const { a, b, g } of m.joints) { add(a, a, g); add(b, b, g); add(a, b, -g); add(b, a, -g); }
  // neighbours get numbers close to each other (Cuthill and McKee), so that the rows of the factor are short
  const place = new Int32Array(n).fill(-1), order: number[] = []; for (;;) { let s = -1; for (let i = 0; i < n; i++) if (place[i] < 0 && (s < 0 || near[i].size < near[s].size)) s = i; if (s < 0) break; place[s] = order.length; order.push(s); for (let q = place[s]; q < order.length; q++) for (const j of [...near[order[q]].keys()].filter((v) => place[v] < 0).sort((a, b) => near[a].size - near[b].size)) { place[j] = order.length; order.push(j); } }
  order.reverse().forEach((v, i) => { place[v] = i; }); // backwards the rows are shorter still
  const from_ = new Int32Array(n + 1), to_ = Int32Array.from(near.flatMap((q) => [...q.keys()])), by = Float64Array.from(near.flatMap((q) => [...q.values()])); near.forEach((q, i) => { from_[i + 1] = from_[i] + q.size; }); // the same in flat rows, for a product
  const first = new Int32Array(n), head = new Int32Array(n + 1); for (let i = 0; i < n; i++) { let f = i; for (const j of near[order[i]].keys()) f = Math.min(f, place[j]); first[i] = f; head[i + 1] = head[i] + i - f + 1; }
  const K = new Float64Array(head[n]), y = new Float64Array(n); for (let i = 0; i < n; i++) for (const [j, v] of near[order[i]]) if (place[j] <= i) K[head[i] + place[j] - first[i]] = v;
  // the loss at 100 °C from a new surface stands in the matrix
  const usual = Float64Array.from(m.air, (a, i) => (a ? a * film(100, m.sends(i, 100)) : 0)), top = new Float64Array(n).fill(-273), made = new Map<string, Float64Array>(), factor = (dt: number, hot?: ArrayLike<number>) => {
    const key = dt.toPrecision(9), have = hot ? undefined : made.get(key); if (have) return have; const L = K.slice(); if (!hot) made.set(key, L); for (let i = 0; i < n; i++) { const v = order[i]; L[head[i + 1] - 1] += C[v] / dt + usual[v] + (hot ? hot[v] * m.hot!.a[v] : 0); }
    for (let i = 0; i < n; i++) { const fi = first[i], hi = head[i] - fi; for (let j = fi; j <= i; j++) { const fj = first[j], hj = head[j] - fj; let v = L[hi + j]; for (let k = Math.max(fi, fj); k < j; k++) v -= L[hi + k] * L[hj + k]; if (j < i) L[hi + j] = v / L[hj + j]; else { if (!(v > 0)) throw new Error('The heat in the closure has no answer'); L[hi + i] = Math.sqrt(v); } } } return L;
  };
  const none = new Float64Array(n); return (times, start, { given, base, runs, ref }) => {
    let u = Float64Array.from(start), was: ArrayLike<number> = given?.(times[0]) ?? none, lost = 0, all = 0, b: ArrayLike<number> = base?.(times[0]) ?? none; const at0 = u, us: Float64Array[] = [u], temp = () => Float64Array.from(u, (v, i) => v + b[i]), Ts = [temp()], zero = Float64Array.from(none, (_, i) => ref(i));
    for (let s = 1; s < times.length; s++) {
      const dt = times[s] - times[s - 1], mid = (times[s] + times[s - 1]) / 2, now = given?.(times[s]) ?? none, h = new Float64Array(n), hot = m.hot?.h(mid), Tg = m.hot?.T(mid) ?? 0, L = factor(dt, hot); b = base?.(times[s]) ?? none;
      for (let i = 0; i < n; i++) if (m.air[i]) { const T = u[i] + b[i]; if (T > top[i]) top[i] = T; h[i] = (m.air[i] * film(T, m.sends(i, top[i])) - usual[i]) * (u[i] - zero[i]); } // what leaves beyond the usual film
      for (let i = 0; i < n; i++) { const v = order[i]; y[i] = (C[v] * u[v] + now[v] - was[v]) / dt + usual[v] * zero[v] - h[v] + (hot ? hot[v] * m.hot!.a[v] * Tg : 0); all += now[v] - was[v]; } if (base) if (runs) for (let i = 0; i < n; i++) { let v = 0; for (let j = from_[i]; j < from_[i + 1]; j++) v += by[j] * b[to_[j]]; y[place[i]] -= v; } else for (const { a, b: c, g } of m.joints) { const q = g * (b[a] - b[c]); y[place[a]] -= q; y[place[c]] += q; }
      for (let i = 0; i < n; i++) { const fi = first[i], hi = head[i] - fi; let v = y[i]; for (let k = fi; k < i; k++) v -= L[hi + k] * y[k]; y[i] = v / L[hi + i]; }
      const next = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { const hi = head[i] - first[i], v = (y[i] /= L[hi + i]); for (let k = first[i]; k < i; k++) y[k] -= L[hi + k] * v; next[order[i]] = v; }
      for (let i = 0; i < n; i++) { lost += dt * (usual[i] * (next[i] - zero[i]) + h[i]); if (hot) all += dt * hot[i] * m.hot!.a[i] * (Tg - next[i]); } u = next; was = now; us.push(u); Ts.push(temp());
    }
    let held = 0; for (let i = 0; i < n; i++) held += C[i] * (u[i] - at0[i]); return { times, u: us, T: Ts, given: all, held, lost };
  };
}
