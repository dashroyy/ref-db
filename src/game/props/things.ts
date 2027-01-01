// The things that stand on the range (lib/game/props.ts says where): each is built of small parts with broken edges, as the machines of the hall are (hall/kit.ts), and all of them
// are one mesh of one material. Everything is generic: no maker's name or shape, and no words on any sign. Each builder works in its own axes, with the ground at y = 0. Metres.
import * as THREE from 'three';
import type { Bag, V3 } from '../hall/kit.ts';
import { rng } from '../materials.ts';
import { FLAG, GATE, WALL } from '../../lib/game/props.ts';

const STEEL = 0x8f979a, ZINC = 0xaab0b2, DARK = 0x1d2023, RUBBER = 0x141516, YELLOW = 0xb8911f, BLUE = 0x39526a, RED = 0x8f1a11, WHITE = 0xdcd9cf, GLASS = 0x0b0f14, STONE = 0xaaa59a;
type Pt = readonly [number, number];
const wheel = (b: Bag, at: V3, r: number, w: number, hub = ZINC) => { b.bar('body', RUBBER, r, w, at, 'z', { r: 0.86, c: 0.25 * w, seg: 20 }); b.bar('body', hub, 0.52 * r, w + 0.012, at, 'z', { r: 0.34, c: 0.004, seg: 14 }); };

/** The trolley that a motor comes on: a frame of steel tube on four castors, two saddles cut for the case, and a drawbar. `long` × `wide`, m; `r`: the radius of the case. Its length lies along x. */
export function trolley(b: Bag, long: number, wide: number, r: number) {
  const H = 0.42, zr = wide / 2 - 0.03, n = Math.max(3, Math.round(long / 0.6) + 1), wr = Math.min(0.11, 0.07 + 0.03 * wide);
  for (const e of [-1, 1]) b.box('body', BLUE, [long, 0.07, 0.05], [0, H - 0.035, e * zr], { r: 0.5, c: 0.008 });
  for (let i = 0; i < n; i++) b.box('body', BLUE, [0.05, 0.06, wide - 0.11], [-long / 2 + 0.025 + ((long - 0.05) * i) / (n - 1), H - 0.04, 0], { r: 0.5, c: 0.006 });
  for (const x of [-1, 1]) for (const e of [-1, 1]) { const at: V3 = [x * (long / 2 - 0.17), wr, e * (zr - 0.02)]; wheel(b, at, wr, 0.045); for (const s of [-1, 1]) b.box('body', ZINC, [0.05, H - 0.07 - wr + 0.02, 0.006], [at[0], (H - 0.07 + wr) / 2, at[2] + s * 0.032], { r: 0.4, c: 0.002 }); b.box('body', ZINC, [0.11, 0.012, 0.09], [at[0], H - 0.076, at[2]], { r: 0.4, c: 0.003 }); }
  // the saddles: a plate with a round cut, lined with a strip of rubber, on a foot across the frame
  const R = r + 0.008, half = Math.min(zr + 0.02, R * 0.92 + 0.05), a0 = Math.asin(Math.min(0.999, (half - 0.035) / R)), yc = H + 0.05 + R, cut = Array.from({ length: 13 }, (_, i): Pt => { const a = a0 - (2 * a0 * i) / 12; return [R * Math.sin(a), yc - R * Math.cos(a)]; }), top = cut[0][1], line = Array.from({ length: 13 }, (_, i): V3 => { const a = a0 - (2 * a0 * i) / 12; return [0, yc - (R - 0.004) * Math.cos(a), (R - 0.004) * Math.sin(a)]; });
  for (const x of [-0.3, 0.3]) { b.plate('body', BLUE, [[-half, H], [half, H], [half, top], ...cut, [-half, top]], 0.03, [x * long, 0, 0], { turn: [0, Math.PI / 2, 0], r: 0.5, c: 0.004 }); b.box('body', BLUE, [0.12, 0.012, 2 * half + 0.03], [x * long, H + 0.006, 0], { r: 0.5, c: 0.003 }); b.within([x * long, 0, 0], [0, 0, 0], () => b.pipe('body', RUBBER, line, 0.012, { sides: 5, per: 1, tight: true, r: 0.9 })); }
  // the drawbar, tipped up as it is left when the trolley is parked, and a strap that lies over a rail
  b.rod('body', YELLOW, [-long / 2 + 0.01, H - 0.05, 0], [-long / 2 - 0.20, 0.88, 0], 0.017, { r: 0.5 }); b.rod('body', YELLOW, [-long / 2 - 0.20, 0.88, -0.17], [-long / 2 - 0.20, 0.88, 0.17], 0.015, { r: 0.5 }); b.box('body', DARK, [0.07, 0.05, 0.07], [-long / 2 + 0.01, H - 0.05, 0], { r: 0.6, c: 0.01 });
  b.box('body', 0x8a4a14, [0.045, 0.004, wide - 0.02], [0.12 * long, H + 0.002, 0], { r: 0.8, c: 0 }); b.box('body', ZINC, [0.07, 0.03, 0.05], [0.12 * long, H + 0.012, zr - 0.06], { r: 0.4, c: 0.006 });
}

/** A floor crane: two legs on castors, a mast, a jib on a ram, and a hook on a chain. Its mast stands at the origin and the jib points along +x. */
export function hoist(b: Bag) {
  const tip: V3 = [0.98, 1.93, 0], top: V3 = [-0.30, 1.55, 0];
  for (const e of [-1, 1]) { b.beam('body', YELLOW, [-0.22, 0.10, e * 0.26], [1.18, 0.10, e * 0.44], 0.07, 0.08, { r: 0.5, c: 0.008 }); wheel(b, [1.12, 0.05, e * 0.435], 0.05, 0.035, DARK); wheel(b, [-0.24, 0.05, e * 0.33], 0.05, 0.035, DARK); }
  b.box('body', YELLOW, [0.10, 0.09, 0.62], [-0.22, 0.10, 0], { r: 0.5, c: 0.008 }); b.beam('body', YELLOW, [-0.20, 0.12, 0], top, 0.085, 0.085, { r: 0.5, c: 0.008 }); b.beam('body', YELLOW, [-0.52, 0.12, 0], [-0.27, 0.86, 0], 0.045, 0.045, { r: 0.5, c: 0.005 }); b.box('body', YELLOW, [0.40, 0.06, 0.06], [-0.36, 0.11, 0], { r: 0.5, c: 0.006 });
  b.beam('body', YELLOW, top, [0.50, 1.787, 0], 0.075, 0.085, { r: 0.5, c: 0.008 }); b.beam('body', ZINC, [0.30, 1.728, 0], tip, 0.055, 0.062, { r: 0.4, c: 0.005 }); for (const e of [-1, 1]) b.plate('body', YELLOW, [[-0.07, -0.08], [0.07, -0.08], [0.07, 0.05], [0, 0.10], [-0.07, 0.05]], 0.008, [top[0], top[1], e * 0.047], { r: 0.5 });
  // the ram, its rod and the lever of its pump
  b.rod('body', DARK, [-0.225, 0.62, 0], [-0.04, 1.14, 0], 0.036, { r: 0.45, seg: 14 }); b.rod('body', ZINC, [-0.04, 1.14, 0], [0.13, 1.63, 0], 0.016, { r: 0.18, seg: 10 }); b.rod('body', DARK, [-0.20, 0.70, 0.05], [-0.50, 1.04, 0.05], 0.011, { r: 0.6 }); b.bar('body', RUBBER, 0.016, 0.12, [-0.54, 1.085, 0.05], 'x', { turn: [0, 0, -0.85], r: 0.9 });
  // chain and hook, and the handle that it is pushed by
  b.rod('body', 0x5c6063, [tip[0] - 0.02, tip[1] - 0.03, 0], [tip[0] - 0.02, 1.36, 0], 0.006, { r: 0.5, seg: 6 }); b.box('body', YELLOW, [0.05, 0.075, 0.035], [tip[0] - 0.02, 1.33, 0], { r: 0.5, c: 0.008 }); b.pipe('body', 0x6d7074, [[tip[0] - 0.02, 1.29, 0], [tip[0] - 0.02, 1.25, 0], [tip[0] + 0.012, 1.215, 0], [tip[0] - 0.02, 1.185, 0], [tip[0] - 0.055, 1.215, 0], [tip[0] - 0.05, 1.24, 0]], 0.008, { sides: 6, per: 3, r: 0.45 });
  b.rod('body', YELLOW, [-0.33, 1.0, -0.2], [-0.33, 1.0, 0.2], 0.014, { r: 0.5 });
}

/** The cabinet of the instruments: a steel box on a concrete foot with a door, slits for air, and the pole of its lamp. The lamp itself is `lampAt` high, and is a mesh of its own (moving.ts). Its door looks along +z. */
export const RACK = { lamp: 1.575, each: 0.058 } as const; // where the lowest glass of the lamp begins, and how high each of the three is, m
export function rack(b: Bag) {
  b.box('body', STONE, [0.68, 0.10, 0.52], [0, 0.05, 0], { r: 0.92, c: 0.012 }); b.box('body', STEEL, [0.60, 1.34, 0.44], [0, 0.77, 0], { r: 0.46, c: 0.012 }); b.box('body', 0x9aa1a3, [0.535, 1.24, 0.012], [0, 0.77, 0.223], { r: 0.44, c: 0.004 }); b.box('body', 0x7c8487, [0.70, 0.03, 0.54], [0, 1.455, 0.01], { r: 0.45, c: 0.008 });
  b.box('body', DARK, [0.026, 0.15, 0.03], [0.215, 0.80, 0.24], { r: 0.5, c: 0.006 }); for (let i = 0; i < 6; i++) b.box('body', 0x4a5052, [0.30, 0.012, 0.006], [-0.03, 0.26 + 0.034 * i, 0.231], { r: 0.6, c: 0 }); for (const y of [0.32, 1.22]) b.bar('body', ZINC, 0.012, 0.05, [-0.262, y, 0.226], 'y', { r: 0.35 });
  b.pipe('body', DARK, [[0.31, 0.46, -0.08], [0.36, 0.42, -0.08], [0.37, 0.10, -0.08], [0.42, 0.03, -0.08], [0.9, 0.022, -0.02]], 0.02, { sides: 7, per: 4, r: 0.6 }); b.bar('body', ZINC, 0.02, RACK.lamp - 1.47, [0.2, (RACK.lamp + 1.47) / 2, -0.1], 'y', { r: 0.35 }); b.bar('body', DARK, 0.038, 0.016, [0.2, RACK.lamp - 0.008, -0.1], 'y', { r: 0.5 }); b.bar('body', DARK, 0.038, 0.014, [0.2, RACK.lamp + 3 * RACK.each + 0.012, -0.1], 'y', { r: 0.5 });
}

/** A high-speed camera on a heavy tripod, weighed down by a bag of sand: the lens is `y` high and looks along +x. */
export function tripod(b: Bag, y: number) {
  const top = y - 0.15, rho = 0.36 * (0.6 + 0.4 * (y / 1.1)), hub: V3 = [0, top, 0];
  for (let i = 0; i < 3; i++) { const a = Math.PI + (i * 2 * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), foot: V3 = [rho * c, 0.012, rho * s], mid: V3 = [0.46 * rho * c, 0.012 + 0.54 * (top - 0.012), 0.46 * rho * s]; b.rod('body', DARK, hub, mid, 0.019, { r: 0.45 }); b.rod('body', ZINC, mid, foot, 0.013, { r: 0.3 }); b.bar('body', RUBBER, 0.028, 0.024, foot, 'y', { r: 0.9 }); b.rod('body', DARK, [0.5 * rho * c, 0.5 * top, 0.5 * rho * s], [0, 0.42 * top, 0], 0.007, { r: 0.5, seg: 6 }); b.box('body', DARK, [0.03, 0.045, 0.03], mid, { r: 0.5, c: 0.006 }); }
  b.bar('body', DARK, 0.05, 0.07, hub, 'y', { r: 0.45, c: 0.01 }); b.bar('body', ZINC, 0.016, 0.3 * top, [0, 0.86 * top, 0], 'y', { r: 0.3 }); b.box('body', DARK, [0.09, 0.07, 0.09], [0, y - 0.085, 0], { r: 0.45, c: 0.012 }); b.box('body', DARK, [0.22, 0.014, 0.07], [0.02, y - 0.047, 0], { r: 0.45, c: 0.003 }); b.rod('body', DARK, [-0.03, y - 0.08, 0.05], [-0.26, y - 0.19, 0.11], 0.008, { r: 0.5 });
  // the camera: a plain box of cast metal with ribs to cool it, a long lens, a shade over it, and its two leads
  b.box('body', 0x2a2d30, [0.27, 0.13, 0.125], [0.0, y + 0.025, 0], { r: 0.5, c: 0.012 }); for (let i = 0; i < 5; i++) b.box('body', 0x232629, [0.012, 0.11, 0.132], [-0.10 + 0.028 * i, y + 0.025, 0], { r: 0.5, c: 0.002 }); b.turned('body', 0x191b1d, [[0, 0.034], [0.012, 0.043], [0.11, 0.043], [0.115, 0.05], [0.15, 0.05], [0.154, 0.046]], [0.135, y + 0.025, 0], 'x', { r: 0.4, seg: 18 }); b.bar('body', GLASS, 0.040, 0.004, [0.282, y + 0.025, 0], 'x', { r: 0.06, c: 0, seg: 18 });
  b.box('body', ZINC, [0.38, 0.006, 0.20], [0.06, y + 0.105, 0], { r: 0.32, c: 0.002 }); for (const x of [-0.08, 0.14]) b.box('body', DARK, [0.012, 0.016, 0.012], [x, y + 0.097, 0.05], { r: 0.5, c: 0 }); b.pipe('body', 0x9a4a1a, [[-0.135, y + 0.0, 0.02], [-0.21, y - 0.05, 0.03], [-0.20, 0.5 * y, 0.08], [-0.12, 0.05, 0.14], [-0.30, 0.012, 0.22]], 0.007, { sides: 5, per: 4, r: 0.6 });
  b.box('body', 0x7d7052, [0.24, 0.085, 0.15], [0, 0.40 * top - 0.07, 0], { r: 0.95, c: 0.034 }); b.rod('body', DARK, [0, 0.40 * top - 0.03, 0], [0, 0.42 * top, 0], 0.006, { r: 0.6, seg: 6 });
}

/** The pivot of the barrier with its box, the fork that the boom comes down on, a sign on a pole, and a fence across the grass behind it. In the axes of the range. */
export function gate(b: Bag) {
  const x = GATE.x, p = GATE.pivot, cx = x + 0.215;
  // the box of the drive stands beside the boom, which swings past its side on a hub
  b.box('body', STONE, [0.52, 0.06, 0.52], [cx, 0.03, p - 0.08], { r: 0.92, c: 0.01 }); b.box('body', WHITE, [0.34, 1.0, 0.36], [cx, 0.56, p - 0.08], { r: 0.5, c: 0.014 }); b.box('body', 0x8a8f90, [0.38, 0.035, 0.40], [cx, 1.075, p - 0.08], { r: 0.5, c: 0.008 }); b.box('body', 0xcbc8be, [0.012, 0.74, 0.26], [cx + 0.172, 0.52, p - 0.08], { r: 0.5, c: 0.003 }); b.bar('body', DARK, 0.012, 0.03, [cx + 0.185, 0.56, p + 0.02], 'x', { r: 0.5 }); b.bar('body', ZINC, 0.055, 0.10, [x + 0.03, GATE.high, p - 0.08], 'x', { r: 0.35, c: 0.006 });
  b.bar('body', ZINC, 0.028, GATE.high - 0.065, [x, (GATE.high - 0.065) / 2, GATE.rest], 'y', { r: 0.34 }); b.box('body', STONE, [0.3, 0.04, 0.3], [x, 0.02, GATE.rest], { r: 0.92, c: 0.008 }); for (const e of [-1, 1]) b.box('body', ZINC, [0.012, 0.15, 0.06], [x + e * 0.052, GATE.high + 0.012, GATE.rest], { r: 0.34, c: 0.003 }); b.box('body', ZINC, [0.116, 0.012, 0.06], [x, GATE.high - 0.059, GATE.rest], { r: 0.34, c: 0.003 });
  // a warning without words: a yellow triangle with a black edge and a mark, for whoever comes up the track
  b.within([x - 0.06, 0, p - 0.72], [0, -Math.PI / 2, 0], () => { const s = 0.62, h = (s * Math.sqrt(3)) / 2, tri = (k: number): Pt[] => [[-k * s / 2, 0], [k * s / 2, 0], [0, k * h]]; b.bar('body', ZINC, 0.024, 2.1, [0, 1.05, 0], 'y', { r: 0.34 }); b.plate('body', 0x15161a, tri(1), 0.004, [0, 1.48, 0.027], { r: 0.6, c: 0 }); b.plate('body', 0xd9aa12, tri(0.78), 0.004, [0, 1.48 + 0.11 * h * 0.62, 0.030], { r: 0.55, c: 0 }); b.box('body', 0x15161a, [0.045, 0.16, 0.004], [0, 1.48 + 0.44 * h, 0.033], { r: 0.6, c: 0 }); b.box('body', 0x15161a, [0.045, 0.045, 0.004], [0, 1.48 + 0.19 * h, 0.033], { r: 0.6, c: 0 }); b.box('body', ZINC, [0.5, 0.02, 0.012], [0, 1.47, 0.012], { r: 0.34, c: 0 }); });
  // the fence: posts and two rails of concrete, as along the wood, over the strip of grass to its far side
  const zs = [-10.15, -12.5, -14.85]; for (const [i, z] of zs.entries()) { b.box('body', 0x8d8577, [0.13, 1.25, 0.13], [x, 0.62, z], { r: 0.9, c: 0.012 }); if (i) for (const y of [0.55, 1.05]) b.box('body', 0x9a9284, [0.045, 0.11, zs[i - 1] - z], [x, y, (z + zs[i - 1]) / 2], { r: 0.9, c: 0.008 }); }
}
/** The boom: red and white, with a weight behind its pivot and a round sign with a white bar, which says no way through without a word. Its pivot is at the origin and it lies along +z. */
export function boom(b: Bag) {
  const long = GATE.rest - GATE.pivot + 0.14, n = Math.round(long / 0.5); // from the hub, 0.08 m behind the pivot's line, to a hand's width past the fork
  for (let i = 0; i < n; i++) b.box('body', i % 2 ? WHITE : 0xb3180f, [0.045, 0.095, long / n], [0, 0, 0.1 + (long * (i + 0.5)) / n], { r: 0.5, c: i && i < n - 1 ? 0 : 0.008 }); b.box('body', 0x53585b, [0.07, 0.17, 0.46], [0, 0, -0.16], { r: 0.55, c: 0.012 }); b.bar('body', ZINC, 0.04, 0.07, [0, 0, 0], 'x', { r: 0.35, c: 0.006 });
  const zs = 0.52 * long; b.bar('body', 0xb3180f, 0.2, 0.012, [0, -0.02, zs], 'x', { r: 0.5, c: 0.002, seg: 28 }); for (const e of [-1, 1]) b.box('body', WHITE, [0.003, 0.07, 0.29], [e * 0.0075, -0.02, zs], { r: 0.5, c: 0 });
}

/** The mast of the flag: a tapered pole on a foot, with its line and the cleat that the line is made fast on. */
export function mast(b: Bag) {
  const { x, z, tall } = FLAG; b.box('body', STONE, [0.5, 0.08, 0.5], [x, 0.04, z], { r: 0.92, c: 0.012 }); b.box('body', ZINC, [0.26, 0.016, 0.26], [x, 0.088, z], { r: 0.4, c: 0.003 }); for (const e of [-1, 1]) for (const f of [-1, 1]) b.bar('body', 0x6d7174, 0.012, 0.018, [x + e * 0.1, 0.104, z + f * 0.1], 'y', { r: 0.4, seg: 6 });
  b.turned('body', 0xb4b9ba, [[0.09, 0.05], [0.4 * tall, 0.044], [tall, 0.026]], [x, 0, z], 'y', { r: 0.36, seg: 14 }); b.turned('body', 0xb4b9ba, [[0, 0.0], [0, 0.03], [0.04, 0.045], [0.08, 0.03], [0.09, 0]], [x, tall, z], 'y', { r: 0.3, seg: 12 }); b.rod('body', 0xcfd0c8, [x, 1.12, z + 0.062], [x, tall - 0.06, z + 0.04], 0.004, { r: 0.8, seg: 5 }); b.box('body', ZINC, [0.02, 0.03, 0.12], [x, 1.1, z + 0.075], { r: 0.4, c: 0.004 }); b.box('body', ZINC, [0.03, 0.05, 0.05], [x, tall - 0.05, z + 0.03], { r: 0.4, c: 0.004 });
}
/** The beacon's foot on the roof (its glass turns in moving.ts). */
export const beaconFoot = (b: Bag, at: V3) => { b.box('body', STEEL, [0.26, 0.05, 0.26], [at[0], at[1] + 0.025, at[2]], { r: 0.5, c: 0.008 }); b.bar('body', DARK, 0.075, 0.07, [at[0], at[1] + 0.085, at[2]], 'y', { r: 0.5, c: 0.008, seg: 18 }); b.pipe('body', DARK, [[at[0] + 0.07, at[1] + 0.07, at[2]], [at[0] + 0.2, at[1] + 0.02, at[2]], [at[0] + 0.5, at[1] + 0.012, at[2] - 0.1]], 0.011, { sides: 5, per: 3, r: 0.6 }); };

/** A panel van without a name on it: 5.2 m long, with its nose along +x. */
export function van(b: Bag, BODY = 0x9aa1a4, band?: number) { // band: a stripe along both sides, for the van that a company bought in its colours
  if (band !== undefined) for (const e of [-1, 1]) b.box('body', band, [3.0, 0.2, 0.006], [-0.98, 1.0, e * (1.9 / 2 + 0.003)], { r: 0.4, c: 0 });
  const TRIM = 0x26282a, w = 1.9, side: Pt[] = [[-2.6, 0.46], [2.48, 0.46], [2.6, 0.62], [2.6, 0.94], [2.52, 1.05], [1.98, 1.20], [1.32, 2.02], [1.06, 2.16], [-2.46, 2.20], [-2.58, 2.12], [-2.6, 2.0]];
  b.plate('body', BODY, side, w, [0, 0, 0], { r: 0.34, c: 0.07 }); b.box('body', 0x18191b, [4.5, 0.26, w - 0.34], [0, 0.4, 0], { r: 0.8, c: 0.02 }); b.box('body', 0x2f3234, [3.0, 0.13, w + 0.012], [0.02, 0.535, 0], { r: 0.6, c: 0.02 }); // the body, what is under it, and the dark sill between the wheels
  for (const x of [-1.62, 1.66]) for (const e of [-1, 1]) { b.bar('body', 0x101112, 0.44, 0.03, [x, 0.40, e * (w / 2 - 0.008)], 'z', { r: 0.8, c: 0.006, seg: 26 }); b.bar('body', RUBBER, 0.345, 0.235, [x, 0.345, e * (w / 2 - 0.115)], 'z', { r: 0.86, c: 0.045, seg: 26 }); b.turned('body', 0x5b6063, [[0, 0.205], [0.012, 0.205], [0.02, 0.19], [0.02, 0.10], [0.035, 0.09], [0.035, 0.0]], [x, 0.345, e * (w / 2 - 0.004)], 'z', { r: 0.32, seg: 20, turn: [0, e > 0 ? -Math.PI / 2 : Math.PI / 2, 0] }); for (let i = 0; i < 5; i++) b.bar('body', 0x2a2c2e, 0.016, 0.012, [x + 0.065 * Math.cos(i * 1.2566), 0.345 + 0.065 * Math.sin(i * 1.2566), e * (w / 2 + 0.034)], 'z', { r: 0.4, seg: 6 }); }
  // glass: the screen, the windows of the cab, two small ones in the back doors
  { const a: Pt = [1.98, 1.20], c: Pt = [1.32, 2.02], l = Math.hypot(a[0] - c[0], a[1] - c[1]), t = Math.atan2(c[1] - a[1], c[0] - a[0]); b.box('body', GLASS, [l - 0.12, 0.012, w - 0.24], [(a[0] + c[0]) / 2 + 0.012 * Math.sin(t), (a[1] + c[1]) / 2 - 0.012 * Math.cos(t), 0], { turn: [0, 0, t], r: 0.07, c: 0.004 }); for (const e of [-1, 1]) b.rod('body', TRIM, [1.95, 1.24, e * 0.42], [1.66, 1.36, e * 0.04], 0.008, { r: 0.5, seg: 5 }); }
  for (const e of [-1, 1]) { b.plate('body', GLASS, [[0.72, 1.30], [1.80, 1.30], [1.30, 1.95], [0.72, 1.95]], 0.008, [0, 0, e * (w / 2 + 0.001)], { r: 0.07, c: 0.002 }); b.box('body', TRIM, [0.012, 1.5, 0.004], [0.62, 1.28, e * (w / 2 + 0.001)], { r: 0.6, c: 0 }); b.box('body', TRIM, [0.07, 0.19, 0.12], [1.70, 1.42, e * (w / 2 + 0.09)], { r: 0.5, c: 0.025 }); b.box('body', TRIM, [0.03, 0.03, 0.08], [1.70, 1.36, e * (w / 2 + 0.03)], { r: 0.5, c: 0 }); b.box('body', TRIM, [0.11, 0.028, 0.012], [0.48, 1.16, e * (w / 2 + 0.006)], { r: 0.5, c: 0.004 }); b.box('body', 0xa2a6a4, [3.1, 0.035, 0.008], [-0.98, 1.08, e * (w / 2 + 0.002)], { r: 0.36, c: 0.003 }); b.box('body', 0xa2a6a4, [3.2, 0.03, 0.008], [-0.93, 1.99, e * (w / 2 + 0.002)], { r: 0.36, c: 0.003 }); }
  b.box('body', TRIM, [0.012, 1.5, 0.004], [-0.92, 1.28, w / 2 + 0.001], { r: 0.6, c: 0 }); b.box('body', TRIM, [0.11, 0.028, 0.012], [-0.76, 1.16, w / 2 + 0.006], { r: 0.5, c: 0.004 }); b.box('body', TRIM, [1.5, 0.02, 0.012], [-1.65, 2.04, w / 2 + 0.004], { r: 0.5, c: 0 });
  for (const e of [-1, 1]) { b.box('body', GLASS, [0.008, 0.36, 0.52], [-2.601, 1.70, e * 0.43], { r: 0.07, c: 0.002 }); b.box('body', 0x6c120b, [0.012, 0.34, 0.09], [-2.602, 1.22, e * 0.86], { r: 0.2, c: 0.004 }); b.box('body', 0xd4d7d4, [0.03, 0.11, 0.32], [2.585, 0.90, e * 0.7], { r: 0.12, c: 0.01 }); b.box('body', 0xa55a12, [0.02, 0.045, 0.16], [2.59, 0.80, e * 0.76], { r: 0.2, c: 0.004 }); }
  b.box('body', TRIM, [0.012, 1.5, 0.006], [-2.602, 1.28, 0], { r: 0.6, c: 0 }); b.box('body', TRIM, [0.02, 0.14, 0.03], [-2.61, 1.2, 0.06], { r: 0.5, c: 0.004 }); b.box('body', 0xd9d9d2, [0.006, 0.11, 0.5], [-2.612, 0.84, 0], { r: 0.5, c: 0 });
  // bumpers, the grille, bars on the roof with an amber lamp that is off
  b.box('body', TRIM, [0.16, 0.22, w + 0.02], [2.58, 0.56, 0], { r: 0.6, c: 0.035 }); b.box('body', TRIM, [0.14, 0.2, w + 0.02], [-2.6, 0.54, 0], { r: 0.6, c: 0.03 }); b.box('body', 0x1b1c1e, [0.02, 0.13, 0.9], [2.592, 0.78, 0], { r: 0.6, c: 0.004 }); for (let i = 0; i < 3; i++) b.box('body', 0x33363a, [0.006, 0.012, 0.84], [2.604, 0.745 + 0.036 * i, 0], { r: 0.4, c: 0 }); b.box('body', 0xd9d9d2, [0.006, 0.11, 0.5], [2.662, 0.54, 0], { r: 0.5, c: 0 });
  for (const x of [-1.5, 0.2]) { b.box('body', 0x9da2a4, [0.045, 0.03, w - 0.1], [x, 2.26, 0], { r: 0.35, c: 0.006 }); for (const e of [-1, 1]) b.box('body', TRIM, [0.06, 0.07, 0.04], [x, 2.22, e * (w / 2 - 0.09)], { r: 0.5, c: 0.008 }); } b.turned('body', 0x8a4f10, [[0, 0.07], [0.06, 0.07], [0.085, 0.045], [0.095, 0]], [0.62, 2.17, 0], 'y', { r: 0.2, seg: 14 });
}

/** The mast of the company's own flag: shorter than the red one's, with a foot of concrete. It stands at the origin. */
export const ownMast = (b: Bag, tall: number) => { b.box('body', 0x8d8f8c, [0.5, 0.16, 0.5], [0, 0.08, 0], { r: 0.9, c: 0.02 }); b.bar('metal', 0xc3c7c9, 0.038, tall, [0, 0.16 + tall / 2, 0], 'y', { r: 0.35, seg: 12 }); b.bar('metal', 0xd8b24a, 0.06, 0.05, [0, 0.185 + tall, 0], 'y', { r: 0.3, seg: 12 }); };

/** The fire point: a red board with two extinguishers, a reel of hose and a bucket of sand. It hangs on a wall at z = 0 and looks along +z. */
export function firePoint(b: Bag) {
  b.box('body', RED, [0.95, 1.2, 0.022], [0, 1.18, 0.011], { r: 0.5, c: 0.004 }); b.box('body', 0x8d1409, [0.99, 0.03, 0.03], [0, 1.795, 0.015], { r: 0.5, c: 0.004 });
  for (const [i, x] of [-0.34, -0.12].entries()) { b.turned('body', 0xb01c12, [[0, 0.06], [0.012, 0.075], [0.40, 0.075], [0.45, 0.05], [0.47, 0.026]], [x, 0.74, 0.115], 'y', { r: 0.32, seg: 18 }); b.bar('body', i ? 0x1c2852 : 0xcfcdc4, 0.0765, 0.10, [x, 1.02, 0.115], 'y', { r: 0.4, c: 0, seg: 18 }); b.bar('body', RUBBER, 0.026, 0.05, [x, 1.235, 0.115], 'y', { r: 0.5 }); b.box('body', RUBBER, [0.10, 0.016, 0.022], [x + 0.03, 1.27, 0.115], { r: 0.5, c: 0.004 }); b.pipe('body', RUBBER, [[x - 0.02, 1.24, 0.13], [x - 0.085, 1.2, 0.15], [x - 0.092, 0.95, 0.15], [x - 0.085, 0.82, 0.14]], i ? 0.016 : 0.009, { sides: 6, per: 3, r: 0.7 }); b.box('body', ZINC, [0.19, 0.03, 0.05], [x, 0.9, 0.04], { r: 0.4, c: 0.004 }); }
  // the reel: two discs, the hose wound between them, its nozzle hanging down
  { const at: V3 = [0.22, 1.22, 0.11]; for (const e of [-1, 1]) b.bar('body', 0xb01c12, 0.24, 0.012, [at[0], at[1], at[2] + e * 0.075], 'z', { r: 0.4, c: 0.003, seg: 28 }); for (let i = 0; i < 5; i++) b.turned('body', i % 2 ? 0x6e1710 : 0x7c1b12, [[-0.013, 0.17], [-0.013, 0.20], [0, 0.206], [0.013, 0.20], [0.013, 0.17]], [at[0], at[1], at[2] - 0.056 + 0.028 * i], 'z', { r: 0.7, seg: 28 }); b.bar('body', ZINC, 0.035, 0.19, at, 'z', { r: 0.35, c: 0.006 }); b.pipe('body', 0x7c1b12, [[at[0] + 0.202, at[1], at[2]], [at[0] + 0.222, at[1] - 0.2, at[2] + 0.02], [at[0] + 0.212, at[1] - 0.42, at[2] + 0.02]], 0.013, { sides: 6, per: 3, r: 0.7 }); b.bar('body', 0xb08d3a, 0.012, 0.09, [at[0] + 0.21, at[1] - 0.46, at[2] + 0.02], 'y', { r: 0.3 }); }
  b.turned('body', 0xa81a10, [[0, 0.10], [0.012, 0.105], [0.27, 0.14], [0.275, 0.146]], [-0.22, 0.0, 0.2], 'y', { r: 0.45, seg: 18 }); b.bar('body', 0x9a8a62, 0.132, 0.01, [-0.22, 0.255, 0.2], 'y', { r: 0.95, c: 0, seg: 18 });
}

/** The wall where the jet points: three rows of cast blocks with studs on top, laid like bricks, dark with soot where many jets have reached it. It looks up the range, along −x. */
export function blastWall(b: Bag) {
  const r = rng(77), L = 1.6, H = 0.8, n = Math.round((2 * WALL.half) / L); for (let j = 0; j < WALL.rows; j++) b.box('body', 0x2a2825, [H - 0.018, H - 0.03, L * (n - (j % 2)) - 0.1], [WALL.x, H * (j + 0.5), 0], { r: 0.95, c: 0 }); // the joints are dark: this lies just behind the faces, for out here nothing throws a shadow into a gap
  for (let j = 0; j < WALL.rows; j++) for (let i = 0; i < n - (j % 2); i++) { const z = -WALL.half + L * (i + 0.5 + 0.5 * (j % 2)), soot = Math.max(0, 1 - Math.abs(z) / 4.2) * (1 - 0.3 * j), v = (0.86 + 0.2 * r()) * (1 - 0.5 * soot), c = new THREE.Color(STONE).multiplyScalar(v), at: V3 = [WALL.x + 0.010 * (r() - 0.5), H * (j + 0.5), z + 0.02 * (r() - 0.5)]; b.box('body', c.getHex(), [H, H - 0.014, L - 0.018], at, { r: 0.93, c: 0, turn: [0, 0.004 * (r() - 0.5), 0] }); if (j === WALL.rows - 1 || (j === WALL.rows - 2 && (i === 0 || i === n - 2))) for (const e of [-1, 1]) b.bar('body', c.getHex(), 0.13, 0.07, [at[0], H * (j + 1) + 0.03, z + e * 0.4], 'y', { r: 0.93, c: 0.015, seg: 12 }); }
}

/** A cable that lies on the ground through some points, a little crooked, as nobody lays one straight. */
export function cable(b: Bag, pts: readonly Pt[], seed: number, color = 0x9a4a1a) {
  const r = rng(seed), all: V3[] = []; for (let i = 0; i < pts.length; i++) { const [x, z] = pts[i]; all.push([x, 0.011, z]); if (i + 1 < pts.length) { const [x1, z1] = pts[i + 1], l = Math.hypot(x1 - x, z1 - z), n = Math.max(1, Math.floor(l / 1.6)), ux = (x1 - x) / l, uz = (z1 - z) / l; for (let k = 1; k < n; k++) { const w = 0.07 * (r() - 0.5); all.push([x + (ux * l * k) / n - uz * w, 0.011, z + (uz * l * k) / n + ux * w]); } } }
  b.pipe('body', color, all, 0.0105, { sides: 5, per: 3, r: 0.62 });
}
