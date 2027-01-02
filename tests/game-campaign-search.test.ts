// Nobody gets round the decision of a mission. Around the strongest motors that a long search has found without it, the main choices are varied one after the other, and a better one is kept. Each variant is
// sized for the lines of its order by the function that sizes the rivals. None that leaves the question open earns silver. The lists hold what the shop has had from the start; every metal is tried where the metal is the question, and every propellant where it could be an answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { answered, pointsFor, sideOf, type Side } from '../src/lib/game/campaign.ts';
import { burnBackOf, review, setField } from '../src/lib/game/contract.ts';
import { routesFor, thinnest, type Make } from '../src/lib/game/make.ts';
import { MISSIONS, type Mission } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { sizeMotor, type Idea } from '../src/lib/game/orders.ts';
import { compare, weighed } from '../src/lib/game/score.ts';
import { CASE_METALS, PROPELLANTS } from '../src/lib/game/stock.ts';

/** A motor before it has sizes: what it is made of, and how close it is cut to the lines. `bf`, `heat`, `imp`: burst factor, temperature and impulse as shares of what the order asks. */
interface Way extends Omit<Idea, 'make'> { make: Partial<Make>; bf: number; heat: number; imp: number; exit: number }
const star = (points: number, tipD: number, valleyD: number) => ({ kind: 'star' as const, points, tipD, valleyD }), slots = (n: number, coreD: number, slotW: number, slotD: number) => ({ kind: 'slots' as const, slots: n, coreD, slotW, slotD }), bore = (d: number) => ({ kind: 'circular' as const, d });
const at = (n: number) => MISSIONS[n - 1], way = (v: Partial<Way>): Way => ({ caseMat: 'd6ac', make: { route: 'weld', look: 'rt', proof: 0, charge: 'xray' }, propellant: 'a', port: star(6, 130, 68), p20: 8, joint: 'thread', closureMat: 'al', insul: 'epdm', coneMat: 'cphen', insert: 'graphite', bf: 1.02, heat: 0.95, imp: 1.01, exit: 0.5, ...v });
function motorOf({ bf, heat, imp, exit, ...idea }: Way, { order: o }: Mission, from = [o.tCold, o.tHot]): MotorDesign | null {
  const metal = Object.hasOwn(CASE_METALS, idea.caseMat) ? CASE_METALS[idea.caseMat].maxT : o.tCase, d = sizeMotor(idea, { od: o.od, impulse: imp * o.impulse, tCold: from[0], tHot: from[1], burstFactor: bf * o.burstFactor, tCase: heat * Math.min(o.tCase, metal), exit }, 4); if (!d) return null;
  const least = thinnest(d, d.make!.route); return d.wall < least ? setField(d, 'wall', Math.ceil(least / 0.05 - 1e-6) * 0.05, true) : d;
}
const PORTS: Partial<Way>[] = [{ port: star(6, 118, 58) }, { port: star(8, 140, 76) }, { port: slots(6, 60, 10, 110) }, { port: slots(8, 80, 10, 130) }, { port: bore(80) }, { port: bore(72), segments: 2, ends: 2 }, { port: bore(74), segments: 3, ends: 2 }];
const list = <K extends keyof Way>(key: K, ...all: Way[K][]) => all.map((v) => ({ [key]: v }) as Partial<Way>), made = (...all: Partial<Make>[]) => all.map((make) => ({ make }));
const CHOICES: Partial<Way>[][] = [PORTS, list('p20', 6, 8, 10, 12), list('propellant', 'a', 'b', 'd', 'e'), made({ look: 'none' }, { look: 'rt' }, { look: 'ut' }, { look: 'both' }), made({ proof: 0 }, { proof: 1.1 }), made({ charge: 'none' }, { charge: 'xray' }, { charge: 'both' }), list('joint', 'thread', 'flange', 'pins'), list('bf', 1.01, 1.1, 1.25), list('insul', 'epdm', 'nbr'), list('imp', 1, 1.02), list('coneMat', 'cphen', 'gphen')];
/** The best motor without an answer near this one, and how many were looked at. `keep`: keys that stay as they are. */
function around(m: Mission, start: Way, keep: (keyof Way)[] = []) {
  let n = 0; const value = (w: Way): { p: number; s: Side | null } => { n++; const d = motorOf(w, m); if (!d || !review(d, undefined, m.order).pass) return { p: 0, s: null }; const s = sideOf(d, m.order); return answered(m, s) ? { p: 0, s: null } : { p: pointsFor(m.order, s), s }; };
  let best = start, top = value(start); for (const choice of CHOICES) for (const v of choice) { if (Object.keys(v).some((k) => keep.includes(k as keyof Way))) continue; const w = { ...best, ...('port' in v ? { segments: undefined, ends: undefined } : {}), ...v, make: { ...best.make, ...v.make } }; if (JSON.stringify(w) === JSON.stringify(best)) continue; const q = value(w); if (q.p > top.p) [best, top] = [w, q]; } return { ...top, way: best, n };
}
const tell = (m: Mission, r: ReturnType<typeof around>) => `${m.code}: ${r.p} points for ${JSON.stringify(r.way)}`, SILVER = 60;

const WAYS: [number, string, Partial<Way>, (keyof Way)[]][] = [
  [3, 'a thin wall and an X-ray', { propellant: 'e', port: star(8, 140, 76), p20: 10, joint: 'pins' }, []],
  [4, 'the thread of the smaller motor', { make: { route: 'weld', look: 'ut', proof: 0, charge: 'none' }, port: bore(72), segments: 2, ends: 2, p20: 7, coneMat: 'sphen', insul: 'epdmc', coneDeg: 13.5, nozzles: 2, bf: 1.04, heat: 0.985, exit: 0.8 }, ['joint']],
  [6, 'titanium, cut to the impulse', { caseMat: 'titanium', make: { route: 'weld', look: 'rt', proof: 0, charge: 'both' }, propellant: 'd', port: bore(80), p20: 7, insul: 'nbr', coneMat: 'gphen', bf: 1.04, heat: 0.985, imp: 1 }, ['imp']],
  [6, 'aluminium from bar, cut to the impulse', { caseMat: 'al6061', make: { route: 'bar', look: 'none', proof: 1.1, charge: 'xray' }, propellant: 'd', port: bore(80), p20: 9, coneDeg: 12, bf: 1.04, heat: 0.97, imp: 1 }, ['imp']],
  [7, 'a case from bar, and slots', { caseMat: 's4130', make: { route: 'bar', look: 'none', proof: 0, charge: 'xray' }, propellant: 'd', port: slots(6, 60, 10, 110), p20: 5, insul: 'epdmc', coneMat: 'gphen', coneDeg: 12, bf: 1.01, heat: 0.985, exit: 0.8 }, []],
  [7, 'a welded case', { caseMat: 's4130', make: { route: 'weld', look: 'none', proof: 0, charge: 'none' }, joint: 'flange', coneMat: 'gphen' }, []],
  [8, 'nobody looks at the charge', { make: { route: 'weld', look: 'ut', proof: 0, charge: 'none' }, propellant: 'b', port: bore(72), segments: 2, ends: 2, p20: 7, coneMat: 'sphen', coneDeg: 12, nozzles: 2, bf: 1.1, heat: 0.965, exit: 0.8 }, []],
];
for (const [n, name, start, keep] of WAYS) test(`${at(n).name}: ${name} earns no silver`, () => { const m = at(n), r = around(m, way(start), keep); if (process.env.TELL) console.log(tell(m, r), r.n); assert.ok(r.p < SILVER, tell(m, r)); assert.ok(r.p > 0, 'one of them must meet the lines, or the search shows nothing'); });

test('the decision alone turns an order: half of it is not enough, and the whole of it earns silver', () => {
  const pts = (n: number, d: MotorDesign) => { const s = sideOf(d, at(n).order); return s.r.pass ? pointsFor(at(n).order, s) : 0; }, wall = (d: MotorDesign, v: number) => setField(d, 'wall', v, true), check = (d: MotorDesign, v: Partial<Make>): MotorDesign => ({ ...d, make: { ...d.make!, ...v } });
  const s = at(3), ut = check(s.draft, { look: 'ut' }); assert.ok(pts(3, ut) < SILVER, 'Size: a better check of a thin wall'); assert.ok(pts(3, wall(s.draft, s.chief.wall)) < SILVER, 'a thicker wall that the X-ray does not cover'); assert.ok(pts(3, wall(ut, s.chief.wall)) >= SILVER, 'both');
  const c = at(4).chief; assert.ok(pts(4, { ...c, joint: 'thread' }) < SILVER - 5, 'Join: the same motor with a thread'); const f = at(6), long = setField(f.draft, 'grainLength', f.draft.grainLength + 12, true); assert.ok(pts(6, long) > 0 && pts(6, long) < SILVER, 'Detail: room, but one thickness of insulation from end to end');
  const r = at(8), all = check(r.draft, { look: 'both', charge: 'xray' }); assert.ok(pts(8, check(r.draft, { charge: 'xray' })) < SILVER, 'Release: only the charge'); assert.ok(pts(8, check(r.draft, { look: 'both' })) < SILVER, 'only the case'); assert.ok(pts(8, wall(all, r.chief.wall)) >= SILVER, 'the checks, and a wall for what they miss');
});
test('Select: no metal earns silver, however it is made', () => {
  const m = at(1); let best = { p: 0, name: '' }, n = 0;
  for (const caseMat of Object.keys(CASE_METALS).filter((k) => routesFor(k)[0] !== 'wound')) for (const route of routesFor(caseMat)) for (const port of [slots(8, 80, 10, 130), slots(8, 70, 10, 115)]) for (const p20 of [10, 12]) for (const look of ['none', 'ut'] as const) {
    if (route === 'bar' && look === 'ut') continue; n++; const d = motorOf(way({ caseMat, make: { route, look, proof: 0, charge: 'xray' }, propellant: 'e', port, p20, insul: 'epdmc', nozzles: 4, coneDeg: 13.5, bf: 1.01, heat: 0.975 }), m); if (!d || !review(d, undefined, m.order).pass) continue; const s = sideOf(d, m.order); assert.ok(!answered(m, s)); const p = pointsFor(m.order, s); if (p > best.p) best = { p, name: `${caseMat} ${route}` };
  }
  assert.ok(best.p > 40 && best.p < SILVER, `${best.name}: ${best.p} of ${n}`);
});
test('Design: no charge of one shape gives both levels of thrust', () => {
  const m = at(2), three: Partial<Way>[] = [{ port: slots(8, 70, 10, 115) }, { port: star(6, 118, 58) }, { port: bore(80) }], [first, ...rest] = Object.keys(PROPELLANTS); let n = 0; const look = (propellant: string, { port, segments, ends }: Partial<Way>, p20: number) => {
    const d = motorOf(way({ propellant, port, segments, ends, p20, bf: 1.05 }), m); if (!d) return; n++; const r = review(d, undefined, m.order), miss = r.checks.filter((c) => !c.pass).map((c) => c.key); assert.ok(miss.includes('boost') || miss.includes('sustain'), `${propellant} ${JSON.stringify(port)}`); };
  for (const v of [...PORTS, { port: star(5, 120, 60) }, { port: star(6, 104, 52) }, { port: star(6, 130, 68) }, { port: star(8, 150, 90) }, { port: slots(6, 56, 8, 130) }, { port: slots(8, 70, 10, 115) }, { port: bore(60) }]) for (const p20 of [6, 9]) look(first, v, p20); assert.ok(n >= 20, String(n)); for (const propellant of rest) for (const v of three) look(propellant, v, 9);
});
test('Verify: a motor that is sized at +20 °C misses a line at the ends of the range', () => {
  const m = at(5), o = m.order; let n = 0; for (const propellant of Object.keys(PROPELLANTS)) for (const caseMat of ['d6ac', 's4130', 'aluminium']) {
    const d = motorOf(way({ propellant, caseMat, make: { route: routesFor(caseMat)[0], look: 'ut', proof: 0, charge: 'xray' }, imp: 1.02 }), m, [20, 20]); if (!d) continue; const bb = burnBackOf(d); if (!review(d, bb, { ...o, tCold: 20, tHot: 20 }).pass) continue; n++; assert.ok(!review(d, bb, o).pass, `${propellant} ${caseMat}`); }
  assert.ok(n >= 6, String(n));
});
test('Finale: each of the eight decisions counts. With one of them spoiled a motor misses a line, or it is worth less', () => {
  const m = at(9), all: Partial<Way> = { make: { route: 'weld', look: 'both', proof: 0, charge: 'both' }, port: bore(60), rear: { share: 0.34, port: slots(10, 60, 13, 156) /* 160 until version 8: the sustain was then a hair too uneven */ }, two: true, p20: 7.9, joint: 'pins', coneMat: 'gphen' /* since version 9: 200 °C in the ring at the nozzle end */, bf: 1.23, imp: 1.02, exit: 0.45 }, made = (v: Partial<Make>) => ({ make: { ...all.make, ...v } }), worth = (v: Partial<Way>, from?: number[]) => { const d = motorOf(way({ ...all, ...v }), m, from), s = d && sideOf(d, m.order); return s?.r.pass ? weighed(compare(m.order, s)) : 0; }, whole = worth({}); assert.ok(0.9 * whole >= SILVER, String(whole));
  const spoiled: [string, Partial<Way>, number[]?][] = [['Select', { caseMat: 's4130' }], ['Design', { rear: undefined, two: false, port: star(6, 130, 68) }], ['Size', { bf: 1.01, ...made({ look: 'rt' }) }], ['Join', { joint: 'thread' }], ['Verify', {}, [20, 20]], ['Detail', { imp: 1 }], ['Detail', { two: false }], ['Make', made({ route: 'flow', look: 'ut' })], ['Release', made({ charge: 'none' })], ['Release', made({ look: 'none' })]];
  assert.deepEqual([...new Set(spoiled.map((q) => q[0]))], MISSIONS.slice(0, 8).map((q) => q.name)); for (const [name, v, from] of spoiled) { const p = worth(v, from); if (process.env.TELL) console.log(name, p.toFixed(1), 'of', whole.toFixed(1)); assert.ok(p < whole - 1, `${name}: ${p} of ${whole}`); }
});
