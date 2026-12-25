// Buckling of an unstiffened, unpressurised, isotropic thin cylinder: axial compression, bending and external
// pressure. Classical solutions with the NASA SP-8007 empirical knockdowns (lower bounds to test data).
// Units: MPa, mm, N, N·mm.

/** Classical axial buckling coefficient 1/√(3(1−ν²)) — 0.605 for ν = 0.3. */
export const classicalCoeff = (nu: number) => 1 / Math.sqrt(3 * (1 - nu * nu));

/** Classical (perfect-shell) axial buckling stress E t / (r √(3(1−ν²))). */
export const sigmaClassical = (E: number, t: number, r: number, nu: number) => (E * t * classicalCoeff(nu)) / r;

/** SP-8007 parameter φ = √(r/t) / 16. */
export const phi = (r: number, t: number) => Math.sqrt(r / t) / 16;
/** SP-8007 knockdown, axial compression: γ = 1 − 0.901 (1 − e^−φ). */
export const kdAxial = (r: number, t: number) => 1 - 0.901 * (1 - Math.exp(-phi(r, t)));
/** SP-8007 knockdown, bending: γ = 1 − 0.731 (1 − e^−φ). */
export const kdBending = (r: number, t: number) => 1 - 0.731 * (1 - Math.exp(-phi(r, t)));

/**
 * Classical buckling pressure under lateral (external) pressure, ends held circular.
 * Moderate length (Batdorf, k_y = 1.04√Z): p = 1.04√Z π² E t³ / (12 (1−ν²) r L²), Z = L²√(1−ν²)/(r t).
 * Long tube (Bresse): p = E (t/r)³ / (4 (1−ν²)). The larger of the two applies.
 */
export function lateralPressure(E: number, t: number, r: number, L: number, nu: number) {
  const Z = ((L * L) / (r * t)) * Math.sqrt(1 - nu * nu);
  const pLong = (E / (4 * (1 - nu * nu))) * (t / r) ** 3;
  const pMod = (1.04 * Math.sqrt(Z) * Math.PI ** 2 * E * t ** 3) / (12 * (1 - nu * nu) * r * L * L);
  return { Z, pLong, pMod, p: Math.max(pLong, pMod), long: pLong >= pMod };
}

/**
 * The factors that SP-8007 puts on the classical pressure (section 4.2.3): √γ = 0.75, that is γ = 0.5625, for a cylinder
 * that buckles into more than two lobes (eqs. 15 to 17 and 20), and γ = 0.90 for a long tube that goes oval (eqs. 19, 21).
 */
export const KD_PRESSURE = { lobes: 0.75, oval: 0.9 };
/** The larger of the two applies: ends that are held round never make a tube weaker than a long one. */
export const pressureLimit = (lat: { pMod: number; pLong: number }) => Math.max(KD_PRESSURE.lobes * lat.pMod, KD_PRESSURE.oval * lat.pLong);

export interface BucklingInputs {
  E: number; nu: number; yieldStrength: number; // MPa
  r: number; t: number; L: number; // mean radius, wall, unsupported length — mm
  P: number; M: number; q: number; // axial compression N, bending N·mm, external pressure MPa
  endPressure: boolean; // pressure also acts on the end closures (a sealed case): adds q π r² of axial load
  gammaA?: number; gammaB?: number; // overrides for the SP-8007 axial and bending knockdowns
  gammaP?: number; // override for the SP-8007 factor on the classical pressure
}

export function bucklingCheck(i: BucklingInputs) {
  const sCl = sigmaClassical(i.E, i.t, i.r, i.nu);
  const gA = i.gammaA ?? kdAxial(i.r, i.t), gB = i.gammaB ?? kdBending(i.r, i.t);
  const area = 2 * Math.PI * i.r * i.t, Z = Math.PI * i.r * i.r * i.t; // wall area, section modulus
  // Column (Euler) buckling of the whole tube, pinned ends over L — rarely governs for L/r < 5.
  const sColumn = (Math.PI ** 2 * i.E * i.r * i.r) / (2 * i.L * i.L);
  const sA = Math.min(gA * sCl, i.yieldStrength, sColumn);
  const sB = Math.min(gB * sCl, i.yieldStrength);
  const lat = lateralPressure(i.E, i.t, i.r, i.L, i.nu);
  const pYield = (i.yieldStrength * i.t) / i.r; // hoop yield
  const pShell = i.gammaP === undefined ? pressureLimit(lat) : i.gammaP * lat.p;
  const long = i.gammaP === undefined ? KD_PRESSURE.oval * lat.pLong >= KD_PRESSURE.lobes * lat.pMod : lat.long;
  const pA = Math.min(pShell, pYield);
  const axialLoad = i.P + (i.endPressure ? i.q * Math.PI * i.r * i.r : 0);
  // Bending buckles the compression side for either sign of the moment.
  const Mabs = Math.abs(i.M);
  const Ra = axialLoad / area / sA, Rb = Mabs / Z / sB, Rp = i.q / pA;
  const sum = Ra + Rb + Rp;
  return {
    rt: i.r / i.t, phi: phi(i.r, i.t), sClassical: sCl, gammaA: gA, gammaB: gB, gammaP: pShell / lat.p,
    axial: { stress: axialLoad / area, allow: sA, capacity: sA * area, load: axialLoad, R: Ra,
      governs: sA === sColumn ? 'column' : sA === i.yieldStrength ? 'yield' : 'shell' },
    bending: { stress: Mabs / Z, allow: sB, capacity: sB * Z, R: Rb, governs: sB === i.yieldStrength ? 'yield' : 'shell' },
    pressure: { ...lat, long, allow: pA, R: Rp, governs: pA === pYield ? 'yield' : 'shell' },
    elasticToYield: (gA * sCl) / i.yieldStrength,
    sum, // linear interaction (SP-8007 for axial + bending and axial + lateral pressure)
    reserve: sum > 0 ? 1 / sum : Infinity, // the factor the loads could be multiplied by before buckling
  };
}

/**
 * The least wall that brings the interaction sum down to `target` (1/FS for a margin of zero), with the internal
 * radius ri held and the mean radius ri + t/2. The sum falls as the wall grows, so a bisection finds it. Infinity: no
 * wall up to t = ri is enough. Every other input is held.
 */
export function wallForSum(i: BucklingInputs, ri: number, target: number) {
  const s = (t: number) => bucklingCheck({ ...i, t, r: ri + t / 2 }).sum;
  let lo = ri * 1e-5, hi = ri;
  if (!(target > 0 && ri > 0)) return NaN;
  if (s(hi) > target) return Infinity;
  if (s(lo) <= target) return lo;
  for (let k = 0; k < 100; k++) { const mid = Math.sqrt(lo * hi); if (s(mid) > target) lo = mid; else hi = mid; }
  return hi;
}

/**
 * The longest unsupported length (ring spacing) for an interaction sum of `target`. The sum grows with the length
 * (lateral pressure and column buckling), so a bisection finds it. Infinity: any length up to 1000 r passes. 0: the
 * shell fails at any length.
 */
export function lengthForSum(i: BucklingInputs, target: number) {
  const s = (L: number) => bucklingCheck({ ...i, L }).sum;
  let lo = i.r * 1e-3, hi = i.r * 1e3;
  if (!(target > 0 && i.r > 0)) return NaN;
  if (s(hi) <= target) return Infinity;
  if (s(lo) > target) return 0;
  for (let k = 0; k < 100; k++) { const mid = Math.sqrt(lo * hi); if (s(mid) > target) hi = mid; else lo = mid; }
  return lo;
}
