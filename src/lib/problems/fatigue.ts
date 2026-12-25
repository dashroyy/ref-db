// Problems for Fatigue (fundamentals/fatigue). The answers come from src/lib/fatigue.ts.
import { baseFatigueStrength, equivalentReversed, marin, miner, proportionalFactor, snCurve, SURFACES, RELIABILITY } from '../fatigue.ts';
import { STRESS, grid, near, num, pick, until, type Problem } from './core.ts';

interface Shaft { uts: number; d: number; surface: 'machined' | 'ground'; rel: string }
const parts = (v: Shaft) => marin({ uts: v.uts, sePrime: baseFatigueStrength('steel', v.uts).se, surface: v.surface, load: 'bending', dMm: v.d, kd: 1, reliability: v.rel });
const fit = (v: Shaft) => SURFACES.find((s) => s.key === v.surface)!;
const shaft: Problem<Shaft> = {
  id: 'part-limit', title: 'From the coupon to the shaft', name: 'Endurance limit', units: STRESS, tol: { rel: 0.02 },
  draw: (r) => ({ uts: grid(r, 600, 1400, 50), d: grid(r, 15, 50, 5), surface: pick(r, ['machined', 'ground'] as const), rel: pick(r, ['90', '95', '99', '99.9']) }),
  text: (v) => `A steel shaft with a diameter of ${v.d} mm turns under a bending load, at room temperature. Its surface is ${v.surface}, and the steel has an ultimate strength of ${v.uts} MPa. You want a survival of ${v.rel}%, for which the reliability factor is ${RELIABILITY.find((x) => x.key === v.rel)!.ke}.`,
  ask: 'What is the estimated endurance limit of the shaft, away from any notch?',
  answer: (v) => parts(v).se,
  slips: [
    { at: (v) => baseFatigueStrength('steel', v.uts).se, say: 'That is the polished coupon. The factors for the surface, the size and the reliability lower it.' },
    { at: (v) => parts(v).se / parts(v).ke, say: 'That is the median. The reliability factor is missing.' },
    { at: (v) => parts(v).se / parts(v).ka, say: 'The surface factor is missing.' },
    { at: (v) => parts(v).se / parts(v).kb, say: 'The size factor is missing.' },
  ],
  hint: 'Start with half of the ultimate strength. Then multiply by the factors: k<sub>a</sub> = 4.51·S<sub>ut</sub><sup>−0.265</sup> for a machined surface or 1.58·S<sub>ut</sub><sup>−0.085</sup> for a ground one, k<sub>b</sub> = 1.24·d<sup>−0.107</sup> for bending, and the reliability factor.',
  steps: [
    { say: 'The polished coupon of a steel, up to 1400 MPa ultimate:', tex: "S'_e = 0.5\\,S_{ut}", work: (v) => `0.5 × ${v.uts} = ${num(0.5 * v.uts)} MPa` },
    { say: (v) => `The factor for a ${v.surface} surface:`, tex: 'k_a = a\\,S_{ut}^{\\,b}', work: (v) => `${fit(v).a} × ${v.uts}<sup>${num(fit(v).b)}</sup> = ${num(parts(v).ka)}` },
    { say: 'The factor for the size, in bending:', tex: 'k_b = 1.24\\,d^{-0.107}', work: (v) => `1.24 × ${v.d}<sup>−0.107</sup> = ${num(parts(v).kb)}` },
    { say: 'All the factors together:', tex: "S_e = k_a\\,k_b\\,k_e\\;S'_e", work: (v) => { const m = parts(v); return `${num(m.ka)} × ${num(m.kb)} × ${m.ke} × ${num(0.5 * v.uts)} = ${num(m.se)} MPa`; } },
  ],
};

interface Lug { lo: number; hi: number; se: number; uts: number }
const wave = (v: Lug) => ({ a: (v.hi - v.lo) / 2, m: (v.hi + v.lo) / 2 });
const lug: Problem<Lug> = {
  id: 'goodman', title: 'A load that comes and goes', name: 'Factor on the load', units: [{ u: '' }], tol: { rel: 0.02 },
  draw: (r) => until(r, () => ({ lo: grid(r, 0, 100, 20), hi: grid(r, 200, 420, 20), se: grid(r, 200, 400, 10), uts: grid(r, 800, 1300, 50) }), (v) => {
    const { a, m } = wave(v), n = proportionalFactor(a, m, v.se, v.uts, v.uts, 'goodman');
    return n > 1.15 && n < 3 && !near(v.se / equivalentReversed(a, m, v.uts, v.uts, 'goodman'), n, 0.05);
  }),
  text: (v) => `At the fillet of a lifting lug, each lift takes the local stress from ${v.lo} MPa to ${v.hi} MPa and back. The endurance limit of the finished part is ${v.se} MPa, and the steel has an ultimate strength of ${v.uts} MPa. The amplitude and the mean both grow with the load.`,
  ask: 'By which factor can the load grow before the lug no longer has an infinite life, by Goodman?',
  answer: (v) => proportionalFactor(wave(v).a, wave(v).m, v.se, v.uts, v.uts, 'goodman'),
  slips: [
    { at: (v) => v.se / equivalentReversed(wave(v).a, wave(v).m, v.uts, v.uts, 'goodman'), say: 'That factor holds the mean stress constant. Here the mean grows with the load too.' },
    { at: (v) => v.se / wave(v).a, say: 'That leaves out the mean stress, which costs a part of the strength.' },
    { at: (v) => 1 / (v.hi / v.se + wave(v).m / v.uts), say: 'You took the highest stress as the amplitude. The amplitude is half of the difference between the highest and the lowest stress.' },
  ],
  hint: 'Find the amplitude and the mean of the stress first. Then add the two parts of the strength that they use: 1/n = σ<sub>a</sub>/S<sub>e</sub> + σ<sub>m</sub>/S<sub>ut</sub>.',
  steps: [
    { say: 'The amplitude is half of the difference:', tex: '\\sigma_a = \\frac{\\sigma_\\text{max} - \\sigma_\\text{min}}{2}', work: (v) => `(${v.hi} − ${v.lo}) ÷ 2 = ${num(wave(v).a)} MPa` },
    { say: 'The mean is half of the sum:', tex: '\\sigma_m = \\frac{\\sigma_\\text{max} + \\sigma_\\text{min}}{2}', work: (v) => `(${v.hi} + ${v.lo}) ÷ 2 = ${num(wave(v).m)} MPa` },
    { say: 'Goodman, with the two growing together:', tex: 'n = \\frac{1}{\\sigma_a/S_e + \\sigma_m/S_{ut}}', work: (v) => `1 ÷ (${num(wave(v).a)} ÷ ${v.se} + ${num(wave(v).m)} ÷ ${v.uts}) = ${num(lug.answer(v))}` },
  ],
};

interface Weeks { n1: number; n2: number; N1: number; N2: number }
/** Miner's sum of the library for one week, with the two lives read from the S-N curve. */
const week = (v: Weeks) => miner([{ sa: 2, sm: 0, n: v.n1 }, { sa: 1, sm: 0, n: v.n2 }], 1, 1e9, 1e9, 'goodman', { ...snCurve(1000, 400, 1e6, true), N: (s) => (s === 2 ? v.N1 : v.N2) });
const weeks: Problem<Weeks> = {
  id: 'miner', title: 'Two jobs for one arm', name: 'Life', units: [{ u: 'weeks', k: 1 }, { u: 'days', k: 1 / 7 }, { u: 'years', k: 52.18 }, { u: 'cycles', of: 'a number of loads' }], tol: { rel: 0.02 },
  draw: (r) => until(r, () => ({ n1: grid(r, 100, 900, 50), n2: grid(r, 4000, 20000, 500), N1: grid(r, 20000, 90000, 5000), N2: grid(r, 400000, 2000000, 100000) }), (v) => {
    const a = v.n1 / v.N1, b = v.n2 / v.N2;
    return a / b > 0.3 && a / b < 3;
  }),
  text: (v) => `Each week, the arm of a test rig takes ${num(v.n1)} cycles of a high load and ${num(v.n2)} cycles of a low load. The S-N curve of the arm gives a life of ${num(v.N1)} cycles at the high load and ${num(v.N2)} cycles at the low load.`,
  ask: 'After how many weeks does Miner’s rule predict a failure?',
  answer: (v) => week(v).lives,
  slips: [
    { at: (v) => v.N1 / v.n1, say: 'That counts the high load only. The low load uses a part of the life too.' },
    { at: (v) => v.N2 / v.n2, say: 'That counts the low load only. The high load uses a part of the life too.' },
    { at: (v) => (v.N1 + v.N2) / (v.n1 + v.n2), say: 'The lives do not add up. Add the share of the life that each load uses in a week.' },
    { at: (v) => week(v).D, say: 'That is the damage of one week. The life is the number of weeks until the sum is 1.' },
  ],
  hint: 'Each load uses the share n/N of the life in a week. Failure is predicted when the shares add up to 1.',
  steps: [
    { say: 'The share of the life that the high load uses in a week:', tex: 'D_1 = \\frac{n_1}{N_1}', work: (v) => `${num(v.n1)} ÷ ${num(v.N1)} = ${num(v.n1 / v.N1)}` },
    { say: 'The share of the low load:', tex: 'D_2 = \\frac{n_2}{N_2}', work: (v) => `${num(v.n2)} ÷ ${num(v.N2)} = ${num(v.n2 / v.N2)}` },
    { say: 'The number of weeks until the sum is 1:', tex: '\\frac{1}{D_1 + D_2}', work: (v) => `1 ÷ (${num(v.n1 / v.N1)} + ${num(v.n2 / v.N2)}) = ${num(week(v).lives)} weeks` },
  ],
};

export const problems = () => [shaft, lug, weeks];
