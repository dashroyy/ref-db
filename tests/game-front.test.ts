// The front end of the motor (src/lib/game/front.ts): the port of the first games to the digit, every other front against sums done by hand, and its way through the design code, the contracts, the cost and the repair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTRACT, FRONTS_IN_ORDERS, LATER, NEW_BENCH, OPENING, SANDBOX, newMotor, readDesign, setField, tidy, toContract, idOf } from '../src/lib/game/contract.ts';
import { coreOf, costOf, FRONT } from '../src/lib/game/cost.ts';
import { FRONTS, frontOf, frontOpens, frontShape, frontWarns, headEndOf, headSpace, portOf, usualFront, weakSize, type FrontKind } from '../src/lib/game/front.ts';
import { looksLike, type Evidence } from '../src/lib/game/cause.ts';
import { curesOf } from '../src/lib/game/begin.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { caseRi, fire, strengths, weakestOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { atSize, choiceOf, offered, randomMotor, readSize, sizesOf, writeSize } from '../src/lib/game/options.ts';
import { boltsOf, frontPinsAt, oringsOf, overall, solidsOf, type Pt } from '../src/lib/game/outline.ts';
import { sayWhy, whyItBurst } from '../src/lib/game/repair.ts';
import { scaled } from '../src/lib/game/size.ts';

const near = (a: number, b: number, by: number, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a}, not ${b}`), put = (d: MotorDesign, key: string, v: string) => choiceOf(key).set(d, v);
/** The sample of the proposal: 200 mm, a D6AC case of 1.65 mm with a seam of 0.9, a closure of 7075. By hand: the case holds 1368 · (100² − 98.35²) ÷ (100² + 98.35²) = 22.76 MPa, and a front is made for 1.05 times that, 23.90 MPa. */
const HAND: MotorDesign = { ...OPENING, wall: 1.65, jointEff: 0.9 }, WANT = 23.9, front = (kind: FrontKind, more: object = {}) => tidy({ ...HAND, front: { kind, ...more } }), of = (kind: FrontKind, more = {}) => frontOf(front(kind, more))!;

test('the port of the first games: every size as it was typed in, and no design without the new fields has another', () => {
  assert.deepEqual(headEndOf(SANDBOX), { bore: 24, pole: 30, split: 51, foot: { out: 47, in: 42 }, blend: { out: 18, in: 14 }, proud: 20, sunk: 6, seat: 46.5, plug: { long: 34, rim: 46, edge: 2, stem: 8, play: 0.2 }, bolts: { pcd: 38, n: 8, dia: 8, length: 38 } });
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 60; i++) { const d = randomMotor(r); assert.ok(!('front' in d) && !('plug' in d)); assert.equal(headEndOf(d), headEndOf(SANDBOX)); assert.ok(!('front' in strengths(d))); assert.equal(frontOf(d), null); assert.equal(headSpace(d), null); }
  for (const d of [SANDBOX, OPENING, CONTRACT.rival.design]) { assert.ok(!('front' in d) && !('plug' in d)); assert.deepEqual(readDesign(d), readDesign(JSON.parse(JSON.stringify(d)))); }
});

test('the sizes of each front, by hand, at 200 mm and a wall of 1.65 mm', () => {
  const a = 98.35; near(of('ring').want, WANT, 0.01, 'made for');
  near(of('ring').t, a * Math.sqrt((3 * 3.33 * WANT) / (8 * 570)), 0.02, 'flat lid'); near(of('ring').t, 22.5, 0.05); near(of('ring', { lid: 'dished' }).t, (1.25 * a * WANT) / 570, 0.01, 'dished lid'); // 5.15 mm
  const g = a - Math.sqrt(a * a * (1 - WANT / 570)); near(of('ring').g, g, 0.01, 'groove'); near(of('ring').g, 2.08, 0.01); assert.ok(of('ring').h > 3 * g && of('ring').h < 5 * g, 'so high that the ring does not tip over in its groove: tests/front-strength.test.ts'); near(of('ring').rise, 3, 0.01, 'end ring: 1.5% of the diameter');
  const bolts = (2.2 * Math.PI * a * a * WANT) / (84.3 * 1040); near(bolts, 18.2, 0.1); assert.equal(of('bolts').n, 20); assert.equal(of('bolts').size, 12); // the next even number
  assert.equal(of('pins').n, 20); assert.equal(of('pins').size, 8); near(of('thread').le, 12, 1e-9); near(of('thread').rise, 4, 0.01);
  const flat = of('flat'); near(flat.t, 11.1, 0.1, 'flat end'); assert.equal(flat.tc, flat.t, 'the corner is as thick as the plate');
  for (const k of FRONTS) for (const lid of ['flat', 'dished']) { const s = of(k, { lid }); assert.ok(s.holds >= s.want * 0.999 && s.holds < 1.6 * s.want, `${k} ${lid}: ${s.holds}`); assert.ok(s.fits); }
});

test('what each front weighs more than a dome with a port sized for the pressure: the research came to 2.1 kg for a spring ring, 3.7 for a flat end, 2.6 for pins', () => {
  const dome = massOf({ ...HAND, plug: {} }, 30).dry, more = (k: FrontKind, lid = 'flat') => massOf(front(k, { lid }), 30).dry - dome; near(more('ring'), 2.2, 0.2, 'ring'); near(more('thread'), 2.2, 0.2, 'thread'); near(more('pins'), 2.6, 0.2, 'pins'); near(more('flat'), 3.9, 0.3, 'flat end'); near(more('ring', 'dished'), 1.1, 0.2, 'dished'); // the research had 0.9 with a ring that is high enough for its shear only: it tips
 
  near(massOf(HAND, 30).dry - dome, 1.7, 0.25, 'the heavy port against the sized one'); const P = portOf({ ...HAND, plug: {} }); near(P.b, 24, 1e-9); near(P.plate, 28.2 * Math.sqrt((3 * 3.33 * WANT) / (8 * 570)), 0.02, 'plate of the plug');
});

test('a front that is too weak is the fourth weak part: it is named, it has its cures, and its usual sizes mend it', () => {
  const thin = writeSize(front('ring'), 'front.t', 12); near(strengths(thin).front!, (8 * 570 * (12 / 98.35) ** 2) / (3 * 3.33), 0.01, 'by hand, 6.8 MPa'); assert.equal(weakestOf(strengths(thin)), 'front'); assert.equal(strengths(thin).dome, Infinity);
  const f = fire(thin, { tempC: 60 }); assert.ok(f.burst); assert.equal(f.weakest, 'front'); assert.equal(weakSize(thin), 'front.t'); const why = whyItBurst(thin, { tempC: 60 }); assert.equal(why.part, 'front'); assert.match(sayWhy(why), /the front end holds 6\.8/); assert.match(why.repairs[0].text, /^a lid of/); assert.deepEqual(why.repairs[0].design, usualFront(thin)); assert.ok(!fire(why.repairs[0].design, { tempC: 60 }).burst);
  assert.deepEqual(curesOf('burst', thin, 'front').map((c) => c.key), ['front.t', 'front', 'throatD']); assert.ok(frontWarns(thin).some((t) => /weaker than the case/.test(t)));
  for (const kind of FRONTS) assert.match(looksLike({ d: front(kind), broke: { went: 'front', spot: null } } as unknown as Evidence), /pushed back into its cradle, and the tube is whole/);
});

test('the run-out: a ring inside needs five times its rise, and with one it bends the tube too far', () => {
  assert.equal(of('ring', { ring: 'in' }).run, 5 * of('ring', { ring: 'in' }).rise); assert.equal(of('ring').run, 3 * of('ring').rise); assert.equal(of('ring', { ring: 'in', run: 1 }).first, 'run'); near(of('ring', { ring: 'in', run: 1 }).holds, 22.76 / 2.03, 0.05); assert.ok(of('ring', { run: 1 }).holds >= WANT * 0.999, 'outside the pull runs straight');
  const s = of('ring', { ring: 'in' }); near(s.a, 98.35 - s.rise, 1e-9); assert.ok(s.t < of('ring').t, 'a narrower lid carries less'); assert.equal(of('ring', { ring: 'both' }).in, of('ring', { ring: 'both' }).out);
});

test('a joint opens a little, bolts keep theirs shut at first, and a dome has none', () => {
  const o = frontOpens(front('ring'), 15)!; assert.ok(o.mm > 0.14 && o.mm < 0.25, `${o.mm}: the lid draws in by 0.10 mm and the case swells`); near(o.share, o.mm / 3.9, 1e-9, 'of an O-ring of 3.9 mm'); assert.equal(frontOpens(front('bolts'), 4)!.mm, 0); assert.equal(frontOpens(front('flat'), 15), null); assert.equal(frontOpens(HAND, 15), null);
});

const inside = ([x, r]: Pt, o: Pt[]) => { let is = false; o.forEach(([x0, r0], i) => { const [x1, r1] = o[(i + 1) % o.length]; if (r0 > r !== r1 > r && x < x0 + ((r - r0) * (x1 - x0)) / (r1 - r0)) is = !is; }); return is; };
test('the free space in front of the charge is that of the picture, and no part lies in another', () => {
  for (const kind of FRONTS) for (const lid of kind === 'flat' ? ['flat'] : ['flat', 'dished']) for (const ring of ['out', 'in'] as const) {
    const d = front(kind, { lid, ...(ring === 'in' ? { ring } : {}) }), q = frontShape(d)!, all = solidsOf(d), L = d.grainLength / 2, far = -L - 0.5, x0 = q.bare[0][0], h = 0.5; let v = 0;
    for (let x = x0 + h / 2; x < far; x += h) for (let r = h / 2, open = true; /* the gas: from the axis to the first part */ r < caseRi(d) - d.insulation + 2; r += h) { const n = all.filter((s) => s.part !== 'bolts' && inside([x, r], s.outline)).length; if (!n && open) v += 2 * r * h * h; else open = false; assert.ok(n < 2, `${kind} ${lid}: two parts at ${x.toFixed(1)}, ${r.toFixed(1)}`); }
    const s = headSpace(d)!, R = caseRi(d) - d.insulation; near(v / (s.room * R * R), 1, 0.05, `${kind} ${lid} ${ring}`); near(s.deep, -L - x0, 1e-9);
  }
});

test('every solid has a clear key, in order along the axis: plug, what holds the lid, lid, case', () => {
  const parts = (k: FrontKind) => new Set(solidsOf(front(k)).map((s) => s.part)); assert.ok(parts('ring').has('lock') && parts('ring').has('lid')); assert.ok(!parts('flat').has('lid')); assert.ok(boltsOf(front('bolts')).some((b) => b.part === 'lock' && b.n === 20)); assert.equal(frontPinsAt(front('pins'))!.n, 20);
  assert.equal(oringsOf(HAND).length + 3, oringsOf(front('ring')).length, 'two round the lid, and one under the plug'); const wide = (k: FrontKind) => overall(front(k)).dia; assert.ok(wide('bolts') > wide('ring') && overall(front('flat')).length < overall(front('ring')).length);
});

test('through the design code, the scale and the sizes, and back to the dome without a trace', () => {
  for (const od of [40, 120, 200, 420, 900]) for (const mat of ['d6ac', 'carbon']) for (const base of [atSize(put(OPENING, 'caseMat', mat), od), newMotor(atSize(put(OPENING, 'caseMat', mat), od))]) for (const kind of FRONTS) {
    const d = put(base, 'front', kind); if (mat === 'carbon' && kind === 'flat') { assert.equal(d.front, undefined); assert.match(offered(choiceOf('front'), base).find((o) => o.option.v === 'flat')!.no!, /Fibres/); continue; }
    assert.deepEqual(put(d, 'front', 'dome'), base); assert.deepEqual(tidy(d), d); assert.deepEqual(readDesign(JSON.parse(JSON.stringify(d))), d); assert.ok(frontOf(d)!.holds >= frontOf(d)!.want * 0.998, `${od} ${mat} ${kind}`);
    for (const r of sizesOf('plug', d, true)) { assert.ok(readSize(d, r.key) >= r.min - 1e-6 && readSize(d, r.key) <= r.max + 1e-6, `${r.key} ${od}`); assert.deepEqual(writeSize(d, r.key, readSize(d, r.key)), d, `${r.key}: the size that is worked out is no size of the player's`); for (const v of [r.min, r.max]) { const e = writeSize(d, r.key, v); assert.deepEqual(readDesign(JSON.parse(JSON.stringify(e))), e); assert.ok(Number.isFinite(massOf(e, 1).dry) && headSpace(e)!.room > 0); } }
  }
  const d = writeSize(front('ring'), 'front.t', 30), big = scaled(d, 1.5); near(big.front!.t!, 45, 1e-9); near(frontOf(scaled(front('thread'), 1.2))!.t, 1.2 * of('thread').t, 0.01); assert.equal(frontOf(scaled(front('ring'), 1.5))!.flat, false, 'above 250 mm the usual lid is dished');
  for (const bad of [7, 'ring', [], { kind: 'glued' }, { kind: '__proto__' }, null, { kind: 'ring', t: 'x', ring: 'up' }]) { const e = readDesign({ ...OPENING, front: bad } as unknown)!; assert.ok(!e.front || JSON.stringify(e.front) === '{"kind":"ring"}'); }
  assert.equal(tidy({ ...OPENING, front: { kind: 'ring', n: 9, size: 4, lid: 'flat' } }).front!.n, undefined, 'a spring ring has no number of pins'); assert.ok(LATER.some((f) => f.key === 'front.t'));
});

test('contracts do not take them yet, and say so: the motor goes back to the dome of its rival, and a list tells why', () => {
  assert.equal(FRONTS_IN_ORDERS, false); assert.equal(idOf(toContract(HAND).design), idOf(toContract({ ...HAND, plug: {} }).design)); for (const d of [front('ring'), { ...HAND, plug: {} }]) { const { design, kept } = toContract(d); assert.ok(!design.front && !design.plug); assert.ok(kept.some((k) => /next version/.test(k))); }
  assert.equal(toContract(HAND).kept.some((k) => /next version/.test(k)), false); for (const key of ['front', 'plug']) for (const { option, no } of offered(choiceOf(key), OPENING, CONTRACT)) assert.equal(!!no, option.v !== choiceOf(key).now(OPENING)); assert.deepEqual(NEW_BENCH, { ...OPENING, plug: {} });
});

test('each front is the best at something somewhere, and none everywhere', () => {
  const kinds = ['dome', ...FRONTS] as const, sizes = [50, 100, 200, 300, 500], wins: Record<string, Set<string>> = {}, win = (what: string, k: string) => (wins[what] ??= new Set()).add(k);
  for (const D of sizes) for (const p of [7, 15]) {
    const k = D / 200, d0 = newMotor(scaled({ ...OPENING, wall: (1.5 * p * 200) / 2 / (1520 * 0.95) }, k)), all = kinds.map((kind) => { const d = kind === 'dome' ? d0 : tidy({ ...d0, front: { kind } }), m = massOf(d, 30 * k ** 3); return { kind, mass: m.dry, cost: costOf(d, m.parts, 30 * k ** 3, 120).total, length: overall(d).length, width: frontShape(d)?.wide ?? 100 }; }), lids = all.filter((a) => a.kind !== 'dome' && a.kind !== 'flat');
    const best = (list: typeof all, by: 'mass' | 'cost' | 'length' | 'width') => list.reduce((a, b) => (b[by] < a[by] ? b : a)).kind; for (const by of ['mass', 'cost', 'length', 'width'] as const) { win(by, best(all, by)); win(`lid, ${by}`, best(lids, by)); } win(`cheapest lid at ${D}`, best(lids, 'cost')); win('cheapest slim lid', best(lids.filter((a) => a.kind !== 'bolts'), 'cost'));
  }
  const has = (what: string, ...k: string[]) => assert.deepEqual([...wins[what]].sort(), [...k].sort(), what); has('mass', 'dome'); has('length', 'flat'); has('cost', 'dome', 'flat'); has('cheapest lid at 50', 'thread'); has('cheapest lid at 100', 'thread'); has('cheapest lid at 200', 'ring'); has('cheapest lid at 300', 'ring'); has('cheapest lid at 500', 'bolts'); has('lid, width', 'pins'); assert.ok(wins['lid, mass'].has('ring')); assert.ok(wins['cheapest slim lid'].has('pins'));
});

test('an open front lets two cores out at two ends, and the lining in from both', () => {
  const apart = setField(put(put(OPENING, 'port', 'star'), 'rear', 'slots'), 'rear.share', 0.3, true), lid = put(apart, 'front', 'ring'), a = coreOf(apart), b = coreOf(lid); if (a.apart) { assert.equal(a.days - b.days, 3); near(a.cost - b.cost, 450, 1e-9); } assert.ok(a.apart, 'a star in front and slots behind do not pass each other');
  assert.ok(FRONT.lining < 1); const m = massOf(lid, 30), i = (d: MotorDesign) => costOf(d, m.parts, 30).parts.insulation; assert.ok(i(lid) < i(apart)); assert.equal(coreOf(put(apart, 'front', 'flat')).days, a.days, 'a flat end is shut too');
});
