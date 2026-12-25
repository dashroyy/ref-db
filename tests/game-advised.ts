// What two tests of the advice share: one answer to "How can I meet it?", held against the check itself.
import assert from 'node:assert/strict';
import { adviceFor, measure, sayOthers, sayPrice, type Advice, type Found } from '../src/lib/game/advice.ts';
import { bidOf, idOf, readDesign, review, toContract, type Order } from '../src/lib/game/contract.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';

/** The search has its own way to the number of a line. It has to be the number of the check. */
export function sameNumbers(d: MotorDesign, o: Order) { for (const c of review(d, undefined, o).checks) { const is = measure(d, o, c.key); assert.ok(Object.is(is, c.is) || Math.abs(is - c.is) <= 1e-9 * Math.max(1, Math.abs(c.is)), `${o.code} ${c.key}: ${is}, and the check says ${c.is}`); } }

/** Every advice for a line does what it says. Gives the answer back. `late`: the search is broken off, as on a slow machine, and what it has by then has to be as good. */
export function answerTo(d: MotorDesign, o: Order, key: string, late?: () => boolean): Found {
  const was = review(d, undefined, o), line = was.checks.find((c) => c.key === key)!, before = JSON.stringify(d), f = adviceFor(d, o, key, late), here = `${o.code} ${key}`; assert.equal(JSON.stringify(d), before, `${here}: the design stays as it is`); assert.ok(f.done); assert.ok(f.list.length <= 3); assert.equal(new Set(f.list.map((a) => a.kind)).size, f.list.length, `${here}: three ideas, not one three times`);
  const holds = (a: Advice, met: boolean) => {
    const at = `${here}: ${a.words}`, r = review(a.d, undefined, o), now = r.checks.find((c) => c.key === key)!, passed = (q: string) => was.checks.find((c) => c.key === q)?.pass; assert.equal(now.pass, met, `${at} ${met ? 'meets' : 'does not meet'} the line`); assert.equal(a.value, now.value, at);
    // what it costs elsewhere is all there, and nothing is made up
    assert.deepEqual(a.breaks.map((q) => q.key).sort(), r.checks.filter((c) => c.key !== key && !c.pass && passed(c.key) !== false).map((c) => c.key).sort(), `${at}, the lines it loses`); assert.deepEqual(a.meets.sort(), r.checks.filter((c) => c.key !== key && c.pass && passed(c.key) === false).map((c) => c.label).sort(), `${at}, the lines it meets too`); for (const q of [...a.breaks, ...a.worse]) { const c = r.checks.find((v) => v.key === q.key)!; assert.equal(q.value, c.value, at); assert.equal(c.pass, false); }
    const x = bidOf(d, o), y = bidOf(a.d, o); assert.ok(Math.abs(y.mass - x.mass - a.mass) < 1e-9 && Math.abs(y.cost - x.cost - a.cost) < 1e-6 && Math.abs(y.days - x.days - a.days) < 1e-9 && a.lost[0] === x.lost && a.lost[1] === y.lost, `${at}, the bid`);
    // it is a motor for this contract, as the bench would make it, and it comes back from the store as it is
    assert.notEqual(idOf(a.d), idOf(d), at); assert.equal(idOf(toContract(a.d, o).design), idOf(a.d), `${at}, on the bench`); assert.equal(idOf(readDesign(JSON.parse(JSON.stringify(a.d)))!), idOf(a.d), `${at}, out of the store`); assert.equal(a.d.caseOd, d.caseOd);
    const said = [a.words, sayPrice(a), ...sayOthers(a).map((q) => q.text)].join(' '); assert.ok(a.words.length > 5 && a.words.length < 110, a.words); assert.match(a.words, /→/); assert.doesNotMatch(said.replace(/ to suit/g, ''), /undefined|NaN|Infinity|!| {2}| to /, said);
  };
  for (const a of f.list) holds(a, true); if (!f.near) return f; assert.equal(f.list.length, 0, `${here}: the nearest is there only if none meets it`); const met = review(f.near.d, undefined, o).checks.find((c) => c.key === key)!; holds(f.near, met.pass); if (met.pass) assert.ok(f.near.breaks.length, `${here}: it meets the line, so it must have a price`);
  const far = (is: number) => (line.better === 'more' ? line.need - is : is - line.need); assert.ok(far(met.is) < far(line.is), `${here}: nearer than before`); return f;
}
