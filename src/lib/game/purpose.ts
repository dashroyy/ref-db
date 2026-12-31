// What a shared motor answers: a contract, or the class of a weekly fly-off. A card of the community carries it, so that a design can be compared with others that answer the same thing, and a copy opens where it belongs.
// The page (src/game/community.ts) and the service (service/src/community.ts) both read these rules. Pure.
//   readPurpose(v)              a purpose out of anything: the code of a contract ("c-3", "2-0k3f9"), or "f-" and the Monday of a fly-off ("f-2027-01-04"). '' for a free design and for anything else
//   purposeFor(codes, d, now)   what the motor on the bench is for: the contract that it lies on, or the fly-off whose class it has: that of this week, else that of the week before
//   waitsUntil(p, now)          a motor for a fly-off that still runs is shared only once its week is over, like a motor for a contract of the running week: nobody is given a motor that can still be entered
//   sayPurpose(p, title)        the line on a card
//   flownFor(p, d)              how the motor flies in the fly-off that it names: worked out by whoever looks at the card, never sent
// Nothing here says how good an answer is: the points of a contract and the height of a flight are worked out on the device, from the design alone, as every number of a card is.
import { sayWeek, weekOf } from './company.ts';
import { check, classOf, endOf, motorFor, weekAt, weekBefore } from './flyoff.ts';
import type { MotorDesign } from './motor.ts';
import { codeFor, readCode } from './orders.ts';

const FLY = /^f-(\d{4}-\d\d-\d\d)$/;
/** The Monday of the fly-off that a purpose names, or '' if it names none. */
export const flyWeek = (p: string): string => { const day = FLY.exec(p)?.[1] ?? ''; return day && Number.isFinite(Date.parse(day)) && weekOf(day) === day ? day : ''; };
/** The purpose that names the fly-off of a week. */
export const flyPurpose = (week: string) => `f-${week}`;
/** A purpose out of anything. A contract is named by its code in its one spelling; a fly-off by its Monday. '' for none, and for whatever is neither. */
export function readPurpose(v: unknown): string { if (typeof v !== 'string' || v.length > 16) return ''; if (flyWeek(v)) return v; const c = /^[0-3cx]-[0-9a-z]{1,5}$/.test(v) ? readCode(v) : null; return c && codeFor(c.level, c.seed) === v ? v : ''; }
/** What the motor on the bench is for. `codes`: the contracts that it lies on (the one on the bench, or those on the desk with this same motor). A motor of the sandbox that has the diameter of this week's fly-off class, and nothing that a contract
 *  does not allow, is for that fly-off, and waits (waitsUntil). One that has the class of the week before is for that one, which is over: so a motor that waited is shared on Monday as what it was built for. */
export function purposeFor(codes: readonly string[], d: MotorDesign, now: number): string { const code = codes.map(readPurpose).find(Boolean); if (code) return code; const week = weekAt(now), last = weekBefore(week); return motorFor(classOf(week), d) ? flyPurpose(week) : motorFor(classOf(last), d) ? flyPurpose(last) : ''; }
/** From when a motor with this purpose can be shared, ms: the Monday after its fly-off, 00:00 UTC. 0: now. A contract has its own wait (heldUntil of community.ts). */
export const waitsUntil = (p: string, now: number): number => { const week = flyWeek(p); return week && endOf(week) > now ? endOf(week) : 0; };
export const FLY_HELD_SAYS = 'You can share this motor from Monday, when the fly-off is over.';
/** May a design be shared with this purpose? A fly-off must be over, and the motor must be one of its class; a contract needs no more than its code. The service asks this, so that no card names a fly-off that its motor could never have entered. */
export const mayAnswer = (p: string, d: MotorDesign, now: number): boolean => { const week = flyWeek(p); return week ? endOf(week) <= now && !!motorFor(classOf(week), d) : !!readPurpose(p); };
/** The line on a card. `title`: of the contract, if the page knows it. `now`: so that the fly-off of the running week is called that. */
export function sayPurpose(p: string, title = '', now = 0): string { const week = flyWeek(p); return week ? `For ${now && weekAt(now) === week ? 'this week’s fly-off' : `the fly-off of ${sayWeek(week)}`}: ${classOf(week).od} mm class` : p ? `For contract ${p}${title ? `: ${title}` : ''}` : ''; }
/** How the motor flies in the fly-off that its card names, or null if the card names none. `fits`: it may be entered there. `top`: the height, m. `fail`: the moment its motor fails in that week's flight, s, or 0. About 150 ms of work. */
export function flownFor(p: string, d: MotorDesign): { fits: boolean; top: number; fail: number } | null { const week = flyWeek(p); if (!week) return null; const seen = check(classOf(week), d); return { fits: seen.fits && !!seen.flight, top: seen.flight?.top ?? 0, fail: seen.flight?.fail ?? 0 }; }
