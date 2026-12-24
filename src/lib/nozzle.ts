// Solid rocket motor nozzle: ideal (isentropic, one-dimensional) performance with a conical divergence loss, the
// flow-separation screen, the thrust once the jet has left the wall, throat erosion and what it does to the pressure, thrust and burn of a neutral grain, the
// heat to the wall (the Bartz correlation, how far measurements lie from it, and radiation) and the axial loads on the nozzle parts.
// Units: MPa, mm, s, N. Shown and derived on /motor/nozzle/. Screening only.

const G0 = 9.80665;

/** Area ratio A/A* at Mach M for a ratio of specific heats g. */
export const areaRatio = (M: number, g: number) =>
  (1 / M) * ((2 / (g + 1)) * (1 + ((g - 1) / 2) * M * M)) ** ((g + 1) / (2 * (g - 1)));

/** Static to stagnation pressure ratio at Mach M. */
export const pressureRatio = (M: number, g: number) => (1 + ((g - 1) / 2) * M * M) ** (-g / (g - 1));

/** Mach number for a static to stagnation pressure ratio. */
export const machFromPressure = (pr: number, g: number) => Math.sqrt((2 / (g - 1)) * (pr ** (-(g - 1) / g) - 1));

/** Mach number at an area ratio eps ≥ 1, on the supersonic (default) or subsonic branch. */
export function machFromArea(eps: number, g: number, supersonic = true) {
  if (eps <= 1) return 1;
  let lo = supersonic ? 1 : 1e-9, hi = supersonic ? 100 : 1;
  for (let i = 0; i < 200; i++) {
    const m = (lo + hi) / 2, a = areaRatio(m, g);
    if (m === lo || m === hi) break; // nothing is left between them, so more steps would change nothing
    // A/A* falls with M below 1 and rises above it
    if (supersonic ? a < eps : a > eps) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
}

/** Throat to chamber pressure ratio (M = 1). */
export const throatPressureRatio = (g: number) => (2 / (g + 1)) ** (g / (g - 1));

/** Divergence factor of a conical exit cone of half-angle thetaDeg: λ = (1 + cos θ)/2. */
export const divergence = (thetaDeg: number) => (1 + Math.cos((thetaDeg * Math.PI) / 180)) / 2;

/**
 * Thrust coefficient of an ideal nozzle with a conical divergence loss on the momentum term.
 * pc and pa in the same unit. Returns the exit Mach number and pressure, and C_F in vacuum and at pa.
 */
export function thrustCoefficient(g: number, eps: number, pc: number, pa: number, lambda = 1) {
  const Me = machFromArea(eps, g), pe = pc * pressureRatio(Me, g);
  const mom = Math.sqrt(((2 * g * g) / (g - 1)) * (2 / (g + 1)) ** ((g + 1) / (g - 1)) * (1 - (pe / pc) ** ((g - 1) / g)));
  return { Me, pe, cfMom: lambda * mom, cfVac: lambda * mom + (pe / pc) * eps, cf: lambda * mom + ((pe - pa) / pc) * eps };
}

/** The area ratio that expands to the ambient pressure (the optimum for that ambient). */
export const optimumAreaRatio = (g: number, pc: number, pa: number) => areaRatio(machFromPressure(pa / pc, g), g);

/** Summerfield screen: the flow is likely to separate if the exit pressure is below about 0.4 of ambient. */
export const SEPARATION_RATIO = 0.4;
export function expansionState(pe: number, pa: number) {
  if (pa <= 0) return { state: 'vacuum' as const, ratio: Infinity };
  const ratio = pe / pa;
  return {
    ratio,
    state: ratio < SEPARATION_RATIO ? ('separated' as const) : ratio < 0.97 ? ('over' as const) : ratio <= 1.03 ? ('optimum' as const) : ('under' as const),
  };
}

/**
 * The chamber pressure below which the jet starts to leave the wall of a conical cone, by Kalt and Badal: the wall pressure
 * there is p_i = (2/3)·pa·(pa/pc)^0.2, and the exit pressure of the full cone falls as pc. (NASA SP-8039, eq. 32.)
 */
export const separationStart = (g: number, eps: number, pa: number) => pa * (2 / (3 * pressureRatio(machFromArea(eps, g), g))) ** (1 / 1.2);

export type JetState = 'off' | 'subsonic' | 'separated' | 'full';
/**
 * Thrust coefficient at any chamber pressure, also when the jet has left the wall of the cone. pc and pa in the same unit.
 * - full: the exit pressure is not below the pressure at which the jet leaves, pSep = (2/3)·pa·(pa/pc)^0.2. As thrustCoefficient.
 * - separated: the cone counts up to the area ratio epsI where the wall pressure is pSep. Behind it the wall sees nearly the outside
 *   pressure: it climbs to 0.95 pa over a short way, and stays near it. Kalt and Badal, in NASA SP-8039 (NTRS 19720011135),
 *   eqs. 32, 66, 66a, 66b and 67. For conical cones. The chart there starts at pc/pa = 10; below that it is an extrapolation.
 * - subsonic: below pa ÷ throatPressureRatio the throat no longer chokes. A subsonic jet of the throat's size pushes with γ·pa·M²·At
 *   (derived), scaled to meet the separated value where the throat chokes, so that the thrust is continuous.
 * - off: no pressure to drive a jet.
 * The thrust, cf·pc·At, rises steadily with the pressure up to an area ratio of 40. From about 45 the terms of the long empty wall take
 * it below zero near the pressure at which the throat chokes: hold it at zero there (thrustOf of the game does), and it never falls.
 */
export function separatedThrust(g: number, eps: number, pc: number, pa: number, lambda = 1): { cf: number; state: JetState; epsI: number; pSep: number } {
  const crit = throatPressureRatio(g); if (!(pc > pa)) return { cf: 0, state: 'off', epsI: 1, pSep: pa };
  const choked = (p: number): { cf: number; state: JetState; epsI: number; pSep: number } => {
    const pSep = (2 / 3) * pa * (pa / p) ** 0.2, full = thrustCoefficient(g, eps, p, pa, lambda); if (full.pe >= pSep) return { cf: full.cf, state: 'full', epsI: eps, pSep };
    const r = Math.min(pSep / p, crit), epsI = areaRatio(machFromPressure(r, g), g), up = epsI <= eps / 1.604 + 0.377 ? (epsI - 1) / 2.4 : (eps - epsI) / 1.45; // up: the area ratio over which the wall pressure climbs back
    const mom = Math.sqrt(((2 * g * g) / (g - 1)) * (2 / (g + 1)) ** ((g + 1) / (g - 1)) * (1 - r ** ((g - 1) / g))), out = pa / p;
    return { cf: lambda * mom + r * epsI + 0.55 * (r + 0.95 * out) * up + 0.975 * out * (eps - epsI - up) - out * eps, state: 'separated', epsI, pSep };
  };
  if (pc * crit >= pa) return choked(pc);
  const M2 = machFromPressure(pa / pc, g) ** 2, k = (choked(pa / crit).cf / crit) / g; return { cf: (k * g * pa * M2) / pc, state: 'subsonic', epsI: 1, pSep: pa };
}

/**
 * Gas through a throat ÷ p·At/c*: 1 while the throat chokes. Below that the gas leaves as a subsonic jet at the outside pressure, and
 * less of it gets through: M·√(1 + (γ−1)M²/2)·pa/pc ÷ (2/(γ+1))^((γ+1)/(2(γ−1))), with M from pa/pc. 0 at the outside pressure.
 */
export function throatShare(g: number, pc: number, pa: number) {
  if (!(pc > pa)) return 0; if (pc * throatPressureRatio(g) >= pa) return 1;
  const M = machFromPressure(pa / pc, g); return ((M * Math.sqrt(1 + ((g - 1) / 2) * M * M)) / (2 / (g + 1)) ** ((g + 1) / (2 * (g - 1)))) * (pa / pc);
}
/** The chamber pressure that pushes a flow of gas through a throat: `p` = ṁ·c*÷At where the throat chokes, and the inverse of throatShare below that. Never less than pa. */
export function chamberFor(g: number, p: number, pa: number) {
  if (p * throatPressureRatio(g) >= pa) return p;
  const q = (p / pa) * (2 / (g + 1)) ** ((g + 1) / (2 * (g - 1))), M2 = (Math.sqrt(1 + 2 * (g - 1) * q * q) - 1) / (g - 1); return pa * (1 + ((g - 1) / 2) * M2) ** (g / (g - 1));
}

export interface NozzleInputs {
  pc: number; // chamber pressure, MPa
  dt: number; // throat diameter, mm
  eps: number; // exit to throat area ratio
  g: number; // ratio of specific heats of the exhaust
  pa: number; // ambient pressure, MPa
  thetaDeg?: number; // exit cone half-angle (conical), degrees
  cStar?: number; // m/s, for the specific impulse
}

/**
 * The nozzle at one operating point: exit conditions, C_F, thrust and specific impulse at pa and in vacuum. `Me` and `pe` are those of a
 * cone that flows full. `cf`, `thrust`, `massFlow` and `isp` hold also when the jet has left the wall (`jet`), below the chamber pressure `pcLeaves`,
 * and when the throat no longer chokes.
 */
export function nozzlePoint(i: NozzleInputs) {
  const lambda = divergence(i.thetaDeg ?? 0);
  const c = thrustCoefficient(i.g, i.eps, i.pc, i.pa, lambda), jet = separatedThrust(i.g, i.eps, i.pc, i.pa, lambda);
  const at = (Math.PI * i.dt * i.dt) / 4; // mm²
  const de = i.dt * Math.sqrt(i.eps);
  const exp = expansionState(c.pe, i.pa), share = throatShare(i.g, i.pc, i.pa); // 1 while the throat chokes
  return {
    ...c, cf: jet.cf, jet, lambda, at, de, exp,
    thrust: jet.cf * i.pc * at, thrustVac: c.cfVac * i.pc * at, // N
    isp: i.cStar ? (jet.cf * i.cStar) / (G0 * (share || 1)) : NaN, ispVac: i.cStar ? (c.cfVac * i.cStar) / G0 : NaN, // s
    massFlow: i.cStar ? (share * i.pc * at) / i.cStar : NaN, // kg/s (MPa·mm² = N; N / (m/s) = kg/s)
    epsOpt: i.pa > 0 ? optimumAreaRatio(i.g, i.pc, i.pa) : Infinity,
    // the chamber pressure below which the exit flow separates at this ambient (Summerfield), for this area ratio
    pcSeparation: i.pa > 0 ? (SEPARATION_RATIO * i.pa) / pressureRatio(c.Me, i.g) : 0,
    pcLeaves: i.pa > 0 ? separationStart(i.g, i.eps, i.pa) : 0, // the same by Kalt and Badal, which the thrust follows
  };
}

/**
 * Throat erosion with a neutral grain (constant burning area). The throat grows at a radial rate ė = e0·(p/p0)^m, the
 * pressure falls as p = p0·(d0/d)^(2/(1−n)), and the burn rate as (p/p0)^n. In web fraction w, the throat diameter has a
 * closed form, d(w)^(k+1) = d0^(k+1) + (k+1)·2·e0·tb0·d0^k·w with k = 2(m − n)/(1 − n), where tb0 is the burn time
 * without erosion. It is computed as d = d0·(1 + (k+1)·X)^(1/(k+1)), X = 2·e0·tb0·w/d0, which goes to d0·exp(X) as
 * k + 1 → 0 (m = (3n − 1)/2). For k + 1 < 0 the erosion grows faster than the pressure falls; if 1 + (k+1)·X reaches
 * zero inside the web, the throat runs away and the result is { ok: false }. Time comes from dt/dw = tb0·(p0/p)^n.
 * A neutral grain discharges the same mass for each part of the web, so the impulse is c*·m_p times the mean C_F
 * over the web.
 */
export function erodingThroat(i: NozzleInputs & { n: number; tb0: number; e0: number; m?: number; steps?: number }) {
  const m = i.m ?? 0.8, k = (2 * (m - i.n)) / (1 - i.n), N = i.steps ?? 200;
  const lambda = divergence(i.thetaDeg ?? 0);
  const k1 = k + 1, X1 = (2 * i.e0 * i.tb0) / i.dt; // X at the end of the web
  if (k1 < 0 && 1 + k1 * X1 <= 0)
    return { ok: false as const, why: 'The throat runs away: the erosion grows faster than the pressure falls, so the closed form has no end of burn. Check the erosion rate and the two exponents.' };
  const dOf = (w: number) => (Math.abs(k1) < 1e-9 ? i.dt * Math.exp(X1 * w) : i.dt * Math.exp(Math.log1p(k1 * X1 * w) / k1));
  const at0 = (Math.PI * i.dt * i.dt) / 4, ae = at0 * i.eps;
  const cf0 = separatedThrust(i.g, i.eps, i.pc, i.pa, lambda).cf;
  const trace: { w: number; t: number; d: number; p: number; F: number; F0: number; cf: number; eps: number }[] = [];
  let t = 0, cfSum = 0, prev: { rate: number; cf: number } | null = null;
  for (let s = 0; s <= N; s++) {
    const w = s / N, d = dOf(w), p = i.pc * (i.dt / d) ** (2 / (1 - i.n));
    const at = (Math.PI * d * d) / 4, eps = ae / at;
    const cf = separatedThrust(i.g, eps, p, i.pa, lambda).cf;
    const rate = (i.pc / p) ** i.n; // dt/dw ÷ tb0
    if (prev) { t += (i.tb0 * (rate + prev.rate)) / 2 / N; cfSum += (cf + prev.cf) / 2 / N; }
    prev = { rate, cf };
    trace.push({ w, t, d, p, F: cf * p * at, F0: cf0 * i.pc * at0, cf, eps });
  }
  const end = trace[trace.length - 1];
  return {
    ok: true as const, trace, cf0,
    dEnd: end.d, pEnd: end.p, epsEnd: end.eps, tb: end.t, // final throat, pressure and area ratio; burn time, s
    pDrop: 1 - end.p / i.pc, stretch: end.t / i.tb0 - 1,
    fStart: trace[0].F, fEnd: end.F,
    impulseRatio: cfSum / cf0, // impulse with erosion ÷ impulse without it
  };
}

/**
 * Axial loads at a chamber pressure pc, from the momentum balance of the gas (aft = positive).
 * - joint: on the nozzle-to-case attachment sealed at ds: (pc − pa)·A_s − F, where F is the thrust at pa.
 * - convergent: on the entrance and throat region up to the throat: pc·A_s − I_t − pa·(A_s − A_t), aft.
 * - exitCone: on the divergent cone, forward: F_vac − I_t − pa·(A_e − A_t), which is F − I_t + pa·A_t also when the jet
 *   has left the wall. I_t = p_t·A_t·(1 + γ) is the momentum flux and pressure force at the throat.
 * - test: on the attachment in a static pressure test with the throat plugged: (p_test − pa)·A_s. p_test is the proof
 *   pressure when it is given (pTest), else the chamber pressure pc.
 */
export function nozzleLoads(i: NozzleInputs & { ds: number; pTest?: number }) {
  const pt = nozzlePoint(i);
  const as = (Math.PI * i.ds * i.ds) / 4, at = pt.at;
  const It = i.pc * throatPressureRatio(i.g) * at * (1 + i.g);
  return {
    point: pt, as, It,
    joint: (i.pc - i.pa) * as - pt.thrust,
    convergent: i.pc * as - It - i.pa * (as - at),
    exitCone: pt.thrust - It + i.pa * at,
    test: ((i.pTest ?? i.pc) - i.pa) * as,
  };
}

/**
 * Convective heat transfer along the nozzle relative to the throat, from the area scaling of the Bartz correlation:
 * h/h_t ≈ (A_t/A)^0.9 (the boundary-layer property correction is left out). The throat value itself scales as
 * p_c^0.8 / d_t^0.2: twice the pressure gives 1.74 times the throat heat transfer.
 */
export const heatRatio = (areaRatioHere: number) => areaRatioHere ** -0.9;
export const throatHeatScaling = (pc: number, dt: number, pcRef: number, dtRef: number) => (pc / pcRef) ** 0.8 * (dt / dtRef) ** -0.2;

/** What the heat transfer needs of the gas: the ratio of specific heats, c* (m/s) and the flame temperature (K). */
export interface HotGas { gamma: number; cStar: number; tFlame: number }
/** Gas constant, J/kg·K, that makes c* and the flame temperature agree. */
export const gasConstant = (P: HotGas) => (P.cStar ** 2 * P.gamma * (2 / (P.gamma + 1)) ** ((P.gamma + 1) / (P.gamma - 1))) / P.tFlame;
/**
 * The gas in the chamber as Bartz took it for a first estimate: specific heat (J/kg·K), Prandtl number, molar mass (g/mol) and
 * viscosity (Pa·s). The viscosity is his 46.6·10⁻¹⁰·√M·T^0.6 lb/in·s with T in °R (report of 1963, p. 33), in SI units.
 */
export function gasProperties(P: HotGas) {
  const g = P.gamma, R = gasConstant(P), MW = 8314.5 / R;
  return { R, cp: (g * R) / (g - 1), Pr: (4 * g) / (9 * g - 5), MW, mu: 1.184e-7 * Math.sqrt(MW) * P.tFlame ** 0.6 };
}
/** Heat transfer coefficient at the throat, W/m²K (p in MPa, throat in mm), by the Bartz correlation without its two small factors: the curvature of the throat and σ. The motor of the game uses this form. */
export function throatFilm(p: number, throatD: number, P: HotGas) {
  const q = gasProperties(P);
  return ((0.026 / (throatD / 1000) ** 0.2) * (q.mu ** 0.2 * q.cp) / q.Pr ** 0.6) * ((p * 1e6) / P.cStar) ** 0.8;
}
/** σ of the Bartz correlation: the change of the properties from the gas (total temperature t0) to a wall at tw, both in K (1963, eq. 49, with a viscosity that goes as T^0.6). */
export const propertyFactor = (tw: number, t0: number, M: number, g: number) => { const k = 1 + ((g - 1) / 2) * M * M; return 1 / (((tw / t0) * k + 1) / 2) ** 0.68 / k ** 0.12; };

/**
 * Measured heat transfer ÷ the correlation, lowest and highest, from D. R. Bartz, "Turbulent boundary-layer heat transfer from rapidly
 * accelerating flow of rocket combustion gases and of heated air", Jet Propulsion Laboratory, December 1963 (NTRS 19650013685): at the throat and in
 * the cone 0.7 to 1 (pp. 57 and 66), at the wall of a chamber with 8 times the area of the throat nearly 2 (p. 64, fig. 32), and close to 1 with 4 times
 * the area (p. 63, fig. 31). Between the throat and an area ratio of 8 the range changes in even steps on a log scale, which is our assumption.
 */
export function measuredFilm(ratio: number, supersonic: boolean): [number, number] {
  const k = supersonic ? 0 : Math.min(1, Math.log(Math.max(1, ratio)) / Math.log(8)); return [0.7 ** (1 - k), 2 ** k];
}
/** Radiation counts below this Mach number (NASA SP-8115, p. 82). In the entrance an effective emissivity of 0.8 covers all the heat that the flow does not bring (p. 106). */
export const GLOW_MACH = 0.8, GLOW = 0.8;
const STEFAN = 5.670374e-8; // W/m²K⁴

export interface WallHeatInputs { pc: number; dt: number; gas: HotGas; tw: number; rc?: number; emissivity?: number } // MPa, mm, gas, surface temperature (K), radius of the throat contour (mm)
/**
 * Heat to the wall at an area ratio A/At, before or behind the throat, W/m². The flow brings h·(T_aw − T_w), with h from the whole Bartz correlation
 * and the temperature T_aw that a wall without cooling would take (recovery factor ∛Pr). Where the flow is slow, radiation adds
 * ε·σ·(T_c⁴ − T_w⁴) (NASA SP-8093, eq. 6). For a surface that does not char: gas that leaves a charring liner takes heat away from the wall.
 */
export function wallHeat(i: WallHeatInputs, ratio: number, supersonic: boolean) {
  const { gamma: g, tFlame: t0 } = i.gas, M = machFromArea(ratio, g, supersonic), k = 1 + ((g - 1) / 2) * M * M, taw = (t0 * (1 + Math.cbrt(gasProperties(i.gas).Pr) * (k - 1))) / k;
  const h = throatFilm(i.pc, i.dt, i.gas) * (i.dt / (i.rc ?? i.dt)) ** 0.1 * heatRatio(ratio) * propertyFactor(i.tw, t0, M, g);
  const flow = h * (taw - i.tw), glow = M < GLOW_MACH ? (i.emissivity ?? GLOW) * STEFAN * (t0 ** 4 - i.tw ** 4) : 0, seen = measuredFilm(ratio, supersonic);
  return { M, taw, h, flow, glow, total: flow + glow, share: glow / (flow + glow), low: seen[0] * flow + glow, high: seen[1] * flow + glow, seen, film: (flow + glow) / (t0 - i.tw) }; // film: the coefficient that gives the same heat in a thermal model, W/m²K
}
