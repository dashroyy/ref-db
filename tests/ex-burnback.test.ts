import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BURNBACK as B, burnback, bbA0, bbArea, bbEdge, bbF, bbHalf, bbPressure, bbRays, bbSliver, bbSwing, bbTail, bbX, bbY } from '../src/lib/ex/burnback.ts';
import { burnBack, inPort, portOutline, type Port } from '../src/lib/grain.ts';

const near = (a: number, b: number, tol: number, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a} against ${b}`);

test('burnback: the exact edge is at the distance y from the port outline', () => {
  B.ports.forEach((port, i) => {
    const out = portOutline(port as Port, 0.02);
    for (const y of [2, 4.5, 9, 14, 19, 26, 33]) {
      if (y >= bbF[i].burnout) continue;
      for (const [px, py] of bbHalf(port, y, 12).pts) {
        const d = Math.min(...out.map(([x, z]) => Math.hypot(x - px, z - py)));
        near(d, y, 0.02, `${port.kind} at ${y}`);
        assert.ok(!inPort(port as Port, px, py));
      }
    }
  });
});

test('burnback: areas, touch depths and slivers agree with the simulator of the page', () => {
  B.ports.forEach((port, i) => {
    const bb = burnBack({ od: B.od, length: B.length, segments: 1, burningEnds: 0, port: port as Port }, 160, 400);
    // both are exact, so they agree at the corner of the curve too; bbEdge() draws an arc as 96 short lines
    for (const s of bb.steps.slice(0, -1)) if (s.y < bbF[i].burnout - 1e-3) near(s.burnArea * 1e-6, bbArea(port, s.y), 3e-4, `${port.kind} at ${s.y.toFixed(1)}`);
    near(bb.web, bbF[i].web, 0.2); // the figure takes the middle of the flat end of a slot, the simulator its corner
    near(bb.burnout, bbF[i].burnout, 1e-6);
    // the edge swept over the depth is the propellant
    const sweep = (a: number, b: number) => { let s = 0; for (let j = 0; j < 400; j++) s += (bbEdge(port, a + ((b - a) * (j + 0.5)) / 400) * (b - a)) / 400; return s; };
    const main = sweep(0, bbF[i].web), end = sweep(bbF[i].web, bbF[i].burnout);
    near(main + end, bb.caseArea - bb.portArea0, 0.001 * (main + end), 'propellant');
    near(bb.sliverFraction, end / (main + end), 0.008);
    if (i === 1) near(bbSliver(), end / (main + end), 0.002);
    assert.ok(bbEdge(port, bbF[i].burnout - 0.05) > 1 && bbEdge(port, bbF[i].burnout + 0.001) < 1e-3);
  });
  // the tube by hand: the numbers of the worked example
  near(bbA0[0], Math.PI * 0.08 * 0.6, 1e-4);
  near(bbArea(B.ports[0], 35 - 1e-6) / bbA0[0], 1.875, 1e-4);
  near(bbPressure(1.875), 7 / 2.66, 0.01);
});

test('burnback: what the steps say', () => {
  const [tube, star, slot] = bbF;
  assert.equal(tube.web, tube.burnout);
  assert.ok(star.web === 20 && slot.web === 5);
  const s = bbSwing(B.ports[1], star.web);
  assert.ok(s.max / bbA0[1] < 1.06 && s.min / bbA0[1] > 0.999);
  assert.ok(bbA0[2] > bbA0[1] && bbA0[1] > bbA0[0] && Math.abs(bbA0[2] / bbA0[0] - 2.9) < 0.05);
  for (let y = slot.web + 0.1; y < slot.burnout - 0.2; y += 0.2) assert.ok(bbArea(B.ports[2], y + 0.1) < bbArea(B.ports[2], y));
  near(bbSliver(), 0.238, 0.002);
  near(bbTail(0), 1, 0.002);
  // each arrow ends where its part of the edge disappears: at the case, or on the axis of a ridge
  bbRays.forEach((rays, i) => rays.forEach((r) => {
    const at = (t: number) => [r.p[0] + t * Math.cos(r.a), r.p[1] + t * Math.sin(r.a)];
    assert.ok(Math.hypot(...(at(r.end) as [number, number])) <= B.od / 2 + 1e-6);
    const out = portOutline(B.ports[i] as Port, 0.05).map(([x, y]) => [y, -x]); // the figure has a tip at the top
    const [x, y] = at(r.end * 0.9);
    near(Math.min(...out.map((q) => Math.hypot(q[0] - x, q[1] - y))), r.end * 0.9, 0.05, `ray ${B.ports[i].kind}`);
  }));
});

test('burnback: finite, opacities 0 to 1, no jump where a step starts, short readouts, dots on the curves', () => {
  const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));
  for (let j = 0; j <= 400; j++) {
    const s = burnback(st(j / 100));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity') assert.ok(Number(x) >= 0 && Number(x) <= 1);
      if (a === 'width') assert.ok(Number(x) >= 0);
    }
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 105);
  }
  for (const n of [1, 2, 3]) {
    const a = burnback(st(n)), b = burnback(st(n + 1e-6));
    for (const k of Object.keys(a)) for (const q of Object.keys(a[k])) if (typeof a[k][q] === 'number') near(Number(a[k][q]), Number(b[k][q]), 0.5, `${k}.${q} at step ${n}`);
  }
  const s = burnback([1, 0.5, 0, 0]), y = ((Number(s.dotb.cx) - bbX(1, 0)) * B.chart.yMax) / B.chart.w;
  near(Number(s.dotb.cy), bbY(bbArea(B.ports[1], y)), 0.1);
  assert.match(String(s.rd.text), new RegExp(`^${y.toFixed(0)} mm`));
  assert.ok(bbEdge(B.ports[1], 40) === 0);
});
