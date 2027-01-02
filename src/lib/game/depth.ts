// What the Simple pane shows: the few choices and sizes that decide most of a motor, each with one line on what it does. Expert shows all of them. This file is the only place that knows
// which is which; the pane (panel.ts) and the tests read it. The motor, the check, Undo, links and orders know nothing of the switch.
// How they were picked: on six motors every choice was tried with all of its options, and every size from 0.8 to 1.25 times. Those that are here move the mass, the price, the pressure, the push
// or the burn time by a third or more, or decide whether the case holds. More nozzles do less than that, but nobody would look for them in Expert.
import { RING, type Order } from './contract.ts';
import type { Lesson } from './lessons.ts';
import type { MotorDesign } from './motor.ts';
import { CHOICES, choicesOf, inContracts, nameOf, optionOf, readSize, sizesOf, type Choice, type Part, type SizeRow } from './options.ts';

/** The keys of the choices and sizes that Simple shows, and the line under each: 70 signs at most. */
export const FIRST: Record<string, string> = {
  propellant: 'How much energy, how fast it burns, how much smoke.',
  port: 'The shape of the hole. It decides how the thrust runs.',
  points: 'More points burn on more area: a harder, shorter push.',
  tipD: 'How far out the points reach. Further out burns shorter.',
  d: 'Wider burns on more area, and burns out sooner.',
  slots: 'More slots burn on more area: a harder start.',
  slotD: 'How far out the slots reach. Further out starts harder.',
  rodD: 'Thicker burns longer, and leaves less room for the gas.',
  boreD: 'Wider: more room for the gas, a thinner tube to burn.',
  sticks: 'More sticks burn on more area: a harder, shorter push.',
  stickD: 'Thicker burns longer, and leaves less room for the gas.',
  arms: 'How often the shape that you drew goes round the core.',
  grainLength: 'Longer: more propellant, thrust and pressure.',
  caseOd: 'Wider holds more propellant, and needs a thicker wall.',
  caseMat: 'Stronger needs less wall: lighter, for more money.',
  wall: 'Thicker holds more pressure, and weighs more.',
  insulation: 'Thicker keeps the case cooler, but takes up room.',
  throatD: 'Smaller raises pressure and thrust, wider lowers them.',
  exitD: 'Wider gets more push from the gas, up to a point.',
  front: 'A dome is the lightest end. A lid opens, for the work inside.',
  nozzles: 'Several small ones make a shorter tail, and cost more.',
};
export const isFirst = (key: string) => Object.hasOwn(FIRST, key);

/** The motor as Simple takes it for granted: every choice that it does not show, as the first motor on the bench has it. */
const PLAIN: Record<string, string> = { insul: 'epdm', zones: 'one', tips: 'sharp', rear: 'same', grooves: 'none', draft: 'straight', mount: 'bonded', joint: 'thread', seat: 'behind', closureMat: 'al', sealMat: 'fkm', insert: 'graphite', contour: 'cone', coneMat: 'cphen', lid: 'flat', endring: 'outside', plug: 'heavy' };
/** Is this option what Simple takes for granted? Both igniter ports are: the one of a new motor, and the one of an old motor. */
const plain = (c: Choice, d: MotorDesign) => c.now(d) === PLAIN[c.key] || c.key === 'plug' || (c.key === 'lid' && !d.front?.lid);
/** The same for the sizes that stand for a choice of their own. `endInsulation` goes with the insulation: see odd(). */
const USUAL: Record<string, number> = { segments: 1, ends: 0, dome: 0.5, domeWall: 1, coneDeg: 15, insertT: 1 };
const BY_ITSELF = /^(front\.|plug\.)/; // sizes that are worked out from the pressure until the player sets them
const PARTS: Part[] = ['propellant', 'charge', 'case', 'insulation', 'throat', 'cone', 'closure', 'bolts', 'seal', 'plug', 'grid'];
/** The parts whose rows a pane shows: the whole motor has those of all. */
export const partsOf = (p: Part): Part[] => (p === 'motor' ? PARTS : [p]);
const odd = (d: MotorDesign, key: string) => (BY_ITSELF.test(key) ? (key === 'plug.hole' ? d.plug?.hole : d.front?.[key.slice(6) as 't']) !== undefined : key === 'endInsulation' ? Math.abs(readSize(d, key) - 2 * d.insulation) > 0.11 && d.port.kind !== 'end' : key === 'aftInsulation' ? d.aftInsulation !== undefined : key in USUAL ? Math.abs(readSize(d, key) - USUAL[key]) > 1e-6 : ['r7', 'n'].includes(key) ? !!d.burn : ['rhoP', 'cStar', 'tFlame', 'gamma'].includes(key) ? !!d.mix : false);

/** Expert shows some choices on a second part too: the metal of the plug is that of the closure, the bolts belong to the joint, the grid or sleeve to the way the charge is held. */
const ALSO_ON: Partial<Record<Part, string>> = { plug: 'closureMat', bolts: 'joint', grid: 'mount' };
/** What a pane of Simple leaves out, and what of it this motor has set: `set` is shown there all the same, folded, so that nothing of a motor is ever hidden without a word. */
export interface Beyond { choices: Choice[]; sizes: SizeRow[]; set: { choices: Choice[]; sizes: SizeRow[] } }
/**
 * `kept`: the rows that the player is changing in this pane. Such a row stays among what is set even when its value comes back to the usual one ("Thickness at the ends" at twice the thickness,
 * a choice back at its plain option): a row that is in the hand never goes away, and what stood under it never comes up under the finger.
 */
export function beyond(p: Part, d: MotorDesign, sandbox: boolean, shown: ReadonlySet<string> = new Set(), kept: ReadonlySet<string> = new Set()): Beyond {
  const choices: Choice[] = [], sizes: SizeRow[] = [], out: Beyond = { choices, sizes, set: { choices: [], sizes: [] } }, seen = new Set<string>();
  const guest = CHOICES.find((c) => c.key === ALSO_ON[p]); if (guest && !shown.has(guest.key) && (!guest.shown || guest.shown(d))) { choices.push(guest); if (!plain(guest, d) || kept.has(guest.key)) out.set.choices.push(guest); }
  for (const part of partsOf(p)) {
    const rows = sizesOf(part, d, sandbox).filter((f) => !isFirst(f.key) && !shown.has(f.key)); for (const c of choicesOf(part, d)) if (!isFirst(c.key) && !shown.has(c.key) && (sandbox || inContracts(c.key))) { choices.push(c); if (!plain(c, d) || kept.has(c.key)) { out.set.choices.push(c); for (const f of rows) if (optionOf(c, d).sizes?.includes(f.key) && !seen.has(f.key)) { seen.add(f.key); out.set.sizes.push(f); } } }
    for (const f of rows) { sizes.push(f); if (!seen.has(f.key) && (odd(d, f.key) || kept.has(f.key))) { seen.add(f.key); out.set.sizes.push(f); } }
  } return out;
}
/** What is set beyond Simple, by name: 'Throat insert: Tungsten', 'Segments: 3'. `label`: how the pane calls a choice. */
export function setWords(b: Beyond, d: MotorDesign, label: (c: Choice) => string = (c) => c.label): string[] {
  const under = new Set(b.set.choices.flatMap((c) => optionOf(c, d).sizes ?? [])), own = b.set.sizes.filter((f) => !under.has(f.key)), mix = own.filter((f) => ['r7', 'n', 'rhoP', 'cStar', 'tFlame', 'gamma'].includes(f.key));
  return [...b.set.choices.map((c) => `${label(c)}: ${nameOf(c, d)}`), ...(mix.length ? ['Own numbers for the propellant'] : []), ...own.filter((f) => !mix.includes(f)).map((f) => `${f.label}: ${String(readSize(d, f.key)).replace('-', '−')}${f.unit && (f.unit === '°' ? '°' : ` ${f.unit}`)}`)];
}

/** What a lesson turns on: the choices and sizes in which its answer differs from its start. Simple shows them as long as the lesson is open. */
export function lessonNeeds(l: Lesson): string[] {
  const a = l.start, b = l.answer, sizes = (d: MotorDesign) => new Map(PARTS.flatMap((p) => sizesOf(p, d, true)).map((f) => [f.key, readSize(d, f.key)])), x = sizes(a), y = sizes(b);
  return [...CHOICES.filter((c) => c.now(a) !== c.now(b)).map((c) => c.key), ...[...y].filter(([k, v]) => x.get(k) === undefined || Math.abs(x.get(k)! - v) > 1e-6).map(([k]) => k)].filter((k) => !isFirst(k) && !((k === 'endInsulation' || k === 'aftInsulation') && !odd(b, k)));
}
/** What an order turns on, beyond the rows of Simple: a hard start and then a steady push need a second port, little growth of the throat a harder insert, a slim tail a tube. Every other line can be met with the usual rows (a search over the campaign and 48 orders). */
const TURNS: Partial<Record<Order['extra'][number]['key'], string>> = { boost: 'rear', sustain: 'rear', wear: 'insert', tail: 'seat' };
/** And a limit for the ring at the nozzle end that is lower than usual: a thinner insert and another cone. At the usual limit the red line leads there, where a motor needs it. */
export const orderNeeds = (o: Pick<Order, 'extra' | 'tRing'>): string[] => [...new Set([...o.extra.map((e) => TURNS[e.key]).filter((k): k is string => !!k), ...(o.tRing !== undefined && o.tRing < RING ? ['insertT', 'coneMat'] : [])])];
