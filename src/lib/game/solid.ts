// The solver behind plastic.ts: bodies of revolution whose metal can yield, with heat, contact and bolts. It has the elements of fem.ts (8-node quadrilaterals with 2 × 2 Gauss points, which do not lock when metal
// flows at constant volume) and its way of keeping the stiffness, and adds what that one leaves out.
//
// Plasticity: von Mises yield with the associated flow rule and isotropic hardening, brought back to the yield surface by radial return, with the consistent tangent, so that Newton's method converges in a few turns
// (Simo and Hughes, Computational Inelasticity, chapter 3; de Souza Neto, Perić and Owen, chapter 7). Small strains: the shape that carries the load is the one before loading.
// Heat: a stress-free strain α (T − 20 °C) in the axes of the wall. The strength falls by the share `keep` and the stiffness by its own, `soft`.
// Links: springs between any movements of nodes, with a force of their own: a bond, a bolt with its preload, or a contact that only pushes.
// Units: mm, N, MPa, °C. Forces are for one radian of the turn. x is the axis and r the radius.
import { type Elastic, type Mesh } from './fem.ts';
import { plasticTable } from '../feacards.ts';

/**
 * The curve of a metal past its yield point: that of the site's material cards (plasticTable in src/lib/feacards.ts, page verify/fea-cards), from which its numbers come. Ramberg and Osgood: a permanent strain ε takes the stress Fty (ε / 0.2%)^(1/n), through the yield
 * strength, which by its definition leaves 0.2%, and through the tensile strength at the uniform elongation; and from there the true stress on the section as it has become. The first permanent strain starts at the proportional limit, where the curve has 0.01%, so
 * below the yield strength. Past the uniform elongation the stress stays where it is, as a solver does after the last row of its table.
 * `y0`: stress at the proportional limit, MPa. `e0`: the 0.01%. `m`: 1/n. `end`: the last plastic strain of the curve. `E`: Infinity and `end` 0 make an ideal plastic metal, for tests.
 */
export interface Yield { y0: number; e0: number; m: number; end: number; E: number }
export function hardening(fty: number, ftu: number, E: number, eu: number): Yield { const t = plasticTable(E, fty, ftu, eu); if (!t) return ideal(fty); return { y0: t.propLimit, e0: 1e-4, m: 1 / t.n, end: t.table[t.table.length - 1].truePlastic, E }; }
export const ideal = (fy: number): Yield => ({ y0: fy, e0: 1e-4, m: 0, end: 0, E: Infinity });
/** The stress at which a metal flows after a plastic strain, MPa, when cold, and how fast it grows. */
export function flowOf(y: Yield, ep: number): [stress: number, slope: number] { const e = Math.min(ep, y.end), u = 1 + e / y.e0, s = y.y0 * u ** y.m, d = (s * y.m) / (y.e0 * u), g = y.E === Infinity ? 1 : Math.exp(e + s / y.E); return [s * g, ep < y.end ? g * (d + (y.E === Infinity ? 0 : s * (1 + d / y.E))) : 0]; }
export const flowStress = (y: Yield, ep: number) => flowOf(y, ep)[0];

/** What a Gauss point is made of. `D`: stiffness in the axes of the wall at 20 °C. `a`: expansion along, through and round the wall, 1/K. `keep`: the share of the strength left at a temperature, and `soft`: that of the stiffness, the same one if it is not given. `top`: above this temperature it does not expand any more, °C, as a char. `flow`: for a metal; its D must be isotropic. */
export interface Matter { D: Elastic; a: readonly [number, number, number]; keep: (T: number) => number; soft?: (T: number) => number; top?: number; flow?: Yield }
/** A spring across a sum of movements e = Σ c·u, with dof 2 × node for x and 2 × node + 1 for r. It pulls with k e + f, where f is given with each load. `push`: a contact: it works only while e + gap < 0. */
export interface Link { dof: number[]; c: number[]; k: number; push?: boolean; gap?: number }
/** What acts at a moment. `F`: forces on the nodes. `mean`: temperature of each node, for expansion and stiffness. `hot`: for the strength, where the hottest place round the ring is hotter than the mean. `pull`: the own force of each link. */
export interface Act { F: Float64Array; mean: Float64Array; hot: Float64Array; pull: Float64Array }
/** A state in balance. `U`: movements. `pl`: the four plastic strains of each Gauss point, and `ep` their equivalent sum, which only grows. `s`: stress there. */
export interface Rest { U: Float64Array; pl: Float64Array; ep: Float64Array; s: Float64Array }

const XI = [-1, 1, 1, -1, 0, 1, 0, -1], ET = [-1, -1, 1, 1, -1, 0, 1, 0], GP = 1 / Math.sqrt(3);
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
/** From the Gauss points to the 8 nodes, as in fem.ts. */
const OUT = XI.map((a, i) => { const s = a / GP, t = ET[i] / GP; return [(1 - s) * (1 - t), (1 + s) * (1 - t), (1 + s) * (1 + t), (1 - s) * (1 + t)].map((v) => v / 4); });

/** Reverse Cuthill–McKee order of the nodes (as in fem.ts, but links may join many nodes). */
function order(n: number, el: number[], sets: number[][]) {
  const near = Array.from({ length: n }, () => new Set<number>()), join = (list: number[]) => { for (const a of list) for (const b of list) if (a !== b) near[a].add(b); };
  for (let e = 0; e < el.length; e += 8) join(el.slice(e, e + 8)); for (const s of sets) join(s);
  const next = near.map((s) => [...s].sort((a, b) => near[a].size - near[b].size)), seen = new Uint8Array(n), out: number[] = [];
  const sweep = (start: number, list: number[]) => { list.push(start); seen[start] = 1; for (let h = list.length - 1; h < list.length; h++) for (const w of next[list[h]]) if (!seen[w]) { seen[w] = 1; list.push(w); } return list; };
  for (let s = 0; s < n; s++) if (!seen[s]) { let from = s; for (let i = 0; i < 3; i++) { const l = sweep(from, []); from = l[l.length - 1]; for (const v of l) seen[v] = 0; } out.push(...sweep(from, [])); }
  const place = new Int32Array(n); for (let i = 0; i < n; i++) place[out[i]] = n - 1 - i; return place;
}

export interface Solid {
  n: number; gauss: number; stored: number; point: Int32Array; points: number; // nodes; Gauss points; numbers in the stiffness; for each node of each element its place in the answers of atPoints
  start(): Rest;
  /** The balance under `act`, from the state before it. null if Newton's method does not find one. `rigid`: nothing may yield. `turns` counts the solutions so far. */
  find(from: Rest, act: Act, rigid?: boolean): Rest | null; turns: number;
  /** The same with a rest after each turn, for a page that must not stand still. */
  seek(from: Rest, act: Act, rigid?: boolean): Generator<void, Rest | null>;
  /** The forces that hold the state in balance at each node, from the stresses alone: the sum over a part is the force that crosses its border. */
  inner(q: Rest): Float64Array;
  /** The pull in a link, as it acts. */
  force(q: Rest, act: Act, link: number): number;
  /** Stress (4 numbers for each point) and equivalent plastic strain, carried from the Gauss points to the nodes and averaged between elements of one material. `e`: the elastic strain along and round the wall, for a material whose stiffness does not couple these two with the direction through it, as a wound wall. */
  atPoints(q: Rest): { S: Float64Array; ep: Float64Array; e: Float64Array };
}
/** `matter`: of an element at a place. */
export function solidOf(mesh: Mesh, matter: (e: number, x: number, r: number) => Matter, links: Link[]): Solid {
  const n = mesh.x.length, N = 2 * n, el = Int32Array.from(mesh.el), ne = mesh.mat.length, ng = 4 * ne, sets = links.map((l) => [...new Set(l.dof.map((v) => v >> 1))]), P = order(n, mesh.el, sets), low = Int32Array.from({ length: n }, (_, i) => i);
  const touch = (list: ArrayLike<number>) => { let m = n; for (let i = 0; i < list.length; i++) m = Math.min(m, P[list[i]]); for (let i = 0; i < list.length; i++) low[P[list[i]]] = Math.min(low[P[list[i]]], m); };
  for (let e = 0; e < ne; e++) touch(el.subarray(8 * e, 8 * e + 8)); for (const s of sets) touch(s);
  const dg = new Int32Array(N), top = new Int32Array(N); let size = 0; for (let j = 0; j < N; j++) { top[j] = 2 * low[j >> 1]; size += j - top[j] + 1; dg[j] = size - 1; }
  const K = new Float64Array(size), place = (a: number, b: number) => { const i = 2 * P[a >> 1] + (a & 1), j = 2 * P[b >> 1] + (b & 1); return i < j ? dg[j] - (j - i) : dg[i] - (i - j); };

  // the geometry and the material of every Gauss point
  const B = new Float64Array(ng * 64), W = new Float64Array(ng), M: Matter[] = [], at = new Int32Array(ne * 136), axis: number[] = [], still: number[] = [], shear = new Float64Array(ng), bulk = new Float64Array(ng);
  for (let e = 0; e < ne; e++) {
    for (let g = 0; g < 4; g++) {
      const { N: sh, S, T } = SHAPE[g], q = 4 * e + g; let xs = 0, xt = 0, rs = 0, rt = 0, r = 0, x = 0; for (let i = 0; i < 8; i++) { const v = el[8 * e + i], X = mesh.x[v], R = mesh.r[v]; xs += S[i] * X; xt += T[i] * X; rs += S[i] * R; rt += T[i] * R; r += sh[i] * R; x += sh[i] * X; }
      const J = xs * rt - xt * rs, l = Math.hypot(xs, rs), c = xs / l, s = rs / l; if (!(J > 0)) throw new Error(`An element is inside out at x ${x.toFixed(1)}, r ${r.toFixed(1)}`); W[q] = J * r; const m = (M[q] = matter(e, x, r)); if (m.flow) { shear[q] = m.D[15]; bulk[q] = (m.D[0] + 2 * m.D[1]) / 3; }
      for (let i = 0; i < 8; i++) { const nx = (rt * S[i] - rs * T[i]) / J, nr = (xs * T[i] - xt * S[i]) / J, a = nx * c + nr * s, b = nr * c - nx * s; B.set([a * c, -b * s, 0, b * c - a * s, a * s, b * c, sh[i] / r, b * s + a * c], 64 * q + 8 * i); }
    }
    let o = 136 * e; const dof = (i: number) => 2 * el[8 * e + (i >> 1)] + (i & 1); for (let i = 0; i < 16; i++) for (let j = i; j < 16; j++) at[o++] = place(dof(i), dof(j));
  }
  for (let i = 0; i < n; i++) if (mesh.r[i] < 1e-6) { axis.push(dg[2 * P[i] + 1]); still.push(2 * i + 1); } // the axis stays the axis
  const linkAt = links.map((l) => l.dof.flatMap((a, i) => l.dof.slice(i).map((b) => place(a, b))));

  // the stiffness of each element, kept as long as neither its temperature nor its flow has changed
  const Ke = new Float64Array(ne * 136), D = new Float64Array(ng * 16), DB = new Float64Array(64), DS = new Float64Array(ng), flows = new Uint8Array(ng), warm = new Float64Array(ng), hot = new Float64Array(ng), eth = new Float64Array(3 * ng), on = new Uint8Array(links.length), was = new Uint8Array(links.length); let stale = true;
  const stiff = (e: number) => {
    const o = 136 * e; Ke.fill(0, o, o + 136);
    for (let g = 0; g < 4; g++) {
      const q = 4 * e + g, w = W[q], b = 64 * q, d = 16 * q; for (let i = 0; i < 16; i++) { const p = b + 4 * i, b0 = B[p], b1 = B[p + 1], b2 = B[p + 2], b3 = B[p + 3]; for (let a = 0; a < 4; a++) DB[4 * i + a] = (D[d + 4 * a] * b0 + D[d + 4 * a + 1] * b1 + D[d + 4 * a + 2] * b2 + D[d + 4 * a + 3] * b3) * w; }
      let k = o; for (let i = 0; i < 16; i++) { const p = b + 4 * i, b0 = B[p], b1 = B[p + 1], b2 = B[p + 2], b3 = B[p + 3]; for (let j = 4 * i; j < 64; j += 4) Ke[k++] += b0 * DB[j] + b1 * DB[j + 1] + b2 * DB[j + 2] + b3 * DB[j + 3]; }
    }
  };
  const factor = () => {
    K.fill(0); for (let i = 0; i < at.length; i++) K[at[i]] += Ke[i]; for (const j of axis) K[j] += 1e14;
    links.forEach((l, i) => { if (!on[i]) return; let k = 0; for (let a = 0; a < l.dof.length; a++) for (let b = a; b < l.dof.length; b++) K[linkAt[i][k++]] += l.k * l.c[a] * l.c[b] * (a !== b && l.dof[a] === l.dof[b] ? 2 : 1); });
    for (let j = 0; j < N; j++) {
      const tj = top[j], oj = dg[j] - j; for (let i = tj + 1; i < j; i++) { const ti = Math.max(top[i], tj), oi = dg[i] - i; let s = 0, t = 0, u = 0, v = 0, a = oi + ti, b = oj + ti; const to = oi + i;
        for (const end = to - 3; a < end; a += 4, b += 4) { s += K[a] * K[b]; t += K[a + 1] * K[b + 1]; u += K[a + 2] * K[b + 2]; v += K[a + 3] * K[b + 3]; } // four sums side by side: twice as fast as one
        for (; a < to; a++, b++) s += K[a] * K[b]; K[oj + i] -= s + t + u + v; }
      let d = K[oj + j]; for (let k = tj; k < j; k++) { const v = K[oj + k], l = v / K[dg[k]]; K[oj + k] = l; d -= l * v; } if (!(d > 0)) return false; K[oj + j] = d;
    } return true;
  };
  const y = new Float64Array(N), solve = (R: Float64Array, u: Float64Array) => {
    for (let i = 0; i < n; i++) { y[2 * P[i]] = R[2 * i]; y[2 * P[i] + 1] = R[2 * i + 1]; }
    for (let j = 0; j < N; j++) { const o = dg[j] - j; let s = y[j]; for (let k = top[j]; k < j; k++) s -= K[o + k] * y[k]; y[j] = s; } for (let j = 0; j < N; j++) y[j] /= K[dg[j]];
    for (let j = N - 1; j >= 0; j--) { const o = dg[j] - j, v = y[j]; for (let k = top[j]; k < j; k++) y[k] -= K[o + k] * v; } for (let i = 0; i < n; i++) { u[2 * i] = y[2 * P[i]]; u[2 * i + 1] = y[2 * P[i] + 1]; }
  };

  /** Stresses at the movements U, from the plastic strain of the state before, the tangent where asked for, and the inner forces. Tells if the tangent of anything has changed. */
  const look = (U: Float64Array, from: Rest, to: Rest, inner: Float64Array, act: Act | null, rigid: boolean): boolean => {
    inner.fill(0); let changed = false; const { s, pl, ep } = to;
    for (let e = 0; e < ne; e++) {
      let fresh = false;
      for (let g = 0; g < 4; g++) {
        const q = 4 * e + g, m = M[q], C = m.D, k = warm[q], b = 64 * q, z = 4 * q; let e0 = 0, e1 = 0, e2 = 0, e3 = 0;
        for (let i = 0; i < 8; i++) { const v = 2 * el[8 * e + i], p = b + 8 * i, ux = U[v], ur = U[v + 1]; e0 += B[p] * ux + B[p + 4] * ur; e1 += B[p + 1] * ux + B[p + 5] * ur; e2 += B[p + 6] * ur; e3 += B[p + 3] * ux + B[p + 7] * ur; }
        e0 -= eth[3 * q] + from.pl[z]; e1 -= eth[3 * q + 1] + from.pl[z + 1]; e2 -= eth[3 * q + 2] + from.pl[z + 2]; e3 -= from.pl[z + 3];
        let s0 = k * (C[0] * e0 + C[1] * e1 + C[2] * e2), s1 = k * (C[4] * e0 + C[5] * e1 + C[6] * e2), s2 = k * (C[8] * e0 + C[9] * e1 + C[10] * e2), s3 = k * C[15] * e3, flow = false;
        pl[z] = from.pl[z]; pl[z + 1] = from.pl[z + 1]; pl[z + 2] = from.pl[z + 2]; pl[z + 3] = from.pl[z + 3]; ep[q] = from.ep[q];
        if (m.flow && !rigid) {
          const mean = (s0 + s1 + s2) / 3, d0 = s0 - mean, d1 = s1 - mean, d2 = s2 - mean, v = Math.sqrt(1.5 * (d0 * d0 + d1 * d1 + d2 * d2 + 2 * s3 * s3)), h = hot[q], f = m.flow, a0 = from.ep[q], y0 = h * flowStress(f, a0);
          if (v > y0 * (1 + 1e-10)) { // radial return: v − 3 G Δ = the flow stress after Δ more. The curve bends one way, so Newton's method finds it from the left
            const G3 = 3 * k * shear[q]; let dl = 0, Y = y0, H = 0; for (let i = 0; i < 50; i++) { const [stress, slope] = flowOf(f, a0 + dl); Y = h * stress; H = h * slope; const miss = v - G3 * dl - Y; if (Math.abs(miss) < 1e-11 * v) break; dl += miss / (G3 + H); }
            const th = 1 - (G3 * dl) / v, x = (1.5 * dl) / v; pl[z] += x * d0; pl[z + 1] += x * d1; pl[z + 2] += x * d2; pl[z + 3] += 2 * x * s3; ep[q] = a0 + dl; s0 = mean + th * d0; s1 = mean + th * d1; s2 = mean + th * d2; s3 *= th; flow = true;
            // the consistent tangent: K 1⊗1 + 2G θ (I − 1⊗1/3) − 2G θ' n⊗n
            const G2 = 2 * k * shear[q], Kb = k * bulk[q], r = 1 / Math.sqrt((v * v) / 1.5), n0 = d0 * r, n1 = d1 * r, n2 = d2 * r, n3 = (s3 / th) * r, bar = G2 * (1 / (1 + H / G3) - (1 - th)), A = Kb + (G2 * th * 2) / 3, O = Kb - (G2 * th) / 3, d = 16 * q;
            D[d] = A - bar * n0 * n0; D[d + 5] = A - bar * n1 * n1; D[d + 10] = A - bar * n2 * n2; D[d + 15] = (G2 * th) / 2 - bar * n3 * n3; D[d + 1] = D[d + 4] = O - bar * n0 * n1; D[d + 2] = D[d + 8] = O - bar * n0 * n2; D[d + 6] = D[d + 9] = O - bar * n1 * n2; D[d + 3] = D[d + 12] = -bar * n0 * n3; D[d + 7] = D[d + 13] = -bar * n1 * n3; D[d + 11] = D[d + 14] = -bar * n2 * n3;
          }
        }
        if (flow) { flows[q] = 1; fresh = true; } else if (flows[q] || Math.abs(DS[q] - k) > 0.02 * k) { // a stiffness that is 2% old still leads to the balance, which is checked with the true one
          const d = 16 * q; for (let i = 0; i < 16; i++) D[d + i] = k * C[i]; DS[q] = k; flows[q] = 0; fresh = true; }
        s[z] = s0; s[z + 1] = s1; s[z + 2] = s2; s[z + 3] = s3; const w = W[q];
        for (let i = 0; i < 8; i++) { const v = 2 * el[8 * e + i], p = b + 8 * i; inner[v] += w * (B[p] * s0 + B[p + 1] * s1 + B[p + 3] * s3); inner[v + 1] += w * (B[p + 4] * s0 + B[p + 5] * s1 + B[p + 6] * s2 + B[p + 7] * s3); }
      }
      if (fresh) { stiff(e); changed = true; }
    }
    if (act) links.forEach((l, i) => { let q = 0; for (let j = 0; j < l.dof.length; j++) q += l.c[j] * U[l.dof[j]]; const open = l.push ? q + (l.gap ?? 0) : q; on[i] = !l.push || open < 0 ? 1 : 0; if (on[i] !== was[i]) { changed = true; was[i] = on[i]; } if (on[i]) { const f = l.k * open + act.pull[i]; for (let j = 0; j < l.dof.length; j++) inner[l.dof[j]] += l.c[j] * f; } });
    return changed;
  };
  const heat = (act: Act) => { for (let e = 0; e < ne; e++) for (let g = 0; g < 4; g++) { const q = 4 * e + g, sh = SHAPE[g].N, a = M[q].a; let T = 0, H = 0; for (let i = 0; i < 8; i++) { const v = el[8 * e + i]; T += sh[i] * act.mean[v]; H += sh[i] * act.hot[v]; } warm[q] = (M[q].soft ?? M[q].keep)(T); hot[q] = M[q].keep(H); for (let i = 0; i < 3; i++) eth[3 * q + i] = a[i] * (Math.min(T, M[q].top ?? Infinity) - 20); } };
  const seen = new Map<number, number>(), kinds = 1 + Math.max(...mesh.mat), point = new Int32Array(8 * ne); for (let i = 0; i < 8 * ne; i++) { const k = el[i] * kinds + mesh.mat[i >> 3]; let p = seen.get(k); if (p === undefined) seen.set(k, (p = seen.size)); point[i] = p; }
  const points = seen.size, share = new Float64Array(points); for (const p of point) share[p]++;
  const inner = new Float64Array(N), R = new Float64Array(N), du = new Float64Array(N), blank = (): Rest => ({ U: new Float64Array(N), pl: new Float64Array(4 * ng), ep: new Float64Array(ng), s: new Float64Array(4 * ng) });
  const self: Solid = {
    n, gauss: ng, stored: size, point, points, turns: 0, start: blank,
    find(from, act, rigid) { const g = self.seek(from, act, rigid); let r = g.next(); while (!r.done) r = g.next(); return r.value; },
    *seek(from, act, rigid = false) {
      heat(act); const to = blank(), U = to.U; U.set(from.U); let best = Infinity, slow = 0;
      for (let turn = 0; turn < 40; turn++) {
        if (look(U, from, to, inner, act, rigid)) stale = true; for (const i of still) inner[i] = act.F[i]; let miss = 0, scale = 1e-6; for (let i = 0; i < N; i++) { const v = act.F[i] - inner[i]; R[i] = v; miss = Math.max(miss, Math.abs(v)); scale = Math.max(scale, Math.abs(act.F[i])); } for (const f of act.pull) scale = Math.max(scale, Math.abs(f)); scale = Math.max(scale, 1);
        if (miss < 1e-7 * scale) return to; if (!Number.isFinite(miss)) return null; if (miss < 0.7 * best) { best = miss; slow = 0; } else if (++slow > 14) return miss < 1e-5 * scale ? to : null;
        if (stale) { if (!factor()) return null; stale = false; } self.turns++; solve(R, du);
        for (let i = 0; i < N; i++) U[i] += du[i]; yield;
      }
      return null;
    },
    inner(q) { const f = new Float64Array(N); for (let g = 0; g < ng; g++) { const e = g >> 2, w = W[g], z = 4 * g; for (let i = 0; i < 8; i++) { const v = 2 * el[8 * e + i], p = 64 * g + 8 * i; f[v] += w * (B[p] * q.s[z] + B[p + 1] * q.s[z + 1] + B[p + 3] * q.s[z + 3]); f[v + 1] += w * (B[p + 4] * q.s[z] + B[p + 5] * q.s[z + 1] + B[p + 6] * q.s[z + 2] + B[p + 7] * q.s[z + 3]); } } return f; },
    force(q, act, i) { const l = links[i]; let e = 0; for (let j = 0; j < l.dof.length; j++) e += l.c[j] * q.U[l.dof[j]]; const open = l.push ? e + (l.gap ?? 0) : e; return l.push && open >= 0 ? 0 : l.k * open + act.pull[i]; },
    atPoints(q) {
      const S = new Float64Array(4 * points), ep = new Float64Array(points), el = new Float64Array(2 * points);
      for (let i = 0; i < 8 * ne; i++) { const g = i & 7, at = 4 * (i >> 3), p = point[i]; for (let k = 0; k < 4; k++) { const D = M[at + k].D, z = 4 * (at + k); if (D[1]) break; const det = D[0] * D[10] - D[2] * D[2], w = OUT[g][k] / share[p]; el[2 * p] += (w * (D[10] * q.s[z] - D[2] * q.s[z + 2])) / det; el[2 * p + 1] += (w * (D[0] * q.s[z + 2] - D[2] * q.s[z])) / det; } }
      for (let e = 0; e < ne; e++) for (let i = 0; i < 8; i++) { const p = point[8 * e + i], w = OUT[i], z = 16 * e; for (let k = 0; k < 4; k++) S[4 * p + k] += (w[0] * q.s[z + k] + w[1] * q.s[z + 4 + k] + w[2] * q.s[z + 8 + k] + w[3] * q.s[z + 12 + k]) / share[p]; const g = 4 * e; ep[p] += Math.max(0, w[0] * q.ep[g] + w[1] * q.ep[g + 1] + w[2] * q.ep[g + 2] + w[3] * q.ep[g + 3]) / share[p]; }
      return { S, ep, e: el };
    },
  };
  return self;
}
