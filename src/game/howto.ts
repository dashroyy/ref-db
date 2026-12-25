// Guide: a short list of how to do the usual things. Each row is a button that goes to the place, and the tour of the screen is the last of them. The words are in src/lib/game/begin.ts.
import { HOWTO, forTouch, type Way } from '../lib/game/begin.ts';
import { h } from './dom.ts';
import { makeWindow } from './report.ts';
import { phone } from './size.ts';

/** Shows where something is: a blue line round it for a moment. */
export function point(e: Element | null | undefined) { if (!e) return; e.classList.remove('here'); void (e as HTMLElement).offsetWidth; /* so that it starts again */ e.classList.add('here'); setTimeout(() => e.classList.remove('here'), 1800); }

/** `go`: brings the player to the place, when the window is shut. */
export function makeHowto(go: (way: Way) => void) {
  document.body.append(h('dialog', { id: 'howto', className: 'win' })); const win = makeWindow('howto', 'Guide');
  const paint = () => { const touch = matchMedia('(pointer: coarse)').matches || phone(); win.body.replaceChildren(h('p', {}, 'What do you want to do? Each line takes you there.'), h('ul', { className: 'lessons ways' }, ...HOWTO.map((q) => h('li', {}, h('button', { type: 'button', 'data-way': q.way, onclick: () => { win.close(); go(q.way); } }, h('span', {}, q.want, h('small', {}, touch ? forTouch(q.how, phone()) : q.how)), h('b', { 'aria-hidden': 'true' }, q.way === 'tour' ? 'Start it' : 'Go there')))))); };
  return { box: win.box, open() { paint(); win.open(); win.body.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }); } };
}
