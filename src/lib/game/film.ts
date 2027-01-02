// The film that "Play the plan" shows: the player's own motor comes into being, step by step. Which scenes this plan has, in the order in which a motor comes into being, how long each is seen, what its line
// says, where its camera goes, and when something in it wants a sound. No DOM and no three.js: the pictures are in src/game/hall/film/, and the machines in src/game/hall/.
//
//   filmOf(p, d)            the scenes of a plan
//   filmAt(shots, t)        where the film is after so many seconds
//   rowOf(n, …)             where the finished motors of a batch stand
//
// It only reads the plan. The calendar runs from the first day to the last and never back: a scene ends on the day on which its step is done. What was made beside the case while the days went by, the closures
// and the nozzle, is told just before the motor comes together, and then the calendar stands still unless it was waited for.
// The charge is made in another building, and the film says so. It shows the result as a drawing, and nothing of how it is made.
import type { StationKey } from './hallplan.ts';
import { makeOf } from './make.ts';
import { nozzlesOf, type MotorDesign } from './motor.ts';
import { jointOf } from './nozzleset.ts';
import type { Plan, Slot } from './plan.ts';
import type { FilmCue } from './filmcues.ts';

/** What is shown on the stage in the middle of the hall, where no machine stands. */
export type ActKey = 'drawing' | 'stock' | 'roll' | 'print' | 'heat' | 'press' | 'lining' | 'charge' | 'closure' | 'nozzle' | 'parts' | 'joint' | 'ready';
/** `near`: all of the machine. `close`: where the tool meets the metal. `screen`: what stands on its panel. */
export type Look = 'near' | 'close' | 'screen';
/** `station` or `act`: the machine, or the scene on the stage, one of the two. `still`: how far the scene is, and from where it is seen, for somebody who asked for less movement. `views`: the way of the camera, `beats`: when something is to be heard, both by the share of the scene. */
export interface Shot {
  key: string; /** Of the plan. */ step: string; name: string; /** What happens, in one short sentence without trade words. */ say: string; /** How long it took: “13 days”, “13 days in all” with the last scene of a step that has two, “meanwhile” if it was made beside the rest. */ takes: string; /** Its screen shows an example, not this case. */ example?: boolean; /** For the bar. */ short: string; station: StationKey | null; act: ActKey | null; /** The filled case is looked at, and not an empty one. */ /** Said with a tick at the end. */ ok?: string; closed: boolean; away: boolean;
  still: readonly [number, Look]; views: readonly (readonly [number, Look])[]; beats: readonly (readonly [number, FilmCue])[]; from: number; to: number; /** Seconds from the start, and how long. */ at: number; secs: number;
}
/** s: the longest that a film may take, and the least for one scene. */
export const FILM = { most: 60, least: 2 } as const;

const days = (v: number) => { const n = Math.max(1, Math.round(v)); return `${n} ${n === 1 ? 'day' : 'days'}`; };
const LOOK_ON: Shot['views'] = [[0, 'near'], [0.16, 'near'], [0.46, 'close'], [0.88, 'close'], [1, 'near']], TO_SCREEN: Shot['views'] = [[0, 'near'], [0.14, 'near'], [0.38, 'close'], [0.62, 'close'], [0.82, 'screen'], [1, 'screen']], STAY: Shot['views'] = [[0, 'near']];
/** The opening through a charge in a few words. */
export function portSays(d: MotorDesign): string {
  const of = (p: MotorDesign['port']) => (p.kind === 'star' ? `a star with ${p.points} points` : p.kind === 'slots' ? `a hole with ${p.slots} slots` : p.kind === 'rod' ? 'a tube with a rod in it' : p.kind === 'sticks' ? `${p.sticks} loose sticks` : p.kind === 'drawn' ? `a shape that you drew, with ${p.arms} arms` : p.kind === 'end' ? 'none, it burns from its rear end' : 'a round hole'); return d.rear ? `${of(d.port)}, then ${of(d.rear.port)}` : of(d.port);
}

type Raw = Omit<Shot, 'from' | 'to' | 'at' | 'secs' | 'closed' | 'away' | 'station' | 'act' | 'views' | 'beats' | 'still' | 'takes'> & Partial<Pick<Shot, 'closed' | 'away' | 'station' | 'act' | 'views' | 'beats' | 'still'>> & { end: number; w: number; /** Days of the step, by the plan. */ long: number };
/** Every scene of the plan, in the order of the story. A printer and a press are closed boxes: they are shown first, and then what goes on inside. The lines are for somebody who has never seen a workshop:
    one short sentence each, no trade words, no sizes. How long a step takes stands beside the name. */
export function filmOf(p: Pick<Plan, 'slots' | 'days' | 'make' | 'qty'>, d: MotorDesign): Shot[] {
  const m = p.make, n = Math.max(1, Math.round(p.qty)), many = n > 1, out: Raw[] = [], of = (k: string) => p.slots.find((s) => s.key === k), add = (s: Slot | undefined, share: number, q: Omit<Raw, 'step' | 'end' | 'key' | 'long'> & { key?: string; long?: number }) => { if (s) out.push({ step: s.key, end: s.start + (s.end - s.start) * share, long: s.days, ...q, key: q.key ?? s.key }); };
  const stock = of('stock'), tool = of('tool'), case_ = of('case'), look = of('look'), route = m.route;
  add(of('draw'), 1, { name: 'Drawings and orders', short: 'Drawing', say: 'Your motor is drawn and checked, and the parts are ordered.', act: 'drawing', w: 3.8, beats: [[0.02, 'pen'], [0.92, 'tick']], still: [1, 'near'] });
  // what the case is made from. If its tools take longer than the metal, they are what is waited for
  const slow = stock && tool && tool.end > stock.end + 0.5, what = { weld: 'The flat metal plate', flow: 'The thick metal ring', bar: 'The solid metal bar', wound: 'The fibre', lpbf: 'Metal powder', waam: 'Welding wire' }[route];
  add(slow ? tool : stock, 1, { key: 'stock', name: 'The material arrives', short: { wound: 'Fibre', lpbf: 'Metal', waam: 'Wire', weld: 'Plate', flow: 'Rings', bar: 'Bar' }[route], say: slow ? `${what} is here, but its tools take longer.` : route === 'lpbf' || route === 'waam' ? `${what} comes quickly: the supplier has it in stock.` : `${what} is made to order, so it takes a while.`, act: 'stock', w: 3, beats: [[0, 'cart'], [0.6, 'set-down']], still: [1, 'near'] });
  // ---- the case, by its route ----
  if (route === 'weld') { add(case_, 0.4, { key: 'roll', name: 'Rolling the plate', short: 'Rolling', say: 'Three rollers bend the flat plate into a tube.', act: 'roll', w: 4, beats: [[0.04, 'rolls'], [0.95, 'touch']], still: [0.6, 'near'] }); add(case_, 1, { key: 'case', name: 'Welding the seam', short: 'Seam', say: 'A torch melts the two edges together and closes the tube.', station: 'weld', w: 4.4, views: LOOK_ON, beats: [[0, 'weld'], [0.98, 'weld-off']], still: [0.6, 'near'] }); }
  else if (route === 'flow') add(case_, 1, { name: 'Flow forming the case', short: 'Forming', say: 'Rollers squeeze a thick ring into a long, thin tube.', station: 'flow', w: 6.4, views: LOOK_ON, beats: [[0, 'forming'], [0.98, 'forming-off']], still: [0.55, 'near'] });
  else if (route === 'bar') add(case_, 1, { name: 'Cutting the case from a bar', short: 'Cutting', say: 'Most of a solid bar is cut away, until only a tube is left.', station: 'bar', w: 7, views: [[0, 'near'], [0.08, 'near'], [0.22, 'close'], [0.40, 'close'], [0.50, 'near'], [0.56, 'near'], [0.68, 'close'], [0.90, 'close'], [1, 'near']], beats: [[0, 'cutting'], [0.5, 'boring'], [0.97, 'cut-off']], still: [0.78, 'near'] });
  else if (route === 'wound') add(case_, 1, { name: 'Winding the case', short: 'Winding', say: 'Strong fibre is wound round and round to make the wall.', station: 'wound', w: 6.4, views: LOOK_ON, beats: [[0, 'winding'], [0.98, 'winding-off']], still: [0.55, 'near'] });
  else if (route === 'lpbf') { add(case_, 0.35, { key: 'printer', name: 'Printing the case', short: 'Printer', say: 'A laser melts metal powder, one thin layer after another.', station: 'lpbf', w: 3.4, views: LOOK_ON, beats: [[0, 'printing']], still: [0.6, 'close'] });
    add(case_, 1, { name: 'Inside the printer', short: 'Inside', say: 'Seen from inside: the case grows out of the powder.', act: 'print', w: 5, views: LOOK_ON, beats: [[0, 'printing'], [0.78, 'lift']], still: [0.6, 'near'] }); }
  else { add(case_, 0.6, { name: 'Building the case from wire', short: 'Building', say: 'A robot melts wire and builds a rough tube, ring on ring.', station: 'waam', w: 5.4, views: LOOK_ON, beats: [[0, 'arc'], [0.97, 'arc-off']], still: [0.6, 'near'] }); add(case_, 1, { key: 'turned', name: 'Cutting it smooth', short: 'Cutting', say: 'The rough outside is cut away to leave a thin, smooth wall.', station: 'bar', w: 4, views: LOOK_ON, beats: [[0, 'cutting'], [0.97, 'cut-off']], still: [0.55, 'near'] }); }
  { const h = of('heat'); if (m.hip) { add(h, 0.5, { key: 'vessel', name: 'Into the press', short: 'Press', say: 'The case goes into a strong tank, and the lid is locked.', station: 'hip', w: 3, beats: [[0.1, 'set-down']], still: [0.05, 'near'] }); add(h, 1, { name: 'Inside the press', short: 'Heat', say: 'Heat and pressure close the tiny holes left in the metal.', act: 'press', w: 3.8, beats: [[0.04, 'furnace'], [0.5, 'press']], still: [0.75, 'near'] }); } else add(h, 1, { name: 'Heat treatment', short: 'Heating', say: 'Time in a hot oven makes the metal strong.', act: 'heat', w: 3, beats: [[0.04, 'furnace']], still: [0.5, 'near'] }); }
  add(of('finish'), 1, { name: 'Trimming the ends', short: 'Ends', say: 'The case is cut off its base, and the ends are made smooth.', station: 'bar', w: 3, views: LOOK_ON, beats: [[0, 'cutting'], [0.95, 'cut-off']], still: [0.6, 'near'] });
  // ---- what is looked for ----
  const seen = { ok: 'Done', example: true }, two = m.look === 'both'; if (m.look === 'pt') add(look, 1, { name: 'Looking for cracks with dye', ...seen, short: 'Dye', say: 'A bright dye creeps into cracks and makes them easy to see.', station: 'pt', w: 4.4, views: LOOK_ON, beats: [[0, 'scan'], [0.9, 'tick']], still: [0.9, 'near'] });
  if (m.look === 'rt' || two) add(look, two ? 0.5 : 1, { key: two ? 'look-rt' : 'look', name: 'X-ray of the case', ...seen, short: 'X-ray', say: 'X-rays look through the wall for hidden flaws.', station: 'rt', w: two ? 3.4 : 4.4, views: TO_SCREEN, beats: [[0, 'scan'], [0.95, 'tick']], still: [0.7, 'near'] });
  if (m.look === 'ut' || two) add(look, 1, { name: 'Ultrasound of the case', ...seen, example: false, short: 'Sound', say: 'Sound goes through the wall, and hidden flaws send it back.', station: 'ut', w: two ? 3.4 : 4.4, views: TO_SCREEN, beats: [[0, 'scan'], [0.95, 'tick']], still: [0.7, 'near'] });
  if (m.look === 'ct') add(look, 1, { name: 'CT scan of the case', ...seen, short: 'CT scan', say: 'X-rays from all sides show the wall slice by slice.', station: 'ct', w: 4.4, views: TO_SCREEN, beats: [[0, 'scan'], [0.95, 'tick']], still: [0.7, 'near'] });
  add(of('proof'), 1, { name: 'Proof test', ok: 'Done', short: 'Proof test', say: 'Water presses harder than a firing will, as a test.', station: 'proof', w: 5, views: [[0, 'near'], [0.12, 'near'], [0.34, 'screen'], [1, 'screen']], beats: [[0.04, 'fill'], [0.26, 'gauge-up'], [0.82, 'gauge-down'], [0.96, 'tick']], still: [0.65, 'screen'] });
  // ---- lining and charge ----
  add(of('line'), 1, { name: 'Lining the case', short: 'Lining', say: 'A soft lining goes in and keeps the hot gas off the case.', act: 'lining', w: 4.4, beats: [[0.12, 'slide'], [0.7, 'touch']], still: [0.45, 'near'] });
  { const c0 = of('cast'), l0 = of('load'), q = l0 ?? c0; add(q, 1, { name: 'The charge, the part that burns', short: 'Charge', say: 'This is done in another building.', long: q ? q.end - (c0 ?? q).start : 0, act: 'charge', away: true, w: 5, beats: [[0.12, 'pen'], [0.92, 'tick']], still: [1, 'near'] }); }
  { const q = of('chargeLook'), both = m.charge === 'both'; if (m.charge === 'bore' || both) add(q, both ? 0.5 : 1, { key: both ? 'bore' : 'chargeLook', name: 'A look inside the motor', ...seen, short: 'Look', say: 'A small camera goes in through the middle to find cracks.', station: 'bench', closed: true, w: both ? 3 : 3.8, views: [[0, 'near'], [0.3, 'near'], [0.6, 'screen'], [1, 'screen']], beats: [[0.05, 'scan'], [0.95, 'tick']], still: [0.7, 'near'] });
    if (m.charge === 'xray' || both) add(q, 1, { name: 'X-ray of the filled case', ...seen, short: 'X-ray', say: 'X-rays look for bubbles and cracks deep inside.', station: 'rt', closed: true, w: both ? 3 : 3.8, views: TO_SCREEN, beats: [[0, 'scan'], [0.95, 'tick']], still: [0.7, 'near'] }); }
  // ---- closures and nozzle: the closure carries the nozzle, so it is told first ----
  add(of('closure'), 1, { name: d.front?.kind === 'flat' ? 'The end cap' : 'The end caps', short: d.front?.kind === 'flat' ? 'Cap' : 'Caps', say: d.front?.kind === 'flat' ? 'The cap for the back is cut from solid metal.' : d.front ? 'The cap for the back and the front lid are cut from metal.' : 'The caps for both ends are cut from solid metal.', act: 'closure', w: 3.8, beats: [[0.04, 'cutting'], [0.56, 'cut-off'], [0.8, 'touch']], still: [0.5, 'near'] });
  add(of('nozzle'), 1, { name: nozzlesOf(d) > 1 ? 'The nozzles' : 'The nozzle', short: 'Nozzle', say: `The hot gas leaves through ${nozzlesOf(d) > 1 ? 'them, so they' : 'it, so it'} must stand great heat.`, act: 'nozzle', w: 5, beats: [[0.18, 'slide'], [0.45, 'touch'], [0.52, 'slide'], [0.78, 'touch']], still: [0.12, 'near'] });
  // ---- it comes together ----
  { const q = of('fit'), j = jointOf(d).kind; add(q, 0.6, { key: 'parts', name: 'The motor comes together', short: 'Assembly', say: d.front && d.front.kind !== 'flat' ? 'All the parts slide together, and the lid closes the front.' : 'All the parts slide together, and this is your motor.', act: 'parts', w: 7, beats: [[0.12, 'slide'], [0.5, 'touch'], [0.7, 'touch'], [0.9, 'touch']], still: [0.02, 'near'] });
    add(q, 1, { name: j === 'flange' ? 'The bolts go in' : j === 'thread' ? 'The end cap screws on' : 'The pins go in', short: j === 'flange' ? 'Bolts' : j === 'thread' ? 'Screwing' : 'Pins', say: j === 'flange' ? 'Bolts all round hold the end cap against the pressure.' : j === 'thread' ? 'It turns until it is tight, like the lid of a jar.' : 'Pins from the side hold the end cap against the pressure.', act: 'joint', w: 4.4, beats: [[0.06, j === 'flange' ? 'bolts' : j === 'thread' ? 'turn' : 'pins'], [0.92, 'touch']], still: [0.4, 'near'] }); }
  add(of('papers'), 1, { name: many ? 'The motors are ready' : 'The motor is ready', short: 'Ready', say: many ? `Each gets a name plate, and all ${n} motors can go.` : 'It gets its name plate, and can go.', act: 'ready', w: 6.4, beats: [[0.04, 'set-down'], [0.2, 'plate'], [0.42, 'cart'], [0.95, 'done']], still: [1, 'near'] });

  const k = Math.min(1, FILM.most / out.reduce((s, q) => s + q.w, 0)); let day = 0, at = 0;
  return out.map(({ end, w, long, ...q }, i) => { const from = day, to = i === out.length - 1 ? p.days : Math.max(day, Math.min(end, p.days)), secs = Math.max(FILM.least, w * k), shared = out.some((o, j) => j !== i && o.step === q.step), later = out.some((o, j) => j > i && o.step === q.step), takes = later ? '' : to - from < 0.4 && i ? 'meanwhile' : `${days(long)}${shared ? ' in all' : ''}`, s: Shot = { takes, closed: false, away: false, station: null, act: null, views: STAY, beats: [], still: [0.7, 'near'], ...q, from, to, at, secs }; day = to; at += secs; return s; });
}
export const filmLasts = (shots: readonly Shot[]) => { const s = shots[shots.length - 1]; return s ? s.at + s.secs : 0; };
/** Where the film is after so many seconds. */
export function filmAt(shots: readonly Shot[], t: number): { i: number; part: number; day: number } { let i = 0; while (i + 1 < shots.length && shots[i + 1].at <= t + 1e-9) i++; const s = shots[i], part = Math.min(1, Math.max(0, (t - s.at) / s.secs)); return { i, part, day: s.from + (s.to - s.from) * part }; }
/** What a station of the list shows once when it is opened: the scene with the player's own part, where the machine alone does not tell it. */
export function onceAt(key: StationKey, closed: boolean, d: MotorDesign, qty = 1): Pick<Shot, 'act' | 'station' | 'secs' | 'views' | 'beats' | 'say' | 'key'> | null {
  const m = makeOf(d), at = (act: ActKey | null, station: StationKey | null, secs: number, say: string, views: Shot['views'] = STAY) => ({ key, act, station, secs, say, views, beats: [] }); if (closed) return null;
  return key === 'store' ? at('stock', null, 3.6, 'What the case is made from arrives.') : key === 'bench' ? at('nozzle', null, 6, 'The parts of the nozzle come together.') : key === 'gate' ? at('ready', null, 7, qty > 1 ? 'The motors go to the gate.' : 'The motor goes to the gate.') : key === 'bar' ? at(null, 'bar', m.route === 'lpbf' ? 5 : 9, m.route === 'waam' ? 'The rough outside comes off.' : m.route === 'lpbf' ? 'The ends of the printed case are trimmed.' : 'First the outside is cut, then the hole.') : null;
}

// ---- the camera and the clock of a scene ----
/** 0 before a, 1 after b, and smooth between them. */
export const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Between which two looks the camera is, and how far from the first to the second. */
export function lookAt(views: Shot['views'], part: number): { a: Look; b: Look; k: number } { let i = 0; while (i + 1 < views.length && views[i + 1][0] <= part) i++; const p = views[i], q = views[Math.min(i + 1, views.length - 1)]; return { a: p[1], b: q[1], k: q === p ? 0 : ease(p[0], q[0], part) }; }
type P3 = readonly number[]; type Seat = readonly [pos: P3, target: P3, shift?: P3, lens?: number];
/** A place on the way from one seat of the camera to another: on an arc round what it looks at, so that it does not run through it. */
export function between(p: Seat, q: Seat, k: number): [number[], number[], number[]] {
  if (k <= 0 || k >= 1) { const s = k <= 0 ? p : q; return [[...s[0]], [...s[1]], [...(s[2] ?? [0, 0])]]; } const ball = (s: Seat) => { const x = s[0][0] - s[1][0], y = s[0][1] - s[1][1], z = s[0][2] - s[1][2], r = Math.hypot(x, y, z) || 1e-6; return [r, Math.acos(Math.max(-1, Math.min(1, y / r))), Math.atan2(x, z)]; }, a = ball(p), b = ball(q); while (b[2] - a[2] > Math.PI) b[2] -= 2 * Math.PI; while (b[2] - a[2] < -Math.PI) b[2] += 2 * Math.PI;
  const r = Math.exp(mix(Math.log(a[0]), Math.log(b[0]), k)), up = mix(a[1], b[1], k), th = mix(a[2], b[2], k), t = [0, 1, 2].map((i) => mix(p[1][i], q[1][i], k)); return [[t[0] + r * Math.sin(up) * Math.sin(th), t[1] + r * Math.cos(up), t[2] + r * Math.sin(up) * Math.cos(th)], t, [0, 1].map((i) => mix(p[2]?.[i] ?? 0, q[2]?.[i] ?? 0, k))];
}

// ---- the batch at the end ----
/** Where the finished motors stand, m from the middle of the first one: behind it, away from the camera, and then in further columns to both sides. `deep` and `wide`: the room for their middles, `most`: how many are drawn. What is not drawn is told as a number. */
export function rowOf(n: number, long: number, R: number, room: { deep: number; wide: number }, most: number): { at: [x: number, z: number][]; shown: number; rows: number } {
  const dz = 2 * R + Math.max(0.16, 0.5 * R), dx = long + Math.max(0.35, 0.8 * R), rows = Math.max(1, 1 + Math.floor(room.deep / dz + 1e-9)), side = Math.max(0, Math.floor(room.wide / 2 / dx + 1e-9)), shown = Math.max(1, Math.min(Math.round(n), most, rows * (2 * side + 1))), least = Math.max(1, Math.min(rows, Math.ceil(Math.sqrt((shown * dx) / dz) * 0.75), shown)), even = [least, least + 1, least - 1].find((t) => t >= 1 && t <= Math.min(rows, shown) && (t - (shown % t)) % t <= 1), tall = even ?? least; // about as deep as it is wide, and no line much shorter than the others
  const at: [number, number][] = []; for (let c = 0; at.length < shown; c++) { const x = c ? (c % 2 ? 1 : -1) * Math.ceil(c / 2) * dx : 0; for (let r = 0; r < (2 * side + 1 > Math.ceil(shown / tall) - 1 ? tall : rows) && at.length < shown; r++) at.push([x || 0, -r * dz || 0]); } return { at, shown, rows: tall };
}
