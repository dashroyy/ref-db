// The aft end: several nozzles, contoured, submerged and with a blast tube, the pinned joint, two thicknesses of insulation, and what they cost and take.
// Shapes that nobody has drawn before are checked by brute force: random motors, and points of the section that must not lie in two parts at once.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import '../src/lib/game/heat.ts';
import { thrustCoefficient } from '../src/lib/nozzle.ts';
import { FlowSolver, SIZE } from '../src/lib/game/cfd.ts';
import { FIELDS, SANDBOX, burnBackOf, choose, rangeOf, setField } from '../src/lib/game/contract.ts';
import { PRICE, INSUL, JOINT, LINING, SEAL, billOf, coreOf, stepsIn } from '../src/lib/game/cost.ts';
import { jetOf, jobsFor, noiseOf } from '../src/lib/game/exhaust.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { caseRi, closureStrength, each, exitLoss, fire, insulationZones, nozzleLoss, nozzlesOf, pinsOf, strengths, thrustOf, tubeLoss, type MotorDesign } from '../src/lib/game/motor.ts';
import { bellOf, exitMax, oneOf, wallAt, type Pt } from '../src/lib/game/nozzlepath.ts';
import { boltsOf, nozzlePath, nozzleStations, overall, pinsAt, solidsOf, volumeOfPiece } from '../src/lib/game/outline.ts';
import { pinRoom } from '../src/lib/game/pins.ts';
import { schedule, stepsOf } from '../src/lib/game/plan.ts';
import { sayWhy, whyItBurst } from '../src/lib/game/repair.ts';
import { caseModel, firstLimit, leftOut } from '../src/lib/game/shell.ts';
import { INSULATION, SEALS } from '../src/lib/game/stock.ts';

const S: MotorDesign = SANDBOX, near = (a: number, b: number, tol: number, what: string) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} and ${b}`), ROUND: MotorDesign = { ...S, port: { kind: 'circular', d: 80 } };
const KINDS: [string, Partial<MotorDesign>][] = [['contour', { contour: 0.8 }], ...[2, 3, 4, 6].map((n): [string, Partial<MotorDesign>] => [`${n} nozzles`, { nozzles: n }]), ['4, contoured', { nozzles: 4, contour: 0.7 }], ['submerged', { submerged: 0.2 }], ['submerged, contoured', { submerged: 0.3, contour: 0.8 }], ['tube', { tubeL: 1, tubeA: 3 }], ['pins', { joint: 'pins' }], ['4, pins', { nozzles: 4, joint: 'pins' }], ['4, thread', { nozzles: 4, joint: 'thread' }]];

test('each of N nozzles has 1/N of the area, and together they push like one less the losses', () => {
  for (const n of [2, 3, 4, 6]) near(each({ ...S, nozzles: n }, 60) ** 2 * n, 3600, 1e-9, `${n}`);
  const four: MotorDesign = { ...S, nozzles: 4 }, a = nozzleLoss(S), b = nozzleLoss(four); assert.ok(b.particles + b.wall > a.particles + a.wall, 'small nozzles lose more');
  for (const p of [3, 7, 12]) near(thrustOf(four, p) / thrustOf(S, p), (1 - b.particles - b.wall) / (1 - a.particles - a.wall), 1e-9, `${p} MPa`);
  const one = fire(S, { tempC: 20, holds: true }), all = fire(four, { tempC: 20, holds: true }); assert.ok(all.impulse < one.impulse && all.impulse > 0.93 * one.impulse, `${all.impulse / one.impulse}`);
  const jet = jetOf(S, 8); near(noiseOf(four, jet).peakHz / noiseOf(S, jet).peakHz, 1, 1e-9, 'four jets close together sound like one with the exit area of all (NASA SP-8072, fig. 7)'); near(jobsFor(four, 8, 10, { x: 50, blend: 12 })[0].c.x, 100, 1e-9, 'one flow, as long as that of one nozzle');
});

test('a contoured cone: the wall is smooth, and the solver has the loss of the formula', () => {
  for (const [rt, re, share] of [[20, 45, 0.6], [20, 80, 1], [30, 40, 0.7]]) {
    const len = (share * (re - rt)) / Math.tan(Math.PI / 12), b = bellOf(rt, re, len, share); near(b.wall(0), rt, 1e-9, 'throat'); near(b.wall(len), re, 1e-6, 'lip'); let last = Infinity;
    for (let x = b.arc.x + 0.5; x < len - 0.5; x += 0.5) { const slope = b.wall(x + 0.25) - b.wall(x - 0.25); assert.ok(slope > 0 && slope <= last + 1e-6, `opens less and less, ${x}`); last = slope; }
  }
  const solved = (contour: number, eps: number) => {
    const d: MotorDesign = { ...S, throatD: 40, exitD: 40 * Math.sqrt(eps), contour }, n = nozzlePath(d), { c, key } = jobsFor(d, 12, 10, { x: n.exitX - n.throatX, blend: 24 })[0], s = new FlowSolver(c); while (s.steps < 1200) s.step(0, SIZE.N1);
    assert.notEqual(key, jobsFor({ ...d, contour: undefined }, 12, 10, { x: n.exitX - n.throatX, blend: 24 })[0].key, 'another flow than behind a straight cone');
    const { N1, M1, NJ } = SIZE, W = s.W; let F = 0, m = 0; for (let j = 0; j < M1; j++) { const a = (((j + 1) / M1) ** 2 - (j / M1) ** 2) * Math.PI, i = (N1 - 1) * NJ + j; F += (W[0][i] * W[1][i] ** 2 + W[3][i]) * a; m += W[0][i] * W[1][i] * a; }
    const g = c.gamma, At = Math.PI * (c.rt / c.re) ** 2, id = thrustCoefficient(g, eps, 1, 0, 1), full = At * Math.sqrt(g) * (2 / (g + 1)) ** ((g + 1) / (2 * (g - 1))); near(1 - (id.cfVac - F / At / (m / full)) / id.cfMom, exitLoss(d, eps), 0.004, `${contour}, area ratio ${eps}`);
  };
  for (const eps of [5, 20]) for (const c of [0.7, 1]) solved(c, eps); solved(0.8, 10);
});

test('the pressure lost in a blast tube of 10 diameters', () => {
  for (const [A, share] of [[1.5, 0.0179], [2, 0.0092], [3, 0.0039], [4, 0.0021]]) near(tubeLoss({ ...S, tubeA: A, tubeL: (10 * S.throatD * Math.sqrt(A)) / S.caseOd }), share, 6e-5, `area ratio ${A}`);
});

/** Random motors with every kind of nozzle and joint, over all sizes. */
function* motors(count: number) {
  let seed = 77; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)];
  for (let i = 0; i < count; i++) {
    let d: MotorDesign = setField(S, 'caseOd', pick([80, 120, 200, 200, 300, 400]), true, true); const k = d.caseOd / 200, set = (key: string) => { const [a, b] = rangeOf(FIELDS.find((q) => q.key === key)!, d), u = r(); d = setField(d, key, u < 0.15 ? a : u > 0.85 ? b : a + (b - a) * r(), true); };
    for (const key of ['wall', 'insulation', 'grainLength', 'throatD', 'dome', 'domeWall', 'endInsulation', 'exitD', 'coneDeg']) set(key); d = choose(choose(d, 'caseMat', pick(['d6ac', 'cdv', 'al6061', 'tista', 'carbon'])), 'insert', pick(['graphite', 'tungsten', 'fine']));
    d = { ...d, joint: pick(['flange', 'thread', 'pins']) }; if (d.joint === 'pins') { const size = Math.min(20, Math.max(5, Math.floor(5 + 15 * r()))), most = 2 * Math.floor(Math.min(48, pinRoom(caseRi(d), size)) / 2); d = { ...d, pins: most < 8 ? { n: 8, size: 5 } : { n: 8 + 2 * Math.floor(((most - 8) / 2 + 0.99) * r()), size } }; }
    if (r() < 0.5) d = { ...d, contour: 0.6 + 0.05 * Math.floor(9 * r()) }; const kind = i % 4; if (kind === 1) d = { ...d, submerged: pick([0.1, 0.2, 0.3]) }; if (kind === 2) d = { ...d, tubeL: 0.5 + 1.5 * r(), tubeA: 1.5 + 2.5 * r() };
    if (kind === 3 || kind === 0) { d = { ...d, nozzles: pick([2, 3, 4, 6]) }; const most = exitMax(d); d = { ...d, exitD: r() < 0.4 ? most : Math.min(d.exitD, most) }; if (d.exitD < d.throatD + 18.4 * k) d = { ...d, throatD: d.exitD - 18.4 * k }; } yield d;
  }
}
test('no part crosses itself, no nozzle leaves the case or touches the next one, and every wall has metal behind it', () => {
  const cross = (a: Pt, b: Pt, c: Pt, d: Pt) => { const s = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < -1e-9 && s(c, d, a) * s(c, d, b) < -1e-9; };
  for (const d of motors(600)) {
    const k = d.caseOd / 200, o = oneOf(d), say = JSON.stringify(d), re = (d.exitD / k / 2) * o.q;
    for (const { outline: p, ...s } of solidsOf(d).map((q) => ({ ...q, v: volumeOfPiece(q) }))) { assert.ok(s.v > 0 && p.every(([x, y]) => Number.isFinite(x) && y >= -1e-9), `${s.part} ${s.stuff} ${say}`); for (let a = 0; a < p.length; a++) for (let b = a + 2; b < p.length; b++) if ((b + 1) % p.length !== a) assert.ok(!cross(p[a], p[a + 1], p[b], p[(b + 1) % p.length]), `${s.part} ${s.stuff} crosses itself: ${say}`); }
    if (o.n > 1) { assert.ok(o.pitch + re + 3 <= 98.001 && o.pitch + re < caseRi(d) / k, `inside the case: ${say}`); assert.ok(2 * o.pitch * Math.sin(Math.PI / o.n) >= 2 * (re + 3) + 5.9, `room between the lips: ${say}`); }
    for (let i = 1; i < o.path.length; i++) assert.ok(o.path[i][0] > o.path[i - 1][0], `the path runs on: ${say}`); near(Math.min(...o.path.map(([, r]) => r)), (d.throatD / k / 2) * o.q, 1e-9, 'the throat is the narrowest place');
    for (const q of nozzleStations(d)) assert.ok(q.layers.every((l) => l.t > 0 && Number.isFinite(l.t)) && q.ratio > 0.999, say);
  }
});
test('no two parts of the aft end stand in the same place', () => {
  const deep = (o: Pt[], x: number, y: number) => { let inside = false, m = Infinity; for (let i = 0, j = o.length - 1; i < o.length; j = i++) { const [a, b] = o[i], [c, d] = o[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) inside = !inside; const l = (c - a) ** 2 + (d - b) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0; m = Math.min(m, Math.hypot(x - a - t * (c - a), y - b - t * (d - b))); } return inside ? m : -m; };
  for (const d of motors(28)) {
    const o = oneOf(d), L = (d.grainLength / d.caseOd) * 100, list = solidsOf(d);
    for (const th of o.n > 1 ? [0, Math.PI / o.n / 2, Math.PI / o.n] : [0]) for (let x = L - 20; x < o.exitX; x += 1.7) for (let y = 0.4; y < 128; y += 1.3) {
      const at = list.filter((s) => (s.n ? deep(s.outline, x, Math.hypot(y * Math.cos(th) - s.at!, y * Math.sin(th))) : Math.min(deep(s.outline, x, y), s.holes ? Math.hypot(y * Math.cos(th) - s.holes.at, y * Math.sin(th)) - s.holes.r : 1)) > 0.3); assert.ok(at.length < 2, `${at.map((s) => `${s.part} ${s.stuff}`)} at ${x - L}, ${y}: ${JSON.stringify(d)}`);
    }
  }
});

test('mass: tungsten stays a lining, thicker insulation weighs what its zones say, and pins count', () => {
  const heavy = (d: MotorDesign) => massOf({ ...d, insert: 'tungsten' }, 0).parts.throat, plain = heavy(S); for (const d of [{ contour: 0.6 }, { contour: 1 }, { submerged: 0.1 }, { submerged: 0.3 }, { submerged: 0.3, contour: 0.8 }]) near(heavy({ ...S, ...d }) / plain, 1, 0.1, JSON.stringify(d));
  // the drawn insulation between the ends of the charge. It starts 0.15 mm inside the case, where the glue is, as it always did
  const cut = (o: Pt[], at: number, keep: 1 | -1) => o.flatMap((p, i): Pt[] => { const q = o[(i + 1) % o.length], a = keep * (p[0] - at), b = keep * (q[0] - at), x: Pt[] = a >= 0 ? [p] : []; return a * b < 0 ? [...x, [at, p[1] + ((at - p[0]) / (q[0] - p[0])) * (q[1] - p[1])]] : x; });
  for (const od of [200, 300]) for (const e of [{ ...S, segments: 2, ends: 2 as const }, { ...ROUND, grooves: { n: 3, width: 10, d: 150 } }, { ...ROUND, rear: { port: { kind: 'slots' as const, slots: 8, coreD: 80, slotW: 12, slotD: 144 }, share: 0.25 } }]) {
    const k = od / 200, d: MotorDesign = { ...e, caseOd: od, insulation: 3, endInsulation: 8, hotInsulation: 6 }, Ri = caseRi(d), z = insulationZones(d), L = d.grainLength / 2 / k; assert.ok(z.length > 1);
    const drawn = solidsOf(d).filter((s) => s.stuff === 'insulation').reduce((v, s) => { const o = cut(cut(s.outline, -L, 1), L, -1); return o.length > 2 ? v + volumeOfPiece({ ...s, outline: o }) * k ** 3 : v; }, 0), zones = z.reduce((v, q) => v + Math.PI * ((Ri - 0.15 * k) ** 2 - (Ri - q.t) ** 2) * (q.to - q.from), 0); near(drawn / zones, 1, 1e-3, `${od} mm, ${z.length} zones`);
  }
  const p: MotorDesign = { ...S, joint: 'pins' }, at = pinsAt(p)!, j = pinsOf(p); assert.equal(at.n, j.n); near(at.dia, j.size, 1e-9, 'the pins as drawn'); assert.equal(boltsOf(p).filter((b) => b.part === 'bolts').length, 0, 'no bolts beside the pins'); assert.ok(massOf(p, 0).parts.bolts > 0.01 && massOf(p, 0).dry < massOf(S, 0).dry); assert.ok(overall(p).dia < overall(S).dia, 'and it is slimmer than a flange');
});

test('the pins hold the closure, or the strength says that they do not', () => {
  for (const od of [80, 200, 400]) for (const mat of ['d6ac', 'aluminium', 'carbon']) for (const size of [5, 8, 12, 20]) {
    const d0: MotorDesign = { ...choose(setField(S, 'caseOd', od, true, true), 'caseMat', mat), joint: 'pins' }, most = Math.min(48, pinRoom(caseRi(d0), size)); if (most < 8) continue;
    for (const n of [8, 2 * Math.floor(most / 2)]) { const s = strengths({ ...d0, pins: { n, size } }); assert.ok(s.closure > 0 && Number.isFinite(s.closure)); if (s.closure < Math.min(s.case, s.dome)) { const f = fire({ ...d0, pins: { n, size } }, { tempC: 20, holds: true }); assert.equal(f.weakest, 'closure', 'and a firing names the closure'); near(f.burstPressure, s.closure, 1e-6 * s.closure, 'at its own strength'); } }
  }
});
test('after a burst a motor with pins hears of pins, and one with several nozzles of its real throats', () => {
  for (const pins of [{ n: 8, size: 5 }, { n: 12, size: 5 }, { n: 8, size: 6 }]) for (const nozzles of [1, 4]) {
    const d: MotorDesign = { ...S, joint: 'pins', pins, wall: 4, throatD: 38, ...(nozzles > 1 ? { nozzles } : {}) }, w = whyItBurst(d, { tempC: 60 }), text = sayWhy(w); assert.equal(w.weak, 'closure'); assert.ok(!/bolt|\bM\d/.test(text), text); assert.match(text, /\d+ pins of \d+ mm/); if (nozzles > 1) assert.match(text, /4 throats of [\d.]+ mm/);
    const fix = w.repairs.find((r) => r.part === 'bolts')!.design; assert.ok(closureStrength(fix) >= 1.5 * w.peak - 1e-6); assert.ok(fix.pins!.n <= pinRoom(caseRi(fix), fix.pins!.size) && fix.pins!.n % 2 === 0);
  }
});

test('the stress view says when the closure is not in its mesh, and gives the plate by hand', () => {
  for (const e of [{}, { contour: 0.8 }, { joint: 'thread' as const }]) { const c = caseModel({ ...S, ...e }); assert.equal(c.left, null); assert.ok(c.blocks.length > 1); }
  const base = firstLimit(caseModel(S)).p;
  for (const [name, e] of KINDS.filter(([, q]) => q.nozzles || q.submerged || q.tubeL || q.joint === 'pins')) {
    const d = { ...S, ...e }, c = caseModel(d), s = c.at(8); assert.equal(c.left, leftOut(d)); assert.ok(c.left && /not in this model/.test(c.left), name); assert.equal(c.blocks.length, 1); assert.ok(c.plate!.p > 0 && c.plate!.say.includes('MPa')); assert.ok(s.U.every(Number.isFinite) && s.bolt === 0 && s.gap === 0);
    near(firstLimit(c).p / base, 1, 0.02, `${name}: the front dome does not feel the other end`);
  }
});

test('cost and days of what is new', () => {
  const bill = (d: MotorDesign, n = 120) => billOf(d, massOf(d, 0).parts, 40, n), row = (d: MotorDesign, key: string) => bill(d).rows.find((r) => r.key === key)!, days = (d: MotorDesign, key: string, n = 120) => stepsOf(d, n).find((s) => s.key === key)?.days ?? 0, k3: MotorDesign = { ...ROUND, grooves: { n: 3, width: 10, d: 150 } };
  const slots = { kind: 'slots' as const, slots: 8, coreD: 90, slotW: 12, slotD: 144 }; assert.deepEqual(coreOf({ ...ROUND, rear: { port: slots, share: 0.25 } }), { cost: 1500 + 3600 + 900, days: 41, apart: false }); assert.deepEqual(coreOf({ ...S, rear: { port: slots, share: 0.25 } }), { cost: 8100, days: 44, apart: true }, 'a star of 120 mm does not pass through a core of 90');
  assert.equal(coreOf(k3).cost - coreOf(ROUND).cost, 2100); assert.equal(coreOf({ ...S, draft: 2 }).cost - coreOf(S).cost, 400); assert.equal(coreOf({ ...S, port: { ...(S.port as { kind: 'star'; points: number; tipD: number; valleyD: number }), open: 0.4 } }).cost, 3600 * 1.15);
  const end: MotorDesign = { ...S, port: { kind: 'end' }, grainLength: 300, throatD: 14, exitD: 40 }; assert.equal(coreOf(end).cost, 0); assert.ok(!stepsOf(end, 12).some((s) => s.key === 'core')); assert.ok(schedule(stepsOf(end, 12)).days < schedule(stepsOf({ ...end, port: S.port }, 12)).days + 1e-9);
  const two: MotorDesign = { ...S, segments: 2, ends: 2, insulation: 3, hotInsulation: 6 }; assert.equal(stepsIn(two), insulationZones(two).length - 1); assert.equal(row(two, 'insulation').once, 10 * PRICE * 250, 'one set for each of the ten lines'); near(days(two, 'line') - days({ ...two, hotInsulation: undefined }, 'line'), 0.5 * stepsIn(two), 1e-9, 'half a day for each step');
  near(days({ ...S, contour: 0.8 }, 'cone') - days(S, 'cone'), 5, 1e-9, 'contour'); near(row({ ...S, joint: 'pins' }, 'closures').each - row({ ...S, joint: 'thread' }, 'closures').each, PRICE * (JOINT.pins + JOINT.pin * 12 - JOINT.thread), 12, 'pins against a thread'); near(days({ ...S, joint: 'pins' }, 'case'), days({ ...S, joint: 'thread' }, 'case'), 1e-9, 'with the days of a thread');
  for (const [name, e] of KINDS) { const d = { ...S, ...e }; assert.ok(Number.isFinite(bill(d).one) && bill(d).one > 0, name); if (e.nozzles || e.contour || e.tubeL || e.submerged) assert.ok(row(d, 'nozzle').each > row(S, 'nozzle').each, `${name} costs more`); }
  for (const k of Object.keys(INSULATION)) assert.ok(k in INSUL && k in LINING, k); for (const k of Object.keys(SEALS)) assert.ok(k in SEAL, k); assert.ok(LINING.silicone[1] < LINING.epdmc[1] && LINING.epdmc[1] < LINING.epdm[1]); assert.ok(SEAL.nbr < SEAL.epdm && SEAL.epdm < SEAL.fkm && SEAL.fkm < SEAL.vmq);
  assert.equal(nozzlesOf(S), 1); assert.ok(burnBackOf(S).web > 0 && wallAt([[0, 1], [2, 3]], 1) === 2);
});

test('the nozzle page has the numbers of the 200 mm motor and the same formula', () => {
  const text = readFileSync(new URL('../src/content/docs/motor/nozzle.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' '), has = (s: string) => assert.ok(text.includes(s), s), pc = (v: number) => `${(100 * v).toFixed(1)}%`, eps = (S.exitD / S.throatD) ** 2, at = (contour?: number, e = 8) => exitLoss({ ...S, contour }, e);
  has(`The throat is ${S.throatD} mm and the exit ${S.exitD} mm, so $\\varepsilon = ${eps.toFixed(1)}$`); has('$\\lambda = 0.985$'); near(at(0.8), 0.985, 5e-4, '80%'); has('At 60% it has 0.955'); near(at(0.6), 0.955, 5e-4, '60%'); near(at(), 0.983, 5e-4, '15 degrees'); near(1 - 0.015 * Math.exp(-5.5 * (0.7 - 0.8)) * (0.45 + 4.4 / 12), at(0.7, 12), 1e-12, 'the formula of the page');
  for (const [name, e] of [['Straight, 15°', {}], ['Contoured, full length', { contour: 1 }], ['Contoured, 80%', { contour: 0.8 }], ['Contoured, 60%', { contour: 0.6 }], ['2 nozzles, straight', { nozzles: 2 }], ['4 nozzles, straight', { nozzles: 4 }], ['Submerged by 40 mm', { submerged: 0.2 }]] as [string, Partial<MotorDesign>][]) {
    const d = { ...S, ...e }, f = fire(d, { tempC: 20 }), last = f.frames[f.frames.length - 2]; has(`| ${name} | ${pc(1 - exitLoss(d, eps))} | ${pc(nozzleLoss(d).particles)} | ${(thrustOf(d, 8) / 1000).toFixed(2)} kN | ${pc((last.throat / d.throatD) ** 2 - 1)} | ${overall(d).length.toFixed(0)} mm | ${massOf(d, 0).dry.toFixed(1)} kg |`);
  }
});
