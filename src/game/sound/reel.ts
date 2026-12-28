// What is heard of the film of the making: it says itself when something sounds (lib/game/filmcues.ts), and here that is sorted. What goes on is a machine of the hall (MACHINES in hall.ts, under 'film.' and
// its name) until its "-off" or the end of its scene; the rest are things that sound once (THINGS in things.ts, under the same kind of name). A film that stands still is silent, and so is what a jump leaves behind.
import type { FilmCue } from '../../lib/game/filmcues.ts';
import { MACHINES } from './hall.ts';

/** What it has to know of the film (hall/film/film.ts). `once`: one scene alone, for a station that has just been opened, has no name and no sounds of its own. */
export interface Reel { readonly running: boolean; readonly paused: boolean; readonly over: boolean; readonly i: number; readonly t: number; readonly shots: readonly { name: string }[] }
const JUMP = 0.35; // s: more than the film can go on in one picture
export function makeReel(film: () => Reel) {
  let on = '', of = -1, at = 0, cuts = 0; const story = (f: Reel) => (f.running || f.over) && !!f.shots[0]?.name;
  return {
    /** The film asks for a sound: returns the thing to be played once, or nothing. */
    asks(name: FilmCue): string { const f = film(); if (!story(f)) return ''; const row = `film.${name}`; if (Object.hasOwn(MACHINES, row)) { on = row; of = f.i; return ''; } if (name.endsWith('-off')) on = ''; return row; },
    /** Which machine is heard now. `works`: the one that works in the hall when no film runs. */
    machine(works: string): string { const f = film(); return f.paused ? '' : !story(f) ? works : f.running && f.i === of ? on : ''; },
    /** What is looked at: with another answer, all that sounds once is ended. In the film that is not the next scene, but a pause and a jump. */
    seat(station: string): string { const f = film(); if (!story(f)) return station; if (f.t < at - 0.01 || f.t > at + JUMP) cuts++; at = f.t; return `film ${cuts}${f.paused ? ' stands' : ''}`; },
  };
}
