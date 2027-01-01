// The search of Guide: a name, the beginning of a name, or a whole question in the words of somebody who is new here. "What is a throat?" finds what "throat" finds.
//
//   lookFor(text)   the chapters and the words for it, each list with the best first, and which of the two is better. If there is nothing: the nearest words by their spelling
//
// First the text is taken as a name. If nothing is called so, the little words of a question are dropped and the rest is taken as a name. If that has no name either, each word that is left counts for itself, a rare one more than a
// common one. So a question is mended with better words in glossary.ts (ALSO) and begin.ts (also), and never in here.
import { HOWTO, type Way } from './begin.ts';
import { glossary, type Word } from './glossary.ts';

/** `near`: words that are spelt nearly so, only when nothing was found. `word`: the best of all is a word. */
export interface Found { ways: Way[]; words: Word[]; word: boolean; near: string[] }
const MOST = 9;

/** Small letters, and only what counts: a dot in kN·s, the degree sign and the star of c* do not keep a word from being found, and neither does the mark of a question. */
const plain = (s: string) => s.toLowerCase().replace(/[’']/g, '').replace(/[·°*_]/g, '').replace(/[^\p{L}\p{N}÷.,-]+/gu, ' ').replace(/[.,÷-]+(?= |$)/g, '').replace(/(^| )[.,÷-]+/g, '$1').replace(/\s+/g, ' ').trim();
/** What makes a question of a word, and says nothing of what is asked. */
const LITTLE = new Set(('a an the this that these those it its i im ive my me mine we our you your he she they their them is are was were be been am isnt arent wasnt do does did done doing dont doesnt didnt can could cant couldnt should shouldnt would will wont shall must may might of to for in into on at by with from out and or but so if than then as about ' +
  'what whats which who whose when where wheres how hows why whys please tell explain say says said mean means meaning meant want wants need needs have has had get gets getting got go goes going happen happens happened here there just really very all any some not no much many more most ever again always now let lets out up through worked im').split(' '));
/** Little too when something else is left: every question here is about a motor, and about making it do something. */
const WEAK = new Set('make makes made making motor motors rocket game thing things work works working use used using number numbers put give gives keep type write enter press click change changed pick choose set find look see show read take design better'.split(' '));
/** Without the ending of a plural or of a verb, so that "bolts" and "bolt", "burning" and "burn" are one. */
const stem = (w: string) => { if (w.length < 4 || /\d/.test(w)) return w; const s = w.replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^s])s$/, '$1'), v = s.replace(/(ing|ed)$/, ''); return v !== s && v.length > 2 && /[aeiouy]/.test(v) ? v.replace(/([^lsz])\1$/, '$1').replace(/e$/, '') : s.length > 4 ? s.replace(/e$/, '') : s; };

/** All that can be found, as the search reads it. */
interface Entry { way?: Way; word?: Word; name: string; also: string[]; bag: string; say: string; /** Its own words by their stems, and how much each counts. */ own: Map<string, number>; said: Set<string> }
let kept: { all: Entry[]; many: Map<string, number>; known: Set<string> } | null = null;
function book() {
  if (kept) return kept; const of = (e: Omit<Entry, 'own' | 'said'>): Entry => { const own = new Map<string, number>(), put = (s: string, v: number) => { for (const w of s.split(' ')) if (w && !LITTLE.has(w)) own.set(stem(w), Math.max(own.get(stem(w)) ?? 0, v)); }; put(e.bag, 0.9); for (const a of e.also) put(a, a.includes(' ') ? 0.8 : 1); put(e.name, 1); return { ...e, own, said: new Set(e.say.split(' ').map(stem)) }; };
  const all = [...HOWTO.map((v) => of({ way: v.way, name: plain(v.want), also: [], bag: plain(v.also ?? ''), say: plain(v.how) })), ...glossary().map((w) => of({ word: w, name: plain(w.name), also: w.also.map(plain), bag: '', say: plain(w.say) }))], many = new Map<string, number>(); for (const e of all) for (const w of e.own.keys()) many.set(w, (many.get(w) ?? 0) + 1);
  return (kept = { all, many, known: new Set(all.flatMap((e) => [e.name, e.bag, ...e.also].join(' ').split(' ')).filter((w) => w.length > 2 && !LITTLE.has(w) && !/\d/.test(w))) });
}
/** How well a name fits, 0 the best: the name itself, a name that begins with it, whole words of the name and of the other names, and then their beginnings. Infinity: not at all. A word is found from its beginning, so that "MPa" is not found in "company". */
function fit(q: string, e: Entry): number {
  const n = e.name, want = q.split(' '), begins = (s: string, end = '') => want.every((w) => ` ${s} `.includes(` ${w}${end}`)), all = `${n} ${e.also.join(' ')} ${e.bag}`; if (n === q) return 0; if (e.also.includes(q)) return 0.5; if (q.length < 2) return n.startsWith(q) ? 1.5 : Infinity; if (n.startsWith(`${q} `)) return 1; if (begins(n, ' ')) return 1.4; if (begins(all, ' ')) return e.way ? 1.45 : 1.46; if (n.startsWith(q)) return 1.5; if (begins(n)) return 2; if (e.also.some((o) => o.startsWith(q))) return 2.5;
  return begins(all) ? 3 : Infinity;
}
/** How much of a question an entry speaks of, 0 the best and 1 nothing: each word by how rare it is. */
function share(want: string[], e: Entry, weigh: (w: string) => number): number {
  let got = 0, all = 0; for (const w of want) { const v = weigh(w); all += v; let m = e.own.get(w) ?? 0; if (!m && w.length > 2) for (const [o, c] of e.own) if (o.startsWith(w)) m = Math.max(m, 0.6 * c); if (!m) m = e.said.has(w) ? 0.3 : 0; got += v * m; } if (!all || got < 0.2 * all) return Infinity;
  const names = e.name.split(' ').filter((w) => !LITTLE.has(w)).map(stem); return 1 - got / all - (0.1 * names.filter((w) => want.includes(w)).length) / Math.max(1, names.length); // of two that say the same, the shorter name
}
type Rank = { e: Entry; i: number; r: number }[];
const rank = (f: (e: Entry) => number): Rank => book().all.map((e, i) => ({ e, i, r: f(e) })).filter((v) => v.r < Infinity).sort((a, b) => a.r - b.r || a.i - b.i);
const split = (all: Rank, over = Infinity): Found => { const good = all.filter((v) => v.r <= over), ways = good.filter((v) => v.e.way), words = good.filter((v) => v.e.word); return { ways: ways.map((v) => v.e.way!), words: words.slice(0, MOST).map((v) => v.e.word!), near: [], word: !!words.length && (!ways.length || words[0].r < ways[0].r || (words[0].r === ways[0].r && words[0].r < 1.4)) }; };

/** How many letters have to be changed, put in, left out or turned round to make one word of the other. */
function apart(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) { const c = a[i - 1] === b[j - 1] ? 0 : 1; d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); } return d[a.length][b.length];
}
const nearest = (want: string[]) => want.filter((w) => w.length > 2 && !/\d/.test(w)).flatMap((w) => [...book().known].map((k) => ({ k, d: apart(w, k) + (w[0] === k[0] ? 0 : 0.5) })).filter((v) => v.d <= Math.min(3, Math.floor(w.length / 3)))).sort((a, b) => a.d - b.d || (book().many.get(stem(b.k)) ?? 0) - (book().many.get(stem(a.k)) ?? 0) || a.k.localeCompare(b.k)).map((v) => v.k).filter((k, i, all) => all.findIndex((o) => stem(o) === stem(k)) === i).slice(0, 3);

export function lookFor(text: string): Found {
  const q = plain(text); if (!q) return { ways: HOWTO.map((v) => v.way), words: [], word: false, near: [] };
  const raw = q.split(' '), left = raw.filter((w) => !LITTLE.has(w)), some = left.filter((w) => !WEAK.has(w)), want = some.length ? some : left.length ? left : raw; // "what do I do now" has only little words, and they are the question
  const asked = /^what(?:s| is| does)? (?:an? |the )?(shall|should)(?: means?)?$/.exec(q); if (asked) return lookFor(asked[1]); // “what does shall mean”: only here are these two what is asked for, and not little words of a question
  for (const t of new Set([q, left.join(' '), want.join(' '), want.map(stem).join(' ')])) { if (!t) continue; const all = rank((e) => fit(t, e) + (t !== q && !some.length && e.word ? 1 : 0)); /* “how does a motor work” asks for the chapter, and not for one part */ if (all.length) return split(all, t.length < 2 && all[0].r < 1 ? 0.5 : Infinity); }
  const { many, all } = book(), stems = want.map(stem), weigh = (w: string) => { const n = many.get(w) ?? (w.length > 2 ? [...many].reduce((a, [o, c]) => a + (o.startsWith(w) ? c : 0), 0) : 0); return n ? Math.log(1 + all.length / n) : all.some((e) => e.said.has(w)) ? 2 : 0; }; // a word that nobody here has said counts nothing
  const good = rank((e) => share(stems, e, weigh)); return good.length ? split(good, 1 - 0.6 * (1 - good[0].r)) : { ways: [], words: [], word: false, near: nearest(want) };
}
