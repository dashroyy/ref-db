import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { weekOf } from '../src/lib/game/company.ts';
import { COUNTED, daysOf, endOf, judge, motorFor, placed, slotFor, slotsOf, sumOf, type Row } from '../src/lib/game/league.ts';
import { GENERATOR } from '../src/lib/game/orders.ts';
import { choose, setField } from '../src/lib/game/contract.ts';
import { drawOrder } from '../src/lib/game/desk.ts';
import { scoreOf } from '../src/lib/game/score.ts';

const at = (s: string) => Date.parse(s), row = (tag: string, days: (number | null)[], when = 1): Row => ({ tag, name: tag, mark: {}, days: [...days, ...Array(7 - days.length).fill(null)], at: when });

test('a week runs from Monday to Sunday, UTC, also over New Year', () => {
  assert.deepEqual(daysOf('2026-12-28'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(weekOf('2027-01-03'), '2026-12-28'); assert.equal(weekOf('2027-01-04'), '2027-01-04'); assert.equal(endOf('2026-12-28'), at('2027-01-04'));
});
test('a contract opens on its day and closes with the week', () => {
  const now = at('2026-12-23T10:00Z'), s = slotsOf('2026-12-21', now); assert.deepEqual(s.map((q) => q.open), [true, true, true, false, false, false, false]); assert.equal(new Set(s.map((q) => q.code)).size, 7);
  assert.equal(slotFor(s[0].code, now)?.date, '2026-12-21'); assert.equal(slotFor(s[3].code, now), null, 'tomorrow'); assert.equal(slotFor(s[0].code, at('2026-12-28T00:00Z')), null, 'the week is over'); for (const bad of ['', '9-zz', null, 5, '1-abc']) assert.equal(slotFor(bad, now), null);
});
test('the best five of seven count, and equal points share a place', () => {
  assert.equal(COUNTED, 5); assert.equal(sumOf([10, 20, 30, 40, 50, 60, null]), 200); assert.equal(sumOf([0.1, 0.2, null, null, null, null, null]), 0.3); assert.equal(sumOf([]), 0);
  assert.deepEqual(placed([row('a', [50]), row('b', [70], 9), row('c', [70], 3), row('d', [null])]).map((r) => [r.tag, r.place, r.points]), [['c', 1, 70], ['b', 1, 70], ['a', 3, 50]]);
});

const here = existsSync(new URL('../service/node_modules/obscenity', import.meta.url)); // the packages of the service are its own; the site is tested without them
test('the service: honest points, one row for each company, and what it refuses', { skip: !here && 'the packages of service/ are not installed' }, async () => {
  const { League } = await import('../service/src/table.ts'), names = await import('../service/src/names.ts'), db = new DatabaseSync(':memory:'), sql = (q: string, ...v: (string | number | null)[]) => (/^\s*SELECT/.test(q) ? db.prepare(q).all(...v) : (db.prepare(q).run(...v), [])) as Record<string, unknown>[], L = new League(sql);
  const now = at('2026-12-24T12:00Z'), [mon, , , thu, fri] = slotsOf('2026-12-21', now), o = drawOrder(thu.level, thu.seed).o, good = o.rival.design, me = 'a'.repeat(32), you = 'b'.repeat(32), q = { token: me, name: 'Tin Shed Rockets', mark: { text: 'TS' }, v: GENERATOR, code: thu.code, design: good };
  const no = async (change: object, status: number, when = now) => assert.rejects(L.result({ ...q, ...change }, when), (e: { status: number }) => (assert.equal(e.status, status, `${JSON.stringify(change).slice(0, 80)}: ${e}`), true));
  await no({ v: GENERATOR - 1 }, 409); await no({ token: 'x' }, 400); await no({ code: fri.code }, 400); await no({ code: '1-zzzz' }, 400); await no({}, 400, at('2026-12-28T00:00:01Z')); await no({ design: null }, 400); await no({ name: ' . ' }, 422); await no({ name: 'Sh1t Rockets' }, 422);
  // a copy with a letter of another alphabet, a sign that is no letter in the mark, and a proof test that the page does not offer
  await no({ name: 'Tin Shed R\u043eckets' }, 422); for (const text of ['\u5350', '++']) assert.ok(names.badMark(text)); for (const name of ['KKK Motors', 'Fuc k Works', 'Kurwa Ltd']) assert.ok(names.rude(name), name); for (const name of ['Wankel Motors', 'Cockpit Works', 'Smith & Sons', 'Push It Ltd', 'Heilbronn Motoren']) assert.ok(!names.rude(name) && !names.mixed(name), name);
  await no({ design: { ...good, make: { ...good.make!, proof: 1 } } }, 400);
  for (const d of [setField(good, 'caseOd', good.caseOd + 10, true), setField(good, 'r7', 25, true), { ...good, burn: { r7: 20, n: 0.2 } }]) await no({ design: d }, 400); // another diameter, another propellant
  assert.equal(L.table(now).count, 0, 'nothing of all that is on the table');
  // the points are those of the game, without the call; whatever else is sent does not count
  const honest = judge(o, good), told = await L.result({ ...q, points: 100, total: 500 }, now); assert.equal(told.points, honest); assert.ok(honest > 0 && honest <= 100); assert.ok(Math.abs(scoreOf(o, good, null).total - 0.9 * honest) <= 0.6); assert.deepEqual([told.place, told.count, told.total], [1, 1, honest]);
  // a motor that misses a line brings nothing and takes nothing away
  const bad = setField(good, 'wall', good.wall / 2), worse = await L.result({ ...q, design: bad }, now + 1); assert.equal(worse.points, 0); assert.equal(worse.total, honest); assert.equal(worse.best, honest);
  // the same motor again is not worked out again
  const n = L.judged.get([...L.judged.keys()][0])!.length; await L.result(q, now + 2); assert.equal(L.judged.get([...L.judged.keys()][0])!.length, n);
  // another company: the same name in other letters is taken, and the days add up
  await no({ token: you, name: 'TIN-SHED  röckets' }, 409); const o2 = drawOrder(mon.level, mon.seed).o, two = await L.result({ ...q, token: you, name: 'Vale & Sons', code: mon.code, design: o2.rival.design }, now + 3); assert.equal(two.count, 2); const three = await L.result({ ...q, token: you, name: 'Vale & Sons' }, now + 4); assert.equal(three.place, 1); assert.equal(three.total, sumOf([judge(o2, o2.rival.design), honest]));
  const t = L.table(now); assert.deepEqual(t.rows.map((r) => r.name), ['Vale & Sons', 'Tin Shed Rockets']); assert.ok(!JSON.stringify(t).includes(me) && !('key' in t.rows[0])); assert.equal(t.last, null);
  // a new name keeps the points; a hidden company is gone from the table and comes back
  await L.company({ ...q, name: 'Tin Shed Motors' }, now); assert.equal(L.table(now).rows[1].name, 'Tin Shed Motors'); L.hide(t.rows[1].tag, true); assert.equal(L.table(now).count, 1); L.hide(t.rows[1].tag, false); assert.equal(L.table(now).count, 2);
  // the store is asked for the companies only after something has changed
  const asked: string[] = [], M = new League((s, ...v) => (asked.push(s), sql(s, ...v))); assert.equal(M.table(now).count, 2); const reads = asked.length; M.table(now); assert.equal(asked.length, reads); await M.company({ ...q, name: 'Tin Shed Motors' }, now); const idle = asked.length; M.table(now); assert.equal(asked.length, idle, 'the same name again changes nothing'); await M.company({ ...q, name: 'Tin Shed Works' }, now); assert.ok(M.table(now).rows.some((r) => r.name === 'Tin Shed Works')); await L.company({ ...q, name: 'Tin Shed Motors' }, now); L.held.clear();
  // a new version of the service does not take the contracts that an earlier one drew: their numbers can be others
  sql('UPDATE drawn SET text = ? WHERE code = ?', '{"old":true}', thu.code); const N = new League(sql, 'next'); assert.ok(N.blank && !L.blank); assert.deepEqual(N.order(thu), JSON.parse(JSON.stringify(o))); assert.ok(!N.blank); assert.equal((await N.result({ ...q, name: 'Tin Shed Motors' }, now)).total, honest); N.daily(now); assert.equal(sql("SELECT * FROM drawn WHERE build = ''").length, 0); assert.ok(L.blank);
  // on Monday the table is empty, and shows who won
  const next = L.table(at('2026-12-28T00:00:01Z')); assert.equal(next.count, 0); assert.deepEqual(next.last?.rows.map((r) => [r.place, r.name]), [[1, 'Vale & Sons'], [2, 'Tin Shed Motors']]);
  await L.leave({ token: me }); assert.equal(L.table(now).count, 1); assert.equal(sql('SELECT * FROM company').length, 1); L.daily(at('2027-03-01T00:00Z')); assert.equal(sql('SELECT * FROM result').length + sql('SELECT * FROM company').length, 0, 'old weeks and their companies are deleted');
});
