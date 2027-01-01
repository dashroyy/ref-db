// What brings points: after a check that meets every line, the changes to this very motor that are worth more than they cost, by the sums of the game itself. Pure.
//
//   for (const _ of paysSteps(d, bb, t))   tries one change at a time (some 10 to 40 ms a step). Returns them, the one with most points first, at most one for each row; [] when no single change brings any
//   paidRows(key, ways)                    the rows that a hint may name: of the line that leaves most, or else of the whole motor, and whether the line itself has one
//   paidSays(key, ways)                    the same in a sentence for the report, which also says the option, or the way to turn the size
//
// The advice named what usually moves a line. On the first contract that was the inspection of the charge, and each of its rows cost points: a player followed it and fell from 41.7 to 33.7. So a row is named only if one of its options,
// or a step of its size, keeps every line met and the batch taken, and leaves the offer worth more on paper, its money and its days counted. The search sorts all changes by what mass, price and days say (under a millisecond each), and
// tries the best of them in earnest, and every one that could save lost motors, because only the whole plan knows those.
// Where none of these brings half a point the search goes on over every other row: each size a step both ways, and then, if that is no help either, each option that could still bring it. A player of the fourth contract read “No single change to this motor brings
// more points”, took two pins of twelve away and had more: the pins had never been tried.
// Two inspections can pay together where neither does alone: while one fault still spoils most lots, it is of little use to find the other. On a second contract an X-ray of the charge alone cost points, and with both looks at the case it
// took the offer from 42.8 to 60.3. So two that save motors, and pay nothing alone, are tried together, and the best two are named as a pair where they bring more than any single change.
import type { BurnBack } from '../grain.ts';
import { burnBackOf, fieldsOf, getField, setField } from './contract.ts';
import { aheadOf, type Ahead } from './ahead.ts';
import { FELT } from './trade.ts';
import { billOf } from './cost.ts';
import { makeOf, setMake } from './make.ts';
import { MAKE_WORDS, TRIED, choiceWord } from './costways.ts';
import { addedIn, choicesOf as groupsOf, planOf, soundOf, type Terms } from './making.ts';
import { massOf } from './mass.ts';
import { sizeWord } from './most.ts';
import type { MotorDesign } from './motor.ts';
import { CHOICES, choiceOf, choicesOf, offered, type Part } from './options.ts';
import { lostOf } from './path.ts';
import type { Place } from './places.ts';
import { schedule, stepsOf } from './plan.ts';
import { CALL_SHARE, compare, type LineKey } from './score.ts';
import { linesFor, swap } from './swap.ts';
import { bidFrom, worthOf, type Offer } from './worth.ts';

/** `word`: the row by its name on the page. `how`: its option, or the way to turn the size. `gain`: points on paper. `lines`: what each line of the score gains or loses by it. `d`: the motor with it. */
export interface Way { word: string; how: string; /** A size: what it is set to, “2.1 mm”. The sentence said “Wall” alone, and a player turned it the wrong way and lost 7 points. */ value?: string; /** A choice: the option by its key, so that its list opens at it. */ v?: string; to: Place; gain: number; lines: Record<LineKey, number>; d: MotorDesign; /** What its batch would bring (ahead.ts), so that the card can say what the points do to the money, in the words of Make (trade.ts). */ a?: Pick<Ahead, 'batch' | 'qty'>; /** What it would bring for the batch against now, £. */ more?: number; /** It brings this only together with a second one: then `d`, `gain` and `lines` are those of both. */ and?: Pick<Way, 'word' | 'how' | 'to'> }
/** Below this a row says "same points" (sayWorth). */
const LEAST = 0.05, TRY = 18, FULL = 6; // of what it is made of: as many are held against the lines, and as many get a whole plan
/** A hint names nothing for less than half a point, which is what a line has to leave open to be worth a sentence (most.ts), and no more than three rows. */
const NAMED = 0.5, ROWS = 3;
/** The sizes that a player turns for weight, price and days, and how far each is tried, as a share. The first step says whether it pays; the best of them counts. */
const SIZES = ['grainLength', 'wall', 'insulation', 'endInsulation'], SHARES = [0.03, 0.08, 0.14];
/** What no search turns: the core with a draught, and a nozzle that the player has drawn. */
const LEFT_ALONE = /^(draft|profile\.)/;
/** The way to turn a size, in the words of its row. */
const turned = (f: { key: string; label: string; unit: string; step: number }, up: boolean) => (f.key === 'grainLength' || f.key === 'tubeL' ? (up ? 'longer' : 'shorter') : /wall|insul|thick/i.test(f.key + f.label) ? (up ? 'thicker' : 'thinner') : !f.unit && f.step >= 1 ? (up ? 'more' : 'fewer') : up ? 'larger' : 'smaller');
/** A size set as its row sets it: the charge length takes the nozzle along, as the tick under it does, or the promise would not come true for the hand that types the same number. */
export const turnTo = (d: MotorDesign, key: string, v: number): MotorDesign => setField(d, key, v, false, key === 'grainLength');
const figure = (v: number, unit: string) => `${+v.toFixed(3)}${unit === '°' ? '°' : unit ? ` ${unit}` : ''}`;
const KEYS: LineKey[] = ['mass', 'cost', 'days', 'reliability'];
/** It gives back what is known so far once, when the long search over every other row begins: a report that cannot wait takes that. */
export function* paysSteps(d: MotorDesign, bb: BurnBack, t: Terms): Generator<void | Way[], Way[]> {
  const o = t.order; if (!o) return []; const p = planOf(d, bb, t), charge = soundOf(d, bb, t).b.charge, own = massOf(d, charge), now = bidFrom(own.total, p), worth = worthOf(o, now), was = compare(o, now), back = lostOf(d, p).back, batch = aheadOf(o, p).batch; yield;
  const floor = t.floor, bare = (e: MotorDesign, kg: number) => billOf(e, massOf(e, kg).parts, kg, t.qty, undefined, floor).one, days = (e: MotorDesign) => schedule(stepsOf(e, t.qty, undefined, floor)).days, money = bare(d, charge), time = days(d);
  /** What a change would be worth if it lost as many motors as now: under a millisecond. */
  const rough = (e: MotorDesign) => { const kg = charge * (e.grainLength / d.grainLength); return worthOf(o, { mass: massOf(e, kg).total, cost: p.cost + bare(e, kg) - money, days: p.days + days(e) - time, lost: now.lost }) - worth; };
  const best = new Map<string, Way>(), keep = (w: Way) => { const was_ = best.get(w.word); if (w.gain > LEAST && w.gain > (was_?.gain ?? 0)) best.set(w.word, w); };
  /** In earnest: the lines, and then the plan with its lost motors. Null: it misses a line, or the batch would probably come back. */
  const tried = (e: MotorDesign, same: boolean): { gain: number; lines: Way['lines']; a: Way['a']; more: number } & { saves: boolean } | null => {
    if (!linesFor(e, o).pass) return null; const b2 = same ? bb : burnBackOf(e), p2 = planOf(e, b2, t); if (!back && lostOf(e, p2).back) return null; const to: Offer = bidFrom(massOf(e, same ? charge : soundOf(e, b2, t).b.charge).total, p2), is = compare(o, to);
    const a2 = aheadOf(o, p2); return { gain: worthOf(o, to) - worth, a: a2, more: a2.batch - batch, saves: to.lost < now.lost, lines: Object.fromEntries(KEYS.map((k) => { const a = was.find((l) => l.key === k)!, b = is.find((l) => l.key === k)!; return [k, ((1 - CALL_SHARE) * a.weight * (b.points - a.points)) / 100]; })) as Way['lines'] };
  };
  // how it is made and inspected: the page works all of these out anyway, for the rows of Make
  const alone: { key: keyof typeof MAKE_WORDS; word: string; how: string; d: MotorDesign; pays: boolean }[] = [];
  for (const g of groupsOf(d, addedIn(t))) for (const q of g.options) if (!q.chosen) { const r = tried(q.design, true); if (r) { const { saves, ...of } = r, w = { word: MAKE_WORDS[g.key], how: q.name, d: q.design }; keep({ ...w, to: { make: g.key }, ...of }); if (saves) alone.push({ ...w, key: g.key, pays: of.gain >= NAMED }); } yield; }
  // two of them together, where neither pays alone
  let pair: Way | null = null; for (const [i, a] of alone.entries()) for (const b of alone.slice(i + 1)) if (a.key !== b.key && !a.pays && !b.pays) { const e = setMake(a.d, { [b.key]: makeOf(b.d)[b.key] }), r = makeOf(e)[a.key] === makeOf(a.d)[a.key] ? tried(e, true) : null; yield; if (r && r.gain >= NAMED && r.gain > (pair?.gain ?? 0)) { const { saves: _, ...of } = r; pair = { word: a.word, how: a.how, to: { make: a.key }, d: e, ...of, and: { word: b.word, how: b.how, to: { make: b.key } } }; } }
  // what it is made of: the best few by their weight, price and days
  const all: { word: string; how: string; v: string; to: Place; of: () => MotorDesign; by: number }[] = [];
  for (const key of [...TRIED, 'port']) { const c = choiceOf(key); if (!choicesOf(c.part, d).includes(c)) continue; for (const { option, no } of offered(c, d, o)) if (!no && option.v !== c.now(d)) { const sized = () => swap(d, c, option.v).design, e = key === 'caseMat' ? sized() : c.set(d, option.v); /* a metal is judged with the wall that it needs; the throat of another propellant takes longer to size */ if (e !== d) all.push({ word: choiceWord(c), how: option.name, v: option.v, to: { part: c.part, choice: key }, of: sized, by: rough(e) }); } yield; }
  let full = 0; for (const { of, by: _, ...c } of all.filter((q) => q.by > LEAST).sort((a, b) => b.by - a.by).slice(0, TRY)) { const e = of(); yield; const r = tried(e, false); yield; if (!r) continue; keep({ ...c, d: e, gain: r.gain, lines: r.lines, a: r.a, more: r.more }); if (++full >= FULL) break; }
  // its sizes, one way and the other, as far as each step is better than the one before
  const fields = fieldsOf(d, false), sizes = function* (all: typeof fields, worthIt: (e: MotorDesign) => boolean): Generator<void, void> { for (const f of all) for (const up of [-1, 1]) { const size = f.key, from = getField(d, size); let top = LEAST, last = from; for (const s of SHARES) { const e = turnTo(d, size, from + up * Math.max(from * s, last === from ? f.step : 0)), v = getField(e, size); if (!Number.isFinite(v) || (v - last) * up <= 0) continue; last = v; if (!worthIt(e)) break; const r = tried(e, false); yield; if (!r || r.gain <= top) break; top = r.gain; keep({ word: sizeWord(f), how: turned(f, up > 0), value: figure(v, f.unit), to: { part: f.part as Part, size }, d: e, gain: r.gain, lines: r.lines, a: r.a, more: r.more }); } } };
  yield* sizes(SIZES.flatMap((k) => fields.find((f) => f.key === k) ?? []), () => true);
  // none of these brings half a point: then every other row, before the page says that nothing does. `spare`: what the lost motors still cost the offer. An option that is worth less by more than that cannot bring anything
  const found = () => [...best.values()].some((w) => w.gain >= NAMED); if (!found() && !pair) { yield [...best.values()];
    const rel = was.find((l) => l.key === 'reliability')!, spare = ((1 - CALL_SHARE) * rel.weight * (100 - rel.points)) / 100, had = new Set(all.filter((q) => q.by > LEAST).sort((a, b) => b.by - a.by).slice(0, TRY));
    yield* sizes(fields.filter((f) => !SIZES.includes(f.key) && !LEFT_ALONE.test(f.key)), (e) => e.port !== d.port || e.rear !== d.rear || rough(e) + spare >= NAMED);
    if (!found()) for (const c of CHOICES) { if (TRIED.includes(c.key) || c.key === 'port' || LEFT_ALONE.test(c.key) || !choicesOf(c.part, d).includes(c)) continue; for (const { option, no } of offered(c, d, o)) if (!no && option.v !== c.now(d) && option.v !== 'drawn') { const e = c.set(d, option.v); if (e !== d) all.push({ word: choiceWord(c), how: option.name, v: option.v, to: { part: c.part, choice: c.key }, of: () => swap(d, c, option.v).design, by: rough(e) }); } yield; }
    if (!found()) for (const q of all) { if (had.has(q) || q.by + spare < NAMED) continue; const { of, by: _, ...c } = q, e = of(); yield; const r = tried(e, false); yield; if (r) keep({ ...c, d: e, gain: r.gain, lines: r.lines, a: r.a, more: r.more }); }
  }
  const ways = [...best.values()].sort((a, b) => b.gain - a.gain); return pair && pair.gain > (ways[0]?.gain ?? 0) ? [pair, ...ways] : ways; // a pair is two changes at once: it is named only where it brings more than any single one
}
/** All of it at once, for the tests and for a report that cannot wait. */
export function paysOf(d: MotorDesign, bb: BurnBack, t: Terms): Way[] { const g = paysSteps(d, bb, t); for (;;) { const s = g.next(); if (s.done) return s.value; } }

/** The rows are those that bring most, whatever they move: on the sixth contract the list named the rows of one line alone, and only Make said that the charge without an inspection brings 3 points and £390,000. A step that brings points and the most money for the
 * batch takes the last place where it has at least half the points of the row that stood there. `mine`: a change that pays moves the line that was asked about. If none does, the words before the rows say so. */
export function paidRows(key: LineKey, ways: Way[]): { mine: boolean; rows: Way[] } {
  const all = ways.filter((w) => w.gain >= NAMED).sort((a, b) => b.gain - a.gain), rows = all.slice(0, ROWS), rich = all.filter((w) => (w.more ?? 0) >= FELT).sort((a, b) => b.more! - a.more!)[0], last = rows[ROWS - 1];
  if (rich && last && !rows.includes(rich) && rich.gain >= last.gain / 2) rows[ROWS - 1] = rich; return { mine: all.some((w) => w.lines[key] >= NAMED), rows };
}
/** What stands before the rows, on the card and in the report. `big`: the step of this contract that takes more than one change (bigstep.ts). It goes first: the first contract of the campaign turned on the material of the case, and the card said
 * that no change there was worth its price. */
export const paidLead = (q: { mine: boolean; rows: unknown[] }, big = '') => (big ? `${big}${q.rows.length ? ' Smaller steps:' : ''}` : q.mine ? 'What brings points:' : q.rows.length ? 'No change there is worth its price on this motor. What brings points:' : 'No single change that was tried on this motor brings half a point.');
export const plus = (w: Pick<Way, 'gain'>) => `+${w.gain.toFixed(1)}`;
/** What to do with the row, in brackets or behind its name: “thicker: 2.1 mm”, or the option. */
export const howTo = (w: Pick<Way, 'how' | 'value'>) => (w.value ? `${w.how}: ${w.value}` : w.how);
export const paidSays = (key: LineKey, ways: Way[], big = '') => { const q = paidRows(key, ways); return `${paidLead(q, big)}${q.rows.length ? ` ${q.rows.map((w) => (w.and ? `${w.word} (${w.how}) together with ${w.and.word} (${w.and.how}): ${plus(w)}` : `${w.word} (${howTo(w)}${w.value ? ',' : ':'} ${plus(w)})`)).join(', ')}.` : ''}`; };
