// The motor over temperature: are its values and its limits those of the order, and does the sentence say what the firings show?
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT, SANDBOX, burnBackOf, review, type Order } from '../src/lib/game/contract.ts';
import { PROPELLANTS } from '../src/lib/game/stock.ts';
import { QUANTITIES, burstLine, digitsFor, keeps, limitsOf, spreadOf, stepAt, tempsOf, viewOf, type Limit } from '../src/lib/game/sweep.ts';

const near = (a: number, b: number, tol: number, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a}, not ${b}`), bb = burnBackOf(SANDBOX), swept = (d = SANDBOX, o: Pick<Order, 'tCold' | 'tHot'> = CONTRACT, b = burnBackOf(d)) => tempsOf(o).map((t) => stepAt(d, b, t));

test('the temperatures have both ends and +20 °C, and no step is crowded', () => {
  for (const [tCold, tHot] of [[-40, 60], [-54, 71], [-31, 44], [-23, 62], [0, 40]]) {
    const T = tempsOf({ tCold, tHot }); assert.equal(T[0], tCold); assert.equal(T[T.length - 1], tHot); assert.ok(T.includes(20), `${T}`); T.slice(1).forEach((t, i) => assert.ok(t - T[i] >= 3 && t - T[i] < 8, `${T[i]} to ${t} °C`));
  }
});

test('the values are those of the check, and so are the limits', () => {
  const o: Order = { ...CONTRACT, extra: [{ key: 'burnMin', limit: 6.5 }, { key: 'burnMax', limit: 6.9 }] }; let failed = 0;
  for (const wall of [0.9, 0.94, 0.955, 0.965, 0.98, 1.2]) for (const throatD of [41.5, 42.9, 44.5]) {
    const d = { ...SANDBOX, wall, throatD }, b = burnBackOf(d), r = review(d, b, o), l = limitsOf(d, b, o), of = (key: string) => r.checks.find((c) => c.key === key)!, [cold, mid, hot] = [o.tCold, 20, o.tHot].map((t) => stepAt(d, b, t)), limit = (key: Limit['key'], side: Limit['side']) => l.find((q) => q.key === key && q.side === side)!;
    if (!hot.burst) assert.equal(hot.peak, r.hot.peak); assert.equal(keeps(hot, limit('peak', 'most')), of('burst').pass, `burst factor, ${wall} mm, ${throatD} mm: ${of('burst').value}`); assert.equal(keeps(cold, limit('impulse', 'least')) && keeps(hot, limit('impulse', 'least')), of('impulse').pass, 'impulse');
    assert.equal(keeps(mid, limit('time', 'least')), of('burnMin').pass, `${throatD} mm: ${mid.time} s`); assert.equal(keeps(mid, limit('time', 'most')), of('burnMax').pass); assert.ok(keeps(cold, limit('time', 'most')), 'a limit at +20 °C says nothing about the cold motor'); failed += r.checks.filter((c) => ['burst', 'burnMin', 'burnMax'].includes(c.key) && !c.pass).length;
  }
  assert.ok(failed > 5, `both sides of the limits were tried, ${failed} lines failed`);
});

test('the propellant sets the spread: σp ÷ (1 − n), whatever the size of the motor', () => {
  for (const d of [SANDBOX, { ...SANDBOX, throatD: 48, exitD: 130 }, { ...SANDBOX, propellant: 'd' as const }]) {
    const s = swept(d), q = spreadOf(d, s), p = PROPELLANTS[(d as { propellant?: string }).propellant ?? 'a']; near(q.pi, p.sigmaP / (1 - p.n), 1e-12); near(q.seen / q.pi, 1, 0.06, 'what the firings show against the formula'); assert.ok(Math.abs(q.share.impulse) < 0.04 && q.share.time < 0 && q.share.peak > 0);
    near(s[s.length - 1].peak / s[0].peak, 1 + q.share.peak, 1e-12); assert.ok(q.words.includes(`${(100 * p.sigmaP).toFixed(2)}% for each K`) && q.words.includes(`${(100 * q.pi).toFixed(2)}%, so the peak is ${(100 * q.share.peak).toFixed(0)}% higher at +60 °C than at −40 °C`), q.words); assert.equal(q.bursts, '');
  }
});

test('a motor that bursts on a hot day', () => {
  const d = { ...SANDBOX, wall: 0.6 }, b = burnBackOf(d), s = swept(d), first = s.find((q) => q.burst)!, l = burstLine(d, b, CONTRACT); assert.ok(first && !s[0].burst); assert.equal(spreadOf(d, s).bursts, `The motor bursts from ${first.tempC > 0 ? '+' : first.tempC < 0 ? '−' : ''}${Math.abs(first.tempC)} °C up.`); assert.ok(Number.isNaN(first.thrust) && Number.isNaN(first.time) && Number.isNaN(first.impulse));
  near(first.peak, l.v, 0.02 * l.v, 'it bursts at the pressure of its line'); assert.ok(!keeps(first, l) || first.peak >= 0.98 * l.v); assert.equal(spreadOf(d, s.filter((q) => q.burst)).bursts, 'The motor bursts at every temperature of this range.'); assert.doesNotMatch(spreadOf(d, s).words + spreadOf(d, s).bursts, /NaN|undefined/);
});

test('the four charts span the same shares, and a limit that is far away does not squeeze them', () => {
  const s = swept(), l = limitsOf(SANDBOX, bb, CONTRACT), v = viewOf(s, l), far: Limit = { ...l[0], v: 3 * l[0].v }; for (const { key } of QUANTITIES) for (const q of s) { const x = q[key] / v.base[key] - 1; assert.ok(x > v.lo && x < v.hi, `${key} at ${q.tempC} °C`); }
  for (const q of l) { const x = q.v / v.base[q.key] - 1; assert.ok(x > v.lo && x < v.hi, q.name); } assert.ok(viewOf(s, [far]).hi < 0.4); assert.equal(viewOf(s, [far]).hi, viewOf(s, []).hi); assert.ok(viewOf(s, l).hi > viewOf(s, []).hi);
  assert.deepEqual([0.394, 8.4, 78.5, 123.1, 4500, NaN].map(digitsFor), [3, 2, 2, 1, 0, 0]);
});
