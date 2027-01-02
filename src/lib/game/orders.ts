// Orders: who wants a motor, what it has to do, and what a rival has offered. An order is made backwards: first the motor of
// the rival is drawn from a seed, sized and fired in the same model as the player's, and then the lines are written round what it
// does. So every order can be met, and the proof is the bid that the player has to beat. A rival only counts if another plain case
// would beat it, but not by far: see BEATEN. Customers and orders are invented.
// The same level and seed always give the same order, for everyone.
//
//   Making     makeOrder(level, seed) or, for a page that has to stay alive, orderSteps(level, seed): a generator that yields after each draw
//              briefOf(level, seed): what kind of order it will be, at once
//   Finding    dailyOf(date), offersOf(seed): levels and seeds; dailyOrder(date), offers(seed): the orders. codeFor(level, seed), readCode(text)
//              Level 0 holds what is written by hand: the demonstration, and the nine orders of the campaign (missions.ts), which it knows by their seeds
//   Playing    startFor(order): the first draft that the player gets. It misses two or three lines
//   Sizing     sizeMotor(idea, task): the sizes of a motor for an impulse, a pressure, a burst factor and a case temperature
//
// Units: mm, MPa, N·s, °C, s, kg, £, days.

import type { BurnBack, Port } from '../grain.ts';
import { areaRatio, machFromPressure } from '../nozzle.ts';
import { CONTRACT, RING, SCATTER, FIELDS, OPENING, SANDBOX, bidOf, boltRoom, boltSizes, burnBackOf, caseLimit, choose, fieldsOf, heldMount, isWide, maxExpected, rangeOf, review, ringLimit, setBolts, setField, setPort, tidy, twoLevels, type Bid, type Extra, type Order, type Weights } from './contract.ts';
import { bondOf } from './heat.ts';
import { bothWalls } from './hotwall.ts';
import { basisOf, makeOf, setMake, stream, looksFor, thinnest, wallFor, type Basis, type ChargeLook, type Look, type Make, type RouteKey } from './make.ts';
import { fire, grainOd, isPlain, metalOf, nozzlesOf, pinsOf, portToThroat, propOf, ringOf, P_AMB, type Firing, type MotorDesign } from './motor.ts';
import { scaledMount, type Mount } from './mount.ts';
import { pinHolds, pinRoom } from './pins.ts';
import { USES } from './contractwords.ts';
import { missionAt, missionOf, specialAt, specialOf } from './missions.ts';
import { ringOf as afterBurn } from './ringheat.ts';
import { LOST, SPAN, compare, weighed } from './score.ts';
import { BOLT_AREA, boltUts } from './stock.ts';

export type Level = Order['level'];
/** `slack`: how much room a line leaves beside what the rival does. */
export const LEVELS: Record<Level, { name: string; about: string; slack: number }> = {
  0: { name: 'First contract', about: 'The first contract, the same for everyone', slack: 0.1 }, 1: { name: 'Routine', about: 'Easy: plenty of room in every limit', slack: 0.15 },
  2: { name: 'Demanding', about: 'Harder: little room in the limits', slack: 0.08 }, 3: { name: 'Severe', about: 'Hard: hardly any room in the limits', slack: 0.04 },
  4: { name: 'Expert', about: 'For experts: hardly any room, and a rival that is hard to beat', slack: 0.04 }, // what is different there: the rival (sharper, below) and three rules of the score (STRICT_RULES of score.ts)
};
export interface Customer { name: string; mark: string; hue: number }
export const CUSTOMERS = {
  halden: { name: 'Halden Dynamics', mark: 'HD', hue: 18 },
  corrow: { name: 'Corrow & Vale', mark: 'CV', hue: 205 },
  tessaly: { name: 'Tessaly Works', mark: 'TW', hue: 165 },
  norrvik: { name: 'Norrvik Range Services', mark: 'NR', hue: 190 },
  brannock: { name: 'Brannock Fell', mark: 'BF', hue: 95 },
  ilmar: { name: 'Ilmar Test Group', mark: 'IT', hue: 275 },
  quillon: { name: 'Quillon Motors', mark: 'QM', hue: 350 },
  varrick: { name: 'Varrick Tracks', mark: 'VT', hue: 330 },
  sollen: { name: 'Sollen & Reeve', mark: 'SR', hue: 235 },
  penrose: { name: 'Marl & Penrose', mark: 'MP', hue: 120 },
  osmund: { name: 'Osmund & Daughters', mark: 'OD', hue: 45 },
  larkmoor: { name: 'Larkmoor Shed', mark: 'LS', hue: 220 },
} satisfies Record<string, Customer>;
export type CustomerKey = keyof typeof CUSTOMERS;

/** What a rival builds with: the metal or fibre of the case, the routes for it, and how often it comes up. */
type Way = [mat: string, ways: RouteKey[], often: number];
/** A kind of order. What its customer writes stands in contractwords.ts. `qty`: from, to and step. `od`: the smallest and the largest case, if it is not 110 to 310 mm. `temps`: always these, or those of the level.
 * `ports`: the charge of the rival. 'two' is a round bore with slots at the nozzle end, 'end' has no port, and 'round' is a plain bore in short segments, whose core is there soon: with it the case sets the date. `own`: the special lines of this kind, and `more`: what a higher level can add. `inserts`: throats, if not only graphite. `load`: the least and the most impulse, 1 is 75 kN·s for a case of 200 mm. `tube`: a blast tube, by its length in diameters. `noPrint`: the customer takes no printed case, because people are near it or because a lost motor costs too much; its reason stands with the words of the kind. `freeRing`: no limit for the ring at the nozzle end, because nobody uses the motor after its test. So the quick cone of solid graphite has its place for first motors; and a charge that burns from one end heats its nozzle for so long that its ring reaches about 290 °C, and over 400 in some. A limit of 250 °C can be kept there (thin insert, glass cone and steel closure: 16 of 20), but it doubles the draws for an order. */
export interface Brief { name: string; customer: CustomerKey; weights: Weights; qty: [number, number, number]; od?: [number, number]; factors: number[]; propellants: string; p20: [number, number]; ways: Way[]; ports: 'any' | 'thick' | 'thin' | 'two' | 'end' | 'round'; own?: Extra['key'][]; more?: Extra['key'][]; inserts?: string[]; load?: [number, number]; tube?: [number, number]; temps?: [number, number]; noPrint?: true; freeRing?: true }
const w = (mass: number, cost: number, days: number, reliability: number): Weights => ({ mass, cost, days, reliability });
const WELD: RouteKey[] = ['weld'], FLOW: RouteKey[] = ['flow'], BAR: RouteKey[] = ['bar'], WIND: RouteKey[] = ['wound'];
export const BRIEFS = {
  demonstration: { name: 'Demonstration', customer: 'halden', weights: w(20, 25, 35, 20), qty: [40, 80, 10], factors: [1.5], propellants: 'aabd', p20: [6, 10], ways: [['d6ac', [...WELD, ...FLOW], 2], ['al2219', [...WELD, ...BAR], 1], ['aluminium', BAR, 2]], ports: 'any' },
  production: { name: 'Production', customer: 'corrow', weights: w(20, 45, 15, 20), qty: [600, 1440, 120], od: [110, 200], factors: [1.4, 1.5], propellants: 'aabd', p20: [6, 10], ways: [['d6ac', [...WELD, ...FLOW], 3], ['glass', WIND, 2], ['al2219', [...WELD, ...BAR], 2]], ports: 'any' },
  lightweight: { name: 'Lightweight', customer: 'tessaly', weights: w(50, 10, 15, 25), qty: [80, 240, 20], factors: [1.4, 1.5], propellants: 'abbe', p20: [7, 11], ways: [['titanium', WELD, 2], ['aluminium', [...FLOW, ...BAR], 3], ['maraging', [...WELD, ...FLOW], 2], ['glass', WIND, 1], ['tista', WELD, 1]], ports: 'any', own: ['length'] },
  coldstore: { name: 'Cold store', customer: 'norrvik', weights: w(20, 20, 15, 45), qty: [120, 360, 20], factors: [1.6, 1.75], propellants: 'aabd', p20: [6, 9], ways: [['d6ac', [...WELD, ...FLOW], 3], ['maraging', WELD, 1], ['aluminium', [...FLOW, ...BAR], 2], ['cdv', [...WELD, ...FLOW], 1]], ports: 'any', temps: [-54, 71], noPrint: true },
  clean: { name: 'Clean exhaust', customer: 'ilmar', weights: w(25, 30, 20, 25), qty: [240, 480, 40], factors: [1.4, 1.5], propellants: 'ccf', p20: [5, 9], ways: [['d6ac', [...WELD, ...FLOW], 3], ['aluminium', [...FLOW, ...BAR], 2], ['al2219', [...WELD, ...BAR], 1]], ports: 'any', own: ['ash'] },
  longburn: { name: 'Long burn', customer: 'brannock', weights: w(35, 25, 15, 25), qty: [120, 480, 40], factors: [1.4, 1.5], propellants: 'ddf', p20: [5, 8], ways: [['d6ac', [...WELD, ...FLOW], 3], ['titanium', WELD, 2], ['glass', WIND, 1]], ports: 'thick', own: ['burnMin'], noPrint: true },
  shortpulse: { name: 'Short pulse', customer: 'quillon', weights: w(35, 20, 25, 20), qty: [80, 240, 20], factors: [1.5, 1.6], propellants: 'eeec', p20: [7, 11], ways: [['maraging', FLOW, 2], ['d6ac', [...WELD, ...FLOW], 3], ['titanium', WELD, 2]], ports: 'thin', own: ['burnMax'] },
  rush: { name: 'Rush order', customer: 'osmund', weights: w(20, 20, 45, 15), qty: [40, 120, 10], od: [110, 260], factors: [1.4, 1.5], propellants: 'aabd', p20: [6, 10], ways: [['aluminium', BAR, 2], ['d6ac', [...WELD, ...BAR], 3], ['glass', WIND, 1]], ports: 'any', own: ['length'] },
  boost: { name: 'Boost and sustain', customer: 'varrick', weights: w(30, 25, 20, 25), qty: [80, 240, 20], od: [130, 260], factors: [1.4, 1.5], propellants: 'aabd', p20: [6.5, 11], ways: [['d6ac', [...WELD, ...FLOW], 3], ['maraging', FLOW, 1], ['titanium', WELD, 2], ['cdv', [...WELD, ...FLOW], 1]], ports: 'two', load: [0.75, 1.3], own: ['boost', 'sustain', 'length'], more: ['skin', 'wear'] },
  endurance: { name: 'Endurance', customer: 'sollen', weights: w(25, 25, 20, 30), qty: [60, 180, 20], od: [130, 220], factors: [1.4, 1.5], propellants: 'aaab', p20: [5.5, 9.5], ways: [['d6ac', [...WELD, ...FLOW], 3], ['s4130', BAR, 1], ['cdv', [...WELD, ...FLOW], 1], ['titanium', WELD, 2], ['maraging', FLOW, 1]], ports: 'end', load: [0.26, 0.48], own: ['burnMin', 'length'], more: ['wear', 'thrust'], inserts: ['tungsten'], noPrint: true, freeRing: true },
  tail: { name: 'Slim tail', customer: 'penrose', weights: w(30, 25, 20, 25), qty: [80, 240, 20], od: [130, 270], factors: [1.4, 1.5], propellants: 'aabd', p20: [6.5, 10], ways: [['d6ac', [...WELD, ...FLOW], 3], ['maraging', FLOW, 1], ['titanium', WELD, 1], ['al2219', [...WELD, ...BAR], 1]], ports: 'any', load: [0.6, 1.4], tube: [0.7, 1.4], own: ['tail'], more: ['length', 'skin', 'wear', 'thrust'] },
  first: { name: 'First motors', customer: 'larkmoor', weights: w(5, 15, 55, 25), qty: [10, 30, 10], od: [110, 200], factors: [1.4, 1.5], propellants: 'aabd', p20: [6, 10], ways: [['aluminium', BAR, 2], ['s4130', [...BAR, ...WELD], 2], ['d6ac', WELD, 2]], ports: 'round', freeRing: true },
} satisfies Record<string, Brief>;
export type BriefKey = keyof typeof BRIEFS;
const KEYS = Object.keys(BRIEFS).filter((k) => k !== 'first') as BriefKey[]; // the first motors of a new design came after the others and are drawn on their own, so that no other code changed its kind for them
/** How often an order is one for the first motors of a new design: as often as each of the others. */
const FIRST_SHARE = 1 / (KEYS.length + 1);

// ---- codes and dates ----

const SEEDS = 36 ** 5; // a code has five signs for its seed
/** Level and seed as a short code, such as 2-0k3f9. At level 0 it is that of the demonstration, of a mission of the campaign, such as c-3, or of a special contract, such as x-1. */
export const codeFor = (level: Level, seed: number) => (level ? `${level}-${seed.toString(36).padStart(5, '0')}` : (missionAt(seed)?.code ?? specialAt(seed)?.code ?? CONTRACT.code));
export const codeOf = (o: Pick<Order, 'level' | 'seed'>) => codeFor(o.level, o.seed);
/** A code out of what a player types or pastes: the code itself, or a link with #c= and the code. Null if it is none. */
export function readCode(text: string): { level: Level; seed: number } | null {
  const s = String(text).trim().toLowerCase(), m = /(?:^|#c=)([0-4cx])-([0-9a-z]{1,5})$/.exec(s.length < 400 ? s : ''); if (!m) return null; if (m[1] === 'c' || m[1] === 'x') { const o = (m[1] === 'c' ? missionOf(`c-${m[2]}`) : specialOf(`x-${m[2]}`))?.order; return o ? { level: 0, seed: o.seed } : null; } const level = +m[1] as Level;
  return level ? { level, seed: parseInt(m[2], 36) } : m[2] === CONTRACT.code.slice(2) ? { level, seed: CONTRACT.seed } : null;
}
const seedFrom = (...k: number[]) => Math.floor(stream(k[0], ...k.slice(1))() * SEEDS);
/** The daily order: Monday is easy, Tuesday to Thursday are harder, and Friday to Sunday are hard. The date is that of UTC. */
export function dailyOf(date: string): { level: Level; seed: number } {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date), at = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; if (!m || new Date(at).toISOString().slice(0, 10) !== date) throw new RangeError(`"${date}" is no date`);
  const day = Math.round(at / 864e5), week = (day + 3) % 7; return { level: week === 0 ? 1 : week < 4 ? 2 : 3, seed: seedFrom(day, 1961) }; // 1970-01-01 was a Thursday
}
/** The kind of an order, before it is made. */
export const briefOf = (level: Level, seed: number): BriefKey => (level ? stream(seed, level, 4)() < FIRST_SHARE ? 'first' : KEYS[Math.floor(stream(seed, level, 1)() * KEYS.length)] : (missionAt(seed) ?? specialAt(seed) ?? { order: CONTRACT }).order.brief);
/** Three orders to choose from, one of each level from 1 to 3 and all of a different kind. The fourth offer, for experts, is expertOf: these three stay what they were before there was a level 4. */
export function offersOf(seed: number): { level: Level; seed: number }[] {
  const out: { level: Level; seed: number }[] = [], kinds = new Set<BriefKey>(); for (const level of [1, 2, 3] as Level[]) for (let go = 0; ; go++) { const s = seedFrom(seed, level, go), k = briefOf(level, s); if (kinds.has(k)) continue; kinds.add(k); out.push({ level, seed: s }); break; } return out;
}
/** The offer at level 4 that goes with those three: of another kind than any of them. */
export function expertOf(seed: number): { level: Level; seed: number } {
  const kinds = new Set(offersOf(seed).map((q) => briefOf(q.level, q.seed))); for (let go = 0; ; go++) { const s = seedFrom(seed, 4, go); if (!kinds.has(briefOf(4, s))) return { level: 4, seed: s }; }
}

// ---- the sizes of a motor ----

/** What a motor is made of and what it looks like inside, before it has sizes. The ports, the grooves and the draught are drawn for a case of 200 mm. `p20`: the peak at 20 °C, MPa. `two`: the insulation may be thicker where the flame comes early. The rest is as in the design. */
export interface Idea { caseMat: string; make: Partial<Make>; propellant: string; port: Port; p20: number; insert?: string; segments?: number; ends?: number; coneDeg?: number; joint?: 'flange' | 'thread' | 'pins'; closureMat?: string; insul?: string; coneMat?: string; sealMat?: string; dome?: number;
  rear?: NonNullable<MotorDesign['rear']>; grooves?: NonNullable<MotorDesign['grooves']>; draft?: number; two?: boolean; nozzles?: number; contour?: number; submerged?: number; tubeL?: number; tubeA?: number; mount?: Mount } // mount: no rival has it
/** What it has to do. `impulse` counts in the worse of the cold and the hot firing, `tCase` is the hottest that the case may get. `exit`: exit ÷ outside pressure in the cold. `liner`: the thinnest insulation to use, mm. `holds`: how well insulation has to hold the heat back that still does (SPARE); as drawn without it. */
export interface Task { od: number; impulse: number; tCold: number; tHot: number; burstFactor: number; tCase: number; exit: number; liner?: number; holds?: number }
/** A rival, and the other cases that it is held against, are insulated so that a motor whose insulation holds only 90% as well as drawn still stays under the limit: two standard deviations (SCATTER in contract.ts). Sized to the limit as drawn, a batch loses too many motors to heat. Most of all an end burner does, because it wears half of its insulation at the nozzle end away: then no draw of a long burn was ever good enough, and the search had no end. */
const SPARE = 0.9;
const put = (d: MotorDesign, key: string, v: number) => setField(d, key, v, true), FINE = 40; // cells of the picture of a burn-back that nobody looks at
const quick = (d: MotorDesign) => burnBackOf(d, FINE, 32); // while the sizes are still sought. Only a charge that changes along the way is coarser then
/** The gas pushes inside the ring of bolts, so the flange tilts and pries on them: a finite-element model of the joint (January 2027) has them stretch well before the burst, and sooner where the closure carries several nozzles or one that reaches into the case. The burst pressure hardly falls by it, so closureStrength is without it. But nobody would
 *  choose bolts that are at their limit: since version 9 they are chosen for so much more than the push alone. */
const PRY = { plain: 1.3, heavy: 1.8 };
/** The fewest and smallest bolts that hold a pressure on the closure, MPa, with what the flange adds by prying. */
export function boltsFor(d: MotorDesign, p: number): MotorDesign {
  const push = p * Math.PI * (d.caseOd / 2 - d.wall) ** 2 * (d.submerged || nozzlesOf(d) > 1 ? PRY.heavy : PRY.plain), sizes = boltSizes(d).filter((v, i, all) => v >= 0.028 * d.caseOd || i === all.length - 1); for (const cls of ['10.9', '12.9']) for (const size of sizes) { const n = Math.max(8, Math.ceil(push / (BOLT_AREA[size] * boltUts(cls, size)))); if (n <= boltRoom(d, size)) return setBolts(d, { n, size, cls }); }
  const size = sizes[sizes.length - 1]; return setBolts(d, { n: boltRoom(d, size), size, cls: '12.9' });
}
/** The fewest pins that hold a pressure on the closure, MPa. None thicker than the row allows: until version 9 a wide case got thicker ones, which were then cut to the limit with none added, and held two thirds of what was asked. Where no row is enough, the strongest. */
export function pinsFor(d: MotorDesign, p: number): MotorDesign {
  const lo = Math.ceil(0.025 * d.caseOd), hi = Math.min(Math.floor(0.1 * d.caseOd), rangeOf(fieldsOf(d, true).find((f) => f.key === 'pins.size')!, d)[1]); let best: MotorDesign | null = null, most: { d: MotorDesign; p: number } | null = null; const n = (e: MotorDesign) => e.pins!.n;
  for (let size = lo; size <= hi; size++) for (let k = 8; k <= Math.min(48, pinRoom(d.caseOd / 2 - d.wall, size)); k += 2) { if (best && k >= n(best)) break; const e = { ...d, pins: { n: k, size } }; const holds = pinHolds(pinsOf(e), ringOf(e)).p; if (!most || holds > most.p) most = { d: e, p: holds }; if (holds >= p) { best = e; break; } }
  const e = best ?? most?.d; return e ? tidy(e) : d;
}
/** The thinnest insulation that keeps the case under a temperature in a firing, mm: behind the charge, at the ends, and where the flame comes early if it is thicker there. */
function linersFor(d: MotorDesign, f: Firing, held: number, goes = 7): [tube: number, ends: number, early: number] {
  const range = (key: string) => rangeOf(FIELDS.find((q) => q.key === key)!, d), t = range('insulation'), e = range('endInsulation'), h: [number, number] = [...t], shield = metalOf(d).heat;
  for (let n = 0; n < goes; n++) { const mt = (t[0] + t[1]) / 2, me = (e[0] + e[1]) / 2, mh = (h[0] + h[1]) / 2, b = bondOf({ ...d, insulation: mt, endInsulation: me, ...(d.hotInsulation ? { hotInsulation: mh } : {}) }, f, shield); if (b.tube.peak > held) t[0] = mt; else t[1] = mt; if (b.ends.peak > held) e[0] = me; else e[1] = me; if (b.early) { if (b.early.peak > held) h[0] = mh; else h[1] = mh; } } return [t[1], e[1], Math.max(t[1], h[1])];
}
/** Size a motor, in a few rounds: throat for the pressure, cone for the cold, length for the impulse, wall for the hottest firing, insulation for the heat. Null if no sensible motor comes out. */
export function sizeMotor(i: Idea, q: Task, rounds = 4): MotorDesign | null {
  const k = q.od / 200; let d = put({ ...SANDBOX }, 'caseOd', q.od); d = choose(choose(choose(d, 'propellant', i.propellant), 'insert', i.insert ?? 'graphite'), 'caseMat', i.caseMat); d = setMake(d, i.make);
  for (const key of ['joint', 'closureMat', 'insul', 'coneMat', 'sealMat'] as const) if (i[key]) d = choose(d, key, i[key]); if (i.dome) d = put(d, 'dome', i.dome); d = put(d, 'coneDeg', i.coneDeg ?? 15);
  const early = 11 * Math.sqrt(k), end = i.port.kind === 'end', inks = (p: Port, pre: string) => { for (const [key, v] of Object.entries(p)) if (typeof v === 'number') d = put(d, pre + key, v * (['points', 'slots', 'open'].includes(key) ? 1 : k)); }; // `early`: about what a place that is bare from ignition needs, mm. An end burner has other ranges, and one throat for every length
  if (end) d = setPort(d, 'end'); else { d = { ...d, port: { ...i.port }, segments: i.segments ?? 1, ends: (i.ends ?? 0) as 0 | 1 | 2, ...(i.rear ? { rear: { share: i.rear.share, port: { ...i.rear.port } } } : {}) }; if (i.rear) { inks(i.rear.port, 'rear.'); d = put(d, 'insulation', i.two ? 1.6 * k : early); } inks(i.port, ''); if (i.grooves) d = { ...d, grooves: { n: i.grooves.n, width: i.grooves.width * k, d: i.grooves.d * k } }; if (i.draft) d = { ...d, draft: i.draft * k }; }
  if (i.two && !end) d = { ...d, hotInsulation: early }; if (i.nozzles && i.nozzles > 1) d = { ...d, nozzles: i.nozzles }; if (i.contour) d = { ...d, contour: i.contour }; if (i.submerged) d = { ...d, submerged: i.submerged }; if (i.tubeL) d = { ...d, tubeL: i.tubeL, tubeA: i.tubeA ?? 3 }; if (i.mount) d = { ...d, mount: heldMount(d, scaledMount(i.mount, k)) }; if (i.mount || i.rear || i.grooves || i.draft || i.two || i.nozzles || i.contour || i.submerged || i.tubeL || isWide(i.port)) d = tidy(d);
  const P = propOf(d), [short, long] = rangeOf(FIELDS.find((f) => f.key === 'grainLength')!, d), held = Math.min(q.tCase, 0.97 * metalOf(d).maxT); d = put(d, 'wall', wallFor(d, q.burstFactor, 1.25 * i.p20)); let bb = quick(d);
  // the first throat from the largest burning area, and a length for the impulse of the first firing
  const kn = (i.p20 * 1e6) ** (1 - P.n) / (P.rhoP * (P.a / 1000 / 1e6 ** P.n) * P.cStar), first = (e: MotorDesign, b: BurnBack) => Math.sqrt((4 * Math.max(...b.steps.map((s) => s.burnArea))) / kn / Math.PI);
  const g0 = q.impulse / (bb.propVolume * 1e-9 * P.rhoP * 2150); if (d.grainLength * g0 > 1.6 * long || d.grainLength * g0 < 0.5 * short) return null; d = put(d, 'grainLength', d.grainLength * g0); bb = quick(d); d = put(d, 'throatD', first(d, bb));
  for (let r = 0; r < rounds; r++) {
    const still = fire(d, { tempC: 20, holds: true }, bb); d = put(d, 'throatD', d.throatD * (still.peak / i.p20) ** ((1 - P.n) / 2));
    const cold = fire(d, { tempC: q.tCold, holds: true }, bb), hot = fire(d, { tempC: q.tHot, holds: true }, bb), low = Math.min(...cold.frames.filter((f) => Math.max(f.y, f.yAft) <= 0.985 * bb.web).map((f) => f.p));
    const eps = areaRatio(machFromPressure(Math.min(0.5, (q.exit * P_AMB) / low), P.gamma), P.gamma); d = put(d, 'exitD', Math.min(0.92 * q.od, d.throatD * Math.sqrt(eps)));
    const most = maxExpected(d, hot).p; d = put(d, 'wall', wallFor(d, q.burstFactor, most)); if (d.joint === 'pins') d = pinsFor(d, 1.01 * q.burstFactor * most); else if (d.joint !== 'thread') d = boltsFor(d, 1.01 * q.burstFactor * most);
    // the insulation behind the charge and at the ends, both from the same firing: the thinnest that keeps the case under its limit
    if (r) {
      const [tube, ends, early] = linersFor(d, q.holds ? { ...hot, insul: q.holds } : hot, held), set = (was: number, now: number) => up(Math.max(q.liner ?? 0, r > 3 ? 0.75 * was + 0.25 * now : r > 1 ? (was + now) / 2 : now), 0.1); d = put(put(d, 'insulation', set(d.insulation, tube)), 'endInsulation', set(d.endInsulation ?? d.insulation, ends)); if (d.hotInsulation) d = put(d, 'hotInsulation', set(d.hotInsulation, early)); // half a step: thicker rubber makes a thinner charge, and that burns out sooner. Where the outside has to stay cool, half steps can go to and fro for ever, so the later ones are smaller
    }
    const g = q.impulse / Math.min(cold.impulse, hot.impulse), L = d.grainLength * g; if (!(g > 0) || L > long || L < short) return null; const was = d.grainLength; d = put(d, 'grainLength', Math.ceil(L / 5) * 5); if (!end) d = put(d, 'throatD', d.throatD * Math.sqrt(d.grainLength / was)); bb = quick(d);
    if (r === 1 && portToThroat(d, bb) < 1.8) return null; // far too tight, and more rounds will not open it
  }
  return d;
}

// ---- making an order ----

type Dice = () => number;
const whole = (r: Dice, a: number, b: number, step = 1) => a + step * Math.floor(r() * (Math.round((b - a) / step) + 1)), pick = <T,>(r: Dice, a: readonly T[]) => a[Math.floor(r() * a.length)];
/** A port for a charge of a kind, for a case of 200 mm. Thick: a long way to burn. Thin: a short one. */
function portFor(r: Dice, kind: Brief['ports']): Pick<Idea, 'port' | 'segments' | 'ends' | 'rear' | 'two'> {
  if (kind === 'end') return { port: { kind } }; if (kind === 'two') { const d = whole(r, 52, 66, 2), slots = r() < 0.6 ? 10 : 9; return { port: { kind: 'circular', d }, rear: { share: whole(r, 28, 36) / 100, port: { kind: 'slots', slots, coreD: d, slotW: whole(r, 13, 18), slotD: whole(r, 148, 164, 2) } }, two: r() < 0.5 }; }
  const t = kind === 'thick' ? -14 : kind === 'thin' ? 14 : 0, u = r();
  if (kind === 'round' || (u < 0.12 && kind !== 'thin')) return { port: { kind: 'circular', d: whole(r, 72, 90, 2) + t / 2 }, segments: whole(r, 2, 4), ends: 2 };
  if (u < 0.55) { const tipD = whole(r, 110, 130, 5) + t; return { port: { kind: 'star', points: whole(r, 5, 8), tipD, valleyD: Math.round(tipD * (0.48 + 0.08 * r())) } }; }
  const coreD = whole(r, 60, 80, 5) + t / 2; return { port: { kind: 'slots', slots: whole(r, 6, 9), coreD, slotW: 10, slotD: coreD + whole(r, 40, 55, 5) + t / 2 } };
}
/** What a rival may do at the aft end. If the motor has to be short, one in five has several nozzles, and one in five a nozzle that reaches into the case: a plain motor then has to be shorter in another way. */
function aftFor(r: Dice, short: boolean): Pick<Idea, 'nozzles' | 'submerged' | 'contour'> {
  const u = r(), v = r(), n = pick(r, [2, 3, 4, 4, 6]), s = pick(r, [0.15, 0.2, 0.25]), c = pick(r, [0.7, 0.8, 0.8, 0.9]), at = short ? [0.2, 0.4, 0.4] : [0.03, 0.06, 0.15]; return { ...(u < at[0] ? { nozzles: n } : u < at[1] ? { submerged: s } : {}), ...(v < at[2] ? { contour: c } : {}) };
}
/** Boost ÷ sustain thrust, at least, for each level; and how even the sustain has to be. In the length that these orders allow, a motor with one shape from end to end gets to about 2 (a search over all of them checked it), and one with slots near the nozzle to 3 and more. */
export const BOOST: Record<Level, number> = { 0: 0, 1: 2.3, 2: 2.4, 3: 2.5, 4: 2.5 }, SUSTAIN = 2;
/** The special lines that a level can add to those of a kind, and how many it adds: with more than four special lines nobody can keep them in mind. */
const MORE: Extra['key'][] = ['skin', 'thrust', 'wear', 'length'], MOST = 4;
export const demandsIn = (level: Level, B: Brief) => (level ? (B.own?.length ?? 0) + Math.min(Math.min(level, 3) - 1, MOST - (B.own?.length ?? 0)) : 0); // level 4 asks what level 3 asks: more lines would be more to read, and no harder (a search over 30 orders found that the lines a level adds hardly ever hold a good motor back)
const TEMPS: Record<Level, [number, number][]> = { 0: [[-40, 60]], 1: [[-20, 50], [-30, 50], [-40, 60]], 2: [[-40, 60], [-46, 60]], 3: [[-46, 63], [-54, 71]], 4: [[-46, 63], [-54, 71]] };
const up = (v: number, step: number) => +(Math.ceil(v / step - 1e-9) * step).toFixed(4), down = (v: number, step: number) => +(Math.floor(v / step + 1e-9) * step).toFixed(4);
/** Two figures, rounded down. */
const twoDown = (v: number) => down(v, 10 ** (Math.floor(Math.log10(v)) - 1));
const FEW = 0.008, MANY = LOST.rival[1], FEWEST = 0.003, HOT = 0.01; // the share of motors that a rival is content to lose: inside what the score counts as a rival's value, so that an equal design always has 50 points. FEWEST: a charge without a port, or with thick insulation all along, where hardly any crack matters. HOT: what it may lose to heat at the most. Bare metal stays hot for long after the burn, and SPARE alone does not see every scatter of that
const NO_AREA = 9, PLAIN: Order = { ...CONTRACT, areaRatio: NO_AREA - 0.01, burstFactor: 1, impulse: 1 }; // lines that any motor meets, to read its values. An order with NO_AREA sets no line for the burning area

/** Other cases that anyone would think of, for the same charge and nozzle, each with a thread and with a bolted flange. */
const OTHERS: [mat: string, route: RouteKey, looks: Look[]][] = [['s4130', 'bar', ['none', 'pt']], ['s4130', 'weld', ['rt', 'ut']], ['d6ac', 'flow', ['none', 'ut']], ['d6ac', 'weld', ['ut']], ['aluminium', 'bar', ['none', 'pt']], ['al2219', 'bar', ['none', 'pt']], ['maraging', 'flow', ['none', 'ut']], ['titanium', 'weld', ['ut']], ['glass', 'wound', ['none']], ['carbon', 'wound', ['none']]];
/** The points that the best of them has to reach against a rival, before the call. A real design gets about ten points further, because it changes the charge as well: so no order is hopeless, and none is a gift. */
const BEATEN: [number, number] = [70, 87];
/** What those other cases would bid. It is an estimate without another firing: wall and insulation are sized for the hot firing of the rival, and the charge is as long as its new diameter asks for. */
function casesOf(d0: MotorDesign, o: Order, bb: BurnBack, basis: Basis, spare = SPARE): { most: number; all: { d: MotorDesign; b: Basis; looks: Look[]; bare: number; limit: number; /** Is its ring at the nozzle end under the limit too? */ cool: boolean }[] } {
  const hot = fire(d0, { tempC: o.tHot, holds: true }, bb), most = maxExpected(d0, hot).p, less = (1.01 * o.impulse) / Math.min(...basis.impulse), skin = o.extra.find((e) => e.key === 'skin')?.limit ?? 999; // `less`: the rival gives more than the order asks for
  return { most, all: OTHERS.map(([mat, route, looks]) => {
    let d = setMake(choose(choose(choose(choose(d0, 'caseMat', mat), 'joint', 'thread'), 'closureMat', d0.closureMat === 'steel' ? 'steel' : 'al'), 'coneMat', 'gphen'), { route, look: looks[0], proof: 0, charge: 'none' }); const limit = caseLimit(d, o); d = put(d, 'wall', wallFor(d, 1.005 * o.burstFactor, most)); const [tube, ends, early] = linersFor(d, { ...hot, insul: spare }, Math.min(0.97 * limit, 0.985 * skin), 5); d = put(put(d, 'insulation', tube), 'endInsulation', ends); if (d.hotInsulation) d = put(d, 'hotInsulation', early);
    const volume = isPlain(d) ? burnBackOf(d, 30).propVolume : bb.propVolume + (Math.PI / 4) * (grainOd(d) ** 2 - grainOd(d0) ** 2) * d.grainLength; // of a charge that changes along the way only the outside is counted anew
    d = put(d, 'grainLength', (d.grainLength * less * bb.propVolume) / volume); if (d.port.kind !== 'end') d = put(d, 'throatD', d.throatD * Math.sqrt(less)); const seen = (insul: number) => bothWalls(d, { ...hot, insul }, bb.web, limit), walls = seen(1), bare = walls.bare.peak, b: Basis = { ...basis, impulse: basis.impulse.map((v) => v * less), charge: basis.charge * less, limit, bare: [bare, bare, bare], walls: [walls, walls, walls], thin: seen(1 - 3 * SCATTER.insul), thick: seen(1 + 3 * SCATTER.insul), fast: null };
    const fits = (e: MotorDesign) => o.tRing === undefined || afterBurn(e, hot, walls.sound.ends).peak <= ringLimit(e, o), cooler = ([{}, { insertT: 0.4 }, { insertT: 0.4, closureMat: 'steel' }] as Partial<MotorDesign>[]).map((m) => tidy({ ...d, ...m })).find(fits); // its ring has to keep the limit too, and whoever bids knows how
    return { d: cooler ?? d, b, looks, bare, limit, cool: !!cooler };
  }) };
}
function othersOf(d0: MotorDesign, o: Order, bb: BurnBack, basis: Basis): Bid[] {
  const { most, all } = casesOf(d0, o, bb, basis);
  return all.filter((c) => c.cool).flatMap(({ d, b, looks, bare, limit }) => [d, boltsFor(choose(d, 'joint', 'flange'), 1.01 * o.burstFactor * most)].flatMap((e) => looks.flatMap((look) => (bare > limit ? (['none', 'both'] as ChargeLook[]) : (['none'] as ChargeLook[])).map((charge) => bidOf(setMake(e, { look, charge }), o, bb, b, 300)))).filter((v) => v.lost < 0.03));
}

// ---- level 4: a rival that has done its homework ----

/** What a bid is worth to the customer of an order, in the points of the score against `ref`, but without the two ends of each scale: so two bids that would both have 0 or both 100 points still differ. A share of lost motors below what the score counts for a rival is worth no more. */
const worth = (o: Order, ref: Bid, b: Bid) => (['mass', 'cost', 'days'] as const).reduce((v, k) => v + (o.weights[k] * 0.5 * (1 - b[k] / ref[k])) / SPAN[k], 0) + o.weights.reliability * 0.5 * Math.log2(Math.max(LOST.rival[0], ref.lost) / Math.max(LOST.rival[0], b.lost));
/** The same motor in the other plain cases, with a thread and with a bolted flange, and what each would bid without an inspection: estimates of casesOf, not yet checked. `spare`: how well its insulation has to hold at the least. */
function plainCases(d0: MotorDesign, o: Order, bb: BurnBack, basis: Basis, spare = SPARE): { e: MotorDesign; b: Bid }[] {
  const { most, all } = casesOf(d0, o, bb, basis, spare); return all.filter((c) => c.cool).flatMap(({ d, b, looks }) => [d, boltsFor(choose(d, 'joint', 'flange'), 1.01 * o.burstFactor * most)].map((v) => { const e = setMake(v, { look: looks[0], charge: 'none' }); return { e, b: bidOf(e, o, bb, b, 300) }; }));
}
/** Another motor that meets every line of an order: the charge and the nozzle of its rival in another plain case, of another material. Null if no such case does. A level-4 order is only made if there is one, so it never hangs on its rival's motor alone. */
export function alsoMeets(o: Order): MotorDesign | null {
  const d = o.rival.design, bb = burnBackOf(d, FINE), mat = d.caseMat ?? 'd6ac', { most, all } = casesOf(d, o, bb, basisOf(d, bb, o.tCold, o.tHot, caseLimit(d, o)));
  for (const c of all) if ((c.d.caseMat ?? 'd6ac') !== mat) for (const e of [c.d, boltsFor(choose(c.d, 'joint', 'flange'), 1.01 * o.burstFactor * most)]) if (review(e, burnBackOf(e), o).pass) return e;
  return null;
}
/** A rival of level 4 sizes its insulation for one that holds 90% as well as drawn, like every rival, or for one that holds 96%: thinner and lighter, and a few more motors are lost to heat. It takes what pays. */
const TRIM = 0.96, BEST = 4;
/**
 * The order of level 4 out of a first motor and the lines written round it. At levels 1 to 3 the rival keeps the case that was drawn for it and the first inspection plan that loses a few motors in a hundred, and it only counts if another plain case would beat it (BEATEN).
 * Here the rival does what a careful bidder does. It looks at its own motor and at the same motor in every other plain case; the BEST of them that really meet every line each get the inspection plan and the proof test that pay most; and of all those bids it sends in the one that this customer's weights like best.
 */
function sharper(d: MotorDesign, o: Order, bb: BurnBack, basis: Basis): Order | null {
  if (!review(d, bb, o).pass) return null; const some = 500, first = { e: d, b: bidOf(d, o, bb, basis, 300) }, ref = first.b, of = (b: Bid) => worth(o, ref, b), bids: Bid[] = [];
  const all = [first, ...plainCases(d, o, bb, basis), ...plainCases(d, o, bb, basis, TRIM)].sort((p, q) => of(q.b) - of(p.b)); let built = 0;
  for (const c of all) {
    if (built >= BEST) break; const e0 = c.e, ebb = e0 === d ? bb : burnBackOf(e0, FINE); if (e0 !== d && !review(e0, ebb, o).pass) continue; built++;
    // one choice of the plan after the other: how the case is inspected (as far as the joints stay as strong as drawn), how the charge is, and a proof test
    const eb = e0 === d ? basis : basisOf(e0, ebb, o.tCold, o.tHot, caseLimit(e0, o)), burns = Math.max(...eb.bare) > eb.limit, bid = (e: MotorDesign) => { const b = bidOf(e, o, ebb, eb, some); if (b.lost >= LOST.rival[0] && b.lost <= MANY) bids.push(b); return b; };
    let best = bid(e0); const tryAll = (plans: Partial<Make>[]) => { let top = best; for (const m of plans) { const e = setMake(best.design, m); if (e.jointEff !== e0.jointEff) continue; const b = bid(e); if (of(b) > of(top)) top = b; } best = top; };
    tryAll(looksFor(makeOf(e0).route).filter((look) => look !== makeOf(e0).look).map((look) => ({ look }))); if (burns) tryAll((['bore', 'xray', 'both'] as ChargeLook[]).map((charge) => ({ charge }))); tryAll([{ proof: 1.1 }]);
  }
  if (!bids.length) return null; bids.sort((a, b) => of(b) - of(a));
  // the bid is worked out like the one of a player, so that the same motor has the same bid; one whose share of lost motors then leaves what the score counts for a rival gives way to the next
  for (const b of bids.slice(0, 4)) { const e = b.design, own = bidOf(e, o); if (own.lost < LOST.rival[0] || own.lost > MANY || !review(e, burnBackOf(e), o).pass) continue; const order: Order = { ...o, rival: { design: e, mass: own.mass, cost: own.cost, days: own.days, lost: own.lost } }; return alsoMeets(order) ? order : null; }
  return null;
}

/** A motor that is sized already, with as much more insulation as SPARE asks for: its length and its throat still changed after the insulation was sized. Null where the thickest that the case has room for does not do, or if it does not come to an end. */
function sparedFor(d: MotorDesign, bb: BurnBack, tHot: number, limit: number): MotorDesign | null {
  for (let n = 0; n < 5; n++) {
    const b = bondOf(d, { ...fire(d, { tempC: tHot, holds: true }, bb), insul: SPARE }, metalOf(d).heat), over = ([['insulation', b.tube.peak], ['hotInsulation', b.early?.peak ?? 0], ['endInsulation', b.ends.peak]] as const).filter(([, at]) => at > 0.997 * limit); if (!over.length) return d;
    for (const [key, at] of over) { const was = d[key] ?? 2 * d.insulation; d = put(d, key, up(was * ((at - tHot) / (0.99 * limit - tHot)) ** 0.7, 0.1)); if (d[key]! <= was) return null; }
    bb = quick(d);
  }
  return null;
}
/** What keeps the heat of the nozzle from the ring at the end of the case, the cheapest first: phenolic behind a thin throat insert, a cone of glass phenolic, both, and last a closure of steel, which takes more heat for each degree and weighs more. */
const COOLER: readonly Partial<MotorDesign>[] = [{}, { insertT: 0.4 }, { coneMat: 'gphen' }, { insertT: 0.4, coneMat: 'gphen' }, { closureMat: 'steel', coneMat: 'gphen' }, { insertT: 0.4, coneMat: 'gphen', closureMat: 'steel' }];
/** How much cooler than its limit a rival keeps the ring, °C. */
const RING_SPARE = 4;
/** The ring at the nozzle end of a motor after its hottest firing, °C. */
export const ringAt = (d: MotorDesign, tHot: number, bb: BurnBack): number => { const f = fire(d, { tempC: tHot, holds: true }, bb); return afterBurn(d, f, bondOf(d, f, metalOf(d).heat).ends).peak; };
/** The motor with the first of these that keeps the ring under a limit, °C. Null where none does: a throat of tungsten leads too much heat for some. */
export function cooledFor(d: MotorDesign, tHot: number, tRing: number, bb: BurnBack): MotorDesign | null {
  const limit = ringLimit(d, { ...CONTRACT, tRing }) - RING_SPARE; for (const m of COOLER) { if (Object.entries(m).every(([k, v]) => d[k as 'coneMat'] === v) && Object.keys(m).length) continue; const e = tidy({ ...d, ...m }); if (ringAt(e, tHot, bb) <= limit) return e; } return null;
}
/** GAME. The ring may get to 250 °C (RING). At levels 3 and 4 some customers allow less: then the insert, the cone and the closure are a decision of their own. */
export const RING_TIGHT = 200, TIGHT: Record<Level, number> = { 0: 0, 1: 0, 2: 0, 3: 0.35, 4: 0.35 };
/** The title of a drawn order. Its code alone tells it, long before the order is made (a third of a second and more each, four times that on a phone): so the board has the titles of its rows at once. '' for an order that is not drawn. */
export const titleFor = (level: Level, seed: number): string => (level ? (USES[briefOf(level, seed)]?.[Math.floor(stream(seed, level, 3)() * USES[briefOf(level, seed)].length)]?.title ?? '') : '');
/** One try: draw a rival, size it, fire it. Null if it is not a sound motor. */
function draft(level: Level, seed: number, go: number): Order | null {
  const key = briefOf(level, seed), B: Brief = BRIEFS[key], r = stream(seed, level, 2, go), s = LEVELS[level].slack, { title, text, why } = USES[key][Math.floor(stream(seed, level, 3)() * USES[key].length)];
  const od = whole(r, ...(B.od ?? [110, 310]), 10), qty = whole(r, ...B.qty), [tCold, tHot] = B.temps ?? pick(r, TEMPS[level]), burstFactor = pick(r, B.factors), ways = B.ways.flatMap((v) => Array<Way>(v[2]).fill(v)), [caseMat, routes] = pick(r, ways), route = pick(r, routes), propellant = pick(r, [...B.propellants]);
  const noPrint = B.noPrint || burstFactor >= 1.6; // whoever asks for an extra strong motor has people beside it (NEAR in contractwords.ts), and wants no young process there
  // the special demands: those of the brief, and one or two more. A motor for a cool skin is insulated for it
  const own = B.own ?? [], pool = (B.more ?? MORE).filter((k) => !own.includes(k)), more: Extra['key'][] = []; while (own.length + more.length < demandsIn(level, B)) more.push(...pool.splice(Math.floor(r() * pool.length), 1)); const special = [...own, ...more], two = B.ports === 'two', end = B.ports === 'end';
  const tCase = pick(r, two || end ? (od < 180 ? [165, 180] : [150, 165, 180]) : [120, 150, 180]), most = Math.min(tCase, metalOf(choose(SANDBOX, 'caseMat', caseMat)).maxT), charge = portFor(r, B.ports), throat = r(), thick = r();
  const idea: Idea = { caseMat, make: { route }, propellant, ...charge, p20: B.p20[0] + (B.p20[1] - B.p20[0]) * r(), coneDeg: whole(r, 13, 17), dome: pick(r, [0.5, 0.5, 0.55, 0.6]), joint: r() < 0.5 ? 'flange' : 'thread', insert: B.inserts ? pick(r, B.inserts) : more.includes('wear') && throat < 0.5 ? 'fine' : 'graphite', ...aftFor(r, special.includes('length')), ...(B.tube ? { nozzles: undefined, submerged: undefined, tubeL: whole(r, 100 * B.tube[0], 100 * B.tube[1], 5) / 100, tubeA: whole(r, 25, 35) / 10 } : {}), ...((charge.segments ?? 1) > 1 && thick < 0.5 ? { two: true } : {}) };
  const [least, highest] = B.load ?? [0.5, 1.6], task: Task = { od, impulse: 75e3 * (od / 200) ** 3 * (least + (highest - least) * r()), tCold, tHot, burstFactor: burstFactor * (1.02 + 0.04 * r()), tCase: more.includes('skin') ? Math.min(0.93 * most, tHot + 20 + 25 * r()) : (0.88 + 0.08 * r()) * most, exit: 0.46 + 0.2 * r(), liner: 0.0075 * od, holds: SPARE }; // a rival does not trust a very thin sheet of rubber
  // only one drawing in five of a charge with two shapes has two levels that are far enough apart. A look at each before it is sized takes a tenth of the time
  if (two) { const looks = () => { const d = sizeMotor(idea, task, 0), q = d && twoLevels(fire(d, { tempC: 20, holds: true }, quick(d))); return !!q && q.boost > BOOST[level] + 0.2 && q.sustain < 0.96 * SUSTAIN; }; let go = 0; while (!looks()) { if (++go > 14) return null; Object.assign(idea, { two: undefined }, portFor(r, B.ports)); } }
  let d = sizeMotor(idea, task); if (!d) return null; if (d.wall < thinnest(d, route)) d = put(d, 'wall', up(thinnest(d, route), 0.05)); let bb = burnBackOf(d, FINE); const spared = sparedFor(d, bb, tHot, most); if (!spared) return null; if (spared !== d) { d = spared; bb = burnBackOf(d, FINE); }
  const hard = !B.freeRing && r() < TIGHT[level] ? cooledFor(d, tHot, RING_TIGHT, bb) : null, cool = B.freeRing ? d : hard ?? cooledFor(d, tHot, RING, bb), tRing = B.freeRing ? undefined : hard ? RING_TIGHT : RING; if (!cool) return null; d = cool;
  const limits: Order = { ...PLAIN, od, tCold, tHot, tCase, ...(tRing === undefined ? {} : { tRing }), extra: special.map((k) => ({ key: k, limit: k === 'burnMin' || k === 'boost' || k === 'tail' ? 0 : 1e9 })) }, seen = review(d, bb, limits), is = (k: string) => seen.checks.find((c) => c.key === k)!.is, range = propOf(d).range;
  if (!seen.pass || is('port') < 2.1 || is('nozzle') < 0.42 || (!two && is('area') > 2) || is('burst') < 1.01 * burstFactor || is('burst') > 1.2 * burstFactor || seen.hot.peak > Math.min(16, range[1]) || seen.nominal.peak < range[0] || d.grainLength > (end ? 2.6 : 9) * od || d.grainLength < (end ? 0.8 : 1.5) * od) return null;
  if (two && (is('boost') < 1.03 * BOOST[level] || is('sustain') > 0.985 * SUSTAIN)) return null;
  // the lines, round what this motor does
  const impulse = twoDown((is('impulse') * 1e3) / (1 + s / 2)), side: Record<Extra['key'], () => number> = { ash: () => 0.06, length: () => up(is('length') * (1 + (two ? s / 3 : s)), 10), burnMin: () => down(is('burnMin') * (1 - s), 0.1), burnMax: () => up(is('burnMax') * (1 + s), 0.1), wear: () => Math.max(1, up(is('wear') * (1 + s), 0.5)) /* a layer of particles can leave a throat no wider than it was, and nobody asks for less than 1% */, skin: () => up(is('skin') * (1 + s), 1), thrust: () => up(is('thrust') * (1 + s), is('thrust') < 5 ? 0.1 : is('thrust') < 20 ? 0.5 : 1), boost: () => BOOST[level], sustain: () => SUSTAIN, tail: () => down(is('tail') * (1 - s), 5) };
  const o: Order = { ...limits, code: codeFor(level, seed), seed, level, customer: B.customer, brief: key, title, text, why, qty, impulse, areaRatio: two || end ? NO_AREA : up(is('area') * (1 + s), 0.05), burstFactor, extra: special.map((k) => ({ key: k, limit: side[k]() })), weights: B.weights, ...(noPrint ? { noPrint: true as const } : {}) };
  // what is inspected and tested, in any order: the first plan that loses a few motors in a hundred. It leaves the joint efficiency as it is, and a look at the charge is only worth it where a crack can burn through
  const basis = basisOf(d, bb, tCold, tHot, caseLimit(d, o)), burns = Math.max(...basis.bare) > basis.limit, few = two || end ? FEWEST : FEW, some = two || end ? 1200 : 500, bid = (e: MotorDesign, n?: number) => bidOf(e, o, bb, basis, n), fits = (b: ReturnType<typeof bidOf>) => b.lost >= few && b.lost <= MANY && b.plan.risk.by.heat < HOT;
  if (level === 4) return sharper(d, o, bb, basis);
  const plans = looksFor(route).flatMap((l) => (['none', ...(burns ? ['bore', 'xray', 'both'] : [])] as ChargeLook[]).flatMap((charge) => [0, 1.1].map((proof) => ({ at: r(), e: setMake(d, { look: l, proof, charge }) })))).filter((v) => v.e.jointEff === d.jointEff); if (bid(plans[0].e, some).lost < few || bid(plans[plans.length - 1].e, some).lost > MANY) return null; plans.sort((p, q) => p.at - q.at); // the first plan checks the least, and the last one the most: together they nearly always show at once that no plan fits
  let others: Bid[] | null = null; const beaten = (b: Bid) => { const v = Math.max(0, ...(others ??= othersOf(d, o, bb, basis)).map((q) => weighed(compare({ ...o, rival: b }, q)))); return v >= BEATEN[0] && v <= BEATEN[1]; };
  for (const { e } of plans) {
    if (!fits(bid(e, some))) continue; const b = bid(e); if (!fits(b) || !beaten(b) || !review(e, bb, o).pass) continue;
    // The bid is worked out like the one of a player, so that the same motor has the same bid. `bb` is a quick march for a charge that changes along the way: its peak is up to 1.7% low, and it loses too few motors
    const own = isPlain(e) ? b : bidOf(e, o); return { ...o, rival: { design: e, mass: own.mass, cost: own.cost, days: own.days, lost: own.lost } };
  }
  return null;
}
/** The version of the generator. A page keeps the number of the draw that worked together with it, so raise it by one with every change, here or in the model, after which any order comes from another draw. A test counts the draws of sixty orders. With a new version the same code gives another
 * order: designs that were kept for the old one still load (desk.ts), its medal stays in the career (career.ts), and its bid and its call count no more. Version 2: thrust, c*, throat wear and the heat of the case as they are since December 2026. Version 3: a batch is judged by the limit of the customer, also for a motor without a flaw. Version 4: the prices of December 2026, above all that of tungsten; flat ends of segments that burn at the rate of still gas; and no gas where the thicker insulation of two stands. Version 5: a wound case that nobody inspects counts for less. Version 6: the last moment before a charge burns out is fired too, so a pressure that rises to the end peaks up to 1.2% higher; and the bid of a rival whose charge has two shapes is worked out like a player's. Version 7: the throat wears as its wall heats (erosion.ts). It waits before it opens, and most throats of graphite then lose less than the steady 0.1 mm/s of before, so most peaks are 2 to 5% higher. The heat goes by the glow of the gas too: a smoky one in a wide chamber heats the insulation more, a clean one in a small chamber less (CLOUD in heat.ts). The nozzle end is solved by itself, the insulation of each motor holds a little better or worse than drawn, and a firing no longer ends up to a step late. Version 8: ten times the motors, the hot strengths and prices of the site, and the heat of bare and painted cases. Version 9: the ring at the nozzle end counts the heat that the nozzle and the closure store (ringheat.ts), and most orders set a limit for it, so a rival has a thinner insert, a cooler cone or another closure where it needs one; a flange has bolts for what it adds by prying; more rivals flow-turn their case or turn it from bar; and contracts written by hand have another draft, rival or fee. */
export const GENERATOR = 9;
/** The contracts that the player took from an earlier version and has not delivered (drawn.ts), and that version. The page fills it once, before it reads anything else. */
const heldAs = new Map<string, number>();
export const holdAs = (all: readonly Order[]) => { heldAs.clear(); for (const o of all) if (o.was) heldAs.set(o.code, o.was.v); };
/** The version in which the contract with this code stands for this player: the present one, but for an open one from before. */
export const versionNow = (code: string) => heldAs.get(code) ?? GENERATOR;
/** Makes an order one draw at a time. It yields the number of draws so far, and returns the order. `from`: the first draw to make, for a page that knows which one worked. */
export function* orderSteps(level: Level, seed: number, from = 1): Generator<number, Order> { for (let go = from; level; go++) { const o = draft(level, seed, go); if (o) return o; yield go; } return missionAt(seed)?.order ?? specialAt(seed)?.order ?? CONTRACT; }
/** The order of a level and a seed, always the same. Level 0 is the demonstration, or the mission with this seed. */
export function makeOrder(level: Level, seed: number): Order { const steps = orderSteps(level, seed); for (;;) { const s = steps.next(); if (s.done) return s.value; } }
export const dailyOrder = (date: string) => { const { level, seed } = dailyOf(date); return makeOrder(level, seed); };
export const offers = (seed: number) => offersOf(seed).map((q) => makeOrder(q.level, q.seed));

// ---- the first draft of the player ----

type Slip = 'wall' | 'heat' | 'short';
const WEAK = 0.9; // how deep the slots near the nozzle are in the draft of a contract with a strong start, as a share of what was sized
const SLIPS: Slip[][] = [['wall', 'heat'], ['heat', 'short'], ['wall', 'short'], ['wall', 'heat', 'short'], ['wall'], ['heat'], ['short'], []];
/** So far may a first draft be over the limit for its burn time, and for its push, as a multiple of it. */
const REACH = { burn: 1.6, push: 1.4 };
/** Charges for a draft that has to burn short, and for one that has to burn slowly and push softly, for a case of 200 mm. */
const THIN: Pick<Idea, 'port'>[] = [{ port: { kind: 'star', points: 8, tipD: 140, valleyD: 76 } }, { port: { kind: 'slots', slots: 8, coreD: 85, slotW: 10, slotD: 150 } }, { port: { kind: 'star', points: 6, tipD: 130, valleyD: 70 } }],
  THICK: Pick<Idea, 'port' | 'segments' | 'ends'>[] = [{ port: { kind: 'circular', d: 74 }, segments: 3, ends: 2 }, { port: { kind: 'slots', slots: 6, coreD: 55, slotW: 10, slotD: 95 } }];
/**
 * What the player starts from: a motor of the right diameter that somebody sized in a hurry. A plain steel case, propellant A, a slotted charge and a closure that is screwed in. Then the usual slips
 * of a first draft: a wall that is sized for a mild day, thin insulation, a charge that is too short. The insulation is only a little too thin: a case past its limit is a lost motor, and a first plan that loses all of them teaches nothing. It misses two or three lines of the order by a clear step, and every one can be put right.
 */
export function draftFor(o: Order): MotorDesign {
  const mission = missionOf(o.code) ?? specialOf(o.code); if (mission) return mission.draft; // written by hand, like its order
  const coolest = Math.min(o.tCase, o.extra.find((e) => e.key === 'skin')?.limit ?? 999), r = stream(o.seed, o.level, 9), slots = (n: number, coreD: number, slotD: number): Pick<Idea, 'port'> => ({ port: { kind: 'slots', slots: n, coreD, slotW: 10, slotD } });
  const task: Task = { od: o.od, impulse: 1.05 * o.impulse, tCold: o.tCold, tHot: o.tHot, burstFactor: 1.04 * o.burstFactor, tCase: 0.92 * coolest, exit: 0.6, liner: 0.0075 * o.od }, idea = { caseMat: 'd6ac', joint: 'thread' as const, make: { route: 'weld', look: 'rt' } as Partial<Make>, propellant: 'a', p20: 7 };
  // A contract with a strong start needs a second shape near the nozzle: with one shape from end to end a motor gets to about 1, where 2.4 and more is asked, and no single change of it is enough (before version 9 all such drafts were like that, and the advice had nothing to say). So this draft has that shape, and its slots are not deep enough yet
  const weak = o.extra.some((e) => e.key === 'boost'), pair = (d: number, n: number, share: number): Pick<Idea, 'port' | 'rear' | 'two'> => ({ two: true, port: { kind: 'circular', d }, rear: { share, port: { kind: 'slots', slots: n, coreD: d, slotW: 15, slotD: 156 } } });
  const shapes: Pick<Idea, 'port' | 'rear' | 'two'>[] = weak ? [pair(58, 10, 0.34), pair(62, 9, 0.36), pair(54, 10, 0.32), pair(66, 10, 0.36)] : [slots(whole(r, 6, 8), 70, 115), slots(6, 75, 130), slots(7, 85, 125), slots(6, 100, 140), slots(8, 60, 100)];
  let best: { d: MotorDesign; off: number } | null = null; const order = o.level ? SLIPS.map((s, i) => ({ s, at: i < 4 ? r() : i })).sort((a, b) => a.at - b.at).map((v) => v.s) : SLIPS;
  // Level 1 is the easy one, and its draft has to be easy to mend: it misses two lines at the most, each within reach of one size. A motor that is sized without a look at the special lines of its kind cannot promise that
  // (before version 8 a draft could push for 9 s where 3 s were allowed, or have no tube where one was asked for). So the draft of level 1 is the motor of the rival, which meets every line, with one or two slips
  // The line on the burn time must be within reach too: a draft that burned three times as long as is allowed led round in circles, because no single change helps it (3 of 31 short burns). One that is further off than REACH is not shown where a thinner charge or a faster propellant gets nearer.
  // The same for a long burn or a clean one that may only push softly: there a thicker charge does it (4 of 60)
  const most = (key: Extra['key']) => o.extra.find((e) => e.key === key)?.limit, short = most('burnMax'), soft = most('burnMin') || most('ash') ? most('thrust') : undefined, far = (d: MotorDesign) => { const f = fire(d, { tempC: 20, holds: true }, quick(d)); return f.action > REACH.burn * (short ?? Infinity) || Math.max(...f.frames.map((q) => q.F)) > 1000 * REACH.push * (soft ?? Infinity); };
  const made = (p: Pick<Idea, 'port' | 'rear' | 'two'> & Partial<Idea>, insert?: string) => () => sizeMotor({ ...idea, insert, ...p }, task, 2), plain = [undefined, 'tungsten'].flatMap((insert) => shapes.map((p) => made(p, insert))), near = short ? [...THIN.map((p) => made(p)), ...THIN.map((p) => made({ ...p, propellant: 'e' }))] : soft ? THICK.map((p) => made(p)) : [];
  let first = o.level > 1 && near.length ? plain[0]() : null; if (first && !far(first)) first = null;
  const ideas: (() => MotorDesign | null)[] = o.level === 1 && o.rival.design ? [() => o.rival.design] : first ? [...near, ...plain] : plain;
  for (const idea_ of ideas) { const made = idea_(); if (made && near.includes(idea_) && far(made)) continue; const sized = made && o.level > 1 && o.tRing !== undefined ? (cooledFor(made, o.tHot, RING, quick(made)) ?? made) : made; /* a tight limit for the ring is left for the player: that is the decision of such a contract */ if (sized) for (const slips of o.level === 1 ? order.filter((q) => q.length && q.length < 3) : order) { // the next shape only where no slip of this one gives a clear miss, and a throat that hardly wears only where graphite misses one line too many with every shape
    let d = sized; if (weak && o.level > 1 && d.rear) d = put(d, 'rear.slotD', WEAK * (d.rear.port as { slotD: number }).slotD);
    if (slips.includes('wall')) d = put(d, 'wall', 0.82 * d.wall); if (slips.includes('short')) d = put(d, 'grainLength', 0.86 * d.grainLength);
    if (slips.includes('heat')) for (let n = 0; n < 3; n++) { const [tube, ends] = linersFor(d, fire(d, { tempC: o.tHot, holds: true }, quick(d)), 1.045 * coolest); d = put(put(d, 'insulation', Math.max(0.75 * d.insulation, tube)), 'endInsulation', Math.max(0.75 * d.endInsulation!, ends)); } // last, because the wall and the length change the heat too. In small steps: thinner rubber makes a thicker charge, and that burns longer
    const lines = review(d, burnBackOf(d, FINE), o).checks, miss = lines.filter((c) => !c.pass), clear = miss.every((c) => c.need === 0 || (Math.abs(c.is / c.need - 1) > 0.03 && !(c.key === 'heat' && c.is > (c.need < 150 ? 1.25 : 1.1) * c.need))), // not by a hair, and not so hot that most of the batch is lost
      off = (o.level === 1 ? (miss.length < 1 ? 1 : Math.max(0, miss.length - 2)) : miss.length < 2 ? 2 - miss.length : Math.max(0, miss.length - 3)) + (clear ? 0 : 0.5); if (!best || off < best.off) best = { d, off }; if (!off) return d;
  } }
  return best?.d ?? put({ ...OPENING }, 'caseOd', o.od);
}
/** The draft for the demonstration, which every new player sees first. It is written down here, because to work it out holds the first visit up by a third of a second, and by more than one on a phone. A test works it out and compares. Only its insulation at the ends is thicker than draftFor says (6.9 mm). Motors differ in how hot their case gets: with a wall of 1.0 mm, which is what most players try first, one motor in 16 would be lost to heat, and the batch sent back. */
const FIRST: MotorDesign = { caseOd: 200, wall: 0.8, uts: 1520, jointEff: 0.9, caseRho: 7850, insulation: 1.25, grainLength: 925, port: { kind: 'slots', slots: 8, coreD: 70, slotW: 10, slotD: 115 }, throatD: 47.8, exitD: 149.6, coneDeg: 15, dome: 0.5, joint: 'thread', bolts: { n: 24, size: 8, cls: '10.9' }, propellant: 'a', insert: 'graphite', caseMat: 'd6ac', make: { route: 'weld', look: 'rt', proof: 0, charge: 'none' }, segments: 1, ends: 0, endInsulation: 8.1 };
const drafts = new WeakMap<Order, MotorDesign>([[CONTRACT, FIRST]]);
/** The first draft of an order (draftFor), worked out once. */
export function startFor(o: Order): MotorDesign { let d = drafts.get(o); if (!d) drafts.set(o, (d = draftFor(o))); return d; }
/** Remember a draft that was worked out elsewhere: beside the page, or on an earlier visit. */
export const keepDraft = (o: Order, d: MotorDesign) => { drafts.set(o, d); };
