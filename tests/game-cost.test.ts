import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOK_MOTOR, fire } from '../src/lib/game/motor.ts';
import { CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION } from '../src/lib/game/stock.ts';
import { CHOICES, SANDBOX, burnBackOf, choose, fieldsOf, getField, randomDesign, rangeOf, setField, setPort, toContract, type ChoiceKey } from '../src/lib/game/contract.ts';
import { CASE, CLOSURE, HOT, INSUL, costOf, roughly } from '../src/lib/game/cost.ts';
import { MATERIALS } from '../src/lib/materials.ts';

const M = { case: 9, insulation: 2, throat: 1, cone: 2.5, closure: 2.5, plug: 3 };

test('the prices are those of the material library', () => {
  const price = (n: string) => (MATERIALS.find((m) => m.name === n) ?? assert.fail(n)).price, lib: Record<string, string> = { carbon: 'Carbon/epoxy, filament-wound case (hoop)', aramid: 'Aramid/epoxy (Kevlar)', glass: 'S-glass/epoxy' };
  for (const [stock, rates] of [[CASE_METALS, CASE], [INSULATION, INSUL], [{ ...INSERTS, ...CONES }, HOT], [CLOSURES, CLOSURE]] as const) for (const [k, m] of Object.entries(stock)) assert.equal(rates[k][0], price((m as { lib?: string }).lib ?? lib[k]), k);
});

test('every material has a price, and a part that is heavier costs more', () => {
  const base = costOf(SANDBOX, M, 30).total; assert.ok(base > 5e3 && base < 5e4, String(base)); assert.equal(costOf(LOOK_MOTOR, M, 30).parts.case, costOf(SANDBOX, M, 30).parts.case);
  const seen = new Set<number>(); for (const k of Object.keys(CASE_METALS)) seen.add(costOf(choose(SANDBOX, 'caseMat', k), M, 30).total); assert.equal(seen.size, Object.keys(CASE_METALS).length); // none falls back to another
  for (const key of ['insul', 'insert', 'coneMat', 'closureMat', 'propellant'] as ChoiceKey[]) { const s = new Set(Object.keys(CHOICES[key]).map((v) => costOf(choose(SANDBOX, key, v), M, 30).total)); assert.equal(s.size, Object.keys(CHOICES[key]).length, key); }
  assert.ok(costOf(SANDBOX, { ...M, case: 12 }, 30).total > base && costOf(SANDBOX, M, 35).total > base); assert.equal(roughly(12345), 12000); assert.equal(roughly(987), 990); assert.equal(roughly(0), 0);
});

test('a sandbox design goes to the contract as far as the contract allows', () => {
  const same = toContract(SANDBOX); assert.deepEqual(same.kept, []); assert.deepEqual(same.design.port, LOOK_MOTOR.port);
  const d = setField(setField(LOOK_MOTOR, 'wall', 0.9), 'tipD', 126); assert.deepEqual(toContract({ ...SANDBOX, ...d }).design, d);
  const odd = toContract(choose(setPort(choose(SANDBOX, 'caseMat', 'titanium'), 'slots'), 'propellant', 'e')); assert.equal(odd.kept.length, 3, odd.kept.join('|')); assert.match(odd.kept.join(' '), /D6AC steel, not Titanium/); assert.equal(odd.design.uts, LOOK_MOTOR.uts); assert.equal(odd.design.port.kind, 'star');
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60; i++) { const { design: c } = toContract(randomDesign(r)); assert.equal(c.caseOd, 200); assert.equal(c.caseMat, LOOK_MOTOR.caseMat); assert.equal(c.propellant, LOOK_MOTOR.propellant); for (const f of fieldsOf(c, false)) { const [a, b] = rangeOf(f, false, c), v = getField(c, f.key); assert.ok(v >= a && v <= b, `${f.key} ${v}`); } const q = fire(c, { tempC: 20, holds: true }, burnBackOf(c, 120)); assert.ok(Number.isFinite(q.impulse) && q.impulse > 0); }
});
