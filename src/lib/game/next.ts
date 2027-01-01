// What now? One line and one button for a player whose batch is delivered or sent back, and for one who comes back after some days. And what was good about a
// delivery for the company: the first medal, the first money earned, a customer who thinks more of it than before. Pure: the page says what it knows, and it opens
// what the answer names. Nothing here gives points or money, and nothing is locked: every other way stays open beside it.
//
//   afterBatch(q)            the step after the report of a batch
//   onReturn(q)              the line on a later day, or null on the same one
//   onBench(c, code, day)    the line and the step for a delivered contract that lies on the bench again
//   momentsOf(before, after) what a delivery changed in the career, the best news first
//   rankAhead(before, after) the next rank and the contracts still missing, when a delivery counted for it
//   medalAhead(total)        the next medal and the points still missing, for the line under the medal of a report
//   lessonOfLine(line), lessonOfLoss(causes)  the lesson about a line that is missed, or about what most motors of a batch were lost to
//   taughtOf(line, done)     that lesson, once it is done: its recipe goes under the line

import { stagesOf } from './campaign.ts';
import { dayOf, newCareer, rankOf, record, streakOn, type Career, type Done } from './career.ts';
import { CAPITAL, STANDINGS, booksOf, growthOf, netOf, pounds, sayMore, standingOf, weekOf, type Money } from './company.ts';
import { CONTRACT, type Order } from './contract.ts';
import { LESSONS, type Lesson } from './lessons.ts';
import type { Cause } from './make.ts';
import { MISSIONS, missionOf } from './missions.ts';
import { BRIEFS, CUSTOMERS, briefOf, codeFor, dailyOf, type CustomerKey } from './orders.ts';
import { rankGift, sayGift, sizeGift } from './gifts.ts';
import { MEDALS, medalFor, type Medal } from './score.ts';

/** What the button opens. `improve`: the design again. `campaign`: its page, where the next order lies open. `daily`, `offers`: the board. `lesson`: the lesson `key`. */
export interface Step { text: string; button: string; go: 'improve' | 'campaign' | 'daily' | 'offers' | 'lesson'; key?: string }

// ---- lessons ----
const LINES: Record<string, string> = { area: 'port', burst: 'hot', heat: 'insulation', ring: 'insulation', skin: 'insulation', nozzle: 'cone', port: 'loading', length: 'cluster', burnMin: 'endburner', boost: 'levels', sustain: 'levels' };
/** What a motor was lost to. A crack, a bad bond, a knock on a wound case and a closure have no lesson yet. */
export type Loss = Cause | 'short' | 'undelivered';
const LOSSES: Partial<Record<Loss, string>> = { flaw: 'seam', thin: 'hot', dome: 'hot', heat: 'insulation' };
const lessonAt = (key: string | undefined, done: string[]): Lesson | null => (key && !done.includes(key) ? (LESSONS.find((l) => l.key === key) ?? null) : null);
/** The lesson on a line of the order, or null if there is none or the player has done it. */
export const lessonOfLine = (line: string, done: string[] = []) => lessonAt(LINES[line], done);
/** The lesson on a line, once the player has done it: the contract then says its recipe under that line (`showed`), and does not send there a second time. */
export const taughtOf = (line: string, done: string[]) => { const l = lessonAt(LINES[line], []); return l?.showed && done.includes(l.key) ? l : null; };
/** The lesson on what most of the lost motors were lost to. */
export function lessonOfLoss(causes: Loss[], done: string[] = []) { const n = (c: Loss) => causes.filter((q) => q === c).length, most = [...new Set(causes)].sort((a, b) => n(b) - n(a))[0]; return lessonAt(LOSSES[most], done); }

// ---- the next step ----
const nameOf = (key: string) => CUSTOMERS[key as CustomerKey]?.name ?? 'a customer';
/** Today's order, as far as its code tells: that is there at once, and the order itself takes a moment to make. */
const today = (day: string) => { const q = dailyOf(day); return { code: codeFor(q.level, q.seed), level: q.level, who: nameOf(BRIEFS[briefOf(q.level, q.seed)].customer) }; };
const wonOn = (c: Career, day: string) => c.done.some((r) => r.daily === day);
const mission = (c: Career, first = 'Next in the campaign'): Step | null => { const s = stagesOf(c).find((q) => q.next); return !s ? null : { text: `${first}: ${s.m.n} of ${MISSIONS.length}, “${s.m.order.title}”, for ${nameOf(s.m.order.customer)}.`, button: 'Next in the campaign', go: 'campaign', key: s.m.code }; };
const daily = (c: Career, day: string): Step | null => { if (wonOn(c, day)) return null; const q = today(day), n = streakOn(c, day); return { text: `Today’s contract is still open: level ${q.level}, for ${q.who}.${n ? ` It would make ${n + 1} days in a row.` : ''}`, button: 'Today’s contract', go: 'daily', key: q.code }; };
/** When the campaign is over and today's order is delivered, the offers are left. The next rank gives them an aim. */
const offers = (c: Career): Step => { const r = rankOf(c).next; return { text: r ? `${r.left} more ${r.left === 1 ? 'contract' : 'contracts'} at silver or better, and your rank is ${r.name.toLowerCase()}.` : 'There are four offers on the board, and new ones when you deliver one of them.', button: 'See the offers', go: 'offers' }; };

/** `causes`: what each lost motor was lost to. `called`: did the player fill in the call? `lessons`: the ones that are done. `career`: with this delivery in it. */
export interface Batch { o: Pick<Order, 'code'>; took: boolean; causes: Loss[]; called: boolean; career: Career; day: string; lessons: string[] }
export function afterBatch({ o, took, causes, called, career: c, day, lessons }: Batch): Step {
  if (!took) { const l = lessonOfLoss(causes, lessons); return l ? { text: `Most of them were lost for one reason, and the lesson “${l.title}” is about it. Your design waits here meanwhile.`, button: 'Open the lesson', go: 'lesson', key: l.key } : { text: 'The contract is still yours. Change the design, and deliver again.', button: 'Improve this design', go: 'improve' }; }
  const step = o.code === CONTRACT.code && !c.done.some((r) => missionOf(r.code)) ? mission(c, `That was the first contract. The campaign comes next, with one decision in each contract`) : missionOf(o.code) ? (mission(c) ?? daily(c, day)) : (daily(c, day) ?? mission(c)), s = step ?? offers(c), over = missionOf(o.code) && !mission(c) ? 'All nine contracts of the campaign are delivered. ' : '';
  return { ...s, button: s.go === 'campaign' && !c.done.some((r) => missionOf(r.code)) ? 'Begin the campaign' : s.button, text: `${over}${s.text}${called ? '' : ' Fill in the call before its first firing: this time it was empty, and it is worth up to 10 points.'}` };
}

const short = (day: string) => new Date(Date.parse(day)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
/** `last`: the day of the visit before, YYYY-MM-DD in UTC. `code`: the order on the bench. */
export interface Return { last: string; day: string; career: Career; code: string }
/** What has changed since, in two short lines, and what to do with it. Null if nothing has: on the same day, at a first visit, or with a clock that ran back. */
export function onReturn({ last, day, career: c, code }: Return): Step | null {
  if (!last || last >= day) return null; const won = c.done.some((r) => r.code === code), step = (won ? (mission(c) ?? daily(c, day)) : daily(c, day)) ?? offers(c), n = streakOn(c, day), q = today(day);
  const then = step.go === 'campaign' ? step.text.replace(/, for [^”]*$/, '.') : step.go === 'daily' ? (n > 0 ? `It would make ${n + 1} days in a row.` : `It is of level ${q.level}, for ${q.who}.`) : step.text;
  return { ...step, text: `${weekOf(day) !== weekOf(last) ? 'New week, new contract of the day.' : `There is a new contract of the day since ${dayOf(Date.parse(last) + 864e5) === day ? 'yesterday' : short(last)}.`}\n${then}` };
}
/** The step beside news of the weekly table: today's contract, also when it is delivered already, because a better motor for it counts. */
export const todayStep = (day: string): Step => { const q = today(day); return { text: `It is of level ${q.level}, for ${q.who}.`, button: 'Today’s contract', go: 'daily', key: q.code }; };

// ---- the good moments ----
/** `head`: the news in a few words. `mark`: the sign beside it: a medal, the badge of the customer, or the logo of the company. */
export interface Moment { key: string; head: string; text: string; mark: { medal: Medal } | { customer: string } | 'company' }
export const MOST_MOMENTS = 3;
const low = (s: string) => s[0].toLowerCase() + s.slice(1), better = (a: Medal, b: Medal) => MEDALS.findIndex((m) => m.key === a) < MEDALS.findIndex((m) => m.key === b);
/**
 * What a delivery changed. `before`, `after`: the career without it and with it. `r`: the result, and `money` what it came to; a batch that was sent back has no good moments.
 * Only what is new is told: a second gold medal is no news, and neither is a customer who thinks the same as before.
 */
export const momentsOf = (before: Career, after: Career, r: Done | null, money: Money, shop?: Till): Moment[] => (r ? allOf(before, after, r, money, shop).slice(0, MOST_MOMENTS) : []);
/** The workshop, as far as a delivery cares: `deals`: how many machines were ever bought or sold. `cheapest`: the price of the cheapest machine, £. `other`: what is in hand beside the starting capital and the contracts, £: prize money, less what was bought. */
export interface Till { deals: number; cheapest: number; other?: number }
function allOf(before: Career, after: Career, r: Done, money: Pick<Money, 'lost' | 'qty'> & Partial<Money>, shop?: Till): Moment[] {
  const out: Moment[] = [], who = { customer: r.customer }, name = nameOf(r.customer), a = standingOf(before, r.customer as CustomerKey), b = standingOf(after, r.customer as CustomerKey), medals = before.done.map((q) => q.medal), say = MEDALS.find((m) => m.key === r.medal)!.name.toLowerCase();
  const stages = stagesOf(after), all = stages.every((s) => s.done) && !stagesOf(before).every((s) => s.done), size = growthOf(after), rank = rankOf(after), net = money.bill ? netOf(money as Money) : 0, earned = (c: Career) => c.done.some((q) => q.money && netOf(q.money) > 0), other = CAPITAL + (shop?.other ?? 0), sum = booksOf(after).result + other, were = booksOf(before).result + other; // the money in hand, with this delivery and before it
  if (all) out.push({ key: 'campaign', head: 'The campaign is complete.', text: 'All nine contracts are delivered. Each keeps your best score, and can be taken again.', mark: 'company' });
  if (size.index > growthOf(before).index) out.push({ key: 'size', head: `The company is a ${low(size.name)} now.`, text: `${size.contracts} contracts, for ${size.customers} customers. The letterhead now says “${size.trade}”.${sizeGift(size.index) ? ` ${sayGift(sizeGift(size.index)!)}` : ''}`, mark: 'company' });
  if (rank.index > rankOf(before).index) out.push({ key: 'rank', head: `Your rank is ${low(rank.name)} now.`, text: `${rank.count} contracts at silver or better.${rankGift(rank.index) ? ` ${sayGift(rankGift(rank.index)!)}` : ''}`, mark: { medal: r.medal } });
  if (!medals.length) out.push({ key: 'first', head: 'Your first medal.', text: `The first contract of the company, and it is a ${say} one.`, mark: { medal: r.medal } }); else if (!medals.some((m) => m === r.medal || better(m, r.medal))) out.push({ key: 'medal', head: `Your first ${say} medal.`, text: `${r.total} of 100 points, more than on any contract before.`, mark: { medal: r.medal } });
  if (net > 0 && !earned(before)) out.push({ key: 'profit', head: 'The first contract that earns money.', text: `${pounds(net)} is left when all is paid.`, mark: 'company' }); else if (were < 0 && sum >= 0) out.push({ key: 'black', head: 'The company is out of the red.', text: shop ? `${pounds(sum)} in hand.` : 'The money in hand is above zero again.', mark: 'company' });
  if (shop && !shop.deals && sum >= shop.cheapest && were < shop.cheapest) out.push({ key: 'machine', head: 'There is money for a first machine.', text: `${pounds(sum)} in hand. Contracts, Company, Workshop: what a machine of your own would do.`, mark: 'company' }); // the day the till first holds the price: a reason to look in, told once
  if (b.level > a.level) out.push({ key: 'standing', head: `${name} ${low(STANDINGS[b.level].say)} now.`, text: `${b.level < 2 ? 'It is the first contract with them.' : b.n < 2 ? 'After a single contract.' : `${b.n} contracts with them so far.`} From now on it ${sayMore(b.level)}.`, mark: who }); else if (a.n === 1 && b.n === 2) out.push({ key: 'again', head: `${name} came back.`, text: 'It is your second contract with them.', mark: who });
  const n = after.streak.n; if (r.daily && n > before.streak.n && n > 1) out.push({ key: 'run', head: `${n} days in a row.`, text: `Every contract of the day since ${short(dayOf(Date.parse(r.daily) - (n - 1) * 864e5))}.`, mark: 'company' });
  if (!money.lost && money.qty >= 80 && medals.length && before.done.every((q) => !q.money || q.money.lost || q.money.qty < 80)) out.push({ key: 'clean', head: 'Not one motor was lost.', text: `All ${money.qty.toLocaleString('en-GB')} of this batch held, for the first time.`, mark: 'company' });
  return out;
}
/** A delivered contract that lies on the bench again, as when the page is opened again on the same day: what it brought, how far the next medal is, and the step that would follow its batch. So the bench never
 * says only “Not checked yet” about a contract that is done. Null for one that is not delivered. */
export function onBench(c: Career, code: string, day: string): { say: string; step: Step } | null {
  const won = c.done.find((r) => r.code === code); if (!won) return null; const by = medalFor(won.total), held = won.level === 4 && by !== won.medal ? (won.medal === 'gold' ? ' Platinum takes a better number than the rival on all four.' : ' Gold takes a first lot with no motor lost.') : '', up = held ? null : medalAhead(won.total), begun = c.done.some((r) => missionOf(r.code)), to = ((code === CONTRACT.code && !begun) || missionOf(code) ? (mission(c) ?? daily(c, day)) : (daily(c, day) ?? mission(c))) ?? offers(c), step = to.go === 'campaign' && !begun ? { ...to, button: 'Begin the campaign' } : to; // the same way on as after its batch (afterBatch)
  return { say: `Delivered: ${won.total} points, ${MEDALS.find((m) => m.key === won.medal)!.name.toLowerCase()}.${up ? ` ${up.left} more for ${up.name.toLowerCase()}.` : ''}${held}`, step }; // at level 4 a medal can be lower than its points (medalOf of score.ts): then the points are not what is missing
}
/** The next rank, for the report of a delivery that counted towards it (a contract at silver or better that was not there before): how many such contracts are still missing. '' when this delivery did not
 * count, and at the highest rank. The words are those of the Career page. */
export function rankAhead(before: Career, after: Career): string { const a = rankOf(before), b = rankOf(after), r = b.next; return b.count > a.count && r ? `${r.left} more ${r.left === 1 ? 'contract' : 'contracts'} at silver or better for the rank of ${r.name.toLowerCase()}.` : ''; }
/** The medal above the one that a batch won, and the points that are still missing: something to aim for with the same contract, in sight on the report. Null at platinum. `left` is whole points, and at least one. */
export function medalAhead(total: number): { key: Medal; name: string; from: number; left: number } | null { const up = [...MEDALS].reverse().find((m) => m.from > total); return up ? { ...up, left: Math.max(1, Math.ceil(up.from - total)) } : null; }
/** The milestones of the company, the newest first: its career told again from the first contract. An order counts with its best result, on the day of that. The small news of a day is left out: who has a card, who came again. */
export function milestonesOf(c: Career): { when: string; m: Moment }[] {
  let was = newCareer(); const out: { when: string; m: Moment }[] = []; for (const r of [...c.done].sort((a, b) => (a.when < b.when ? -1 : 1))) { const now = record(was, r), level = standingOf(now, r.customer as CustomerKey).level; for (const m of allOf(was, now, r, r.money ?? { lost: 0, qty: 0 })) if (m.key !== 'again' && (m.key !== 'standing' || level > 1) && (m.key !== 'run' || [3, 7, 14, 30, 60, 100].includes(now.streak.n))) out.push({ when: r.when, m }); was = now; }
  return out.reverse();
}
/** What a customer thinks of the company, for the card of an order. '' as long as there is nothing to say. */
export const knownTo = (c: Career, key: string) => { const s = standingOf(c, key as CustomerKey); return s.n || s.back ? low(s.say) : ''; };
