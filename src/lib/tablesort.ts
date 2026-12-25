// The order of the rows of a table when a reader sorts it by a column. No DOM here, so that the rules can be tested.

/** The number that a cell starts with: "≈ 1,250 MPa" is 1250, "−40" is −40, "1/4-20" is 0.25, "1 1/2" is 1.5, "0.4 – 0.8" is 0.4. */
export function numberIn(cell: string): number | undefined {
  const s = cell.replace(/[−–](?=\d)/g, '-').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/^[\s≈~<>≤≥±+⌀ø]+/i, '').trim();
  const f = /^(-?)(?:(\d+)\s+)?(\d+)\/(\d+)/.exec(s); if (f) return (f[1] ? -1 : 1) * (+(f[2] ?? 0) + +f[3] / +f[4]);
  const n = /^-?\d*\.?\d+(?:e[-+]?\d+)?/i.exec(s); return n ? Number(n[0]) : undefined;
}
const empty = (s: string) => /^[\s—–-]*$/.test(s);
const letters = new Intl.Collator('en', { sensitivity: 'base' });
/** Text with numbers in it, as an engineer reads it: M2 before M2.5 before M10, G 1/2 before G 1. */
function words(a: string, b: string): number {
  const [p, q] = [a, b].map((s) => s.split(/(\d+ \d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)/)); // text at the even places, numbers at the odd ones
  for (let i = 0; i < Math.min(p.length, q.length); i++) { const d = i % 2 ? numberIn(p[i])! - numberIn(q[i])! : letters.compare(p[i], q[i]); if (d) return d; }
  return p.length - q.length;
}

/** A numbered inch thread, #10-32 or 10-32, by its diameter 0.060 + 0.013 n (ASME B1.1), so that it stands before 1/4-20. */
const inch = (c: string) => c.replace(/^(?:#(\d+)|([2-9]|1[02])(?=-(?:24|28|32|36|40|48|56|64)\b))/, (_, a, b) => String(0.06 + 0.013 * +(a ?? b)));

/** The new order of the rows, as their old places. A column is sorted by number if most of its cells start with one. Empty cells
 *  stay at the end in both directions, and equal rows keep their order. `names`: the first column, which names the rows, so there
 *  -001, -002 are the dash numbers of a standard and not negative values, and #10-32 is a thread size (a drill #10 in another column is not). */
export function sortedOrder(list: string[], down = false, names = false): number[] {
  const dash = names && list.every((c) => empty(c) || /^-\d/.test(c)), cells = list.map((c) => (dash ? c.replace(/^-(?=\d)/, '') : names ? inch(c) : c));
  const full = cells.filter((c) => !empty(c)), num = cells.map((c) => (empty(c) ? undefined : numberIn(c)));
  const byNumber = full.length > 0 && num.filter((n) => n !== undefined).length > full.length / 2, sign = down ? -1 : 1;
  const last = (i: number) => (empty(cells[i]) ? 2 : byNumber && num[i] === undefined ? 1 : 0);
  return cells.map((_, i) => i).sort((a, b) => last(a) - last(b) || (last(a) === 2 ? 0 : sign * (byNumber && last(a) === 0 ? num[a]! - num[b]! : words(cells[a], cells[b]))) || a - b);
}
