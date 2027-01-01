// Works out, a few ms at a time, the sizes that give a line its spare (src/lib/game/sparefit.ts). One question at a time: the newest wins. What is known for a design stays known while that design lives.
import type { Order } from '../lib/game/contract.ts';
import type { Just } from '../lib/game/forecast.ts';
import type { Terms } from '../lib/game/making.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { spareFitSteps, type SpareFit } from '../lib/game/sparefit.ts';

const SLICE = 6; // ms of work on the page before it rests
export function makeSpareFits(again: () => void) {
  const known = new WeakMap<MotorDesign, Map<string, SpareFit | null>>(); let job: { d: MotorDesign; k: string; s: ReturnType<typeof spareFitSteps> } | null = null, timer = 0;
  const put = (d: MotorDesign, k: string, f: SpareFit | null) => { let m = known.get(d); if (!m) known.set(d, (m = new Map())); m.set(k, f); };
  const step = () => { timer = 0; const j = job; if (!j) return; const from = performance.now(); try { for (;;) { const q = j.s.next(); if (q.done) { put(j.d, j.k, q.value); job = null; again(); return; } if (performance.now() - from > SLICE) break; } } catch { put(j.d, j.k, null); job = null; return; } if (job === j) timer = window.setTimeout(step); };
  return {
    /** `t`: the batch, so that a fit with which it would lose more motors is not offered. */ /** The fit for this design and this line: null if there is none, undefined while it is worked out. */
    want(d: MotorDesign, o: Order, j: Pick<Just, 'key' | 'spare'>, missed = false, t?: Terms): SpareFit | null | undefined { const k = `${o.code} ${j.key} ${(j.spare ?? 0).toFixed(3)} ${missed} ${t?.floor?.key ?? ''}`, m = known.get(d); if (m?.has(k)) return m.get(k); if (job?.d !== d || job.k !== k) { job = { d, k, s: spareFitSteps(d, o, j, missed, t) }; if (!timer) timer = window.setTimeout(step); } return undefined; },
    /** For the tests of the page: do what is waiting at once. */
    finish() { while (job) { clearTimeout(timer); step(); } },
  };
}
