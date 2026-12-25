// The motor of the chief engineer, or of the other player of a duel (duel.ts), beside the player's own: the strip under the picture with what was decided otherwise, and the part of the batch report that leads there. The motor itself is drawn by beside.ts.
import { chiefFor, otherwise, sayOtherwise } from '../lib/game/chiefs.ts';
import { burnBackOf } from '../lib/game/contract.ts';
import type { Change } from '../lib/game/options.ts';
import { fire, frameAt, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import { overall } from '../lib/game/outline.ts';
import type { Over } from './beside.ts';
import { h } from './dom.ts';
import { px } from './size.ts';
import { firm } from './company.ts';
import { term } from './words.ts';

const NAME = 'Chief engineer';
/** Both motors in what differs between them, one row for each thing: the choices, and then the sizes. `whose`: the heads of the two columns. */
export function tables(you: MotorDesign, chief: MotorDesign, whose: () => [(Node | string)[], (Node | string)[]] = () => [firm().tag(), [NAME]]): Node[] {
  const q = otherwise(you, chief), row = (c: Change) => h('tr', {}, h('th', { scope: 'row' }, ...term(c.what)), h('td', {}, c.from), h('td', {}, c.to)), one = (title: string, all: Change[]) => (all.length ? [h('table', { className: 'otherwise' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, title), ...whose().map((w) => h('th', { scope: 'col' }, ...w)))), h('tbody', {}, ...all.map(row)))] : []);
  const all = [...one('Choices', q.choices), ...one('Sizes', q.sizes)]; return all.length ? all : [h('p', {}, 'Nothing: the two motors are the same.')];
}
/** For the page by the chief engineer in the batch report. `won`: the customer has taken this batch or one before it. */
export interface Lead { won: boolean; see(): void; compare(): void }
export function leadTo(you: MotorDesign, chief: MotorDesign, to: Lead): Node[] {
  if (!to.won) return [h('p', { className: 'hint' }, 'When the customer has taken your batch, you can open this motor beside yours, in 3D and in Compare.')];
  const button = (textContent: string, id: string, onclick: () => void) => h('button', { type: 'button', id, textContent, onclick });
  return [h('div', { className: 'checks shows' }, h('details', { open: true }, h('summary', {}, h('span', {}, 'What was decided otherwise'), h('span', { className: 'n' }, sayOtherwise(otherwise(you, chief)))), ...tables(you, chief))), h('div', { className: 'row acts' }, button('See both in 3D', 'b-both', to.see), button('Compare the numbers', 'b-both-n', to.compare))];
}

/** `now`: the motor on the bench. `here`: which job is open, so that the motor goes when another one comes. `set`: the motor for the picture, or null. `pin`: its firing for the plots. */
export interface ChiefHooks { now(): MotorDesign; here(): string; done(): readonly { code: string }[]; bench(): void; set(d: MotorDesign | null): void; burn(y: number, burning: number, webs?: ArrayLike<number>): void; pin(p: { name: string; f: Firing } | null, old: { name: string; f: Firing } | null): void; moved(): void }
/** Whose motor stands there. `code`: the contract, for the chief engineer. `about`: what it is, in the head of the strip. `compare`: what the button opens. */
export interface Other { name: string; d: MotorDesign; code: string; head: string; about: string; button: string; compare(): void }
export function makeChiefSide(box: HTMLDetailsElement, names: HTMLElement, hooks: ChiefHooks & { compare(code: string): void }) {
  let chief: Other | null = null, at = '', of: MotorDesign | null = null, line: { name: string; f: Firing } | null = null, wide = [0, 0]; const whose = (): [(Node | string)[], (Node | string)[]] => [firm().tag(), [h('bdi', {}, chief!.name)]], tags = [NAME, 'Yours'].map((t) => names.appendChild(h('span', { className: 'whose', hidden: true }, t)));
  const paint = () => {
    if (!chief || of === hooks.now()) return; of = hooks.now(); const c = chief, q = otherwise(of, c.d), key = (textContent: string, title: string, onclick: () => void) => h('button', { type: 'button', textContent, title, onclick });
    box.replaceChildren(h('summary', {}, `${c.head} `, h('small', {}, `${c.about}: ${sayOtherwise(q)}`)), h('div', { className: 'in' }, ...tables(of, c.d, whose), h('div', { className: 'row' }, key(c.button, 'Results, choices and sizes of both motors', c.compare), key('Take it away', 'Show only your motor again', close))));
  };
  const close = () => { if (!chief) return; const had = box.contains(document.activeElement); chief = of = null; box.hidden = true; box.replaceChildren(); hooks.set(null); hooks.pin(null, line); line = null; hooks.moved(); if (had) document.getElementById('view')?.focus({ preventScroll: true }); };
  const stand = (c: Other) => { if (chief) close(); hooks.bench(); chief = c; at = hooks.here(); line = { name: c.name, f: fire(c.d, { tempC: 20, holds: true }, burnBackOf(c.d)) }; box.hidden = false; box.open = true; hooks.set(c.d); hooks.pin(line, null); paint(); hooks.moved(); box.querySelector('summary')!.focus({ preventScroll: true }); };
  return {
    /** Stand it beside the motor on the bench. */ stand,
    /** That of the chief engineer. Without a delivery for that contract nothing happens. */
    open(code: string) { const c = chiefFor(code, hooks.done()); if (!c) return; stand({ name: NAME, d: c.d, code: c.code, head: 'Decided otherwise by the chief engineer', about: `contract ${c.no}, ${c.name}`, button: 'Compare the numbers', compare: () => hooks.compare(c.code) }); },
    /** The picture shows both motors now, or it does not: the strip goes with them, and comes back with them. */
    show(v: boolean) { box.hidden = !v || !chief; }, close, get on() { return !!chief; }, get code() { return chief?.code ?? ''; },
    /** The motor on the bench has changed, or another job has come: then the second motor goes. */
    changed() { if (chief && hooks.here() !== at) close(); paint(); },
    /** The same moment of its own firing. */
    tick(t: number) { if (!line) return; const f = line.f, on = t < f.burnTime, g = frameAt(f, Math.min(t, f.burnTime - 1e-6)); hooks.burn(t > 0 ? g.y + (on ? 0 : 1) : 0, on && t > 0 ? 1 : 0, t > 0 ? g.webs : undefined); },
    /** The names of the two motors and how large each is, over the front end of it and mostly in front of it, where the picture is empty. `to` gives a point of the picture, px. */
    label(over: Over | null, x0: number, r: number, to: (x: number, y: number) => [number, number]) { tags.forEach((e, i) => { if (e.hidden !== !over) e.hidden = !over; if (!over || !chief) return; const o = overall(i ? hooks.now() : chief.d), t = `${i ? 'Yours' : chief.name}, ⌀ ${Math.round(i ? hooks.now().caseOd : chief.d.caseOd)} × ${Math.round(o.length).toLocaleString('en-GB')} mm`; if (e.textContent !== t) { e.textContent = t; wide[i] = e.offsetWidth; } const [x, y] = i ? to(x0, r) : to(over.x0, over.y + over.r); e.style.transform = `translate(${Math.max(px(12), x - wide[i] + px(30)).toFixed(1)}px, ${(y - px(24)).toFixed(1)}px)`; }); },
  };
}
