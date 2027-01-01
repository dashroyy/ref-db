import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOK_MOTOR, fire, propOf, strengths, type MotorDesign } from '../src/lib/game/motor.ts';
import { CASE_METALS, CLOSURES, CONES, ELASTIC, FIBRE_E, INSERTS, INSULATION, LAYERS, PROPELLANTS, SEALS, isGame, taped, wound, type Propellant, type Stock } from '../src/lib/game/stock.ts';
import { CHARGE, CLOSURE, HOT, INSUL, LINING } from '../src/lib/game/cost.ts';
import { gasConstant } from '../src/lib/game/heat.ts';
import { gasIndex, wearIndex } from '../src/lib/game/erosion.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { LEAD } from '../src/lib/game/plan.ts';
import { CHOICES, FIELDS, SANDBOX, boltRoom, burnBackOf, choose, fieldsOf, getField, randomDesign, rangeOf, readDesign, setBolts, setField, setMetal, setPort, sizeThroat, type ChoiceKey } from '../src/lib/game/contract.ts';
import { FIBRES } from '../src/lib/composite.ts';
import { material } from '../src/lib/materials.ts';
import orings from '../src/data/orings.json' with { type: 'json' };

/** Values that the website corrected after the game took them. They move scores, so they wait for the next version of the contracts. */
const WAITS: Record<string, string[]> = { pyro: ['k'] };
const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`);
const bb0 = burnBackOf(SANDBOX, 160), free = (d: MotorDesign, bb = burnBackOf(d, 160)) => fire(d, { tempC: 20, holds: true }, bb);

test('the values are those of the material library', () => {
  const lib = (n: string) => material(n) ?? assert.fail(`${n} is not in the library`);
  for (const [k, m] of Object.entries(CASE_METALS)) { if (!m.lib) continue; const q = lib(m.lib); near(m.rho, q.rho!, 0.005, k); assert.equal(m.uts, m.look === 'wound' ? taped(q.Ftu!) : q.Ftu, k); if (m.look === 'metal' || q.k) near(m.heat.k, q.k!, 0.01, k); if (q.cp && !q.defaults.includes('cp')) near(m.heat.cp, q.cp, 0.01, k); assert.equal(m.maxT, q.maxT, k); }
  for (const [k, m] of Object.entries(INSULATION)) { const q = lib(m.lib!); near(m.heat.rho, q.rho!, 0.005, k); assert.equal(m.heat.k, q.k, k); if (!isGame(m, 'cp')) assert.equal(m.heat.cp, q.cp, k); if (!isGame(m, 'char')) assert.equal(m.char, q.tPyro, k); }
  for (const [k, m] of [...Object.entries(INSERTS), ...Object.entries(CONES)]) { const q = lib(m.lib!); near(m.heat.rho, q.rho!, 0.005, k); if (WAITS[k]) { assert.notEqual(m.heat.k, q.k, k); continue; } assert.equal(m.heat.k, q.k, k); if (q.cp && !q.defaults.includes('cp')) assert.equal(m.heat.cp, q.cp, k); } // the erosion rates of the library are typical values, and the game works its own out of the wall and the gas (game-erosion)
  for (const [k, m] of Object.entries(CLOSURES)) { const q = lib(m.lib!); assert.equal(m.uts, q.Ftu, k); near(m.heat.rho, q.rho!, 0.005, k); }
  for (const [k, f] of [['carbon', 't700'], ['t800', 't800'], ['aramid', 'aramid'], ['glass', 's2']]) { const q = FIBRES.find((v) => v.key === f)!, l = LAYERS[k]; assert.equal(CASE_METALS[k].uts, wound(q.strength), k); assert.equal(l.fibre, q.strength, k); near(l.Ef, q.E * 1000, 0.001, k); near(l.E1, 0.6 * l.Ef + 1400, 1e-9, k); assert.ok(l.G12 < l.E2 && l.E2 < l.E1, k); }
  // the stress view: every metal of a case and every closure has its stiffness and its yield strength, and every wound case its layers
  for (const [k, m] of [...Object.entries(CASE_METALS), ...Object.entries(CLOSURES)]) { if (m.look === 'wound') { assert.ok(LAYERS[k], k); continue; } const e = ELASTIC[k], q = lib(m.lib!); near(e.E, q.E!, 0.001, k); assert.equal(e.nu, q.nu, k); assert.equal(e.fy, q.Fty, k); assert.ok(e.fy < m.uts!, k); }
  // the tape has no fibre of its own in the library: what is written down gives back its strength and its stiffness
  const tape = lib(CASE_METALS.bmi.lib!), l = LAYERS.bmi; near(0.6 * 0.8 * l.fibre, tape.Ftu!, 0.001); near(l.E1, tape.E!, 0.001); near(0.6 * l.Ef + 1400, l.E1, 0.001); assert.equal(FIBRE_E.bmi, l.Ef); assert.ok(l.G12 < l.E2 && l.E2 < l.E1);
  for (const [k, s] of Object.entries(SEALS)) if (s.code) { const q = orings.compounds.find((v) => v.code === s.code) ?? assert.fail(k); assert.deepEqual([s.min, s.max], [q.tMin, q.tMax], k); }
});

test('a number that is not the one of the material library is marked as a game value, and no other is', () => {
  const like: Record<string, string> = { carbon: 'Carbon/epoxy, filament-wound case (hoop)', t800: 'Carbon/epoxy, filament-wound case (hoop)', aramid: 'Aramid/epoxy (Kevlar)', glass: 'S-glass/epoxy' };
  type Any = Stock & { heat: { k: number; cp: number }; maxT?: number; char?: number; erosion?: number }; let marked = 0;
  for (const [t, list] of Object.entries({ CASE_METALS, INSULATION, INSERTS, CONES, CLOSURES })) for (const [k, m] of Object.entries(list) as [string, Any][]) {
    const q = material(m.lib ?? like[k]) ?? assert.fail(`${t} ${k}`), has = (p: 'k' | 'cp' | 'maxT' | 'tPyro' | 'erosion') => (q.defaults.includes(p) ? undefined : (q[p] as number | undefined)), through = m.lib ? has('k') : ((q as { kz?: number }).kz ?? has('k')); // a wound wall passes its heat across the layers
    const pairs: [string, number | undefined, number | undefined][] = [['k', m.heat.k, through], ['cp', m.heat.cp, has('cp')], ['maxT', m.maxT, has('maxT')], ['char', m.char, has('tPyro')], ['erosion', m.erosion, has('erosion')]];
    const off = pairs.filter(([p, is, want]) => is !== undefined && !WAITS[k]?.includes(p) && (want === undefined || Math.abs(is - want) > 0.01 * Math.abs(want))).map((v) => v[0]); assert.deepEqual((m.game ?? '').split(' ').filter(Boolean).sort(), off.sort(), `${t} ${k}`); marked += off.length;
  }
  assert.ok(marked > 16, `${marked}`); assert.ok(isGame(INSERTS.fine, 'cp') && !isGame(INSERTS.fine, 'rho') && !isGame(INSERTS.graphite, 'cp'));
});

test('the stock gives a choice: each list is as long as it says, no two entries have the same numbers or name, and none beats another in everything', () => {
  assert.deepEqual([CASE_METALS, INSULATION, INSERTS, CONES, CLOSURES, SEALS].map((t) => Object.keys(t).length), [21, 6, 9, 6, 7, 7]);
  for (const t of [CASE_METALS, INSULATION, INSERTS, CONES, CLOSURES, SEALS]) { const all = Object.values(t).map((s) => s.name); assert.equal(new Set(all).size, all.length); }
  const beats = (a: number[], b: number[]) => a.every((v, i) => v <= b[i]) && a.some((v, i) => v < b[i]), free = (t: Record<string, number[]>) => { for (const [k, a] of Object.entries(t)) for (const [j, b] of Object.entries(t)) assert.ok(k === j || !beats(a, b), `${k} is better than ${j} in everything`); }; // lower is better in each
  free(Object.fromEntries(Object.entries(INSULATION).map(([k, s]) => [k, [s.heat.k, s.heat.rho, s.erosion, -s.char, INSUL[k][0], INSUL[k][2], LINING[k][0] + LINING[k][1]]])));
  free(Object.fromEntries(Object.entries(CLOSURES).map(([k, s]) => [k, [-s.uts, s.heat.rho, CLOSURE[k][0], CLOSURE[k][2], LEAD.closure[k]]])));
  for (const t of [INSERTS, CONES]) free(Object.fromEntries(Object.entries(t).map(([k, s]) => [k, [wearIndex(s, t === CONES), s.heat.rho, s.heat.k, HOT[k][0] * HOT[k][1], HOT[k][2], (t === INSERTS ? LEAD.insert : LEAD.cone)[k]]])));
});

test('the sandbox starts as the sample motor', () => {
  const a = free(LOOK_MOTOR, bb0), b = free(SANDBOX, bb0); near(b.peak, a.peak, 1e-9); near(b.impulse, a.impulse, 1e-9); assert.equal(b.weakest, 'case'); near(b.burstPressure, a.burstPressure, 1e-9);
});

test('every material and propellant fires, and does what it should', () => {
  for (const key of Object.keys(CHOICES) as ChoiceKey[]) for (const v of Object.keys(CHOICES[key])) { const f = free(choose(SANDBOX, key, v), bb0); assert.ok(f.burnTime > 0.5 && Number.isFinite(f.impulse + f.peak + f.burstPressure), `${key} ${v}`); }
  const end = (v: string) => { const f = free(choose(SANDBOX, 'insert', v), bb0); return f.frames[f.frames.length - 1].throat; }; const least = ['tungsten', 'wcu', 'moly', 'pyro'].map(end); assert.ok(Math.max(...least) - Math.min(...least) < 0.02 && Math.max(...least) < SANDBOX.throatD, `these four lose next to nothing in this burn: ${least}`); assert.ok(Math.max(...least) + 0.2 < end('fine') && end('fine') < end('graphite') && end('graphite') < end('cc') && end('cc') < end('cphen') && end('cphen') < end('moulded')); const index = ['tungsten', 'wcu', 'moly', 'pyro', 'fine', 'graphite', 'cc', 'cphen', 'moulded'].map((k) => wearIndex(INSERTS[k])); assert.ok(index.every((v, i) => !i || v > index[i - 1]), `and in a longer one this is the order: ${index}`);
  // the words on their cards: fine graphite about half as fast as bulk graphite, molybdenum a little more than tungsten, carbon-carbon a little more than graphite, moulded some ten times as fast
  assert.ok(Math.abs(index[4] - 0.5) < 0.1 && index[2] / index[0] > 1.1 && index[2] / index[0] < 1.6 && index[6] > 1 && index[6] < 1.3 && index[8] > 8 && index[8] < 12, `${index}`);
  const set = (v: string) => { const f = fire(choose(SANDBOX, 'insert', v), { tempC: 20, wear: 3, holds: true }, bb0); return f.frames[f.frames.length - 1].throat - SANDBOX.throatD; }; assert.ok(set('tungsten') < 0.2 * set('graphite')); // the slider on the range does not hide the material
  const isp = (v: string) => { const f = free(choose(SANDBOX, 'propellant', v), bb0); return f.impulse / f.propMass; }; assert.ok(isp('b') > isp('a') && isp('f') < isp('a'));
  assert.ok(free(choose(SANDBOX, 'propellant', 'e'), bb0).burnTime < free(choose(SANDBOX, 'propellant', 'd'), bb0).burnTime);
});

test('a new size keeps the pressure when the nozzle follows', () => {
  // in slow gas. A thin, long motor has a tight port, and erosive burning adds a jump at the start that no nozzle can take away
  const free = (d: MotorDesign, bb = burnBackOf(d, 160)) => fire(d, { tempC: 20, holds: true, erosion: 0 }, bb), p = free(SANDBOX, bb0).peak;
  for (const od of [80, 120, 300, 400]) { const d = setField(SANDBOX, 'caseOd', od, true, true); near(free(d).peak, p, 0.06, `${od} mm`); near(Math.min(...Object.values(strengths(d))), strengths(SANDBOX).case, 0.09, `${od} mm`); }
  for (const l of [500, 1800]) near(free(setField(SANDBOX, 'grainLength', l, true, true)).peak, p, 0.06, `${l} mm long`);
  const fixed = setField(SANDBOX, 'grainLength', 1800, true, false); assert.equal(fixed.throatD, SANDBOX.throatD); assert.ok(free(fixed).peak > 1.8 * p);
});

test('the throat can be sized for a pressure', () => {
  for (const v of ['a', 'd', 'e', 'f']) near(free(sizeThroat(choose(SANDBOX, 'propellant', v), 8, bb0), bb0).peak, 8, 0.02, v);
});

test('the weakest part fails first', () => {
  const weak = (d: MotorDesign) => fire(d, { tempC: 20 }, bb0).weakest;
  assert.equal(weak(setField(SANDBOX, 'dome', 0.3, true)), 'dome'); assert.equal(weak(setBolts(SANDBOX, { n: 6, size: 8, cls: '8.8' })), 'closure'); assert.equal(weak({ ...SANDBOX, joint: 'thread' }), 'case');
  const s = strengths(setBolts(SANDBOX, { n: 6, size: 8, cls: '8.8' })), ri = 98.8; near(s.closure, (6 * 36.6 * 800) / (Math.PI * ri * ri), 1e-9);
  assert.ok(fire(setBolts(SANDBOX, { n: 4, size: 8, cls: '8.8' }), { tempC: 20 }, bb0).burst); assert.equal(free(setBolts(SANDBOX, { n: 4, size: 8, cls: '8.8' }), bb0).burst, null);
});

test('a design survives a link, and bad input does not', () => {
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40; i++) {
    const d = randomDesign(r), e = readDesign(JSON.parse(JSON.stringify(d)))!;
    for (const f of fieldsOf(d, true)) { near(getField(e, f.key), getField(d, f.key), 1e-6, `${i} ${f.key}`); const [lo, hi] = rangeOf(f, d); assert.ok(getField(d, f.key) >= Math.min(lo, 1e9) - 1e-6 && getField(d, f.key) <= hi + 1e-6 || f.key === 'exitD', `${i} ${f.key} ${getField(d, f.key)} not in ${lo}–${hi}`); }
    for (const k of Object.keys(CHOICES) as ChoiceKey[]) assert.equal(e[k], d[k]); assert.deepEqual(e.bolts, d.bolts); assert.equal(e.uts, d.uts);
  }
  const old = readDesign({ ...LOOK_MOTOR, caseMat: 'titanium', wall: 2, burn: { r7: 11, n: 0.4 } })!; assert.equal(old.uts, 950); assert.equal(old.wall, 2); assert.equal(getField(old, 'r7'), 11);
  assert.equal(readDesign({ port: { kind: 'wheel' } }), null); assert.equal(readDesign({ port: { kind: 'constructor' } }), null); assert.equal(readDesign('x'), null);
  const odd = readDesign({ port: { kind: 'star', points: 1e9, tipD: -5 }, caseOd: 1e9, caseMat: '__proto__', insul: 'toString', bolts: { n: -3, size: 7, cls: 'x' }, wall: NaN, mix: { cStar: 9e9 } })!;
  assert.equal(odd.caseOd, 1000); assert.equal(odd.caseMat ?? 'd6ac', 'd6ac'); assert.ok(odd.bolts!.n >= 4 && odd.bolts!.n <= boltRoom(odd, odd.bolts!.size)); assert.equal(propOf(odd).cStar, 1750); assert.ok(Number.isFinite(free(odd).impulse));
});

test('a changed propellant goes back when another is chosen', () => {
  const d = setField(setField(SANDBOX, 'cStar', 1400, true), 'r7', 12, true); assert.equal(propOf(d).cStar, 1400); near(getField(d, 'r7'), 12, 1e-6);
  assert.equal(propOf(choose(d, 'propellant', 'b')).cStar, PROPELLANTS.b.cStar); near(getField(choose(d, 'propellant', 'b'), 'r7'), 9.5, 0.001);
});

test('the lists are complete, and the contract stays as it was', () => {
  assert.ok(Object.values(SEALS).every((s) => s.min < s.max)); assert.ok(FIELDS.filter((f) => f.sandbox).every((f) => !fieldsOf(LOOK_MOTOR, false).includes(f)));
  assert.equal(setMetal(SANDBOX, 'nothing'), SANDBOX); assert.equal(setPort(SANDBOX, 'slots').port.kind, 'slots'); assert.equal(strengths(LOOK_MOTOR).closure, Infinity);
});

test('what the gas of each propellant does to carbon is one lumped number, and the cool gases are easy on a throat', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(PROPELLANTS).map(([k, p]) => [k, p.ox])), { a: 0.07, b: 0.065, c: 0.16, d: 0.08, e: 0.07, f: 0.15, g: 0.07, h: 0.17, i: 0.13, j: 0.09, k: 0.16, l: 0.1 });
  // the words on the card agree with it: the cool gas is easy on the nozzle
  assert.match(PROPELLANTS.f.about, /easy on the nozzle/); const G = Object.fromEntries(Object.entries(PROPELLANTS).map(([k, p]) => [k, gasIndex(p)])); assert.equal(G.a, 1); assert.ok(Object.values(G).every((v) => v >= G.f && v > 0)); assert.ok(G.f < 0.05 && G.i < 0.1 && G.b > 1.15 && G.g > G.b && G.k > 1.5 * G.g, JSON.stringify(G)); assert.match(choiceOf('propellant').options.find((o) => o.v === 'k')!.price, /hardest on the throat/); assert.ok(Object.values(G).every((v) => v <= G.k));
});

test('the invented propellants: each has a character of its own, the numbers agree with each other, and none is better than another in everything', () => {
  const P = Object.entries(PROPELLANTS), pi = (p: Propellant) => p.sigmaP / (1 - p.n), r7 = (p: Propellant) => p.a * 7 ** p.n, most = (v: (p: Propellant) => number) => [...P].sort((x, y) => v(y[1]) - v(x[1]))[0][0]; assert.deepEqual(P.map(([k]) => k), [...'abcdefghijkl']);
  // what the words on the cards say of them
  assert.equal(most((p) => p.rhoP * p.cStar), 'g'); assert.equal(most((p) => p.rhoP), 'g'); assert.equal(most((p) => p.ash), 'g'); assert.equal(most(gasIndex), 'k'); assert.equal(most((p) => p.tFlame), 'g'); assert.equal(most((p) => p.cStar), 'b'); assert.equal(most((p) => -p.ash - p.vapour), 'h'); assert.equal(most((p) => -r7(p)), 'i'); assert.equal(most((p) => -pi(p)), 'j'); assert.equal(most((p) => -p.n), 'j'); assert.equal(most((p) => p.cStar * (1 - p.ash)), 'k'); assert.equal(most(r7), 'e'); assert.equal(most((p) => -p.tFlame), 'f'); assert.equal(most((p) => -p.cStar), 'f'); assert.equal(most((p) => -p.rhoP), 'f');
  const price = (k: string) => CHARGE[k][0]; for (const k of Object.keys(PROPELLANTS)) assert.ok(k === 'l' || price(k) > 1.5 * price('l'), k); for (const k of Object.keys(PROPELLANTS)) assert.ok(k === 'k' || price(k) < price('k'), k);
  for (const [k, p] of P) {
    for (const [key, v] of Object.entries({ r7: r7(p), n: p.n, rhoP: p.rhoP, cStar: p.cStar, tFlame: p.tFlame, gamma: p.gamma })) { const f = FIELDS.find((q) => q.key === key)!; assert.ok(v >= f.min && v <= f.max, `${k} ${key} ${v}`); } // what the sandbox allows
    const molar = 8314.5 / gasConstant(p); assert.ok(molar > 22 && molar < 31, `${k}: ${molar} g/mol`); assert.ok(pi(p) >= 0.00095 && pi(p) < 0.004, `${k}: ${pi(p)} /K`); assert.ok(p.ash + p.vapour < 0.5 && p.range[0] >= 1 && p.range[1] <= 20, k);
  }
  const worth = (k: string, p: Propellant) => [p.cStar, p.rhoP * p.cStar, -pi(p), -p.n, -p.tFlame, -p.ash, -gasIndex(p), -price(k)]; for (const [k, p] of P) for (const [j, q] of P) assert.ok(k === j || !worth(k, p).every((v, i) => v >= worth(j, q)[i]), `${k} is better than ${j} in everything`);
});
