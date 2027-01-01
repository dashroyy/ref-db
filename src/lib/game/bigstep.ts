// The big step of a contract: where it turns on one choice, and that choice pays only with other changes beside it. The search for what brings points (pays.ts) tries one change at a time, so on such a contract it finds nothing at
// the very place that the contract is about, and the card said “No change there is worth its price on this motor” under a strip that said “This contract turns on the material of the case”. Two contracts of the campaign are like
// that: the first (a wound fibre case breaks two lines until they are mended, and then brings about 40 points) and the seventh (single steps end at 36 points, where the motor of the chief engineer has 67). Pure.
//
//   bigStep(order, d, bid)   the step in one sentence, whose words lead to their rows (PHRASES in places.ts), or '' once it is taken and on every other contract
import type { Bid, Order } from './contract.ts';
import { isWound } from './make.ts';
import type { MotorDesign } from './motor.ts';

const HEAD = 'The big step needs more than one change:';
/** `open`: the step has not been taken. `says`: what to take. `list`: the choice whose list begins with a word about it, because there the options of the step say “misses …”. */
const STEPS: Record<string, { open(o: Order, d: MotorDesign, b: Pick<Bid, 'days'>): boolean; says: string; list: Record<string, string> }> = {
  'c-1': { open: (_, d) => !isWound(d), says: 'take a wound fibre case, then mend the red lines.', list: { caseMat: 'A wound fibre misses some lines at first. Take it, then mend them: that is the big step here.' } },
  'c-7': { open: (o, d, b) => b.days > o.rival.days && (d.caseMat !== 's4130' || d.port.kind !== 'circular'), says: 'a case of 4130 steel, turned from bar, and a round hole in the charge. Then mend the red lines.', list: { caseMat: '4130 steel misses some lines at first. Take it with a round hole in the charge, then mend them: that is the big step here.' } },
  'c-9': { open: (_, d) => d.rear?.port.kind !== 'slots', says: 'take slots at the nozzle end and make them deeper, then mend the red lines.', list: { rear: 'Slots give the strong start, and the round hole in front the steady push. Take them, then make them deeper: that is the big step here.' } },
};
export const bigStep = (o: Order, d: MotorDesign, b: Pick<Bid, 'days'>): string => { const s = STEPS[o.code]; return s?.open(o, d, b) ? `${HEAD} ${s.says}` : ''; };
/** What the list of a choice says of it, or ''. */
export const bigInList = (o: Order, d: MotorDesign, b: Pick<Bid, 'days'>, choice: string): string => { const s = STEPS[o.code]; return s?.open(o, d, b) ? s.list[choice] ?? '' : ''; };
