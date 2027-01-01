// A contract as it is read, in the form of a requirement document and in plain words: who wants the motor and what for; “Requirements”, each with its number, a sign, its plain name, one sentence with “shall” and,
// apart from it, the reason as a note; what the supplier may do; “Goals”, each with “should” and what it counts; and “Notes”. The words and their numbers come from lib/game/contractwords.ts.
//
//   whoOf(order)            who wants it and what for
//   mustsOf(order, short)   the requirements, one line each. `short`: the name and the number alone, where several contracts stand side by side. A sign opens the moving picture of its line.
//                           On a phone the reasons of a long list fold behind one key
//   winsBox(order)          the goals: what wins the job
//   notesOf(order)          the notes of the whole contract
//   strictBox(order)        what level 4 asks beyond that, as requirements X1 to X3. Nothing below level 4
//   makeLetter(now)         the window with the whole contract, from the card of the contract on the bench
import type { Order } from '../lib/game/contract.ts';
import { DESIGN, NOTES, WINS, WORDS_SAY, letterOf, sayWhy, type Demand } from '../lib/game/contractwords.ts';
import { phone } from './size.ts';
import { figureOf } from '../lib/game/figureof.ts';
import { nameOfLine } from '../lib/game/linenames.ts';
import { CUSTOMERS } from '../lib/game/orders.ts';
import { batchPays, leavesOf, payOf, pounds } from '../lib/game/company.ts';
import { STRICT_NOTE, STRICT_SHALL, isStrict } from '../lib/game/score.ts';
import { rivalName, rivalOf } from '../lib/game/rivals.ts';
import { logo } from './logo.ts';
import { wordFor } from '../lib/game/words.ts';
import { bidTable } from './board.ts';
import { letterhead } from './brand.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';
import { makeWindow } from './report.ts';

/** The word whose box and picture belong to a requirement. */
const wordOf = (o: Order, d: Demand) => (d.key === 'fits' ? 'Case diameter' : d.key === 'temps' ? 'Conditioning' : d.key === 'print' ? 'Route of the case' : d.key === 'count' ? 'Offer' : nameOfLine(d.key));
export const whoOf = (o: Order): Node => h('p', { className: 'whofor' }, o.text.join(' '));
/** GAME: from this many requirements the reasons fold behind one key on a phone: the list itself has to be read at a glance. */
export const WHYS_FOLD = 8;
export function mustsOf(o: Order, short = false): Node[] {
  const l = letterOf(o), sign = (d: Demand) => { const w = wordOf(o, d), say = wordFor(w) ?? '', fig = figureOf(w); return h('button', { type: 'button', className: 'q sign', 'data-word': w, 'data-say': say, 'aria-label': `${w}: ${say}`, ...(fig ? { 'data-fig': fig } : {}) }, icon(`d-${d.key}`)); };
  const row = (d: Demand) => h('li', { 'data-k': d.key }, h('span', { className: 'rid' }, d.id), sign(d), h('span', { className: 'req' }, h('b', {}, `${d.name}${short ? ': ' : '. '}`), short ? d.brief : d.shall, ...(!short && d.why ? [h('small', { className: 'why' }, sayWhy(d))] : [])));
  // on a phone the reasons of a long list wait behind one key, which stays as it was left for this visit
  const whys = l.must.filter((d) => d.why).length, folds = !short && phone() && l.must.length >= WHYS_FOLD && whys > 0, list = h('ol', { className: `musts reqs${folds && !whysOpen ? ' no-why' : ''}` }, ...l.must.map(row));
  const key = folds ? [h('button', { type: 'button', className: 'textual whys', 'aria-expanded': String(whysOpen), textContent: whysOpen ? 'Hide the reasons' : `Show the reasons (${whys})`, onclick: (e: Event) => { whysOpen = !whysOpen; list.classList.toggle('no-why', !whysOpen); const b = e.currentTarget as HTMLElement; b.textContent = whysOpen ? 'Hide the reasons' : `Show the reasons (${whys})`; b.setAttribute('aria-expanded', String(whysOpen)); } })] : [];
  return [h('h4', { className: 'req-h' }, DESIGN, ...(short ? [] : [h('small', {}, WORDS_SAY)])), ...key, list, ...l.may.map((t) => h('p', { className: 'may' }, t))];
}
let whysOpen = false;
/** The goals: what is wanted and scored, the heaviest first. `short`: the two sentences that say it for a row of a list. */
export const winsBox = (o: Order, short = false): Node => { const l = letterOf(o); return h('div', { className: 'wins' }, h('h4', {}, WINS), ...(short ? [h('p', {}, h('b', {}, l.wins[0]), l.wins.length > 1 ? ` ${l.wins.slice(1, 2).join(' ')}` : '')] : [h('ol', { className: 'goals' }, ...l.goals.map((g) => h('li', {}, h('span', { className: 'rid' }, g.id), h('span', {}, g.should, ' ', h('small', {}, g.counts)))))])); };
/** The notes of the whole contract: the customer's own word on what wins, and what the customer will do with the motors. */
export const notesOf = (o: Order): Node => { const l = letterOf(o); return h('div', { className: 'notes-c' }, h('h4', {}, NOTES), ...l.notes.map((t) => h('p', {}, t))); };
/** Level 4 asks more, in the same form: a note on the rival, and three requirements with numbers of their own. */
export const strictBox = (o: Pick<Order, 'level'>): Node[] => (!isStrict(o) ? [] : [h('div', { className: 'expert', 'data-k': 'expert' }, h('p', {}, h('b', {}, 'Level 4, for experts. '), STRICT_NOTE),
  h('ol', {}, ...STRICT_SHALL.map((r) => h('li', {}, h('span', { className: 'rid' }, r.id), h('span', {}, r.shall, ...(r.why ? [h('small', { className: 'why' }, sayWhy({ why: r.why }))] : []))))))]);
/** What is left of that when the motors cost what the rival's do: the pay says how large the batch is, and this says what the job is worth. */
export const leftOf = (o: Order, more = 0): Node => h('div', {}, h('dt', {}, 'Left for you'), h('dd', {}, `about ${pounds(leavesOf(o, more))}, if your motors cost what the rival’s do`));
/** Who the rival is: one of the house firms, by the code of the contract (rivals.ts), with its logo. Its numbers stand in the table under this line. */
export const rivalLine = (o: Pick<Order, 'code'>): Node => { const f = rivalOf(o.code); return !rivalName(o.code) ? h('span', { hidden: true }) : h('p', { className: 'rival-is', 'data-k': 'rival' }, logo(f.mark, 22), h('span', {}, h('b', {}, f.name), ' wants this job too. ', h('small', {}, `${f.say}.`))); };
/** What the customer pays, in one line. `more`: what is agreed on top for the design (terms.ts). */
export const paysOf = (o: Order, more = 0): string => (more ? `${pounds(batchPays(o, more))}: ${pounds(payOf(o))} for each motor, and ${pounds(more)} more for the design` : o.qty > 1 ? `${pounds(batchPays(o))}, or ${pounds(payOf(o))} for each motor` : pounds(payOf(o)));

/** The window. `bench`: what the player is told about the first draft. `reads`: links to pages of the site, for a contract of the campaign. `again`: back to the first draft, or null while it is still on the bench. */
export interface LetterNow { order: Order; bench: string; reads: Node[]; again: (() => void) | null; known: string; /** What is agreed on top for the design, £, and the same in words. */ more?: number; terms?: string }
export function makeLetter(now: () => LetterNow) {
  document.body.append(h('dialog', { id: 'letter', className: 'win' })); const win = makeWindow('letter', 'The contract');
  const paint = () => {
    const { order: o, bench, reads, again, known, more = 0, terms = '' } = now();
    win.body.replaceChildren(h('article', { className: 'deal sheet wide', 'data-code': o.code }, h('div', { className: 'num' }, h('span', {}, `Contract ${o.code}`), h('span', {}, o.qty > 1 ? `${o.qty.toLocaleString('en-GB')} motors` : 'One motor')),
      h('div', { className: 'who' }, h('div', { className: 'top' }, letterhead(o.customer, 38), h('h3', {}, o.title), ...(known ? [h('small', {}, terms ? `${CUSTOMERS[o.customer].name}. ${terms}` : `${CUSTOMERS[o.customer].name} ${known}`)] : [])), whoOf(o), ...mustsOf(o), ...strictBox(o)),
      h('div', { className: 'end' }, winsBox(o), notesOf(o), rivalLine(o), bidTable(o), h('dl', { className: 'figures' }, h('div', {}, h('dt', {}, 'You are paid'), h('dd', {}, paysOf(o, more))), leftOf(o, more)), h('p', { className: 'bench' }, bench), ...reads),
      h('div', { className: 'row' }, ...(again ? [h('button', { type: 'button', textContent: 'Start again from the first draft', onclick: () => { win.close(); again(); } })] : []), h('button', { type: 'button', className: 'main', textContent: 'Go on with it', onclick: () => win.close() }))));
  };
  return { open() { paint(); win.open(); }, get on() { return win.box.open; } };
}
