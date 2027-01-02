// Money that means something, and the report of a delivery: where the machines count is said in one plain line with a way there, a campaign delivery says what the same batch would have cost with them, a loss
// on a first order is no bad news, the board says what a delivery pays for the whole batch, and the one line that decided the medal stands right under it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { batchPays, countAt, lossOf, payOf, type Money } from '../src/lib/game/company.ts';
import { burnBackOf, deliver } from '../src/lib/game/contract.ts';
import { DECIDED_WORDS, decidedOf, sealedDecided } from '../src/lib/game/decided.ts';
import { figureOf } from '../src/lib/game/figureof.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { CALL_SHARE, tally } from '../src/lib/game/score.ts';
import { wordFor } from '../src/lib/game/words.ts';
import { COUNTS, floorOf, withMachines } from '../src/lib/game/workshop.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), sums = (s: string) => [...s.matchAll(/£([\d,]+)/g)].map((q) => +q[1].replace(/,/g, ''));

test('the workshop says in its first line where the machines count, with a key that opens such a contract, and the rule itself has not moved', () => {
  for (const w of ['contract of the day', 'offers', 'sandbox', 'campaign', 'lessons', 'weekly table', 'standard shop', 'comparable']) assert.ok(COUNTS.includes(w), w); assert.ok(COUNTS.split(/\.\s/).length <= 2 && COUNTS.length < 230 && !/!/.test(COUNTS), 'one plain line');
  const floor = src('game/shopfloor.ts'), i = floor.indexOf("h('h3', {}, 'Workshop')"); assert.match(floor.slice(i, i + 420), /className: 'fl-where', 'data-k': 'where' \}, h\('b', \{\}, COUNTS\), \.\.\.\(hooks\.counts \? \[' ', h\('button', \{ type: 'button', id: 'b-counts', textContent: 'Open the contract of the day'/, 'the first thing under the heading');
  assert.match(src('game/board.ts'), /counts: \(\) => \{ turn\('contracts'\); const q = dailyOf\(day\), box = win\.body\.querySelector<HTMLElement>\(`\.deal\[data-code='\$\{codeFor\(q\.level, q\.seed\)\}'\]`\)/); assert.match(src('game/board.ts'), /box\.scrollIntoView\(\{ block: 'nearest' \}\); box\.previousElementSibling\?\.scrollIntoView\(\{ block: 'nearest' \}\);/, 'the window itself stays where it is');
  assert.match(src('game/workshop.ts'), /what === 'sandbox' \? \(v\.trial \? floor : undefined\) : missionOf\(what\) \? undefined : floor/, 'campaign and lessons are made in the standard shop: medals stay comparable');
});

test('the report of a campaign delivery says what the same batch would have cost with the machines of the player', () => {
  const m = MISSIONS[2], d = m.chief, o = m.order, lot = deliver(d, o, burnBackOf(d)); assert.equal(withMachines(lot, o.qty, 0, []), null, 'nothing to say without a machine'); assert.equal(withMachines(lot, o.qty, 0, ['digital']), null, 'or with one that needs another first');
  const one = withMachines(lot, o.qty, 1, ['bench'])!, three = withMachines(lot, o.qty, 1, ['bench', 'jigs', 'tank'])!; assert.ok(one.saves > 5000 && three.saves > one.saves); assert.equal(one.was, three.was); assert.equal(one.was - one.is, one.saves); for (const v of [one.was, one.is, one.saves]) assert.equal(v % 10, 0, 'whole £10');
  assert.ok(Math.abs(one.was - (Math.round(lot.made.bill.total) + lot.made.bill.each)) <= 20, 'what the batch cost in the standard shop, with the new motor for the one that was lost'); assert.deepEqual(sums(one.says), [one.is, one.was, one.saves]); assert.match(one.says, /^With your machine the same batch would have cost £[\d,]+ instead of £[\d,]+: £[\d,]+ less\. The campaign is made in the standard shop; in the other contracts it counts\.$/); assert.match(three.says, /^With your 3 machines .* they count\.$/);
  // priced on the floor of the player it is the bill of that floor for the same motors and the same work done again
  const own = deliver(d, o, burnBackOf(d), o.seed, floorOf(['bench'])); assert.ok(own.made.bill.each < lot.made.bill.each); assert.ok(Math.abs(withMachines(lot, o.qty, 0, ['bench'])!.is - own.made.bill.total) < 0.01 * own.made.bill.total, 'near what the batch costs when it is made there');
  const idle = withMachines(lot, o.qty, 0, ['rig'])!; assert.equal(idle.saves, 0); assert.match(idle.says, /would have cost the same: it does not work on a motor like this one\./, 'a rig for proof tests, and a motor without one');
  const look = src('game/looktest.ts'); assert.match(look, /machines: missionOf\(o\.code\) \? \(withMachines\(batch, o\.qty, lost, shop\(\)\.owned\)\?\.says \?\? ''\) : ''/, 'only for the campaign: elsewhere the machines have made the batch'); assert.match(src('game/rack.ts'), /out\.machines \? \[h\('p', \{ className: 'hint own-shop'/);
});

test('a loss on one of the first orders is no bad news: the line is not red, and one sentence says what brings a profit', () => {
  const m = (o: Partial<Money>): Money => ({ pays: 18170, qty: 8, lost: 0, bill: { case: 100000, charge: 46590 }, again: 0, taken: true, total: 53, when: '2026-12-26T00:00:00.000Z', ...o });
  assert.deepEqual(lossOf(m({}), true), { mild: true, tip: 'A loss on one of the first orders is normal. A profit comes when one motor costs less than the £18,170 that the customer pays for it.' }); assert.deepEqual(lossOf(m({})), { mild: false, tip: 'A profit comes when one motor costs less than the £18,170 that the customer pays for it.' });
  assert.match(lossOf(m({ lost: 1, again: 15000 })).tip, /pays for it, and none is lost\.$/); assert.deepEqual(lossOf(m({ bill: { case: 100000 } }), true), { mild: false, tip: '' }, 'a batch that earned money'); assert.deepEqual(lossOf(m({ taken: false }), true), { mild: false, tip: '' }, 'a batch that came back has its own words');
  const co = src('game/company.ts'); assert.match(co, /const loss = lossOf\(m, career\(\)\.done\.length <= EARLY\)/); assert.match(co, /className: net < 0 && !loss\.mild \? 'bad' : ''/); assert.match(co, /const EARLY = 2;/);
});

test('the board says beside each contract what a delivery pays for the whole batch', () => {
  for (const m of MISSIONS) assert.equal(batchPays(m.order), payOf(m.order) * m.order.qty); assert.equal(batchPays(MISSIONS[5].order), 6212000, 'the four hundred motors of the sixth contract, and £200,000 for the design since version 9'); assert.ok(batchPays(MISSIONS[2].order) > 20 * batchPays(MISSIONS[6].order) / 4, 'a batch of four hundred pays far more than one of forty');
  assert.match(src('game/board.ts'), /h\('dt', \{\}, 'You are paid'\), h\('dd', \{\}, o \? paysOf\(o, firm\(\)\.more\(o\)\) : blank\(90\)\)/); assert.match(src('game/letter.ts'), /`\$\{pounds\(batchPays\(o\)\)\}, or \$\{pounds\(payOf\(o\)\)\} for each motor`/); const c = src('game/campaign.ts'); assert.match(c, /h\('small', \{ className: 'pays', title: `A delivery pays \$\{paid\} for the whole batch of \$\{m\.order\.qty\.toLocaleString\('en-GB'\)\}` \}, `pays \$\{paid\}`\)/); assert.match(c, /A delivery pays \$\{paid\}\. \$\{words\(s\)\}/, 'and whoever hears the page hears it too');
  assert.match(src('pages/game/index.astro'), /\.stage > summary \{ display: grid; grid-template-columns: 1\.6rem 6rem minmax\(0, 1\.4fr\) minmax\(0, 1fr\) 9rem auto 1\.2rem;/);
});

test('the one line that decided the medal stands right under it, with the word whose meaning and picture go with it', () => {
  const o = MISSIONS[3].order, score = (bid: { mass: number; cost: number; days: number; lost: number }, call: number, lost = 0) => tally(o, { pass: true, bid, call, ended: { lost, qty: o.qty } }), r = o.rival;
  // an order of the campaign: its decision, answered or still open, and more further down
  for (const m of MISSIONS) { assert.ok(Object.hasOwn(DECIDED_WORDS, m.phase), m.name); for (const answered of [true, false]) { const d = decidedOf(score(r, 50), { phase: m.phase, what: 'the joint of the closure', answered }); assert.equal(d.what, 'the joint of the closure'); assert.equal(d.word, DECIDED_WORDS[m.phase]); assert.equal(d.mark, answered ? 'ok' : 'open'); assert.equal(d.say, answered ? 'You answered it.' : 'It is still open.'); assert.ok(d.more); } }
  for (const w of new Set([...Object.values(DECIDED_WORDS), 'Total mass', 'Cost of one motor', 'Working days', 'Motors lost', 'Your call'])) assert.ok(wordFor(w), `${w} has no meaning to show`); assert.ok(['Port shape', 'Motors lost', 'Your call'].every((w) => figureOf(w)), 'and where a word has a picture, the card brings it');
  // any other order: the line of the score that left most points, the call among them
  const dear = decidedOf(score({ ...r, cost: 1.6 * r.cost }, 100)); assert.equal(dear.what, 'the cost'); assert.equal(dear.word, 'Cost of one motor'); assert.match(dear.say, /^Most points were left there: \d+ of the \d+ that it can bring\.$/); assert.ok(!dear.more && !dear.mark);
  const call = decidedOf(score({ mass: 0.5 * r.mass, cost: 0.5 * r.cost, days: 0.5 * r.days, lost: 0 }, 0)); assert.equal(call.what, 'your call'); assert.equal(call.say, `Most points were left there: ${100 * CALL_SHARE} of the ${100 * CALL_SHARE} that it can bring.`);
  // a motor was lost and its cause is still open: the line stays at the top, and says what it was about without how it went
  const open = sealedDecided(decidedOf(score(r, 50), { phase: 'motor', what: 'the shape of the charge', answered: true })); assert.equal(open.what, 'the shape of the charge'); assert.equal(open.mark, undefined); assert.doesNotMatch(open.say, /answered|still open/); assert.deepEqual(sealedDecided(dear), dear, 'what the score alone decided gives nothing away'); assert.match(src('game/rack.ts'), /const decided = dec \? \[/);
  const back = decidedOf(score(r, 80, o.qty), { phase: 'feature', what: 'the joint of the closure', answered: true }); assert.equal(back.what, 'the motors that were lost'); assert.equal(back.word, 'Motors lost'); assert.match(back.say, /came back\.$/);
  const rack = src('game/rack.ts'), i = rack.indexOf("took ? h('div', { className: 'prize' }"), j = rack.indexOf('...decided, firm().line('); assert.ok(i > 0 && j > i && j - i < 900, 'right under the medal, before the money'); assert.match(rack, /h\('b', \{\}, 'What decided it: '\), \.\.\.termAs\(dec\.what, dec\.word\)/); assert.match(rack, /const dec = out\.decided && wait && took \? sealedDecided\(out\.decided\) : out\.decided/, 'while a cause is still open it says what it was about, and not how it went, which would give the cause away');
  assert.match(src('game/looktest.ts'), /decided: decidedOf\(score, decisionOf\(o\.code, side, all\)\)/); assert.match(src('game/campaign.ts'), /return \{ phase: m\.phase, what: d\.what, answered: d\.answered \}/); assert.match(src('pages/game/index.astro'), /\.decided \{ margin: 1\.2rem 0 0;/);
});

test('money moves: the result of a batch and the till of the workshop run to their sum, and a machine is set down', () => {
  // the count: nothing at the start, all of it at the end and after it, never back, most of the way in the first half
  for (const span of [16240, -1065, 22000, 7, 0]) { assert.equal(countAt(span, 0), 0); assert.equal(countAt(span, 1), span); assert.equal(countAt(span, 3), span); assert.equal(countAt(span, -1), 0); let was = 0; for (let f = 0; f <= 1.0001; f += 0.05) { const v = countAt(span, f); assert.ok(Math.abs(v) >= Math.abs(was) && Math.abs(v) <= Math.abs(span) && Number.isInteger(v)); was = v; } }
  assert.ok(countAt(1000, 0.5) > 800, 'fast at first, slow at the end');
  // the pages: the figure in the first sentence of the report counts and ends on the very words of the sentence; the till of the workshop runs from what it held; the bought machine is set down once; sounds are asked for by name; and with less movement all of it stands still
  const dom = readFileSync(new URL('../src/game/dom.ts', import.meta.url), 'utf8'), firm = readFileSync(new URL('../src/game/company.ts', import.meta.url), 'utf8'), floor = readFileSync(new URL('../src/game/shopfloor.ts', import.meta.url), 'utf8'), rack = readFileSync(new URL('../src/game/rack.ts', import.meta.url), 'utf8'), css = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8');
  assert.match(dom, /e\.textContent = say\(to\); if \(calmNow\(\) \|\| from === to\) return;/, 'the end is said first, and alone when less movement is asked for'); assert.match(firm, /countTo\(fig, 0, Math\.abs\(net\), \(v\) => \(v === Math\.abs\(net\) \? sum\[2\] : pounds\(10 \* Math\.round\(v \/ 10\)\)\), countAt\)/);
  assert.match(floor, /set = done && what === 'buy' && !calmNow\(\) \? at : '';/); assert.match(floor, /cue\(what === 'buy' \? 'bought' : 'sold'\)/); assert.match(floor, /countTo\(cell, had, cashOf\(result\(\), shop\(\)\.all\), pounds, countAt\)/);
  assert.match(rack, /if \(net\) cue\(net > 0 \? 'money-in' : 'money-out', \{ wait: 1\.1 \}\);/); assert.match(rack, /if \(out\.decided\?\.mark === 'ok'\) cue\('answered', \{ wait: 1\.5 \}\);/); assert.match(rack, /m\.key === 'rank' \|\| m\.key === 'size'\)\) cue\('rank-up', \{ wait: 1\.9 \}\);/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.bay\.new \{ animation: none; \} \}/);
});
