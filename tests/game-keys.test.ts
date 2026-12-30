import test from 'node:test';
import assert from 'node:assert/strict';
import { KEYS, keyAct, tabStep } from '../src/lib/game/keys.ts';

const page = { typing: false, mods: false, window: false, board: false };
test('a plain key opens its window on the page, and nothing while a text is typed, with Ctrl, or on a drawing board', () => {
  assert.deepEqual(['c', 'C', 'l', 'g', 'h', '?'].map((k) => keyAct(k, page)), ['contracts', 'contracts', 'learn', 'guide', 'history', 'keys']);
  for (const at of [{ ...page, typing: true }, { ...page, mods: true }, { ...page, window: true, board: true }]) for (const k of ['c', 'l', 'g', 'h', '?', '[', ']']) assert.equal(keyAct(k, at), null, `${k} ${JSON.stringify(at)}`);
  // the keys that the page had before stay with their owners
  for (const k of ['1', '2', '3', ' ', '/', '0', '+', '-', 'ArrowUp', 'z', 's', 'Enter', 'Escape']) assert.equal(keyAct(k, page), null, k);
});
test('in a window only the tab keys act: a letter opens no second window over the first', () => {
  const win = { ...page, window: true }; assert.equal(keyAct('[', win), 'tab-before'); assert.equal(keyAct(']', win), 'tab-after'); for (const k of ['c', 'l', 'g', 'h', '?']) assert.equal(keyAct(k, win), null, k);
  assert.equal(keyAct('[', page), null); assert.equal(keyAct(']', page), null);
  assert.deepEqual([tabStep(3, 0, 1), tabStep(3, 2, 1), tabStep(3, 0, -1), tabStep(3, -1, 1), tabStep(0, 0, 1), tabStep(1, 0, -1)], [1, 0, 2, 1, -1, 0]);
});
test('the card of keys names every key that acts, each once', () => {
  const all = KEYS.flatMap((g) => g.rows.map((r) => r[0])); assert.equal(new Set(all).size, all.length); for (const k of ['C', 'L', 'G', 'H', '?', '[ and ]', 'Ctrl + S', 'Ctrl + Z', '/', '1, 2, 3', 'Space']) assert.ok(all.includes(k), k);
  for (const g of KEYS) for (const [k, does] of g.rows) { assert.ok(k.length <= 16 && does.length <= 48, `${k}: ${does}`); assert.ok(!/[.]$/.test(does), does); }
});
