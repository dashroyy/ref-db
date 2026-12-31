// Propellant that stands free in the gas: a rod in a tube, and a bundle of tubular sticks. The skins that are drawn are closed at every moment of the burn and hold as much propellant as the calculation says;
// the cutaway goes through the axis of a stick or between two; and the grid that holds them fits, weighs something and leaves the gas its way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FULL, HALF, arcAt, buildMotor, sectionOf, type Arc } from '../src/game/geometry.ts';
import { freeMesh } from '../src/game/freemesh.ts';
import { makeMaterials } from '../src/game/materials.ts';
import { freeAt, frontAt, isFree, stickRoom, sticksAt } from '../src/lib/grain.ts';
import { bodiesOf, chord, cutOf, gapsIn, gasOf, isLoose } from '../src/lib/game/free.ts';
import { barsVolume, holdersOf, openOf, waysOf } from '../src/lib/game/grid.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { aheadOf, fire, grainOd, metalOf, nozzlesOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { at200, sizeOf, solidsOf, volumeOf, type Pt } from '../src/lib/game/outline.ts';
import { scaled } from '../src/lib/game/size.ts';
import { LATER, SANDBOX, burnBackOf, rangeOf, review, setPort } from '../src/lib/game/contract.ts';
import { CHOICES, choicesOf, randomMotor } from '../src/lib/game/options.ts';
import { bareCase, bondOf, contacts, heatOf } from '../src/lib/game/heat.ts';
import { hotWall } from '../src/lib/game/hotwall.ts';
import { coolSay, coverSay, freeWeb, gridSay, heatHint, passageOf, webSay } from '../src/lib/game/freewords.ts';
import { FREE } from '../src/lib/game/freemake.ts';
import { resultsOf, whatIf, type Change } from '../src/lib/game/results.ts';
import { basisOf, conditions, explain, fireUnit, makeUnit, noShop, robustness, setMake } from '../src/lib/game/make.ts';
import { manufacture, plan, stepsOf } from '../src/lib/game/plan.ts';
import { billOf, coreOf } from '../src/lib/game/cost.ts';
import { ROWS } from '../src/lib/game/company.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';
import { entriesOf } from '../src/game/find.ts';
import { PRINT, printSet } from '../src/game/print.ts';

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
/** The volume of a mesh of the display model, mm³. */
const weighed = ({ v, t }: { v: number[]; t: number[] }) => { let vol = 0; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => new THREE.Vector3(v[3 * t[i + j]], v[3 * t[i + j] + 1], v[3 * t[i + j] + 2])); vol += a.dot(b.cross(c)) / 6; } return vol; };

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

test('the cutaway goes through the axis of a stick or past it between two, with one nozzle and with several', () => {
  for (const [name, d] of SHAPES) if (d.port.kind === 'sticks') { const { from, to } = sectionOf(d), most = d.port.stickD / 2 + 1e-9; for (const th of [from, to]) for (const q of bodiesOf(d)) { const off = Math.abs(q.z * Math.cos(th) - q.y * Math.sin(th)); assert.ok(off < 1e-6 || off >= most * 0.999 || q.y * Math.cos(th) + q.z * Math.sin(th) < 0, `${name}: a stick is cut beside its axis, ${off.toFixed(1)} mm off`); } }
  for (const [name, d] of SHAPES) for (const th of [0, Math.PI, 0.3]) for (const y of [0, 0.4 * freeAt(d.port, 0).web]) { // on every plane the propellant and the gas fill the tube, and never lie on each other
    const R = grainOd(d) / 2, area = (list: { x0: number; x1: number; r0: number; r1: number }[]) => list.reduce((s, q) => s + (q.x1 - q.x0) * (q.r1 - q.r0), 0); near(area(cutOf(d, y, th)) + area(gasOf(d, y, th)), R * d.grainLength, 1e-9, `${name} at ${th}`); }
  assert.deepEqual(chord({ y: 50, z: 0 }, 10, 30, 0), [[20, 40], [60, 80]]); assert.deepEqual(chord({ y: 0, z: 40 }, 10, 30, 0), []); assert.deepEqual(gapsIn([[20, 40], [60, 80]], 94), [[0, 20], [40, 60], [80, 94]]);
});

test('the grid fits between the charge, the insulation and the nozzle, leaves the bores open, and weighs what is drawn', () => {
  const r = random(41), all: [string, MotorDesign][] = [...SHAPES]; for (let i = 0; all.length < SHAPES.length + 60; i++) { const d = randomMotor(r); if (isFree(d.port)) all.push([`random ${i}`, d]); }
  for (const [name, d] of all) {
    const e = at200(d), L = e.grainLength / 2, hold = holdersOf(d), R = grainOd(e) / 2, o = openOf(d)!; assert.equal(hold.length, 2, name); assert.ok(hold[0].x1 < -L && hold[1].x0 > L, `${name}: it touches the charge`);
    for (const h of hold) for (const q of h.rings) for (const [, y] of q.outline) assert.ok((q.at ?? 0) + y <= R - 0.2, `${name}: ${h.end} reaches into the insulation`);
    if (d.port.kind === 'sticks') for (const h of hold) { const seat = h.rings[1].outline; assert.ok(seat[0][1] > e.port.stickBore! / 2 && Math.max(...seat.map((q) => q[1])) < e.port.stickD! / 2, `${name}: a ring stands in the bore of a stick`); }
    assert.ok(o.open > 0 && o.open < o.port && o.open > 0.6 * o.port, `${name}: ${o.open} of ${o.port}`); near(o.port, burnBackOf(d, 40, 32).portArea0, 0.002, `${name}: the port`); near(o.ratio, o.open / o.throat, 1e-9, name);
    const drawn = solidsOf(d).filter((s) => s.part === 'grid').reduce((s, q) => s + volumeOf(q.outline) * (q.n && q.at !== undefined ? q.n : 1), 0), bars = hold.reduce((s, h) => s + barsVolume(h), 0); if (hold.every((h) => h.rings.every((q) => !q.n))) near(massOf(d, 0).parts.grid!, (drawn + bars) * sizeOf(d) ** 3 * 7850e-9, 0.02, `${name}: mass`); assert.ok(massOf(d, 0).parts.grid! > 0);
  }
  assert.equal(holdersOf(SANDBOX).length, 0); assert.equal(openOf(SANDBOX), null); assert.equal(massOf(SANDBOX, 0).parts.grid, undefined); assert.equal(buildMotor({ ...SANDBOX, name: undefined }, M, FULL).parts.grid.children.length, 0);
  // the ways of the gas that the inside views are drawn in: inside the insulation, and as wide as the gas on the cut. The arms that hold a rod lie in this plane, so the gas passes beside it there
  for (const [name, d] of SHAPES) for (const y of [0, 0.5 * freeWeb(d)]) { const R = grainOd(d) / 2, L = d.grainLength / 2, ways = waysOf(d, y), mid = ways.filter(([a, b]) => a < 0 && b > 0).reduce((s, q) => s + q[3] - q[2], 0), gas = [0, Math.PI].reduce((s, th) => s + gasOf(d, y, th).filter((q) => q.x0 < 0 && q.x1 > 0).reduce((t, q) => t + q.r1 - q.r0, 0), 0); near(mid, gas, 1e-6, `${name}: the ways in the middle`); assert.ok(ways.every(([a, b, u, v]) => b > a && v > u && Math.max(-u, v) <= R + 1e-6)); assert.ok(ways.some(([, b]) => b > L + 1) && ways.some(([a]) => a < -L - 1) || d.port.kind === 'rod', `${name}: no way through the holders`); }
});

test('nothing is built again while it burns: the skins of the pieces keep their arrays, and go when they are gone', () => {
  for (const [name, d] of SHAPES) for (const arc of [FULL, sectionOf(d)]) {
    const m = buildMotor({ ...d, name: undefined }, M, arc), kids = () => m.parts.charge.children as THREE.Mesh[], was = kids().map((o) => [o.geometry, o.geometry.attributes.position.array]), count = m.group.children.length, web = freeWeb(d), last = burnBackOf(d, 40, 32).burnout;
    for (const y of [0, 0.3 * web, 0.9 * web, last * 0.999, 0]) { m.setWeb(y, y ? 1 : 0); assert.ok(kids().every((o, i) => o.geometry === was[i][0] && o.geometry.attributes.position.array === was[i][1]) && kids().length === was.length && m.group.children.length === count, `${name}: built again at ${y}`); }
    m.setWeb(last + 1, 0); assert.ok(kids().every((o) => !o.visible), `${name}: something is left`); assert.ok(m.parts.grid.children.length >= 2 && m.parts.grid.children.every((o) => o.visible), `${name}: the grid stays`); m.dispose();
  }
});

test('round sticks the wall is bare from ignition and the gas rushes past it; round a rod only the tube covers it', () => {
  const at = (d: MotorDesign, tempC = 60) => { const bb = burnBackOf(d), f = fire(d, { tempC, holds: true }, bb); return { bb, f, bond: bondOf(d, f, metalOf(d).heat) }; };
  for (const d of [sticks(7, 59, 20), sticks(1, 160, 60), sticks(3, 80, 30, { ends: 2 })]) {
    const { f, bond, bb } = at(d); assert.ok(bareCase(d)); assert.equal(contacts(d, f).usual, 0); const slow = bondOf({ ...d, port: { kind: 'circular', d: 60 } }, aheadOf(f, 1e3), metalOf(d).heat); // the same gas behind a crack all along a bonded charge: bare from ignition too, but with the whole tube to itself
    if (f.peak > 2) near(bond.tube.peak, slow.tube.peak, 0.1, 'as hot as with a wall that is bare from ignition'); else assert.ok(bond.tube.peak > 1.05 * slow.tube.peak && bond.tube.peak < 1.2 * slow.tube.peak, `at a low pressure the gas glows little (since version 7), so there the rush counts: ${bond.tube.peak} against ${slow.tube.peak}`); assert.ok(bond.tube.worn > 3 * slow.tube.worn, `${bond.tube.worn} against ${slow.tube.worn}`); assert.ok(bond.tube.peak > bondOf({ ...d, ends: 0, port: { kind: 'circular', d: 60 } }, f, metalOf(d).heat).tube.peak + 50, 'far hotter than a wall that is covered until the end'); assert.deepEqual(hotWall(d, f, bb.web).tube.peak, hotWall(d, f).tube.peak); // a crack in a stick lays nothing bare that was covered
    const h = heatOf(d, f, []); for (const x of [-300, 0, 300]) for (const th of [0.5, 2, 4]) near(h.outside(f.burnTime + 60, x, th), h.outside(f.burnTime + 60, 0, 0), 1e-6, 'the same all round and all along');
  }
  const thin = at(sticks(7, 59, 20, { insulation: 3 })).bond.tube.peak, thick = at(sticks(7, 59, 20)).bond.tube.peak, quick = at(sticks(7, 53, 26)).bond.tube.peak; assert.ok(thin > thick + 30 && quick < thick - 10, `${thin} ${thick} ${quick}`); // what the advice says helps
  const d = rod(120, 68), { f, bond } = at(d), web = grainOd(d) / 2 - 60, fr = f.frames, i = fr.findIndex((q) => q.yAft >= web * 0.98); assert.ok(!bareCase(d)); assert.ok(contacts(d, f).usual > 0.9 * fr[i].t && contacts(d, f).usual <= f.burnTime);
  const long = at(rod(150, 100)), wide = at(rod(150, 40)); assert.ok(contacts(rod(150, 100), long.f).usual < 0.7 * long.f.burnTime && long.bond.tube.peak > wide.bond.tube.peak + 20, 'a rod that outlasts its tube burns beside a bare wall'); assert.ok(at(rod(120, 68, { ends: 1 })).bond.tube.peak > bond.tube.peak + 50); assert.equal(contacts(rod(120, 68, { ends: 1 }), f).usual, 0);
});

test('the review, the results and the panels speak of these charges, and say what to do', () => {
  const said = (d: MotorDesign) => { const bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, bb), m = massOf(d, f.propMass); return { checks: review(d, bb).checks, rows: resultsOf({ d, bb, f, tempC: 20, dry: m.dry }) }; };
  for (const [name, d] of SHAPES) {
    const { checks, rows } = said(d), all = [...checks.flatMap((c) => c.working), ...rows.flatMap((r) => [r.say, ...r.how])], loose = d.port.kind === 'sticks'; assert.ok(all.every((t) => t && !/undefined|NaN|null/.test(t)), name);
    for (const t of all) assert.ok(!(loose ? /the flame (first )?reaches the case|One piece|the segments|port to the case|bad bond|long, thin star|burning ends leave/ : /One piece|the segments|long, thin star|gaps/).test(t), `${name}: ${t}`);
    const heat = checks.find((c) => c.key === 'heat')!.working.join(' '), bond = rows.find((r) => r.key === 'bond')!.how.join(' '); for (const t of [heat, bond, heatHint(d)]) assert.ok(t.includes('make the insulation thicker') && t.includes(coverSay(d)[0]), `${name}: ${t}`); assert.ok(checks.find((c) => c.key === 'port')!.working.includes(gridSay(d)) && rows.find((r) => r.key === 'port')!.how.includes(gridSay(d)), name); assert.ok(gridSay(d).includes(openOf(d)!.ratio.toFixed(2)));
  }
  assert.match(coverSay(rod(150, 100))[2], /31\.0 mm to burn when the tube is gone/); assert.equal(coverSay(rod(120, 68)).length, 2); assert.match(coolSay(rod(150, 100)), /thinner/); assert.match(coolSay(rod(120, 68, { ends: 1 })), /leave out the burning ends/); assert.match(webSay(sticks(7, 59, 20)), /9\.8 mm/);
  assert.match(gridSay(sticks(7, 60, 12, { throatD: 105, exitD: 180 })), /thinner sticks or a wider bore/); near(passageOf(rod(120, 68), Math.PI * (60 ** 2 - 34 ** 2)), 52, 1e-9, 'the gap of a rod is as wide as its hydraulic diameter');
  for (const key of ['zones', 'rear', 'draft']) for (const [, d] of SHAPES) { const c = CHOICES.find((q) => q.key === key)!; assert.equal(c.shown!(d), false, key); assert.equal(c.shown!(SANDBOX), true, key); assert.ok(!choicesOf(c.part, d).includes(c)); }
  assert.ok(entriesOf(SHAPES[0][1], null).some((e) => e.name === 'Support grid') && !entriesOf(SANDBOX, null).some((e) => e.name === 'Support grid'));
});

test('a charge in pieces has tools, work and days of its own, and pays for its grid; the others cost what they did', () => {
  const S7 = sticks(7, 59, 20), S1 = sticks(1, 160, 60), R1 = rod(120, 68), star: MotorDesign = { ...S7, port: SANDBOX.port }, days = (d: MotorDesign, key: string) => stepsOf(d, 120).find((q) => q.key === key)!, bill = (d: MotorDesign, again = 0) => billOf(d, massOf(d, 30).parts, 30, 120, { ...noShop(), recast: again }), row = (d: MotorDesign, key: string) => bill(d).rows.find((q) => q.key === key);
  assert.deepEqual([SANDBOX, setPort(SANDBOX, 'circular'), setPort(SANDBOX, 'star'), setPort(SANDBOX, 'end')].map((d) => [coreOf(d).cost, coreOf(d).days]), [[3600, 35], [1500, 15], [3600, 35], [0, 0]]); for (const d of [SANDBOX, star]) { assert.equal(row(d, 'grid'), undefined); assert.ok(!stepsOf(d, 120).some((q) => q.key === 'grid')); assert.deepEqual(days(d, 'cast').after, ['line', 'core']); }
  assert.deepEqual([coreOf(S7), coreOf(R1)].map((q) => [q.cost, q.days]), [[FREE.sticks.tool, FREE.sticks.days], [FREE.rod.tool, FREE.rod.days]]); assert.equal(coreOf(S1).cost, coreOf(S7).cost); // one tool for all of them
  for (const d of [S7, R1]) { const g = row(d, 'grid')!; assert.ok(g.each > 300 && g.each < 900 && g.once === 0); assert.ok(ROWS[g.key]); near(bill(d).total, bill(d).rows.reduce((s, q) => s + q.once + 120 * q.each, 0), 1e-9, 'the sum'); } assert.ok(row(S7, 'charge')!.each > row(S1, 'charge')!.each + 300);
  assert.ok(bill(S7, 1).rework < 0.3 * bill(R1, 1).rework, 'only the stick with the crack is made again');
  assert.deepEqual(days(S7, 'cast').after, ['core']); assert.ok(days(S7, 'fit').after.includes('line') && days(S7, 'fit').after.includes('grid')); assert.deepEqual(days(R1, 'cast').after, ['line', 'core']);
  const all = [S7, R1, star].map((d) => { const bb = burnBackOf(d), b = basisOf(d, bb, -40, 60); return plan(d, b, massOf(d, b.charge).parts, 120, { n: 200 }).days; }); assert.ok(all[0] < all[2] - 10 && all[1] > all[0] + 10, String(all)); // the sticks are made while the cases are
});

test('a loose stick can crack, but it has no bond that could go bad and no case that pulls it apart', () => {
  const d = setMake(sticks(7, 59, 20), { charge: 'both' }), blind = sticks(7, 59, 20), bb = burnBackOf(d), b = basisOf(d, bb, -40, 60); let cracks = 0; const notes = new Set<string>(); for (let i = 0; i < 700; i++) { const u = makeUnit(blind, b, 3, i), seen = makeUnit(d, b, 3, i); seen.notes.filter((n) => /stick|charge/.test(n)).forEach((n) => notes.add(n)); if (!u.crack) continue; cracks++; assert.equal(u.crack.kind, 'crack');
    for (const T of [-40, 60]) { assert.equal(conditions(blind, u, T, b).cracks!.depth, u.crack.depth, 'it stays as deep as it is'); if (cracks < 6) { const r = fireUnit(blind, u, T, b), e = explain(blind, u, r, b); assert.equal(r.heat, null); if (e.cause === 'crack') assert.match(e.what.join(' '), /in one of the sticks.*nothing pulls the crack open/); } } }
  assert.ok(cracks > 15 && cracks < 45, String(cracks)); assert.deepEqual([...notes], ['A crack in a stick: another stick made.']); const made = manufacture(d, b, massOf(d, b.charge).parts, 11, 400); assert.match(made.reports.join(' '), /\d+ sticks checked by borescope and X-rayed/); assert.ok(!/cast|bond/i.test([...made.reports, ...plan(blind, b, massOf(d, b.charge).parts, 120, { n: 200 }).warnings, ...stepsOf(d, 120).map((q) => q.name)].join(' ')));
  const e = rod(120, 68), c = basisOf(e, burnBackOf(e), -40, 60), kinds = new Set<string>(); for (let i = 0; i < 500; i++) { const u = makeUnit(e, c, 3, i); if (u.crack) kinds.add(u.crack.kind); } assert.deepEqual([...kinds].sort(), ['crack', 'unbond']); assert.ok(robustness(e, c, { n: 400 }).lost < 0.05); // the tube of a rod is bonded like any other charge
});

test('a rod and seven sticks stand among the ready-made motors, and pass their own review', () => {
  for (const kind of ['rod', 'sticks'] as const) { const t = TEMPLATES.find((q) => q.set.port === kind)!, d = buildTemplate(t), r = review(d); assert.ok(isLoose(d) && d.port.kind === kind); for (const key of ['area', 'burst', 'heat', 'nozzle', 'port']) assert.ok(r.checks.find((c) => c.key === key)!.pass, `${t.name}: ${key}`); assert.ok(openOf(d)!.ratio > 2 && nozzlesOf(d) === 1); }
});

test('the list of changes moves the sizes of these charges, says what gave way, and leaves out what has no room', () => {
  const list = (d: MotorDesign, by: number) => Object.fromEntries(whatIf(d, true, 20, by).map((c) => [c.key, c])) as Record<string, Change>;
  const S7 = sticks(7, 59, 20), up = list(S7, 0.05), down = list(S7, -0.05); assert.equal(up.sticks, undefined, 'seven is the most'); assert.equal(down.sticks.to, '6'); assert.ok(Math.abs(down.sticks.impulse + 100 / 7) < 4, String(down.sticks.impulse));
  assert.ok(up.stickD.impulse > 6 && up.stickD.time > 2 && up.stickD.port < -10); assert.equal(up.stickD.to, '61 mm', 'as much as finds room'); assert.ok(up.stickBore.time < -2 && up.stickBore.impulse < 0); assert.ok(down.stickD.impulse < -8);
  assert.equal(list(sticks(7, 61, 20), 0.05).stickD, undefined, 'no room at all'); const four = list(sticks(3, 80, 30), 0.05).sticks; assert.equal(four.to, '4, each 76 mm'); assert.ok(four.impulse > 15);
  const R1 = list(rod(120, 68), 0.05); assert.ok(R1.rodD.impulse > 1 && R1.rodD.peak > 2 && R1.boreD.impulse < -2 && R1.boreD.time < -5, JSON.stringify([R1.rodD, R1.boreD])); assert.match(list(rod(120, 112), -0.05).boreD.to, /^114 mm, rod 106 mm$/);
  for (const [name, d] of SHAPES) for (const by of [0.05, -0.05]) for (const c of whatIf(d, true, 20, by)) { assert.ok(!/undefined|NaN/.test(c.from + c.to) && [c.peak, c.impulse, c.mass, c.time, c.burst, c.bond, c.port].every(Number.isFinite), `${name} ${c.key}`); if (['stickD', 'stickBore', 'rodD', 'boreD', 'sticks'].includes(c.key)) assert.ok(Math.abs(c.mass) + Math.abs(c.time) > 0.2, `${name}: ${c.label} does nothing`); }
});

test('"Random" draws rods that leave the gas room', () => {
  const r = random(9); let rods = 0; for (let i = 0; i < 700; i++) { const d = randomMotor(r); if (d.port.kind !== 'rod') continue; rods++; const { boreD, rodD } = d.port, thin = rangeOf(LATER.find((f) => f.key === 'rodD')!, d)[0]; assert.ok(rodD <= thin + 1 || (boreD ** 2 - rodD ** 2) / d.throatD ** 2 > 1.9, `${i}: bore ${boreD}, rod ${rodD}, throat ${d.throatD}`); } assert.ok(rods > 25, String(rods));
});

test('the display model holds every piece of these charges and both holders, in the right number and size', () => {
  for (const [name, d] of [['seven', sticks(7, 59, 20)], ['three', sticks(3, 80, 30)], ['one', sticks(1, 160, 60)], ['rod', rod(120, 68)]] as [string, MotorDesign][]) {
    const s = printSet(d, { ...PRINT, cut: false }), names = s.parts.map((p) => p.name), count = (key: string) => s.parts.filter((p) => p.key === key).reduce((n, p) => n + (p.n ?? 1), 0); assert.deepEqual(names.filter((n) => /grid|Ring in/.test(n)), ['Ring in front', 'Support grid'], name); assert.ok(names.indexOf('Ring in front') < names.findIndex((n) => /tick|Charge/.test(n)) && names.indexOf('Support grid') < names.indexOf('Aft closure'), 'in the order in which they go in');
    if (d.port.kind === 'sticks') assert.equal(count('stick'), d.port.sticks, name); else assert.deepEqual([count('tube'), count('rod')], [1, 1]);
    const V = s.parts.filter((p) => ['stick', 'tube', 'rod'].includes(p.key)).reduce((v, p) => v + p.meshes.reduce((w, m) => w + weighed(m), 0), 0) / s.scale ** 3; const real = burnBackOf(d, 40, 32).propVolume; assert.ok(V < real && V > 0.93 * real, `${name}: ${V} of ${real}`); assert.ok(s.scale <= 0.5); // every piece has a tenth of a millimetre of play on each side, at the size of the model
  }
  assert.ok(!printSet(SANDBOX, PRINT).parts.some((p) => ['grid', 'stick', 'tube', 'rod'].includes(p.key)));
});

test('one stick that nearly fills the bore: the grid leaves nothing of the port, and never less than nothing', () => {
  const d = { caseOd: 280, wall: 4.2, uts: 655, jointEff: 0.9, caseRho: 7850, insulation: 5.7, grainLength: 995, port: { kind: 'sticks', sticks: 1, stickD: 254, stickBore: 9 }, throatD: 75.6, exitD: 211.7, coneDeg: 15, dome: 0.8, joint: 'flange', bolts: { n: 35, size: 12, cls: '12.9' }, insul: 'nbr', insert: 'cc', coneMat: 'cotton', closureMat: 'ti', sealMat: 'fvmq', propellant: 'f', caseMat: 's4130', domeWall: 1, submerged: 0.1 } as MotorDesign, o = openOf(d)!; assert.ok(o.port > 0 && o.open >= 0 && o.ratio >= 0, JSON.stringify(o)); assert.equal(review(d).pass, false);
});

test('the ring under a thin stick is a ring, also where the insulation closes in right behind it', () => {
  const from = (D: number, port: MotorDesign['port'], more: Partial<MotorDesign>): MotorDesign => ({ ...scaled(SANDBOX, D / 200), caseOd: D, port, ...more }), two = from(48, { kind: 'sticks', sticks: 2, stickD: 20.85, stickBore: 19.4 }, { wall: 0.36, insulation: 2.27, endInsulation: 4.35, throatD: 9.8, exitD: 20.59, nozzles: 3, dome: 0.9 });
  const one = from(60, { kind: 'sticks', sticks: 1, stickD: 48.3, stickBore: 46.5 }, { wall: 2.08, insulation: 3.14, endInsulation: 11.2, dome: 1, domeWall: 2, throatD: 6, exitD: 50.36 }), thick = from(200, { kind: 'sticks', sticks: 2, stickD: 76, stickBore: 70 }, { wall: 8, insulation: 14, endInsulation: 20.1, dome: 0.75, domeWall: 1.85, throatD: 104, exitD: 122.4 });
  for (const [name, d] of [['two', two], ['one', one], ['thick', thick]] as const) for (const h of holdersOf(d)) { for (const q of h.rings) { const r = q.outline.map((p) => p[1]); assert.ok(Math.min(r[2], r[3]) - Math.max(r[0], r[1]) > 0.5, `${name}, ${h.end}: a ring from ${r[0]} to ${r[2]}`); } for (const b of h.bars) assert.ok(b.to > b.from, `${name}, ${h.end}: a bar from ${b.from} to ${b.to}`); }
});
