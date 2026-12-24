// What stands on a motor (src/game/livery.ts) with the materials of its scene: the bench and the range share no lit material, so that each takes its own shadows and heat, and a plate and a band behave in the views of the sensors.
// The letters need a page. Here is one that measures them and paints nothing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { FULL, HALF, buildMotor, type Motor } from '../src/game/geometry.ts';
import { setMaker } from '../src/game/livery.ts';
import { makeMaterials, ownMaterials } from '../src/game/materials.ts';
import { applyView, makeField, radiating } from '../src/game/views.ts';
import { SANDBOX } from '../src/lib/game/contract.ts';
import type { Mark } from '../src/lib/game/mark.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';

const pen = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? (t: string) => ({ width: 55 * t.length }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => undefined), set: () => true });
Object.assign(globalThis, { document: { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) }, matchMedia: () => ({ matches: false }), Path2D: class {} });
const shared = makeMaterials(), scene = () => { const field = makeField(), M = ownMaterials(shared); radiating(M, field); return { field, M }; }, mark = (o: Partial<Mark>): Mark => ({ text: 'SP', shape: 'shield', hue: 205, ...o }), D: MotorDesign = { ...SANDBOX, bolts: { n: 24, size: 8, cls: '10.9' }, joint: 'flange' };
const lit = (m: Motor) => { const all = new Set<THREE.MeshStandardMaterial>(); m.group.traverse((o) => { const q = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (q?.isMeshStandardMaterial) all.add(q); }); return all; }, coats = (m: Motor) => m.parts.case.children.filter((o) => o.userData.coat) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[];

test('the bench and the range share the pictures of a company, and no lit material', () => {
  setMaker({ name: 'Skerrow Propulsion', mark: mark({ wear: 'band', two: 44 }) }); const a = scene(), b = scene(), m = buildMotor(D, a.M, FULL), n = buildMotor(D, b.M, FULL), one = lit(m), two = lit(n);
  assert.ok(one.size > 8); for (const q of one) assert.ok(!two.has(q), `the two scenes share a material of the colour ${q.color.getHexString()}`);
  const [p, q] = [coats(m), coats(n)]; assert.equal(p.length, 5, 'letters on both sides, the band and its two lines'); p.forEach((c, i) => { assert.equal(c.material.map, q[i].material.map); assert.notEqual(c.material, q[i].material); assert.equal(a.field.stuff.get(c.material), 'coat'); assert.equal(b.field.stuff.get(c.material), undefined); });
  m.letter('Test 4', undefined); assert.ok(coats(m).every((c) => a.field.stuff.get(c.material) === 'coat')); m.letter(undefined, undefined); assert.deepEqual(coats(m).map((c) => c.material), p.map((c) => c.material), 'the same letters again take the same materials'); m.dispose(); n.dispose();
});

test('a picture is thrown away with its materials when it is old and nobody uses it any more, and not before', () => {
  setMaker({ name: 'Skerrow Propulsion', mark: mark({ wear: 'plate' }) }); const a = scene(), b = scene(), m = buildMotor({ ...D, name: 'First' }, a.M, FULL), n = buildMotor({ ...D, name: 'First' }, b.M, FULL), gone: string[] = [], [p, q] = [coats(m)[0].material, coats(n)[0].material];
  p.map!.addEventListener('dispose', () => gone.push('picture')); for (const [k, c] of [['bench', p], ['range', q]] as const) c.addEventListener('dispose', () => gone.push(k)); assert.equal(p.map, q.map);
  const o = buildMotor(D, scene().M, FULL); for (let i = 0; i < 14; i++) o.letter(`Other ${i}`, undefined); assert.deepEqual(gone, [], 'two motors still show it'); m.dispose(); m.letter('', undefined); assert.deepEqual(gone, [], 'one still shows it'); n.letter('', undefined); assert.deepEqual(gone.sort(), ['bench', 'picture', 'range']); n.dispose(); o.dispose();
});

test('a plate and a band show in what the infrared camera reads, and in no other view of the sensors', () => {
  const seen = (m: Motor) => coats(m).map((c) => c.layers.isEnabled(0)), warm = { ground: 20, lamp: 20 };
  for (const [wear, paint] of [['plate', undefined], ['band', undefined], ['paint', 'white']] as const) {
    setMaker({ name: 'Skerrow Propulsion', mark: mark({ wear }) }); const { field, M } = scene(), m = buildMotor({ ...D, paint }, M, HALF), own = coats(m).map((c) => c.material); assert.ok(own.length, wear); const look = (v: Parameters<typeof applyView>[1], read = 0) => { applyView(m.group, v, field, { ...warm, read }); return seen(m); };
    assert.ok(look('ir').every((v) => !v), 'its own temperature is that of the case'); assert.ok(look('ir', 0.95).every((v) => v === (wear !== 'paint')), `${wear} as the camera reads it`); assert.ok(look('ir').every((v) => !v)); assert.ok(look('lamp').every((v) => !v), 'the lamp looks at the case'); assert.ok(look('uv').every((v) => !v));
    assert.ok(look('normal').every((v) => v)); assert.deepEqual(coats(m).map((c) => c.material), own); m.dispose();
  }
});
