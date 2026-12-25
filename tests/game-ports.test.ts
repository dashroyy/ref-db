// The shapes of a charge beyond bore, star and slots: a rod in a tube, a bundle of loose tubes, and a port that the player draws. Their burn-back is held against a
// grid of points, against the shapes that were there before, and against the volume of the charge; and whatever comes from a link is drawable, or is not taken.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRAWN_MOST, burnBack, drawnCorners, farOf, freeAt, frontAt, frontRadii, halfSector, inPort, lastWeb, nearOf, portOutline, repeatsOf, soundPort, stickRoom, sticksAt, webTo, type Port } from '../src/lib/grain.ts';
import { FIELDS, LATER, PORTS, SANDBOX, burnBackOf, choose, fieldsOf, getField, idOf, rangeOf, readDesign, review, setCorners, setField, setPort, tidy, toContract } from '../src/lib/game/contract.ts';
import { CHOICES, choiceOf, choicesOf, listOf, offered } from '../src/lib/game/options.ts';
import { curesOf } from '../src/lib/game/begin.ts';
import { moversOf } from '../src/lib/game/places.ts';
import { readFileSync } from 'node:fs';
import { fire, grainOd, isPlain, type MotorDesign } from '../src/lib/game/motor.ts';
import { scaled, scaledPort } from '../src/lib/game/size.ts';
import { factsOf } from '../src/lib/game/swap.ts';

const R = 96, lcg = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647, close = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.max(1e-9, Math.abs(b)), `${m} ${a} against ${b}`);
type Drawn = Extract<Port, { kind: 'drawn' }>;
/** Any port that a hand can draw: corners anywhere, sharp or round, or a smooth line. */
const anyDrawn = (r: () => number): Drawn => { const n = 2 + Math.floor(r() * 7); return soundPort({ kind: 'drawn', arms: 2 + Math.floor(r() * 10), pts: Array.from({ length: n }, (_, i): [number, number] => [i ? (i === n - 1 ? 1 : r()) : 0, 12 + 80 * r()]), ...(r() < 0.4 ? { round: 12 * r() } : {}), ...(r() < 0.4 ? { curve: true } : {}) }) as Drawn; };
const anyFree = (r: () => number): Port => { if (r() < 0.5) { const boreD = 40 + 145 * r(); return { kind: 'rod', boreD, rodD: boreD * (0.1 + 0.8 * r()) }; } const sticks = 1 + Math.floor(7 * r()), stickD = stickRoom(sticks, R) * (0.4 + 0.59 * r()); return { kind: 'sticks', sticks, stickD, stickBore: stickD * (0.05 + 0.85 * r()) }; };
const solid = (port: Port, ends: 0 | 1 | 2 = 0) => burnBack({ od: 2 * R, length: 700, segments: 1, burningEnds: ends, port });
const swept = (bb: ReturnType<typeof solid>) => bb.steps.reduce((s, q, i, a) => (i ? s + ((q.burnArea + a[i - 1].burnArea) / 2) * (q.y - a[i - 1].y) : 0), 0);

test('the gas after any web is all that lies within that distance of the port: rods, bundles and drawn ports against a grid', () => {
  const r = lcg(41); for (let i = 0; i < 60; i++) {
    const p = i % 2 ? anyDrawn(r) : anyFree(r), web = webTo(p, R), last = lastWeb(p, R), y = last * r(), n = 260, h = (2 * R) / n; let in_ = 0, all = 0;
    for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) { const u = -R + (k + 0.5) * h, v = -R + (j + 0.5) * h; if (Math.hypot(u, v) > R) continue; all++; if (web(u, v) <= y) in_++; }
    const f = frontAt(p, y, R); assert.ok(Math.abs(in_ / all - f.area / (Math.PI * R * R)) < 0.006, `${JSON.stringify(p)} at ${y}: ${in_ / all} against ${f.area / (Math.PI * R * R)}`);
    // the perimeter is the rate at which the gas gains room, away from the moments at which something burns out
    const d = 1e-4, a = frontAt(p, y + d, R), b = frontAt(p, y - d, R); if (y > 2 * d && Math.abs(a.perimeter - b.perimeter) < 0.05) assert.ok(Math.abs((a.area - b.area) / (2 * d) - f.perimeter) < 0.1, JSON.stringify(p));
    assert.ok(frontAt(p, last * 1.000001, R).area > Math.PI * R * R * (1 - 1e-9), 'nothing is left at the end'); assert.ok(frontAt(p, 0.999 * last, R).perimeter > 0);
  }
});

test('a star and slots that are drawn by hand burn like the ones in the list', () => {
  for (const port of [PORTS.star, PORTS.slots, { kind: 'star', points: 8, tipD: 130, valleyD: 50, open: 0.4, fillet: 0 } as Port]) {
    const d: MotorDesign = tidy({ ...SANDBOX, port }), e = setPort(d, 'drawn'), a = burnBackOf(d), b = burnBackOf(e); assert.equal(e.port.kind, 'drawn'); assert.equal(repeatsOf(e.port), repeatsOf(d.port));
    for (const y of [0, 5, 15, 30]) { const p = frontAt(d.port, y, grainOd(d) / 2), q = frontAt(e.port, y, grainOd(e) / 2); close(q.perimeter, p.perimeter, 0.012); close(q.area, p.area, 0.012); } close(b.propVolume, a.propVolume, 0.004); close(b.burnout, a.burnout, 0.01);
  }
  const s = setPort(SANDBOX, 'drawn'); assert.deepEqual((s.port as Drawn).pts, [[0, 60], [1, 30]]); assert.equal(fire(s, { tempC: 20, holds: true }, burnBackOf(s)).peak.toFixed(6), fire(SANDBOX, { tempC: 20, holds: true }, burnBackOf(SANDBOX)).peak.toFixed(6)); assert.equal(idOf(setPort(s, 'drawn')), idOf(s));
});

test('a round corner stays inside its edges, and a smooth line goes through its points without swinging past them', () => {
  const r = lcg(5); for (let i = 0; i < 300; i++) {
    const p = anyDrawn(r), { S, circles, edges } = halfSector(p), sharp = halfSector({ ...p, round: 0 }), m = JSON.stringify(p); for (const [x1, y1, x2, y2] of edges) assert.ok(x1 * y2 - y1 * x2 > -1e-6, `an edge that the axis does not see: ${m}`);
    assert.ok(circles.every(([x, y, f]) => f >= 0 && Number.isFinite(x + y + f))); const a = Array.from({ length: 40 }, (_, k) => (S * (k + 0.5)) / 40), round = frontRadii(p, 0, a), cast = frontRadii({ ...p, round: 0 }, 0, a); round.forEach((v, k) => assert.ok(v <= cast[k] + 1e-6 && v > 0, `${m}: a round corner takes gas away, it does not add any`)); assert.equal(sharp.edges.length, edges.length);
    const far = farOf(p), near = nearOf(p), all = frontRadii(p, 0, Array.from({ length: 1500 }, (_, k) => (S * k) / 1499)); assert.ok(Math.max(...all) <= far + 1e-6 && Math.max(...all) > far - 0.6 && Math.min(...all) >= near - 1e-6 && Math.min(...all) < near + 0.6, `${m}: ${near} to ${far}, seen ${Math.min(...all)} to ${Math.max(...all)}`);
    if (p.curve) { const c = drawnCorners(p); for (const [u, q] of p.pts) assert.ok(c.some(([x, y]) => Math.abs(Math.hypot(x, y) - q) < 1e-9 && Math.abs(Math.atan2(y, x) - u * S) < 1e-9)); const rr = c.map(([x, y]) => Math.hypot(x, y)); assert.ok(Math.max(...rr) <= Math.max(...p.pts.map((q) => q[1])) + 1e-9 && Math.min(...rr) >= Math.min(...p.pts.map((q) => q[1])) - 1e-9); }
    for (const [x, y] of portOutline(p, 4)) { assert.ok(Math.abs(frontRadii(p, 0, [Math.atan2(y, x)])[0] - Math.hypot(x, y)) < 0.05, `${m}: a point of the outline is not on the port`); } assert.ok(inPort(p, 0.99 * near, 0) && !inPort(p, 1.01 * far, 0));
  }
});

test('the burning area over the web is the volume, also with burning ends, and the steps are whole', () => {
  const r = lcg(77); for (let i = 0; i < 120; i++) { const p = i % 2 ? anyDrawn(r) : anyFree(r), ends = Math.floor(3 * r()) as 0 | 1 | 2, bb = solid(p, ends); if (bb.propVolume > 1) close(swept(bb), bb.propVolume, 0.004, JSON.stringify(p)); assert.ok(bb.steps.every((s) => Number.isFinite(s.burnArea + s.portArea + s.perimeter) && s.burnArea >= 0)); assert.ok(bb.web <= bb.burnout + 1e-9 && bb.steps.at(-1)!.burnArea === 0); }
  // by hand. The rod shrinks as the bore around it grows, so the area stays the same until one of them has gone; a tube of a bundle does the same on its own
  const rod = solid({ kind: 'rod', boreD: 120, rodD: 72 }), want = Math.PI * 192 * 700; for (const s of rod.steps.slice(0, -1)) close(s.burnArea, want, 1e-9); close(rod.web, 36, 1e-9); assert.ok(rod.sliverFraction < 1e-9);
  const seven = solid({ kind: 'sticks', sticks: 7, stickD: 60, stickBore: 20 }, 2); close(seven.web, 10, 1e-9); close(seven.steps[0].burnArea, 7 * (Math.PI * 80 * 700 + 2 * (Math.PI / 4) * (60 ** 2 - 20 ** 2)), 1e-9); assert.equal(freeAt({ kind: 'star', points: 6, tipD: 120, valleyD: 60 }, 3).web, 0);
  const early = solid({ kind: 'rod', boreD: 150, rodD: 90 }); close(early.web, 21, 1e-9); close(early.burnout, 45, 1e-9); close(early.sliverFraction, (24 / 45) ** 2 * 45 ** 2 / (R ** 2 - 75 ** 2 + 45 ** 2), 1e-6); // the tube has gone, and the rod burns on
});

test('the tubes of a bundle stand side by side: none touches another one or the case', () => {
  for (let n = 1; n <= 7; n++) for (const k of [0.5, 0.9, 1]) { const D = k * stickRoom(n, R), at = sticksAt({ kind: 'sticks', sticks: n, stickD: D, stickBore: 1 }, R); assert.equal(at.length, n); at.forEach(([x, y], i) => { assert.ok(Math.hypot(x, y) + D / 2 <= R + 1e-9, `${n}`); at.slice(0, i).forEach(([u, v]) => assert.ok(Math.hypot(x - u, y - v) >= D - 1e-9, `${n}`)); }); }
});

test('the sizes of the new shapes hold each other: gas passes round a rod, the sticks find room, and a drawn port stays in the charge', () => {
  const r = lcg(9), kinds = ['rod', 'sticks', 'drawn'] as const; for (let i = 0; i < 260; i++) {
    let d = setPort(setField(SANDBOX, 'caseOd', 80 + 320 * r(), true, true), kinds[i % 3]); for (let j = 0; j < 5; j++) { const own = fieldsOf(d, true).filter((f) => f.port), f = own[Math.floor(r() * own.length)], [lo, hi] = rangeOf(f, d); d = setField(d, f.key, lo + (hi - lo) * (1.2 * r() - 0.1), true); assert.ok(getField(d, f.key) >= lo - 1e-9 && getField(d, f.key) <= hi + 1e-9, f.key); if (r() < 0.3) d = setField(d, 'caseOd', 80 + 320 * r(), true, true); if (d.port.kind === 'drawn' && r() < 0.5) d = setCorners(d, anyDrawn(r).pts, r() < 0.5); }
    const p = d.port, k = d.caseOd / 200, Rg = grainOd(d) / 2; assert.ok(isPlain(d)); if (p.kind === 'rod') assert.ok(p.rodD > 0 && p.boreD - p.rodD >= 7.9 * k && p.boreD < 2 * Rg, JSON.stringify(p)); if (p.kind === 'sticks') assert.ok(p.stickBore > 0 && p.stickD - p.stickBore >= 5.4 * k && p.stickD <= stickRoom(p.sticks, Rg), JSON.stringify(p)); if (p.kind === 'drawn') assert.ok(farOf(p) < Rg && nearOf(p) > 0 && p.pts.length <= DRAWN_MOST && p.pts[0][0] === 0 && p.pts.at(-1)![0] === 1, JSON.stringify(p));
    assert.deepEqual(tidy(d), tidy(tidy(d))); const again = readDesign(JSON.parse(JSON.stringify(d)))!; assert.equal(idOf(again), idOf(d), 'a link brings the same motor back'); assert.equal(idOf(readDesign(JSON.parse(JSON.stringify(again)))!), idOf(d));
  }
});

test('what comes from a link is drawable: corners in any order, too many, or no numbers at all', () => {
  const read = (pts: unknown, more: object = {}) => readDesign({ ...SANDBOX, port: { kind: 'drawn', arms: 5, pts, ...more } })?.port as Drawn; const whole = (p: Drawn) => { assert.equal(p.kind, 'drawn'); assert.ok(p.pts.every((q) => q.length === 2 && q.every(Number.isFinite))); assert.ok(p.pts.every((q, i) => !i || q[0] > p.pts[i - 1][0])); const bb = solid(p); assert.ok(bb.propVolume > 0 && bb.steps.every((s) => Number.isFinite(s.burnArea))); };
  for (const pts of [undefined, null, 'x', [], [[0, 40]], [[1, 40], [0, 70]], [[0.5, 1e9], [0.5, -1e9], [0.5, 50]], [[NaN, 40], [0, null], ['0', 50]], [[-4, 40], [9, 60]], Array.from({ length: 500 }, (_, i) => [i / 499, 30 + (i % 40)]), [[0, 60, { a: 1 }], [1, 30]], { length: 3 }]) for (const more of [{}, { round: 1e9 }, { round: -3, curve: 'yes' }, { arms: 1e6 }, { arms: NaN }]) whole(read(pts, more));
  assert.equal(readDesign({ ...SANDBOX, port: { kind: '__proto__' } }), null); for (const kind of ['rod', 'sticks']) { const d = readDesign({ port: { kind, boreD: -1, rodD: 1e9, sticks: 1e9, stickD: 1e9, stickBore: 1e9 }, segments: 5, rear: { port: { kind: 'star' }, share: 0.3 }, grooves: { n: 2 }, draft: 3, hotInsulation: 9 })!; assert.equal(d.port.kind, kind); assert.ok(isPlain(d) && !d.rear && !d.grooves && !d.draft && !d.hotInsulation && !d.segments); assert.ok(solid(d.port).propVolume > 0); }
});

test('every new shape can be picked, scaled, fired and sent to a contract, and goes back to a star', () => {
  const c = choiceOf('port'); for (const v of ['rod', 'sticks', 'drawn']) {
    assert.equal(offered(c, SANDBOX).find((q) => q.option.v === v)!.no, null); const d = c.set(SANDBOX, v); assert.equal(c.now(d), v); const f = factsOf(d); assert.ok(f.peak > 2 && f.peak < 30 && f.impulse > 10 && Number.isFinite(f.cost + f.mass + f.length + f.port), `${v}: ${f.peak}`); assert.ok(review(d).checks.every((q) => Number.isFinite(q.is)));
    const half = scaled(d, 0.5); close(burnBackOf(half).propVolume, burnBackOf(d).propVolume / 8, 0.02); assert.deepEqual(scaledPort(scaledPort(d.port, 2), 0.5), d.port); const sent = toContract(setField(d, 'caseOd', 300, true, true)).design; assert.equal(sent.port.kind, v); assert.equal(c.set(d, 'star').port.kind, 'star'); assert.ok(factsOf(c.set(d, 'star')).peak < 30);
  }
  const sticks = c.set(SANDBOX, 'sticks'); assert.ok(burnBackOf(sticks).steps[0].burnArea > 2 * burnBackOf(SANDBOX).steps[0].burnArea && factsOf(sticks).time < 0.4 * factsOf(SANDBOX).time, 'a bundle: far more surface, a far shorter burn');
  // what goes along the charge needs one that is bonded to the case all round. The list says so, and nobody gets there by another way
  const two = choiceOf('rear').set(SANDBOX, 'circular'); assert.match(offered(c, two).find((q) => q.option.v === 'rod')!.no!, /one shape/); assert.match(offered(choiceOf('rear'), sticks).find((q) => q.option.v === 'star')?.no ?? 'one charge', /one charge/); assert.ok(FIELDS.every((f) => new Set([...FIELDS, ...LATER].map((q) => q.key)).size === FIELDS.length + LATER.length && f.label)); assert.equal(choose(sticks, 'propellant', 'b').port.kind, 'sticks');
});

test('a wide port in front of a narrow one fires: the pressure is a number at every temperature, and falls along the port', () => {
  // two motors of a search over 3,000: a star and a drawn port, each with a bore of a seventh of its area behind it
  const star: MotorDesign = { caseOd: 146, wall: 4.15, uts: 310, jointEff: 0.65, caseRho: 2700, insulation: 3.2, grainLength: 785, port: { kind: 'star', points: 5, tipD: 103, valleyD: 32, open: 0.45, fillet: 5.3 }, throatD: 31.7, exitD: 89.8, coneDeg: 15, dome: 0.7, joint: 'flange', bolts: { n: 27, size: 6, cls: '8.8' }, insul: 'nbr', insert: 'wcu', coneMat: 'sphen', closureMat: 'ti', sealMat: 'nbr', propellant: 'd', caseMat: 'al6061', endInsulation: 7.1, domeWall: 1.05, rear: { share: 0.63, port: { kind: 'circular', d: 31 } }, draft: 1, mount: { kind: 'potted', fill: 2.4 } }, drawn = { caseOd: 48, wall: 0.26, uts: 1280, jointEff: 1, caseRho: 1956, insulation: 2.1, grainLength: 186, port: { kind: 'drawn', arms: 7, pts: [[0, 15.13], [0.4, 14.59], [1, 7.41]], curve: true }, throatD: 11.33, exitD: 26.25, coneDeg: 15, dome: 0.9, joint: 'flange', insul: 'silicone', insert: 'moly', coneMat: 'cotton', closureMat: 'mg', sealMat: 'epdm', propellant: 'c', caseMat: 'glass', endInsulation: 4.48, domeWall: 1, rear: { share: 0.45, port: { kind: 'circular', d: 10.4 } }, nozzles: 3, bolts: { n: 25, size: 3, cls: '10.9' } } as MotorDesign;
  for (const [d, peak] of [[star, 4.24], [drawn, 6.08]] as const) { // the flat step to the narrow bore burns at the rate of still gas; until version 4 of the orders it was that of the bore, 4.43 and 6.37
    const bb = burnBackOf(d), f = fire(d, { tempC: 20 }, bb); close(f.peak, peak, 0.01, 'peak'); for (const T of [-60, 60]) { const q = fire(d, { tempC: T }, bb); assert.ok(q.frames.length > 90 && q.frames.every((v) => v.p >= 0 && v.p <= v.pHead + 1e-9 && v.F >= 0), `${d.port.kind} at ${T} °C`); } const isp = f.impulse / f.propMass / 9.80665; assert.ok(isp > 170 && isp < 260, `specific impulse ${isp}`); }
});

test('whatever leads to a choice opens a list that this port has', () => {
  // the search box, the links under a missed line and the advice of the last batch all name choices, and some belong to certain ports: a bundle of sticks is never cast in, loose or potted
  for (const v of ['rod', 'sticks', 'end', 'drawn', 'slots', 'circular', 'star']) { const d = choiceOf('port').set(SANDBOX, v); for (const c of CHOICES) { const to = listOf(c.key, d); assert.ok(choicesOf(to.part, d).includes(to), `${c.key} of ${v}`); assert.equal(to === c, !c.shown || c.shown(d)); }
    for (const key of ['impulse', 'area', 'heat', 'port', 'boost', 'sustain', 'steady']) for (const q of [...moversOf(key, d).map((m) => m.to.choice ?? ''), ...curesOf(key, d).map((c) => (c.choice ? c.key : ''))]) if (q) assert.equal(listOf(q, d).key, q, `${key} of ${v}`); assert.ok(curesOf('boost', d).length, v); }
  assert.equal(listOf('mount', choiceOf('port').set(SANDBOX, 'sticks')).key, 'port'); assert.match(readFileSync(new URL('../src/game/picker.ts', import.meta.url), 'utf8'), /const c0 = listOf\(key, at\.d\)/);
});
