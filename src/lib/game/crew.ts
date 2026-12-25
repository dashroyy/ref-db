// The people at the test range: where they walk while a motor is set up, how they run inside when the siren sounds, and how they come out when it is over. Everything follows from one time. While nothing is
// fired that is a clock, on which all of them go round in the same 112 s, so that whoever does not meet anybody today never will. From the siren on it is the time of the firing: at any moment of it
// each of them has one place, also after a jump. Whoever is outside runs for the nearest door, which is shut before the ignition. Nobody is outside while a motor burns.
// The places follow the stand, which grows with the motor (site.ts). All of it is a drawing. Pure: no DOM and no three.js. Metres and seconds; x goes down the range, and the cameras stand at z > 0.
import { along, bend, joints, smooth, spotAt, still, waver, wayOf, PARTS, type Act, type Moment, type Way, type Who } from './gait.ts';
import type { Site } from './site.ts';

/** Buildings that stand outside the shadow map: [x, z, half width, half depth, height]. */
export const HOUSES = [[-2.5, -31.5, 6.4, 2.8, 2.5], [-13.6, -33.4, 3.6, 2.6, 3.1], [-20.4, -30.4, 1.8, 1.6, 2.1], [21.6, -7.6, 1.15, 0.55, 1.45], [-12.2, -9.6, 1.9, 1.5, 2.5]] as const;
/** Two strips of grass: middle, half sizes of the core, and the round of the ends. */
export const ISLES = [{ x: 16.5, z: -12.4, w: 10.4, d: 1.0, r: 1.5 }, { x: 15.8, z: 9.1, w: 8.4, d: 1.8, r: 1.9 }] as const;
/** The doors that they use, the cabin's and both of the long house: the building, and the middle of the door from the middle of its front. */
const LEAF = [[4, -1.1], [0, 4.6], [0, -4.4]] as const;
export const DOORS = LEAF.map(([house, t]) => ({ house, t, x: HOUSES[house][0] + t, z: HOUSES[house][1] + HOUSES[house][3] })), DOOR = { wide: 0.95, high: 2.05, deep: 1.5, swing: 0.4 } as const;
/** The windows that somebody can look out of: the pane as place.ts counts them, its middle, how wide it is, and the building. */
export const PANES = [{ pane: 0, x: -4.4, wide: 1.6, house: 0 }, { pane: 1, x: -1.6, wide: 1.6, house: 0 }, { pane: 3, x: -11.45, wide: 1.5, house: 4 }] as const;
export const SIREN = -6, ROUND = 112, MOST = 6, TOP_PACE = 6.5; // s before ignition; s of one round; people; m/s

type XZ = readonly [number, number];
export type Rect = readonly [x0: number, x1: number, z0: number, z1: number];
/** What the people need to know of the place: the stand, the exit of the motor and half its diameter, m. */
export interface Ground { site: Site; exit: number; R: number }

// ---- what stands in the way ----
/** Half of what lies in front of them: the bed and the motor on it. Nobody goes past this line, or they would stand between a camera and the motor. */
const front = ({ site, R }: Ground) => -Math.max(0.45 * site.s, R + 0.05, 0.32);
export function blocks(g: Ground): Rect[] {
  const { site: q, exit, R } = g, r = q.roof, zp = r.z - 0.28, at = (x: number, z: number, a: number, b = a): Rect => [x - a, x + a, z - b, z + b], all: Rect[] = HOUSES.map(([x, z, w, d]) => at(x, z, w, d));
  all.push([-60, 60, front(g), 60], [q.face - q.block.long, q.face, -q.block.wide / 2, 0], [r.x0 + 0.2, r.x1 - 0.14, -zp - 0.14, -zp + 0.1], [r.x0 + 0.2, r.x0 + 0.5, -zp, 0]); // the thrust block, the braces and the sheets of the shelter
  for (const i of ISLES) all.push(at(i.x, i.z, i.w + i.r + 0.12, i.d + i.r + 0.12)); all.push(at(14.5, -12.6, 0.12), at(-9, -11, 0.12), [-10.35, -8.85, -7.1, -6.1], [-15.3, -13.95, -8.3, -6.9], [-11.25, -10.55, -8.2, -7.87], at(7.6, -5, 0.17), at(18.6, -6.9, 0.17), at(exit + 0.5 + R / 5, -0.45 - R, 0.24)); return all; // kerbs, posts, the fire point, a shrub, a cooler, cones, and the figure for the size
}
const far = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]), NEAR = 0.36, ROUND_IT = 0.40; // m that a way keeps from what stands there, and that its corners do
const hits = (a: XZ, b: XZ, r: Rect, e: number) => { let t0 = 0, t1 = 1; for (const k of [0, 1] as const) { const d = b[k] - a[k], lo = r[2 * k] - e - a[k], hi = r[2 * k + 1] + e - a[k]; if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) return false; continue; } const p = lo / d, q = hi / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } return t0 < t1 - 1e-9; };
export const inside = (p: XZ, r: Rect, e = 0) => p[0] > r[0] - e && p[0] < r[1] + e && p[1] > r[2] - e && p[1] < r[3] + e;
/** How far a point is from a thing, along one of the axes. */
const off = (p: XZ, r: Rect) => Math.max(r[0] - p[0], p[0] - r[1], r[2] - p[1], p[1] - r[3]) - 1e-3;
/** The shortest way round everything, from corner to corner. */
function makeMap(rects: readonly Rect[]) {
  const nodes = rects.flatMap((r): XZ[] => [[r[0], r[2]], [r[0], r[3]], [r[1], r[2]], [r[1], r[3]]].map(([x, z], i) => [x + (i < 2 ? -ROUND_IT : ROUND_IT), z + (i % 2 ? ROUND_IT : -ROUND_IT)])).filter((p) => p[1] < 0 && Math.abs(p[0]) < 32 && p[1] > -36 && !rects.some((r) => inside(p, r, NEAR)));
  /** Somebody may stand nearer to a thing than a way passes it: what they stand at does not hold them. */
  const open = (a: XZ, b: XZ) => !rects.some((r) => { const e = Math.min(NEAR, off(a, r), off(b, r)); return hits(a, b, r, Math.max(0.02, e)); }), link = nodes.map((a) => nodes.map((b) => (a !== b && open(a, b) ? far(a, b) : Infinity)));
  return (a: XZ, b: XZ): XZ[] => {
    if (open(a, b)) return [a, b]; const n = nodes.length, d = nodes.map((p) => (open(a, p) ? far(a, p) : Infinity)), from = new Array<number>(n).fill(-1), done = new Array<boolean>(n).fill(false), end = nodes.map((p) => (open(p, b) ? far(p, b) : Infinity));
    for (;;) { let k = -1; for (let i = 0; i < n; i++) if (!done[i] && d[i] < Infinity && (k < 0 || d[i] < d[k])) k = i; if (k < 0) break; done[k] = true; for (let i = 0; i < n; i++) if (d[k] + link[k][i] < d[i]) { d[i] = d[k] + link[k][i]; from[i] = k; } }
    let k = -1; for (let i = 0; i < n; i++) if (d[i] + end[i] < (k < 0 ? Infinity : d[k] + end[k])) k = i; const out: XZ[] = [b]; for (; k >= 0; k = from[k]) out.unshift(nodes[k]); out.unshift(a); return out;
  };
}

// ---- who they are, and their round ----
/** `to`: a place by name, or a door, behind which they are out of sight. `until`: s of the round. */
interface Stop { to: string | number; act?: Act; until: number }
export interface Person extends Who { stops: Stop[] }
export const PEOPLE: readonly Person[] = [
  { tall: 1.80, wide: 1.04, hips: 1, hat: 1, hair: 0, seed: 0.3, pace: 1.45, holds: 'board', stops: [{ to: 0, until: 4 }, { to: 'nozzle', act: 'look', until: 28 }, { to: 'lead', act: 'bend', until: 39 }, { to: 'note', act: 'write', until: 53 }, { to: 'pit', act: 'look', until: 74 }, { to: 0, until: ROUND }] },
  { tall: 1.66, wide: 0.89, hips: 1.02, hat: 0, hair: 1, seed: 1.7, pace: 1.40, stops: [{ to: 2, until: 0.5 }, { to: 'talkA', act: 'talk', until: 61 }, { to: 'yard', act: 'stand', until: 86 }, { to: 2, until: ROUND }] },
  { tall: 1.86, wide: 1.06, hips: 1, hat: 0, hair: 0, seed: 2.9, pace: 1.52, stops: [{ to: 1, until: 1.5 }, { to: 'talkB', act: 'listen', until: 65 }, { to: 'lamp', act: 'up', until: 84 }, { to: 1, until: ROUND }] },
  { tall: 1.73, wide: 1.0, hips: 1, hat: 1, hair: 0, seed: 4.2, pace: 1.38, stops: [{ to: 1, until: 9 }, { to: 'apron', act: 'crouch', until: 43 }, { to: 'side', act: 'look', until: 60 }, { to: 1, until: ROUND }] },
  { tall: 1.77, wide: 1.02, hips: 1, hat: 1, hair: 0, seed: 5.5, pace: 1.34, stops: [{ to: 1, until: 19 }, { to: 'kerb', act: 'crouch', until: 59 }, { to: 'wall', act: 'listen', until: 100 }, { to: 1, until: ROUND }] },
  { tall: 1.70, wide: 0.92, hips: 1.03, hat: 0, hair: 0, seed: 6.6, pace: 1.48, holds: 'case', stops: [{ to: 0, until: 24 }, { to: 2, until: 70 }, { to: 0, until: ROUND }] },
];
/** Where they stand: x, z, and what they look at. They stand behind the motor as the cameras see it. */
export function places(g: Ground): Record<string, readonly [number, number, number, number]> {
  const f = front(g), e = g.exit, m = Math.max(g.site.face + 0.55, e - 0.62 * Math.min(1.6, e - g.site.head)); return { nozzle: [e + 0.04, f - 0.95, e - 0.05, 0], lead: [m, f - 0.52, m + 0.03, 0], note: [Math.max(m + 0.45, e - 0.2), f - 1.05, e - 0.3, 0], side: [e + 1.35, f - 1.15, e, 0], pit: [-8.3, -5.35, -9.6, -6.6], talkA: [-2.1, -15.6, -1.2, -14.9], talkB: [-1.2, -14.9, -2.1, -15.6], lamp: [12.4, -15.9, 14.5, -12.6], apron: [2.5, -5.6, 1.6, -4.6], yard: [-7.4, -17.8, -3, -12], kerb: [3.75, -11.9, 4.6, -12.5], wall: [5.9, -27.7, 3, -20] };
}
/** After a firing: where they stand and look at the motor, or from further off at what is left of it. */
const after = (g: Ground, lost: boolean): XZ[] => { const f = front(g), e = g.exit, E = Math.max(0.7, e); return lost ? [[E + 0.8, -4.75], [E - 1.7, -6.4], [E - 0.3, -5.9], [E + 1.9, -5.7], [E + 3.0, -4.6], [E + 0.35, -7.1]] : [[e + 0.25, f - 0.95], [E + 2.4, -4.6], [E - 1.1, -5.3], [e + 1.25, f - 1.45], [E + 3.4, -4.0], [E - 0.2, -6.4]]; };
const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

/** One stretch of somebody's day: a way, or a stay, or out of sight. */
interface Piece { a: number; b: number; way?: Way; act?: Act; at?: Moment; hid?: boolean }
export interface Cross { door: number; t: number; who: number }
type Line = { pieces: Piece[]; doors: Cross[] };
const INTO = 0.62; // m behind the front of the house, where they turn aside
/** The way into a door from outside, or out of it. */
function doorway(d: number, out = false): XZ[] { const { x, z } = DOORS[d], p: XZ[] = [[x, z + 1.1], [x, z + 0.1], [x, z - INTO], [x + 1.35, z - INTO - 0.12]]; return out ? p.reverse() : p; }
const crossing = (w: Way, d: number): number => { const f = DOORS[d].z; for (let i = 1; i < w.n; i++) if (Math.abs(w.x[i] - DOORS[d].x) < 1 && (w.z[i - 1] - f) * (w.z[i] - f) <= 0) return w.t[i]; return 0; };
const pieceAt = (p: readonly Piece[], t: number): Piece => { let k = 0; while (k + 1 < p.length && t >= p[k].b) k++; return p[k]; };

/** What one of them does at one moment. */
export interface Now { seen: boolean; m: Moment; act: Act | null; /** Seconds since it began, and until it ends. */ t: number; left: number }
const nowOf = (p: Piece, t: number): Now => (p.hid ? { seen: false, m: p.at!, act: null, t: 0, left: 0 } : p.way ? { seen: true, m: along(p.way, t - p.a), act: null, t: t - p.a, left: p.b - t } : { seen: true, m: p.at!, act: p.act!, t: t - p.a, left: p.b - t });

/** A source of what they do: the round, or a firing. */
export interface Troop { /** Person `i` at a time of this source. */ now(i: number, t: number): Now; /** How far each door stands open, 0–1. */ door(d: number, t: number, many?: number): number; /** One of them writes their joints into `out` from `o` on: returns whether they can be seen. */ draw(out: Float32Array, o: number, i: number, t: number, clock: number): boolean; /** Who is behind which window, looking out, as pane, m from its middle, and how far they are down, m. */ heads(t: number, many?: number): Head[] }
export interface Head { pane: number; x: number; down: number; who: Person }
export interface Fired extends Troop { /** From when on the round goes on, s after ignition, and when the first door opens. */ joins: number; opens: number; starts: number[]; /** The moment that each of them is inside; −Infinity: they were. */ in: number[]; /** What was before it is no longer asked for. */ settle(): void }
const HELD = [PARTS.hat, PARTS.hair, PARTS.board] as number[], keep = new Float32Array(PARTS.many);
const write = (out: Float32Array, o: number, who: Who, q: Now, clock: number, face: { h: number; k: number } | null = null) => joints(out, o, who, q.m, q.act ? { act: q.act, t: q.t, k: Math.min(1, q.t / 0.7, q.left / 0.5) } : null, clock, face);
const open = (list: readonly Cross[], d: number, t: number, many = MOST) => { let k = 0; for (const c of list) if (c.door === d && c.who < many) k = Math.max(k, smooth(c.t - 0.75, c.t - 0.75 + DOOR.swing, t) * (1 - smooth(c.t + 0.22, c.t + 0.22 + DOOR.swing, t))); return k; };

/** All that follows from the place: the ways are laid out once for each stand. */
export function makeRange(g: Ground) {
  const rects = blocks(g), route = makeMap(rects), spots = places(g), indoors = (d: number): Moment => { const { x, z } = DOORS[d]; return still(x + 1.35, z - INTO - 0.12, Math.PI / 2); };
  const spotOf = (to: string | number) => { if (typeof to === 'number') return indoors(to); const [x, z, tx, tz] = spots[to]; return still(x, z, facing(x, z, tx, tz)); }, indoors_ = (q: XZ) => DOORS.some((d) => Math.abs(q[0] - d.x) < 1.8 && q[1] < d.z + 0.35 && q[1] > d.z - DOOR.deep);
  const clear = (b: XZ[]) => rects.every((o) => { const e = Math.min(0.24, off(b[0], o), off(b[b.length - 1], o)); return !b.some((q, i) => i > 0 && !indoors_(q) && !indoors_(b[i - 1]) && hits(b[i - 1], q, o, Math.max(0.02, e))); });
  /** Corners become bends, as wide as there is room for. */
  const bends = (p: XZ[], r = 0.8): XZ[] => { for (const k of [r, 0.6, 0.35]) { const b = bend(p, k); if (clear(b)) return b; } return bend(p, 0.2); };
  const beside = (a: XZ, b: XZ, p: XZ) => { const x = b[0] - a[0], z = b[1] - a[1], u = Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z + 1e-9))); return far([a[0] + u * x, a[1] + u * z], p); };
  /** Round those who stand in the way, on the side that is nearer. */
  const past = (way: XZ[], others: readonly XZ[]): XZ[] => { const p = [...way]; for (let i = 1; i + 1 < p.length; i++) { const o = others.find((e) => far(e, p[i]) < 0.65); if (!o) continue; let least = Infinity, at = p[i]; for (let k = 0; k < 12; k++) { const q: XZ = [o[0] + 0.85 * Math.cos(k * 0.5236), o[1] + 0.85 * Math.sin(k * 0.5236)], long = far(p[i - 1], q) + far(q, p[i + 1]) + 3 * others.reduce((s, e) => s + Math.max(0, 0.65 - Math.min(beside(p[i - 1], q, e), beside(q, p[i + 1], e))), 0); if (long < least && clear([p[i - 1], q, p[i + 1]])) { least = long; at = q; } } p[i] = at; }
    return p.flatMap((b, i) => { if (!i || !others.length) return [b]; const a = p[i - 1], L = far(a, b), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, met = others.map((o) => ({ o, u: (o[0] - a[0]) * ux + (o[1] - a[1]) * uz, d: (o[1] - a[1]) * ux - (o[0] - a[0]) * uz })).filter((q) => Math.abs(q.d) < 0.7 && q.u > 0.35 && q.u < L - 0.35).sort((x, y) => x.u - y.u);
    return [...met.flatMap(({ o, d }): XZ[] => { const side = d > 0 ? -0.85 : 0.85; let best: XZ[] = [], most = 0.3; for (const k of [side, -side, 1.5 * side, -1.5 * side]) { const q: XZ = [o[0] - uz * k, o[1] + ux * k]; if (!clear([a, q, b])) continue; const free = Math.min(...others.map((e) => Math.min(beside(a, q, e), beside(q, b, e)))); if (free > most + 0.02) { most = free; best = [q]; } if (free > 0.65) break; } return best; }), b]; }); };
  /** The way from one place to another; a number is a door. */
  const between = (a: Moment, from: number | null, b: Moment, to: number | null, who: Who, v = who.pace, others: readonly XZ[] = []): Way => { const A: XZ[] = from === null ? [[a.x, a.z]] : doorway(from, true), B: XZ[] = to === null ? [[b.x, b.z]] : doorway(to), mid = route(A[A.length - 1], B[0]); return wayOf(bends(past([...A, ...mid.slice(1, -1), ...B], others)), a.h, b.h, { v }, who.tall); };
  const lines = PEOPLE.map((who, me): Line => {
    const pieces: Piece[] = [], doors: Cross[] = [], n = who.stops.length; let at = 0;
    for (let i = 0; i < n; i++) { const s = who.stops[i], here = spotOf(s.to); pieces.push({ a: at, b: s.until, at: here, act: s.act ?? 'stand', hid: typeof s.to === 'number' }); if (i + 1 === n) break; const q = who.stops[i + 1], from = typeof s.to === 'number' ? s.to : null, to = typeof q.to === 'number' ? q.to : null, way = between(here, from, spotOf(q.to), to, who); pieces.push({ a: s.until, b: s.until + way.time, way }); at = s.until + way.time; if (from !== null) doors.push({ door: from, t: s.until + crossing(way, from), who: me }); if (to !== null) doors.push({ door: to, t: s.until + crossing(way, to), who: me }); }
    return { pieces, doors };
  });
  const turn = (t: number) => ((t % ROUND) + ROUND) % ROUND;
  /** The round that they walk while nothing is fired. */
  const round = (): Troop => { const all = lines.flatMap((l) => l.doors); const now = (i: number, t: number) => { const c = turn(t); return nowOf(pieceAt(lines[i].pieces, c), c); }; return { now, door: (d, t, many) => open(all, d, turn(t), many), draw(out, o, i, t, clock) { const q = now(i, t); if (q.seen) write(out, o, PEOPLE[i], q, clock); return q.seen; }, heads: () => [] }; };

  /** A firing. `from` and `at`: what they were doing, and the time of it, when the clock of the firing stood at `t0`. `end`: when the burn is over, or the case has burst (`lost`). */
  const fire = (from: Troop, at: number, t0: number, end: number, lost: boolean): Fired => {
    let old: Troop | null = from; const before = (i: number, t: number) => old!.now(i, at + t - t0), opens = end + (lost ? 6.5 : 4), people = PEOPLE, STOP = 0.32, late: number[] = [], starts: number[] = [], out: Piece[][] = [], doors: Cross[] = [], home: number[] = [], in_: number[] = [];
    // the siren: whoever is further from a door has heard it first. They stop, look, and run
    const sudden = t0 > SIREN + 0.25, stand = people.map((_, i) => before(i, SIREN + 0.2)), reach = (m: Moment, d: number): XZ[] => { const { x, z } = DOORS[d], w = [[x, z + 0.8], ...doorway(d).slice(1)] as XZ[]; if (Math.abs(m.x - x) < 0.7 && m.z < z + 1.4 && m.z > z - 1) return [[m.x, m.z], ...w.filter((p) => p[1] < m.z - 0.3)]; if (Math.abs(m.x - x) < 1.6 && m.z < z && m.z > z - 1) return [[m.x, m.z], w[3]]; const p = route([m.x, m.z], w[0]); return [...p, ...w.slice(1)]; }, long = (p: XZ[]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
    const choice = stand.map((q) => (q.seen && !sudden ? [0, 1, 2].map((d) => ({ d, long: long(reach(q.m, d)) })).sort((a, b) => a.long - b.long) : null)), order = people.map((_, i) => i).sort((a, b) => (choice[b]?.[0].long ?? 0) - (choice[a]?.[0].long ?? 0)), tracks: { at: XZ[]; d: number }[] = [];
    const doorOf: number[] = people.map((p) => (p.stops[0].to as number)); order.forEach((i, rank) => {
      const who = people[i], c = choice[i]; late[i] = SIREN + 0.05 + 0.05 * rank + 0.04 * ((who.seed * 7) % 1); if (!c) { in_[i] = -Infinity; starts[i] = -Infinity; out[i] = []; home[i] = doorOf[i] = !stand[i].seen && !sudden ? nearest(stand[i].m) : doorOf[i]; return; }
      const ready = late[i] + STOP, m = frozen(i, ready).m; let best: { cost: number; a: number; way: Way; d: number; cross: number; track: XZ[] } | null = null;
      search: for (const { d } of c.slice(0, 2)) for (const lane of [0, 0.45, -0.45]) for (const v of [4.7, 5.3, 5.8, TOP_PACE]) { const p = reach(m, d), pts = p.map((q, k): XZ => (lane && k && k < p.length - 3 ? [q[0] + 0.3 * lane, q[1] + lane] : q)); if (lane && (p.length < 5 || pts.some((q, k) => k && k < p.length - 3 && rects.some((r) => inside(q, r, 0.3))))) continue; const line = bends(pts, 1.1); if (lane && !clear(line)) continue; const way = wayOf(line, m.h, Math.PI / 2, { v: v * (0.97 + 0.03 * ((who.seed * 3) % 1)), up: 6.4, down: 6, quick: true, end: 1.6 }, who.tall), into = crossing(way, d);
        for (const wait of [0, 0.12, 0.25, 0.4, 0.55]) { const a = ready + wait, cross = a + into, track: XZ[] = [], z = DOORS[d].z + 0.3; let cost = 40 * Math.max(0, cross + 1.8) + 300 * Math.max(0, cross + 1.25) + (d === c[0].d ? 0 : 1.5) + 0.3 * v + wait + Math.abs(lane); // rather in good time than fast, and never two at once in a door or on one spot
          for (const o of doors) if (o.door === d) cost += 40 * Math.max(0, 0.42 - Math.abs(o.t - cross)); for (let k = 0; k < 64; k++) { const t = SIREN + 0.1 * k, q = t < a ? ([m.x, m.z] as const) : spotAt(way, t - a); track.push(q); if (q[1] < z || t > a + way.time) continue; for (const o of tracks) { const e = o.at[k]; if (e[1] > DOORS[o.d].z + 0.3) cost += 60 * Math.max(0, 0.7 - Math.hypot(q[0] - e[0], q[1] - e[1])); } }
          if (!best || cost < best.cost) best = { cost, a, way, d, cross, track }; if (cost < 0.3 * v + wait + Math.abs(lane) + 1e-6) break search; } }
      const b = best!; starts[i] = b.a; tracks.push({ at: b.track, d: b.d }); doors.push({ door: b.d, t: b.cross, who: i }); doorOf[i] = home[i] = b.d; in_[i] = b.a + b.way.time; out[i] = [{ a: b.a, b: in_[i], way: b.way }];
    });
    // it is over: one comes out and looks, then the others. They go to the stand, and from there back to where their round begins
    const goes = people.map((_, i) => i).sort((a, b) => (home[a] === 0 ? 0 : 10) + a - ((home[b] === 0 ? 0 : 10) + b)), where = after(g, lost).reduce<XZ[]>((all, [x, z]) => { while (rects.some((r) => inside([x, z], r, 0.42)) || all.some((o) => far(o, [x, z]) < 1)) x += 0.2; return [...all, [x, z]]; }, []), free: number[] = [], stays: number[] = [], spot = (list: Piece[], t: number): readonly [number, number] | null => { const p = pieceAt(list, t); return p.hid ? null : p.way ? spotAt(p.way, t - p.a) : [p.at!.x, p.at!.z]; };
    /** How near somebody comes to the others on a way that starts at `a`, and while they stand before it, from `since` on, and after it. */
    const room = (i: number, way: Way, a: number, since = a, stays_ = 0.5) => { let k = 9; for (let t = since - a; t < way.time + stays_; t += 0.3) { const p = spotAt(way, t); if (indoors_(p)) continue; for (let j = 0; j < MOST; j++) { if (j === i || !out[j].length) continue; const q = spot(out[j], a + t); if (q && !indoors_(q)) k = Math.min(k, far(p, q)); } } return k; };
    /** The first of some moments at which they meet nobody, or else the best of them. */
    const when = (i: number, way: Way, a: number, step: number, n: number, since = Infinity, stays_ = 0.5) => { let best = a, most = -1; for (let k = 0; k < n; k++) { const d = room(i, way, a + k * step, Math.min(since, a + k * step), stays_); if (d > most + 0.02) { most = d; best = a + k * step; } if (d > 0.75) break; } return best; };
    goes.forEach((i, k) => {
      const who = people[i], d = home[i], hid = indoors(d), dx = DOORS[d], first = k === 0, list = out[i], inn = list.length ? list[list.length - 1].b : -Infinity; let t = Math.max(opens + (first ? 0 : 3.6 + 1.25 * k), (free[d] ?? -Infinity) + 1.25), here = hid, fromDoor: number | null = d; const go: Piece[] = [];
      if (first) { const look = still(dx.x + 0.5, dx.z + 2.6, facing(dx.x + 0.5, dx.z + 2.6, g.exit, 0)), way = wayOf(bends([...doorway(d, true), [look.x, look.z]]), hid.h, look.h, { v: 1.2 }, who.tall); free[d] = t; doors.push({ door: d, t: t + crossing(way, d), who: i }); go.push({ a: t, b: t + way.time, way }, { a: t + way.time, b: (t += way.time + 2.6), at: look, act: 'look' }); here = look; fromDoor = null; }
      const [x, z] = where[i], goal = still(x, z, facing(x, z, g.exit - (lost ? 0.6 : 0.2), 0)), way = between(here, fromDoor, goal, null, who, who.pace * 1.06, where.filter((_, j) => j !== i)); if (fromDoor !== null) { t = when(i, way, t, 0.7, 12, Infinity, 9); free[d] = t; doors.push({ door: d, t: t + crossing(way, d), who: i }); }
      list.push({ a: inn, b: go[0]?.a ?? t, at: hid, hid: true }, ...go, { a: t, b: t + way.time, way }, { a: t + way.time, b: Infinity, at: goal, act: lost ? (['hips', 'head', 'look', 'head', 'hips', 'look'] as Act[])[i] : (['write', 'talk', 'cheer', 'cheer', 'look', 'look'] as Act[])[i] }); stays[i] = list.length - 1;
    });
    // and back to where their round begins. When each of them leaves is gone through again until nobody is in the way of another
    const last = goes.map((i) => { const back = people[i].stops[0].to as number; return between(out[i][out[i].length - 1].at!, null, indoors(back), back, people[i], people[i].pace, where.filter((_, j) => j !== i)); }), fine = (i: number, k: number) => { const s = out[i][stays[i]]; return room(i, last[k], s.b, s.a) > 0.6; }, leave = (i: number, k: number) => { const list = out[i], back = people[i].stops[0].to as number, stay = list[stays[i]]; if (stay.b < Infinity && fine(i, k)) return; stay.b = Infinity; list.length = stays[i] + 1; stay.b = when(i, last[k], stay.a + 11 + 2.2 * ((people[i].seed * 5) % 3) + (k ? 0 : 3), 0.8, 14, stay.a); const e = stay.b + last[k].time; list.push({ a: stay.b, b: e, way: last[k] }, { a: e, b: Infinity, at: indoors(back), hid: true }); };
    for (let n = 0; n < 4 && !(n && goes.every(fine)); n++) goes.forEach(leave); const joins = 0.5 + Math.max(...out.map((l) => l[l.length - 1].a)); goes.forEach((i, k) => { const back = people[i].stops[0].to as number; doors.push({ door: back, t: out[i][out[i].length - 2].a + crossing(last[k], back), who: i }); });
    function nearest(m: Moment) { let k = 0; for (let d = 1; d < 3; d++) if (Math.hypot(DOORS[d].x - m.x, DOORS[d].z - m.z) < Math.hypot(DOORS[k].x - m.x, DOORS[k].z - m.z)) k = d; return k; }
    /** They come to a stop, whatever they were at, and stay so. */
    function frozen(i: number, t: number): Now { const q = Math.min(1, Math.max(0, (t - late[i]) / STOP)); return before(i, Math.min(t, late[i]) + STOP * (q - (q * q) / 2)); }
    const again = round(), shut = in_.map((t) => t + 0.3); const troop: Fired = { joins, opens, starts, in: in_, settle() { old = null; },
      now(i, t) { if (t >= joins) return again.now(i, t - joins); if (in_[i] > -Infinity && t < starts[i] && old) return frozen(i, t); if (in_[i] === -Infinity && !sudden && t < SIREN + 0.2 && old) return before(i, t); return nowOf(pieceAt(out[i], t), t); },
      door(d, t, many) { if (t >= joins) return again.door(d, t - joins, many); const was = old && !sudden && t < SIREN + 1.6 ? old.door(d, at + t - t0, many) * (1 - smooth(SIREN + 0.2, SIREN + 1.6, t)) : 0; return Math.max(was, open(doors, d, t, many)); },
      draw(o, n, i, t, clock) {
        const q = troop.now(i, t); if (!q.seen) return false; const s = in_[i] > -Infinity ? starts[i] : Infinity, h = smooth(late[i] - 0.05, late[i] + 0.25, t) * (1 - smooth(s + 0.1, s + 0.5, t)), face = h > 0 && t < joins ? { h: facing(q.m.x, q.m.z, g.site.face, 0.4), k: h } : null; // to the horn over the stand
        write(o, n, people[i], q, clock, face); if (old && t >= s && t < s + 0.3) { const f = frozen(i, s); write(keep, 0, people[i], f, clock, face); const k = smooth(s, s + 0.3, t); for (let j = 8; j < 36; j++) if (!HELD.includes(j)) o[n + j] = keep[j] + (o[n + j] - keep[j]) * k; } return true;
      },
      heads(t, many = MOST) { if (t < SIREN || t > joins) return []; const used = new Map<number, number>(); return people.slice(0, many).flatMap((who, i): Head[] => { const leave = out[i].find((p) => p.hid)!.b - 1.1, came = (shut[i] > -Infinity ? shut[i] : SIREN) + 0.9 + 0.25 * i, house = DOORS[home[i]].house, panes = PANES.filter((p) => p.house === house), k = used.get(house) ?? 0; used.set(house, k + 1); const p = panes[k % panes.length], slot = Math.floor(k / panes.length); if (t < came || t > leave) return [];
        const here = smooth(came, came + 0.6, t) * (1 - smooth(leave - 0.5, leave, t)), duck = lost ? smooth(end + 0.08, end + 0.26, t) * (1 - smooth(end + 1.5 + 0.2 * i, end + 2.6 + 0.2 * i, t)) : 0, x = ([-0.42, 0.40, 0.02, -0.62][slot] ?? 0.6) * (p.wide / 1.6) + 0.05 * Math.sin(3.7 * who.seed); return [{ pane: p.pane, x: x + 0.03 * waver(0.8 * t, who.seed) + 0.5 * (1 - here) * (slot % 2 ? 1 : -1), down: 0.55 * duck + 0.02 * waver(1.1 * t, who.seed + 1) + 0.25 * (1 - here), who }]; }); },
    }; return troop;
  };
  return { round, fire, lines, rects, spots };
}
export type RangeCrew = ReturnType<typeof makeRange>;
