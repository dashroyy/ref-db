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
