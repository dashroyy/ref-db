import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NOTE_TALL, noPlace } from '../src/lib/game/awards.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
test('a notice never lies on what the player has just opened: where no place is free of it, it waits', () => {
  const tall = NOTE_TALL, desk = { h: 900, under: 141, tall, phone: false }, phone = { h: 844, under: 83, tall, phone: true };
  // the plain page, and a small window with room under it or over it: they come
  assert.equal(noPlace(desk), false); assert.equal(noPlace(phone), false); assert.equal(noPlace({ ...desk, win: { left: 490, top: 198, right: 1110, bottom: 702 } }), false); assert.equal(noPlace({ ...phone, win: { left: 12, top: 315, right: 378, bottom: 530 } }), false); assert.equal(noPlace({ ...phone, win: { left: 12, top: 440, right: 378, bottom: 800 } }), false, 'over it');
  // a window that fills the page: its lower corner lay on a key of the fly-off's card
  assert.equal(noPlace({ ...desk, win: { left: 240, top: 20, right: 1360, bottom: 880 } }), true); assert.equal(noPlace({ ...phone, win: { left: 12, top: 12, right: 378, bottom: 832 } }), true);
  // on a phone the list of Settings and a list of options take the place where the notices stand; on a wide screen they do not
  assert.equal(noPlace({ ...phone, settings: true }), true); assert.equal(noPlace({ ...phone, list: true }), true); assert.equal(noPlace({ ...desk, settings: true }), false); assert.equal(noPlace({ ...desk, list: true }), false);
  // more notices need more room
  const win = { left: 490, top: 150, right: 1110, bottom: 770 }; assert.equal(noPlace({ ...desk, win }), false); assert.equal(noPlace({ ...desk, win, tall: 2 * tall }), true);
});
test('the page asks before a notice comes and while one is up, and a press sends a notice away', () => {
  const page = src('game/awards.ts'); assert.match(page, /hotNow\(document\.body\.dataset, rack && \{ hidden: rack\.hidden, done: rack\.dataset\.done \}\) \|\| covered\(\);/); assert.match(page, /if \(up\.length && covered\(\)\) return pump\(\);/); assert.match(page, /box\.onclick = \(\) => drop\(box\);/); assert.match(src('pages/game/index.astro'), /\.aw-note \{ pointer-events: auto; cursor: pointer; \}/);
});
