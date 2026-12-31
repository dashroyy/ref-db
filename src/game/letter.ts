// A contract as it is read: who wants the motor and what for, “Design a motor that …” with a sign beside each demand, what wins the job, and how many. The words and their numbers come from lib/game/contractwords.ts.
//
//   whoOf(order)            who wants it and what for
//   mustsOf(order, short)   the demands, one line each. `short`: without the reasons, where several contracts stand side by side. A sign opens the moving picture of its demand
//                           and under them whether the case may be 3D-printed
//   winsBox(order)          what wins the job, in words
//   makeLetter(now)         the window with the whole contract, from the card of the contract on the bench
import type { Order } from '../lib/game/contract.ts';
import { DESIGN, WINS, letterOf, sayDemand, type Demand } from '../lib/game/contractwords.ts';
import { figureOf } from '../lib/game/figureof.ts';
import { nameOfLine } from '../lib/game/linenames.ts';
import { CUSTOMERS } from '../lib/game/orders.ts';
import { batchPays, leavesOf, payOf, pounds } from '../lib/game/company.ts';
import { STRICT_CARD, isStrict } from '../lib/game/score.ts';
import { rivalName, rivalOf } from '../lib/game/rivals.ts';
import { logo } from './logo.ts';
import { wordFor } from '../lib/game/words.ts';
import { bidTable } from './board.ts';
import { letterhead } from './brand.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';
import { makeWindow } from './report.ts';
import { termAs } from './words.ts';

/** The word whose box and picture belong to a demand. */
const wordOf = (o: Order, d: Demand) => (d.key === 'fits' ? (o.extra.some((e) => e.key === 'length') ? nameOfLine('length') : 'Case diameter') : d.key === 'temps' ? 'Conditioning' : nameOfLine(d.key));
export const whoOf = (o: Order): Node => h('p', { className: 'whofor' }, o.text.join(' '));
export function mustsOf(o: Order, short = false): Node[] {
  const l = letterOf(o), sign = (d: Demand) => { const w = wordOf(o, d), say = wordFor(w) ?? '', fig = figureOf(w); return h('button', { type: 'button', className: 'q sign', 'data-word': w, 'data-say': say, 'aria-label': `${w}: ${say}`, ...(fig ? { 'data-fig': fig } : {}) }, icon(`d-${d.key}`)); };
  return [h('h4', {}, DESIGN), h('ul', { className: 'musts' }, ...l.must.map((d) => h('li', {}, sign(d), h('span', {}, h('b', {}, d.lead), `: ${sayDemand(d, short)}`)))), ...(l.print ? [h('p', { className: `print${o.noPrint ? ' no' : ''}` }, l.print)] : []), ...(short ? [] : [h('p', { className: 'basic' }, ...l.basic.split(/“([^”]+)”/).flatMap((t, i) => (i % 2 ? termAs(t, t) : [t])))])];
}
export const winsBox = (o: Order, short = false): Node => { const all = letterOf(o).wins; return h('div', { className: 'wins' }, h('h4', {}, WINS), h('p', {}, h('b', {}, all[0]), all.length > 1 ? ` ${(short ? all.slice(1, 2) : all.slice(1)).join(' ')}` : '')); };
export const countOf = (o: Order): Node => h('p', { className: 'count' }, letterOf(o).count);
/** What the customer pays, in one line. */
/** What is left of that when the motors cost what the rival's do: the pay says how large the batch is, and this says what the job is worth. */
export const leftOf = (o: Order): Node => h('div', {}, h('dt', {}, 'Left for you'), h('dd', {}, `about ${pounds(leavesOf(o))}, if your motors cost what the rival’s do`));
/** Who the rival is: one of the house firms, by the code of the contract (rivals.ts), with its logo. Its numbers stand in the table under this line. */
export const rivalLine = (o: Pick<Order, 'code'>): Node => { const f = rivalOf(o.code); return !rivalName(o.code) ? h('span', { hidden: true }) : h('p', { className: 'rival-is', 'data-k': 'rival' }, logo(f.mark, 22), h('span', {}, h('b', {}, f.name), ' wants this job too. ', h('small', {}, `${f.say}.`))); };
export const paysOf = (o: Order): string => (o.qty > 1 ? `${pounds(batchPays(o))}, or ${pounds(payOf(o))} for each motor` : pounds(payOf(o)));

/** The window. `bench`: what the player is told about the first draft. `reads`: links to pages of the site, for a contract of the campaign. `again`: back to the first draft, or null while it is still on the bench. */
export interface LetterNow { order: Order; bench: string; reads: Node[]; again: (() => void) | null; known: string }
export function makeLetter(now: () => LetterNow) {
  document.body.append(h('dialog', { id: 'letter', className: 'win' })); const win = makeWindow('letter', 'The contract');
  const paint = () => {
    const { order: o, bench, reads, again, known } = now();
    win.body.replaceChildren(h('article', { className: 'deal sheet wide', 'data-code': o.code }, h('div', { className: 'num' }, h('span', {}, `Contract ${o.code}`), h('span', {}, o.qty > 1 ? `${o.qty} motors` : 'One motor')),
      h('div', { className: 'who' }, h('div', { className: 'top' }, letterhead(o.customer, 38), h('h3', {}, o.title), ...(known ? [h('small', {}, `${CUSTOMERS[o.customer].name} ${known}`)] : [])), whoOf(o), ...mustsOf(o), countOf(o), ...(isStrict(o) ? [h('p', { className: 'expert', 'data-k': 'expert' }, h('b', {}, 'Level 4, for experts. '), STRICT_CARD)] : [])),
      h('div', { className: 'end' }, winsBox(o), rivalLine(o), bidTable(o), h('dl', { className: 'figures' }, h('div', {}, h('dt', {}, 'You are paid'), h('dd', {}, paysOf(o))), leftOf(o)), h('p', { className: 'bench' }, bench), ...reads),
      h('div', { className: 'row' }, ...(again ? [h('button', { type: 'button', textContent: 'Start again from the first draft', onclick: () => { win.close(); again(); } })] : []), h('button', { type: 'button', className: 'main', textContent: 'Go on with it', onclick: () => win.close() }))));
  };
  return { open() { paint(); win.open(); }, get on() { return win.box.open; } };
}
