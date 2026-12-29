// Rows that go together, moved as one step. "Is one change enough?" knows three such steps (advice.ts): all of the insulation by the same share ('cover'), the throat with the exit in step ('nozzle'), and
// the charge length with the nozzle resized to keep the pressure ('length', which the tick under the charge length does). Each mended line broke the next for a beginner who moved the first row alone.
// Here the step is the player's own: a tick under the first row takes the others along, by the rule that the search uses. No amount and no direction is given: the hand still moves the row.
//
//   together(pair, from, v)   the motor with the first row at v and the others in step
//   pairOf(kind)              the pair of a change of the search, or null
import { fieldsOf, getField, setField } from './contract.ts';
import type { MotorDesign } from './motor.ts';

export type Pair = 'cover' | 'nozzle';
/** `row`: the row that the hand moves. `others`: the rows that go along. `says`: the tick under the row. */
export const PAIRS: Record<Pair, { row: string; others: string[]; says: string }> = {
  cover: { row: 'insulation', others: ['endInsulation', 'aftInsulation', 'hotInsulation'], says: 'Move the other insulation too, by the same share' },
  nozzle: { row: 'throatD', others: ['exitD'], says: 'Move the exit too, to keep the expansion' },
};
export const pairOf = (kind: string): Pair | 'length' | null => (kind === 'cover' || kind === 'nozzle' || kind === 'length' ? kind : null);
/** Does this motor have the rows of the pair? All of the insulation is one row until the ends or the early places have a thickness of their own. */
export const hasPair = (pair: Pair, d: MotorDesign) => { const all = fieldsOf(d, false); return all.some((f) => f.key === PAIRS[pair].row) && PAIRS[pair].others.some((k) => all.some((f) => f.key === k) && Number.isFinite(getField(d, k))); };
/** As the search does it: the insulation by the same share everywhere, and the exit by the ratio that it had to the throat. Each row keeps to its own range and step. */
export function together(pair: Pair, from: MotorDesign, v: number, sandbox = false): MotorDesign {
  if (pair === 'nozzle') { const k = from.exitD / from.throatD, e = setField(from, 'throatD', v, sandbox); return setField(e, 'exitD', k * e.throatD, sandbox); }
  const all = fieldsOf(from, false), k = v / from.insulation; let e = setField(from, 'insulation', v, sandbox); for (const q of PAIRS.cover.others) if (all.some((f) => f.key === q) && Number.isFinite(getField(from, q)) && !(q === 'aftInsulation' && from.aftInsulation === undefined)) e = setField(e, q, getField(from, q) * k, sandbox); return e;
}
