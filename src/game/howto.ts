// Guide: a book of moving pictures. At the left the chapters in three groups, at the right the chosen one: its picture, two sentences and the way there. The first chapter, "How a motor works", has six pictures
// in which the player moves something (works.ts). On a phone the chapters are cards, each with its picture. The words are HOWTO in src/lib/game/begin.ts, the pictures scenes/how.ts.
// The box over the chapters finds the words of the game and the units too (src/lib/game/glossary.ts): what the word means, its picture (scenes/howwords.ts) and the way to its place.
// Where the player is brought, a line of the page may say what can be done there now (src/lib/game/ends.ts): the note goes with the next press.
import { GROUPS, HOWTO, forTouch, type More, type Way } from '../lib/game/begin.ts';
import { endOf, type Stand } from '../lib/game/ends.ts';
import { lookFor } from '../lib/game/asking.ts';
import { glossary, type Word } from '../lib/game/glossary.ts';
import { LESSONS } from '../lib/game/lessons.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';
import { makeWindow } from './report.ts';
import { makePlayer, type Scene } from './scene.ts';
import { sceneFor } from './scenes/how.ts';
import { pictureOf } from './scenes/howwords.ts';
import { phone } from './size.ts';
import { rich } from './words.ts';
import { makeWorks } from './works.ts';

/** Shows where something is: a blue line round it for a moment. */
export function point(e: Element | null | undefined) { if (!e) return; e.classList.remove('here'); void (e as HTMLElement).offsetWidth; /* so that it starts again */ e.classList.add('here'); setTimeout(() => e.classList.remove('here'), 1800); }

type Chapter = (typeof HOWTO)[number];
export interface HowtoHooks { site: string; /** Opens a lesson by its key. */ lesson(key: string): void; /** How the game stands. */ now(): Stand; /** To a part, a choice or a size. */ place(hit: NonNullable<Word['place']['hit']>): void; /** Opens a page of the window Contracts. */ tab?(page: NonNullable<Word['place']['tab']>): void }
/** `go`: brings the player to the place, when the window is shut. */
export function makeHowto(go: (way: Way) => void, hooks: HowtoHooks) {
  document.body.append(h('dialog', { id: 'howto', className: 'win' })); const win = makeWindow('howto', 'Guide'), calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = () => matchMedia('(pointer: coarse)').matches || phone();
  /** The key of what is open: a chapter by its way, a word as w:Name. */
  let now = 'works', wide = true, inWorks = false, open: { shut(): void }[] = []; const leave = (way: Way) => { win.close(); go(way); const e = endOf(way, hooks.now()); if (e) arrive(e.at, e.say, e.open); }, says = (q: Chapter) => (touch() ? forTouch(q.how, phone()) : q.how), of = (way: string) => HOWTO.find((q) => q.way === way), wordOf = (key: string) => glossary().find((w) => `w:${w.name}` === key)!, sceneOf = (key: string) => (of(key) ? sceneFor(key as Way) : pictureOf(wordOf(key).pic));

  // ---- the note at the place ----
  const text = h('p', {}), note = h('div', { id: 'arrived', role: 'status', hidden: true }, text, h('button', { type: 'button', textContent: 'Close', onclick: () => hush() })); document.body.append(note); let place: HTMLElement | null = null, timer = 0;
  const hush = () => { clearInterval(timer); place = null; note.hidden = true; }, seen = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.getClientRects().length) ?? null;
  /** Beside its place: at the right, at the left, or under it when it lies at the top. On a phone over the buttons at the foot, as the styles have it. */
  const stand = () => {
    const r = place?.getClientRects().length ? place.getBoundingClientRect() : null; if (!r || document.querySelector('dialog[open], #guide:not([hidden])')) return hush(); if (phone()) { const act = [...document.querySelectorAll<HTMLElement>('.left .act')].find((e) => e.getClientRects().length); note.style.left = note.style.top = ''; note.style.bottom = `${act && getComputedStyle(act).position !== 'static' ? Math.max(0, innerHeight - act.getBoundingClientRect().top) : 0}px`; return; }
    note.style.bottom = ''; const w = note.offsetWidth, t = note.offsetHeight, low = r.top < 90 && r.height < 90, right = low || r.right + 10 + w < innerWidth; note.dataset.side = right ? 'right' : 'left'; note.style.left = `${low ? Math.max(8, Math.min(innerWidth - w - 8, r.left)) : right ? r.right + 10 : Math.max(8, r.left - 10 - w)}px`; note.style.top = `${low ? r.bottom + 8 : Math.max(8, Math.min(innerHeight - t - 8, r.top))}px`;
  };
  /** Says something at the first of these places that is on the page, and marks it. */
  function arrive(at: (string | HTMLElement)[], say: string, unfold?: string) {
    hush(); if (unfold) seen(unfold)?.click(); const e = at.map((q) => (typeof q === 'string' ? seen(q) : q)).find(Boolean); if (!e) return; e.scrollIntoView({ block: phone() ? 'center' : 'nearest' }); const to = e.matches('button, summary, input, select, a') ? e : (e.querySelector<HTMLElement>('input:not([disabled]), select') ?? e.querySelector<HTMLElement>('button:not([disabled]), summary')); if (!phone() || to === e) to?.focus({ preventScroll: true }); for (const o of document.querySelectorAll('.here')) o.classList.remove('here'); point(e); if (!say || !(document.getElementById('once')?.hidden ?? true)) return; // one voice at a time
    place = e; text.textContent = say; note.hidden = false; stand(); timer = window.setInterval(stand, 250);
  }
  addEventListener('resize', () => { if (place) stand(); }); addEventListener('pointerdown', (e) => { if (place && !note.contains(e.target as Node)) hush(); }, true); addEventListener('keydown', (e) => { if (place && !note.contains(e.target as Node) && ['Escape', 'Enter', ' '].includes(e.key)) hush(); }, true);
  /** To the place of a word. Not every motor has every row: then the note says so. */
  const visit = (w: Word) => {
    if (w.place.tab && hooks.tab) { win.close(); return hooks.tab(w.place.tab); } if (w.place.ask) { win.close(); return void document.dispatchEvent(new CustomEvent(w.place.ask)); } // a thing that the page opens when asked, such as Settings with “Save a copy” // a word of the game round the bench: its page of Contracts
    win.close(); const { hit, way, at } = w.place, there = `${w.name}: ${w.place.text[0].toLowerCase()}${w.place.text.slice(1)}.`; if (way) { go(way); return document.querySelector('dialog[open]') ? undefined : arrive([...(at ? [at] : []), ...(endOf(way, hooks.now())?.at ?? ['#card'])], there); } if (at) { go(at.startsWith('#card') ? 'order' : 'works'); return arrive([at], ''); } if (!hit) return; go('works'); /* the bench, without an open list over its rows */ hooks.place(hit);
    const row = hit.size ? (document.getElementById(`f-${hit.size}`)?.closest<HTMLElement>('.field') ?? [...document.querySelectorAll<HTMLElement>('#props .field')].find((e) => e.textContent!.startsWith(w.name))) : null, fold = row?.closest('details'); if (fold) fold.open = true;
    if (row) return arrive([row], row.querySelector('input, select') ? '' : `${w.name}: a contract fixes this number. In the sandbox you can change it.`); if (!hit.size && (!hit.choice || document.body.dataset.pick === hit.choice)) return hit.choice || hit.draw ? undefined : arrive(['#props'], '');
    if (hit.part === 'charge') { hooks.place({ part: 'charge', choice: 'port' }); return arrive(['#pick', '#props'], `${w.name}: this motor has no such row. Another shape of the port brings it.`); } arrive(['#props'], `${w.name}: this motor has no such row now. It comes with another choice among these rows.`);
  };
  const deeper = (m: More | undefined): (Node | string)[] => { const l = m?.lesson ? LESSONS.find((q) => q.key === m.lesson) : null; return m ? ['Go deeper: ', ...(l ? [h('button', { type: 'button', className: 'textual', onclick: () => { win.close(); hooks.lesson(l.key); } }, `the lesson “${l.title}”`)] : []), ...(l && m.page ? [' or '] : []), ...(m.page ? [h('a', { href: `${hooks.site}${m.page[0]}/`, target: '_blank', rel: 'noopener' }, `the page “${m.page[1]}”`)] : [])] : []; };
  /** A picture with its own pause. */
  const picture = (s: Scene, loop = true) => {
    const box = h('div', { className: 'bk-pic' }), p = makePlayer(box, s, { loop }), stop = h('button', { type: 'button', className: 'bk-stop' }); let off = false; const tell = () => { stop.hidden = calm.matches; stop.replaceChildren(icon(off ? 'play' : 'pause'), ...(phone() ? [] : [off ? 'Play' : 'Pause'])); stop.setAttribute('aria-label', off ? 'Play the picture' : 'Pause the picture'); };
    stop.onclick = () => { off = !off; if (off) p.stop(); else p.play(); tell(); }; tell(); return { box, stop, player: p, set(q: Scene) { p.set(q); if (off) { off = false; p.play(); } tell(); }, shut: () => p.shut() };
  };
  const works = () => makeWorks({ bench: () => leave('works'), deeper: (m) => deeper(m) }); let six: ReturnType<typeof works> | null = null, view: ReturnType<typeof picture> | null = null;
  const seek = h('input', { type: 'text', id: 'bk-find', placeholder: 'Find a chapter, a word or a unit', autocomplete: 'off', spellcheck: false, 'aria-label': 'Find a chapter, a word or a unit' }), list = h('nav', { className: 'bk-n', 'aria-label': 'Chapters and words' }), page = h('div', { className: 'bk-r' }), left = h('div', { className: 'bk-l' }, seek, list), book = h('div', { className: 'bk' });
  /** What the list shows, group by group: the chapters in their three groups, or what was found, the better kind first. */
  const groups = (): { name: string; keys: string[] }[] => {
    if (!seek.value.trim()) return GROUPS.map((name, i) => ({ name, keys: HOWTO.filter((q) => q.group === i).map((q) => q.way) })); const f = lookFor(seek.value), all = [{ name: 'Words', keys: f.words.map((w) => `w:${w.name}`) }, { name: 'Chapters', keys: f.ways as string[] }]; return (f.word ? all : all.reverse()).filter((g) => g.keys.length);
  };
  const none = () => h('p', { className: 'hint' }, 'No chapter and no word by that name.'), LOST: Way[] = ['works', 'path'];
  /** Nothing was found: the words that are spelt nearly so, and where somebody can start who does not know the word. */
  const instead = () => {
    const near = lookFor(seek.value).near, ask = (s: string) => { seek.value = s; seek.oninput!(new Event('input')); seek.focus({ preventScroll: true }); }, choose = (key: Way) => { seek.value = ''; seek.oninput!(new Event('input')); if (!wide) return key === 'works' ? inside(true) : leave(key); shown(key); list.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true }); };
    return h('section', { className: 'wk bk-none', 'aria-labelledby': 'bk-t' }, h('div', { className: 'bk-h', role: 'status' }, h('h3', { id: 'bk-t' }, `Nothing found for “${seek.value.trim()}”`), ...(near.length ? [h('p', { className: 'wk-w' }, 'Did you mean ', ...near.flatMap((s, i) => [i ? (i === near.length - 1 ? ' or ' : ', ') : '', h('button', { type: 'button', className: 'textual', 'data-near': s, onclick: () => ask(s) }, s)]), '?')] : [])),
      h('p', {}, near.length ? 'Or start with one of these:' : 'Try one word for it, or start with one of these:'), h('div', { className: 'row' }, ...LOST.map((key) => h('button', { type: 'button', 'data-lost': key, onclick: () => choose(key) }, of(key)!.want))), h('p', { className: 'hint' }, 'A size or a choice is also found with the box over the picture.'));
  }, nameOf = (key: string) => of(key)?.want ?? wordOf(key).name;
  /** What stands on the page of a word: its meaning, and where it is in the game. */
  const means = (w: Word) => [...(w.long ? [`In full: ${w.long}. `] : []), ...rich(w.say)], stands = (w: Word): (Node | string)[] => { const i = /^(six:|part:)/.test(w.pic) ? (w.pic.startsWith('part:') ? 0 : +w.pic.slice(4)) : -1; return [`You find it ${w.place.text[0].toLowerCase()}${w.place.text.slice(1)}.`, ...(w.read ? [' On the website: ', h('a', { href: `${hooks.site}${w.read[0]}`, target: '_blank', rel: 'noopener' }, w.read[1]), '.'] : []), ...(i < 0 ? [] : [' ', h('button', { type: 'button', className: 'textual', onclick: () => { seek.value = ''; now = 'works'; inWorks = phone(); page.replaceChildren(); paint(); six!.go(i, true); } }, 'Move this picture yourself')])]; };

  // ---- on a wide page: the list and the chosen chapter ----
  const shown = (key: string) => {
    if (!key) { now = ''; six?.stop(); view?.player.stop(); page.replaceChildren(instead()); return; } // an old page would look like the answer
    if (key === now && page.childElementCount) return; now = key; const q = of(key), w = q ? null : wordOf(key), way = key as Way; for (const b of list.querySelectorAll<HTMLElement>('[data-way]')) { if (b.dataset.way === key) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
    if (way === 'works') { view?.player.stop(); six ??= works(); page.replaceChildren(six.box); six.play(); return; }
    six?.stop(); const s = sceneOf(key); if (!view) view = picture(s); else view.set(s);
    page.replaceChildren(h('section', { className: 'wk', 'aria-labelledby': 'bk-t' }, h('div', { className: 'bk-h' }, h('h3', { id: 'bk-t' }, nameOf(key)), h('p', { className: 'wk-w' }, ...(w ? means(w) : [says(q!)]))), h('div', { className: 'bk-pw' }, view.box), h('p', { className: 'hint bk-more' }, ...(w ? stands(w) : deeper(q!.more))), h('div', { className: 'bk-foot' }, view.stop, h('button', { type: 'button', className: 'main', 'data-take': key, textContent: way === 'tour' ? 'Start the tour' : 'Take me there', onclick: () => (w ? visit(w) : leave(way)) })))); view.player.play();
  };
  const fill = () => { const all = groups(); list.replaceChildren(...(all.length ? all.flatMap((g) => [h('h3', {}, g.name), h('ul', {}, ...g.keys.map((key) => h('li', {}, h('button', { type: 'button', 'data-way': key, ...(key === now ? { 'aria-current': 'true' } : {}), onclick: () => shown(key), onfocus: () => shown(key) }, nameOf(key)))))]) : [none()])); return all[0]?.keys[0]; };
  // Resting on a name shows its picture at once. On the way to the picture the pointer crosses other names: moving to the right is not resting
  let rest = 0, was: PointerEvent | null = null; list.addEventListener('pointermove', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-way]'), aside = !!was && e.clientX - was.clientX > Math.abs(e.clientY - was.clientY); was = e; clearTimeout(rest); if (e.pointerType !== 'mouse' || !b) return; rest = window.setTimeout(() => shown(b.dataset.way!), aside ? 220 : 60); }); list.addEventListener('pointerleave', () => { clearTimeout(rest); was = null; });
  left.addEventListener('keydown', (e) => { const all = [...list.querySelectorAll<HTMLElement>('[data-way]')], i = all.indexOf(document.activeElement as HTMLElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key]; if (!all.length || to === undefined || (i < 0 && e.key !== 'ArrowDown')) return; e.preventDefault(); if (to < 0) seek.focus(); else all[Math.min(all.length - 1, to)].focus(); });
  seek.oninput = () => { if (!wide) return cards(); const best = fill(); list.scrollTop = 0; shown(best ?? ''); }; seek.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); list.querySelector<HTMLElement>('[data-way]')?.focus(); } else if (e.key === 'Escape' && seek.value) { e.preventDefault(); e.stopPropagation(); seek.value = ''; seek.oninput!(e); } };

  // ---- on a phone: cards ----
  const drop = () => { for (const o of open) o.shut(); open = []; }, near = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { near.unobserve(e.target); const box = e.target as HTMLElement, p = picture(sceneOf(box.dataset.pic!)); box.parentElement!.querySelector('.bk-act')!.append(p.stop); box.replaceWith(p.box); open.push(p); } }, { rootMargin: '240px' });
  const cards = () => {
    drop(); const all = groups(), card = (key: string) => { const q = of(key), w = q ? null : wordOf(key), box = h('div', { className: 'bk-pic', 'data-pic': key }); near.observe(box); return h('article', { className: 'bk-c' }, box, h('h4', {}, nameOf(key)), h('p', {}, ...(w ? means(w) : [says(q!)])), h('p', { className: 'hint bk-more' }, ...(w ? stands(w) : deeper(q!.more))), h('div', { className: 'bk-act' }, h('button', { type: 'button', className: key === 'works' ? 'main' : '', 'data-take': key, onclick: () => (w ? visit(w) : key === 'works' ? inside(true) : leave(q!.way)) }, key === 'works' ? 'Open the six pictures' : key === 'tour' ? 'Start the tour' : 'Take me there'))); };
    list.replaceChildren(...(all.length ? all.flatMap((g) => [h('h3', {}, g.name), ...g.keys.map(card)]) : [instead()]));
  };
  /** The first chapter fills a phone, with a way back to the cards. */
  const inside = (on: boolean) => { inWorks = on; if (on) { drop(); six ??= works(); page.replaceChildren(h('button', { type: 'button', className: 'textual bk-back', onclick: () => inside(false) }, 'All chapters'), six.box); six.play(); book.replaceChildren(page); } else { six?.stop(); page.replaceChildren(); book.replaceChildren(left); cards(); } book.scrollTop = win.body.scrollTop = 0; (on ? page.querySelector<HTMLElement>('.bk-back') : list.querySelector<HTMLElement>('[data-take]'))?.focus({ preventScroll: true }); };

  const paint = () => { wide = !phone(); drop(); if (wide) { book.replaceChildren(left, page); page.replaceChildren(); fill(); shown(now); } else inside(inWorks); }; win.body.append(book);
  addEventListener('resize', () => { if (win.box.open && wide === phone()) paint(); }); win.box.addEventListener('close', () => { drop(); view?.player.stop(); six?.stop(); });
  return { box: win.box, get works() { return six; }, get view() { return view; }, /** A note stands at a place now. */ get noted() { return !!place; }, /** A chapter by its way, or a word as w:Name. */ open(at?: string) { hush(); if (at) { now = at; inWorks = at === 'works' && phone(); page.replaceChildren(); } if (seek.value) seek.value = ''; now ||= 'works'; page.replaceChildren(); paint(); win.open(); if (wide) list.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true }); } };
}
