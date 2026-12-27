// What stands round the test stand and moves there (src/game/props/, lib/game/props.ts), the four machines in the corners of the hall, and its crane: nothing is in the way of a camera, the motor or the
// jet, the small things go on Low and on phones, everything comes when it should and only then, and whatever happens twice looks the same twice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
// the labels and the screens of the machines are drawn on canvases: here they are drawn on nothing
{ const pen: unknown = new Proxy(() => pen, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : pen), set: () => true, apply: () => pen }); (globalThis as Record<string, unknown>).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen, style: {} }) }; }
const { makeProps } = await import('../src/game/props/round.ts'), { CUES, hearProps } = await import('../src/game/props/cue.ts'), { rangePlace } = await import('../src/game/camera.ts'), { CORNERS } = await import('../src/game/hall/corners.ts'), { makeCrane } = await import('../src/game/hall/crane.ts');
import { BEACON, FLAG, GATE, SIREN_AT, VAN, WALL, closedAt, lampAt, layoutOf, propBlocks, ticksOf, type Spot } from '../src/lib/game/props.ts';
import { CRANE, carrying, homeOf, hookAt, lastsOf, leaving, slewOf, strolling, type Leg } from '../src/lib/game/hallcrane.ts';
import { HALL, cornersOf, hallFor, spotOf, type CornerKey } from '../src/lib/game/hallplan.ts';
import { HOUSES } from '../src/lib/game/crew.ts';
import { nearer, siteFor } from '../src/lib/game/site.ts';
import type { Firing } from '../src/lib/game/motor.ts';
import type { Shop } from '../src/game/hall/station.ts';

const SIZES = [[40, 0.2], [75, 0.53], [200, 1.32], [200, 2.6], [400, 6], [700, 7], [1000, 9.5]] as const, spotOf_ = (D: number, long: number): Spot => { const site = siteFor(D, long); return { site, exit: site.head + long - 0.034, R: D / 2000 }; };
const meshes = (o: THREE.Object3D) => { const out: THREE.Mesh[] = []; o.updateMatrixWorld(true); o.traverseVisible((m) => { if ((m as THREE.Mesh).isMesh) out.push(m as THREE.Mesh); }); return out; };
const wind = { impulse: 9000, frames: { length: 100 }, burnTime: 4 } as unknown as Firing, exit = new THREE.Vector3(1.7, 1.25, 0);
/** One firing from the count to well after the burn, in steps of `dt`. Returns what was heard, with its time, and how things stood along the way. */
const fire = (p: ReturnType<typeof makeProps>, { calm = false, dt = 0.05, to = 40, end = 4, lost = false } = {}) => { const heard: [string, number][] = [], seen: { t: number; now: ReturnType<typeof makeProps>['now'] }[] = []; let t = 0; hearProps((n) => { heard.push([n, t]); }); p.again(); for (t = SIREN_AT - 1; t < to; t += dt) { p.step(dt, calm, { t, fired: true, end, lost }, wind, exit); seen.push({ t, now: { ...p.now } }); } hearProps(null); return { heard, seen }; };

test('nothing that is new stands between a camera and the motor, or in the way of the jet', () => {
  for (const [D, long] of SIZES) { const g = spotOf_(D, long), p = makeProps(new THREE.Scene()); p.place(g); p.world(0, 3, false); const all = meshes(p.root).filter((m) => !(m.material as THREE.Material).transparent), ray = new THREE.Raycaster(), k = Math.max(1, g.site.s), y = g.site.axis, dx = g.exit - 0.711, near = nearer(D), wide = Math.max(long, 1), eyes: { name: string; at: number[] }[] = [];
    for (const [W, H] of [[1600, 900], [5120, 1440], [390, 420]]) for (const v of ['range.wide', 'range.stand', 'range.far']) eyes.push({ name: `${v} ${W}`, at: [...rangePlace(v, { exit: { x: g.exit, y }, head: g.exit - long, R: g.R, K: k, near }, 34, W, H, { l: 0, r: 0, t: 0, b: 0 })![0]] });
    eyes.push({ name: 'motor', at: [g.exit - 0.46 * long, y + 0.2 * wide, 1.28 * wide] }, { name: 'close', at: [0.72 + dx - 1.07 * near, y + 0.36 * near, 2.3 * near] }, { name: 'down', at: [0.3 + dx + 7.9 * k, y - 0.3, 4 * k] });
    const marks: [string, THREE.Vector3][] = [0, 0.25, 0.5, 0.75, 1].map((u) => [`the motor at ${u}`, new THREE.Vector3(g.exit - long * (1 - u), y, 0)]); for (const u of [1, 2.5, 5, 9]) marks.push([`the jet at ${u}`, new THREE.Vector3(g.exit + u * k, y, 0)]);
    for (const e of eyes) for (const [name, m] of marks) { const from = new THREE.Vector3(...(e.at as [number, number, number])), way = m.clone().sub(from), far = way.length(); ray.set(from, way.normalize()); ray.far = far; const hit = ray.intersectObjects(all, false)[0]; assert.ok(!hit, `${D} × ${long}: from ${e.name} something hides ${name}, ${hit?.distance.toFixed(2)} of ${far.toFixed(2)} m away`); }
    for (const [x0, x1, z0, z1] of propBlocks(g)) assert.ok(z1 < 0 && x1 > x0 && z1 > z0, 'all of it stands behind the motor'); assert.ok(WALL.x - g.exit > 20, 'the wall stands where the jet has long ended');
    const beside = new THREE.Raycaster(new THREE.Vector3(g.exit + 0.1, y, 0), new THREE.Vector3(1, 0, 0), 0, 25); assert.equal(beside.intersectObjects(all, false).length, 0, 'the way of the jet is free'); }
});

test('the new things stand apart from each other, from the houses and from the stand', () => {
  for (const [D, long] of SIZES) { const g = spotOf_(D, long), all = propBlocks(g), hits = (a: readonly number[], b: readonly number[]) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2]; all.forEach((a, i) => all.forEach((b, j) => { if (j > i) assert.ok(!hits(a, b), `${D} × ${long}: thing ${i} stands in thing ${j}: ${a.map((v) => v.toFixed(2))} and ${b.map((v) => v.toFixed(2))}`); }));
    for (const [x, z, w, d] of HOUSES) for (const [i, a] of all.entries()) assert.ok(!hits(a, [x - w, x + w, z - d, z + d]), `${D} × ${long}: thing ${i} stands in the house at ${x}, ${z}`); for (const [i, a] of all.entries()) if (a[1] > g.site.face - g.site.block.long && a[0] < g.site.face) assert.ok(a[3] < -g.site.block.wide / 2, `${D} × ${long}: thing ${i} stands in the thrust block`); }
  assert.ok(FLAG.z < -20 && BEACON.z < -20 && VAN.z < -8, 'what is tall or bright stands far off');
});

test('what it costs: some triangles and a few draw calls, and next to nothing on Low and on a phone', () => {
  const p = makeProps(new THREE.Scene()); p.place(spotOf_(200, 1.32)); const cost = (l: number, phone: boolean) => { p.quality(l, phone); let tris = 0; for (const m of meshes(p.root)) { const g = m.geometry, n = g.index ? g.index.count : g.attributes.position.count; tris += Math.max(0, Math.min(n, g.drawRange.count)) / 3; } return { calls: p.calls, tris }; }, high = cost(2, false), low = cost(0, false), small = cost(3, true), ultra = cost(3, false);
  assert.deepEqual(high, ultra); assert.ok(high.calls <= 11 && high.tris < 36000, JSON.stringify(high)); for (const c of [low, small]) assert.ok(c.calls <= 5 && c.tris < 0.55 * high.tris, JSON.stringify({ c, high })); assert.ok(cost(1, false).tris < high.tris);
});

test('the range is shut from the siren until the people come out: the barrier is down before the ignition, the flag is up, the beacon turns', () => {
  const p = makeProps(new THREE.Scene()); p.place(spotOf_(200, 1.32)); p.world(0, 4, false); const { heard, seen } = fire(p), at = (t: number) => seen.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)).now, when = (n: string) => heard.filter(([k]) => k === n).map(([, t]) => t);
  assert.equal(at(SIREN_AT - 0.5).gate, 1); assert.equal(at(-0.1).gate, 0); assert.equal(at(-0.1).flag, 1); assert.ok(at(-0.1).beacon > 0.95); assert.equal(at(4 + 3.9).gate, 0); assert.equal(at(4 + 4 + GATE.secs + 0.2).gate, 1); assert.equal(at(12).flag, 0);
  assert.deepEqual([at(-6.5).lamp, at(-3).lamp, at(2).lamp, at(7.6).lamp, at(9).lamp], ['green', 'amber', 'red', 'amber', 'green']); for (const n of ['gate-down', 'flag-up', 'beacon-on', 'gate-shut', 'birds', 'gate-up', 'flag-down', 'beacon-off']) assert.equal(when(n).length, 1, `${n} is heard once`);
  assert.ok(Math.abs(when('gate-down')[0] - SIREN_AT) < 0.11); assert.ok(when('gate-shut')[0] < -2); assert.ok(when('birds')[0] >= 0 && when('birds')[0] < 0.11); const ticks = when('tick'); assert.ok(ticks.length > 12 && ticks[0] > 4 && ticks.at(-1)! < 4 + 28, `${ticks.length} ticks`); for (const [n] of heard) assert.ok(n in CUES);
  // the hot metal ticks less and less often
  for (const seed of [1, 77, 12345]) { const k = ticksOf(seed, 4), half = k.filter((t) => t < k.at(-1)! / 2).length; assert.ok(half > k.length / 2); assert.deepEqual(k, ticksOf(seed, 4)); } assert.notDeepEqual(ticksOf(1, 4), ticksOf(2, 4));
  assert.equal(closedAt({ t: 9, fired: true, end: 4, lost: true }), true); assert.equal(closedAt({ t: 9, fired: true, end: 4, lost: false }), false); assert.equal(closedAt({ t: -1e9, fired: false, end: 0, lost: false }), false); assert.equal(lampAt({ t: -1e9, fired: false, end: 0, lost: false }), 'green');
});

test('less movement: no birds, and the beacon only shines; and the same firing twice is the same, whatever the pace of the computer', () => {
  const made = () => { const p = makeProps(new THREE.Scene()); p.place(spotOf_(200, 1.32)); p.world(2, 4, false); return p; }, quiet = fire(made(), { calm: true }); assert.ok(!quiet.heard.some(([n]) => n === 'birds')); assert.ok(quiet.seen.every((s) => s.now.birds < 0));
  const a = fire(made()), b = fire(made()); assert.deepEqual(a, b); const slow = fire(made(), { dt: 0.1 }); assert.deepEqual(slow.heard.map(([n]) => n).filter((n) => n !== 'tick'), a.heard.map(([n]) => n).filter((n) => n !== 'tick'));
  const joined = made(); joined.again(); joined.step(0.02, false, { t: 1, fired: true, end: 4, lost: false }, wind, exit); assert.equal(joined.now.gate, 0, 'a firing that is joined late finds the barrier down'); assert.equal(joined.now.flag, 1);
});

test('the things follow the motor on the stand, and are only built again when they have to be', () => {
  const p = makeProps(new THREE.Scene()); assert.equal(p.place(spotOf_(200, 1.32)), true); const was = p.root.children.length; assert.equal(p.place(spotOf_(200, 1.32)), false); assert.equal(p.place(spotOf_(700, 7)), true); assert.equal(p.root.children.length, was, 'the old ones are gone'); for (const [D, long] of SIZES) { const q = layoutOf(spotOf_(D, long)); for (const t of q.tripods) assert.ok(Math.hypot(t.x - t.to[0], t.z) > 1.5 && t.y > 0.7 && t.y < 1.6); assert.ok(q.trolley.r === D / 2000 && q.trolley.wide >= 2 * q.trolley.r); }
});

// ---- the hall ----
const PLANS = [hallFor(0.4, 0.05), hallFor(0.9, 0.2), hallFor(4, 0.6), hallFor(9, 1)];
const shopOf = (D: number, L: number, wall: number): Shop => { const mat = () => new THREE.MeshStandardMaterial(), R = D / 2000, s = Math.min(3.2, Math.max(0.55, (D / 200) ** 0.6)); return { surface: { M: { body: mat(), metal: mat(), glow: mat(), glass: mat(), mark: mat() }, take: (m: THREE.Material) => m }, work: { size: { R, wall, L, s, Y: Math.max(1.06, 0.74 + 1.5 * R), rho: 7850 }, M: { case: mat() }, tube: (l: number, r: number) => new THREE.CylinderGeometry(r, r, l, 32, 1, true).rotateZ(Math.PI / 2) }, world: new THREE.Group(), room: 9, dim: 1, closed: false, lamp: { at: new THREE.Vector3(), color: new THREE.Color(), power: 0 }, screen() { /* nothing is drawn */ } } as unknown as Shop; };
const CASES = [[40, 0.15, 0.001], [120, 0.7, 0.0015], [200, 0.985, 0.0008], [380, 1.6, 0.004], [600, 4, 0.006], [1000, 8, 0.012]] as const;

test('the four new machines stand in the corners of every hall, clear of the walls, the store, the gate and the two rows', () => {
  for (const p of PLANS) { const c = cornersOf(p); assert.equal(c.length, 4); for (const s of c) { assert.deepEqual(spotOf(p, s.key), s); assert.ok(!p.spots.some((q) => q.key === s.key)); const row = p.spots.filter((q) => q.turn === s.turn && Math.abs(Math.abs(s.turn) - Math.PI / 2) > 0.1); assert.ok(row.every((q) => Math.abs(q.x - s.x) > (s.turn ? 0.43 : 0.5) * p.bay), s.key); } }
  for (const [D, L, wall] of CASES) for (const p of PLANS) for (const c of cornersOf(p)) { const s = CORNERS[c.key as CornerKey](shopOf(D, L, wall)); s.group.position.set(c.x, 0, c.z); s.group.rotation.y = c.turn; s.step(s.best, 1); const box = new THREE.Box3(); for (const m of meshes(s.group)) if (!(m.material as THREE.Material).transparent && !(m.material as THREE.ShaderMaterial).isShaderMaterial) box.expandByObject(m); const say = `${c.key} for ${D} × ${L * 1000} mm: x ${box.min.x.toFixed(2)} … ${box.max.x.toFixed(2)}, z ${box.min.z.toFixed(2)} … ${box.max.z.toFixed(2)}, up to ${box.max.y.toFixed(2)}`;
    assert.ok(box.min.x > p.x0 + 0.05 && box.max.x < p.x1 - 0.05 && box.min.z > HALL.z0 + 0.02 && box.max.z < HALL.z1 - 0.1, say); if (c.turn) assert.ok(box.min.z > HALL.aisle[1] + 1.2, say); else assert.ok(box.max.z < HALL.aisle[0] - 1.2, say); assert.ok(c.x < 0 ? box.max.x <= -2 * p.bay + (c.turn ? 0.15 * p.bay * -1 + 0.02 : 0.02) + (c.turn ? 0.3 * p.bay : 0) : box.min.x >= 2 * p.bay - (c.turn ? 0.15 * -p.bay * -1 + 0.02 : 0.02) - 0.1, say); assert.ok(box.max.y < 5.2 && box.min.y > -0.05, `${say}: under the crane, on the floor`); s.dispose(); }
});

test('the list of the stations on the page leads to each of the four', () => {
  const list = /<select id="h-at".*?<\/select>/s.exec(readFileSync('src/pages/game/index.astro', 'utf8'))![0]; for (const c of cornersOf(PLANS[0])) assert.equal(list.split(`<option value="${c.key}">`).length, 2, c.key);
});

test('each machine goes through its round without a jump, says what it does, and has a price', () => {
  const heard = new Set<string>(); hearProps((n) => heard.add(n));
  for (const [D, L, wall] of CASES) for (const key of Object.keys(CORNERS) as CornerKey[]) { const q = shopOf(D, L, wall), s = CORNERS[key](q), v = new THREE.Vector3(); let tris = 0, calls = 0; for (const m of meshes(s.group)) { calls++; tris += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; } assert.ok(tris < 34000 && calls <= 24, `${key} ${D}: ${Math.round(tris)} triangles in ${calls} draw calls`);
    const parts: THREE.Object3D[] = []; s.group.traverse((o) => { if (o !== s.group) parts.push(o); }); let was: number[] | null = null; const dt = 0.04; for (let t = 0; t < s.time; t += dt) { s.step(t, 20 + t); s.group.updateMatrixWorld(true); const now = parts.flatMap((o) => o.getWorldPosition(v).toArray()); assert.ok(now.every(Number.isFinite), `${key} ${D} at ${t.toFixed(2)}`); if (was) for (let i = 0; i < now.length; i++) if (Math.abs(now[i] - was[i]) > 0.13 && !(parts[(i / 3) | 0] as THREE.Mesh).isMesh === true) assert.fail(`${key} ${D}: something jumps ${(now[i] - was[i]).toFixed(2)} m at ${t.toFixed(2)} s`); was = now; assert.ok(s.say().length > 5 && s.say().length < 90, s.say()); assert.ok(q.lamp.power >= 0 && Number.isFinite(q.lamp.power)); }
    assert.ok(s.best > 0 && s.best < s.time); s.hide(); assert.ok(q.world.children.every((o) => !o.visible), `${key}: nothing flies about when it is not looked at`); s.dispose(); assert.equal(q.world.children.length, 0, `${key} takes away what it has put into the hall`); }
  hearProps(null); for (const n of ['printer-coat', 'printer-fire', 'arc-on', 'arc-off', 'ct-door', 'ct-scan', 'press-close', 'press-gas']) assert.ok(heard.has(n), n);
});

test('the crane never leaves its rails, never jumps, and a case on its hook hangs over the heads of the people', () => {
  const walk = (p: (typeof PLANS)[number], legs: Leg[], what: string) => { let was = hookAt(legs, 0); assert.deepEqual([was.x, was.z, was.y], [legs[0].x, legs[0].z, legs[0].y]); for (let t = 0; t <= lastsOf(legs) + 0.2; t += 0.05) { const h = hookAt(legs, t); assert.ok(h.x >= p.x0 + 1.8 && h.x <= p.x1 - 1.8 && h.z >= p.z0 + 1.6 && h.z <= p.z1 - 1.6 && h.y > 1.2 && h.y <= CRANE.top, `${what} at ${t}`); assert.ok(Math.abs(h.x - was.x) < 0.5 && Math.abs(h.y - was.y) < 0.15, `${what} jumps at ${t.toFixed(2)}`); was = h; } assert.equal(hookAt(legs, lastsOf(legs) + 1).done, true); };
  for (const p of PLANS) { const h = homeOf(p); for (const s of [...p.spots, ...cornersOf(p)]) { const l = leaving(p, s, 1.6); walk(p, l, `from ${s.key}`); assert.ok(l.every((q) => !q.load)); assert.deepEqual([l.at(-1)!.x, l.at(-1)!.z, l.at(-1)!.y], [h.x, h.z, CRANE.hang]); const c = carrying(p, s.x, 1.9); walk(p, c, `with a case from ${s.key}`); assert.ok(c.every((q) => q.load && q.y - 1.9 >= 2.0)); assert.ok(Math.abs(c[1].x - c[0].x) >= 4.9 && Math.max(c[0].x, c[1].x) <= p.x1 - 9, 'before the eye of the whole hall, and not over it'); } for (const L of [0.15, 1, 4, 9]) assert.ok((L / 2) * Math.sin(slewOf(L)) < 1.11, `a case ${L} m long hangs between the machines`); for (let i = 0; i < 20; i++) walk(p, strolling(p, { ...h, y: CRANE.hang }, i / 20, (i * 7 % 20) / 20), 'by itself'); }
});

test('the crane waits at home, goes by itself now and then, stands for the people and for whoever wants less movement', () => {
  const M = shopOf(200, 1, 0.002).surface.M, plan = PLANS[1], made = () => { const c = makeCrane(plan, M); c.dress(shopOf(200, 1, 0.002).work); return c; }, run = (c: ReturnType<typeof made>, s: number, busy = false, play = false) => { const out: number[][] = []; for (let i = 0; i < s / 0.05; i++) { c.step(0.05, busy, play); out.push([c.now.x, c.now.y, c.now.z]); } return out; }, h = homeOf(plan), home = (c: ReturnType<typeof made>) => Math.hypot(c.now.x - h.x, c.now.z - h.z) < 1e-6;
  const a = made(), b = made(), pa = run(a, 200); assert.deepEqual(pa, run(b, 200), 'the same each time'); assert.ok(pa.slice(0, (CRANE.first - 1) * 20).every((q) => q[0] === h.x)); assert.ok(pa.some((q) => Math.abs(q[0] - h.x) > 3)); for (let i = 1; i < pa.length; i++) assert.ok(Math.abs(pa[i][0] - pa[i - 1][0]) < 0.12); const c = made(); run(c, 200, true); assert.ok(home(c)); const d = made(); d.still(true); run(d, 200); d.bring(plan.spots[0], 1.6, 0); assert.ok(home(d) && !d.now.running);
  const e = made(); e.bring(null, 0, plan.spots[0].x); assert.ok(e.now.load); run(e, 6, false, true); assert.ok(e.now.load && !e.now.running); e.bring(plan.spots[1], 1.6, 0); assert.ok(!e.now.load); run(e, 12, false, true); assert.ok(home(e)); e.bring(null, 0, 0); run(e, 3, false, true); e.free(); assert.ok(home(e) && !e.now.load);
});

test('nothing here names a maker, a sign bears no words, and only one place knows about sound', () => {
  const files = [...readdirSync('src/game/props').map((f) => `src/game/props/${f}`), ...['printer', 'wirearc', 'scanner', 'press', 'crane', 'corners'].map((f) => `src/game/hall/${f}.ts`), 'src/lib/game/props.ts', 'src/lib/game/hallcrane.ts'], text = files.map((f) => readFileSync(f, 'utf8')); for (const [i, t] of text.entries()) { assert.ok(!/®|™/.test(t), files[i]); assert.ok(!/Math\.random|AudioContext|Date\.now/.test(t), files[i]); } const used = new Set(text.flatMap((t) => [...t.matchAll(/'([a-z]+-[a-z]+|birds|tick|lamp)'/g)].map((m) => m[1]))); for (const k of Object.keys(CUES)) assert.ok(used.has(k), `nothing calls ${k}`);
});
