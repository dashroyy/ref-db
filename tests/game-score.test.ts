import test from 'node:test';
import assert from 'node:assert/strict';
import { CALL_SPAN, CONTRACT, bidOf, burnBackOf, callScore, caseLimit, choose, deliver, fireOne, firstOf, review, setField, setMetal, setPort, type Extra, type Order } from '../src/lib/game/contract.ts';
import { UNSEEN, isWound, jointEffOf, looksFor, makeOf, setMake, type ChargeLook, type Make } from '../src/lib/game/make.ts';
import { oneIn } from '../src/lib/game/making.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { fire, strengths, type MotorDesign } from '../src/lib/game/motor.ts';
import { strayOf } from '../src/lib/game/stray.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { overall } from '../src/lib/game/outline.ts';
import { CALL_SHARE, LOST, MEDALS, RULES, SPAN, accepted, compare, faulty, fullAt, kept, mayLose, medalFor, pointsOf, sayLine, scoreOf, tally, worstOf, type LineKey, type Score } from '../src/lib/game/score.ts';
import { CAREER_KEY, RANKS, dayOf, linkTo, newCareer, rankOf, readCareer, record, resultOf, shareText, streakOn, type Career, type Done } from '../src/lib/game/career.ts';

const near = (a: number, b: number, rel: number, m = '') => assert.ok(Math.abs(a - b) <= rel * Math.abs(b), `${m} ${a} vs ${b}`), o = CONTRACT, v = o.rival, KEYS = Object.keys(o.weights) as LineKey[];

test('as good as the rival is 50 points, a fixed share better is 100, and every step down is worth more', () => {
  for (const k of KEYS) { const mid = k === 'reliability' ? v.lost : v[k as 'mass' | 'cost' | 'days']; near(pointsOf(k, mid, mid), 50, 1e-9, k); near(pointsOf(k, fullAt(k, mid), mid), 100, 1e-9, k); let last = 101; for (let q = 0; q <= 40; q++) { const p = pointsOf(k, mid * 2.5 * (q / 40), mid); assert.ok(p >= 0 && p <= 100 && p <= last, k); if (last < 100 && last > 0) assert.ok(p < last, k); last = p; } assert.equal(last, 0); for (const bad of [NaN, Infinity]) assert.equal(pointsOf(k, bad, mid), 0); }
  // the value of a rival who loses almost nothing, or a lot, is held in a band
  assert.equal(pointsOf('reliability', LOST.rival[0], 0), 50); assert.equal(pointsOf('reliability', LOST.rival[1], 0.3), 50); assert.equal(pointsOf('reliability', 0, 0), 100);
});

test('the total follows the weights of the customer, and the call is a tenth of it', () => {
  const same = { pass: true, bid: v, call: 0 }; assert.equal(tally(o, same).total, 45); assert.equal(tally(o, { ...same, call: 100 }).total, 55); assert.equal(tally(o, { ...same, bid: { mass: 0, cost: 0, days: 0, lost: 0 }, call: 100 }).total, 100); assert.equal(tally(o, { ...same, bid: { mass: 1e9, cost: 1e9, days: 1e9, lost: 1 } }).total, 0);
  for (const k of ['mass', 'cost', 'days'] as const) { const s = tally(o, { ...same, bid: { ...v, [k]: v[k] * (1 - SPAN[k]) } }); near(s.total, 45 + (1 - CALL_SHARE) * 0.5 * o.weights[k], 0.02, k); } for (const bad of [NaN, -5, 1e9]) { const c = tally(o, { ...same, call: bad }).call; assert.ok(c === 0 || c === 100); }
  let last = -1; for (let c = 100; c >= 60; c -= 4) { const s = tally(o, { ...same, bid: { mass: (v.mass * c) / 100, cost: (v.cost * c) / 100, days: (v.days * c) / 100, lost: (v.lost * c) / 100 } }).total; assert.ok(s >= last); last = s; }
});

test('a design that misses a line, or a batch that is sent back, has no points beside it', () => {
  const miss = tally(o, { pass: false, bid: v, call: 100 }); assert.deepEqual([miss.state, miss.total, miss.medal, miss.advice], ['misses', 0, null, '']); assert.ok(miss.lines.every((l) => l.points === 0 && l.said.yours)); assert.ok(compare(o, v).every((l) => l.points > 49)); // the comparison stays open while one designs
  for (const [qty, most] of [[4, 1], [8, 2], [20, 4], [40, 8], [50, 10], [80, 10], [200, 10], [201, 20], [360, 20], [1440, 80]]) { assert.equal(mayLose(qty), most); assert.ok(accepted({ qty }, most) && !accepted({ qty }, most + 1)); }
  const back = tally(o, { pass: true, bid: v, call: 100, ended: { lost: 11, qty: 80 } }), one = tally(o, { pass: true, bid: v, call: 100, ended: { lost: 10, qty: 80 } }), none = tally(o, { pass: true, bid: v, call: 100, ended: { lost: 0, qty: 80 } });
  assert.deepEqual([back.state, back.total, back.medal], ['rejected', 0, null]); assert.ok(back.lines.every((l) => l.points === 0)); assert.match(back.verdict, /11 of 80 motors were lost.*at most 10 lost in a batch of 80, so it was sent back/); assert.equal(one.state, 'accepted'); assert.match(one.verdict, /10 of 80 motors were lost/); near(one.lines[3].points, 25, 1e-9); assert.match(one.lines[3].note, /takes 50%/);
  assert.equal(none.total, 55); assert.equal(one.total, 51); assert.match(none.verdict, /None of the 80 /); near(kept({ lost: 20, qty: 1000 }), 2 / 3, 1e-9); assert.equal(kept({ lost: 0, qty: 80 }), 1); let last = 101; for (let k = 0; k <= 80; k++) { const s = tally(o, { pass: true, bid: v, call: 0, ended: { lost: k, qty: 1440 } }); assert.ok(s.total <= last && s.medal); last = s.total; }
});

test('medals, shares and rules are said in plain words', () => {
  assert.deepEqual(MEDALS.map((m) => medalFor(m.from)), MEDALS.map((m) => m.key)); assert.equal(medalFor(0), 'bronze'); assert.equal(medalFor(100), 'platinum'); assert.equal(medalFor(MEDALS[1].from - 1), 'silver');
  assert.equal(oneIn(1 / 80), '1 in 80'); assert.equal(oneIn(0.0123), '1 in 81'); assert.equal(oneIn(0.004), '1 in 250'); assert.equal(oneIn(1 / 1234), '1 in 1,200'); assert.equal(oneIn(0), 'fewer than 1 in 830'); assert.equal(oneIn(1), 'all of them'); assert.equal(oneIn(0.4), '1 in 2.5'); assert.equal(sayLine('cost', 8309), '£8,310'); assert.equal(sayLine('days', 93.9), '94 days'); assert.equal(sayLine('mass', NaN), '–'); assert.equal(sayLine('reliability', 0.0125), '1 in 80 lost'); assert.deepEqual([sayLine('reliability', 0), sayLine('reliability', 1), sayLine('reliability', 0.41)], ['fewer than 1 in 830 lost', 'all of them lost', '41 in 100 lost']); // the same words as on the Make page
  assert.equal(compare(o, v)[3].name, 'Failures'); assert.match(RULES[4], new RegExp(`100 points when it is exact, and none when it is ${100 * CALL_SPAN}% off.*If the shop left a fault in that motor, the drawing counts`));
  assert.ok(RULES.length >= 4 && RULES.length <= 6); for (const r of RULES) assert.ok(r.length > 40 && r.length < 260 && /\.$/.test(r) && !/undefined|NaN/.test(r), r); assert.match(RULES[5], new RegExp(`Silver: ${MEDALS[2].from}.*Gold: ${MEDALS[1].from}.*Platinum: ${MEDALS[0].from}`));
});

test('the whole way: the first draft misses, the rival is accepted at about 50, and an X-ray or a proof test shows in the score', () => {
  const start = scoreOf(o, startFor(o), null); assert.equal(start.state, 'misses'); assert.match(start.verdict, /misses a line/);
  const d = v.design, s = scoreOf(o, d, null), f = review(d).nominal; assert.equal(s.state, 'accepted'); assert.ok(s.total >= 35 && s.total <= 46, `${s.total}`); assert.equal(s.medal, 'bronze'); assert.deepEqual(scoreOf(o, d, null), s); assert.equal(s.lines.filter((l) => l.better).length, 0);
  assert.ok(scoreOf(o, d, { peak: f.peak, time: f.action, impulse: f.impulse / 1e3 }).call < 100); // the first motor is not at 20 °C
  const proof = bidOf(setMake(d, { proof: 1.1 }), o), t = tally(o, { pass: true, bid: proof, call: 0 }); assert.equal(t.lines[3].points, 100); assert.ok(t.lines[1].points < 50 && t.lines[2].points < 50);
  const lines = (q: Score) => q.advice; for (const [bid, word] of [[{ ...bidOf(d, o), days: 200 }, /The most to win is in the delivery.*days/], [{ ...bidOf(d, o), cost: 3e4 }, /in the cost.*£/], [{ ...bidOf(d, o), mass: 90, days: 60 }, /in the weight/], [{ ...bidOf(d, o), lost: 0.09, mass: 40, cost: 5000, days: 50 }, /in the failures.*flaws in the case/]] as const) { const q = lines(tally(o, { pass: true, bid, call: 100 })); assert.match(q, word); assert.ok(q.length < 330 && !/undefined|NaN/.test(q), q); }
  assert.match(lines(tally(o, { pass: true, bid: { mass: 40, cost: 5000, days: 50, lost: 0 }, call: 0 })), /your call/); assert.ok(lines(tally(o, { pass: true, bid: v, call: 100 })).length > 40); // also without a plan
});

// ---- the advice ----

/** An order for which the line `key` has the most to win, and the advice for a design that is delivered for it. */
const adviceFor = (key: LineKey, d: MotorDesign, order: Order = o, change: object = {}, b = bidOf(d, order)) => { const q: Order = { ...order, weights: { mass: 1, cost: 1, days: 1, reliability: 1, [key]: 97 } }; return tally(q, { pass: true, bid: { ...b, ...(key === 'reliability' ? { lost: 0.09 } : { [key]: 2 * order.rival[key] }), ...change }, call: 100 }, d).advice; };
const extra = (key: Extra['key'], limit: number): Order => ({ ...o, extra: [{ key, limit }] });

test('the advice names the largest loss, also when that is motors with too little impulse', () => {
  // every line is met, and 3 of 100 motors are a little short
  const q: Order = { ...o, impulse: 1.002 * o.impulse }, d = setField(v.design, 'grainLength', 865), b = bidOf(d, q), s = tally(q, { pass: review(d, undefined, q).pass, bid: b, call: 100, ended: { lost: 0, qty: 80 } }, d); assert.equal(s.state, 'accepted'); assert.ok(b.plan.risk.short > 2 * b.plan.risk.by.flaw && b.plan.risk.by.flaw > 0); assert.match(s.advice, /in the failures. Here most losses are motors with too little push.*a slightly longer charge/); assert.doesNotMatch(s.advice, /flaws/);
  const none = { by: { flaw: 0, charge: 0, design: 0, heat: 0 }, short: 0, undelivered: 0 }; assert.equal(worstOf(none), null); for (const k of ['flaw', 'charge', 'design', 'heat'] as const) assert.equal(worstOf({ ...none, short: 0.01, by: { ...none.by, [k]: 0.02 } }), k); for (const k of ['short', 'undelivered'] as const) assert.equal(worstOf({ ...none, by: { flaw: 0.01, charge: 0.02, design: 0, heat: 0 }, [k]: 0.03 }), k);
  // where the length is full, more propellant has to come from somewhere else
  assert.match(adviceFor('reliability', d, extra('length', 1000)), /in the same length/); assert.match(adviceFor('reliability', d, extra('length', 3000)), /a slightly longer charge/);
});

test('the advice says what a thicker wall needs besides, once the wall takes the impulse that some motors lack', () => {
  // trimmed close to the impulse line: most losses start at flaws, and a few motors are short already
  const lean: Order = { ...o, impulse: 1.005 * o.impulse }, d = setField(v.design, 'grainLength', 870), of = (e: MotorDesign, q = lean) => { const b = bidOf(e, q); assert.ok(review(e, undefined, q).pass); return b; }, b = of(d), wall = setField(d, 'wall', d.wall + 0.1); assert.ok(b.plan.risk.by.flaw > b.plan.risk.short && b.plan.risk.short > 0);
  assert.match(adviceFor('reliability', d, lean), /flaws in the case.*or a thicker wall with a slightly longer charge\.$/); assert.ok(of(wall).lost > 1.5 * b.lost, 'the wall alone loses more'); assert.ok(of(setField(wall, 'grainLength', 880)).lost < 0.8 * b.lost, 'with the charge it loses fewer');
  const full: Order = { ...lean, extra: [{ key: 'length', limit: overall(d).length + 5 }] }; assert.match(adviceFor('reliability', d, full), /or a thicker wall with a little more propellant in the same length\.$/); assert.ok(of({ ...wall, port: { ...wall.port, valleyD: 57 } as MotorDesign['port'] }, full).lost < 0.8 * b.lost, 'a smaller port does it too');
  // with impulse to spare the wall does it alone
  assert.match(adviceFor('reliability', v.design), /or a thicker wall\.$/); assert.ok(bidOf(setField(v.design, 'wall', 1.1), o).lost < bidOf(v.design, o).lost);
});

test('the advice never asks for a check, a metal or a port that the design has already', () => {
  const by = { flaw: 0, charge: 0, design: 0, heat: 0 }, risks = { flaw: { by: { ...by, flaw: 0.05 } }, charge: { by: { ...by, charge: 0.05 } }, design: { by: { ...by, design: 0.05 } }, heat: { by: { ...by, heat: 0.05 } }, short: { short: 0.05 }, undelivered: { undelivered: 0.05 }, none: {} };
  for (const mat of ['d6ac', 's4130', 'hp9430', 'carbon', 'glass']) { const base = setMetal(v.design, mat), b = bidOf(base, o), route = makeOf(base).route;
    for (const look of looksFor(route)) for (const proof of [0, 1.1, 1.25]) for (const charge of ['none', 'bore', 'xray', 'both'] as ChargeLook[]) for (const [cause, r] of Object.entries(risks)) {
      const d = setMake(base, { look, proof, charge }), risk = { ...b.plan.risk, by, short: 0, undelivered: 0, ...r }, a = adviceFor('reliability', d, o, { plan: { ...b.plan, make: makeOf(d), risk } }, b), m: Make = makeOf(d), id = `${mat} ${JSON.stringify(m)} ${cause}: ${a}`; assert.match(a, cause === 'none' ? /bad luck/ : cause === 'heat' ? /What usually moves it: thicker insulation there[^.]*\. No check of the case finds this\.$/ : /What usually moves it: [^.]{10,}\.$/, id); assert.doesNotMatch(a, /undefined|NaN|: ,|, ,|: \.|or \./, id); assert.ok(a.length < 330, id);
      assert.match(a, { flaw: /in the case/, charge: /in the charge/, design: /sound motors/, heat: /through the insulation/, short: /too little push/, undelivered: /no case passes/, none: /fewer than 1 in 830/ }[cause]!, id);
      if (m.look === 'both') assert.doesNotMatch(a, /inspection/, id); if (m.look !== 'none') assert.doesNotMatch(a, /an inspection of the case/, id); if (m.proof) assert.doesNotMatch(a, /a proof test/, id); if (m.charge === 'xray' || m.charge === 'both') assert.doesNotMatch(a, /an X-ray/, id); if (m.charge === 'both') assert.doesNotMatch(a, /borescope/, id); if (route === 'wound' || mat === 'hp9430') assert.doesNotMatch(a, /tougher/, id); /* the toughest there is */ else if (cause === 'flaw' && (mat === 'd6ac' || m.look !== 'none')) assert.match(a, /tougher/, id); if (cause === 'undelivered' && m.proof < 1.2) assert.doesNotMatch(a, /milder/, id);
    } }
  // the port: a round bore is no news to a round bore, no help for a short burn, and in a large batch its core saves next to nothing
  const star = v.design, round = { ...setPort(star, 'circular'), segments: 3, ends: 2 as const }; assert.match(adviceFor('cost', star), /and a round bore/); assert.doesNotMatch(adviceFor('cost', round), /round bore/); assert.doesNotMatch(adviceFor('cost', star, extra('burnMax', 9)), /round bore/); assert.doesNotMatch(adviceFor('cost', star, { ...o, qty: 1200 }), /round bore/); assert.doesNotMatch(adviceFor('cost', star), /assembly/);
  // the mass: the best case, the richest propellant that the lines allow, and insulation without room to spare
  const light = /more strength for its weight/, rich = /more push for each kg/, thick = /only as thick/; assert.match(adviceFor('mass', star), light); assert.doesNotMatch(adviceFor('mass', setMetal(star, 'carbon')), light); assert.match(adviceFor('mass', star), rich); assert.match(adviceFor('mass', choose(star, 'propellant', 'b')), rich); assert.doesNotMatch(adviceFor('mass', choose(star, 'propellant', 'k')), rich); assert.match(adviceFor('mass', choose(star, 'propellant', 'c'), extra('ash', 0.06)), rich); assert.doesNotMatch(adviceFor('mass', choose(star, 'propellant', 'c'), extra('ash', 0.02)), rich); assert.doesNotMatch(adviceFor('mass', choose(star, 'propellant', 'b'), extra('ash', 0.02)), /undefined/); /* K has the most impulse for each kg, with 3% of particles, and C the most below 2% */ assert.doesNotMatch(adviceFor('mass', choose(star, 'propellant', 'd'), extra('burnMin', 3)), rich);
  const heat = (d: MotorDesign) => review(d).checks.find((c) => c.key === 'heat')!.is; let lean = star; for (const key of ['insulation', 'endInsulation']) for (;;) { const q = setField(lean, key, (key === 'insulation' ? lean.insulation : lean.endInsulation!) - 0.1); if (heat(q) > o.tCase - 1) break; lean = q; } assert.match(adviceFor('mass', setField(setField(star, 'insulation', 6), 'endInsulation', 12)), thick); assert.doesNotMatch(adviceFor('mass', lean), thick);
});

test('the advice knows the new choices: two thicknesses, a port of two shapes, no port, and the heat after the burn', () => {
  const step = (d: MotorDesign, order = o) => { const a = adviceFor('days', d, order).toLowerCase(); return bidOf(d, order).plan.slots.find((q) => a.includes(`here the ${q.name.toLowerCase()} (`))?.key; };
  // segments leave the case bare early at the joints: thin insulation elsewhere saves mass, and without a look at the charge it loses motors, which the advice puts down to it
  const round: MotorDesign = setMake({ ...setPort(v.design, 'circular'), segments: 3, ends: 2 }, { charge: 'none' }), order: Order = { ...o, impulse: 0.9 * o.impulse, areaRatio: 9, tCase: 170 }, thick = setField(setField(round, 'insulation', 11), 'endInsulation', 13), two: MotorDesign = { ...setField(thick, 'insulation', 1.6), hotInsulation: 11 }, saves = /thick only where the flame comes early/;
  assert.match(adviceFor('mass', thick, order), saves); assert.doesNotMatch(adviceFor('mass', two, order), saves); assert.doesNotMatch(adviceFor('mass', v.design), saves);
  const [a, b, c] = [thick, two, setMake(two, { charge: 'xray' })].map((d) => bidOf(d, order).plan.risk.by.charge); assert.ok(b > 0.015 && a < 0.002 && c < 0.002, `${a} ${b} ${c}`); const said = adviceFor('reliability', two, order, {}, bidOf(two, order)); assert.match(said, /start in the charge, where a crack or a bad bond lays the thin insulation bare.*an X-ray of the charge, or thick insulation everywhere\.$/); assert.ok(said.length < 330, said);
  // a round bore from end to end is simpler than two shapes, unless the order wants two levels. Without a port there is no core at all
  const rear: MotorDesign = choose({ ...setPort(v.design, 'circular') }, 'propellant', 'a'), both: MotorDesign = { ...rear, rear: { share: 0.3, port: { kind: 'slots', slots: 8, coreD: 76, slotW: 12, slotD: 150 } } }; assert.match(adviceFor('cost', both, order), /a round bore from end to end/); assert.doesNotMatch(adviceFor('cost', both, { ...order, extra: [{ key: 'boost', limit: 2.3 }] }), /round bore/); assert.doesNotMatch(adviceFor('cost', setPort(v.design, 'end'), order), /round bore|undefined|NaN/);
  // several nozzles take longer to make than one, and a contoured cone longer than a straight one
  assert.notEqual(step({ ...v.design, contour: 0.8, coneMat: 'cc' }), undefined); assert.equal(step({ ...v.design, contour: 0.8, coneMat: 'cc' }), 'cone');
  // a sound motor whose case passes its limit after the burn is lost. The advice says by how much it should stay under it, and that is enough
  const hot = (part: number) => { let lo = 4, hi = 16; for (let n = 0; n < 9; n++) { const t = (lo + hi) / 2, d = setField(setField(v.design, 'insulation', t), 'endInsulation', t); if (review(d, undefined, o).checks.find((q) => q.key === 'heat')!.is > part * o.tCase) lo = t; else hi = t; } return setField(setField(v.design, 'insulation', hi), 'endInsulation', hi); };
  const easy: Order = { ...o, impulse: 0.9 * o.impulse }, over = bidOf(hot(1.03), easy), says = adviceFor('reliability', over.design, easy, {}, over), calm = bidOf(hot(1 - +says.match(/to stay (\d+)% under it/)![1] / 100), easy); assert.ok(over.plan.risk.by.heat > 0.03, String(over.plan.risk.by.heat)); assert.ok(calm.plan.risk.by.heat <= 0.002, String(calm.plan.risk.by.heat)); assert.match(says, /lost after the burn: heat soaks through the insulation.*passes its limit of 180 °C.*to stay ([5-9]|1[0-2])% under it on the hottest day\. No check/);
});

test('how far the advice wants the case under its limit follows the temperatures of the contract, and is enough for each', () => {
  const said: Record<string, number> = {}; for (const code of ['c-1', 'c-6', 'c-8']) {
    const m = MISSIONS.find((q) => q.order.code === code)!, order = m.order, limit = caseLimit(m.chief, order), at = (part: number) => { let e = m.chief; for (const [key, where] of [['insulation', 'tube'], ['endInsulation', 'ends']] as const) { let lo = 0.5, hi = 18; for (let n = 0; n < 9; n++) { const t = (lo + hi) / 2, q = setField(e, key, t); if (bidOf(q, order, burnBackOf(q), undefined, 20).basis.walls[2].sound[where].peak > part * limit) lo = t; else hi = t; } e = setField(e, key, hi); } return bidOf(e, order); };
    const edge = at(1), says = adviceFor('reliability', edge.design, order, {}, edge); said[code] = +says.match(/to stay (\d+)% under it on the hottest day/)![1]; const good = at(1 - said[code] / 100).plan.risk.by.heat; assert.ok(edge.plan.risk.by.heat > 0.02 && good <= 0.002, `${code}: ${edge.plan.risk.by.heat} at the limit, ${good} with ${said[code]}% to spare`);
  }
  assert.ok(said['c-6'] >= 15 && said['c-1'] <= 10 && said['c-8'] <= 10, JSON.stringify(said));
});

test('the step that the advice names is one that can be shortened, and the date moves with it', () => {
  const days = (d: MotorDesign) => bidOf(d, o).days, step = (d: MotorDesign, order = o) => { const a = adviceFor('days', d, order).toLowerCase(); return bidOf(d, order).plan.slots.find((q) => a.includes(`here the ${q.name.toLowerCase()} (`))?.key; }, bar = setMake(setMetal(v.design, 'aluminium'), { route: 'bar', look: 'both' });
  assert.equal(step(v.design), 'stock'); assert.ok(days(setMake(bar, { look: 'rt' })) < days(v.design)); assert.equal(step(setMake(v.design, { route: 'flow' })), 'tool'); assert.equal(step(bar), 'look'); assert.ok(days(setMake(bar, { look: 'none' })) < days(bar)); // aluminium bar is the quickest already
  assert.equal(step({ ...v.design, insert: 'cc' }), 'throat'); assert.equal(step({ ...v.design, coneMat: 'cc' }), 'cone'); assert.ok(days(v.design) < days({ ...v.design, insert: 'cc' }) && days(v.design) < days({ ...v.design, coneMat: 'cc' }));
  assert.match(adviceFor('days', { ...v.design, insert: 'cc', coneMat: 'cc' }), /no single one does/); // two that take equally long
  // an insert that is got sooner, but wears more than the order allows, is no advice
  assert.equal(step({ ...v.design, insert: 'cc' }, extra('wear', -5)), undefined); // tungsten and its kind end a little narrower than they were made, so no limit above that keeps them out
});

test('the advice on the call comes with the best of the four lines', () => {
  const b = bidOf(v.design, o), of = (bid: object, call: number) => tally(o, { pass: true, bid: { ...b, ...bid }, call }, v.design).advice, best = { mass: 30, cost: 4000, days: 40, lost: 0 };
  assert.match(of({ mass: 0.9 * v.mass, cost: 0.84 * v.cost, days: 0.84 * v.days, lost: 0 }, 0), /^The most that was left to win was your call: before the first firing.* After that, the most to win is in the (cost|delivery) \(/); assert.match(of({}, 0), /^The most to win is in the delivery/); assert.doesNotMatch(of({}, 100), /your call/); assert.match(of(best, 0), /your call[^.]*\.$/); assert.equal(of(best, 100), 'There is nothing left to win on this contract.');
});

test('an extreme design is scored without a crash', () => {
  const big: Order = { ...o, impulse: 1, areaRatio: 99, burstFactor: 0.01, tCase: 5000, qty: 4 }; for (const d of [setField(v.design, 'wall', 8, true), setField(v.design, 'grainLength', 160, true), setMake(setField(v.design, 'wall', 0.4, true), { proof: 1.25 })]) { const s = scoreOf(big, d, { peak: NaN, time: 1, impulse: 1 }); assert.ok(Number.isFinite(s.total) && s.total >= 0 && s.total <= 100); assert.ok(!/NaN|undefined/.test(JSON.stringify(s.lines.map((l) => [l.said, l.note])))); }
});

// ---- the career ----

const done = (code: string, total: number, more: Partial<Done> = {}): Done => ({ code, title: 'A motor', customer: 'halden', level: +code[0], total, medal: medalFor(total), when: '2026-03-02T10:00:00.000Z', ...more });
test('a career keeps the best result of each order, and the rank follows the orders at silver or better', () => {
  let c = newCareer(); assert.deepEqual(rankOf(c), { name: 'Apprentice', index: 0, count: 0, next: { name: 'Engineer', from: 3, left: 3 } }); c = record(c, done('1-aaaaa', 40)); c = record(c, done('1-aaaaa', 80)); const same = record(c, done('1-aaaaa', 60)); assert.deepEqual(same.done, [done('1-aaaaa', 80)]); assert.equal(rankOf(same).count, 1);
  for (let i = 0; i < 49; i++) { c = record(c, done(`2-${String(i).padStart(5, '0')}`, 70)); c = record(c, done(`1-${String(i).padStart(5, '0')}`, 20)); } const r = rankOf(c); assert.equal(r.name, 'Chief engineer'); assert.equal(r.count, 50); assert.equal(r.next, null);
  for (const [i, q] of RANKS.entries()) { const e = { ...newCareer(), done: Array.from({ length: q.from }, (_, k) => done(`1-${String(k).padStart(5, '0')}`, 90)) }; assert.equal(rankOf(e).index, i); if (q.from) assert.equal(rankOf({ ...e, done: e.done.slice(1) }).index, i - 1); }
  assert.equal(CAREER_KEY, 'refdb-motor-career');
});

test('the streak counts daily orders on their own day', () => {
  const day = (d: string, on = d, code = `3-${d.replaceAll('-', '').slice(3)}`) => done(code, 60, { daily: d, when: `${on}T23:59:00.000Z` }); let c = newCareer(); for (const d of ['2026-02-27', '2026-02-28', '2026-03-01']) c = record(c, day(d)); assert.deepEqual(c.streak, { n: 3, best: 3, last: '2026-03-01' });
  { let q: Career = { ...c, streak: { n: 4, best: 9, last: '2030-01-01' } }; for (const [i, d] of ['2026-12-23', '2026-12-24', '2026-12-25'].entries()) { q = record(q, day(d)); assert.deepEqual(q.streak, { n: i + 1, best: 9, last: d }); assert.equal(streakOn(q, d), i + 1); } } // a clock that was once wrong
  assert.deepEqual(record(c, day('2026-03-01')).streak, c.streak); assert.deepEqual(record(c, day('2026-02-20', '2026-03-02')).streak, c.streak); // twice on a day, and an old one played later
  assert.equal(streakOn(c, '2026-03-01'), 3); assert.equal(streakOn(c, '2026-03-02'), 3); assert.equal(streakOn(c, '2026-03-03'), 0); const gap = record(c, day('2026-03-05')); assert.deepEqual(gap.streak, { n: 1, best: 3, last: '2026-03-05' }); assert.equal(streakOn(newCareer(), '2026-03-03'), 0);
  assert.equal(dayOf(Date.UTC(2026, 11, 31, 23, 59)), '2026-12-31'); const later = record(record(newCareer(), done('3-abcde', 90)), day('2026-03-01', '2026-03-01', '3-abcde')); assert.equal(later.done[0].total, 90); assert.equal(later.done[0].daily, '2026-03-01');
});

test('what was stored comes back, and anything else is taken for what it is', () => {
  let c = newCareer(); c = record(c, done('1-aaaaa', 80, { daily: '2026-03-02' })); c = record(c, done('2-bbbbb', 30)); assert.deepEqual(readCareer(JSON.stringify(c)), c);
  for (const t of [null, undefined, '', '{', 'null', '7', '"x"', '[]', '{}', '{"done":7}', '{"done":[null,3,"x",{}],"streak":[]}', '{"done":{"length":3}}', '{"streak":{"n":"x","best":-3,"last":"gestern"}}']) assert.deepEqual(readCareer(t), newCareer(), String(t));
  const bad = [{ code: '9-x' }, { total: 101 }, { total: '80' }, { total: NaN }, { medal: 'wood' }, { code: '__proto__' }], good = done('3-ccccc', 71); const q = readCareer(JSON.stringify({ done: [...bad.map((b) => ({ ...good, ...b })), good, good, { ...good, code: '3-ddddd', when: 'x', title: 5, daily: '2026-02-31' }] }));
  assert.equal(q.done.length, 2); assert.deepEqual(q.done[0], good); assert.deepEqual([q.done[1].title, q.done[1].when, q.done[1].daily], ['', '1970-01-01T00:00:00.000Z', undefined]); assert.deepEqual(readCareer('{"streak":{"n":4,"best":2,"last":"2026-03-01"}}').streak, { n: 4, best: 4, last: '2026-03-01' });
});

test('only an accepted batch is a result, and the text to share is three short lines with a link', () => {
  const ok = tally(o, { pass: true, bid: { ...v, days: 60 }, call: 50, ended: { lost: 0, qty: 8 } }), when = Date.UTC(2026, 2, 2, 10); for (const s of [tally(o, { pass: false, bid: v, call: 0 }), tally(o, { pass: true, bid: v, call: 0 }), tally(o, { pass: true, bid: v, call: 0, ended: { lost: 5, qty: 8 } })]) assert.equal(resultOf(o, s, when), null);
  const r = resultOf(o, ok, when, '2026-03-02')!; assert.deepEqual([r.code, r.total, r.medal, r.when, r.daily], ['0-demo', ok.total, ok.medal, '2026-03-02T10:00:00.000Z', '2026-03-02']); const text = shareText(r, ok), lines = text.split('\n'); assert.equal(lines.length, 3); assert.match(lines[0], /^Rocket Engineer Simulator, contract of the day, 2 March: Motor for a small test rocket.*of 100$/); assert.match(lines[1], /^Weight ■■■□□  Cost [■□]{5}  Delivery [■□]{5}  Reliability [■□]{5}$/); assert.equal(lines[2], 'Can you beat it? https://rocketengdatabase.com/game/#c=0-demo'); assert.equal(linkTo('2-k3f9a').split('#')[1], 'c=2-k3f9a'); assert.ok(text.length < 280);
  const c: Career = record(newCareer(), r); assert.equal(c.streak.n, 1); assert.deepEqual(readCareer(JSON.stringify(c)), c);
});

test('days are scored as they are shown, in whole days', () => {
  const q = { ...o, rival: { ...v, days: 76.7 } }, line = (days: number) => compare(q, { ...v, days }).find((l) => l.key === 'days')!; assert.equal(line(77.2).points, 50, 'both say 77 days'); assert.equal(line(77.2).said.yours, line(77.2).said.rivals); assert.ok(line(76.4).points > 50);
});

test('a first motor with a fault from the shop: the call counts against the drawing, and otherwise against what was measured', () => {
  // batches of the first contract, whose first motor is: sound; cracked, and still read as usual; read far off by a crack; burst by a flaw; burned through by a bad bond, once far off and once not
  const o = CONTRACT, d = o.rival.design, bb = burnBackOf(d); for (const [seed, end, bad, isFar] of [[0, 'good', false, false], [2, 'good', true, false], [228, 'good', true, true], [30, 'burst', true, true], [1, 'burned', true, true], [73, 'burned', true, false]] as const) {
    const lot = deliver(d, o, bb, seed), q = fireOne(lot, firstOf(lot)), r = q.result!, drawn = fire(d, { tempC: q.tempC, holds: true }, bb), far = strayOf(d, drawn.peak, r.firing.peak); assert.deepEqual([q.end, faulty(d, q.unit, r, lot.basis, far), !!far], [end, bad, isFar], `batch ${seed}`);
    const exact = (f: typeof drawn) => ({ peak: f.peak, time: f.action, impulse: f.impulse / 1e3 }), against = bad ? drawn : r.firing; near(callScore(exact(against), against), 100, 1e-6); const s = scoreOf(o, d, exact(against), seed), none = scoreOf(o, d, null, seed); if (s.state === 'accepted') near(s.total - none.total, 100 * CALL_SHARE, 1, `batch ${seed}: an exact call has all of its points`);
  }
  // a wall that is too thin is the player's own: then the burst counts
  const thin = setField(d, 'wall', 0.4, true), lot = deliver(thin, o, burnBackOf(thin), 3), q = fireOne(lot, firstOf(lot)); if (q.result?.lost === 'burst') assert.equal(faulty(thin, q.unit, q.result, lot.basis, strayOf(thin, fire(thin, { tempC: q.tempC, holds: true }).peak, q.result.firing.peak)), false); else assert.fail('it was to burst');
});

test('a wound case that nobody inspects counts for 0.85 of its strength, any inspection gives all of it, and a metal one with no weld is as before', () => {
  const of = (mat: string, look: Make['look']) => jointEffOf(mat, { ...makeOf({ ...CONTRACT.rival.design, ...setMetal(CONTRACT.rival.design, mat) } as MotorDesign), look }); for (const mat of ['carbon', 'aramid']) { assert.equal(of(mat, 'none'), UNSEEN); for (const l of looksFor('wound').filter((x) => x !== 'none')) assert.equal(of(mat, l), 1, `${mat} ${l}`); }
  const w = setMetal(CONTRACT.rival.design, 'carbon') as MotorDesign; assert.ok(isWound(w)); const f = (l: Make['look']) => strengths(setMake(w, { look: l })).case; near(f('none') / f('ut'), UNSEEN, 1e-6); // the closure keeps its strength assert.equal(setMake(w, { look: 'none' }).jointEff, UNSEEN); assert.equal(setMake(setMake(w, { look: 'none' }), { look: 'ut' }).jointEff, 1);
});
