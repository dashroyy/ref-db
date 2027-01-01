// The money of a batch in the page (the sums are in lib/game/ahead.ts): one amber line where the player decides, and in the report of a batch that lost money which part cost the most and the nearest way to a profit.
import { aheadOf, dearest, lossAhead, profitSteps, saysDear, saysProfit, type Ahead, type Dear } from '../lib/game/ahead.ts';
import type { Order } from '../lib/game/contract.ts';
import type { Terms } from '../lib/game/making.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import type { Plan } from '../lib/game/plan.ts';
import { h } from './dom.ts';
import { textLink, type Go } from './usualcard.ts';

const dear = new WeakMap<Plan, Dear | null>();
/** One amber line, or nothing while the batch would bring money. `go`: with a way to the part that costs most against the rival's. */
export function lossLine(d: MotorDesign, o: Order, p: Plan, t: Terms, go?: Go, more = 0): Node[] {
  const says = lossAhead(aheadOf(o, p, more)); if (!says) return []; if (go && !dear.has(p)) dear.set(p, dearest(d, o, p, t)); const q = go ? dear.get(p) : null;
  return [h('p', { className: 'caution sent loss', 'data-k': 'loss' }, h('b', {}, says.head), ` ${says.say}`, ...(q?.to ? [' What costs most: ', textLink(q.name.toLowerCase(), () => go!(q.to!)), '.'] : []))];
}
export const wouldLose = (a: Ahead | null) => !!lossAhead(a);
/** For the report. What to change is looked for beside the page, in small steps, and stands there when it is found. */
export function profitLine(d: MotorDesign, o: Order, p: Plan, t: Terms, go: Go, more = 0): HTMLElement {
  const q = dearest(d, o, p, t), way = h('p', { 'data-k': 'profit-way', role: 'status' }, 'Working out what would have brought a profit…'), box = h('div', { className: 'loss-why', 'data-k': 'loss-why' }, ...(q ? [h('p', {}, h('b', {}, 'What cost the most: '), saysDear(q))] : []), way);
  const work = profitSteps(d, t, more), step = () => { const s = work.next(); if (!s.done) return void setTimeout(step); const w = s.value, says = saysProfit(w); way.replaceChildren(h('b', {}, says.head), ...(w?.ways ?? []).flatMap((e, i) => [...(i ? [', and '] : []), ...(e.bits ?? [{ t: e.words, to: e.to }]).map((b) => (b.to ? textLink(b.t, () => go(b.to!)) : b.t))]), says.tail); }; setTimeout(step, 400); return box;
}
