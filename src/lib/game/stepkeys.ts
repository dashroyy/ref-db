// The − and + keys beside a size, by touch: how fast a held key runs, and when a row says that a key can be held. Pure.
// A press is one step of the row. A held key repeats, and the longer it is held the more steps each repeat takes, so that a size 55 steps away is a hold of about two seconds and not 55 presses.

/** How many steps one repeat takes, after the key has been held for `ms`. */
export const stepsAt = (ms: number) => (ms < 900 ? 1 : ms < 1800 ? 2 : ms < 2800 ? 5 : 10);
/** After this many presses in a row on one size, the row says that there is a quicker way. */
export const TAPS_BEFORE_HINT = 4;
export const HOLD_SAYS = 'Far to go? Hold − or + and it runs on. Or tap the number and type it.';
/** Does the row say it? Not to a player who has held a key before. */
export const sayHold = (tapsInRow: number, hasHeld: boolean) => !hasHeld && tapsInRow >= TAPS_BEFORE_HINT;
/** How far a key held for `ms` has moved, in steps, with a repeat every `every` ms after the first `wait` ms: for the test of the pace. */
export function stepsHeld(ms: number, wait = 380, every = 90): number { let n = 1; for (let t = wait; t <= ms; t += every) n += stepsAt(t); return n; }
