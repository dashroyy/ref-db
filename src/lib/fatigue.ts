// High-cycle fatigue screening (stress-life): Marin-corrected endurance, Basquin S-N curve, notch sensitivity,
// mean-stress correction and Miner's rule. Textbook estimating methods (Shigley; Norton; Peterson) — not test data.
// Units: MPa, mm, cycles.

export const SURFACES = [
  { key: 'ground', name: 'Ground / polished', a: 1.58, b: -0.085 },
  { key: 'machined', name: 'Machined / cold drawn', a: 4.51, b: -0.265 },
  { key: 'hotrolled', name: 'Hot rolled', a: 57.7, b: -0.718 },
  { key: 'forged', name: 'As forged / as cast', a: 272, b: -0.995 },
] as const;

export const LOADS = [
  { key: 'bending', name: 'Bending', kc: 1 },
  { key: 'axial', name: 'Axial', kc: 0.85 },
] as const;

export const RELIABILITY = [
  { key: '50', name: '50% (median)', ke: 1 },
  { key: '90', name: '90%', ke: 0.897 },
  { key: '95', name: '95%', ke: 0.868 },
  { key: '99', name: '99%', ke: 0.814 },
  { key: '99.9', name: '99.9%', ke: 0.753 },
  { key: '99.99', name: '99.99%', ke: 0.702 },
] as const;

/**
 * Unnotched, polished, rotating-bending fatigue strength estimate S'e from UTS, by family.
 * Steels: 0.5·Sut, capped at 700 MPa above 1400 MPa (true endurance limit at ~10⁶ cycles).
 * Aluminium: 0.4·Sut, capped at 130 MPa, at 5×10⁸ cycles — no true endurance limit.
 * Others: family-level ratios, rough estimates.
 */
export function baseFatigueStrength(family: string, uts: number) {
  switch (family) {
    case 'steel': case 'ss': return { se: uts <= 1400 ? 0.5 * uts : 700, nE: 1e6, limit: true };
    case 'al': return { se: uts < 330 ? 0.4 * uts : 130, nE: 5e8, limit: false };
    case 'ti': return { se: 0.5 * uts, nE: 1e7, limit: true };
    case 'ni': return { se: 0.4 * uts, nE: 1e8, limit: false };
    case 'mg': case 'cu': return { se: 0.35 * uts, nE: 1e8, limit: false };
    default: return { se: 0.4 * uts, nE: 1e7, limit: false };
  }
}

/** Surface factor ka = a·Sut^b (Shigley), at most 1. */
export const surfaceFactor = (uts: number, surface: string) => {
  const s = SURFACES.find((x) => x.key === surface) ?? SURFACES[1];
  return Math.min(1, s.a * Math.pow(uts, s.b));
};

/** Size factor kb for bending (Shigley); axial loading has no stress gradient and no size effect here. */
export function sizeFactor(dMm: number, load: string) {
  if (load === 'axial') return 1;
  const d = Math.max(dMm, 2.79);
  if (d <= 51) return 1.24 * Math.pow(d, -0.107);
  return 1.51 * Math.pow(Math.min(d, 254), -0.157);
}

export interface MarinInputs { uts: number; sePrime: number; surface: string; load: string; dMm: number; kd: number; reliability: string }
export function marin(i: MarinInputs) {
  const ka = surfaceFactor(i.uts, i.surface);
  const kb = sizeFactor(i.dMm, i.load);
  const kc = (LOADS.find((x) => x.key === i.load) ?? LOADS[0]).kc;
  const ke = (RELIABILITY.find((x) => x.key === i.reliability) ?? RELIABILITY[0]).ke;
  return { ka, kb, kc, kd: i.kd, ke, se: i.sePrime * ka * kb * kc * i.kd * ke };
}

/** Peterson's notch sensitivity q = 1/(1 + a/r); a (mm) from Sut for steels, ~0.64 mm for aluminium alloys. */
export function notchSensitivity(rMm: number, uts: number, family: string) {
  const a = family === 'al' ? 0.635 : 0.0254 * Math.pow(2070 / uts, 1.8);
  return { a, q: rMm > 0 ? 1 / (1 + a / rMm) : 1 };
}
export const fatigueNotchFactor = (kt: number, q: number) => 1 + q * (kt - 1);

/**
 * Fraction f of Sut that the S-N line reaches at 10³ cycles.
 * - Axial loading: 0.75 (Juvinall; Norton, Machine Design).
 * - Bending, steels: the fit to Shigley's fatigue strength fraction (Shigley 10th ed., sec. 6-7, Fig. 6-18),
 *   f = 1.06 − 2.8×10⁻³·Sut + 6.9×10⁻⁶·Sut² with Sut in kpsi, for 70 to 200 kpsi (483 to 1379 MPa): 0.90 at
 *   483 MPa, 0.78 at 1280 MPa. Shigley takes f = 0.9 below 70 kpsi; above 200 kpsi f is held at its 200 kpsi value.
 * - Bending, other alloys: 0.9 (Norton; Bannantine). Shigley's figure is for steels.
 */
export function fatigueFraction(family: string, uts: number, load: string) {
  if (load === 'axial') return 0.75;
  if (family !== 'steel' && family !== 'ss') return 0.9;
  const k = uts / 6.894757; // kpsi
  if (!(k >= 70)) return 0.9;
  const kk = Math.min(k, 200);
  return 1.06 - 2.8e-3 * kk + 6.9e-6 * kk * kk;
}

/**
 * Basquin S-N line through (10³, f·Sut) and (N_e, S_e), with f from fatigueFraction (0.9 if not given). Below S_e,
 * a material with an endurance limit lasts indefinitely; one without keeps following the line.
 */
export function snCurve(uts: number, se: number, nE: number, limit: boolean, f3 = 0.9) {
  const s3 = f3 * uts;
  const b = Math.log10(se / s3) / Math.log10(nE / 1e3); // negative slope in log-log
  return {
    s3, b,
    S: (n: number) => (limit && n >= nE ? se : s3 * Math.pow(n / 1e3, b)),
    N: (s: number) => (s <= 0 ? Infinity : limit && s <= se ? Infinity : 1e3 * Math.pow(s / s3, 1 / b)),
  };
}

export type Criterion = 'goodman' | 'gerber' | 'soderberg' | 'swt';

/** Equivalent fully reversed stress amplitude. Compressive mean stress gets no credit (conservative), except in SWT. */
export function equivalentReversed(sa: number, sm: number, uts: number, sy: number, c: Criterion) {
  if (c === 'swt') { const smax = sa + sm; return smax > 0 ? Math.sqrt(smax * sa) : 0; }
  if (sm <= 0) return sa;
  if (c === 'goodman') return sm >= uts ? Infinity : sa / (1 - sm / uts);
  if (c === 'gerber') return sm >= uts ? Infinity : sa / (1 - (sm / uts) ** 2);
  return sm >= sy ? Infinity : sa / (1 - sm / sy); // Soderberg
}

/**
 * Factor of safety on stress for infinite life with the amplitude and the mean scaled together (a load line through
 * the origin of the Haigh diagram, as for a load that goes from zero to its peak): the k at which
 * equivalentReversed(k·sa, k·sm) = Se. Shigley 10th ed., sec. 6-12 (Goodman n = 1/(σa/Se + σm/Sut); Gerber from the
 * quadratic). Se/σar is the other factor, with the mean held constant: it is larger whenever the part passes.
 * Compressive mean gets no credit (k = Se/σa), as in equivalentReversed; SWT is linear in the scale (k = Se/σar).
 */
export function proportionalFactor(sa: number, sm: number, se: number, uts: number, sy: number, c: Criterion) {
  if (!(sa > 0) && !(sm > 0)) return Infinity;
  if (c === 'swt') { const sar = equivalentReversed(sa, sm, uts, sy, c); return sar > 0 ? se / sar : Infinity; }
  const a = sa / se;
  if (sm <= 0) return a > 0 ? 1 / a : Infinity;
  if (c === 'gerber') { const m = sm / uts; return (-a + Math.sqrt(a * a + 4 * m * m)) / (2 * m * m); }
  return 1 / (a + sm / (c === 'soderberg' ? sy : uts));
}

export interface Block { sa: number; sm: number; n: number } // nominal amplitude and mean (MPa), cycles

/** Miner's rule over a load spectrum, with the notch factor applied to both amplitude and mean. */
export function miner(blocks: Block[], kf: number, uts: number, sy: number, c: Criterion, curve: ReturnType<typeof snCurve>) {
  const rows = blocks.map((b) => {
    const la = kf * b.sa, lm = kf * b.sm;
    const sar = equivalentReversed(la, lm, uts, sy, c);
    const N = curve.N(sar);
    return { ...b, la, lm, sar, N, d: Number.isFinite(N) ? b.n / N : 0, yields: la + Math.abs(lm) > sy, static: la + Math.max(lm, 0) >= uts };
  });
  const D = rows.reduce((s, r) => s + r.d, 0);
  return { rows, D, lives: D > 0 ? 1 / D : Infinity };
}

/**
 * Strain-life (Coffin–Manson–Basquin): strain amplitude at 2N reversals, the sum of an elastic part
 * (σ'f/E)(2N)^b and a plastic part ε'f(2N)^c.
 */
export const strainAmplitude = (twoN: number, sfOverE: number, b: number, ef: number, c: number) =>
  sfOverE * Math.pow(twoN, b) + ef * Math.pow(twoN, c);

/** Transition life 2N_t, where the elastic and plastic strains are equal: shorter lives are plasticity-driven. */
export const transitionReversals = (sfOverE: number, b: number, ef: number, c: number) => Math.pow(ef / sfOverE, 1 / (b - c));

/** Neuber's rule at a notch: local σ·ε equals that of the elastic notch stress, (K_t·S)²/E. */
export const neuberProduct = (kt: number, s: number, e: number) => (kt * s) ** 2 / e;
