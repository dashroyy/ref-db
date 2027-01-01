// What a finger on the page of a phone means, and where a row has to lie so that the keyboard does not hide it. No page in here.
//
//   wantOf(dx, dy)    a finger on a slider: does it move the slider or the page
//   twice(a, b)       are these two taps one double tap
//   liftFor(...)      how far the page has to go up, px, so that a row stands over the keyboard with the line under it

/** GAME: how far a finger goes before it is known what it wants, px: about what a resting finger wavers. */
export const SWAY = 8;
/** From how far the finger has gone since it came down: 'slide', 'scroll', or null while it is not known yet. A swipe up the page that began on a slider of Settings set the volume from 100 to 35. A slanted way counts as the page's: a wrong scroll costs nothing. */
export const wantOf = (dx: number, dy: number): 'slide' | 'scroll' | null => (Math.hypot(dx, dy) < SWAY ? null : Math.abs(dx) > 1.4 * Math.abs(dy) ? 'slide' : 'scroll');

export interface Tap { x: number; y: number; when: number }
/** GAME: a second tap within a third of a second and a finger's breadth of the first. */
export const twice = (a: Tap | null, b: Tap): boolean => !!a && b.when - a.when < 340 && Math.hypot(b.x - a.x, b.y - a.y) < 32;

/** `row`: the row with its line, px from the top of the window. `top`: where what stays at the top of the page ends. `end`: where the keyboard begins, or the keys over it. A row that is higher than the room shows its upper end, with the box that is typed in. */
export const liftFor = (row: { top: number; bottom: number }, top: number, end: number): number => { const over = row.bottom + 8 - end; return over > 0 ? Math.max(0, Math.min(over, row.top - top - 4)) : row.top < top ? row.top - top - 4 : 0; };
