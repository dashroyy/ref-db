// Naming the cause of a lost motor: does the evidence that the page shows tell the four causes apart?
import test from 'node:test';
import assert from 'node:assert/strict';
import { BLAMES, NEAR, REMARKS, addTo, against, askable, blameOf, evidenceOf, heatLines, looksLike, numbersOf, overOf, pointed, readFrom, readTally, sayTally, type Blame, type Evidence } from '../src/lib/game/cause.ts';
import { CONTRACT, burnBackOf, deliver, fireOne, getField, setField, setMetal, type Order } from '../src/lib/game/contract.ts';
import { basisOf, explain, fireUnit, makeOf, realShare, setMake, wallFor, type Cause } from '../src/lib/game/make.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { makeOrder } from '../src/lib/game/orders.ts';

interface Lost { at: string; cause: Cause; is: Blame; e: Evidence; asked: boolean }
/** Lost motors of a batch, at most `most` of each cause, so that one bad design does not fill the count. */
function lostOf(at: string, d: MotorDesign, o: Order, most = 6): Lost[] {
  const lot = deliver(d, o, burnBackOf(d)), n: Partial<Record<Cause, number>> = {}, out: Lost[] = [];
  for (let i = 0; i < lot.made.units.length; i++) { const s = fireOne(lot, i); if (!s.result?.lost) continue; const story = explain(d, s.unit, s.result, lot.basis); if ((n[story.cause] = (n[story.cause] ?? 0) + 1) > most) continue; out.push({ at: `${o.code} ${at} ${i + 1} ${story.cause}`, cause: story.cause, is: blameOf(story.cause)!, e: evidenceOf(lot, s)!, asked: !!askable(lot, s, story) }); }
  return out;
}
const bare = (d: MotorDesign) => setMake(d, { look: 'none', proof: 0, charge: 'none' }), thinner = (d: MotorDesign, key: string, k: number) => setField(d, key, k * getField(d, key));
/** The wall at which a sound case, as its route really makes it, bursts at `k` times the hottest peak. */
const wallAt = (d: MotorDesign, o: Order, k: number) => { const m = makeOf(d), hot = basisOf(d, burnBackOf(d), o.tCold, o.tHot).hotPeak; return setField(d, 'wall', wallFor({ ...d, jointEff: realShare(d.caseMat ?? 'd6ac', m.route) }, k, hot)); };
let all: Lost[] | null = null; const lost = () => (all ??= [...MISSIONS.map((m) => m.order), CONTRACT, makeOrder(2, 1037), makeOrder(3, 2074)].flatMap((q) => {
  const o = { ...q, qty: 36 }, r = o.rival.design, seen = setMake(r, { look: 'both', proof: 0, charge: 'both' }), blind = setMake(seen, { charge: 'none' }), wound = setMake(setMetal(r, 'carbon'), { look: 'none', proof: 0, charge: 'both' });
  return [...lostOf('unseen', bare(r), o), ...lostOf('thin liner', thinner(thinner(seen, 'insulation', 0.75), 'endInsulation', 0.75), o), ...lostOf('charge unseen', wallAt(setMake(r, { look: 'both', proof: 1.1, charge: 'none' }), o, 1.07), { ...o, qty: 220 }, 12), ...lostOf('charge unseen, hot', thinner(blind, 'insulation', 0.95), { ...o, qty: 90 }, 7), ...lostOf('no margin', wallAt(seen, o, 1), o),
    ...lostOf('flat domes', setField(wallAt(seen, o, 1.6), 'dome', 0.3), o), ...lostOf('wound', wallAt(wound, o, 1.15), o), ...(r.bolts ? lostOf('few bolts', { ...seen, bolts: { ...r.bolts, n: Math.max(4, Math.round(0.55 * r.bolts.n)) } }, o) : [])];
}));

test('several hundred lost motors: whoever is asked about can be told by what is shown, and no other motor is asked about', () => {
  const v = lost(), count = (f: (q: Lost) => boolean) => v.filter(f).length; assert.ok(v.length > 400, `${v.length} lost motors`);
  for (const q of v) { if (q.asked) assert.equal(readFrom(q.e), q.is, q.at); else assert.ok(readFrom(q.e) !== q.is || q.e.broke?.spot || q.e.heated?.through, `${q.at}: it could be asked about`); }
  for (const b of BLAMES) assert.ok(count((q) => q.is === b.key && q.asked) >= 40, `${b.key}: ${count((q) => q.is === b.key && q.asked)} of ${count((q) => q.is === b.key)} asked`);
  assert.ok(count((q) => q.is === 'charge' && !!q.e.broke) >= 2, 'the charge, burst');
  assert.ok(count((q) => q.asked) > 0.9 * v.length, `${count((q) => q.asked)} of ${v.length} can be told`);
});

test('a charge with a fault bursts its case seldom, so here one is put into motors that were sound: the pressure tells it', () => {
  let burst = 0, told = 0; for (const { order: q } of MISSIONS) {
    const d = wallAt(setMake(q.rival.design, { look: 'both', proof: 0, charge: 'both' }), q, 1.09), lot = deliver(d, q, burnBackOf(d)), web = lot.basis.bb.web;
    for (let i = 0; i < Math.min(12, lot.made.units.length); i++) { const s = fireOne(lot, i); if (!s.ok || s.unit.truth.flaws.length || s.unit.truth.loss) continue; for (const crack of [{ kind: 'unbond' as const, count: 1, share: 0.25, depth: web, arc: 130, u: { bore: 1, xray: 1 } }, { kind: 'crack' as const, count: 3, share: 0.8, depth: 0.5 * web, arc: 0, u: { bore: 1, xray: 1 } }]) {
      const unit = { ...s.unit, crack }, result = fireUnit(d, unit, s.tempC, lot.basis); if (result.lost !== 'burst') continue; const shot = { ...s, unit, result, end: 'burst' as const, ok: false }, story = explain(d, unit, result, lot.basis); assert.equal(blameOf(story.cause), 'charge'); burst++; const e = askable(lot, shot, story); if (!e) continue; told++; assert.ok(overOf(e.broke!) > e.band, q.code); assert.match(pointed(e), /more surface was burning/); }
    }
  }
  assert.ok(burst >= 25, `${burst} bursts`); assert.ok(told > 0.8 * burst, `${told} of ${burst} can be told`);
});

test('the picture says the same as the numbers: a spot only at a flaw in the case, one hot place only at a fault in the charge', () => {
  for (const { at, asked, is, e } of lost()) if (asked) {
    const say = looksLike(e); if (e.broke) { assert.equal(!!e.broke.spot, is === 'case', at); assert.equal(/one spot|one place/.test(say), is === 'case', `${at}: ${say}`); } else { assert.equal(!!e.heated!.patch, is === 'charge', at); assert.equal(/all the way round/.test(say), is === 'insulation', `${at}: ${say}`); }
    assert.doesNotMatch(say, /flaw|crack|bond|charge had|design|insulation|too /, `${at}: it describes, and draws no conclusion: ${say}`);
  }
});

test('the numbers stand on the right side as they are printed', () => {
  const num = (s: string) => parseFloat(s.replace('−', '-'));
  for (const { at, asked, is, e } of lost()) if (asked) {
    const [a, b, c] = numbersOf(e).map((r) => num(r[1])), band = num(numbersOf(e)[1][2].split('±')[1] ?? ''), room = num(numbersOf(e)[2][2].split('±')[1] ?? '1');
    if (e.broke) { if (is === 'charge') assert.ok(a > b * (1 + band / 100), `${at}: ${a} over ${b} ±${band}%`); else assert.ok(a <= b * (1.006 + band / 100) + 0.06, `${at}: ${a} not over ${b} ±${band}%`); if (is === 'case') assert.ok(a < c * (1 - room / 100), `${at}: ${a} under ${c} ±${room}%`); else assert.ok(Math.abs(a / c - 1) < 0.012 + room / 100, `${at}: ${a} at ${c} ±${room}%`); }
    else { assert.ok(a >= c, `${at}: ${a} over its limit ${c}`); if (is === 'charge') assert.ok(a > b + NEAR / 2, at); else { const near = num(numbersOf(e)[1][2].split('±')[1]); assert.ok(near >= NEAR, at); assert.ok(Math.abs(a - b) <= near + 1, `${at}: ${a} against ${b} ±${near}`); } }
  }
});

test('the sentences are whole, name the true cause at the end only, and say something of every wrong answer', () => {
  for (const { at, asked, is, e } of lost()) if (asked) {
    const says = [pointed(e), looksLike(e), ...BLAMES.filter((b) => b.key !== is).map((b) => against(e, b.key)), ...numbersOf(e).flat(), ...e.record.flat()]; for (const s of says) { assert.doesNotMatch(s, /undefined|NaN|Infinity|!|  |null/, `${at}: ${s}`); assert.ok(s.length < 330, s); }
    assert.equal(new Set(says.slice(2, 5)).size, 3, `${at}: three answers, three reasons`); for (const s of says.slice(0, 5)) assert.match(s, /^[A-Z].*\.$/, s);
  }
  for (const s of [...REMARKS.right, ...REMARKS.wrong, ...BLAMES.map((b) => b.about)]) assert.match(s, /^[A-Z][^!]*\.$/);
});

test('the lines of the hot case end where the numbers are', () => {
  for (const is of ['charge', 'insulation'] as Blame[]) for (const { at, e } of lost().filter((q) => q.asked && q.is === is && q.e.heated).slice(0, 12)) { const l = heatLines(e), top = (T: ArrayLike<number>) => Array.from(T).reduce((a, b) => Math.max(a, b), -Infinity); assert.ok(Math.abs(top(l.was.T) - e.heated!.was) < 0.01, `${at}: ${top(l.was.T)} and ${e.heated!.was}`); assert.ok(Math.abs(top(l.plan.T) - e.heated!.plan) < 0.01, `${at}: ${top(l.plan.T)} and ${e.heated!.plan}`); }
});

test('looking into it changes nothing: the same shot, the same story', () => {
  const o = MISSIONS[4].order, d = bare(o.rival.design), lot = deliver(d, o, burnBackOf(d)), i = lot.made.units.findIndex((_, k) => fireOne(lot, k).result?.lost); assert.ok(i >= 0); const s = fireOne(lot, i), was = JSON.stringify([s.unit, s.end, s.tempC, s.result!.firing.burst, s.result!.firing.impulse]), story = explain(d, s.unit, s.result!, lot.basis); askable(lot, s, story); const e = evidenceOf(lot, s)!; if (e.heated) heatLines(e);
  assert.equal(JSON.stringify([s.unit, s.end, s.tempC, s.result!.firing.burst, s.result!.firing.impulse]), was); assert.deepEqual(explain(d, s.unit, s.result!, lot.basis), story); assert.equal(evidenceOf(lot, fireOne(lot, lot.made.units.findIndex((_, k) => fireOne(lot, k).ok))), null, 'a motor that held has no evidence of a loss');
});

test('the tally counts a motor of an order once, and reads anything', () => {
  let t = readTally(null); assert.deepEqual(t, { named: 0, right: 0, seen: [] }); t = addTo(t, 'c-5', 3, true); t = addTo(t, 'c-5', 3, false); assert.deepEqual([t.named, t.right], [1, 1], 'the second time does not count'); assert.equal(sayTally(t), '1 of 1 cause named'); t = addTo(addTo(t, '1-00abc', 11, false), 'c-5', 4, true); assert.equal(sayTally(t), '2 of 3 causes named'); assert.deepEqual(readTally(JSON.stringify(t)), t);
  for (const bad of ['', '{', '[]', 'null', '7', '{"named":"9","right":4}', '{"named":-3,"right":2}', '{"named":1e99}', '{"seen":{"a":1}}']) assert.deepEqual(readTally(bad), { named: 0, right: 0, seen: [] }, bad); const odd = readTally('{"named":3,"right":8,"seen":["<b>","c-5 3",4]}'); assert.deepEqual(odd, { named: 3, right: 3, seen: ['c-5 3'] }, 'never more right than named');
  let many = readTally(null); for (let i = 0; i < 700; i++) many = addTo(many, 'c-5', i, true); assert.equal(many.named, 700); assert.ok(many.seen.length <= 500);
});
