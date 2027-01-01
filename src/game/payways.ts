// Works out, one change at a time, what would bring this very motor points (src/lib/game/pays.ts), beside the page. One question at a time: the newest wins, and what is known for a motor in its contract stays known.
import type { BurnBack } from '../lib/grain.ts';
import type { Terms } from '../lib/game/making.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { paysSteps, type Way } from '../lib/game/pays.ts';
import { idOf } from '../lib/game/contract.ts';

const MOST = 40, known = new Map<string, Way[]>(), again = new Set<() => void>(); let job: { k: string; s: ReturnType<typeof paysSteps>; /** Nothing came of the rows that are tried first, and all others are tried now. */ soFar?: Way[] } | null = null, timer = 0, busy = false;
const keyOf = (d: MotorDesign, t: Terms) => `${t.order?.code} ${t.order?.seed} ${t.qty} ${t.floor?.key ?? ''} ${idOf(d)}`, put = (k: string, w: Way[]) => { if (known.size >= MOST) known.delete(known.keys().next().value!); known.set(k, w); };
/** One step, 10 to 40 ms, and then the page rests. A motor that cannot be worked out names nothing. */
const step = () => { timer = 0; const j = job; if (!j) return; try { const q = j.s.next(); if (q.done) { put(j.k, q.value); job = null; } else if (q.value) j.soFar = q.value; } catch { put(j.k, []); job = null; } if (job) timer = window.setTimeout(step, busy ? 150 : 4); else for (const f of again) f(); };
/** The changes that bring points, or undefined while they are worked out. */
export function paysNow(d: MotorDesign, bb: BurnBack, t: Terms): Way[] | undefined { const k = keyOf(d, t), old = known.get(k); if (old) return old; if (job?.k !== k) { job = { k, s: paysSteps(d, bb, t) }; if (!timer) timer = window.setTimeout(step, 30); } return undefined; }
/** The motor has been changed and not checked, so nobody waits for the answer: the work goes on, and leaves the page to the hand that types. */
export const paysCalm = (v: boolean) => { busy = v; };
/** The same at once, for the report of a batch: by then it is known, because the work begins with the first of its firings. It never waits for the long search over every other row: the sentence says what was tried. */
export function paysAtOnce(d: MotorDesign, bb: BurnBack, t: Terms): Way[] { let w = paysNow(d, bb, t); while (!w) { if (job?.soFar) return job.soFar; clearTimeout(timer); step(); w = paysNow(d, bb, t); } return w; }
export const onPays = (f: () => void) => { again.add(f); };
