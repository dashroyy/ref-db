// Two lines that pull against each other: what meets one costs the other, and whoever follows the advice for one line at a time goes round in a circle: a longer charge for the push, a shorter one for the length, and back. Where no row is enough without a price, this finds two sizes
// that go together, or three where two are not enough, and how far each has to go. Where no sizes do it, one other thing may change with them, such as the propellant. The page offers them as one key under the line (advice.ts, src/game/advise.ts). It changes nothing itself. No page in here.
//
//   bothFitSteps(d, o, key)   in small jobs, one check each: the sizes, the motor with them, and the red lines that it still misses. Null: none were found
//   bothFit(d, o, key)        the same at once, for the tests
//
// How: every size is moved a little, once, and the review says what that does to each line of the contract. From these slopes the best place of each pair is worked out on paper, and the pairs that look best are tried for real, with new slopes from each place.
// Only the review, the judge of every check, says whether a motor is good enough: the line is met, no line is lost that was met, and no other red line is further off. So the key can never send anybody in a circle.
import { burnBackOf, fieldsOf, getField, idOf, rangeOf, reviewSteps, setField, type Check, type Order, type Review } from './contract.ts';
import { costOf } from './cost.ts';
import { swap } from './swap.ts';
import { choiceOf, offered } from './options.ts';
import { fire, type MotorDesign } from './motor.ts';
import { PAIRS, together } from './pairs.ts';
import { stepOf } from './span.ts';

/** `rows`: the sizes that it moves, and first the other choice, where it makes one. 'nozzle' is the throat with the exit in step, 'cover' all of the insulation by the same share; for the first `from` and `to` are of the throat, for the second of the insulation behind the charge. `design`: the motor with them. `left`: the red lines that it still misses, by their keys. */
export interface BothFit { key: string; rows: { size: string; from: number; to: number; /** Another thing and not another size: the option that it takes. */ choice?: string }[]; design: MotorDesign; left: string[]; /** £ more for each motor, where that is more than DEAR. */ dear?: number }
/** GAME: a change that makes the motor dearer by more than this share is said to be dear. */
export const DEAR = 0.1;
/** Tries for real: so many pairs (and threes), each with so many corrections. A try is one check, some tens of ms. Of GOOD answers the better one is taken. */
const PAIRS_TRIED = 7, TURNS = 8, GOOD = 2, SAME = 3 /* pairs with one and the same size */, NEAR = 0.45 /* a size goes no further than by this share of itself at once: beyond it the slopes say nothing */, SPARE = 0.003 /* so far past a limit, as a share of it: sizes come in steps */;
/** What may change along with the sizes when no sizes alone are enough, and how many of them are followed up. */
const THINGS = ['nozzles', 'contour', 'seat', 'zones', 'propellant', 'insert', 'insul', 'caseMat'], THINGS_TRIED = 4;
/** Sizes that belong to another question: the number of bolts, the way in to a drawn throat, the burn itself. */
const NOT = /^(caseOd|profile\.|pins\.|mount\.|r7$|n$|dome$|domeWall$|fillet|rear\.fillet|contour|draft$|open$)/;
interface Lever { key: string; now: number; lo: number; hi: number; step: number; to(d: MotorDesign, v: number): MotorDesign }
const levers = (d: MotorDesign): Lever[] => {
  const fields = fieldsOf(d, false), one = (key: string, to: Lever['to'], name = key): Lever[] => { const f = fields.find((q) => q.key === name); if (!f || (name === 'aftInsulation' && d.aftInsulation === undefined)) return []; const now = getField(d, name), [lo, hi] = rangeOf(f, d), free = name === 'insertT'; /* its range is short */ if (!(Number.isFinite(now) && now > 0)) return []; const step = stepOf(f, d), on = (v: number) => now + Math.trunc((v - now) / step + Math.sign(v - now) * 1e-6) * step; return [{ key, now, lo: on(free ? lo : Math.max(lo, now * (1 - NEAR))), hi: on(free ? hi : Math.min(hi, now * (1 + NEAR))), step, to }]; };
  return [...fields.filter((f) => !NOT.test(f.key)).flatMap((f) => one(f.key, (e, v) => setField(e, f.key, v))), ...one('nozzle', (e, v) => together('nozzle', e, v), 'throatD'), ...(PAIRS.cover.others.some((k) => fields.some((f) => f.key === k)) ? one('cover', (e, v) => together('cover', e, v), 'insulation') : [])];
};
/** Two levers that hold the same size are one. */
const clash = (a: string, b: string) => a === b || [a, b].every((k) => ['throatD', 'exitD', 'nozzle'].includes(k)) && [a, b].includes('nozzle') || [a, b].every((k) => /nsulation|cover/.test(k)) && [a, b].includes('cover');

type Gaps = Map<string, number>; // how far each line is off, as a share of its limit: 0 or less is met
const gapOf = (c: Pick<Check, 'is' | 'need' | 'better'>) => (Number.isFinite(c.is) ? (c.better === 'more' ? c.need - c.is : c.is - c.need) / (Math.abs(c.need) || 1) : 9);
/** One look at a motor. A motor that bursts burns short, and its push is that of the time until then: for the slopes it counts as if it held. */
function* lookAt(d: MotorDesign, o: Order): Generator<void, { r: Review; g: Gaps }> {
  const bb = burnBackOf(d), r = yield* reviewSteps(d, bb, o), g: Gaps = new Map(r.checks.map((c) => [c.key, gapOf(c)])); yield;
  if (r.hot.burst || r.cold.burst) { const c = r.checks.find((q) => q.key === 'impulse'); if (c) g.set('impulse', gapOf({ ...c, is: Math.min(...[o.tHot, o.tCold].map((tempC) => fire(d, { tempC, holds: true }, bb).impulse)) / 1e3 })); yield; }
  return { r, g };
}
type Box = [number, number][];
/** The best place of two or three sizes by their slopes, each as a share of the size. The sum of all that is missed is a surface of flat faces, so its lowest point lies where as many of their edges meet as there are sizes; of equal ones the nearest counts. */
function lowest(keys: string[], g: Gaps, s: Gaps[], box: Box): { x: number[]; miss: number } {
  const n = s.length, E = keys.map((k) => [...s.map((q) => q.get(k) ?? 0), (g.get(k) ?? 0) + SPARE]), unit = (i: number, c: number) => [...s.map((_, j) => (j === i ? 1 : 0)), c], edges = [...E.filter((e) => e.slice(0, n).some((v) => Math.abs(v) > 1e-6)), ...box.flatMap(([lo, hi], i) => [unit(i, -lo), unit(i, -hi), ...(lo < 0 && hi > 0 ? [unit(i, 0)] : [])])];
  let best = { x: s.map(() => 0), miss: Infinity }; const at = (x: number[]) => { for (let i = 0; i < n; i++) if (!(x[i] >= box[i][0] - 1e-9 && x[i] <= box[i][1] + 1e-9)) return; let m = 0; for (const v of x) m += 0.02 * Math.abs(v); for (const e of E) { let v = e[n]; for (let i = 0; i < n; i++) v += e[i] * x[i]; if (v > 0) m += v; } if (m < best.miss) best = { x, miss: m }; };
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
    const a = edges[i], b = edges[j]; if (n === 2) { const D = a[0] * b[1] - a[1] * b[0]; if (Math.abs(D) > 1e-9) at([(a[1] * b[2] - b[1] * a[2]) / D, (b[0] * a[2] - a[0] * b[2]) / D]); continue; }
    const p = a[1] * b[2] - a[2] * b[1], q = a[2] * b[0] - a[0] * b[2], r = a[0] * b[1] - a[1] * b[0]; for (let k = j + 1; k < edges.length; k++) { const c = edges[k], D = p * c[0] + q * c[1] + r * c[2]; if (Math.abs(D) < 1e-9) continue; const det = (u: number, v: number) => a[u] * (b[v] * c[3] - b[3] * c[v]) - a[v] * (b[u] * c[3] - b[3] * c[u]) + a[3] * (b[u] * c[v] - b[v] * c[u]); at([-det(1, 2) / D, det(0, 2) / D, -det(0, 1) / D]); }
  }
  return best;
}

export function* bothFitSteps(d: MotorDesign, o: Order, key: string, late: () => boolean = () => false): Generator<void, BothFit | null> {
  const first = yield* lookAt(d, o), g0 = first.g, line = first.r.checks.find((c) => c.key === key); if (!line || line.pass) return null; const pass = new Map(first.r.checks.map((c) => [c.key, c.pass])), keys = [...g0.keys()];
  /** What one small step of a size does to each line, as if the whole size went by once itself. */
  const slope = function* (l: Lever, at: MotorDesign, v0: number, g: Gaps): Generator<void, Gaps | null> { const h = Math.max(l.step, Math.round((0.03 * l.now) / l.step) * l.step), v = v0 + h <= l.hi + 1e-9 ? v0 + h : v0 - h; if (v < l.lo - 1e-9) return null; const e = l.to(at, v); if (idOf(e) === idOf(at)) return null; const q = yield* lookAt(e, o); return new Map(keys.map((k) => [k, (((q.g.get(k) ?? 9) - (g.get(k) ?? 9)) * l.now) / (v - v0)])); };
  const W = o.weights, good = () => found.filter((f) => !f.left.length).length, sum = (g: Gaps) => [...g.values()].reduce((m, v) => m + Math.max(0, v), 0), up = (was: number, is: number) => Math.max(0, is / was - 1), price = (r: Review, e: MotorDesign) => costOf(e, r.mass.parts, r.nominal.propMass, o.qty).total, cost = price(first.r, d), found: { e: MotorDesign; left: string[]; rank: number; rows: BothFit['rows'] }[] = [];
  /** Two sizes, or three, from a motor `b`: the one on the bench, or that one with another choice (`pre`). Every try is judged against the one on the bench. */
  const search = function* (b: MotorDesign, gb: Gaps, pre: BothFit['rows']): Generator<void, void> {
    const all: { l: Lever; s: Gaps }[] = []; for (const l of levers(b)) { if (late()) break; const s = yield* slope(l, b, l.now, gb); if (s && [...s.values()].some((w) => Math.abs(w) > 1e-6)) all.push({ l, s }); }
    const boxOf = (l: Lever): [number, number] => [l.lo / l.now - 1, l.hi / l.now - 1], rate = (set: typeof all) => ({ set, miss: lowest(keys, gb, set.map((q) => q.s), set.map((q) => boxOf(q.l))).miss }), sets: ReturnType<typeof rate>[] = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (!clash(all[i].l.key, all[j].l.key)) sets.push(rate([all[i], all[j]])); yield; sets.sort((p, q) => p.miss - q.miss);
    interface Place { set: typeof all; s: Gaps[]; g: Gaps; x: number[]; off: number } const places: Place[] = [];
    const attempt = function* (from: Omit<Place, 'off'>): Generator<void, void> {
      // the best place so far, its slopes, and how far from it they are believed: a try that is no better is taken back, and the next one goes less far. Without that it jumped to and fro between two places
      const L = from.set.map((q) => q.l); let at: Place = { ...from, off: sum(from.g) }, near = 1, shrunk = 0; const seen = new Set([idOf(b)]);
      for (let n = 0; n < TURNS && !late(); n++) {
        const here = at, base: Gaps = new Map(keys.map((k) => [k, here.x.reduce((v, xi, i) => v - (here.s[i].get(k) ?? 0) * xi, here.g.get(k) ?? 9)])), box = L.map((l, i): [number, number] => { const [lo, hi] = boxOf(l); return [Math.max(lo, here.x[i] - near), Math.min(hi, here.x[i] + near)]; });
        const to = lowest(keys, base, here.s, box).x, v = L.map((l, i) => Math.min(l.hi, Math.max(l.lo, +(l.now + Math.round((to[i] * l.now) / l.step) * l.step).toFixed(4)))), e = L.reduce((m, l, i) => l.to(m, v[i]), b), id = idOf(e); near = Math.min(near, ...[Math.max(...to.map((t, i) => Math.abs(t - here.x[i])))].filter((w) => w > 0)); if (seen.has(id)) { if (++shrunk > 3) break; near *= 0.4; continue; } seen.add(id);
        const q = yield* lookAt(e, o), c = q.r.checks.find((w) => w.key === key), worse = q.r.checks.some((w) => !w.pass && (pass.get(w.key) !== false || gapOf(w) > (g0.get(w.key) ?? 0) + 1e-6)), x = v.map((w, i) => w / L[i].now - 1), off = sum(q.g);
        if (c?.pass && !worse) { const left = q.r.checks.filter((w) => !w.pass).map((w) => w.key); found.push({ e, left, rows: [...pre, ...L.flatMap((l, i) => (Math.abs(v[i] - l.now) > 1e-9 ? [{ size: l.key, from: l.now, to: v[i] }] : []))], rank: 0.3 * pre.length + 2 * left.length + (W.mass * up(first.r.mass.total, q.r.mass.total)) / 12 + ((W.cost + W.days) * up(cost, price(q.r, e))) / 20 + 0.2 * x.reduce((m, w) => m + Math.abs(w), 0) }); if (!left.length) return; }
        if (off >= here.off - 1e-6) { near *= 0.4; continue; }
        const next: Gaps[] = []; for (let i = 0; i < L.length; i++) next.push((yield* slope(L[i], e, v[i], q.g)) ?? here.s[i]); at = { set: from.set, s: next, g: q.g, x, off }; near *= 1.5; // the slopes from here: a charge does not burn along straight lines
      }
      places.push(at);
    };
    const used = new Map<string, number>(); let tried = 0;
    for (const { set } of sets) { if (late() || good() >= GOOD || tried >= PAIRS_TRIED) break; if (set.some((q) => (used.get(q.l.key) ?? 0) >= SAME)) continue; for (const q of set) used.set(q.l.key, (used.get(q.l.key) ?? 0) + 1); tried++; yield* attempt({ set, s: set.map((q) => q.s), g: gb, x: set.map(() => 0) }); }
    // two are not enough: a third goes with the pairs that came nearest, from the place where they stopped
    if (!good()) { const three = new Map<string, { from: Omit<Place, 'off'>; miss: number }>(); for (const p of places.sort((a, b) => a.off - b.off).slice(0, 4)) { for (const q of all) { if (p.set.some((w) => clash(w.l.key, q.l.key))) continue; const set = [...p.set, q], s = [...p.s, q.s], x = [...p.x, 0], id = set.map((w) => w.l.key).sort().join(), at: Gaps = new Map(keys.map((k) => [k, x.reduce((v, xi, i) => v - (s[i].get(k) ?? 0) * xi, p.g.get(k) ?? 9)])), miss = lowest(keys, at, s, set.map((w) => boxOf(w.l))).miss; if (!(three.get(id)?.miss! <= miss)) three.set(id, { from: { set, s, g: p.g, x }, miss }); } yield; }
      for (const { from } of [...three.values()].sort((p, q) => p.miss - q.miss).slice(0, PAIRS_TRIED)) { if (late() || good() >= GOOD) break; yield* attempt(from); } }
};
  yield* search(d, g0, []);
  // no sizes help: one thing may have to change with them, such as the number of nozzles for a motor that is too long. Each is put in once, and the sizes are looked for with those that come nearest
  if (!found.length) { const near: { e: MotorDesign; g: Gaps; off: number; key: string; v: string }[] = []; for (const name of THINGS) { const c = choiceOf(name); if (c.shown && !c.shown(d)) continue; for (const { option, no } of offered(c, d, o)) { if (no || late() || option.v === c.now(d) || option.v === 'drawn') continue; const e = swap(d, c, option.v).design; if (idOf(e) === idOf(d)) continue; const { g } = yield* lookAt(e, o); near.push({ e, g, off: sum(g), key: name, v: option.v }); } }
    near.sort((a, b) => a.off - b.off); for (const q of near.filter((v, i) => near.slice(0, i).filter((w) => w.key === v.key).length < 2).slice(0, THINGS_TRIED)) { if (late() || found.length) break; yield* search(q.e, q.g, [{ size: q.key, from: 0, to: 0, choice: q.v }]); } }
  const best = found.sort((p, q) => p.rank - q.rank)[0]; if (!best) return null; const more = price((yield* lookAt(best.e, o)).r, best.e) - cost; return { key, rows: best.rows, design: best.e, left: best.left, ...(more > DEAR * cost ? { dear: more } : {}) };
}
export function bothFit(d: MotorDesign, o: Order, key: string): BothFit | null { const s = bothFitSteps(d, o, key); for (;;) { const q = s.next(); if (q.done) return q.value; } }
