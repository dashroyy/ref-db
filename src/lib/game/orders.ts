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
import { CONTRACT, SCATTER, FIELDS, OPENING, SANDBOX, bidOf, boltRoom, boltSizes, burnBackOf, caseLimit, choose, degrees, heldMount, isWide, maxExpected, rangeOf, review, setBolts, setField, setPort, tidy, twoLevels, type Bid, type Extra, type Order, type Weights } from './contract.ts';
import { bondOf } from './heat.ts';
import { bothWalls } from './hotwall.ts';
import { basisOf, setMake, stream, looksFor, thinnest, wallFor, type Basis, type ChargeLook, type Look, type Make, type RouteKey } from './make.ts';
import { fire, grainOd, isPlain, metalOf, pinsOf, portToThroat, propOf, ringOf, P_AMB, type Firing, type MotorDesign } from './motor.ts';
import { scaledMount, type Mount } from './mount.ts';
import { pinHolds, pinRoom } from './pins.ts';
import { missionAt, missionOf, specialAt, specialOf } from './missions.ts';
import { LOST, compare, weighed } from './score.ts';
import { BOLT_AREA, BOLT_CLASS } from './stock.ts';

export type Level = Order['level'];
/** `slack`: how much room a line leaves beside what the rival does. */
export const LEVELS: Record<Level, { name: string; about: string; slack: number }> = {
  0: { name: 'Demonstration', about: 'The same order for everyone, to start with', slack: 0.1 }, 1: { name: 'Routine', about: 'Generous limits', slack: 0.15 },
  2: { name: 'Demanding', about: 'Tight limits', slack: 0.08 }, 3: { name: 'Severe', about: 'Very tight limits', slack: 0.04 },
};
export interface Customer { name: string; mark: string; hue: number; voice: string }
export const CUSTOMERS = {
  halden: { name: 'Halden Dynamics', mark: 'HD', hue: 18, voice: 'We have a stand booked and nothing to put on it. Soon would be good.' },
  corrow: { name: 'Corrow & Vale', mark: 'CV', hue: 205, voice: 'We order a lot, and we count every penny of it.' },
  tessaly: { name: 'Tessaly Works', mark: 'TW', hue: 165, voice: 'Every kilogram you leave out is one that we can use.' },
  norrvik: { name: 'Norrvik Range Services', mark: 'NR', hue: 190, voice: 'Our store has no heating. The motor has to work anyway.' },
  brannock: { name: 'Brannock Fell', mark: 'BF', hue: 95, voice: 'We would like a long, even push. No surprises, please.' },
  ilmar: { name: 'Ilmar Test Group', mark: 'IT', hue: 275, voice: 'Our cameras have to see through the exhaust.' },
  quillon: { name: 'Quillon Motors', mark: 'QM', hue: 350, voice: 'Short and hard. The timing is the whole point.' },
  varrick: { name: 'Varrick Tracks', mark: 'VT', hue: 330, voice: 'First a hard shove, and then a steady hand. In that order.' },
  sollen: { name: 'Sollen & Reeve', mark: 'SR', hue: 235, voice: 'Take your time. That is what we are paying for.' },
  penrose: { name: 'Marl & Penrose', mark: 'MP', hue: 120, voice: 'The space round the tail is ours. Please keep out of it.' },
  osmund: { name: 'Osmund & Daughters', mark: 'OD', hue: 45, voice: 'The last supplier let us down. The date has not moved.' },
} satisfies Record<string, Customer>;
export type CustomerKey = keyof typeof CUSTOMERS;

/** What a rival builds with: the metal or fibre of the case, the routes for it, and how often it comes up. */
type Way = [mat: string, ways: RouteKey[], often: number];
/** A kind of order. `for`: titles, and what the motor is for. `qty`: from, to and step. `od`: the smallest and the largest case, if it is not 110 to 310 mm. `temps`: always these, or those of the level.
 * `ports`: the charge of the rival. 'two' is a round bore with slots at the nozzle end, and 'end' has no port. `own`: the special lines of this kind, and `more`: what a higher level can add. `inserts`: throats, if not only graphite. `load`: the least and the most impulse, 1 is 75 kN·s for a case of 200 mm. `tube`: a blast tube, by its length in diameters. */
export interface Brief { name: string; customer: CustomerKey; weights: Weights; qty: [number, number, number]; od?: [number, number]; factors: number[]; propellants: string; p20: [number, number]; ways: Way[]; ports: 'any' | 'thick' | 'thin' | 'two' | 'end'; own?: Extra['key'][]; more?: Extra['key'][]; inserts?: string[]; load?: [number, number]; tube?: [number, number]; temps?: [number, number]; for: [title: string, use: string][] }
const w = (mass: number, cost: number, days: number, reliability: number): Weights => ({ mass, cost, days, reliability });
const WELD: RouteKey[] = ['weld'], FLOW: RouteKey[] = ['flow'], BAR: RouteKey[] = ['bar'], WIND: RouteKey[] = ['wound'];
export const BRIEFS = {
  demonstration: { name: 'Demonstration', customer: 'halden', weights: w(20, 25, 35, 20), qty: [4, 8, 1], factors: [1.5], propellants: 'aabd', p20: [6, 10], ways: [['d6ac', WELD, 3], ['al2219', WELD, 1], ['aluminium', BAR, 1]], ports: 'any', for: [['Boost motor, trial batch', 'They push a test vehicle off its rail.'], ['Sled motor, trial batch', 'They push a sled along our test track.'], ['Sounding rocket booster, trial batch', 'They lift a weather instrument off the pad.']] },
  production: { name: 'Production', customer: 'corrow', weights: w(20, 45, 15, 20), qty: [60, 144, 12], od: [110, 200], factors: [1.4, 1.5], propellants: 'aabd', p20: [6, 10], ways: [['d6ac', [...WELD, ...FLOW], 3], ['glass', WIND, 2], ['al2219', WELD, 1], ['cdv', WELD, 1]], ports: 'any', for: [['Booster, series order', 'They start a family of small sounding rockets, one a week.'], ['Sled motor, yearly lot', 'They drive the sleds of three test tracks for a year.'], ['Gas source, series order', 'They fill the tanks of our blow-down tunnels.']] },
  lightweight: { name: 'Lightweight', customer: 'tessaly', weights: w(50, 10, 15, 25), qty: [8, 24, 2], factors: [1.4, 1.5], propellants: 'abbe', p20: [7, 11], ways: [['titanium', WELD, 2], ['aluminium', FLOW, 2], ['maraging', [...WELD, ...FLOW], 2], ['glass', WIND, 1], ['tista', WELD, 1]], ports: 'any', own: ['length'], for: [['Sounding rocket upper stage', 'It lights at height, and its own mass comes off the instruments.'], ['Boost stage for a research rocket', 'It has to fit between the fins and the payload.'], ['Kick stage for a high-altitude probe', 'It rides up under another motor, so it must be short as well.']] },
  coldstore: { name: 'Cold store', customer: 'norrvik', weights: w(20, 20, 15, 45), qty: [12, 36, 2], factors: [1.6, 1.75], propellants: 'aabd', p20: [6, 9], ways: [['d6ac', [...WELD, ...FLOW], 3], ['maraging', WELD, 2], ['aluminium', FLOW, 1], ['cdv', WELD, 1]], ports: 'any', temps: [-54, 71], for: [['Boost motor for an unheated store', 'They carry rescue lines out to ships.'], ['Weather rocket motor for the far north', 'They lie in a shed all winter and fly in the summer.'], ['Line-throwing motor, cold store', 'They wait for years, and then they have to work once.']] },
  clean: { name: 'Clean exhaust', customer: 'ilmar', weights: w(25, 30, 20, 25), qty: [24, 48, 4], factors: [1.4, 1.5], propellants: 'ccf', p20: [5, 9], ways: [['d6ac', [...WELD, ...FLOW], 3], ['aluminium', FLOW, 1], ['al2219', WELD, 2]], ports: 'any', own: ['ash'], for: [['Low-smoke sled motor', 'They push a sled past a row of high-speed cameras.'], ['Low-smoke boost motor', 'We film every launch from behind, and we want to see it.'], ['Clean gas source', 'The gas goes through our instruments, so there must be very little in it.']] },
  longburn: { name: 'Long burn', customer: 'brannock', weights: w(35, 25, 15, 25), qty: [12, 48, 4], factors: [1.4, 1.5], propellants: 'ddf', p20: [5, 8], ways: [['d6ac', [...WELD, ...FLOW], 3], ['titanium', WELD, 2], ['glass', WIND, 1]], ports: 'thick', own: ['burnMin'], for: [['Sustainer for a long track', 'They hold a sled at one speed while it is measured.'], ['Sounding rocket sustainer', 'The instruments do not like a hard push.'], ['Gas source, long run', 'They turn a test turbine for as long as they burn.']] },
  shortpulse: { name: 'Short pulse', customer: 'quillon', weights: w(35, 20, 25, 20), qty: [8, 24, 2], factors: [1.5, 1.6], propellants: 'eeec', p20: [7, 11], ways: [['maraging', [...WELD, ...FLOW], 2], ['d6ac', WELD, 3], ['titanium', WELD, 2]], ports: 'thin', own: ['burnMax'], for: [['Sled pusher, short pulse', 'The sled has to be at full speed before the first gate.'], ['Launch boost motor, short pulse', 'It gives all its push at the start of the flight.'], ['Drop-test accelerator', 'It helps gravity for a moment, and then lets go.']] },
  rush: { name: 'Rush order', customer: 'osmund', weights: w(20, 20, 45, 15), qty: [4, 12, 1], od: [110, 260], factors: [1.4, 1.5], propellants: 'aabd', p20: [6, 10], ways: [['aluminium', BAR, 2], ['d6ac', [...WELD, ...BAR], 3], ['glass', WIND, 1]], ports: 'any', own: ['length'], for: [['Replacement boost motor', 'The bay is built, so the motor has to fit it.'], ['Sled motor, wanted soon', 'The track is ours for one week, and the week is fixed.'], ['Sounding rocket motor, late order', 'The launch window opens whether we are there or not.']] },
  boost: { name: 'Boost and sustain', customer: 'varrick', weights: w(30, 25, 20, 25), qty: [8, 24, 2], od: [130, 260], factors: [1.4, 1.5], propellants: 'aabd', p20: [6.5, 11], ways: [['d6ac', [...WELD, ...FLOW], 3], ['maraging', FLOW, 1], ['titanium', WELD, 2], ['cdv', WELD, 1]], ports: 'two', load: [0.75, 1.3], own: ['boost', 'sustain', 'length'], more: ['skin', 'wear'], for: [['Sled motor, two levels', 'They break a heavy sled loose, and then hold its speed.'], ['Rocket motor, launch and climb', 'It leaves the rail fast, and then only has to beat the drag.'], ['Tow motor for a sea trial', 'They jerk the float off the ramp and then pull it along.']] },
  endurance: { name: 'Endurance', customer: 'sollen', weights: w(25, 25, 20, 30), qty: [6, 18, 2], od: [130, 220], factors: [1.4, 1.5], propellants: 'aaab', p20: [5.5, 9.5], ways: [['d6ac', [...WELD, ...FLOW], 3], ['s4130', BAR, 1], ['cdv', WELD, 1], ['titanium', WELD, 2], ['maraging', FLOW, 1]], ports: 'end', load: [0.26, 0.48], own: ['burnMin', 'length'], more: ['wear', 'thrust'], inserts: ['tungsten'], for: [['Slow burner for a turbine rig', 'It keeps a small turbine at speed while everything on it is measured.'], ['Station keeper for a sounding balloon', 'It holds the payload against the wind for as long as it burns.'], ['Heat source for a material test', 'They blow hot gas over a sample until it is hot right through.']] },
  tail: { name: 'Slim tail', customer: 'penrose', weights: w(30, 25, 20, 25), qty: [8, 24, 2], od: [130, 270], factors: [1.4, 1.5], propellants: 'aabd', p20: [6.5, 10], ways: [['d6ac', [...WELD, ...FLOW], 3], ['maraging', FLOW, 1], ['titanium', WELD, 1], ['al2219', WELD, 1]], ports: 'any', load: [0.6, 1.4], tube: [0.7, 1.4], own: ['tail'], more: ['length', 'skin', 'wear', 'thrust'], for: [['Motor with a slim tail', 'The fins and what turns them go round its back end.'], ['Sled motor behind an axle', 'The jet has to leave behind the rear axle of the sled.'], ['Upper stage inside a skirt', 'The recovery gear is packed round the tail.']] },
} satisfies Record<string, Brief>;
export type BriefKey = keyof typeof BRIEFS;
const KEYS = Object.keys(BRIEFS) as BriefKey[];

// ---- codes and dates ----

const SEEDS = 36 ** 5; // a code has five signs for its seed
/** Level and seed as a short code, such as 2-0k3f9. At level 0 it is that of the demonstration, of a mission of the campaign, such as c-3, or of a special contract, such as x-1. */
export const codeFor = (level: Level, seed: number) => (level ? `${level}-${seed.toString(36).padStart(5, '0')}` : (missionAt(seed)?.code ?? specialAt(seed)?.code ?? CONTRACT.code));
export const codeOf = (o: Pick<Order, 'level' | 'seed'>) => codeFor(o.level, o.seed);
/** A code out of what a player types or pastes: the code itself, or a link with #c= and the code. Null if it is none. */
export function readCode(text: string): { level: Level; seed: number } | null {
  const s = String(text).trim().toLowerCase(), m = /(?:^|#c=)([0-3cx])-([0-9a-z]{1,5})$/.exec(s.length < 400 ? s : ''); if (!m) return null; if (m[1] === 'c' || m[1] === 'x') { const o = (m[1] === 'c' ? missionOf(`c-${m[2]}`) : specialOf(`x-${m[2]}`))?.order; return o ? { level: 0, seed: o.seed } : null; } const level = +m[1] as Level;
  return level ? { level, seed: parseInt(m[2], 36) } : m[2] === CONTRACT.code.slice(2) ? { level, seed: CONTRACT.seed } : null;
}
const seedFrom = (...k: number[]) => Math.floor(stream(k[0], ...k.slice(1))() * SEEDS);
/** The daily order: Monday is easy, Tuesday to Thursday are harder, and Friday to Sunday are hard. The date is that of UTC. */
export function dailyOf(date: string): { level: Level; seed: number } {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(date), at = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; if (!m || new Date(at).toISOString().slice(0, 10) !== date) throw new RangeError(`"${date}" is no date`);
  const day = Math.round(at / 864e5), week = (day + 3) % 7; return { level: week === 0 ? 1 : week < 4 ? 2 : 3, seed: seedFrom(day, 1961) }; // 1970-01-01 was a Thursday
}
/** The kind of an order, before it is made. */
export const briefOf = (level: Level, seed: number): BriefKey => (level ? KEYS[Math.floor(stream(seed, level, 1)() * KEYS.length)] : (missionAt(seed) ?? specialAt(seed) ?? { order: CONTRACT }).order.brief);
/** Three orders to choose from, one of each level and all of a different kind. */
export function offersOf(seed: number): { level: Level; seed: number }[] {
  const out: { level: Level; seed: number }[] = [], kinds = new Set<BriefKey>(); for (const level of [1, 2, 3] as Level[]) for (let go = 0; ; go++) { const s = seedFrom(seed, level, go), k = briefOf(level, s); if (kinds.has(k)) continue; kinds.add(k); out.push({ level, seed: s }); break; } return out;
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
/** The fewest and smallest bolts that hold a pressure on the closure, MPa. */
export function boltsFor(d: MotorDesign, p: number): MotorDesign {
  const push = p * Math.PI * (d.caseOd / 2 - d.wall) ** 2, sizes = boltSizes(d).filter((v, i, all) => v >= 0.028 * d.caseOd || i === all.length - 1); for (const cls of ['10.9', '12.9']) for (const size of sizes) { const n = Math.max(8, Math.ceil(push / (BOLT_AREA[size] * BOLT_CLASS[cls]))); if (n <= boltRoom(d, size)) return setBolts(d, { n, size, cls }); }
  const size = sizes[sizes.length - 1]; return setBolts(d, { n: boltRoom(d, size), size, cls: '12.9' });
}
/** The fewest pins that hold a pressure on the closure, MPa. */
export function pinsFor(d: MotorDesign, p: number): MotorDesign {
  const lo = Math.ceil(0.025 * d.caseOd), hi = Math.floor(0.1 * d.caseOd); let best: MotorDesign | null = null; const n = (e: MotorDesign) => e.pins!.n;
  for (let size = lo; size <= hi; size++) for (let k = 8; k <= Math.min(48, pinRoom(d.caseOd / 2 - d.wall, size)); k += 2) { if (best && k >= n(best)) break; const e = { ...d, pins: { n: k, size } }; if (pinHolds(pinsOf(e), ringOf(e)).p >= p) { best = e; break; } }
  return best ? tidy(best) : d;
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
  if (u < 0.12 && kind !== 'thin') return { port: { kind: 'circular', d: whole(r, 72, 90, 2) + t / 2 }, segments: whole(r, 2, 4), ends: 2 };
  if (u < 0.55) { const tipD = whole(r, 110, 130, 5) + t; return { port: { kind: 'star', points: whole(r, 5, 8), tipD, valleyD: Math.round(tipD * (0.48 + 0.08 * r())) } }; }
  const coreD = whole(r, 60, 80, 5) + t / 2; return { port: { kind: 'slots', slots: whole(r, 6, 9), coreD, slotW: 10, slotD: coreD + whole(r, 40, 55, 5) + t / 2 } };
}
/** What a rival may do at the aft end. If the motor has to be short, one in five has several nozzles, and one in five a nozzle that reaches into the case: a plain motor then has to be shorter in another way. */
function aftFor(r: Dice, short: boolean): Pick<Idea, 'nozzles' | 'submerged' | 'contour'> {
  const u = r(), v = r(), n = pick(r, [2, 3, 4, 4, 6]), s = pick(r, [0.15, 0.2, 0.25]), c = pick(r, [0.7, 0.8, 0.8, 0.9]), at = short ? [0.2, 0.4, 0.4] : [0.03, 0.06, 0.15]; return { ...(u < at[0] ? { nozzles: n } : u < at[1] ? { submerged: s } : {}), ...(v < at[2] ? { contour: c } : {}) };
}
/** Boost ÷ sustain thrust, at least, for each level; and how even the sustain has to be. In the length that these orders allow, a motor with one shape from end to end gets to about 2 (a search over all of them checked it), and one with slots near the nozzle to 3 and more. */
export const BOOST: Record<Level, number> = { 0: 0, 1: 2.3, 2: 2.4, 3: 2.5 }, SUSTAIN = 2;
/** The special lines that a level can add to those of a kind, and how many it adds: with more than four special lines nobody can keep them in mind. */
const MORE: Extra['key'][] = ['skin', 'thrust', 'wear', 'length'], MOST = 4;
export const demandsIn = (level: Level, B: Brief) => (level ? (B.own?.length ?? 0) + Math.min(level - 1, MOST - (B.own?.length ?? 0)) : 0);
const TEMPS: Record<Level, [number, number][]> = { 0: [[-40, 60]], 1: [[-20, 50], [-30, 50], [-40, 60]], 2: [[-40, 60], [-46, 60]], 3: [[-46, 63], [-54, 71]] };
const up = (v: number, step: number) => +(Math.ceil(v / step - 1e-9) * step).toFixed(4), down = (v: number, step: number) => +(Math.floor(v / step + 1e-9) * step).toFixed(4);
/** Two figures, rounded down. */
const twoDown = (v: number) => down(v, 10 ** (Math.floor(Math.log10(v)) - 1));
const FEW = 0.008, MANY = LOST.rival[1], FEWEST = 0.003; // the share of motors that a rival is content to lose: inside what the score counts as a rival's value, so that an equal design always has 50 points. FEWEST: a charge without a port, or with thick insulation all along, where hardly any crack matters
const NO_AREA = 9, PLAIN: Order = { ...CONTRACT, areaRatio: NO_AREA - 0.01, burstFactor: 1, impulse: 1 }; // lines that any motor meets, to read its values. An order with NO_AREA sets no line for the burning area

/** Other cases that anyone would think of, for the same charge and nozzle, each with a thread and with a bolted flange. */
const OTHERS: [mat: string, route: RouteKey, looks: Look[]][] = [['s4130', 'bar', ['none', 'pt']], ['s4130', 'weld', ['rt', 'ut']], ['d6ac', 'flow', ['none', 'ut']], ['d6ac', 'weld', ['ut']], ['aluminium', 'bar', ['none', 'pt']], ['al2219', 'bar', ['none', 'pt']], ['maraging', 'flow', ['none', 'ut']], ['titanium', 'weld', ['ut']], ['glass', 'wound', ['none']], ['carbon', 'wound', ['none']]];
/** The points that the best of them has to reach against a rival, before the call. A real design gets about ten points further, because it changes the charge as well: so no order is hopeless, and none is a gift. */
const BEATEN: [number, number] = [70, 87];
/** What those other cases would bid. It is an estimate without another firing: wall and insulation are sized for the hot firing of the rival, and the charge is as long as its new diameter asks for. */
function othersOf(d0: MotorDesign, o: Order, bb: BurnBack, basis: Basis): Bid[] {
  const hot = fire(d0, { tempC: o.tHot, holds: true }, bb), most = maxExpected(d0, hot).p, less = (1.01 * o.impulse) / Math.min(...basis.impulse), skin = o.extra.find((e) => e.key === 'skin')?.limit ?? 999; // `less`: the rival gives more than the order asks for
  return OTHERS.flatMap(([mat, route, looks]) => {
    let d = setMake(choose(choose(choose(choose(d0, 'caseMat', mat), 'joint', 'thread'), 'closureMat', 'al'), 'coneMat', 'gphen'), { route, look: looks[0], proof: 0, charge: 'none' }); const limit = caseLimit(d, o); d = put(d, 'wall', wallFor(d, 1.005 * o.burstFactor, most)); const [tube, ends, early] = linersFor(d, { ...hot, insul: SPARE }, Math.min(0.97 * limit, 0.985 * skin), 5); d = put(put(d, 'insulation', tube), 'endInsulation', ends); if (d.hotInsulation) d = put(d, 'hotInsulation', early);
    const volume = isPlain(d) ? burnBackOf(d, 30).propVolume : bb.propVolume + (Math.PI / 4) * (grainOd(d) ** 2 - grainOd(d0) ** 2) * d.grainLength; // of a charge that changes along the way only the outside is counted anew
    d = put(d, 'grainLength', (d.grainLength * less * bb.propVolume) / volume); if (d.port.kind !== 'end') d = put(d, 'throatD', d.throatD * Math.sqrt(less)); const seen = (insul: number) => bothWalls(d, { ...hot, insul }, bb.web, limit), walls = seen(1), bare = walls.bare.peak, b: Basis = { ...basis, impulse: basis.impulse.map((v) => v * less), charge: basis.charge * less, limit, bare: [bare, bare, bare], walls: [walls, walls, walls], thin: seen(1 - 3 * SCATTER.insul), thick: seen(1 + 3 * SCATTER.insul), fast: null };
    return [d, boltsFor(choose(d, 'joint', 'flange'), 1.01 * o.burstFactor * most)].flatMap((e) => looks.flatMap((look) => (bare > limit ? (['none', 'both'] as ChargeLook[]) : (['none'] as ChargeLook[])).map((charge) => bidOf(setMake(e, { look, charge }), o, bb, b, 300)))).filter((v) => v.lost < 0.03);
  });
}

/** One try: draw a rival, size it, fire it. Null if it is not a sound motor. */
function draft(level: Level, seed: number, go: number): Order | null {
  const key = briefOf(level, seed), B: Brief = BRIEFS[key], r = stream(seed, level, 2, go), s = LEVELS[level].slack, [title, use] = B.for[Math.floor(stream(seed, level, 3)() * B.for.length)];
  const od = whole(r, ...(B.od ?? [110, 310]), 10), qty = whole(r, ...B.qty), [tCold, tHot] = B.temps ?? pick(r, TEMPS[level]), burstFactor = pick(r, B.factors), ways = B.ways.flatMap((v) => Array<Way>(v[2]).fill(v)), [caseMat, routes] = pick(r, ways), route = pick(r, routes), propellant = pick(r, [...B.propellants]);
  // the special demands: those of the brief, and one or two more. A motor for a cool skin is insulated for it
  const own = B.own ?? [], pool = (B.more ?? MORE).filter((k) => !own.includes(k)), more: Extra['key'][] = []; while (own.length + more.length < demandsIn(level, B)) more.push(...pool.splice(Math.floor(r() * pool.length), 1)); const special = [...own, ...more], two = B.ports === 'two', end = B.ports === 'end';
  const tCase = pick(r, two || end ? (od < 180 ? [165, 180] : [150, 165, 180]) : [120, 150, 180]), most = Math.min(tCase, metalOf(choose(SANDBOX, 'caseMat', caseMat)).maxT), charge = portFor(r, B.ports), throat = r(), thick = r();
  const idea: Idea = { caseMat, make: { route }, propellant, ...charge, p20: B.p20[0] + (B.p20[1] - B.p20[0]) * r(), coneDeg: whole(r, 13, 17), dome: pick(r, [0.5, 0.5, 0.55, 0.6]), joint: r() < 0.5 ? 'flange' : 'thread', insert: B.inserts ? pick(r, B.inserts) : more.includes('wear') && throat < 0.5 ? 'fine' : 'graphite', ...aftFor(r, special.includes('length')), ...(B.tube ? { nozzles: undefined, submerged: undefined, tubeL: whole(r, 100 * B.tube[0], 100 * B.tube[1], 5) / 100, tubeA: whole(r, 25, 35) / 10 } : {}), ...((charge.segments ?? 1) > 1 && thick < 0.5 ? { two: true } : {}) };
  const [least, highest] = B.load ?? [0.5, 1.6], task: Task = { od, impulse: 75e3 * (od / 200) ** 3 * (least + (highest - least) * r()), tCold, tHot, burstFactor: burstFactor * (1.02 + 0.04 * r()), tCase: more.includes('skin') ? Math.min(0.93 * most, tHot + 20 + 25 * r()) : (0.88 + 0.08 * r()) * most, exit: 0.46 + 0.2 * r(), liner: 0.0075 * od, holds: SPARE }; // a rival does not trust a very thin sheet of rubber
  // only one drawing in five of a charge with two shapes has two levels that are far enough apart. A look at each before it is sized takes a tenth of the time
  if (two) { const looks = () => { const d = sizeMotor(idea, task, 0), q = d && twoLevels(fire(d, { tempC: 20, holds: true }, quick(d))); return !!q && q.boost > BOOST[level] + 0.2 && q.sustain < 0.96 * SUSTAIN; }; let go = 0; while (!looks()) { if (++go > 14) return null; Object.assign(idea, { two: undefined }, portFor(r, B.ports)); } }
  let d = sizeMotor(idea, task); if (!d) return null; if (d.wall < thinnest(d, route)) d = put(d, 'wall', up(thinnest(d, route), 0.05)); const bb = burnBackOf(d, FINE), limits: Order = { ...PLAIN, od, tCold, tHot, tCase, extra: special.map((k) => ({ key: k, limit: k === 'burnMin' || k === 'boost' || k === 'tail' ? 0 : 1e9 })) }, seen = review(d, bb, limits), is = (k: string) => seen.checks.find((c) => c.key === k)!.is, range = propOf(d).range;
  if (!seen.pass || is('port') < 2.1 || is('nozzle') < 0.42 || (!two && is('area') > 2) || is('burst') < 1.01 * burstFactor || is('burst') > 1.2 * burstFactor || seen.hot.peak > Math.min(16, range[1]) || seen.nominal.peak < range[0] || d.grainLength > (end ? 2.6 : 9) * od || d.grainLength < (end ? 0.8 : 1.5) * od) return null;
  if (two && (is('boost') < 1.03 * BOOST[level] || is('sustain') > 0.985 * SUSTAIN)) return null;
  // the lines, round what this motor does
  const impulse = twoDown((is('impulse') * 1e3) / (1 + s / 2)), side: Record<Extra['key'], () => number> = { ash: () => 0.06, length: () => up(is('length') * (1 + (two ? s / 3 : s)), 10), burnMin: () => down(is('burnMin') * (1 - s), 0.1), burnMax: () => up(is('burnMax') * (1 + s), 0.1), wear: () => Math.max(1, up(is('wear') * (1 + s), 0.5)) /* a layer of particles can leave a throat no wider than it was, and nobody asks for less than 1% */, skin: () => up(is('skin') * (1 + s), 1), thrust: () => up(is('thrust') * (1 + s), is('thrust') < 5 ? 0.1 : is('thrust') < 20 ? 0.5 : 1), boost: () => BOOST[level], sustain: () => SUSTAIN, tail: () => down(is('tail') * (1 - s), 5) };
  const o: Order = { ...limits, code: codeFor(level, seed), seed, level, customer: B.customer, brief: key, title, text: [CUSTOMERS[B.customer].voice, use, `We need ${qty} motors of ${od} mm. They have to work from ${degrees(tCold).replace(' °C', '')} to ${degrees(tHot)}.`], qty, impulse, areaRatio: two || end ? NO_AREA : up(is('area') * (1 + s), 0.05), burstFactor, extra: special.map((k) => ({ key: k, limit: side[k]() })), weights: B.weights };
  // what is inspected and tested, in any order: the first plan that loses a few motors in a hundred. It leaves the joint efficiency as it is, and a look at the charge is only worth it where a crack can burn through
  const basis = basisOf(d, bb, tCold, tHot, caseLimit(d, o)), burns = Math.max(...basis.bare) > basis.limit, few = two || end ? FEWEST : FEW, some = two || end ? 1200 : 500, bid = (e: MotorDesign, n?: number) => bidOf(e, o, bb, basis, n), fits = (b: Bid) => b.lost >= few && b.lost <= MANY;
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
 * order: designs that were kept for the old one still load (desk.ts), its medal stays in the career (career.ts), and its bid and its call count no more. Version 2: thrust, c*, throat wear and the heat of the case as they are since December 2026. Version 3: a batch is judged by the limit of the customer, also for a motor without a flaw. Version 4: the prices of December 2026, above all that of tungsten; flat ends of segments that burn at the rate of still gas; and no gas where the thicker insulation of two stands. Version 5: a wound case that nobody inspects counts for less. Version 6: the last moment before a charge burns out is fired too, so a pressure that rises to the end peaks up to 1.2% higher; and the bid of a rival whose charge has two shapes is worked out like a player's. Version 7: the throat wears as its wall heats (erosion.ts). It waits before it opens, and most throats of graphite then lose less than the steady 0.1 mm/s of before, so most peaks are 2 to 5% higher. The heat goes by the glow of the gas too: a smoky one in a wide chamber heats the insulation more, a clean one in a small chamber less (CLOUD in heat.ts). The nozzle end is solved by itself, the insulation of each motor holds a little better or worse than drawn, and a firing no longer ends up to a step late. */
export const GENERATOR = 7;
/** Makes an order one draw at a time. It yields the number of draws so far, and returns the order. `from`: the first draw to make, for a page that knows which one worked. */
export function* orderSteps(level: Level, seed: number, from = 1): Generator<number, Order> { for (let go = from; level; go++) { const o = draft(level, seed, go); if (o) return o; yield go; } return missionAt(seed)?.order ?? specialAt(seed)?.order ?? CONTRACT; }
/** The order of a level and a seed, always the same. Level 0 is the demonstration, or the mission with this seed. */
export function makeOrder(level: Level, seed: number): Order { const steps = orderSteps(level, seed); for (;;) { const s = steps.next(); if (s.done) return s.value; } }
export const dailyOrder = (date: string) => { const { level, seed } = dailyOf(date); return makeOrder(level, seed); };
export const offers = (seed: number) => offersOf(seed).map((q) => makeOrder(q.level, q.seed));

// ---- the first draft of the player ----

type Slip = 'wall' | 'heat' | 'short';
const SLIPS: Slip[][] = [['wall', 'heat'], ['heat', 'short'], ['wall', 'short'], ['wall', 'heat', 'short'], ['wall'], ['heat'], ['short'], []];
/**
 * What the player starts from: a motor of the right diameter that somebody sized in a hurry. A plain steel case, propellant A, a slotted charge and a closure that is screwed in. Then the usual slips
 * of a first draft: a wall that is sized for a mild day, thin insulation, a charge that is too short. The insulation is only a little too thin: a case past its limit is a lost motor, and a first plan that loses all of them teaches nothing. It misses two or three lines of the order by a clear step, and every one can be put right.
 */
export function draftFor(o: Order): MotorDesign {
  const mission = missionOf(o.code) ?? specialOf(o.code); if (mission) return mission.draft; // written by hand, like its order
  const coolest = Math.min(o.tCase, o.extra.find((e) => e.key === 'skin')?.limit ?? 999), r = stream(o.seed, o.level, 9), slots = (n: number, coreD: number, slotD: number): Pick<Idea, 'port'> => ({ port: { kind: 'slots', slots: n, coreD, slotW: 10, slotD } });
  const task: Task = { od: o.od, impulse: 1.05 * o.impulse, tCold: o.tCold, tHot: o.tHot, burstFactor: 1.04 * o.burstFactor, tCase: 0.92 * coolest, exit: 0.6, liner: 0.0075 * o.od }, idea = { caseMat: 'd6ac', joint: 'thread' as const, make: { route: 'weld', look: 'rt' } as Partial<Make>, propellant: 'a', p20: 7 };
  const shapes = [slots(whole(r, 6, 8), 70, 115), slots(6, 75, 130), slots(7, 85, 125), slots(6, 100, 140), slots(8, 60, 100)];
  let best: { d: MotorDesign; off: number } | null = null; const order = o.level ? SLIPS.map((s, i) => ({ s, at: i < 4 ? r() : i })).sort((a, b) => a.at - b.at).map((v) => v.s) : SLIPS;
  for (const p of shapes) { const sized = sizeMotor({ ...idea, ...p }, task, 2); if (sized) for (const slips of order) { // the next shape only where no slip of this one gives a clear miss
    let d = sized;
    if (slips.includes('wall')) d = put(d, 'wall', 0.82 * d.wall); if (slips.includes('short')) d = put(d, 'grainLength', 0.86 * d.grainLength);
    if (slips.includes('heat')) for (let n = 0; n < 3; n++) { const [tube, ends] = linersFor(d, fire(d, { tempC: o.tHot, holds: true }, quick(d)), 1.045 * coolest); d = put(put(d, 'insulation', Math.max(0.75 * d.insulation, tube)), 'endInsulation', Math.max(0.75 * d.endInsulation!, ends)); } // last, because the wall and the length change the heat too. In small steps: thinner rubber makes a thicker charge, and that burns longer
    const lines = review(d, burnBackOf(d, FINE), o).checks, miss = lines.filter((c) => !c.pass), clear = miss.every((c) => c.need === 0 || (Math.abs(c.is / c.need - 1) > 0.03 && !(c.key === 'heat' && c.is > (c.need < 150 ? 1.25 : 1.1) * c.need))), // not by a hair, and not so hot that most of the batch is lost
      off = (miss.length < 2 ? 2 - miss.length : Math.max(0, miss.length - 3)) + (clear ? 0 : 0.5); if (!best || off < best.off) best = { d, off }; if (!off) return d;
  } }
  return best?.d ?? put({ ...OPENING }, 'caseOd', o.od);
}
/** The draft for the demonstration, which every new player sees first. It is written down here, because to work it out holds the first visit up by a third of a second, and by more than one on a phone. A test works it out and compares. The ends of the case keep the 6.5 mm that they had until version 6, where draftFor says 6.3 now: with that a wall of 1.0 mm, which is what most players try first, would leave the case 2 °C too hot there. */
const FIRST: MotorDesign = { caseOd: 200, wall: 0.8, uts: 1520, jointEff: 0.9, caseRho: 7850, insulation: 1.2, grainLength: 925, port: { kind: 'slots', slots: 8, coreD: 70, slotW: 10, slotD: 115 }, throatD: 47.8, exitD: 150, coneDeg: 15, dome: 0.5, joint: 'thread', bolts: { n: 24, size: 8, cls: '10.9' }, propellant: 'a', insert: 'graphite', caseMat: 'd6ac', make: { route: 'weld', look: 'rt', proof: 0, charge: 'none' }, segments: 1, ends: 0, endInsulation: 6.5 };
const drafts = new WeakMap<Order, MotorDesign>([[CONTRACT, FIRST]]);
/** The first draft of an order (draftFor), worked out once. */
export function startFor(o: Order): MotorDesign { let d = drafts.get(o); if (!d) drafts.set(o, (d = draftFor(o))); return d; }
/** Remember a draft that was worked out elsewhere: beside the page, or on an earlier visit. */
export const keepDraft = (o: Order, d: MotorDesign) => { drafts.set(o, d); };
