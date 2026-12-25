// "How can I meet it?": the button under each line of the order that a check found missing, and what opens under it. The search (advice.ts) runs beside the
// page, or in small steps on it where that cannot be. It costs nothing, and it is not there before the first check, because only a check finds a line missing.
//
//   makeAdviser(hooks)  row(line, design, order): the node that stands under a missed line. It asks for its answer when it is open, and draws itself again through again()
import { look, sayOthers, sayPrice, type Advice, type Found } from '../lib/game/advice.ts';
import { idOf, type Line, type Order } from '../lib/game/contract.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { lessonOfLine } from '../lib/game/next.ts';
import { h } from './dom.ts';
import { doneLessons } from './learn.ts';

/** `use`: put the changed motor on the bench, checked, as one step to undo. `again`: draw the card again. */
export interface AdviserHooks { use(a: Advice, l: Line): void; again(): void; learn(key: string): void; say(text: string): void }

export function makeAdviser(hooks: AdviserHooks) {
  interface Ask { id: string; d: MotorDesign; o: Order; l: Line }
  const open = new Set<string>(), known = new Map<string, Found>(), queue: Ask[] = []; let now: Ask | null = null, n = 0, worker: Worker | null | undefined;
  const heard = (f: Found) => { if (!now) return; const { id } = now; known.delete(id); known.set(id, f); if (known.size > 40) known.delete(known.keys().next().value!); if (f.done) { const k = f.list.length, name = now.l.label; now = null; hooks.say(k ? `${k} ${k === 1 ? 'change that meets' : 'changes that meet'} “${name}”.` : `No single change meets “${name}”.`); } hooks.again(); next(); };
  const here = (q: Ask, k: number) => void look(q.d, q.o, q.l.key, { slice: 12, rest: 12, tell: (f) => { if (k === n) heard(f); }, wanted: () => k === n });
  const next = () => {
    if (now || !queue.length) return; const q = (now = queue.shift()!), k = ++n;
    if (worker === undefined) try { worker = new Worker(new URL('./advice.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e: MessageEvent<{ n: number; f: Found }>) => { if (e.data.n === n) heard(e.data.f); }; } catch { worker = null; }
    if (!worker) return here(q, k); worker.onerror = () => { worker?.terminate(); worker = null; if (now) here(now, ++n); }; worker.postMessage({ n: k, d: q.d, o: q.o, key: q.l.key });
  };
  /** Nobody asks for the answers about another motor any more. */
  const drop = (id: string) => { queue.splice(0, queue.length, ...queue.filter((q) => q.id.startsWith(id))); if (now && !now.id.startsWith(id)) { now = null; worker?.postMessage({ n: ++n }); if (!worker) n++; } };

  const way = (a: Advice, l: Line, i: number) => h('div', { className: 'way', 'data-k': `way-${a.kind}` }, h('b', { id: `way-${l.key}-${i}` }, a.words), h('button', { type: 'button', textContent: 'Do it', 'aria-label': `Do it: ${a.words}`, title: 'One step: Undo takes it back', onclick: () => hooks.use(a, l) }), h('small', {}, `${sayPrice(a)}. The line then reads ${a.value}.`), ...sayOthers(a).map((q) => h('small', { className: q.bad ? 'price' : '' }, q.text)));
  const answer = (l: Line, f: Found | undefined): (Node | string)[] => {
    if (!f || (!f.done && !f.list.length)) return [h('p', { className: 'hint' }, 'Trying one change after another…')];
    if (f.burst) return [h('p', {}, 'The motor bursts in one of its firings, and that alone cuts this line short. Put the line “Burst ÷ maximum expected” right first.')];
    const near = f.near, stop = near?.stop, out: (Node | string)[] = f.list.map((a, i) => way(a, l, i)); if (!f.done) return [...out, h('p', { className: 'hint' }, 'Looking for others…')];
    if (!f.list.length) out.push(h('p', {}, near ? 'No single change meets this line. This one comes nearest:' : 'No single change meets this line, and none comes near it. It takes two or more together.'), ...(near ? [way(near, l, 0), ...(stop ? [h('p', { className: 'hint' }, `A step further would cost another line: ${stop.label}, ${stop.value} (${stop.limit}).`)] : [])] : []));
    const lesson = lessonOfLine(l.key, f.list.length || near ? doneLessons() : []); /* where no change helps, also one that is done already */ if (lesson) out.push(h('p', { className: 'hint', 'data-k': 'lesson' }, 'A lesson on this: ', h('button', { type: 'button', className: 'textual', textContent: lesson.title, title: 'Your contract design stays as it is', onclick: () => hooks.learn(lesson.key) })));
    return out;
  };
  return {
    row(l: Line, d: MotorDesign, o: Order): HTMLElement {
      const is = open.has(l.key), base = `${o.code} ${o.seed} ${idOf(d)} `, id = base + l.key; if (is) { drop(base); if (!known.get(id)?.done && now?.id !== id && !queue.some((q) => q.id === id)) { queue.push({ id, d, o, l }); queueMicrotask(next); } }
      return h('div', { className: `how bad${is ? ' open' : ''}`, 'data-k': `how-${l.key}` }, h('button', { type: 'button', className: 'textual', id: `b-how-${l.key}`, 'aria-expanded': String(is), 'aria-label': `How can I meet it? ${l.label}`, textContent: 'How can I meet it?', onclick: () => { open[open.has(l.key) ? 'delete' : 'add'](l.key); hooks.again(); } }), ...(is ? [h('div', { className: 'ways', role: 'group', 'aria-label': `Changes that meet: ${l.label}`, 'aria-busy': String(!known.get(id)?.done) }, ...answer(l, known.get(id)))] : []));
    },
    /** Another order: what was open belongs to the lines of the one before. */
    shut() { open.clear(); drop('\0'); },
  };
}
