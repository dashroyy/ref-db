// The hall on the page: the switch between the workshop and the motor with its wall, the building in steps, and which station is looked at. The page (looktest.ts) asks here whether the hall is what it draws.
import type { StationKey } from '../../lib/game/hallplan.ts';
import { makeOf, stationOf } from '../../lib/game/hallplan.ts';
import type { MotorDesign } from '../../lib/game/motor.ts';
import type { Materials } from '../materials.ts';
import type { Steps } from '../steps.ts';
import { hallSteps, type Hall } from './scene.ts';

export interface HallHooks { renderer: THREE_.WebGLRenderer; materials: Materials; design(): MotorDesign; making(): boolean; calm: boolean; /** The picture is that of the hall now, or no longer. */ changed(on: boolean): void; /** Take the view of the station. */ aim(time: number): void }
import type * as THREE_ from 'three';
const KEY = 'refdb-motor-hall';
export function makeHallView(hooks: HallHooks) {
  let want = (() => { try { return localStorage.getItem(KEY) !== 'no'; } catch { return true; } })(), hall: Hall | null = null, rising: Steps<Hall> | null = null, was: MotorDesign | null = null, shown = false, rest = 30; // frames until the next of the machines that only stand there is built
  const active = () => want && hooks.making() && !!hall;
  const tell = () => { const on = active(); document.body.dataset.hall = want && hooks.making() ? 'yes' : ''; document.body.dataset.hallReady = on ? 'yes' : ''; if (on !== shown) { shown = on; hooks.changed(on); if (on) hooks.aim(0); } };
  return {
    get on() { return active(); }, get hall() { return hall; }, get wanted() { return want; },
    /** Choose what the picture of Make shows. */
    want(v: boolean) { want = v; try { localStorage.setItem(KEY, v ? 'yes' : 'no'); } catch { /* private window */ } tell(); },
    /** Make was opened or left. */ tell,
    /** One step of the building, if there is something to build. Returns true while it goes on. */
    raise(): boolean { if (hall && active() && rest-- < 0) { rest = 9; if (hall.more()) return true; rest = 1e9; return false; } if (hall || !want || !hooks.making()) return false; rising ??= hallSteps(was = hooks.design(), hooks.materials, hooks.renderer); const r = rising.next(); if (r.done) { hall = r.value; rising = null; hall.still(hooks.calm); this.follow(true); tell(); } return true; },
    /** The motor on the bench, or how it is made, has changed. */
    follow(first = false) { const d = hooks.design(); if (!hall || (d === was && !first)) return; const a = was && !first ? makeOf(was) : null, b = makeOf(d); if (d !== was) { hall.setDesign(d); rest = 40; } was = d; const what = !a ? 'route' : (['route', 'look', 'proof', 'charge'] as const).find((k) => a[k] !== b[k]) ?? null, to = what ? stationOf(what, b) : null; if (to && hall.go(to, what === 'charge' && b.charge !== 'none') && active()) hooks.aim(first ? 0 : 1.1); },
    go(to: StationKey, closed = false) { if (hall?.go(to, closed)) hooks.aim(1.1); },
  };
}
