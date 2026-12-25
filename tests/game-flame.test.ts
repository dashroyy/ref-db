// The flame as it is drawn (src/game/plume.ts), as far as that can be said without a graphics card: what a puddle sees of it, and what a picture of it costs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { makePlume } from '../src/game/plume.ts';

const seenFrom = (x: number, y: number, z: number) => { const p = makePlume(0.06), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1.6, 0.1, 200); p.mesh.position.set(1, 1.25, 0); scene.add(p.mesh); p.quality(60); cam.position.set(x, y, z); cam.lookAt(1, 1.25, 0); scene.updateMatrixWorld(); cam.updateMatrixWorld();
  p.mesh.onBeforeRender({} as THREE.WebGLRenderer, scene, cam, p.mesh.geometry, p.mesh.material as THREE.Material, null!); const m = p.mesh.material as THREE.ShaderMaterial; return { side: m.side, depth: m.depthTest, steps: p.u.uSteps.value, wet: p.u.uWet.value }; };

test('a puddle shows the flame: from under the ground its far side is drawn, for the near one is cut away', () => {
  assert.deepEqual(seenFrom(3, 1.5, 6), { side: THREE.FrontSide, depth: true, steps: 60, wet: 1 }, 'from the side');
  const low = seenFrom(3, -1.5, 6); assert.equal(low.side, THREE.BackSide); assert.equal(low.depth, true, 'what stands before the flame still hides it'); assert.equal(low.steps, 30, 'with half the steps'); assert.ok(low.wet > 1);
  assert.deepEqual(seenFrom(3, 1.3, 0.5), { side: THREE.BackSide, depth: false, steps: 60, wet: 1 }, 'from inside its box');
});
test('a step through the flame as the eye sees it reads the noise three times and the solved flow twice', () => {
  const src = readFileSync(new URL('../src/game/plume.ts', import.meta.url), 'utf8'), eye = src.slice(src.indexOf('if (uView < 0.5) { n1 ='), src.indexOf('else { n1 =')), field = src.slice(src.indexOf('vec4 field('), src.indexOf('return f;'));
  assert.equal(eye.match(/texture\(uN/g)?.length, 3); assert.equal(field.match(/texture2D\(t[AB]/g)?.length, 2);
});
test('no shader text is left with a gap that was never filled in', () => { // a '${' in a plain string goes to the graphics card as it is, and the ground turns black
  for (const f of ['ground', 'place', 'sky', 'veil', 'plume', 'smoke', 'wood', 'rain', 'air']) { const src = readFileSync(new URL(`../src/game/${f}.ts`, import.meta.url), 'utf8'); for (const line of src.split('\n')) { const plain = line.replace(/\/\/ .*$/, '').match(/'#include <[a-z_]+>\\n[^'`]*'/g) ?? []; for (const t of plain) assert.ok(!t.includes('${'), `${f}.ts: ${t.slice(0, 80)}`); } }
});
