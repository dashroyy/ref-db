// Going back brings back what the player had: the route of the case, the wall, the sizes of a port. And the offer to scale the whole motor belongs to a diameter that the hand has changed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { curesOf } from '../src/lib/game/begin.ts';
import { CONTRACT, SANDBOX, getField, nameIt, review, setField } from '../src/lib/game/contract.ts';
import { backWords, makeMemory, routeWords, widerFrom } from '../src/lib/game/goback.ts';
import { sameDesign } from '../src/lib/game/link.ts';
import { makeOf, routesFor, setMake } from '../src/lib/game/make.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { atSize, choiceOf, lengthOf, sizesOf, typedWords, wordsOf } from '../src/lib/game/options.ts';
import { moversOf } from '../src/lib/game/places.ts';
import { hotAtEnds, usualCheck } from '../src/lib/game/usual.ts';
import { swap } from '../src/lib/game/swap.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';

const metal = choiceOf('caseMat'), size = (d: MotorDesign, D: number, steady = true) => setField(d, 'caseOd', D, true, steady);
/** What the list does with an option: the motor of before if there is one, or else the option put in. */
const pick = (m: ReturnType<typeof makeMemory>, d: MotorDesign, key: string, v: string, fair = true) => { const c = choiceOf(key), e = (fair || !c.fit ? m.before(d, c, v) : null) ?? swap(d, c, v, fair, 32, m.makeFor(d)).design; m.took(d, e, key); return e; };
const bench = (d: MotorDesign) => setField(setMake(metal.set(d, 'cdv'), { route: 'weld', look: 'rt', charge: 'xray' }), 'wall', 1.3, true);

test('another motor on the bench brings no offer to scale the one before it', () => {
  const before = size(SANDBOX, 150); for (const t of TEMPLATES) assert.equal(widerFrom([SANDBOX, before], buildTemplate(t)), null, t.key);
  assert.equal(widerFrom([before], atSize(before, 100)), null, 'nor does the scaled motor itself'); assert.equal(widerFrom([], SANDBOX), null);
  const wide = size(before, 200); assert.equal(widerFrom([before, wide], setField(wide, 'wall', 2, true)), null, 'a later step ends it');
});
test('a diameter changed by hand does, in one step or in several, from the motor where it began', () => {
  const a = size(SANDBOX, 100), b = size(a, 90), c = size(b, 80); assert.equal(widerFrom([SANDBOX, a], c)?.caseOd, undefined); assert.equal(widerFrom([a], size(a, 80)), a); assert.equal(widerFrom([a], size(a, 80, false)), a, 'with a nozzle that stays');
  const d = nameIt(SANDBOX, 'One'); assert.equal(widerFrom([d, size(d, 100), size(size(d, 100), 90)], size(size(size(d, 100), 90), 80)), d); assert.equal(widerFrom([a], size(a, 95)), null, 'a small step is no other motor');
});
test('trying a metal never moves the motor, and going back brings back the route', () => {
  const d = bench(SANDBOX), was = JSON.stringify(d), m = makeMemory(); for (const o of metal.options) swap(d, metal, o.v, true, 32, m.makeFor(d)); assert.equal(JSON.stringify(d), was);
  const e = pick(m, d, 'caseMat', 'aluminium'); assert.equal(makeOf(e).route, 'flow'); assert.equal(pick(m, e, 'caseMat', 'cdv'), d, 'the very motor of before, with its wall');
  const f = pick(m, pick(m, e, 'caseMat', 'carbon'), 'caseMat', 'cdv'); assert.ok(sameDesign(f, d), 'after two others too');
});
test('the route comes back after other changes as well, but not over a choice of the player', () => {
  const m = makeMemory(), d = bench(SANDBOX), e = pick(m, d, 'caseMat', 'aluminium'), thick = setField(e, 'wall', 2.6, true); m.changed(e, thick); const back = pick(m, thick, 'caseMat', 'cdv'); assert.deepEqual(back.make, d.make);
  const s4 = pick(m, thick, 'caseMat', 's4130'); assert.equal(makeOf(s4).route, 'weld', 'another metal that can be welded is welded too');
  const bar = setMake(e, { route: 'bar' }); m.changed(e, bar); assert.equal(makeOf(pick(m, bar, 'caseMat', 'cdv')).route, 'bar'); const seen = setMake(e, { look: 'ut' }); m.changed(e, seen); const q = makeOf(pick(m, seen, 'caseMat', 'cdv')); assert.equal(q.route, 'weld'); assert.equal(q.look, 'ut');
  const w = pick(m, setMake(SANDBOX, { route: 'flow', look: 'pt' }), 'caseMat', 'glass'); assert.equal(makeOf(w).look, 'ut'); const w2 = setField(w, 'wall', w.wall + 0.5, true); m.changed(w, w2); assert.equal(makeOf(pick(m, w2, 'caseMat', 'd6ac')).look, 'pt', 'the inspection that a wound case cannot have');
});
test('the usual way of a metal is no wish of the player', () => {
  const m = makeMemory(), al = metal.set(SANDBOX, 'aluminium'); assert.equal(al.make, undefined); const d = pick(m, al, 'caseMat', 'd6ac'), p = setMake(d, { proof: 1.1 }); m.changed(d, p); assert.equal(makeOf(d).route, 'weld'); assert.equal(makeOf(pick(m, p, 'caseMat', 'cdv')).route, 'weld');
});
test('every choice comes back as it was, with a new name on it', () => {
  const m = makeMemory(), d = setField(setField(SANDBOX, 'tipD', 126, true), 'exitD', 131, true), named = (q: MotorDesign) => { const e = nameIt(q, 'Later'); m.changed(q, e); return e; };
  for (const [key, to] of [['port', 'circular'], ['propellant', 'e'], ['joint', 'thread'], ['nozzles', '4'], ['seat', 'inside'], ['mount', 'loose'], ['contour', 'bell']] as const) {
    const now = choiceOf(key).now(d), e = pick(m, d, key, to === now ? 'flange' : to); assert.ok(!sameDesign(e, d), key); assert.equal(pick(m, e, key, now), d, key); const back = pick(m, named(e), key, now); assert.equal(back.name, 'Later'); assert.ok(sameDesign(back, nameIt(d, 'Later')), `${key} under a name`);
  }
  assert.notEqual(pick(m, pick(m, d, 'caseMat', 'aluminium'), 'caseMat', choiceOf('caseMat').now(d), false), d, 'who does not want the wall resized keeps the wall of now');
});
test('the words say which route a metal forces, and what comes back', () => {
  const m = makeMemory(), d = bench(SANDBOX); for (const o of metal.options) { const e = swap(d, metal, o.v, true, 32).design, s = routeWords(d, e); assert.equal(!s, makeOf(e).route === 'weld', `${o.v}: ${s}`); if (s) assert.match(s, makeOf(e).route === 'wound' ? /filament wound/ : /cannot be welded/); }
  const e = pick(m, d, 'caseMat', 'aluminium'); const al0 = swap(d, metal, 'aluminium', true, 32); assert.equal(al0.way, 'The case is flow formed, because this metal cannot be welded.'); assert.match(al0.said!, /^Wall 1\.3 to 2\.05 mm/); assert.match(routeWords(e, d, m.makeFor(e)), /^The case is rolled and welded again, as you had it\.$/); assert.match(backWords(e, d, metal), /^As you had it\. Wall: 2\.05 to 1\.3 mm\. Route of the case: Flow formed to Rolled and welded\.$/);
  assert.equal(wordsOf(d, e).some((w) => /^Route/.test(w)), true); const al = metal.options.find((o) => o.v === 'aluminium')!; assert.ok(!/bar/.test(al.why) || routesFor('aluminium')[0] === 'bar', 'the words of 7075 name the way in which it is made');
  for (const t of TEMPLATES) if (/from bar/.test(t.say)) assert.equal(makeOf(buildTemplate(t)).route, 'bar', t.key);
});
test('the question of a draft goes on with the motor, and not to another one', () => {
  const q = { qty: 24, od: 200, impulse: 80, time: 5, longest: null, cold: -30, hot: 50, factor: 1.4, want: 'light' as const }, m = makeMemory(), d = nameIt(SANDBOX, 'Draft'); assert.equal(m.ask(d), null); m.askFor(d, q);
  const e = setField(d, 'wall', 1.6, true); m.changed(d, e); assert.equal(m.ask(e), q); const al = pick(m, e, 'caseMat', 'aluminium'); assert.equal(m.ask(al), q); const other = buildTemplate(TEMPLATES[2]); m.start(other); m.changed(al, other); assert.equal(m.ask(other), null); m.askFor(al, null); assert.equal(m.ask(al), null); assert.equal(m.ask(e), q);
});
test('a tail that is too short leads to the length of the tube, once the tube is there', () => {
  const o = { ...CONTRACT, extra: [{ key: 'tail' as const, limit: 260 }] }, plain = SANDBOX, d = choiceOf('seat').set(SANDBOX, 'tube'); assert.ok(!review(d, undefined, o).checks.find((c) => c.key === 'tail')!.pass);
  assert.deepEqual(curesOf('tail', plain).map((c) => c.key), ['seat']); assert.equal(moversOf('tail', plain)[0].to.choice, 'seat'); assert.deepEqual(curesOf('tail', d).map((c) => [c.key, c.choice, c.label, c.now]), [['tubeL', false, 'Tube length', '200 mm']]); assert.equal(moversOf('tail', d)[0].to.size, 'tubeL');
  assert.ok(review(setField(d, 'tubeL', 1.3, true), undefined, o).checks.find((c) => c.key === 'tail')!.pass); assert.equal(lengthOf(d, 'tubeL'), '200 mm'); assert.equal(lengthOf(d, 'wall'), null); assert.equal(lengthOf(plain, 'dome'), '50 mm');
});
test('a number that is not kept is never changed without a word', () => {
  const f = sizesOf('charge', SANDBOX, true).find((q) => q.key === 'grainLength')!, put = (v: number) => typedWords(v, setField(SANDBOX, 'grainLength', v, true).grainLength, f.grid!, f.unit); assert.equal(put(322), 'Rounded to 320 mm: this size goes in steps of 5 mm'); assert.equal(put(325), null); assert.equal(put(9000), 'Not more than 2000 mm for this motor'); assert.equal(put(-3), 'Not less than 160 mm for this motor');
  for (const part of ['case', 'insulation', 'charge', 'throat', 'cone', 'closure'] as const) for (const D of [40, 200, 1000]) { const d = setField(SANDBOX, 'caseOd', D, true, true); for (const q of sizesOf(part, d, true)) { const e = setField(d, q.key, (q.min + q.max) / 2 + 0.37 * q.step, true), got = getField(e, q.key), k = got / q.grid!; assert.ok(Math.abs(k - Math.round(k)) < 1e-3, `${q.key} at ${D}: ${got} in steps of ${q.grid}`); } }
});
test('a line on the heat names the place, and no advice there wants thinner insulation', () => {
  // the ends too hot, and the tube cold: the red line and the advice looked opposed
  const cold = setField(setField(SANDBOX, 'insulation', 6, true), 'endInsulation', 4, true), u = usualCheck(cold), heat = u.checks.find((c) => c.key === 'heat')!; assert.ok(!heat.pass); assert.ok(hotAtEnds(heat)); const words = u.notes.map((n) => n.text).join(' '); assert.ok(!/hinner insulation/.test(words), words);
  const note = u.notes.find((n) => n.to?.size === 'endInsulation')!; assert.match(note.text, /hottest at the ends/); assert.match(note.text, /Behind the charge it gets to \d+ °C/); assert.ok(note.text.includes(note.word!)); assert.deepEqual(curesOf('heat', cold, 'case', true).map((c) => c.key), ['endInsulation']);
  const other = setField(setField(SANDBOX, 'insulation', 1.5, true), 'endInsulation', 14, true), v = usualCheck(other), h2 = v.checks.find((c) => c.key === 'heat')!; assert.ok(!h2.pass); assert.ok(!hotAtEnds(h2)); assert.match(v.notes.map((n) => n.text).join(' '), /hottest behind the charge/); assert.ok(!v.notes.some((n) => /hinner insulation/.test(n.text))); assert.ok(!curesOf('heat', other, 'case', false).some((c) => c.key === 'endInsulation'));
  const { endInsulation: _, ...plain } = cold; assert.deepEqual(curesOf('heat', plain as MotorDesign, 'case', true).map((c) => c.key), ['insulation', 'endInsulation'], 'where the ends follow the rest, both move the line');
});
