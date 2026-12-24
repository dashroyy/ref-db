import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SANDBOX } from '../src/lib/game/contract.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { DEPTHS, STATIONS, heatOf } from '../src/lib/game/heat.ts';
import { hotParts, nozzlePath, nozzleStations, sizeOf } from '../src/lib/game/outline.ts';
import { POINTS, nozzleWay, readNozzle } from '../src/lib/game/nozzleread.ts';

type Pt = [number, number];
/** The outer radius of the insert as it is drawn, mm, at a place along the motor. */
const backOf = (d: MotorDesign) => { const k = sizeOf(d), p = (hotParts(d).insert as Pt[]).map(([x, r]) => [x * k, r * k]), xs = p.map((q) => q[0]); return { from: Math.min(...xs), to: Math.max(...xs), at(x: number) { let r = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) r = Math.max(r, a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])); }); return r; } }; };
const share = (d: MotorDesign) => { const { path, exitX } = nozzlePath(d), x0 = path[0][0]; return (x: number) => (x - x0) / (exitX - x0); };

test('hot carbon ends at the drawn back of the insert, at every place between the 24 that are solved', () => {
  for (const d of [SANDBOX, { ...SANDBOX, throatD: 34, exitD: 150 }, { ...SANDBOX, caseOd: 400, grainLength: 1800, throatD: 90, exitD: 260 }] as MotorDesign[]) {
    const st = nozzleStations(d), rows = new Float32Array(STATIONS * DEPTHS); st.forEach((q, j) => { const t = q.layers.length > 2 ? q.layers.slice(0, -2).reduce((a, l) => a + l.t, 0) : 0; for (let i = 0; i < DEPTHS; i++) rows[j * DEPTHS + i] = (60 * i) / (DEPTHS - 1) < t ? 2000 : 100; }); // carbon at 2000 °C in a lining at 100 °C
    const way = nozzleWay(d), back = backOf(d), s = share(d);
    for (let x = back.from + 0.2; x < back.to - 0.2; x += 0.7) { const r = back.at(x), in_ = x < back.from + 6 || x > back.to - 6 ? 0.8 * sizeOf(d) + 1 : 0.5; assert.equal(readNozzle(rows, way, s(x), (r - in_) / 1000), 2000, `inside at ${x}`); assert.equal(readNozzle(rows, way, s(x), (r + in_ + 1) / 1000), 100, `behind it at ${x}`); }
    for (const x of [back.from - 0.3, back.from - 4, back.to + 0.3, back.to + 4]) assert.equal(readNozzle(rows, way, s(x), 0), 100, 'the lining beside it takes nothing from the insert');
  }
});

test('the computed heat runs along the back of the insert without steps', () => {
  const d = SANDBOX, f = fire(d, { tempC: 20 }), h = heatOf(d, f, nozzleStations(d)), way = nozzleWay(d), back = backOf(d), s = share(d);
  for (const t of [3, f.burnTime + 1]) { const rows = h.nozzleAt(t); let last = NaN, worst = 0; for (let x = back.from + 2; x < back.to - 2; x += 0.5) { const T = readNozzle(rows, way, s(x), (back.at(x) - 0.4) / 1000); if (last === last) worst = Math.max(worst, Math.abs(T - last)); last = T; } assert.ok(worst < 40, `${worst.toFixed(0)} °C in half a millimetre at ${t.toFixed(1)} s`); }
});

test('with several nozzles the depth is counted from the wall of one of them', () => {
  const d = { ...SANDBOX, nozzles: 4 } as MotorDesign, way = nozzleWay(d); assert.ok(Math.abs(way[4 * (POINTS - 1)] * 1000 - d.exitD / 2 / 2) < 0.5, `${way[4 * (POINTS - 1)] * 1000} mm at the exit`); assert.ok(way[0] * 1000 > d.exitD / 2);
});
