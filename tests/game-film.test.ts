// The film that "Play the plan" shows (src/lib/game/film.ts, src/game/hall/film/): it tells every plan that the game allows, its scenes on the stage show the player's own motor from raw to finished in every
// size, nothing in it is lost or jumps to nowhere, what it borrows it gives back as it was, and it says nothing of how a charge is made.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
// screens and labels are drawn on canvases: here they are drawn on nothing
{ const pen: unknown = new Proxy(() => pen, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 0 : pen), set: () => true, apply: () => pen }), g = globalThis as Record<string, unknown>; g.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen, style: {} }), fonts: { load: async () => [], check: () => true } }; g.matchMedia ??= () => ({ matches: false }); g.Path2D ??= class { arc() { /* nothing is drawn */ } }; }
const { ACTS } = await import('../src/game/hall/film/index.ts'), { makeMaterials } = await import('../src/game/materials.ts'), { makeSurface } = await import('../src/game/hall/surface.ts'), { makeWork } = await import('../src/game/hall/work.ts'), { buildMotor, sectionOf } = await import('../src/game/geometry.ts'), { apart } = await import('../src/game/hall/film/assembly.ts');
import type { Act, Set3 } from '../src/game/hall/film/stage.ts';
import type { Shop } from '../src/game/hall/station.ts';
import type { Motor } from '../src/game/geometry.ts';
import { SANDBOX, burnBackOf, choose, randomDesign, setField, type ChoiceKey } from '../src/lib/game/contract.ts';
import { FILM, between, filmAt, filmLasts, filmOf, lookAt, onceAt, portSays, rowOf, type ActKey } from '../src/lib/game/film.ts';
import type { Front } from '../src/lib/game/front.ts';
import { FILM_CUES, filmCue, hearFilm } from '../src/lib/game/filmcues.ts';
import { ROUTES, looksFor, makeOf, setMake, waysOf, type Make } from '../src/lib/game/make.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { atOnce } from '../src/game/steps.ts';
import { barStation } from '../src/game/hall/cut.ts';

const mat = (m: string, d = SANDBOX) => choose(d, 'caseMat' as ChoiceKey, m), box = termsOf(12), planned = (d: MotorDesign, n = 12) => planOf(d, burnBackOf(d), { ...box, ...termsOf(n) });
const wide = (d: MotorDesign, od: number) => setField(d, 'caseOd', od, true), dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Every route with every inspection, with and without the tests, and the three joints. */
const routes = ['d6ac', 'aluminium', 'carbon', 'maraging', 'titanium'].flatMap((m) => waysOf(wide(mat(m), m === 'maraging' ? 150 : 320)).flatMap((route) => looksFor(route).map((look, i): MotorDesign => ({ ...setMake(wide(mat(m), m === 'maraging' ? 150 : 320), { route, look, proof: i % 2 ? 1.25 : 0, charge: (['none', 'bore', 'xray', 'both'] as const)[i % 4], hip: route === 'lpbf' && i % 2 === 0 } as Partial<Make>), joint: (['flange', 'thread', 'pins'] as const)[i % 3] }))));
const fronts: [string, MotorDesign][] = ([{ kind: 'flat' }, { kind: 'ring' }, { kind: 'bolts', lid: 'dished' }, { kind: 'thread' }, { kind: 'pins', ring: 'in' }] as Front[]).map((front) => [`front: ${Object.values(front).join(' ')}`, { ...mat('d6ac'), front }]);
const strange = Array.from({ length: 24 }, (_, i) => randomDesign(dice(11 + 37 * i)));

test('every plan has its film: whole days, a minute at most, plain words, and a scene for each choice', () => {
  const seen = new Set<string>(); let shortest = 1e9, longest = 0;
  for (const d of [...routes, ...strange]) for (const n of [1, 12, 200]) {
    const p = planned(d, n), was = JSON.stringify(p), f = filmOf(p, d), m = makeOf(d), long = filmLasts(f), say = `${m.route} ${d.caseOd} mm × ${n}`; shortest = Math.min(shortest, long); longest = Math.max(longest, long); assert.equal(JSON.stringify(p), was, 'the film changes nothing'); seen.add(m.route);
    assert.ok(long > 38 && long <= FILM.most + 1e-6, `${say}: ${long} s`); assert.equal(f[0].from, 0); assert.ok(Math.abs(f.at(-1)!.to - p.days) < 1e-6, say); f.forEach((s, i) => { assert.ok(s.to >= s.from && (!i || Math.abs(s.from - f[i - 1].to) < 1e-9), `${say}: the calendar runs on in ${s.name}`); assert.ok(s.secs >= FILM.least, s.name); assert.ok((s.act === null) !== (s.station === null), `${s.name} is in one place`); if (s.act) assert.ok(s.act in ACTS, s.act);
      assert.ok(s.say.length > 20 && s.say.length < 190 && !/undefined|NaN|\bnull\b|  /.test(s.say) && /[.]$/.test(s.say.trim()), `${say}: “${s.say}”`); assert.ok(s.short.length <= 12 && s.name.length <= 34, s.name); assert.ok(s.views[0][0] === 0 && s.views.every(([a], j) => a >= 0 && a <= 1 && (!j || a > s.views[j - 1][0])), s.name); s.beats.forEach(([a, c], j) => { assert.ok(c in FILM_CUES && a >= 0 && a <= 1 && (!j || a >= s.beats[j - 1][0]), `${s.name}: ${c}`); }); });
    const keys = f.map((s) => s.key); assert.equal(new Set(keys).size, keys.length, `${say}: ${keys}`); for (const k of ['draw', 'stock', 'case', 'line', 'cast', 'closure', 'nozzle', 'parts', 'papers']) assert.ok(keys.includes(k) || (k === 'cast' && keys.includes('load')), `${say}: ${k} is not in ${keys}`); assert.equal(keys.at(-1), 'papers'); assert.equal(f.some((s) => s.step === 'look'), m.look !== 'none'); assert.equal(f.some((s) => s.step === 'proof'), !!m.proof); assert.equal(f.some((s) => s.act === 'press'), !!m.hip, say);
    for (const s of f) assert.equal(s.act === 'charge', s.away, s.name); assert.ok(portSays(d).length > 5);
  }
  assert.deepEqual([...seen].sort(), Object.keys(ROUTES).sort(), 'all routes are told'); assert.ok(longest > 55 && shortest >= 40, `${shortest} … ${longest} s`);
});

test('the film can be stopped at any moment, and says where it is', () => {
  const d = routes[0], f = filmOf(planned(d), d), end = filmLasts(f); let i = 0; for (let t = 0; t <= end; t += 0.05) { const a = filmAt(f, t); assert.ok(a.i >= i && a.i - i <= 1 && a.part >= 0 && a.part <= 1); i = a.i; } assert.equal(i, f.length - 1); for (const [n, s] of f.entries()) assert.deepEqual([filmAt(f, s.at).i, filmAt(f, s.at).part], [n, 0], 'a jump goes to the beginning of a scene'); assert.equal(filmAt(f, 1e9).part, 1); assert.equal(filmAt(f, -3).i, 0);
  for (const key of ['store', 'bench', 'gate'] as const) assert.ok(onceAt(key, false, d)!.act); assert.equal(onceAt('weld', false, d), null, 'the welder shows its step by itself'); assert.equal(onceAt('bench', true, d), null);
});

test('the camera goes from one look to the next without a jump, and stays outside of what it looks at', () => {
  const views = [[0, 'near'], [0.2, 'near'], [0.5, 'close'], [1, 'screen']] as const; assert.deepEqual(lookAt(views, 0.1), { a: 'near', b: 'near', k: lookAt(views, 0.1).k }); assert.equal(lookAt(views, 0.5).a, 'close'); assert.deepEqual([lookAt(views, 1).a, lookAt(views, 1).k], ['screen', 0]); assert.equal(lookAt([[0, 'near']], 0.7).k, 0);
  const a = [[4, 2, 5], [0, 1, 1], [0, 30]] as const, b = [[-0.6, 1.6, 1.9], [-0.1, 1.2, 1.1], [0, 30]] as const; assert.deepEqual(between(a, b, 0)[0], [...a[0]]); assert.deepEqual(between(a, b, 1)[0], [...b[0]]); let was = between(a, b, 0); const r = (p: number[][]) => Math.hypot(...p[0].map((v, i) => v - p[1][i])); for (let k = 0.02; k < 1; k += 0.02) { const c = between(a, b, k); assert.ok(c.flat().every(Number.isFinite)); assert.ok(Math.hypot(...c[0].map((v, i) => v - was[0][i])) < 0.35, 'no jump'); assert.ok(r(c) >= Math.min(r(a as never), r(b as never)) - 1e-9 && r(c) <= Math.max(r(a as never), r(b as never)) + 1e-9); was = c; }
});

test('the finished motors of a batch stand side by side, no two in one place, and as many as there is room for', () => {
  for (const [long, R] of [[0.2, 0.02], [1.3, 0.1], [3, 0.3], [8, 0.5]]) for (const n of [1, 2, 3, 7, 12, 200]) for (const most of [5, 12]) { const q = rowOf(n, long, R, { deep: 3.4, wide: 8 }, most); assert.equal(q.at.length, q.shown); assert.ok(q.shown >= 1 && q.shown <= Math.min(n, most), `${n}: ${q.shown}`); assert.deepEqual(q.at[0], [0, 0]); if (long < 3 && n >= most) assert.equal(q.shown, most); q.at.forEach(([x, z], i) => { assert.ok(z <= 0 && z >= -3.4 - 1e-9 && Math.abs(x) <= 4 + 1e-9, `${x} ${z}`); q.at.forEach(([u, v], j) => { if (j > i) assert.ok(Math.abs(x - u) >= long || Math.abs(z - v) >= 2 * R, `${n} × ${long}: ${i} stands in ${j}`); }); }); }
});

// ---- the scenes on the stage, with the real shapes ----
const materials = makeMaterials(), surface = makeSurface();
const setOf = (real: MotorDesign, qty = 3, low = false): Set3 => { const d: MotorDesign = { ...real, paint: undefined, name: '' }, work = makeWork(materials, surface, d), q = { surface, work, world: new THREE.Group(), room: 9, dim: 1, closed: false, lamp: { at: new THREE.Vector3(), color: new THREE.Color(), power: 0 }, screen() { /* nothing is drawn */ } } as unknown as Shop; let cut: Motor | null = null; return { q, d, real, qty, low, materials, cut: () => (cut ??= buildMotor(d, work.M, sectionOf(d), 72)), all: () => work.motor() }; };
const SIZES: [string, MotorDesign][] = [['the first motor', mat('d6ac')], ['40 mm', { ...wide(mat('aluminium'), 40), joint: 'thread' }], ['1,000 mm', setMake(wide(mat('d6ac'), 1000), { route: 'weld' })], ['printed, pins', { ...setMake(wide(mat('maraging'), 150), { route: 'lpbf', hip: true }), joint: 'pins', name: 'Plover' }], ['deposited', setMake(wide(mat('titanium'), 400), { route: 'waam' })], ['wound, three pieces', { ...mat('carbon'), segments: 3, ends: 2 }], ['four nozzles', { ...SANDBOX, nozzles: 4 }], ['bell, blast tube', { ...SANDBOX, contour: 0.8, tubeL: 1, tubeA: 2 }], ['two ports', { ...SANDBOX, rear: { port: { kind: 'circular', d: 60 }, share: 0.4 } }], ['no port', { ...SANDBOX, port: { kind: 'end' } }], ['sticks', randomSticks()], ['long', { ...SANDBOX, grainLength: 4000 }], ...fronts];
function randomSticks(): MotorDesign { for (let i = 0; i < 400; i++) { const d = randomDesign(dice(5 + 13 * i)); if (d.port.kind === 'sticks' || d.port.kind === 'rod') return d; } return SANDBOX; }
const numbers = (o: THREE.Object3D) => { o.updateMatrixWorld(true); const out: number[] = []; o.traverse((m) => { out.push(...m.matrixWorld.elements); const i = m as THREE.InstancedMesh; if (i.isInstancedMesh) out.push(...i.instanceMatrix.array); }); return out; };
const boxOf = (o: THREE.Object3D) => { const b = new THREE.Box3(), one = new THREE.Box3(); o.updateMatrixWorld(true); o.traverseVisible((x) => { const m = x as THREE.Mesh; if (!m.isMesh || (m.material as THREE.ShaderMaterial).isShaderMaterial) return; const i = m as THREE.InstancedMesh; if (i.isInstancedMesh) i.computeBoundingBox(); else m.geometry.computeBoundingBox(); one.copy(i.isInstancedMesh ? i.boundingBox! : m.geometry.boundingBox!).applyMatrix4(m.matrixWorld); b.union(one); }); return b; };
const parked = (m: Motor) => Object.values(m.parts).every((p) => p.visible && p.position.length() < 1e-9 && Math.abs(p.rotation.x) < 1e-9) && !m.group.parent;

test('each scene on the stage shows the player’s own motor from its beginning to its end, in every size and shape', () => {
  for (const [name, d] of SIZES) { const s = setOf(d), route = makeOf(d).route, home = numbers(s.all().group); for (const key of Object.keys(ACTS) as ActKey[]) { if ((key === 'roll' && route !== 'weld') || (key === 'print' && route !== 'lpbf')) continue;
    const say = `${key} of ${name}`, a: Act = atOnce(ACTS[key](s)); a.enter(); const seen = new Set<string>(); for (const p of [0, 0.25, 0.5, 0.75, 1]) { a.step(p, 3 + p); const n = numbers(a.group); assert.ok(n.every(Number.isFinite), `${say} at ${p}`); const v = a.near; for (const r of [v.x, v.y, v.z]) assert.ok(r.every(Number.isFinite) && r[1] >= r[0], `${say} at ${p}: ${JSON.stringify(v)}`); assert.ok(v.x[1] - v.x[0] > 0.05 && v.x[1] - v.x[0] < 26 && v.y[1] < 6.5 && v.y[0] > -0.6, `${say} at ${p}: ${JSON.stringify(v)}`); assert.ok(Number.isFinite(s.q.lamp.power) && s.q.lamp.power >= 0); seen.add(n.map((x) => x.toFixed(3)).join()); }
    if (!['drawing', 'charge', 'heat', 'press'].includes(key)) /* a drawing grows, and a furnace glows: nothing is moved */ assert.ok(seen.size >= 3, `${say}: something goes on in it`); const b = boxOf(a.group); assert.ok(b.min.y > -0.08 && b.max.y < 9.2, `${say} stands on the floor: ${b.min.y.toFixed(2)} … ${b.max.y.toFixed(2)}`); assert.ok(b.min.z > -5.6 && b.max.z < 4.6, `${say} stands in the aisle: ${b.min.z.toFixed(2)} … ${b.max.z.toFixed(2)}`);
    let tris = 0, calls = 0; a.group.traverseVisible((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; calls++; tris += (((m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3) * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1)); }); assert.ok(tris < 420000 && calls < 130, `${say}: ${Math.round(tris)} triangles in ${calls} draw calls`); a.hide(); a.dispose(); assert.equal(s.q.world.children.length, 0, `${say} takes away what it has put into the hall`); assert.equal(s.q.lamp.power, 0, say); assert.ok(parked(s.all()) && parked(s.cut()), `${say} gives the motor back as it was`); } const now = numbers(s.all().group); assert.ok(home.every((v, i) => Math.abs(v - now[i]) < 1e-6), `${name}: bolts and pins are where they were`); }
});

test('no design of the drawn orders breaks a scene', () => {
  for (const [i, d] of strange.entries()) { const s = setOf(d, 1 + 9 * i, i % 2 === 1); for (const key of ['drawing', 'stock', 'lining', 'charge', 'closure', 'nozzle', 'parts', 'joint', 'ready'] as const) { const say = `${key} of design ${i} (${makeOf(d).route}, ${d.caseOd} mm)`, a: Act = atOnce(ACTS[key](s)); a.enter(); for (const p of [0, 0.5, 1]) { a.step(p, 2); assert.ok(numbers(a.group).every(Number.isFinite), `${say} at ${p}`); const v = a.near; for (const r of [v.x, v.y, v.z]) assert.ok(r.every(Number.isFinite) && r[1] >= r[0] && Math.abs(r[0]) < 30 && Math.abs(r[1]) < 30, `${say} at ${p}: ${JSON.stringify(v)}`); } a.hide(); a.dispose(); } }
});

test('the lathe turns the outside and then opens the bore, and afterwards runs as it always did', () => {
  for (const [route, d] of [['bar', wide(mat('aluminium'), 40)], ['bar', mat('aluminium')], ['lpbf', wide(mat('maraging'), 150)], ['waam', wide(mat('titanium'), 400)]] as const) { const s = setOf(setMake(d, { route })), q = s.q, l = barStation(q); assert.equal(!!l.film, route !== 'waam', route); const at = (t: number) => { l.step(t, 2); return numbers(l.group).length + q.world.children.filter((o) => o.visible).length; }, before = at(3); if (l.film) for (const p of [0, 0.25, 0.48, 0.55, 0.75, 0.97, 1]) { l.film(p, 2); assert.ok(numbers(l.group).every(Number.isFinite), `${route} at ${p}`); assert.ok(l.close!.at().every(Number.isFinite)); }
    l.step(3, 2); const seen = (g: THREE.Object3D) => { let n = 0; g.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; }, now = seen(l.group), fresh = barStation(setOf(setMake(d, { route })).q); fresh.step(3, 2); assert.equal(now, seen(fresh.group), `${route}: nothing of the film is left on it`); assert.ok(before > 0); l.hide(); l.dispose(); fresh.dispose(); }
});

test('while a scene is built, the one before it keeps the motor as it shows it', () => {
  const s = setOf(SIZES[0][1]), order = ['lining', 'closure', 'nozzle', 'parts', 'joint', 'ready'] as const; let was: Act | null = null; for (const key of order) { const g = ACTS[key](s); let r = g.next(); const before = was && numbers(was.group), seen = was && boxOf(was.group); while (!r.done) r = g.next(); if (was) { assert.deepEqual(numbers(was.group), before, `${key} is built`); assert.ok(boxOf(was.group).equals(seen!), key); was.dispose(); } const a: Act = r.value as Act; a.enter(); a.step(0.3, 5); if (key !== 'closure') { let motor = false; a.group.traverseVisible((o) => { motor ||= o.name === 'closure' || o.name === 'case'; }); assert.ok(motor, `${key}: the motor is there`); } was = a; const never = atOnce(ACTS.parts(s)), mine = numbers(a.group); never.dispose(); assert.deepEqual(numbers(a.group), mine, `${key}: a scene that never came on takes nothing away`); } was!.dispose();
});

test('the parts float apart in the order in which they go in, and come home', () => {
  for (const [name, d] of SIZES) { const s = setOf(d), m = s.cut(), q = m.spans(0), { off, x0, x1 } = apart(q, d.caseOd / 2000), order = (['throat', 'closure', 'cone'] as const).filter((k) => q[k]).map((k) => q[k]!.x0 + off[k]!); assert.ok(order.every((v, i) => !i || v > order[i - 1]), `${name}: ${order}`); assert.ok(x1 - x0 < 5.5 * (q.case!.x1 - q.case!.x0) + 8 * (d.caseOd / 1000), name); let before = q.case!.x0; for (const k of ['lid', 'lock', 'plug'] as const) if (q[k]) { assert.ok(q[k].x1 + off[k]! < before, `${name}: ${k}`); before = q[k].x0 + off[k]!; } assert.equal(before, x0, name); }
});

test('the same film twice is the same film, and on a phone it has fewer parts', () => {
  const count = (low: boolean) => { let n = 0; const s = setOf(SIZES[0][1], 40, low); for (const key of ['stock', 'closure', 'ready'] as const) { const a = atOnce(ACTS[key](s)); a.enter(); a.step(1, 5); a.group.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) n++; }); a.dispose(); } return n; }, still = () => { const s = setOf(SIZES[0][1]); return (Object.keys(ACTS) as ActKey[]).map((k) => { const a = atOnce(ACTS[k](s)); a.enter(); a.step(0.62, 5); const n = numbers(a.group); a.dispose(); return n; }); }; assert.deepEqual(still(), still()); assert.ok(count(true) < 0.6 * count(false), `${count(true)} and ${count(false)} meshes`);
});

test('a scene is built in steps, so that the film does not stop for it', () => {
  const s = setOf(SIZES[0][1]); for (const key of Object.keys(ACTS) as ActKey[]) { const g = ACTS[key](s); let n = 1; while (!g.next().done) n++; assert.ok(n >= 3, `${key}: ${n} steps`); }
});

test('the cues of the film do nothing until somebody listens', () => {
  const heard: string[] = []; filmCue('pen'); hearFilm((n) => heard.push(n)); filmCue('weld'); filmCue('done'); hearFilm(null); filmCue('tick'); assert.deepEqual(heard, ['weld', 'done']); for (const v of Object.values(FILM_CUES)) assert.ok(v.length > 30);
});

test('a newcomer understands every line: one short sentence, no trade words, no sizes, and the days stand beside the name', () => {
  const trade = /\b(insert|housing|closure|flange|bore|penetrant|borescope|ultrasonic|mandrel|yoke|torch bead|lathe|spindle|pores?|anneal\w*|HIP|isostatic|powder bed|deposit\w*|insulation|port|phenolic|graphite|alloy|D6AC|\d+ ?mm|MPa|peak|chamber|vessel|tool steel|MEOP)\b/i, all = new Map<string, string>();
  for (const d of [...routes, ...strange, ...fronts.map((v) => v[1])]) for (const n of [1, 8]) { const f = filmOf(planned(d, n), d); for (const s of f) { all.set(s.name, s.say); assert.ok(/^[A-Z][^.!?;:]*(: [^.!?;:]*)?\.$/.test(s.say) && s.say.length <= 60 /* one row on a phone */, `“${s.say}” ${s.say.length}`); assert.ok(!trade.test(`${s.name} ${s.say}`), `${s.name}: ${s.say}`); }
    for (const [i, s] of f.entries()) { const later = f.some((q, j) => j > i && q.step === s.step), shared = f.some((q, j) => j !== i && q.step === s.step); if (later) assert.equal(s.takes, '', s.name); else assert.match(s.takes, shared ? /^(\d+ days? in all|meanwhile)$/ : /^(\d+ days?|meanwhile)$/, s.name); if (s.takes === 'meanwhile') assert.ok(['closure', 'nozzle'].includes(s.step), `${s.name} is made beside the rest`); } }
  assert.ok(all.size >= 22, `${all.size} scenes with a line`);
});

test('of the charge the film shows only the result, and says where it is made', () => {
  const text = ['src/lib/game/film.ts', 'src/lib/game/filmcues.ts', 'src/game/hall/film/board.ts', 'src/game/hall/film/assembly.ts', 'src/game/hall/film/shaping.ts'].map((f) => readFileSync(f, 'utf8')).join('\n'); for (const w of [/\bmix(ing|er|ed)\b/i, /\bpour/i, /\bcur(e|ed|ing)\b/i, /\bmandrel\b(?=[^\n]*charge)/i, /\bvacuum/i, /\bbinder/i, /\boxidi[sz]er/i, /°C/]) assert.ok(!w.test(text), String(w));
  for (const d of [...routes.slice(0, 6), ...strange.slice(0, 6)]) { const c = filmOf(planned(d), d).filter((s) => s.act === 'charge'); assert.equal(c.length, 1); assert.equal(c[0].say, 'This is done in another building.'); assert.equal(c[0].station, null); }
});
