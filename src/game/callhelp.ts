// The call of an order, for somebody who meets it for the first time: what it is, and where the figures are that it takes. It names the figures and
// the page with the rule, and leaves the sum to the player: that is what the call is for.
import { CALL_SPAN } from '../lib/game/contract.ts';
import { propOf, type MotorDesign } from '../lib/game/motor.ts';
import { CALL_SHARE } from '../lib/game/score.ts';
import { h } from './dom.ts';
import { textLink } from './usualcard.ts';
import { wordFor } from '../lib/game/words.ts';
import { figureBox } from './figures.ts';

/** What a call is, in three sentences. It stands over the boxes, and on a phone, where they lie over the page, above the help. */
export const callIs = () => h('p', { className: 'call-is' }, `A call is your forecast of what the gauges will read. A number that is right has full points, one that is ${Math.round(100 * CALL_SPAN)}% off has none. Together they are ${Math.round(100 * CALL_SHARE)}% of the score.`);
/** The boxes of the call bring its picture with them. `first`: nothing was delivered yet, so it comes as soon as a box is entered. */
export const callFilm = (first: boolean) => ({ 'data-word': 'Your call', 'data-say': wordFor('Your call')!, 'data-fig': 'call', ...(first ? { 'data-live': '1' } : {}) });
let open = false; // stays as the player left it, for this visit
/** `checked`: the design has been checked, so that its peaks on the coldest and the hottest day may be seen. */
export function callHelp(d: MotorDesign, site: string, checked: boolean, results: () => void): Node[] {
  const P = propOf(d), page = (hash: string, text: string) => h('a', { href: `${site}motor/propellant/${hash}`, target: '_blank', rel: 'noopener' }, text);
  return [callIs(), ...figureBox('call'),
    h('details', { className: 'about call-help', open, ontoggle: (e: Event) => { open = (e.currentTarget as HTMLDetailsElement).open; } }, h('summary', {}, 'What to work it out with'), h('dl', {},
      h('dt', {}, 'Burn rate, for each degree'), h('dd', {}, `+${(100 * P.sigmaP).toFixed(2)}%`), h('dt', {}, 'Pressure exponent n'), h('dd', {}, P.n.toFixed(2))),
      h('p', {}, `Both belong to ${P.name[0].toLowerCase()}${P.name.slice(1)}. How the pressure and the time follow from the two is on its topic page, under `, page('#temperature-why-the-hot-day-sets-meop', 'Temperature'), '.'),
      h('p', {}, 'To see if your peak can be right: ', ...(checked ? [textLink('Peak, cold to hot', results), ' in the full results has the peak of the coldest and of the hottest day.'] : ['once the design is checked, the full results have the peak of the coldest and of the hottest day.'])))];
}
