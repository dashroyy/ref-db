import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pressureSensitivity } from '../src/lib/ballistics.ts';
import { bandsSvg } from '../src/lib/bands.ts';
import { EXAMPLE_FIRED, EXAMPLE_FIRING, reduceFiring, rss as sameRss, syntheticFiring, type SyntheticInputs } from '../src/lib/firing.ts';
import { CAUSES, EXAMPLE_CHECK as E, REAL_MOTORS, RESULTS, agrees, checkFiring, findingsOf, nextMotor, powers, rss, spreadOf, type Cause, type Check, type Result } from '../src/lib/spread.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const page = readFileSync(new URL('../src/content/docs/verify/static-firing.mdx', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), calc = readFileSync(new URL('../src/components/PredictionCalc.astro', import.meta.url), 'utf8');

/** One motor from the balance of its gas: the pressure where the gas made is the gas that leaves, found by halving, then the rest. */
const motor = (n: number, q: Partial<Record<Cause, number>> = {}): Result => {
  const a = 4 * (q.rate ?? 1), m = 100 * (q.mass ?? 1), At = 1.6e-3 * (q.throat ?? 1), c = 1500 * (q.cStar ?? 1), CF = 1.5 * (q.cF ?? 1), web = 90; let lo = 1e-6, hi = 1e6;
  for (let i = 0; i < 200; i++) { const p = Math.sqrt(lo * hi); if ((m / web) * a * p ** n > (p * 1e6 * At) / c) lo = p; else hi = p; } // kg/s: the mass over the web gives ρ·A_b
  const p = lo, t = web / (a * p ** n), F = (CF * p * 1e6 * At) / 1000; return { p, t, F, J: p * t, I: F * t };
};
const checked = (q: Partial<Record<Cause, number>>, more: Partial<Check> = {}) => { const n = E.n; return checkFiring({ ...E, predicted: motor(n), measured: motor(n, q), ...more }); };

test('the table of the page: 1% more of an input moves the results as the balance of the gas says', () => {
  for (const n of [0, 0.2, 0.35, 0.6, 0.8]) { const base = motor(n), table = powers(n); for (const c of CAUSES) { const up = motor(n, { [c]: 1.0001 }); for (const r of RESULTS) close(Math.log(up[r] / base[r]) / Math.log(1.0001), table[c][r], 1e-4, `n ${n}, ${c}, ${r}`); } }
  close(powers(0.35).rate.p, pressureSensitivity(0.35), 1e-12); const row = (c: Cause) => RESULTS.map((r) => powers(0.35)[c][r]).map((v) => (v === 0 ? '0' : `${v < 0 ? '−' : '+'}${+Math.abs(v).toFixed(2)}%`)).join(' | ');
  for (const [name, c] of [['Burn-rate coefficient $a$', 'rate'], ['Propellant mass $m_p$, or $c^*$', 'mass'], ['Propellant mass $m_p$, or $c^*$', 'cStar'], ['Throat area $A_t$', 'throat'], ['Thrust coefficient $C_F$', 'cF']] as const) assert.ok(page.includes(`| ${name} | ${row(c)} |`), `${name}: ${row(c)}`);
  close(powers(0.6).rate.p, 2.5, 1e-12, 'n = 0.6 in the text');
});

test('spreads add as in NASA SP-8039, and its table of real motors fits together', () => {
  close(rss(3, 4), 5, 1e-12); assert.equal(sameRss, rss); const u = spreadOf(0.2, { rate: REAL_MOTORS.rate, mass: REAL_MOTORS.mass, cF: REAL_MOTORS.isp });
  // the table gives 2.0% for the pressure and the time, 2.1% for the thrust and 0.3% for the impulse. From its burn rate, mass and specific impulse the sums give 2.5% and 0.25%
  for (const [r, v] of [['p', REAL_MOTORS.pressure], ['t', REAL_MOTORS.time], ['F', REAL_MOTORS.thrust]] as const) { close(u[r], 0.025, 5e-4, r); assert.ok(u[r] / v < 1.3 && u[r] / v > 1); } close(u.I, 0.0025, 1e-6); close(u.I, REAL_MOTORS.impulse, 6e-4);
  assert.ok(agrees(1.0999, 0.03, 0.04) && !agrees(1.1001, 0.03, 0.04) && agrees(0.9001, 0.05) && !agrees(0.8999, 0.05));
});

test('a difference shows the input that made it, at any size', () => {
  const none = checked({}); assert.ok(none.ok); assert.deepEqual(findingsOf(none), []); for (const r of none.rows) close(r.ratio, 1, 1e-9);
  for (const [q, found] of [[{ rate: 1.05 }, ['rate']], [{ rate: 0.8 }, ['rate']], [{ throat: 1.03 }, ['throat']], [{ throat: 0.9 }, ['throat']], [{ cStar: 0.96 }, ['gas']], [{ mass: 0.9 }, ['gas']], [{ cF: 0.97 }, ['nozzle']], [{ rate: 1.05, cF: 0.95 }, ['rate', 'nozzle']], [{ cStar: 0.97, cF: 0.97 }, ['gas', 'nozzle']]] as const) {
    const c = checked(q), z = { rate: 1, throat: 1, cStar: 1, mass: 1, cF: 1, ...q }; assert.deepEqual(findingsOf(c), found, JSON.stringify(q)); close(c.were.rate.ratio, z.rate, 1e-9, 'burn rate'); close(c.were.cStar.ratio, (z.cStar * z.mass) / z.throat, 1e-9, 'c*'); close(c.were.cF.ratio, z.cF * z.throat, 1e-9, 'C_F'); close(c.even, 1, 1e-9);
  }
  // the same change of 5%: allowed in the pressure, and not in the impulse
  assert.ok(checked({ rate: 1.05 }).ok); const low = checked({ cF: 0.95 }); assert.ok(!low.ok); assert.deepEqual(low.rows.filter((r) => !r.ok).map((r) => r.key), ['I']);
  // a poor gauge shows nothing
  assert.deepEqual(findingsOf(checked({ rate: 1.05 }, { gauges: { p: 0.1, t: 0.1, F: 0.1 } })), []);
});

test('about 19 right predictions in 20 agree, and the next motor scatters as it is said to', () => {
  let s = 5; const u = () => (s = (s * 48271) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()), N = 4000, count = Object.fromEntries(RESULTS.map((r) => [r, 0])) as Record<keyof Result, number>;
  for (let i = 0; i < N; i++) { const q = Object.fromEntries(CAUSES.map((c) => [c, Math.exp(rss(E.model[c] ?? 0, E.motors[c] ?? 0) * g())])), m = motor(E.n, q), c = checkFiring({ ...E, predicted: motor(E.n), measured: { p: m.p * (1 + E.gauges.p * g()), t: m.t * (1 + E.gauges.t * g()), F: m.F * (1 + E.gauges.F * g()), I: m.I * (1 + E.gauges.F * g()) } }); for (const r of c.rows) if (r.ok) count[r.key]++; }
  for (const r of RESULTS) close(count[r] / N, 0.954, 0.012, r);
  // motors that scatter by 3%, read by a gauge that is off by one error for all of them: the mean of three firings against the fourth motor itself
  let sum = 0; for (let i = 0; i < 20000; i++) { const off = 0.01 * g(), mean = (0.03 * (g() + g() + g())) / 3 + off; sum += (0.03 * g() - mean) ** 2; } close(Math.sqrt(sum / 20000), nextMotor(0.03, 0.01, 3), 6e-4); assert.ok(nextMotor(0.03, 0.01, 1) > nextMotor(0.03, 0.01, 5) && nextMotor(0.03, 0.01, 1e9) > 0.0316);
});

test('the worked example: the numbers come from the synthetic firing and from the calculator', () => {
  const read = (s: SyntheticInputs) => { const x = syntheticFiring(s), r = reduceFiring(x.trace, { mp: x.mass, dPre: s.d0, dPost: x.dEnd, web: s.web }); return { p: +r.pBurn.toFixed(2), t: +r.read.burnTime.toFixed(2), F: +r.fAction.toFixed(2), I: +(r.impulse / 1000).toFixed(1) }; };
  assert.deepEqual(read(EXAMPLE_FIRING), E.predicted); assert.deepEqual(read(EXAMPLE_FIRED), E.measured); close(EXAMPLE_FIRED.a / EXAMPLE_FIRING.a, 1.05, 1e-12); close(EXAMPLE_FIRED.cStar / EXAMPLE_FIRING.cStar, 0.995, 1e-12); close(EXAMPLE_FIRED.etaCf / EXAMPLE_FIRING.etaCf, 0.975, 1e-12);
  const v = (n: string) => +calc.match(new RegExp(`name="${n}"[^>]*value="([^"]+)"`))![1]; for (const [k, i] of [['p', 'p'], ['t', 't'], ['F', 'F'], ['I', 'I']] as const) { assert.equal(v(`${i}0`), E.predicted[k]); assert.equal(v(`${i}1`), E.measured[k]); }
  assert.deepEqual([v('n'), v('ma'), v('mc'), v('mf'), v('ua'), v('um'), v('ut'), v('uf'), v('gp'), v('gt'), v('gf'), v('N')], [E.n, ...[E.model.rate, E.model.cStar, E.model.cF, E.motors.rate, E.motors.mass, E.motors.throat, E.motors.cF, E.gauges.p, E.gauges.t, E.gauges.F].map((x) => +(100 * x!).toFixed(6)), E.fired]);
  const q = checkFiring(E), [p, t, F, J, I] = q.rows, pc = (x: number, d = 1) => (100 * Math.abs(x)).toFixed(d);
  assert.deepEqual([p, t, F, I, J].map((r) => r.ratio.toFixed(4)), ['1.0712', '0.9314', '1.0460', '0.9764', '0.9977']); assert.deepEqual([pc(p.model, 2), pc(p.motors, 2), pc(p.all), pc(2 * p.all), pc(p.ratio - 1)], ['4.87', '3.12', '5.8', '11.6', '7.1']); assert.deepEqual([pc(I.model), pc(I.motors, 2), pc(I.all), pc(2 * I.all), pc(I.ratio - 1)], ['1.8', '0.25', '1.9', '3.8', '2.4']); assert.ok(q.ok);
  assert.deepEqual([q.were.rate.ratio.toFixed(3), pc(2 * q.were.rate.gauge), q.were.cF.ratio.toFixed(3), pc(2 * q.were.cF.gauge), pc(q.were.cStar.ratio - 1), pc(2 * q.were.cStar.gauge)], ['1.048', '0.9', '0.977', '1.4', '0.2', '1.3']); assert.deepEqual(findingsOf(q), ['rate', 'nozzle']);
  assert.deepEqual([pc(2 * q.next.p), pc(2 * q.next.I), pc(2 * checkFiring({ ...E, fired: 5 }).next.p)], ['8.9', '1.2', '6.9']); assert.ok(5 > 200 * I.all, 'an impulse that is 5% low does not agree');
  for (const s of ['8.73 / 8.15 = 1.0712', '11.14 / 11.96 = 0.9314', '21.15 / 20.22 = 1.0460', '248.5 / 254.5 = 0.9764', '1.0712 \\times 0.9314 = 0.9977', '= 4.87\\%', '= 3.12\\%', '±11.6%', '±3.8%', '±0.9%', '±1.4%', '±1.3%', '±8.9%', '±1.2%', '±6.9%']) assert.ok(page.includes(s), s);
});

test('the picture holds its rows, marks what is outside, and stays inside its frame', () => {
  const rows = checked({ cF: 0.9 }).rows.map((r) => ({ name: r.name, motors: 200 * r.motors, all: 200 * r.all, seen: 100 * (r.ratio - 1), gauge: 200 * r.gauge, ok: r.ok }));
  for (const W of [300, 480, 860]) { const { H, body } = bandsSvg(rows, W); assert.doesNotMatch(body, /NaN|undefined|Infinity/); assert.equal((body.match(/<circle/g) ?? []).length, rows.length + 1); assert.ok(body.includes('var(--rd-accent)'), 'the impulse is outside'); for (const [, x, y] of body.matchAll(/ x="(-?[\d.]+)" y="(-?[\d.]+)"/g)) assert.ok(+x >= 0 && +x <= W && +y >= 0 && +y <= H, `${x}, ${y} in ${W} × ${H}`); }
  assert.doesNotMatch(bandsSvg(rows.map((r) => ({ ...r, seen: 0, ok: true })), 860).body, /rd-accent/); assert.doesNotMatch(bandsSvg(rows.map((r) => ({ ...r, motors: 0, all: 0, seen: 0, gauge: 0 })), 860).body, /NaN|Infinity/, 'no spread at all');
});

test('c* and the charge are named only when integral and impulse are off to the same side', () => {
  const firing = (p: number, F: number) => { const c = checkFiring({ ...E, measured: { ...E.measured, p, F, I: (E.measured.I * F) / E.measured.F } }); return { found: findingsOf(c), J: c.rows[3].ratio, I: c.rows[4].ratio }; };
  const across = firing(8.9, 21.15); assert.ok(across.J > 1.01 && across.I < 0.99); assert.deepEqual(across.found, ['rate', 'throat', 'nozzle']); // more pressure, less impulse: one cause cannot do both
  assert.ok(firing(8.9, 22.2).found.includes('gas') && firing(8.5, 20.2).found.includes('gas')); assert.match(calc, /throat: 'The pressure integral is off, and the impulse does not follow it\./);
});
