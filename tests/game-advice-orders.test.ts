// "How can I meet it?" on thirty generated orders with their first drafts, ten of each level. Every advice for one missed line of each is held against the check, and all kinds of lines have their turn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { review, toContract } from '../src/lib/game/contract.ts';
import { drawOrder } from '../src/lib/game/desk.ts';
import { startFor, type Level } from '../src/lib/game/orders.ts';
import { answerTo, sameNumbers } from './game-advised.ts';

/** Level, seed, the number of the draw that gave the order (so that only that one is made again), and the line. */
const ORDERS: [Level, number, number, string][] = [
  [1, 5002, 7, 'burst'], [2, 5003, 5, 'impulse'], [3, 5004, 3, 'tail'], [1, 5139, 2, 'heat'], [2, 5140, 4, 'impulse'], [3, 5141, 4, 'ash'], [1, 5276, 1, 'burst'], [2, 5277, 1, 'heat'], [3, 5278, 9, 'burnMin'], [1, 5413, 1, 'burnMax'],
  [2, 5414, 3, 'burnMin'], [3, 5415, 1, 'wear'], [1, 5550, 13, 'burst'], [2, 5551, 5, 'skin'], [3, 5552, 5, 'length'], [1, 5687, 3, 'impulse'], [2, 5688, 1, 'ash'], [3, 5689, 1, 'boost'], [1, 5824, 2, 'heat'], [2, 5825, 1, 'burst'],
  [3, 5826, 6, 'impulse'], [1, 5961, 2, 'heat'], [2, 5962, 7, 'impulse'], [3, 5963, 5, 'length'], [1, 6098, 1, 'burnMax'], [2, 6099, 9, 'wear'], [3, 6100, 2, 'burnMax'], [1, 6235, 3, 'ash'], [2, 6236, 15, 'burst'], [3, 6237, 3, 'wear'],
];
const said = { list: 0, near: 0, burst: 0, none: 0 };
ORDERS.forEach(([level, seed, draw, key], i) => test(`level ${level}, order ${seed}: ${key}`, () => {
  const { o } = drawOrder(level, seed, draw), d = toContract(startFor(o), o).design, missed = review(d, undefined, o).checks.filter((c) => !c.pass).map((c) => c.key); assert.ok(missed.length, 'a first draft misses something'); sameNumbers(d, o);
  let asked = 0; /* every third search is broken off early */ const f = answerTo(d, o, missed.includes(key) ? key : missed[0], i % 3 === 2 ? () => ++asked > 30 : undefined); said[f.burst ? 'burst' : f.list.length ? 'list' : f.near ? 'near' : 'none']++;
}));
test('most lines have an answer that meets them', () => { assert.ok(said.list >= 20, JSON.stringify(said)); assert.ok(said.none <= 2, JSON.stringify(said)); });
