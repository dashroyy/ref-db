// The money of a batch before it is made, and after a loss what would have brought a profit. A first player lost £61,837 on a motor that met every line: the pay stood on Design, the cost stood on Make, and no place put the two together
// unless the strip was open. So the loss is told in one amber line where the player decides, and the report says which part cost the most and what to change. The loss itself stays: it is the lesson. No page in here.
//
//   aheadOf(o, p, more)    what a batch made by this plan would bring on average, £: the pay less the cost, and less the motors that are made again for the lost ones (as moneyOf counts them)
//   lossAhead(a)           the amber line, or null while the batch would bring money: a head with the sum, and the two numbers of one motor
//   dearest(d, o, p, t)    the row of the bill that lies furthest above the rival's motor: what made the loss
//   for (const _ of profitSteps(d, t))   looks for the one or two changes that would have brought a profit (some 0.1 s a step). Every one of them keeps the lines met and the batch taken. Returns them, or null
//   saysProfit(w, a)       those changes in one sentence
import { burnBackOf, type Order } from './contract.ts';
import { MAKE_WORDS, TRIED, choiceWord, leversOf, ranked } from './costways.ts';
import { payOf, pounds } from './company.ts';
import { billOf } from './cost.ts';
import { addedIn, choicesOf as groupsOf, fitSteps, planOf, soundOf, type Terms } from './making.ts';
import { ROUTES, looksFor, makeOf, routesFor, setMake, usualMake } from './make.ts';
import { massOf } from './mass.ts';
import type { MotorDesign } from './motor.ts';
import { choiceOf, choicesOf, offered } from './options.ts';
import type { Place } from './places.ts';
import type { Plan } from './plan.ts';
import { tooMany } from './score.ts';
import { linesFor, swap } from './swap.ts';

const tens = (v: number) => Math.round(v / 10) * 10;
/** £ for a sum that is only expected: two figures, because luck moves the rest. */
export const about = (v: number) => { const k = 10 ** Math.max(1, Math.floor(Math.log10(Math.max(1, Math.abs(v)))) - 1); return pounds(Math.round(Math.abs(v) / k) * k); };

/** `one`: what a motor costs on paper, `pays`: what the customer gives for it, whole £10 as the page says them. `lost`: motors lost on average. `batch`: what the whole batch would bring, £: below 0 it is a loss. */
export interface Ahead { one: number; pays: number; qty: number; lost: number; batch: number; /** What the customer pays on top for the design, £ for the whole batch (terms.ts). */ more?: number }
export const aheadOf = (o: Pick<Order, 'rival' | 'weights' | 'qty'> & Partial<Pick<Order, 'code' | 'extra'>>, p: Pick<Plan, 'cost' | 'lost'> & { bill: Pick<Plan['bill'], 'each'> }, more = 0): Ahead => { const pays = payOf(o); return { one: tens(p.cost), pays, qty: o.qty, lost: p.lost, batch: (pays - p.cost) * o.qty - p.lost * p.bill.each + more, more }; };
/** Under the plan on Make: what the customer pays, and what the batch would bring, if somebody takes it. `missed`: the lines of the contract that the check missed, or null before a check. `back`: the customer may or will send the batch back (lostOf of
 * path.ts). The sum stood beside “No delivery yet”: a promise of £65,000 for a motor that nobody would take. */
export function paysSays(a: Ahead, missed: number | null, back: 'may' | 'will' | null): string {
  const loss = a.batch < -LEAST * a.qty, each = `The customer pays ${pounds(a.pays)} for each${a.more ? `, and ${pounds(a.more)} on top for the design` : ''}`, it = a.qty > 1 ? 'the batch' : 'the motor';
  if (missed) return `${each}, but takes none yet: ${missed} ${missed === 1 ? 'line of the contract is' : 'lines of the contract are'} not met.`; if (back === 'will') return `${each}, but ${it} will probably be sent back.`;
  return `${each}.${loss ? '' : missed === null ? ` Once every line is met, ${it} would bring about ${about(a.batch)}.` : back ? ` If ${it} is taken, it brings about ${about(a.batch)}.` : ` T${it.slice(1)} would bring about ${about(a.batch)}.`}`;
}
/** Nothing is said of a loss below £50 for each motor: that is luck, and not the design. */
export const LEAST = 50;
export function lossAhead(a: Ahead | null): { head: string; say: string } | null {
  if (!a || a.batch > -LEAST * a.qty) return null; const many = a.qty > 1;
  return { head: many ? `This batch would lose about ${about(a.batch)}.` : `This motor would lose about ${about(a.batch)}.`, say: a.one > a.pays ? `One motor costs ${pounds(a.one)} and pays ${pounds(a.pays)}${a.more ? `, with ${pounds(a.more)} on top for the design` : ''}.` : `One motor costs ${pounds(a.one)} and pays ${pounds(a.pays)}, and each lost one is made again.` };
}

/** The row of the bill that is furthest above the same row of the rival's motor, £ for one motor. Null where no row is dearer than the rival's: then the loss comes from the motors that were lost. */
export interface Dear { key: string; name: string; one: number; rival: number; to: Place | null }
export function dearest(d: MotorDesign, o: Order, p: Pick<Plan, 'bill'>, t: Terms): Dear | null {
  const r = o.rival.design, his = new Map(ranked(planOf(r, burnBackOf(r), t).bill, t.qty).map((q) => [q.key, q.one])), all = ranked(p.bill, t.qty).map((q) => ({ key: q.key, name: q.name, one: tens(q.one), rival: tens(his.get(q.key) ?? 0), to: leversOf(q.key, d)[0]?.to ?? null })).sort((a, b) => b.one - b.rival - (a.one - a.rival));
  return all[0] && all[0].one - all[0].rival >= 10 ? all[0] : null;
}
/** That row in one sentence. */
export const saysDear = (q: Dear): string => `${low(q.name)}, ${pounds(q.one)} for each motor${q.rival ? `. The rival’s cost ${pounds(q.rival)}` : ', and the rival has none'}.`;

/** One change: its words, where it is made, and the motor with it. */
interface Way { words: string; to: Place; /** The same words cut up where a change is made in more than one place: a case is its metal, its route and its wall, and each has a way of its own. */ bits?: Bit[]; design: MotorDesign }
export interface Bit { t: string; to?: Place }
/** `ways`: one change, or two. `one`: what a motor costs then. `batch`: what the batch would bring then, £: below 0 where two changes only make the loss smaller. */
export interface Profit { ways: { words: string; to: Place; bits?: Bit[] }[]; one: number; pays: number; batch: number }
const low = (s: string) => (/^[A-Z][a-z ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s), mm = (v: number) => `${+v.toFixed(2)} mm`;
/** The case: a thinner wall, the same metal by another route, and the metal of the rival by each of its routes, each with the wall that it needs. The metal alone would keep the strength of a wall that was far too thick, and a metal that
 * cannot be welded keeps its dear route. Other metals may bring more, but the report does not give that away: it says the nearest way to a profit. */
function* casesOf(d: MotorDesign, t: Terms): Generator<void, Way[]> {
  const c = choiceOf('caseMat'), out: Way[] = [], was = makeOf(d), fitted = function* (e: MotorDesign): Generator<void, MotorDesign> { const g = fitSteps(e, burnBackOf(e), t); for (;;) { const s = g.next(); if (s.done) return s.value.design; yield; } };
  const thin = yield* fitted(d); if (thin.wall < d.wall) out.push({ words: `a wall of ${mm(thin.wall)}, not ${mm(d.wall)}`, to: { part: 'case', size: 'wall' }, design: thin }); const own = c.now(d), his = t.order!.rival.design.caseMat ?? 'd6ac', may = new Map(offered(c, d, t.order).filter((q) => !q.no).map((q) => [q.option.v, q.option.name]));
  for (const v of new Set([own, his])) for (const route of routesFor(v)) {
    if (!may.has(v) || (v === own && route === was.route)) continue; const usual = usualMake(v), looks = looksFor(route), make = { ...was, route, look: looks.includes(was.look) && was.look !== 'none' ? was.look : usual.route === route ? usual.look : looks[1] };
    const e = yield* fitted(setMake(v === own ? thin : swap(thin, c, v, true, 96, make).design, make)); const bits: Bit[] = [{ t: 'a case of ' }, { t: low(may.get(v)!), to: { part: 'case', choice: 'caseMat' } }, { t: ', ' }, { t: low(ROUTES[route].name), to: { make: 'route' } }, { t: ', with ' }, { t: `a wall of ${mm(e.wall)}`, to: { part: 'case', size: 'wall' } }]; out.push({ words: bits.map((b) => b.t).join(''), to: { part: 'case', choice: 'caseMat' }, bits, design: e }); yield;
  } return out;
}
/** Every other choice that a row of the bill hangs on, if the bare bill is smaller with it, each with its fair swap; and the inspections and the proof test, which can be worth their money. */
function* choicesIn(d: MotorDesign, t: Terms): Generator<void, Way[]> {
  const o = t.order, bb = burnBackOf(d), charge = soundOf(d, bb, t).b.charge, bare = (e: MotorDesign) => billOf(e, massOf(e, charge).parts, charge, t.qty, undefined, t.floor).one, base = bare(d), all: { words: string; to: Place; of: () => MotorDesign; by: number }[] = [];
  for (const key of TRIED) { if (key === 'caseMat') continue; const c = choiceOf(key); if (!choicesOf(c.part, d).includes(c)) continue; for (const { option, no } of offered(c, d, o)) if (!no && option.v !== c.now(d)) all.push({ words: `${low(choiceWord(c))}: ${low(option.name)}`, to: { part: c.part, choice: key }, of: () => swap(d, c, option.v).design, by: base - bare(c.set(d, option.v)) }); }
  yield; const out: Way[] = []; for (const w of all.filter((q) => q.by >= LEAST).sort((a, b) => b.by - a.by).slice(0, 8)) { out.push({ words: w.words, to: w.to, design: w.of() }); yield; }
  for (const g of groupsOf(d, addedIn(t))) if (g.key !== 'route') for (const q of g.options) if (!q.chosen) out.push({ words: `${low(MAKE_WORDS[g.key])}: ${low(q.name)}`, to: { make: g.key }, design: q.design }); return out;
}
/** The search. One change that is enough goes before two; of several the one that brings most. */
export function* profitSteps(d: MotorDesign, t: Terms, extra = 0): Generator<void, Profit | null> {
  const o = t.order; if (!o) return null; const now = aheadOf(o, planOf(d, burnBackOf(d), t), extra).batch; type Found = Way & { a: Ahead };
  const best = function* (all: Way[], most: number): Generator<void, Found | null> {
    let top: Found | null = null; const sorted: (Way & { by: number })[] = []; for (const w of all) { sorted.push({ ...w, by: aheadOf(o, planOf(w.design, burnBackOf(w.design), t), extra).batch }); yield; }
    for (const w of sorted.sort((a, b) => b.by - a.by).slice(0, most)) { const p = planOf(w.design, burnBackOf(w.design), t); if (!tooMany(p.lost, t.qty) && linesFor(w.design, o).pass) { top = { ...w, a: aheadOf(o, p, extra) }; break; } yield; } return top;
  };
  const say = (ways: Way[], a: Ahead): Profit => ({ ways: ways.map(({ words, to, bits }) => ({ words, to, ...(bits ? { bits } : {}) })), one: a.one, pays: a.pays, batch: a.batch });
  const cases = yield* casesOf(d, t), others = yield* choicesIn(d, t), one = yield* best([...cases, ...others], 24); if (!one || one.a.batch <= now) return null; if (one.a.batch >= 0) return say([one], one.a);
  const case_ = one.to.part === 'case' && (one.to.size === 'wall' || one.to.choice === 'caseMat'), next = yield* choicesIn(one.design, t), more = case_ ? next : [...next, ...(yield* casesOf(one.design, t))], two = yield* best(more.filter((w) => w.words.split(':')[0] !== one.words.split(':')[0]), 24);
  return two && two.a.batch > one.a.batch ? say([one, two], two.a) : say([one], one.a);
}
/** All of it at once, for the tests. */
export function profitOf(d: MotorDesign, t: Terms, extra = 0): Profit | null { const g = profitSteps(d, t, extra); for (;;) { const s = g.next(); if (s.done) return s.value; } }
/** `head`, then the changes, each a link, then `tail`. */
export const saysProfit = (w: Profit | null): { head: string; tail: string } => (!w ? { head: 'No one or two changes to this motor would have brought a profit: start from another one.', tail: '' }
  : w.batch >= 0 ? { head: 'With this it would have made a profit: ', tail: `. One motor then costs ${pounds(w.one)}, and the batch brings about ${about(w.batch)}.` } : { head: 'This would have made the loss much smaller: ', tail: `. One motor then costs ${pounds(w.one)}, and the batch loses about ${about(w.batch)}.` });
