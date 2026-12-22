import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THERMWAVE as O, thermwave, twDelta, twStrain, twTemp, twWaves, twX, twY } from '../src/lib/ex/thermwave.ts';
import { DAY, omegaOf, YEAR, type Section } from '../src/lib/thermalcycles.ts';

const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));
const abs = (q: [number, number]) => Math.hypot(q[0], q[1]);

/** An independent calculation: the grain in time steps (backward Euler, insulation as a film), air = −cos(ωt). */
function march(s: Section, period: number, periods: number, n = 100, per = 1500) {
  const dr = (s.b - s.a) / n, dt = period / per, T = new Array(n).fill(0), rc = s.kP / s.alphaP;
  const r = (i: number) => s.a + i * dr;
  const g = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? 0 : i < n ? (2 * Math.PI * r(i) * s.kP) / dr : (2 * Math.PI * s.b) / (dr / 2 / s.kP + s.tI / s.kI)));
  const cap = T.map((_, i) => (rc * Math.PI * (r(i + 1) ** 2 - r(i) ** 2)) / dt);
  const bore: number[] = [], mean: number[] = [];
  for (let k = 1; k <= per * periods; k++) {
    const air = -Math.cos((2 * Math.PI * k) / per), c: number[] = [], d: number[] = [];
    for (let i = 0; i < n; i++) {
      const di = cap[i] + g[i] + g[i + 1], rhs = cap[i] * T[i] + (i === n - 1 ? g[n] * air : 0), up = i < n - 1 ? -g[i + 1] : 0;
      const m = di + (i ? g[i] * c[i - 1] : 0);
      c.push(up / m); d.push((rhs + (i ? g[i] * d[i - 1] : 0)) / m);
    }
    for (let i = n - 1; i >= 0; i--) T[i] = d[i] - (i < n - 1 ? c[i] * T[i + 1] : 0);
    if (k > per * (periods - 1)) { bore.push(T[0]); mean.push(T.reduce((q, v, i) => q + v * (r(i + 1) ** 2 - r(i) ** 2), 0) / (s.b ** 2 - s.a ** 2)); }
  }
  return { bore, mean };
}

test('thermwave: a time-marching solution gives the same bore temperature and the same bore strain', () => {
  const { day } = twWaves(), per = 1500;
  for (const [g, s, periods] of [[0, O.small, 12], [1, O.large, 25]] as [number, Section, number][]) {
    const { bore, mean } = march(s, DAY, periods, 200);
    assert.ok(Math.abs(Math.max(...bore) - abs(day[g].bore)) < 0.015, `bore ${g}`);
    // strain up = tension: +P for a colder propellant, less Cc for a colder case
    const m = s.b / s.a, P = 1.5 * O.strain[0] * (m * m - 1), Cc = (O.strain[1] * (3 * m * m - 1)) / 2;
    const e = mean.map((v, i) => (-P * v - Cc * Math.cos((2 * Math.PI * (i + 1)) / per)) / (P - Cc));
    const top = Math.max(...e), at = ((e.indexOf(top) + 1) / per) * 24;
    assert.ok(Math.abs(top - day[g].gain) < 0.012, `gain ${g}: ${top} against ${day[g].gain}`);
    assert.ok(Math.abs(at - day[g].lag / 3600) < 0.25, `lag ${g}: ${at} against ${day[g].lag / 3600}`);
  }
});

test('thermwave: the numbers of the page', () => {
  const { day: [s, l], year: [ys, yl] } = twWaves();
  assert.equal(Math.round(twDelta), 75);
  assert.deepEqual([s.gain, l.gain, ys.gain, yl.gain].map((v) => Math.round(100 * v)), [71, 12, 100, 97]);
  assert.equal((s.lag / 3600).toFixed(1), '2.7');
  assert.equal((l.lag / 3600).toFixed(0), '10');
  assert.equal(Math.round(yl.lag / DAY), 14);
  assert.deepEqual([s.bond, s.bore, l.bond, l.bore, yl.bore].map((q) => Math.round(100 * abs(q))), [97, 68, 87, 0, 96]);
  // in the large grain the wave falls close to e^(−x/δ) of a thick solid
  for (const x of [50, 100, 150]) assert.ok(Math.abs(abs(l.at(x)) / abs(l.bond) - Math.exp(-x / twDelta)) < 0.02, `${x} mm`);
  // the lag is where the strain is highest
  assert.ok(twStrain(s, s.lag, DAY) > twStrain(s, s.lag + 600, DAY) && twStrain(s, s.lag, DAY) > twStrain(s, s.lag - 600, DAY));
  assert.equal(twTemp([1, 0], 0, DAY), -1);
  const page = readFileSync(new URL('../src/content/docs/verify/thermal-cycles.mdx', import.meta.url), 'utf8');
  assert.equal(page.split('<ThermalWave />').length, 2);
  assert.ok(page.includes('feels 71% of a daily cycle') && page.includes('only 12%, and 10 hours late'));
});

test('thermwave: finite, opacities 0 to 1, no jump, short readouts that agree with the drawing', () => {
  let last = thermwave(st(0));
  for (let j = 0; j <= 3200; j++) {
    const s = thermwave(st(j / 800));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (/opacity/.test(a)) assert.ok(Number(x) >= 0 && Number(x) <= 1);
      if (a === 'width') assert.ok(Number(x) >= 0);
      if (typeof x === 'number') assert.ok(Math.abs(x - Number(last[k][a])) < (/opacity/.test(a) ? 0.06 : 3), `${k}.${a} jumps at ${j}`);
    }
    // a colour changes only where it cannot be seen
    for (const [k, v] of Object.entries(s)) if (v['stop-color'] && v['stop-color'] !== last[k]['stop-color']) assert.ok(Number(v['stop-opacity']) < 0.06, `${k} at ${j}`);
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 95);
    const m = /^([\d.]+) h (before|after)/.exec(String(s.rd.text));
    if (m) assert.ok(Math.abs(twX(O.day, Number(m[1]) * (m[2] === 'after' ? 1 : -1)) - Number(s.dair.cx)) < 0.8);
    last = s;
  }
  // the readout names the bore strain, because the labels in the sections give temperatures
  for (const p of [[1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]]) assert.match(String(thermwave(p).rd.text), /bore strain/);
  // the last frame is the coldest day of the year
  const e = thermwave([1, 1, 1, 1]);
  assert.equal(e.a0['stop-color'], 'var(--rd-blue)');
  assert.equal(Number(e.yall.cy), twY(Math.cos(omegaOf(YEAR) * YEAR)));
  assert.ok(Number(e.b13['stop-opacity']) > 0.8);
});
