// The heat that soaks through after the burn, as the infrared picture and the sensor labels of the range show it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as THREE from 'three';
import { makeField } from '../src/game/views.ts';
import { SANDBOX } from '../src/lib/game/contract.ts';
import { DEPTHS, STATIONS, bartz, contacts, gasIn, heatOf } from '../src/lib/game/heat.ts';
import { THROAT_WEAR, caseRi, fire, insulOf, metalOf, propOf } from '../src/lib/game/motor.ts';
import { INSERTS } from '../src/lib/game/stock.ts';
import { heatRatio } from '../src/lib/nozzle.ts';

const D = SANDBOX, f = fire(D, { tempC: 20 }), metal = metalOf(D).heat, H = heatOf(D, f, Array.from({ length: STATIONS }, (_, i) => ({ ratio: 1 + i / 8, layers: [{ m: INSERTS.graphite.heat, t: 40 }] })), metal), end = H.end;

test('the picture shows the soak: the outside of the case gets hotter for a while after the flame is out, then cools', () => {
  const field = makeField(); field.shape(caseRi(D) - D.insulation, D.caseOd / 2, caseRi(D) - D.insulation, -D.grainLength / 2, D.grainLength / 2, D.grainLength / 2 + 300, D.caseOd / 4, D);
  const T = (s: number) => { field.set(H, end + s); let m = -273; for (let a = 0; a < 360; a += 5) m = Math.max(m, field.at(new THREE.Vector3(0, (D.caseOd / 2000) * Math.cos((a * Math.PI) / 180), (D.caseOd / 2000) * Math.sin((a * Math.PI) / 180)), 'case')[0]); return m; };
  const late = H.bond.tube.when - end, now = T(0), top = T(late), cool = T(300); assert.ok(late > 5, `hottest ${late} s after the burn`); assert.ok(top > now + 20, `${now} at the end of the burn, ${top} later`); assert.ok(cool < top - 5, `${cool} after five minutes`); assert.ok(top < H.bond.tube.peak + 1 && top > H.bond.tube.peak - 12, `${top} on the outside, ${H.bond.tube.peak} under the insulation`);
});
test('the soak agrees with a plain second solution of the same wall, step by step', () => {
  const c = contacts(D, f), P = propOf(D), rub = insulOf(D), gas = gasIn(D, f), L = D.insulation / 1000, Rg = caseRi(D) - D.insulation, hc = bartz(1, D.throatD, P) * heatRatio(Math.max(1, (2 * Rg) / D.throatD) ** 2), n = 30, k = rub.heat.k, C = rub.heat.rho * rub.heat.cp, T = new Float64Array(n + 1).fill(20), V = new Float64Array(n + 1); let worn = 0, t = 0;
  const to = (stop: number) => { while (t < stop - 1e-9) { // explicit steps through the rubber; the thin metal behind it is one lump, and its outside is bare turned steel, 0.21 (radiate.ts)
    const dx = (L - worn) / n, dt = Math.min((0.4 * dx * dx * C) / k, 0.02, stop - t), p = gas.p(t + dt / 2), hot = t >= c.usual && p > 0, h = hot ? hc * p ** 0.8 : 5, Tg = hot ? P.tFlame - 273 : 20, F = (k * dt) / (C * dx * dx), B = (h * dx) / k, m = T[n] + 273, out = 12 + 0.21 * 5.67e-8 * (m * m + 293 ** 2) * (m + 293);
    for (let i = 1; i < n; i++) V[i] = T[i] + F * (T[i - 1] - 2 * T[i] + T[i + 1]); V[0] = (T[0] + 2 * F * (T[1] + B * Tg)) / (1 + 2 * F + 2 * F * B); V[n] = T[n] + (dt * ((k / dx) * (T[n - 1] - T[n]) - out * (T[n] - 20))) / ((C * dx) / 2 + metal.rho * metal.cp * (D.wall / 1000));
    const w = hot ? (0.25 * rub.erosion * (p / THROAT_WEAR.pRef) ** THROAT_WEAR.m * dt) / 1000 : 0, left = L - worn - w; for (let i = 0; i <= n; i++) { const u = ((w + (i * left) / n) / (L - worn)) * n, j = Math.min(n - 1, Math.floor(u)); T[i] = V[j] + (u - j) * (V[j + 1] - V[j]); } worn += w; t += dt; } return T[n]; };
  for (const s of [0, 5, 15, 30, 60, 120, 300]) { const a = H.rowsAt(end + s)[10 * DEPTHS + DEPTHS - 1], b = to(end + s); assert.ok(Math.abs(a - b) < 1.5 + 0.03 * (a - 20), `${s} s after the burn: ${a.toFixed(1)} in the picture, ${b.toFixed(1)} the second way`); }
});
test('the labels of the sensors read the same numbers as the plot', () => {
  const field = makeField(); for (const t of [0.4 * end, end, end + 60]) { field.set(H, t); const n = H.nozzleAt(t); assert.equal(field.nozzle.length, n.length); for (let i = 0; i < n.length; i += 7) assert.ok(Math.abs(field.nozzle[i] - n[i]) < 0.01, `${t} s, ${i}`); }
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'); assert.ok(!/u(Noz|Case)\.value\.image/.test(page), 'the table of the graphics card holds two numbers for each place'); assert.ok(page.includes('field.nozzle'));
});
