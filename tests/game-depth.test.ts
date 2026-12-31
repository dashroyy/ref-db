// The switch Simple | Expert of the Design pane: the table of what Simple shows, and that nothing gets lost by it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIELDS, LATER, OPENING, SANDBOX, review, setField, setPort } from '../src/lib/game/contract.ts';
import { FIRST, beyond, isFirst, lessonNeeds, orderNeeds, partsOf, setWords } from '../src/lib/game/depth.ts';
import { drawOrder } from '../src/lib/game/desk.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { CHOICES, atSize, choiceOf, choicesOf, nameOf, optionOf, randomMotor, readSize, sizesOf } from '../src/lib/game/options.ts';
import { readCode, startFor } from '../src/lib/game/orders.ts';

const lcg = (k: number) => () => (k = (Math.imul(k, 1664525) + 1013904223) >>> 0) / 2 ** 32, all = (d: MotorDesign) => partsOf('motor').flatMap((p) => sizesOf(p, d, true));

test('Simple shows few rows, each with one short line, and all of them are choices or sizes that exist', () => {
  const keys = new Set([...CHOICES.map((c) => c.key), ...FIELDS.map((f) => f.key), ...LATER.map((f) => f.key)]);
  for (const [k, line] of Object.entries(FIRST)) { assert.ok(keys.has(k), k); assert.ok(line.length > 20 && line.length <= 70 && line.endsWith('.'), `${k}: ${line.length}`); }
  for (const { v } of choiceOf('port').options) { const d = setPort(SANDBOX, v as 'star'), n = choicesFirst(d) + all(d).filter((f) => isFirst(f.key)).length + 1 /* the diameter */; assert.ok(n >= 10 && n <= 13, `${v}: ${n} rows`); if (v !== 'end') assert.ok(all(d).some((f) => isFirst(f.key) && optionOf(choiceOf('port'), d).sizes!.includes(f.key)), `${v} has no size in Simple`); }
});
const choicesFirst = (d: MotorDesign) => partsOf('motor').flatMap((p) => choicesOf(p, d)).filter((c) => isFirst(c.key)).length;

test('whatever a motor has set beyond Simple is named there, and nothing else is', () => {
  for (const d of [OPENING, ...['star', 'circular', 'end', 'rod', 'sticks', 'drawn'].map((k) => setPort(OPENING, k as 'star'))]) assert.deepEqual(setWords(beyond('motor', d, true), d), [], d.port.kind); // the first motor on the bench has nothing to declare
  const put = (o: Record<string, string>) => Object.entries(o).reduce((e, [k, v]) => choiceOf(k).set(e, v), setPort(OPENING, 'circular')), r = lcg(5); let named = 0;
  const plain = put({}), one: [MotorDesign, string][] = [[put({ insert: 'tungsten' }), 'Insert: Tungsten'], [put({ nozzles: '6' }), ''], [{ ...plain, segments: 3 }, 'Segments: 3'], [setField(plain, 'n', 0.5, true), 'Own numbers for the propellant'], [setField(plain, 'coneDeg', 12, true), 'Half-angle: 12°'], [setField({ ...plain, endInsulation: 9.6 }, 'endInsulation', 14, true), 'Thickness at the ends: 14 mm']];
  for (const [d, word] of one) assert.deepEqual(setWords(beyond('motor', d, true), d), word ? [word] : [], word);
  for (let i = 0; i < 300; i++) {
    const d = randomMotor(r), b = beyond('motor', d, true), words = setWords(b, d, (c) => c.key);
    for (const c of partsOf('motor').flatMap((p) => choicesOf(p, d))) { const said = words.includes(`${c.key}: ${nameOf(c, d)}`), usual = c.now(d) === c.now(setPort(OPENING, 'circular')); assert.equal(isFirst(c.key) || usual, !said, `${c.key} ${c.now(d)}`); if (said) named++; }
    if ((d.segments ?? 1) > 1) assert.ok(words.some((w) => w.startsWith('Segments')) , 'segments'); assert.equal(!!d.burn || !!d.mix, words.includes('Own numbers for the propellant'));
    const rows = all(d).map((f) => f.key), left = new Set(b.sizes.map((f) => f.key)); for (const k of rows) assert.ok(isFirst(k) !== left.has(k), `${k} is in both lists or in none`); assert.ok(b.set.sizes.every((f) => left.has(f.key)));
  } assert.ok(named > 500, `${named}`);
});

test('every lesson can be finished in Simple: what its answer changes has a row', () => {
  for (const l of LESSONS) {
    const needs = new Set(lessonNeeds(l)); for (const c of CHOICES) if (c.now(l.start) !== c.now(l.answer)) assert.ok(isFirst(c.key) || needs.has(c.key), `${l.key}: ${c.key}`);
    const was = new Map(all(l.start).map((f) => [f.key, readSize(l.start, f.key)])); for (const f of all(l.answer)) if (was.get(f.key) !== readSize(l.answer, f.key) && f.key !== 'endInsulation' && !(f.key === 'aftInsulation' && l.start.aftInsulation === undefined && l.answer.aftInsulation === undefined) /* they go along with the insulation */) assert.ok(isFirst(f.key) || needs.has(f.key), `${l.key}: ${f.key}`);
    if (l.start.endInsulation === undefined) assert.ok(!needs.has('endInsulation'), l.key); // it follows the insulation by itself
  }
  assert.deepEqual(lessonNeeds(LESSONS.find((l) => l.key === 'hot')!), []); assert.deepEqual(lessonNeeds(LESSONS.find((l) => l.key === 'segments')!).sort(), ['ends', 'segments']);
});

test('the orders can be met with the rows of Simple: a motor that passes each, with every hidden choice as the first draft has it', () => {
  // found by a search (sizeMotor with the shown choices of the rival, then a little more length, wall and liner as a player does it)
  const found = JSON.parse(readFileSync(new URL('./game-depth.json', import.meta.url), 'utf8')) as { code: string; design: MotorDesign }[]; assert.ok(MISSIONS.every((m) => found.some((f) => f.code === m.code)) && [1, 2, 3].every((n) => found.some((f) => f.code.startsWith(`${n}-`))));
  for (const { code, design: d } of found) { const c = readCode(code)!, o = drawOrder(c.level, c.seed).o, a = startFor(o), needs = new Set(orderNeeds(o)); for (const q of CHOICES) if (!isFirst(q.key) && !needs.has(q.key)) assert.equal(q.now(d), q.now(a), `${code}: ${q.key}`); const r = review(d, undefined, o); assert.ok(r.pass, `${code}: ${r.checks.filter((q) => !q.pass).map((q) => q.key)}`); }
});

test('the whole motor can go to another size, and then it still holds', () => {
  const only = setField(OPENING, 'caseOd', 40, true, true), whole = atSize(OPENING, 40); assert.ok(only.grainLength > 1.9 * whole.grainLength, `${only.grainLength} ${whole.grainLength}`); assert.ok(Math.abs(whole.grainLength / whole.caseOd - OPENING.grainLength / OPENING.caseOd) < 0.05);
});

test('a row that the player is changing stays among what is set, when its value comes back to the usual one', async () => {
  const { setField } = await import('../src/lib/game/contract.ts');
  const d = setField(setField(OPENING, 'insulation', 1.9, true), 'endInsulation', 3.5, true), keys = (m: typeof d, kept?: Set<string>) => beyond('insulation', m, false, new Set(['insulation']), kept).set.sizes.map((f) => f.key);
  assert.deepEqual(keys(d), ['endInsulation'], 'the ends are thinner than twice the thickness: that is set');
  // one press of + after another, as a newcomer made them: at 3.7 mm the ends are twice the thickness again
  const up = [3.6, 3.7, 3.8, 3.9, 4].map((v) => setField(d, 'endInsulation', v, true)); assert.deepEqual(up.map((m) => keys(m).length), [1, 0, 0, 0, 1], 'without a hand on it the row goes while the value is the usual one');
  for (const m of up) assert.deepEqual(keys(m, new Set(['endInsulation'])), ['endInsulation'], 'in the hand it stays');
  // the same for every size that Simple folds away, and for a choice at its plain option
  const all = beyond('motor', OPENING, true); assert.equal(all.set.sizes.length + all.set.choices.length, 0); const names = [...all.sizes.map((f) => f.key), ...all.choices.map((c) => c.key)], held = beyond('motor', OPENING, true, new Set(), new Set(names));
  assert.deepEqual(held.set.sizes.map((f) => f.key).sort(), all.sizes.map((f) => f.key).sort()); assert.deepEqual(held.set.choices.map((c) => c.key).sort(), all.choices.map((c) => c.key).sort());
  assert.deepEqual(beyond('motor', OPENING, true, new Set(), new Set(['no such row'])).set, all.set, 'a name that is no row adds nothing');
});
