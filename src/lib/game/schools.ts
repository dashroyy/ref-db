// The three schools of the game point to each other: the lessons of Learn, the chapters of Guide and the contracts of the campaign. Lesson 5 teaches exactly what campaign 1 asks, and neither named the other.
//
//   PRACTISE            the lesson that teaches the one decision of each phase of the campaign (decided.ts), where there is one
//   practiceOf(mission) that lesson with its number, for “Practise first” on the card of a contract of the campaign
//   customerOf(key)     the contract of the campaign that asks what a lesson teaches, for “Now for a customer” at the end of the lesson
//   mapOf(done)         the nine decisions of the campaign with their lessons, and which are done: the head of Learn
// No page in here.
import { DECISIONS } from './decided.ts';
import { LESSONS, type Lesson } from './lessons.ts';
import { MISSIONS, type Mission } from './missions.ts';

/** By the key of the phase ('' is the last contract). The joint of the closure (phase `feature`) has no lesson of its own yet. */
export const PRACTISE: Record<string, string> = { select: 'metal', motor: 'port', size: 'seam', verify: 'hot', detail: 'exponent', make: 'notool', spec: 'checks', '': 'whole' };
/** GAME: about how long a lesson takes, in minutes, for the words of the key. */
export const MINUTES = 3;
export interface Practice { lesson: Lesson; n: number; says: string }
export function practiceOf(m: Pick<Mission, 'phase'>): Practice | null { const i = LESSONS.findIndex((l) => l.key === PRACTISE[m.phase]); return i < 0 ? null : { lesson: LESSONS[i], n: i + 1, says: `lesson ${i + 1}, ${LESSONS[i].title} (about ${MINUTES} minutes)` }; }
/** The first contract of the campaign that turns on what this lesson teaches. */
export const customerOf = (key: string): Mission | null => MISSIONS.find((m) => PRACTISE[m.phase] === key) ?? null;
export interface Stop { m: Mission; what: string; lesson: Lesson | null; n: number; done: boolean }
/** `done`: the keys of the lessons that are done. */
export const mapOf = (done: readonly string[]): Stop[] => MISSIONS.map((m) => { const p = practiceOf(m); return { m, what: DECISIONS[m.phase].what, lesson: p?.lesson ?? null, n: p?.n ?? 0, done: !!p && done.includes(p.lesson.key) }; });
/** The names of the two events by which a page of another part is asked for, so that no part needs the other's hooks: the lesson by its key, and the campaign. The page (looktest.ts) listens. */
export const ASK_LESSON = 'refdb-lesson', ASK_CAMPAIGN = 'refdb-campaign';
/** The same for Settings, “Save a copy”: where the page says that the company is kept in this browser only, it leads to the way to keep it. */
export const ASK_COPY = 'refdb-copy', KEPT_SAYS = { where: 'Career, books and machines are kept in this browser only.', key: 'Settings has “Save a copy”', why: 'one file to keep, or to carry to another device.' };
/** The same for a sample motor of the range, by its key: 'cracked' (six cracks in the charge) or 'weld' (a flaw that the inspection missed). They teach a flaw by fire, and nobody was sent to them. */
export const ASK_SAMPLE = 'refdb-sample', SAMPLES = { cracked: { see: 'See what a crack in the charge does', key: 'fire the cracked sample' }, weld: { see: 'See what a missed flaw in the case does', key: 'fire the sample with the weld flaw' } } as const, AT_STAKE = 'Nothing is at stake.';
