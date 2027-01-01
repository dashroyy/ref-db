// The live lines: what the lines of the order would read with a change that has not been checked (lib/game/forecast.ts). The work is done beside the page, in a worker, so a drag never waits for it; without
// a worker it is done on the page in steps of a few ms. One question is out at a time and only the newest waits, so stale work is dropped. Nothing here is kept beyond the page, and nothing is sent.
//
//   makeLive(again)   want(d, o, dragging): what is known for this motor by now, and whether more is on its way. drop(): a check was made, or the change was taken back
//   foreRow(...)      the line of a size's row: the line that the row was opened for, with its number moving, and every line that the change would turn
//   markOf(m)         a small mark for a line, with its short name (also for the answers of "Is one change enough?")
import { sayLimit } from '../lib/game/linenames.ts';
import { farOver, forecastSteps, makeAsker, othersOf, shortOf, spareSays, type Forecast, type Just, type Mark, type Other, type Turned } from '../lib/game/forecast.ts';
import type { Terms } from '../lib/game/making.ts';
import type { Order } from '../lib/game/contract.ts';
import { isPlain, type MotorDesign } from '../lib/game/motor.ts';
import { hotAtEnds } from '../lib/game/usual.ts';
import { h } from './dom.ts';

/** `f`: the newest forecast for this order, or null before the first. `exact`: it is for the motor that was asked about; else one for the motor as it is now is on its way. */
export interface Live { f: Forecast | null; exact: boolean }
/** ms of work on the page before it rests, without a worker. */
const SLICE = 6;

export function makeLive(again: () => void) {
  /** `t`: the batch, for the risk. Left out where the sum would be worked out on the page while a hand is on a size: it comes when the hand lets go. */
  interface Q { d: MotorDesign; o: Order; t?: Terms }
  let worker: Worker | null | undefined, shown: { d: MotorDesign; o: Order; f: Forecast | null } | null = null, asked: Q | null = null, waits = false; // waits: the question is held back until the hand lets go
  /** For the measurements of the page: questions that the card had, those that were worked out, how long each took from the question to its answer, and the longest piece of work on the page itself, ms. */
  const stats = { wanted: 0, sent: 0, told: 0, ms: [] as number[], slice: 0 }, began = new Map<number, number>();
  /** On the page, in steps: each is one firing. The full burn-back comes first, so a charge that changes along the way waits for the end of the drag (want). */
  const here = (k: number, q: Q) => { let s: ReturnType<typeof forecastSteps> | null = null; const step = () => { if (!asker.wanted(k)) return asker.heard(k, null); const from = performance.now(), spent = () => { stats.slice = Math.max(stats.slice, performance.now() - from); }; try { s ??= forecastSteps(q.d, q.o, undefined, q.t); for (;;) { const r = s.next(); if (r.done) { spent(); return heard(k, r.value); } if (performance.now() - from > SLICE) break; } } catch { return asker.heard(k, null); } spent(); setTimeout(step); }; setTimeout(step); };
  const heard = (k: number, f: Forecast | null) => { const t = began.get(k); began.delete(k); if (t !== undefined && f) { stats.ms.push(performance.now() - t); if (stats.ms.length > 400) stats.ms.shift(); } asker.heard(k, f); };
  /** The worker is started at the check, so that it is loaded by the time of the first change. */
  const start = () => {
    if (worker === undefined) try { worker = new Worker(new URL('./forecast.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e: MessageEvent<{ n: number; f: Forecast | null }>) => heard(e.data.n, e.data.f); worker.onerror = () => { worker?.terminate(); worker = null; const o = asker.out; if (o) here(o.n, o.q); }; } catch { worker = null; }
  };
  const send = (k: number, q: Q) => { stats.sent++; began.set(k, performance.now()); start(); if (worker) worker.postMessage({ n: k, d: q.d, o: q.o, t: q.t }); else here(k, q); };
  const asker = makeAsker<Q, Forecast | null>(send, (f, q) => { stats.told++; if (f || !shown || shown.o !== q.o) shown = { d: q.d, o: q.o, f }; else shown = { ...shown, d: q.d }; /* one that failed leaves the last one in sight */ again(); });
  return {
    /** `t`: the batch of the order. With a worker the risk comes with every forecast. On the page it is one piece of 25 to 45 ms, so there it waits until the hand has let go. */
    want(d: MotorDesign, o: Order, dragging: boolean, t?: Terms): Live {
      const risk = !!t && (worker !== null || !dragging), q = (): Q => ({ d, o, ...(risk ? { t } : {}) });
      if (asked?.d !== d || asked.o !== o) { stats.wanted++; asked = q(); waits = worker === null && dragging && !isPlain(d); if (!waits) asker.ask(asked); } else if (waits && !dragging) { waits = false; asked = q(); asker.ask(asked); } else if (risk && !asked.t) { asked = q(); asker.ask(asked); /* the hand has let go: now with the risk */ }
      const mine = shown && shown.o === o ? shown : null; return { f: mine?.f ?? null, exact: mine?.d === d };
    },
    drop() { if (!asked && !shown) return; asker.drop(); shown = asked = null; waits = false; }, warm: start,
    /** Is the work done beside the page? Null before the first question. */
    get beside() { return worker === undefined ? null : !!worker; }, stats,
  };
}

const SIGN: Record<Mark['kind'], string> = { meets: '✓', breaks: '✕', worse: '✕', leaves: '–' }, WORD: Record<Mark['kind'], string> = { meets: '', breaks: 'was met', worse: 'further off', leaves: '' };
/** A small mark for another line: a sign, the short name of the line, and a word only where the sign cannot say it. The whole sentence is its title. */
export const markOf = (m: Pick<Mark, 'kind' | 'short' | 'says'>) => h('span', { className: `lm ${m.kind}`, title: m.says, role: 'img', 'aria-label': m.says }, h('i', { 'aria-hidden': 'true' }, SIGN[m.kind]), m.short, ...(WORD[m.kind] ? [h('small', {}, WORD[m.kind])] : []));

const placeOf = (t: Turned) => (t.key === 'heat' ? (hotAtEnds(t.is) ? ', at the ends' : ', behind the charge') : '');
/** The line that a size's row was opened for: its short name, the number of the last check, the number with the change, and the limit. It is short enough for one line, so the slider under it stays where the hand has it, and nothing of it is cut: what does not fit goes to a second line. Its tick or cross is that of the check, to the last digit; a word says when it stands on its limit or is met only just. */
const unitOf = (v: string) => /[^\d.,−-].*$/.exec(v)?.[0] ?? '', bare = (was: string, is: string) => (unitOf(was) && unitOf(was) === unitOf(is) ? was.slice(0, was.length - unitOf(was).length) : was); // 211 → 373 °C: the unit once
const one = (t: Turned, just: boolean) => h('span', { className: `fl own ${t.turn}`, 'data-k': `fl-${t.key}`, title: `${t.label}: ${sayLimit(t.is.limit)}, ${t.is.when}` }, h('i', { 'aria-hidden': 'true' }, t.is.pass ? '✓' : '✕'), h('span', { className: 'w' }, shortOf(t.key, t.label)), ...(t.moved && t.was ? [h('span', { className: 'o' }, bare(t.was.value, t.is.value)), h('span', { className: 'ar', 'aria-hidden': 'true' }, '→')] : []), h('b', { className: 'n' }, t.is.value), h('span', { className: 'l' }, `${t.is.limit}${placeOf(t)}`), ...(t.turn === 'broke' ? [h('small', {}, 'was met')] : t.is.pass && just ? [h('small', { className: 'just' }, 'only just')] : t.edge ? [h('small', { className: 'just' }, 'on its limit')] : farOver(t.key, t.is) ? [h('small', { className: 'much', 'data-k': 'much' }, 'far more than asked')] : []));
const SAYS: Record<Other['kind'], (l: string) => string> = { breaks: (l) => `“${l}” was met, and would be missed`, meets: (l) => `“${l}” was missed, and would be met`, edge: (l) => `“${l}” stands right on its limit`, just: (l) => `“${l}” would be met, but only just: the batch needs more spare` };
/** Another line, as a mark with its number: the heat with its place, because the row that moves it depends on that. A line on its limit keeps one mark while it hovers there, so nothing flickers. */
const other = ({ t, kind }: Other) => { const says = `${SAYS[kind](t.label)}: ${t.is.value}${placeOf(t)} (${sayLimit(t.is.limit)})`, calm = kind === 'edge' || kind === 'just'; return h('span', { className: `lm ${calm ? 'worse' : kind}`, 'data-k': `fl-${t.key}`, title: says, role: 'img', 'aria-label': says }, h('i', { 'aria-hidden': 'true' }, calm ? '≈' : kind === 'breaks' ? '✕' : '✓'), shortOf(t.key, t.label), h('b', {}, `${t.is.value}${placeOf(t)}`), ...(kind === 'breaks' ? [h('small', {}, 'was met')] : kind === 'edge' ? [h('small', {}, 'on its limit')] : kind === 'just' ? [h('small', {}, 'only just')] : [])); };
/**
 * Under a size that is being changed. `own`: the line that the row was opened for. It stands there from the check on with a second line for the others, so that nothing jumps when its number begins to
 * move. The others (othersOf): every line that the change would turn, one that stands on its limit, and one that is met only just. `just`: the lines that are met with too little spare for the batch.
 * `held`: the hottest place of the case has moved to where another row holds it; that row is named, and a press goes there. `busy`: a newer forecast is on its way. Null: nothing to show.
 */
export function foreRow(key: string, turns: Turned[], own: string | null, busy: boolean, just: Just[] = [], held?: { says: string; row: string; go(): void } | null): HTMLElement | null {
  const mine = turns.find((t) => t.key === own), rest = othersOf(turns, own, just), mineJust = mine?.is.pass ? just.find((j) => j.key === mine.key) : undefined, told = mineJust ?? just.find((j) => rest.some((o) => (o.kind === 'just' || o.kind === 'edge') && o.t.is.pass && o.t.key === j.key)); if (!mine && !rest.length && !held) return null; // told: the line whose spare is said here, because on a phone the card with its sentence is out of sight
  return h('div', { className: 'fore-row', 'data-k': `fore-${key}` }, ...(mine ? [one(mine, !!mineJust)] : []),
    h('p', {}, ...(mineJust && spareSays(mineJust) ? [h('span', { className: 'spare', 'data-k': 'spare' }, spareSays(mineJust))] : []), ...(held ? [h('span', { className: 'held-by', 'data-k': 'held-by' }, held.says, h('button', { type: 'button', className: 'textual', onclick: held.go }, held.row), '.')] : []), ...rest.map(other), ...(told && told !== mineJust && spareSays(told) ? [h('span', { className: 'spare', 'data-k': 'spare' }, spareSays(told))] : []), ...(!rest.length && !held && !mineJust ? [h('span', { className: 'none' }, 'The other lines stay as they were.')] : []), h('span', { className: 'dots', 'aria-hidden': 'true' }, busy ? '…' : '')));
}
