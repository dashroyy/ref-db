import { readFileSync } from 'node:fs';
import { USES } from '../src/lib/game/contractwords.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT, SCATTER, bidOf, burnBackOf, caseLimit, deliver, fireOne, linesOf, review, toContract, type Order } from '../src/lib/game/contract.ts';
import { setMake, stream, type Look, type RouteKey } from '../src/lib/game/make.ts';
import { drawOrder } from '../src/lib/game/desk.ts';
import { compare, weighed } from '../src/lib/game/score.ts';
import { bondOf } from '../src/lib/game/heat.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { fire, metalOf, propOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { BOOST, BRIEFS, CUSTOMERS, GENERATOR, LEVELS, SUSTAIN, briefOf, codeFor, codeOf, demandsIn, dailyOf, dailyOrder, makeOrder, offers, offersOf, orderSteps, readCode, sizeMotor, startFor, titleFor, type Brief, type BriefKey, type Idea, type Level } from '../src/lib/game/orders.ts';
import { resultsOf } from '../src/lib/game/results.ts';
import { wordFor } from '../src/lib/game/words.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`), SEEDS = 36 ** 5;
const DRAWN = Array.from({ length: 60 }, (_, i) => drawOrder((1 + (i % 3)) as Level, Math.floor(stream(i, 5)() * SEEDS))), ORDERS: Order[] = DRAWN.map((q) => q.o); // 20 of each level

test('sixty orders of all levels are sound: the rival meets every line with room to spare, loses few motors, and is a sensible motor', () => {
  for (const o of ORDERS) {
    const d = o.rival.design, r = review(d, burnBackOf(d, 40), o), at = `${o.code} ${o.brief}`, is = (k: string) => r.checks.find((c) => c.key === k)!.is; assert.deepEqual(r.checks.filter((c) => !c.pass).map((c) => `${c.key} ${c.value} ${c.limit}`), [], at);
    assert.ok(is('port') >= 2.1 && is('nozzle') >= 0.42 && r.hot.peak <= 16 && r.hot.peak <= propOf(d).range[1] && r.nominal.peak >= propOf(d).range[0], at); assert.ok(d.caseOd === o.od && o.od >= 110 && o.od <= 310 && o.od % 10 === 0, at); const end = d.port.kind === 'end', two = !!d.rear, few = end || two ? 0.003 : 0.008; assert.ok(d.grainLength / o.od >= (end ? 0.8 : 1.5) && d.grainLength / o.od <= (end ? 2.6 : 9), at); // an end burner is a short disc of propellant, and hardly any crack in it matters
    assert.ok(o.rival.lost >= few && o.rival.lost <= 0.025 && o.rival.mass > 0 && o.rival.cost > 0 && o.rival.days > 0, at); assert.deepEqual(toContract(d, o).kept, [], at); // it can be built with the tools of a contract
    // the lines are as far from the rival as the level says, not more than rounding away from it
    const s = LEVELS[o.level].slack; assert.ok(is('impulse') * 1e3 / o.impulse >= 1 + s / 2 - 1e-9 && is('impulse') * 1e3 / o.impulse < 1 + s / 2 + 0.12, at); if (end || two) assert.equal(o.areaRatio, 9, 'no line for the area'); else assert.ok(o.areaRatio / is('area') >= 1 + s - 1e-9 && o.areaRatio / is('area') < 1 + s + 0.05, at); assert.ok(is('burst') >= 1.01 * o.burstFactor && is('burst') < 1.2 * o.burstFactor, `${at} ${is('burst')}`);
    const figures = o.impulse / 10 ** (Math.floor(Math.log10(o.impulse)) - 1); near(figures, Math.round(figures), 1e-9, at);
    const B: Brief = BRIEFS[o.brief as BriefKey], own = B.own ?? []; assert.ok(own.every((k) => o.extra.some((e) => e.key === k)), at); assert.equal(o.extra.length, demandsIn(o.level, B), at); assert.equal(o.extra.length, Math.min(4, own.length + o.level - 1), at); assert.equal(new Set(o.extra.map((e) => e.key)).size, o.extra.length); assert.equal(Object.values(o.weights).reduce((a, v) => a + v, 0), 100);
    assert.ok(o.qty >= B.qty[0] && o.qty <= B.qty[1] && o.tCold < 0 && o.tHot >= 50, at); assert.equal(o.text.length, 2); for (const t of [...o.text, o.title]) assert.ok(t.length > 8 && t.length < 120 && !/undefined|NaN| -\d/.test(t), `${at} ${t}`); assert.ok(o.customer in CUSTOMERS);
    for (const l of linesOf(o)) { assert.ok(wordFor(l.label), l.label); assert.ok(!/undefined|NaN|\d{6}/.test(l.limit), l.limit); }
  }
  assert.equal(new Set(ORDERS.map((o) => o.brief)).size, 12, 'every kind of order comes up'); const bored = ORDERS.map((o) => `${o.rival.design.caseMat}/${o.rival.design.make!.route}`); assert.ok(new Set(bored).size >= 7, [...new Set(bored)].join()); assert.equal(new Set(ORDERS.map((o) => o.code)).size, 60);
});

/** Of the first 360 orders those whose rival passed its limit with insulation that holds 90%, before the rule was kept for every kind: end burners, first motors, and a few others. With the draw to begin at, which saves the search; an order that comes later than that is found all the same. */
const HOT: [string, number][] = [['3-km8mr', 11], ['2-vxjky', 3], ['3-jdu24', 35], ['2-5wmkl', 14], ['3-t10f8', 5], ['2-9ax7k', 3], ['1-fvvlh', 5], ['1-ll514', 3], ['2-pwdcg', 37], ['1-5vw4t', 13], ['3-3r9o8', 39], ['1-ex7kk', 5], ['2-y3zdp', 25], ['3-92429', 15], ['2-5w867', 3], ['2-g91xn', 7], ['1-8l9h0', 2], ['3-36yp4', 16], ['1-rh8u0', 3], ['2-q5zc9', 13], ['1-7jfkp', 5], ['3-eyy6l', 16], ['1-kx3rn', 10], ['3-xkuzi', 6], ['1-vd2bn', 4], ['3-kx0kj', 39], ['1-98p6f', 1]];
test('every rival stays under its limit with insulation that holds only 90% as well as drawn, and loses fewer than 1 in 100 to heat', () => {
  for (const o of [...ORDERS, ...HOT.map(([code, from]) => { const c = readCode(code)!, steps = orderSteps(c.level, c.seed, from); for (;;) { const s = steps.next(); if (s.done) return s.value; } })]) {
    const d = o.rival.design, bb = burnBackOf(d), b = bondOf(d, { ...fire(d, { tempC: o.tHot, holds: true }, bb), insul: 1 - 2 * SCATTER.insul }, metalOf(d).heat), limit = caseLimit(d, o); assert.ok(b.peak <= limit, `${o.code} ${o.brief}: ${b.peak} °C, limit ${limit}`);
    const lost = planOf(d, bb, termsOf(null, o)).risk.by.heat; assert.ok(lost < 0.01, `${o.code} ${o.brief}: ${lost} lost to heat`);
  }
});

test('an order still comes from the same draw. A page keeps the number of that draw, so if these change, raise GENERATOR in orders.ts by one, and only then put the new numbers here', () => {
  assert.deepEqual([GENERATOR, ...DRAWN.map((q) => q.n)], [9, 6, 21, 2, 8, 1, 6, 3, 2, 3, 2, 3, 15, 1, 10, 22, 2, 3, 1, 6, 8, 5, 1, 1, 6, 2, 3, 6, 1, 2, 9, 5, 4, 3, 5, 4, 11, 4, 2, 6, 1, 3, 2, 2, 5, 3, 4, 3, 4, 1, 5, 6, 1, 1, 7, 1, 1, 5, 8, 12, 1]); // version 9: a limit for the ring at the nozzle end, which some rivals met only with another nozzle or not at all, more routes for some cases, and bolts for what a flange adds by prying: 14 of the 60 come from another draw. Version 8: ten times the motors; and a bare metal case stays hot for longer after the burn while its heat capacity rises with the temperature, so 15 of the 60 come from another draw. Version 7: the throat waits before it wears, so the motor behind an order has another peak and another wear line, and 9 of the 60 come from another draw. Two are for the first motors of a new design now, a kind that came with it. The others keep theirs. Version 6 had moved one
});

test('a design as good as the rival has 50 points on every line, and no row of its full results is red: the drawn motor and those that are fired', () => {
  for (const o of ORDERS) for (const l of compare(o, { ...o.rival })) near(l.points, 50, 1e-9, `${o.code} ${l.key}`);
  let fired = 0; for (const o of [CONTRACT, ...ORDERS.slice(0, 15)]) {
    const d = o.rival.design, bb = burnBackOf(d), card = review(d, bb, o).checks, lot = deliver(d, o, bb), shots = [0, 1, 2].filter((i) => i < o.qty).map((i) => fireOne(lot, i)).filter((s) => s.end === 'good').map((s) => ({ f: s.result!.firing, tempC: s.tempC, cond: s.result!.conditions })); fired += shots.length;
    for (const c of [{ f: fire(d, { tempC: 20, holds: true }, bb), tempC: 20 }, ...shots]) for (const r of resultsOf({ d, bb, dry: 10, order: o, ...c })) { assert.notEqual(r.mark, 'bad', `${o.code} at ${c.tempC} °C: ${r.label} ${r.value}`); const line = card.find((q) => q.key === { burst: 'burst', exit: 'nozzle' }[r.key]); if (line) assert.equal(r.value, line.value.match(/[\d.]+/)![0], `${o.code} ${r.key}`); }
  }
  assert.ok(fired > 30, String(fired));
});

test('the motor of the rival, sent in by a player, has the bid of the rival and 50 points, also when its charge has two shapes', () => {
  const two = [...ORDERS.filter((o) => o.rival.design.rear), makeOrder(1, 18), makeOrder(3, 92)]; assert.ok(two.length >= 5, String(two.length)); // 1-18 lost 0.0036 in the order and 0.0044 at the player's, and had 44.4 points
  for (const o of [...two, ORDERS[0], ORDERS[1]]) { const { design, ...bid } = o.rival, b = bidOf(design, o); assert.deepEqual({ mass: b.mass, cost: b.cost, days: b.days, lost: b.lost }, bid, o.code); near(weighed(compare(o, b)), 50, 1e-9, o.code); }
});

test('the words of an order fit their place and do not promise more than its lines', () => {
  for (const o of [CONTRACT, ...ORDERS]) for (const l of linesOf(o, o.rival.design)) assert.ok(l.when.length <= 42, l.when); // it has a line of its own under the name
  for (const l of Object.values(LEVELS)) assert.doesNotMatch(l.about, /demand|\d/); for (const { title, text } of Object.values(USES).flat()) { assert.doesNotMatch(title, /demonstration/); assert.doesNotMatch(text.join(' '), /nothing|before the rocket leaves/); } // more on the words: game-plainwords.test.ts
});

test('the same level and seed give the same order, at once or step by step, and the numbers of the rival are those of its plan', () => {
  for (const o of [ORDERS[3], ORDERS[16], ORDERS[41]]) {
    assert.deepEqual(makeOrder(o.level, o.seed), o); const steps = orderSteps(o.level, o.seed); let s = steps.next(), n = 0; while (!s.done) { assert.equal(s.value, ++n); s = steps.next(); } assert.deepEqual(s.value, o); assert.equal(briefOf(o.level, o.seed), o.brief);
    const b = bidOf(o.rival.design, o); near(b.mass, o.rival.mass, 1e-6); near(b.cost, o.rival.cost, 1e-6); near(b.days, o.rival.days, 1e-6); near(b.lost, o.rival.lost, 1e-6);
  }
  assert.equal(makeOrder(0, 5), CONTRACT); assert.equal(orderSteps(0, 1).next().value, CONTRACT);
});

test('an order for a boost and a sustain, for a very long burn, or for a slim tail, needs the motor that was made for it, and the rival meets its lines with room', () => {
  const some = (kind: BriefKey, n: number) => { const out: Order[] = []; for (let s = 1; out.length < n; s++) { const level = (1 + (s % 3)) as Level; if (briefOf(level, s) === kind) out.push(makeOrder(level, s)); } return out; };
  for (const o of some('boost', 6)) { const d = o.rival.design, c = review(d, burnBackOf(d, 40), o).checks, is = (k: string) => c.find((q) => q.key === k)!.is, limit = (k: string) => o.extra.find((e) => e.key === k)!.limit; assert.ok(d.rear && d.port.kind === 'circular', o.code); assert.equal(limit('boost'), BOOST[o.level]); assert.equal(limit('sustain'), SUSTAIN); assert.ok(is('boost') >= 1.03 * limit('boost') && is('sustain') <= 0.985 * SUSTAIN, `${o.code} ${is('boost')} ${is('sustain')}`); assert.ok(is('length') * 1.01 <= limit('length'), o.code); }
  for (const o of some('endurance', 6)) { const d = o.rival.design, c = review(d, burnBackOf(d, 40), o).checks, least = o.extra.find((e) => e.key === 'burnMin')!.limit, plain = c.find((q) => q.key === 'burnMin')!.is; assert.equal(d.port.kind, 'end'); assert.ok(plain >= least && least >= 18 && least < 80, `${o.code} ${least}`); assert.notEqual(d.insert, 'graphite'); }
  for (const o of some('tail', 4)) { const d = o.rival.design, c = review(d, burnBackOf(d, 40), o).checks.find((q) => q.key === 'tail')!; assert.ok(d.tubeL && c.is >= 1.03 * c.need && c.need >= 80, `${o.code} ${c.value} ${c.limit}`); }
});

test('the first draft of the player is slotted with a screwed closure, misses two or three lines by a clear step, and is not the motor of the rival; at level 1 it is that motor with one or two slips, and misses no more than two', () => {
  for (const o of [CONTRACT, ...ORDERS.slice(0, 24)]) {
    const d = startFor(o), miss = review(d, undefined, o).checks.filter((c) => !c.pass), easy = o.level === 1, slips = (['wall', 'insulation', 'endInsulation', 'grainLength'] as const).filter((k) => d[k] !== o.rival.design[k]); assert.ok(miss.length >= (easy ? 1 : 2) && miss.length <= (easy ? 2 : 3), `${o.code} ${miss.map((c) => `${c.key} ${c.value}`)}`); assert.equal(d.caseOd, o.od); if (easy) { assert.ok(slips.length >= 1 && slips.length <= 3, slips.join()); assert.deepEqual({ ...d, wall: 0, insulation: 0, endInsulation: 0, grainLength: 0 }, { ...o.rival.design, wall: 0, insulation: 0, endInsulation: 0, grainLength: 0 }, `${o.code}: only what slipped differs`); for (const c of miss) assert.ok(c.need === 0 || Math.abs(c.is / c.need - 1) < 0.35, `${o.code} ${c.key} is within reach: ${c.value} ${c.limit}`); } else { assert.deepEqual([d.port.kind, d.joint], ['slots', 'thread']); assert.notDeepEqual(d.port, o.rival.design.port); }
    for (const c of miss) assert.ok(Math.abs(c.is / c.need - 1) > 0.02, `${o.code} ${c.key} ${c.value} ${c.limit}`); assert.deepEqual(toContract(d, o).kept, []); assert.deepEqual(startFor(o), d); const risk = bidOf(d, o).plan.risk; assert.ok(risk.by.heat < 0.6, `${o.code} the heat after the burn takes ${risk.by.heat} of the batch`);
  }
});

// a quick look at the balance. The long one is a search of 170 designs for each of 150 orders, by hand after a change of the prices or days: the best got 55 to 98 points of the four lines, half of them 84 or more. Of 149 orders 4130 steel won 32, bar 49, slots 74 and a bolted flange 87. A graphite insert and an aluminium closure still win nearly always
test('the rival can be beaten: another plain case for the same charge gets further on every order, and it is not always the same one', () => {
  const ways: [string, RouteKey, Look][] = [['s4130', 'weld', 'rt'], ['s4130', 'bar', 'none'], ['d6ac', 'flow', 'ut'], ['maraging', 'flow', 'none'], ['al2219', 'bar', 'pt'], ['glass', 'wound', 'none'], ['titanium', 'weld', 'ut']], won: string[] = [], held: string[] = [];
  for (const o of ORDERS.filter((o, i) => ORDERS.findIndex((q) => q.brief === o.brief) === i)) { // one of each kind
    const r = o.rival.design, k = o.od / 200, small = (p: object) => Object.fromEntries(Object.entries(p).map(([key, v]) => [key, typeof v === 'number' && !['points', 'slots', 'open'].includes(key) ? v / k : v])) as unknown as Idea['port'], port = small(r.port), skin = o.extra.find((e) => e.key === 'skin')?.limit ?? 999;
    const task = { od: o.od, impulse: 1.02 * o.impulse, tCold: o.tCold, tHot: o.tHot, burstFactor: 1.01 * o.burstFactor, tCase: 0.96 * Math.min(o.tCase, skin), holds: 0.9 /* insulation for one that holds 90% as well as drawn, as the rival has it: closer to the limit, some motors of the batch pass it (bare metal stays hot for long, so 8% under the limit was not enough for a slow burner) */, exit: 0.47 }, idea = { propellant: r.propellant!, port, insert: r.insert, ...(r.rear ? { rear: { share: r.rear.share, port: small(r.rear.port) as NonNullable<MotorDesign['rear']>['port'] } } : {}), two: !!r.hotInsulation, nozzles: r.nozzles, contour: r.contour, submerged: r.submerged, tubeL: r.tubeL, tubeA: r.tubeA, segments: r.segments, ends: r.ends, p20: review(r, undefined, o).nominal.peak, coneDeg: 17, coneMat: 'gphen' };
    // where the outside has to stay cool, the insulation settles late: then one of three goes meets the lines. And a rival that the same pressure does not beat is beaten at a higher one
    const look = (up: number, goes: number[]) => ways.flatMap(([caseMat, route, look]) => (['thread', 'flange'] as const).flatMap((joint) => { const d = goes.map((n) => sizeMotor({ ...idea, p20: up * idea.p20, caseMat, make: { route, look }, joint }, task, n)).find((e) => e && review(e, burnBackOf(e, 40), o).pass); if (!d) return []; const bb = burnBackOf(d, 40); return (['none', 'both'] as const).map((charge) => ({ id: `${caseMat} ${route}`, joint, points: weighed(compare(o, bidOf(setMake(d, { charge }), o, bb, undefined, 500))) })); })).sort((a, b) => b.points - a.points);
    let bids = look(1, [5]); for (const up of [1.3, 1.6]) if (!(bids[0]?.points > 55)) bids = look(up, [5, 6, 7]);
    assert.ok(bids.length && bids[0].points > 55 && bids[0].points < 95, `${o.code} ${JSON.stringify(bids.slice(0, 3))}`); won.push(bids[0].id); held.push(bids[0].joint);
  }
  assert.ok(new Set(won).size >= 3 && Math.max(...won.map((w) => won.filter((q) => q === w).length)) <= 6, won.join()); assert.equal(new Set(held).size, 2, 'neither closure is always right');
});

test('codes go out and come back, also out of a link, and nonsense is no code', () => {
  for (const o of ORDERS) assert.deepEqual(readCode(o.code), { level: o.level, seed: o.seed }); for (const s of [0, 1, 35, 36, SEEDS - 1]) { const c = codeFor(2, s); assert.match(c, /^2-[0-9a-z]{5}$/); assert.deepEqual(readCode(c), { level: 2, seed: s }); }
  assert.equal(codeOf(ORDERS[0]), ORDERS[0].code); assert.deepEqual(readCode('https://rocketengdatabase.com/game/#c=2-k3f9a'), readCode('2-k3f9a')); assert.deepEqual(readCode('  3-K3F9A '), { level: 3, seed: parseInt('k3f9a', 36) }); assert.deepEqual(readCode('1-7'), { level: 1, seed: 7 }); assert.deepEqual(readCode('0-demo'), { level: 0, seed: CONTRACT.seed });
  assert.deepEqual(readCode('4-k3f9a'), { level: 4, seed: parseInt('k3f9a', 36) }); // level 4 came in January 2027
  for (const t of ['', '2', '5-k3f9a', '2-', '2-k3f9ab', '2 k3f9a', 'x2-k3f9a', '0-k3f9a', '#d=2-k3f9a', '2-k3f9a.', 'c=2-k3f9a#', '2-ä', 'a'.repeat(5000)]) assert.equal(readCode(t), null, t);
});

test('the daily order follows the day of the week, and is the same as its code', () => {
  const week = ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-10', '2026-01-11'].map(dailyOf); assert.deepEqual(week.map((q) => q.level), [1, 2, 2, 2, 3, 3, 3]); assert.equal(new Set(week.map((q) => q.seed)).size, 7); // from a Monday to a Sunday
  const o = dailyOrder('2026-01-05'), q = readCode(o.code)!; assert.deepEqual(makeOrder(q.level, q.seed), o); assert.throws(() => dailyOf('today')); assert.throws(() => dailyOf('2026-13-40')); assert.throws(() => dailyOf(''));
  const kinds = new Set<string>(); for (let k = 0; k < 40; k++) { const s = dailyOf(new Date(Date.UTC(2026, 0, 5 + k)).toISOString().slice(0, 10)); assert.ok(s.seed >= 0 && s.seed < SEEDS && Number.isInteger(s.seed)); kinds.add(briefOf(s.level, s.seed)); } assert.equal(kinds.size, 11);
});

test('three offers, one of each level, all of a different kind', () => {
  for (let s = 0; s < 50; s++) { const q = offersOf(s); assert.deepEqual(q.map((v) => v.level), [1, 2, 3]); assert.equal(new Set(q.map((v) => briefOf(v.level, v.seed))).size, 3); } const all = offers(4); assert.deepEqual(all.map((o) => o.level), [1, 2, 3]); assert.deepEqual(all.map((o) => o.code), offersOf(4).map((v) => codeFor(v.level, v.seed)));
});

test('a motor is sized for its task, from the smallest case to the largest, and an impossible task gives none', () => {
  const idea: Idea = { caseMat: 'd6ac', make: { route: 'weld', look: 'rt' }, propellant: 'a', port: { kind: 'star', points: 6, tipD: 120, valleyD: 60 }, p20: 8 };
  for (const od of [110, 200, 310]) {
    const task = { od, impulse: 75e3 * (od / 200) ** 3, tCold: -40, tHot: 60, burstFactor: 1.52, tCase: 160, exit: 0.55 }, d = sizeMotor(idea, task)!, r = review(d, undefined, { ...CONTRACT, od, impulse: 0.99 * task.impulse, tCase: 162, areaRatio: 1.6 });
    assert.deepEqual(r.checks.filter((c) => !c.pass).map((c) => `${od} ${c.key} ${c.value}`), []); assert.ok(r.checks[0].is * 1e3 < 1.03 * task.impulse); near(r.nominal.peak, 8, 0.06); assert.ok(r.checks.find((c) => c.key === 'burst')!.is < 1.66);
  }
  const task = { od: 200, impulse: 75e3, tCold: -40, tHot: 60, burstFactor: 1.5, tCase: 160, exit: 0.5 }; for (const impulse of [1, 1e7, NaN]) assert.equal(sizeMotor(idea, { ...task, impulse }), null, `${impulse}`); assert.equal(sizeMotor({ ...idea, propellant: 'e', port: { kind: 'circular', d: 40 }, p20: 3 } as Idea, task) as MotorDesign | null, null);
});

test('the title of a drawn order is told by its code alone, so a row of the board has its name before the order is made', () => {
  for (const o of ORDERS) assert.equal(titleFor(o.level as Level, o.seed), o.title, o.code);
  for (const seed of [3, 1717]) assert.equal(titleFor(4, seed), makeOrder(4, seed).title, `level 4, ${seed}`);
  assert.equal(titleFor(0, 7), '', 'the first contract and the campaign are not drawn: their orders are there at once');
  const board = readFileSync(new URL('../src/game/board.ts', import.meta.url), 'utf8'); assert.match(board, /title\.replaceChildren\(o \? o\.title : titleFor\(q\.level, q\.seed\) \|\| blank\(170\)\)/); assert.match(board, /h\('h3', \{\}, o \? o\.title : titleFor\(q\.level, q\.seed\) \|\| blank\(170\)\)/);
});
