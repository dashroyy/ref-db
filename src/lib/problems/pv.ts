// Problems for Case sizing (motor/case-sizing). The answers come from src/lib/pv.ts.
import { hoopLame, hoopThin, sizeCase, tThin } from '../pv.ts';
import { LENGTH, STRESS, grid, num, pick, type Problem } from './core.ts';

const BORES = [150, 200, 250, 300, 350, 400, 500] as const, STEELS = [900, 980, 1080, 1200, 1300, 1400, 1520] as const, WELDS = [0.85, 0.9] as const;
const size = (v: { id: number; p: number; bf?: number; uts: number; e: number; t?: number }) =>
  sizeCase({ idMm: v.id, meop: v.p, proofFactor: 1, burstFactor: v.bf ?? 1, weldEff: v.e, lengthMm: 1000, dome: 'hemi', tMm: v.t, material: { uts: v.uts, yield: v.uts, density: 7.85 } });

interface Wall { id: number; p: number; bf: number; uts: number; e: number }
const wall: Problem<Wall> = {
  id: 'wall', title: 'The wall of a welded case', name: 'Wall thickness', units: LENGTH, tol: { rel: 0.02 },
  draw: (r) => ({ id: pick(r, BORES), p: grid(r, 6, 14, 0.5), bf: pick(r, [1.25, 1.4, 1.5]), uts: pick(r, STEELS), e: pick(r, WELDS) }),
  text: (v) => `You size a welded steel case with an internal diameter of ${v.id} mm. The maximum expected operating pressure (MEOP) is ${num(v.p)} MPa, and the programme asks for a burst factor of ${v.bf}. The steel has an ultimate strength of ${v.uts} MPa, and the weld efficiency is ${v.e}.`,
  ask: 'What is the least wall thickness of the cylinder that holds the design burst pressure?',
  answer: (v) => size(v).tForBurst,
  also: [(v) => tThin(v.p * v.bf, v.id / 2, v.uts * v.e)],
  slips: [
    { at: (v) => tThin(v.p * v.bf, v.id, v.uts * v.e), say: 'That is two times the wall. The formula takes the internal radius, not the diameter.' },
    { at: (v) => tThin(v.p, v.id / 2, v.uts * v.e), say: 'That wall holds the MEOP only. The case must hold the design burst pressure.' },
    { at: (v) => tThin(v.p * v.bf, v.id / 2, v.uts), say: 'That is the wall of a case without a weld. The weld efficiency lowers the strength that you can use.' },
    { at: (v) => tThin(v.p * v.bf, v.id / 4, v.uts * v.e), say: 'That is the wall of a sphere. In a cylinder, the hoop stress is two times as high.' },
  ],
  hint: 'Find the pressure that the wall must hold and the strength that you can use. Then the hoop stress p·r/t must not be more than that strength.',
  steps: [
    { say: 'The design burst pressure is the MEOP with the factor of the programme.', tex: 'p_b = \\text{BF} \\times \\text{MEOP}', work: (v) => `${v.bf} × ${num(v.p)} = ${num(v.bf * v.p)} MPa` },
    { say: 'The weld lowers the strength that you can use.', tex: '\\sigma = \\eta\\,\\sigma_\\text{UTS}', work: (v) => `${v.e} × ${v.uts} = ${num(v.e * v.uts)} MPa` },
    { say: 'With the internal radius, the thin-wall formula gives a first value.', tex: 't = \\frac{p_b\\,r}{\\sigma}', work: (v) => `${num(v.bf * v.p)} × ${v.id / 2} ÷ ${num(v.e * v.uts)} = ${num(tThin(v.p * v.bf, v.id / 2, v.uts * v.e))} mm` },
    { say: 'Lamé gives the exact value. In a wall this thin, it is almost the same.', tex: 't = r\\left(\\sqrt{\\frac{\\sigma + p_b}{\\sigma - p_b}} - 1\\right)', work: (v) => `${v.id / 2} × (√(${num(v.e * v.uts + v.bf * v.p, 6)} ÷ ${num(v.e * v.uts - v.bf * v.p, 6)}) − 1) = ${num(size(v).tForBurst)} mm` },
  ],
};

interface Spot { id: number; t: number; uts: number; e: number }
const spot: Problem<Spot> = {
  id: 'thin-area', title: 'A wall that came out thin', name: 'Burst pressure', units: STRESS, tol: { rel: 0.02 },
  draw: (r) => { const id = pick(r, BORES); return { id, t: Math.max(1, grid(r, id * 0.005, id * 0.011, 0.05)), uts: pick(r, STEELS), e: pick(r, WELDS) }; },
  text: (v) => `The ultrasonic check of a finished steel case finds a wall of only ${num(v.t)} mm over a large area of the cylinder. The internal diameter is ${v.id} mm. The steel has an ultimate strength of ${v.uts} MPa, and the weld efficiency is ${v.e}. Before you accept or reject the case, you want to know what this wall can hold.`,
  ask: 'At which pressure does the cylinder burst, if you take the thin area as its wall?',
  answer: (v) => size({ ...v, p: 1 }).predictedBurst,
  also: [(v) => (v.uts * v.e * v.t) / (v.id / 2)],
  slips: [
    { at: (v) => (v.uts * v.e * v.t) / v.id, say: 'That is half of the pressure. The formula takes the internal radius, not the diameter.' },
    { at: (v) => (v.uts * v.t) / (v.id / 2), say: 'That is without the weld. Its efficiency lowers the strength that you can use.' },
    { at: (v) => (v.uts * v.e * v.t) / (v.id / 4), say: 'That is for the axial stress. The hoop stress is two times as high, so it decides.' },
  ],
  hint: 'Turn the hoop stress formula round. At burst, the hoop stress is the ultimate strength times the weld efficiency.',
  steps: [
    { say: 'The strength that you can use in the wall:', tex: '\\sigma = \\eta\\,\\sigma_\\text{UTS}', work: (v) => `${v.e} × ${v.uts} = ${num(v.e * v.uts)} MPa` },
    { say: 'The thin-wall formula, solved for the pressure:', tex: 'p = \\frac{\\sigma\\,t}{r}', work: (v) => `${num(v.e * v.uts)} × ${num(v.t)} ÷ ${v.id / 2} = ${num((v.e * v.uts * v.t) / (v.id / 2))} MPa` },
    { say: (v) => `Lamé gives the exact value, with an outer radius of ${num(v.id / 2 + v.t, 6)} mm.`, tex: 'p = \\sigma\\,\\frac{r_o^2 - r_i^2}{r_o^2 + r_i^2}', work: (v) => { const o = num(v.id / 2 + v.t, 6), i = v.id / 2; return `${num(v.e * v.uts)} × (${o}<sup>2</sup> − ${i}<sup>2</sup>) ÷ (${o}<sup>2</sup> + ${i}<sup>2</sup>) = ${num(size({ ...v, p: 1 }).predictedBurst)} MPa`; } },
  ],
};

interface Thick { ri: number; t: number; p: number }
const thick: Problem<Thick> = {
  id: 'thick-wall', title: 'A wall that is not thin', name: 'Hoop stress at the bore', units: STRESS, tol: { rel: 0.015 },
  draw: (r) => { const ri = grid(r, 20, 60, 5); return { ri, t: Math.round(ri * grid(r, 0.4, 0.9, 0.05)), p: grid(r, 60, 200, 10) }; },
  text: (v) => `A small chamber for high-pressure tests has a bore with a radius of ${v.ri} mm and a wall of ${v.t} mm. The test pressure is ${v.p} MPa. This wall is not thin: t/r is ${num(v.t / v.ri, 2)}, so the stress changes much from the bore to the outside.`,
  ask: 'What is the hoop stress at the bore?',
  answer: (v) => hoopLame(v.p, v.ri, v.ri + v.t),
  slips: [
    { at: (v) => hoopThin(v.p, v.ri, v.t), say: 'That is the thin-wall value, which is the mean through the wall. At the bore of a thick wall the stress is higher: use Lamé.' },
    { at: (v) => (2 * v.p * v.ri ** 2) / ((v.ri + v.t) ** 2 - v.ri ** 2), say: 'That is the hoop stress at the outside of the wall. The highest hoop stress is at the bore.' },
    { at: (v) => hoopThin(v.p, 2 * v.ri, v.t), say: 'That is the thin-wall formula with the diameter. Use Lamé, with the inner and the outer radius.' },
  ],
  hint: 'The Lamé formula on this page needs the inner and the outer radius. The outer radius is the bore radius plus the wall.',
  steps: [
    { say: 'The outer radius:', tex: 'r_o = r_i + t', work: (v) => `${v.ri} + ${v.t} = ${v.ri + v.t} mm` },
    { say: 'The hoop stress of a thick cylinder is highest at the bore:', tex: '\\sigma_h = p\\,\\frac{r_o^2 + r_i^2}{r_o^2 - r_i^2}', work: (v) => { const o = v.ri + v.t; return `${v.p} × (${o}<sup>2</sup> + ${v.ri}<sup>2</sup>) ÷ (${o}<sup>2</sup> − ${v.ri}<sup>2</sup>) = ${num(hoopLame(v.p, v.ri, o))} MPa`; } },
  ],
};

export const problems = () => [wall, spot, thick];
