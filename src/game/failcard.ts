// The file of a lost motor (src/lib/game/failures.ts): the letter, the drawing and the papers, the evidence with its question (causecard.ts), and then the four changes, each of which can be taken back to fire
// the same motor again. The mending is done at the bench, like a lesson. Everything here follows from the model; this file only shows it.
import { type Blame, type Tally } from '../lib/game/cause.ts';
import { ITEMS, drawingOf } from '../lib/game/drawing.ts';
import { FAILURES, FAILURES_KEY, addDone, again, failureAt, fileOf, papersOf, readDone, without, type Failure } from '../lib/game/failures.ts';
import { minus } from '../lib/game/words.ts';
import { causeCard, count, verdictOf } from './causecard.ts';
import { h, svg } from './dom.ts';
import { makeWindow } from './report.ts';

let mem: string[] = [];
export const doneFiles = (): string[] => { try { mem = readDone(localStorage.getItem(FAILURES_KEY)); } catch { /* private window: it counts as long as the page is open */ } return mem; };
export const fileDone = (key: string) => { const was = doneFiles(); if (was.includes(key)) return; mem = addDone(was, key); try { localStorage.setItem(FAILURES_KEY, JSON.stringify(mem)); } catch { /* the same */ } };
/** The six files as a list, for the window of the lessons. */
export function fileList(open: (key: string) => void): Node[] {
  const done = doneFiles(), next = FAILURES.find((f) => !done.includes(f.key));
  return [h('p', {}, `Six failure investigations. In each a motor of a customer was lost. You get the drawing, the papers, the traces and the pieces. Find the decision behind it, and mend the design. They go from easy to hard.${done.length ? ` You have closed ${done.length} of ${FAILURES.length}.` : ''}`),
    h('ol', { className: 'lessons', id: 'files' }, ...FAILURES.map((f, i) => h('li', {}, h('button', { type: 'button', className: f === next ? 'next' : '', onclick: () => open(f.key) }, h('span', { className: 'ck' }, done.includes(f.key) ? '✓' : String(i + 1)), h('span', {}, f.title, h('small', {}, `${f.client}. ${f.letter[0]}`)), f === next ? h('b', {}, i ? 'Next' : 'Start here') : ''))))];
}

/** The parts on the drawing by their numbers. */
const NAMES: Record<number, string> = Object.fromEntries((Object.entries({ case: 'case', insulation: 'insulation', charge: 'charge', plug: 'front plug', lid: 'front lid', lock: 'what holds the lid', closure: 'aft closure', throat: 'throat', cone: 'exit cone', seal: 'O-ring', bolts: 'bolts', grid: 'grid' }) as [keyof typeof ITEMS, string][]).map(([k, v]) => [ITEMS[k], v]));

/** `bench`: the motor goes to the bench, with the goals of the file. */
export function makeFiles(hooks: { bench(key: string): void }) {
  const win = makeWindow('failure', 'Failure investigation'), named = new Map<string, { said: Blame | null; now: Tally | null }>(), tried = new Map<string, Map<string, { lost: boolean; say: string }>>();
  const sheet = (f: Failure) => { const q = drawingOf(f.start), box = svg('svg', { viewBox: `0 0 ${q.w} ${q.h.toFixed(2)}`, role: 'img', 'aria-label': `Section of the motor along its axis, 1:${q.scale}` }); box.innerHTML = q.svg; return h('figure', { className: 'drawn' }, box, h('figcaption', {}, `The drawing: section along the axis, 1:${q.scale}. Sizes in mm. ${q.items.map((n) => `${n} ${NAMES[n]}`).join(', ')}.${q.gone ? ` The break leaves out ${Math.round(q.gone)} mm of the charge.` : ''}`)); };
  const table = (cap: string, rows: [string, string][]) => h('div', { className: 'papers' }, h('table', {}, h('caption', {}, cap), h('tbody', {}, ...rows.map(([a, b]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, minus(b)))))));
  /** The four changes. One that was tried says what became of the motor without it. */
  const changes = (f: Failure): Node[] => {
    const all = tried.get(f.key) ?? new Map<string, { lost: boolean; say: string }>(), found = all.has(f.wrong), right = f.changes.find((c) => c.key === f.wrong)!;
    return [h('h3', {}, 'What had been changed since the last good batch'), h('p', {}, 'Four things. Press one to take it back: the same motor is made once more, and fired on the same day.'),
      h('div', { className: 'causes undo' }, ...f.changes.map((c) => { const v = all.get(c.key), old = without(f, c); return h('div', { className: v ? (v.lost ? 'gone' : 'held') : '' }, h('button', { type: 'button', 'data-back': c.key, onclick: () => { all.set(c.key, again(f, c)); tried.set(f.key, all); paint(f, `[data-back="${c.key}"]`); } }, h('b', {}, `${c.name}: ${minus(c.say(f.start))}`), h('small', {}, `Before: ${minus(c.say(old))}. “${c.why}”`)), h('p', { role: 'status' }, v ? minus(v.say) : '')); })),
      ...(found ? [h('div', { className: 'named yes', id: 'file-why' }, h('h4', {}, `It was this one: ${right.name.toLowerCase()}`), h('p', {}, minus(right.after)))] : []),
      h('div', { className: 'row' }, h('button', { type: 'button', id: 'file-bench', className: found ? 'main' : '', onclick: () => { win.close(); hooks.bench(f.key); } }, 'Mend it at the bench'), h('span', { className: 'hint' }, found ? 'Taking the change back is one way. The bench shows whether the motor then does all that it has to.' : 'You can go there before you have found it. The goals are the same.'))];
  };
  const paint = (f: Failure, focus?: string) => {
    const q = fileOf(f), i = FAILURES.indexOf(f), a = named.get(f.key), at = win.body.scrollTop, seed = 1000 * f.order.seed + f.no + 1, answer = (b: Blame | null) => { named.set(f.key, { said: b, now: b ? count(`f-${f.key.slice(0, 5)}`, f.no, b === f.blame) : null }); paint(f, '.named h4'); };
    const card = causeCard(q.evidence, { bb: q.bb, seed, no: f.no + 1, say: answer });
    win.body.replaceChildren(h('div', { className: 'file' }, h('small', {}, `File ${i + 1} of ${FAILURES.length}${doneFiles().includes(f.key) ? ', closed' : ''}`), h('h3', { className: 'file-t' }, f.title), h('div', { className: 'letter' }, ...f.letter.map((t) => h('p', {}, t)), h('p', { className: 'from' }, `${f.from}, ${f.client}`)),
      h('div', { className: 'file-two' }, sheet(f), table('The papers of the shop', papersOf(f))), ...(a ? [card[1], ...verdictOf(q.evidence, a.said, i, a.now), ...changes(f)] : card)));
    win.body.scrollTop = at; if (focus) { const to = win.body.querySelector<HTMLElement>(focus); to?.focus({ preventScroll: true }); (to?.closest('.named, .undo > div') ?? to)?.scrollIntoView({ block: 'nearest' }); }
  };
  return { open(key: string) { const f = failureAt(key); if (!f) return; paint(f); win.open(); }, box: win.box };
}
