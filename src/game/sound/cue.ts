// The small sounds of the page: any part of it can ask for one by name, and nothing happens until there is somebody to play it.
import { detent } from '../../lib/game/acoustics.ts';
export type Cue = 'tab' | 'step' | 'stop' | 'pass' | 'fail' | 'lock' | 'good' | 'short' | 'burst' | 'burned' | 'undelivered' | 'accepted' | 'returned' | 'medal' | 'award' | 'egg' | 'shared' | 'liked' | 'ready';
/** What the newer ones are for: `award` an achievement is earned, `egg` a surprise is found, `shared` a design has gone to the community, `liked` a like was given, `ready` a file to print is ready. */
/** `pan`: −1 left, 1 right. `many`: how many of the same kind follow each other in this show. */
export interface CueHow { pan?: number; many?: number; wait?: number }
/** Moments of play that ask for a sound and have no voice yet. The page names them where they happen, and they stay silent until a voice is made: then the name moves up into `Cue`.
 * `met-first` the first “Every line is met” of a contract, `money-in` and `money-out` the result of a batch, `bought` and `sold` a machine, `rank-up` a rank gained or the company grown, `goal` the goal of a lesson met, `copied` a link copied, `answered` the decision of a campaign contract. */
export type Wanted = 'met-first' | 'money-in' | 'money-out' | 'bought' | 'sold' | 'rank-up' | 'goal' | 'copied' | 'answered';
export const WANTED: Wanted[] = ['met-first', 'money-in', 'money-out', 'bought', 'sold', 'rank-up', 'goal', 'copied', 'answered'];
/** Two of them took the place of a check that passes, which has a voice: until they have their own they sound as that did, so that no moment is quieter than it was. */
export const STAND_IN: Partial<Record<Wanted, Cue>> = { 'met-first': 'pass', goal: 'pass' };
let player: ((c: Cue | Wanted, how: CueHow) => void) | null = null;
export const cue = (c: Cue | Wanted, how: CueHow = {}) => player?.(c, how), cuesTo = (f: typeof player) => { player = f; };
/** A size that is dragged: it clicks at its steps and stops at its ends. `id` tells one slider from another. */
let hand = '', last = 0; export const feel = (id: string, value: number, min: number, max: number, step: number) => { const was = id === hand ? last : value; hand = id; last = value; const c = detent(was, value, min, max, step); if (c) cue(c); };
