// "Report an error": the text of a new issue in the public repository of the site. The reader sees all of it, and can change it, before
// anything goes out: first in a box on the page, then in the form on GitHub. Nothing is sent by the site itself.
import type { Reading } from './calccases';

export const ISSUES = 'https://github.com/dashroyy/ref-db/issues/new';
/** The longest address that is given to the browser. GitHub refuses one above about 8,000 characters. */
export const LONGEST = 6000;

export interface Report {
  kind: 'Calculator' | 'Table' | 'Problem' | 'Question' | 'Page';
  name: string;
  /** What else names it in the text, such as the columns of a table. */
  detail?: string;
  /** The address of the page, without the values. */
  page: string;
  /** The address that opens the tool with the values, when there is one. */
  link?: string;
  /** Lists of values, each under its own name: Inputs, Results. */
  values?: [string, Reading[]][];
}

const one = (s: string) => s.replace(/\s+/g, ' ').trim();
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
// inside a block of code, a typed "@name", "#12" or a piece of markup is only text. A row of backticks would end the block.
const plain = (s: string) => one(s).replace(/`/g, "'");

export const titleOf = (r: Report) => cut(`Error: ${one(r.name)}`, 120);

/** The address of the new issue. With a text that is too long for an address, it has the title only. */
export function issueUrl(title: string, body: string): { url: string; whole: boolean } {
  const head = `${ISSUES}?title=${encodeURIComponent(title)}`, all = `${head}&body=${encodeURIComponent(body)}`;
  return all.length <= LONGEST ? { url: all, whole: true } : { url: head.length <= LONGEST ? head : ISSUES, whole: false };
}

/** The text that the reader gets to fill in. Values that do not fit in an address are left out from the end, and the text says so. */
export function bodyOf(r: Report): string {
  const ask = r.kind === 'Table' ? 'Which row or value is wrong?' : 'What is wrong?';
  const top = [ask, '', '', 'What should it be, and where is that written (standard, book, page)?', '', '', '---', `Page: ${r.page}`, ...(r.kind === 'Page' ? [] : [`${r.kind}: ${plain(r.name)}${r.detail ? ` (${plain(r.detail)})` : ''}`])];
  const link = r.link && r.link !== r.page && encodeURIComponent(r.link).length < 1500 ? [`With these values: ${r.link}`] : [];
  const lines = (r.values ?? []).filter(([, l]) => l.length).flatMap(([name, l], i) => [...(i ? [''] : []), name, ...l.map((x) => `  ${plain(x.k)}: ${cut(plain(x.v), 600) || 'blank'}${x.d ? ` (${cut(plain(x.d), 160)})` : ''}`)]);
  const make = (n: number) => [...top, ...link, ...(n ? ['', '```', ...lines.slice(0, n), ...(n < lines.length ? [`(${lines.length - n} more lines did not fit)`] : []), '```'] : [])].join('\n');
  let n = lines.length;
  while (n > 0 && !issueUrl(titleOf(r), make(n)).whole) n--;
  return make(n);
}
