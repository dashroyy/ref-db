import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BEACH as B, beach, bcCrit, bcDepth, bcEnd, bcFront, bcHalf, bcHigh, bcLife, bcMarks, bcN, bcX, bcY } from '../src/lib/ex/beach.ts';
import { nrF, shapeQ } from '../src/lib/lbb.ts';
import { baseFatigueStrength, equivalentReversed, fatigueFraction, marin, snCurve } from '../src/lib/fatigue.ts';
import { PARIS_CLASSES } from '../src/lib/proof.ts';
import { MATERIALS } from '../src/lib/materials.ts';

const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));
const num = (x: unknown) => Number(x);
/** K at the deepest point of the front (Newman-Raju), written out again. */
const K = (sigma: number, a: number) => sigma * Math.sqrt((Math.PI * a) / 1000 / shapeQ(B.ac)) * nrF(B.ac, a / B.t, Math.PI / 2);

test('beach: the inputs are the data of the site', () => {
  const m = MATERIALS.find((x) => x.name === '4340, example parts (illustrative)')!;
  assert.equal(B.kic, m.kic);
  assert.equal(B.uts, m.Ftu);
  const p = PARIS_CLASSES.find((x) => x.key === 'mart')!;
  assert.deepEqual([B.C, B.m], [p.C, p.m]);
  const page = readFileSync(new URL('../src/content/docs/fundamentals/fatigue.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  for (const t of ['<FatigueStages />', '25 mm section', `zero to ${B.sigma} MPa`]) assert.ok(page.includes(t), t);
});

test('beach: the critical depths and the life, against a step-by-step integration', () => {
  assert.ok(Math.abs(K(B.sigma, bcEnd) - B.kic) < 1e-6 && Math.abs(K(B.high, bcHigh) - B.kic) < 1e-6);
  assert.ok(bcEnd / B.t < 0.8); // inside the range of the fit
  assert.equal(bcEnd.toFixed(1), '10.4');
  assert.equal(bcHigh.toFixed(1), '5.7');
  // at the critical depth, no other point of the front has a higher K
  for (let p = 0; p <= 90; p++) assert.ok(B.sigma * Math.sqrt((Math.PI * bcEnd) / 1000 / shapeQ(B.ac)) * nrF(B.ac, bcEnd / B.t, (p * Math.PI) / 180) < B.kic + 1e-6, `angle ${p}`);
  assert.ok(bcCrit(600) < bcEnd && bcCrit(600) > bcHigh);
  // march over the cycles, 1 cycle at a time
  let a = B.a0, n = 0;
  const at: number[] = [];
  while (a < bcEnd) {
    if (n && n % B.block === 0) at.push(a);
    a += 1000 * B.C * K(B.sigma, a) ** B.m;
    n++;
  }
  assert.ok(Math.abs(n / bcLife - 1) < 0.001, `${n} against ${bcLife}`);
  assert.equal(at.length, bcMarks.length);
  at.forEach((x, i) => assert.ok(Math.abs(x / bcMarks[i] - 1) < 0.003, `mark ${i}: ${x} ${bcMarks[i]}`));
  assert.ok(Math.abs(bcN(bcHalf) / bcLife - 0.5) < 1e-3);
  assert.equal(bcHalf.toFixed(1), '1.3');
  // the marks are further and further apart
  const gap = bcMarks.map((x, i) => x - (i ? bcMarks[i - 1] : B.a0));
  for (let i = 1; i < gap.length; i++) assert.ok(gap[i] > gap[i - 1]);
  assert.ok(gap[gap.length - 1] / gap[0] > 30);
});

test('beach: a machined surface without the scratch has no failure in the median S-N estimate', () => {
  const b = baseFatigueStrength('steel', B.uts);
  const { se } = marin({ uts: B.uts, sePrime: b.se, surface: 'machined', load: 'axial', dMm: B.t, kd: 1, reliability: '50' });
  const s = equivalentReversed(B.sigma / 2, B.sigma / 2, B.uts, 1180, 'goodman');
  assert.ok(s < 0.9 * se, `${s} against ${se}`);
  assert.equal(snCurve(B.uts, se, b.nE, b.limit, fatigueFraction('steel', B.uts, 'axial')).N(s), Infinity);
});

test('beach: the readout, the face and the chart agree', () => {
  for (let j = 201; j <= 400; j++) {
    const s = beach(st(j / 200)), m = /^([\d ]+) cycles · crack ([\d.]+) mm deep$/.exec(String(s.rd.text))!;
    assert.ok(m, String(s.rd.text));
    const N = (B.chart.nMax * (num(s.dot.cx) - B.chart.x0)) / (B.chart.x1 - B.chart.x0), a = (B.ys - num(s.dot.cy)) / B.px;
    assert.ok(Math.abs(N - num(m[1].replace(/ /g, ''))) < 52);
    assert.ok(Math.abs(a - num(m[2])) < 0.052);
    assert.equal(s.front.d, s.grown.d);
    const h = /A[\d.]+,([\d.]+)/.exec(String(s.front.d))![1];
    assert.ok(Math.abs(num(h) / B.px - a) < 0.003);
  }
  const e = beach(st(4));
  assert.equal(e.front.d, bcFront(bcDepth(bcLife)));
  assert.equal(num(e.snap.y2), bcY(B.t));
  assert.ok(bcX(bcLife) < B.chart.x1 && bcEnd / B.ac * B.px < B.x1 - B.cx);
  // the rough zone covers the corners of the face at the end
  const q = ((B.x1 + 6 - B.cx) / num(e.rough.rx)) ** 2 + ((B.t * B.px) / num(e.rough.ry)) ** 2;
  assert.ok(q < 1, String(q));
});

test('beach: finite, opacities 0 to 1, continuous, short readouts', () => {
  let prev = beach(st(0));
  for (let j = 0; j <= 2400; j++) {
    const s = beach(st(j / 600));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(num(x) >= 0 && num(x) <= 1);
      if (a === 'width' || a === 'rx' || a === 'ry') assert.ok(num(x) >= 0);
      // the rough zone switches on below the smooth zone of the same size
      if (typeof x === 'number' && k !== 'roughg') assert.ok(Math.abs(x - num(prev[k][a])) <= (a === 'opacity' ? 0.16 : 8), `${k}.${a} jumps at ${j / 600}: ${prev[k][a]} to ${x}`);
    }
    assert.ok([...`${s.stat.text}${s.rd.text}`].length <= 105);
    assert.ok([...String(s.stat.text)].length <= 52);
    prev = s;
  }
  const a = beach([1, 1, 0, 0]);
  assert.ok(num(a.rough.ry) <= num(/A[\d.]+,([\d.]+)/.exec(String(a.grown.d))![1]) + 0.05);
});
