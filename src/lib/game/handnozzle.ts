// A nozzle drawn by hand: all that the board (src/game/nozzleboard.ts) knows without a page. The wall is held as shares of the length and of the step from the throat to the exit (profile.ts); here
// its points are moved, added and typed in mm, as the drawing shows them, and the lip is one of them: with it go the length and the exit diameter. Every change goes through setField and tidy of the
// contract, so the board holds only what a link can hold. The flow beside it is that of nozzleflow.ts, the same as in the firing.
import { rangeOf, setField, tidy, FIELDS, LATER } from './contract.ts';
import { billOf } from './cost.ts';
import { cone15, soundProfile, steepOf, wallOf, NEAR, OPENS, POINTS_LEAST, POINTS_MOST, SPAN, STEEP, type Profile, type Wall } from './profile.ts';
import { massOf } from './mass.ts';
import { P_AMB, exitLoss, nozzleLoss, nozzlesOf, propOf, type MotorDesign } from './motor.ts';
import { machFromArea, pressureRatio, separatedThrust } from '../nozzle.ts';
import { MOST_CLIMB, NO_ANSWER, climbOf, flowOf, leavesAt, wallPressure, type NozzleFlow } from './nozzleflow.ts';
import { bellOf, drawnShare, oneOf } from './nozzlepath.ts';
import { overall } from './outline.ts';
import { stepsOf } from './plan.ts';
import { sizeOf } from './size.ts';

const RAD = Math.PI / 180, clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), r4 = (v: number) => +v.toFixed(4), field = (key: string) => [...FIELDS, ...LATER].find((f) => f.key === key)!;
type Pt = [x: number, r: number];
export const wallNow = (d: MotorDesign): Profile => { if (!d.profile) throw new Error('not a nozzle drawn by hand'); return d.profile; };
/** One nozzle of this motor in mm: the radius of its throat and of its lip, and the length from the one to the other. */
export const sizesNow = (d: MotorDesign) => { const n = Math.sqrt(nozzlesOf(d)), rt = d.throatD / 2 / n, re = d.exitD / 2 / n; return { n, rt, re, len: (d.profile ? drawnShare(d) : (oneOf(d).exitX - oneOf(d).throatX) * sizeOf(d) / cone15(rt, re)) * cone15(rt, re) }; };
export const wallIn = (d: MotorDesign): Wall => { const { rt, re, len } = sizesNow(d); return wallOf(wallNow(d), rt, re, len); };
/** The points of the wall, mm from the throat and from the axis: those that are drawn, and the lip as the last one. */
export const pointsOf = (d: MotorDesign): Pt[] => { const { rt, re, len } = sizesNow(d); return [...wallNow(d).pts.map(([u, w]): Pt => [u * len, rt + w * (re - rt)]), [len, re]]; };
const put = (d: MotorDesign, p: Partial<Profile>): MotorDesign => { const q = { ...wallNow(d), ...p }; if (!q.curve) delete q.curve; return tidy({ ...d, profile: soundProfile(q) ?? wallNow(d) }); };

// ---- the points ----
/** What stopped a point: the one before or after it along the wall, the wall before it, which it may not turn back from, or the one behind it. And for the lip the shortest, longest, narrowest and widest cone. */
export type Halt = 'before' | 'after' | 'in' | 'out' | 'short' | 'long' | 'narrow' | 'wide';
/** One point moved to a place in mm, as far as it may go. The last one is the lip: the points between keep their shares, so the whole cone grows with it. */
export function movePoint(d: MotorDesign, i: number, x: number, r: number): { d: MotorDesign; stop: Halt | null } {
  const { n, rt, re, len } = sizesNow(d), P = wallNow(d).pts; let stop: Halt | null = null;
  if (i >= P.length) {
    const [lo, hi] = rangeOf(field('exitD'), d), D = 2 * r * n, e = setField(d, 'exitD', D, true), one = cone15(rt, e.exitD / 2 / n), want = x / one, share = clamp(want, SPAN.len[0], SPAN.len[1]), least = (26 * sizeOf(d)) / n; stop = D > hi + 0.06 ? 'wide' : D < lo - 0.06 || e.exitD > D + 0.06 ? 'narrow' : want > SPAN.len[1] + 1e-3 ? 'long' : want < SPAN.len[0] - 1e-3 || x < least - 0.05 ? 'short' : null;
    return { d: put(e, { len: +share.toFixed(3) }), stop };
  }
  const u = x / len, w = (r - rt) / (re - rt), a = (i ? P[i - 1][0] : 0) + NEAR, b = (P[i + 1]?.[0] ?? 1) - NEAR, c = i ? P[i - 1][1] : 0, e = P[i + 1]?.[1] ?? 1;
  stop = u < a - 1e-3 ? 'before' : u > b + 1e-3 ? 'after' : w < c - 1e-3 ? 'in' : w > e + 1e-3 ? 'out' : null; return { d: put(d, { pts: P.map((q, j): Pt => (j === i ? [r4(clamp(u, a, b)), r4(clamp(w, c, e))] : q)) }), stop };
}
/** A new point on the wall, x mm behind the throat. Null where there is no room for one, or when there are enough. */
export function addPoint(d: MotorDesign, x: number): { d: MotorDesign; i: number } | null {
  const { rt, re, len } = sizesNow(d), P = wallNow(d).pts, u = x / len, k = P.findIndex((q) => q[0] > u), i = k < 0 ? P.length : k, a = (i ? P[i - 1][0] : 0) + NEAR, b = (P[i]?.[0] ?? 1) - NEAR; if (P.length >= POINTS_MOST || b < a) return null;
  const q = clamp(u, a, b); return { d: put(d, { pts: [...P.slice(0, i), [r4(q), r4((wallIn(d).wall(q * len) - rt) / (re - rt))], ...P.slice(i)] }), i };
}
/** Without this point. The lip stays, and so do the last two others. */
export const dropPoint = (d: MotorDesign, i: number): MotorDesign | null => { const P = wallNow(d).pts; return i < P.length && P.length > POINTS_LEAST ? put(d, { pts: P.filter((_, j) => j !== i) }) : null; };
export const setLine = (d: MotorDesign, curve: boolean) => put(d, { curve });
export const setSize = (d: MotorDesign, key: 'deg' | 'in' | 'out' | 'len', v: number) => setField(d, `profile.${key}`, v, true);
/** The steps of the grid, mm. */
export const stepsAt = (d: MotorDesign): number[] => { const k = d.caseOd < 70 ? 0.2 : d.caseOd < 140 ? 0.5 : d.caseOd < 320 ? 1 : d.caseOd < 640 ? 2 : 5; return [0.5, 1, 2, 5].map((v) => +(v * k).toFixed(1)); };
/** Where a point goes that the pointer has brought to (x, r): in line with its two neighbours if it is nearer than `near` mm to that, and else on the grid. */
export function snapPoint(d: MotorDesign, i: number, x: number, r: number, grid: number, near: number): { x: number; r: number; line: boolean } {
  const P = pointsOf(d), a = i ? P[i - 1] : null, b = P[i + 1], step = (v: number) => (grid ? +(Math.round(v / grid) * grid).toFixed(3) : v); const X = step(x); if (a && b) { const at = a[1] + ((X - a[0]) * (b[1] - a[1])) / (b[0] - a[0]); if (Math.abs(at - r) < near) return { x: X, r: at, line: true }; }
  return { x: X, r: step(r), line: false };
}

// ---- shapes to start from ----
const straight = (rt: number, re: number, len: number, out: number, us = [0.35, 0.7]): Profile['pts'] => { const w = wallOf({ out, pts: [], curve: false }, rt, re, len); return us.map((u): Pt => [u, r4((w.wall(u * len) - rt) / (re - rt))]); };
/** The nozzle that a motor has, as a drawn one: the same length and, to a few hundredths of a millimetre, the same wall behind the arc of the throat. */
export function profileFrom(d: MotorDesign): Profile {
  if (d.profile) return d.profile; const { rt, re, len } = sizesNow(d), share = clamp(+(len / cone15(rt, re)).toFixed(3), SPAN.len[0], SPAN.len[1]);
  if (d.contour) { const b = bellOf(rt, re, len, d.contour); return { deg: 42, in: 2, out: 0.382, len: share, pts: [Math.max(0.1, r4((1.35 * b.arc.x) / len)) /* clear of the round of the throat */, 0.25, 0.45, 0.7].map((u): Pt => [u, r4((b.wall(u * len) - rt) / (re - rt))]), curve: true }; }
  // a straight cone starts where the insert ends, and has a slight corner there. Where the corner is too sharp for the calculation, that point moves out by the least that helps
  const o = oneOf(d), k = sizeOf(d), [x0, r0] = o.path[o.path.length - 2], x1 = (x0 - o.throatX) * k, r1 = r0 * k, long = share * cone15(rt, re), of = (v: number): Profile => ({ deg: 42, in: 2, out: 1.4, len: share, pts: [[r4(x1 / long), r4((v - rt) / (re - rt))], [r4((x1 + long) / 2 / long), r4(((v + re) / 2 - rt) / (re - rt))]] });
  if (x1 > NEAR * long && x1 < 0.8 * long) for (let i = 0; i < 25; i++) { const q = of(r1 + 0.01 * i * (re - rt)); if (soundProfile(q) === q && !shapeFault({ ...d, contour: undefined, profile: q } as MotorDesign)) return q; }
  return { deg: 42, in: 2, out: 1.4, len: share, pts: straight(rt, re, long, 1.4) };
}
const withProfile = (d: MotorDesign, p: Profile): MotorDesign => tidy({ ...d, profile: p }), coneOf_ = (d: MotorDesign, deg: number, out: number): Profile => { const { rt, re } = sizesNow(d), a = deg * RAD, rd = out * rt, len = (re - rt - rd * (1 - Math.cos(a))) / Math.tan(a) + rd * Math.sin(a), share = clamp(+(len / cone15(rt, re)).toFixed(3), SPAN.len[0], SPAN.len[1]); return { deg: 42, in: 2, out, len: share, pts: straight(rt, re, share * cone15(rt, re), out) }; };
const bellAs = (d: MotorDesign, share: number): Profile => profileFrom({ ...d, profile: undefined, contour: share } as MotorDesign);
/** `say`: what there is to learn from it. */
export interface Beginning { key: string; name: string; say: string; of(d: MotorDesign): Profile }
export const BEGINNINGS: Beginning[] = [
  { key: 'cone', name: 'Straight cone', say: 'A half-angle of 15°. The gas at the wall leaves at that angle, and 1.7% of the push goes to the sides.', of: (d) => coneOf_(d, 15, 1) },
  { key: 'bell', name: 'Contoured cone', say: 'It opens fast, and then turns the gas back to the axis: less is lost than by a straight cone, in four fifths of its length.', of: (d) => bellAs(d, 0.8) },
  { key: 'short', name: 'Short and wide', say: 'A half-angle of 25°. Short and light, but nearly 5% of the push goes to the sides.', of: (d) => coneOf_(d, 25, 1) },
  { key: 'long', name: 'Long and narrow', say: 'A half-angle of 10°. Less than 1% goes to the sides, for a cone half as long again.', of: (d) => coneOf_(d, 10, 1) },
];
export const beginAs = (d: MotorDesign, key: string): MotorDesign => { const s = BEGINNINGS.find((q) => q.key === key); return s ? withProfile(d, s.of(d)) : d; };
/** The motor with the nozzle that it has, to draw on. */
export const drawnOn = (d: MotorDesign): MotorDesign => (d.profile ? d : withProfile(d, profileFrom(d)));
/** A drawn nozzle for a motor that is made at random: a shape between those above, that the calculation can answer for. The way in goes in wide steps, so that many random motors share a few throats. */
export function randomWall(d: MotorDesign, r: () => number): MotorDesign {
  const base = tidy({ ...d, profile: undefined } as MotorDesign), kind = Math.floor(3 * r()), p = kind ? bellAs(base, 0.65 + 0.4 * r()) : coneOf_(base, 11 + 12 * r(), 0.4 * (1 + Math.floor(3 * r()))), odd = [r(), r(), r(), r()], e = { ...p, deg: 30 + 15 * Math.floor(2 * r()), in: 1 + Math.floor(2 * r()) }, way = withProfile(base, e);
  const q = withProfile(base, { ...e, pts: e.pts.map(([u, w], i): Pt => [u, r4(clamp(w + 0.03 * (odd[i % 4] - 0.5), 0, 1))]) }); return refusal(q, true) ? (refusal(way, true) ? base : way) : q;
}

/** What is other in the points of two drawn nozzles, in words. Its length, its radii and the way in are sizes, and have words of their own. */
export function bentWords(a: MotorDesign, b: MotorDesign): string[] {
  const p = wallNow(a), q = wallNow(b), P = pointsOf(a), Q = pointsOf(b), out: string[] = [], moved = q.pts.map((_, i) => i).filter((i) => p.pts[i] && (p.pts[i][0] !== q.pts[i][0] || p.pts[i][1] !== q.pts[i][1])), at = ([x, r]: Pt) => `${r.toFixed(1)} mm at ${x.toFixed(1)} mm`;
  if (p.pts.length !== q.pts.length) out.push(`Points of the nozzle: ${p.pts.length + 1} to ${q.pts.length + 1}`); else if (moved.length === 1) { const i = moved[0]; out.push(`Point ${i + 1} of the nozzle: ${at(P[i])} to ${at(Q[i])}`); } else if (moved.length) out.push(`Points of the nozzle: ${moved.length} moved`);
  if (!!p.curve !== !!q.curve) out.push(`Wall of the nozzle: ${p.curve ? 'smooth to straight pieces' : 'straight pieces to smooth'}`); return out;
}
/** With the table of the points, all that it takes to draw this nozzle again: for the data sheet. */
export const wallWords = (d: MotorDesign) => { const p = wallNow(d), { rt } = sizesNow(d), mm = (v: number) => v.toFixed(1); return `${nozzlesOf(d) > 1 ? 'Each nozzle' : 'Nozzle'}: the way in comes at ${p.deg}° and is rounded with R\u00a0${mm(p.in * rt)} in front of the throat. Behind it the wall has R\u00a0${mm(p.out * rt)}, and then ${p.curve ? 'a smooth line' : 'straight pieces'} through these points, in mm from the throat and from the axis:`; };

// ---- what the calculation does not answer for ----
/** GAME: from this climb of the pressure on the board warns, and it refuses a wall with the larger one. A real flow leaves the wall somewhere between. */
export const CLIMB = { warn: 1.15, most: MOST_CLIMB };
const deg1 = (v: number) => `${v.toFixed(0)}°`;
/** Why the shape alone cannot be calculated, or null. `at`: the piece of the wall behind that point, 0 at the throat. */
export function shapeFault(d: MotorDesign): { say: string; at: number } | null {
  const w = wallIn(d), P = wallNow(d).pts, { steep, at, first } = steepOf(w); if (w.knots.length < P.length + 2) return { say: 'Point 1 lies in the round behind the throat. Move it towards the exit, or make that radius smaller.', at: 0 };
  if (steep > STEEP + 0.05) return { say: `The wall opens at ${deg1(Math.max(steep, STEEP + 1))} ${at ? `behind point ${at}` : 'behind the throat'}. Above ${STEEP}° a real flow can leave such a wall, and the calculation takes it to stay on.`, at };
  return first < OPENS ? { say: `Behind the throat the wall opens by only ${first.toFixed(1)}°. The calculation starts where it has opened by ${OPENS}°, so give it more room there: point 1 further out, or nearer.`, at: 0 } : null;
}
/** And why the flow has no answer. */
export function flowFault(f: NozzleFlow, k: number): { say: string; at: number } | null {
  const at = (x: number) => Math.max(0, f.wall.knots.filter((q) => q[0] <= x + 1e-6).length - 1), c = climbOf(f);
  if (Number.isNaN(f.lambda)) return { say: `A shock stands across the flow ${(f.m.x * k).toFixed(0)} mm behind the throat, and the gas falls below the speed of sound there. The wall turns back too early or too hard: let it turn further down, and more evenly.`, at: at(f.m.x) };
  return c.most > CLIMB.most ? { say: `On the way down the wall the pressure climbs again, to ${c.most.toFixed(1)} times what it was, ${(c.x * k).toFixed(0)} mm behind the throat. A real flow would leave the wall there, and the calculation leaves that out. Turn the wall back more evenly.`, at: at(c.x) } : null;
}
export const flowIn = (d: MotorDesign, rough = false) => flowOf(wallNow(d), (d.exitD / d.throatD) ** 2, propOf(d).gamma, rough, drawnShare(d));
/** Why this nozzle cannot be used, or null. `rough`: from a coarse throat, ten times as fast, where one of many shapes is picked. */
export const refusal = (d: MotorDesign, rough = false): string | null => (shapeFault(d) ?? flowFault(flowIn(d, rough), sizesNow(d).rt))?.say ?? null;

/** The firing counts a drawn nozzle for which the calculation has no answer as one that loses `NO_ANSWER`. It is said wherever the motor is judged, because a new throat or exit can bring it about without a look at the drawing. Null while there is an answer. */
export const unanswered = (d: MotorDesign): string | null => (d.profile && exitLoss(d, (d.exitD / d.throatD) ** 2) === NO_ANSWER ? `The calculation has no answer for the drawn nozzle at this throat and exit, so ${Math.round(100 * (1 - NO_ANSWER))}% of the push counts as lost. ${refusal(d, true) ?? ''}`.trim() : null);

/** Another throat or exit moves the end of the round behind the throat, and a point can come to lie in it. So where a drawn nozzle would lose its answer by a change of size, its points go along: they keep their
 * place between the end of the round and the lip. The same design again where nothing has to move or nothing helps. */
export function followed(was: MotorDesign, d: MotorDesign): MotorDesign {
  if (!d.profile || !was.profile || d === was || JSON.stringify(was.profile.pts) !== JSON.stringify(d.profile.pts) || unanswered(d) === null || unanswered(was) !== null) return d;
  const from = wallIn(was), [x0, r0] = from.knots[0], a = sizesNow(was), b = sizesNow(d), k = Math.atan(from.slopes[0][1]), rd = d.profile.out * b.rt, x1 = rd * Math.sin(k), r1 = b.rt + rd * (1 - Math.cos(k)), whole = from.knots.length === d.profile.pts.length + 2 && x1 < b.len && r1 < b.re;
  const P = whole ? pointsOf(was).slice(0, -1).map(([x, r]): Pt => [(x1 + ((x - x0) * (b.len - x1)) / (a.len - x0)) / b.len, (r1 + ((r - r0) * (b.re - r1)) / (a.re - r0) - b.rt) / (b.re - b.rt)]) : d.profile.pts, [[u, w], [u2, w2]] = P;
  // where that alone does not do it, the first point moves towards the next one, by the least that helps, or a little further out
  for (const t of [0, 0.1, 0.2, 0.35, 0.5, 0.7]) for (const out of [0, 0.01, 0.02, 0.04]) { const q = put(d, { pts: [[r4(u + t * (u2 - u)), r4(Math.min(w2, w + t * (w2 - w) + out))], ...P.slice(1).map(([x, y]): Pt => [r4(x), r4(y)])] }); if (!shapeFault(q) && unanswered(q) === null) return q; }
  return d;
}

// ---- the numbers beside the drawing ----
/** The nozzle at one chamber pressure. `lost`: the share of the push that goes to the sides. `cf`: thrust ÷ (pressure · throat area), with all losses of the game. `ratio`: mean pressure at the exit ÷ outside. `lip`: the pressure at the wall there ÷ chamber pressure, `leaves`: the chamber pressure below which the gas leaves the wall at the lip, MPa. `cone`: throat to lip, `length`: the whole motor, mm. `mass`: without propellant, kg. `each`, `once`: £, `days`: working days of the exit cone. `impulse`: kN·s, only in the full answer. */
export interface NozzleLive { d: MotorDesign; flow: NozzleFlow; fault: { say: string; at: number } | null; climb: number; lambda: number; lost: number; cf: number; ratio: number; leaves: number; cone: number; length: number; mass: number; throughput: number; each: number; once: number; days: number; impulse: number }
export const lipLeaves = (f: NozzleFlow, pa = P_AMB) => { const w = wallPressure(f); let low = Infinity; for (const v of w) low = Math.min(low, v.p); return low < Infinity ? pa * (2 / (3 * low)) ** (1 / 1.2) : NaN; };
/** All of it but the impulse takes some milliseconds, so it follows the hand. `rough`: with a coarse throat, while the way in is being moved. `drawn`: false for the motor on the bench, whose loss is that of its own formula. */
export function nozzleLive(d: MotorDesign, pc: number, rough = false): NozzleLive {
  const e = drawnOn(d), P = propOf(d), flow = flowIn(e, rough), fault = d.profile ? (shapeFault(d) ?? flowFault(flow, sizesNow(d).rt)) : null, mass = massOf(d, 0), lambda = d.profile ? flow.lambda : exitLoss(d, flow.eps);
  // the thrust by the formula of the firing (thrustOf). While the way in is dragged the share comes from the coarse flow, so that nothing waits for the fine one
  const off = nozzleLoss(d), kept = !fault && !Number.isNaN(lambda) ? lambda : rough ? NO_ANSWER : exitLoss(d, flow.eps) /* as the firing has it: at the edge of what can be answered it takes the side with an answer */, push = separatedThrust(P.gamma, flow.eps, pc, P_AMB, kept), bill = billOf(d, mass.parts, 0, 12).rows.find((q) => q.key === 'nozzle')!, s = sizesNow(d); return { d, flow, fault, climb: climbOf(flow).most, lambda, lost: 1 - kept, cf: (1 - off.particles - off.wall) * Math.max(0, push.cf), ratio: (pc * pressureRatio(machFromArea(flow.eps, P.gamma), P.gamma)) / P_AMB, leaves: lipLeaves(flow), cone: s.len, length: overall(d).length, mass: mass.dry, throughput: flow.throat.mass, each: bill.each, once: bill.once, days: stepsOf(d, 12).find((q) => q.key === 'cone')?.days ?? 0, impulse: NaN };
}

/** What the shape does to the gas, in words, and what would help. `w`: the nozzle on the bench. */
export function verdictOf(l: NozzleLive, w: NozzleLive): { good: boolean; head: string; say: string; how: string } {
  if (l.fault) return { good: false, head: 'The calculation has no answer', say: l.fault.say, how: '' }; const pc = (v: number) => `${(100 * v).toFixed(1)}%`, at = leavesAt(l.flow), wall = Math.max(0, at[at.length - 1][1]), first = Math.atan(l.flow.wall.slopes[0][1]) / RAD, less = w.lost - l.lost, longer = l.cone / w.cone;
  const as = Math.abs(less) < 5e-4 ? 'the same as on the bench' : `against ${pc(w.lost)} on the bench`, long = Math.abs(longer - 1) < 0.01 ? 'as long as the one on the bench' : `${Math.round(Math.abs(longer - 1) * 100)}% ${longer < 1 ? 'shorter' : 'longer'} than the one on the bench`;
  return { good: less > 5e-4, head: `${pc(l.lost)} of the push goes to the sides`, say: `${wall < 1.5 ? 'The gas leaves nearly straight on, also at the wall.' : `On the axis the gas leaves straight on, and at the wall at ${wall.toFixed(0)}°.`} So ${pc(l.lost)} of the push is lost to the sides, ${as}. The cone is ${long}.`,
    how: l.climb > CLIMB.warn ? `The pressure climbs on its way down the wall, by ${Math.round(100 * (l.climb - 1))}%. A real flow may leave the wall there. Turn the wall back more evenly.` : l.lost < 0.008 ? 'There is little left to win: each tenth of a per cent more costs length and mass.' : wall > 9 && first < 1.25 * wall ? 'To lose less, let it open faster behind the throat and turn back before the lip.' : wall > 9 ? 'To lose less, turn the wall back further before the lip, or make the cone longer.' : '' };
}
/** The one small step of a point that sends the least gas to the sides, for the same length and exit. Null when none helps. */
export function betterStep(d: MotorDesign): { d: MotorDesign; words: string; i: number; from: number; to: number } | null {
  if (shapeFault(d)) return null; const now = flowIn(d), P = pointsOf(d), k = d.caseOd / 200, most0 = Number.isNaN(now.lambda) ? 0 : now.lambda; let best: ReturnType<typeof betterStep> = null, most = most0 + 3e-4; if (!most0) return null;
  for (let i = 0; i < P.length - 1; i++) for (const s of [-1.5, -0.5, 0.5, 1.5]) { const r = +(P[i][1] + s * k).toFixed(1), q = movePoint(d, i, P[i][0], r); if (q.stop || shapeFault(q.d)) continue; const f = flowIn(q.d); if (f.lambda > most && climbOf(f).most <= Math.max(CLIMB.warn, climbOf(now).most)) { most = f.lambda; best = { d: q.d, words: `point ${i + 1} ${s < 0 ? 'in' : 'out'} to ${r.toFixed(1)} mm`, i, from: 1 - most0, to: 1 - f.lambda }; } } return best;
}
