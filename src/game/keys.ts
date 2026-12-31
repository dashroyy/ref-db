// Keys for a player at a keyboard (lib/game/keys.ts has the rule): C, L and G open Contracts, Learn and Guide, H the history of checks, "[" and "]" go through the tabs of a window,
// and "?" shows a card of all keys. Nothing acts while a text or a number is typed.
import { KEYS, keyAct, tabStep } from '../lib/game/keys.ts';
import { h } from './dom.ts';
import { makeWindow } from './report.ts';

export function makeKeys(hooks: { contracts(): void; learn(): void; guide(): void; history(): void }) {
  let win: ReturnType<typeof makeWindow> | null = null;
  const open = () => { if (!win) { document.body.append(h('dialog', { id: 'keycard', className: 'win' })); win = makeWindow('keycard', 'Keys'); win.body.append(h('div', { className: 'keys-g' }, ...KEYS.map((g) => h('section', {}, h('h3', {}, g.group), h('dl', {}, ...g.rows.map(([k, does]) => h('div', {}, h('dt', {}, ...k.split(/( and |, | \+ )/).map((s, i) => (i % 2 ? s : h('kbd', {}, s)))), h('dd', {}, does))))))), h('p', { className: 'hint' }, 'No letter acts while you type in a box. Tab goes from key to key, and Enter presses the one that has the ring.')); } win.open(); };
  /** The tabs of the window on top: a row of keys of which one is pressed. */
  const tabs = (by: 1 | -1) => { const all = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')], top = all[all.length - 1], row = top?.querySelector('.win-x .seg, .seg[role=group], [role=tablist]'), keys = row ? [...row.querySelectorAll<HTMLElement>('button, [role=tab]')].filter((b) => !(b as HTMLButtonElement).disabled) : [], at = keys.findIndex((b) => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true'), to = keys[tabStep(keys.length, at, by)]; if (!to) return false; to.click(); (top.querySelector<HTMLElement>('.win-x [aria-pressed=true], .seg [aria-pressed=true], [aria-selected=true]') ?? to).focus({ preventScroll: true }); return true; };
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.repeat) return; const at = e.target as HTMLElement, box = document.querySelector('dialog[open]'), guide = document.querySelector('#guide:not([hidden])');
    const act = keyAct(e.key, { typing: !!at.closest?.('input:not([type=radio], [type=checkbox], [type=range]), select, textarea, [contenteditable]'), mods: e.ctrlKey || e.metaKey || e.altKey, window: !!box || !!guide, board: !!document.querySelector('dialog[open]:is(#draw, #bend, #firm, #film)') }); if (!act) return;
    if (act === 'tab-before' || act === 'tab-after') { if (tabs(act === 'tab-after' ? 1 : -1)) e.preventDefault(); return; }
    e.preventDefault(); if (act === 'keys') open(); else hooks[act]();
  });
  return { open };
}
