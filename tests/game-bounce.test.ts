// Bounced light (src/lib/game/bounce.ts): the patches, the light on them, what the probes gather and how a face reads it, and which quality has which of the new effects.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { APRON, CONCRETE, EACH, EFFECTS, GRASS, SIDES, blocked, gather, gridOver, hallBodies, kept, layout, lightOn, mend, patchesOf, probeAt, probes, rangeGround, readAt, wetter, type Body, type Floor, type V3 } from '../src/lib/game/bounce.ts';
import { solidsOf } from '../src/lib/game/around.ts';
import { siteFor } from '../src/lib/game/site.ts';
import { HOUSES } from '../src/lib/game/crew.ts';

const grey: V3 = [0.3, 0.3, 0.3], floorOf = (rho: V3, half = 30, cell = 2): Floor => ({ x0: -half, x1: half, z0: -half, z1: half, cell, rho: () => rho });
const all = (G: ReturnType<typeof gridOver>, floor: Floor | null, bodies: Body[], lights: Parameters<typeof lightOn>[1]) => { const P = patchesOf(floor, bodies, 2), E = lightOn(P, lights, bodies), out = new Float32Array(EACH * probes(G)); gather(G, P, E, bodies, out); return { P, E, out: mend(G, out) }; };
const near = (a: number, b: number, share: number, what: string) => assert.ok(Math.abs(a - b) <= share * Math.abs(b), `${what}: ${a.toFixed(4)} against ${b.toFixed(4)}`);

test('an open, evenly lit floor sends back its colour times the light on it: all of it to a face that looks down, half to a wall, nothing to a face that looks up', () => {
  const G = gridOver(-2, 2, 0.4, 4, -2, 2, 2, 1.2), { out } = all(G, floorOf(grey), [], [{ sky: [2, 2, 2] }]);
  for (const y of [0.4, 1, 1.6, 2.8, 4]) { const down = readAt(G, out, [0, y, 0], [0, -1, 0]), side = readAt(G, out, [0, y, 0], [1, 0, 0]), up = readAt(G, out, [0, y, 0], [0, 1, 0]);
    near(down[0], 0.6, 0.15, `down at ${y} m`); near(side[0], 0.3, 0.2, `to the side at ${y} m`); assert.ok(up[0] < 1e-6); assert.ok(down[0] <= 0.6 + 1e-6, 'never more than the floor holds'); assert.equal(up[3], 1); }
});

test('a patch gets the sun by its slope, the sky by what it sees of it, a lamp by its cone and the square of the distance, and a flame as a line', () => {
  const P = patchesOf(floorOf(grey, 4, 2), [], 2), s = Math.SQRT1_2, E = lightOn(P, [{ sun: [s, s, 0], E: [4, 2, 1] }], []); for (let i = 0; i < P.n; i++) { near(E[3 * i], 4 * s, 1e-6, 'sun, red'); near(E[3 * i + 2], s, 1e-6, 'sun, blue'); }
  const sky = lightOn(P, [{ sky: [1, 1, 1] }], []); for (let i = 0; i < P.n; i++) near(sky[3 * i], 1, 1e-6, 'open sky');
  const one = patchesOf({ x0: -0.05, x1: 0.05, z0: -0.05, z1: 0.05, cell: 0.1, rho: () => grey }, [], 2), lamp = (y: number, x = 0) => lightOn(one, [{ at: [x, y, 0], to: [x, 0, 0], I: [100, 100, 100], cone: 0.4, soft: 0.5 }], [])[0];
  near(lamp(5), 4, 0.01, 'lamp at 5 m'); near(lamp(10), 1, 0.01, 'lamp at 10 m'); near(lamp(5) / lamp(10), 4, 0.01, 'the square of the distance'); assert.equal(lamp(5, 5), 0, 'outside the cone');
  const line = (I: number, y: number) => lightOn(one, [{ line: [[-1, y, 0], [1, y, 0]], I: [I, I, I] }], [])[0]; near(line(2, 1.25), 2 * line(1, 1.25), 1e-6, 'twice the flame, twice the light'); assert.ok(line(1, 1.25) > 3 * line(1, 3)); assert.ok(line(1, 1.25) < 1 / 1.25 ** 2, 'a line gives less than a point of the same strength at its nearest place');
});

test('what stands in the way: a roof keeps the sun and most of the sky from the floor under it, and a probe under it gets less from below and sees less sky', () => {
  const roof: Body = { b: [-4, 4, 3, 3.2, -4, 4], rho: grey }, G = gridOver(-12, 12, 0.4, 2.8, -2, 2, 2, 1.2), sun: V3 = [0, 1, 0], { P, E, out } = all(G, floorOf(grey), [roof], [{ sun, E: [3, 3, 3] }, { sky: [1, 1, 1] }]);
  assert.ok(blocked([roof], 0, 0.1, 0, 0, 10, 0)); assert.ok(!blocked([roof], 6, 0.1, 0, 6, 10, 0)); assert.ok(!blocked([roof], 0, 0.1, 0, 0, 10, 0, 0), 'a body is not in its own way');
  for (let i = 0; i < P.n; i++) if (P.of[i] < 0) { const x = P.p[3 * i], z = P.p[3 * i + 2]; if (Math.abs(x) < 2.9 && Math.abs(z) < 2.9) assert.ok(E[3 * i] < 0.8, `in the shade at ${x}, ${z}: ${E[3 * i]}`); if (Math.abs(x) > 9) assert.ok(E[3 * i] > 3.5); }
  const under = readAt(G, out, [0, 1, 0], [0, -1, 0]), open = readAt(G, out, [11, 1, 0], [0, -1, 0]); assert.ok(under[0] < 0.4 * open[0], `${under[0]} under, ${open[0]} in the open`);
  assert.ok(readAt(G, out, [0, 1, 0], [0, 1, 0])[3] < 0.35, 'little sky under the roof'); assert.ok(readAt(G, out, [11, 1, 0], [0, 1, 0])[3] > 0.95, 'all of it in the open');
  const lit = readAt(G, out, [0, 2.4, 0], [1, 0, 0]); assert.ok(lit[0] > 0.02, 'light from the sunlit ground outside comes in under the roof from the side');
});

test('a bounce takes the colour of what it falls on, and never returns more than the brightest surface holds', () => {
  const wall: Body = { b: [3, 3.4, 0, 3, -6, 6], rho: [0.7, 0.1, 0.1] }, G = gridOver(-6, 2, 0.4, 2.8, -2, 2, 2, 1.2), { out } = all(G, floorOf([0.05, 0.05, 0.05]), [wall], [{ sun: [-Math.SQRT1_2, Math.SQRT1_2, 0], E: [3, 3, 3] }]);
  const by = readAt(G, out, [2, 1.6, 0], [1, 0, 0]), away = readAt(G, out, [-6, 1.6, 0], [1, 0, 0]); assert.ok(by[0] > 5 * by[1], 'red from the red wall'); assert.ok(by[0] > 3 * away[0], 'more beside the wall than far from it');
  const site = siteFor(200, 1.3), bodies: Body[] = solidsOf(site, 1.3, HOUSES).map(({ b }) => ({ b, rho: [0.5, 0.5, 0.5] })), R = gridOver(-12, 26, 0.4, 5.2, -11, 13, 4, 2.4), l = Math.hypot(13.5, 20, 15.5);
  const P = patchesOf({ x0: -14, x1: 28, z0: -13, z1: 15, cell: 2, rho: (x, z) => rangeGround(x, z) }, bodies, 2), E = lightOn(P, [{ sun: [13.5 / l, 20 / l, 15.5 / l], E: [3.5, 3.3, 3] }, { sky: [1.2, 1.3, 0.9] }, { at: [14.5, 7.2, -12.6], to: [0.3, 0.7, 0], I: [1500, 1700, 1900], cone: 0.36, soft: 0.75 }], bodies), raw = new Float32Array(EACH * probes(R)); gather(R, P, E, bodies, raw);
  const most = [0, 1, 2].map((c) => { let m = 0; for (let i = 0; i < P.n; i++) m = Math.max(m, P.rho[3 * i + c] * E[3 * i + c]); return m; }); let top = 0;
  for (let i = 0; i < probes(R); i++) for (let f = 0; f < 6; f++) for (let c = 0; c < 3; c++) { const v = raw[EACH * i + 4 * f + c]; if (Number.isNaN(v)) continue; assert.ok(v >= 0 && v <= most[c] * (1 + 1e-6), `probe ${i}, side ${f}: ${v} of at most ${most[c]}`); top = Math.max(top, v); }
  assert.ok(top > 0.2 * most[0], 'and there is some of it');
});

test('the ground of the range: concrete on the apron, grass in the strips, asphalt round it, all darker when wet', () => {
  assert.deepEqual(rangeGround(5, 2), CONCRETE); assert.deepEqual(rangeGround(16.5, -12.4), GRASS); assert.ok(rangeGround(5, -8)[0] < 0.5 * CONCRETE[0]); assert.ok(rangeGround(APRON.x1 + 1, 0)[0] < 0.5 * CONCRETE[0]);
  for (const [x, z] of [[5, 2], [16.5, -12.4], [5, -8]]) { const dry = rangeGround(x, z, 0), wet = rangeGround(x, z, 1); for (let c = 0; c < 3; c++) assert.ok(wet[c] < 0.7 * dry[c] && wet[c] > 0.3 * dry[c]); }
});

test('the probes: where they stand, how a face reads between them, and a probe inside a body takes what its neighbours in the open hold', () => {
  const G = gridOver(0, 4, 0, 2, 0, 6, 2, 1); assert.deepEqual([G.nx, G.ny, G.nz], [3, 3, 4]); assert.deepEqual(probeAt(G, 0), [0, 0, 0]); assert.deepEqual(probeAt(G, probes(G) - 1), [4, 2, 6]); assert.deepEqual(probeAt(G, 1 + 3 * (2 + 3 * 1)), [2, 2, 2]);
  const data = new Float32Array(EACH * probes(G)); for (let i = 0; i < probes(G); i++) { const [x, y, z] = probeAt(G, i); for (let f = 0; f < 6; f++) { data.set([x + 10 * f, y, z, 1], EACH * i + 4 * f); } }
  assert.deepEqual(readAt(G, data, [2, 1, 2], [1, 0, 0]), [12, 1, 2, 1]); assert.deepEqual(readAt(G, data, [2, 1, 2], [0, -1, 0]), [22, 1, 2, 1]); near(readAt(G, data, [1, 0.5, 3], [0, 0, 1])[0], 51, 1e-6, 'half way between two probes'); near(readAt(G, data, [1, 0.5, 3], [0, 0, 1])[2], 3, 1e-6, 'half way');
  const s = Math.SQRT1_2, mixed = readAt(G, data, [2, 1, 2], [s, -s, 0]); near(mixed[0], 0.5 * 12 + 0.5 * 22, 1e-6, 'two sides, by the squares of the slopes'); assert.deepEqual(readAt(G, data, [-5, 1, 2], [1, 0, 0]), readAt(G, data, [0, 1, 2], [1, 0, 0]), 'outside, the nearest probes');
  const t = layout(G, data), w = 6 * G.nx; assert.equal(t.length, 4 * w * G.ny * G.nz); const i = 1 + 3 * (2 + 3 * 1), o = 4 * (4 * G.nx + 1 + w * (2 + 3 * 1)); assert.deepEqual([...t.slice(o, o + 4)], [...data.slice(EACH * i + 16, EACH * i + 20)], 'side 4 of that probe lies in the fifth block');
  const H = gridOver(0, 4, 0.5, 2.5, 0, 6, 2, 1), box: Body = { b: [1.5, 2.5, 0, 0.9, 1.5, 2.5], rho: grey }, P = patchesOf(floorOf(grey, 8), [box], 2), out = new Float32Array(EACH * probes(H)); gather(H, P, lightOn(P, [{ sky: [1, 1, 1] }], [box]), [box], out); const inside = 1 + 3 * (0 + 3 * 1); assert.deepEqual(probeAt(H, inside), [2, 0.5, 2]); assert.ok(Number.isNaN(out[EACH * inside]), 'a probe inside a body holds nothing');
  mend(H, out); assert.ok(out.every((v) => Number.isFinite(v))); assert.ok(out[EACH * inside + 4 * 2] > 0.05, 'filled from its neighbours');
  assert.equal(SIDES.length, 6);
});

test('the hall: the sun reaches the floor only through the glass in the roof, and what stands beside such a patch gets its light', () => {
  const plan = { x0: -24, x1: 24, z0: -8.8, z1: 10.8 }, roof = { eaves: 7.6, glass: 9.1, bay: 6, wide: 2, long: 3.4, rows: [-4.4, 6.4] }, bodies = hallBodies(plan, roof, [0.5, 0.5, 0.5]), up: V3 = [0, 1, 0];
  const lit = (x: number, z: number) => !blocked(bodies, x, 0.1, z, x, 30, z); assert.ok(lit(3, 6.4), 'under the middle of a strip'); assert.ok(lit(-3, -4.4)); assert.ok(lit(4.6, 6.4) && !lit(4.8, 6.4), 'a strip is 3.4 m long'); assert.ok(lit(3, 7.3) && !lit(3, 7.5), 'and 2 m wide'); assert.ok(!lit(0, 6.4), 'between two strips'); assert.ok(!lit(3, 1), 'between the rows');
  const P = patchesOf({ ...plan, cell: 1.5, rho: () => [0.23, 0.23, 0.21] }, bodies, 3), E = lightOn(P, [{ sun: up, E: [3, 3, 3] }], bodies, 4); let sunny = 0, floor = 0; for (let i = 0; i < P.n; i++) if (P.of[i] < 0) { floor += P.a[i]; sunny += (P.a[i] * E[3 * i]) / 3; }
  near(sunny, 2 * 8 * 3.4 * 2, 0.12, 'as much lit floor as there is glass over it: 2 rows of 8 strips'); assert.ok(sunny < 0.15 * floor); for (let i = 0; i < P.n; i++) assert.ok(P.of[i] < 0 || P.of[i] >= bodies.length - 2, 'the roof sends nothing');
  const G = gridOver(-21, 21, 0.4, 6.4, -8, 10, 3, 1.5), out = new Float32Array(EACH * probes(G)); gather(G, P, E, bodies, out); mend(G, out);
  const by = readAt(G, out, [3, 1, 4.6], [0, 0, 1])[0], off = readAt(G, out, [0, 1, 1], [0, 0, 1])[0]; assert.ok(by > 0.02 && by > 4 * off, `${by} beside a patch, ${off} away from it`); const over = readAt(G, out, [3, 0.4, 7], [0, -1, 0])[0]; assert.ok(over > 0.15 && over > 2 * by && over <= 0.23 * 3, `most right over it: ${over}`);
});

test('the light of the surroundings that a face keeps: nothing of the part of the floor, and of the part of the sky what the face sees of the sky', () => {
  const sky: V3 = [1.2, 1.3, 0.9], floor: V3 = [1.1, 0.9, 0.6]; assert.deepEqual(kept(1, 1, sky, floor), [1, 1, 1]); assert.deepEqual(kept(1, 0.25, sky, floor), [0.25, 0.25, 0.25]); assert.deepEqual(kept(-1, 1, sky, floor), [0, 0, 0]);
  const wall = kept(0, 1, sky, floor); wall.forEach((v, i) => near(v, sky[i] / (sky[i] + floor[i]), 1e-9, 'a wall in the open keeps the share of the sky')); assert.ok(wall[2] > wall[0], 'and that is bluer than the whole, by day');
  for (const up of [-1, -0.5, 0, 0.5, 1]) for (const open of [0, 0.3, 1]) for (const v of kept(up, open, sky, floor)) assert.ok(v >= 0 && v <= 1); assert.deepEqual(kept(-1, 0.5, [0, 0, 0], [0, 0, 0]), [0.5, 0.5, 0.5], 'no light, nothing to divide');
});

test('which quality has what: Low has nothing new, bounced light comes at Medium, reflections of the screen at High, and no level has less than the one below it', () => {
  assert.deepEqual(Object.keys(EFFECTS), ['low', 'medium', 'high', 'ultra']); assert.deepEqual(EFFECTS.low, { bounce: false, ssr: false }); assert.deepEqual(EFFECTS.medium, { bounce: true, ssr: false });
  const L = Object.values(EFFECTS); for (let i = 1; i < L.length; i++) for (const k of ['bounce', 'ssr'] as const) assert.ok(!L[i - 1][k] || L[i][k], `${k} stays on above level ${i - 1}`); assert.ok(EFFECTS.high.ssr && EFFECTS.ultra.ssr);
});

test('things are wet soon after the rain begins and dry in some minutes after it ends', () => {
  let w = 0; for (let i = 0; i < 15 * 60; i++) { const was = w; w = wetter(w, true, 1 / 60); assert.ok(w >= was && w <= 1); } assert.ok(w > 0.9, `wet after a quarter of a minute: ${w}`);
  let t = 0, half = 0; while (w > 0 && t < 3600) { const was = w; w = wetter(w, false, 0.1); t += 0.1; assert.ok(w <= was && w >= 0); if (!half && w < 0.5) half = t; } assert.ok(half > 40 && half < 200, `half dry after ${half} s`); assert.ok(t > 240 && t < 900, `dry after ${t} s`);
  near(wetter(wetter(0.7, false, 0.05), false, 0.05), wetter(0.7, false, 0.1), 1e-3, 'the same in small steps as in large ones');
});

test('the table of the picture qualities takes each level from these rules, and reflections of the screen only where the half-size distances are drawn', () => {
  const look = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'), table = look.slice(look.indexOf('const QUALITY = {'), look.indexOf('type Q = keyof typeof QUALITY'));
  for (const level of Object.keys(EFFECTS) as (keyof typeof EFFECTS)[]) { const line = table.split('\n').find((l) => l.trim().startsWith(`${level}:`)); assert.ok(line, `a line for ${level}`); assert.ok(line.includes(`...EFFECTS.${level}`), `${level} takes its effects from the rules`); assert.ok(!/\b(bounce|ssr):/.test(line), 'and sets none by hand');
    const ao = /\bao: true\b/.test(line), mirror = /\bmirror: true\b/.test(line); if (EFFECTS[level].ssr) assert.ok(ao, `${level}: the reflections read the distances that the shade draws`); if (level === 'low') assert.ok(!ao && !mirror, 'Low has no shade and no mirror, so no streaks either'); }
  assert.ok(/if \(shade && c\.ssr\) composer\.addPass\(shade\.keep\)/.test(look), 'the picture is kept only at the levels with reflections');
});
