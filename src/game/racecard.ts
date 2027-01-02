// Race day on the card of the weekly fly-off: the forecast of the week as three bars, the player's rocket, large, with the keys that shape it, and how it works in three small pictures. The rules are in src/lib/game/raceday.ts.
//   raceBox(week, hooks)   the part of the card: `node`, and set(now), which brings it up to date and leaves the drawing, the focus and the open panel as they are
import { BODY_PARTS, BODY_SAYS, PLAIN_BODY, RACE_SAYS, forecastOf, traitsOf, type Body, type Weather } from '../lib/game/raceday.ts';
import type { Mark } from '../lib/game/mark.ts';
import { sayBody } from '../lib/game/raceshow.ts';
import { h, svg } from './dom.ts';
import { drawRocket, partSign } from './rocketbody.ts';
import { windsock } from './windsock.ts';

/** The weather in a word. */
export const SKY: Record<Weather, string> = { calm: 'Calm', breezy: 'Breezy', gusty: 'Gusty' };
/** A small line drawing, 48 × 36. `f`: what is filled, in the colour of the accent. */
const pic = (d: string, f = '') => svg('svg', { viewBox: '0 0 48 36', class: 'fo-mini', 'aria-hidden': 'true' }, svg('path', { d }), ...(f ? [svg('path', { d: f, class: 'f' })] : []));
const ROCKET = (x: number, y: number) => `M${x} ${y}q-3 4-3 8v10h6v-10q0-4-3-8zM${x - 3} ${y + 14}l-3 5h3M${x + 3} ${y + 14}l3 5h-3`;
/** How race day works, in three pictures with a line each. */
const HOW: [() => SVGElement, string][] = [
  [() => pic('M6 32h36', 'M9 32V18h8v14zM20 32V8h8v24zM31 32V14h8v18z'), 'Your motor decides the most. Its height on paper is where you start from.'],
  [() => pic(`${ROCKET(18, 8)}M28 12h11q4 0 4-3.500t-3.500-3.500M28 18h14M28 24h9q3 0 3 3t-3 3`), 'On the way up things happen: a gust, warm air, a jerk on the rail. Rockets pass each other.'],
  [() => pic('M9 30v-5M22 30V19M36 30V12', 'M9 20l3.500 6h-7zM22 12l5 8H17zM36 2l7 11H29z'), 'The shape of your rocket says how much of that counts for you.'],
];
/** The three meters beside the drawing: what each one is, and in a few words what it says. */
const METERS: [key: 'slip' | 'steady' | 'start', name: string, says: string][] = [['slip', 'Height', 'on a calm day'], ['steady', 'Steadiness', 'in knocks and side gusts'], ['start', 'Start', 'off the rail before the wind']];
/** What the section shows. `entered`: a motor is entered. `calm`: less movement is set. */
export interface RaceNow { body: Body; entered: boolean; name: string; mark: Mark; calm: boolean; /** The code of the paint that the drawing shows: the one that is worn, or a locked look that is only tried. */ paint?: string }
/** `pick`: another body was chosen. `paint`: fills the panel of the key "Paint" once, when it is opened first; without it there are no keys for it, and only the shape is there. */
export interface RaceHooks { pick(b: Body): void; paint?(box: HTMLElement, /** A place beside the drawing, seen while that panel is open. */ tools: HTMLElement): void }
let boxes = 0;
export function raceBox(week: string, hooks: RaceHooks): { node: HTMLElement; set(now: RaceNow): void } {
  const { share } = forecastOf(week), sky = (Object.keys(SKY) as Weather[]).map((w) => { const v = Math.round(100 * share[w]); return h('li', {}, windsock(w), h('b', {}, SKY[w]), h('i', { 'aria-hidden': 'true' }, svg('svg', { viewBox: '0 0 100 8', preserveAspectRatio: 'none' }, svg('path', { d: `M0 0H${v}V8H0z` }))), h('span', { className: 'n' }, `${v}%`)); });
  const id = `fo${++boxes}`, big = drawRocket(); let body = PLAIN_BODY, filled = false; const plain = traitsOf(PLAIN_BODY);
  const parts = BODY_PARTS.map((p) => { const says = h('p', { className: 'says', 'aria-live': 'polite' }), keys = p.steps.map((q) => { const input = h('input', { type: 'radio', name: `${id}-${p.key}`, value: String(q.v), onchange: () => hooks.pick({ ...body, [p.key]: q.v }) }); return { q, input, label: h('label', { title: q.says }, input, partSign(q.v), h('b', {}, q.name)) }; }); return { p, says, keys, node: h('fieldset', { className: 'fo-part', 'data-part': p.key }, h('legend', {}, p.name), h('div', {}, ...keys.map((k) => k.label)), says) }; });
  const meters = METERS.map(([key, name, tells]) => { const bar = h('u', {}), word = h('em', {}), node = h('li', {}, h('b', {}, name), word, h('i', { 'aria-hidden': 'true' }, bar, h('s', {})), h('small', {}, tells)); (node.querySelector('s') as HTMLElement).style.left = `${100 * plain[key]}%`; return { key, bar, word, node }; });
  const words = h('p', { className: 'fo-set' }), secret = h('p', { className: 'hint' }), shape = h('div', { className: 'fo-shape' }, ...parts.map((q) => q.node)), paint = h('div', { className: 'fo-paint', hidden: true }), tools = h('div', { className: 'fo-tools', hidden: true });
  const turn = (to: 'shape' | 'paint') => { if (to === 'paint' && !filled) { filled = true; hooks.paint!(paint, tools); } shape.hidden = to !== 'shape'; paint.hidden = to !== 'paint'; tools.hidden = to !== 'paint'; shop.classList.toggle('painting', to === 'paint'); for (const [k, b] of Object.entries(two)) { b.setAttribute('aria-pressed', String(k === to)); b.classList.toggle('on', k === to); } }, key = (to: 'shape' | 'paint', text: string) => h('button', { type: 'button', textContent: text, 'aria-pressed': String(to === 'shape'), className: to === 'shape' ? 'on' : '', onclick: () => turn(to) }), two = { shape: key('shape', 'Shape'), paint: key('paint', 'Paint') };
  const shop = h('div', { className: 'fo-shop' }, h('figure', { className: 'fo-draw' }, h('div', {}, big.node), h('figcaption', {}, words, h('ul', { className: 'fo-meters' }, ...meters.map((m) => m.node)), h('small', { className: 'mark' }, 'The line marks the plain rocket.'), tools)), h('div', { className: 'fo-pick' }, h('div', { className: 'fo-two', role: 'group', 'aria-label': 'What to change', hidden: !hooks.paint }, two.shape, two.paint), shape, paint));
  const node = h('section', { className: 'fo-race', 'aria-label': 'Race day' }, h('div', { className: 'fo-skies' }, h('h3', {}, 'Race day', h('small', {}, 'Sunday night, 24:00 UTC')), h('h4', {}, 'Forecast'), h('ul', { className: 'fo-fore' }, ...sky), h('p', { className: 'hint' }, 'The weather of the day is drawn when the race starts.')),
    h('div', { className: 'fo-body' }, h('h3', {}, 'Your rocket', h('small', {}, hooks.paint ? 'Shape it and paint it' : 'Shape it for the day')), shop, secret),
    h('div', { className: 'fo-how' }, h('h4', {}, 'How race day works'), h('ol', {}, ...HOW.map(([p, t]) => h('li', {}, p(), h('span', {}, t)))), h('p', { className: 'hint' }, RACE_SAYS)));
  return { node, set(now) {
    body = now.body; for (const { p, says, keys } of parts) for (const { q, input, label } of keys) { const on = q.v === body[p.key]; if (input.checked !== on) input.checked = on; label.classList.toggle('on', on); if (on && says.textContent !== q.says) says.textContent = q.says; }
    const t = traitsOf(body); for (const { key: k, bar, word } of meters) { bar.style.transform = `scaleX(${t[k].toFixed(3)})`; const d = t[k] - plain[k], w = Math.abs(d) < 0.01 ? '' : d > 0 ? 'more' : 'less'; if (word.textContent !== w) word.textContent = w; word.className = w; }
    words.textContent = sayBody(body); secret.textContent = `Nobody sees the shape of your rocket before the race. You can change it until Sunday night${now.entered ? '' : ', also after you have entered'}. ${BODY_SAYS}`; big.set(body, now.mark, now.name, now.calm, now.paint);
  } };
}
