// What the row of an option says about the order, in a list (picker.ts). No page in here, so that the tests can hold the counts and the words.
//
// The count: how many lines the motor would miss with the option. It comes from the same check as the card's, with the full burn-back (linesOfOption), so the option marked "now" says what the card says, and
// any other says what the card will say once it is taken. The quick march of 32 lengths that draws the curves of a list reads a number at a limit differently: boost 2.396 against 2.40 was "4 lines missed"
// in the list beside "3 of 8 lines not met" on the card.
//
// The words: a row says what follows, in few words. An option that misses lines which other rows move names those rows, and is not painted as worse than staying. Points are never shown for a gain that
// holds only until something else is mended: not with a line missed, and not when the batch may be sent back.
//
//   linesOfOption(d, order)   the lines of the order for the motor with an option, as the card would check it
//   rowSays(q)                the verdict of a row: its words, what is said after them, and how it is painted
import { curesOf } from './begin.ts';
import type { Check, Order, Review } from './contract.ts';
import { shortOf } from './forecast.ts';
import type { MotorDesign } from './motor.ts';
import { lostOf } from './path.ts';
import type { Plan } from './plan.ts';
import { linesFor } from './swap.ts';
import { hotAtEnds } from './usual.ts';
import { points, sayWorth, worthOf, type Offer } from './worth.ts';

/** The check of the card, for the motor with an option: the full burn-back, whatever the list draws its curves with. */
export const linesOfOption = (d: MotorDesign, o: Order): Review => linesFor(d, o);

/** `text`: the verdict, in bold. `more`: what follows from it, after the verdict. `tone`: '' is plain. `rows`: the rows that move the lines which the option would newly miss. */
export interface RowSays { text: string; more: string; tone: '' | 'good' | 'bad' | 'warn'; rows: string[] }
const and = (all: string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`), count = (k: number) => (k === 1 ? '1 line' : `${k} lines`), shorts = (all: Check[]) => and(all.map((c) => shortOf(c.key, c.label)));
/** The rows that move a line which the motor would miss with the option: never the row of the list itself. At most three are named. */
export function mendersOf(key: string, d: MotorDesign, to: Review, missed: Check[]): string[] { const all: string[] = []; for (const q of missed) for (const w of curesOf(q.key, d, to.hot.weakest, hotAtEnds(q))) if (w.key !== key && !all.includes(w.label)) all.push(w.label); return all; }
const MOST_ROWS = 3, named = (rows: string[]) => (rows.length > MOST_ROWS ? `${rows.slice(0, MOST_ROWS).join(', ')} and more` : and(rows));

/**
 * `key`: the choice of the list. `own`: the option that the motor has now. `d`: the motor with the option. `now`, `to`: the lines of the order as the motor is, and with the option.
 * `bid`: the design meets every line of its order, so each option is weighed in points: the offers now and with the option, and the plan of the batch with it.
 */
export function rowSays(q: { key: string; own: boolean; d: MotorDesign; now: Pick<Review, 'checks'>; to: Review; bid?: { o: Order; a: Offer; b: Offer; plan: Plan }; line?: string }): RowSays {
  const off = q.to.checks.filter((c) => !c.pass), was = new Map(q.now.checks.map((c) => [c.key, c.pass])), fresh = off.filter((c) => was.get(c.key) !== false), met = q.to.checks.filter((c) => c.pass && was.get(c.key) === false), m = q.now.checks.filter((c) => !c.pass).length;
  const rows = mendersOf(q.key, q.d, q.to, fresh), each = fresh.every((c) => mendersOf(q.key, q.d, q.to, [c]).length), moved = rows.length ? `moved by ${named(rows)}` : '';
  if (q.bid) { // every line is met now
    if (q.own) return { text: points(worthOf(q.bid.o, q.bid.a)), more: '', tone: '', rows: [] };
    if (off.length) return { text: off.length > 2 ? `misses ${count(off.length)}` : `misses ${shorts(off)}`, more: moved, tone: each ? '' : 'bad', rows };
    const l = lostOf(q.d, q.bid.plan); if (l.back) return { text: `batch ${l.back === 'will' ? 'will probably' : 'may'} be sent back`, more: `chance to lose a motor ${l.word}: ${l.any}`, tone: 'warn', rows: [] }; // the one scale of words for that chance (chanceWord)
    return { text: sayWorth(q.bid.o, q.bid.a, q.bid.b).short, more: '', tone: '', rows: [] };
  }
  // how far the line in hand moves: its number now and with the option, as the check of the card reads them (the numbers of a forecast). Without a line in hand, the first that the motor misses now
  const hand = q.now.checks.find((c) => c.key === q.line && !c.pass) ?? q.now.checks.find((c) => !c.pass), with_ = hand && q.to.checks.find((c) => c.key === hand.key), moves = !hand || !with_ ? '' : q.own || with_.value === hand.value ? `${shortOf(hand.key, hand.label)} ${hand.value}` : `${shortOf(hand.key, hand.label)} ${hand.value} → ${with_.value}`;
  if (!off.length) return { text: 'every line met', more: q.own ? '' : moves, tone: q.own ? '' : 'good', rows: [] };
  const text = `${count(off.length)} missed`; if (q.own) return { text, more: moves, tone: '', rows: [] };
  const more = [moves, met.filter((c) => c.key !== hand?.key).length ? `meets ${shorts(met.filter((c) => c.key !== hand?.key))}` : '', fresh.length ? `new: ${shorts(fresh)}${moved ? `, ${moved}` : ''}` : ''].filter(Boolean).join('; ');
  return { text, more, tone: fresh.length ? (each ? '' : 'bad') : off.length < m ? 'good' : '', rows };
}
/** What the strip under the list says of points that do not hold: the batch may be sent back with this option. Null where the points hold. */
export function backSays(d: MotorDesign, plan: Plan, worth: number): string | null { const l = lostOf(d, plan); return l.back ? `The batch ${l.back === 'will' ? 'will probably' : 'may'} be sent back. The chance to lose a motor is ${l.word}: ${l.any}. On paper the bid is worth ${points(worth)}, but putting that right costs points, so the row shows no gain.` : null; }
