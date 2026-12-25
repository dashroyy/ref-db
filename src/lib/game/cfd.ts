// A small flow solver for the nozzle and the first part of the exhaust jet. It solves the axisymmetric Euler equations for
// one ideal gas and a tracer (the share of exhaust in the mixture) with a finite-volume method: second order in space with
// limited gradients, HLLC fluxes, two-stage time steps. Each cell takes its own largest time step, so the way to
// the result is not a real start-up: only the settled flow means something. The burn changes over seconds and the
// flow settles in milliseconds, so the firing is a row of settled flows.
// A supersonic flow does not feel what is downstream, so the solver first settles the nozzle, then marches down the jet
// a few columns at a time. The slow air beside the jet does feel it, so the end of the columns is held at the outside pressure.
// Mixing: an eddy viscosity that grows along the jet, set so that a Mach 3 jet keeps its core for about 6 diameters.
// Left out: boundary layers and separation in the nozzle, burning of the exhaust in the air, drag of the particles.
//
// Units inside: length ÷ exit radius, pressure ÷ chamber pressure, density ÷ chamber density, velocity ÷ √(p/ρ) of the
// chamber. The flow in the nozzle is then the same at any chamber pressure, and only the outside pressure changes.

import { bellOf } from './nozzlepath.ts';
import { wallOf, wayIn, type Profile } from './profile.ts';

export interface FlowCase {
  gamma: number;
  rt: number; re: number; // throat and exit radius, same unit
  x: number; // throat to exit
  coneDeg: number;
  bell?: number; // a contoured cone in place of the straight one: its length against a cone of 15 degrees. The wall is then that of bellOf in nozzlepath.ts
  hand?: Profile; // a wall that the player has drawn, with its way in: that of profile.ts
  blend: number; // throat to the start of the straight cone, about
  pa: number; // outside pressure ÷ chamber pressure
  rhoA: number; // outside density ÷ chamber density
}
export interface FlowNumbers {
  steps: number; residual: number; // change of density per step, r.m.s., against the first steps
  mass: number; // mass flow ÷ that of a one-dimensional throat
  cf: number; // thrust coefficient
  exitMach: number; exitP: number; // mean over the exit plane; pressure ÷ outside pressure
  cell: number; peaks: number[]; // mean spacing of the first shocks on the axis, and where they are, ÷ exit diameter
  machMax: number; core: number; // core: where the axis falls below Mach 1 or the exhaust below 95%, ÷ exit diameter
}

const N1 = 64, N2 = 184, M1 = 24, M2 = 28, NI = N1 + N2, NJ = M1 + M2;
export const LENGTH = 40, HEIGHT = 7; // of the jet region, exit radii
export const SIZE = { N1, N2, M1, M2, NI, NJ };
/** Eddy viscosity ÷ (exit velocity · exit radius): at the exit, and its growth per exit radius along the jet. */
export const MIXING = { at: 0.0035, grow: 0.0005 };
export const MARCH = { wide: 12, move: 3, each: 100 }; // columns in the window, columns per move, steps per move
const id = (i: number, j: number) => i * NJ + j;

/** The wall of the nozzle for the solver: arcs round the throat, and a straight cone or a contoured one. x = 0 at the exit, in exit radii. */
export function contour(c: FlowCase) {
  if (c.hand) { const s = 1 / c.re, rt = c.rt * s, xt = -c.x * s, top = Math.min(2.3 * rt, rt + 1.2), front = wayIn(c.hand, rt), back = wallOf(c.hand, rt, 1, c.x * s); return { wall: (x: number) => (x >= xt ? back.wall(x - xt) : Math.min(top, front.wall(x - xt))), xt, x0: xt + front.at(top) - 0.6 * rt }; }
  const s = 1 / c.re, rt = c.rt * s, xt = -c.x * s, th = (c.coneDeg * Math.PI) / 180, up = 2 * rt, a = (42 * Math.PI) / 180, top = Math.min(2.3 * rt, rt + 1.2);
  const rd = Math.min((c.blend * s) / Math.sin(th), Math.max(0.5 * rt, 1.4 * rt)), x1 = xt + rd * Math.sin(th), r1 = rt + rd * (1 - Math.cos(th));
  const xa = xt - up * Math.sin(a), ra = rt + up * (1 - Math.cos(a)), x0 = xa - Math.max(0, top - ra) / Math.tan(a) - 0.6 * rt;
  const bell = c.bell ? bellOf(rt, 1, c.x * s, c.bell) : null, wall = (x: number) => (bell && x >= xt ? bell.wall(x - xt) : x >= x1 ? r1 + ((1 - r1) * (x - x1)) / (0 - x1) : x >= xt ? rt + rd - Math.sqrt(rd * rd - (x - xt) ** 2) : x >= xa ? rt + up - Math.sqrt(up * up - (x - xt) ** 2) : Math.min(Math.max(ra, top), ra + (xa - x) * Math.tan(a)));
  return { wall, xt, x0 };
}

/** Limited value at the face between b and c, from the side of b (van Albada). */
export const lim = (a: number, b: number, c: number) => { const d = c - b, e = b - a, s = d * e; return s > 0 ? b + (0.5 * s * (d + e)) / (d * d + e * e) : b; };
export let f0 = 0, f1 = 0, f2 = 0, f3 = 0, f4 = 0; // the flux through the last face

/** HLLC flux through a face with the unit normal (nx, nr), from the state l to the state q. */
export function hllc(g: number, nx: number, nr: number, rl: number, ul: number, vl: number, pl: number, yl: number, rr: number, ur: number, vr: number, pr: number, yr: number) {
  const ql = ul * nx + vl * nr, qr = ur * nx + vr * nr, al = Math.sqrt((g * pl) / rl), ar = Math.sqrt((g * pr) / rr), sl = Math.min(ql - al, qr - ar), sr = Math.max(ql + al, qr + ar);
  const sm = (pr - pl + rl * ql * (sl - ql) - rr * qr * (sr - qr)) / (rl * (sl - ql) - rr * (sr - qr)), left = sm >= 0;
  const r = left ? rl : rr, u = left ? ul : ur, v = left ? vl : vr, p = left ? pl : pr, y = left ? yl : yr, q = left ? ql : qr, s = left ? sl : sr, E = p / (g - 1) + 0.5 * r * (u * u + v * v);
  if (left ? sl >= 0 : sr <= 0) { const m = r * q; f0 = m; f1 = m * u + p * nx; f2 = m * v + p * nr; f3 = (E + p) * q; f4 = m * y; return; }
  const m = ((r * (s - q)) / (s - sm)) * sm, ps = p + r * (s - q) * (sm - q), d = sm - q; // between the sound wave and the contact
  f0 = m; f1 = m * (u + d * nx) + ps * nx; f2 = m * (v + d * nr) + ps * nr; f3 = (((s - q) * E - p * q + ps * sm) / (s - sm) + ps) * sm; f4 = m * y;
}

export class FlowSolver {
  readonly X = new Float64Array(NI + 1);
  readonly R = new Float64Array((NI + 1) * (NJ + 1)); // node radii; the lines i are straight and vertical
  /** density, velocity along the axis, radial velocity, pressure, exhaust share: in the cells */
  readonly W = [0, 1, 2, 3, 4].map(() => new Float64Array(NI * NJ));
  steps = 0; residual = 1;
  private U = [0, 1, 2, 3, 4].map(() => new Float64Array(NI * NJ)); private U0 = [0, 1, 2, 3, 4].map(() => new Float64Array(NI * NJ)); private D = [0, 1, 2, 3, 4].map(() => new Float64Array(NI * NJ));
  private vol = new Float64Array(NI * NJ); private area = new Float64Array(NI * NJ); private xc = new Float64Array(NI); private rc = new Float64Array(NI * NJ); private dt = new Float64Array(NI * NJ);
  readonly c: FlowCase; private g: number; private ue: number;

  constructor(c: FlowCase) {
    this.c = { ...c }; this.g = c.gamma; const { wall, xt, x0 } = contour(c), X = this.X, R = this.R, at = (i: number, j: number) => i * (NJ + 1) + j;
    // along the axis: fine at the throat and the exit, wider far down the jet
    const share = Math.min(0.55, Math.max(0.3, (xt - x0) / -x0)), a = Math.round(N1 * share);
    for (let i = 0; i <= a; i++) { const q = i / a; X[i] = x0 + (xt - x0) * (1.35 * q - 0.35 * q * q); }
    for (let i = a; i <= N1; i++) { const q = (i - a) / (N1 - a); X[i] = xt + (0 - xt) * (0.8 * q + 0.2 * q * q); }
    const g1 = 1.0075; let w = (LENGTH * (g1 - 1)) / (g1 ** N2 - 1); for (let i = N1 + 1; i <= NI; i++) { X[i] = X[i - 1] + w; w *= g1; } X[NI] = LENGTH;
    // across: even in the jet, wider and wider outside it
    const out = new Float64Array(M2 + 1), h0 = 1 / M1; let lo = 1.001, hi = 1.6; for (let i = 0; i < 60; i++) { const k = (lo + hi) / 2; if ((h0 * (k ** M2 - 1)) / (k - 1) > HEIGHT - 1) hi = k; else lo = k; } for (let j = 1; j <= M2; j++) out[j] = out[j - 1] + h0 * lo ** (j - 1);
    for (let i = 0; i <= NI; i++) { const r = i < N1 ? wall(X[i]) : 1; for (let j = 0; j <= NJ; j++) R[at(i, j)] = j <= M1 ? (r * j) / M1 : 1 + out[j - M1]; }
    for (let i = 0; i < NI; i++) { this.xc[i] = (X[i] + X[i + 1]) / 2; for (let j = 0; j < NJ; j++) { const n = id(i, j), dx = X[i + 1] - X[i], a0 = R[at(i, j)], b0 = R[at(i, j + 1)], a1 = R[at(i + 1, j)], b1 = R[at(i + 1, j + 1)]; this.area[n] = (dx * (b0 - a0 + b1 - a1)) / 2; this.vol[n] = (dx * (b0 * b0 + b0 * b1 + b1 * b1 - a0 * a0 - a0 * a1 - a1 * a1)) / 6; this.rc[n] = (a0 + b0 + a1 + b1) / 4; } }
    // start: the one-dimensional flow in the nozzle, still air outside
    const g = this.g, W = this.W; let M = 1;
    for (let i = 0; i < NI; i++) { if (i < N1) M = mach(Math.max(1, (wall(this.xc[i]) / wall(xt)) ** 2), g, this.xc[i] > xt); for (let j = 0; j < NJ; j++) { const n = id(i, j); if (i >= N1 || j >= M1) { W[0][n] = c.rhoA; W[3][n] = c.pa; continue; }
      const T = 1 / (1 + ((g - 1) / 2) * M * M), u = M * Math.sqrt(g * T), rho = T ** (1 / (g - 1)), tilt = Math.atan(((wall(X[i + 1]) - wall(X[i])) / (X[i + 1] - X[i])) * (this.rc[n] / wall(this.xc[i]))); W[0][n] = rho; W[1][n] = u * Math.cos(tilt); W[2][n] = u * Math.sin(tilt); W[3][n] = rho * T; W[4][n] = 1; } }
    this.ue = M * Math.sqrt(g / (1 + ((g - 1) / 2) * M * M)); this.conserve(0, NI);
  }
  private conserve(a: number, b: number) { const [r, u, v, p, y] = this.W, U = this.U, k = 1 / (this.g - 1); for (let n = a * NJ; n < b * NJ; n++) { U[0][n] = r[n]; U[1][n] = r[n] * u[n]; U[2][n] = r[n] * v[n]; U[3][n] = p[n] * k + 0.5 * r[n] * (u[n] * u[n] + v[n] * v[n]); U[4][n] = r[n] * y[n]; } }
  /** A new outside pressure and density, as ratios to the chamber. The flow then settles again from where it is. */
  outside(pa: number, rhoA: number) { this.c.pa = pa; this.c.rhoA = rhoA; }

  /** The sum of the fluxes into the cells of the columns a to b − 1. */
  private fluxes(a: number, b: number) {
    const { X, R, g, area, rc, xc } = this, { pa, rhoA } = this.c, [r, u, v, p, y] = this.W, [d0, d1, d2, d3, d4] = this.D, gg = g / (g - 1), S = NJ + 1, drawn = 0.1 * Math.sqrt((g * pa) / rhoA);
    for (let n = a * NJ; n < b * NJ; n++) { d0[n] = d1[n] = d3[n] = d4[n] = 0; d2[n] = p[n] * area[n]; } // the pressure on the sides of the wedge
    // faces across the axis
    for (let i = a; i <= b; i++) for (let j = 0, top = i < N1 ? M1 : NJ; j < top; j++) {
      const lo = R[i * S + j], hi = R[i * S + j + 1], s = (hi * hi - lo * lo) / 2, n = i * NJ + j, m = n - NJ, solid = i === N1 && j >= M1;
      if (i === 0) { const q = Math.min(0.9995, p[n]), T = q ** ((g - 1) / g); hllc(g, 1, 0, q / T, Math.sqrt((2 * g * (1 - T)) / (g - 1)), 0, q, 1, r[n], u[n], v[n], p[n], y[n]); }
      else if (solid) hllc(g, 1, 0, rhoA, Math.max(0, Math.min(u[n], drawn)), 0, pa, 0, r[n], u[n], v[n], p[n], y[n]); // air is drawn in beside the nozzle
      else if (i === NI || i === b) { const slow = u[m] < Math.sqrt((g * p[m]) / r[m]); hllc(g, 1, 0, r[m], u[m], v[m], p[m], y[m], r[m], Math.max(0, u[m]), v[m], slow ? pa : p[m], y[m]); }
      else {
        const k = i === 1 || (i === N1 + 1 && j >= M1) ? m : m - NJ, o = i === NI - 1 ? n : n + NJ;
        hllc(g, 1, 0, lim(r[k], r[m], r[n]), lim(u[k], u[m], u[n]), lim(v[k], v[m], v[n]), lim(p[k], p[m], p[n]), lim(y[k], y[m], y[n]), lim(r[o], r[n], r[m]), lim(u[o], u[n], u[m]), lim(v[o], v[n], v[m]), lim(p[o], p[n], p[m]), lim(y[o], y[n], y[m]));
      }
      if (i > a && !solid) { d0[m] -= s * f0; d1[m] -= s * f1; d2[m] -= s * f2; d3[m] -= s * f3; d4[m] -= s * f4; }
      if (i < b) { d0[n] += s * f0; d1[n] += s * f1; d2[n] += s * f2; d3[n] += s * f3; d4[n] += s * f4; }
    }
    // faces along the axis, and the walls
    for (let i = a; i < b; i++) { const jet = i >= N1, top = jet ? NJ : M1, dx = X[i + 1] - X[i], nu = jet ? (MIXING.at + MIXING.grow * xc[i]) * this.ue : 0;
      for (let j = 1; j <= top; j++) {
        const lo = R[i * S + j], hi = R[(i + 1) * S + j], dr = hi - lo, len = Math.sqrt(dx * dx + dr * dr), nx = -dr / len, nr = dx / len, s = (len * (lo + hi)) / 2, n = i * NJ + j, m = n - 1;
        if (j === top) {
          if (!jet) { const q = Math.max(0.2 * p[m], 1.5 * p[m] - 0.5 * p[m - 1]); d1[m] -= s * q * nx; d2[m] -= s * q * nr; continue; }
          hllc(g, nx, nr, r[m], u[m], v[m], p[m], y[m], rhoA, 0, v[m], pa, 0);
        } else {
          const k = j > 1 ? m - 1 : m, o = j < top - 1 ? n + 1 : n;
          hllc(g, nx, nr, lim(r[k], r[m], r[n]), lim(u[k], u[m], u[n]), lim(v[k], v[m], v[n]), lim(p[k], p[m], p[n]), lim(y[k], y[m], y[n]), lim(r[o], r[n], r[m]), lim(u[o], u[n], u[m]), lim(v[o], v[n], v[m]), lim(p[o], p[n], p[m]), lim(y[o], y[n], y[m]));
          if (jet) { const mu = (nu * (r[m] + r[n])) / 2 / (rc[n] - rc[m]); f1 -= mu * (u[n] - u[m]); f2 -= mu * (v[n] - v[m]); f4 -= mu * (y[n] - y[m]); f3 -= mu * (gg * (p[n] / r[n] - p[m] / r[m]) + 0.5 * (u[n] * u[n] + v[n] * v[n] - u[m] * u[m] - v[m] * v[m])); } // eddy mixing
        }
        d0[m] -= s * f0; d1[m] -= s * f1; d2[m] -= s * f2; d3[m] -= s * f3; d4[m] -= s * f4;
        if (j < top) { d0[n] += s * f0; d1[n] += s * f1; d2[n] += s * f2; d3[n] += s * f3; d4[n] += s * f4; }
      }
    }
  }
  private primitive(a: number, b: number) {
    const [u0, u1, u2, u3, u4] = this.U, [r, u, v, p, y] = this.W, k = this.g - 1, low = 1e-3 * this.c.pa;
    for (let i = a; i < b; i++) for (let j = 0, top = i < N1 ? M1 : NJ; j < top; j++) {
      const n = i * NJ + j; if (!(u0[n] > 1e-6)) u0[n] = 1e-6; const q = u0[n], A = u1[n] / q, B = u2[n] / q, e = 0.5 * q * (A * A + B * B); let P = k * (u3[n] - e); if (!(P > low)) { P = low; u3[n] = low / k + e; }
      r[n] = q; u[n] = A; v[n] = B; p[n] = P; y[n] = Math.min(1, Math.max(0, u4[n] / q));
    }
  }
  /** One step of the columns a to b − 1. Returns the r.m.s. change of density. */
  step(a = 0, b = NI, cfl = 0.6) {
    const { X, U, U0, D, dt, vol, g, area, xc } = this, [r, u, v, p] = this.W, n0 = a * NJ, n1 = b * NJ;
    for (let i = a; i < b; i++) { const dx = X[i + 1] - X[i], jet = i >= N1, nu = jet ? (MIXING.at + MIXING.grow * xc[i]) * this.ue : 0; for (let j = 0, top = jet ? NJ : M1; j < top; j++) {
      const n = i * NJ + j, c = Math.sqrt((g * p[n]) / r[n]), h = area[n] / dx, side = Math.max(j ? r[n - 1] : 0, j < top - 1 ? r[n + 1] : 0) / r[n];
      dt[n] = cfl / ((Math.abs(u[n]) + c) / dx + (Math.abs(v[n]) + c) / h + (2 * g * nu * (1 + side)) / (h * h));
    } }
    for (let k = 0; k < 5; k++) U0[k].set(U[k].subarray(n0, n1), n0);
    this.fluxes(a, b); for (let k = 0; k < 5; k++) { const q = U[k], d = D[k]; for (let n = n0; n < n1; n++) if (dt[n]) q[n] += (dt[n] * d[n]) / vol[n]; } this.primitive(a, b);
    this.fluxes(a, b); let sum = 0, count = 0; for (let k = 0; k < 5; k++) { const q = U[k], q0 = U0[k], d = D[k]; for (let n = n0; n < n1; n++) if (dt[n]) { q[n] = 0.5 * (q0[n] + q[n] + (dt[n] * d[n]) / vol[n]); if (!k) { const e = q[n] / q0[n] - 1; sum += e * e; count++; } } } this.primitive(a, b);
    this.steps++; return (this.residual = Math.sqrt(sum / count));
  }
  /** The whole solution, in small pieces: call it until it returns true. `done` goes from 0 to 1. */
  private at = 0; private left = 0; done = 0;
  work(): boolean {
    const { wide, move, each } = MARCH;
    if (this.at < N1) { for (let k = 0; k < 50; k++) this.step(0, N1); this.left += 50; this.done = (0.15 * this.left) / 500; if (this.left >= 500) { this.at = N1; this.grow(N1, N1 + wide); } return false; }
    if (this.at >= NI) return true;
    const b = Math.min(NI, this.at + wide); for (let k = 0; k < each * (this.at === N1 ? 8 : 1); k++) this.step(this.at, b);
    this.at += move; if (b === NI) this.at = NI; else this.grow(b, Math.min(NI, b + move)); this.done = Math.min(1, 0.15 + (0.85 * (b - N1)) / N2); return this.at >= NI;
  }
  /** The same nozzle at another chamber pressure: the flow inside it is kept, and the jet is marched again. */
  again(pa: number, rhoA: number) {
    this.outside(pa, rhoA); if (this.at < N1) return; const [r, u, v, p, y] = this.W; this.at = N1; this.done = 0.15;
    for (let j = M1; j < NJ; j++) { const n = id(N1, j); r[n] = rhoA; u[n] = v[n] = y[n] = 0; p[n] = pa; } this.grow(N1, N1 + MARCH.wide);
  }
  /** Fill the columns a to b − 1 with a copy of the column before them. */
  private grow(a: number, b: number) { for (let i = a; i < b; i++) for (const w of this.W) for (let j = 0; j < NJ; j++) if (i > N1 || j < M1) w[id(i, j)] = w[id(i - 1, j)]; this.conserve(a, b); }

  /** Mach number in a cell. */
  mach(n: number) { const W = this.W; return Math.sqrt((W[1][n] ** 2 + W[2][n] ** 2) / ((this.g * W[3][n]) / W[0][n])); }
  get centres() { return { x: this.xc, r: this.rc }; }
  numbers(): FlowNumbers {
    const { W, g, c, xc } = this, i = N1 - 1; let m = 0, F = 0, A = 0, M = 0, P = 0, top = 0;
    for (let j = 0; j < M1; j++) { const n = id(i, j), a = (((j + 1) / M1) ** 2 - (j / M1) ** 2) * Math.PI; m += W[0][n] * W[1][n] * a; F += (W[0][n] * W[1][n] ** 2 + W[3][n] - c.pa) * a; M += this.mach(n) * a; P += W[3][n] * a; A += a; }
    for (let n = 0; n < NI * NJ; n++) if (n % NJ < M1 || n >= N1 * NJ) top = Math.max(top, this.mach(n));
    const At = Math.PI * (c.rt / c.re) ** 2, choke = At * Math.sqrt(g) * (2 / (g + 1)) ** ((g + 1) / (2 * (g - 1)));
    // where the shocks meet on the axis: the peaks of pressure
    const p = (q: number) => W[3][id(q, 0)], peaks: number[] = []; let low = Infinity, core = NaN;
    for (let q = N1 + 1; q < NI - 2; q++) { low = Math.min(low, p(q)); if (p(q) > p(q - 1) && p(q) >= p(q + 1) && p(q) > 1.12 * low) { peaks.push(xc[q] / 2); low = Infinity; } if (Number.isNaN(core) && (W[4][id(q, 0)] < 0.95 || (this.mach(id(q, 0)) < 1 && xc[q] > 12))) core = xc[q] / 2; }
    return { steps: this.steps, residual: this.residual, mass: m / choke, cf: F / At, exitMach: M / A, exitP: P / A / c.pa, cell: peaks.length > 1 ? (peaks[Math.min(3, peaks.length - 1)] - peaks[0]) / Math.min(3, peaks.length - 1) : NaN, peaks, machMax: top, core: Number.isNaN(core) ? LENGTH / 2 : core };
  }
}

/** Mach number at an area ratio. */
function mach(eps: number, g: number, fast: boolean) {
  const f = (M: number) => (1 / M) * ((2 / (g + 1)) * (1 + ((g - 1) / 2) * M * M)) ** ((g + 1) / (2 * (g - 1))); let lo = fast ? 1 : 1e-4, hi = fast ? 30 : 1;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (fast === f(m) < eps) lo = m; else hi = m; } return (lo + hi) / 2;
}
