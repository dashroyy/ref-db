// The career of a player: the best result of every order, the rank that they add up to, and the run of daily orders. Pure: the
// page keeps the text under CAREER_KEY and gives it back to readCareer, which takes anything and never throws.

import { better, readMoney, sane, weekOf, type Best, type Money } from './company.ts';
import { versionOf } from './desk.ts';
import { versionNow } from './orders.ts';
import { MEDALS, type Medal, type Score } from './score.ts';
import type { Order } from './contract.ts';

export const CAREER_KEY = 'refdb-motor-career', PAGE = 'https://rocketengdatabase.com/game/';
/** The best result of one order. `when`: ISO time in UTC. `daily`: the date, if it was the daily order of that day. `v`: the version of the orders at that time, or none for version 1.
 * `money`: what the delivery came to that stands in the books. That is the best one since the books were opened, so its own total may be lower than an older best; results from before have none. `week`: the best result of a later week, if it was not the best of all. */
export interface Done { code: string; title: string; customer: string; level: number; total: number; medal: Medal; when: string; daily?: string; v?: number; money?: Money; week?: { total: number; medal: Medal; when: string } }
/** A batch that was sent back, of an order that no customer has taken since the books were opened. */
export interface Sent { code: string; title: string; customer: string; level: number; money: Money; v?: number }
/** `streak`: daily orders delivered on their own day, one day after another. `last` is the date of the last one, '' if there was none. `back` is there only while a batch that was sent back stands in the books.
 * `was`: the results of the running week from before a bankruptcy (bankruptcy.ts). They count in the list of that week, and for nothing else. */
export interface Career { done: Done[]; streak: { n: number; best: number; last: string }; back?: Sent[]; was?: Best[] }
export const newCareer = (): Career => ({ done: [], streak: { n: 0, best: 0, last: '' } });

/** The UTC date of a moment, as YYYY-MM-DD: the date of the daily order. */
export const dayOf = (t: Date | number = Date.now()) => new Date(t).toISOString().slice(0, 10);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && dayOf(Date.parse(v)) === v, before = (day: string) => dayOf(Date.parse(day) - 864e5);
/** The result of a score, to keep. Null if the customer did not take the batch. `daily`: the date of the daily order that it was. `money`: what it came to (moneyOf of company.ts). */
export function resultOf(o: Order, s: Score, when: Date | number = Date.now(), daily?: string, money?: Money): Done | null {
  return s.state === 'accepted' && s.medal ? { code: o.code, title: o.title, customer: o.customer, level: o.level, total: s.total, medal: s.medal, when: new Date(when).toISOString(), ...(daily ? { daily } : {}), v: versionNow(o.code), ...(money ? { money } : {}) } : null;
}
/** A batch that was sent back, for the books. It is no result: it has no points and no medal. */
export const sentOf = (o: Pick<Order, 'code' | 'title' | 'customer' | 'level'>, money: Money): Sent => ({ code: o.code, title: o.title, customer: o.customer, level: o.level, money, v: versionNow(o.code) });
/** The same order in the same version: what was drawn under a code before was another contract. The demonstration and the campaign are written by hand, so they stay the same ones. */
export const sameOrder = (a: { code: string; v?: unknown }, b: { code: string; v?: unknown }) => a.code === b.code && (!/^[1-4]-/.test(a.code) || versionOf(a) === versionOf(b));
/** Was this result won against the order as it is now? A medal from an earlier version stays, but that order had other lines and another rival, so its points say nothing about the bid of today. */
export const holds = (r: Done) => versionOf(r) === versionNow(r.code);
/** The best result of an order in words, for its card. */
export const sayBest = (r: Done) => `${holds(r) ? 'Your best' : 'On an earlier version of this contract'}: ${r.total}, ${MEDALS.find((m) => m.key === r.medal)!.name.toLowerCase()}`;
const rank = (m: Medal) => -MEDALS.findIndex((q) => q.key === m);
/** Adds a result. An order counts once, with its best total (at level 4: with its best medal, and then its best total). A daily order counts for the streak only if it was delivered on its own day. A last day in the future comes from a wrong clock, and the streak starts again.
 * In the books an order earns once: the best delivery that was taken. Every batch that was sent back stays in them with what it cost, also when the order is delivered after all: before version 8 that loss went with the delivery,
 * and a careless design that was sent again until a batch was taken earned more than a careful one. */
export function record(c0: Career, r: Done | Sent): Career {
  if (!('medal' in r)) return c0.back?.some((q) => sameOrder(q, r) && JSON.stringify(q.money) === JSON.stringify(r.money)) ? c0 /* the same batch, told twice */ : { ...c0, back: [...(c0.back ?? []), r] };
  const c = c0, old = c.done.find((q) => sameOrder(q, r)), up = !old || (/^4-/.test(r.code) && r.medal !== old.medal ? rank(r.medal) > rank(old.medal) /* at level 4 a lost motor keeps the medal down, so fewer points can be the better result */ : r.total > old.total || (r.total === old.total && versionOf(r) > versionOf(old))), top: Done = up ? { ...r, ...(old?.daily && !r.daily ? { daily: old.daily } : {}) } : r.daily && !old.daily ? { ...old, daily: r.daily } : old;
  const money = better(old?.money, r.money), paid = money === top.money ? top : { ...top, money }, week = (q: { when: string }) => weekOf(q.when.slice(0, 10)), late = !up && week(r) > week(old) && (!old.week || week(r) > week(old.week) || (week(r) === week(old.week) && r.total > old.week.total)); // a result of a later week that was not the best of all counts for its week
  const best = late ? { ...paid, week: { total: r.total, medal: r.medal, when: r.when } } : paid, done = old ? c.done.map((q) => (q === old ? best : q)) : [...c.done, best], s = c.streak;
  if (!r.daily || r.when.slice(0, 10) !== r.daily || r.daily === s.last) return { ...c, done }; const n = s.last === before(r.daily) ? s.n + 1 : 1; return { ...c, done, streak: { n, best: Math.max(s.best, n), last: r.daily } };
}
const withBack = ({ back: _, ...c }: Career, back: Sent[]): Career => (back.length ? { ...c, back } : c);
/** The streak as it stands on a date: it lives until a whole day has passed without a daily order. */
export const streakOn = (c: Career, day = dayOf()) => (c.streak.last === day || c.streak.last === before(day) ? c.streak.n : 0);

/** Ranks, by the number of orders at silver or better. */
export const RANKS = [{ name: 'Apprentice', from: 0 }, { name: 'Engineer', from: 3 }, { name: 'Senior engineer', from: 10 }, { name: 'Principal engineer', from: 25 }, { name: 'Chief engineer', from: 50 }];
export function rankOf(c: Career): { name: string; index: number; count: number; next: { name: string; from: number; left: number } | null } {
  const count = c.done.filter((r) => r.medal !== 'bronze').length, index = RANKS.filter((r) => count >= r.from).length - 1, up = RANKS[index + 1]; return { name: RANKS[index].name, index, count, next: up ? { ...up, left: up.from - count } : null };
}

/** A letter in front, as in c-3, is an order of the campaign. One that this page does not know yet stays too: a newer page may have written it. */
const CODE = /^[0-4a-z]-[0-9a-z]{1,5}$/, levelIn = (code: string) => +code[0] || 0, medalIn = (v: unknown) => MEDALS.find((m) => m.key === v)?.key;
/** The career out of what was stored. Whatever is not a career, or not a result, is left out. */
export function readCareer(text: string | null | undefined): Career {
  let v: unknown; try { v = JSON.parse(text ?? ''); } catch { return newCareer(); } if (!v || typeof v !== 'object') return newCareer();
  const o = v as Record<string, unknown>, s = (o.streak && typeof o.streak === 'object' ? o.streak : {}) as Record<string, unknown>, whole = (q: unknown) => (typeof q === 'number' && Number.isFinite(q) && q > 0 ? Math.min(1e5, Math.floor(q)) : 0), word = (q: unknown, n: number) => (typeof q === 'string' ? q.slice(0, n) : '');
  let c = newCareer(); for (const q of Array.isArray(o.done) ? (o.done as unknown[]).slice(0, 5000) : []) {
    if (!q || typeof q !== 'object') continue; const r = q as Record<string, unknown>, code = word(r.code, 12), total = Number(r.total), medal = medalIn(r.medal), when = Date.parse(word(r.when, 40)), money = readMoney(r.money), w = (r.week && typeof r.week === 'object' ? r.week : {}) as Record<string, unknown>, at = Date.parse(word(w.when, 40)), late = medalIn(w.medal);
    if (!CODE.test(code) || typeof r.total !== 'number' || !(total >= 0 && total <= 100) || !medal || c.done.some((d) => sameOrder(d, { code, v: r.v }))) continue;
    c = { ...c, done: [...c.done, { code, title: word(r.title, 80), customer: word(r.customer, 40), level: levelIn(code), total: Math.round(total), medal, when: new Date(sane(when) ? when : 0).toISOString(), ...(isDay(r.daily) ? { daily: r.daily } : {}), ...(versionOf(r) > 1 ? { v: versionOf(r) } : {}), ...(money?.taken ? { money } : {}), ...(late && sane(at) && typeof w.total === 'number' && w.total >= 0 && w.total <= 100 ? { week: { total: Math.round(w.total), medal: late, when: new Date(at).toISOString() } } : {}) }] };
  }
  const back: Sent[] = []; for (const q of Array.isArray(o.back) ? (o.back as unknown[]).slice(0, 5000) : []) { const r = (q && typeof q === 'object' ? q : {}) as Record<string, unknown>, code = word(r.code, 12), money = readMoney(r.money); if (CODE.test(code) && money && !money.taken && !back.some((b) => sameOrder(b, { code, v: r.v }) && JSON.stringify(b.money) === JSON.stringify(money))) back.push({ code, title: word(r.title, 80), customer: word(r.customer, 40), level: levelIn(code), money, ...(versionOf(r) > 1 ? { v: versionOf(r) } : {}) }); }
  const was: Best[] = (Array.isArray(o.was) ? (o.was as unknown[]).slice(0, 100) : []).flatMap((q) => { const r = (q && typeof q === 'object' ? q : {}) as Record<string, unknown>, code = word(r.code, 12), medal = medalIn(r.medal), when = Date.parse(word(r.when, 40)); return CODE.test(code) && medal && sane(when) && typeof r.total === 'number' && r.total >= 0 && r.total <= 100 ? [{ code, title: word(r.title, 80), customer: word(r.customer, 40), level: levelIn(code), total: Math.round(r.total), medal, when: new Date(when).toISOString() }] : []; });
  const last = isDay(s.last) ? s.last : '', n = last ? Math.max(1, whole(s.n)) : 0; return withBack({ ...c, ...(was.length ? { was } : {}), streak: { n, best: Math.max(n, whole(s.best)), last } }, back);
}

const bar = (points: number) => { const n = Math.max(0, Math.min(5, Math.round(points / 20))); return '■'.repeat(n) + '□'.repeat(5 - n); };
export const linkTo = (code: string) => `${PAGE}#c=${code}`;
/** Three lines to share: the game and what it was, how it went, and a link to the same order. They go into a chat, where many have never heard of the game: so its name stands first. The link stays the last thing, as readCode wants it of a pasted text. A full bar beside "Motors lost" would say the opposite of what it means, so that line is called reliability here.
 * `by`: the name of the company, if it has one. The player sends this text; the link in it never carries the name. `machines`: how many machines of its own workshop helped. */
export const shareText = (r: Done, s: Pick<Score, 'lines'>, by = '', machines = 0) => [`${by ? `${by}. ` : ''}Rocket Engineer Simulator${r.daily ? `, contract of the day, ${new Date(Date.parse(r.daily)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}` : ''}: ${r.title}. ${MEDALS.find((m) => m.key === r.medal)!.name}, ${r.total} of 100`, s.lines.map((l) => `${l.key === 'reliability' ? 'Reliability' : l.name} ${bar(l.points)}`).join('  '), ...(machines ? [`Made with ${machines === 1 ? 'a machine' : `${machines} machines`} of my own workshop`] : []), `Can you beat it? ${linkTo(r.code)}`].join('\n');
