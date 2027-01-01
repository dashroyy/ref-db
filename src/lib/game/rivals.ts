// The rival of a contract has a name: one of the invented house firms of the weekly fly-off (FIRMS of flyoff.ts), always the same one for a code, so everybody who opens that contract meets the same firm.
// It is a name and a logo, and nothing else: the rival's motor and its four numbers are those of the order, to the last bit. Pure.
//
//   rivalOf(code)      the firm that wants the same job
//   record, againstOf  won and lost against each firm, from the career: the yardstick is the one of the report's headline, ahead of the rival or behind it (versus.ts)
import type { Career } from './career.ts';
import { FIRMS, type Firm } from './flyoff.ts';
import { RIVAL } from './versus.ts';

const hash = (s: string) => { let v = 2166136261; for (const c of s) v = Math.imul(v ^ c.codePointAt(0)!, 16777619) >>> 0; return v; };
/** The firm that is the rival of the contract with this code. */
export const rivalOf = (code: string): Firm => FIRMS[hash(`rival ${code}`) % FIRMS.length];
/** Its name for a sentence, or nothing where the rival stays "the rival": in the weekly fly-off and in the studies of a failure (codes that begin with f-), where these firms fly themselves or nobody bids. */
export const rivalName = (code: string | undefined): string | undefined => (code && !/^f-/.test(code) ? rivalOf(code).name : undefined);
/** How a contract ended against its rival: won with more points than the rival's 50, lost with fewer or with a batch that was sent back, level at 50. */
export const endOf = (total: number, taken = true): 'won' | 'lost' | 'level' => (!taken ? 'lost' : Math.round(total) > RIVAL ? 'won' : Math.round(total) < RIVAL ? 'lost' : 'level');
export interface Against { firm: Firm; won: number; lost: number; level: number }
/** The record against each firm that was met, the one with the most contracts first. Each contract counts once, with its best result; one that only ever came back counts as lost. */
export function againstOf(c: Career): Against[] {
  const by = new Map<string, Against>(), at = (code: string) => { const firm = rivalOf(code); let a = by.get(firm.key); if (!a) by.set(firm.key, (a = { firm, won: 0, lost: 0, level: 0 })); return a; };
  for (const r of c.done) if (rivalName(r.code)) at(r.code)[endOf(r.total)]++; for (const code of new Set((c.back ?? []).map((r) => r.code))) if (rivalName(code) && !c.done.some((q) => q.code === code)) at(code).lost++; // a contract that only ever came back, once, however often
  return [...by.values()].sort((a, b) => b.won + b.lost + b.level - (a.won + a.lost + a.level) || b.won - a.won || (a.firm.name < b.firm.name ? -1 : 1));
}
/** "3 won, 1 lost", "1 won", "2 lost, 1 level". */
export const sayRecord = (a: Pick<Against, 'won' | 'lost' | 'level'>) => [a.won ? `${a.won} won` : '', a.lost ? `${a.lost} lost` : '', a.level ? `${a.level} level` : ''].filter(Boolean).join(', ');
