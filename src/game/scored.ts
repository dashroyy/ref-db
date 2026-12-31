// How an order is scored: a table with the player's own motor beside that of the rival, a sentence for each of the four things, and the rules in full behind it.
import { CALL_SAYS, scoreRows } from '../lib/game/begin.ts';
import { MEDALS, STRICT_HERE, isStrict, mayLose } from '../lib/game/score.ts';
import type { Bid, Order } from '../lib/game/contract.ts';
import { rulesList, strictList } from './board.ts';
import { h } from './dom.ts';
import { makeWindow } from './report.ts';
import { compare } from '../lib/game/score.ts';
import { scoreNow } from '../lib/game/figureof.ts';
import { figureBox, fillFigures } from './figures.ts';

/** `misses`: how many lines of the order the design misses, or null before the check. `call`: the points of the first firing, or null before it. */
export interface Scored { order: Order; bid: Bid; misses: number | null; call: number | null }

export function makeScored(now: () => Scored) {
  document.body.append(h('dialog', { id: 'scored', className: 'win' })); const win = makeWindow('scored', 'How you win the job');
  const paint = () => {
    const { order: o, bid, misses, call } = now(), { rows, bid: four, share, total } = scoreRows(o, bid, call), HEAD = ['Counts', 'Yours', 'Rival', 'Points'];
    const row = (name: string, say: string, cells: (string | [string, string])[], c = '') => h('tr', { className: c }, h('th', { scope: 'row' }, name, h('small', {}, say)), ...cells.map((v, i) => h('td', { className: `n ${typeof v === 'string' ? '' : v[1]}`, 'data-t': HEAD[i] }, typeof v === 'string' ? v : v[0])));
    win.body.replaceChildren(
      h('div', { className: 'scored-top' }, h('div', {}, ...figureBox('score', scoreNow(compare(o, bid), call))), h('p', {}, `A rival is another company that wants the same job. The customer compares your motor with theirs in four things. As good as the rival brings 50 points, and better brings more. The points count only when your motor does all that the contract asks${misses === null ? ', and it is not checked yet' : misses ? `, and it misses ${misses === 1 ? 'one line' : `${misses} lines`}` : '. It does'}.`)),
      h('table', { className: 'scored' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'What the customer compares'), ...HEAD.map((t) => h('th', { scope: 'col', className: 'n' }, t)))),
        h('tbody', {}, ...rows.map((r) => row(r.name, r.say, [`${r.counts}%`, r.better ? [r.yours, 'ok'] : r.yours, r.rivals, r.points.toFixed(0)]))),
        h('tfoot', {}, row('Your offer', 'The four together, each by how much it counts.', [`${share}%`, '', '50', String(four)]), row('Your call', CALL_SAYS, [`${100 - share}%`, call === null ? 'not yet' : 'made', '–', call === null ? '–' : call.toFixed(0)]), row('Score', call === null ? 'On paper, without your call.' : 'With your call.', ['', '', '', `${total} of 100`], 'total'))),
      h('div', { className: 'scored-two' }, h('figure', {}, ...figureBox('call', { only: 'score' }), h('figcaption', {}, h('b', {}, 'Your call. '), CALL_SAYS)), h('figure', {}, ...figureBox('batch'), h('figcaption', {}, h('b', {}, 'The batch. '), o.qty === 1 ? 'You make one motor, so it may not be lost. If it is, there is nothing to deliver, and no medal.' : `At most ${mayLose(o.qty)} of these ${o.qty.toLocaleString('en-GB')} motors may be lost. With one more the customer sends them back, and there is no medal.`))),
      h('p', {}, `${MEDALS.filter((m) => m.from).map((m) => `${m.name} from ${m.from}`).reverse().join(', ').replace('Gold', 'gold').replace('Platinum', 'platinum')} points. Bronze is any batch that the customer takes.`),
      ...(isStrict(o) ? [h('p', { className: 'strict', 'data-k': 'strict' }, h('b', {}, 'This is level 4. '), STRICT_HERE)] : []),
      h('details', { className: 'about' }, h('summary', {}, 'The rules in full'), rulesList(), strictList(), h('p', { className: 'hint' }, 'Rivals are invented. Costs, days and points are game values.')));
  };
  return { open() { paint(); win.open(); fillFigures(win.body); } };
}
