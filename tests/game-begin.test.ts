// The first ten minutes: the tour, the list behind Guide, the hints, what to change for a missed line, and the score as a table. The words are held to what the game does and to what stands on the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CALL_SAYS, HOWTO, TIPS, curesOf, forTouch, scoreRows, tourOf } from '../src/lib/game/begin.ts';
import { CONTRACT, SANDBOX, bidOf, caseLimit, linesOf, review, setBolts, setField, setPort, type Extra, type Order } from '../src/lib/game/contract.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { moversOf } from '../src/lib/game/places.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { lengthOf, choiceOf, choicesOf, nameOf, readSize, sizesOf, writeSize } from '../src/lib/game/options.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { compare, weighed } from '../src/lib/game/score.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), page = src('pages/game/index.astro'), look = src('game/looktest.ts'), panel = src('game/panel.ts'), guide = src('game/guide.ts');
const onPage = (sel: string) => { for (const [, kind, name] of sel.matchAll(/([.#])([\w-]+)/g)) assert.ok(kind === '#' ? page.includes(`id="${name}"`) : new RegExp(`class="[^"]*\\b${name}\\b|className: '[^']*\\b${name}\\b`).test(page + panel), `${sel}: ${kind}${name}`); };

test('the tour has three cards, in both modes, each of a few words beside something that is on the page, and the motor shows the first two', () => {
  for (const sandbox of [false, true]) {
    const all = tourOf(sandbox), words = all.map((c) => c.text.split(/\s+/).length); assert.ok(all.length === 3 && Math.max(...words) <= 17, `${all.length} cards, ${words} words`); assert.deepEqual(all.map((c) => c.live), ['apart', 'burn', undefined]);
    for (const c of all) { onPage(c.at); if (c.to) onPage(c.to); assert.ok(c.text.length < 210 && /[.]$/.test(c.text) && !/half a minute|small arrow|undefined/.test(c.text), c.text); assert.ok(!/\bclick\b|the left|the right/i.test(forTouch(c.text, true)), 'a finger does not click, and a phone has one column'); }
  }
  assert.ok(HOWTO.find((q) => q.way === 'tour')!.how.startsWith('Three')); assert.match(look, /w\.apart\).*w\.cut\).*setBurn\(w\.web\)/); // and afterwards the picture is as it was assert.match(panel, /h\('i', \{ 'aria-hidden': 'true' \}, '…'\)/);
});

test('Skip is on every card but the last, which ends the tour itself, and no window opens after it', () => {
  assert.match(guide, /\.\.\.\(last \? \[\] : \[h\('button', \{ type: 'button', className: 'quiet', textContent: 'Skip', onclick: close \}\)\]\)/);
  const made = /const guide = makeGuide\((.*?)\), at = /s.exec(look)![1]; assert.ok(!/open\(/.test(made), made); assert.match(made, /tips\.begin\(\)/);
});

test('every line of Guide says how, once, and the page knows the way', () => {
  assert.equal(new Set(HOWTO.map((q) => q.way)).size, HOWTO.length); const ways = /const ways: Record<Way, \(\) => void> = \{(.*?)\n  \}, howto/s.exec(look)![1];
  for (const q of HOWTO) assert.ok(!/click|key \/|the left|the right/i.test(forTouch(q.how, true)), `${q.want} on a phone`);
  for (const q of HOWTO) { assert.ok(q.want.length < 45 && q.how.length < 150 && q.how.endsWith('.'), q.want); assert.match(ways, new RegExp(`\\b${q.way}: \\(\\) =>`)); }
});

test('each hint has its place on the page, is short, and is told from somewhere', () => {
  for (const [k, t] of Object.entries(TIPS)) { onPage(t.at); assert.ok(t.text.length < 190 && t.text.endsWith('.'), k); assert.ok(!/mouse|click/i.test(t.touch ?? t.text), `${k} for a finger`); assert.match(look + panel, new RegExp(`tell\\??\\.?\\('${k}'\\)`)); }
});

const EVERY: Extra['key'][] = ['length', 'ash', 'burnMin', 'burnMax', 'wear', 'skin', 'boost', 'sustain', 'tail', 'thrust'];
test('every line of an order names a row to change, and the row is there for this motor', () => {
  const o = { ...CONTRACT, extra: EVERY.map((key) => ({ key, limit: 1 })) } as Order;
  for (const d of [startFor(CONTRACT), SANDBOX, ...MISSIONS.map((m) => m.draft)]) for (const l of linesOf(o, d)) for (const weak of ['case', 'dome', 'closure'] as const) {
    const all = curesOf(l.key, d, weak); assert.ok(all.length >= 1 && all.length <= (d.rear && (l.key === 'boost' || l.key === 'sustain') ? 7 : 3) /* a port at the nozzle end has sizes of its own, and tests/game-movers.test.ts wants them all named */, `${l.key}: ${all.length}`);
    for (const c of all) { if (c.choice) assert.ok(choicesOf(c.part, d).some((q) => q.key === c.key) && c.now === nameOf(choiceOf(c.key), d), c.key); else assert.ok(sizesOf(c.part, d, false).some((f) => f.key === c.key && !f.shut) && (c.key === 'rear.share' ? c.now === lengthOf(d, c.key) : c.now.startsWith(String(readSize(d, c.key)))) /* a share of the charge is said in mm */, c.key); }
  }
  assert.deepEqual(curesOf('nonsense', SANDBOX), []);
});

test('the rows named for the first draft repair it: one of them alone brings each missed line right', () => {
  const d = startFor(CONTRACT), r = review(d, undefined, CONTRACT), miss = r.checks.filter((c) => !c.pass).map((c) => c.key); assert.deepEqual(miss, ['burst', 'heat']);
  for (const key of miss) {
    const cured = curesOf(key, d, r.hot.weakest).filter((c) => !c.choice).some((c) => { const f = sizesOf(c.part, d, false).find((q) => q.key === c.key)!, now = readSize(d, c.key); return [1, 2, 4, 8, 16, 32].flatMap((n) => [now + n * f.step, now - n * f.step]).some((v) => { let e = writeSize(d, c.key, v, false); if (c.key === 'insulation') e = setField(e, 'endInsulation', d.endInsulation! + e.insulation - d.insulation, true); return review(e, undefined, CONTRACT).checks.find((q) => q.key === key)!.pass; }); });
    assert.ok(cured, key);
  }
  const bolted = setBolts(choiceOf('joint').set(d, 'flange'), { n: 4, size: 5 }), weak = review(bolted, undefined, CONTRACT).hot.weakest; assert.equal(weak, 'closure'); assert.equal(curesOf('burst', bolted, weak)[0].key, 'joint'); // a thicker wall would not help there
});

test('the table of the score adds up to the points of the panel, and shows the weights of the order', () => {
  for (const o of [CONTRACT, ...MISSIONS.map((m) => m.order)]) {
    const bid = bidOf(startFor(o), o), t = scoreRows(o, bid, null), full = scoreRows(o, bid, 100), rival = scoreRows(o, o.rival, null);
    assert.equal(t.total, Math.round(0.9 * weighed(compare(o, bid)))); assert.equal(full.total, Math.round(0.9 * weighed(compare(o, bid)) + 10)); assert.equal(rival.bid, 50); assert.equal(t.share, 90);
    assert.deepEqual(t.rows.map((r) => r.counts), [o.weights.mass, o.weights.cost, o.weights.days, o.weights.reliability]); assert.equal(t.rows.reduce((s, r) => s + r.counts, 0), 100);
    for (const r of t.rows) assert.ok(r.say.length < 170 && /brings 100 points\.$/.test(r.say) && !/NaN|undefined|lost lost/.test(`${r.say}${r.yours}${r.rivals}`), r.say);
  }
  assert.match(CALL_SAYS, /8% off brings nothing/); assert.match(scoreRows(CONTRACT, CONTRACT.rival, null).rows[3].say, /^Of 68 motors like the rival’s one would fail/);
});

test('the offer to scale a motor takes the place of a line, so that no row under it moves', () => {
  assert.match(panel, /h\('p', \{ className: 'does', id: `d-\$\{key\}`[^\n]*key === 'caseOd' \? grown\(\) : \[FIRST\[key\]\]/); assert.ok(!/\.\.\.grown\(\), \.\.\./.test(panel), 'the offer is a row of its own again');
});

test('a case that is hot where the flame comes early leads to the insulation there', () => {
  // its thickness is a size of its own: more insulation everywhere else leaves that place as hot as it was
  const slots = choiceOf('zones').set(choiceOf('rear').set(setPort(SANDBOX, 'circular'), 'slots'), 'two'), d = setField(setField(setField(slots, 'insulation', 3, true), 'hotInsulation', 5, true), 'endInsulation', 14, true), hot = (e: MotorDesign) => review(e, undefined, CONTRACT).checks.find((c) => c.key === 'heat')!.is;
  const was = hot(d), all = curesOf('heat', d).filter((c) => !c.choice); assert.ok(was > caseLimit(d)); assert.ok(all.some((c) => c.key === 'hotInsulation')); assert.ok(was - hot(setField(d, 'insulation', 4, true)) < 5, 'the usual thickness hardly counts there'); assert.ok(was - hot(setField(d, 'hotInsulation', 7, true)) > 30);
  assert.equal(moversOf('heat', d)[0].to.size, 'hotInsulation'); assert.ok(!moversOf('heat', d, true).some((m) => m.to.size === 'hotInsulation')); assert.ok(!curesOf('heat', SANDBOX).some((c) => c.key === 'hotInsulation'));
});
