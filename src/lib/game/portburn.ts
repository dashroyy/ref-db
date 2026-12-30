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
export interface Moment { t: number; y: number; yAft: number; p: number; pHead: number; eta: number; throat: number; mdot: number; free: number; cEff: number; webs?: Float64Array }
/** Γ², the constant of the choked flow: c* = √(R·T) ÷ Γ. 0.4206 at γ = 1.2. */
export const choking = (g: number) => g * (2 / (g + 1)) ** ((g + 1) / (g - 1));
/** How long the gas stays in the chamber, s: gas held ÷ flow = V ÷ (Γ²·c*·At), whatever the pressure. V in mm³, At in mm², c* in m/s. NASA SP-8039 (NTRS 19720011135), eq. 39, p. 41. */
export const stayTime = (V: number, At: number, cStar: number, gamma: number) => V / 1000 / (choking(gamma) * cStar * At);
export interface PortBurn {
  bb: BurnBack; area: (s: BurnStep, cell: number) => number; // burning area at a step of the burn-back, mm²: of the whole charge, or of one of its `cells`
  rhoP: number; a: number; n: number; cStar: number; gamma: number;
  erosion: number; // scale of the erosive law: 0 is off, 1 the published constant
  throatD: number; wear: (p: number, D: number, t: number) => number; // radial wear of the throat, mm/s, at a pressure at the nozzle, a throat diameter and a time: asked at the start of a step and again at its end. The times never go back, so it may keep what the wall has been through
  floor: number; // outside pressure: the charge never burns slower than there
  held?: boolean; // the chamber does not fall below the outside pressure either: where the throat no longer chokes, a subsonic jet carries the gas out
  pipe?: (D: number) => number; // share of the pressure lost between the charge and the throat
  space?: number; hurried?: number; cEff?: (stay: number) => number; // free volume at ignition, mm³; the part of it that the gas hurries through, which gives it no time to burn out; delivered c* ÷ that of the table, from the time that the gas stays, s
  faces?: number; // flat end faces that burn, of all segments together. A charge that changes along the way has them in its lengths
  lengths?: number; steps?: number; // of the port, and over the web
}
/** Viscosity of the gas in the erosive law, Pa·s: the illustrative value of /motor/erosive-burning/. heat.ts estimates about 7.5e-5 from the flame temperature, which would change the flux in the law by under 2%. */
export const MU = 8.5e-5;
const CLOSE = 1e-5, NEAR = 1e-4, DONE = 1e-5; // of the pressure: where the throat sets it, and where the port chokes. Of the web: so little that the charge has gone

/** Burn the charge. `see` gets each instant in turn, the last one with no pressure; it returns true to stop there (a burst). */
export function burnPort(q: PortBurn, see: (m: Moment) => boolean) {
  // Tables over the web: burning area B, its integral C, port area, hydraulic diameter. They stop at the first step with no charge left. One for the whole charge, or one for each length of a charge that changes along the way. `marks`: the webs at which the march stops (see below)
  const many = q.bb.cells, N = many?.length ?? q.lengths ?? 12, STEPS = q.steps ?? 80, T = (many ?? [q.bb]).map((bb, cell) => {
    const S = bb.steps, gone = S.findIndex((s, i) => i > 0 && !(q.area(s, cell) > 0) && !S.slice(i).some((v) => q.area(v, cell) > 0)), m = gone < 0 ? S.length - 1 : gone, Y = new Float64Array(m + 1), B = new Float64Array(m + 1), C = new Float64Array(m + 1), P = new Float64Array(m + 1), H = new Float64Array(m + 1);
    for (let i = 0; i <= m; i++) { const s = S[i], eq = 2 * Math.sqrt((P[i] = Math.max(s.portArea, i ? P[i - 1] : 1e-3)) / Math.PI); Y[i] = s.y; B[i] = i < m ? q.area(s, cell) : 0; H[i] = s.perimeter > 0 ? Math.min(eq, (4 * P[i]) / s.perimeter) : eq; }
    if (!many && !(B[0] > 0)) B[0] = B[1]; for (let i = 1; i <= m; i++) C[i] = C[i - 1] + ((B[i] + B[i - 1]) / 2) * (Y[i] - Y[i - 1]); return { m, Y, B, C, P, H, out: Y[m], marks: [bb.web, Y[m - 1], Y[m] * (1 - 3e-4), Y[m]] };
  });
  // The share of the burning area that the gas sweeps, over the same webs. No gas runs along a flat end face that burns, so it keeps the rate of still gas. The web of a length goes at the mean rate of its area, so the gas made stays the charge that has gone
  const swept = T.map(({ m }, cell) => { const bb = many ? many[cell] : q.bb, S = bb.steps, len = many ? many[cell].to - many[cell].from : 0; return Float64Array.from({ length: m + 1 }, (_, i) => { const s = S[Math.min(i, m - 1)]; return !(s.burnArea > 0) ? 1 : Math.min(1, Math.max(0, many ? (s.perimeter * len) / s.burnArea : 1 - ((q.faces ?? 0) * (bb.caseArea - s.portArea)) / s.burnArea)); }); });
  const out = Math.max(...T.map((t) => t.out)), y = new Float64Array(N), ahead = new Float64Array(N), at = new Int32Array(3 * N), r1 = new Float64Array(N), r2 = new Float64Array(N), eta = new Float64Array(N), tab = Array.from({ length: N }, (_, j) => T[many ? j : 0]);
  // the web runs straight between neighbours, but not over a step of the port: there each side goes on by itself. `el`, `er`: the webs at the two edges of a length; `share`: of the table
  const el = new Float64Array(N), er = new Float64Array(N), share = many ? 1 : 1 / N, first = Array.from({ length: N }, (_, j) => !j || (!!many && (many[j].from !== many[j - 1].to || many[j].length !== many[j - 1].length))), lead = first.map((_, j) => j === N - 1 || first[j + 1]);
  const rings = many ? many.flatMap((c, j) => (c.groove && j && j < N - 1 ? [j] : [])) : [];
  const port = { N, A: new Float64Array(N), S: new Float64Array(N), dh: new Float64Array(N), along: new Float64Array(N), rhoP: q.rhoP, a: q.a, n: q.n, gamma: q.gamma, cg: portSpeed(q.cStar, q.gamma), mu: MU, law: q.erosion > 0 ? { ...MUKUNDA_PAUL, K1: MUKUNDA_PAUL.K1 * q.erosion } : null, floor: q.floor } satisfies PortMarch;
  /** The place of a web in the table of a length. Each reader keeps its last place, because the webs move slowly. */
  const seek = (k: number, w: number, { m, Y }: (typeof T)[number]) => { let i = at[k]; while (i < m - 1 && Y[i + 1] <= w) i++; while (i > 0 && Y[i] > w) i--; at[k] = i; return i; };
  const sum = (k: number, w: number, t: (typeof T)[number]) => { const { m, Y, B, C } = t; if (w >= t.out) return C[m]; const i = seek(k, w, t), f = (w - Y[i]) / (Y[i + 1] - Y[i]); return C[i] + (B[i] + (f * (B[i + 1] - B[i])) / 2) * (w - Y[i]); };
  /** The port with the webs w. Inside a length the web runs straight between the neighbours, so a length that burns out goes little by little. Returns the burning area, and leaves the volume of the charge that has burned in `burned`. */
  let burned = 0; const look = (w: Float64Array) => {
    for (let j = 0; j < N; j++) { el[j] = !first[j] ? er[j - 1] : lead[j] ? w[j] : Math.max(0, 1.5 * w[j] - 0.5 * w[j + 1]); er[j] = !lead[j] ? (w[j] + w[j + 1]) / 2 : first[j] ? w[j] : Math.max(0, 1.5 * w[j] - 0.5 * w[j - 1]); }
    let all = 0, was = 0; burned = 0; for (let j = 0; j < N; j++) {
      const t = tab[j], { Y, B, C, P, H } = t; if (many || !j) was = sum(j, el[j], t); const next = sum(N + j, er[j], t), wide = er[j] - el[j], v = w[j], i = seek(2 * N + j, v, t), f = Math.min(1, (v - Y[i]) / (Y[i + 1] - Y[i]));
      port.S[j] = (Math.abs(wide) > 1e-4 * out ? Math.max(0, (next - was) / wide) : v >= t.out ? 0 : B[i] + f * (B[i + 1] - B[i])) * share; port.A[j] = P[i] + f * (P[i + 1] - P[i]); port.dh[j] = H[i] + f * (H[i + 1] - H[i]); all += port.S[j]; was = next; burned += (C[i] + (B[i] + (f * (B[i + 1] - B[i])) / 2) * f * (Y[i + 1] - Y[i])) * share;
    }
    for (let j = 0; j < N; j++) { const U = swept[many ? j : 0], { m, Y } = tab[j], i = Math.min(m - 1, at[2 * N + j]), f = Math.min(1, Math.max(0, (w[j] - Y[i]) / (Y[i + 1] - Y[i]))); port.along[j] = U[i] + f * (U[i + 1] - U[i]); }
    if (many) { // an end burner has no port: its gas leaves over the whole bore behind the face. And a jet runs straight over a groove that is shorter than three times its depth
      if (many[N - 1].portArea0 < 1) { port.A[N - 1] = many[N - 1].caseArea; port.dh[N - 1] = 2 * Math.sqrt(many[N - 1].caseArea / Math.PI); } for (let j = N - 2; j >= 0; j--) if (many[j].portArea0 < 1 && port.A[j] < port.A[j + 1]) { port.A[j] = port.A[j + 1]; port.dh[j] = port.dh[j + 1]; }
      for (const g of rings) { // the whole hollow round a groove: the lengths that are wider than the narrowest place beside it
        let a = Infinity, l = g, r = g; for (let j = g; j >= 0 && (j === g || !many[j].groove); j--) if (port.A[j] < a) { a = port.A[j]; l = j; } let c = Infinity; for (let j = g; j < N && (j === g || !many[j].groove); j++) if (port.A[j] < c) { c = port.A[j]; r = j; } a = Math.max(a, c);
        while (l < g && port.A[l] <= a * 1.0001) l++; while (r > g && port.A[r] <= a * 1.0001) r--; if (!(port.A[g] > a) || many[r].to - many[l].from >= 1.7 * (Math.sqrt(port.A[g]) - Math.sqrt(a))) continue; const h = port.A[l - 1] >= port.A[r + 1] ? port.dh[l - 1] : port.dh[r + 1]; for (let j = l; j <= r; j++) { port.A[j] = a; port.dh[j] = h; }
      } // 1.7: 3 ÷ √π
    }
    return all;
  };
  /**
   * The pressure at the front at which the throat passes the gas that the charge makes. If the port chokes before that, it is
   * the lowest pressure that gets the gas through the port. The gas made ÷ the gas passed falls as a power of the pressure,
   * so a step on logarithms nearly lands on it: two marches are usual. `behind`: the pressure at the nozzle that gets a flow through the throat.
   */
  const sonic = q.held ? q.floor / throatPressureRatio(q.gamma) : 0, behind = (mdot: number, At: number) => { const p = (mdot * cs) / At / keep; return p >= sonic ? p : chamberFor(q.gamma, p, q.floor); };
  /** Burn rate ÷ that of still gas at the very end of the charge: `eta` holds the middle of each length, and the gas is faster at the end of the last one than in its middle. */
  const middle = (j: number) => (many ? (many[j].to - many[j].from) / 2 : 1), tip = (j: number) => (j && !first[j] && port.S[j - 1] > 0 ? Math.max(1, eta[j] + ((eta[j] - eta[j - 1]) * middle(j)) / (middle(j) + middle(j - 1))) : eta[j]);
  /** How far a charge is from its end: the web that is left at the edge of a length that has most to go. */
  const leftOf = () => { let most = 0; for (let j = 0; j < N; j++) most = Math.max(most, tab[j].out - el[j], tab[j].out - er[j]); return most; };
  /** The time until the last edge comes to the end of its charge, at the rates of now, s. An edge moves at the mean of the rates on both sides of it, and one at a step of the port or at an end of the charge as look() draws it out from its own side. */
  const restOf = (r: Float64Array) => { let most = 0; for (let j = 0; j < N; j++) { const a = !first[j] ? (r[j - 1] + r[j]) / 2 : lead[j] ? r[j] : 1.5 * r[j] - 0.5 * r[j + 1], b = !lead[j] ? (r[j] + r[j + 1]) / 2 : first[j] ? r[j] : 1.5 * r[j] - 0.5 * r[j - 1]; most = Math.max(most, (tab[j].out - el[j]) / (a > 0 ? a : r[j]), (tab[j].out - er[j]) / (b > 0 ? b : r[j])); } return most; };
  let keep = 1, cs = q.cStar, slope = 1 - q.n; const solve = (At: number, guess: number, rates: Float64Array) => {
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
  const throat = (D: number) => (Math.PI * D * D) / 4, pace = (w: number) => { const p = q.bb.pace; if (!p) return out / STEPS; let by = p[0][1]; for (const [from, v] of p) if (w >= from) by = v; return by; }; let t = 0, D = q.throatD, all = look(y), x = equilibriumPressure({ rhoP: q.rhoP, a: q.a, n: q.n, cStar: q.cStar, kn: all / throat(D) });
  for (let s = 0; s < 12 * STEPS && all > 0; s++) {
    const free = (q.space ?? 0) + burned, cEff = q.cEff ? q.cEff(stayTime(free - (q.hurried ?? 0), throat(D), q.cStar, q.gamma)) : 1; cs = q.cStar * cEff; port.cg = portSpeed(cs, q.gamma); if (q.pipe) keep = 1 - q.pipe(D);
    const now = solve(throat(D), x, r1); if (!now) break; x = now.x; const p = behind(now.mdot, throat(D)); // what the throat passes sets the pressure at the nozzle, also when the port chokes
    let aft = N - 1; while (aft && !(port.S[aft] > 0)) aft--; if (see({ t, y: Math.min(out, y[0]), yAft: Math.min(out, y[N - 1]), p: p * keep, pHead: Math.max(p, x), eta: tip(aft), throat: D, mdot: now.mdot, free, cEff, ...(many ? { webs: y } : {}) })) return;
    // the fastest length moves one step, or an edge of a length comes to one of its `marks`: the case, the last full step before the end of its charge, a hair before that end, or the end
    // The hair (3 parts in 10,000 of the web) is the last moment at which all of the charge still burns. Where the whole port burns out nearly at once, as in a short tube, most of the area has gone at the end itself,
    // so without this stop the last frame with all of it lay a step of the table earlier, and a pressure that rises to the end peaked too low: by 0.9% in a short tube of 80 mm, and by up to 1.2% in 400 motors drawn at random. With it such a peak is 0.02 to 0.03% low, also where the lengths burn out one after another and the stop at the end itself was exact
    let step = Infinity; for (let j = 0; j < N; j++) step = Math.min(step, pace(y[j]) / r1[j]); let dt = step;
    for (let k = many ? 0 : N - 1; k < 2 * N; k++) { const j = k < N ? k : k - N, v = k < N ? el[many ? j : 0] : er[j], r = r1[many ? j : k < N ? 0 : Math.min(j + 1, N - 1)]; for (const end of tab[j].marks) { const left = end - v; if (left > 1e-9 * out) dt = Math.min(dt, Math.max(left / r, 0.1 * step)); } }
    dt = Math.min(dt, restOf(r1)); // and never past the end of the last of the charge. A step went on when next to nothing was left, so that until version 7 of the orders the last frame came up to a whole step late
    const w = q.wear(p * keep, D, t); for (let j = 0; j < N; j++) ahead[j] = y[j] + r1[j] * dt;
    const D2 = D + 2 * w * dt, had = all, some = look(ahead), then = some > 0 ? solve(throat(D2), x * (some / had) ** (1 / slope), r2) : null; // Heun: the mean of the rates now and after the step
    for (let j = 0; j < N; j++) y[j] += ((r1[j] + (then ? r2[j] : r1[j])) / 2) * dt; D += (w + q.wear((then ? behind(then.mdot, throat(D2)) : p) * keep, D2, t + dt)) * dt; t += dt; all = look(y); if (leftOf() < DONE * out) all = 0; if (all > 0) x *= (all / had) ** (1 / slope);
  }
  see({ t, y: out, yAft: out, p: 0, pHead: 0, eta: 1, throat: D, mdot: 0, free: (q.space ?? 0) + T.reduce((v, t) => v + t.C[t.m], 0), ...(many ? { webs: y } : {}), cEff: cs / q.cStar });
}
