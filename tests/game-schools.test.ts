import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DECISIONS } from '../src/lib/game/decided.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { ASK_CAMPAIGN, ASK_LESSON, MINUTES, PRACTISE, customerOf, mapOf, practiceOf } from '../src/lib/game/schools.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
test('each decision of the campaign has its lesson where there is one, and the lesson knows its contract', () => {
  for (const [phase, key] of Object.entries(PRACTISE)) { assert.ok(MISSIONS.some((m) => m.phase === phase), phase); assert.ok(LESSONS.some((l) => l.key === key), key); } assert.equal(new Set(Object.values(PRACTISE)).size, Object.keys(PRACTISE).length, 'no lesson stands for two contracts');
  assert.deepEqual(MISSIONS.map((m) => practiceOf(m)?.lesson.key ?? '-'), ['metal', 'port', 'seam', '-', 'hot', 'exponent', 'notool', 'checks', 'whole']);
  const p = practiceOf(MISSIONS[0])!; assert.equal(p.n, 5); assert.equal(p.says, `lesson 5, Strength for its weight (about ${MINUTES} minutes)`); assert.equal(customerOf('metal')!.code, 'c-1'); assert.equal(customerOf('whole')!.code, 'c-9'); assert.equal(customerOf('throat'), null);
  // a decision that is made on Make is practised in a lesson of Make, and one of the motor in a lesson at the bench
  for (const m of MISSIONS) { const q = practiceOf(m); if (q) assert.equal(!!q.lesson.make, !!DECISIONS[m.phase].make, `${m.name}: ${q.lesson.title}`); }
});
test('Learn opens with the nine decisions, each with its lesson and a tick where that is done', () => {
  const map = mapOf(['metal', 'throat']); assert.equal(map.length, 9); assert.deepEqual(map.map((q) => q.done), [true, false, false, false, false, false, false, false, false]); assert.equal(map[0].what, 'the material of the case'); assert.equal(map[3].lesson, null); assert.equal(map[3].n, 0);
  for (const q of map) { assert.equal(q.what, DECISIONS[q.m.phase].what); if (q.lesson) assert.equal(LESSONS[q.n - 1], q.lesson); }
});
test('the links are wired: the card of the campaign asks for its lesson, the finished lesson for the campaign, and the page answers both', () => {
  assert.match(src('game/campaign.ts'), /\.\.\.practise\(m\), reads\('Read first'/, 'Practise first stands before Read first'); assert.match(src('game/campaign.ts'), /new CustomEvent\(ASK_LESSON, \{ detail: p\.lesson\.key, bubbles: true \}\)/); assert.match(src('game/panel.ts'), /new CustomEvent\(ASK_CAMPAIGN, \{ bubbles: true \}\)/);
  const page = src('game/looktest.ts'); assert.match(page, /document\.addEventListener\(ASK_LESSON,/); assert.match(page, /document\.addEventListener\(ASK_CAMPAIGN, \(\) => board\.open\('campaign'\)\)/); assert.notEqual(ASK_LESSON, ASK_CAMPAIGN); assert.match(src('game/learn.ts'), /mapOf\(done\)/);
});
