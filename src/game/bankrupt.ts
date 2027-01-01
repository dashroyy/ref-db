// The page of a bankruptcy: what goes, what stays, a copy to save, and a second question. It opens from the accounts of a company that is below zero, and from nowhere else. Nothing happens by itself or by one touch:
// the key that closes the company comes on the second page, in another place than the one before, and wakes a moment later. The new start itself is made at the next start of the page (swapcompany.ts), and Settings offers Undo.
import { GOES, STAYS, handOf } from '../lib/game/bankruptcy.ts';
import { CAPITAL, pounds } from '../lib/game/company.ts';
import { companyIn, summaryOf } from '../lib/game/companyfile.ts';
import { companyCard, saveCopy, swapTo } from './companyfile.ts';
import { h } from './dom.ts';
import { tally } from './found.ts';
import { makeWindow } from './report.ts';
import { storeNow } from './swapcompany.ts';

/** How long the last key sleeps, ms: a second tap of a finger that is still there does nothing. */
const WAKES = 900;
let win: ReturnType<typeof makeWindow> | null = null;
export function askBankruptcy() {
  if (!win) { document.body.append(h('dialog', { id: 'bankrupt', className: 'win' })); win = makeWindow('bankrupt', 'Close and start again'); } const w = win, here = () => companyIn(storeNow()), hand = handOf(here());
  if (hand >= 0) { w.body.replaceChildren(h('p', {}, 'There is nothing to close: in the store of this browser no company is below zero. If this is a private window, load the page again for a new company.'), h('div', { className: 'row' }, h('button', { type: 'button', className: 'main', textContent: 'Close this window', onclick: () => w.close() }))); return w.open(); } // another tab has earned the money meanwhile, or nothing is kept here
  const s = summaryOf(here()), said = h('p', { className: 'hint', role: 'status' }), back = () => h('button', { type: 'button', className: 'main', 'data-k': 'stay', textContent: 'Go on as before', onclick: () => w.close() }), copy = () => h('button', { type: 'button', 'data-k': 'copy', textContent: 'Save a copy first', onclick: () => { said.textContent = `${saveCopy()} Settings can load it again at any time.`; } }), name = h('b', {}, h('bdi', {}, s.name)), list = (title: string, all: string[], key: string) => h('section', { 'data-k': key }, h('h3', {}, title), h('ul', {}, ...all.map((t) => h('li', {}, t))));
  const first = () => { const stay = back(); w.body.replaceChildren(companyCard('Here now', s),
    h('p', {}, name, ` is ${pounds(-hand)} below zero. Nothing has to happen: you can go on as before, and good contracts bring a company back. Or you close it here, and start again with ${pounds(CAPITAL)}.`),
    h('p', { className: 'bank' }, h('small', {}, 'From the bank'), '“We have a form for this. It is a short one, and we have sharpened the pencil.”'),
    h('div', { className: 'bk-two' }, list('What goes', GOES, 'goes'), list('What stays', STAYS, 'stays')), h('p', { className: 'hint' }, 'What stands on the weekly table, in the fly-off and in Community is not changed.'), said,
    h('div', { className: 'row' }, stay, copy(), h('button', { type: 'button', className: 'danger', 'data-k': 'on', textContent: 'Close the company …', onclick: second }))); stay.focus({ preventScroll: true }); w.body.scrollTop = 0; };
  const second = () => { const stay = back(), yes = h('button', { type: 'button', className: 'danger', 'data-k': 'yes', disabled: true, textContent: `Yes, start again with ${pounds(CAPITAL)}`, onclick: () => { tally('refounded'); if (!swapTo({ what: 'again', name: s.name, entries: {}, keep: true })) said.textContent = 'This browser keeps nothing for this page (a private window?), so a company cannot start again here. Load the page again for a new one.'; } });
    w.body.replaceChildren(h('p', { className: 'bk-ask' }, 'Close ', name.cloneNode(true), ' now?'), h('p', {}, `The page loads again, with the same name over the door and ${pounds(CAPITAL)} in hand. Settings offers “Undo” until you close this page. After that, only a saved copy brings the old company back.`), said,
      h('div', { className: 'row bk-last' }, yes, copy(), stay)); stay.focus({ preventScroll: true }); w.body.scrollTop = 0; setTimeout(() => { yes.disabled = false; }, WAKES); };
  w.open(); first();
}
