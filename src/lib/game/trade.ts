// Points against money on Make. The head of a group named the row with the most points and nothing else: “Most points here: Machined from bar”, and the batch then lost half a million. The row says what one motor costs more, and not
// what that does to the batch. So the same line now says both: what the row brings in points and what it does to the money of the batch, and which row brings the most money where that is another one. It names no winner: that is
// the choice of the player. Points, prices and contracts are as they were. No page in here.
//
//   tradeOf(now, rows)   the row with the most points and the row with the most money, each with its words
//   batchSays(now, to)   what one option of a list on Design does to the money of the batch
import { LEAST, about, type Ahead } from './ahead.ts';

/** A row of a group: its points against the motor as it stands, and what its batch would bring (ahead.ts). `back`: its batch may or will be sent back (lostOf of path.ts). */
export interface Offered { name: string; by: number; a: Pick<Ahead, 'batch' | 'qty'>; back: boolean }
/** GAME: a difference in the money of the batch below this, £, is not worth a word: a single lost motor costs more. */
export const FELT = 20000;
export interface Trade<T extends Offered> { /** The row with the most points, of those that bring more than now, and whose batch the customer would take. */ best: T | null; /** Behind its name. '' where the money hardly moves. */ say: string; /** It would turn the batch into a loss, or a loss into a larger one. */ warn: boolean; /** The row with the most money, where that is another one. */ rich: T | null; richSays: string }
const signed = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)} points`, loses = (a: Offered['a']) => a.batch < -LEAST * a.qty, sinks = (now: Offered['a'], to: Offered['a']) => loses(to) && to.batch <= now.batch - FELT;
/** The money of a row against now: “the batch then loses about £520,000”, “about £40,000 less for the batch”. '' where it hardly moves. */
export function moneySays(now: Offered['a'], to: Offered['a']): string {
  const by = to.batch - now.batch, many = to.qty > 1 ? 'the batch' : 'the motor'; if (Math.abs(by) < FELT) return ''; return loses(to) ? `${many} then ${loses(now) && by > 0 ? 'still ' : ''}loses about ${about(to.batch)}` : `about ${about(by)} ${by > 0 ? 'more' : 'less'} for ${many}`;
}
/** The same as a sentence of its own, for an option of a list on Design: “The batch then loses about £520,000.” `warn`: it turns a batch that brings money into a loss, or makes a loss larger. */
export function batchSays(now: Offered['a'], to: Offered['a']): { say: string; warn: boolean } { const s = moneySays(now, to); return { say: s && `${s[0].toUpperCase()}${s.slice(1)}.`, warn: sinks(now, to) }; }
export function tradeOf<T extends Offered>(now: Offered['a'], rows: readonly T[]): Trade<T> {
  const taken = rows.filter((r) => !r.back), best = taken.filter((r) => r.by > 0.05).sort((a, b) => b.by - a.by)[0] ?? null, money = best ? moneySays(now, best.a) : '', top = taken.filter((r) => r !== best && r.a.batch - now.batch >= FELT && (!best || r.a.batch - best.a.batch >= FELT)).sort((a, b) => b.a.batch - a.a.batch)[0] ?? null;
  return { best, say: best ? [signed(best.by), money].filter(Boolean).join(', ') : '', warn: !!best && sinks(now, best.a), rich: top, richSays: top ? [Math.abs(top.by) < 0.05 ? 'same points' : signed(top.by), moneySays(now, top.a)].join(', ') : '' };
}
