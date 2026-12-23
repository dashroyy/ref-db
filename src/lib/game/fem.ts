// A small finite-element solver for bodies of revolution under loads that are the same all the way round: 8-node
// quadrilaterals with 2 × 2 Gauss points, so that one element through a thin wall bends as it should, and a skyline LDLᵀ
// solution. Linear and elastic. Units: mm, N, MPa. x is the axis and r the radius. Forces are for one radian of the turn.
// The tests compare it with Lamé, with the exact edge of a clamped tube (src/lib/fea.ts) and with shell theory.

/** Stiffness in the axes of the wall, 4 × 4: stress along, through and round the wall and the shear between the first two, from the strains. */
export type Elastic = Float64Array;
export function isotropic(E: number, nu: number): Elastic {
  const k = E / ((1 + nu) * (1 - 2 * nu)), a = k * (1 - nu), b = k * nu, g = E / (2 * (1 + nu)); return Float64Array.from([a, b, b, 0, b, a, b, 0, b, b, a, 0, 0, 0, 0, g]);
}
export interface Ply { E1: number; E2: number; G12: number; nu12: number }
/** A wound wall: a share `helical` of it lies at ±alpha (radians) to the meridian and the rest runs round. Lamination theory along and round the wall; the resin alone through it. */
export function laminate({ E1, E2, G12, nu12 }: Ply, alpha: number, helical: number): Elastic {
  const q = 1 - (nu12 * nu12 * E2) / E1, Q11 = E1 / q, Q22 = E2 / q, Q12 = nu12 * Q22, c = Math.cos(alpha) ** 2, s = Math.sin(alpha) ** 2, round = 1 - helical;
  const A11 = Q11 * c * c + 2 * (Q12 + 2 * G12) * s * c + Q22 * s * s, A33 = Q11 * s * s + 2 * (Q12 + 2 * G12) * s * c + Q22 * c * c, A13 = (Q11 + Q22 - 4 * G12) * s * c + Q12 * (s * s + c * c);
  const d11 = helical * A11 + round * Q22, d33 = helical * A33 + round * Q11, d13 = helical * A13 + round * Q12; return Float64Array.from([d11, 0, d13, 0, 0, E2, 0, 0, d13, 0, d33, 0, 0, 0, 0, G12]);
}

/** Nodes, and 8 of them for each element: the corners anticlockwise and then the middles of the sides. `mat` and `group` hold a number for each element. */
export interface Mesh { x: number[]; r: number[]; el: number[]; mat: number[]; group: number[] }
export interface Block { id(i: number, j: number): number; nu: number; nv: number }
/** Makes a mesh from blocks. Nodes of one body that lie at the same place are shared, and two bodies never share a node. */
export function mesher() {
  const m: Mesh = { x: [], r: [], el: [], mat: [], group: [] }, at = new Map<string, number>();
  const node = (body: number, x: number, r: number) => { const k = `${body}|${Math.round(x * 2e3)}|${Math.round(r * 2e3)}`; let i = at.get(k); if (i === undefined) { i = m.x.length; m.x.push(x); m.r.push(r); at.set(k, i); } return i; };
  /**
   * A block over (u, v) from 0 to 1, with elements between the places `us` along it and nv of them across, where v runs to
   * the left of u. `kind` gives the material and the group of an element from the middle of it. The answer finds a node by
   * its half steps: id(i, j) with i up to 2 nu and j up to 2 nv. The middle of an element has no node (−1).
   */
  const block = (body: number, us: number[], nv: number, map: (u: number, v: number) => readonly [number, number], kind: (x: number, r: number) => [mat: number, group: number]): Block => {
    const nu = us.length - 1, W = 2 * nv + 1, ids = new Int32Array((2 * nu + 1) * W).fill(-1), u = (i: number) => (i % 2 ? (us[(i - 1) / 2] + us[(i + 1) / 2]) / 2 : us[i / 2]), id = (i: number, j: number) => ids[i * W + j];
    for (let i = 0; i <= 2 * nu; i++) for (let j = 0; j < W; j++) if (!(i % 2 && j % 2)) { const [x, r] = map(u(i), j / (2 * nv)); ids[i * W + j] = node(body, x, r); }
    for (let i = 0; i < 2 * nu; i += 2) for (let j = 0; j < 2 * nv; j += 2) { m.el.push(id(i, j), id(i + 2, j), id(i + 2, j + 2), id(i, j + 2), id(i + 1, j), id(i + 2, j + 1), id(i + 1, j + 2), id(i, j + 1)); const [a, b] = kind(...map(u(i + 1), (j + 1) / (2 * nv))); m.mat.push(a); m.group.push(b); }
    return { id, nu, nv };
  };
  return { mesh: m, block };
}

/** A spring between the nodes a and b (−1: the ground), along the axis (0) or the radius (1), in N/mm for one radian. */
export interface Spring { a: number; b: number; dir: 0 | 1; k: number }

/** Reverse Cuthill–McKee order of the nodes, which keeps the stiffness close to its diagonal. */
function order(n: number, el: number[], springs: Spring[]) {
  const deg = new Int32Array(n), pairs: number[] = [], link = (a: number, b: number) => { pairs.push(a, b); deg[a]++; };
  for (let e = 0; e < el.length; e += 8) for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (i !== j) link(el[e + i], el[e + j]);
  for (const s of springs) if (s.b >= 0) { link(s.a, s.b); link(s.b, s.a); }
  const from = new Int32Array(n + 1); for (let i = 0; i < n; i++) from[i + 1] = from[i] + deg[i];
  const fill = from.slice(), next = new Int32Array(pairs.length / 2); for (let i = 0; i < pairs.length; i += 2) next[fill[pairs[i]]++] = pairs[i + 1];
  const seen = new Uint8Array(n), out = new Int32Array(n); let head = 0, tail = 0;
  const sweep = (start: number) => { const t0 = tail; out[tail++] = start; seen[start] = 1; while (head < tail) { const v = out[head++], t = tail; for (let k = from[v]; k < from[v + 1]; k++) { const w = next[k]; if (!seen[w]) { seen[w] = 1; out[tail++] = w; } } out.subarray(t, tail).sort((a, b) => deg[a] - deg[b]); } return t0; };
  for (let s = 0; s < n; s++) if (!seen[s]) { const t0 = sweep(s), far = out[tail - 1]; for (let k = t0; k < tail; k++) seen[out[k]] = 0; head = tail = t0; sweep(far); } // once more, from the far end
  const place = new Int32Array(n); for (let i = 0; i < n; i++) place[out[i]] = n - 1 - i; return place;
}

const XI = [-1, 1, 1, -1, 0, 1, 0, -1], ET = [-1, -1, 1, 1, -1, 0, 1, 0], GP = 1 / Math.sqrt(3);
/** The shape functions of the element and their slopes, at the four Gauss points. */
const SHAPE = [[-GP, -GP], [GP, -GP], [GP, GP], [-GP, GP]].map(([s, t]) => {
  const N = new Float64Array(8), S = new Float64Array(8), T = new Float64Array(8);
  for (let i = 0; i < 8; i++) {
    const a = XI[i], b = ET[i];
    if (i < 4) { N[i] = ((1 + a * s) * (1 + b * t) * (a * s + b * t - 1)) / 4; S[i] = (a * (1 + b * t) * (2 * a * s + b * t)) / 4; T[i] = (b * (1 + a * s) * (a * s + 2 * b * t)) / 4; }
    else if (a === 0) { N[i] = ((1 - s * s) * (1 + b * t)) / 2; S[i] = -s * (1 + b * t); T[i] = (b * (1 - s * s)) / 2; }
    else { N[i] = ((1 + a * s) * (1 - t * t)) / 2; S[i] = (a * (1 - t * t)) / 2; T[i] = -t * (1 + a * s); }
  }
  return { N, S, T };
});
/** Weights that carry a value from the Gauss points, where it is most accurate, to the 8 nodes. */
const OUT = XI.map((a, i) => { const s = a / GP, t = ET[i] / GP; return [(1 - s) * (1 - t), (1 + s) * (1 - t), (1 + s) * (1 + t), (1 - s) * (1 + t)].map((v) => v / 4); });

export interface Fem {
  n: number; // nodes. Loads and movements hold x and r of each node in turn
  stored: number; // numbers in the stiffness
  point: Int32Array; points: number; // for each node of each element, the place in the answer of `stress`: nodes on the border of two materials have two
  solve(load: Float64Array): Float64Array;
  stress(u: Float64Array): Float64Array; // 8 numbers for each point: the stress along, through and round the wall and the shear, and then the four strains
}
/** Build the stiffness and factor it once. `mats`: one stiffness for each number in mesh.mat, or a function of the place. */
export function femOf(mesh: Mesh, mats: (Elastic | ((x: number, r: number) => Elastic))[], springs: Spring[] = []): Fem {
  const n = mesh.x.length, N = 2 * n, el = mesh.el, ne = mesh.mat.length, P = order(n, el, springs), low = new Int32Array(n).map((_, i) => i);
  const touch = (list: number[]) => { let m = n; for (const v of list) m = Math.min(m, P[v]); for (const v of list) low[P[v]] = Math.min(low[P[v]], m); };
  for (let e = 0; e < ne; e++) touch(el.slice(8 * e, 8 * e + 8)); for (const s of springs) if (s.b >= 0) touch([s.a, s.b]);
  // column j holds the rows top[j] to j, one after the other, with its diagonal at dg[j]
  const dg = new Int32Array(N), top = new Int32Array(N); let size = 0; for (let j = 0; j < N; j++) { top[j] = 2 * low[j >> 1]; size += j - top[j] + 1; dg[j] = size - 1; }
  const K = new Float64Array(size), G = new Float64Array(ne * 96), turn = new Float64Array(ne * 8), Ds: Elastic[] = [], ke = new Float64Array(256), DB = new Float64Array(64), dof = new Int32Array(16);
  /** Strains of a unit movement of a node (k 0: along x, 1: along r), from its three slopes in the axes of the wall. */
  const strain = (b: number, k: number, c: number, s: number) => { const N1 = G[b], N2 = G[b + 1]; return k ? [N1 * s, N2 * c, G[b + 2], N2 * s + N1 * c] : [N1 * c, -N2 * s, 0, N2 * c - N1 * s]; };
  for (let e = 0; e < ne; e++) {
    ke.fill(0); const m = mats[mesh.mat[e]];
    for (let g = 0; g < 4; g++) {
      const { N: sh, S, T } = SHAPE[g], q = 4 * e + g; let xs = 0, xt = 0, rs = 0, rt = 0, r = 0, x = 0; for (let i = 0; i < 8; i++) { const v = el[8 * e + i], X = mesh.x[v], R = mesh.r[v]; xs += S[i] * X; xt += T[i] * X; rs += S[i] * R; rt += T[i] * R; r += sh[i] * R; x += sh[i] * X; }
      const J = xs * rt - xt * rs, w = J * r, l = Math.hypot(xs, rs), c = xs / l, s = rs / l, D = (Ds[q] = typeof m === 'function' ? m(x, r) : m); if (!(J > 0)) throw new Error(`An element is inside out at x ${x.toFixed(1)}, r ${r.toFixed(1)}`);
      turn[2 * q] = c; turn[2 * q + 1] = s; const B: number[][] = [];
      for (let i = 0; i < 8; i++) { const nx = (rt * S[i] - rs * T[i]) / J, nr = (xs * T[i] - xt * S[i]) / J, b = 24 * q + 3 * i; G[b] = nx * c + nr * s; G[b + 1] = nr * c - nx * s; G[b + 2] = sh[i] / r; B.push(strain(b, 0, c, s), strain(b, 1, c, s)); }
      for (let i = 0; i < 16; i++) for (let a = 0; a < 4; a++) DB[4 * i + a] = (D[4 * a] * B[i][0] + D[4 * a + 1] * B[i][1] + D[4 * a + 2] * B[i][2] + D[4 * a + 3] * B[i][3]) * w;
      for (let i = 0; i < 16; i++) { const [b0, b1, b2, b3] = B[i]; for (let j = i; j < 16; j++) ke[16 * i + j] += b0 * DB[4 * j] + b1 * DB[4 * j + 1] + b2 * DB[4 * j + 2] + b3 * DB[4 * j + 3]; }
    }
    for (let i = 0; i < 8; i++) { const v = 2 * P[el[8 * e + i]]; dof[2 * i] = v; dof[2 * i + 1] = v + 1; }
    for (let i = 0; i < 16; i++) for (let j = i; j < 16; j++) { const a = Math.min(dof[i], dof[j]), b = Math.max(dof[i], dof[j]); K[dg[b] - (b - a)] += ke[16 * i + j]; }
  }
  for (const s of springs) { const a = 2 * P[s.a] + s.dir; K[dg[a]] += s.k; if (s.b >= 0) { const b = 2 * P[s.b] + s.dir; K[dg[b]] += s.k; K[dg[Math.max(a, b)] - Math.abs(a - b)] -= s.k; } }
  for (let i = 0; i < n; i++) if (mesh.r[i] < 1e-6) K[dg[2 * P[i] + 1]] += 1e14; // the axis stays the axis
  for (let j = 0; j < N; j++) { // the columns of L^T and D, in place
    const tj = top[j], oj = dg[j] - j; for (let i = tj + 1; i < j; i++) { const ti = Math.max(top[i], tj), oi = dg[i] - i; let s = 0; for (let k = ti; k < i; k++) s += K[oi + k] * K[oj + k]; K[oj + i] -= s; }
    let d = K[oj + j]; for (let k = tj; k < j; k++) { const v = K[oj + k], l = v / K[dg[k]]; K[oj + k] = l; d -= l * v; } if (!(d > 0)) throw new Error('The model is free to move'); K[oj + j] = d;
  }
  const seen = new Map<number, number>(), point = new Int32Array(8 * ne); for (let i = 0; i < 8 * ne; i++) { const k = el[i] * mats.length + mesh.mat[i >> 3]; let p = seen.get(k); if (p === undefined) seen.set(k, (p = seen.size)); point[i] = p; }
  const points = seen.size, share = new Float64Array(points); for (const p of point) share[p]++;
  return {
    n, stored: size, point, points,
    solve(load) {
      const y = new Float64Array(N), u = new Float64Array(N); for (let i = 0; i < n; i++) { y[2 * P[i]] = load[2 * i]; y[2 * P[i] + 1] = load[2 * i + 1]; }
      for (let j = 0; j < N; j++) { const o = dg[j] - j; let s = y[j]; for (let k = top[j]; k < j; k++) s -= K[o + k] * y[k]; y[j] = s; }
      for (let j = 0; j < N; j++) y[j] /= K[dg[j]];
      for (let j = N - 1; j >= 0; j--) { const o = dg[j] - j, v = y[j]; for (let k = top[j]; k < j; k++) y[k] -= K[o + k] * v; }
      for (let i = 0; i < n; i++) { u[2 * i] = y[2 * P[i]]; u[2 * i + 1] = y[2 * P[i] + 1]; } return u;
    },
    stress(u) {
      const S = new Float64Array(8 * points), at = new Float64Array(32);
      for (let e = 0; e < ne; e++) {
        for (let g = 0; g < 4; g++) {
          const q = 4 * e + g, c = turn[2 * q], s = turn[2 * q + 1], D = Ds[q], o = 8 * g; let e1 = 0, e2 = 0, e3 = 0, e4 = 0;
          for (let i = 0; i < 8; i++) { const v = 2 * el[8 * e + i], b = 24 * q + 3 * i, along = u[v] * c + u[v + 1] * s, out = u[v + 1] * c - u[v] * s; e1 += G[b] * along; e2 += G[b + 1] * out; e3 += G[b + 2] * u[v + 1]; e4 += G[b + 1] * along + G[b] * out; }
          for (let a = 0; a < 4; a++) at[o + a] = D[4 * a] * e1 + D[4 * a + 1] * e2 + D[4 * a + 2] * e3 + D[4 * a + 3] * e4; at[o + 4] = e1; at[o + 5] = e2; at[o + 6] = e3; at[o + 7] = e4;
        }
        for (let i = 0; i < 8; i++) { const p = 8 * point[8 * e + i], [a, b, c, d] = OUT[i]; for (let k = 0; k < 8; k++) S[p + k] += (a * at[k] + b * at[8 + k] + c * at[16 + k] + d * at[24 + k]) / share[p >> 3]; }
      }
      return S;
    },
  };
}
export const vonMises = (along: number, through: number, round: number, shear: number) => Math.sqrt(((along - through) ** 2 + (through - round) ** 2 + (round - along) ** 2) / 2 + 3 * shear * shear);

/** Add a pressure p to a load, on a line of nodes (corner, middle, corner, …) that runs with the metal on its left. `only` picks the parts of the line that it acts on. */
export function press(load: Float64Array, m: Mesh, line: number[], p: number, only?: (x: number, r: number) => boolean) {
  const g = Math.sqrt(0.6), points = [[-g, 5 / 9], [0, 8 / 9], [g, 5 / 9]];
  for (let i = 0; i + 2 < line.length; i += 2) {
    const v = [line[i], line[i + 1], line[i + 2]]; if (only && !only(m.x[v[1]], m.r[v[1]])) continue;
    for (const [s, w] of points) { const N = [(s * (s - 1)) / 2, 1 - s * s, (s * (s + 1)) / 2], d = [s - 0.5, -2 * s, s + 0.5]; let r = 0, dx = 0, dr = 0; for (let k = 0; k < 3; k++) { r += N[k] * m.r[v[k]]; dx += d[k] * m.x[v[k]]; dr += d[k] * m.r[v[k]]; } for (let k = 0; k < 3; k++) { load[2 * v[k]] -= p * dr * r * w * N[k]; load[2 * v[k] + 1] += p * dx * r * w * N[k]; } }
  }
}
