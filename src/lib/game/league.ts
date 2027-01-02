// The weekly table of the companies: the rules, without a page and without a server. The page and the service (service/) both run this file, so both count alike.
// A week runs from Monday to Sunday, UTC. Its seven contracts are the contracts of the day, the same for everyone. The best five results count, so two days may be missed. A new week starts empty.
import { weekOf } from './company.ts';
import { CHOICES, idOf, readDesign, toContract, type Order } from './contract.ts';
import { PROOFS } from './make.ts';
import type { MotorDesign } from './motor.ts';
import { codeFor, dailyOf, readCode, type Level } from './orders.ts';
import { scoreOf, weighed, type ScoreLine } from './score.ts';

/** `SHOWN`: so many rows the service sends, and so many stand on the page. A company further down sees its own row below them. */
export const COUNTED = 5, MOST = 100 * COUNTED, SHOWN = { sent: 200, seen: 50 }, KEPT_WEEKS = 5;
const dayAt = (t: number) => new Date(t).toISOString().slice(0, 10), DAY = 864e5;
/** The seven dates of a week, from its Monday. */
export const daysOf = (week: string): string[] => Array.from({ length: 7 }, (_, i) => dayAt(Date.parse(week) + i * DAY));
/** The Monday on which the week is over, as a time. */
export const endOf = (week: string) => Date.parse(week) + 7 * DAY;
/** The Mondays of the weeks that are over and still kept, the last one first. */
export const pastWeeks = (now: number): string[] => Array.from({ length: KEPT_WEEKS - 1 }, (_, i) => dayAt(Date.parse(weekOf(dayAt(now))) - 7 * (i + 1) * DAY));
export interface Slot { date: string; level: Level; seed: number; code: string; open: boolean }
/** The seven contracts of a week. One opens on its own day, and stays open until the week is over. */
export const slotsOf = (week: string, now: number): Slot[] => daysOf(week).map((date) => { const { level, seed } = dailyOf(date); return { date, level, seed, code: codeFor(level, seed), open: Date.parse(date) <= now && now < endOf(week) }; });
/** The contract of this week, the next or the last one that a code stands for, open or not, or null. The clock of a player can be wrong and a motor can come late, so a motor is told apart from one that never belonged here. */
export function slotNear(code: unknown, now: number): Slot | null { const c = typeof code === 'string' ? readCode(code) : null, week = Date.parse(weekOf(dayAt(now))); return c ? ([0, 7, -7].flatMap((d) => slotsOf(dayAt(week + d * DAY), now)).find((s) => s.level === c.level && s.seed === c.seed) ?? null) : null; }
/** The same, if it is open now. */
export const slotFor = (code: unknown, now: number): Slot | null => { const s = slotNear(code, now); return s?.open ? s : null; };

/** Is every material and the propellant on the lists here? readDesign takes the usual one for a name that it does not know, and the table would count another motor. A page that is newer than the service can send such a name. */
export const listed = (v: unknown): boolean => { const d = readDesign(v); return !!d && ['caseMat', ...Object.keys(CHOICES)].every((k) => { const is = (v as Record<string, unknown>)[k]; return is === undefined || is === d[k as keyof MotorDesign]; }) && (['front', 'plug'] as const).every((k) => { const is = (v as Record<string, unknown>)[k] as { kind?: unknown } | undefined; return is === undefined || (!!d[k] && (k === 'plug' || is?.kind === d.front!.kind)); }); }; // a front that is not known here is not read as a dome in silence
/** The motor as the order allows it, or null if it is none or has something that a contract does not allow, such as a propellant with other values. */
export function motorFor(o: Order, v: unknown): MotorDesign | null { const d = readDesign(v); return d && listed(v) && PROOFS.some((p) => p.factor === (d.make?.proof ?? 0)) && idOf(toContract(d, o).design) === idOf(d) ? d : null; }
/** Points on the table: the four lines against the rival, 0 to 100 with one decimal. The call is left out, because nobody but the player's own browser saw it. */
export const worth = (lines: ScoreLine[]) => Math.round(10 * weighed(lines)) / 10;
/** The points of a design, worked out from nothing. 0 if it misses a line or the batch is sent back. */
export function judge(o: Order, d: MotorDesign): number { const s = scoreOf(o, d, null); return s.state === 'accepted' ? worth(s.lines) : 0; }
/** The points of a week out of those of its days. */
export const sumOf = (days: readonly (number | null)[]) => Math.round(10 * days.filter((p): p is number => p !== null).sort((a, b) => b - a).slice(0, COUNTED).reduce((a, b) => a + b, 0)) / 10;

/** A company on the table. `tag`: tells the player's own row from the others. `at`: when its points were last raised. */
export interface Row { tag: string; name: string; mark: unknown; days: (number | null)[]; at: number }
export interface Place extends Row { place: number; points: number }
/** The rows in their order. With the same points the one that had them first stands first, and both have the same place. */
export function placed(rows: readonly Row[]): Place[] {
  const all = rows.map((r) => ({ ...r, points: sumOf(r.days), place: 0 })).filter((r) => r.points > 0).sort((a, b) => b.points - a.points || a.at - b.at || (a.tag < b.tag ? -1 : 1));
  all.forEach((r, i) => { r.place = i && all[i - 1].points === r.points ? all[i - 1].place : i + 1; }); return all;
}
/** A row as everyone sees it. When its points came is nobody's business. */
export type Shown = Omit<Place, 'at'>;
/** What the service answers when it is asked for the table. `last`: the first three of the week before. `before`: the weeks that are over and that somebody has points in, the last one first; only the table of this week says so. */
export interface Table { week: string; ends: number; count: number; rows: Shown[]; before?: string[]; last: { week: string; rows: Pick<Place, 'place' | 'name' | 'mark' | 'points' | 'tag'>[] } | null }
/** A company of the table that has the game open now, with its place of this week; 0 without points yet. `count`: everyone who has the game open, by name or not. */
export interface Here { tag: string; name: string; mark: unknown; place: number; points: number }
export interface Present { count: number; companies: number; rows: Here[] }
/** The motors of a company in a week that is over, for everyone who wants to look at them. `day`: 0 for Monday. `design`: as it was sent, so the page reads it like any other design from outside. */
export interface Visit { week: string; tag: string; name: string; mark: unknown; place: number; points: number; motors: { day: number; points: number; design: unknown }[] }
/** What it answers to a result. `points`: of this motor. `best`: of this contract so far. */
export interface Told { points: number; best: number; total: number; place: number; count: number }
/** The status of a refusal says what becomes of a motor. 400: it will never be taken. Any other, or no answer at all: not now, so the page keeps the motor and sends it again. The first pages of the table keep it only for 429 and from 500 on, so the service says "not now" with one of these. */
export const NEVER = 400, LATER = 503;
