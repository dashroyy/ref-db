// Problems for Material selection (materials/selection). The indices come from src/lib/selection.ts, and the properties of the alloys
// from the material library: the page hands them over, so that a problem never has another value than the datasheet.
import { index, type Material } from '../selection.ts';
import { LENGTH, grid, near, num, pick, until, type Problem } from './core.ts';

/** An alloy of the library: the name for a sentence, density (kg/m³), yield strength (MPa), modulus (MPa) and toughness (MPa√m). */
export interface Alloy { name: string; rho: number; Fty: number; E: number; kic?: number }
/** The alloys that the problems use, by their key in the material library, and how a sentence names them. */
export const ALLOYS: Record<string, string> = {
  'ti-6al-4v-gr-5': 'Ti-6Al-4V', '15cdv6-1-7734': '15CDV6 steel', 'maraging-18ni-250': 'maraging 250 steel', 'd6ac-ams-6431': 'D6AC steel', 'al-7075-t6': '7075-T6 aluminium',
  'al-6082-t6': '6082-T6 aluminium', 'inconel-718': 'Inconel 718', '17-4ph-h1025': '17-4PH stainless steel',
};
const as = (a: Alloy) => ({ density: a.rho / 1000, yield: a.Fty, E: a.E / 1000, kic: a.kic }) as Material;
const M = (key: string, a: Alloy) => index(key).value(as(a))!;

export function problems(alloys: Alloy[]): Problem[] {
  const two = (r: () => number) => { const a = pick(r, alloys), b = pick(r, alloys); return { a, b, m: grid(r, 2, 40, 0.5) }; };
  interface Swap { a: Alloy; b: Alloy; m: number }
  const g = (a: Alloy) => num(a.rho / 1000);

  const tank: Problem<Swap> = {
    id: 'light-tank', title: 'The same tank in another alloy', name: 'Mass of the new wall', units: [{ u: 'kg', k: 1 }, { u: 'g', k: 0.001 }, { u: 'lb', k: 0.45359237 }, { u: 'N', of: 'a force' }], tol: { rel: 0.02 },
    draw: (r) => until(r, () => two(r), (v) => { const x = tank.answer(v), q = v.b.rho / v.a.rho, s = v.a.Fty / v.b.Fty; return v.a !== v.b && x / v.m > 0.3 && x / v.m < 3 && [1, q, s, (1 / q) * (1 / s)].every((y) => !near(v.m * y, x, 0.06)); }),
    text: (v) => `The cylindrical wall of a pressure tank in ${v.a.name} has a mass of ${num(v.m)} kg. A colleague proposes ${v.b.name} for the same diameter, length and pressure. The wall is as thin as the yield strength permits, with the same factor. ${v.a.name} has a yield strength of ${v.a.Fty} MPa and a density of ${g(v.a)} g/cm³, and ${v.b.name} has ${v.b.Fty} MPa and ${g(v.b)} g/cm³.`,
    ask: 'What is the mass of the wall in the new alloy?',
    answer: (v) => (v.m * M('tie', v.a)) / M('tie', v.b),
    slips: [
      { at: (v) => (v.m * v.b.rho) / v.a.rho, say: 'That is the same wall in the new alloy. A stronger or weaker alloy also changes the thickness.' },
      { at: (v) => (v.m * v.a.Fty) / v.b.Fty, say: 'That is the change of the thickness only. The density of the new alloy counts too.' },
      { at: (v) => (v.m * M('tie', v.b)) / M('tie', v.a), say: 'The other way round: a higher strength for each kilogram makes the wall lighter.' },
    ],
    hint: 'The wall thickness goes with 1/σ, and the mass with the thickness times the density. So the mass goes with ρ/σ.',
    steps: [
      { say: (v) => `The specific strength of the first alloy, ${v.a.name}:`, tex: 'M_1 = \\frac{\\sigma_1}{\\rho_1}', work: (v) => `${v.a.Fty} ÷ ${g(v.a)} = ${num(M('tie', v.a))} kN·m/kg` },
      { say: (v) => `The specific strength of ${v.b.name}:`, tex: 'M_2 = \\frac{\\sigma_2}{\\rho_2}', work: (v) => `${v.b.Fty} ÷ ${g(v.b)} = ${num(M('tie', v.b))} kN·m/kg` },
      { say: 'The mass goes with 1/M:', tex: 'm_2 = m_1\\,\\frac{M_1}{M_2}', work: (v) => `${num(v.m)} × ${num(M('tie', v.a))} ÷ ${num(M('tie', v.b))} = ${num(tank.answer(v))} kg` },
    ],
  };

  const beam: Problem<Swap> = {
    id: 'stiff-beam', title: 'A beam that must not sag', name: 'Mass of the new beam', units: tank.units, tol: { rel: 0.02 },
    draw: (r) => until(r, () => two(r), (v) => { const x = beam.answer(v), q = v.b.rho / v.a.rho; return v.a !== v.b && [1, q, 1 / (x / v.m), (q * v.a.E) / v.b.E, (q * v.a.Fty) / v.b.Fty].every((y) => !near(v.m * y, x, 0.06)); }),
    text: (v) => `A square beam in ${v.a.name} carries a camera, and it has a mass of ${num(v.m)} kg. Its section was chosen by the deflection. You make the same beam in ${v.b.name}, with the same length and the same deflection, and you are free to choose the size of the square. ${v.a.name} has a modulus of ${num(v.a.E / 1000)} GPa and a density of ${g(v.a)} g/cm³, and ${v.b.name} has ${num(v.b.E / 1000)} GPa and ${g(v.b)} g/cm³.`,
    ask: 'What is the mass of the new beam?',
    answer: (v) => (v.m * M('beamStiff', v.a)) / M('beamStiff', v.b),
    slips: [
      { at: (v) => (v.m * M('tieStiff', v.a)) / M('tieStiff', v.b), say: 'That is the index E/ρ of a strut in tension. A beam that can grow in both directions goes with the root of E.' },
      { at: (v) => (v.m * v.b.rho) / v.a.rho, say: 'That is the same section in the new alloy. It would not have the same deflection.' },
      { at: (v) => (v.m * M('beamStiff', v.b)) / M('beamStiff', v.a), say: 'The other way round: a higher index makes the beam lighter.' },
    ],
    hint: 'The deflection sets E·I, and for a square section I goes with the area squared. So the mass goes with ρ/√E.',
    steps: [
      { say: (v) => `The index of a stiff beam for ${v.a.name}:`, tex: 'M_1 = \\frac{E_1^{1/2}}{\\rho_1}', work: (v) => `√${num(v.a.E / 1000)} ÷ ${g(v.a)} = ${num(M('beamStiff', v.a))}` },
      { say: (v) => `The index for ${v.b.name}:`, tex: 'M_2 = \\frac{E_2^{1/2}}{\\rho_2}', work: (v) => `√${num(v.b.E / 1000)} ÷ ${g(v.b)} = ${num(M('beamStiff', v.b))}` },
      { say: 'The mass goes with 1/M:', tex: 'm_2 = m_1\\,\\frac{M_1}{M_2}', work: (v) => `${num(v.m)} × ${num(M('beamStiff', v.a))} ÷ ${num(M('beamStiff', v.b))} = ${num(beam.answer(v))} kg` },
    ],
  };

  interface Flaw { a: Alloy; part: number }
  const tough = alloys.filter((a) => a.kic), crack = (v: Flaw, Y = 1.12) => (1000 / Math.PI) * ((M('ybb', v.a) * 100) / (Y * v.part)) ** 2;
  const flaw: Problem<Flaw> = {
    id: 'flaw-size', title: 'What the inspection must find', name: 'Crack depth', units: LENGTH, tol: { rel: 0.03 },
    draw: (r) => ({ a: pick(r, tough), part: grid(r, 50, 100, 5) }),
    text: (v) => `A tie rod is made of ${v.a.name}, with a yield strength of ${v.a.Fty} MPa and a toughness K<sub>IC</sub> of ${v.a.kic} MPa√m. It works at ${v.part === 100 ? 'its yield strength' : `${v.part}% of its yield strength`}. For a crack at the surface, take a shape factor Y of 1.12. The inspection must find each crack that could break the rod.`,
    ask: 'How deep is a crack that breaks the rod at this stress?',
    answer: (v) => crack(v),
    slips: [
      { at: (v) => crack(v, 1), say: 'The shape factor is missing. A surface crack is 12% worse than one inside.' },
      { at: (v) => Math.PI * crack(v), say: 'The π is missing: K = Y·σ·√(πa).' },
      { at: (v) => (v.part < 100 ? (crack(v) * v.part ** 2) / 1e4 : NaN), say: 'That is the crack at yield. The rod works at a lower stress, so it tolerates more.' },
      { at: (v) => 2 * crack(v), say: 'That is two times the depth. For a surface crack, a is the full depth.' },
    ],
    hint: 'The rod breaks when Y·σ·√(πa) gets to K<sub>IC</sub>. With MPa and MPa√m, a comes out in metres.',
    steps: [
      { say: 'The stress in the rod:', tex: '\\sigma', work: (v) => `${num(v.part / 100)} × ${v.a.Fty} = ${num((v.part / 100) * v.a.Fty)} MPa` },
      { say: 'Solve K = Yσ√(πa) for the depth. Multiply by 1000 to get mm.', tex: 'a_c = \\frac{1}{\\pi}\\left(\\frac{K_{IC}}{Y\\sigma}\\right)^2', work: (v) => `1000 ÷ π × (${v.a.kic} ÷ (1.12 × ${num((v.part / 100) * v.a.Fty)}))<sup>2</sup> = ${num(crack(v))} mm` },
    ],
  };
  return [tank, beam, flaw];
}
