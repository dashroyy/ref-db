// The call of an order, for somebody who meets it for the first time: what it is, which way the temperature moves the three numbers, and by about how much for ten degrees (callrule.ts). It also names the
// figures and the page with the whole rule, and leaves the sum to the player: that is what the call is for.
import { CALL_SPAN } from '../lib/game/contract.ts';
import { propOf, type MotorDesign } from '../lib/game/motor.ts';
import { CALL_SHARE } from '../lib/game/score.ts';
import { h } from './dom.ts';
import { textLink } from './usualcard.ts';
import type { BurnBack } from '../lib/grain.ts';
import { callRule, callSays, ruleSays, type CallRule } from '../lib/game/callrule.ts';
import { figureBox } from './figures.ts';

/** What a call is, in three sentences. It stands over the boxes, and on a phone, where they lie over the page, above the help. */
export const callIs = () => h('p', { className: 'call-is' }, `Say what the gauges will read: the highest pressure, how long the motor pushes, and its total push. A number that is right has full points, one that is ${Math.round(100 * CALL_SPAN)}% off has none. Together they are ${Math.round(100 * CALL_SHARE)}% of the score.`);
/** The boxes of the call bring its picture with them, for the temperature of this firing. `first`: nothing was delivered yet, so it comes as soon as a box is entered. */
export const callFilm = (first: boolean, tempC: number) => ({ 'data-word': 'Your call', 'data-say': callSays(tempC), 'data-fig': 'call', 'data-now': JSON.stringify({ tempC }), ...(first ? { 'data-live': '1' } : {}) });
/** Those words with the rule of thumb of the motor that stands there now. */
const rules = new WeakMap<MotorDesign, Map<number, CallRule>>(), ruleOf = (d: MotorDesign, bb: BurnBack, tempC: number) => { let m = rules.get(d); if (!m) rules.set(d, (m = new Map())); let r = m.get(tempC); if (!r) m.set(tempC, (r = callRule(d, tempC, bb))); return r; };
export const tellRule = (box: HTMLElement, d: MotorDesign, bb: BurnBack, tempC: number) => { const say = callSays(tempC, ruleOf(d, bb, tempC)); for (const e of box.querySelectorAll<HTMLElement>('[data-fig=call]')) if (e.dataset.say !== say) { e.dataset.say = say; if (e.matches('.q')) e.setAttribute('aria-label', `Your call: ${say}`); } };
/** The rule beside the boxes, on a phone: there the help with the same words lies far below them. */
export const ruleHere = (d: MotorDesign, bb: BurnBack, tempC: number) => ruleSays(ruleOf(d, bb, tempC)).join(' ');
let open: boolean | null = null; // stays as the player left it, for this visit. Until then it is open for somebody whose calls have not yet shown that they have the rule (ruleOpen in callrule.ts)
/** `first`: no call has brought 80 points yet, so the rule of thumb stands open. `checked`: the design has been checked, so that its peaks on the coldest and the hottest day may be seen. */
export function callHelp(d: MotorDesign, bb: BurnBack, tempC: number, first: boolean, site: string, checked: boolean, results: () => void): Node[] {
  const P = propOf(d), [rule, often] = ruleSays(ruleOf(d, bb, tempC)), page = (hash: string, text: string) => h('a', { href: `${site}motor/propellant/${hash}`, target: '_blank', rel: 'noopener' }, text);
  return [callIs(), ...figureBox('call', { tempC }),
    h('details', { className: 'about call-help', open: open ?? first, ontoggle: (e: Event) => { open = (e.currentTarget as HTMLDetailsElement).open; } }, h('summary', {}, 'What to work it out with'),
      h('p', { className: 'rule' }, h('b', {}, 'Rule of thumb for this motor. '), rule), h('p', {}, `${often} Start from the gauge numbers for 20 °C, which stand by the boxes.`), h('dl', {},
      h('dt', {}, 'Burn rate, for each degree'), h('dd', {}, `+${(100 * P.sigmaP).toFixed(2)}%`), h('dt', {}, 'Pressure exponent n'), h('dd', {}, P.n.toFixed(2))),
      h('p', {}, `Both belong to ${P.name[0].toLowerCase()}${P.name.slice(1)}. For a call that is nearer than the rule: how the pressure and the time follow from the two is on its topic page, under `, page('#temperature-why-the-hot-day-sets-meop', 'Temperature'), '.'),
      h('p', {}, 'To see if your highest pressure can be right: ', ...(checked ? [textLink('Peak, cold to hot', results), ' in the full results has the peak of the coldest and of the hottest day.'] : ['once the design is checked, the full results have the peak of the coldest and of the hottest day.'])))];
}
