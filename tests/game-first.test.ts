// Small orders where a case that is 3D-printed can pay: the first motors of a new design, who takes such a case and who does not, the special contracts x-2 and x-3, and a contract for a single motor.
//   node --test tests/game-first.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chiefOf, debriefOfSpecial, pointsFor, sideOf } from '../src/lib/game/campaign.ts';
import { chiefFor, chiefsOf } from '../src/lib/game/chiefs.ts';
import { incomeOf, moneyOf, netOf, payOf, batchPays } from '../src/lib/game/company.ts';
import { CONTRACT, addedOpen, batch, bidOf, burnBackOf, choose, getField, maxExpected, review, setField, setMetal, toContract, type Order } from '../src/lib/game/contract.ts';
import { letterOf, plainText, printOf } from '../src/lib/game/contractwords.ts';
import { savingOf } from '../src/lib/game/costways.ts';
import { fits } from '../src/lib/game/duel.ts';
import { askOfOrder, search } from '../src/lib/game/helper.ts';
import { judge, motorFor } from '../src/lib/game/league.ts';
import { lotReport, lotRows } from '../src/lib/game/lot.ts';
import * as K from '../src/lib/game/make.ts';
import { addedIn, choicesOf, planOf, soundOf, termsOf } from '../src/lib/game/making.ts';
import { MISSIONS, SPECIALS } from '../src/lib/game/missions.ts';
import { bondOf } from '../src/lib/game/heat.ts';
import { fire, metalOf, propOf, strengths, type MotorDesign } from '../src/lib/game/motor.ts';
import { BRIEFS, boltsFor, briefOf, draftFor, makeOrder, pinsFor, startFor, type BriefKey, type Level } from '../src/lib/game/orders.ts';
import { lostOf } from '../src/lib/game/path.ts';
import { riskOf } from '../src/lib/game/risk.ts';
import { accepted, compare, mayLose, scoreOf, sentBack, tally, tooMany, weighed } from '../src/lib/game/score.ts';
import { listsOf } from '../src/lib/game/study.ts';

const J = JSON.stringify, src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
/** The first codes of a kind, as [level, seed]. */
const codesOf = (kind: BriefKey, n: number) => { const out: [Level, number][] = []; for (let s = 1; out.length < n; s++) { const level = (1 + (s % 3)) as Level; if (briefOf(level, s) === kind) out.push([level, s]); } return out; };
const first = codesOf('first', 12).map(([l, s]) => makeOrder(l, s)), refusing = (['coldstore', 'longburn', 'endurance'] as const).flatMap((k) => codesOf(k, 2)).map(([l, s]) => makeOrder(l, s));
/** The motor of the rival with its case in another metal and by another route. */
const cased = (o: Order, mat: string, m: Partial<K.Make>) => K.setMake(setMetal({ ...o.rival.design, make: undefined }, mat), m), addedFor = (o: Order) => (o.od < 200 ? cased(o, 'maraging', { route: 'lpbf', look: 'ct' }) : cased(o, 'al2219', { route: 'waam', look: 'ut' }));

test('one drawn order in twelve is for the first motors of a new design: one to three of them, at every level, and no other code changed its kind', () => {
  let n = 0, all = 0; const levels = new Set<Level>(); for (let s = 1; s <= 4000; s++) for (const level of [1, 2, 3] as Level[]) { all++; if (briefOf(level, s) === 'first') { n++; levels.add(level); } } assert.ok(Math.abs(n / all - 1 / 12) < 0.008, `${n} of ${all}`); assert.equal(levels.size, 3);
  for (const o of first) { assert.ok(o.qty >= 10 && o.qty <= 30, `${o.code}: ${o.qty}`); /* one to three before version 8 */ assert.ok(o.od >= BRIEFS.first.od![0] && o.od <= BRIEFS.first.od![1], `${o.code}: ${o.od} mm`); assert.ok(addedOpen(o) && !o.noPrint, o.code); assert.ok(o.weights.days >= 50, 'the date counts most'); assert.match(plainText(o), /The supplier may 3D-print the case/, o.code); assert.ok(!K.isAdded(K.makeOf(o.rival.design).route)); assert.ok(review(o.rival.design, burnBackOf(o.rival.design), o).pass, `${o.code}: the rival`); }
  assert.deepEqual([...new Set(first.map((o) => o.qty))].sort(), [10, 20, 30]);
});

// The charge of the rival, with the case in one good metal for each way, and sized three times so that it just meets the impulse, the strength and the heat. Of 30 orders this names the same kind of case as the search over every metal and route in 23, and errs to both sides; the search takes half a minute an order, and its shares stand in docs/game-plan.md.
const WAYS: [mat: string, m: Partial<K.Make>, cone: string][] = [['s4130', { route: 'bar', look: 'none' }, 'cphen'], ['s4130', { route: 'bar', look: 'none' }, 'block'], ['maraging', { route: 'lpbf', look: 'none' }, 'block'], ['titanium', { route: 'lpbf', look: 'ct' }, 'block'], ['al2219', { route: 'waam', look: 'ut' }, 'cphen'], ['al2219', { route: 'waam', look: 'ut' }, 'block']];
const held = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)), put = (d: MotorDesign, k: 'wall' | 'domeWall' | 'insulation' | 'endInsulation' | 'grainLength' | 'throatD' | 'exitD', v: number) => setField(d, k, v, false);
function bestWay(o: Order): Record<string, number> {
  const at: Record<string, number> = {}, rival = o.rival.design, bb0 = burnBackOf(rival, 24, 48), p20 = review(rival, bb0, o).nominal.peak, most = maxExpected(rival, fire(rival, { tempC: o.tHot, holds: true }, bb0)).p;
  for (const [mat, m, cone] of WAYS) {
    let d = K.setMake(choose({ ...choose(rival, 'coneMat', cone), make: undefined }, 'caseMat', mat), m); if (K.makeOf(d).route !== m.route) continue; d = put(d, 'wall', Math.max(K.thinnest(d, m.route!), K.wallFor(d, 1.02 * o.burstFactor, most)));
    for (let i = 0; i < 4; i++) {
      const bb = burnBackOf(d, 24, 48), r = review(d, bb, o), need = (k: string) => r.checks.find((c) => c.key === k)!, b = bondOf(d, r.hot, metalOf(d).heat), lim = need('heat').need * 0.94, ins = (T: number) => held(((T - 15) / (lim - 15)) ** 0.6, 0.6, 1.6);
      if (r.pass) for (const charge of ['none', 'xray'] as const) { const k = K.isAdded(m.route!) ? m.route! : 'usual'; at[k] = Math.max(at[k] ?? 0, weighed(compare(o, bidOf(K.setMake(d, { charge }), o, bb, undefined, 400)))); }
      if (i === 3) break; const want = 1.012 * need('burst').need * maxExpected(d, r.hot).p, S = strengths(d), kL = held((1.012 * need('impulse').need) / need('impulse').is, 0.6, 1.7), eps = d.exitD / d.throatD;
      let e = put(put(d, 'insulation', d.insulation * ins(b.tube.peak)), 'endInsulation', getField(d, 'endInsulation') * ins(b.ends.peak)); e = put(e, 'wall', Math.max(K.thinnest(e, m.route!), d.wall * held(want / S.case, 0.6, 1.6))); if (S.dome < want) e = put(e, 'domeWall', (d.domeWall ?? 1) * held(want / S.dome, 0.5, 2));
      e = put(put(e, 'grainLength', d.grainLength * kL), 'throatD', d.throatD * Math.sqrt(kL) * held((r.nominal.peak / p20) ** ((1 - propOf(d).n) / 2), 0.7, 1.4)); e = put(e, 'exitD', e.throatD * eps); d = (e.joint ?? 'flange') === 'flange' && e.bolts ? boltsFor(e, want) : e.joint === 'pins' ? pinsFor(e, want) : e;
    }
  } return at;
}
test('for the first motors of a new design an added case is often the best one and never always, and the usual ways win the others', () => {
  const won = first.map((o) => { const at = bestWay(o), [k] = Object.entries(at).sort((a, b) => b[1] - a[1])[0]; if (k === 'waam') assert.ok(o.od >= 200, o.code); if (k === 'lpbf') assert.ok(o.od <= 380, o.code); return k; }), n = (k: string) => won.filter((v) => v === k).length;
  assert.ok(n('lpbf') >= 1 && n('waam') >= 1 && n('usual') >= 4, won.join(' ')); assert.ok((n('lpbf') + n('waam')) / won.length > 0.2 && (n('lpbf') + n('waam')) / won.length < 0.65, won.join(' '));
});

test('every drawn order says whether its case may be 3D-printed, in the same words on the card, in the letter and on Make', () => {
  for (const o of [...first, ...refusing]) { const say = printOf(o), l = letterOf(o), no = l.must.find((d) => d.key === 'print'); assert.match(say, o.noPrint ? /^The case shall not be 3D-printed: [a-z][^.]*\.$/ : /^The supplier may 3D-print the case[^.]*\.$/, o.code);
    // in the letter a case that may not be printed is a requirement with its reason apart, and one that may be is a line of what the supplier may do
    if (o.noPrint) { assert.equal(no!.shall, 'The case shall not be 3D-printed.'); assert.equal(`${no!.shall.slice(0, -1)}: ${no!.why}.`, say); assert.ok(plainText(o).includes(no!.shall)); } else { assert.equal(no, undefined); assert.ok(l.may.includes(say)); assert.ok(plainText(o).includes(say)); } }
  for (const o of [CONTRACT, ...MISSIONS.map((m) => m.order)]) assert.equal(printOf(o), '', `${o.code} says nothing: it is made by the usual routes, as ever`); for (const s of SPECIALS) assert.match(printOf(s.order), /^The supplier may 3D-print the case /);
  const kinds = Object.entries(BRIEFS).filter(([, b]) => 'noPrint' in b).map(([k]) => k); assert.deepEqual(kinds, ['coldstore', 'longburn', 'endurance'], 'people stand beside it, or nothing may fail');
  // whoever asks for a very strong case, because people stand close, takes none either, whatever the kind is
  let strong = 0; for (let s = 1; s < 60 && strong < 2; s++) if (briefOf(2, s) === 'shortpulse') { const o = makeOrder(2, s); assert.equal(!!o.noPrint, o.burstFactor >= 1.6, o.code); if (o.noPrint) strong++; } assert.ok(strong > 0);
  for (const f of ['game/letter.ts', 'game/makepage.ts', 'game/panel.ts']) assert.match(src(f), /printOf|l\.may/, f); assert.match(src('game/makepage.ts'), /'data-k': `shut-\$\{v\}`/, 'a refused route is on the list, and shut');
});

test('a refusal holds everywhere: on Make, in Study, for the helper, for the rival, in a duel and in the service, and there is always a motor that passes', () => {
  for (const o of refusing) {
    assert.equal(o.noPrint, true, o.code); assert.equal(addedOpen(o), false); const rival = o.rival.design, t = termsOf(null, o), p = addedFor(o); assert.ok(K.isAdded(K.makeOf(p).route), o.code);
    assert.ok(!K.isAdded(K.makeOf(rival).route)); assert.ok(review(rival, burnBackOf(rival), o).pass, `${o.code}: the motor of the rival passes, so there is one`); assert.ok(motorFor(o, rival), o.code); assert.equal(judge(o, rival) > 0 || scoreOf(o, rival, null).state === 'rejected', true); assert.ok(!K.isAdded(K.makeOf(draftFor(o)).route)); assert.ok(!K.isAdded(K.makeOf(startFor(o)).route));
    assert.equal(addedIn(t), false); for (const d of [rival, p]) assert.ok(!choicesOf(d, addedIn(t)).find((c) => c.key === 'route')!.options.some((q) => K.isAdded(q.value as K.RouteKey) && !q.chosen), `${o.code}: Make`); assert.ok(!listsOf(rival, o).find((l) => l.key === 'make.route')!.options.some((q) => K.isAdded(q.v as K.RouteKey)), `${o.code}: Study`);
    // a printed motor that is brought here is made the usual way, and the reason stands beside it; sent past the page, it is no motor for this contract
    const at = toContract(p, o); assert.ok(!K.isAdded(K.makeOf(at.design).route)); assert.ok(at.kept.some((k) => k.endsWith(printOf(o)) && /^Route of the case: /.test(k)), at.kept.join(' | ')); assert.equal(motorFor(o, JSON.parse(J(p))), null, `${o.code}: the service`); assert.equal(fits(o, p), 'other', `${o.code}: a duel`); assert.ok(motorFor(o, JSON.parse(J(at.design))));
  }
  const o = refusing[0]; let n = 0; for (const s of search(askOfOrder(o, startFor(o)), 1)) for (const a of s.answers) { n++; assert.ok(!K.isAdded(K.makeOf(a.draft.d).route), 'the helper'); } assert.ok(n > 0);
  const yes = first[0], p = addedFor(yes); assert.ok(K.isAdded(K.makeOf(toContract(p, yes).design).route)); assert.ok(motorFor(yes, JSON.parse(J(p))), 'and where it is welcome the service takes it');
});

test('a batch of a single motor, as the sandbox still makes one: none may be lost, the bid is scored as for eighty, and the page speaks of one motor', () => {
  assert.deepEqual([1, 10, 80, 200, 240].map(mayLose), [0, 2, 10, 10, 20]); /* before version 8: [1, 2, 8, 20, 21] gave [0, 1, 1, 1, 2] */ assert.ok(accepted({ qty: 1 }, 0) && !accepted({ qty: 1 }, 1)); assert.ok(Math.abs(sentBack(0.03, 1) - 0.03) < 1e-12);
  // the warning that a batch may come back: about the same chance for one motor as for the smallest share that counts in a larger batch
  assert.ok(!tooMany(0.02, 1) && tooMany(0.3, 1)); assert.ok(!tooMany(10, 80) && tooMany(10.01, 80)); for (const n of [20, 80, 200]) assert.ok(sentBack(mayLose(n) / n, n) > 0.3 && sentBack(mayLose(n) / n, n) < 0.5, `${n}: ${sentBack(mayLose(n) / n, n)}`); /* a batch that loses on average just what the customer takes comes back four times in ten; before version 8, with a tenth of the motors, once in four */
  const s = SPECIALS[1], d = s.chief, o = { ...s.order, qty: 1 }, eight = { ...o, qty: 80 }; assert.equal(s.order.qty, 10, 'the smallest contract has ten motors since version 8; before, this one had one');
  // the share of motors lost is that of the design and not of the batch, and so are its points
  const one = compare(o, { mass: 1, cost: 1, days: 1, lost: 0.004 }), many = compare(eight, { mass: 1, cost: 1, days: 1, lost: 0.004 }), rel = (l: typeof one) => l.find((q) => q.key === 'reliability')!; assert.equal(rel(one).points, rel(many).points); assert.equal(rel(one).weight, rel(many).weight);
  const bb = burnBackOf(d), t = termsOf(null, o), p = planOf(d, bb, t); assert.equal(p.qty, 1); assert.equal(lostOf(d, p).back, null, 'a sound motor alone is not a batch that may come back'); const shaky = planOf(K.setMake(setField(d, 'wall', 5.5, false), { look: 'none' }), bb, t); if (tooMany(shaky.lost, 1)) assert.ok(lostOf(d, shaky).back);
  assert.ok(savingOf(d, bb, t, soundOf(d, bb, t).b.charge) !== undefined); const risk = riskOf(K.setMake(s.draft, { look: 'none' }), burnBackOf(s.draft), t); if (risk) assert.match(risk.text, /The chance to lose the one motor is.*If this one is lost, there is nothing to deliver\./);
  // the stand: one shot, taken or not
  const shots = batch(d, o.seed, bb, o); assert.equal(shots.length, 1); assert.ok(shots[0].ok, 'the motor of the chief engineer holds'); const rows = lotRows(lotReport(shots, o)); assert.match(rows[0].say, /^1 motor fired, none lost\./); assert.match(rows[1].say, /^Only 1 motor held\./);
  const bid = bidOf(d, o, bb), good = tally(o, { pass: true, bid, call: 50, ended: { lost: 0, qty: 1 } }), bad = tally(o, { pass: true, bid, call: 50, ended: { lost: 1, qty: 1 } }); assert.equal(good.state, 'accepted'); assert.equal(bad.state, 'rejected'); assert.equal(bad.total, 0); assert.ok(!/1 motors|motors were|of 1 /.test(`${good.verdict} ${bad.verdict} ${good.advice} ${bad.advice}`), `${good.verdict} | ${bad.verdict}`);
  // the money: paid for one, and with it lost nothing comes in
  assert.equal(batchPays(o), payOf(o)); const won = moneyOf(o, p.bill, 0, { state: 'accepted', total: good.total }), gone = moneyOf(o, p.bill, 1, { state: 'rejected', total: 0 }); assert.equal(incomeOf(won), payOf(o)); assert.equal(incomeOf(gone), 0); assert.ok(netOf(gone) < 0 && netOf(won) > netOf(gone));
  assert.match(plainText(o), /The supplier shall deliver one motor\./); assert.ok(!/\b1 motors\b/.test(plainText(o))); assert.match(src('game/scored.ts'), /You make one motor, so it may not be lost\./);
});

/** The four ways that are compared below, each with the thinnest wall that passes. */
const made = (o: Order, base: MotorDesign, mat: string, m: Partial<K.Make>) => { const bb = burnBackOf(base), most = maxExpected(base, fire(base, { tempC: o.tHot, holds: true }, bb)).p, e = K.setMake(choose({ ...base, make: undefined }, 'caseMat', mat), m), d = [1.02, 1.06, 1.12, 1.25].map((k) => setField(e, 'wall', Math.max(K.thinnest(e, m.route!), K.wallFor(e, k * o.burstFactor, most)), false)).find((q) => review(q, bb, o).pass); assert.ok(d, `${o.code}: ${mat} ${m.route}`); return sideOf(d!, o); };
test('the three special contracts: each with a rival, a first draft and a motor of the chief engineer that meet every line, and with what was learnt', () => {
  assert.deepEqual(SPECIALS.map((s) => s.code), ['x-1', 'x-2', 'x-3']); assert.equal(new Set([CONTRACT.seed, ...MISSIONS.map((m) => m.order.seed), ...SPECIALS.map((s) => s.order.seed)]).size, 13, 'a seed of its own for each');
  for (const s of SPECIALS) {
    const o = s.order; assert.equal(o.added, true); assert.equal(o.level, 0); assert.equal(BRIEFS[briefOf(0, o.seed)].customer, o.customer, 'the head of the card'); assert.equal(makeOrder(0, o.seed), o); assert.equal(draftFor(o), s.draft);
    const r = sideOf(o.rival.design, o); assert.ok(r.r.pass, `${s.code}: the rival`); for (const [a, b, tol] of [[r.mass, o.rival.mass, 0.006], [r.cost, o.rival.cost, 0.6], [r.days, o.rival.days, 0.06], [r.lost, o.rival.lost, 1e-9]]) assert.ok(Math.abs(a - b) <= tol, `${s.code}: ${a} for ${b}`);
    for (const [who, d] of [['draft', s.draft], ['chief', s.chief]] as const) { const q = sideOf(d, o); assert.ok(q.r.pass, `${s.code}: ${who} ${J(q.r.checks.filter((c) => !c.pass).map((c) => [c.key, c.value]))}`); assert.deepEqual(toContract(d, o), { design: d, kept: [] }, who); assert.ok(motorFor(o, JSON.parse(J(d))), who); }
    assert.ok(pointsFor(o, chiefOf(s)) > 50 && pointsFor(o, chiefOf(s)) > pointsFor(o, sideOf(s.draft, o)) + 20, `${s.code}: the motor of the chief engineer beats the rival, and the first draft by far`); assert.ok(batch(s.chief, o.seed, undefined, o).filter((q) => !q.ok).length <= Math.max(0, o.qty / 100), `${s.code}: and hardly any of them is lost`); /* none of 2, 1 and 24 before version 8; of ten times as many, no more than one in a hundred */
    const good = debriefOfSpecial(s, chiefOf(s)), bad = debriefOfSpecial(s, sideOf(s.draft, o)); assert.equal(good.what, s.learnt); assert.equal(good.answered, true); assert.equal(bad.answered, false, `${s.code}: the first draft is not the answer`); assert.equal(good.facts.length, 5); assert.ok(good.facts.every((f) => f.yours === f.chief)); assert.ok(good.said.length === 1 && good.pages.length === 2);
    assert.equal(chiefFor(s.code, []), null, 'nobody sees it before the delivery'); assert.equal(chiefFor(s.code, [{ code: s.code }])!.d, s.chief); assert.equal(chiefsOf([{ code: s.code }]).length, 1);
  }
});
test('x-2: at 600 mm the deposited case is there weeks before rings and wide tools, and wins on the date', () => {
  const o = SPECIALS[1].order, base = o.rival.design; assert.equal(o.od, 600); assert.ok(o.qty <= 20); const wire = made(o, base, 'al2219', { route: 'waam', look: 'ut' }), weld = made(o, base, 'ph174', { route: 'weld', look: 'ut' }), bar = made(o, base, 's4130', { route: 'bar', look: 'none' }), flow = made(o, base, 'd6ac', { route: 'flow', look: 'pt' });
  assert.ok(wire.days < Math.min(weld.days, bar.days) - 7 && weld.days < flow.days - 15, J([wire.days, weld.days, bar.days, flow.days])); assert.ok(pointsFor(o, wire) > Math.max(pointsFor(o, weld), pointsFor(o, bar), pointsFor(o, flow)) + 8, J([wire, weld, bar, flow].map((q) => pointsFor(o, q))));
  assert.deepEqual(K.addedFor('titanium', o.od), ['waam'], 'the powder bed is far too small for it'); assert.equal(K.makeOf(SPECIALS[1].draft).route, 'flow'); assert.equal(K.makeOf(SPECIALS[1].chief).route, 'waam');
});
test('x-3: the first draft is printed, meets every line, and loses: with twenty-four motors the machine is paid twenty-four times, and the lathe is ready sooner', () => {
  const s = SPECIALS[2], o = s.order, base = o.rival.design, print = sideOf(s.draft, o), bar = chiefOf(s); assert.equal(K.makeOf(s.draft).route, 'lpbf'); assert.equal(o.qty, 240); assert.ok(print.cost > 1.3 * bar.cost && print.days > bar.days + 10, J([print.cost, bar.cost, print.days, bar.days])); assert.ok(pointsFor(o, print) < pointsFor(o, o.rival) && pointsFor(o, bar) > pointsFor(o, o.rival) + 10);
  // no printed case beats the usual ones here, in any metal, scanned or not; and with two motors, the same print is the first one ready
  const best = Math.max(...['maraging', 'titanium', 'inconel'].flatMap((mat) => (['none', 'ct'] as const).map((look) => pointsFor(o, made(o, base, mat, { route: 'lpbf', look }))))); assert.ok(best < pointsFor(o, bar) - 20, `${best} for ${pointsFor(o, bar)}`);
  const two = { ...o, qty: 2 }, quick = base; /* with its cone of glass phenolic: one of solid graphite is there sooner, and since version 9 too hot for the ring of this contract */ assert.ok(made(two, quick, 'maraging', { route: 'lpbf', look: 'none' }).days < made(two, quick, 's4130', { route: 'bar', look: 'none' }).days, 'so it is the number that decides');
});
