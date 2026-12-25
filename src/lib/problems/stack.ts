// Problems for Tolerance stack (drawing/tolerance-stack). The answers come from src/lib/stack.ts.
import { allocate, linearStack } from '../stack.ts';
import { SMALL, dec, grid, near, num, pick, until, type Problem } from './core.ts';

const TOLS = [0.05, 0.06, 0.08, 0.1, 0.12, 0.15] as const;
interface Gap { H: number; h: number; B: number; b: number; S: number; s: number; }
const stack = (v: Gap) => linearStack([
  { name: 'housing', sens: 1, lo: v.H - v.h, hi: v.H + v.h }, { name: 'bearing', sens: -1, lo: v.B - v.b, hi: v.B + v.b },
  { name: 'spacer', sens: -1, lo: v.S - v.s, hi: v.S + v.s }, { name: 'bearing', sens: -1, lo: v.B - v.b, hi: v.B + v.b }]);
const gap: Problem<Gap> = {
  id: 'worst-case', title: 'Does the cover always close?', name: 'Smallest gap', units: SMALL, tol: { abs: 0.003 },
  draw: (r) => until(r, () => { const B = grid(r, 9, 20, 1), S = grid(r, 10, 40, 0.5); return { B, S, H: Number((2 * B + S + grid(r, 0.4, 0.9, 0.05)).toFixed(2)), h: pick(r, TOLS), b: pick(r, [0.03, 0.05, 0.06]), s: pick(r, TOLS) }; }, (v) => {
    const x = stack(v); return x.wcMin > 0.03 && Math.abs(x.wcMin - (x.nominal - v.h - v.b - v.s)) > 0.01;
  }),
  text: (v) => `A shaft runs in two equal bearings with a spacer between them, in one housing bore. The cover closes the bore, and it must not press on the outer bearing. The housing is ${dec(v.H, 2)} ± ${dec(v.h, 2)} mm deep. Each bearing is ${dec(v.B, 2)} ± ${dec(v.b, 2)} mm wide, and the spacer is ${dec(v.S, 2)} ± ${dec(v.s, 2)} mm long.`,
  ask: 'What is the smallest gap between the outer bearing and the cover, in the worst case?',
  answer: (v) => stack(v).wcMin,
  slips: [
    { at: (v) => stack(v).nominal, say: 'That is the nominal gap. In the worst case, all the tolerances work against you together.' },
    { at: (v) => stack(v).rssMin, say: 'That is the low end by RSS. The worst case adds the tolerances themselves.' },
    { at: (v) => stack(v).wcMax, say: 'That is the largest gap. The smallest one has the shallow housing and the long parts.' },
    { at: (v) => stack(v).nominal - v.h - v.b - v.s, say: 'There are two bearings, so their tolerance counts two times.' },
  ],
  hint: 'Take the housing as shallow as its tolerance permits, and each part as long as its tolerance permits.',
  steps: [
    { say: 'The nominal gap:', tex: 'g = H - 2B - S', work: (v) => `${dec(v.H, 2)} − 2 × ${dec(v.B, 2)} − ${dec(v.S, 2)} = ${num(stack(v).nominal)} mm` },
    { say: 'The worst case adds all the half-tolerances:', tex: 't_{WC} = \\sum |s_i|\\,t_i', work: (v) => `${dec(v.h, 2)} + 2 × ${dec(v.b, 2)} + ${dec(v.s, 2)} = ${num(stack(v).wc)} mm` },
    { say: 'The smallest gap:', tex: 'g_{min} = g - t_{WC}', work: (v) => `${num(stack(v).nominal)} − ${num(stack(v).wc)} = ${num(stack(v).wcMin)} mm` },
  ],
};

interface Pack { n: number; t: number; h: number }
const pack = (v: Pack) => linearStack([{ name: 'frame', sens: 1, lo: -v.h, hi: v.h }, ...Array.from({ length: v.n }, () => ({ name: 'plate', sens: -1, lo: -v.t, hi: v.t }))]);
const plates: Problem<Pack> = {
  id: 'rss', title: 'A pack of plates', name: 'RSS band, ±', units: SMALL, tol: { rel: 0.02 },
  draw: (r) => ({ n: grid(r, 5, 12, 1), t: pick(r, [0.03, 0.04, 0.05, 0.06, 0.08, 0.1]), h: pick(r, [0.1, 0.12, 0.15, 0.2, 0.25]) }),
  text: (v) => `A press frame holds a pack of ${v.n} plates. The opening of the frame has a tolerance of ± ${dec(v.h, 2)} mm, and each plate has a thickness tolerance of ± ${dec(v.t, 2)} mm. You make some thousand of them, so you accept a statistical stack. The parts are independent, normal and centred.`,
  ask: 'What is the ± band of the gap by RSS?',
  answer: (v) => pack(v).rss,
  slips: [
    { at: (v) => pack(v).wc, say: 'That is the worst case, the plain sum. RSS adds the squares and takes the root.' },
    { at: (v) => Math.hypot(v.h, v.t), say: 'That counts one plate. Each plate is a contributor of its own.' },
    { at: (v) => Math.hypot(v.h, v.n * v.t), say: 'You added the plates as a plain sum first. Each plate goes into the sum of the squares by itself.' },
    { at: (v) => pack(v).sigma, say: 'That is one standard deviation. The RSS band is three of them.' },
    { at: (v) => 2 * pack(v).rss, say: 'That is the full width of the band. The question is the ± value, half of it.' },
  ],
  hint: 'Square each half-tolerance, add the squares, and take the root. Each plate counts by itself.',
  steps: [
    { say: 'The plates: one square for each of them.', tex: 'n\\,t_p^2', work: (v) => `${v.n} × ${dec(v.t, 2)}<sup>2</sup> = ${num(v.n * v.t ** 2)} mm²` },
    { say: 'With the frame, and the root of the sum:', tex: 't_{RSS} = \\sqrt{\\textstyle\\sum (s_i t_i)^2}', work: (v) => `√(${dec(v.h, 2)}<sup>2</sup> + ${num(v.n * v.t ** 2)}) = ${num(pack(v).rss)} mm` },
  ],
};

interface Share { T: number; b: number; n: number }
const shared = (v: Share) => allocate([{ name: 'bought', sens: 1, half: v.b, mean: 10, locked: true }, ...Array.from({ length: v.n }, () => ({ name: 'made', sens: 1, half: 0.1, mean: 10 }))], v.T, 'wc', 'equal');
const share: Problem<Share> = {
  id: 'allocate', title: 'Sharing out the tolerance', name: 'Tolerance of each part, ±', units: SMALL, tol: { rel: 0.02 },
  draw: (r) => until(r, () => ({ T: grid(r, 0.2, 0.5, 0.05), b: grid(r, 0.05, 0.13, 0.01), n: grid(r, 3, 6, 1) }), (v) => v.T - v.b > 0.09 && !near(v.T / (v.n + 1), (v.T - v.b) / v.n, 0.06)),
  text: (v) => `A seal needs its gap within ± ${dec(v.T, 2)} mm, for every assembly. ${['Three', 'Four', 'Five', 'Six'][v.n - 3]} machined lengths and one bought ring are in the stack, all with a sensitivity of 1. The maker of the ring gives ± ${dec(v.b, 2)} mm, and you cannot change that. The machined lengths get equal tolerances.`,
  ask: 'Which ± tolerance can each machined length have, in the worst case?',
  answer: (v) => shared(v).rows[1].newHalf,
  slips: [
    { at: (v) => v.T / v.n, say: 'The bought ring uses a part of the band too. Take it off first.' },
    { at: (v) => v.T / (v.n + 1), say: 'You shared the band among all the parts. The ring keeps its own tolerance, and only the rest is yours to share.' },
    { at: (v) => (2 * (v.T - v.b)) / v.n, say: 'That is the full width. The question is the ± value, half of it.' },
    { at: (v) => Math.sqrt(v.T ** 2 - v.b ** 2) / Math.sqrt(v.n), say: 'That is a statistical share (RSS). For every assembly, use the worst case.' },
  ],
  hint: 'The ring takes its part of the band first. Share what is left equally.',
  steps: [
    { say: 'What is left for the machined lengths:', tex: 'T_\\text{free} = T - t_\\text{ring}', work: (v) => `${dec(v.T, 2)} − ${dec(v.b, 2)} = ${num(v.T - v.b)} mm` },
    { say: 'Equal shares, as a plain sum:', tex: 't = \\frac{T_\\text{free}}{n}', work: (v) => `${num(v.T - v.b)} ÷ ${v.n} = ${num(share.answer(v))} mm` },
  ],
};

export const problems = () => [gap, plates, share];
