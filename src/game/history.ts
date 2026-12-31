// The history of checks of the contract on the bench (lib/game/checks.ts): kept in this browser, read again before each change because another tab may have written,
// and shown as a window of rows, the newest first. A row brings its motor back (one step of Undo) or stands it beside the one on the bench in Compare.
import { bestCheck, lastCheckOf, readChecks, sayAgo, sayChecked, withCheck, withoutChecks, type Checked, type Checks } from '../lib/game/checks.ts';
import { sameMotor } from '../lib/game/link.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { GENERATOR } from '../lib/game/orders.ts';
import { h } from './dom.ts';
import { tally } from './found.ts';
import { makeWindow } from './report.ts';

export const CHECKS_KEY = 'refdb-motor-checks';
export interface HistoryHooks { /** The contract on the bench: its code and its title. */ order(): { code: string; title: string }; now(): MotorDesign; /** What differs between two motors, in one line. */ words(a: MotorDesign, b: MotorDesign): string; /** Lay this motor on the contract's bench and check it. */ back(c: Checked): void; /** Stand it beside the motor on the bench. */ beside?(c: Checked): void }

export function makeHistory(hooks: HistoryHooks) {
  let kept = true, all: Checks = { v: GENERATOR, by: {} }, win: ReturnType<typeof makeWindow> | null = null; const told: (() => void)[] = [];
  const read = () => { try { if (kept) all = readChecks(localStorage.getItem(CHECKS_KEY), GENERATOR); } catch { /* a private window: the list lives as long as the page */ } return all; }, write = (to: Checks) => { if (to === all) return; all = to; try { localStorage.setItem(CHECKS_KEY, JSON.stringify(all)); } catch { kept = false; } for (const f of told) f(); if (win?.box.open) paint(); };
  read(); addEventListener('storage', (e) => { if (e.key !== CHECKS_KEY) return; read(); for (const f of told) f(); if (win?.box.open) paint(); });
  const list = () => all.by[hooks.order().code] ?? [];
  const paint = () => {
    const w = win!, q = list(), o = hooks.order(), best = bestCheck(q), now = hooks.now(), t = Date.now(), uneven = q.some((c) => c.met / c.of < q[best].met / q[best].of || (c.points ?? -1) < (q[best].points ?? -1)); // where all are alike, none is the best
    w.body.replaceChildren(h('p', {}, q.length ? `Every check of ${o.title} is kept here with its result, the last ${q.length === 1 ? 'one' : q.length} of them. Bring one back and go on from there: Undo brings back the motor that you have now.` : `Nothing is checked yet for ${o.title}. Each press of “Check the design” puts a row here, with what it met and what had changed.`),
      ...(q.length ? [h('ul', { className: 'hist' }, ...q.map((c, i) => { const here = sameMotor(c.d, now), before = q[i - 1]; return h('li', { className: here ? 'hist-here' : '' },
        h('div', { className: 'hist-w' }, h('b', {}, `Check ${c.n}`), h('span', { className: c.met === c.of ? 'ok' : 'bad' }, sayChecked(c)), ...(i === best && uneven ? [h('span', { className: 'hist-best' }, 'Best so far')] : []), ...(here ? [h('span', { className: 'hist-on' }, 'On the bench')] : []), h('small', {}, `${before ? hooks.words(before.d, c.d) : 'The first check'} · ${sayAgo(c.t, t)}`)),
        ...(here ? [] : [h('div', { className: 'acts' }, h('button', { type: 'button', textContent: 'Bring back', title: `Lay the motor of check ${c.n} on the bench. Undo brings back the one that you have now`, onclick: () => { w.close(); tally('broughtback'); hooks.back(c); } }), ...(hooks.beside ? [h('button', { type: 'button', textContent: 'Beside', title: `Compare the motor of check ${c.n} with the one on the bench`, onclick: () => { w.close(); hooks.beside!(c); } })] : []))])); }).reverse())] : []));
  };
  return {
    /** A check of the contract `code` has been made. */
    add(code: string, c: Omit<Checked, 'n'>) { write(withCheck(read(), code, c)); },
    /** Its batch is delivered: the row of checks has done its work. */
    drop(code: string) { write(withoutChecks(read(), code)); },
    /** The last check of the contract, if it was of this very motor. */
    last: (code: string, d: MotorDesign) => lastCheckOf(read(), code, d),
    /** The checks of the contract on the bench, the oldest first. */
    list, changed(f: () => void) { told.push(f); },
    open() { if (!win) { document.body.append(h('dialog', { id: 'history', className: 'win' })); win = makeWindow('history', 'History of checks'); } read(); win.open(); paint(); win.body.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true }); },
  };
}
