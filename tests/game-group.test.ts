// What a small group of players reads of each other: the row and the lines of the weekly table, the end of a week, and the texts that go into a chat
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bareOf, codeOf, readShared } from '../src/lib/game/community.ts';
import { linkTo, newCareer, shareText, type Done } from '../src/lib/game/career.ts';
import { CONTRACT } from '../src/lib/game/contract.ts';
import { curveIn } from '../src/lib/game/daycurve.ts';
import { letterText, message, readLetter } from '../src/lib/game/duel.ts';
import { firstHint, linkIn, motorText, onClock, sayGap, sayWeekEnd, tableRow } from '../src/lib/game/group.ts';
import { endOf, placed, slotsOf, type Row } from '../src/lib/game/league.ts';
import { linkOf, readLink, sameDesign } from '../src/lib/game/link.ts';
import { readMark } from '../src/lib/game/mark.ts';
import { GENERATOR, readCode } from '../src/lib/game/orders.ts';
import { onReturn } from '../src/lib/game/next.ts';
import type { Score } from '../src/lib/game/score.ts';

const row = (tag: string, name: string, days: (number | null)[], at = 0): Row => ({ tag, name, mark: null, days, at }), table = (...r: Row[]) => { const rows = placed(r); return { rows, count: rows.length }; };
const four = table(row('a', 'Larkfell', [50]), row('b', 'Blue Anvil', [70.4, 56.9]), row('c', 'Tarn Co.', [61]), row('d', 'Zed', [50], 1)), WEEK = '2026-12-28', END = endOf(WEEK), H = 36e5;

test('a company hears who is next: the one above it, for the first one the next below, and who shares its place', () => {
  assert.equal(sayGap(four.rows, 'c'), 'Blue Anvil is 66.3 points ahead of you.'); assert.equal(sayGap(four.rows, 'b'), 'You are 66.3 points ahead of Tarn Co.', 'one full stop is enough'); assert.equal(sayGap(four.rows, 'a'), 'You share place 3 with Zed.'); assert.equal(sayGap(four.rows, 'd'), 'You share place 3 with Larkfell.');
  for (const t of ['', 'x']) assert.equal(sayGap(four.rows, t), ''); assert.equal(sayGap(table(row('a', 'Larkfell', [50])).rows, 'a'), ''); assert.equal(sayGap([], 'a'), ''); assert.match(sayGap(table(row('a', 'A', [51]), row('b', 'B', [50])).rows, 'b'), /^A is 1\.0 point ahead/);
});
test('the same motor delivered twice brings the same place, never a better one: a copy draws level, and stands below', () => {
  const t = table(row('b', 'Copier', [70.4], 9), row('a', 'Maker', [70.4], 1)); assert.deepEqual(t.rows.map((r) => [r.name, r.place]), [['Maker', 1], ['Copier', 1]]); assert.equal(sayGap(t.rows, 'b'), 'You share place 1 with Maker.');
});
test('the row of the table says where the player stands, or who leads, and without an answer only what the table is', () => {
  assert.deepEqual(tableRow(four, 'c', true), { about: 'Blue Anvil is 66.3 points ahead of you.', state: 'Place 2 of 4' }); assert.deepEqual(tableRow(table(row('a', 'Larkfell', [50])), 'a', true), { about: 'No other company has points yet this week.', state: 'Place 1 of 1' });
  const out = tableRow(four, '', false); assert.equal(out.state, 'Not joined'); assert.match(out.about, /4 companies have points, and Blue Anvil leads with 127\.3 points\.$/); assert.match(tableRow(table(row('a', 'Larkfell', [50])), '', false).about, /Larkfell has 50\.0 points\.$/);
  assert.equal(tableRow(four, 'x', true).state, 'No points yet'); assert.match(tableRow(table(), '', false).about, /Nobody has points yet this week\.$/); assert.deepEqual([tableRow(null, '', false).state, tableRow(null, 'a', true).state], ['Not joined', 'Joined']); assert.ok(!/undefined|NaN/.test(JSON.stringify([tableRow(null, '', false), tableRow(table(), 'a', true)])));
});
test('in the last two days of a week, and not before, the page says that everyone starts again, with an easy contract: and so it is', () => {
  assert.deepEqual(sayWeekEnd(END, END - 60 * H), { head: 'This week ends in 2 days 12 h', more: '' }); const s = sayWeekEnd(END, END - 9 * H); assert.equal(s.head, 'This week ends in 9 h 0 min'); assert.match(s.more, /^On Monday at 00:00 UTC a new week begins\. Everyone starts again from nothing, and its first contract is an easy one\./); assert.match(sayWeekEnd(END, END - H, 'Monday 03:00').more, /00:00 UTC \(Monday 03:00 on your clock\) a new/); assert.equal(sayWeekEnd(END, END + H).head, 'This week ends in 0 min');
  for (let i = 0; i < 20; i++) { const monday = new Date(Date.parse(WEEK) + 7 * i * 864e5).toISOString().slice(0, 10), all = slotsOf(monday, 0); assert.equal(all[0].level, 1, monday); assert.ok(all.slice(1).every((q) => q.level > 1)); }
  assert.equal(onClock(END, 'UTC'), ''); assert.equal(onClock(END, 'Europe/London'), '', 'the same in winter'); assert.equal(onClock(END, 'Europe/Istanbul'), 'Monday 03:00'); assert.equal(onClock(END, 'America/New_York'), 'Sunday 19:00');
});
test('a pasted message opens what its link holds: a duel, a motor or a curve, whatever stands round it, and a contract by its code', () => {
  const a = { name: 'Blue Anvil', mark: readMark({ text: 'BA' }), d: CONTRACT.rival.design }, duel = { id: 'abcdefg', j: '', code: '0-demo', v: GENERATOR, a, b: null }, link = `https://rocketengdatabase.com/game/${letterText(duel)}`, said = message(duel, 'Boost stage', link);
  for (const t of [link, said, `Look: ${said} \n see you`]) { const r = readLetter(linkIn(t)); assert.equal(r.is, 'ok'); } assert.match(said, /^Blue Anvil asks you to a duel: Boost stage \(0-demo\)\. .*a free game in the browser: Rocket Engineer Simulator\.\nhttps:\S+$/);
  const motor = linkOf({ ...CONTRACT.rival.design, name: 'Anvil 1' }); assert.ok(sameDesign(readLink(linkIn(`try this ${motor}, it is good`))!, { ...CONTRACT.rival.design, name: 'Anvil 1' })); assert.equal(curveIn(linkIn('x #curve=2027-01-03.'), '2027-01-03'), '2027-01-03');
  for (const t of ['', 'hello', '2-0k3f9', '#c=2-0k3f9', '#still', '#duel']) assert.equal(linkIn(t), '', t);
});
test('the texts for a chat name the game, say what is there, and end with their link, so that the whole text can be pasted into the game', () => {
  const r = { code: '3-oxwaq', title: 'Sled motor that we need soon', customer: 'osmund', level: 3, total: 45, medal: 'bronze', when: '2027-01-03T15:00:00.000Z', daily: '2027-01-03' } as Done, text = shareText(r, { lines: [] } as unknown as Score, 'Larkfell');
  assert.match(text, /^Larkfell\. Rocket Engineer Simulator, contract of the day, 3 January: Sled motor that we need soon\. Bronze, 45 of 100\n/); assert.ok(text.endsWith(`\nCan you beat it? ${linkTo('3-oxwaq')}`)); assert.deepEqual(readCode(text), readCode('3-oxwaq')); assert.match(shareText({ ...r, daily: undefined }, { lines: [] } as unknown as Score), /^Rocket Engineer Simulator: Sled/);
  const d = readShared(codeOf(CONTRACT.rival.design))!, m = motorText({ name: 'Anvil 1', company: 'Blue Anvil', push: '51 kN·s', weight: '32 kg' }, `https://rocketengdatabase.com/game/${linkOf({ ...bareOf(d), name: 'Anvil 1' })}`); assert.match(m, /^Anvil 1, a rocket motor by Blue Anvil: total push 51 kN·s, 32 kg\. Open a copy in Rocket Engineer Simulator/); const back = readLink(linkIn(m))!; assert.equal(back.name, 'Anvil 1'); assert.ok(m.length < 1200);
});
test('a hard contract that comes with a link says so to somebody who has delivered nothing, and to nobody else', () => {
  assert.match(firstHint(3, 0), /level 3, which is hard for a first motor\. “All contracts” has an easy one/); assert.notEqual(firstHint(2, 0), ''); for (const [l, n] of [[0, 0], [1, 0], [3, 1], [4, 20]]) assert.equal(firstHint(l, n), '', `${l} ${n}`);
});
test('who comes back on a later day after a first delivery reads what is new, also while the strip still says what to do next', () => {
  const back = onReturn({ last: '2027-01-03', day: '2027-01-04', career: newCareer(), code: 'c-1' })!; assert.match(back.text, /^Since yesterday there is a new contract of the day; a new week has begun, and the weekly table starts again from nothing\./); assert.doesNotMatch(onReturn({ last: '2027-01-04', day: '2027-01-05', career: newCareer(), code: 'c-1' })!.text, /week/);
  const at = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), page = at('pages/game/index.astro'), since = at('game/since.ts'); assert.ok(page.includes("body[data-path='yes']:not([data-back='yes']) #since { display: none; }")); assert.match(since, /if \(c\.done\.length\) document\.body\.dataset\.back = 'yes'/); assert.match(since, /box\.hidden = true; document\.body\.dataset\.back = ''/);
});
test('the report of a batch leads to the table, high up, and the row among the contracts asks without a key', () => {
  const at = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), 'utf8'), rack = at('rack.ts'), league = at('league.ts'); assert.ok(rack.indexOf('out.league ? [table]') < rack.indexOf("className: 'scores' }") && rack.indexOf('out.league ? [table]') > 0); assert.match(rack, /textContent: 'Open the weekly table', onclick: hooks\.table/); assert.match(at('looktest.ts'), /table: \(\) => board\.open\('week'\)/);
  assert.match(league, /row\(then[^\n]*void load\(\)\.then\(say\)/); assert.match(league, /ask<Table>\('week', undefined, fresh\)/, 'the question for the table carries nothing of the player'); assert.match(at('community.ts'), /linkOf\(\{ \.\.\.bareOf\(m\.d\), name: m\.name \}\)/, 'a link for a chat carries no other words of its maker');
});
