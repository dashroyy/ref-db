// What two tests of the advice share: one answer to "Is one change enough?", held against the check itself.
import assert from 'node:assert/strict';
import { adviceFor, measure, rowsOf, wayOf, whyNot, type Advice, type Found } from '../src/lib/game/advice.ts';
import { getField, idOf, review, setField, toContract, type Order } from '../src/lib/game/contract.ts';
import { makeOf } from '../src/lib/game/make.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { choiceOf } from '../src/lib/game/options.ts';

/** What the words about a missed line never hold: a number, a unit, or a direction. */
export const NO_TELL = /\d|£|kg|→|undefined|!| {2}|\b(more|less|thicker|thinner|longer|shorter|wider|larger|smaller|higher|lower)\b/;
/** The search has its own way to the number of a line. It has to be the number of the check. */
export function sameNumbers(d: MotorDesign, o: Order) { for (const c of review(d, undefined, o).checks) { const is = measure(d, o, c.key); assert.ok(Object.is(is, c.is) || Math.abs(is - c.is) <= 1e-9 * Math.max(1, Math.abs(c.is)), `${o.code} ${c.key}: ${is}, and the check says ${c.is}`); } }

/** The rows that are named, and with them the nozzle if it says so, are all that differs. */
function onlyThose(d: MotorDesign, a: Advice, at: string) {
  const rows = rowsOf(a.kind, d); assert.ok(rows.length, `${at}: a row of the page`); assert.equal(new Set(rows.map((r) => r.label)).size, rows.length); for (const r of rows) { assert.ok(r.label && r.label.length < 40 && !/undefined/.test(r.label + r.now), `${at}: ${r.label}`); assert.ok(!['Material', 'Shape', 'Size', 'Number'].includes(r.label), `${at}: ${r.label} of what?`); }
  const [r] = rows; if (r.make) return assert.notEqual(makeOf(a.d)[r.make], makeOf(d)[r.make], at); if (r.key === 'bolts') return assert.equal(idOf({ ...d, bolts: a.d.bolts }), idOf(a.d), at); if (r.choice) return assert.notEqual(choiceOf(r.key).now(a.d), choiceOf(r.key).now(d), at);
  const sized = /nozzle resized|exit in step/.test(wayOf(d, a).note), e = [...rows.map((q) => q.key), ...(sized ? ['throatD', 'exitD'] : [])].reduce((m, k) => setField(m, k, getField(a.d, k)), d); assert.equal(idOf(e), idOf(a.d), `${at}: only the rows that it names`);
}
/** Every row in the answer is enough, as it says. Gives the answer back. `late`: the search is broken off, as on a slow machine, and what it has by then has to be as good. */
export function answerTo(d: MotorDesign, o: Order, key: string, late?: () => boolean): Found {
  const was = review(d, undefined, o), line = was.checks.find((c) => c.key === key)!, before = JSON.stringify(d), f = adviceFor(d, o, key, late), here = `${o.code} ${key}`; assert.equal(JSON.stringify(d), before, `${here}: the design stays as it is`); assert.ok(f.done); assert.ok(f.list.length <= 3); assert.equal(new Set(f.list.map((a) => a.kind)).size, f.list.length, `${here}: three ideas, not one three times`);
  const holds = (a: Advice, met: boolean) => {
    const at = `${here}: ${a.kind}`, r = review(a.d, undefined, o), passed = (q: string) => was.checks.find((c) => c.key === q)?.pass, others = r.checks.filter((c) => c.key !== key); assert.equal(r.checks.find((c) => c.key === key)!.pass, met, `${at} ${met ? 'meets' : 'does not meet'} the line`);
    // what it costs elsewhere is all there, and nothing is made up
    assert.deepEqual(a.breaks.map((q) => q.key).sort(), others.filter((c) => !c.pass && passed(c.key) !== false).map((c) => c.key).sort(), `${at}, the lines it loses`); assert.deepEqual([...a.meets].sort(), others.filter((c) => c.pass && passed(c.key) === false).map((c) => c.label).sort(), `${at}, the lines it meets too`); for (const q of a.worse) { const c = others.find((v) => v.key === q.key)!; assert.ok(!c.pass && !passed(q.key), at); }
    // it is a motor for this contract, as the bench would make it
    assert.notEqual(idOf(a.d), idOf(d), at); assert.equal(idOf(toContract(a.d, o).design), idOf(a.d), `${at}, on the bench`); assert.equal(a.d.caseOd, d.caseOd); onlyThose(d, a, at);
    // the plan: a missed line names the rows that move it, never the direction or the amount
    const { note } = wayOf(d, a), own = r.checks.reduce((s, c) => s.replaceAll(`“${c.label}”`, 'X'), note); assert.doesNotMatch(own, NO_TELL, note); for (const q of [...a.breaks, ...a.worse]) assert.ok(note.includes(`“${q.label}”`), note);
  };
  // and where no single change is enough, one sentence says why, under the same rule
  const why = whyNot(f), bare = was.checks.reduce((s, c) => s.replaceAll(`“${c.label}”`, 'X'), why); assert.equal(!!why, !f.list.length && !f.burst, `${here}: a reason where no change is enough, and only there`); assert.doesNotMatch(bare, NO_TELL, why); if (why) assert.match(why, /^[A-Z][^.]{15,}\.$/, why);
  if (!f.list.length && !f.burst) assert.equal(!!f.none, !f.near, `${here}: what stood in the way is kept when none comes near`); if (f.none?.why === 'price') for (const q of f.none.lines) assert.ok(why.includes(`“${q.label}”`) && was.checks.some((c) => c.key === q.key && c.label === q.label && c.key !== key), why);
  for (const a of f.list) holds(a, true); if (!f.near) return f; assert.ok(f.near.left >= 0 && f.near.left < 0.7, `${here}: near means most of the way`); assert.equal(f.list.length, 0, `${here}: the nearest is there only if none meets it`); const met = review(f.near.d, undefined, o).checks.find((c) => c.key === key)!; holds(f.near, met.pass); if (met.pass) assert.ok(f.near.breaks.length, `${here}: it meets the line, so it must have a price`);
  const far = (is: number) => (line.better === 'more' ? line.need - is : is - line.need); assert.ok(far(met.is) < far(line.is), `${here}: nearer than before`); return f;
}
