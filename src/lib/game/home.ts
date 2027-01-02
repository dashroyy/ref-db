// The home pages of the contract board (src/game/board.ts): which page an older name leads to, what a row says of an order before it is opened, what waits under "More" for a new company,
// where a company stands on its page "Company", and the campaign's total against the chief engineers with the letter that closes it. Pure: no page and no store.
//
//   placeOf(to)                 the four pages of the board, and where the eight older names lead now: nothing that a player had is gone
//   weighsMost(weights)         "Above all: delivery, 45%": the one line of a row that says what the contract is about
//   begunApart(codes, rows, career)  the begun contracts that no other row of the page shows
//   folded(career)              "More" stays folded until three contracts are delivered
//   CHIEFS, sumOf(career)       the nine offers of the chief engineers in points, and the player's total against them
//   closingOf(sum)              the letter at the end of the campaign, by how it ended
//   goalOf(career, day)         the one next goal of a company
//   partsOf(stand)              one line for each part of the page "Company": where the player stands there

import { rankOf, streakOn, type Career } from './career.ts';
import { stagesOf } from './campaign.ts';
import { CAPITAL, pounds, weekOf } from './company.ts';
import { slotNear } from './league.ts';
import { MISSIONS, missionOf } from './missions.ts';
import { BRIEFS, CUSTOMERS, briefOf, codeFor, dailyOf, type CustomerKey } from './orders.ts';
import { KEYS, type LineKey } from './score.ts';
import { MACHINES } from './workshop.ts';

// ---- the pages ----

/** The pages of the board, and the parts of the page "Company". Each part is a row that opens. */
export type Page = 'contracts' | 'campaign' | 'company' | 'community';
export type Part = 'career' | 'awards' | 'accounts' | 'workshop' | 'week';
export const PARTS: { key: Part; name: string }[] = [{ key: 'career', name: 'Career' }, { key: 'awards', name: 'Achievements' }, { key: 'accounts', name: 'Accounts' }, { key: 'workshop', name: 'Workshop' }, { key: 'week', name: 'This week' }];
/** Where a name leads. The older ones (Career, Accounts, Workshop, This week, Online now) were pages of their own: they are parts of "Company" now, and who is online is a line of "Community". */
export function placeOf(to: string, community = true): { page: Page; part?: Part; online?: true } {
  if (to === 'contracts' || to === 'campaign' || to === 'company') return { page: to }; if (to === 'community') return community ? { page: 'community' } : { page: 'company' };
  if (to === 'online') return community ? { page: 'community', online: true } : { page: 'company', part: 'week' }; return PARTS.some((p) => p.key === to) ? { page: 'company', part: to as Part } : { page: 'contracts' };
}

// ---- the rows of the contracts ----

/** The line that counts most, for the row of a contract, in the words of its card ("Above all, the earliest delivery"): "Above all: delivery, 45%". Of two that count the same, the first. */
const MOST: Record<LineKey, string> = { mass: 'weight', cost: 'cost', days: 'delivery', reliability: 'few failures' };
export function weighsMost(w: Record<LineKey, number>): string { const k = KEYS.reduce((a, b) => (w[b] > w[a] ? b : a)); return `Above all: ${MOST[k]}, ${w[k]}%`; }
/** GAME: after so many delivered contracts the rest of the board is laid open: special contracts, the duel, the puzzle of the day, the box for a code. */
export const MORE_AFTER = 3;
export const folded = (c: Career) => c.done.length < MORE_AFTER;
/** What is left of a span of time, in words: "4 days 8 h", "3 h 12 min", "7 min". */
export const sayLeft = (ms: number) => { const m = Math.max(0, Math.ceil(ms / 6e4)), d = Math.floor(m / 1440), hrs = Math.floor((m % 1440) / 60); return d ? `${d} ${d === 1 ? 'day' : 'days'} ${hrs} h` : hrs ? `${hrs} h ${m % 60} min` : `${m} min`; };

/** The contracts that the player has begun (`codes`, the one on the bench first) and that no row of the page shows (`rows`): a contract of the day, or an offer, whose day is over. They go away when they are delivered: from then on they stand under Career. One that was sent back is still open, and the nine have their own page. */
export const begunApart = (codes: readonly string[], rows: readonly string[], c: Career) => [...new Set(codes)].filter((k) => !rows.includes(k) && !missionOf(k) && !c.done.some((r) => r.code === k));
/** What a begun contract was on the board, over its title: "Contract of the day, 1 Jan. Counts this week", as long as the weekly table still takes it. '' for an offer. */
export const wasDaily = (code: string, now: number): string => { const s = slotNear(code, now); return s ? `Contract of the day, ${new Date(s.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}${s.open ? '. Counts this week' : ''}` : ''; };

// ---- the campaign against the chief engineers ----

/** What the motor of each chief engineer is worth as an offer, in points: before a call, and with no motor lost. Worked out once (pointsFor(order, chiefOf(mission)) in campaign.ts takes a second or two
 * for all nine, too long for a page that opens), and held to that by tests/game-home.test.ts. */
export const CHIEFS: Record<string, number> = { 'c-1': 66, 'c-2': 71, 'c-3': 69, 'c-4': 63, 'c-5': 70, 'c-6': 68, 'c-7': 67, 'c-8': 74, 'c-9': 67 };
/** `yours`: the best scores of the delivered contracts together, of `of`. `chiefs`: their nine offers together. `ahead`: the contracts on which the player has more points than the chief engineer. `all`: nine delivered. */
export interface Sum { yours: number; of: number; chiefs: number; delivered: number; ahead: string[]; all: boolean; beaten: boolean }
export function sumOf(c: Career): Sum {
  const won = stagesOf(c).filter((s) => s.done), ahead = won.filter((s) => s.done!.total > (CHIEFS[s.m.code] ?? Infinity)).map((s) => s.m.code);
  return { yours: won.reduce((a, s) => a + s.done!.total, 0), of: 100 * MISSIONS.length, chiefs: MISSIONS.reduce((a, m) => a + (CHIEFS[m.code] ?? 0), 0), delivered: won.length, ahead, all: won.length === MISSIONS.length, beaten: ahead.length === MISSIONS.length };
}
/** The total in one line, for the page of the campaign. */
export const saySum = (s: Sum) => `${s.yours} of ${s.of} points${s.all ? '' : ` from ${s.delivered} of ${MISSIONS.length} contracts`}. The chief engineers’ nine motors: ${s.chiefs}.`;
/** How the motors of the chief engineers are counted, said once under the total. */
export const CHIEFS_SAY = 'A chief engineer’s motor is counted as it was offered, without the points of a call. Each of the nine is sound, and none is the best there is.', AHEAD_SAY = 'A ✓ marks a contract on which you have more points.';
const COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
/** The letter that closes the campaign: who writes, what they say, and the goal of a second pass. It reads the totals, so it is another letter when the player comes back with better motors. */
export function closingOf(s: Sum): { head: string; text: string[]; from: string; goal: string } {
  const k = s.ahead.length, gap = s.chiefs - s.yours, head = s.beaten ? 'Nine contracts, and every one ahead of ours' : 'Nine contracts, nine customers';
  const first = 'Nine customers have each taken a batch from you. We drew a motor for every one of those contracts ourselves, so we have read your nine with some care.';
  const sums = `Your nine come to ${s.yours} points, ours to ${s.chiefs}${gap > 0 ? '' : gap < 0 ? `: you are ${-gap} ahead on the whole` : ': level, to the point'}.`;
  const each = s.beaten ? 'On all nine your motor is the better offer. We have nothing to add, which is rare in this office.' : k ? `On ${COUNT[k]} of the nine your motor is the better offer, and we have looked at ${k === 1 ? 'that one' : 'those'} twice.` : 'On none of the nine is your motor ahead of ours yet. Most of us began like that.';
  const last = s.beaten ? 'The contracts stay open, and each keeps your best score. There is still room above every one of them.' : 'Ours are sound, and none is the best there is: each can be beaten. Every contract can be taken again, and it keeps your best score.';
  return { head, text: [first, `${sums} ${each}`, last], from: 'The chief engineers', goal: s.beaten ? 'You are ahead of the chief engineer on every contract.' : `The second pass: get ahead of the chief engineer on every contract. ${k} of ${MISSIONS.length} so far.` };
}

// ---- where a company stands ----

/** The next goal of a company: one sentence, and one key. `go`: the first contract, the next one of the campaign, the contract of the day, a contract of the campaign to take again, or the offers. `key`: the code of that contract. */
export interface Goal { text: string; button: string; go: 'first' | 'campaign' | 'daily' | 'chiefs' | 'offers'; key?: string }
const whoOf = (key: string) => CUSTOMERS[key as CustomerKey]?.name ?? 'a customer';
export function goalOf(c: Career, day: string): Goal {
  if (!c.done.length) return { text: 'The first contract is the same for everyone, and it is an easy one.', button: 'Start the first contract', go: 'first' };
  const next = stagesOf(c).find((s) => s.next), begun = c.done.some((r) => MISSIONS.some((m) => m.code === r.code));
  if (next) return { text: `${begun ? 'Next in the campaign' : 'The campaign comes next'}: ${next.m.n} of ${MISSIONS.length}, “${next.m.order.title}”, for ${whoOf(next.m.order.customer)}.`, button: begun ? 'Next in the campaign' : 'Begin the campaign', go: 'campaign', key: next.m.code };
  if (!c.done.some((r) => r.daily === day)) { const q = dailyOf(day); return { text: `Today’s contract is still open: level ${q.level}, for ${whoOf(BRIEFS[briefOf(q.level, q.seed)].customer)}.`, button: 'Today’s contract', go: 'daily', key: codeFor(q.level, q.seed) }; }
  const s = sumOf(c), open = MISSIONS.find((m) => !s.ahead.includes(m.code)); if (open) return { text: `The chief engineers are still ahead on ${MISSIONS.length - s.ahead.length} of the ${MISSIONS.length} contracts of the campaign.`, button: 'Take one again', go: 'chiefs', key: open.code };
  const r = rankOf(c).next; return { text: r ? `${r.left} more ${r.left === 1 ? 'contract' : 'contracts'} at silver or better, and your rank is ${r.name.toLowerCase()}.` : 'There are four offers on the board, and new ones when you deliver one of them.', button: 'See the offers', go: 'offers' };
}

/** What the page "Company" knows when it is drawn. `cash`: the money in hand, £. `owned`: the keys of the machines. `held`, `awards`: achievements held, and how many there are. `flyEnds`: when the fly-off of the week ends, ms, or 0 without one.
 * `flew`: the height of the motor that is entered, m, or null. `now`: ms. */
export interface Stand { career: Career; day: string; cash: number; owned: readonly string[]; held: number; awards: number; flyEnds: number; flew: number | null; now: number }
/** One line for each part: where the player stands there. They are the rows of the page, and each opens to its part. */
export function partsOf(v: Stand): { key: Part; name: string; line: string }[] {
  const c = v.career, n = c.done.length, run = streakOn(c, v.day), monday = weekOf(v.day), days = c.done.filter((q) => q.daily && weekOf(q.daily) === monday).length, buy = MACHINES.filter((m) => !v.owned.includes(m.key) && (!m.needs || v.owned.includes(m.needs))).sort((a, b) => a.price - b.price)[0];
  const shop = !buy ? `All ${MACHINES.length} machines are yours.` : v.cash >= buy.price ? `${v.owned.length ? `${v.owned.length} of ${MACHINES.length} machines. ` : ''}There is money for ${v.owned.length ? 'the next one' : 'a first machine'}: ${buy.name.toLowerCase()}, ${pounds(buy.price)}.` : `${v.owned.length ? `${v.owned.length} of ${MACHINES.length} machines. ` : ''}${pounds(Math.max(0, v.cash))} of ${pounds(buy.price)} for ${v.owned.length ? 'the next one' : 'a first machine'}.`;
  const line: Record<Part, string> = {
    career: n ? `${n} finished ${n === 1 ? 'contract' : 'contracts'}, each to take again.${run > 1 ? ` ${run} days in a row.` : ''}` : 'No contract is finished yet.', awards: `${v.held} of ${v.awards}.`,
    accounts: n || v.cash !== CAPITAL ? `${pounds(v.cash)} in hand.${v.cash < 0 ? ' You can go on, or start again.' : ''}` : `You start with ${pounds(CAPITAL)}.`, workshop: shop,
    week: `${days} of 7 contracts of the day delivered.${v.flyEnds > v.now ? ` The fly-off ends in ${sayLeft(v.flyEnds - v.now)}${v.flew === null ? '' : `: you are in with ${Math.round(v.flew).toLocaleString('en-GB')} m`}.` : ''}`,
  };
  return PARTS.map((p) => ({ ...p, line: line[p.key] }));
}
