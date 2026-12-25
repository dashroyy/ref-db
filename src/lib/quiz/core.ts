// The rules of the quizzes: which eight questions make a round, in which order their answers stand, how an answer is checked and what is said to it.
// A round has a number. The number and the questions of the section give the round, and nothing else does, so that a link with the number
// opens the same round for everybody. What a reader has had before only decides which number comes next. No DOM here (src/scripts/quiz.ts).
import { num } from '../problems/core.ts';
import type { Guess, Many, Pair, Question, Quiz, Row } from './types.ts';

export const SIZE = 8, LAST = 9999;

const known = new Map<string, number>(); // the next round looks at some hundred others
const plain = (text: string) => { let h = known.get(text); if (h === undefined) { h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); known.set(text, h); } return h; };
/** A number that a text and the number of a round always give: the order of everything that is shuffled. */
export function hash(n: number, text: string): number {
  let h = plain(text) ^ Math.imul(n, 2654435761);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
const mixed = <T>(n: number, list: readonly T[], key: (x: T, i: number) => string): T[] => list.map((x, i) => ({ x, h: hash(n, key(x, i)) })).sort((a, b) => a.h - b.h).map((s) => s.x);

/** The number of a round from an address or from the storage: a whole number from 1 to 9999, or undefined. */
export const readRound = (s: unknown) => { const n = Number(s); return s !== null && s !== '' && Number.isInteger(n) && n >= 1 && n <= LAST ? n : undefined; };

const QUOTA = [0, 3, 3, 2];
/** One way to fill a round. The rules are given up one after the other, the least important first. */
function fill(all: Question[], size: number, each: number, twice: boolean, places: number[]): Question[] {
  const out: Question[] = [], have = (test: (q: Question) => boolean) => out.filter(test).length;
  const rules = [
    (q: Question) => have((x) => x.level === q.level) < QUOTA[q.level], (q: Question) => q.kind !== 'one' || have((x) => x.kind === 'one') < size / 2, (q: Question) => { const n = have((x) => x.page === q.page); return n < each || (twice && n === 1 && new Set(out.map((x) => x.page)).size === out.length); },
  ];
  const take = (list: Question[], skip: number, most = size) => { for (const q of list) if (most > 0 && out.length < size && !out.includes(q) && rules.slice(skip).every((ok) => ok(q))) { out.push(q); most--; } };
  for (const l of places) take(all.filter((q) => q.level === l), 0, 1);
  for (let skip = 0; skip <= rules.length; skip++) take(all, skip);
  return out;
}
/**
 * The round with the number n: three questions of level 1, three of level 2 and two of level 3, from at least seven pages where there are so many,
 * not more than half of them of the kind "one", and two guesses at most. One page may come twice: without that, some questions would never come up. The first try that keeps all of this is the round; if none does, the one that is nearest to it.
 */
export function round(quiz: Quiz, n: number): Question[] {
  const size = Math.min(SIZE, quiz.questions.length), pages = Math.min(size, new Set(quiz.questions.map((q) => q.page)).size), each = Math.ceil(size / Math.max(1, pages)), twice = each === 1;
  let best: Question[] = [], least = Infinity;
  for (let k = 0; k < 16 && least > 0; k++) {
    const out = fill(mixed(n + k * 65537, quiz.questions, (q) => q.id), size, each, twice, mixed(n + k * 65537, [1, 1, 1, 2, 2, 2, 3, 3], (l, i) => `place ${l} ${i}`));
    const off = [1, 2, 3].reduce((a, l) => a + Math.max(0, QUOTA[l] - out.filter((q) => q.level === l).length), 0) + 2 * Math.max(0, out.filter((q) => q.kind === 'one').length - size / 2) + Math.max(0, out.filter((q) => q.kind === 'guess').length - 2) + (each > 1 ? 0 : 2 * Math.max(0, pages - +twice - new Set(out.map((q) => q.page)).size));
    if (off < least) { best = out; least = off; }
  }
  // from easy to hard, without two of one kind or one page in a row where that is possible
  const row: Question[] = [], rest = best.slice();
  while (rest.length) {
    const last = row.at(-1), cost = (q: Question) => q.level * 2 + (last?.kind === q.kind ? 3 : 0) + (last?.page === q.page ? 4 : 0);
    const next = rest.reduce((a, b) => (cost(b) < cost(a) ? b : a)); row.push(next); rest.splice(rest.indexOf(next), 1);
  }
  return row;
}

/** What is kept of a question: right or not at the last time, and in which round of the reader that was. */
export interface Had { ok: boolean; at: number }
/**
 * The number of the next round: of many numbers the one whose round has the most questions that the reader has not had, or that they got wrong. `page`: where the
 * reader comes from, so that this page has a question in the round when it has one at all.
 */
export function nextRound(quiz: Quiz, had: Record<string, Had>, rounds: number, page?: string, r: () => number = Math.random): number {
  const worth = (q: Question) => { const h = had[q.id]; return (q.page === page ? 6 : 0) + (!h ? 4 : !h.ok ? 3 : Math.min(1, (rounds - h.at) / 6)); };
  const score = new Map(quiz.questions.map((q) => [q, worth(q)]));
  let best = 1, most = -1;
  for (let i = 0; i < 240; i++) { const n = 1 + Math.floor(r() * LAST), s = round(quiz, n).reduce((a, q) => a + score.get(q)!, 0); if (s > most) { best = n; most = s; } }
  return best;
}

// ---------- how a question is shown ----------
/** The right-hand sides of a "match": those of the pairs first, then those that belong to nothing. */
export const rights = (q: Pair) => [...q.pairs.map((p) => p[1]), ...(q.extra ?? [])];
const texts = (q: Question): string[] => (q.kind === 'one' || q.kind === 'many' ? q.options.map((o) => o.t) : q.kind === 'order' ? q.items : q.kind === 'match' ? rights(q) : q.kind === 'spot' ? q.spots.map((s) => s.name) : []);
/** A text that is a quantity and nothing else: 12, 0.5 mm, ±3%, 1,200 MPa. */
const amount = (t: string) => { const m = /^(?:about )?[±×]?\s?([−-]?[\d,]*\.?\d+)\s?(?:[^\d\s]\S{0,8})?$/.exec(t.replace(/&nbsp;|\u00a0/g, ' ').replace(/<[^>]+>/g, '')); return m ? Number(m[1].replace(/,/g, '').replace('−', '-')) : NaN; };
/** The order in which the answers of a question stand, as places in the file. Quantities stand from small to large, the rest is shuffled. */
export function shown(q: Question, n: number): number[] {
  const t = texts(q), at = t.map((_, i) => i);
  if (q.kind === 'spot') return at; // the numbers on a drawing go round it in the order of the file
  if (q.kind === 'one' || q.kind === 'many') { const v = t.map(amount); if (v.every(Number.isFinite)) return at.sort((a, b) => v[a] - v[b]); }
  const out = mixed(n, at, (i) => `${q.id}:${i}`);
  return q.kind === 'order' && out.every((x, i) => x === i) ? out.reverse() : out; // never in the right order from the start
}

// ---------- a guess on a scale ----------
const STEPS = 400;
/** The value at a place of the slider (0 to 1), in steps that a person would say: two digits that count. */
export function valueAt(q: Guess, u: number): number {
  const x = q.log ? q.from * (q.to / q.from) ** u : q.from + (q.to - q.from) * u;
  if (u <= 0) return q.from; if (u >= 1) return q.to;
  if (q.log) return Number(x.toPrecision(2));
  const raw = (q.to - q.from) / 100, e = 10 ** Math.floor(Math.log10(raw) + 1e-9), step = [1, 2, 5, 10].map((k) => k * e).find((s) => s >= raw * 0.999)!;
  return Number((q.from + Math.round((x - q.from) / step) * step).toPrecision(6));
}
export const placeOf = (q: Guess, v: number) => Math.min(1, Math.max(0, q.log ? Math.log(v / q.from) / Math.log(q.to / q.from) : (v - q.from) / (q.to - q.from)));
export const SLIDER = STEPS;
/** The values that count as right. */
export const band = (q: Guess): [number, number] => (q.by ? [q.answer / q.by, q.answer * q.by] : [q.answer - (q.within ?? 0), q.answer + (q.within ?? 0)]);
/** A value with its unit, as the pages write it. */
export const withUnit = (v: number, unit: string, sig = 4) => (unit === '×' ? `${num(v, sig)}×` : `${num(v, sig)}${unit ? `${unit === '%' || unit === '°' ? '' : ' '}${unit}` : ''}`);

// ---------- the answer ----------
/** An answer by the kind of the question: the place in the file of the option or the spot; the places of all that were chosen; the items in the order of the reader; for each pair the right-hand side, or −1; the value. */
export type Answer = number | number[];
/** A remark to one part of the answer: `of` is what the reader took or left out. */
export interface Remark { of: string; say: string }
export interface Verdict { ok: boolean; /** Right or not, in words, with how near it was. */ say: string; remarks: Remark[] }

const has = (q: Many, i: number) => q.options[i].right === true;
const some = (n: number, one: string, more: string) => (n === 1 ? one : more.replace('#', ['no', 'one', 'two', 'three', 'four', 'five'][n] ?? String(n)));
const Some = (n: number, one: string, more: string) => { const s = some(n, one, more); return s[0].toUpperCase() + s.slice(1); };

/** Is there an answer to check yet? What is missing, in words, or nothing. */
export function missing(q: Question, a: Answer | undefined): string {
  if (a === undefined) return q.kind === 'guess' ? 'Move the slider to your guess first.' : 'Choose an answer first.';
  if (q.kind === 'many' && !(a as number[]).length) return 'Choose at least one.';
  if (q.kind === 'match') { const n = (a as number[]).filter((x) => x < 0).length + q.pairs.length - (a as number[]).length; if (n) return Some(n, 'One line has no letter yet.', '# lines have no letter yet.'); }
  return '';
}
export function check(q: Question, a: Answer): Verdict {
  const right: Verdict = { ok: true, say: 'Right.', remarks: [] }, no = (say: string, remarks: Remark[] = []): Verdict => ({ ok: false, say, remarks });
  if (q.kind === 'one') { const o = q.options[a as number]; return o.right ? right : no('Not right.', o.no ? [{ of: o.t, say: o.no }] : []); }
  if (q.kind === 'spot') { const s = q.spots[a as number]; return s.right ? right : no('Not right.', s.no ? [{ of: s.name, say: s.no }] : []); }
  if (q.kind === 'many') {
    const took = a as number[], all = q.options.map((_, i) => i).filter((i) => has(q, i)), found = all.filter((i) => took.includes(i)), over = took.filter((i) => !has(q, i));
    if (found.length === all.length && !over.length) return right;
    const say = found.length === all.length ? `Not quite. You have ${all.length === 1 ? 'the right one' : 'all the right ones'}, and ${some(over.length, 'one', '#')} too many.` : found.length ? `Not quite. You have ${found.length} of the ${all.length} right ones${over.length ? `, and ${some(over.length, 'one that does not belong', '# that do not belong')}` : ''}.` : 'Not right.';
    return no(say, over.filter((i) => q.options[i].no).map((i) => ({ of: q.options[i].t, say: q.options[i].no! })));
  }
  if (q.kind === 'order') {
    const mine = a as number[], n = q.items.length, good = mine.filter((x, i) => x === i).length;
    if (good === n) return right;
    if (mine.every((x, i) => x === n - 1 - i)) return no('The other way round: the order is right, but it starts at the wrong end.');
    return no(good ? `Not quite. ${good} of ${n} ${good === 1 ? 'is in its place' : 'are in their places'}.` : 'Not right. None of them is in its place.');
  }
  if (q.kind === 'match') {
    const mine = a as number[], n = q.pairs.length, good = q.pairs.filter((p, i) => rights(q)[mine[i]] === p[1]).length;
    return good === n ? right : no(good ? `Not quite. ${good} of ${n} pairs ${good === 1 ? 'is' : 'are'} right.` : 'Not right. None of the pairs belong together.');
  }
  const v = a as number, [lo, hi] = band(q), is = withUnit(q.answer, q.unit);
  if (v >= lo * (1 - 1e-9) - 1e-12 && v <= hi * (1 + 1e-9) + 1e-12) return { ...right, say: `Right. The value is ${is}.` };
  const high = v > q.answer, k = high ? v / q.answer : q.answer / v, far = q.log && k >= 1.95 ? `, by a factor of about ${num(k, k < 10 ? 2 : 1)}` : '';
  return no(`Too ${high ? 'high' : 'low'}${far}. The value is ${is}.`);
}
/** What the right answer is, in words: for a reader who listens, and for the list at the end. */
export function solution(q: Question): string {
  if (q.kind === 'one' || q.kind === 'many') return q.options.filter((o) => o.right).map((o) => o.t).join('; ');
  if (q.kind === 'spot') return q.spots.find((s) => s.right)!.name;
  if (q.kind === 'order') return (q as Row).items.map((t, i) => `${i + 1}. ${t}`).join('; ');
  if (q.kind === 'match') return q.pairs.map(([l, r]) => `${l}: ${r}`).join('; ');
  return withUnit(q.answer, q.unit);
}

// ---------- the end of a round ----------
/** The pages worth reading again: those of the wrong answers, each once, in the order of the round. */
export function again(qs: Question[], ok: boolean[]): Question[] {
  const seen = new Set<string>();
  return qs.filter((q, i) => { const k = `${q.page}#${q.at ?? ''}`; if (ok[i] || seen.has(k)) return false; seen.add(k); return true; });
}
/** The result as a text to paste. */
export const resultText = (section: string, ok: boolean[], n: number, url: string) => `REF·DB quiz, ${section}: ${ok.filter(Boolean).length} of ${ok.length} right.\nRound ${n}: ${url}`;
