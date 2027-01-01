import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { FIBRES } from '../src/lib/composite.ts';
import { surfaceK } from '../src/lib/lbb.ts';
import { MATERIALS } from '../src/lib/materials.ts';
import { pod } from '../src/lib/ndt.ts';
import { hoopLame, pLame } from '../src/lib/pv.ts';
import { CASE_METALS, FIBRE_E, TOUGH } from '../src/lib/game/stock.ts';
import { CONTRACT, SANDBOX, SCATTER, batch, bidOf, burnBackOf, choose, deliver, fieldsOf, fireOne, randomDesign, rangeOf, readDesign, setField, setMetal, toContract, tubeMass } from '../src/lib/game/contract.ts';
import { WOUND } from './game-samples.ts';
import { PRICE, barStock, billOf, costOf, type Masses } from '../src/lib/game/cost.ts';
import * as K from '../src/lib/game/make.ts';
import * as P from '../src/lib/game/plan.ts';
import { bondPeakOf } from '../src/lib/game/heat.ts';
import { LOOK_MOTOR, caseRi, fire, metalOf, type Cracks, type MotorDesign } from '../src/lib/game/motor.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`), page = (p: string) => existsSync(new URL(`../src/content/docs/${p}.mdx`, import.meta.url));
const COLD = CONTRACT.tCold, HOT = CONTRACT.tHot, basis = (d: MotorDesign) => K.basisOf(d, burnBackOf(d, 160), COLD, HOT), B0 = basis(SANDBOX);
/** The masses of the picture for the sample motor; the case follows its tube. */
const massOf = (d: MotorDesign): Masses => ({ case: tubeMass(d, 0).shell * 1.95, insulation: 3.14, throat: 1.16, cone: 0.72, closure: 2.83, plug: 0.58 });
/** A sample motor of a metal, made in one way, with the wall that a burst factor needs. */
const made = (mat: string, change: Partial<K.Make>, factor = 1.5) => { const d = K.setMake(setMetal(SANDBOX, mat), change); return { ...d, wall: K.wallFor(d, factor, B0.hotPeak) }; };
const dice = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647, all = Object.keys(CASE_METALS);

test('toughness, yield, weldability and stiffness are those of the site', () => {
  for (const [k, q] of Object.entries(TOUGH)) { const m = MATERIALS.find((v) => v.name === CASE_METALS[k].lib) ?? assert.fail(k); assert.deepEqual([q.kic, q.fty, q.E, q.nu, q.weld, q.cut], [m.kic, m.Fty, m.E, m.nu, m.weldable, m.machinability], k); near(q.alpha, m.alpha!, 1e-9, k); }
  assert.deepEqual(Object.keys(TOUGH), all.filter((k) => CASE_METALS[k].look === 'metal')); for (const [k, f] of [['carbon', 't700'], ['t800', 't800'], ['aramid', 'aramid'], ['glass', 's2']]) assert.equal(FIBRE_E[k], FIBRES.find((q) => q.key === f)!.E * 1e3, k);
  assert.deepEqual(K.BURN_SCATTER, { rate: SCATTER.rate, area: SCATTER.area, throat: SCATTER.throat, insul: SCATTER.insul }); near(Math.hypot(K.LOT.lot, K.LOT.own), 1, 1e-12, 'the two shares of the burn rate make all of it');
});

test('every option has a name, a line and a page', () => {
  for (const t of [K.ROUTES, K.LOOKS, K.CHARGE_LOOKS, K.PROOFS]) for (const o of Object.values(t)) { assert.ok(o.name && o.about.length > 20 && o.about.length < 200, o.name); assert.ok(page(o.page), o.page); }
  assert.match(K.GAME_NOTE, /game values/); assert.match(P.DAYS_NOTE, /game value/);
});

test('a design that says nothing about its making is made the usual way: same joint efficiency, and a cost that stays put', () => {
  for (const k of all) { const d = setMetal(SANDBOX, k), m = K.makeOf(d); assert.equal(d.make, undefined); assert.equal(K.jointEffOf(k, m), CASE_METALS[k].eff, k); assert.deepEqual(K.setMake(d, {}), { ...d, make: m }); assert.ok(K.routesFor(k).includes(m.route)); }
  assert.deepEqual(K.makeOf(LOOK_MOTOR), { route: 'weld', look: 'rt', proof: 0, charge: 'none' }); assert.equal(K.makeOf(setMetal(SANDBOX, 'carbon')).route, 'wound'); assert.equal(K.makeOf(setMetal(SANDBOX, 'aluminium')).route, 'flow');
  // the cost of one motor, £, for the masses of the picture. The work on a case and the prices of the inspections were set again with the orders, so that no case is the best for most of them: 4130, 7075 and the wound cases went up, titanium went down
  const now: Record<string, number> = { d6ac: 7682, maraging: 8217, s4130: 7472, titanium: 8148, aluminium: 7824, cdv: 7619, tista: 8159, al6061: 7676, al2219: 7677, inconel: 9267, carbon: 8221, aramid: 8259, glass: 7986 }; // before the prices were doubled
  for (const k of Object.keys(now)) { const d = setMetal(SANDBOX, k); near(costOf(d, massOf(d), 35.6).total, PRICE * now[k], 0.01, k); }
});

test('the joint efficiency follows the inspection: UW-12, and the loss of 2219 in the weld', () => {
  const eff = (mat: string, c: Partial<K.Make>) => K.setMake(setMetal(SANDBOX, mat), c).jointEff;
  for (const [look, e] of [['none', 0.65], ['pt', 0.65], ['rt', 0.9], ['ut', 0.9], ['both', 0.9]] as [K.Look, number][]) { assert.equal(eff('d6ac', { look }), e); assert.equal(eff('d6ac', { look, route: 'flow' }), 1); near(eff('al2219', { look }), (0.65 / 0.9) * e, 1e-3); }
  assert.equal(eff('carbon', {}), 1); assert.equal(eff('aluminium', { route: 'bar' }), 0.88); assert.equal(eff('s4130', { route: 'bar' }), 1);
  for (const mat of all) for (const factor of [1.25, 1.5]) { const d = made(mat, {}, factor), at = pLame(d.uts * d.jointEff, caseRi(d), 100) / B0.hotPeak; assert.ok(at >= factor - 1e-9 && at < factor * 1.09, `${mat} ${at}`); }
});

test('a make is always legal, whatever comes in, and survives a link, a new material and the contract', () => {
  for (const mat of all) for (const v of [{}, { route: 'weld' }, { route: 'wound', look: 'pt' }, { route: 'bar', look: '__proto__', proof: 99, charge: 'toString' }, { route: 4, look: null, proof: NaN, charge: {} }, { proof: 0.5 }, { proof: -3 }, { proof: Infinity }]) {
    const d = K.setMake(setMetal(SANDBOX, mat), v as Partial<K.Make>), m = d.make!; assert.ok(K.routesFor(mat).includes(m.route) && K.looksFor(m.route).includes(m.look) && Object.hasOwn(K.CHARGE_LOOKS, m.charge) && (m.proof === 0 || (m.proof >= 1 && m.proof <= 1.5)), `${mat} ${JSON.stringify(m)}`); assert.equal(d.jointEff, K.jointEffOf(mat, m));
    const back = readDesign(JSON.parse(JSON.stringify(d)))!; assert.deepEqual(back.make, m); assert.equal(back.jointEff, d.jointEff); assert.deepEqual(toContract(d), { design: d, kept: [] });
    for (const to of all) { const e = choose(d, 'caseMat', to), n = e.make!; assert.ok(K.routesFor(to).includes(n.route) && K.looksFor(n.route).includes(n.look)); assert.equal(e.jointEff, K.jointEffOf(to, n)); assert.deepEqual([n.proof, n.charge], [m.proof, m.charge]); }
  }
  assert.equal(readDesign({ ...SANDBOX })!.make, undefined); assert.equal(readDesign({ ...SANDBOX, make: 'weld' })!.make, undefined); assert.equal(readDesign({ ...SANDBOX, make: { route: 'wound' } })!.make!.route, 'weld'); assert.deepEqual(Object.keys(readDesign({ ...SANDBOX, make: { route: 'flow', extra: 1 } })!.make!).sort(), ['charge', 'look', 'proof', 'route']);
  const odd = toContract(setField(K.setMake(SANDBOX, { route: 'flow', proof: 1.1 }), 'caseOd', 150, true, true)).design; assert.equal(odd.make!.route, 'flow'); assert.equal(odd.jointEff, 1);
});

test('the same seed gives the same motors, and another inspection does not change what is hidden', () => {
  const d = made('d6ac', { look: 'none' }), e = K.setMake(d, { look: 'both', proof: 1.1, charge: 'both' }), one = (q: MotorDesign, s: number) => Array.from({ length: 30 }, (_, i) => K.makeUnit(q, B0, s, i)); assert.deepEqual(one(d, 5), one(d, 5)); assert.notDeepEqual(one(d, 5).map((u) => u.built), one(d, 6).map((u) => u.built));
  for (let i = 0; i < 40; i++) { const a = K.newCase(d, K.makeOf(d), 5, i, 0), b = K.newCase(e, K.makeOf(e), 5, i, 0); assert.deepEqual(a.flaws, b.flaws); assert.equal(a.wall, b.wall); near(a.strength * d.jointEff, b.strength * e.jointEff, 1e-12); assert.deepEqual(K.newCharge(d, B0, 5, i, 0), K.newCharge(e, B0, 5, i, 0)); assert.deepEqual(K.makeUnit(d, B0, 5, i).built.rate, K.makeUnit(e, B0, 5, i).built.rate); }
  // neighbouring seeds and motors are not alike: the numbers of flaws have the mean and the spread of a Poisson count
  const n = Array.from({ length: 6000 }, (_, i) => K.newCase(d, K.makeOf(d), i >> 6, i & 63, 0).flaws.length), mean = n.reduce((a, v) => a + v, 0) / n.length, sq = n.reduce((a, v) => a + (v - mean) ** 2, 0) / n.length, want = K.ROUTES.weld.per * 0.9; near(mean, want, 0.06); near(sq, want, 0.08);
});

test('a short flaw bursts the motor in fire() at the pressure that fracture mechanics gives', () => {
  let n = 0; for (const [mat, change] of [['d6ac', {}], ['s4130', { route: 'bar' }], ['aluminium', {}], ['al2219', { look: 'none' }]] as [string, Partial<K.Make>][]) {
    const d = made(mat, change), m = K.makeOf(d), b = basis(d); for (let i = 0; i < 60; i++) for (const T of [COLD, 20]) {
      const truth = K.newCase(d, m, 3, i, 0); if (!truth.flaws.length) continue; const t = d.wall * truth.wall, ri = caseRi(d), s = d.uts * d.jointEff * truth.strength, f = truth.flaws.map((q) => { const k = surfaceK(1, q.a, q.a / q.ac, t); return Math.min(K.kicAt(d, m, T) / Math.max(k.KA, k.KC), K.flawStress(q.a, q.ac, t, ri, s, 1e9), s); });
      const q = fire(d, { tempC: T, holds: true, weldFlaw: K.asWeldFlaw(d, m, truth, T), built: { rate: 1, area: 1, throat: 1, wall: truth.wall, strength: truth.strength } }, b.bb); near(q.burstPressure, pLame(Math.min(...f), ri, ri + t), 1e-9, `${mat} ${i}`); n++;
    }
  }
  assert.ok(n > 60, String(n)); const d = made('d6ac', {}), m = K.makeOf(d); near(K.kicAt(d, m, -40) / K.kicAt(d, m, 20), 0.8, 1e-9); assert.equal(K.kicAt(d, m, 60), K.kicAt(d, m, 20)); near(K.kicAt(made('titanium', {}), m, -40), 75 * 0.75, 1e-9);
});

test('a sound motor is as strong as its metal: the joint efficiency is an allowance, not a loss', () => {
  for (const look of ['none', 'rt'] as K.Look[]) { const d = K.setMake(SANDBOX, { look }), c: K.CaseTruth = { ...K.newCase(d, K.makeOf(d), 1, 0, 0), wall: 1, flaws: [], strength: K.realShare('d6ac', 'weld') / d.jointEff }; near(K.casePressure(d, K.makeOf(d), c, 20), pLame(1520, 98.8, 100), 1e-9); }
});

test('the quick sample agrees with fire(), motor by motor', () => {
  for (const d of [K.setMake(SANDBOX, { look: 'none' }), made('carbon', { look: 'none' }, 1.25), K.setMake(WOUND, { look: 'none' }), { ...made('aluminium', { route: 'bar', look: 'none' }), insulation: 5.2 } /* 4.8 mm until the outside of a case cooled by its own bare surface: with that, two of its motors ended within 0.8 °C of the limit, where the quick sample cannot tell */]) {
    const b = basis(d), n = 120; let lost = 0, flaw = 0; for (let i = 0; i < n; i++) {
      const u = K.sampleUnit(d, b, K.SAMPLE, i), T = K.sampleTemp(b, i), r = K.fireUnit(d, u, T, b), k = u.built; if (r.lost) lost++; if (r.lost && !['crack', 'unbond'].includes(K.explain(d, u, r, b).cause)) flaw++; if (r.firing.burst) continue;
      near(K.peakAt(b, T) * (k.rate / k.throat) ** b.pRate * k.area ** b.pArea * K.crackRise(d, b, r.conditions.cracks), Math.max(...r.firing.frames.map((q) => q.pHead)), u.crack ? 0.1 : 0.01, `${d.caseMat} ${i}`);
    }
    const q = K.robustness(d, b, { n }); assert.ok(Math.abs(q.lost * n - lost) <= 1, `${d.caseMat}: ${q.lost * n} and ${lost}`); assert.ok(Math.abs((q.by.flaw + q.by.design + q.by.heat) * n - flaw) <= 1, d.caseMat);
  }
});

test('the big sample reads the loss to heat as a far larger one does, and its motors are always the same', () => {
  // the insulation was drawn like the rest, and the one sample that every plan uses read 2.48% where 100,000 motors give 2.03%
  const d = CONTRACT.rival.design, b0 = K.basisOf(d, burnBackOf(d), CONTRACT.tCold, CONTRACT.tHot, 400), top = b0.walls[2].sound.peak;
  for (const room of [0, 5, 10]) { const b = { ...b0, limit: top + room }, far = Array.from({ length: 12 }, (_, k) => K.robustness(d, b, { n: 5000, seed: 500 + k }).by.heat).reduce((s, v) => s + v / 12, 0), one = K.robustness(d, b).by.heat; assert.ok(Math.abs(one - far) < 0.0035 && (room < 5 || Math.abs(one - far) < 0.002), `${room} K under the limit: ${one}, of 60,000 ${far}`); }
  const z = Array.from({ length: 2500 }, (_, i) => (K.sampleUnit(d, b0, K.SAMPLE, i).built.insul! - 1) / 0.05), mean = z.reduce((s, v) => s + v, 0) / z.length, sd = Math.sqrt(z.reduce((s, v) => s + (v - mean) ** 2, 0) / z.length); assert.ok(Math.abs(mean) < 0.005 && Math.abs(sd - 1) < 0.01 && Math.max(...z.map(Math.abs)) <= 3 + 1e-9, `${mean} ${sd}`);
  assert.deepEqual(K.sampleUnit(d, b0, K.SAMPLE, 7), K.sampleUnit(d, b0, K.SAMPLE, 7)); const u = K.makeUnit(d, b0, K.SAMPLE, 7, undefined, 7), v = K.sampleUnit(d, b0, K.SAMPLE, 7); assert.deepEqual({ ...v, built: 0, truth: { ...v.truth, wall: 0, strength: 0, flaws: 0 } }, { ...u, built: 0, truth: { ...u.truth, wall: 0, strength: 0, flaws: 0 } }, 'the rest of the motor is that of any other'); assert.equal(v.truth.flaws.length, u.truth.flaws.length);
});

test('the quick sample raises the pressure of a cracked charge as fire() does', () => {
  for (const d of [SANDBOX, WOUND, made('aluminium', { route: 'bar' })]) { const b = basis(d), top = (cracks?: Cracks) => fire(d, { tempC: b.temps[1], holds: true, cracks }, b.bb).peak; for (const [count, depth] of [[1, 8], [2, 15], [4, 20], [6, 26]]) { const c = { count, depth }; near(K.crackRise(d, b, c), top(c) / top(), 0.07, `${d.caseMat} ${count} × ${depth} mm`); } assert.equal(K.crackRise(d, b), 1); near(Math.max(...b.level), 1, 0.005); }
});

test('more inspection never loses more, and each method has its own wall', () => {
  const lost = (d: MotorDesign, c: Partial<K.Make>) => K.robustness(K.setMake(d, c), B0).by.flaw;
  for (const mat of ['d6ac', 'titanium', 'al2219', 'aluminium']) { const d = made(mat, {}), [none, pt, rt, ut, both] = K.looksFor('weld').map((look) => lost(d, { look })); assert.ok(none > pt && none > rt && none > ut && both <= rt && both <= ut, `${mat} ${[none, pt, rt, ut, both]}`); assert.ok(lost(d, { look: 'none', proof: 1.1 }) < 0.002); }
  assert.ok(lost(made('titanium', {}), { look: 'ut' }) < lost(made('titanium', {}), { look: 'rt' })); const thin = made('d6ac', {}); assert.ok(thin.wall < 0.76 / 0.7 && K.missedBy(thin, 'rt')! < K.missedBy(thin, 'ut')!); assert.ok(K.missedBy(made('s4130', {}), 'ut')! < K.missedBy(made('s4130', {}), 'rt')!);
  near(K.chanceOf('both', { a: 0.6, open: false }, 1), 1 - (1 - pod(0.6, 0.7, 0.4)) * (1 - pod(0.6, 0.76, 0.4)), 1e-12); assert.equal(K.chanceOf('pt', { a: 9, open: false }, 10), 0); assert.equal(K.chanceOf('none', { a: 9, open: true }, 10), 0); assert.equal(K.missedBy(setMetal(SANDBOX, 'carbon')), null);
  const d = made('d6ac', {}), crit = K.criticalFlaw(d, B0)!; assert.ok(crit > 0.2 && crit < K.missedBy(d)!, String(crit)); const wound = made('carbon', { look: 'none' }, 1.25); assert.ok(lost(wound, { look: 'none' }) > 5 * lost(wound, { look: 'ut' })); // a low burst factor has to be bought with inspection
});

test('two inspections together find 9 in 10 at a smaller depth than the better of the two alone', () => {
  const at = (w: number, l: K.Look) => { const d = setField(SANDBOX, 'wall', w, true); return { d, a: K.missedBy(d, l)! }; };
  // solved outside the game, from the two curves of the site: 0.7 of the wall and 0.76 mm at 90%, a spread of 0.4, and each inspection with a chance of its own
  for (const [w, both] of [[0.8, 0.464], [1, 0.528], [1.2, 0.578], [1.6, 0.649], [2, 0.693], [3, 0.743], [6, 0.760]]) near(at(w, 'both').a, both, 0.002, `${w} mm`);
  for (const w of [0.5, 0.8, 1.2, 2.4, 5]) { const { d, a } = at(w, 'both'); near(K.chanceOf('both', { a, open: false }, d.wall), 0.9, 1e-6, `${w} mm`); assert.ok(a < at(w, 'rt').a && a <= at(w, 'ut').a); for (const l of ['rt', 'ut'] as const) if (at(w, l).a < d.wall) near(K.chanceOf(l, { a: at(w, l).a, open: false }, d.wall), 0.9, 1e-6, `${l} ${w} mm`); }
});

test('no motor that passed its proof test is weaker than the test, and a test above the yield stretches every case', () => {
  const d = made('s4130', { look: 'none', proof: 1.1 }), b = basis(d); let burst = 0; for (let i = 0; i < 200; i++) { const u = K.makeUnit(d, b, 4, i); burst += u.shop.burst; assert.ok(u.delivered); assert.ok(K.casePressure(d, K.makeOf(d), u.truth, 20) > 1.1 * b.hotPeak); const ri = caseRi(d); assert.ok(hoopLame(1.1 * b.hotPeak, ri, ri + d.wall * u.truth.wall) <= 517 * u.truth.strength * d.jointEff); } assert.ok(burst > 0);
  // the rule of thumb: burst factor × Fty ÷ (Ftu × joint efficiency)
  const e = made('s4130', { proof: 1.5 }), l = K.proofLimits(e, B0), factor = pLame(655 * 0.9, caseRi(e), 100) / B0.hotPeak; near(l.yields, (factor * 517) / (655 * 0.9), 1e-6); assert.ok(l.yields < 1.5 && l.bursts > 1.5);
  const p = P.plan(e, B0, massOf(e), 12, { n: 300 }); assert.ok(p.risk.undelivered > 0.95 && p.any > 0.999); assert.ok(p.warnings.some((w) => /stretch every case/.test(w)), p.warnings.join()); assert.ok(P.manufacture(e, B0, massOf(e), 1, 12).reports.some((r) => /could not be delivered/.test(r)));
  const weak = made('carbon', { proof: 1.5 }, 1.25); assert.ok(P.warningsOf(weak, B0).some((w) => /burst a sound case/.test(w))); assert.equal(K.proofLeaves(weak, B0), null); assert.ok(K.proofLeaves(made('d6ac', { proof: 1.25 }), B0)! < K.proofLeaves(made('d6ac', { proof: 1.1 }), B0)!);
});

test('a crack runs sooner in the cold and in a case that gives, and a thick web cracks more often', () => {
  const steel = SANDBOX, thin = setField(setMetal(SANDBOX, 'carbon'), 'wall', 1, true), bt = basis(thin); for (const [T, p, a, c] of [[-40, 7.4, 7.3, 0.94], [20, 8.3, 17.5, 2.4], [60, 9, 62, 5.7]]) { near(K.crackLimit(steel, B0, T, p), a, 0.03, `steel ${T}`); near(K.crackLimit(thin, bt, T, p), c, 0.03, `carbon ${T}`); }
  const thick: MotorDesign = { ...SANDBOX, port: { kind: 'circular', d: 40 } }, b = basis(thick); assert.ok(K.crackChance(thick, b) > 3 * K.crackChance(SANDBOX, B0)); assert.ok(K.crackChance(thick, K.basisOf(thick, b.bb, -54, 60)) > K.crackChance(thick, b)); assert.ok(K.crackChance(SANDBOX, B0) >= 0.04 && K.crackChance(SANDBOX, B0) < 0.08);
});

test('a crack through the charge burns through a case that cannot take the heat, and not one that can', () => {
  const crack: K.ChargeFlaw = { kind: 'crack', count: 2, share: 0.5, depth: 12, arc: 0, u: { bore: 0.5, xray: 0.5 } }, go = (d: MotorDesign, c: K.ChargeFlaw, T: number, limit?: number) => { const b = K.basisOf(d, burnBackOf(d, 160), COLD, HOT, limit), u = { ...K.makeUnit(d, b, 1, 0), crack: c }; u.built = { rate: 1, area: 1, throat: 1, wall: 1, strength: K.realShare(d.caseMat ?? 'd6ac', K.makeOf(d).route) / d.jointEff }; u.truth = { ...u.truth, ...u.built, flaws: [], loss: 0 }; const r = K.fireUnit(d, u, T, b); return { r, s: K.explain(d, u, r, b) }; };
  const carbon = made('carbon', {}), a = go(carbon, crack, -40); assert.equal(a.r.lost, 'burned'); assert.equal(a.s.cause, 'crack'); assert.ok(a.r.heat!.temp > 1.5 * 120); assert.ok(page(a.s.page));
  assert.equal(go(SANDBOX, crack, -40).r.lost, ''); assert.equal(go(SANDBOX, crack, -40, 180).r.lost, 'burned'); // the same steel motor, for a customer who allows 180 °C
  assert.equal(go(carbon, { ...crack, depth: 0.5 }, 20, 250).r.heat, null); /* a shallow crack does not lay the case bare, and here the limit is far away */ assert.equal(go(carbon, { ...crack, kind: 'unbond', share: 0.1, arc: 90 }, 60).r.lost, 'burned');
  // bare from ignition: the same as in the gap between two segments
  const f = fire(carbon, { tempC: 20, holds: true }, burnBackOf(carbon, 160)), web = burnBackOf(carbon, 160).web, bare = K.wallHeat(carbon, f, web); near(bare, bondPeakOf({ ...carbon, segments: 2 }, f, metalOf(carbon).heat), 0.03); assert.ok(bare > K.wallHeat(carbon, f, 0.5 * web) && K.wallHeat(carbon, f, 0.5 * web) > K.wallHeat(carbon, f, 0));
  const far = K.basisOf(carbon, burnBackOf(carbon, 160), COLD, HOT, 170), q = (charge: K.ChargeLook) => K.robustness(K.setMake(carbon, { charge }), far).by.charge; /* a limit that only a bare case passes */ assert.ok(q('none') > 0.03 && q('bore') < q('none') && q('xray') < q('none') && q('both') < 0.35 * Math.min(q('bore'), q('xray')), [q('none'), q('bore'), q('xray'), q('both')].join());
});

test('the longest path: dates forward, slack backward', () => {
  // a 3 → b 4 → d 2, and a → c 5 → d: 3 + 5 + 2 = 10 days, b can wait 1, e can wait 6
  const { slots, days } = P.schedule([{ key: 'a', name: '', days: 3, after: [] }, { key: 'b', name: '', days: 4, after: ['a'] }, { key: 'c', name: '', days: 5, after: ['a'] }, { key: 'd', name: '', days: 2, after: ['b', 'c'] }, { key: 'e', name: '', days: 1, after: ['a'] }]);
  assert.equal(days, 10); assert.deepEqual(slots.map((s) => [s.start, s.end, s.slack, s.critical]), [[0, 3, 0, true], [3, 7, 1, false], [3, 8, 0, true], [8, 10, 0, true], [3, 4, 6, false]]);
  for (const mat of all) for (const qty of [1, 12, 200]) for (const charge of ['none', 'both'] as K.ChargeLook[]) { const d = K.setMake(setMetal(SANDBOX, mat), { proof: 1.1, charge }), s = P.schedule(P.stepsOf(d, qty)), keys = s.slots.map((q) => q.key); assert.equal(new Set(keys).size, keys.length); for (const [i, q] of s.slots.entries()) { assert.ok(q.after.every((k) => keys.indexOf(k) >= 0 && keys.indexOf(k) < i), q.key); assert.ok(q.days >= 0 && q.slack >= 0); } assert.ok(s.slots.some((q) => q.critical)); near(Math.max(...s.slots.map((q) => q.end)), s.days, 1e-9); }
  const part = (insert: string, mat: string) => P.schedule(P.stepsOf(choose(setMetal(SANDBOX, mat), 'insert', insert), 12)); assert.equal(part('cphen', 'd6ac').days, part('graphite', 'd6ac').days); assert.ok(part('cc', 's4130').days > part('graphite', 's4130').days + 20); // a dear insert costs days only when it is on the path
});

test('the bill: tooling once, work that learns, and everything that is done again', () => {
  const d = SANDBOX, m = massOf(d), b = (n: number, c: Partial<K.Make> = {}, shop?: K.Shop) => billOf(K.setMake(d, c), m, 35.6, 10 * n, shop); /* n: the motors on each of the ten lines (version 8) */ near(b(12).total, 120 * b(12).one, 1e-12); near(b(12).total, b(12).once + 120 * b(12).each, 1e-12); assert.ok(b(4).one > b(12).one && b(12).one > b(50).one);
  const shop = { repairs: 2, scrapped: 1, burst: 1, stretched: 0, recast: 1 }, again = b(12, { proof: 1.1, charge: 'xray' }, shop), once = b(12, { proof: 1.1, charge: 'xray' }), size = 0.5 + 900 / 1720; near(again.total - once.total, again.rework, 1e-9); const rt = K.LOOKS.rt.cost * size; near(again.rework, 2 * again.newCase + again.newCharge + PRICE * (1200 + 2 * rt + K.PROOF.cost * size + K.CHARGE_LOOKS.xray.cost * size), 1e-9);
  near(costOf(d, m, 35.6).total, b(12).one, 1e-9); const bar = barStock(setMetal(SANDBOX, 's4130')); assert.ok(bar.kg > 25 * bar.tube && bar.hours > 3 && bar.hours < 12, JSON.stringify(bar)); // nearly all of a bar becomes chips
});

test('the plan: tools pay back in a big batch, bar is quick in a small one, and the options are compared', () => {
  const at = (mat: string, c: Partial<K.Make>, n: number) => { const d = made(mat, c); return P.plan(d, B0, massOf(d), 10 * n, { n: 400 }); }; // n: on each of the ten lines (version 8)
  assert.ok(at('d6ac', { route: 'flow' }, 4).cost > at('d6ac', {}, 4).cost && at('d6ac', { route: 'flow', look: 'pt' }, 50).cost < at('d6ac', {}, 50).cost); assert.ok(at('aluminium', { route: 'bar' }, 4).days < at('aluminium', {}, 4).days - 10); assert.ok(at('titanium', { route: 'bar' }, 12).cost > 1.4 * at('titanium', {}, 12).cost);
  const d = made('d6ac', {}), m = massOf(d); for (const [what, n] of [['route', 3], ['look', 5], ['proof', 3], ['charge', 4]] as [P.Choice, number][]) { const o = P.optionsOf(d, B0, m, 12, what, { n: 400 }); assert.equal(o.length, n); assert.equal(o.filter((q) => q.chosen).length, 1); const now = o.find((q) => q.chosen)!; assert.deepEqual([now.cost, now.days, now.lost], [0, 0, 0]); assert.ok(o.every((q) => q.name && page(q.page) && [q.cost, q.days, q.lost].every(Number.isFinite))); }
  assert.equal(P.optionsOf(K.setMake(d, { proof: 1.4 }), B0, m, 12, 'proof', { n: 50 }).length, 4); const p = P.plan(d, B0, m, 120); near(p.any, K.lostOver(p.risk.lots!.all, 12, 0, 1), 1e-9, 'the chance in one lot of 12'); near(p.lost, K.lostIn(p.risk.lots!.all, 120), 1e-9); near(p.any, 1 - (1 - p.lost / 120) ** 12, 0.02); // these losses are flaws, which have little to do with the lot
  assert.ok(p.critical! < p.missed!); assert.ok(p.warnings.some((w) => /finds 9 in 10 flaws of .* mm, and fewer of the smaller ones/.test(w)));
});

test('no way of making the motor is the cheapest, the quickest, the safest and the lightest at once', () => {
  for (const mat of ['d6ac', 's4130', 'titanium', 'maraging', 'aluminium', 'carbon']) {
    const ways = K.routesFor(mat).flatMap((route) => K.looksFor(route).flatMap((look) => [0, 1.1].map((proof) => { const d = made(mat, { route, look, proof }), r = K.robustness(d, B0, { n: 1200 }); return { d, r, mass: massOf(d).total, id: `${route} ${look} ${proof}` }; }))); // a wound case that nobody inspects is the cheapest and the quickest, and its thicker wall holds: it pays in mass
    for (const n of [4, 12, 50]) { const q = ways.map(({ d, r, mass, id }) => { const shop = Object.fromEntries(Object.entries(r.shop).map(([k, v]) => [k, v * n])) as unknown as K.Shop; return { id, cost: billOf(d, massOf(d), B0.charge, n, shop).one, days: P.schedule(P.stepsOf(d, n, shop)).days, lost: r.lost + r.undelivered, mass }; }), low = (k: 'cost' | 'days' | 'lost' | 'mass') => Math.min(...q.map((w) => w[k])); assert.deepEqual(q.filter((w) => w.cost < low('cost') + 1 && w.days < low('days') + 0.01 && w.lost < low('lost') + 1e-4 && w.mass < low('mass') + 0.01).map((w) => w.id), [], `${mat} ${n}`); }
  }
});

test('the shop reports only what it looked for', () => {
  const d = made('al2219', { look: 'none' }), a = P.manufacture(d, B0, massOf(d), 3, 12); assert.ok(a.units.some((u) => u.truth.flaws.length)); assert.deepEqual(a.reports, ['The seams were not inspected.', 'No proof test. The first full pressure is the firing.', 'The charges were not inspected.']); assert.ok(a.units.every((u) => !u.notes.length)); assert.deepEqual([a.extra.cost, a.extra.days, a.delivered], [0, 0, 12]);
  const e = made('al2219', { look: 'rt', proof: 1.1, charge: 'both' }), b = P.manufacture(e, B0, massOf(e), 3, 50), n = b.units.reduce((s, u) => s + u.notes.length, 0); assert.ok(b.shop.repairs > 5 && n > 5); assert.ok(b.extra.cost > 0 && b.extra.days > 0); near(b.extra.cost, b.bill.rework, 1e-9); assert.match(b.reports[0], /seams X-rayed: \d+ flaws found and repaired, in \d+ motors\.$/); assert.ok(b.reports.every((r) => /^[A-Z0-9].*\.$/.test(r) && !/NaN|undefined/.test(r)));
});

test('the story after the firing names the cause, the decision and what would have found it', () => {
  const seen = new Set<string>(); for (const [mat, c, f] of [['d6ac', { look: 'rt' }, 1.5], ['d6ac', { look: 'none' }, 1.5], ['s4130', { look: 'pt', route: 'bar' }, 1.1], ['aluminium', { charge: 'bore' }, 1.5], ['carbon', { look: 'none' }, 1.1], ['d6ac', { route: 'flow' }, 0.99], ['aluminium', { route: 'bar', look: 'none', charge: 'xray', proof: 1.1 }, 1.5]] as [string, Partial<K.Make>, number][]) {
    const d = made(mat, c, f), b = basis(d); for (let i = 0; i < 60; i++) {
      const u = K.makeUnit(d, b, 9, i), r = K.fireUnit(d, u, K.sampleTemp(b, i), b), s = K.explain(d, u, r, b), text = [s.title, ...s.what, s.decision].join(' '); seen.add(`${r.lost}:${s.cause}`); assert.equal(s.lost, r.lost); assert.ok(page(s.page), s.page); assert.ok(!/NaN|undefined|Infinity|null|  /.test(text), text); if (r.lost) assert.ok(s.decision && s.what.length >= 2, text); else assert.ok(!/It burst/.test(text));
      const by = (k: string) => s.finders.find((q) => q.key === k); if (by('both')) for (const q of s.finders) if (!/^proof|^pt$/.test(q.key)) assert.ok(q.chance <= by('both')!.chance + 1e-12 && (!q.found || by('both')!.found)); assert.ok(s.finders.every((q) => !(q.used && q.found)), text); // what was used did not find it, or it would not be there
      if (s.cause === 'flaw' && r.lost && u.truth.flaws.length === 1) assert.equal(by('proof1.1')!.found, K.casePressure(d, K.makeOf(d), u.truth, 20) <= 1.1 * b.hotPeak);
    }
  }
  for (const k of ['burst:flaw', 'burst:damage', 'burst:thin', 'burned:crack', 'burned:unbond', ':none', ':flaw']) assert.ok(seen.has(k), `${k} not in ${[...seen]}`);
  const weak: MotorDesign = { ...SANDBOX, bolts: { n: 4, size: 8, cls: '8.8' } }, b = basis(weak), u = K.makeUnit(weak, b, 9, 1); assert.equal(K.explain(weak, u, K.fireUnit(weak, u, 60, b), b).cause, 'closure');
});

test('any design can be planned, made and fired: random ones, and every corner of the sandbox', () => {
  const r = dice(), pick = <T>(a: T[]) => a[Math.floor(r() * a.length)], designs = Array.from({ length: 24 }, () => randomDesign(r)); for (const end of [0, 1]) for (const mat of ['d6ac', 'aluminium', 'glass']) { let d = setMetal(SANDBOX, mat); for (const f of fieldsOf(d, true)) d = setField(d, f.key, rangeOf(f, d)[end], true); designs.push(d); }
  for (const q of designs) {
    const mat = q.caseMat ?? 'd6ac', route = pick(K.routesFor(mat)), d = K.setMake(q, { route, look: pick(K.looksFor(route)), proof: pick([0, 1.1, 1.25]), charge: pick(['none', 'bore', 'xray', 'both'] as K.ChargeLook[]) }), b = basis(d), m = massOf(d), p = P.plan(d, b, m, pick([1, 12, 300]), { n: 60, impulse: 1e4 });
    for (const v of [p.cost, p.days, p.lost, p.any, p.bill.total, p.risk.lost, K.crackChance(d, b), ...[COLD, 20, HOT].map((T) => K.crackLimit(d, b, T)), ...b.bare, ...b.peak]) assert.ok(Number.isFinite(v) && v >= 0, `${v} ${JSON.stringify(d)}`); assert.ok(p.any <= 1 && p.risk.lost + p.risk.short + p.risk.undelivered <= 1 + 1e-9); assert.ok(p.warnings.every((w) => !/NaN|undefined/.test(w)), p.warnings.join());
    const g = P.manufacture(d, b, m, 5, 2); for (const u of g.units) { const f = K.fireUnit(d, u, 60, b), s = K.explain(d, u, f, b); assert.ok(Number.isFinite(f.firing.peak) && !/NaN|undefined/.test(s.what.join())); }
  }
});

test('the chance to lose a motor of a batch counts that its motors come from one lot, that the first is fired hot or cold, and that the others are spread over the range', () => {
  // batches in numbers alone: a motor is lost when its push falls short, with the scatter of make.ts and the temperatures of contract.ts
  const b = { cold: -40, hot: 60 } as K.Basis, line = (T: number) => 0.004 * ((T + 40) / 100), own = 0.006, lot = 0.008, need = -0.0135, z = Array.from({ length: 4000 }, (_, i) => K.probit(((i + 0.5) * 0.7548776662466927) % 1)), lots = K.lotsOf(b, z.length, (T, off, i) => line(T) + lot * off + own * z[i] < need);
  let mean = 0; for (const q of lots) for (const v of q.rest) mean += (q.weight * v) / q.rest.length;
  for (const qty of [1, 8, 40]) {
    let any = 0, two = 0, lost = 0; const B = 8000, r = K.stream(5, 5), g = () => K.probit(Math.min(1 - 1e-12, Math.max(1e-12, r())));
    for (let k = 0; k < B; k++) { const off = g(), luck = r(); let n = 0; for (let i = 0; i < qty; i++) { const T = i ? -40 + 100 * K.spreadAt(luck, i) : K.firstTemp(-40, 60, r() < 0.5, r()); if (line(T) + lot * off + own * g() < need) n++; } lost += n / B; any += (n > 0 ? 1 : 0) / B; two += (n > 1 ? 1 : 0) / B; }
    const say = `${qty}: ${K.lostOver(lots, qty, 0, 1)} ${any}, ${K.lostOver(lots, qty, 1, 1)} ${two}, ${K.lostIn(lots, qty)} ${lost}`; /* one lot, on one line: the fourth argument, since version 8 */ assert.ok(Math.abs(K.lostOver(lots, qty, 0, 1) - any) < 0.012 && Math.abs(K.lostOver(lots, qty, 1, 1) - two) < 0.012 && Math.abs(K.lostIn(lots, qty) / lost - 1) < 0.08, say);
    if (qty === 40) assert.ok(1 - (1 - mean) ** qty > any + 0.05, `motors that have nothing to do with each other: ${1 - (1 - mean) ** qty} against ${any}`);
  }
  // and the plan against batches that are made and fired: hardly any push to spare
  const o = { ...CONTRACT, impulse: 77e3 }, d = o.rival.design, p = bidOf(d, o).plan, B = 160; let any = 0, first = 0; for (let k = 0; k < B; k++) { const q = batch(d, 31 + 7919 * k, undefined, o); any += q.slice(0, 8).some((x) => !x.ok) ? 1 / B : 0; /* in the first lot of 8: what `any` of a plan is since version 8 */ first += q[0].ok ? 0 : 1 / B; }
  assert.ok(Math.abs(p.any - any) < 0.1 && Math.abs(p.risk.lots!.all.reduce((s, q) => s + q.weight * q.first, 0) - first) < 0.09, `${p.any} ${any} ${first}`);
});

test('the acceptance firing stays inside the range of the order, also where that is all cold or all hot', () => {
  for (const [cold, hot] of [[-30, -20], [-40, 60], [-20, 10], [5, 60], [25, 45], [0, 40]]) for (const inCold of [true, false]) for (let u = 0; u <= 1; u += 0.1) { const T = K.firstTemp(cold, hot, inCold, u); assert.ok(T >= cold && T <= hot && (inCold ? T <= cold + (hot - cold) / 3 + 1e-9 : T >= hot - (hot - cold) / 3 - 1e-9), `${cold} to ${hot}: ${T}`); if (cold <= 0 && hot >= 40) assert.ok(Math.abs(T - 20) >= 20 - 1e-9, `${T}`); }
});

test('the first motor is lost as often on the stand as the plan says, where the heat decides', () => {
  const o = CONTRACT, d = setField(o.rival.design, 'insulation', 3.1) /* 3.2 until the steel took more heat as it warms */, p = bidOf(d, o).plan, on = (f: (q: K.Lots[number]) => number) => p.risk.lots!.all.reduce((s, q) => s + q.weight * f(q), 0), first = on((q) => q.first), rest = on((q) => q.rest.reduce((s, v) => s + v, 0) / q.rest.length);
  const bb = burnBackOf(d), B = 300; let lost = 0; for (let k = 0; k < B; k++) { const lot = deliver(d, { ...o, qty: 1 }, bb, 77 + 104729 * k); lost += fireOne(lot, 0).ok ? 0 : 1 / B; }
  assert.ok(Math.abs(first - lost) < 0.05 && first > 2 * rest && lost > 1.5 * rest, `${first} on paper, ${lost} on the stand, the others ${rest}`);
});

test('the story of a motor that is lost to heat names the end that was hotter, with the thickness of that end', () => {
  const o = CONTRACT, of = (end: number, aft?: number) => { const d = { ...o.rival.design, insulation: 6, endInsulation: end, ...(aft === undefined ? {} : { aftInsulation: aft }) }, lot = deliver(d, { ...o, qty: 1 }), u = lot.made.units[0], r = K.fireUnit(d, u, 60, lot.basis); assert.equal(r.lost, 'burned'); return K.explain(d, u, r, lot.basis).what.join(' '); };
  assert.match(of(9, 4.5), /The insulation at the nozzle end is 4\.5 mm thick as drawn/); assert.match(of(4.5, 11), /The insulation at the front end is 4\.5 mm thick as drawn/); assert.match(of(4.5), /The insulation at the ends is 4\.5 mm thick as drawn/);
});

test('the chance of a sound burst hardly depends on the dice of the sample, and its motors scatter as those of a real batch', () => {
  const d = { ...CONTRACT.rival.design, wall: 0.58 }, b = bidOf(d, CONTRACT).basis, of = (n: number, seed: number) => { const r = K.robustness(d, b, { n, seed, impulse: CONTRACT.impulse, lots: true }); return { any: K.lostOver(r.lots!.design, 8), share: r.by.design }; }, big = of(20000, 5), all = [K.SAMPLE, 11, 12, 13, 14, 15, 16, 17].map((s) => of(2500, s)); // with plain dice these went from 7.5 to 11.7%
  assert.ok(big.any > 0.08 && big.any < 0.1, `${big.any}`); for (const q of all) assert.ok(Math.abs(q.any - big.any) < 0.009, `${all.map((v) => v.any.toFixed(3))} against ${big.any}`);
  // against motors that are made with plain dice, each from a lot of its own
  const spread = (make: (i: number) => K.Unit) => { const v = Array.from({ length: 6000 }, (_, i) => { const { built } = make(i); return [built.rate, built.area, built.throat, built.wall, built.strength, built.insul]; }); return v[0].map((_, k) => { const m = v.reduce((s, q) => s + q[k], 0) / v.length; return [m, Math.sqrt(v.reduce((s, q) => s + (q[k] - m) ** 2, 0) / v.length)]; }).concat([[0, v.reduce((s, q) => s + (q[3] - 1) * (q[0] - 1), 0) / v.length]]); };
  const even = spread((i) => K.sampleUnit(d, b, K.SAMPLE, i)), plain = spread((i) => K.makeUnit(d, b, 77, i, undefined, i)); even.slice(0, 6).forEach(([m, sd], k) => { assert.ok(Math.abs(m - plain[k][0]) < 0.12 * plain[k][1] && Math.abs(sd / plain[k][1] - 1) < 0.05, `${k}: ${m} ± ${sd} against ${plain[k]}`); }); assert.ok(Math.abs(even[6][1]) < 0.05 * even[0][1] * even[3][1], 'no die depends on another');
});
