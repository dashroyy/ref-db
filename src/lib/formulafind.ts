// The search of the formula finder, and the text for a spreadsheet: the part that runs in the browser. src/lib/formulalist.ts makes
// the rows at the build, and tests/formulas.test.ts checks both. No DOM here; the page is src/scripts/formulafinder.ts.

/** The rows of the spreadsheet text. `x` is the formula with <0> for the cell of the first input. */
export interface SheetParts { name: string; url: string; in: [code: string, example: string, unit: string, is: string][]; out: [code: string, unit: string, is: string]; x: string }
export interface Row {
  id: string; name: string; /** other words that find it */ words: string; tex: string;
  /** its letters: as plain text, as a name in Python, and what they are */
  syms: { s: string; c: string; is: string }[];
  /** what it gives, then what it takes for that: places in `syms` */
  eqs: number[][];
  /** `o`: the place of the result in `syms` */
  texts: { o: number; sheet: SheetParts; py: string }[];
}

/** A cell name in parts: "C5" is column 3, row 5. Anything else is A1. */
export function cellOf(s: string): { col: number; row: number } {
  const m = /^\s*\$?([A-Za-z]{1,3})\$?([1-9]\d{0,6})\s*$/.exec(s); if (!m) return { col: 1, row: 1 };
  return { col: [...m[1].toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0), row: +m[2] };
}
const colName = (n: number): string => (n > 26 ? colName(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));
/** Rows to paste into a spreadsheet, separated by tabs: a title, one row for each input with an example value, and the result. */
export function sheetText(p: SheetParts, first = 'A1'): string {
  const { col, row } = cellOf(first), x = p.x.replace(/<(\d+)>/g, (_, i) => `${colName(col + 1)}${row + 1 + +i}`);
  return [[p.name, '', '', p.url], ...p.in, [p.out[0], `=${x}`, p.out[1], p.out[2]]].map((r) => r.join('\t')).join('\n') + '\n';
}

const low = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'");
const bare = (s: string) => low(s).replace(/[^\p{L}\p{N}*]/gu, '');
const memo = new Map<string, string>();
const spaced = (s: string) => { let x = memo.get(s); if (x === undefined) memo.set(s, (x = ` ${low(s).replace(/[^\p{L}\p{N}.*']+/gu, ' ')} `)); return x; };
/** Does each word of `q` start a word of the text? "bolts" also finds bolt. */
const words = (text: string, q: string) => { const t = spaced(text); return spaced(q).trim().split(' ').every((w) => t.includes(` ${w}`) || (w.length > 3 && w.endsWith('s') && t.includes(` ${w.slice(0, -1)}`))); };
const isSym = (y: Row['syms'][number], q: string) => (q.length < 2 ? y.s === q || y.c === q : y.s === q || bare(y.s) === bare(q) || bare(y.c) === bare(q));

/** Does the formula answer the query? One letter is a symbol, and a capital is another symbol than the small letter. */
export function hits(r: Row, q: string): boolean {
  const l = q.trim().split(/\s+/).filter(Boolean);
  return l.every((w) => r.syms.some((y) => isSym(y, w)) || (w.length > 1 && words(`${r.name} ${r.words} ${r.syms.map((y) => y.is).join(' ')}`, w)));
}
/** A quantity as a reader names it, against a letter of a formula: "radius" is also the inner radius. */
const same = (y: Row['syms'][number], q: string) => !!q.trim() && (isSym(y, q.trim()) || (q.trim().length > 1 && words(y.is, q)));

export interface Fit { /** smaller comes first */ order: number; /** what the reader does not know yet, as places in `syms` */ missing: number[]; /** the formula gives another of its letters: turn it round */ solve: boolean; known: number[]; look: number }
/** How well a formula leads from what is known to what is looked for, or null if it has nothing to do with it. */
export function fits(r: Row, look: string, know: string[]): Fit | null {
  let best: Fit | null = null; const asked = !!look.trim();
  for (const [out, ...ins] of r.eqs) {
    const all = [out, ...ins], at = asked ? all.find((i) => same(r.syms[i], look)) : out; if (at === undefined) continue;
    const rest = all.filter((i) => i !== at), known = rest.filter((i) => know.some((k) => same(r.syms[i], k))); if (know.length && !known.length) continue;
    const missing = rest.filter((i) => !known.includes(i)), solve = at !== out;
    // a formula that gives the value comes before one that must be turned round, unless that one needs much less
    const order = missing.length * 2 + (solve ? 3 : 0) - known.length * 0.5 - (asked && spaced(r.syms[at].is).startsWith(spaced(look).trimEnd()) ? 1 : 0);
    if (!best || order < best.order) best = { order, missing, solve, known, look: asked ? at : -1 };
  }
  return best;
}
