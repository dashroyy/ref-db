import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { LAST, SIZE, again, band, check, missing, nextRound, placeOf, readRound, resultText, rights, round, shown, solution, valueAt, withUnit, type Answer } from '../src/lib/quiz/core.ts';
import { EMPTY, answered, finished, known, parse } from '../src/lib/quiz/progress.ts';
import type { Question, Quiz } from '../src/lib/quiz/types.ts';
import { PLACES } from '../src/components/quizart/places.ts';
import { anchor } from '../src/lib/lookupdata.ts';
import { PHASES, REBUILT, ZONE_PLAN } from '../src/data/zones.mjs';

const ROOT = new URL('../', import.meta.url), read = (f: string) => readFileSync(new URL(f, ROOT), 'utf8');
const files = readdirSync(new URL('src/data/quiz/', ROOT)).filter((f) => f.endsWith('.ts'));
const quizzes: Quiz[] = []; for (const f of files) quizzes.push((await import(`../src/data/quiz/${f}`)).QUIZ);
const all = quizzes.flatMap((z) => z.questions.map((q) => ({ z, q })));
const texts = (q: Question): string[] => (q.kind === 'one' || q.kind === 'many' ? q.options.flatMap((o) => [o.t, o.no ?? '']) : q.kind === 'order' ? [...q.ends, ...q.items] : q.kind === 'match' ? [...q.pairs.flat(), ...(q.extra ?? [])] : q.kind === 'spot' ? [q.alt, ...q.spots.flatMap((s) => [s.name, s.no ?? ''])] : [q.unit]);
const bare = (t: string) => t.replace(/<[^>]+>/g, '').replace(/&[a-z]+;|&#\d+;/g, 'x');
/** An answer that is right. */
const good = (q: Question): Answer => q.kind === 'one' ? q.options.findIndex((o) => o.right) : q.kind === 'spot' ? q.spots.findIndex((s) => s.right) : q.kind === 'many' ? q.options.flatMap((o, i) => (o.right ? [i] : [])) : q.kind === 'order' ? q.items.map((_, i) => i) : q.kind === 'match' ? q.pairs.map((_, i) => i) : q.answer;
/** The headings of a page and the anchors that the site gives them. `adv`: only the switch Advanced shows this part. */
const pageOf = (key: string) => { const slug = (REBUILT as Record<string, string>)[key]; return ['.mdx', '.md'].map((e) => `src/content/docs/${slug || 'index'}${e}`).find((f) => existsSync(new URL(f, ROOT))); };
const seen = new Map<string, Map<string, { adv: boolean }>>();
const headings = (file: string) => {
  let out = seen.get(file); if (out) return out; out = new Map(); seen.set(file, out);
  let adv = false, code = false; const n = new Map<string, number>();
  for (const l of read(file).split('\n')) {
    if (/^```/.test(l)) code = !code; if (/^<Adv[\s>]/.test(l)) adv = true; if (/^<\/Adv>/.test(l)) adv = false;
    const m = !code && /^#{2,4}\s+(.+?)\s*$/.exec(l); if (!m) continue;
    const a = anchor(m[1].replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/&amp;/g, '&').replace(/[*`]/g, '')), k = n.get(a) ?? 0; n.set(a, k + 1); out.set(k ? `${a}-${k}` : a, { adv });
  }
  return out;
};

test('one file for a section, with its key as the name, and 14 to 18 questions', () => {
  for (const [i, z] of quizzes.entries()) {
    assert.ok(PHASES.some((p) => p.k === z.phase), z.phase); assert.equal(files[i], `${z.phase}.ts`);
    assert.ok(z.questions.length >= 14 && z.questions.length <= 18, `${z.phase}: ${z.questions.length} questions`);
  }
  assert.equal(new Set(all.map((x) => x.q.id)).size, all.length, 'no id twice'); assert.equal(new Set(all.map((x) => x.q.ask)).size, all.length, 'no question twice');
});

test('each section has a mix: levels, at least four kinds, "one" for at most half, and questions from two thirds of its pages', () => {
  for (const z of quizzes) {
    const n = z.questions.length, of = (f: (q: Question) => boolean) => z.questions.filter(f).length, pages = ZONE_PLAN.filter((p) => p[0] === z.phase && p[1] !== 'home').map((p) => p[1]);
    for (const [l, lo, hi] of [[1, 0.2, 0.45], [2, 0.35, 0.65], [3, 0.1, 0.35]]) { const s = of((q) => q.level === l) / n; assert.ok(s >= lo && s <= hi, `${z.phase}: level ${l} is ${(100 * s).toFixed(0)}%`); }
    assert.ok(new Set(z.questions.map((q) => q.kind)).size >= 4, `${z.phase}: kinds`); assert.ok(of((q) => q.kind === 'one') <= n / 2, `${z.phase}: too many "one"`);
    for (const q of z.questions) assert.ok(pages.includes(q.page), `${q.id}: ${q.page} is not a page of ${z.phase}`);
    assert.ok(new Set(z.questions.map((q) => q.page)).size >= (2 / 3) * pages.length, `${z.phase}: pages`);
  }
});

test('the form: one right answer or more, a remark to each wrong one, a real scale, real places on a real drawing', () => {
  for (const { q } of all) {
    assert.match(q.id, /^[a-z0-9-]+$/); assert.ok([1, 2, 3].includes(q.level), q.id); assert.ok(q.ask.length >= 20 && q.ask.length <= 260, `${q.id}: ask ${q.ask.length}`); assert.ok(q.why.length >= 40 && q.why.length <= 420, `${q.id}: why ${q.why.length}`);
    if (q.kind === 'one' || q.kind === 'many') {
      const r = q.options.filter((o) => o.right).length; assert.ok(q.options.length >= 3 && q.options.length <= 5, q.id); assert.ok(q.kind === 'one' ? r === 1 : r >= 1 && r < q.options.length, `${q.id}: ${r} right`);
      for (const o of q.options) assert.ok(o.right ? !o.no : (o.no ?? '').length > 15, `${q.id}: "${o.t}"`); assert.equal(new Set(q.options.map((o) => o.t)).size, q.options.length, q.id);
      for (const o of q.options) assert.doesNotMatch(o.t, /all of the above|none of the above/i, q.id);
    }
    if (q.kind === 'order') { assert.ok(q.items.length >= 3 && q.items.length <= 6 && new Set(q.items).size === q.items.length, q.id); }
    if (q.kind === 'match') { assert.ok(q.pairs.length >= 3 && q.pairs.length <= 5, q.id); const r = rights(q); assert.ok(r.length <= 8 && new Set(r).size === r.length, `${q.id}: each right-hand side once`); }
    if (q.kind === 'guess') {
      assert.ok(q.from < q.to && q.answer > q.from && q.answer < q.to, q.id); assert.ok(q.log ? q.from > 0 && q.by! > 1 : q.within! > 0, `${q.id}: tolerance`); assert.ok(!!q.by !== !!q.within, `${q.id}: a factor or an amount`);
      const [lo, hi] = band(q), share = placeOf(q, hi) - placeOf(q, lo); assert.ok(share > 0.05 && share < 0.4, `${q.id}: the band is ${(100 * share).toFixed(0)}% of the scale`);
      assert.ok(!check(q, q.from).ok, `${q.id}: the slider starts at the right answer`);
    }
    if (q.kind === 'spot') {
      const at = PLACES[q.art]; assert.ok(at, `${q.id}: no drawing ${q.art}`); assert.ok(q.alt.length > 20, q.id); assert.equal(q.spots.filter((s) => s.right).length, 1, q.id); assert.ok(q.spots.length >= 3 && q.spots.length <= 5, q.id);
      for (const s of q.spots) { assert.ok(at.some((p) => p.x === s.x && p.y === s.y), `${q.id}: ${s.name} is not a place of ${q.art}`); assert.ok(s.right ? !s.no : (s.no ?? '').length > 15, `${q.id}: ${s.name}`); }
      const n = q.spots.map((s) => at.find((p) => p.x === s.x && p.y === s.y)!); // 340 × 204 px on a phone: the numbers must not touch
      for (const [i, a] of n.entries()) for (const b of n.slice(i + 1)) assert.ok(Math.hypot((a.nx - b.nx) * 3.4, (a.ny - b.ny) * 2.04) > 30, `${q.id}: ${a.what} / ${b.what}`);
    }
  }
});

test('every question leads to a page and a heading that exist; a heading that only Advanced shows opens with its link', () => {
  let hidden = 0;
  for (const { q } of all) {
    const file = pageOf(q.page); assert.ok(file, `${q.id}: ${q.page}`); if (!q.at) continue;
    const h = headings(file!), at = h.get(q.at); assert.ok(at, `${q.id}: no heading "${q.at}" on ${file}. There are: ${[...h.keys()].join(', ')}`);
    if (at!.adv) { hidden++; assert.match(read(file!), /import Adv from/, file); }
  }
  assert.ok(hidden > 0);
  // the script of such a block turns Advanced on for an address that points into it, at the first load and after a click
  const adv = read('src/components/Adv.astro'); assert.match(adv, /const fromHash = \(\) => \{ const b = blockOf\(location\.hash\.slice\(1\)\);[^\n]*show\(/); assert.match(adv, /\n {2}fromHash\(\);\n {2}addEventListener\('hashchange', fromHash\)/);
});

test('the text: only <b>, <sub>, <sup>, <i> and entities, a true minus, no emoji', () => {
  for (const { q } of all) for (const t of [q.ask, q.why, ...texts(q)]) {
    for (const [tag] of t.matchAll(/<[^>]*>/g)) assert.match(tag, /^<\/?(?:b|sub|sup|i)>$/, `${q.id}: ${tag}`);
    for (const k of ['b', 'sub', 'sup', 'i']) assert.equal(t.split(`<${k}>`).length, t.split(`</${k}>`).length, `${q.id}: <${k}>`);
    assert.doesNotMatch(t, /(?:^|[\s(])-\d/, `${q.id}: a hyphen as a minus in "${t}"`); assert.doesNotMatch(t, /\p{Extended_Pictographic}/u, q.id); assert.doesNotMatch(t, / {2}|undefined|\bTODO\b/, q.id);
  }
});

test('the length of an answer does not give it away', () => {
  for (const z of quizzes) {
    let longest = 0, n = 0;
    for (const q of z.questions) {
      if (q.kind !== 'one') continue; n++;
      const r = bare(q.options.find((o) => o.right)!.t).length, w = q.options.filter((o) => !o.right).map((o) => bare(o.t).length), mean = w.reduce((a, b) => a + b, 0) / w.length;
      if (r > Math.max(...w)) longest++;
      assert.ok(r <= Math.max(1.4 * mean, mean + 12) && r >= Math.min(0.55 * mean, mean - 12), `${q.id}: the right answer has ${r} letters, the wrong ones ${w.join(', ')}`);
    }
    assert.ok(longest <= Math.ceil(0.5 * n), `${z.phase}: the right answer is the longest in ${longest} of ${n}`);
  }
});

test('a round: eight different questions of all levels, from as many pages as there are, and "one" for at most half', () => {
  let odd = 0, all = 0;
  for (const z of quizzes) for (let n = 1; n <= LAST; n += 83) {
    const r = round(z, n), pages = new Set(z.questions.map((q) => q.page)).size; assert.equal(r.length, SIZE); assert.equal(new Set(r).size, SIZE);
    const level = [1, 2, 3].map((l) => r.filter((q) => q.level === l).length); if (level.join() !== '3,3,2') odd++; assert.ok(level[0] >= 2 && level[1] >= 2 && level[2] >= 1, `${z.phase} ${n}: levels ${level}`);
    assert.ok(r.filter((q) => q.kind === 'one').length <= SIZE / 2, `${z.phase} ${n}: too many "one"`); assert.ok(r.filter((q) => q.kind === 'guess').length <= 3, `${z.phase} ${n}: too many guesses`); const from = new Set(r.map((q) => q.page)).size; assert.ok(from >= (pages >= SIZE ? SIZE - 1 : pages - 2), `${z.phase} ${n}: ${r.map((q) => q.page)}`); assert.deepEqual(round(z, n), r, 'the same number gives the same round'); all++;
  }
  assert.ok(odd <= 0.05 * all, `${odd} of ${all} rounds do not have three, three and two`);
  const small: Quiz = { phase: 'x', questions: quizzes[0].questions.slice(0, 5) }; assert.equal(round(small, 7).length, 5); assert.deepEqual(round({ phase: 'x', questions: [] }, 7), []);
});

test('over many rounds, every question comes up, and the right answer stands in every place', () => {
  for (const z of quizzes) {
    const had = new Map<string, number>(); for (let n = 1; n <= 600; n++) for (const q of round(z, n)) had.set(q.id, (had.get(q.id) ?? 0) + 1);
    for (const q of z.questions) assert.ok((had.get(q.id) ?? 0) > 40, `${q.id}: in ${had.get(q.id) ?? 0} of 600 rounds`);
  }
  const at = new Map<string, number[]>();
  for (const { q } of all) {
    const spread = q.kind === 'one' || q.kind === 'match' ? Array(q.kind === 'one' ? q.options.length : rights(q).length).fill(0) : null;
    for (let n = 1; n <= 400; n++) { const s = shown(q, n); if (q.kind !== 'guess') assert.deepEqual([...s].sort((a, b) => a - b), s.map((_, i) => i), q.id); if (spread) spread[s.indexOf(q.kind === 'one' ? (good(q) as number) : 0)]++; if (q.kind === 'order') assert.ok(s.some((x, i) => x !== i), `${q.id}: shown in the right order`); }
    if (!spread) continue; const fixed = spread.includes(400); if (!fixed) for (const x of spread) assert.ok(x > (400 / spread.length) * 0.5, `${q.id}: ${spread}`); else { const p = String(spread.length); at.set(p, (at.get(p) ?? spread.map(() => 0)).map((x, i) => x + +(spread[i] > 0))); }
  }
  for (const [n, l] of at) if (l.reduce((a, b) => a + b, 0) >= 8) assert.ok(Math.max(...l) <= 0.6 * l.reduce((a, b) => a + b, 0), `quantities from small to large, ${n} answers: the right one stands at ${l}`);
});

test('the next round brings what the reader has not had or got wrong', () => {
  let seed = 1; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const z of quizzes) {
    const first = round(z, nextRound(z, {}, 0, undefined, r)), had = Object.fromEntries(first.map((q, i) => [q.id, { ok: i !== 2, at: 0 }])), next = round(z, nextRound(z, had, 1, undefined, r)), fresh = next.filter((q) => !had[q.id] || !had[q.id].ok).length;
    assert.ok(fresh >= 6, `${z.phase}: only ${fresh} of 8 are new or were wrong`);
    const page = z.questions[3].page; assert.ok(round(z, nextRound(z, {}, 0, page, r)).some((q) => q.page === page), `${z.phase}: a question of the page that the reader comes from`);
  }
});

test('every right answer counts, and every wrong one gets its remark', () => {
  for (const { q } of all) {
    const v = check(q, good(q)); assert.ok(v.ok, q.id); assert.match(v.say, /^Right\./); assert.equal(missing(q, good(q)), ''); assert.ok(solution(q).length > 0, q.id);
    if (q.kind === 'one') q.options.forEach((o, i) => { if (!o.right) { const w = check(q, i); assert.ok(!w.ok); assert.equal(w.remarks[0].say, o.no); } });
    if (q.kind === 'spot') q.spots.forEach((s, i) => { if (!s.right) { const w = check(q, i); assert.ok(!w.ok); assert.equal(w.remarks[0].of, s.name); } });
    if (q.kind === 'many') { const g = good(q) as number[]; assert.ok(!check(q, g.length > 1 ? g.slice(1) : [q.options.findIndex((o) => !o.right)]).ok); const w = check(q, q.options.map((_, i) => i)); assert.ok(!w.ok); assert.equal(w.remarks.length, q.options.length - g.length); assert.equal(missing(q, []), 'Choose at least one.'); }
    if (q.kind === 'order') { assert.match(check(q, (good(q) as number[]).slice().reverse()).say, /^The other way round/); const s = good(q) as number[], x = [s[1], s[0], ...s.slice(2)]; assert.equal(check(q, x).say, `Not quite. ${s.length - 2} of ${s.length} ${s.length === 3 ? 'is in its place' : 'are in their places'}.`); }
    if (q.kind === 'match') { const s = good(q) as number[]; assert.ok(!check(q, [s[1], s[0], ...s.slice(2)]).ok); assert.equal(missing(q, [-1, ...s.slice(1)]), 'One line has no letter yet.'); }
    if (q.kind === 'guess') { const [lo, hi] = band(q); assert.ok(check(q, lo).ok && check(q, hi).ok, q.id); if (q.to > hi) assert.match(check(q, q.to).say, /^Too high/); if (q.from < lo) assert.match(check(q, q.from).say, /^Too low/); assert.ok(check(q, valueAt(q, placeOf(q, q.answer))).ok, `${q.id}: the slider can reach it`); }
    else assert.notEqual(missing(q, undefined), '');
  }
});

test('a guess: the slider, the band and the words', () => {
  const g: Question = { id: 'g', page: 'pv', level: 1, kind: 'guess', ask: 'x', why: 'y', from: 1, to: 10000, log: true, unit: 'MPa', answer: 20, by: 2 };
  assert.deepEqual([valueAt(g, 0), valueAt(g, 1), valueAt(g, 0.5)], [1, 10000, 100]); assert.deepEqual(band(g), [10, 40]); assert.ok(Math.abs(placeOf(g, 100) - 0.5) < 1e-9);
  assert.equal(check(g, 5000).say, 'Too high, by a factor of about 300. The value is 20 MPa.'); assert.equal(check(g, 4).say, 'Too low, by a factor of about 5. The value is 20 MPa.'); assert.equal(check(g, 41).ok, false); assert.equal(check(g, 40).ok, true);
  const l: Question = { id: 'l', page: 'pv', level: 1, kind: 'guess', ask: 'x', why: 'y', from: -40, to: 60, unit: '°C', answer: -20, within: 5 }; assert.equal(valueAt(l, 0.2), -20); assert.equal(check(l, 10).say, 'Too high. The value is −20 °C.');
  assert.equal(withUnit(12.5, '%'), '12.5%'); assert.equal(withUnit(20, '×'), '20×'); assert.equal(withUnit(3, ''), '3');
});

test('the numbers of a list stand from small to large, other answers are shuffled', () => {
  const o = (t: string[]): Question => ({ id: 'n', page: 'pv', level: 1, kind: 'one', ask: 'x', why: 'y', options: t.map((x, i) => (i ? { t: x, no: 'n' } : { t: x, right: true as const })) });
  for (let n = 1; n < 40; n++) { assert.deepEqual(shown(o(['10 mm', '2 mm', '5.5 mm']), n), [1, 2, 0]); assert.deepEqual(shown(o(['1,200 MPa', '−5 MPa', 'about 40 MPa']), n), [1, 2, 0]); }
  assert.ok(new Set(Array.from({ length: 40 }, (_, n) => shown(o(['10 bolts of M8', '2 bolts of M20', 'one weld']), n).join())).size > 3);
});

test('the end of a round, its link and its text', () => {
  const qs = round(quizzes[0], 5), ok = qs.map((_, i) => i !== 1 && i !== 4), a = again(qs, ok); assert.ok(a.length >= 1 && a.length <= 2 && a.every((q) => !ok[qs.indexOf(q)])); assert.deepEqual(again(qs, qs.map(() => true)), []);
  assert.equal(resultText('Select', ok, 5, 'https://x.example/?n=5'), 'REF·DB quiz, Select: 6 of 8 right.\nRound 5: https://x.example/?n=5');
  assert.deepEqual(['5', '9999', '0', '10000', '1.5', 'x', '', null, undefined].map(readRound), [5, 9999, undefined, undefined, undefined, undefined, undefined, undefined, undefined]);
});

test('what is kept: a record survives the storage, and what is no record is left out', () => {
  let s = answered(answered(EMPTY, 'a', true), 'b', false); s = finished(s, 6, 8, '2026-12-25'); assert.deepEqual([s.rounds, s.best, s.last], [1, 75, { ok: 6, of: 8, d: '2026-12-25' }]); assert.equal(finished(s, 2, 8, '2026-12-26').best, 75); assert.equal(known(s, ['a', 'b', 'c']), 1);
  s = answered(s, 'b', true); assert.equal(known(s, ['a', 'b', 'c']), 2); assert.equal(known(undefined, ['a']), 0);
  const p = { select: { ...s, now: { n: 12, ids: ['a', 'b'], a: [1, [0, 2]], at: 1 } } }; assert.deepEqual(parse(JSON.stringify(p)), p);
  for (const bad of [null, '', '[]', '3', '{', '{"select":3}', '{"select":{"rounds":-1,"best":0,"q":{}}}', '{"<b>":{"rounds":1,"best":0,"q":{}}}']) assert.deepEqual(parse(bad), {}, String(bad));
  const half = parse('{"select":{"rounds":1,"best":50,"q":{"a":{"ok":"yes","at":0},"b":{"ok":true,"at":0}},"last":{"ok":1},"now":{"n":0,"ids":[],"a":[],"at":0}}}'); assert.deepEqual(half, { select: { rounds: 1, best: 50, q: { b: { ok: true, at: 0 } } } });
});
