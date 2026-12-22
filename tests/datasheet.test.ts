import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alloyKeys, sameAlloy, matchRows, galvanicFor, derived } from '../src/lib/datasheet.ts';
import { material, DEFAULTS, MATERIALS, has } from '../src/lib/materials.ts';
import detail from '../src/data/matdetail.json' with { type: 'json' };
import xref from '../src/data/xref.json' with { type: 'json' };
import specs from '../src/data/specs.json' with { type: 'json' };

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('alloy keys from library names', () => {
  assert.deepEqual(alloyKeys('Al 7075-T6'), ['7075t6', '7075']);
  assert.deepEqual(alloyKeys('Ti-6Al-4V (Gr 5)'), ['ti6al4v', '6al']);
  assert.deepEqual(alloyKeys('D6AC (AMS 6431)'), ['d6ac']);
  assert.deepEqual(alloyKeys('Carbon phenolic'), []);
});

test('library materials find their designations and spec-builder entries', () => {
  const find = (name: string) => (xref.rows as { name: string; family: string }[]).filter((r) => sameAlloy(material(name)!, r)).map((r) => r.name);
  assert.ok(find('Al 7075-T6').includes('Aluminium 7075'));
  assert.ok(find('Ti-6Al-4V (Gr 5)').includes('Ti-6Al-4V (Grade 5)'));
  assert.ok(find('D6AC (AMS 6431)').includes('D6AC'));
  assert.ok(find('Inconel 718').includes('Inconel 718'));
  assert.ok(!find('Al 7075-T6').some((n) => /6061|2024/.test(n)), 'no other aluminium alloys');
  assert.ok(!find('Ti-6Al-4V (Gr 5)').some((n) => /6Al-2Sn/.test(n)), 'not Ti-6242');
  const sp = (specs.specs as { name: string; family: string }[]).filter((s) => sameAlloy(material('Inconel 718')!, s));
  assert.equal(sp.length, 1);
});

test('every designations row matches a library material, and the closest row comes first', () => {
  const rows = xref.rows as { name: string; family: string }[];
  for (const r of rows) assert.ok(MATERIALS.some((m) => sameAlloy(m, r)), `${r.name}: no library material of that name`);
  assert.equal(matchRows(material('Ti-6Al-4V ELI (Gr 23)')!, rows)[0].name, 'Ti-6Al-4V ELI (Grade 23)');
  assert.equal(matchRows(material('Ti-6Al-4V (Gr 5)')!, rows)[0].name, 'Ti-6Al-4V (Grade 5)');
  assert.equal(matchRows(material('Beryllium copper C17200')!, rows)[0].name, 'Beryllium copper C17200');
  assert.equal(matchRows(material('A286 (Fe-Ni-Cr)')!, rows)[0].family, 'ni');
});

test('galvanic index by family and alloy', () => {
  assert.equal(galvanicFor(material(DEFAULTS.caseSteel)!)!.index, 0.85);
  assert.equal(galvanicFor(material(DEFAULTS.aluminium)!)!.index, 0.9);
  assert.equal(galvanicFor({ name: 'Al 2024-T3', family: 'al' })!.index, 0.75);
  assert.equal(galvanicFor(material(DEFAULTS.titanium)!)!.index, 0.3);
  assert.equal(galvanicFor({ name: '440C stainless', family: 'ss' })!.key, 'ss12');
  assert.equal(galvanicFor({ name: 'EPDM', family: 'elast' }), null);
});

test('derived figures for D6AC', () => {
  const d = derived(material(DEFAULTS.caseSteel)!);
  close(d.specStrength!, 1450 / 7.85, 0.01);
  close(d.yieldRatio!, 1450 / 1520, 1e-9);
  close(d.thermalStress!, 205000 * 12.3e-6 * 100, 1e-6);
  close(d.critCrack!, (1 / Math.PI) * (70 / (1.12 * 870)) ** 2 * 1000, 1e-6);
  close(d.endurance!, 700, 1e-9, 'steels cap at 700 MPa above 1400 MPa UTS');
  assert.equal(derived(material(DEFAULTS.epdm)!).endurance, undefined);
});

test('the worked example of the datasheet page: D6AC with its handbook minimum yield against Ti-6Al-4V', () => {
  const d = derived(material('D6AC (AMS 6431)')!), t = derived(material(DEFAULTS.titanium)!);
  assert.equal(d.specStrength!.toFixed(0), '167'); assert.equal(t.specStrength!.toFixed(0), '199');
  assert.equal(d.critCrack!.toFixed(1), '2.0'); assert.equal(t.critCrack!.toFixed(1), '5.1');
  assert.equal(d.thermalStress!.toFixed(0), '271'); assert.equal(d.thermalStressPlate!.toFixed(0), '381');
  assert.equal(t.thermalStress!.toFixed(0), '98'); assert.equal(t.thermalStressPlate!.toFixed(0), '149');
});

test('the detail records belong to library materials, and yield is never above ultimate in the heat', () => {
  const D = detail as { detail: Record<string, { hot?: number[][]; src?: string[] }>; sources: Record<string, unknown> };
  assert.ok(Object.keys(D.detail).length > 250);
  for (const [n, x] of Object.entries(D.detail)) {
    assert.ok(material(n), `${n}: no library material`);
    for (const s of x.src ?? []) assert.ok(D.sources[s], `${n}: source ${s}`);
    for (const r of x.hot ?? []) assert.ok(!(r[1] > r[2]), `${n}: yield above ultimate at ${r[0]} °C`);
  }
  // no working notes in the text that a reader sees
  for (const m of MATERIALS) assert.doesNotMatch(m.spec, /^(Add|State|Tell|Mention)\b|\bthe reader\b/, m.name);
});

test('every brass has the properties the tools use, its ratings and a row in the designations table', () => {
  const brasses = MATERIALS.filter((m) => m.family === 'cu' && /brass/i.test(m.name));
  assert.ok(brasses.length >= 17, `${brasses.length} brasses`);
  for (const m of brasses) {
    assert.ok(has(m, ['rho', 'E', 'Fty', 'Ftu', 'alpha', 'k', 'kic']), `${m.name}: a property is missing`);
    assert.ok(m.machinability && m.corrosion && m.price, `${m.name}: a rating or the price is missing`);
    assert.ok(m.spec.length > 80, `${m.name}: the spec text must give the temper and the basis of the strengths`);
    assert.ok(xref.rows.some((r) => sameAlloy(m, r)), `${m.name}: no row in xref.json`);
    assert.equal(galvanicFor(m)?.key, 'brass', `${m.name}: galvanic row`);
  }
  // the leaded free-machining brasses dezincify: they are not rated with the DZR and aluminium brasses
  assert.equal(material('Brass CZ121 (CW614N)')!.corrosion, 3);
});

test('audit: galvanic rows for beryllium and the iron-nickel alloys, and metal-only figures', () => {
  // MIL-STD-889 anodic index: beryllium 1.85 V; AlBeMet takes its more anodic phase
  const be = galvanicFor(material('beryllium-s-200f')!)!;
  assert.equal(be.key, 'be'); assert.equal(be.index, 1.85);
  const abm = galvanicFor(material('albemet-am162-al-62be')!)!;
  assert.equal(abm.key, 'be'); assert.match(abm.name, /more anodic phase of AlBeMet/);
  assert.equal(galvanicFor(material('a286-fe-ni-cr')!)!.key, 'ss18');
  assert.equal(galvanicFor(material('ma956-ods-fecral')!)!.key, 'ss18');
  assert.equal(galvanicFor(material('invar-36-feni36')!), null, 'no published index for Invar');
  assert.equal(galvanicFor(material('kovar-feni29co17')!), null);
  // a composite ply has no yield ratio, LEFM crack or shock parameter
  const ud = derived(material('carbon-epoxy-ud-ply-fibre-direction')!);
  assert.equal(ud.yieldRatio, undefined); assert.equal(ud.critCrack, undefined); assert.equal(ud.shockR, undefined);
  // the plate formula EαΔT/(1−ν) is for an isotropic plate: not for a ply or a wound laminate
  assert.equal(ud.thermalStressPlate, undefined); assert.ok(ud.thermalStress! < 0, 'the bar value stays: carbon fibre has a slightly negative expansion');
  // thermal stress: bar EαΔT, plate EαΔT/(1−ν), ΔT = 100 K. D6AC: 205 GPa, 12.3e-6 /K, ν 0.29
  const d = derived(material(DEFAULTS.caseSteel)!);
  close(d.thermalStress!, 252.15, 0.01);
  close(d.thermalStressPlate!, (205000 * 12.3e-6 * 100) / (1 - 0.29), 1e-6);
  close(d.thermalStressPlate!, 355.1, 0.05);
});
