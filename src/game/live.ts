// The live lines: what the lines of the order would read with a change that has not been checked (lib/game/forecast.ts). The work is done beside the page, in a worker, so a drag never waits for it; without
// a worker it is done on the page in steps of a few ms. One question is out at a time and only the newest waits, so stale work is dropped. Nothing here is kept beyond the page, and nothing is sent.
//
//   makeLive(again)   want(d, o, dragging): what is known for this motor by now, and whether more is on its way. drop(): a check was made, or the change was taken back
//   foreRow(...)      the line of a size's row: the line that the row was opened for, with its number moving, and every line that the change would turn
//   markOf(m)         a small mark for a line, with its short name (also for the answers of "Is one change enough?")
import { forecastSteps, makeAsker, shortOf, type Fore, type Mark, type Turned } from '../lib/game/forecast.ts';
import type { Order } from '../lib/game/contract.ts';
import { isPlain, type MotorDesign } from '../lib/game/motor.ts';
import { hotAtEnds } from '../lib/game/usual.ts';
import { h } from './dom.ts';

/** `checks`: the newest forecast for this order, or null before the first. `exact`: it is for the motor that was asked about; else one for the motor as it is now is on its way. */
export interface Live { checks: Fore[] | null; exact: boolean }
/** ms of work on the page before it rests, without a worker. */
const SLICE = 6;

export function makeLive(again: () => void) {
  interface Q { d: MotorDesign; o: Order }
  let worker: Worker | null | undefined, shown: { d: MotorDesign; o: Order; checks: Fore[] | null } | null = null, asked: Q | null = null, waits = false; // waits: the question is held back until the hand lets go
  /** On the page, in steps: each is one firing. The full burn-back comes first, so a charge that changes along the way waits for the end of the drag (want). */
  const here = (k: number, q: Q) => { let s: ReturnType<typeof forecastSteps> | null = null; const step = () => { if (!asker.wanted(k)) return asker.heard(k, null); const from = performance.now(); try { s ??= forecastSteps(q.d, q.o); for (;;) { const r = s.next(); if (r.done) return asker.heard(k, r.value); if (performance.now() - from > SLICE) break; } } catch { return asker.heard(k, null); } setTimeout(step); }; setTimeout(step); };
  const send = (k: number, q: Q) => {
    if (worker === undefined) try { worker = new Worker(new URL('./forecast.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e: MessageEvent<{ n: number; checks: Fore[] | null }>) => asker.heard(e.data.n, e.data.checks); worker.onerror = () => { worker?.terminate(); worker = null; const o = asker.out; if (o) here(o.n, o.q); }; } catch { worker = null; }
    if (worker) worker.postMessage({ n: k, d: q.d, o: q.o }); else here(k, q);
  };
  const asker = makeAsker<Q, Fore[] | null>(send, (checks, q) => { if (checks || !shown || shown.o !== q.o) shown = { d: q.d, o: q.o, checks }; else shown = { ...shown, d: q.d }; /* one that failed leaves the last one in sight */ again(); });
  return {
    want(d: MotorDesign, o: Order, dragging: boolean): Live {
      if (asked?.d !== d || asked.o !== o) { asked = { d, o }; waits = worker === null && dragging && !isPlain(d); if (!waits) asker.ask(asked); } else if (waits && !dragging) { waits = false; asker.ask(asked); }
      const mine = shown && shown.o === o ? shown : null; return { checks: mine?.checks ?? null, exact: mine?.d === d };
    },
    drop() { if (!asked && !shown) return; asker.drop(); shown = asked = null; waits = false; },
    /** Is the work done beside the page? Null before the first question. */
    get beside() { return worker === undefined ? null : !!worker; },
  };
}

const SIGN: Record<Mark['kind'], string> = { meets: '✓', breaks: '✕', worse: '✕', leaves: '–' }, WORD: Record<Mark['kind'], string> = { meets: '', breaks: 'was met', worse: 'further off', leaves: '' };
/** A small mark for another line: a sign, the short name of the line, and a word only where the sign cannot say it. The whole sentence is its title. */
export const markOf = (m: Pick<Mark, 'kind' | 'short' | 'says'>) => h('span', { className: `lm ${m.kind}`, title: m.says, role: 'img', 'aria-label': m.says }, h('i', { 'aria-hidden': 'true' }, SIGN[m.kind]), m.short, ...(WORD[m.kind] ? [h('small', {}, WORD[m.kind])] : []));

/** One line as a size's row shows it: its name, the number of the last check, the number with the change, and the limit. */
const one = (t: Turned, own: boolean) => h('span', { className: `fl ${t.turn}${own ? ' own' : ''}`, 'data-k': `fl-${t.key}`, title: `${t.label}: ${t.is.limit}, ${t.is.when}` }, h('i', { 'aria-hidden': 'true' }, t.is.pass ? '✓' : '✕'), h('span', { className: 'w' }, own ? t.label : shortOf(t.key, t.label)), ...(t.moved && t.was ? [h('span', { className: 'o' }, t.was.value), h('span', { className: 'ar', 'aria-hidden': 'true' }, '→')] : []), h('b', { className: 'n' }, t.is.value), h('span', { className: 'l' }, `${t.is.limit}${t.key === 'heat' ? (hotAtEnds(t.is) ? ', at the ends' : ', behind the charge') : ''}`), ...(t.turn === 'broke' ? [h('small', {}, 'was met')] : t.turn === 'mended' && !own ? [h('small', {}, 'would be met')] : []));
/**
 * Under a size that is being changed. `own`: the line that the row was opened for, which stands there from the start, so that nothing jumps when its number begins to move. With it, every line that
 * the change would turn: one that was met and would be missed, and one that was missed and would be met. `busy`: a newer forecast is on its way. Null: nothing to show.
 */
export function foreRow(key: string, turns: Turned[], own: string | null, busy: boolean): HTMLElement | null {
  const mine = turns.find((t) => t.key === own), rest = turns.filter((t) => t !== mine && (t.turn === 'broke' || t.turn === 'mended')).sort((a, b) => Number(b.turn === 'broke') - Number(a.turn === 'broke')); if (!mine && !rest.length) return null;
  return h('p', { className: 'fore-row', 'data-k': `fore-${key}`, 'aria-live': 'off' }, ...(mine ? [one(mine, true)] : []), ...rest.map((t) => one(t, false)), h('span', { className: 'dots', 'aria-hidden': 'true' }, busy ? '…' : ''));
}
