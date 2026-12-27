// The parts of the card that answer "is it good, and why": the figures of a motor without an order beside what is usual, what moves a line of a
// check, the advice of the last batch with links to what it speaks of, and what sending a sandbox motor to a contract will change.
import { CONTRACT, toContract, type Order } from '../lib/game/contract.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { moversOf, placesIn, type Place } from '../lib/game/places.ts';
import type { Caution } from '../lib/game/path.ts';
import { factsOf } from '../lib/game/swap.ts';
import { amount } from '../lib/game/span.ts';
import { insertNote, sealNote, whereOf, type Note, type Usual } from '../lib/game/usual.ts';
import { unanswered } from '../lib/game/handnozzle.ts';
import { h } from './dom.ts';
import { term } from './words.ts';

export type Go = (to: Place) => void;
/** A link in the middle of a sentence. It is no <button>, because that does not break over two lines like the words round it. */
export const textLink = (word: string, act: () => void) => h('span', { className: 'to', role: 'button', tabIndex: 0, textContent: word, onclick: act, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } } });
const link = (word: string, to: Place, go: Go) => textLink(word, () => go(to));
/** Under a line of a check: the choices and sizes that move it most. */
export const moversRow = (key: string, d: MotorDesign, go: Go, ends = false): Node[] => { const all = moversOf(key, d, ends); return all.length ? [h('p', { className: 'movers' }, 'What moves it: ', ...all.flatMap((m, i) => [...(i ? [', '] : []), link(m.word, m.to, go)]), '.')] : []; };
/** A piece of advice with a link on each phrase that names a choice, a size or a page. */
export const adviceBits = (text: string, go: Go): (Node | string)[] => placesIn(text).map((b) => (b.to ? link(b.t, b.to, go) : b.t));

/** Where “Every line is met” stands. Green means ready. When the batch would hardly be taken (cautionOf in lib/game/path.ts) a caution stands there, with the number, what the motors are lost to, and the rows that deal with it. */
export const metBox = (c: Caution | null, go: Go): Node[] => (!c ? [h('span', { className: 'ok' }, 'Every line is met.')] : [h('p', { className: 'caution sent', 'data-k': 'sent' }, h('b', {}, c.head), ` ${c.say} ${c.lead}: `, ...c.rows.flatMap((m, i) => [...(i ? [', '] : []), link(m.word, m.to, go)]), '.')]);

/** One remark, with a link on the words that lead to what it speaks of. */
const noteLine = (n: Note, go: Go) => { const i = n.word && n.to ? n.text.indexOf(n.word) : -1; return h('p', {}, ...(i < 0 ? [n.text] : [n.text.slice(0, i), link(n.word!, n.to!, go), n.text.slice(i + n.word!.length)])); };
/** Under a check: the days on which the O-ring is outside its usual range. A remark and no line, because the game has no leak, so it stays shut until somebody asks. */
export const sealBox = (d: MotorDesign, o: { tCold: number; tHot: number }, go: Go): Node[] => { const n = sealNote(d, o); return n ? [h('details', { className: 'usual', 'data-k': 'seal' }, h('summary', {}, 'The O-ring is outside its usual range'), noteLine(n, go))] : []; };
/** The same for a throat insert of a size or behind a flame that such inserts have not been made for. */
export const insertBox = (d: MotorDesign, go: Go): Node[] => { const n = insertNote(d); return n ? [h('details', { className: 'usual', 'data-k': 'insert' }, h('summary', {}, 'The throat insert is beyond its usual range'), noteLine(n, go))] : []; };
/** A drawn nozzle that the calculation cannot answer for: why the impulse has fallen, wherever the motor is judged. */
export const nozzleBox = (d: MotorDesign, go: Go): Node[] => { const text = unanswered(d); return text ? [h('div', { className: 'usual', 'data-k': 'bent-no' }, noteLine({ word: 'drawn nozzle', to: { part: 'cone', size: 'exitD' }, text }, go))] : []; };
const seconds = (t: number) => `${t < 10 ? t.toFixed(1) : t.toFixed(0)} s`;
/** The table of usual figures was made for harder days or a larger factor than this motor was asked for. */
const milder = (u: Usual) => !!u.asked && (u.asked.factor < CONTRACT.burstFactor || u.asked.hot < CONTRACT.tHot) && u.figures.some((f) => f.key === 'share' && whereOf(f) !== 'usual' && f.is > f.hi);
/** Four figures beside what is usual for a motor of this diameter and burn time, and why they are as they are. */
export function figuresBox(u: Usual, d: MotorDesign, go: Go): Node[] {
  const kind = `⌀ ${d.caseOd} mm, ${seconds(u.at.time)}`, notes = u.notes.map((n) => noteLine(n, go));
  return [h('section', { className: 'usual', 'data-k': 'usual' }, ...(u.figures.length ? [h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, kind), h('th', { scope: 'col' }, 'Design'), h('th', { scope: 'col' }, 'Usual'), h('th', { scope: 'col', 'aria-label': 'Where it lies' }))),
    h('tbody', {}, ...u.figures.map((f) => h('tr', {}, h('th', { scope: 'row' }, ...term(f.label)), h('td', { className: 'n' }, `${f.is.toFixed(f.places)}${f.unit}`), h('td', { className: 'n' }, `${f.lo.toFixed(f.places)} to ${f.hi.toFixed(f.places)}${f.unit}`), h('td', { className: f.state === 'usual' || (f.state === 'above') === (f.better === 'more') ? '' : 'off' }, whereOf(f))))))] : [h('p', { className: 'hint' }, `For ${kind} there is no usual motor to set beside this one: it burns far shorter or longer than others of its diameter.`)]),
    ...notes, ...(u.figures.length ? [h('p', { className: 'hint' }, `Usual: where four in five of the motors lie that the design helper draws for this diameter and burn time, for −40 to +60 °C and a burst factor of 1.5 (game values). One in five lies outside.${milder(u) ? ' You asked for less than that, so this motor needs less wall and insulation, and more of it is propellant.' : ''}`)] : []))];
}

/** Before a sandbox motor goes to the contract: what will change, and the way to leave it alone. */
export function sendBox(d: MotorDesign, o: Order, send: () => void, stay: () => void): Node {
  const { design: e, kept } = toContract(d, o), a = factsOf(d), b = factsOf(e), mm = (v: number) => `${Math.round(v).toLocaleString('en-GB')} mm`, rows: [string, string, string][] = [['Case diameter', mm(d.caseOd), mm(e.caseOd)], ['Whole length', mm(a.length), mm(b.length)], ['Charge length', mm(d.grainLength), mm(e.grainLength)], ['Total mass', `${amount(a.mass)} kg`, `${amount(b.mass)} kg`], ['Impulse', `${amount(a.impulse)} kN·s`, `${amount(b.impulse)} kN·s`], ['Peak pressure', `${a.peak.toFixed(1)} MPa`, `${b.peak.toFixed(1)} MPa`], ['Action time', `${a.time.toFixed(1)} s`, `${b.time.toFixed(1)} s`]];
  return h('section', { className: 'note sending', 'data-k': 'sending', role: 'group', 'aria-labelledby': 'sending-t' }, h('p', {}, h('b', { id: 'sending-t', tabIndex: -1 }, `Contract ${o.code} would change this motor.`)),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, h('span', { className: 'sr' }, 'Size')), h('th', { scope: 'col' }, 'Now'), h('th', { scope: 'col' }, 'There'))), h('tbody', {}, ...rows.map(([name, x, y]) => h('tr', { className: x === y ? '' : 'moved' }, h('th', { scope: 'row' }, name), h('td', { className: 'n' }, x), h('td', { className: 'n' }, y))))),
    ...kept.map((k) => h('p', {}, k)), ...(b.peak > 1.15 * a.peak ? [h('p', {}, `The peak goes up because ${e.grainLength / e.caseOd > d.grainLength / d.caseOd ? 'a longer, thinner charge' : 'the charge there'} has more burning surface for its throat. The nozzle needs a new size there.`)] : []), h('p', {}, 'The motor in the sandbox stays as it is. Check it here to see if it is sound without a contract.'),
    h('div', { className: 'row' }, h('button', { type: 'button', className: 'main', textContent: 'Stay in the sandbox', onclick: stay }), h('button', { type: 'button', textContent: 'Send it, changed', onclick: send })));
}
/** Does the contract take the motor as it is? */
export const goesAsItIs = (d: MotorDesign, o: Order) => !toContract(d, o).kept.length;
