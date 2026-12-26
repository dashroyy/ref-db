// A forecast: what the lines of an order would read for a design that has changed since its check. It is the check itself (review of contract.ts), so the two cannot differ: only the firings are left
// out of what the page is given. Nothing of it is kept or sent, and nothing works from it: delivery, the call, the weekly table and the strip ask for a real check. It shows the player what their own change does, a moment after
// they make it. The words of the game still never name the direction or the amount for a missed line: here the player moves a size and reads the number.
//
//   forecastOf(d, o)          the lines, at once (in a worker)
//   forecastSteps(d, o, bb)   the same in small steps, for a page that has no worker
//   turnsOf(was, is)          line by line: how it stands against the last check ('broke': it was met and would be missed)
//   sayFore(turns)            the sentence at the foot of the card
//   makeAsker(send, tell)     one question out at a time, and only the newest waits: stale work is dropped
//   shortOf(key)              the short name of a line, for a mark
//   marksOf(advice, missed)   an answer of "Is one change enough?" as marks: the lines it meets, breaks, sets further off and leaves
import type { BurnBack } from '../grain.ts';
import type { Advice } from './advice.ts';
import { burnBackOf, review, reviewSteps, type Check, type Order, type Review } from './contract.ts';
import type { MotorDesign } from './motor.ts';

/** A line as a forecast has it: a line of the check, with its working, so that the heat can say where it is hottest. */
export type Fore = Check;
/** What a forecast brings back of a check. `weakest`: the part that goes first in the hottest firing, which decides the rows that move the line on the burst. */
export interface Forecast { checks: Fore[]; weakest: Review['hot']['weakest'] }
const told = (r: Review): Forecast => ({ checks: r.checks, weakest: r.hot.weakest });
export const forecastOf = (d: MotorDesign, o: Order, bb: BurnBack = burnBackOf(d)): Forecast => told(review(d, bb, o));
/** Each step is one firing or the heat: 3 to 11 ms on a desktop. */
export function* forecastSteps(d: MotorDesign, o: Order, bb: BurnBack = burnBackOf(d)): Generator<void, Forecast> { return told(yield* reviewSteps(d, bb, o)); }

/** 'broke': met at the last check, and missed with the change. 'mended': missed at the last check, and met with the change. */
export type Turn = 'met' | 'missed' | 'mended' | 'broke';
/** `moved`: its number, its limit or its verdict differs from the last check. `limited`: the limit itself is another one (the case material sets that of the heat). */
export interface Turned { key: string; label: string; was: Pick<Check, 'value' | 'pass' | 'limit'> | null; is: Fore; turn: Turn; moved: boolean; limited: boolean }
export const turnsOf = (was: Pick<Check, 'key' | 'value' | 'pass' | 'limit'>[], is: Fore[]): Turned[] => is.map((c) => { const p = was.find((q) => q.key === c.key) ?? null; return { key: c.key, label: c.label, was: p, is: c, turn: c.pass ? (p && !p.pass ? 'mended' : 'met') : p?.pass ? 'broke' : 'missed', moved: !p || p.value !== c.value || p.pass !== c.pass || p.limit !== c.limit, limited: !!p && p.limit !== c.limit }; });

/** Under the lines of the card while they show a forecast. */
export const FORE_SAYS = 'A forecast of your change. Only a check counts.';
/** The foot of the card. `ok`: every line would be met. `tried`: the forecast is for an option that a list is trying. A forecast speaks of the lines alone: how many motors a batch would lose, and whether the customer would take it, is worked out with the check (the caution of path.ts), and the sentence says so. */
export function sayFore(t: Turned[], tried = false): { ok: boolean; head: string; rest: string } {
  const miss = t.filter((q) => !q.is.pass).length, broke = t.filter((q) => q.turn === 'broke').length, counts = tried ? 'Take the option and check, to make it count.' : 'Check to make it count.';
  return miss ? { ok: false, head: `Forecast: ${miss} of ${t.length} lines would be missed`, rest: `${broke ? `, ${broke === miss ? (broke === 1 ? 'and it was met' : 'and all were met') : `${broke} of them met`} at the last check` : ''}. ${counts}` } : { ok: true, head: 'Forecast: every line would be met.', rest: tried ? ` ${counts}` : ' The check makes it count, and says whether the batch would be taken.' };
}

/**
 * One question is out at a time, and while it is, only the newest waits: what waited before it is dropped, so a drag never piles work up. `send` starts the work, and `heard` brings its answer back.
 * `drop()`: nobody wants an answer any more (a check was made, or the change was taken back); the one that is out is then not told. `wanted(n)`: for work in steps, to end early.
 */
export function makeAsker<Q, A>(send: (n: number, q: Q) => void, tell: (a: A, q: Q) => void) {
  let n = 0, out: { n: number; q: Q; wanted: boolean } | null = null, next: { q: Q } | null = null;
  const go = (q: Q) => { out = { n: ++n, q, wanted: true }; send(out.n, q); };
  return {
    ask(q: Q) { if (out) next = { q }; else go(q); },
    heard(k: number, a: A) { if (!out || k !== out.n) return; const { q, wanted } = out, w = next; out = next = null; if (w) go(w.q); if (wanted) tell(a, q); },
    drop() { next = null; if (out) out.wanted = false; },
    wanted: (k: number) => out?.n === k && out.wanted,
    /** The question that is out, to ask it another way when the first way has failed. */
    get out() { return out ? { n: out.n, q: out.q } : null; },
    get busy() { return !!next || !!out?.wanted; },
  };
}

// ---- marks ----
/** The short name of a line, for a mark beside a row. Within one order no two are alike. */
const SHORT: Record<string, string> = { impulse: 'Impulse', area: 'Area', burst: 'Burst', heat: 'Case heat', nozzle: 'Exit', port: 'Port', length: 'Length', ash: 'Particles', burnMin: 'Time', burnMax: 'Time', wear: 'Wear', skin: 'Outside', boost: 'Boost', sustain: 'Evenness', tail: 'Tail', thrust: 'Thrust' };
export const shortOf = (key: string, label = key) => SHORT[key] ?? label;
/** What a change does to another line. 'meets': missed, and met with it. 'breaks': met, and missed with it. 'worse': missed, and further off with it. 'leaves': missed, and as it is. */
export interface Mark { kind: 'meets' | 'breaks' | 'worse' | 'leaves'; key: string; label: string; short: string; /** The mark in a whole sentence, for a pointer that rests on it and for a screen reader. */ says: string }
const SAYS: Record<Mark['kind'], (l: string) => string> = { meets: (l) => `“${l}” would be met too`, breaks: (l) => `“${l}” is met now, and would be missed`, worse: (l) => `“${l}” is missed, and would be further off`, leaves: (l) => `“${l}” stays missed` };
/** The marks of one answer. `missed`: the lines that the check found missed, with the one that was asked about, which gets no mark: the row is enough for it. */
export function marksOf(a: Pick<Advice, 'breaks' | 'worse' | 'meets'>, missed: { key: string; label: string }[], asked: string): Mark[] {
  const mark = (kind: Mark['kind'], q: { key: string; label: string }): Mark => ({ kind, key: q.key, label: q.label, short: shortOf(q.key, q.label), says: SAYS[kind](q.label) }), others = missed.filter((q) => q.key !== asked), met = others.filter((q) => a.meets.includes(q.label));
  return [...met.map((q) => mark('meets', q)), ...a.breaks.map((q) => mark('breaks', q)), ...a.worse.map((q) => mark('worse', q)), ...others.filter((q) => !met.includes(q) && !a.worse.some((w) => w.key === q.key)).map((q) => mark('leaves', q))];
}
