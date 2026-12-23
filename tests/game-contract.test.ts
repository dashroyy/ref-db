import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOK_MOTOR as D, burnLaw, fire, grainOd, GAME_PROPELLANT as P } from '../src/lib/game/motor.ts';
import { CASE_METALS, CONTRACT, SANDBOX, FIELDS, PORTS, REFERENCE, REFERENCE_MASS, SCATTER, batch, burnBackOf, callScore, evaluate, fieldsOf, getField, massScore, maxExpected, metalOf, rangeOf, readDesign, review, score, setField, setMetal, tubeMass } from '../src/lib/game/contract.ts';
import { GRAPHITE, heatOf } from '../src/lib/game/heat.ts';
import { MATERIALS } from '../src/lib/materials.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`);
const bb = burnBackOf(D), r = review(D, bb);

test('the sample motor and the reference meet every line, and the reference is lighter', () => {
  const best = review(REFERENCE);
  for (const [n, q] of [['sample', r], ['reference', best]] as const) assert.ok(q.pass, `${n}: ${q.checks.filter((c) => !c.pass).map((c) => `${c.key} ${c.value}`)}`);
  near(best.mass.total, REFERENCE_MASS, 0.005);
  assert.ok(best.mass.total < r.mass.total);
  near(massScore(REFERENCE_MASS), 100, 1e-9); assert.equal(massScore(2 * REFERENCE_MASS), 0);
});

test('each line can fail', () => {
  const bad = (d: typeof D) => review(d).checks.filter((c) => !c.pass).map((c) => c.key);
  assert.ok(bad(setField(D, 'grainLength', 750)).includes('impulse'));
  assert.ok(bad(setMetal(D, 'carbon')).includes('heat')); // a wound case may not get as hot as the customer allows
  assert.ok(bad(setField(D, 'wall', 0.6)).includes('burst'));
  assert.ok(bad(setField(D, 'insulation', 1.5)).includes('heat'));
  assert.ok(bad(setField(setField(D, 'tipD', 70), 'valleyD', 60)).includes('area'));
  assert.ok(bad({ ...D, exitD: 260 }).includes('nozzle'));
  assert.ok(bad(setField(setField(D, 'valleyD', 30), 'throatD', 54)).includes('port'));
});

test('the burst factor holds even when the hot motor would burst', () => {
  const thin = setField(D, 'wall', 0.6), q = review(thin).checks.find((c) => c.key === 'burst')!;
  const strong = fire({ ...thin, uts: 1e6 }, { tempC: CONTRACT.tHot }, burnBackOf(thin));
  const most = maxExpected(thin, strong), k = 1 / (1 - P.n); near(+q.value, fire(thin, { tempC: 20 }).burstPressure / most.p, 0.01);
  // three standard deviations of rate, burning area and throat area, by hand: 5.0% for propellant A
  near(most.p / strong.peak, 1 + 3 * k * Math.sqrt(SCATTER.rate ** 2 + SCATTER.area ** 2 + SCATTER.throat ** 2), 1e-12); near(most.p / strong.peak, 1.0501, 1e-3);
});

test('a case that bursts at ignition still gets a temperature', () => {
  const q = review(setMetal(D, 'al2219')); assert.ok(!q.pass && q.checks.every((c) => !/NaN/.test(c.value)), q.checks.map((c) => c.value).join());
});

test('mass is the sum of three tubes', () => {
  const m = tubeMass(D, 10), rg = grainOd(D) / 2;
  near(m.shell, Math.PI * (100 ** 2 - 98.8 ** 2) * 900 * 1e-9 * 7850, 1e-9);
  near(m.liner, Math.PI * (98.8 ** 2 - rg ** 2) * 900 * 1e-9 * 1100, 1e-9);
  near(m.total, m.shell + m.liner + 10, 1e-12);
});

test('dimension boxes accept sums, and nothing else', () => {
  for (const [s, v] of [['12.5', 12.5], ['120 + 2*1.5', 123], ['(200-2×1,2)/2', 98.8], ['-3+5', 2], ['60 mm', 60], ['2*-3', -6]] as const) near(evaluate(s), v, 1e-12, s);
  for (const s of ['', 'abc', '1+', '(1', '1)', '1/0', 'alert(1)', '2**3', '1 2x']) assert.ok(Number.isNaN(evaluate(s)), `"${s}" gave ${evaluate(s)}`);
});

test('fields stay in range, on their step, and make a port that can be drawn', () => {
  for (const sandbox of [false, true]) for (const port of Object.values(PORTS)) for (const f of fieldsOf({ ...D, port }, sandbox)) for (const v of [-1e6, 0, 57.123, 1e6]) {
    const d = setField({ ...D, port }, f.key, v, sandbox), [min, max] = rangeOf(f), got = getField(d, f.key);
    assert.ok(got >= min - 0.06 && got <= max + 1e-9, `${f.key} ${got}`);
    if (d.port.kind === 'star') assert.ok(d.port.tipD >= d.port.valleyD + 6); if (d.port.kind === 'slots') assert.ok(d.port.slotD >= d.port.coreD + 6 && d.port.slotW * d.port.slots < Math.PI * d.port.coreD);
  }
  assert.equal(setField(D, 'n', 0.5), D); // a sandbox field does nothing in the contract
  assert.ok(FIELDS.filter((f) => f.sandbox).every((f) => !fieldsOf(D, false).includes(f)));
});

test('every corner of the sandbox can be fired', () => {
  for (const port of Object.values(PORTS)) for (const end of [0, 1]) { let d = { ...D, port }; for (const f of fieldsOf(d, true)) d = setField(d, f.key, rangeOf(f)[end], true);
    const f = fire(d, { tempC: end ? 80 : -60, cracks: { count: 12, depth: 50 }, wear: 0.6 }, burnBackOf(d)); assert.ok(f.frames.every((q) => [q.t, q.p, q.F, q.throat].every(Number.isFinite)), `${port.kind} ${end}`); }
});

test('the sandbox burn law keeps the rate at 7 MPa when the exponent changes', () => {
  const d = setField(D, 'n', 0.5, true), b = burnLaw(d);
  near(b.a * 7 ** b.n, P.a * 7 ** P.n, 2e-3); assert.equal(b.n, 0.5);
});

test('the case metals carry the values of the material library', () => {
  for (const [k, name] of [['d6ac', 'D6AC (AMS 6431)'], ['maraging', 'Maraging 18Ni-250'], ['s4130', '4130 (25CrMo4)'], ['titanium', 'Ti-6Al-4V (Gr 5)'], ['aluminium', 'Al 7075-T6']]) { const m = MATERIALS.find((q) => q.name === name)!, c = CASE_METALS[k]; assert.ok(m, name); near(c.rho, m.rho!, 1e-6, name); near(c.heat.k, m.k!, 1e-6, name); }
  assert.equal(setMetal(D, 'titanium').uts, 950); assert.equal(setMetal(D, 'nothing'), D);
});

test('a shared design is read back, and anything else is refused or held in range', () => {
  const d = setField(setMetal({ ...D, port: PORTS.slots }, 'titanium'), 'r7', 11, true);
  assert.deepEqual(readDesign(JSON.parse(JSON.stringify(d))), { ...SANDBOX, ...d, burn: { r7: 11, n: 0.35 } });
  for (const v of [null, 3, {}, { port: { kind: 'end' } }, { port: { kind: '__proto__' } }, { port: { kind: 'constructor' } }]) assert.equal(readDesign(v), null);
  assert.equal(readDesign({ port: { kind: 'star' }, wall: 1e9, throatD: 'x' })!.wall, 8);
});

test('the batch repeats for a seed, scatters about the design, and the score follows its weights', () => {
  const a = batch(D, 7, bb), b = batch(D, 7, bb); assert.equal(a.length, CONTRACT.qty);
  assert.deepEqual(a.map((u) => u.firing.peak), b.map((u) => u.firing.peak)); assert.notEqual(a[0].firing.peak, batch(D, 8, bb)[0].firing.peak);
  assert.ok(a.every((u) => u.tempC >= CONTRACT.tCold && u.tempC <= CONTRACT.tHot && Math.abs(u.built.rate - 1) <= 0.03001));
  const f = r.nominal, exact = { peak: f.peak, time: f.action, impulse: f.impulse / 1e3 }; near(callScore(exact, f), 100, 1e-9);
  assert.equal(callScore({ peak: NaN, time: 0, impulse: 1e9 }, f), 0); near(callScore({ ...exact, peak: f.peak * 1.075 }, f), 100 - 50 / 3, 1e-6);
  assert.equal(score({ ...r, pass: false }, 100, a).total, 0); assert.equal(score({ ...r, mass: { ...r.mass, total: REFERENCE_MASS } }, 100, a.map((u) => ({ ...u, ok: true }))).total, 100);
});

test('random sandbox designs burn out in a finite time and have finite temperatures', () => {
  let s = 1; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32, pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  for (let i = 0; i < 60; i++) {
    let d = setMetal({ ...D, port: pick(Object.values(PORTS)) }, pick(Object.keys(CASE_METALS)));
    for (const f of fieldsOf(d, true)) d = setField(d, f.key, f.min + (f.max - f.min) * (0.15 + 0.7 * R()), true);
    const f = fire({ ...d, uts: 1e6 }, { tempC: 20 }, burnBackOf(d)); assert.ok(f.burnTime > 0 && f.burnTime < 100 && Number.isFinite(f.peak) && Number.isFinite(f.impulse), JSON.stringify(d));
    if (i % 6 === 0) { const h = heatOf(d, f, [{ ratio: 1, layers: [{ m: GRAPHITE, t: 20 }] }], metalOf(d).heat); assert.ok([...h.rowsAt(f.burnTime + 50), ...h.nozzleAt(3), ...h.angle, ...h.along, h.bondPeak, h.outside(f.burnTime + 50, 0, 1)].every(Number.isFinite), JSON.stringify(d)); }
  }
});
