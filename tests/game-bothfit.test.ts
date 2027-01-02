// Lines that pull against each other: who follows the advice for one red line at a time must not go round in a circle. These contracts did that before version 9 went live: the strip sent the player back to the same motor again and again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { adviceFor, bothSays, look, needsBoth, type Found } from '../src/lib/game/advice.ts';
import { bothFit } from '../src/lib/game/bothfit.ts';
import { burnBackOf, fieldsOf, getField, idOf, review, type Order } from '../src/lib/game/contract.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { pathOf } from '../src/lib/game/path.ts';
import { makeOrder, readCode, startFor } from '../src/lib/game/orders.ts';
import { spareFit } from '../src/lib/game/sparefit.ts';

const orderOf = (code: string) => { const q = readCode(code)!; return makeOrder(q.level, q.seed); }, missed = (d: MotorDesign, o: Order) => review(d, burnBackOf(d), o).checks.filter((c) => !c.pass);
/** A player who does what the page says, line by line: the key for the heat, a row that is enough, the key for sizes that go together, and else the first that is named. */
function follow(o: Order, most = 12) {
  let d = startFor(o); const seen = new Set<string>(), keys: string[] = []; for (let n = 0; n < most; n++) {
    const red = missed(d, o); if (!red.length) return { d, ok: true, checks: n + 1, keys }; assert.ok(!seen.has(idOf(d)), `${o.code}: the same motor again after ${n} checks`); seen.add(idOf(d));
    const heat = red.find((c) => c.key === 'heat'), fit = heat && spareFit(d, o, { key: 'heat', spare: 0.03 * heat.need }, true); if (fit) { d = fit.design; continue; }
    const f = adviceFor(d, o, red[0].key), b = needsBoth(f) ? bothFit(d, o, red[0].key) : null; if (b) keys.push(bothSays(d, b));
    const to = b?.design ?? (f.list.find((a) => !a.breaks.length && !a.worse.length && !a.dear) ?? f.list[0] ?? f.near ?? f.two)?.d; assert.ok(to, `${o.code}: nothing is said about ${red[0].label}`); d = to; }
  return { d, ok: !missed(d, o).length, checks: most, keys };
}

test('contracts that led round in a circle are mended by who does what the page says', () => {
  for (const code of ['3-0amlf', '3-02xrn', '3-0has7']) { const r = follow(orderOf(code)); assert.ok(r.ok && r.checks <= 9, `${code}: ${r.checks} checks, ${r.keys.join(' | ')}`); }
});
test('the key meets its line, loses none, sets no other red line further off, and moves three sizes at the most, with one other choice at the most', () => {
  let n = 0; for (const [code, e] of [['3-02xrn', {}], ['2-034w4', {}], ['4-0502a', {}], ['3-0576r', { grainLength: 900 }], ['2-09p0c', { throatD: 60 }]] as const) {
    const o = orderOf(code), d = { ...startFor(o), ...e }, was = review(d, burnBackOf(d), o); for (const c of was.checks.filter((q) => !q.pass)) {
      const b = bothFit(d, o, c.key); if (!b) continue; n++; const now = review(b.design, burnBackOf(b.design), o), at = (k: string) => now.checks.find((q) => q.key === k)!, off = (q: typeof c) => Math.abs(q.is - q.need) / q.need; assert.ok(at(c.key).pass, `${code} ${c.key}`);
      for (const q of was.checks) { if (q.pass) assert.ok(at(q.key).pass, `${code}: ${q.label} is lost for ${c.label}`); else if (!at(q.key).pass) assert.ok(off(at(q.key)) <= off(q) + 1e-6, `${code}: ${q.label} is further off`); }
      assert.deepEqual(b.left, now.checks.filter((q) => !q.pass).map((q) => q.key)); const sizes = b.rows.filter((r) => !r.choice); assert.ok(b.rows.length >= 1 && sizes.length <= 3 && b.rows.length - sizes.length <= 1, String(b.rows.length)); if (sizes.length === b.rows.length) for (const r of sizes) assert.ok(r.size === 'insertT' /* a short range, and all of it is open */ || Math.abs(r.to / r.from - 1) <= 0.46, `${r.size}: ${r.from} to ${r.to}`);
      const moved = fieldsOf(d, false).filter((f) => Math.abs(getField(d, f.key) - getField(b.design, f.key)) > 1e-9).map((f) => f.key); for (const r of sizes) assert.ok(moved.some((k) => k === r.size || (r.size === 'nozzle' && k === 'throatD') || (r.size === 'cover' && /nsulation/.test(k))), `${r.size} of ${moved}`); assert.match(bothSays(d, b), /^[A-Z][^→]*( → |: [A-Z])|^Propellant [A-Z]/); assert.doesNotMatch(bothSays(d, b), /undefined|NaN|that port/);
    } } assert.ok(n >= 5, String(n));
});
test('a throat that costs a third of the motor is said to be dear, and two sizes do the same for nothing', () => {
  const o = orderOf('4-0502a'); let d = startFor(o); for (let n = 0; n < 6; n++) { const red = missed(d, o), heat = red.find((c) => c.key === 'heat'); if (!heat && red[0].key === 'wear') break; d = (heat && spareFit(d, o, { key: 'heat', spare: 0.03 * heat.need }, true)?.design) || adviceFor(d, o, red[0].key).list.find((a) => a.kind === 'slots' || a.kind === 'slotW')!.d; }
  const f = adviceFor(d, o, 'wear'); const dear = f.list.find((a) => a.kind === 'insert')!; assert.ok(dear.dear! > 3000, String(dear.dear)); assert.ok(f.list.every((a) => a === dear || a.breaks.length), 'no other row is enough without a price'); assert.ok(needsBoth(f)); const b = bothFit(d, o, 'wear')!; assert.deepEqual(b.left, []); assert.equal(b.dear, undefined, 'and the key is not dear'); assert.equal(b.design.insert, d.insert); assert.deepEqual(missed(b.design, o), []);
});
test('beside the page: the answer stands at once, and the sizes follow. Where a row is enough, nobody looks for them', async () => {
  const o = orderOf('4-0502a'), d = startFor(o), told: Found[] = [], ask = (key: string) => look(d, o, key, { slice: 40, rest: 0, tell: (f) => told.push(f), wanted: () => true }); await ask('wear'); assert.ok(told.length >= 2); assert.equal(told.at(-2)!.both, 'wait'); assert.ok(told.at(-2)!.done && told.at(-1)!.done); assert.ok(told.at(-1)!.both !== 'wait' && told.at(-1)!.both !== undefined);
  told.length = 0; const plain = missed(d, o).find((c) => !needsBoth(adviceFor(d, o, c.key)))!; await ask(plain.key); assert.equal(told.at(-1)!.both, undefined); assert.ok(told.at(-1)!.done); told.length = 0; await ask('impulse'); assert.equal(told.length, 1, 'a line that is met has its answer too'); assert.ok(told[0].done && !told[0].both);
});
test('the first draft is within reach of its contract: two kinds of insulation for a strong start, and no burn or push that is far over its limit', () => {
  for (const code of ['3-0576r', '2-028bo', '4-06cwy']) { const d = startFor(orderOf(code)); assert.ok(d.rear && d.hotInsulation! > d.insulation, code); }
  for (const code of ['3-029cb', '4-01hv2', '3-0amlf', '2-09p0c']) { const o = orderOf(code), d = startFor(o), f = fire(d, { tempC: 20, holds: true }, burnBackOf(d)), most = o.extra.find((e) => e.key === 'burnMax')!.limit; assert.ok(f.action < 1.75 * most, `${code}: ${f.action} s for ${most}`); assert.ok(missed(d, o).length >= 2, `${code}: there is still something to do`); }
});
test('the strip leads to the key that sets sizes together', () => {
  const here = { tab: 'design', bench: 'contract', who: 'A customer', qty: 40, lines: 7, read: true, missed: [{ key: 'length', label: 'Length' }], stale: false, row: null, list: false, tries: 1, made: false, call: [], own: true, gone: 'no', batch: null, nth: 1, won: null, lost: null, bid: null, seen: [], draft: false, asked: true, back: false, touch: false } as unknown as Parameters<typeof pathOf>[0];
  const a = pathOf({ ...here, both: true }), b = pathOf(here); assert.match(JSON.stringify(a), /makes the changes that go together/); assert.match(JSON.stringify(a), /both-key/); assert.doesNotMatch(JSON.stringify(b), /both-key/);
});
