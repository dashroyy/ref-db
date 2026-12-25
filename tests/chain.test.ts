import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, LOOPS, CANDIDATES, CASE_MATERIALS, runChain, baseInputs, verdicts, drawingNotes, stepIndex, designLength, type Factors } from '../src/lib/chain.ts';
import { bucklingCheck } from '../src/lib/buckling.ts';
import { ZONE_PLAN } from '../src/data/zones.mjs';

// The factors of the page's worked example. For the example only: the tool starts with them blank.
const F: Factors = { proof: 1.1, burst: 1.25, grain: 1.5, ins: 1.5, buck: 1.25, life: 4, scatter: 0.25, sep: 1.2 };
const BLANK: Factors = { proof: null, burst: null, grain: null, ins: null, buck: null, life: null, scatter: null, sep: null };
const near = (a: number | null | undefined, b: number, tol: number, what: string) =>
  assert.ok(a !== null && a !== undefined && Math.abs(a - b) <= tol, `${what}: ${a} vs ${b} ± ${tol}`);
const mat = (key: string) => CASE_MATERIALS.find((m) => m.key === key)!;

test('the steps: unique, each uses only earlier steps, each names a zone; loops go back', () => {
  assert.equal(new Set(STEPS.map((s) => s.key)).size, STEPS.length);
  STEPS.forEach((s, k) => {
    assert.ok(ZONE_PLAN.some((z) => z[1] === s.zone), `${s.key}: zone ${s.zone}`);
    for (const u of s.uses) assert.ok(stepIndex(u) >= 0 && stepIndex(u) < k, `${s.key} uses ${u}, which must come before it`);
  });
  for (const l of LOOPS) assert.ok(stepIndex(l.to) < stepIndex(l.from), `loop ${l.from} → ${l.to} goes back`);
  assert.equal(STEPS.filter((s) => s.uses.includes('case')).length, 8, 'the page says eight steps use the case wall');
  assert.equal(STEPS.length, 14, 'the page says fourteen steps');
  for (const k of CANDIDATES) assert.ok(CASE_MATERIALS.some((m) => m.key === k), `candidate ${k} in the library`);
});

test('the worked example reproduces the numbers of the zone pages', () => {
  const c = runChain(baseInputs(F));
  near(c.duty!.all, 2.332, 0.002, 'equivalent MEOP cycles');
  near(c.duty!.after, 1.001, 0.002, 'cycles after proof');
  // the fracture steps count the events with the Paris exponent of D6AC (m 2.25): 1.1^2.25 + 4 × 0.07^2.25 + 1 = 2.249
  near(c.duty!.allP, 1.1 ** 2.25 + 4 * 0.07 ** 2.25 + 1, 1e-9, 'MEOP cycles for crack growth');
  near(c.duty!.reqAll, 9.00, 0.01, 'life to show from NDT');
  near(c.duty!.reqAfter, 4.04, 0.005, 'life to show after proof');
  near(c.meop.value, 10.02, 0.005, 'MEOP');
  near(c.case!.t, 1.380, 0.001, 'wall');
  assert.equal(c.case!.governs, 'burst');
  near(c.case!.hoopMeop, 1094, 1, 'hoop at MEOP');
  near(c.case!.mass, 11.80, 0.01, 'case mass');
  near(c.grain!.combined, 0.1608, 0.001, 'cold ignition strain');
  near(c.grain!.msStrain, 0.64, 0.005, 'grain margin');
  near(c.grain!.bond, 0.253, 0.002, 'bond tension');
  near(c.insulation!.required, 8.93, 0.03, 'dome insulation');
  assert.equal(c.insulation!.governs, 'bondline temperature');
  near(c.mass!.dv, 2071, 1, 'Δv');
  near(c.mass!.fraction, 0.807, 0.001, 'mass fraction');
  near(c.buckling!.length, 1100, 1e-9, 'ASME UG-28 design length: 1000 + 2 × 150/3');
  near(c.buckling!.pressure.allow, 0.154, 0.0005, 'allowable outside pressure (0.75 of the classical value: SP-8007)');
  near(c.buckling!.reserve, 1.51, 0.003, 'buckling reserve');
  near(c.buckling!.ms!, 0.21, 0.005, 'the empty case passes the vacuum check with a factor of 1.25');
  assert.equal(c.lbb!.outcome, 'runs');
  near(c.lbb!.through, 3.29, 0.02, 'crack length when it runs');
  near(c.proof!.aScreen, 0.858, 0.003, 'proof-screened flaw');
  near(c.proof!.aCrit, 1.038, 0.003, 'critical flaw');
  near(c.proof!.cyclesFromProof, 105, 1.5, 'cycles after proof');
  near(c.ageing!.ms, 0.23, 0.005, 'aged grain margin');
  near(c.closure.P, 17739, 5, 'load per bolt');
  near(c.closure.preload, 36495, 5, 'preload');
  near(c.closure.ms, 0.51, 0.005, 'separation margin');
  near(c.ndt!.aCrit, 0.877, 0.003, 'NDT critical flaw');
  assert.deepEqual(c.ndt!.clear.map((r) => r.short).sort(), ['ET', 'PT', 'UT']);
  assert.equal(c.lowest!.step, 'case');
  const v = verdicts(c);
  assert.equal(v.buckling, 'ok');
  assert.equal(v.lbb, 'warn');
  assert.equal(v.grain, 'ok');
  assert.equal(drawingNotes(c).length, 8);
});

test('an empty case that fails the vacuum check gets a caution on the drawing', () => {
  const thin = runChain({ ...baseInputs(F), mat: mat('aermet-100') });
  near(thin.buckling!.ms!, -0.39, 0.005, 'AerMet 100: the wall is 1.07 mm');
  assert.equal(thin.lowest!.step, 'buckling');
  assert.equal(verdicts(thin).buckling, 'bad');
  const notes = drawingNotes(thin);
  assert.equal(notes.length, 9);
  assert.ok(notes.some((s) => s.includes('DO NOT EVACUATE THE EMPTY CASE')));
});

test('blank factors: the steps that need them wait, the others still answer', () => {
  const c = runChain(baseInputs(BLANK));
  assert.equal(c.case, null);
  for (const k of ['grain', 'insulation', 'mass', 'buckling', 'lbb', 'proof', 'ageing', 'ndt'] as const) assert.equal(c[k], null, k);
  near(c.meop.value, 10.02, 0.005, 'MEOP needs no factor');
  near(c.closure.P, 17739, 5, 'the bolt load needs no factor');
  assert.equal(c.closure.ms, null);
  assert.equal(c.lowest, null);
  const v = verdicts(c);
  assert.equal(v.case, 'wait');
  assert.equal(v.meop, 'info');
  assert.deepEqual(drawingNotes(c), []);
});

test('changing the alloy moves the chain as the Leak before break page says', () => {
  const cdv = runChain({ ...baseInputs(F), mat: mat('15cdv6-1-7734') });
  near(cdv.case!.t, 2.344, 0.005, '15CDV6 wall');
  assert.equal(cdv.lbb!.outcome, 'leak');
  near(cdv.lbb!.ratio, 1.92, 0.02, '15CDV6 margin on length (martensitic growth law, as the LBB tool)');
  assert.ok(cdv.buckling!.ms! > 0);
  assert.ok(cdv.mass!.dv < 2071 - 100, 'the heavier case costs Δv');
  assert.equal(cdv.mass!.dv.toFixed(0), '1941');
  near(cdv.buckling!.ms!, 3.47, 0.01, '15CDV6 buckling margin');
  const d6 = runChain({ ...baseInputs(F), mat: mat('d6ac-ams-6431') });
  near(d6.case!.t, 1.409, 0.001, 'D6AC with its handbook minimum yield');
  assert.equal(d6.case!.governs, 'proof');
  assert.equal(d6.lbb!.outcome, 'runs');
  near(runChain({ ...baseInputs(F), mat: mat('hp-9-4-30') }).lbb!.ratio, 2.78, 0.02, 'HP 9-4-30 margin on length');
  const mar = runChain({ ...baseInputs(F), mat: mat('maraging-18ni-250') });
  near(mar.case!.t, 1.215, 0.005, 'maraging wall');
  assert.equal(mar.lbb!.outcome, 'leak');
  near(mar.lbb!.ratio, 1.29, 0.02, 'maraging margin on length');
  // an alloy that cannot hold the burst pressure stops the chain at the case
  const weak = runChain({ ...baseInputs(F), mat: { ...mat('al-6061-t6'), uts: 10, yld: 8 } });
  assert.equal(weak.sized, false);
  assert.equal(verdicts(weak).case, 'bad');
  assert.equal(weak.grain, null);
});

test('a blank stress-free temperature gives no grain, bond or ageing margin (not an infinite one)', () => {
  const c = runChain({ ...baseInputs(F), tSf: NaN });
  assert.equal(c.grain!.msStrain, null);
  assert.equal(c.grain!.msBond, null);
  assert.equal(c.ageing!.ms, null);
  const v = verdicts(c);
  assert.equal(v.grain, 'wait');
  assert.equal(v.ageing, 'wait');
  // a stress-free temperature below the cold day is valid: the bore is in compression and nothing is in tension
  const warm = runChain({ ...baseInputs(F), tSf: -60 });
  assert.ok(warm.grain!.thermal < 0);
});

test('the drawing note never states a proof pressure below the proof factor times MEOP', () => {
  const c = runChain(baseInputs(F));
  const note = drawingNotes(c).find((s) => s.includes('PROOF TEST'))!;
  const proof = +note.match(/PROOF TEST ([\d.]+) MPa/)![1];
  assert.equal(proof, 11.03); // 1.10 × 10.0232 = 11.0256, rounded up (it read 11.0, which is 1.0975 × MEOP)
  assert.ok(proof >= 1.1 * c.meop.value);
});

test('the fracture steps use the Paris exponent of the alloy for the life to show', () => {
  const ti = runChain({ ...baseInputs(F), mat: mat('ti-6al-4v-gr-5') });
  assert.equal(ti.duty!.mP, 3.5);
  near(ti.duty!.reqAll, 4 * (1.1 ** 3.5 + 4 * 0.07 ** 3.5 + 1), 1e-9, 'titanium life to show from NDT');
  assert.ok(ti.duty!.reqAll! > 4 * ti.duty!.all, 'm 3.5 needs more cycles than the weld count m = 3');
  near(ti.ndt!.required, ti.duty!.reqAll!, 1e-9, 'the NDT step uses it');
  near(ti.proof!.required, ti.duty!.reqAfter!, 1e-9, 'the proof step uses it');
});

test('a wall thinner than the 0.25 mm starting flaw says so, and does not wait', () => {
  const c = runChain({ ...baseInputs(F), mat: mat('aermet-100'), pNom: 1 });
  assert.ok(c.case!.t < 0.25);
  assert.equal(c.thinWall, true);
  assert.equal(c.lbb, null);
  assert.equal(verdicts(c).lbb, 'warn');
});

test('vacuum buckling over the ASME VIII-1 UG-28 design length, and a ring at mid-length', () => {
  // the line of support on a hemispherical dome is at 1/3 of its depth (the radius) from the tangent line
  assert.equal(designLength(1000, 300), 1100);
  const c = runChain(baseInputs(F)), b = c.buckling!;
  // the same check by hand: SP-8007 at L = 1100 mm on the sized wall
  const t = c.case!.t, R = 150 + t / 2, mat = baseInputs(F).mat;
  const h = bucklingCheck({ E: mat.E, nu: mat.nu, yieldStrength: mat.yld, r: R, t, L: 1100, P: 0, M: 0, q: 0.101, endPressure: true });
  near(b.reserve, h.reserve, 1e-12, 'reserve at the design length');
  near(b.ms!, h.reserve / 1.25 - 1, 1e-12, 'margin');
  // a longer length is weaker: the cylinder alone would give 1.66
  near(bucklingCheck({ E: mat.E, nu: mat.nu, yieldStrength: mat.yld, r: R, t, L: 1000, P: 0, M: 0, q: 0.101, endPressure: true }).reserve, 1.66, 0.005, 'cylinder only');
  assert.ok(b.reserve < 1.6);
  // one ring: two bays of 500 + 50 mm
  const rg = runChain({ ...baseInputs(F), ring: true }).buckling!;
  assert.equal(rg.length, 550); assert.equal(rg.ring, true);
  near(rg.ms!, 1.38, 0.005, 'ring margin');
  // the page: the thinnest walls fail without a ring and pass with one
  for (const [name, ms, ringMs] of [['AerMet 100', -0.39, 0.2], ['Maraging 18Ni-250', -0.2, 0.58], ['HP 9-4-30', 0.24, 1.45]] as const) {
    const one = CASE_MATERIALS.find((m) => m.name === name)!;
    near(runChain({ ...baseInputs(F), mat: one }).buckling!.ms!, ms, 0.005, name);
    near(runChain({ ...baseInputs(F), mat: one, ring: true }).buckling!.ms!, ringMs, 0.005, `${name}, one ring`);
  }
});
