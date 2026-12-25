// Problems for Bolted joints (joints/bolted-joints). The answers come from src/lib/bolts.ts.
import { THREADS, jointState, loadFactor, torquePreload, type Thread } from '../bolts.ts';
import { FORCE, STRESS, grid, num, pick, until, type Problem } from './core.ts';

const SIZES = ['M8', 'M10', 'M12', 'M16', 'M20'] as const;
const thread = (n: string): Thread => THREADS.find((t) => t.name === n)!;
interface Wrench { th: string; T: number; mu: number }
const bearing = (t: Thread) => ({ dw: Math.round(1.5 * t.d), dh: t.d + 1 }); // the start values of the calculator
const pre = (v: Wrench) => { const t = thread(v.th), b = bearing(t); return torquePreload(v.T * 1000, t, v.mu, v.mu, b.dw, b.dh); };
const dkm = (v: Wrench) => { const b = bearing(thread(v.th)); return (b.dw + b.dh) / 2; };
const arms = (v: Wrench) => { const t = thread(v.th); return { a: t.P / (2 * Math.PI), b: (v.mu * t.d2) / (2 * Math.cos(Math.PI / 6)), c: (v.mu * dkm(v)) / 2 }; };
const all = (v: Wrench) => { const x = arms(v); return x.a + x.b + x.c; };
const wrench: Problem<Wrench> = {
  id: 'preload', title: 'What the torque wrench gives', name: 'Preload', units: FORCE, tol: { rel: 0.025 },
  draw: (r) => {
    const th = pick(r, SIZES), t = thread(th), mu = pick(r, [0.1, 0.12, 0.14]), step = t.d < 12 ? 1 : 5;
    // 55 to 75% of the yield of class 8.8, as a torque that a wrench can be set to
    return { th, mu, T: Math.round(((0.55 + 0.2 * r()) * 640 * t.As * all({ th, mu, T: 1 })) / 1000 / step) * step };
  },
  text: (v) => { const t = thread(v.th); return `You tighten an ${v.th} bolt to ${v.T} N·m. The friction is ${v.mu} in the thread and under the head. The pitch is ${t.P} mm, the pitch diameter d<sub>2</sub> is ${num(t.d2)} mm, and the mean bearing diameter D<sub>km</sub> is ${num(dkm(v))} mm.`; },
  ask: 'Which preload does the bolt get?',
  answer: (v) => pre(v).F / 1000,
  slips: [
    { at: (v) => (v.T * 2 * Math.PI) / thread(v.th).P, say: 'That would be the preload without friction. Most of the torque goes into the friction of the thread and the head.' },
    { at: (v) => v.T / (0.2 * thread(v.th).d), say: 'That is the rule of thumb with K = 0.2. Here you have the friction, so use the long form.' },
    { at: (v) => v.T / (arms(v).a + arms(v).b), say: 'The friction under the head is missing.' },
    { at: (v) => v.T / (arms(v).a + arms(v).c), say: 'The friction in the thread is missing.' },
    { at: (v) => v.T / (arms(v).a + 2 * arms(v).b + 2 * arms(v).c), say: 'You took diameters as lever arms. Friction acts at the radius, half of each diameter.' },
  ],
  hint: 'The torque is the preload times three lever arms: P/2π for the stretch, μ·d₂/(2·cos 30°) for the thread and μ·D<sub>km</sub>/2 for the head. N·m divided by mm gives kN.',
  steps: [
    { say: 'The arm that stretches the bolt:', tex: 'a_1 = \\frac{P}{2\\pi}', work: (v) => `${thread(v.th).P} ÷ (2 × π) = ${num(arms(v).a)} mm` },
    { say: 'The arm of the thread friction:', tex: 'a_2 = \\frac{\\mu_t\\,d_2}{2\\cos 30^\\circ}', work: (v) => `${v.mu} × ${num(thread(v.th).d2)} ÷ (2 × cos 30°) = ${num(arms(v).b)} mm` },
    { say: 'The arm of the friction under the head:', tex: 'a_3 = \\frac{\\mu_b\\,D_{km}}{2}', work: (v) => `${v.mu} × ${num(dkm(v))} ÷ 2 = ${num(arms(v).c)} mm` },
    { say: 'The torque divided by the sum. N·m divided by mm gives kN.', tex: 'F_i = \\frac{T}{a_1 + a_2 + a_3}', work: (v) => { const x = arms(v); return `${v.T} ÷ (${num(x.a)} + ${num(x.b)} + ${num(x.c)}) = ${num(pre(v).F / 1000)} kN`; } },
  ],
};

interface Joint { F: number; P: number; kb: number; km: number }
const phi = (v: Joint) => loadFactor(v.kb, v.km);
const joint: Problem<Joint> = {
  id: 'bolt-load', title: 'What the bolt feels', name: 'Load in the bolt', units: FORCE, tol: { rel: 0.01 },
  draw: (r) => until(r, () => { const F = grid(r, 20, 60, 2), kb = grid(r, 200, 500, 20); return { F, P: grid(r, 8, 40, 1), kb, km: Math.round((kb * (3 + 4 * r())) / 50) * 50 }; }, (v) => v.P > 0.4 * v.F && v.P < 0.8 * v.F),
  text: (v) => `A bolt clamps a flange with a preload of ${v.F} kN. Its stiffness is ${v.kb} kN/mm, and the stiffness of the clamped parts is ${num(v.km)} kN/mm. In service, a load of ${v.P} kN pulls the flange apart at this bolt. The joint stays closed.`,
  ask: 'What is the load in the bolt now?',
  answer: (v) => jointState(v.F, v.P, phi(v)).bolt,
  slips: [
    { at: (v) => v.F + v.P, say: 'Only a share of the load gets to the bolt. The rest takes load off the clamped parts.' },
    { at: (v) => jointState(v.F, v.P, phi(v)).clamp, say: 'That is the clamp force that is left between the parts.' },
    { at: (v) => v.F + (1 - phi(v)) * v.P, say: 'You gave the bolt the share of the parts. The stiffer side takes more, and here that is the parts.' },
    { at: (v) => v.F, say: 'The preload does not carry the load alone: the bolt stretches a little more.' },
  ],
  hint: 'The bolt and the parts share the load by their stiffness. The bolt gets Φ = k<sub>b</sub>/(k<sub>b</sub> + k<sub>m</sub>) of it, on top of the preload.',
  steps: [
    { say: 'The share of the load that gets to the bolt:', tex: '\\Phi = \\frac{k_b}{k_b + k_m}', work: (v) => `${v.kb} ÷ (${v.kb} + ${num(v.km)}) = ${num(phi(v))}` },
    { say: 'The load in the bolt:', tex: 'F_b = F_i + \\Phi\\,P', work: (v) => `${v.F} + ${num(phi(v))} × ${v.P} = ${num(joint.answer(v))} kN` },
  ],
};

interface Cover { n: number; F: number; phi: number; D: number }
const area = (v: Cover) => (Math.PI * v.D ** 2) / 4;
const cover: Problem<Cover> = {
  id: 'opens', title: 'When the cover opens', name: 'Pressure', units: STRESS, tol: { rel: 0.02 },
  draw: (r) => until(r, () => ({ n: grid(r, 8, 24, 4), F: grid(r, 20, 60, 2), phi: grid(r, 0.1, 0.3, 0.01), D: grid(r, 150, 400, 10) }), (v) => { const p = cover.answer(v); return p > 4 && p < 25; }),
  text: (v) => `A blank cover closes a water pressure rig. ${v.n} bolts hold it, each with a preload of at least ${v.F} kN. The seal has a diameter of ${v.D} mm, and the load factor Φ of the joint is ${num(v.phi)}. Before you fill the rig, you want to know when the joint opens and the seal loses its seat.`,
  ask: 'At which pressure does the joint open?',
  answer: (v) => (v.n * jointState(v.F * 1000, 0, v.phi).Psep) / area(v),
  slips: [
    { at: (v) => (v.n * v.F * 1000) / area(v), say: 'That is where the load is equal to the preload. The bolts take a share of the load, so the joint opens a little later.' },
    { at: (v) => (v.n * v.F * 1000) / v.phi / area(v), say: 'You divided by Φ. The parts lose the share 1 − Φ of the load, and the joint opens when nothing is left.' },
    { at: (v) => cover.answer(v) / 4, say: 'You took the seal diameter as its radius. The area is πD²/4.' },
    { at: (v) => cover.answer(v) / v.n, say: 'That is one bolt alone. All the bolts share the load on the cover.' },
  ],
  hint: 'One bolt lets go of its parts at P<sub>sep</sub> = F<sub>i</sub>/(1 − Φ). All the bolts together must be equal to the pressure on the area inside the seal.',
  steps: [
    { say: 'The load for each bolt at which the parts let go:', tex: 'P_{sep} = \\frac{F_i}{1 - \\Phi}', work: (v) => `${v.F} ÷ (1 − ${num(v.phi)}) = ${num(v.F / (1 - v.phi))} kN` },
    { say: 'The area that the pressure acts on:', tex: 'A = \\frac{\\pi D_s^2}{4}', work: (v) => `π × ${v.D}<sup>2</sup> ÷ 4 = ${num(area(v), 5)} mm²` },
    { say: 'All the bolts together, in newtons:', tex: 'p = \\frac{n\\,P_{sep}}{A}', work: (v) => `${v.n} × ${num(v.F / (1 - v.phi))} × 1000 ÷ ${num(area(v), 5)} = ${num(cover.answer(v))} MPa` },
  ],
};

export const problems = () => [wrench, joint, cover];
