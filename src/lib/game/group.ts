// The words by which a small group of players hears of each other: who is just ahead on the weekly table, when the week ends, and what goes into a chat with a link. Pure: no page, no store, no clock.
// Nothing here is sent by the game. The page has asked for the table anyway, and the lines for a chat go only as far as the player pastes them.
//
//   sayGap(rows, tag)          where the company stands against the next one: "Blue Anvil is 20.4 points ahead of you."
//   tableRow(t, tag, joined)   the row of the weekly table among the contracts of today: one line, and what stands at its end
//   sayWeekEnd(ends, now, at)  how long the week runs, and what Monday brings. In the last two days it says that everyone starts again
//   linkIn(text)               the part of a pasted text that opens something in the game: a duel, a motor or a curve
//   motorText(...)             a shared motor for a chat, with the link that opens it
//   firstHint(level, done)     for somebody whose first contract of all came with a link, and is a hard one
import { sayLeft } from './home.ts';
import type { Shown, Table } from './league.ts';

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
/** A link for a duel, a motor or a curve somewhere in a pasted text, as the address takes it ("#duel=…"), or '' if there is none. The code of a contract is read elsewhere (readCode in orders.ts). */
export const linkIn = (text: string): string => /#(?:duel|d|curve)=[\w-]+/.exec(String(text).slice(0, 20_000))?.[0] ?? '';
/** `push`, `weight`: as they stand on the card of the motor. */
export const motorText = (m: { name: string; company: string; push: string; weight: string }, link: string) => `${m.name}, a rocket motor by ${m.company}: total push ${m.push}, ${m.weight}. Open a copy in Rocket Engineer Simulator and make it better:\n${link}`;
/** Said with a contract that came by a link, to somebody who has delivered nothing yet. '' for an easy one. */
export const firstHint = (level: number, done: number): string => (done || level < 2 ? '' : `It is of level ${level}, which is hard for a first motor. “All contracts” has an easy one to begin with, and this one waits here for you.`);
