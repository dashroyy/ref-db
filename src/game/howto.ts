// Guide: a book of moving pictures. At the left the chapters in three groups, at the right the chosen one: its picture, two sentences and the way there. The first chapter, "How a motor works", has six pictures
// in which the player moves something (works.ts). On a phone the chapters are cards, each with its picture. The words are HOWTO in src/lib/game/begin.ts, the pictures scenes/how.ts.
import { GROUPS, HOWTO, forTouch, type More, type Way } from '../lib/game/begin.ts';
import { LESSONS } from '../lib/game/lessons.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';
import { makeWindow } from './report.ts';
import { makePlayer, type Scene } from './scene.ts';
import { sceneFor } from './scenes/how.ts';
import { phone } from './size.ts';
import { makeWorks } from './works.ts';

/** Shows where something is: a blue line round it for a moment. */
export function point(e: Element | null | undefined) { if (!e) return; e.classList.remove('here'); void (e as HTMLElement).offsetWidth; /* so that it starts again */ e.classList.add('here'); setTimeout(() => e.classList.remove('here'), 1800); }

type Chapter = (typeof HOWTO)[number];
export interface HowtoHooks { site: string; /** Opens a lesson by its key. */ lesson(key: string): void }
/** `go`: brings the player to the place, when the window is shut. */
export function makeHowto(go: (way: Way) => void, hooks: HowtoHooks) {
  document.body.append(h('dialog', { id: 'howto', className: 'win' })); const win = makeWindow('howto', 'Guide'), calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = () => matchMedia('(pointer: coarse)').matches || phone();
  let now: Way = 'works', wide = true, inWorks = false, open: { shut(): void }[] = []; const leave = (way: Way) => { win.close(); go(way); }, says = (q: Chapter) => (touch() ? forTouch(q.how, phone()) : q.how), of = (way: Way) => HOWTO.find((q) => q.way === way)!;
  const deeper = (m: More | undefined): (Node | string)[] => { const l = m?.lesson ? LESSONS.find((q) => q.key === m.lesson) : null; return m ? ['Go deeper: ', ...(l ? [h('button', { type: 'button', className: 'textual', onclick: () => { win.close(); hooks.lesson(l.key); } }, `the lesson “${l.title}”`)] : []), ...(l && m.page ? [' or '] : []), ...(m.page ? [h('a', { href: `${hooks.site}${m.page[0]}/`, target: '_blank', rel: 'noopener' }, `the page “${m.page[1]}”`)] : [])] : []; };
  /** A picture with its own pause. */
  const picture = (s: Scene, loop = true) => {
    const box = h('div', { className: 'bk-pic' }), p = makePlayer(box, s, { loop }), stop = h('button', { type: 'button', className: 'bk-stop' }); let off = false; const tell = () => { stop.hidden = calm.matches; stop.replaceChildren(icon(off ? 'play' : 'pause'), ...(phone() ? [] : [off ? 'Play' : 'Pause'])); stop.setAttribute('aria-label', off ? 'Play the picture' : 'Pause the picture'); };
    stop.onclick = () => { off = !off; if (off) p.stop(); else p.play(); tell(); }; tell(); return { box, stop, player: p, set(q: Scene) { p.set(q); if (off) { off = false; p.play(); } tell(); }, shut: () => p.shut() };
  };
  const works = () => makeWorks({ bench: () => leave('works'), deeper: (m) => deeper(m) }); let six: ReturnType<typeof works> | null = null, view: ReturnType<typeof picture> | null = null;
  const seek = h('input', { type: 'text', id: 'bk-find', placeholder: 'Find a chapter', autocomplete: 'off', spellcheck: false, 'aria-label': 'Find a chapter' }), list = h('nav', { className: 'bk-n', 'aria-label': 'Chapters' }), page = h('div', { className: 'bk-r' }), left = h('div', { className: 'bk-l' }, seek, list), book = h('div', { className: 'bk' });
  const hits = () => { const all = seek.value.toLowerCase().split(/\s+/).filter(Boolean); return HOWTO.filter((q) => { const s = `${q.want} ${q.how} ${q.also ?? ''} ${GROUPS[q.group]}`.toLowerCase(); return all.every((w) => s.includes(w)); }); };
  const none = () => h('p', { className: 'hint' }, 'No chapter by that name. A size or a choice is found with the box over the picture.');

  // ---- on a wide page: the list and the chosen chapter ----
  const shown = (way: Way) => {
    if (way === now && page.childElementCount) return; now = way; const q = of(way); for (const b of list.querySelectorAll<HTMLElement>('[data-way]')) { if (b.dataset.way === way) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
    if (way === 'works') { view?.player.stop(); six ??= works(); page.replaceChildren(six.box); six.play(); return; }
    six?.stop(); const s = sceneFor(way); if (!view) view = picture(s); else view.set(s);
    page.replaceChildren(h('section', { className: 'wk', 'aria-labelledby': 'bk-t' }, h('div', { className: 'bk-h' }, h('h3', { id: 'bk-t' }, q.want), h('p', { className: 'wk-w' }, says(q))), h('div', { className: 'bk-pw' }, view.box), h('p', { className: 'hint bk-more' }, ...deeper(q.more)), h('div', { className: 'bk-foot' }, view.stop, h('button', { type: 'button', className: 'main', 'data-take': way, textContent: way === 'tour' ? 'Start the tour' : 'Take me there', onclick: () => leave(way) })))); view.player.play();
  };
  const fill = () => { const all = hits(); list.replaceChildren(...(all.length ? GROUPS.flatMap((name, i) => { const some = all.filter((q) => q.group === i); return some.length ? [h('h3', {}, name), h('ul', {}, ...some.map((q) => h('li', {}, h('button', { type: 'button', 'data-way': q.way, ...(q.way === now ? { 'aria-current': 'true' } : {}), onclick: () => shown(q.way), onfocus: () => shown(q.way) }, q.want))))] : []; }) : [none()])); };
  // Resting on a name shows its picture at once. On the way to the picture the pointer crosses other names: moving to the right is not resting
  let rest = 0, was: PointerEvent | null = null; list.addEventListener('pointermove', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-way]'), aside = !!was && e.clientX - was.clientX > Math.abs(e.clientY - was.clientY); was = e; clearTimeout(rest); if (e.pointerType !== 'mouse' || !b) return; rest = window.setTimeout(() => shown(b.dataset.way as Way), aside ? 220 : 60); }); list.addEventListener('pointerleave', () => { clearTimeout(rest); was = null; });
  left.addEventListener('keydown', (e) => { const all = [...list.querySelectorAll<HTMLElement>('[data-way]')], i = all.indexOf(document.activeElement as HTMLElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key]; if (!all.length || to === undefined || (i < 0 && e.key !== 'ArrowDown')) return; e.preventDefault(); if (to < 0) seek.focus(); else all[Math.min(all.length - 1, to)].focus(); });
  seek.oninput = () => { if (!wide) return cards(); fill(); const all = hits(); if (all.length && !all.some((q) => q.way === now)) shown(all[0].way); }; seek.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); list.querySelector<HTMLElement>('[data-way]')?.focus(); } else if (e.key === 'Escape' && seek.value) { e.preventDefault(); e.stopPropagation(); seek.value = ''; seek.oninput!(e); } };

  // ---- on a phone: cards ----
  const drop = () => { for (const o of open) o.shut(); open = []; }, near = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { near.unobserve(e.target); const box = e.target as HTMLElement, p = picture(sceneFor(box.dataset.pic as Way)); box.parentElement!.querySelector('.bk-act')!.append(p.stop); box.replaceWith(p.box); open.push(p); } }, { rootMargin: '240px' });
  const cards = () => { drop(); const all = hits(); list.replaceChildren(...(all.length ? GROUPS.flatMap((name, i) => { const some = all.filter((q) => q.group === i); return some.length ? [h('h3', {}, name), ...some.map((q) => { const box = h('div', { className: 'bk-pic', 'data-pic': q.way }); near.observe(box); return h('article', { className: 'bk-c' }, box, h('h4', {}, q.want), h('p', {}, says(q)), h('p', { className: 'hint bk-more' }, ...deeper(q.more)), h('div', { className: 'bk-act' }, h('button', { type: 'button', className: q.way === 'works' ? 'main' : '', 'data-take': q.way, onclick: () => (q.way === 'works' ? inside(true) : leave(q.way)) }, q.way === 'works' ? 'Open the six pictures' : q.way === 'tour' ? 'Start the tour' : 'Take me there'))); })] : []; }) : [none()])); };
  /** The first chapter fills a phone, with a way back to the cards. */
  const inside = (on: boolean) => { inWorks = on; if (on) { drop(); six ??= works(); page.replaceChildren(h('button', { type: 'button', className: 'textual bk-back', onclick: () => inside(false) }, 'All chapters'), six.box); six.play(); book.replaceChildren(page); } else { six?.stop(); page.replaceChildren(); book.replaceChildren(left); cards(); } book.scrollTop = win.body.scrollTop = 0; (on ? page.querySelector<HTMLElement>('.bk-back') : list.querySelector<HTMLElement>('[data-take]'))?.focus({ preventScroll: true }); };

  const paint = () => { wide = !phone(); drop(); if (wide) { book.replaceChildren(left, page); page.replaceChildren(); fill(); shown(now); } else inside(inWorks); }; win.body.append(book);
  addEventListener('resize', () => { if (win.box.open && wide === phone()) paint(); }); win.box.addEventListener('close', () => { drop(); view?.player.stop(); six?.stop(); });
  return { box: win.box, get works() { return six; }, get view() { return view; }, open(at?: Way) { if (at) { now = at; inWorks = at === 'works' && phone(); page.replaceChildren(); } if (seek.value) seek.value = ''; page.replaceChildren(); paint(); win.open(); if (wide) list.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true }); } };
}
