// What stands on the test range besides the stand, the shelter and the houses: a trolley and a hoist for the motor, two cameras on tripods, a cabinet of instruments with a lamp, a barrier across the
// track down the range, a flag and a beacon at the long house, a van, a fire point, and a wall of blocks where the jet points. Here is where each of them stands for a stand of every size, when the
// ones that move do so, and what of them is in the way of the people. All of it is a drawing: nothing here is worked out from the thrust, and nothing here counts. Pure: no DOM and no three.js.
// Metres and seconds; x goes down the range, and the cameras stand at z > 0, so everything here stands at z < 0, behind the motor as they see it.
import type { Site } from './site.ts';

/** What the things need to know of the place: the stand, the exit of the motor and half its diameter, m (the same as the people get). */
export interface Spot { site: Site; exit: number; R: number }
export type Box = readonly [x0: number, x1: number, z0: number, z1: number];
export const SIREN_AT = -6; // s before ignition: the siren starts, as in crew.ts

// ---- what stands where it stands, whatever motor is on the stand ----
/** The barrier across the track on the far side of the apron: its pivot, the fork that the boom comes down on, and how long it takes. */
export const GATE = { x: 13, pivot: -9.55, rest: -4.75, high: 0.92, secs: 2.6, up: 1.36 } as const; // high: the hub over the ground. up: how far the boom swings, rad
/** The flag mast at the end of the long house: where, how high, and how long the flag takes to the top. */
export const FLAG = { x: 4.75, z: -28.25, tall: 6.4, secs: 3.4 } as const;
/** The beacon on the roof of the long house, and how often it turns in a second. */
export const BEACON = { x: -0.9, y: 2.67, z: -29.05, turns: 1.4 } as const;
/** The van beside the cabin: its middle, and the way its nose points, rad about y. */
export const VAN = { x: -18.3, z: -9.7, turn: Math.PI, long: 5.2, wide: 1.96 } as const;
/** The fire point on the front of the long house, right of its door. */
export const FIRE = { x: 3.3, z: -28.7 } as const;
/** The wall of blocks at the end of the hard ground. */
export const WALL = { x: 40.4, half: 7.2, rows: 3 } as const;
/** Where the cables of the cameras go into the ground: the pit beside the cabin. */
export const PIT = { x: -9.6, z: -6.05 } as const;

// ---- what follows the stand ----
export interface Layout {
  /** The trolley that the motor came on: its middle, its length and width, and the radius that its saddles are cut for. */ trolley: { x: number; z: number; long: number; wide: number; r: number };
  /** The floor crane under the roof, behind the thrust block: where its mast stands, and the way its jib points. */ hoist: { x: number; z: number; turn: number };
  /** The cabinet of the instruments beside it, with the lamp on top. */ rack: { x: number; z: number };
  /** The cameras: where the tripod stands, how high the lens is, and what it looks at. */ tripods: { x: number; z: number; y: number; to: readonly [number, number, number] }[];
}
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Where the things that follow the stand are, for this stand and this motor. */
export function layoutOf({ site: q, exit, R }: Spot): Layout {
  const u = clamp((R / 0.1) ** 0.7, 0.7, 2.2), long = clamp(1.7 * q.half, 1.1, 3.4), wide = clamp(2.5 * R + 0.3, 0.62, 1.45), y = clamp(q.axis - 0.12, 0.8, 1.5);
  // the trolley stands where somebody already crouches while the motor is set up (the place `apron` of crew.ts looks at 1.6, −4.6), with its end short of that person
  const trolley = { x: 2.2 - long / 2, z: -4.25 - wide / 2, long, wide, r: R }, zr = -(q.roof.z - 1.5), back = Math.min(q.face - q.block.long - 1.3, q.roof.x0 + 4.4);
  return { trolley, hoist: { x: back, z: zr, turn: 0.35 }, rack: { x: Math.max(q.roof.x0 + 1.15, back - 2.3), z: -(q.roof.z - 0.95) },
    tripods: [{ x: exit + 3.7 * u, z: -Math.min(8.6, 2.9 * u + 0.7), y, to: [exit + 0.1, q.axis, 0] }, { x: Math.min(exit + 8.8 * u, 26), z: -Math.min(8.8, 1.5 * u + 0.7), y, to: [exit + 1.6 * u, q.axis, 0] }] };
}
/** The ground that each thing takes, for the people, who go round it: [x0, x1, z0, z1]. */
export function propBlocks(g: Spot): Box[] {
  const { trolley: t, hoist: h, rack: r, tripods } = layoutOf(g), at = (x: number, z: number, a: number, b = a): Box => [x - a, x + a, z - b, z + b], c = Math.abs(Math.cos(VAN.turn)), s = Math.abs(Math.sin(VAN.turn));
  return [at(t.x, t.z, t.long / 2, t.wide / 2), at(h.x + 0.3, h.z, 0.85, 0.55), at(r.x, r.z, 0.36, 0.3), ...tripods.map((p) => at(p.x, p.z, 0.42)),
    [GATE.x - 0.12, GATE.x + 0.12, GATE.pivot - 0.3, GATE.rest + 0.2], at(FLAG.x, FLAG.z, 0.16), at(VAN.x, VAN.z, (VAN.long * c + VAN.wide * s) / 2 + 0.1, (VAN.long * s + VAN.wide * c) / 2 + 0.1), [FIRE.x - 0.62, FIRE.x + 0.62, FIRE.z, FIRE.z + 0.42]];
}

// ---- what moves, by the clock of the firing ----
/** `t`: s after ignition, or a time long before it while nothing is fired. `end`: when the burn is over or the case has burst. */
export interface When { t: number; fired: boolean; end: number; lost: boolean }
/** The range is closed from the siren until the people may come out again (crew.ts lets them out 4 s after the burn, and 6.5 s after a burst). */
export const closedAt = ({ t, fired, end, lost }: When) => fired && t >= SIREN_AT && t < end + (lost ? 6.5 : 4);
/** The lamp on the cabinet: green while the range is open, amber from the siren to the ignition, red while it burns and for three seconds after. */
export const lampAt = (w: When): 'green' | 'amber' | 'red' => (!closedAt(w) ? 'green' : w.t < 0 ? 'amber' : w.t < w.end + 3 ? 'red' : 'amber');
/** Hot metal ticks as it cools: often at first, then less and less. The moments, s after the burn is over, of all the ticks of one firing: the same for the same seed. */
export function ticksOf(seed: number, burn: number): number[] {
  let s = (Math.imul(seed | 0, 2654435761) >>> 0) || 1; const r = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const out: number[] = [], most = clamp(8 + 5 * burn, 10, 26); let t = 0.5 + 0.5 * r(); while (t < most) { out.push(t); t += (0.22 + 0.5 * r()) * (1 + t / 4.5); } return out;
}

// ---- the arrival: the motor comes on its trolley and is lowered onto the stand ----
/** How long it takes, s, and its parts: it rolls in, is lifted off the trolley, swings over the stand, and is let down. */
export const ARRIVE = { secs: 6.2, roll: 2.6, lift: 3.5, over: 4.9 } as const;
const ease = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
/**
 * Where the motor is `t` s after it came, as a way off its place on the stand, m: [along the range, up, away from the cameras]. `wheels`: how far the trolley has still to roll, m.
 * At the end, and for any time after it, the motor is on the stand: [0, 0, 0].
 */
export function arriveAt(t: number, g: Spot): { off: [number, number, number]; wheels: number; hook: number; done: boolean } {
  if (!(t < ARRIVE.secs)) return { off: [0, 0, 0], wheels: 0, hook: 0, done: true };
  const q = layoutOf(g).trolley, top = 0.42 + 0.2 + g.R, mid = g.site.mid, way = 5.5, roll = 1 - ease(0, ARRIVE.roll, t), lift = ease(ARRIVE.roll + 0.1, ARRIVE.lift, t), over = ease(ARRIVE.lift, ARRIVE.over, t), down = ease(ARRIVE.over, ARRIVE.secs, t);
  // on the trolley its middle is over the trolley's; the hook takes it up to clear the bed, across, and down
  const high = g.site.axis + 0.38 + 0.5 * g.R, y0 = top + (high - top) * lift, y = y0 + (g.site.axis - y0) * down, x = (q.x + way * roll - mid) * (1 - over), z = q.z * (1 - over);
  return { off: [x, y - g.site.axis, z], wheels: way * roll, hook: lift * (1 - down), done: false };
}
