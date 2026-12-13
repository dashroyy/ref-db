// Differential expansion: fits that change with temperature (Lamé thick cylinders), a thin layer bonded to a
// substrate, the adhesive shear at the ends of a bonded overlap (shear lag), and relative slip across a bolt pattern.
// Uniform temperature, linear elastic. Units: mm, MPa, °C (temperature changes), N.
import { withProps } from './materials.ts';

/**
 * The materials of the library (src/lib/materials.ts) that have a modulus, Poisson's ratio and expansion: room
 * temperature, typical values. Yield is typical, not an allowable.
 */
export const EXP_MATERIALS = withProps(['E', 'nu', 'alpha']).map((m) => ({ key: m.key, name: m.name, family: m.family, E: m.E!, nu: m.nu!, alpha: m.alpha!, Fy: m.Fty ?? NaN }));
export { DEFAULTS as EXP_DEFAULTS } from './materials.ts';

/** Change of diametral fit with temperature: positive grows the interference (inner part expanding more). */
export const fitChange = (d: number, alphaInner: number, alphaOuter: number, dT: number) => d * (alphaInner - alphaOuter) * dT;

export interface FitParts {
  d: number;   // interface diameter
  D: number;   // outer diameter of the outer part
  di: number;  // bore of the inner part (0 for solid)
  Eo: number; nuo: number; Ei: number; nui: number;
}

/** Contact pressure for a diametral interference δ (Lamé). Zero or negative δ gives no pressure. */
export function fitPressure(delta: number, f: FitParts) {
  if (delta <= 0) return 0;
  const outer = (f.d / f.Eo) * ((f.D ** 2 + f.d ** 2) / (f.D ** 2 - f.d ** 2) + f.nuo);
  const inner = (f.d / f.Ei) * ((f.d ** 2 + f.di ** 2) / (f.d ** 2 - f.di ** 2) - f.nui);
  return delta / (outer + inner);
}

/** Stresses at the interface: hoop in the outer part (tension), hoop in the inner part (compression), and the outer part's von Mises. */
export function fitStresses(p: number, f: FitParts) {
  const hoopOuter = (p * (f.D ** 2 + f.d ** 2)) / (f.D ** 2 - f.d ** 2);
  const hoopInner = (-p * (f.d ** 2 + f.di ** 2)) / (f.d ** 2 - f.di ** 2);
  return { hoopOuter, hoopInner, vmOuter: Math.sqrt(hoopOuter ** 2 + hoopOuter * p + p ** 2) };
}

/**
 * Window of diametral interference at assembly for a fit that sees two temperature changes dTc and dTh from assembly:
 * min keeps the parts in contact at the loose extreme (δ0 + Δδ ≥ 0 at both ends), max keeps the outer part's von Mises
 * stress at the bore at or below fy at the tight extreme. Both are linear (Lamé), so max = fy/(σvm per mm of δ) − the
 * largest fit increase. No yield (fy not finite) gives max = NaN. looseAt and tightAt name where each limit applies:
 * 'assembly' when neither temperature change loosens (or tightens) the fit.
 */
export function fitWindow(f: FitParts, alphaInner: number, alphaOuter: number, dTc: number, dTh: number, fy: number) {
  const ch = [fitChange(f.d, alphaInner, alphaOuter, dTc), fitChange(f.d, alphaInner, alphaOuter, dTh)];
  const vmPerMm = fitStresses(fitPressure(1, f), f).vmOuter;
  const loose = Math.min(0, ...ch), tight = Math.max(0, ...ch);
  return { min: -loose, max: Number.isFinite(fy) && fy > 0 ? fy / vmPerMm - tight : NaN, looseAt: loose === 0 ? 'assembly' : ch[0] <= ch[1] ? 'cold' : 'hot', tightAt: tight === 0 ? 'assembly' : ch[0] >= ch[1] ? 'cold' : 'hot' } as const;
}

/** Axial holding force and torque of an interference fit over length L with friction μ. */
export const fitHolding = (p: number, d: number, L: number, mu: number) => ({ force: mu * p * Math.PI * d * L, torque: (mu * p * Math.PI * d * L * d) / 2 });

/** A thin layer fully bonded to a thick substrate: equi-biaxial stress E/(1 − ν)·(α_sub − α_layer)·ΔT. */
export const thinLayerStress = (E: number, nu: number, alphaSub: number, alphaLayer: number, dT: number) =>
  (E / (1 - nu)) * (alphaSub - alphaLayer) * dT;

/**
 * Bonded overlap between two adherends of different expansion (shear lag): the adhesive shear peaks at the ends,
 * τmax = (G/ta)·Δα·ΔT·tanh(βL/2)/β with β² = (G/ta)·(1/E1t1 + 1/E2t2), Δα = α1 − α2. Use the magnitude of τmax.
 * Nmax is the force in part 1 at mid-overlap, N per unit width, tension positive; part 2 carries −Nmax.
 * Sign (Volkersen thermal shear lag): with N1 + N2 = 0 and the axial strain N/(E·t) + α·ΔT of each part, the force
 * in part 1 obeys N1'' − β²N1 = β²·Δα·ΔT/S with N1 = 0 at the free ends, so
 * N1(x) = −(Δα·ΔT/S)·(1 − cosh βx / cosh(βL/2)). The part that wants to shrink more (Δα·ΔT < 0) is held in tension.
 */
export function bondedOverlap(E1: number, t1: number, E2: number, t2: number, G: number, ta: number, L: number, dAlpha: number, dT: number) {
  const S = 1 / (E1 * t1) + 1 / (E2 * t2);
  const beta = Math.sqrt((G / ta) * S);
  const tauMax = ((G / ta) * dAlpha * dT * Math.tanh((beta * L) / 2)) / beta;
  const Nmax = -((dAlpha * dT) / S) * (1 - 1 / Math.cosh((beta * L) / 2)); // force in part 1, N per unit width, tension positive
  return { beta, tauMax, Nmax, sigma1: Nmax / t1, sigma2: -Nmax / t2, decay: 1 / beta };
}

/** Relative in-plane slip between two bolted plates at distance R from their common fixed point. */
export const patternSlip = (alpha1: number, alpha2: number, dT: number, R: number) => Math.abs((alpha1 - alpha2) * dT * R);
