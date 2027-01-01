import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coldCheck, type LeakTest, analyseGland, stretchedCs, extrusionLimit, suggestGroove, nearestId, designGland, sectionFor, pointSqueeze, glandAt, type ORingInputs } from '../src/lib/oring.ts';
import { idsFor } from '../src/lib/oringdb.ts';

const close = (a: number, b: number, rel = 1e-3) =>
  assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} ≉ ${b}`);

// Worked example on the O-ring page: static radial piston seal, 150 mm bore, AS568-357 ring.
const base: ORingInputs = {
  arrangement: 'piston', duty: 'static',
  cs: 5.33, csTol: 0.13, id: 139.07, idTol: 0.94,
  bore: { min: 150.0, max: 150.063 }, shaft: { min: 149.86, max: 149.9 },
  groove: { min: 141.45, max: 141.55 }, width: { min: 7.0, max: 7.2 }, faceGap: { min: 0, max: 0 },
  eccentric: true, tMin: -40, tMax: 60, tAssembly: 20,
  alphaE: 1.6e-4, alphaM: 12e-6, swell: 0.05, compressionSet: 0.2,
  pressure: 10, hardness: 70, opening: 0,
};

test('stretch thins the cross-section at constant volume', () => {
  close(stretchedCs(5.33, 0.02), 5.33 / Math.sqrt(1.02), 1e-12);
  assert.equal(stretchedCs(5.33, -0.01), 5.33);
});

test('nominal piston gland matches the hand calculation', () => {
  const r = analyseGland(base);
  close(r.gNom, 4.26575, 1e-6);
  close(r.stretchNom, (141.5 - 139.07) / 139.07, 1e-9);
  close(r.sqNom, 0.1927, 2e-3);
  close(r.fillNom, (Math.PI / 4) * 5.33 ** 2 / (1 + r.stretchNom) / (7.1 * 4.26575), 1e-9);
});

test('worst-case squeeze brackets nominal; eccentricity widens the spread', () => {
  const r = analyseGland(base);
  assert.ok(r.sqMax > r.sqNom && r.sqMinCold < r.sqNom && r.sqMinEol < r.sqMinCold);
  const c = analyseGland({ ...base, eccentric: false });
  assert.ok(c.gMin > r.gMin && c.gMax < r.gMax);
});

test('rod gland geometry, concentric and eccentric', () => {
  const rod: ORingInputs = { ...base, arrangement: 'rod', bore: { min: 50.1, max: 50.15 }, shaft: { min: 49.95, max: 50.0 }, groove: { min: 58.5, max: 58.6 }, id: 50.39 };
  const c = analyseGland({ ...rod, eccentric: false });
  close(c.gMin, (58.5 - 50.0) / 2, 1e-9);
  close(c.gMax, (58.6 - 49.95) / 2, 1e-9);
  const e = analyseGland(rod);
  close(e.gMin, (58.5 - 50.15) / 2, 1e-9);
  close(e.gMax, (58.6 + 50.15) / 2 - 49.95, 1e-9);
});

test('colder means less squeeze; joint opening reduces it further', () => {
  const warm = analyseGland({ ...base, tMin: 20 }), cold = analyseGland(base);
  assert.ok(cold.sqMinCold < warm.sqMinCold);
  const open = analyseGland({ ...base, opening: 0.3 });
  assert.ok(open.sqMinPressurised < open.sqMinEol);
  close(open.clearancePressurised, open.clearanceMax + 0.6, 1e-9);
});

test('extrusion limits follow the v1 screening table', () => {
  close(extrusionLimit(3, 70), 0.15, 1e-9);
  close(extrusionLimit(8, 90), 0.15, 1e-9);
  close(extrusionLimit(8, 80), 0.115, 1e-9);
  assert.equal(extrusionLimit(12, 70), 0);
  assert.equal(analyseGland(base).backupNeeded, true); // 0.203 mm gap at 10 MPa, 70 Shore
});

test('suggested groove hits the target nominal squeeze and fill', () => {
  const s = suggestGroove('piston', 150.0315, 5.33, 139.07, 0.2, 0.75);
  const r = analyseGland({ ...base, groove: { min: s.groove, max: s.groove }, width: { min: s.width, max: s.width }, bore: { min: 150.0315, max: 150.0315 } });
  close(r.sqNom, 0.2, 1e-6);
  close(r.fillNom, 0.75, 1e-6);
});

test('stock ID lookup from the AS568 library', () => {
  const ids = idsFor(5.33);
  assert.equal(nearestId(ids, 138.5), 139.07);
  assert.equal(nearestId(ids, 137.4), 135.89);
});

test('design from the hardware: the nozzle seal of the worked example', () => {
  const ids = idsFor(5.33);
  const d = designGland({ arrangement: 'piston', duty: 'static', mating: 150, pressure: 10, hardness: 70, clearance: 0.203, squeeze: 0.2, fill: 0.75, ids });
  assert.equal(d.cs, 5.33); assert.equal(d.id, 139.07);
  assert.ok(d.stretch > 0.01 && d.stretch < 0.05, 'stretch 1–5%');
  assert.ok(Math.abs(d.groove - 141.54) < 0.01); assert.equal(d.backups, 1, 'a back-up ring at 10 MPa with this clearance');
  assert.ok(Math.abs(d.idTol - 0.94) < 0.005); // AS568-357
  assert.equal(sectionFor(10), 1.78); assert.equal(sectionFor(150), 5.33);
});

test('face seals put the ring against the pressure side', () => {
  const ids = idsFor(3.53);
  const inside = designGland({ arrangement: 'face', duty: 'static', mating: 80, pressureInside: true, pressure: 5, hardness: 70, clearance: 0.05, squeeze: 0.25, fill: 0.75, ids });
  assert.ok(inside.od >= 80, 'ring OD on the groove OD');
  const outside = designGland({ arrangement: 'face', duty: 'static', mating: 80, pressureInside: false, pressure: 5, hardness: 70, clearance: 0.05, squeeze: 0.25, fill: 0.75, ids });
  assert.ok(outside.id <= 80, 'ring ID on the groove ID');
});

test('point squeeze agrees with the worst case at the corners', () => {
  const i = { ...base };
  const g = analyseGland(i);
  const x = [i.cs - i.csTol, i.id - i.idTol, i.bore.max, i.shaft.min, i.groove.max, 0, 0];
  // smallest ring, most stretch (smallest ID onto the largest root), deepest gland, cold
  const s = pointSqueeze({ ...i, groove: { min: i.groove.max, max: i.groove.max } }, x, i.tMin);
  assert.ok(Math.abs(s - g.sqMinCold) < 0.01, `${s} vs ${g.sqMinCold}`);
});

test('the gland at a corner agrees with the worst-case analysis', () => {
  const g = analyseGland(base);
  close(glandAt(base, 'min', base.tMin).squeeze, g.sqMinCold, 1e-9);
  close(glandAt(base, 'min', base.tMin).squeezeEol, g.sqMinEol, 1e-9);
  close(glandAt(base, 'max', base.tMax).squeeze, g.sqMax, 1e-9);
  const n = glandAt(base, 'nom', 20);
  assert.ok(Math.abs(n.squeeze - g.sqNom) < 0.01, `${n.squeeze} vs ${g.sqNom}`);
  const opened = glandAt({ ...base, opening: 0.25 }, 'min', base.tMin, true);
  close(opened.squeezeEol, analyseGland({ ...base, opening: 0.25 }).sqMinPressurised, 1e-9);
  assert.ok(glandAt(base, 'max', 20).gap === 0, 'the tight side of an off-centre fit has no gap');
});

test('allowable joint opening: the cold minimum squeeze after set reaches the floor', () => {
  // Hand calculation for the worked example: smallest ring 5.20 mm stretched 2.476% onto Ø141.55 from 138.13,
  // cooled 60 °C: 5.20/√1.02476 × (1 − 160e-6 × 60) = 5.0875 mm. Deepest gland (off-centre) 150.063 − (149.86 + 141.45)/2
  // = 4.408 mm. (5.0875 × (1 − 0.10/0.80))/(1 − 12e-6 × 60) − 4.408 = 0.0468 mm.
  const g = analyseGland(base);
  close(g.openingAllowable, 0.0468, 1e-2);
  close(analyseGland({ ...base, opening: g.openingAllowable }).sqMinPressurised, 0.10, 1e-9);
  // already below the floor with the joint closed: negative
  assert.ok(analyseGland({ ...base, compressionSet: 0.3 }).openingAllowable < 0);
});

test('rings softer than 70 Shore A are outside the extrusion table: design fits a back-up ring', () => {
  const ids = idsFor(5.33);
  const at = (hardness: number) => designGland({ arrangement: 'piston', duty: 'static', mating: 150, pressure: 3, hardness, clearance: 0.05, squeeze: 0.2, fill: 0.75, ids }).backups;
  assert.equal(at(70), 0, '0.05 mm is inside the 0.15 mm limit at 70 Shore, 3 MPa');
  assert.equal(at(60), 1, 'a 60 Shore ring is below the table: one back-up ring');
  assert.equal(designGland({ arrangement: 'piston', duty: 'static', mating: 150, pressure: 3, hardness: 60, clearance: 0.05, squeeze: 0.2, fill: 0.75, ids, backups: 0 }).backups, 0, 'a user choice stays');
});

test('the design selects a section that has a ring of the correct size, in each standard', async () => {
  const { designFrom, fitError } = await import('../src/lib/oring.ts'), { ringsFor, ISO_A_SECTIONS, JIS_SECTIONS } = await import('../src/lib/oringdb.ts');
  for (const [std, secs] of [['ISO 3601-1 A', ISO_A_SECTIONS], ['JIS B 2401', JIS_SECTIONS]] as const) for (const bore of [40, 80, 100, 150, 250, 290, 370]) {
    const want = bore < 50 ? 2.62 : bore < 120 ? 3.53 : bore < 300 ? 5.33 : 6.99;
    const list = [...secs].sort((a, b) => Math.abs(a - want) - Math.abs(b - want)).map((cs) => ({ cs, ids: ringsFor(cs, std).filter((r) => !r.dash.startsWith('V')).map((r) => r.id) }));
    const { d, error } = designFrom({ arrangement: 'piston', duty: 'static', mating: bore, pressure: 10, hardness: 70, clearance: 0.1, squeeze: 0.2, fill: 0.75 }, list);
    assert.equal(error, 0, `${std} ${bore}: ${d.id} x ${d.cs}`); assert.ok(d.stretch > 0.009 && d.stretch < 0.051);
  }
  assert.ok(fitError('piston', { id: 49.7, cs: 3.5, groove: 95.97 }, 100) > 0.8, 'the old choice for a 100 mm bore in JIS');
});

test('the cold end of a seal: no seal passes unproved at or under a temperature at which one of its kind leaked', () => {
  const F = JSON.parse(readFileSync(new URL('../src/data/orings.json', import.meta.url), 'utf8')).compounds as { code: string; tMin: number; tMax: number; leak?: LeakTest }[], R = JSON.parse(readFileSync(new URL('../src/data/oringref.json', import.meta.url), 'utf8')).compounds as { code: string; name: string; tMin?: number; tr10?: number; leak?: LeakTest }[];
  const f = (code: string) => F.find((c) => c.code === code)!, r = (code: string) => R.find((c) => c.code === code)!;
  for (const c of F) { if (!c.leak) continue; assert.notEqual(coldCheck(c.leak.first, c).s, 'ok', c.code); assert.ok(c.leak.last < c.leak.first, c.code); }
  // Sandia SAND94-2207, Table 3: warmest and coldest leak, number of tests
  assert.deepEqual([f('FKM').leak, f('FKM GLT').leak, f('VMQ').leak, r('V0747-75').leak, r('K4079').leak], [{ first: -12, last: -29, tests: 6, compounds: 1 }, { first: -7, last: -41, tests: 32, compounds: 3 }, { first: -18, last: -69, tests: 51, compounds: 4 }, { first: -12, last: -29, tests: 6 }, { first: -7, last: -12, tests: 5 }]);
  // GLT: no better limit than plain FKM, and 8 °C above the warmest leak of the GLT compound
  assert.equal(f('FKM GLT').tMin, f('FKM').tMin); assert.ok(f('FKM GLT').tMin >= -28 + 8);
  // a named GLT compound, rated to −40 °C by its maker: refused at −30 °C, its TR-10, and to be proved at −25 °C
  const glt = { ...r('V1005'), tMin: r('V1005').tMin!, leak: f('FKM GLT').leak };
  assert.deepEqual([glt.tMin, glt.tr10, coldCheck(-30, glt).s, coldCheck(-25, glt).s, coldCheck(20, glt).s], [-40, -30, 'bad', 'warn', 'ok']);
  assert.match(coldCheck(-25, glt).why, /32 helium leak tests, 3 compounds of this kind began to leak between −7 °C and −41 °C .* Prove the seal by a test/);
  assert.deepEqual([coldCheck(-15, { tMin: -26, tr10: -24 }).s, coldCheck(-13, { tMin: -26, tr10: -24 }).s, coldCheck(-35, { tMin: -34 }).s], ['warn', 'ok', 'bad']);
});
