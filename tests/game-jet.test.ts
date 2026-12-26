// The exhaust as the numbers of the motor say: a flame as long as the solved jet, noise from the jet at the outside pressure and not from the cone, a second flame that needs a hot exit, the infrared reading of the
// exhaust by the band formula, smoke that climbs with the heat of the motor, and loudness as the ear weights it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { FlowSolver } from '../src/lib/game/cfd.ts';
import { BAND, CATCHES, FLAME_MOST, FLAME_SHARE, GRID_END, JET, LENGTH, LIFT_MOST, LOUDEST, SAFE, STILL, THIN, aCurve, at100, buoyancy, flameOf, fullJet, heatFlow, jetOf, jobsFor, liftAt, liftFirst, liftOf, likened, loudness, loudnessA, noiseOf, pack, plumeEmissivity, plumeReads, quietFrom, reachBetween, reachOf, sketch, type Level } from '../src/lib/game/exhaust.ts';
import { LOOK_MOTOR, P_AMB, propOf, thrustOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { areaRatio, optimumAreaRatio } from '../src/lib/nozzle.ts';
import { reads } from '../src/lib/game/radiate.ts';
import { gasConstant } from '../src/lib/game/heat.ts';
import { scaled } from '../src/lib/game/size.ts';
import { makePlume } from '../src/game/plume.ts';
import { BANK, MOST, makeVeil } from '../src/game/veil.ts';

const near = (a: number, b: number, share: number, what: string) => assert.ok(Math.abs(a / b - 1) < share, `${what}: ${a}, not ${b}`);
const cone = (exitD: number): MotorDesign => ({ ...LOOK_MOTOR, exitD }), EXITS = [80, 100, 121.4, 160];
/** The highest case of a nozzle of the sample's throat, solved; with `also`, the case at a lower pressure too. */
const solved = (d: MotorDesign, also = 0): Level[] => { const jobs = jobsFor(d, 8.4, 8.4, { x: 155 * (d.exitD / 121.4), blend: 24 }), top = jobs[0], s = new FlowSolver(top.c); while (!s.work()); const out = [pack(s, top)]; const low = also ? jobs.find((j) => Math.abs(j.p / also - 1) < 0.02) : null; if (low) { s.again(low.c.pa, low.c.rhoA); while (!s.work()); out.push(pack(s, low)); } return out; };

test('the core of the noise and its loudest pitch are those of the jet at the outside pressure, whatever the cone (NASA SP-8072, 2.1.4)', () => {
  const all = EXITS.map((e) => { const d = cone(e), j = jetOf(d, 9.22); return { j, n: noiseOf(d, j) }; }), mid = all[2];
  near(1000 * mid.j.fullD, 143, 0.01, 'fully expanded diameter of the sample, mm'); near(mid.j.fullMach, 3.35, 0.005, 'its Mach number'); near(mid.n.core, 2.54, 0.01, 'core, m'); near(mid.n.peakHz, 328, 0.02, 'loudest pitch, Hz');
  for (const { j, n } of all) { assert.equal(j.fullD, mid.j.fullD); assert.equal(n.core, mid.n.core, 'the same jet has the same core'); near(n.peakHz, mid.n.peakHz, 0.06, 'and nearly the same pitch: only its speed changes a little with the cone'); }
  // before, both went with the exit: a core from 1.05 to 3.00 m and a pitch from 556 to 293 Hz for these four
  const g = propOf(LOOK_MOTOR).gamma, fits = cone(42.9 * Math.sqrt(optimumAreaRatio(g, 9.22, P_AMB))), j = jetOf(fits, 9.22); near(j.fullD, fits.exitD / 1000, 1e-6, 'a cone that fits the pressure is as wide as its jet'); near(j.fullMach, j.exitMach, 1e-6, 'and as fast');
  assert.ok(jetOf(LOOK_MOTOR, 12).fullD > jetOf(LOOK_MOTOR, 6).fullD, 'more pressure, a wider jet');
});

test('in thin air the jet counts as in the thinnest air that the rules hold for, and a throat that is not choked has a jet of its own width', () => {
  const g = 1.2, vac = fullJet(g, 40, 8, 0), thin = fullJet(g, 40, 8, THIN), less = fullJet(g, 40, 8, THIN / 4); assert.deepEqual(vac, thin); assert.deepEqual(less, thin); assert.ok(Number.isFinite(thin.D) && thin.D > fullJet(g, 40, 8).D && thin.D < 12 * 40);
  for (const p of [0.05, 0.1, 0.15]) { const j = fullJet(g, 40, p); near(j.mach, 1, 1e-9, 'Mach 1'); near(j.D, 40, 1e-9, 'as wide as the throat'); } const n = noiseOf(LOOK_MOTOR, jetOf(LOOK_MOTOR, 8, LOOK_MOTOR.throatD, 0)); assert.ok(Number.isFinite(n.core) && n.core < 25 && n.peakHz > 40, 'no core without end and no pitch of nothing');
  assert.equal(THIN, 0.02);
});

const SAMPLE = solved(LOOK_MOTOR, 5.63), NARROW = solved(cone(80))[0], WIDE = solved(cone(160))[0];
test('the flame is as long as the solved jet: where the share of exhaust on its axis has fallen to FLAME_SHARE', () => {
  const [top, low] = SAMPLE, R = reachOf(top), share = (l: Level, x: number) => l.jet[4 * Math.min(JET.w - 1, Math.floor((Math.min(x, GRID_END) / LENGTH) * JET.w)) + 3] / Math.max(1, x / GRID_END);
  near(top.p, 9.22, 0.01, 'the case'); near(share(top, R), FLAME_SHARE, 0.03, 'the share at the end of the flame'); assert.ok(share(top, R - 3) > FLAME_SHARE && share(top, R + 3) < FLAME_SHARE);
  assert.ok(R > 50 && R < 58, `the sample at its highest solved pressure: ${R} exit radii`); const peak = reachBetween(low, top, Math.log(8.4 / low.p) / Math.log(top.p / low.p)); near((peak * 121.4) / 2000, 3.1, 0.04, 'and at its highest pressure the 3.1 m that it had');
  assert.equal(reachBetween(top, top, 0), R); assert.equal(reachBetween(low, top, 0), reachOf(low)); near(reachBetween(low, top, 1), R, 1e-9, 'between two cases');
});

test('a flame that grows with the thrust, and does not double when only the cone is widened', () => {
  const [top, low] = SAMPLE, m = (l: Level, exitD: number) => (reachOf(l) * exitD) / 2000, d = LOOK_MOTOR; near(low.p, 5.63, 0.01, 'the lower case');
  assert.ok(m(top, 121.4) > 1.25 * m(low, 121.4), `${m(low, 121.4)} m at ${thrustOf(d, low.p)} N, ${m(top, 121.4)} m at ${thrustOf(d, top.p)} N`); assert.ok(m(top, 121.4) < (thrustOf(d, top.p) / thrustOf(d, low.p)) * m(low, 121.4), 'but less than the thrust itself');
  const a = m(NARROW, 80), b = m(WIDE, 160); assert.ok(b / a > 0.7 && b / a < 1.3, `exit 80 mm: ${a} m, exit 160 mm: ${b} m. It was 2.04 and 4.08 m`); near(thrustOf(cone(80), 9.22) / thrustOf(cone(160), 9.22), 1, 0.07, 'at nearly the same thrust');
  for (const l of [NARROW, WIDE]) near(m(l, l === NARROW ? 80 : 160), m(top, 121.4), 0.25, 'and all three are the flame of one jet');
  near((reachOf(top) * 2 * 121.4) / 2000 / m(top, 121.4), 2, 1e-9, 'the same motor twice as large has four times the thrust and twice the flame');
});

test('until a case is solved the flame goes with the width of the jet, and thin air cannot make it longer than the picture holds', () => {
  const j = jobsFor(LOOK_MOTOR, 8.4, 8.4, { x: 155, blend: 24 })[0], draft = sketch(j, jetOf(LOOK_MOTOR, j.p)), full = jetOf(LOOK_MOTOR, j.p); assert.ok(!draft.solved); near(reachOf(draft), (45 * 1000 * full.fullD) / 121.4, 0.01, 'the stand-in');
  near(reachOf(draft), reachOf(SAMPLE[0]), 0.08, 'close to the solved one, so that the flame does not jump when the answer comes');
  const high = jobsFor(LOOK_MOTOR, 8.4, 8.4, { x: 155, blend: 24 }, 0.002)[0], thin = sketch(high, jetOf(LOOK_MOTOR, high.p, LOOK_MOTOR.throatD, 0.002)); assert.equal(reachOf(thin), FLAME_MOST); { const p = makePlume(0.0607); assert.ok(FLAME_MOST * 0.0607 <= 0.45 * p.u.uLen.value, 'inside the box of the flame, before it fades'); assert.ok((p.mesh.material as THREE.ShaderMaterial).fragmentShader.includes('kh *= smoothstep(uLen, uLen * 0.45, x); ks *= smoothstep(9.0, 4.05, x);')); p.dispose(); }
  const fat: Level = { ...SAMPLE[0], jet: SAMPLE[0].jet.map((v, i) => (i % 4 === 3 ? 1 : v)) }; assert.equal(reachOf(fat), FLAME_MOST, 'and neither can a jet that fills the grid');
});

test('the second flame needs a hot exit, and without it few particles give next to no light', () => {
  const of = (key: string, exitD = 121.4) => flameOf({ ...LOOK_MOTOR, propellant: key, exitD }), a = of('a'), f = of('f'), g = of('g'), i = of('i'), h = of('h');
  near(f.exitT, 897, 0.005, 'propellant F leaves an 8:1 cone at 897 K'); assert.ok(f.after < 0.06 && f.bright < 0.05 * propOf({ ...LOOK_MOTOR, propellant: 'f' }).glow, `${f.after} ${f.bright}`); assert.match(f.why, /^The flame is faint: the exhaust leaves the cone at 624\u00a0°C, too cool to burn on in the air, and it is clean/); assert.match(f.why, /shorter cone/);
  assert.equal(a.after, 1); assert.equal(a.bright, 1); assert.equal(a.why, '', 'the sample is as bright as it was'); assert.equal(g.bright, 1.45); assert.equal(g.why, ''); near(a.exitT, 1570, 0.005, 'the sample leaves at 1,570 K');
  assert.ok(i.after > 0.2 && i.after < 0.5 && /Its particles show as smoke, not as light/.test(i.why), 'a cool one with particles'); assert.ok(h.after > 0.5 && h.why === '');
  const short = of('f', 85.8); assert.ok(short.exitT > 1050 && short.after > 0.5 && short.why === '', 'the same propellant from a 4:1 cone still lights');
  let was = 2; for (let e = 60; e <= 260; e += 10) { const q = of('f', e); assert.ok(q.after <= was + 1e-12 && q.bright <= propOf({ ...LOOK_MOTOR, propellant: 'f' }).glow); was = q.after; } assert.ok(was === 0 && CATCHES[0] < CATCHES[1]);
  // few particles: less light is left than with many at the same cold exit
  const lean = flameOf({ ...LOOK_MOTOR, propellant: 'h', exitD: 260 }), laden = flameOf({ ...LOOK_MOTOR, propellant: 'i', exitD: 260 }); assert.ok(lean.after === 0 && laden.after === 0 && lean.bright < laden.bright && laden.bright < 0.001);
});

test('the flame as it is drawn takes these numbers: the grid ends where the rule says, and a cold exhaust has no second flame', () => {
  const p = makePlume(0.06), src = (p.mesh.material as THREE.ShaderMaterial).fragmentShader; assert.ok(src.includes(`x / ${GRID_END.toFixed(1)}`) && src.includes(`min(x, ${GRID_END.toFixed(1)})`)); assert.equal(p.u.uAfter.value, 1);
  for (const q of ['kh *= mix(0.15, 1.0, uAfter)', '(1.0 - hot * uAfter)', 'mix(glow(clamp(1000.0 * f.z, 900.0, 2600.0)), hue, uAfter)']) assert.ok(src.includes(q), q); p.dispose();
});

test('the infrared camera reads the exhaust through its own particles, by the band formula', () => {
  assert.equal(plumeEmissivity(0, 0, 1), 0); near(plumeEmissivity(0.28, 0.3, 0.1214), 1 - Math.exp(-(BAND.solids * 0.28 + BAND.gas) * 0.3 * 0.1214), 1e-12, 'one layer');
  for (const [T, e] of [[1570, 0.37], [897, 0.1], [2079, 0.52]]) { const rho = 0.25, across = -Math.log(1 - e) / ((BAND.solids * 0.3 + BAND.gas) * rho), one = plumeReads([{ T, rho, ds: across }], 0.3);
    near(one.reads, reads(T - 273, e, 1), 1e-9, 'one layer is the band formula of radiate.ts'); near(one.clear, 1 - e, 1e-9, 'and lets the rest through');
    const many = plumeReads(Array.from({ length: 24 }, () => ({ T, rho, ds: across / 24 })), 0.3); near(many.reads, one.reads, 1e-9, 'the sum that the graphics card makes, 24 layers'); assert.ok(many.reads < T - 273 && many.reads > 20); }
  // the three of the report: a thin clean jet is nearly clear and reads far too cold, a wide smoky one reads its gas
  const cam = (key: string, k = 1) => { const d = scaled({ ...LOOK_MOTOR, propellant: key } as MotorDesign, k), P = propOf(d), f = flameOf(d), rho = 101325 / (gasConstant(P) * f.exitT) / (1 - P.ash); return { gas: f.exitT - 273, ...plumeReads([{ T: f.exitT, rho, ds: d.exitD / 1000 }], P.ash) }; };
  const cool = cam('f'), mid = cam('a'), hot = cam('g'), big = cam('g', 5); assert.ok(cool.reads < 200 && cool.gas > 600 && cool.clear > 0.85, JSON.stringify(cool)); assert.ok(mid.reads > 500 && mid.reads < 800 && mid.gas > 1250, JSON.stringify(mid)); assert.ok(hot.reads > 900 && hot.reads < hot.gas, JSON.stringify(hot));
  near(big.reads, big.gas, 0.06, 'a jet 0.6 m across with 40% particles is nearly a black body for the camera'); assert.ok(big.clear < 0.07 && big.reads < big.gas);
  near(plumeReads([{ T: 293, rho: 1.2, ds: 5 }], 0.3, 400).reads, 20, 0.02, 'thick cold smoke hides what is hot behind it'); near(plumeReads([], 0.3, 400).reads, 400, 1e-6, 'and nothing hides nothing');
  const p = makePlume(0.06), src = (p.mesh.material as THREE.ShaderMaterial).fragmentShader; for (const q of ['band += clear * e * inBand(Tk - 273.0); clear *= 1.0 - e;', 'fromBand(band + clear * inBand(20.0)) - clear * 20.0', 'uBand + 0.05 * uHaze * cold']) assert.ok(src.includes(q), q); assert.ok(!/lum \* 0\.11/.test(src), 'no longer from the brightness of the picture'); p.dispose();
});

test('warm smoke climbs as the heat of the motor says: a large motor’s cloud faster than a small one’s, and both slower with time', () => {
  const at = (k: number) => { const d = scaled(LOOK_MOTOR, k), j = jetOf(d, 9.22); return { Q: heatFlow(d, j), F: j.thrust }; }, one = at(1), two = at(2), sample = one.Q, small = sample / 20.2, large = (sample * 100) / 20.2; // the sample has 20.2 kN at that pressure: so these are motors of 1 and of 100 kN
  near(one.F, 20200, 0.01, 'thrust of the sample, N'); near(sample, 46.8e6, 0.02, 'the sample puts 47 MW into the air'); near(two.Q / one.Q, 4, 1e-9, 'heat goes with the mass flow'); near(two.F / one.F, 4, 0.03, 'and so with the thrust'); near(buoyancy(sample), 8.84e-6 * sample, 0.01, 'Briggs: 8.8e-6 m⁴/s³ for each W');
  near(liftOf(small, 5), 1.18, 0.03, '1 kN after 5 s, m/s'); near(liftOf(sample, 5), 3.23, 0.03, 'the sample'); near(liftOf(large, 5), 5.5, 0.03, '100 kN'); assert.ok(liftOf(small, 5) > 5 * 0.16, 'every motor had 0.16 m/s before');
  // the slope of the two-thirds law: 1.6 F^⅓ x^⅔ ÷ u with x = u t
  const F = buoyancy(sample), u = 4, h = (t: number) => (1.6 * Math.cbrt(F) * (u * t) ** (2 / 3)) / u; near(liftOf(sample, 10, u), (h(10.01) - h(9.99)) / 0.02, 1e-4, 'the speed is the slope of the height'); near(liftOf(sample, 5, 0), liftOf(sample, 5, STILL), 1e-12, 'still air counts as a light wind');
  for (const Q of [small, sample, large]) for (const t of [1, 3, 10, 30]) { assert.ok(liftOf(Q, t) > liftOf(Q, 2 * t) && liftOf(Q, t, 8) < liftOf(Q, t, 3) && liftOf(Q, t) <= LIFT_MOST); near(liftAt(liftFirst(Q), t), liftOf(Q, t), 1e-9, 'from the speed after 1 s'); if (liftOf(Q, t) < LIFT_MOST) near(liftOf(Q, t, 3, 0.05), Math.cbrt(0.05) * liftOf(Q, t), 1e-9, 'smoke with a twentieth of the heat'); }
  assert.equal(liftOf(1e12, 1), LIFT_MOST); assert.equal(liftOf(0, 5), 0);
});

test('the smoke as it is drawn climbs with that lift once it has slowed, a bank stays low, and neither grows without end', () => {
  const v = makeVeil(), wind = new THREE.Vector3(0.93, 0, -0.37), base = { z: 0, vy: 0, vz: 0, r: 0.5, grow: 0.5, m: 0.5, soot: 0 }; v.stand(new THREE.Vector3(1, 1.2, 0), 1, wind);
  const heights = (lift: number | undefined, vx: number, secs: number) => { v.clear(); v.add({ ...base, x: 5, y: 1.2, vx, life: 99, ...(lift ? { lift } : {}) }); const P = (v as unknown as { peek(): { y: number; vy: number }[] }).peek(); for (let i = 0; i < secs * 50; i++) v.step(0.02, wind); return P[0].y; };
  const warm = heights(liftFirst(46.8e6, 1), 2, 10), cold = heights(undefined, 2, 10), fast = heights(liftFirst(46.8e6, 1), 30, 1), slow = heights(liftFirst(46.8e6, 1), 2, 1);
  assert.ok(warm > 20 && warm < 45, `the sample’s smoke after 10 s: ${warm} m`); assert.ok(cold < 4, `smoke without heat: ${cold} m`); assert.ok(fast < 0.5 * slow + 1.2, `while the jet drives it, it does not climb: ${fast} m against ${slow} m`);
  v.clear(); for (let i = 0; i < MOST + 40; i++) v.add({ ...base, x: 5, y: 1, vx: 1, life: 99, bank: i % 3 === 0, rise: 0.1 }); assert.equal(v.count(), MOST); assert.ok(v.banked() > BANK, 'range.ts stops adding to the bank at BANK'); assert.ok(BANK < MOST / 4);
  v.part(); for (let i = 0; i < 150; i++) v.step(0.02, wind); assert.equal(v.banked(), 0, 'the bank is gone 3 s after the sight of the motor is asked for'); assert.ok(v.count() > 600, 'and the rest of the smoke stays');
});

test('loudness as the ear weights it: dBA, the safe distance and the words go by it', () => {
  assert.ok(Math.abs(aCurve(1000)) < 0.05 && Math.abs(aCurve(100) + 19.1) < 0.2 && Math.abs(aCurve(20) + 50.5) < 0.5 && Math.abs(aCurve(4000) - 1) < 0.2, 'the A curve');
  const of = (k: number) => { const d = scaled(LOOK_MOTOR, k), n = noiseOf(d, jetOf(d, 7)); return { n, dB: loudness(n, 100, LOUDEST), dBA: loudnessA(n, 100, LOUDEST), safe: quietFrom(n) }; }, small = of(0.2), mid = of(1), large = of(5);
  assert.ok(Math.abs(small.dB - small.dBA) < 1.5, 'a small motor is high-pitched: nearly the same'); assert.ok(mid.dB - mid.dBA > 3 && mid.dB - mid.dBA < 5); assert.ok(large.dB - large.dBA > 12 && large.dB - large.dBA < 15, `a large one is deep: ${large.dB} dB, ${large.dBA} dBA`);
  for (const q of [small, mid, large]) { assert.ok(loudnessA(q.n, q.safe, LOUDEST) <= SAFE && loudnessA(q.n, q.safe / 1.06, LOUDEST) > SAFE, 'the safe distance is where it falls to 85 dBA'); assert.ok(loudnessA(q.n, 100, 120) < q.dBA && loudnessA(q.n, 200, LOUDEST) < q.dBA - 5.5); }
  near(mid.safe, 2870, 0.06, 'the sample: 2.9 km'); near(large.safe, 5500, 0.06, 'five times as large: 5.5 km'); for (const q of [small, mid, large]) assert.ok(Math.abs(loudness(q.n, q.safe, LOUDEST) - SAFE) < 4, 'the plain rule, 4 dB for each km, was within 4 dB of it there');
  assert.equal(likened(large.dBA), 'painful'); assert.equal(likened(large.dB), 'hurts ears at once', 'the words would be one step too loud by the plain dB'); assert.equal(likened(84.9), 'safe without ear protection'); assert.equal(SAFE, 85);
  const r = at100(LOOK_MOTOR, 7, LOOK_MOTOR.throatD); near(r.dBA, mid.dBA, 1e-9, 'at 100 m'); assert.equal(loudnessA({ power: 0, peakHz: 300, core: 2 }, 100, 50), 0); assert.ok(loudnessA(mid.n, 100, LOUDEST, 90) > loudnessA(mid.n, 100, LOUDEST, 20) - 0.5, 'damp air carries the treble');
});
