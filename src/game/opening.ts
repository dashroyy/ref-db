// The opening: the film of a first visit, in a window of its own size. Under the picture stand the title of the part, one sentence, a bar with the five parts to jump to, Pause, and Skip from the first second. It ends on one button.
// A first visit ends on two: “First: how a motor works” (the six pictures of Guide, in which the player moves something) and “Design my first motor”. Nobody had been shown a motor burn before they were asked to judge one.
// With reduced motion nothing runs: the five parts stand as stills, and Next goes from one to the other. The film itself is scenes/open.ts.
//
//   makeOpening(closed)   open(first), on: is it on the screen?
import { h } from './dom.ts';
import { label } from './icons.ts';
import { makePlayer } from './scene.ts';
import { SAFETY } from '../lib/game/problem.ts';
import { PARTS, SECONDS, openScene } from './scenes/open.ts';
import { phone } from './size.ts';

/** `closed`: after the end, Skip or Escape. `first`: it was the film of a first visit. `works`: the player asked for “How a motor works” first. */
export function makeOpening(closed: (first: boolean, works: boolean) => void) {
  const still = matchMedia('(prefers-reduced-motion: reduce)'), sheet = h('div', { className: 'film-p' }), title = h('h2', { id: 'film-t' }), text = h('p', {}), run = h('button', { type: 'button', className: 'quiet' }), go = h('button', { type: 'button', id: 'b-film' }), how = h('button', { type: 'button', id: 'b-film-how', hidden: true }, h('span', {}, 'First: how a motor works'), h('small', {}, 'Six pictures, about 2 minutes'));
  const fills = PARTS.map(() => h('i')), parts = PARTS.map((q, i) => h('button', { type: 'button', title: `Go to: ${q.title}`, onclick: () => jump(i) }, h('span', {}, q.title), h('b', { 'aria-hidden': 'true' }, fills[i])));
  const safe = h('p', { className: 'film-safe', textContent: SAFETY }), box = h('dialog', { id: 'film', 'aria-labelledby': 'film-t' }, sheet, h('div', { className: 'film-b' }, h('div', { className: 'film-w', role: 'status' }, title, text), h('div', { className: 'film-k' }, run, how, go), h('div', { className: 'film-l', role: 'group', 'aria-label': 'Parts of the opening' }, ...parts), safe)); /* said once, on a first visit, in the window that is there anyway */ document.body.append(box);
  let play: ReturnType<typeof makePlayer> | null = null, part = -1, first = false, stopped = false, ended = false, toWorks = false;
  const end = (i: number) => PARTS[i + 1]?.at ?? SECONDS, last = PARTS.length - 1;
  const tell = (t: number) => {
    let i = last; while (i && t < PARTS[i].at) i--; fills.forEach((f, k) => { f.style.scale = `${still.matches ? (k <= i ? 1 : 0) : Math.min(1, Math.max(0, (t - PARTS[k].at) / (end(k) - PARTS[k].at)))} 1`; });
    if (i !== part) { part = i; title.textContent = PARTS[i].title; text.textContent = PARTS[i].say; parts.forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); } const over = still.matches ? i === last : t >= SECONDS; if (over !== ended) { ended = over; keys(); }
  };
  const keys = () => { how.hidden = !(ended && first); run.hidden = ended && first && !still.matches; /* the parts under the picture play any of it again */ run.className = still.matches && !ended ? 'main' : 'quiet'; label(go, ended ? (first ? 'Design my first motor' : 'Back to my motor') : 'Skip', ''); go.className = ended ? 'main' : ''; label(run, still.matches ? (ended ? 'From the start' : 'Next') : ended ? 'Watch it again' : stopped ? 'Go on' : 'Pause', still.matches ? '' : ended ? 'replay' : stopped ? 'play' : 'pause'); };
  const jump = (i: number) => { if (!play) return; if (still.matches) return play.seek(PARTS[i].still); play.seek(PARTS[i].at + 0.01); if (!stopped) play.play(); };
  run.onclick = () => { if (!play) return; if (still.matches) return jump(ended ? 0 : part + 1); if (ended) { stopped = false; play.seek(0); play.play(); } else { stopped = !stopped; if (stopped) play.stop(); else play.play(); } keys(); };
  const close = () => { if (box.open) box.close(); }; go.onclick = close; how.onclick = () => { toWorks = true; close(); };
  box.addEventListener('close', () => { play?.shut(); play = null; const w = toWorks; toWorks = false; closed(first, w); });
  box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'ArrowRight' && part < last) jump(part + 1); else if (e.key === 'ArrowLeft') jump(Math.max(0, part - 1)); else if (e.key === ' ' && e.target === box) { e.preventDefault(); run.click(); } });
  return {
    get on() { return box.open; },
    open(v = false) { first = v; safe.hidden = !v; stopped = ended = toWorks = false; part = -1; box.showModal(); play = makePlayer(sheet, openScene(phone()), { loop: false, on: tell }); if (still.matches) play.seek(PARTS[0].still); keys(); (still.matches ? run : go).focus({ preventScroll: true }); },
  };
}
