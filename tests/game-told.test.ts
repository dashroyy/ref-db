// What the page says about a result: is a motor that is far from its drawing told apart from scatter, and does no word give away what is found out only with the batch?
import test from 'node:test';
import assert from 'node:assert/strict';
import { apart } from '../src/lib/game/apart.ts';
import { CONTRACT, SANDBOX, SCATTER, burnBackOf, deliver, fireOne, setField, setMetal, tempOf, type Order } from '../src/lib/game/contract.ts';
import { KNOCK_MOST, explain, setMake, type Make } from '../src/lib/game/make.ts';
import { fire, propOf, strengths, type FiringConditions, type MotorDesign } from '../src/lib/game/motor.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { lotReport, lotRows } from '../src/lib/game/lot.ts';
import { choicesOf, percent, planOf, pounds, sayKnock, shareLost, soundOf, termsOf } from '../src/lib/game/making.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { onTheStand } from '../src/lib/game/record.ts';
import { placesIn } from '../src/lib/game/places.ts';
import { DEAR, EVEN, riskOf } from '../src/lib/game/risk.ts';
import { SIZES } from '../src/lib/game/company.ts';
import { MACHINES, refuse } from '../src/lib/game/workshop.ts';
import { FAR, sayBand, sayFar, sayKinds, strayOf } from '../src/lib/game/stray.ts';
import { swap } from '../src/lib/game/swap.ts';
import { beforeCall } from '../src/lib/game/sweep.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';

const long = setMake(buildTemplate(TEMPLATES.find((t) => t.name === 'Long burn')!), { charge: 'none' }), longBB = burnBackOf(long);
/** The motors of a batch with the peak that the stand reads and the one that is predicted for the same day. */
const lot = (d: MotorDesign, bb = burnBackOf(d), qty = 24) => { const l = deliver(d, { ...CONTRACT, qty } as Order, bb); return Array.from({ length: qty }, (_, i) => fireOne(l, i)).filter((s) => s.result && !s.result.firing.burst).map((s) => { const r = s.result!, c = r.conditions, read = onTheStand(d, r.firing, bb, { seed: s.i + 1 }).report, plan = onTheStand(d, fire(d, { tempC: c.tempC, holds: true }, bb), bb).report; return { s, r, c, read, far: strayOf(d, plan.peak.v, read.peak.v), basis: l.basis }; }); };

test('scatter alone never reads as a motor that is not like its drawing, and cracks that matter do', () => {
  let sound = 0; for (const d of [setMake(SANDBOX, { charge: 'none' }), long]) for (const m of lot(d)) if (!m.c.cracks?.count) { sound++; assert.equal(m.far, null, `motor ${m.s.i} is sound`); }
  assert.ok(sound > 35, String(sound)); const clean = swap(long, choiceOf('propellant'), 'c', true).design, flawed = lot(clean, undefined, 40).filter((m) => m.c.cracks?.count), out = flawed.filter((m) => m.far); assert.ok(out.length > 3 && out.every((m) => m.far!.times > FAR), `${out.length} of ${flawed.length} read far outside`);
  // with particles in the exhaust a layer freezes in the small throat of this motor, and its highest pressure comes late: cracks raise the start of its burn, and the peak does not show them
  const first = fire(long, { tempC: 20, holds: true }, longBB), late = lot(long, longBB, 40).filter((m) => m.c.cracks?.count); assert.ok(first.peak > 1.2 * first.frames[0].pHead); assert.ok(late.length > 3 && late.every((m) => m.r.firing.frames[0].pHead > 1.05 * first.frames[0].pHead), 'a higher start');
  const sd = Math.hypot(SCATTER.rate, SCATTER.area, SCATTER.throat) / (1 - propOf(long).n); assert.equal(strayOf(long, 7, 7 * (1 + 2.9 * sd)), null); assert.ok(strayOf(long, 7, 7 * (1 - 3.3 * Math.hypot(sd, 0.005)))!.off < 0); assert.equal(strayOf(long, 7, NaN), null);
});

test('the words say how far outside, and name kinds of cause but not the one', () => {
  const up = strayOf(long, 5.8, 6.33)!, down = strayOf(long, 5.8, 5.2)!; assert.match(sayFar(up, -15), /9\.1% above the prediction for −15\u00a0°C, and scatter with the error of the gauge explains no more than ±5\.\d%\./); assert.match(sayFar(down, 44), /10% below the prediction for \+44\u00a0°C/); assert.match(sayBand(up), /±5\.\d% \(three standard deviations\), and this is 5\.\d of them/);
  for (const s of [up, down]) assert.match(sayKinds(s), /crack.*throat.*propellant/); assert.match(sayKinds(up), /too small/); assert.match(sayKinds(down), /too wide/);
});

test('before the batch the steps from the prediction to the reading tell no flaw, and they still add up', () => {
  const c: FiringConditions = { tempC: 44, built: { rate: 1.01, area: 1, throat: 0.997, wall: 1, strength: 1 }, cracks: { count: 3, depth: 4 }, weldFlaw: 0.02 }, f = fire(long, c, longBB), read = onTheStand(long, f, longBB, { seed: 5 }).report, open = apart(long, longBB, f, c, read)!, shut = apart(long, longBB, f, c, read, true)!, said = JSON.stringify([shut.lines.map((l) => [l.label, l.why]), shut.notes]);
  assert.deepEqual(shut.lines.map((l) => l.key), ['bench', 'temp', 'plan', 'built', 'gauge', 'read']); assert.deepEqual(open.lines.map((l) => l.key), ['bench', 'temp', 'plan', 'built', 'flaw', 'gauge', 'read']); assert.doesNotMatch(said, /crack|3 |mm deep|flaw in its wall/); assert.match(said, /there may be a flaw/);
  const of = (a: typeof open, k: string) => a.lines.find((l) => l.key === k)!.v.peak; assert.ok(Math.abs(of(shut, 'built') - of(open, 'built') - of(open, 'flaw')) < 1e-9); assert.equal(of(shut, 'read'), of(open, 'read'));
  const sound: FiringConditions = { tempC: 44, built: c.built }, g = fire(long, sound, longBB), same = apart(long, longBB, g, sound, onTheStand(long, g, longBB, { seed: 5 }).report, true)!; assert.equal(same.lines.find((l) => l.key === 'built')!.why, shut.lines.find((l) => l.key === 'built')!.why, 'a sound motor reads the same, so the words give nothing away');
});

test('after the batch the story of a motor that held says what its cracks did to the peak', () => {
  let told = 0; for (const m of lot(long, longBB, 40)) { if (m.r.lost || !m.s.unit.crack) continue; const without = fire(long, { ...m.c, cracks: undefined }, longBB).peak, by = Math.round(100 * (m.r.firing.peak / without - 1)), what = explain(long, m.s.unit, m.r, m.basis).what.join(' '); if (by > 0) { told++; assert.ok(what.includes(`raised the peak by ${by}%`), what); } else if (by < 0) assert.ok(what.includes(`${-by}% lower`), what); }
  assert.ok(told > 0);
});

// ---- the inspection of a wound case ----
const wound = (wall: number): MotorDesign => ({ ...setMake(setMetal(SANDBOX, 'carbon'), { route: 'wound', look: 'none' }), wall, insulation: 6 }), order = termsOf(null, { ...CONTRACT, code: '0-told' }); // the lines and the rival of the first contract, paid for its motors alone as it was until January 2027: with its fee for the design (company.ts) this motor's hint would need another example
const planned = (d: MotorDesign) => { const bb = burnBackOf(d), p = planOf(d, bb, order), s = strengths(d); return { p, has: Math.min(s.case, s.dome) / d.jointEff /* what the real case holds: the allowance for one that nobody looked at is on paper only */ / soundOf(d, bb, order).most, says: sayKnock(d, order) }; };

test('a wound case that keeps enough strength after the largest knock: no inspection saves a motor, and the page says so', () => {
  const { p, has, says } = planned(wound(1.05)); assert.ok(has * (1 - KNOCK_MOST) > 1, String(has)); assert.equal(p.risk.by.flaw, 0); for (const look of ['rt', 'ut', 'both'] as const) { const d = setMake(wound(1.05), { look }); assert.equal(shareLost(planOf(d, burnBackOf(d), order)), shareLost(p), `${look} shows the same losses`); }
  assert.match(says, /at most 35% of the strength/); assert.ok(says.includes(`holds ${(Math.floor(100 * has) / 100).toFixed(2)} ×`) && says.includes('saves no motor') && says.includes('the strength counts for only 0.85'), says); const seen = setMake(wound(1.05), { look: 'ut' }); assert.match(sayKnock(seen, order), /without it the strength would count for only 0\.85 .*thicker/); assert.ok(sayKnock(seen, order).includes(`holds ${(Math.floor(100 * has) / 100).toFixed(2)} ×`), 'the same case with an inspection holds as much');
});

test('a wound case with less to spare is lost to knocks, and then an inspection pays', () => {
  const { p, has, says } = planned(wound(0.7)); assert.ok(has * (1 - KNOCK_MOST) < 0.9 && p.risk.by.flaw > 0.02); const d = setMake(wound(0.7), { look: 'ut' }); assert.ok(planOf(d, burnBackOf(d), order).risk.by.flaw < p.risk.by.flaw / 5); assert.match(says, /can burst it, and 1 in \d+ is lost to that\. An inspection finds most/); assert.equal(sayKnock(setMake(SANDBOX, { look: 'none' }), order), '');
});

test('the words of an inspection fit the case: a weld is named only where there is one', () => {
  const says = (d: MotorDesign) => choicesOf(d).find((c) => c.key === 'look')!.options.map((o) => o.about).join(' '); assert.match(says(setMake(SANDBOX, { route: 'weld' })), /A weld or a wound case then counts for less/); assert.doesNotMatch(says(setMake(SANDBOX, { route: 'flow' })), /weld/); assert.doesNotMatch(says(wound(1)), /weld|deeper than|flaw/i); assert.match(says(wound(1)), /a tenth of their strength/); assert.match(says(wound(1)), /its strength counts for 0\.85 \(game value\)/);
});

test('before the call only the two days that size the design are open, and neither answers it', () => {
  let near = 0; for (let seed = 1; seed <= 200; seed++) { const o = { ...CONTRACT, seed }, T = tempOf(o, 0), ends = beforeCall(o, T); assert.deepEqual(ends.map((e) => e.tempC), [o.tCold, o.tHot]); for (const e of ends) { const by = Math.abs(e.tempC - T) <= 3; if (by) near++; assert.deepEqual(e.shut, by ? ['thrust', 'time'] : []); } }
  assert.ok(near > 3 && near < 60, `${near} of 200 first firings are at one of the two days`);
});

// ---- what the losses would cost, before the range ----
test('the hint comes when a loss is likely, or when a single one takes more than the contract leaves, and it says from the plan what helps', () => {
  const at = (make: Partial<Make>) => { const d = setMake(SANDBOX, make), bb = burnBackOf(d); return { d, p: planOf(d, bb, order), r: riskOf(d, bb, order) }; }, blind = at({ charge: 'none' }), seen = at({ charge: 'xray' }), open = at({ look: 'none', charge: 'both' });
  assert.ok(blind.p.any > DEAR && blind.p.any < EVEN); const r = blind.r!; assert.equal(r.cause, 'charge'); assert.ok(10 * r.each > r.leaves && Math.abs(r.each - blind.p.bill.each) < 1e-9); assert.deepEqual([r.fix!.key, r.fix!.value], ['charge', 'xray']); assert.ok(Math.abs(r.fix!.one - (seen.p.cost - blind.p.cost)) < 1e-9); assert.equal(r.fix!.days, Math.round(seen.p.days) - Math.round(blind.p.days));
  for (const v of [percent(blind.p.any), pounds(10 * r.each), pounds(r.leaves), pounds(r.fix!.one), `${r.fix!.days} days`, percent(seen.p.any)]) assert.ok(r.text.includes(v), `${v} in: ${r.text}`); assert.ok(shareLost(seen.p) > 0); assert.equal(seen.r, null, 'a small loss is not worth a hint'); assert.equal(open.r!.cause, 'flaw'); assert.ok(open.p.any > EVEN); assert.equal(riskOf(SANDBOX, burnBackOf(SANDBOX), termsOf(12)), null, 'no order, no hint');
  const rich = { ...order, order: { ...CONTRACT, rival: { ...CONTRACT.rival, cost: 3 * CONTRACT.rival.cost } } }; assert.equal(riskOf(blind.d, burnBackOf(blind.d), rich), null, 'one new motor is no matter for a contract that leaves far more');
});

test('every hint leads somewhere, also when the design itself is the reason', () => {
  const bad: [MotorDesign, string][] = [[{ ...SANDBOX, insulation: 0.8 }, 'heat'], [{ ...SANDBOX, grainLength: SANDBOX.grainLength - 30 }, 'short'], [setMake(SANDBOX, { look: 'none' }), 'flaw'], [setMake(SANDBOX, { charge: 'none' }), 'charge']];
  for (const [d, cause] of bad) { const r = riskOf(d, burnBackOf(d), order)!; assert.ok(r, cause); assert.equal(r.cause, cause); assert.ok(placesIn(r.text).some((b) => b.to), r.text); assert.doesNotMatch(r.text, /NaN|undefined|−/); }
});

test('the report of a batch says first what happened, and then what so few firings can prove', () => {
  const d = setField(setMake(SANDBOX, { charge: 'both' }), 'wall', SANDBOX.wall + 0.1) /* so that none of these eight bursts */, bb = burnBackOf(d), l = deliver(d, CONTRACT, bb), shots = Array.from({ length: CONTRACT.qty }, (_, i) => fireOne(l, i)), rows = (o: Order, most: number) => lotRows(lotReport(shots, o, most)), of = (all: ReturnType<typeof rows>, k: string) => all.find((r) => r.key === k)!;
  assert.ok(shots.every((s) => s.ok)); const least = Math.min(...shots.map((s) => s.result!.firing.impulse)), tight = rows({ ...CONTRACT, impulse: least - 1 }, 1.0001 * Math.max(...shots.map((s) => s.result!.firing.peak))), wide = rows({ ...CONTRACT, impulse: 0.8 * least }, 99);
  assert.match(of(tight, 'l-push').say, /^No motor of this batch fell short\. .* and not yet the .* of the contract: with more firings/); assert.match(of(tight, 'l-load').say, /^No case of this batch burst\. /); assert.match(of(tight, 'l-push').value, /^at least \d/); assert.match(of(tight, 'l-load').value, /^at most \d/);
  assert.match(of(wide, 'l-push').say, /on the coldest day, and the contract asks for/); assert.doesNotMatch(of(wide, 'l-push').say + of(wide, 'l-load').say, /not yet/);
});

test('a lesson that weighs the tube says tube, not case, in its task', () => {
  let n = 0; for (const l of LESSONS) for (const g of l.goals) if (g.label.startsWith('Case tube')) { n++; assert.match(l.task, /\btube\b/, l.title); assert.doesNotMatch(l.task, /case[^.]*no heavier/, l.title); } assert.equal(n, 2);
});

test('a machine that a company in debt cannot buy: the sum that is missing counts the debt', () => {
  const m = MACHINES.find((q) => q.key === 'jigs')!, none = { deals: [], trial: false }; assert.equal(m.price, 220000); /* the cheapest machine: the rig until January 2027, the jigs since */ assert.equal(refuse(none, 'jigs', 'buy', -7635), '£227,635 more is needed: £220,000 for the machine, and £7,635 to get the company out of the red.'); assert.equal(refuse(none, 'jigs', 'buy', 20000), '£200,000 more is needed.'); assert.equal(refuse(none, 'jigs', 'buy', 220000), '');
  const names = SIZES.map((s) => s.name); assert.equal(new Set(names).size, 5); assert.ok(!names.includes('Workshop'), 'that is the page with the machines');
});
