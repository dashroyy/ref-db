// The motor of the chief engineer beside the player's own (src/lib/game/chiefs.ts): only after the delivery, with the numbers that the debrief gives, and with every thing that was decided otherwise.
//   node --test tests/game-chiefs.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chiefOf } from '../src/lib/game/campaign.ts';
import { chiefFor, chiefsOf, otherwise, sayOtherwise } from '../src/lib/game/chiefs.ts';
import { burnBackOf } from '../src/lib/game/contract.ts';
import { sameDesign } from '../src/lib/game/link.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { changesOf, randomMotor, wordsOf } from '../src/lib/game/options.ts';
import { heightOf } from '../src/lib/game/view.ts';

test('nobody sees the motor of the chief engineer before a customer has taken a batch for that contract', () => {
  assert.deepEqual(chiefsOf([]), []); for (const m of MISSIONS) assert.equal(chiefFor(m.code, MISSIONS.filter((q) => q !== m).map((q) => ({ code: q.code }))), null, m.code);
  assert.equal(chiefFor('1042', [{ code: '1042' }]), null, 'an order that is not of the campaign has none');
  for (const m of MISSIONS) { const c = chiefFor(m.code, [{ code: m.code }]); assert.equal(c?.d, m.chief); assert.equal(c?.about, `contract ${m.n}, ${m.name}`); } assert.deepEqual(chiefsOf(MISSIONS).map((c) => c.code), MISSIONS.map((m) => m.code));
});

test('Compare has the price and the days that the page by the chief engineer gives', () => {
  for (const m of [MISSIONS[0], MISSIONS[6]]) { const c = chiefFor(m.code, [m])!, p = planOf(c.d, burnBackOf(c.d), termsOf(null, c.order)), side = chiefOf(m); assert.equal(p.cost, side.cost, m.code); assert.equal(Math.round(p.days), Math.round(side.days), m.code); }
});

test('what was decided otherwise: every change once, as the words have it, with units on both sides, and nothing between two that are the same', () => {
  for (const m of MISSIONS) {
    const q = otherwise(m.draft, m.chief), all = [...q.choices, ...q.sizes]; assert.equal(all.length, wordsOf(m.draft, m.chief).length, m.code); assert.ok(q.choices.every((c) => c.from && c.to && c.from !== c.to), m.code); assert.ok(all.length > 0, m.code);
    for (const s of q.sizes) if (/ mm$/.test(s.to)) assert.match(s.from, / mm$/, `${m.code}: ${s.what}`); assert.deepEqual(otherwise(m.chief, m.chief), { choices: [], sizes: [] });
  }
  let seed = 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 60; i++) { const a = randomMotor(r), b = randomMotor(r); assert.equal(changesOf(a, b).length === 0, sameDesign(a, b) || wordsOf(a, b).length === 0); }
  const one = { what: 'Wall', from: '', to: '' }; assert.equal(sayOtherwise({ choices: [one], sizes: [one, one] }), '1 choice and 2 sizes'); assert.equal(sayOtherwise({ choices: [], sizes: [one] }), '1 size'); assert.equal(sayOtherwise({ choices: [], sizes: [] }), 'nothing');
});

test('the two motors stand clear of each other in the picture', () => { for (const [a, b] of [[180, 180], [90, 400], [400, 90]]) assert.ok(heightOf(a, b) - (a + b) / 2 >= Math.max(a, b) / 4); });

test('the page asks the career before it shows the motor, in the report, in Compare and in 3D', () => {
  const read = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), 'utf8'), side = read('chiefside.ts'), page = read('looktest.ts');
  assert.match(side, /open\(code: string\) \{ const c = chiefFor\(code, hooks\.done\(\)\); if \(!c\) return;/); assert.match(side, /if \(!to\.won\) return/); assert.match(page, /chiefs: \(\) => chiefsOf\(board\.career\(\)\.done\)/); assert.match(page, /won: career\.done\.some\(\(q\) => q\.code === o\.code\)/);
});

test('an open line can be read on paper, and a size line comes back with its number', () => {
  const page = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'), dims = readFileSync(new URL('../src/game/dims.ts', import.meta.url), 'utf8');
  assert.ok(page.indexOf('.sheet .checks details[open] { background: none; }') > page.indexOf('.checks details[open] { background: #232425;'), 'the dark ground of an open line would hide the dark letters of a sheet'); assert.match(dims, /e\.text\.hidden = false; e\.lines\.style\.display = e\.heads\.style\.display = ''/);
});
