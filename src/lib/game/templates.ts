// Twelve motors to start from. Each is a short recipe on the table of choices and not a stored design, so it follows the rules of the game when they change.
import { CONTRACT, caseLimit, burnBackOf, rangeOf, FIELDS, LATER, SANDBOX, setField, sizeThroat, type Order } from './contract.ts';
import { bondOf } from './heat.ts';
import { setMake, type Make } from './make.ts';
import { fire, metalOf, type MotorDesign } from './motor.ts';
import { choiceOf, writeSize } from './options.ts';
import { sizeWall } from './swap.ts';

/** `set`: choice → option. `size`: key → value, in this order. `peak`: MPa at 20 °C. `hold`: what the case holds ÷ that peak. `ratio`: exit ÷ throat area. */
export interface Template { key: string; name: string; say: string; learn: string; set: Record<string, string>; size: Record<string, number>; peak: number; hold: number; ratio: number; make?: Partial<Make> }
export const TEMPLATES: Template[] = [
  { key: 'work', name: 'Workhorse', say: 'A six-point star in a steel case: a good answer to most orders.', learn: 'The motor to compare the others with.', set: {}, size: { insulation: 5.4 }, peak: 8.5, hold: 1.95, ratio: 8 },
  { key: 'long', name: 'Long burn', say: 'No port at all. It burns from the nozzle end to the front, for as long as it can.', learn: 'Low thrust needs a tiny throat, a throat that does not wear, and thick insulation.', set: { port: 'end', insert: 'tungsten', caseMat: 'inconel' }, size: { grainLength: 400, insulation: 13, endInsulation: 20 }, peak: 7, hold: 1.95, ratio: 7 },
  { key: 'sprint', name: 'Sprinter', say: 'Many wide points and fast propellant: everything it has, in about a second.', learn: 'A thin web buys thrust and pays with propellant.', set: { tips: 'wide', propellant: 'e' }, size: { points: 10, tipD: 160, valleyD: 110, open: 0.35, grainLength: 600, insulation: 2.4 }, peak: 9, hold: 1.95, ratio: 6 },
  { key: 'boost', name: 'Boost and sustain', say: 'Slots near the nozzle for the kick, then a round bore for the long push.', learn: 'Two shapes in one charge make two levels of thrust.', set: { port: 'circular', rear: 'slots', zones: 'two', propellant: 'd' }, size: { d: 70, grainLength: 900, 'rear.share': 0.3, 'rear.slotD': 164, 'rear.slots': 10, 'rear.coreD': 70, 'rear.slotW': 12, insulation: 3, hotInsulation: 10, endInsulation: 13 }, peak: 9, hold: 1.95, ratio: 8 },
  { key: 'level', name: 'Level push', say: 'A star with wide, round points: the thrust hardly changes until the end.', learn: 'The shape of the port sets the shape of the trace.', set: { tips: 'wide', insert: 'fine' }, size: { points: 6, tipD: 120, valleyD: 60, insulation: 4 }, peak: 8, hold: 1.95, ratio: 8 },
  { key: 'stack', name: 'Stack of four', say: 'Four short pieces with a plain round bore, burning on their ends too.', learn: 'End faces that shrink balance a bore that grows.', set: { port: 'circular' }, size: { segments: 4, ends: 2, d: 76, grainLength: 1200, insulation: 8.5 }, peak: 7, hold: 1.95, ratio: 8 },
  { key: 'light', name: 'Featherweight', say: 'Wound carbon, a contoured cone and no flange: the most push for each kilogram.', learn: 'Each kilogram saved here costs money and days.', set: { caseMat: 'carbon', joint: 'thread', contour: 'bell', insert: 'cc', propellant: 'b' }, size: { grainLength: 1100, tipD: 116, valleyD: 64, insulation: 9.2 }, peak: 8.5, hold: 1.95, ratio: 9 },
  { key: 'shop', name: 'Shop-floor special', say: 'A small aluminium tube turned from bar: nothing welded, nothing exotic.', learn: 'What is cheap to make when only a few are ordered.', set: { port: 'circular', caseMat: 'aluminium', joint: 'thread', coneMat: 'gphen', insul: 'nbr' }, size: { caseOd: 100, d: 38, grainLength: 500, insulation: 4, endInsulation: 10.7 }, peak: 6, hold: 2.1, ratio: 5.5, make: { route: 'bar', look: 'none' } },
  { key: 'four', name: 'Four nozzles', say: 'Short and wide, with four small nozzles, for a space that is not deep.', learn: 'Four nozzles make the cones half as long, and wear faster.', set: { port: 'slots', nozzles: '4', propellant: 'd', insert: 'cc' }, size: { caseOd: 320, grainLength: 520, dome: 0.75, slots: 6, slotD: 200, coreD: 90, slotW: 12, insulation: 6 }, peak: 7, hold: 1.95, ratio: 8 },
  { key: 'pencil', name: 'Pencil', say: 'Long and thin, with gas that races through a narrow port.', learn: 'Watch the pressure at the start: that is erosive burning.', set: {}, size: { caseOd: 110, grainLength: 950, points: 6, tipD: 70, valleyD: 36, insulation: 4.6 }, peak: 9, hold: 2, ratio: 7 },
  { key: 'bench', name: 'Bench size', say: 'Forty millimetres across and lighter than half a kilogram: it is fired on a table.', learn: 'Heat goes in with the root of time, so a small motor needs thick insulation for its size.', set: { caseMat: 's4130', joint: 'thread', port: 'circular' }, size: { caseOd: 40, d: 12, grainLength: 160, segments: 2, ends: 2, insulation: 2.2 }, peak: 7, hold: 2.2, ratio: 6 },
  { key: 'giant', name: 'Giant', say: 'A metre across and ten long: ten tonnes that push for 25 seconds.', learn: 'Make a motor twice as large: four times the thrust, twice the time, and eight times the mass.', set: { port: 'slots', joint: 'pins', insert: 'cc' }, size: { caseOd: 1000, grainLength: 8000, slots: 8, coreD: 420, slotD: 640, slotW: 60, insulation: 16 }, peak: 7, hold: 1.95, ratio: 7.9 },
];
const made = new Map<string, MotorDesign>(), top = (d: MotorDesign, key: string) => rangeOf([...FIELDS, ...LATER].find((f) => f.key === key)!, d)[1];
/** Builds a motor to start from: its choices, its sizes, the throat for its pressure, the wall for its strength, and as much insulation as keeps the case cool. The recipe says what that comes to, so mostly one round is enough. */
export function buildTemplate(t: Template, o: Order = CONTRACT): MotorDesign {
  const old = made.get(t.key); if (old) return old; let d = SANDBOX; if (t.size.caseOd) d = writeSize(d, 'caseOd', t.size.caseOd); for (const [k, v] of Object.entries(t.set)) d = choiceOf(k).set(d, v); if (t.make) d = setMake(d, t.make);
  const sizes = Object.entries(t.size).filter(([k]) => k !== 'caseOd'); for (const [k, v] of sizes) d = setField(d, k, v, true);
  const most = 0.94 * caseLimit(d, o); for (let i = 0; i < 12; i++) {
    d = setField(sizeThroat(d, t.peak), 'exitD', d.throatD * Math.sqrt(t.ratio), true); d = setField(d, 'exitD', d.throatD * Math.sqrt(t.ratio), true); d = sizeWall(d, t.hold * t.peak);
    const b = bondOf(d, fire(d, { tempC: o.tHot, holds: true }, burnBackOf(d)), metalOf(d).heat), was = d; // each place gets more where it is too hot
    for (const [key, at] of [['insulation', b.tube.peak], ['hotInsulation', b.early?.peak ?? 0], ['endInsulation', b.ends.peak]] as const) if (at > most) d = setField(d, key, Math.min(top(d, key), (key === 'endInsulation' ? (d.endInsulation ?? 2 * d.insulation) : (d[key] ?? 0)) * Math.min(1.3, Math.sqrt(at / most) + 0.01)), true);
    if (JSON.stringify(d) === JSON.stringify(was)) break; for (const [k, v] of sizes) if (!/nsulation$/.test(k)) d = setField(d, k, v, true);
  }
  d = { ...d, name: t.name.slice(0, 18) }; made.set(t.key, d); return d;
}
