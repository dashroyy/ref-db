// "Is one change enough?": the question at the end of the row under a missed line (cureRow of panel.ts). That row names what moves the line. The search (advice.ts) tries it on this motor, and other
// rows too, and says which of them is enough alone and what it would cost elsewhere. It names rows and lines, never the direction or the amount; only where every row has its price, so that one line after the other leads round in a circle, one key sets two or three sizes together, and where no sizes are enough one choice with them (bothfit.ts). It runs beside the page, or in small steps on it.
//
//   makeAdviser(hooks)  row(line, cures, design, order, missed): the row for a line that a check has just found missing. kept(...): the same after a change, as it was told, and nothing is asked. shut(): another order came
// One way of an answer reads at a glance: its rows, then a small mark for each other line that it meets, breaks, sets further off or leaves (markOf of live.ts), and words only where a mark cannot say it.
import { bothSays, look, once, rowId, rowsOf, wayOf, whyNot, withOf, type Advice, type Found, type Lost, type Row } from '../lib/game/advice.ts';
import type { BothFit } from '../lib/game/bothfit.ts';
import { marksOf } from '../lib/game/forecast.ts';
import { pairOf } from '../lib/game/pairs.ts';
import { pounds } from '../lib/game/making.ts';
import { markOf } from './live.ts';
import type { Cure } from '../lib/game/begin.ts';
import { idOf, type Line, type Order } from '../lib/game/contract.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { lessonOfLine } from '../lib/game/next.ts';
import { h } from './dom.ts';
import { textLink } from './usualcard.ts';
import { ask, saysOf } from './words.ts';

/** `go`: to the row that a name stands for. `again`: draw the card again. */
export interface AdviserHooks { /** `line`: the missed line under which the name was pressed. */ go(r: Row, line?: string): void; /** Rows that go together are moved as one step: the tick under the first of them is set, and the hand is led there (lib/game/pairs.ts). */ pair?(kind: 'cover' | 'nozzle' | 'length', line: string): void; again(): void; /** Sets sizes that go together, as one change that one Undo takes back. */ set?(d: MotorDesign): void; learn(key: string): void; /** Opens the design helper, which drafts motors for the contract on the bench. */ helper?(): void; say(text: string): void; /** The choices that the player has made on this order, by their keys: an answer never names one of them. “Is one change enough?” answered “Case material” to somebody who had just chosen the material. */ made?(): string[] }

/** The row of one line: a word before the names, the names, and what comes after them. */
export const cureBox = (key: string, head: string, names: Cure[], go: (c: Cure, line?: string) => void, ...after: Node[]) => h('div', { className: 'cure', 'data-k': `cure-${key}`, tabIndex: -1 }, ...(names.length ? [h('span', {}, head)] : []), ...once(names).map((c) => cureName(key, c, go)), ...after);
/** The row of a line that is not the first to put right: one word, which opens it. */
export const cureShut = (key: string, label: string, open: () => void) => h('div', { className: 'cure shut', 'data-k': `cure-${key}`, tabIndex: -1 }, h('button', { type: 'button', className: 'textual', 'data-k': `open-${key}`, 'aria-expanded': 'false', 'aria-label': `Change: the rows that move “${label}”`, onclick: () => { open(); document.querySelector<HTMLElement>(`#card [data-k='cure-${key}']`)?.focus({ preventScroll: true }); } }, h('span', {}, 'Change')));
/** A name under a line. Its meaning is one rest of the pointer away, or one tap on the "?" behind it (words.ts): somebody who does not know the word has not been to its row yet. */
const cureName = (key: string, c: Cure, go: (c: Cure, line?: string) => void) => { const says = saysOf(c.label), b = h('button', { type: 'button', className: 'textual', 'data-k': `cure-${key}-${c.key}`, ...(says['data-say'] ? says : { title: c.choice ? 'Opens the list of its options' : 'Goes to its row' }), onclick: () => go(c, key) }, h('span', {}, c.label), ...(c.choice ? [] : [h('small', {}, c.now)])); return says['data-say'] ? h('span', { className: 'cure-w' }, b, ask(c.label)!) : b; };

export function makeAdviser(hooks: AdviserHooks) {
  interface Ask { id: string; d: MotorDesign; o: Order; l: Line }
  const open = new Set<string>(), known = new Map<string, Found>(), queue: Ask[] = []; let now: Ask | null = null, n = 0, worker: Worker | null | undefined;
  /** Without the ways that would take back a choice of the player's own. */
  const own = (f: Found): Found => { const made = hooks.made?.() ?? [], list = made.length ? f.list.filter((a) => !made.includes(a.kind)) : f.list; return list.length === f.list.length ? f : { ...f, list }; };
  const heard = (f: Found) => { if (!now) return; const first = f.both === undefined || f.both === 'wait'; const { id, l } = now; known.delete(id); known.set(id, f); if (known.size > 40) known.delete(known.keys().next().value!); if (f.done && !first) { now = null; if (f.both) hooks.say(`Changes that go together were found for “${l.label}”.`); } else if (f.done) { if (f.both !== 'wait') now = null; const k = own(f).list.length; hooks.say(k ? `One change can be enough for “${l.label}”: ${k === 1 ? 'one way' : `${k} ways`}.` : f.burst ? `“${l.label}” is cut short by the burst.` : `No single change is enough for “${l.label}”.`); } hooks.again(); if (!now) next(); };
  const here = (q: Ask, k: number) => void look(q.d, q.o, q.l.key, { slice: 12, rest: 12, tell: (f) => { if (k === n) heard(f); }, wanted: () => k === n });
  const next = () => {
    if (now || !queue.length) return; const q = (now = queue.shift()!), k = ++n;
    if (worker === undefined) try { worker = new Worker(new URL('./advice.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e: MessageEvent<{ n: number; f: Found }>) => { if (e.data.n === n) heard(e.data.f); }; } catch { worker = null; }
    if (!worker) return here(q, k); worker.onerror = () => { worker?.terminate(); worker = null; if (now) here(now, ++n); }; worker.postMessage({ n: k, d: q.d, o: q.o, key: q.l.key });
  };
  /** Nobody asks for the answers about another motor any more. */
  const drop = (id: string) => { queue.splice(0, queue.length, ...queue.filter((q) => q.id.startsWith(id))); if (now && !now.id.startsWith(id)) { now = null; n++; worker?.postMessage({ n }); } };

  const said = (key: string, ...text: (Node | string)[]) => h('p', { 'data-k': `said-${key}`, className: 'hint' }, ...text);
  const goto = hooks.go as (c: Cure, line?: string) => void;
  /** What there is to say about a change beside its name, at a glance: its rows (those that go together joined by +), a mark for each other line, and the words that no mark can say. `at`: the motor whose rows are named, after a change. `all`: say it even if there is only the row. */
  const note = (d: MotorDesign, a: Advice, name: (r: Row) => Node | string, l: Line, missed: Lost[], at: MotorDesign, all = false): HTMLElement[] => {
    const rows = at === d ? wayOf(d, a).rows : rowsOf(a.kind, at), marks = marksOf(a, missed, l.key), words = [rows.length > 2 ? 'all together' : rows.length > 1 ? 'both together' : '', withOf(d, a), a.dear ? `about ${pounds(a.dear)} more for each motor` : ''].filter(Boolean).join(', '); if (!rows.length || (!all && rows.length < 2 && !words && marks.every((m) => m.kind === 'leaves'))) return [];
    const pair = pairOf(a.kind), step = pair && hooks.pair && (rows.length > 1 || (pair !== 'cover' && words)) ? [h('button', { type: 'button', className: 'textual step', 'data-k': `step-${a.kind}`, title: 'Sets the tick under the row, so that what goes with it moves along. The size is still yours to find', onclick: () => hooks.pair!(pair, l.key) }, 'As one step')] : []; // what goes together is one step with one key
    return [h('p', { 'data-k': `said-${a.kind}`, className: 'hint way' }, h('span', { className: 'rows' }, ...rows.flatMap((r, i) => [...(i ? [' + '] : []), name(r)])), ...marks.map(markOf), ...(words ? [h('small', {}, words)] : []), ...step)];
  };
  /** Where it takes two: the two rows that come nearest together, by name. No direction, no amount, and no promise that they are enough. */
  const twoRows = (f: Found, d: MotorDesign, at: MotorDesign, name: (r: Row) => Node | string): HTMLElement[] => { const rows = (f.two?.kinds ?? []).flatMap((kind) => rowsOf(kind, f.two!.d).slice(0, 1)), here = (r: Row) => rowsOf(r.key, at).some((q) => rowId(q) === rowId(r)); return rows.length === 2 && rowId(rows[0]) !== rowId(rows[1]) ? [said('two', 'The two that come nearest together: ', ...rows.flatMap((r, i) => [...(i ? [' + '] : []), here(r) ? name(r) : r.label /* a size that comes with the choice has no row yet */]), '.')] : []; };
  /** Sizes that go together, where no row is enough without a price: one key sets them. Once the motor has changed they belong to another one, and the key is gone. */
  /** "Two sizes moved together are", "Another propellant and two sizes together are": what the key moves. */
  const whatOf = (rows: BothFit['rows']) => { const c = rows.filter((r) => r.choice).length, n = rows.length - c, sizes = `${['No', 'One', 'Two', 'Three'][n]} size${n === 1 ? '' : 's'}`; return !c ? `${sizes} moved${n > 1 ? ' together are' : ' is'}` : n ? `One choice and ${sizes.toLowerCase()} changed together are` : 'One other choice is'; };
  const both = (f: Found, l: Line, d: MotorDesign, missed: Lost[], at: MotorDesign): HTMLElement[] => { const b = f.both; if (!b || at !== d || !hooks.set) return []; if (b === 'wait') return [said('both', 'Looking for changes that go together…')]; const left = missed.filter((q) => b.left.includes(q.key));
    return [said('both', `${whatOf(b.rows)} enough, and no other line is lost${left.length ? `. ${left.map((q) => `“${q.label}”`).join(' and ')} ${left.length > 1 ? 'stay' : 'stays'} to be met` : ''}${b.dear ? `. About ${pounds(b.dear)} more for each motor` : ''}:`), h('button', { type: 'button', className: 'wide fit-spare', 'data-k': 'both-key', title: `Sets all of this together, so that “${l.label}” is met. Undo brings the motor back`, onclick: () => hooks.set!(b.design) }, `Set together: ${bothSays(d, b)}`)]; };
  const answer = (l: Line, d: MotorDesign, cures: Cure[], f: Found, missed: Lost[] = [], at = d): HTMLElement => {
    const linked: Row[] = [], name = (r: Row) => { const was = linked.some((q) => rowId(q) === rowId(r)); linked.push(r); return was ? r.label : textLink(r.label, () => hooks.go(r, l.key)); }, wayOf_ = (a: Advice) => (at === d ? wayOf(d, a).rows : rowsOf(a.kind, at)); // a row that has its link in this line already is only named
    const fixed = (...after: Node[]) => cureBox(l.key, 'Change', cures, goto, ...after); if (f.burst) return fixed(said('burst', 'The motor bursts in one of its firings, and that alone cuts this line short. Put the line on the burst right first.'));
    if (f.list.length) { const free = f.list.filter((a) => !a.breaks.length && !a.worse.length && !a.dear), dear = f.list.filter((a) => !free.includes(a)), names = (all: Advice[]) => once(all.flatMap((a) => wayOf_(a).slice(0, 1))), first = names(free.length ? free : dear), second = free.length ? once(names(dear), first) : [], also = cures.filter((c) => !f.list.some((a) => wayOf_(a).some((r) => r.key === c.key))); linked.push(...first, ...second, ...(f.done ? also : [])); return cureBox(l.key, !free.length ? 'Enough, but at a price' : first.length > 1 ? 'Each is enough' : 'This is enough', first, goto, ...(second.length ? [h('span', { className: 'then' }, 'Enough, but at a price'), ...second.map((r) => cureName(l.key, r, goto))] : []), ...(f.done && also.length ? [h('span', { className: 'then' }, also.length === 1 ? 'Also moves it' : 'Also move it'), ...also.map((c) => cureName(l.key, c, goto))] : []), ...[...free, ...dear].flatMap((a) => note(d, a, name, l, missed, at)), ...both(f, l, d, missed, at), ...(f.done ? [] : [said('more', 'Looking for others…')])); }
    const lesson = lessonOfLine(l.key), learn = lesson ? [said('lesson', 'There is a lesson on it: ', textLink(lesson.title, () => hooks.learn(lesson.key)), '.')] : [], w = f.near ? note(d, f.near, name, l, missed, at, true) : [];
    // and why: how far the nearest gets and what stops it, or what the changes that would get there cost (whyNot)
    const why = whyNot(f); linked.push(...cures); return fixed(...(w.length ? [said('near', 'No single change is enough. Nearest comes:'), ...w, ...(why ? [said('why', why)] : [])] : [said('none', `No single change is enough, and none comes near.${why && ` ${why}`} It takes two or more together.`), ...(f.both && f.both !== 'wait' ? [] : twoRows(f, d, at, name))]), ...both(f, l, d, missed, at), ...learn, ...(hooks.helper && !w.length && !f.both ? [said('helper', 'Or let the ', textLink('design helper', () => hooks.helper!()), ' draft a motor for this contract, and go on from there.')] : [])); // the second contract of the campaign ends here for whoever changes one row after another: 9 checks, and no row left that brings its lines closer
  };
  return {
    /** `missed`: the lines that the check found missed, for the marks of an answer. */
    row(l: Line, cures: Cure[], d: MotorDesign, o: Order, missed: Lost[] = []): HTMLElement {
      const base = `${o.code} ${o.seed} ${idOf(d)} `, id = base + l.key, is = open.has(l.key), f = known.get(id);
      if (!is) return cureBox(l.key, 'Change', cures, goto, h('button', { type: 'button', className: 'textual ask', 'data-k': `ask-${l.key}`, title: 'Tries one row after another on this motor. It costs nothing', onclick: () => { open.add(l.key); hooks.again(); const box = document.querySelector<HTMLElement>(`#card [data-k='cure-${l.key}']`); if (box) box.focus({ preventScroll: true }); } }, 'Is one change enough?'));
      drop(base); if (!f?.done && now?.id !== id && !queue.some((q) => q.id === id)) { queue.push({ id, d, o, l }); queueMicrotask(next); }
      const g = f && own(f); return g && (g.done || g.list.length) ? answer(l, d, cures, g, missed) : cureBox(l.key, 'Change', cures, goto, said('more', 'Trying one change after another…'));
    },
    /** After a change, until the next check: the answer that the last check was given for the motor `d`, as it was told, with the rows of the motor `at` as it is now. Nothing is asked again. Null: there was no answer. */
    kept(l: Line, cures: Cure[], d: MotorDesign, o: Order, missed: Lost[], at: MotorDesign): HTMLElement | null { const f = known.get(`${o.code} ${o.seed} ${idOf(d)} ${l.key}`), g = f && own(f); return open.has(l.key) && g && (g.done || g.list.length) ? answer(l, d, cures, g, missed, at) : null; },
    shut() { open.clear(); drop('\0'); },
  };
}
