// What the scenes on the stage of the film share: how such a scene is written, the player's own motor cut open, the axis that parts float on, supports, and the player's metal for the tools' work.
// A scene is a station like those along the walls, so the hall lights it, looks at it and draws it in the same way. Its clock runs from 0 to 1, and it shows its step from the beginning to the end.
import * as THREE from 'three';
import { overall, type PartKey } from '../../../lib/game/outline.ts';
import type { MotorDesign } from '../../../lib/game/motor.ts';
import { ease } from '../../../lib/game/film.ts';
import type { Motor } from '../../geometry.ts';
import type { Materials } from '../../materials.ts';
import type { Steps } from '../../steps.ts';
import { makeBag, type Bag, type V3 } from '../kit.ts';
import { DARK, PAINT } from '../parts.ts';
import { TONE } from '../shell.ts';
import type { Shop, Span3, Station } from '../station.ts';

/** `d`: the motor on the machines, without paint. `real`: with it. `low`: a phone, or the quality is Low: fewer parts, smaller pictures. `cut`: the motor cut open; `all`: the whole one. Both are built once and lent to one scene after the other. */
export interface Set3 { q: Shop; d: MotorDesign; real: MotorDesign; qty: number; low: boolean; materials: Materials; cut(): Motor; all(): Motor }
export interface Act extends Station { /** It comes on the stage: now it may take what it shares with other scenes. */ enter(): void }
export type Maker = (s: Set3) => Steps<Act>;
interface Parts { group: THREE.Group; near(part: number): Span3; way: V3; close?: Station['close']; show(part: number, clock: number): void; best?: number; say?: string; enter?(): void; dispose?(): void }
export function act(o: Parts): Act {
  let part = 0; return { key: 'hall', group: o.group, time: 1, done: 1, best: o.best ?? 1, get near() { return o.near(part); }, way: o.way, close: o.close, enter() { o.enter?.(); }, step(t, clock) { part = Math.min(1, Math.max(0, t)); o.show(part, clock); }, hide() { /* it is taken away whole */ }, say: () => o.say ?? '', dispose() { o.dispose?.(); } };
}

/** All parts of a motor back in their places, all seen, and its middle at x = 0. */
export function home(m: Motor, d: MotorDesign): Motor {
  const o = overall(d); m.explode(0); m.group.position.set(-(o.head + o.length / 2) / 1000, 0, 0); m.group.rotation.set(0, 0, 0); m.group.scale.setScalar(1); for (const p of Object.values(m.parts)) { p.visible = true; p.position.set(0, 0, 0); p.rotation.set(0, 0, 0); } return m;
}
export const only = (m: Motor, keys: readonly PartKey[]) => { for (const [k, p] of Object.entries(m.parts)) p.visible = keys.includes(k as PartKey); };
/** Seen from the side: how far from x0 to x1 and how high, with some air, for the camera. */
export const span = (x0: number, x1: number, y0: number, y1: number, z = 0): Span3 => ({ x: [x0, x1], y: [y0, y1], z: [-z, z] });

/** The line that the parts float on: long and short strokes, as on a drawing. */
export function axis(from: number, to: number, y: number): THREE.LineSegments {
  const p: number[] = [], long = Math.max(0.03, (to - from) / 46); for (let x = from; x < to; x += 1.75 * long) { p.push(x, y, 0, Math.min(to, x + long), y, 0); if (x + 1.45 * long < to) p.push(x + 1.3 * long, y, 0, x + 1.45 * long, y, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xdfe9ef, transparent: true, opacity: 0.55 })); o.renderOrder = 2; return o;
}
/** Two feet with a soft V each, on which a round body of radius R lies with its axis at the height Y. */
export function cradles(b: Bag, xs: readonly number[], R: number, Y: number, floor = 0) {
  const w = Math.max(0.16, 1.5 * R + 0.10), t = Math.max(0.045, 0.22 * R); for (const x of xs) { const seat = Y - R - 0.012; b.box('body', DARK, [t + 0.10, 0.03, w + 0.10], [x, floor + 0.015, 0], { r: 0.55 }); if (seat - floor > 0.16) b.box('body', PAINT, [t, seat - floor - 0.07, Math.min(w * 0.5, 0.30)], [x, floor + (seat - floor - 0.05) / 2, 0], { r: 0.42, c: 0.008 }); b.box('body', PAINT, [t, 0.06, w], [x, seat - 0.03, 0], { r: 0.42, c: 0.008 }); for (const e of [-1, 1]) { const a = 0.72, z = e * (R + 0.012) * Math.sin(a), y = Y - (R + 0.012) * Math.cos(a), h = y - seat; b.box('body', PAINT, [t, Math.max(0.03, h + 0.03), 0.04], [x, seat + Math.max(0.03, h + 0.03) / 2 - 0.012, z + e * 0.022], { r: 0.42, c: 0.006 }); b.box('body', 0x24282b, [t + 0.012, 0.022, Math.max(0.05, 0.42 * R)], [x, y - 0.004, z], { turn: [e * -a, 0, 0], r: 0.85, c: 0.004 }); } }
}
/** A flat cart on four wheels: its top at `top`, with a handle at one end. */
export function cart(b: Bag, L: number, W: number, top: number, color = 0x2f4a59) {
  const r = Math.min(0.09, 0.34 * top); b.box('body', color, [L, 0.05, W], [0, top - 0.025, 0], { r: 0.45, c: 0.008 }); b.box('body', DARK, [L - 0.06, 0.05, W - 0.10], [0, top - 0.075, 0], { r: 0.6 });
  if (top > 0.45) { for (const x of [-1, 1]) for (const z of [-1, 1]) b.box('body', color, [0.05, top - 0.24, 0.05], [x * (L / 2 - 0.05), 0.16 + (top - 0.24) / 2, z * (W / 2 - 0.05)], { r: 0.45 }); b.box('body', color, [L - 0.06, 0.03, W - 0.06], [0, 0.24, 0], { r: 0.5 }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { b.bar('body', 0x202428, r, 0.045, [x * (L / 2 - r - 0.03), r, z * (W / 2 - 0.05)], 'z', { r: 0.75 }); b.bar('metal', TONE.zinc, 0.4 * r, 0.055, [x * (L / 2 - r - 0.03), r, z * (W / 2 - 0.05)], 'z', { r: 0.4 }); b.box('metal', TONE.zinc, [0.05, Math.max(0.02, 0.16 - r), 0.05], [x * (L / 2 - r - 0.03), 0.10 + r / 2, z * (W / 2 - 0.05)], { r: 0.5 }); }
  const h = Math.max(0.95, top + 0.15); for (const z of [-1, 1]) b.rod('metal', TONE.zinc, [-L / 2 + 0.02, top - 0.02, z * (W / 2 - 0.06)], [-L / 2 - 0.10, h, z * (W / 2 - 0.06)], 0.014); b.rod('body', TONE.black, [-L / 2 - 0.10, h, -W / 2 + 0.06], [-L / 2 - 0.10, h, W / 2 - 0.06], 0.017, { r: 0.6 });
}
/** Two slings from a bar over a round body that hangs, and the hook over them. The axis of the body is at y = 0. */
export function slings(b: Bag, L: number, R: number) {
  const up = R + 0.26 + 0.30 * Math.min(1.6, L), x = 0.30 * L; b.box('body', TONE.yellow, [2 * x + 0.16, 0.06, 0.05], [0, up, 0], { r: 0.45, c: 0.006 }); for (const e of [-1, 1]) { b.bar('body', 0xb5642a, R + 0.004, 0.045, [e * x, 0, 0], 'x', { r: 0.85, seg: 28, bore: R + 0.0005, c: 0 }); for (const z of [-1, 1]) b.rod('body', 0xb5642a, [e * x, 0.25 * R, z * (R + 0.002)], [e * x, up, z * 0.01], 0.008, { r: 0.85, seg: 6 }); b.rod('metal', TONE.steel, [e * x, up, 0], [0, up + 0.34, 0], 0.007); } b.bar('metal', TONE.dark, 0.03, 0.10, [0, up + 0.36, 0], 'y', { r: 0.5 }); b.bar('metal', TONE.steel, 0.007, 7, [0, up + 3.9, 0], 'y', { r: 0.4, seg: 6 });
}
/** The colour of the case as bare metal, for what it is made from. A wound case has none, so it is that of fibre. */
export const metalTone = (s: Set3) => { const c = (s.q.work.M.case as THREE.MeshStandardMaterial).color.clone(), l = Math.max(c.r, c.g, c.b); if (l < 0.18) c.multiplyScalar(0.18 / Math.max(1e-3, l)); return c.getHex(); };
export const built = (s: Set3, f: (b: Bag) => void, shadow = true) => { const b = makeBag(); f(b); return b.done(s.q.surface.M, shadow); };
export { ease };
