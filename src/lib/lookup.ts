// The direct answers of the search: a calculator, a topic, a material with its properties, a symbol, a standard, a row of a
// reference table, an ISO fit, a unit. The text of the pages is searched by Pagefind; that finds words, not values.
// The data comes from /lookup.json (src/pages/lookup.json.ts) and from the files of the reference tables. No DOM here.
import { isMinMax, norm, search, shown, type Cell, type RefTable } from './reftables.ts';
import { isoFit, HOLE_LETTERS, SHAFT_LETTERS, GRADES } from './fits.ts';

export type Kind = 'tool' | 'topic' | 'formula' | 'symbol' | 'standard' | 'alloy' | 'game';
/** A thing with a name: the kind, the title, the second line, the link, a second name, and other words that find it. */
export interface Entry { k: Kind; t: string; s: string; u?: string; n?: string; w?: string }
/** A material: the name, its key, the family, then the properties in the order of PROPS (null: not in the library). */
export interface Mat { n: string; key: string; f: string; v: (number | null)[]; w?: string }
/** The tables of one page. `file` has their rows; until it is loaded a table here has its name and its columns, and `n` rows. */
export interface Tables { page: string; file: string; list: (RefTable & { n?: number })[] }
export interface Lookup { entries: Entry[]; materials: Mat[]; tables: Tables[] }
export interface Answer { k: Kind | 'material' | 'row' | 'table' | 'fit' | 'unit'; t: string; s: string; u: string; score: number; /** a value to show large */ v?: string; /** the meaning of a symbol */ n?: string }

/** The properties of a material that an answer shows, and the words that ask for one of them. */
export const PROPS: { key: string; name: string; unit: string; words: string[] }[] = [
  { key: 'Fty', name: 'yield', unit: 'MPa', words: ['yield', 'proof', 'fty', 'rp0.2'] },
  { key: 'Ftu', name: 'ultimate', unit: 'MPa', words: ['ultimate', 'tensile', 'uts', 'ftu', 'rm'] },
  { key: 'E', name: 'modulus', unit: 'GPa', words: ['modulus', 'stiffness', 'young', 'youngs', "young's"] },
  { key: 'rho', name: 'density', unit: 'g/cm³', words: ['density', 'weight', 'rho', 'ρ'] },
  { key: 'kic', name: 'toughness', unit: 'MPa√m', words: ['toughness', 'kic', 'k_ic'] },
  { key: 'alpha', name: 'expansion', unit: 'µm/(m·K)', words: ['expansion', 'cte', 'alpha'] },
  { key: 'k', name: 'conductivity', unit: 'W/(m·K)', words: ['conductivity'] },
  { key: 'cp', name: 'specific heat', unit: 'J/(kg·K)', words: ['specific', 'cp', 'capacity'] },
  { key: 'maxT', name: 'service limit', unit: '°C', words: ['temperature', 'temp', 'service'] },
];
/** Words that go with a property and do not name a material. "strength" alone asks for the ultimate strength. */
const WITH = new Set(['strength', 'stress', 'thermal', 'heat', 'fracture', 'coefficient', 'limit', 'elastic', 'max', 'maximum', 'property', 'properties', 'material']);
const FILLER = new Set(['of', 'the', 'for', 'a', 'an', 'in', 'to', 'and', 'what', 'is', 'how', 'size', 'mm', 'value', 'values', 'data', 'table', 'chart', '-', '–', '=', '?']);

/** The words of a query, in the form that all the lists use. */
export const wordsOf = (q: string) => norm(q).replace(/[“”"(),;:?!]/g, ' ').replace(/[–−]/g, '-').split(/\s+/).filter((w) => w && !FILLER.has(w));
const bare = (w: string) => w.replace(/[_*’'.]/g, '');
/** A name as words: "Al 6082-T6" also gives 6082 and t6; "K_IC" also gives kic. A search runs at each key, so each name is split once. */
const memo = new Map<string, { words: string[]; joined: string[]; n: number }>();
const name = (s: string) => {
  let x = memo.get(s); if (x) return x;
  const l = norm(s).replace(/[“”"(),;:·]/g, ' ').replace(/[–−]/g, '-').split(/\s+/).filter(Boolean);
  // "17-4 ph" is 17-4PH, and "ti6al4v" is Ti-6Al-4V: the name from each of its words on, without spaces and hyphens
  x = { words: [...new Set(l.flatMap((w) => [w, ...w.split(/[-/&]/), bare(w)]).filter(Boolean))], joined: l.map((_, i) => bare(l.slice(i).join('')).replace(/-/g, '')), n: l.length };
  memo.set(s, x); return x;
};

/** How well a name answers the words: 0 if a word is missing. A full word counts more than its start, and the name more than the other words. */
export function score(words: string[], title: string, more = '', sentence = ''): number {
  if (!words.length) return 0;
  const a = name(title), b = name(more), c = name(sentence), all = bare(words.join('')).replace(/-/g, '');
  if (all.length > 2 && a.joined.some((x, i) => x === all && (!i || /\d/.test(all)))) return 17; // the whole name, or a designation at its end: "316L" is Stainless 316L
  let sum = 0;
  for (const word of words) {
    // "bolts" finds bolt, and "seals" finds seal
    const best = (w: string) => (a.words.includes(w) || a.words.includes(bare(w)) ? 10 : w.length > 1 && a.words.some((x) => x.startsWith(w)) ? 7 : b.words.includes(w) || b.words.includes(bare(w)) ? 6 : w.length > 2 && b.words.some((x) => x.startsWith(w)) ? 4 : w.length > 3 && c.words.some((x) => x.startsWith(w)) ? 3 : 0);
    const one = best(word) || (/[a-z]{3,}s$/.test(word) ? best(word.slice(0, -1)) : 0);
    if (!one) { sum = 0; break; }
    sum += one;
  }
  if (!sum) return all.length > 3 && a.joined.some((x) => x.startsWith(all)) ? 9 : 0;
  // of two names that hold all the words, the shorter one is the nearer one
  return sum / words.length + 3 * Math.min(1, words.length / Math.max(1, a.n));
}

const WEIGHT: Record<Kind, number> = { game: 6, topic: 3, tool: 2.5, formula: 0.5, symbol: 0, standard: 0, alloy: -1 };
/** Where an entry leads, when the entry does not say it: the lists that a reader can search on their own page. */
const listUrl = (e: Entry) => (e.k === 'standard' ? `drawing/standards/?calc=stcalc2&q=${encodeURIComponent(e.t.split(' / ')[0])}` : `materials/designations/?calc=xref&q=${encodeURIComponent(e.t)}`);
export const entries = (list: Entry[], q: string): Answer[] => {
  const words = wordsOf(q), plain = words.filter((w) => !/^[\d.]+$/.test(w)), long = words.some((w) => w.length > 2);
  const answer = (e: Entry, score: number): Answer => ({ k: e.k, t: e.t, s: e.s, u: e.u ?? listUrl(e), score: score && score + WEIGHT[e.k], ...(e.k === 'symbol' ? { n: e.n } : {}) });
  return list.map((e) => {
    // "Ra 0.8" asks for the symbol Ra, if nothing knows the number
    if (e.k === 'symbol') return answer(e, Math.max(score(plain, e.t, e.w), long && e.n ? score(plain, e.n) : 0) - (plain.length < words.length ? 4 : 0));
    const list = e.k === 'standard' || e.k === 'alloy';
    if (e.k === 'game' && !words.some((w) => w.length > 3 && (e.w ?? '').split(' ').some((x) => x.startsWith(w)))) return answer(e, 0); // "rocket design" asks for a topic
    if (e.k === 'alloy' && !words.some((w) => bare(w).length > 1)) return answer(e, 0);
    return answer(e, Math.max(score(words, e.t, list ? e.s : e.w, e.k === 'tool' || e.k === 'game' ? e.s : ''), long && e.n ? score(words, e.n) : 0));
  }).filter((a) => a.score > 0).sort((x, y) => y.score - x.score);
};

/** Three significant figures without an exponent: 2.7, 71.7, 1450. */
export const fig = (x: number) => (x === 0 ? '0' : String(Number(Math.abs(x) >= 1000 ? x.toFixed(0) : x.toPrecision(3))));
/** The materials that the words name, with the property first that the query asks for. */
export function materials(list: Mat[], q: string): Answer[] {
  const all = wordsOf(q), named = PROPS.findIndex((p) => all.some((w) => p.words.includes(w))), ask = named >= 0 ? named : all.includes('strength') ? 1 : -1;
  const words = all.filter((w) => !(ask >= 0 ? WITH.has(w) || PROPS.some((p) => p.words.includes(w)) : /^(propert|datasheet|material)/.test(w)));
  if (!words.some((w) => bare(w).length > 1)) return [];
  // "titanium" asks for the family: its alloys come in the order of the library, the common ones first
  return list.map((m) => ({ m, s: score(words, m.f) ? 11.2 : score(words, m.n, m.w) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).map(({ m, s }) => {
    const show = (i: number) => (m.v[i] == null ? '' : `${PROPS[i].name} ${fig(m.v[i]!)} ${PROPS[i].unit}`), first = ask >= 0 && m.v[ask] != null;
    return { k: 'material' as const, t: m.n, s: [0, 1, 2, 3].filter((i) => !first || i !== ask).map(show).filter(Boolean).join(' · ') || m.f, v: first ? show(ask) : undefined, u: `materials/datasheet/?m=${m.key}&calc=dscalc`, score: s + (first ? 3 : 0) };
  });
}

/** Other words for a table, by its key. */
const TABLE_WORDS: Record<string, string> = {
  drillm: 'tapping tapped hole drill size coarse fine', drilli: 'tapping tapped hole drill size', clear: 'through hole bolt hole', hex: 'bolt head spanner wrench across flats hexagon', socket: 'allen key cap head hexagon',
  proof: 'bolt strength load 4.6 8.8 10.9 12.9', nutload: 'nut strength', nuts: 'nut strength', cls: 'bolt grade strength tensile yield 4.6 8.8 10.9 12.9', stim: 'helical coil insert helicoil', stii: 'helical coil insert helicoil', inslen: 'helical coil insert helicoil',
  iso261: 'metric thread pitch coarse fine', unified: 'unc unf unef thread pitch', g: 'bsp bspp pipe thread', r: 'bsp bspt pipe thread taper', npt: 'pipe thread taper', as568: 'o-ring oring o ring dash number', jis: 'o-ring oring', bs4518: 'o-ring oring metric', iso6149: 'o-ring port boss',
  static: 'o-ring oring groove gland depth width squeeze', dynamic: 'o-ring oring groove gland depth width squeeze', face: 'o-ring oring groove gland flange', families: 'elastomer rubber compatibility temperature', storage: 'shelf life elastomer', b180: 'aerospace bolt', b220: 'aerospace bolt inconel', inox: 'a2 a4 stainless bolt', inchb: 'grade 5 grade 8 bolt',
};
/** Which table comes first for a size with no other word. */
const FIRST = ['drillm', 'clear', 'iso261', 'proof', 'hex', 'socket', 'drilli', 'unified', 'as568', 'jis', 'bs4518', 'g', 'r', 'npt', 'trap', 'families'];
/** The value cells of a row, one text for each: "Drill 8.50 mm", "Inside diameter 37.69 ± 0.38 mm", "Minor diameter 6.217 to 6.407 mm". */
export function cells(t: RefTable, r: Cell[]): { label: string; text: string }[] {
  const out: { label: string; text: string }[] = [], u = (j: number) => (t.cols[j].u && typeof r[j] === 'number' ? ` ${t.cols[j].u}` : '');
  t.cols.forEach((c, j) => {
    if (!j || r[j] === null || isMinMax(t, j - 1) || /^± tolerance/.test(c.l)) return;
    const plus = /^± tolerance/.test(t.cols[j + 1]?.l ?? '') && r[j + 1] !== null ? ` ± ${shown(r[j + 1], t.cols[j + 1])}` : '';
    let label = c.l, v = shown(r[j], c) + plus;
    if (isMinMax(t, j)) { const [a, b] = [shown(r[j], c), shown(r[j + 1], t.cols[j + 1])], [lo, hi] = / max$/.test(c.l) ? [b, a] : [a, b]; label = c.l.replace(/,? (min|max)$/, ''); v = lo === hi ? lo : `${lo} to ${hi}`; }
    out.push({ label, text: `${label} ${v}${u(j)}` });
  });
  return out;
}
/** Rows of the reference tables: the words with a digit name the size, and the other words name the table or a column. */
export function rows(tables: Tables['list'], page: string, q: string): Answer[] {
  // AS568-222 is the row -222; G 1/4 is a parallel pipe thread, and R 1/4 a tapered one
  const query = q.replace(/\b(as)?568[- ]+(\d+)\b/gi, '-$2').replace(/(^|\s)(g|r|rc|rp)\s*(?=\d+(\s*\d*\/\d+)?(\s|$))/i, (_, a, x) => `${a}${/g/i.test(x) ? 'bspp' : 'bspt'} `);
  const words = wordsOf(query), out: (Answer & { sure: boolean })[] = [], digit = words.filter((w) => /\d/.test(w)), plain = words.filter((w) => !/\d/.test(w));
  const link = (t: RefTable, size: string) => `${page}/?table=${t.key}${size ? `&q=${encodeURIComponent(size)}` : ''}&calc=reft`;
  for (const t of tables) {
    // "M12 10.9": the class is a column of this table
    const heads = t.cols.map((c) => name(c.l).words), cls = digit.filter((w) => heads.some((h) => h.includes(w))), sizes = digit.filter((w) => !cls.includes(w)), names = [...plain, ...(sizes.length ? cls : [])];
    const a = name(`${t.name} ${t.group} ${t.std}`).words, b = [...name(TABLE_WORDS[t.key] ?? '').words, ...heads.flat()], first = FIRST.indexOf(t.key);
    const starts = (x: string, w: string) => x === w || (w.length > 2 && (x.startsWith(w) || (/s$/.test(w) && x.startsWith(w.slice(0, -1)))));
    const pts = names.map((w) => (a.some((x) => starts(x, w)) ? 3 : b.some((x) => starts(x, w)) ? 2 : 0)), named = names.length > 0 && pts.every(Boolean);
    if (names.length && !named) continue;
    const base = 8 + pts.reduce((x, y) => x + y, 0) / Math.max(1, names.length) + (first < 0 ? 0 : (FIRST.length - first) / FIRST.length);
    if (!sizes.length) { if (named) out.push({ k: 'table', t: t.name, s: `${t.std} · ${t.n ?? t.rows.length} rows`, u: link(t, ''), score: base - 2, sure: true }); continue; }
    const got = search(t, sizes), head = (r: Cell[]) => norm(String(r[0])), is = (r: Cell[]) => sizes.some((w) => head(r) === w || head(r).split(' ').slice(1).join(' ') === w), begins = (r: Cell[]) => sizes.some((w) => head(r).startsWith(w) && !/^[.\d]/.test(head(r).slice(w.length)));
    const equal = got.filter(is), near = equal.length ? equal : got.filter(begins), sure = near.length > 0;
    for (const [i, r] of (sure ? near : named ? got : []).slice(0, 3).entries()) {
      const l = cells(t, r), at = l.findIndex((c) => names.some((w) => name(c.label).words.some((x) => starts(x, w)))), title = typeof r[0] === 'number' ? shown(r[0], t.cols[0]) + (t.cols[0].u ? ` ${t.cols[0].u}` : '') : r[0];
      out.push({ k: 'row', t: `${title}: ${t.name}`, v: at < 0 ? undefined : l[at].text, s: l.filter((_, k) => k !== at).slice(0, 5).map((c) => c.text).join(' · '), u: link(t, String(r[0]).replace(/^([a-z]+) (?=\d)/i, '')), score: base + (sure ? 4 : 0) - i * 0.3, sure });
    }
  }
  return (out.some((x) => x.sure) ? out.filter((x) => x.sure) : out).sort((x, y) => y.score - x.score).map(({ sure: _, ...x }) => x);
}

/** "25 H7/g6": the limits and the clearance. Without a size it opens the calculator with the fit set. */
export function fit(q: string): Answer | null {
  const m = /^\s*(?:[⌀øØ]\s*)?(\d+(?:\.\d+)?)?\s*(?:mm\s+)?([A-Za-z]{1,2})(\d{1,2})\s*[/ ]\s*([a-z]{1,2})(\d{1,2})\s*$/.exec(q); if (!m) return null;
  const d = m[1] ? +m[1] : 0, H = m[2].toUpperCase(), hg = +m[3], s = m[4], sg = +m[5];
  if (!(HOLE_LETTERS as readonly string[]).includes(H) || !(SHAFT_LETTERS as readonly string[]).includes(s) || !(GRADES as readonly number[]).includes(hg) || !(GRADES as readonly number[]).includes(sg) || d > 500) return null;
  const u = `drawing/fits-and-limits/?calc=ftcalc&set=${d ? `f_d~${d}.` : ''}f_hl~${H}.f_hg~${hg}.f_sl~${s}.f_sg~${sg}`, name = `${H}${hg}/${s}${sg}`;
  if (!d) return { k: 'fit', t: `Fit ${name}`, s: 'Opens Fits & limits with this fit. Type a size as well, for example 25 ' + name, u, score: 30 };
  try {
    const f = isoFit(d, H, hg, s, sg), um = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x)}`, c = (x: number) => String(+(Math.abs(x) * 1000).toFixed(1)); // a js or JS zone can end on a half micrometre
    const v = f.kind === 'clearance' ? `clearance ${c(f.cMin)} to ${c(f.cMax)} µm` : f.kind === 'interference' ? `interference ${c(f.cMax)} to ${c(f.cMin)} µm` : `${c(f.cMin)} µm interference to ${c(f.cMax)} µm clearance`;
    return { k: 'fit', t: `⌀${d} ${name}`, s: `hole ${um(f.hole.ES)} / ${um(f.hole.EI)} µm · shaft ${um(f.shaft.es)} / ${um(f.shaft.ei)} µm`, v, u, score: 30 };
  } catch { return null; }
}

/** Units in groups: how many of the first unit of the group one of each is. The names that are typed come after it. */
const UNITS: { [name: string]: [number, ...string[]] }[] = [
  { mm: [1, 'millimetre', 'millimeter'], in: [25.4, 'inch', 'inches', '"'], m: [1000, 'metre', 'meter'], ft: [304.8, 'foot', 'feet'], 'µm': [1e-3, 'um', 'micron', 'microns'], thou: [0.0254, 'mil'] },
  { MPa: [1, 'mpa', 'n/mm2', 'n/mm²'], ksi: [6.894757293168], psi: [6.894757293168e-3], bar: [0.1], GPa: [1000, 'gpa'], atm: [0.101325], kPa: [1e-3, 'kpa'] },
  { N: [1, 'n', 'newton'], kN: [1000, 'kn'], lbf: [4.4482216152605, 'lb force'], kgf: [9.80665] },
  { 'N·m': [1, 'nm', 'n.m', 'n·m', 'n-m'], 'lbf·ft': [1.3558179483314, 'lbft', 'lb-ft', 'ft-lb', 'ftlb', 'lbf-ft', 'lbf.ft', 'ft-lbf', 'lb·ft'], 'lbf·in': [0.1129848290276167, 'lbin', 'lb-in', 'in-lb', 'inlb', 'lbf-in', 'lbf.in', 'in-lbf', 'lb·in'] },
  { kg: [1], lb: [0.45359237, 'lbs', 'lbm'], g: [1e-3, 'gram', 'grams'] },
  { 'g/cm³': [1, 'g/cm3', 'g/cc'], 'kg/m³': [1e-3, 'kg/m3'], 'lb/in³': [27.6799047102, 'lb/in3'] },
  { 'MPa√m': [1, 'mpa√m', 'mparootm', 'mpam0.5'], 'ksi√in': [1.0988434743, 'ksirootin'] },
];
/** "60 ksi", "60 ksi in MPa": the value in the other units of the group. */
export function unit(q: string): Answer | null {
  const m = /^\s*([-+]?\d[\d,]*(?:\.\d+)?(?:e[-+]?\d+)?|(?:\d+[ -])?\d+\/\d+)(\s*)(°?[a-zµ"√][\w·.²³µ√"/ -]*?)(?:\s+(?:in|to|=)\s+(\S.*?))?\s*$/i.exec(q); if (!m || (!m[2] && /^[a-z]$/i.test(m[3]))) return null;
  m.splice(2, 1);
  const f = /^(?:(\d+)[ -])?(\d+)\/(\d+)$/.exec(m[1]), x = f ? Number(f[1] ?? 0) + Number(f[2]) / Number(f[3]) : Number(m[1].replace(/,/g, '')), key = (s: string) => s.toLowerCase().replace(/\s+/g, ''), a = key(m[2]);
  const temp = /^°?([cfk])$/.exec(a);
  // the answer has one figure more than the number that was typed, and five at least; a fraction of an inch is exact
  const typed = f ? 6 : (m[1].replace(/e.*$/i, '').replace(/[^\d.]/g, '').replace(/^[0.]+/, '').replace('.', '').length), figures = Math.min(10, Math.max(5, typed + 1));
  const say = (v: number) => { const s = Number(v.toPrecision(figures)); return Math.abs(s) >= 1e7 || (s !== 0 && Math.abs(s) < 1e-4) ? s.toExponential(3) : String(s); };
  if (temp && (m[2].startsWith('°') || m[3])) {
    const c = temp[1] === 'c' ? x : temp[1] === 'f' ? (x - 32) / 1.8 : x - 273.15, all = { c: `${Number(c.toFixed(2))} °C`, f: `${Number((c * 1.8 + 32).toFixed(2))} °F`, k: `${Number((c + 273.15).toFixed(2))} K` };
    const l = (Object.keys(all) as (keyof typeof all)[]).filter((k) => k !== temp[1]); return { k: 'unit', t: all[temp[1] as keyof typeof all], v: all[l[0]], s: all[l[1]], u: '', score: 40 };
  }
  const named = (g: (typeof UNITS)[number], s: string) => Object.entries(g).find(([n, [, ...w]]) => key(n) === s || w.some((o) => key(o) === s));
  const g = UNITS.find((u) => named(u, a)); if (!g || !Number.isFinite(x)) return null;
  const from = named(g, a)!, to = m[3] ? named(g, key(m[3])) : undefined; if (m[3] && !to) return null;
  const others = Object.entries(g).filter(([n]) => n !== from[0]).map(([n, [f]]) => ({ n, v: (x * from[1][0]) / f })), first = to ? others.find((o) => o.n === to[0]) : others[0]; if (!first) return null;
  return { k: 'unit', t: `${f ? m[1] : say(x)} ${from[0]}`, v: `${say(first.v)} ${first.n}`, s: others.filter((o) => o !== first).slice(0, 3).map((o) => `${say(o.v)} ${o.n}`).join(' · '), u: '', score: 40 };
}

/** The direct answers to a query, the best first. */
export function answers(q: string, data: Lookup, most = 8): Answer[] {
  // one letter can only be a symbol: K, E, n
  if (q.trim().length < 2) return entries(data.entries.filter((e) => e.k === 'symbol' && e.t.toLowerCase() === q.trim().toLowerCase()), q);
  const find = (q: string) => {
    const mats = materials(data.materials, q), e = entries(data.entries, q), t = data.tables.flatMap((x) => rows(x.list, x.page, q)).sort((x, y) => y.score - x.score), some = (k: Kind, n: number) => e.filter((x) => x.k === k).slice(0, n);
    // no kind of answer pushes the others off the list
    return [...some('game', 1), ...t.slice(0, 5), ...mats.slice(0, 5), ...some('tool', 4), ...some('topic', 3), ...some('formula', 3), ...some('symbol', 3), ...some('standard', 3), ...(mats.length ? [] : some('alloy', 3))];
  };
  const one = [unit(q), fit(q)].filter((a): a is Answer => !!a), words = wordsOf(q);
  let all = find(q);
  // nothing holds all the words: leave out one of them ("4340 heat treatment" is the alloy, and the tool for heat treatment)
  if (!all.length && !one.length && words.length > 1 && words.length < 6) {
    const seen = new Map<string, Answer>();
    for (const i of words.keys()) for (const a of find(words.filter((_, j) => j !== i).join(' '))) if ((seen.get(a.u)?.score ?? 0) < a.score) seen.set(a.u, a);
    all = [...seen.values()].sort((x, y) => y.score - x.score).slice(0, 4);
  }
  return [...one, ...all].sort((x, y) => y.score - x.score).slice(0, most);
}
