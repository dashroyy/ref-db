import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LINE_NAMES, SAME_NAME, SCORE_NAMES, sameName } from '../src/lib/game/linenames.ts';
import { decidedOf } from '../src/lib/game/decided.ts';
import { wordFor } from '../src/lib/game/words.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
test('one name for one thing: every engineer’s name of a number that a contract or the call also names, with the plain word that stands for it in Simple', () => {
  // the list, by quantity: the plain word, and the other names under which the same number stood
  const BY: Record<string, string[]> = { 'Total push': ['Impulse', 'Total impulse'], 'Highest pressure': ['Peak pressure'], 'Time of the push': ['Action time', 'Burn time'], 'Strength against bursting': ['Burst factor'] };
  assert.deepEqual(Object.fromEntries(Object.entries(BY).flatMap(([plain, all]) => all.map((t) => [t, plain]))), SAME_NAME); assert.equal(SAME_NAME.Impulse, LINE_NAMES.impulse.name); assert.equal(SAME_NAME['Burst factor'], LINE_NAMES.burst.name);
  for (const [term, plain] of Object.entries(SAME_NAME)) { assert.equal(sameName(term, true), plain); assert.equal(sameName(term, false), term, 'Expert keeps the engineer’s name'); assert.ok(wordFor(plain), `${plain} has a meaning to show`); }
  assert.equal(sameName('Total mass', true), 'Total mass'); assert.equal(sameName('Cost of one motor', true), 'Cost of one motor');
});
test('the four lines of the score have the names of the contract’s card in the strip, on the bench and in the report', () => {
  assert.deepEqual(SCORE_NAMES, { mass: 'weight', cost: 'cost', days: 'delivery', reliability: 'failures' });
  const line = (key: 'mass' | 'cost' | 'days' | 'reliability') => ({ key, name: '', yours: 1, rivals: 1, full: 1, said: { yours: '', rivals: '', full: '' }, points: key === 'days' ? 10 : 90, weight: 25, better: false, note: '' }), d = decidedOf({ state: 'accepted', lines: (['mass', 'cost', 'days', 'reliability'] as const).map(line), call: 100 } as never);
  assert.equal(d.what, 'the delivery'); assert.equal(d.word, 'Working days'); assert.match(src('lib/game/path.ts'), /const LEFT: Record<LineKey, string> = SCORE_NAMES;/); assert.match(src('lib/game/path.ts'), /days: 'Most points are still open in the delivery: each row shows its days\./);
});
test('the places are wired: the motor summary and the strip over the rows, the firing, the motors of a batch and the form of the design helper', () => {
  const page = src('game/looktest.ts'); assert.match(page, /h\('dt', \{\}, called\(a\)\)/); assert.match(page, /told\.find\(\(q\) => q\[0\] === called\(name\)\)/); assert.match(page, /row\(sameName\('Impulse', simple_\(\)\)/); assert.match(src('game/rack.ts'), /cell\(sameName\('Impulse', simple\)/); assert.match(src('game/helper.ts'), /h\('span', \{\}, sameName\(name, document\.body\.dataset\.depth === 'simple'\)\)/);
});
