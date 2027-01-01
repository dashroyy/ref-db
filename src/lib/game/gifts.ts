// What a rank and a size of the company give: at every step a pair of colours for the logo maker, which then stands on every motor, on the letterhead and on the weekly table. Until January 2027 rank and size
// changed words only. Nothing that plays is locked by them: every motor may be built from the first day. Pure: the steps are worked out from the career each time, so whoever has a rank already has its gift at once.
//
//   STEP_PAIRS            the pairs of colours: the first and the second colour of a logo, #rrggbb (as PAIRS of flyoff.ts, which the winners of a fly-off open)
//   giftsOf(career)       all that the ranks and the sizes reached so far have opened
//   looksOf(career, company)  the keys of these, and of what was won before a bankruptcy: nothing that was won is lost
//   rankGift, sizeGift    the gift of one step, or null for the first rank and the first size
//   sayGift, earnedBy     the sentence for the report of the delivery that reached the step, and the one beside a lock in the logo maker
import { RANKS, rankOf, type Career } from './career.ts';
import { SIZES, growthOf, type Company } from './company.ts';

/** `kind`: what it is for the logo maker, as Opens of awards.ts. `key`: of STEP_PAIRS. */
export interface Gift { kind: 'colours'; key: string; name: string }
/** GAME: the colours of the steps. Sober pairs of a works and its paper, none of them one of the fly-off's. */
export const STEP_PAIRS: Record<string, { name: string; one: string; two: string }> = {
  'office-blue': { name: 'Drawing-office blue', one: '#1f4e79', two: '#f3f1ea' }, 'graphite-amber': { name: 'Graphite and amber', one: '#2b2f33', two: '#e0a030' }, 'stand-orange': { name: 'Test-stand orange', one: '#c8501e', two: '#1b1e20' }, 'chief-silver': { name: 'Chief’s silver', one: '#d9dde0', two: '#12324f' },
  'works-green': { name: 'Works green', one: '#2f5d50', two: '#e8e2d0' }, 'signal-red': { name: 'Signal red', one: '#b3261e', two: '#f5f3ee' }, 'night-gold': { name: 'Night blue and gold', one: '#14213d', two: '#d4a936' }, 'group-burgundy': { name: 'Group burgundy', one: '#5a1e2c', two: '#d8c9a3' },
};
/** The key of the pair for each rank (RANKS of career.ts) and each size (SIZES of company.ts); the first of each has none. */
const BY_RANK = ['', 'office-blue', 'graphite-amber', 'stand-orange', 'chief-silver'], BY_SIZE = ['', 'works-green', 'signal-red', 'night-gold', 'group-burgundy'];
const gift = (key: string): Gift | null => (key && STEP_PAIRS[key] ? { kind: 'colours', key, name: STEP_PAIRS[key].name } : null);
export const rankGift = (index: number): Gift | null => gift(BY_RANK[index] ?? ''), sizeGift = (index: number): Gift | null => gift(BY_SIZE[index] ?? '');
/** All that this career has opened: the gifts of every rank and every size up to the ones it has. */
export function giftsOf(c: Career): Gift[] { const r = rankOf(c).index, s = growthOf(c).index; return [...BY_RANK.slice(0, r + 1), ...BY_SIZE.slice(0, s + 1)].flatMap((k) => gift(k) ?? []); }
/** The keys of all that is open for this company: the gifts of its career, and those that it had won before a bankruptcy. */
export const looksOf = (c: Career, co: Pick<Company, 'looks'> | null): string[] => [...new Set([...giftsOf(c).map((g) => g.key), ...(co?.looks ?? [])])];
/** One sentence for the report of the delivery that reached a step. */
export const sayGift = (g: Gift) => `It opens the colours “${g.name}” in the logo maker.`;
/** How a pair is earned, for the words beside its lock. */
export function earnedBy(key: string): string { const r = BY_RANK.indexOf(key), s = BY_SIZE.indexOf(key); return r > 0 ? `Reach the rank of ${RANKS[r].name.toLowerCase()}: ${RANKS[r].from} contracts at silver or better.` : s > 0 ? `Grow the company into a ${SIZES[s].name.toLowerCase()}: ${SIZES[s].from} contracts for ${SIZES[s].who} customers.` : ''; }
