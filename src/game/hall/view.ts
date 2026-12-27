// The hall on the page: the switch between the workshop and the motor with its wall, the building in steps, which station is looked at, the words over the picture, and "Play the plan".
// The page (looktest.ts) asks here whether the hall is what it draws.
import type * as THREE from 'three';
import type { Look } from '../../lib/game/film.ts';
import { makeOf, moneyOf, spentBy, stationOf, type StationKey } from '../../lib/game/hallplan.ts';
import type { MotorDesign } from '../../lib/game/motor.ts';
import type { Plan } from '../../lib/game/plan.ts';
import { h } from '../dom.ts';
import { phone } from '../size.ts';
import type { Place } from '../camera.ts';
import type { Materials } from '../materials.ts';
import type { Steps } from '../steps.ts';
import { hallSteps, type Hall } from './scene.ts';
import { makeBar, makeFilm } from './film/film.ts';

type View = 'near' | 'close' | 'wide';
export interface HallHooks {
  renderer: THREE.WebGLRenderer; materials: Materials; design(): MotorDesign; making(): boolean; calm: boolean; /** The picture is that of the hall now, or no longer. */ changed(on: boolean): void; /** Take a view of the station. */ aim(time: number, view?: View): void;
  /** The plan that the page shows now. */ plan(): { p: Plan } | null; /** A line in the schedule. */ mark(day: number | null): void; /** The free part of the picture has another size. */ moved(): void; /** The shaders of the hall, one after the other. */ compile(hall: Hall): Steps<void>;
  /** For the film: where the camera of the hall stands for a view, put it there, whether the player holds it, whether to show fewer parts, and the shaders of something that comes on the stage. */ place(look: Look): Place; put(p: Place): void; held(): boolean; low(): boolean; ready(o: THREE.Object3D, hall: Hall): void;
}
const KEY = 'refdb-motor-hall', NAMES: Record<StationKey, string> = { weld: 'Rolling and welding', flow: 'Flow forming', bar: 'Turning from bar', wound: 'Filament winding', store: 'The store', pt: 'Penetrant', rt: 'X-ray', ut: 'Ultrasonic', proof: 'Proof test', bench: 'The bench', gate: 'The gate', hall: 'The workshop' };
const money = (v: number) => `£${(Math.round(v / 100) * 100).toLocaleString('en-GB')}`, byId = (id: string) => document.getElementById(id)!;
export function makeHallView(hooks: HallHooks) {
  let want = (() => { try { return localStorage.getItem(KEY) !== 'no'; } catch { return true; } })(), hall: Hall | null = null, rising: Steps<Hall> | null = null, was: MotorDesign | null = null, shown = false, rest = 30, closed = false, first = true; // rest: frames until the next of the machines that only stand there is built
  const wall = byId('wall') as HTMLDetailsElement, button = byId('b-days') as HTMLButtonElement, list = byId('h-at') as HTMLSelectElement, name = h('b', {}), tick_ = h('i', {}), line = h('span', {}), date = h('p', { className: 'n', hidden: true }), halt = h('button', { type: 'button', hidden: true, onclick: () => stop() }, 'Stop'), box = h('div', { id: 'hall-say', className: 'make' }, h('p', {}, name, tick_, ' ', line), date, halt), read = h('p', { className: 'sr', role: 'status' }); byId('stage').append(box, read);
  const active = () => want && hooks.making() && !!hall, body = document.body.dataset, set = (e: HTMLElement, s: string) => { if (e.textContent !== s) e.textContent = s; };
  const tell = () => {
    const on = active(), here = hooks.making(); body.hall = want && here ? 'yes' : ''; body.hallReady = on ? 'yes' : ''; if (!here) stop(); for (const b of document.querySelectorAll<HTMLButtonElement>('[data-hall-want]')) b.setAttribute('aria-pressed', String((b.dataset.hallWant === 'yes') === want)); if (here && want && !hall) { set(name, 'Opening the workshop'); set(line, ''); }
    if (first && here) { first = false; if (want) wall.open = false; } if (on !== shown) { shown = on; hooks.changed(on); if (on) hooks.aim(0); }
  };
  /** The words over the picture: the station, and what goes on there. */
  /** A case that is printed or deposited has no station of its own yet: the hall says where it comes from, at the gate and at the lathe. */
  const ADDED: Partial<Record<StationKey, [route: string, says: string]>> = { gate: ['lpbf', 'A printed case is built at a print shop outside the house, and comes in here. The hall has no machine for it.'], bar: ['waam', 'A deposited case is laid down ring on ring outside the house. Here the lathe turns it to size.'] };
  const words = () => { const s = hall!.station; if (!s) return; const now = film.shots[Math.max(0, film.i)]; if (play && now) { set(name, now.name); set(line, now.say); set(tick_, now.ok && film.part > 0.93 ? now.ok : ''); return; } if (film.running && now) { set(name, NAMES[hall!.now]); set(line, now.say); return; } const from = !closed && ADDED[s.key]?.[0] === makeOf(hooks.design()).route ? ADDED[s.key]![1] : ''; set(name, closed && s.key === 'bench' ? 'Borescope in the port' : closed ? 'X-ray of the motor' : from && s.key === 'bar' ? 'The lathe' : NAMES[s.key]); set(line, from ? from : `${s.say()}.${s.key === 'pt' ? ' The mark is an example, not this case.' : s.key === 'rt' || (s.key === 'bench' && closed) ? ' The picture is an example.' : ''}`); };

  // ---- "Play the plan" ----
  let play: { p: Plan; money: Map<string, number> } | null = null, waiting = false; // film.ts has the film itself; here are its button, its date and its money
  const film = makeFilm({ hall: () => hall, materials: hooks.materials, calm: hooks.calm, design: hooks.design, place: hooks.place, put: hooks.put, held: hooks.held, low: hooks.low, ready: (o) => hooks.ready(o, hall!), state: () => label(), on: (s) => { closed = s.closed; if (play) { list.value = `${hall!.now}${s.closed ? '!' : ''}`; read.textContent = `Day ${Math.round(s.from)}: ${s.name}. ${s.say}`; dip(); } } }), bar = makeBar(() => film, { again: () => start(), stop: () => stop() }), veil = h('div', { id: 'reel-veil', ariaHidden: 'true' }), dip = () => { if (!hooks.calm) veil.animate?.([{ opacity: 0.8 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' }); }; byId('stage').append(veil, bar.box, bar.card);
  const label = () => { const on = waiting || (!!play && !film.over); button.textContent = on ? 'Stop' : 'Play the plan'; button.classList.toggle('on', on); body.playing = play || waiting ? 'yes' : ''; halt.hidden = !(phone() && on); const p = play?.p; bar.show(!!play, p && film.over ? { days: `${Math.round(p.days)} days`, cost: money(p.bill.total), count: p.qty > 1 ? `${p.qty} motors, ${money(p.bill.total / p.qty)} each` : 'One motor' } : null); if (play) bar.tell(); };
  const stop = () => { if (!play && !waiting) { if (film.i >= 0) film.stop(); return; } play = null; waiting = false; tick_.textContent = ''; film.stop(); hooks.mark(null); date.hidden = true; read.textContent = ''; label(); if (hall) { list.value = `${hall.now}${closed ? '!' : ''}`; if (active()) hooks.aim(0); } };
  const start = () => { const s = hooks.plan(); if (!s) return; if (!want) choose(true); if (phone() && !play) byId('stage').scrollIntoView({ block: 'center', behavior: hooks.calm ? 'auto' : 'smooth' }); wall.open = false; if (!hall) { waiting = true; label(); return; } waiting = false; play = { p: s.p, money: moneyOf(s.p) }; film.start(s.p, hooks.design()); date.hidden = false; label(); bar.hold.focus({ preventScroll: true }); };
  const tick = (dt: number) => {
    if (waiting && hall) start(); if (!play) { if (film.i >= 0 || film.running) { film.tick(dt); if (film.over) { film.stop(); hooks.aim(0, 'near'); dip(); } } words(); return; } if (hooks.plan()?.p !== play.p) { stop(); words(); return; } const { p } = play, was_ = film.over; film.tick(dt); const d = film.over ? p.days : film.day;
    if (film.over && !was_) read.textContent = `The plan has run: ${Math.round(p.days)} days and ${money(p.bill.total)} for ${p.qty > 1 ? `${p.qty} motors` : 'one motor'}.`; hooks.mark(d); set(date, `Day ${Math.round(d)} of ${Math.round(p.days)} · ${money(spentBy(p.slots, play.money, d))} of ${money(p.bill.total)}`); words(); bar.tell();
  };
  const choose = (v: boolean) => { const from = wall.open; want = v; try { localStorage.setItem(KEY, v ? 'yes' : 'no'); } catch { /* private window */ } if (!v) stop(); wall.open = !v; tell(); if (from !== wall.open) hooks.moved(); };
  button.onclick = () => (waiting || (play && !film.over) ? stop() : start()); for (const b of document.querySelectorAll<HTMLButtonElement>('[data-hall-want]')) b.onclick = () => choose(b.dataset.hallWant === 'yes');
  addEventListener('keydown', (e) => { if (e.defaultPrevented || !(play || waiting || film.i >= 0)) return; if (e.key === 'Escape') return stop(); const at = e.target as HTMLElement; if (!play || e.ctrlKey || e.metaKey || e.altKey || !(at === document.body || bar.box.contains(at) || at === button)) return; if (e.key === 'ArrowLeft') film.back(); else if (e.key === 'ArrowRight') film.next(); else if ((e.key === ' ' && at === document.body) || e.key.toLowerCase() === 'p') film.pause(); else return; e.preventDefault(); });
  const go = (to: StationKey, shut = false, time = 1.1) => { if (!hall?.go(to, shut)) return; closed = shut; rest = 40; if (!play) date.hidden = true; list.value = `${to}${shut ? '!' : ''}`; if (active()) hooks.aim(time); }; list.onchange = () => { const to = list.value; stop(); const key = to.replace('!', '') as StationKey, shut = to.endsWith('!'); go(key, shut); if (active()) film.once(key, shut, hooks.design(), hooks.plan()?.p.qty ?? 1); }; // it shows its step once with the player's own part, and then goes on
  return {
    get on() { return active(); }, get hall() { return hall; }, get wanted() { return want; }, get playing() { return play && !film.over; }, film, start, stop,
    /** Choose what the picture of Make shows. */ want: choose, /** Make was opened or left. */ tell, tick, go,
    /** One step of the building, if there is something to build. Returns true while it goes on. */
    raise(): boolean {
      if (hall) { if (!active() || play || film.running || rest-- > 0) return false; rest = 9; if (hall.more()) return true; rest = 1e9; return false; } if (!want || !hooks.making()) return false;
      rising ??= (function* () { const made = yield* hallSteps(was = hooks.design(), hooks.materials, hooks.renderer); yield* hooks.compile(made); return made; })(); const r = rising.next(); if (r.done) { hall = r.value; rising = null; hall.still(hooks.calm); this.follow(true); tell(); } return true;
    },
    /** The motor on the bench, or how it is made, has changed. */
    follow(again = false) { const d = hooks.design(); if (!hall || (d === was && !again)) return; const a = was && !again ? makeOf(was) : null, b = makeOf(d); if (d !== was) { if (film.i >= 0) stop(); hall.setDesign(d); rest = 40; } was = d; const what = !a ? 'route' : (['route', 'look', 'hip', 'proof', 'charge'] as const).find((k) => a[k] !== b[k]) ?? null; if (what) { if (a) stop(); go(stationOf(what, b), what === 'charge' && b.charge !== 'none', again ? 0 : 1.1); } },
  };
}
export type HallView = ReturnType<typeof makeHallView>;
