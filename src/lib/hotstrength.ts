// The strength that a material keeps when it is hot: one table for the whole site (the calculator of Design allowables, the material chart and
// the page on insulation). Each curve is the share of the strength at room temperature, tested AT the temperature, with straight lines between its points, and says
// where it is from and how long the metal was hot before the test. A motor case is hot for seconds to minutes, so a curve for 30 minutes is taken where there is one: age-hardened
// aluminium loses much more in 100 hours. Screening only: a design takes the allowable of its own alloy, temper and time.
// The game judges its hot cases by the same table since version 8 of its contracts (strengthLeft in game/hotwall.ts); tests/in-step.test.ts holds the two together.

export type Curve = [temp: number, share: number][];
/** `u`: ultimate strength. `y`: yield strength, where the source gives one; without it the yield is taken to fall as the ultimate does. `soak`: time at temperature before the test. */
export interface HotStrength { name: string; u: Curve; y?: Curve; soak: string; src: string }

const HANDBOOK = (alloy: string, fig: string) => `NASA Materials Data Handbook, ${alloy} (1972), ${fig}, read from the curve`;
export const HOT_STRENGTH: Record<string, HotStrength> = {
  steel: { name: 'Low-alloy steel', soak: 'not given (short-time test)', src: 'the MIL-HDBK-5J tables of H-11 Mod and HP 9-4-20 in the material library, to 400 °C within 3%. Above 400 °C it is an estimate for a steel with a lower temper',
    u: [[20, 1], [100, 0.96], [200, 0.92], [300, 0.88], [400, 0.8], [500, 0.62], [600, 0.38]] },
  ss: { name: 'Stainless steel, annealed', soak: 'not given (short-time test)', src: 'mean of the producers’ tables of 304, 316, 347H and Nitronic 50 in the material library, each within 10% for the ultimate',
    u: [[20, 1], [100, 0.92], [200, 0.84], [300, 0.8], [400, 0.77], [500, 0.72], [600, 0.65], [700, 0.5], [760, 0.42], [816, 0.28]],
    y: [[20, 1], [100, 0.85], [200, 0.7], [300, 0.62], [400, 0.57], [500, 0.52], [600, 0.48], [700, 0.44], [760, 0.4], [816, 0.28]] },
  ph: { name: 'Stainless steel, hardened (17-4PH, 15-5PH, 13-8Mo)', soak: 'not given (short-time test)', src: 'MIL-HDBK-5G and the producers’ tables of 17-4PH, AM-355, PH15-7Mo and Greek Ascoloy in the material library',
    u: [[20, 1], [204, 0.9], [316, 0.84], [371, 0.81], [427, 0.78], [482, 0.7], [538, 0.59]] },
  ti: { name: 'Titanium alloy', soak: 'up to 100 hours', src: HANDBOOK('Titanium 6Al-4V', 'Figs. 7.4133 and 7.4134, annealed sheet and bar'),
    u: [[20, 1], [100, 0.9], [200, 0.8], [300, 0.72], [400, 0.65], [500, 0.58]], y: [[20, 1], [93, 0.88], [204, 0.75], [316, 0.67], [427, 0.62], [482, 0.55]] },
  al: { name: 'Aluminium alloy, 7000 series and general', soak: '30 minutes', src: HANDBOOK('Aluminum Alloy 7075', 'Figs. 7.4132 and 7.4133, 7075-T6'),
    u: [[20, 1], [100, 0.87], [121, 0.82], [149, 0.74], [177, 0.62], [204, 0.5], [232, 0.31]], y: [[20, 1], [100, 0.9], [121, 0.85], [149, 0.77], [177, 0.69], [204, 0.55], [232, 0.33]] },
  al6: { name: 'Aluminium 6061-T6, 6082-T6', soak: '30 minutes', src: HANDBOOK('Aluminum Alloy 6061', 'Fig. 7.4133, 6061-T6'),
    u: [[20, 1], [93, 0.97], [149, 0.9], [204, 0.76], [260, 0.49], [316, 0.26], [371, 0.13]], y: [[20, 1], [93, 0.97], [149, 0.92], [204, 0.78], [260, 0.53], [316, 0.27], [371, 0.14]] },
  al2219: { name: 'Aluminium 2219', soak: '100 hours', src: HANDBOOK('Aluminum Alloy 2219', 'Fig. 7.4143, T6 extrusion'),
    u: [[20, 1], [93, 0.92], [149, 0.8], [204, 0.65], [260, 0.45]], y: [[20, 1], [93, 0.98], [149, 0.9], [204, 0.79], [260, 0.54]] },
  ni: { name: 'Nickel alloy, age hardened', soak: 'not given (short-time test)', src: 'mean of the producers’ tables of 725, 783, 901, 907, 242, 115 and PK33 in the material library',
    u: [[20, 1], [200, 0.94], [400, 0.89], [500, 0.87], [600, 0.84], [700, 0.75], [760, 0.62], [800, 0.55], [900, 0.3]] },
  ni718: { name: 'Inconel 718', soak: 'not given (short-time test)', src: HANDBOOK('Inconel Alloy 718', 'Fig. 7.4145, aged bar'),
    u: [[20, 1], [204, 0.96], [400, 0.89], [538, 0.85], [600, 0.82], [649, 0.79], [704, 0.73], [760, 0.51]] },
  a286: { name: 'A286', soak: 'up to 1,000 hours', src: HANDBOOK('A-286', 'Figs. 7.4141 and 7.4142, aged'),
    u: [[20, 1], [100, 0.95], [204, 0.92], [427, 0.89], [538, 0.82], [593, 0.76], [649, 0.68], [704, 0.55], [760, 0.39]], y: [[20, 1], [100, 0.95], [204, 0.9], [427, 0.84], [538, 0.81], [593, 0.76], [649, 0.65]] },
};
/** The other families of the material chart. No source was found for these: they are only good for a first look. */
const NO_SOURCE: Record<string, Curve> = {
  mg: [[20, 1], [100, 0.8], [150, 0.6], [200, 0.4]], cu: [[20, 1], [100, 0.9], [200, 0.8], [300, 0.6]], refract: [[20, 1], [500, 0.7], [1000, 0.5], [1500, 0.35]],
  comp: [[20, 1], [80, 0.9], [120, 0.7], [150, 0.45]], poly: [[20, 1], [60, 0.8], [100, 0.55], [150, 0.3]], elast: [[20, 1], [100, 0.7], [200, 0.4]], cc: [[20, 1], [3000, 1]],
};
/** The curve of a material of the library: that of its alloy where there is one, or that of its family. Hardened stainless steels fall much less than annealed ones. */
export function curveKey(name: string, family: string): string {
  if (family === 'ss') return /^(17-|15-5|13-8|PH15|Custom|AM-35|Greek|FV520|Ferrium|1\.4313|1\.4418|440C|431|Stainless 4(10|16|20))/.test(name) ? 'ph' : 'ss';
  if (family === 'al') return /2219/.test(name) ? 'al2219' : /60(61|82|63|66)-T6|6351-T6|6013-T6/.test(name) ? 'al6' : 'al';
  if (family === 'ni') return /718/.test(name) ? 'ni718' : /A-?286/.test(name) ? 'a286' : 'ni';
  return family;
}
/** The share of the strength at room temperature that is left at T, °C. Beyond the end of a curve there is no estimate: NaN. */
export function hotShare(key: string, T: number, of: 'u' | 'y' = 'u'): number {
  const q = HOT_STRENGTH[key], c = (q && (of === 'y' ? q.y : q.u)) ?? q?.u ?? NO_SOURCE[key]; if (!c) return NaN; if (T <= c[0][0]) return 1;
  for (let i = 1; i < c.length; i++) if (T <= c[i][0]) { const [t0, f0] = c[i - 1], [t1, f1] = c[i]; return f0 + ((f1 - f0) * (T - t0)) / (t1 - t0); }
  return NaN;
}
/** The points of a curve, and whether it has a source. */
export const curveOf = (key: string, of: 'u' | 'y' = 'u'): { points: Curve; sourced: boolean } => { const q = HOT_STRENGTH[key]; return { points: (q && (of === 'y' ? q.y : q.u)) ?? q?.u ?? NO_SOURCE[key] ?? [], sourced: !!q }; };
/** The last share of a curve, for a chart that has to put every material somewhere. */
export const lastShare = (key: string, of: 'u' | 'y' = 'u'): number => { const q = HOT_STRENGTH[key], c = (q && (of === 'y' ? q.y : q.u)) ?? q?.u ?? NO_SOURCE[key]; return c ? c[c.length - 1][1] : 1; };
