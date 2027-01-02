// The big step of a contract: where it turns on one choice, and that choice pays only with other changes beside it. The search for what brings points (pays.ts) tries one change at a time, so on such a contract it finds nothing at
// the very place that the contract is about, and the card said “No change there is worth its price on this motor” under a strip that said “This contract turns on the material of the case”. Two contracts of the campaign are like
// that: the first (a wound fibre case breaks two lines until they are mended, and then brings about 40 points) and the seventh (single steps end at 36 points, where the motor of the chief engineer has 67). Pure.
//
//   bigStep(order, d, bid, lines?)   the step in one sentence, whose words lead to their rows (PHRASES in places.ts), with the parts that are done, or '' once it is taken and on every other contract
import type { Bid, Order } from './contract.ts';
import { isWound } from './make.ts';
import type { MotorDesign } from './motor.ts';

const HEAD = 'The big step needs more than one change:';
/** `open`: the step has not been taken. `says`: what to take. `list`: the choice whose list begins with a word about it, because there the options of the step say “misses …”. `parts`: the same step part by part, each with the words of `says`. With it the sentence
 * names what is done and what is left, and it stays while lines are red: the first part breaks a line, and then the other parts were gone from the card. An entry without `parts` is shown as before, only while every line is met. */
interface Step { open(o: Order, d: MotorDesign, b: Pick<Bid, 'days'>): boolean; says: string; list: Record<string, string>; parts?: { says: string; done(d: MotorDesign): boolean }[]; /** Named from the first check on, though nothing of it is done: the first motor of this contract misses the very lines that the step mends, so there the red lines do not come first. */ first?: boolean }
/** The slots at the nozzle end reach deep enough for a strong start: their number × their depth beyond the hole, against the case. Eight take all the depth there is, ten a little more than they start with. */
const deep = (d: MotorDesign) => { const p = d.rear?.port; return p?.kind === 'slots' && p.slots * (p.slotD - p.coreD) >= 4.3 * d.caseOd; };
const SEVEN: Step['parts'] = [{ says: 'a case of 4130 steel', done: (d) => d.caseMat === 's4130' }, { says: 'turned from bar', done: (d) => d.make?.route === 'bar' }, { says: 'a round hole in the charge', done: (d) => d.port.kind === 'circular' }];
const STEPS: Record<string, Step> = {
  'c-1': { open: (_, d) => !isWound(d), says: 'take a wound fibre case, then mend the red lines.', list: { caseMat: 'A wound fibre misses some lines at first. Take it, then mend them: that is the big step here.' }, parts: [{ says: 'a wound fibre case', done: isWound }] },
  'c-7': { open: (o, d, b) => b.days > o.rival.days && SEVEN!.some((p) => !p.done(d)), says: 'a case of 4130 steel, turned from bar, and a round hole in the charge. Then mend the red lines.', list: { caseMat: '4130 steel misses some lines at first. Take it with a round hole in the charge, then mend them: that is the big step here.' }, parts: SEVEN },
  'c-9': { open: (_, d) => d.rear?.port.kind !== 'slots', says: 'take slots at the nozzle end, set deeper slots, then mend the red lines.', list: { rear: 'Slots give the strong start, and the round hole in front the steady push. Take them, then make them deeper: that is the big step here.' }, parts: [{ says: 'slots at the nozzle end', done: (d) => d.rear?.port.kind === 'slots' }, { says: 'deeper slots', done: deep }], first: true },
};
const and = (w: string[]) => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w.at(-1)}`);
/** `lines`: of the last check they are met, or one is red, or the motor waits for its check after every line was met. Not met, the step is named only if it has been begun, until the last line is mended: on the first motor of a contract the red lines come first, but for a step with `first`. */
export const bigStep = (o: Order, d: MotorDesign, b: Pick<Bid, 'days'> | null, lines: 'met' | 'red' | 'wait' = 'met'): string => {
  const s = STEPS[o.code]; if (!s) return ''; const done = (s.parts ?? []).filter((p) => p.done(d)).map((p) => p.says), left = (s.parts ?? []).filter((p) => !p.done(d)).map((p) => p.says);
  if (lines === 'met' ? !b || !s.open(o, d, b) : (!done.length && !(s.first && lines === 'red')) || (lines === 'wait' && !left.length)) return ''; if (!done.length) return `${HEAD} ${s.says}`;
  return left.length ? `The big step, ${done.length} of ${done.length + left.length} done: ✓ ${done.join(', ✓ ')}. Still to take: ${and(left)}. Then mend the red lines.` : `The big step is taken: ✓ ${done.join(', ✓ ')}. Now mend the red lines: it pays when all are green.`;
};
/** What the list of a choice says of it, or '': it tells of the first part, so it is silent once one is taken. */
export const bigInList = (o: Order, d: MotorDesign, b: Pick<Bid, 'days'>, choice: string): string => { const s = STEPS[o.code]; return s?.open(o, d, b) && !s.parts?.some((p) => p.done(d)) ? s.list[choice] ?? '' : ''; };
