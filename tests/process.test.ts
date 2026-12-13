import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROCESSES, process, screen, ROUTES, routeCost, breakEven, cheaperBelow, isoFactor, sizeScale, amChecks } from '../src/lib/process.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('the process table is consistent', () => {
  assert.equal(new Set(PROCESSES.map((p) => p.key)).size, PROCESSES.length);
  for (const p of PROCESSES) {
    assert.ok(p.tol[0] <= p.tol[1], p.name); assert.ok(p.ra[0] <= p.ra[1] && p.ra[1] <= p.ra[2], p.name);
    assert.ok(p.qty[0] <= p.qty[1]);
  }
});

test('screen: a seal bore needs a finishing process, an internal channel needs AM or casting', () => {
  const s = screen({ tol: 0.03, ra: 0.4, qty: 20, size: 310, internal: false });
  const fit = (k: string) => s.find((x) => x.p.key === k)!;
  assert.equal(fit('grind').asMade, 'usual'); assert.equal(fit('turn').asMade, 'care'); assert.equal(fit('sand').asMade, 'no');
  assert.equal(fit('forge').score, 1, 'a forging meets it only after machining');
  const ch = screen({ tol: 0.2, ra: 12.5, qty: 10, size: 150, internal: true });
  assert.deepEqual(ch.filter((x) => x.ok).map((x) => x.p.key).sort(), ['invest', 'lpbf', 'sand']);
  assert.equal(screen({ tol: 0.2, ra: 12.5, qty: 10, size: 600, internal: true }).find((x) => x.p.key === 'lpbf')!.ok, false, 'too large for a powder bed');
});

test('cost by route: tooling shared over the quantity, and the break-even quantity', () => {
  const o = { mass: 6, pricePerKg: 12, rate: 90 };
  const r = (k: string) => ROUTES.find((x) => x.key === k)!;
  const b = routeCost(r('billet'), { ...o, qty: 1 });
  close(b.material, 8 * 6 * 12, 1e-9); close(b.total, 576 + 900, 1e-9);
  const f10 = routeCost(r('forge'), { ...o, qty: 10 });
  close(f10.tooling, 2500, 1e-9); close(f10.total, 2500 + 180 + 400 + 360, 1e-9);
  const n = breakEven(r('billet'), r('forge'), o);
  close(n, 25000 / (1476 - 940), 1e-9);
  close(routeCost(r('billet'), { ...o, qty: n }).total, routeCost(r('forge'), { ...o, qty: n }).total, 1e-6, 'equal cost at the break-even');
  assert.equal(breakEven(r('billet'), r('am'), o), Infinity, 'AM never beats bar for this part');
  assert.ok(process('lpbf'));
});

test('break-even: whole quantities, and a route that is cheaper only below a quantity', () => {
  const o = { mass: 6, pricePerKg: 12, rate: 90 };
  const r = (k: string) => ROUTES.find((x) => x.key === k)!;
  // page: the casting is cheaper than bar above 22 parts (n = 22.10), the forging above 46 (n = 46.64)
  const nc = breakEven(r('billet'), r('cast'), o), nf = breakEven(r('billet'), r('forge'), o);
  close(nc, 22.10, 0.01); close(nf, 46.64, 0.01);
  assert.equal(Math.floor(nc), 22); assert.equal(Math.floor(nf), 46);
  assert.ok(routeCost(r('cast'), { ...o, qty: 23 }).total < routeCost(r('billet'), { ...o, qty: 23 }).total, 'cheaper at 23');
  assert.ok(routeCost(r('cast'), { ...o, qty: 22 }).total > routeCost(r('billet'), { ...o, qty: 22 }).total, 'dearer at 22');
  // bar with 3000 of tooling: LPBF (no tooling, higher unit cost) is cheaper below 3000 / (2818.6 - 1476) = 2.23 parts
  const bar3 = { ...r('billet'), tooling: 3000 };
  close(cheaperBelow(bar3, r('am'), o), 3000 / (2818.6 - 1476), 1e-9);
  assert.equal(breakEven(bar3, r('am'), o), Infinity, 'never cheaper above a quantity');
  close(routeCost(bar3, { ...o, qty: 2 }).total, 2976, 1e-9); close(routeCost(r('am'), { ...o, qty: 2 }).total, 2818.6, 1e-9);
  assert.ok(Number.isNaN(cheaperBelow(r('billet'), r('am'), o)), 'default data: same tooling, no lower region');
  assert.ok(Number.isNaN(cheaperBelow(r('billet'), r('forge'), o)));
});

test('size of the feature: ISO 286-1 tolerance factor', () => {
  // ISO 286-1 Table 1: IT7 = 16 i. 30–50 mm: 25 µm; 120–180 mm: 40 µm; IT8 120–180 mm: 63 µm; IT7 500–630 mm: 70 µm
  assert.equal(Math.round(16 * isoFactor(Math.sqrt(30 * 50))), 25);
  assert.equal(Math.round(16 * isoFactor(Math.sqrt(120 * 180))), 40);
  assert.equal(Math.round(25 * isoFactor(Math.sqrt(120 * 180))), 63);
  assert.equal(Math.round(16 * isoFactor(Math.sqrt(500 * 630))), 70);
  close(sizeScale(50), 1, 1e-12); assert.equal(sizeScale(undefined), 1); assert.equal(sizeScale(NaN), 1);
  close(sizeScale(150), 1.488, 0.001, 'the 150 mm seal bore is about 1.5 times harder to hold');
  // blank size: unchanged screen; at 150 mm, flow forming no longer holds ±0.03 mm as made
  const base = { tol: 0.03, ra: 0.4, qty: 20, size: 310, internal: false };
  const fit = (s: ReturnType<typeof screen>, k: string) => s.find((x) => x.p.key === k)!;
  assert.equal(fit(screen(base), 'flow').asMade, 'care'); assert.equal(fit(screen({ ...base, feature: 150 }), 'flow').asMade, 'no');
  assert.equal(fit(screen({ ...base, feature: 150 }), 'turn').asMade, 'care'); assert.equal(fit(screen({ ...base, feature: 150 }), 'grind').asMade, 'usual');
  assert.equal(fit(screen({ ...base, feature: 150 }), 'turn').tol, 'care', '0.025 x 1.49 = 0.037 > 0.03');
  assert.equal(fit(screen(base), 'mill').tol, 'care');
  assert.equal(fit(screen({ ...base, feature: 10 }), 'mill').tol, 'usual', 'a 10 mm feature is easier: 0.05 x 0.574 = 0.029 <= 0.03');
});

test('LPBF design checks', () => {
  const good = amChecks({ overhang: 50, hole: 5, wall: 1, channel: 4, channelLength: 100, height: 200, machineHeight: 350 });
  assert.equal(good.worst, 'ok');
  const bad = amChecks({ overhang: 20, hole: 12, wall: 0.2, channel: 0.8, channelLength: 100, height: 500, machineHeight: 350 });
  assert.equal(bad.worst, 'bad'); assert.ok(bad.checks.every((c) => c.level === 'bad'));
  assert.equal(amChecks({ overhang: 40, hole: 7, wall: 0.4, channel: 2, channelLength: 200, height: 100, machineHeight: 350 }).worst, 'warn');
});
