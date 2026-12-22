// ISO 965-1 tolerances for ISO metric threads: any class of a size, from the tables of the standard (src/data/iso965.json).
// The tables were calculated from formulas and then rounded and smoothed, so at some cells they differ from the formulas.
// The standard says that the table value applies. A grade that the standard leaves blank at a pitch has no limits here.
// Units: mm in and out; tolerances and deviations in µm.
import T from '../data/iso965.json' with { type: 'json' };

const R40 = [100, 106, 112, 118, 125, 132, 140, 150, 160, 170, 180, 190, 200, 212, 224, 236, 250, 265, 280, 300, 315, 335, 355, 375, 400, 425, 450, 475, 500, 530, 560, 600, 630, 670, 710, 750, 800, 850, 900, 950];
/** Nearest value of the R40 series (ISO 3), on a log scale. */
export function r40(v: number) {
  const k = Math.round(40 * Math.log10(v)); // nearest step of 10^(1/40): rounds at the geometric mid-point
  return R40[((k % 40) + 40) % 40] * 10 ** (Math.floor(k / 40) - 2);
}

type Grades = Record<string, number>;
interface Crest { P: number; Td: Grades; TD1: Grades; e?: number; f?: number; g?: number }
interface Pitch { over: number; upTo: number; P: number; Td2: Grades; TD2: Grades; N: [number, number] | null }
const crestRow = (P: number) => (T.crest as unknown as Crest[]).find((r) => r.P === P);
const pitchRow = (d: number, P: number) => (T.pitch as unknown as Pitch[]).find((r) => d > r.over && d <= r.upTo && r.P === P);

/** Td: tolerance of the external major diameter. */
export const tolMajor = (P: number, g: number) => crestRow(P)?.Td[g];
/** TD1: tolerance of the internal minor diameter. */
export const tolMinor = (P: number, g: number) => crestRow(P)?.TD1[g];
/** Td2 and TD2: tolerances of the external and internal pitch diameters. */
export const tolPitchExt = (d: number, P: number, g: number) => pitchRow(d, P)?.Td2[g];
export const tolPitchInt = (d: number, P: number, g: number) => pitchRow(d, P)?.TD2[g];
/** The normal length of engagement N, mm: more than the first value, not more than the second. */
export const engagementN = (d: number, P: number) => pitchRow(d, P)?.N ?? undefined;
/** The fundamental deviation: es (negative) for e, f, g, h; EI (positive) for G, H. Undefined where the table is blank. */
export function deviation(pos: string, P: number): number | undefined {
  const r = crestRow(P);
  if (!r) return undefined;
  if (pos === 'h' || pos === 'H') return 0;
  const v = r[pos.toLowerCase() as 'e' | 'f' | 'g'];
  return v === undefined ? undefined : pos === 'G' ? v : -v;
}

export interface ThreadClass { pitch: number; crest: number; pitchPos: string; crestPos: string; internal: boolean }
/** "6g" is grade 6 for both; "5g6g" is the pitch diameter first, then the crest diameter. Undefined if ISO 965-1 has no such class. */
export function parseClass(cls: string): ThreadClass | undefined {
  const m = /^(\d)([a-hA-H])(?:(\d)([a-hA-H]))?$/.exec(cls);
  if (!m) return undefined;
  const c = { pitch: +m[1], pitchPos: m[2], crest: +(m[3] ?? m[1]), crestPos: m[4] ?? m[2] }, internal = /[GH]/.test(c.pitchPos);
  const ok = internal
    ? /[GH]/.test(c.crestPos) && c.pitch >= 4 && c.pitch <= 8 && c.crest >= 4 && c.crest <= 8
    : /[efgh]/.test(c.pitchPos) && /[efgh]/.test(c.crestPos) && c.pitch >= 3 && c.pitch <= 9 && [4, 6, 8].includes(c.crest);
  return ok ? { ...c, internal } : undefined;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;
/** Limits of an external thread: major and pitch diameters, and the largest minor diameter with a flat root. */
export function extLimits965(d: number, P: number, cls: string) {
  const c = parseClass(cls);
  if (!c || c.internal) return undefined;
  const e2 = deviation(c.pitchPos, P), e = deviation(c.crestPos, P), Td = tolMajor(P, c.crest), Td2 = tolPitchExt(d, P, c.pitch);
  if (e2 === undefined || e === undefined || !Td || !Td2) return undefined;
  const dmax = r3(d + e / 1000), d2max = r3(r3(d - 0.649519 * P) + e2 / 1000);
  return { dmax, dmin: r3(dmax - Td / 1000), d2max, d2min: r3(d2max - Td2 / 1000), d1max: r3(r3(d - 1.082532 * P) + e2 / 1000) };
}
/** Limits of an internal thread: minor and pitch diameters. */
export function intLimits965(d: number, P: number, cls: string) {
  const c = parseClass(cls);
  if (!c || !c.internal) return undefined;
  const e2 = deviation(c.pitchPos, P), e = deviation(c.crestPos, P), TD1 = tolMinor(P, c.crest), TD2 = tolPitchInt(d, P, c.pitch);
  if (e2 === undefined || e === undefined || !TD1 || !TD2) return undefined;
  const D1min = r3(r3(d - 1.082532 * P) + e / 1000), D2min = r3(r3(d - 0.649519 * P) + e2 / 1000);
  return { Dmin: r3(d + e2 / 1000), D1min, D1max: r3(D1min + TD1 / 1000), D2min, D2max: r3(D2min + TD2 / 1000) };
}
