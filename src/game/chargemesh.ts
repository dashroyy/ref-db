// The surface of a charge whose port changes along its length: a second port at the nozzle end, grooves, a draught, two thicknesses of insulation, or no port at all.
// Each piece that is cast on its own is a skin over stations along the axis. The stations move with the flame: two stand on each side of every flat face, some on the
// round corner that the flame makes behind it, and the rest are even. At each one the surface is radiiAt() after the web of that place, so the picture is the burn-back.
// Nothing is built again while the motor burns: the arrays keep their size, and only the numbers in them change. No three.js here, so that the tests can weigh it.
// Units: mm of a 200 mm case, x from the front of the charge. What comes out is in metres from the middle of the charge, as the rest of the motor is.
import { frontRadii, halfSector, repeatsOf, webTo, type Port } from '../lib/grain.ts';
import { cellsOf, odAt, radiiAt, sectorOf, type Charge, type Piece } from '../lib/grain3d.ts';
import { at200, sizeOf } from '../lib/game/size.ts';
import { chargeOf, type MotorDesign } from '../lib/game/motor.ts';

const TAU = 2 * Math.PI, EPS = 0.002, ROUND = 5, EVEN = 12; // mm on each side of a flat face; parts of a round corner; even parts over the whole charge
export const SHRINK = 0.15; // mm between the charge and the insulation, so that the two do not share a surface
type Webs = ArrayLike<number> | null | undefined;

/** The web that has burned at a place: straight between the lengths of the march, and with a step where the port has one, as in portburn.ts. `webs` are those of a Frame, mm in the real size; without them it is `y` everywhere. */
export function webField(real: MotorDesign) {
  const c = chargeOf(real), k = sizeOf(real), cells = cellsOf(c), port = (j: number) => c.pieces[cells[j][2]].lengths[cells[j][3] % 100].port, runs: { piece: number; from: number; to: number; a: number; b: number }[] = [];
  cells.forEach(([from, to, piece], j) => { const r = runs[runs.length - 1]; if (r && r.piece === piece && port(j) === port(r.b)) { r.to = to; r.b = j; } else runs.push({ piece, from, to, a: j, b: j }); });
  return { cells, at(webs: Webs, y: number, piece: number, x200: number): number {
    if (!webs || webs.length !== cells.length) return y / k; const x = x200 * k, r = runs.find((q) => q.piece === piece && x <= q.to) ?? runs.filter((q) => q.piece === piece).at(-1)!; let j = r.a; while (j < r.b && x > cells[j][1]) j++; if (r.a === r.b) return webs[j] / k;
    const el = j > r.a ? (webs[j - 1] + webs[j]) / 2 : Math.max(0, 1.5 * webs[j] - 0.5 * webs[j + 1]), er = j < r.b ? (webs[j] + webs[j + 1]) / 2 : Math.max(0, 1.5 * webs[j] - 0.5 * webs[j - 1]), [a, b] = cells[j]; return (el + (er - el) * Math.min(1, Math.max(0, (x - a) / (b - a)))) / k;
  } };
}

/** Half the angle after which every port of a piece repeats itself, for a picture of it. sectorOf() takes the smallest sector of them all, which is right only where all have one number: a port drawn with five arms before seven slots has no common sector but half the circle. */
export function pictureSector(p: Piece): number { let n = 0; for (const l of p.lengths) { let a = l.port ? repeatsOf(l.port) : 1, b = n; if (a < 2) continue; while (b) [a, b] = [b, a % b]; n = a; } return Math.PI / (n || 1); }

/** The angles of the skin, rad, and for each one its place in the half sector after which the ports repeat. The corners of a port as cast get an angle of their own. */
function anglesOf(p: Piece, arc: { from: number; to: number }) {
  const S = pictureSector(p), steps = S === Math.PI ? 144 : Math.max(6, Math.round((144 * S) / Math.PI)), own = Array.from({ length: steps + 1 }, (_, i) => (S * i) / steps), fixed = new Set([0, steps]), more: number[] = [], one = S === sectorOf(p);
  /** An angle that the skin must have: the nearest one goes there. Where the ports differ in number, two corners may want the same one, and then it is a new one. */
  const hold = (a: number) => { const i = Math.round((a / S) * steps); if (!(a > 1e-6 && a < S - 1e-6)) return; if (!fixed.has(i)) { own[i] = a; fixed.add(i); } else if (!one && [...more, ...[...fixed].map((j) => own[j])].every((v) => Math.abs(v - a) > 1e-3)) more.push(a); };
  for (const l of p.lengths) if (l.port && l.port.kind !== 'circular') {
    const { S: half, circles, edges } = halfSector(l.port), all = [...circles.filter((e) => !e[2]), ...edges.flatMap(([a, b, u, v]) => [[a, b], [u, v]])].map(([x, y]) => Math.atan2(y, x)); if (l.port.kind === 'slots') all.push(Math.asin(Math.min(1, l.port.slotW / l.port.coreD))); // where a slot leaves the core
    for (let k = 0, n = Math.round(S / half); k < n; k++) { if (k) hold(k * half); for (const a of all) if (a < half - 1e-6) hold(k % 2 ? (k + 1) * half - a : k * half + a); } // in every half sector of its own
  }
  own.push(...more);
  own.sort((a, b) => a - b); const q = own.length - 1, fold = (t: number) => { const a = ((t % (2 * S)) + 2 * S) % (2 * S); return a > S ? 2 * S - a : a; }, n = Math.round(Math.PI / S), all: number[] = [arc.from], at: number[] = [];
  for (let s = 0; s < 2 * n; s++) for (let i = 0; i < q; i++) { const t = s * S + (s % 2 ? S - own[q - i] : own[i]); if (t > arc.from + 1e-3 && t < arc.to - 1e-3) all.push(t); } all.push(arc.to);
  for (const t of all) { const a = fold(t); let i = own.findIndex((v) => Math.abs(v - a) < 1e-7); if (i < 0) { i = own.length; own.push(a); } at.push(i); } return { all, at, own };
}

/** Where a flat face stands in a piece, and to which sides its front moves: from the wider port into the narrower one. */
interface Step { x: number; fore: boolean; aft: boolean }
/** One piece as arrays for the graphics card. `skin` is what does not burn: the outside, the cut faces, and the ends that are bonded. `fire` is the burning surface. */
export interface Block { skin: Skin; fire: Skin; there: boolean; x0: number; x1: number } // there: is anything left of it; from where to where, m
export interface Skin { pos: Float32Array; nor: Float32Array; front: Float32Array; index: Uint32Array; changed: boolean } // front: distance from the burning surface, m, and on a cut face −1, the web of the place, m, and which face
/** The cut faces after a web: the stations, the two radii of the port at them, and the outside, mm. */
export interface Cut { piece: number; x: number[]; r: [number[], number[]]; R: number[] }

export function chargeMesh(real: MotorDesign, arc: { from: number; to: number }) {
  const d = at200(real), c = chargeOf(d), k = sizeOf(real), U = 0.001 * k, field = webField(real), half = c.length / 2, open = arc.to - arc.from < TAU - 1e-6;
  const plans = c.pieces.map((p, i) => {
    const ang = anglesOf(p, arc), len = p.to - p.from, solid = p.lengths.every((l) => !l.port), steps: Step[] = [], ods: number[] = [], fill: number[] = [];
    for (let j = 1; j < p.lengths.length; j++) { const a = p.lengths[j - 1], b = p.lengths[j], x = b.from; if ((a.od ?? c.od) !== (b.od ?? c.od)) ods.push(x); if (a.port === b.port || !a.port || !b.port) continue; const u = frontRadii(a.port, 0, ang.own), v = frontRadii(b.port, 0, ang.own); steps.push({ x, fore: v.some((r, n) => r > u[n] + 1e-6), aft: u.some((r, n) => r > v[n] + 1e-6) }); }
    const n = Math.max(1, Math.round((EVEN * len) / c.length)); for (let j = 1; j < n; j++) fill.push(p.from + (len * j) / n); for (let j = 1; j < steps.length; j++) fill.push((steps[j - 1].x + steps[j].x) / 2); // two fronts that meet leave a ridge in the middle
    const M = 2 + fill.length + 2 * ods.length + steps.reduce((s, q) => s + 2 + (q.fore ? ROUND + 1 : 0) + (q.aft ? ROUND + 1 : 0), 0), N = ang.all.length, cos = ang.all.map(Math.cos), sin = ang.all.map(Math.sin);
    return { p, i, ang, solid, steps, ods, fill, M, N, cos, sin, x: new Float64Array(M), y: new Float64Array(M), R: new Float64Array(M), r: Array.from({ length: M }, () => new Float64Array(ang.own.length)) };
  });
  type Plan = (typeof plans)[number];
  /** Put the stations of a piece where the flame is now, and work out the surface there. false when nothing of it is left. */
  const place = (q: Plan, webs: Webs, y: number): boolean => {
    const { p, x, r } = q, web = (at: number) => field.at(webs, y, q.i, at), solve = (f: (w: number) => number, from: number) => { let at = from; for (let n = 0; n < 6; n++) at = f(web(Math.min(p.to, Math.max(p.from, at)))); return at; };
    const lo = p.fore ? solve((w) => p.from + w, p.from) : p.from, hi = p.aft ? solve((w) => p.to - w, p.to) : p.to; if (!(hi - lo > 0.01)) return false;
    let n = 0; const add = (v: number) => { x[n++] = Math.min(hi, Math.max(lo, v)); }; add(lo); add(hi); for (const v of q.fill) add(v); for (const v of q.ods) { add(v - EPS); add(v + EPS); }
    for (const s of q.steps) { add(s.x - EPS); add(s.x + EPS); for (const [on, way] of [[s.fore, -1], [s.aft, 1]] as const) if (on) { const f = solve((w) => s.x + way * w, s.x + way * EPS), side = (v: number) => (way < 0 ? Math.min(s.x - EPS, v) : Math.max(s.x + EPS, v)); add(side(f + way * EPS)); add(side(f - way * EPS)); for (let j = 1; j < ROUND; j++) add(side(s.x + (f - s.x) * Math.cos((j * Math.PI) / 2 / ROUND))); } }
    x.sort(); let left = false; for (let s = 0; s < q.M; s++) {
      const w = (q.y[s] = web(x[s])), R = (q.R[s] = odAt(c, p, x[s]) / 2 - SHRINK); if (q.solid) { left = true; continue; }
      const a = s && x[s] === x[s - 1] ? r[s - 1] : radiiAt(c, p, x[s], w, q.ang.own, frontRadii); for (let i = 0; i < q.ang.own.length; i++) { const v = a[i] > 0.9995 * R ? R : a[i]; r[s][i] = v; if (v < R) left = true; }
    } return left;
  };
  const blocks: Block[] = plans.map((q) => {
    const { M, N, p } = q, rings = 2 * (M - 1) * N, skin = (n: number, tri: number): Skin => ({ pos: new Float32Array(3 * n), nor: new Float32Array(3 * n), front: new Float32Array(3 * n), index: new Uint32Array(3 * tri), changed: true }), ends = (on: boolean) => Number(p.fore === on) + Number(p.aft === on);
    return { skin: skin(rings + ends(false) * 2 * N + (open ? 4 * M : 0), 2 * (M - 1) * (N - 1) + ends(false) * 2 * (N - 1) + (open ? 4 * (M - 1) : 0)), fire: skin((q.solid ? 0 : rings) + ends(true) * 2 * N, (q.solid ? 0 : 2 * (M - 1) * (N - 1)) + ends(true) * 2 * (N - 1)), there: true, x0: 0, x1: 0 };
  }), gone = plans.map((q) => new Uint8Array(q.M * q.N).fill(2));

  const n1 = new Float64Array(3), n0 = new Float64Array(3);
  /** Bring the arrays to a web: `y` everywhere, or that of each length. mm in the real size. */
  const move = (y: number, webs?: Webs) => plans.forEach((q, b) => {
    const B = blocks[b], { M, N, cos, sin, x, r, R, p } = q, at = q.ang.at, all = q.ang.all; B.there = place(q, webs, y); if (!B.there) return; B.x0 = (x[0] - half) * U; B.x1 = (x[M - 1] - half) * U;
    // the part of a station where the flame has come to the insulation is taken out of both skins, and what is left stays closed
    const G = gone[b]; let other = false; for (let s = 0; s < M - 1; s++) for (let i = 0; i < N - 1; i++) { const u = at[i], v = at[i + 1], g = !q.solid && r[s][u] >= R[s] && r[s][v] >= R[s] && r[s + 1][u] >= R[s + 1] && r[s + 1][v] >= R[s + 1] ? 1 : 0; if (G[s * N + i] !== g) { G[s * N + i] = g; other = true; } }
    const S = B.skin, F = B.fire; let v = 0, w = 0, si = 0, fi = 0;
    const put = (K: Skin, o: number, X: number, rad: number, i: number, nr: number, nt: number, nx: number, f0: number, f1: number, f2: number) => { const C = cos[i], Z = sin[i], j = 3 * o; K.pos[j] = X; K.pos[j + 1] = rad * C * U; K.pos[j + 2] = rad * Z * U; K.nor[j] = nx; K.nor[j + 1] = nr * C - nt * Z; K.nor[j + 2] = nr * Z + nt * C; K.front[j] = f0; K.front[j + 1] = f1; K.front[j + 2] = f2; };
    const quad = (K: Skin, o: number, a: number, c_: number, e: number, f: number, off: boolean) => { const I = K.index; if (off) { for (let n = 0; n < 6; n++) I[o + n] = 0; return; } I[o] = a; I[o + 1] = c_; I[o + 2] = e; I[o + 3] = c_; I[o + 4] = f; I[o + 5] = e; }; // a, c_, e, and c_, f, e
    // the outside, with a flat ring where its diameter changes
    for (let s = 0; s < M - 1; s++) { const X0 = (x[s] - half) * U, X1 = (x[s + 1] - half) * U, dR = R[s + 1] - R[s], flat = Math.abs(dR) > 1e-6 ? Math.sign(dR) : 0; for (let i = 0; i < N; i++) { put(S, v + 2 * i, X0, R[s], i, flat ? 0 : 1, 0, -flat, 9, 0, 0); put(S, v + 2 * i + 1, X1, R[s + 1], i, flat ? 0 : 1, 0, -flat, 9, 0, 0); if (other && i < N - 1) { const o = v + 2 * i; quad(S, si + 6 * i, o, o + 2, o + 1, o + 3, !!G[s * N + i]); } } v += 2 * N; si += 6 * (N - 1); }
    // the burning surface. A normal comes from the slope round the axis and the slope along it. It is shared with the strip beside it, but not over an edge
    const slope = (s: number, i: number) => { const a = Math.max(0, i - 1), e = Math.min(N - 1, i + 1); return (r[s][at[e]] - r[s][at[a]]) / (all[e] - all[a]); }, normal = (s: number, t: number, i: number, out: Float64Array) => { let dx = x[s + 1] - x[s], dr = r[s + 1][at[i]] - r[s][at[i]]; if (dx < 1e-9) { dx = 1; dr = 0; } const rad = r[t][at[i]], a = rad * dx, e = slope(t, i) * dx, g = rad * dr, l = Math.hypot(a, e, g) || 1; out[0] = -a / l; out[1] = e / l; out[2] = g / l; };
    if (!q.solid) for (let s = 0; s < M - 1; s++) {
      const X = [(x[s] - half) * U, (x[s + 1] - half) * U]; for (let i = 0; i < N; i++) { for (let e = 0; e < 2; e++) {
        const t = s + e, by = e ? s + 1 : s - 1; normal(s, t, i, n1); let nr = n1[0], nt = n1[1], nx = n1[2]; if (by >= 0 && by < M - 1 && x[by + 1] - x[by] > 1e-9) { normal(by, t, i, n0); if (nr * n0[0] + nt * n0[1] + nx * n0[2] > 0.8) { nr += n0[0]; nt += n0[1]; nx += n0[2]; const l = Math.hypot(nr, nt, nx); nr /= l; nt /= l; nx /= l; } }
        put(F, w + 2 * i + e, X[e], r[t][at[i]], i, nr, nt, nx, 0, 0, 0);
      } if (other && i < N - 1) { const o = w + 2 * i; quad(F, fi + 6 * i, o, o + 1, o + 2, o + 3, !!G[s * N + i]); } } w += 2 * N; fi += 6 * (N - 1);
    }
    // the two ends: a bonded one belongs to the skin, a burning one to the fire
    for (const [s, dir, burns] of [[0, -1, p.fore], [M - 1, 1, p.aft]] as const) {
      const K = burns ? F : S, X = (x[s] - half) * U; let o = burns ? w : v, n = burns ? fi : si; for (let i = 0; i < N; i++) {
        const a = r[s][at[i]], g = q.solid ? 0 : slope(s, i), far = burns ? 0 : q.solid ? 9 : (((R[s] - a) * a) / (Math.hypot(a, g) || 1)) * U; put(K, o + 2 * i, X, a, i, 0, 0, dir, q.solid && !burns ? 9 : 0, 0, 0); put(K, o + 2 * i + 1, X, R[s], i, 0, 0, dir, far, 0, 0);
        if (other && i < N - 1) { const e = o + 2 * i, shut = !q.solid && r[s][at[i]] >= R[s] && r[s][at[i + 1]] >= R[s]; if (dir > 0) quad(K, n + 6 * i, e, e + 1, e + 2, e + 3, shut); else quad(K, n + 6 * i, e, e + 2, e + 1, e + 3, shut); }
      } if (burns) { w += 2 * N; fi += 6 * (N - 1); } else { v += 2 * N; si += 6 * (N - 1); }
    }
    if (open) for (const [e, i] of [[0, 0], [1, N - 1]] as const) {
      const nt = e ? 1 : -1; for (let s = 0; s < M; s++) { const X = (x[s] - half) * U, o = v + 2 * s; put(S, o, X, r[s][at[i]], i, 0, nt, 0, -1, q.y[s] * U, e); put(S, o + 1, X, R[s], i, 0, nt, 0, -1, q.y[s] * U, e); if (other && s < M - 1) { if (e) quad(S, si + 6 * s, o, o + 2, o + 1, o + 3, false); else quad(S, si + 6 * s, o, o + 1, o + 2, o + 3, false); } }
      v += 2 * M; si += 6 * (M - 1);
    }
    S.changed ||= other; F.changed ||= other;
  });
  /** The cut faces of the charge as they are after a web, for the map of the burn. */
  const cuts = (y: number, webs?: Webs): Cut[] => plans.flatMap((q) => (place(q, webs, y) ? [{ piece: q.i, x: [...q.x], r: [0, q.N - 1].map((i) => q.r.map((a) => a[q.ang.at[i]])) as [number[], number[]], R: [...q.R] }] : []));
  /** The radius of the port at the last station of the charge, at an angle of the skin, mm of a 200 mm case. An end burner is open behind its face. */
  const mouth = (share: number) => { const q = plans[plans.length - 1]; return q.solid ? q.R[q.M - 1] || c.od / 2 : q.r[q.M - 1][q.ang.at[Math.round(share * (q.N - 1))]]; };
  return { blocks, move, cuts, mouth, charge: c };
}
export type ChargeMesh = ReturnType<typeof chargeMesh>;

/**
 * The web that burns before the flame comes, over a grid on cut faces through the axis, mm of a 200 mm case: the same as webAt(), which takes the least over the ports of a piece and its burning ends. The way
 * to a port in its own plane hangs on the radius alone, so it is worked out once for each radius and the grid is quick. `nx` places from end to end and `nr` from the axis to R, one block for each angle.
 * In a gap it goes on as in the piece beside it, so that no false front stands there.
 */
export function webGrid(c: Charge, angles: number[], nx: number, nr: number, R: number): Float32Array {
  const out = new Float32Array(nx * nr * angles.length), t = c.taper ?? 0, plane = new Map<Port, Float64Array>(), of = (p: Port) => { let a = plane.get(p); if (!a) { const w = webTo(p); plane.set(p, (a = new Float64Array(nr * angles.length))); angles.forEach((th, e) => { for (let j = 0; j < nr; j++) { const r = (R * j) / (nr - 1); a![e * nr + j] = w(r * Math.cos(th), r * Math.sin(th)); } }); } return a; };
  const ports = c.pieces.map((p) => { const q: { port: Port; from: number; to: number }[] = []; for (const l of p.lengths) { if (!l.port) continue; const b = q[q.length - 1]; if (b && b.port === l.port) b.to = l.to; else q.push({ port: l.port, from: l.from, to: l.to }); } return q; });
  for (let i = 0; i < nx; i++) {
    let x = (c.length * i) / (nx - 1), best = 0, off = Infinity; c.pieces.forEach((p, j) => { const g = Math.max(p.from - x, x - p.to, 0); if (g < off) { off = g; best = j; } }); const p = c.pieces[best]; x = Math.min(p.to, Math.max(p.from, x)); const end = Math.min(p.fore ? x - p.from : Infinity, p.aft ? p.to - x : Infinity);
    const near = ports[best].map((l) => ({ a: of(l.port), g: Math.max(l.from - x, x - l.to, 0), cut: (t * Math.min(l.to, Math.max(l.from, x))) / c.length })); for (let j = 0; j < nr * angles.length; j++) { let w = end; for (const l of near) { const u = Math.max(0, l.a[j] - l.cut), v = l.g ? Math.hypot(u, l.g) : u; if (v < w) w = v; } out[Math.floor(j / nr) * nr * nx + (j % nr) * nx + i] = w; }
  } return out;
}
