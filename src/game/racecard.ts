// Race day on the card of the weekly fly-off: the forecast of the week as three bars, the four plans as cards of which one is chosen, and how it works in three small pictures. The rules are in src/lib/game/raceday.ts.
//   raceBox(week, plan, pick, entered)   the part of the card. `pick`: another plan was chosen
import { PLANS, PLAN_KEYS, RACE_SAYS, forecastOf, type PlanKey, type Weather } from '../lib/game/raceday.ts';
import { h, svg } from './dom.ts';
import { windsock } from './windsock.ts';

/** The weather in a word. */
export const SKY: Record<Weather, string> = { calm: 'Calm', breezy: 'Breezy', gusty: 'Gusty' };
/** A small line drawing, 48 × 36. `f`: what is filled, in the colour of the accent. */
const pic = (d: string, f = '') => svg('svg', { viewBox: '0 0 48 36', class: 'fo-mini', 'aria-hidden': 'true' }, svg('path', { d }), ...(f ? [svg('path', { d: f, class: 'f' })] : []));
const ROCKET = (x: number, y: number) => `M${x} ${y}q-3 4-3 8v10h6v-10q0-4-3-8zM${x - 3} ${y + 14}l-3 5h3M${x + 3} ${y + 14}l3 5h-3`;
/** A sign for each plan: half a step either way; two steps; up before the sun; behind another. */
const SIGNS: Record<PlanKey, () => SVGElement> = {
  safe: () => pic(`${ROCKET(24, 8)}M11 14v9M37 14v9`, 'M11 11l2.600 4h-5.200zM11 26l2.600-4h-5.200zM37 11l2.600 4h-5.200zM37 26l2.600-4h-5.200z'), bold: () => pic(`${ROCKET(24, 8)}M10 9v19M38 9v19`, 'M10 3l5 8H5zM10 34l5-8H5zM38 3l5 8H33zM38 34l5-8H33z'),
  early: () => pic(`${ROCKET(16, 4)}M4 31h40M34 31a7 7 0 0 1 0 0M27 31a7 7 0 0 1 14 0M34 20v-4M25.500 23.500l-2.500-2.500M42.500 23.500l2.500-2.500`), follow: () => pic(`${ROCKET(15, 13)}`, 'M33 2q-3 4-3 8v10h6v-10q0-4-3-8zM30 16l-3 5h3M36 16l3 5h-3'),
};
/** How race day works, in three pictures with a line each. */
const HOW: [() => SVGElement, string][] = [
  [() => pic('M6 32h36', 'M9 32V18h8v14zM20 32V8h8v24zM31 32V14h8v18z'), 'Your motor decides the most. Its height on paper is where you start from.'],
  [() => pic(`${ROCKET(18, 8)}M28 12h11q4 0 4-3.500t-3.500-3.500M28 18h14M28 24h9q3 0 3 3t-3 3`), 'On the way up things happen: a gust, warm air, a sticky rail. Rockets pass each other.'],
  [() => pic('M9 30v-5M22 30V19M36 30V12', 'M9 20l3.500 6h-7zM22 12l5 8H17zM36 2l7 11H29z'), 'Your plan says how much of that counts for you.'],
];
export function raceBox(week: string, plan: PlanKey, pick: (p: PlanKey) => void, entered: boolean): HTMLElement {
  const { share } = forecastOf(week), sky = (Object.keys(SKY) as Weather[]).map((w) => { const v = Math.round(100 * share[w]); return h('li', {}, windsock(w), h('b', {}, SKY[w]), h('i', { 'aria-hidden': 'true' }, svg('svg', { viewBox: '0 0 100 8', preserveAspectRatio: 'none' }, svg('path', { d: `M0 0H${v}V8H0z` }))), h('span', { className: 'n' }, `${v}%`)); });
  const cards = PLAN_KEYS.map((k) => h('label', { className: k === plan ? 'on' : '' }, h('input', { type: 'radio', name: 'fo-plan', value: k, checked: k === plan, onchange: () => pick(k) }), SIGNS[k](), h('span', {}, h('b', {}, PLANS[k].name), h('small', {}, PLANS[k].says))));
  return h('section', { className: 'fo-race', 'aria-label': 'Race day' }, h('div', { className: 'fo-skies' }, h('h3', {}, 'Race day', h('small', {}, 'Sunday night, 24:00 UTC')), h('h4', {}, 'Forecast'), h('ul', { className: 'fo-fore' }, ...sky), h('p', { className: 'hint' }, 'The weather of the day is drawn when the race starts.')),
    h('fieldset', { className: 'fo-plans' }, h('legend', {}, 'Your plan for the day'), h('div', {}, ...cards), h('p', { className: 'hint' }, `Nobody sees your plan before the race. You can change it until Sunday night${entered ? '' : ', also after you have entered'}.`)),
    h('div', { className: 'fo-how' }, h('h4', {}, 'How race day works'), h('ol', {}, ...HOW.map(([p, t]) => h('li', {}, p(), h('span', {}, t)))), h('p', { className: 'hint' }, RACE_SAYS)));
}
