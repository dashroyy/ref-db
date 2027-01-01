// The words by which a small group of players hears of each other: who is just ahead on the weekly table, when the week ends, and what goes into a chat with a link. Pure: no page, no store, no clock.
// Nothing here is sent by the game. The page has asked for the table anyway, and the lines for a chat go only as far as the player pastes them.
//
//   sayGap(rows, tag)          where the company stands against the next one: "Blue Anvil is 20.4 points ahead of you."
//   tableRow(t, tag, joined)   the row of the weekly table among the contracts of today: one line, and what stands at its end
//   sayWeekEnd(ends, now, at)  how long the week runs, and what Monday brings. In the last two days it says that everyone starts again
//   seenOf(t, tag)            what the page remembers of the table: who was ahead of the company
//   sayPassed(rows, was, tag)  on the next visit: “Blue Anvil has passed you: 4.2 points.” '' if nobody has
//   sayLastWeek(t, tag)        on the first visit of a new week: the place in the one before, and its first three
//   givesAway(...)             before a link gives others a motor that still counts this week
//   linkIn(text)               the part of a pasted text that opens something in the game: a duel, a motor or a curve
//   motorText(...)             a shared motor for a chat, with the link that opens it
//   firstHint(level, done)     for somebody whose first contract of all came with a link, and is a hard one
import { sayLeft } from './home.ts';
import { nth } from './flyoff.ts';
import { slotFor, type Shown, type Table } from './league.ts';

const pts = (v: number) => v.toFixed(1), DAY = 864e5, points = (v: number) => `${pts(v)} ${pts(v) === '1.0' ? 'point' : 'points'}`;
/** A name at the end of a sentence: one such as “Tarn Co.” brings its own full stop. */
const stop = (name: string) => (name.endsWith('.') ? name : `${name}.`);
type Rows = readonly Pick<Shown, 'tag' | 'name' | 'points' | 'place'>[];
/** The company against its neighbour: the next one above it, or for the first one the next below. '' while it has no points, or stands alone. Of several that share its place, one is named. */
export function sayGap(rows: Rows, tag: string): string {
  const own = tag ? rows.find((r) => r.tag === tag) : undefined; if (!own) return ''; const level = rows.find((r) => r.tag !== tag && r.place === own.place); if (level) return `You share place ${own.place} with ${stop(level.name)}`;
  const up = rows.filter((r) => r.place < own.place).pop(); if (up) return `${up.name} is ${points(up.points - own.points)} ahead of you.`; const down = rows.find((r) => r.place > own.place); return down ? `You are ${points(own.points - down.points)} ahead of ${stop(down.name)}` : '';
}
/** `about`: the line under the name of the row. `state`: what stands at its end. Without an answer of the service (`t` null) it says only what the table is. */
export function tableRow(t: Pick<Table, 'rows' | 'count'> | null, tag: string, joined: boolean): { about: string; state: string } {
  const what = 'The same seven contracts for every company, one each day.', own = joined ? t?.rows.find((r) => r.tag === tag) : undefined, top = t?.rows[0], state = !joined ? 'Not joined' : own ? `Place ${own.place} of ${t!.count}` : t ? 'No points yet' : 'Joined';
  return { state, about: !t ? what : own ? (sayGap(t.rows, tag) || 'No other company has points yet this week.') : top ? `${what} ${t.count === 1 ? `${top.name} has` : `${t.count} companies have points, and ${top.name} leads with`} ${points(top.points)}.` : `${what} Nobody has points yet this week.` };
}
/** `head`: beside the name of the table. `more`: in the last two days of the week, for whoever has just come: that the week is nearly over is no loss, because all begin again together. `at`: the end in the words of the player's own clock, '' where that is the same as UTC. */
export function sayWeekEnd(ends: number, now: number, at = ''): { head: string; more: string } {
  const left = Math.max(0, ends - now); return { head: `This week ends in ${sayLeft(left)}`, more: left > 2 * DAY ? '' : `On Monday at 00:00 UTC${at ? ` (${at} on your clock)` : ''} a new week begins. Everyone starts again from nothing, and its first contract is an easy one. The points and the motors of this week stay to be looked at.` };
}
/** The end of the week on the player's own clock: "Monday 03:00", or '' where it is that of UTC. `zone`: for the tests. */
export function onClock(ends: number, zone?: string): string { const say = (timeZone?: string) => new Date(ends).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone }).replace(',', ''), own = say(zone); return own === say('UTC') ? '' : own; }
/** What the page remembers of the table, in this browser only: the week, and the tags of the companies with more points than the player's own. `ahead` is null while the company has no points: then nobody can pass it. */
export interface Seen { week: string; ahead: string[] | null }
export function seenOf(t: { week: string; rows: Rows }, tag: string): Seen { const own = tag ? t.rows.find((r) => r.tag === tag) : undefined; return { week: t.week, ahead: own ? t.rows.filter((r) => r.points > own.points).map((r) => r.tag) : null }; }
/** From a store that anybody can have changed. */
export function readSeen(v: unknown): Seen | null { const o = (v ?? {}) as Partial<Seen>; return typeof o.week === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.week) ? { week: o.week, ahead: Array.isArray(o.ahead) ? o.ahead.filter((t) => typeof t === 'string').slice(0, 200) : null } : null; }
/** Who is ahead now and was not at the last visit, in two short lines. Who stood level and delivered again has passed too. A company that is new on the table is told like any other. */
export function sayPassed(rows: Rows, was: Seen, tag: string): string {
  const own = tag ? rows.find((r) => r.tag === tag) : undefined, before = was.ahead; if (!own || !before) return ''; const past = rows.filter((r) => r.points > own.points && !before.includes(r.tag)), near = past.at(-1); if (!near) return '';
  const by = points(near.points - own.points); return `${past.length === 1 ? `${near.name} has passed you: ${by}.` : `${past.length} companies have passed you. The next one is ${near.name}: ${by}.`}\nYou are in place ${own.place} of ${rows.length} this week.`;
}
/** The most that fits on one line of a phone. */
const LINE = 60;
/** `t`: the table of the week that is over. `count` 0: not known, because only its first three came. Names that do not fit on the line are left out, the third before the second: the whole table is under This week. '' for who had no points, and for who was alone. */
export function sayLastWeek(t: { rows: Rows; count: number }, tag: string): string {
  const own = tag ? t.rows.find((r) => r.tag === tag) : undefined; if (!own || t.rows.length < 2) return ''; const all = t.rows.filter((r) => r.place <= 3).slice(0, 3).map((r) => `${r.place} ${r.tag === tag ? 'you' : r.name}`); while (all.length > 1 && all.join(', ').length > LINE) all.pop();
  return `You finished ${nth(own.place)}${t.count ? ` of ${t.count}` : ''} last week. A new week has begun.\n${all.join(', ')}`;
}
/** What a link with this motor gives away, or '' when nothing is at stake: `codes` are the contracts that it is for, `flies` says that it is the player's entry in the fly-off of this week. The choice stays the player's: the page asks once, and does it. */
export const givesAway = (codes: readonly string[], flies: boolean, now: number): string => { const c = codes.some((q) => slotFor(q, now)); return c || flies ? `${c ? 'This motor is for a contract of this week’s table' : 'This motor is in this week’s fly-off'}. With the link you give it to others before Sunday is over.` : ''; };
/** A link for a duel, a motor or a curve somewhere in a pasted text, as the address takes it ("#duel=…"), or '' if there is none. The code of a contract is read elsewhere (readCode in orders.ts). */
export const linkIn = (text: string): string => /#(?:duel|d|curve)=[\w-]+/.exec(String(text).slice(0, 20_000))?.[0] ?? '';
/** `push`, `weight`: as they stand on the card of the motor. */
export const motorText = (m: { name: string; company: string; push: string; weight: string }, link: string) => `${m.name}, a rocket motor by ${m.company}: total push ${m.push}, ${m.weight}. Open a copy in Rocket Engineer Simulator and make it better:\n${link}`;
/** Said with a contract that came by a link, to somebody who has delivered nothing yet. '' for an easy one. */
export const firstHint = (level: number, done: number): string => (done || level < 2 ? '' : `It is of level ${level}, which is hard for a first motor. “All contracts” has an easy one to begin with, and this one waits here for you.`);
