// The career of a player: the best result of every order, the rank that they add up to, and the run of daily orders. Pure: the
// page keeps the text under CAREER_KEY and gives it back to readCareer, which takes anything and never throws.

import { versionOf } from './desk.ts';
import { GENERATOR } from './orders.ts';
import { MEDALS, type Medal, type Score } from './score.ts';
import type { Order } from './contract.ts';

export const CAREER_KEY = 'refdb-motor-career', PAGE = 'https://rocketengdatabase.com/game/';
/** The best result of one order. `when`: ISO time in UTC. `daily`: the date, if it was the daily order of that day. `v`: the version of the orders at that time, or none for version 1. */
export interface Done { code: string; title: string; customer: string; level: number; total: number; medal: Medal; when: string; daily?: string; v?: number }
/** `streak`: daily orders delivered on their own day, one day after another. `last` is the date of the last one, '' if there was none. */
export interface Career { done: Done[]; streak: { n: number; best: number; last: string } }
export const newCareer = (): Career => ({ done: [], streak: { n: 0, best: 0, last: '' } });

/** The UTC date of a moment, as YYYY-MM-DD: the date of the daily order. */
export const dayOf = (t: Date | number = Date.now()) => new Date(t).toISOString().slice(0, 10);
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && dayOf(Date.parse(v)) === v, before = (day: string) => dayOf(Date.parse(day) - 864e5);
/** The result of a score, to keep. Null if the customer did not take the batch. `daily`: the date of the daily order that it was. */
export function resultOf(o: Order, s: Score, when: Date | number = Date.now(), daily?: string): Done | null {
  return s.state === 'accepted' && s.medal ? { code: o.code, title: o.title, customer: o.customer, level: o.level, total: s.total, medal: s.medal, when: new Date(when).toISOString(), ...(daily ? { daily } : {}), v: GENERATOR } : null;
}
/** Was this result won against the order as it is now? A medal from an earlier version stays, but that order had other lines and another rival, so its points say nothing about the bid of today. */
export const holds = (r: Done) => versionOf(r) === GENERATOR;
/** The best result of an order in words, for its card. */
export const sayBest = (r: Done) => `${holds(r) ? 'Your best' : 'On an earlier version of this order'}: ${r.total}, ${MEDALS.find((m) => m.key === r.medal)!.name.toLowerCase()}`;
/** Adds a result. An order counts once, with its best total. A daily order counts for the streak only if it was delivered on its own day. A last day in the future comes from a wrong clock, and the streak starts again. */
export function record(c: Career, r: Done): Career {
  const old = c.done.find((q) => q.code === r.code), best = !old || r.total > old.total || (r.total === old.total && versionOf(r) > versionOf(old)) ? { ...r, ...(old?.daily && !r.daily ? { daily: old.daily } : {}) } : r.daily && !old.daily ? { ...old, daily: r.daily } : old, done = old ? c.done.map((q) => (q === old ? best : q)) : [...c.done, best], s = c.streak;
  if (!r.daily || r.when.slice(0, 10) !== r.daily || r.daily === s.last) return { ...c, done }; const n = s.last === before(r.daily) ? s.n + 1 : 1; return { ...c, done, streak: { n, best: Math.max(s.best, n), last: r.daily } };
}
/** The streak as it stands on a date: it lives until a whole day has passed without a daily order. */
export const streakOn = (c: Career, day = dayOf()) => (c.streak.last === day || c.streak.last === before(day) ? c.streak.n : 0);

/** Ranks, by the number of orders at silver or better. */
export const RANKS = [{ name: 'Apprentice', from: 0 }, { name: 'Engineer', from: 3 }, { name: 'Senior engineer', from: 10 }, { name: 'Principal engineer', from: 25 }, { name: 'Chief engineer', from: 50 }];
export function rankOf(c: Career): { name: string; index: number; count: number; next: { name: string; from: number; left: number } | null } {
  const count = c.done.filter((r) => r.medal !== 'bronze').length, index = RANKS.filter((r) => count >= r.from).length - 1, up = RANKS[index + 1]; return { name: RANKS[index].name, index, count, next: up ? { ...up, left: up.from - count } : null };
}

/** The career out of what was stored. Whatever is not a career, or not a result, is left out. */
export function readCareer(text: string | null | undefined): Career {
  let v: unknown; try { v = JSON.parse(text ?? ''); } catch { return newCareer(); } if (!v || typeof v !== 'object') return newCareer();
  const o = v as Record<string, unknown>, s = (o.streak && typeof o.streak === 'object' ? o.streak : {}) as Record<string, unknown>, whole = (q: unknown) => (typeof q === 'number' && Number.isFinite(q) && q > 0 ? Math.min(1e5, Math.floor(q)) : 0), word = (q: unknown, n: number) => (typeof q === 'string' ? q.slice(0, n) : '');
  let c = newCareer(); for (const q of Array.isArray(o.done) ? (o.done as unknown[]).slice(0, 5000) : []) {
    if (!q || typeof q !== 'object') continue; const r = q as Record<string, unknown>, code = word(r.code, 12), total = Number(r.total), medal = MEDALS.find((m) => m.key === r.medal)?.key, when = Date.parse(word(r.when, 40));
    if (!/^[0-3]-[0-9a-z]{1,5}$/.test(code) || typeof r.total !== 'number' || !(total >= 0 && total <= 100) || !medal || c.done.some((d) => d.code === code)) continue;
    c = { ...c, done: [...c.done, { code, title: word(r.title, 80), customer: word(r.customer, 40), level: +code[0], total: Math.round(total), medal, when: new Date(Number.isFinite(when) ? when : 0).toISOString(), ...(isDay(r.daily) ? { daily: r.daily } : {}), ...(versionOf(r) > 1 ? { v: versionOf(r) } : {}) }] };
  }
  const last = isDay(s.last) ? s.last : '', n = last ? Math.max(1, whole(s.n)) : 0; return { ...c, streak: { n, best: Math.max(n, whole(s.best)), last } };
}

const bar = (points: number) => { const n = Math.max(0, Math.min(5, Math.round(points / 20))); return '■'.repeat(n) + '□'.repeat(5 - n); };
export const linkTo = (code: string) => `${PAGE}#c=${code}`;
/** Three lines to share: what it was, how it went, and a link to the same order. A full bar beside "Motors lost" would say the opposite of what it means, so that line is called reliability here. */
export const shareText = (r: Done, s: Pick<Score, 'lines'>) => [`${r.daily ? `Daily motor of ${r.daily}` : 'Rocket motor'}: ${r.title}. ${MEDALS.find((m) => m.key === r.medal)!.name}, ${r.total} of 100`, s.lines.map((l) => `${l.key === 'reliability' ? 'Reliability' : l.name} ${bar(l.points)}`).join('  '), linkTo(r.code)].join('\n');
