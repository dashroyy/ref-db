// Each open contract is kept as it was drawn, so that the next version of the generator can let the player finish it under its old lines.
// The next version is played here: a copy of the game's code with GENERATOR one higher, in which the same codes give other contracts.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newCareer, readCareer, record, resultOf, sentOf, type Career } from '../src/lib/game/career.ts';
import { companyIn, fileOf, readFile } from '../src/lib/game/companyfile.ts';
import { payOf } from '../src/lib/game/company.ts';
import { CONTRACT, type Order } from '../src/lib/game/contract.ts';
import { joined, lockCall, readDesk, stowed, turnTo, type Desk } from '../src/lib/game/desk.ts';
import { DRAWN_KEY, MOST_DRAWN, earlier, keepDrawn, onDesks, openCodes, readDrawn, readOrder } from '../src/lib/game/drawn.ts';
import type { Letter } from '../src/lib/game/duel.ts';
import { MISSIONS, SPECIALS, missionOf } from '../src/lib/game/missions.ts';
import { GENERATOR, makeOrder, startFor, versionNow } from '../src/lib/game/orders.ts';

const drawn = ([1, 2, 3, 4] as const).map((l) => makeOrder(l, 900 + l)), hand = [CONTRACT, ...MISSIONS.map((m) => m.order), ...SPECIALS.map((s) => s.order)], all = [...drawn, ...hand], by = new Map(all.map((o) => [o.code, o])), J = JSON.stringify, none = newCareer();
const keep = (codes: string[], text: string | null = null, c: Career = none, more = (_: Order) => 0) => keepDrawn(text, codes, c, (q) => by.get(q), more);
const score = (o: Order, total = 92) => ({ state: 'accepted', medal: 'gold', total, bid: o.rival }) as never;

// ---- the next version: the same code, one version on, and every draw starts from another number. Its hand-written contracts are changed too: the third one pays by another rival ----
const home = mkdtempSync(join(tmpdir(), 'next-version-')); after(() => rmSync(home, { recursive: true, force: true }));
cpSync(new URL('../src/lib', import.meta.url), join(home, 'lib'), { recursive: true }); cpSync(new URL('../src/data', import.meta.url), join(home, 'data'), { recursive: true }); writeFileSync(join(home, 'package.json'), '{"type":"module"}');
const at = (f: string) => join(home, 'lib/game', f), change = (f: string, from: string | RegExp, to: string) => { const s = readFileSync(at(f), 'utf8'); assert.ok(typeof from === 'string' ? s.includes(from) : from.test(s), `${f}: ${from}`); writeFileSync(at(f), s.replace(from, to)); };
change('orders.ts', `export const GENERATOR = ${GENERATOR};`, `export const GENERATOR = ${GENERATOR + 1};`); change('orders.ts', 'r = stream(seed, level, 2, go)', 'r = stream(seed, level, 77, go)'); change('company.ts', 'o.was?.pay ?? Math.round(', 'o.was?.pay ?? 1000 + Math.round(');
const use = async (f: string) => import(at(f)), N = { orders: await use('orders.ts'), drawn: await use('drawn.ts'), career: await use('career.ts'), company: await use('company.ts'), desk: await use('desk.ts'), terms: await use('terms.ts'), duel: await use('duel.ts') };

test('an order comes back from the store as it was drawn, to the last digit, and is small', () => {
  const { text, missing } = keep(all.map((o) => o.code)); assert.deepEqual(missing, []); const q = JSON.parse(text);
  for (const o of all) { const d = readDrawn(q[o.code], o.code); assert.ok(d, o.code); assert.deepEqual(d.o, o, o.code); assert.equal(d.v, GENERATOR); assert.equal(d.pay, payOf(o)); assert.ok(J(q[o.code]).length < 2000, `${o.code}: ${J(q[o.code]).length}`); }
});
test('today nothing is read from it: what this version drew, a later one drew, or a broken store holds', () => {
  const { text } = keep(all.map((o) => o.code)), q = JSON.parse(text); assert.deepEqual(earlier(text, none), []); for (const o of Object.values(q) as { v: number }[]) o.v = GENERATOR + 1; assert.deepEqual(earlier(J(q), none), []);
  for (const t of [null, '', '{', '[]', '7', 'null', '{"2-00p2":7}', '{"__proto__":{"v":1}}']) { assert.deepEqual(earlier(t, none), []); assert.equal(Object.keys(JSON.parse(keep([drawn[0].code], t).text)).length, 1); }
  for (const o of all) { assert.equal(versionNow(o.code), GENERATOR); assert.ok(!('was' in o)); }
});
test('an order that somebody has changed by hand, or that a page does not know, is none', () => {
  const o = drawn[1], bad = (f: (q: any) => void) => { const q = JSON.parse(J(o)); f(q); return readOrder(q, o.code); }; assert.ok(bad(() => {}));
  for (const f of [(q: any) => { q.od = null; }, (q: any) => { q.qty = '10'; }, (q: any) => { q.customer = 'nobody'; }, (q: any) => { q.customer = 'toString'; }, (q: any) => { q.extra = [{ key: 'new', limit: 1 }]; }, (q: any) => { delete q.rival; }, (q: any) => { q.rival.design = 5; }, (q: any) => { q.rival.cost = -1; }, (q: any) => { q.text = [{}]; }, (q: any) => { q.title = 'x'.repeat(5000); }, (q: any) => { q.code = '2-1'; }, (q: any) => { q.level = 3; }, (q: any) => { q.why = { wins: 7 }; }, (q: any) => { q.weights.mass = NaN; }]) assert.equal(bad(f), null, String(f));
});
test('open is what was begun and not delivered: bench, offers, campaign, specials, the contract of the day, and a duel that waits', () => {
  const [a, b, c, d] = drawn, desk = { code: a.code, jobs: [b, c, d, MISSIONS[2].order, SPECIALS[0].order].map((o) => ({ code: o.code, d: o.rival.design })) }, duel = (code: string, o = {}) => ({ code, v: GENERATOR, open: false, role: 'a' as const, ...o });
  const done = record(record(none, resultOf(b, score(b), Date.now(), '2027-01-02')!), resultOf(MISSIONS[2].order, score(MISSIONS[2].order))!), back = record(done, sentOf(c, { total: 0 } as never));
  assert.deepEqual(openCodes(desk, [], none, versionNow), [a, b, c, d, MISSIONS[2].order, SPECIALS[0].order].map((o) => o.code)); assert.deepEqual(openCodes(desk, [], back, versionNow), [a, c, d, SPECIALS[0].order].map((o) => o.code), 'one that was sent back is still open');
  assert.deepEqual(openCodes({ code: a.code, jobs: [] }, [duel('3-1'), duel('3-2', { gone: true }), duel('3-3', { open: true }), duel('3-4', { role: 'r' }), duel('3-5', { v: GENERATOR - 1 }), duel('c-4', { v: 4 }), duel(b.code)], done, versionNow), [a.code, '3-1', 'c-4', b.code], 'a duel waits for its contract also after it was delivered');
  const many = { code: a.code, jobs: Array.from({ length: 99 }, (_, i) => ({ code: `1-${(i + 1).toString(36)}`, d: b.rival.design })) }; assert.equal(openCodes(many, [], none, versionNow).length, MOST_DRAWN);
  const gone = keep([a.code], keep([a.code, b.code]).text); assert.deepEqual(Object.keys(JSON.parse(gone.text)), [a.code], 'what is delivered goes'); assert.deepEqual(keep(['1-zz', a.code]).missing, ['1-zz'], 'and what this page has not drawn is asked for');
});
test('two tabs: none loses a contract of the other, and a tab of the older version takes nothing from the newer one', () => {
  const [a, b] = drawn, one: Desk = { code: a.code, jobs: [], calls: {} }, state = { contract: b.rival.design, code: b.code, jobs: [], calls: {} }, both = joined(one, state).desk, had = keep([b.code]).text;
  const r = keepDrawn(had, openCodes(both, [], none, versionNow), none, (q) => (q === a.code ? a : undefined), () => 0); assert.deepEqual(Object.keys(JSON.parse(r.text)).sort(), [a.code, b.code].sort()); assert.deepEqual(r.missing, []);
  const stale = { code: a.code, jobs: [] }, seen = J(stowed({ code: 'c-3', jobs: [{ code: b.code, d: b.rival.design }], calls: {} }, missionOf('c-3')!.order.rival.design)); assert.deepEqual(openCodes(onDesks(stale, seen), [], none, versionNow), [a.code, 'c-3', b.code], 'a tab that has not read the store since keeps what another one took'); for (const t of [null, '{', '7']) assert.equal(openCodes(onDesks(stale, t), [], none, versionNow)[0], a.code);
  const later = JSON.parse(had); later[b.code] = { ...later[b.code], v: GENERATOR + 1, more: 5, something: 'new' }; assert.deepEqual(JSON.parse(keep([b.code], J(later)).text), later);
});
test('the copy of a company carries the open contracts', () => {
  const text = keep([drawn[0].code]).text, r = readFile(fileOf({ [DRAWN_KEY]: text, 'refdb-motor-size': '90' }, new Date(0))); assert.ok('file' in r); assert.deepEqual(companyIn(r.file.entries), { [DRAWN_KEY]: text });
});

test('the next version lets the player finish a contract of this one under its old lines, rival and pay', () => {
  const o = drawn[1], m = missionOf('c-3')!.order, other = drawn[2], d = startFor(o), first = { call: { peak: 9, time: 4, impulse: 80 }, was: { peak: 9, time: 4, impulse: 80 }, points: 7 }; let desk = lockCall(turnTo({ code: m.code, jobs: [{ code: other.code, d: other.rival.design }], calls: {} }, o.code, m.rival.design).desk, o.code, first);
  const c = record(none, resultOf(other, score(other))!), store = J({ v: GENERATOR, contract: d, ...desk }), text = keep(openCodes(desk, [], c, versionNow), null, c, (q) => (q === o ? 4200 : 0)).text, now = N.orders.makeOrder(2, o.seed);
  assert.equal(N.orders.GENERATOR, GENERATOR + 1); assert.notDeepEqual(now.rival, o.rival, 'the next version draws another contract under this code'); assert.notEqual(N.company.payOf(o), payOf(o), 'and it pays otherwise');
  const held = N.drawn.earlier(text, readCareer(J(c))) as Order[]; N.orders.holdAs(held); assert.deepEqual(held.map((q) => q.code), [o.code, m.code], 'the delivered one is not among them');
  const old = held[0], { was, ...bare } = old; assert.deepEqual(bare, o, 'line by line, and the rival'); assert.deepEqual(was, { v: GENERATOR, pay: payOf(o), more: 4200 }); assert.equal(N.company.payOf(old), payOf(o)); assert.equal(N.terms.termOf({}, c, old), 4200); assert.equal(Object.keys(N.terms.agree({}, c, old)).length, 0);
  desk = N.desk.readDesk(JSON.parse(store)); assert.equal(desk.code, o.code); assert.equal(N.desk.callOf(desk, o.code)?.points, 7, 'the call that was locked still counts'); assert.equal(N.desk.callOf(desk, '2-zz'), null);
  // the tab of the next version goes on: the old contract stays the old one, and a new one is written as its own
  const fresh = N.orders.makeOrder(1, 77), next = N.drawn.keepDrawn(text, [o.code, m.code, fresh.code], c, (q: string) => (q === fresh.code ? fresh : held.find((h) => h.code === q)), () => 0).text, q = JSON.parse(next); assert.equal(q[o.code].v, GENERATOR); assert.equal(q[fresh.code].v, GENERATOR + 1); assert.deepEqual((N.drawn.earlier(next, c) as Order[])[0], old);
  // delivered: it stands in the books as a contract of the version that drew it, it is paid as agreed, and then the code is free for the new one
  const bill = { rows: [{ key: 'case', once: 0, each: 1000 }], rework: 0, each: 1000 }; assert.equal(N.company.moneyOf(old, bill, 0, score(old), 0, old.was!.more).pays, payOf(o));
  const r = N.career.resultOf(old, score(old)); assert.equal(r.v, GENERATOR); assert.ok(N.career.holds(r)); const then = N.career.record(c, r);
  assert.deepEqual(N.drawn.openCodes(desk, [], then, N.orders.versionNow), [m.code, other.code], 'the one that was delivered before is a new contract under its code now, with the old design on it'); assert.deepEqual((N.drawn.earlier(next, then) as Order[]).map((h) => h.code), [m.code]); N.orders.holdAs(N.drawn.earlier(next, then)); assert.equal(N.orders.versionNow(o.code), GENERATOR + 1); assert.ok(!N.career.holds(r), 'the medal stays, as one of an earlier version');
  assert.equal(N.drawn.openCodes(desk, [], then, N.orders.versionNow)[0], o.code, 'taken again, it is the new contract'); assert.equal(JSON.parse(N.drawn.keepDrawn(next, [o.code], then, () => now, () => 0).text)[o.code].v, GENERATOR + 1);
});
test('a duel over a contract of this version can be opened in the next one', () => {
  const o = drawn[0], l = { code: o.code, v: GENERATOR } as Letter; N.orders.holdAs([]); assert.equal(N.duel.stands(l), false); N.orders.holdAs(N.drawn.earlier(keep([o.code]).text, none)); assert.equal(N.duel.stands(l), true); assert.equal(N.duel.stands({ ...l, v: GENERATOR - 1 }), false);
});
test('the next version reads a store without them: an old save, or a browser that kept nothing. The design stays, and the contract is the new one', () => {
  const o = drawn[1], d = startFor(o), s = { v: GENERATOR, contract: d, code: o.code, jobs: [], calls: {} }; N.orders.holdAs(N.drawn.earlier(null, none)); assert.equal(N.orders.versionNow(o.code), GENERATOR + 1); assert.equal(N.desk.readDesk(s).code, o.code); assert.ok(N.desk.isOld(s), 'and the page says so'); assert.equal(readDesk(s).code, o.code);
  const now = N.orders.makeOrder(2, o.seed), r = N.drawn.keepDrawn(null, [o.code], none, () => now, () => 0); assert.equal(JSON.parse(r.text)[o.code].v, GENERATOR + 1);
  const cut = JSON.parse(keep([o.code]).text); cut[o.code].o.rival = {}; assert.deepEqual(N.drawn.earlier(J(cut), none), []); assert.equal(JSON.parse(N.drawn.keepDrawn(J(cut), [o.code], none, () => now, () => 0).text)[o.code].v, GENERATOR + 1, 'a broken one makes way');
});
