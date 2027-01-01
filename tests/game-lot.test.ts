import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { noncentralTCdf, normalQuantile, toleranceFactor } from '../src/lib/allowables.ts';
import { lowerBound, trialsNeeded } from '../src/lib/reliability.ts';
import { CONTRACT, batch, burnBackOf, type Shot } from '../src/lib/game/contract.ts';
import { fitLine, lineFactor, lotReport, lotRows } from '../src/lib/game/lot.ts';
import { oneIn } from '../src/lib/game/making.ts';

const near = (a: number, b: number, tol: number, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m}: ${a}, not ${b}`);
const page = (p: string) => existsSync(new URL(`../src/content/docs/${p}.mdx`, import.meta.url)), clean = (rows: unknown) => assert.doesNotMatch(JSON.stringify(rows), /NaN|undefined|Infinity|null/);
// °C, MPa, s, N·s: eight firings of the rival's motor, written down, so that a change of the firing model does not move the test
const FIRED: [number, number, number, number][] = [[44, 7.8065, 6.6952, 79089], [7, 7.1953, 7.2799, 78280], [-31, 6.7541, 7.6279, 77713], [31, 7.528, 6.9494, 78793], [-8, 7.1951, 7.2439, 78044], [54, 7.7783, 6.6756, 78656], [16, 7.5913, 6.9061, 78839], [-22, 6.9486, 7.5031, 77903]];
const shot = (end: Shot['end'], [tempC, peak, action, impulse] = FIRED[0], i = 0) => ({ i, tempC, end, ok: end === 'good', result: end === 'undelivered' ? null : { firing: { peak, action, impulse } } }) as unknown as Shot;
const ORDER = { impulse: 75e3, tCold: -40, tHot: 60 }, eight = FIRED.map((f, i) => shot('good', f, i));

test('what a number of firings shows', () => {
  for (const [n, R] of [[4, 0.5623], [8, 0.7499], [16, 0.866], [40, 0.9441], [144, 0.9841]]) near(lowerBound(n, 0, 0.9), R, 5e-5, `${n} firings`);
  assert.equal(trialsNeeded(0.99, 0.9), 230); assert.ok(lowerBound(388, 1, 0.9) >= 0.99 && lowerBound(387, 1, 0.9) < 0.99, 'with one failure it takes 388'); near(toleranceFactor(8, 0.99), 4.354, 1e-3, 'k of eight motors');
  const r = lotReport(eight, ORDER); assert.equal(r.needs, 230); near(r.shown, 0.7499, 5e-5); assert.deepEqual([r.fired, r.undelivered, r.held, r.lost], [8, 0, 8, 0]);
});

test('the line through a batch: the slope, the scatter and the value at 20 °C', () => {
  const { peak, time, impulse } = lotReport(eight, ORDER); near(100 * peak!.perK, 0.166, 5e-4, 'peak, %/K'); near(100 * peak!.u, 0.038, 5e-4, '± two standard errors'); near(100 * peak!.scatter, 1.54, 5e-3, 'scatter, %'); near(peak!.at(20), 7.447, 1e-3, 'MPa at 20 °C');
  near(100 * time!.perK, -0.159, 5e-4, 'action time, %/K'); near(100 * time!.scatter, 1.33, 5e-3, 'scatter, %'); near(100 * impulse!.scatter, 0.303, 1e-3, 'scatter of the impulse, %');
  const T = [-40, -10, 20, 60], f = fitLine(T, T.map((t) => 7 * Math.exp(0.002 * t))); near(f.perK, 0.002, 1e-12, 'a line that has no scatter'); near(f.scatter, 0, 1e-9); near(f.at(35), 7 * Math.exp(0.07), 1e-9); assert.ok(Number.isNaN(fitLine([20, 20, 20], [1, 2, 3]).perK), 'one temperature gives no slope');
});

test('the limits for the next motors: exact for a fitted line, and wider than those of a plain sample', () => {
  near(lineFactor(9, 1 / 8), (() => { let lo = 0, hi = 20; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (noncentralTCdf(m * Math.sqrt(8), 7, normalQuantile(0.99) * Math.sqrt(8)) < 0.95) lo = m; else hi = m; } return lo; })(), 1e-6, 'the formula'); near(lineFactor(9, 1 / 8), toleranceFactor(8, 0.99), 2e-3, 'with 7 degrees of freedom and h = 1/8 it is the factor of eight plain motors');
  const r = lotReport(eight, ORDER, 8.53), { push, load } = r; near(push!.plain, 4.354, 1e-3); near(push!.k, 5.06, 5e-3, 'k at −40 °C'); near(load!.k, 5.01, 5e-3, 'k at +60 °C'); near(push!.v, 76.48, 5e-3, 'kN·s at −40 °C'); assert.ok(push!.ok && push!.want === 75);
  near(r.impulse!.at(-40) * Math.exp(-push!.plain * r.impulse!.scatter), 76.65, 5e-3, 'with the plain factor'); near(load!.v, 8.598, 1e-3, 'MPa at +60 °C'); assert.ok(!load!.ok); assert.ok(lotReport(eight, ORDER, 8.7).load!.ok); assert.equal(lotReport(eight, ORDER).load, null, 'no pressure given, no limit');
});

test('95 of 100 such limits hold for 99% of the motors: 400 batches drawn on paper', () => {
  let s = 7; const u = () => ((s = (s * 48271) % 2147483647) / 2147483647), z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()); let good = 0, plain = 0; const N = 400, T = FIRED.map((f) => f[0]), truth = Math.exp(-normalQuantile(0.99) * 0.01), base = fitLine(T, T.map(() => 1)), k = lineFactor(8, base.lever(-40)), k0 = toleranceFactor(8, 0.99);
  for (let i = 0; i < N; i++) { const l = fitLine(T, T.map(() => Math.exp(0.01 * z()))); if (l.at(-40) * Math.exp(-k * l.scatter) <= truth) good++; if (l.at(-40) * Math.exp(-k0 * l.scatter) <= truth) plain++; }
  near(good / N, 0.95, 0.03, 'share of the batches whose limit holds'); assert.ok(plain < good, `the plain factor holds less often, ${plain} against ${good}`);
});

test('motors that were lost count against the lot, and those that never left the shop do not count', () => {
  const r = lotReport([...eight, shot('burst'), shot('undelivered'), shot('undelivered')], ORDER, 8.53); assert.deepEqual([r.fired, r.undelivered, r.held, r.lost], [9, 2, 8, 1]); assert.equal(r.by.burst, 1); near(r.shown, lowerBound(9, 1, 0.9), 1e-12); near(r.peak!.at(20), 7.447, 1e-3, 'a burst does not go into the line');
  const s = lotReport([...eight.slice(0, 7), shot('short', FIRED[7])], ORDER); assert.deepEqual([s.held, s.lost], [8, 1], 'a motor with too little impulse held'); const rows = lotRows(r, 0.014); clean(rows); assert.match(rows[0].say, /9 motors fired, 1 lost \(1 burst\)/); assert.match(rows[0].how.join(' '), /1 in 71/); assert.match(rows[0].how.join(' '), /2 motors did not leave the shop/);
});

test('what the plan expects reads the same here as in the plan', () => {
  // 1 ÷ 0.0036 is 278, and every other place of the game says 1 in 280
  for (const plan of [0.0036, 0.0136, 0.016, 0.0943]) assert.ok(lotRows(lotReport(eight, ORDER), plan)[0].how.join(' ').includes(oneIn(plan)), `${oneIn(plan)}: ${lotRows(lotReport(eight, ORDER), plan)[0].how.join(' ')}`);
});

test('with fewer than five motors that held there is the bound and no line', () => {
  const r = lotReport([...eight.slice(0, 4), shot('burned')], ORDER, 8.53); assert.equal(r.peak, null); assert.equal(r.push, null); assert.equal(r.load, null); const rows = lotRows(r); clean(rows); assert.equal(rows.length, 2); assert.match(rows[1].say, /Only 4 motors held/);
  const none = lotReport([shot('undelivered')], ORDER); assert.equal(none.shown, 0); clean(lotRows(none));
});

test('a batch of the game goes through, and the pages behind the rows exist', () => {
  const d = CONTRACT.rival.design, r = lotReport(batch(d, undefined, burnBackOf(d), CONTRACT), CONTRACT, 8.53), rows = lotRows(r, 0); clean(rows); assert.equal(r.fired, 80); assert.equal(rows.length, 6); for (const x of rows) assert.ok(page(x.page), x.page); assert.equal(new Set(rows.map((x) => x.key)).size, rows.length);
  assert.ok(100 * r.peak!.perK > 0.1 && 100 * r.peak!.perK < 0.3 && r.time!.perK < 0, 'the pressure sensitivity is that of the propellant, σ_p ÷ (1 − n)');
});

test('the lines of a batch are read inside the range that was fired', () => {
  assert.equal(lotReport(eight, ORDER).at, 20); assert.equal(lotReport(eight, { ...ORDER, tHot: -20 }).at, -20); assert.equal(lotReport(eight, { ...ORDER, tCold: 30 }).at, 30);
  const r = lotReport(eight, { ...ORDER, tHot: -20 }), said = JSON.stringify(lotRows(r)); assert.ok(said.includes(`On the line at −20 °C the peak is ${r.peak!.at(-20).toFixed(2)} MPa.`) && said.includes(`On the line at −20 °C the action time is ${r.time!.at(-20).toFixed(2)} s.`), said);
});
