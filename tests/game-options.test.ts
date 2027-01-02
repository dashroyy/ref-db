import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { thrustCoefficient } from '../src/lib/nozzle.ts';
import { portOutline, soundPort, type Port } from '../src/lib/grain.ts';
import { CONTRACT, FIELDS, LATER, PORTS, SANDBOX, burnBackOf, choose, fieldsOf, getField, idOf, linesOf, randomDesign, rangeOf, readDesign, rearPort, review, setField, setPort, tidy, toContract, twoLevels, type Order } from '../src/lib/game/contract.ts';
import { bondOf } from '../src/lib/game/heat.ts';
import { linkOf, readLink, sameDesign, sameMotor } from '../src/lib/game/link.ts';
import { basisOf, robustness, type ChargeLook } from '../src/lib/game/make.ts';
import { caseRi, exitLoss, fire, grainOd, isPlain, metalOf, portToThroat, propOf, type Firing, type Frame, type MotorDesign } from '../src/lib/game/motor.ts';
import { burnBackFor } from '../src/lib/game/motor.ts';
import { exitMax } from '../src/lib/game/nozzlepath.ts';
import { CHOICES, PART_NAMES, choiceOf, choicesOf, goodMotor, offered, optionOf, randomMotor, sizesOf, wordless, wordsOf, writeSize, type Part } from '../src/lib/game/options.ts';
import { GENERATOR, makeOrder } from '../src/lib/game/orders.ts';
import { mainWeb, onTheStand } from '../src/lib/game/record.ts';
import { resultsOf, whatIf } from '../src/lib/game/results.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { scaled } from '../src/lib/game/size.ts';
import { motorSvg, numbers, section, sketch, trace } from '../src/lib/game/sketch.ts';
import { CASE_METALS, INSERTS } from '../src/lib/game/stock.ts';
import { factsOf, linesFor, sizeWall, swap } from '../src/lib/game/swap.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';
import { WORDS, minus, wordFor } from '../src/lib/game/words.ts';

const lcg = (k: number) => () => (k = (Math.imul(k, 1664525) + 1013904223) >>> 0) / 2 ** 32, J = JSON.stringify, again = (d: unknown) => readDesign(JSON.parse(J(d))), digest = (s: string[]) => createHash('sha256').update(s.join('\n')).digest('hex').slice(0, 16);
const finite = (v: unknown): boolean => (typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).every(finite) : true), near = (a: number, b: number, share: number, say = '') => assert.ok(Math.abs(a / b - 1) <= share, `${say} ${a} and ${b}`);
const put = (d: MotorDesign, o: Record<string, string>) => Object.entries(o).reduce((e, [k, v]) => choiceOf(k).set(e, v), d), round = put(SANDBOX, { port: 'circular' }), slotted = put(round, { rear: 'slots' });
/** One motor with each of the choices that came later. */
const NEW: Record<string, MotorDesign> = { wide: put(SANDBOX, { tips: 'wide' }), end: put(SANDBOX, { port: 'end' }), slots: slotted, star: put(round, { rear: 'star' }), bore: put(round, { rear: 'circular' }), grooves: put(round, { grooves: 'cut' }), draft: put(SANDBOX, { draft: 'taper' }), two: put(slotted, { zones: 'two' }), four: put(SANDBOX, { nozzles: '4' }), bell: put(SANDBOX, { contour: 'bell' }), inside: put(SANDBOX, { seat: 'inside' }), tube: put(SANDBOX, { seat: 'tube' }), pins: put(SANDBOX, { joint: 'pins' }) };

test('designs from before the choices read as they did, byte for byte', () => {
  // the digest was taken with the code before the table of choices, over the same 3000 designs. That code cut a diameter to 80 to 400 mm. The sandbox now goes further, so the cut is made here
  const r = lcg(7), out: string[] = []; for (let i = 0; i < 3000; i++) {
    const d = randomDesign(r), x = JSON.parse(J(d)); out.push(J(d)); if (i % 2) { x.segments = 1 + Math.floor(5 * r()); x.ends = Math.floor(3 * r()); } if (i % 3 === 0) x.name = 'Ab c';
    for (const q of ['wall', 'throatD', 'insulation', 'grainLength', 'caseOd', 'exitD']) if (r() < 0.2) x[q] *= 0.2 + 3 * r(); x.caseOd = Math.min(400, Math.max(80, x.caseOd)); if (r() < 0.2) x.burn = { r7: 3 + 9 * r(), n: r() }; if (r() < 0.2) x.make = { route: 'weld', look: 'rt', proof: 1.1, charge: 'none' }; out.push(J(readDesign(x)));
  } assert.equal(digest(out), 'a586c39238f3dca1');
  for (const p of ['star', 'circular', 'slots'] as const) { const d = setPort(SANDBOX, p); assert.ok(isPlain(d)); assert.deepEqual(fieldsOf(d, true), [...FIELDS.filter((f) => !f.port || f.port === p), ...LATER.filter((f) => f.key === 'aftInsulation' || f.key === 'insertT')]); } // the thickness of the insert and that of the insulation at the nozzle end came with version 7, and every motor has them
});

// version 5 had 04fdece1e0aaa129 (this test was skipped then). Version 6 moves 2 of the 24: the rival of 2-000p4 has a wall of 2.35 mm for 2.3, and that of 2-000pd, an end burner, a charge of 265 mm for 270 with a limit of 30.5 s for 31.1. No order of these comes from another draw.
// The words of an order are not in the digest since December 2026, when they were written anew.
// Version 7 (the throat waits until its surface is hot) moves all 24: 7 only in the bid or the sizes of the rival, 15 in a line too (the wear line of 8 of them to 1 to 2.5%, the others by a step of rounding), and 1-000p3 and 2-000pd come from another draw
// The spare for heat of every kind of rival and the steadier sample of the plan (still version 7, before it was live) moved it from 6a14cc63401afbad: 7 orders have other lines, 3 only another rival, 11 only the loss of the bid and what follows from it, and 3 stayed
// Version 8 (ten times the motors, the site's hot strengths and prices, the heat of bare and painted cases, and a rival that loses fewer than one motor in a hundred to heat) moves all 24 from f2e46bc423b6aa08. Compared one by one before this was pinned: 9 come from another draw, 5 have a line that rounding moved, 10 only another rival or bid
// Version 9 (the limit for the ring at the nozzle end, and more routes for some cases) moves it from a8b997383858156e. Compared one by one: 4 come from another draw or have another rival from top to bottom, 6 have a rival that is made by another route, 9 only have the new limit, and 5 (the first motors and the slow burners, which have no such limit) are the same to the last digit
test('the orders and their rivals stay as they are while the generator does', () => {
  // one digest for each version. It was skipped for every version but the one it was taken for, and so it went quiet when the version went up: now an unknown version fails
  const PINNED: Record<number, string> = { 9: '257d1d0a85b3c795' }, want = PINNED[GENERATOR]; assert.ok(want, `pin the digest of this version: GENERATOR is ${GENERATOR}, and only ${Object.keys(PINNED).join(', ')} has one`);
  const text = (v: unknown) => J(v, (_, q) => (typeof q === 'number' ? +q.toPrecision(8) : q)); assert.equal(digest(Array.from({ length: 24 }, (_, i) => { const { title, text: said, why, ...numbers } = makeOrder((1 + (i % 3)) as 1, 900 + i); assert.ok(title && said.length && why); return text(numbers); })), want);
});

test('junk gives a design that can be drawn and fired, or none, and never a hole', () => {
  const r = lcg(3), JUNK: unknown[] = [null, undefined, NaN, Infinity, -1, 0, 1e9, 1e-9, '7', 'x', true, [], {}, [3], { kind: 'end' }, { kind: 'wheel', spokes: 5 }, { kind: 'star' }, { n: 1e9 }, { n: -3, width: 'a', d: NaN }, { share: 9, port: { kind: 'slots', slots: 1e6, slotD: -5 } }, { share: 0.3, port: { kind: 'end' } }, 3.7], keys = [...Object.keys(NEW.two), 'rear', 'grooves', 'draft', 'hotInsulation', 'nozzles', 'contour', 'submerged', 'tubeL', 'tubeA', 'pins', 'joint', 'make', 'segments', 'ends', '__proto__', 'more'];
  let good = 0; for (let i = 0; i < 600; i++) {
    const x = JSON.parse(J(randomMotor(r))) as Record<string, unknown>, port = x.port as Record<string, unknown>; for (let j = 0; j < 1 + 5 * r(); j++) x[keys[Math.floor(r() * keys.length)]] = JUNK[Math.floor(r() * JUNK.length)]; if (r() < 0.3 && x.port === port) for (const k of Object.keys(port)) if (k !== 'kind' && r() < 0.5) port[k] = JUNK[Math.floor(r() * JUNK.length)];
    const d = readDesign(x); if (!d) { assert.ok(!['star', 'circular', 'slots', 'end'].includes((x.port as { kind: string })?.kind), J(x)); continue; } good++; assert.ok(finite(d), J(d)); assert.equal(idOf(again(d)!), idOf(d));
    for (const f of fieldsOf(d, true)) { const [lo, hi] = rangeOf(f, d), v = getField(d, f.key); assert.ok(lo <= hi && Number.isFinite(v), `${f.key} ${v} ${J(d)}`); if (f.has) assert.ok(v >= lo - 0.26 && v <= hi + 0.26, `${f.key} ${v} in ${lo} to ${hi}: ${J(d)}`); }
    if (good % 12 === 0) { const f = fire(d, { tempC: 20, holds: true }, burnBackOf(d, 160, 32)); assert.ok(f.peak > 0 && f.impulse > 0 && Number.isFinite(f.impulse), J(d)); }
  } assert.ok(good > 300, `${good}`);
  for (const v of [null, 3, {}, [], { port: { kind: 'wheel' } }, { port: { kind: '__proto__' } }]) assert.equal(readDesign(v), null); assert.ok(!('pins' in readDesign({ port: { kind: 'star' }, pins: { n: 9 } })!)); assert.equal(readDesign({ port: { kind: 'star' }, nozzles: 5 })!.nozzles, undefined);
});

test('every option comes through a link as it was, and the plain one takes its field away', () => {
  const r = lcg(11); let seen = 0; for (let i = 0; i < 160; i++) { let d = randomMotor(r); if (i % 4 === 0) d = setField(d, 'caseOd', [80, 200, 400][(i / 4) % 3], true); assert.equal(idOf(again(d)!), idOf(d));
    for (const part of Object.keys(PART_NAMES) as Part[]) for (const c of choicesOf(part, d)) for (const { option: o, no } of offered(c, d, { ...CONTRACT, extra: [{ key: 'tail', limit: 1 }] })) { if (no) continue; const e = c.set(d, o.v); assert.equal(c.now(e), o.v, `${c.key} ${o.v} ${J(d)}`); assert.equal(idOf(again(e)!), idOf(e), `${c.key} ${o.v}`); seen++; } } assert.ok(seen > 5000);
  for (const c of CHOICES) for (const o of c.options) { const d = c.set(c.key === 'zones' || c.key === 'grooves' || c.key === 'rear' ? (c.key === 'zones' ? slotted : round) : SANDBOX, o.v), q = readLink(linkOf(d))!; assert.ok(sameDesign(q, d), `${c.key} ${o.v}`); assert.ok(sameMotor(q, { ...d, name: 'Other' }) && sameMotor({ ...q, paint: 'white' }, { ...d, name: 'Other', paint: 'red' }) && !sameMotor(q, { ...d, paint: 'red' }) /* paint cools a case, its colour does not count */ && !sameDesign(q, { ...d, name: 'Other' })); assert.equal(c.set(d, o.v), d); assert.equal(c.set(d, 'nothing'), d); }
  const back: [string, string, MotorDesign, string[]][] = [['tips', 'sharp', NEW.wide, []], ['rear', 'same', NEW.slots, ['rear']], ['zones', 'one', NEW.two, ['hotInsulation']], ['grooves', 'none', NEW.grooves, ['grooves']], ['draft', 'straight', NEW.draft, ['draft']], ['nozzles', '1', NEW.four, ['nozzles']], ['seat', 'behind', NEW.inside, ['submerged']], ['seat', 'behind', NEW.tube, ['tubeL', 'tubeA']], ['contour', 'cone', NEW.bell, ['contour']], ['joint', 'flange', NEW.pins, ['pins']]];
  for (const [key, v, d, gone] of back) { assert.ok(gone.every((k) => k in d), key); const e = choiceOf(key).set(d, v); for (const k of gone) assert.ok(!(k in e), k); if (key === 'tips') assert.deepEqual(Object.keys(e.port).sort(), ['kind', 'points', 'tipD', 'valleyD']); }
  assert.ok(sameDesign(choiceOf('contour').set(NEW.bell, 'cone'), SANDBOX)); assert.ok(sameMotor(JSON.parse(J(Object.fromEntries(Object.entries(NEW.pins).reverse()))), NEW.pins)); // the order in which the choices were made does not count
});

test('choices that exclude each other', () => {
  const both = (o: object, d: MotorDesign = round) => again({ ...d, ...o })!, end = both({ ...NEW.two, port: { kind: 'end' }, draft: 2, grooves: NEW.grooves.grooves, segments: 3, ends: 2 }); for (const k of ['rear', 'grooves', 'draft', 'hotInsulation', 'segments', 'ends']) assert.ok(!(k in end), k); assert.deepEqual(end.port, { kind: 'end' });
  const rear = both({ rear: NEW.slots.rear, grooves: NEW.grooves.grooves, segments: 3 }); assert.ok(rear.rear && !rear.grooves && (rear.segments ?? 1) === 1); const cut = both({ grooves: NEW.grooves.grooves, segments: 3 }); assert.ok(cut.grooves && (cut.segments ?? 1) === 1); assert.ok(!both({ grooves: NEW.grooves.grooves }, SANDBOX).grooves);
  assert.ok(!both({ draft: 2, segments: 2 }).draft && !both({ hotInsulation: 8 }).hotInsulation && both({ hotInsulation: 8, segments: 2 }).hotInsulation); const four = both({ nozzles: 4, submerged: 0.2, tubeL: 1, tubeA: 3 }); assert.ok(four.nozzles && !four.submerged && !four.tubeL && !('tubeA' in four)); const deep = both({ submerged: 0.2, tubeL: 1 }); assert.ok(deep.submerged && !deep.tubeL);
  assert.equal(both({ rear: { share: 0.3, port: { kind: 'star', points: 9, tipD: 150, valleyD: 80 } } }, SANDBOX).rear!.port.kind, 'star'); const n = both({ rear: { share: 0.3, port: { ...PORTS.slots, slots: 9 } } }, SANDBOX); assert.equal((n.rear!.port as { slots: number }).slots, (n.port as { points: number }).points); assert.ok(!fieldsOf(n, true).some((f) => f.key === 'rear.slots')); const seven = setField(n, 'points', 7, true); assert.equal((seven.rear!.port as { slots: number }).slots, 7);
  assert.ok(!fieldsOf(NEW.bell, true).some((f) => f.key === 'coneDeg') && !fieldsOf(NEW.slots, true).some((f) => f.key === 'segments')); for (const q of [2, 3, 4, 6]) { const d = setField({ ...SANDBOX, nozzles: q }, 'exitD', 999, true); assert.ok(d.exitD <= exitMax(d) && d.exitD > exitMax(d) - 0.2); }
  assert.equal(setField(NEW.two, 'insulation', 9.8, true).hotInsulation! >= 9.8, true); assert.ok(getField(setField(NEW.two, 'hotInsulation', 0, true), 'hotInsulation') >= NEW.two.insulation);
  // why not, in words, and only where the option cannot be had
  const no = (c: string, v: string, d: MotorDesign) => offered(choiceOf(c), d).find((q) => q.option.v === v)!.no; assert.match(no('zones', 'two', SANDBOX)!, /No place is bare early/); assert.equal(no('zones', 'two', slotted), null); assert.match(no('grooves', 'cut', SANDBOX)!, /round bore/); assert.match(no('rear', 'slots', setField(round, 'segments', 3, true))!, /3 segments/); assert.match(no('draft', 'taper', setField(round, 'segments', 2, true))!, /without it/); assert.match(no('seat', 'inside', NEW.four)!, /one nozzle/); assert.match(no('nozzles', '6', setField(setField(SANDBOX, 'exitD', 190, true), 'throatD', 68, true)) ?? 'fits', /fits|Make the throat smaller/);
  assert.ok(!offered(choiceOf('seat'), SANDBOX).some((q) => q.option.v === 'tube')); assert.ok(offered(choiceOf('seat'), NEW.tube).some((q) => q.option.v === 'tube')); assert.ok(offered(choiceOf('seat'), SANDBOX, { ...CONTRACT, extra: [{ key: 'tail', limit: 100 }] }).some((q) => q.option.v === 'tube'));
});

test('another size and back again', () => {
  const same = (a: unknown, b: unknown): void => { if (typeof a === 'number') near(a, b as number, 1e-9); else if (a && typeof a === 'object') { assert.deepEqual(Object.keys(a).sort(), Object.keys(b as object).sort()); for (const [k, v] of Object.entries(a)) same(v, (b as Record<string, unknown>)[k]); } else assert.equal(a, b); };
  for (const d of [...Object.values(NEW), SANDBOX, { ...NEW.wide, rear: { share: 0.3, port: { ...rearPort(NEW.wide, 'star'), open: 0.3, fillet: 5 } } } as MotorDesign]) { const half = scaled(d, 0.5); assert.equal(half.caseOd, 100); same(scaled(half, 2), d); assert.equal(half.rear?.share, d.rear?.share); assert.equal(half.grooves?.n, d.grooves?.n); assert.equal((half.port as { open?: number }).open, (d.port as { open?: number }).open); assert.equal(half.contour, d.contour); assert.equal(half.submerged, d.submerged); }
  // in the game the sizes go in whole steps, so there a motor comes back to within a step
  for (const [k, d] of Object.entries(NEW)) { const e = setField(setField(d, 'caseOd', 400, true, true), 'caseOd', 200, true, true); assert.equal(idOf(again(e)!), idOf(e), k); for (const f of fieldsOf(d, true)) if (!['grainLength', 'throatD', 'exitD', 'pins.size'].includes(f.key)) assert.ok(Math.abs(getField(e, f.key) - getField(d, f.key)) <= f.step + 1e-9, `${k} ${f.key} ${getField(d, f.key)} ${getField(e, f.key)}`); }
  const c = toContract({ ...setField(NEW.two, 'caseOd', 260, true, true) }, CONTRACT).design; assert.equal(c.caseOd, CONTRACT.od); assert.ok(c.rear && c.hotInsulation); assert.equal(idOf(again(c)!), idOf(c));
});

test('a charge whose shape changes fires the same, whoever has looked at it before', () => {
  // the orders look at a rival with the quick march. A player who then sends in the same motor must not be given that one: its peak is lower, and it loses fewer motors
  for (const [i, k] of (['two', 'slots', 'grooves', 'draft'] as const).entries()) { const d = { ...NEW[k], grainLength: NEW[k].grainLength - 3 - i }, quick = burnBackOf(d, 40), full = burnBackOf(d); assert.notEqual(full, quick, k); assert.ok(full.steps.length > 1.5 * quick.steps.length, k); assert.deepEqual(full, burnBackFor(d, 160, 240), k); assert.equal(burnBackOf(d, 40), quick, k); assert.equal(burnBackOf(d), full, k); }
});

test('motors that differ in their charge do not share a burn-back, and those that do not share it', () => {
  const all = [round, SANDBOX, ...['wide', 'end', 'slots', 'star', 'bore', 'grooves', 'draft', 'two'].map((k) => NEW[k])], bb = all.map((d) => burnBackOf(d, 160, 32)); assert.equal(new Set(bb).size, all.length); near(bb[4].steps[0].burnArea, bb[4].steps[0].burnArea, 0); assert.ok(bb[4].steps[0].burnArea > 1.2 * bb[0].steps[0].burnArea);
  const d = NEW.slots, one = burnBackOf(d, 160, 32); for (const e of [{ ...d, name: 'X' }, choose(d, 'insert', 'cc'), { ...d, exitD: d.exitD + 1 }, { ...d, contour: 0.8 }]) assert.equal(burnBackOf(e, 160, 32), one); assert.notEqual(burnBackOf(d), one); assert.equal(burnBackOf(d), burnBackOf({ ...d }, 160)); // the picture of a plain charge has a fineness, the march of another one has steps
  assert.notEqual(burnBackOf({ ...d, rear: { ...d.rear!, share: 0.26 } }, 160, 32), one); near(burnBackOf(d).propVolume, one.propVolume, 2e-3);
});

test('an end burner that gets longer keeps its pressure', () => {
  const d = put(NEW.end, { insert: 'tungsten' }), of = (wear: number) => [100, 200, 300, 400, 500].map((L) => { const e = setField(d, 'grainLength', L, true, true); assert.equal(e.throatD, d.throatD); assert.equal(e.exitD, d.exitD); assert.equal(e.grainLength, L); return fire(e, { tempC: 20, holds: true, wear }, burnBackOf(e, 160, 32)).peak; }), peaks = of(1), drawn = of(0); for (const p of [peaks, drawn]) assert.ok(Math.max(...p) / Math.min(...p) < 1.1, `${p}`); near(drawn[2], 7, 0.12, 'the throat as drawn'); const more = peaks.map((p, i) => p / drawn[i]); assert.ok(more[0] > 1.08 && more.slice(1).every((v) => v > more[0] && v < 1.35) && Math.max(...more.slice(1)) - Math.min(...more.slice(1)) < 0.005, `a layer freezes in this small, cool throat. It still grows after 100 mm of charge, and from 200 mm on it is as thick as it gets: ${more}`);
  const wide = setField(d, 'caseOd', 300, true, true); near(wide.throatD / d.throatD, 1.5, 0.01); const back = setPort(d, 'star'); assert.ok(back.throatD > 34 && back.grainLength === d.grainLength); near(fire(back, { tempC: 20, holds: true }, burnBackOf(back)).peak, 7, 0.2);
});

test('any wide star can be drawn once it is read, and reading it twice changes nothing', () => {
  const r = lcg(5); for (let i = 0; i < 4000; i++) {
    const caseOd = [80, 200, 400][i % 3], k = caseOd / 200, d = readDesign({ caseOd, port: { kind: 'star', points: 3 + Math.floor(10 * r()), tipD: (40 + 140 * r()) * k, valleyD: (20 + 130 * r()) * k, open: 0.7 * r(), fillet: 10 * r() * k } })!, p = d.port as Extract<Port, { kind: 'star' }>; assert.equal(J(again(d)), J(d));
    assert.ok(p.tipD < grainOd(d) && p.valleyD < p.tipD && (p.open ?? 0) <= 0.6); const s = soundPort(p) as typeof p; assert.ok((s.open ?? 0) === (p.open ?? 0) && (s.fillet ?? 0) === (p.fillet ?? 0), J(p)); const o = portOutline(p, 2); assert.ok(o.every(([x, y]) => Number.isFinite(x + y) && Math.hypot(x, y) < caseRi(d)));
  } const e = setField(NEW.wide, 'points', 12, true); assert.equal(J(again(e)), J(e)); assert.ok(soundPort(e.port) && fire(e, { tempC: 20, holds: true }, burnBackOf(e)).peak > 0);
});

test('every option has its words, and a new piece of stock without them stops nothing', async () => {
  assert.deepEqual(wordless(), []); for (const c of CHOICES) { assert.ok(c.ask.endsWith('?') && c.label && PART_NAMES[c.part], c.key); assert.equal(new Set(c.options.map((o) => o.v)).size, c.options.length); for (const o of c.options) { assert.ok(o.why.length <= 70 && o.price.length <= 60, `${c.key} ${o.v} ${o.why.length} ${o.price.length}`); for (const s of [o.why, o.price]) assert.ok(/^\S.*\.$/.test(s) && minus(s) === s && !s.includes('--'), s); assert.ok(o.name.length <= 34, o.name); assert.ok((o.sizes ?? []).every((k) => [...FIELDS, ...LATER].some((f) => f.key === k)), o.v); } }
  for (const f of LATER) assert.ok(wordFor(f.label), f.label); for (const c of CHOICES) assert.ok(wordFor(c.label) || c.look === 'stock', c.label); for (const l of linesOf({ ...CONTRACT, extra: [{ key: 'boost', limit: 2 }, { key: 'sustain', limit: 1.4 }, { key: 'tail', limit: 200 }] })) assert.ok(wordFor(l.label), l.label); for (const k of ['Case where the flame is early', 'Pinned joint']) assert.ok(WORDS[k]);
  CASE_METALS.newsteel = { ...CASE_METALS.d6ac, name: 'New steel' }; INSERTS.newinsert = { ...INSERTS.graphite, name: 'New insert' }; try {
    const O = await import(`../src/lib/game/options.ts?${'fresh'}`) as typeof import('../src/lib/game/options.ts'); assert.deepEqual(O.wordless(), ['caseMat.newsteel', 'insert.newinsert']); const o = O.choiceOf('caseMat').options.find((q) => q.v === 'newsteel')!; assert.deepEqual([o.name, o.why, o.price], ['New steel', '', '']); assert.equal(O.choiceOf('caseMat').set(SANDBOX, 'newsteel').caseMat, 'newsteel');
  } finally { delete CASE_METALS.newsteel; delete INSERTS.newinsert; }
});

test('the measured report takes the loss of the jet from the shape of the cone', () => {
  for (const d of [NEW.bell, setField(NEW.bell, 'contour', 0.6, true), SANDBOX, setField(SANDBOX, 'coneDeg', 25, true)]) {
    const bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, bb), P = propOf(d), rep = onTheStand(d, f, bb).report; let a = 0, b = 0; for (const q of f.frames) { a += exitLoss(d, (d.exitD / q.throat) ** 2) * q.F; b += q.F; } const lambda = a / b; // as fire() has it, frame by frame
    const eps = (2 * d.exitD ** 2) / (rep.dPre.v ** 2 + rep.dPost.v ** 2), p = 5, ideal = (l: number) => thrustCoefficient(P.gamma, eps, p, 0.1013, l).cf; near(ideal(exitLoss(d, eps)), ideal(lambda), 1e-3, `${d.contour ?? d.coneDeg}`); if (d.contour === 0.6) assert.ok(Math.abs(lambda - exitLoss({ ...d, contour: undefined }, eps)) > 0.01);
    assert.ok(rep.etaF.v > 0.9 && rep.etaF.v < 1, `${rep.etaF.v}`);
  }
  const eta = [NEW.bell, setField(NEW.bell, 'contour', 0.6, true), setField(SANDBOX, 'coneDeg', 25, true)].map((d) => { const bb = burnBackOf(d); return onTheStand(d, fire(d, { tempC: 20, holds: true }, bb), bb).report.etaF.v; }); near(eta[1], eta[0], 1e-3); near(eta[2], eta[0], 3e-3); // the loss is in the ideal value, so what is left does not know the shape
});

test('two levels of thrust, from a trace', () => {
  const of = (F: number[]) => twoLevels({ frames: F.map((q, i) => ({ t: i / 100, F: q }) as Frame) } as Firing), flat = of(Array(400).fill(1000)); near(flat.boost, 1, 1e-9); near(flat.sustain, 1, 1e-9);
  const step = of([...Array(100).fill(3000), ...Array(700).fill(1000)]); near(step.boost, 3, 0.01); near(step.sustain, 1, 1e-9); near(step.first, 3000, 1e-9); const fade = of(Array.from({ length: 500 }, (_, i) => 3000 - 5 * i)); assert.ok(fade.boost > 1.4 && fade.sustain > 1.5); assert.ok(Number.isNaN(of([]).boost));
  const o: Order = { ...CONTRACT, extra: [{ key: 'boost', limit: 1.5 }, { key: 'sustain', limit: 1.7 }, { key: 'tail', limit: 180 }] }, get = (d: MotorDesign, k: string) => review(d, burnBackOf(d), o).checks.find((c) => c.key === k)!, b = buildTemplate(TEMPLATES.find((t) => t.key === 'boost')!); assert.ok(get(b, 'boost').pass && get(b, 'sustain').pass && !get(SANDBOX, 'boost').pass); assert.ok(!get(SANDBOX, 'tail').pass && get(NEW.tube, 'tail').pass); assert.equal(get(NEW.tube, 'tail').value, '200 mm');
});

test('the lines and the results name the new parts, without a hole in them', () => {
  for (const [k, d] of Object.entries(NEW)) {
    const bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, bb), rep = onTheStand(d, f, bb).report, rows = resultsOf({ d, f, bb, tempC: 20, dry: massOf(d, f.propMass).dry, report: rep }), row = (key: string) => rows.find((r) => r.key === key), r = review(d, bb); assert.equal(new Set(rows.map((q) => q.key)).size, rows.length); for (const q of rows) assert.ok(!/NaN|undefined|Infinity|null/.test(`${q.label}${q.value}${q.say}${q.how.join()}`), `${k} ${q.key} ${q.value} ${q.say}`); for (const c of r.checks) assert.ok(!Number.isNaN(c.is) && !/NaN|undefined|Infinity/.test(c.value + c.working.join()), `${k} ${c.key} ${c.value}`);
    assert.equal(!!row('levels'), !['end', 'wide', 'four', 'bell', 'inside', 'tube', 'pins'].includes(k), k); assert.equal(!!row('early'), k === 'two'); assert.equal(!!row('pins'), k === 'pins'); assert.equal(r.checks.find((c) => c.key === 'port')!.value === 'no port', k === 'end'); near(rep.web, mainWeb(bb), 1e-9); for (const c of whatIf(d)) assert.ok([c.peak, c.impulse, c.bond].every(Number.isFinite), `${k} ${c.key}`);
  }
  assert.equal(portToThroat(NEW.end, burnBackOf(NEW.end)), Infinity); assert.equal(mainWeb(burnBackOf(NEW.end)), NEW.end.grainLength);
});

test('a fair swap keeps the pressure of a port and the strength of a case', () => {
  const was = factsOf(SANDBOX); for (const c of CHOICES) for (const { option: o, no } of offered(c, SANDBOX)) { if (no || c.now(SANDBOX) === o.v) continue; const { design: d, said } = swap(SANDBOX, c, o.v, true, 32), f = factsOf(d, 32); assert.equal(idOf(again(d)!), idOf(d), o.v); if (said) assert.match(said, /^(Throat|Wall) [\d.]+ to [\d.]+ mm, .*\.$/); if (c.fit === 'pressure') near(f.peak, was.peak, 0.02, o.v); if (c.fit === 'strength') assert.ok(f.hold >= was.hold * 0.999 && f.hold < 1.12 * was.hold, `${o.v} ${f.hold}`); if (!c.fit) { assert.equal(said, null); assert.ok(sameDesign(d, c.set(SANDBOX, o.v))); } }
  assert.ok(sameDesign(swap(SANDBOX, choiceOf('caseMat'), 's4130', false).design, choose(SANDBOX, 'caseMat', 's4130'))); const flat = setField(SANDBOX, 'dome', 0.3, true), q = sizeWall(flat, 14); assert.ok(factsOf(q).hold >= 14 && factsOf(q).hold < 14.8); assert.ok(linesFor(SANDBOX, CONTRACT) === linesFor({ ...SANDBOX, name: 'A' }, CONTRACT));
});

test('what changed, in words', () => {
  assert.deepEqual(wordsOf(SANDBOX, SANDBOX), []); assert.deepEqual(wordsOf(SANDBOX, { ...SANDBOX, name: 'A' }), []); assert.deepEqual(wordsOf(SANDBOX, setField(SANDBOX, 'wall', 1.6, true)), ['Wall: 1.2 to 1.6 mm']); assert.deepEqual(wordsOf(slotted, NEW.two), ['One thickness or two: One thickness to Two thicknesses']); assert.deepEqual(wordsOf(SANDBOX, choose(SANDBOX, 'caseMat', 'cdv')), ['Case, material: D6AC steel to 15CDV6 steel']); assert.deepEqual(wordsOf(SANDBOX, put(SANDBOX, { propellant: 'd' })), ['Propellant: Propellant A to Propellant D']);
  const r = lcg(9); for (let i = 0; i < 200; i++) { const a = randomMotor(r), b = randomMotor(r); for (const s of wordsOf(a, b)) assert.ok(!/NaN|undefined/.test(s) && s.length < 130, s); for (const part of Object.keys(PART_NAMES) as Part[]) { const rows = sizesOf(part, a, false); assert.equal(new Set(rows.map((q) => q.key)).size, rows.length); for (const q of rows) { assert.ok(q.min <= q.max); const e = writeSize(a, q.key, q.max); assert.ok(finite(e)); if (!FIELDS.some((f) => f.key === q.key && f.sandbox)) assert.equal(idOf(again(e)!), idOf(e), `${q.key} ${J(a)}`); } } }
  assert.equal(sizesOf('motor', SANDBOX, false)[0].shut, 'The customer fixed it'); assert.deepEqual(sizesOf('charge', NEW.wide, true).slice(0, 5).map((q) => q.key), ['points', 'tipD', 'valleyD', 'open', 'fillet']);
});

test('fifteen motors to start from, a very small and a very large one among them', () => {
  assert.equal(TEMPLATES.length, 15); assert.equal(new Set(TEMPLATES.map((t) => t.name)).size, 15); for (const t of TEMPLATES) {
    const d = buildTemplate(t), r = linesFor(d, CONTRACT), get = (k: string) => r.checks.find((c) => c.key === k)!; assert.equal(d.name, t.name); assert.ok(sameDesign(readLink(linkOf(d))!, d), t.key); near(factsOf(d).peak, t.peak, 0.03, t.key); assert.ok(get('burst').pass && get('heat').pass && get('port').pass && get('nozzle').pass, `${t.key} ${r.checks.map((c) => `${c.key} ${c.value}`)}`); for (const [k, v] of Object.entries(t.set)) assert.equal(choiceOf(k).now(d), v, `${t.key} ${k}`);
    const b = bondOf(d, r.hot, metalOf(d).heat); assert.ok(b.peak < metalOf(d).maxT); for (const s of [t.say, t.learn]) assert.ok(s.endsWith('.') && s.length < 110, s);
  }
  const f = (k: string) => factsOf(buildTemplate(TEMPLATES.find((t) => t.key === k)!)); assert.ok(f('sprint').time < 1.5 && f('long').time > 40 && f('boost').boost > 2 && f('level').sustain < 1.3); // they do what they say
});

test('the drawings are drawn from this motor', () => {
  for (const base of [SANDBOX, slotted, NEW.grooves, NEW.end, NEW.two]) for (const c of CHOICES) { if (c.shown && !c.shown(base)) continue; const seen = new Set<string>(); for (const { option: o, no } of offered(c, base)) { if (no) continue; const s = sketch(c, o.v, c.set(base, o.v), base); assert.ok(s.startsWith('<svg') && s.endsWith('</svg>') && !/NaN|undefined|Infinity/.test(s), `${c.key} ${o.v}`); seen.add(s); if (c.look === 'stock' && !['joint', 'zones'].includes(c.key)) assert.ok(numbers(c, o.v), o.v); } assert.ok(seen.size > 0); }
  for (const d of Object.values(NEW)) { const s = motorSvg(d); assert.ok(!/NaN|undefined|Infinity/.test(s) && s.includes('data-part="charge"')); } assert.notEqual(section(slotted, 10), section(slotted, 890)); assert.ok(motorSvg(slotted).includes('k-prop2')); const f = factsOf(SANDBOX); assert.ok(!/NaN/.test(trace(f.f, f.time, f.thrust)));
});

test('the insulation page: one thickness or two, and the price', () => {
  const page = readFileSync(new URL('../src/content/docs/motor/insulation.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' '), has = (s: string) => assert.ok(page.includes(s), s); has('### One thickness, or two');
  const S: MotorDesign = { ...SANDBOX, throatD: 41, exitD: 116, port: { kind: 'circular', d: 66 }, segments: 2, ends: 2, endInsulation: 19 }, one: MotorDesign = { ...S, insulation: 10.4 }, two: MotorDesign = { ...S, insulation: 1.6, hotInsulation: 11.3 };
  const of = (d: MotorDesign) => { const bb = burnBackOf(d), hot = fire(d, { tempC: 50, holds: true }, bb), cold = fire(d, { tempC: 20, holds: true }, bb), b = bondOf(d, hot); return { gap: b.early?.peak ?? b.tube.peak, thin: b.tube.peak, kg: cold.propMass, I: cold.impulse / 1e3, t: hot.action }; }, a = of(one), b = of(two);
  has(`| 10.4 mm everywhere | ${a.gap.toFixed(0)} °C | cooler than at the gap | ${a.kg.toFixed(1)} kg | ${a.I.toFixed(1)} kN·s |`); has(`| 11.3 mm there, 1.6 mm elsewhere | ${b.gap.toFixed(0)} °C | ${b.thin.toFixed(0)} °C | ${b.kg.toFixed(1)} kg | ${b.I.toFixed(1)} kN·s |`); assert.equal((100 * (b.I / a.I - 1)).toFixed(0), '17'); assert.equal((100 * (b.kg / a.kg - 1)).toFixed(0), '17'); near(b.t - a.t, 1.2, 0.05);
  const lost = (d: MotorDesign, charge: ChargeLook) => { const e: MotorDesign = { ...d, make: { route: 'weld', look: 'rt', proof: 0, charge } }, q = basisOf(e, burnBackOf(e), -40, 50); assert.equal(q.limit, 400); return { bare: Math.max(...q.bare), share: robustness(e, q, { n: 2500 }).by.charge }; }, none = lost(two, 'none'); assert.ok(Math.abs(none.bare - 510) < 10 && lost(one, 'none').bare < 151); assert.equal(lost(one, 'none').share, 0); has(`${(100 * none.share).toFixed(1)}% of the motors without an X-ray inspection, and of ${(100 * lost(two, 'xray').share).toFixed(1)}% with it`);
});

test('the button Random gives a motor that can be fired', () => {
  let s = 7; const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648); for (let i = 0; i < 40; i++) { const f = fire(goodMotor(r), { tempC: 20 }); assert.equal(f.burst, null); assert.ok(f.peak <= 15, String(f.peak)); }
});

test('"What if" has no line for a size that cannot take the step', () => {
  // the core of these slots cannot grow: 38 of this draw, where the page said "32 mm to 33.6 mm" and nothing changed
  let s = 5; const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648); let d = randomMotor(r); for (let i = 0; i < 37; i++) d = randomMotor(r); assert.equal(d.rear?.port.kind, 'slots');
  const up = whatIf(d, true), down = whatIf(d, true, 20, -0.05); assert.ok(!up.some((c) => c.key === 'rear.coreD')); assert.ok(down.some((c) => c.key === 'rear.coreD'));
  for (const c of [...up, ...down]) assert.ok(c.from !== c.to && [c.peak, c.impulse, c.mass, c.time, c.burst, c.port, c.bond].some((v) => Math.abs(v) > 0), `${c.label}: ${c.from} to ${c.to}`);
});
