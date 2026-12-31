import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INDICES, index, prop, rank, guideline, type Material } from '../src/lib/selection.ts';
import data from '../src/data/materials.json' with { type: 'json' };

const mats = data.materials as Material[];
const get = (n: string) => mats.find((m) => m.name.startsWith(n))!;
const close = (a: number, b: number, rel = 1e-3) => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} ≉ ${b}`);

test('each index ranks materials in the same order as y / x^slope on its own chart', () => {
  // So "above the guideline" on the chart means "better index" — the chart and the table agree.
  for (const idx of INDICES) {
    const pts = mats
      .map((m) => ({ x: prop(idx.x).get(m), y: prop(idx.y).get(m), v: idx.value(m) }))
      .filter((p): p is { x: number; y: number; v: number } => !!p.x && !!p.y && p.v !== undefined && p.x > 0 && p.y > 0);
    const byIndex = [...pts].sort((a, b) => b.v - a.v).map((p) => p.y / p.x ** idx.slope);
    for (let k = 1; k < byIndex.length; k++) assert.ok(byIndex[k] <= byIndex[k - 1] * (1 + 1e-9), `${idx.key} out of order`);
  }
  close(guideline(20, 10, 5, 2), 20, 1e-12);
});

test('index values for the case-material worked example', () => {
  close(index('tie').value(get('D6AC (AMS'))!, 1310 / 7.85, 1e-9);
  close(index('ybb').value(get('Maraging 18Ni-250'))!, 100 / 1690, 1e-9);
  close(index('lbb').value(get('Ti-6Al-4V (Gr 5)'))!, 75 ** 2 / 880, 1e-9);
});

test('ranking for a weldable metallic case above 150 °C', () => {
  const r = rank(mats, index('tie'), { families: ['steel', 'ti', 'al', 'ss', 'ni'], minServiceTemp: 150, weldableOnly: true, hideDefaultToughness: false });
  assert.deepEqual(r.slice(0, 2).map((x) => x.m.name), ['Maraging 18Ni-350', 'Ti-6Al-4V (STA)']);
  assert.ok(r.some((x) => x.m.name.startsWith('D6AC (AMS')));
});

test('worked example on the selection page: mass index then crack at yield', () => {
  const r = rank(mats, index('tie'), { families: ['steel', 'ss', 'ti', 'al', 'ni'], minServiceTemp: 150, weldableOnly: true, hideDefaultToughness: true });
  // the table of the page: the first ten that have a toughness value
  assert.deepEqual(r.filter((x) => x.m.kic).slice(0, 10).map((x) => x.m.name), [
    'Ti-6Al-4V (STA)', 'Beta-C Ti-3Al-8V-6Cr-4Mo-4Zr (STA)', 'Maraging 18Ni-300', 'AerMet 100', 'Ferrium M54 (AMS 6516)', 'Maraging 18Ni-250', 'Custom 465',
    'IMI 834 (near-alpha)', 'Ti-6Al-7Nb (annealed)', 'Ti-6Al-4V (Gr 5)',
  ]);
  const row = (n: string) => { const m = get(n); return [m.yield / m.density, m.kic! / m.yield]; };
  close(row('Ti-6Al-4V ELI')[0], 178, 0.5); assert.equal(row('Ti-6Al-4V ELI')[1].toFixed(3), '0.127'); close(row('D6AC (AMS')[0], 167, 0.5);
  const crack = (n: string) => { const m = get(n); return (1 / Math.PI) * (m.kic! / (1.12 * m.yield)) ** 2 * 1000; };
  close(crack('Maraging 18Ni-300'), 0.47, 0.02);
  close(crack('Ti-6Al-4V ELI'), 4.07, 0.01);
  close(crack('D6AC (AMS'), 0.72, 0.01);
});

import { retention, withConditions, ROOM } from '../src/lib/selection.ts';
test('service conditions: strength retention with temperature and an estimated fatigue strength', () => {
  const of = (family: string, name = '') => ({ name, family });
  assert.equal(retention(of('steel'), 20), 1); assert.equal(retention(of('al', 'Al 7075-T6'), 149), 0.74); close(retention(of('al'), 163), 0.68); close(retention(of('al', 'Al 6061-T6'), 204), 0.76); assert.equal(retention(of('al', 'Al 6061-T6'), 204, 'y'), 0.78);
  assert.equal(retention(of('cc'), 2000), 1); assert.equal(retention(of('unknown'), 500), 1); assert.equal(retention(of('mg'), 300), 0.4, 'beyond its curve a material keeps the last share');
  const d6 = get('D6AC');
  const room = withConditions([d6], ROOM)[0];
  assert.equal(room.yield, d6.yield); assert.ok(room.fatigue! > 0 && room.fatigue! < 0.5 * d6.uts);
  const hot = withConditions([d6], { ...ROOM, T: 400 })[0];
  close(hot.yield, 0.8 * d6.yield); assert.ok(hot.fatigue! < room.fatigue!);
  const mean = withConditions([d6], { ...ROOM, meanStress: 0.5 * d6.uts })[0];
  close(mean.fatigue!, 0.5 * room.fatigue!, 1e-9);
  const cfrp = withConditions(mats.filter((m) => m.family === 'comp').slice(0, 1), ROOM)[0];
  assert.equal(cfrp.fatigue, undefined, 'no fatigue estimate for composites');
  const r = rank(withConditions(mats, ROOM), index('fatigueTie'), { families: ['steel', 'ti', 'al'], minServiceTemp: -1e9, weldableOnly: false, hideDefaultToughness: false });
  assert.ok(r.length > 10 && r.every((x) => ['steel', 'ti', 'al'].includes(x.m.family)));
});

test('cost and conduction indices: valid axes, and the ranking that the use text promises', () => {
  for (const k of ['costTie', 'costStiff', 'conduct']) {
    const i = index(k);
    assert.ok(prop(i.x) && prop(i.y), `${k}: axes are properties`);
  }
  assert.equal(prop('costVol').get(get('Brass CZ121')), 8.5 * 8, 'cost per volume is density times price');
  const all = { families: ['steel', 'ti', 'al', 'cu'], minServiceTemp: -273, weldableOnly: false, hideDefaultToughness: false };
  const cost = rank(mats, index('costTie'), all).map((r) => r.m.name);
  assert.ok(cost.indexOf(get('S355').name) < cost.indexOf(get('Ti-6Al-4V').name), 'cheap steel beats titanium on strength per pound');
  const k = rank(mats, index('conduct'), all);
  assert.equal(k[0].m.family, 'cu', 'copper alloys lead on conduction');
});
