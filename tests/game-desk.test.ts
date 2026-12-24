// The desk of the player in the motor game: which order is worked on, the designs of the others, and the first call of each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT, SANDBOX, deliver, fireOne, firstOf, setField, tempOf } from '../src/lib/game/contract.ts';
import { MOST_JOBS, aboutOf, callOf, demandsOf, drawOrder, joined, lockCall, readCall, readDesk, readDraw, tidyCode, turnTo, type Desk, type First, type Job } from '../src/lib/game/desk.ts';
import { LEVELS, codeFor, makeOrder, type Level } from '../src/lib/game/orders.ts';
import { shortStory } from '../src/game/rack.ts';

const wall = (v: number) => setField(SANDBOX, 'wall', v), first = (points: number): First => ({ call: { peak: 8, time: 3, impulse: 80 }, was: { peak: 8.1, time: 3.1, impulse: 79 }, points });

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
test('a store that holds nothing, or rubbish, takes nothing from the desk of this tab', () => {
  const mine = desk('1-00001', [['0-demo', 2]], { '0-demo': first(40) }); for (const v of [undefined, null, 0, 'x', [], {}, { contract: 7, jobs: 'no', calls: 3 }, { code: '9-?', contract: { port: 1 }, jobs: [null, { code: '0-demo', d: null }], calls: { '0-demo': { call: 1 } } }]) assert.deepEqual(joined(mine, v), { desk: mine, back: null }, JSON.stringify(v));
});

test('an order is the same when only the draw that worked is made again, and a number that is wrong or of another generator does no harm', () => {
  let slow = 0; for (let seed = 1; seed < 40 && !slow; seed++) { const level = (1 + (seed % 3)) as Level, all = drawOrder(level, seed); if (all.n < 2) continue; slow++; assert.deepEqual(all.o, makeOrder(level, seed)); assert.deepEqual(drawOrder(level, seed, all.n), all); assert.deepEqual(drawOrder(level, seed, all.n - 1), all, 'a draw that gives nothing: from the first one'); }
  assert.equal(slow, 1); assert.deepEqual(drawOrder(0, 5), { o: CONTRACT, n: 1 }); assert.equal(readDraw({ v: 3, n: 14 }, 3), 14); assert.equal(readDraw({ v: 2, n: 14 }, 3), 1); assert.equal(readDraw({ v: 0, n: 14 }, 0), 1, 'no version: no number'); for (const v of [undefined, null, 14, 'x', {}, ...[0, -2, 1.5, NaN, 1e9, '14', null].map((n) => ({ v: 3, n }))]) assert.equal(readDraw(v, 3), 1, JSON.stringify(v));
});
test('the board counts the special demands of an order before it is made', () => {
  for (let seed = 1; seed <= 4; seed++) { const level = (1 + (seed % 3)) as Level; assert.equal(demandsOf(level, seed), makeOrder(level, seed).extra.length, codeFor(level, seed)); } assert.equal(demandsOf(0, CONTRACT.seed), CONTRACT.extra.length);
  const told = new Map(Array.from({ length: 60 }, (_, i) => [(1 + (i % 3)) as Level, i] as const).map(([level, seed]) => [`${level} ${demandsOf(level, seed)}`, aboutOf(level, seed).slice(LEVELS[level].about.length)])); assert.equal(aboutOf(0, CONTRACT.seed), LEVELS[0].about);
  assert.deepEqual([...told].sort(), [['1 0', ''], ['1 1', ' and one special demand'], ['2 1', ' and one special demand'], ['2 2', ' and two special demands'], ['3 2', ' and two special demands'], ['3 3', ' and three special demands']]);
});
test('a motor that falls short tells by how much, also where both totals look the same', () => {
  const say = (impulse: number, need: number) => shortStory({ order: { impulse: need } } as Parameters<typeof shortStory>[0], { tempC: -44, result: { firing: { impulse } } } as Parameters<typeof shortStory>[1])[0];
  assert.equal(say(8992, 9000), 'It held, but it gave 9.0 kN·s at −44 °C. That is 8 N·s less than the 9.0 kN·s of the order.'); assert.match(say(8999.7, 9000), /That is 1 N·s less/); assert.match(say(46800, 47000), /gave 46\.8 kN·s .* 0\.2 kN·s less than the 47\.0 kN·s/); assert.match(say(9000 - 99.6, 9000), /0\.1 kN·s less/);
});
test('the boxes of the call take a comma, and nothing else than a number', () => { assert.equal(readCall(' 8,25 '), 8.25); assert.equal(readCall('8.5 MPa'), 8.5); for (const s of ['', '-3', 'abc', '0']) assert.equal(readCall(s), 0); });
test('the acceptance firing takes the first motor that left the shop, at the temperature of the order', () => {
  const lot = deliver(CONTRACT.rival.design), T = tempOf(CONTRACT, 0); assert.equal(firstOf(lot), 0); assert.equal(fireOne(lot, 0).tempC, T);
  const units = lot.made.units.map((u, i) => (i < 2 ? { ...u, delivered: false } : u)), late = { ...lot, made: { ...lot.made, units } }; assert.equal(firstOf(late), 2); assert.equal(fireOne(late, 0).end, 'undelivered'); assert.equal(fireOne(late, 2).tempC, T); assert.equal(fireOne(late, 3).tempC, tempOf(CONTRACT, 3));
  assert.equal(firstOf({ ...lot, made: { ...lot.made, units: units.map((u) => ({ ...u, delivered: false })) } }), -1);
});
