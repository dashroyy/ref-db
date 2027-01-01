// "Your company" in Settings: save a copy of the company as one file, load a copy, start a new company (lib/game/companyfile.ts has the rules). Before anything is replaced a card
// shows what the file holds and what is here; what was here is kept for one Undo until the page is closed. The store itself is changed at the next start of the page (swapcompany.ts).
import { fileName, fileOf, readFile, saySummary, summaryOf, companyIn, type Summary } from '../lib/game/companyfile.ts';
import { CAPITAL, pounds } from '../lib/game/company.ts';
import { readMark } from '../lib/game/mark.ts';
import { h } from './dom.ts';
import { tally } from './found.ts';
import { logo } from './logo.ts';
import { makeWindow } from './report.ts';
import { saveFile } from './savefile.ts';
import { BEFORE_KEY, SWAP_KEY, storeNow, swapped, type Swap } from './swapcompany.ts';

const sayDay = (iso: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
/** Ask the next start of the page to put this company in (swapcompany.ts). False without a store for the tab: then nothing happens, and there would be no Undo. */
export const swapTo = (s: Swap): boolean => { try { sessionStorage.setItem(SWAP_KEY, JSON.stringify(s)); } catch { return false; } location.reload(); return true; };
/** Saves the company that is here as a file, and says so in a sentence. */
export const saveCopy = (): string => { let store: Record<string, string>; try { store = storeNow(); } catch { return 'This browser keeps nothing for this page, so there is nothing to copy. Look whether it blocks cookies or site data.'; } const now = new Date(), s = summaryOf(companyIn(store)); saveFile(fileName(s.name, now), fileOf(store, now), 'application/json'); tally('copysaved'); return `A copy of ${s.name} is saved as a file: ${saySummary(s)}.`; };
/** A company on a card: its logo, its name and what it has. */
export const companyCard = (title: string, s: Summary, more = '') => h('div', { className: 'cf-card' }, logo(s.mark ?? readMark(null), 44), h('div', {}, h('small', {}, title), h('b', {}, h('bdi', {}, s.name)), h('span', {}, saySummary(s)), ...(more ? [h('span', { className: 'hint' }, more)] : [])));
export function makeCompanyFile(box: HTMLElement, hooks: { tell(text: string): void; /** Settings closes. */ shut(): void }) {
  let win: ReturnType<typeof makeWindow> | null = null; const window_ = () => { if (!win) { document.body.append(h('dialog', { id: 'companyfile', className: 'win' })); win = makeWindow('companyfile', 'Your company'); } return win; };
  const before = (): Record<string, string> | null => { try { const t = sessionStorage.getItem(BEFORE_KEY); return t === null ? null : (JSON.parse(t) as Record<string, string>); } catch { return null; } };
  const swap = swapTo, card = companyCard;
  const noRoom = () => hooks.tell('This browser keeps nothing for this page (a private window?), so a company cannot be replaced here.');

  const save = () => hooks.tell(saveCopy());
  const picker = h('input', { type: 'file', accept: '.json,application/json', hidden: true, 'aria-hidden': 'true', tabIndex: -1 });
  picker.onchange = async () => { const f = picker.files?.[0]; picker.value = ''; if (!f) return; let text = ''; try { text = await f.text(); } catch { /* read as empty */ } offer(f.name, text); };
  const offer = (name: string, text: string) => {
    const w = window_(), r = readFile(text), here = summaryOf(companyIn(storeNow())); hooks.shut(); w.open();
    if ('error' in r) { w.body.replaceChildren(h('p', { className: 'bad' }, r.error), h('p', { className: 'hint' }, `The file: ${name}. Nothing was changed.`), h('div', { className: 'row' }, h('button', { type: 'button', textContent: 'Close', onclick: () => w.close() }))); return; }
    const go = h('button', { type: 'button', className: 'main', textContent: 'Replace what is here', onclick: () => { if (!swap({ what: 'loaded', name: r.summary.name, entries: r.file.entries, keep: true })) { w.close(); noRoom(); } } });
    w.body.replaceChildren(card('The copy holds', r.summary, r.file.saved ? `Saved on ${sayDay(r.file.saved)}` : ''), card('Here now', here, 'It is replaced by the copy. Settings then offers “Undo” until you close this page.'),
      h('p', { className: 'hint' }, 'The page loads again with the company of the copy. Picture, size and sound of this device stay as they are. If the game is open in another tab, that one loads again too.'), h('div', { className: 'row' }, go, h('button', { type: 'button', textContent: 'Cancel', onclick: () => w.close() }))); go.focus({ preventScroll: true });
  };
  const fresh = () => {
    const w = window_(), here = summaryOf(companyIn(storeNow())), word = here.contracts || here.designs ? here.name : '', typed = h('input', { type: 'text', className: 'words', id: 'cf-name', autocomplete: 'off', spellcheck: false, maxLength: 60 });
    const go = h('button', { type: 'button', className: 'danger', textContent: 'Start a new company', disabled: !!word, onclick: () => { if (!swap({ what: 'new', name: here.name, entries: {}, keep: true })) { w.close(); noRoom(); } } }); typed.oninput = () => { go.disabled = typed.value.trim().toLocaleLowerCase() !== word.toLocaleLowerCase(); };
    hooks.shut(); w.open(); w.body.replaceChildren(card('Here now', here, ''), h('p', {}, `A new company starts with ${pounds(CAPITAL)} and nothing else: no contract, no machine, no saved design, no achievement, and the first contract on the bench. Save a copy first if you may want this one back.`),
      ...(word ? [h('div', { className: 'cf-type' }, h('label', { htmlFor: 'cf-name' }, 'To go on, type the name of the company: ', h('b', {}, h('bdi', {}, word))), typed)] : []), h('p', { className: 'hint' }, 'Settings offers “Undo” until you close this page.'),
      h('div', { className: 'row' }, h('button', { type: 'button', textContent: 'Save a copy first', onclick: save }), go, h('button', { type: 'button', textContent: 'Cancel', onclick: () => w.close() }))); (word ? typed : go).focus({ preventScroll: true });
  };
  const undo = h('button', { type: 'button', id: 'cf-undo', hidden: true, onclick: () => { const was = before(); if (was && !swap({ what: 'undone', name: summaryOf(was).name, entries: was, keep: false })) noRoom(); } });
  const paint = () => { const was = before(); undo.hidden = !was; if (was) undo.textContent = `Undo: bring back ${summaryOf(was).name}`; };
  box.replaceChildren(h('button', { type: 'button', id: 'cf-save', textContent: 'Save a copy', title: 'One file with everything your company owns: career, money, machines, campaign, saved designs, achievements. Keep it, or load it on another device', onclick: save }),
    h('button', { type: 'button', id: 'cf-load', textContent: 'Load a copy', title: 'Put a company from a file in the place of this one. A card shows what the file holds before anything changes', onclick: () => picker.click() }),
    h('button', { type: 'button', id: 'cf-new', className: 'danger', textContent: 'Start a new company', title: 'Begin again with nothing. It asks first', onclick: fresh }), undo, picker,
    h('p', {}, 'Your company is kept in this browser. A copy is one file: keep it somewhere safe, or load it on your phone or another computer. Give it to nobody: with it, others can act as your company.'));
  paint();
  if (swapped) setTimeout(() => hooks.tell(swapped!.what === 'loaded' ? `The copy of ${swapped!.name} is loaded. Settings has “Undo” until you close this page.` : swapped!.what === 'new' ? `A new company, with ${pounds(CAPITAL)}. Settings has “Undo” until you close this page.` : swapped!.what === 'again' ? `${swapped!.name} starts again, with ${pounds(CAPITAL)}. Settings has “Undo” until you close this page.` : `${swapped!.name} is back as it was.`), 1200);
  return { /** For the tests of the page: offer a file's text as if it had been picked. */ offer };
}
