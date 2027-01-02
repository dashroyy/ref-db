// What the losses would cost in the batch of an order, before it goes to the range: how likely one is, what it is most likely lost to, what a new motor costs, and what would help. Pure.
//
//   for (const _ of riskSteps(design, bb, terms))   one plan at a time (10 to 40 ms), so that a page can rest between them. Returns the hint, or null when there is nothing worth saying
//
// A hint for every small loss would be noise, and to go without an inspection is often the right bid. So it is said when a loss is more likely than not, and from a chance of one in four when a single lost
// motor costs more than the contract leaves, so that it turns the contract into a loss. Of 90 rivals, which are good designs, 13 get it; a chance of one in four alone would have told 39 of 87.
import type { BurnBack } from '../grain.ts';
import { moneyOf, netOf } from './company.ts';
import { getField } from './contract.ts';
import { isWound, linesOf } from './make.ts';
import { CHANCE, addedIn, atLeastOne, inALot, lotsSay, chanceWord, choicesOf, percent, planOf, pounds, shareLost, soundOf, type Terms } from './making.ts';
import { massOf } from './mass.ts';
import { bidFrom, worthOf } from './worth.ts';
import type { MotorDesign } from './motor.ts';
import type { Choice, Plan } from './plan.ts';
import { mayLose, worstOf } from './score.ts';
import { apart, tens, tenths, wholes } from './shown.ts';

/** GAME: the chance to lose at least one motor of the batch from which on it is said: EVEN in any case, DEAR when one lost motor costs more than the contract leaves. A choice helps when it leaves no more than HELPS of the losses. */
export const EVEN = CHANCE.even, DEAR = CHANCE.dear, HELPS = 0.6;
/** From so many points on a step is advice that can speak against a sentence: NAMED in pays.ts. */
const AGAINST = 0.5;
export interface Risky { any: number; cause: NonNullable<ReturnType<typeof worstOf>>; /** What one more motor costs, and what the contract leaves when none is lost, £. */ each: number; leaves: number; fix: { key: Choice; value: unknown; one: number; days: number; p: Plan; /** Points on paper that it brings, in tenths. Below 0 it costs more than it brings. */ gain: number } | null; /** `text` without what helps. */ head: string; text: string }

const FROM: Record<Risky['cause'], string> = { flaw: 'a flaw in the case', charge: 'a fault in the charge', design: 'too little margin in the design', heat: 'the heat that comes through the insulation', short: 'too little push', undelivered: 'cases that fail their tests' };
/** The words lead to their places (places.ts). */
const LOOK: Record<string, string> = { 'charge xray': 'an X-ray of the charge', 'charge bore': 'a look into the port with a borescope', 'charge both': 'an X-ray of the charge with a borescope', 'look rt': 'an inspection of the case by X-ray', 'look ut': 'an inspection of the case by ultrasonic', 'look pt': 'an inspection of the case with penetrant', 'look both': 'an inspection of the case by X-ray and ultrasonic' };
/** What helps against a cause, each with the size that it turns and the way (`up`), so that the card can hold it against what brings points. */
const HELP: Record<Risky['cause'], { first?: string; lead?: string; ways: { says: string; size?: string[]; up?: boolean }[] }> = {
  flaw: { ways: [{ says: 'a thicker wall', size: ['wall'], up: true }] }, charge: { ways: [{ says: 'more insulation, so that the case holds even behind a crack', size: ['insulation', 'endInsulation'], up: true }, { says: 'a thicker wall', size: ['wall'], up: true }] }, design: { ways: [{ says: 'a thicker wall', size: ['wall'], up: true }, { says: 'a stronger closure' }] },
  heat: { first: 'No inspection finds that.', ways: [{ says: 'thicker insulation', size: ['insulation', 'endInsulation'], up: true }] }, short: { lead: 'some push to spare above what the contract asks: ', ways: [{ says: 'a slightly longer charge', size: ['grainLength'], up: true }, { says: 'a smaller port', size: ['d', 'valleyD', 'coreD'], up: false }] }, undelivered: { ways: [{ says: 'a thicker wall', size: ['wall'], up: true }, { says: 'a milder proof test' }] },
};
/** One step that brings points, as far as this has to know it (Way in pays.ts): the size and its two values are in the motors. */
type Paid = { to: { size?: string }; d: MotorDesign; gain: number };
/** What helps, without what the advice on points says the other way round: “thinner insulation, +8.3” stood over “What helps is thicker insulation”, and one of the two had to go. The points are of the whole offer, with the lost motors in them, so they stay. */
export const helpSays = (cause: Risky['cause'], d: MotorDesign, paid: readonly Paid[] = []): string => {
  const h = HELP[cause], against = (w: { size?: string[]; up?: boolean }) => paid.some((q) => q.gain >= AGAINST && !!q.to.size && !!w.size?.includes(q.to.size) && (getField(q.d, q.to.size) - getField(d, q.to.size)) * (w.up ? 1 : -1) < 0), ways = h.ways.filter((w) => !against(w)).map((w) => w.says);
  return [h.first ?? '', ways.length ? `What helps is ${h.lead ?? ''}${ways.join(', or ')}.` : ''].filter(Boolean).join(' ');
};
/** The hint beside the advice on points. `paid`: what brings points, or undefined while that is worked out: then the help waits, so that no sentence has to be taken back. */
export const riskSays = (r: Risky, d: MotorDesign, paid: readonly Paid[] | undefined): string => (r.fix ? r.text : [r.head, paid ? helpSays(r.cause, d, paid) : ''].filter(Boolean).join(' '));

export function* riskSteps(d: MotorDesign, bb: BurnBack, t: Terms): Generator<void, Risky | null> {
  const o = t.order; if (!o) return null; const p = planOf(d, bb, t), cause = worstOf(p.risk), lost = shareLost(p); if (!cause || p.any < DEAR) return null;
  const each = p.bill.each, leaves = netOf(moneyOf(o, p.bill, 0, { state: 'accepted', total: 0 })); if (p.any < EVEN && each * linesOf(t.qty) <= leaves) return null; // one lost in each of the ten lots, against what the whole contract leaves: as one lost motor against a tenth of it before version 8
  const at: Choice[] = cause === 'charge' ? ['charge'] : cause === 'flaw' ? ['look', 'proof'] : [], to: { key: Choice; value: unknown; p: Plan; gain: number }[] = [];
  const charge = soundOf(d, bb, t).b.charge, worth = (e: MotorDesign, q: Plan) => worthOf(o, bidFrom(massOf(e, charge).total, q)), now = worth(d, p);
  for (const c of choicesOf(d, addedIn(t))) if (at.includes(c.key)) for (const q of c.options) if (!q.chosen) { yield; const plan = planOf(q.design, bb, t); to.push({ key: c.key, value: q.value, p: plan, gain: worth(q.design, plan) - now }); }
  // of those that take a good part of the losses away, the one that gains most points in the bid: its row on Make says the same number (bestOption). With no points to gain, the one that is cheapest with the motors that are still lost
  const sum = (q: Plan) => q.cost * t.qty + q.lost * each, helps = to.filter((q) => shareLost(q.p) <= HELPS * lost), best = helps.filter((q) => q.gain > 0.05).sort((a, b) => b.gain - a.gain)[0] ?? helps.sort((a, b) => sum(a.p) - sum(b.p))[0], fix = best ? { key: best.key, value: best.value, one: best.p.cost - p.cost, days: apart(best.p.days, p.days, wholes), p: best.p, gain: apart(now + best.gain, now, tenths) } : null;
  const said = say(d, t.qty, p, { any: p.any, cause, each, leaves, fix }); return { any: p.any, cause, each, leaves, fix, ...said };
}
function say(d: MotorDesign, qty: number, p: Plan, r: Omit<Risky, 'text' | 'head'>): { head: string; text: string } {
  const most = mayLose(qty), lots = linesOf(qty), all = r.each * lots, pays = all > r.leaves && r.leaves > 0 ? `, more than the ${pounds(r.leaves)} that the contract leaves` : r.leaves > 0 ? `, out of the ${pounds(r.leaves)} that the contract leaves` : ', and the contract leaves nothing to pay for it', back = qty === 1 ? ' If this one is lost, there is nothing to deliver.' : p.lost > most ? ` With more than ${most} lost the customer sends the batch back.` : '', f = r.fix;
  const first = `${lotsSay(qty)}The chance to lose ${inALot(qty)} is ${chanceWord(r.any)}: ${percent(r.any)}, most likely to ${r.cause === 'flaw' && isWound(d) ? 'damage in the case' : FROM[r.cause]}. ${lots > 1 ? `One lost in each of the ${lots} lots costs ${pounds(all)} to make again` : `A new one in its place costs ${pounds(r.each)}`}${pays}.${back}`; if (!f) return { head: first, text: `${first} ${helpSays(r.cause, d)}` };
  const one = apart(f.p.cost, p.cost, tens), costs = [one > 0 ? `${pounds(one * qty)} (${pounds(one)} a motor)` : '', f.days > 0 ? `${f.days} day${f.days === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and '), what = f.key === 'proof' ? `a proof test at ${(f.value as number).toFixed(2)} × the hottest peak` : LOOK[`${f.key} ${f.value}`]; return { head: first, text: `${first} ${f.gain < 0 && p.lost <= most ? `The next step alone costs more than it brings, ${(-f.gain).toFixed(1)} points fewer on paper. ` : ''}${costs ? `For ${costs}, ${what}` : `At no cost, ${what}`} brings that to ${atLeastOne(f.p)}, which is ${chanceWord(f.p.any)}.` }; // said plainly, or the hint sends a player to fewer points
}
/** All of it at once, for the tests. */
export function riskOf(d: MotorDesign, bb: BurnBack, t: Terms): Risky | null { const g = riskSteps(d, bb, t); for (;;) { const s = g.next(); if (s.done) return s.value; } }
