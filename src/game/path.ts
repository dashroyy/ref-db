// The strip over the picture that says what to do now, and "Show me": a drawn pointer that goes over the real page to the real button, presses in the air over it, and leaves a ring of light round it until the
// player has used it. What is due is worked out in src/lib/game/path.ts from the state of the game, which is looked at a few times a second. It never presses a button of the game, and nothing is locked. A press on a step goes to its tab.
//
//   makePath(box, hooks)   show(): what "Show me" does. open(): the strip comes back (from Guide). on: is it on the page?
//   makeHand()             the pointer and the ring by themselves: point(find, ...) goes to an element
import { STEPS, STUCK, blueAlone, blueOf, counter, followed, pathOf, ringOf, type Here, type Now, type Step } from '../lib/game/path.ts';
import { h, svg } from './dom.ts';
import { icon } from './icons.ts';
import { phone, px } from './size.ts';

const KEY = 'refdb-motor-path', IDLE = 9000, SIGNS: Record<Step, string> = { order: 'contracts', check: 'check', change: 'sizes', make: 'make', call: 'call', fire: 'fire', deliver: 'batch' };
/** `show`: the player has closed it or asked for it. `read`, `made`: the orders that have been read, and those for which Make has been open. `seen`: what was passed with Next, each with its order. `back`: the orders for which it has come back by itself. */
interface Kept { show: 'on' | 'off' | null; read: string[]; made: string[]; seen: string[]; back: string[] }
export interface PathHooks { now(): Omit<Here, 'read' | 'made' | 'seen' | 'nth' | 'tries' | 'missed' | 'stale' | 'asked' | 'touch' | 'back'>; /** Another key is blue now. */ blue(): void; /** Go to a tab, as its button does. False if the page is there already. */ go(tab: 'studio' | 'make' | 'range'): boolean; /** The last check: the lines that it found missing, and whether the design has changed since. `id` tells one check from the next. */ found(): { id: object; missed: { key: string; label: string }[]; stale: boolean } | null; code(): string; delivered(): number; moved(): void; say(text: string): void; /** Opens “How a motor works”, the six pictures of Guide. */ works?(): void; /** They have been open in this visit. */ worked?(): boolean }

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches, wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** The same pointer as in the drawings of the guide (scene.ts). */
const arrow = () => svg('svg', { viewBox: '-1 -1 15 22', 'aria-hidden': 'true' }, svg('path', { d: 'M0 0V16.500L4.100 12.900L6.900 19.200L9.700 18L6.900 11.800L12.200 11.400Z' }));
type Box = { left: number; top: number; right: number; bottom: number };
/** The part of an element that can be seen now: what its scrolling panels and the window leave of it. */
function seen(e: Element): Box | null {
  const r = e.getClientRects().length ? e.getBoundingClientRect() : null; if (!r) return null; const b = { left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(innerWidth, r.right), bottom: Math.min(innerHeight, r.bottom) }; let fixed = getComputedStyle(e).position === 'fixed';
  for (let p = e.parentElement; p && p !== document.body && !fixed; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowY !== 'visible' || s.overflowX !== 'visible') { const q = p.getBoundingClientRect(); b.left = Math.max(b.left, q.left); b.top = Math.max(b.top, q.top); b.right = Math.min(b.right, q.right); b.bottom = Math.min(b.bottom, q.bottom); } fixed = s.position === 'fixed'; }
  if (phone() && !fixed && e.closest('main') && !e.closest('#path, .act')) { b.top = Math.max(b.top, document.getElementById('path')?.getBoundingClientRect().bottom ?? 0); const act = document.querySelector(`${document.body.dataset.mode === 'range' ? '.left.range' : '.left.studio'} .act`)?.getBoundingClientRect(); if (act?.height && document.body.dataset.batch !== 'yes') b.bottom = Math.min(b.bottom, act.top); } // these lie over the page there
  return b.right - b.left > 6 && b.bottom - b.top > 6 ? b : null;
}
/** Is it inside a fold that is shut? It has a size all the same in some browsers. */
const folded = (e: Element) => { for (let d = e.parentElement?.closest('details:not([open])'); d; d = d.parentElement?.closest('details:not([open])')) if (!d.querySelector(':scope > summary')?.contains(e)) return true; return false; };
/** The first of these that is on the page. If all of them are folded away, the head of the fold that hides the first one: that has to be opened first. */
export function findOf(at: string[]): HTMLElement | null {
  for (const s of at) for (const e of document.querySelectorAll<HTMLElement>(s)) if (e.getClientRects().length && !folded(e) && getComputedStyle(e).visibility !== 'hidden' && !e.matches(':disabled, [aria-disabled=true]')) return e;
  for (const s of at) for (const e of document.querySelectorAll<HTMLElement>(s)) { let out: HTMLElement | null = null; for (let d = e.parentElement?.closest<HTMLDetailsElement>('details:not([open])'); d; d = d.parentElement?.closest<HTMLDetailsElement>('details:not([open])')) out = d.querySelector('summary'); if (out?.getClientRects().length) return out; }
  return null;
}
/** "Show me" shows the thing itself. If every place is folded away, the folds that hide the first one are opened: a heading with the thing behind it shut showed nothing. That unfolds, and presses no key of the game. */
export function unfold(at: string[]): void {
  for (const s of at) for (const e of document.querySelectorAll<HTMLElement>(s)) if (e.getClientRects().length && !folded(e)) return; // something is in sight already
  for (const s of at) for (const e of document.querySelectorAll<HTMLElement>(s)) { let any = false; for (let d = e.parentElement?.closest<HTMLDetailsElement>('details:not([open])'); d; d = d.parentElement?.closest<HTMLDetailsElement>('details:not([open])')) if (!d.querySelector(':scope > summary')?.contains(e)) { d.open = true; any = true; } if (any) return; }
}
/** Bring it into sight: its own panel scrolls, or on a phone the page. `all`: as much of it as there is room for. Says how long to wait. */
function bring(e: HTMLElement, all = false): number {
  const r = e.getBoundingClientRect(), b = seen(e), whole = b && b.bottom - b.top >= Math.min(r.height, all ? innerHeight * 0.6 : px(90)) - 1; if (whole) return 0; const how = still() ? 'auto' : 'smooth';
  for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); p.scrollBy({ top: r.top - q.top - Math.max(px(30), (q.height - r.height) / 2), behavior: how }); return still() ? 60 : 420; }
  if (phone()) { scrollBy({ top: r.top - Math.max(px(70), (innerHeight - px(140) - r.height) / 2), behavior: how }); return still() ? 60 : 520; } return 0;
}

/** The pointer and the ring. `from`: where the pointer comes out. */
export function makeHand() {
  const ring = h('div', { id: 'glow', 'aria-hidden': 'true', hidden: true }), tip = arrow(), wave = h('i'), inner = h('span', {}, wave, tip), hand = h('div', { id: 'hand', 'aria-hidden': 'true', hidden: true }, inner); document.body.append(ring, hand);
  let on: HTMLElement | null = null, id = 0, n = 0, job = 0, again: (() => HTMLElement | null) | null = null;
  /** Does something lie over it, such as a window or the list on a phone? */
  const free = (b: Box) => { if (document.querySelector('dialog[open], #guide:not([hidden])')) return false; const x = Math.min(innerWidth - 2, (b.left + b.right) / 2), y = (b.top + b.bottom) / 2, q = document.elementFromPoint(x, y); return !!q && !!on && (on.contains(q) || q.contains(on) || !!q.closest('#hand, #glow, #tip')); };
  const place = () => { id = 0; if (!on) return; if (!on.isConnected || !on.getClientRects().length) { on = again?.() ?? null; if (!on) return off(); } const b = seen(on); if (n++ % 12 === 0) ring.classList.toggle('under', !b || !free(b)); if (b) { const w = 3; Object.assign(ring.style, { left: `${b.left - w}px`, top: `${b.top - w}px`, width: `${b.right - b.left + 2 * w}px`, height: `${b.bottom - b.top + 2 * w}px` }); } id = requestAnimationFrame(place); };
  const off = () => { on = null; again = null; cancelAnimationFrame(id); id = 0; ring.hidden = true; }, light = (e: HTMLElement, soft = false, more: (() => HTMLElement | null) | null = null) => { on = e; again = more; n = 0; ring.hidden = true; void ring.offsetWidth; ring.className = `${soft ? 'soft' : ''}${e.closest('.sheet') ? ' paper' : ''}`; /* on a paper document it is drawn in the accent of paper */ ring.hidden = false; if (!id) place(); };
  const gone = () => { job++; hand.hidden = true; for (const a of [...hand.getAnimations(), ...inner.getAnimations(), ...tip.getAnimations(), ...wave.getAnimations()]) a.cancel(); };
  /** Along a soft arc: across and down each have a pace of their own. */
  const glide = async (a: [number, number], b: [number, number], ms: number) => { hand.style.translate = `${b[0]}px 0`; inner.style.translate = `0 ${b[1]}px`; if (still()) return wait(250); hand.animate([{ translate: `${a[0]}px 0` }, { translate: `${b[0]}px 0` }], { duration: ms, easing: 'cubic-bezier(.45,.05,.25,1)' }); await inner.animate([{ translate: `0 ${a[1]}px` }, { translate: `0 ${b[1]}px` }], { duration: ms, easing: 'cubic-bezier(.65,.02,.35,1)' }).finished.catch(() => {}); };
  const spot = (b: Box): [number, number] => [b.right - b.left > px(300) ? b.left + px(110) : (b.left + b.right) / 2, b.bottom - b.top > px(120) ? b.top + px(40) : (b.top + b.bottom) / 2], pace = (a: [number, number], b: [number, number]) => Math.max(500, Math.min(1150, 420 + 0.75 * Math.hypot(a[0] - b[0], a[1] - b[1])));
  return {
    ring, light, off, gone, get on() { return on; }, get busy() { return !hand.hidden; },
    /** Go from an element to what `find` gives, by way of `over`, and press there without pressing. False if there is nothing to show. */
    async point(from: Element | null, find: () => HTMLElement | null, o: { over?: string; sweep?: boolean } = {}): Promise<boolean> {
      gone(); const mine = job, alive = () => mine === job, first = find(); if (!first) return false; off(); const f = from?.getBoundingClientRect(); let at: [number, number] = f ? [(f.left + f.right) / 2, (f.top + f.bottom) / 2] : [innerWidth / 2, innerHeight / 2]; hand.style.translate = `${at[0]}px 0`; inner.style.translate = `0 ${at[1]}px`; hand.hidden = false;
      if (o.over) { const e = findOf([o.over]), in_ = e && phone() ? seen(e) : null; if (e && e !== first && (!phone() || (in_ && in_.bottom - in_.top > px(16)))) { /* on a phone the page does not run to and fro for it */ await wait(bring(e)); if (!alive()) return false; const b = seen(e); if (b) { const to = spot(b); await glide(at, to, pace(at, to)); if (!alive()) return false; at = to; light(e, true); await wait(still() ? 500 : 420); if (!alive()) return false; } } }
      const e = find(); if (!e) { gone(); off(); return false; } await wait(bring(e, o.sweep)); if (!alive()) return false; const b = seen(e); if (!b) { gone(); off(); return false; }
      if (o.sweep) { const x = Math.min(b.right - px(30), b.left + px(150)), a: [number, number] = [x, b.top + px(12)], z: [number, number] = [x, b.bottom - px(10)]; await glide(at, a, pace(at, a)); if (!alive()) return false; light(e, false, find); await glide(a, z, 1500); }
      else { const to = spot(b); await glide(at, to, pace(at, to)); if (!alive()) return false; light(e, false, find); if (!still()) { tip.animate([{ scale: 1 }, { scale: 0.84, offset: 0.4 }, { scale: 1 }], { duration: 420, easing: 'ease-in-out' }); wave.animate([{ opacity: 0.9, scale: 0.2 }, { opacity: 0, scale: 1 }], { duration: 700, delay: 120, easing: 'ease-out' }); } }
      await wait(1300); if (alive()) { if (!still()) await hand.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished.catch(() => {}); if (alive()) gone(); } return true;
    },
  };
}

export function makePath(box: HTMLElement, hooks: PathHooks) {
  let kept: Kept = (() => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Kept> | null, list = (q: unknown) => (Array.isArray(q) ? q.filter((s): s is string => typeof s === 'string').slice(-30) : []); return { show: v?.show === 'on' || v?.show === 'off' ? v.show : null, read: list(v?.read), made: list(v?.made), seen: list(v?.seen), back: list(v?.back) }; } catch { return { show: null, read: [], made: [], seen: [], back: [] }; } })();
  const keep = (v: Partial<Kept>) => { kept = { ...kept, ...v }; try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* a private window: it holds until the page is closed */ } }, mark = (k: 'read' | 'made' | 'seen' | 'back', what = '') => { const c = `${hooks.code()}${what && ` ${what}`}`; if (!kept[k].includes(c)) keep({ [k]: [...kept[k], c].slice(-30) }); };
  const hand = makeHand(), list = h('ol', { className: 'path-l' }), say = h('p', { id: 'path-say', role: 'status' }), nth = h('span', { className: 'path-n' }), next = h('button', { type: 'button', className: 'main', onclick: () => { if (now?.mark) mark('seen', now.mark); else mark('read'); hand.gone(); look(); } }), show = h('button', { type: 'button', id: 'b-show', title: 'A pointer goes to the place on the page. It presses nothing' }, arrow(), 'Show me');
  const shut = h('button', { type: 'button', className: 'quiet', title: 'Close this strip. Guide brings it back', 'aria-label': 'Close this strip. Guide brings it back', textContent: '×', onclick: () => { keep({ show: 'off' }); look(); hooks.say('The strip is closed. Guide brings it back.'); (document.querySelector<HTMLElement>(document.body.dataset.mode === 'range' ? '#b-fire' : '#b-check'))?.focus({ preventScroll: true }); } });
  const chips = new Map(STEPS.map((s) => [s.key, h('button', { type: 'button', title: s.what, onclick: (e: MouseEvent) => void visit(s, e.currentTarget as HTMLElement, !e.detail) }, icon(SIGNS[s.key]), svg('svg', { viewBox: '0 0 20 20', class: 'did', 'aria-hidden': 'true' }, svg('path', { d: 'M4 10.500l4 4 8-9', pathLength: 1 })), h('span', {}, s.name))]));
  // on the first contract, at its first step: the way to “How a motor works” for somebody who skipped it at the end of the film
  const how = h('button', { type: 'button', className: 'textual path-how', id: 'b-path-how', hidden: true, textContent: 'First time? How a motor works', onclick: () => hooks.works?.() });
  list.append(...[...chips.values()].map((b) => h('li', {}, b))); box.append(list, h('div', { className: 'do' }, h('div', { className: 'path-w' }, nth, say, how), next, show), shut);

  // the strip is as high as its sentence needs in a narrow column, and the picture begins under it. It never gets lower again at the same width, so the picture does not jump with every sentence
  let column = '', tall = 0; const fit = () => { if (box.hidden) return; const q = phone() ? 'phone' : `${box.offsetWidth} ${px(1)}`; if (q !== column) { column = q; tall = 0; box.style.minHeight = ''; } const v = box.offsetHeight; if (q === 'phone' || v <= tall) return; tall = v; box.style.minHeight = `${v}px`; document.body.style.setProperty('--path', `${v}px`); hooks.moved(); };
  new ResizeObserver(fit).observe(box);

  let now: Now | null = null, was = '', here: Here | null = null, count = 0, tick = 0, deed = performance.now(), on = false, told = 0, blue_ = ''; const checks = counter();
  /** How it stands, with what this strip remembers itself: what has been read, and how often one line has been missed (each check once, also after a visit to a lesson). */
  const state = (): Here => {
    const n = hooks.now(), f = hooks.found(); if (checks.see(hooks.code(), f)) { if (n.bench === 'contract') mark('read'); if (checks.missed >= STUCK && !kept.show && !followed(count, null)) mark('back'); } const { tries, line, missed } = checks;
    if (n.tab === 'make' && n.bench === 'contract') mark('made'); if (n.bench === 'contract' && n.decision?.choice && document.body.dataset.pick === n.decision.choice) mark('seen', 'decision'); /* the row of the one decision of a campaign order has been opened */ return { ...n, missed: f?.missed ?? null, stale: !!f?.stale, tries, missedFor: missed, read: kept.read.includes(hooks.code()), made: kept.made.includes(hooks.code()), back: kept.back.includes(hooks.code()), nth: count, touch: phone() || matchMedia('(pointer: coarse)').matches, asked: !!line && !!document.querySelector(`#card [data-k='cure-${line}']`) && !document.querySelector(`#card [data-k='ask-${line}']`), both: !!document.querySelector(`#card [data-k='both-key']`), seen: kept.seen.filter((q) => q.startsWith(`${hooks.code()} `)).map((q) => q.slice(hooks.code().length + 1)) };
  };
  const target = () => (now ? findOf(now.at) : null);
  /** Which key at the foot of the bench is blue. null: off an order the card goes by its own rule. On an order one rule decides, with or without the strip (blueOf): check, repair, Make until it has been seen, and no range for a batch that would come back. */
  const blueFor = (h: Here) => (h.bench !== 'contract' || h.tab === 'fire' ? null : followed(count, kept.show, h.back) ? blueOf(pathOf(h)) : blueAlone(h)), blue = () => blueFor(state());
  const look = () => {
    if (tick++ % 12 === 0 || here?.batch) count = hooks.delivered(); here = state(); const want = !(document.body.dataset.back && here.tab !== 'fire') /* one strip at a time: the one of since.ts is read first, where it is shown */ && (followed(count, kept.show, here.back) || (on && here.batch === 'taken')); if (want !== on) { on = want; box.hidden = !want; document.body.dataset.path = want ? 'yes' : ''; if (!want) { hand.gone(); hand.off(); was = ''; document.querySelector('.decides-row')?.classList.remove('decides-row'); } else if (here.back && !kept.show) { box.classList.remove('came'); void box.offsetWidth; box.classList.add('came'); } hooks.moved(); } const b = `${blueFor(here)}`; if (b !== blue_) { blue_ = b; hooks.blue(); } if (!on) return;
    now = pathOf(here); const id = `${now.step} ${now.say} ${now.at.join()} ${now.done.join()}`;
    if (id !== was) {
      const first = !was; was = id; told = performance.now(); if (now.shows && now.over) setTimeout(() => { if (now?.shows && now.over) unfold([now.over]); }, 60); /* what the words speak of is unfolded: “each row shows its days” over a row of folded groups showed nothing */ if (!hand.busy || hand.on !== target()) hand.off(); for (const [k, b] of chips) { const s = now.done.includes(k) ? 'done' : now.step === k ? 'now' : 'todo', q = STEPS.find((v) => v.key === k)!; if (b.dataset.s !== s) { b.dataset.s = s; b.setAttribute('aria-label', `${q.name}: ${q.what}${s === 'done' ? ', done' : s === 'now' ? ', now' : ''}`); if (s === 'now') b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); } }
      if (!now.next && document.activeElement === next) requestAnimationFrame(() => { if (document.activeElement === document.body && !show.hidden) show.focus({ preventScroll: true }); }); // the key that was pressed goes away, and the focus must not go with it
      const no = STEPS.findIndex((s) => s.key === now!.step); nth.textContent = no < 0 ? '' : `${no + 1} of ${STEPS.length} · ${STEPS[no].name}`; box.dataset.new = here.nth ? '' : 'yes'; // the name of the step, for a phone, where the chips are only bars
      box.dataset.step = now.step ?? (now.done.length ? 'all' : ''); box.dataset.first = here.missed || now.step === null ? '' : 'yes'; // before the first check of an order the rows step back (CSS)
      if (say.textContent !== now.say) { say.textContent = now.say; if (!first && !still()) say.animate([{ opacity: 0, translate: '0 0.4rem' }, { opacity: 1, translate: '0 0' }], { duration: 320, easing: 'ease-out' }); } next.hidden = !now.next; next.textContent = now.next ?? '';
    }
    const at_ = now.row ? findOf(now.at) : now.shows && now.over ? findOf([now.over]) : null, row = at_?.closest<HTMLElement>('.field') ?? at_; /* a size's box or a choice's name stands for its whole row */ for (const q of document.querySelectorAll('.decides-row')) if (q !== row) q.classList.remove('decides-row'); row?.classList.add('decides-row'); // the row of the decision is marked for as long as the strip names it
    const offer = !!hooks.works && !here.nth && now.step === 'order' && !hooks.worked?.(); if (how.hidden === offer) how.hidden = !offer;
    const e = target(); if (show.hidden === !!e) show.hidden = !e;
    // somebody who does nothing for a while gets a soft light at what comes next: the blue Next, the place itself, or "Show me" if that is out of sight (ringOf)
    if (!hand.busy && !hand.on && performance.now() - Math.max(deed, told) > IDLE && !document.hidden && !document.querySelector('dialog[open], #guide:not([hidden])')) { const which = ringOf(now, e ? !!seen(e) : null); if (which === 'place') hand.light(e!, true, target); else if (which) hand.light(which === 'next' ? next : show, true); }
  };
  const point = async (from: HTMLElement, find: () => HTMLElement | null, o: { over?: string; sweep?: boolean } = {}, focus = false) => { deed = performance.now(); if (focus) find()?.focus({ preventScroll: true }); await hand.point(from, find, o); deed = performance.now(); }, run = (focus = false) => { if (now) { unfold(now.at); void point(show, target, { over: now.over, sweep: now.sweep }, focus); } }; // the keyboard has no use for a pointer, so there the focus goes along
  /** A press on a step goes to its tab, and then shows its place there. */
  const visit = async (s: (typeof STEPS)[number], from: HTMLElement, focus: boolean) => { if (hooks.go(s.tab)) { look(); await wait(still() ? 60 : 380); } await point(from, () => findOf(s.at), {}, focus); };
  show.onclick = (e) => run(!e.detail);
  for (const k of ['pointerdown', 'keydown', 'change', 'wheel'] as const) addEventListener(k, (e) => { deed = performance.now(); const t = e.target as Node | null; if (k === 'pointerdown' && hand.on && t && (hand.on.contains(t) || hand.ring.classList.contains('soft'))) hand.off(); if (k === 'pointerdown' && hand.busy && !(t as Element)?.closest?.('#path')) hand.gone(); }, { capture: true, passive: true });
  addEventListener('click', () => setTimeout(look), true); addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) try { kept = { ...kept, ...(JSON.parse(e.newValue) as Partial<Kept>) }; } catch { /* not ours */ } }); setInterval(look, 220);
  return { get on() { return on; }, blue, look, show: run, hand, open() { document.body.dataset.back = ''; /* asked for, so it does not wait for the strip of since.ts */ keep({ show: followed(hooks.delivered(), null) ? null : 'on' }); look(); box.classList.remove('came'); void box.offsetWidth; box.classList.add('came'); setTimeout(() => run(), 500); } };
}
