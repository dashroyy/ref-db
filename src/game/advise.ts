// "Is one change enough?": the question at the end of the row under a missed line (cureRow of panel.ts). That row names what moves the line. The search (advice.ts) tries it on this motor, and other
// rows too, and says which of them is enough alone and what it would cost elsewhere. It names rows and lines, never the direction or the amount. It runs beside the page, or in small steps on it.
//
//   makeAdviser(hooks)  row(line, cures, design, order): the row for a line that a check has just found missing. shut(): another order came
import { look, wayOf, type Advice, type Found, type Row } from '../lib/game/advice.ts';
import type { Cure } from '../lib/game/begin.ts';
import { idOf, type Line, type Order } from '../lib/game/contract.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { lessonOfLine } from '../lib/game/next.ts';
import { h } from './dom.ts';
import { textLink } from './usualcard.ts';

/** `go`: to the row that a name stands for. `again`: draw the card again. */
export interface AdviserHooks { go(r: Row): void; again(): void; learn(key: string): void; say(text: string): void }

/** The row of one line: a word before the names, the names, and what comes after them. */
export const cureBox = (key: string, head: string, names: Cure[], go: (c: Cure) => void, ...after: Node[]) => h('div', { className: 'cure', 'data-k': `cure-${key}`, tabIndex: -1 }, ...(names.length ? [h('span', {}, head)] : []), ...names.map((c) => cureName(key, c, go)), ...after);
const cureName = (key: string, c: Cure, go: (c: Cure) => void) => h('button', { type: 'button', className: 'textual', 'data-k': `cure-${key}-${c.key}`, title: c.choice ? 'Opens the list of its options' : 'Goes to its row', onclick: () => go(c) }, h('span', {}, c.label), ...(c.choice ? [] : [h('small', {}, c.now)]));

export function makeAdviser(hooks: AdviserHooks) {
  interface Ask { id: string; d: MotorDesign; o: Order; l: Line }
  const open = new Set<string>(), known = new Map<string, Found>(), queue: Ask[] = []; let now: Ask | null = null, n = 0, worker: Worker | null | undefined;
  const heard = (f: Found) => { if (!now) return; const { id, l } = now; known.delete(id); known.set(id, f); if (known.size > 40) known.delete(known.keys().next().value!); if (f.done) { now = null; const k = f.list.length; hooks.say(k ? `One change can be enough for “${l.label}”: ${k === 1 ? 'one way' : `${k} ways`}.` : f.burst ? `“${l.label}” is cut short by the burst.` : `No single change is enough for “${l.label}”.`); } hooks.again(); next(); };
  const here = (q: Ask, k: number) => void look(q.d, q.o, q.l.key, { slice: 12, rest: 12, tell: (f) => { if (k === n) heard(f); }, wanted: () => k === n });
  const next = () => {
    if (now || !queue.length) return; const q = (now = queue.shift()!), k = ++n;
    if (worker === undefined) try { worker = new Worker(new URL('./advice.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e: MessageEvent<{ n: number; f: Found }>) => { if (e.data.n === n) heard(e.data.f); }; } catch { worker = null; }
    if (!worker) return here(q, k); worker.onerror = () => { worker?.terminate(); worker = null; if (now) here(now, ++n); }; worker.postMessage({ n: k, d: q.d, o: q.o, key: q.l.key });
  };
  /** Nobody asks for the answers about another motor any more. */
  const drop = (id: string) => { queue.splice(0, queue.length, ...queue.filter((q) => q.id.startsWith(id))); if (now && !now.id.startsWith(id)) { now = null; n++; worker?.postMessage({ n }); } };

  const said = (key: string, ...text: (Node | string)[]) => h('p', { 'data-k': `said-${key}`, className: 'hint' }, ...text);
  const goto = hooks.go as (c: Cure) => void, name = (r: Row) => textLink(r.label, () => hooks.go(r));
  /** What there is to say about a change beside its name: a second row that goes with it, and what happens to the other lines. */
  const note = (d: MotorDesign, a: Advice): HTMLElement[] => { const w = wayOf(d, a), more = w.rows.slice(1); if (!more.length && !w.note) return []; return [said(a.kind, `${w.rows[0].label}: `, ...more.flatMap((r, i) => [i ? ' and ' : 'together with ', name(r)]), `${more.length && w.note ? ', ' : ''}${w.note}.`)]; };
  const answer = (l: Line, d: MotorDesign, cures: Cure[], f: Found): HTMLElement => {
    const fixed = (...after: Node[]) => cureBox(l.key, 'Change', cures, goto, ...after); if (f.burst) return fixed(said('burst', 'The motor bursts in one of its firings, and that alone cuts this line short. Put the line on the burst right first.'));
    if (f.list.length) { const free = f.list.filter((a) => !a.breaks.length && !a.worse.length), dear = f.list.filter((a) => !free.includes(a)), names = (all: Advice[]) => all.map((a) => wayOf(d, a).rows[0]), also = cures.filter((c) => !f.list.some((a) => wayOf(d, a).rows.some((r) => r.key === c.key))); return cureBox(l.key, !free.length ? 'Enough, but at a price' : free.length > 1 ? 'Each is enough' : 'This is enough', names(free.length ? free : dear), goto, ...(free.length && dear.length ? [h('span', { className: 'then' }, 'Enough, but at a price'), ...names(dear).map((r) => cureName(l.key, r, goto))] : []), ...(f.done && also.length ? [h('span', { className: 'then' }, also.length === 1 ? 'Also moves it' : 'Also move it'), ...also.map((c) => cureName(l.key, c, goto))] : []), ...[...free, ...dear].flatMap((a) => note(d, a)), ...(f.done ? [] : [said('more', 'Looking for others…')])); }
    const lesson = lessonOfLine(l.key), learn = lesson ? [said('lesson', 'There is a lesson on it: ', textLink(lesson.title, () => hooks.learn(lesson.key)), '.')] : [], w = f.near && wayOf(d, f.near);
    return fixed(...(w ? [said('near', 'No single change is enough. Nearest comes ', ...w.rows.flatMap((r, i) => [...(i ? [' together with '] : []), name(r)]), `${w.note ? `, ${w.note}` : ''}.${f.near!.stop ? ` Further on it would cost “${f.near!.stop.label}”.` : ''}`)] : [said('none', 'No single change is enough, and none comes near. It takes two or more together.')]), ...learn);
  };
  return {
    row(l: Line, cures: Cure[], d: MotorDesign, o: Order): HTMLElement {
      const base = `${o.code} ${o.seed} ${idOf(d)} `, id = base + l.key, is = open.has(l.key), f = known.get(id);
      if (!is) return cureBox(l.key, 'Change', cures, goto, h('button', { type: 'button', className: 'textual ask', 'data-k': `ask-${l.key}`, title: 'Tries one row after another on this motor. It costs nothing', onclick: () => { open.add(l.key); hooks.again(); const box = document.querySelector<HTMLElement>(`#card [data-k='cure-${l.key}']`); if (box) box.focus({ preventScroll: true }); } }, 'Is one change enough?'));
      drop(base); if (!f?.done && now?.id !== id && !queue.some((q) => q.id === id)) { queue.push({ id, d, o, l }); queueMicrotask(next); }
      return f && (f.done || f.list.length) ? answer(l, d, cures, f) : cureBox(l.key, 'Change', cures, goto, said('more', 'Trying one change after another…'));
    },
    shut() { open.clear(); drop('\0'); },
  };
}
