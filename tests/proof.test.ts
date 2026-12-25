import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leastShown } from '../src/lib/factors.ts';
import { surfaceK } from '../src/lib/lbb.ts';
import {
  stressIntensity, criticalDepth, parisCycles, proofScreen, minProofFactor, parisClassFor, martensiticStainless, PARIS_CLASSES,
  vesselCompliance, membraneStrains, storedEnergy, liquidEnergy, gasEnergy, holdDrift, expansion, MEDIA,
} from '../src/lib/proof.ts';

const close = (a: number, b: number, rel = 1e-3) =>
  assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} ≉ ${b}`);

const mart = PARIS_CLASSES.find((p) => p.key === 'mart')!;
const base = {
  sigmaOp: 1094.4, proofFactor: 1.1, Y: 1.12, kProof: 70, kService: 70, wall: 1.377, yieldStrength: 1450,
  C: mart.C, m: mart.m, rangeFraction: 1, serviceCycles: 2, lifeFactor: 4, ndtDepth: 0,
};

test('critical depth is the inverse of K = Yσ√(πa)', () => {
  const a = criticalDepth(70, 1000, 1.12);
  close(stressIntensity(1000, a, 1.12), 70, 1e-9);
});

test('closed-form Paris integral matches numerical integration', () => {
  const a0 = 0.5, a1 = 2, C = 1.35e-10, m = 2.25, Y = 1.12, ds = 800;
  let n = 0;
  const N = 20000, da = (a1 - a0) / N;
  for (let i = 0; i < N; i++) {
    const a = (a0 + (i + 0.5) * da) / 1000;
    n += (da / 1000) / (C * Math.pow(Y * ds * Math.sqrt(Math.PI * a), m));
  }
  close(parisCycles(a0, a1, C, m, Y, ds), n, 1e-5);
  close(parisCycles(a0, a1, C, 2, Y, ds), (Math.log(a1 / a0)) / (C * (Y * ds * Math.sqrt(Math.PI)) ** 2), 1e-9);
});

test('worked example on the proof-testing page: D6AC case at proof factor 1.10', () => {
  const r = proofScreen(base);
  close(r.aScreen, 0.8585, 2e-3);
  close(r.aCrit, 1.0388, 2e-3);
  close(r.ratio, 1.21, 1e-6); // = R² when toughness is the same at proof and in service
  assert.ok(r.cycles > 80 && r.cycles < 130, `cycles ${r.cycles}`);
  close(r.proofToYield, 1203.84 / 1450, 1e-3);
});

test('a cold-service toughness drop can make the proof screen worthless', () => {
  const r = proofScreen({ ...base, kService: 56 }); // 20% lower toughness in service
  close(r.ratio, 1.21 * 0.64, 1e-6);
  assert.equal(r.screenWorks, false);
  assert.equal(r.cycles, 0);
});

test('NDT can take over as the initial-flaw guarantee', () => {
  const r = proofScreen({ ...base, ndtDepth: 0.5 });
  assert.equal(r.governsInitial, 'NDT');
  assert.ok(r.cycles > proofScreen(base).cycles);
});

const C = vesselCompliance(150, 1.377, 205000, 0.3);
const water = MEDIA.find((m) => m.key === 'water')!;
const n2 = MEDIA.find((m) => m.key === 'n2')!;

test('stored energy: worked example (85 L case at 11 MPa)', () => {
  close(C, 1.0096e-3, 1e-3);
  close(liquidEnergy(11, 85, 2200), 2337, 2e-3);
  const w = storedEnergy(11, 85, C, water);
  close(w.wall, 5192, 2e-3);
  close(w.total, 7529, 3e-3);
  close(gasEnergy(11, 85, 1.4), 1.742e6, 2e-3); // 11 MPa gauge = 11.10 MPa absolute
  const g = storedEnergy(11, 85, C, n2);
  assert.ok(g.total / w.total > 200);
  close(g.tnt, (1.742e6 + 5192) / 4.184e6, 2e-3);
});

test('trapped air: dominates a large low-pressure test, minor in a small high-pressure one', () => {
  const tank = vesselCompliance(1000, 10, 205000, 0.3);
  const bigLow = storedEnergy(1, 10000, tank, water, 0.02), bigLowDry = storedEnergy(1, 10000, tank, water);
  assert.ok(bigLow.fluid > 5 * bigLowDry.fluid, `${bigLow.fluid} vs ${bigLowDry.fluid}`);
  const small = storedEnergy(11, 85, C, water, 0.02), smallDry = storedEnergy(11, 85, C, water);
  assert.ok(small.total < 1.1 * smallDry.total);
});

test('hold drift and expansion', () => {
  close(holdDrift(2.1e-4, 12e-6, 2200, C), 0.1188, 3e-3);
  const e = expansion(11, 85, C, 2200);
  close(e.vessel, 85 * C * 11, 1e-9);
  close(e.pumpIn, e.vessel + (85 * 11) / 2200, 1e-9);
});

test('NDE basis: the page example NDT depth (1.27 mm) is deeper than critical, so an NDE life cannot clear the case', () => {
  const r = proofScreen({ ...base, ndtDepth: 1.27 });
  assert.equal(r.governsInitial, 'proof'); // the life shown is from the proof limit
  assert.equal(r.ndeClears, false);
  assert.equal(r.cyclesFromNde, 0);
  const ok = proofScreen({ ...base, ndtDepth: 0.5 });
  assert.equal(ok.ndeClears, true);
  // independent hand integral: N = (a1^e − a0^e) / (C (Y Δσ √π)^m e), e = 1 − m/2
  const e = 1 - mart.m / 2, k = mart.C * (1.12 * 1094.4 * Math.sqrt(Math.PI)) ** mart.m;
  close(ok.cyclesFromNde, ((ok.aCrit / 1000) ** e - 0.0005 ** e) / (k * e), 1e-9);
});

test('least proof factor for a required life inverts the Paris integral', () => {
  const at110 = proofScreen(base).cyclesFromProof;
  close(minProofFactor(base, at110), 1.1, 1e-9); // the life at R = 1.10 needs R = 1.10
  const R8 = minProofFactor(base, 8); // page example: 2 cycles × life factor 4
  close(proofScreen({ ...base, proofFactor: R8 }).cyclesFromProof, 8, 1e-6);
  close(R8, 1.0074, 1e-3);
  // the value on the screen is rounded up: 1.0037 is not shown as 1.00, which gives no life at all
  for (const need of [4, 8, 60, 400]) {
    const shown = leastShown(minProofFactor(base, need));
    assert.ok(proofScreen({ ...base, proofFactor: shown }).cyclesFromProof >= need, `${shown} gives ${need} cycles`);
    assert.ok(shown - minProofFactor(base, need) < 0.01);
  }
  assert.equal(leastShown(1.1), 1.1);
  // m = 2: a0 = a1·exp(−N k), so R = √(a1/a0)·(K_P/K_S) = exp(N k / 2)
  const m2 = { ...base, m: 2 };
  const k2 = base.C * (1.12 * 1094.4 * Math.sqrt(Math.PI)) ** 2;
  close(minProofFactor(m2, 100), Math.exp((100 * k2) / 2), 1e-9);
  // service tougher than proof: a proof at MEOP already screens below critical
  assert.equal(minProofFactor({ ...base, kService: 90 }, 1), 1);
});

test('growth class by microstructure (Barsom & Rolfe), not by strength', () => {
  const k = (family: string, name: string) => parisClassFor({ family, name });
  // quenched-and-tempered steels below 1100 MPa are tempered martensite
  for (const n of ['15CDV6 (1.7734)', '4140 (42CrMo4)', 'EN16T (605M36)', 'D6AC (AMS 6431)', '9% Ni cryogenic steel', 'Maraging 18Ni-250']) assert.equal(k('steel', n), 'mart', n);
  for (const n of ['S355 structural steel', 'EN3B mild steel (bright drawn)', 'EN8 (080M40), normalised', '4130 (25CrMo4)', 'Grey cast iron (EN-GJL-250)']) assert.equal(k('steel', n), 'fp', n);
  for (const n of ['17-4PH (H1025)', '13-8Mo PH (H1000)', 'Custom 455 stainless', 'Custom 465', 'Stainless 410', '431 stainless (S80)', '440C stainless', 'FV520B (1.4594)', '17-7PH stainless']) assert.equal(k('ss', n), 'mart', n);
  for (const n of ['Stainless 304L', '301 stainless (full hard)', 'Duplex 2205', 'Super duplex 2507 (1.4410)', 'Nitronic 60 (S21800)', '303 stainless (free machining)']) assert.equal(k('ss', n), 'aus', n);
  assert.equal(k('ni', 'Inconel 718'), 'aus');
  assert.equal(k('ti', 'Ti-6Al-4V'), 'ti');
  assert.equal(martensiticStainless('Stainless 316L'), false);
});

test('membrane strains for the strain gauges: the D6AC case at 11 MPa', () => {
  // hand calculation: hoop stress pr/t = 11 × 150 / 1.377 = 1198.3 MPa, axial half of it, E 205 GPa, ν 0.29
  const sh = (11 * 150) / 1.377, sa = sh / 2, E = 205000, nu = 0.29;
  const s = membraneStrains(11, 150, 1.377, E, nu);
  close(s.hoop, (sh - nu * sa) / E, 1e-12); // Hooke's law, plane stress
  close(s.axial, (sa - nu * sh) / E, 1e-12);
  close(s.hoop * 1e6, 4998, 1);
  close(s.axial * 1e6, 1227, 1);
  // the volumetric strain matches the compliance used for the expansion and the hold drift
  close(2 * s.hoop + s.axial, vesselCompliance(150, 1.377, E, nu) * 11, 1e-12);
});

test('the proof limit of the page is for a long crack: a short crack that is deeper than it passes the proof test', () => {
  const page = readFileSync(new URL('../src/content/docs/verify/proof-testing.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const [, a, len, K] = page.match(/that is ([\d.]+) mm deep and ([\d.]+) mm long gives (\d+) MPa√m at the proof stress/)!.map(Number);
  const k = surfaceK(base.sigmaOp * base.proofFactor, a, len / 2, base.wall), worst = Math.max(k.KA, k.KC);
  assert.ok(a > proofScreen(base).aScreen, 'it is deeper than the proof limit');
  assert.ok(worst < base.kProof, `K ${worst} does not reach the toughness`);
  assert.equal(Math.round(worst), K);
  // the drawings and the calculator make the same statement: a pass limits the long cracks, not every crack
  for (const f of ['ProofSieve', 'ProofCeiling', 'ProofScreenCalc', 'ChainCalc']) {
    const src = readFileSync(new URL(`../src/components/${f}.astro`, import.meta.url), 'utf8').replace(/\s+/g, ' ');
    assert.doesNotMatch(src, /every crack deeper than 0|has no crack deeper than|no crack is deeper than/, f);
  }
});
