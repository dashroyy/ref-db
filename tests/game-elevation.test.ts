// The Side view and the faces of the cube are elevations: a lens so long that lines are as good as parallel, and the motor as large as with the usual one.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LENS, LONG_LENS, makeCamera } from '../src/game/camera.ts';
import { fitView, type V3 } from '../src/lib/game/view.ts';

const none = { l: 0, r: 0, t: 0, b: 0 }, ring = (x: number, r: number): V3[] => Array.from({ length: 12 }, (_, i) => [x, r * Math.cos((i * Math.PI) / 6), r * Math.sin((i * Math.PI) / 6)]);
/** The height in the picture, px, of a line of 1 m that stands at z. */
const tall = (fov: number, far: number, z: number, H = 900) => H / (2 * Math.tan((fov * Math.PI) / 360) * (far - z));

test('the near and the far side of a motor are drawn at the same scale in an elevation', () => {
  const pts = [...ring(-0.6, 0.1), ...ring(0.6, 0.1)];
  const off = (fov: number) => { const v = fitView(pts, [0, 0.0001, 1], fov, 1600, 900, none); return tall(fov, v.pos[2], 0.1) / tall(fov, v.pos[2], 0) - 1; }; // the near side against the axis
  assert.ok(off(LONG_LENS) < 0.011, `${off(LONG_LENS)}`); assert.ok(off(LENS) > 0.04, 'the usual lens draws the near side larger');
});

test('the camera changes its lens on the way, keeps the size of the motor and stays within its limits', () => {
  const cam = new THREE.PerspectiveCamera(LENS, 1, 0.03, 400), on: Record<string, () => void> = {}, ctl = { target: new THREE.Vector3(), minDistance: 0, maxDistance: 0, enableDamping: true, update() { const v = cam.position.clone().sub(this.target), r = v.length(); if (r) cam.position.copy(this.target).add(v.multiplyScalar(Math.min(this.maxDistance, Math.max(this.minDistance, r)) / r)); }, addEventListener: (k: string, f: () => void) => { on[k] = f; } };
  const eye = makeCamera(cam, ctl as never, { wake() {}, taken() {}, back() {}, jump: false }), size = () => 1 / (cam.position.distanceTo(ctl.target) * Math.tan((cam.fov * Math.PI) / 360)); eye.size(1600, 900); eye.limits(0.25, 9); cam.position.set(0, 0, 1);
  eye.go([[0, 0.5, 2], [0, 0, 0]], 0); const a = size(), far = 2.05 * Math.tan((LENS * Math.PI) / 360) / Math.tan((LONG_LENS * Math.PI) / 360); assert.ok(Math.abs(cam.fov - LENS) < 1e-9);
  eye.go([[0, 0.001, far], [0, 0, 0], [0, 0], LONG_LENS], 0.5); for (let i = 0; i < 40; i++) { eye.step(0.02); assert.ok(Math.abs(size() / a - 1) < 0.02, `step ${i}: ${size() / a}`); } // 2.06 and 2.05 m away, seen through the usual lens
  assert.ok(Math.abs(cam.fov - LONG_LENS) < 1e-9); assert.ok(Math.abs(cam.position.z - far) < 1e-6, 'nine times as far away, past the limit of the usual lens'); assert.ok(cam.near < 0.1 * far && cam.near > 0.3);
  assert.ok(Math.abs(eye.place()[3]! - LONG_LENS) < 1e-9 && eye.off(eye.place()) < 1e-6); eye.go([[0, 0.5, 2], [0, 0, 0]], 0); assert.ok(Math.abs(cam.fov - LENS) < 1e-9 && cam.near < 0.031);
});
