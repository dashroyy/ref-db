// Problems for Reliability (verify/reliability). The answers come from src/lib/reliability.ts.
import { allocate, interference, trialsNeeded } from '../reliability.ts';
import { grid, near, num, pick, until, type Problem } from './core.ts';

interface Runs { R: number; C: number }
const exact = (v: Runs) => Math.log(1 - v.C / 100) / Math.log(v.R / 100);
const runs: Problem<Runs> = {
  id: 'how-many-tests', title: 'How many tests are enough?', name: 'Number of tests', units: [{ u: '' }], tol: { abs: 0.01 },
  draw: (r) => ({ R: pick(r, [90, 92, 94, 95, 96, 97, 98, 99, 99.5]), C: pick(r, [80, 85, 90, 95]) }),
  text: (v) => `A valve that opens once must work with a reliability of ${v.R}%. The customer asks you to show this by tests, at a confidence of ${v.C}%. Each test uses up one valve, and it either opens or does not.`,
  ask: 'How many valves must open, with no failure, to show it?',
  answer: (v) => trialsNeeded(v.R / 100, v.C / 100),
  slips: [
    { at: exact, say: 'Round up. A part of a test does not count, and one test less does not reach the confidence.' },
    { at: (v) => Math.ceil(1 / (1 - v.R / 100) - 1e-9), say: 'That is how often a failure comes on average. A run of that length often passes by luck, so the confidence is much lower.' },
    { at: (v) => Math.ceil(Math.log(1 - v.R / 100) / Math.log(v.C / 100)), say: 'You exchanged the reliability and the confidence.' },
  ],
  hint: 'A valve with exactly this reliability passes n tests with the probability R<sup>n</sup>. That must not be more than 1 − C.',
  steps: [
    { say: 'The probability to pass by luck must not be more than 1 − C:', tex: 'R^{\\,n} \\le 1 - C', work: (v) => `1 − ${num(v.C / 100)} = ${num(1 - v.C / 100)}` },
    { say: 'Solve for n:', tex: 'n = \\frac{\\ln(1 - C)}{\\ln R}', work: (v) => `ln(${num(1 - v.C / 100)}) ÷ ln(${num(v.R / 100)}) = ${num(exact(v), 5)}` },
    { say: 'Round up to whole tests:', work: (v) => `ceil(${num(exact(v), 5)}) = ${num(runs.answer(v))} tests` },
  ],
};

interface Margin { L: number; vl: number; S: number; vs: number }
const ln = (v: number) => Math.sqrt(Math.log(1 + (v / 100) ** 2)), med = (m: number, v: number) => m / Math.sqrt(1 + (v / 100) ** 2);
const margin: Problem<Margin> = {
  id: 'beta', title: 'Load and strength, both with scatter', name: 'Reliability index β', units: [{ u: '' }], tol: { rel: 0.04 },
  draw: (r) => until(r, () => ({ L: grid(r, 8, 20, 0.5), vl: grid(r, 3, 10, 1), S: grid(r, 11, 32, 0.5), vs: grid(r, 4, 12, 1) }), (v) => { const b = margin.answer(v); return v.S / v.L > 1.2 && v.S / v.L < 1.7 && b > 1.5 && b < 5 && margin.slips.every((s) => !near(s.at(v), b, 0.06)) && !near(Math.log(v.S / v.L) / Math.hypot(v.vl, v.vs) * 100, b, 0) && near((Math.log(v.S / v.L) / Math.hypot(v.vl, v.vs)) * 100, b, 0.035); }),
  text: (v) => `Burst tests on a series of small gas bottles give a mean burst pressure of ${num(v.S)} MPa with a scatter (coefficient of variation) of ${v.vs}%. In service, the highest pressure of each bottle has a mean of ${num(v.L)} MPa and a scatter of ${v.vl}%. Take both as lognormal.`,
  ask: 'What is the reliability index β of a bottle against burst?',
  answer: (v) => interference(v.L, v.vl / 100, v.S, v.vs / 100, 'lognormal').beta,
  also: [(v) => Math.log(v.S / v.L) / Math.hypot(v.vl / 100, v.vs / 100)],
  slips: [
    { at: (v) => v.S / v.L, say: 'That is the ratio of the means. β also asks how large the scatter is.' },
    { at: (v) => Math.log(v.S / v.L) / ((v.vl + v.vs) / 100), say: 'The two scatters do not add up directly: take the root of the sum of their squares.' },
    { at: (v) => Math.log10(v.S / v.L) / Math.hypot(v.vl / 100, v.vs / 100), say: 'Use the natural logarithm, not the one to the base 10.' },
  ],
  hint: 'β is ln(S/L) of the medians, divided by the root of the sum of the squares of the two scatters. For a small scatter, σ<sub>ln</sub> is almost equal to the coefficient of variation, and the median almost equal to the mean.',
  steps: [
    { say: 'The scatter of the logarithm of the load. It is almost equal to the coefficient of variation.', tex: '\\sigma_{\\ln L} = \\sqrt{\\ln(1 + V_L^2)}', work: (v) => `√(ln(1 + ${num(v.vl / 100)}<sup>2</sup>)) = ${num(ln(v.vl))}` },
    { say: 'The same for the burst pressure:', tex: '\\sigma_{\\ln S} = \\sqrt{\\ln(1 + V_S^2)}', work: (v) => `√(ln(1 + ${num(v.vs / 100)}<sup>2</sup>)) = ${num(ln(v.vs))}` },
    { say: 'The median of the load is a little below its mean:', tex: '\\tilde L = \\frac{L}{\\sqrt{1 + V_L^2}}', work: (v) => `${num(v.L)} ÷ √(1 + ${num(v.vl / 100)}<sup>2</sup>) = ${num(med(v.L, v.vl), 5)} MPa` },
    { say: 'And the median of the burst pressure:', tex: '\\tilde S = \\frac{S}{\\sqrt{1 + V_S^2}}', work: (v) => `${num(v.S)} ÷ √(1 + ${num(v.vs / 100)}<sup>2</sup>) = ${num(med(v.S, v.vs), 5)} MPa` },
    { say: 'The distance between the two, in standard deviations:', tex: '\\beta = \\frac{\\ln(\\tilde S / \\tilde L)}{\\sqrt{\\sigma_{\\ln S}^2 + \\sigma_{\\ln L}^2}}', work: (v) => `ln(${num(med(v.S, v.vs), 5)} ÷ ${num(med(v.L, v.vl), 5)}) ÷ √(${num(ln(v.vs))}<sup>2</sup> + ${num(ln(v.vl))}<sup>2</sup>) = ${num(margin.answer(v))}` },
  ],
};

interface Chain { R: number; m: number }
const chain: Problem<Chain> = {
  id: 'share', title: 'A chain with equal links', name: 'Chance of failure of one mode', units: [{ u: '%', k: 1 }, { u: 'as a fraction', k: 100 }], tol: { rel: 0.03 },
  draw: (r) => ({ R: pick(r, [95, 96, 97, 98, 99, 99.5, 99.9]), m: grid(r, 4, 12, 1) }),
  text: (v) => `A release mechanism must work with a reliability of ${v.R}%. The failure analysis lists ${v.m} critical failure modes, which are independent of each other. The mechanism works only if none of them occurs. You give each mode the same share.`,
  ask: 'What is the highest chance of failure that each mode can have?',
  answer: (v) => (1 - allocate(v.R / 100, v.m)) * 100,
  also: [(v) => (100 - v.R) / v.m],
  slips: [
    { at: (v) => 100 - v.R, say: 'That is the chance of failure of the full mechanism. Each mode can have only a share of it.' },
    { at: (v) => allocate(v.R / 100, v.m) * 100, say: 'That is the reliability that each mode needs. The question is its chance of failure, the rest to 100%.' },
    { at: (v) => (1 - (v.R / 100) ** v.m) * 100, say: 'That is a chain of mechanisms as good as this one. Here the full chain has this reliability, so take the root.' },
  ],
  hint: 'The reliabilities of the modes multiply. With m equal modes, each needs the m-th root of the total.',
  steps: [
    { say: 'The reliability that each mode needs:', tex: 'R_1 = R^{1/m}', work: (v) => `${num(v.R / 100)}<sup>1 ÷ ${v.m}</sup> = ${num(allocate(v.R / 100, v.m), 7)}` },
    { say: 'The rest to 1 is the chance of failure, here in per cent:', tex: 'P_1 = 1 - R_1', work: (v) => `(1 − ${num(allocate(v.R / 100, v.m), 7)}) × 100 = ${num(chain.answer(v))} %` },
  ],
};

export const problems = () => [runs, margin, chain];
