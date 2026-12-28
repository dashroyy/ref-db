// The thrust curve of the day on the page: what the browser keeps of it, its block over the numbers of the drawing board (sketcher.ts), and its line among the contracts (board.ts).
// The curves themselves, the distance and the words are in lib/game/daycurve.ts.
import { DAYS_KEY, bestOf, dayText, pcOff, putDay, readDays, sayDays, sayOff, type Days } from '../lib/game/daycurve.ts';
import { PAGE } from '../lib/game/career.ts';
import type { Firing, MotorDesign } from '../lib/game/motor.ts';
import { h } from './dom.ts';

/** What is kept, read once for each look: another tab may have drawn since. */
export const days = (): Days => { try { return readDays(localStorage.getItem(DAYS_KEY)); } catch { return {}; } };
/** Keep this port, if it is the nearest of its day. */
export const keepDay = (date: string, off: number, port: MotorDesign['port']) => { const was = days(), now = putDay(was, date, off, port); if (now !== was) try { localStorage.setItem(DAYS_KEY, JSON.stringify(now)); } catch { /* private window */ } };
export const bestDay = (date: string) => bestOf(days(), date);
export const dayName = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });

/** Over the numbers of the board: how far off this port is, and the best one so far. `back`: to that one, when it is not the one on the drawing. */
export function dayBox(date: string, off: number, back: (() => void) | null): Node[] {
  const best = days()[date];
  return [h('div', { className: 'dr-day', 'data-k': 'day' }, h('p', {}, h('b', {}, `Curve of ${dayName(date)}`), h('span', { className: 'n' }, `${pcOff(off)} off`)), h('p', {}, sayOff(off)),
    ...(best ? [h('p', {}, `Your best: ${pcOff(best.off)} off. `, ...(back ? [h('button', { type: 'button', className: 'textual', textContent: 'Back to it', onclick: back }), ' '] : []), h('button', { type: 'button', className: 'textual', textContent: 'Copy the result', onclick: async (e: Event) => { const b = e.currentTarget as HTMLElement, s = dayText(dayName(date), date, best.off, PAGE); try { await navigator.clipboard.writeText(s); b.textContent = 'Copied'; } catch { prompt('Copy this result', s); } setTimeout(() => { b.textContent = 'Copy the result'; }, 2500); } }))] : []))];
}
export const dayHow = (): Node => h('p', { className: 'hint', 'data-k': 'day-how' }, 'The distance is the mean one between the two curves of thrust, as a share of the mean thrust of the dashed curve. Only the port is yours: the throat, the length and the propellant are given.');
/** Among the contracts: what it is, and the way there. */
export const dayLine = (date: string, open: () => void): Node[] => [h('div', { className: 'lead' }, h('h3', {}, 'Puzzle of the day'), h('p', { className: 'hint' }, sayDays(days(), date))),
  h('div', { className: 'day-line' }, h('p', {}, 'A small puzzle, the same for everybody today. You see how a motor pushes, and you draw the hole in the charge that makes it push like that. No points.'), h('button', { type: 'button', id: 'board-curve', textContent: 'Open the drawing board', onclick: open }))];
/** The area between the two curves, as one path. */
export const gapOf = (a: Firing, b: Firing, x: (t: number) => string, y: (F: number) => string) => `M${[...a.frames.map((v) => `${x(v.t)} ${y(v.F)}`), ...[...b.frames].reverse().map((v) => `${x(v.t)} ${y(v.F)}`)].join('L')}Z`;
