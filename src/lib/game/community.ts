// What players share with each other: motors of their own design, under the name and the logo of their company. No chat, and no free text but names.
// The page (src/game/community.ts) and the service (service/src/community.ts) both read these rules, so that neither can take the other's word. Pure.
//
//   Codes    codeOf(design): the motor as a short text, without the words on its case. readShared(code): the motor again, every value held in its range, or null. shareBody(...): all that is sent
//   Cards    readCard, readListing: what the service says, out of anything. What a newer service adds is left out, and a card with something wrong in it is left out whole
//   Order    ranked(rows, sort, now): newest, most liked, this week, for a fly-off that is over. bestOf(rows, now): the design of the week that is over
//   Wait     heldUntil(codes, now): a motor for a contract of the running week is shared only once that week is over
//   Limits   A_DAY, over(): how much one browser, one address and everyone together may do in a day. hiddenBy(reports). dropped(rows, most): what goes when the shelf is full
//   Credit   builtOn(c), afterOf(c): whose motor a copy began as. readCredits, withCredit, creditOf: how a browser keeps that with a motor
//   Here     readMine, withId: what this browser has shared, liked, built on and reported

import { weekOf } from './company.ts';
import { idOf } from './contract.ts';
import { endOf, slotsOf } from './league.ts';
import { linkOf, readLink } from './link.ts';
import { readMark, type Mark } from './mark.ts';
import type { MotorDesign } from './motor.ts';
import { cleanName } from './naming.ts';
import { readPurpose } from './purpose.ts';

/** GAME: the longest name of a shared motor, in characters; the longest code of a design, in signs (a motor with a drawn port and a drawn nozzle has about 1,500); cards on one page; pages that can be turned. */
export const MOST_NAME = 24, MOST_CODE = 4000, PAGE = 24, PAGES = 10;
/** GAME: how many designs the service keeps. When one more comes, the oldest without a like goes. */
export const MOST_KEPT = 3000;
/** GAME: a design is hidden when this many browsers have reported it, each from another address. */
export const REPORTS = 3;
const DAY = 864e5, ID = /^[0-9a-z]{6,16}$/, dayAt = (t: number) => new Date(t).toISOString().slice(0, 10);
export const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);

// ---- the code of a design ----

/** The motor without the words that its maker wrote on the case and without their name for a propellant of their own: a shared motor has one name, and that goes through the filter of names. */
export const bareOf = (d: MotorDesign): MotorDesign => { const { name: _n, mixName: _m, ...bare } = d; return bare; };
/** A motor as a text of letters, digits, - and _. About 700 signs. */
export const codeOf = (d: MotorDesign): string => linkOf(bareOf(d)).slice(3);
/** What a code holds before it is read as a motor, or null: for the service, which has to see whether the page knows a material that it does not. */
export function rawOf(code: unknown): unknown { if (typeof code !== 'string' || !code || code.length > MOST_CODE || !/^[\w-]+$/.test(code)) return null; try { const s = atob(code.replace(/-/g, '+').replace(/_/g, '/')); return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, (c) => c.charCodeAt(0)))); } catch { return null; } }
const read = new Map<string, MotorDesign | null>();
/** The motor in a code, with every value held in its range, or null. Whatever the code says beyond a motor is not read. The last few hundred are remembered, because a card is drawn more than once. */
export function readShared(code: unknown): MotorDesign | null {
  if (typeof code !== 'string' || !code || code.length > MOST_CODE || !/^[\w-]+$/.test(code)) return null; const had = read.get(code); if (had !== undefined) return had;
  const d = readLink(`#d=${code}`) ?? null, out = d && bareOf(d); if (read.size >= 400) read.delete(read.keys().next().value!); read.set(code, out); return out;
}

/** What goes to the service when a motor is shared: the motor, its name, and the name and the logo of the company. Nothing else of the player or of the game. `key`: the random secret of this browser, so that only it can take the motor back.
 *  `after`: the motor that this one was built on, by its id alone: the service reads its name from its own books. `table`: the key of the company on the weekly table, if it has joined, because there its name is its own.
 *  `purpose`: what the motor answers, a contract or a fly-off (purpose.ts); a free design sends none. */
export const shareBody = (key: string, name: string, company: { name: string; mark: unknown }, d: MotorDesign, after: Credit | null = null, table = '', purpose = '') => ({ token: key, name: cleanName(name, MOST_NAME), company: cleanName(company.name), mark: readMark(company.mark), code: codeOf(d), ...(after ? { after: after.id } : {}), ...(table ? { table } : {}), ...(readPurpose(purpose) ? { for: purpose } : {}) });

/** A motor that is on the bench for a contract of the running week cannot be shared yet: nobody is given a motor whose points still count, as with the firings of other companies, which can be watched only once their week is over.
 *  `codes`: the contracts that this motor is for: the one on the bench, or those on the desk whose design is this same motor. Returns the Monday, 00:00 UTC, from which it can be shared, or 0 if it can be shared now.
 *  The sandbox, the campaign and the contracts of earlier weeks have no such wait. */
export function heldUntil(codes: readonly string[], now: number): number { const week = weekOf(dayAt(now)), running = new Set(slotsOf(week, now).map((s) => s.code)); return codes.some((c) => running.has(c)) ? endOf(week) : 0; }
export const HELD_SAYS = 'You can share this motor from Monday, when its contract’s week is over.';

// ---- what the service says ----

/** Whose motor a copy began as. */
export interface Credit { id: string; name: string; company: string }
/** One shared motor. `at`: when it was shared, ms. `built`: how many browsers have opened a copy. `hidden`: only its maker is told so. `for`: what it answers, a contract or a fly-off (purpose.ts); a free design, and every card of an older service, has none. */
export interface Card { id: string; name: string; company: string; mark: Mark; code: string; likes: number; built: number; at: number; after?: Credit; hidden?: true; for?: string }
/** One page of cards. `week`: the Monday of this week. `best`: the design of the week that is over. */
export interface Listing { week: string; best: Card | null; rows: Card[]; more: boolean }
/** `fly`: the motors that were shared for a fly-off, once its week was over: the last week first. */
export type Sort = 'new' | 'liked' | 'week' | 'fly';
export const SORTS: [Sort, string][] = [['new', 'Newest'], ['liked', 'Most liked'], ['week', 'This week'], ['fly', 'Fly-off']];
const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), 1e15) : 0);
export function readCredit(v: unknown): Credit | null { const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, name = cleanName(o.name, MOST_NAME), company = cleanName(o.company); return isId(o.id) && name && company ? { id: o.id, name, company } : null; }
/** A card out of anything. Every text is cut to its length and stays text; the logo and the motor go through their own readers. Null if it has no name, no company or no motor. */
export function readCard(v: unknown): Card | null {
  if (!v || typeof v !== 'object') return null; const o = v as Record<string, unknown>, name = cleanName(o.name, MOST_NAME), company = cleanName(o.company), after = readCredit(o.after);
  if (!isId(o.id) || !name || !company || !readShared(o.code)) return null;
  return { id: o.id, name, company, mark: readMark(o.mark), code: o.code as string, likes: count(o.likes), built: count(o.built), at: count(o.at), ...(after ? { after } : {}), ...(o.hidden === true ? { hidden: true } : {}), ...(readPurpose(o.for) ? { for: o.for as string } : {}) };
}
/** A page of cards out of anything, or null if it is none. A card twice is one. */
export function readListing(v: unknown): Listing | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>; if (!Array.isArray(o.rows)) return null; const seen = new Set<string>();
  const rows = o.rows.slice(0, 200).flatMap((r) => { const c = readCard(r); if (!c || seen.has(c.id)) return []; seen.add(c.id); return [c]; });
  return { week: typeof o.week === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.week) ? o.week : '', best: readCard(o.best), rows, more: o.more === true };
}

// ---- the order of the cards ----

type Placed = Pick<Card, 'id' | 'likes' | 'at'>;
const later = (a: string, b: string) => (a > b ? -1 : a < b ? 1 : 0);
/** Newest first. Two of the same moment stand by their ids, so that a page never deals them twice. */
export const byNewest = (a: Placed, b: Placed) => b.at - a.at || later(a.id, b.id);
/** Most likes first, and of two with as many the newer one: it has had less time to be seen. */
export const byLikes = (a: Placed, b: Placed) => b.likes - a.likes || byNewest(a, b);
/** When this week began: Monday 00:00 UTC, as for the weekly table. */
export const weekStart = (now: number) => Date.parse(weekOf(dayAt(now)));
/** The cards in the order of a page. "This week": those shared since Monday, the most liked first. */
export function ranked<T extends Placed>(rows: readonly T[], sort: Sort, now: number): T[] { const from = weekStart(now); return sort === 'new' || sort === 'fly' ? [...rows].sort(byNewest) : sort === 'liked' ? [...rows].sort(byLikes) : rows.filter((r) => r.at >= from).sort(byLikes); }
/** The design of the week: the most liked of those that were shared in the last full week, Monday to Sunday (UTC). Of two with as many likes the one that was shared first. Without a like there is none. */
export function bestOf<T extends Placed>(rows: readonly T[], now: number): T | null { const to = weekStart(now), from = to - 7 * DAY; return rows.filter((r) => r.at >= from && r.at < to && r.likes > 0).sort((a, b) => b.likes - a.likes || a.at - b.at || later(b.id, a.id))[0] ?? null; }

// ---- limits ----

/** GAME: how often something may be done in a day (UTC): from one address, and by everyone together; a share also by one browser. The address is what counts, because a browser can call itself a new one at any time.
 *  "All" keeps a flood from many addresses away from the limits of the free plan, which the weekly table shares. */
export const A_DAY = { share: { browser: 6, line: 40, all: 500 }, like: { line: 150, all: 3000 }, copy: { line: 100, all: 2000 }, report: { line: 10, all: 300 }, join: { line: 40, all: 2500 } } as const; // `join`: a company that is new on the weekly table. The same books count it
export type Deed = keyof typeof A_DAY;
/** Who has done it too often today, or '' if it may be done once more. `done`: how often each has done it today. */
export const over = (what: Deed, done: { browser?: number; line: number; all: number }): '' | 'browser' | 'line' | 'all' => { const m: { browser?: number; line: number; all: number } = A_DAY[what]; return m.browser !== undefined && (done.browser ?? 0) >= m.browser ? 'browser' : done.line >= m.line ? 'line' : done.all >= m.all ? 'all' : ''; };
/** Hidden after reports: three browsers, each from another address. Three browsers of one household are one report, or one person could hide what they do not like. */
export const hiddenBy = (reports: readonly { key: string; line: string }[]) => new Set(reports.map((r) => r.key)).size >= REPORTS && new Set(reports.map((r) => r.line)).size >= REPORTS;
/** What goes when there are more than `most`: those without a like first, the oldest of them first; then the least liked, the oldest first. `keep`: the one that has just come stays. */
export function dropped<T extends Placed>(rows: readonly T[], most = MOST_KEPT, keep = ''): T[] { const n = rows.length - most; return n > 0 ? rows.filter((r) => r.id !== keep).sort((a, b) => a.likes - b.likes || a.at - b.at || later(b.id, a.id)).slice(0, n) : []; }

// ---- whose motor a copy began as ----

/** On the bench, above a copy. */
export const builtOn = (c: Credit) => `Built on ${c.name} by ${c.company}`;
/** On the card of a copy that was shared. */
export const afterOf = (c: Credit) => `after ${c.name} by ${c.company}`;
/** The text of a motor for the shelf, whatever its name and paint: paint cools a case (heat.ts), but a motor that somebody else has painted is no new motor. Motors that were shared before paint counted keep the text that they had. */
export const shelfId = (d: MotorDesign): string => { const { paint: _, ...bare } = d; return idOf(bare); };
/** One short text for one motor: a sum over shelfId (FNV-1a). Two motors with one sum are rare, and harmless here. */
export const motorKey = (d: MotorDesign): string => { const s = shelfId(d); let n = 0x811c9dc5; for (let i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 0x01000193) >>> 0; return n.toString(36).padStart(7, '0'); };
/** The credits that a browser keeps, each with the key of its motor. `now`: those of the motors on the benches, the one in the sandbox and those of the contracts: such an entry moves on with every change of its motor.
 *  `kept`: those of designs that were saved, which stay until newer ones push them out. The newest last. */
export interface Credits { now: [key: string, c: Credit][]; kept: [key: string, c: Credit][] }
export const CREDITS_KEY = 'refdb-motor-after', MOST_CREDITS = 40, MOST_BENCHES = 12;
const pairOf = (v: unknown): [string, Credit] | null => { const c = Array.isArray(v) ? readCredit(v[1]) : null; return c && typeof (v as unknown[])[0] === 'string' && /^[0-9a-z]{7}$/.test((v as string[])[0]) ? [(v as string[])[0], c] : null; };
export function readCredits(text: string | null): Credits { let o: Record<string, unknown> = {}; try { o = JSON.parse(text ?? '{}') ?? {}; } catch { /* as if there were none */ } const list = (v: unknown, most: number) => (Array.isArray(v) ? v : []).flatMap((q) => { const p = pairOf(q); return p ? [p] : []; }).slice(-most); return { now: list(o.now, MOST_BENCHES), kept: list(o.kept, MOST_CREDITS) }; }
/** The credit of a motor: that of a bench, or of a saved design that is the same motor. */
export const creditOf = (all: Credits, key: string): Credit | null => (all.now.find((p) => p[0] === key) ?? all.kept.find((p) => p[0] === key))?.[1] ?? null;
/** The motor on a bench has this credit now, or none. `was`: the key that this motor had before it was changed: that entry has moved on to this one. `keep`: the design was saved, so its credit stays for the day when it comes back to a bench. */
export function withCredit(all: Credits, key: string, c: Credit | null, was = '', keep = false): Credits {
  const now = all.now.filter((p) => p[0] !== key && p[0] !== was); return { now: (c ? [...now, [key, c] as [string, Credit]] : now).slice(-MOST_BENCHES), kept: c && keep ? [...all.kept.filter((p) => p[0] !== key), [key, c] as [string, Credit]].slice(-MOST_CREDITS) : all.kept };
}

// ---- this browser ----

/** What a browser keeps of the community. `key`: a random secret that makes its designs and its likes its own, 32 signs, or '' before the first one. The lists hold ids, the newest last. `praised`: what it has ever liked, so that a like
 *  which is taken back and given again counts once. `likes`, `copies`: the most that its own designs have had, so that the achievements hear only of what is new. */
export interface Mine { key: string; shared: string[]; liked: string[]; built: string[]; reported: string[]; praised: string[]; likes: number; copies: number }
export const MINE_KEY = 'refdb-motor-community', MOST_MINE = 300;
export function readMine(text: string | null): Mine {
  let o: Record<string, unknown> = {}; try { o = JSON.parse(text ?? '{}') ?? {}; } catch { /* as if there were nothing */ } const ids = (v: unknown) => [...new Set((Array.isArray(v) ? v : []).filter(isId))].slice(-MOST_MINE);
  return { key: typeof o.key === 'string' && /^[0-9a-f]{32}$/.test(o.key) ? o.key : '', shared: ids(o.shared), liked: ids(o.liked), built: ids(o.built), reported: ids(o.reported), praised: ids(o.praised), likes: count(o.likes), copies: count(o.copies) };
}
/** A list with an id on it, or without it. */
export const withId = (list: readonly string[], id: string, on = true): string[] => (on ? [...list.filter((v) => v !== id), id].slice(-MOST_MINE) : list.filter((v) => v !== id));
/** How long ago, in plain words. */
export function sayAge(at: number, now: number): string { const days = Math.floor(now / DAY) - Math.floor(at / DAY); return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 14 ? `${days} days ago` : days < 70 ? `${Math.floor(days / 7)} weeks ago` : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
