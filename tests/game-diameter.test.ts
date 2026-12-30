// The sandbox from 40 to 1,000 mm: ranges and steps, links and undo, what the physics does with the size, and the place, the cameras and the figure that go with it.
// That random motors of every size are drawn closed is in game-shapes3d.test.ts, and that the usual sizes read as they did, byte for byte, in game-options.test.ts: both use randomMotor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { FIELDS, OPENING, SANDBOX, boltSizes, burnBackOf, fieldsOf, getField, rangeOf, setField, setPort, tidy, toContract } from '../src/lib/game/contract.ts';
import { atSize, randomMotor, sizesOf, writeSize } from '../src/lib/game/options.ts';
import { DIAMETERS, amount, gridOf, stepOf } from '../src/lib/game/span.ts';
import { linkOf, readLink, sameDesign } from '../src/lib/game/link.ts';
import { bondOf } from '../src/lib/game/heat.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { thinnest } from '../src/lib/game/make.ts';
import { resultsOf } from '../src/lib/game/results.ts';
import { drawingOf } from '../src/lib/game/drawing.ts';
import { fire, grainOd, metalOf, pinsOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { overall } from '../src/lib/game/outline.ts';
import { HOME, ROOF, gridFor, nearer, sameSite, siteFor, standScale, wantsFigure } from '../src/lib/game/site.ts';
import { standParts, standSize } from '../src/game/stand.ts';
import { benchParts } from '../src/game/site.ts';
import { rangePlace } from '../src/game/camera.ts';
import { PERSON, figureParts, makeFigure } from '../src/game/figure.ts';

const lcg = (s: number) => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 4294967296; }, near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m}: ${a}, not ${b}`);
const field = (k: string, d: MotorDesign) => fieldsOf(d, true).find((f) => f.key === k)!, SIZES = [40, 47, 60, 79, 80, 200, 400, 401, 555, 700, 1000];
/** The same motor at another size, every length with it. */
const like = (D: number) => { const k = D / 200; let d = writeSize(OPENING, 'caseOd', D); for (const [key, v] of [['grainLength', 900], ['throatD', 46.6], ['exitD', 131.8], ['wall', 1.2], ['insulation', 4.8], ['throatD', 46.6], ['exitD', 131.8]] as const) d = setField(d, key, v * k, true); return d; };

test('the sandbox takes 40 to 1,000 mm, and a contract keeps its own diameters', () => {
  assert.deepEqual(DIAMETERS, [40, 1000]); for (const [v, is] of [[1, 40], [40, 40], [63, 63], [1000, 1000], [4000, 1000]]) assert.equal(writeSize(SANDBOX, 'caseOd', v).caseOd, is);
  const f = FIELDS.find((q) => q.key === 'caseOd')!; assert.deepEqual([f.min, f.max], [80, 400]); assert.ok(f.sandbox && !fieldsOf(SANDBOX, false).some((q) => q.key === 'caseOd')); // orders are made from this range, and nobody can change it there
});

test('steps: finer in a small motor, coarser in a large one, and in between as they were', () => {
  for (const d of [like(200), like(80), like(400)]) for (const f of fieldsOf(d, true)) { assert.equal(stepOf(f, d), f.step, f.key); assert.equal(gridOf(f, d), f.grid ?? f.step, f.key); }
  const s = like(40), l = like(1000); assert.equal(stepOf(field('port.coreD', s) ?? field('coreD', s), s), 0.2); assert.equal(stepOf(field('coreD', l), l), 5); assert.equal(stepOf(field('grainLength', l), l), 5 * field('grainLength', l).step);
  for (const D of SIZES) for (const part of ['case', 'charge', 'insulation', 'throat', 'cone'] as const) for (const q of sizesOf(part, like(D), false)) { assert.ok(q.max >= q.min, `${D} mm, ${q.key}: ${q.min} to ${q.max}`); if (q.max > q.min) assert.ok(q.step <= q.max - q.min + 1e-9 && q.step > 0, `${D} mm: ${q.key} goes from ${q.min} to ${q.max} in steps of ${q.step}`); }
  // a port of 11.8 mm and a wall of 0.33 mm can be had at 40 mm, and at 200 mm nothing is finer than it was
  assert.equal(getField(setField(s, 'coreD', 11.8, true), 'coreD'), 11.8); assert.equal(setField(s, 'wall', 0.333, true).wall, 0.33); assert.equal(setField(like(200), 'wall', 1.333, true).wall, 1.35);
  assert.equal(setField(s, 'wall', 0.01, true).wall, 0.2); assert.equal(setField(s, 'slotW', 0.2, true).port.kind === 'slots' && getField(setField(s, 'slotW', 0.2, true), 'slotW'), 1); // what a shop could make: game values
});

test('a design, a link and undo keep every value, at every size', () => {
  const r = lcg(48); const seen: number[] = []; for (let i = 0; i < 500; i++) {
    const d = randomMotor(r); seen.push(d.caseOd); assert.ok(sameDesign(readLink(linkOf(d))!, d), `link: ${JSON.stringify(d)}`); assert.deepEqual(tidy(d), tidy(tidy(d))); for (const f of fieldsOf(d, true)) { const [lo, hi] = rangeOf(f, d), v = getField(d, f.key); assert.ok(v >= lo - 1e-9 && v <= hi + 1e-9, `${d.caseOd} mm: ${f.key} is ${v}, from ${lo} to ${hi}`); }
    if (i % 5) continue; const f = fieldsOf(d, true)[Math.floor(9 * r())]; if (f && f.key !== 'caseOd') { const e = setField(d, f.key, getField(d, f.key), true); for (const q of fieldsOf(d, true)) assert.equal(getField(e, q.key), getField(d, q.key), `${d.caseOd} mm: ${f.key} written back as it is changes ${q.key}`); }
  }
  assert.ok(Math.min(...seen) < 46 && Math.max(...seen) > 870 && seen.filter((D) => D < 80).length > 60 && seen.filter((D) => D > 400).length > 80, 'the random ones use the whole range');
});

test('a new diameter scales wall, port and insulation, also over the borders of the fine and the coarse steps, and back', () => {
  for (const D of [40, 79, 81, 399, 401, 1000]) { const a = like(200), b = writeSize(a, 'caseOd', D), c = writeSize(b, 'caseOd', 200), k = D / 200; for (const key of ['wall', 'insulation', 'coreD', 'slotW', 'slotD']) { near(getField(b, key), getField(a, key) * k, 0.045, `${D} mm, ${key}`); near(getField(c, key), getField(a, key), 0.06, `from ${D} mm back, ${key}`); } }
  const big = writeSize(like(200), 'caseOd', 1000), peak = (d: MotorDesign) => fire(d, { tempC: 20, holds: true }, burnBackOf(d)).peak; near(peak(big), peak(like(200)), 0.1, 'and the throat keeps the pressure');
});

test('a new port in a small motor is that of a motor ten times as large, made ten times smaller', () => {
  for (const kind of ['circular', 'star', 'slots', 'end', 'rod', 'sticks'] as const) {
    const s = setPort(like(47), kind), l = setPort(like(470), kind); assert.equal(s.port.kind, kind); assert.ok(sameDesign(readLink(linkOf(s))!, s), kind);
    for (const f of fieldsOf(s, true).filter((q) => q.port && q.scales)) { const [lo, hi] = rangeOf(f, s), v = getField(s, f.key); assert.ok(v >= lo - 1e-9 && v <= hi + 1e-9, `${kind}, ${f.key}: ${v}, from ${lo} to ${hi}`); near(v, getField(l, f.key) / 10, 0.005, `${kind}, ${f.key}, and ten times it at 470 mm`); }
  }
  assert.deepEqual(rangeOf(field('insulation', like(40)), like(40)), [0.2, 5.6]); // as thick as in a case of 80 mm: heat goes in with the root of the time
});

test('bolts and pins fit the motor', () => {
  for (const D of SIZES) for (const joint of ['bolts', 'pins', 'thread'] as const) {
    const d = writeSize({ ...like(D), joint: joint === 'bolts' ? undefined : joint } as MotorDesign, 'caseOd', D), all = boltSizes(d); assert.ok(all.length >= 1 && all.every((s) => s <= Math.max(3, 0.075 * D)), `${D} mm: M${all}`);
    if (joint === 'pins') { const p = pinsOf(d); assert.ok(p.size >= 2 && p.size <= 0.1 * D && p.n * p.size * 2 < Math.PI * D, `${D} mm: ${p.n} pins of ${p.size} mm`); }
  }
  assert.ok(boltSizes(like(1000)).some((s) => s > 24) && Math.min(...boltSizes(like(1000))) >= 12 && Math.min(...boltSizes(like(40))) === 3);
});

test('every motor of the range fires with finite numbers, and is drawn to a scale that fits the sheet', () => {
  const r = lcg(7); for (let i = 0; i < 30; i++) {
    const d = atSize(randomMotor(r), [40, 55, 75, 450, 700, 1000][i % 6]), bb = burnBackOf(d), f = fire(d, { tempC: 20 }, bb), held = fire(d, { tempC: 20, holds: true }, bb), m = massOf(d, f.propMass); for (const v of [held.peak, held.impulse, held.burnTime, held.action, m.total]) assert.ok(Number.isFinite(v) && v > 0, JSON.stringify(d));
    for (const q of resultsOf({ d, f, bb, tempC: 20, dry: m.dry })) assert.ok(!/NaN|Infinity|undefined/.test(`${q.value} ${q.say} ${q.how}`), `${d.caseOd} mm, ${q.label}: ${q.value} ${q.say}`);
    const s = drawingOf(d); assert.ok(s.h <= 80 && d.caseOd / s.scale >= 9, `${d.caseOd} mm at 1:${s.scale}, ${s.h} mm high`); // no strip and no stamp
  }
});

test('thrust goes with the square of the size, mass with its cube, and the time with the web', () => {
  const of = (D: number) => { const d = like(D), f = fire(d, { tempC: 20, holds: true }, burnBackOf(d)); return { F: Math.max(...f.frames.map((q) => q.F)), m: massOf(d, f.propMass).total, t: f.burnTime, p: f.peak, dT: bondOf(d, f, metalOf(d).heat).tube.peak, isp: f.impulse / f.propMass / 9.80665 }; }, u = of(200);
  for (const D of [40, 1000]) { const q = of(D), k = D / 200; near(q.F, u.F * k ** 2, 0.1, `${D} mm, thrust`); near(q.m, u.m * k ** 3, 0.06, `${D} mm, mass`); near(q.t, u.t * k, 0.25, `${D} mm, time`); near(q.p, u.p, 0.12, `${D} mm, pressure`); }
  // heat goes in with the root of the time: a small motor needs more insulation for its size, and gets it when it is made from a larger one
  // since version 7 the gas of a small chamber glows less, which takes most of that back: at 40 mm the case was 1.9 times as hot, and is 1.2 times
  assert.ok(of(40).dT > 1.15 * u.dT && of(40).dT < 1.3 * u.dT && of(1000).dT < 0.6 * u.dT); assert.ok(of(40).isp < u.isp && of(1000).isp > u.isp, 'less time for the particles, and more wall for the gas');
  const small = atSize(like(200), 40); assert.ok(small.insulation / 40 > 1.6 * (like(200).insulation / 200), `${small.insulation} mm`); assert.ok(grainOd(small) > 0.7 * 40);
});

test('sheet, rollers and fibre get no thinner for a small tube, and what is turned from bar does', () => {
  for (const route of ['weld', 'flow', 'wound'] as const) { assert.equal(thinnest(like(40), route), thinnest(like(80), route)); near(thinnest(like(400), route), 2 * thinnest(like(200), route), 1e-9); } near(thinnest(like(40), 'bar'), 0.4, 1e-9);
});

test('a contract says so when the charge had to be cut to its range', () => {
  const at = (D: number, L: number) => toContract(writeSize(like(D), 'grainLength', L)).kept.find((s) => s.startsWith('Diameter'))!; assert.match(at(180, 900), /for about the same propellant\.$/); assert.match(at(1000, 4500), /the longest that is allowed, and holds less propellant\.$/); assert.match(at(40, 180), /the shortest that is allowed, and holds more propellant\.$/);
});

test('amounts: more digits under one, none from a thousand on', () => {
  for (const [v, s] of [[0.0234, '0.023'], [0.589, '0.59'], [0, '0.0'], [0.97, '1.0'], [8.54, '8.5'], [999.9, '999.9'], [999.97, '1,000'], [11061.2, '11,061'], [-0.5, '−0.50'], [NaN, '–']] as const) assert.equal(amount(v), s);
});

const longOf = (d: MotorDesign) => overall(d).length / 1000 + 0.034;
test('the range: the usual motors have the place that they always had', () => {
  for (const [D, L] of [[100, 300], [100, 1500], [200, 900], [320, 520], [400, 1800], [400, 4000]]) { const q = siteFor(D, longOf(writeSize(like(D), 'grainLength', L))); assert.equal(q.s, 1); assert.equal(q.axis, 1.25); assert.equal(q.head, HOME); assert.equal(q.roof, ROOF); assert.equal(q.bench, false); near(q.face, -0.996, 1e-9); assert.deepEqual(q.block, { long: 1.7, high: 2.1, wide: 1.9 }); }
});
test('the range: a small motor stands on a bench, and a large one has room round it', () => {
  let was = 0; for (const D of [40, 60, 99, 100, 400, 450, 600, 800, 1000]) for (const L of [2, 4.5, 8]) {
    const d = writeSize(like(D), 'grainLength', L * D), long = longOf(d), q = siteFor(D, long), R = D / 2000, exit = q.head + long, top = q.axis + 1.3 * R, say = `${D} × ${d.grainLength} mm`; assert.equal(q.bench, D < 100); assert.ok(q.s >= was - 1e-9 || L > 2); was = L > 2 ? was : q.s;
    if (D > 500) assert.ok(exit < 4.2, `${say}: the nozzle is at ${exit.toFixed(1)} m, too far down the range`); assert.ok(q.block.high > top + 0.3 && q.block.wide > 3 * R, `${say}: the thrust block`); assert.ok(q.roof.low > q.block.high + 0.2 && q.roof.high > top + 0.8, `${say}: the roof`); assert.ok(q.roof.x1 > q.head && q.roof.x0 < q.face - q.block.long - 1, `${say}: the shelter covers the head end`); assert.ok(q.face < q.head - 0.1);
    const s = q.s, b = standSize(q.axis / s, q.head / s - 0.42, (q.head + long / 2) / s, d.grainLength / 2000 / s, R / s); assert.ok(b.plinth * s > 0.3, `${say}: the bed is ${(b.plinth * s).toFixed(2)} m above the ground`);
  }
  assert.ok(sameSite(siteFor(200, 1.3), siteFor(330, 2)) && !sameSite(siteFor(1000, 6), siteFor(1000, 9)) && !sameSite(siteFor(50, 0.4), siteFor(60, 0.4))); assert.equal(standScale(1000), 2.5);
});
test('the bench carries the stand of a small motor, and nothing of it reaches into the motor or its bed', () => {
  for (const D of [40, 70, 99]) {
    const d = like(D), long = longOf(d), q = siteFor(D, long), s = q.s, R = D / 2000, x0 = q.head + long / 2, b = standSize(q.axis / s, q.head / s - 0.42, x0 / s, d.grainLength / 2000 / s, R / s), top = b.plinth * s, from = Math.min(q.head - 0.66, q.head - 1.05 * s - 0.03), to = Math.max(q.head + 0.75, b.end * s + 0.14), all = benchParts(top, from, to, 0.3, q.head - 0.39 * s, q.axis, s);
    const p = new THREE.Vector3(); let low = 9, back = 9; for (const g of Object.values(all)) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); assert.ok(Number.isFinite(p.x + p.y + p.z)); low = Math.min(low, p.y); back = Math.min(back, p.x); if (p.x > q.head - 0.36 * s) assert.ok(p.y < top + 0.02 * s + 0.012, `${D} mm: ${p.toArray()} stands in the way of the bed, on a top at ${top}`); } } assert.ok(low > -1e-6 && back > q.face, 'on the ground, and in front of the thrust block'); assert.ok(to > b.end * s, 'the bed ends on the bench');
    const bed = standParts(q.axis / s, q.head / s - 0.42, x0 / s, d.grainLength / 2000 / s, R / s, false); for (const g of Object.values(bed)) assert.ok(g.attributes.position.count > 0);
  }
});

test('the cameras: head and nozzle are in every picture of the motor, at every size, and it is not lost in it', () => {
  for (const [D, L] of [[40, 180], [60, 200], [200, 900], [400, 4000], [700, 3150], [1000, 2500], [1000, 8000]]) for (const [W, H] of [[1000, 540], [390, 420]]) for (const name of ['range.stand', 'range.wide', 'range.far']) {
    const d = writeSize(like(D), 'grainLength', L), long = longOf(d), q = siteFor(D, long), exit = q.head + long, [pos, to, shift] = rangePlace(name, { exit: { x: exit, y: q.axis }, head: q.head, R: D / 2000, K: d.exitD / 121.4, near: nearer(D) }, 34, W, H, { l: 0, r: 0, t: 0, b: 0 })!, cam = new THREE.PerspectiveCamera(34, W / H, 0.03, 400); cam.position.set(...(pos as [number, number, number])); cam.lookAt(...(to as [number, number, number])); if (shift?.[0] || shift?.[1]) cam.setViewOffset(W, H, -shift[0], -shift[1], W, H); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const see = (x: number, y: number) => new THREE.Vector3(x, y, 0).project(cam), a = see(q.head, q.axis), b = see(exit, q.axis), say = `${name}, ${D} × ${L} mm, ${W} px`; for (const v of name === 'range.wide' && W < 500 ? [b] : [a, b]) assert.ok(Math.abs(v.x) < 1.12 && Math.abs(v.y) < 1, `${say}: ${v.x.toFixed(2)} ${v.y.toFixed(2)}`); assert.ok(pos[1] > 0.3 && Math.hypot(pos[1] - q.axis, pos[2]) > D / 2000 + 0.1, `${say}: the camera stands at ${pos}`);
    const share = Math.abs(b.x - a.x) / 2; if (name === 'range.stand') assert.ok(share > 0.13, `${say}: the motor takes ${(100 * share).toFixed(0)}% of the width`);
  }
});

test('the figure of a person is closed, as tall as it says, and no ray of the mouse meets it', () => {
  let litres = 0, high = 0, low = 9; for (const g of figureParts()) {
    const p = g.attributes.position, ix = g.index!, edge = new Map<string, number>(), at = (i: number) => new THREE.Vector3().fromBufferAttribute(p, i); for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], [a, b, c] = t.map(at); litres += (1000 * a.dot(b.clone().cross(c))) / 6; for (let k = 0; k < 3; k++) { const e = `${t[k]} ${t[(k + 1) % 3]}`; assert.ok(!edge.has(e)); edge.set(e, 1); } }
    for (const e of edge.keys()) assert.ok(edge.has(e.split(' ').reverse().join(' ')), 'an edge without a second face'); g.computeBoundingBox(); high = Math.max(high, g.boundingBox!.max.y); low = Math.min(low, g.boundingBox!.min.y);
  }
  assert.equal(PERSON, 1.75); near(high, PERSON, 1e-3, 'height'); assert.ok(Math.abs(low) < 0.004, 'it stands on the ground'); assert.ok(litres > 55 && litres < 85, `${litres.toFixed(0)} l`);
  const m = makeFigure(), ray = new THREE.Raycaster(new THREE.Vector3(0, 1.2, 5), new THREE.Vector3(0, 0, -1)); m.visible = true; m.updateMatrixWorld(); assert.equal(ray.intersectObject(m, true).length, 0); assert.ok((m.material as THREE.MeshStandardMaterial).roughness > 0.9);
  assert.ok(!wantsFigure(200, 1.3) && !wantsFigure(40, 0.3) && wantsFigure(1000, 3) && wantsFigure(300, 3.4)); // by itself beside a large motor only
});
test('the figure has a button in the studio and one on the range, both say their state, and it goes before a firing', () => {
  const page = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'), code = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'), all = [...page.matchAll(/<button[^>]*data-person[^>]*>/g)].map((m) => m[0]); assert.equal(all.length, 2); for (const b of all) assert.ok(/title="Person: [^"]*1\.75 m/.test(b) && /aria-pressed="false"/.test(b) && /data-icon="person"/.test(b));
  assert.match(code, /!\(mode === 'range' && firing\)/); assert.match(readFileSync(new URL('../src/game/icons.ts', import.meta.url), 'utf8'), /\n {2}person: '/);
  // It steps aside for the views close to one end, and the status bar then has no person to name: it asks the studio whether the figure is there
  const close = /&& !\/(\^studio[^/]*)\/\.test\(seat\), s =/.exec(code); assert.ok(close, 'the views without the figure'); const shut = new RegExp(close[1]), views = [...page.matchAll(/data-view="(studio\.[a-z]+)"/g)].map((q) => q[1]);
  assert.deepEqual([...new Set(views)].filter((v) => shut.test(v)).sort(), ['studio.dome', 'studio.joint', 'studio.nozzle']); assert.ok(views.includes('studio.iso') && views.includes('studio.side')); assert.match(code, /!!yard && !!range\.person : studio\.person;/);
});

test('the grid under the motor has lines that can be counted, at every size', () => {
  for (const D of SIZES) for (const L of [1, 4.5, 10]) { const d = writeSize(like(D), 'grainLength', L * D), o = overall(d), fit = Math.min(1253 / o.length, 500 / o.dia), g = gridFor(fit), apart = (g / 1000) * fit; assert.ok(apart >= 0.03 && apart <= 0.31, `${D} × ${L * D} mm: a line each ${g} mm is ${apart.toFixed(3)} apart in a picture of 1.5`); if (D >= 100 && D <= 200) assert.equal(g, 100); }
});

test('the insulation at the ends can be as thick as it is where nobody has set it: twice that beside the charge', () => {
  for (const D of [40, 52, 63, 79, 80, 200, 1000]) { const thick = writeSize(writeSize(SANDBOX, 'caseOd', D), 'insulation', 1e3), { endInsulation: _, ...d } = thick, [, most] = rangeOf(field('endInsulation', d), d); assert.ok(getField(d, 'endInsulation') <= most + 1e-9, `${D} mm: ${getField(d, 'endInsulation')} of at most ${most}`); }
});
