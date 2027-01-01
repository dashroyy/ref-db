// Where the points are: after a check that meets every line, which of the four things that the customer weighs leaves most to win against the rival, and the rows that move it. Pure.
//
//   mostOf(order, bid, design)   the line, the points that it leaves, and the rows. It asks the same functions as the advice in the report of the batch, so both name the same line (a lost motor can still change that)
//
// The rule of the page holds here too: it names the rows, never the direction or the amount. So of the advice only its places are taken (places.ts), without its words.
import type { Bid, Field, Order } from './contract.ts';
import type { Basis } from './make.ts';
import type { MotorDesign } from './motor.ts';
import { placesIn, type Place } from './places.ts';
import type { Plan } from './plan.ts';
import { compare, leftIn, mostIn, movesIt, sayIn, type LineKey } from './score.ts';

export interface Most { key: LineKey; left: number; text: string; rows: { word: string; to: Place }[] }
/** The rows by the names that they have on the page, with the part where the name alone would not say it. */
const WORDS: Record<string, string> = { mount: 'How the charge is held', zones: 'Insulation: one thickness or two', insulation: 'Insulation', grainLength: 'Charge length', port: 'Port shape', propellant: 'Propellant', caseMat: 'Case material', wall: 'Wall', endInsulation: 'Insulation at the ends', 'make charge': 'Inspection of the charge', 'make look': 'Inspection of the case', 'make proof': 'Proof test', 'make route': 'Route of the case', 'make plan': 'Cost of one motor', 'make dates': 'The schedule' };
/** Sizes whose own label would not say enough in a sentence. */
const SIZED: Record<string, string> = { hotInsulation: 'Insulation where the flame is early', aftInsulation: 'Insulation at the nozzle end', insertT: 'Thickness of the throat insert', coneDeg: 'Half-angle of the cone', dome: 'Depth of the domes', domeWall: 'Wall of the domes', ends: 'Burning ends of each segment', open: 'Width of the points', fillet: 'Corners of the points', submerged: 'Nozzle inside the case', contour: 'Length of the cone', round: 'Corners of the drawn port' };
/** The name of any size in a sentence, and all of those names, for the links of the report (places.ts). */
export const sizeWord = (f: Pick<Field, 'key' | 'label'>) => WORDS[f.key] ?? SIZED[f.key] ?? f.label;
export const wordFor = (to: Place) => WORDS[to.choice ?? to.size ?? `make ${to.make}`];
/** Null while there is nothing worth a sentence: less than half a point is open in every line. */
export function mostOf(o: Order, bid: Pick<Bid, 'mass' | 'cost' | 'days' | 'lost'> & { plan?: Plan; basis?: Basis }, d: MotorDesign): Most | null {
  const l = mostIn(compare(o, bid)), left = leftIn(l); if (left < 0.5) return null;
  return { key: l.key, left, text: `Most is left to win in the ${sayIn(l)}.`, rows: placesIn(movesIt(l.key, { ...bid, d, o })).flatMap((b) => (b.to && !b.to.call ? [{ word: wordFor(b.to), to: b.to }] : [])) };
}
