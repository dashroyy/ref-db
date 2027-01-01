// Failure investigations: a motor of a customer was lost, and the player finds out why. Six files, from easy to hard, beside the lessons. Pure.
//
//   FAILURES            the six files: the letter of the customer, the motor as it was fired, and what had been changed since the last good batch
//   fileOf(failure)     the lost motor itself, made and fired by the model: its evidence (cause.ts), the notes of the shop, and its burn-back
//   again(failure, c)   the same motor of the same batch, made once more with one of the changes taken back. That clears a change, or proves it
//   papersOf(failure)   what the shop has on paper about the motor
//   readDone, addDone   the files that this browser has closed
//
// Nothing in a file is made up but the people: a good motor got four changes, and one of them was wrong. The luck of the batch is its seed, as in every order, so the same flaw waits in the same motor
// when one change is taken back. A test proves for each file that the evidence names the cause, that the wrong change taken back saves the motor, and that none of the other three does.
// The bench then works like a lesson: the motor of the customer, and goals that are measured on it. Customers and people are invented, and nobody was hurt.
import type { BurnBack } from '../grain.ts';
import { askable, type Blame, type Evidence } from './cause.ts';
import { CONTRACT, SANDBOX, burnBackOf, caseLimit, degrees, deliver, fireOne, maxExpected, setMetal, tidy, type Order, type Shot } from './contract.ts';
import { hotWall } from './hotwall.ts';
import { LESSONS, type Goal, type Lesson, type Seen } from './lessons.ts';
import { CHARGE_LOOKS, LOOKS, ROUTES, explain, makeOf, setMake, type Make } from './make.ts';
import { oneIn, planOf, shareLost, termsOf } from './making.ts';
import { massOf } from './mass.ts';
import type { MotorDesign } from './motor.ts';
import { choiceOf, nameOf } from './options.ts';
import { overall } from './outline.ts';
import { chargeWords } from './sheet.ts';

type Part = Omit<Partial<MotorDesign>, 'make'> & { make?: Partial<Make> };
/** One thing that was changed since the last good batch. `was` and `now`: the values in the design. `say`: how the papers put a value. `why`: the reason that the customer gives for it. `after`: what the file says once it has been taken back and the motor fired again. */
export interface Change { key: string; name: string; was: Part; now: Part; say(d: MotorDesign): string; why: string; after: string }
/** `blame`: the cause, one of the four of cause.ts. `wrong`: the change behind it. `no`: the motor of the batch, from 0. */
export interface Failure extends Lesson { client: string; from: string; letter: string[]; order: Order; no: number; blame: Blame; wrong: string; changes: Change[] }

const put = (d: MotorDesign, p: Part): MotorDesign => { const { make, ...rest } = p, e = { ...d, ...rest }; return make ? setMake(e, make) : e; };
/** What the customer asked for, as goals that are measured on the design. All six motors have to work from −40 to +60 °C, like the demonstration, so every page of the game shows the same numbers as the goals. */
interface Asked { od: number; long: number; impulse: number; mass: number; oneIn: number }
const planFor = (s: Seen, o: Order) => planOf(s.d, s.bb, termsOf(null, o));
const goalsOf = (a: Asked, o: Order): Goal[] => [
  { label: `Strength against bursting ≥ ${o.burstFactor}`, now: (s) => (s.f.burstPressure / maxExpected(s.d, s.hot).p).toFixed(2), ok: (s) => s.f.burstPressure / maxExpected(s.d, s.hot).p >= o.burstFactor },
  { label: 'Case within its limit, at +60 °C', now: (s) => `${s.bond.peak.toFixed(0)} of ${caseLimit(s.d, o)} °C`, ok: (s) => s.bond.peak <= caseLimit(s.d, o) },
  { label: `Motors lost ≤ 1 in ${a.oneIn}`, now: (s) => { const p = planFor(s, o); return oneIn(shareLost(p), p.risk.n); }, ok: (s) => shareLost(planFor(s, o)) <= 1 / a.oneIn },
  { label: `Total push ≥ ${a.impulse} kN·s`, now: (s) => (s.f.impulse / 1e3).toFixed(1), ok: (s) => s.f.impulse >= a.impulse * 1e3 },
  { label: `Fits ${a.od} × ${a.long.toLocaleString('en-GB')} mm`, now: (s) => `${s.d.caseOd} × ${Math.round(overall(s.d).length)}`, ok: (s) => s.d.caseOd <= a.od && Math.round(overall(s.d).length) <= a.long },
  { label: `Mass, loaded ≤ ${a.mass} kg`, now: (s) => massOf(s.d, s.f.propMass).total.toFixed(1), ok: (s) => +massOf(s.d, s.f.propMass).total.toFixed(1) <= a.mass },
];

/** What a file is written from. `good`: the motor of the last good batch. `answer`: what mends it, if that is not simply the wrong change taken back. */
interface Told extends Omit<Failure, 'start' | 'goals' | 'order' | 'answer'> { seed: number; good: MotorDesign; asked: Asked; answer?: Part }
function failure({ good, asked, seed, answer, ...rest }: Told): Failure {
  const start = tidy(rest.changes.reduce((d, c) => put(d, c.now), good)), order: Order = { ...CONTRACT, code: `f-${rest.key}`, seed, title: rest.title, text: rest.letter, od: asked.od, qty: 120, impulse: asked.impulse * 1e3 };
  return { ...rest, start, order, goals: goalsOf(asked, order), answer: tidy(put(start, answer ?? rest.changes.find((c) => c.key === rest.wrong)!.was)) };
}
const only = (d: Part, ...keys: (keyof MotorDesign)[]): Part => Object.fromEntries(keys.map((k) => [k, d[k]])) as Part, metal = (caseMat: string, wall: number, make: Partial<Make>): Part => ({ ...only(setMetal(SANDBOX, caseMat), 'caseMat', 'uts', 'caseRho'), wall, make });
const made = (caseMat: string, wall: number, make: Partial<Make>, rest: Partial<MotorDesign>): MotorDesign => put({ ...SANDBOX, segments: 1, ends: 0, coneDeg: 15, insert: 'graphite', joint: 'thread', closureMat: 'al', ...rest }, metal(caseMat, wall, { proof: 0, ...make }));
const closure = (d: MotorDesign) => `${nameOf(choiceOf('closureMat'), d)}`, throat = (d: MotorDesign) => nameOf(choiceOf('insert'), d).toLowerCase(), wall = (d: MotorDesign) => `${d.wall} mm`, looked = (d: MotorDesign) => LOOKS[makeOf(d).look].name;

export const FAILURES: Failure[] = [
  failure({
    key: 'rings', title: 'Two brown rings', part: 'insulation', page: 'motor/insulation', client: 'Fennimore Sleds', from: 'Ambrose Tole, workshop', seed: 3, no: 0, blame: 'insulation', wrong: 'ends',
    letter: ['Our sled motor pushed as it always does, and it came back with a brown ring round each end, where the paint used to be grey.', 'Nobody was near it. The tortoise that lives behind the stand has moved to the other side.', 'It is the first of a new batch of a hundred and twenty, and we would like to fire the other hundred and nineteen.'],
    good: made('cdv', 1.15, { route: 'weld', look: 'both', charge: 'xray' }, { caseOd: 180, insulation: 10, endInsulation: 8.6, grainLength: 835, port: { kind: 'circular', d: 67 }, segments: 3, ends: 2, throatD: 27, exitD: 88.8, propellant: 'd', closureMat: 'ti' }),
    changes: [
      { key: 'ends', name: 'Insulation at the ends', was: { endInsulation: 8.6 }, now: { endInsulation: 4.1 }, say: (d) => `${d.endInsulation} mm`, why: 'To save weight. The ends are only covers, after all.', after: 'The flame stands at both ends of the case from the first moment to the last. Behind the charge the propellant itself keeps it away for most of the burn.' },
      { key: 'wall', name: 'Wall of the case', was: { wall: 1.15 }, now: { wall: 1.05 }, say: wall, why: 'There was more strength than anybody had asked for.', after: '' },
      { key: 'closure', name: 'Material of the closure', was: { closureMat: 'ti' }, now: { closureMat: 'al' }, say: closure, why: 'It costs less.', after: '' },
      { key: 'throat', name: 'Throat', was: { insert: 'graphite' }, now: { insert: 'fine' }, say: throat, why: 'It keeps its size better.', after: '' },
    ],
    asked: { od: 180, long: 1150, impulse: 49.5, mass: 38, oneIn: 200 }, task: 'This is their motor as it was fired. Mend it, so that the case stays within 180 °C on the hottest day and the motor does all that it did before.', hint: 'The case is hottest at its ends. Pick the insulation, and look at the size for the ends alone: it was 8.6 mm before.',
    why: 'The end of a case sees the flame for the whole burn, so its insulation is worked out by itself. All that was saved here is 0.13 kg.',
  }),
  failure({
    key: 'bolts', title: 'The nozzle left first', part: 'bolts', page: 'motor/closures', client: 'Oxcombe Winches', from: 'Hester Quill, test stand', seed: 3, no: 0, blame: 'strength', wrong: 'bolts',
    letter: ['The motor ran for four seconds, said one loud word, and put its nozzle into the sand bank.', 'Everybody was in the bunker. The kettle from the shed has not been found.', 'The tube looks as good as new. It would make a fine umbrella stand, but we would rather know what happened.'],
    good: made('d6ac', 1.2, { route: 'weld', look: 'both', charge: 'xray' }, { caseOd: 240, insulation: 5.4, endInsulation: 8.9, grainLength: 1100, port: { kind: 'star', points: 6, tipD: 150, valleyD: 77 }, throatD: 56.4, exitD: 170, propellant: 'a', joint: 'flange', bolts: { n: 15, size: 8, cls: '10.9' } }),
    changes: [
      { key: 'wall', name: 'Wall of the case', was: { wall: 1.2 }, now: { wall: 1.1 }, say: wall, why: 'The case is the heaviest part that we pay for by the kilogram.', after: '' },
      { key: 'exit', name: 'Exit of the nozzle', was: { exitD: 170 }, now: { exitD: 176.4 }, say: (d) => `${d.exitD} mm`, why: 'A little more push at no cost.', after: '' },
      { key: 'bolts', name: 'Bolts of the closure', was: { bolts: { n: 15, size: 8, cls: '10.9' } }, now: { bolts: { n: 15, size: 6, cls: '10.9' } }, say: (d) => `${d.bolts!.n} × M${d.bolts!.size}, class ${d.bolts!.cls}`, why: 'The larger ones were late. These have the same class, and there are just as many of them.', after: 'The class says how strong the steel is, and not how much of it there is. In an M6 bolt little more than half as much steel carries the load as in an M8.' },
      { key: 'throat', name: 'Throat', was: { insert: 'fine' }, now: { insert: 'graphite' }, say: throat, why: 'The usual one does it as well.', after: '' },
    ],
    asked: { od: 240, long: 1590, impulse: 129, mass: 93.5, oneIn: 100 }, task: 'This is their motor as it was fired. Mend the closure, so that the motor holds 1.5 times the highest pressure to be expected, and the rest of it stays as good as it was.', hint: 'Pick the closure bolts. The strength of the weakest part is what counts, and here that is the bolts together: their number, their size and their class.',
    why: 'The gas pushes on the whole closure, and the bolts share that load. A motor is as strong as its weakest part, so a sound tube says nothing about the closure.',
  }),
  failure({
    key: 'films', title: 'Every film was clean', part: 'case', page: 'make/ndt', client: 'Lowmoor Range', from: 'Piers Amberley, records', seed: 59, no: 8, blame: 'case', wrong: 'look', make: true,
    letter: ['Motor 9 opened from end to end before its smoke had reached the fence.', 'Eight good ones came before it, from the same drawing and the same shop, and nobody has been hurt by anything but the paperwork.', 'Our inspector has a film of every seam, and every film is clean. We believe the inspector. We also believe the fence.'],
    good: made('cdv', 2.5, { route: 'weld', look: 'both', charge: 'xray' }, { caseOd: 260, insulation: 1.4, endInsulation: 7.4, grainLength: 1040, port: { kind: 'slots', slots: 8, coreD: 94, slotW: 13, slotD: 159 }, throatD: 61.4, exitD: 232.4, propellant: 'b', closureMat: 'ti' }),
    changes: [
      { key: 'closure', name: 'Material of the closure', was: { closureMat: 'ti' }, now: { closureMat: 'al' }, say: closure, why: 'It costs less.', after: '' },
      { key: 'wall', name: 'Wall of the case', was: { wall: 2.5 }, now: { wall: 2.4 }, say: wall, why: 'The sheet comes in this size.', after: '' },
      { key: 'throat', name: 'Throat', was: { insert: 'graphite' }, now: { insert: 'fine' }, say: throat, why: 'It keeps its size better.', after: '' },
      { key: 'look', name: 'Check of the case', was: { make: { look: 'both' } }, now: { make: { look: 'rt' } }, say: looked, why: 'Both had always said the same. One of them seemed enough.', after: 'X-ray sees a flaw by the share of the wall that it takes, and it needs about 0.7 of it. In a thick wall a flat flaw can be deep and still leave a clean film. Ultrasonic finds it from about 0.76 mm on, whatever the wall.' },
    ],
    asked: { od: 260, long: 1650, impulse: 170, mass: 114, oneIn: 500 }, task: 'The drawing is sound: this one case was weak, and nobody saw it. Choose how the case is made and checked, so that no more than 1 motor in 500 is lost.', hint: 'Open Inspection of the case on the Make tab and compare what the two methods find in this wall. The one that was kept is the better one only in a thin wall.',
    why: 'Which method finds more hangs on the wall. Up to about 1.1 mm X-ray is the better one, and in a thicker wall ultrasonic is. A clean film says that nothing was seen, and not that nothing was there.',
  }),
  failure({
    key: 'spot', title: 'One warm spot', part: 'charge', page: 'make/grain-flaws', client: 'Kittering Line Rescue', from: 'Odile Farrant, stores', seed: 5, no: 4, blame: 'charge', wrong: 'charge', make: true,
    letter: ['Motor 5 carried its line out to the buoy as planned, and came back with one patch of burnt paint on its side.', 'The rest of the case was hardly warm. You could have hung a coat on it.', 'Four good ones came before it. The painter would like to know whom to thank.'],
    good: made('d6ac', 0.9, { route: 'flow', look: 'ut', charge: 'xray' }, { caseOd: 200, insulation: 5.2, endInsulation: 8.9, grainLength: 965, port: { kind: 'star', points: 5, tipD: 118, valleyD: 62 }, throatD: 46.8, exitD: 137.8, propellant: 'a' }),
    changes: [
      { key: 'liner', name: 'Insulation behind the charge', was: { insulation: 5.2 }, now: { insulation: 5.7 }, say: (d) => `${d.insulation} mm`, why: 'To be on the safe side.', after: '' },
      { key: 'charge', name: 'Check of the charge', was: { make: { charge: 'xray' } }, now: { make: { charge: 'bore' } }, say: (d) => CHARGE_LOOKS[makeOf(d).charge].name, why: 'A camera shows the charge itself, in colour, and it costs a third.', after: 'A borescope looks into the port. It sees cracks that are open to it, and it cannot see whether the charge still holds to the case behind it. An X-ray from the side can.' },
      { key: 'wall', name: 'Wall of the case', was: { wall: 0.9 }, now: { wall: 0.85 }, say: wall, why: 'The rollers can do it.', after: '' },
      { key: 'look', name: 'Check of the case', was: { make: { look: 'ut' } }, now: { make: { look: 'both' } }, say: looked, why: 'To be on the safe side here too.', after: '' },
    ],
    asked: { od: 200, long: 1360, impulse: 77.5, mass: 54, oneIn: 200 }, task: 'One charge in thirty comes away from its case at some place, and here nobody looks for that. Choose the checks, so that no more than 1 motor in 200 is lost.', hint: 'On the Make tab, look at what each check of the charge can find. This fault lies between the charge and the case, where a camera in the port sees nothing.',
    why: 'Where the charge has come away, the flame gets behind it and the insulation lies bare from the start. More insulation everywhere would have to be thick enough for that. It is cheaper to find the one charge in thirty and to cast it again.',
  }),
  failure({
    key: 'summer', title: 'It worked all winter', part: 'case', page: 'motor/case-sizing', client: 'Marchbank Film Cars', from: 'Noor Castellan, effects', seed: 394, no: 5, blame: 'strength', wrong: 'wall',
    letter: ['Five of these motors pulled our camera car between November and May, and each of them was perfect.', 'The sixth burst on the first hot afternoon of the year. The car is well and so is everybody else, and the director has it from four sides and is delighted.', 'We are less delighted. There are a hundred and fourteen motors left, and August is still to come.'],
    good: made('titanium', 1.3, { route: 'weld', look: 'rt', charge: 'xray' }, { caseOd: 150, insulation: 4.5, endInsulation: 6.8, grainLength: 785, port: { kind: 'star', points: 6, tipD: 98, valleyD: 51 }, throatD: 36.3, exitD: 115, propellant: 'c' }),
    changes: [
      { key: 'look', name: 'Check of the case', was: { make: { look: 'rt' } }, now: { make: { look: 'both' } }, say: looked, why: 'We never want to see a flaw again.', after: '' },
      { key: 'liner', name: 'Insulation behind the charge', was: { insulation: 4.5 }, now: { insulation: 4.9 }, say: (d) => `${d.insulation} mm`, why: 'The car has a wooden floor.', after: '' },
      { key: 'exit', name: 'Exit of the nozzle', was: { exitD: 115 }, now: { exitD: 120 }, say: (d) => `${d.exitD} mm`, why: 'A little more push at no cost.', after: '' },
      { key: 'wall', name: 'Wall of the case', was: { wall: 1.3 }, now: { wall: 0.7 }, say: wall, why: 'At 20 °C it still holds more than the gauge has ever shown us.', after: 'A warm charge burns faster, so the same motor makes more pressure on a hot day. The gauge had only ever seen cool days, and a wall has to be sized for the worst one.' },
    ],
    asked: { od: 150, long: 1115, impulse: 31.5, mass: 22.5, oneIn: 500 }, task: 'This is their motor as it was fired. Give it back a strength against bursting of 1.5 for the hottest day, and keep it under 22.5 kg.', hint: 'The factor is counted from the peak at +60 °C and three standard deviations of the scatter. It grows in step with the wall. The old wall was 1.3 mm.',
    why: 'This propellant makes about an eighth more pressure at +60 °C than at 20 °C, and no two motors are quite alike. A case that holds on the test day has only shown that it holds on the test day.',
  }),
  failure({
    key: 'glass', title: 'Changed as little as possible', part: 'insulation', page: 'motor/composite-cases', client: 'Pellworth Rocket Club', from: 'Ines Halloran, secretary', seed: 5, no: 1, blame: 'insulation', wrong: 'case',
    letter: ['Our old motor has a steel case and has never given us any trouble. It is also too heavy for two members and a ladder.', 'So we had it made with a wound glass case, and to be safe we changed as little else as we could.', 'The second one flew well and came home smelling of hot varnish, with a soft case. The club now has a hundred and eighteen motors that it does not dare to light.'],
    good: made('d6ac', 0.95, { route: 'weld', look: 'both', charge: 'both' }, { caseOd: 170, insulation: 2.7, endInsulation: 12.5, grainLength: 710, port: { kind: 'slots', slots: 8, coreD: 63, slotW: 8.5, slotD: 102 }, throatD: 42.3, exitD: 150, propellant: 'b', closureMat: 'ti' }),
    changes: [
      { key: 'exit', name: 'Exit of the nozzle', was: { exitD: 150 }, now: { exitD: 156.4 }, say: (d) => `${d.exitD} mm`, why: 'A little more push at no cost.', after: '' },
      { key: 'case', name: 'Material of the case', was: metal('d6ac', 0.95, { route: 'weld', look: 'both' }), now: metal('glass', 0.95, { route: 'wound', look: 'ut' }), say: (d) => `${nameOf(choiceOf('caseMat'), d)}, ${ROUTES[makeOf(d).route].name.toLowerCase()}`, why: 'To save weight. All the other sizes stayed as they were.', after: 'Steel does not mind such a temperature. A wound case is lighter, so it takes up less heat and gets hotter, and its resin softens at 130 °C. No number on the drawing was changed for the worse. The one that should have changed was not.' },
      { key: 'closure', name: 'Material of the closure', was: { closureMat: 'ti' }, now: { closureMat: 'al' }, say: closure, why: 'It costs less.', after: '' },
      { key: 'throat', name: 'Throat', was: { insert: 'graphite' }, now: { insert: 'fine' }, say: throat, why: 'It keeps its size better.', after: '' },
    ],
    asked: { od: 170, long: 1200, impulse: 45, mass: 29, oneIn: 100 }, answer: { insulation: 5.4, grainLength: 765, throatD: 43.4, exitD: 158 }, task: 'The club wants its light motor, so steel is no way back: the whole motor may weigh 29 kg. Keep the glass case below 130 °C, and keep the total push.', hint: 'More insulation leaves less room for the charge, and the impulse falls. Give the charge more length to make up for it, and then the throat a little more width, because a longer charge makes more gas.',
    why: 'A case, its insulation and its charge are one design. Another material for one of them is a new motor, however few lines of the drawing change.',
  }),
];

export const failureAt = (key: string | undefined): Failure | null => FAILURES.find((f) => f.key === key) ?? null;
/** A lesson or a file by its key: both are done at the same bench. */
export const lessonAt = (key: string | undefined): Lesson | null => LESSONS.find((l) => l.key === key) ?? failureAt(key);

// ---- the lost motor ----
export interface File { shot: Shot; evidence: Evidence; bb: BurnBack; notes: string[]; before: number[] } // before: the temperatures at which the motors before it were fired, °C. All of them were good
const files = new Map<string, File>(), lotOf = (f: Failure, d: MotorDesign, bb: BurnBack) => deliver(d, f.order, bb);
/** The motor that was lost, as the model makes and fires it. About a tenth of a second, and it is kept. */
export function fileOf(f: Failure): File {
  const old = files.get(f.key); if (old) return old; const bb = burnBackOf(f.start), lot = lotOf(f, f.start, bb), shot = fireOne(lot, f.no), evidence = askable(lot, shot, explain(f.start, shot.unit, shot.result!, lot.basis))!, before = Array.from({ length: f.no }, (_, i) => fireOne(lot, i)).filter((s) => s.ok).map((s) => s.tempC);
  const file = { shot, evidence, bb, notes: shot.unit.notes, before }; files.set(f.key, file); return file;
}
/** For the middle of a sentence. A name like D6AC or X-ray stays as it is. */
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? `${s[0].toLowerCase()}${s.slice(1)}` : s);
/** The design with one change taken back. */
export const without = (f: Failure, c: Change): MotorDesign => tidy(put(f.start, c.was));
/** The same motor, of the same batch and on the same day, made that way. `lost`: is it lost again? */
export function again(f: Failure, c: Change): { d: MotorDesign; shot: Shot; lost: boolean; say: string } {
  const d = without(f, c), lot = lotOf(f, d, burnBackOf(d)), shot = fireOne(lot, f.no), r = shot.result, lost = !r || !!r.lost, at = degrees(shot.tempC), hot = r && Math.round(r.heat?.wall.peak ?? hotWall(d, r.firing, 0, lot.basis.limit).peak);
  const how = r?.firing.burst ? `it bursts again, at ${r.firing.burst.p.toFixed(1)} MPa` : lost ? `the case gets too hot again, ${hot} °C` : `it holds, with ${r!.firing.peak.toFixed(1)} MPa at the most and a case of ${hot} °C`, found = !lost && shot.unit.notes.length ? ` The shop has a new note: “${shot.unit.notes[0]}”` : '';
  return { d, shot, lost, say: `The same motor on the same day, at ${at}, with ${low(c.say(d))} as before: ${how}.${found}` };
}
/** What the shop has on paper. The record of the inspections stands with the evidence. */
export function papersOf(f: Failure): [string, string][] {
  const d = f.start, m = makeOf(d), { shot, before } = fileOf(f), name = (k: Parameters<typeof choiceOf>[0]) => nameOf(choiceOf(k), d), span = before.length > 1 ? `${degrees(Math.min(...before)).replace(' °C', '')} to ${degrees(Math.max(...before))}` : before.length ? degrees(before[0]) : '';
  return [['Case', `${name('caseMat')}, ${low(ROUTES[m.route].name)}, ${d.caseOd} mm, wall ${d.wall} mm`], ['Closure', `${low(name('joint'))}, ${low(name('closureMat'))}${d.joint === 'flange' ? `, ${d.bolts!.n} bolts M${d.bolts!.size}` : ''}`], ['Insulation', `${d.insulation} mm behind the charge, ${d.endInsulation} mm at the ends`], ['Charge', `${low(chargeWords(d))}, ${low(name('propellant'))}`], ['Throat', `${d.throatD} mm, ${low(name('insert'))}`],
    ['Made for', `${degrees(f.order.tCold).replace(' °C', '')} to ${degrees(f.order.tHot)}, a strength against bursting of ${f.order.burstFactor}, a case below ${caseLimit(d, f.order)} °C`], ['Fired', `motor ${f.no + 1} of ${f.order.qty.toLocaleString('en-GB')}, at ${degrees(shot.tempC)}`], ['Before it', before.length ? `${before.length} good ${before.length === 1 ? 'one' : 'ones'}, at ${span}` : 'none of this batch']];
}

// ---- what this browser has done ----
export const FAILURES_KEY = 'refdb-motor-failures';
/** The files that are closed, out of what was stored. It takes anything and never throws. */
export function readDone(text: string | null | undefined): string[] { try { const v = JSON.parse(text ?? '[]'); return Array.isArray(v) ? FAILURES.map((f) => f.key).filter((k) => v.includes(k)) : []; } catch { return []; } }
export const addDone = (done: string[], key: string): string[] => FAILURES.map((f) => f.key).filter((k) => k === key || done.includes(k));
