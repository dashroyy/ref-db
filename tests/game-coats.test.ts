// What stands on a motor (src/game/livery.ts) with the materials of its scene: the bench and the range share no lit material, so that each takes its own shadows and heat, and a plate and a band behave in the views of the sensors.
// The letters need a page. Here is one that measures them and paints nothing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { WARM, makeCrew } from '../src/game/crew.ts';
import { FULL, HALF, buildMotor, type Motor } from '../src/game/geometry.ts';
import { setMaker } from '../src/game/livery.ts';
import { makeMaterials, ownMaterials } from '../src/game/materials.ts';
import { makePeople } from '../src/game/people.ts';
import { makeThings } from '../src/game/things.ts';
import { VIEW_ID, applyView, coolSpan, makeField, onScale, radiating, type View } from '../src/game/views.ts';
import { SANDBOX } from '../src/lib/game/contract.ts';
import { reads } from '../src/lib/game/radiate.ts';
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

test('the people and what they hold are in every view of the sensors but that of the UV lamp, by their temperature, and what lies on the ground under them is in none', () => {
  const scene = new THREE.Scene(), people = makePeople(scene, new THREE.MeshStandardMaterial(), [], () => {}), field = makeField(), at = { ground: 13, sky: -5, lamp: 70 }, there = () => { const all: string[] = []; scene.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.layers.isEnabled(0)) all.push(o.name); }); return all; }, of = (n: string) => scene.getObjectByName(n) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, before = ['crew', 'held'].map((n) => of(n).material), all = there().length;
  for (const v of ['ir', 'uv', 'lamp', 'ir', 'normal', 'uv', 'normal'] as View[]) { applyView(scene, v, field, { ...at, read: v === 'ir' ? 0.9 : 0 }); assert.ok(there().includes('crew') && there().includes('held'), `they are gone in ${v}`); ['crew', 'held'].forEach((n, i) => { const m = of(n).material; assert.equal(m, before[i], 'the same material'); assert.equal(m.uniforms.uView.value, VIEW_ID[v]); assert.equal(m.uniforms.uRead.value, v === 'ir' ? 0.9 : 0); assert.deepEqual(m.uniforms.uRound.value.toArray(), [13, -5]); assert.equal(m.uniforms.uFire.value, field.u.uFire.value); assert.match(m.fragmentShader, /sensed\(/); });
    assert.equal(there().length, v === 'normal' ? all : all - 2, `${v}: the shadow and the patch on the ground`); } assert.match(of('crew').material.fragmentShader, /uView > 2\.5\) discard/);
  people.world({ sun: new THREE.Vector3(0, 1, 0), color: new THREE.Color(), power: 0, sky: [0, 0, 0], low: [0, 0, 0], night: 1, rain: true, hour: 0, wind: 8, fog: new THREE.Color(), dens: 0 }); assert.equal(people.crew.sense.uChill.value, 1, 'wind and rain cool them');
});

test('a person is warm against the night, reads nearly right in the infrared camera, and is never as bright as a hot case', () => {
  for (const T of [WARM.coat, WARM.skin]) assert.ok(Math.abs(reads(T, 0.96, 0.95) - T) < 1, `${T} °C reads ${reads(T, 0.96, 0.95).toFixed(1)}`); assert.ok(WARM.coat >= 27 && WARM.coat <= 30 && WARM.skin >= 33 && WARM.skin <= 35);
  for (const [scale, log] of [[coolSpan(20), false], [coolSpan(-40), false], [coolSpan(63), false], [[10, 150], false], [[-20, 3000], true]] as const) { const x = (T: number) => onScale(T, scale, log); assert.ok(x(WARM.skin) > x(WARM.coat) && x(WARM.coat) > x(13) + 0.03, `${scale}: warmer than the air`); if (scale[1] < 100) assert.ok(x(WARM.coat) - x(13) > 0.12 && x(WARM.skin) < 0.9, `${scale}: a clear figure`); else assert.ok(x(WARM.skin) < x(117) - 0.1, `${scale}: darker than the case after a burn`); }
});

test('a flame and a cat are warm in the infrared camera, and a tool has the temperature of the air', () => {
  const crew = makeCrew(2), held = makeThings(crew.u, 4), lit = { key: new THREE.Color(), way: new THREE.Vector3(0, 1, 0), patch: 0 }, one = { at: [0, 0, 0], to: [0, 1, 0], h: 0, size: [1, 1, 1], tint: 0, seen: 1 } as const, warm = () => { const b = held.mesh.geometry.attributes.b4 as THREE.InterleavedBufferAttribute; return Array.from({ length: held.count }, (_, i) => b.getW(i)); };
  held.begin(); held.add({ kind: 'broom', ...one } as never, 1, lit); held.add({ kind: 'cat', ...one } as never, 1, lit); held.add({ kind: 'flame', ...one, warm: 1100 } as never, 1, lit); held.done(); const [tool, cat, flame] = warm(); assert.equal(tool, 0); assert.ok(13 + cat > WARM.skin && 13 + cat < 39); assert.ok(flame > 500);
});
