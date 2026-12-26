// Somebody at work notices the player: when the camera has rested for a while on one of them who is near, they may look up, wave or give two thumbs up, and go on. Once in a deal at most, so never twice the same.
import * as THREE from 'three';
import type { Dice } from '../lib/game/deal.ts';
import type { Troupe } from '../lib/game/stage.ts';

const REST = 3, NEAR = 7.5, MIDDLE = 0.2, OFTEN = 0.35; // s that the camera rests; m from it; rad from the middle of the picture; how often they look up then
export function makeNotice() {
  let rest = 0, done = false, tried = false, cam: THREE.Camera | null = null; const at = new THREE.Vector3(9e9, 0, 0), turn = new THREE.Quaternion(), dir = new THREE.Vector3(), v = new THREE.Vector3();
  return { set eye(c: THREE.Camera) { cam = c; }, /** Others are there now. */ again() { done = tried = false; rest = 0; },
    /** `t`: the time of the plan, `real`: s since the last step. */
    step(real: number, q: Troupe | null, t: number, dice: Dice) {
      if (!cam || done || real <= 0) return; if (at.distanceTo(cam.position) > 0.1 * real + 1e-4 || 1 - Math.abs(turn.dot(cam.quaternion)) > 2e-4 * real + 1e-7) { rest = 0; tried = false; } else rest += Math.min(real, 0.2); at.copy(cam.position); turn.copy(cam.quaternion);
      if (rest < REST || tried || !q) return; tried = true; if (dice() > OFTEN) return; cam.getWorldDirection(dir); let best = -1, least = MIDDLE, h = 0;
      for (let i = 0; i < q.n; i++) { const { seen, m } = q.now(i, t); v.set(m.x, 1.3, m.z).sub(at); const L = v.length(), a = Math.acos(Math.min(1, v.dot(dir) / L)); if (seen && L < NEAR && a < least) { best = i; least = a; h = Math.atan2(-v.x, -v.z); } } if (best >= 0) done = q.greet(best, t, h, dice() < 0.6 ? 'wave' : 'thumbs');
    } };
}
