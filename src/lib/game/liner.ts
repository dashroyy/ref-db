// The wall of the nozzle after a firing, and what the throat went through. The throat alone changes the burn, so the firing solves it (motor.ts); every other place is solved here afterwards, from the pressure that the firing had,
// and only when somebody looks. The model is that of erosion.ts, and so are its limits: good to a factor of 2 to 3 for a new size or exhaust.
//
//   linerOf(d, f)      every place from the closure to the exit: what it is made of, what it lost and to what, how hot it got, and the wall at any time of the burn
//   throatOf(d, f)     the throat in numbers: when it starts to open, the rate once it is steady, what limits that, the hottest that the surface gets
//   marginsOf(l)       how much of the thickness of each part is left, as the monograph on nozzle design asks for it
import { EROSION, eroder, softer, stepBehind, type Place } from './erosion.ts';
import { actionOf, bendOf, coneOf, insertOf, propOf, throatWallOf, type Firing, type MotorDesign, type ThroatLog } from './motor.ts';
import { wallAt } from './nozzlepath.ts';
import { wallAft } from './nozzleset.ts';
import { nozzlePath } from './outline.ts';
import { nozzlesOf, sizeOf } from './size.ts';

export type Zone = 'entrance' | 'insert' | 'cone';
/** One place of one nozzle: mm along the axis from the middle of the charge, and the radius of the gas side; `t`: thickness there of the part that the gas sees, mm. */
export interface Spot { x: number; r: number; zone: Zone; ratio: number; t: number }
/** `lost`, `struck`, `dep`: mm in all, of it to particles that strike, and of deposit left. `hot`: hottest surface, K. `from`: s at which 0.01 mm is gone, or −1. `throat`: which spot is the throat. `at(t)`: the wall at a time of the burn, mm further out than drawn, less the deposit. */
export interface Liner { spots: Spot[]; lost: number[]; struck: number[]; dep: number[]; hot: number[]; from: number[]; throat: number; times: number[]; at(t: number): Float32Array; worst: { i: number; share: number }; deepest: number }

const N_IN = 14, N_OUT = 22; // places from the closure to the insert, and along the cone; the insert has its own
/** Where to look: closer together at the throat and behind the joints, where the loss changes fast. */
function placesAlong(d: MotorDesign, x0: number, throatX: number, exitX: number): number[] {
  const u = sizeOf(d) / Math.sqrt(nozzlesOf(d)), a = throatX - 36 * u, b = throatX + 24 * u, e = 0.02 * u, even = (p: number, q: number, n: number) => Array.from({ length: n + 1 }, (_, i) => p + ((q - p) * i) / n);
  return [...(a - e > x0 ? even(x0, a - e, N_IN) : []), ...even(a, throatX, 12), ...even(throatX, b, 8).slice(1), ...Array.from({ length: N_OUT + 1 }, (_, i) => b + e + (exitX - b - e) * (i / N_OUT) ** 1.7)];
}
const DEG = 180 / Math.PI, kept = new WeakMap<Firing, { d: MotorDesign; liner: Liner | null }>();
/** The walls of one nozzle after a firing. Null where the throat was held as drawn. The answer is kept with the firing. */
export function linerOf(d: MotorDesign, f: Firing): Liner | null {
  const had = kept.get(f); if (had && had.d === d) return had.liner; const log = f.throat; let liner: Liner | null = null;
  if (log) {
    const { path, throatX, exitX } = nozzlePath(d), g = Math.sqrt(nozzlesOf(d)), at = wallAft(d, path, throatX), xs = placesAlong(d, path[0][0], throatX, exitX), it = xs.indexOf(throatX), D = f.frames[0].throat / g, insert = insertOf(d).loss, cone = coneOf(d).loss, h = 5 * (sizeOf(d) / g);
    const slope = (x: number) => { const a = Math.max(path[0][0], x - h), b = Math.min(exitX, x + h); return Math.atan((wallAt(path, b) - wallAt(path, a)) / g / (b - a)) * DEG; }, spots: Spot[] = []; let steep = 0, joint = -Infinity;
    const places = xs.map((x, i): Place => {
      const w = i === it ? { ratio: 1, insert: true, ...throatWallOf(d) } : at(x), zone: Zone = w.insert ? 'insert' : x < throatX ? 'entrance' : 'cone', loss = w.insert ? insert : cone, a = slope(x), sup = i > it; if (sup) steep = Math.max(steep, a); if (i && zone !== spots[i - 1].zone) joint = softer(w.insert ? cone : insert, loss) ? x : -Infinity;
      spots.push({ x, r: w.r, zone, ratio: Math.max(1, w.ratio), t: w.layers[0].t }); return { ratio: Math.max(1, w.ratio), sup, r: w.r, angle: i === it ? 0 : Math.max(0, sup ? a : -a), turn: sup ? steep - a : 0, layers: w.layers, loss, throat: i === it, step: i !== it && joint > -Infinity ? stepBehind((x - joint) / D) : 1 };
    });
    const e = eroder(propOf(d), places, D, { t0: f.tempC + 273.15, bend: bendOf(d), scale: log.scale, submerged: !!d.submerged }), a = f.frames, times = [a[0].t], rows = [new Float32Array(xs.length)];
    for (let i = 1; i < a.length; i++) { const dt = a[i].t - a[i - 1].t; if (dt <= 0) continue; e.step(dt, a[i - 1].p); times.push(a[i].t); rows.push(Float32Array.from(e.lost, (v, j) => v - e.dep[j])); }
    const lost = [...e.lost], share = lost.map((v, i) => v / spots[i].t), i = share.indexOf(Math.max(...share));
    liner = { spots, lost, struck: [...e.mech], dep: [...e.dep], hot: [...e.hot], from: [...e.onset], throat: it, times, worst: { i, share: share[i] }, deepest: lost.indexOf(Math.max(...lost)), at(t) { let lo = 0, hi = times.length - 1; if (t >= times[hi]) return rows[hi]; if (t <= times[0]) return rows[0]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; } const k = (t - times[lo]) / (times[hi] - times[lo]); return rows[lo].map((v, j) => v + k * (rows[hi][j] - v)); } };
  }
  kept.set(f, { d, liner }); return liner;
}

/**
 * The throat of one nozzle in a firing. `before`, `after`, `least`: mm, the last two with the deposit on it. `starts`: s at which it starts to be lost, or −1. `rate`: mm/s of radius over the second half of the action time, `span`: the times it is taken between, s, and `supply` the share there of what the supply of gas alone would take.
 * `hot`: °C, the hottest of its surface. `limit`: what sets the rate then: the gas that arrives, the chemistry at a cool wall, the heat, for a liner that melts, or a metal that only oxidises slowly.
 */
export interface ThroatStory { before: number; after: number; least: number; lost: number; dep: number; most: number; starts: number; rate: number; span: [number, number]; supply: number; hot: number; limit: 'supply' | 'both' | 'chemistry' | 'heat' | 'metal' | 'none'; log: ThroatLog }
export function throatOf(d: MotorDesign, f: Firing): ThroatStory | null {
  const log = f.throat; if (!log) return null; const g = Math.sqrt(nozzlesOf(d)), a = f.frames, [from, to] = actionOf(a), n = log.t.length, near = (t: number) => { let i = log.t.findIndex((v) => v >= t - 1e-9); return i < 0 ? n - 1 : i; };
  const j = near(to), i = Math.min(j - 1, Math.max(near((from + to) / 2), log.start > 0 ? Math.min(near(log.start), j - 1) : 0)), kind = insertOf(d).loss.kind, rate = i >= 0 && log.t[j] > log.t[i] ? (log.lost[j] - log.lost[i]) / (log.t[j] - log.t[i]) : 0; let s = 0; for (let k = i + 1; k <= j; k++) s += log.regime[k] * (log.t[k] - log.t[k - 1]); const supply = i >= 0 && log.t[j] > log.t[i] ? s / (log.t[j] - log.t[i]) : 0;
  return { before: a[0].throat / g, after: a[a.length - 1].throat / g, least: Math.min(...a.map((q) => q.throat)) / g, lost: log.lost[n - 1], dep: log.dep[n - 1], most: Math.max(...log.dep), starts: log.start, rate, span: [log.t[Math.max(0, i)], log.t[j]], supply, hot: log.hot - 273.15, limit: log.start < 0 ? 'none' : kind === 'melt' || (kind === 'metal' && log.hot > insertOf(d).loss.fail - 1) ? 'heat' : kind === 'metal' ? 'metal' : supply > 0.7 ? 'supply' : supply > 0.25 ? 'both' : 'chemistry', log };
}
/** Where the chemistry hands over to the supply on bulk graphite, °C: a quarter and three quarters of what the supply alone would take, in this model. */
export const BAND = EROSION.BAND.map((k) => k - 273.15) as [number, number];
/** The story of a throat in one sentence, for the working of a line and the results. */
export function inWordsOf(q: ThroatStory): string {
  const mm = (v: number) => v.toFixed(2), hot = `${Math.round(q.hot / 10) * 10} °C`;
  if (q.limit === 'none') return `The throat never starts to wear: its surface gets no hotter than ${hot}.${q.dep > 0.005 ? ` It ends ${mm(q.dep)} mm narrower on each side, because particles froze on it.` : ''}`;
  const why = { supply: 'the supply of oxidising gas limits it, because the surface is hot enough to take all that arrives', both: 'the gas that arrives and the chemistry at the surface limit it together', chemistry: 'the chemistry limits it, because the surface is still too cool to react fast', heat: 'the heat limits it, because the surface melts', metal: 'a metal below its melting point only oxidises, and that is slow', none: '' }[q.limit];
  return `It starts to wear ${q.starts.toFixed(q.starts < 0.095 ? 2 : 1)} s after ignition, and then at ${q.rate.toFixed(3)} mm/s of radius: ${why}. The surface gets to ${hot}.${q.dep > 0.005 ? ` A layer of frozen particles, ${mm(q.dep)} mm thick, is left on it.` : ''}`;
}

// ---- the wall in words and as a picture ----
/** Where a place is, for a sentence. `D`: throat diameter of one nozzle, mm. */
export function whereOf(l: Liner, i: number, D: number): string {
  const q = l.spots[i], T = l.spots[l.throat].x, joint = l.spots.find((s) => s.zone === 'cone'), before = l.spots.filter((s) => s.zone === 'entrance').pop();
  if (i === l.throat) return 'at the throat'; if (q.zone === 'insert') return Math.abs(q.x - T) < 0.15 * D ? 'close to the throat' : q.x < T ? 'in the insert, before the throat' : 'in the insert, behind the throat';
  if (q.zone === 'cone') return joint && q.x - joint.x < 0.25 * D ? 'in the cone, just behind the insert' : 'in the cone'; return before && before.x - q.x < 0.25 * D ? 'in the entrance, just before the insert' : 'in the entrance';
}
/** For each part that the gas sees: the place that loses the largest share of its thickness, the loss and the thickness there, mm, and thickness ÷ loss − 1. Infinity where nothing is lost. */
export function marginsOf(l: Liner): { zone: Zone; i: number; lost: number; t: number; margin: number }[] {
  return (['entrance', 'insert', 'cone'] as Zone[]).flatMap((zone) => { let i = -1; l.spots.forEach((q, j) => { if (q.zone === zone && (i < 0 || l.lost[j] / q.t > l.lost[i] / l.spots[i].t)) i = j; }); return i < 0 ? [] : [{ zone, i, lost: l.lost[i], t: l.spots[i].t, margin: l.lost[i] > 1e-4 ? l.spots[i].t / l.lost[i] - 1 : Infinity }]; });
}
const TIMES = [1, 2, 3, 5, 8, 10, 15, 20, 30, 50, 100];
/** How many times a picture of the whole wall draws the loss larger than it is: the most of these round numbers with which no place goes through half of its part, and the throat opens by no more than a third. */
export function drawnTimes(l: Liner): number {
  const end = l.at(Infinity), r = l.spots[l.throat].r; let most = 0; end.forEach((v, i) => { most = Math.max(most, Math.abs(v) / (0.5 * l.spots[i].t), Math.abs(v) / (0.33 * r)); }); return [...TIMES].reverse().find((k) => k * most <= 1) ?? 1;
}
/** The wall at a time of the burn: mm further out than drawn at a place along the axis, and less than 0 where a deposit stands on it. */
export function wallNow(l: Liner, t: number): (x: number) => number {
  const v = l.at(t), q = l.spots, n = q.length; return (x) => { if (x <= q[0].x) return v[0]; if (x >= q[n - 1].x) return v[n - 1]; let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (q[m].x <= x) lo = m; else hi = m; } return v[lo] + ((v[hi] - v[lo]) * (x - q[lo].x)) / (q[hi].x - q[lo].x || 1); };
}
