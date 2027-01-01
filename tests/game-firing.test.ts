import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { equilibriumPressure } from '../src/lib/ballistics.ts';
import { MUKUNDA_PAUL, burn1D, constantPort, mukundaPaul, portSpeed, section } from '../src/lib/erosive.ts';
import { LOOK_MOTOR as D, P_AMB, P_THRUST, TERMS, T_REF, actionOf, burnBackFor, burnLaw, burningAreas, crackArea, fire, frameAt, freeSpace, grainOd, isPlain, leavesWall, nozzleLoss, nozzlesOf, propOf, segmentsOf, strengths, thrustOf, type Firing, type FiringConditions, type Frame, type MotorDesign, type Term } from '../src/lib/game/motor.ts';
import { MU, burnPort, stayTime } from '../src/lib/game/portburn.ts';
import { airAt } from '../src/lib/game/exhaust.ts';
import { CONTRACT, PORTS, SANDBOX, burnBackOf, choose, fieldsOf, maxExpected, randomDesign, rangeOf, review, setField, sizeThroat, startOf } from '../src/lib/game/contract.ts';
import { WOUND } from './game-samples.ts';
import { bulkMode } from '../src/lib/game/chamber.ts';
import { spaceOf } from '../src/lib/game/outline.ts';
import { onTheStand } from '../src/lib/game/record.ts';
import { randomMotor } from '../src/lib/game/options.ts';
import { stream } from '../src/lib/game/make.ts';
import { G0, action, burnedMass, losses, puffing, rangeNote, resultsOf, webTimes, whatIf, whatIfSteps, type Effect } from '../src/lib/game/results.ts';
import { PROPELLANTS } from '../src/lib/game/stock.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`);
const set = (d: MotorDesign, o: Record<string, number>) => Object.entries(o).reduce((e, [k, v]) => setField(e, k, v, true), d), rng = (s: number) => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const at = (d: MotorDesign, c: Partial<FiringConditions> = {}, bb = burnBackOf(d)) => ({ d, bb, tempC: 20, dry: 12, f: fire(d, { tempC: 20, ...c }, bb) }), bb = burnBackOf(SANDBOX), good = fire(SANDBOX, { tempC: 20 }, bb);
/** Gas through the throat ÷ propellant. The gas is that of the pressure at the nozzle and of the c* that is delivered, as long as the throat chokes, and the frame says the same. */
const balance = (d: MotorDesign, f: Firing) => { let m = 0; const P = propOf(d), q = (g: Frame) => { if (g.p > 2 * P_AMB) near(g.mdot, (g.p * Math.PI * g.throat ** 2) / 4 / (g.cEff * P.cStar), 1e-9, 'flow'); return g.mdot; }; for (let i = 1; i < f.frames.length; i++) m += ((q(f.frames[i]) + q(f.frames[i - 1])) / 2) * (f.frames[i].t - f.frames[i - 1].t); return m / f.propMass; };
// two motors that met every line of the contract while the firing left erosive burning out
const TIGHT = [{ ...SANDBOX, port: { kind: 'star', points: 9, tipD: 100, valleyD: 44 }, throatD: 45.5, wall: 0.9 }, { ...SANDBOX, port: { kind: 'star', points: 9, tipD: 100, valleyD: 46 }, throatD: 46, grainLength: 1000, wall: 0.95 }] as MotorDesign[];

test('erosive burning: the firing agrees with the finer march of the erosive-burning page', () => {
  const cases: [string, MotorDesign, number][] = [['sample', D, 20], ['round bore', { ...D, port: { kind: 'circular', d: 60 } }, 20], ['wound', WOUND, 20], ['tight star, hot', TIGHT[0], 60]];
  for (const [name, d, tempC] of cases) {
    const P = propOf(d), a = P.a * Math.exp(P.sigmaP * (tempC - T_REF)), fine = burn1D({ od: grainOd(d), length: d.grainLength, port: d.port, prop: { ...P, a }, gas: { gamma: P.gamma, cStar: P.cStar, mu: MU }, law: MUKUNDA_PAUL, throatD: d.throatD, sec: section(grainOd(d), d.grainLength, d.port, 240) });
    const f = fire(d, { tempC, wear: 0, holds: true, off: ['combustion'] }, burnBackOf(d)), a0 = f.frames[0]; assert.ok(fine.ok); // the page takes all of c*
    near(a0.pHead, fine.start.pHead, 0.005, `${name}, start`); near(a0.p, fine.trace[0].p0, 0.005, `${name}, start at the nozzle`); near(a0.eta - 1, fine.trace[0].etaMax - 1, 0.15, `${name}, rate at the aft end`); near(f.peak, fine.peak.p, 0.01, `${name}, peak`);
  }
});

test('how much faster the end of the charge burns is read at its end, not in the middle of the last twelfth', () => {
  for (const [name, d] of [['sample', D], ['round bore', { ...D, port: { kind: 'circular', d: 60 } }], ['tight star', TIGHT[0]]] as [string, MotorDesign][]) {
    const P = propOf(d), fine = burn1D({ od: grainOd(d), length: d.grainLength, port: d.port, prop: { ...P }, gas: { gamma: P.gamma, cStar: P.cStar, mu: MU }, law: MUKUNDA_PAUL, throatD: d.throatD, sec: section(grainOd(d), d.grainLength, d.port, 240) }); assert.ok(fine.ok);
    near(fire(d, { tempC: T_REF, wear: 0, holds: true, off: ['combustion'] }, burnBackOf(d)).frames[0].eta - 1, fine.trace[0].etaMax - 1, 0.04, name); // it was 9% to 12% short
  }
});

test('the gas sweeps the bore and not the burning ends: a motor of segments starts at the pressure of a march of its own', () => {
  const d: MotorDesign = { ...SANDBOX, port: { kind: 'circular', d: 76 }, segments: 4, ends: 2, grainLength: 1200, throatD: 48, exitD: 135 }, P = propOf(d), g = P.gamma, s = segmentsOf(d), A = (Math.PI * 76 ** 2) / 4, face = (Math.PI * grainOd(d) ** 2) / 4 - A, At = (Math.PI * 48 ** 2) / 4, still = (p: number) => P.a * p ** P.n, cut = 60, dx = s.each / cut;
  // p (1 + g M²) stays the same along the port, and the flow is p M √(1 + (g − 1) M²/2) times a constant: M for a flow by halving
  const speed = portSpeed(P.cStar, g), machAt = (m: number, F: number) => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const M = (lo + hi) / 2; if ((M * Math.sqrt(1 + ((g - 1) / 2) * M * M)) / (1 + g * M * M) < (m * speed) / F) lo = M; else hi = M; } return lo; };
  const made = (pH: number) => { let m = 0; const p = () => pH / (1 + g * machAt(m, pH * A) ** 2), end = () => { m += 1e-9 * P.rhoP * face * still(p()); }; for (let k = 0; k < s.n; k++) { end(); for (let i = 0; i < cut; i++) { const q = p(), r = still(q), e = m > 0 ? mukundaPaul(m / (A * 1e-6), P.rhoP, r / 1000, 0.076, MU, MUKUNDA_PAUL).eta : 1; m += 1e-9 * P.rhoP * Math.PI * 76 * dx * r * e; } end(); }
    const M = machAt(m, pH * A); return { m, p0: (pH / (1 + g * M * M)) * (1 + ((g - 1) / 2) * M * M) ** (g / (g - 1)) }; };
  let lo = 1, hi = 20; for (let i = 0; i < 40; i++) { const x = (lo + hi) / 2, q = made(x); if ((q.m * P.cStar) / At > q.p0) lo = x; else hi = x; }
  near(fire(d, { tempC: T_REF, wear: 0, holds: true, off: ['combustion'] }, burnBackOf(d)).frames[0].pHead, lo, 0.01, 'at the front, MPa'); // with the rate of the bore on the ends it was 6% more
});

test('with no erosive law, and a wide port, the firing is the uniform-pressure model', () => {
  const d = set(SANDBOX, { throatD: 16 }), f = fire(d, { tempC: 20, wear: 0, erosion: 0, holds: true }, bb), P = propOf(d), eq = (kn: number, cEff: number) => equilibriumPressure({ ...P, cStar: cEff * P.cStar, kn }), At = (Math.PI * 16 ** 2) / 4;
  for (const g of f.frames.filter((q) => q.y > 1 && q.y < 0.9 * bb.web)) { const i = bb.steps.findIndex((s) => s.y > g.y), [a, b] = [bb.steps[i - 1], bb.steps[i]], kn = (a.burnArea + ((g.y - a.y) / (b.y - a.y)) * (b.burnArea - a.burnArea)) / At; near(g.p, eq(kn, g.cEff), 0.004, `web ${g.y}`); near(g.pHead, g.p, 1e-3); assert.equal(g.eta, 1); }
});

test('more erosion, a higher start and an aft end that is gone sooner', () => {
  const [off, on, twice] = [0, 1, 2].map((erosion) => at(TIGHT[0], { erosion, wear: 0, holds: true })), first = (q: typeof on) => webTimes(q.f, q.bb.web);
  assert.ok(off.f.frames[0].pHead < 0.75 * on.f.frames[0].pHead && on.f.frames[0].pHead < 0.8 * twice.f.frames[0].pHead); assert.equal(off.f.frames[0].eta, 1); assert.ok(off.f.frames[0].pHead > off.f.frames[0].p); // the gas still speeds up
  assert.ok(first(off).aft >= first(off).front && first(on).aft < first(on).front - 0.2 && first(twice).aft < first(on).aft);
  for (const q of [off, on, twice]) near(balance(q.d, q.f), 1, 0.01); near(on.f.impulse, off.f.impulse, 0.02);
});

test('the front of the charge decides the burst, the hoop stress and the peak', () => {
  assert.ok(good.frames.slice(0, -1).every((g) => g.pHead > g.p || (g.pHead === g.p && g.p < 1.0001 * P_AMB))); near(good.peak, Math.max(...good.frames.map((g) => g.pHead)), 1e-12); // the last of the gas hardly moves
  const f = fire(TIGHT[0], { tempC: 60 }, burnBackOf(TIGHT[0])), free = fire(TIGHT[0], { tempC: 60, holds: true }, burnBackOf(TIGHT[0])), lim = Math.min(...Object.values(strengths(TIGHT[0]))), weak = fire({ ...TIGHT[0], uts: (1520 * free.peak * 0.99) / lim }, { tempC: 60 }, burnBackOf(TIGHT[0]));
  assert.equal(f.burst, null); assert.ok(weak.burst && weak.burst.t === 0 && weak.frames[0].p < weak.burstPressure, 'the nozzle end alone would have held'); near(weak.frames[0].pHead, weak.burstPressure, 1e-12);
});

test('motors that were only safe without erosive burning now miss the burst line', () => {
  for (const d of TIGHT) { const b = burnBackOf(d), r = review(d, b), line = r.checks.find((c) => c.key === 'burst')!, old = fire(d, { tempC: 60, erosion: 0, holds: true }, b); assert.ok(r.hot.burstPressure / old.peak > 1.5, 'it passed before'); assert.ok(!line.pass && +line.value < 1.25, line.value); assert.ok(r.checks.find((c) => c.key === 'port')!.pass); assert.match(r.checks.find((c) => c.key === 'port')!.working.join(' '), /without erosive burning.* times as fast/); }
  assert.ok(review(D).pass);
});

test('every design fires: the gas is the propellant, and nothing runs backwards', () => {
  const r = rng(11), all: [string, MotorDesign, FiringConditions][] = [];
  for (let i = 0; i < 70; i++) all.push([`random ${i}`, randomDesign(r), { tempC: 20 }]);
  for (let i = 0; i < 70; i++) { let d: MotorDesign = setField({ ...SANDBOX, port: Object.values(PORTS)[i % 3] }, 'caseOd', 80 + 320 * r(), true, true); for (const f of fieldsOf(d, true)) if (f.key !== 'caseOd') { const [a, b] = rangeOf(f, d); d = setField(d, f.key, a + (b - a) * r(), true); } all.push([`wild ${i}`, d, { tempC: -60 + 140 * r(), wear: 0.6 * r(), erosion: 2 * r(), cracks: i % 4 ? undefined : { count: 8, depth: 30 } }]); }
  for (const kind of Object.values(PORTS)) for (let k = 0; k < 64; k += 5) { let d: MotorDesign = { ...SANDBOX, port: kind }; fieldsOf(d, true).forEach((f, i) => { d = setField(d, f.key, rangeOf(f, d)[(k >> i % 6) & 1], true); }); all.push([`corner ${kind.kind} ${k}`, d, { tempC: k & 1 ? 80 : -60, wear: k & 4 ? 0.6 : 0 }]); }
  for (const [name, d, c] of all) {
    const f = fire(d, { ...c, holds: true }, burnBackOf(d, 160)), q = f.frames; assert.ok(q.length > 20 && q.every((g) => Object.values(g).every(Number.isFinite)), name);
    assert.ok(q.every((g, i) => !i || (g.t >= q[i - 1].t && g.y >= q[i - 1].y - 1e-9 && g.yAft >= q[i - 1].yAft - 1e-9)), `${name}: something goes back`); const l = f.throat, N = Math.sqrt(nozzlesOf(d)), D = q[0].throat; if (l) assert.ok(l.lost.every((v, i) => !i || v >= l.lost[i - 1]) && q.every((g, i) => Math.abs(g.throat - D - 2 * N * (l.lost[i] - l.dep[i])) < 1e-6 * D), `${name}: the throat is its wall, less what lies on it`); /* a wall that is lost does not come back, but a layer of particles can narrow the throat for a while */ assert.ok(q.every((g) => g.pHead >= g.p * 0.9999 && g.eta >= 1), `${name}: front below the nozzle`);
    near(balance(d, f), 1, f.peak > 5e4 ? 0.02 : 0.01, `${name}: mass`); /* four metres of rod in a narrow gap make 200,000 MPa, and there the steps are coarse */ assert.ok(q.slice(0, -1).every((g) => g.p >= P_AMB && g.F >= 0), `${name}: below the outside pressure`); assert.ok(f.action > 0 && f.action <= f.burnTime + 1e-9 && f.impulse >= 0, name); assert.equal(q[q.length - 1].p, 0);
    const g = frameAt(f, f.burnTime / 2); assert.ok(Object.values(g).every(Number.isFinite));
  }
  // the usual sizes close much better than the corners of the sandbox
  for (const d of [SANDBOX, ...TIGHT, set(SANDBOX, { throatD: 60 }), { ...SANDBOX, port: { kind: 'circular', d: 40 } } as MotorDesign]) near(balance(d, fire(d, { tempC: 20, holds: true }, burnBackOf(d))), 1, 0.002, JSON.stringify(d.port));
});

test('cracks make more gas sooner, but no gas out of nothing', () => {
  for (const d of [SANDBOX, { ...SANDBOX, port: { kind: 'circular', d: 80 } } as MotorDesign, WOUND]) { const b = burnBackOf(d), sound = fire(d, { tempC: 20, holds: true }, b); assert.deepEqual(burningAreas(b, d.grainLength), b.steps.map((s) => s.burnArea));
    for (const [count, depth] of [[1, 10], [3, 10], [6, 20], [6, 26], [12, 50]]) { const c = { count, depth }, f = fire(d, { tempC: 20, holds: true, cracks: c }, b), all = burningAreas(b, d.grainLength, c), at = `${d.port.kind} ${count} × ${depth} mm`;
      near(balance(d, f), 1, 0.005, `${at}: gas ÷ propellant`); near(all.reduce((v, a, i) => (i ? v + ((a + all[i - 1]) / 2) * (b.steps[i].y - b.steps[i - 1].y) : 0), 0), b.propVolume, 0.01, `${at}: volume`); assert.ok(f.frames[0].pHead > sound.frames[0].pHead, at); near(f.impulse, sound.impulse, depth > 30 ? 0.1 : 0.03, `${at}: impulse`); near(all[0], b.steps[0].burnArea + crackArea(c, d.grainLength, b.web, 0), 1e-9); }
  }
});

test('a port smaller than the throat: the port sets the flow, and the front of the charge pays for it', () => {
  const d = set({ ...SANDBOX, port: { kind: 'circular', d: 40 } }, { throatD: 56, grainLength: 1600 }), b = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, b), a = f.frames[0], J = b.portArea0 / ((Math.PI * 56 ** 2) / 4); assert.ok(J < 0.6);
  assert.ok(a.pHead > 1.9 * a.p, `${a.pHead} at the front, ${a.p} at the nozzle`); near(balance(d, f), 1, 0.01); near(f.frames[60].p / f.frames[60].pHead, 1, 0.1); // the port has opened by then
});

test('the answer does not depend on the number of lengths and steps', () => {
  const P = propOf(SANDBOX), run = (lengths: number, steps: number) => { let peak = 0, start = 0; burnPort({ bb, area: (s) => s.burnArea, rhoP: P.rhoP, a: P.a, n: P.n, cStar: P.cStar, gamma: P.gamma, erosion: 1, throatD: SANDBOX.throatD, wear: () => 0, floor: P_AMB, lengths, steps }, (m) => { start ||= m.pHead; peak = Math.max(peak, m.pHead); return false; }); return { peak, start }; };
  const a = run(12, 80), z = run(48, 320); near(a.start, z.start, 1e-3); near(a.peak, z.peak, 3e-3);
});

test('a pressure that rises to the end of the burn: the moment before the charge burns out is fired too, and the peak is that of a much finer march', () => {
  // a short tube has next to no erosive burning, so its lengths burn out nearly together and the pressure rises until then. A long one burns out from the nozzle end forward
  const tube = (od: number, bore: number, grainLength: number, throatD: number) => ({ ...setField(SANDBOX, 'caseOd', od, true), port: { kind: 'circular', d: bore }, grainLength, throatD, exitD: 2.8 * throatD, segments: 1, ends: 0 }) as MotorDesign;
  const march = (d: MotorDesign, table: number, lengths: number, steps: number) => { const P = propOf(d), b = burnBackFor(d, table, 40), all: { y: number; p: number }[] = []; burnPort({ bb: b, area: (s) => s.burnArea, rhoP: P.rhoP, a: P.a, n: P.n, cStar: P.cStar, gamma: P.gamma, erosion: 1, throatD: d.throatD, wear: () => 0, floor: P_AMB, lengths, steps }, (m) => { all.push({ y: m.y / b.web, p: m.pHead }); return false; }); const top = all.reduce((a, m) => (m.p > a.p ? m : a)); return { n: all.length, peak: top.p, at: top.y }; };
  const short = tube(80, 30, 300, 13), long = tube(200, 70, 900, 43), game = march(short, 160, 12, 80), fine = march(short, 3200, 48, 1600);
  near(game.peak, fine.peak, 1e-3, 'short tube'); assert.ok(game.at > 0.9995 && game.at < 1, `the peak is the last moment with all of the charge alight: ${game.at}`); assert.ok(fine.at > 0.9995, String(fine.at)); // without the stop a hair before the end, the last frame with all of it lay at 0.9906 of the web, and the peak was 0.9% low
  near(march(long, 160, 12, 80).peak, march(long, 3200, 48, 1600).peak, 1e-3, 'long tube'); const f = fire(short, { tempC: 20, holds: true }), last = f.frames.reduce((a, g) => (g.pHead > a.pHead ? g : a)); assert.equal(last.pHead, f.peak); assert.ok(last.y > 0.9995 * f.bb.web && last.y < f.bb.web, `${last.y} of ${f.bb.web}`);
  assert.ok(game.n <= 84 && good.frames.length <= 102, `the stop costs a frame or two: ${game.n} and ${good.frames.length}`); // 82 and 101 without it
});

test('the last frame lies at the end of the burn, not up to a whole step after it', () => {
  const off: number[] = []; for (let i = 0; i < 60; i++) { const d = randomMotor(stream(i, 77)); if (!isPlain(d)) continue; const P = propOf(d), b = burnBackFor(d, 160, 40), end = (steps: number) => { let t = 0; burnPort({ bb: b, area: (s) => s.burnArea, rhoP: P.rhoP, a: P.a, n: P.n, cStar: P.cStar, gamma: P.gamma, erosion: 1, throatD: d.throatD, wear: () => 0, floor: P_AMB, lengths: 12, steps }, (m) => { t = m.t; return false; }); return t; }; off.push(end(80) / end(1600) - 1); }
  const size = off.map(Math.abs).sort((a, b) => a - b), mean = off.reduce((a, b) => a + b) / off.length; assert.ok(off.length > 25 && size[size.length >> 1] < 5e-4 && size[size.length - 1] < 3e-3, `half of them within ${size[size.length >> 1]}, all within ${size[size.length - 1]}`); assert.ok(Math.abs(mean) < 2e-4, `on average ${mean}`); // before version 7 of the orders 0.14%, 0.46% and nearly always late
});

test('the action time runs from a tenth of the peak up to a tenth of the peak down', () => {
  const g = (t: number, pHead: number): Frame => ({ ...good.frames[0], t, pHead }), tri = [g(0, 0), g(1, 10), g(2, 10), g(4, 0)]; assert.deepEqual(actionOf(tri).map((v) => +v.toFixed(9)), [0.1, 3.8]);
  assert.deepEqual(actionOf([g(0, 5), g(2, 5)]), [0, 2]); assert.deepEqual(actionOf([g(0, 5)]), [0, 0]);
  const [a, b] = actionOf(good.frames); near(good.action, b - a, 1e-12); near(frameAt(good, b).pHead, 0.1 * good.peak, 1e-9); assert.ok(good.action < 0.85 * good.burnTime);
});

test('the nozzle loses more with more particles and in a smaller throat, and the sample keeps its impulse in the cold', () => {
  const lost = (o: Record<string, number>, v = 'a') => nozzleLoss(set(choose(SANDBOX, 'propellant', v), o)).particles; near(lost({ throatD: 50 }), (0.04 * 0.28) / 0.3, 1e-9); assert.ok(lost({ throatD: 20 }) > lost({ throatD: 60 }) && lost({}, 'b') > lost({}, 'a') && lost({}, 'c') < 0.005);
  for (const v of Object.keys(PROPELLANTS)) for (const throatD of [14, 68]) { const l = lost({ throatD }, v); assert.ok(l >= 0 && l <= 0.15); }
  assert.ok(fire(D, { tempC: CONTRACT.tCold }).impulse >= 75e3);
});

test('mean thrust, mean mass flow and specific impulse agree, and so do web, rate and time', () => {
  for (const d of [SANDBOX, ...TIGHT, set(SANDBOX, { segments: 3, ends: 2 }), choose(SANDBOX, 'propellant', 'e')]) {
    const o = at(d, { holds: true }), rows = Object.fromEntries(resultsOf(o).map((r) => [r.key, r])), n = (k: string) => rows[k].value.match(/[\d.]+/g)!.map(Number), act = action(o.f);
    const isp = (1000 * n('thrust')[0]) / n('flow')[0] / G0; near(isp, n('isp')[0], 0.03, 'mean thrust ÷ mean flow'); near(act.time, o.f.action, 1e-9); assert.ok(Math.abs(n('time')[1] - o.f.action) <= 0.051);
    assert.ok(Math.abs(n('web')[0] / n('web')[1] - +rows.time.how[0].match(/case at ([\d.]+) s\.$/)![1]) <= 0.09, 'web ÷ rate'); assert.equal(rows.time.value.split(',')[0], onTheStand(d, o.f, o.bb, {}).report.burn.v.toFixed(1)); // the flame at the case, and the knee of the trace near(losses(d, o.f).real, o.f.impulse / o.f.propMass / G0, 1e-9); assert.equal(rows.isp.value, `${losses(d, o.f).real.toFixed(0)} s`);
  }
  const low = at(set(SANDBOX, { grainLength: 160 })), l = losses(low.d, low.f); near(l.real, low.f.impulse / low.f.propMass / G0, 1e-9); assert.ok(l.steps.every((s) => s.isp > -1e-6)); // thrust below zero counts as none in both
  for (const outside of [airAt(10).p, 1e-4, 0]) { const f = fire(SANDBOX, { tempC: 20, holds: true, outside }, bb), q = losses(SANDBOX, f, outside); near(q.real, f.impulse / f.propMass / G0, 1e-9); near(q.ideal - q.steps.reduce((a, s) => a + s.isp, 0), q.real, 1e-9); assert.ok(q.steps.every((s) => s.isp > -1e-6), `${outside} MPa outside: ${q.steps.map((s) => s.isp)}`); } // in a vacuum there is no best cone, and every line still has a number
});

test('where the specific impulse goes: seven steps, down to the impulse for each kilogram that burned, to a billionth', () => {
  const never = set(SANDBOX, { throatD: 68, r7: 2, grainLength: 300 }), names = ['Combustion not finished', 'Pressure below the peak', 'Jet off the wall', 'Exit cone not matched', 'Gas leaving at an angle', 'Particles lag behind the gas', 'Slow gas along the wall'];
  assert.ok(at(never, { holds: true }).f.peak < P_AMB / 0.55); // its throat never chokes
  for (const d of [SANDBOX, CONTRACT.rival.design, TIGHT[0], never]) for (const c of [{}, { tempC: -40 }, { tempC: 60, built: { rate: 1.03, area: 1.02, throat: 1.01, wall: 1, strength: 1 } }] as Partial<FiringConditions>[]) {
    const { f } = at(d, { ...c, holds: true }), l = losses(d, f), sum = l.steps.reduce((a, s) => a + s.isp, 0); assert.deepEqual(l.steps.map((s) => s.label), names); near(l.ideal - sum, f.impulse / (f.propMass * G0), 1e-9); near(l.real, f.impulse / (f.propMass * G0), 1e-9); assert.ok(l.steps.every((s) => s.isp > -1e-6), l.steps.map((s) => s.isp.toFixed(3)).join());
  }
  // each step answers to the one thing that it is called after
  const step = (o: Record<string, number>, i: number) => { const d = set(SANDBOX, o); return losses(d, at(d, { holds: true }).f).steps[i].isp; }; assert.ok(step({ exitD: 170 }, 2) > 2 * step({}, 2) && step({ exitD: 90 }, 3) > 2 * step({}, 3) && step({ coneDeg: 20 }, 4) > 1.5 * step({}, 4));
  const all = losses(SANDBOX, fire(SANDBOX, { tempC: 20, off: ['combustion'] }, bb)).steps[0].isp; assert.ok(Math.abs(all) < 1e-9 && step({}, 0) > 3);
});

test('the sliver that is left, with burning ends', () => {
  for (const [segments, ends] of [[1, 0], [3, 2], [8, 2], [8, 1]]) {
    const o = at(set(SANDBOX, { segments, ends }), { holds: true }), row = resultsOf(o).find((r) => r.key === 'web')!, said = +row.how.join(' ').match(/case: ([\d.]+)%/)![1], S = o.bb.steps; let late = 0, all = 0;
    for (let i = 1; i < S.length; i++) { const v = ((S[i].burnArea + S[i - 1].burnArea) / 2) * (S[i].y - S[i - 1].y); all += v; if (S[i - 1].y >= o.bb.web - 1e-9) late += v; } assert.ok(Math.abs(said - (100 * late) / all) < 1, `${segments} × ${ends}: ${said}% against ${(100 * late) / all}%`);
  }
  const gone = resultsOf(at(set({ ...SANDBOX, port: PORTS.circular }, { segments: 8, ends: 2 }), { holds: true })).find((r) => r.key === 'web')!; assert.ok(gone.how.includes('Nothing is left: the segments burn out from their ends first.')); assert.doesNotMatch(gone.say, /reaches the case/);
});

test('a burst at ignition and a motor with no thrust still give results without a NaN', () => {
  const boom = at(set(SANDBOX, { wall: 0.4, throatD: 30 })); assert.ok(boom.f.burst && boom.f.burst.t === 0 && boom.f.frames.length === 1 && burnedMass(boom.d, boom.f) === 0);
  const weak = set(SANDBOX, { throatD: 68, r7: 2 }), low = at(weak), still = at(weak, { off: ['separation'] }); assert.equal(still.f.impulse, 0); assert.ok(still.f.frames.every((g) => g.p < P_THRUST));
  assert.ok(low.f.impulse > 0 && low.f.impulse / low.f.propMass < 0.5 * (good.impulse / good.propMass)); // it is a weak motor and not a dead one: a jet that has left the wall still pushes
  for (const o of [boom, still, low]) for (const r of resultsOf(o)) assert.doesNotMatch(`${r.value} ${r.say} ${r.how.join(' ')}`, /NaN|Infinity|undefined|–/, r.key);
  const rows = Object.fromEntries(resultsOf(boom).map((r) => [r.key, r])); assert.match(rows.flow.label, /if it had held/); assert.equal(rows.impulse.value, '0.0 kN·s'); assert.notEqual(rows.exit.mark, 'bad'); assert.ok(losses(still.d, still.f).steps.every((s) => Number.isFinite(s.isp)));
  const cond = { tempC: 60, cracks: { count: 6, depth: 26 } }, own = { ...at(set(SANDBOX, { wall: 0.6 }), cond), tempC: 60, cond }; assert.ok(own.f.burst); const peak = +resultsOf(own).find((r) => r.key === 'peak')!.value.match(/[\d.]+/)![0]; near(peak, fire(own.d, { ...cond, holds: true }, own.bb).peak, 0.02, 'held with its own cracks');
});

test('no row of the results or of the reports has a hole in it, and each leads to a page: a good motor, one that burst, one that burst at once, and one that hardly pushes', () => {
  const run = (d: MotorDesign, c: Partial<FiringConditions> = {}) => { const bb = burnBackOf(d), tempC = c.tempC ?? 20, f = fire(d, { ...c, tempC }, bb), held = fire(d, { ...c, tempC, holds: true }, bb); return { d, bb, tempC, dry: 12, f, cond: { ...c, tempC }, report: onTheStand(d, f, bb).report, read: onTheStand(d, f, bb, { seed: 4 }).report, held }; };
  const motors = { good: run(SANDBOX), hot: run(CONTRACT.rival.design, { tempC: 60 }), burst: run(set(SANDBOX, { wall: 0.6 }), { tempC: 60 }), 'burst at once': run(set(SANDBOX, { wall: 0.4, throatD: 30 })), weak: run(set(SANDBOX, { throatD: 68, r7: 2 })), 'hardly any push': run(set(SANDBOX, { throatD: 68, r7: 2, grainLength: 160 })), 'no push': run(set(SANDBOX, { throatD: 68, r7: 2, grainLength: 160 }), { off: ['separation'] }), 'in thin air': run(SANDBOX, { outside: airAt(12).p }) };
  assert.ok(motors.burst.f.burst!.t > 0 && motors['burst at once'].f.burst!.t === 0 && motors['no push'].f.impulse === 0 && motors['hardly any push'].f.impulse > 0);
  for (const [name, o] of Object.entries(motors)) {
    const rows = resultsOf(o); for (const k of ['bond', 'ends', 'hotwall', 'throatmetal', 'cstar', 'lstar', 'r-peak', 'r-std', 'r-rise']) assert.ok(rows.some((r) => r.key === k), `${name}: ${k}`); assert.equal(new Set(rows.map((r) => r.key)).size, rows.length);
    for (const r of rows) { const all = [r.label, r.value, r.say, ...r.how].join(' '); assert.doesNotMatch(all, /NaN|Infinity|undefined|null|\[object| -\d/, `${name}: ${r.key} ${all}`); assert.ok(r.say.length > 20 && r.value, `${name}: ${r.key}`); assert.ok(existsSync(new URL(`../src/content/docs/${r.page}.mdx`, import.meta.url)), r.page); }
    for (const s of losses(o.d, o.f, o.cond.outside).steps) assert.ok(Number.isFinite(s.isp) && !/NaN|undefined/.test(s.say), `${name}: ${s.label}`);
  }
  assert.equal(resultsOf({ ...motors.good, report: undefined, read: undefined }).filter((r) => r.key.startsWith('r-')).length, 0, 'the report comes only with a record');
  // the throat before the burn is the one that was built, not the one that was drawn, so the growth is that of the firing
  const wide = at(SANDBOX, { holds: true, built: { rate: 1, area: 1, throat: 1.02, wall: 1, strength: 1 } }), row = resultsOf(wide).find((r) => r.key === 'wear')!, first = wide.f.frames[0].throat, last = wide.f.frames.at(-1)!.throat, close = (text: string, to: number) => assert.ok(Math.abs(+text - to) <= 0.0501, `${text} vs ${to}`);
  assert.ok(first > 1.005 * SANDBOX.throatD); const [was, is] = row.value.match(/[\d.]+/g)!; close(was, first); close(is, last); close(row.how[0].match(/[\d.]+/)![0], 100 * ((last / first) ** 2 - 1));
});

test('the full results judge the design: the made motor is only told, the jet is taken at its weakest, and the prying takes no points', () => {
  const row = (o: Parameters<typeof resultsOf>[0], k: string) => resultsOf(o).find((r) => r.key === k)!, built = { rate: 1, throat: 1, area: 1, wall: 0.97, strength: 0.94 }, plain = at(SANDBOX), made = { ...at(SANDBOX, { built }), tempC: 20, cond: { tempC: 20, built } }, card = review(SANDBOX, bb).checks;
  assert.ok(made.f.burstPressure < 0.95 * plain.f.burstPressure); assert.equal(row(made, 'burst').value, row(plain, 'burst').value); assert.equal(row(made, 'burst').value, card.find((c) => c.key === 'burst')!.value.match(/[\d.]+/)![0]); assert.equal(row(made, 'burst').mark, row(plain, 'burst').mark);
  assert.ok(row(made, 'burst').how.includes(`That is the motor as drawn. The motor of this firing, as it was built, holds ${made.f.burstPressure.toFixed(2)} MPa.`)); assert.doesNotMatch(row(plain, 'burst').how.join(), /as it was built/);
  for (const exitD of [100, 125, 150, 175]) { const o = at(set(SANDBOX, { exitD })), c = review(o.d, o.bb).checks.find((q) => q.key === 'nozzle')!, q = row(o, 'exit'); assert.equal(q.value, c.value, `${exitD} mm`); assert.equal(q.mark === 'bad', !c.pass, `${exitD} mm`); assert.match(q.how[1], /mean pressure of this firing/); }
  const pried = at(choose(set(SANDBOX, { wall: 1.6 }), 'joint', 'flange')); for (const n of [12, 14, 16, 18, 20, 24, 28]) { const q = row({ ...pried, d: { ...pried.d, bolts: { ...pried.d.bolts!, n } } }, 'bolt'); if (q.mark !== 'ok') { assert.equal(q.mark, 'note'); assert.match(q.how.join(' '), /takes no points for this/); } }
  const thread = row(at(choose(SANDBOX, 'joint', 'thread')), 'thread'); assert.equal(thread.mark, 'ok'); near(parseFloat(thread.value), strengths(choose(SANDBOX, 'joint', 'thread')).closure, 0.02); assert.equal(resultsOf(plain).some((r) => r.key === 'thread'), false);
});

test('what if: signs, limits, and a motor that hardly pushes', () => {
  const keys: Effect[] = ['peak', 'impulse', 'mass', 'time', 'burst', 'bond', 'port'], up = Object.fromEntries(whatIf(SANDBOX, true).map((c) => [c.key, c])), down = Object.fromEntries(whatIf(SANDBOX, true, 20, -0.05).map((c) => [c.key, c]));
  near(up.throatD.port, 100 * (1.05 ** -2 - 1), 1e-6); assert.ok(up.insulation.bond < -2 && down.insulation.bond > 2 && up.throatD.peak < 0 && down.throatD.peak > 0); assert.equal(down.points.to, '5'); assert.equal(up.temp.to, '40 °C'); assert.equal(down.temp.to, '0 °C'); assert.equal(up.temp.burst, 0); // the factor is always taken at +60 °C
  const edge = set(SANDBOX, { wall: 1.1 }), c = Object.fromEntries(whatIf(edge, true, 20, -0.05).map((q) => [q.key, q])); assert.equal(c.wall.limit.burst, 'breaks'); assert.equal(c.exitD.limit.burst, undefined); const poor = set(SANDBOX, { wall: 1.06 }) /* 1.02 until version 6: with a throat that waits the peak is 4% higher */, m = Object.fromEntries(whatIf(poor, true).map((q) => [q.key, q])); assert.equal(m.wall.limit.burst, 'meets');
  const poorest = set(SANDBOX, { throatD: 68, r7: 2, grainLength: 160 }), none = whatIf(poorest, true); assert.ok(at(poorest, { holds: true }).f.peak < 0.104); assert.ok(none.every((q) => keys.every((k) => Number.isFinite(q[k])))); // its throat never chokes, and still the gas pushes a little, since the jet may leave the wall
  const r = rng(5); for (let i = 0; i < 6; i++) { const d = randomDesign(r), jobs = whatIfSteps(d, true, 20, i % 2 ? 0.05 : -0.05); for (const job of jobs) { const q = job(); assert.ok(keys.every((k) => Number.isFinite(q[k])), `${q.key} ${JSON.stringify(q)}`); } }
});

test('outside the range of the burn law, and below 1 MPa, the results say so', () => {
  assert.equal(rangeNote(SANDBOX, 8), null); assert.match(rangeNote(SANDBOX, 174)!, /above/); assert.match(rangeNote(SANDBOX, 1.5)!, /below/); assert.match(rangeNote(SANDBOX, 0.5)!, /below/);
  for (const P of Object.values(PROPELLANTS)) assert.ok(P.range[0] >= 1 && P.range[1] > 8 && P.range[1] <= 20);
  const row = resultsOf(at(set(SANDBOX, { throatD: 14 }), { holds: true })).find((q) => q.key === 'peak')!; assert.equal(row.mark, 'warn'); assert.match(row.say, /a guess/);
  // at a low pressure the margin of L* says how near a motor is to burning in puffs. It takes the worst moment of the firing, while the throat still chokes
  const low = (o: Record<string, number>) => { const d = set(SANDBOX, o), q = at(d, { holds: true }); return { q, puff: puffing(d, q.f), row: resultsOf(q).find((r) => r.key === 'lstar')! }; }, calm = low({}), wide = low({ throatD: 90 }), none = low({ throatD: 68, r7: 2, grainLength: 300 });
  assert.equal(calm.row.mark, 'ok'); assert.ok(calm.puff!.margin > 5 && calm.puff!.p < 1); assert.match(calm.row.value, /^5\.0 m, 6\.\d times$/); assert.ok(wide.puff!.margin < calm.puff!.margin); for (const v of calm.q.f.frames) if (v.p > 0.2) assert.ok(bulkMode(SANDBOX, spaceOf(SANDBOX), { p: v.p, throat: v.throat, portArea: 0, rate: burnLaw(SANDBOX).a * v.p ** burnLaw(SANDBOX).n, free: v.free }).margin >= calm.puff!.margin - 1e-9);
  assert.equal(none.puff, null); assert.equal(none.row.mark, 'warn'); assert.match(none.row.say, /never chokes.*may not keep burning/);
});

test('the start of the firing in words', () => {
  const o = at(D), s = startOf(D, o.f, o.bb); near(s.even, fire(D, { tempC: 20, erosion: 0 }, o.bb).frames[0].pHead, 1e-12); // the first instant alone gives the same as the whole firing
  assert.ok(s.p > 1.05 * s.even && s.eta > 1.15); assert.match(s.say, /it would be 5\.3 MPa without erosive burning/); assert.match(startOf(D, fire(D, { tempC: 20, erosion: 0 }, o.bb), o.bb, { tempC: 20, erosion: 0 }).say, /switched off/);
  const wide = at(setField(SANDBOX, 'caseOd', 400, true, true), { holds: true }); assert.match(startOf(wide.d, wide.f, wide.bb).say, /too slow to change/);
  const slow = at(choose(set(SANDBOX, { throatD: 62, grainLength: 2600, valleyD: 34, tipD: 92 }), 'propellant', 'd'), { holds: true }); assert.match(startOf(slow.d, slow.f, slow.bb).say, /a trend, not a prediction/);
  near(fire(sizeThroat(TIGHT[0], 9), { tempC: 20, holds: true }, burnBackOf(TIGHT[0])).peak, 9, 0.02); assert.ok(maxExpected(D, o.f).p > o.f.peak);
});

test('a firing stays quick', () => {
  const t = performance.now(); for (let i = 0; i < 40; i++) fire(SANDBOX, { tempC: 20 }, bb); const each = (performance.now() - t) / 40; assert.ok(each < 25, `${each} ms`); // 3 to 5 ms on a quiet machine
});

// ---- each part of the model alone, and all of them together ----
// three motors: the sandbox, a bid with a lighter case and a wide cone, and a thin long one. Impulse in kN·s, pressure in MPa, times in s
const RIVAL = { ...SANDBOX, wall: 1, insulation: 3.9, endInsulation: 7.6, grainLength: 875, port: { kind: 'star', points: 6, tipD: 118, valleyD: 58 }, throatD: 44.3, exitD: 140, bolts: { n: 20, size: 6, cls: '10.9' } } as MotorDesign;
const LONG = { ...SANDBOX, caseOd: 120, wall: 1.6, insulation: 2.5, endInsulation: 5, port: { kind: 'star', points: 7, tipD: 66, valleyD: 40 }, grainLength: 1150, throatD: 35.5, exitD: 96, bolts: { n: 16, size: 6, cls: '10.9' } } as MotorDesign;
const THREE = [SANDBOX, RIVAL, LONG].map((d) => ({ d, bb: burnBackOf(d) })), only = (...on: Term[]) => ({ holds: true, off: TERMS.filter((t) => !on.includes(t)) }), within = (a: number, b: number, tol: number, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} vs ${b}`);

test('with every new part switched off, the firing is the one it was before', () => {
  const was = [[[8.0284, 7.2128, 78.593], [9.0559, 6.3984, 79.561], [9.813, 5.9071, 80.159]], [[7.0369, 7.7564, 77.66], [7.9375, 6.881, 78.992], [8.6011, 6.3529, 79.812]], [[8.7012, 3.8531, 35.676], [9.8264, 3.4219, 36], [10.656, 3.1612, 36.198]]]; // what version 6 of the orders gave for a throat that does not wear. Until then this part of the model was switched back to a steady 0.1 mm/s; since version 7 there is no such rate, and without the wear the throat stays as it is drawn
  THREE.forEach(({ d, bb }, i) => [-40, 20, 60].forEach((tempC, j) => { const f = fire(d, { tempC, outside: 0.1013 /* the rounded pressure that the game had before version 8 */, ...only() }, bb), [peak, act, imp] = was[i][j]; within(f.peak, peak, 1e-4); within(f.action, act, 1e-4); within(f.impulse / 1000, imp, 1e-3); assert.ok(f.frames.every((g) => g.cEff === 1)); }));
});

test('the jet that leaves the wall: more thrust in the tail, and nothing else changes', () => {
  const want = [[79.39, 80.25, 80.77], [78.92, 80.08, 80.79], [35.88, 36.18, 36.36]]; // here too the numbers are those of version 6 with a throat that stays as it is
  THREE.forEach(({ d, bb }, i) => [-40, 20, 60].forEach((tempC, j) => { const f = fire(d, { tempC, ...only('separation') }, bb), old = fire(d, { tempC, ...only() }, bb); within(f.impulse / 1000, want[i][j], 0.02, `motor ${i} at ${tempC} °C`); assert.equal(f.peak, old.peak); assert.equal(f.burnTime, old.burnTime);
    f.frames.forEach((g, k) => { const o = old.frames[k]; assert.equal(g.p, o.p); if (g.p >= leavesWall(d, g.throat)) near(g.F, o.F, 1e-12); else assert.ok(g.F >= o.F); near(g.F, thrustOf(d, g.p, g.throat), 1e-12); }); }));
  near(thrustOf(SANDBOX, 5, 50, 0) - thrustOf(SANDBOX, 5, 50, 0.05), (1 - nozzleLoss(SANDBOX).particles - 0.01) * 0.05 * (Math.PI / 4) * SANDBOX.exitD ** 2, 1e-9, 'a full cone: the outside pressure acts on the exit'); assert.equal(thrustOf({ ...SANDBOX, exitD: 400 }, 0.2, 28), 0, 'and never below zero');
  // held at zero, the thrust never falls while the pressure rises, for every cone of the sandbox and wider. The widest ones give nothing in the last of the tail
  for (const exitD of [60, 90, 97, 121.4, 190, 230]) { const d = { ...SANDBOX, throatD: 14, exitD }, top = 1.5 * leavesWall(d); let was = 0; for (let i = 0; i <= 1500; i++) { const p = P_AMB * (top / P_AMB) ** (i / 1500), F = thrustOf(d, p); assert.ok(F >= was - 1e-9, `area ratio ${(exitD / 14) ** 2}: ${was} N then ${F} N at ${p} MPa`); was = F; } }
  for (const [exitD, p0] of [[121.4, 0.244], [190, 0.472]]) { const d = { ...SANDBOX, throatD: 14, exitD }; assert.equal(thrustOf(d, p0 - 0.003), 0); assert.ok(thrustOf(d, p0 + 0.003) > 0); }
});

test('combustion that is not finished: the gas that stays longer burns better, and the pressure and the impulse fall', () => {
  const want = [[8.94, 6.455, 78.1, 0.966, 0.9918], [7.825, 6.948, 77.31, 0.963, 0.991], [9.549, 3.472, 34.93, 0.955, 0.982]], stay = [[7.7, 24.9], [6.9, 23.6], [4.4, 15.5]]; // of version 6 with a throat that stays as it is; the gas then stays a little longer at last
  THREE.forEach(({ d, bb }, i) => { const f = fire(d, { tempC: 20, ...only('combustion') }, bb), P = propOf(d), [peak, act, imp, start, late] = want[i], out = f.frames.find((g) => Math.max(g.y, g.yAft) >= 0.999 * bb.web)!, ms = (g: Frame) => 1000 * stayTime(g.free, (Math.PI * g.throat ** 2) / 4, P.cStar, P.gamma);
    near(f.peak, peak, 0.002); near(f.action, act, 0.002); near(f.impulse / 1000, imp, 0.002); within(f.frames[0].cEff, start, 6e-4); within(out.cEff, late, 6e-4); within(ms(f.frames[0]), stay[i][0], 0.06); within(ms(out), stay[i][1], 0.12); assert.ok(f.frames.slice(0, -1).every((g, k) => !k || g.cEff >= f.frames[k - 1].cEff - 1e-4)); });
  // the free volume: the port and the ends at first, and all of the charge as well at last
  near(good.frames[0].free, freeSpace(SANDBOX, bb), 1e-9); within(good.frames[0].free / 1e6, 7.2, 0.03); near(good.frames[good.frames.length - 1].free, freeSpace(SANDBOX, bb) + bb.propVolume, 3e-4);
  // a c* that is 3% low all the time, as in the worked example of the static-firing page. With hardly any particles nothing is lost
  const flat = fire({ ...SANDBOX, mix: { cStar: 0.97 * propOf(SANDBOX).cStar } }, { tempC: 20, ...only() }, bb); near(flat.peak, 8.641, 1e-3); near(flat.action, 6.504, 1e-3); near(flat.impulse / 1000, 76.82, 1e-3); assert.ok(fire(choose(SANDBOX, 'propellant', 'c'), { tempC: 20 }, bb).frames[0].cEff > 0.99);
});

test('the drop of pressure along the port hangs on port ÷ throat alone, also when c* is not all delivered', () => {
  // a round port of one size at the first instant, against the closed form that the notes of the chamber use as well (gasAt)
  for (const v of ['a', 'b']) for (const J of [1.05, 1.2, 1.5, 2, 4]) for (const off of [[], ['combustion']] as Term[][]) { const d = { ...choose(SANDBOX, 'propellant', v), port: { kind: 'circular', d: 40 }, throatD: 40 / Math.sqrt(J) } as MotorDesign, g = fire(d, { tempC: 20, erosion: 0, wear: 0, holds: true, off }, burnBackOf(d)).frames[0]; near(g.pHead / g.p, constantPort(J, propOf(d).gamma).totalDrop, 2e-4, `${v}, port ÷ throat ${J}, c* ${g.cEff}`); assert.ok(off.length ? g.cEff === 1 : g.cEff < 0.99); }
});

test('the throat wears with the gas, with its size and with its pressure', () => {
  const grow = (f: Firing) => 100 * ((f.frames[f.frames.length - 1].throat / f.frames[0].throat) ** 2 - 1), m = (v: string, D0: number) => ({ ...choose(SANDBOX, 'propellant', v), throatD: D0 });
  // the four gases, each with the throat that gave 8.5 MPa until version 6, when graphite lost 5.3, 4.9, 4.4 and 4% of its area: the cool gas (f) hardly touches it now, and without the wear nothing opens
  for (const [v, D0, share] of [['a', 42.9, 2.53], ['b', 48.9, 2.84], ['c', 43.4, 2.39], ['f', 32.6, 0.11]] as const) { const fixed = fire(m(v, D0), { tempC: 20, ...only() }, bb), f = fire(m(v, D0), { tempC: 20, ...only('wear') }, bb); assert.equal(grow(fixed), 0); within(grow(f), share, 0.03, v); assert.ok(f.peak < fixed.peak, v); }
  const lost = (d: MotorDesign, more = {}) => fire(d, { tempC: 20, holds: true, ...more }).throat!.lost.at(-1)!; assert.ok(lost(m('a', 40)) > 1.3 * lost(m('a', 48)), 'a smaller throat has more pressure too'); near(lost(SANDBOX, { wear: 2 }) / lost(SANDBOX), 2, 0.12, 'twice the wear');
});

test('a motor with more burning area has more charge, and its specific impulse stays honest', () => {
  for (const [area, isp] of [[0.99, 227.4], [1, 227.8], [1.01, 228.1]]) { const built = { rate: 1, throat: 1, area, wall: 1, strength: 1 }, f = fire(SANDBOX, { tempC: 20, built, ...only('mass') }, bb), all = fire(SANDBOX, { tempC: 20, built, holds: true }, bb); near(f.propMass, good.propMass * area, 1e-12); within(f.impulse / f.propMass / G0, isp, 0.05); near(balance(SANDBOX, all), 1, 0.002); near(balance(SANDBOX, fire(SANDBOX, { tempC: 20, built, ...only() }, bb)), area, 0.002, 'as it was'); }
});

test('all together: the numbers of the three motors, the gas is the charge, and no pressure below the outside', () => {
  // since version 7 the throat waits before it wears, and it wears less in all three: the first opens by 2.4% of its area and not by 5.3%, so the peak is 3 to 4% higher and the impulse 0.3% more. The second simulation (game-second) finds the same numbers in its own steps
  const want = [[[7.762, 7.298, 77.87], [8.7, 6.481, 78.71], [9.386, 5.987, 79.22]], [[6.82, 7.85, 77.2], [7.665, 6.968, 78.35], [8.272, 6.437, 79.05]], [[8.37, 3.914, 34.81], [9.432, 3.477, 35.1], [10.212, 3.213, 35.28]]], isp = [222.9, 225.3, 226.8];
  THREE.forEach(({ d, bb }, i) => [-40, 20, 60].forEach((tempC, j) => { const f = fire(d, { tempC, holds: true }, bb), [peak, act, imp] = want[i][j], m = `motor ${i} at ${tempC} °C`; near(f.peak, peak, 0.003, m); near(f.action, act, 0.003, m); near(f.impulse / 1000, imp, 0.003, m); if (!i) near(f.impulse / f.propMass / G0, isp[j], 0.003, m);
    const all = balance(d, f), last = f.frames[f.frames.length - 1]; assert.ok(all > 0.999 && all < 1.002, `${m}: gas ÷ charge ${all}`); assert.ok(f.frames.slice(0, -1).every((g) => g.p >= P_AMB && g.pHead >= g.p && g.mdot > 0)); assert.equal(last.p, 0); assert.equal(last.mdot, 0); }));
  within(good.frames[0].pHead, 5.66, 0.005, 'first level');
});

test('higher up the same motor pushes harder, because less air pushes back', () => {
  const run = (outside?: number, more = {}) => fire(SANDBOX, { tempC: 20, outside, ...only('separation'), ...more }, bb), sea = run().impulse;
  for (const [km, gain] of [[1.5, 1.4], [3, 2.7], [10, 6.8]]) within(100 * (run(airAt(km).p).impulse / sea - 1), gain, 0.2, `${km} km`); const space = run(0); within(space.impulse / space.propMass / G0, 251.7, 0.1, 'in vacuum');
  // the full model: the burn itself hardly notices, the tail goes down to the new outside pressure, and the default is sea level
  const high = fire(SANDBOX, { tempC: 20, holds: true, outside: airAt(10).p }, bb), low = fire(SANDBOX, { tempC: 20, holds: true, outside: P_AMB }, bb); near(high.peak, low.peak, 1e-6); near(Math.min(...high.frames.slice(0, -1).map((g) => g.p)), airAt(10).p, 1e-3); assert.equal(low.impulse, fire(SANDBOX, { tempC: 20, holds: true }, bb).impulse); near(balance(SANDBOX, high), 1, 0.002);
});

test('high up, the nozzle rows are judged by the pressure there', () => {
  const d = SANDBOX, bb = burnBackOf(d), of = (outside: number) => { const cond = { tempC: 20, outside }; return resultsOf({ d, f: fire(d, cond, bb), bb, tempC: 20, dry: 20, cond }).find((r) => r.key === 'exit')!.how[1]; }, ratio = (s: string) => +/it is ([\d.]+)/.exec(s)![1];
  const sea = ratio(of(P_AMB)), high = ratio(of(P_AMB / 80)); assert.ok(Math.abs(high / sea / 80 - 1) < 0.1, `${sea} ${high}: the same jet against 80 times less`); assert.ok(+/best area ratio is (\d+(?:\.\d+)?)/.exec(of(P_AMB / 80))![1] > 60);
});
