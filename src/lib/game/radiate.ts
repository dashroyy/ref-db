// The light and the heat that a hot surface sends out. Every surface sends out less than a black body of its temperature: its emissivity is the share. A
// share is good for a band of wavelengths only. Here there are two: `eye`, red light, for the glow in the picture, and `camera`, 8 to 14 µm, for the
// infrared camera. Temperatures come from heat.ts, which does not read anything from here. Pure: no DOM and no three.js. The text for the graphics card
// stands beside the formulas, so that the two stay the same.
import { TOUGH, familyOf } from './stock.ts';
import type { RouteKey } from './make.ts';
import type { MotorDesign } from './motor.ts';

// ---- the glow ----
/** c2 ÷ λ of the three colours, K: Wien's law at 610, 545 and 461 nm. `WHITE` is the light of 2500 K on this scale, 1 in red. The flame has the same numbers (`glow` in plume.ts). */
export const BANDS = [23600, 26400, 31200] as const, WHITE = [1, 0.44, 0.125] as const, GLOW_AT = 2500;
/** The light of a black body in red, green and blue. Times the emissivity it is that of a grey one. */
export const glow = (K: number): [number, number, number] => BANDS.map((b, i) => WHITE[i] * Math.exp(-b * (1 / K - 1 / GLOW_AT))) as [number, number, number];
/** cd/m² for a luminance of 1 on the scale of `glow`, from Planck's law and the CIE curve of the eye: 1.05e7 at 2500 K, 1.2e7 at 1400 K, 1.4e7 at 1000 K. */
export const NIT = 1.2e7;
/** How bright `glow` is in a picture where a light of strength `units` stands for `lux`: a white wall in that light sends out lux ÷ π, and units ÷ π in the picture. */
export const openTo = (lux: number, units: number) => (NIT * units) / lux;
/** The range from a dull red wall to a white throat is far wider than that of a picture. Up to `KNEE` the picture keeps the light as it is; above, each colour goes by the logarithm, as film and the eye do: so a part goes from red over orange and yellow to white. */
export const KNEE = 0.6;
export const shoulder = (v: number, a: number) => (v <= KNEE ? v : KNEE * (1 + a * Math.log(v / KNEE)));
/** The slope of that for a brightest place of `top`, so that it does not pass `hold`. */
export const slopeFor = (top: number, hold: number) => (top <= KNEE ? 1 : Math.min(1, (hold / KNEE - 1) / Math.log(top / KNEE)));

/** The share of all that a point of a bore sees that is the opening, `far` diameters away. At the edge of the opening it is one half. */
export const openingOf = (far: number) => { const z = Math.max(0, far); return (z * z + 0.5) / Math.sqrt(z * z + 1) - z; };
/** A wall that sees hot walls sends on what they send to it. With a share `open` of its view open to the cold, and the same temperature all round, it acts like a surface of this emissivity. */
export const cavity = (e: number, open: number) => e / (e + open - e * open);

// ---- the infrared camera ----
const C2 = 14388, A = 9.41, B = 166; // c2 in µm·K, and the fit of A T + B to 8–14 µm: within 1.2 °C from −60 to 3000 °C
/** What a flat detector from 8 to 14 µm gets from a black body at T °C, on a scale of its own (the form of Sakuma and Hattori, which can be turned round). */
export const inBand = (T: number) => 1 / (Math.exp(C2 / (A * (T + 273) + B)) - 1);
/** The temperature, °C, that belongs to such a signal. */
export const fromBand = (s: number) => (C2 / Math.log(1 + 1 / Math.max(s, 1e-4)) - B) / A - 273;
/** What the camera reads, °C: a surface at T °C sends out `e` of its own and mirrors 1 − e of what stands round it (at `around` °C). The camera takes `set` for its emissivity, and 20 °C for what stands round it. */
export const reads = (T: number, e: number, set: number, around = 20) => fromBand((e * inBand(T) + (1 - e) * inBand(around) - (1 - set) * inBand(20)) / set);

export const RADIATE_GLSL = /* glsl */ `
vec3 glowOf(float K){ return exp(-vec3(${BANDS.map((v) => v.toFixed(1)).join()}) * (1.0 / K - 1.0 / ${GLOW_AT.toFixed(1)})) * vec3(${WHITE.map((v) => v.toFixed(3)).join()}); }
vec3 shoulderOf(vec3 v, float a){ return mix(v, ${KNEE.toFixed(3)} * (1.0 + a * log(max(v, ${KNEE.toFixed(3)}) / ${KNEE.toFixed(3)})), step(${KNEE.toFixed(3)}, v)); }
float openingOf(float z){ z = max(z, 0.0); return (z * z + 0.5) / sqrt(z * z + 1.0) - z; }
float cavityOf(float e, float open){ return e / (e + open - e * open); }
float inBand(float T){ return 1.0 / (exp(${C2.toFixed(1)} / (${A.toFixed(3)} * (T + 273.0) + ${B.toFixed(1)})) - 1.0); }
float fromBand(float s){ return (${C2.toFixed(1)} / log(1.0 + 1.0 / max(s, 1e-4)) - ${B.toFixed(1)}) / ${A.toFixed(3)} - 273.0; }
// the emissivity seen at an angle, c its cosine: rough carbon, paint and rubber lose it only near the edge, and bare metal gains it there
float aslant(float e, float c, float metal){ return mix(e * (1.0 - 0.65 * pow(1.0 - c, 4.0)), min(0.95, e * min(1.0 / max(c, 0.05), 2.2)), metal); }`;

// ---- the surfaces ----
/** Where a value comes from. Without a source it is a game value: a usual size for such a surface, chosen here. */
export const SOURCES = {
  henninger: 'J. H. Henninger, Solar Absorptance and Thermal Emittance of Some Common Spacecraft Thermal-Control Coatings, NASA RP-1121, 1984',
  wilson: 'R. G. Wilson, Hemispherical Spectral Emittance of Ablation Chars, Carbon, and Zirconia to 3700 K, NASA TN D-2704, 1965',
  branstetter: 'J. R. Branstetter, Formulas for Radiant Heat Transfer Between Nongray Parallel Plates of Polished Refractory Metals, NASA TN D-2902, 1965',
  richmond: 'J. C. Richmond and J. E. Stewart, Spectral Emittance of Uncoated and Ceramic-Coated Inconel and Type 321 Stainless Steel, NASA Memo 4-9-59W, 1959',
  shurtz: 'R. C. Shurtz, Total Hemispherical Emissivity of Metals Applicable to Radiant Heat Testing, SAND2018-13271, 2018',
  taylor: 'S. Taylor and others, Investigating Relationship between Surface Topography and Emissivity of Metallic Additively Manufactured Parts, SAND2020-4863J, 2020',
  gonzalez: 'L. González-Fernández and others, Infrared normal spectral emissivity of Ti-6Al-4V alloy in the 500–1150 K temperature range, 2012 (OSTI 22154528)', // the summary only: 0.35 at 2.5 µm, falling to 0.10 at 22 µm
  adebayo: 'P. O. Adebayo-Ige and others, Surface normal emissivity measurements in uncoated and oxidized B-coated plasma facing component materials in the long wavelength infrared spectrum, Nuclear Materials and Energy 47 (2026) 102111 (OSTI 3030199)', // 7.7 to 9.4 µm, 100 to 500 °C
} as const;
export type Source = keyof typeof SOURCES;
/** Two emissivities, each with its source. */
export interface Finish { eye: number; camera: number; eyeFrom?: Source; cameraFrom?: Source }
/** A surface as it is made, and what heat makes of it (oxide on metal, char on the rest) for good: from `from` °C it begins, at `to` it is done. The two temperatures are game values. `bare`: metal that nothing covers, so the way it was made shows (MARKS). */
export interface Surface { name: string; fresh: Finish; hot: Finish; from: number; to: number; metal: boolean; bare?: boolean }
const metal = (name: string, fresh: Finish, hot: Finish, from: number, to: number): Surface => ({ name, fresh, hot, from, to, metal: true, bare: true }), dull = (name: string, fresh: Finish, hot: Finish = fresh, from = 350, to = 700): Surface => ({ name, fresh, hot, from, to, metal: false });
const CHAR: Finish = { eye: 0.92, camera: 0.9, eyeFrom: 'wilson' }, OXIDE: Finish = { eye: 0.8, camera: 0.75, cameraFrom: 'richmond' };
/**
 * Every surface that the game shows. Most sources give one share for all the heat of a surface near room temperature. Nearly half of that heat lies between 8 and 14 µm, and the share of a metal changes slowly there, so it stands for the camera.
 * Steel and stainless steel, turned: the mean of smooth stainless steel with the marks of the tool on it, 0.21; polished it has 0.15, and coarse 0.35 (SAND2018-13271, tables 2-3 and 3-1). No source for bare low-alloy steel was found, so it has the same. Dark from the furnace: a thin oxide, 0.27 there.
 * Stainless steel and Inconel oxidise slowly: after 2 h up to 575 °C most of a 17-4PH part still had 0.16 to 0.29, and Inconel had 0.52 after 5 minutes at 1,100 °C (tables 2-1 and 2-6). Bare titanium: 0.35 × (2.5 ÷ λ)^0.58 goes through both ends that its source gives, and is 0.15 at 10.5 µm.
 * Aluminium: buffed 0.03, polished 0.04, sandblasted 0.41 (RP-1121; SAND2018-13271), so 0.08 for a turned one lies where it should, but nobody measured it. 2219 wears its conversion coat, and magnesium its chromate, as they do in the picture.
 */
export const SURFACES = {
  steel: metal('Steel', { eye: 0.4, camera: 0.21, cameraFrom: 'shurtz' }, OXIDE, 250, 600),
  furnace: metal('Steel, dark from the furnace', { eye: 0.6, camera: 0.27, cameraFrom: 'shurtz' }, OXIDE, 300, 600),
  ss: metal('Stainless steel', { eye: 0.4, camera: 0.21, cameraFrom: 'shurtz' }, OXIDE, 600, 1100),
  ti: metal('Titanium', { eye: 0.5, camera: 0.15, cameraFrom: 'gonzalez' }, { eye: 0.7, camera: 0.5 }, 400, 800),
  al: metal('Aluminium', { eye: 0.15, camera: 0.08 }, { eye: 0.2, camera: 0.15 }, 300, 600),
  alcoat: { ...metal('Aluminium with a conversion coat', { eye: 0.25, camera: 0.11, cameraFrom: 'henninger' }, { eye: 0.25, camera: 0.15 }, 300, 600), bare: false },
  mg: dull('Magnesium with a chromate coat', { eye: 0.7, camera: 0.65, cameraFrom: 'henninger' }, { eye: 0.7, camera: 0.65 }, 250, 500),
  ni: metal('Inconel', { eye: 0.4, camera: 0.21, cameraFrom: 'shurtz' }, OXIDE, 600, 1200),
  wound: dull('Wound fibre under a coat of resin', { eye: 0.85, camera: 0.88 }, CHAR),
  paint: dull('Paint, any colour', { eye: 0.85, camera: 0.9, cameraFrom: 'henninger' }, CHAR),
  rubber: dull('Rubber insulation', { eye: 0.9, camera: 0.9 }, CHAR),
  cork: dull('Cork', { eye: 0.8, camera: 0.9 }, CHAR),
  cotton: dull('Cotton phenolic', { eye: 0.8, camera: 0.9 }, CHAR),
  phenolic: dull('Carbon phenolic', { eye: 0.9, camera: 0.9 }, CHAR),
  glassy: dull('Silica or glass phenolic', { eye: 0.7, camera: 0.88 }, { eye: 0.8, camera: 0.85 }),
  graphite: dull('Graphite', { eye: 0.93, camera: 0.83, eyeFrom: 'wilson', cameraFrom: 'adebayo' }),
  fine: dull('Fine-grained graphite', { eye: 0.93, camera: 0.88, eyeFrom: 'wilson', cameraFrom: 'adebayo' }, { eye: 0.93, camera: 0.76, eyeFrom: 'wilson', cameraFrom: 'adebayo' }, 200, 500), // 0.96 to 0.98 near 150 °C, and 0.76 at 500 °C
  pyro: dull('Pyrolytic graphite', { eye: 0.9, camera: 0.8 }),
  cc: dull('Carbon-carbon', { eye: 0.93, camera: 0.85 }),
  tungsten: metal('Tungsten, polished', { eye: 0.43, camera: 0.05, eyeFrom: 'branstetter', cameraFrom: 'branstetter' }, { eye: 0.43, camera: 0.05, eyeFrom: 'branstetter', cameraFrom: 'branstetter' }, 3000, 3100),
  wcu: metal('Tungsten-copper', { eye: 0.4, camera: 0.05 }, { eye: 0.43, camera: 0.05 }, 1100, 1400),
  moly: metal('Molybdenum', { eye: 0.37, camera: 0.11, cameraFrom: 'adebayo' }, { eye: 0.37, camera: 0.12, cameraFrom: 'adebayo' }, 200, 500), // the alloy TZM, not polished
  black: dull('Black oxide on steel', { eye: 0.8, camera: 0.7 }),
  charge: dull('Propellant', { eye: 0.9, camera: 0.9 }),
} satisfies Record<string, Surface>;
export type Skin = keyof typeof SURFACES;
/**
 * What the way a case is made leaves on bare metal, and how much more or less heat it then sends out than a turned one (`times`). Rolled sheet is smoother: 0.11 where the same stainless steel has 0.14 when machined (RP-1121). The rollers of flow forming leave
 * such a surface too (GAME: no measurement found). A deposited case is turned at the end. A printed one stays as rough as it comes out of the powder: 316 steel had 0.12 to 0.25, 0.18 on average, where a sanded piece had 0.095 (SAND2020-4863J, fig. 6), and by a camera for 8 to 13 µm
 * about 0.31 where milled pieces had 0.25 (SAND2018-8585C). So 1.9 and 1.25 times; 1.5 lies between them. All of it was measured on steel and is used for every metal here (GAME). A weld is not drawn: no source shows one that a camera could tell from its sheet once it has been cleaned.
 * `rough`: added to the roughness of the metal in the normal picture (materials.ts), by eye.
 */
export const MARKS: Record<RouteKey, { say: string; times: number; rough: number; from?: Source }> = {
  weld: { say: 'rolled', times: 0.79, rough: -0.04, from: 'henninger' }, flow: { say: 'smooth from the rollers', times: 0.79, rough: -0.04 }, bar: { say: 'turned', times: 1, rough: 0 }, waam: { say: 'turned', times: 1, rough: 0 }, lpbf: { say: 'rough from the printer', times: 1.5, rough: 0.2, from: 'taylor' }, wound: { say: 'wound', times: 1, rough: 0 },
};
/** The parts with a surface of their own. The first seven are the `Stuff` of outline.ts. `coat`: a plate or a band that stands on the case. `steel`: the pins of a pinned joint and the washers. */
export type Has = 'case' | 'closure' | 'insulation' | 'wrap' | 'insert' | 'backing' | 'cone' | 'bolts' | 'steel' | 'seal' | 'charge' | 'coat';
/** The surface that belongs to each material that can be chosen (stock.ts): of a case, of the nozzle, of the closures and of the insulation. A test looks that none is missing, so none can borrow the values of another in silence. A key that no list knows any more counts as the material that the model takes for it (motor.ts). */
export const CASE_SKIN: Record<string, Skin> = { d6ac: 'steel', maraging: 'furnace', s300m: 'steel', hp9430: 'steel', cdv: 'steel', s4130: 'furnace', ph174: 'ss', titanium: 'ti', tista: 'ti', aluminium: 'al', al7068: 'al', al2219: 'alcoat', alli: 'al', al6061: 'al', mg: 'mg', inconel: 'ni', carbon: 'wound', t800: 'wound', bmi: 'wound', aramid: 'wound', glass: 'wound' };
export const HOT_SKIN: Record<string, Skin> = { graphite: 'graphite', fine: 'fine', pyro: 'pyro', block: 'graphite', cc: 'cc', tungsten: 'tungsten', wcu: 'wcu', moly: 'moly', cphen: 'phenolic', cotton: 'cotton', sphen: 'glassy', gphen: 'glassy', moulded: 'glassy' };
export const END_SKIN: Record<string, Skin> = { al: 'al', al7068: 'al', al6082: 'al', mg: 'mg', ti: 'ti', steel: 'steel', d6ac: 'steel' }, LINER_SKIN: Record<string, Skin> = { epdm: 'rubber', epdmc: 'rubber', nbr: 'rubber', silicone: 'rubber', cork: 'cork', cotton: 'cotton' };
const pick = (list: Record<string, Skin>, key: string | undefined, usual: string): Skin => list[key !== undefined && Object.hasOwn(list, key) ? key : usual];
export const isPainted = (d: MotorDesign) => !!d.paint && d.paint !== 'bare';
/** The surface of each part of a design. The wrap behind the insert is of the material of the cone, as in the heat model (insertWall in motor.ts), and what backs a sleeve of metal is graphite there too. */
export function skinsOf(d: MotorDesign): Record<Has, Skin> {
  const cone = pick(HOT_SKIN, d.coneMat, 'cphen');
  return { case: isPainted(d) ? 'paint' : pick(CASE_SKIN, d.caseMat, 'd6ac'), closure: pick(END_SKIN, d.closureMat, 'al'), insulation: pick(LINER_SKIN, d.insul, 'epdm'), wrap: cone, insert: pick(HOT_SKIN, d.insert, 'graphite'), backing: 'graphite', cone, bolts: 'black', steel: 'steel', seal: 'rubber', charge: 'charge', coat: 'paint' };
}
/** How the case of a design is made. Without a choice it is the usual way for its metal, as in makeOf (make.ts), which a test compares. */
export const routeOf = (d: MotorDesign): RouteKey => { const mat = d.caseMat ?? 'd6ac', fam = familyOf(mat); return d.make?.route ?? (fam === 'wound' ? 'wound' : TOUGH[mat]?.weld ?? true ? 'weld' : fam === 'ti' || fam === 'mg' ? 'bar' : 'flow'); };
/** The surface of a part of a design with the marks of how it was made. The closures, the pins and the washers are turned. Heat makes one oxide of them all. */
export function surfaceOf(d: MotorDesign, has: Has): Surface {
  const s: Surface = SURFACES[skinsOf(d)[has]]; if (!s.bare || (has !== 'case' && has !== 'closure' && has !== 'steel')) return s; const f = MARKS[has === 'case' ? routeOf(d) : 'bar'];
  return { ...s, name: `${s.name}, ${f.say}`, fresh: { ...s.fresh, camera: Math.min(s.hot.camera, +(s.fresh.camera * f.times).toFixed(3)) } };
}
/** What the infrared camera makes of a surface, in plain words. `''` for one between the two. */
export const seenAs = (e: number) => (e < 0.45 ? 'Shiny metal: it sends out little heat and mirrors its colder surroundings, so it looks colder than it is' : e >= 0.75 ? 'Dull: it sends out nearly all it can, so the camera reads nearly right' : '');
/** How far heat has changed a surface for good, 0–1, from the hottest that it has been, °C. */
export const changed = (s: Surface, peak: number) => { const k = Math.min(1, Math.max(0, (peak - s.from) / (s.to - s.from))); return k * k * (3 - 2 * k); };
/** The emissivity of a surface that has been at `peak` °C. */
export const emissivity = (s: Surface, band: 'eye' | 'camera', peak = 20) => { const k = changed(s, peak); return s.fresh[band] + k * (s.hot[band] - s.fresh[band]); };

/**
 * Temper colours: a thin oxide shows as straw, then brown, purple and blue, by the hottest that the metal has been. The temperatures of steel are the usual ones of a workshop
 * chart, which holds for minutes at heat; titanium takes the same colours later (its two ends are game values), and so does stainless steel: straw near 290 °C and blue near 600 °C, the usual chart for grade 304. Each colour multiplies that of the metal.
 */
export const TEMPER: [number, [number, number, number]][] = [[195, [1, 1, 1]], [215, [0.98, 0.93, 0.76]], [235, [0.92, 0.76, 0.42]], [255, [0.7, 0.45, 0.36]], [275, [0.5, 0.34, 0.58]], [295, [0.27, 0.36, 0.78]], [320, [0.46, 0.62, 0.86]], [370, [0.66, 0.7, 0.74]]];
/** What heat does to paint and to the resin of a wound case, by the hottest that they have been. First it turns yellow and brown: these colours multiply its own. Then, from one °C to another, it takes a colour that hangs on
 * nothing: char, black as soot, and grey ash where the char has burned away. Game values. */
export const SCORCH: typeof TEMPER = [[195, [1, 1, 1]], [240, [0.96, 0.84, 0.58]], [290, [0.6, 0.39, 0.22]]], CHARRED: [from: number, to: number, [number, number, number]][] = [[280, 400, [0.034, 0.029, 0.026]], [480, 660, [0.07, 0.067, 0.063]]];
/** Letters, a plate and a band on a case are thin. Between these two, °C, they flake and burn off, before they are hot enough to give light, and what they stood on shows again. Game values. */
export const BURNT = [470, 620] as const;
/** The temperature on the scale of steel that gives the same colour is a + b T. [0, −1]: paint or resin, which chars. [0, 0]: a surface that keeps its colour. */
export const temperOf = (skin: Skin): [a: number, b: number] => (skin === 'steel' || skin === 'furnace' ? [0, 1] : skin === 'ss' ? [116, 0.34] : skin === 'ti' ? [195 - 370 * 0.6, 0.6] : skin === 'paint' || skin === 'wound' ? [0, -1] : [0, 0]);
const ramp = (name: string, of: typeof TEMPER) => `vec3 ${name}(float T){ vec3 c = vec3(1.0); ${of.slice(1).map(([b, q], i) => `c = mix(c, vec3(${q.map((v) => v.toFixed(3)).join()}), clamp((T - ${of[i][0].toFixed(1)}) / ${(b - of[i][0]).toFixed(1)}, 0.0, 1.0));`).join(' ')} return c; }`;
export const TEMPER_GLSL = ramp('temper', TEMPER), SCORCH_GLSL = `${ramp('brownOf', SCORCH)} vec3 scorched(vec3 c, float T){ c *= brownOf(T); ${CHARRED.map(([a, b, q]) => `c = mix(c, vec3(${q.join()}), smoothstep(${a.toFixed(1)}, ${b.toFixed(1)}, T));`).join(' ')} return c; }`;
