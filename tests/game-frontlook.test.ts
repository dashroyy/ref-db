// The fronts that are no dome, as they are drawn: every solid is closed, holds what is weighed, and the motor comes apart in the order in which it goes together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FULL, HALF, buildMotor, sectionOf, type Arc } from '../src/game/geometry.ts';
import type { Materials } from '../src/game/materials.ts';
import { OPENING, burnBackOf, choose, setField, tidy } from '../src/lib/game/contract.ts';
import { FRONTS, frontOf, type Front } from '../src/lib/game/front.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { oringsOf, overall, solidsOf, volumeOfPiece, type PartKey } from '../src/lib/game/outline.ts';
import { resultsOf } from '../src/lib/game/results.ts';
import { sizeOf } from '../src/lib/game/size.ts';
import { siteFor } from '../src/lib/game/site.ts';
import { flyFront, pushedBack, stripFront } from '../src/game/frontoff.ts';
import { stepPieces } from '../src/game/particles.ts';

const M = new Proxy({}, { get: (_t, k) => (k === 'maps' ? {} : new THREE.MeshStandardMaterial()) }) as unknown as Materials;
/** Every kind of front with each of its lids and end rings, at four sizes, and one on a wound case. */
const ALL: [string, MotorDesign][] = [50, 200, 400, 1000].flatMap((od) => FRONTS.flatMap((kind) => (kind === 'flat' ? [{ kind }] : (['flat', 'dished'] as const).flatMap((lid) => (kind === 'bolts' ? [{ kind, lid }] : [{ kind, lid }, { kind, lid, ring: 'in' as const }, { kind, lid, ring: 'both' as const }]))).map((front: Front): [string, MotorDesign] => [`${od} mm ${JSON.stringify(front)}`, tidy({ ...setField(OPENING, 'caseOd', od, true, true), wall: 0.00825 * od, name: undefined, front })])));
{ const w = choose(OPENING, 'caseMat', 'carbon'); for (const kind of FRONTS) if (kind !== 'flat') ALL.push([`wound ${kind}`, tidy({ ...w, name: undefined, front: { kind } })]); }

/** The volume inside some skins, m³, and the edges that no other skin closes. Points that lie together within `near` m count as one, and edges may share a straight line. */
function weigh(skins: { p: ArrayLike<number>; ix: ArrayLike<number> }[], near = 3e-6) {
  const at: number[][] = [], cells = new Map<number, number[]>(), size = 4 * near, hash = (a: number, b: number, c: number) => (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) | 0;
  const find = (x: number, y: number, z: number) => { const a = x / size, b = y / size, c = z / size, A = Math.round(a), B = Math.round(b), C = Math.round(c); for (let i = Math.round(a - 0.26); i <= Math.round(a + 0.26); i++) for (let j = Math.round(b - 0.26); j <= Math.round(b + 0.26); j++) for (let l = Math.round(c - 0.26); l <= Math.round(c + 0.26); l++) for (const q of cells.get(hash(i, j, l)) ?? []) if (Math.hypot(at[q][0] - x, at[q][1] - y, at[q][2] - z) < near) return q; at.push([x, y, z]); const k = hash(A, B, C), old = cells.get(k); if (old) old.push(at.length - 1); else cells.set(k, [at.length - 1]); return at.length - 1; };
  const net = new Map<number, number>(); let v = 0; for (const { p, ix } of skins) { const own = new Int32Array(p.length / 3).fill(-1), id = (i: number) => (own[i] >= 0 ? own[i] : (own[i] = find(p[3 * i], p[3 * i + 1], p[3 * i + 2])));
    for (let t = 0; t < ix.length; t += 3) { const q = [id(ix[t]), id(ix[t + 1]), id(ix[t + 2])]; if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2]) continue; const [x, y, z] = q.map((i) => at[i]); v += (x[0] * (y[1] * z[2] - y[2] * z[1]) + x[1] * (y[2] * z[0] - y[0] * z[2]) + x[2] * (y[0] * z[1] - y[1] * z[0])) / 6; for (let e = 0; e < 3; e++) { const a = q[e], b = q[(e + 1) % 3], k = Math.min(a, b) * 1e7 + Math.max(a, b); net.set(k, (net.get(k) ?? 0) + (a < b ? 1 : -1)); } } }
  assert.ok(at.flat().every(Number.isFinite) && Number.isFinite(v)); const lines: { o: number[]; d: number[]; at: [number, number][] }[] = [], off = (o: number[], d: number[], p: number[]) => { const w = p.map((c, i) => c - o[i]), s = w[0] * d[0] + w[1] * d[1] + w[2] * d[2]; return [s, Math.hypot(...w.map((c, i) => c - s * d[i]))]; };
  for (const [k, n] of net) for (let i = 0; i < Math.abs(n); i++) { const [a, b] = [Math.floor(k / 1e7), k % 1e7].map((q) => at[q]), [f, t] = n > 0 ? [a, b] : [b, a]; let l = lines.find((q) => off(q.o, q.d, f)[1] < near && off(q.o, q.d, t)[1] < near); if (!l) { const w = t.map((c, j) => c - f[j]), s = Math.hypot(...w); lines.push((l = { o: f, d: w.map((c) => c / s), at: [] })); } l.at.push([off(l.o, l.d, f)[0], 1], [off(l.o, l.d, t)[0], -1]); }
  let open = 0; for (const l of lines) { l.at.sort((a, b) => a[0] - b[0]); let c = 0; l.at.forEach(([s, k], i) => { if (i && c && s - l.at[i - 1][0] > 1.5 * near) open++; c += k; }); } return { v, open };
}
const weighOf = (g: THREE.BufferGeometry, near: number) => weigh([{ p: g.attributes.position.array, ix: g.index!.array }], near);

test('every part of every front is closed, cut open or not', () => {
  for (const [name, d] of ALL) for (const [say, arc] of [['section', sectionOf(d)], ['half', HALF], ['whole', FULL]] as [string, Arc][]) {
    const m = buildMotor(d, M, arc), near = 2e-6 * Math.max(0.3, sizeOf(d)); for (const key of ['case', 'plug', 'lid', 'lock'] as PartKey[]) (m.parts[key]?.children ?? []).forEach((o, i) => { const q = o as THREE.Mesh; if (!q.isMesh || q.userData.hot === 20 || q.userData.coat) return; const w = weighOf(q.geometry, near); assert.ok(w.v > 0, `${name}, ${say}: ${key} ${i} is inside out`); assert.equal(w.open, 0, `${name}, ${say}: ${key} ${i}`); });
    assert.equal(!!m.parts.lid, d.front!.kind !== 'flat', name); assert.equal(!!m.parts.lock, !['flat', 'thread'].includes(d.front!.kind), name);
  }
});

test('the drawn metal is the metal that is weighed', () => {
  for (const [name, d] of ALL) {
    const m = buildMotor(d, M, FULL); for (const key of ['lid', 'case', 'plug'] as PartKey[]) { const want = solidsOf(d).filter((s) => s.part === key).reduce((s, q) => s + volumeOfPiece(q), 0) * sizeOf(d) ** 3 * 1e-9, have = (m.parts[key]?.children ?? []).reduce((s, o) => { const q = o as THREE.Mesh; return q.isMesh && !q.userData.called && !q.userData.coat && q.userData.part === key && q.userData.hot !== 20 ? s + weighOf(q.geometry, 2e-6).v : s; }, 0); if (want) assert.ok(Math.abs(have / want - 1) < 0.004, `${name}: ${key} ${have / want}`); }
  }
});

test('a front has its seals: one under the plug, and two round a lid in the bore or one in the face of a flange', () => {
  for (const [name, d] of ALL) { const m = buildMotor(d, M, sectionOf(d)), n = (p: PartKey, what: string) => (m.parts[p]?.children ?? []).filter((o) => o.userData.called === what).length; assert.equal(n('plug', 'O-ring of the plug'), 1, name); assert.equal(n('lid', 'O-ring of the lid'), d.front!.kind === 'flat' ? 0 : d.front!.kind === 'bolts' ? 1 : 2, name); assert.equal(oringsOf(d).length, 2 + (d.front!.kind === 'flat' ? 0 : d.front!.kind === 'bolts' ? 1 : 2)); }
  const old = buildMotor(OPENING, M, FULL), light = buildMotor({ ...OPENING, plug: {} }, M, FULL); assert.ok(!old.parts.plug.children.some((o) => o.userData.called)); assert.ok(light.parts.plug.children.some((o) => o.userData.called)); assert.ok(!old.parts.lid && !old.parts.lock);
});

test('taken apart, the plug stands foremost, then what holds the lid, then the lid, and the tube stays; together, the head of the motor is where the stand takes it', () => {
  for (const [name, d] of ALL) {
    const m = buildMotor(d, M, FULL), s = m.spans(1), way = (['plug', ...(['ring', 'bolts'].includes(d.front!.kind) ? ['lock'] : []), ...(d.front!.kind === 'flat' ? [] : ['lid']), 'case'] as PartKey[]).map((k) => s[k]!);
    for (let i = 1; i < way.length; i++) assert.ok(way[i - 1].x1 < way[i].x0, `${name}: part ${i}`); assert.ok(Math.abs(m.headX - overall(d).head / 1000) < 1e-9, name); assert.ok(Math.abs(Math.min(...Object.values(m.spans(0)).map((q) => q.x0)) - m.headX) < 2.5e-4 * Math.max(1, sizeOf(d)) + (frontOf(d)!.kind === 'bolts' ? 1 : 0), `${name}: nothing stands in front of its head`);
  }
});

test('a front that gives way flies off forwards, is stopped by the stand, and lies flat beside it; the motor goes the other way, and is whole again for the next firing', () => {
  const metal = new THREE.MeshStandardMaterial();
  for (const [name, d] of ALL) {
    const m = buildMotor(d, M, FULL), q = siteFor(d.caseOd, overall(d).length / 1000 + 0.034), at = new THREE.Vector3(q.head - m.headX, q.axis, 0); m.group.position.copy(at); let a = 5; const rand = () => (a = (a * 16807) % 2147483647) / 2147483647;
    const arm = [0.1, 0.27].map((x) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1).rotateZ(Math.PI / 2), metal); o.position.set(q.head - x * q.s, q.axis, 0); return o; }), before = (m.parts.case.children as THREE.Mesh[]).map((o) => o.geometry), all = flyFront(m, d, M, q, at, arm, rand), lid = all[0], x0 = lid.mesh.position.x, off = stripFront(m, d, rand);
    for (const k of ['plug', 'lid'] as PartKey[]) if (m.parts[k]) assert.equal(m.parts[k].visible, false, name);
    if (d.front!.kind === 'flat') { const hole = Math.min(...(m.parts.case.children as THREE.Mesh[]).flatMap((o) => { const p = o.geometry.attributes.position; return Array.from({ length: p.count }, (_, i) => Math.hypot(p.getY(i), p.getZ(i)) * 1000); })); assert.ok(hole > 0.9 * frontOf(d)!.a, `${name}: a hole of ${hole}`); }
    stepPieces(all, 0.01); assert.ok(lid.mesh.position.x < x0, `${name}: forwards first`); let far = x0; for (let i = 0; i < 900; i++) { stepPieces(all, 0.01); far = Math.min(far, lid.mesh.position.x - lid.disc!.half); } assert.ok(far > q.face - 0.01, `${name}: not into the block`);
    const axis = new THREE.Vector3(1, 0, 0).applyQuaternion(lid.mesh.quaternion), p = lid.mesh.position; assert.ok(lid.rest, `${name}: it lies still`); assert.ok(Math.abs(axis.y) > 0.999 && Math.abs(p.y - lid.disc!.half) < 0.02 * lid.disc!.wide + 1e-3, `${name}: flat on the ground, ${p.y}`); assert.ok(p.z > d.caseOd / 2000 + 0.3, `${name}: beside the stand, ${p.z}`);
    off.undo(); (m.parts.case.children as THREE.Mesh[]).forEach((o, i) => assert.equal(o.geometry, before[i])); for (const g of Object.values(m.parts)) assert.ok(g.visible); assert.ok(pushedBack(q.s, 0) === 0 && pushedBack(q.s, 1) > 0.05 * q.s);
  }
});

test('the full results name no place on a dome that the motor does not have, in steel and wound', () => {
  const said = (d: MotorDesign) => { const bb = burnBackOf(d), r = resultsOf({ d, f: fire(d, { tempC: 20 }, bb), bb, tempC: 20, dry: 20 }).find((q) => q.key === 'yield'); assert.ok(r); return r; }, dome = said({ ...OPENING, name: undefined }); assert.match(JSON.stringify(dome), /first place to yield: [^.]*dome/i);
  for (const base of [OPENING, choose(OPENING, 'caseMat', 'carbon')]) for (const kind of FRONTS) { const d = tidy({ ...base, name: undefined, front: { kind } }); if (!d.front) continue; const r = said(d), text = JSON.stringify(r); assert.doesNotMatch(text, /(yield|place): [^.]*dome|knuckle|dome deeper/i, text); assert.match(text, /worked out by hand formulas/); }
});
