// The model for a CAD program and for any printer: a STEP file with closed solids that weigh what the meshes weigh, and a zip with an STL file for every piece. A CAD kernel has read these files too (docs/game-plan.md); here nothing but the files themselves is needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { ABOUT, MOST, PRINT, bentPort, printSet, solidsFor, stlFile, wayIn, type Mesh, type Part, type PrintSet, type Printing } from '../src/game/print.ts';
import { bodiesOf, cadFile } from '../src/game/cad.ts';
import { halved, lineOf, pointOn, through, type Body, type P2, type P3 } from '../src/lib/game/brep.ts';
import { crc32 } from '../src/lib/game/threemf.ts';
import { SANDBOX, setField } from '../src/lib/game/contract.ts';
import { STARTS, startFrom } from '../src/lib/game/handport.ts';
import { randomMotor } from '../src/lib/game/options.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';

const TAU = 2 * Math.PI, random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], less = (a: number[], b: number[]) => a.map((v, i) => v - b[i]);
const ready = (name: string) => { const b = buildTemplate(TEMPLATES.find((t) => t.name === name)!) as MotorDesign | { design: MotorDesign }; return 'design' in b ? b.design : b; };
const SEVEN = ready('Seven sticks'), STAR = { kind: 'star', points: 6, tipD: 130, valleyD: 60, open: 0.2, fillet: 4 } as const, ROUND = { kind: 'circular', d: 70 } as const;

// ---- what a solid weighs, from its faces alone: the sum of x·dy·dz over them, by a way round the edges of each ----

/** Points along an edge, in the direction in which it is used. */
function walk(b: Body, u: number, n = 180): P3[] {
  const e = b.e[Math.abs(u) - 1], c = e.c, A = b.v[e.a], B = b.v[e.b]; let p: P3[];
  if (c.k === 'line') p = [A, B]; else if (c.k === 'spline') { const a = c.s.u[0], z = c.s.u[c.s.u.length - 1]; p = Array.from({ length: n + 1 }, (_, i) => pointOn(c.s, a + ((z - a) * i) / n) as P3); }
  else { const s = less(A, c.c), t = cross(c.n, s), z = less(B, c.c); let w = Math.atan2(dot(z, t), dot(z, s)); if (e.a === e.b) w = TAU; else if (w <= 0) w += TAU; p = Array.from({ length: n + 1 }, (_, i) => c.c.map((v, d) => v + Math.cos((w * i) / n) * s[d] + Math.sin((w * i) / n) * t[d]) as P3); }
  assert.ok(Math.hypot(...less(p[0], A)) < 1e-4 && Math.hypot(...less(p[p.length - 1], B)) < 1e-4, 'an edge that misses its corners'); return u < 0 ? p.reverse() : p;
}
function weigh(b: Body): number {
  let sum = 0; const x0 = b.v[0][0]; // from a place in the solid, so that no large numbers cancel
  for (const f of b.f) {
    const s = f.s; if (s.k === 'drawn' || (s.k === 'cylinder' && Math.abs(s.n[0]) > 0.5)) continue; // it looks away from x
    if (s.k === 'between') { const row = f.loops[0].map((u) => ({ u, e: b.e[Math.abs(u) - 1] })).filter(({ e }) => e.c.k === 'spline' && Math.abs(b.v[e.a][0] - b.v[e.b][0]) < 1e-9), [q, w] = row, [P, Q] = [walk(b, Math.abs(q.u)), walk(b, Math.abs(w.u))]; assert.equal(row.length, 2); let v = 0;
      for (let i = 0; i + 1 < P.length; i++) for (const [t, k] of [[0, 1 / 6], [0.5, 4 / 6], [1, 1 / 6]]) { const at = (j: number, d: number) => P[j][d] + t * (Q[j][d] - P[j][d]), rise = (d: number) => (Q[i][d] + Q[i + 1][d] - P[i][d] - P[i + 1][d]) / 2; v += k * (at(i, 0) - x0) * ((at(i + 1, 1) - at(i, 1)) * rise(2) - (at(i + 1, 2) - at(i, 2)) * rise(1)); } sum += Math.sign(q.u) * v; continue; }
    /** What a surface that is turned adds up to, from its axis or its near end out to a point of it. */
    let H = (_: P3) => 0; if (s.k === 'cone') { const k = s.t * s.n[0]; H = (p) => { const r = Math.hypot(p[1] - s.o[1], p[2] - s.o[2]); return ((s.o[0] - x0) * r * r) / 2 + (r ** 3 / 3 - (s.r * r * r) / 2) / k; }; }
    if (s.k === 'turned') { const n = 2000, a = s.s.u[0], z = s.s.u[s.s.u.length - 1], row = Array.from({ length: n + 1 }, (_, i) => { const p = pointOn(s.s, a + ((z - a) * i) / n); return [p[0] - x0, Math.hypot(p[1] - s.o[1], p[2] - s.o[2])]; }); if (row[0][1] > row[n][1]) row.reverse(); let all = 0; for (let i = 0; i < n; i++) all += ((row[i][0] + row[i + 1][0]) / 2) * (row[i + 1][1] ** 2 - row[i][1] ** 2) / 2; H = (p) => (Math.hypot(p[0] - x0 - row[0][0], Math.hypot(p[1] - s.o[1], p[2] - s.o[2]) - row[0][1]) < 1e-3 ? 0 : all); }
    for (const loop of f.loops) {
      const p = loop.flatMap((u) => walk(b, u).slice(0, -1)); if (s.k === 'plane') { for (let i = 1; i + 1 < p.length; i++) sum += (((p[i][1] - p[0][1]) * (p[i + 1][2] - p[0][2]) - (p[i][2] - p[0][2]) * (p[i + 1][1] - p[0][1])) / 2) * ((p[0][0] + p[i][0] + p[i + 1][0]) / 3 - x0); continue; }
      if (s.k === 'cylinder') { const e2 = cross(s.n, [1, 0, 0]), q = p.map((v) => { const d = less(v, s.o); return [dot(d, s.n), Math.atan2(dot(d, e2), d[0])]; }); q.forEach(([h, a], i) => { const [g, c] = q[(i + 1) % q.length]; let t = c - a; t -= TAU * Math.round(t / TAU); const m = a + t / 2; sum -= ((h + g) / 2) * (s.o[0] - x0 + s.r * Math.cos(m)) * Math.cos(m) * s.r * t; }); continue; }
      const o = s.o, turn = p.map((v) => Math.atan2(v[2] - o[2], v[1] - o[1])); p.forEach((v, i) => { const w = p[(i + 1) % p.length]; if (Math.hypot(v[1] - o[1], v[2] - o[2]) < 1e-6 || Math.hypot(w[1] - o[1], w[2] - o[2]) < 1e-6) return; let t = turn[(i + 1) % p.length] - turn[i]; t -= TAU * Math.round(t / TAU); if (Math.abs(t) > 1e-9) sum += ((H(v) + H(w)) / 2) * t; });
    }
  } return sum;
}
const meshVolume = ({ v, t }: Mesh) => { let s = 0; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [3 * t[i], 3 * t[i + 1], 3 * t[i + 2]]; s += (v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) + v[a + 1] * (v[b + 2] * v[c] - v[b] * v[c + 2]) + v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c])) / 6; } return s; };
/** Every edge has a face on both sides, passed once each way; every loop is closed; and the solid is as large as the mesh. */
function solid(p: Part, say: string) {
  const made = bodiesOf(p); assert.equal(made.length, p.n > 1 ? p.meshes.length : 1, say);
  for (const q of made) {
    for (const b of q.bodies) { const use = b.e.map(() => [0, 0]); for (const f of b.f) for (const l of f.loops) l.forEach((u, i) => { use[Math.abs(u) - 1][u > 0 ? 0 : 1]++; const w = l[(i + 1) % l.length], end = (k: number) => (k > 0 ? b.e[k - 1].b : b.e[-k - 1].a); assert.equal(end(u), end(-w), `${say}: a loop with a gap`); }); assert.ok(use.every(([a, z]) => a === 1 && z === 1), `${say}: an edge without its two faces`); }
    const V = q.bodies.reduce((s, b) => s + weigh(b), 0), all = (p.n > 1 ? [p.meshes[q.piece]] : p.meshes).map(meshVolume), M = all.reduce((s, v) => s + v, 0), low = all.length > 1 ? Math.max(...all) : M; // the pieces of a mesh reach into each other a little
    assert.ok(V > low * 0.994 && V < M * 1.006, `${say}: ${V.toFixed(2)} mm³, and the mesh has ${M.toFixed(2)}`);
  } return made;
}

test('every part of every ready-made motor is a closed solid, as large as its mesh', () => { for (const t of TEMPLATES) for (const cut of [true, false]) for (const p of printSet(ready(t.name), { ...PRINT, cut }).parts) assert.ok(!solid(p, `${t.name} ${cut ? 'cut' : 'whole'}, ${p.name}`)[0].flat); });
test('so is a charge drawn by hand, with several nozzles, a taper, grooves, two ports, sticks or segments', () => {
  const list: [string, MotorDesign, Partial<Printing>?][] = [...STARTS.flatMap((s): [string, MotorDesign][] => [[s.key, startFrom(SANDBOX, s.key)], [`${s.key}, taper`, { ...startFrom(SANDBOX, s.key), draft: 4 }]]), ...[2, 3, 6].map((nozzles): [string, MotorDesign] => [`${nozzles} nozzles`, { ...SANDBOX, nozzles }]), ['taper', { ...SANDBOX, port: STAR, draft: 4 }], ['grooves', { ...SANDBOX, port: STAR, grooves: { n: 3, width: 12, d: 150 } }], ['two ports', { ...SANDBOX, port: STAR, rear: { port: ROUND, share: 0.35 } }], ['segments', { ...SANDBOX, segments: 4, ends: 1 }], ['rod', { ...ready('Rod and tube'), nozzles: 4 }], ...[1, 2, 3, 4, 5, 6, 7].map((n): [string, MotorDesign, Partial<Printing>] => [`${n} sticks, small and with wide gaps`, { ...SEVEN, port: { ...SEVEN.port, sticks: n } as MotorDesign['port'] }, { gap: 0.4, longest: 100 }]), ['two thick sticks', { ...SEVEN, port: { ...SEVEN.port, sticks: 2, stickD: 85, stickBore: 79 } as MotorDesign['port'] }]];
  for (const [name, d, o] of list) for (const cut of [true, false]) for (const p of printSet(d, { ...PRINT, ...o, cut }).parts) assert.ok(p.meshes.every((m) => meshVolume(m) > 0), `${name}, ${p.name}: a piece that is inside out`), solid(p, `${name} ${cut ? 'cut' : 'whole'}, ${p.name}`);
});
test('so are a motor with each front end and the sized plug, and every part is in the STEP file', () => {
  const fronts: [string, MotorDesign][] = [...(['flat', 'ring', 'bolts', 'thread', 'pins'] as const).flatMap((kind) => (kind === 'flat' ? [{ kind }] : (['flat', 'dished'] as const).flatMap((lid) => (['out', 'in', 'both'] as const).filter((ring) => kind !== 'bolts' || ring === 'out').map((ring) => ({ kind, lid, ...(ring === 'out' ? {} : { ring }) })))).map((front): [string, MotorDesign] => [Object.values(front).join(' '), { ...SANDBOX, front } as MotorDesign])), ['the sized plug', { ...SANDBOX, plug: {} }], ['a wound case', setField({ ...SANDBOX, caseMat: 'carbon', front: { kind: 'pins' } }, 'caseOd', 150)]];
  for (const [name, d] of fronts) for (const cut of [true, false]) { const set = printSet(d, { ...PRINT, cut }), keys = set.parts.map((p) => p.key); assert.equal(keys.includes('lid'), !!d.front && d.front.kind !== 'flat', name); assert.equal(keys.includes('lock'), d.front?.kind === 'ring', name); for (const p of set.parts) assert.ok(!solid(p, `${name} ${cut ? 'cut' : 'whole'}, ${p.name}`)[0].flat, `${name}, ${p.name}: flat faces where round ones belong`);
    const text = cadFile(set, { ...PRINT, cut, together: true }, name); for (const p of set.parts) assert.ok(text.includes(p.name), `${name}: ${p.name} in the STEP file`); }
});
test('so are motors drawn at random', () => { const r = random(77); for (let i = 0; i < 16; i++) for (const p of printSet(randomMotor(r), { ...PRINT, cut: i % 3 > 0, longest: i % 2 ? 200 : 300, gap: 0.1 + (i % 4) / 10 }).parts) solid(p, `#${i}, ${p.name}`); });
test('round is round: a dome is one smooth face, and the points of a curve lie on its line', () => {
  const oval = (n: number) => Array.from({ length: n + 1 }, (_, i): P2 => [30 * Math.cos((Math.PI * i) / 2 / n), 40 * Math.sin((Math.PI * i) / 2 / n)]).slice(1), o: P2[] = [[0, 8], [29, 8], ...oval(30).filter(([, r]) => r > 8.5)], l = lineOf(o), s = l.s.find(Boolean)!; assert.equal(l.s.filter(Boolean).length, 1); const a = s.u[0], z = s.u[s.u.length - 1];
  for (let i = 0; i <= 400; i++) { const [x, r] = pointOn(s, a + ((z - a) * i) / 400), off = Math.abs(Math.hypot(x / 30, r / 40) - 1) * 30; assert.ok(off < 0.02, `${off} mm beside the ellipse`); }
  const q = through([[0, 0], [1, 2], [3, 3], [5, 1]]), [f, g] = halved(q, 2.9); for (let i = 0; i <= 50; i++) { const u = (q.u[3] * i) / 50, w = u < 2.9 ? pointOn(f, u) : pointOn(g, u), v = pointOn(q, u); assert.ok(Math.hypot(w[0] - v[0], w[1] - v[1]) < 1e-9); }
  const kinds = new Set(printSet(ready('Workhorse'), PRINT).parts.flatMap((p) => bodiesOf(p).flatMap((b) => b.bodies.flatMap((c) => c.f.map((h) => h.s.k))))); for (const k of ['plane', 'cylinder', 'cone', 'turned']) assert.ok(kinds.has(k as never), k); const faces = printSet(ready('Workhorse'), PRINT).parts.map((p) => bodiesOf(p)[0].bodies[0].f.length); assert.ok(Math.max(...faces) < 200, `${faces}`);
});

// ---- the STEP file ----

interface Entity { kind: string; text: string; refs: number[] }
/** Reads a file as far as its grammar goes: strings, brackets, one statement after another, and every number that is named. */
function read(file: string) {
  assert.ok(file.startsWith('ISO-10303-21;') && file.trimEnd().endsWith('END-ISO-10303-21;') && /^[\x20-\x7e\r\n]*$/.test(file), 'plain letters from the first line to the last');
  const state: string[] = []; let now = '', depth = 0, quoted = false; for (const c of file.replace(/\/\*[^]*?\*\//g, '')) { if (c === "'") quoted = !quoted; if (!quoted) { if (c === '(') depth++; if (c === ')') assert.ok(--depth >= 0, now.slice(-80)); if (c === ';') { assert.equal(depth, 0, now); state.push(now.trim()); now = ''; continue; } } now += c; } assert.ok(!quoted && !depth && !now.trim());
  const a = state.indexOf('DATA'), z = state.indexOf('ENDSEC', a), all = new Map<number, Entity>(); assert.ok(a > 0 && z > a && state[state.length - 1] === 'END-ISO-10303-21'); for (const s of state.slice(a + 1, z)) { const m = /^#(\d+)\s*=\s*([A-Z_0-9]*)\s*(\([^]*\))$/.exec(s); assert.ok(m, s); const bare = m[3].replace(/'(?:[^']|'')*'/g, "''"); assert.ok(!/NaN|Infinity|undefined|null/.test(bare), s); assert.ok(!all.has(+m[1]), `#${m[1]} twice`); all.set(+m[1], { kind: m[2], text: m[3], refs: [...bare.matchAll(/#(\d+)/g)].map((q) => +q[1]) }); }
  for (const [k, e] of all) for (const r of e.refs) assert.ok(all.has(r), `#${k} names #${r}, which is not there`); return { head: state.slice(0, a), all, of: (kind: string) => [...all.values()].filter((e) => e.kind === kind) };
}
/** The name of a thing: the second text in it, after its key. */
const names = (e: Entity[]) => e.map((q) => /'(?:[^']|'')*','((?:[^']|'')*)'/.exec(q.text)![1].replace(/''/g, "'"));
/** The numbers of a point or a direction. */
const nums = (all: Map<number, Entity>, k: number) => all.get(k)!.text.match(/\(([^()]*)\)/)![1].split(',').map(Number);
function checkStep(s: PrintSet, o: Printing, name: string) {
  const text = cadFile(s, o, name), f = read(text), head = f.head.join('\n'), solids = solidsFor(s, false); assert.ok(s.scale <= MOST); assert.match(head, /FILE_SCHEMA\(\('AUTOMOTIVE_DESIGN/); for (const t of [`Scale 1:${(1 / s.scale).toFixed(1)}.`, ...ABOUT.split(/(?<=\.) /)]) { assert.ok(head.includes(t), `the head does not say: ${t}`); for (const p of f.of('PRODUCT')) assert.ok(p.text.includes(t), `a part does not say: ${t}`); }
  // millimetres, one assembly, and a named and coloured solid for each part
  assert.match(text, /SI_UNIT\(\.MILLI\.,\.METRE\.\)/); const put = f.of('NEXT_ASSEMBLY_USAGE_OCCURRENCE'); assert.deepEqual(names(put), solids.map((q) => q.name)); const products = names(f.of('PRODUCT')); assert.equal(products[0].length > 0 && new Set(products).size, products.length); s.parts.forEach((p, i) => assert.ok(products.includes(`${i + 1} ${p.name}`), p.name));
  const breps = f.of('MANIFOLD_SOLID_BREP'), shells = f.of('CLOSED_SHELL'); assert.ok(breps.length >= s.parts.length && breps.length === shells.length && f.of('STYLED_ITEM').length === breps.length); const colours = new Set(f.of('COLOUR_RGB').map((e) => '#' + e.text.split(',').slice(1).map((v) => Math.round(255 * parseFloat(v)).toString(16).padStart(2, '0')).join(''))); for (const p of s.parts) assert.ok(colours.has(p.color.toLowerCase()), p.color);
  for (const shell of shells) { // each edge twice, once each way
    const use = new Map<number, number[]>(); for (const k of shell.refs) { const face = f.all.get(k)!; assert.equal(face.kind, 'ADVANCED_FACE'); assert.match(f.all.get(face.refs.at(-1)!)!.kind, /^(PLANE|CYLINDRICAL_SURFACE|CONICAL_SURFACE|SURFACE_OF_REVOLUTION|SURFACE_OF_LINEAR_EXTRUSION|B_SPLINE_SURFACE_WITH_KNOTS)$/);
      for (const b of face.refs.slice(0, -1)) { const bound = f.all.get(b)!; assert.match(bound.kind, /^FACE_(OUTER_)?BOUND$/); const way = /\.T\.\)$/.test(bound.text) ? 1 : -1; for (const r of f.all.get(bound.refs[0])!.refs) { const e = f.all.get(r)!; assert.equal(e.kind, 'ORIENTED_EDGE'); use.set(e.refs[0], [...(use.get(e.refs[0]) ?? []), way * (/\.T\.\)$/.test(e.text) ? 1 : -1)]); } } }
    for (const [k, u] of use) assert.deepEqual(u.sort(), [-1, 1], `edge #${k}`);
  }
  let far = 0; for (const e of f.of('EDGE_CURVE')) { const [a, b, c] = e.refs, [p, q] = [a, b].map((v) => nums(f.all, f.all.get(v)!.refs[0])), line = f.all.get(c)!; far = Math.max(far, ...p.map(Math.abs), ...q.map(Math.abs)); if (line.kind !== 'CIRCLE') continue; const r = Number(/([\d.E+-]+)\)$/.exec(line.text)![1]), m = nums(f.all, f.all.get(line.refs[0])!.refs[0]); for (const v of [p, q]) assert.ok(Math.abs(Math.hypot(...less(v, m)) - r) < 1e-4, 'a corner beside its circle'); }
  assert.ok(far <= o.longest, `${far} mm`); assert.equal(cadFile(s, o, name), text, 'the same motor, the same file'); return f;
}
test('the STEP file is sound: its grammar, its names and colours, and each edge between two faces', () => {
  checkStep(printSet({ ...ready('Workhorse'), paint: 'orange' }), { ...PRINT, together: true }, 'An owner’s "motor", 100% <new>; (a)'); checkStep(printSet(startFrom({ ...SANDBOX, nozzles: 4 }, STARTS[0].key), { ...PRINT, cut: false }), { ...PRINT, cut: false }, 'Drawn'); checkStep(printSet({ ...SANDBOX, port: STAR, draft: 4, segments: 3 }), PRINT, 'Taper'); checkStep(printSet(ready('Rod and tube')), { ...PRINT, together: true }, 'Rod');
});
test('several nozzles are one part each, used several times, and the model stays small in every format', () => { const s = printSet({ ...SANDBOX, nozzles: 4 }, { ...PRINT, cut: false, longest: 9000 }), f = read(cadFile(s, { ...PRINT, together: true }, 'Four')); assert.equal(s.scale, MOST); assert.equal(f.of('MANIFOLD_SOLID_BREP').length, s.parts.length); assert.equal(f.of('NEXT_ASSEMBLY_USAGE_OCCURRENCE').length, solidsFor(s, true).length); assert.ok(solidsFor(s, true).length > s.parts.length); });
test('a smooth port that gets wider is said in the window, and any other is not', () => { const d = startFrom(SANDBOX, 'flower'); assert.ok(!bentPort(printSet(d)) && !bentPort(printSet({ ...SANDBOX, port: STAR, draft: 4 })) && bentPort(printSet({ ...d, draft: 4 }))); });

// ---- the STL files ----

test('the zip has a text and an STL file for every piece: closed, and as large as in the 3MF file', async () => {
  for (const [d, o] of [[SANDBOX, PRINT], [{ ...SANDBOX, nozzles: 3 }, { ...PRINT, together: true, cut: false }], [ready('Seven sticks'), PRINT]] as [MotorDesign, Printing][]) {
    const s = printSet(d, o), b = await stlFile(s, o, 'Näme'), v = new DataView(b.buffer, b.byteOffset, b.length), end = b.length - 22, files = new Map<string, Buffer>(); assert.equal(v.getUint32(end, true), 0x06054b50); let at = v.getUint32(end + 16, true);
    for (let i = 0; i < v.getUint16(end + 10, true); i++) { const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), n = v.getUint16(at + 28, true), from = v.getUint32(at + 42, true), name = new TextDecoder().decode(b.subarray(at + 46, at + 46 + n)), data = b.subarray(from + 30 + n, from + 30 + n + size), raw = Buffer.from(how ? inflateRawSync(data) : data); assert.equal(crc32(raw), v.getUint32(at + 16, true)); files.set(name, raw); at += 46 + n; }
    const solids = solidsFor(s, o.together), list = [...files.keys()], text = files.get('read-me.txt')!.toString('utf8'); assert.equal(list[0], 'read-me.txt'); assert.equal(files.size, solids.length + 1); assert.equal(list[1], '1-case.stl'); list.slice(1).forEach((n, i) => assert.ok(/^[a-z0-9-]+\.stl$/.test(n) && n.startsWith(`${parseInt(solids[i].name)}-`), n));
    assert.ok(text.includes('Näme') && text.includes(ABOUT.split('. ')[0]) && text.includes(`Scale 1:${(1 / s.scale).toFixed(1)}.`)); for (const t of ABOUT.split(/(?<=\.) /)) assert.ok(text.includes(t), t); for (const p of s.parts) assert.ok(text.includes(p.name) && text.includes(p.color) && text.includes(wayIn(p)), p.name); for (const n of list.slice(1)) assert.ok(/-1-of-|-\d+-of-/.test(n) || text.includes(n), n);
    solids.forEach((q, i) => { const f = files.get(list[i + 1])!, n = f.readUInt32LE(80), head = f.toString('latin1', 0, 80); assert.ok(f.length === 84 + 50 * n && n === q.t.length / 3 && !/^solid/i.test(head) && /^Display model, scale 1:[\d.]+, mm\. No threads, no seals\. Not motor hardware\.\s*$/.test(head), head); const edges = new Map<string, number>(); let vol = 0;
      for (let k = 0; k < n; k++) { const at = 84 + 50 * k, p = [1, 2, 3].map((j) => [0, 4, 8].map((c) => f.readFloatLE(at + 12 * j + c))), key = [1, 2, 3].map((j) => f.toString('latin1', at + 12 * j, at + 12 * j + 12)), w = cross(less(p[1], p[0]), less(p[2], p[0])), out = [0, 4, 8].map((c) => f.readFloatLE(at + c)); vol += dot(p[0], cross(p[1], p[2])) / 6; if (Math.hypot(...w) > 1e-3) assert.ok(dot(w, out) / Math.hypot(...w) > 0.99, 'a normal that looks elsewhere'); for (let j = 0; j < 3; j++) { const [a, z] = [key[j], key[(j + 1) % 3]], up = a < z; edges.set(up ? a + z : z + a, (edges.get(up ? a + z : z + a) ?? 0) + (up ? 1000 : 1001)); } }
      const open = [...edges.values()].filter((c) => c % 2001).length, M = meshVolume(q); assert.equal(open, 0, `${list[i + 1]} is open`); assert.ok(Math.abs(vol / M - 1) < 1e-4, `${list[i + 1]}: ${vol} and ${M}`); });
    assert.deepEqual(Buffer.from(await stlFile(s, o, 'Näme')), Buffer.from(b));
  }
});

test('the page takes the writer of STEP files only when it is asked for', () => {
  const dir = new URL('../src/game/', import.meta.url), all = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts')); for (const f of all) { const text = readFileSync(new URL(f, dir), 'utf8'); if (f !== 'cad.ts') assert.ok(!/^\s*import [^;]*from '[^']*\/(cad|step|brep)\.ts'/m.test(text), `${f} loads it at once`); }
  const box = readFileSync(new URL('printbox.ts', dir), 'utf8'); assert.match(box, /await import\('\.\/cad\.ts'\)/); for (const w of ['3MF', 'STL', 'STEP']) assert.ok(box.includes(`name: '${w}'`), w); assert.match(readFileSync(new URL('find.ts', dir), 'utf8'), /words: '[^']*\b3d print\b[^']*\bcad\b[^']*\bstl\b[^']*\bstep\b/);
});
