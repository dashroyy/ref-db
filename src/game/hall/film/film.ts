// The film of the making, on the page: which scene is on, how far it is, where the camera is, and the bar with the scenes under the picture. The story itself is in src/lib/game/film.ts, the scenes on the stage
// are beside this file, and the machines along the walls show their own step. Nothing here counts: it reads the plan that is shown and changes nothing.
//   A scene on the stage is built while the one before it runs, a step for each picture, so that the film does not stop. If it is not ready in time, the last picture waits.
import * as THREE from 'three';
import { filmAt, filmLasts, filmOf, lookAt, between, onceAt, type Look, type Shot } from '../../../lib/game/film.ts';
import { filmCue } from '../../../lib/game/filmcues.ts';
import type { StationKey } from '../../../lib/game/hallplan.ts';
import type { MotorDesign } from '../../../lib/game/motor.ts';
import type { Plan } from '../../../lib/game/plan.ts';
import type { Place } from '../../camera.ts';
import { buildMotor, sectionOf, type Motor } from '../../geometry.ts';
import { h } from '../../dom.ts';
import { phone } from '../../size.ts';
import type { Materials } from '../../materials.ts';
import type { Steps } from '../../steps.ts';
import type { Hall } from '../scene.ts';
import { ACTS } from './index.ts';
import type { Act, Set3 } from './stage.ts';

export interface FilmHooks {
  hall(): Hall | null; materials: Materials; calm: boolean; /** The motor on the bench, with its paint. */ design(): MotorDesign; /** Where the camera of the hall stands for a view of what is shown. */ place(look: Look): Place; /** Put it there. */ put(p: Place): void; /** The player turns the picture by hand right now. */ held(): boolean; /** Fewer parts and smaller pictures. */ low(): boolean; /** Make the shaders of something ready. */ ready(o: THREE.Object3D): void;
  /** Another scene is on. */ on(s: Shot, i: number): void; /** The film stands or goes on, or is over. */ state(): void;
}
const HIDDEN = ['closure', 'throat', 'cone', 'plug', 'bolts', 'seal'], FILLED = ['charge', 'insulation'];
const SLOW = 0.045; // rad, how far the camera turns in a scene that has only one look

export function makeFilm(hooks: FilmHooks) {
  let shots: Shot[] = [], t = 0, i = -1, run = false, paused = false, over = false, free = false, heard = new Set<number>(), still = 0, wait = false;
  // ---- the motor, cut open and whole, is built once for each design, and the scenes borrow it ----
  let of: MotorDesign | null = null, cut: Motor | null = null; const clear = () => { cut?.group.removeFromParent(); cut?.dispose(); cut = null; of = null; };
  const setOf = (d: MotorDesign, qty: number): Set3 => { const hall = hooks.hall()!, q = hall.shop, plain = q.work.d; if (of !== plain) { clear(); of = plain; } return { q, d: plain, real: d, qty, low: hooks.low(), materials: hooks.materials, cut: () => (cut ??= buildMotor(plain, q.work.M, sectionOf(plain), 72)), all: () => q.work.motor() }; };
  // ---- the next scenes are built while this one runs ----
  let jobs = new Map<number, { steps: Steps<Act>; act: Act | null; seen: boolean }>(), qty = 1, real: MotorDesign | null = null;
  const machineOf = (s: Shot): StationKey | null => { const hall = hooks.hall(); return s.machine && hall?.has(s.machine) ? (s.machine as StationKey) : s.act ? null : s.station; };
  const jobFor = (n: number) => { const s = shots[n]; if (!s || machineOf(s) || !s.act) return null; let j = jobs.get(n); if (!j) jobs.set(n, (j = { steps: ACTS[s.act](setOf(real!, qty)), act: null, seen: false })); return j; };
  /** One step towards scene n. True when it can come on. */
  const work = (n: number): boolean => { const s = shots[n], hall = hooks.hall()!; if (!s) return true; const at = machineOf(s); if (at) { hall.build(at); return true; } const j = jobFor(n); if (!j) return true; if (!j.act) { const r = j.steps.next(); if (r.done) j.act = r.value; return false; } if (!j.seen) { j.seen = true; hooks.ready(j.act.group); return false; } return true; };
  const forget = (keep: (n: number) => boolean) => { for (const [n, j] of jobs) if (!keep(n)) { if (j.act) { j.act.dispose(); j.act.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); } else j.steps.return(undefined as never); jobs.delete(n); } };
  /** What a filled case shows before its closures are on: no nozzle, and the charge in it. */
  const filled = (on: boolean) => { const g = hooks.hall()?.station?.group; g?.traverse((o) => { if (HIDDEN.includes(o.name)) o.visible = !on; else if (FILLED.includes(o.name)) o.visible = on; }); };
  let dressed = false;
  const enter = (n: number) => {
    const hall = hooks.hall()!, s = shots[n], at = machineOf(s); if (dressed) { filled(false); dressed = false; } if (at) { hall.show(null); hall.go(at, s.closed); if (s.closed) { filled(true); dressed = true; } } else { const j = jobs.get(n)!; jobs.delete(n); hall.show(j.act!); j.act!.enter(); /* the scene before it has given back what they share */ } forget((m) => m > n && m <= n + 1);
    i = n; heard = new Set(); free = false; still = 0; hall.part = hooks.calm ? s.still[0] : 0; hall.still(hooks.calm); if (!s.beats.some(([b]) => b < 0.05)) filmCue('scene'); hooks.on(s, n);
  };
  const aim = (s: Shot, part: number) => { if (free || (hooks.calm && still > 2)) return; const { a, b, k } = hooks.calm ? { a: s.still[1], b: s.still[1], k: 0 } : lookAt(s.views, part), p = hooks.place(a), q = k > 0 && b !== a ? hooks.place(b) : p, [pos, to, shift] = k > 0 && b !== a ? between(p, q, k) : [[...p[0]], [...p[1]], [...(p[2] ?? [0, 0])]]; if (!hooks.calm) { const w = SLOW * (2 * part - 1) * (s.views.length > 1 ? 0.5 : 1), x = pos[0] - to[0], z = pos[2] - to[2], c = Math.cos(w), e = Math.sin(w); pos[0] = to[0] + x * c + z * e; pos[2] = to[2] - x * e + z * c; } hooks.put([pos, to, shift]); };
  const api = {
    get shots() { return shots; }, get i() { return i; }, get t() { return t; }, get running() { return run; }, get paused() { return paused; }, get over() { return over; }, get waiting() { return wait; }, get free() { return free; },
    get day() { const s = shots[Math.max(0, i)]; return !s ? 0 : hooks.calm ? s.to : filmAt(shots, t).day; }, get part() { return i < 0 ? 0 : filmAt(shots, t).part; },
    start(p: Plan, d: MotorDesign) { api.stop(); real = d; qty = p.qty; shots = filmOf(p, d, (key) => !!hooks.hall()?.has(key)); t = 0; i = -1; run = true; paused = over = false; hooks.state(); },
    /** One scene alone, for a station that has just been opened. */ once(key: StationKey, closed: boolean, d: MotorDesign, n: number): boolean { const s = onceAt(key, closed, d, n); if (!s || hooks.calm) return false; api.stop(); real = d; qty = n; shots = [{ name: '', step: '', short: '', closed, away: false, still: [1, 'near'], from: 0, to: 0, at: 0, ...s }]; t = 0; i = -1; run = true; paused = over = false; return true; },
    stop() { if (!run && !over && i < 0) return; const hall = hooks.hall(); run = over = paused = false; i = -1; wait = false; if (hall) { if (dressed) filled(false); hall.part = null; hall.show(null); hall.still(hooks.calm); hall.time = 0; } dressed = false; forget(() => false); shots = []; clear(); hooks.state(); },
    pause(v = !paused) { if (!run) return; paused = v; hooks.state(); },
    /** To the beginning of scene n. */ jump(n: number) { if (!shots.length) return; const k = Math.min(shots.length - 1, Math.max(0, n)); if (over) { over = false; run = true; } paused = false; t = shots[k].at; if (k === i) { heard = new Set(); free = false; } hooks.state(); }, next() { if (i >= shots.length - 1) { t = filmLasts(shots); } else api.jump(i + 1); }, back() { api.jump(api.part * shots[Math.max(0, i)]?.secs > 1.2 ? i : i - 1); },
    /** To a moment, s: for pictures and tests. */ seek(v: number) { t = Math.max(0, v); if (over) { over = false; run = true; } },
    /** The player has taken the camera: it is theirs until the next scene. */ let() { if (run || over) free = true; },
    /** `dt` s have passed. True while something moves. */
    tick(dt: number): boolean {
      const hall = hooks.hall(); if ((!run && !over) || !hall) return false; if (hooks.held()) free = true; if (over) { aim(shots[i], 1); return false; } const end = filmLasts(shots); if (!paused && !wait && i >= 0) t = Math.min(end, t + Math.min(dt, 0.1)); const at = filmAt(shots, Math.min(t, end - 1e-6)); let n = at.i;
      if (n !== i) { if (!work(n)) { wait = true; if (i >= 0) hall.part = hooks.calm ? shots[i].still[0] : i < n ? 1 : filmAt(shots, t).part; return true; } wait = false; enter(n); }
      wait = false; const s = shots[i], part = hooks.calm ? s.still[0] : at.part; hall.part = part; s.beats.forEach(([b, name], k) => { if (!heard.has(k) && at.part >= b) { heard.add(k); if (!paused) filmCue(name); } }); aim(s, part); if (part > 0.08 && n + 1 < shots.length) work(n + 1); n = 0;
      if (++still % 4 === 0 || still < 3) hall.moved(still % 12 !== 0 && still > 2); if (t >= end - 1e-6 && run) { run = false; over = true; hooks.state(); } return !paused;
    },
  };
  return api;
}
export type Film = ReturnType<typeof makeFilm>;

/** The bar under the picture: back, pause, next, and one piece for each scene to jump to. At the end a card with the days, the cost, and the film once more. */
export function makeBar(film: () => Film, on: { again(): void; stop(): void }) {
  const icon = (d: string) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; };
  const PAUSE = 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z', PLAY = 'M8 5l11 7-11 7z', back = h('button', { type: 'button', title: 'Scene before (Left arrow)', onclick: () => film().back() }, icon('M7 5h2.5v14H7zM19 5v14l-9-7z')), hold = h('button', { type: 'button', title: 'Pause (Space)', onclick: () => (film().over ? on.again() : film().pause()) }, icon(PAUSE)), next = h('button', { type: 'button', title: 'Next scene (Right arrow)', onclick: () => film().next() }, icon('M14.5 5H17v14h-2.5zM5 5l9 7-9 7z')), list = h('ol', {}), quit = h('button', { type: 'button', title: 'Stop (Esc)', ariaLabel: 'Stop the film', onclick: () => on.stop() }, icon('M6.4 5L12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z')), box = h('div', { id: 'reel', role: 'group', ariaLabel: 'The film of the making', hidden: true }, back, hold, next, list, quit);
  back.setAttribute('aria-label', 'Scene before'); next.setAttribute('aria-label', 'Next scene'); let made: readonly Shot[] = [], fills: HTMLElement[] = [], items: HTMLButtonElement[] = [], was = '';
  const days = h('b', {}), cost = h('b', {}), count = h('p', {}), again = h('button', { type: 'button', className: 'go', onclick: () => on.again() }, 'Play again'), close = h('button', { type: 'button', onclick: () => on.stop() }, 'Close'), card = h('div', { id: 'reel-end', role: 'group', ariaLabel: 'The film is over', hidden: true }, h('dl', {}, h('div', {}, h('dt', {}, 'Time'), h('dd', {}, days)), h('div', {}, h('dt', {}, 'Cost'), h('dd', {}, cost))), count, h('p', { className: 'row' }, again, close));
  return {
    box, card, hold,
    show(yes: boolean, end: { days: string; cost: string; count: string } | null) { box.hidden = !yes; card.hidden = !end; if (end) { days.textContent = end.days; cost.textContent = end.cost; count.textContent = end.count; count.hidden = !end.count; } },
    tell() {
      const f = film(); if (made !== f.shots) { made = f.shots; fills = []; items = []; list.replaceChildren(...made.map((s, i) => { const fill = h('i', {}), b = h('button', { type: 'button', title: s.name, onclick: () => f.jump(i) }, h('span', {}, fill), h('em', {}, s.short)); b.setAttribute('aria-label', `Scene ${i + 1} of ${made.length}: ${s.name}`); const li = h('li', {}, b); li.style.flexGrow = String(s.secs); fills.push(fill); items.push(b); return li; })); }
      const now = f.over ? made.length : f.i, part = f.part; fills.forEach((e, i) => { const v = i < now ? 1 : i === now ? part : 0, w = `scaleX(${v.toFixed(3)})`; if (e.style.transform !== w) e.style.transform = w; }); const key = `${f.i} ${f.paused} ${f.over}`; if (key === was) return; was = key; items.forEach((b, i) => { if (i === f.i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); const go = f.paused || f.over; hold.replaceChildren(icon(go ? PLAY : PAUSE)); hold.title = f.over ? 'Play again' : go ? 'Go on (Space)' : 'Pause (Space)'; hold.setAttribute('aria-label', f.over ? 'Play again' : go ? 'Go on' : 'Pause'); back.disabled = f.i <= 0 && !f.over; next.disabled = f.over; if (phone()) { const o = items[f.i]?.parentElement; if (o) list.scrollTo?.({ left: o.offsetLeft - list.clientWidth / 2, behavior: 'auto' }); }
    },
  };
}
