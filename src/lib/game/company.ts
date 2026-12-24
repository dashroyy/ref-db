// The player's rocket motor company: its name and mark, what an order pays, its books, its standing with the customers, its size, and
// its best results of a week. Pure: no page and no store. The page keeps the text under COMPANY_KEY and gives it back to readCompany,
// which takes anything and never throws. The results themselves are in the career (career.ts).
//
//   Name    cleanName(text), lettersOf(name), readMark(v), readCompany(text), ideaFor(dice): an invented name with its mark
//   Money   payOf(order): what each motor pays, before anyone has bid; moneyOf(order, bill, lost, score): what a delivery came to; netOf(money)
//   Books   ledgerOf(career): a line for each contract; booksOf(career): their sum; bankSays(books)
//   Record  standingOf(career, customer), growthOf(career): five sizes. They change words and paper, and never what may be built
//   Week    weekOf(date): its Monday; bestOf(career, week?): the best five; entryOf(...): what a table for everyone would need
//
// Every £ here is a game value.

import { sameOrder, type Career, type Done } from './career.ts';
import type { Order } from './contract.ts';
import { PRICE, type Bill } from './cost.ts';
import { versionOf } from './desk.ts';
import { linkOf } from './link.ts';
import type { MotorDesign } from './motor.ts';
import { CUSTOMERS, type CustomerKey } from './orders.ts';
import type { Medal, Score } from './score.ts';

export const COMPANY_KEY = 'refdb-motor-company', LONGEST = 28, UNNAMED = 'Your company';

// ---- the name ----

/** The characters of a text as a reader counts them: a letter with its accents is one, and so is an emoji of several parts. */
const letters = (s: string): string[] => (typeof Intl !== 'undefined' && 'Segmenter' in Intl ? Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s), (q) => q.segment) : Array.from(s));
/** What nobody can see, or what turns the text around it: control, private and direction characters, blanks that count as letters, and halves of a character. */
const UNSEEN = /[\p{Cc}\p{Co}\p{Cs}\p{Cn}\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\u2800\u3164\ufeff\uffa0\ufff9-\ufffc\u{e0000}-\u{e0fff}]/gu, JOINED = /^[\p{L}\p{M}\p{Extended_Pictographic}\p{Emoji_Modifier}]/u;
/** A name as a person may type it, made fit to show: one line, at most 28 characters, nothing unseen. '' if nothing is left. It is still only text, and never HTML. */
export function cleanName(text: unknown, most = LONGEST): string {
  if (typeof text !== 'string') return ''; let s = text.slice(0, 4000).normalize('NFC').replace(/\s+/gu, ' ').replace(UNSEEN, '').replace(/(\p{M}{3})\p{M}+/gu, '$1'); // no towers of accents
  s = s.replace(/[\u200c\u200d]/g, (m, at: number) => (at && JOINED.test(s.slice(at + 1)) ? m : '')).replace(/ +/g, ' ').trim(); // a joiner stays only where it joins
  s = letters(s).slice(0, most).join('').replace(/[\u200c\u200d\s]+$/u, ''); return /[\p{L}\p{N}\p{S}\p{P}]/u.test(s) ? s : '';
}
/** One or two letters for the mark, in capitals. */
export const cleanLetters = (text: unknown) => (typeof text === 'string' ? cleanName(cleanName(text.replace(/\s/gu, ''), 2).toLocaleUpperCase('en'), 2) : '');
/** The letters that a name suggests: the first of its first two words, or the first two of its only one. */
export function lettersOf(name: string): string { const words = cleanName(name).split(/[^\p{L}\p{N}\p{M}\u200c\u200d]+/u).filter(Boolean); return cleanLetters(words.length > 1 ? letters(words[0])[0] + letters(words[1])[0] : words[0] ?? '') || 'RM'; }

// ---- the mark ----

/** Six plain shapes, each drawn in a box of 36 by 36. `y`: the middle of the letters, and `k`: how large they are against those in the square. */
export const SHAPES = {
  plate: { name: 'Square', d: 'M1 1h34v34H1z', y: 18, k: 1 }, disc: { name: 'Circle', d: 'M18 1a17 17 0 1 1 0 34a17 17 0 1 1 0-34z', y: 18, k: 0.92 }, shield: { name: 'Shield', d: 'M2 1h32v18c0 8-7 13-16 16C9 32 2 27 2 19z', y: 16, k: 0.95 },
  hex: { name: 'Hexagon', d: 'M10 2h16l9 16-9 16H10L1 18z', y: 18, k: 0.92 }, nose: { name: 'Nose cone', d: 'M18 1c8 6 14 14 14 22v12H4V23C4 15 10 7 18 1z', y: 23, k: 0.86 }, flag: { name: 'Flag', d: 'M1 4h34l-7 14 7 14H1z', y: 18, k: 0.86 },
} as const;
export type ShapeKey = keyof typeof SHAPES;
export const HUES: [name: string, hue: number][] = [['Red', 4], ['Rust', 22], ['Ochre', 44], ['Moss', 82], ['Green', 140], ['Teal', 175], ['Blue', 205], ['Navy', 228], ['Violet', 270], ['Plum', 315]];
export interface Mark { text: string; shape: ShapeKey; hue: number }
/** A mark out of anything: what is wrong in it is replaced. */
export function readMark(v: unknown): Mark {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, hue = typeof o.hue === 'number' && Number.isFinite(o.hue) ? ((Math.round(o.hue) % 360) + 360) % 360 : HUES[6][1]; return { text: cleanLetters(o.text) || 'RM', shape: typeof o.shape === 'string' && Object.hasOwn(SHAPES, o.shape) ? (o.shape as ShapeKey) : 'plate', hue };
}

/** `name`: '' for a company that the player did not want to name. `founded`: the date in UTC, YYYY-MM-DD. */
export interface Company { name: string; mark: Mark; founded: string }
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(Date.parse(v)).toISOString().slice(0, 10) === v;
/** The company out of what was stored. Null if there is none yet, and then the page asks. */
export function readCompany(text: string | null | undefined): Company | null {
  let v: unknown; try { v = JSON.parse(text ?? ''); } catch { return null; } if (!v || typeof v !== 'object' || Array.isArray(v)) return null; const o = v as Record<string, unknown>; if (typeof o.name !== 'string') return null;
  const name = cleanName(o.name), m = (o.mark && typeof o.mark === 'object' ? o.mark : {}) as Record<string, unknown>; return { name, mark: readMark({ ...m, text: cleanLetters(m.text) || lettersOf(name || UNNAMED) }), founded: isDay(o.founded) ? o.founded : '' };
}
export const titleOf = (c: Company | null) => c?.name || UNNAMED;
// Invented, all of them: a place that is on no map that we know, and what a small firm calls itself
const PLACES = ['Tarnwick', 'Skerrow', 'Dunmarrow', 'Eskgarth', 'Quernby', 'Larkfell', 'Ormsgarth', 'Thornholt', 'Wexmoor', 'Harrowby', 'Penhallick', 'Brackendale', 'Fennimoor', 'Strathmarl', 'Cawdale', 'Millrigg'], TRADES = ['Motors', 'Motor Company', 'Rocket Works', 'Propulsion', 'Rocketry', '& Sons, Motors', '& Sisters', 'Thrust Co.'];
/** An invented name with a mark, for a player who does not want to think of one. `dice`: 0 to 1. */
export function ideaFor(dice: () => number): { name: string; mark: Mark } { const pick = <T,>(a: readonly T[]) => a[Math.min(a.length - 1, Math.floor(dice() * a.length))], name = `${pick(PLACES)} ${pick(TRADES)}`; return { name, mark: { text: lettersOf(name), shape: pick(Object.keys(SHAPES) as ShapeKey[]), hue: pick(HUES)[1] } }; }

// ---- what an order pays ----

/** On top of the cost of the rival: 3%, and up to 7% more from a customer who hardly looks at the price. Game values, tried on 126 orders of every level: a bid as good as the rival's earns some 6%, one in seven of the bids with the best scores makes a loss, and nearly one in two of the poor ones. */
export const MARGIN = { least: 0.03, more: 0.07, all: 50 };
/** What the customer pays for each motor, £. It comes from the order alone, so it is known before anyone has bid. */
export const payOf = (o: Pick<Order, 'rival' | 'weights'>) => Math.round((o.rival.cost * (1 + MARGIN.least + MARGIN.more * Math.max(0, 1 - o.weights.cost / MARGIN.all))) / 10) * 10;

/** What a delivery came to, whole £. `pays`: for each motor. `bill`: what the batch cost to make, by the rows of the shop's bill. `again`: motors made anew for those that were lost. `taken`: false for a batch that was sent back, which pays nothing. `total`: its score. `rate`: the PRICE of that day (cost.ts); books from before it have none, and are read at today's prices. */
export interface Money { pays: number; qty: number; lost: number; bill: Record<string, number>; again: number; taken: boolean; total: number; when: string; rate?: number }
export const ROWS: Record<string, string> = { case: 'Cases', look: 'Inspection of the cases', proof: 'Proof tests', insulation: 'Insulation', charge: 'Charges', chargeLook: 'Inspection of the charges', nozzle: 'Nozzles', closures: 'Closures', assembly: 'Assembly', redone: 'Work done again in the shop' };
/** The money of a batch that was fired. A lost motor is made again at what one motor of this batch cost without its tooling. */
export function moneyOf(o: Pick<Order, 'rival' | 'weights' | 'qty'>, b: Pick<Bill, 'rows' | 'rework' | 'each'>, lost: number, s: Pick<Score, 'state' | 'total'>, when: Date | number = Date.now()): Money {
  const taken = s.state === 'accepted', bill: Record<string, number> = {}; for (const r of b.rows) { const v = Math.round(r.once + r.each * o.qty); if (v) bill[r.key] = v; } if (Math.round(b.rework)) bill.redone = Math.round(b.rework);
  return { pays: payOf(o), qty: o.qty, lost, bill, again: taken ? Math.round(lost * b.each) : 0, taken, total: taken ? s.total : 0, when: new Date(when).toISOString(), rate: PRICE };
}
export const incomeOf = (m: Money) => (m.taken ? m.pays * m.qty : 0), madeFor = (m: Money) => Object.values(m.bill).reduce((a, v) => a + v, 0);
/** The result of a contract, £: income − what the batch cost − the motors that were made again. */
export const netOf = (m: Money) => incomeOf(m) - madeFor(m) - m.again;
/** A moment that has a year of four figures, so that its date can be cut from its text. */
export const sane = (ms: number) => ms >= 0 && ms < 2.5e14;
/** Money out of what was stored, or null. */
export function readMoney(v: unknown): Money | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, num = (q: unknown, most: number) => (typeof q === 'number' && Number.isFinite(q) && q >= 0 && q <= most ? Math.round(q) : NaN), qty = num(o.qty, 1e4), lost = num(o.lost, qty), pays = num(o.pays, 1e7), again = num(o.again, 1e9), total = num(o.total, 100), when = typeof o.when === 'string' ? Date.parse(o.when.slice(0, 40)) : NaN;
  if (!(qty > 0) || !sane(when) || [lost, pays, again, total].some(Number.isNaN) || !o.bill || typeof o.bill !== 'object') return null; const up = o.rate === PRICE ? 1 : PRICE, bill: Record<string, number> = {}; for (const k of Object.keys(ROWS)) { if (!Object.hasOwn(o.bill, k)) continue; const q = num((o.bill as Record<string, unknown>)[k], 1e9); if (Number.isNaN(q)) return null; bill[k] = up * q; }
  return { pays: up * pays, qty, lost, bill, again: up * again, taken: o.taken === true, total, when: new Date(when).toISOString(), rate: PRICE };
}
/** Of two deliveries of one order the books keep one: the one with the better score, and of two with the same score the one that earned more. A batch that was taken goes before one that was sent back. */
export const better = (a: Money | undefined, b: Money | undefined) => (!a ? b : !b ? a : b.taken !== a.taken ? (b.taken ? b : a) : b.total > a.total || (b.total === a.total && netOf(b) > netOf(a)) ? b : a);
/** £ in words: £12,300 and −£4,100. */
export const pounds = (v: number) => `${Math.round(v) < 0 ? '−' : ''}£${Math.abs(Math.round(v)).toLocaleString('en-GB')}`;

// ---- the books ----

/** A line of the ledger. `money` is null for a contract from before the books: nobody knows what it came to, and that is not the same as nothing. */
export interface Entry { code: string; title: string; customer: string; level: number; when: string; money: Money | null; total: number; medal: Medal | null }
/** Every contract once, the last one first. */
export function ledgerOf(c: Career): Entry[] {
  const of = (r: { code: string; title: string; customer: string; level: number }) => ({ code: r.code, title: r.title, customer: r.customer, level: r.level });
  const back = c.back ?? []; return [...c.done.filter((r) => r.money || !back.some((b) => sameOrder(b, r))).map((r): Entry => ({ ...of(r), when: r.money?.when ?? r.when, money: r.money ?? null, total: r.total, medal: r.medal })), ...back.map((r): Entry => ({ ...of(r), when: r.money.when, money: r.money, total: 0, medal: null }))].sort((a, b) => (a.when < b.when ? 1 : a.when > b.when ? -1 : 0));
}
/** `delivered`: motors that a customer has. Every one that was lost was made again, so a batch that was taken is delivered in full. `before`: contracts from before the books. */
export interface Books { contracts: number; turnover: number; made: number; again: number; result: number; delivered: number; lost: number; back: number; before: number }
export function booksOf(c: Career): Books {
  const b: Books = { contracts: 0, turnover: 0, made: 0, again: 0, result: 0, delivered: 0, lost: 0, back: 0, before: 0 };
  for (const { money: m } of ledgerOf(c)) { if (!m) { b.before++; continue; } b.contracts++; b.turnover += incomeOf(m); b.made += madeFor(m); b.again += m.again; b.result += netOf(m); b.lost += m.lost; if (m.taken) b.delivered += m.qty; else b.back++; } return b;
}
/** A company in the red can go on as before: it only gets a letter. '' while there is nothing to write about. */
export function bankSays(b: Books): string {
  if (b.result >= 0) return ''; const deep = -b.result / Math.max(1, b.turnover);
  return !b.turnover ? 'We note that money has so far left the account in one direction. We look forward to the other one.' : deep < 0.05 ? 'We note that the account is a little overdrawn. We are sure that you have noted it too.' : deep < 0.3 ? 'We have looked at your accounts, and then we have looked at them again. Do call in when you are passing.' : 'We have moved your file to a larger cabinet. We remain, as ever, patient.';
}

// ---- the record ----

const WORTH: Record<Medal, number> = { bronze: 1, silver: 2, gold: 3, platinum: 4 };
/** What a customer thinks of the company, in a few words, from the medals won with them: 1 for a bronze one, up to 4 for platinum. */
export const STANDINGS = [{ from: 0, say: 'Has not heard of you' }, { from: 1, say: 'Has your card' }, { from: 3, say: 'Asks you to bid' }, { from: 7, say: 'Counts on you' }, { from: 14, say: 'Calls you first' }];
export interface Standing { key: CustomerKey; name: string; say: string; level: number; n: number; medals: Partial<Record<Medal, number>>; back: number }
export function standingOf(c: Career, key: CustomerKey): Standing {
  const won = c.done.filter((r) => r.customer === key), back = (c.back ?? []).filter((r) => r.customer === key).length, points = won.reduce((s, r) => s + WORTH[r.medal], 0), level = STANDINGS.filter((s) => points >= s.from).length - 1, medals: Standing['medals'] = {}; for (const r of won) medals[r.medal] = (medals[r.medal] ?? 0) + 1;
  return { key, name: CUSTOMERS[key].name, level, n: won.length, medals, back, say: !won.length && back ? 'Remembers the batch it sent back' : `${STANDINGS[level].say}${back ? ', in spite of a batch it sent back' : ''}` };
}
/** All customers, the best standing first. */
export const standings = (c: Career) => (Object.keys(CUSTOMERS) as CustomerKey[]).map((k) => standingOf(c, k)).sort((a, b) => b.level - a.level || b.n - a.n || b.back - a.back);

/** Five sizes, by the contracts that were accepted and the customers that they were for. A size changes the words and the letterhead. Everything may be built from the first day. */
export const SIZES = [
  { name: 'Workshop', from: 0, who: 0, trade: 'Rocket motors made to order', place: 'One bench, one stand, one kettle' }, { name: 'Works', from: 3, who: 2, trade: 'Rocket motor works', place: 'Case shop and test stand' }, { name: 'Supplier', from: 8, who: 4, trade: 'Solid rocket motors', place: 'Case shop, casting house and test stand' },
  { name: 'Main supplier', from: 20, who: 6, trade: 'Solid rocket motors, single and in series', place: 'Works, casting house and test range' }, { name: 'Group', from: 45, who: 8, trade: 'A group of companies', place: 'Cases, Charges, Nozzles, Test Range, Catering' },
];
export interface Growth { index: number; name: string; trade: string; place: string; contracts: number; customers: number; next: { name: string; contracts: number; customers: number } | null; supplies: string[] }
/** The size of the company. `next`: what is still missing for the next one. `supplies`: the customers whose names it may print on its paper, the best three. */
export function growthOf(c: Career): Growth {
  const contracts = c.done.length, who = new Set(c.done.map((r) => r.customer)).size, index = SIZES.filter((s) => contracts >= s.from && who >= s.who).length - 1, s = SIZES[index], up = SIZES[index + 1];
  return { index, name: s.name, trade: s.trade, place: s.place, contracts, customers: who, next: up ? { name: up.name, contracts: Math.max(0, up.from - contracts), customers: Math.max(0, up.who - who) } : null, supplies: index < 2 ? [] : standings(c).filter((q) => q.level >= 2).slice(0, 3).map((q) => q.name) };
}

// ---- the week ----

/** The Monday of the week of a date, both YYYY-MM-DD in UTC. A week is Monday 00:00 to Sunday 24:00, also over New Year. */
export function weekOf(date: string): string { const t = isDay(date) ? Date.parse(date) : NaN; if (Number.isNaN(t)) throw new RangeError(`"${date}" is no date`); const day = Math.round(t / 864e5); return new Date((day - ((day + 3) % 7)) * 864e5).toISOString().slice(0, 10); } // 1970-01-01 was a Thursday
const said = (day: string, o: Intl.DateTimeFormatOptions) => new Date(Date.parse(day)).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
export const sayDay = (day: string) => said(day, { day: 'numeric', month: 'long', year: 'numeric' });
/** "21 to 27 December 2026", "28 December 2026 to 3 January 2027". */
export function sayWeek(monday: string): string { const end = new Date(Date.parse(monday) + 6 * 864e5).toISOString().slice(0, 10), same = (n: number) => monday.slice(0, n) === end.slice(0, n); return `${said(monday, { day: 'numeric', ...(same(7) ? {} : { month: 'long' }), ...(same(4) ? {} : { year: 'numeric' }) })} to ${sayDay(end)}`; }

export interface Best { code: string; title: string; customer: string; level: number; total: number; medal: Medal; when: string }
export const FIVE = 5;
/** The best five results of all time, or of the week that begins on a Monday. An order counts once. A result of this week that was not the best one for its order is in `week` of the career. */
export function bestOf(c: Career, monday?: string): Best[] {
  const of = (r: Done, q: { total: number; medal: Medal; when: string }): Best => ({ code: r.code, title: r.title, customer: r.customer, level: r.level, total: q.total, medal: q.medal, when: q.when }), inside = (when: string) => !monday || weekOf(when.slice(0, 10)) === monday;
  return c.done.flatMap((r) => (inside(r.when) ? [of(r, r)] : r.week && inside(r.week.when) ? [of(r, r.week)] : [])).sort((a, b) => b.total - a.total || (a.when < b.when ? -1 : a.when > b.when ? 1 : 0)).slice(0, FIVE);
}

/** One result as a table for everyone would take it: who, which order in which version of the orders, and the motor as in a link (link.ts). No total: whoever keeps the table has to work it out from the motor. Nothing here sends it anywhere. */
export interface Entered { company: string; mark: Mark; code: string; v: number; design: string }
export const entryOf = (c: Company | null, r: Pick<Done, 'code' | 'v'>, d: MotorDesign): Entered => ({ company: cleanName(titleOf(c)) || UNNAMED, mark: readMark(c?.mark), code: r.code, v: versionOf(r), design: linkOf(d) });
