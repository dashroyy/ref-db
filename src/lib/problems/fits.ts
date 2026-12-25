// Problems for Fits & limits (drawing/fits-and-limits). The answers come from src/lib/fits.ts.
import { clearanceShift, isoFit } from '../fits.ts';
import { grid, num, pick, until, type Problem } from './core.ts';

const MICRON = [{ u: 'µm', k: 1 }, { u: 'mm', k: 1000 }, { u: 'in', k: 25400 }];
const dev = (x: number) => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : '0');
const br = (x: number) => (x < 0 ? `(−${-x})` : `${x}`);

interface Fit { d: number; H: number; s: string; g: number }
const fit = (v: Fit) => isoFit(v.d, 'H', v.H, v.s, v.g);
const loose: Problem<Fit> = {
  id: 'clearance', title: 'How loose can it be?', name: 'Largest clearance', units: MICRON, tol: { abs: 0.6 },
  draw: (r) => ({ d: pick(r, [20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200]), ...pick(r, [{ H: 7, s: 'g', g: 6 }, { H: 8, s: 'f', g: 7 }, { H: 7, s: 'f', g: 7 }, { H: 8, s: 'e', g: 8 }, { H: 9, s: 'd', g: 9 }]) }),
  text: (v) => { const f = fit(v); return `A guide piston runs in a bore of ⌀${v.d} H${v.H}/${v.s}${v.g}. The tables of ISO 286 give these limits, in µm from the nominal size: the hole ${dev(f.hole.ES)} and ${dev(f.hole.EI)}, the shaft ${dev(f.shaft.es)} and ${dev(f.shaft.ei)}. The clearance decides how much the piston can tilt.`; },
  ask: 'What is the largest clearance, on the diameter, that two good parts can have?',
  answer: (v) => fit(v).cMax * 1000,
  slips: [
    { at: (v) => fit(v).cMin * 1000, say: 'That is the smallest clearance. The largest one has the largest hole and the smallest shaft.' },
    { at: (v) => fit(v).hole.ES - fit(v).shaft.es, say: 'That is the largest hole with the largest shaft. Take the smallest shaft.' },
    { at: (v) => fit(v).hole.ES + fit(v).shaft.ei, say: 'Watch the sign. The shaft is below the nominal size, so its distance adds to the clearance.' },
    { at: (v) => fit(v).cMax * 500, say: 'That is the clearance on one side. The question is the clearance on the diameter.' },
  ],
  hint: 'The clearance is the hole minus the shaft. It is largest with the largest hole and the smallest shaft.',
  steps: [
    { say: 'The largest hole minus the smallest shaft. The nominal size cancels.', tex: 'c_{max} = ES - ei', work: (v) => { const f = fit(v); return `${f.hole.ES} − ${br(f.shaft.ei)} = ${num(f.cMax * 1000)} µm`; } },
  ],
};

const ALU = 23.4e-6, STEEL = 11.5e-6;
interface Hot { d: number; H: number; s: string; g: number; T: number }
const hotGap = (v: Hot) => (fit(v).cMin + clearanceShift(v.d, ALU, STEEL, v.T)) * 1000;
const hot: Problem<Hot> = {
  id: 'hot-piston', title: 'An aluminium piston gets warm', name: 'Smallest clearance', units: MICRON, tol: { abs: 1 },
  draw: (r) => until(r, () => ({ d: pick(r, [25, 32, 40, 50, 63, 80, 100]), ...pick(r, [{ H: 8, s: 'e', g: 8 }, { H: 9, s: 'd', g: 9 }]), T: grid(r, 40, 120, 5) }), (v) => hotGap(v) > 8 && clearanceShift(v.d, ALU, STEEL, v.T) < -0.008),
  text: (v) => `An aluminium piston runs in a steel cylinder of ⌀${v.d} H${v.H}/${v.s}${v.g}. At 20 °C the smallest clearance is ${num(fit(v).cMin * 1000)} µm. In service both parts are at ${v.T} °C. The expansion coefficient is 23.4 × 10⁻⁶ per kelvin for the aluminium and 11.5 × 10⁻⁶ for the steel.`,
  ask: 'What is the smallest clearance, on the diameter, at the service temperature?',
  answer: hotGap,
  slips: [
    { at: (v) => (fit(v).cMin - clearanceShift(v.d, ALU, STEEL, v.T)) * 1000, say: 'Think about which part grows more. The aluminium is inside, so the clearance gets smaller.' },
    { at: (v) => (fit(v).cMin + clearanceShift(v.d, ALU, STEEL, v.T + 20)) * 1000, say: 'You used the temperature itself. Only the difference from 20 °C counts.' },
    { at: (v) => (fit(v).cMin + clearanceShift(v.d, ALU, 0, v.T)) * 1000, say: 'The cylinder grows too. Use the difference of the two coefficients.' },
    { at: (v) => -clearanceShift(v.d, ALU, STEEL, v.T) * 1000, say: 'That is how much clearance is lost. The question is what is left.' },
  ],
  hint: 'Both parts grow from 20 °C. The clearance loses d·(α<sub>shaft</sub> − α<sub>hole</sub>)·(T − 20).',
  steps: [
    { say: 'The temperature difference from 20 °C:', tex: 'T - 20', work: (v) => `${v.T} − 20 = ${v.T - 20} K` },
    { say: 'The clearance changes with the difference of the two coefficients. One thousandth of a mm is 1 µm.', tex: '\\Delta c = -\\,d\\,(\\alpha_{shaft} - \\alpha_{hole})\\,(T - 20)', work: (v) => `−${v.d} × (23.4 − 11.5) × ${v.T - 20} ÷ 1000 = ${num(clearanceShift(v.d, ALU, STEEL, v.T) * 1000)} µm` },
    { say: 'What is left:', tex: 'c = c_{20} + \\Delta c', work: (v) => `${num(fit(v).cMin * 1000)} − ${num(-clearanceShift(v.d, ALU, STEEL, v.T) * 1000)} = ${num(hotGap(v))} µm` },
  ],
};

interface Oven { d: number; s: string; c: number; alu: boolean }
const alpha = (v: Oven) => (v.alu ? ALU : STEEL);
const tight = (v: Oven) => -isoFit(v.d, 'H', 7, v.s, 6).cMin; // mm, the largest interference
const oven: Problem<Oven> = {
  id: 'shrink-fit', title: 'The oven for a shrink fit', name: 'Temperature of the ring', units: [{ u: '°C' }], tol: { rel: 0.02 },
  draw: (r) => until(r, () => ({ d: pick(r, [50, 63, 80, 100, 125, 160, 200, 250]), s: pick(r, ['p', 'r', 's']), c: pick(r, [0.03, 0.04, 0.05, 0.06, 0.08, 0.1]), alu: r() < 0.4 }), (v) => { const T = oven.answer(v); return T > 60 && T < 220; }),
  text: (v) => `You shrink ${v.alu ? 'an aluminium' : 'a steel'} ring onto a shaft of ⌀${v.d} H7/${v.s}6. The largest interference of this fit is ${num(tight(v) * 1000)} µm. To slide the ring on without a fight, you want ${num(v.c * 1000)} µm of clearance when it is hot. The shaft stays at 20 °C. The expansion coefficient of the ring is ${v.alu ? '23.4' : '11.5'} × 10⁻⁶ per kelvin.`,
  ask: 'To which temperature must the oven heat the ring, at the least?',
  answer: (v) => 20 + (tight(v) + v.c) / (alpha(v) * v.d),
  slips: [
    { at: (v) => (tight(v) + v.c) / (alpha(v) * v.d), say: 'That is the rise in temperature. The ring starts at 20 °C.' },
    { at: (v) => 20 + tight(v) / (alpha(v) * v.d), say: 'At that temperature the ring only just touches. It also needs the clearance to slide on.' },
    { at: (v) => 20 + (tight(v) + v.c) / (alpha(v) * v.d) / 2, say: 'That is half of the rise. The interference and the growth are both on the diameter.' },
  ],
  hint: 'The hole must grow by the interference and the clearance together. A heated ring grows on its bore by α·d for each kelvin.',
  steps: [
    { say: 'How much the bore must grow:', tex: '\\delta_{max} + c', work: (v) => `${num(tight(v) * 1000)} + ${num(v.c * 1000)} = ${num((tight(v) + v.c) * 1000)} µm` },
    { say: 'The rise in temperature that does this. With d in mm and α in millionths per kelvin, multiply the micrometres by 1000.', tex: '\\Delta T = \\frac{\\delta_{max} + c}{\\alpha\\,d}', work: (v) => `${num((tight(v) + v.c) * 1000)} × 1000 ÷ (${v.alu ? '23.4' : '11.5'} × ${v.d}) = ${num(oven.answer(v) - 20)} K` },
    { say: 'From 20 °C:', tex: 'T = 20 + \\Delta T', work: (v) => `20 + ${num(oven.answer(v) - 20)} = ${num(oven.answer(v))} °C` },
  ],
};

export const problems = () => [loose, hot, oven];
