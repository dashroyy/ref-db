// Keeps the states of the solid model (src/lib/game/plastic.ts) for the firings that were looked at, and has the missing ones worked out: in a background worker, or without one a slice in each pause of the page.
// A firing never waits for it. Only one is worked out at a time, and another one takes its place.
import { alongFiring, solidModel, type SolidModel, type SolidState } from '../lib/game/plastic.ts';
import type { Firing, MotorDesign } from '../lib/game/motor.ts';

/** `share`: how much of the work is done, 0 to 1. `states` grows in the order of time. `none`: there is no answer for this motor. */
export interface Course { m: SolidModel | null; states: SolidState[]; share: number; done: boolean; none: boolean }

export function makeSolidRun(changed: () => void) {
  const kept = new WeakMap<Firing, Course>(); let worker: Worker | null | undefined, n = 0, now: Course | null = null, job: { d: MotorDesign; built?: { wall: number; strength: number }; f: Firing } | null = null;
  const take = (c: Course, state: SolidState | null, share: number) => { if (state) c.states.push(state); c.share = share; changed(); }, end = (c: Course, none = false) => { c.done = true; c.none ||= none; c.share = 1; if (c === now) job = null; changed(); };
  /** On the page itself: a slice now and then, 6 ms at a time. */
  const here = (c: Course, mine: number) => {
    const { f } = job!; c.states.length = 0; let work: ReturnType<typeof alongFiring> | null = null;
    const go = () => { if (mine !== n) return; try { work ??= alongFiring(c.m!, f); const until = performance.now() + 6; do { const r = work.next(); if (r.done) return end(c); if (r.value.state) take(c, r.value.state, r.value.done / r.value.of); else c.share = r.value.done / r.value.of; } while (performance.now() < until); changed(); setTimeout(go, 12); } catch { end(c, true); } }; setTimeout(go, 12);
  };
  const begin = (c: Course) => {
    const mine = ++n, { d, built, f } = job!; if (worker === undefined) try { worker = new Worker(new URL('./solid.worker.ts', import.meta.url), { type: 'module' }); } catch { worker = null; }
    if (!worker) return here(c, mine); worker.onmessage = (e: MessageEvent<{ n: number; state?: SolidState; share?: number; end?: boolean; none?: boolean }>) => { const v = e.data; if (v.n !== n) return; if (v.none) end(c, true); else if (v.end) end(c); else take(c, v.state ?? null, v.share ?? c.share); };
    worker.onerror = () => { worker?.terminate(); worker = null; if (mine === n && job) here(c, mine); }; try { worker.postMessage({ n: mine, d: { ...d }, built, f }); } catch { worker.terminate(); worker = null; here(c, mine); }
  };
  return {
    /** The states of this firing: all of them, or as many as there are yet. `d` is the motor as drawn, `built` how the real one differs from it. */
    of(d: MotorDesign, f: Firing, built?: { wall: number; strength: number }): Course {
      const was = kept.get(f); if (was && (was.done || was === now)) return was; const c: Course = { m: solidModel(d, built), states: [], share: 0, done: false, none: false }; kept.set(f, c); now = c; job = { d, built, f }; if (!c.m) { end(c, true); return c; } begin(c); return c;
    },
    /** Nothing is asked for any more: what is half done is left. */
    stop() { if (!job) return; n++; job = null; if (now && !now.done) now = null; worker?.postMessage({ n }); },
  };
}
