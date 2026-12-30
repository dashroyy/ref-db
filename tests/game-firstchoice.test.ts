// First choices that fit the contract: the design helper starts at what the contract counts most, and Compare starts beside the chief engineer's motor for the contract on the bench.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { besideFirst } from '../src/lib/game/chiefs.ts';
import { CONTRACT } from '../src/lib/game/contract.ts';
import { WANTS, wantOf } from '../src/lib/game/helper.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';

test('the helper starts “What matters most” at the line of the contract that counts most', () => {
  const w = (mass: number, cost: number, days: number, reliability: number) => ({ weights: { mass, cost, days, reliability }, extra: [] });
  assert.equal(wantOf(w(60, 10, 10, 20)), 'light'); assert.equal(wantOf(w(20, 30, 25, 25)), 'cheap'); assert.equal(wantOf(w(20, 20, 45, 15)), 'soon'); assert.equal(wantOf(w(20, 20, 20, 40)), 'sure'); assert.equal(wantOf(w(25, 25, 25, 25)), 'light', 'a tie: the first of them');
  assert.equal(wantOf({ ...w(20, 20, 45, 15), extra: [{ key: 'ash', limit: 6 }] } as never), 'smoke', 'a limit on smoke comes first, as it did');
  assert.equal(wantOf(CONTRACT), 'soon', 'the first contract counts the delivery most'); for (const m of MISSIONS) assert.ok(wantOf(m.order) in WANTS, m.code);
  const page = readFileSync(new URL('../src/game/helper.ts', import.meta.url), 'utf8'); assert.match(page, /const ofOrder = \(\): Ask => \(\{ \.\.\.askOfOrder\(hooks\.order\(\), hooks\.now\(\)\), want: wantOf\(hooks\.order\(\)\) \}\);/); assert.equal(page.split('askOfOrder(').length, 2, 'the form takes the numbers of a contract in one place');
});

test('Compare opens beside the chief engineer’s motor of the contract, unless the player has saved designs', () => {
  assert.deepEqual(besideFirst([], 'chief c-2', 'ready work', 4), ['chief c-2']); assert.deepEqual(besideFirst([], null, 'ready work', 4), ['ready work'], 'no such motor in the list: the usual one');
  assert.deepEqual(besideFirst(['a', 'b', 'c', 'd', 'e'], 'chief c-2', 'ready work', 4), ['b', 'c', 'd', 'e'], 'what the player saved comes first, the last ones'); assert.deepEqual(besideFirst(['a'], null, 'ready work', 4), ['a']);
  const page = readFileSync(new URL('../src/game/compare.ts', import.meta.url), 'utf8'); assert.match(page, /besideFirst\(shelf\.all\.map\(keyOf\), side && all\.some\(\(s\) => s\.key === chiefKey\(side!\.order\.code\)\) \? chiefKey\(side\.order\.code\) : null, 'ready work', MOST\)/);
});
