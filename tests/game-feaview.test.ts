// The picture of the solid model: which values its skin shows, what a colour means, and how the page gets the states of a firing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { bandOf, makeFeaMesh, MOST_BANDS } from '../src/game/feamesh.ts';
import { NAMES, STRAIN, aboutOf, amountOf, placeOf, says, scaleOf, spanOf } from '../src/game/feakey.ts';
import { makeSolidRun, type Course } from '../src/game/solidrun.ts';
import { mesher } from '../src/lib/game/fem.ts';
import { SHOWS, SURE, UNTOLD, cornersOf, makeDesk, shotOf, type Answer, type Shot } from '../src/game/soliddesk.ts';
import { alongFiring, atPressure, solidModel, type Show } from '../src/lib/game/plastic.ts';
import { fire, LOOK_MOTOR, strengths, type MotorDesign } from '../src/lib/game/motor.ts';
import { spreadMetal } from '../src/lib/game/heat.ts';
import { hotWall } from '../src/lib/game/hotwall.ts';
import { realShare } from '../src/lib/game/make.ts';
import { whyLost } from '../src/game/whylost.ts';

/** A tube of 4 × 3 elements, its bore at 50 and its wall as thick as asked. */
const tube = (wall: number) => { const { mesh, block } = mesher(); block(0, [0, 0.25, 0.5, 0.75, 1], 3, (u, v) => [100 * u, 50 + wall * v], () => [0, 0]); return { mesh, drawn: { el: mesh.el, x: mesh.x, r: mesh.r, unit: 0.001, region: mesh.group } }; };
const vecs = (f: ReturnType<typeof makeFeaMesh>) => { const g = (f.group.children[0] as THREE.Mesh).geometry, p = g.attributes.position.array as Float32Array, v = g.attributes.aV.array as Float32Array, k = g.attributes.aK.array as Float32Array; return Array.from(k, (kind, i) => ({ x: p[3 * i], r: Math.hypot(p[3 * i + 1], p[3 * i + 2]), a: v[3 * i], b: v[3 * i + 1], ok: v[3 * i + 2], kind })); };

test('the skin of a thin wall shows the highest value through it, and that of a thick part its own', () => {
  for (const [wall, thin] of [[2, true], [30, false]] as const) { const { mesh, drawn } = tube(wall), f = makeFeaMesh(); f.build(drawn, { from: Math.PI, to: 2 * Math.PI }, 10); const v = Float64Array.from(mesh.el, (n) => mesh.r[n]); f.paint(v); // the value is the radius, so the highest is at the outside
    const bore = vecs(f).filter((q) => q.kind === 0 && Math.abs(q.r - 0.05) < 1e-6 && q.x > 0.001 && q.x < 0.099); assert.ok(bore.length > 20); for (const q of bore) assert.ok(Math.abs(q.a - (thin ? 50 + wall : 50)) < 1e-4, `${wall} mm: ${q.a}`); f.dispose(); }
});
test('a cut face shows every element with its own values, and a whole motor has no cut face', () => {
  const { mesh, drawn } = tube(2), f = makeFeaMesh(); f.build(drawn, { from: Math.PI, to: 2 * Math.PI }, 10); const v = Float64Array.from(mesh.el, (_, i) => i); f.paint(v); const cut = vecs(f).filter((q) => q.kind === 1); assert.equal(cut.length, 2 * v.length); cut.forEach((q, i) => assert.equal(q.a, i % v.length)); f.build(drawn, { from: 0, to: 2 * Math.PI }, 10); assert.equal(vecs(f).filter((q) => q.kind === 1).length, 0);
});
test('what has no value is marked as such, and is never shown as zero', () => {
  const { mesh, drawn } = tube(2), f = makeFeaMesh(); f.build(drawn, { from: Math.PI, to: 2 * Math.PI }, 10); f.paint(new Float64Array(mesh.el.length).fill(NaN)); assert.ok(vecs(f).every((q) => q.ok === 0)); f.paint(new Float64Array(mesh.el.length)); assert.ok(vecs(f).every((q) => q.ok === 1 && q.a === 0));
});
test('two moments lie side by side in the picture, for the card to mix', () => { const { mesh, drawn } = tube(2), f = makeFeaMesh(); f.build(drawn, { from: Math.PI, to: 2 * Math.PI }, 10); f.paint(new Float64Array(mesh.el.length).fill(100), new Float64Array(mesh.el.length).fill(300)); assert.ok(vecs(f).every((q) => q.a === 100 && q.b === 300)); });
test('the skin is closed: every free edge has a neighbour at both ends, and the wall grows by as much as it is told', () => {
  const { mesh, drawn } = tube(2), f = makeFeaMesh(); f.build(drawn, { from: Math.PI, to: 2 * Math.PI }, 10); const U = Float64Array.from({ length: 2 * mesh.x.length }, (_, i) => (i % 2 ? 0.1 : 0)); f.move(U, 10); const r = vecs(f).map((q) => q.r); assert.ok(Math.abs(Math.max(...r) - 0.053) < 1e-6 && Math.abs(Math.min(...r) - 0.051) < 1e-6);
});

test('a scale holds all of its values in round steps, and that of the strain and of the limit is the same for every motor', () => {
  for (const q of Object.keys(NAMES) as Show[]) for (const [a, b] of [[0, 0], [-300, 1250], [20, 640], [0, 0.4], [18, 21]] as [number, number][]) { const s = scaleOf(q, [a, b]); assert.ok(s.edges.length >= 2 && s.edges.length <= MOST_BANDS + 1, `${q} ${a} ${b}: ${s.edges.length}`); for (let i = 1; i < s.edges.length; i++) assert.ok(s.edges[i] > s.edges[i - 1]); if (q !== 'plastic' && q !== 'use') assert.ok(s.edges[0] <= a + 1e-9 && s.edges.at(-1)! >= b - 1e-9, `${q} ${a} ${b}`); }
  assert.deepEqual(scaleOf('plastic', [0, 1]), scaleOf('plastic', [0, 1e-3])); assert.equal(scaleOf('use', [0, 9]).edges.at(-1), 1);
});
test('the strain only gets darker, so it can be read without colours', () => { const n = STRAIN.length - 1, light = Array.from({ length: n }, (_, i) => { const [r, g, b] = bandOf(i, n, true).map((v) => ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }); for (let i = 1; i < n; i++) assert.ok(light[i] < light[i - 1] * 0.9, `${i}: ${light}`); });
test('values are said with their units, and no strain is not a small one', () => {
  assert.equal(amountOf('plastic', 0), 'none'); assert.equal(amountOf('plastic', 5e-5), 'under 0.01%'); assert.equal(amountOf('plastic', 0.0042), '0.42%'); assert.equal(amountOf('use', 0.934), '93%'); assert.equal(amountOf('hoop', -120), '−120 MPa'); assert.equal(amountOf('plastic', NaN), '–'); for (const q of Object.keys(NAMES) as Show[]) for (const w of [true, false]) assert.ok(says(q, w).length < 125 && says(q, w).endsWith('.'), says(q, w));
});

test('the scales carry the names that analysis software and the site use, the Guide has them, and no word of the views says that a part cracks', () => {
  assert.equal(NAMES.vm, 'Von Mises stress'); assert.equal(NAMES.plastic, 'Equivalent plastic strain'); assert.equal(NAMES.principal, 'Largest principal stress'); const guide = readFileSync(new URL('../src/lib/game/glossary.ts', import.meta.url), 'utf8'); for (const w of ['Plastic strain', 'Yield strength', 'Von Mises stress', 'Residual stress', 'Largest principal stress']) assert.ok(guide.includes(`name: '${w}'`), w);
  for (const q of Object.keys(NAMES) as Show[]) for (const fibre of [true, false]) assert.ok(!/crack|break|burst/i.test(says(q, fibre)), q);
});
test('without a worker the page works out a firing in slices, in the order of time, and keeps it', async () => {
  const f = fire(LOOK_MOTOR, { tempC: 20 }); let c: Course, calls = 0, longest = 0; const run = makeSolidRun(() => calls++); c = run.of(LOOK_MOTOR, f); assert.ok(!c.done && !c.shots.length); const until = Date.now() + 100000; let was = Date.now(); while (!c.done && Date.now() < until) { await new Promise((go) => setTimeout(go, 5)); longest = Math.max(longest, Date.now() - was); was = Date.now(); }
  assert.ok(c.done && !c.none, `not ready: ${c.share}`); assert.ok(calls > 3); assert.equal(run.of(LOOK_MOTOR, f), c, 'worked out twice'); const metal = spreadMetal.get(f)!; assert.ok(metal.peak > 60 && metal.peak < 400, 'and the sensor T6 has its temperature from it'); for (let i = 1; i < c.shots.length; i++) assert.ok(c.shots[i].t >= c.shots[i - 1].t); const [a, b] = spanOf(c.shots, 'vm'); assert.ok(a >= 0 && b > 300);
  const body = c.body!, whole = (s: Shot) => { for (const q of SHOWS) { assert.equal(s.v[q].length, body.el.length); const p = s.top[q]; if (!p) continue; assert.ok(Math.abs(s.v[q][p.at] - p.value) <= 1e-6 * Math.abs(p.value) + 1e-9, `${q} ${s.t}`); assert.ok(placeOf(p).length > 4); } for (let i = 0; i < body.el.length; i++) assert.equal(Number.isNaN(s.v.plastic[i]), body.regions[body.region[i >> 3]].kind !== 'metal'); }; for (const s of [c.shots[0], c.shots[9], c.shots.at(-1)!]) whole(s); assert.ok(c.shots.some((s) => s.metal && s.metal.value > 300)); for (const s of c.shots) { assert.ok(s.tube <= s.begun, 'the yield strength comes after the first yield'); if (s.shell) assert.notEqual(body.regions[body.region[s.shell.at >> 3]].part, 'nozzle'); if (s.nozzle) assert.equal(body.regions[body.region[s.nozzle.at >> 3]].part, 'nozzle'); } assert.equal(c.shots.at(-1)!.when, 'cold'); assert.ok(longest < 1500, `the page stood still for ${longest} ms`);
});
test('behind a cone that insulates nothing the picture says that the closure has yielded, and no number of its strain', () => {
  const d = { ...LOOK_MOTOR, coneMat: 'block' } as MotorDesign, m = solidModel(d)!, g = alongFiring(m, fire(d, { tempC: 20 }), { count: 8 }); let r = g.next(); while (!r.done) r = g.next(); const shots = r.value.map((s) => shotOf(m, s)), shut = (i: number) => m.regions[m.region[i >> 3]].part === 'closure'; let yielded = 0;
  for (const s of shots) { const told = new Set([...s.v.plastic].filter((v, i) => shut(i) && v >= SURE).map((v) => +v.toFixed(6))); assert.ok(told.size < 2 && [...told].every((v) => v === UNTOLD)); assert.equal(!!s.kept?.over, told.size > 0); assert.equal(!!s.top.plastic?.over, told.size > 0); if (told.size) { yielded++; assert.equal(s.kept!.region, 'aft closure'); } assert.ok(!s.large, 'the strain of the closure never counts as large'); } assert.ok(yielded > 3, String(yielded));
  const s = alongFiring(solidModel(LOOK_MOTOR)!, fire(LOOK_MOTOR, { tempC: 20 }), { count: 4 }); let q = s.next(); while (!q.done) q = s.next(); assert.ok(q.value.every((v) => !shotOf(solidModel(LOOK_MOTOR)!, v).kept?.over)); const press = atPressure(m, 2 * m.rule.p); assert.ok(!shotOf(m, press).kept?.over, 'a cold pressure test has its numbers');
});
test('a stack of washers gets no share of its strength, the highest value in a nozzle never stands on a corner of the mesh, and a metal insert can stretch for good', async () => {
  const seen = async (d: typeof LOOK_MOTOR) => { const said: Answer[] = [], desk = makeDesk((a) => said.push(a), 1e9); await desk({ n: 1, do: 'body', d }); const m = solidModel(d)!, g = alongFiring(m, fire(d, { tempC: 20 }), { count: 4 }); let r = g.next(); while (!r.done) r = g.next(); const body = (said.find((a) => a.say === 'body') as Extract<Answer, { say: 'body' }>).body, part = (name: string) => body.regions.findIndex((q) => q.name === name); return { body, part, shots: r.value.map((s) => shotOf(m, s)) }; };
  const none = (s: Shot, body: { region: ArrayLike<number> }, g: number) => s.v.use.every((v, i) => body.region[i >> 3] !== g || Number.isNaN(v)), pyro = await seen({ ...LOOK_MOTOR, insert: 'pyro' }); assert.match(pyro.body.mute!.why, /washers/); for (const s of pyro.shots) { assert.ok(none(s, pyro.body, pyro.part('throat insert'))); assert.ok(s.nozzle && s.nozzle.region !== 'throat insert'); }
  const block = await seen({ ...LOOK_MOTOR, coneMat: 'block' }), m = solidModel({ ...LOOK_MOTOR, coneMat: 'block' })!, corners = cornersOf(m); assert.equal(block.body.mute, null); assert.ok(block.shots.every((s) => s.nozzle)); let n = 0; for (const c of corners) n += c; assert.ok(n > 4 && n < 0.25 * m.region.filter((g) => m.regions[g].part === 'nozzle').length, `${n} elements at corners`); assert.ok(corners.every((c, e) => !c || m.regions[m.region[e]].part === 'nozzle'));
  for (const s of block.shots) for (const t of [s.nozzle, s.top.use, s.top.vm, s.top.principal, s.top.plastic]) assert.ok(!t || !corners[t.at >> 3], 'the highest value stands on a corner'); // and yet the corner keeps its colour
  assert.ok(block.shots.at(-1)!.v.use.some((v, i) => corners[i >> 3] && Number.isFinite(v)));
  const metal = await seen({ ...LOOK_MOTOR, insert: 'tungsten' }), g = metal.part('throat insert'); assert.equal(metal.body.mute, null); assert.equal(metal.body.regions[g].kind, 'metal'); assert.ok(metal.shots.every((s) => s.v.plastic.every((v, i) => metal.body.region[i >> 3] !== g || v >= 0)));
  const about = aboutOf(metal.body).join(' '); for (const w of ['bolts', 'thread', 'insulation', 'charge', 'O-ring']) assert.ok(about.includes(w), w); assert.ok(metal.body.rule.p > 0);
});
test('a firing that is no longer looked at is dropped, and begun anew when it is asked for again', async () => { const f = fire(LOOK_MOTOR, { tempC: 10 }), run = makeSolidRun(() => {}), a = run.of(LOOK_MOTOR, f); run.stop(); const n = a.shots.length; await new Promise((go) => setTimeout(go, 60)); assert.equal(a.shots.length, n); assert.notEqual(run.of(LOOK_MOTOR, f), a); run.stop(); });

const lastOf = (d: MotorDesign, f: ReturnType<typeof fire>, built?: { wall: number; strength: number }) => { const m = solidModel(d, built)!, g = alongFiring(m, f, { count: 6 }); let r = g.next(); while (!r.done) r = g.next(); return shotOf(m, r.value.at(-1)!); };
const NARROW: MotorDesign = { ...LOOK_MOTOR, throatD: 33 }, REAL = { rate: 1, area: 1, throat: 1, wall: 1, strength: realShare('d6ac', 'weld') / NARROW.jointEff };
test('a motor lost at the limit of its drawing says what the allowance is, and how much more the metal holds', () => {
  const f = fire(NARROW, { tempC: 20 }), s = lastOf(NARROW, f); assert.ok(f.burst && f.weakest === 'case' && s.tube < 0.5); const said = whyLost({ d: NARROW, f }, s.tube > 0.5); assert.match(said, /design limit, which counts the seam for 90%\. The metal itself would hold about 11% more\.$/); assert.ok(Math.abs(strengths(NARROW, REAL).case / f.burst.p - 1.11) < 0.005); assert.match(whyLost({ d: { ...NARROW, dome: 0.4 }, f: fire({ ...NARROW, dome: 0.4 }, { tempC: 20 }) }, false), /11% more/);
});
test('a motor from the shop has no allowance: its flaw is named, and where its tube has yielded the picture says enough', () => {
  const c = { tempC: 20, built: REAL }, weak = fire(NARROW, { ...c, weldFlaw: 0.35 }), s = lastOf(NARROW, weak, REAL); assert.ok(weak.burst && s.tube < 0.5); assert.equal(whyLost({ d: NARROW, f: weak, built: REAL, flaw: 0.35 }, false), 'The flaw is not in this picture: it broke the case before the tube yielded.');
  const d = { ...NARROW, throatD: 31 }, sound = fire(d, c), t = lastOf(d, sound, REAL); assert.ok(sound.burst && t.tube > 0.5, `${t.tube}`); assert.equal(whyLost({ d, f: sound, built: REAL }, true), ''); assert.match(whyLost({ d: NARROW, f: fire(NARROW, { tempC: 20, weldFlaw: 0.3 }), flaw: 0.3 }, false), /^The flaw is not in this picture.*also counts the seam for 90%\.$/);
});
test('a motor lost at its closure names the part that the model does not have', () => {
  for (const [more, word] of [[{ joint: 'flange', bolts: { n: 12, size: 8, cls: '10.9' } }, 'bolts'], [{ joint: 'pins', pins: { n: 6, size: 6 } }, 'pins']] as [Partial<MotorDesign>, string][]) { const d = { ...NARROW, ...more } as MotorDesign, f = fire(d, { tempC: 20 }); assert.ok(f.burst && f.weakest === 'closure', word); assert.match(whyLost({ d, f }, false), new RegExp(`^The ${word} of the aft closure gave way, not the case\\. They are not bodies`)); }
  const d = { ...NARROW, joint: 'thread' } as MotorDesign, f = { ...fire(d, { tempC: 20 }), weakest: 'closure' as const }; assert.match(whyLost({ d, f }, false), /^The thread of .* It is no body/);
});
test('a motor lost to heat says where and when, and one that held says nothing', () => {
  const d = { ...LOOK_MOTOR, throatD: 38, insulation: 0.5 }, f = fire(d, { tempC: 20 }), hot = hotWall(d, f, 0, 200).lost; assert.equal(f.burst, null); assert.equal(hot?.how, 'through'); assert.match(whyLost({ d, f, hot }, false), /^The heat broke this case at \d+\.\d s: (at its ends|behind the charge) it was at \d+ °C, too weak for the pressure there\./); assert.equal(whyLost({ d: LOOK_MOTOR, f: fire(LOOK_MOTOR, { tempC: 20 }) }, false), '');
});
test('a motor that bursts at the first moment has its state under that pressure', () => { const f = fire(NARROW, { tempC: 20, weldFlaw: 0.7 }); assert.equal(f.frames.length, 1); const s = lastOf(NARROW, f); assert.ok(s.p > 0.95 * f.burst!.p && s.metal!.value > 100); });

test('both places have the two views in their lists, and nothing that scores reads them', () => {
  const page = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'), at = (id: string) => { const i = page.indexOf(`id="${id}"`); return page.slice(i, page.indexOf('</select>', i)); }; for (const [id, vs] of [['v-studio', ['stress', 'strain']], ['v-range', ['fea-stress', 'fea-plastic']]] as const) for (const v of vs) assert.ok(at(id).includes(`value="${v}"`), v);
  for (const f of ['contract', 'score', 'motor', 'make', 'burstfirst', 'lot', 'league']) assert.ok(!/plastic\.ts/.test(readFileSync(new URL(`../src/lib/game/${f}.ts`, import.meta.url), 'utf8')), f);
});
