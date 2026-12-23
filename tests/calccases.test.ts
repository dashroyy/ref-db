import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changes, encode, decode, change, compare, asText } from '../src/lib/calccases.ts';

test('a link carries only what changed, and gives the same state back', () => {
  const s = changes({ p: '10', D: '300', m: 'a', b: '' }, { p: '7.1', D: '300', m: 'x y~z.&=', b: '', '@tab': 'pins', q: '' });
  assert.deepEqual(s, { p: '7.1', m: 'x y~z.&=', '@tab': 'pins', q: '' });
  assert.deepEqual(decode(encode(s)), s);
  assert.deepEqual(decode('%E0%A4~1.ok~2'), { ok: '2' }, 'a damaged pair does not stop the others');
  assert.deepEqual(decode(''), {});
});

test('the change is given only for two numbers of the same unit', () => {
  assert.equal(change('2.00 mm', '2.10 mm'), '+5.0%'); assert.equal(change('2.00 mm', '1.00 mm'), '−50%'); assert.equal(change('1.0 × 10⁻⁵', '2.0 × 10⁻⁴'), '+1900%');
  for (const [a, b] of [['2 mm', '2 MPa'], ['0 mm', '1 mm'], ['4.37 – 4.63', '4.5 – 4.7'], ['ok', '2'], ['2 mm', '2 mm'], ['MS +0.14', 'MS -0.05'], ['+0.14', '+0.20'], ['0.14', '−0.2'], ['20 °C', '40 °C']]) assert.equal(change(a, b), '', `${a} ${b}`);
});

test('the comparison shows the inputs that differ and all of the results', () => {
  const c = (name: string, p: string, t: string) => ({ name, state: {}, inputs: [{ k: 'MEOP', v: p }, { k: 'Bore', v: '300 mm' }], results: [{ k: 'Wall', v: t }] });
  assert.deepEqual(compare([c('A', '10 MPa', '2.0 mm'), c('B', '', '2.2 mm')]), { inputs: [{ k: 'MEOP', v: ['10 MPa', 'blank'] }], results: [{ k: 'Wall', v: ['2.0 mm', '2.2 mm'], delta: ['', '+10%'] }] });
  assert.match(asText('T', c('A', '', '2.0 mm'), ['n'], 'u'), /MEOP: blank[^]*Wall: 2\.0 mm[^]*- n[^]*u$/);
});
