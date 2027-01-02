// The desk of the player in the motor game: which order is worked on, the designs of the others, and the first call of each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { holds, rankOf, readCareer, record, sayBest, type Done } from '../src/lib/game/career.ts';
import { CONTRACT, SANDBOX, bidOf, burnBackOf, deliver, fireOne, firstOf, readDesign, review, setField, tempOf, toContract } from '../src/lib/game/contract.ts';
import { AGAIN, CALLING_KEY, MOST_CALLING, MOST_JOBS, aboutOf, callOf, callingOf, demandsOf, drawOrder, isOld, joined, lockCall, keepCalling, readCall, readDesk, readDraw, tidyCode, turnTo, versionOf, type Desk, type First, type Job } from '../src/lib/game/desk.ts';
import { UNSEEN, isWound } from '../src/lib/game/make.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { GENERATOR, LEVELS, codeFor, makeOrder, type Level, draftFor, startFor } from '../src/lib/game/orders.ts';
import { forecastOf } from '../src/lib/game/forecast.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { cautionOf, lostOf } from '../src/lib/game/path.ts';
import { scoreOf } from '../src/lib/game/score.ts';
import { shortStory } from '../src/game/rack.ts';

const wall = (v: number) => setField(SANDBOX, 'wall', v), first = (points: number): First => ({ call: { peak: 8, time: 3, impulse: 80 }, was: { peak: 8.1, time: 3.1, impulse: 79 }, points, v: GENERATOR });

test('an order that is put away keeps its design, and gives it back', () => {
  let desk = readDesk(undefined); assert.deepEqual(desk, { code: CONTRACT.code, jobs: [], calls: {} });
  let r = turnTo(desk, '2-0k3f9', wall(2)); assert.equal(r.back, null); desk = r.desk; assert.equal(desk.code, '2-0k3f9'); assert.deepEqual(desk.jobs, [{ code: CONTRACT.code, d: wall(2) }]);
  r = turnTo(desk, CONTRACT.code, wall(3)); assert.deepEqual(r.back, wall(2)); assert.deepEqual(r.desk.jobs, [{ code: '2-0k3f9', d: wall(3) }]);
  r = turnTo(r.desk, CONTRACT.code, wall(4)); assert.deepEqual(r.back, wall(4), 'the same order again changes nothing');
  desk = r.desk; for (let i = 0; i < MOST_JOBS + 5; i++) desk = turnTo(desk, codeFor(1, i), wall(2)).desk; assert.ok(MOST_JOBS >= 100); assert.equal(desk.jobs.length, MOST_JOBS); assert.equal(desk.jobs[0].code, codeFor(1, MOST_JOBS + 3)); assert.ok(!desk.jobs.some((j) => j.code === desk.code)); assert.deepEqual(readDesk(JSON.parse(JSON.stringify(desk))), desk, 'a full desk comes back from the store whole');
});
test('only the first call of an order counts, whatever comes after it', () => {
  let desk = lockCall(readDesk(null), '0-demo', first(40)); desk = lockCall(desk, '0-demo', first(100)); assert.equal(callOf(desk, '0-demo')!.points, 40); assert.equal(callOf(desk, '1-00001'), null); assert.equal(callOf(desk, 'constructor'), null);
  desk = turnTo(turnTo(desk, '1-00001', wall(2)).desk, '0-demo', wall(2)).desk; assert.equal(callOf(desk, '0-demo')!.points, 40, 'it stays when the order is put away');
  assert.equal(callOf(readDesk(JSON.parse(JSON.stringify(desk))), '0-demo')!.points, 40, 'and after a reload');
});
test('a desk is read from anything', () => {
  for (const v of [null, 3, 'x', [], { code: 4, jobs: 7, calls: 'no' }, { code: '9-zzz', jobs: [null, 1, { code: '1-00001' }, { code: '1-00001', d: { port: 1 } }], calls: { '0-demo': null, '1-1': { call: { peak: 'x' } } } }]) assert.deepEqual(readDesk(v), { code: CONTRACT.code, jobs: [], calls: {} });
  const desk = readDesk({ code: '2-K3F9', jobs: [{ code: '2-0k3f9', d: SANDBOX }, { code: '1-00001', d: SANDBOX }, { code: '1-1', d: SANDBOX }], calls: { '1-1': { ...first(400), extra: 1 } } });
  assert.equal(desk.code, '2-0k3f9'); assert.deepEqual(desk.jobs.map((j) => j.code), ['1-00001'], 'not the present order, and each once'); assert.equal(desk.calls['1-00001'].points, 100);
  assert.equal(tidyCode('https://a.example/game/#c=3-1'), '3-00001'); assert.equal(tidyCode('#c=3-'), '');
});
// ---- two tabs ----
/** What a tab writes: the design on its desk, and the desk. It goes through text, as in the store. */
const store = (desk: Desk, contract = wall(9)) => JSON.parse(JSON.stringify({ contract, ...desk, sandbox: SANDBOX, mode: 'contract' })), walls = (jobs: Job[]) => jobs.map((j) => `${j.code} ${j.d.wall}`), desk = (code: string, jobs: [string, number][] = [], calls: Record<string, First> = {}): Desk => ({ code, jobs: jobs.map(([c, v]) => ({ code: c, d: wall(v) })), calls });
test('two tabs: a design that is older in this tab does not replace the stored one, and the desk of the other tab is not lost', () => {
  // this tab has left 1-00001 with a wall of 2. The other one has changed it to 3 since, put it away, and works on 1-00002
  const r = joined(desk('0-demo', [['1-00001', 2], ['1-00003', 5]]), store(desk('1-00002', [['1-00001', 3], ['1-00004', 6]]), wall(4))); assert.equal(r.desk.code, '0-demo', 'the order on the desk of this tab stays'); assert.equal(r.back, null);
  assert.deepEqual(walls(r.desk.jobs), ['1-00002 4', '1-00001 3', '1-00004 6', '1-00003 5']);
  const again = joined(r.desk, store(desk('1-00002', [['1-00001', 3], ['1-00004', 6]]), wall(4))); assert.deepEqual(again, r, 'a second time changes nothing');
  const many = desk('0-demo', Array.from({ length: MOST_JOBS }, (_, i) => [codeFor(2, i), 2])), full = joined(many, store(desk('1-00002'), wall(4))).desk; assert.equal(full.jobs.length, MOST_JOBS); assert.equal(full.jobs[0].code, '1-00002');
});
test('two tabs on the same order: neither desk becomes a job of itself, and the stored design is there for a tab that has not changed its own', () => {
  let r = joined(desk('1-00001', [['0-demo', 2]]), store(desk('1-00001', [['0-demo', 3]]), wall(4))); assert.deepEqual(walls(r.desk.jobs), ['0-demo 3']); assert.equal(r.back!.wall, 4);
  r = joined(desk('1-00001'), store(desk('0-demo', [['1-00001', 5]]), wall(4))); assert.deepEqual(walls(r.desk.jobs), ['0-demo 4']); assert.equal(r.back!.wall, 5, 'the other tab has put it away since');
});
test('two tabs: a call that is locked in one can not be made again in the other', () => {
  const old = desk('0-demo', [], { '1-00009': first(7) }), r = joined(old, store(desk('0-demo', [], { '0-demo': first(0) }))).desk; assert.equal(callOf(r, '0-demo')!.points, 0); assert.equal(callOf(lockCall(r, '0-demo', first(99)), '0-demo')!.points, 0); assert.equal(callOf(r, '1-00009')!.points, 7, 'a call of this tab stays too');
  assert.equal(callOf(joined(desk('1-00001', [], { '0-demo': first(99) }), store(desk('0-demo', [], { '0-demo': first(0) }))).desk, '0-demo')!.points, 0, 'the stored one counts');
});
// ---- an earlier version of the orders ----
/** What the page wrote with version 1 and with version 2 of the orders, each made by its own code: four orders with the rival's design, its call, and the medal for its batch. For version 2 also what the motor did when it was fired. */
interface Stored { desk: Record<string, unknown> & { contract: unknown; code: string; jobs: Job[]; calls: Record<string, First> }; career: { done: Done[] }; orders: { code: string; impulse: number; rival: { mass: number; cost: number; days: number; lost: number }; fired?: { peak: number; impulse: number; action: number } }[] }
const [V1, V2] = [1, 2].map((v) => JSON.parse(readFileSync(new URL(`./game-desk-v${v}.json`, import.meta.url), 'utf8')) as Stored);
/** What version 6 gave for the four motors of the desk of version 2 with a throat that does not wear: MPa, N·s, s. Its throat wore from the first moment, and since version 7 it waits, so with their wear these motors no longer fire as they did. Without it they do, to the last digit, but for the third: it ends on a slope, and since version 7 the last picture of a burn is at the moment when it ends (284,557.6 N·s and 16.1209 s before). */
const STILL: Record<string, [peak: number, impulse: number, action: number]> = { '0-demo': [7.824609198878249, 78428.755105592, 6.947686221059905], '1-00010': [5.309056017643449, 288179.5166051222, 15.640821089554679], '2-00011': [5.141177815870044, 284533.1383609547, 16.115340030019105], '3-00012': [7.747611565048457, 115134.93918768832, 3.685625729135763] };
/** Since version 5 a wound case that nobody inspects counts for less. */
const since5 = (d: MotorDesign): MotorDesign => (isWound(d) && d.make?.look === 'none' ? { ...d, jointEff: UNSEEN } : d);
for (const [version, V] of [[1, V1], [2, V2]] as const) test(`a desk of version ${version}: every design loads, and no old call and no old draw counts for the order as it is now`, () => {
  const s = V.desk, old = readDesk(s); assert.ok(GENERATOR > version); assert.equal(old.code, s.code); assert.deepEqual(old.jobs, s.jobs.map((j) => ({ ...j, d: since5(j.d) }))); assert.equal(old.jobs.length, 3); assert.deepEqual(readDesign(s.contract), since5(s.contract as MotorDesign)); assert.equal((s.draw as { v: number }).v, version); assert.equal(versionOf(s), version); assert.equal(readDraw(s.draw), 1, 'the draw that worked then does not count');
  assert.ok(isOld(s)); assert.ok(!isOld({ ...s, v: GENERATOR })); for (const v of [null, undefined, 3, {}, { code: '1-00001' }]) assert.ok(!isOld(v), 'nothing was kept, so there is nothing to tell'); assert.match(AGAIN.text, /designs are all here.*medals stay.*had begun stay as they were, with their pay.*heat that the nozzle stores.*most contracts set a limit for that ring/);
  let desk = old; assert.equal(Object.keys(desk.calls).length, 4); for (const { code } of V.orders) { assert.equal(versionOf(desk.calls[code]), version); assert.equal(callOf(desk, code), null, `${code}: the call was for another motor`); } assert.deepEqual(readDesk(JSON.parse(JSON.stringify(desk))), desk);
  desk = lockCall(desk, s.code, { call: s.calls[s.code].call, was: s.calls[s.code].was, points: 12 }); assert.equal(callOf(desk, s.code)!.points, 12, 'a new call is locked'); assert.equal(callOf(lockCall(desk, s.code, first(99)), s.code)!.points, 12); assert.equal(callOf(readDesk(JSON.parse(JSON.stringify(desk))), s.code)!.points, 12);
  assert.equal(callOf(joined(desk, s).desk, s.code)!.points, 12, 'a tab that still has the old page open does not bring the old call back');
  const kept = (code: string, v: number) => callOf({ code, jobs: [], calls: { [code]: { ...first(70), v } } }, code)?.points ?? null; assert.deepEqual([kept('c-1', 4), kept('0-demo', 4), kept('c-1', 3), kept('1-00001', 4), kept('1-00001', GENERATOR)], [70, 70, null, null, 70], 'what is written by hand is the same contract in the next version, and its call stays locked');
  // the designs belong on the desk of the order as it is now. Its lines and its rival are new, and the bid of the rival is that of its plan today
  for (const { code, rival, fired } of V.orders) { const o = code === '0-demo' ? CONTRACT : makeOrder(+code[0] as Level, parseInt(code.slice(2), 36)), d = readDesign(code === s.code ? s.contract : s.jobs.find((j) => j.code === code)!.d)!, again = fired && fire(d, { tempC: 20 }, burnBackOf(d)), still = fired && fire(d, { tempC: 20, wear: 0, outside: 0.1013 /* as the game had it before version 8 */ }, burnBackOf(d)); (['peak', 'impulse', 'action'] as const).forEach((k, i) => { if (!again || !still) return; assert.ok(Math.abs(still[k] / STILL[code][i] - 1) < 1e-9, `${code} fires as before, but for its throat: ${k} ${still[k]} ${STILL[code][i]}`); const by = again[k] / fired![k] - 1; assert.ok(Math.abs(by) < (k === 'impulse' ? 0.005 : k === 'action' ? 0.013 : 0.045), `${code}, and with it: ${k} ${again[k]} ${fired![k]}`); }); const c = toContract(d, o), r = review(c.design, burnBackOf(c.design), o), b = bidOf(o.rival.design, o); assert.equal(c.design.caseOd, o.od); assert.ok(r.checks.every((q) => Number.isFinite(q.is))); for (const k of ['mass', 'cost', 'days', 'lost'] as const) assert.ok(Math.abs(b[k] / o.rival[k] - 1) < 1e-3, `${code} ${k}`); if (code !== '0-demo') assert.ok(Math.abs(o.rival.mass / rival.mass - 1) > 1e-4, `${code}: the old bid does not hold`); }
});
for (const V of [V1, V2]) test(`a career of version ${versionOf(V.desk)} keeps its medals, and says that the order was another one`, () => {
  const c = readCareer(JSON.stringify(V.career)); assert.deepEqual(c.done, V.career.done); assert.equal(c.done.length, 4); for (const r of c.done) { assert.ok(!holds(r)); assert.equal(sayBest(r), `On an earlier version of this contract: ${r.total}, ${r.medal}`); }
  const was = c.done[1], now = (total: number): Done => ({ ...was, total, medal: 'silver', v: GENERATOR }), low = record(c, now(was.total - 5)), top = record(low, now(was.total + 5)); for (const q of [low, top]) { assert.equal(q.done.length, c.done.length + 1, 'the order of today is another contract, with a result of its own'); assert.equal(q.done[1], was, 'and the old one stays'); assert.ok(holds(q.done.at(-1)!)); } assert.equal(low.done.at(-1)!.total, was.total - 5); assert.equal(top.done.at(-1)!.total, was.total + 5); assert.match(sayBest(top.done.at(-1)!), /^Your best: \d+, silver$/); assert.equal(rankOf(top).count, rankOf(c).count + 1); assert.deepEqual(readCareer(JSON.stringify(top)), top);
});

test('a store that holds nothing, or rubbish, takes nothing from the desk of this tab', () => {
  const mine = desk('1-00001', [['0-demo', 2]], { '0-demo': first(40) }); for (const v of [undefined, null, 0, 'x', [], {}, { contract: 7, jobs: 'no', calls: 3 }, { code: '9-?', contract: { port: 1 }, jobs: [null, { code: '0-demo', d: null }], calls: { '0-demo': { call: 1 } } }]) assert.deepEqual(joined(mine, v), { desk: mine, back: null }, JSON.stringify(v));
});

test('an order is the same when only the draw that worked is made again, and a number that is wrong or of another generator does no harm', () => {
  let slow = 0; for (let seed = 1; seed < 40 && !slow; seed++) { const level = (1 + (seed % 3)) as Level, all = drawOrder(level, seed); if (all.n < 2) continue; slow++; assert.deepEqual(all.o, makeOrder(level, seed)); assert.deepEqual(drawOrder(level, seed, all.n), all); assert.deepEqual(drawOrder(level, seed, all.n - 1), all, 'a draw that gives nothing: from the first one'); }
  assert.equal(slow, 1); assert.deepEqual(drawOrder(0, 5), { o: CONTRACT, n: 1 }); assert.equal(readDraw({ v: 3, n: 14 }, 3), 14); assert.equal(readDraw({ v: 2, n: 14 }, 3), 1); assert.equal(readDraw({ v: 0, n: 14 }, 0), 1, 'no version: no number'); for (const v of [undefined, null, 14, 'x', {}, ...[0, -2, 1.5, NaN, 1e9, '14', null].map((n) => ({ v: 3, n }))]) assert.equal(readDraw(v, 3), 1, JSON.stringify(v));
});
test('the board counts the special demands of an order before it is made', () => {
  for (let seed = 1; seed <= 4; seed++) { const level = (1 + (seed % 3)) as Level; assert.equal(demandsOf(level, seed), makeOrder(level, seed).extra.length, codeFor(level, seed)); } assert.equal(demandsOf(0, CONTRACT.seed), CONTRACT.extra.length);
  const told = new Map(Array.from({ length: 60 }, (_, i) => [(1 + (i % 3)) as Level, i] as const).map(([level, seed]) => [`${level} ${demandsOf(level, seed)}`, aboutOf(level, seed).slice(LEVELS[level].about.length)])); assert.equal(aboutOf(0, CONTRACT.seed), `${LEVELS[0].about}.`);
  assert.deepEqual([...told].sort(), ['1 0', '1 1', '1 2', '1 3', '2 1', '2 2', '2 3', '2 4', '3 2', '3 3', '3 4'].map((k) => [k, ['.', '. One extra demand.', '. Two extra demands.', '. Three extra demands.', '. Four extra demands.'][+k[2]]]));
});
test('a motor that falls short tells by how much, also where both totals look the same', () => {
  const say = (impulse: number, need: number) => shortStory({ order: { impulse: need } } as Parameters<typeof shortStory>[0], { tempC: -44, result: { firing: { impulse } } } as Parameters<typeof shortStory>[1])[0];
  assert.equal(say(8992, 9000), 'It held, but it gave 9.0 kN·s at −44 °C. That is 8 N·s less than the 9.0 kN·s of the contract.'); assert.match(say(8999.7, 9000), /That is 1 N·s less/); assert.match(say(46800, 47000), /gave 46\.8 kN·s .* 0\.2 kN·s less than the 47\.0 kN·s/); assert.match(say(9000 - 99.6, 9000), /0\.1 kN·s less/);
});
test('the boxes of the call take a comma, a sum and a unit, and nothing else than a number', () => { assert.equal(readCall(' 8,25 '), 8.25); assert.equal(readCall('8.5 MPa'), 8.5); for (const s of ['', '-3', 'abc', '0', '1.2.3', '7 or 8', '12.3*']) assert.equal(readCall(s), 0);
  assert.ok(Math.abs(readCall('12.3*1.116') - 13.7268) < 1e-9); assert.equal(readCall('6,8 × 1,05'), 7.14); assert.equal(readCall('1,360'), 1.36); assert.equal(readCall('87.6 kN·s'), 87.6); assert.equal(readCall('5.8 s'), 5.8); });
test('what stands in the boxes of a call is kept for the visit, order by order, until the call is locked', () => {
  let note: string | null = null; assert.equal(callingOf(note, '0-demo'), null); note = keepCalling(note, '0-demo', ['7,1', '', '88.0 kN·s']); assert.deepEqual(callingOf(note, '0-demo'), ['7,1', '', '88.0 kN·s'], 'as it was typed, an empty box too'); assert.equal(callingOf(note, 'c-1'), null, 'another order has boxes of its own');
  note = keepCalling(note, 'c-1', ['12', '1.6', '50']); note = keepCalling(note, '0-demo', ['7,1', '5.9', '88.0 kN·s']); assert.deepEqual([callingOf(note, '0-demo')![1], callingOf(note, 'c-1')![0]], ['5.9', '12']); assert.deepEqual(Object.keys(JSON.parse(note)), ['c-1', '0-demo'], 'the one typed in last stands last');
  note = keepCalling(note, '0-demo', null); assert.equal(callingOf(note, '0-demo'), null, 'locked: nothing is kept'); assert.deepEqual(callingOf(note, 'c-1'), ['12', '1.6', '50']); assert.equal(callingOf(keepCalling(note, 'c-1', ['', ' ', '']), 'c-1'), null, 'three empty boxes are nothing to keep');
  for (let i = 0; i < 30; i++) note = keepCalling(note, `1-${i}`, ['1', '2', '3']); assert.equal(Object.keys(JSON.parse(note)).length, MOST_CALLING); assert.equal(callingOf(note, '1-29')![2], '3'); assert.equal(callingOf(note, 'c-1'), null, 'the oldest go');
  for (const bad of [null, '', 'x', '[]', '7', '{"a":1}', '{"a":["1","2"]}', '{"a":["1",2,"3"]}', `{"a":["${'9'.repeat(30)}","",""]}`, '{"a":null}']) { assert.equal(callingOf(bad, 'a'), null, String(bad)); assert.deepEqual(callingOf(keepCalling(bad, 'b', ['1', '', '']), 'b'), ['1', '', '']); }
  assert.equal(keepCalling(null, 'a', [' 7.25 ', 'x'.repeat(40), ''].map(String)).length < 60, true, 'a box holds a number or a sum, not a novel'); assert.equal(Object.hasOwn({}, 'constructor'), false); assert.equal(callingOf('{}', 'constructor'), null);
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'); assert.equal(CALLING_KEY, 'refdb-motor-calling'); assert.match(page, /sessionStorage\.setItem\(CALLING_KEY, keepCalling\(sessionStorage\.getItem\(CALLING_KEY\), panel\.order\.code, texts\)\)/, 'for the visit, and not for good');
  assert.match(page, /value: before\?\.\[i\] \?\? '', oninput: \(\) => \{ typed\(\); callNote\(\); \}/, 'a box comes back with what stood in it, and every key is kept'); assert.match(page, /panel\.lockCall\(\{[^;]*\}\); calling\(null\);/, 'a locked call leaves no note');
});

test('the acceptance firing takes the first motor that left the shop, at the temperature of the order', () => {
  const lot = deliver(CONTRACT.rival.design), T = tempOf(CONTRACT, 0); assert.equal(firstOf(lot), 0); assert.equal(fireOne(lot, 0).tempC, T);
  const units = lot.made.units.map((u, i) => (i < 2 ? { ...u, delivered: false } : u)), late = { ...lot, made: { ...lot.made, units } }; assert.equal(firstOf(late), 2); assert.equal(fireOne(late, 0).end, 'undelivered'); assert.equal(fireOne(late, 2).tempC, T); assert.equal(fireOne(late, 3).tempC, tempOf(CONTRACT, 3));
  assert.equal(firstOf({ ...lot, made: { ...lot.made, units: units.map((u) => ({ ...u, delivered: false })) } }), -1);
});

test('the first draft of the demonstration that is written down is the one that would be worked out, and an order and its draft survive the store', () => {
  const out = draftFor(CONTRACT), first = startFor(CONTRACT), { insulation: tube, endInsulation: ends } = first; assert.deepEqual(first, { ...out, insulation: tube, endInsulation: ends }, `write this one down in orders.ts, with its thicker insulation: ${JSON.stringify(out)}`);
  assert.ok(tube >= out.insulation && tube < out.insulation + 0.15 && ends! > out.endInsulation! && ends! < out.endInsulation! + 1.5, 'the insulation at the ends is a little thicker than it works out, for the test below');
  for (const [level, seed] of [[1, 5], [3, 99]] as const) { const o = makeOrder(level, seed); assert.deepEqual(JSON.parse(JSON.stringify(o)), o); const d = startFor(o); assert.equal(startFor(o), d); assert.deepEqual(JSON.parse(JSON.stringify(d)), d); assert.deepEqual(draftFor(JSON.parse(JSON.stringify(o))), d); }
});

test('a call that counted against the drawing keeps the numbers of the drawing, and rubbish in their place is dropped', () => {
  const call = { peak: 8, time: 3, impulse: 16 }, drawn = { peak: 8.2, time: 3.1, impulse: 16.4 }, with_ = lockCall(readDesk({}), '1-00001', { ...first(80), drawn }), back = readDesk(JSON.parse(JSON.stringify(with_))); assert.deepEqual(callOf(back, '1-00001')!.drawn, drawn);
  for (const bad of [true, null, 7, 'x', { peak: 'x' }]) { const calls = { '1-00001': { call, was: call, points: 50, v: GENERATOR, drawn: bad } }; assert.equal(callOf(readDesk({ calls }), '1-00001')!.drawn, undefined, JSON.stringify(bad)); }
});

test('the first minutes: the first draft misses the burst line and the heat, a wall of 1.0 mm alone mends both with room for the scatter, and the batch is taken', () => {
  const d = startFor(CONTRACT), look = (e: MotorDesign) => review(e, burnBackOf(e), CONTRACT).checks, missed = (e: MotorDesign) => look(e).filter((c) => !c.pass).map((c) => c.key), heat = (e: MotorDesign) => { const c = look(e).find((q) => q.key === 'heat')!; return c.need - c.is; }; assert.equal(d.wall, 0.8); assert.deepEqual(missed(d), ['burst', 'heat']); assert.ok(heat(d) < -4, 'not by a hair');
  for (const w of [0.9, 1, 1.05, 1.1, 1.2, 1.4]) assert.deepEqual(missed(setField(d, 'wall', w)), [], `a wall of ${w} mm`);
  const one = setField(d, 'wall', 1), t = termsOf(null, CONTRACT), p = planOf(one, burnBackOf(one), t); assert.ok(heat(one) > 5); assert.ok(p.risk.by.heat < 1 / 2000, `${p.risk.by.heat} lost to heat`); assert.equal(cautionOf(lostOf(one, p), one), null, 'no caution'); assert.deepEqual(forecastOf(one, CONTRACT, undefined, t).just, [], 'nothing is met only just'); assert.equal(scoreOf(CONTRACT, one, null).state, 'accepted');
});
