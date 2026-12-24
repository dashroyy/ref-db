// Lumped (0-D) solid rocket motor internal ballistics.
// Burn rate law r = a·pⁿ with p in MPa and r in mm/s.

export interface BallisticInputs {
  rhoP: number; // propellant density, kg/m³
  a: number; // burn-rate coefficient, mm/s per MPaⁿ
  n: number; // pressure exponent
  cStar: number; // characteristic velocity, m/s
  kn: number; // burning area / throat area
}

/** Mass generated per unit throat area, kg/s/m², at chamber pressure p (MPa). */
export const massIn = (b: BallisticInputs, p: number) =>
  b.rhoP * b.kn * (b.a / 1000) * Math.pow(p, b.n);

/** Mass discharged through a choked throat per unit throat area, kg/s/m². */
export const massOut = (b: BallisticInputs, p: number) => (p * 1e6) / b.cStar;

/**
 * Equilibrium chamber pressure (MPa), from ρ·A_b·a·pⁿ = p·A_t / c*.
 * Only a stable equilibrium if n < 1; returns NaN otherwise.
 */
export function equilibriumPressure(b: BallisticInputs) {
  if (b.n >= 1) return NaN;
  return Math.pow((b.rhoP * b.kn * b.a * b.cStar) / 1e9, 1 / (1 - b.n));
}

/** Amplification of a fractional Kn (or burn-rate) change into pressure: 1/(1−n). */
export const pressureSensitivity = (n: number) => 1 / (1 - n);

/** Thrust, N, from F = C_F · p_c · A_t (p in MPa, A_t in m²). */
export const thrust = (cf: number, p: number, at: number) => cf * p * 1e6 * at;

/**
 * The time constant of a chamber, s: τ = V / (Γ²·c*·A_t), the gas that it holds at a pressure over the gas that leaves its
 * choked throat at that pressure. Γ² = γ·(2/(γ+1))^((γ+1)/(γ−1)), and R·T = Γ²·c*². V in m³, A_t in m², c* in m/s.
 */
export const chamberTime = (V: number, At: number, cStar: number, gamma: number) =>
  V / (gamma * Math.pow(2 / (gamma + 1), (gamma + 1) / (gamma - 1)) * cStar * At);

/**
 * The chamber pressure (MPa) a time dt after it was p, while it goes to the equilibrium pEq. The balance of one volume,
 * τ·dp/dt = pEq^(1−n)·pⁿ − p, is linear in u = p^(1−n), so for a constant pEq this step is exact for any dt: u goes to
 * pEq^(1−n) with the time constant τ/(1−n). With pEq = 0 (nothing burns) it is the blow-down p·exp(−dt/τ).
 * It needs n < 1. Start it at the outside pressure, not at zero. Same unit for dt and tau.
 */
export function chamberStep(p: number, pEq: number, n: number, dt: number, tau: number) {
  const P = Math.pow(pEq, 1 - n);
  return Math.pow(P + (Math.pow(p, 1 - n) - P) * Math.exp((-(1 - n) * dt) / tau), 1 / (1 - n));
}
