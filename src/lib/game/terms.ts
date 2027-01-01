// What a customer who knows the company agreed to pay on top for the design of a contract, from the day it was taken; and which offer on the board fits the record of the company.
// Money and the order of a list, and nothing else: no contract, no line, no rival and no point changes, and every offer stays open to everybody. Pure: the page keeps the text under TERMS_KEY.
//
//   termOf(terms, career, order)   £ on top for this contract: as agreed; without that, as the books have it; without either, by what the customer thinks of the company now
//   agree(terms, career, order)    the same store with this contract agreed, on the day it comes to the bench. What is agreed stays, whatever the customer thinks later
//   fitOf(career)                  the level that fits the record, and why: the board puts the offer of that level first

import { sameOrder, type Career } from './career.ts';
import { extraOf, standingOf } from './company.ts';
import type { Order } from './contract.ts';
import { GENERATOR, type CustomerKey, type Level } from './orders.ts';

export const TERMS_KEY = 'refdb-motor-terms';
/** GAME: so many agreements are kept, the last ones. One that is gone is read from the books. */
export const MOST_TERMS = 400;
/** £ on top for the design, by the code of the contract. They hold for one version of the contracts: another one draws other contracts under the same codes. */
export type Terms = Record<string, number>;
const DRAWN = /^[1-4]-[0-9a-z]{1,5}$/;
/** The agreements out of what was stored. It takes anything and never throws. */
export function readTerms(text: string | null | undefined): Terms {
  let v: unknown; try { v = JSON.parse(text ?? ''); } catch { return {}; } const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>; if (o.v !== GENERATOR || !o.t || typeof o.t !== 'object') return {};
  return Object.fromEntries(Object.entries(o.t as Record<string, unknown>).filter((e): e is [string, number] => DRAWN.test(e[0]) && typeof e[1] === 'number' && e[1] >= 0 && e[1] <= 1e7 && Number.isInteger(e[1])).slice(-MOST_TERMS));
}
export const termsText = (t: Terms) => JSON.stringify({ v: GENERATOR, t: Object.fromEntries(Object.entries(t).slice(-MOST_TERMS)) });

/** What the customer pays on top for the design of this contract, £. A contract that stands in the books without an agreement was taken before there were any, and keeps the pay that it had. */
export function termOf(t: Terms, c: Career, o: Pick<Order, 'code' | 'extra' | 'customer' | 'was'>): number {
  if (!DRAWN.test(o.code)) return 0; if (o.was) return o.was.more; if (Object.hasOwn(t, o.code)) return t[o.code]; const at = { code: o.code, v: GENERATOR }, books = c.done.find((r) => sameOrder(r, at))?.money ?? c.back?.find((r) => sameOrder(r, at))?.money;
  return books ? (books.extra ?? 0) : extraOf(o, standingOf(c, o.customer as CustomerKey).level);
}
/** The agreements with this contract among them. The same object if it is there already, or if it is no drawn contract. */
export const agree = (t: Terms, c: Career, o: Pick<Order, 'code' | 'extra' | 'customer' | 'was'>): Terms => (!DRAWN.test(o.code) || o.was || Object.hasOwn(t, o.code) ? t : { ...t, [o.code]: termOf(t, c, o) });

// ---- the offer that fits ----

/** GAME: so many medals of the kind open the next step of the advice. */
export const ENOUGH = 2;
/** The level whose offer is put first, and why, in words: "For you: level 2, for a company with two silver medals". Null before the first delivery, when the first contract is the one to take. A better medal counts as the lesser one too. */
export function fitOf(c: Career): { level: Level; say: string } | null {
  if (!c.done.length) return null; const silver = c.done.filter((r) => r.medal !== 'bronze'), gold = silver.filter((r) => r.medal !== 'silver');
  const [level, why]: [Level, string] = gold.filter((r) => r.level >= 3).length >= ENOUGH ? [4, 'two gold medals at level 3'] : silver.filter((r) => r.level >= 2).length >= ENOUGH ? [3, 'two silver medals at level 2'] : silver.length >= ENOUGH ? [2, 'two silver medals'] : [1, ''];
  return { level, say: `For you: level ${level}, ${why ? `for a company with ${why}` : 'for a young company'}` };
}
