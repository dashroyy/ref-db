// The camera: it glides between views on an arc round the motor, keeps the motor in the part of the picture that no card
// covers, stops when the player takes over, and obeys the keyboard.
import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/** Where the camera stands, what it looks at, and how far (px) the middle of the view is moved off the middle of the picture. */
export type Place = readonly [pos: readonly number[], target: readonly number[], shift?: readonly number[]];

export function makeCamera(cam: THREE.PerspectiveCamera, ctl: OrbitControls, on: { wake(): void; taken(): void; back(): void; jump: boolean }) {
  const from = new THREE.Spherical(), to = new THREE.Spherical(), s = new THREE.Spherical(), v = new THREE.Vector3(), t0 = new THREE.Vector3(), t1 = new THREE.Vector3(), shift = [0, 0], s0 = [0, 0], s1 = [0, 0], held = new THREE.Vector3(), aim = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3();
  let at = 1, long = 0.5, W = 1, H = 1, down = false;
  const lens = () => { if (shift[0] || shift[1]) cam.setViewOffset(W, H, -shift[0], -shift[1], W, H); else cam.clearViewOffset(); };
  /** The controls keep turning a little after a drag. This ends it. */
  const still = () => { ctl.enableDamping = false; ctl.update(); ctl.enableDamping = true; };
  const put = () => { v.setFromSpherical(s); cam.position.copy(ctl.target).add(v); ctl.update(); on.wake(); };
  const stop = () => { at = 1; };
  ctl.addEventListener('start', () => { stop(); down = true; held.copy(cam.position); aim.copy(ctl.target); });
  // a click that picks a part is no wish for another view
  ctl.addEventListener('end', () => { down = false; if (held.distanceTo(cam.position) + aim.distanceTo(ctl.target) > 1e-3 * held.distanceTo(aim)) on.taken(); else on.back(); });
  ctl.addEventListener('change', on.wake);
  return {
    /** The size of the picture, px. */
    size(w: number, h: number) { W = w; H = h; cam.aspect = w / h; lens(); cam.updateProjectionMatrix(); },
    /** Go to a place in `time` seconds, or at once. */
    go(p: Place, time = 0.5) {
      still(); t0.copy(ctl.target); t1.set(...(p[1] as [number, number, number])); from.setFromVector3(v.copy(cam.position).sub(t0)); to.setFromVector3(v.set(...(p[0] as [number, number, number])).sub(t1)); s0[0] = shift[0]; s0[1] = shift[1]; s1[0] = p[2]?.[0] ?? 0; s1[1] = p[2]?.[1] ?? 0;
      while (to.theta - from.theta > Math.PI) to.theta -= 2 * Math.PI; while (to.theta - from.theta < -Math.PI) to.theta += 2 * Math.PI; // the short way round
      at = 0; long = on.jump ? 0 : time; if (!long) this.step(0); on.wake();
    },
    /** How far the place it is going to, or stands at, is from another one: 0 is the same. */
    off(p: Place) { v.set(...(p[0] as [number, number, number])); const a = at < 1 ? t1 : ctl.target, b = at < 1 ? a1.setFromSpherical(to).add(t1) : cam.position, r = v.distanceTo(a2.set(...(p[1] as [number, number, number]))) || 1, q = at < 1 ? s1 : shift; return b.distanceTo(v) / r + a.distanceTo(a2) / r + Math.hypot(q[0] - (p[2]?.[0] ?? 0), q[1] - (p[2]?.[1] ?? 0)) / H; },
    step(dt: number) {
      if (at >= 1 || down) return; at = long ? Math.min(1, at + dt / long) : 1; const k = at < 0.5 ? 4 * at ** 3 : 1 - (2 - 2 * at) ** 3 / 2, mix = (a: number, b: number) => a + (b - a) * k;
      ctl.target.lerpVectors(t0, t1, k); s.set(Math.exp(mix(Math.log(from.radius), Math.log(to.radius))), mix(from.phi, to.phi), mix(from.theta, to.theta)); shift[0] = mix(s0[0], s1[0]); shift[1] = mix(s0[1], s1[1]); lens(); put();
    },
    /** Where the camera stands now. */
    place: (): Place => [cam.position.toArray(), ctl.target.toArray(), [...shift]],
    stop, get moving() { return at < 1; }, get held() { return down; },
    /** Arrow keys turn, + and − zoom. Returns false for a key that it does not know. */
    key(k: string, far = 1): boolean {
      const turn = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], zoom = k === '+' || k === '=' ? 1 / 1.12 : k === '-' || k === '_' || k === '−' ? 1.12 : 0; if (!turn && !zoom) return false;
      stop(); still(); s.setFromVector3(v.copy(cam.position).sub(ctl.target)); if (turn) { s.theta += turn[0] * 0.09 * far; s.phi = Math.min(Math.PI - 0.05, Math.max(0.05, s.phi + turn[1] * 0.07 * far)); } else s.radius = Math.min(ctl.maxDistance, Math.max(ctl.minDistance, s.radius * zoom ** far)); put(); on.taken(); return true;
    },
  };
}
export type Camera = ReturnType<typeof makeCamera>;
