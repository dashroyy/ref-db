// The overhead crane of the machine hall: where its hook is at every moment of a trip. While the plan is played it has just set the case down at the station that is shown, and goes home with an
// empty hook; and while the work is done in another building it carries a case along the aisle. Now and then it goes from bay to bay by itself. No DOM and no three.js. Metres and seconds.
import type { HallPlan } from './hallplan.ts';

/** `hang`: where the hook hangs at home, m over the floor; `high`: where it hangs on its way; `walk`, `rush`: how fast it goes by itself, and while the days of a plan run by, m/s; `hoist`: how fast the rope runs, m/s; `gap`: s between two trips of its own; `over`: how high a case hangs at least; `top`: the highest that the hook goes. */
export const CRANE = { hang: 3.1, high: 4.0, walk: 0.85, rush: 3.4, hoist: 1.0, first: 24, gap: [40, 75], lane: 1.2, over: 2.1, top: 5.0 } as const;
export const homeOf = (p: HallPlan) => ({ x: p.x0 + 1.35 * p.bay, z: 2.4 });
/** One piece of a trip: where the hook is at its end, how long it takes, and whether a case hangs on it all the while. The first one is where the trip begins. */
export interface Leg { x: number; z: number; y: number; secs: number; load: boolean }
/** Where the crane may go: its end carriages stay on the rails, clear of the end walls, and its crab on the bridge. */
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), inX = (p: HallPlan, x: number) => clamp(x, p.x0 + 1.9, p.x1 - 1.9), inZ = (p: HallPlan, z: number) => clamp(z, p.z0 + 1.7, p.z1 - 1.7), way = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.max(Math.abs(b.x - a.x), Math.abs(b.z - a.z));
/** It has set a case down at x, z, on a machine that is `top` high: the empty hook goes up, and then home. */
export function leaving(p: HallPlan, at: { x: number; z: number }, top: number): Leg[] {
  const h = homeOf(p), a = { x: inX(p, at.x), z: inZ(p, at.z) }, low = clamp(top + 0.75, 1.6, CRANE.high - 0.3); return [{ ...a, y: low, secs: 0, load: false }, { ...a, y: CRANE.high, secs: 0.8 + (CRANE.high - low) / CRANE.hoist, load: false }, { ...h, y: CRANE.high, secs: 1.2 + way(a, h) / CRANE.rush, load: false }, { ...h, y: CRANE.hang, secs: 1.4, load: false }];
}
/** A case on its way along the aisle, in the half of the hall that the view of the whole hall looks along (from its right end), towards the eye or away from it. It hangs all the time, and stays there until the next trip. `under`: how far the case reaches down from the hook, m: it goes over the heads of the people. */
export function carrying(p: HallPlan, from: number, under = 1): Leg[] { const low = clamp(CRANE.over + under, CRANE.hang + 0.2, CRANE.top), high = Math.max(CRANE.high, Math.min(CRANE.top, low + 0.4)), here = inX(p, p.x1 - 9.5), there = inX(p, p.x1 - 19), a = Math.abs(from - here) < Math.abs(from - there) ? here : there, b = here + there - a;
  return [{ x: a, z: CRANE.lane, y: high, secs: 0, load: true }, { x: b, z: CRANE.lane, y: high, secs: 1.2 + Math.abs(b - a) / CRANE.rush, load: true }, { x: b, z: CRANE.lane, y: low, secs: 1.6, load: true }]; }
/** Where a thing stands that the crane picks up or sets down: the height is that of its middle, and `turn` is the way that it lies, about the upright, rad. */
export interface Place { x: number; z: number; y: number; turn?: number }
/** The crane carries a thing from one place to another in just `secs`: up, along the hall, and down. `drop`: how far its middle hangs under the hook, m; `R`: how far it reaches down from there. */
export function carryOver(p: HallPlan, a: Place, b: Place, secs: number, drop: number, R: number): Leg[] {
  const ya = a.y + drop, yb = b.y + drop, high = Math.max(ya, yb, Math.min(CRANE.top, Math.max(CRANE.over + drop + R, Math.max(ya, yb) + 0.5))), ax = inX(p, a.x), az = inZ(p, a.z), bx = inX(p, b.x), bz = inZ(p, b.z), up = 0.7 + (high - ya) / CRANE.hoist, down = 0.7 + (high - yb) / CRANE.hoist, on = 0.8 + Math.max(Math.abs(bx - ax), Math.abs(bz - az)) / CRANE.rush, k = secs / (up + on + down);
  return [{ x: ax, z: az, y: ya, secs: 0, load: true }, { x: ax, z: az, y: high, secs: up * k, load: true }, { x: bx, z: bz, y: high, secs: on * k, load: true }, { x: bx, z: bz, y: yb, secs: down * k, load: true }];
}
/** The way a carried thing lies, `t` s into such a trip: it turns while it goes along, by the shorter way, for a case has no front. */
export function turnAt(legs: readonly Leg[], t: number, a: Place, b: Place): number {
  let d = ((b.turn ?? 0) - (a.turn ?? 0)) % Math.PI; if (d > Math.PI / 2 + 1e-9) d -= Math.PI; if (d < -Math.PI / 2 - 1e-9) d += Math.PI; const u = Math.min(1, Math.max(0, (t - legs[1].secs) / legs[2].secs)); return (a.turn ?? 0) + d * u * u * (3 - 2 * u);
}
/** How a case of this length hangs: turned out of the line of the aisle, so far that it still goes between the machines, rad. */
export const slewOf = (L: number) => Math.asin(Math.min(0.87, 2.2 / L));
/** By itself, with nothing on the hook: to a bay that lies some way off. `u`, `v`: 0–1, by lot. */
export function strolling(p: HallPlan, from: { x: number; z: number; y: number }, u: number, v: number): Leg[] {
  const long = p.x1 - p.x0 - 8, left = from.x - p.x0 - 4, far = 5 + 9 * u, on = v < 0.5 ? left - far : left + far, x = inX(p, p.x0 + 4 + (on < 0 || on > long ? (v < 0.5 ? left + far : left - far) : on)), z = inZ(p, 0.4 + 2.4 * v), to = { x, z };
  return [{ ...from, secs: 0, load: false }, { x: from.x, z: from.z, y: CRANE.high - 0.4, secs: 1.4, load: false }, { ...to, y: CRANE.high - 0.4, secs: 1.6 + way(from, to) / CRANE.walk, load: false }, { ...to, y: CRANE.hang, secs: 1.4, load: false }];
}
export const lastsOf = (legs: readonly Leg[]) => legs.reduce((s, l) => s + l.secs, 0);
/** The hook `t` s into a trip. `leg`: which piece it is in; `done`: the trip is over, and the crane stands where the last piece ends. */
export function hookAt(legs: readonly Leg[], t: number): { x: number; z: number; y: number; load: boolean; leg: number; done: boolean } {
  let at = 0; for (let i = 1; i < legs.length; i++) { const a = legs[i - 1], b = legs[i]; if (t < at + b.secs) { const u = Math.max(0, t - at) / b.secs, k = u * u * u * (u * (6 * u - 15) + 10); return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, y: a.y + (b.y - a.y) * k, load: b.load, leg: i, done: false }; } at += b.secs; }
  const e = legs[legs.length - 1]; return { x: e.x, z: e.z, y: e.y, load: e.load, leg: legs.length, done: true };
}
