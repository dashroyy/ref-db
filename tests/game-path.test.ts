// The path of a first contract: what the strip over the picture says in every state of the game, and where its pointer goes. Whatever the player does, there is one next deed, its button is on the page, and a line that is missed is never told how to be met.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TIPS } from '../src/lib/game/begin.ts';
import { CONTRACT, SANDBOX, burnBackOf, linesOf, setField, type Extra, type Order } from '../src/lib/game/contract.ts';
import { setMake } from '../src/lib/game/make.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { worthOf } from '../src/lib/game/worth.ts';
import { accepted, mayLose, sentBack } from '../src/lib/game/score.ts';
import { riskOf } from '../src/lib/game/risk.ts';
import { LANDING, MEANS, STEPS, STUCK, afterFirst, blueAlone, blueInSandbox, blueOf, cautionOf, deliverBlue, counter, followed, keyToPress, lostOf, metMoment, pathOf, ringOf, type Here, type Lost } from '../src/lib/game/path.ts';
import { choicesOf as rowsOf } from '../src/lib/game/options.ts';
import { choicesOf as groupsOf } from '../src/lib/game/making.ts';
import { fieldsOf } from '../src/lib/game/contract.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), page = src('pages/game/index.astro'), strip = src('game/path.ts'), code = ['looktest', 'panel', 'advise', 'rack', 'picker', 'callhelp', 'makepage', 'path'].map((f) => src(`game/${f}.ts`)).join('\n');
const BURST = { key: 'burst', label: 'Burst ÷ maximum expected' }, HEAT = { key: 'heat', label: 'Case behind insulation' };
const at = (o: Partial<Here> = {}): Here => ({ tab: 'design', bench: 'contract', who: 'Halden Dynamics', qty: 80, lines: 6, read: false, missed: null, stale: false, row: null, list: false, tries: 0, made: false, call: ['c-peak', 'c-time', 'c-imp'], own: true, gone: 'no', batch: null, nth: 0, won: null, lost: null, bid: null, seen: [], draft: true, asked: false, touch: false, back: false, ...o });
const lost = (key: Lost['key'], o: Partial<Lost> = {}): Lost => ({ key, wound: false, share: '3.0%', any: '29%', lot: 'a motor in a lot of 8', gone: 'about 14 of 80 motors', word: 'high', few: false, back: null, spent: false, ...o }), CAUSES: Lost['key'][] = ['flaw', 'charge', 'design', 'heat', 'short', 'undelivered'];
/** Every state that the page can report, the ones that make no sense too. */
function* all(): Generator<Here> {
  for (const tab of ['design', 'make', 'fire'] as const) for (const bench of ['contract', 'sandbox', 'lesson'] as const) for (const missed of [null, [], [BURST], [HEAT, BURST]]) for (const stale of [false, true]) for (const read of [false, true]) for (const made of [false, true]) for (const call of [['c-peak', 'c-time', 'c-imp'], ['c-imp'], [], 'locked'] as Here['call'][]) for (const gone of ['no', 'count', 'burning', 'held', 'lost'] as const) for (const batch of [null, 'firing', 'taken', 'back'] as const) for (const own of [true, false])
    for (const row of [null, { key: 'rear.share', label: 'Length of that port', told: true }]) for (const list of [false, true]) for (const tries of [0, 3]) yield at({ tab, bench, missed, stale, read, made, call, gone, batch, own, row, list, tries, draft: read && own, asked: made, touch: stale, back: tries > 0 && !made });
  for (const tab of ['design', 'make', 'fire'] as const) for (const missed of [null, [], [BURST]]) for (const stale of [false, true]) for (const call of [[], 'locked'] as Here['call'][]) for (const gone of ['no', 'burning', 'held'] as const) for (const batch of [null, 'taken'] as const) for (const nth of [0, 1, 2, 7]) for (const won of [null, 50]) for (const made of [false, true])
    for (const l of [null, lost('charge', { any: 'below 1.4%', few: true }), ...CAUSES.map((k) => lost(k)), lost('flaw', { wound: true }), ...CAUSES.flatMap((k) => (['may', 'will'] as const).flatMap((back) => [false, true].map((spent) => lost(k, { any: 'over 99%', back, spent, wound: spent }))))]) for (const points of [22.7, 65.3]) for (const seen of [[], ['bid 22.7', ...CAUSES.map((k) => `lost ${k}`)]]) yield at({ tab, missed, stale, read: true, made, call, gone, batch, nth, won, lost: l, bid: missed?.length === 0 && !stale ? { points, rival: 45, most: 'reliability' } : null, seen });
}

test('in every state there is one short sentence, and a deed that names a place, or something to wait for', () => {
  let n = 0; for (const h of all()) {
    const q = pathOf(h); n++; assert.ok(q.say.length > 10 && q.say.length <= 105 && /[.?]$/.test(q.say) && !/undefined|NaN|\bclick\b|the left|the right|!/i.test(q.say), q.say); assert.ok(q.say.split(/\s+/).length <= 20, q.say);
    assert.ok(q.at.length || h.batch === 'firing' || h.gone === 'count' || h.gone === 'burning', `${q.say} has no place`); assert.ok(!q.step || !q.done.includes(q.step), 'a step is due and done'); assert.equal(new Set(q.done).size, q.done.length);
  }
  assert.ok(n > 1e4);
});

test('the way of a first contract, one deed after the other', () => {
  const step = (o: Partial<Here>) => { const q = pathOf(at(o)); return `${q.step} ${q.at[0]}`; }, met = { read: true, missed: [] };
  assert.equal(step({}), 'order #card .lines'); assert.equal(step({ read: true }), 'check #b-check');
  assert.equal(step({ read: true, missed: [BURST, HEAT] }), "change #card [data-k='cure-burst'] button:not(.ask)"); assert.equal(step({ read: true, missed: [BURST], row: { key: 'wall', label: 'Wall' } }), 'change #f-wall');
  assert.equal(step({ read: true, missed: [BURST], stale: true }), 'check #b-check'); assert.equal(step({ read: true, missed: [BURST], tries: 3 }), "change #card [data-k='ask-burst']");
  assert.equal(step(met), 'make #b-check[data-to=make]'); assert.deepEqual(pathOf(at(met)).at.slice(1), ['[data-go=make]']); assert.equal(step({ ...met, tab: 'make', made: true, lost: lost('charge') }), "make #making .choice[data-k='charge'] fieldset"); assert.equal(step({ ...met, tab: 'make', made: true, lost: lost('charge'), seen: ['lost charge'] }), 'make #b-range'); assert.equal(step({ ...met, made: true }), 'call #b-range');
  assert.equal(step({ ...met, tab: 'fire' }), 'call #c-peak'); assert.equal(step({ ...met, tab: 'fire', call: ['c-imp'] }), 'call #c-imp'); assert.equal(step({ ...met, tab: 'fire', call: [] }), 'fire #b-fire');
  assert.equal(step({ ...met, tab: 'fire', call: 'locked', gone: 'held' }), 'deliver #verdict .main'); assert.equal(step({ ...met, tab: 'fire', batch: 'taken' }), 'null #b-next'); assert.equal(pathOf(at({ ...met, batch: 'taken' })).done.length, STEPS.length);
});

test('the range was left while the first motor burned: the strip asks for the key that is there, and not for the batch, whose key is hidden until the firing was seen', () => {
  const on = (o: Partial<Here>) => pathOf(at({ read: true, missed: [], made: true, call: 'locked', nth: 2, left: true, ...o })), fire = on({ tab: 'fire' }); assert.equal(fire.step, 'fire'); assert.deepEqual(fire.at, ['#b-fire']); assert.doesNotMatch(fire.say, /[Dd]eliver/);
  const bench = on({}); assert.equal(bench.step, 'fire'); assert.deepEqual(bench.at, pathOf(at({ read: true, missed: [], made: true, call: 'locked', nth: 2 })).at); assert.equal(on({ tab: 'fire', gone: 'burning' }).say, pathOf(at({ tab: 'fire', read: true, missed: [], call: 'locked', gone: 'burning' })).say);
});
test('with the call locked the strip sends a motor to the batch, and says so when the rival is ahead on paper', () => {
  const on = (o: Partial<Here>) => pathOf(at({ read: true, missed: [], made: true, call: 'locked', nth: 2, ...o }));
  const behind = on({ bid: { points: 23.2, rival: 45, most: 'mass' } }), ahead = on({ bid: { points: 61, rival: 45, most: 'mass' } });
  assert.equal(behind.step, 'deliver'); assert.match(behind.say, /the rival is ahead on paper\. Improve the motor, or deliver/); assert.equal(ahead.step, 'deliver'); assert.match(ahead.say, /Go to the range and deliver the batch/); assert.deepEqual(behind.at, ahead.at);
});

test('on Make the strip first shows what most motors are lost to and the rows that deal with it, then the range, and names no row to take', () => {
  const on = (o: Partial<Here>) => pathOf(at({ tab: 'make', made: true, read: true, missed: [], ...o })), groups = { flaw: 'look', charge: 'charge', undelivered: 'proof' } as Record<string, string>;
  for (const k of CAUSES) { const q = on({ lost: lost(k) }), g = groups[k]; assert.equal(q.next, 'Next'); assert.equal(q.mark, `lost ${k}`); assert.match(q.say, /^Most losses come from .*: 3\.0% of all motors\./); assert.ok(!/X-ray|borescope|ultrasonic|penetrant|cheap|better|£|take\b/i.test(q.say), q.say); assert.ok(g ? q.at[0].includes(`[data-k='${g}']`) : !q.at.some((s) => s.includes('.choice')), q.at[0]); assert.deepEqual(on({ lost: lost(k), seen: [`lost ${k}`] }).at, ['#b-range']); assert.ok(on({ lost: lost(k), seen: ['lost none'] }).next, 'another cause is told again'); }
  const few = on({ lost: lost('charge', { any: '9.8%', word: 'low', few: true }) }); assert.match(few.say, /^The chance to lose a motor in a lot of 8 is low: 9\.8%\./); assert.deepEqual(few.at, ['#b-range']); assert.ok(!few.next); assert.ok(!on({}).at.includes('#b-range'), 'not on to the range before the plan is there');
  const d = startFor(CONTRACT), of = (e: MotorDesign) => lostOf(e, planOf(e, burnBackOf(e), termsOf(null, CONTRACT))), now = of(setField(setField(d, 'wall', 0.9), 'insulation', 2.2)); assert.equal(now.key, 'charge'); assert.ok(!now.few && /^\d/.test(now.share)); assert.ok(of(setMake(setField(setField(d, 'wall', 0.9), 'insulation', 2.2), { charge: 'xray' })).few, 'with an X-ray the strip goes on');
});

test('a batch that the customer would hardly take is told before everything else, with the number of the card, and leads to what the motors are lost to', () => {
  const o = MISSIONS[0].order, d = startFor(o), of = (e: MotorDesign) => { const bb = burnBackOf(e), t = termsOf(null, o), p = planOf(e, bb, t); return { l: lostOf(e, p), p, risk: riskOf(e, bb, t) }; }, bad = of(setField(setField(setField(d, 'insulation', 1.8), 'grainLength', 710), 'throatD', 53)), good = of(d);
  assert.equal(good.l.back, null); assert.equal(bad.l.back, 'will'); assert.ok(bad.p.lost > mayLose(o.qty) && bad.risk!.text.includes(`is ${bad.l.word}: ${bad.l.any}, most likely to too little push`) && /the customer sends the batch back/.test(bad.risk!.text), 'the strip and the foot of the card speak of the same');
  const on = (l: Lost, q: Partial<Here> = {}) => pathOf(at({ read: true, missed: [], nth: 1, bid: { points: 31.1, rival: 45, most: 'mass' }, lost: l, ...q })), say = on(bad.l).say; assert.equal(say, `The batch will probably be sent back: ${bad.l.gone} lost, mostly to too little push.`); assert.match(on({ ...bad.l, back: 'may' }).say, /^The batch may be sent back: /);
  for (const back of ['may', 'will'] as const) for (const k of CAUSES) for (const spent of [false, true]) for (const made of [false, true]) for (const call of [[], 'locked'] as Here['call'][]) {
    const l = lost(k, { back, spent }), q = on(l, { made, call }), rows = ['flaw', 'charge', 'undelivered'].includes(k) && !spent; assert.match(q.say, /be sent back: about 14 of 80 motors lost/); assert.ok(!/£|thicker|longer|smaller|better/.test(q.say)); assert.equal(q.at.at(-1), rows && !made ? '[data-go=make]' : '#state'); assert.notEqual(blueOf(q), 'range');
    const m = on(l, { made: true, tab: 'make', call, seen: [`lost ${k}`] }); assert.match(m.say, /still be sent back/); assert.ok(rows ? m.at[0].includes('.choice') : m.at[0] === '[data-go=studio]', m.at[0]); assert.notEqual(blueOf(m), 'range'); assert.notEqual(blueOf(on(l, { made: true, tab: 'make', call })), 'range');
  }
  // whenever it is more likely than not that the batch comes back, more are lost on average than the customer takes. So this rule tells every such batch, and those just before it
  for (const qty of [1, 6, 8, 12, 20, 21, 30, 60]) for (let s = 0; s <= 1; s += 0.01) { const p = sentBack(s, qty); assert.ok(p >= 0 && p <= 1); if (p > 0.5) assert.ok(s * qty > mayLose(qty), `${qty} ${s}`); } let n = 0, seed = 1; const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 4e4; i++) { let k = 0; for (let j = 0; j < 8; j++) k += +(dice() < 0.18); n += +!accepted({ qty: 8 }, k); } assert.ok(Math.abs(n / 4e4 - sentBack(0.18, 8)) < 0.01);
});

test('after the first firing the strip and the blue key of the verdict say the same: deliver, or change the motor first', () => {
  for (const back of [null, 'may', 'will'] as const) for (const gone of ['held', 'lost'] as const) { const q = pathOf(at({ tab: 'fire', read: true, made: true, missed: [], call: 'locked', gone, lost: lost('charge', { back }) })), then = afterFirst({ held: gone === 'held', pass: true, back }); assert.deepEqual(q.at, ['#verdict .main', then === 'deliver' ? '#b-batch' : '[data-go=studio]'], `${gone} ${back}`); assert.equal(q.step, then); assert.ok(q.say.length <= 105 && q.say.split(' ').length <= 20, q.say); }
  assert.equal(afterFirst({ held: true, pass: false }), 'change'); assert.match(src('game/looktest.ts'), /ended \|\| afterFirst\(/);
});

test('after a while of nothing the light goes to the next step itself: the blue Next, else its place, and “Show me” only for a place out of sight', () => {
  for (const h of all()) { const q = pathOf(h); for (const sees of [true, false, null]) { const r = ringOf(q, sees); assert.equal(r === 'next', !!q.next, q.say); if (!q.next) assert.equal(r, sees === null ? null : sees && !q.sweep ? 'place' : 'show', q.say); } if (blueOf(q) !== 'none') assert.equal(ringOf(q, true), 'place', 'a blue key that is in sight has the light itself'); }
  assert.match(strip, /const which = ringOf\(now, e \? !!seen\(e\) : null\)/); assert.match(page, /#glow::before, \.ring:not\(svg \*\)::before, \.decides-row::after \{/, 'one look for the light, the row and the tour');
});

test('blue is the next step: the key at the foot that the strip leads to, and none when it leads somewhere else', () => {
  const blue = (o: Partial<Here>) => blueOf(pathOf(at({ read: true, ...o }))), met = { missed: [] }; assert.equal(blueOf(pathOf(at())), 'none', 'Next on the strip'); assert.equal(blue({}), 'check'); assert.equal(blue({ missed: [BURST], stale: true }), 'check'); assert.equal(blue({ missed: [BURST] }), 'none');
  assert.equal(blue(met), 'make'); assert.equal(blue({ ...met, made: true }), 'range'); assert.equal(blue({ ...met, call: 'locked' }), 'range'); assert.equal(blue({ ...met, tab: 'make', made: true, lost: lost('charge') }), 'none'); assert.equal(blue({ ...met, tab: 'make', made: true, lost: lost('charge'), seen: ['lost charge'] }), 'range');
  for (const h of all()) if (h.bench === 'contract' && h.tab !== 'fire' && !h.batch) { const q = pathOf(h), b = blueOf(q); if (b === 'range') assert.equal(q.at[0], '#b-range'); if (b === 'make') assert.ok(!h.made && h.tab === 'design'); if (b === 'check') assert.ok(!h.missed || h.stale); if (/ range\.$/.test(q.say) && !q.next) assert.equal(b, 'range', q.say); }
  assert.match(src('game/panel.ts'), /byId\('b-range'\)\.classList\.toggle\('main', !!now\?\.pass && \(next \?\? 'range'\) === 'range'\)/);
});

test('from the second contract on the strip says what the bid is worth against the rival, and where the points are, until it beats him', () => {
  const on = (points: number, o: Partial<Here> = {}) => pathOf(at({ nth: 1, read: true, missed: [], bid: { points, rival: 45, most: 'mass' }, ...o }));
  const low = on(22.7); assert.equal(low.say, '22.7 on paper, the rival 50; your call adds up to 10. Most is left in the weight.'); assert.equal(low.at[0], '#state .most', 'the sentence with all its rows, not one of them'); assert.equal(low.next, 'Next'); assert.equal(on(22.7, { seen: [low.mark!] }).step, 'make'); assert.equal(on(30, { seen: [low.mark!] }).step, 'change', 'a new bid is told again'); assert.equal(on(65.3).step, 'make'); assert.match(on(65.3).say, /^65\.3 on paper, the rival 50; your call adds up to 10\. Next:/); assert.ok(!/45/.test(low.say + on(65.3).say + on(22.7, { seen: [low.mark!] }).say), 'the rival stands at 50 everywhere, never at 45');
  assert.equal(pathOf(at({ read: true, missed: [], bid: { points: 22.7, rival: 45, most: 'mass' } })).say, 'Every line is met. Next: how the motors are made and inspected.', 'the first contract has enough to tell'); for (const m of MISSIONS.slice(0, 3)) assert.equal(worthOf(m.order, m.order.rival).toFixed(1), '45.0');
});

test('a contract that is delivered is over, for this very motor: every step is ticked and the pointer goes to the next one', () => {
  for (const tab of ['design', 'make', 'fire'] as const) for (const missed of [null, []]) { const q = pathOf(at({ tab, won: 50, nth: 1, call: 'locked', read: true, missed, gone: tab === 'fire' ? 'held' : 'no' })); assert.equal(q.say, 'This contract is delivered, for 50 points. The next one waits under Contracts, in the campaign.'); assert.deepEqual(q.at, ['#b-board']); assert.equal(q.done.length, STEPS.length); assert.equal(q.step, null); }
  assert.equal(pathOf(at({ won: null, nth: 1, call: 'locked', read: true, missed: [] })).step, 'deliver', 'a motor that was changed since can be delivered again'); assert.match(src('game/looktest.ts'), /idOf\(m\.d\) === idOf\(D\)/);
  assert.match(pathOf(at({ batch: 'taken', nth: 1 })).say, /The next contract waits\.$/); assert.match(pathOf(at({ batch: 'taken', nth: 2 })).say, /Guide brings this strip back\.$/);
});

test('the strip says nothing that is not so: after a reload, on Make, in a lesson, for a finger, and once the question has been asked', () => {
  const say = (o: Partial<Here>) => pathOf(at({ read: true, ...o })).say, first = (o: Partial<Here>) => pathOf(at({ read: true, ...o })).at[0];
  assert.match(say({ draft: true }), /this first draft/); assert.ok(!/draft|changed/.test(say({ draft: false }))); assert.match(say({ draft: false }), /not checked since the page was opened/);
  for (const o of [{ call: 'locked' }, { gone: 'held' }] as Partial<Here>[]) { assert.match(say({ tab: 'fire', ...o }), /not checked since the page was opened/); assert.ok(!/changed/.test(say({ tab: 'fire', ...o }))); assert.match(say({ tab: 'fire', missed: [], stale: true, ...o }), /has changed since its check/); }
  for (const missed of [[BURST], [HEAT, BURST]]) for (const row of [null, { key: 'wall', label: 'Wall' }]) for (const tries of [0, 3]) { assert.equal(first({ tab: 'make', missed, row, tries }), '[data-go=studio]'); assert.match(say({ tab: 'make', missed, row, tries }), /Design/); } assert.equal(first({ tab: 'make', read: false }), '[data-go=studio]'); assert.ok(!/These \d lines/.test(say({ tab: 'make', read: false })));
  assert.equal(first({ missed: [BURST], tries: 3 }), "#card [data-k='ask-burst']"); assert.equal(first({ missed: [BURST], tries: 3, asked: true }), "#card [data-k='cure-burst'] button:not(.ask)"); for (const h of all()) assert.ok(!/“Change”/.test(pathOf(h).say));
  for (const gone of ['no', 'count', 'burning', 'held'] as const) for (const goals of [false, true]) assert.ok(!/goal|lesson/i.test(say({ tab: 'fire', bench: 'lesson', gone, goals })), 'the goals stand on Design');
  assert.equal(say({ missed: [], list: true, touch: true }), TIPS.list.touch); assert.match(say({ missed: [], list: true }), /^Point at/);
});

test('Leave goes back to where the lesson was opened, also after a reload, and a lesson after a lesson does not forget it', () => {
  const panel = src('game/panel.ts'); assert.match(panel, /if \(!sandbox \|\| !lesson\) home = \{ contract: !sandbox, make: !!document\.body\.dataset\.make, part \}; on\.lesson/); assert.match(panel, /const leave = \(\) => \{ const \{ contract, make, part: p \} = home, was = lesson\?\.key; hooks\.tab\(make\); turn\(!contract, null\);/);
  assert.match(panel, /home: s\.home === 'contract'/); assert.match(panel, /saved\.home \? \{ home: 'contract' \} : \{\}/); for (const goals of [false, true]) { const q = pathOf(at({ bench: 'lesson', goals })); assert.match(q.say, goals ? /you come back to where you were\.$/ : /Leave brings you back\.$/); }
});

test('a press on a step goes to its tab and shows its place there', () => {
  for (const s of STEPS) assert.ok(page.includes(`data-go="${s.tab}"`) && s.at.at(-1) === `[data-go=${s.tab}]`, s.key); assert.match(strip, /if \(hooks\.go\(s\.tab\)\)/); assert.match(strip, /`\$\{no \+ 1\} of \$\{STEPS\.length\} · \$\{STEPS\[no\]\.name\}`/);
});

test('who goes another way is led back: a motor that misses a line is not sent on, wherever the player stands', () => {
  for (const h of all()) if (h.bench === 'contract' && h.own && !h.batch && !h.list && (h.missed === null || h.missed.length || h.stale) && (h.won === null || h.missed?.length || h.stale) && h.gone !== 'count' && h.gone !== 'burning') { const q = pathOf(h); assert.ok(['order', 'check', 'change'].includes(q.step!), `${q.step}: ${q.say}`); assert.ok(!q.at.some((s) => /b-fire|b-batch|b-range/.test(s)), q.say); }
  assert.equal(pathOf(at({ tab: 'fire', missed: [BURST] })).at[0], '#call-warn .missed button'); assert.equal(pathOf(at({ tab: 'fire' })).at[0], '#call-warn button');
  assert.equal(pathOf(at({ bench: 'sandbox' })).at[0], '#m-contract'); assert.equal(pathOf(at({ tab: 'fire', own: false, gone: 'held' })).at[0], '#s-own');
});

test('a step that was left out is not ticked, and one that has to be done again is not ticked either', () => {
  assert.ok(!pathOf(at({ tab: 'fire', missed: [], read: true })).done.includes('make')); assert.ok(pathOf(at({ tab: 'fire', missed: [], read: true, made: true })).done.includes('make'));
  assert.deepEqual(pathOf(at({ missed: [], stale: true, read: true })).done, ['order']); assert.ok(!pathOf(at({ missed: [BURST], read: true })).done.includes('change'));
});

test('a line that is missed gets no direction and no amount', () => {
  const o = { ...CONTRACT, tRing: 250, extra: (['length', 'ash', 'burnMin', 'burnMax', 'wear', 'skin', 'boost', 'sustain', 'tail', 'thrust'] as Extra['key'][]).map((key) => ({ key, limit: 1 })) } as Order, keys = linesOf(o, SANDBOX).map((l) => l.key); assert.deepEqual(Object.keys(MEANS).sort(), [...keys].sort());
  const TELLS = /\b(thicker|thinner|longer|shorter|wider|narrower|larger|smaller|more|less|increase|reduce|raise|lower|add)\b|\d/i;
  for (const [k, say] of Object.entries(MEANS)) { assert.ok(!TELLS.test(say), `${k}: ${say}`); assert.ok(say.length < 45); }
  for (const l of linesOf(o, SANDBOX)) for (const tries of [0, 3]) for (const row of [null, { key: 'wall', label: 'Wall', told: true }]) assert.ok(!TELLS.test(pathOf(at({ read: true, missed: [l], tries, row })).say.replace('one change', '')), l.key);
});

test('a missed line: the sentence names the deed first, and then why, in words that take one reading', () => {
  const o = { ...CONTRACT, tRing: 250, extra: (['length', 'ash', 'burnMin', 'burnMax', 'wear', 'skin', 'boost', 'sustain', 'tail', 'thrust'] as Extra['key'][]).map((key) => ({ key, limit: 1 })) } as Order, rule = src('lib/game/path.ts');
  for (const l of linesOf(o, SANDBOX)) { const q = pathOf(at({ read: true, missed: [l, BURST] })); assert.equal(q.say, `${MEANS[l.key]} Press one of the links under the red line: each changes it.`); assert.equal(q.at[0], `#card [data-k='cure-${l.key}'] button:not(.ask)`, 'and the pointer goes to those rows'); assert.equal(q.over, `#card details[data-k='${l.key}'] summary`, 'by way of the red line'); }
  assert.equal(pathOf(at({ read: true, missed: [{ key: 'new', label: 'A line of later' }, HEAT] })).say, 'It misses 2 lines. Press one of the links under the red line: each changes it.'); assert.ok(!/rows under the line move it|\. Press one\./.test(rule), 'the words that took two readings are gone');
  const say = pathOf(at({ read: true, missed: [HEAT] })).say.split('. ')[1]; assert.match(say, /^Press one of the links under the red line: /, 'which line, and what to do with the rows, before what they do');
});

test('every place of the pointer is on the page', () => {
  const seen = new Set<string>(); for (const h of all()) { const q = pathOf(h); for (const s of [...q.at, ...(q.over ? [q.over] : [])]) seen.add(s); } for (const s of STEPS) for (const q of s.at) seen.add(q);
  const both = page + code; for (const sel of seen) {
    for (const [, id] of sel.matchAll(/#((?:\\.|[\w-])+)/g)) if (!/^[fc]-(?!peak|time|imp)/.test(id)) assert.ok(both.includes(`id="${id}"`) || both.includes(`id: '${id}'`) || (both.includes(`'${id}'`) && /^(c-|call-|b-next|b-improve)/.test(id)), `${sel}: #${id}`);
    for (const [, c] of sel.replace(/'[^']*'/g, '').matchAll(/\.([a-z][\w-]*)/g)) if (c !== 'share') assert.match(both, new RegExp(`\\b${c}\\b`), `${sel}: .${c}`);
    for (const [, k] of sel.matchAll(/data-k='(cure|ask)-/g)) assert.ok(both.includes(`\`${k}-\${`), sel); for (const [, t] of sel.matchAll(/data-go=(\w+)/g)) assert.ok(page.includes(`data-go="${t}"`), sel);
  }
  assert.ok(seen.size > 25);
});

test('the strip is there until the second batch is accepted, unless it was closed, and never presses a button', () => {
  assert.equal(followed(0, null), true); assert.equal(followed(1, null), true); assert.equal(followed(2, null), false); assert.equal(followed(1, 'off'), false); assert.equal(followed(0, 'off'), false); assert.equal(followed(3, 'on'), true);
  assert.equal(followed(2, null, true), true, 'who is stuck on a later order gets it back'); assert.equal(followed(2, 'off', true), false, 'but not who has sent it away'); assert.equal(STUCK, 3); assert.match(strip, /missed >= STUCK && !kept\.show && !followed\(count, null\)/);
  const q = pathOf(at({ nth: 2, read: true, back: true, missed: [HEAT, BURST], tries: 3 })); assert.match(q.say, /this strip is back\. The × sends it away for good\.$/); assert.equal(q.next, 'Next'); assert.ok(!/is back/.test(pathOf(at({ nth: 2, read: true, back: true, missed: [HEAT, BURST], tries: 3, seen: [q.mark!] })).say), 'it says so once');
  assert.ok(!/\.click\(\)|dispatchEvent/.test(strip)); assert.match(strip, /prefers-reduced-motion/);
});

test('what steps back for a beginner is only dimmer: it can be used, and comes forward under the pointer and the keys', () => {
  const page = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'), rule = /@media \(hover: hover\) \{ html:not\(\.phone\) body\[data-path=yes\](.*)\n/.exec(page)![1];
  assert.equal(rule.match(/:not\(:hover, :focus-within\)/g)!.length, rule.match(/:is\((?:\.tools\.studio, footer|\.right-pane\.studio, #model, #stats)\):not/g)!.length); assert.ok(!/pointer-events|visibility|display|disabled/.test(rule)); assert.ok(+/opacity: ([\d.]+); \} \}/.exec(rule)![1] >= 0.5);
});
test('the height of the strip has a name of its own: --strip is the height of every heading of the page', () => {
  const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), page = read('pages/game/index.astro'); for (const m of read('game/path.ts').matchAll(/setProperty\('(--[\w-]+)'/g)) { assert.ok(!new RegExp(`${m[1]}:`).test(page), `${m[1]} is set by the page too`); assert.ok(page.includes(`var(${m[1]},`), `${m[1]} is used by nobody`); }
});

test('without the strip the same rule decides the blue key: check, repair, Make until it has been seen, and no range for a batch that would come back', () => {
  const alone = (o: Partial<Here>) => blueAlone(at({ nth: 3, ...o })), met = { read: true, missed: [] };
  assert.equal(alone({}), 'check', 'nobody presses Next on a strip that is not there'); assert.equal(alone({ read: true, missed: [BURST] }), 'none'); assert.equal(alone({ read: true, missed: [BURST], stale: true }), 'check');
  assert.equal(alone(met), 'make', 'the key becomes Go to Make'); assert.equal(alone({ ...met, made: true }), 'range'); assert.equal(alone({ ...met, bid: { points: 22.7, rival: 45, most: 'mass' } }), 'make'); assert.equal(alone({ ...met, tab: 'make', made: true, lost: lost('charge') }), 'range');
  for (const back of ['may', 'will'] as const) for (const k of CAUSES) for (const spent of [false, true]) for (const made of [false, true]) for (const tab of ['design', 'make'] as const) for (const call of [[], 'locked'] as Here['call'][]) {
    const b = alone({ ...met, made, tab, call, lost: lost(k, { back, spent, any: '97%' }) }); assert.notEqual(b, 'range', 'green does not mean ready'); if (tab === 'design') assert.equal(b, ['flaw', 'charge', 'undelivered'].includes(k) && !spent && !made ? 'make' : 'none');
  }
  for (const h of all()) if (h.bench === 'contract' && h.tab !== 'fire') { const q = pathOf(h); if (!q.next) assert.equal(blueAlone(h), blueOf(q), 'one rule, with or without the strip'); }
  assert.match(strip, /followed\(count, kept\.show, h\.back\) \? blueOf\(pathOf\(h\)\) : blueAlone\(h\)/); assert.match(src('game/panel.ts'), /if \(way\) press\('Go to Make', 'make'/);
});

test('where “Every line is met” stands, a batch that would hardly be taken gets a caution: the number, what the motors are lost to, and rows that are on the page', () => {
  const o = MISSIONS[0].order, d = startFor(o), bad = setField(setField(setField(d, 'insulation', 1.8), 'grainLength', 710), 'throatD', 53), of = (e: MotorDesign) => { const p = planOf(e, burnBackOf(e), termsOf(null, o)); return cautionOf(lostOf(e, p), e); };
  assert.equal(of(d), null, 'green stays green'); assert.equal(cautionOf(null, d), null); assert.equal(cautionOf(lost('charge'), d), null); const c = of(bad)!; assert.equal(c.head, 'Every line is met, but the batch will probably be sent back.'); assert.match(c.say, /^The chance to lose a motor in a lot of 12 is (high|very high): \d+%, mostly to too little push\.$/); assert.equal(c.lead, 'What moves it'); assert.deepEqual(c.rows.map((r) => r.word), ['Charge length', 'Port shape', 'Propellant']);
  const groups = groupsOf(d).map((g) => g.key as string), TELLS = /\b(thicker|thinner|longer|shorter|wider|narrower|larger|smaller|more|less|increase|reduce|raise|lower|add)\b|£/i;
  for (const back of ['may', 'will'] as const) for (const k of CAUSES) for (const spent of [false, true]) for (const wound of [false, true]) {
    const q = cautionOf(lost(k, { back, spent, wound, any: '97%', word: 'very high' }), d)!, onMake = ['flaw', 'charge', 'undelivered'].includes(k) && !spent; assert.match(q.head, back === 'will' ? /will probably be sent back\.$/ : /may be sent back\.$/); assert.match(q.say, /^The chance to lose a motor in a lot of 8 is very high: 97%, mostly to [a-z ]+\.$/); assert.ok(!TELLS.test(`${q.head} ${q.say} ${q.lead} ${q.rows.map((r) => r.word).join(' ')}`), q.say); assert.ok(q.rows.length >= 1 && q.rows.length <= 3);
    assert.equal(!!q.rows[0].to.make, onMake, 'the rows of Make while they have something to offer, then the rows of the motor'); assert.equal(q.lead, !onMake ? 'What moves it' : k === 'undelivered' ? 'What sets the test' : 'What looks for it');
    for (const r of q.rows) { const to = r.to; assert.ok(r.word, k); assert.ok(to.make ? groups.includes(to.make) : to.size ? fieldsOf(d, false).some((f) => f.key === to.size) : rowsOf(to.part!, d).some((x) => x.key === to.choice), `${k}: ${r.word} leads nowhere`); }
  }
  const panel = src('game/panel.ts'); assert.match(panel, /now\.pass \? \[\.\.\.metBox\(backNow\(\) \?\? justCaution\(\), hooks\.lead\)/, 'it stands where the green words stood, and so does the caution of a line that is met only just'); assert.match(panel, /backNow\(\) \? \[\] : mostBox\(bid!\)/, 'and no word about points beside it'); assert.match(panel, /if \(\(s\.value \|\| backNow\(\)\) && checked\?\.d === design\) card\(\)/);
  assert.match(src('game/usualcard.ts'), /className: 'caution sent', 'data-k': 'sent'/); assert.match(page, /#state \.sent b \{ color: var\(--warn\)/); assert.match(src('lib/game/path.ts'), /back: k \? backFor\(p\) : null/, 'the rule of the strip'); assert.match(src('lib/game/path.ts'), /const much = tooMany\(p\.lost, p\.qty\)/, 'whatever was named before is named still');
});

test('a check counts once, also when a lesson has hidden it for a while: three checks are three', () => {
  const c = counter(), check = (...keys: string[]) => ({ id: {}, missed: keys.map((key) => ({ key })) }), a = check('boost', 'sustain'), b = check('burst', 'heat');
  assert.ok(c.see('c-2', a)); assert.ok(!c.see('c-2', a)); assert.ok(!c.see('c-2', null), 'the lesson has no check'); assert.ok(!c.see('c-2', a), 'and back at the order it is the same one'); assert.equal(c.missed, 1); assert.equal(c.tries, 1); assert.equal(c.line, 'boost');
  assert.ok(c.see('c-2', b)); c.see('c-2', null); c.see('c-2', b); assert.equal(c.missed, 2); assert.ok(c.missed < STUCK, 'the second check is not the third'); assert.ok(c.see('c-2', check('burst'))); assert.equal(c.missed, STUCK); assert.equal(c.tries, 2);
  c.see('c-2', check()); assert.equal(c.missed, 0); assert.equal(c.tries, 0); c.see('c-2', check('heat')); c.see('c-3', null); assert.equal(c.missed, 0, 'another order begins again'); assert.match(strip, /if \(checks\.see\(hooks\.code\(\), f\)\) \{/);
});

test('in the sandbox the blue key is the one that the line above the keys talks about', () => {
  // not checked yet, or changed since the check: “Check it.” So the check is blue, whatever the motor was made for
  for (const pass of [false, true]) for (const forOrder of [false, true]) assert.equal(blueInSandbox({ checked: false, pass, forOrder }), 'check');
  // checked, with a limit missed: the red lines lead, and no key is blue
  for (const forOrder of [false, true]) assert.equal(blueInSandbox({ checked: true, pass: false, forOrder }), 'none');
  // checked and sound: a draft made for the contract on the bench goes there, any other motor to the range
  assert.equal(blueInSandbox({ checked: true, pass: true, forOrder: true }), 'send'); assert.equal(blueInSandbox({ checked: true, pass: true, forOrder: false }), 'range');
  // the page asks the rule, puts the blue on the two keys at the foot or on “Send to contract”, and leaves the key of a lesson alone
  const page = readFileSync(new URL('../src/game/panel.ts', import.meta.url), 'utf8'); assert.match(page, /blueInSandbox\(\{ checked: !!now, pass: !!now\?\.pass, forOrder: draftFor\(q_, order\.code\) \}\)/); assert.match(page, /className: blue === 'send' \? 'main' : ''/); assert.match(page, /if \(!inLesson\) act\.classList\.toggle\('main', blue === 'check'\); byId\('b-range'\)\.classList\.toggle\('main', blue === 'range'\);/);
});

test('Ctrl + Enter presses the blue key of the bench, and never fires', () => {
  const k = (key: string, blue = false, off = false) => ({ key, blue, off, check: key === 'check' });
  assert.equal(keyToPress([k('check', true), k('range')]), 'check', 'not checked yet'); assert.equal(keyToPress([k('check', true, false), k('range', true)]), 'check', 'the first blue one in the order of the page');
  assert.equal(keyToPress([k('check', false, true), k('range', true)]), 'range', 'every line met: on to the range'); assert.equal(keyToPress([k('send', true), k('check', false, true), k('range')]), 'send', 'a draft for the contract');
  assert.equal(keyToPress([k('check'), k('range')]), 'check', 'lines missed and the motor changed: no key is blue, and it checks'); assert.equal(keyToPress([k('check', false, true), k('range')]), null, 'lines missed and nothing changed: it does nothing, and does not go to the range by itself');
  assert.equal(keyToPress([k('check', true, true), k('range')]), null, 'a key that is off is not pressed'); assert.equal(keyToPress([]), null);
  // the page: only on Design and Make, not in a window, and a number that is being typed counts first. The list of keys in Settings names it
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'), html = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8');
  assert.match(page, /e\.key !== 'Enter' \|\| !\(e\.ctrlKey \|\| e\.metaKey\) \|\| e\.altKey \|\| e\.shiftKey \|\| e\.repeat \|\| mode === 'range' \|\| at\.closest\('dialog,#guide,#settings'\)/); assert.match(page, /if \(at\.matches\('input, select'\)\) at\.blur\(\);/); assert.match(html, /<dt>Ctrl \+ Enter<\/dt><dd>The blue key in Design and Make: check, go on<\/dd>/);
});

test('a draft that the helper made for the contract on the bench goes straight to it', async () => {
  const { draftFor } = await import('../src/lib/game/helper.ts'), rest = { code: 'c-2', tCase: 180, area: 2, extra: [] };
  assert.equal(draftFor({ rest }, 'c-2'), true); assert.equal(draftFor({ rest }, 'c-3'), false, 'made for another contract: through the sandbox'); assert.equal(draftFor({}, 'c-2'), false, 'free numbers, or the limits left out'); assert.equal(draftFor(null, 'c-2'), false);
  // the page: each such draft has the key, the contract's own fitting is used, the check follows at once, and Undo brings back what was there
  const helper = readFileSync(new URL('../src/game/helper.ts', import.meta.url), 'utf8'), page = readFileSync(new URL('../src/game/panel.ts', import.meta.url), 'utf8');
  assert.match(helper, /direct = !!hooks\.use && draftFor\(q, code\)/); assert.match(helper, /`Use for contract \$\{code\}`/); assert.match(helper, /'Open in the sandbox'/);
  assert.match(page, /toOrder\(d: MotorDesign, head: string\) \{ const \{ design: fit, kept \} = toContract\(d, order\); lay\(false, fit, head, 'Undo brings back the contract design you had\.', kept\); turn\(false\); toCard\(\); const key = byId\('b-check'\); if \(key\.getAttribute\('aria-disabled'\) !== 'true'\) \{ stay = true; key\.click\(\); \} \}/);
});

test('“Deliver the batch” is not blue while a motor burns', () => {
  assert.equal(deliverBlue({ burning: true, verdict: false }), false, 'blue says next, and next is to watch the firing'); assert.equal(deliverBlue({ burning: false, verdict: true }), false, 'the verdict has the blue key in it'); assert.equal(deliverBlue({ burning: false, verdict: false }), true); assert.equal(deliverBlue({ burning: true, verdict: true }), false);
  // the page asks when the count or the burn begins or ends and when a verdict opens or closes; the key itself stays, and can be pressed
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'); assert.match(page, /const blueBatch = \(\) => \$\('b-batch'\)\.classList\.toggle\('main', deliverBlue\(\{ burning: document\.body\.dataset\.hot === 'yes', verdict: !\$\('verdict'\)\.hidden \}\)\);/); assert.match(page, /if \(hotWas !== hot\) \{ hotWas = hot; blueBatch\(\); \}/); assert.match(page, /all\.hidden = ours \|\| rack\.on;/, 'whether the key is there does not depend on the burn');
});

test('the first “Every line is met” of a contract is a moment of its own', () => {
  const had = new Set<string>(); assert.equal(metMoment({ pass: false, code: 'c-1', had }), 'fail'); assert.equal(metMoment({ pass: true, code: 'c-1', had }), 'met-first'); had.add('c-1');
  assert.equal(metMoment({ pass: true, code: 'c-1', had }), 'pass', 'the second time it is a check that passes'); assert.equal(metMoment({ pass: true, code: 'c-2', had }), 'met-first', 'each contract has its own'); assert.equal(metMoment({ pass: false, code: 'c-2', had }), 'fail');
  assert.ok(LANDING.stay >= 1000 && LANDING.stay <= 2500, 'long enough to see, short enough not to wait'); assert.ok(12 * LANDING.step < LANDING.stay, 'the ticks of twelve lines are through before the lines fold');
  // the page: the name of the sound is asked for, the lines stay open while it lands, nothing moves when less movement is asked for, and the long paragraph on the risk waits behind “More”
  const page = readFileSync(new URL('../src/game/panel.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8');
  assert.match(page, /const moment = metMoment\(\{ pass: checked\.r\.pass, code: order\.code, had: metOnce \}\); if \(moment === 'met-first'\) \{ metOnce\.add\(order\.code\); land\(\); \} card\(\); hooks\.facts\(\); cue\(moment\);/); assert.match(page, /const land = \(\) => \{ if \(calmNow\(\)\) return; landing = design;/); assert.match(page, /all = flag\('met', shown\) \|\| landing === design/);
  assert.match(css, /#state:has\(\.fold\[aria-expanded='false'\]\) > \.risk \{ display: none; \}/); assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ #card\.landing \.lines details\.ok, #card\.landing \.lines details\.ok \.ck \{ animation: none; \} \}/);
});

test('a note on where a design came from goes with the next check by hand, or when the player leaves Design', () => {
  const page = readFileSync(new URL('../src/game/panel.ts', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8');
  assert.match(page, /let stay = false; const arrived = \(\) => \{ if \(note && !note\.go\) note = null; \};/, 'a note with something to do in it stays'); assert.match(page, /if \(stay\) stay = false; else arrived\(\); const t = picker\.dropped\(\); checked = \{ d: design,/, 'the check that follows “Use for contract” by itself keeps the note that says so');
  assert.match(page, /away\(\) \{ if \(note && !note\.go\) \{ arrived\(\); card\(\); \} \}/); assert.match(main, /if \(tab !== 'studio'\) panel\.away\(\);/);
  // two more that are looks: the mark of the open tab in a window on a phone is on its lower edge, and the dimensions step back under a tip
  assert.match(css, /\.phone \.win-x \.seg button\[aria-pressed='true'\] \{ box-shadow: inset 0 -2px var\(--acc\); \}/); assert.match(css, /body:has\(#once:not\(\[hidden\]\)\) #dims \{ opacity: 0\.25; \}/);
});
test('the first contract: what a motor costs against what it pays, and where the points are still open, are said on Make before the range', () => {
  const met = { read: true, missed: [], tab: 'make', made: true, lost: lost('charge'), bid: { points: 44.7, rival: 45, most: 'days' }, price: { cost: 17773, pays: 18160 } } as Partial<Here>, on = (o: Partial<Here> = {}) => pathOf(at({ ...met, ...o }));
  assert.match(on().say, /^Most losses come from a fault in the charge/); const pay = on({ seen: ['lost charge'] });
  assert.equal(pay.say, 'One motor costs £17,770 to make and pays £18,160: £390 are left, less the work done twice.'); assert.equal(pay.next, 'Next'); assert.equal(pay.mark, 'pays'); assert.equal(blueOf(pay), 'none'); assert.match(on({ seen: ['lost charge'], price: { cost: 18400, pays: 18160 } }).say, /: this plan loses money on every motor\.$/); assert.equal(on({ seen: ['lost charge'], price: { cost: 20900, pays: 18580, loss: 'This batch would lose about £240,000.' } }).say, 'One motor costs £20,900 to make and pays £18,580: this batch would lose about £240,000.', 'with the plan of the batch: its sum (ahead.ts)');
  const last = on({ seen: ['lost charge', 'pays'] }); assert.equal(last.say, 'Most points are still open in the delivery: each row shows its days. Then go to the range.'); assert.equal(blueOf(last), 'range');
  for (const [most, word] of [['mass', 'weight'], ['cost', 'cost'], ['reliability', 'failures']] as const) { const q = on({ seen: ['lost charge', 'pays'], bid: { points: 40, rival: 45, most } }); assert.match(q.say, new RegExp(`^Most points are still open in the ${word}`)); assert.equal(blueOf(q), 'range'); assert.ok(q.say.length <= 105 && q.say.split(/\s+/).length <= 20); }
  // it names no row and no direction, and it is for the first contract only; without the strip the key is blue all the same
  const TELLS = /\b(thicker|thinner|longer|shorter|wider|narrower|larger|smaller|more|increase|reduce|raise|lower|add)\b/i; assert.ok(!TELLS.test(`${pay.say} ${last.say}`)); assert.ok(pay.say.length <= 105 && pay.say.split(/\s+/).length <= 20);
  // once the inspection is taken few motors are lost, and most points are open in another line: that one is named, as the report will name it
  const few = lost('charge', { any: '9.3%', word: 'low', few: true }); assert.equal(on({ lost: few, seen: ['lost charge', 'pays'] }).say, 'Most points are still open in the delivery: each row shows its days. Then go to the range.'); assert.equal(blueOf(on({ lost: few, seen: ['lost charge', 'pays'] })), 'range'); assert.equal(on({ lost: few }).mark, 'pays', 'and what a motor costs is said once, also where few are lost from the start');
  assert.equal(on({ lost: few, seen: ['pays'], bid: { points: 40, rival: 45, most: 'reliability' } }).say, 'The chance to lose a motor in a lot of 8 is low: 9.3%. Take it to the range.'); assert.equal(on({ lost: few, nth: 1 }).say, 'The chance to lose a motor in a lot of 8 is low: 9.3%. Take it to the range.');
  const plain = 'Price, days and motors lost stand in every row. When you have chosen, go to the range.'; assert.equal(on({ seen: ['lost charge'], nth: 1 }).say, plain); assert.equal(on({ seen: ['lost charge'], price: undefined, bid: null }).say, plain); assert.equal(blueAlone(at(met)), 'range');
});
test('an order of the campaign names its one decision before Make, while the rival is ahead', async () => {
  const { DECISIONS, DECIDED_WORDS, ON_MAKE } = await import('../src/lib/game/decided.ts'), { MISSIONS } = await import('../src/lib/game/missions.ts'), { readFileSync } = await import('node:fs'), campaign = readFileSync(new URL('../src/lib/game/campaign.ts', import.meta.url), 'utf8');
  // every phase has its decision, by the words of the report, and its word with a meaning
  for (const m of MISSIONS) { const d = DECISIONS[m.phase]; assert.ok(d, m.name); assert.ok(campaign.includes(`what: '${d.what}'`), d.what); assert.ok(DECIDED_WORDS[m.phase]); assert.equal(!!d.make, Object.hasOwn(ON_MAKE, m.phase), `${m.name}: on Make as the page of Make says`); assert.ok(!(d.make && d.choice)); }
  assert.deepEqual(MISSIONS.map((m) => DECISIONS[m.phase].choice ?? (DECISIONS[m.phase].make ? 'make' : '-')), ['caseMat', 'port', 'make', 'joint', '-', '-', 'make', 'make', '-']);
  const met = { read: true, missed: [], nth: 1, draft: true, bid: { points: 24.5, rival: 45, most: 'mass' } } as Partial<Here>, row = { what: 'the material of the case', choice: 'caseMat', at: ['#c-caseMat'] }, on = (o: Partial<Here> = {}) => pathOf(at({ ...met, ...o }));
  const q = on({ decision: row }); assert.equal(q.say, '24.5 on paper, the rival 50. This contract turns on one choice: the material of the case.'); assert.equal(q.step, 'change'); assert.deepEqual(q.at, ['#c-caseMat']); assert.equal(blueOf(q), 'none', 'Go to Make stays plain'); assert.ok(!q.next);
  // once the row has been opened the strip goes on as before, and so it does when the offer is level with the rival or better
  assert.match(on({ decision: row, seen: ['decision'] }).say, /^24\.5 on paper, the rival 50; your call adds up to 10\. Most is left in the weight\.$/); assert.match(on({ decision: row, bid: { points: 45, rival: 45, most: null } }).say, /^45\.0 on paper, the rival 50; your call adds up to 10\. Next/); assert.match(on({ bid: { points: 24.5, rival: 45, most: 'mass' } }).say, /^24\.5 on paper, the rival 50/);
  // a decision that is made on Make leads there, and one of the whole motor is read and passed
  const mk = on({ decision: { what: 'the flaw that nobody saw', make: true } }); assert.equal(mk.say, '24.5 on paper, the rival 50. This contract turns on the flaw that nobody saw: that is on Make.'); assert.equal(blueOf(mk), 'make'); assert.match(on({ decision: { what: 'the flaw that nobody saw', make: true }, made: true }).say, /^24\.5 on paper/);
  const all = on({ decision: { what: 'the coldest and the hottest day' } }); assert.equal(all.say, '24.5 on paper, the rival 50. This contract turns on the coldest and the hottest day.'); assert.equal(all.next, 'Next'); assert.equal(all.mark, 'decision');
  for (const m of MISSIONS) { const d = DECISIONS[m.phase], say = on({ decision: { what: d.what, ...(d.choice ? { at: [`#c-${d.choice}`] } : {}), ...(d.make ? { make: true } : {}) }, bid: { points: 4.5, rival: 45, most: 'mass' } }).say; assert.ok(say.length <= 105 && say.split(/\s+/).length <= 20, say); }
  // the first contract of all has no decision to name, and a missed line or a batch that comes back goes first
  assert.match(on({ decision: row, nth: 0 }).say, /^Every line is met\./); assert.match(on({ decision: row, missed: [BURST] }).say, /too weak/); assert.match(on({ decision: row, lost: lost('charge', { back: 'will', any: '97%' }) }).say, /sent back/); assert.equal(blueAlone(at({ ...met, decision: row })), 'make', 'without the strip only the card names the decision, and the key leads on as before');
});
test('blue never leads into a batch that is sent back: a line that is met only just is the next step, with its row and its target', async () => {
  const { justSays } = await import('../src/lib/game/path.ts'), heat = { key: 'heat', label: 'Case temperature', has: '2 °C', rows: [{ word: 'Insulation', size: 'insulation', to: '1.9 mm' }, { word: 'at the ends', size: 'endInsulation', to: '6.3 mm' }] };
  const met = { read: true, missed: [], nth: 1, qty: 12, bid: { points: 49.2, rival: 45, most: null }, just: heat } as Partial<Here>, on = (o: Partial<Here> = {}) => pathOf(at({ ...met, ...o })), q = on();
  assert.equal(q.say, 'Case temperature: 2 °C spare is too little for 12 motors. Insulation: try 1.9 mm, at the ends 6.3 mm.'); assert.equal(q.step, 'change'); assert.deepEqual(q.at.slice(0, 2), ['#f-insulation', '#f-endInsulation']); assert.ok(q.row, 'the row is marked'); assert.equal(blueOf(q), 'none', 'Go to Make is plain');
  // without it the same motor goes on to Make, in blue
  assert.equal(blueOf(on({ just: null })), 'make'); assert.equal(blueAlone(at({ ...met })), 'none', 'and without the strip no key is blue either: the amber foot leads');
  // before the fit is known the rows are named; a line whose spare has no number (the burst) says so; on Make the way is back to Design; a call that stands does not send it to the range
  assert.equal(on({ just: { ...heat, rows: [{ word: 'Insulation', size: 'insulation' }] } }).say, 'Case temperature: 2 °C spare is too little for 12 motors. What moves it: Insulation.'); assert.equal(on({ just: { key: 'burst', label: 'Strength against bursting', has: '', rows: [{ word: 'Wall', size: 'wall' }] } }).say, 'Strength against bursting is met only just for 12 motors. What moves it: Wall.');
  const mk = on({ tab: 'make', made: true }); assert.equal(mk.say, '“Case temperature” is met only just. That is put right on Design, before the making.'); assert.deepEqual(mk.at, ['[data-go=studio]']); const locked = on({ call: 'locked', made: true }); assert.equal(locked.step, 'change'); assert.ok(!/Deliver|deliver/.test(locked.say));
  // a batch that would come back anyway has its own caution first, a red line goes first, and the decision of a campaign order is named before it
  assert.match(on({ lost: lost('heat', { back: 'will', any: '97%' }) }).say, /sent back/); assert.match(on({ missed: [BURST] }).say, /too weak/); assert.match(on({ bid: { points: 24.5, rival: 45, most: 'mass' }, decision: { what: 'the material of the case', choice: 'caseMat', at: ['#c-caseMat'] } }).say, /turns on one choice/);
  assert.equal(justSays({ ...heat, has: 'under 1 °C' }, 12), 'Case temperature: too little spare for 12 motors. Insulation: try 1.9 mm, at the ends 6.3 mm.', 'where there is no room the spare in numbers goes, not the second target: one size alone does not do it');
  // every sentence keeps to the strip's length, also with long names and large batches; the second target goes first where there is no room
  for (const qty of [1, 12, 120, 1200]) for (const j of [heat, { key: 'impulse', label: 'Total push', has: '0.7 kN·s', rows: [{ word: 'Charge length', size: 'grainLength', to: '760 mm' }] }, { key: 'heat', label: 'Surface temperature of the case', has: '11 °C', rows: [{ word: 'Insulation', size: 'insulation', to: '12.5 mm' }, { word: 'at the ends', size: 'endInsulation', to: '16.3 mm' }] }]) { const say = justSays(j, qty); assert.ok(say.length <= 105 && say.split(/\s+/).length <= 20, say); assert.ok(say.includes(`${qty.toLocaleString('en-GB')} motors`)); }
});
test('after a batch was sent back the strip is at Change, and never leads the same motor to the range', () => {
  const back = pathOf(at({ tab: 'fire', read: true, missed: [], batch: 'back', call: 'locked' })); assert.equal(back.step, 'change', 'the heading and the words agree'); assert.match(back.say, /^Sent back: .* improve the motor\.$/);
  const sent = { at: ['#f-insulation', "#card [data-k='tip']", '#card'] }, met = { read: true, missed: [], nth: 1, call: 'locked', made: true, bid: { points: 49.2, rival: 45, most: null }, sent } as Partial<Here>, q = pathOf(at(met));
  assert.equal(q.step, 'change'); assert.equal(q.say, 'This motor was sent back as it stands. Change it first: the note on the card says what.'); assert.deepEqual(q.at, sent.at); assert.equal(blueOf(q), 'none'); assert.ok(q.row);
  const range = pathOf(at({ ...met, tab: 'fire' })); assert.equal(range.step, 'change'); assert.deepEqual(range.at, ['[data-go=studio]']); assert.ok(!/Deliver the batch|your call stands/i.test(q.say + range.say));
  // once the motor is changed it is another motor: the page drops `sent`, and the strip goes on as ever
  assert.equal(pathOf(at({ ...met, sent: null })).step, 'deliver'); assert.equal(pathOf(at({ ...met, sent: null, stale: true })).step, 'check');
});
test('Make on the first contract pulls one way: what the strip speaks of is shown and marked, and nothing offers to undo an earlier step', () => {
  const met = { read: true, missed: [], tab: 'make', made: true, price: { cost: 17773, pays: 18160 }, seen: ['lost charge', 'pays'] } as Partial<Here>, on = (o: Partial<Here> = {}) => pathOf(at({ ...met, ...o })), few = lost('charge', { any: '9.3%', word: 'low', few: true });
  // “each row shows its days”: the days of the chosen route are shown on the way to the blue key, and marked; for the motors lost it is the group that looks for the cause
  const days = on({ lost: few, bid: { points: 44.4, rival: 45, most: 'days' } }); assert.match(days.say, /each row shows its days/); assert.equal(days.over, "#making .choice[data-k='route'] .opt.on .by"); assert.ok(days.shows); assert.equal(blueOf(days), 'range', 'the key that the words lead to stays blue');
  assert.equal(on({ lost: few, bid: { points: 44, rival: 45, most: 'cost' } }).over, "#making .choice[data-k='route'] .opt.on .by"); assert.equal(on({ lost: lost('charge'), bid: { points: 40, rival: 45, most: 'reliability' } }).over, "#making .choice[data-k='charge'] .opt.on .by"); assert.equal(on({ lost: lost('flaw'), bid: { points: 40, rival: 45, most: 'reliability' }, seen: ['lost flaw', 'pays'] }).over, "#making .choice[data-k='look'] .opt.on .by");
  const mass = on({ lost: few, bid: { points: 44, rival: 45, most: 'mass' } }); assert.match(mass.say, /which is set on Design/); assert.ok(!mass.over && !mass.shows);
  // the wall: on the first contract the key of Make offers no thinner wall, which the steps had just made thicker
  const make = readFileSync(new URL('../src/game/makepage.ts', import.meta.url), 'utf8'); assert.match(make, /const kept = !!fit && fit\.to < fit\.from && t\.order\?\.code === FIRST_CODE && !farTooThick\(fit\.factor, t\.factor\);/, 'only a case that holds more than twice what is asked for is offered a thinner one'); assert.match(make, /farTooThick = \(factor: number, asked: number\) => factor > 2 \* asked;/); assert.match(make, /off\(wallBox\.querySelector\('button'\)!, !fit \|\| fit\.to === fit\.from \|\| kept\);/); assert.match(readFileSync(new URL('../src/game/path.ts', import.meta.url), 'utf8'), /now\.shows && now\.over \? findOf\(\[now\.over\]\)/);
});
