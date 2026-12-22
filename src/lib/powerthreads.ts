// Limits of size for the threads that move loads: ISO metric trapezoidal (ISO 2904 sizes, ISO 2903 tolerances) and
// general-purpose Acme (NBS Handbook H28, 1957, part III). Trapezoidal in mm, Acme in inch.
import R from '../data/threadref.json' with { type: 'json' };

type Grade = Record<string, number>;
const r3 = (v: number) => Math.round(v * 1000 + 1e-6) / 1000;
const r4 = (v: number) => Math.round(v * 10000 + 1e-6) / 10000;
const inRange = (d: number, P: number) => (r: { over: number; upTo: number; P: number }) => d > r.over && d <= r.upTo && r.P === P;

export interface TrapLimits {
  screw: { dmax: number; dmin: number; d2max: number; d2min: number; d3max: number; d3min: number };
  nut: { D4min: number; D2min: number; D2max: number; D1min: number; D1max: number };
}
/** Limits of a trapezoidal pair, for example '7e' and '7H'. Undefined where ISO 2903 has no tolerance for the size. */
export function trapLimits(d: number, P: number, screw: string, nut: string): TrapLimits | undefined {
  const s = R.trapSizes.find((x) => x.d === d && x.P === P), dev = R.trapDev.find((x) => x.P === P), cr = R.trapCrest.find((x) => x.P === P);
  const Td2 = (R.trapTd2.find(inRange(d, P)) as unknown as Grade | undefined)?.[screw[0]], TD2 = (R.trapTD2.find(inRange(d, P)) as unknown as Grade | undefined)?.[nut[0]];
  const es = screw[1] === 'e' ? dev?.es_e : dev?.es_c; // negative, µm
  if (!s || !cr || es === undefined || !Td2 || !TD2) return undefined;
  const d2max = r3(s.d2 + es / 1000);
  return {
    // the minor diameter of the screw starts at the basic d3, and its tolerance is 1.25·Td2 + |es|
    screw: { dmax: d, dmin: r3(d - cr.Td_4h / 1000), d2max, d2min: r3(d2max - Td2 / 1000), d3max: s.d3, d3min: r3(s.d3 - (1.25 * Td2 - es) / 1000) },
    nut: { D4min: s.D4, D2min: s.d2, D2max: r3(s.d2 + TD2 / 1000), D1min: s.D1, D1max: r3(s.D1 + cr.TD1_4H / 1000) },
  };
}

const ACME = { '2G': { k: 1, a: 0.03, b: 0.006 }, '3G': { k: 0.75, a: 0.014, b: 0.0028 }, '4G': { k: 0.5, a: 0.01, b: 0.002 } };
export type AcmeClass = keyof typeof ACME;
/** Pitch diameter limits of a general-purpose Acme thread, inch. */
export function acmeLimits(size: string, cls: AcmeClass) {
  const s = R.acme.find((x) => x.size === size), c = ACME[cls];
  if (!s) return undefined;
  const tol = c.a * Math.sqrt(s.p) + c.b * Math.sqrt(s.D), d2max = s.D - s.p / 2 - c.k * s.allowance2G;
  return { tol: r4(tol), d2max: r4(d2max), d2min: r4(d2max - tol), D2min: r4(s.D - s.p / 2), D2max: r4(s.D - s.p / 2 + tol) };
}
