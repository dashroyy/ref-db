import test from 'node:test';
import assert from 'node:assert/strict';
import { SANDBOX, nameIt, setField } from '../src/lib/game/contract.ts';
import { MOST_CHECKED_ORDERS, MOST_CHECKS, bestCheck, lastCheckOf, readChecks, sayAgo, sayChecked, withCheck, withoutChecks, type Checks } from '../src/lib/game/checks.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';

const V = 7, none = (): Checks => ({ v: V, by: {} }), throat = (mm: number): MotorDesign => setField(SANDBOX, 'throatD', mm, true, true), one = (d: MotorDesign, met = 5, points: number | null = null, t = 1000) => ({ d, met, of: 6, points, t });

test('the history of checks: each check of a contract is one row, numbered from 1, and the same motor checked again is no new row', () => {
  let all = withCheck(none(), 'c-1', one(throat(40))); all = withCheck(all, 'c-1', one(throat(41), 6, 71.25, 2000)); all = withCheck(all, 'c-1', one(nameIt(throat(41), 'Other name'), 6, 71.25, 3000));
  assert.deepEqual(all.by['c-1'].map((c) => [c.n, c.met, c.t]), [[1, 5, 1000], [2, 6, 3000]], 'another name is the same motor: its row is brought up to date');
  all = withCheck(all, 'c-1', one(throat(40), 5, null, 4000)); assert.deepEqual(all.by['c-1'].map((c) => [c.n, c.t]), [[2, 3000], [1, 4000]], 'a motor of an earlier check, checked again, keeps its number and is the newest row');
  all = withCheck(all, 'c-1', one(throat(43))); assert.deepEqual(all.by['c-1'].map((c) => c.n), [2, 1, 3]);
});

test('the history keeps the last twenty checks of a contract and the last twelve contracts, and the numbers go on', () => {
  let all = none(); for (let i = 0; i < MOST_CHECKS + 5; i++) all = withCheck(all, 'c-1', one(throat(30 + i), 5, null, i));
  assert.equal(all.by['c-1'].length, MOST_CHECKS); assert.equal(all.by['c-1'][0].n, 6); assert.equal(all.by['c-1'][MOST_CHECKS - 1].n, MOST_CHECKS + 5);
  for (let k = 0; k < MOST_CHECKED_ORDERS + 3; k++) all = withCheck(all, `o-${k}`, one(throat(40)));
  assert.equal(Object.keys(all.by).length, MOST_CHECKED_ORDERS); assert.ok(!all.by['c-1'], 'the contract that was checked longest ago goes first'); assert.ok(all.by[`o-${MOST_CHECKED_ORDERS + 2}`]);
  all = withCheck(all, 'o-3', one(throat(42))); assert.equal(Object.keys(all.by).pop(), 'o-3', 'a contract that is checked again is the newest one');
});

test('a check survives a reload only for the very motor that was checked last', () => {
  let all = withCheck(none(), 'c-1', one(throat(40))); all = withCheck(all, 'c-1', one(throat(44)));
  assert.equal(lastCheckOf(all, 'c-1', throat(44))?.n, 2); assert.equal(lastCheckOf(all, 'c-1', nameIt(throat(44), 'Painted')), all.by['c-1'][1], 'the name changes no number');
  assert.equal(lastCheckOf(all, 'c-1', throat(40)), null, 'an earlier check is not the last'); assert.equal(lastCheckOf(all, 'c-1', throat(44.5)), null); assert.equal(lastCheckOf(all, 'c-2', throat(44)), null);
  assert.equal(withoutChecks(all, 'c-1').by['c-1'], undefined, 'a delivered batch ends its row'); assert.equal(withoutChecks(all, 'c-9'), all);
});

test('the stored history comes back as it was, and anything else comes back empty and never throws', () => {
  let all = withCheck(none(), 'c-1', one(throat(40), 6, 80.44, 5)); all = withCheck(all, '3-abc', one(throat(41), 2));
  const back = readChecks(JSON.stringify(all), V); assert.deepEqual(JSON.parse(JSON.stringify(back)), JSON.parse(JSON.stringify(all)));
  assert.deepEqual(readChecks(JSON.stringify(all), V + 1), { v: V + 1, by: {} }, 'another version of the contracts: its lines and points are no longer true');
  for (const bad of [null, '', '{', '[]', '7', '{"v":7}', '{"v":7,"by":[1]}', '{"v":7,"by":{"c-1":7}}', '{"v":7,"by":{"c-1":[{"d":{},"met":1,"of":2,"t":1}]}}', JSON.stringify({ v: V, by: { 'c 1 <b>': all.by['c-1'] } })]) assert.deepEqual(readChecks(bad, V), { v: V, by: {} }, String(bad));
  const odd = JSON.parse(JSON.stringify(all)); odd.by['c-1'][0].met = 9; odd.by['c-1'].push({ ...odd.by['3-abc'][0], points: 1e9, n: 'x' }); const r = readChecks(JSON.stringify(odd), V);
  assert.equal(r.by['c-1'].length, 1, 'more lines met than there are: the entry is left out, and does not spoil the others'); assert.equal(r.by['c-1'][0].points, 100); assert.equal(r.by['c-1'][0].n, 1);
});

test('the best check is the one with most lines met, then most points; and the words of a row', () => {
  const d = throat(40), list = [{ ...one(d, 4), n: 1 }, { ...one(d, 6, 70), n: 2 }, { ...one(d, 6, 78.04), n: 3 }, { ...one(d, 5), n: 4 }];
  assert.equal(bestCheck(list), 2); assert.equal(bestCheck(list.slice(0, 1)), 0); assert.equal(bestCheck([]), -1); assert.equal(bestCheck([list[1], { ...list[1], n: 9 }]), 1, 'of two equal ones the later');
  assert.equal(sayChecked(list[0]), '4 of 6 lines'); assert.equal(sayChecked(list[2]), 'Every line met · 78.0 points');
  assert.deepEqual([0, 59_000, 12 * 60_000, 3 * 3_600_000, 3 * 86_400_000].map((ms) => sayAgo(1e9, 1e9 + ms)), ['just now', '1 min ago', '12 min ago', '3 h ago', '3 days ago']);
});
