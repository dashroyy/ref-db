// The pages that a wrong address may mean: "/motor/case-size", "/bolted-joint", "/orings/design". Each word of the address is
// compared with the words of each page by the pairs of letters that they share, so a letter that is missing or wrong still counts.
const pairs = (w: string) => { const s = ` ${w} `, out = new Set<string>(); for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2)); return out; };
const like = (a: string, b: string) => { if (a === b) return 1; const x = pairs(a), y = pairs(b); let n = 0; for (const p of x) if (y.has(p)) n++; return (2 * n) / (x.size + y.size); };
const split = (s: string) => s.toLowerCase().replace(/&/g, ' and ').split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !['and', 'the', 'of', 'index', 'html'].includes(w));

/** `pages`: [address, name, more words]. The best matches first, at most `most`; an empty list when nothing is near. */
export function guess(path: string, pages: string[][], most = 4): string[][] {
  const words = split(path); if (!words.length) return [];
  const list = pages.map((p) => {
    const own = split(`${p[0]} ${p[1]}`), more = split(p[2] ?? '');
    const near = (w: string, list: string[]) => Math.max(0, ...list.map((x) => like(w, x)));
    // the last word of an address says the most
    const s = words.reduce((a, w, i) => { const n = Math.max(near(w, own), 0.7 * near(w, more)); return a + (n > 0.55 ? n : 0) * (i === words.length - 1 ? 2 : 1); }, 0) / (words.length + 1);
    return { p, s };
  }).filter((x) => x.s > 0.42).sort((a, b) => b.s - a.s);
  return list.filter((x) => x.s > 0.75 * list[0].s).slice(0, most).map((x) => x.p); // one clear answer stands alone
}
