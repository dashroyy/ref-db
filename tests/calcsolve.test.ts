import { test } from 'node:test';
import assert from 'node:assert/strict';
import { raised, numberOf, unitOf, lastDigit, quantity, isUnit, moved, rank, seek } from '../src/lib/calcsolve.ts';

test('results are read as one number or not at all', () => {
  for (const [s, x] of [['MS +0.14', 0.14], ['MS −0.05', -0.05], ['1,250 kN', 1250], ['1.38 mm', 1.38], ['≈ 2,158 m/s', 2158], ['3.2 × 10⁻⁵ atm·cm³/s', 3.2e-5], ['4.1×10⁸', 4.1e8], ['10⁻³', 1e-3], ['1.2 × 10⁻⁵ ± 3 × 10⁻⁶', 1.2e-5], ['6.0e-4', 6e-4], ['0', 0]] as const) assert.equal(numberOf(s), x, s);
  for (const s of ['4.37 – 4.63 mm', '5.0 × 5.0 mm', '11 of 37', '449 → 169 mm', '504 Hz · 1.01 kHz', 'needs SF', '', '3/4 in']) assert.equal(numberOf(s), undefined, s);
  assert.equal(unitOf('1,250 kN'), 'kN'); assert.equal(unitOf('MS -0.05'), 'MS'); assert.equal(lastDigit('1.38 mm'), 0.01); assert.equal(lastDigit('1,250 kN'), 1);
  assert.ok(Math.abs(lastDigit('3.2 × 10⁻⁵') / 1e-6 - 1) < 1e-9); assert.equal(`10${raised('−5')}`, '10⁻⁵');
  assert.equal(unitOf('3.2 × 10⁻⁵ atm·cm³/s'), unitOf('1.10 × 10⁻⁴ atm·cm³/s')); assert.equal(unitOf('9.8 kg/m³'), 'kg/m³');
});

test('an input moves by a percentage, by degrees, or by whole steps inside its limits', () => {
  assert.equal(moved({ x: 10 }, 10, 1), 11); assert.equal(moved({ x: 20, degrees: true }, 10, -1), 10);
  assert.equal(moved({ x: 8, step: 1, min: 1 }, 10, 1), 9); assert.equal(moved({ x: 1, step: 1, min: 1 }, 10, -1), undefined);
  assert.equal(moved({ x: 0 }, 10, 1), undefined);
});

test('the ranking puts the largest effect first and leaves out a change of unit', () => {
  const r = rank([{ name: 'a', from: 1, base: '2.0 mm', atLo: '1.9 mm', atHi: '2.1 mm' }, { name: 'b', from: 1, base: '2.0 mm', atLo: '2.6 mm', atHi: '1.6 mm' }, { name: 'c', from: 1, base: '2.0 mm', atLo: '900 MPa' }, { name: 'd', from: 1, base: '2.0 mm', atLo: '900 µm' }]);
  assert.deepEqual(r.map((x) => x.name), ['d', 'b', 'a', 'c']); assert.equal(r[3].dLo, undefined);
});

test('a result keeps its size when the tool changes the unit', () => {
  const q = (s: string) => { const r = quantity(s)!; return [r.x, r.unit]; };
  assert.deepEqual(q('1.08 MJ'), [1.08e6, 'J']); assert.deepEqual(q('977.3 kJ'), [977300, 'J']); assert.deepEqual(q('12 k'), [12000, '']); assert.deepEqual(q('9,800'), [9800, '']);
  assert.deepEqual(q('2.0 min'), [120, 's']); assert.deepEqual(q('4.1 constructor'), [4.1, 'constructor']); assert.equal(quantity('12 k')!.digit, 1000);
  assert.ok(isUnit('kJ') && isUnit('%') && !isUnit('needs') && !isUnit('') && !isUnit('constructor'));
  assert.deepEqual(rank([{ name: 'p', from: 6.5, base: '977.3 kJ', atHi: '1.08 MJ' }]).map((r) => Math.round(r.dHi! / 1e3)), [103]);
});

test('the target search finds the value, and says why when there is none', async () => {
  const at = (fn: (x: number) => number, digit = 1) => async (x: number) => ({ x: Math.round(fn(x) / digit) * digit, digit });
  const a = await seek({ x: 2, min: 0.1 }, 500, at((t) => 1500 / t)); assert.ok(a.ok && a.x === 3 && a.y === 500, JSON.stringify(a));
  const b = await seek({ x: 2, min: 0.1 }, 5, at((t) => 1500 / t)); assert.ok(!b.ok && b.why === 'none' && b.lo === 75);
  assert.deepEqual(await seek({ x: 2 }, 5, at(() => 3)), { ok: false, why: 'same' });
  const n = await seek({ x: 12, step: 1, min: 1 }, 50, at((k) => 1000 / k)); assert.ok(n.ok && n.x === 20);
  const j = await seek({ x: 2 }, 50, at((x) => (x < 3 ? 10 : 90))); assert.ok(!j.ok && j.why === 'jump' && Math.abs(j.near! - 3) < 0.01);
  // a groove diameter: the answer is between two values that have four digits
  const g = await seek({ x: 141.45 }, 19.8, at((d) => 100 * (1 - (150 - d) / 2 / 5.33) + 0.05, 0.1)); assert.ok(g.ok && Math.abs(g.y - 19.8) < 1e-9 && g.x > 141.4 && g.x < 141.5, JSON.stringify(g));
});
