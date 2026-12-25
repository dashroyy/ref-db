// Short forms of the description of a page. The descriptions in the pages are 200 to 500 characters long: a search result shows
// about 160 of them, a preview of a link about 200, and one line of a list about 120.
const cut = (s: string, most: number) => (s.length <= most ? s : `${s.slice(0, s.lastIndexOf(' ', most - 1)).replace(/[\s,;:(–-]+$/, '')}…`);
const sentences = (s: string) => s.trim().split(/(?<=(?<!\b(?:e\.g|i\.e|vs|No))[.?!])\s+(?=[A-Z“"0-9])/).filter(Boolean);

/** The first sentence, without its full stop, for one line of a list. */
export const brief = (s: string, most = 120) => cut((sentences(s)[0] ?? '').replace(/\.$/, ''), most);
/** As many whole sentences as fit. When those say too little, the next one is there too, cut. */
export function summary(s: string, most = 170): string {
  let out = '';
  for (const x of sentences(s)) { if (out.length > most * 0.4 && out.length + 1 + x.length > most) break; out = out ? `${out} ${x}` : x; }
  return cut(out, most);
}
