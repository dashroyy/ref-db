// The small sounds of the page: any part of it can ask for one by name, and nothing happens until there is somebody to play it.
import { detent } from '../../lib/game/acoustics.ts';
export type Cue = 'tab' | 'step' | 'stop' | 'pass' | 'fail' | 'lock' | 'good' | 'short' | 'burst' | 'burned' | 'undelivered' | 'accepted' | 'returned' | 'medal' | 'award' | 'egg' | 'shared' | 'liked' | 'ready';
/** What the newer ones are for: `award` an achievement is earned, `egg` a surprise is found, `shared` a design has gone to the community, `liked` a like was given, `ready` a file to print is ready. */
/** `pan`: −1 left, 1 right. `many`: how many of the same kind follow each other in this show. */
export interface CueHow { pan?: number; many?: number; wait?: number }
let player: ((c: Cue, how: CueHow) => void) | null = null;
export const cue = (c: Cue, how: CueHow = {}) => player?.(c, how), cuesTo = (f: typeof player) => { player = f; };
/** A size that is dragged: it clicks at its steps and stops at its ends. `id` tells one slider from another. */
let hand = '', last = 0; export const feel = (id: string, value: number, min: number, max: number, step: number) => { const was = id === hand ? last : value; hand = id; last = value; const c = detent(was, value, min, max, step); if (c) cue(c); };
