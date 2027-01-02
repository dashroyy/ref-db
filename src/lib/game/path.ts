// The path of the first two contracts: seven steps from the order to the delivered batch, and one sentence that says what to do now. It is no script: the page says how the game stands (Here), and pathOf
// answers with the step, the words and the thing to press. So it is right wherever the player goes, also backwards. No page in here. The strip and the pointer are in src/game/path.ts.
//
//   STEPS          the seven steps, in their order
//   pathOf(here)   the step that is due, which ones are behind, what to say, and where the pointer goes
//   lostOf(d, p)   what the motors of a plan are mostly lost to, for the step on Make
//   blueOf(now)    which key at the foot of the bench is blue: blue is always the next step, so it is the one that the strip leads to
//   blueAlone(h)   the same when the strip is not on the page: what is only to be read counts as read
//   ringOf(now, s)  what gets the light after a while of nothing: the blue Next, the place itself, or “Show me”
//   afterFirst(v)   what is blue in the verdict on the first motor: to deliver, or to change it
//   blueInSandbox(v) the same for a motor in the sandbox, where no strip leads
//   keyToPress(keys) the key that Ctrl + Enter presses on the bench: the blue one
//   metMoment(v)     the sound of a check: the first “Every line is met” of a contract is its own moment
//   deliverBlue(v)   whether “Deliver the batch” is blue on the range: not while a motor burns
//   cautionOf(l,d) what stands in the place of “Every line is met” when the batch would hardly be taken: the number, what motors are lost to, and the rows that deal with it
//   counter()      how often a line has been missed on this order, each check counted once
//   followed(...)  whether the strip is there: until the second batch is accepted, unless it was closed, and later for who asks for it or is stuck
//
// A line that is missed never gets a direction or an amount here: the words say what the line is about and where the rows are that move it. What a row does stands under the row. The same on Make: the words say what most motors are
// lost to and which rows deal with it, and never which row to take. Its price, its days and its motors lost stand in it.
import { TIPS } from './begin.ts';
import { isWound, makeOf } from './make.ts';
import { atLeastOne, chanceWord, inALot, percent, pounds } from './making.ts';
import { wordFor } from './most.ts';
import type { MotorDesign } from './motor.ts';
import { moversOf, type Place } from './places.ts';
import { SCORE_NAMES } from './linenames.ts';
import { RIVAL } from './versus.ts';
import type { Plan } from './plan.ts';
import { DEAR } from './risk.ts';
import { CALL_SHARE, mayLose, sentBack, tooMany, worstOf, type LineKey } from './score.ts';

export type Step = 'order' | 'check' | 'change' | 'make' | 'call' | 'fire' | 'deliver';
/** `tab`: where a press on the step goes. `at`: the place that it shows there, whether the step is due or not. */
export const STEPS: { key: Step; tab: 'studio' | 'make' | 'range'; name: string; what: string; at: string[] }[] = [
  { key: 'order', tab: 'studio', name: 'Contract', what: 'Read what the customer wants', at: ['#card .lines', '#m-contract', '[data-go=studio]'] }, { key: 'check', tab: 'studio', name: 'Check', what: 'See what your motor misses', at: ['#b-check', '[data-go=studio]'] }, { key: 'change', tab: 'studio', name: 'Change', what: 'Put right what it misses', at: ['#props', '[data-go=studio]'] }, { key: 'make', tab: 'make', name: 'Make', what: 'Choose how it is made and inspected', at: ['#making', '[data-go=make]'] },
  { key: 'call', tab: 'range', name: 'Call', what: 'Say what the gauges will read', at: ['#call', '[data-go=range]'] }, { key: 'fire', tab: 'range', name: 'Fire', what: 'Fire the first motor', at: ['#b-fire', '[data-go=range]'] }, { key: 'deliver', tab: 'range', name: 'Deliver', what: 'Fire the batch for the customer', at: ['#b-batch', '[data-go=range]'] },
];

/** How the game stands. `missed`: the lines that the last check found missing, the first to read first, or null before any check. `stale`: the design has changed since that check. `row`: the row that the player has
 * been led to, and whether a line under it says what it does (Simple has one). `list`: a list of options lies over the rows. `tries`: how many checks in a row have missed the same line first. `made`: Make has been open for this order. `call`: which of its three boxes are
 * still empty, or 'locked' after the first firing. `gone`: what has become of the motor on the stand. `batch`: null as long as the rack is not on the screen. `nth`: how many contracts have been delivered. `won`: the points of this one, if this very motor has been
 * delivered for it. `lost`: what the present plan loses its motors to, null while that is worked out. `bid`: what the motor is worth once every line is met. `seen`: what the player has read here and passed with Next (Now.mark). */
export interface Here {
  tab: 'design' | 'make' | 'fire'; bench: 'contract' | 'sandbox' | 'lesson'; who: string; qty: number; lines: number; read: boolean; missed: { key: string; label: string }[] | null; stale: boolean; row: { key: string; label: string; told?: boolean } | null; list: boolean; tries: number; /** Checks in a row that missed any line (counter). */ missedFor?: number; made: boolean;
  call: string[] | 'locked'; own: boolean; gone: 'no' | 'count' | 'burning' | 'held' | 'lost'; batch: null | 'firing' | 'taken' | 'back'; goals?: boolean; nth: number; won: number | null; lost: Lost | null; bid: Worth | null; seen: string[];
  /** What one motor costs to make as it is planned now, and what the customer pays for it, £. Absent: nothing is said about money. */ price?: { cost: number; pays: number; /** “This batch would lose about £240,000.”, where it would (ahead.ts). */ loss?: string };
  /** An order of the campaign turns on one decision (decided.ts): what it is about, and the places of its row on the page, or that it is made on Make. Absent: no order of the campaign. */ decision?: { what: string; choice?: string; at?: string[]; make?: boolean };
  /** A line that the checked motor meets only just: some motors of the batch would miss it (justOf in forecast.ts). `has`: its spare now, '' where that has no number. `rows`: where to go, each with its target (`to`) where the fit is known (sparefit.ts). */
  just?: { key: string; label: string; has: string; rows: { word: string; size?: string; choice?: string; to?: string }[] } | null;
  /** The three boxes of the call hold the numbers of 20 °C, as they stand on the page, and the firing is at another temperature: this one, “−26 °C”. '': they do not. */ at20?: string;
  /** The range was left while the first motor burned: the call stands, but the gauges read nothing to the end, and the page asks for that firing once more before the batch. */ left?: boolean; /** This very motor was sent back, and has not been changed since. `at`: the rows that the report's advice names, and the note on the card. */ sent?: { at: string[] } | null;
  /** The lesson on the bench was opened from a contract, which waits. */ home?: boolean; /** The motor is still the first draft of the order, as it came. */ draft: boolean; /** “Is one change enough?” has been pressed under the first missed line. */ asked: boolean; /** Its answer has a key that sets sizes together, because every row alone costs another line (bothfit.ts). */ both?: boolean; /** The strip has come back by itself for this order, after three checks that missed a line. */ back: boolean; /** A finger, which cannot rest on an option. */ touch: boolean;
}
/** `share`: of all motors, lost to this one cause. `any`: the chance to lose at least one of the batch. `few`: that chance is so small that it is not worth a word. `back`: on average more are lost than the customer takes (tooMany in score.ts), which is when the
 * foot of the card says so too (risk.ts): then it 'may' send the batch back, or 'will' if that is more likely than not. `spent`: every inspection that looks for this cause is taken already. */
export interface Lost { key: NonNullable<ReturnType<typeof worstOf>>; wound: boolean; share: string; any: string; /** What that chance is of: a motor in a lot (inALot of making.ts). */ lot: string; /** The motors that the batch loses on average, beside its size, for the short sentence of the strip: “about 14 of 80 motors”. */ gone: string; /** That chance in the one word of the page: low, moderate, high or very high (chanceWord in making.ts). */ word: string; few: boolean; back: 'may' | 'will' | null; spent: boolean }
/** Points on paper, without the call. `most`: where most is left to win. */
export interface Worth { points: number; rival: number; most: LineKey | null; /** What brings points on this motor (paidRows in pays.ts), absent while that is worked out. `mine`: the rows move the line that leaves most. `make`: the group on Make, absent for a row on Design. `all`: every group on Make with an option that brings any. */ pays?: { mine: boolean; rows: { word: string; /** For a size: which way and how far, “thicker: 2.1 mm”. */ how?: string; make?: string; /** It pays only with this one beside it. */ and?: string }[]; all: string[]; /** The two groups on Make that pay together and not alone, each with its name. */ two?: string[][] } }
/** From this chance that the customer sends a batch back the page says so. The losses come in whole lots, so a batch that loses 9 of 140 on average, where 10 may be lost, still comes back about one time in three: the average alone kept silent there. A motor alone keeps its own rule (tooMany). */
export const MAY_COME_BACK = 0.15;
const chances = new WeakMap<Plan, Lost['back']>(), backFor = (p: Plan): Lost['back'] => {
  const much = tooMany(p.lost, p.qty); if (!much && (p.qty < 2 || p.lost < MAY_COME_BACK * (mayLose(p.qty) + 1))) return null; // the chance of more than n losses is never above the average ÷ (n + 1): below that there is nothing to work out, and the sum takes some milliseconds
  const had = chances.get(p); if (had !== undefined) return had; const chance = sentBack(Math.min(1, p.lost / p.qty), p.qty, p.risk.lots?.all), back = !much && chance < MAY_COME_BACK ? null : chance > 0.5 ? 'will' : 'may'; chances.set(p, back); return back;
};
export function lostOf(d: MotorDesign, p: Plan): Lost { const k = worstOf(p.risk); return { key: k ?? 'charge', wound: isWound(d), share: percent(!k ? 0 : k === 'short' || k === 'undelivered' ? p.risk[k] : p.risk.by[k]), any: atLeastOne(p), lot: inALot(p.qty), gone: p.qty < 2 ? 'its motor' : `about ${Math.max(1, Math.round(p.lost))} of ${p.qty.toLocaleString('en-GB')} motors`, word: chanceWord(p.any), few: !k || p.any < DEAR, back: k ? backFor(p) : null, spent: (k === 'charge' && makeOf(d).charge === 'both') || (k === 'flaw' && makeOf(d).look === 'both') }; }
/** `say`: one sentence or two short ones. `at`: where the pointer goes, the first of these that is on the page. `over`: what it passes on its way, to show what the words speak of. `sweep`: it runs down the thing, line by line, and does not press. `next`: a button of the strip itself, for a deed that is only reading. `mark`: what that button remembers for this order. */
export interface Now { step: Step | null; done: Step[]; say: string; at: string[]; over?: string; sweep?: boolean; next?: string; mark?: string; /** The place is a row of the motor: it is marked for as long as the strip names it. */ row?: boolean; /** What `over` names is marked too, for as long as the sentence stands: the words speak of it, and the key that they lead to is somewhere else. */ shows?: boolean }

/** What a missed line means, for somebody who meets it for the first time. It names no direction and no amount. */
export const MEANS: Record<string, string> = {
  impulse: 'It pushes too little in all.', area: 'Its push is too uneven.', burst: 'The motor is too weak for its pressure.', heat: 'The case gets too hot.', ring: 'The ring at its nozzle end gets too hot.', nozzle: 'The nozzle does not fit its jet.', port: 'The gas has too little room inside.', length: 'It is too long.', ash: 'Its smoke is too thick.',
  burnMin: 'It burns out too soon.', burnMax: 'It burns for too long.', wear: 'The nozzle wears too much.', skin: 'Its outside gets too hot.', boost: 'The start is too weak against the rest.', sustain: 'The push after the start is not steady.', tail: 'The tail is too short.', thrust: 'It pushes too hard.',
};
/** What most motors are lost to, and the group of rows on Make that deals with it, with what these rows do. The rest is a matter of the motor itself. */
const LOSSES: Record<Lost['key'], { by: string; to: string; rows?: 'look' | 'charge' | 'proof'; do?: string }> = {
  flaw: { by: 'a flaw in the case', to: 'flaws in the case', rows: 'look', do: 'These rows look for it' }, charge: { by: 'a fault in the charge', to: 'faults in the charge', rows: 'charge', do: 'These rows look for it' }, undelivered: { by: 'cases that fail their test', to: 'failed case tests', rows: 'proof', do: 'These rows set the test' },
  design: { by: 'too little margin', to: 'too little margin' }, heat: { by: 'heat through the insulation', to: 'too much heat' }, short: { by: 'too little push', to: 'too little push' },
};
/** On the first contract, before the range: the line of the score in which most points are still open, by its name on the contract's card (SCORE_NAMES). It names no row and no direction. */
const OPEN: Record<LineKey, string> = { mass: 'Most points are still open in the weight, which is set on Design. Or go to the range.', cost: 'Most points are still open in the cost: each row shows its price. Then go to the range.', days: 'Most points are still open in the delivery: each row shows its days. Then go to the range.', reliability: 'Most points are still open in the failures: each row shows the motors lost. Then go to the range.' };
const LEFT: Record<LineKey, string> = SCORE_NAMES; // the names of the contract's card (linenames.ts)
const before = (s: Step) => STEPS.slice(0, STEPS.findIndex((q) => q.key === s)).map((q) => q.key), one = (n: number, a: string) => `${n} ${a}${n === 1 ? '' : 's'}`;

export function pathOf(h: Here): Now {
  const to = (step: Step, say: string, at: string[] = [], o: Partial<Now> = {}): Now => ({ step, done: before(step).filter((s) => (s !== 'make' || h.made) && (s !== 'change' || !h.missed?.length) && (s !== 'check' || (!!h.missed && !h.stale))), say, at, ...o });
  if (h.bench === 'sandbox' && h.tab !== 'fire') return { step: null, done: [], say: 'The sandbox has no contract: build any motor and try it. Your contract waits behind this tab.', at: ['#m-contract'] };
  if (h.bench === 'lesson' && h.tab !== 'fire') return { step: null, done: [], say: h.goals ? (h.home ? 'Every goal is met. Back to your contract: the motor waits as you left it.' : 'Every goal is met. Go on with the next lesson, or leave: you come back to where you were.') : h.home ? 'A lesson: change the motor until its goals are ticked. Your contract waits as you left it.' : 'A lesson: change the motor until its goals are ticked. Leave brings you back.', at: h.goals ? ['#b-check', '#card .head button:last-child', '[data-go=studio]'] : ['#card .goals', '#card .head button:last-child', '[data-go=studio]'] };
  if (h.batch === 'firing') return to('deliver', `All ${h.qty.toLocaleString('en-GB')} motors are fired, one after the other.`);
  const all = (say: string, at: string[]): Now => ({ step: null, done: STEPS.map((s) => s.key), say, at });
  if (h.batch === 'taken') return all(`${h.who} has taken the batch. ${h.nth < 2 ? 'That is the whole game. The next contract waits.' : h.nth === 2 ? 'You know the way now. Guide brings this strip back.' : 'The next contract waits.'}`, ['#b-next']);
  if (h.batch === 'back') return to('change', 'Sent back: too many motors were lost. Read what broke them, then improve the motor.', ['#b-improve', '#b-next', '#debrief .acts button']); // the heading says Change, as the words do: the motor is what has to change
  if (h.won !== null && !h.missed?.length && !h.stale && (h.tab !== 'fire' || (h.own && h.gone !== 'count' && h.gone !== 'burning'))) return all(`This contract is delivered, for ${h.won} points. The next one waits under Contracts${h.nth <= 2 ? ', in the campaign' : ''}.`, ['#b-board']);
  if (h.tab === 'fire') return onRange(h, to);
  const miss = h.missed, first = miss?.[0], range = ['#b-range'];
  if (h.list) return to('change', h.touch ? TIPS.list.touch! : 'Point at an option to see your motor with it. Press it to take it.', ['#pick-l [role=option]:not([aria-selected=true])', '#pick-l']);
  if (!miss && !h.read && h.tab === 'make') return to('order', 'The contract comes first. It stands on Design.', ['[data-go=studio]']);
  if (!miss) return h.read ? to('check', h.draft ? 'Does this first draft do what the customer asks? Check it.' : 'This motor is not checked since the page was opened. Does it do what the customer asks?', ['#b-check']) : to('order', `${h.who} wants ${h.qty === 1 ? 'one motor' : one(h.qty, 'motor')}. These ${h.lines} lines say what ${h.qty === 1 ? 'it' : 'each one'} shall do.`, ['#card .lines'], { over: '#order-t', sweep: true, next: 'Next' });
  if (h.stale) return to('check', miss.length ? 'The motor has changed. Check it again: are the red lines met now?' : 'The motor has changed. Check it again.', ['#b-check']);
  if (first) {
    if (h.tab === 'make') return to('change', `${MEANS[first.key] ?? `It misses ${one(miss.length, 'line')}.`} That is put right on Design, before the making.`, ['[data-go=studio]']); // the rows that move a line are not on this page
    if (h.row) return to('change', `This is ${h.row.label}. ${h.row.told ? 'The line under it says what it does. ' : ''}Change it, then check again.`, [`#f-${CSSkey(h.row.key)}`, `#c-${CSSkey(h.row.key)}`]);
    const ways = [`#card [data-k='cure-${first.key}'] button:not(.ask)`, `#card [data-k='cure-${first.key}-burst'] button`, `#card details[data-k='${first.key}'] summary`, '#card .checks .bad summary'];
    if (h.back && !h.seen.includes('back')) return to('change', 'Three checks still miss a line, so this strip is back. The × sends it away for good.', ways, { next: 'Next', mark: 'back' });
    if (h.both) return to('change', 'Each size alone would cost another line here. The key under the red line makes the changes that go together.', [`#card [data-k='both-key']`, ...ways]);
    if ((h.missedFor ?? 0) >= LONG_STUCK && h.asked && !h.seen.includes('helper')) return to('change', `Still not met after ${h.missedFor} checks. The design helper drafts a motor for this contract: see Start from.`, ['#b-start'], { next: 'Next', mark: 'helper' });
    if (h.tries >= 3 && !h.asked) return to('change', 'Still missed. “Is one change enough?” tries one change after another for you.', [`#card [data-k='ask-${first.key}']`, ...ways]);
    return to('change', `${MEANS[first.key] ?? `It misses ${one(miss.length, 'line')}.`} Press one of the links under the red line: each changes it.`, ways, { over: `#card details[data-k='${first.key}'] summary` });
  }
  // a batch that will hardly be taken: that goes before everything else, and first it leads to what the motors are lost to
  const l = h.lost; if (l?.back && h.tab !== 'make') { const rows = !h.made && !l.spent && !!LOSSES[l.key].rows; return to(rows ? 'make' : 'change', `The batch ${l.back === 'will' ? 'will probably' : 'may'} be sent back: ${l.gone} lost, mostly to ${l.key === 'flaw' && l.wound ? 'damage in the case' : LOSSES[l.key].to}.`, rows ? toMake : ['#state .risk', '#state']); }
  // a line that is met only just: some motors of the batch would miss it. Green and a blue key to Make walked a newcomer into a batch that was sent back. The next step is the row that moves the line, with its target; the decision of a campaign order is named first
  const j = l?.back ? null : h.just, named = h.tab !== 'make' && h.call !== 'locked' && w0(h) && !!h.decision && !h.seen.includes('decision');
  if (j && !named) return h.tab === 'make' ? to('change', `“${j.label}” is met only just. That is put right on Design, before the making.`, ['[data-go=studio]']) : to('change', justSays(j, h.qty), [...j.rows.map((r) => (r.size ? `#f-${CSSkey(r.size)}` : `#c-${CSSkey(r.choice!)}`)), `#card [data-k='just-${j.key}']`, '#card .checks'], { row: true });
  // the motor that was just sent back, unchanged: the strip never leads it to the range again
  if (h.sent && !l?.back) return to('change', 'This motor was sent back as it stands. Change it first: the note on the card says what.', h.sent.at, { row: true });
  if (h.left && !l?.back) return to('fire', 'The firing was not seen to its end. Your call stands: go to the range and fire the first motor.', range);
  if (h.call === 'locked' && !l?.back) return to('deliver', w0(h) ? 'Your call stands, but the rival is ahead on paper. Improve the motor, or deliver the batch as it is.' : 'Every line is met, and your call stands. Go to the range and deliver the batch.', range);
  if (h.tab === 'make') return onMake(h, to, range);
  // from the second contract on: what the bid is worth, and as long as the rival has more, where the points are
  // an order of the campaign: its one decision is named before Make, while the rival is ahead. The first draft meets every line, and whoever followed the blue key delivered a bronze and read in the report what the contract had been about
  const dec = w0(h) ? h.decision : undefined; if (dec && !h.seen.includes('decision')) {
    const lead = `${onPaper(h.bid!)}.`;
    if (dec.at) return to('change', `${lead} This contract turns on one choice: ${dec.what}.`, dec.at, { row: true });
    if (!dec.make) return to('change', `${lead} This contract turns on ${dec.what}.`, ['#card .decision', '#card'], { next: 'Next', mark: 'decision' });
    if (!h.made) return to('make', `${lead} This contract turns on ${dec.what}: that is on Make.`, toMake);
  }
  const w = h.nth ? h.bid : null, mark = `bid ${w?.points.toFixed(1)}`;
  if (w?.most && w.points < w.rival && !h.seen.includes(mark)) return to('change', `${onPaper(w)}; your call adds up to ${CALL}. Most is left in the ${LEFT[w.most]}.`, ['#state .most', '#state'], { next: 'Next', mark });
  const met = w ? (w.most && w.points < w.rival ? `${onPaper(w)}. Most is left in the ${LEFT[w.most]}.` /* told once already: it still says where most is left, before it leads on */ : `${onPaper(w)}; your call adds up to ${CALL}.`) : 'Every line is met.';
  return h.made ? to('call', `${met} Take the motor to the range.`, range) : to('make', `${met} Next: how the motors are made and inspected.`, toMake, { over: '#state' });
}
/** One rival, one verdict: the strip speaks of the rival as the bar and the report do, at 50 with its call included (versus.ts), and of the offer as the points on paper that the call adds to. It said “the rival has 45.0” over a bar with the rival at 50. */
const CALL = Math.round(100 * CALL_SHARE), onPaper = (w: Worth) => `${w.points.toFixed(1)} on paper, the rival ${RIVAL}`;
/** The words for a line that is met only just: what it has of spare, for how many motors, and the rows with their targets. One short sentence and a half: the second target goes where there is no room for it. */
export function justSays(j: NonNullable<Here['just']>, qty: number): string {
  const head = j.has ? `${j.label}: ${j.has} spare is too little for ${qty.toLocaleString('en-GB')} motors.` : `${j.label} is met only just for ${qty.toLocaleString('en-GB')} motors.`, aim = j.rows.filter((r) => r.to), cap = (t: string) => `${t[0].toUpperCase()}${t.slice(1)}`;
  const tail = (n: number) => (aim.length ? `${aim.slice(0, n).map((r, i) => `${i ? r.word : `${cap(r.word)}: try`} ${r.to}`).join(', ')}.` : j.rows.length ? `What moves it: ${j.rows.slice(0, n).map((r) => r.word).join(', ')}.` : ''), fits = (t: string) => t.length <= 105 && t.split(/\s+/).length <= 20;
  // both targets go before the spare in numbers: one of two sizes alone does not do it
  const both = `${head} ${tail(2)}`.trim(), short = `${j.label}: too little spare for ${qty.toLocaleString('en-GB')} motors. ${tail(2)}`.trim(); return fits(both) ? both : fits(short) ? short : `${head} ${tail(1)}`.trim();
}
/** Is the offer behind the rival on paper, on an order after the first? Then there is something to say about where the points are. */
const w0 = (h: Here) => !!h.nth && !!h.bid && h.bid.points < h.bid.rival;
/** The key at the foot of the bench goes to Make as long as that is next (panel.ts), and the tab does so always. */
const toMake = ['#b-check[data-to=make]', '[data-go=make]'];
/** Which of the two keys at the foot of the bench is blue. 'none': the next step is somewhere else, such as Next on the strip, a row, or a place on Make. */
export const blueOf = (n: Now): 'check' | 'make' | 'range' | 'none' => (n.next ? 'none' : n.at === toMake ? 'make' : n.at[0] === '#b-check' ? 'check' : n.at[0] === '#b-range' ? 'range' : 'none');
/** What gets the quiet light when nobody has done anything for a while. It is the next step itself: the blue Next of the strip while there is only something to read, else the place that the strip speaks of, and
 * “Show me” only when that place is out of sight or has to be swept over. `sees`: the place can be seen now; null: it is not on the page. */
export const ringOf = (n: Now, sees: boolean | null): 'next' | 'place' | 'show' | null => (n.next ? 'next' : sees === null ? null : sees && !n.sweep ? 'place' : 'show');
const deliverAt = ['#verdict .main', '#b-batch']; // the blue key: in the verdict while that lies open, else at the foot (deliverBlue)
/** The blue key of the verdict on the first motor, and the place that the strip leads to then: one rule for both. A motor that misses a line, or a lost one whose batch would hardly be taken, goes back to the bench; any other batch is delivered.
 * The strip said “deliver” over a blue “Change the design”. */
export const afterFirst = (v: { held: boolean; pass: boolean; back?: Lost['back'] }): 'deliver' | 'change' => (v.pass && (v.held || !v.back) ? 'deliver' : 'change');
/** Without the strip nobody presses its Next. So there the key is the one that the strip would lead to once all that is only to be read has been read: the same rule, with or without it. */
export function blueAlone(h: Here): ReturnType<typeof blueOf> { let q: Here = { ...h, seen: [...h.seen, 'decision'] }; /* nobody names the decision of a campaign order there but its card, so no key waits for it */ for (let i = 0; i < 6; i++) { const n = pathOf(q); if (!n.next) return blueOf(n); q = n.mark ? { ...q, seen: [...q.seen, n.mark] } : { ...q, read: true }; } return 'none'; }
/** In the sandbox no strip leads, and the blue key is the one that the line above the keys talks about. Not checked, or changed since: the check. Checked and sound: a draft that the helper made for the
 * contract on the bench goes to that contract, and any other motor to the range. With a limit missed no key is blue: the red lines lead. A lesson has its own key. */
export const blueInSandbox = (v: { checked: boolean; pass: boolean; forOrder: boolean }): 'check' | 'send' | 'range' | 'none' => (!v.checked ? 'check' : !v.pass ? 'none' : v.forOrder ? 'send' : 'range');
/** “Deliver the batch” is blue only while nothing burns and no verdict lies open with that key in it. While a motor burns it is there and plain: blue says “next”, and next is to watch the firing. Who is in a hurry can still press it. */
export const deliverBlue = (v: { burning: boolean; verdict: boolean }): boolean => !v.burning && !v.verdict;
/** What a check sounds like. The first time that every line of a contract is met is a moment of its own (`met-first`): the card then shows its lines once, each with its tick, before it folds them. `had`: the contracts that have had it. */
export const metMoment = (v: { pass: boolean; code: string; had: ReadonlySet<string> }): 'met-first' | 'pass' | 'fail' => (!v.pass ? 'fail' : v.had.has(v.code) ? 'pass' : 'met-first');
/** How long the lines stay open at that moment, ms, and the step from one tick to the next. */
export const LANDING = { stay: 1600, step: 90 };
/** Ctrl + Enter on the bench (Design and Make) presses the key that is blue there, so that a hand on the keyboard goes the whole way: check, check again, Make, the range. With no blue key it checks, if there
 * is something to check. `keys`: the keys of the left pane, in the order of the page. `off`: it cannot be pressed now. It never fires: on the range the space bar does that. */
export const keyToPress = <K>(keys: { key: K; blue: boolean; off: boolean; check?: boolean }[]): K | null => (keys.find((k) => k.blue && !k.off) ?? keys.find((k) => k.check && !k.off))?.key ?? null;
/** The second duty of the strip, for the place where “Every line is met” stands: when more motors are lost on average than the customer takes, green would say “ready”. `head` says that it is not, `say` gives the number of the card and what the motors
 * are mostly lost to, and `rows` are the way: the group on Make that looks for the cause, or the rows of the motor that move it once that group is used up or has nothing to offer. It names rows, never which way to turn them. */
export interface Caution { head: string; say: string; lead: string; rows: { word: string; to: Place }[] }
const MOVES: Record<Lost['key'], string> = { flaw: 'burst', charge: 'heat', undelivered: 'burst', design: 'burst', heat: 'heat', short: 'impulse' };
/** Where the strip points after a batch was sent back with this motor: the rows that move what most motors are lost to, and then the note with the report's advice on the card. */
export const sentAt = (l: Lost | null, d: MotorDesign): string[] => [...(l ? moversOf(MOVES[l.key], d).slice(0, 2).flatMap((m) => (m.to.size ? [`#f-${CSSkey(m.to.size)}`] : m.to.choice ? [`#c-${CSSkey(m.to.choice)}`] : [])) : []), "#card [data-k='tip']", '#card'];
export function cautionOf(l: Lost | null, d: MotorDesign): Caution | null {
  if (!l?.back) return null; const q = LOSSES[l.key], make = q.rows && !l.spent ? ({ make: q.rows } as Place) : null;
  return { head: `Every line is met, but the batch ${l.back === 'will' ? 'will probably' : 'may'} be sent back.`, say: `The chance to lose ${l.lot} is ${l.word}: ${l.any}, mostly to ${l.key === 'flaw' && l.wound ? 'damage in the case' : q.to}.`, lead: !make ? 'What moves it' : l.key === 'undelivered' ? 'What sets the test' : 'What looks for it', rows: make ? [{ word: wordFor(make), to: make }] : moversOf(MOVES[l.key], d).slice(0, 3) };
}
/** A key such as rear.share in a selector. */
const CSSkey = (k: string) => k.replace(/\./g, '\\.');

/** Two stages: first what most motors are lost to and the rows that deal with it, and then the range. */
function onMake(h: Here, to: (step: Step, say: string, at?: string[], o?: Partial<Now>) => Now, range: string[]): Now {
  const l = h.lost; if (!l) return to('make', 'The shop works out what one motor costs, and what can go wrong.', ['#plan']);
  // the first contract: what a motor costs against what it pays, and where the points are still open, are said here, before the range. Its report used to be decided by the days, and to end in a loss, and no step had named either
  const first = !h.nth && !!h.price, pays = (): Now => { const left = h.price!.pays - h.price!.cost; return to('make', `One motor costs ${pounds(h.price!.cost)} to make and pays ${pounds(h.price!.pays)}: ${h.price!.loss ? `${h.price!.loss[0].toLowerCase()}${h.price!.loss.slice(1)}` : left > 0 ? `${pounds(left)} ${left < 15 ? 'is' : 'are'} left, less the work done twice.` : 'this plan loses money on every motor.'}`, ["#plan .tiles [data-k='Cost of one motor']", '#plan'], { next: 'Next', mark: 'pays' }); };
  // few motors are lost, as after the inspection that the strip led to: then the line with most points open is another one, and that is the one to name
  // where the words say “each row shows its days”, the row that is chosen now is shown and marked: the sentence had nothing to press. For the days and the cost that is the route of the case, which sets most of both; for the motors lost the group that looks for what they are lost to
  const open = (): Now => { const k = h.bid!.most!, q = h.bid!.pays, made = q?.mine ? q.rows.find((r) => r.make && !r.and)?.make : undefined, group = made ?? (k === 'reliability' ? (LOSSES[l.key].rows ?? 'look') : 'route');
    // once it is known what brings points, no row is named that costs more than it brings: the first contract led to the inspection of the charge, and every row there took points away
    if (q?.rows[0]?.and) { const r = q.rows[0]; return to('make', `Most points are open in the ${LEFT[k]}. Two pay together: ${r.word}, ${r.and}.`, range, { over: `#making .choice[data-k='${r.make}'] .opt.on .by`, shows: true }); }
    if (q && !made) { const r = q.rows[0], on = `Most points are open in the ${LEFT[k]}.`, what = r && ` What brings points: ${r.word}${r.how ? ` (${r.how})` : ''}${r.make ? '' : ', on Design'}.`, tail = ' Or go to the range.'; return to('make', !r ? `${on} No single change that was tried brings more. Go to the range.` : `${on}${what}${(on + what + tail).length <= 105 && (on + what + tail).split(" ").length <= 20 ? tail : ""}`, range, r?.make ? { over: `#making .choice[data-k='${r.make}'] .opt.on .by`, shows: true } : {}); }
    return to('make', OPEN[k], range, k === 'mass' ? {} : { over: `#making .choice[data-k='${group}'] .opt.on .by`, shows: true }); };
  if (l.few) return first && !h.seen.includes('pays') ? pays() : first && h.bid?.most && h.bid.most !== 'reliability' ? open() : to('make', `The chance to lose ${l.lot} is ${l.word}: ${l.any}. Take it to the range.`, range);
  const q = LOSSES[l.key], mark = `lost ${l.key}`, by = l.key === 'flaw' && l.wound ? 'damage in the case' : q.by, rows = q.rows && !l.spent;
  if (h.seen.includes(mark) && l.back) return to('make', `The batch ${l.back === 'will' ? 'will probably' : 'may'} still be sent back: ${l.gone} lost. ${rows ? 'These rows deal with it' : 'That is settled on Design'}.`, rows ? [`#making .choice[data-k='${q.rows}'] fieldset`] : ['[data-go=studio]']);
  if (h.seen.includes(mark) && first && !h.seen.includes('pays')) return pays();
  if (h.seen.includes(mark)) return !h.nth && h.bid?.most ? open() : to('make', 'Price, days and motors lost stand in every row. When you have chosen, go to the range.', range);
  // the rows that look for it, unless each of them costs more points than it brings on this motor. A batch that would come back is another matter: there they count whatever they cost
  const dear = rows && !l.back && !!h.bid?.pays && !h.bid.pays.all.includes(q.rows!), two = dear && h.bid!.pays!.two, beside = two && l.key !== 'undelivered' && two.some(([k]) => k === q.rows) ? two.find(([k]) => k !== q.rows)![1] : '';
  return to('make', beside ? `Most losses come from ${by}. Looking for it pays only with: ${beside}.` : `Most losses come from ${by}: ${l.share} of all motors. ${dear ? (l.key === 'undelivered' ? 'No other test pays here' : 'Looking for it does not pay here') : rows ? q.do : 'That is settled on Design'}.`, rows && (!dear || beside) ? [`#making .choice[data-k='${q.rows}'] fieldset`] : [`#plan li[data-k='${l.key}']`, '#plan'], { ...(rows && (!dear || beside) ? { over: `#plan li[data-k='${l.key}']` } : {}), sweep: true, next: 'Next', mark });
}

function onRange(h: Here, to: (step: Step, say: string, at?: string[], o?: Partial<Now>) => Now): Now {
  if (h.bench !== 'contract' || !h.own) { const say = h.gone === 'no' ? 'Fire it and watch the gauges. Nothing is at stake here.' : h.gone === 'count' ? 'The siren sounds, and then it burns.' : h.gone === 'burning' ? 'The two curves are what the gauges read.' : 'Fire it again, or go back.'; return { step: null, done: [], say, at: h.gone === 'no' ? ['#b-fire'] : h.gone === 'held' || h.gone === 'lost' ? (h.bench === 'contract' ? ['#s-own'] : ['[data-go=studio]']) : [] }; }
  if (h.gone === 'count') return to('fire', 'The siren sounds. In a few seconds it burns.');
  if (h.gone === 'burning') return to('fire', 'It burns from the inside outwards. The curves are what the gauges read.');
  const miss = h.missed?.length ?? 0, open = !h.missed || h.stale, why = h.missed ? 'This motor has changed since its check.' : 'This motor is not checked since the page was opened.';
  if (open) return h.call === 'locked' || h.gone !== 'no' ? to('check', `${why} Go back and check it before the batch.`, ['[data-go=studio]']) : to('check', h.missed ? `${why} Check it before you fire.` : 'This motor is not checked. Check it before you fire: a missed line means no delivery.', ['#call-warn button', '[data-go=studio]']);
  if (miss) return to('change', `It misses ${one(miss, 'line')} of the contract, so the customer will not take it. Put that right first.`, ['#call-warn .missed button', '[data-go=studio]']);
  if (h.gone === 'lost' && afterFirst({ held: false, pass: true, back: h.lost?.back }) === 'change') return to('change', `This one was lost: the report says why. The batch ${h.lost!.back === 'will' ? 'will probably' : 'may'} come back too: change the motor first.`, ['#verdict .main', '[data-go=studio]']);
  if (h.gone === 'lost') return to('deliver', `This one was lost, and the report says why. The customer still takes the batch if few are lost.`, deliverAt);
  if (h.sent && h.gone === 'no') return to('change', 'This motor was sent back as it stands. Change it before the next batch.', ['[data-go=studio]']);
  if (h.left && h.gone === 'no') return to('fire', 'The firing was not seen to its end. Your call stands: fire the first motor.', ['#b-fire']);
  if (h.call === 'locked') return to('deliver', h.gone === 'held' ? `It held. Now deliver: all ${h.qty.toLocaleString('en-GB')} motors are fired for the customer.` : `Your call stands. Deliver the batch: all ${h.qty.toLocaleString('en-GB')} motors are fired.`, deliverAt);
  // the call can be what decides: a first motor made as the strip says has 44.7 on paper. With the numbers of 20 °C typed as they stand it ended level with the rival, 50 to 50, and with the rule of thumb ahead, 54 to 50; and no sentence said so
  const open_ = !!h.bid && h.bid.points < RIVAL && h.bid.points + CALL > RIVAL; if (h.call.length === 3 && open_) return to('call', `${onPaper(h.bid!)}: your call decides who is ahead. The 20 °C numbers stand under the boxes.`, h.call.map((id) => `#${id}`), { over: '#call-note' });
  if (!h.call.length && h.at20 && !h.seen.includes('at20')) return to('call', `These are the 20 °C numbers; this firing is at ${h.at20}. The rule of thumb moves them.`, ['#call-rule', '#call-help .rule', '#c-peak'], { next: 'Next', mark: 'at20' });
  if (h.call.length) return to('call', h.call.length === 3 ? 'Make your call: what will the gauges read? The numbers for 20 °C stand under the boxes.' : `${h.call.length === 2 ? 'Two boxes are' : 'One box is'} left. An empty box brings no points.`, h.call.map((id) => `#${id}`), h.call.length === 3 ? { over: '#call-note' } : {});
  return to('fire', 'The call is ready. Fire the first motor.', ['#b-fire']);
}

/** How often a line has been missed, check after check, on one order. A check counts once: a visit to a lesson or to the sandbox hides it for a while (`see` gets null then), and it is the same check when the order is back.
 * `tries`: checks in a row that missed the same line first. `missed`: checks in a row that missed any. see() says whether the check was a new one. */
export function counter() {
  const seen = new WeakSet<object>(); let code = '', line = '', tries = 0, missed = 0;
  return { see(order: string, f: { id: object; missed: { key: string }[] } | null): boolean { if (order !== code) { code = order; line = ''; tries = missed = 0; } if (!f || seen.has(f.id)) return false; seen.add(f.id); const k = f.missed[0]?.key ?? ''; tries = k && k === line ? tries + 1 : k ? 1 : 0; line = k; missed = k ? missed + 1 : 0; return true; }, get tries() { return tries; }, get line() { return line; }, get missed() { return missed; } };
}
/** GAME: after so many checks in a row that miss a line, and the question “Is one change enough?” asked, the strip names the design helper, once for each order. */
export const LONG_STUCK = 5;
/** Is the strip on the page? `delivered`: the contracts that are finished. `kept`: what the player has said about it: 'off' closed it, 'on' asked for it from Guide. `stuck`: on this later order STUCK checks in a row have missed a line, so it comes back by itself, but never to somebody who has closed it. */
export const STUCK = 3, followed = (delivered: number, kept: 'on' | 'off' | null, stuck = false) => (kept ? kept === 'on' : delivered < 2 || stuck);
