// What stands in the middle of the hall for the people to work at (lib/game/hallcrew.ts says where): a table with a drawing on it, two pallets, a rack with tubes, a case on trestles, a tool
// trolley, and a case on the hook of the crane. They are there for the people alone, and go with them. The table and what lies on it are plain: from the end of the hall it is a shape with a white sheet.
import * as THREE from 'three';
import { isles, type IsleKey } from '../../lib/game/hallcrew.ts';
import type { HallPlan } from '../../lib/game/hallplan.ts';
import { makeBag, type Bag, type Stuff } from './kit.ts';
import { tubeRack } from './parts.ts';
import { pallet, trolley } from './props.ts';
import { TONE } from './shell.ts';

const INK = 0x39454d, MAKE: Record<IsleKey, (b: Bag) => void> = {
  table(b) {
    b.box('body', TONE.wood, [1.9, 0.04, 0.9], [0, 0.86, 0], { r: 0.6 }); for (const x of [-0.88, 0.88]) for (const z of [-0.38, 0.38]) b.box('body', TONE.mid, [0.05, 0.84, 0.05], [x, 0.42, z], { r: 0.5 }); for (const z of [-0.38, 0.38]) b.box('body', TONE.mid, [1.72, 0.06, 0.03], [0, 0.8, z], { r: 0.5 });
    // the drawing: a motor, its middle line and two sizes, and another one rolled up
    b.box('body', 0xe4e6e2, [1.15, 0.003, 0.74], [-0.2, 0.883, 0], { r: 0.8, c: 0 }); const line = (x: number, z: number, w: number, d: number) => b.box('body', INK, [w, 0.002, d], [x - 0.2, 0.886, z], { r: 0.8, c: 0 }); for (const z of [-0.13, 0.07]) line(-0.1, z, 0.66, 0.012); for (const x of [-0.43, 0.23]) line(x, -0.03, 0.012, 0.2); line(0, -0.03, 0.96, 0.005); for (const z of [-0.09, 0.03]) line(0.33, z, 0.2, 0.012); line(0.43, -0.03, 0.012, 0.15); line(-0.1, 0.17, 0.66, 0.005); line(0.38, 0.29, 0.3, 0.1);
    b.bar('body', 0xdadcd8, 0.03, 0.8, [0.68, 0.91, 0.08], 'z', { r: 0.8, seg: 10 }); b.bar('body', TONE.blue, 0.038, 0.09, [0.55, 0.925, -0.3], 'y', { r: 0.4, seg: 12 }); b.box('body', TONE.dark, [0.2, 0.05, 0.12], [-0.66, 0.91, 0.3], { r: 0.6 });
  },
  goods(b) {
    b.within([-0.72, 0, 0], [0, 0, 0], () => { pallet(b); for (const [y, z] of [[0.245, -0.24], [0.245, 0], [0.245, 0.24], [0.45, -0.12], [0.45, 0.12]]) b.bar('metal', 0xa3aab0, 0.1, 1.15, [0, y, z], 'x', { r: 0.34, bore: 0.094, seg: 18 }); for (const x of [-0.35, 0.35]) b.box('body', TONE.dark, [0.03, 0.01, 0.66], [x, 0.557, 0], { r: 0.8 }); });
    b.within([0.72, 0, 0], [0, 0, 0], () => { pallet(b); b.box('body', TONE.card, [0.62, 0.5, 0.6], [-0.22, 0.395, 0], { r: 0.85 }); b.box('body', 0x9b8058, [0.4, 0.3, 0.44], [-0.26, 0.795, 0.02], { r: 0.85 }); for (const [x, z, n] of [[0.33, -0.2, 3], [0.36, 0.17, 2]]) for (let i = 0; i < n; i++) b.bar('metal', TONE.steel, 0.12, 0.05, [x, 0.17 + 0.056 * i, z], 'y', { r: 0.32, seg: 20 }); });
  },
  rack: (b) => tubeRack(b, 1.5, 0.075, 0.068, 3), tools: (b) => trolley(b),
  case(b) { for (const x of [-0.5, 0.5]) { for (const z of [-0.17, 0.17]) b.beam('body', TONE.blue, [x, 0, 1.15 * z], [x, 0.78, z], 0.05, 0.05, { r: 0.5 }); b.box('body', TONE.blue, [0.07, 0.06, 0.42], [x, 0.78, 0], { r: 0.5 }); b.box('body', TONE.blue, [0.04, 0.04, 0.36], [x, 0.3, 0], { r: 0.5 }); for (const z of [-0.1, 0.1]) b.box('body', TONE.wood, [0.09, 0.06, 0.07], [x, 0.83, z], { r: 0.7 }); } b.bar('metal', 0xaab1b6, 0.1, 1.5, [0, 0.93, 0], 'x', { r: 0.3, bore: 0.093, seg: 28 }); for (const x of [-0.72, 0.72]) b.bar('metal', TONE.steel, 0.112, 0.04, [x, 0.93, 0], 'x', { r: 0.3, bore: 0.093, seg: 28 }); },
  load(b) { const y = 1.2; b.bar('metal', 0xaab1b6, 0.16, 1.3, [0, y, 0], 'x', { r: 0.3, seg: 28 }); for (const x of [-0.42, 0.42]) { b.bar('body', TONE.orange, 0.168, 0.06, [x, y, 0], 'x', { r: 0.75, seg: 28 }); b.rod('body', TONE.orange, [x, y + 0.16, 0], [0.12 * Math.sign(x) * 0.2, 3.03, 0], 0.013, { r: 0.75, seg: 6 }); } },
};
/** One group for each, so that one of them can step aside. */
export function makeIsles(p: HallPlan, M: Record<Stuff, THREE.Material>): Map<IsleKey, THREE.Group> { return new Map(isles(p).map((q) => { const b = makeBag(), g = (MAKE[q.key](b), b.done(M)); g.name = q.key; g.position.set(q.x, 0, q.z); return [q.key, g]; })); }
