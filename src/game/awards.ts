// The achievements on the page: which are held, their patches, the section of the Career page, and the small notice when a new one is earned. The list and its rules are in src/lib/game/awards.ts,
// and what a patch is made of in src/lib/game/awardpatch.ts.
//
//   startAwards()        once, when the page is there: it looks at the stores, and looks again when one of them has changed
//   awardsSection()      "Achievements, 12 of 40" with the patches by group, for the Career page. It stays up to date while it is on the page
//   patch(award, held)   the patch as a picture, or its empty outline
//
// The first look of all counts what was done before there were achievements: quietly, with one notice for all of it. After that each new one gets a notice of its own, in a corner, for a few seconds.
// A notice never lies on a count or a firing: it waits until that is over, and one that is up goes at once and comes again afterwards. No more than two are up, and the strip that says what to do next is never covered.

import { AWARDS, AWARDS_KEY, GROUPS, NOTE_S, STATE_KEYS, grant, heldText, hotNow, mayShow, mostNotes, NOTE_TALL, noPlace, clearTop, noteSpot, roomTall, waitsForReport, notesOf, readHeld, sayDay, sayHeld, stateOf, type Award, type Held, type Note } from '../lib/game/awards.ts';
import { BOX, blankOf, patchOf } from '../lib/game/awardpatch.ts';
import { dayOf } from '../lib/game/career.ts';
import { EGG_KEY, TALLY_KEY } from '../lib/game/eggs.ts';
import { FACES } from '../lib/game/mark.ts';
import { h, svg } from './dom.ts';
import { eggsFound, tallies } from './found.ts';
import { drawnAs, fontsOf, ready, widthOf } from './logo.ts';
import { phone } from './size.ts';
import { cue } from './sound/cue.ts';

/** A patch, `px` wide at 100%. One that is not held is its outline alone. The words are drawn again when their font has come. */
export function patch(a: Award, held: boolean, px: number): SVGElement {
  const e = svg('svg', { viewBox: `0 0 ${BOX} ${BOX}`, class: 'aw-patch', 'aria-hidden': 'true' }), draw = () => e.replaceChildren(drawnAs(held ? patchOf(a, widthOf) : blankOf(a))); e.style.width = e.style.height = `${px / 10}rem`; draw();
  if (held) { const wait = ready(fontsOf([FACES.plain], a.patch.words.toLocaleUpperCase('en'))); if (wait) void wait.then(draw); } return e;
}

// ---- what is held ----

// what found.ts has counted is asked of found.ts itself: in a window that keeps nothing it still knows it
const get = (k: string) => { try { return k === EGG_KEY ? JSON.stringify(eggsFound()) : k === TALLY_KEY ? JSON.stringify(tallies()) : localStorage.getItem(k); } catch { return null; } };
let held: Held[] | null = null, last: (string | null)[] = [], started = false; const boxes = new Set<HTMLElement>();
/** Looks at the stores, if one of them has changed since the last look, and grants what they prove now. */
function look() {
  const now = STATE_KEYS.map(get); if (held && now.every((t, i) => t === last[i])) return; last = now;
  let kept: string | null = null; try { kept = localStorage.getItem(AWARDS_KEY); } catch { /* a private window: what is held lives as long as the page */ }
  const g = grant(readHeld(kept) ?? held, stateOf(get), dayOf()); held = g.held; if (!g.fresh.length && !g.first) return;
  try { localStorage.setItem(AWARDS_KEY, heldText(held)); } catch { /* a private window */ }
  for (const n of notesOf(g)) tell(n);
  for (const b of boxes) if (b.isConnected) paint(b); else boxes.delete(b);
}
/** The first look waits until the page is there, and a little longer: nothing comes up over a page that is still loading. */
export function startAwards() {
  if (started) return; started = true; let soon = 0; addEventListener('refdb-found', () => { clearTimeout(soon); soon = window.setTimeout(look, 50); }); setInterval(() => { if (!document.hidden && document.body.dataset.ready === 'yes') look(); }, 2500);
  addEventListener('storage', (e) => { if (e.key === AWARDS_KEY) { held = readHeld(e.newValue) ?? held; for (const b of boxes) if (b.isConnected) paint(b); } else look(); }); // another tab earned it: no second notice here
  new MutationObserver(pump).observe(document.body, { attributes: true, attributeFilter: ['data-hot', 'data-show', 'data-batch'] });
  { const rack = document.getElementById('batch'); if (rack) new MutationObserver(pump).observe(rack, { attributes: true, attributeFilter: ['hidden', 'data-done'] }); } // the report of a batch comes and goes: on a phone its room for the notices with it
}

// ---- the section of the Career page ----

const card = (a: Award, at: Held | undefined) => {
  const open = !!at || !a.hidden; // a hidden one gives nothing away until it is held
  return h('li', { className: `aw-card${at ? ' has' : ''}` }, patch(a, !!at, phone() ? 92 : 96), h('b', {}, open ? a.name : 'Hidden'), ...(open ? [h('small', {}, a.how)] : []), ...(a.opens && open ? [h('small', { className: 'aw-opens' }, `${at ? 'Opens' : 'Would open'} in the logo maker: ${[a.opens].flat().map((o) => o.name.toLowerCase()).join(', ')}`)] : []), at ? h('small', { className: 'aw-day n' }, sayDay(at)) : h('span', { className: 'sr' }, 'Not earned yet'));
};
function paint(box: HTMLElement) {
  const had = held ?? [], of = (a: Award) => had.find((q) => q.key === a.key), count = (all: Award[]) => all.filter(of).length;
  box.replaceChildren(h('h3', {}, sayHeld(count(AWARDS), AWARDS.length)), h('p', { className: 'hint' }, 'A record of what you have done. They bring no points and no money.'),
    ...(Object.entries(GROUPS) as [Award['group'], string][]).flatMap(([g, name]) => { const all = AWARDS.filter((q) => q.group === g); return all.length ? [h('h4', {}, name, h('small', { className: 'n' }, `${count(all)} of ${all.length}`)), h('ul', { className: 'aw-list' }, ...all.map((q) => card(q, of(q))))] : []; }));
}
/** The section for the Career page. */
export function awardsSection(): HTMLElement { startAwards(); look(); const box = h('section', { className: 'aw', 'aria-label': 'Achievements' }); boxes.add(box); paint(box); return box; }

// ---- the notice ----

const waiting: Note[] = [], up: { note: Note; box: HTMLElement; timer: number }[] = []; let stack: HTMLElement | null = null, again = 0, leaving = 0 /* on their way out, and still seen */, over: Element | null = null, tending = 0;
/** Less movement: the player asked for it in Settings, or the device does. Then a notice fades and does not slide. */
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.getElementById('b-calm')?.getAttribute('aria-pressed') === 'true' || document.documentElement.classList.contains('motion-off');
/** A count, a firing or the firing of a batch has the picture. */
const hot = () => { const rack = document.getElementById('batch'); return hotNow(document.body.dataset, rack && { hidden: rack.hidden, done: rack.dataset.done }) || covered(); }; // or what the player has just opened leaves no place for a notice: then it waits as well
/** What the player has just opened leaves no place for a notice (noPlace): a window that fills the page, and on a phone the list of Settings or a list of options. */
const covered = () => { const win = topWindow(), strip = document.getElementById('path'); return waitsForReport({ phone: phone(), report: !!reportUp(), room: roomSeen() }) || noPlace({ h: innerHeight, under: strip && !strip.hidden ? strip.getBoundingClientRect().bottom : 0, tall: Math.max(NOTE_TALL, stack?.getBoundingClientRect().height ?? 0), phone: phone(), win: win?.getBoundingClientRect(), settings: !!document.getElementById('settings')?.hasAttribute('open'), list: !!document.body.dataset.pick }) || (phone() && !reportUp() && clear() === null); }; // or, on a phone, the report of a batch is being read and its room for the notices is not in sight yet
/** The report of a batch, when it is on the page, and its room for the notices on a phone (waitsForReport): a band at its end, there while a notice waits or is up, and gone with the report. */
const reportUp = () => { const rack = document.getElementById('batch'); return rack && !rack.hidden && rack.dataset.done === 'yes' ? rack : null; };
let room: HTMLElement | null = null;
const roomFor = () => { const rack = phone() ? reportUp() : null; if (!rack) { room?.remove(); room = null; return null; } if (!waiting.length && !up.length && !leaving) return room; room ??= h('div', { id: 'aw-room', 'aria-hidden': 'true' }); room.style.cssText = `flex: none; height: ${roomTall(Math.max(NOTE_TALL, up[0]?.box.getBoundingClientRect().height ?? 0))}px`; if (room.parentElement !== rack || rack.lastElementChild !== room) rack.append(room); return room; };
const roomSeen = () => { const e = roomFor(); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; };
function tell(n: Note) { waiting.push(n); pump(); }
/** Where the notices stand (noteSpot of lib/game/awards.ts): in the corner of the 3D picture, under the strip that says what to do; beside a small window, and in the lower corner of one that fills the page; under the rack while the report of a batch is on the page. */
const topWindow = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].pop() ?? null;
/** On a phone: the height at which the notices lie on nothing that can be pressed (clearTop), or null. */
const KEYS = "button, a[href], input, select, summary, textarea, [role='button'], [data-say]";
const clear = () => {
  const win = topWindow(), strip = document.getElementById('path'), under = strip && !strip.hidden ? strip.getBoundingClientRect().bottom : 0, stage = (document.getElementById('stage') ?? document.body).getBoundingClientRect(), tall = Math.max(NOTE_TALL, stack?.getBoundingClientRect().height ?? 0), at = noteSpot({ w: innerWidth, h: innerHeight, stage, win: win?.getBoundingClientRect(), under, phone: true, tall });
  const top = at.top ?? innerHeight - at.bottom! - tall, left = at.left ?? 8, right = innerWidth - at.right, end = innerHeight - 8, room = win ? { top: Math.max(8, under), bottom: end } : { top: Math.max(8, under, stage.top), bottom: Math.min(end, stage.bottom) };
  const taken = [...document.querySelectorAll<HTMLElement>(KEYS)].filter((e) => !stack?.contains(e) && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && (!win || win.contains(e))).map((e) => e.getBoundingClientRect()); return clearTop({ top, tall, left, right, room, taken: win ? [...taken, win.getBoundingClientRect()] : taken });
};
function place() {
  if (!stack) return; const win = topWindow(), strip = document.getElementById('path'), rack = document.getElementById('batch'), floor = rack && !rack.hidden && rack.dataset.done === 'yes' ? rack.querySelector('.floor') : null, s = stack.style, px = (v: number | null) => (v === null ? 'auto' : `${v}px`);
  const at = noteSpot({ w: innerWidth, h: innerHeight, stage: (document.getElementById('stage') ?? document.body).getBoundingClientRect(), win: win?.getBoundingClientRect(), floor: floor?.getBoundingClientRect(), under: strip && !strip.hidden ? strip.getBoundingClientRect().bottom : 0, phone: phone(), tall: stack.getBoundingClientRect().height });
  s.left = px(at.left); s.right = px(at.right); s.top = px(at.top); s.bottom = px(at.bottom);
  if (phone() && !reportUp()) { const top = clear(); if (top !== null) { s.top = px(top); s.bottom = 'auto'; } } // on nothing that can be pressed
  if (room?.isConnected && phone()) { s.top = px(room.getBoundingClientRect().top + 8); s.bottom = 'auto'; } // on a phone, in the room at the end of the report
}
function show(note: Note) {
  if (!stack) { stack = h('div', { id: 'aw-notes', role: 'status', 'aria-live': 'polite' }); stack.setAttribute('popover', 'manual'); document.body.append(stack); addEventListener('resize', place); addEventListener('scroll', place, { passive: true }); }
  const box = h('div', { className: 'aw-note' }, h('div', { className: `aw-of${note.of.length > 1 ? ' many' : ''}` }, ...note.of.map((q) => patch(q, true, note.of.length > 1 ? 52 : 60))), h('div', {}, h('small', {}, note.of.length > 1 ? 'Achievements' : 'Achievement'), h('b', {}, note.name), h('span', {}, note.say)));
  box.title = 'Press to send it away'; box.onclick = () => drop(box); /* a notice can lie on a key for its six seconds: a press sends it away */
  stack.append(box); raise(); place(); cue('award'); if (!tending) tending = window.setInterval(tend, 300);
  box.animate?.(still() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, translate: '2.4rem 0' }, { opacity: 1, translate: '0 0' }], { duration: still() ? 300 : 260, easing: 'ease-out' });
  up.push({ note, box, timer: window.setTimeout(() => drop(box), NOTE_S * 1000) });
}
/** The notices lie over everything, also over a window that is open. One that opens later would lie over them, so they are put on top again. */
function raise(again_ = false) {
  if (!stack) return; try { if (again_ && stack.matches(':popover-open')) stack.hidePopover(); if (!stack.matches(':popover-open')) stack.showPopover(); } catch { /* an older browser: they lie on the page, under an open window */ } over = topWindow();
}
/** While notices are up: a window has opened or closed, or the report of a batch has come, so they move to their place beside it. */
function tend() { if (!up.length && !leaving) { clearInterval(tending); tending = 0; roomFor(); return; } if (up.length && covered()) return pump(); /* something has opened under them: they go, and come again when it is shut */ if (topWindow() !== over) raise(true); place(); /* a report may have come or gone under them too */ }
/** A notice goes. `back`: a count has begun, so it goes at once and waits to come again. */
function drop(box: HTMLElement, back = false) {
  const i = up.findIndex((q) => q.box === box); if (i < 0) return; const [q] = up.splice(i, 1); clearTimeout(q.timer); if (back) waiting.unshift(q.note);
  let went = false; const gone = () => { if (went) return; went = true; leaving--; box.remove(); if (!up.length && !leaving && stack) try { stack.hidePopover(); } catch { /* it was not open */ } if (!back) pump(); }, a = back ? null : box.animate?.(still() ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '2.4rem 0' }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
  leaving++; if (a) { a.onfinish = a.oncancel = gone; setTimeout(gone, 600); /* where no picture is drawn, as in a tab at the back, the end of a fade is never told */ } else gone();
}
/** Brings up those that may come now. While something has the picture it asks again, and takes down what is up. */
function pump() {
  clearTimeout(again); const busy = hot(); if (busy) for (const q of [...up].reverse()) drop(q.box, true);
  for (let k = Math.min(mayShow({ waiting: waiting.length, shown: up.length + leaving, hot: busy }), mostNotes({ phone: phone(), report: !!reportUp() }) - up.length - leaving); k > 0; k--) show(waiting.shift()!);
  roomFor();
  if (waiting.length) again = window.setTimeout(pump, 700);
}
