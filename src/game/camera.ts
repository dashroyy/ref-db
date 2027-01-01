// The camera: it glides between views on an arc round the motor, keeps the motor in the part of the picture that no card
// covers, stops when the player takes over, and obeys the keyboard.
import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { fitView, type Inset, type V3 } from '../lib/game/view.ts';

/** The lens, as its full upright angle, in degrees: the usual one, and the long one of the elevations, for which the camera stands nine times as far away. Its lines are parallel to within a hundredth of the size of the motor, as on a drawing. */
export const LENS = 34, LONG_LENS = 4;
/** Where the camera stands, what it looks at, how far (px) the middle of the view is moved off the middle of the picture, and its lens if that is not the usual one. */
export type Place = readonly [pos: readonly number[], target: readonly number[], shift?: readonly number[], lens?: number];

export function makeCamera(cam: THREE.PerspectiveCamera, ctl: OrbitControls, on: { wake(): void; taken(): void; back(): void; jump: boolean; /** Puts a camera that the player has turned back where it may stand. Returns whether it moved it. */ keep?(at: THREE.Vector3, aim: THREE.Vector3): boolean }) {
  const from = new THREE.Spherical(), to = new THREE.Spherical(), s = new THREE.Spherical(), v = new THREE.Vector3(), t0 = new THREE.Vector3(), t1 = new THREE.Vector3(), shift = [0, 0], s0 = [0, 0], s1 = [0, 0], held = new THREE.Vector3(), aim = new THREE.Vector3(), a1 = new THREE.Vector3(), a2 = new THREE.Vector3();
  const half = (deg: number) => Math.tan((deg * Math.PI) / 360), far = { min: 0.25, max: 9 }; let at = 1, long = 0.5, W = 1, H = 1, down = false, k0 = half(cam.fov), k1 = k0, k = k0; // k: half the height of the picture at a distance of 1
  /** The lens of angle 2 atan(k). A longer one stands further off, so that the motor stays as large, and what is nearest to it is moved off too, or the depth of the picture would lose its fineness. */
  const glass = () => { const f = half(LENS) / k; cam.fov = (Math.atan(k) * 360) / Math.PI; cam.near = 0.03 * f ** 1.5; ctl.minDistance = far.min * f; ctl.maxDistance = far.max * f; };
  const lens = () => { if (shift[0] || shift[1]) cam.setViewOffset(W, H, -shift[0], -shift[1], W, H); else cam.clearViewOffset(); };
  /** The controls keep turning a little after a drag. This ends it. */
  const still = () => { ctl.enableDamping = false; ctl.update(); ctl.enableDamping = true; };
  const put = () => { v.setFromSpherical(s); cam.position.copy(ctl.target).add(v); ctl.update(); on.wake(); };
  const stop = () => { at = 1; };
  /** A view that the page takes is fitted to the place: only the hand can leave it. */
  const keep = () => { if (at >= 1 && on.keep?.(cam.position, ctl.target)) { cam.lookAt(ctl.target); on.wake(); } };
  ctl.addEventListener('start', () => { stop(); down = true; held.copy(cam.position); aim.copy(ctl.target); });
  // a click that picks a part is no wish for another view
  ctl.addEventListener('end', () => { down = false; if (held.distanceTo(cam.position) + aim.distanceTo(ctl.target) > 1e-3 * held.distanceTo(aim)) on.taken(); else on.back(); });
  ctl.addEventListener('change', () => { on.wake(); keep(); });
  return {
    /** The size of the picture, px. */
    size(w: number, h: number) { W = w; H = h; cam.aspect = w / h; lens(); cam.updateProjectionMatrix(); },
    /** How near and how far away the player may go, m, with the usual lens. */
    limits(min: number, max = far.max) { far.min = min; far.max = max; glass(); }, /** The lens that it has, or is on its way to, degrees. */ get lens() { return (Math.atan(at < 1 ? k1 : k) * 360) / Math.PI; },
    /** Go to a place in `time` seconds, or at once. */
    go(p: Place, time = 0.5) {
      still(); t0.copy(ctl.target); t1.set(...(p[1] as [number, number, number])); from.setFromVector3(v.copy(cam.position).sub(t0)); to.setFromVector3(v.set(...(p[0] as [number, number, number])).sub(t1)); s0[0] = shift[0]; s0[1] = shift[1]; s1[0] = p[2]?.[0] ?? 0; s1[1] = p[2]?.[1] ?? 0; k0 = k; k1 = half(p[3] ?? LENS);
      while (to.theta - from.theta > Math.PI) to.theta -= 2 * Math.PI; while (to.theta - from.theta < -Math.PI) to.theta += 2 * Math.PI; // the short way round
      at = 0; long = on.jump ? 0 : time; if (!long) this.step(0); on.wake();
    },
    /** How far the place it is going to, or stands at, is from another one: 0 is the same. */
    off(p: Place) { v.set(...(p[0] as [number, number, number])); const a = at < 1 ? t1 : ctl.target, b = at < 1 ? a1.setFromSpherical(to).add(t1) : cam.position, r = v.distanceTo(a2.set(...(p[1] as [number, number, number]))) || 1, q = at < 1 ? s1 : shift; return b.distanceTo(v) / r + a.distanceTo(a2) / r + Math.hypot(q[0] - (p[2]?.[0] ?? 0), q[1] - (p[2]?.[1] ?? 0)) / H; },
    step(dt: number) {
      if (at >= 1 || down) return; at = long ? Math.min(1, at + dt / long) : 1; const u = at < 0.5 ? 4 * at ** 3 : 1 - (2 - 2 * at) ** 3 / 2, mix = (a: number, b: number) => a + (b - a) * u;
      k = Math.exp(mix(Math.log(k0), Math.log(k1))); glass(); ctl.target.lerpVectors(t0, t1, u); s.set(Math.exp(mix(Math.log(from.radius * k0), Math.log(to.radius * k1))) / k, mix(from.phi, to.phi), mix(from.theta, to.theta)); shift[0] = mix(s0[0], s1[0]); shift[1] = mix(s0[1], s1[1]); lens(); put();
    },
    /** Where the camera stands now. */
    place: (): Place => [cam.position.toArray(), ctl.target.toArray(), [...shift], (Math.atan(k) * 360) / Math.PI],
    stop, keep, get moving() { return at < 1; }, get held() { return down; },
    /** Arrow keys turn, + and − zoom. Returns false for a key that it does not know. */
    key(k: string, far = 1): boolean {
      const turn = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], zoom = k === '+' || k === '=' ? 1 / 1.12 : k === '-' || k === '_' || k === '−' ? 1.12 : 0; if (!turn && !zoom) return false;
      stop(); still(); s.setFromVector3(v.copy(cam.position).sub(ctl.target)); if (turn) { s.theta += turn[0] * 0.09 * far; s.phi = Math.min(Math.PI - 0.05, Math.max(0.05, s.phi + turn[1] * 0.07 * far)); } else s.radius = Math.min(ctl.maxDistance, Math.max(ctl.minDistance, s.radius * zoom ** far)); put(); on.taken(); return true;
    },
  };
}
export type Camera = ReturnType<typeof makeCamera>;

/** What the camera of the range looks at: the motor from its head at `head` to the exit (m), its radius, and the size of its exhaust against that of the sample motor. */
export interface Shown { exit: { x: number; y: number }; head: number; R: number; K: number; /** How near it may stand, against the usual motors: 1, and less for a small one. */ near?: number; /** Other points that a view from the stand must hold: the figure of a person. */ also?: readonly V3[] }
/**
 * The pictures that show the range off, or null for any other view. `keep` is the part of the picture that cards cover, px.
 * Side: a camera on a tripod five metres to the side, at the height of the motor, turned a little down the range. The motor
 * comes in from the left and the jet runs through the rest of the picture. Far: a person on the asphalt, the shelter with the
 * motor in its mouth on the left, the wood behind the smoke, and much sky.
 */
export function rangePlace(name: string, m: Shown, fov: number, W: number, H: number, keep: Inset): Place | null {
  const w = Math.max(20, W - keep.l - keep.r), h = Math.max(20, H - keep.t - keep.b), wide = w / h, y = m.exit.y, long = m.exit.x - m.head, s0 = m.near ?? 1, k = Math.max(0.62 * s0, m.K), mid = [(keep.l - keep.r) / 2, (keep.t - keep.b) / 2];
  if (name === 'range.wide') {
    const jet = m.exit.x + (wide < 1.25 ? 2.3 : 3.7) * k, from = m.head + (wide < 1.25 ? 0.05 : -0.10) * long, tall = Math.max(0.80 * k, 0.55 * long, m.R + 0.5 * s0), pts = [from, m.exit.x, jet].flatMap((x): V3[] => [[x, y - tall, 0], [x, y + tall, 0]]);
    const fit = fitView(pts, [-0.27, 0.035, 1], fov, W, H, keep); return [fit.pos, fit.target, mid];
  }
  if (name === 'range.stand') { // before the firing: from a little down the range, with the shelter behind the motor
    // a long motor is seen from higher up, or the lawn would fill the picture
    const big = Math.min(1, Math.max(0, (long - 4.5) / 2)), tall = Math.max(0.60 * s0, (0.48 - 0.16 * big) * long), pts = [m.head - 0.42 * s0 - 0.1 * long, m.exit.x + 0.25 * long].flatMap((x): V3[] => [[x, y - tall, 0.2], [x, y + tall, 0]]).concat(m.also ?? []), fit = fitView(pts, [0.72, 0.03 + 0.09 * big, 1], fov, W, H, keep); return [fit.pos, fit.target, mid];
  }
  if (name === 'range.far') { const s = Math.min(2.2, Math.max(1, 1.25 / wide, 0.8 * k)), x = m.exit.x + Math.min(3.4 * s, 0.35 * 18.3 * s * Math.tan((fov * Math.PI) / 360) * wide); return [[x + 5.2 * s, 1.75, 17.5 * s], [x, 1.70, 0], [mid[0], mid[1] + 0.17 * h]]; } // level, with the picture moved up on the film: the walls stay upright
  return null;
}
/** Which of the two follows a firing by itself, `t` seconds after ignition. A long burn is seen from far away for a while. */
export const following = (t: number, burnTime: number) => (burnTime > 5 && t > 0.42 * burnTime && t < 0.74 * burnTime ? 'range.far' : 'range.wide');
