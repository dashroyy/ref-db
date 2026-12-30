// The bar of one scale against the rival (src/lib/game/versus.ts): 0 to 100, the rival at 50, the medals at their points, and the player's mark. On the bench the offer on paper is solid and what the call can
// add is lighter; in the report of a batch the points are final and there is one solid bar.
import { MARKS, SCALE_KEY, scaleOf, versusOf } from '../lib/game/versus.ts';
import { medal } from './board.ts';
import { h } from './dom.ts';

const track = (solid: number, light: number, label: string) => {
  const a = h('i', { className: 'solid' }), b = h('i', { className: 'light' }); a.style.width = `${solid}%`; b.style.left = `${solid}%`; b.style.width = `${Math.max(0, light - solid)}%`;
  const marks = MARKS.map((m) => { const e = h('span', { className: `mk ${m.key}${solid >= m.at ? ' won' : ''}` }, ...(m.key === 'rival' ? [h('b', {}, `${m.name} ${m.at}`)] : [medal(m.key as Parameters<typeof medal>[0], 16), h('b', {}, String(m.at))])); e.style.left = `${m.at}%`; return e; });
  return h('div', { className: 'scale', role: 'img', 'aria-label': label }, h('div', { className: 'scale-t' }, a, b), h('div', { className: 'scale-m', 'aria-hidden': 'true' }, ...marks));
};
/** For the bench: under the sentence with the points on paper. */
export function benchScale(paper: number): HTMLElement { const s = scaleOf(paper); return h('div', { className: `versus rest ${s.side}`, 'data-k': 'versus' }, track(s.paper, s.top, s.label), h('p', { className: 'versus-s' }, h('b', {}, s.say), ' ', h('small', {}, SCALE_KEY))); }
/** For the report of a batch that was taken: the headline over the medal, and the bar. */
export function reportScale(total: number, who: string): HTMLElement { const v = versusOf(total, who); return h('div', { className: `versus ${v.side}`, 'data-k': 'versus' }, h('p', { className: 'versus-h' }, h('b', {}, v.head), ...(v.say ? [h('span', {}, v.say)] : [])), track(Math.round(total), Math.round(total), `${v.head}. ${MARKS.slice(1).map((m) => `${m.name} from ${m.at}`).join(', ')}.`)); }
