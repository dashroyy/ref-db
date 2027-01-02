// The front end of a motor: flat and dished lids, the flat end in one piece, the bolts of a flange and the end ring (src/lib/closures.ts), against the samples of their sources, against the finite elements
// of the game, and against the numbers that /motor/closures/ quotes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DISH_RIM, FLANGE_PRY_NARROW, RING_RUNOUT, TAIL_PRY, closurePlate, dishFactor, dishedLid, dishedThickness, endLoad, endRing, flangeBolts, flangeRoom, flangeRow, flatEnd, flatEndThickness, lidDrawsIn, lockRing, margins, plateThickness, radialPins, ringHeight, ringTipCheck, ringTips, runOutStress, threadedClosure, type Check, type EndRing, type RingSide } from '../src/lib/closures.ts';
import { FRONTS, LOW_RING, SAMPLE, SIZES, frontMass, frontOf, frontSpan, tipping } from '../src/lib/fronts.ts';
import { OPENING, tidy } from '../src/lib/game/contract.ts';
import { frontOf as gameFront, frontOpens } from '../src/lib/game/front.ts';
import { BOLT_AREA, ELASTIC } from '../src/lib/game/stock.ts';
import { femOf, isotropic, mesher, press } from '../src/lib/game/fem.ts';

const near = (a: number, b: number, by: number, what = '') => assert.ok(Math.abs(a - b) <= by * Math.abs(b), `${what} ${a}, not ${b}`);
const AL = { uts: 570, yield: 500 }, STEEL = { uts: 1520, yield: 1310 };

test('a plate and a dish of the thickness that is asked for are at their stress', () => {
  for (const edge of ['ss', 'fixed'] as const) near(closurePlate(196.7, plateThickness(20, 196.7, 570, 0.33, edge), 0.33, edge, AL).s * 20, 570, 1e-12, edge);
  for (const k of [0.3, 0.5, 0.8, 1]) near(dishedLid(196.7, dishedThickness(20, 196.7, 570, k), AL, k).s * 20, 570, 1e-12, `dish ${k}`);
  assert.equal(dishFactor(0.5), 1); assert.equal(dishFactor(1), 0.5); near(dishFactor(0.4), 2.125, 1e-12, 'a flat dish is pressed together at its rim');
});

test('the flat end in one piece: the sample of KAPL-M-LD-5, a rigid plate, and its thickness', () => {
  // the sample of the report: a mean radius of 31.5, a wall of 3 and a plate of 7.5 inches; the plate reaches 0.92·p(a/tp)² at its centre and 0.32 at its edge
  const q = flatEnd({ ds: 60, tc: 3, tp: 7.5, mat: STEEL }), by = (k: string) => q.checks.find((c) => c.key === k)!.s, unit = (31.5 / 7.5) ** 2; near(q.a, 31.5, 1e-12); near(by('centre') / unit, 0.92, 0.005, 'centre'); near(by('edge') / unit, 0.32, 0.01, 'edge');
  // a plate that does not give bends the case to 1.54 times its hoop stress, and the pull along it is half of that stress more
  const stiff = flatEnd({ ds: 200, tc: 2, tp: 200, mat: STEEL }).checks[0].s; near(stiff, (1.54 + 0.5) * (101 / 2), 0.01, 'rigid');
  for (const D of [50, 200, 500]) { const t = flatEndThickness(20, D, 1520); near(Math.max(...flatEnd({ ds: D, tc: t, tp: t, mat: STEEL }).checks.map((c) => c.s)) * 20, 1520, 1e-9); near(t / D, flatEndThickness(20, 200, 1520) / 200, 1e-9, 'scales'); }
});

test('the bolts of a flange carry more than their share', () => near(flangeBolts({ ds: 196.7, n: 32, area: 36.6, boltMat: AL }).s, (1.6 * endLoad(1, 196.7)) / (32 * 36.6), 1e-12));

/** The same ring with finite elements: the run-out as a smooth ramp, the lid pulling on the bore just behind the seal. */
function solved(q: EndRing, hold: number) {
  const { R, t, p } = q, i = q.side === 'outside' ? 0 : q.side === 'inside' ? 1 : 0.5, far = 8 * Math.sqrt(R * t), x0 = -q.runout, { mesh, block } = mesher(), ramp = (x: number) => { const u = Math.min(1, Math.max(0, (x - x0) / q.runout)); return u * u * (3 - 2 * u); }, xs: number[] = [], h = Math.min(0.25 * Math.sqrt(R * t), 2) / 1.5;
  for (let j = 0, m = Math.ceil(far / h); j < m; j++) xs.push(x0 - far + (far * j) / m); for (let j = 0, m = Math.ceil((2 * q.runout) / h); j < m; j++) xs.push(x0 + (q.runout * j) / m);
  const stops = [0, q.seal, hold, q.L]; for (let s = 0; s < 3; s++) for (let j = 0, m = Math.max(2, Math.ceil((stops[s + 1] - stops[s]) / h)); j < m; j++) xs.push(stops[s] + ((stops[s + 1] - stops[s]) * j) / m); xs.push(q.L);
  const a = xs[0], len = q.L - a, nv = 6, s = block(0, xs.map((x) => (x - a) / len), nv, (u, v) => { const x = a + u * len, f = ramp(x), lo = R - i * q.rise * f; return [x, lo + v * (R + t + (1 - i) * q.rise * f - lo)]; }, () => [0, 0]), bore = Array.from({ length: 2 * s.nu + 1 }, (_, j) => s.id(j, 0));
  const f = femOf(mesh, [isotropic(q.E, q.nu)], Array.from({ length: 2 * nv + 1 }, (_, j) => ({ a: s.id(0, j), b: -1, dir: 0 as const, k: 1e9 }))), load = new Float64Array(2 * f.n); press(load, mesh, bore, p, (x) => x < q.seal);
  const at = bore.filter((v) => Math.abs(mesh.x[v] - hold) < 1.2); for (const v of at) load[2 * v] += (p * (R - i * q.rise) ** 2) / 2 / at.length; const U = f.solve(load), S = f.stress(U);
  let along = 0; for (let e = 0; e < 8 * mesh.mat.length; e++) { const x = mesh.x[mesh.el[e]]; if (x > a + 2 * Math.sqrt(R * t) && x <= 0) along = Math.max(along, S[8 * f.point[e]]); }
  return { along: along / ((p * R) / t), seal: U[2 * bore.reduce((b, v) => (Math.abs(mesh.x[v] - q.seal) < Math.abs(mesh.x[b] - q.seal) ? v : b)) + 1] };
}
const ringOn = (D: number, t: number, p: number, side: RingSide, times = RING_RUNOUT[side]): [EndRing, number] => { const rise = 0.015 * D, land = Math.max(6, 0.06 * D); return [{ R: D / 2 - t, t, side, rise, L: land + 0.055 * D, runout: times * rise, seal: 0.55 * land, E: 205000, nu: 0.29, p }, land + 0.01 * D]; };

test('the end ring: a stiff ring holds the wall as a clamp does, and the hand values lie on the safe side of finite elements', () => {
  const r = endRing({ R: 100, t: 1, side: 'outside', rise: 30, L: 60, runout: 0, seal: 1e-6, E: 205000, nu: 0.3, p: 10 }); near(r.free, (10 * 100 * 100.5 * 0.85) / 205000, 1e-12); assert.ok(r.bend / r.hoop > 1.2 && r.bend / r.hoop < 1.7, `${r.bend / r.hoop}`);
  for (const [D, t, p] of [[200, 0.8, 7], [200, 1.65, 15], [500, 4.1, 15]]) for (const side of ['outside', 'inside', 'both'] as const) {
    const [q, hold] = ringOn(D, t, p, side), h = endRing(q), f = solved(q, hold), at = `${D} mm, ${p} MPa, ${side}`; assert.ok(h.along / h.hoop > f.along, `${at}: ${h.along / h.hoop} by hand, ${f.along} solved`); assert.ok(h.seal > f.seal && h.seal < 2.2 * f.seal, `${at}: seal ${h.seal} by hand, ${f.seal} solved`);
    assert.ok(f.along < 1, `${at}: with the run-out of RING_RUNOUT the stress along the wall stays below its hoop stress: ${f.along}`); assert.ok(f.seal < 0.25 * h.free, `${at}: the ring holds the seal`);
  }
  const [short, hold] = ringOn(200, 1.65, 15, 'inside', 3); assert.ok(solved(short, hold).along > 1, 'an inside ring with a short run-out does not');
});

test('the flat end of the picture, with its run-out, by finite elements: nowhere more stress than the hoop stress of the tube, and the hand values are higher', () => {
  const t = SIZES.flat, p = SAMPLE.p, W = 100, R = W - SAMPLE.wall, c = 8, end = 42, far = 130, out = R + t, inner: number[][] = [], outer: number[][] = []; // across the plate, round the corner, and along the tube
  for (let i = 0; i <= 60; i++) { const r = 0.01 + ((R - c - 0.01) * i) / 60; inner.push([0, r]); outer.push([-t, r]); }
  for (let i = 1; i <= 16; i++) { const q = (i * Math.PI) / 32, s = i / 16; inner.push([c - c * Math.cos(q), R - c + c * Math.sin(q)]); outer.push(s <= 0.5 ? [-t, R - c + (c + t) * 2 * s] : [-t + (t + c) * (2 * s - 1), out]); }
  for (let i = 1; i <= 150; i++) { const x = c + (far - c) * (i / 150) ** 1.3, u = Math.min(1, (x - c) / (end - c)); inner.push([x, R]); outer.push([x, out + (W - out) * u * u * (3 - 2 * u)]); }
  const n = inner.length - 1, { mesh, block } = mesher(), on = (L: number[][], u: number) => { const k = Math.min(n - 1, Math.floor(u * n + 1e-9)), f = u * n - k; return [0, 1].map((j) => L[k][j] + f * (L[k + 1][j] - L[k][j])); };
  const s = block(0, inner.map((_, i) => i / n), 6, (u, v) => { const a = on(inner, u), b = on(outer, u); return [a[0] + v * (b[0] - a[0]), a[1] + v * (b[1] - a[1])]; }, () => [0, 0]), bore = Array.from({ length: 2 * s.nu + 1 }, (_, j) => s.id(j, 0));
  const f = femOf(mesh, [isotropic(205000, 0.29)], Array.from({ length: 13 }, (_, j) => ({ a: s.id(2 * s.nu, j), b: -1, dir: 0 as const, k: 1e9 }))), load = new Float64Array(2 * f.n); press(load, mesh, bore, p, () => true); const T = f.stress(f.solve(load)); let most = 0;
  for (let e = 0; e < 8 * mesh.mat.length; e++) { if (mesh.x[mesh.el[e]] > far - 20) continue; const k = 8 * f.point[e], [a, b, h, q] = [T[k], T[k + 1], T[k + 2], T[k + 3]]; most = Math.max(most, Math.sqrt(0.5 * ((a - b) ** 2 + (b - h) ** 2 + (h - a) ** 2) + 3 * q * q)); }
  assert.ok(most < (p * R) / SAMPLE.wall && most < SAMPLE.steel && most > 0.75 * SAMPLE.steel, `${most} MPa`);
});

test('the fronts of the picture hold their load, and each is what its words say', () => {
  const { D, wall, p, steel, al, pin } = SAMPLE, ds = D - 2 * wall, base = { ds, D: ds, caseMat: { uts: steel, yield: 1310 }, closureMat: AL }, ok = (list: Check[]) => { for (const c of list) assert.ok(c.s * p <= c.allow.u * 1.005, `${c.label}: ${c.s * p} of ${c.allow.u}`); return list.reduce((a, b) => (b.s / b.allow.u > a.s / a.allow.u ? b : a)).key; }, { ring, thread, pins, bolts } = SIZES;
  assert.equal(al, AL.uts); assert.equal(ok(lockRing({ ...base, t: wall + ring.rise, h: ring.h, g1: ring.g, g2: ring.g, L: ring.h, L2: 14, ringMat: { uts: 1070, yield: 1000 } }).checks), 'bk'); ok(threadedClosure({ ...base, t: wall + thread.rise, dT: ds + 1, pitch: thread.pitch, Le: thread.Le / 2 }).checks.filter((c) => c.key !== 'net'));
  ok(threadedClosure({ ...base, t: wall + thread.rise, dT: ds, pitch: thread.pitch, Le: thread.Le }).checks); assert.equal(ok(radialPins({ ...base, t: wall + pins.rise, n: pins.n, d: pins.d, e: 2 * pins.d, t2: pins.skirt, e2: 2 * pins.d, pinMat: { uts: pin, yield: 1098 } }).checks), 'pin');
  const b = (n: number) => flangeBolts({ ds, n, area: bolts.area, boltMat: { uts: SAMPLE.bolt, yield: 940 }, pry: FLANGE_PRY_NARROW }); ok([b(bolts.n)]); assert.ok(b(bolts.n - 2).s * p > SAMPLE.bolt, 'two bolts fewer do not hold'); const m10 = flangeRoom(D, 10); assert.equal(m10, 26); /* π·224 ÷ 26 = 27.1 */ assert.ok(m10 * 58 < b(1).s * p * bolts.area / SAMPLE.bolt, 'the bolts of M10 do not fit round the flange');
  const h = ringHeight(p, tipping(ring.h)); assert.ok(h <= ring.h && h > ring.h - 0.2, `the ring is as high as it must be: ${h}`); assert.ok(ringTips(tipping(LOW_RING)).p < 0.75 * p, 'the ring for shear and bearing alone tips');
  const m = Object.fromEntries(FRONTS.map((f) => [f.key, frontMass(f)])); for (const k of ['ring', 'thread', 'pins', 'bolts', 'flat']) assert.ok(m[k] / m.dome > 3.7 && m[k] / m.dome < 8.4, `${k} ${m[k]}`); assert.ok(m.bolts > m.flat, 'the bolted flange is the heaviest'); near(m.flat / m.dome, 6, 0.05, 'the flat end');
  assert.ok(FRONTS.every((f) => f.key === 'flat' || frontSpan(f).length > frontSpan(frontOf('flat')).length), 'the flat end is the shortest');
});

test('the page quotes these numbers', () => {
  const page = readFileSync(new URL('../src/content/docs/motor/closures.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' ').replaceAll('**', ''), says = (...t: string[]) => { for (const q of t) assert.ok(page.includes(q), `the page says ${q}`); }, { ring, pins, bolts } = SIZES;
  says(`${SAMPLE.p.toFixed(1)} MPa. These`, `The end load is ${SIZES.load.toFixed(0)} kN.`, `| Flat closure, 7075-T6 | ${SIZES.lid.toFixed(1)} mm |`, `| Dished closure, 7075-T6 | ${SIZES.dish.toFixed(1)} mm |`, `| ${SIZES.flat.toFixed(1)} mm, in the plate and at the corner |`, `| ${ring.h} mm high, ${ring.g} mm deep in each part |`, `here ${ring.h} mm, not the ${LOW_RING} mm that`, `| ${pins.n} of ⌀${pins.d} mm |`, `| ${bolts.n} of M${bolts.d}, class 10.9 |`, `$k$ = ${DISH_RIM}`, `| Front end | ${FLANGE_PRY_NARROW} |`);
  const pull = (1144 * 6894.757e-6 * Math.PI * (54.32 * 25.4) ** 2) / 4000 / 124; says(`${pull.toFixed(0)} kN for each of its 124 bolts`, `needed ${(57.6 * 4.44822).toFixed(0)} kN, ${((57.6 * 4.44822) / pull).toFixed(1)} times`);
  // the table of the rings, solved again
  const row = (name: string, side: RingSide, times: number) => { const [lo, hi] = [[0.8, 7], [1.65, 15]].map(([t, p]) => { const [q, hold] = ringOn(200, t, p, side, times); return { f: solved(q, hold), h: endRing(q) }; }), b = (v: number) => v.toFixed(2); assert.equal(b(Math.max(lo.f.along, hi.f.along)), b(runOutStress(side, times)), `${name}: the table that the game reads`); says(`| ${name} | ${times * 3} mm | ${b(lo.f.along)} | ${b(hi.f.along)} | ${hi.f.seal.toFixed(2)} mm |`); return [lo, hi]; };
  const out = row('Outside', 'outside', 3); row('Inside, short run-out', 'inside', 3); const all = [...out, ...row('Inside', 'inside', 5), ...row('On both sides', 'both', 5)]; says(`the bore grows ${out[1].h.free.toFixed(2)} mm at 15 MPa`);
  const q1 = all.map((a) => a.h.along / a.h.hoop / a.f.along), q2 = all.map((a) => a.h.seal / a.f.seal); says(`${Math.min(...q1).toFixed(1)} to ${Math.max(...q1).toFixed(1)} times the stress`, `${Math.min(...q2).toFixed(1)} to ${Math.max(...q2).toFixed(1)} times the growth`);
  // the gaps that were solved: tests/front-strength.test.ts holds them
  const solvedGaps = readFileSync(new URL('./front-strength.test.ts', import.meta.url), 'utf8'), bore = [...solvedGaps.matchAll(/\[1\.65, 15, '\w+', '\w+', (\d+)\]/g)].map((m) => +m[1] / 1000), face = [...solvedGaps.matchAll(/\[200, 1\.618, 15, '\w+', (\d+)\]/g)].map((m) => +m[1] / 1000); assert.deepEqual([bore.length, face.length], [6, 2]);
  says(`the gap opens ${Math.min(...bore).toFixed(2)} to ${Math.max(...bore).toFixed(2)} mm with a ring`, `flat faces opens ${Math.min(...face).toFixed(2)} to ${Math.max(...face).toFixed(2)} mm`); const z = SIZES.lid / 2 - 6.4; says(`next to the pressure ${z.toFixed(1)} mm from the middle plane, this is ${lidDrawsIn({ p: 15, ds: 196.7, t: SIZES.lid, ...ELASTIC.al, z }).toFixed(2)} mm`);
  // the ring of the 300 mm example
  const D6AC = { uts: 1520, yield: 1450 }, K = { uts: 505, yield: 435 }, PH = { uts: 1070, yield: 1000 }, f = { proof: 1.1, burst: 1.25, fitting: 1.15 }, tip = (h: number, closureMat: typeof K) => margins([ringTipCheck({ a: 150, T: 16.5, g: 2.5, h, L: 12, caseMat: D6AC, closureMat, ringMat: PH })], 10, f).ms!.toFixed(2);
  says(`tips in its groove at ${ringTipCheck({ a: 150, T: 16.5, g: 2.5, h: 5, L: 12, caseMat: D6AC, closureMat: K, ringMat: PH }).allow.u.toFixed(1)} MPa`, `fitting factor is ${(10 * 1.25 * 1.15).toFixed(1)} MPa: MS = +${tip(5, K)}. This check governs.`, `7 mm high has MS = +${tip(7, K)}`, `but only +${tip(5, K)} before it tips`, `still tips first, at MS = +${tip(5, PH)}`);
  const all300 = lockRing({ ds: 300, D: 300, t: 16.5, caseMat: D6AC, closureMat: K, h: 5, g1: 2.5, g2: 2.5, L: 12, L2: 20, ringMat: PH }).checks; assert.ok(+tip(5, K) < margins(all300, 10, f).ms!, 'the tipping governs');
  // the plate on pins, and the two new tabs of the calculator for the 300 mm case
  const ss = plateThickness(16.5, 197.6, 570, 0.33), fixed = plateThickness(16.5, 197.6, 570, 0.33, 'fixed'); says(`must be ${ss.toFixed(1)} mm thick without the holes, ${(100 * (ss / fixed - 1)).toFixed(0)}% more`);
  const e = margins(flatEnd({ ds: 300, tc: 12.5, tp: 12.5, mat: { uts: 1520, yield: 1450 } }).checks, 10, { proof: 1.1, burst: 1.25, fitting: 1 }), at = (k: string) => e.rows.find((c) => c.key === k)!.atMeop; assert.equal(e.governing!.key, 'corner'); says(`corner has ${(10 * Math.round(at('corner') / 10)).toFixed(0)} MPa, and the centre of the plate ${(10 * Math.round(at('centre') / 10)).toFixed(0)} MPa`, `MS = +${e.ms!.toFixed(2)}, at the corner`, `thickness of ${flatEndThickness(12.5, 300, 1520).toFixed(1)} mm is just`);
  const r = endRing({ R: 150, t: 1.4, side: 'outside', rise: 4.5, L: 35, runout: 14, seal: 10, E: 205000, nu: 0.29, p: 10 }); says(`grows ${r.seal.toFixed(2)} mm at the seal`, `alone grows ${r.free.toFixed(2)} mm`);
});

test('the page and the game draw a flat lid in by the same rule', () => {
  const d = tidy({ ...OPENING, caseOd: 200, wall: 1.65, front: { kind: 'ring', lid: 'flat' } }), s = gameFront(d)!, E = ELASTIC.d6ac, grows = endRing({ R: 98.35, t: 1.65, side: 'outside', rise: s.rise, L: s.seal + s.joint, runout: s.run, seal: 0.55 * s.seal, E: E.E, nu: E.nu, p: 15 }).seal;
  near(frontOpens(d, 15)!.mm - grows, lidDrawsIn({ p: 15, ds: 196.7, t: s.t, ...ELASTIC.al, z: s.t / 2 - 0.45 * s.seal }), 1e-9);
});

test('the page and the game take the same bolts for the same flange: a little more pressure changes the size', () => {
  const at = (wall: number) => gameFront({ ...OPENING, wall, jointEff: 0.9, front: { kind: 'bolts', lid: 'dished' } })!, row = (p: number, wall: number) => flangeRow({ D: 200, ds: 200 - 2 * wall, p, bolts: Object.keys(BOLT_AREA).map(Number).filter((z) => z <= 19).map((size) => ({ size, area: BOLT_AREA[size], uts: 1040 })), least: 6.5 });
  // by hand: 2.2 × p·π·ds²/4 ÷ (1040 × 58). At 23.43 MPa (1.618 mm) 25.98, so 26 of M10, which is all that have room. At 23.63 MPa (the sample of the page, 1.65 mm) 26.2, and 28 do not fit: 2.2 × 718 kN ÷ (1040 × 84.3) = 18.0, so 20 of M12
  assert.deepEqual([at(1.618).n, at(1.618).size, at(1.618).w], [26, 10, 22.5]); assert.deepEqual([at(SAMPLE.wall).n, at(SAMPLE.wall).size, at(SAMPLE.wall).w], [SIZES.bolts.n, SIZES.bolts.d, SIZES.bolts.flange]); assert.deepEqual([SIZES.bolts.n, SIZES.bolts.d, SIZES.bolts.flange], [20, 12, 27]);
  for (const wall of [0.8, 1.2, 1.618, 1.65, 2.2]) { const s = at(wall), q = row(s.want, wall); assert.deepEqual([s.n, s.size, s.w], [q.n, q.size, q.wide], `${wall} mm`); assert.ok(s.fits && q.p >= s.want); }
});

test('the two pages that give the factors on the bolts of a flange agree', () => {
  const [a, b] = ['motor/closures', 'joints/bolted-joints'].map((f) => readFileSync(new URL(`../src/content/docs/${f}.mdx`, import.meta.url), 'utf8').replace(/\s+/g, ' ')), of = (k: string) => new RegExp(`\\| ${k} \\| ([\\d.]+) \\|`).exec(a)?.[1];
  const [front, tail, plate] = [of('Front end'), of('Nozzle end, usual closure'), of('Nozzle end, flat plate')]; assert.deepEqual([front, tail, plate], [FLANGE_PRY_NARROW, TAIL_PRY.usual, TAIL_PRY.plate].map(String));
  assert.ok(b.includes(`by ${tail} at the nozzle end, by ${plate} if the closure there is a flat plate`) && b.includes(`by ${front} at the front end`)); for (const t of [a, b]) assert.ok(t.includes('the bolts stretch less than 1% at the design burst pressure'));
});
