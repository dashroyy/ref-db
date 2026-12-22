import { test } from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/threads.json' with { type: 'json' };
import { extLimits965, intLimits965, parseClass, deviation, engagementN, tolPitchExt, tolPitchInt, tolMajor, tolMinor, r40 } from '../src/lib/iso965.ts';

test('a class is read as pitch diameter first, then crest diameter', () => {
  assert.deepEqual(parseClass('5g6g'), { pitch: 5, pitchPos: 'g', crest: 6, crestPos: 'g', internal: false });
  assert.deepEqual(parseClass('6H'), { pitch: 6, pitchPos: 'H', crest: 6, crestPos: 'H', internal: true });
  // Td has grades 4, 6 and 8 only, and TD2 has no grade 9
  for (const c of ['5g', '7h', '9H', '3H', '6x', 'g6', '6g6H']) assert.equal(parseClass(c), undefined, c);
});

test('the ISO 965-1 tables give the ISO 965-2 limits of every size in the library', () => {
  const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 0.0016, `${what}: ${a} against ${b}`);
  let n = 0;
  for (const t of data.metric as unknown as { d: number; P: number; ext: Record<string, number[]>; int: Record<string, number[]> }[]) {
    for (const [cls, v] of Object.entries(t.ext)) {
      const l = extLimits965(t.d, t.P, cls)!, w = `M${t.d}x${t.P} ${cls}`;
      near(l.dmax, v[0], w); near(l.dmin, v[1], w); near(l.d2max, v[2], w); near(l.d2min, v[3], w); n++;
    }
    if (!t.int['6H']) continue;
    const [D1min, D1max, D2min, D2max] = t.int['6H'], i = intLimits965(t.d, t.P, '6H')!, w = `M${t.d}x${t.P} 6H`;
    near(i.D1min, D1min, w); near(i.D1max, D1max, w); near(i.D2min, D2min, w); near(i.D2max, D2max, w); n++;
  }
  assert.ok(n > 200, String(n));
});

test('a grade that the standard leaves blank has no value', () => {
  assert.equal(tolMinor(0.2, 6), undefined); // P 0.2 has TD1 grade 4 only
  assert.equal(tolMajor(0.5, 8), undefined);
  assert.equal(tolMajor(4, 6), 475); // the formula gives 450: the table governs
  assert.equal(tolPitchExt(10, 1.5, 6), 132); assert.equal(tolPitchInt(10, 1.5, 6), 180);
  assert.deepEqual(engagementN(10, 1.5), [5, 15]);
  assert.equal(deviation('g', 8), -100); assert.equal(deviation('H', 1), 0);
});

test('grades and positions order the limits', () => {
  for (const [d, P] of [[1, 0.25], [6, 1], [14, 1], [30, 2], [64, 6], [100, 6]] as const) {
    if (P >= 0.8) assert.ok(extLimits965(d, P, '8h')); else assert.equal(extLimits965(d, P, '8h'), undefined);
    const w = (c: string) => { const l = extLimits965(d, P, c)!; return l.d2max - l.d2min; };
    assert.ok(w('4h') < w('5h6h') && w('5h6h') < w('6h') && (P < 0.8 || w('6h') < w('8h')), `M${d}x${P}`);
    const m = (c: string) => extLimits965(d, P, c)!.d2max;
    assert.ok(m('6g') < m('6h'));
    if (P >= 0.5) assert.ok(m('6e') < m('6f') && m('6f') < m('6g')); // e starts at P = 0.5 mm
    if (P < 0.35) continue; // no grade 6 for the smallest internal threads
    const g = intLimits965(d, P, '6G')!, h = intLimits965(d, P, '6H')!;
    assert.ok(g.D2min > h.D2min && g.Dmin > h.Dmin);
  }
  assert.equal(extLimits965(0.9, 0.225, '6g'), undefined); assert.equal(extLimits965(10, 1.1, '6g'), undefined);
  assert.equal(r40(188.8), 190);
});
