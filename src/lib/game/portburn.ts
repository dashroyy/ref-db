// The burn, length by length of the port. The gas speeds up from the front to the nozzle, so the pressure falls on the way
// and the charge near the nozzle burns faster (erosive burning). Each length of the port keeps the web that it has burned.
// The flow is the march of erosive.ts, the same as on /motor/erosive-burning/; the burning area and the port come from the
// burn-back, so segments, burning ends and cracks stay exact in total. Units: mm, MPa, s, kg/m³, m/s.
// Quasi-steady: no filling of the chamber and no igniter. A star or a slotted port counts with one mean hydraulic diameter.
// Combustion that is not finished lowers c* for all of the gas: in the balance of the throat, and as the slower gas along the port. Both with the same
// value, because in one dimension the drop of pressure along the port hangs on port area ÷ throat area alone, however hot the gas is (constantPort).
import { equilibriumPressure } from '../ballistics.ts';
import { MUKUNDA_PAUL, marchPort, portSpeed, type PortMarch } from '../erosive.ts';
import type { BurnBack, BurnStep } from '../grain.ts';
import { chamberFor, throatPressureRatio } from '../nozzle.ts';

/**
 * One instant: web burned at the front and at the aft end, stagnation pressure at the nozzle, pressure at the front, burn rate at the aft end ÷ that of
 * still gas, throat diameter. `mdot`: the gas that the charge makes and the throat passes, kg/s. `free`: free volume of the chamber, mm³. `cEff`: c* ÷ that of the table.
 */
export interface Moment { t: number; y: number; yAft: number; p: number; pHead: number; eta: number; throat: number; mdot: number; free: number; cEff: number }
/** Γ², the constant of the choked flow: c* = √(R·T) ÷ Γ. 0.4206 at γ = 1.2. */
export const choking = (g: number) => g * (2 / (g + 1)) ** ((g + 1) / (g - 1));
/** How long the gas stays in the chamber, s: gas held ÷ flow = V ÷ (Γ²·c*·At), whatever the pressure. V in mm³, At in mm², c* in m/s. NASA SP-8039 (NTRS 19720011135), eq. 39, p. 41. */
export const stayTime = (V: number, At: number, cStar: number, gamma: number) => V / 1000 / (choking(gamma) * cStar * At);
export interface PortBurn {
  bb: BurnBack; area: (s: BurnStep) => number; // burning area of the whole charge at a step of the burn-back, mm²
  rhoP: number; a: number; n: number; cStar: number; gamma: number;
  erosion: number; // scale of the erosive law: 0 is off, 1 the published constant
  throatD: number; wear: (p: number, D: number) => number; // radial wear of the throat, mm/s, at a pressure and a throat diameter
  floor: number; // outside pressure: the charge never burns slower than there
  held?: boolean; // the chamber does not fall below the outside pressure either: where the throat no longer chokes, a subsonic jet carries the gas out
  space?: number; cEff?: (stay: number) => number; // free volume at ignition, mm³; delivered c* ÷ that of the table, from the time that the gas stays, s
  lengths?: number; steps?: number; // of the port, and over the web
}
/** Viscosity of the gas in the erosive law, Pa·s: the illustrative value of /motor/erosive-burning/. heat.ts estimates about 7.5e-5 from the flame temperature, which would change the flux in the law by under 2%. */
export const MU = 8.5e-5;
const CLOSE = 1e-5, NEAR = 1e-4; // of the pressure: where the throat sets it, and where the port chokes

/** Burn the charge. `see` gets each instant in turn, the last one with no pressure; it returns true to stop there (a burst). */
export function burnPort(q: PortBurn, see: (m: Moment) => boolean) {
  // tables over the web: burning area B, its integral C, port area, hydraulic diameter. They stop at the first step with no charge left
  const N = q.lengths ?? 12, STEPS = q.steps ?? 80, S = q.bb.steps, gone = S.findIndex((s, i) => i > 0 && !(q.area(s) > 0)), m = gone < 0 ? S.length - 1 : gone, Y = new Float64Array(m + 1), B = new Float64Array(m + 1), C = new Float64Array(m + 1), P = new Float64Array(m + 1), H = new Float64Array(m + 1);
  for (let i = 0; i <= m; i++) { const s = S[i], eq = 2 * Math.sqrt((P[i] = Math.max(s.portArea, i ? P[i - 1] : 1e-3)) / Math.PI); Y[i] = s.y; B[i] = i < m ? q.area(s) : 0; H[i] = s.perimeter > 0 ? Math.min(eq, (4 * P[i]) / s.perimeter) : eq; }
  if (!(B[0] > 0)) B[0] = B[1]; for (let i = 1; i <= m; i++) C[i] = C[i - 1] + ((B[i] + B[i - 1]) / 2) * (Y[i] - Y[i - 1]);
  const out = Y[m], y = new Float64Array(N), ahead = new Float64Array(N), edge = new Float64Array(N + 1), at = new Int32Array(2 * N + 1), r1 = new Float64Array(N), r2 = new Float64Array(N), eta = new Float64Array(N);
  const port = { N, A: new Float64Array(N), S: new Float64Array(N), dh: new Float64Array(N), rhoP: q.rhoP, a: q.a, n: q.n, gamma: q.gamma, cg: portSpeed(q.cStar, q.gamma), mu: MU, law: q.erosion > 0 ? { ...MUKUNDA_PAUL, K1: MUKUNDA_PAUL.K1 * q.erosion } : null, floor: q.floor } satisfies PortMarch;
  /** The place of a web in the tables. Each reader keeps its last place, because the webs move slowly. */
  const seek = (k: number, w: number) => { let i = at[k]; while (i < m - 1 && Y[i + 1] <= w) i++; while (i > 0 && Y[i] > w) i--; at[k] = i; return i; };
  const sum = (k: number, w: number) => { if (w >= out) return C[m]; const i = seek(k, w), f = (w - Y[i]) / (Y[i + 1] - Y[i]); return C[i] + (B[i] + (f * (B[i + 1] - B[i])) / 2) * (w - Y[i]); };
  /** The port with the webs w. Inside a length the web runs straight between the neighbours, so a length that burns out goes little by little. Returns the burning area, and leaves the volume of the charge that has burned in `burned`. */
  let burned = 0; const look = (w: Float64Array) => {
    edge[0] = Math.max(0, 1.5 * w[0] - 0.5 * w[1]); edge[N] = Math.max(0, 1.5 * w[N - 1] - 0.5 * w[N - 2]); for (let j = 1; j < N; j++) edge[j] = (w[j - 1] + w[j]) / 2;
    let all = 0, was = sum(0, edge[0]); burned = 0; for (let j = 0; j < N; j++) {
      const next = sum(j + 1, edge[j + 1]), wide = edge[j + 1] - edge[j], v = w[j], i = seek(N + 1 + j, v), f = Math.min(1, (v - Y[i]) / (Y[i + 1] - Y[i]));
      port.S[j] = (Math.abs(wide) > 1e-4 * out ? Math.max(0, (next - was) / wide) : v >= out ? 0 : B[i] + f * (B[i + 1] - B[i])) / N; port.A[j] = P[i] + f * (P[i + 1] - P[i]); port.dh[j] = H[i] + f * (H[i + 1] - H[i]); all += port.S[j]; was = next; burned += (C[i] + (B[i] + (f * (B[i + 1] - B[i])) / 2) * f * (Y[i + 1] - Y[i])) / N;
    }
    return all;
  };
  /**
   * The pressure at the front at which the throat passes the gas that the charge makes. If the port chokes before that, it is
   * the lowest pressure that gets the gas through the port. The gas made ÷ the gas passed falls as a power of the pressure,
   * so a step on logarithms nearly lands on it: two marches are usual. `behind`: the pressure at the nozzle that gets a flow through the throat.
   */
  const sonic = q.held ? q.floor / throatPressureRatio(q.gamma) : 0, behind = (mdot: number, At: number) => { const p = (mdot * cs) / At; return p >= sonic ? p : chamberFor(q.gamma, p, q.floor); };
  let cs = q.cStar, slope = 1 - q.n; const solve = (At: number, guess: number, rates: Float64Array) => {
    let x = Math.max(guess, sonic && q.floor), low = 0, high = Infinity, r = marchPort(x, port, rates, eta); for (let i = 0, up = 0.005; i < 80 && !r; i++) { low = x; x *= 1 + (up = Math.min(0.5, 2 * up)); r = marchPort(x, port, rates, eta); } if (!r) return null;
    for (let i = 0; i < 40; i++) {
      const e = Math.log(behind(r.mdot, At) / r.p0); if (Math.abs(e) < CLOSE) break; if (e < 0) high = x; else low = x; if (high / low < 1 + NEAR) break;
      let to = x * Math.exp(Math.max(-3, Math.min(3, e / slope))); if (to <= low || to >= high) to = low > 0 && high < Infinity ? Math.sqrt(low * high) : e < 0 ? x / 1.5 : x * 1.5;
      let next = marchPort(to, port, rates, eta); while (!next && high / to > 1 + NEAR) { low = to; to = Math.sqrt(low * high); next = marchPort(to, port, rates, eta); } // choked: back towards the pressure that worked
      if (!next) { marchPort(x, port, rates, eta); break; }
      const f = Math.log(behind(next.mdot, At) / next.p0); if (Math.abs(to / x - 1) > 1e-4) slope = Math.max(0.15 * (1 - q.n), Math.min(1.5, (e - f) / Math.log(to / x))); x = to; r = next;
    }
    return { x, mdot: r.mdot };
  };
  const throat = (D: number) => (Math.PI * D * D) / 4, marks = [q.bb.web, Y[m - 1], out]; let t = 0, D = q.throatD, all = look(y), x = equilibriumPressure({ rhoP: q.rhoP, a: q.a, n: q.n, cStar: q.cStar, kn: all / throat(D) });
  for (let s = 0; s < 12 * STEPS && all > 0; s++) {
    const free = (q.space ?? 0) + burned, cEff = q.cEff ? q.cEff(stayTime(free, throat(D), q.cStar, q.gamma)) : 1; cs = q.cStar * cEff; port.cg = portSpeed(cs, q.gamma);
    const now = solve(throat(D), x, r1); if (!now) break; x = now.x; const p = behind(now.mdot, throat(D)); // what the throat passes sets the pressure at the nozzle, also when the port chokes
    let aft = N - 1; while (aft && !(port.S[aft] > 0)) aft--; if (see({ t, y: Math.min(out, y[0]), yAft: Math.min(out, y[N - 1]), p, pHead: Math.max(p, x), eta: eta[aft], throat: D, mdot: now.mdot, free, cEff })) return;
    // the fastest length moves one step, or an edge of a length comes to the case, to the end of its charge or to the last full step before that
    let top = 0; for (let j = 0; j < N; j++) top = Math.max(top, r1[j]); const step = out / STEPS / top; let dt = step;
    for (let j = 0; j <= N; j++) for (const end of marks) { const left = end - edge[j]; if (left > 1e-9 * out) dt = Math.min(dt, Math.max(left / r1[Math.min(j, N - 1)], 0.1 * step)); }
    const w = q.wear(p, D); for (let j = 0; j < N; j++) ahead[j] = y[j] + r1[j] * dt;
    const D2 = D + 2 * w * dt, had = all, some = look(ahead), then = some > 0 ? solve(throat(D2), x * (some / had) ** (1 / slope), r2) : null; // Heun: the mean of the rates now and after the step
    for (let j = 0; j < N; j++) y[j] += ((r1[j] + (then ? r2[j] : r1[j])) / 2) * dt; D += (w + (then ? q.wear(behind(then.mdot, throat(D2)), D2) : w)) * dt; t += dt; all = look(y); if (all > 0) x *= (all / had) ** (1 / slope);
  }
  see({ t, y: out, yAft: out, p: 0, pHead: 0, eta: 1, throat: D, mdot: 0, free: (q.space ?? 0) + C[m], cEff: cs / q.cStar });
}
