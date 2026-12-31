import test from 'node:test';
import assert from 'node:assert/strict';
import { FAMILIES_SAY, FAMILY_BARS, familiesOf } from '../src/lib/game/families.ts';
import { CHOICES } from '../src/lib/game/options.ts';
import { CASE_METALS } from '../src/lib/game/stock.ts';

test('the case materials come as five families, each with its strength for its weight and the heat that it stands', () => {
  const c = CHOICES.find((q) => q.key === 'caseMat')!, rows = familiesOf(c.options); assert.deepEqual(rows.map((r) => r.group), ['Steels', 'Titanium', 'Aluminium and magnesium', 'Nickel', 'Wound fibre'].filter((g) => rows.some((r) => r.group === g)).sort((a, b) => rows.findIndex((r) => r.group === a) - rows.findIndex((r) => r.group === b))); assert.equal(rows.length, 5);
  assert.equal(rows.reduce((s, r) => s + r.n, 0), c.options.length, 'every material is in a family'); for (const r of rows) { assert.ok(r.light > 0 && r.light <= 1 && r.heat > 0 && r.heat <= 1, r.group); assert.ok(r.lightest && r.hottest); }
  // one family is the best in each, and it is the one that the materials say: a wound case for its weight, and for the heat a metal
  const by = (k: 'light' | 'heat') => rows.find((r) => r[k] === 1)!; assert.equal(by('light').group, 'Wound fibre'); assert.notEqual(by('heat').group, 'Wound fibre'); assert.ok(rows.find((r) => r.group === 'Wound fibre')!.heat < 0.5, 'which stands little heat: that is the trade');
  const light = (k: string) => (CASE_METALS[k].uts * CASE_METALS[k].eff) / CASE_METALS[k].rho, steels = rows.find((r) => r.group === 'Steels')!, best = Math.max(...Object.keys(CASE_METALS).map(light)); assert.ok(Math.abs(steels.light - Math.max(...c.options.filter((o) => o.group === 'Steels').map((o) => light(o.v))) / best) < 1e-12);
  assert.deepEqual(familiesOf([{ v: 'd6ac' }]), [], 'a list without groups has no families'); assert.deepEqual(familiesOf([]), []); assert.equal(FAMILY_BARS.length, 2); assert.match(FAMILIES_SAY, /strength for its weight, and the heat/);
});
