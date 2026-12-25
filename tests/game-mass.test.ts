// The mass of the motor, and the outlines that the picture, the mass and the finite-element model share.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FULL, buildMotor } from '../src/game/geometry.ts';
import type { Materials } from '../src/game/materials.ts';
import { densityOf, massOf } from '../src/lib/game/mass.ts';
import { caseWall, closurePlateOf, hotParts, nozzlePath, sizeOf, solidsOf, volumeOf, type Pt } from '../src/lib/game/outline.ts';
import { SANDBOX, choose, randomDesign, setField, tubeMass } from '../src/lib/game/contract.ts';
import { WOUND } from './game-samples.ts';
import { LOOK_MOTOR, caseRi, ringOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { whatIf } from '../src/lib/game/results.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`);
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const M = new Proxy({}, { get: () => new THREE.MeshStandardMaterial() }) as Materials;
/** Volume inside a closed surface of triangles, m³. */
function inside(g: THREE.BufferGeometry) { const p = g.attributes.position, ix = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let v = 0; for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2)); v += a.dot(b.cross(c)) / 6; } return v; }

test('the motor weighs what the picture shows', () => {
  const r = random(11), list: [string, MotorDesign][] = [['sample', LOOK_MOTOR], ['wound', WOUND], ['thread', choose(SANDBOX, 'joint', 'thread')], ['80 mm', setField(SANDBOX, 'caseOd', 80, true, true)], ['400 mm', setField(SANDBOX, 'caseOd', 400, true, true)], ...Array.from({ length: 6 }, (_, i): [string, MotorDesign] => [`random ${i}`, randomDesign(r)])];
  for (const [name, d] of list) {
    const { group, parts, mass } = buildMotor({ ...d, name: undefined }, M, FULL, 160), m = massOf(d, 30); assert.deepEqual(mass, massOf(d, 0).parts); near(m.total, m.dry + 30, 1e-12); near(Object.values(m.parts).reduce((a, b) => a + b, 0), m.total, 1e-12);
    // each solid of the list is one mesh, in the same order within its part
    const seen: Record<string, number> = {}, k = Math.PI * 2 / 160 / Math.sin((Math.PI * 2) / 160); let drawn = 0, weighed = 0; // a ring of 160 sides holds a little less than a round one
    for (const s of solidsOf(d)) { const i = seen[s.part] = (seen[s.part] ?? -1) + 1, mesh = parts[s.part].children[i] as THREE.Mesh, v = inside(mesh.geometry) * k, w = volumeOf(s.outline) * sizeOf(d) ** 3 * 1e-9; assert.ok(w > 0, `${name} ${s.part} ${s.stuff}`); near(v, w, 0.002, `${name} ${s.part} ${s.stuff}`); drawn += v * densityOf(d, s.stuff); weighed += w * densityOf(d, s.stuff); }
    near(drawn, weighed, 0.001, name); near(m.dry - weighed - m.parts.seal - m.parts.bolts, 0.1806 * sizeOf(d) ** 3, 0.001, `${name}, the bolts of the plug`); group.clear();
  }
});

test('every part counts, and pressure costs mass', () => {
  const m = massOf(WOUND, 0), t = tubeMass(WOUND, 0).total; assert.ok(m.dry > 3 * t && Object.entries(m.parts).every(([k, v]) => v > 0 || k === 'charge' || k === 'grid')); /* nothing holds a charge that is cast in */ assert.ok(closurePlateOf(WOUND) > closurePlateOf(SANDBOX) + 4); assert.ok(massOf(setField(SANDBOX, 'wall', 2.4, true), 0).parts.closure > massOf(SANDBOX, 0).parts.closure);
  const more = (key: string, v: number) => massOf(setField(SANDBOX, key, v, true), 0).dry / massOf(SANDBOX, 0).dry - 1; for (const [key, v] of [['domeWall', 1.5], ['dome', 0.8], ['insulation', 6], ['exitD', LOOK_MOTOR.exitD + 10]] as const) assert.ok(more(key, v) > 0.002, key);
  const rows = whatIf(LOOK_MOTOR, false); assert.ok(Math.abs(rows.find((q) => q.key === 'exitD')!.mass) > 0.05 && rows.find((q) => q.key === 'coneDeg')!.mass < -0.05); // the nozzle used to be free
});

test('the ring round a thread is drawn as thick as it has to be, and its mass counts', () => {
  const at = (wall: number) => setField(choose(choose(SANDBOX, 'caseMat', 'aluminium'), 'joint', 'thread'), 'wall', wall, true), outer = (d: MotorDesign) => Math.max(...solidsOf(d).filter((s) => s.part === 'case').flatMap((s) => s.outline.map((p) => p[1]))) * sizeOf(d) - d.caseOd / 2;
  for (const d of [at(4), at(8), choose(WOUND, 'joint', 'thread')]) near(outer(d), ringOf(d), 0.01); assert.ok(outer(at(8)) > outer(at(4)) + 1); const extra = (wall: number) => massOf(at(wall), 0).parts.case - massOf(choose(at(wall), 'joint', 'flange'), 0).parts.case; assert.ok(extra(8) > extra(4));
});

test('a tungsten insert is a sleeve in graphite', () => {
  const g = hotParts(choose(SANDBOX, 'insert', 'graphite')), w = hotParts(choose(SANDBOX, 'insert', 'tungsten')); assert.equal(g.backing, null); near(volumeOf(w.insert), 0.3 * volumeOf(g.insert), 0.01); near(volumeOf(w.insert) + volumeOf(w.backing!), volumeOf(g.insert), 0.002);
  const a = massOf(choose(SANDBOX, 'insert', 'graphite'), 0).parts.throat, b = massOf(choose(SANDBOX, 'insert', 'tungsten'), 0).parts.throat; assert.ok(b > 2 * a && b < 4 * a, `${a} and ${b} kg`);
});

test('no outline crosses itself or turns inside out', () => {
  const cross = (a: Pt, b: Pt, c: Pt, d: Pt) => { const s = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < -1e-9 && s(c, d, a) * s(c, d, b) < -1e-9; }, r = random(3);
  for (let i = 0; i < 120; i++) {
    const one = randomDesign(r), d = i % 4 ? one : choose(one, 'joint', 'thread'), w = caseWall(d); for (const s of solidsOf(d)) { const o = s.outline, n = o.length; assert.ok(o.every(([x, y]) => Number.isFinite(x) && y >= -1e-9), `${i} ${s.part}`); for (let a = 0; a < n; a++) for (let b = a + 2; b < n; b++) if ((b + 1) % n !== a) assert.ok(!cross(o[a], o[a + 1], o[b], o[(b + 1) % n]), `${i} ${s.part} ${s.stuff} ${a} ${b}: ${JSON.stringify(d)}`); }
    // the wall is as thick as the design says: the tube, and the dome before its taper
    const thick = (s: number) => { const [[x, y], [X, Y]] = w.at(s); return Math.hypot(X - x, Y - y); }; near(thick((w.s.dome + w.s.ring) / 2), w.wall, 0.001, `${i} tube`); near(caseRi(d) / sizeOf(d), w.Ri, 1e-9); const p = nozzlePath(d).path; assert.equal(Math.min(...p.map((q) => q[1])), d.throatD / 2, `${i} the throat is the narrowest place`);
  }
});
