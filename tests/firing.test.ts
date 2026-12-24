import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chamberTime } from '../src/lib/ballistics.ts';
import { optimumAreaRatio, thrustCoefficient } from '../src/lib/nozzle.ts';
import { syntheticFiring, EXAMPLE_FIRING, parseTrace, readTrace, reduceFiring, runningMean, series, standFrequency, rampOvershoot, rss } from '../src/lib/firing.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('10% points and the tangent-bisector on a trace with a sharp corner', () => {
  const t: number[] = [], y: number[] = [];
  for (let k = 0; k <= 800; k++) { const tt = k / 100; t.push(tt); y.push(tt < 0.1 ? tt * 10 : tt < 5 ? 1 : Math.max(0, 1 - (tt - 5) * 2)); }
  const r = readTrace({ t, y });
  close(r.t0, 0.01, 1e-9, 'first 10% point');
  close(r.t1, 5.45, 1e-9, 'last 10% point');
  close(r.tWb, 5, 1e-6, 'a sharp corner is its own web burnout');
});

test('the synthetic firing reduces back to the c* and C_F that made it', () => {
  const s = syntheticFiring(EXAMPLE_FIRING);
  const r = reduceFiring(s.trace, { mp: s.mass, dPre: 45.65, dPost: s.dEnd, web: 100, de: 45.65 * Math.sqrt(8), g: 1.2, pa: 0.101325, thetaDeg: 15 });
  close(r.cStar / 1494, 1, 2e-3, 'c* from the mean throat area');
  close(r.etaCf, 0.935, 3e-3, 'C_F efficiency');
  close(r.check, 0, 1e-9, 'C_F·c*/g0 = Isp');
  assert.ok(r.read.burnTime < r.read.actionTime && r.read.burnTime > 0.9 * r.read.actionTime);
  close(r.burnRate / (4.05 * r.pBurn ** 0.35), 1, 0.02, 'the burn-rate law of the grain page, within the definition of burn time');
  assert.ok(s.dEnd > 45.65 && s.mass > 111 && s.mass < 120);
});

test('parsing a pasted trace', () => {
  const text = 't (s), p (MPa), F (kN)\n# comment\n' + Array.from({ length: 30 }, (_, k) => `${k * 0.1}\t${k < 25 ? 5 : 0}; ${k < 25 ? 10 : 0}`).join('\n');
  const p = parseTrace(text);
  assert.equal(p.trace.t.length, 30); assert.equal(p.skipped, 2); assert.ok(p.ok);
  assert.equal(parseTrace('0,1,1\n0,1,1\n' + '1,1,1\n'.repeat(30)).ok, false, 'time must increase');
});

test('the thrust stand and the uncertainty', () => {
  close(series(500, 300), 187.5, 1e-9);
  close(standFrequency(1, 1), 1e3 / (2 * Math.PI), 1e-9, '1 kN/mm and 1 kg');
  close(rampOvershoot(100, 0), 1, 1e-12, 'a step rings at its full size');
  close(rampOvershoot(100, 0.01), 0, 1e-9, 'a rise of exactly one period does not ring');
  assert.ok(rampOvershoot(160, 0.12) < 0.01);
  close(rss(0.3, 0.4), 0.5, 1e-12);
});

test('the synthetic firing refuses a throat that runs away', () => {
  // n 0.9 with the erosion exponent 0.8: k = 2(0.8 − 0.9)/0.1 = −2, so k + 1 = −1 and the closed form ends when
  // 1 − 2·e0·tb0/d0 reaches zero (tb0 = 3.49 s here, so at e0 above 6.5 mm/s). At 20 mm/s it is −2.06: no numbers.
  assert.throws(() => syntheticFiring({ ...EXAMPLE_FIRING, n: 0.9, erosion: 20 }), /runs away/);
  assert.doesNotThrow(() => syntheticFiring(EXAMPLE_FIRING));
});

test('a plain bore: the pressure climbs to a sharp knee, and the knee is the peak', () => {
  // up in 0.1 s, a climb from 4 to 8 MPa until 6 s, then the chamber empties with a time constant of 25 ms
  const t = Array.from({ length: 3201 }, (_, k) => k / 500), y = t.map((x) => (x < 0.1 ? 40 * x : x < 6 ? 4 + (4 * (x - 0.1)) / 5.9 : 8 * Math.exp(-(x - 6) / 0.025))), r = readTrace({ t, y });
  close(r.tWb, 6, 0.004, 'web burnout at the peak'); close(r.t0, 0.02, 0.001, 'first 10% point'); close(r.t1, 6 + 0.025 * Math.log(10), 0.002, 'last 10% point');
  assert.ok(r.knee.y > 7.6 && r.knee.y <= 8, `the knee is on the trace, ${r.knee.y}`);
});

test('a steep fall at ignition is not the tail-off', () => {
  // a spike to 12 MPa that is gone in 0.1 s, a main burn that falls from 7 to 5 MPa until 5 s, and a tail-off over 1.5 s
  const t = Array.from({ length: 1501 }, (_, k) => k / 200), y = t.map((x) => (x < 0.05 ? 240 * x : x < 0.15 ? 12 - 50 * (x - 0.05) : x < 5 ? 7 - (2 * (x - 0.15)) / 4.85 : Math.max(0, 5 - (5 * (x - 5)) / 1.5))), r = readTrace({ t, y });
  close(r.tWb, 5, 0.02, 'web burnout'); assert.ok(r.tangent2.m > -5, `the tail-off falls at 3.3 MPa/s, not at 50: ${r.tangent2.m}`);
});

test('a main burn that falls all the way: the knee is where the slope changes, and a small change is no knee', () => {
  // a charge in segments with burning ends: from 12 MPa down to 4.9 in 4 s along a curve, then a tail-off that starts at 7.9 MPa/s, and noise of 0.2% of 12 MPa
  let s = 3; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, hiss = () => 0.024 * Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()), t = Array.from({ length: 14001 }, (_, k) => k / 2000), rise = (x: number) => Math.min(1, x / 0.05);
  const main = (x: number) => rise(x) * 12 * Math.exp(-x / 4.5), y = t.map((x) => (x < 4 ? main(x) : main(4) * Math.exp(-(x - 4) / 0.625))), exact = readTrace({ t, y }); close(exact.tWb, 4, 0.02, 'web burnout');
  for (let i = 0; i < 6; i++) close(readTrace({ t, y: y.map((v) => v + hiss()) }).tWb, exact.tWb, 0.02, `with noise, record ${i}`);
  // a tail-off that is less than twice as steep as the main burn, 2.5 against 1.75 MPa/s. The curve of a main burn can do as much, so the reader does not call it a knee
  const flat = readTrace({ t, y: t.map((x) => (x < 4 ? rise(x) * (12 - 1.75 * x) : Math.max(0, 5 - 2.5 * (x - 4)))) }); assert.ok(Number.isNaN(flat.tWb) && Number.isNaN(flat.burnTime) && Number.isNaN(flat.knee.y), `no knee: ${flat.tWb}`); close(flat.t1, 4 + 3.8 / 2.5, 0.01, 'the action time is there all the same');
});

test('a record that is fast at the start and slow later is read like an even one', () => {
  const at = (x: number) => (x < 0.1 ? 40 * x : x < 6 ? 4 + (4 * (x - 0.1)) / 5.9 : 8 * Math.exp(-(x - 6) / 0.2)), even = Array.from({ length: 16001 }, (_, k) => k / 2000), two = even.filter((x, k) => x < 2 || k % 40 === 0), a = readTrace({ t: even, y: even.map(at) }), b = readTrace({ t: two, y: two.map(at) });
  close(b.burnTime, a.burnTime, 0.01, 'burn time'); close(b.yMax, 8, 0.01, 'peak'); close(b.actionTime, a.actionTime, 0.01, 'action time');
  const y = two.map(at), m = runningMean(two, y); two.forEach((x, k) => { if (x > 2.01) assert.equal(m[k], y[k], 'at 50 samples a second a sample stands for itself'); }); const zig = two.map((_, k) => (k % 2 ? 1 : -1)); assert.ok(Math.abs(runningMean(two, zig)[2000]) < 0.05, 'at 2000 a second it is a mean of 21');
});

test('noise does not move the burn time of the worked example', () => {
  const burn = (seed: number, noise: number) => { const s = syntheticFiring({ ...EXAMPLE_FIRING, seed, noise }); return readTrace({ t: s.trace.t, y: s.trace.p }).burnTime; };
  close(burn(7, 0.003), 11.963, 0.0015, 'as on the page'); for (const seed of [1, 2, 3]) { const b = burn(seed, 0.01); assert.ok(b > 11.955 && b < 11.98, `1% noise, seed ${seed}: ${b}`); }
});

test('the running mean leaves a slow record and a straight line alone, and takes the noise down', () => {
  const t = Array.from({ length: 2001 }, (_, k) => k / 2000), line = t.map((x) => 3 + 2 * x); let s = 1; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647 - 0.5;
  runningMean(t, line).forEach((v, i) => close(v, line[i], 1e-9, 'a line'));
  const rough = t.map(() => rnd()), sd = (a: number[]) => Math.sqrt(a.reduce((m, v) => m + v * v, 0) / a.length); close(sd(runningMean(t, rough)) / sd(rough), 1 / Math.sqrt(21), 0.05, '21 readings in a mean');
  const slow = t.filter((_, i) => i % 20 === 0), y = slow.map(() => rnd()); assert.equal(runningMean(slow, y), y, '100 samples a second come back as they are');
});

test('the numbers of the pages: the time constant, the standard specific impulse and the noise', () => {
  const s = syntheticFiring(EXAMPLE_FIRING), de = 45.65 * Math.sqrt(8), r = reduceFiring(s.trace, { mp: s.mass, dPre: 45.65, dPost: s.dEnd, web: 100, de, g: 1.2, pa: 0.101325, thetaDeg: 15 }), disc = (d: number) => (Math.PI / 4) * (d / 1000) ** 2;
  // a 100 mm bore in a 300 mm charge, 1 m long
  close(1770 * (disc(300) - disc(100)), 111.2, 0.05, 'kg in the web'); close(1000 * disc(100), 7.9, 0.05, 'litres at ignition'); close(1000 * disc(300), 70.7, 0.05, 'litres at web burnout'); const tau = [chamberTime(disc(100), disc(45.65), 1494, 1.2), chamberTime(disc(300), disc(47.88), 1494, 1.2)]; close(1000 * tau[0], 7.6, 0.05, 'ms'); close(1000 * tau[1], 62, 0.6, 'ms'); close(tau[1] * Math.log(10), 0.14, 0.005, 's to a tenth'); close(r.read.t1 - r.read.tWb, 0.6, 0.02, 's of tail-off in the example');
  close(1000 * chamberTime(0.0072, disc(42.9), 1540, 1.2), 7.7, 0.05, 'ms, how a solid motor works'); close((1000 * chamberTime(0.0072, disc(42.9), 1540, 1.2)) / 0.65, 12, 0.3, 'ms');
  const e = optimumAreaRatio(1.2, 6.895, 0.1013), std = thrustCoefficient(1.2, e, 6.895, 0.1013, 1).cf; close(e, 8.87, 0.005, 'area ratio'); close(std, 1.597, 5e-4, 'ideal C_F'); close(r.cfIdeal, 1.583, 5e-4); close((r.isp * std) / r.cfIdeal, 227, 0.4, 's');
  const U = r.isp * 9.80665, power = (r.fAction * 1000 * U) / 2, W = 0.005 * power, dB = 10 * Math.log10(W / 1e-12); close(U, 2209, 0.5, 'm/s'); close(r.impulse, 254514, 0.5, 'N·s'); close(r.isp, 225.3, 0.05, 's'); close(r.cf, 1.480, 5e-4, 'C_F'); close(power / 1e6, 22.3, 0.05, 'MW'); close(W / 1000, 112, 0.5, 'kW'); close(dB, 170, 0.6, 'dB'); close((0.02 * U) / (de / 1000), 342, 1, 'Hz'); close(dB - 10 * Math.log10(2 * Math.PI * 100 ** 2), 122, 0.6, 'dB at 100 m');
});
