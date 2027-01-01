import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT, OPENING, burnBackOf, callScore, deliver, fireOne, firstOf, tempOf, type Call, type Order } from '../src/lib/game/contract.ts';
import { FAR, MADE_SAYS, boxSays, callRule, callSays, madeSays, offBy, ruleSays, tempSays, type CallRule } from '../src/lib/game/callrule.ts';
import { makeOrder, readCode } from '../src/lib/game/orders.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { readFor, standOf } from '../src/game/trace.ts';

/** The demonstration with the motor that lies on its bench, and orders of the campaign with a motor that meets them: other propellants, warm and cold. */
const CASES: [Order, MotorDesign][] = [[CONTRACT, OPENING], ...[0, 2, 4, 5].map((i): [Order, MotorDesign] => [MISSIONS[i].order, MISSIONS[i].order.rival.design])];
const signs = (r: CallRule) => [r.peak, r.time].map(Math.sign);

test('a call that follows the rule of thumb brings most of the points, and it is not the answer', () => {
  assert.ok(CASES.some(([o]) => tempOf(o, 0) < 20) && CASES.some(([o]) => tempOf(o, 0) > 20), 'warm and cold firings are among them'); assert.ok(new Set(CASES.map(([, d]) => d.propellant)).size >= 3);
  for (const [o, d] of CASES) {
    const T = tempOf(o, 0), bb = burnBackOf(d), r = callRule(d, T, bb), at20 = standOf(d, fire(d, { tempC: 20 }, bb), bb).report, f = fire(d, { tempC: T }, bb), q = standOf(d, f, bb, { seed: 1000 * o.seed + 1 }).report;
    // what a player does: the numbers as the page writes them, the per cent of the rule, as often as it says
    const [rule, often] = ruleSays(r), said = [/highest pressure about ([\d.]+)%/, /time of the push about ([\d.]+)%/].map((k) => +(rule.match(k)?.[1] ?? 0) / 100), n = +often.match(/count that ([\d.]+) times/)![1], s = r.warm ? 1 : -1;
    const base: Call = { peak: +at20.peak.v.toFixed(1), time: +at20.action.v.toFixed(2), impulse: +at20.impulse.v.toFixed(1) }, call: Call = { peak: +(base.peak * (1 + s * n * said[0])).toFixed(1), time: +(base.time * (1 - s * n * said[1])).toFixed(2), impulse: base.impulse };
    const worth = (c: Call) => callScore(c, readFor(c, f, q).scored), points = worth(call); assert.ok(points > 70 && points < 100, `${o.code}: ${points.toFixed(1)} points`); assert.ok(points > worth(base) + 15, `${o.code}: better than the numbers of 20 °C, ${worth(base).toFixed(1)}`);
  }
});
test('the words say which way the numbers go, as the firings do', () => {
  for (const [o, d] of CASES) {
    const T = tempOf(o, 0), bb = burnBackOf(d), a = fire(d, { tempC: 20, holds: true }, bb), b = fire(d, { tempC: T, holds: true }, bb), up = T > 20, r = callRule(d, T, bb); assert.deepEqual(signs(r), up ? [1, -1] : [-1, 1]);
    assert.equal(b.peak > a.peak, up); assert.equal(b.action < a.action, up); assert.ok(Math.abs(b.impulse / a.impulse - 1) < 0.02, `${o.code}: the impulse stays about the same`);
    for (const say of [tempSays(T), callSays(T)]) assert.match(say, up ? /warmer .*the pressure is higher, the push is shorter/ : /colder .*the pressure is lower, the push is longer/); assert.ok(tempSays(T).startsWith(`${Math.abs(T - 20)} degrees`));
  }
});
test('the rule is in half per cents and says so', () => {
  assert.deepEqual(ruleSays({ warm: true, degrees: 24, times: 2.4, peak: 2, time: -2, impulse: 0 }), ['10 degrees warmer: highest pressure about 2% higher, time of the push about 2% shorter, total push about the same.', 'This firing is 24 degrees warmer than the predictions, so count that 2.4 times.']);
  assert.deepEqual(ruleSays({ warm: false, degrees: 40, times: 4, peak: -4, time: 4, impulse: -1 }), ['10 degrees colder: highest pressure about 4% lower, time of the push about 4% longer, total push about 1% lower.', 'This firing is 40 degrees colder than the predictions, so count that 4 times.']);
  for (const [o, d] of CASES) { const r = callRule(d, tempOf(o, 0)); for (const v of [r.peak, r.time, r.impulse]) assert.ok(Number.isInteger(2 * v) && !Object.is(v, -0)); }
  const r = callRule(OPENING, 44), say = callSays(44, r); assert.ok(say.length < 420 && !/!/.test(say)); assert.ok(say.includes(ruleSays(r)[0]), say);
});
test('the boxes say what is wrong in them, and a number far from the prediction is asked about', () => {
  const at = [6.8, 6.07, 87.6], say = (...t: string[]) => boxSays(t, t.map((v) => +v || 0), at); assert.equal(say('7.1', '5.8', '88'), ''); assert.equal(say('', '', ''), 'The boxes are empty, and score nothing.'); assert.equal(say('7', '', '88'), 'One box is empty, and scores nothing.');
  assert.match(say('68', '5.8', '88'), /^A highest pressure of 68 MPa is far from the 6\.8 MPa at 20\u00a0°C\. Is the point in the right place\?$/); assert.match(say('7', 'six', '88'), /^“six” is not a number\.$/); assert.match(say('7', '5.8', '8.8'), /^A total push of 8\.8 kN·s is far/); assert.match(say('seven and a half', '5.8', ''), /^“seven and a h…” is not a number\. One box/);
  for (const [, d] of CASES) { const bb = burnBackOf(d), a = fire(d, { tempC: 20, holds: true }, bb); for (const T of [-54, 71]) { const b = fire(d, { tempC: T, holds: true }, bb); for (const [x, y] of [[a.peak, b.peak], [a.action, b.action], [a.impulse, b.impulse]]) assert.ok(Math.max(x / y, y / x) < FAR, `${T} °C moves a number by ${Math.max(x / y, y / x).toFixed(2)}`); } }
});
test('after the firing the page says which number of the call cost the most', () => {
  assert.equal(offBy([7.0, 6.0, 90], [7.0, 6.01, 87.3]).says, 'The total push cost the most: called 3.1% too high.'); assert.equal(offBy([7.0, 6.6, 87], [7.0, 6.0, 87.3]).says, 'The time of the push cost the most: called 10.0% too long.'); assert.equal(offBy([7, 0, 87], [7, 6, 87]).says, 'The box “Time” was empty, and that cost the most.');
  const near = offBy([7.0, 6.0, 87.3], [7.02, 6.01, 87.3]); assert.equal(near.says, ''); assert.ok(near.off.every((v) => v !== null && Math.abs(v) < 0.5)); assert.deepEqual(offBy([0, 0, 0], [7, 6, 87]).off, [null, null, null]);
});
/** The call of somebody who takes the rule to the letter: the gauge numbers of 20 °C as the page writes them, each moved by its per cent as often as the rule says. */
const letter = (o: Order, d: MotorDesign) => { const T = tempOf(o, 0), bb = burnBackOf(d), r = callRule(d, T, bb), at20 = standOf(d, fire(d, { tempC: 20 }, bb), bb).report, by = (v: number, k: number, digits: number) => +(v * (1 + (r.times * k) / 100)).toFixed(digits); return { T, bb, call: { peak: by(+at20.peak.v.toFixed(1), r.peak, 1), time: by(+at20.action.v.toFixed(2), r.time, 2), impulse: by(+at20.impulse.v.toFixed(1), r.impulse, 1) } as Call }; };
// A drawn contract takes about two seconds to make (its rival is searched for), so the thirty of the measurement (3-00001 to 3-0000u) run with CALL_ALL=1, and every day the five of them on which the old rule was worst.
const DRAWN = process.env.CALL_ALL ? '123456789abcdefghijklmnopqrstu'.split('') : ['3', '9', 'e', 'j', 'r'];
test(`over the nine contracts of the campaign and ${DRAWN.length} drawn ones the rule, taken to the letter, is near for the motor as it is drawn`, () => {
  const orders = [...MISSIONS.map((m) => m.order), ...DRAWN.map((c) => { const q = readCode(`3-0000${c}`)!; return makeOrder(q.level, q.seed); })]; assert.equal(new Set(orders.map((o) => o.code)).size, 9 + DRAWN.length);
  const points = orders.map((o) => { const d = o.rival.design, { T, bb, call } = letter(o, d), f = fire(d, { tempC: T }, bb); return callScore(call, readFor(call, f, standOf(d, f, bb, { seed: 1 }).report).scored); }).sort((a, b) => a - b);
  // in whole per cent from one step of ten degrees the worst of the 39 was 64, and four were under 80. Now: the worst 75 (campaign 5, which is 73 degrees from 20 °C), one under 80, the median 91
  assert.ok(points[0] > 72, `the worst: ${points[0].toFixed(1)}`); assert.ok(points.filter((v) => v < 80).length <= 1, `under 80: ${points.filter((v) => v < 80).map((v) => v.toFixed(0))}`); assert.ok(points[points.length >> 1] > 86, `the median: ${points[points.length >> 1].toFixed(1)}`);
});
test('the motor on the stand is not its drawing: where that costs points of a call to the letter, the page says so', async () => {
  // before version 8 the first motor of campaign 1 burned more slowly than drawn, for every player: the rule was right, and the call lost half its points (57 where the drawing gives 94). Since version 8 the first
  // motor of a campaign contract lies near its drawing (Order.near), so the campaign teaches the rule before it teaches scatter. A drawn contract still fires a motor as it was made, and there the page says so
  const { makeOrder } = await import('../src/lib/game/orders.ts'), n = (c: Call) => [c.peak, c.time, c.impulse];
  const tried = (o: typeof MISSIONS[number]['order']) => { const d = o.rival.design!, { T, bb, call } = letter(o, d), lot = deliver(d, o, bb), shot = fireOne(lot, firstOf(lot)), f = shot.result!.firing, drawn = fire(d, { tempC: T }, bb); assert.equal(shot.tempC, T);
    const made = readFor(call, f, standOf(d, f, bb, { seed: 1000 * o.seed + 1 }).report), plan = readFor(call, drawn, standOf(d, drawn, bb, { seed: 1 }).report); return { drawn: callScore(call, plan.scored), made: callScore(call, made.scored), say: madeSays(n(made.was), n(plan.was)), held: shot.ok }; };
  { const v = tried(MISSIONS[0].order); assert.ok(v.drawn > 85, `as drawn ${v.drawn.toFixed(1)}`); assert.ok(v.made > 80, `as made ${v.made.toFixed(1)}: the first motor of campaign 1 lies near its drawing`); } for (const m of MISSIONS.slice(1, 4)) { const v = tried(m.order); assert.ok(v.made > v.drawn - 8, `${m.code}: ${v.made.toFixed(1)} as made, ${v.drawn.toFixed(1)} as drawn`); }
  const far = Array.from({ length: 30 }, (_, i) => tried(makeOrder(2, i + 1))).filter((v) => v.held && v.drawn > 85 && v.made < 70); /* a motor that is lost has its own sentence */ assert.ok(far.length >= 1, 'some first motors of drawn contracts stray from their drawings');
  for (const v of far) assert.match(v.say, /^The motor on the stand burned a little (more slowly|faster) than its drawing: [\d.]+ (MPa|s|kN·s) where the drawing gives [\d.]+ \2 at this temperature, [\d.]+% (lower|higher|longer|shorter)\. Motors of one batch differ like that, and no rule can know which one is fired\.$/);
  assert.equal(madeSays([7.0, 6.0, 87], [7.05, 6.03, 87.2]), '', 'as drawn: nothing to say'); assert.match(madeSays([7.3, 5.8, 87], [7.0, 6.0, 87]), /a little faster .*7\.3 MPa where the drawing gives 7\.0 MPa.*4\.3% higher/); assert.match(madeSays([7.05, 6.2, 87], [7.0, 6.0, 87]), /more slowly .*6\.20 s where the drawing gives 6\.00 s.*3\.3% longer/);
  assert.equal(madeSays([0, 6, 87], [7, 6, 87]), ''); assert.ok(MADE_SAYS >= 1 && MADE_SAYS <= 2);
});
test('the made motor and the player’s mistake are told apart: a stored call keeps what both need, and the mistake is what the call missed of the drawing', async () => {
  const { readDesk } = await import('../src/lib/game/desk.ts'), { mistakeOf } = await import('../src/lib/game/callsaid.ts'), { readFileSync } = await import('node:fs'), page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8');
  const n = { peak: 13.8, time: 1.44, impulse: 51.6 }, stored = { v: 7, code: 'c-1', jobs: [], calls: { 'c-1': { call: n, was: { peak: 13.1, time: 1.5, impulse: 51.3 }, points: 59, v: 7, plan: { peak: 13.7, time: 1.44, impulse: 51.5 }, at20: { peak: 12.4, time: 1.6, impulse: 51.6 } } } }, c = readDesk(stored).calls['c-1'];
  assert.deepEqual(c.plan, stored.calls['c-1'].plan, 'what the drawing reads at the firing'); assert.deepEqual(c.at20, stored.calls['c-1'].at20, 'and the 20 °C numbers come back after a reload'); assert.equal(readDesk({ ...stored, calls: { 'c-1': { call: n, was: n, points: 100, v: 7 } } }).calls['c-1'].plan, undefined, 'a call of before has neither');
  // the call of campaign 1 to the letter: against the motor on the stand it went too far, against its drawing it was near. The page asks the second where the motor was not its drawing, and says the first as the motor’s part
  const of = (q: Call) => [q.peak, q.time, q.impulse]; assert.equal(mistakeOf(of(n), of(c.at20!), of(c.was), 49).kind, 'far'); assert.equal(mistakeOf(of(n), of(c.at20!), of(c.plan!), 49).kind, 'near'); assert.match(madeSays(of(c.was), of(c.plan!)), /more slowly than its drawing: 13\.1 MPa where the drawing gives 13\.7 MPa/);
  assert.match(page, /mistakeOf\(call, \[c\.at20\.peak, c\.at20\.time, c\.at20\.impulse\], aim \?\? \(made \? drawn_! : was\), T\)/); assert.match(page, /wrong\?\.kind === 'near' \? ' For the motor as drawn your call was near\.' : ''/);
});
