// The score of an order, against the bid of a rival. First the gates: a design that misses a line of the order cannot be
// delivered, and the customer sends a batch back when too many of its motors fail. Then four lines, each with the weight that the
// customer gives it: 50 points for the value of the rival, 100 for a much better one that stays the same share away on every
// order, and straight in between and beyond, from 0 to 100. The call of the first firing counts for a tenth of the total.
//
//   compare(order, bid, ended?)          the four lines, also for a design that is not ready yet
//   tally(order, {...})                  gates, lines, call, total, medal and advice, out of parts that a page has already
//   scoreOf(order, design, call, seed?)  the same from the design alone: it reviews, plans, makes and fires the whole batch
//   accepted(order, lost)                how the customer judges a batch
//   isStrict(order), medalOf, strictSays the rules of level 4, which is for experts: a lost motor keeps the medal at silver, and platinum needs more than points
//   RULES                                the rules in words, for the page
//
// All points are game values.

import { CALL_SPAN, FIELDS, bidOf, burnBackOf, callScore, caseLimit, deliver, rangeOf, review, setMetal, setPort, type Bid, type Call, type Extra, type Order, type Weights, quickOne } from './contract.ts';
import { isFree } from '../grain.ts';
import { thrustCoefficient } from '../nozzle.ts';
import { billOf, type Masses } from './cost.ts';
import { bondOf } from './heat.ts';
import { explain, heatSpare, isWound, lostOver, routesFor, setMake, wallHeat, type Basis, type Cause, type Lots, type Result, type Unit, linesOf, perLine } from './make.ts';
import { oneIn } from './making.ts';
import { adds } from './borescope.ts';
import { massOf } from './mass.ts';
import { P_AMB, T_REF, aftInsulOf, burnedShare, endInsulOf, exitLoss, fire, insulationZones, metalOf, nozzleLoss, propOf, type MotorDesign } from './motor.ts';
import { MOUNTS, scaledMount } from './mount.ts';
import { overall } from './outline.ts';
import { schedule, stepsOf, type Plan } from './plan.ts';
import { stayTime } from './portburn.ts';
import { CASE_METALS, CLOSURES, CONES, INSERTS, PROPELLANTS, TOUGH } from './stock.ts';
import type { Floor } from './floor.ts';
import { strayOf, type Stray } from './stray.ts';

export type LineKey = keyof Weights;
/** How much better than the rival a value has to be for 100 points, as a share of the rival's: about as far as a very good design gets. */
export const SPAN: Record<Exclude<LineKey, 'reliability'>, number> = { mass: 0.12, cost: 0.2, days: 0.2 };
/** The share of motors lost for 100 points, and the least and the most that counts as the value of a rival. Some rivals lose so few that half of their share is less than `best`: then that brings the 100. */
export const LOST = { best: 0.004, rival: [0.002, 0.025] as [number, number] };
export const CALL_SHARE = 0.1, ONE_IN = 20; // of the total; and a customer takes one lost motor for every 20, or part of 20, but not the only one
export type Medal = 'bronze' | 'silver' | 'gold' | 'platinum';
/** Bronze is any batch that the customer takes. The others need a total. Set so that the best designs of 120 orders reach gold and platinum about as often as they did before there were so many choices, when the limits were 55, 70 and 85. */
export const MEDALS: { key: Medal; name: string; from: number }[] = [{ key: 'platinum', name: 'Platinum', from: 94 }, { key: 'gold', name: 'Gold', from: 80 }, { key: 'silver', name: 'Silver', from: 60 }, { key: 'bronze', name: 'Bronze', from: 0 }];
export const NAMES: Record<LineKey, string> = { mass: 'Weight', cost: 'Cost', days: 'Delivery', reliability: 'Failures' }, KEYS = Object.keys(NAMES) as LineKey[];

/** Points of a line for a value, 0 to 100. For the reliability the values are shares of motors lost. */
export function pointsOf(key: LineKey, yours: number, rivals: number) {
  const mid = key === 'reliability' ? held(rivals) : rivals; return Number.isFinite(yours) ? Math.max(0, Math.min(100, 50 + (50 * (mid - yours)) / (mid - fullAt(key, rivals)))) : 0;
}
const held = (lost: number) => Math.min(LOST.rival[1], Math.max(LOST.rival[0], lost));
/** The value that brings 100 points. */
export const fullAt = (key: LineKey, rivals: number) => (key === 'reliability' ? Math.min(LOST.best, held(rivals) / 2) : rivals * (1 - SPAN[key]));
/** The value of a line in words, with its unit. */
export const sayLine = (key: LineKey, v: number) => (!Number.isFinite(v) ? '–' : key === 'mass' ? `${v.toFixed(1)} kg` : key === 'cost' ? `£${(Math.round(v / 10) * 10).toLocaleString('en-GB')}` : key === 'days' ? `${Math.round(v)} days` : `${oneIn(v)} lost`);

/** What came back from the stand: motors lost (burst, burned through, short of impulse, or never delivered) out of all that were ordered. */
/** `first`: the lost motors of the first lot, which is what level 4 counts (FIRST_LOT); without it all lost motors count, as before version 8. */
export interface Ended { lost: number; qty: number; first?: number }
/**
 * The most lost motors that a customer takes. Before version 8 it was one for every 20 that were ordered, or part of 20, and none of a single motor. A batch is ten times as large now and made on ten lines, and each line is allowed
 * what a batch of its size was then: 10 of 80, 20 of 240, 30 of 600, 80 of 1,440. But never more than a fifth of the batch: a batch of 10 to 40 motors is the tenfold of one to four, of which one at the most could be lost, and
 * ten of them would be a quarter or more. So 2 of 10, 4 of 20, 6 of 30, 8 of 40, and from 50 motors on the ten of the lines: a design that loses 13% of its motors comes back 13, 11, 10, 7 and 7 times in a hundred, and no size
 * is far from its neighbours. Of a single motor none: with it lost, there is nothing to take. `fifthOf`: a fifth of a batch, one at the least.
 */
export const fifthOf = (qty: number) => Math.max(1, Math.round(qty / 5)), byLines = (qty: number) => linesOf(qty) * Math.max(1, Math.ceil(perLine(qty) / ONE_IN));
export const mayLose = (qty: number) => (qty < 2 ? 0 : Math.min(fifthOf(qty), byLines(qty)));
export const accepted = (o: Pick<Order, 'qty'>, lost: number) => lost <= mayLose(o.qty);
/** Is a batch likely enough to come back for a warning? `lost`: how many are lost on average. More than the customer takes, which sends about one batch in four back or more; and for a single motor, of which none may be lost, that same chance. */
export const tooMany = (lost: number, qty: number) => lost > (mayLose(qty) || 0.25);
/** How likely it is that more are lost than that, when each motor is lost with the chance `share`; or with what the plan knows of a batch (Lots in make.ts). */
export function sentBack(share: number, qty: number, lots?: Lots): number { if (lots) return lostOver(lots, qty, mayLose(qty)); if (share >= 1) return qty > mayLose(qty) ? 1 : 0; let p = (1 - share) ** qty, kept_ = p; for (let k = 1; k <= Math.min(qty, mayLose(qty)); k++) { p *= ((qty - k + 1) / k) * (share / (1 - share)); kept_ += p; } return Math.max(0, 1 - kept_); }
/** The share of the points for reliability that is left after motors were lost. Each takes an equal part, and with the one that sinks the batch none is left. */
export const kept = (e: Ended) => Math.max(0, 1 - e.lost / (mayLose(e.qty) + (fifthOf(e.qty) < byLines(e.qty) ? Math.max(1, mayLose(e.qty)) : linesOf(e.qty)))); // the same share lost costs the same points as before version 8: 10 of 80 halve the line, as 1 of 8 did; and so do the 2 that a batch of 10 may lose, and the 8 of 40

/** A line of the score. `yours` and `rivals` are kg, £ for each motor, days, and the share of motors lost; `said` is the same in words. `full` brings 100 points. */
export interface ScoreLine { key: LineKey; name: string; yours: number; rivals: number; full: number; said: { yours: string; rivals: string; full: string }; points: number; weight: number; better: boolean; note: string } // better: than the rival, by more than rounding
/** The four lines against the rival, whether or not the design may be delivered yet. A customer counts whole days. */
export function compare(o: Order, bid: Pick<Bid, LineKeyOfBid>, ended?: Ended | null): ScoreLine[] {
  return KEYS.map((key) => {
    const of = (b: Pick<Bid, LineKeyOfBid>) => (key === 'reliability' ? b.lost : key === 'days' ? Math.round(b.days) : b[key]), yours = of(bid), rivals = of(o.rival), full = fullAt(key, rivals), hit = key === 'reliability' && ended && ended.lost > 0;
    return { key, name: NAMES[key], yours, rivals, full, said: { yours: sayLine(key, yours), rivals: sayLine(key, rivals), full: sayLine(key, full) }, points: pointsOf(key, yours, rivals) * (hit ? kept(ended) : 1), weight: o.weights[key], better: yours < 0.999 * rivals, note: hit ? `${ended.qty === 1 ? 'The only motor was' : `${ended.lost} of ${ended.qty.toLocaleString('en-GB')} motors ${ended.lost === 1 ? 'was' : 'were'}`} lost, and that takes ${Math.round(100 * (1 - kept(ended)))}% of these points.` : '' };
  });
}
type LineKeyOfBid = 'mass' | 'cost' | 'days' | 'lost';
/** The four lines together, each with its weight: 0 to 100, and 50 for the bid of the rival. */
export const weighed = (lines: ScoreLine[]) => lines.reduce((s, l) => s + (l.points * l.weight) / 100, 0);

/** `state`: the design misses a line; it could be delivered; the customer took the batch; or sent it back. Points, total and medal are 0 and null unless the batch may be, or was, taken. */
export interface Score { state: 'misses' | 'ready' | 'accepted' | 'rejected'; pass: boolean; lines: ScoreLine[]; call: number; total: number; medal: Medal | null; verdict: string; advice: string }
export const medalFor = (total: number): Medal => MEDALS.find((m) => total >= m.from)!.key;

// ---- level 4: for experts, and stricter ----
/** Level 4 has three rules of its own. Its rival has already chosen its best case and checks (orders.ts), so what is left to win lies in the margins: there a lost motor has to cost something, and platinum has to mean more than points. And everyone works in the standard shop (workshop.ts). */
export const isStrict = (o: Pick<Order, 'level'>) => o.level === 4;
/** The same in words, for "How you win a job" and for the card of such a contract. */
export const STRICT_RULES = [
  'At level 4 the rival has already chosen its best case and its best checks, so the easy wins are gone.',
  'For gold or platinum there, the first lot shall have no lost motor. The first lot is the first tenth of the batch, the motors of the first line: with one of them lost the batch gets silver at the most, whatever its points.',
  `For platinum there, the motor shall also beat the rival on all four goals: weight, cost, delivery and failures. It takes ${MEDALS[0].from} points, as everywhere.`,
  'The supplier shall use the standard shop there, as in the campaign: machines that you bought do not count.',
];
/** The same as requirements of the contract, in its form (contractwords.ts): one “shall” each, with a number of its own. They stand on the card on the board and in the letter, with the note over them; both say beside it that this is level 4. */
export const STRICT_NOTE = 'The rival has already chosen its best case and its best checks.', STRICT_SHALL: { id: string; shall: string; why?: string }[] = [
  { id: 'X1', shall: 'For gold or platinum, the first lot shall have no lost motor.', why: 'the first lot is the first tenth of the batch' },
  { id: 'X2', shall: 'For platinum, the motor shall also beat the rival on all four goals.' },
  { id: 'X3', shall: 'The supplier shall use the standard shop.', why: 'machines that you bought do not count at this level' },
];
/** GAME. Level 4 counts the lost motors of the first lot: the motors of the first line, a tenth of the batch (the whole of a batch of fewer than ten). Before version 8 a batch was a tenth as large, and one lost motor of it cost the gold;
 * the first lot is that batch, so a design loses its gold exactly as often as it did then, whatever the size of the batch. An allowance for the whole batch could not do that: lost motors come in ones and twos, and with one more allowed
 * a batch of 200 lost its gold twice as often or half as often as before. `firstLot`: its motors. `inFirstLot`: is motor `i` (from 0) one of them? */
export const firstLot = (qty: number) => Math.max(1, Math.round(perLine(qty))), inFirstLot = (i: number, qty: number) => i < firstLot(qty);
/** And for the window that explains the score of a level-4 contract on the bench. */
export const STRICT_HERE = `For gold or platinum, the first lot (the first tenth of the batch) shall have no lost motor: with one, silver at the most. For platinum, the motor shall also beat the rival on all four goals, with ${MEDALS[0].from} points. Machines that you bought do not count here.`;
/** The medal of a batch that the customer took, or of a design that could be delivered as it stands (`lost` 0). Below level 4 the points alone decide. `lost`: the lost motors that level 4 counts, those of the first lot. */
export function medalOf(o: Pick<Order, 'level'>, total: number, lines: Pick<ScoreLine, 'better'>[], lost = 0): Medal {
  const m = medalFor(total); if (!isStrict(o)) return m; if (lost > 0) return m === 'bronze' ? m : 'silver'; return m === 'platinum' && !lines.every((l) => l.better) ? 'gold' : m;
}
const listed = (w: string[]) => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`);
/**
 * What the report of a level-4 batch says under its medal. `held`: why the medal is lower than its points would give, '' if it is not: a player who loses gold to one lost motor reads it there.
 * `ahead`: what the next medal takes, by the rules of this level, '' at platinum. Null below level 4, where the points alone say it (medalAhead of next.ts).
 */
export function strictSays(o: Pick<Order, 'level'>, s: Pick<Score, 'total' | 'lines'>, lost: number): { held: string; ahead: string } | null { // lost: in the first lot
  if (!isStrict(o)) return null; const by = medalFor(s.total), is = medalOf(o, s.total, s.lines, lost), name = (m: Medal) => MEDALS.find((q) => q.key === m)!.name.toLowerCase(), from = (m: Medal) => MEDALS.find((q) => q.key === m)!.from, more = (m: Medal) => Math.max(1, Math.ceil(from(m) - s.total));
  const behind = s.lines.filter((l) => !l.better).map((l) => NAMES[l.key].toLowerCase()), all = behind.length ? `, and a better number than the rival on ${listed(behind)} too` : '';
  if (lost > 0) return { held: by === is ? '' : `${lost === 1 ? 'One motor' : `${lost} motors`} of the first lot ${lost === 1 ? 'was' : 'were'} lost. At level 4 that keeps the medal at silver: these ${s.total} points would otherwise be ${name(by)}.`, ahead: is === 'bronze' ? `${more('silver')} more for silver` : `Gold takes a first lot with no motor lost${s.total < from('gold') ? `, and ${more('gold')} more points` : ''}` };
  if (is === 'platinum') return { held: '', ahead: '' }; if (by === 'platinum') return { held: `At level 4 platinum also takes a better number than the rival on all four lines. Here the rival is still ahead on ${listed(behind)}.`, ahead: `Platinum takes a better number than the rival on ${listed(behind)} too` };
  return { held: '', ahead: is === 'gold' ? `${more('platinum')} more for platinum${all}` : `${more(is === 'silver' ? 'gold' : 'silver')} more for ${is === 'silver' ? 'gold' : 'silver'}` };
}
/** The score out of its parts. `pass`: every line of the order is met. `call`: points of the first call, 0 to 100. `ended`: the batch as it was fired, if it was. `d`: the design, so that the advice asks for nothing that it has already. */
export function tally(o: Order, p: { pass: boolean; bid: Pick<Bid, LineKeyOfBid> & { plan?: Plan; basis?: Basis; design?: MotorDesign }; call: number; ended?: Ended | null; /** What brings points on this motor (paidSays in pays.ts). */ paid?: Known['paid'] }, d: MotorDesign | undefined = p.bid.design): Score {
  const taken = !p.ended || accepted(p.ended, p.ended.lost), counts = p.pass && taken, state = !p.pass ? 'misses' : !p.ended ? 'ready' : taken ? 'accepted' : 'rejected', lines = compare(o, p.bid, p.ended).map((l) => (counts ? l : { ...l, points: 0 })), call = Math.max(0, Math.min(100, p.call || 0));
  const total = counts ? Math.round((1 - CALL_SHARE) * weighed(lines) + CALL_SHARE * call) : 0, may = mayLose(p.ended?.qty ?? o.qty), e = p.ended;
  const verdict = state === 'misses' ? 'The motor misses a line of the contract, so it cannot be delivered.' : state === 'ready' ? 'The motor meets every line of the contract.' : e!.qty === 1 ? (taken ? 'The one motor was good, so it was accepted.' : 'The one motor was lost, so there was nothing to deliver.') : `${e!.lost ? `${e!.lost} of ${e!.qty.toLocaleString('en-GB')}` : `None of the ${e!.qty.toLocaleString('en-GB')}`} motors ${e!.lost === 1 ? 'was' : 'were'} lost. This customer takes at most ${may} lost in a batch of ${e!.qty.toLocaleString('en-GB')}, so it was ${taken ? 'accepted' : 'sent back'}.`;
  return { state, pass: p.pass, lines, call, total, medal: counts ? medalOf(o, total, lines, e ? e.first ?? e.lost : 0) : null, verdict, advice: counts ? adviceOf(lines, call, { ...p.bid, d, o, paid: p.paid }) : '' };
}
// ---- the advice ----

/** What the advice can look at. Without the design and its plan it stays general. */
export interface Known { plan?: Plan; basis?: Basis; d?: MotorDesign; o?: Order; /** What brings points on this very motor (paidSays in pays.ts). It takes the place of what usually moves a line, which can cost more than it brings. */ paid?: (key: LineKey) => string }
/** What a plan loses most motors to, and null if it lost none on paper. `short`: too little impulse. `undelivered`: no case passed its tests. */
export function worstOf({ by, short, undelivered }: Pick<Plan['risk'], 'by' | 'short' | 'undelivered'>) {
  const all = { ...by, short, undelivered }, k = (Object.keys(all) as (keyof typeof all)[]).reduce((a, q) => (all[q] > all[a] ? q : a)); return all[k] > 0 ? k : null;
}
/** "a", "a, or b", "a, b, or c". Whatever is false is left out: the design has it already, or it cannot be done. */
const either = (...v: (string | false | undefined)[]) => { const q = v.filter(Boolean); return q.length < 2 ? q[0] || '' : `${q.slice(0, -1).join(', ')}, or ${q[q.length - 1]}`; };
const limitOf = (o: Order | undefined, key: Extra['key']) => o?.extra.find((e) => e.key === key)?.limit, room = (d: MotorDesign, key: 'wall' | 'grainLength') => d[key] < rangeOf(FIELDS.find((f) => f.key === key)!, d)[1];
/** The same motor with a round bore from end to end, in as many segments as keep it level enough for the order. Null if that cannot be, if it has one or no port at all, or if the customer wants a short burn or two levels: a round bore leaves a thick web, and makes one level. */
function roundOf(d: MotorDesign, o?: Order): MotorDesign | null {
  if (d.port.kind === 'end' || (d.port.kind === 'circular' && !d.rear && !d.grooves) || limitOf(o, 'burnMax') !== undefined || limitOf(o, 'boost') !== undefined) return null; const { rear: _r, grooves: _g, draft: _d, hotInsulation: _h, ...one } = d;
  return [2, 3, 4].map((segments): MotorDesign => ({ ...setPort(one, 'circular'), segments, ends: 2 })).find((e) => !o || fire(e, { tempC: T_REF, holds: true }, burnBackOf(e)).areaRatio <= o.areaRatio) ?? null;
}
/** Can thicker insulation, up to twice of what there is, hold where a crack or a bad bond lets the gas through to it from ignition? */
function shields(d: MotorDesign, o: Order | undefined, basis: Basis) {
  const e = { ...d, insulation: Math.min(2 * d.insulation, rangeOf(FIELDS.find((f) => f.key === 'insulation')!, d)[1]) }, bb = burnBackOf(e); return wallHeat(e, fire(e, { tempC: o?.tHot ?? basis.hot, holds: true }, bb), bb.web) < basis.limit;
}
/** Is there a place where the flame comes early, so that only that has to have thick insulation? */
const early = (d: MotorDesign) => !d.hotInsulation && insulationZones({ ...d, hotInsulation: 2 * d.insulation }).length > 1;
/**
 * Some motors of a batch run hotter than the drawing, above all because their insulation holds the heat back less well. So the case of the hottest firing should stay some way under its limit: far enough that no more than one motor in 500 is lost to the
 * heat after the burn. How far depends on the days of the contract (heatSpare in make.ts). 
 * Measured on the demonstration and the nine motors of the chief engineer, with both thicknesses set for it (version 7): just at the limit 2 to 8% of the motors were lost to it, and with the spare that this asks for (5 to 9%) no more than 0.2%.
 * In c-6, whose motors are all fired on nearly the same cold day, 40% were lost just at the limit, and it asks for 18%.
 */
const HARDLY = 1 / 500, calmUnder = (basis: Basis) => Math.max(0.03, heatSpare(basis, HARDLY));
/** Could some of the insulation be thinner, on the tube or at the ends? Then the case still stays as far under its limit as the scatter of a batch asks for, and 5 °C under the limit of its outside, which is about what 0.1 mm is worth. */
function spare(d: MotorDesign, o: Order, basis?: Basis) {
  const b = bondOf(d, fire(d, { tempC: o.tHot, holds: true }, burnBackOf(d)), metalOf(d).heat), most = (1 - (basis ? calmUnder(basis) : 0.1)) * caseLimit(d, o), skin = (limitOf(o, 'skin') ?? Infinity) - 5; return [b.tube, b.ends].some((s) => s.peak < most && s.skin < skin);
}
/** Is there a propellant with more impulse for each kg in this nozzle, by 1% or more, that the lines on the exhaust and the action time allow? Each with the part of its c* that burns in the time that its gas stays inside. */
function richer(d: MotorDesign, o: Order | undefined, p: number) {
  const isp = (key?: string) => { const e = { ...d, propellant: key ?? d.propellant }, q = propOf(e); return q.cStar * burnedShare(q, stay) * thrustCoefficient(q.gamma, (d.exitD / d.throatD) ** 2, p, P_AMB, exitLoss(d, (d.exitD / d.throatD) ** 2)).cf * (1 - nozzleLoss(e).particles); }, rate = (q: { a: number; n: number }) => q.a * 7 ** q.n, now = rate(propOf(d)), bb = burnBackOf(d), half = bb.steps[Math.floor(bb.steps.length / 2)], own = propOf(d), stay = 1000 * stayTime(half.portArea * d.grainLength, (Math.PI / 4) * d.throatD ** 2, own.cStar, own.gamma), ash = limitOf(o, 'ash') ?? 1;
  return Object.entries(PROPELLANTS).some(([key, q]) => q.ash <= ash && !(limitOf(o, 'burnMin') && rate(q) > 1.5 * now) && !(limitOf(o, 'burnMax') && rate(q) < now / 1.5) && isp(key) > 1.01 * isp());
}
/** The way out of the largest loss. */
function lossHint({ plan, basis, d, o }: Known): string {
  if (!plan || !d) return 'What usually moves it: a better inspection, a proof test, or more margin.'; const m = plan.make, wound = isWound(d), usually = 'What usually moves it:', { short } = plan.risk;
  const longer = room(d, 'grainLength') && overall(d).length + 0.02 * d.grainLength <= (limitOf(o, 'length') ?? Infinity), tuned = short > 0; // motors that miss the impulse already: a thicker wall alone takes room from the charge, and then more of them do
  const thicker = room(d, 'wall') && (tuned ? `a thicker wall with ${longer ? 'a slightly longer charge' : 'a little more propellant in the same length'}` : 'a thicker wall');
  switch (worstOf(plan.risk)) {
    case null: return `On paper this plan loses ${oneIn(0, plan.risk.n)}, so what was lost was bad luck.`;
    case 'flaw': { const kic = TOUGH[d.caseMat ?? 'd6ac']?.kic; return `Here most losses start at ${wound ? 'damage' : 'flaws'} in the case. ${usually} ${either(m.look === 'none' ? 'an inspection of the case' : m.look !== 'both' && m.look !== 'ct' && 'a better inspection', m.route === 'lpbf' && !m.hip && 'hot isostatic pressing', !m.proof && 'a proof test', !wound && Object.values(TOUGH).some((q) => q.kic > kic) && 'a tougher metal', thicker)}.`; }
    case 'charge': { const burns = !basis || Math.max(...basis.bare) > basis.limit; return `Here most losses start in the charge${burns && d.hotInsulation ? ', where a crack or a bad bond lays the thin insulation bare' : ''}. ${usually} ${either(m.charge === 'xray' ? (!basis || adds(d, basis)) && 'a borescope besides the X-ray' : m.charge !== 'both' && 'an X-ray of the charge', !burns ? thicker : d.hotInsulation ? 'thick insulation everywhere' : !basis || shields(d, o, basis) ? 'insulation that holds even behind a crack' : metalOf(d).maxT < 400 && 'a case that stands more heat') || 'more insulation and a thicker wall'}.`; }
    case 'heat': { const last = basis?.walls[basis.walls.length - 1].sound, ends = last?.hot === 'ends', place = !ends ? ' behind the charge' : aftInsulOf(d) === endInsulOf(d) ? ' at the ends' : last?.ends.aft ? ' at the nozzle end' : ' at the front end', wound = isWound(d), limit = basis?.limit ?? Infinity;
      if (last && last.when > last.burnEnd) return `Here sound motors are lost after the burn: heat soaks through the insulation${place}, and the case passes its limit of ${limit} °C. ${usually} ${either(`thicker insulation there, to stay ${Math.ceil(100 * calmUnder(basis!) - 0.01)}% under it on the hottest day`, metalOf(d).maxT <= limit && metalOf(d).maxT < (o?.tCase ?? 200) && 'a case that stands more heat')}. No check of the case finds this.`; return `Here sound motors burn through on hot days: the heat comes through the insulation${basis ? place : ''} while the pressure is on${wound ? `, and the resin of a wound case stands only ${metalOf(d).maxT} °C` : ''}. ${usually} ${either('thicker insulation there', metalOf(d).maxT < 200 && 'a case that stands more heat')}. No check of the case finds this.`; }
    case 'design': return `Here sound motors fail too. ${usually} more margin in the wall and in the closure.`;
    case 'short': return `Here most losses are motors with too little push. ${usually} ${longer ? 'a slightly longer charge' : 'a little more propellant in the same length, with a smaller port or thinner insulation'}.`;
    case 'undelivered': return `Here most losses are motors that the shop cannot deliver, because no case passes its tests. ${usually} ${either(thicker, m.proof > 1.1 ? 'a milder proof test' : m.proof > 0 && 'no proof test')}.`;
  }
}
const without = (d: MotorDesign, key: 'nozzles' | 'hotInsulation' | 'grooves' | 'contour' | 'profile'): MotorDesign => { const e = { ...d }; delete e[key]; return e; };
/** The step that holds up the date most: for every part that could be got or made sooner, the days that the whole batch gains by it. Only what the order allows counts. */
function slowest(d: MotorDesign, plan: Plan, o?: Order, floor?: Floor) {
  const days = (e: MotorDesign) => schedule(stepsOf(e, plan.qty, undefined, floor)).days, now = days(d), wear = limitOf(o, 'wear'), bb = wear === undefined ? null : burnBackOf(d), holds = (e: MotorDesign) => { if (!bb) return true; const f = fire(e, { tempC: T_REF, holds: true }, bb); return 100 * ((f.frames[f.frames.length - 1].throat / d.throatD) ** 2 - 1) <= wear!; }, round = roundOf(d, o);
  const ways: [string[], MotorDesign[]][] = [[['stock', 'tool', 'case'], Object.keys(CASE_METALS).flatMap((mat) => routesFor(mat).map((route) => setMake(setMetal(d, mat), { route })))], [['look'], [setMake(d, { look: 'none' })]], [['proof'], [setMake(d, { proof: 0 })]], [['chargeLook'], [setMake(d, { charge: 'none' })]], [['core'], round ? [round] : []],
    [['nozzle'], [without(d, 'nozzles')]], [['line'], [without(d, 'hotInsulation')]], [['cast'], [without(d, 'grooves')]], [['throat'], Object.keys(INSERTS).map((insert) => ({ ...d, insert })).filter(holds)], [['cone'], Object.keys(CONES).flatMap((coneMat) => [{ ...d, coneMat }, { ...without(without(d, 'contour'), 'profile'), coneMat }])], [['blank'], Object.keys(CLOSURES).map((closureMat) => ({ ...d, closureMat }))]];
  return ways.map(([keys, to]) => ({ step: plan.slots.filter((s) => s.critical && keys.includes(s.key)).sort((a, b) => b.days - a.days)[0], gain: now - Math.min(now, ...to.map(days)) })).filter((w) => w.step && w.gain >= 1).sort((a, b) => b.gain - a.gain)[0]?.step;
}
const NOTHING = { case: 0, insulation: 0, throat: 0, cone: 0, closure: 0, plug: 0 } satisfies Masses;
/** What usually moves a line, as far as it is still open to this design. */
function hint(key: LineKey, k: Known): string {
  const { plan, basis, d, o } = k; if (key === 'reliability') return lossHint(k);
  if (key === 'mass') {
    const light = (q: { uts: number; eff: number; rho: number }) => (q.uts * q.eff) / q.rho, now = d && light(metalOf(d)), m = d && massOf(d, basis?.charge ?? 0); // strength for its weight
    const lighter = !now || !m || Object.values(CASE_METALS).some((q) => m.parts.case * (1 - now / light(q)) > 0.01 * m.total); // a thin wound case is so light already that a stronger fibre takes nothing off the motor
    return `What usually moves it: ${either(lighter && 'a case with more strength for its weight', (!d || !o || spare(d, o, basis)) && 'insulation that is only as thick as it must be', !!d && early(d) && 'insulation that is thick only where the flame comes early', (!d || richer(d, o, basis?.peak[1] ?? 7)) && 'a propellant with more push for each kg') || 'no more wall, bolts and charge than the lines ask for'}.`;
  }
  if (key === 'cost') {
    const rows = plan ? [...plan.bill.rows.filter((r) => r.key !== 'assembly').map((r) => ({ name: r.name.toLowerCase(), one: r.each + r.once / plan.qty })), { name: 'work done again', one: plan.bill.rework / plan.qty }].sort((a, b) => b.one - a.one) : []; // the assembly goes with the size of the motor alone
    const round = d && roundOf(d, o), core = (e: MotorDesign) => billOf(e, NOTHING, basis?.charge ?? 0, plan!.qty, undefined, basis?.floor).one, simple = !d || (round && (!plan || core(d) - core(round) > 0.02 * plan.cost)); // in a large batch the core costs next to nothing
    return `What usually moves it: ${rows.length ? `the largest parts of your bill, here the ${rows[0].name} (${sayLine('cost', rows[0].one)} for each motor) and the ${rows[1].name} (${sayLine('cost', rows[1].one)})` : 'a cheaper route for the case'}${simple ? `, and a round bore${d?.rear || d?.grooves ? ' from end to end' : ''}, because its core is simple` : ''}.`;
  }
  const s = d && plan && slowest(d, plan, o, basis?.floor), aside = d && plan && !d.mount && !d.hotInsulation && !isFree(d.port) ? schedule(stepsOf(d, plan.qty, undefined, basis?.floor)).days - Math.min(...Object.values(MOUNTS).map((m) => schedule(stepsOf({ ...d, mount: scaledMount(m, d.caseOd / 200) }, plan.qty, undefined, basis?.floor)).days)) : 0, beside = aside >= 3 ? ` A charge that is made beside the case, loose or potted, would save up to ${Math.floor(aside)} days, and take some room from the propellant.` : '';
  return s ? `What usually moves it: the step that the date waits for, here the ${s.name[0].toLowerCase()}${s.name.slice(1)} (${Math.round(s.days)} days).${beside}` : `What usually moves it: all the steps that set the date together, because no single one does. The Make tab shows them.${beside}`;
}
/** The points of the total that a line still leaves open, and the line that leaves most. The check and the report after the batch both ask here, so they name the same one. */
export const leftIn = (q: Pick<ScoreLine, 'weight' | 'points'>) => ((1 - CALL_SHARE) * q.weight * (100 - q.points)) / 100;
export const mostIn = (lines: ScoreLine[]) => [...lines].sort((a, b) => leftIn(b) - leftIn(a))[0];
/** The name of a line in the middle of a sentence, with the two values. */
export const sayIn = (l: ScoreLine) => `${NAMES[l.key].toLowerCase()}${l.key === 'reliability' ? '' : l.said.yours === l.said.rivals ? ` (${l.said.yours}, as the rival)` : ` (${l.said.yours}, the rival ${l.said.rivals})`}`;
/** What usually moves a line of this design, in the words of the advice. most.ts takes only the places out of it. */
export const movesIt = (key: LineKey, k: Known) => hint(key, k);
/** Where the most was left to win for this customer, and what usually moves it. The call is locked after the first firing, so the best of the four lines always comes with it. */
export function adviceOf(lines: ScoreLine[], call: number, k: Known = {}): string {
  const l = mostIn(lines), more = leftIn(l), calls = CALL_SHARE * (100 - call); if (Math.max(more, calls) < 0.5) return 'There is nothing left to win on this contract.';
  const rest = more < 0.5 ? '' : `most to win is in the ${sayIn(l)}. ${k.paid ? `${hint(l.key, k).split('What usually moves it:')[0].trim()} ${k.paid(l.key)}`.trim() : hint(l.key, k)}`;
  return calls <= more ? `The ${rest}` : `The most that was left to win was your call: before the first firing, work out what the temperature does to the highest pressure and to the time of the push.${rest && ` After that, the ${rest}`}`;
}
/** The causes of a burst that came from the shop. The others lie in the drawing. */
const SHOP: Cause[] = ['flaw', 'damage', 'crack', 'unbond'];
/** Did the first motor have a fault, so that its call counts against the motor as drawn? A crack or a bad bond in its charge is one. One that was lost: if the cause came from the shop. One that burned to its end: also if it reads further from its drawing than scatter and the gauge explain (`far`, stray.ts); a burst cuts its curve short, so that says nothing there. */
export const faulty = (d: Bid['design'], u: Unit, r: Result, b: Basis, far: Stray | null): boolean => !!u.crack || (r.lost !== 'burst' && !!far) || (!!r.lost && SHOP.includes(explain(d, u, r, b).cause));
/** Review, plan, make and fire a design for an order. The first motor that left the shop is the acceptance firing that `call` was made for. About 3 ms for each motor, and 50 ms besides. */
export function scoreOf(o: Order, d: Bid['design'], call: Call | null, seed = o.seed, floor?: Floor): Score {
  const bb = burnBackOf(d), r = review(d, bb, o), bid = bidOf(d, o, bb, undefined, undefined, floor); if (!r.pass) return tally(o, { pass: false, bid, call: 0 });
  const lot = deliver(d, o, bb, seed, floor), shots = lot.made.units.map((_, i) => quickOne(lot, i)), first = shots.find((s) => s.result);
  const heard = () => { const drawn = fire(d, { tempC: first!.tempC, holds: true }, bb), r = first!.result!; return faulty(d, first!.unit, r, lot.basis, strayOf(d, drawn.peak, r.firing.peak)) ? drawn : r.firing; };
  return tally(o, { pass: true, bid, call: call && first ? callScore(call, heard()) : 0, ended: { lost: shots.filter((s) => !s.ok).length, qty: o.qty, first: shots.filter((s) => !s.ok && inFirstLot(s.i, o.qty)).length } });
}

const pct = (v: number) => `${Math.round(100 * v)}%`;
/** The rules in words, for the page. */
export const RULES = [
  'Your motor has to meet every line of the contract, or it cannot be delivered. Its materials and its fuel come from the lists, with the numbers that they have there.',
  'Then it is compared with the motor of a rival: another company that wants the same job. Four things count: weight, cost, delivery and failures. The percentages in the contract say how much each one counts.',
  `As good as the rival brings 50 points, better brings more. 100 points take ${pct(SPAN.mass)} less weight, ${pct(SPAN.cost)} less cost or ${pct(SPAN.days)} fewer days. For failures they take a plan that loses no more than ${oneIn(LOST.best)} motors, or half as many as the rival if that is fewer.`,
  `Then the motors are fired. A batch is made in ten lots. The customer takes one failed motor for every ${ONE_IN}, or part of ${ONE_IN}, in each lot: ${mayLose(80)} of 80, ${mayLose(600)} of 600, but never more than a fifth. Each one costs points, and one too many sends the batch back.`,
  `Before the first firing you say what the gauges will read. That call is ${pct(CALL_SHARE)} of the score. Each number brings 100 points when it is exact, and none when it is ${pct(CALL_SPAN)} off. A burst counts too. If the shop left a fault in that motor, the drawing counts instead.`,
  `Medals. Bronze: a batch that the customer takes. ${['silver', 'gold', 'platinum'].map((k) => { const m = MEDALS.find((q) => q.key === k)!; return `${m.name}: ${m.from} points`; }).join('. ')}.`,
];
