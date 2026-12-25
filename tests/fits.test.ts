import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itValue, shaftDeviations, holeDeviations, isoFit, clearanceShift } from '../src/lib/fits.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const fit = (d: number, h: string, hg: number, s: string, sg: number) => { const f = isoFit(d, h, hg, s, sg); return [Math.round(f.cMin * 1000), Math.round(f.cMax * 1000)]; };

test('standard tolerances and size steps', () => {
  assert.equal(itValue(30, 7), 21); assert.equal(itValue(30.001, 7), 25, 'over 30 is the next step');
  assert.equal(itValue(150, 8), 63); assert.equal(itValue(300, 7), 52); assert.equal(itValue(25, 12), 210, 'IT12 = 10 × IT7');
  assert.throws(() => itValue(600, 7));
});

test('classic fits at 30 mm', () => {
  assert.deepEqual(fit(30, 'H', 7, 'g', 6), [7, 41]);
  assert.deepEqual(fit(30, 'H', 7, 'h', 6), [0, 34]);
  assert.deepEqual(fit(30, 'H', 7, 'k', 6), [-15, 19]);
  assert.deepEqual(fit(30, 'H', 7, 'n', 6), [-28, 6]);
  assert.deepEqual(fit(30, 'H', 7, 'p', 6), [-35, -1]);
  assert.deepEqual(fit(30, 'H', 7, 'r', 6), [-41, -7]);
  assert.deepEqual(fit(30, 'H', 7, 's', 6), [-48, -14]);
  assert.deepEqual(fit(30, 'H', 8, 'f', 7), [20, 74]);
  assert.equal(isoFit(30, 'H', 7, 'k', 6).kind, 'transition');
  assert.equal(isoFit(30, 'H', 7, 's', 6).kind, 'interference');
});

test('other sizes, and hole letters by the Δ rule', () => {
  assert.deepEqual(fit(100, 'H', 7, 's', 6), [-93, -36]);
  assert.deepEqual(fit(100, 'H', 7, 'p', 6), [-59, -2]);
  assert.deepEqual(fit(50, 'H', 8, 'f', 7), [25, 89]);
  const hd = (d: number, l: string, g: number) => { const h = holeDeviations(d, l, g); return [h.ES, h.EI]; };
  assert.deepEqual(hd(30, 'K', 7), [6, -15]); assert.deepEqual(hd(30, 'K', 6), [2, -11]); assert.deepEqual(hd(30, 'K', 8), [10, -23]);
  assert.deepEqual(hd(30, 'M', 7), [0, -21]); assert.deepEqual(hd(30, 'M', 8), [4, -29]);
  assert.deepEqual(hd(30, 'N', 7), [-7, -28]); assert.deepEqual(hd(30, 'N', 8), [-3, -36]); assert.deepEqual(hd(30, 'N', 9), [0, -52]);
  assert.deepEqual(hd(30, 'P', 7), [-14, -35]); assert.deepEqual(hd(30, 'P', 8), [-22, -55]);
  assert.deepEqual(hd(30, 'F', 7), [41, 20]); assert.deepEqual(hd(30, 'JS', 7), [10, -10]);
  const s = shaftDeviations(10, 'k', 8); assert.equal(s.ei, 0, 'k beyond IT7 starts at zero');
});

test('ISO 286-1 Table 3 special cases: N above IT8 up to 3 mm, and M6 over 250 to 315 mm', () => {
  const hd = (d: number, l: string, g: number) => { const h = holeDeviations(d, l, g); return [h.ES, h.EI]; };
  // DIN 6885-1 keyway width N9 for b = 2 and 3 mm: −0.004 / −0.029 (ISO 286-2 N9 up to 3 mm)
  assert.deepEqual(hd(2, 'N', 9), [-4, -29]); assert.deepEqual(hd(3, 'N', 9), [-4, -29]);
  assert.deepEqual(hd(2, 'N', 10), [-4, -44]); assert.deepEqual(hd(2, 'N', 11), [-4, -64]);
  assert.deepEqual(hd(6, 'N', 9), [0, -30], 'over 3 mm, N above IT8 starts at zero');
  assert.deepEqual(hd(2, 'N', 7), [-4, -14], 'N7 up to 3 mm is unchanged');
  // ISO 286-2 M6 over 250 to 315 mm: −9 / −41 (the general rule would give −11 / −43)
  assert.deepEqual(hd(280, 'M', 6), [-9, -41]);
  assert.deepEqual(hd(240, 'M', 6), [-8, -37], 'M6 over 225 to 250 follows the general rule');
  assert.deepEqual(hd(280, 'M', 7), [0, -52], 'M7 over 250 to 315 follows the general rule');
});

test('ISO 286-1 formulas: each grade, each deviation, and each hole from its shaft', () => {
  const S = [0, 3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500], F = [0, 3, 6, 10, 18, 30, 50, 65, 80, 100, 120, 140, 160, 180, 200, 225, 250, 280, 315, 355, 400, 450, 500];
  const mean = (d: number, s: number[]) => { const i = s.findIndex((x) => d <= x); return i === 1 ? Math.sqrt(3) : Math.sqrt(s[i - 1] * s[i]); }; // geometric mean of the step
  const mult: Record<number, number> = { 5: 7, 6: 10, 7: 16, 8: 25, 9: 40, 10: 64, 11: 100, 12: 160 };
  const near = (v: number, f: number, part: number, id: string) => assert.ok(Math.abs(v - f) <= Math.max(1.6, part * f), `${id}: ${v}, the formula gives ${f.toFixed(1)}`);
  for (const d of F.slice(1)) {
    const D = mean(d, S), i = 0.45 * Math.cbrt(D) + 0.001 * D, e = (l: string) => -shaftDeviations(d, l, 6).es, b = (l: string) => shaftDeviations(d, l, 6).ei, IT = (g: number) => itValue(d, g);
    for (const g in mult) near(IT(+g), mult[g] * i, d <= 3 ? 0.16 : 0.08, `IT${g} at ${d}`);
    near(e('d'), 16 * D ** 0.44, 0.035, `d ${d}`); near(e('e'), 11 * D ** 0.41, 0.035, `e ${d}`); near(e('f'), 5.5 * D ** 0.41, 0.035, `f ${d}`); near(e('g'), 2.5 * D ** 0.34, 0.035, `g ${d}`);
    if (d > 3) { // up to 3 mm the letters k to s have values of their own
      near(b('k'), 0.6 * Math.cbrt(D), 0.035, `k ${d}`); near(b('m'), IT(7) - IT(6), 0.035, `m ${d}`); near(b('n'), 5 * D ** 0.34, 0.035, `n ${d}`);
      assert.ok(b('p') >= IT(7) && b('p') <= IT(7) + 5, `p ${d}: IT7 plus 0 to 5 µm`);
      if (d <= 50) assert.ok(b('s') >= IT(8) + 1 && b('s') <= IT(8) + 4, `s ${d}: IT8 plus 1 to 4 µm`); else near(b('s'), IT(7) + 0.4 * mean(d, F), 0.035, `s ${d}`);
      near(b('r'), Math.sqrt(b('p') * b('s')), 0.035, `r ${d}: the geometric mean of p and s`);
    }
    for (const g of [5, 6, 7, 8]) {
      for (const l of ['d', 'e', 'f', 'g', 'h']) assert.equal(holeDeviations(d, l.toUpperCase(), g).EI, 0 - shaftDeviations(d, l, g).es, `${l} ${g} at ${d}`);
      for (const l of ['k', 'm', 'n', 'p', 'r', 's']) {
        if (l === 'm' && g === 6 && d > 250 && d <= 315) continue; // the special case of the test above
        const delta = d > 3 && (g <= 7 || 'kmn'.includes(l)) ? IT(g) - IT(g - 1) : 0;
        assert.equal(holeDeviations(d, l.toUpperCase(), g).ES, 0 - shaftDeviations(d, l, 6).ei + delta, `${l.toUpperCase()}${g} at ${d}`);
      }
    }
  }
  assert.throws(() => holeDeviations(25, 'K', 9), /no K hole above grade 8/); assert.equal(holeDeviations(3, 'K', 9).ES, 0);
});

test('worked example: the O-ring page bore is an H8, and the fits that could go with it', () => {
  const h8 = isoFit(150, 'H', 8, 'f', 7);
  close(h8.hole.min, 150.0, 1e-9); close(h8.hole.max, 150.063, 1e-9);
  assert.deepEqual([Math.round(h8.cMin * 1000), Math.round(h8.cMax * 1000)], [43, 146]);
  assert.deepEqual(fit(150, 'H', 7, 'g', 6), [14, 79]);
  // an aluminium plug in a steel bore: tighter by 0.068 mm at +60 °C, looser by 0.103 mm at −40 °C
  close(clearanceShift(150, 23.4e-6, 12e-6, 60), -0.0684, 1e-6);
  close(clearanceShift(150, 23.4e-6, 12e-6, -40), 0.1026, 1e-6);
  // the aluminium attach ring on the steel ring: 310 H7/s6
  assert.deepEqual(fit(310, 'H', 7, 's', 6), [-202, -118]);
});
