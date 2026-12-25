// The design helper, when its plain drafts do not do it: it looks at some thousands of motors on paper, builds the most promising and learns from each how far the paper is off. On paper a motor is
// a table of its burning area against the depth of the flame. With the burn law that gives the time, the levels of the thrust, the throat, the length and how tight the port is, in a few millionths
// of a second. What comes out is then sized with sizeMotor and held against the lines like every other draft: the paper only says where to look.
//
//   shapesFor(D)          the ports that are looked at, for a charge of D mm in a case of 200 mm, each with its table
//   paper(shape, …)       what a motor with that shape, propellant and pressure would do
//   ideas(q, D)           all of them for a question. farFrom(): how far each is from it
//   harder(q, D, make)    the search: builds the most promising, learns, builds the next
//
// Nothing of the physics is new here. The factor for fast gas is a rough line through what the firings of the game do, and it is only used to choose.
import { areaRatio, machFromPressure } from '../nozzle.ts';
import { burnBackOf } from './contract.ts';
import { LOOK_MOTOR as CASE, P_AMB } from './motor.ts';
import { PROPELLANTS } from './stock.ts';
import type { Idea } from './orders.ts';
import type { Port } from '../grain.ts';

/** What the search has to know of a question. `time`: from and to, s. `longest`: mm. The rest are lines of an order that a plain question does not have. */
export interface Aim { od: number; impulse: number; time: [number, number]; longest: number; cold: number; hot: number; factor: number; ash: number; area: number; boost: number; sustain: number; thrust: number; tail: number }
export type Kind = 'star' | 'slots' | 'bore' | 'rod' | 'sticks' | 'end' | 'two';
/** `a`: burning edge at each depth `y`, mm of a case of 200 mm; `open`: the port at the start, `full`: the propellant, both mm². */
interface Table { y: number[]; a: number[]; open: number; full: number }
export interface Shape { kind: Kind; port: Port; web: number; tables: { of: Table; share: number }[]; rear?: Idea['rear']; segments: number; ends: number }
/** What a motor does on paper. s, mm, MPa, kN. `level`: highest ÷ lowest burning area until the flame is at the case. */
export interface Paper { time: number; length: number; cone: number; port: number; boost: number; sustain: number; thrust: number; level: number; charge: number; hot: number }
export interface Guess { shape: Shape; propellant: string; p: number; aft: Aft; is: Paper }
export interface Aft { key: string; idea: Partial<Idea>; cone: number; less: number; exit?: number }

const CF = 1.42, round = (d: number) => (Math.PI * d * d) / 4, tables = new Map<string, Table>();
/** The nozzles that are looked at where the motor may only be so long: a plain one, a short steep one, a bell, one that reaches into the case, and four in a ring. `cone`: its length against the plain one, `less`: what else it saves, diameters. `exit`: exit ÷ outside pressure. */
export const AFTS: Aft[] = [{ key: 'plain', idea: {}, cone: 1, less: 0 }, { key: 'short', idea: { coneDeg: 18 }, cone: 0.66, less: 0, exit: 0.75 }, { key: 'bell', idea: { contour: 0.8 }, cone: 0.8, less: 0 }, { key: 'in', idea: { submerged: 0.2 }, cone: 1, less: 0.2 }, { key: 'four', idea: { nozzles: 4 }, cone: 0.5, less: 0 }];
function tableOf(port: Port, D: number): Table {
  const k = `${D} ${JSON.stringify(port)}`, old = tables.get(k); if (old) return old; const bb = burnBackOf({ ...CASE, segments: 1, ends: 0, insulation: (200 - 2 * CASE.wall - D) / 2, port }, 40, 32), L = CASE.grainLength;
  const all = bb.steps.filter((_, i) => i % 3 === 0 || i === bb.steps.length - 1), t = { y: all.map((s) => s.y), a: all.map((s) => s.burnArea / L), open: bb.portArea0, full: bb.propVolume / L }; tables.set(k, t); if (tables.size > 2500) tables.delete(tables.keys().next().value!); return t;
}
/** A round bore in pieces that burn at both ends, each 1.75 diameters long, and what has no corners at all: worked out by hand. */
const boreTable = (d: number, D: number, long = 350): Table => { const web = (D - d) / 2, y = Array.from({ length: 41 }, (_, i) => (web * i) / 40); return { y, a: y.map((v) => (Math.PI * (d + 2 * v) * (long - 2 * v) + 2 * (round(D) - round(d + 2 * v))) / long), open: round(d), full: round(D) - round(d) }; };
const evenTable = (web: number, edge: number, open: number, full: number): Table => ({ y: [0, web / 2, web], a: [edge, edge, edge], open, full });

/** The shapes for webs from `lo` to `hi`, mm of a case of 200 mm. `two`: with two levels of thrust, a round bore and slots at the nozzle end. */
export function shapesFor(D: number, [lo, hi]: [number, number], two: boolean): Shape[] {
  const out: Shape[] = [], one = (kind: Kind, port: Port, web: number, of: Table, more: Partial<Shape> = {}) => out.push({ kind, port, web, tables: [{ of, share: 1 }], segments: 1, ends: 0, ...more }), webs = Array.from({ length: 13 }, (_, i) => +(D * 0.05 * 1.17 ** i).toFixed(1)).filter((w) => w > 0.8 * lo && w < 1.25 * hi && w < 0.36 * D);
  if (two) {
    for (let d = 48; d <= 100; d += 6) for (const slots of [8, 10]) for (const slotW of [12, 16, 20]) for (const deep of [12, 17, 23]) { const slotD = D - 2 * deep; if (slotD < d + 40) continue; const rear: Port = { kind: 'slots', slots, coreD: d, slotW, slotD }; if (slots * slotW > 0.8 * Math.PI * d) continue;
      const a = plainTable(d, D), b = tableOf(rear, D); for (const share of [0.26, 0.32, 0.38]) out.push({ kind: 'two', port: { kind: 'circular', d }, web: (D - d) / 2, tables: [{ of: a, share: 1 - share }, { of: b, share }], rear: { share, port: rear } as Idea['rear'], segments: 1, ends: 0 }); }
    return out;
  }
  for (const w of webs) {
    const tip = +(D - 2 * w).toFixed(1);
    if (w < 0.3 * D) for (const points of [5, 6, 8, 10]) for (const s of [0.4, 0.5, 0.6]) { const port: Port = { kind: 'star', points, tipD: tip, valleyD: Math.max(24, Math.round(s * tip)) }; one('star', port, w, tableOf(port, D)); }
    if (w < 0.27 * D) for (const slots of [6, 8, 10]) for (const s of [0.42, 0.52, 0.64]) for (const slotW of [9, 13]) { const coreD = Math.max(28, Math.round(s * tip)); if (slots * slotW > 0.8 * Math.PI * coreD || tip - coreD < 1.5 * slotW) continue; const port: Port = { kind: 'slots', slots, slotD: tip, coreD, slotW }; one('slots', port, w, tableOf(port, D)); }
    if (w > 0.1 * D) one('bore', { kind: 'circular', d: tip }, w, boreTable(tip, D), { segments: 2, ends: 2 });
    if (w > 0.07 * D && w < 0.21 * D) one('rod', { kind: 'rod', boreD: tip, rodD: 2 * w } as Port, w, evenTable(w, Math.PI * (tip + 2 * w), round(tip) - round(2 * w), round(D) - round(tip) + round(2 * w)));
    if (w > 0.028 * D && w < 0.06 * D) { const s = (4 * w) / 0.68, b = 0.32 * s; one('sticks', { kind: 'sticks', sticks: 7, stickD: s, stickBore: b } as Port, w, evenTable(w, 7 * Math.PI * (s + b), round(D) - 7 * (round(s) - round(b)), 7 * (round(s) - round(b)))); }
  } return out;
}
const plainTable = (d: number, D: number): Table => { const web = (D - d) / 2, y = Array.from({ length: 33 }, (_, i) => (web * i) / 32); return { y, a: y.map((v) => Math.PI * (d + 2 * v)), open: round(d), full: round(D) - round(d) }; };
const edgeAt = (t: Table, y: number) => { const n = t.y.length; if (y >= t.y[n - 1]) return y > t.y[n - 1] + 1e-9 ? 0 : t.a[n - 1]; let i = 1; while (t.y[i] < y) i++; const f = (y - t.y[i - 1]) / (t.y[i] - t.y[i - 1] || 1); return t.a[i - 1] + f * (t.a[i] - t.a[i - 1]); };

const hotter = (P: { sigmaP: number; n: number }, dT: number) => Math.exp((P.sigmaP * dT) / (1 - P.n));
/** What a motor of this shape would do with a propellant and a peak at 20 °C, MPa. */
export function paper(s: Shape, propellant: string, p20: number, q: Aim): Paper {
  const P = PROPELLANTS[propellant], k = q.od / 200, I = q.impulse * 1e3, full = s.tables.reduce((v, t) => v + t.share * t.of.full, 0), L = I / (P.rhoP * 1e-9 * full * k * k * P.cStar * CF * 0.98), rate = (p: number) => P.a * Math.max(p, 1e-4) ** P.n, N = 32;
  const end = Math.max(...s.tables.map((t) => t.of.y[t.of.y.length - 1])), step = end / N, a: number[] = [], gone: number[] = []; for (let i = 0; i <= N; i++) { a.push(s.tables.reduce((v, t) => v + t.share * edgeAt(t.of, i * step), 0)); gone.push(i ? gone[i - 1] + ((a[i - 1] + a[i]) / 2) * step : 0); }
  // the throat for the largest area. Fast gas in a tight port counts: with propellant A at 7 MPa it brings about three tenths more gas at a port of twice the throat, and an eighth at three times. A fast propellant hardly feels it
  const front = s.tables[0].of.open * k * k, back = (s.tables[1] ?? s.tables[0]).of.open * k * k, throat = (edge: number) => (P.rhoP * (rate(p20) / 1000) * edge * k * L * P.cStar) / (p20 * 1e6); let eff = a, At = throat(Math.max(...a)), J = 0; const first = s.tables[1] ? (s.tables[0].share * s.tables[0].of.a[0]) / a[0] : 1, feels = (0.3 * 7.9) / rate(p20);
  for (let i = 0; i < 3; i++) { J = Math.min(front / At / first, back / At); eff = a.map((v, j) => v * (1 + feels * (2 / (J * (1 + (gone[j] * k * k) / Math.min(front, back)))) ** 2.1)); At = throat(Math.max(...eff)); }
  const top = Math.max(...eff), p = eff.map((v) => p20 * (v / top) ** (1 / (1 - P.n))), t = [0], sum = [0]; for (let i = 1; i <= N; i++) { t.push(t[i - 1] + (step * k) / ((rate(p[i]) + rate(p[i - 1])) / 2)); sum.push(sum[i - 1] + ((p[i] + p[i - 1]) / 2) * (t[i] - t[i - 1])); }
  let last = N; while (last > 1 && p[last] < 0.1 * p20) last--; const all = sum[N], when = (share: number) => { let i = 1; while (i < N && sum[i] < share * all) i++; const f = (share * all - sum[i - 1]) / (sum[i] - sum[i - 1] || 1); return { t: t[i - 1] + f * (t[i] - t[i - 1]), p: p[i - 1] + f * (p[i] - p[i - 1]) }; };
  const x = when(0.25), b = when(0.4), e = when(0.9), mid = [b.p, e.p, ...p.filter((_, i) => sum[i] >= 0.4 * all && sum[i] <= 0.9 * all)], main = (v: number[]) => v.filter((_, i) => i * step <= 0.985 * s.web || i < 2), least = Math.min(...main(p)), dt = Math.sqrt((4 * At) / Math.PI);
  const exit = Math.min(0.92 * q.od, dt * Math.sqrt(areaRatio(machFromPressure(Math.min(0.5, (0.46 * P_AMB) / (least * hotter(P, q.cold - 20))), P.gamma), P.gamma))), cone = (exit - dt) / 2 / Math.tan(Math.PI / 12), up = hotter(P, q.hot - 20);
  return { time: t[last], charge: L, length: L + 1.03 * q.od + cone + q.tail, cone, port: J, boost: (0.25 / x.t) / (0.5 / (e.t - b.t)), sustain: Math.max(...mid) / Math.min(...mid), thrust: ((I / all) * p20 * up) / 1e3, level: Math.max(...main(a)) / Math.min(...main(a)), hot: p20 * up };
}
/** An end burner: its length is its time. The side of its case lies bare behind the flame, so its liner grows with the time: about 5.4 mm and 0.11 mm for each second, in any diameter. A low pressure gives less thrust for the same gas. Both are read off motors that the game sized. */
export function paperEnd(D: number, propellant: string, p20: number, q: Aim): Paper {
  const P = PROPELLANTS[propellant], full = (d: number) => ((11 / p20) ** 0.16 * 0.94 * q.impulse * 1e3) / (P.rhoP * 1e-9 * round(d) * P.cStar * CF), up = hotter(P, q.hot - 20); let L = 0, time = 0, d = (D * q.od) / 200;
  for (let i = 0; i < 4; i++) { L = full(d); time = (1.02 * L) / (P.a * p20 ** P.n); d = Math.max(0.5 * q.od, 0.988 * q.od - 2 * (5.4 + 0.11 * time)); }
  return { time, charge: L, length: L + 1.2 * q.od + q.tail, cone: 0, port: Infinity, boost: 1, sustain: 1, thrust: (q.impulse / time) * up * 1.03, level: 1, hot: p20 * up };
}
/** The same motor with another nozzle: only its length changes. */
const withAft = (m: Paper, od: number, aft: Aft): Paper => ({ ...m, length: m.length - m.cone * (1 - aft.cone) - aft.less * od });
/** By how much the paper has been off so far for a kind of charge: factors, and mm for the length. */
export type Off = Record<'time' | 'port' | 'boost' | 'sustain' | 'thrust' | 'level', number> & { length: number };
export const NO_OFF: Off = { time: 1, port: 1, boost: 1, sustain: 1, thrust: 1, level: 1, length: 0 };
/** How far a motor on paper is from the question: 0 if it should do all of it with some room, because the paper is only good to a few parts in a hundred. A length that is missed is worse than a time, because a change of the pressure mends the time. */
export function farFrom(g: Guess, q: Aim, o: Off = NO_OFF): number {
  const m = g.is, over = (is: number, most: number, room: number) => (Number.isFinite(most) ? Math.max(0, Math.log(is / most) + room) : 0), time = m.time * o.time, [lo, hi] = q.time, slack = lo > 0 ? Math.min(0.06, Math.log(hi / lo) / 3) : 0.06, max = PROPELLANTS[g.propellant].range[1], slim = m.charge / q.od;
  return over(time, hi, slack) + (lo > 0 ? over(lo, time, slack) : 0) + 2 * over(m.length + o.length, q.longest, 0.01) + 1.2 * over(2, m.port * o.port, 0.1) + (q.boost ? 1.5 * over(q.boost, m.boost * o.boost, 0.03) + over(m.sustain * o.sustain, q.sustain, 0.03) : 0) + over(m.thrust * o.thrust, q.thrust, 0.04) + 0.5 * over(m.level * o.level, q.area, 0.03) + 1.5 * over(m.hot, max, 0) + 1.5 * over(slim, g.shape.kind === 'sticks' ? 7 : g.shape.kind === 'end' ? 2.35 /* its charge may be 2.5 diameters long */ : 8.5, 0) + over(0.8, slim, 0);
}
/** The narrowest case, mm, in which a burn as long as this can be made, or null. Only what burns long is looked at, a round bore in pieces and an end burner, and `sure` is how far on paper it has to be on the safe side. `room`: the charge in a case, on the diameter of one of 200 mm. */
export function widerFor(q: Aim, room: (od: number) => number, sure = 0.04): number | null {
  const keys = Object.keys(PROPELLANTS).filter((k) => PROPELLANTS[k].ash <= q.ash), least = q.time[0] * (1 + sure), end: Shape = { kind: 'end', port: { kind: 'end' }, web: 0, tables: [], segments: 1, ends: 0 }, aft = AFTS[0], ok = (shape: Shape, propellant: string, p: number, is: Paper, at: Aim) => farFrom({ shape, propellant, p, aft, is }, at) <= 0;
  for (let od = 10 * Math.ceil((1.05 * q.od) / 10); od <= 1000; od += 10) {
    const D = room(od), at: Aim = { ...q, od, time: [least, q.time[1] / (1 + sure)] }; for (const key of keys) for (const p of [4.5, 5.5, 7, 8.5, 10, 12.5]) {
      const P = PROPELLANTS[key]; if (p < P.range[0] || p > P.range[1]) continue; if (ok(end, key, p, paperEnd(D, key, p, at), at)) return od;
      for (const w of [0.34, 0.3, 0.26, 0.22]) { if ((w * D * od) / 200 / (P.a * p ** P.n) < 0.8 * least) break; const d = D * (1 - 2 * w), s: Shape = { kind: 'bore', port: { kind: 'circular', d }, web: w * D, tables: [{ of: boreTable(d, D), share: 1 }], segments: 2, ends: 2 }; if (ok(s, key, p, paper(s, key, p, at), at)) return od; }
    }
  } return null;
}
/** Everything that is looked at for a question. `D`: the charge in a case of 200 mm. */
export function ideas(q: Aim, D: number): Guess[] {
  const keys = Object.keys(PROPELLANTS).filter((k) => PROPELLANTS[k].ash <= q.ash), pressures = (k: string) => [3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 9.5, 11, 12.5].filter((p) => p >= PROPELLANTS[k].range[0] && p <= PROPELLANTS[k].range[1]), afts = Number.isFinite(q.longest) ? AFTS.slice(0, q.tail ? 3 : 5) : AFTS.slice(0, 1), out: Guess[] = [];
  const add = (shape: Shape, propellant: string, p: number, is: Paper) => { for (const aft of afts) if (is.cone || aft.key === 'plain' || aft.key === 'in') out.push({ shape, propellant, p, aft, is: withAft(is, q.od, aft) }); }, rates = keys.flatMap((k) => pressures(k).map((p) => PROPELLANTS[k].a * (0.9 * p) ** PROPELLANTS[k].n)), k = q.od / 200;
  const webs: [number, number] = [(Math.min(...rates) * (q.time[0] || 0.4 * q.time[1])) / k, (Math.max(...rates) * q.time[1]) / k]; for (const shape of shapesFor(D, Number.isFinite(q.time[1]) ? webs : [q.time[0] ? webs[0] : 0, D], q.boost > 0)) for (const key of keys) for (const p of pressures(key)) { const soon = (shape.web * k) / (PROPELLANTS[key].a * p ** PROPELLANTS[key].n); if (soon < 1.3 * q.time[1] && 4 * soon > q.time[0]) add(shape, key, p, paper(shape, key, p, q)); }
  if (!q.boost) { const shape: Shape = { kind: 'end', port: { kind: 'end' }, web: 0, tables: [], segments: 1, ends: 0 }; for (const key of keys) for (const p of pressures(key)) add(shape, key, p, paperEnd(D, key, p, q)); }
  return out;
}

/** A motor that was built from a guess: what it does, for the paper to learn from, and by how much it misses its lines. 0: it meets all of them. */
export interface Built<T> { it: T; did: Partial<Record<Exclude<keyof Off, 'length'>, number>> & { length: number }; far: number }
/**
 * The search itself: always the most promising idea next, one build at each step. After each one the ideas of its kind are judged with what the paper was off by. An idea much like one that was built is put back, so that a
 * whole family that cannot do it does not use up the time. It ends after `most` builds, or when `enough` of them meet every line.
 */
export function* harder<T>(q: Aim, D: number, make: (g: Guess) => Built<T> | null, most: number, enough: number, taste: (g: Guess) => number): Generator<Built<T> | null> {
  const all = ideas(q, D).filter((g) => farFrom(g, q) < 1.2), off = new Map<Kind, Off>(), built = new Map<string, number>(), done = new Set<Guess>(), like = (g: Guess) => `${g.shape.kind} ${g.propellant}`; let fit = 0;
  for (let n = 0; n < most && fit < enough; n++) {
    let best: Guess | null = null, least = Infinity; for (const g of all) { if (done.has(g)) continue; const v = farFrom(g, q, off.get(g.shape.kind)) + 0.05 * (built.get(like(g)) ?? 0) + 0.06 * (built.get(g.shape.kind) ?? 0) + 0.01 * taste(g) + (0.01 * g.is.charge) / q.od; if (v < least) { least = v; best = g; } } if (!best) return; done.add(best);
    const b = make(best), key = like(best), kind = best.shape.kind, add = (k: string, v: number) => built.set(k, (built.get(k) ?? 0) + v); add(key, b && !b.far ? 2 : 1); if (!b) { add(kind, 1); yield null; continue; } if (!b.far) fit++; // what cannot be sized at all counts against its whole kind
    const was = off.get(kind), now: Off = { ...NO_OFF, length: b.did.length - best.is.length }; for (const k of ['time', 'port', 'boost', 'sustain', 'thrust', 'level'] as const) { const v = b.did[k]; if (v && Number.isFinite(v) && Number.isFinite(best.is[k])) now[k] = v / best.is[k]; }
    if (was) for (const k of Object.keys(now) as (keyof Off)[]) now[k] = k === 'length' ? (was[k] + now[k]) / 2 : Math.sqrt(was[k] * now[k]); off.set(kind, now); yield b;
  }
}
