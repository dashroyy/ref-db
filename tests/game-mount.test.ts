// How the charge is held: bonded into the case, loose in a sleeve, or potted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OPENING, SANDBOX, burnBackOf, getField, idOf, rangeOf, readDesign, setField, setPort, toContract, tubeMass, LATER } from '../src/lib/game/contract.ts';
import { spaces } from '../src/lib/game/chamber.ts';
import { bondOf } from '../src/lib/game/heat.ts';
import { chargeChance, crackChance, basisOf, newCharge, opens, setMake } from '../src/lib/game/make.ts';
import { drawingOf, acrossOf } from '../src/lib/game/drawing.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { mountPart, mountSays, roomLost } from '../src/lib/game/mountwords.ts';
import { HOLD, MOUNTS, badOf, easedOf, stuffVolume } from '../src/lib/game/mount.ts';
import { fire, freeSpace, grainOd, liningOd, metalOf, type MotorDesign } from '../src/lib/game/motor.ts';
import { choiceOf, offered, sizesOf } from '../src/lib/game/options.ts';
import { solidsOf, spaceOf, volumeOfPiece } from '../src/lib/game/outline.ts';
import { stepsOf } from '../src/lib/game/plan.ts';
import { sheetOf } from '../src/lib/game/sheet.ts';
import { at200 } from '../src/lib/game/size.ts';
import { printSet } from '../src/game/print.ts';
import { CONTRACT, review } from '../src/lib/game/contract.ts';

const C = choiceOf('mount'), WAYS = ['loose', 'potted'] as const, has = (d: MotorDesign, v: string) => C.set(d, v), near = (a: number, b: number, rel = 1e-9) => assert.ok(Math.abs(a - b) <= rel * Math.max(1, Math.abs(a), Math.abs(b)), `${a} and ${b}`);
const big = setField(OPENING, 'caseOd', 320, true, true); const ENDS = [40, 70, 1000].map((D) => setField(SANDBOX, 'caseOd', D, true, true)); // the ends of the sandbox

test('a charge that is bonded in has nothing round it, and its design says nothing of it', () => {
  for (const d of [SANDBOX, OPENING, big]) { assert.equal(C.now(d), 'bonded'); assert.equal(grainOd(d), liningOd(d)); assert.ok(!('mount' in d) && !('mount' in has(has(d, 'loose'), 'bonded')) && !('mount' in readDesign(d)!)); assert.equal(idOf(has(has(d, 'potted'), 'bonded')), idOf(d)); }
});

test('the sleeve and its gap, or the filler, take their room from the charge, in every size of motor', () => {
  for (const d0 of [SANDBOX, OPENING, big, setField(SANDBOX, 'caseOd', 110, true, true), ...ENDS]) for (const v of WAYS) {
    const d = has(d0, v), m = d.mount!, around = m.kind === 'loose' ? m.sleeve + m.gap : m.fill, k = d.caseOd / 200; near(liningOd(d) - grainOd(d), 2 * around); near(liningOd(d), liningOd(d0)); const e = at200(d); near(grainOd(d), grainOd(e) * k);
    const from = MOUNTS[v] as unknown as Record<string, number>; for (const [key, x] of Object.entries(m)) if (key !== 'kind') assert.ok(Math.abs(x - from[key] * k) < 0.06, `${key} ${x}`);
    // what is drawn is what is weighed, and it fills the ring
    const all = solidsOf(d).filter((s) => s.part === 'grid'), ring = all.filter((s) => s.stuff !== 'grid').reduce((s, q) => s + volumeOfPiece(q), 0) * k ** 3; near(ring, stuffVolume(d, liningOd(d)), 1e-6); for (const s of all) for (const [, r] of s.outline) assert.ok(r <= liningOd(e) / 2 + 1e-9 && r >= grainOd(e) / 2 - 7.01);
    const bb = burnBackOf(d), mass = massOf(d, 30).parts; assert.ok(mass.grid > 0 && mass.insulation === massOf(d0, 30).parts.insulation); near(tubeMass(d, 0).liner, tubeMass(d0, 0).liner); assert.ok(bb.propVolume < burnBackOf(d0).propVolume);
  }
});

test('the free room of the chamber counts the gap, as the picture and the record do', () => {
  for (const d0 of [SANDBOX, OPENING]) for (const v of WAYS) { const d = has(d0, v), bb = burnBackOf(d), gap = d.mount!.kind === 'loose' ? Math.PI * (liningOd(d) - d.mount!.gap) * d.mount!.gap * d.grainLength : 0; near(freeSpace(d, bb), spaces(spaceOf(d), bb.portArea0).reduce((s, [l, A]) => s + l * A, 0) + gap, 2e-3); }
});

test('sizes are held, read back from a link, and follow the diameter; what goes with a choice goes with it', () => {
  for (const v of WAYS) {
    const d = has(OPENING, v), keys = sizesOf('charge', d, true).map((r) => r.key).filter((k) => k.startsWith('mount.')); assert.deepEqual(keys, v === 'loose' ? ['mount.sleeve', 'mount.gap'] : ['mount.fill']); assert.deepEqual(C.options.find((o) => o.v === v)!.sizes, keys);
    for (const key of keys) { const [lo, hi] = rangeOf(LATER.find((f) => f.key === key)!, d); for (const [x, y] of [[-5, lo], [999, hi], [2.34, 2.3]]) assert.equal(getField(setField(d, key, x, true), key), y, key); }
    for (const e of [d, setField(d, keys[0], 3.3, true), has(big, v)]) assert.deepEqual(readDesign(JSON.parse(JSON.stringify(e))), e); assert.deepEqual(readDesign({ ...d, mount: { kind: v } }), d);
    assert.deepEqual(setField(d, 'caseOd', 320, true, true).mount, has(big, v).mount); assert.equal(toContract(d).design.mount?.kind, v); assert.deepEqual(C.set(d, v), d);
    assert.ok(!setPort(d, 'sticks').mount && !setPort(d, 'rod').mount && setPort(d, 'end').mount && setPort(d, 'drawn').mount);
  }
  for (const bad of [7, 'loose', [], { kind: 'glued' }, { kind: '__proto__' }, null]) assert.ok(!readDesign({ ...OPENING, mount: bad })!.mount); assert.deepEqual(readDesign({ ...OPENING, mount: { kind: 'loose', sleeve: NaN, gap: '9' } })!.mount, has(OPENING, 'loose').mount);
});

test('two thicknesses of insulation and a charge that is put in whole exclude each other, and each says why', () => {
  const two: MotorDesign = readDesign({ ...SANDBOX, ends: 2, segments: 2, hotInsulation: 9 })!; assert.ok(two.hotInsulation); for (const { option, no } of offered(C, two)) assert.equal(!!no, option.v !== 'bonded');
  const d = has({ ...SANDBOX, ends: 2, segments: 2 }, 'potted'), zones = choiceOf('zones'); assert.match(offered(zones, d).find((q) => q.option.v === 'two')!.no!, /put in whole/); assert.ok(!readDesign({ ...d, hotInsulation: 9 })!.hotInsulation && readDesign({ ...d, hotInsulation: 9 })!.mount);
});

test('the wall warms sooner behind a gap with gas in it, and later behind a filler', () => {
  for (const d0 of [SANDBOX, OPENING]) {
    const at = (d: MotorDesign) => { const f = fire(d, { tempC: 60, holds: true }, burnBackOf(d)); return bondOf(d, f, metalOf(d).heat); }, b = at(d0), l = at(has(d0, 'loose')), p = at(has(d0, 'potted')); assert.ok(l.tube.peak > b.tube.peak + 2 && p.tube.peak < b.tube.peak - 5, `${l.tube.peak} ${b.tube.peak} ${p.tube.peak}`); near(l.ends.peak, b.ends.peak, 0.05); assert.ok(l.tube.worn < 0.2 && p.tube.char >= 0);
  }
});

test('the shop makes such a charge beside the case: fewer days, for more money', () => {
  for (const d0 of [SANDBOX, OPENING]) {
    const of = (d: MotorDesign) => planOf(d, burnBackOf(d), termsOf(120)), b = of(d0); assert.ok(!b.slots.some((s) => s.key === 'load'));
    for (const v of WAYS) { const d = has(d0, v), p = of(d), step = (k: string) => p.slots.find((s) => s.key === k)!; assert.ok(p.days < b.days - 3 && p.cost > b.cost, `${v} ${p.days} ${b.days} ${p.cost} ${b.cost}`); assert.ok(step('cast').start < step('line').end && step('load').start >= Math.max(step('line').end, step('cast').end) - 1e-9 && step('fit').start >= step('load').end - 1e-9); }
    for (const s of stepsOf(setMake(has(d0, 'loose'), { charge: 'xray' }), 120)) if (s.key === 'load') assert.deepEqual(s.after, ['line', 'chargeLook']);
  }
  const cheap = (gap: number) => planOf(setField(has(SANDBOX, 'loose'), 'mount.gap', gap, true), burnBackOf(SANDBOX), termsOf(12)).cost; assert.ok(cheap(0.5) > cheap(1) && cheap(1) > cheap(3));
});

test('such a charge cracks less in the cold and is easier to look at, but a thin sleeve or filler lets go more often', () => {
  const b0 = basisOf(SANDBOX, burnBackOf(SANDBOX), -40, 60, 200), loose = has(SANDBOX, 'loose'), potted = has(SANDBOX, 'potted'), b = (d: MotorDesign) => basisOf(d, burnBackOf(d), -40, 60, 200); assert.equal(easedOf(SANDBOX), 1); assert.equal(badOf(SANDBOX), 1); near(badOf(loose), 1); near(badOf(potted), 1);
  assert.ok(crackChance(loose, b(loose)) === 0.04 && crackChance(potted, b(potted)) < crackChance(SANDBOX, b0)); const f = { kind: 'crack' as const, count: 1, share: 0.5, depth: 5, arc: 0, u: { bore: 0, xray: 0 } }; assert.ok(chargeChance('xray', loose, f).xray > chargeChance('xray', SANDBOX, f).xray); assert.equal(chargeChance('bore', loose, f).bore, chargeChance('bore', SANDBOX, f).bore);
  const deep = { ...f, depth: 0.9 * b0.bb.web }; assert.ok(opens(SANDBOX, b0, deep, -40) && !opens(loose, b(loose), deep, -40) && opens(loose, b(loose), { ...f, kind: 'unbond' }, -40));
  const bad = (d: MotorDesign) => { const q = b(d); let n = 0; for (let i = 0; i < 4000; i++) if (newCharge(d, q, 7, i, 0)?.kind === 'unbond') n++; return n / 4000; }, thin = setField(loose, 'mount.sleeve', 1, true), thick = setField(potted, 'mount.fill', 8, true); near(bad(SANDBOX), 0.03, 0.02); assert.ok(bad(thin) > 1.3 * bad(loose) && bad(thick) < 0.6 * bad(potted) && badOf(thin) > 1); assert.ok(HOLD.still < 0.1 && HOLD.cover < 1);
});

test('what the game says of it follows from its sizes', () => {
  for (const d0 of [SANDBOX, OPENING, big, setField(SANDBOX, 'caseOd', 110, true, true), ...ENDS]) for (const v of WAYS) {
    const d = has(d0, v), k = d.caseOd / 200; near(roomLost(d), 1 - (grainOd(d) / liningOd(d)) ** 2); const { rows } = mountPart(d, 1.5), say = mountSays(d, -40, 60), said = [say.value, say.say, ...say.how, ...rows.flat()].join(' '); assert.doesNotMatch(said, /NaN|undefined|Infinity/); assert.ok(said.includes(`${(100 * roomLost(d)).toFixed(1)}%`) && said.includes('1.50 kg'));
    if (v === 'potted') { assert.ok(!say.close); continue; }
    // propellant grows by 100 millionths for each degree, and the case takes its own share of that back: the gap is widest in the cold and gone when it was too narrow for the heat
    for (const gap of [0.2, 0.5, 1, 4]) { const e = setField(d, 'mount.gap', gap * k, true), q = mountSays(e, -40, 60), at = [...q.how[0].matchAll(/([\d.]+) mm/g)].map((x) => +x[1]); assert.equal(at.length, 3); assert.ok(at[0] > at[1] && at[1] > at[2] && at[0] - at[1] < 0.5 * k, q.how[0]); assert.equal(/closes/.test(q.say), at[2] === 0, q.say); if (at[2] === 0) assert.ok(q.close); if (gap === 4) assert.ok(!q.close); }
  }
});

test('the drawing, the data sheet and the model to print know the sleeve and the filler', () => {
  for (const d0 of [SANDBOX, big]) for (const v of WAYS) {
    const d = has(d0, v), bb = burnBackOf(d), q = drawingOf(d); assert.ok(q.items.includes(10) && !drawingOf(d0).items.includes(10)); assert.notEqual(acrossOf(d, q.cuts[0].x, q.scale).svg, acrossOf(d0, q.cuts[0].x, q.scale).svg);
    const s = sheetOf({ d, bb, order: CONTRACT, sandbox: true, review: review(d, bb, CONTRACT), called: false }), item = s.items.find((i) => i.key === 'grid')!, all = s.items.reduce((n, i) => n + i.kg, 0); assert.ok(item.kg > 0 && item.no === 10 && (v === 'loose' ? /[Ss]leeve/ : /[Ff]iller/).test(item.name), item.name); near(all, massOf(d, fire(d, { tempC: 20, holds: true }, bb).propMass).total, 1e-3); assert.ok(!JSON.stringify(sheetOf({ d: d0, bb: burnBackOf(d0), order: CONTRACT, sandbox: true, review: null, called: false })).includes('leeve'));
    const m = printSet(d); assert.ok(m.parts.length && !m.parts.some((x) => x.key === 'grid') && m.notes.some((n) => (v === 'loose' ? /sleeve/ : /filler/).test(n)), m.notes.join(' '));
  }
});
