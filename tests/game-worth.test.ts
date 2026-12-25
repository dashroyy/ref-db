// The points beside an option are those of the score: the same as the bid of that very motor would bring, and they fit the number on the card.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bidOf, burnBackOf, review } from '../src/lib/game/contract.ts';
import { choicesOf, planOf, termsOf } from '../src/lib/game/making.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { MISSIONS, missionOf } from '../src/lib/game/missions.ts';
import { offered, choiceOf } from '../src/lib/game/options.ts';
import { CALL_SHARE, compare, scoreOf, weighed } from '../src/lib/game/score.ts';
import { factsOf, linesFor, swap } from '../src/lib/game/swap.ts';
import { bidFrom, breaks, points, sayWorth, worthOf } from '../src/lib/game/worth.ts';

const near = (a: number, b: number, e: number, s: string) => assert.ok(Math.abs(a - b) <= e, `${s}: ${a} and ${b}`);
test('beside the options of a list stand the points that the motor with that option would have on the card', () => {
  const m = missionOf('c-1')!, o = m.order, d = m.chief, t = termsOf(null, o), of = (e: typeof d) => { const f = factsOf(e, 32); return bidFrom(f.mass, planOf(e, f.bb, t)); }, now = of(d); let n = 0;
  near(worthOf(o, now), (1 - CALL_SHARE) * weighed(compare(o, bidOf(d, o))), 0.05, 'now');
  for (const key of ['caseMat', 'closureMat', 'insert']) for (const { option, no } of offered(choiceOf(key), d, o)) { if (no) continue; const e = swap(d, choiceOf(key), option.v, true, 32).design, a = of(e), b = bidOf(e, o); n++; near(a.mass, b.mass, 0.051, option.v); near(worthOf(o, a), (1 - CALL_SHARE) * weighed(compare(o, b)), 0.11, option.v); }
  assert.ok(n > 12, String(n));
});
test('on Make the points of each option are those of its own bid', () => {
  const m = missionOf('c-3')!, o = m.order, d = m.chief, bb = burnBackOf(d), t = termsOf(null, o), { charge } = bidOf(d, o, bb).basis; for (const c of choicesOf(d)) for (const q of c.options) near(worthOf(o, bidFrom(massOf(q.design, charge).total, planOf(q.design, bb, t))), (1 - CALL_SHARE) * weighed(compare(o, bidOf(q.design, o, bb))), 1e-9, q.name);
});
test('the change is that of the two numbers as they are shown, and the sentence names what it comes from', () => {
  const o = missionOf('c-1')!.order, now = { mass: 36.6, cost: 14150, days: 90, lost: 0.01 };
  const lighter = sayWorth(o, now, { ...now, mass: 32.4, days: 116 }); assert.match(lighter.short, /^\+\d+\.\d points$/); assert.match(lighter.text, /more than now: more for the mass, less for the days\.$/); assert.equal(sayWorth(o, now, now).short, 'same points'); assert.match(sayWorth(o, now, now).text, /as now\.$/);
  for (let i = 0; i < 300; i++) { const to = { mass: 28 + (i % 17), cost: 12000 + 37 * i, days: 80 + ((i * 7) % 60), lost: 0.001 * (i % 30) }, s = sayWorth(o, now, to), num = (q: string) => +(/([\d.]+) points/.exec(q) ?? [0, 0])[1]; assert.equal(s.by, +(num(points(worthOf(o, to))) - num(points(worthOf(o, now)))).toFixed(1)); assert.equal(s.short.startsWith('−'), s.by < 0); }
});
test('an option with which a line would be missed has no points', () => {
  const m = missionOf('c-9')!, r = review(m.draft, undefined, m.order), good = linesFor(m.chief, m.order); assert.equal(breaks(r), `breaks ${r.checks.filter((c) => !c.pass).length} lines`); assert.equal(breaks(good), null); assert.equal(scoreOf(m.order, m.draft, null).total, 0, 'and the score gives it none'); assert.ok(MISSIONS.length === 9);
});

test('the plan of Make is that of the bid, whichever option was worked out first', () => {
  const m = missionOf('c-3')!, o = m.order, d = m.draft, bb = burnBackOf(d), t = termsOf(null, o); for (const q of choicesOf(d)[0].options) { const p = planOf(q.design, bb, t), b = bidOf(q.design, o, bb); assert.equal(p.cost, b.cost, q.name); assert.equal(p.days, b.days, q.name); }
});

test('the wall on Make is drawn also when a list has tried many motors since', () => { assert.doesNotMatch(readFileSync(new URL('../src/game/makepage.ts', import.meta.url), 'utf8'), /knownSound/, 'only the last few are remembered, so the page asks for it to be worked out'); });
