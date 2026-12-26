// "How a motor works": six pictures, one after the other, each with one thing to move. The pictures are in scenes/works.ts and their numbers in src/lib/game/works.ts. This is the frame round them: the
// steps, the slider or the choices, what it comes to in words, pause, and the way on. Until the player takes the one thing it moves by itself. Everything that a pointer does in the picture can be done with the
// slider or the buttons under it, so the canvas takes no focus. With reduced motion nothing moves but what the player moves.
import { SHOWN, doesOf } from '../lib/game/works.ts';
import { W, makePlayer, type Scene } from './scene.ts';
import { WORKS, type Held, type Work } from './scenes/works.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';

export interface WorksHooks { /** To the bench, from the last step. */ bench(): void; /** What goes deeper: a lesson, or a page of the website. */ deeper(m: Work['more']): (Node | string)[] }

export function makeWorks(hooks: WorksHooks) {
  let at = 0, work = WORKS[0], v = 0, soft = 0, since = 0, last = 0, from = 0, free = false, held = false, over = false, quiet = true, stopped = false, mem: Record<string, number> = {}; const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const steps = h('div', { className: 'seg wk-s', role: 'group', 'aria-label': 'The six steps' }), title = h('h3', { id: 'wk-t' }), words = h('p', { className: 'wk-w' }), pic = h('div', { className: 'bk-pic' }), move = h('div', { className: 'wk-m' }), read = h('p', { className: 'wk-r' }), deep = h('p', { className: 'hint bk-more' }), foot = h('div', { className: 'bk-foot' });
  const stop = h('button', { type: 'button', className: 'bk-stop', onclick: () => { stopped = !stopped; if (stopped) player.stop(); else { if (quiet) { since = player.t; mem = {}; if (free) from = player.t; } quiet = false; player.play(); } tell(); } }), box = h('section', { className: 'wk', 'aria-labelledby': 'wk-t' }, steps, h('div', { className: 'bk-h' }, title, words), h('div', { className: 'bk-pw' }, pic), move, read, deep, foot);
  const alone = h('button', { type: 'button', className: 'textual', textContent: 'Let it run by itself', onclick: () => { free = true; alone.hidden = true; from = player.t; stop.focus({ preventScroll: true }); } });
  const still = () => stopped || calm.matches, tell = () => { stop.replaceChildren(icon(stopped ? 'play' : 'pause'), stopped ? 'Play' : 'Pause'); stop.setAttribute('aria-label', stopped ? 'Play the picture' : 'Pause the picture'); stop.hidden = calm.matches; };
  const state = (t: number): Held => ({ v, soft, since: quiet ? Infinity : Math.max(0, t - since), held, mem });
  const scene: Scene = { key: 'works', seconds: 3600, still: 0, alt: '', draw(p) {
    const dt = Math.max(0, Math.min(0.2, p.t - last)); last = p.t; if (free && !quiet && over) from += dt; /* it waits while the pointer is on it, so that what is pressed is what was seen */ else if (free && !quiet) { const was = v; v = work.self(p.t - from); if (v !== was) { if (work.picks || Math.abs(v - was) > work.step * 3) since = p.t; show(); } } soft = quiet ? v : soft + (v - soft) * (1 - Math.exp(-dt / 0.28)); work.draw(p, state(p.t));
  } };
  const player = makePlayer(pic, scene);
  /** The control and the line under the picture say what the picture shows. */
  const show = () => {
    const slide = move.querySelector<HTMLInputElement>('input'), of = work.picks ? '' : work.unit ? `${v.toFixed(1)} ${work.unit}` : ''; if (slide) { slide.value = String(v); slide.style.setProperty('--at', `${(100 * (v - work.from)) / (work.to - work.from)}%`); slide.setAttribute('aria-valuetext', `${of ? `${of}. ` : ''}${work.read(v)}`); move.querySelector('output')!.textContent = of; }
    for (const b of move.querySelectorAll<HTMLElement>('[data-v]')) b.setAttribute('aria-pressed', String(+b.dataset.v! === v));
    const say = work.key === 'parts' ? (v < 0 ? '' : `${SHOWN[v][1]}. ${doesOf(SHOWN[v][0])}`) : work.read(v); if (read.textContent !== say) read.replaceChildren(...(work.key === 'parts' && v >= 0 ? [h('b', {}, `${SHOWN[v][1]}.`), ` ${doesOf(SHOWN[v][0])}`] : [say || '\u00a0']));
  };
  const take = (n: number) => { free = false; alone.hidden = still(); const to = Math.min(work.to, Math.max(work.from, n)); if (to === v) { player.seek(player.t); return; } v = to; if (still()) quiet = true; if (work.picks || !held) since = player.t; if (quiet) soft = v; read.setAttribute('role', 'status'); show(); player.seek(player.t); };
  const go = (n: number, focus = false) => {
    at = Math.min(WORKS.length - 1, Math.max(0, n)); work = WORKS[at]; free = true; quiet = still(); mem = {}; v = soft = quiet ? work.start : work.self(0); from = since = last = player.t; read.removeAttribute('role'); player.canvas.setAttribute('aria-label', work.alt); player.canvas.style.touchAction = 'pan-y'; title.textContent = work.title; words.textContent = work.words; tell();
    steps.replaceChildren(...WORKS.map((w, i) => h('button', { type: 'button', 'aria-pressed': String(i === at), onclick: () => go(i, true) }, h('span', { 'aria-hidden': 'true' }, `${i + 1}`), ` ${w.tab}`)));
    move.replaceChildren(...(work.picks ? [h('div', { className: 'seg wk-p', role: 'group', 'aria-label': work.label }, ...work.picks.map((name, i) => h('button', { type: 'button', 'data-v': String(work.from + i), textContent: name, onclick: () => take(work.from + i) })))]
      : [h('label', { htmlFor: 'wk-v' }, work.label), h('input', { type: 'range', id: 'wk-v', min: String(work.from), max: String(work.to), step: String(work.step), oninput: (e: Event) => take(+(e.target as HTMLInputElement).value) }), h('output')]));
    alone.hidden = true; move.append(alone, stop); deep.replaceChildren(...hooks.deeper(work.more)); const end = at === WORKS.length - 1;
    foot.replaceChildren(h('span', { className: 'n' }, `${at + 1} of ${WORKS.length}`), ...(at ? [h('button', { type: 'button', textContent: 'Back', onclick: () => go(at - 1, true) })] : []), end ? h('button', { type: 'button', className: 'main', textContent: 'Now do it yourself', onclick: hooks.bench }) : h('button', { type: 'button', className: 'main', textContent: `Next: ${WORKS[at + 1].tab[0].toLowerCase()}${WORKS[at + 1].tab.slice(1)}`, onclick: () => go(at + 1, true) }));
    show(); player.seek(player.t); if (focus) foot.querySelector<HTMLElement>('.main')!.focus({ preventScroll: true });
  };
  // the picture itself can be taken with the pointer
  const c = player.canvas, place = (e: PointerEvent): [number, number] => { const r = c.getBoundingClientRect(), k = W / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; }; let down: [number, number] | null = null, hit: number | null = null;
  c.addEventListener('pointerdown', (e) => { if (e.button) return; const q = place(e); down = q; hit = null; if (work.picks) { hit = work.pull?.(q[0], q[1], state(player.t), q) ?? null; return; } const n = work.pull?.(q[0], q[1], state(player.t), q); if (n === null || n === undefined) { down = null; return; } held = true; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing'; take(n); });
  c.addEventListener('pointermove', (e) => { const q = place(e); if (held && down) { const n = work.pull!(q[0], q[1], state(player.t), down); if (n !== null) take(n); return; } const n = work.pull?.(q[0], q[1], state(player.t), q); over = e.pointerType === 'mouse' && n !== null && n !== undefined; c.style.cursor = n === null || n === undefined || (work.picks && n < 0) ? '' : work.picks ? 'pointer' : 'grab'; });
  const up = (e: PointerEvent) => { if (work.picks && down && hit !== null && e.type === 'pointerup') { const q = place(e); if (Math.hypot(q[0] - down[0], q[1] - down[1]) <= 6) take(!free && hit === v ? work.from : hit); /* what it was pressed on, as it was drawn then. A second press lets go of it */ } down = null; if (held) { held = false; c.style.cursor = 'grab'; player.seek(player.t); } };
  c.addEventListener('pointerleave', () => { over = false; }); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); calm.addEventListener('change', () => go(at)); go(0);
  return { box, go, get step() { return at; }, get v() { return v; }, get free() { return free; }, player, stop() { player.stop(); }, play() { if (!stopped) player.play(); } };
}
