// Where a chapter of Guide ends on this motor. "Take me there" brings the player to a place, and sometimes the place has nothing to do: every line is met, or the batch is delivered. Then it leads to what can be
// done or seen now, and says why. No page in here: the note beside the place is drawn by src/game/howto.ts.
//
//   endOf(way, stand)   what to show for a chapter as the game stands after the way there, or null if the place says it all by itself (a window, a film, a field to type in)
import type { Way } from './begin.ts';

/** How the game stands. `found`: the last check of the order, or null before any. `stale`: the motor has changed since. `done`: the order on the bench was delivered. */
export interface Stand { bench: 'contract' | 'sandbox' | 'lesson'; found: { missed: unknown[]; stale: boolean } | null; done: boolean }
/** `at`: where the note stands, the first of these that is on the page. `open`: what has to be unfolded for it. */
export interface End { at: string[]; say: string; open?: string }

const BAD = ['#card .checks .bad summary', '#card .lines'], MET: End = { at: ['#card .checks details summary', '#card .lines'], open: '#card .all-met[aria-expanded=false]', say: 'Every line is met: there is nothing to repair. Open a line to see how it was worked out.' };
export function endOf(way: Way, s: Stand): End | null {
  const f = s.found, fresh = !!f && !f.stale, red = fresh && f.missed.length > 0, met = fresh && !red, order = s.bench === 'contract', done = order && s.done;
  if (way === 'works') {
    if (!order) return s.bench === 'lesson' ? { at: ['#card .goals', '#props'], say: 'This lesson has a goal. Change the motor until it is ticked.' } : { at: ['#props'], say: 'Change a row here, and watch the picture and the numbers.' };
    if (done) return { at: ['#b-board'], say: 'This batch is delivered. The next contract waits here.' };
    if (red) return { at: BAD, say: 'This line is missed. Open it, and it names the rows that move it.' };
    if (met) return { at: ['#b-range'], say: 'Every line is met. Take the motor to the range and fire it.' };
    return { at: ['#b-check'], say: f ? 'The motor has changed since its check. Check it again.' : 'This motor is not checked yet. Check it, and see what it misses.' };
  }
  if (way === 'check' && order) return red ? { at: BAD, say: 'The design is checked. This line is missed: open it, and it names the rows that move it.' } : met ? MET : { at: ['#b-check'], say: f ? 'The motor has changed since its check. Press here to check it again.' : 'Press here, and each line of the contract is set against your motor.' };
  if (way === 'order' && order) return met ? { ...MET, say: 'Every line of the contract is met. Open one to see how it was worked out.' } : done ? { at: ['#card .lines'], say: 'You have delivered this contract. The next one waits under Contracts.' } : null;
  if (way === 'part' && done) return { at: ['#props'], say: 'This batch is delivered. You can still change the motor and deliver again: the better score counts.' };
  if (way === 'part' && order && met) return { at: ['#props'], say: 'Every line is met. A change here can still save weight, cost or days. Check it again after that.' };
  if (way === 'make' && done) return { at: ['#making .choice', '#making'], say: 'This batch is delivered. Another way to make it counts when you deliver again.' };
  if (way === 'make') return { at: ['#making .choice', '#making'], say: 'Choose here how each step is done. Each way has its price, its days and its risk.' };
  if (way === 'cost') return { at: ['#bill', '#plan'], say: 'What one motor costs, the largest row first. Each row leads to the choice that sets it.' };
  if (way === 'inside') return { at: ['#v-studio'], say: 'Choose here what the motor shows, then press Play under the picture.' };
  if (way === 'range') {
    if (!order) return { at: ['#b-fire'], say: 'Nothing is at stake here. Fire it and watch the gauges.' };
    if (!fresh) return { at: ['#call-warn', '#b-fire'], say: f ? 'This motor has changed since its check. Go back and check it before you deliver.' : 'This motor is not checked yet. You can fire it, but check it before you deliver.' };
    if (red) return { at: ['#call-warn', '#b-fire'], say: 'It misses a line of the contract. You can fire it, but the customer will not take it.' };
    return done ? { at: ['#b-fire', '#b-replay', '#b-batch'], say: 'This batch is delivered. You can fire the motor again and watch it.' } : { at: ['#call input', '#b-fire', '#b-batch'], say: 'Every line is met. Make your call, fire the first motor, then deliver the batch.' };
  }
  return null;
}
