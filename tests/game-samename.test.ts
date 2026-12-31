import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LINE_NAMES, SAME_NAME, SCORE_NAMES, sameName } from '../src/lib/game/linenames.ts';
import { decidedOf } from '../src/lib/game/decided.ts';
import { wordFor } from '../src/lib/game/words.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
test('one name for one thing: every engineer’s name of a number that a contract or the call also names, with the plain word that stands for it in Simple', () => {
  // the list, by quantity: the plain word, and the other names under which the same number stood
  const BY: Record<string, string[]> = { 'Total push': ['Impulse', 'Total impulse'], 'Highest pressure': ['Peak pressure'], 'Time of the push': ['Action time', 'Burn time'], 'Strength against bursting': ['Burst factor'], 'Rush at the start': ['Erosive start'] };
  assert.deepEqual(Object.fromEntries(Object.entries(BY).flatMap(([plain, all]) => all.map((t) => [t, plain]))), SAME_NAME); assert.equal(SAME_NAME.Impulse, LINE_NAMES.impulse.name); assert.equal(SAME_NAME['Burst factor'], LINE_NAMES.burst.name);
  for (const [term, plain] of Object.entries(SAME_NAME)) { assert.equal(sameName(term, true), plain); assert.equal(sameName(term, false), term, 'Expert keeps the engineer’s name'); assert.ok(wordFor(plain), `${plain} has a meaning to show`); }
  assert.equal(sameName('Total mass', true), 'Total mass'); assert.equal(sameName('Cost of one motor', true), 'Cost of one motor');
});
test('the four lines of the score have the names of the contract’s card in the strip, on the bench and in the report', () => {
  assert.deepEqual(SCORE_NAMES, { mass: 'weight', cost: 'cost', days: 'delivery', reliability: 'failures' });
  const line = (key: 'mass' | 'cost' | 'days' | 'reliability') => ({ key, name: '', yours: 1, rivals: 1, full: 1, said: { yours: '', rivals: '', full: '' }, points: key === 'days' ? 10 : 90, weight: 25, better: false, note: '' }), d = decidedOf({ state: 'accepted', lines: (['mass', 'cost', 'days', 'reliability'] as const).map(line), call: 100 } as never);
  assert.equal(d.what, 'the delivery'); assert.equal(d.word, 'Working days'); assert.match(src('lib/game/path.ts'), /const LEFT: Record<LineKey, string> = SCORE_NAMES;/); assert.match(src('lib/game/path.ts'), /days: 'Most points are still open in the delivery: each row shows its days\./);
});
test('in Simple the plain names stand from the first moment, before the switch has written itself on the page, and they follow the switch', () => {
  const depth = src('game/depth.ts'), look = src('game/looktest.ts'); assert.match(depth, /export const isSimple = \(\): boolean => \{ const d = document\.body\.dataset\.depth; if \(d\) return d === 'simple';/); assert.match(depth, /v === 'simple' \|\| \(v !== 'expert' && !PLAYED\.some\(/, 'by the rule of the switch itself: a browser that has played before begins in Expert');
  assert.match(look, /const simple_ = \(\) => isSimple\(\);/); assert.match(look, /const called = \(a: string\) => sameName\(a, simple_\(\)\);/); assert.match(look, /attributeFilter: \['data-depth'\]/, 'and the summary is written again when the switch is turned');
});
test('the places are wired: the motor summary and the strip over the rows, the firing, the motors of a batch and the form of the design helper', () => {
  const page = src('game/looktest.ts'); assert.match(page, /h\('dt', \{\}, called\(a\)\)/); assert.match(page, /told\.find\(\(q\) => q\[0\] === called\(name\)\)/); assert.match(page, /row\(sameName\('Impulse', simple_\(\)\)/); assert.match(src('game/rack.ts'), /cell\(sameName\('Impulse', simple\)/); assert.match(src('game/helper.ts'), /h\('span', \{\}, sameName\(name, document\.body\.dataset\.depth === 'simple'\)\)/);
});
test('the words that nobody introduced on the first contract: in Simple the plain name stands there, or the number waits in Expert', async () => {
  const { NO_RUSH } = await import('../src/lib/game/linenames.ts'), { NO_DELIVERY } = await import('../src/game/board.ts').catch(() => ({ NO_DELIVERY: null as null | { cell: string; why: string } })), page = src('pages/game/index.astro'), look = src('game/looktest.ts');
  assert.equal(sameName('Erosive start', true), 'Rush at the start'); assert.match(wordFor('Rush at the start')!, /Engineers call it an erosive start\.$/); assert.equal(NO_RUSH.plain, 'Without the rush at the start'); assert.match(look, /simple_\(\) \? NO_RUSH\.plain : NO_RUSH\.term/); assert.match(look, /const word = sameName\('Erosive start', simple_\(\)\)/);
  assert.match(page, /<div class="deep"><small>Hoop stress, MPa<\/small><span id="r-h"/, 'the stress round the case waits in Expert'); assert.match(page, /body\[data-depth='simple'\] \.deep \{ display: none; \}/);
  // “Failures: all of them” while a line is red: the cell says what it means
  const board = src('game/board.ts'); assert.match(board, /red && i === 3 \? h\('td', \{ className: 'none', title: NO_DELIVERY\.why \}, NO_DELIVERY\.cell\)/); assert.match(board, /cell: 'no delivery', why: 'A line of the contract is missed, so the customer takes none of these motors/); assert.match(src('game/panel.ts'), /!real && !!old, !\(real \?\? old\)\?\.pass\),/); void NO_DELIVERY;
});
test('the signposts: a row of the campaign says what its contract turns on, and “kept in this browser only” leads to “Save a copy”', async () => {
  const { ASK_COPY, KEPT_SAYS } = await import('../src/lib/game/schools.ts'), { DECISIONS } = await import('../src/lib/game/decided.ts'), { MISSIONS } = await import('../src/lib/game/missions.ts');
  assert.match(src('game/campaign.ts'), /h\('small', \{ className: 'turns' \}, `about \$\{DECISIONS\[m\.phase\]\?\.what \?\? 'its phase'\}`\)/); for (const m of MISSIONS) { const n = DECISIONS[m.phase].what.split(' ').length; assert.ok(n >= 3 && n <= 6, `${m.name}: ${DECISIONS[m.phase].what}`); }
  assert.equal(KEPT_SAYS.key, 'Settings has “Save a copy”'); assert.match(src('game/board.ts'), /new CustomEvent\(ASK_COPY, \{ bubbles: true \}\)/); assert.match(src('game/looktest.ts'), /document\.addEventListener\(ASK_COPY,/); assert.match(src('game/companyfile.ts'), /id: 'cf-save'/); assert.equal(ASK_COPY, 'refdb-copy');
});
