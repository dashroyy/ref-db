// The failure investigations: is each file fair? The evidence has to name the cause, the wrong change taken back has to save the motor, none of the others may, and what the file says has to be what the model does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BLAMES, readFrom } from '../src/lib/game/cause.ts';
import { FAILURES, addDone, again, failureAt, fileOf, lessonAt, papersOf, readDone } from '../src/lib/game/failures.ts';
import { burnBackOf, readDesign } from '../src/lib/game/contract.ts';
import { LESSONS, seen } from '../src/lib/game/lessons.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';

const goals = (key: string, d: MotorDesign) => { const f = failureAt(key)!, bb = burnBackOf(d), s = seen(d, fire(d, { tempC: 20, holds: true }, bb), bb); return f.goals.map((g) => ({ g: g.label, now: g.now(s), ok: g.ok(s) })); };

test('six files, all four causes among them, and no key twice, not even that of a lesson', () => {
  assert.equal(FAILURES.length, 6); assert.deepEqual(new Set(FAILURES.map((f) => f.blame)), new Set(BLAMES.map((b) => b.key))); const keys = [...FAILURES, ...LESSONS].map((l) => l.key); assert.equal(new Set(keys).size, keys.length);
  for (const f of FAILURES) { assert.equal(lessonAt(f.key), f); assert.ok(existsSync(new URL(`../src/content/docs/${f.page}.mdx`, import.meta.url)), f.page); } assert.equal(lessonAt('throat'), LESSONS[0]); assert.equal(lessonAt('nonsense'), null); assert.equal(failureAt('throat'), null);
});
for (const f of FAILURES) test(`“${f.title}”: the evidence names the cause, and only the wrong change taken back saves the motor`, () => {
  const { shot, evidence, before } = fileOf(f); assert.ok(shot.result?.lost, 'it was lost'); assert.ok(evidence, 'the player can be asked'); assert.equal(readFrom(evidence), f.blame); assert.equal(before.length, f.no, 'the motors before it were good');
  assert.equal(f.changes.length, 4); assert.ok(f.changes.some((c) => c.key === f.wrong)); for (const c of f.changes) { const v = again(f, c); assert.equal(v.lost, c.key !== f.wrong, `${c.name}: ${v.say}`); assert.equal(!!c.after, c.key === f.wrong); assert.notEqual(c.say(v.d), c.say(f.start), c.name); assert.doesNotMatch(v.say, /NaN|undefined|null/); }
});
for (const f of FAILURES) test(`“${f.title}”: at the bench the motor misses a goal, the answer meets them all, and it survives being stored`, () => {
  const a = goals(f.key, f.start), b = goals(f.key, f.answer); assert.ok(a.some((g) => !g.ok), JSON.stringify(a)); assert.ok(b.every((g) => g.ok), JSON.stringify(b)); assert.ok([...a, ...b].every((g) => !/NaN|Infinity|undefined/.test(g.now + g.g)));
  for (const d of [f.start, f.answer]) assert.deepEqual(readDesign(JSON.parse(JSON.stringify(d))), readDesign(readDesign(d)));
});
test('the glass case has to stay: steel would be too heavy, and only more insulation gives too little impulse', () => {
  const f = failureAt('glass')!, back = again(f, f.changes.find((c) => c.key === 'case')!).d; assert.deepEqual(goals('glass', back).filter((g) => !g.ok).map((g) => g.g), ['Mass, loaded ≤ 29 kg']);
  assert.ok(goals('glass', { ...f.start, insulation: f.answer.insulation }).some((g) => !g.ok && /^Total push/.test(g.g)));
});
test('what the letters and the reasons say is what the model does', () => {
  const of = (k: string) => failureAt(k)!, kg = (d: MotorDesign) => { const b = burnBackOf(d); return massOf(d, fire(d, { tempC: 20, holds: true }, b).propMass).total; }, count: Record<number, string> = { ...['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], 119: 'hundred and nineteen', 114: 'hundred and fourteen', 118: 'hundred and eighteen' }; // since version 8 a batch of the studies has 120 motors, and so many more are left
  for (const [key, before, left] of [['rings', null, 119], ['films', 8, null], ['spot', 4, null], ['summer', 5, 114], ['glass', null, 118]] as const) { const f = of(key), text = f.letter.join(' ').toLowerCase(); if (before !== null) { assert.equal(f.no, before); assert.match(text, new RegExp(`${count[before]} (good|of these)`)); } if (left !== null) { assert.equal(f.order.qty - f.no - 1, left); assert.match(text, new RegExp(`${count[left]} motors|other ${count[left]}`)); } }
  const saved = kg(of('rings').answer) - kg(of('rings').start); assert.ok(saved > 0.05 && saved < 0.2, `the ends saved ${saved.toFixed(2)} kg`);
  const t = fileOf(of('bolts')).evidence.broke!.t; assert.ok(t > 3.5 && t < 4.5, `four seconds: ${t}`);
  const hot = of('summer'), { before, shot } = fileOf(hot), b = burnBackOf(hot.start), peak = (tempC: number) => fire(hot.start, { tempC, holds: true }, b).peak; assert.ok(Math.max(...before) < 35 && shot.tempC > 50); assert.ok(Math.abs(peak(60) / peak(20) - 1.125) < 0.02, `an eighth more: ${peak(60) / peak(20)}`); assert.ok(peak(20) < fire(hot.start, { tempC: 20, holds: true }, b).burstPressure);
  assert.match(again(of('films'), of('films').changes.find((c) => c.key === 'look')!).say, /The shop has a new note: “A flaw in the seam, 1\.\d+ mm deep/); assert.match(again(of('spot'), of('spot').changes.find((c) => c.key === 'charge')!).say, /come away from the case/);
});
test('the texts: units, no names of ours, nobody hurt, and the papers are whole', () => {
  for (const f of FAILURES) { const all = [f.title, f.client, f.from, ...f.letter, f.task, f.hint, f.why, ...f.changes.flatMap((c) => [c.name, c.why, c.after])].join(' '); assert.doesNotMatch(all, /!|\bwounded|killed|injur|undefined|NaN/); for (const s of [...f.letter, f.task, f.hint, f.why]) assert.match(s, /[.?]$/); for (const [a, b] of papersOf(f)) assert.ok(a && b && !/undefined|NaN/.test(b), `${a}: ${b}`); }
  // the letter and the reasons do not give the cause away before it is asked for
  for (const f of FAILURES) assert.doesNotMatch(f.letter.join(' '), /insulation|bolt|weld|bond|borescope|ultrasonic|pressure|wall/i, f.key);
});
test('the files that are closed are kept, and any nonsense is read as none', () => { assert.deepEqual(readDone(null), []); assert.deepEqual(readDone('{"a":1}'), []); assert.deepEqual(readDone('[1,"x","bolts"]'), ['bolts']); assert.deepEqual(addDone(['bolts'], 'rings'), ['rings', 'bolts']); assert.deepEqual(addDone(['bolts'], 'bolts'), ['bolts']); });
