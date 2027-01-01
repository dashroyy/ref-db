// What next? The one step after a batch, the line for a player who comes back, and the good moments of the company.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dayOf, newCareer, rankOf, record, type Career, type Done } from '../src/lib/game/career.ts';
import { CAPITAL, STANDINGS, growthOf, netOf, standingOf, type Money } from '../src/lib/game/company.ts';
import { CONTRACT, linesOf } from '../src/lib/game/contract.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { MOST_MOMENTS, afterBatch, knownTo, lessonOfLine, lessonOfLoss, medalAhead, momentsOf, onBench, onReturn, rankAhead, todayStep, type Batch, type Loss, type Step } from '../src/lib/game/next.ts';
import { GENERATOR, codeFor, dailyOf } from '../src/lib/game/orders.ts';
import { readFileSync } from 'node:fs';
import { MEDALS, medalFor } from '../src/lib/game/score.ts';

const DAY = '2026-12-30', at = (day: string) => `${day}T10:00:00.000Z`, money = (lost = 0, qty = 12, pays = 20000, cost = 15000): Money => ({ pays, qty, lost, bill: { case: qty * cost }, again: lost * cost, taken: true, total: 60, when: at(DAY) });
const done = (code: string, total: number, o: Partial<Done> = {}): Done => ({ code, title: 'Sled motor', customer: 'corrow', level: +code[0] || 0, total, medal: medalFor(total), when: at(DAY), v: GENERATOR, money: money(), ...o });
const of = (...all: Done[]) => all.reduce<Career>((c, r) => record(c, r), newCareer()), campaign = MISSIONS.map((m) => done(m.code, 70, { customer: m.order.customer, title: m.order.title })), today = codeFor(dailyOf(DAY).level, dailyOf(DAY).seed), demo = done(CONTRACT.code, 41, { customer: CONTRACT.customer });
const batch = (o: Partial<Batch> & { career: Career; code: string }): Step => afterBatch({ o: { code: o.code }, took: true, causes: [], called: true, day: DAY, lessons: [], ...o });

test('every step has one sentence or more, one button, and leads somewhere', () => {
  const steps = [batch({ code: '0-demo', career: of(demo) }), batch({ code: 'c-1', career: of(demo, campaign[0]) }), batch({ code: 'c-9', career: of(...campaign) }), batch({ code: '1-00abc', career: of(done('1-00abc', 70)) }), batch({ code: 'c-9', career: of(...campaign, done(today, 70, { daily: DAY })) }), batch({ code: '0-demo', took: false, career: newCareer() }), batch({ code: '0-demo', took: false, causes: ['heat'], career: newCareer() })];
  for (const s of steps) { assert.ok(s.text.length > 20 && /[.?]$/.test(s.text), s.text); assert.ok(s.button && s.button.length < 26, s.button); assert.doesNotMatch(s.text + s.button, /undefined|NaN|!|  /, s.text); assert.ok(s.go !== 'lesson' || LESSONS.some((l) => l.key === s.key)); assert.ok(s.go !== 'daily' || s.key === today); assert.ok(s.go !== 'campaign' || MISSIONS.some((m) => m.code === s.key)); }
});

test('after a delivery: the campaign, then the contract of the day, then the offers', () => {
  const first = batch({ code: '0-demo', career: of(demo) }); assert.equal(first.go, 'campaign'); assert.equal(first.key, 'c-1'); assert.equal(first.button, 'Begin the campaign');
  const second = batch({ code: 'c-1', career: of(demo, campaign[0]) }); assert.equal(second.key, 'c-2'); assert.equal(second.button, 'Next in the campaign'); assert.match(second.text, /2 of 9/); assert.equal(batch({ code: 'c-1', career: of(campaign[0], campaign[1], campaign[3]) }).key, 'c-3', 'the first one that is open, also behind a later one');
  const last = batch({ code: 'c-9', career: of(...campaign) }); assert.equal(last.go, 'daily'); assert.match(last.text, /^All nine contracts of the campaign are delivered/);
  const none = batch({ code: 'c-9', career: of(...campaign, done(today, 70, { daily: DAY })) }); assert.equal(none.go, 'offers'); assert.match(none.text, /rank/);
  // somebody who plays other orders gets today's first, and the campaign once that is delivered
  assert.equal(batch({ code: '1-00abc', career: of(done('1-00abc', 70)) }).go, 'daily'); assert.equal(batch({ code: today, career: of(done(today, 70, { daily: DAY })) }).go, 'campaign');
});

test('an empty call is spoken of, and a call that was made is not', () => {
  assert.match(batch({ code: '0-demo', called: false, career: of(demo) }).text, /call.*10 points/); assert.doesNotMatch(batch({ code: '0-demo', career: of(demo) }).text, /call/);
});

test('a batch that was sent back: the lesson about what most were lost to, once, and then the design again', () => {
  const lost: Loss[] = ['flaw', 'heat', 'heat', 'short'], back = (o: Partial<Batch>) => batch({ code: 'c-1', took: false, causes: lost, career: newCareer(), ...o }), s = back({}); assert.equal(s.go, 'lesson'); assert.equal(s.key, 'insulation'); assert.equal(back({ lessons: ['insulation'] }).go, 'improve', 'it is done already'); assert.equal(back({ causes: ['crack'] }).go, 'improve', 'there is no lesson on a crack'); assert.equal(back({ causes: [] }).go, 'improve');
});

test('each lesson that a line or a loss names is there', () => {
  let n = 0; const lines = [CONTRACT, ...MISSIONS.map((m) => m.order)].flatMap((o) => linesOf(o)).filter((l, i, all) => all.findIndex((q) => q.key === l.key) === i); for (const l of lines) { const q = lessonOfLine(l.key); if (q) { n++; assert.equal(lessonOfLine(l.key, [q.key]), null, 'not again'); } } assert.ok(n >= 7, `${n} lines have a lesson`); for (const c of ['flaw', 'thin', 'dome', 'heat'] as Loss[]) assert.ok(lessonOfLoss([c]), c); assert.equal(lessonOfLoss([]), null);
});

test('coming back: nothing on the same day, and one line on a later one', () => {
  const c = of(demo), back = (last: string, day = DAY, code = '0-demo', career = c) => onReturn({ last, day, career, code }); assert.equal(back(DAY), null); assert.equal(back('2026-12-31'), null, 'a clock that ran back'); assert.equal(back(''), null, 'no visit before');
  const s = back('2026-12-29')!; assert.match(s.text, /^There is a new contract of the day since yesterday\.\nNext in the campaign: 1 of 9, “[^”]+”\.$/); assert.doesNotMatch(s.text, /week/); assert.equal(s.go, 'campaign'); assert.match(back('2026-12-28')!.text, /since 28 December\./); const w = back('2026-12-25')!; assert.match(w.text, /^New week, new contract of the day\.\n/);
  const open = back('2026-12-29', DAY, 'c-1')!; assert.equal(open.go, 'daily', 'the order on the bench is not finished: only the news'); assert.equal(open.key, today); assert.match(open.text, /\nIt is of level \d, for [^.]+\.$/);
  const run = of(done('2-00001', 70, { daily: '2026-12-28', when: at('2026-12-28') }), done('2-00002', 70, { daily: '2026-12-29', when: at('2026-12-29') })); assert.match(back('2026-12-29', DAY, '3-00001', run)!.text, /3 days in a row/); assert.equal(todayStep(DAY).key, today); assert.equal(todayStep(DAY).go, 'daily');
});

test('the good moments: only what is new, the best news first, and never more than three', () => {
  const keys = (before: Career, r: Done, m = r.money!) => momentsOf(before, record(before, r), r, m).map((q) => q.key), bronze = done('0-demo', 41, { customer: 'halden', money: money(1, 12, 15000) });
  assert.deepEqual(keys(newCareer(), bronze), ['first', 'standing']); assert.deepEqual(momentsOf(newCareer(), newCareer(), null, money()), [], 'a batch that was sent back has none');
  const one = of(bronze); assert.deepEqual(keys(one, done('c-1', 62, { customer: 'tessaly' })), ['medal', 'profit', 'standing']); const two = of(bronze, done('c-1', 62, { customer: 'tessaly' })); assert.deepEqual(keys(two, done('1-00001', 45, { customer: 'halden' })), ['size', 'again'], 'a third contract makes it a works, and the customer came back');
  const same = done('1-00009', 45, { customer: 'halden', money: money(1) }), many = of(bronze, ...['1-00001', '1-00002', '1-00003', '1-00004', '1-00005'].map((k) => done(k, 45, { customer: 'corrow' })), ...['1-00006', '1-00007'].map((k) => done(k, 45, { customer: 'halden' }))); assert.deepEqual(keys(many, { ...same, code: '1-0000a' }), [], 'one more of the same is no news');
  const eight = of(...campaign.slice(0, 8)); assert.equal(momentsOf(eight, record(eight, campaign[8]), campaign[8], money())[0].key, 'campaign'); assert.ok(momentsOf(eight, record(eight, campaign[8]), campaign[8], money()).length <= MOST_MOMENTS);
  const red = of(done('1-00001', 45, { money: money(2, 12, 15000) })), black = done('1-00002', 45, { money: money(1, 12, 20000) }); assert.ok(netOf(black.money!) > 0); assert.ok(keys(red, black).includes('profit')); const run = of(done('2-00001', 45, { daily: '2026-12-29', when: at('2026-12-29') })); assert.ok(keys(run, done(today, 45, { daily: DAY, customer: 'halden' })).includes('run'));
});

test('a moment tells no more than the career does', () => {
  let c = newCareer(), told = 0; const who = ['halden', 'corrow', 'tessaly', 'osmund', 'sollen'];
  for (let i = 0; i < 40; i++) { const r = done(`1-${String(i).padStart(5, '0')}`, 40 + ((i * 17) % 60), { customer: who[(i * i) % 5], money: money(i % 4) }), next = record(c, r), m = momentsOf(c, next, r, r.money!); told += m.length; assert.ok(m.length <= MOST_MOMENTS);
    for (const q of m) { assert.doesNotMatch(q.head + q.text, /undefined|NaN|!|  /); if (q.key === 'size') assert.ok(growthOf(next).index > growthOf(c).index); if (q.key === 'standing') { const s = standingOf(next, r.customer as 'halden'); assert.ok(s.level > standingOf(c, r.customer as 'halden').level); assert.ok(q.head.toLowerCase().includes(STANDINGS[s.level].say.toLowerCase())); } if (q.key === 'medal') assert.ok(!c.done.some((d) => d.medal === r.medal)); }
    c = next; }
  assert.ok(told > 8 && told < 60, `${told} in 40 contracts`); assert.equal(knownTo(newCareer(), 'halden'), ''); assert.equal(knownTo(c, 'halden').length > 5, true); assert.equal(dayOf(at(DAY)), DAY);
});

test('a promotion and a new size stand in the report of the delivery that brought them, also when an old order is delivered better', () => {
  const three = [done('0-demo', 51, { customer: 'halden', money: money(1, 12, 15000) }), done('c-1', 81, { customer: 'tessaly' }), done('c-2', 67, { customer: 'varrick' })], four = done('2-00001', 74, { customer: 'penrose' }), c = of(...three), m = momentsOf(c, record(c, four), four, four.money!);
  assert.equal(m[0].key, 'rank'); assert.equal(m[0].head, 'Your rank is engineer now.'); assert.match(m[0].text, /^3 contracts at silver or better/); assert.equal(rankOf(record(c, four)).name, 'Engineer');
  const third = momentsOf(of(...three.slice(0, 2)), c, three[2], three[2].money!); assert.equal(third[0].key, 'size'); assert.match(third[0].head, /works now/);
  const again = done('0-demo', 71, { customer: 'halden' }); assert.equal(momentsOf(c, record(c, again), again, again.money!)[0].key, 'rank', 'from bronze to silver counts as well');
});

test('the report of a batch names the next medal and the points still missing', () => {
  // each medal below platinum has the one above it in sight, with whole points that really reach it
  for (let total = 0; total <= 100; total++) { const up = medalAhead(total), now = medalFor(total); if (now === 'platinum') { assert.equal(up, null, 'nothing above platinum'); continue; }
    assert.ok(up && up.left >= 1 && Number.isInteger(up.left)); assert.notEqual(up.key, now); assert.equal(medalFor(total + up.left), up.key, `${total} + ${up.left} is ${up.key}`); assert.equal(medalFor(total + up.left - 1), now, 'and one point less is not'); }
  const silver = MEDALS.find((m) => m.key === 'silver')!, gold = MEDALS.find((m) => m.key === 'gold')!; assert.deepEqual(medalAhead(silver.from - 23), { ...silver, left: 23 }); assert.equal(medalAhead(silver.from)!.key, 'gold'); assert.equal(medalAhead(gold.from - 0.4)!.left, 1, 'never “0 more”');
  // the page says it under the medal of a batch that was taken, and not under one that was sent back
  const page = readFileSync(new URL('../src/game/rack.ts', import.meta.url), 'utf8'); assert.match(page, /const ahead = took \? medalAhead\(s\.total\) : null;/); assert.match(page, /`\$\{ahead\.left\} more for \$\{ahead\.name\.toLowerCase\(\)\}`/);
});

test('the delivery that first fills the till for a machine says so, once', () => {
  const first = done('1-aaaaa', 45, { customer: 'halden', money: money(0, 8, 14000, 12500) }), c1 = record(newCareer(), first), second = done('1-bbbbb', 45, { customer: 'corrow', money: money(0, 10, 13500, 12000) }), c2 = record(c1, second), shop = { deals: 0, cheapest: CAPITAL + 22000 /* dearer than what a company starts with */ }, keys = (a: Career, b: Career, r: Done, t?: typeof shop) => momentsOf(a, b, r, r.money!, t).map((q) => q.key);
  assert.equal(netOf(first.money!), 12000); assert.ok(!keys(newCareer(), c1, first, shop).includes('machine'), '£12,000 is not enough yet'); const told = momentsOf(c1, c2, second, second.money!, shop).find((q) => q.key === 'machine')!; assert.ok(told, 'with £27,000 it is'); assert.match(told.head, /^There is money for a first machine\.$/); assert.match(told.text, /^£527,000 in hand\. Contracts, Company, Workshop: /);
  const third = done('1-ccccc', 45, { customer: 'quillon', money: money(0, 10, 12100, 12000) }), c3 = record(c2, third); assert.ok(!keys(c2, c3, third, shop).includes('machine'), 'not a second time'); assert.ok(!keys(c1, c2, second, { deals: 1, cheapest: CAPITAL + 22000 }).includes('machine'), 'not for who has dealt in machines'); assert.ok(!keys(c1, c2, second).includes('machine'), 'and not where the page knows no workshop');
  const page = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8'); assert.match(page, /momentsOf\(past, career, done, money, \{ deals: shop\(\)\.all\.deals\.length, cheapest: Math\.min\(\.\.\.MACHINES\.map\(\(m\) => m\.price\)\), other: firm\(\)\.beside\(\) \}\)/);
});

test('a delivered contract on the bench says what it brought and what follows, not only “Not checked yet”', () => {
  const c0 = newCareer(); assert.equal(onBench(c0, '1-aaaaa', DAY), null, 'not delivered: nothing to say');
  const one = record(c0, done('1-aaaaa', 37, { customer: 'halden' })), a = onBench(one, '1-aaaaa', DAY)!; assert.equal(a.say, 'Delivered: 37 points, bronze. 23 more for silver.'); assert.ok(['campaign', 'daily', 'offers'].includes(a.step.go), 'a way on, never “improve”: the design is on the bench already'); assert.ok(a.step.button.length > 0);
  const top = record(c0, done('1-bbbbb', 97, { customer: 'halden' })); assert.equal(onBench(top, '1-bbbbb', DAY)!.say, 'Delivered: 97 points, platinum.'); assert.equal(onBench(top, '1-zzzzz', DAY), null, 'another contract');
  // the first contract leads into the campaign, with the words of its report
  const demo = record(c0, done(CONTRACT.code, 51, { customer: 'halden' })), d0 = onBench(demo, CONTRACT.code, DAY)!; assert.equal(d0.step.go, 'campaign'); assert.equal(d0.step.button, 'Begin the campaign'); assert.equal(d0.step.button, batch({ career: demo, code: CONTRACT.code }).button, 'as after its batch');
  // a campaign contract leads to the next one of the campaign, as the report of its batch does
  const first = MISSIONS[0], camp = record(c0, done(first.code, 61, { customer: first.order.customer })), b = onBench(camp, first.code, DAY)!; assert.equal(b.step.go, 'campaign'); assert.equal(b.step.key, MISSIONS[1].code); assert.match(b.say, /^Delivered: 61 points, silver\. 19 more for gold\.$/);
  // the page: the foot of the contract shows it while the design is not checked, with the one blue key on the step that follows as long as the design is untouched
  const page = readFileSync(new URL('../src/game/panel.ts', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/game/looktest.ts', import.meta.url), 'utf8');
  assert.match(page, /: !now \? \(done_ \? \[h\('span', \{ className: 'ok' \}, done_\.say\), h\('div', \{ className: 'row', 'data-k': 'onward' \}, h\('button', \{ type: 'button', className: on\.contract\.past\.length \? '' : 'main', onclick: done_\.go \}, done_\.button\)\)\] : \['Not checked yet\.'\]\)/);
  assert.match(main, /delivered: \(\) => \{ const s = onBench\(board\.career\(\), panel\.order\.code, dayOf\(\)\); return s && \{ say: s\.say, button: s\.step\.button, go: \(\) => follow\(s\.step\) \}; \}/);
});

test('a delivery that counts for the rank says how far the next rank is', () => {
  const c0 = newCareer(), bronze = record(c0, done('1-aaaaa', 40, { customer: 'halden' })); assert.equal(rankAhead(c0, bronze), '', 'a bronze one does not count');
  const one = record(bronze, done('1-bbbbb', 64, { customer: 'corrow' })), r = rankOf(one).next!; assert.equal(rankAhead(bronze, one), `${r.left} more ${r.left === 1 ? 'contract' : 'contracts'} at silver or better for the rank of ${r.name.toLowerCase()}.`); assert.match(rankAhead(bronze, one), /^\d+ more contracts? at silver or better for the rank of [a-z ]+\.$/);
  assert.equal(rankAhead(one, record(one, done('1-bbbbb', 66, { customer: 'corrow' }))), '', 'the same contract again is no step'); let c = one, last = ''; for (let i = 0; i < 80 && rankOf(c).next; i++) { const n = record(c, done(`2-${String(i).padStart(5, '0')}`, 70, { customer: 'halden' })); last = rankAhead(c, n); c = n; } assert.equal(rankOf(c).next, null); assert.equal(last, '', 'nothing above the highest rank');
  const page = readFileSync(new URL('../src/game/rack.ts', import.meta.url), 'utf8'); assert.match(page, /\.\.\.\(took && out\.rank \? \[h\('p', \{ className: 'hint rank-on', 'data-k': 'rank-on' \}, out\.rank\)\] : \[\]\)/);
});
