import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SANDBOX, burnBackOf, choose, randomDesign, setField, type ChoiceKey } from '../src/lib/game/contract.ts';
import { FILM, filmAt, filmLasts, filmOf } from '../src/lib/game/film.ts';
import { HALL, hallFor, hallOf, moneyOf, spentBy, stationOf } from '../src/lib/game/hallplan.ts';
import { CHARGE_LOOKS, LOOKS, looksFor, makeOf, routesFor, setMake, type ChargeLook, type Look, type Make } from '../src/lib/game/make.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { overall } from '../src/lib/game/outline.ts';

const box = termsOf(12), planned = (d: MotorDesign) => planOf(d, burnBackOf(d), box), near = (a: number, b: number, m = '') => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${m}: ${a} and ${b}`);
/** Motors that are made in every way: each route with each inspection, with and without a proof test. */
const all = (): MotorDesign[] => ['d6ac', 'aluminium', 'carbon'].flatMap((mat) => { const d = choose(SANDBOX, 'caseMat' as ChoiceKey, mat); return routesFor(mat).flatMap((route) => looksFor(route).map((look, i) => setMake(d, { route, look, proof: i % 2 ? 1.25 : 0, charge: (['none', 'bore', 'xray', 'both'] as const)[i % 4] } as Partial<Make>))); });
const plans = all().map((d) => ({ d, p: planned(d) }));

test('every choice of Make has its own station in the hall', () => {
  for (const route of ['weld', 'flow', 'bar', 'wound'] as const) assert.equal(stationOf('route', { route, look: 'none', proof: 0, charge: 'none' }), route);
  const m = (x: Partial<Make>): Make => ({ route: 'weld', look: 'none', proof: 0, charge: 'none', ...x }), at: Record<Look, string> = { none: 'weld', pt: 'pt', rt: 'rt', ut: 'ut', both: 'rt', ct: 'rt' }; for (const look of Object.keys(LOOKS) as Look[]) assert.equal(stationOf('look', m({ look })), at[look], look);
  // a printed case comes from a print shop outside the house, and a deposited one is turned on the lathe: the hall has no station of their own for them yet
  assert.equal(stationOf('route', m({ route: 'lpbf' })), 'gate'); assert.equal(stationOf('route', m({ route: 'waam' })), 'bar'); assert.equal(stationOf('hip', m({ route: 'lpbf', hip: true })), 'gate'); assert.equal(stationOf('look', m({ route: 'lpbf', look: 'none' })), 'gate');
  assert.equal(stationOf('proof', m({ proof: 1.25 })), 'proof'); assert.equal(stationOf('proof', m({})), 'weld'); const c: Record<ChargeLook, string> = { none: 'weld', bore: 'bench', xray: 'rt', both: 'rt' }; for (const charge of Object.keys(CHARGE_LOOKS) as ChargeLook[]) assert.equal(stationOf('charge', m({ charge })), c[charge], charge);
});

test('the hall grows with the motor in whole bays, and its stations stand apart and inside', () => {
  for (const [len, dia] of [[0.1, 0.04], [0.9, 0.2], [4, 0.6], [9, 1]]) {
    const q = hallFor(len, dia); assert.equal(q.bay % 3, 0); assert.ok(q.bay >= len + 1.5 * dia + 5.2 - 1e-9, `a bay of ${q.bay} m for ${len} m`); assert.equal((q.x1 - q.x0) % 6, 0, 'whole bays of the roof'); assert.equal(new Set(q.spots.map((s) => s.key)).size, q.spots.length);
    for (const s of q.spots) assert.ok(s.x > q.x0 + 1 && s.x < q.x1 - 1 && s.z > q.z0 && s.z < q.z1, s.key); for (const turn of [0, Math.PI]) { const xs = q.spots.filter((s) => s.turn === turn).map((s) => s.x).sort((a, b) => a - b); xs.slice(1).forEach((x, i) => assert.ok(x - xs[i] >= 0.85 * q.bay, 'two machines in one place')); } for (const s of q.spots) if (s.turn === 0) assert.ok(s.z < HALL.aisle[0]); else if (s.turn === Math.PI) assert.ok(s.z > HALL.aisle[1]);
  }
  assert.deepEqual(hallFor(0.9, 0.2), hallFor(1.0, 0.22), 'a small change moves nothing'); assert.deepEqual(hallOf(SANDBOX), hallFor(overall(SANDBOX).length / 1000, SANDBOX.caseOd / 1000));
});

test('the money that counts up is the bill of the batch, and it only grows', () => {
  for (const { p } of plans) {
    const m = moneyOf(p); near([...m.values()].reduce((a, v) => a + v, 0), p.bill.total, 'all steps'); for (const [k, v] of m) assert.ok(v >= 0 && p.slots.some((s) => s.key === k), k); near(spentBy(p.slots, m, 0), 0, 'day 0'); near(spentBy(p.slots, m, p.days), p.bill.total, 'last day');
    let was = 0; for (let i = 0; i <= 60; i++) { const v = spentBy(p.slots, m, (p.days * i) / 60); assert.ok(v >= was - 1e-9); was = v; }
  }
});

test('the film of the plan runs through every day once, in a minute at most', () => {
  for (const { d, p } of plans) {
    const s = filmOf(p, d), long = filmLasts(s); assert.ok(s.length >= 6 && s.length <= 24, `${s.length} scenes`); near(s[0].from, 0, 'first day'); near(s.at(-1)!.to, p.days, 'last day'); near(s[0].at, 0, 'start'); near(s.at(-1)!.at + s.at(-1)!.secs, long, 'length'); assert.ok(long >= 40 && long <= FILM.most + 1, `${long} s`); s.forEach((q, i) => { assert.ok(q.secs >= FILM.least - 1e-9, `${q.name} is shown for ${q.secs} s`); assert.ok(q.to >= q.from); if (i) { near(q.from, s[i - 1].to, `${q.name} follows`); near(q.at, s[i - 1].at + s[i - 1].secs, 'no gap'); } });
    let day = -1; for (let t = 0; t <= long; t += 0.25) { const a = filmAt(s, t); assert.ok(a.day >= day - 1e-9 && a.part >= 0 && a.part <= 1); day = a.day; } near(filmAt(s, long).day, p.days, 'the end');
  }
});

test('the plan is filmed at the stations that were chosen, and the charge is not made here', () => {
  for (const { d, p } of plans) {
    const m = makeOf(d), s = filmOf(p, d), at = (k: string) => s.filter((q) => q.step === k).map((q) => q.station ?? q.act); assert.deepEqual(at('case'), m.route === 'weld' ? ['roll', 'weld'] : [m.route]); if (m.look !== 'none') assert.deepEqual(at('look'), m.look === 'both' ? ['rt', 'ut'] : [m.look]); else assert.deepEqual(at('look'), []); if (m.proof) assert.deepEqual(at('proof'), ['proof']); assert.deepEqual(at('papers'), ['ready']);
    const charge = s.filter((v) => ['cast', 'load', 'core', 'sleeve', 'grid'].includes(v.step)); assert.equal(charge.length, 1); for (const q of charge) assert.ok(q.away && q.act === 'charge' && !q.station && /^This is done in another building\./.test(q.say), q.say); for (const q of s.filter((v) => v.step === 'chargeLook')) assert.ok(q.closed && ['bench', 'rt'].includes(q.station!)); for (const q of s) if (q.closed) assert.equal(q.step, 'chargeLook');
  }
});

test('nothing in the hall changes a plan, and random motors can be played too', () => {
  let seed = 7; const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; for (let i = 0; i < 6; i++) { const d = randomDesign(dice), p = planned(d), was = JSON.stringify(p); const s = filmOf(p, d); moneyOf(p); spentBy(p.slots, moneyOf(p), 10); assert.equal(JSON.stringify(p), was); near(s.at(-1)!.to, p.days, 'last day'); }
  const big = setField(SANDBOX, 'caseOd', 600, true); assert.ok(hallOf(big).bay >= 9);
});

test('the labels in the hall are general signs, and the hall says nothing about how a charge is made', () => {
  const text = ['src/game/hall', 'src/game/hall/film'].flatMap((dir) => readdirSync(dir, { withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(`${dir}/${f.name}`, 'utf8'))).concat(readFileSync('src/lib/game/film.ts', 'utf8'), readFileSync('src/lib/game/filmcues.ts', 'utf8')).join('\n'); for (const w of [/\bcuring\b/i, /\boxidi[sz]er\b/i, /\bigniter/i, /\bwarhead/i, /\bmissile/i, /®|™/]) assert.ok(!w.test(text), String(w));
});
