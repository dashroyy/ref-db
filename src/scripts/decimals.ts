// A comma in a number box is a decimal point (src/lib/decimals.ts says why). The point goes in as if it had been typed, so the calculators see nothing new.
import { doubt, pointed } from '../lib/decimals';

const box = (e: Event) => (e.target instanceof HTMLInputElement && e.target.type === 'number' ? e.target : null), commas = new WeakSet<HTMLInputElement>();
let note: HTMLElement | null = null, about: HTMLInputElement | null = null, timer = 0;
const hide = () => { clearTimeout(timer); note?.remove(); note = null; };
addEventListener('beforeinput', (e) => {
  const i = box(e), text = i && e.data ? pointed(e.data) : null; if (!i || text === null) return;
  e.preventDefault(); if (document.execCommand('insertText', false, text)) commas.add(i); // the only way that keeps the caret and the undo of the box
}, true);
addEventListener('focusin', (e) => { const i = box(e); if (!i) return; commas.delete(i); if (i === about) hide(); }); // the next box gets the focus right after the change, and the note stays for that
addEventListener('change', (e) => {
  const i = box(e), say = i && commas.has(i) ? doubt(i.value) : ''; if (!i || !say) return;
  hide(); about = i; const r = i.getBoundingClientRect(); note = Object.assign(document.createElement('p'), { className: 'comma-note', textContent: say }); note.setAttribute('role', 'status');
  note.style.left = `${Math.max(8, Math.min(r.left, document.documentElement.clientWidth - 288)) + scrollX}px`; note.style.top = `${r.bottom + scrollY + 6}px`; document.body.append(note); timer = window.setTimeout(hide, 9000);
}, true);
