// The score of an order, against the bid of a rival. First the gates: a design that misses a line of the order cannot be
// delivered, and the customer sends a batch back when too many of its motors fail. Then four lines, each with the weight that the
// customer gives it: 50 points for the value of the rival, 100 for a much better one that stays the same share away on every
// order, and straight in between and beyond, from 0 to 100. The call of the first firing counts for a tenth of the total.
//
//   compare(order, bid, ended?)          the four lines, also for a design that is not ready yet
//   tally(order, {...})                  gates, lines, call, total, medal and advice, out of parts that a page has already
//   scoreOf(order, design, call, seed?)  the same from the design alone: it reviews, plans, makes and fires the whole batch
//   accepted(order, lost)                how the customer judges a batch
//   RULES                                the rules in words, for the page
//
// All points are game values.

import { batch, bidOf, burnBackOf, callScore, review, type Bid, type Call, type Order, type Weights } from './contract.ts';
import type { Plan } from './plan.ts';

export type LineKey = keyof Weights;
/** How much better than the rival a value has to be for 100 points, as a share of the rival's: about as far as a very good design gets. */
export const SPAN: Record<Exclude<LineKey, 'reliability'>, number> = { mass: 0.12, cost: 0.2, days: 0.2 };
/** The share of motors lost for 100 points, and the least and the most that counts as the value of a rival. */
export const LOST = { best: 0.004, rival: [0.008, 0.025] as [number, number] };
export const CALL_SHARE = 0.1, ONE_IN = 20; // of the total; and a customer takes one lost motor for every 20, or part of 20
export type Medal = 'bronze' | 'silver' | 'gold' | 'platinum';
/** Bronze is any batch that the customer takes. The others need a total. */
export const MEDALS: { key: Medal; name: string; from: number }[] = [{ key: 'platinum', name: 'Platinum', from: 85 }, { key: 'gold', name: 'Gold', from: 70 }, { key: 'silver', name: 'Silver', from: 55 }, { key: 'bronze', name: 'Bronze', from: 0 }];
const NAMES: Record<LineKey, string> = { mass: 'Mass', cost: 'Cost', days: 'Days', reliability: 'Reliability' }, KEYS = Object.keys(NAMES) as LineKey[];

/** Points of a line for a value, 0 to 100. For the reliability the values are shares of motors lost. */
export function pointsOf(key: LineKey, yours: number, rivals: number) {
  const mid = key === 'reliability' ? Math.min(LOST.rival[1], Math.max(LOST.rival[0], rivals)) : rivals; return Number.isFinite(yours) ? Math.max(0, Math.min(100, 50 + (50 * (mid - yours)) / (mid - fullAt(key, rivals)))) : 0;
}
/** The value that brings 100 points. */
export const fullAt = (key: LineKey, rivals: number) => (key === 'reliability' ? LOST.best : rivals * (1 - SPAN[key]));
/** A share of motors lost, as people say it: 1 in 80. */
export function oneIn(share: number) { if (!(share > 5e-4)) return 'fewer than 1 in 2,000'; const n = 1 / share, k = 10 ** (Math.floor(Math.log10(n)) - 1); return `1 in ${(Math.round(n / k) * k).toLocaleString('en-GB', { maximumFractionDigits: 1 })}`; }
/** The value of a line in words, with its unit. */
export const sayLine = (key: LineKey, v: number) => (!Number.isFinite(v) ? '–' : key === 'mass' ? `${v.toFixed(1)} kg` : key === 'cost' ? `£${(Math.round(v / 10) * 10).toLocaleString('en-GB')}` : key === 'days' ? `${Math.round(v)} days` : `${oneIn(v)} lost`);

/** What came back from the stand: motors lost (burst, burned through, short of impulse, or never delivered) out of all that were ordered. */
export interface Ended { lost: number; qty: number }
/** The most lost motors that a customer takes: one for every 20 that were ordered, or part of 20. So one alone never sinks a batch. */
export const mayLose = (qty: number) => Math.max(1, Math.ceil(qty / ONE_IN));
export const accepted = (o: Pick<Order, 'qty'>, lost: number) => lost <= mayLose(o.qty);
/** The share of the points for reliability that is left after motors were lost. Each takes an equal part, and with the one that sinks the batch none is left. */
export const kept = (e: Ended) => Math.max(0, 1 - e.lost / (mayLose(e.qty) + 1));

/** A line of the score. `yours` and `rivals` are kg, £ for each motor, days, and the share of motors lost; `said` is the same in words. `full` brings 100 points. */
export interface ScoreLine { key: LineKey; name: string; yours: number; rivals: number; full: number; said: { yours: string; rivals: string; full: string }; points: number; weight: number; better: boolean; note: string } // better: than the rival, by more than rounding
/** The four lines against the rival, whether or not the design may be delivered yet. */
export function compare(o: Order, bid: Pick<Bid, LineKeyOfBid>, ended?: Ended | null): ScoreLine[] {
  return KEYS.map((key) => {
    const of = (b: Pick<Bid, LineKeyOfBid>) => (key === 'reliability' ? b.lost : b[key]), yours = of(bid), rivals = of(o.rival), full = fullAt(key, rivals), hit = key === 'reliability' && ended && ended.lost > 0;
    return { key, name: NAMES[key], yours, rivals, full, said: { yours: sayLine(key, yours), rivals: sayLine(key, rivals), full: sayLine(key, full) }, points: pointsOf(key, yours, rivals) * (hit ? kept(ended) : 1), weight: o.weights[key], better: yours < 0.999 * rivals, note: hit ? `${ended.lost} of ${ended.qty} motors ${ended.lost === 1 ? 'was' : 'were'} lost, and that takes ${Math.round(100 * (1 - kept(ended)))}% of these points.` : '' };
  });
}
type LineKeyOfBid = 'mass' | 'cost' | 'days' | 'lost';
/** The four lines together, each with its weight: 0 to 100, and 50 for the bid of the rival. */
export const weighed = (lines: ScoreLine[]) => lines.reduce((s, l) => s + (l.points * l.weight) / 100, 0);

/** `state`: the design misses a line; it could be delivered; the customer took the batch; or sent it back. Points, total and medal are 0 and null unless the batch may be, or was, taken. */
export interface Score { state: 'misses' | 'ready' | 'accepted' | 'rejected'; pass: boolean; lines: ScoreLine[]; call: number; total: number; medal: Medal | null; verdict: string; advice: string }
export const medalFor = (total: number): Medal => MEDALS.find((m) => total >= m.from)!.key;
/** The score out of its parts. `pass`: every line of the order is met. `call`: points of the first call, 0 to 100. `ended`: the batch as it was fired, if it was. */
export function tally(o: Order, p: { pass: boolean; bid: Pick<Bid, LineKeyOfBid> & { plan?: Plan }; call: number; ended?: Ended | null }): Score {
  const taken = !p.ended || accepted(p.ended, p.ended.lost), counts = p.pass && taken, state = !p.pass ? 'misses' : !p.ended ? 'ready' : taken ? 'accepted' : 'rejected', lines = compare(o, p.bid, p.ended).map((l) => (counts ? l : { ...l, points: 0 })), call = Math.max(0, Math.min(100, p.call || 0));
  const total = counts ? Math.round((1 - CALL_SHARE) * weighed(lines) + CALL_SHARE * call) : 0, may = mayLose(p.ended?.qty ?? o.qty), e = p.ended;
  const verdict = state === 'misses' ? 'The design misses a line of the order, so it cannot be delivered.' : state === 'ready' ? 'The design meets every line of the order.' : `${e!.lost ? `${e!.lost} of ${e!.qty}` : `None of the ${e!.qty}`} motors ${e!.lost === 1 ? 'was' : 'were'} lost. This customer takes at most ${may} lost in a batch of ${e!.qty}, so it was ${taken ? 'accepted' : 'sent back'}.`;
  return { state, pass: p.pass, lines, call, total, medal: counts ? medalFor(total) : null, verdict, advice: counts ? adviceOf(lines, call, p.bid.plan) : '' };
}
/** One sentence on the line with the most left to win for this customer, and what usually moves it. */
export function adviceOf(lines: ScoreLine[], call: number, plan?: Plan): string {
  const l = [...lines].sort((a, b) => b.weight * (100 - b.points) - a.weight * (100 - a.points))[0]; if (CALL_SHARE * (100 - call) > ((1 - CALL_SHARE) * l.weight * (100 - l.points)) / 100) return 'The most that was left to win was your call: before the first firing, work out what the temperature does to the peak and to the burn time.';
  const rows = plan ? plan.bill.rows.map((r) => ({ name: r.name.toLowerCase(), one: r.each + r.once / plan.qty })).sort((a, b) => b.one - a.one) : [], wait = plan ? plan.slots.filter((s) => s.critical && !['draw', 'papers', 'fit'].includes(s.key)).sort((a, b) => b.days - a.days)[0] : undefined, by = plan?.risk.by, most = by ? (['flaw', 'charge', 'design'] as const).reduce((a, k) => (by[k] > by[a] ? k : a), 'flaw' as 'flaw' | 'charge' | 'design') : 'flaw';
  return `The most to win is in the ${l.key === 'days' ? 'time' : l.key}${l.key === 'reliability' ? '' : ` (${l.said.yours}, the rival ${l.said.rivals})`}. ${{
    mass: 'What usually moves it: a stronger or a lighter case, insulation that is only as thick as it must be, and a propellant with more impulse for each kg.',
    cost: `What usually moves it: ${rows.length ? `the largest parts of your bill, here ${rows[0].name} (${sayLine('cost', rows[0].one)} for each motor) and ${rows[1].name} (${sayLine('cost', rows[1].one)}), and ` : 'a cheaper route for the case, and '}a round bore, because its core is simple.`,
    days: `What usually moves it: the longest step that everything else waits for${wait ? `, here ${wait.name[0].toLowerCase()}${wait.name.slice(1)} (${Math.round(wait.days)} days)` : ', often the case material or the core'}.`,
    reliability: most === 'charge' ? 'Here most losses start in the charge. What usually moves it: an X-ray of the charge, or insulation that holds even behind a crack.' : most === 'design' ? 'Here sound motors fail too. What usually moves it: more margin in the wall, the bolts and the impulse.' : 'Here most losses start at flaws in the case. What usually moves it: a better inspection, a proof test, a tougher metal or a thicker wall.',
  }[l.key]}`;
}
/** Review, plan, make and fire a design for an order. The first motor that left the shop is the acceptance firing that `call` was made for. About 3 ms for each motor, and 50 ms besides. */
export function scoreOf(o: Order, d: Bid['design'], call: Call | null, seed = o.seed): Score {
  const bb = burnBackOf(d), r = review(d, bb, o), bid = bidOf(d, o, bb); if (!r.pass) return tally(o, { pass: false, bid, call: 0 });
  const shots = batch(d, seed, bb, o), first = shots.find((s) => s.result)?.result; return tally(o, { pass: true, bid, call: call && first ? callScore(call, first.firing) : 0, ended: { lost: shots.filter((s) => !s.ok).length, qty: o.qty } });
}

const pct = (v: number) => `${Math.round(100 * v)}%`;
/** The rules in words, for the page. */
export const RULES = [
  'A design has to meet every line of the order before it can be delivered.',
  'Then your bid stands against that of a rival, on mass, cost, days and reliability. As good as the rival is 50 points, and the customer says how much each of them counts.',
  `100 points take ${pct(SPAN.mass)} less mass, ${pct(SPAN.cost)} less cost, ${pct(SPAN.days)} fewer days, or a plan that loses no more than ${oneIn(LOST.best)}.`,
  `The whole batch is fired. The customer takes one lost motor for every ${ONE_IN}, or part of ${ONE_IN}. Each one takes its share of the points for reliability, and one more than that sends the batch back.`,
  `Your call of the first firing is ${pct(CALL_SHARE)} of the total. Only the first firing of an order counts for it.`,
  `Bronze: a batch that was accepted. ${['silver', 'gold', 'platinum'].map((k) => { const m = MEDALS.find((q) => q.key === k)!; return `${m.name}: ${m.from} points`; }).join('. ')}.`,
];
