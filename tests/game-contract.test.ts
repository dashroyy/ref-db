import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOK_MOTOR as D, burnLaw, fire, grainOd, GAME_PROPELLANT as P } from '../src/lib/game/motor.ts';
import { CASE_METALS, CONTRACT, OPENING, SANDBOX, FIELDS, PORTS, SCATTER, batch, bidOf, burnBackOf, callScore, caseLimit, deliver, evaluate, fieldsOf, fireOne, getField, idOf, linesOf, maxExpected, metalOf, randomDesign, rangeOf, readDesign, review, setField, setMetal, tempOf, toContract, tubeMass, type Extra, type Order } from '../src/lib/game/contract.ts';
import { hotWall } from '../src/lib/game/hotwall.ts';
import { conditions, wallFor } from '../src/lib/game/make.ts';
import { overall } from '../src/lib/game/outline.ts';
import { CUSTOMERS } from '../src/lib/game/orders.ts';
import { GRAPHITE, heatOf } from '../src/lib/game/heat.ts';
import { MATERIALS } from '../src/lib/materials.ts';
import { setPort } from '../src/lib/game/contract.ts';
import { resultsOf } from '../src/lib/game/results.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`);
const bb = burnBackOf(D), r = review(D, bb);

test('the rival of the demonstration meets every line with room to spare, and its bid is the one that is written down', () => {
  const o = CONTRACT, v = o.rival, q = review(v.design), b = bidOf(v.design); assert.deepEqual(q.checks.filter((c) => !c.pass).map((c) => `${c.key} ${c.value}`), []);
  for (const c of q.checks) assert.ok(c.better === 'more' ? c.is >= 1.02 * c.need : c.is <= 0.98 * c.need, `${c.key} ${c.value} ${c.limit}`);
  near(b.mass, v.mass, 1e-3); near(b.cost, v.cost, 1e-3); near(b.days, v.days, 1e-3); near(b.lost, v.lost, 1e-6); assert.deepEqual(toContract(v.design).kept, []); assert.equal(o.text.length, 2); assert.ok(o.customer in CUSTOMERS);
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
  for (const [s, v] of [['12.5', 12.5], ['120 + 2*1.5', 123], ['(200-2×1,2)/2', 98.8], ['-3+5', 2], ['60 mm', 60], ['2*-3', -6], ['1,000', 1000], ['2*1,250 mm', 2500], ['0,125', 0.125], ['46,6', 46.6], ['1,25', 1.25]] as const) near(evaluate(s), v, 1e-12, s);
  for (const s of ['', 'abc', '1+', '(1', '1)', '1/0', 'alert(1)', '2**3', '1 2x']) assert.ok(Number.isNaN(evaluate(s)), `"${s}" gave ${evaluate(s)}`);
});

test('fields stay in range, on their step, and make a port that can be drawn', () => {
  for (const sandbox of [false, true]) for (const port of Object.values(PORTS)) for (const f of fieldsOf({ ...D, port }, sandbox)) for (const v of [-1e6, 0, 57.123, 1e6]) {
    const d = setField({ ...D, port }, f.key, v, sandbox), [min, max] = rangeOf(f, { ...D, port }), got = getField(d, f.key);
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
  for (const v of [null, 3, {}, { port: { kind: 'wheel' } }, { port: { kind: '__proto__' } }, { port: { kind: 'constructor' } }]) assert.equal(readDesign(v), null);
  assert.equal(readDesign({ port: { kind: 'star' }, wall: 1e9, throatD: 'x' })!.wall, 8);
});

test('the batch repeats for a seed, is made and fired as make.ts says, and its temperatures cover the range', () => {
  const a = batch(D, 7, bb), b = batch(D, 7, bb), peaks = (x: typeof a) => x.map((u) => u.result?.firing.peak); assert.equal(a.length, CONTRACT.qty); assert.deepEqual(peaks(a), peaks(b)); assert.deepEqual(peaks(a), peaks(batch(D, undefined, bb))); assert.notDeepEqual(peaks(a), peaks(batch(D, 8, bb)));
  assert.ok(a.every((u) => u.tempC >= CONTRACT.tCold && u.tempC <= CONTRACT.tHot && Math.abs(u.unit.built.rate - 1) <= 0.03001)); const lot = deliver(D), one = fireOne(lot, 0); assert.equal(one.result!.firing.peak, a[0].result!.firing.peak, 'the first motor is fired in earnest; most of the others are judged (quickOne), since version 8'); assert.equal(fire(D, conditions(D, lot.made.units[0], one.tempC, lot.basis), bb).peak, one.result!.firing.peak);
  for (const u of a) assert.equal(u.ok, u.end === 'good'); for (const u of a) if (!u.result) continue; /* judged, not fired (quickOne): since version 8 only the first motor and a sample carry the numbers of a firing */ else if (u.end === 'good') assert.ok(!u.result.firing.burst && u.result.firing.impulse >= CONTRACT.impulse); else if (u.end === 'short') assert.ok(u.result.firing.impulse < CONTRACT.impulse); assert.ok(a.filter((u) => u.result).length >= 20, 'two dozen of them carry gauges');
  // the acceptance firing is never near the 20 °C of the prediction, and the rest of a large batch goes through the whole range
  const o = { ...CONTRACT, qty: 60 }; let cold = 0; for (let s = 0; s < 200; s++) { const T = tempOf(o, 0, s); assert.ok(T >= o.tCold && T <= o.tHot && Math.abs(T - 20) >= 20, `${T}`); if (T < 20) cold++; } assert.ok(cold > 60 && cold < 140);
  const all = Array.from({ length: 59 }, (_, i) => tempOf(o, i + 1)).sort((p, q) => p - q); assert.ok(all[0] < -36 && all[58] > 56 && all.every((t, i) => !i || t - all[i - 1] <= 5));
});

test('a batch that is too short or too weak is told apart from a good one', () => {
  const short = batch(setField(D, 'grainLength', 780), 7, undefined); assert.ok(short.every((u) => !u.ok)); assert.ok(short.filter((u) => u.end === 'short').length >= 0.7 * short.length); // a crack can still lose one to heat
  const weak = batch(setField(D, 'wall', 0.4, true), 7, undefined); assert.ok(weak.every((u) => u.end === 'burst'));
});

test('a call is worth points up to 8% away', () => {
  const f = r.nominal, exact = { peak: f.peak, time: f.action, impulse: f.impulse / 1e3 }; near(callScore(exact, f), 100, 1e-9);
  assert.equal(callScore({ peak: NaN, time: 0, impulse: 1e9 }, f), 0); near(callScore({ ...exact, peak: f.peak * 1.04 }, f), 100 - 50 / 3, 1e-6); assert.equal(callScore({ peak: 1.09 * f.peak, time: 0.9 * f.action, impulse: 1.081 * exact.impulse }, f), 0);
});

const EXTRA: Extra[] = [{ key: 'length', limit: 1400 }, { key: 'ash', limit: 0.06 }, { key: 'burnMin', limit: 5 }, { key: 'burnMax', limit: 9 }, { key: 'wear', limit: 8 }, { key: 'skin', limit: 140 }, { key: 'thrust', limit: 20 }], WIDE: Order = { ...CONTRACT, extra: EXTRA };
test('the special demands read what the model says, and stand after the usual lines', () => {
  const q = review(D, bb, WIDE), is = Object.fromEntries(q.checks.map((c) => [c.key, c.is])); assert.deepEqual(q.checks.map((c) => c.key), [...r.checks.map((c) => c.key), ...EXTRA.map((e) => e.key)]);
  near(is.length, overall(D).length, 1e-9); near(is.ash, 28, 1e-9); assert.ok(!q.checks.find((c) => c.key === 'ash')!.pass); near(is.burnMin, r.nominal.action, 1e-9); assert.equal(is.burnMin, is.burnMax);
  near(is.thrust, Math.max(...r.hot.frames.map((f) => f.F)) / 1e3, 1e-9); const end = r.nominal.frames.at(-1)!.throat; near(is.wear, 100 * ((end / D.throatD) ** 2 - 1), 1e-9); assert.ok(is.skin > 60 && is.skin <= is.heat + 1e-6, `${is.skin} ${is.heat}`);
  // a wound wall keeps the heat inside, a metal wall passes it on; a better insert wears less; thicker insulation keeps the outside cooler
  const skin = (d: typeof D) => { const c = Object.fromEntries(review(d, undefined, WIDE).checks.map((v) => [v.key, v.is])); return [c.skin, c.heat, c.wear]; }, wound = skin(setMetal(D, 'carbon')); assert.ok(is.heat - is.skin < 3 && wound[1] - wound[0] > 3); assert.ok(skin({ ...D, insert: 'tungsten' })[2] < is.wear); assert.ok(skin({ ...D, insulation: 7, endInsulation: 12 })[0] < is.skin);
});

test('the web and its mean burn rate are the same in the workings of an order as in the results', () => {
  // the rate is the web ÷ the time until the flame is at the case. Divided by the action time, which has the tail in it, it would come out a third too low for a star
  const said = (d: typeof D) => { const b = burnBackOf(d), q = review(d, b, WIDE), f = fire(d, { tempC: 20, holds: true }, b), [, web, rate] = /^The web is ([\d.]+) mm and has burned after [\d.]+ s, so the surface moves back at ([\d.]+) mm\/s on average\./.exec(q.checks.find((c) => c.key === 'burnMin')!.working[1])!; return { web, rate, row: resultsOf({ d, f, bb: b, tempC: 20, dry: 20 }).find((r) => r.key === 'web')!.value, say: q.checks.find((c) => c.key === 'burnMin')!.working[1], f }; };
  for (const d of [D, setPort(D, 'circular'), setPort(D, 'end'), { ...setPort(D, 'circular'), segments: 3, ends: 2 as const, hotInsulation: 11 }]) { const s = said(d); assert.ok(s.row.endsWith(`${s.web} mm at ${s.rate} mm/s`), `${s.say} ${s.row}`); }
  assert.ok(+said(D).rate > 1.3 * (+said(D).web / said(D).f.action)); assert.doesNotMatch(said(setPort(D, 'end')).say, /burns on/); // nothing is left of an end burner
});

test('the lines of an order say their limit, unit and condition before anything is fired, and shown values stand on their side of the limit', () => {
  const o: Order = { ...WIDE, tCold: -54, tHot: 71, burstFactor: 1.75, tCase: 120 }, lines = linesOf(o); assert.equal(lines.find((l) => l.key === 'burst')!.limit, '≥ 1.75'); assert.match(lines.find((l) => l.key === 'impulse')!.when, /−54 to \+71 °C/);
  for (const l of lines) assert.ok(/^[≥≤] \d/.test(l.limit) && l.when.length > 5 && l.say.length > 40 && !/undefined|NaN/.test(JSON.stringify(l)), l.key); assert.equal(linesOf(o, setMetal(D, 'carbon')).find((l) => l.key === 'heat')!.need, caseLimit(setMetal(D, 'carbon'), o));
  for (const lim of [1.4, 1.5, 1.6]) for (let k = 0; k < 12; k++) { const d = setField(D, 'wall', 0.9 + 0.05 * k), c = review(d, undefined, { ...o, burstFactor: lim }).checks.find((q) => q.key === 'burst')!; assert.equal(parseFloat(c.value) >= lim, c.pass, `${c.value} ${lim}`); }
});

test('one line for the heat is enough: a case that keeps its limit at its hottest keeps it while the pressure is on, and holds that pressure with its hot strength', () => {
  let s = 77; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, mats = ['d6ac', 'titanium', 'aluminium', 'al2219', 'maraging', 'carbon', 'aramid', 'glass']; let near_ = 0;
  for (let i = 0; i < 16; i++) {
    let d = setMetal(randomDesign(R), mats[i % 8]); const o = { ...CONTRACT, burstFactor: 1.4, tCase: [120, 150, 180][i % 3] }, limit = caseLimit(d, o), k = d.caseOd / 200; d = { ...d, dome: 0.5, domeWall: 1, endInsulation: 20 * k, wall: wallFor(d, 1.4, maxExpected(d, fire(d, { tempC: 60, holds: true }, burnBackOf(d))).p) };
    // the thinnest insulation that keeps the limit, on the tube and at the ends: there the two are as far apart as they get
    const hot = (e: typeof d) => hotWall(e, fire(e, { tempC: 60, holds: true }, burnBackOf(e)), 0, limit), thinnest = (key: 'insulation' | 'endInsulation', top: number) => { let lo = 0.2, hi = top; for (let n = 0; n < 9; n++) { const m = (lo + hi) / 2, h = hot({ ...d, [key]: m }); if ((key === 'insulation' ? h.tube : h.ends).peak <= limit) hi = m; else lo = m; } return hi; };
    d = { ...d, insulation: thinnest('insulation', 14 * k) }; d = { ...d, endInsulation: thinnest('endInsulation', 20 * k) }; const h = hot(d), q = review(d, undefined, o), line = q.checks.find((c) => c.key === 'heat')!; if (h.peak > limit || h.peak < 0.9 * limit) continue; near_++;
    assert.equal(line.is, h.peak); assert.ok(line.pass); assert.ok(Math.max(h.tube.most, h.ends.most) <= h.peak); assert.ok(h.least > 1, `${d.caseMat} at ${limit} °C: ${h.least}`); assert.equal(h.lost, null);
    assert.match(line.working.join(' '), /While the pressure is on, the case gets to \d+ °C at the most.*The limit is for both.*the hot case holds at least \d\.\d\d times the pressure on it/);
  }
  assert.ok(near_ >= 10, String(near_));
});

test('any design can be checked against any line, also the wild ones', () => {
  let s = 5; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (let i = 0; i < 25; i++) { const d = randomDesign(R), q = review(d, undefined, { ...WIDE, tCold: -54, tHot: 71, ...(i % 2 ? { tRing: 250 } : {}) }); assert.equal(q.checks.length, i % 2 ? 14 : 13); for (const c of q.checks) { assert.ok(!/NaN|undefined|Infinity/.test(c.value + c.limit + c.working.join(' ')), `${c.key} ${c.value} ${JSON.stringify(d)}`); if (!Number.isFinite(c.is)) assert.ok(!c.pass); } assert.equal(q.pass, q.checks.every((c) => c.pass)); }
  for (const od of [80, 110, 310, 400]) { const d = setField(SANDBOX, 'caseOd', od, true, true), q = review(d, undefined, { ...WIDE, od }); assert.ok(q.checks.every((c) => Number.isFinite(c.is)), `${od}`); }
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

test('the motor that a new player finds in the sandbox is slotted, screwed together, and meets every line', () => {
  assert.equal(OPENING.port.kind, 'slots'); assert.equal(OPENING.joint, 'thread'); assert.deepEqual(review(OPENING).checks.filter((c) => !c.pass), []); assert.equal(idOf(readDesign(JSON.parse(JSON.stringify(OPENING)))!), idOf(OPENING));
});
