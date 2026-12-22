// The thread library: every screw thread the site's tools use, with the limits of size of each tolerance class. Every
// tool that takes a thread reads it from here, so a thread added to src/data/threads.json appears in all of them.
//  - ISO metric (M): the sizes of ISO 261 to 100 mm. ISO 965-2 limits for 6g, 6h, 4g6g and 6H where that standard has the
//    size; every other class and size from the ISO 965-1 tables (src/lib/iso965.ts).
//  - MJ (ISO 5855): external 4h6h from the ISO 965 tables; internal 4H5H (4H6H to 5 mm) from the ISO 965-1 grades on the
//    MJ basic profile. Check the internal limits against ISO 5855-2.
//  - Unified (UNC, UNF, UNEF and the constant-pitch UN series): ASME B1.1 formulas (classes 1A/1B to 3A/3B), in mm.
//  - UNJ (UNJC, UNJF): the same external limits with the J root; internal minor diameter by the MIL-S-8879C rule.
// Units: mm unless a name says inch.
import data from '../data/threads.json' with { type: 'json' };
import { extLimits965, intLimits965, tolMinor, tolPitchInt, r40 } from './iso965.ts';
export { r40 };

export type Family = 'M' | 'MJ' | 'UNC' | 'UNF' | 'UNEF' | 'UN' | 'UNJC' | 'UNJF';
/** table: ISO 965-2. iso: ISO 965-1 tables. formula: the formulas of the standard. computed: our own step on a standard. */
export type Source = 'table' | 'iso' | 'formula' | 'computed';

export interface ThreadSpec {
  key: string; // stable id, used in tool URLs and selects: "M10", "M10x1.25", "MJ10x1.25", "1/4-28 UNF", "1/4-28 UNJF"
  label: string; // display: "M10 × 1.5", "1/4-28 UNF"
  family: Family;
  d: number; P: number; // nominal (basic major) diameter and pitch, mm
  tpi?: number; inch?: number; // unified threads: threads per inch, basic major diameter in inch
  coarse: boolean;
  rare: boolean; // a second or third choice, or a constant-pitch series: only the limits tool lists it
  choice?: number; // ISO 261: choose a diameter of choice 1 first
  d2: number; d3: number; As: number; // basic pitch diameter, basic minor diameter (external, rounded root), tensile stress area
  ext: string[]; int: string[]; // tolerance classes available
}

export interface ExtLimits { cls: string; dmax: number; dmin: number; d2max: number; d2min: number; d1max: number; d3max: number; d3min: number; rootR: [number, number]; source: Source }
export interface IntLimits { cls: string; Dmin: number; D1min: number; D1max: number; D2min: number; D2max: number; source: Source }

const IN = 25.4;
const H = 0.866025; // fundamental triangle height / P
interface Metric { d: number; P: number; coarse: boolean; choice: number; ext: Record<string, number[]>; int: Record<string, number[]> }
const METRIC = data.metric as unknown as Metric[];
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const r4 = (v: number) => Math.round(v * 10000) / 10000;

/** The classes that the tools offer. Each size lists only the ones that have a value in ISO 965-1. */
const EXT_CLS = ['6g', '6h', '4g6g', '4h', '5g6g', '5h6h', '6e', '6f', '7g6g', '8g'], INT_CLS = ['6H', '4H', '5H', '6G', '7H', '7G', '8H'];

/** Tensile stress area: ISO 898-1 for metric and MJ, ASME B1.1 for unified (0.7854·(D − 0.9743/n)²). */
const asIso = (d: number, P: number) => (Math.PI / 4) * (d - 0.938194 * P) ** 2;
const asUn = (d: number, P: number) => (Math.PI / 4) * (d - 0.974279 * P) ** 2;

/** Minor diameter of an external thread with a root arc of radius r tangent to both flanks, at pitch diameter d2. */
export const rootMinor = (d2: number, P: number, r: number) => d2 - H * P + 2 * r;

const fmt = (v: number) => String(Number(v.toFixed(3)));
const metricKey = (t: { d: number; P: number; coarse: boolean }) => (t.coarse ? `M${fmt(t.d)}` : `M${fmt(t.d)}x${fmt(t.P)}`);

function metricSpec(t: Metric): ThreadSpec {
  return {
    key: metricKey(t), label: `M${fmt(t.d)} × ${fmt(t.P)}`, family: 'M', d: t.d, P: t.P, coarse: t.coarse, choice: t.choice, rare: !t.coarse && !t.int['6H'],
    d2: t.d - 0.649519 * t.P, d3: t.d - 1.226869 * t.P, As: asIso(t.d, t.P),
    ext: EXT_CLS.filter((c) => t.ext[c] || extLimits965(t.d, t.P, c)).concat(extLimits965(t.d, t.P, '4h6h') ? ['4h6h'] : []),
    int: INT_CLS.filter((c) => (c === '6H' && t.int['6H']) || intLimits965(t.d, t.P, c)),
  };
}
function mjSpec(d: number, P: number): ThreadSpec {
  return {
    key: `MJ${fmt(d)}x${fmt(P)}`, label: `MJ${fmt(d)} × ${fmt(P)}`, family: 'MJ', d, P, coarse: false, rare: false,
    d2: d - 0.649519 * P, d3: d - 1.154701 * P, As: asIso(d, P), ext: ['4h6h'], int: [d <= 5 ? '4H6H' : '4H5H'],
  };
}
function unSpec(u: (typeof data.unified)[number], j: boolean): ThreadSpec {
  const P = IN / u.tpi, d = u.D * IN, family = (j ? `UNJ${u.series.slice(2)}` : u.series) as Family;
  return {
    key: `${u.size}-${u.tpi} ${family}`, label: `${u.size}-${u.tpi} ${family}`, family, d, P, tpi: u.tpi, inch: u.D, coarse: u.series === 'UNC', rare: u.series === 'UN',
    d2: d - 0.649519 * P, d3: j ? d - 1.154701 * P : d - 1.226869 * P, As: asUn(d, P),
    // ASME B1.1 has classes 1A and 1B for UNC and UNF from 1/4 in
    ext: j ? ['3A'] : ONE.includes(u.series) && u.D >= 0.25 ? ['2A', '3A', '1A'] : ['2A', '3A'], int: j ? ['3B'] : ONE.includes(u.series) && u.D >= 0.25 ? ['2B', '3B', '1B'] : ['2B', '3B'],
  };
}

const UNJ_SIZES = (u: (typeof data.unified)[number]) => ONE.includes(u.series) && u.D >= 0.112 && u.D <= 1.5; // #4 to 1 1/2 in
const ONE = ['UNC', 'UNF']; // the series with classes 1A and 1B
export const THREAD_DB: ThreadSpec[] = [
  ...METRIC.map(metricSpec),
  ...data.mj.filter(({ d, P }) => METRIC.some((t) => t.d === d && t.P === P && t.ext['4g6g'])).map(({ d, P }) => mjSpec(d, P)),
  ...data.unified.map((u) => unSpec(u, false)),
  ...data.unified.filter(UNJ_SIZES).map((u) => unSpec(u, true)),
];
export const FAMILIES: { key: Family; name: string }[] = [
  { key: 'M', name: 'ISO metric (ISO 261 / 965)' }, { key: 'MJ', name: 'MJ aerospace (ISO 5855)' },
  { key: 'UNC', name: 'Unified coarse (ASME B1.1)' }, { key: 'UNF', name: 'Unified fine (ASME B1.1)' },
  { key: 'UNEF', name: 'Unified extra fine (ASME B1.1)' }, { key: 'UN', name: 'Unified constant pitch: 4 to 32-UN (ASME B1.1)' },
  { key: 'UNJC', name: 'UNJ coarse (AS8879)' }, { key: 'UNJF', name: 'UNJ fine (AS8879)' },
];
export const threadSpec = (key: string) => THREAD_DB.find((t) => t.key === key);
const metricRow = (t: ThreadSpec) => METRIC.find((m) => m.d === t.d && m.P === t.P)!;

// ASME B1.1, for a basic major diameter D and pitch P in inch. The length of engagement Le of the standard tolerances is D
// for UNC, UNF and the 4, 6 and 8-thread series, and 9P for UNEF and the finer constant-pitch series.
function unTol(D: number, P: number, family: Family) {
  const Le = family === 'UNEF' || (family === 'UN' && P < 0.12) ? 9 * P : D;
  const tol2A = 0.0015 * Math.cbrt(D) + 0.0015 * Math.sqrt(Le) + 0.015 * P ** (2 / 3);
  const allowance = r4(0.3 * tol2A);
  const majorTol = r4(0.06 * P ** (2 / 3));
  // Internal minor diameter tolerance: below 1/4 in, 0.05P^(2/3) + 0.03P/D − 0.002, not more than 0.394P; from 1/4 in, 0.25P − 0.40P² (class 2B).
  const small = Math.min(0.05 * P ** (2 / 3) + (0.03 * P) / D - 0.002, 0.394 * P);
  const minor2B = D < 0.25 ? small : 0.25 * P - 0.4 * P * P;
  // class 3B has a least value: 0.120P for 12 threads per inch and coarser
  const minor3B = Math.max(small, P > 1 / 12.5 ? 0.12 * P : 0.23 * P - 1.5 * P * P);
  // UNJ (MIL-S-8879C): 0.120P for 12 threads per inch and coarser; finer, the same formula between 0.135315P and 0.259809P
  const minorJ = P > 1 / 12.5 ? 0.12 * P : Math.max(Math.min(0.05 * P ** (2 / 3) + (0.03 * P) / D - 0.002, 0.259809 * P), 0.135315 * P);
  return { tol2A, allowance, majorTol, minor2B, minor3B, minorJ };
}

/** Limits of an external thread of the class, in mm. */
export function extLimits(t: ThreadSpec, cls: string): ExtLimits | undefined {
  if (t.family === 'M' && cls !== '4h6h') {
    const v = metricRow(t).ext[cls], c = v ? undefined : extLimits965(t.d, t.P, cls);
    if (!v && !c) return undefined;
    const [dmax, dmin, d2max, d2min, d1max] = v ?? [c!.dmax, c!.dmin, c!.d2max, c!.d2min, c!.d1max]; // ISO 965-2, else the ISO 965-1 tables
    return { cls, dmax, dmin, d2max, d2min, d1max, d3max: r3(rootMinor(d2max, t.P, H * t.P / 6)), d3min: r3(rootMinor(d2min, t.P, 0.125 * t.P)), rootR: [0.125 * t.P, (H * t.P) / 6], source: v ? 'table' : 'iso' };
  }
  if ((t.family === 'M' || t.family === 'MJ') && cls === '4h6h') {
    const c = extLimits965(t.d, t.P, '4h6h');
    if (!c) return undefined;
    const { d2max, d2min } = c;
    const rMin = t.family === 'MJ' ? 0.15011 * t.P : 0.125 * t.P, rMax = t.family === 'MJ' ? 0.18042 * t.P : (H * t.P) / 6;
    return { cls, dmax: c.dmax, dmin: c.dmin, d2max, d2min, d1max: c.d1max, d3max: r3(rootMinor(d2max, t.P, rMax)), d3min: r3(rootMinor(d2min, t.P, rMin)), rootR: [rMin, rMax], source: 'iso' };
  }
  if (t.inch && ['1A', '2A', '3A'].includes(cls)) {
    const D = t.inch, P = 1 / t.tpi!, u = unTol(D, P, t.family), allow = cls === '3A' ? 0 : u.allowance, one = cls === '1A';
    const d2b = D - 0.649519 * P, d2max = r4(d2b - allow), d2min = r4(d2max - r4((one ? 1.5 : cls === '2A' ? 1 : 0.75) * u.tol2A));
    const dmax = r4(D - allow), dmin = r4(dmax - (one ? r4(0.09 * P ** (2 / 3)) : u.majorTol));
    const j = t.family.startsWith('UNJ'), rMin = (j ? 0.15011 : 0.108) * P, rMax = (j ? 0.18042 : H / 6) * P;
    return {
      cls, dmax: dmax * IN, dmin: dmin * IN, d2max: d2max * IN, d2min: d2min * IN, d1max: (d2max - 0.433013 * P) * IN,
      d3max: rootMinor(d2max, P, rMax) * IN, d3min: rootMinor(d2min, P, rMin) * IN, rootR: [rMin * IN, rMax * IN], source: 'formula',
    };
  }
  return undefined;
}

/** Limits of an internal thread of the class, in mm. */
export function intLimits(t: ThreadSpec, cls: string): IntLimits | undefined {
  if (t.family === 'M' && cls === '6H' && metricRow(t).int['6H']) {
    const [D1min, D1max, D2min, D2max] = metricRow(t).int['6H'];
    return { cls, Dmin: t.d, D1min, D1max, D2min, D2max, source: 'table' };
  }
  if (t.family === 'MJ' && /^4H[56]H$/.test(cls)) {
    // ISO 965-1 grades: TD2 grade 4, TD1 grade 5 (6 to 5 mm). MJ basic internal minor D − 0.974279P.
    const TD2 = tolPitchInt(t.d, t.P, 4)! / 1000, TD1 = tolMinor(t.P, +cls[2])! / 1000;
    const D2min = r3(t.d - 0.649519 * t.P), D1min = r3(t.d - 0.974279 * t.P);
    return { cls, Dmin: t.d, D1min, D1max: r3(D1min + TD1), D2min, D2max: r3(D2min + TD2), source: 'computed' };
  }
  if (t.family === 'M') {
    const c = intLimits965(t.d, t.P, cls);
    return c && { cls, ...c, source: 'iso' };
  }
  if (t.inch && ['1B', '2B', '3B'].includes(cls)) {
    const D = t.inch, P = 1 / t.tpi!, u = unTol(D, P, t.family), j = t.family.startsWith('UNJ');
    const D2min = r4(D - 0.649519 * P), D2max = r4(D2min + r4((cls === '1B' ? 1.95 : cls === '2B' ? 1.3 : 0.975) * u.tol2A));
    // MIL-S-8879C rounds the least UNJ minor diameter up
    const D1min = j ? Math.ceil((D - 0.974279 * P) * 1e4 - 1e-6) / 1e4 : r4(D - 1.082532 * P), D1max = r4(D1min + (j ? u.minorJ : cls === '3B' ? u.minor3B : u.minor2B));
    return { cls, Dmin: D * IN, D1min: D1min * IN, D1max: D1max * IN, D2min: D2min * IN, D2max: D2max * IN, source: 'formula' };
  }
  return undefined;
}

/** The usual pair of classes for a family: a general-purpose fit, or the aerospace classes. */
export const defaultClasses = (t: ThreadSpec): [string, string] =>
  t.family === 'M' ? [t.ext[0], t.int[0]] : t.family === 'MJ' ? ['4h6h', t.int[0]] : t.family.startsWith('UNJ') ? ['3A', '3B'] : ['2A', '2B'];

/** Tensile stress area at the minimum-material limits of an external thread: π/4·((d2min + d3min)/2)². */
export const stressAreaMin = (e: ExtLimits) => (Math.PI / 4) * ((e.d2min + e.d3min) / 2) ** 2;
