// Points against money: the head of a group on Make says what its best row does to the money of the batch, and which row brings the most money. And the strip says when the call decides who is ahead, before the one firing that counts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEAST, aheadOf } from '../src/lib/game/ahead.ts';
import { unmoved } from '../src/lib/game/callsaid.ts';
import { callRule } from '../src/lib/game/callrule.ts';
import { CONTRACT, burnBackOf, setField, tempOf, type Order } from '../src/lib/game/contract.ts';
import { setMake } from '../src/lib/game/make.ts';
import { choicesOf, planOf, soundOf, termsOf } from '../src/lib/game/making.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { adviceFor } from '../src/lib/game/advice.ts';
import { MISSIONS, missionOf } from '../src/lib/game/missions.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { LONG_STUCK, MAY_COME_BACK, lostOf, pathOf, type Here } from '../src/lib/game/path.ts';
import { mayLose, scoreOf, sentBack, tooMany } from '../src/lib/game/score.ts';
import { linesFor } from '../src/lib/game/swap.ts';
import { FELT, batchSays, moneySays, tradeOf } from '../src/lib/game/trade.ts';
import { bidFrom, worthOf } from '../src/lib/game/worth.ts';
import { curesOf } from '../src/lib/game/begin.ts';
import { ONE_STAR } from './game-samples.ts';
import { paysOf } from '../src/lib/game/pays.ts';

const a = (batch: number, qty = 80) => ({ batch, qty }), row = (name: string, by: number, batch: number, back = false) => ({ name, by, a: a(batch), back });

test('the row with the most points says what it does to the money of the batch, and the row with the most money is named beside it where it is another one', () => {
  const t = tradeOf(a(50000), [row('bar', 4.1, -518000), row('flow', 1, 20000), row('weld', -2, 72000)]);
  assert.equal(t.best!.name, 'bar'); assert.equal(t.say, '+4.1 points, the batch then loses about £520,000'); assert.ok(t.warn); assert.equal(t.rich!.name, 'weld'); assert.equal(t.richSays, '−2.0 points, about £22,000 more for the batch');
  const same = tradeOf(a(50000), [row('a', 3, 90000), row('b', 1, 60000)]); assert.equal(same.say, '+3.0 points, about £40,000 more for the batch'); assert.equal(same.rich, null, 'one row has both: nothing to weigh'); assert.ok(!same.warn);
  assert.equal(tradeOf(a(50000), [row('a', 0.4, 50000 - FELT + 1)]).say, '+0.4 points', 'a small difference is not worth a word'); assert.equal(tradeOf(a(50000), [row('a', 0, 40000), row('b', -3, 40000)]).best, null);
  assert.equal(moneySays(a(-300000), a(-100000)), 'the batch then still loses about £100,000'); assert.equal(moneySays(a(50000), a(-LEAST * 80 + 1)), 'about £54,000 less for the batch', 'as little as that is no loss on any other line of the page'); assert.match(moneySays(a(0, 1), a(-90000, 1)), /^the motor then loses/);
  assert.deepEqual(batchSays(a(50000), a(-518000)), { say: 'The batch then loses about £520,000.', warn: true }); assert.deepEqual(batchSays(a(50000), a(20000)), { say: 'About £30,000 less for the batch.', warn: false }); assert.deepEqual(batchSays(a(50000), a(45000)), { say: '', warn: false }); assert.equal(batchSays(a(-300000), a(-100000)).warn, false, 'a smaller loss is good news');
});

test('a row whose batch would come back is named for neither: its points and its money would never be paid', () => {
  const t = tradeOf(a(50000), [row('none', 6, 300000, true), row('pt', 1, 60000)]); assert.equal(t.best!.name, 'pt'); assert.equal(t.rich, null);
});

/** The rows of a group as the page gives them. */
const rowsOf = (d: MotorDesign, o: Order, key: string) => { const t = termsOf(null, o), bb = burnBackOf(d), charge = soundOf(d, bb, t).b.charge, worth = (e: MotorDesign) => worthOf(o, bidFrom(massOf(e, charge).total, planOf(e, bb, t))), now = worth(d); return choicesOf(d, true).find((c) => c.key === key)!.options.filter((q) => !q.chosen && linesFor(q.design, o).pass).map((q) => { const p = planOf(q.design, bb, t); return { name: String(q.value), by: worth(q.design) - now, a: aheadOf(o, p), back: !!lostOf(q.design, p).back }; }); };
test('on the first contract the X-ray of the charge is the row with the most points, and to leave it out the row with the most money: a choice, and both are said', () => {
  const o = CONTRACT, wall = setField(startFor(o), 'wall', 1), plan = (d: MotorDesign) => aheadOf(o, planOf(d, burnBackOf(d), termsOf(null, o))), bare = tradeOf(plan(wall), rowsOf(wall, o, 'charge')); assert.equal(bare.best!.name, 'xray'); assert.match(bare.say, /^\+3\.\d points, about £\d\d,000 less for the batch$/); assert.ok(!bare.warn); assert.equal(bare.rich, null);
  const looked = setMake(wall, { charge: 'xray' }), t = tradeOf(plan(looked), rowsOf(looked, o, 'charge')); assert.equal(t.best, null); assert.equal(t.rich!.name, 'none'); assert.match(t.richSays, /^−3\.\d points, about £\d\d,000 more for the batch$/);
});

const at = (o: Partial<Here> = {}): Here => ({ tab: 'fire', bench: 'contract', who: 'Halden Dynamics', qty: 80, lines: 6, read: true, missed: [], stale: false, row: null, list: false, tries: 0, made: true, call: ['c-peak', 'c-time', 'c-imp'], own: true, gone: 'no', batch: null, nth: 0, won: null, lost: null, bid: { points: 44.7, rival: 45, most: 'days' }, seen: [], draft: false, asked: false, touch: false, back: false, ...o });
test('the strip says when the call decides who is ahead of the rival, and when it still holds the numbers of 20 °C', () => {
  const fits = (s: string) => assert.ok(s.length <= 105 && s.split(/\s+/).length <= 20, s), open = pathOf(at()); assert.equal(open.say, '44.7 on paper, the rival 50: your call decides who is ahead. The 20 °C numbers stand under the boxes.'); fits(open.say); assert.equal(open.step, 'call'); assert.equal(open.at[0], '#c-peak');
  for (const points of [22.7, 40, 50, 65.3]) assert.match(pathOf(at({ bid: { points, rival: 45, most: null } })).say, /^Make your call/, `${points}: the call does not decide it`); assert.match(pathOf(at({ bid: null })).say, /^Make your call/);
  const kept = pathOf(at({ call: [], at20: '−34 °C' })); assert.equal(kept.say, 'These are the 20 °C numbers; this firing is at −34 °C. The rule of thumb moves them.'); fits(kept.say); assert.equal(kept.step, 'call'); assert.ok(kept.next, 'it stands in nobody’s way');
  assert.equal(pathOf(at({ call: [], at20: '−34 °C', seen: ['at20'] })).step, 'fire'); assert.equal(pathOf(at({ call: [], at20: '' })).step, 'fire'); assert.equal(pathOf(at({ call: [] })).step, 'fire', 'a page that does not know it says nothing');
});
test('on the first contract that is so: with the 20 °C numbers typed as they stand the strip’s motor is level with the rival at best, and with the rule of thumb ahead', () => {
  const o = CONTRACT, d = setMake(setField(startFor(o), 'wall', 1), { charge: 'xray' }), T = tempOf(o, 0), bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, bb), at20 = [+f.peak.toFixed(1), +f.action.toFixed(2), +(f.impulse / 1e3).toFixed(1)], r = callRule(d, T, bb), by = [r.peak, r.time, r.impulse].map((v) => 1 + (r.times * v) / 100), call = (v: number[]) => scoreOf(o, d, { peak: v[0], time: v[1], impulse: v[2] }).total;
  assert.ok(call(at20) <= 50, String(call(at20))); assert.ok(call(at20.map((v, i) => v * by[i])) >= 54);
  assert.match(unmoved(at20.map(String), at20, T), /°C$/); assert.equal(unmoved(at20.map((v, i) => String(v * by[i])), at20, T), ''); assert.equal(unmoved(['', '1', '2'], at20, T), ''); assert.equal(unmoved(at20.map(String), at20, 21), '', 'so near to 20 °C nothing has to move');
});
test('the page gives both to these rules', () => {
  const src = (f: string) => readFileSync(new URL(`../src/game/${f}.ts`, import.meta.url), 'utf8'); assert.match(src('makepage'), /'Most points here: ', textLink\(best\.name, toBest\), `, \$\{trade!\.say\}\.`/); assert.match(src('makepage'), /'Most money here: '/); assert.match(src('looktest'), /at20: mode === 'range' && !panel\.sandbox && !panel\.call \? sameAt20\(\) : ''/);
});
test('who misses lines check after check is led to the design helper, once, and so is who reads that no row comes near', () => {
  const BOOST = { key: 'boost', label: 'Push at the start' }, stuck = (o: Partial<Here>) => pathOf(at({ tab: 'design', missed: [BOOST], nth: 2, made: false, bid: null, ...o })), led = stuck({ missedFor: LONG_STUCK, tries: 3, asked: true });
  assert.equal(led.say, 'Still not met after 5 checks. The design helper drafts a motor for this contract: see Start from.'); assert.ok(led.say.length <= 105 && led.say.split(/\s+/).length <= 20); assert.equal(led.at[0], '#b-start'); assert.ok(led.next, 'it can be passed');
  for (const o of [{ missedFor: LONG_STUCK - 1, tries: 3, asked: true }, { missedFor: LONG_STUCK, tries: 3, asked: false }, { missedFor: 9, tries: 3, asked: true, seen: ['helper'] }, { tries: 3, asked: true }]) assert.doesNotMatch(stuck(o).say, /design helper/); // first the rows, then the question, and only then the helper
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'); assert.match(src('pages/game/index.astro'), /id="b-start"/); assert.match(src('game/advise.ts'), /textLink\('design helper', \(\) => hooks\.helper!\(\)\)/); assert.match(src('game/looktest.ts'), /helper: \(\) => start_\.open\('helper'\)/);
  // the first draft of the second contract was such a place until January 2027: no row comes near the push at its start
  const m = missionOf('c-2')!, f = adviceFor(ONE_STAR, m.order, 'boost'); assert.deepEqual([f.list.length, f.near], [0, null]);
});
test('the second contract is no wall: its first link mends the strong start, one more line follows, and the batch is taken', () => {
  const m = missionOf('c-2')!, o = m.order, miss = (d: MotorDesign) => linesFor(d, o).checks.filter((c) => !c.pass).map((c) => c.key); assert.deepEqual(miss(m.draft), ['boost', 'sustain']);
  const ways = curesOf('boost', m.draft); assert.equal(ways[0].key, 'rear.slotD'); const f = adviceFor(m.draft, o, 'boost').list; assert.equal(f[0].kind, 'rear.slotD'); assert.deepEqual(miss(f[0].d), ['impulse'], 'both lines of the curve are met by the one change');
  const g = adviceFor(f[0].d, o, 'impulse').list[0].d; assert.deepEqual(miss(g), []); const s = scoreOf(o, g, null); assert.equal(s.state, 'accepted'); assert.ok(s.total >= 45 && s.total < 60, `${s.total}: bronze without a call, and silver is left to win`); assert.equal(lostOf(g, planOf(g, burnBackOf(g), termsOf(null, o))).back, null);
});
test('the first drafts of contracts 3 and 6 are taken with the luck of their own batch, and the page still warns of what they teach', () => {
  for (const [code, key] of [['c-3', 'flaw'], ['c-6', 'short']] as const) { const { order: o, draft: d } = missionOf(code)!, p = planOf(d, burnBackOf(d), termsOf(null, o)), l = lostOf(d, p), chance = sentBack(Math.min(1, p.lost / p.qty), p.qty, p.risk.lots?.all); assert.ok(linesFor(d, o).pass, code); assert.deepEqual([l.key, l.back], [key, 'may'], code); assert.ok(chance < 0.4, `${code}: ${chance}`); assert.equal(scoreOf(o, d, null).state, 'accepted', code); }
});
test('a link to a contract of the campaign starts the game: what the bench makes only later is not touched while the page reads its address', () => {
  // such a contract is there at once, so bring() runs inside makePanel, at the line that reads the address. Everything that is declared below that line may only be used once the page has begun: the first page of a link like #c=c-2 was an error and no game
  const s = readFileSync(new URL('../src/game/panel.ts', import.meta.url), 'utf8'), at_ = s.indexOf('linked(); addEventListener(\'hashchange\''), from = s.indexOf('const bring = ('), body = s.slice(from, s.indexOf('const take = (', from)); assert.ok(at_ > from && from > 0);
  const later = new Set<string>(); for (const m of s.slice(at_).matchAll(/^ {2}(?:const|let) (.*)$/gm)) for (const q of m[1].matchAll(/(?:^|, )([a-zA-Z_]\w*)(?:: [^=]+)? = /g)) later.add(q[1]);
  for (const k of ['adviser', 'came', 'joinedUp', 'offered']) assert.ok(later.has(k), k); const free = body.replace(/if \(begun\) \{[^}]*\}/, ''); for (const k of ['adviser', 'came', 'joinedUp', 'offered']) assert.doesNotMatch(free, new RegExp(`\\b${k}\\b`), k); assert.match(body, /if \(begun\) \{ adviser\.shut\(\);/);
});
test('the page warns of a batch that may come back by the chance of it, and not only where the average is over the limit', () => {
  // the draft of c-8 loses 29.9 of 600 on average, where 30 may be lost: it came back in two of six batches, and the page was silent
  const at_ = (d: MotorDesign, o: Order) => { const p = planOf(d, burnBackOf(d), termsOf(null, o)); return { p, back: lostOf(d, p).back, chance: sentBack(Math.min(1, p.lost / p.qty), p.qty, p.risk.lots?.all) }; };
  const m = missionOf('c-8')!, q = at_(m.draft, m.order); assert.ok(q.p.lost <= mayLose(q.p.qty) && !tooMany(q.p.lost, q.p.qty), `${q.p.lost}`); assert.ok(q.chance > 0.3 && q.chance < 0.5, `${q.chance}`); assert.equal(q.back, 'may');
  for (const c of MISSIONS) { const r = at_(c.chief, c.order); assert.ok(r.chance < MAY_COME_BACK / 3, `${c.order.code} ${r.chance}`); assert.equal(r.back, null, `${c.order.code}: a sound motor gets no caution`); }
});
test('the advice for points and the heads of Make say one thing: the same option, the same points and the same money', () => {
  const o = missionOf('c-6')!.order, d = missionOf('c-6')!.chief, t = termsOf(null, o), bb = burnBackOf(d), ways = paysOf(d, bb, t).filter((w) => w.to.make && !w.and), now = aheadOf(o, planOf(d, bb, t)), charge = soundOf(d, bb, t).b.charge, worth = (e: MotorDesign) => worthOf(o, bidFrom(massOf(e, charge).total, planOf(e, bb, t))); let n = 0;
  for (const m of ways) { const rows = choicesOf(d).find((c) => c.key === m.to.make)!.options.filter((q) => !q.chosen && linesFor(q.design, o).pass).map((q) => { const p = planOf(q.design, bb, t); return { name: q.name, by: worth(q.design) - worth(d), a: aheadOf(o, p), back: !!lostOf(q.design, p).back }; }), h = tradeOf(now, rows); assert.equal(h.best!.name, m.how); assert.ok(Math.abs(h.best!.by - m.gain) < 1e-6); assert.equal(moneySays(now, h.best!.a), moneySays(now, m.a!)); n++; }
  assert.ok(n > 0, 'the motor has an option on Make that brings points'); for (const w of paysOf(d, bb, t)) assert.ok(w.a && Number.isFinite(w.a.batch), `${w.word} has its money`);
  const panel = readFileSync(new URL('../src/game/panel.ts', import.meta.url), 'utf8'); assert.match(panel, /\$\{plus\(w\)\}\$\{costsOf\(w\)\}/); assert.match(readFileSync(new URL('../src/lib/game/path.ts', import.meta.url), 'utf8'), /What brings points: /, '“pays” is a word for money');
});
