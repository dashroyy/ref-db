// Runs a design study beside the page: a few workers share its motors, a few at a time, and the page never waits. First every motor is fired and checked, the coarse picture before the fine one, and
// then the batch of each is planned. A browser without workers does the same on the page, one motor at a time with a breath between.
import { answer, checkAt, spotsOf, type Answer, type Ask, type Job, type Spot, type Step } from '../lib/game/study.ts';
import { cue } from './sound/cue.ts';
import { tally } from './found.ts'; // it tells the page, so only where there is one: the tests run a study without

const MOST = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 2)), AT_ONCE = 3; // workers, and motors for each before it answers
interface Hand { w: Worker | null; busy: boolean; knows: number }
/** `steps`: by row and column, `at(i, j)`. The present motor is `base`. */
export interface Run { n: number; ask: Ask; base: Step | null; steps: Map<number, Step>; todo: number; done: number; state: 'going' | 'done' | 'stopped'; ms: number; /** It was stopped because another study was started. */ ousted?: true }
export const cellOf = (s: Spot) => (s.i < 0 ? -1 : s.j * 1000 + s.i);
export const stepOf = (r: Run, i: number, j = 0) => r.steps.get(j * 1000 + i);

/** `heard`: something new has come, or the run has ended. */
export function makeRunner(heard: (r: Run) => void) {
  let hands: Hand[] | null = null, run: Run | null = null, check: Spot[] = [], plan: Step[] = [], out = 0, n = 0, began = 0;
  const take = (r: Run, a: Answer) => { for (const s of a.steps) { if (s.i < 0) r.base = s; else r.steps.set(cellOf(s), s); if (s.d) plan.push(s); else r.done++; r.done++; } for (const p of a.plans) { const s = p.s.i < 0 ? r.base : r.steps.get(cellOf(p.s)); if (s) Object.assign(s.v, p.v); r.done++; } };
  const next = (): Job | null => {
    if (!run || run.state !== 'going') return null; const q: Job = { n: run.n, check: check.splice(0, AT_ONCE), plan: [], trace: run.ask.kind !== 'two' }; if (!q.check.length) q.plan = plan.splice(0, AT_ONCE).map((s) => ({ s: { i: s.i, j: s.j }, d: s.d!, pass: s.pass })); return q.check.length || q.plan.length ? q : null;
  };
  const over = () => { if (run?.state === 'going' && !check.length && !plan.length && !out) { run.state = 'done'; run.ms = performance.now() - began; if (typeof window === 'object') { tally('study'); cue('ready'); } } };
  const end = (r: Run) => { r.state = 'stopped'; r.ms = performance.now() - began; check = []; plan = []; };
  const feed = (h: Hand) => {
    if (h.busy) return; const q = next(); if (!q) return; h.busy = true; out++; const r = run!; if (h.knows !== r.n) { q.ask = r.ask; h.knows = r.n; }
    const got = (a: Answer) => { h.busy = false; if (a.n === run?.n) { out--; if (run.state === 'going') { take(run, a); over(); } heard(run); } feed(h); };
    if (h.w) { h.w.onmessage = (e: MessageEvent<Answer>) => got(e.data); h.w.onerror = () => { h.w!.terminate(); h.w = null; h.busy = false; if (q.n === run?.n) { out--; check.unshift(...q.check); /* what it had in hand is done again here */ } if (hands!.some((o) => o.w)) hands = hands!.filter((o) => o !== h); feedAll(); }; h.w.postMessage(q); }
    else { let i = 0; const all = [...q.check.map((s) => ({ check: [s], plan: [] as Job['plan'] })), ...q.plan.map((p) => ({ check: [] as Spot[], plan: [p] }))], sum: Answer = { n: q.n, steps: [], plans: [] }, one = () => { if (q.n !== run?.n) return void (h.busy = false, feed(h)); const a = answer({ n: q.n, ask: r.ask, ...all[i], trace: q.trace }); sum.steps.push(...a.steps); sum.plans.push(...a.plans); if (++i < all.length) setTimeout(one, 8); else got(sum); }; setTimeout(one, 8); }
  };
  const feedAll = () => { for (const h of hands!) feed(h); };
  const start = () => { if (hands) return; const make = (): Worker | null => { try { return new Worker(new URL('./study.worker.ts', import.meta.url), { type: 'module' }); } catch { return null; } }; const all = Array.from({ length: MOST }, make).filter((w) => w); hands = all.length ? all.map((w) => ({ w, busy: false, knows: 0 })) : [{ w: null, busy: false, knows: 0 }]; };
  return {
    get now() { return run; },
    /** One study runs at a time. One that is still going ends here, and is heard, so that its page offers to run it again. */
    go(ask: Ask): Run { start(); const was = run; if (was?.state === 'going') { end(was); was.ousted = true; } check = spotsOf(ask); plan = []; out = 0; began = performance.now(); run = { n: ++n, ask, base: null, steps: new Map(), todo: 2 * check.length, done: 0, state: 'going', ms: 0 }; feedAll(); if (was?.ousted) heard(was); return run; },
    /** No more motors are handed out. What is there stays. */
    stop() { if (run?.state === 'going') { end(run); heard(run); } },
    /** The thrust curve of one motor of a map, which the map itself does not keep. About 30 ms, so on the page. */
    trace(r: Run, s: Step) { if (!s.trace && s.d) s.trace = checkAt(r.ask, s, true).trace; return s.trace; },
  };
}
