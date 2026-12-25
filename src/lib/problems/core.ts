// Problems to solve: what a problem is, how its numbers are drawn, how a number is written, and how an answer is checked.
// The problems themselves are in the files beside this one, one file for each page. The answer always comes from the function that
// the calculator of the page uses. No DOM here (src/components/Problems.astro draws them), so that tests/problems.test.ts can check
// every problem over many sets of numbers: the answer, the steps and the arithmetic that the reader sees.
import { rng } from '../stack.ts';

export type Rng = () => number;
/** A unit that the reader can choose. k: the factor to the first unit of the list. No k: a unit of another quantity, with what it measures. */
export interface Unit { u: string; k?: number; of?: string }
/** A step of the solution: a sentence, the relation as LaTeX, and the same relation with the numbers of this set. */
export interface Step<V> { say: string | ((v: V) => string); tex?: string; work: (v: V) => string }
export interface Problem<V = any> {
  id: string;
  title: string;
  draw: (r: Rng) => V;
  /** The situation, then the one question. HTML that this site writes: only the numbers change. */
  text: (v: V) => string;
  ask: string;
  /** What the answer is, in two or three words, for the label of the input: "Wall thickness". */
  name: string;
  /** The first unit is the unit of answer(). One unit: nothing to choose. An empty text: a plain number. */
  units: Unit[];
  answer: (v: V) => number;
  /** How far an answer can be from the exact value: a share of it, or an amount in the first unit. */
  tol: { rel?: number; abs?: number };
  /** Other right ways to the answer (a thin wall in place of Lamé): they must be inside the tolerance too. */
  also?: ((v: V) => number)[];
  /** Usual slips, each with what to say. They must be outside the tolerance, so that no wrong way counts as right. */
  slips: { at: (v: V) => number; say: string }[];
  hint: string;
  steps: Step<V>[];
}

// ---------- numbers ----------
export const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.floor(r() * list.length)];
/** A number of the row lo, lo + step, … hi. */
export const grid = (r: Rng, lo: number, hi: number, step: number) => {
  const n = Math.floor((hi - lo) / step + 1e-9), x = lo + step * Math.floor(r() * (n + 1));
  return Number(x.toFixed(9));
};
/** Draws until the set makes sense: a problem says what a sensible set is. */
export function until<V>(r: Rng, draw: () => V, ok: (v: V) => boolean): V {
  for (let i = 0; i < 2000; i++) { const v = draw(); if (ok(v)) return v; }
  throw new Error('no sensible set of numbers');
}
export const near = (a: number, b: number, rel: number) => Math.abs(a - b) <= rel * Math.abs(b);
/** The set with the number n (1 to 9999): the same number gives the same set for everybody, so a class can work on one set. */
export const LAST = 9999;
export const setOf = <V>(p: Problem<V>, n: number): V => {
  let h = 2166136261; // the problems of one page do not share their first draws
  for (const c of p.id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = rng((h ^ Math.imul(n, 2654435761)) >>> 0);
  // no set in which a usual slip gives the right answer by chance: the reader would learn the wrong way
  return until(r, () => p.draw(r), (v) => { const a = p.answer(v), t = band(p, v); return p.slips.every((s) => { const w = s.at(v); return Number.isNaN(w) || Math.abs(w - a) > 1.5 * t; }); });
};
export const anySet = (r: Rng = Math.random) => 1 + Math.floor(r() * LAST);
/** The number of a set from the address or from the storage: a whole number from 1 to 9999, or undefined. */
export const readSet = (s: unknown) => { const n = Number(s); return Number.isInteger(n) && n >= 1 && n <= LAST ? n : undefined; };

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** A number as the pages write it: at most `sig` digits that count, 12,500 and 2.6 × 10⁻⁴. */
export function num(x: number, sig = 4): string {
  if (!Number.isFinite(x)) return '–';
  if (x === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(x)) + 1e-12), minus = (s: string) => s.replace('-', '−');
  if (e < -3 || e > 7) {
    const m = Number((x / 10 ** e).toPrecision(sig));
    return `${minus(String(m))} × 10${String(e).replace(/\d/g, (d) => SUP[+d]).replace('-', '⁻')}`;
  }
  const v = Number(x.toPrecision(Math.max(sig, 1))), [w, f] = Math.abs(v).toFixed(Math.max(0, 12)).split('.');
  const frac = f.slice(0, Math.max(0, sig - 1 - e)).replace(/0+$/, ''), whole = w.length > 4 ? w.replace(/\B(?=(\d{3})+$)/g, ',') : w;
  return `${v < 0 ? '−' : ''}${whole}${frac ? `.${frac}` : ''}`;
}
/** A number with a fixed number of decimals, for sizes on a drawing: 14.00. */
export const dec = (x: number, d: number) => x.toFixed(d).replace('-', '−');

// ---------- the answer ----------
/** What a reader typed, as numbers. "1,371" can be 1.371 or 1371, so both count. Also 1.2e5, 1.2×10^5, 1 200 and a proper minus. */
export function readAnswer(s: string): number[] {
  let t = s.trim().replace(/[−–]/g, '-').replace(/[\s\u00a0\u2009\u202f']/g, '').replace(/^\+/, '');
  t = t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+$/, (m) => `^${[...m].map((c) => (c === '⁻' ? '-' : SUP.indexOf(c))).join('')}`).replace(/[x×*·]10\^?\(?([-+]?\d+)\)?$/i, 'e$1');
  const m = /^(-?)([\d.,]+)(e[-+]?\d+)?$/i.exec(t);
  if (!m || !/\d/.test(m[2])) return [];
  const [, sign, body, exp = ''] = m, out = new Set<number>(), add = (b: string) => { if (/^(\d+\.?\d*|\.\d+)$/.test(b)) out.add(Number(`${sign}${b}${exp}`)); };
  const dots = body.split('.').length - 1, commas = body.split(',').length - 1;
  if (!commas) add(body);
  else if (!dots) { if (commas === 1) add(body.replace(',', '.')); if (/^\d{1,3}(,\d{3})+$/.test(body)) add(body.replace(/,/g, '')); }
  else if (commas === 1 && body.indexOf(',') > body.lastIndexOf('.')) add(body.replace(/\./g, '').replace(',', '.')); // 1.234,5
  else if (dots === 1) add(body.replace(/,/g, '')); // 1,234.5
  return [...out].filter(Number.isFinite);
}

export type Verdict = { ok: boolean; kind: 'right' | 'unit' | 'slip' | 'size' | 'near' | 'high' | 'low' | 'none'; say: string };
export const band = <V>(p: Problem<V>, v: V) => p.tol.abs ?? Math.abs(p.answer(v)) * (p.tol.rel ?? 0.02);
/** How near an answer must be, in words. */
export const within = (p: Problem) => (p.tol.abs !== undefined ? (p.tol.abs < 0.4 && !p.units[0].u ? 'a whole number' : `within ${num(p.tol.abs)}${p.units[0].u ? ` ${p.units[0].u}` : ''}`) : `within ${num((p.tol.rel ?? 0.02) * 100)}%`);

/** Checks an answer. unit: the place in p.units, or −1 when the reader chose none. */
export function check<V>(p: Problem<V>, v: V, typed: string, unit: number): Verdict {
  const xs = readAnswer(typed), u = p.units.length === 1 ? p.units[0] : p.units[unit], no = (kind: Verdict['kind'], say: string): Verdict => ({ ok: false, kind, say });
  if (!xs.length) return no('none', typed.trim() ? 'This is not a number that can be read. Write it as 12.5 or 1.25e1.' : 'Type your answer first.');
  if (!u) return no('none', 'Choose the unit of your answer.');
  if (p.units.length > 1 && u.k === undefined) return no('unit', `${u.u} measures ${u.of ?? 'something else'}. Which unit does the answer have?`);
  const k = u.k ?? 1, a = p.answer(v), t = band(p, v), all = xs.map((x) => x * k);
  if (all.some((x) => Math.abs(x - a) <= t * (1 + 1e-9))) return { ok: true, kind: 'right', say: `Right. The exact value is ${show(p, v)}.` };
  // the slip that is nearest to the answer, if one is near enough
  const slip = p.slips.map((s) => { const w = s.at(v); return { say: s.say, d: Math.min(...all.map((x) => Math.abs(x - w))), room: Math.max(t, 0.01 * Math.abs(w)) }; }).filter((s) => s.d <= s.room).sort((a, b) => a.d - b.d)[0];
  if (slip) return no('slip', slip.say);
  if (all.some((x) => x < 0) && a > 0) return no('low', 'Not yet. The answer is a positive number.');
  for (const x of all) {
    const e = Math.log10(Math.abs(x / a)), n = Math.round(e);
    if (n && Math.abs(x / 10 ** n - a) <= t) return no('size', `The digits are right, but the size is not: a factor of ${num(10 ** Math.abs(n), 1)} too ${n > 0 ? 'large' : 'small'}. Check the units.`);
  }
  const x = all.reduce((b, y) => (Math.abs(y - a) < Math.abs(b - a) ? y : b)), high = x > a;
  if (Math.abs(x - a) <= 3 * t) return no('near', `Near, but a little too ${high ? 'high' : 'low'}. Keep more digits on the way, and round only at the end.`);
  return no(high ? 'high' : 'low', `Not yet. Your value is too ${high ? 'high' : 'low'}.`);
}
/** The exact answer with its unit. */
export const show = <V>(p: Problem<V>, v: V, sig = 4) => { const u = p.units[0].u; return `${num(p.answer(v), sig)}${u ? `${u === '%' ? '' : ' '}${u}` : ''}`; };
export const sayOf = <V>(s: Step<V>, v: V) => (typeof s.say === 'function' ? s.say(v) : s.say);

// ---------- units that several problems use; the factors go to the first one ----------
export const LENGTH: Unit[] = [{ u: 'mm', k: 1 }, { u: 'm', k: 1000 }, { u: 'in', k: 25.4 }, { u: 'mm²', of: 'an area' }, { u: 'MPa', of: 'a pressure or a stress' }];
export const STRESS: Unit[] = [{ u: 'MPa', k: 1 }, { u: 'bar', k: 0.1 }, { u: 'psi', k: 0.00689476 }, { u: 'kN', of: 'a force' }, { u: 'mm', of: 'a length' }];
export const FORCE: Unit[] = [{ u: 'kN', k: 1 }, { u: 'N', k: 0.001 }, { u: 'lbf', k: 0.00444822 }, { u: 'N·m', of: 'a torque' }, { u: 'MPa', of: 'a pressure or a stress' }];
export const SMALL: Unit[] = [{ u: 'mm', k: 1 }, { u: 'µm', k: 0.001 }, { u: 'in', k: 25.4 }];
