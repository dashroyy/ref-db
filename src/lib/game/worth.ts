// What an option of a list is worth in the bid of an order: points on paper, before the call, worked out with the functions of the score. Only for a design that the player has checked and that meets every
// line, like the points on the card and in the workshop: before that there is no bid. An option with which a line would be missed has no points either, and its row says so. No page in here.
//
//   worthOf(order, bid)        the points of a bid, as the card shows them, but with their tenths
//   bidFrom(mass, plan)        a bid out of what the lists have worked out already
//   sayWorth(order, now, to)   the change as the row shows it, "+2.1 points", and in a sentence with what it comes from
//   breaks(review)             "breaks a line", or null
import type { Bid, Order, Review } from './contract.ts';
import { shareLost } from './making.ts';
import type { Plan } from './plan.ts';
import { CALL_SHARE, compare, weighed, type LineKey } from './score.ts';
import { apart, tenths } from './shown.ts';

export type Offer = Pick<Bid, 'mass' | 'cost' | 'days' | 'lost'>;
export const worthOf = (o: Order, b: Offer) => (1 - CALL_SHARE) * weighed(compare(o, b));
export const bidFrom = (mass: number, p: Plan): Offer => ({ mass, cost: p.cost, days: p.days, lost: shareLost(p) });
export const points = (v: number) => `${v.toFixed(1)} points`;
const NAME: Record<LineKey, string> = { mass: 'the mass', cost: 'the cost', days: 'the days', reliability: 'the motors lost' }, and = (all: string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`);
export function sayWorth(o: Order, now: Offer, to: Offer): { by: number; short: string; text: string; /** Do the motors lost move the points? */ lost: boolean } {
  const by = apart(worthOf(o, to), worthOf(o, now), tenths), was = compare(o, now), is = compare(o, to), turned = is.map((l, i) => ({ key: l.key, by: ((1 - CALL_SHARE) * l.weight * (l.points - was[i].points)) / 100 })).filter((l) => Math.abs(l.by) >= 0.05), up = turned.filter((l) => l.by > 0).map((l) => NAME[l.key]), down = turned.filter((l) => l.by < 0).map((l) => NAME[l.key]);
  const why = [up.length ? `more for ${and(up)}` : '', down.length ? `less for ${and(down)}` : ''].filter(Boolean).join(', ');
  return { by, lost: turned.some((l) => l.key === 'reliability'), short: by ? `${by > 0 ? '+' : '−'}${points(Math.abs(by))}` : 'same points', text: `On paper your offer is then worth ${points(worthOf(o, to))}, ${by ? `${Math.abs(by).toFixed(1)} ${by > 0 ? 'more' : 'fewer'} than now` : 'as now'}${why ? `: ${why}` : ''}.` };
}
export const breaks = (r: Pick<Review, 'checks'>): string | null => { const n = r.checks.filter((c) => !c.pass).length; return n ? `breaks ${n === 1 ? 'a line' : `${n} lines`}` : null; };
