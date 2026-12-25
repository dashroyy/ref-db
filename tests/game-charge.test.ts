// A charge that changes along the way: how it burns, heats the case, takes its flaws and feeds the waves. And: a motor of before fires as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { radialPins } from '../src/lib/closures.ts';
import { burnBack, frontAt, type Port } from '../src/lib/grain.ts';
import { burnBack3, cellsOf, type Charge, type Length } from '../src/lib/grain3d.ts';
import { CONTRACT, SANDBOX, bidOf, caseLimit, deliver, review, setField, setMetal } from '../src/lib/game/contract.ts';
import { boresAt, gasAt, meanArea, modesAt, spaces } from '../src/lib/game/chamber.ts';
import { bondOf, contacts, firsts, heatOf } from '../src/lib/game/heat.ts';
import { heatRows, hotWall } from '../src/lib/game/hotwall.ts';
import * as K from '../src/lib/game/make.ts';
import { LOOK_MOTOR, aheadOf, areasWith, burnBackFor, chargeOf, closureOf, closureStrength, fire, grainOf, isPlain, metalOf, pinsOf, portToThroat, ringOf, wallStrengths, type Cracks, type Firing, type MotorDesign } from '../src/lib/game/motor.ts';
import { nozzleStations } from '../src/lib/game/outline.ts';
import { EDGE, PIN, PITCH, pinHolds, pinRing, pinRoom } from '../src/lib/game/pins.ts';
import type { Row } from '../src/lib/game/results.ts';
import { ELASTIC } from '../src/lib/game/stock.ts';
import { spaceOf } from '../src/game/geometry.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m}: ${a}, not ${b}`), within = (a: number, lo: number, hi: number, m = '') => assert.ok(a >= lo && a <= hi, `${m}: ${a}, not ${lo} to ${hi}`);
const S = SANDBOX, round = (d: number): Port => ({ kind: 'circular', d }), slots = (coreD: number, slotW = 12, slotD = 160): Port => ({ kind: 'slots', slots: 8, coreD, slotW, slotD }), star: Port = { kind: 'star', points: 6, tipD: 120, valleyD: 60 }, wide: Port = { ...star, open: 0.4, fillet: 4 } as Port;
const T: MotorDesign = { ...S, throatD: 41, exitD: 116 }, END: MotorDesign = { ...S, port: { kind: 'end' } as Port, grainLength: 300, throatD: 13, exitD: 40, insulation: 10 };
/** One motor of each new kind. */
const SHAPES: Record<string, MotorDesign> = {
  'rear slots': { ...T, port: round(57), rear: { port: slots(57, 10, 150), share: 0.25 } }, 'rear slots, two thicknesses': { ...T, insulation: 2, hotInsulation: 9, port: round(57), rear: { port: slots(57, 10, 150), share: 0.25 } },
  'star in front': { ...T, port: star, rear: { port: round(70), share: 0.65 } }, 'two segments, two thicknesses': { ...T, insulation: 1.6, hotInsulation: 10.2, port: round(66), segments: 2, ends: 2 },
  '3 grooves': { ...T, port: round(66), grooves: { n: 3, width: 10, d: 150 } }, 'wide star': { ...T, port: wide }, draught: { ...T, draft: 2 }, 'end burner': { ...END, endInsulation: 16 },
  'stepped bore': { ...T, port: round(56), rear: { port: round(90), share: 0.33 } }, 'wide star, rear slots, draught, two thicknesses': { ...T, throatD: 44, port: { ...wide, points: 8 } as Port, rear: { port: slots(80, 10, 150), share: 0.25 }, draft: 2, insulation: 5, hotInsulation: 9 },
};
const kinds = Object.entries(SHAPES), cold = CONTRACT.tCold, hot = CONTRACT.tHot, run = (d: MotorDesign, tempC = 20, cracks?: Cracks, bb = burnBackFor(d)) => fire(d, { tempC, holds: true, ...(cracks ? { cracks } : {}) }, bb);
const row = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin?: boolean): Row => ({ group, key, label, value, page, say, how, ...(mark ? { mark } : {}), ...(margin ? { margin } : {}) });
const madeOf = (f: Firing) => f.frames.reduce((s, q, i, a) => s + (i ? ((q.mdot + a[i - 1].mdot) / 2) * (q.t - a[i - 1].t) : 0), 0) / f.propMass, u = { bore: 1, xray: 1 };
const crack = (count: number, share: number, depth: number): K.ChargeFlaw => ({ kind: 'crack', count, share, depth, arc: 0, u }), unbond = (share: number, arc: number): K.ChargeFlaw => ({ kind: 'unbond', count: 1, share, depth: 0, arc, u });

/** 36 motors of four ports, three ways to divide the charge and three temperatures, and 40 drawn at random, all of the kind that there was before the port could change along the charge. */
function oldMotors(base: MotorDesign): [MotorDesign, number][] {
  const ports: Port[] = [{ kind: 'circular', d: 80 }, { kind: 'star', points: 6, tipD: 130, valleyD: 75 }, { kind: 'star', points: 9, tipD: 110, valleyD: 50 }, { kind: 'slots', slots: 8, coreD: 70, slotW: 10, slotD: 115 }], out: [MotorDesign, number][] = [];
  for (const port of ports) for (const [segments, ends] of [[1, 0], [1, 1], [3, 2]]) for (const t of [-30, 20, 50]) out.push([{ ...base, port, segments, ends }, t]);
  let s = 11; const r = (a: number, b: number) => a + (b - a) * ((s = (s * 48271) % 2147483647) / 2147483647), pick = <T>(q: T[]) => q[Math.floor(r(0, q.length))];
  for (let i = 0; i < 40; i++) {
    const D = r(80, 400), k = D / 200, tip = r(90, 150), port = pick<Port>([{ kind: 'circular', d: k * r(50, 110) }, { kind: 'star', points: Math.round(r(4, 11)), tipD: k * tip, valleyD: k * tip * r(0.4, 0.7) }, { kind: 'slots', slots: Math.round(r(4, 10)), coreD: k * r(50, 80), slotW: k * r(6, 12), slotD: k * tip }]), throatD = k * r(28, 48);
    out.push([{ ...base, caseOd: D, wall: k * r(1, 3), insulation: k * r(2, 8), grainLength: k * r(300, 1200), port, throatD, exitD: throatD * r(2, 3.3), coneDeg: r(10, 20), propellant: pick(['a', 'b', 'c', 'd']), insert: pick(['graphite', 'tungsten']), segments: Math.round(r(0.6, 4)), ends: pick([0, 1, 2]), dome: r(0.4, 1), jointEff: r(0.65, 1) }, r(-40, 60)]);
  }
  return out;
}
/** Peak (MPa), impulse (N·s), a sum over the whole trace, and the two temperatures of the case behind the charge and at the ends (°C), as the game gave them before a charge could change along the way.
 * The 40 with flat ends that burn beside a port are from version 4 of the orders: until then those ends burned as fast as the bore, and the peak was up to 9% higher. */
const BEFORE = [
  '6.97369251051 77763.9090224 5629.18790383 88.3760486089|7.71970431827 78699.3135856 5628.70103246 148.048772351|8.20497169013 79224.8405833 5628.41364474 187.77313576|6.34064485601 77827.9404752 5523.19016452 307.866844853',
  '7.01892207992 78768.5050432 5522.74666703 355.792880746|7.46013114085 79289.4425184 5522.40366477 385.068714345|4.4435796979 76347.7162528 5272.34799506 312.038890383|4.91409290166 77292.9199941 5269.40832414 359.879886786',
  '5.21995845252 77805.0603713 5275.87552469 389.001048421|7.59935589641 70816.2196788 4956.23934531 170.791634197|8.4089755468 71517.8799069 4841.34128077 229.777204906|8.93550710822 71903.7691248 4796.37130616 265.704928415',
  '7.32712107716 70854.7080062 4925.8728786 276.900561798|8.1074323077 71538.8413484 4925.07763452 327.592425845|8.61492699985 71922.7465633 4924.35778944 358.497512984|7.41747409722 69624.673035 5287.09763322 275.963571545',
  '8.18176973454 70275.2171667 5176.61612695 326.802798385|8.67773823094 70640.9891158 5132.29310886 357.657021036|10.0132616742 83512.4020155 6575.33719474 113.021318806|10.9852005496 84156.0676751 6578.21362922 175.393436633',
  '11.6134489768 84515.6882626 6579.74916904 213.658119137|10.8118938518 83513.7456903 6619.16362555 267.408072229|11.8624887871 84168.0828675 6511.26188923 318.276148458|12.5417723814 84525.8334066 6513.02267753 349.428472443',
  '14.6722045589 81924.0491982 6465.7447364 268.171332293|16.0987957428 82558.2400092 6421.9202069 319.248297528|17.0210354928 82911.214978 6378.56945458 350.423336781|8.41031750931 78840.3049213 6227.45168157 97.4255782049',
  '9.2518191938 79422.8083356 6229.14926895 160.681079623|9.79681649629 79755.7270199 6076.73739832 199.582655422|9.03297574609 78848.9863182 6129.92839062 251.839621051|9.93444753113 79429.8039259 6175.79361435 304.086661912',
  '10.5200726904 79753.1293159 6176.74432063 335.985072853|12.0975675587 77337.7519873 6184.73794002 252.570070167|13.3062314019 77911.4029767 6185.52038342 304.881924694|14.0891533695 78230.2751731 6186.01285779 336.801991944',
  '32.0596318742 3671.08303796 1431.52300754 418.830546486|2.24445356899 224035.700151 11121.4021223 163.379849016|11.5684423762 101912.909857 6038.89919402 363.873488123|1.26813291665 24837.3282898 4300.21856539 397.334154261',
  '23.9990040071 139969.599016 5416.64282716 79.3785802598|4.2389681412 3167.5268441 1620.44348778 262.113275499|12.58846553 131361.227269 6500.75942129 208.961810723|10.8963243153 244221.129533 10620.7979544 142.489636414',
  '35.6742030732 27011.90625 3656.26556662 230.046235525|1.22518632143 202310.071645 10811.5085101 302.33774078|5.27760400168 345103.893059 11877.628038 255.525737332|28.3696784645 558906.539236 17269.9455928 171.452641552',
  '2.23583273595 26054.243775 3487.28683613 293.358566529|1.10037054384 51421.2271683 5438.46504969 339.431557793|17.2890994794 37783.0733702 3375.62504823 533.887504441|17.7592610568 39965.1567192 3631.94618005 376.69353383',
  '1.4927213505 90771.1480513 8026.18312989 295.070940699|7.12336850512 4146.19495933 2337.99011003 388.916319587|40.3207524114 7480.75361751 2787.01021846 392.224242409|3.47756700495 50621.1512579 4044.10407155 150.001487366',
  '6.27673968613 90735.5386075 5384.47229273 114.691469932|8.10962997295 342520.339551 13290.6101212 17.2654367221|1.56084096886 31851.3941984 5690.23869889 247.484445441|3.73632985583 77525.4273578 6527.55341438 162.379356002',
  '16.0916357998 289002.278432 11279.1411977 143.453651138|7.19596471148 63618.6188596 4068.38113752 318.263096618|7.01813118885 25573.2043923 2886.21082911 466.478941805|6.0075268402 252387.578843 10882.3703808 521.280845661',
  '9.20885684203 234445.809633 11511.7678538 194.213683054|6.4493569456 38449.9183258 3133.28949011 429.6465532|3.32540984153 262775.871016 11640.2767167 154.278740173|18.8034932122 231945.879266 8322.31484162 122.670294551',
  '2.15246276543 2074.86515014 1286.68733123 347.68895463|53.2514723563 297645.598342 10253.2070079 146.52144592|25.3449950872 192243.681351 6921.26110764 254.440429856|3.96259272897 167181.587583 9158.02582693 392.223006657',
  '9.15502795449 74308.5309641 4530.45702693 365.046582521|6.63586219709 225419.449975 10053.2505523 125.819495823|24.8989674748 160188.994749 6096.13610647 180.538572923|16.6291226013 453190.446283 15902.9191852 295.843497758',
].join('|').split('|').map((v) => v.split(' ').map(Number));

test('the motors of before fire as before, to 1e-9: 36 on a grid and 40 at random', () => {
  const all = oldMotors(LOOK_MOTOR); assert.equal(all.length, 76); assert.equal(BEFORE.length, 76);
  all.forEach(([d, tempC], i) => { assert.ok(isPlain(d)); const f = run(d, tempC), b = bondOf(d, f, metalOf(d).heat); [f.peak, f.impulse, f.frames.reduce((s, q) => s + q.t * q.mdot + q.throat, 0), b.tube.peak + b.ends.peak].forEach((v, j) => near(v, BEFORE[i][j], 1e-9, `motor ${i}, number ${j}`)); });
});

test('closed forms: a step in the bore, a taper and an end burner', () => {
  const od = 188, R = 94, L = 900, charge = (lengths: Length[], more: Partial<Charge> = {}): Charge => ({ od, length: L, pieces: [{ from: 0, to: L, fore: false, aft: false, lengths }], ...more });
  const check = (bb: ReturnType<typeof burnBack3>, area: (y: number) => number, rel: number, what: string) => { let n = 0; for (const s of bb.steps) { const a = area(s.y); if (Number.isFinite(a)) { near(s.burnArea, a, rel, `${what} at ${s.y}`); n++; } } assert.ok(n >= 10, `${what}: ${n} points`); };
  // the ring face of the step burns forwards, round the edge at the wider bore
  { const a = 28, b = 45, L1 = 600, L2 = 300; check(burnBack3(charge([{ from: 0, to: L1, port: round(2 * a) }, { from: L1, to: L, port: round(2 * b) }])), (y) => (a + y < b ? 2 * Math.PI * (a + y) * (L1 - y) + Math.PI * (b * b - (a + y) ** 2) + Math.PI ** 2 * b * y + 2 * Math.PI * y * y + 2 * Math.PI * (b + y) * L2 : NaN), 2e-4, 'step'); }
  { const a = 35, t = 6; check(burnBack3(charge([{ from: 0, to: L, port: round(2 * a) }], { taper: t })), (y) => (y < R - a - t ? 2 * Math.PI * L * (a + t / 2 + y) : NaN), 5e-5, 'taper'); }
  { const bb = burnBack3({ od, length: L, pieces: [{ from: 0, to: L, fore: false, aft: true, lengths: [{ from: 0, to: L, port: null }] }] }); check(bb, (y) => (y < L - 1 ? Math.PI * R * R : NaN), 1e-6, 'end burner'); near(bb.propVolume, Math.PI * R * R * L, 1e-6, 'volume'); near(bb.burnout, L, 1e-6, 'burnout'); }
  // a charge of one shape gives the areas that its own front does
  check(burnBack3(charge([{ from: 0, to: L, port: star }])), (y) => (y < 0.95 * burnBack({ od, length: L, segments: 1, burningEnds: 0, port: star }).web ? frontAt(star, y, R).perimeter * L : NaN), 2e-3, 'star');
});

test('the gas that comes out is the charge that was in, sound and with every kind of flaw', () => {
  for (const [name, d] of kinds) {
    const bb = burnBackFor(d), b = K.basisOf(d, bb, cold, hot); within(madeOf(run(d, 20, undefined, bb)), 0.998, 1.002, name);
    for (const q of [crack(1, 0.6, 2.4), crack(3, 0.8, 6), ...(d.port.kind === ('end' as string) ? [] : [crack(3, 1, bb.web)]), unbond(0.15, 60), unbond(0.25, 90), unbond(0.25, 140)]) for (const t of [cold, 20]) within(madeOf(run(d, t, K.asCracks(d, b, q, t), bb)), 0.998, 1.002, `${name}, ${q.kind} ${q.count} ${q.share} ${q.depth} ${q.arc}, ${t} °C`);
  }
});

test('12 lengths are enough, and a second thickness that is the same changes nothing', () => {
  for (const [name, d] of kinds) {
    const at = [12, 48].map((n) => run(d, 20, undefined, burnBack3(chargeOf(d), n))); near(at[0].peak, at[1].peak, 0.015, `${name}, peak`); near(at[0].impulse, at[1].impulse, 0.002, `${name}, impulse`);
    if (!d.hotInsulation && d.port.kind !== ('end' as string)) near(run({ ...d, hotInsulation: d.insulation + 1e-4 }).peak, run(d).peak, 1e-3, `${name}, hotInsulation`);
  }
  near(burnBackFor(SHAPES['rear slots'], 160, 90).propVolume, burnBackFor(SHAPES['rear slots']).propVolume, 1e-3, 'quick look, volume'); near(run(SHAPES['rear slots'], 20, undefined, burnBackFor(SHAPES['rear slots'], 160, 90)).peak, run(SHAPES['rear slots']).peak, 0.01, 'quick look, peak');
});

test('a hair of draught moves neither the heat nor the losses', () => {
  for (const port of [round(66), star, slots(60, 10, 130)]) {
    const [a, b] = [0, 0.001].map((draft) => { const d = { ...S, insulation: 3, port, ...(draft ? { draft } : {}) }, basis = K.basisOf(d, burnBackFor(d), cold, hot, 330); return { bare: basis.bare, lost: K.robustness(d, basis) }; });
    a.bare.forEach((v, i) => assert.ok(Math.abs(v - b.bare[i]) < 1, `${port.kind}: ${v} and ${b.bare[i]} °C`)); assert.ok(Math.abs(a.lost.lost - b.lost.lost) < 0.002, `${port.kind}: ${a.lost.lost} and ${b.lost.lost}`); assert.ok(a.lost.by.charge > 0.002, `${port.kind}: the limit is low enough to lose some to the charge, ${JSON.stringify(a.lost.by)}`);
  }
});

test('the rule of the port against the throat goes with the size, and a groove is never divided', () => {
  for (const L of [350, 700]) { const at = [80, 100, 200, 300].map((D) => { const k = D / 200, d = { ...S, caseOd: D, wall: 1.2 * k, insulation: 5 * k, grainLength: L * k, throatD: (L === 350 ? 30 : 44) * k, exitD: 100 * k, port: round(56 * k), rear: { port: round(110 * k), share: 0.2 } }; return portToThroat(d, burnBackFor(d)); }); for (const v of at) near(v, at[2], 0.01, `${L}`); }
  for (const L of [160, 300, 900]) { const c = chargeOf({ ...S, grainLength: L, port: round(66), grooves: { n: 4, width: 10, d: 150 } }), g = cellsOf(c).filter((q) => c.pieces[q[2]].lengths[q[3] % 100].groove); assert.equal(g.length, 4, `${L} mm`); for (const q of g) near(q[1] - q[0], 10, 1e-9, `${L} mm`); }
});

test('the flame comes to the case first where the web is thin, and the case shows it', () => {
  const d: MotorDesign = { ...S, port: round(66), rear: { port: slots(66), share: 0.25 } }, f = run(d), t = firsts(d, f), h = heatOf(d, f, nozzleStations(d), metalOf(d).heat), L = d.grainLength; within(t.at(-1)!, 1.7, 2.1, 'rear'); within(t[0], 9.1, 9.5, 'front'); near(contacts(d, f).usual, Math.min(...t), 1e-9, 'first of all');
  for (const T1 of [h.end + 20, h.end + 60]) assert.ok(h.outside(T1, 0.4 * L, 0) > h.outside(T1, -0.3 * L, 0) + 40, `${T1} s: rear ${h.outside(T1, 0.4 * L, 0)}, front ${h.outside(T1, -0.3 * L, 0)}`);
  // behind the bottom of a slot, and between two slots
  assert.ok(h.outside(h.end + 60, 0.4 * L, 0) > h.outside(h.end + 60, 0.4 * L, Math.PI / 8) + 20);
  // with two thicknesses the rear stays cooler than under the usual one alone
  const two = { ...d, hotInsulation: 9 }, g = run(two), k = bondOf(two, g, metalOf(two).heat); assert.ok(k.early!.peak < h.bond.tube.peak - 50, `${k.early!.peak} and ${h.bond.tube.peak}`); assert.ok(k.tube.peak < h.bond.tube.peak - 50); assert.ok(contacts(two, g).early! < 0.5 * contacts(two, g).usual);
});

test('an end burner burns for a minute, and the wall behind it is bare from ignition at the nozzle end', () => {
  for (const [insert, burn, impulse, throat] of [['graphite', 63.2, 23.5, 18.1], ['tungsten', 52.7, 25.4, 13.7]] as const) { const f = run({ ...END, insert }); near(f.burnTime, burn, 0.01, insert); near(f.impulse / 1000, impulse, 0.01, insert); near(f.frames.at(-1)!.throat, throat, 0.01, insert); near(f.areaRatio, 1, 1e-6, 'the area stays the same'); }
  const f = run(END), h = heatOf(END, f, nozzleStations(END), metalOf(END).heat), L = END.grainLength; assert.equal(contacts(END, f).usual, 0); assert.equal(firsts(END, f)[0], Math.max(...firsts(END, f))); assert.ok(firsts(END, f).at(-1)! < 0.1 * f.burnTime);
  let was = Infinity; for (const x of [0.49, 0.3, 0.1, -0.1, -0.3, -0.45]) { const v = h.outside(h.end + 60, x * L, 1); assert.ok(v < was - 2, `${x}: ${v} after ${was}`); was = v; } assert.ok(h.outside(h.end + 60, 0.49 * L, 1) > 60 && was < 25, 'hot at the nozzle end and still cold in front');
});

test('flaws in an end burner: a crack keeps its depth, and a bad bond opens a wall from the face forwards', () => {
  const bb = burnBackFor(END), b = K.basisOf(END, bb, cold, hot), f = run(END, 20, undefined, bb), rise = (q: K.ChargeFlaw) => run(END, 20, K.asCracks(END, b, q, 20), bb).peak / f.peak;
  within(rise(unbond(0.25, 90)), 1.6, 1.8, '90° over 25%'); within(rise(crack(1, 0.6, 2.4)), 1.01, 1.1, 'one shallow crack'); assert.ok(rise(crack(3, 0.8, 6)) > rise(crack(1, 0.6, 2.4)));
  assert.equal(K.crackChance(END, b), 0.04); assert.equal(K.opens(END, b, crack(1, 1, 200), -40), false); assert.equal(K.opens(END, b, unbond(0.1, 60), 20), true);
  // with the deepest crack the burning area is that of the face and of two walls as deep as the crack, for as long as the face has something left to burn
  const q = K.asCracks(END, b, crack(2, 0.5, 5), 20), all = areasWith(END, bb, q).all, face = bb.steps[0].burnArea; assert.ok(all[2] > face * 1.01 && all[2] < face * 1.3, `${all[2] / face}`); assert.ok(Math.abs(all[Math.floor(all.length / 2)] / all[2] - 1) < 0.01, 'the crack stays as deep as it is');
  // words
  const make = (q: K.ChargeFlaw) => { const unit = { ...K.makeUnit(END, b, 7, 0), crack: q }, r = K.fireUnit({ ...END, wall: 8 }, unit, 20, b); return K.explain(END, unit, r, b); };
  const face1 = make(crack(2, 0.5, 5)), wall1 = make(unbond(0.25, 90)); assert.match(face1.what.join(' '), /2 cracks in the burning face, 5\.0 mm deep, across 50% of it/); assert.match(face1.what.join(' '), /stays as deep as it is/); assert.match(wall1.what.join(' '), /over 75 mm of its length, from the burning face forwards, and 90° round it/); assert.match(wall1.what.join(' '), /flame ran along that wall at ignition/);
});

test('the rise that the shop works out is that of the firing', () => {
  for (const [name, d] of kinds) { const bb = burnBackFor(d), b = K.basisOf(d, bb, cold, hot), f = run(d, 20, undefined, bb); for (const q of [crack(1, 0.6, 2.4), unbond(0.15, 60)]) { const c = K.asCracks(d, b, q, 20); near(K.crackRise(d, b, c), run(d, 20, c, bb).peak / f.peak, 0.015, `${name}, ${q.kind}`); } }
});

test('review, bid, delivery, hot wall and heat run for one motor of each new kind', () => {
  for (const [name, d] of kinds) {
    const bb = burnBackFor(d), f = fire(d, { tempC: 50, holds: true }, bb), m = metalOf(d).heat, h = heatOf(d, f, nozzleStations(d), m), b = bondOf(d, f, m); assert.deepEqual(h.bond, b, name); assert.equal(h.bondPeak, Math.max(b.tube.peak, b.early?.peak ?? 0, b.ends.peak));
    for (const x of [-0.5, -0.2, 0, 0.3, 0.5]) for (const t of [0, h.end / 2, h.end, h.end + 100]) { const v = h.outside(t, x * d.grainLength, 1); assert.ok(v >= 20 - 1 && v <= Math.max(h.bondPeak, 50) + 1, `${name} ${x} ${t}: ${v}`); }
    assert.ok(hotWall(d, f).least > 0); const rows = heatRows({ d, f, hot: fire(d, { tempC: hot, holds: true }, bb), web: bb.web, limit: caseLimit(d), tHot: '+60 °C' }, row); for (const r of rows) assert.doesNotMatch(`${r.value} ${r.say} ${r.how.join(' ')}`, /NaN|Infinity|undefined|null|-\d/, `${name}, ${r.key}`); if (d.hotInsulation) assert.match(rows[0].how.join(' '), /There are two thicknesses/); if (d.port.kind === ('end' as string)) assert.match(rows[0].how.join(' '), /bare from the start/); assert.ok(review(d, bb).checks.length > 5); assert.ok(bidOf(d, CONTRACT, bb).cost > 0); assert.ok(deliver(d, CONTRACT, bb).made.units.length > 0);
    // flame ahead, as a crack makes it, never brings the first contact later
    const at = contacts(d, f).usual; assert.ok(contacts(d, aheadOf(f, 5)).usual <= at + 1e-9, name);
  }
});

test('the port of each length feeds the waves and the flow; the same port in 12 lengths rings as before', () => {
  for (const [port, L] of [[round(66), 900], [star, 700]] as [Port, number][]) {
    const d: MotorDesign = { ...S, port, grainLength: L }, s = spaceOf(d), f = run(d), bb12 = burnBack3(chargeOf({ ...d, draft: 1e-6 }), 12); assert.equal(bb12.cells!.length, 12);
    for (const k of [0, 0.4, 0.8]) {
      const q = f.frames[Math.floor(k * (f.frames.length - 1))], one = boresAt(d, f.bb, q), many = boresAt(d, bb12, { ...q, webs: new Float32Array(12).fill(q.y) }); assert.equal(one.length, 1); assert.equal(many.length, 12); near(meanArea(many), meanArea(one), 0.005, 'area');
      const now = { p: q.p, throat: q.throat }, a = modesAt(d, s, { ...now, portArea: meanArea(one) }), b = modesAt(d, s, { ...now, portArea: many }), c = modesAt(d, s, { ...now, portArea: one }); a.forEach((m, i) => { near(b[i].f, m.f, 0.01, `${port.kind} ${k} ${m.key}`); near(c[i].f, m.f, 1e-9, `one part ${m.key}`); assert.ok(Math.abs(b[i].rate - m.rate) < 0.05 * Math.abs(m.rate) + 5, `${port.kind} ${k} ${m.key}: ${b[i].rate} and ${m.rate}`); });
      for (const x of [-0.45, 0, 0.45]) { const v = gasAt(d, s, meanArea(one), q.throat, x * L, q.pHead / q.p), w = gasAt(d, s, many, q.throat, x * L, q.pHead / q.p); assert.ok(Math.abs(v.M - w.M) < 0.01 && Math.abs(v.p - w.p) < 0.005, `${port.kind} ${k} ${x}: ${JSON.stringify(v)} ${JSON.stringify(w)}`); }
    }
  }
  // boost and sustain: a wider rear makes the first note along the chamber different from that of the mean area, and the parts add up to the length
  const d = SHAPES['rear slots'], f = run(d), q = f.frames[0], b = boresAt(d, f.bb, q), s = spaceOf(d); near(b.reduce((v, x) => v + x.to - x.from, 0), d.grainLength, 1e-9, 'lengths'); near(b.reduce((v, x) => v + x.gas, 0), 1, 1e-9, 'gas'); near(spaces(s, b).reduce((v, x) => v + x[0], 0), spaces(s, 1)[0][0] + spaces(s, 1)[1][0] + spaces(s, 1)[2][0], 1e-9, 'length of the tubes');
  assert.ok(Math.abs(modesAt(d, s, { p: q.p, throat: q.throat, portArea: b })[0].f / modesAt(d, s, { p: q.p, throat: q.throat, portArea: meanArea(b) })[0].f - 1) > 0.05);
  // in front of the face of an end burner there is no gas, so the tube is short and rings high, and its frequency falls as the face goes forwards
  const e = run(END), se = spaceOf(END), first = [0.1, 0.5, 0.9].map((k) => { const x = e.frames[Math.floor(k * (e.frames.length - 1))]; return modesAt(END, se, { p: x.p, throat: x.throat, portArea: boresAt(END, e.bb, x) })[0].f; }); assert.ok(first[0] > first[1] && first[1] > first[2], first.join(' '));
});

test('pins: the formulas of the closures page, and a joint that outlasts the case', () => {
  // the example of the page, by hand: τ = F/(n·πd²/4), σ = F/(n·d·t) and τ = F/(2n(e − d/2)t), and the least pressure over the strengths
  const j = { Ri: 100, wall: 4, skirt: 12, n: 16, size: 10, case: { uts: 1250, yield: 1100 }, closure: { uts: 570, yield: 500 } }, rise = 3, A = Math.PI * j.Ri ** 2, per = (s: number) => A / (j.n * s), e = EDGE * j.size, t = j.wall + rise, bear = (u: number) => u * 1.9;
  const hand = { pin: (0.6 * PIN.uts) / per((Math.PI * j.size ** 2) / 4), bc: bear(j.case.uts) / per(j.size * t), bk: bear(j.closure.uts) / per(j.size * j.skirt), sc: (0.6 * j.case.uts) / per(2 * (e - j.size / 2) * t), sk: (0.6 * j.closure.uts) / per(2 * (e - j.size / 2) * j.skirt) }, [first, least] = Object.entries(hand).sort((x, y) => x[1] - y[1])[0], got = pinHolds(j, rise);
  assert.ok(got.p <= least + 1e-9); if (got.first !== 'net') { near(got.p, least, 1e-9, first); assert.equal(got.first, first); } near(radialPins({ ds: 200, D: 200, t, caseMat: j.case, closureMat: j.closure, n: j.n, d: j.size, e, t2: j.skirt, e2: e, pinMat: PIN }).V, A / j.n, 1e-9, 'load of one pin at 1 MPa');
  // the ring is no thicker than it has to be, more pins hold more until they crowd, and the most that fit leave the smallest pitch
  const want = 30, r = pinRing(j, want, 0.5, 40); assert.ok(pinHolds(j, r).p >= Math.min(want, pinHolds(j, 40).p) - 1e-6); assert.ok(r <= 0.5 || r >= 40 || pinHolds(j, r - 0.05).p < want + 1e-6); assert.ok(pinHolds({ ...j, n: 20 }, 6).p > pinHolds({ ...j, n: 12 }, 6).p); const n = pinRoom(100, 10); assert.ok((2 * Math.PI * 100) / n >= PITCH * 10 && (2 * Math.PI * 100) / (n + 1) < PITCH * 10);
  for (const mat of ['d6ac', 'al2219', 'carbon']) for (const od of [80, 200, 300, 400]) {
    const d: MotorDesign = { ...setField(setMetal(S, mat), 'caseOd', od, true), joint: 'pins' }, w = wallStrengths(d), q = pinsOf(d); assert.ok(closureStrength(d) >= 1.05 * Math.min(w.case, w.dome) * (1 - 1e-6), `${mat} ${od}: ${closureStrength(d) / Math.min(w.case, w.dome)}`);
    assert.equal(q.n, 12); assert.ok(q.n <= pinRoom(q.Ri, q.size)); assert.equal(q.skirt, 0.04 * od); within(ringOf(d), 0.01 * od - 1e-9, 0.09 * od + 1e-9, `${mat} ${od}, ring`); near(q.closure.yield, ELASTIC[d.closureMat ?? 'al'].fy, 1e-9); near(closureOf(d).uts, q.closure.uts, 1e-9);
  }
});

test('the propellant-grain page: the table and the two curves of the shapes that change along the charge', () => {
  const page = readFileSync(new URL('../src/content/docs/motor/propellant-grain.mdx', import.meta.url), 'utf8'), says = (...t: string[]) => { for (const q of t) assert.ok(page.includes(q), `the page says ${q}`); }, num = (v: number, k = 0) => v.toFixed(k).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  // the propellant, the case and the pressure equation of its worked example
  const a = 4.05, n = 0.35, rho = 1770, cStar = 1540, CF = 1.5, L = 600, Kn = 7 ** (1 - n) * 1e9 / (rho * a * cStar), charge = (lengths: Length[], aft = false) => burnBack3({ od: 150, length: L, pieces: [{ from: 0, to: L, fore: false, aft, lengths }] });
  const burn = (bb: ReturnType<typeof burnBack3>) => { const st = bb.steps.filter((q) => q.burnArea > 0), At = Math.max(...st.map((q) => q.burnArea)) / Kn, p = (A: number) => (A / At / 1e9 * rho * a * cStar) ** (1 / (1 - n)); let t = 0; const at = st.map((q, i) => { if (i) t += ((q.y - st[i - 1].y) / 2) * (1 / (a * p(q.burnArea) ** n) + 1 / (a * p(st[i - 1].burnArea) ** n)); return { t, y: q.y, A: q.burnArea, p: p(q.burnArea), F: (CF * p(q.burnArea) * At) / 1000 }; }); return { at, Dt: Math.sqrt((4 * At) / Math.PI), m: bb.propVolume * rho * 1e-9 }; };
  const bb = charge([{ from: 0, to: 420, port: round(50) }, { from: 420, to: L, port: { kind: 'slots', slots: 10, coreD: 50, slotW: 6, slotD: 140 } }]), b = burn(bb), top = b.at.reduce((x, y) => (y.p > x.p ? y : x)), low = b.at.filter((q) => q.y > 5 && q.y < 44).reduce((x, y) => (y.p < x.p ? y : x)), last = b.at.at(-1)!;
  says(`| ${num(Math.round(top.A / 100) * 100)} mm² at the peak, ${num(Math.round(low.A / 100) * 100)} mm² when`, `| ${num(b.Dt, 1)} mm |`, `${num(top.p, 1)} MPa, then ${num(low.p, 1)} MPa, and ${num(last.p, 1)} MPa at the end`, `${num(top.F, 1)} kN, then ${num(low.F, 1)} kN, and ${num(last.F, 1)} kN at the end`, `| ${num(last.t, 1)} s |`, `| ${num(b.m, 1)} kg |`, `| ${num((CF * cStar * b.m) / 1000, 1)} kN·s |`);
  near(top.A / low.A, 2.19, 0.005, 'step in the area'); near(top.p / low.p, 3.3, 0.02, 'step in the pressure'); near(low.y, 20, 0.03, 'web of the slotted part'); near(b.at.find((q) => q.y >= bb.cells!.at(-1)!.web)!.t, 0.6, 0.15, 'first contact behind the slots'); near(bb.cells![0].web, 50, 1e-6, 'first contact in front');
  const e = burn(charge([{ from: 0, to: L, port: null }], true)), end = e.at.at(-1)!; says(`| ${num(Math.round(e.at[0].A / 10) * 10)} mm² |`, `| ${num(e.Dt, 1)} mm |`, `| ${num(e.at[0].F, 2)} kN |`, `| ${num(end.t)} s |`, `| ${num(e.m, 1)} kg |`, `| ${num((CF * cStar * e.m) / 1000, 1)} kN·s |`);
  const wide1 = ((e.Dt + 2) / e.Dt) ** 2; near(wide1, 1.5, 0.03, 'throat worn by 1 mm'); near(wide1 ** (-1 / (1 - n)), 0.5, 0.05, 'and its pressure'); const gap = 0.25 * Math.PI * 150 * 100; near(gap, 11800, 0.005, 'gap'); near(gap / e.at[0].A, 0.67, 0.01, 'gap ÷ face'); near((1 + gap / e.at[0].A) ** (1 / (1 - n)), 2.2, 0.01, 'its pressure');
  // the curves of the figure: 36 and 4 px to the second, 22 px to the MPa
  const points = (id: string) => [...page.match(new RegExp(`id="${id}" d="M([^"]+)"`))![1].split('V')[0].matchAll(/([\d.]+) ([\d.]+)/g)].map((m) => [+m[1], +m[2]]), c = points('trace-boost').slice(0, -1); assert.ok(c.length > 30);
  for (const [x, y] of c) { const t = (x - 52) / 36, i = Math.max(1, b.at.findIndex((q) => q.t >= t - 2e-3)), u = b.at[i - 1], v = b.at[i], p = u.p + ((t - u.t) / (v.t - u.t)) * (v.p - u.p); assert.ok(Math.abs((290 - y) / 22 - p) < 0.03, `${t} s: ${(290 - y) / 22} and ${p} MPa`); } near((c.at(-1)![0] - 52) / 36, last.t, 0.002, 'end of the curve');
  const flat = points('trace-end'); near((290 - flat[0][1]) / 22, 7, 1e-6, 'level'); near((flat[1][0] - flat[0][0]) / 4, end.t, 0.003, 'end of the level');
});

test('fast enough to follow the hand; the limits are for a busy machine, at about four times the usual', () => {
  const med = (go: (i: number) => void) => { const t = Array.from({ length: 7 }, (_, i) => { const a = performance.now(); go(i); return performance.now() - a; }).sort((a, b) => a - b); return t[3]; }, W = { ...SHAPES['rear slots'], port: { ...wide, points: 8 } as Port, rear: { port: slots(80, 10, 150), share: 0.25 }, draft: 2, hotInsulation: 9 };
  // on a quiet machine: 21, 4, 65 and 39 ms, and 4 to 7 ms for a firing
  for (const [d, max] of [[SHAPES['rear slots'], 140], [{ ...T, port: star, segments: 8, ends: 1, hotInsulation: 9 }, 180], [W, 440], [{ ...T, port: round(60), grooves: { n: 4, width: 10, d: 150 }, hotInsulation: 9 }, 440]] as [MotorDesign, number][]) {
    const ms = med((i) => burnBackFor({ ...d, grainLength: d.grainLength + i * 1e-3 })); assert.ok(ms < max, `burn-back ${ms} ms`); const bb = burnBackFor(d), each = med(() => run(d, 20, undefined, bb)); assert.ok(each < 40, `firing ${each} ms`);
  }
});
