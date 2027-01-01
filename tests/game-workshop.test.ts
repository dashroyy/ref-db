// The workshop: no machine is the standard shop to the last bit, each machine helps where it says so and nowhere else, nobody buys on credit, and all of them together are no gift.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SANDBOX, bidOf, burnBackOf, caseLimit, deliver, setMetal, type Order } from '../src/lib/game/contract.ts';
import { HALLS, MACHINES, bringsNow, cashOf, deal, effectOn, effectsOf, floorOf, idleFor, ownedOf, readWorkshop, refuse, sharper, soldFor, spentOn, working, type Workshop } from '../src/lib/game/workshop.ts';
import { by, type Floor, type Lever } from '../src/lib/game/floor.ts';
import { SIZES, booksOf, moneyOf, netOf } from '../src/lib/game/company.ts';
import { basisOf, madeIn, makeOf, missedBy, newCase, robustness, setMake, type ChargeLook, type Look, type RouteKey } from '../src/lib/game/make.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { linkOf } from '../src/lib/game/link.ts';
import { judge } from '../src/lib/game/league.ts';
import { planOf, shareLost, termsOf } from '../src/lib/game/making.ts';
import { randomMotor } from '../src/lib/game/options.ts';
import { makeOrder, readCode } from '../src/lib/game/orders.ts';
import { manufacture, plan } from '../src/lib/game/plan.ts';
import { compare, scoreOf, weighed } from '../src/lib/game/score.ts';
import { newCareer } from '../src/lib/game/career.ts';
import { rng } from '../src/lib/stack.ts';
import { floorPlan, lines, machineLines, type Box } from '../src/lib/game/shopplan.ts';
import { resultOf, shareText } from '../src/lib/game/career.ts';
import { missionOf } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';

const ALL = MACHINES.map((m) => m.key), pick = <T,>(r: () => number, v: readonly T[]) => v[Math.floor(r() * v.length)];
/** A random motor with a random way to make it, and what its plan needs. */
function anyMotor(seed: number) {
  const r = rng(seed), d = setMake(randomMotor(r), { route: pick(r, ['weld', 'flow', 'bar', 'wound'] as RouteKey[]), look: pick(r, ['none', 'pt', 'rt', 'ut', 'both'] as Look[]), proof: pick(r, [0, 0, 1.1, 1.25]), charge: pick(r, ['none', 'bore', 'xray', 'both'] as ChargeLook[]) }), qty = pick(r, [1, 8, 12, 40]);
  const b = basisOf(d, burnBackOf(d, 60, 48), -40, 60), mass = massOf(d, b.charge).parts; return { d, qty, b, mass, planIn: (floor?: Floor, n = 250) => plan(d, madeIn(b, floor), mass, qty, { n }), seed };
}
const LEVERS = [...new Set(MACHINES.flatMap((m) => Object.keys(m.by)))] as Lever[];

test('without a machine every plan, bill and batch is that of the standard shop, to the last bit', () => {
  const plain: Floor = { key: 'plain', by: Object.fromEntries(LEVERS.map((k) => [k, 1])) }; assert.equal(floorOf([]), undefined); assert.equal(floorOf(['nothing']), undefined); assert.equal(by(undefined, '£tools'), 1);
  for (let i = 0; i < 100; i++) { const { d, qty, b, mass, planIn } = anyMotor(4000 + i), a = planIn(undefined, 120), c = planIn(plain, 120), say = `${i}: ${JSON.stringify(makeOf(d))}`; assert.ok(Math.abs(c.cost / a.cost - 1) < 1e-12 && Math.abs(c.days / a.days - 1) < 1e-12, say); assert.deepEqual(c.risk, a.risk, say); assert.equal(c.missed, a.missed); if (i < 40) assert.deepEqual(manufacture(d, madeIn(b, undefined), mass, i, qty), manufacture(d, b, mass, i, qty)); }
  const o = makeOrder(1, 77), d = o.rival.design; assert.deepEqual(bidOf(d, o, undefined, undefined, 400, undefined).plan, bidOf(d, o, undefined, undefined, 400).plan); assert.equal(madeIn(basisOf(SANDBOX, burnBackOf(SANDBOX), -40, 60), undefined).floor, undefined);
});

/** The rows of the bill and the steps that a factor may touch. */
const TOUCHES = (k: Lever, d: MotorDesign): string[] => { const m = makeOf(d), of = k.split('.').pop()!, look = { rt: ['rt', 'both'], ut: ['ut', 'both'], pt: ['pt'], bore: [] as string[] }[of] ?? [], seen = { rt: ['xray', 'both'], bore: ['bore', 'both'], pt: [] as string[], ut: [] as string[] }[of] ?? [], looks = [...(look.includes(m.look) ? ['look'] : []), ...(seen.includes(m.charge) ? ['chargeLook'] : [])];
  return k.startsWith('£look') ? looks : k.startsWith('d.look') ? looks.map((q) => `d.${q}`) : k.startsWith('£tool.') || k.startsWith('£work.') ? (of === m.route ? ['case'] : []) : k.startsWith('d.tool.') ? (of === m.route ? ['d.tool'] : []) : k.startsWith('d.case.') ? (of === m.route ? ['d.case'] : []) : k.startsWith('flaws.') || k.startsWith('scatter.') ? (of === m.route ? ['lost'] : []) : k.startsWith('sees.') ? (look.includes(m.look) ? ['lost'] : [])
    : k === 'd.repair' ? (m.route === 'weld' ? ['d.case'] : []) : k === '£repair' ? [] : ({ '£tools': ['case', 'charge'], '£rig': m.proof ? ['proof'] : [], '£proof': m.proof ? ['proof'] : [], '£lining': ['insulation'], '£closures': ['closures'], '£assembly': ['assembly'], 'd.tools': ['d.tool'] } as Record<string, string[]>)[k] ?? [k]; };

test('each machine helps where it says so, and nowhere else', () => {
  const worked = new Map<string, number>(), idle = new Map<string, number>(), bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
  for (let i = 0; i < 40; i++) {
    const { d, planIn } = anyMotor(7000 + i), sum = (p: ReturnType<typeof planIn>) => p.risk.lost + p.risk.short + p.risk.undelivered;
    for (const m of MACHINES) {
      const base = m.needs ? [m.needs] : [], a = planIn(floorOf(base)), b = planIn(floorOf([...base, m.key])), why = idleFor(m, d), touched = new Set((Object.keys(m.by) as Lever[]).flatMap((k) => TOUCHES(k, d))), say = `${m.key} on ${7000 + i}, ${JSON.stringify(makeOf(d))}`;
      if (why) { bump(idle, m.key); assert.match(why, /\.$/); assert.deepEqual({ ...b }, { ...a }, `${say} should do nothing`); continue; } bump(worked, m.key); assert.notDeepEqual(b, a, `${say} does nothing`);
      for (const [j, r] of a.bill.rows.entries()) { const q = b.bill.rows[j]; if (touched.has(r.key)) assert.ok(q.once <= r.once && q.each <= r.each, `${say}: ${r.key}`); else assert.ok(q.once === r.once && q.each === r.each, `${say} touches ${r.key}`); }
      for (const [j, s] of a.slots.entries()) { const q = b.slots[j]; assert.equal(q.key, s.key); if (touched.has(`d.${s.key}`)) assert.ok(q.days <= s.days + 1e-9 || touched.has('lost'), `${say}: ${s.key}`); else if (!(touched.has('lost') && ['case', 'cast'].includes(s.key))) assert.equal(q.days, s.days, `${say} touches ${s.key}`); }
      if (!touched.has('lost')) assert.deepEqual(b.risk, a.risk, say); else assert.ok(sum(b) <= sum(a) + 0.02, `${say}: ${sum(a)} ${sum(b)}`); // 250 motors: luck moves one or two of them
    }
  }
  for (const m of MACHINES) assert.ok((worked.get(m.key) ?? 0) >= 3, `${m.key} was hardly tried`); for (const m of MACHINES.filter((q) => q.route || ['rig', 'tank', 'xray', 'plate'].includes(q.key))) assert.ok((idle.get(m.key) ?? 0) >= 3, m.key);
  // fewer motors are lost with a machine that leaves fewer flaws or finds smaller ones, in a sample that is large enough to show it
  const surer = (key: string, mat: string, make: Parameters<typeof setMake>[1], wall = SANDBOX.wall) => { const d = setMake({ ...setMetal(SANDBOX, mat), wall }, make), b = basisOf(d, burnBackOf(d), -40, 60), at = (own: string[]) => robustness(d, madeIn(b, floorOf(own)), { n: 12000 }).by.flaw, base = key === 'plate' ? ['xray'] : [], [x, y] = [at(base), at([...base, key])]; assert.ok(y < x && y > 0.5 * x, `${key}: ${x} ${y}`); };
  surer('bench', 'd6ac', { route: 'weld', look: 'rt' }); surer('tank', 'd6ac', { route: 'weld', look: 'ut' }); surer('plate', 'd6ac', { route: 'weld', look: 'rt' }); surer('flow', 'd6ac', { route: 'flow', look: 'none' }); surer('wind', 'carbon', { route: 'wound', look: 'none' }, 0.8);
});

test('a better machine leaves out some of the same flaws, and a better eye sees smaller ones', () => {
  const d = setMake(SANDBOX, { route: 'weld', look: 'ut' }), m = makeOf(d), f = floorOf(['bench', 'tank'])!; let before = 0, after = 0;
  for (let i = 0; i < 400; i++) { const a = newCase(d, m, 5, i, 0), b = newCase(d, m, 5, i, 0, f); assert.deepEqual({ ...b, flaws: 0 }, { ...a, flaws: 0 }); for (const q of b.flaws) assert.ok(a.flaws.some((p) => p.a === q.a && p.ac === q.ac)); before += a.flaws.length; after += b.flaws.length; }
  assert.ok(Math.abs(after / before - f.by['flaws.weld']!) < 0.08, `${after} of ${before}`); assert.ok(missedBy(d, 'ut', f)! < missedBy(d, 'ut')!); assert.equal(missedBy(d, 'rt', f), missedBy(d, 'rt')); assert.equal(sharper('rt', f), ''); assert.match(sharper('ut', f), /0\.71 mm/); assert.equal(sharper('ut'), '');
});

test('the terms of a plan carry the workshop, and what is kept of one shop is never given for another', () => {
  const d = setMake(SANDBOX, { charge: 'xray' }), bb = burnBackOf(d), f = floorOf(['xray', 'jigs']), plain = planOf(d, bb, termsOf(12)), own = planOf(d, bb, termsOf(12, undefined, f)); assert.ok(own.cost < plain.cost && own.days < plain.days); assert.equal(planOf(d, bb, termsOf(12)), plain); assert.equal(planOf(d, bb, termsOf(12, undefined, floorOf(['jigs', 'xray']))), own); assert.equal('floor' in termsOf(12), false);
  const e = effectOn((q) => planOf(d, bb, termsOf(12, undefined, q)), ['jigs'], 'xray'); assert.equal(e.with, own); assert.ok(e.saves > 0 && !e.none); assert.ok(effectOn((q) => planOf(d, bb, termsOf(12, undefined, q)), [], 'rig').none); // the same with the machine there already
  assert.equal(effectOn((q) => planOf(d, bb, termsOf(12, undefined, q)), ['jigs', 'xray'], 'xray').without, e.without);
});

test('nobody buys on credit, a sale gives back 60%, and what works together is bought and sold in order', () => {
  const none: Workshop = { deals: [], trial: false }, at = (w: Workshop, k: string, what: 'buy' | 'sell', result: number) => deal(w, k, what, result, 1.7e12), rig = MACHINES.find((m) => m.key === 'rig')!;
  assert.equal(at(none, 'rig', 'buy', rig.price - 1), none); assert.match(refuse(none, 'rig', 'buy', rig.price - 1), /£1 more is needed/); assert.match(refuse(none, 'rig', 'buy', -5000), new RegExp(`£${(rig.price + 5000).toLocaleString('en-GB')} more`)); assert.equal(at(none, 'none', 'buy', 1e9), none);
  let w = at(none, 'rig', 'buy', rig.price); assert.deepEqual(ownedOf(w), ['rig']); assert.equal(cashOf(rig.price, w), 0); assert.equal(at(w, 'rig', 'buy', 1e9), w); assert.equal(bringsNow(w, 'rig'), 0.6 * rig.price); w = at(w, 'rig', 'sell', rig.price); assert.deepEqual(ownedOf(w), []); assert.equal(cashOf(rig.price, w), 0.6 * rig.price); assert.equal(at(w, 'rig', 'sell', 1e9), w);
  assert.match(refuse(none, 'plate', 'buy', 1e9), /X-ray bay/); w = at(at(none, 'xray', 'buy', 1e9), 'plate', 'buy', 1e9); assert.match(refuse(w, 'xray', 'sell', 0), /digital detector/); w = at(at(w, 'plate', 'sell', 0), 'xray', 'sell', 0); assert.deepEqual(ownedOf(w), []); assert.equal(spentOn(w) - soldFor(w), 0.4 * MACHINES.filter((m) => m.key === 'xray' || m.key === 'plate').reduce((q, m) => q + m.price, 0));
  assert.deepEqual(working(['plate']).map((m) => m.key), []); assert.equal(floorOf(['plate', 'line']), undefined);
  // whatever a player tries, in any order: no purchase takes the money below nothing
  const r = rng(3); w = none; let cash = 0, result = 0; for (let i = 0; i < 3000; i++) { result += r() < 0.1 ? (r() - 0.4) * 60000 : 0; const what = r() < 0.7 ? 'buy' : 'sell', next = at(w, pick(r, ALL), what, result); if (next !== w && what === 'buy') { cash = cashOf(result, next); assert.ok(cash >= 0, `${i}: ${cash}`); } w = next; } assert.ok(w.deals.length > 20);
});

test('what was stored is read with care', () => {
  for (const t of [null, undefined, '', '{', '[]', '7', 'null', '{"deals":7}', '{"deals":[7,null,"x",{}]}']) assert.deepEqual(readWorkshop(t), { deals: [], trial: false, v: 8 }, String(t));
  const when = '2026-12-25T10:00:00.000Z', of = (...deals: unknown[]) => ownedOf(readWorkshop(JSON.stringify({ v: 8, deals, trial: 'yes' }))), buy = { key: 'rig', what: 'buy', sum: 220000, when }; assert.deepEqual(of(buy), ['rig']); assert.equal(readWorkshop(JSON.stringify({ v: 8, deals: [buy], trial: true })).trial, true);
  for (const bad of [{ sum: -1 }, { sum: 1e9 }, { sum: '220000' }, { sum: null }, { when: 'soon' }, { when: 7 }, { when: '9999-99-99' }, { what: 'take' }, { key: '<b>' }, { key: 'constructor1' }, { key: 5 }]) assert.deepEqual(of({ ...buy, ...bad }), [], JSON.stringify(bad));
  const twice = readWorkshop(JSON.stringify({ v: 8, deals: [buy, buy, { ...buy, what: 'sell', sum: 132000 }, { ...buy, what: 'sell', sum: 132000 }] })); assert.equal(twice.deals.length, 2); assert.equal(cashOf(0, twice), 132000 - 220000); // two tabs, one machine
  const old = readWorkshop(JSON.stringify({ deals: [{ ...buy, sum: 22000 }], things: [{ key: 'flag', sum: 30000, when }] })); assert.equal(cashOf(0, old), -520000, 'what was paid before version 8 is read tenfold, once'); assert.deepEqual(readWorkshop(JSON.stringify(old)), old);
  const newer = readWorkshop(JSON.stringify({ v: 8, deals: [{ key: 'robot', what: 'buy', sum: 5000, when }] })); assert.deepEqual(ownedOf(newer), ['robot']); assert.equal(floorOf(ownedOf(newer)), undefined); assert.equal(cashOf(9000, newer), 4000); assert.deepEqual(readWorkshop(JSON.stringify(newer)), newer);
});

const BEST = JSON.parse(readFileSync(new URL('./game-balance.json', import.meta.url), 'utf8')) as { code: string; design: MotorDesign }[], points = (o: Order, d: MotorDesign, floor?: Floor) => { const bb = burnBackOf(d), b = basisOf(d, bb, o.tCold, o.tHot, caseLimit(d, o)); return 0.9 * weighed(compare(o, bidOf(d, o, bb, b, undefined, floor))); };

test('with every machine the same motor gains some 10 to 15 points and no more, and the rival and the weekly table know nothing of it', () => {
  const ODD = '3-000wx', all = floorOf(ALL)!, gains: number[] = [], per: number[] = [], tank: number[] = [], rolls: number[] = [], sole: number[] = []; for (const [level, seed] of [[1, 1000], [2, 1037], [3, 1074], [1, 1111], [2, 1148], [3, 1185], [1, 1222], [2, 1259], [3, 3072]] as const) { const o = makeOrder(level, seed), d = o.rival.design, was = points(o, d); assert.ok(Math.abs(was - 45) < 1.5, `${o.code}: ${was}`); gains.push(points(o, d, all) - was); for (const m of MACHINES.filter((q) => !q.needs)) (o.code === ODD ? sole : m.key === 'tank' ? tank : m.key === 'flow' ? rolls : per).push(points(o, d, floorOf([m.key])) - was); }
  // 60 orders by hand (1000, 1037, … at levels 1 to 3 in turn): 14.1 points on average for a bid as good as the rival's, 17.6 or less for nine in ten of them, 20.3 at the most and 6.5 at the least. Until version 8 it was 11.8, 16.0, 21.4 and 1.9. Two things moved it: the cheap machines are felt now (the jigs give 2.1 points where they gave 0.8, the liner 1.3 where it gave 0.6), and a rival loses hardly a motor to heat, which no machine helps, so every machine has something to save. That is why the mean may be up to 15 here, where it was 14. The sixth here, 3-000wx, stands apart: the chance of a loss counts 45% of it, and one machine saves most of that
  const say = gains.map((g) => g.toFixed(1)).join(' '), mean = gains.reduce((a, v) => a + v, 0) / gains.length; assert.ok(mean > 6 && mean < 15, say); const [sure] = gains.splice(5, 1); assert.ok(sure > 18 && sure < 21 && makeOrder(3, 1185).code === ODD && makeOrder(3, 1185).weights.reliability === 45, say); assert.ok(sole.filter((v) => v > 7).length === 1 && Math.max(...sole) < 14, sole.join(' ')); assert.ok(Math.min(...gains) > 1 && Math.max(...gains) < 19, say);
  const best = BEST.flatMap((b) => { const c = readCode(b.code)!, o = makeOrder(c.level, c.seed), was = points(o, b.design); return was < 70 ? [] : [points(o, b.design, all) - was]; }).slice(0, 6); /* the list also has weaker ones, for comparison */ assert.equal(best.length, 6); assert.ok(Math.min(...best) > -0.5 && Math.max(...best) < 12, best.map((g) => g.toFixed(1)).join(' ')); assert.ok(Math.max(...per) < 7 && Math.min(...per) > -0.6, per.map((g) => g.toFixed(1)).join(' ')); assert.ok(Math.max(...tank) > 4 && Math.max(...tank) < 9, tank.join(' ')); assert.ok(Math.max(...rolls) > 7 && Math.max(...rolls) < 10, rolls.join(' ')); // the tank for the look inside a case makes a sure batch surer: over the 60 orders by hand 7.8 points at the most but for 3-000wx with 11.0. The machine that rolls cases gives 10.4 at the most, where the rival rolls its case too and hardly loses a motor, any other machine 5.9
  const o = makeOrder(1, 1000), d = o.rival.design, s = scoreOf(o, d, null), own = scoreOf(o, d, null, o.seed, all); assert.equal(judge(o, d), s.state === 'accepted' ? Math.round(10 * weighed(s.lines)) / 10 : 0); assert.ok(weighed(own.lines) > weighed(s.lines)); for (const [i, l] of own.lines.entries()) assert.equal(l.rivals, s.lines[i].rivals); assert.ok(own.lines.find((l) => l.key === 'mass')!.yours === s.lines.find((l) => l.key === 'mass')!.yours);
  const lot = deliver(d, o, undefined, undefined, all), plain = deliver(d, o); assert.ok(!linkOf(lot.design).includes('floor') && linkOf(lot.design) === linkOf(d)); assert.ok(lot.made.bill.total < plain.made.bill.total); const net = (b: typeof lot) => netOf(moneyOf(o, b.made.bill, 0, { state: 'accepted', total: 60 }, 1.7e12)); assert.ok(net(lot) > net(plain));
});

test('the list holds together: every machine has its hall, its words and a price that a company of that size can have', () => {
  assert.ok(MACHINES.length >= 10 && MACHINES.length <= 14); assert.equal(new Set(ALL).size, ALL.length); for (const h of HALLS) { assert.ok(h.size < SIZES.length); assert.ok(MACHINES.some((m) => m.hall === h.key)); }
  for (const m of MACHINES) { assert.match(m.key, /^[a-z]{2,12}$/); assert.match(m.about, /\.$/); assert.match(m.until, /\.$/); for (const v of Object.values(m.by)) assert.ok(v > 0 && v < 1); if (m.needs) assert.ok(MACHINES.findIndex((q) => q.key === m.needs) < MACHINES.indexOf(m)); for (const [name, change] of effectsOf(m)) assert.ok(!/undefined|NaN|\$|£/.test(name + change), name); assert.equal(new Set(effectsOf(m).map((e) => e[0])).size, effectsOf(m).length); }
  const prices = MACHINES.map((m) => m.price), first = MACHINES.filter((m) => m.hall === 'first').map((m) => m.price); assert.ok(Math.min(...prices) >= 200000 && Math.min(...prices) <= 400000 && Math.max(...prices) <= 4500000 && Math.max(...first) < 650000); assert.equal(booksOf(newCareer()).result, 0);
  assert.ok(shareLost(planOf(SANDBOX, burnBackOf(SANDBOX), termsOf(120))) < 1);
});

test('the floor plan has a bay for every machine, inside its hall and beside the others, and every machine is drawn inside its bay', () => {
  const inside = (a: Box, b: Box, room = 0) => a.x >= b.x - room && a.y >= b.y - room && a.x + a.w <= b.x + b.w + room && a.y + a.h <= b.y + b.h + room, apart = (a: Box, b: Box) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
  for (const narrow of [false, true]) {
    const p = floorPlan(narrow); assert.deepEqual(Object.keys(p.bays).sort(), [...ALL].sort()); assert.deepEqual(p.halls.map((q) => q.key), HALLS.map((q) => q.key));
    for (const m of MACHINES) { const b = p.bays[m.key], hall = p.halls.find((q) => q.key === m.hall)!; assert.ok(inside(b, hall), m.key); assert.ok(b.w >= (narrow ? 88 : 80) && b.h >= 44, `${m.key} is too small for a finger: ${b.w} × ${b.h}`); for (const k of ALL) if (k !== m.key) assert.ok(apart(b, p.bays[k]), `${m.key} and ${k}`); for (const l of lines(m.name, b.w - 10)) assert.ok(l.length * 5 <= b.w, `${m.name}: ${l}`);
      const all = machineLines(m.key, b); assert.ok(all.length > 3, m.key); let at = [0, 0]; for (const s of all) { assert.ok(!/NaN|undefined/.test(s.d)); for (const [, c, v] of s.d.matchAll(/([MLHVhvlQqa])([^MLHVhvlQqaz]*)/g)) { const q = v.trim().split(/[ ,]+|(?=-)/).filter(Boolean).map(Number); at = c === 'M' || c === 'L' ? [q[0], q[1]] : c === 'H' ? [q[0], at[1]] : c === 'V' ? [at[0], q[0]] : c === 'h' ? [at[0] + q[0], at[1]] : c === 'v' ? [at[0], at[1] + q[0]] : c === 'Q' ? [q[2], q[3]] : c === 'a' ? [at[0] + q[5], at[1] + q[6]] : at; assert.ok(at[0] >= b.x - 1 && at[0] <= b.x + b.w + 1 && at[1] >= b.y && at[1] <= b.y + b.h + 1, `${m.key} leaves its bay: ${s.d}`); } } }
    for (const [i, a] of p.halls.entries()) { assert.ok(inside(a, { x: 0, y: 0, w: p.w, h: p.h })); for (const b of p.halls.slice(i + 1)) assert.ok(apart(a, b)); } assert.ok(inside(p.bays.xray, p.room) && inside(p.bays.plate, p.room));
  }
});

test('the words to share say when machines helped, and an order of the campaign is known as one', () => {
  const o = makeOrder(1, 1000), s = scoreOf(o, o.rival.design, null), r = resultOf(o, { ...s, state: 'accepted', total: 60, medal: 'silver' }, 1.7e12, '2023-11-14')!; assert.equal(shareText(r, s, '', 0), shareText(r, s)); assert.ok(!/workshop/.test(shareText(r, s))); assert.match(shareText(r, s, 'Skerrow Motors', 3), /Made with 3 machines of my own workshop\nCan you beat it\? https/); assert.match(shareText(r, s, '', 1), /with a machine of/); assert.ok(missionOf('c-3') && !missionOf('0-demo'));
});

test('where players are compared, machines give no advantage: the campaign, the weekly table, the contract of the day, a duel and the fly-off', async () => {
  // a browser whose company owns every machine, and has switched them on for the sandbox too
  const was = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), kept = new Map([['refdb-motor-workshop', JSON.stringify({ v: 8, trial: true, deals: ALL.map((key) => ({ key, what: 'buy', sum: 1, when: '2027-01-01T10:00:00.000Z' })) })]]);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } });
  try {
    const { shop } = await import('../src/game/workshop.ts'), { WORKSHOP_KEY } = await import('../src/lib/game/workshop.ts'), { MISSIONS } = await import('../src/lib/game/missions.ts'), { judged } = await import('../src/lib/game/duel.ts'), { slotsOf } = await import('../src/lib/game/league.ts'), F = await import('../src/lib/game/flyoff.ts');
    assert.ok(kept.has(WORKSHOP_KEY)); assert.equal(shop().owned.length, ALL.length); const mine = shop().floorFor('1-00001'); assert.ok(mine && mine.key === floorOf(ALL)!.key, 'in an offer they do work, so the rest of this test is no empty one');
    for (const m of MISSIONS) assert.equal(shop().floorFor(m.code), undefined, `campaign ${m.code}`); // campaign: floorFor in src/game/workshop.ts
    // the weekly table and the contract of the day are one thing: each of its seven contracts is that of a day. What the player delivers may be made with machines, what is compared is worked out again without them, by judge in league.ts, on the page and in the service
    const now = Date.parse('2027-01-06T12:00:00Z'), o = makeOrder(1, 1000), d = o.rival.design, std = Math.round(10 * weighed(scoreOf(o, d, null).lines)) / 10; assert.equal(judge(o, d), std); assert.ok(weighed(scoreOf(o, d, null, o.seed, mine).lines) > std + 3, 'with the machines it would have had more');
    for (const t of slotsOf('2027-01-04', now).slice(0, 2)) { const q = makeOrder(t.level, t.seed); assert.equal(q.code, t.code); assert.equal(judge(q, q.rival.design), Math.round(10 * weighed(scoreOf(q, q.rival.design, null).lines)) / 10, `the contract of the day ${t.date}`); }
    assert.equal(judged(o, d).points, std, 'a duel'); // judging in duel.ts
    const c = F.classOf('2027-01-04'), start = F.starterOf(c)!, a = F.check(c, start), lostStd = bidOf(F.motorFor(c, start)!, F.orderOf(c)).plan.risk.lost; assert.equal(a.lost, lostStd, 'the fly-off reads the losses of the standard shop'); // checkSteps in flyoff.ts
  } finally { if (was) Object.defineProperty(globalThis, 'localStorage', was); else delete (globalThis as { localStorage?: unknown }).localStorage; }
  // and none of the files that compare knows of a workshop, so that nobody can hand them one
  for (const f of ['src/lib/game/league.ts', 'src/lib/game/duel.ts', 'src/lib/game/flyoff.ts', 'service/src/table.ts', 'service/src/flyoff.ts']) assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /from '[^']*(?:workshop|floor)\.ts'|floorFor|floorOf/, f);
  assert.match(readFileSync(new URL('../src/game/shopfloor.ts', import.meta.url), 'utf8'), /In the contract of the day your machines work for your own company\. Where companies are compared they never count/, 'the workshop says it'); assert.match(readFileSync(new URL('../service/src/table.ts', import.meta.url), 'utf8'), /points = judge\(o, d\)/); assert.match(readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'), /floorFor\(panel\.order\.code\)/);
});

test('all machines together over 60 drawn orders: a mean gain of 14.5 points at the most', () => {
  const all = floorOf(ALL)!, gains = Array.from({ length: 60 }, (_, i) => { const o = makeOrder((1 + (i % 3)) as 1, 1000 + 37 * i), d = o.rival.design; return points(o, d, all) - points(o, d); }), mean = gains.reduce((a, v) => a + v, 0) / 60; assert.ok(mean > 8 && mean <= 14.5, `${mean.toFixed(2)} on average, ${Math.max(...gains).toFixed(1)} at the most`);
});
