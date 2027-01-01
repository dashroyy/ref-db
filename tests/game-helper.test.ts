// The design helper: its drafts do what was asked or say what they miss, they differ, and the same question gives the same answers.
import { usualCheck } from '../src/lib/game/usual.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { FIELDS, LATER, SANDBOX, bidOf, burnBackOf, getField, rangeOf, review } from '../src/lib/game/contract.ts';
import { answersOf, askOf, askOfOrder, askWords, readAsk, besideOf, draftOf, FAMILY, headOf, LIMITS, nameOfDraft, obstacle, orderOf, search, sizesFor, termsFor, WANTS, whyOf, wrong, type Answer, type Ask, type Draft, type Want } from '../src/lib/game/helper.ts';
import { planOf, shareLost, termsOf } from '../src/lib/game/making.ts';
import { PROPELLANTS } from '../src/lib/game/stock.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { factsOf } from '../src/lib/game/swap.ts';
import { drawOrder } from '../src/lib/game/desk.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { compare, weighed } from '../src/lib/game/score.ts';
import { linkOf, readLink, sameDesign, sameMotor } from '../src/lib/game/link.ts';

const base: Ask = { od: 200, impulse: 80, time: 5, longest: null, cold: -40, hot: 60, factor: 1.5, want: 'cheap' }, run = (q: Ask, tries = 5) => { let last: { done: number; of: number; answers: Answer[] } = { done: 0, of: 0, answers: [] }; for (const s of search(q, tries)) { assert.ok(s.done > last.done && s.done <= s.of); last = s; } return last.answers; };
/** Over the whole range: small, usual, slim, wide, short, long, a metre. */
const ASKS: Partial<Ask>[] = [{ want: 'light' }, { od: 40, impulse: 0.4, time: 1.2 }, { od: 70, impulse: 3, time: 1, want: 'soon' }, { od: 120, impulse: 15, time: 3, want: 'smoke' }, { time: 1.5, impulse: 40, want: 'soon' }, { od: 320, impulse: 300, time: 7, factor: 1.4, want: 'sure' }, { od: 200, impulse: 70, time: 5, longest: 1300, want: 'short' }, { od: 500, impulse: 1500, time: 12 }, { od: 1000, impulse: 15000, time: 25, want: 'light' }, { od: 150, impulse: 30, time: 4, cold: -20, hot: 40 }];

test('ten questions from 40 mm to a metre: each gets three drafts or more that do all of it, and that differ', () => {
  for (const more of ASKS) {
    const q = { ...base, ...more }, all = run(q) /* as many tries as on the page */, fit = all.filter((a) => !a.draft.misses.length), id = JSON.stringify(more); assert.ok(fit.length >= 3 && all.length <= 5, `${id}: ${fit.length} of ${all.length}`);
    assert.equal(new Set(all.map((a) => [a.draft.family, a.draft.d.caseMat ?? 'd6ac', a.draft.d.propellant ?? 'a'].join())).size, all.length, `${id}: two are alike`); assert.ok(new Set(all.map((a) => a.draft.d.propellant ?? 'a')).size > 1, `${id}: one propellant`);
    const o = orderOf(q); for (const { draft: x } of fit) {
      const f = factsOf(x.d); assert.ok(review(x.d, f.bb, o).pass, id); assert.ok(x.impulse >= q.impulse && x.impulse < (q.od < 60 ? 1.16 : 1.12) * q.impulse /* lengths go in steps of 5 mm */, `${id}: ${x.impulse} kN·s`); assert.ok(Math.abs(x.time / q.time - 1) <= 0.085, `${id}: ${x.time} s`); assert.equal(x.d.caseOd, q.od); if (q.longest) assert.ok(x.length <= q.longest);
      assert.ok(x.d.propellant === undefined || x.d.propellant in PROPELLANTS); assert.ok(choiceOf('caseMat').options.some((c) => c.v === (x.d.caseMat ?? 'd6ac'))); for (const l of [...FIELDS, ...LATER]) { const v = getField(x.d, l.key), [lo, hi] = rangeOf(l, x.d); if (v !== undefined && Number.isFinite(v) && ['throatD', 'wall', 'grainLength', 'insulation'].includes(l.key)) assert.ok(v >= lo - 1e-6 && v <= hi + 1e-6, `${id}: ${l.key} ${v}`); }
      assert.ok(sameMotor(readLink(linkOf(x.d))!, x.d), `${id}: it can be sent as a link`); assert.ok(whyOf(x.d).every((w) => w.why.length > 8 && /^[a-z]+\/[a-z-]+$/.test(w.page))); assert.ok(sizesFor(x.d, x.family).every((s) => !/NaN|undefined|Infinity/.test(s.why)));
    }
    // the first answer is the best at what was asked for, and every wish is won by somebody
    assert.ok(all[0].best.includes(q.want), id); const won = all.flatMap((a) => a.best); assert.equal(new Set(won).size, won.length); assert.ok(won.length >= 4, `${id}: ${won.join()}`); for (const a of all) assert.ok(headOf(a).length > 5 && !/undefined|NaN/.test(headOf(a) + besideOf(a, all, q)));
  }
});

test('the same question gives the same motors, whoever asks', () => { const q = { ...base, od: 160, impulse: 40, time: 4 }, pick = (a: Answer[]) => a.map((x) => [headOf(x), x.draft.d, x.draft.cost]); assert.deepEqual(pick(run(q, 3)), pick(run(q, 3))); });

test('what cannot be done is said, with a diameter that does it', () => {
  for (const [more, word] of [[{ time: 40, impulse: 400 }, /burns for/], [{ od: 100, impulse: 60, time: 3 }, /times as long as it is wide/], [{ od: 500, impulse: 20, time: 4 }, /only a slice/], [{ od: 400, impulse: 20, time: 0.4 }, /thinnest sticks|slice/]] as [Partial<Ask>, RegExp][]) {
    const q = { ...base, ...more }, id = JSON.stringify(more), ob = obstacle(q); assert.match(ob.text, word, id); assert.ok(run(q, 3).every((a) => a.draft.misses.length), id); assert.ok(ob.od && ob.od !== q.od, id); const then = run({ ...q, od: ob.od! }, 3); assert.ok(then.some((a) => !a.draft.misses.length), `${id}: nothing at ${ob.od} mm either`);
  }
  const q = { ...base, longest: 900 }, all = run(q, 3); assert.ok(all.every((a) => a.draft.misses.some((m) => /length|long/i.test(m.label)))); assert.match(obstacle(q).text, /longer than/);
});

test('a contract is a question too: drafts that pass its lines are worth points, but leave work to do, and what needs more than a plain draft is named', () => {
  const o = drawOrder(2, 2).o, q = askOfOrder(o, startFor(o)); assert.equal(q.rest!.tCase, o.tCase); const all = run(q, 3), pts = all.filter((a) => !a.draft.misses.length).map((a) => { const bb = burnBackOf(a.draft.d, 40, 32); assert.ok(review(a.draft.d, bb, o).pass); return weighed(compare(o, bidOf(a.draft.d, o, bb, undefined, 500))); });
  assert.ok(pts.length >= 2, `${pts.length} pass`); assert.ok(Math.max(...pts) < 80, pts.join()); assert.equal(q.rest!.extra.some((e) => e.key === 'length'), false);
  const two = drawOrder(3, 1).o, ask = askOfOrder(two, startFor(two)); let first: Answer | undefined; for (const s of search(ask, 1)) if ((first = s.answers[0])) break; assert.ok(first!.draft.left.some((m) => m.key === 'boost')); assert.ok(!first!.draft.misses.some((m) => m.key === 'boost'));
});

test('nonsense in the form is caught, and what is in range is not', () => {
  for (const [k, [lo, hi]] of Object.entries(LIMITS) as [keyof typeof LIMITS, readonly [number, number]][]) { for (const v of [lo, hi]) assert.equal(wrong({ ...base, [k]: v }), null, `${k} ${v}`); for (const v of [lo - 0.01, hi * 1.01 + 1, NaN, Infinity]) assert.equal(wrong({ ...base, [k]: v })?.key, k, `${k} ${v}`); }
  assert.equal(wrong({ ...base, od: null as unknown as number })?.key, 'od'); assert.equal(wrong({ ...base, longest: null }), null);
  for (const od of [40, 1000]) for (const time of [0.2, 200]) for (const impulse of [0.02, 60000]) assert.ok(!/NaN|Infinity|undefined/.test(obstacle({ ...base, od, time, impulse }).text));
});

test('the motor on the bench can be the question, and it answers itself', () => { const q = askOf(SANDBOX), d = draftOf(SANDBOX, q, 'star'); assert.equal(wrong(q), null); assert.deepEqual(d.misses.map((m) => m.label).filter((l) => /time|impulse/i.test(l)), []); const a = answersOf([d], q); assert.equal(a.length, 1); assert.deepEqual(new Set(a[0].best), new Set(Object.keys(WANTS) as Want[])); });

test('a draft comes back from the browser as it went in, with its name', () => {
  // with a sign that no name may have, the page took its own draft for a change in another tab
  for (const f of Object.keys(FAMILY) as (keyof typeof FAMILY)[]) assert.equal(readLink(linkOf({ ...SANDBOX, name: nameOfDraft(f) }))!.name, nameOfDraft(f));
  for (const q of [base, { ...base, od: 60, impulse: 1.5, time: 2 }]) { const all = run(q); assert.ok(all.length); for (const a of all) { const d = { ...a.draft.d, name: nameOfDraft(a.draft.family) }; assert.ok(sameDesign(readLink(linkOf(d))!, d), a.draft.family); } }
});

test('a draft does at the check what it was asked for, days, factor and batch', () => {
  const q: Ask = { ...base, qty: 240, od: 150, impulse: 40, time: 7.5, cold: -30, hot: 50, factor: 1.4 }, all = run(q, 3), fit = all.filter((a) => !a.draft.misses.length); assert.ok(fit.length > 1);
  for (const { draft: a } of fit) { const u = usualCheck(a.d, burnBackOf(a.d), q); assert.ok(u.pass, u.checks.filter((c) => !c.pass).map((c) => `${c.label} ${c.value}`).join()); assert.equal(u.asked, q); assert.match(u.checks.find((c) => c.key === 'heat')!.when, /fired at \+50/); assert.equal(u.checks.find((c) => c.key === 'burst')!.need, 1.4); assert.ok(u.checks.some((c) => c.key === 'impulse' && c.need === 40)); assert.equal(new Set(u.checks.map((c) => c.key)).size, u.checks.length); }
  assert.ok(fit.some((a) => !usualCheck(a.draft.d).pass), 'the usual limits are other ones'); assert.equal(usualCheck(SANDBOX).asked, null); assert.ok(!usualCheck(SANDBOX).checks.some((c) => c.key === 'impulse'));
  const one = fit[0].draft.d, f = fit[0].draft.family, many = draftOf(one, q, f), few = draftOf(one, { ...q, qty: 30 }, f); assert.ok(few.cost > many.cost && few.days < many.days); assert.equal(draftOf(one, { ...q, qty: undefined }, f).cost, draftOf(one, { ...q, qty: 120 }, f).cost);
});
test('a question asks for as many motors as the contract, and is read back from the store', () => {
  const o = drawOrder(2, 2).o, q = askOfOrder(o, startFor(o)); assert.equal(q.qty, o.qty); assert.deepEqual(readAsk(JSON.parse(JSON.stringify(q))), q); assert.equal(askWords({ ...base, qty: 240, cold: -30, hot: 50, factor: 1.4 }), '240 motors from −30 to +50 °C, with a burst factor of 1.4');
  for (const bad of [null, 3, {}, { ...q, od: 'x' }, { ...q, qty: 0 }, { ...q, qty: 9e9 }, { ...q, want: 'toString' }, { ...q, rest: {} }, { ...q, rest: { ...q.rest, extra: [{ key: 'none', limit: 1 }] } }]) assert.equal(readAsk(bad), null, JSON.stringify(bad)); assert.equal(wrong({ ...base, qty: 2001 })?.key, 'qty'); assert.equal(wrong({ ...base, qty: undefined }), null);
});
test('a rank says what it is the best of', () => { const all = run({ ...base, od: 160, impulse: 40, time: 4 }, 2); for (const a of all) if (a.best.length) assert.match(headOf(a), /^The .* of those tried$/); });
test('a draft for a contract loses as many motors as the contract counts, with its own limit for the case', () => {
  let own = 0, short = 0; for (const [level, seed] of [[2, 2], [2, 77]]) { const o = drawOrder(level, seed).o, q = askOfOrder(o, startFor(o)), all = run(q, 3); assert.ok(all.length > 1);
    for (const { draft: x } of all) { const bb = burnBackOf(x.d), p = planOf(x.d, bb, termsOf(null, o)); assert.equal(x.lost, shareLost(p)); assert.equal(x.cost, p.cost); assert.equal(x.days, p.days); assert.deepEqual(planOf(x.d, bb, termsFor(q, o.qty)).risk, p.risk, 'and so does Make, before it is sent to the contract'); if (planOf(x.d, bb, { ...termsOf(o.qty), factor: o.burstFactor, cold: o.tCold, hot: o.tHot }).risk.lost !== p.risk.lost) own++; if (p.risk.short) short++; } }
  assert.ok(own && short, `the limit for the case counts in ${own}, the impulse in ${short}`);
});
test('what would make it easier goes the way of what is missed: a shorter burn for one that is too long, a longer one for one that is too short', () => {
  const miss = (key: string, label: string) => ({ misses: [{ key, label, is: '1 s', limit: '2 s', by: 0.5 }] }) as unknown as Draft, says = (q: Partial<Ask>, m?: Draft) => obstacle({ ...base, ...q }, m).text;
  assert.match(says({ time: 40 }, miss('burnMin', 'Action time, at least')), /burn time .*\. A shorter burn or a wider case/); assert.match(says({ time: 0.6 }, miss('burnMax', 'Action time, at most')), /\. A longer burn would/); assert.match(says({ time: 60 }, miss('heat', 'Case temperature')), /A shorter burn/);
  assert.match(says({}, miss('burst', 'Burst')), /More time, more length/); assert.match(says({ time: 60 }), /Ask for a shorter one/); assert.match(says({}), /a little more time/); assert.match(says({ od: 100, impulse: 16, time: 0.7 }), /a little more time/); assert.ok(![40, 60, 0.6].some((time) => /\.\./.test(says({ time }, miss('burnMin', 'Action time')))));
});

test('on a phone the form of the helper stands in two columns: no other rule widens its gap', async () => {
  // the question of the rack is an .ask too. Its rule once stood bare, and its wider gap pushed the second field of each row of this form to a row of its own
  const { readFileSync } = await import('node:fs'), css = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'), bare = [...css.matchAll(/(^|[;}]) *\.ask \{([^}]*)\}/gm)].map((m) => m[2]);
  assert.equal(bare.length, 1, 'one rule for .ask alone: the form'); const gap = /gap: 1rem ([\d.]+)rem/.exec(bare[0])!, half = /\.phone \.ask label, \.phone \.ask label:has\(select\) \{ width: calc\(50% - ([\d.]+)rem\); \}/.exec(css)!;
  assert.ok(gap && half); assert.ok(2 * Number(half[1]) >= Number(gap[1]), 'two fields and the gap between them fit the width'); assert.match(css, /#unit > \.ask \{ display: flex; align-items: center; gap: 1rem 2rem; \}/);
});
