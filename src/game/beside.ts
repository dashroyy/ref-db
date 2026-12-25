// A second motor in the studio, above the one on the bench: that of the chief engineer. It is cut open like the first one and burns back with it, and it has materials of its own, so that its metals and its
// propellant look like themselves. It stands there only while the picture shows the plain motors: a layer, a camera or an exploded view is about the one on the bench.
import * as THREE from 'three';
import { FULL, buildMotor, overall, sectionOf, type Motor } from './geometry.ts';
import { dress, faces, ownMaterials, type Materials } from './materials.ts';
import { heightOf } from '../lib/game/view.ts';
import type { MotorDesign } from '../lib/game/motor.ts';

/** A motor in the axes of the one on the bench, m: from where to where, its radius, and how far its axis lies above. */
export interface Over { x0: number; x1: number; r: number; y: number }
export function makeBeside(root: THREE.Object3D, shared: Materials) {
  let d: MotorDesign | null = null, M: Materials | null = null, motor: Motor | null = null, open = true, web: [number, number, ArrayLike<number> | undefined] = [0, 0, undefined], over: Over | null = null;
  const drop = () => { if (!motor) return; root.remove(motor.group); motor.dispose(); motor = null; over = null; };
  return {
    /** Which motor it is, or null for none. */
    set(to: MotorDesign | null) { if (to === d) return; drop(); d = to && { ...to, name: '' }; /* it carries no plate of the player's company */ web = [0, 0, undefined]; if (d) { if (!M) { M = ownMaterials(shared); faces(M, 0.16); } dress(M, d); } },
    /** Put it where it belongs above the motor on the bench, cut open or whole, or take it out of the picture. */
    place(bench: MotorDesign, section: boolean, show: boolean) {
      if (!d || !show) { if (motor) root.remove(motor.group); over = null; return; } if (motor && open !== section) drop();
      if (!motor) { open = section; motor = buildMotor(d, M!, section ? sectionOf(d) : FULL); motor.setWeb(...web); motor.group.traverse((o) => { o.castShadow = false; }); } // or its shadow would lie on the motor under it
      const a = overall(d), b = overall(bench), y = heightOf(b.dia, a.dia) / 1000; motor.group.position.y = y; over = { x0: a.head / 1000, x1: (a.head + a.length) / 1000, r: a.dia / 2000, y }; root.add(motor.group);
    },
    /** How far it has burned, as for the motor on the bench. */
    burn(y: number, burning: number, webs?: ArrayLike<number>) { web = [y, burning, webs]; motor?.setWeb(y, burning, webs); },
    /** Where it stands, or null while it is not in the picture. */
    get over() { return over; },
  };
}
