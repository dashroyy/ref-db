// The campaign of the motor game: nine orders written by hand, what their batches show, and how far the player is. That nobody gets round a decision is in game-campaign-search.test.ts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import GithubSlugger from 'github-slugger';
import { PHASES, route, word } from '../src/data/zones.mjs';
import { answered, campaignOf, chiefOf, debriefOf, draftOf, guardOf, holdsOf, lightness, pointsFor, pushOn, sideOf, stagesOf, withCampaign, type Debrief } from '../src/lib/game/campaign.ts';
import { linkTo, newCareer, rankOf, readCareer, record, resultOf, sentOf, type Career, type Done } from '../src/lib/game/career.ts';
import { booksOf, moneyOf, standingOf } from '../src/lib/game/company.ts';
import { CONTRACT, SANDBOX, batch, burnBackOf, choose, readDesign, review, setField, toContract, type Shot } from '../src/lib/game/contract.ts';
import { aboutOf, callOf, joined, lockCall, readDesk, stowed, tidyCode, turnTo, unstowed, type Desk } from '../src/lib/game/desk.ts';
import { slotFor } from '../src/lib/game/league.ts';
import { lotReport, lotRows } from '../src/lib/game/lot.ts';
import { explain, isWound } from '../src/lib/game/make.ts';
import { planOf, termsOf } from '../src/lib/game/making.ts';
import { MISSIONS, anchorOf, missionAt, missionOf, type Mission } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { BRIEFS, CUSTOMERS, GENERATOR, briefOf, codeFor, dailyOf, makeOrder, readCode, startFor } from '../src/lib/game/orders.ts';
import { resultsOf } from '../src/lib/game/results.ts';
import { compare, medalFor, scoreOf } from '../src/lib/game/score.ts';
import { sheetOf } from '../src/lib/game/sheet.ts';
import { CASE_METALS } from '../src/lib/game/stock.ts';

const at = (n: number) => MISSIONS[n - 1], shotsOf = (m: Mission, d = m.draft) => batch(d, m.order.seed, undefined, m.order), gone = (shots: Shot[]) => shots.filter((s) => !s.ok), missed = (m: Mission) => draftOf(m).r.checks.filter((c) => !c.pass).map((c) => c.key);
const points = (m: Mission, d = draftOf(m)) => Object.fromEntries(compare(m.order, d).map((l) => [l.key, Math.round(l.points)]));

test('nine orders, eight of them in the order of the phases of the site', () => {
  assert.deepEqual(MISSIONS.map((m) => m.code), ['c-1', 'c-2', 'c-3', 'c-4', 'c-5', 'c-6', 'c-7', 'c-8', 'c-9']); const phases = PHASES.filter((p) => p.k !== 'orient');
  assert.deepEqual(MISSIONS.slice(0, 8).map((m) => [m.phase, m.name]), phases.map((p) => [p.k, word(p.n)])); assert.deepEqual([at(9).phase, at(9).name], ['', 'Finale']);
  for (const m of MISSIONS) { const o = m.order; assert.ok(o.customer in CUSTOMERS && o.brief in BRIEFS, m.code); assert.equal(o.weights.mass + o.weights.cost + o.weights.days + o.weights.reliability, 100, m.code); assert.equal(o.text.length, 2, `${m.code}: who wants it, and what for`); assert.ok(o.why, m.code); assert.equal(o.level, 0); assert.ok(o.qty >= 40 && o.qty <= 600); }
  for (const f of [(m: Mission) => m.order.customer, (m: Mission) => m.order.title, (m: Mission) => String(m.order.seed)]) assert.equal(new Set(MISSIONS.map(f)).size, 9);
});
test('a code and a link give the order of the campaign, and every other code what it gave before', () => {
  for (const m of MISSIONS) { const q = readCode(m.code)!, { level, seed } = m.order; assert.deepEqual(q, { level, seed }); assert.deepEqual(readCode(linkTo(m.code)), q); assert.deepEqual(readCode(` ${m.code.toUpperCase()} `), q); assert.equal(codeFor(0, seed), m.code); assert.equal(tidyCode(m.code.toUpperCase()), m.code); assert.equal(makeOrder(0, seed), m.order); assert.equal(briefOf(0, seed), m.order.brief); assert.deepEqual(startFor(m.order), m.draft); assert.equal(missionOf(m.code), m); assert.equal(missionAt(seed), m); }
  assert.deepEqual(readCode('0-demo'), { level: 0, seed: CONTRACT.seed }); assert.equal(makeOrder(0, CONTRACT.seed), CONTRACT); assert.equal(codeFor(0, CONTRACT.seed), '0-demo'); assert.equal(codeFor(0, 5), '0-demo'); for (const bad of ['c-0', 'c-10', 'c-', 'c-3x', 'c3', 'd-1', '5-1', 'x-c-3']) assert.equal(readCode(bad), null, bad); // '4-1' was in this list until there was a level 4
  assert.equal(GENERATOR, 8); assert.equal(missionOf('constructor'), null); assert.equal(aboutOf(0, at(2).order.seed), 'Campaign, contract 2 of 9. Three extra demands.'); assert.equal(aboutOf(0, at(8).order.seed), 'Campaign, contract 8 of 9. One extra demand.'); assert.equal(aboutOf(0, CONTRACT.seed), 'The first contract, the same for everyone.');
});
test('the rival meets every line of its order, and its bid is that of its motor', () => {
  for (const m of MISSIONS) { const { rival } = m.order, r = sideOf(rival.design, m.order); assert.ok(r.r.pass, m.code); for (const [a, b, tol] of [[r.mass, rival.mass, 0.006], [r.cost, rival.cost, 0.6], [r.days, rival.days, 0.06], [r.lost, rival.lost, 1e-9]]) assert.ok(Math.abs(a - b) <= tol, `${m.code}: ${a} for ${b}`); }
});
test('a player can build every design of the campaign', () => {
  for (const m of MISSIONS) { for (const d of [m.draft, m.chief, m.order.rival.design]) assert.deepEqual(readDesign(JSON.parse(JSON.stringify(d))), d, m.code); for (const d of [m.draft, m.chief]) assert.deepEqual(toContract(d, m.order).design, d, `${m.code}: what the order locks`); }
});
test('the pages of a mission are there, with the section that it names, and one of them is of its phase', () => {
  const all = route();
  for (const m of MISSIONS) { assert.ok(m.before.length >= 2 && m.after.length >= 2); if (m.phase) assert.ok([...m.before, ...m.after].some((p) => all.find((z) => z.slug === p.slug)!.phase === m.phase), m.code);
    for (const p of [...m.before, ...m.after]) { const file = ['.md', '.mdx'].map((x) => join(import.meta.dirname, '../src/content/docs', p.slug + x)).find((f) => existsSync(f)); assert.ok(file, p.slug); const text = readFileSync(file, 'utf8'), slugs = new GithubSlugger(), heads = [...text.replace(/```[\s\S]*?```/g, '').matchAll(/^#{2,4} (.+)$/gm)].map((h) => h[1].trim()), ids = new Map(heads.map((h) => [h, slugs.slug(h)]));
      assert.equal(p.title, /^title:\s*"?(.*?)"?\s*$/m.exec(text)![1], p.slug); assert.equal(ids.get(p.part), anchorOf(p.part), `${p.slug}: ${p.part}`); } }
});
test('the motor of the chief engineer earns silver at least, loses none, and answers the question', () => {
  for (const m of MISSIONS) { const s = scoreOf(m.order, m.chief, null); assert.ok(chiefOf(m).r.pass && answered(m, chiefOf(m)), m.code); assert.equal(s.state, 'accepted'); assert.ok(s.total >= 60, `${m.code}: ${s.total}`); assert.ok(gone(shotsOf(m, m.chief)).length <= Math.max(1, m.order.qty / 100), `${m.code}: ${gone(shotsOf(m, m.chief)).length} lost of ${m.order.qty}`); /* none of a batch of 4 to 60 before version 8; of ten times as many, no more than one in a hundred */ { const lost_ = gone(shotsOf(m, m.chief)).length, paper = pointsFor(m.order, chiefOf(m)); if (!lost_) assert.equal(s.total, paper, 'the debrief says the same points'); else assert.ok(s.total <= paper && s.total >= paper - 10, `${m.code}: ${s.total} with ${lost_} lost, ${paper} on paper`); } }
});
test('the first draft fails for the reason that its mission is about', () => {
  for (const n of [1, 3, 6, 7, 8]) assert.deepEqual(missed(at(n)), [], `c-${n}: the letter says that it meets every line`); for (const n of [1, 3, 6, 7, 8, 9]) assert.ok(!answered(at(n), draftOf(at(n))), `c-${n}`);
  // Select: taken, but the mass is worth nothing. Make: taken, but the days and the price are worth nothing
  for (const [n, worst, most] of [[1, ['mass'], 35], [7, ['days', 'cost'], 25]] as const) { const s = scoreOf(at(n).order, at(n).draft, null), p = points(at(n)); assert.equal(s.medal, 'bronze'); assert.ok(s.total <= most, String(s.total)); for (const k of worst) assert.equal(p[k], 0, k); for (const k of Object.keys(p)) if (!(worst as readonly string[]).includes(k)) assert.ok(p[k] >= 50, `${k} ${p[k]}`); }
  assert.deepEqual(missed(at(2)), ['boost', 'sustain'], 'Design: only the two lines of the curve');
  // Release: sent back, by flaws that no check found. Size: taken, and it loses motors to the same
  const why = (m: Mission) => gone(shotsOf(m)).filter((s) => s.result).map((s) => explain(m.draft, s.unit, s.result!, draftOf(m).basis).cause), mostly = (m: Mission, cause: string) => { const all = why(m); return all.filter((c) => c === cause).length >= 0.8 * all.length && all.length > 0; }; /* of the lost motors that were examined (gauged of contract.ts); with ten times the motors a few are lost to something else too */ { const s = scoreOf(at(3).order, at(3).draft, null); assert.equal(s.state, 'accepted'); assert.equal(s.medal, 'bronze'); assert.ok(s.total <= 35 && points(at(3)).reliability === 0, 'until January 2027 it came back every time; now it is taken, and its failures are worth nothing'); } assert.ok(gone(shotsOf(at(3))).length >= 10 && mostly(at(3), 'flaw'), [...new Set(why(at(3)))].join()); assert.equal(guardOf(draftOf(at(3))), '');
  assert.equal(scoreOf(at(8).order, at(8).draft, null).state, 'rejected'); assert.ok(why(at(8)).some((c) => c === 'crack' || c === 'unbond') && why(at(8)).includes('flaw'), String(why(at(8))));
  // Join: the joint holds less than the push at the burst factor. That of the chief engineer holds more
  const j = at(4); assert.ok(missed(j).includes('burst')); assert.ok(holdsOf(j.draft) < pushOn(draftOf(j), j.order)); assert.ok(holdsOf(j.chief) >= pushOn(chiefOf(j), j.order));
  // Verify: it meets every line at +20 °C, and misses four at the ends of the range
  const v = at(5), warm = { ...v.order, tCold: 20, tHot: 20 }; assert.deepEqual(missed(v), ['impulse', 'burst', 'heat', 'thrust']); assert.ok(review(v.draft, undefined, warm).pass);
  // Detail: taken, just, and nearly all that are lost fell short
  const d = gone(shotsOf(at(6))); { const s = scoreOf(at(6).order, at(6).draft, null); assert.equal(s.state, 'accepted'); assert.ok(s.total <= 30 && d.length >= 15 && points(at(6)).reliability === 0, `${s.total} ${d.length}`); } assert.ok(d.filter((s) => s.end === 'short').length >= 0.7 * d.length, 'most of them fell short'); /* 0.9 while the draft lost 95 of 400: now it loses 18, and the few that burst in any batch count for more among them */
  // the last one misses lines of several phases at once
  assert.deepEqual(missed(at(9)), ['heat', 'ring', 'boost', 'sustain']); // since version 9 the motor of the second contract, grown and short of slots, with a ring that gets too hot
});

const told = (m: Mission, d: Parameters<typeof sideOf>[0]): Debrief => debriefOf(m, sideOf(d, m.order), shotsOf(m, d)), textOf = (t: Debrief) => [t.what, ...t.said, ...t.chief, ...t.facts.flatMap((f) => [f.name, f.about ?? '', f.yours, f.chief, f.need])].join('\n');
test('a debrief tells what this design did, with its own numbers', () => {
  for (const m of MISSIONS) {
    const [a, b, c] = [m.draft, m.chief, m.order.rival.design].map((d) => told(m, d)); assert.equal(new Set([a, b, c].map((t) => t.said.join())).size, 3, `${m.code}: three designs, three texts`); assert.ok(b.answered);
    for (const t of [a, b, c]) { const text = textOf(t); assert.doesNotMatch(text, /(?:adds|takes|is) −/, `${m.code}: “That adds −17.3 kg” is no sentence`); assert.doesNotMatch(text, /undefined|NaN|Infinity|null|\[object|!|  |\.\.|\d-\d/, m.code); assert.ok(t.facts.length >= 5 && t.said.length >= 2 && t.chief.length >= 3 && t.pages === m.after); for (const s of [...t.said, ...t.chief]) assert.match(s, /^[A-Z0-9“][\s\S]*\.$/, s); if (m.phase) assert.equal(t.facts.filter((f) => f.key).length, 1, m.code); }
    for (const f of b.facts) assert.equal(f.yours, f.chief, `${m.code}: with the chief engineer's motor both columns say the same`); assert.ok(a.facts.some((f) => f.yours !== f.chief));
  }
  const size = at(3), thick = setField(setField(size.draft, 'wall', 3.4), 'proof', 0), t = told(size, thick), was = told(size, size.draft); assert.match(was.said[1], /^A flaw of 1\.26\u00a0mm bursts your wall of 2\.90\u00a0mm, and X-ray finds only those of 2\.03\u00a0mm/); assert.match(was.said[1], /11 of 400 motors burst from one\.$/); assert.match(t.said[1], /3\.40\u00a0mm/); assert.ok(!/1\.26/.test(textOf(t)));
  const join = told(at(4), { ...at(4).chief, joint: 'thread' }); assert.match(join.said[1], /^You took a thread\..*cube of the diameter/); assert.ok(!join.answered); assert.match(told(at(4), at(4).chief).said[1], /pins/);
  const metal = told(at(1), { ...at(1).draft, caseMat: 'titanium' }); assert.match(metal.said[1], /^You took titanium/); assert.equal(metal.facts[0].yours, 'Titanium 6Al-4V'); assert.ok(!metal.answered);
  for (const k of Object.keys(CASE_METALS)) { const t = told(at(1), { ...at(1).draft, caseMat: k }); assert.doesNotMatch(t.said[1], /(took|the|and) (Wound|Titanium|Aluminium|Magnesium|Maraging|.*\/)/, `${k}: ${t.said[1]}`); assert.equal(t.said.some((s) => /^Its weak side is heat: the resin takes \d/.test(s)), t.answered, `${k}: the weak side of a wound case, and only of that`); }
  const fin = told(at(9), at(9).order.rival.design); assert.deepEqual(fin.facts.map((f) => f.name), MISSIONS.slice(0, 8).map((m) => m.name)); assert.match(fin.said[1], /^Five of your eight answers stand: Select, Design, Verify, Detail and Make\. Size, Join and Release do not yet\./); assert.deepEqual(fin.facts.map((f) => f.ok), [true, true, false, false, true, true, true, false]);
});
test('a wall that only a long flaw bursts is not called safe while the plan still loses motors to one', () => {
  const m = at(8), steel = choose(m.chief, 'caseMat', 'maraging'), d = setField({ ...steel, make: { ...steel.make!, route: 'weld', look: 'none', charge: 'xray' } }, 'wall', 1.2), s = sideOf(d, m.order); assert.equal(guardOf(s), 'any'); assert.ok(s.plan.risk.by.flaw > 0.005); assert.ok(!answered(m, s) && !answered(at(3), sideOf(d, at(3).order)));
  const t = debriefOf(m, s, shotsOf(m, d)); assert.match(t.said[2], /Only a long one bursts the wall, and the plan loses 1 in \d+ that way\.$/); assert.equal(t.facts.find((f) => f.name === 'Flaw that bursts it')!.yours, 'Only a long one'); assert.match(debriefOf(at(3), s, []).said[1], /^Inside your wall of 1\.20\u00a0mm only a long flaw bursts it\. In this batch none burst from one, and in a large one 1 in \d+ would\.$/);
  const thin = { ...m.chief, make: { ...m.chief.make!, look: 'pt' as const } }, u = told(m, thin); assert.match(u.said[3], /^In this batch \w+ went at a flaw in the case\.$/);
});
test('the debrief says of each inspection what it can find', () => {
  const said = (m: Mission, look: 'pt' | 'ut' | 'both', wall?: number) => { const d = m.phase === 'size' ? m.draft : m.chief, e = { ...d, make: { ...d.make!, look } }; return told(m, wall ? setField(e, 'wall', wall) : e); }, cell = (t: Debrief) => t.facts.find((f) => f.name === 'Flaw found 9 times in 10')!.yours;
  const a = said(at(3), 'pt'), b = said(at(8), 'pt'); assert.match(a.said[1], /and penetrant shows only those that reach a surface\. The ones inside the metal go through\./); assert.match(b.said[2], /^Your cases were checked: penetrant shows only a flaw that reaches a surface\./); for (const t of [a, b]) assert.equal(cell(t), 'At the surface only');
  const c = said(at(8), 'ut', 0.7); assert.match(c.said[2], /in a wall this thin ultrasonic can miss a flaw of any depth\./); assert.equal(cell(c), 'None reliably'); const e = said(at(3), 'both', 1.85); assert.match(e.said[1], /X-ray and ultrasonic find only those of 0\.68\u00a0mm nine times out of ten\. The ones between go through\./);
});
test('what the chief engineer says about the things that he left out is true', () => {
  const [a, , , d, , , , , f] = MISSIONS.map(chiefOf), fit = (c: MotorDesign, v: Record<string, number>) => Object.entries(v).reduce((q, [k, x]) => setField(q, k, x, true), c);
  // Select: carbon is stronger for its mass, its resin takes less heat, and a good motor can be made with it too
  const carbon = sideOf(fit({ ...choose(a.d, 'caseMat', 'carbon'), make: a.d.make, insertT: 0.4 /* since version 9: carbon's resin also limits the ring at the nozzle end, to 120 °C, and a full insert brings it to 122 */ }, { wall: 2.2, insulation: 3.3, endInsulation: 7.7, grainLength: 755, throatD: 55.7 }) /* until version 6 a wall of 2.3, 2.6 mm of insulation and a charge of 740. Now motors differ in how hot their case gets, so carbon needs more spare under its lower limit, and a longer charge for the room that takes */, at(1).order); assert.ok(lightness(carbon.d) > lightness(a.d) && CASE_METALS.carbon.maxT < CASE_METALS.aramid.maxT); assert.ok(carbon.r.pass && pointsFor(at(1).order, carbon) >= 60, `${pointsFor(at(1).order, carbon)} points`);
  for (const k of Object.keys(CASE_METALS).filter((q) => q !== 'aramid')) { const c = { ...a.d, ...choose(a.d, 'caseMat', k) }; if (!isWound(c)) assert.ok(lightness(a.d) > 3 * lightness(c), k); }
  // Join: an X-ray of the charge finds next to nothing here, and costs points. Finale: maraging steel
  assert.ok(d.plan.risk.by.charge <= 0.001); assert.ok(pointsFor(at(4).order, sideOf({ ...d.d, make: { ...d.d.make!, charge: 'xray' } }, at(4).order)) < pointsFor(at(4).order, d)); const g = sideOf(setField({ ...choose(f.d, 'caseMat', 'maraging'), make: f.d.make }, 'wall', 1.3, true), at(9).order); assert.ok(g.r.pass && g.mass < f.mass && g.cost > f.cost && g.days > f.days && pointsFor(at(9).order, g) < pointsFor(at(9).order, f));
});
test('a design that answers its question and still comes back is told so', () => {
  const m = at(4), d = { ...m.chief, make: { ...m.chief.make!, look: 'none' as const } }, s = sideOf(d, m.order), shots = shotsOf(m, d); assert.ok(answered(m, s)); const back = shots.map((q, i) => (i < 5 ? { ...q, ok: false } : q)); assert.match(debriefOf(m, s, back).said.at(-1)!, /^You answered that question\. The batch came back for another reason/); assert.doesNotMatch(debriefOf(m, s, shots.map((q) => ({ ...q, ok: true }))).said.at(-1)!, /came back/);
});

const done = (m: Mission, total: number): Done => ({ code: m.code, title: m.order.title, customer: m.order.customer, level: 0, total, medal: medalFor(total)!, when: '2026-12-24T10:00:00.000Z', v: GENERATOR }), NOW = Date.parse('2026-12-24T10:00:00Z'), sent = (m: Mission) => sentOf(m.order, moneyOf(m.order, draftOf(m).plan.bill, 9, { state: 'rejected', total: 0 }, NOW));
test('the campaign shows what is done and what is next, and locks nothing', () => {
  let c = newCareer(), all = stagesOf(c); assert.deepEqual(all.filter((s) => s.next).map((s) => s.m.n), [1]); assert.ok(all.every((s) => !s.done && !s.back)); for (const s of all) assert.ok(readCode(s.m.code) && startFor(s.m.order), 'each can be opened from the start');
  c = record(record(c, done(at(1), 71)), done(at(3), 43)); all = stagesOf(c); assert.deepEqual(all.filter((s) => s.done).map((s) => [s.m.n, s.done!.medal]), [[1, 'silver'], [3, 'bronze']]); assert.deepEqual(all.filter((s) => s.next).map((s) => s.m.n), [2], 'the first that is still open');
  for (const m of MISSIONS) c = record(c, done(m, 85)); assert.ok(stagesOf(c).every((s) => s.done && !s.next)); assert.equal(rankOf(c).count, 9, 'they count for the rank');
  assert.ok(stagesOf({ ...newCareer(), back: [sent(at(2))] })[1].back); assert.ok(!stagesOf({ ...record(newCareer(), done(at(2), 60)), back: [sent(at(2))] })[1].back, 'delivered since');
});
test('results count in the career and in the books, also in another version of the generator', () => {
  const m = at(2), o = m.order, s = scoreOf(o, m.chief, null), money = moneyOf(o, chiefOf(m).plan.bill, 0, s, NOW), r = resultOf(o, s, NOW, undefined, money)!, c = record(newCareer(), r); assert.deepEqual(readCareer(JSON.stringify(c)), c); assert.deepEqual([booksOf(c).contracts, booksOf(c).turnover, booksOf(c).delivered], [1, money.pays * o.qty, o.qty]); assert.equal(standingOf(c, o.customer).n, 1);
  assert.equal(record(c, { ...r, v: GENERATOR + 1, total: 99, medal: 'platinum' }).done.length, 1, 'they do not come out of the generator, so they stay the same orders'); const lost = record(newCareer(), sent(m)); assert.deepEqual(readCareer(JSON.stringify(lost)), lost); assert.equal(booksOf(lost).back, 1); assert.deepEqual(record(lost, r).back, lost.back, 'the loss stays when the order is delivered after all: before version 8 it went, and a careless design that was sent again until it was taken earned more than a careful one');
  assert.equal(slotFor(m.code, NOW), null, 'the weekly table does not take them'); for (let i = 0; i < 60; i++) assert.ok(dailyOf(new Date(NOW + i * 864e5).toISOString().slice(0, 10)).level > 0);
});
test('a career of before opens as it was, and one of a later page keeps its codes', () => {
  const old: Career = { done: [{ ...done(at(1), 71), code: '0-demo' }, { ...done(at(1), 65), code: '2-0k3f9', level: 2 }], streak: { n: 2, best: 4, last: '2026-12-23' } }; assert.deepEqual(readCareer(JSON.stringify(old)), old);
  const later = { ...done(at(1), 65), code: 'd-4' }; assert.deepEqual(readCareer(JSON.stringify({ ...old, done: [later] })).done, [later]); assert.ok(stagesOf({ ...old, done: [later] }).every((s) => !s.done)); for (const code of ['c-', 'cc-1', 'c-1234567', '-1', 'C-1', 'c_1']) assert.equal(readCareer(JSON.stringify({ ...old, done: [{ ...later, code }] })).done.length, 0, code);
});
test('what a page from before the campaign drops from the career comes back from the second copy', () => {
  const full = record(record(record(newCareer(), { ...done(at(1), 65), code: '2-0k3f9', level: 2 }), done(at(1), 71)), done(at(5), 88)), copy = readCareer(JSON.stringify(campaignOf(full))); assert.deepEqual(copy.done.map((r) => r.code), ['c-1', 'c-5']);
  const older = { ...full, done: [...full.done.filter((r) => /^[0-3]-/.test(r.code)), { ...done(at(1), 50), code: '1-00001', level: 1 }] }, now = withCampaign(older, copy); assert.deepEqual(now.done.map((r) => [r.code, r.total]), [['2-0k3f9', 65], ['1-00001', 50], ['c-1', 71], ['c-5', 88]]); assert.deepEqual(withCampaign(full, copy), full, 'the same twice changes nothing'); assert.deepEqual(withCampaign(full, readCareer('nonsense')), full);
});
test('the design of a mission is kept like any other, and an older page never takes it for the demonstration', () => {
  const wall = (v: number) => setField(SANDBOX, 'wall', v), first = { call: { peak: 8, time: 3, impulse: 80 }, was: { peak: 8.1, time: 3.1, impulse: 79 }, points: 40, v: GENERATOR }, round = (desk: Desk, d: Parameters<typeof stowed>[1]) => JSON.parse(JSON.stringify({ v: GENERATOR, ...stowed(desk, d) }));
  let desk = turnTo(readDesk(null), '2-0k3f9', wall(2)).desk; desk = lockCall(turnTo(desk, 'c-3', wall(3)).desk, 'c-3', first); const s = round(desk, at(3).draft); assert.equal(s.code, '2-0k3f9', 'where an older page looks lies the last other order'); assert.deepEqual(readDesign(s.contract), wall(3)); assert.ok(!missionOf(s.code) && !s.jobs.some((j: { code: string }) => j.code === s.code));
  const back = unstowed(s) as Record<string, unknown>; assert.equal(back.code, 'c-3'); assert.deepEqual(readDesign(back.contract), at(3).draft); assert.deepEqual(readDesk(back), desk); assert.equal(callOf(readDesk(back), 'c-3')!.points, 40); assert.deepEqual(turnTo(readDesk(back), '2-0k3f9', at(3).draft).back, wall(3));
  const only = round(turnTo(readDesk(null), 'c-1', null).desk, at(1).draft); assert.equal(only.code, '0-demo'); assert.equal(only.contract, null, 'a first visit that began with the campaign'); assert.deepEqual(readDesign((unstowed(only) as Record<string, unknown>).contract), at(1).draft); assert.equal((unstowed(only) as Record<string, unknown>).code, 'c-1');
  const plain = round(turnTo(desk, '1-00001', at(3).draft).desk, wall(5)); assert.ok(!('on' in plain)); assert.equal(unstowed(plain), plain); assert.deepEqual(readDesk(plain).jobs.map((j) => j.code), ['c-3', '2-0k3f9', '0-demo'], 'another order on the desk: as before');
  const { on: _, ...older } = s; assert.equal(unstowed(older), older, 'an older page wrote last, and dropped the note'); for (const v of [null, 3, 'x', [], {}, { on: 'c-3' }, { on: 'c-3', jobs: 7 }, { on: 'c-3', jobs: [null, {}] }, { on: '2-0k3f9', jobs: [{ code: '2-0k3f9', d: SANDBOX }] }]) assert.equal(unstowed(v), v);
  const two = joined(turnTo(readDesk(null), 'c-2', wall(1)).desk, unstowed(s)); assert.equal(two.back, null); assert.equal(two.desk.code, 'c-2', 'a second tab, on another mission'); assert.deepEqual(two.desk.jobs.map((j) => j.code), ['c-3', '2-0k3f9', '0-demo']); assert.deepEqual(two.desk.jobs[0].d, at(3).draft); assert.equal(callOf(two.desk, 'c-3')!.points, 40); assert.deepEqual(joined(turnTo(readDesk(null), 'c-3', wall(1)).desk, unstowed(s)).back, at(3).draft, 'and one on the same');
});
test('a range that lies below zero is written as one, and the batch is read at a temperature that was fired', () => {
  const m = at(6), o = m.order, d = m.draft, bb = burnBackOf(d), r = review(d, bb, o), t = termsOf(null, o), shots = shotsOf(m), rows = resultsOf({ d, f: r.nominal, bb, tempC: 20, dry: r.mass.dry, order: o, made: { p: planOf(d, bb, t), t } }), sheet = sheetOf({ d, bb, order: o, sandbox: false, review: r, called: true, shots });
  assert.ok(o.tHot < 0, 'the order that this is about'); const said = JSON.stringify([rows, sheet, lotRows(lotReport(shots, o))]); assert.doesNotMatch(said, /\+[−-]/); assert.ok(said.includes('from −30 to −20 °C')); assert.equal(sheet.batch!.at, o.tHot);
  const i = sheet.runs.findIndex((q) => q.tempC === o.tHot), far = (label: string, run = i) => Math.abs(+sheet.batch!.rows.find((q) => q.label === label)!.at / +sheet.table.find((q) => q.label === label)!.v[run] - 1), at20 = sheet.runs.findIndex((q) => q.tempC === 20); assert.ok(far('Total impulse') < 0.01 && far('Action time') < 0.025, 'the batch and the table give the same motor, as far as its lot of propellant does (since version 7 a whole batch shares 0.8% of scatter in the burn rate)'); assert.ok(far('Action time', at20) > 0.04 && far('Action time', at20) > 2 * far('Action time'), `and not the one of +20 °C: ${far('Action time', at20)}`);
  // the windows write a temperature with degrees() too
  for (const dir of ['src/game', 'src/lib/game']) for (const f of readdirSync(dir).filter((q) => q.endsWith('.ts'))) assert.doesNotMatch(readFileSync(join(dir, f), 'utf8'), /\+\$\{[\w.]*[hH]ot[\w.]*\}/, f);
});
