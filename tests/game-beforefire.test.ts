// The warning before the first firing of an order, and the last words of the lesson that puts everything together.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mayFire, warnOf } from '../src/lib/game/beforefire.ts';
import { burnBackOf, review } from '../src/lib/game/contract.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { startFor } from '../src/lib/game/orders.ts';

test('a design that misses a line is not fired at the first press while the call is open, and any other is', () => {
  assert.equal(mayFire({ locked: false, missed: 2, asked: false }), false); assert.equal(mayFire({ locked: false, missed: 2, asked: true }), true, 'the second press fires: a warning, not a gate');
  assert.equal(mayFire({ locked: false, missed: 0, asked: false }), true, 'nothing to warn of'); assert.equal(mayFire({ locked: true, missed: 2, asked: false }), true, 'the call is spent already: nothing is lost by firing');
});

test('the warning counts the lines, says what is lost, and the button says what the next press does', () => {
  let seen = 0; for (const { order: o } of MISSIONS) {
    const d = startFor(o), r = review(d, burnBackOf(d), o), miss = r.checks.filter((c) => !c.pass), w = warnOf(miss, r.checks.length); if (!miss.length) { assert.equal(w, null, o.code); continue; } seen++;
    assert.equal(w!.title, `This design misses ${miss.length} of ${r.checks.length} lines`, o.code); assert.match(w!.text, /locks your call/); assert.match(w!.text, /No batch can be delivered/); assert.doesNotMatch(w!.text, /Press again/);
    const then = warnOf(miss, r.checks.length, true)!; assert.match(then.text, /Press again to fire it all the same\.$/); assert.notEqual(then.fire, w!.fire);
  }
  assert.ok(seen >= 3, `${seen} first drafts that miss a line`); assert.match(warnOf(null, 0)!.title, /not checked yet/);
  for (const w of [warnOf(null, 0)!, warnOf([{ label: 'Mass' }], 7)!, warnOf([{ label: 'Mass' }], 7, true)!]) assert.doesNotMatch(Object.values(w).join(' '), /!/);
});

test('the lesson "whole" does not say that it is the last one: what it promises comes after it', () => {
  const at = LESSONS.findIndex((l) => l.key === 'whole'), after = LESSONS.slice(at + 1), why = LESSONS[at].why, keys = after.map((l) => l.key); assert.ok(after.length);
  assert.doesNotMatch(why, /You are ready for the contract\./); assert.match(why, /The lessons after this one/);
  const said: [RegExp, string][] = [[/a bigger motor/, 'size'], [/two levels of thrust/, 'levels'], [/a long burn/, 'endburner'], [/little room/, 'cluster'], [/thin air/, 'thinair'], [/a date to keep/, 'dates']]; for (const [words, key] of said) { assert.match(why, words); assert.ok(keys.includes(key), `${key} comes after it`); }
});
