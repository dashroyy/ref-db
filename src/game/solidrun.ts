// The way from the views to the desk of the solid model (soliddesk.ts), which stands in a background worker or, without one, on the page. The states of the firings that were looked at are kept. A firing never waits for them.
import { makeDesk, type Answer, type Body, type Built, type Job, type Shot } from './soliddesk.ts';
import type { Firing, MotorDesign } from '../lib/game/motor.ts';
import { metalFrom, spreadMetal, type Heat } from '../lib/game/heat.ts';

type Ask = Job extends infer J ? (J extends { n: number } ? Omit<J, 'n'> : never) : never;
/** Sends jobs, and hears only the answers to the newest one. */
export function makeLine(hear: (a: Answer) => void) {
  let send: ((j: Job) => void) | null = null, n = 0, last: Job | null = null; const got = (a: Answer) => { if (a.n === n) hear(a); }, here = () => { const desk = makeDesk(got, 6); send = (j) => void desk(j); };
  const open = () => { try { const w = new Worker(new URL('./solid.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (e: MessageEvent<Answer>) => got(e.data); w.onerror = () => { w.terminate(); here(); if (last) send!(last); }; send = (j) => w.postMessage(j.do === 'firing' ? { ...j, heat: undefined } : j); } catch { here(); } };
  return {
    /** A new motor or a new firing: whatever ran before is left. */
    begin(j: Ask) { if (!send) open(); last = { ...j, n: ++n } as Job; try { send!(last); } catch { here(); send!(last); } },
    /** More about the motor of the last job. */
    ask(j: Ask) { send?.({ ...j, n } as Job); },
    stop() { if (last) { last = null; send?.({ do: 'stop', n: ++n }); } },
  };
}

/** `share`: how much of the work is done, 0 to 1. `shots` grows in the order of time. `none`: there is no answer for this motor. */
export interface Course { body: Body | null; shots: Shot[]; share: number; done: boolean; none: boolean }
/** `metal`: the temperature of the metal behind the throat is known for a firing, with the heat that spreads (spreadMetal). */
export function makeSolidRun(changed: () => void, metal: () => void = () => {}) {
  const kept = new WeakMap<object, Course>(); let now: Course | null = null, fired: Firing | null = null;
  const line = makeLine((a) => { const c = now; if (!c) return; if (a.say === 'body') { c.body = a.body; c.shots.length = 0; } else if (a.say === 'shot') c.shots.push(a.shot); else if (a.say === 'share') c.share = a.share; else if (a.say === 'behind') { if (fired) { spreadMetal.set(fired, metalFrom(a.behind, fired.burnTime)); metal(); } } else if (a.say === 'end' || a.say === 'none') { c.done = true; c.share = 1; c.none = a.say === 'none'; } changed(); });
  const course = (key: object, j: Ask): Course => { const was = kept.get(key); if (was && (was.done || was === now)) return was; const c: Course = { body: null, shots: [], share: 0, done: false, none: false }; kept.set(key, c); now = c; line.begin(j); return c; };
  return {
    /** The states of this firing: all of them, or as many as there are yet. `d` is the motor as drawn, `built` how the real one differs from it, `outside` the air there, MPa. */
    of: (d: MotorDesign, f: Firing, built?: Built, outside?: number, heat?: Heat | null) => { const c = course(f, { do: 'firing', d: { ...d }, f, built, outside, heat }); if (c === now) fired = f; return c; },
    /** The mesh of a motor that has not been fired. */
    body: (d: MotorDesign) => { const c = course(d, { do: 'body', d: { ...d } }); if (c === now) fired = null; return c; },
    /** Nothing is asked for any more: what is half done is left. */
    stop() { if (now && !now.done) now = null; line.stop(); },
  };
}
