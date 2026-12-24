// Keeps the solved flows of the motor on the stand and asks the background worker for the missing ones.
import { between, jetOf, jobsFor, makeRunner, sketch, type FlowJob, type Level } from '../lib/game/exhaust.ts';
import { P_AMB, type MotorDesign } from '../lib/game/motor.ts';
import { nozzlePath, sizeOf } from './geometry.ts';

export function makeFlow() {
  const store = new Map<string, Level[]>(); let highest = 8, key = '', jobs: FlowJob[] = [], share = 0, left = 0, guess: Level | null = null, run: ((j: FlowJob[]) => void) | null = null, beside = true;
  const done = (l: Level) => { const s = store.get(l.key) ?? []; if (!s.some((q) => q.p === l.p)) s.push(l); store.delete(l.key); store.set(l.key, s); if (store.size > 5) store.delete(store.keys().next().value!); };
  const part = (a: number, b: number) => { share = a; left = b; };
  const here = () => { beside = false; run = makeRunner(done, part, 7, 9); }; // no worker: a little in each frame
  const begin = () => {
    try {
      const w = new Worker(new URL('./flow.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ level?: Level; share: number; left: number }>) => { if (e.data.level) done(e.data.level); else part(e.data.share, e.data.left); };
      w.onerror = () => { w.terminate(); here(); run!(missing()); }; run = (j) => w.postMessage(j);
    } catch { here(); }
  };
  const missing = () => { const s = store.get(key) ?? []; return jobs.filter((j) => !s.some((l) => l.p === j.p)); };
  return {
    /** Solve for this motor, from its lowest useful pressure to `peak` MPa, the one nearest to `start` first. `outside`: MPa. */
    want(d: MotorDesign, peak: number, start: number, early = false, outside = P_AMB) {
      if (!run) begin(); highest = peak; if (early && !beside) return; // on the page itself, only when it is needed
      const { throatX, exitX } = nozzlePath(d), list = jobsFor(d, peak, start, { x: exitX - throatX, blend: 24 * sizeOf(d) }, outside); jobs = list; if (!list.length) { key = ''; guess = null; run!([]); return; }
      if (list[0].key !== key || !guess) { key = list[0].key; guess = sketch(list[0], jetOf(d, list[0].p, d.throatD, outside)); } run!(missing());
    },
    /** The flow at a chamber pressure. `shift` corrects ln(p) inside the nozzle where no solved case is that low or high. `solved` is false while only the stand-in is there. */
    at(p: number) { const s = store.get(key), f = s?.length ? { ...between(s, p)!, solved: true } : guess ? { a: guess, b: guess, k: 0, solved: false } : null; return f && { ...f, shift: Math.log(p / f.a.p) - f.k * Math.log(f.b.p / f.a.p) }; },
    /** How far it has got: cases solved, cases in all, and the share of the one that runs now. */
    get state() { const n = jobs.length, m = missing().length; return { n, done: n - m, share: left ? share : 0, busy: m > 0 }; },
    get peak() { return highest; }, // MPa, of the firing that was asked for
  };
}
export type Flow = ReturnType<typeof makeFlow>;
