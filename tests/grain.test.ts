import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  inPort, burnBack, burnMap, frontAt, frontRadii, webTo, portOutline, performance, throatForPeak, grainStructure, webLimit,
  type BurnBack, type GrainGeometry, type GrainStructInputs, type Port,
} from '../src/lib/grain.ts';

const close = (a: number, b: number, rel = 1e-3) =>
  assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${a} ≉ ${b}`);

const prop = { rhoP: 1770, a: 4.05, n: 0.35, cStar: 1540 };
const tube: GrainGeometry = { od: 150, length: 600, segments: 1, burningEnds: 0, port: { kind: 'circular', d: 80 } };

test('star port: tips and valleys are where they should be', () => {
  const star = { kind: 'star' as const, points: 6, tipD: 100, valleyD: 50 };
  assert.ok(inPort(star, 49, 0)); // just inside a tip
  assert.ok(!inPort(star, 51, 0)); // just beyond a tip
  const v = Math.PI / 6; // first valley
  assert.ok(inPort(star, 24 * Math.cos(v), 24 * Math.sin(v)));
  assert.ok(!inPort(star, 26 * Math.cos(v), 26 * Math.sin(v)));
});

test('circular port burn-back matches the analytic perimeter 2π(r + y)', () => {
  const bb = burnBack(tube);
  close(bb.portArea0, Math.PI * 40 ** 2, 1e-9);
  assert.equal(bb.web, 35);
  assert.equal(bb.burnout, 35);
  for (const s of bb.steps.slice(0, -1)) close(s.perimeter, 2 * Math.PI * (40 + s.y), 1e-9);
  assert.equal(bb.sliverFraction, 0);
  close(bb.volumetricLoading, 1 - (80 / 150) ** 2, 1e-9);
});

test('throat sized for a peak pressure delivers that peak', () => {
  const bb = burnBack(tube);
  const dt = throatForPeak(bb, prop, 7);
  close(performance(bb, prop, dt, 1.5).pMax, 7, 0.005);
});

test('total impulse = C_F · c* · propellant mass (mass conservation)', () => {
  for (const g of [tube, { ...tube, burningEnds: 2 as const, segments: 4, length: 150 }]) {
    const bb = burnBack(g);
    const perf = performance(bb, prop, throatForPeak(bb, prop, 7), 1.5);
    close(perf.impulse, 1.5 * prop.cStar * perf.propMass, 0.001);
  }
});

test('profiles: tube is progressive, BATES is near neutral, end burner is neutral', () => {
  const t = burnBack(tube);
  assert.equal(performance(t, prop, 20, 1.5).profile, 'progressive');
  const bates = burnBack({ od: 150, length: 225, segments: 4, burningEnds: 2, port: { kind: 'circular', d: 50 } });
  assert.ok(performance(bates, prop, 20, 1.5).progressivity < 1.3);
  const end = burnBack({ od: 150, length: 400, segments: 1, burningEnds: 1, port: { kind: 'end' } });
  assert.equal(performance(end, prop, 10, 1.5).profile, 'neutral');
});

const base: GrainStructInputs = {
  boreD: 100, od: 300, alphaP: 100e-6, alphaC: 12e-6, dT: -100,
  eRelaxed: 3.6, bulkK: 3500, pressure: 10, caseE: 205000, caseNu: 0.3, caseT: 1.377, kt: 1,
};

test('worked example on the grain page: thermal, pressure and bond', () => {
  const r = grainStructure(base);
  close(r.thermal, 0.1044, 2e-3);
  close(r.pressure, 0.05633, 2e-3);
  close(r.combined, 0.1607, 2e-3);
  close(r.bond, 0.2534, 2e-3);
});

test('thermal bore strain is independent of propellant modulus and grows with web', () => {
  const soft = grainStructure({ ...base, eRelaxed: 1 }).thermal;
  const stiff = grainStructure({ ...base, eRelaxed: 100 }).thermal;
  assert.equal(soft, stiff);
  assert.ok(grainStructure({ ...base, boreD: 60 }).thermal > grainStructure(base).thermal);
});

test('worked example on the grain page: tube grain against the closed-form integral', () => {
  const bb = burnBack(tube);
  const dt = throatForPeak(bb, prop, 7);
  close(dt, 33.49, 3e-4);
  const p = performance(bb, prop, dt, 1.5);
  close(p.trace[0].p, 2.661, 5e-4); // 7 × (80/150)^(1/0.65)
  close(p.burnTime, 5.114, 1e-3); // ∫ dy / (a pⁿ) done by hand
  close(p.propMass, 13.43, 5e-3);
  close(p.impulse, 1.5 * 1540 * 13.43, 1e-3);
});

test('wound case: the given case strains replace the thin isotropic wall (composite-cases worked example)', () => {
  // Netting at MEOP: 3920 / (1.25 × 230,000) in both directions. Hand: 9 ε + 4 (ε + 10/3500) = 18.9 %.
  const e = 3920 / (1.25 * 230000);
  const wound = { ...base, alphaC: 0.5e-6, caseE: 135000, caseNu: 0.3, caseT: 1.196, caseHoop: e, caseAxial: e };
  const r = grainStructure(wound);
  close(r.pressure, 9 * e + 4 * (e + 10 / 3500), 1e-9);
  close(r.pressure, 0.1887, 2e-3);
  close(r.caseHoop, e, 1e-12);
  // The isotropic wall with the fibre-direction modulus gives less than half of that: the defect the inputs remove.
  const iso = grainStructure({ ...wound, caseHoop: undefined, caseAxial: undefined });
  assert.ok(iso.pressure < 0.5 * r.pressure);
});

test('web limit: worked example on the grain page (SF 1.5, capability 39.6 %)', () => {
  const ex = { ...base, alphaC: 12.3e-6, caseNu: 0.29 };
  const allow = { thermal: 0.396 / 1.5, pressure: 0.396 / 1.5, combined: 0.396 / 1.5, bond: 0.7 / 1.5 };
  const lim = webLimit(ex, allow);
  // Hand: combined = 1.9688 % m² − 1.6375 % = 26.4 % at m² = 14.241, so wf = 1 − 1/3.7737 = 0.7350.
  close(lim.wf, 0.7350, 1e-3);
  assert.equal(lim.governs, 'combined');
  close(grainStructure({ ...ex, boreD: 300 * (1 - lim.wf) }).combined, 0.264, 1e-9);
  // A warm grain with no pressure has nothing in tension: no limit.
  assert.deepEqual(webLimit({ ...ex, dT: 10, pressure: 0 }, allow), { wf: 1, governs: null });
  // An allowable below the strain at m = 1 leaves no web that passes.
  assert.equal(webLimit(ex, { ...allow, combined: 0.001 }).wf, 0);
});

test('a star whose last slivers go at once still gives a finite burn time and impulse', () => {
  for (const [points, tipD, valleyD] of [[6, 70, 30], [7, 70, 40], [8, 90, 40], [9, 90, 50]]) {
    const f = performance(burnBack({ od: 150, length: 600, segments: 1, burningEnds: 0, port: { kind: 'star', points, tipD, valleyD } }, 160, 300), prop, 30, 1.5);
    assert.ok(Number.isFinite(f.burnTime) && f.burnTime > 0 && Number.isFinite(f.impulse) && f.impulse > 0, `${points} points: ${f.burnTime} s, ${f.impulse} N·s`);
  }
});

// ---------------------------------------------------------------------------
// The exact front
// ---------------------------------------------------------------------------

const lcg = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Any star or slotted port that the simulator accepts, in a case of radius R: also slots that overlap, or barely leave the core. */
function randomPort(r: () => number, R: number): Port {
  const pick = (a: number, b: number) => a + (b - a) * r();
  if (r() < 0.5) { const tipD = 2 * R * pick(0.15, 0.98); return { kind: 'star', points: Math.floor(pick(3, 17)), tipD, valleyD: tipD * pick(0.05, 0.99) }; }
  const slots = Math.floor(pick(1, 17)), slotD = 2 * R * pick(0.2, 0.97), coreD = slotD * pick(0.1, 0.99), wide = r() < 0.3;
  return { kind: 'slots', slots, coreD, slotW: wide ? coreD * pick(0.05, 0.9) : Math.min(0.9 * coreD, (Math.PI * coreD * pick(0.05, 0.85)) / slots), slotD };
}
const solid = (od: number, port: Port, more: Partial<GrainGeometry> = {}): GrainGeometry => ({ od, length: 600, segments: 1, burningEnds: 0, port, ...more });
/** The volume that the burning area sweeps over the web, by the trapezium rule on the steps. */
const swept = (bb: BurnBack) => bb.steps.reduce((s, q, i, a) => (i ? s + ((q.burnArea + a[i - 1].burnArea) / 2) * (q.y - a[i - 1].y) : 0), 0);

test('the perimeter of a star and of slots up to the first contact, against the sum of arcs and edges by hand', () => {
  // star: at each tip an arc of radius y as wide as the normal of the flank, then the flank moved out by y, up to the ridge
  const star = (n: number, rt: number, rv: number, y: number) => {
    const S = Math.PI / n, ex = rt - rv * Math.cos(S), ey = rv * Math.sin(S), E = Math.hypot(ex, ey), nx = ey / E, ny = ex / E;
    const ax = rt + y * nx, ay = y * ny, k = (ax * Math.sin(S) - ay * Math.cos(S)) / ((ey * Math.cos(S) + ex * Math.sin(S)) / E);
    return 2 * n * (y * Math.atan2(ny, nx) + k);
  };
  // slots: half the flat end, a quarter circle, the side, and the arc of the core between two slots
  const slots = (n: number, rc: number, w: number, L: number, y: number) => {
    const foot = Math.asin((w + y) / (rc + y));
    return 2 * n * (w + (Math.PI / 2) * y + L - (rc + y) * Math.cos(foot) + (rc + y) * (Math.PI / n - foot));
  };
  const a: Port = { kind: 'star', points: 6, tipD: 120, valleyD: 60 }, b: Port = { kind: 'slots', slots: 9, coreD: 70, slotW: 10.5, slotD: 106 };
  const bbA = burnBack(solid(188, a)), bbB = burnBack(solid(193.3, b));
  close(bbA.web, 34, 1e-9);
  close(bbB.web, 96.65 - Math.hypot(53, 5.25), 1e-9);
  for (const k of [0, 0.3, 0.7]) close(frontAt(a, k * 34, 94).perimeter, star(6, 60, 30, k * 34), 1e-9);
  close(frontAt(a, 0.98 * 34, 94).perimeter, star(6, 60, 30, 0.98 * 34), 1e-9);
  close(frontAt(a, 34, 94).perimeter, 619, 1e-3); // a grid that takes a difference across the contact gave 553
  // the ridges between nine slots are gone long before the case: then only the flat and an arc up to the ridge are left
  for (const y of [0, 2, 4]) close(frontAt(b, y, 96.65).perimeter, slots(9, 35, 5.25, 53, y), 1e-9);
  const y = 0.98 * bbB.web, S = Math.PI / 9; // the arc about the corner (53, 5.25) ends where it meets the ridge line at the angle S
  close(frontAt(b, y, 96.65).perimeter, 18 * (5.25 + y * (S + Math.asin((53 * Math.sin(S) - 5.25 * Math.cos(S)) / y))), 1e-9);
  // the steps of the curve have a point at the contact itself, so the peak is there
  for (const bb of [bbA, bbB]) assert.ok(bb.steps.some((s) => s.y === bb.web));
  const peak = bbB.steps.reduce((p, q) => (q.burnArea > p.burnArea ? q : p));
  assert.equal(peak.y, bbB.web);
  close(peak.perimeter, 609, 1e-3);
});

test('any port: the front is the outline spread by y, for narrow gaps, overlapping slots and ridges that vanish', () => {
  const r = lcg(2026), R = 75;
  for (let i = 0; i < 24; i++) {
    const port = randomPort(r, R), pts = portOutline(port, 0.05), last = burnBack(solid(150, port), 20).burnout;
    for (const y of [0.02 + 0.03 * r(), r(), 0.98].map((k) => Math.max(1, k * last))) {
      const N = 180, S = Math.PI / (port.kind === 'star' ? port.points : port.kind === 'slots' ? port.slots : 1), ang = Array.from({ length: N }, (_, k) => (2 * S * (k + 0.5)) / N), got = frontRadii(port, y, ang);
      let area = 0;
      ang.forEach((a, k) => {
        const c = Math.cos(a), s = Math.sin(a);
        let far = 0;
        for (const [px, py] of pts) { const off = px * s - py * c; if (Math.abs(off) <= y) far = Math.max(far, px * c + py * s + Math.sqrt(y * y - off * off)); }
        assert.ok(Math.abs(far - got[k]) < 0.004, `${JSON.stringify(port)} at ${y}: ${got[k]} against ${far}`);
        area += (Math.min(R, far) ** 2 * Math.PI) / N;
      });
      close(frontAt(port, y, R).area, area, 0.002);
    }
  }
});

test('any port: the perimeter is the rate at which the port area grows, and the distance to the port agrees with the front', () => {
  const r = lcg(7), R = 75;
  for (let i = 0; i < 400; i++) {
    const port = randomPort(r, R), bb = burnBack(solid(150, port), 20), web = webTo(port), m = JSON.stringify(port);
    if (!(bb.burnout > 0)) continue; // slots so wide that no propellant is left
    const y = bb.burnout * (0.01 + 0.97 * r()), h = 1e-4, P = frontAt(port, y, R).perimeter;
    if (Math.abs(y - bb.web) > 0.02) assert.ok(Math.abs((frontAt(port, y + h, R).area - frontAt(port, y - h, R).area) / (2 * h) - P) < 0.1, `${m} at ${y}`);
    const q = R * Math.sqrt(r()), a = 7 * r() - 1, d = web(q * Math.cos(a), q * Math.sin(a));
    if (d > 0) close(frontRadii(port, d, [a])[0], q, 1e-6); else assert.ok(inPort(port, 0.999 * q * Math.cos(a), 0.999 * q * Math.sin(a)), m);
    close(frontAt(port, bb.burnout, R).area, Math.PI * R * R, 1e-9);
    assert.ok(frontAt(port, 0.999 * bb.burnout, R).perimeter > 0, m);
  }
});

test('the burning area swept over the web is the volume of the charge', () => {
  const r = lcg(31);
  for (let i = 0; i < 300; i++) {
    const od = 60 + 340 * r(), port = randomPort(r, od / 2), ends = Math.floor(3 * r()) as 0 | 1 | 2, bb = burnBack(solid(od, port, { length: od * (0.3 + 4 * r()), segments: 1 + Math.floor(4 * r()), burningEnds: ends }));
    if (bb.propVolume > 0) close(swept(bb), bb.propVolume, 0.003);
    for (const s of bb.steps) assert.ok(Number.isFinite(s.burnArea) && s.burnArea >= 0 && Number.isFinite(s.portArea), JSON.stringify(port));
  }
  for (const port of [{ kind: 'circular', d: 60 }, { kind: 'circular', d: 148 }] as Port[]) close(swept(burnBack(solid(150, port))), burnBack(solid(150, port)).propVolume, 1e-4);
});

test('the curve does not depend on the grid of the picture, and hardly on the number of steps', () => {
  const r = lcg(11);
  for (let i = 0; i < 40; i++) {
    const g = solid(150, randomPort(r, 75)), a = burnBack(g, 160, 240), b = burnBack(g, 160, 600), fine = burnBack(g, 1280);
    assert.deepEqual(a.steps, b.steps);
    if (!(a.propVolume > 0) || a.web === 0) continue;
    const [p, q] = [a, fine].map((bb) => performance(bb, prop, throatForPeak(bb, prop, 7), 1.5));
    close(p.throatD, q.throatD, 1e-3);
    close(p.mainBurnTime, q.mainBurnTime, 1e-3);
    close(p.burnTime, q.burnTime, 0.01);
    close(p.impulse, q.impulse, 0.003);
  }
});

test('after the first contact, the pressure of a slotted charge only falls', () => {
  const bb = burnBack(solid(193.3, { kind: 'slots', slots: 9, coreD: 70, slotW: 10.5, slotD: 106 })), tail = performance(bb, prop, 53, 1.5).trace.filter((s) => s.y >= bb.web);
  assert.ok(tail.length > 10);
  for (let i = 1; i < tail.length; i++) assert.ok(tail[i].p < tail[i - 1].p, `${tail[i].y}: ${tail[i].p} after ${tail[i - 1].p}`);
});

test('the picture of the burn: made on demand, with the true distance in each cell', () => {
  const port: Port = { kind: 'slots', slots: 5, coreD: 50, slotW: 12, slotD: 110 }, bb = burnBack(solid(150, port), 160, 60), m = bb.map!;
  assert.equal(m.n, 60);
  assert.equal(bb.map, m); // the second reading gives the same one
  assert.ok(!Object.keys({ ...bb }).includes('map')); // a copy does not make it
  assert.deepEqual(m, burnMap(150, port, 60));
  const pts = portOutline(port, 0.02);
  for (let j = 0; j < 60; j++) for (let i = 0; i < 60; i += 7) {
    const x = -75 + (i + 0.5) * 2.5, y = -75 + (j + 0.5) * 2.5, d = m.dist[j * 60 + i];
    if (Math.hypot(x, y) > 75) assert.ok(Number.isNaN(d));
    else if (inPort(port, x, y)) assert.equal(d, 0);
    else assert.ok(Math.abs(d - Math.min(...pts.map(([a, b]) => Math.hypot(a - x, b - y)))) < 0.01, `${x} ${y}`);
  }
});

test('odd ports stay finite: one slot, a slot corner past the case, a ridge that is no ridge, a port as wide as the grain', () => {
  const ports: Port[] = [
    { kind: 'slots', slots: 1, coreD: 40, slotW: 39, slotD: 60 }, { kind: 'slots', slots: 2, coreD: 20, slotW: 30, slotD: 100 },
    { kind: 'slots', slots: 6, coreD: 60, slotW: 40, slotD: 149 }, { kind: 'slots', slots: 16, coreD: 100, slotW: 99, slotD: 110 }, { kind: 'slots', slots: 9, coreD: 140, slotW: 120, slotD: 148 },
    { kind: 'star', points: 3, tipD: 100, valleyD: 99 }, { kind: 'star', points: 16, tipD: 149, valleyD: 5 }, { kind: 'star', points: 2, tipD: 100, valleyD: 30 },
    { kind: 'circular', d: 150 }, { kind: 'circular', d: 1 },
  ];
  for (const port of ports) for (const burningEnds of [0, 2] as const) {
    const bb = burnBack(solid(150, port, { burningEnds, length: 80 })), f = performance(bb, prop, 30, 1.5);
    assert.ok(bb.web >= 0 && bb.web <= bb.burnout && bb.sliverFraction >= 0 && bb.sliverFraction <= 1, JSON.stringify(port));
    for (const v of [f.burnTime, f.impulse, f.pMax, f.pAvg, f.fAvg]) assert.ok(Number.isFinite(v) && v >= 0, `${JSON.stringify(port)} ${v}`);
  }
  // corners past the case: the flame is at the case from the start, so there is no main burn, and its mean is the first value
  const cut = burnBack(solid(150, ports[2])), f = performance(cut, prop, 30, 1.5);
  assert.equal(cut.web, 0);
  assert.equal(f.pAvg, f.trace[0].p);
});
