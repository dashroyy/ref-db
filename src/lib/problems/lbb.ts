// Problems for Leak before break (verify/leak-before-break). The answers come from src/lib/lbb.ts.
import { folias, irwinCritical, throughFailStress } from '../lbb.ts';
import { tThin } from '../pv.ts';
import { LENGTH, STRESS, grid, near, num, pick, until, type Problem } from './core.ts';

interface Plate { s: number; k: number }
const plate: Problem<Plate> = {
  id: 'through-crack', title: 'How long a crack can be', name: 'Crack length, tip to tip', units: LENGTH, tol: { rel: 0.02 },
  draw: (r) => until(r, () => ({ s: grid(r, 300, 900, 25), k: grid(r, 50, 120, 5) }), (v) => irwinCritical(v.s, v.k) > 1 && irwinCritical(v.s, v.k) < 40),
  text: (v) => `The wide, flat side of a test chamber carries a membrane stress of ${v.s} MPa. Its steel has a fracture toughness K<sub>IC</sub> of ${v.k} MPa√m. You find a crack that goes through the wall, and you want to know if it stays where it is.`,
  ask: 'How long can a through crack be, from tip to tip, before it runs?',
  answer: (v) => 2 * irwinCritical(v.s, v.k),
  slips: [
    { at: (v) => irwinCritical(v.s, v.k), say: 'That is the half-length c. The question is the length from tip to tip, 2c.' },
    { at: (v) => 2 * Math.PI * irwinCritical(v.s, v.k), say: 'The π is missing: K = σ√(πc).' },
    { at: (v) => 4 * irwinCritical(v.s, v.k), say: 'That is two times too long. The formula gives c, and the crack is 2c long.' },
  ],
  hint: 'For a through crack in a flat plate, K = σ√(πc), with c half of the crack length. The crack runs when K gets to K<sub>IC</sub>. With MPa and MPa√m, c comes out in metres.',
  steps: [
    { say: 'Set K to the toughness and solve for the half-length. It comes out in metres, so multiply by 1000.', tex: 'c = \\frac{1}{\\pi}\\left(\\frac{K_{IC}}{\\sigma}\\right)^2', work: (v) => `1000 ÷ π × (${v.k} ÷ ${v.s})<sup>2</sup> = ${num(irwinCritical(v.s, v.k))} mm` },
    { say: 'From tip to tip, the crack is two times as long:', tex: '2c', work: (v) => `2 × ${num(irwinCritical(v.s, v.k))} = ${num(2 * irwinCritical(v.s, v.k))} mm` },
  ],
};

interface Bulge { D: number; t: number; L: number; k: number; sy: number; su: number }
const fail = (v: Bulge) => throughFailStress(v.L / 2, v.D / 2, v.t, v.k, (v.sy + v.su) / 2);
const bulge: Problem<Bulge> = {
  id: 'bulging', title: 'A crack in a curved wall', name: 'Hoop stress', units: STRESS, tol: { rel: 0.025 },
  draw: (r) => until(r, () => { const sy = grid(r, 500, 1000, 50); return { D: grid(r, 200, 600, 50), t: grid(r, 3, 8, 0.5), L: grid(r, 20, 70, 5), k: grid(r, 70, 150, 10), sy, su: sy + pick(r, [80, 100, 120, 150]) }; }, (v) => {
    const f = fail(v);
    return f.M > 1.1 && f.M < 3 && !near(f.lefm, f.collapse, 0.08) && f.fail > 150;
  }),
  text: (v) => `A cylindrical tank has a mean diameter of ${v.D} mm and a wall of ${num(v.t)} mm. It has an axial crack through the wall, ${v.L} mm long from tip to tip. The steel has a K<sub>IC</sub> of ${v.k} MPa√m, a yield strength of ${v.sy} MPa and an ultimate strength of ${v.su} MPa.`,
  ask: 'At which hoop stress does this crack run or tear open?',
  answer: (v) => fail(v).fail,
  slips: [
    { at: (v) => Math.max(fail(v).lefm, fail(v).collapse), say: 'That is the higher of the two limits, fracture and collapse. The crack goes at the lower one.' },
    { at: (v) => Math.min(fail(v).lefm, fail(v).collapse) * fail(v).M, say: 'That is a flat plate. In a cylinder the edges bulge, and the Folias factor M makes the crack worse.' },
    { at: (v) => throughFailStress(v.L, v.D / 2, v.t, v.k, (v.sy + v.su) / 2).fail, say: 'You took the full length as c. In K, c is half of the crack length.' },
  ],
  hint: 'Work out the Folias factor M from z = (2c)²/(D·t). Then compare two limits: fracture at K<sub>IC</sub>/(M√(πc)), and collapse at the flow stress divided by M. The flow stress is the mean of the yield and the ultimate strength.',
  steps: [
    { say: 'How far the edges bulge depends on z:', tex: 'z = \\frac{(2c)^2}{D\\,t}', work: (v) => `${v.L}<sup>2</sup> ÷ (${v.D} × ${num(v.t)}) = ${num(v.L ** 2 / (v.D * v.t))}` },
    { say: 'The Folias factor:', tex: 'M = \\sqrt{1 + 0.6275\\,z - 0.003375\\,z^2}', work: (v) => { const z = num(v.L ** 2 / (v.D * v.t)); return `√(1 + 0.6275 × ${z} − 0.003375 × ${z}<sup>2</sup>) = ${num(folias(v.L / 2, v.D / 2, v.t))}`; } },
    { say: (v) => `Fracture, with c = ${num(v.L / 2)} mm in metres:`, tex: '\\sigma_1 = \\frac{K_{IC}}{M\\sqrt{\\pi c}}', work: (v) => `${v.k} ÷ (${num(fail(v).M)} × √(π × ${num(v.L / 2000)})) = ${num(fail(v).lefm)} MPa` },
    { say: 'Collapse, with the flow stress:', tex: '\\sigma_2 = \\frac{(\\sigma_y + \\sigma_\\text{UTS})/2}{M}', work: (v) => `(${v.sy} + ${v.su}) ÷ 2 ÷ ${num(fail(v).M)} = ${num(fail(v).collapse)} MPa` },
    { say: (v) => `The lower one counts. Here it is ${fail(v).mode}.`, tex: '\\sigma = \\min(\\sigma_1,\\,\\sigma_2)', work: (v) => `min(${num(fail(v).lefm)}; ${num(fail(v).collapse)}) = ${num(fail(v).fail)} MPa` },
  ],
};

interface Size { p: number; s: number; k: number }
const size: Problem<Size> = {
  id: 'size', title: 'The same case, but larger', name: 'Internal diameter', units: LENGTH, tol: { rel: 0.02 },
  draw: (r) => until(r, () => ({ p: grid(r, 6, 14, 1), s: grid(r, 500, 1200, 50), k: grid(r, 70, 120, 5) }), (v) => { const d = size.answer(v); return d > 100 && d < 1500; }),
  text: (v) => `A family of cases works at ${v.p} MPa. For each diameter the wall is chosen so that the hoop stress is ${v.s} MPa, so a larger case has a thicker wall. The steel has a K<sub>IC</sub> of ${v.k} MPa√m. By the screen of Irwin, a case leaks before it breaks if a through crack with a half-length equal to the wall is stable.`,
  ask: 'What is the largest internal diameter that still leaks before it breaks?',
  answer: (v) => (2 * irwinCritical(v.s, v.k)) / tThin(v.p, 1, v.s),
  slips: [
    { at: (v) => irwinCritical(v.s, v.k) / tThin(v.p, 1, v.s), say: 'That is the radius. The question is the diameter.' },
    { at: (v) => irwinCritical(v.s, v.k), say: 'That is the largest wall. Now find the diameter that needs this wall at the pressure.' },
    { at: (v) => (4 * irwinCritical(v.s, v.k)) / tThin(v.p, 1, v.s), say: 'You used the full crack length as the wall. The screen compares the half-length with the wall.' },
  ],
  hint: 'First find the half-length of the longest stable crack at this stress. The wall must not be thicker than that. Then t = p·r/σ gives the radius.',
  steps: [
    { say: 'The half-length of the longest stable through crack, which is also the thickest wall:', tex: 'c_\\text{crit} = \\frac{1}{\\pi}\\left(\\frac{K_{IC}}{\\sigma}\\right)^2', work: (v) => `1000 ÷ π × (${v.k} ÷ ${v.s})<sup>2</sup> = ${num(irwinCritical(v.s, v.k))} mm` },
    { say: 'The thin-wall formula gives the radius that has this wall:', tex: 'r = \\frac{\\sigma\\,t}{p}', work: (v) => `${v.s} × ${num(irwinCritical(v.s, v.k))} ÷ ${v.p} = ${num(size.answer(v) / 2)} mm` },
    { say: 'The diameter:', tex: 'D = 2\\,r', work: (v) => `2 × ${num(size.answer(v) / 2)} = ${num(size.answer(v))} mm` },
  ],
};

export const problems = () => [plate, bulge, size];
