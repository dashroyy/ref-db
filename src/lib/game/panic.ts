// What is heard of the panic at the siren (toon.ts): its moments, taken from the plan of each of them when the firing is made (crew.ts), and not from the picture. Nothing here makes a sound: people.ts asks for each one
// as the count passes it, and how they sound is in game/sound/things.ts, a row 'panic.' for each name. Whoever asked for less movement sees a calm walk, and that has none of them.
import type { Beat, Legs } from './toon.ts';

/** The list says how each one should sound: light, dry and small under the siren, and funny only to those who notice. */
export const PANIC_CUES = {
  jump: 'Somebody jumps up like a star: a quick breath in, and a small spring that goes up.', hang: 'They hang there a moment too long: a tiny whistle that falls.',
  legs: 'The legs whirl on the spot: a whirr with a fast, dry patter of soles, a third of a second. Asked for again for as long as they whirl.', zip: 'And off: a short zip.',
  squeak: 'Heels dug in, or round a bend on one leg: a rubber sole squeaks.', bonk: 'Two run into each other: one soft, hollow bonk.', dizzy: 'They sit there and wonder: a small tone that wobbles and sinks.',
  hat: 'A hat comes down, on the ground or on the head: a light, hollow tap, and a softer one after it.', hop: 'The hat hops in after its owner: one light tap for each hop.', papers: 'The papers of a clipboard fly up and drift down: a flutter that gets thinner.',
  creak: 'Two are stuck in one door, or one in a window: wood creaks, and the pitch goes up.', pop: 'And they are through: a cork.', knock: 'The door is shut: very fast knocking.', whoop: 'And somebody is pulled in: a very short whoop.',
} as const;
export type PanicCue = keyof typeof PANIC_CUES;
/** What the people on the range ask for: a step, the last door, the pack of one who flies off, or a moment of the panic. */
export type Heard = 'step' | 'door' | 'jet' | `panic.${PanicCue}`;
/** One moment: s before the ignition, below 0, and where, m. */
export interface Noise { t: number; cue: PanicCue; x: number; z: number }
/** None begins after this, s: the last two seconds belong to the siren and the horn, and a short one shall be over by then. */
export const LATEST = -2.4;
/** But a joke without its end is none: these three are the ends of theirs, and may come later, so that they are over one second before the ignition. */
export const ENDS: readonly PanicCue[] = ['pop', 'knock', 'whoop'], LAST_END = -1.3;
/** Whether there is still time for it. */
export const inTime = ({ t, cue }: Pick<Noise, 't' | 'cue'>) => t < (ENDS.includes(cue) ? LAST_END : LATEST);
/** How long the patter of the legs goes on for each time that it is asked for, s: three steps of the whirl. */
export const PATTER = 0.3125;
/** One stretch of a plan, as crew.ts lays them out. */
interface Stretch { a: number; b: number; act?: Beat['act']; way?: { n: number; v: Float64Array; manner?: string }; toon?: { first: boolean; legs?: Legs } }
/** What is heard of one of them, from when they stopped to when they are inside. */
export function heard(list: readonly Stretch[]): { t: number; cue: PanicCue }[] {
  const out: { t: number; cue: PanicCue }[] = []; let dives = 0; const say = (t: number, cue: PanicCue) => { out.push({ t, cue }); };
  list.forEach(({ a, b, act, way, toon }, i) => {
    if (way) { if (toon?.first) say(a, 'zip'); if (toon && way.v[way.n - 1] < 0.5) say(Math.max(a + 0.1, b - 0.32), 'squeak'); if (way.manner === 'yank') say(a, 'whoop'); if (list[i - 2]?.act === 'stuck') say(a, 'pop'); return; }
    if (act === 'star') { say(a, 'jump'); if (b - a > 0.4) say(a + 0.13, 'hang'); } else if (act === 'rev') for (let t = a; t < b - 0.05; t += PATTER) say(t, 'legs');
    else if (act === 'bonk') say(a, 'bonk'); else if (act === 'dazed') say(a + 0.06, 'dizzy'); else if (act === 'stuck') say(a, 'creak'); else if (act === 'hammer') say(a + 0.05, 'knock'); else if (act === 'dive') { dives++; if (dives === 2) say(a, 'creak'); else if (dives === 3) { say(a, 'pop'); say(a + 0.06, 'whoop'); } }
  }); return out;
}
