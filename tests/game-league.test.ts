import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { weekOf } from '../src/lib/game/company.ts';
import { COUNTED, LATER, NEVER, daysOf, endOf, judge, motorFor, placed, slotFor, slotsOf, sumOf, type Row } from '../src/lib/game/league.ts';
import { GENERATOR } from '../src/lib/game/orders.ts';
import { choose, setField, readDesign } from '../src/lib/game/contract.ts';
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
  // the status says what becomes of a motor. The first pages of the table keep one only for 429 and from 500 on, so "later" has to be one of these
  assert.equal(NEVER, 400); assert.ok(LATER >= 500); await no({ v: GENERATOR - 1 }, NEVER); await no({ v: 'x' }, NEVER); await no({ v: { valueOf: 1, toString: 1 } }, NEVER); await no({ v: GENERATOR + 1 }, LATER); await no({ code: fri.code }, LATER); await no({ code: slotsOf('2026-12-28', now)[0].code }, LATER); await no({ code: slotsOf('2026-12-14', now)[6].code }, NEVER); await no({ code: '1-zzzz' }, NEVER); await no({}, NEVER, at('2026-12-28T00:00:01Z')); await no({ token: 'x' }, NEVER); await no({ design: null }, NEVER); await no({ name: ' . ' }, 422); await no({ name: 'Sh1t Rockets' }, 422);
  // a copy with a letter of another alphabet, a sign that is no letter in the mark, and a proof test that the page does not offer
  await no({ name: 'Tin Shed R\u043eckets' }, 422); for (const text of ['\u5350', '++']) assert.ok(names.badMark(text)); for (const name of ['KKK Motors', 'Fuc k Works', 'Kurwa Ltd']) assert.ok(names.rude(name), name); for (const name of ['Wankel Motors', 'Cockpit Works', 'Smith & Sons', 'Push It Ltd', 'Heilbronn Motoren']) assert.ok(!names.rude(name) && !names.mixed(name), name);
  await no({ design: { ...good, make: { ...good.make!, proof: 1 } } }, NEVER);
  for (const k of ['caseMat', 'insul', 'insert', 'propellant']) await no({ design: { ...good, [k]: 'new' } }, LATER); await no({ design: { ...good, port: { kind: 'new' } } }, NEVER); // a material that only a newer page has: the motor waits, and the table does not count another one in its place
  for (const d of [setField(good, 'caseOd', good.caseOd + 10, true), setField(good, 'r7', 25, true), { ...good, burn: { r7: 20, n: 0.2 } }]) await no({ design: d }, NEVER); // another diameter, another propellant
  assert.equal(L.table(now).count, 0, 'nothing of all that is on the table');
  // the points are those of the game, without the call; whatever else is sent does not count
  const honest = judge(o, good), told = await L.result({ ...q, points: 100, total: 500 }, now); assert.equal(told.points, honest); assert.ok(honest > 0 && honest <= 100); assert.ok(Math.abs(scoreOf(o, good, null).total - 0.9 * honest) <= 0.6); assert.deepEqual([told.place, told.count, told.total], [1, 1, honest]);
  // a motor that misses a line brings nothing and takes nothing away
  const bad = setField(good, 'wall', good.wall / 2), worse = await L.result({ ...q, design: bad }, now + 1); assert.equal(worse.points, 0); assert.equal(worse.total, honest); assert.equal(worse.best, honest);
  // the same motor again is not worked out again
  const n = L.judged.get([...L.judged.keys()][0])!.length; await L.result(q, now + 2); assert.equal(L.judged.get([...L.judged.keys()][0])!.length, n);
  // the motor behind the points is kept, without the player's own words, and the one that brought nothing is not
  const kept = () => sql('SELECT week, day, design FROM motor ORDER BY day').map((m) => ({ ...m, design: JSON.parse(String(m.design)) })), { name: _own, ...plain } = readDesign(good)!; assert.deepEqual(kept(), [{ week: '2026-12-21', day: 3, design: JSON.parse(JSON.stringify(plain)) }]);
  // another company: the same name in other letters is taken, and the days add up
  await no({ token: you, name: 'TIN-SHED  röckets' }, 409); const o2 = drawOrder(mon.level, mon.seed).o, two = await L.result({ ...q, token: you, name: 'Vale & Sons', code: mon.code, design: o2.rival.design }, now + 3); assert.equal(two.count, 2); const three = await L.result({ ...q, token: you, name: 'Vale & Sons' }, now + 4); assert.equal(three.place, 1); assert.equal(three.total, sumOf([judge(o2, o2.rival.design), honest]));
  const t = L.table(now); assert.deepEqual(t.rows.map((r) => r.name), ['Vale & Sons', 'Tin Shed Rockets']); assert.deepEqual(Object.keys(t.rows[0]).sort(), ['days', 'mark', 'name', 'place', 'points', 'tag'], 'nothing else about a company, not even when it was last there'); assert.ok(!JSON.stringify(t).includes(me)); assert.equal(t.last, null);
  // a new name keeps the points; a hidden company is gone from the table and comes back
  await L.company({ ...q, name: 'Tin Shed Motors' }, now); assert.equal(L.table(now).rows[1].name, 'Tin Shed Motors'); L.hide(t.rows[1].tag, true); assert.equal(L.table(now).count, 1); L.hide(t.rows[1].tag, false); assert.equal(L.table(now).count, 2);
  // the store is asked for the companies only after something has changed
  const asked: string[] = [], M = new League((s, ...v) => (asked.push(s), sql(s, ...v))); assert.equal(M.table(now).count, 2); const reads = asked.length; M.table(now); assert.equal(asked.length, reads); await M.company({ ...q, name: 'Tin Shed Motors' }, now); const idle = asked.length; M.table(now); assert.equal(asked.length, idle, 'the same name again changes nothing'); await M.company({ ...q, name: 'Tin Shed Works' }, now); assert.ok(M.table(now).rows.some((r) => r.name === 'Tin Shed Works')); await L.company({ ...q, name: 'Tin Shed Motors' }, now); L.held.clear();
  // a new version of the service does not take the contracts that an earlier one drew: their numbers can be others
  sql('UPDATE drawn SET text = ? WHERE code = ?', '{"old":true}', thu.code); const N = new League(sql, 'next'); assert.ok(N.blank && !L.blank); assert.deepEqual(N.order(thu), JSON.parse(JSON.stringify(o))); assert.ok(!N.blank); assert.equal((await N.result({ ...q, name: 'Tin Shed Motors' }, now)).total, honest); N.daily(now); assert.equal(sql("SELECT * FROM drawn WHERE build = ''").length, 0); assert.ok(L.blank);
  // on Monday the table is empty, and shows who won
  const next = L.table(at('2026-12-28T00:00:01Z')); assert.equal(next.count, 0); assert.deepEqual(next.last?.rows.map((r) => [r.place, r.name]), [[1, 'Vale & Sons'], [2, 'Tin Shed Motors']]);
  assert.equal(kept().length, 3); await L.leave({ token: me }); assert.equal(L.table(now).count, 1); assert.equal(sql('SELECT * FROM company').length, 1); assert.deepEqual(kept().map((m) => m.day), [0, 3], 'the motors go with their company'); L.daily(at('2027-03-01T00:00Z')); assert.equal(['result', 'motor', 'company'].reduce((n, t) => n + sql(`SELECT * FROM ${t}`).length, 0), 0, 'old weeks, their motors and their companies are deleted');
});

test('the service keeps no more than it has to, and reads no more than it has to', { skip: !here && 'the packages of service/ are not installed' }, async () => {
  const { League } = await import('../service/src/table.ts'), { folded } = await import('../service/src/names.ts'), db = new DatabaseSync(':memory:'), asked: string[] = [], sql = (q: string, ...v: (string | number | null)[]) => (asked.push(q), /^\s*SELECT/.test(q) ? db.prepare(q).all(...v) : (db.prepare(q).run(...v), [])) as Record<string, unknown>[], reads = () => asked.filter((s) => s.includes('JOIN')).length;
  const now = at('2026-12-27T12:00Z'), sun = slotsOf('2026-12-21', now)[6], o = drawOrder(sun.level, sun.seed).o, L = new League(sql), [good, less] = [o.rival.design, setField(o.rival.design, 'wall', o.rival.design.wall + 0.4)].sort((a, b) => judge(o, b) - judge(o, a)), q = (n: number, name: string, design = good) => ({ token: String(n).repeat(32), name, mark: { text: 'AB' }, v: GENERATOR, code: sun.code, design }); assert.ok(judge(o, good) > judge(o, less)); L.order = () => o;
  // what changes nothing on the table does not make the results be read again
  await L.result(q(1, 'One Works', less), now); L.table(now); const n = reads(); await L.leave({ token: 'f'.repeat(32) }); await L.company(q(2, 'Two Works'), now); await L.result(q(1, 'One Works', less), now + 1); await L.result(q(1, 'One Works', setField(good, 'wall', good.wall / 2)), now + 2); L.table(now); assert.equal(reads(), n); await L.company(q(1, 'One Yard'), now); assert.equal(L.table(now).rows[0].name, 'One Yard'); assert.equal(reads(), n, 'nor does a new name: anybody can give one again and again'); await L.company(q(1, 'One Works'), now); await assert.rejects(L.leave({}), { status: NEVER }); await assert.rejects(L.leave({ token: 'x' }), { status: NEVER }); assert.equal(reads(), n);
  // a new name that the table refuses stops no motor of a company that is on it. A company that is not on it needs a good one, and that can come later
  assert.equal((await L.result(q(1, 'KKK Works', good), now + 3)).points, judge(o, good)); assert.deepEqual(L.table(now).rows.map((r) => [r.name, r.points]), [['One Works', judge(o, good)]]); for (const [name, status] of [['KKK Works', 422], ['Two Works', 409]] as const) await assert.rejects(L.result(q(3, name), now), { status }); assert.equal(sql('SELECT * FROM company').length, 2); await assert.rejects(L.result({ ...q(4, 'Four Works'), design: null as never }, now), { status: NEVER }); assert.equal(sql('SELECT * FROM company').length, 2, 'a motor that fits nothing puts no company on the books');
  // another version of the rules can give the same motor other points, so it works them out again
  sql('UPDATE result SET points = 1'); L.held.clear(); assert.equal((await L.result(q(1, 'One Works'), now + 4)).best, 1); const N = new League(sql, 'next'); N.order = () => o; assert.equal((await N.result(q(1, 'One Works'), now + 5)).best, judge(o, good));
  // a company that was taken off by hand and leaves: only its name stays, in the form in which names are compared, so that it cannot come back
  const [{ tag }] = N.table(now).rows; N.hide(tag, true); await N.leave({ token: '1'.repeat(32) }); assert.equal(sql('SELECT * FROM result').length, 0); assert.deepEqual(sql('SELECT * FROM company WHERE hidden = 1').map((c) => ({ ...c })), [{ key: `gone ${tag}`, tag, name: '', folded: folded('One Works'), mark: '{}', hidden: 1, seen: 0 }]); for (const i of [1, 5]) await assert.rejects(N.company(q(i, 'ONE works'), now), { status: 409 }); N.hide(tag, false); N.daily(now); await N.company(q(5, 'One Works'), now); await N.leave({ token: '5'.repeat(32) }); sql('INSERT INTO company VALUES (?, ?, ?, ?, ?, 1, 0)', `gone ${tag}`, tag, '', folded('One Works'), '{}'); // unless the owner lets it
  // who has joined and delivers nothing keeps a name from the others for a week
  N.order = () => o; await N.company(q(4, 'Four Works'), now); const has = () => sql('SELECT 1 FROM company WHERE name = ?', 'Four Works').length; N.daily(now + 6 * 864e5); assert.equal(has(), 1); await N.result(q(3, 'Three Works'), now); N.daily(now + 8 * 864e5); assert.equal(has(), 0); assert.equal(sql('SELECT 1 FROM company WHERE name = ?', 'Three Works').length, 1, 'a result keeps its company');
  // one that is taken off and stays away, the same as one that leaves. The others go altogether with their last result, five weeks old
  await N.company(q(6, 'Six Works'), now); await N.result(q(7, 'Seven Works'), now); const six = sql('SELECT tag FROM company WHERE name = ?', 'Six Works')[0].tag as string; N.hide(six, true); N.daily(now + 34 * 864e5); assert.equal(sql("SELECT * FROM company WHERE name <> ''").length, 0); assert.deepEqual(sql('SELECT folded, mark FROM company ORDER BY folded').map((c) => ({ ...c })), [{ folded: folded('One Works'), mark: '{}' }, { folded: folded('Six Works'), mark: '{}' }]);
  // names are compared by the rules of the version that runs, also those that came before it
  await N.company(q(8, 'Eight Works'), now + 35 * 864e5); sql("UPDATE company SET folded = 'as before' WHERE name = 'Eight Works'"); N.daily(now + 35 * 864e5); await assert.rejects(N.company(q(9, 'EIGHT-WORKS'), now + 35 * 864e5), { status: 409 });
});

test('a company that is here every day keeps its name, and of two motors at once the better one is kept', { skip: !here && 'the packages of service/ are not installed' }, async () => {
  const { League } = await import('../service/src/table.ts'), db = new DatabaseSync(':memory:'), sql = (q: string, ...v: (string | number | null)[]) => (/^\s*SELECT/.test(q) ? db.prepare(q).all(...v) : (db.prepare(q).run(...v), [])) as Record<string, unknown>[], L = new League(sql), DAY = 864e5, start = at('2026-12-21T09:00Z'), token = 'c'.repeat(32), who = { token, name: 'Daily Visitor Works', mark: { text: 'DV' } };
  const { tag } = await L.company(who, start); for (let d = 1; d <= 12; d++) { assert.equal(await L.tagOf(token, start + d * DAY), tag, `day ${d}`); assert.equal(L.here([tag], start + d * DAY).companies, 1); L.daily(start + d * DAY); } // it has delivered nothing, but it is here
  const read = sql('SELECT seen FROM company')[0].seen; await L.tagOf(token, start + 12 * DAY + 1e6); assert.equal(sql('SELECT seen FROM company')[0].seen, read, 'once a day is enough'); L.daily(start + 30 * DAY); assert.equal(await L.tagOf(token, start + 30 * DAY), null, 'a week away, and it is gone');
  const slot = slotsOf('2026-12-21', start)[0], good = drawOrder(slot.level, slot.seed).o.rival.design, less = setField(good, 'wall', good.wall + 1.2), send = (design: object) => L.result({ ...who, v: GENERATOR, code: slot.code, design }, start), kept = () => JSON.parse(String(sql('SELECT design FROM motor')[0].design)).wall;
  await Promise.all([send(good), send(less)]); assert.equal(kept(), good.wall); sql('DELETE FROM result'); sql('DELETE FROM motor'); L.forget(); await Promise.all([send(less), send(good)]); assert.equal(kept(), good.wall); await send(less); assert.equal(kept(), good.wall);
});

test('the motors of a week can be looked at when it is over, and not before', { skip: !here && 'the packages of service/ are not installed' }, async () => {
  const { League } = await import('../service/src/table.ts'), db = new DatabaseSync(':memory:'), sql = (q: string, ...v: (string | number | null)[]) => (/^\s*SELECT/.test(q) ? db.prepare(q).all(...v) : (db.prepare(q).run(...v), [])) as Record<string, unknown>[], L = new League(sql), DAY = 864e5, WEEK = '2026-12-21', start = at('2026-12-22T09:00Z'), after = at('2026-12-28T00:00:01Z');
  const co = (i: number, name: string) => ({ token: String(i).repeat(32), name, mark: { text: 'AB' } }), one = co(1, 'One Works'), two = co(2, 'Two Works'), send = async (who: object, i: number, change = 0, now = start) => { const s = slotsOf(WEEK, now)[i], good = drawOrder(s.level, s.seed).o.rival.design; return L.result({ ...who, v: GENERATOR, code: s.code, design: { ...(change ? setField(good, 'wall', good.wall + change) : good), name: 'My own words' } }, now); };
  await send(one, 0); await send(one, 1); await send(two, 0, 0.2); const tag = String(sql('SELECT tag FROM company WHERE name = ?', 'One Works')[0].tag), gone = { status: 404 };
  for (const t of [start, after - 2000]) { assert.throws(() => L.past(WEEK, t), gone); assert.throws(() => L.visit(WEEK, tag, t), gone, 'not even its own company while the week runs'); assert.deepEqual(L.table(t).before, []); }
  assert.deepEqual(L.table(after).before, [WEEK]); const old = L.past(WEEK, after); assert.deepEqual([old.week, old.count, old.last, old.rows.map((r) => r.name)], [WEEK, 2, null, ['One Works', 'Two Works']]); assert.equal(L.table(after).count, 0, 'and the new week starts empty');
  const v = L.visit(WEEK, tag, after); assert.deepEqual([v.week, v.tag, v.name, v.place, v.points, v.motors.map((m) => m.day)], [WEEK, tag, 'One Works', 1, old.rows[0].points, [0, 1]]); assert.deepEqual(Object.keys(v).sort(), ['mark', 'motors', 'name', 'place', 'points', 'tag', 'week'], 'nothing else about a company'); assert.ok(!JSON.stringify(v).includes('own words'));
  for (const m of v.motors) { const s = slotsOf(WEEK, start)[m.day], o = drawOrder(s.level, s.seed).o, d = readDesign(m.design); assert.ok(d); assert.equal(judge(o, d), m.points, 'the design is the one that the points are for'); }
  for (const [week, who] of [['2026-12-22', tag], ['2026-12-28', tag], ['2027-01-04', tag], ['2026-10-05', tag], ['x', tag], [undefined, tag], [WEEK, tag.slice(1)], [WEEK, `${tag}0`], [WEEK, "' OR 1=1 --"], [WEEK, ''], [WEEK, 7]]) assert.throws(() => L.visit(week, who, after), gone, `${week} ${who}`);
  L.hide(tag, true); assert.throws(() => L.visit(WEEK, tag, after), gone); assert.deepEqual(L.past(WEEK, after).rows.map((r) => r.name), ['Two Works']); L.hide(tag, false); assert.equal(L.visit(WEEK, tag, after).motors.length, 2); await L.leave({ token: one.token }); assert.throws(() => L.visit(WEEK, tag, after), gone); assert.equal(L.past(WEEK, after).count, 1);
  L.daily(after + 34 * DAY); assert.throws(() => L.past(WEEK, after + 34 * DAY), gone); assert.deepEqual(L.table(after + 34 * DAY).before, []); assert.equal(sql('SELECT count(*) AS n FROM motor')[0].n, 0);
});
