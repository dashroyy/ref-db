// Two functions that work on any calculator: which inputs drive a result, and which value of an input gives a target result.
// Both use only what the reader sees: a value goes into an input, and the result is read back from the tool. No DOM here.
// The page part is src/components/CalcCases.astro.

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** Text of a raised part of a result as raised characters, so that 10<sup>−5</sup> does not become "10−5". */
export const raised = (t: string) => t.replace(/\d/g, (d) => SUP[+d]).replace(/[−-]/g, '⁻').replace(/\+/g, '⁺');
const NUM = String.raw`[−+-]?\d[\d, \u2009]*(?:\.\d+)?(?:e[−+-]?\d+)?`, POW = String.raw`\s*×\s*10([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)`;
const plain = (t: string) => t.replace(/[−⁻]/g, '-').replace(/⁺/g, '').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => String(SUP.indexOf(c))).replace(/[, \u2009]/g, '');
const RANGE = /\d.*?(?:–|→|·|\/|×|…|\bof\b|\bto\b)\s*[−+-]?\d/; // "4.37 – 4.63", "5.0 × 5.0": not one number
const first = (v: string) => v.split('±')[0].trim(); // "1.2 ± 0.1" is the number 1.2
/** The number of a result: "MS +0.14" -> 0.14, "1,250 kN" -> 1250, "3.2 × 10⁻⁵" -> 0.000032. Undefined for text and for a range. */
export function numberOf(v: string): number | undefined {
  const t = first(v), m = new RegExp(String.raw`^(?:MS|SF|[≈~<>≤≥£$€×])?\s*(?:(${NUM})(?:${POW})?|(10)([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))`, 'i').exec(t);
  if (!m || RANGE.test(t.replace(new RegExp(POW, 'g'), ''))) return undefined;
  const x = m[3] && !m[1] ? 10 ** Number(plain(m[4])) : m[1] === '10' && !m[2] && /^10[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(t) ? 10 ** Number(plain(/^10([⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+)/.exec(t)![1])) : Number(`${plain(m[1])}${m[2] ? `e${plain(m[2])}` : ''}`);
  return Number.isFinite(x) ? x : undefined;
}
/** The text of a result without its number, to see that two results have the same unit. */
export const unitOf = (v: string) => first(v).replace(new RegExp(POW, 'g'), '').replace(/^10[⁻⁺]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/, '').replace(new RegExp(NUM, 'i'), '').replace(/[≈~<>≤≥]/g, '').replace(/\s+/g, ' ').trim();
/** The size of the last digit shown: "1.38 mm" -> 0.01. A result cannot be known better than this. */
export function lastDigit(v: string): number {
  const m = new RegExp(String.raw`\d[\d,]*(?:\.(\d+))?(?:e([−+-]?\d+))?(?:${POW})?`, 'i').exec(first(v));
  return m ? 10 ** (-(m[1]?.length ?? 0) + Number(plain(m[2] ?? m[3] ?? '0'))) : 0;
}

// units that a tool changes by itself with the size of the value: 977 kJ, then 1.08 MJ. [factor, base unit]
const SCALE: Record<string, [number, string]> = {
  J: [1, 'J'], kJ: [1e3, 'J'], MJ: [1e6, 'J'], GJ: [1e9, 'J'], g: [1e-3, 'kg'], kg: [1, 'kg'], t: [1e3, 'kg'], N: [1, 'N'], kN: [1e3, 'N'], MN: [1e6, 'N'],
  Pa: [1, 'Pa'], kPa: [1e3, 'Pa'], MPa: [1e6, 'Pa'], GPa: [1e9, 'Pa'], nm: [1e-9, 'm'], µm: [1e-6, 'm'], mm: [1e-3, 'm'], m: [1, 'm'], km: [1e3, 'm'], Hz: [1, 'Hz'], kHz: [1e3, 'Hz'],
  ms: [1e-3, 's'], s: [1, 's'], min: [60, 's'], h: [3600, 's'], hours: [3600, 's'], hour: [3600, 's'], day: [86400, 's'], days: [86400, 's'], years: [31557600, 's'], year: [31557600, 's'],
  W: [1, 'W'], kW: [1e3, 'W'], k: [1e3, ''], M: [1e6, ''],
};
const OTHER = new Set(['%', '°C', 'K', '°', 'N·m', 'kN·m', 'MPa√m', 'mm²', 'mm³', 'cm³', 'L', 'm/s', 'mm/s', 'dB', 'rpm', 'Shore', 'HRC', 'HV', 'kN/mm', 'W/m²', 'kW/m²', 'MW/m²']);
/** True for the text of a unit, so that "2.5 <small>mm · collapse</small>" can be read as 2.5 mm. */
export const isUnit = (t: string) => t.length > 0 && (Object.hasOwn(SCALE, t) || OTHER.has(t));
export interface Quantity { x: number; unit: string; factor: number; digit: number }
/** A result in a base unit, with the factor of the unit shown and the size of its last digit (also in the base unit). */
export function quantity(v: string): Quantity | undefined {
  const x = numberOf(v); if (x === undefined) return undefined;
  const [t, ...rest] = unitOf(v).split(' '), [k, base] = Object.hasOwn(SCALE, t) ? SCALE[t] : [1, t];
  return { x: x * k, unit: [base, ...rest].join(' ').trim(), factor: k, digit: lastDigit(v) * k };
}

export interface Field { x: number; min?: number; max?: number; step?: number; degrees?: boolean }
const digits = (x: number, n: number) => Number(x.toPrecision(n));
export function clamp(f: Field, x: number): number {
  if (f.step) x = Math.round((x - (f.min ?? 0)) / f.step) * f.step + (f.min ?? 0);
  return digits(Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, x)), 9);
}
/** The input after a change of pct percent. A temperature moves by that number of degrees, because a percentage of a °C value has
 *  no meaning. An input with whole steps moves by one step or more. Undefined when the input cannot move. */
export function moved(f: Field, pct: number, dir: 1 | -1): number | undefined {
  const d = f.degrees ? pct : Math.abs(f.x) * pct / 100;
  if (!d) return undefined;
  const x = clamp(f, f.x + dir * Math.max(d, f.step ?? 0));
  return x === f.x ? undefined : x;
}

export interface Row { name: string; from: number; lo?: number; hi?: number; atLo?: string; atHi?: string; base: string; dLo?: number; dHi?: number; span: number }
/** The rows for one result, the input with the largest effect first. dLo and dHi are the changes of the result, in its base unit. */
export function rank(rows: Omit<Row, 'dLo' | 'dHi' | 'span'>[]): Row[] {
  return rows.map((r) => {
    const b = quantity(r.base);
    const d = (v?: string) => { const y = v === undefined ? undefined : quantity(v); return !y || !b || y.unit !== b.unit ? undefined : y.x - b.x; };
    const dLo = d(r.atLo), dHi = d(r.atHi);
    return { ...r, dLo, dHi, span: Math.max(Math.abs(dLo ?? 0), Math.abs(dHi ?? 0)) };
  }).sort((a, b) => b.span - a.span);
}

export type Found = { ok: true; x: number; y: number } | { ok: false; why: 'none' | 'jump' | 'same'; near?: number; lo?: number; hi?: number };
/** The value of the input nearest to its present value that gives the target. `read` puts a value in the tool and returns the result.
 *  with the size of its last digit, because a result cannot be known better than that. */
export async function seek(f: Field, target: number, read: (x: number) => Promise<{ x: number; digit: number } | undefined>): Promise<Found> {
  const pts = new Set<number>([f.x]);
  if (f.x > 0 && !f.degrees) for (const k of [1.15, 1.35, 1.7, 2.3, 3.5, 6, 10]) { pts.add(clamp(f, f.x * k)); pts.add(clamp(f, f.x / k)); }
  else for (const k of [10, 25, 50, 100, 200]) { pts.add(clamp(f, f.x + k)); pts.add(clamp(f, f.x - k)); }
  const at = new Map<number, { x: number; digit: number } | undefined>();
  const get = async (x: number) => { if (!at.has(x)) at.set(x, await read(x)); return at.get(x)?.x; };
  const hit = (x: number) => { const r = at.get(x); return !!r && Math.abs(r.x - target) <= r.digit * 0.5001; };
  // the answer with as few digits as still give the target, read again so that the result belongs to the input shown
  const short = async (x: number, y: number): Promise<Found> => {
    if (f.x !== x && !f.step) for (const n of [3, 4, 5, 6]) { const s = clamp(f, digits(x, n)); if (s === x) break; const z = await get(s); if (z !== undefined && (hit(s) || Math.abs(z - target) <= Math.abs(y - target))) return { ok: true, x: s, y: z }; }
    return { ok: true, x, y };
  };
  const seen: number[] = [];
  // outwards from the present value, one side and then the other, and stop at the first pair with the target between them
  const up = [...pts].filter((x) => x >= f.x).sort((a, b) => a - b), dn = [...pts].filter((x) => x <= f.x).sort((a, b) => b - a);
  let pair: [number, number] | undefined;
  for (let i = 1; i < Math.max(up.length, dn.length) && !pair; i++) for (const s of [up, dn]) {
    if (pair || i >= s.length) continue;
    const a = await get(s[i - 1]), b = await get(s[i]);
    for (const y of [a, b]) if (y !== undefined) seen.push(y);
    if (a !== undefined && hit(s[i - 1])) return short(s[i - 1], a);
    if (a !== undefined && b !== undefined && (a - target) * (b - target) <= 0) pair = [s[i - 1], s[i]];
  }
  if (!seen.length || Math.min(...seen) === Math.max(...seen)) return { ok: false, why: 'same' };
  if (!pair) return { ok: false, why: 'none', lo: Math.min(...seen), hi: Math.max(...seen) };
  let [p, q] = pair, yp = (await get(p))!, best = { x: p, y: yp };
  for (const x of pair) { const y = (await get(x))!; if (Math.abs(y - target) < Math.abs(best.y - target)) best = { x, y }; }
  for (let i = 0; i < 26 && !hit(best.x); i++) {
    const m = clamp(f, (p + q) / 2); if (m === p || m === q) break;
    const y = await get(m); if (y === undefined) return { ok: false, why: 'jump', near: m };
    if (Math.abs(y - target) < Math.abs(best.y - target)) best = { x: m, y };
    if ((yp - target) * (y - target) <= 0) q = m; else { p = m; yp = y; }
  }
  // whole steps (a number of bolts) or a rounded result: the nearest value is still useful when it is close
  const near = Math.abs(best.y - target) <= Math.max((at.get(best.x)?.digit ?? 0) * 1.01, 0.01 * Math.abs(target));
  return near ? short(best.x, best.y) : { ok: false, why: 'jump', near: digits((p + q) / 2, 4) };
}
