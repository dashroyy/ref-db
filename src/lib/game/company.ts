// The player's rocket motor company: its name and logo, what an order pays, its books, its standing with the customers, its size, and
// its best results of a week. Pure: no page and no store. The page keeps the text under COMPANY_KEY and gives it back to readCompany,
// which takes anything and never throws. The results themselves are in the career (career.ts).
//
//   Name    readCompany(text). What a name and a logo may be is in naming.ts and mark.ts, and an invented one comes from styles.ts
//   Money   payOf(order): what each motor pays, before anyone has bid; moneyOf(order, bill, lost, score): what a delivery came to; netOf(money)
//   Books   ledgerOf(career): a line for each contract; booksOf(career): their sum; fundsOf(career, prizes): that and the starting capital; bankSays(books, in hand)
//   Record  standingOf(career, customer), growthOf(career): five sizes. They change words and paper, and never what may be built
//   Week    weekOf(date): its Monday; bestOf(career, week?): the best five; entryOf(...): what a table for everyone would need
//
// Every £ here is a game value.

import { sameOrder, type Career, type Done } from './career.ts';
import type { Order } from './contract.ts';
import { PRICE, type Bill } from './cost.ts';
import { versionOf } from './desk.ts';
import { linkOf } from './link.ts';
import { readMark, type Mark } from './mark.ts';
import type { MotorDesign } from './motor.ts';
import { cleanLetters, cleanName, lettersOf } from './naming.ts';
import { CUSTOMERS, type CustomerKey } from './orders.ts';
import { isPaint } from './rocketpaint.ts';
import type { Medal, Score } from './score.ts';
import { tens } from './shown.ts';

export { cleanName, readMark, type Mark }; // the service for the weekly table takes them from here

export const COMPANY_KEY = 'refdb-motor-company', UNNAMED = 'Your company';

// ---- the company ----

/** `name`: '' for a company that the player did not want to name. `founded`: the date in UTC, YYYY-MM-DD. After a bankruptcy (bankruptcy.ts) `again` says how many there were and the day of the last new start,
 * and `looks` the colours that rank and size had opened before it: they stay won. Both are absent in every other company. */
export interface Company { name: string; mark: Mark; founded: string; /** The code of the paint of its test rocket (rocketpaint.ts). Absent: the one made from the logo, which then follows the logo. */ paint?: string; again?: { n: number; when: string }; looks?: string[] }
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(Date.parse(v)).toISOString().slice(0, 10) === v;
/** The company out of what was stored. Null if there is none yet, and then the page asks. */
export function readCompany(text: string | null | undefined): Company | null {
  let v: unknown; try { v = JSON.parse(text ?? ''); } catch { return null; } if (!v || typeof v !== 'object' || Array.isArray(v)) return null; const o = v as Record<string, unknown>; if (typeof o.name !== 'string') return null;
  const name = cleanName(o.name), m = (o.mark && typeof o.mark === 'object' ? o.mark : {}) as Record<string, unknown>; return { name, mark: readMark({ ...m, text: cleanLetters(m.text) || lettersOf(name || UNNAMED) }), founded: isDay(o.founded) ? o.founded : '', ...(isPaint(o.paint) ? { paint: o.paint } : {}), ...againIn(o) };
}
const againIn = (o: Record<string, unknown>): Pick<Company, 'again' | 'looks'> => {
  const a = (o.again && typeof o.again === 'object' ? o.again : {}) as Record<string, unknown>, n = typeof a.n === 'number' && Number.isInteger(a.n) && a.n > 0 ? Math.min(999, a.n) : 0, looks = Array.isArray(o.looks) ? [...new Set(o.looks.filter((k): k is string => typeof k === 'string' && /^[a-z-]{1,24}$/.test(k)))].slice(0, 50) : [];
  return { ...(n && isDay(a.when) ? { again: { n, when: a.when } } : {}), ...(looks.length ? { looks } : {}) };
};
/** The line of the letterhead on the age of the company: "Founded 3 January 2027", and after a bankruptcy "Founded again on 3 January 2027 after one bankruptcy". '' where nobody knows. */
export const sayFounded = (c: Pick<Company, 'founded' | 'again'>): string => (c.again ? `Founded again on ${sayDay(c.again.when)} after ${['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][c.again.n - 1] ?? c.again.n} ${c.again.n === 1 ? 'bankruptcy' : 'bankruptcies'}` : c.founded ? `Founded ${sayDay(c.founded)}` : '');
export const titleOf = (c: Company | null) => c?.name || UNNAMED;
// ---- what an order pays ----

/**
 * GAME. What every company starts with, £. Measured on ten contracts of careless, ordinary and skilled players: with this sum a careless first batch leaves £230,000 or more in hand, so nobody is below zero after one mistake, and a large
 * batch that comes back can still sink a company. It buys one machine at once, and not two: the two cheapest cost £520,000 together.
 * It is never written down: it is added wherever the money in hand is worked out (fundsOf). So a company from before has it too, once, whatever its books went through, out of a file or out of the store, and however often it is read.
 */
export const CAPITAL = 500000;

/** On top of the cost of the rival: 3%, and up to 7% more from a customer who hardly looks at the price. Game values, tried on 126 orders of every level: a bid as good as the rival's earns some 6%, one in seven of the bids with the best scores makes a loss, and nearly one in two of the poor ones. */
export const MARGIN = { least: 0.03, more: 0.07, all: 50 };
/**
 * A fee for the design, £ for the whole contract, on top of what the motors pay: the work of a design is the same for two motors and for a hundred, and it grows with what is asked. By the level of a drawn order, and a tenth more
 * for each special demand. Game values, set on sixty drawn orders of each level: a motor as good as the rival's leaves about £280,000, £390,000, £580,000 and £970,000 at levels 1 to 4 (before there was a fee, and with batches a tenth as large, it left
 * £19,000, £17,000, £23,000 and £27,000, so the hardest contracts paid no better than the easiest and a batch of two was not worth taking). FIRST: the first contract of all, so that the path its tour shows
 * (the wall to 1.0 mm, the X-ray of the charge) ends a little in the black and not £1,420 in the red. The campaign and the special contracts are written by hand: three of the campaign name a fee of their own (Order.fee, missions.ts), and the others pay as they did.
 */
export const FEE: Record<number, number> = { 1: 60000, 2: 180000, 3: 280000, 4: 600000 }, FEE_MORE = 0.1, FIRST_FEE = 30000; // ten times those of the batches before version 8, as the batches are
/** The scale of the money. Since version 8 of the contracts a batch is ten times as large, and so is every sum; books, machines and prizes from before are multiplied by ten when they are read, once: what is written carries this number. */
export const MONEY = 8, TENFOLD = 10;
/** The fee of an order: its own, or by its code that of a drawn one of levels 1 to 4 or of the first contract. 0 for every other, and for whatever has no code. */
export const feeOf = (o: Partial<Pick<Order, 'code' | 'extra' | 'fee'>>) => { if (o.fee) return o.fee; const level = /^[1-4]-/.test(o.code ?? '') ? +o.code![0] : 0; return level ? Math.round(FEE[level] * (1 + FEE_MORE * (o.extra?.length ?? 0))) : o.code === '0-demo' ? FIRST_FEE : 0; };
/** What the customer pays for each motor, £: the motor, and its share of the fee for the design. It comes from the order alone, so it is known before anyone has bid. Without a code and a number of motors (a rival and weights alone) it is the motor alone, as before there was a fee. */
export const payOf = (o: Pick<Order, 'rival' | 'weights'> & Partial<Pick<Order, 'code' | 'extra' | 'qty' | 'was' | 'fee'>>) => o.was?.pay ?? Math.round((o.rival.cost * (1 + MARGIN.least + MARGIN.more * Math.max(0, 1 - o.weights.cost / MARGIN.all)) + (o.qty ? feeOf(o) / o.qty : 0)) / 10) * 10;
/** What an order leaves when the motor is as good as the rival's: the pay less the rival's cost, for the whole batch, in whole £10,000 (£1,000 below £100,000). The board says it, because the sum that is paid says more about the size of the batch than about the job. `more`: what the customer pays on top for the design (extraOf). */
export const leavesOf = (o: Pick<Order, 'rival' | 'weights' | 'qty'> & Partial<Pick<Order, 'code' | 'extra' | 'was' | 'fee'>>, more = 0) => { const v = (payOf(o) - o.rival.cost) * o.qty + more, to = Math.abs(v) < 1e5 ? 1000 : 10000; return Math.round(v / to) * to; };

/** GAME. What a customer who knows the company pays on top of the fee for the design, as a share of it, by its standing there (STANDINGS): 10% more at each step. It is money and nothing else: no line, no rival and no point of a contract knows of it.
 * Only the contracts that are drawn for the board have it (levels 1 to 4): the campaign, the special contracts and the first one are written by hand, and pay everybody the same. */
export const MORE = [0, 0.1, 0.2, 0.3, 0.4];
/** That sum for a contract, whole £100. What was agreed when a contract was taken is kept by terms.ts, so it does not change under the player's hands. */
export const extraOf = (o: Partial<Pick<Order, 'code' | 'extra'>>, standing: number) => (/^[1-4]-/.test(o.code ?? '') ? Math.round((feeOf(o) * (MORE[standing] ?? 0)) / 100) * 100 : 0);
/** What a standing is worth, in words: "pays 30% more for the design". '' where it is worth nothing. */
export const sayMore = (standing: number) => (MORE[standing] ? `pays ${Math.round(100 * MORE[standing])}% more for the design` : '');

/** What a delivery came to, whole £. `pays`: for each motor. `bill`: what the batch cost to make, by the rows of the shop's bill. `again`: motors made anew for those that were lost. `taken`: false for a batch that was sent back, which pays nothing. `total`: its score. `rate`: the PRICE of that day (cost.ts); books from before it have none, and are read at today's prices. */
export interface Money { pays: number; qty: number; lost: number; bill: Record<string, number>; again: number; taken: boolean; total: number; when: string; rate?: number; /** The scale of these sums (MONEY); books from before version 8 have none, and are read tenfold. */ v?: number; /** Of a batch that came back: what its good motors are worth, which is kept for the next batch (keptOf). Absent: nothing, as in every batch that came back before version 8. */ kept?: number; /** What the customer agreed to pay on top for the design, £ for the whole batch (extraOf). Absent: nothing. */ extra?: number }
export const ROWS: Record<string, string> = { case: 'Cases', look: 'Inspection of the cases', proof: 'Proof tests', insulation: 'Insulation', charge: 'Charges', chargeLook: 'Inspection of the charges', grid: 'Support grids', nozzle: 'Nozzles', closures: 'Closures', assembly: 'Assembly', redone: 'Work done again in the shop' };
/** The money of a batch that was fired. A lost motor is made again at what one motor of this batch cost without its tooling. `extra`: what was agreed on top for the design (terms.ts). */
export function moneyOf(o: Pick<Order, 'rival' | 'weights' | 'qty'> & Partial<Pick<Order, 'code' | 'extra' | 'was' | 'fee'>>, b: Pick<Bill, 'rows' | 'rework' | 'each'>, lost: number, s: Pick<Score, 'state' | 'total'>, when: Date | number = Date.now(), extra = 0): Money {
  const taken = s.state === 'accepted', bill: Record<string, number> = {}; for (const r of b.rows) { const v = Math.round(r.once + r.each * o.qty); if (v) bill[r.key] = v; } if (Math.round(b.rework)) bill.redone = Math.round(b.rework);
  return { pays: payOf(o), qty: o.qty, lost, bill, again: taken ? Math.round(lost * b.each) : 0, taken, total: taken ? s.total : 0, when: new Date(when).toISOString(), rate: PRICE, v: MONEY, ...(extra > 0 ? { extra } : {}), ...(taken ? {} : { kept: keepsOf(Object.values(bill).reduce((a, v) => a + v, 0), lost, o.qty) }) };
}
export const incomeOf = (m: Money) => (m.taken ? m.pays * m.qty + (m.extra ?? 0) : 0), madeFor = (m: Money) => Object.values(m.bill).reduce((a, v) => a + v, 0);
/** GAME. A batch that comes back is not paid, but its good motors are kept for the next batch of that contract: what is gone is the share of the lost ones. Before version 8 the whole batch was gone, and one careless
 * batch of the campaign left a new company £190,000 in the red before it had earned anything. The sum is written down with the batch (moneyOf), so a batch that came back before version 8 keeps nothing: every old entry of the
 * books reads exactly ten times what it was. `keptOf`: what the good motors of a batch that came back are worth, £. */
export const keptOf = (m: Money) => (m.taken ? 0 : m.kept ?? 0), keepsOf = (made: number, lost: number, qty: number) => Math.round(made * (1 - Math.min(1, lost / Math.max(1, qty))));
/** The result of a contract, £: income − what the batch cost − the motors that were made again, + what is kept of a batch that came back. */
export const netOf = (m: Money) => incomeOf(m) - madeFor(m) - m.again + keptOf(m);
/**
 * What a contract brought, for the report of its delivery: the result first, and then everything that made it so. Whole £10, as the bench says its costs, and the parts add up to the result.
 * `one`: the cost of one motor on paper, as the bid said it. It counts on the work that is done again on average, so the batch cost its motors × that only by chance: the line says by how much it did not, and why.
 * Without it the line says how much of the cost was work done again.
 */
export function broughtOf(m: Money, one?: number): { head: string; why: string } {
  const made = tens(madeFor(m)), again = tens(m.again), paid = tens(incomeOf(m)), kept = tens(keptOf(m)), net = paid - made - again + kept, redone = tens(m.bill.redone ?? 0), head = net < 0 ? `This contract lost ${pounds(-net)}.` : `This contract brought ${pounds(net)}.`;
  const off = one ? made - m.qty * tens(one) : 0, real = one ? madeFor(m) - m.qty * one : 0, told = Math.abs(real) >= 5 && off * real > 0; // a few £ of rounding are no work
  const plan = told ? ` The batch cost ${pounds(Math.abs(off))} ${off > 0 ? 'more' : 'less'} than ${m.qty === 1 ? `the ${pounds(tens(one!))} on paper` : `${m.qty.toLocaleString('en-GB')}\u00a0×\u00a0${pounds(tens(one!))}`}, because ${off > 0 ? 'more' : 'less'} work was done again in the shop than on average.` : '', part = !one && redone ? `, ${pounds(redone)} of it for work done again in the shop` : '';
  if (!m.taken) return { head, why: kept ? `A batch that is sent back pays nothing. This one cost ${pounds(made)} to make${part}. Its ${m.qty - m.lost === 1 ? 'one good motor waits' : `${Math.max(0, m.qty - m.lost)} good motors wait`} for your next batch, so ${pounds(made - kept)} is gone: the share of the ${m.lost === 1 ? 'one that was lost' : `${m.lost} that were lost`}.${plan}` : `A batch that is sent back pays nothing, and this one cost ${pounds(made)} to make${part}.${plan}` }; // without `kept`: a batch from before version 8, of which nothing was kept
  const lost = again ? `, and ${m.lost === 1 ? 'a new motor for the one that was lost' : `${m.lost} new motors for those that were lost`} ${pounds(again)}` : '';
  return { head, why: `The customer paid ${pounds(paid)}, ${net < 0 && !lost ? 'but ' : ''}the batch cost ${pounds(made)}${part}${lost}.${plan}` };
}
export const EARLY_LOSS = 'A loss on one of the first orders is normal.', IN_DEBT = 'Every contract stays open to a company below zero.';
/** A batch that was taken at a loss, for the line of the report. `mild`: it is one of the first orders of the company (`early`), where a loss is normal and no bad news, so the line is not red.
 * `tip`: what brings a profit, in one line. Nothing for a batch that earned money, or that came back: that one has its own words. */
export function lossOf(m: Money, early = false): { mild: boolean; tip: string } {
  if (!m.taken || tens(incomeOf(m)) - tens(madeFor(m)) - tens(m.again) >= 0) return { mild: false, tip: '' };
  return { mild: early, tip: `${early ? `${EARLY_LOSS} ` : ''}A profit comes when one motor costs less than the ${pounds(m.pays)} that the customer pays for it${m.lost ? ', and none is lost' : ''}.` };
}
/** What a delivery pays for the whole batch, for the board: the price of one motor × the motors of the order, and `more` that the customer pays on top for the design. */
export const batchPays = (o: Pick<Order, 'rival' | 'weights' | 'qty'> & Partial<Pick<Order, 'code' | 'extra' | 'was' | 'fee'>>, more = 0) => payOf(o) * o.qty + more;
/** A moment that has a year of four figures, so that its date can be cut from its text. */
export const sane = (ms: number) => ms >= 0 && ms < 2.5e14;
/** Money out of what was stored, or null. */
export function readMoney(v: unknown): Money | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, num = (q: unknown, most: number) => (typeof q === 'number' && Number.isFinite(q) && q >= 0 && q <= most ? Math.round(q) : NaN), qty = num(o.qty, 1e4), lost = num(o.lost, qty), pays = num(o.pays, 1e7), again = num(o.again, 1e9), total = num(o.total, 100), when = typeof o.when === 'string' ? Date.parse(o.when.slice(0, 40)) : NaN;
  if (!(qty > 0) || !sane(when) || [lost, pays, again, total].some(Number.isNaN) || !o.bill || typeof o.bill !== 'object') return null; const ten = o.v === MONEY ? 1 : TENFOLD, up = (o.rate === PRICE ? 1 : PRICE) * ten, bill: Record<string, number> = {}; /* ten: a batch from before version 8 is read as the tenfold batch that it would be now, at the same price for a motor */ for (const k of Object.keys(ROWS)) { if (!Object.hasOwn(o.bill, k)) continue; const q = num((o.bill as Record<string, unknown>)[k], 1e9); if (Number.isNaN(q)) return null; bill[k] = up * q; }
  const kept = o.taken !== true && o.v === MONEY ? num(o.kept, 1e10) : NaN, extra = o.v === MONEY ? num(o.extra, 1e8) : NaN; return { pays: (up / ten) * pays, qty: ten * qty, lost: ten * lost, bill, again: up * again, taken: o.taken === true, total, when: new Date(when).toISOString(), rate: PRICE, v: MONEY, ...(extra > 0 ? { extra: (o.rate === PRICE ? 1 : PRICE) * extra } : {}), ...(kept > 0 ? { kept: (o.rate === PRICE ? 1 : PRICE) * kept } : {}) };
}
/** Of two deliveries of one order the books keep one: the one with the better score, and of two with the same score the one that earned more. A batch that was taken goes before one that was sent back. */
export const better = (a: Money | undefined, b: Money | undefined) => (!a ? b : !b ? a : b.taken !== a.taken ? (b.taken ? b : a) : b.total > a.total || (b.total === a.total && netOf(b) > netOf(a)) ? b : a);
/** £ in words: £12,300 and −£4,100. */
/** A sum that runs up as a till counts it: how much of `span` has been counted at the share `f` of the way, fast at first and slow at the end, and exactly all of it at the end. */
export const countAt = (span: number, f: number): number => Math.round(span * (1 - (1 - Math.min(1, Math.max(0, f))) ** 3)) + 0; // + 0: never −0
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
  for (const { money: m } of ledgerOf(c)) { if (!m) { b.before++; continue; } b.contracts++; b.turnover += incomeOf(m); b.made += madeFor(m) - keptOf(m); b.again += m.again; b.result += netOf(m); b.lost += m.lost; if (m.taken) b.delivered += m.qty; else b.back++; } return b;
}
/** Why the sums of a company from before version 8 are ten times what its player remembers, with the result that they last saw, or '' for a company that has only known the large batches. It stands where a press on the money leads. */
export function tenfoldSays(c: Career): string {
  const old = c.done.filter((r) => r.money && (r.v ?? 0) < MONEY).map((r) => netOf(r.money!)), sum = old.reduce((a, v) => a + v, 0); return !old.length ? '' : `Every batch is ten times as large now, and so is all money. Your contracts from before were multiplied by ten: ${pounds(sum / TENFOLD).replace('−', '−\u2060')} is now ${pounds(sum).replace('−', '−\u2060')}. Nothing was lost.`; // the minus stays with its sum at the end of a line
}
/** What a company has had to spend so far, £: its starting capital, what its contracts came to, and the prize money of the fly-offs. The workshop takes its machines from it (cashOf of workshop.ts). */
export const fundsOf = (c: Career, prizes = 0) => CAPITAL + booksOf(c).result + prizes;
/** A company in the red can go on as before, or close and start again (bankruptcy.ts): it gets a letter. '' while there is nothing to write about. `hand`: the money in hand; without it, what the contracts alone came to. */
export function bankSays(b: Books, hand = b.result): string {
  if (hand >= 0) return ''; const deep = -hand / Math.max(1, b.turnover);
  return !b.turnover ? 'We note that money has so far left the account in one direction. We look forward to the other one.' : deep < 0.05 ? 'We note that the account is a little overdrawn. We are sure that you have noted it too.' : deep < 0.3 ? 'We have looked at your accounts, and then we have looked at them again. Do call in when you are passing.' : 'We have moved your file to a larger cabinet. We remain, as ever, patient.';
}

// ---- the record ----

const WORTH: Record<Medal, number> = { bronze: 1, silver: 2, gold: 3, platinum: 4 };
/** What a customer thinks of the company, in a few words, from the medals won with them: 1 for a bronze one, up to 4 for platinum. */
export const STANDINGS = [{ from: 0, say: 'Has not heard of you' }, { from: 1, say: 'Has your card' }, { from: 3, say: 'Asks you for an offer' }, { from: 7, say: 'Counts on you' }, { from: 14, say: 'Calls you first' }];
export interface Standing { key: CustomerKey; name: string; say: string; level: number; n: number; medals: Partial<Record<Medal, number>>; back: number }
export function standingOf(c: Career, key: CustomerKey): Standing {
  const won = c.done.filter((r) => r.customer === key), back = (c.back ?? []).filter((r) => r.customer === key).length, points = won.reduce((s, r) => s + WORTH[r.medal], 0), level = STANDINGS.filter((s) => points >= s.from).length - 1, medals: Standing['medals'] = {}; for (const r of won) medals[r.medal] = (medals[r.medal] ?? 0) + 1;
  return { key, name: CUSTOMERS[key].name, level, n: won.length, medals, back, say: !won.length && back ? 'Remembers the batch it sent back' : `${STANDINGS[level].say}${back ? ', in spite of a batch it sent back' : ''}` };
}
/** All customers, the best standing first. */
export const standings = (c: Career) => (Object.keys(CUSTOMERS) as CustomerKey[]).map((k) => standingOf(c, k)).sort((a, b) => b.level - a.level || b.n - a.n || b.back - a.back);

/** Five sizes, by the contracts that were accepted and the customers that they were for. A size changes the words and the letterhead. Everything may be built from the first day. The size is worked out from the contracts each time and never stored, so its name can change; “Workshop” is the page with the player's machines. */
export const SIZES = [
  { name: 'Small firm', from: 0, who: 0, trade: 'Rocket motors made to order', place: 'One bench, one stand, one kettle' }, { name: 'Works', from: 3, who: 2, trade: 'Rocket motor works', place: 'Case shop and test stand' }, { name: 'Supplier', from: 8, who: 4, trade: 'Solid rocket motors', place: 'Case shop, casting house and test stand' },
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
/** The best five results of all time, or of the week that begins on a Monday. An order counts once. A result of this week that was not the best one for its order is in `week` of the career. A week keeps its results through a bankruptcy (`was` of the career). */
export function bestOf(c: Career, monday?: string): Best[] {
  const of = (r: Done, q: { total: number; medal: Medal; when: string }): Best => ({ code: r.code, title: r.title, customer: r.customer, level: r.level, total: q.total, medal: q.medal, when: q.when }), inside = (when: string) => !monday || weekOf(when.slice(0, 10)) === monday;
  const now = c.done.flatMap((r) => (inside(r.when) ? [of(r, r)] : r.week && inside(r.week.when) ? [of(r, r.week)] : [])), was = monday ? (c.was ?? []).filter((b) => inside(b.when)) : [];
  return [...now.filter((b) => !was.some((q) => q.code === b.code && q.total >= b.total)), ...was.filter((b) => !now.some((q) => q.code === b.code && q.total > b.total))].sort((a, b) => b.total - a.total || (a.when < b.when ? -1 : a.when > b.when ? 1 : 0)).slice(0, FIVE);
}

/** One result as a table for everyone would take it: who, which order in which version of the orders, and the motor as in a link (link.ts). No total: whoever keeps the table has to work it out from the motor. Nothing here sends it anywhere. */
export interface Entered { company: string; mark: Mark; code: string; v: number; design: string }
export const entryOf = (c: Company | null, r: Pick<Done, 'code' | 'v'>, d: MotorDesign): Entered => ({ company: cleanName(titleOf(c)) || UNNAMED, mark: readMark(c?.mark), code: r.code, v: versionOf(r), design: linkOf(d) });
