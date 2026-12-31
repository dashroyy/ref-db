// The window to start from: ready-made motors that show what can be built, the design helper, and the shelf of the designs that the player has saved. Each is a row with its section, its
// thrust and its numbers. It opens in the sandbox, where Undo brings back the motor that was there. A saved design says which contract it came from, and can go straight to the contract on the bench,
// take the motor of the bench in its place (Save over), be copied as a link, renamed and deleted. Save over and Delete act at once and offer Undo for six seconds.
import { planOf, type Terms } from '../lib/game/making.ts';
import type { Order } from '../lib/game/contract.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { toScale, trace } from '../lib/game/sketch.ts';
import { factsOf } from '../lib/game/swap.ts';
import { TEMPLATES, buildTemplate } from '../lib/game/templates.ts';
import { h, idle } from './dom.ts';
import { makeHelper } from './helper.ts';
import type { Ask } from '../lib/game/helper.ts';
import { pounds } from './picker.ts';
import { makeWindow } from './report.ts';
import { MOST_SAVED, type Saved, type Shelf } from './saved.ts';
import { linkOf, sayFrom, sortSaved } from '../lib/game/link.ts';
import { massOf } from '../lib/game/mass.ts';
import { amount } from '../lib/game/span.ts';

/** `terms`: the batch of the sandbox, which the costs are for. */
export interface StartHooks { load(d: MotorDesign, head: string, asked?: Ask): void; /** A draft of the helper goes straight to the contract on the bench. */ use?(d: MotorDesign, head: string): void; shelf: Shelf; terms(): Terms; now(): MotorDesign; order(): Order; sandbox(): boolean; site: string }
export type StartTab = 'ready' | 'helper' | 'saved';
const COLS = ['Motor', 'Cut open, all to one scale', 'Thrust', 'Size', 'Mass', 'Impulse', 'Burn', 'Peak thrust', 'Cost of one motor'];

export function makeStart(hooks: StartHooks) {
  const win = makeWindow('start', 'Start from'); let tab: StartTab = 'ready', run = 0, by: 'newest' | 'contract' = 'newest', undo: { text: string; run(): void } | null = null, undoing = 0; const helper = makeHelper({ now: hooks.now, order: hooks.order, sandbox: hooks.sandbox, site: hooks.site, batch: () => { const t = hooks.terms(); return { qty: t.qty, floor: t.floor }; }, load: (d, head, q) => { win.close(); hooks.load(d, head, q); }, ...(hooks.use ? { use: (d: MotorDesign, head: string) => { win.close(); hooks.use!(d, head); } } : {}) });
  /** One motor. Its pictures and numbers come when the page has a moment for them. */
  const row = (name: string, say: string, learn: string, of: () => MotorDesign, open: (d: MotorDesign) => void, more: Node[] = []) => {
    const cell = (c: string) => h('span', { className: c }), pic = cell('pic'), line = cell('curve'), nums = COLS.slice(3).map((t) => h('span', { className: 'n', 'data-t': t }, '…')), b = h('button', { type: 'button', className: 'mot', onclick: () => open(of()) }, h('span', { className: 'what' }, h('b', {}, name), ...(say ? [h('span', {}, say)] : []), ...(learn ? [h('small', {}, learn)] : [])), pic, line, ...nums);
    return { li: h('li', {}, b, ...more), fill() { const d = of(), f = factsOf(d), T = 1.04 * f.f.burnTime; pic.innerHTML = toScale(d); line.innerHTML = trace(f.f, T, 1.1 * f.thrust, 80, 34); [`⌀ ${Math.round(d.caseOd)} × ${Math.round(f.length)} mm`, `${amount(f.mass, f.mass < 10 ? 1 : 0)} kg`, `${amount(f.impulse, f.impulse < 20 ? 1 : 0)} kN·s`, `${f.time.toFixed(1)} s`, `${amount(f.thrust)} kN`, pounds(planOf(d, f.bb, hooks.terms()).cost)].forEach((t, i) => { nums[i].textContent = t; }); } };
  };
  /** What was just done to the shelf, with the way back, for six seconds. */
  const offer = (text: string, back: () => void) => { undo = { text, run: back }; clearTimeout(undoing); undoing = window.setTimeout(() => { undo = null; if (win.box.open && tab === 'saved') paint(); }, 6000); };
  const acts = (s: Saved) => { const o = hooks.order(), copy = async (e: Event) => { const b = e.currentTarget as HTMLElement, link = `${hooks.site.startsWith('http') ? hooks.site : location.origin + hooks.site}game/${linkOf({ ...s.d, name: s.d.name ?? s.name })}`; try { await navigator.clipboard.writeText(link); b.textContent = 'Copied'; } catch { prompt('Copy this link:', link); } };
    return h('span', { className: 'acts' }, ...(hooks.use ? [h('button', { type: 'button', className: 'use', textContent: `Use for contract ${o.code}`, title: `Fit ${s.name} to ${o.title}, lay it on the bench of the contract and check it. Undo brings back the design that is there`, onclick: () => { win.close(); hooks.use!(s.d, `${s.name} is on the bench of your contract.`); } })] : []),
      h('button', { type: 'button', textContent: 'Save over', title: `Put the motor that is on the bench now in the place of ${s.name}`, 'aria-label': `Save the motor on the bench over ${s.name}`, onclick: () => { const d = hooks.now(), now = hooks.shelf.over(s, d, massOf(d, 0).parts); if (now) offer(`The motor on the bench is saved over ${s.name}.`, () => hooks.shelf.restore(now, s)); paint(); } }),
      h('button', { type: 'button', textContent: 'Copy link', title: `A link that opens ${s.name} in the sandbox, for anybody`, 'aria-label': `Copy a link to ${s.name}`, onclick: copy }),
      h('input', { type: 'text', className: 'words', defaultValue: s.name, maxLength: 24, autocomplete: 'off', title: 'Give it another name', 'aria-label': `Another name for ${s.name}`, onchange: (e: Event) => { const b = e.currentTarget as HTMLInputElement; if (b.value.trim()) hooks.shelf.rename(s, b.value); else b.value = s.name; } }),
      h('button', { type: 'button', className: 'danger', textContent: 'Delete', 'aria-label': `Delete ${s.name}`, onclick: () => { offer(`${s.name} is deleted.`, hooks.shelf.remove(s)); paint(); } })); };
  const paint = (focus = false) => {
    // what is being used now gets the focus back when the list is new, and a name that is half typed stays
    const at = document.activeElement as HTMLElement | null, li = at?.closest('.motors > li'), nth = li ? [...li.parentElement!.children].indexOf(li) : -1, part = at?.matches('input') ? 'input' : at?.matches('.acts button') ? '.acts button' : '.mot', typed = at instanceof HTMLInputElement && at.value !== at.defaultValue ? [at.defaultValue, at.value] : null;
    const mine = ++run, all = sortSaved(hooks.shelf.all, by), ready = tab === 'ready'; win.top.replaceChildren(h('div', { className: 'seg', role: 'group', 'aria-label': 'Where to start' }, ...([['ready', 'Ready-made motors'], ['helper', 'Design helper'], ['saved', `Your designs (${all.length})`]] as const).map(([k, t]) => h('button', { type: 'button', textContent: t, 'aria-pressed': String(k === tab), onclick: () => { tab = k; paint(true); } }))));
    if (tab === 'helper') { win.body.replaceChildren(helper.box); helper.open(); if (focus) win.top.querySelector<HTMLElement>('[aria-pressed=true]')?.focus(); return; } helper.close();
    const rows = ready ? TEMPLATES.map((t) => row(t.name, t.say, t.learn, () => buildTemplate(t), (d) => { win.close(); hooks.load(d, `${t.name} is on the bench.`); }))
      : all.map((s) => row(s.name, sayFrom(s), '', () => s.d, (d) => { win.close(); hooks.load(d, `${s.name} is on the bench.`); }, [acts(s)]));
    win.body.replaceChildren(h('p', {}, ready ? 'Take one of these motors and make it yours: every part of it can be changed. It opens in the sandbox. The motor of your contract stays as it is.' : all.length ? `Your designs stay in this browser, ${MOST_SAVED} at the most. A press on a row opens it in the sandbox. Compare in the results puts up to four of them side by side.` : 'Nothing is saved yet. Save, beside Start from, keeps the motor on the bench (Ctrl + S).'),
      ...(!ready && undo ? [h('p', { className: 'undo-bar', role: 'status' }, undo.text, ' ', h('button', { type: 'button', textContent: 'Undo', onclick: () => { const u = undo; undo = null; clearTimeout(undoing); u?.run(); paint(); win.body.querySelector<HTMLElement>('.mot')?.focus({ preventScroll: true }); } }))] : []),
      ...(!ready && all.length > 1 ? [h('div', { className: 'seg shelf-by', role: 'group', 'aria-label': 'Order of the list' }, ...([['newest', 'Newest first'], ['contract', 'By contract']] as const).map(([k, t]) => h('button', { type: 'button', textContent: t, 'aria-pressed': String(k === by), onclick: () => { by = k; paint(); } })))] : []), ...(rows.length ? [h('div', { className: 'mot-h', 'aria-hidden': 'true' }, ...COLS.map((c) => h('span', {}, c))), h('ul', { className: `motors ${tab}` }, ...rows.map((r) => r.li))] : []));
    if (nth >= 0 && !focus) { const same = typed && rows.find((r) => r.li.querySelector('input')?.defaultValue === typed[0]), to = (same ?? rows[Math.min(nth, rows.length - 1)])?.li.querySelector<HTMLElement>(part); if (same) (to as HTMLInputElement).value = typed[1]; (to ?? win.top.querySelector<HTMLElement>('[aria-pressed=true]'))?.focus({ preventScroll: true }); }
    if (focus) win.top.querySelector<HTMLElement>('[aria-pressed=true]')?.focus(); let i = 0; const next = () => { if (mine !== run || !win.box.open || i >= rows.length) return; rows[i++].fill(); idle(next); }; idle(next);
  };
  // A click that ends the typing of a name must still land on what it was meant for, so the list waits until the button is up
  let down = false, owed = false; const fresh = () => { if (down) { owed = true; return; } owed = false; if (win.box.open && tab === 'saved') paint(); };
  win.box.addEventListener('pointerdown', () => { down = true; }, true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { down = false; if (owed) setTimeout(fresh); }, true);
  hooks.shelf.changed(fresh); win.box.addEventListener('close', () => { run++; helper.close(); });
  return { open(t: StartTab = 'ready') { tab = t; win.open(); paint(); win.body.querySelector<HTMLElement>(t === 'helper' ? 'input' : '.mot')?.focus({ preventScroll: true }); } };
}
