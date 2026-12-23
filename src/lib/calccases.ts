// Saved cases of a calculator: the state of its inputs, its results, and the text that a reader copies or shares.
// The page part is src/components/CalcCases.astro. No DOM here, so that the rules can be tested.
import { quantity } from './calcsolve.ts';

export type State = Record<string, string>; // field key -> value; '@tab' is the open tab
export interface Reading { k: string; v: string; d?: string } // name, value, detail
export interface Case { name: string; state: State; inputs: Reading[]; results: Reading[] }

/** The inputs that differ from the start state of the tool. A field that is not in the start state also counts. */
export const changes = (start: State, now: State): State => Object.fromEntries(Object.entries(now).filter(([k, v]) => start[k] !== v));

/** The state for a link: only what differs, as "key~value" pairs. An empty value is kept, because a cleared field is a choice. */
export const encode = (s: State) => Object.entries(s).map(([k, v]) => `${encodeURIComponent(k).replace(/~/g, '%7E')}~${encodeURIComponent(v).replace(/~/g, '%7E')}`).join('.');
export function decode(t: string): State {
  const out: State = {};
  // a dot inside a value stays readable in the link ("7.1"), so a pair starts only where a key and "~" follow the dot
  for (const p of t.split(/\.(?=[^.~]*~)/)) {
    const i = p.indexOf('~'); if (i < 1) continue;
    try { out[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1)); } catch { /* a damaged pair is left out */ }
  }
  return out;
}

/** The change of a result against the first case, for example "+4.2%". A margin, a temperature or a value at or below zero gets none,
 *  because a percentage of a value that passes through zero has no meaning. Also empty when the two units are not the same. */
export function change(one: string, v: string): string {
  const p1 = quantity(one), p2 = quantity(v), a = p1?.x, b = p2?.x;
  if (a === undefined || b === undefined || p1!.unit !== p2!.unit || a <= 0 || b < 0 || a === b || [one, v].some((t) => /^\s*(\+|MS)|°[CF]/.test(t))) return '';
  const p = (b / a - 1) * 100;
  return Math.abs(p) < 0.05 ? '' : `${p > 0 ? '+' : '−'}${Math.abs(p).toFixed(Math.abs(p) < 10 ? 1 : 0)}%`;
}

/** The rows of the comparison: each input that is not the same in all cases, then each result. */
export function compare(cases: Case[]): { inputs: { k: string; v: string[] }[]; results: { k: string; v: string[]; delta: string[] }[] } {
  const keys = (f: (c: Case) => Reading[]) => [...new Set(cases.flatMap((c) => f(c).map((r) => r.k)))];
  const get = (l: Reading[], k: string) => l.find((r) => r.k === k)?.v ?? '–';
  return {
    inputs: keys((c) => c.inputs).map((k) => ({ k, v: cases.map((c) => get(c.inputs, k) || 'blank') })).filter((r) => new Set(r.v).size > 1),
    results: keys((c) => c.results).map((k) => { const v = cases.map((c) => get(c.results, k)); return { k, v, delta: v.map((x, i) => (i ? change(v[0], x) : '')) }; }),
  };
}

/** Plain text of one case, for a report or an email. */
export function asText(title: string, c: Pick<Case, 'inputs' | 'results'>, notes: string[], url: string): string {
  const line = (r: Reading) => `  ${r.k}: ${r.v || 'blank'}${r.d ? ` (${r.d})` : ''}`;
  return [title, '', 'Inputs', ...c.inputs.map(line), '', 'Results', ...c.results.map(line), ...(notes.length ? ['', 'Notes', ...notes.map((n) => `  - ${n}`)] : []), '', url].join('\n');
}
