// The first firing of an order locks the call for good. So a design that misses a line is not fired at the first press: the warning stands over the button, the button says what the next press does,
// and that one fires. No page in here, so that the tests can hold the words and the rule.
//
//   mayFire(s)         does this press fire, or does it ask first?
//   warnOf(missed, of) the words over the button. null: the design is not checked yet
import type { Line } from './contract.ts';

/** `locked`: the call of the order is spent already. `missed`: how many lines the design misses. `asked`: the player has read the warning about this very design, and pressed again. */
export const mayFire = (s: { locked: boolean; missed: number; asked: boolean }) => s.locked || !s.missed || s.asked;

export interface Warn { title: string; text: string; fire: string }
export function warnOf(missed: Pick<Line, 'label'>[] | null, of: number, asked = false): Warn | null {
  if (!missed) return { title: 'This design is not checked yet', text: 'The first firing locks your call. Check first whether the design meets the contract.', fire: 'Fire the first motor' };
  if (!missed.length) return null; const n = missed.length;
  return { title: `This design misses ${n} of ${of} lines`, text: `No batch can be delivered with it. The first firing still locks your call for this contract, and a better design does not get a new one.${asked ? ' Press again to fire it all the same.' : ''}`, fire: asked ? 'Fire it all the same' : 'Fire the first motor' };
}
