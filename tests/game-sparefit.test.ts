import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { burnBackOf, review, setField } from '../src/lib/game/contract.ts';
import { forecastOf } from '../src/lib/game/forecast.ts';
import { CHANCE, planOf, shareLost, termsOf } from '../src/lib/game/making.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { RED_SPARE, fitOffered, fitSays, hasSays, justHead, justSay, spareFit, spareFitSteps } from '../src/lib/game/sparefit.ts';
import { swap } from '../src/lib/game/swap.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
/** Campaign 1 as a newcomer had it: a wound aramid case, the insulation put right until every line was green, and the case 1 °C under its limit. Its batch was sent back. */
const m = MISSIONS[0], o = m.order, t = termsOf(null, o), motor = (ins: number, ends: number) => { let d = swap(m.draft, choiceOf('caseMat'), 'aramid', true, 32).design; for (const [k, v] of [['endInsulation', ends], ['insulation', ins], ['grainLength', 745], ['throatD', 54.7]] as const) d = setField(d, k, v); return d; };

test('a line that is met only just gets the sizes that give it its spare: for the heat both thicknesses of the insulation together', () => {
  const d = motor(1.7, 4.8), f = forecastOf(d, o, undefined, t), j = f.just.find((q) => q.key === 'heat')!; assert.ok(f.checks.every((c) => c.pass), 'every line is met'); assert.ok(j && j.any >= CHANCE.dear, 'and the case only just');
  const fit = spareFit(d, o, j)!, heat = (e: typeof d) => review(e, burnBackOf(e), o).checks.find((c) => c.key === 'heat')!; assert.ok(fitOffered(fit)); assert.equal(fit.key, 'heat'); assert.deepEqual(fit.rows.map((r) => r.size), ['insulation', 'endInsulation'], 'the tube and the ends, which trade the hottest place');
  assert.ok(Math.abs(fit.target - (heat(d).need - j.spare!)) < 1e-9); assert.ok(heat(fit.design).is <= fit.target, 'the line has its spare'); assert.ok(Math.abs(fit.after - heat(fit.design).is) < 1e-9); assert.deepEqual(fit.breaks, []); assert.ok(review(fit.design, burnBackOf(fit.design), o).pass, 'and every other line is still met');
  // with it the batch no longer has the mark, and it is no more than is needed: a step less on both rows does not do
  assert.equal(forecastOf(fit.design, o, undefined, t).just.length, 0); for (const r of fit.rows) { assert.ok(r.to > r.from && r.to - r.from <= 0.6 + 1e-9, `${r.word}: ${r.from} to ${r.to}`); assert.equal(+(10 * r.to).toFixed(6) % 1, 0, 'on the step of the row'); }
  const less = fit.rows.reduce((e, r) => setField(e, r.size, +(r.to - 0.1).toFixed(2)), fit.design); assert.ok(heat(less).is > fit.target);
  assert.equal(fitSays(fit), `Insulation ${fit.rows[0].from.toFixed(1)} → ${fit.rows[0].to.toFixed(1)} mm, at the ends ${fit.rows[1].from.toFixed(1)} → ${fit.rows[1].to.toFixed(1)} mm`); assert.equal(fitSays(fit, true), `Insulation: try ${fit.rows[0].to.toFixed(1)} mm, at the ends ${fit.rows[1].to.toFixed(1)} mm`);
  // it is worked out in small jobs, one check at a time
  let n = 0; const s = spareFitSteps(d, o, j); while (!s.next().done) n++; assert.ok(n >= 4, `${n} steps`);
});
test('the key is offered only where the batch loses fewer motors with it', () => {
  const d = motor(1.7, 5.0), j = forecastOf(d, o, undefined, t).just.find((q) => q.key === 'heat')!, fit = spareFit(d, o, j, false, t)!, share = (e: typeof d) => shareLost(planOf(e, burnBackOf(e), t)); assert.deepEqual(fit.lost, { was: share(d), is: share(fit.design) }, 'the whole batch is asked, and not this line alone'); assert.ok(fit.lost!.is < fit.lost!.was && fitOffered(fit));
  // the ninth contract as a player had it: the key took the losses from one in 47 to one in 41, and 0.7 points with them
  assert.equal(fitOffered({ ...fit, lost: { was: 1 / 47, is: 1 / 41 } }), false); assert.equal(fitOffered({ ...fit, lost: { was: 1 / 47, is: 1 / 47 } }), false); assert.equal(fitOffered({ ...fit, breaks: ['Length of the motor'] }), false);
  assert.equal(src('game/panel.ts').match(/fits\.want\(design, order, j, false, hooks\.batch\(\)\)/g)?.length, 2, 'the card and the strip');
});
test('where one row is enough the fit moves one row, and it never moves a motor that has its spare, the burst or a line that is missed', () => {
  const d = motor(1.7, 5.0), j = forecastOf(d, o, undefined, t).just.find((q) => q.key === 'heat')!, fit = spareFit(d, o, j)!; assert.ok(fitOffered(fit)); assert.deepEqual(fit.rows.map((r) => r.size), ['insulation']);
  assert.equal(spareFit(d, o, { key: 'burst', spare: null }), null); assert.equal(spareFit(d, o, { key: 'heat', spare: 0 }), null); assert.equal(spareFit(motor(1.5, 5.7), o, { key: 'heat', spare: 3 }), null, 'a line that is missed is no matter of spare');
  assert.equal(fitOffered(null), false); assert.equal(fitOffered({ ...fit, done: false }), false); assert.equal(fitOffered({ ...fit, breaks: ['Total push'] }), false, 'a fit that would break another line is not offered as a key');
});
test('a case temperature that is missed gets one key for both thicknesses: under the limit with spare, where two rows sent the player to each other', () => {
  // the wound case as it stands after the material is chosen: far too hot, first behind the charge and then at the ends
  const d = motor(1.2, 3.5), heat = (e: typeof d) => review(e, burnBackOf(e), o).checks.find((c) => c.key === 'heat')!, c = heat(d); assert.ok(!c.pass && c.is > c.need + 20, `${c.value}`);
  const fit = spareFit(d, o, { key: 'heat', spare: RED_SPARE * c.need }, true)!; assert.ok(fit.done); assert.deepEqual(fit.rows.map((r) => r.size), ['insulation', 'endInsulation']); assert.ok(heat(fit.design).pass); assert.ok(heat(fit.design).is <= c.need * (1 - RED_SPARE) + 1e-9);
  assert.ok(heat(fit.design).is > c.need * (1 - RED_SPARE) - 12, 'and not far more than that'); assert.equal(spareFit(d, o, { key: 'heat', spare: 3 }), null, 'asked as for a line that is met, it has no answer'); assert.equal(spareFit(motor(1.9, 5.7), o, { key: 'heat', spare: 3 }, true), null, 'and a line that is met is not asked as a missed one');
  assert.match(src('game/panel.ts'), /lineRow\(l, of\(l\), undefined, endsHot\(now\)\), \.\.\.redFit\(l, of\(l\)\),/); assert.ok(RED_SPARE > 0.01 && RED_SPARE < 0.06);
});
test('the words: what the line has, what the batch takes, and the amber head in the place of the green one', () => {
  assert.equal(hasSays({ key: 'heat', is: 147.2, need: 150 }), '2 °C'); assert.equal(hasSays({ key: 'heat', is: 149.6, need: 150 }), 'under 1 °C'); assert.equal(hasSays({ key: 'impulse', is: 50.78, need: 50 }), '0.7 kN·s'); assert.equal(hasSays({ key: 'burst', is: 2.3, need: 2.25 }), '');
  assert.equal(justHead(['Case temperature']), 'Every line is met, but “Case temperature” only just.'); assert.equal(justHead(['Total push', 'Case temperature']), 'Every line is met, but “Total push” and “Case temperature” only just.');
  assert.equal(justSay({ key: 'heat', spare: 3.4, unit: ' °C' }, '2 °C', 12), 'A batch of 12 needs about 4 °C of spare, and this motor has 2 °C.'); assert.equal(justSay({ key: 'impulse', spare: 1.23, unit: ' kN·s' }, '0.7 kN·s', 40), 'A batch of 40 needs about 1.3 kN·s of spare, and this motor has 0.7 kN·s.'); assert.equal(justSay({ key: 'burst', spare: null, unit: '' }, '', 12), 'In a batch of 12 some motors would not hold.');
});
test('the page is wired: the amber foot, the key under the line, the strip, and “Is one change enough?” without the player’s own choices', () => {
  const panel = src('game/panel.ts'), look = src('game/looktest.ts'), advise = src('game/advise.ts');
  assert.match(panel, /now\.pass \? \[\.\.\.metBox\(backNow\(\) \?\? justCaution\(\), hooks\.lead\)/); assert.match(panel, /\.\.\.\(fitOffered\(fit\) \? \[fitKey\(fit, l\.label\)\] : \[\]\)/); assert.match(panel, /onclick: \(\) => \{ set\(f\.design\); toCard\(\); \}/, 'one press sets the sizes, and Undo brings the motor back');
  assert.match(look, /just: panel\.just,/); assert.match(look, /if \(!!rack\.on && rack\.done && !taken_\) sentD = D;/); assert.match(look, /sentD === D && !panel\.sandbox \? \{ sent: \{ at: sentAt\(/);
  assert.match(advise, /const own = \(f: Found\): Found => \{ const made = hooks\.made\?\.\(\) \?\? \[\], list = made\.length \? f\.list\.filter\(\(a\) => !made\.includes\(a\.kind\)\) : f\.list;/); assert.match(panel, /made: \(\) => \{ const s = startFor\(order\); return CHOICES\.filter\(/);
});

test('the key of a missed case temperature keeps the lines that were met: the charge and the throat go along, or it says what it would cost', () => {
  const o2 = MISSIONS[0].order, e = swap(startFor(o2), choiceOf('caseMat'), 'bmi').design, r = review(e, burnBackOf(e), o2), c = r.checks.find((q) => q.key === 'heat')!; assert.ok(!c.pass && r.checks.every((q) => q.pass || q.key === 'heat'), 'the wound case is missed by its temperature alone');
  const fit = spareFit(e, o2, { key: 'heat', spare: RED_SPARE * c.need }, true)!, after = review(fit.design, burnBackOf(fit.design), o2); assert.ok(fit.done && !fit.breaks.length); assert.ok(after.pass, after.checks.filter((q) => !q.pass).map((q) => `${q.label} ${q.value}`).join(', '));
  assert.deepEqual(fit.rows.map((q) => q.size), ['insulation', 'endInsulation', 'grainLength', 'throatD']); assert.match(fitSays(fit), /^Insulation [\d.]+ → [\d.]+ mm, at the ends [\d.]+ → [\d.]+ mm, charge length \d+ → \d+ mm, throat [\d.]+ → [\d.]+ mm$/);
  for (const m of MISSIONS.slice(0, 4)) for (const v of ['carbon', 'glass', 'aluminium']) { // whatever it offers, it says every line that it would cost
    const d2 = swap(startFor(m.order), choiceOf('caseMat'), v).design, was = review(d2, burnBackOf(d2), m.order), h = was.checks.find((q) => q.key === 'heat'); if (!h || h.pass) continue; const f = spareFit(d2, m.order, { key: 'heat', spare: RED_SPARE * h.need }, true); if (!f) continue;
    const now = review(f.design, burnBackOf(f.design), m.order), cost = was.checks.filter((q) => q.pass && !now.checks.find((x) => x.key === q.key)!.pass).map((q) => q.label); assert.deepEqual(f.breaks, cost, `${m.order.code} ${v}`);
  }
  assert.match(src('game/panel.ts'), /With these sizes it would miss/);
});
