// The home pages of the board: where the older pages lead, what waits under "More", the campaign's total against the chief engineers, the next goal and the lines of the page "Company".
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPITAL } from '../src/lib/game/company.ts';
import { readFileSync } from 'node:fs';
import { chiefOf, pointsFor } from '../src/lib/game/campaign.ts';
import { newCareer, readCareer, record, type Career, type Done } from '../src/lib/game/career.ts';
import { CONTRACT } from '../src/lib/game/contract.ts';
import { AHEAD_SAY, CHIEFS, CHIEFS_SAY, MORE_AFTER, PARTS, closingOf, folded, goalOf, partsOf, placeOf, sayLeft, saySum, sumOf, weighsMost, type Stand } from '../src/lib/game/home.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { GENERATOR, codeFor, dailyOf } from '../src/lib/game/orders.ts';
import { medalFor } from '../src/lib/game/score.ts';
import { MACHINES } from '../src/lib/game/workshop.ts';

const DAY = '2026-12-30', NOW = Date.parse(`${DAY}T10:00:00Z`), at = (day: string) => `${day}T10:00:00.000Z`, done = (code: string, total: number, o: Partial<Done> = {}): Done => ({ code, title: 'Sled motor', customer: 'corrow', level: +code[0] || 0, total, medal: medalFor(total), when: at(DAY), v: GENERATOR, ...o });
const of = (...all: Done[]) => all.reduce<Career>((c, r) => record(c, r), newCareer()), nine = (total: (code: string) => number) => MISSIONS.map((m) => done(m.code, total(m.code), { customer: m.order.customer, title: m.order.title })), demo = done(CONTRACT.code, 51, { customer: CONTRACT.customer }), today = codeFor(dailyOf(DAY).level, dailyOf(DAY).seed);
const stand = (career: Career, o: Partial<Stand> = {}): Stand => ({ career, day: DAY, cash: 0, owned: [], held: 0, awards: 52, flyEnds: 0, flew: null, now: NOW, ...o }), plain = (t: string) => { assert.doesNotMatch(t, /undefined|NaN|Infinity|null|\[object|!|  |\.\./, t); assert.ok(t.length > 3, t); };
const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('the points of the chief engineers are those that their nine motors bring as offers', () => {
  assert.deepEqual(Object.keys(CHIEFS), MISSIONS.map((m) => m.code)); for (const m of MISSIONS) assert.equal(CHIEFS[m.code], pointsFor(m.order, chiefOf(m)), `${m.code}: put ${pointsFor(m.order, chiefOf(m))} into CHIEFS of lib/game/home.ts`);
  assert.equal(sumOf(newCareer()).chiefs, Object.values(CHIEFS).reduce((a, b) => a + b, 0)); for (const p of Object.values(CHIEFS)) assert.ok(p >= 60 && p <= 90, 'silver at least, and no call in it');
});

test('the four pages, and every older name still leads somewhere', () => {
  for (const p of ['contracts', 'campaign', 'company', 'community'] as const) assert.deepEqual(placeOf(p), { page: p });
  assert.deepEqual(placeOf('career'), { page: 'company', part: 'career' }); assert.deepEqual(placeOf('accounts'), { page: 'company', part: 'accounts' }); assert.deepEqual(placeOf('workshop'), { page: 'company', part: 'workshop' }); assert.deepEqual(placeOf('week'), { page: 'company', part: 'week' }); assert.deepEqual(placeOf('awards'), { page: 'company', part: 'awards' });
  assert.deepEqual(placeOf('online'), { page: 'community', online: true }); assert.deepEqual(placeOf('online', false), { page: 'company', part: 'week' }, 'without a service there is no community: the week has what is left'); assert.deepEqual(placeOf('community', false), { page: 'company' }); assert.deepEqual(placeOf('nowhere'), { page: 'contracts' });
  assert.deepEqual(PARTS.map((p) => p.name), ['Career', 'Achievements', 'Accounts', 'Workshop', 'This week'], 'the old names are the headings');
  // the board has these four tabs and no other, and the old ones are parts
  const board = src('game/board.ts'); assert.match(board, /TABS: \[Page, string\]\[\] = \[\['contracts', 'Contracts'\], \['campaign', 'Campaign'\], \['company', 'Company'\], \.\.\.\(SERVICE \? \[\['community', 'Community'\] as \[Page, string\]\] : \[\]\)\]/); for (const t of ['Online now', 'Accounts', 'Workshop', 'This week', 'Career']) assert.doesNotMatch(board, new RegExp(`\\['\\w+', '${t}'\\]`), `${t} is no tab`);
});

test('"More" is folded until three contracts are delivered', () => {
  assert.equal(MORE_AFTER, 3); assert.ok(folded(newCareer())); assert.ok(folded(of(demo, done('c-1', 40)))); assert.ok(!folded(of(demo, done('c-1', 40), done('c-2', 40)))); assert.ok(folded(of(demo, done('c-1', 40), done('c-1', 70))), 'the same contract twice is one contract');
  assert.ok(folded(readCareer('{"done":[{"code":"0-demo","title":"t","customer":"halden","level":0,"total":51,"medal":"bronze","when":"2026-12-01T10:00:00.000Z"}],"streak":{"n":0,"best":0,"last":""}}')), 'a career from before loads as it was');
});

test('the row of a contract names the line that counts most', () => {
  assert.equal(weighsMost({ mass: 20, cost: 20, days: 45, reliability: 15 }), 'Above all: delivery, 45%'); assert.equal(weighsMost({ mass: 25, cost: 25, days: 25, reliability: 25 }), 'Above all: weight, 25%', 'of equal ones the first'); assert.equal(weighsMost({ mass: 15, cost: 20, days: 20, reliability: 45 }), 'Above all: few failures, 45%'); assert.equal(weighsMost({ mass: 15, cost: 40, days: 20, reliability: 25 }), 'Above all: cost, 40%');
  assert.equal(sayLeft(4 * 864e5 + 8 * 36e5), '4 days 8 h'); assert.equal(sayLeft(864e5), '1 day 0 h'); assert.equal(sayLeft(3 * 36e5 + 12 * 6e4), '3 h 12 min'); assert.equal(sayLeft(1), '1 min'); assert.equal(sayLeft(-5), '0 min');
});

test('the campaign has a total, and a mark where the player is ahead of the chief engineer', () => {
  const none = sumOf(newCareer()); assert.deepEqual({ yours: none.yours, of: none.of, delivered: none.delivered, ahead: none.ahead, all: none.all, beaten: none.beaten }, { yours: 0, of: 900, delivered: 0, ahead: [], all: false, beaten: false });
  const two = sumOf(of(demo, done('c-1', 37), done('c-2', 72), done('2-abcde', 99))); assert.equal(two.yours, 109, 'only the nine count'); assert.equal(two.delivered, 2); assert.deepEqual(two.ahead, ['c-2'], '72 against 71'); assert.match(saySum(two), /^109 of 900 points from 2 of 9 contracts\. The chief engineers’ nine motors: \d+\.$/);
  const level = sumOf(of(...nine((k) => CHIEFS[k]))); assert.equal(level.yours, level.chiefs); assert.ok(level.all && !level.beaten); assert.deepEqual(level.ahead, [], 'level is not ahead');
  const best = sumOf(of(...nine((k) => CHIEFS[k] + 1))); assert.ok(best.all && best.beaten); assert.equal(best.ahead.length, 9); assert.match(saySum(best), /^\d+ of 900 points\. The chief/);
  const back: Career = { ...newCareer(), back: [{ code: 'c-3', title: 't', customer: 'quillon', level: 0, money: { pays: 1, qty: 1, lost: 1, bill: {}, again: 0, taken: false, total: 0, when: at(DAY) } }] }; assert.equal(sumOf(back).delivered, 0, 'a batch that was sent back is no delivery'); plain(CHIEFS_SAY); plain(AHEAD_SAY);
});

test('the letter that closes the campaign reads the totals', () => {
  const low = closingOf(sumOf(of(...nine(() => 40)))), some = closingOf(sumOf(of(...nine((k) => (k === 'c-1' || k === 'c-7' ? 80 : 50))))), one = closingOf(sumOf(of(...nine((k) => (k === 'c-4' ? 80 : 50))))), all = closingOf(sumOf(of(...nine(() => 91))));
  for (const l of [low, some, one, all]) { assert.equal(l.text.length, 3); for (const t of [l.head, ...l.text, l.from, l.goal]) plain(t); assert.ok(l.text.join(' ').length < 520, 'short enough for a phone'); }
  assert.match(low.text[1], /^Your nine come to 360 points, ours to 615\. On none of the nine/); assert.match(low.goal, /0 of 9 so far\.$/); assert.match(some.text[1], /On two of the nine your motor is the better offer, and we have looked at those twice\./); assert.match(one.text[1], /On one of the nine .* that one twice/); assert.match(some.goal, /2 of 9 so far/);
  assert.match(all.text[1], /you are 204 ahead on the whole\. On all nine/); assert.match(all.goal, /^You are ahead of the chief engineer on every contract\.$/); assert.notEqual(all.head, low.head); assert.equal(new Set([low, some, all].map((l) => l.text.join())).size, 3, 'three endings, three letters');
});

test('one next goal: the first contract, the campaign, the contract of the day, the chief engineers, then the offers', () => {
  const first = goalOf(newCareer(), DAY); assert.equal(first.go, 'first'); const begin = goalOf(of(demo), DAY); assert.equal(begin.go, 'campaign'); assert.equal(begin.key, 'c-1'); assert.equal(begin.button, 'Begin the campaign');
  const next = goalOf(of(demo, done('c-1', 40), done('c-2', 40), done('c-4', 40)), DAY); assert.equal(next.key, 'c-3', 'the first one that is open'); assert.equal(next.button, 'Next in the campaign'); assert.match(next.text, /^Next in the campaign: 3 of 9, “/);
  const daily = goalOf(of(...nine(() => 40)), DAY); assert.equal(daily.go, 'daily'); assert.equal(daily.key, today); assert.match(daily.text, /level [123], for [A-Z]/);
  const chiefs = goalOf(of(...nine((k) => (k === 'c-1' ? 99 : 40)), done(today, 70, { daily: DAY })), DAY); assert.equal(chiefs.go, 'chiefs'); assert.equal(chiefs.key, 'c-2', 'the first one on which the chief is ahead'); assert.match(chiefs.text, /still ahead on 8 of the 9/);
  const offers = goalOf(of(...nine(() => 95), done(today, 70, { daily: DAY })), DAY); assert.equal(offers.go, 'offers'); assert.match(offers.text, /rank/);
  for (const g of [first, begin, next, daily, chiefs, offers]) { plain(g.text); assert.ok(g.button.length > 3 && g.button.length < 26, g.button); assert.match(g.text, /\.$/); }
});

test('each part of the page "Company" says in one line where the player stands', () => {
  const fresh = partsOf(stand(newCareer())); assert.deepEqual(fresh.map((p) => p.key), PARTS.map((p) => p.key)); const say = (all: typeof fresh, k: string) => all.find((p) => p.key === k)!.line; for (const p of fresh) plain(p.line);
  assert.equal(say(fresh, 'career'), 'No contract is finished yet.'); assert.equal(say(partsOf(stand(newCareer(), { cash: CAPITAL })), 'accounts'), 'You start with £500,000.'); assert.equal(say(partsOf(stand(of(demo), { cash: -900 })), 'accounts'), '−£900 in hand. You can go on, or start again.'); assert.equal(say(fresh, 'awards'), '0 of 52.'); assert.equal(say(fresh, 'week'), '0 of 7 contracts of the day delivered.');
  const cheap = [...MACHINES].sort((a, b) => a.price - b.price)[0]; assert.equal(say(fresh, 'workshop'), `£0 of £${cheap.price.toLocaleString('en-GB')} for a first machine.`); assert.equal(say(partsOf(stand(newCareer(), { cash: -900 })), 'workshop'), `£0 of £${cheap.price.toLocaleString('en-GB')} for a first machine.`, 'a loss is not shown as a way to a machine');
  const some = partsOf(stand(of(demo, done('c-1', 70), done(today, 61, { daily: DAY }), done('1-old', 80, { daily: '2026-12-20' })), { cash: 300000, held: 15, flyEnds: NOW + 4 * 864e5 + 8 * 36e5, flew: 6410.4 })); for (const p of some) plain(p.line);
  assert.equal(say(some, 'career'), '4 finished contracts, each to take again.'); assert.equal(say(partsOf(stand({ ...of(demo), streak: { n: 3, best: 5, last: DAY } })), 'career'), '1 finished contract, each to take again. 3 days in a row.'.replace('contract, each', 'contract, each')); assert.equal(say(partsOf(stand({ ...of(demo), streak: { n: 3, best: 5, last: '2026-12-01' } })), 'career'), '1 finished contract, each to take again.', 'a row that has ended is not said'); assert.equal(say(some, 'accounts'), '£300,000 in hand.'); assert.equal(say(some, 'awards'), '15 of 52.'); assert.match(say(some, 'workshop'), /^There is money for a first machine: [a-z -]+, £220,000\.$/);
  assert.equal(say(some, 'week'), '1 of 7 contracts of the day delivered. The fly-off ends in 4 days 8 h: you are in with 6,410 m.', 'a daily of another week is not of this one'); assert.match(say(partsOf(stand(newCareer(), { flyEnds: NOW + 36e5 })), 'week'), /The fly-off ends in 1 h 0 min\.$/);
  const owner = partsOf(stand(of(demo), { cash: 10, owned: ['rig'] })); assert.match(say(owner, 'workshop'), /^1 of 14 machines\. £10 of £220,000 for the next one\.$/); /* the jigs, the cheapest that is left: £28,000 until January 2027, and ten times its £22,000 since version 8 */ assert.equal(say(partsOf(stand(of(demo), { owned: MACHINES.map((m) => m.key) })), 'workshop'), 'All 14 machines are yours.');
  const line = partsOf(stand(of(demo), { cash: 1e6, owned: MACHINES.map((m) => m.key).filter((k) => k !== 'jigs' && k !== 'line') })); assert.match(say(line, 'workshop'), /^12 of 14 machines\. There is money for the next one: assembly jigs, £220,000\.$/, 'the assembly line needs the jigs first, though both are missing');
});

test('the board follows these rules: what is folded, where a name leads, and when the campaign closes', () => {
  const board = src('game/board.ts'), campaign = src('game/campaign.ts'), css = src('pages/game/index.astro');
  assert.match(board, /few = folded\(c\)/); assert.match(board, /const rest = few \? \[h\('details', \{ className: 'bd-more', open: more \?\? \(!!typed \|\| !!waits\)/, '"More" is a fold for a new company, and open when a duel waits or a code was typed'); assert.match(board, /: \[\.\.\.specials, lead\('More'\), rows\(\.\.\.others\)\]/, 'and laid open after that');
  assert.match(board, /rows\(job\(daily, 'Contract of the day', true\), \.\.\.\(SERVICE && n \? \[tableRow_\(\)\] : \[\]\), \.\.\.\(few \? \[\] : \[puzzleRow\]\), \.\.\.\(hooks\.flyoff \? \[fly\(\)\] : \[\]\)\)/, 'today: the contract of the day, the weekly table once a contract is delivered, the puzzle, the fly-off, each one row');
  assert.match(board, /if \(!career\(\)\.done\.length\) shown\.add\(CONTRACT\.code\)/, 'a newcomer sees the first contract in full'); assert.match(board, /\(box\) => box\.append\(deal\(q, 'wide', '', first\)\), shown, reveal\)/, 'a row opens to the whole card, in place');
  assert.match(board, /const p = placeOf\(to, !!SERVICE\); tab = p\.page === 'contracts' && endDue\(\) \? 'campaign' : p\.page;/, 'only who asks for the contracts is led to the closing page, and once'); assert.match(board, /endDue = \(\) => !ended\(\) && stagesOf\(career\(\)\)\.every\(\(s\) => s\.done\)/);
  assert.match(board, /for \(const o of win\.body\.querySelectorAll<HTMLDetailsElement>\('\.co-part\[open\]'\)\) if \(o !== box\) \{ o\.open = false;/, 'one part of the company is open at a time');
  assert.match(board, /SERVICE \? \[whoLine\(\)\] : \[\]/); assert.match(board, /return \[whoLine\(\), s\]/, 'who is online is a line of the week and of the community');
  assert.match(campaign, /\.\.\.\(sum\.all \? \[closing\(q\.career, sum, !!q\.fresh, \(\) => q\.seen\?\.\(\)\)\] : \[\]\)/); assert.match(campaign, /const l = closingOf\(s\)/); assert.match(campaign, /\.\.\.\(won \? \[chief\(s\)\] : \[\]\)/, 'the mark of the chief engineer stands in a row once a contract is delivered');
  assert.match(css, /\.rw > summary \{ grid-template-columns: 2\.4rem minmax\(0, 1fr\) minmax\(0, 2\.6fr\) 11rem 1\.2rem; \}/); assert.match(css, /\.phone \.stage\.rw > summary > \.meta \{ grid-area: 2 \/ 2 \/ 3 \/ 4; display: flex; flex-wrap: wrap;/, 'on a phone a row is two or three lines');
});
