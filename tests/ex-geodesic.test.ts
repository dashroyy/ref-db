import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GEODESIC as G, geodesic, gdAngle, gdBand, gdCurve, gdEnd, gdNet, gdRing, gdTurns, gdWound, gdX, gdY } from '../src/lib/ex/geodesic.ts';
import { angleAt, isotensoid } from '../src/lib/composite.ts';

const near = (a: number, b: number, tol: number, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} against ${b}`);
const R = G.R, L = G.LR * R;

test('geodesic: r·sin α stays constant along each wound path (Clairaut), and the path turns at the opening', () => {
  gdWound().forEach((w, i) => {
    const r0 = G.open[i] * R;
    let worst = 0;
    for (let j = 1; j < 400; j++) {
      const a = w.v[j - 1], b = w.v[j], ds = b.s - a.s, r = (a.r + b.r) / 2;
      if (ds < 1.5 || Math.abs(a.r - b.r) > 0.12 * r) continue; // a chord across a large change of radius is not a tangent
      worst = Math.max(worst, Math.abs((r * r * (b.phi - a.phi)) / ds - r0) / r0); // r·sin α = r²·dφ/ds
    }
    assert.ok(worst < 0.03, `opening ${i}: ${worst}`);
    near(Math.min(...w.v.map((p) => p.r)), r0, 1e-6);
    near(Math.max(...w.v.map((p) => Math.abs(p.x))), gdEnd(i), 1e-6);
  });
  near(gdAngle[0], 19.4712, 1e-3);
  near(gdAngle[1], 30, 1e-9);
});

test('geodesic: the pattern closes, and each boss touch is a new one', () => {
  gdWound().forEach((w, i) => {
    // the azimuths where the circuits cross the forward tangent line, on the way aft
    const starts: number[] = [];
    w.v.forEach((p, j) => { if (Math.abs(p.x + L / 2) < 1e-6 && w.v[j + 1] && w.v[j + 1].x > p.x + 1 && (j === 0 || Math.abs(w.v[j - 1].x - p.x) < 1e-6)) starts.push(p.phi); });
    assert.equal(starts.length, G.circuits + 1);
    const turn = 2 * Math.PI, f = starts.map((x) => (((x - starts[0]) % turn) + turn) % turn);
    near(Math.min(f[G.circuits], turn - f[G.circuits]), 0, 0.03, `closed ${i}`);
    const s = f.slice(0, G.circuits).map((x) => (x > turn - 0.05 ? 0 : x)).sort((a, b) => a - b);
    s.forEach((x, j) => near(x, (j * turn) / G.circuits, 0.03, `opening ${i}, circuit ${j}`));
  });
});

test('geodesic: a 30° band turns at 0.5 R on the dome for R/3, and the fibre total stays 1.5', () => {
  const iso = isotensoid(G.open[0]), { half } = gdBand(0.5, 0.5, 400);
  // from the points in space: r·sin α = r²·dφ/ds = 0.5 on the whole dome
  for (let j = 100; j < half.length; j++) {
    const a = half[j - 1], b = half[j], r = (a.rho + b.rho) / 2, dphi = b.phi - a.phi;
    const ds = Math.hypot(b.rho - a.rho, b.z - a.z, r * dphi);
    near((r * r * dphi) / ds, 0.5, 0.012, `at ${r.toFixed(3)}`);
  }
  near(half[half.length - 1].rho, 0.5, 1e-9);
  assert.ok(half[half.length - 1].z < iso.height && 0.5 > iso.rhoC);
  // the same integral with the opening itself gives the path of the library
  near(gdBand(G.open[0] + 0.0025, G.open[0] + 0.0025, 400).turn, 1.499, 0.05);
  gdNet.forEach((q, i) => {
    const a = (gdAngle[i] * Math.PI) / 180;
    near(q.helical * Math.cos(a) ** 2, 0.5, 1e-9); // the axial load pR/2
    near(q.helical * Math.sin(a) ** 2 + q.hoop, 1, 1e-9); // the hoop load pR
    near(q.total, 1.5, 1e-9);
  });
  assert.ok(gdNet[1].helical > gdNet[0].helical && gdNet[1].hoop < gdNet[0].hoop);
  near(iso.buildUp(G.open[0] * Math.SQRT2), 2.83, 0.01);
  assert.ok(gdTurns > 20);
  for (const d of [gdCurve(1 / 3), gdCurve(1 / 2), gdRing(0, 10)]) assert.doesNotMatch(d, /NaN/);
});

test('geodesic: finite, opacities 0 to 1, no jump where a step starts, short readouts that agree with the drawing', () => {
  const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));
  let prev = geodesic(st(0));
  for (let j = 0; j <= 800; j++) {
    const s = geodesic(st(j / 200));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(Number(x) >= 0 && Number(x) <= 1, `${k} ${x}`);
      if (a === 'width') assert.ok(Number(x) >= 0);
      if (typeof x === 'number' && a !== 'opacity' && !['head', 'dot', 'angt', 'wipe', 'lay'].includes(k)) near(x, Number(prev[k][a]), 12, `${k}.${a} at ${j}`);
    }
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 105);
    prev = s;
  }
  for (const n of [1, 2, 3]) {
    const a = geodesic(st(n)), b = geodesic(st(n + 1e-6));
    for (const k of Object.keys(a)) for (const q of Object.keys(a[k])) if (typeof a[k][q] === 'number' && (q === 'opacity' || Number(a[k].opacity ?? 1) > 0)) near(Number(a[k][q]), Number(b[k][q]), 0.6, `${k}.${q} at step ${n}`);
  }
  // the dot of the chart is on the curve and shows the same numbers as the readout
  for (const u of [0.2, 0.4, 0.5, 0.6]) {
    const s = geodesic([u, 0, 0, 0]), rho = (Number(s.dot.cx) - G.chart.x0) / (G.chart.x1 - G.chart.x0);
    near(Number(s.dot.cy), gdY(angleAt(Math.max(rho, 1 / 3), 1 / 3)), 4);
    assert.match(String(s.rd.text), new RegExp(`r = ${rho.toFixed(2).slice(0, 3)}`));
  }
  assert.match(String(geodesic([1, 1, 1, 1]).rd.text), /0\.50 R · angle 30\.0°/);
  near(Number(geodesic([1, 1, 1, 1]).dot.cx), gdX(1), 1);
});
