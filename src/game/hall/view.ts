// The hall on the page: the switch between the workshop and the motor with its wall, the building in steps, which station is looked at, the words over the picture, and "Play the plan".
// The page (looktest.ts) asks here whether the hall is what it draws.
import type * as THREE from 'three';
import { makeOf, moneyOf, playAt, scenesOf, spentBy, stationOf, PLAY, type Scene, type StationKey } from '../../lib/game/hallplan.ts';
import type { MotorDesign } from '../../lib/game/motor.ts';
import type { Plan } from '../../lib/game/plan.ts';
import { h } from '../dom.ts';
import { phone } from '../size.ts';
import type { Materials } from '../materials.ts';
import type { Steps } from '../steps.ts';
import { hallSteps, type Hall } from './scene.ts';

type View = 'near' | 'close' | 'wide';
export interface HallHooks {
  renderer: THREE.WebGLRenderer; materials: Materials; design(): MotorDesign; making(): boolean; calm: boolean; /** The picture is that of the hall now, or no longer. */ changed(on: boolean): void; /** Take a view of the station. */ aim(time: number, view?: View): void;
  /** The plan that the page shows now. */ plan(): { p: Plan } | null; /** A line in the schedule. */ mark(day: number | null): void; /** The free part of the picture has another size. */ moved(): void; /** The shaders of the hall, one after the other. */ compile(hall: Hall): Steps<void>;
}
const KEY = 'refdb-motor-hall', NAMES: Record<StationKey, string> = { weld: 'Rolling and welding', flow: 'Flow forming', bar: 'Turning from bar', wound: 'Filament winding', store: 'The store', pt: 'Penetrant', rt: 'X-ray', ut: 'Ultrasonic', proof: 'Proof test', bench: 'The bench', gate: 'The gate', hall: 'The workshop' };
const money = (v: number) => `£${(Math.round(v / 100) * 100).toLocaleString('en-GB')}`, byId = (id: string) => document.getElementById(id)!;
export function makeHallView(hooks: HallHooks) {
  let want = (() => { try { return localStorage.getItem(KEY) !== 'no'; } catch { return true; } })(), hall: Hall | null = null, rising: Steps<Hall> | null = null, was: MotorDesign | null = null, shown = false, rest = 30, closed = false, first = true; // rest: frames until the next of the machines that only stand there is built
  const wall = byId('wall') as HTMLDetailsElement, button = byId('b-days') as HTMLButtonElement, list = byId('h-at') as HTMLSelectElement, name = h('b', {}), line = h('span', {}), date = h('p', { className: 'n', hidden: true }), halt = h('button', { type: 'button', hidden: true, onclick: () => stop() }, 'Stop'), box = h('div', { id: 'hall-say', className: 'make' }, h('p', {}, name, ' ', line), date, halt), read = h('p', { className: 'sr', role: 'status' }); byId('stage').append(box, read);
  const active = () => want && hooks.making() && !!hall, body = document.body.dataset, set = (e: HTMLElement, s: string) => { if (e.textContent !== s) e.textContent = s; };
  const tell = () => {
    const on = active(), here = hooks.making(); body.hall = want && here ? 'yes' : ''; body.hallReady = on ? 'yes' : ''; if (!here) stop(); for (const b of document.querySelectorAll<HTMLButtonElement>('[data-hall-want]')) b.setAttribute('aria-pressed', String((b.dataset.hallWant === 'yes') === want)); if (here && want && !hall) { set(name, 'Opening the workshop'); set(line, ''); }
    if (first && here) { first = false; if (want) wall.open = false; } if (on !== shown) { shown = on; hooks.changed(on); if (on) hooks.aim(0); }
  };
  /** The words over the picture: the station, and what goes on there. */
  /** A case that is printed or deposited has no station of its own yet: the hall says where it comes from, at the gate and at the lathe. */
  const ADDED: Partial<Record<StationKey, [route: string, says: string]>> = { gate: ['lpbf', 'A printed case is built at a print shop outside the house, and comes in here. The hall has no machine for it yet.'], bar: ['waam', 'A deposited case is laid down ring on ring outside the house. Here the lathe turns it to size.'] };
  const words = () => { const s = hall!.station; if (!s) return; const now = play ? play.scenes[play.i] : null, from = !closed && (!now || now.key === 'case' || now.key === 'tool') && ADDED[s.key]?.[0] === makeOf(hooks.design()).route ? ADDED[s.key]![1] : ''; set(name, now ? now.name : closed && s.key === 'bench' ? 'Borescope in the port' : closed ? 'X-ray of the closed motor' : from && s.key === 'bar' ? 'The lathe' : NAMES[s.key]); set(line, from ? from : now?.away ? 'This is done in another building.' : `${s.say()}.${s.key === 'pt' ? ' The mark is an example, not this case.' : s.key === 'rt' || (s.key === 'bench' && closed) ? ' The picture is an example.' : ''}`); };

  // ---- "Play the plan" ----
  let play: { t: number; i: number; near: boolean; p: Plan; scenes: Scene[]; money: Map<string, number> } | null = null, waiting = false;
  const label = () => { button.textContent = play || waiting ? 'Stop' : 'Play the plan'; button.classList.toggle('on', !!play || waiting); body.playing = play || waiting ? 'yes' : ''; halt.hidden = !(phone() && (play || waiting)); };
  const stop = (ended = false) => { if (!play && !waiting) return; const p = play?.p; play = null; waiting = false; if (hall) hall.pace = 1; hooks.mark(null); date.hidden = !ended; if (ended && p) read.textContent = `The plan has run: ${Math.round(p.days)} days and ${money(p.bill.total)} for ${p.qty > 1 ? `${p.qty} motors` : 'one motor'}.`; else read.textContent = ''; label(); };
  const start = () => { const s = hooks.plan(); if (!s) return; if (!want) choose(true); if (phone() && !play) byId('stage').scrollIntoView({ block: 'center', behavior: hooks.calm ? 'auto' : 'smooth' }); wall.open = false; if (!hall) { waiting = true; label(); return; } waiting = false; const scenes = scenesOf(s.p); play = { t: 0, i: -1, near: true, p: s.p, scenes, money: moneyOf(s.p) }; date.hidden = false; label(); };
  const tick = (dt: number) => {
    if (waiting && hall) start(); if (!play) { words(); return; } if (hooks.plan()?.p !== play.p) { stop(); words(); return; } const { scenes, p } = play; play.t += dt; const { i, part, day } = playAt(scenes, play.t), s = scenes[i];
    if (i !== play.i) { play.i = i; play.near = true; const last = hall!.now, to = s.station === 'hall' ? last : s.station; closed = s.closed; hall!.go(to, s.closed); hall!.time = 0; const st = hall!.station; hall!.pace = st ? Math.min(2.4, Math.max(1, (0.92 * st.time) / s.secs)) : 1; if (hooks.calm) hall!.still(true); hooks.aim(hooks.calm ? 0 : 1.2, s.station === 'hall' ? 'wide' : 'near'); list.value = `${to}${s.closed ? '!' : ''}`; read.textContent = `Day ${Math.round(s.from)}: ${s.name}.`; }
    else if (play.near && !hooks.calm && s.secs > 5 && part > 0.42 && hall!.station?.close) { play.near = false; hooks.aim(1.8, 'close'); }
    const d = hooks.calm ? s.to : day; hooks.mark(d); set(date, `Day ${Math.round(d)} of ${Math.round(p.days)} · ${money(spentBy(p.slots, play.money, d))} of ${money(p.bill.total)}`); words(); if (play.t >= PLAY.seconds) stop(true);
  };
  const choose = (v: boolean) => { const from = wall.open; want = v; try { localStorage.setItem(KEY, v ? 'yes' : 'no'); } catch { /* private window */ } if (!v) stop(); wall.open = !v; tell(); if (from !== wall.open) hooks.moved(); };
  button.onclick = () => (play || waiting ? stop() : start()); for (const b of document.querySelectorAll<HTMLButtonElement>('[data-hall-want]')) b.onclick = () => choose(b.dataset.hallWant === 'yes');
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && (play || waiting) && !e.defaultPrevented) { stop(); } });
  const go = (to: StationKey, shut = false, time = 1.1) => { if (!hall?.go(to, shut)) return; closed = shut; rest = 40; if (!play) date.hidden = true; list.value = `${to}${shut ? '!' : ''}`; if (active()) hooks.aim(time); }; list.onchange = () => { stop(); go(list.value.replace('!', '') as StationKey, list.value.endsWith('!')); };
  return {
    get on() { return active(); }, get hall() { return hall; }, get wanted() { return want; }, get playing() { return play; }, start, stop,
    /** Choose what the picture of Make shows. */ want: choose, /** Make was opened or left. */ tell, tick, go,
    /** One step of the building, if there is something to build. Returns true while it goes on. */
    raise(): boolean {
      if (hall) { if (!active() || play || rest-- > 0) return false; rest = 9; if (hall.more()) return true; rest = 1e9; return false; } if (!want || !hooks.making()) return false;
      rising ??= (function* () { const made = yield* hallSteps(was = hooks.design(), hooks.materials, hooks.renderer); yield* hooks.compile(made); return made; })(); const r = rising.next(); if (r.done) { hall = r.value; rising = null; hall.still(hooks.calm); this.follow(true); tell(); } return true;
    },
    /** The motor on the bench, or how it is made, has changed. */
    follow(again = false) { const d = hooks.design(); if (!hall || (d === was && !again)) return; const a = was && !again ? makeOf(was) : null, b = makeOf(d); if (d !== was) { hall.setDesign(d); rest = 40; } was = d; const what = !a ? 'route' : (['route', 'look', 'hip', 'proof', 'charge'] as const).find((k) => a[k] !== b[k]) ?? null; if (what) { if (a) stop(); go(stationOf(what, b), what === 'charge' && b.charge !== 'none', again ? 0 : 1.1); } },
  };
}
export type HallView = ReturnType<typeof makeHallView>;
