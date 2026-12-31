// The bar of one scale against the rival (src/lib/game/versus.ts): 0 to 100, the rival at 50, the medals at their points, and the player's mark. On the bench the offer on paper is solid and what the call can
// add is lighter; in the report of a batch the points are final and there is one solid bar.
import { BRONZE_SAYS, MARKS, RIVAL, SCALE_KEY, scaleOf, versusOf } from '../lib/game/versus.ts';
import { medal } from './board.ts';
import { h } from './dom.ts';

/** `most`: the points of the highest mark that counts as reached. In a report that is the medal that was given: at level 4 a medal can be held back although the points are there (strictSays in score.ts), and its mark must not say otherwise. */
const track = (solid: number, light: number, label: string, most = 100) => {
  const a = h('i', { className: 'solid' }), b = h('i', { className: 'light' }); a.style.width = `${solid}%`; b.style.left = `${solid}%`; b.style.width = `${Math.max(0, light - solid)}%`;
  const marks = MARKS.map((m) => { const e = h('span', { className: `mk ${m.key}${solid >= m.at && m.at <= most ? ' won' : ''}` }, ...(m.key === 'rival' ? [h('b', {}, `${m.name} ${m.at}`)] : [medal(m.key as Parameters<typeof medal>[0], 16), h('b', {}, String(m.at))])); e.style.left = `${m.at}%`; return e; });
  const bronze = h('span', { className: 'mk bronze' }, medal('bronze', 16), h('b', {}, BRONZE_SAYS.toLowerCase().replace('bronze ', ''))); // the lowest medal, named where it is: below the first mark
  return h('div', { className: 'vs-scale', role: 'img', 'aria-label': `${label} ${BRONZE_SAYS}.` }, h('div', { className: 'vs-t' }, a, b), h('div', { className: 'vs-m', 'aria-hidden': 'true' }, bronze, ...marks));
};
/** For the bench: under the sentence with the points on paper. */
export function benchScale(paper: number, rival?: string): HTMLElement { const s = scaleOf(paper, rival); return h('div', { className: `vs-rival rest ${s.side}`, 'data-k': 'versus' }, track(s.paper, s.top, s.label), h('p', { className: 'vs-says' }, h('b', {}, s.say), ' ', h('small', {}, SCALE_KEY))); }
/** For the report of a batch that was taken: the headline over the medal, and the bar. */
export function reportScale(total: number, who: string, given?: string | null, rival?: string): HTMLElement { const v = versusOf(total, who, rival), most = given ? Math.max(RIVAL, MARKS.find((m) => m.key === given)?.at ?? RIVAL) : 100; return h('div', { className: `vs-rival ${v.side}`, 'data-k': 'versus' }, h('p', { className: 'vs-head' }, h('b', {}, v.head), ...(v.say ? [h('span', {}, v.say)] : [])), track(Math.round(total), Math.round(total), `${v.head}. ${MARKS.slice(1).map((m) => `${m.name} from ${m.at}`).join(', ')}.`, most)); }
