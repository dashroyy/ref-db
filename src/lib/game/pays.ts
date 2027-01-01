// What brings points: after a check that meets every line, the changes to this very motor that are worth more than they cost, by the sums of the game itself. Pure.
//
//   for (const _ of paysSteps(d, bb, t))   tries one change at a time (some 10 to 40 ms a step). Returns them, the one with most points first, at most one for each row; [] when no single change brings any
//   paidRows(key, ways)                    the rows that a hint may name: of the line that leaves most, or else of the whole motor, and whether the line itself has one
//   paidSays(key, ways)                    the same in a sentence for the report, which also says the option, or the way to turn the size
//
// The advice named what usually moves a line. On the first contract that was the inspection of the charge, and each of its rows cost points: a player followed it and fell from 41.7 to 33.7. So a row is named only if one of its options,
// or a step of its size, keeps every line met and the batch taken, and leaves the offer worth more on paper, its money and its days counted. The search sorts all changes by what mass, price and days say (under a millisecond each), and
// tries the best of them in earnest, and every one that could save lost motors, because only the whole plan knows those.
// Two inspections can pay together where neither does alone: while one fault still spoils most lots, it is of little use to find the other. On a second contract an X-ray of the charge alone cost points, and with both looks at the case it
// took the offer from 42.8 to 60.3. So two that save motors, and pay nothing alone, are tried together, and the best two are named as a pair where they bring more than any single change.
import type { BurnBack } from '../grain.ts';
import { burnBackOf, fieldsOf, getField, setField } from './contract.ts';
import { aheadOf, type Ahead } from './ahead.ts';
import { billOf } from './cost.ts';
import { makeOf, setMake } from './make.ts';
import { MAKE_WORDS, TRIED, choiceWord } from './costways.ts';
import { addedIn, choicesOf as groupsOf, planOf, soundOf, type Terms } from './making.ts';
import { massOf } from './mass.ts';
import { wordFor } from './most.ts';
import type { MotorDesign } from './motor.ts';
import { choiceOf, choicesOf, offered, type Part } from './options.ts';
import { lostOf } from './path.ts';
import type { Place } from './places.ts';
import { schedule, stepsOf } from './plan.ts';
import { CALL_SHARE, compare, type LineKey } from './score.ts';
import { linesFor, swap } from './swap.ts';
import { bidFrom, worthOf, type Offer } from './worth.ts';

/** `word`: the row by its name on the page. `how`: its option, or the way to turn the size. `gain`: points on paper. `lines`: what each line of the score gains or loses by it. `d`: the motor with it. */
export interface Way { word: string; how: string; to: Place; gain: number; lines: Record<LineKey, number>; d: MotorDesign; /** What its batch would bring (ahead.ts), so that the card can say what the points do to the money, in the words of Make (trade.ts). */ a?: Pick<Ahead, 'batch' | 'qty'>; /** It brings this only together with a second one: then `d`, `gain` and `lines` are those of both. */ and?: Pick<Way, 'word' | 'how' | 'to'> }
/** Below this a row says "same points" (sayWorth). */
const LEAST = 0.05, TRY = 18, FULL = 6; // of what it is made of: as many are held against the lines, and as many get a whole plan
/** A hint names nothing for less than half a point, which is what a line has to leave open to be worth a sentence (most.ts), and no more than three rows. */
const NAMED = 0.5, ROWS = 3;
/** The sizes that a player turns for weight, price and days, and how far each is tried, as a share. The first step says whether it pays; the best of them counts. */
const SIZES: [Part, string, string, string][] = [['charge', 'grainLength', 'shorter', 'longer'], ['case', 'wall', 'thinner', 'thicker'], ['insulation', 'insulation', 'thinner', 'thicker'], ['insulation', 'endInsulation', 'thinner', 'thicker']], SHARES = [0.03, 0.08, 0.14];
const KEYS: LineKey[] = ['mass', 'cost', 'days', 'reliability'];
export function* paysSteps(d: MotorDesign, bb: BurnBack, t: Terms): Generator<void, Way[]> {
  const o = t.order; if (!o) return []; const p = planOf(d, bb, t), charge = soundOf(d, bb, t).b.charge, own = massOf(d, charge), now = bidFrom(own.total, p), worth = worthOf(o, now), was = compare(o, now), back = lostOf(d, p).back; yield;
  const floor = t.floor, bare = (e: MotorDesign, kg: number) => billOf(e, massOf(e, kg).parts, kg, t.qty, undefined, floor).one, days = (e: MotorDesign) => schedule(stepsOf(e, t.qty, undefined, floor)).days, money = bare(d, charge), time = days(d);
  /** What a change would be worth if it lost as many motors as now: under a millisecond. */
  const rough = (e: MotorDesign) => { const kg = charge * (e.grainLength / d.grainLength); return worthOf(o, { mass: massOf(e, kg).total, cost: p.cost + bare(e, kg) - money, days: p.days + days(e) - time, lost: now.lost }) - worth; };
  const best = new Map<string, Way>(), keep = (w: Way) => { const was_ = best.get(w.word); if (w.gain > LEAST && w.gain > (was_?.gain ?? 0)) best.set(w.word, w); };
  /** In earnest: the lines, and then the plan with its lost motors. Null: it misses a line, or the batch would probably come back. */
  const tried = (e: MotorDesign, same: boolean): { gain: number; lines: Way['lines']; a: Way['a'] } & { saves: boolean } | null => {
    if (!linesFor(e, o).pass) return null; const b2 = same ? bb : burnBackOf(e), p2 = planOf(e, b2, t); if (!back && lostOf(e, p2).back) return null; const to: Offer = bidFrom(massOf(e, same ? charge : soundOf(e, b2, t).b.charge).total, p2), is = compare(o, to);
    return { gain: worthOf(o, to) - worth, a: aheadOf(o, p2), saves: to.lost < now.lost, lines: Object.fromEntries(KEYS.map((k) => { const a = was.find((l) => l.key === k)!, b = is.find((l) => l.key === k)!; return [k, ((1 - CALL_SHARE) * a.weight * (b.points - a.points)) / 100]; })) as Way['lines'] };
  };
  // how it is made and inspected: the page works all of these out anyway, for the rows of Make
  const alone: { key: keyof typeof MAKE_WORDS; word: string; how: string; d: MotorDesign; pays: boolean }[] = [];
  for (const g of groupsOf(d, addedIn(t))) for (const q of g.options) if (!q.chosen) { const r = tried(q.design, true); if (r) { const { saves, ...of } = r, w = { word: MAKE_WORDS[g.key], how: q.name, d: q.design }; keep({ ...w, to: { make: g.key }, ...of }); if (saves) alone.push({ ...w, key: g.key, pays: of.gain >= NAMED }); } yield; }
  // two of them together, where neither pays alone
  let pair: Way | null = null; for (const [i, a] of alone.entries()) for (const b of alone.slice(i + 1)) if (a.key !== b.key && !a.pays && !b.pays) { const e = setMake(a.d, { [b.key]: makeOf(b.d)[b.key] }), r = makeOf(e)[a.key] === makeOf(a.d)[a.key] ? tried(e, true) : null; yield; if (r && r.gain >= NAMED && r.gain > (pair?.gain ?? 0)) { const { saves: _, ...of } = r; pair = { word: a.word, how: a.how, to: { make: a.key }, d: e, ...of, and: { word: b.word, how: b.how, to: { make: b.key } } }; } }
  // what it is made of: the best few by their weight, price and days
  const all: { word: string; how: string; to: Place; of: () => MotorDesign; by: number }[] = [];
  for (const key of [...TRIED, 'port']) { const c = choiceOf(key); if (!choicesOf(c.part, d).includes(c)) continue; for (const { option, no } of offered(c, d, o)) if (!no && option.v !== c.now(d)) { const sized = () => swap(d, c, option.v).design, e = key === 'caseMat' ? sized() : c.set(d, option.v); /* a metal is judged with the wall that it needs; the throat of another propellant takes longer to size */ if (e !== d) all.push({ word: choiceWord(c), how: option.name, to: { part: c.part, choice: key }, of: sized, by: rough(e) }); } yield; }
  let full = 0; for (const { of, by: _, ...c } of all.filter((q) => q.by > LEAST).sort((a, b) => b.by - a.by).slice(0, TRY)) { const e = of(); yield; const r = tried(e, false); yield; if (!r) continue; keep({ ...c, d: e, gain: r.gain, lines: r.lines, a: r.a }); if (++full >= FULL) break; }
  // its sizes, one way and the other, as far as each step is better than the one before
  for (const [part, size, less, more] of SIZES) { if (!fieldsOf(d, false).some((f) => f.key === size)) continue; for (const up of [-1, 1]) { let top = LEAST, last = getField(d, size); for (const s of SHARES) { const e = setField(d, size, getField(d, size) * (1 + up * s)), v = getField(e, size); if (!Number.isFinite(v) || v === last) continue; last = v; const r = tried(e, false); yield; if (!r || r.gain <= top) break; top = r.gain; keep({ word: wordFor({ size }), how: up < 0 ? less : more, to: { part, size }, d: e, gain: r.gain, lines: r.lines, a: r.a }); } } }
  const ways = [...best.values()].sort((a, b) => b.gain - a.gain); return pair && pair.gain > (ways[0]?.gain ?? 0) ? [pair, ...ways] : ways; // a pair is two changes at once: it is named only where it brings more than any single one
}
/** All of it at once, for the tests and for a report that cannot wait. */
export function paysOf(d: MotorDesign, bb: BurnBack, t: Terms): Way[] { const g = paysSteps(d, bb, t); for (;;) { const s = g.next(); if (s.done) return s.value; } }

/** `mine`: the rows move the line itself. If nothing there is worth its price, they are the best of the whole motor. */
export function paidRows(key: LineKey, ways: Way[]): { mine: boolean; rows: Way[] } { const all = ways.filter((w) => w.gain >= NAMED), on = all.filter((w) => w.lines[key] >= NAMED); return { mine: !!on.length, rows: (on.length ? on : all).slice(0, ROWS) }; }
/** What stands before the rows, on the card and in the report. */
export const paidLead = (q: { mine: boolean; rows: unknown[] }) => (q.mine ? 'What brings points:' : q.rows.length ? 'No change there is worth its price on this motor. What brings points:' : 'No single change to this motor brings more points.');
export const plus = (w: Pick<Way, 'gain'>) => `+${w.gain.toFixed(1)}`;
export const paidSays = (key: LineKey, ways: Way[]) => { const q = paidRows(key, ways); return `${paidLead(q)}${q.rows.length ? ` ${q.rows.map((w) => (w.and ? `${w.word} (${w.how}) together with ${w.and.word} (${w.and.how}): ${plus(w)}` : `${w.word} (${w.how}: ${plus(w)})`)).join(', ')}.` : ''}`; };
