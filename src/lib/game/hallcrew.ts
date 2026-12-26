// The people in the machine hall (src/game/hall/folk.ts draws them). Two troupes (stage.ts), dealt anew at each visit. In the middle of the hall they work at things that stand there for them: a table with a
// drawing, pallets, a rack, a tool trolley, and a case on the hook of the crane. Others carry, push and sweep along the aisle, or are at the machines. And behind the station that is looked at one or two are
// at work in the lane along the wall. Nearly all of it is plain work. Now and then somebody believes that nobody looks. No DOM and no three.js. Metres and seconds.
import { wayOf, type Act, type Moment } from './gait.ts';
import type { Dealer, Dice } from './deal.ts';
import type { HallPlan, StationKey } from './hallplan.ts';
import { CHORES, SKITS } from './skits.ts';
import { makeTroupe, someone, type Env, type Frame, type Place, type Post, type Troupe } from './stage.ts';
import { far, inside, makeWays, type Rect, type XZ } from './ways.ts';

const S1 = Math.PI, QUARTER = Math.PI / 2;
/** The middle aisle that is free of machines in a hall of every size. */
const AISLE = { z0: -1.95, z1: 3.55 } as const, edges = (p: HallPlan): Rect => [p.x0 + 4.2, Math.min(p.x1 - 6.4, 9.4 * (p.bay / 9)), AISLE.z0, AISLE.z1];

// ---- what stands in the middle for them to work at ----
export type IsleKey = 'table' | 'goods' | 'rack' | 'case' | 'tools' | 'load';
/** `x`, `z`: its middle. `w`, `d`: half of what it takes of the floor. */
export interface Isle { key: IsleKey; x: number; z: number; w: number; d: number }
/** They stand where no station has them before its machine: the cameras of the stations look away from the middle. The load hangs where the hook of the crane is. */
export function isles(p: HallPlan): Isle[] {
  const k = p.bay / 9; return [{ key: 'table', x: 2.6 * k, z: 0.4, w: 0.95, d: 0.45 }, { key: 'goods', x: -6 * k, z: 1.0, w: 1.4, d: 0.42 }, { key: 'rack', x: -5.4 * k, z: -1.15, w: 0.75, d: 0.3 }, { key: 'case', x: 7.1 * k, z: 1.95, w: 0.8, d: 0.2 }, { key: 'tools', x: 8.6 * k, z: 0.3, w: 0.38, d: 0.26 }, { key: 'load', x: p.x0 + 1.35 * p.bay, z: 2.4, w: 0.7, d: 0.22 }];
}
/** What is painted on the floor for them: round the pallets, and, hatched, under the load. */
export const marks = (p: HallPlan) => isles(p).flatMap((q) => (q.key === 'goods' ? [{ x: q.x, z: q.z, w: 2 * q.w + 0.5, d: 2 * q.d + 0.5 }] : q.key === 'load' ? [{ x: q.x, z: q.z - 0.1, w: 2.2, d: 1.3, free: true }] : []));
/** The panel of a station: where it stands, and which way whoever reads it is from it. */
export interface Desk { x: number; z: number; turn: number }
const seat = (x: number, z: number, h: number, acts: readonly Act[], w = 1): Post => ({ x, z, h, acts, w });
export function posts(p: HallPlan, at?: StationKey, desk?: Desk): Post[] {
  const out: Post[] = [], look = ['look', 'nod', 'bend'], talk = ['point', 'look', 'bend', 'talk', 'listen', 'nod'];
  for (const { key, x, z, w, d } of isles(p)) {
    if (key === 'table') out.push(seat(x - 0.5, z + d + 0.4, S1, talk), seat(x + 0.4, z + d + 0.42, S1, talk), seat(x + 0.1, z - d - 0.42, 0, talk));
    else if (key === 'goods') out.push(seat(x - 0.7, z + d + 0.45, S1, ['look', 'bend', 'nod']), seat(x + 0.75, z - d - 0.45, 0, ['look', 'write', 'nod']), seat(x + w + 0.5, z + 0.1, -QUARTER, ['write', 'look', 'point'], 0.7)); else if (key === 'rack') out.push(seat(x + 0.1, z + d + 0.45, S1, look, 0.8));
    else if (key === 'case') out.push(seat(x - 0.35, z + d + 0.42, S1, ['bend', 'look', 'point', 'listen']), seat(x + 0.4, z - d - 0.42, 0, ['write', 'look', 'bend', 'talk'])); else if (key === 'tools') out.push(seat(x, z + d + 0.42, S1, ['bend', 'look', 'bend'], 0.8)); else out.push(seat(x + w + 0.42, z, -QUARTER, ['steady', 'up', 'steady']), seat(x + 0.5, z - 1.5, -0.25, ['pendant', 'up', 'pendant']));
  }
  // at the machines: their backs to the aisle
  for (const s of p.spots) { if (['store', 'gate', 'hall'].includes(s.key)) continue; const x = s.x + (s.turn ? 0.4 : -0.6); if (x > edges(p)[1] + 2 || x < edges(p)[0] - 1) continue; out.push(s.turn ? seat(x, AISLE.z1 + 0.02, 0, ['panel', 'look', 'write'], 0.4) : seat(x, AISLE.z0 - 0.02, S1, ['panel', 'look', 'write'], 0.4)); }
  if (at && desk && !['store', 'gate', 'hall'].includes(at)) out.push(seat(desk.x + 0.62 * Math.sin(desk.turn), desk.z + 0.62 * Math.cos(desk.turn), desk.turn + S1, ['panel', 'look', 'panel'], 2)); return out;
}
/** The middle of the hall, as far as the people need to know it. */
export function middle(p: HallPlan, at?: StationKey, desk?: Desk): Place & { rects: Rect[] } {
  const E = edges(p), rects: Rect[] = isles(p).map((q) => [q.x - q.w, q.x + q.w, q.z - q.d, q.z + q.d] as const), ways = makeWays(rects, ([x, z]) => x > E[0] && x < E[1] + 2 && z > E[2] && z < E[3]), on = (x: number, z: number, e = 0.3) => x > E[0] && x < E[1] && z > E[2] && z < E[3] && !rects.some((r) => inside([x, z], r, e));
  const k = p.bay / 9, half: Record<string, readonly [number, number]> = { aisle: [0.9, 1], long: [2.3, 2], run: [4.7, 0.3] };
  return { rects, posts: posts(p, at, desk), free: on, inside: undefined,
    /** An act is played towards the end that the hall is seen from, and rather at the far end. */
    pitches(tag: string, dice: Dice): Frame[] { const h = half[tag]; if (!h) return []; const all: (Frame & { o: number })[] = []; for (let i = 0; i < 60; i++) { const x = E[0] + 1 + (E[1] - E[0] - 2) * dice(), z = E[2] + 0.5 + (E[3] - E[2] - 1) * dice(), turn = tag === 'aisle' ? QUARTER + 0.9 * (dice() - 0.5) : tag === 'run' ? (dice() < 0.5 ? 0 : S1) + 0.06 * (dice() - 0.5) : dice() < 0.5 ? 0.75 + 0.2 * dice() : S1 - 0.95 + 0.2 * dice(), C = Math.cos(turn), Q = Math.sin(turn); if ([-1, -0.5, 0, 0.5, 1].every((u) => [-0.4, 0.4].every((w) => on(x + u * h[0] * C + w * Q, z - u * h[0] * Q + w * C)))) all.push({ x, z, turn, o: dice() + (x > 1.5 * k ? 0.5 : 0) }); } return all.sort((a, b) => a.o - b.o); },
    way(a, _from, b, _to, who, v, others) { const A: XZ = [a.x, a.z], B: XZ = [b.x, b.z]; return wayOf(ways.bends(ways.past(ways.route(A, B), others)), a.h, b.h, { v }, who.tall); },
    clear(w) { for (let i = 0; i < w.n; i += 2) if (rects.some((r) => inside([w.x[i], w.z[i]], r, 0.2)) || w.z[i] < E[2] - 0.1 || w.z[i] > E[3] + 0.1) return false; return true; },
  };
}
export interface HallDeal { seed: number; n: number; dealer: Dealer; /** False: plain work alone. It may change. */ acts: boolean; /** They stand still, for somebody who asked for less movement. */ calm?: boolean }
const DAY: Env = { hour: 2, wind: 0, rain: false, mood: '' }, SHOP = SKITS.filter((s) => !s.when && s.at.split(' ').some((t) => ['aisle', 'long', 'run'].includes(t)));
/** What somebody has on in the hall: no hoods, and more clipboards. */
const hand = (dice: Dice) => { const w = someone(dice); return !w.holds && dice() < 0.12 ? { ...w, holds: 'board' as const } : w; };
export const crowd = (p: HallPlan, o: HallDeal, at?: StationKey, desk?: Desk): Troupe => makeTroupe(middle(p, at, desk), { seed: o.seed, n: o.n, env: DAY, dealer: o.dealer, get acts() { return o.acts; }, skits: SHOP, chores: o.calm ? undefined : CHORES, often: 0.34, look: hand, gap: [14, 34], first: [2, 16], most: 1 });
/** How much of somebody at x, z is seen, 0–1, when the camera at cx, cz looks at a station: nobody is between them, and nobody stands in the lens. */
export function shows(p: HallPlan, key: StationKey, near: boolean, cx: number, cz: number, x: number, z: number): number {
  const close = Math.min(1, Math.max(0, (Math.hypot(x - cx, z - cz) - 0.9) / 0.8)), s = near ? p.spots.find((q) => q.key === key) : undefined; if (!s || key === 'store' || key === 'gate') return close; const dx = s.x - cx, dz = s.z - cz, L = Math.hypot(dx, dz) || 1, a = ((x - cx) * dx + (z - cz) * dz) / L, b = Math.abs((z - cz) * dx - (x - cx) * dz) / L; if (a < -0.4 || a > L) return close;
  const side = 0.43 * p.bay * (Math.abs(dz) / L) * Math.min(1, Math.max(0.12, a / L)) + 0.4; return close * Math.min(1, Math.max(0, (b - side) / 0.5));
}

// ---- the lane behind a station ----
/** m along the wall from the middle of a station to where somebody in the lane behind it is seen best. */
const SEEN: Partial<Record<StationKey, number>> = { weld: -8.4, flow: 0.4, bar: -1, wound: 1.2, bench: 1.8, pt: 2.5, rt: 2.9, ut: -6.7, proof: 1.8, store: -1.8 };
/** At some stations the picture ends at their shoulders: there somebody crouches at the wall. And at others it would cut off what is held up high. */
export const LOW_ONES = new Set<StationKey>(['bar', 'bench', 'wound', 'proof', 'ut']), CUT = new Set<StationKey>(['flow', 'pt', 'rt']), HIGH_UP = ['balance', 'hatflip', 'yawns'];
/** One or two in the lane behind a station, or null where there is no room for anybody. */
export function lane(p: HallPlan, key: StationKey, o: HallDeal): Troupe | null {
  const spot = p.spots.find((s) => s.key === key); if (!spot || key === 'gate' || key === 'hall') return null; const side = key === 'store', w = side ? 0.5 : spot.turn ? -3.0 : -3.5, C = Math.cos(spot.turn), S = Math.sin(spot.turn), out = side ? 1 : C, room = (u: number) => (side ? u : (Math.min(p.x1 - 0.8, Math.max(p.x0 + 0.8, spot.x + u * out)) - spot.x) * out), to = (u: number, v: number): XZ => [spot.x + u * C + v * S, spot.z - u * S + v * C];
  const A = room(SEEN[key] ?? 0), B = room(A + (side ? -0.9 : A > 0 ? 1.25 : -1.25)), F = room(A + 8 * Math.sign(-A || 1)), low = LOW_ONES.has(key), post = (u: number, v: number, h: number, acts: readonly Act[], f = 1): Post => { const [x, z] = to(u, v); return { x, z, h: h + spot.turn, acts, w: f }; };
  const list = low ? [post(A, w, o.seed % 2 ? S1 : 2.6, ['crouch'])] : [post(A, w, 0.3, ['panel', 'look']), post(B, w, S1, ['look', 'write', 'bend']), ...(side ? [] : [post(F, w, S1, ['write', 'look'], 0.5), post(room(A - 5 * Math.sign(-A || 1)), w, S1, ['write'], 0.4)])], u_ = (x: number, z: number) => (x - spot.x) * C - (z - spot.z) * S, v_ = (x: number, z: number) => (x - spot.x) * S + (z - spot.z) * C;
  const place: Place = { posts: list, free: (x, z) => Math.abs(v_(x, z) - w) < 0.62 && Math.abs(room(u_(x, z)) - u_(x, z)) < 1e-6, pitches: (tag) => (tag === 'lane' && !low ? [{ x: to(A, w)[0], z: to(A, w)[1], turn: spot.turn }] : []),
    /** Along the wall. Whoever has to pass somebody steps out for it. */
    way(a: Moment, _f, b: Moment, _t, who, v, others) { const ua = u_(a.x, a.z), ub = u_(b.x, b.z), va = v_(a.x, a.z), vb = v_(b.x, b.z), d = Math.sign(ub - ua) || 1, by = others.some((q) => { const u = u_(q[0], q[1]); return (u - ua) * d > 0.2 && (ub - u) * d > 0.2; }) && Math.abs(ub - ua) > 1.6, p_: XZ[] = [[ua, va], ...(by ? [[ua + 0.7 * d, w + 0.64], [ub - 0.7 * d, w + 0.64]] as XZ[] : []), [ub, vb]]; return wayOf(p_.map(([u, q]) => to(u, q)), a.h, b.h, { v }, who.tall); } };
  const fits = SKITS.filter((s) => s.at.split(' ').includes('lane') && !(CUT.has(key) && HIGH_UP.includes(s.id)) && !(side && s.n > 1)), n = low || side || o.calm ? 1 : Math.min(2, o.n);
  return makeTroupe(place, { seed: o.seed, n, env: DAY, dealer: o.dealer, get acts() { return o.acts && !low; }, skits: fits, chores: o.calm || low ? undefined : CHORES.filter((s) => s.at.split(' ').includes('lane')), often: 0.3, look: (dice) => ({ ...hand(dice), ...(low ? { holds: undefined } : {}) }), gap: [16, 40], first: o.seed % 5 < 2 ? [2, 5] : [14, 40], most: 1, fixed: low ? list : undefined });
}
export { far };
