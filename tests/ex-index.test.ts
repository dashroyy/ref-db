import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INDEX as K, index, ixLine, ixMass, ixSize, ixStiff, ixV, ixX, ixY } from '../src/lib/ex/index.ts';
import { index as siteIndex, type Material } from '../src/lib/selection.ts';

const db = JSON.parse(readFileSync(new URL('../src/data/materials.json', import.meta.url), 'utf8')).materials as Material[];
const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));

test('index: the properties are those of the material chart, and the masses follow from its indices', () => {
  for (const m of K.mats) {
    const d = db.find((x) => x.name === m.db)!;
    assert.ok(d, m.db);
    assert.equal(d.E, m.E, m.db);
    assert.equal(d.density, m.rho, m.db);
  }
  // the mass ratio is the inverse ratio of the performance index of the site
  const key = ['tieStiff', 'beamStiff', 'panelStiff', 'tieStiff'];
  const val = (c: number, i: number) => siteIndex(key[c]).value(db.find((x) => x.name === K.mats[i].db)!)!;
  K.q.forEach((q, c) => K.mats.forEach((_, i) => assert.ok(Math.abs(ixMass(i, q) - val(c, 0) / val(c, i)) < 1e-9)));
  assert.deepEqual([0, 1, 2].map((c) => ixMass(3, K.q[c]).toFixed(2)), ['1.03', '0.48', '0.37']);
});

test('index: the parts have equal stiffness, from E·A and E·I of real sections', () => {
  const E = (i: number) => K.mats[i].E;
  for (const i of [1, 2, 3, 4]) {
    const a = 20 * 20 * ixSize(i, 1); // tie: E·A
    assert.ok(Math.abs((E(i) * a) / (E(0) * 400) - 1) < 1e-9);
    const s = 20 * Math.sqrt(ixSize(i, 1 / 2)); // square beam: E·s⁴/12
    assert.ok(Math.abs((E(i) * s ** 4) / (E(0) * 20 ** 4) - 1) < 1e-9);
    const t = 10 * ixSize(i, 1 / 3); // panel: E·b·t³/12
    assert.ok(Math.abs((E(i) * t ** 3) / (E(0) * 1000) - 1) < 1e-9);
    assert.ok(Math.abs(ixStiff(i, ixSize(i, 1), 1) - 1) < 1e-9); // fixed depth: E·b·h³/12 with b free
  }
  // the four metals lie almost on the slope-1 line, and the light ones above the others
  for (const i of [1, 2, 3]) assert.ok(Math.abs(ixMass(i, 1) - 1) < 0.03);
});

test('index: the guideline goes through steel with the slope of its index', () => {
  for (const s of [1, 2, 3]) {
    const [[x1, y1], [x2, y2]] = ixLine(s);
    assert.ok(Math.abs((y1 - y2) / (x2 - x1) - s) < 0.01);
    const yAt = y1 + ((y2 - y1) * (ixX(7.85) - x1)) / (x2 - x1);
    assert.ok(Math.abs(yAt - ixY(205)) < 0.1);
  }
});

test('index: the drawing and the readout agree at the end of each step', () => {
  [1, 2, 3, 4].forEach((n, c) => {
    const s = index(st(n)), q = K.q[c];
    assert.ok(s.rd.text.toString().includes(`${ixSize(3, q).toFixed(1)} ×`) && s.rd.text.toString().includes(ixMass(3, q).toFixed(2)), String(s.rd.text));
    const cy = c < 3 ? s.dd.cy : s.ed.cy;
    assert.ok(Math.abs(Number(cy) - ixV(ixMass(3, q))) < 0.02);
    if (c < 3) assert.equal(s.dd.cx, K.mass.col[c]);
    // equal sag of the two parts: the loading rollers are at the same height above their parts
    const y = (a: string) => Number(/translate\([-\d.]+ ([-\d.]+)\)/.exec(a)![1]);
    if (c > 0 && c < 3) assert.match(String(s.head.text), /same sag/);
    if (c === 2) assert.ok(Math.abs(y(String(s.am.transform)) - y(String(s.as.transform)) - (K.part.yM - K.part.yS)) < 0.02);
  });
});

test('index: finite, opacities 0 to 1, continuous, and short readouts', () => {
  let prev: ReturnType<typeof index> | null = null;
  for (let j = 0; j <= 1600; j++) {
    const s = index(st(j / 400));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(Number(x) >= 0 && Number(x) <= 1);
      if (!prev || a === 'text') continue;
      // no jump: every number of an attribute moves little in one of 1600 small steps (an invisible one may do anything)
      if (v.opacity === 0 || k === 'zone' || (k === 'line' && a[1] === '1')) continue;
      const n = (z: unknown) => (String(z).match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      const p = n(prev[k][a]), q = n(x);
      if (p.length === q.length) p.forEach((z, i) => assert.ok(Math.abs(z - q[i]) < (a === 'opacity' ? 0.12 : 4), `${k}.${a} at ${j}: ${z} ${q[i]}`));
    }
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 105);
    prev = s;
  }
});
