// The shape of a reference table for RefTables.astro. Columns in mm or inch convert when the reader changes the units.
export interface RefCol { l: string; u?: string; n?: number } // label, unit, decimals
export type Cell = string | number | null;
export interface RefSource { t: string; u: string }
export interface RefTable { key: string; group: string; name: string; std: string; check: string; cols: RefCol[]; rows: Cell[][]; notes?: string[]; src: RefSource[] }

/** Rounds the numbers to what the table shows, so that the static file stays small. A row of the wrong length is an error. */
export function table(t: RefTable): RefTable {
  const rows = t.rows.map((r, k) => {
    if (r.length !== t.cols.length) throw new Error(`${t.key} row ${k}: ${r.length} cells for ${t.cols.length} columns`);
    if (r.some((v) => v === undefined || Number.isNaN(v))) throw new Error(`${t.key} row ${k}: a cell has no value (${r[0]})`);
    return r.map((v, j) => (typeof v === 'number' ? Number(v.toFixed((t.cols[j].n ?? 4) + (t.cols[j].u === 'mm' || t.cols[j].u === 'in' ? 2 : 0))) : v));
  });
  if (t.src.some((s) => !s)) throw new Error(`${t.key}: unknown source`);
  return { ...t, rows };
}
/** The groups of the picker, in order. */
export const groupsOf = (list: RefTable[]) => [...new Set(list.map((t) => t.group))].map((g) => ({ name: g, tables: list.filter((t) => t.group === g).map(({ key, name }) => ({ key, name })) }));

/** "1/2-13 unc" finds "1/2-13 UNC", "m10x1.5" and "m10 × 1.5" find "M10x1.5". */
export const norm = (s: string) => s.toLowerCase().replace(/×/g, 'x').replace(/\s*x\s*/g, 'x').replace(/½/g, '1/2').replace(/¼/g, '1/4').replace(/¾/g, '3/4').trim();
const texts = new WeakMap<Cell[], [string, string]>(); // a search runs at each key: the text of a row is made once
/** Every word of the search must start a word of the row, or be inside its first cell. `whole`: a number does not match a part of a longer number. */
export function hit(r: Cell[], words: string[], whole: boolean) {
  let x = texts.get(r); if (!x) texts.set(r, (x = [norm(String(r[0])), ` ${norm(r.filter((v) => v !== null).join(' '))}`]));
  const [first, text] = x;
  const has = (t: string, w: string) => { for (let k = t.indexOf(w); k >= 0; k = t.indexOf(w, k + 1)) if (!whole || !/\d$/.test(w) || !/^[.]?\d/.test(t.slice(k + w.length))) return true; return false; };
  return words.every((w) => has(first, w) || has(text, ` ${w}`));
}
/** "M10" finds M10 and not M100; "05" finds 0545-30, because no row has the whole number 05. */
export const search = (t: RefTable, words: string[]) => { const x = t.rows.filter((r) => hit(r, words, true)); return x.length ? x : t.rows.filter((r) => hit(r, words, false)); };
/** A cell as the table shows it, in the unit of the table. */
export const shown = (v: Cell, c: RefCol) => (v === null ? '–' : typeof v === 'string' ? v : c.u === undefined && c.n === undefined ? String(v) : v.toFixed(Math.max(0, c.n ?? 0)));
/** A minimum and its maximum show as one column: "Gland depth min" + "max" is "Gland depth, 1.27 – 1.32". */
export const isMinMax = (t: RefTable, j: number) => /^(min|max)$/.test(t.cols[j + 1]?.l ?? '') && / (min|max)$/.test(t.cols[j].l) && !/ max$/.test(t.cols[j].l) !== (t.cols[j + 1].l === 'min');
