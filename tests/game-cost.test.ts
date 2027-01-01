import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOK_MOTOR, fire } from '../src/lib/game/motor.ts';
import { CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION } from '../src/lib/game/stock.ts';
import { CHOICES, SANDBOX, burnBackOf, choose, fieldsOf, getField, randomDesign, rangeOf, setField, setPort, toContract, type ChoiceKey } from '../src/lib/game/contract.ts';
import { JOINT, threadCost, CASE, CLOSURE, HOT, INSUL, costOf, roughly } from '../src/lib/game/cost.ts';
import { GAME_NOTE } from '../src/lib/game/make.ts';
import { stepsOf } from '../src/lib/game/plan.ts';
import { MATERIALS } from '../src/lib/materials.ts';

const M = { case: 9, insulation: 2, throat: 1, cone: 2.5, closure: 2.5, plug: 3 };

test('the prices are those of the material library', () => {
  const price = (n: string) => (MATERIALS.find((m) => m.name === n) ?? assert.fail(n)).price, lib: Record<string, string> = { carbon: 'Carbon/epoxy, filament-wound case (hoop)', t800: 'T800 carbon/epoxy', aramid: 'Aramid/epoxy (Kevlar)', glass: 'S-glass/epoxy' };
  for (const [stock, rates] of [[CASE_METALS, CASE], [INSULATION, INSUL], [{ ...INSERTS, ...CONES }, HOT], [CLOSURES, CLOSURE]] as const) for (const [k, m] of Object.entries(stock)) assert.equal(rates[k][0], price((m as { lib?: string }).lib ?? lib[k]), k);
});

test('every material has a price, and a part that is heavier costs more', () => {
  const base = costOf(SANDBOX, M, 30).total; assert.ok(base > 5e3 && base < 5e4, String(base)); assert.equal(costOf(LOOK_MOTOR, M, 30).parts.case, costOf(SANDBOX, M, 30).parts.case);
  const seen = new Set<number>(); for (const k of Object.keys(CASE_METALS)) seen.add(costOf(choose(SANDBOX, 'caseMat', k), M, 30).total); assert.equal(seen.size, Object.keys(CASE_METALS).length); // none falls back to another
  for (const key of ['insul', 'insert', 'coneMat', 'closureMat', 'propellant'] as ChoiceKey[]) { const s = new Set(Object.keys(CHOICES[key]).map((v) => costOf(choose(SANDBOX, key, v), M, 30).total)); assert.equal(s.size, Object.keys(CHOICES[key]).length, key); }
  assert.ok(costOf(SANDBOX, { ...M, case: 12 }, 30).total > base && costOf(SANDBOX, M, 35).total > base); assert.equal(roughly(12345), 12000); assert.equal(roughly(987), 990); assert.equal(roughly(0), 0);
});

test('a thread costs more than bolts on a wide case and less on a narrow one, in money and in days', () => {
  const at = (od: number, joint: string) => setField(choose(SANDBOX, 'joint', joint), 'caseOd', od, true, true), more = (od: number) => costOf(at(od, 'thread'), M, 30).total - costOf(at(od, 'flange'), M, 30).total, days = (od: number, n: number) => { const of = (joint: string) => stepsOf(at(od, joint), 10 * n).find((s) => s.key === 'case')!.days; /* n: on each of the ten lines (version 8) */ return of('thread') - of('flange'); };
  assert.ok(more(120) < 0 && more(200) > 100 && more(300) > 3 * more(200), [120, 200, 300].map(more).join()); assert.ok(days(120, 12) > 1 && days(300, 12) > days(120, 12) + 1 && days(200, 40) > days(200, 4) + 3); assert.match(GAME_NOTE, /threads/);
});

test('a sandbox design goes to the contract with its materials, and only the diameter is the customer\'s', () => {
  assert.deepEqual(toContract(SANDBOX), { design: SANDBOX, kept: [] });
  const own = choose(choose(setPort(choose(SANDBOX, 'caseMat', 'titanium'), 'slots'), 'propellant', 'e'), 'joint', 'thread'); assert.deepEqual(toContract(own), { design: own, kept: [] });
  // the case from the feedback: aluminium, threaded, 192 mm. The tube stays aluminium and the propellant stays the same
  const d = setField(choose(choose(SANDBOX, 'caseMat', 'aluminium'), 'joint', 'thread'), 'caseOd', 192, true, true), { design: c, kept } = toContract(d);
  assert.equal(kept.length, 1); assert.match(kept[0], /200 mm, not 192 mm/); assert.equal(c.caseMat, 'aluminium'); assert.equal(c.joint, 'thread'); assert.equal(c.caseRho, d.caseRho);
  const prop = (q: typeof d) => fire(q, { tempC: 20, holds: true }, burnBackOf(q)).propMass; assert.ok(Math.abs(prop(c) / prop(d) - 1) < 0.02, `${prop(c)} ${prop(d)}`);
  const hot = toContract(setField(SANDBOX, 'r7', 11, true)); assert.equal(hot.design.burn, undefined); assert.equal(hot.kept.length, 1);
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60; i++) { const from = randomDesign(r), { design: q } = toContract(from); assert.equal(q.caseOd, 200); assert.equal(q.caseMat, from.caseMat); assert.equal(q.propellant, from.propellant); assert.equal(q.port.kind, from.port.kind); for (const f of fieldsOf(q, false)) { const [a, b] = rangeOf(f, q), v = getField(q, f.key); assert.ok(v >= a - 0.06 && v <= b, `${f.key} ${v}`); } const g = fire(q, { tempC: 20, holds: true }, burnBackOf(q, 120)); assert.ok(Number.isFinite(g.impulse) && g.impulse > 0); assert.deepEqual(toContract(q), { design: q, kept: [] }); }
});

test('a thread on a very wide or a very narrow case has a price in proportion, and that of every contract stays as it was', () => {
  for (const od of [110, 150, 200, 310, 400]) assert.equal(threadCost(od / 200), JOINT.thread * (od / 200) ** 3, `${od} mm`); assert.equal(threadCost(2 + 1e-9) > threadCost(2), true); assert.ok(threadCost(2.001) / threadCost(2) < 1.002, 'no step at 400 mm');
  assert.equal(threadCost(5), 25000); assert.equal(threadCost(0.2), 80); let last = 0; for (let od = 40; od <= 1000; od += 10) { const c = threadCost(od / 200); assert.ok(c >= last); last = c; }
});
