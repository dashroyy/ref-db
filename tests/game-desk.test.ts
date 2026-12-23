// The desk of the player in the motor game: which order is worked on, the designs of the others, and the first call of each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT, SANDBOX, deliver, fireOne, firstOf, setField, tempOf } from '../src/lib/game/contract.ts';
import { MOST_JOBS, callOf, lockCall, readCall, readDesk, tidyCode, turnTo, type First } from '../src/lib/game/desk.ts';

const wall = (v: number) => setField(SANDBOX, 'wall', v), first = (points: number): First => ({ call: { peak: 8, time: 3, impulse: 80 }, was: { peak: 8.1, time: 3.1, impulse: 79 }, points });

test('an order that is put away keeps its design, and gives it back', () => {
  let desk = readDesk(undefined); assert.deepEqual(desk, { code: CONTRACT.code, jobs: [], calls: {} });
  let r = turnTo(desk, '2-0k3f9', wall(2)); assert.equal(r.back, null); desk = r.desk; assert.equal(desk.code, '2-0k3f9'); assert.deepEqual(desk.jobs, [{ code: CONTRACT.code, d: wall(2) }]);
  r = turnTo(desk, CONTRACT.code, wall(3)); assert.deepEqual(r.back, wall(2)); assert.deepEqual(r.desk.jobs, [{ code: '2-0k3f9', d: wall(3) }]);
  r = turnTo(r.desk, CONTRACT.code, wall(4)); assert.deepEqual(r.back, wall(4), 'the same order again changes nothing');
  desk = r.desk; for (let i = 0; i < 20; i++) desk = turnTo(desk, `1-0000${i.toString(36)}`, wall(2)).desk; assert.equal(desk.jobs.length, MOST_JOBS); assert.equal(desk.jobs[0].code, '1-0000i'); assert.ok(!desk.jobs.some((j) => j.code === desk.code));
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
test('the boxes of the call take a comma, and nothing else than a number', () => { assert.equal(readCall(' 8,25 '), 8.25); assert.equal(readCall('8.5 MPa'), 8.5); for (const s of ['', '-3', 'abc', '0']) assert.equal(readCall(s), 0); });
test('the acceptance firing takes the first motor that left the shop, at the temperature of the order', () => {
  const lot = deliver(CONTRACT.rival.design), T = tempOf(CONTRACT, 0); assert.equal(firstOf(lot), 0); assert.equal(fireOne(lot, 0).tempC, T);
  const units = lot.made.units.map((u, i) => (i < 2 ? { ...u, delivered: false } : u)), late = { ...lot, made: { ...lot.made, units } }; assert.equal(firstOf(late), 2); assert.equal(fireOne(late, 0).end, 'undelivered'); assert.equal(fireOne(late, 2).tempC, T); assert.equal(fireOne(late, 3).tempC, tempOf(CONTRACT, 3));
  assert.equal(firstOf({ ...lot, made: { ...lot.made, units: units.map((u) => ({ ...u, delivered: false })) } }), -1);
});
