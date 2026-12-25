// Propellant that stands free in the gas: a rod in a tube, and a bundle of tubular sticks. The skins that are drawn are closed at every moment of the burn and hold as much propellant as the calculation says;
// the cutaway goes through the axis of a stick or between two; and the grid that holds them fits, weighs something and leaves the gas its way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FULL, HALF, arcAt, buildMotor, sectionOf, type Arc } from '../src/game/geometry.ts';
import { freeMesh } from '../src/game/freemesh.ts';
import { makeMaterials } from '../src/game/materials.ts';
import { freeAt, frontAt, isFree, stickRoom, sticksAt } from '../src/lib/grain.ts';
import { bodiesOf, cutOf, gapsIn, gasOf } from '../src/lib/game/free.ts';
import { barsVolume, holdersOf, openOf } from '../src/lib/game/grid.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { grainOd, nozzlesOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { at200, sizeOf, solidsOf, volumeOf, type Pt } from '../src/lib/game/outline.ts';
import { scaled } from '../src/lib/game/size.ts';
import { SANDBOX, setPort } from '../src/lib/game/contract.ts';
import { randomMotor } from '../src/lib/game/options.ts';

const M = makeMaterials(), random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, TAU = 2 * Math.PI;
const near = (a: number, b: number, share: number, say: string) => assert.ok(Math.abs(a - b) <= share * Math.max(Math.abs(b), 1e-12), `${say}: ${a} against ${b}`);
const sticks = (n: number, D: number, b: number, more: Partial<MotorDesign> = {}): MotorDesign => ({ ...SANDBOX, throatD: 90, exitD: 180, ...more, port: { kind: 'sticks', sticks: n, stickD: D, stickBore: b } });
const rod = (boreD: number, rodD: number, more: Partial<MotorDesign> = {}): MotorDesign => ({ ...SANDBOX, ...more, port: { kind: 'rod', boreD, rodD } });
const SHAPES: [string, MotorDesign][] = [
  ['seven sticks', sticks(7, 59, 20)], ['seven, both ends burn', sticks(7, 56, 24, { ends: 2 })], ['six, one end burns', sticks(6, 60, 20, { ends: 1 })], ['five', sticks(5, 66, 30)], ['four', sticks(4, 70, 20)], ['three', sticks(3, 80, 30)], ['two', sticks(2, 88, 30)], ['one', sticks(1, 160, 60)],
  ['seven, small', scaled(sticks(7, 59, 20), 0.4)], ['six and three nozzles', sticks(6, 58, 20, { nozzles: 3 })], ['three and four nozzles', sticks(3, 80, 30, { nozzles: 4 })],
  ['rod', rod(120, 68)], ['rod, one end burns', rod(130, 90, { ends: 1 })], ['thin rod, both ends burn', rod(80, 30, { ends: 2 })], ['rod, large', scaled(rod(120, 68), 2.5)],
];
/** Open edges of a mesh and its volume, when points that lie together are one. */
function weigh(geos: { g: THREE.BufferGeometry; at: THREE.Vector3 }[]) {
  const id = new Map<string, number>(), e = new Map<string, number>(); let vol = 0; for (const { g, at } of geos) {
    const p = g.attributes.position, I = g.index!, key = (i: number) => { const k = [p.getX(i) + at.x, p.getY(i) + at.y, p.getZ(i) + at.z].map((v) => Math.round(v * 2e6)).join(); let n = id.get(k); if (n === undefined) id.set(k, (n = id.size)); return n; };
    for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], k = t.map(key); if (new Set(k).size < 3) continue; const [a, b, c] = t.map((j) => new THREE.Vector3(p.getX(j) + at.x, p.getY(j) + at.y, p.getZ(j) + at.z)); vol += a.dot(b.cross(c)) / 6; for (let j = 0; j < 3; j++) { const u = k[j], v = k[(j + 1) % 3], s = u < v ? `${u} ${v}` : `${v} ${u}`; e.set(s, (e.get(s) ?? 0) + (u < v ? 1 : -1)); } }
  } return { open: [...e.values()].filter((n) => n !== 0).length, vol };
}
const share = (arc: Arc) => (arc.to - arc.from) / TAU;

test('every body is a closed skin during the whole burn, and the drawn charge holds what the calculation says', () => {
  for (const [name, d] of SHAPES) { const k = sizeOf(d), e = at200(d), R = grainOd(e) / 2, web = freeAt(d.port, 0).web, ends = d.ends ?? 0; for (const arc of [FULL, HALF, sectionOf(d)]) {
    const q = freeMesh(d, arc, arcAt, 96); for (const f of [0, 0.3, 0.62, 0.97]) {
      const y = f * web, say = `${name}, ${((180 * arc.from) / Math.PI).toFixed(0)}°, ${f}`; q.move(y); let vol = 0; for (const s of q.shapes) {
        assert.ok(s.there, say); const geo = [s.skin, s.fire].filter((v) => v.index.length).map((v) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v.pos, 3)); g.setIndex(new THREE.BufferAttribute(v.index, 1)); return { g, at: new THREE.Vector3() }; }), w = weigh(geo); assert.equal(w.open, 0, `${say}: open`); assert.ok(w.vol > 0, say); vol += w.vol * s.at.length;
        for (const v of [s.skin, s.fire]) for (let i = 0; i < v.index.length; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => new THREE.Vector3(...([0, 1, 2].map((m) => v.pos[3 * v.index[i + j] + m]) as [number, number, number]))), n = b.sub(a).cross(c.sub(a)), m = new THREE.Vector3(...([0, 1, 2].map((j) => v.nor[3 * v.index[i] + j]) as [number, number, number])); assert.ok(n.length() < 1e-12 || n.dot(m) > 0, `${say}: a face looks inwards`); }
      }
      const left = freeAt(d.port, y).area * Math.max(0, d.grainLength - ends * y) * 1e-9 * share(arc); near(vol, left, 0.004, `${say}: volume`);
    }
    q.move(web * 1.001); assert.ok(q.shapes.every((s) => !s.there), `${name}: nothing is left after the web`);
  } assert.ok(R > 0 && k > 0); }
});
