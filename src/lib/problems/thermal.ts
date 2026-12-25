// Problems for Transient thermal (motor/transient-thermal). The answers come from src/lib/thermal.ts.
import { biot, lumpedTimeTo, timeConstant, type Mat } from '../thermal.ts';
import { LENGTH, grid, num, pick, until, type Problem } from './core.ts';

const METALS = [
  { name: 'aluminium', a: 'An aluminium', mat: { k: 160, rho: 2700, cp: 900 } }, { name: 'steel', a: 'A steel', mat: { k: 43, rho: 7850, cp: 480 } },
  { name: 'stainless steel', a: 'A stainless steel', mat: { k: 16, rho: 7900, cp: 500 } }, { name: 'titanium', a: 'A titanium', mat: { k: 7, rho: 4430, cp: 560 } },
] as const;
const slab = (m: number, L: number) => [{ mat: METALS[m].mat as Mat, thickness: L / 1000 }];
const props = (m: number) => { const x = METALS[m]; return `The ${x.name} has a density of ${x.mat.rho} kg/m³ and a specific heat of ${x.mat.cp} J/kg·K.`; };

interface Cool { m: number; L: number; h: number; T0: number; Ta: number; T: number }
const tau = (v: { m: number; L: number; h: number }) => timeConstant('slab', slab(v.m, v.L), v.h);
const cool: Problem<Cool> = {
  id: 'cool-down', title: 'When can you touch it?', name: 'Time', units: [{ u: 's', k: 1 }, { u: 'min', k: 60 }, { u: 'h', k: 3600 }, { u: 'K', of: 'a temperature difference' }], tol: { rel: 0.03 },
  draw: (r) => ({ m: grid(r, 0, 3, 1), L: grid(r, 4, 20, 2), h: grid(r, 8, 24, 2), T0: grid(r, 90, 180, 10), Ta: pick(r, [15, 20, 25]), T: pick(r, [40, 45, 50]) }),
  text: (v) => `${METALS[v.m].a} plate, ${v.L} mm thick, comes out of an oven at ${v.T0} °C. It lies on an insulating mat and cools from its top face in air at ${v.Ta} °C, with a film coefficient of ${v.h} W/m²K. The plate is thin enough to have one temperature, and you can handle it at ${v.T} °C. ${props(v.m)}`,
  ask: 'How long do you wait until you can handle it?',
  answer: (v) => lumpedTimeTo(tau(v), v.T0, v.Ta, v.T)!,
  slips: [
    { at: tau, say: 'That is the time constant. In one time constant the difference to the air falls to 37%, and here it must fall to another value.' },
    { at: (v) => tau(v) * Math.log(v.T0 / v.T), say: 'You took the ratio of the temperatures. Use the differences to the air temperature.' },
    { at: (v) => lumpedTimeTo(tau(v), v.T0, v.Ta, v.T)! / 2, say: 'That is a plate that cools from two faces. This one lies on a mat, so its full thickness cools through one face.' },
  ],
  hint: 'Find the time constant τ = ρcL/h, with L in metres. Then the difference to the air falls as e<sup>−t/τ</sup>.',
  steps: [
    { say: 'The time constant, with the full thickness in metres:', tex: '\\tau = \\frac{\\rho c\\,L}{h}', work: (v) => `${METALS[v.m].mat.rho} × ${METALS[v.m].mat.cp} × ${num(v.L / 1000)} ÷ ${v.h} = ${num(tau(v))} s` },
    { say: 'The share of the difference to the air that is left at the end:', tex: '\\frac{T_\\text{lim} - T_\\infty}{T_0 - T_\\infty}', work: (v) => `(${v.T} − ${v.Ta}) ÷ (${v.T0} − ${v.Ta}) = ${num((v.T - v.Ta) / (v.T0 - v.Ta))}` },
    { say: 'Solve the exponential for the time:', tex: 't = -\\tau\\,\\ln\\!\\left(\\frac{T_\\text{lim} - T_\\infty}{T_0 - T_\\infty}\\right)', work: (v) => `−${num(tau(v))} × ln(${num((v.T - v.Ta) / (v.T0 - v.Ta))}) = ${num(cool.answer(v))} s` },
  ],
};

interface Thin { m: number; h: number }
const thin: Problem<Thin> = {
  id: 'biot', title: 'One temperature or many?', name: 'Thickness', units: LENGTH, tol: { rel: 0.02 },
  draw: (r) => until(r, () => ({ m: grid(r, 0, 3, 1), h: grid(r, 100, 3000, 50) }), (v) => { const L = thin.answer(v); return L >= 1 && L <= 80; }),
  text: (v) => `You cool ${METALS[v.m].name} plates with a spray of water on one face. The film coefficient is ${num(v.h)} W/m²K, and the conductivity of the metal is ${METALS[v.m].mat.k} W/m·K. The calculation with one temperature for the full plate is quick, but it is good only up to a Biot number of 0.1.`,
  ask: 'What is the thickest plate for which you can use it?',
  answer: (v) => 0.1 / biot('slab', slab(v.m, 1), v.h),
  slips: [
    { at: (v) => 1 / biot('slab', slab(v.m, 1), v.h), say: 'That is a Biot number of 1, where the inside is far behind the surface. The limit is 0.1.' },
    { at: (v) => 0.2 / biot('slab', slab(v.m, 1), v.h), say: 'That is for a plate cooled on two faces. Here one face is cooled, so the full thickness counts.' },
  ],
  hint: 'Bi = h·L/k. For a plate cooled on one face, L is the full thickness. The result comes out in metres.',
  steps: [
    { say: 'Set the Biot number to 0.1 and solve for the thickness. Multiply by 1000 to get mm.', tex: 'L = \\frac{Bi\\,k}{h}', work: (v) => `0.1 × ${METALS[v.m].mat.k} ÷ ${num(v.h)} × 1000 = ${num(thin.answer(v))} mm` },
  ],
};

interface Film { m: number; L: number; Ta: number; min: number; T: number }
const left = (v: Film) => (v.Ta - v.T) / (v.Ta - 20);
const film: Problem<Film> = {
  id: 'film', title: 'Measure your own oven', name: 'Film coefficient', units: [{ u: 'W/m²K', k: 1 }, { u: 'kW/m²K', k: 1000 }, { u: 'W/m·K', of: 'a conductivity' }], tol: { rel: 0.03 },
  draw: (r) => until(r, () => {
    const m = pick(r, [0, 1]), L = grid(r, 6, 20, 2), Ta = grid(r, 60, 150, 10), min = grid(r, 5, 40, 5), h = 6 + 34 * r();
    return { m, L, Ta, min, T: Math.round((Ta - (Ta - 20) * Math.exp((-min * 60) / tau({ m, L, h }))) * 10) / 10 };
  }, (v) => left(v) > 0.15 && left(v) < 0.8),
  text: (v) => `Nobody knows the film coefficient of your oven, so you measure it. You put ${METALS[v.m].name === 'aluminium' ? 'an aluminium' : 'a steel'} plate of ${v.L} mm at 20 °C into the oven at ${v.Ta} °C, with its back on an insulating mat. After ${v.min} minutes the plate is at ${num(v.T)} °C. ${props(v.m)}`,
  ask: 'What is the film coefficient on the free face?',
  answer: (v) => (timeConstant('slab', slab(v.m, v.L), 1) * lumpedTimeTo(1, 20, v.Ta, v.T)!) / (v.min * 60),
  slips: [
    { at: (v) => film.answer(v) * 60, say: 'You used the time in minutes. All the other values are in SI units, so the time must be in seconds.' },
    { at: (v) => timeConstant('slab', slab(v.m, v.L), 1) / (v.min * 60), say: 'That takes the measured time as the time constant. First find how many time constants it is.' },
    { at: (v) => film.answer(v) / 2, say: 'That is for heat through two faces. The back of the plate is on a mat.' },
  ],
  hint: 'How much of the temperature difference is left tells you how many time constants have passed. Then h = ρcL/τ.',
  steps: [
    { say: 'The share of the difference that is left:', tex: '\\theta = \\frac{T_\\infty - T}{T_\\infty - T_0}', work: (v) => `(${v.Ta} − ${num(v.T)}) ÷ (${v.Ta} − 20) = ${num(left(v))}` },
    { say: 'From that, the time constant, in seconds:', tex: '\\tau = \\frac{t}{-\\ln\\theta}', work: (v) => `${v.min} × 60 ÷ (−ln(${num(left(v))})) = ${num((v.min * 60) / -Math.log(left(v)))} s` },
    { say: 'The film coefficient, with the thickness in metres:', tex: 'h = \\frac{\\rho c\\,L}{\\tau}', work: (v) => `${METALS[v.m].mat.rho} × ${METALS[v.m].mat.cp} × ${num(v.L / 1000)} ÷ ${num((v.min * 60) / -Math.log(left(v)))} = ${num(film.answer(v))} W/m²K` },
  ],
};

export const problems = () => [cool, thin, film];
