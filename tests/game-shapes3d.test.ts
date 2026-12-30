// The motor in 3D: every design that the pure code takes is drawn closed, and what is drawn is what burns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { FULL, HALF, buildMotor, closureMetal, gasWall, sectionOf, type Arc } from '../src/game/geometry.ts';
import { chargeMesh, webField, webGrid, type Block } from '../src/game/chargemesh.ts';
import { gripsOf } from '../src/game/shape.ts';
import type { Materials } from '../src/game/materials.ts';
import { SANDBOX, getField, setField, setPort } from '../src/lib/game/contract.ts';
import { radialPins } from '../src/lib/closures.ts';
import { oneOf, throatMax, wallAt } from '../src/lib/game/nozzlepath.ts';
import { plateByHand } from '../src/lib/game/nozzleset.ts';
import { PIN, EDGE } from '../src/lib/game/pins.ts';
import { randomMotor } from '../src/lib/game/options.ts';
import { at200, sizeOf } from '../src/lib/game/size.ts';
import { solidsOf, volumeOfPiece } from '../src/lib/game/outline.ts';
import { burnBackFor, chargeOf, fire, frameAt, grainOd, isPlain, nozzlesOf, pinsOf, ringOf, wallStrengths, type MotorDesign } from '../src/lib/game/motor.ts';
import { frontRadii } from '../src/lib/grain.ts';
import { radiiAt, webAt } from '../src/lib/grain3d.ts';
import { sizeLines } from '../src/lib/game/view.ts';

const M = new Proxy({}, { get: (_t, k) => (k === 'maps' ? {} : new THREE.MeshStandardMaterial()) }) as unknown as Materials, random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const S: MotorDesign = { ...SANDBOX, throatD: 41, exitD: 116 }, round = (d: number) => ({ kind: 'circular', d }) as const, slots = { kind: 'slots', slots: 8, coreD: 57, slotW: 10, slotD: 150 } as const, wide = { kind: 'star', points: 6, tipD: 120, valleyD: 60, open: 0.4, fillet: 4 } as const;
/** Ten charges that change along their length. */
const CHARGES: [string, MotorDesign][] = [
  ['slots at the rear', { ...S, insulation: 6, port: round(57), rear: { port: slots, share: 0.25 } }], ['two thicknesses', { ...S, insulation: 2, hotInsulation: 9, port: round(57), rear: { port: slots, share: 0.25 } }], ['slots in front', { ...S, port: slots, rear: { port: round(57), share: 0.6 } }],
  ['two segments', { ...S, insulation: 1.6, hotInsulation: 10.2, port: round(66), segments: 2, ends: 2 }], ['eight segments', { ...S, insulation: 1.6, hotInsulation: 10.2, segments: 8, ends: 1 }], ['three grooves', { ...S, port: round(66), grooves: { n: 3, width: 10, d: 150 } }],
  ['four grooves, draught', { ...S, insulation: 2, hotInsulation: 6, port: round(66), grooves: { n: 4, width: 14, d: 160 }, draft: 4 }], ['wide star, draught', { ...S, port: wide, draft: 3 }], ['end burner', { ...S, port: { kind: 'end' }, grainLength: 300, throatD: 13, exitD: 37, insulation: 10, endInsulation: 16 }],
  ['star, then slots', { ...S, insulation: 2, hotInsulation: 6, port: wide, rear: { port: { ...slots, slots: 6, coreD: 70, slotW: 12 }, share: 0.3 }, draft: 2, ends: 2, nozzles: 6, contour: 0.8, joint: 'pins' }],
];
const AFT: [string, MotorDesign][] = [...[2, 3, 4, 6].map((nozzles): [string, MotorDesign] => [`${nozzles} nozzles`, { ...S, nozzles }]), ['contour', { ...S, contour: 0.8 }], ['submerged', { ...S, submerged: 0.2 }], ['blast tube', { ...S, tubeL: 1, tubeA: 3 }], ['pins', { ...S, joint: 'pins' }], ['four on pins', { ...S, nozzles: 4, joint: 'pins', contour: 0.6 }]];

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
const both = (b: Block) => [b.skin, b.fire].map((s) => ({ p: s.pos, ix: s.index })), one = (g: THREE.BufferGeometry) => weigh([{ p: g.attributes.position.array, ix: g.index!.array }]);
const parts = (d: MotorDesign, arc: Arc, say: string, wear = 0) => { const m = buildMotor({ ...d, name: undefined }, M, arc); m.setWear(wear ? { at: (x) => wear * Math.sin(x / 9), xs: [] } : null); /* a wall that has lost some in one place and carries a deposit in the next */ for (const [key, g] of Object.entries(m.parts)) if (key !== 'charge' && key !== 'seal') g.children.forEach((o, i) => { const q = o as THREE.Mesh; if (q.isMesh && q.userData.hot !== 20) assert.equal(one(q.geometry).open, 0, `${say}: ${key} ${i}`); }); return m; };

test('the check of the edges finds one triangle that is missing', () => {
  const m = chargeMesh(CHARGES[0][1], FULL); m.move(3); const all = both(m.blocks[0]); assert.equal(weigh(all).open, 0); all[1].ix = Array.from(all[1].ix); (all[1].ix as number[]).splice(3000, 3); assert.ok(weigh(all).open > 0);
});

test('the drawn charge holds what the burn-back says, new and at half the web', () => {
  for (const [name, d] of CHARGES) {
    const bb = burnBackFor(d), m = chargeMesh(d, FULL), all = bb.cells!.reduce((s, c) => s + c.caseArea * (c.to - c.from), 0);
    for (const share of [0, 0.5]) { const y = share * bb.web; m.move(y); const left = share ? all - bb.cells!.reduce((s, c) => { const j = Math.max(1, c.steps.findIndex((q) => q.y >= y)), [a, b] = [c.steps[j - 1], c.steps[j]], k = c.steps[c.steps.length - 1].y < y ? NaN : (y - a.y) / (b.y - a.y); return s + (Number.isNaN(k) ? c.caseArea : a.portArea + k * (b.portArea - a.portArea)) * (c.to - c.from); }, 0) : bb.propVolume, have = m.blocks.filter((b) => b.there).reduce((s, b) => s + weigh(both(b)).v, 0) * 1e9; assert.ok(Math.abs(have / left - 1) < 0.01, `${name} at ${share} of the web: ${(100 * (have / left - 1)).toFixed(2)}%`); }
  }
});

test('the charge stays closed through the whole firing, cut open or not, and the last of it goes', () => {
  for (const [name, d] of CHARGES) {
    const f = fire(d, { tempC: 20, holds: true }), arcs = [sectionOf(d), HALF, FULL]; arcs.forEach((arc, a) => { const m = chargeMesh(d, arc); for (let i = a; i <= 24; i += 4) { const g = frameAt(f, (f.burnTime * i) / 24.001); m.move(g.y, g.webs); for (const b of m.blocks) if (b.there) assert.equal(weigh(both(b)).open, 0, `${name}, cut ${a}, at ${g.t.toFixed(1)} s`); } });
    const m = buildMotor(d, M, FULL), g = f.frames[f.frames.length - 1]; m.setWeb(g.y + 1, 0, g.webs); assert.ok(m.parts.charge.children.every((o) => !o.visible), name); m.setWeb(0, 0); assert.ok(m.parts.charge.children.some((o) => o.visible));
  }
});

test('the cut faces are where the burn-back has the flame, with a web of its own for each length', () => {
  const r = random(5); for (const [name, d] of CHARGES) {
    const f = fire(d, { tempC: 20, holds: true }), arc = sectionOf(d), m = chargeMesh(d, arc), c = m.charge, web = webField(d), k = sizeOf(d); for (const t of [0, 0.3, 0.6]) {
      const g = frameAt(f, t * f.burnTime), cuts = m.cuts(g.y, g.webs); let seen = 0, off = 0; for (let n = 0; n < 60; n++) {
        const q = cuts[Math.floor(r() * cuts.length)], x = q.x[0] + (q.x[q.x.length - 1] - q.x[0]) * r(), i = Math.max(1, q.x.findIndex((v) => v >= x)), e = n % 2 as 0 | 1, dx = q.x[i] - q.x[i - 1]; if (dx < 0.01) continue;
        const u = (x - q.x[i - 1]) / dx, have = q.r[e][i - 1] + u * (q.r[e][i] - q.r[e][i - 1]), p = c.pieces[q.piece], want = Math.min(q.R[i], radiiAt(c, p, x, web.at(g.webs, g.y, q.piece, x), [e ? arc.to : arc.from], frontRadii)[0]); seen++; if (Math.abs(have - want) > 0.6) off++;
        if (want > 0 && want < q.R[i] - 0.5) assert.ok(Math.abs(webAt(c, p, x, want * Math.cos(e ? arc.to : arc.from), want * Math.sin(e ? arc.to : arc.from)) - web.at(g.webs, g.y, q.piece, x)) < 0.35 / k, `${name}: the web at the flame`);
      } assert.ok(off <= 0.05 * seen, `${name} at ${t}: ${off} of ${seen} places off`);
    }
  }
});

test('the table of the webs on the cut faces is that of the burn-back', () => {
  const r = random(9); for (const [name, d] of CHARGES) { const e = at200(d), c = chargeOf(e), R = grainOd(e) / 2, arc = sectionOf(d), A = [arc.from, arc.to], g = webGrid(c, A, 128, 32, R); for (let n = 0; n < 200; n++) { const i = Math.floor(r() * 128), j = Math.floor(r() * 32), a = n % 2, x = (c.length * i) / 127, p = c.pieces.find((q) => x >= q.from && x <= q.to), v = (R * j) / 31; if (p) assert.ok(Math.abs(webAt(c, p, x, v * Math.cos(A[a]), v * Math.sin(A[a])) - g[a * 32 * 128 + j * 128 + i]) < 1e-3, `${name} ${x} ${v}`); } }
});

test('every part of an aft end is closed, cut open or not, and holds the metal that is weighed', () => {
  for (const [name, d] of [...AFT, ...CHARGES]) {
    for (const [say, arc] of [['section', sectionOf(d)], ['half', HALF], ['whole', FULL]] as const) parts(d, arc, `${name}, ${say}`, say === 'whole' ? 0 : 0.6);
    const m = buildMotor({ ...d, name: undefined }, M, FULL), solids = solidsOf(d); for (const key of ['case', 'insulation', 'closure', 'throat', 'cone', 'plug'] as const) { const want = solids.filter((s) => s.part === key).reduce((s, q) => s + volumeOfPiece(q), 0) * sizeOf(d) ** 3 * 1e-9, have = m.parts[key].children.reduce((s, o) => s + ((o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh ? one((o as THREE.Mesh).geometry).v : 0), 0); if (want) assert.ok(Math.abs(have / want - 1) < 0.003, `${name}: ${key} ${have / want}`); }
    if (nozzlesOf(d) > 1) assert.equal(m.parts.cone.children.length, nozzlesOf(d) * solids.filter((s) => s.part === 'cone').length); for (const { g } of closureMetal(d, sectionOf(d))) assert.equal(one(g).open, 0, `${name}, for the stress view`);
  }
});

test('forty random motors are drawn without an open edge', () => {
  const r = random(41); for (let i = 0; i < 40; i++) { const d = randomMotor(r), arc = [sectionOf(d), HALF, FULL][i % 3], say = `random ${i} ${JSON.stringify(d)}`, near = 3e-6 * Math.max(1, sizeOf(d)); parts(d, arc, say); if (isPlain(d)) continue; const bb = burnBackFor(d, 100, 60), m = chargeMesh(d, arc); for (const k of [0, 0.35, 0.8]) { m.move(k * bb.web); for (const b of m.blocks) if (b.there) assert.equal(weigh(both(b), near).open, 0, `${say} at ${k}`); } }
});

test('a very wide throat has its insert, its sleeve and its closure round it', () => {
  const base = setPort(SANDBOX, 'sticks'); let widest = 0; for (const wall of [1.2, 6]) for (const insulation of [2, 10]) for (const joint of ['bolts', 'thread', 'pins'] as const) for (const contour of [0, 0.8]) for (const throat of [68, 80, 112]) {
    let d = { ...setField(setField(base, 'wall', wall, true), 'insulation', insulation, true), ...(contour ? { contour } : {}), ...(joint === 'bolts' ? {} : { joint }) } as MotorDesign; d = setField(d, 'throatD', throat, true); const say = JSON.stringify({ wall, insulation, joint, contour, throat: d.throatD }), o = oneOf(d); widest = Math.max(widest, d.throatD); assert.ok(d.throatD <= throatMax(d) + 1e-9 && d.exitD > d.throatD, say); parts(d, FULL, say);
    for (const x of [o.throatX - 36, o.throatX, o.throatX + 24]) assert.ok(o.ins(x) - wallAt(o.path, x) > 0.4 && o.sleeve(x) < 91, `${say} at ${x - o.throatX}`);
  } assert.equal(widest, 112);
});

test('a motor with everything on is built within 40 ms, and nothing is built while it burns', () => {
  const d = CHARGES[9][1], f = fire(d, { tempC: 20, holds: true }), t: number[] = []; for (let i = 0; i < 12; i++) { const a = performance.now(); buildMotor(d, M, sectionOf(d)); t.push(performance.now() - a); } assert.ok(Math.min(...t) < 40, `${Math.min(...t).toFixed(1)} ms`);
  const m = buildMotor(d, M, sectionOf(d)), skins = m.parts.charge.children.map((o) => (o as THREE.Mesh).geometry), arrays = skins.map((g) => g.attributes.position.array), move: number[] = []; for (let i = 0; i < 60; i++) { const g = frameAt(f, (f.burnTime * i) / 60), a = performance.now(); m.setWeb(g.y, 1, g.webs); move.push(performance.now() - a); }
  assert.ok(m.parts.charge.children.every((o, i) => (o as THREE.Mesh).geometry === skins[i] && skins[i].attributes.position.array === arrays[i])); assert.ok(move.sort((a, b) => a - b)[30] < 12, `${move[30].toFixed(1)} ms for a frame`); // of the 16.7 that a frame has
});

test('the handles of the new sizes stand on the motor, and one pulled by 10 mm moves its size by as much', () => {
  const grip = (d: MotorDesign, key: string) => { const g = gripsOf(d).find((q) => q.key === key); assert.ok(g, key); return g!; }, L = S.grainLength / 2;
  const rear = CHARGES[0][1]; assert.ok(Math.abs(grip(rear, 'rear.share').at[0] - (L - 0.5 * L)) < 1e-9); assert.ok(Math.abs(grip(rear, 'rear.share').value(rear, -10) - 0.25 - 10 / 900) < 1e-9); const g = CHARGES[5][1]; assert.equal(grip(g, 'grooves.d').at[1], 75); assert.equal(grip(g, 'grooves.d').value(g, 10), 170);
  const bell = AFT[4][1], long = { ...bell, contour: grip(bell, 'contour').value(bell, 10) }, tube = AFT[6][1]; assert.ok(Math.abs(grip(long, 'contour').at[0] - grip(bell, 'contour').at[0] - 10) < 0.8); assert.ok(Math.abs(grip(tube, 'tubeL').value(tube, 20) - 1.1) < 1e-9);
  for (const [, d] of AFT) { const t = grip(d, 'throatD'), e = grip(d, 'exitD'), wall = gasWall(d); for (const [q, key, at] of [[t, 'throatD', t.at[0]], [e, 'exitD', e.at[0]]] as const) { const v = q.value(d, 0.5), moved = { ...d, [key]: v }; assert.ok(Math.abs(gasWall(moved)(grip(moved, key).at[0]) - wall(at) - 0.5) < 1e-6, key); assert.ok(Math.abs(getField(d, key) - q.value(d, 0)) < 1e-9); } }
});

test('the size lines of a second port, a blast tube and a circle of nozzles come with their words, and an old motor has its three', () => {
  const body = { x0: -0.6, x1: 0.65, tail: 0.06, wide: { x: 0.5, r: 0.118 }, case: { x: -0.45, r: 0.1 }, k: 1 }, eye = [0.4, 0.8, 2.4] as const; assert.deepEqual(sizeLines(body, eye).map((q) => q.key).sort(), ['case', 'dia', 'length']);
  const all = sizeLines({ ...body, more: [{ key: 'rear', x0: 0.2, x1: 0.45, text: 'second port 250 mm' }], circle: { x: 0.65, r: 0.05, text: 'circle ⌀ 100 mm' }, ring: 'ring ⌀ 236 mm' }, eye); assert.deepEqual(all.map((q) => q.key).sort(), ['case', 'circle', 'dia', 'length', 'rear']); assert.equal(all.find((q) => q.key === 'dia')!.text, 'ring ⌀ 236 mm');
  const rear = all.find((q) => q.key === 'rear')!, length = all.find((q) => q.key === 'length')!; assert.ok(Math.abs(rear.b[0] - rear.a[0] - 0.25) < 1e-12); assert.ok(rear.a[1] * length.a[1] + rear.a[2] * length.a[2] < 0, 'on the other side of the motor');
});

test('the closures page: the pins with and without their ring, and the plate with its holes', () => {
  const page = readFileSync(new URL('../src/content/docs/motor/closures.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' ').replaceAll('**', ''), says = (...t: string[]) => { for (const q of t) assert.ok(page.includes(q), `the page says ${q}`); }, d: MotorDesign = { ...S, joint: 'pins' }, j = pinsOf(d), w = wallStrengths(d), P = Math.min(w.case, w.dome), rise = ringOf(d);
  const of = (up: number, n = j.n) => { const q = radialPins({ ds: 2 * j.Ri, D: 2 * j.Ri, t: j.wall + up, caseMat: j.case, closureMat: j.closure, n, d: j.size, e: EDGE * j.size, t2: j.skirt, e2: EDGE * j.size, pinMat: PIN }).checks; return { by: Object.fromEntries(q.map((c) => [c.key, c])), least: q.reduce((a, b) => (b.allow.u / b.s < a.allow.u / a.s ? b : a)) }; }, bare = of(0), ring = of(rise), many = of(rise, 24), holds = (c: { s: number; allow: { u: number } }) => (c.allow.u / c.s).toFixed(1), F = (Math.PI * j.Ri ** 2 * P) / 1000;
  says(`a ${d.wall} mm wall and a bore of ${2 * j.Ri} mm`, `strength of ${d.uts} MPa at ${P.toFixed(1)} MPa`, `an ${j.skirt} mm skirt`, `end load is ${F.toFixed(0)} kN, or ${(F / 12).toFixed(1)} kN`, `With a ring: ${(j.wall + rise).toFixed(1)} mm`, `A ring only ${rise.toFixed(0)} mm thicker`); assert.deepEqual([j.n, j.size, bare.least.key, ring.least.key, many.least.key], [12, 10, 'sc', 'pin', 'net']);
  for (const [name, key] of [['Pin shear', 'pin'], ['Bearing in the case', 'bc'], ['Shear-out to the end of the case', 'sc'], ['Net section of the case between the holes', 'net'], ['Bearing in the skirt', 'bk']]) says(`| ${name} | ${(bare.by[key].s * P).toFixed(0)} MPa | ${(ring.by[key].s * P).toFixed(0)} MPa | ${ring.by[key].allow.u.toFixed(0)} MPa |`); says(`tear out of the end of the case at ${holds(bare.least)} MPa`, `to the pins, at ${holds(ring.least)} MPa`, `governs, at ${holds(many.least)} MPa`);
  const [one, two, four] = [1, 2, 4].map((nozzles) => plateByHand({ ...S, nozzles })), o = oneOf({ ...S, nozzles: 4 }); assert.ok(Math.abs(one.t - j.Ri * Math.sqrt((0.75 * P) / 570)) < 1e-9); assert.ok(Math.abs(four.t - one.t / Math.sqrt(1 - (4 * 2 * o.hole) / (2 * Math.PI * o.pitch))) < 1e-9);
  says(`must be ${one.t.toFixed(1)} mm thick`, `holes of ${(2 * o.hole).toFixed(1)} mm on a circle of ${o.pitch.toFixed(1)} mm radius`, `leave ${(100 * four.left).toFixed(0)}% of the metal`, `must be ${four.t.toFixed(1)} mm thick, ${(four.t / one.t).toFixed(1)} times`, `Two nozzles leave ${(100 * two.left).toFixed(0)}%, and need ${two.t.toFixed(1)} mm`, `is only ${(Math.SQRT2 * o.pitch - 2 * o.hole).toFixed(1)} mm wide`);
});

test('a charge of one plain shape looks outwards on every face too, or the contact shadows would shade what lies behind a cut', () => {
  const k = SANDBOX, shapes: MotorDesign[] = [{ ...k, port: { kind: 'slots', slots: 6, coreD: 60, slotW: 10, slotD: 130 } }, k, { ...k, port: { kind: 'circular', d: 80 } }, { ...k, port: { kind: 'circular', d: 80 }, segments: 3, ends: 2 }, { ...k, port: { kind: 'circular', d: 80 }, segments: 2, ends: 1 }];
  for (const d of shapes) for (const arc of [FULL, HALF, sectionOf(d)]) for (const y of [0, 12]) {
    const m = buildMotor(d, M, arc); m.setWeb(y, 0); const left = burnBackFor(d), kids = m.parts.charge.children as THREE.Mesh[], have = kids.reduce((s, o) => { const p = o.geometry.attributes.position, ix = o.geometry.index!; let v = 0; const at = (i: number) => [p.getX(i) + o.position.x, p.getY(i), p.getZ(i)]; for (let t = 0; t < ix.count; t += 3) { const [a, b, c] = [0, 1, 2].map((q) => at(ix.getX(t + q))); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return s + v; }, 0) * 1e9;
    if (!y && arc === FULL) assert.ok(Math.abs(have / left.propVolume - 1) < 0.01, `${JSON.stringify(d.port)}: ${have / left.propVolume}`); else assert.ok(have > 0.2 * left.propVolume, `${JSON.stringify(d.port)} ${y}: ${have / left.propVolume}`);
  }
});
