// What the parts of the motor are made of, as solids (plastic.ts): for each choice that the game offers, its own numbers. A key that is not here stops the model: nothing falls back on another material without a word (a test asks every choice).
//
// Metals: stiffness and yield strength are ELASTIC, the tensile strength that of CASE_METALS and CLOSURES, the expansion that of the site's library, all in stock.ts. Strength left when hot: the curves of hotwall.ts, by family, as in the game's own burst rule.
// Here are the numbers that the library does not have: the stiffness left when hot, the uniform elongation, and the parts of the nozzle in their two directions. GAME marks what is chosen, with the reason.
//
// Sources that were opened. SP-8115: NASA SP-8115, Solid rocket motor nozzles (1975), Tables II and III. SNP: NASA SNP-HDBK-0008, material property handbook. The NASA materials data handbooks of 1972 (7075: NTRS 19720022809, 6061: 19720022808, 2219: 19720022811, Ti-6Al-4V: 19720022814).
// ORNL: ORNL-5442 (1979), elastic constants of 2¼Cr-1Mo steel. ARMCO: product data of 17-4 PH, Table 8. CR-72973: NASA CR-72973, tests of nozzle materials. WANL: WANL-TME-956, properties of ATJ graphite (1964). Tungsten: OSTI 1819532, Table 1, and the fit in OSTI 1335696, appendix A. Molybdenum: OSTI 3002472, Table 2, and OSTI 923317, Table I.
import { CASE_METALS, CLOSURES, ELASTIC, TOUGH } from './stock.ts';
import { strengthLeft } from './hotwall.ts';
import type { MotorDesign } from './motor.ts';

/** A share of the cold value against the temperature, °C: straight lines between the points. Past the last one it goes on along the last line, down to `least`, so that the sums stay solvable. */
export type Curve = readonly (readonly [T: number, share: number])[];
export const LEAST = 0.05;
export function along(c: Curve, T: number, least = LEAST): number { if (T <= c[0][0]) return c[0][1]; let i = 1; while (i < c.length - 1 && T > c[i][0]) i++; const [a, u] = c[i - 1], [b, v] = c[i]; return Math.max(least, u + ((v - u) * (T - a)) / (b - a)); }

// ---- metals ----
/**
 * Stiffness left when hot. steel: ORNL, static values of a low-alloy steel, for all the low-alloy steels, and for the nickel steels too, for which no curve could be opened. ph: ARMCO up to 316 °C, then along the line of `steel`. al7: SNP, 7075-T6, for the 7000 alloys. al6: 6061 handbook, fig. 7.223, read off the curve; 6082 is
 * its sister. al2: 2219 handbook, fig. 7.222, read off the curve; 2195 is an aluminium–copper alloy too. ti and tista: Ti-6Al-4V handbook, fig. 7.232 (annealed), read off the curve, and SNP (aged). ni: SNP, Inconel 718.
 * Magnesium: no curve could be opened, so it has that of 7075, as the game's strength when hot does (GAME).
 */
export const STIFF: Record<string, Curve> = {
  steel: [[20, 1], [93, 0.986], [204, 0.957], [316, 0.918], [427, 0.866], [538, 0.798], [649, 0.711], [732, 0.633]],
  ph: [[20, 1], [93, 0.978], [204, 0.947], [316, 0.914], [427, 0.862], [538, 0.794]],
  al7: [[20, 1], [87, 0.962], [127, 0.925], [167, 0.872], [207, 0.802], [247, 0.711], [287, 0.595], [327, 0.45]],
  al6: [[20, 1], [93, 0.985], [149, 0.955], [204, 0.905], [260, 0.83], [316, 0.7]],
  al2: [[20, 1], [93, 0.98], [149, 0.94], [204, 0.885], [260, 0.805], [316, 0.7], [371, 0.61]],
  ti: [[20, 1], [93, 0.965], [204, 0.89], [316, 0.82], [427, 0.75], [538, 0.57]],
  tista: [[20, 1], [87, 0.959], [127, 0.938], [227, 0.894], [327, 0.849], [427, 0.786], [527, 0.685]],
  ni: [[20, 1], [227, 0.95], [427, 0.898], [627, 0.827], [727, 0.779], [827, 0.72], [927, 0.648], [1094, 0.494]],
};
const STIFF_OF: Record<string, keyof typeof STIFF> = { d6ac: 'steel', maraging: 'steel', s300m: 'steel', hp9430: 'steel', cdv: 'steel', s4130: 'steel', ph174: 'ph', titanium: 'ti', tista: 'tista', aluminium: 'al7', al7068: 'al7', al2219: 'al2', alli: 'al2', al6061: 'al6', al6082: 'al6', mg: 'al7', inconel: 'ni' };
/** The case metal that a closure is made of. 6082 is no case metal: its numbers are in ELASTIC and CLOSURES, its expansion here (library), and only its strength when hot is that of 6061, as the game has one such curve for all aluminium. */
export const CLOSURE_METAL: Record<string, string> = { al: 'aluminium', al7068: 'al7068', al6082: 'al6082', mg: 'mg', ti: 'titanium', steel: 's4130', d6ac: 'd6ac' };
const GROWS: Record<string, number> = { al6082: 23e-6 }, FAMILY: Record<string, string> = { al6082: 'al6061' };
/**
 * Uniform elongation: how far a bar stretches before it necks. The library has none, and sources give the elongation at fracture, which counts the neck too. One number was found: 8% for 7075-T6 (OSTI 2479915). For the others it is worked out from the two strengths: a bar necks where its load is at its highest, and on the curve of the material
 * card, σ = Fty (ε / 0.2%)^m, that is at ε = m. With Ftu = Fty (m / 0.2%)^m e^−m this gives m from Ftu ÷ Fty alone. That ε is the plastic part, and the card wants the whole stretch and takes Ftu ÷ E off again, so it is added here. The rule gives 5.9% for the 7075 of that source, so it is on the low side. It is never more than the elongation at fracture, where the library has one. A weld, a deposit and a print have the value of their parent metal: no source gives theirs.
 */
export const MEASURED: Record<string, number> = { aluminium: 0.08 };
export const FRACTURE: Record<string, number> = { ph174: 0.12, titanium: 0.12, tista: 0.1, aluminium: 0.11, al7068: 0.05, al6061: 0.17, moly: 0.17 }; // matdetail.json, el
export function uniform(fty: number, ftu: number, E: number, most = 1): number { const want = Math.log(ftu / fty); let lo = 0.002, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (m * Math.log(m / 0.002) - m < want) lo = m; else hi = m; } return Math.min(most, Math.exp(lo) - 1 + ftu / E); }

/** Whose stiffness when hot a metal has, where it is not its own, in words, or null. */
export const LENT: Record<string, string> = { mg: 'aluminium 7075', al7068: 'aluminium 7075', alli: 'aluminium 2219', al6082: 'aluminium 6061', ...Object.fromEntries(Object.keys(STIFF_OF).filter((k) => STIFF_OF[k] === 'steel').map((k) => [k, 'a low-alloy steel (2¼Cr-1Mo)'])) };
export const lentTo = (key: string, closure = false): string | null => LENT[closure ? CLOSURE_METAL[key] : key] ?? null;

export interface SolidMetal { E: number; nu: number; a: number; fy: number; uts: number; eu: number; keep: (T: number) => number; soft: (T: number) => number } // MPa, 1/K, uniform elongation, and the shares of strength and stiffness left when hot
/** The metal of a case, or of a closure. It throws where a number is missing. */
export function solidMetal(key: string, closure = false): SolidMetal {
  const own = closure ? CLOSURE_METAL[key] : key, e = ELASTIC[key], uts = (closure ? CLOSURES : CASE_METALS)[key]?.uts, a = GROWS[own] ?? TOUGH[own]?.alpha, stiff = STIFF[STIFF_OF[own]]; if (!own || !e || !uts || !a || !stiff) throw new Error(`No numbers for the metal ${key}`);
  const as = { caseMat: FAMILY[own] ?? own } as MotorDesign; return { ...e, a, uts, eu: MEASURED[own] ?? uniform(e.fy, uts, e.E, FRACTURE[own]), keep: (T) => Math.max(LEAST, strengthLeft(as, T)), soft: (T) => along(stiff, T) };
}

// ---- the parts of the nozzle ----
/**
 * What the parts of a nozzle are like as solids, by the keys of INSERTS and CONES. `E` (MPa), `a` (expansion, 1/K) and `uts` (tensile strength, MPa) are those of the library, along the grain or the plies. `nu`: Poisson's ratio, a typical value (GAME). `squeeze`: strength in compression ÷ that in tension.
 * `kind`: metal, brittle or fibre. `weak`: the direction with other numbers, across the grain or the plies: `along` the axis for graphite and for washers, whose grain and layers lie across the nozzle, and `through` the wall for wound cloth. Its `E` is a share of the other one, and without `uts` it is not judged.
 * `soft`, `keep`: stiffness and strength left when hot. `char`: °C at which the resin turns to char, which expands no further and is not judged. `fy`, `brittle`: of a metal, its yield strength, and the temperature under which it cracks without stretching; `most`: its elongation at fracture, where the library has one, and `eu` its uniform elongation, where it was measured. `rough`: its tensile strength is that of a bent bar, which is higher than that of a pulled one, so its share reads low. `stack`: loose washers, which this model takes as one block, so its stress is not judged.
 */
export interface NozzleSolid { lib: string; kind: 'metal' | 'brittle' | 'fibre'; E: number; nu: number; a: number; uts: number; squeeze: number; weak?: { way: 'along' | 'through'; E: number; a: number; uts?: number; squeeze?: number }; soft?: Curve; keep?: Curve; char?: number; fy?: number; brittle?: number; most?: number; eu?: number; rough?: true; stack?: true; game?: string }
/**
 * Bulk graphite: WANL has 27 MPa along the grain and 20 across it (the library has the 27), and 36 and 47 along it at 1720 and 2390 °C. Expansion across: SP-8115, 2.2 against 1.5; compression: SP-8115, 62 and 69 MPa. GAME: the grain lies round and across the nozzle, as a designer cuts the block, because the hoop tension is
 * the larger one. Fine graphite is pressed from all sides and is the same each way (library); its strength is that of a bent bar. It and carbon-carbon grow stronger when hot like bulk graphite and by 16.0 ÷ 13.5 (SP-8115). Carbon-carbon counts as woven in three directions, the same each way: laid in cloth it would split at some 5 MPa between the layers.
 * Pyrolytic graphite: washers, so the layers lie across the nozzle. Along the axis: expansion 22.7 (library, in its note), the rest SP-8115: 1.7 against 4.0 in stiffness, 2.8 MPa in tension and 310 in compression, where the layers bear 69. The part is a stack of washers. As one block, which it is here, its hot bore grows along the axis and pulls the cold outside with it, by up to 66 MPa; between loose washers there is no pull, they open. With the stiffness along the axis from 0.425 down to 0.01 of the other,
 * that pull goes from 66 to 0 MPa and the squeeze round the bore from 177 to 51, while the parts round it change by 0.01 of their strength at the most. So the parts round it are right, and the insert itself gets no share of its strength (`stack`).
 * Tungsten: yield at 500 and 900 °C 525 and 441 MPa measured on stress-relieved metal, against the 750 of the library when cold; above that, where it recrystallises, the shape of a published fit. It stretches only above 250 to 600 °C, by how it was made; 400 is the middle. Its uniform elongation there is 1.7 and 1.2%: 1.5 is the middle, where the rule for the metals would give 3.7. Molybdenum: rolled metal, 856, 710, 462 and 242 MPa at 20, 400, 800 and 1,000 °C,
 * above that the shape of Mo-30W (SNP); its plate is tough from 150 °C. Tungsten-copper: the table of the library, which also says that it breaks with almost no elongation under 250 °C. Above the melting point of copper, 1,083 °C, only the skeleton of tungsten carries. Stiffness: SNP; tungsten-copper that of tungsten (GAME).
 * Phenolics: stiffness and strength when hot CR-72973 (silica: only at 954 °C; glass takes that of silica, GAME). Across the plies SP-8115: carbon 0.68 of the stiffness, silica 0.18; its expansion 30 millionths each K, and that of carbon between 9.5 when cold and 56 at 400 °C, so 30 as well; glass 38. No numbers across glass and cotton:
 * those of silica (GAME). Glass cloth has 414 MPa along the warp (SP-8115) and 349 in compression. Moulded silica phenolic is chopped, so it is the same each way. The plies hold to each other with 5 to 6 MPa only (SP-8115). That is not judged: the largest tension there stands in sharp inner corners, where parts that are bonded in the model
 * meet, and it grows with a finer mesh, so the number would be that of the mesh.
 */
const GROW_HOT: Curve = [[20, 1], [1720, 1.33], [2390, 1.74]], CC_HOT: Curve = [[20, 1], [2204, 1.19]], W_SOFT: Curve = [[20, 1], [427, 0.968], [827, 0.926], [1227, 0.875], [1627, 0.816], [2027, 0.747]];
const phenolic = (lib: string, E: number, a: number, uts: number, squeeze: number, soft: Curve, keep: Curve, weak: [E: number, a: number] | null, game?: string, char = 400): NozzleSolid => ({ lib, kind: 'fibre', E: 1e3 * E, nu: 0.2, a: a * 1e-6, uts, squeeze, soft, keep, char, ...(weak ? { weak: { way: 'through', E: weak[0], a: weak[1] * 1e-6 } } : {}), ...(game ? { game } : {}) });
const stone = (lib: string, E: number, a: number, uts: number, squeeze: number, keep: Curve, weak?: NozzleSolid['weak'], game?: string): NozzleSolid => ({ lib, kind: 'brittle', E: 1e3 * E, nu: 0.2, a: a * 1e-6, uts, squeeze, keep, ...(weak ? { weak } : {}), ...(game ? { game } : {}) });
const ore = (lib: string, E: number, nu: number, a: number, uts: number, fy: number, brittle: number, soft: Curve, keep: Curve): NozzleSolid => ({ lib, kind: 'metal', E: 1e3 * E, nu, a: a * 1e-6, uts, fy, squeeze: 1, brittle, soft, keep });
const GRAPHITE = stone('Bulk graphite (ATJ)', 11, 4.5, 27, 2.3, GROW_HOT, { way: 'along', E: 1, a: 6.6e-6, uts: 20, squeeze: 3.45 }), SILICA: Curve = [[24, 1], [954, 0.73]], SILICA_HELD: Curve = [[24, 1], [399, 0.63], [954, 0.19]], CARBON_CLOTH: Curve = [[27, 1], [93, 0.81], [316, 0.61], [538, 0.55], [1093, 0.48]];
const CPHEN = phenolic('Carbon phenolic (ablative)', 15, 10, 70, 2, CARBON_CLOTH, [[27, 1], [93, 1], [316, 0.83], [538, 0.35], [1093, 0.05]], [0.68, 30]), CC = stone('Carbon-carbon (2D / 3D)', 60, 1, 200, 1, CC_HOT);
export const NOZZLE_SOLID: Record<string, NozzleSolid> = {
  graphite: GRAPHITE, block: GRAPHITE, fine: { ...stone('Graphite SIGRAFINE R4550 (isostatic)', 11.5, 4.2, 60, 2.17, GROW_HOT), rough: true }, cc: CC, pyro: { ...stone('Pyrolytic graphite (plate, a direction)', 30.3, 0.36, 128, 0.54, [[20, 1], [2204, 1.5]], { way: 'along', E: 0.425, a: 22.7e-6 }), stack: true },
  tungsten: { ...ore('Tungsten (pure, wrought)', 411, 0.28, 4.5, 800, 750, 400, W_SOFT, [[20, 1], [500, 0.7], [900, 0.59], [1200, 0.37], [1400, 0.25], [1600, 0.16], [2000, 0.05]]), eu: 0.015 },
  wcu: ore('Tungsten-copper (W-10Cu, infiltrated)', 330, 0.28, 6.4, 545, 515, 250, W_SOFT, [[250, 1], [538, 0.656], [1093, 0.295], [1649, 0.148]]),
  moly: { ...ore('Molybdenum (pure, stress relieved)', 320, 0.31, 5, 640, 590, 150, [[20, 1], [427, 0.945], [827, 0.892], [1227, 0.811], [1627, 0.675]], [[20, 1], [400, 0.83], [800, 0.54], [1000, 0.283], [1250, 0.17], [1500, 0.1], [1750, 0.05]]), most: FRACTURE.moly },
  ldphen: phenolic('Low-density carbon phenolic (ablative)', 10, 10, 47, 2, CARBON_CLOTH, [[27, 1], [93, 1], [316, 0.83], [538, 0.35], [1093, 0.05]], [0.68, 30], 'E a uts'), // no source for its stiffness, expansion or strength: two thirds of carbon phenolic, and its expansion (GAME)
  cphen: CPHEN, sphen: phenolic('Silica phenolic (ablative)', 12, 7, 52, 1.35, SILICA, SILICA_HELD, [0.18, 30]), moulded: phenolic('Silica phenolic (ablative)', 12, 7, 52, 1.35, SILICA, SILICA_HELD, null),
  gphen: phenolic('Glass phenolic (ablative)', 31.7, 8.3, 414, 0.84, SILICA, SILICA_HELD, [0.18, 38]), cotton: phenolic('Tufnol Carp cotton/phenolic (PF CC 305)', 6.5, 19, 68, 2.4, [[27, 1], [93, 0.85], [149, 0.79], [316, 0.68], [399, 0.62], [954, 0.3]], [[27, 1], [93, 0.94], [149, 0.9], [316, 0.75], [399, 0.69], [954, 0.22]], [0.18, 38], undefined, 300),
};
