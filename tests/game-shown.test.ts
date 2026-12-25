// A change on the page is the difference of the two numbers beside it, as they are shown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { burnBackOf } from '../src/lib/game/contract.ts';
import { changeOf, choicesOf, planOf, pounds, sayStep, termsOf } from '../src/lib/game/making.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { riskOf } from '../src/lib/game/risk.ts';
import { apart, tens, tenths, wholes } from '../src/lib/game/shown.ts';

const num = (s: string) => (s === 'same' ? 0 : +s.replace(/[^\d−.]/g, '').replace('−', '-'));
test('the difference is that of the rounded numbers', () => { assert.equal(apart(228.6, 219.4, wholes), 10); assert.equal(apart(10074, 10066, tens), 0); assert.equal(apart(30.25, 30.14, tenths), +(+(30.25).toFixed(1) - 30.1).toFixed(6)); assert.equal(apart(5, 5, wholes), 0); });
test('Make: days and money beside each option fit the plan before and after it, and the days of a step fit its two dates', () => {
  let n = 0, near = 0; for (const m of MISSIONS) for (const d of [m.draft, m.chief]) {
    const bb = burnBackOf(d), t = termsOf(null, m.order), now = planOf(d, bb, t);
    for (const c of choicesOf(d)) for (const o of c.options) { if (o.chosen) continue; const to = planOf(o.design, bb, t), by = changeOf(now, to), at = `${m.code} ${o.name}`; n++; if (Math.round(to.days - now.days) !== Math.round(to.days) - Math.round(now.days)) near++; assert.equal(num(by.days), Math.round(to.days) - Math.round(now.days), at); assert.equal(num(by.cost), num(pounds(to.cost)) - num(pounds(now.cost)), at); }
    for (const s of now.slots) { const q = /day (\d+) to day (\d+), (\d+) day/.exec(sayStep(s))!; assert.equal(+q[3], +q[2] - +q[1], s.name); }
    const r = riskOf(d, bb, t); if (r?.fix) { const one = num(pounds(r.fix.p.cost)) - num(pounds(now.cost)); if (one > 0) assert.ok(r.text.includes(`(${pounds(one)} a motor)`), r.text); assert.equal(r.fix.days, Math.round(r.fix.p.days) - Math.round(now.days)); }
  }
  assert.ok(n > 150 && near > 20, `${near} of ${n} would have been off by one`);
});
