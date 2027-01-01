// How far the readings can be trusted, first part: does the game solve its own model right? Each step from the shape of the port to the heat in the case is held against a second solution (second.ts) that
// was worked out again from first principles and shares no code with the game. What the model leaves out is another matter: the ± in the results (sure.ts) is about that.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { burnSlowly, burnt2D, burnt3D, gapTo, halfSpace, pipeLoss, push, soak, twoLayers, type Block, type Burnt, type Hole, type Segment, type Shot, type Slice, type Wall } from './second.ts';
import { OPENING, SANDBOX, bidOf, burnBackOf, review, sizeThroat, tidy, CONTRACT } from '../src/lib/game/contract.ts';
import { COMBUSTION, P_AMB, bendOf, throatWallOf, throatWear, actionOf, burnedShare, caseRi, chargeOf, endInsulOf, exitLoss, fire, freeSpace, grainOd, grainOf, insertOf, insulOf, insulationZones, isPlain, metalOf, nozzlesOf, propOf, segmentsOf, thrustOf, tubeLoss, turnOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { burnBack, type BurnBack } from '../src/lib/grain.ts';
import { burnBack3 } from '../src/lib/grain3d.ts';
import { divergence, separatedThrust, thrustCoefficient } from '../src/lib/nozzle.ts';
import { FlowSolver } from '../src/lib/game/cfd.ts';
import { RUBBER, STEEL, bondOf, contacts, gasIn, wall, webToCase } from '../src/lib/game/heat.ts';
import { emissivity, surfaceOf } from '../src/lib/game/radiate.ts';
import { eroder } from '../src/lib/game/erosion.ts';
import { burnPort, type Moment } from '../src/lib/game/portburn.ts';
import { action, resultsOf } from '../src/lib/game/results.ts';
import { linkOf, readLink } from '../src/lib/game/link.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { onTheStand } from '../src/lib/game/record.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';

const close = (a: number, b: number, share: number, what: string) => assert.ok(Math.abs(a / b - 1) <= share, `${what}: ${a}, and ${b} by the second way (${(100 * (a / b - 1)).toFixed(2)}%)`);
const made = (key: string) => buildTemplate(TEMPLATES.find((t) => t.key === key)!), of = (e: Partial<MotorDesign>) => tidy({ ...SANDBOX, ...e } as MotorDesign);

// ---- what the second solutions need to know of a design ----
const turnsOf = (p?: MotorDesign['port']) => (p?.kind === 'star' ? p.points : p?.kind === 'slots' ? p.slots : 0), common = (a: number, b: number): number => (b ? common(b, a % b) : a);
/** Segment i of a charge, from the plain meaning of its sizes: ports, grooves, a draught, burning ends, and a smaller outside where the insulation is thicker. */
function blockOf(d: MotorDesign, i = 0): Block {
  const L = d.grainLength, s = segmentsOf(d), from = i * (s.each + s.gap), zones = insulationZones(d), main = gapTo(d.port as Hole), rear = d.rear ? gapTo(d.rear.port as Hole) : main, back = d.rear ? L * (1 - d.rear.share) : Infinity, g = d.grooves, cut = (z: number) => !!g && Array.from({ length: g.n }, (_, k) => (L * (k + 1)) / (g.n + 1)).some((m) => Math.abs(z - m) < g.width / 2);
  return { length: s.each, fore: s.ends === 2, aft: s.ends > 0, repeats: common(turnsOf(d.port), turnsOf(d.rear?.port)) || 1, od: (z) => 2 * (caseRi(d) - (zones.find((q) => z + from < q.to) ?? zones[zones.length - 1]).t), gap: (x, y) => { const a = main(x, y), b = rear(x, y), c = Math.hypot(x, y) - (g?.d ?? 0) / 2; return (z0) => { const z = z0 + from; return (cut(z) ? c : z > back ? b : a) - ((d.draft ?? 0) * z) / L; }; } };
}
const along = (b: Burnt, dz: number): Slice => ({ dz, burnt: { port: b.port * dz, all: b.all * dz, out: b.out, V: (y) => b.V(y) * dz, A: (y) => b.A(y) * dz, rim: (y) => b.A(y) * dz } });
/** The charge in slices from the front to the nozzle. */
function sliced(d: MotorDesign, n: number): { slices: Slice[]; segments?: Segment[] } {
  const s = segmentsOf(d); if (d.port.kind === 'end') { const A = (Math.PI / 4) * grainOd(d) ** 2, L = d.grainLength; return { slices: [{ dz: L, burnt: { port: A * L, all: A * L, out: L, A: (y) => (y < L ? A : 0), rim: () => 0, V: (y) => A * Math.min(L, y) } }] }; } // the gas leaves over the whole bore
  const m = Math.max(4, Math.round(n / s.n)); if (d.grooves || d.rear || d.draft || d.hotInsulation) return { slices: Array.from({ length: s.n }, (_, i) => burnt3D(blockOf(d, i), m).map((burnt) => ({ dz: s.each / m, burnt }))).flat() };
  const one = along(burnt2D(d.port as Hole, grainOd(d)), s.each / m); return { slices: Array.from({ length: m * s.n }, () => one), ...(s.ends ? { segments: Array.from({ length: s.n }, (_, i) => ({ first: i * m, last: i * m + m - 1, fore: s.ends === 2, aft: true })) } : {}) };
}
function shotOf(d: MotorDesign, tempC: number, dt: number, more: Partial<Shot> = {}, n = 20): Shot {
  const P = propOf(d), N = Math.sqrt(nozzlesOf(d)), warm = Math.exp(P.sigmaP * (tempC - 20)), wall = throatWallOf(d), e = eroder(P, [{ ratio: 1, sup: false, r: wall.r, angle: 0, turn: 0, throat: true, loss: insertOf(d).loss, layers: wall.layers }], d.throatD / N, { t0: tempC + 273.15, bend: bendOf(d), submerged: !!d.submerged }), tube = d.tubeL ? { area: d.tubeA ?? 3, long: d.tubeL * d.caseOd, D: d.throatD * Math.sqrt(d.tubeA ?? 3) } : null;
  return { ...sliced(d, n), swept: false, rhoP: P.rhoP, rate: (p) => P.a * warm * p ** P.n, cStar: P.cStar, gamma: P.gamma, throatD: d.throatD, wear: (p, D, h) => { e.step(h, p); return (N * e.throatD() - D) / 2 / h; }, share: (stay) => 1 - COMBUSTION.loss * Math.min(1.2, P.ash / 0.3) * Math.exp((-1000 * stay) / COMBUSTION.tau), free: freeSpace(d, burnBackOf(d)),
    ...(tube ? { idle: (Math.PI / 4) * tube.D ** 2 * tube.long, pipe: (D: number) => pipeLoss(P.gamma, tube.area * (d.throatD / D) ** 2, (4 * 0.004 * tube.long) / tube.D, 200) } : {}), thrust: (p, D) => thrustOf(d, p, D), outside: P_AMB, erosive: 1, mu: 8.5e-5, dt, stores: false, ...more };
}

// ---- the burn ----
/** The game's burned volume at any web, from its table of areas, and the largest differences from the second way: of the volume against the whole charge, and of the area over 1 mm of web against the largest area. */
function against(bb: BurnBack, b: Burnt, k = 1) {
  const S = bb.steps, V = [0]; for (let i = 1; i < S.length; i++) V.push(V[i - 1] + ((S[i].burnArea + S[i - 1].burnArea) / 2) * (S[i].y - S[i - 1].y)); const at = (y: number) => { let i = 1; while (i < S.length - 1 && S[i].y < y) i++; const a = S[i - 1], c = S[i], u = Math.min(1, Math.max(0, (y - a.y) / (c.y - a.y || 1))); return (V[i - 1] + (a.burnArea + (u * (c.burnArea - a.burnArea)) / 2) * u * (c.y - a.y)) / k; };
  const top = Math.max(...S.map((s) => s.burnArea)) / k; let vol = 0, area = 0; for (let y = 0; y <= bb.burnout - 0.5; y += 0.25) { const lo = Math.max(0, y - 0.5), hi = y + 0.5; vol = Math.max(vol, Math.abs(at(y) - b.V(y)) / b.all); area = Math.max(area, Math.abs(at(hi) - at(lo) - b.V(hi) + b.V(lo)) / (hi - lo) / top); } return { vol, area };
}
test('the burn of every port shape against distances on a fine grid: the volume to 0.05% of the charge, the area over 1 mm of web to 1.5% of the largest', () => {
  const shapes: MotorDesign['port'][] = [{ kind: 'circular', d: 80 }, { kind: 'star', points: 6, tipD: 120, valleyD: 60 }, { kind: 'star', points: 12, tipD: 164, valleyD: 24 }, { kind: 'star', points: 3, tipD: 150, valleyD: 24 }, { kind: 'star', points: 6, tipD: 120, valleyD: 60, open: 0.4, fillet: 4 }, { kind: 'star', points: 5, tipD: 130, valleyD: 50, fillet: 8 }, { kind: 'slots', slots: 6, coreD: 60, slotW: 10, slotD: 130 }, { kind: 'slots', slots: 2, coreD: 40, slotW: 24, slotD: 164 }, { kind: 'slots', slots: 10, coreD: 120, slotW: 24, slotD: 150 }];
  for (const port of shapes) { const name = JSON.stringify(port), bb = burnBack({ od: 188, length: 1, segments: 1, burningEnds: 0, port }, 160), b = burnt2D(port as Hole, 188), q = against(bb, b); close(bb.portArea0, b.port, 5e-4, `${name} port`); close(bb.burnout, b.out, 2e-3, `${name} last web`); assert.ok(q.vol < 5e-4 && q.area < 0.015, `${name}: volume ${q.vol}, area ${q.area}`); }
});
test('a charge that changes along the way, and burning ends, against distances in space: the volume to 0.1%, the area to 2%', () => {
  const round = { port: { kind: 'circular', d: 70 }, grainLength: 500 } as Partial<MotorDesign>;
  const list: Record<string, MotorDesign> = { 'a second port behind': of({ ...round, rear: { share: 0.3, port: { kind: 'slots', slots: 8, coreD: 70, slotW: 12, slotD: 150 } } }), grooves: of({ ...round, grooves: { n: 3, width: 12, d: 150 } }), 'segments that burn at both ends': { ...SANDBOX, ...round, grainLength: 800, segments: 4, ends: 2 } as MotorDesign, 'segments and two thicknesses of insulation': of({ ...round, grainLength: 800, segments: 3, ends: 2, hotInsulation: 9 }), 'two stars, a draught and a burning end': of({ grainLength: 500, ends: 1, draft: 5, rear: { share: 0.4, port: { kind: 'star', points: 6, tipD: 150, valleyD: 80 } } }) };
  for (const [name, d] of Object.entries(list)) { const bb = burnBackOf(d), n = segmentsOf(d).n, [b] = burnt3D(blockOf(d)), q = against(bb, b, n); close(bb.propVolume / n, b.all, 5e-4, `${name}: volume of the charge`); assert.ok(q.vol < 1e-3 && q.area < 0.02, `${name}: volume ${q.vol}, area ${q.area}`); }
});

// ---- the firing ----
const read = (d: MotorDesign, tempC: number) => { const f = fire(d, { tempC, holds: true }, burnBackOf(d)); return { f, mean: action(f).p }; };
test('the firing against a mass balance in slices and small steps of time: peak and mean pressure, action time and impulse to 0.5%, the end of the burn to 1%', () => {
  const list: [string, MotorDesign, number][] = [['the sandbox motor', SANDBOX, 20], ['on the coldest day', SANDBOX, -60], ['on the hottest day', SANDBOX, 80], ['the opening motor', OPENING, 20], ['boost and sustain', made('boost'), 20], ['four segments', made('stack'), 20], ['short and fast', made('sprint'), 20], ['four nozzles', made('four'), 20],
    ['the smallest', sizeThroat(of({ caseOd: 80, grainLength: 300, insulation: 3, port: { kind: 'circular', d: 24 } }), 7), 20], ['the widest', sizeThroat(of({ caseOd: 400, grainLength: 2000, insulation: 8, port: { kind: 'circular', d: 150 } }), 7), 20], ['a tight port on a hot day', sizeThroat(of({ grainLength: 1200, port: { kind: 'circular', d: 55 } }), 9), 80], ['a long tail tube', sizeThroat(of({ tubeL: 2, tubeA: 1.5 }), 7), 20], ['an end burner', made('long'), 20]];
  for (const [name, d, tempC] of list) {
    const { f, mean } = read(d, tempC), q = burnSlowly(shotOf(d, tempC, f.burnTime / 1200)); let out = 0; for (let i = 1; i < f.frames.length; i++) { const a = f.frames[i - 1], b = f.frames[i]; out += ((a.mdot + b.mdot) / 2) * (b.t - a.t); }
    close(f.peak, q.peak, 6e-3, `${name}, peak pressure`); close(mean, q.mean, 5e-3, `${name}, mean pressure`); close(f.impulse, q.impulse, 3e-3, `${name}, impulse`); close(f.action, q.action, 5e-3, `${name}, action time`); close(f.burnTime, q.time, 0.01, `${name}, end of the burn`);
    close(out, f.propMass, 2e-3, `${name}: the gas that leaves is the charge`); close(q.made, f.propMass, 1.5e-3, `${name}: and so it is by the second way`);
  }
});
test('what it leaves out: a chamber that has to fill lowers the peak by up to 3% and moves the impulse by less than 1%, so the game is on the safe side', () => {
  for (const [name, d] of [['the sandbox motor', SANDBOX], ['short and fast', made('sprint')], ['four segments', made('stack')]] as const) { const { f, mean } = read(d, 20), q = burnSlowly(shotOf(d, 20, Math.min(5e-4, f.burnTime / 8000), { stores: true })), up = f.peak / q.peak - 1; assert.ok(up > -5e-3 && up < 0.03, `${name}: ${up}`); close(f.impulse, q.impulse, 0.01, name); close(mean, q.mean, 0.012, name); close(q.left + q.held, q.made, 0.01, `${name}: no gas is lost`); }
});
test('the flat faces between segments burn at the rate of still gas. At the rate of the port beside them, as until version 4 of the orders, the pressure at ignition would read 3 to 6% higher', () => {
  const d = made('stack'), { f } = read(d, 20), dt = f.burnTime / 1200, still = burnSlowly(shotOf(d, 20, dt)), old = burnSlowly(shotOf(d, 20, dt, { swept: true })), up = old.trace[0].pHead / f.frames[0].pHead - 1; close(f.frames[0].pHead, still.trace[0].pHead, 3e-3, 'at ignition'); assert.ok(up > 0.03 && up < 0.06, `${up}`); const early = (q: typeof old) => q.trace.filter((v) => v.t < 0.1 * f.burnTime).reduce((a, v, _, all) => a + v.pHead / all.length, 0); const over = early(old) / early(still); assert.ok(over > 1.01 && over < 1.04, `${over}`); /* over the first tenth of the burn. Until version 6 the peak was the one of ignition there; with a throat that waits before it wears it comes at 3 s, when little is left of the faces */ close(f.impulse, old.impulse, 3e-3, 'impulse');
});

// ---- the nozzle ----
test('the thrust coefficient is momentum and pressure at the exit, to ten digits, wherever the cone flows full', () => {
  let full = 0; for (const g of [1.12, 1.2, 1.3]) for (const eps of [1.2, 3.5, 8, 30, 60]) for (const pc of [0.5, 3, 15]) for (const pa of [0, 0.02, 0.1013]) for (const cone of [0, 15, 25]) { const l = divergence(cone), a = thrustCoefficient(g, eps, pc, pa, l), b = push(g, eps, pc, pa, l), s = separatedThrust(g, eps, pc, pa, l), at = `${g} ${eps} ${pc} ${pa} ${cone}`; assert.ok(Math.abs(a.cf - b.cf) < 1e-10 && Math.abs(a.Me / b.M - 1) < 1e-10 && Math.abs(a.pe / b.pe - 1) < 1e-10, at); if (s.state === 'full') { full++; assert.ok(Math.abs(s.cf - b.cf) < 1e-10, at); } } assert.ok(full > 250, `${full}`);
});
test('and the flow solved in two dimensions gives the same thrust to 1%, for a slim cone, a wide one and a contoured one', () => {
  const g = propOf(SANDBOX).gamma, rt = 21.5; for (const [cone, eps, pc, bell] of [[10, 4, 4, 0], [20, 12, 9, 0], [15, 16, 10, 0.7]]) {
    const re = rt * Math.sqrt(eps), x = ((re - rt) / Math.tan((cone * Math.PI) / 180)) * (bell || 1), pa = P_AMB / pc, s = new FlowSolver({ gamma: g, rt, re, x, coneDeg: cone, ...(bell ? { bell } : {}), blend: 24, pa, rhoA: 8 * pa }); while (!s.work()); const l = bell ? exitLoss({ ...SANDBOX, contour: bell } as MotorDesign, eps) : divergence(cone); close(thrustCoefficient(g, eps, pc, P_AMB, l).cf, s.numbers().cf, 0.01, `${cone}°, area ratio ${eps}`);
  }
});
test('the pressure that a tail tube takes is friction added up along it', () => { for (const L of [0.3, 1, 2]) for (const A of [1.5, 3, 5]) { const d = { ...SANDBOX, tubeL: L, tubeA: A } as MotorDesign; close(tubeLoss(d), pipeLoss(propOf(d).gamma, A, (4 * 0.004 * L * d.caseOd) / (d.throatD * Math.sqrt(A))), 1e-3, `${L} ${A}`); } });

// ---- the heat ----
/** The steel with one heat capacity at every temperature: the exact solutions need that, and so does a sum of heat by hand. */
const PLAIN_STEEL = { k: STEEL.k, rho: STEEL.rho, cp: STEEL.cp };
test('heat into a deep wall, and into two layers with air behind them, against the exact solutions', () => {
  { const n = 400, L = 40, times = Array.from({ length: 801 }, (_, i) => 12 * (i / 800) ** 1.5), rows = wall([{ m: RUBBER, t: L, n }], times, () => 800, 20, 0, 0, 2800); for (const s of [200, 400, 800]) for (const i of [0, 5, 20, 60]) { const b = halfSpace(RUBBER, 800, (L * i) / n, times[s]); if (b > 0.01) close((rows[s][i] - 20) / 2780, b, 0.015, `deep wall, ${times[s].toFixed(1)} s, ${(L * i) / n} mm`); } }
  for (const h of [300, 1500]) for (const [t1, t2] of [[4.8, 1.2], [3, 6], [9, 0.8]]) { const last = 120, m = 1600, times = Array.from({ length: m + 1 }, (_, i) => last * (i / m) ** 2), rows = wall([{ m: RUBBER, t: t1, n: 40 }, { m: PLAIN_STEEL, t: t2, n: 6 }], times, () => h, 20, 0, 0, 2800); for (const t of [8, 30, 120]) { const s = times.findIndex((v) => v >= t); for (const [i, x] of [[0, 0], [20, t1 / 2], [40, t1], [46, t1 + t2]]) { const b = twoLayers(RUBBER, t1, PLAIN_STEEL, t2, h, 12, x, times[s]); if (b > 0.01) close((rows[s][i] - 20) / 2780, b, 8e-3, `${t1} + ${t2} mm, ${t} s, ${x} mm`); } } }
});
test('the hottest that the case gets, behind the charge and at the ends, against a wall in thin slices with small steps: to 1% of the rise and half a degree', () => {
  for (const [name, d, tempC] of [['the sandbox motor', SANDBOX, 20], ['on the coldest day', SANDBOX, -60], ['on the hottest day', SANDBOX, 80], ['four nozzles', made('four'), 20], ['short and fast', made('sprint'), 20], ['a wound case', made('light'), 20]] as [string, MotorDesign, number][]) {
    const f = read(d, tempC).f, metal = metalOf(d).heat, b = bondOf(d, f, metal), P = propOf(d), R = insulOf(d), gas = gasIn(d, f), g = P.gamma, Rgas = (P.cStar ** 2 * g * (2 / (g + 1)) ** ((g + 1) / (g - 1))) / P.tFlame, M = 8314.5 / Rgas; // Bartz, from its parts: the gas constant from c* and the flame, then cp, viscosity and Prandtl number
    const film = ((0.026 / (d.throatD / 1000) ** 0.2) * ((1.184e-7 * Math.sqrt(M) * P.tFlame ** 0.6) ** 0.2 * ((g * Rgas) / (g - 1))) * (1e6 / P.cStar) ** 0.8) / ((4 * g) / (9 * g - 5)) ** 0.6;
    // the glow of the gas, from the pressure of the burn (each moment counted by its pressure), the share of particles and the bore: against that of the sample motor, which is 0.8 of a black body
    const mean = (k: number) => f.frames.slice(1).reduce((s, q, i) => s + (((q.p + f.frames[i].p) / 2) ** k) * (q.t - f.frames[i].t), 0), glow = 1 - Math.exp((-3.47 * (P.ash + 0.1) * (mean(2) / mean(1)) * 2 * (caseRi(d) - d.insulation)) / 1000), black = (5.67e-8 * (P.tFlame ** 4 - 1500 ** 4)) / (P.tFlame - 1500), lit = (h: number) => (h > 0 ? (h + glow * black) / (h + 0.8 * black) : 1);
    const go = (t: number, from: number, flow: number, bore = caseRi(d) - t) => { const h = film * (d.throatD / 2 / bore) ** 1.8, of = (s: number) => h * gas.p(s) ** 0.8, w: Wall = { first: R.heat, t1: t, second: metal, t2: d.wall, start: tempC, flame: P.tFlame - 273, air: 20, film: (s) => (s >= from ? of(s) * lit(of(s)) : 0), wear: (s) => flow * R.erosion * (gas.p(s) / 7) ** 0.8 * lit(of(s)), still: 5, outside: 12, emissivity: emissivity(surfaceOf(d, 'case'), 'camera') }; return soak(w, gas.end + Math.max(300, (0.6 * (t / 1000) ** 2 * R.heat.rho * R.heat.cp) / R.heat.k), metal.k < 5 ? 120 : 60, metal.k < 5 ? 4 : 2); }; // a wound wall keeps the heat in the rubber, and 60 slices of it read 0.6 °C low there: 88.3, 88.9 with 120
    const turn = turnOf(d), [front, aft] = b.ends.aft ? [b.ends.other!, b.ends] : [b.ends, b.ends.other!], wide = caseRi(d) - endInsulOf(d); // at the nozzle end the wall turns in: the gas is faster in the narrower bore, and it wears the insulation in the same measure
    for (const [where, a, q] of [['behind the charge', b.tube, go(d.insulation, Math.min(contacts(d, f).usual, gas.end), 0.25)], ['at the front end', front, go(endInsulOf(d), 0, 1)], ['at the nozzle end', aft, go(endInsulOf(d), 0, (wide / turn) ** 1.8, turn)]] as const) { assert.ok(Math.abs(a.peak - q.peak) <= 0.01 * Math.abs(q.peak - tempC) + 0.5, `${name}, ${where}: ${a.peak} °C, and ${q.peak} °C`); assert.ok(Math.abs(q.entered - q.lost - q.worn - q.stored) < 1e-6 * Math.abs(q.entered), `${name}, ${where}: heat is lost`); }
  }
});
test('no heat is lost in the wall of the game either: what the gas gives is stored or goes out at the back', () => {
  const t1 = 4.8, t2 = 1.2, h = 700, n1 = 48, n2 = 6, times = Array.from({ length: 3001 }, (_, i) => 60 * (i / 3000) ** 2), T = wall([{ m: RUBBER, t: t1, n: n1 }, { m: PLAIN_STEEL, t: t2, n: n2 }], times, () => h, 20, 0, 0, 2800); let into = 0, out = 0; for (let s = 1; s < times.length; s++) { const dt = times[s] - times[s - 1]; into += h * (2800 - T[s][0]) * dt; out += 12 * (T[s][n1 + n2] - 20) * dt; }
  const last = T[T.length - 1], held = (m: typeof RUBBER, from: number, n: number, t: number) => { let s = 0; for (let i = 0; i < n; i++) s += (last[from + i] + last[from + i + 1]) / 2 - 20; return ((s * t) / n / 1000) * m.rho * m.cp; }; close(held(RUBBER, 0, n1, t1) + held(PLAIN_STEEL, n1, n2, t2) + out, into, 2e-4, 'J/m²');
});

// ---- the steps ----
test('half and twice the lengths of the port, the steps of the burn and the steps of the table move no reading by more than 1%, and four times finer everywhere by less than 0.5%', () => {
  const go = (d: MotorDesign, tempC: number, q: { lengths: number; steps: number; table: number }) => {
    const P = propOf(d), bb = isPlain(d) ? burnBack(grainOf(d), q.table, 240) : burnBack3(chargeOf(d), q.lengths, (q.table * 96) / 160), a: Moment[] = [];
    burnPort({ bb, area: (s) => s.burnArea, rhoP: P.rhoP, a: P.a * Math.exp(P.sigmaP * (tempC - 20)), n: P.n, cStar: P.cStar, gamma: P.gamma, erosion: 1, throatD: d.throatD, wear: throatWear(d, { tempC }, d.throatD), floor: P_AMB, held: true, faces: segmentsOf(d).n * segmentsOf(d).ends, space: freeSpace(d, bb), cEff: (stay) => burnedShare(P, 1000 * stay), lengths: q.lengths, steps: q.steps }, (m) => { a.push(m); return false; });
    const F = a.map((m) => thrustOf(d, m.p, m.throat)); let I = 0; for (let i = 1; i < a.length; i++) I += ((F[i] + F[i - 1]) / 2) * (a[i].t - a[i - 1].t); const [from, to] = actionOf(a as never); return { peak: Math.max(...a.map((m) => m.pHead)), impulse: I, action: to - from };
  };
  for (const [name, d, tempC] of [['the sandbox motor', SANDBOX, 20], ['boost and sustain', made('boost'), 20], ['four segments', made('stack'), 20], ['a slim port, very hot', { ...SANDBOX, port: { kind: 'star', points: 5, tipD: 100, valleyD: 30 }, grainLength: 1300, throatD: 52 } as MotorDesign, 80], ['six nozzles', { ...SANDBOX, nozzles: 6 } as MotorDesign, -60]] as [string, MotorDesign, number][]) {
    const base = go(d, tempC, { lengths: 12, steps: 80, table: 160 }), f = fire(d, { tempC, holds: true }); close(base.peak, f.peak, 1e-12, `${name}: the same firing as in the game`); close(base.impulse, f.impulse, 1e-12, name);
    for (const [more, k] of [[{ lengths: 6 }, 0.01], [{ lengths: 24 }, 0.01], [{ steps: 40 }, 0.01], [{ steps: 160 }, 0.01], [{ table: 80 }, 0.01], [{ table: 320 }, 0.01], [{ lengths: 48, steps: 320, table: 640 }, 5e-3]] as const) { const q = go(d, tempC, { lengths: 12, steps: 80, table: 160, ...more }); for (const key of ['peak', 'impulse', 'action'] as const) close(q[key], base[key], k, `${name}, ${JSON.stringify(more)}, ${key}`); }
  }
});

// ---- the views ----
test('one motor, one set of numbers: the firing, the check, the bid, the results, the comparison of saved designs, the stand and a link that is opened again', () => {
  for (const [name, d] of [['the sandbox motor', SANDBOX], ['the opening motor', OPENING], ['boost and sustain', made('boost')], ['four nozzles', made('four')]] as [string, MotorDesign][]) {
    const bb = burnBackOf(d), f = fire(d, { tempC: 20 }, bb), r = review(d, bb), b = bidOf(d, CONTRACT, bb), m = massOf(d, f.propMass), rows = (e: MotorDesign, g = f) => Object.fromEntries(resultsOf({ d: e, f: g, bb: burnBackOf(e), tempC: g.tempC, dry: massOf(e, g.propMass).dry, order: CONTRACT }).map((q) => [q.key, q.value])), v = rows(d), n = (key: string, i = 0) => Number(v[key].match(/\d+(\.\d+)?/g)![i]), check = (key: string) => r.checks.find((q) => q.key === key)!, near = (a: number, is: number, k: number, what: string) => assert.ok(Math.abs(a - is) <= 0.5001 * 10 ** -k, `${name}, ${what}: ${a}, not ${is}`);
    assert.deepEqual([r.nominal.peak, r.nominal.impulse, r.nominal.action, r.mass.total], [f.peak, f.impulse, f.action, m.total], `${name}: the check`); close(b.basis.hotPeak, r.hot.peak, 1e-12, `${name}: the bid`);
    near(n('peak'), f.peak, 1, 'peak pressure'); near(n('peak', 1), action(f).p, 1, 'mean pressure'); near(n('impulse'), f.impulse / 1e3, 1, 'impulse'); near(n('thrust'), action(f).F / 1e3, 1, 'mean thrust'); near(n('time', 1), f.action, 1, 'action time'); near(n('mass'), m.total, 1, 'mass'); near(n('burst'), check('burst').is, 2, 'burst factor'); { const hot = rows(d, r.hot), last = (key: string) => Number(/then ([\d.]+) °C/.exec(hot[key])![1]); near(Math.max(last('bond'), last('ends')), check('heat').is, 0, 'hottest case, on the hottest day'); }
    assert.deepEqual(rows(readLink(linkOf(d))!, fire(readLink(linkOf(d))!, { tempC: 20 })), v, `${name}: the link`);
    // the stand has a chamber that has to fill, so it reads a little lower. Most where the peak comes at the moment of ignition: a tight port has opened a little by the time that the chamber is full
    const seen = onTheStand(d, f, bb).report; assert.ok(seen.peak.v <= f.peak && seen.peak.v > (f.peak === f.frames[0].pHead ? 0.95 : 0.985) * f.peak, `${name}: the stand reads ${seen.peak.v} MPa, the model ${f.peak} MPa`); close(seen.impulse.v, f.impulse / 1e3, 4e-3, `${name}: impulse on the stand`); close(seen.action.v, f.action, 0.015, `${name}: action time on the stand`);
  }
});

test('the flame comes to the case where the drawn port says, also from wide and rounded points', () => {
  // The hot stripes of the picture and the sensors on the case hang on this. A star with wide points once counted here as a sharp one, and its flame came up to 18 mm too late between two points
  const R = 94, turn = Array.from({ length: 180 }, (_, i) => (i * 2 * Math.PI) / 180), star = { kind: 'star', points: 5, tipD: 120, valleyD: 60 } as const;
  for (const port of [star, { ...star, open: 0.3 }, { ...star, open: 0.6 }, { ...star, fillet: 4 }, { ...star, points: 8, open: 0.5, fillet: 4 }, { kind: 'slots', slots: 6, coreD: 60, slotW: 10, slotD: 130 }, { kind: 'circular', d: 80 }] as Hole[]) { const second = gapTo(port), game = webToCase(port as MotorDesign['port'], R, turn); turn.forEach((a, i) => assert.ok(Math.abs(game[i] - second(R * Math.cos(a), R * Math.sin(a))) < 0.02, `${JSON.stringify(port)} at ${(180 * a) / Math.PI} degrees: ${game[i]} mm, and ${second(R * Math.cos(a), R * Math.sin(a))} by the second way`)); }
});
