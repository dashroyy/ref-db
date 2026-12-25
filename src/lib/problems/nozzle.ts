// Problems for Nozzle design (motor/nozzle). The answers come from src/lib/nozzle.ts, and the pressure balance from src/lib/ballistics.ts.
import { machFromArea, nozzlePoint, pressureRatio } from '../nozzle.ts';
import { equilibriumPressure } from '../ballistics.ts';
import { FORCE, dec, grid, num, pick, until, type Problem } from './core.ts';

const SEA = 0.101325; // MPa
interface Exit { pc: number; eps: number; g: number }
const mach = (v: Exit) => Math.round(machFromArea(v.eps, v.g) * 1000) / 1000;
const core = (v: Exit) => 1 + ((v.g - 1) / 2) * mach(v) ** 2;
const exit: Problem<Exit> = {
  id: 'exit-pressure', title: 'The pressure at the exit', name: 'Exit pressure', units: [{ u: 'kPa', k: 1 }, { u: 'MPa', k: 1000 }, { u: 'bar', k: 100 }, { u: 'psi', k: 6.89476 }, { u: 'kN', of: 'a force' }], tol: { rel: 0.03 },
  draw: (r) => ({ pc: grid(r, 4, 12, 0.5), eps: grid(r, 4, 20, 1), g: pick(r, [1.15, 1.18, 1.2, 1.22, 1.25]) }),
  text: (v) => `A nozzle has an area ratio of ${v.eps}. The tables give an exit Mach number of ${num(mach(v))} for it, with a ratio of specific heats γ of ${v.g}. The chamber pressure is ${num(v.pc)} MPa. You want to compare the exit pressure with the air outside.`,
  ask: 'What is the pressure of the gas at the exit plane?',
  answer: (v) => v.pc * 1000 * pressureRatio(mach(v), v.g),
  slips: [
    { at: (v) => v.pc * 1000 * core(v) ** (-1 / (v.g - 1)), say: 'That is the exponent for the density. For the pressure it is γ/(γ − 1).' },
    { at: (v) => v.pc * 1000 * (1 + (v.g - 1) * mach(v) ** 2) ** (-v.g / (v.g - 1)), say: 'A factor of one half is missing: 1 + (γ − 1)/2 · M².' },
    { at: (v) => (v.pc * 1000) / v.eps, say: 'The pressure does not fall with the area alone. Use the Mach number at the exit.' },
  ],
  hint: 'The Mach number at the exit gives the ratio of the exit pressure to the chamber pressure. The second formula of “The exit cone” on this page does it.',
  steps: [
    { say: 'The term in the brackets:', tex: '1 + \\frac{\\gamma-1}{2}M_e^2', work: (v) => `1 + (${v.g} − 1) ÷ 2 × ${num(mach(v))}<sup>2</sup> = ${num(core(v), 5)}` },
    { say: 'The exponent:', tex: '\\frac{\\gamma}{\\gamma-1}', work: (v) => `${v.g} ÷ (${v.g} − 1) = ${num(v.g / (v.g - 1), 5)}` },
    { say: (v) => `The exit pressure, with ${num(v.pc)} MPa in the chamber:`, tex: 'p_e = p_c\\left(1 + \\frac{\\gamma-1}{2}M_e^2\\right)^{-\\frac{\\gamma}{\\gamma-1}}', work: (v) => `${num(v.pc * 1000)} × ${num(core(v), 5)}<sup>−${num(v.g / (v.g - 1), 5)}</sup> = ${num(exit.answer(v))} kPa` },
  ],
};

interface High { dt: number; eps: number; pc: number }
const point = (v: High) => nozzlePoint({ pc: v.pc, dt: v.dt, eps: v.eps, g: 1.2, pa: SEA, thetaDeg: 15 });
const shown = (v: High) => Math.round(point(v).thrust / 100) / 10; // kN, as the text gives it
const high: Problem<High> = {
  id: 'altitude', title: 'From the test stand to space', name: 'Thrust in vacuum', units: FORCE, tol: { rel: 0.01 },
  draw: (r) => until(r, () => ({ dt: grid(r, 30, 90, 5), eps: grid(r, 6, 20, 1), pc: grid(r, 4, 9, 0.5) }), (v) => { const p = point(v), gain = (p.thrustVac - p.thrust) / p.thrust; return p.jet.state === 'full' && gain > 0.045; }),
  text: (v) => `On a test stand at sea level, where the air has 101.3 kPa, a motor gives a thrust of ${num(shown(v))} kN. The throat of its nozzle has a diameter of ${v.dt} mm, the area ratio is ${v.eps}, and the jet fills the cone. The chamber pressure is the same in flight.`,
  ask: 'How large is the thrust of this motor in vacuum?',
  answer: (v) => shown(v) + (point(v).thrustVac - point(v).thrust) / 1000,
  slips: [
    { at: (v) => shown(v) + (SEA * point(v).at) / 1000, say: 'You used the throat area. The air pushes against the full exit area.' },
    { at: shown, say: 'At sea level the air pushes back on the exit plane. In vacuum this push is gone.' },
    { at: (v) => shown(v) - (point(v).thrustVac - point(v).thrust) / 1000, say: 'The other way round: without the air, the thrust is higher.' },
  ],
  hint: 'Only the pressure of the air on the exit plane changes. The thrust gains p<sub>a</sub> times the exit area.',
  steps: [
    { say: 'The throat area:', tex: 'A_t = \\frac{\\pi d_t^2}{4}', work: (v) => `π × ${v.dt}<sup>2</sup> ÷ 4 = ${num(point(v).at)} mm²` },
    { say: 'The exit area:', tex: 'A_e = \\varepsilon\\,A_t', work: (v) => `${v.eps} × ${num(point(v).at)} = ${num(point(v).at * v.eps)} mm²` },
    { say: 'The push of the air that is gone. One MPa on 1 mm² is 1 N.', tex: '\\Delta F = p_a\\,A_e', work: (v) => `0.1013 × ${num(point(v).at * v.eps)} ÷ 1000 = ${num((SEA * point(v).at * v.eps) / 1000)} kN` },
    { say: 'The thrust in vacuum:', tex: 'F_\\text{vac} = F + \\Delta F', work: (v) => `${num(shown(v))} + ${num((SEA * point(v).at * v.eps) / 1000)} = ${num(high.answer(v))} kN` },
  ],
};

interface Bore { d: number; e: number; n: number; pc: number }
/** The pressure balance of the library: burning area over throat area falls as the throat area grows. */
const after = (v: Bore) => { const at = (kn: number) => equilibriumPressure({ rhoP: 1800, a: 5, n: v.n, cStar: 1500, kn }); return (v.pc * at(200 * (v.d / (v.d + v.e)) ** 2)) / at(200); };
const bore: Problem<Bore> = {
  id: 'throat-size', title: 'A throat bored too large', name: 'Pressure drop', units: [{ u: 'MPa', k: 1 }, { u: 'bar', k: 0.1 }, { u: 'kPa', k: 0.001 }, { u: 'psi', k: 0.00689476 }, { u: 'mm', of: 'a length' }], tol: { rel: 0.05 },
  draw: (r) => until(r, () => ({ d: grid(r, 30, 80, 5), e: grid(r, 0.2, 0.8, 0.1), n: grid(r, 0.25, 0.5, 0.05), pc: grid(r, 5, 12, 0.5) }), (v) => v.e / v.d < 0.013),
  text: (v) => `The throat of a nozzle should be ⌀${dec(v.d, 1)} mm, but the finished part measures ⌀${dec(v.d + v.e, 1)} mm. With the right throat, the motor has a chamber pressure of ${num(v.pc)} MPa. The burn rate goes with the pressure to the power n = ${num(v.n)}. You must decide whether to use the part.`,
  ask: 'By how much is the chamber pressure lower with this throat?',
  answer: (v) => v.pc - after(v),
  also: [(v) => (v.pc * (((v.d + v.e) / v.d) ** 2 - 1)) / (1 - v.n), (v) => (v.pc * 2 * v.e) / v.d / (1 - v.n)],
  slips: [
    { at: (v) => v.pc * (1 - (v.d / (v.d + v.e)) ** 2), say: 'That is without the feedback of the burn rate. A lower pressure also makes less gas, so the pressure falls by 1/(1 − n) as much.' },
    { at: (v) => (v.pc * v.e) / v.d / (1 - v.n), say: 'You used the change of the diameter. The area changes by two times as much.' },
    { at: after, say: 'That is the new pressure. The question is by how much it is lower.' },
  ],
  hint: 'The pressure goes with the throat area to the power −1/(1 − n), and the area with the square of the diameter.',
  steps: [
    { say: 'The throat area grows by this factor:', tex: '\\frac{A_t}{A_{t0}} = \\left(\\frac{d}{d_0}\\right)^2', work: (v) => `(${dec(v.d + v.e, 1)} ÷ ${dec(v.d, 1)})<sup>2</sup> = ${num(((v.d + v.e) / v.d) ** 2, 6)}` },
    { say: 'The exponent of the pressure balance:', tex: '\\frac{1}{1-n}', work: (v) => `1 ÷ (1 − ${num(v.n)}) = ${num(1 / (1 - v.n))}` },
    { say: 'The new chamber pressure:', tex: 'p = p_0\\left(\\frac{A_t}{A_{t0}}\\right)^{-\\frac{1}{1-n}}', work: (v) => `${num(v.pc)} × ${num(((v.d + v.e) / v.d) ** 2, 6)}<sup>−${num(1 / (1 - v.n))}</sup> = ${num(after(v), 5)} MPa` },
    { say: 'The drop:', tex: '\\Delta p = p_0 - p', work: (v) => `${num(v.pc)} − ${num(after(v), 5)} = ${num(bore.answer(v))} MPa` },
  ],
};

export const problems = () => [exit, high, bore];
