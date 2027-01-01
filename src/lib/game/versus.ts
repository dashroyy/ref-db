// One scale against the rival, for the bench and for the report of a batch. As good as the rival brings 50 points (score.ts), so on a bar of 0 to 100 the rival stands at 50, everywhere. The points on paper
// are without the call, which brings the last tenth: on the bench the bar shows them solid and what the call can add lighter, and the words say whether the call still decides who is ahead. No page in here.
//
//   versusOf(total, who)   the headline of a batch that was taken: ahead of the rival, level, or behind and taken all the same
//   scaleOf(paper)         the bar of the bench: the offer on paper, where the call can bring it, and one sentence
//   MARKS                  the rival and the three medals above bronze, where they stand on the bar
import { CALL_SHARE, MEDALS } from './score.ts';

/** GAME: the rival's place on the scale. Every line that is as good as the rival's brings 50, and so does a call that is half right. */
export const RIVAL = 50;
export const MARKS: { at: number; name: string; key: string }[] = [{ at: RIVAL, name: 'Rival', key: 'rival' }, ...MEDALS.filter((m) => m.from > 0).map((m) => ({ at: m.from, name: m.name, key: m.key as string })).reverse()];
export interface Versus { side: 'ahead' | 'level' | 'behind'; head: string; say: string }
/** `total`: the points of the batch, whole. A batch is taken when few enough motors are lost, whatever the rival offered: behind the rival it is still a bronze, and the headline says so. */
export function versusOf(total: number, who: string, rival = 'the rival'): Versus { // rival: its name, where the contract has one (rivals.ts)
  const t = Math.round(total); if (t > RIVAL) return { side: 'ahead', head: `Ahead of ${rival}: ${t} to ${RIVAL}`, say: '' }; if (t === RIVAL) return { side: 'level', head: `Level with ${rival}: ${t} to ${RIVAL}`, say: '' };
  return { side: 'behind', head: `Behind ${rival}: ${t} to ${RIVAL}`, say: `${who} took the batch and pays the same. Only the medal is lower: a bronze.` };
}
export interface Scale { paper: number; top: number; side: 'ahead' | 'open' | 'behind'; say: string; label: string }
/** `paper`: the points of the offer without the call. `top`: with a call that is exactly right. */
export function scaleOf(paper: number, rival = 'the rival'): Scale {
  const call = 100 * CALL_SHARE, top = Math.min(100, paper + call), side = paper >= RIVAL ? 'ahead' : top < RIVAL ? 'behind' : 'open', n = (v: number) => v.toFixed(1);
  const say = side === 'ahead' ? `Ahead of ${rival} on paper, before your call.` : side === 'behind' ? `Behind ${rival}: ${n(RIVAL - top)} short even with an exact call.` : 'Your call decides who is ahead.';
  return { paper, top, side, say, label: `Your offer: ${n(paper)} points on paper, up to ${n(top)} with your call. The rival stands at ${RIVAL}. ${MEDALS.filter((m) => m.from > 0).reverse().map((m) => `${m.name} from ${m.from}`).join(', ')}.` };
}
/** The words under the bar of the bench, once: what the lighter part means, and that the rival's 50 has its call in it. One rival, one number: no 45 beside it. */
export const SCALE_KEY = `Lighter: what your call can add. The rival stands at ${RIVAL}, its call included.`;
/** The lowest medal has no mark of its own on the bar: it is what a batch gets that the customer takes, below the first mark. The bar names it there. */
export const BRONZE_SAYS = `Bronze below ${MEDALS.filter((m) => m.from > 0).reverse()[0].from}`;
