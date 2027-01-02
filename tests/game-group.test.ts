// What a small group of players reads of each other: the row and the lines of the weekly table, the end of a week, and the texts that go into a chat
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bareOf, codeOf, readShared } from '../src/lib/game/community.ts';
import { linkTo, newCareer, record, shareText, type Done } from '../src/lib/game/career.ts';
import { CONTRACT } from '../src/lib/game/contract.ts';
import { curveIn } from '../src/lib/game/daycurve.ts';
import { letterText, message, readLetter } from '../src/lib/game/duel.ts';
import { firstHint, givesAway, linkIn, motorText, onClock, readSeen, sayGap, sayLastWeek, sayPassed, sayWeekEnd, seenOf, tableRow } from '../src/lib/game/group.ts';
import { endOf, placed, slotsOf, type Row } from '../src/lib/game/league.ts';
import { linkOf, readLink, sameDesign } from '../src/lib/game/link.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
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
  const back = onReturn({ last: '2027-01-03', day: '2027-01-04', career: newCareer(), code: 'c-1' })!; assert.match(back.text, /^New week, new contract of the day\.\n/); assert.doesNotMatch(onReturn({ last: '2027-01-04', day: '2027-01-05', career: newCareer(), code: 'c-1' })!.text, /week/);
  const at = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), page = at('pages/game/index.astro'), since = at('game/since.ts'); assert.ok(page.includes("body[data-path='yes'] #since, body[data-back='yes'] #news { display: none; }")); assert.match(since, /if \(c\.done\.length\) document\.body\.dataset\.back = 'yes'/); assert.match(since, /box\.hidden = true; document\.body\.dataset\.back = ''/); assert.match(at('game/path.ts'), /!\(document\.body\.dataset\.back && here\.tab !== 'fire'\)/, 'one strip at a time');
  assert.ok(page.includes('.phone body:has(.fo-note) #since { display: none; }'), 'on a phone the final of last week is read first'); assert.ok(!page.includes("[data-back='yes'] .fo-note"), 'its notice is never the one that waits unseen');
});
test('the report of a batch leads to the table, high up, and the row among the contracts asks without a key', () => {
  const at = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), 'utf8'), rack = at('rack.ts'), league = at('league.ts'); assert.ok(rack.indexOf('out.league ? [table]') < rack.indexOf("className: 'scores' }") && rack.indexOf('out.league ? [table]') > 0); assert.match(rack, /textContent: 'Open the weekly table', onclick: hooks\.table/); assert.match(at('looktest.ts'), /table: \(\) => board\.open\('week'\)/);
  assert.match(league, /row\(then[^\n]*void load\(\)\.then\(say\)/); assert.match(league, /ask<Table>\('week', undefined, fresh\)/, 'the question for the table carries nothing of the player'); assert.match(at('community.ts'), /linkOf\(\{ \.\.\.bareOf\(m\.d\), name: m\.name \}\)/, 'a link for a chat carries no other words of its maker');
});

// ---- the second round: what a player who comes back is told, and what a link gives away
const co = (name: string, points: number, place: number) => ({ tag: name.toLowerCase().slice(0, 4), name, points, place }), A = co('Blue Anvil', 56.9, 1), B = co('Larkfell Motors', 52.7, 2), C = co('Tarn Co.', 40, 3), D4 = co('Quill & Daughters', 12, 4), lines = (s: string) => s.split('\n');
test('somebody has passed you since your last visit: told once, with the points between you', () => {
  const was = seenOf({ week: '2026-12-28', rows: [{ ...B, place: 1 }, { ...A, points: 50, place: 2 }, C] }, B.tag); assert.deepEqual(was, { week: '2026-12-28', ahead: [] });
  assert.equal(sayPassed([A, B, C], was, B.tag), 'Blue Anvil has passed you: 4.2 points.\nYou are in place 2 of 3 this week.'); assert.equal(sayPassed([A, B, C], seenOf({ week: '2026-12-28', rows: [A, B, C] }, B.tag), B.tag), '', 'the next visit says nothing');
  const level = seenOf({ week: '2026-12-28', rows: [{ ...A, points: 52.7 }, { ...B, place: 1 }] }, B.tag); assert.match(sayPassed([A, B], level, B.tag), /^Blue Anvil has passed you/, 'who stood level and delivered again');
  assert.match(sayPassed([A, B, C], { week: '2026-12-28', ahead: [] }, C.tag), /^2 companies have passed you\. The next one is Larkfell Motors: 12\.7 points\.\nYou are in place 3 of 3/);
  assert.equal(seenOf({ week: '2026-12-28', rows: [A] }, B.tag).ahead, null); assert.equal(sayPassed([A, B], { week: '2026-12-28', ahead: null }, B.tag), '', 'without points nobody can be passed'); assert.equal(sayPassed([A], was, B.tag), ''); assert.equal(sayPassed([A, B], was, ''), '');
  assert.deepEqual(readSeen(JSON.parse(JSON.stringify(was))), was); for (const junk of [null, 5, 'x', {}, { week: 'soon' }]) assert.equal(readSeen(junk), null); assert.deepEqual(readSeen({ week: '2026-12-28', ahead: [1, 'a'] }), { week: '2026-12-28', ahead: ['a'] });
});
test('last week on Monday: the place, and the first three by name, in two lines that fit a phone', () => {
  assert.deepEqual(lines(sayLastWeek({ rows: [A, B, C, D4], count: 4 }, B.tag)), ['You finished 2nd of 4 last week. A new week has begun.', '1 Blue Anvil, 2 you, 3 Tarn Co.']); assert.deepEqual(lines(sayLastWeek({ rows: [A, B, C, D4], count: 4 }, D4.tag)), ['You finished 4th of 4 last week. A new week has begun.', '1 Blue Anvil, 2 Larkfell Motors, 3 Tarn Co.']);
  assert.match(sayLastWeek({ rows: [A, B, C], count: 0 }, A.tag), /^You finished 1st last week\./); assert.equal(sayLastWeek({ rows: [A], count: 1 }, A.tag), '', 'alone'); assert.equal(sayLastWeek({ rows: [A, B], count: 2 }, C.tag), '', 'without points'); assert.equal(sayLastWeek({ rows: [A, B], count: 2 }, ''), '');
  const long = ['a', 'b', 'c', 'd'].map((t, i) => ({ tag: t, name: t.repeat(28), points: 50 - i, place: i + 1 })); assert.equal(lines(sayLastWeek({ rows: long, count: 200 }, 'd'))[1], `1 ${'a'.repeat(28)}`.concat(`, 2 ${'b'.repeat(28)}`).slice(0, 30), 'names of the full length: as many as fit'); for (const t of 'abcd') for (const l of lines(sayLastWeek({ rows: long, count: 200 }, t))) assert.ok(l.length <= 60, l);
});
test('the strip of a player who comes back is two short lines whatever it says', () => {
  const done = (code: string): Done => ({ code, title: 'x', customer: 'corrow', level: 1, total: 50, medal: 'bronze', when: '2027-01-03T10:00:00.000Z', v: 1 } as unknown as Done), first = record(newCareer(), done(CONTRACT.code));
  for (let i = 0; i <= MISSIONS.length; i++) { const c = MISSIONS.slice(0, i).reduce((k, m) => record(k, done(m.code)), first); for (const [last, day] of [['2027-01-03', '2027-01-04'], ['2026-09-30', '2027-01-06']]) for (const code of [CONTRACT.code, 'c-9']) { const all = lines(onReturn({ last, day, career: c, code })!.text); assert.equal(all.length, 2); for (const l of all) assert.ok(l.length <= 75, `${l.length} ${l}`); } }
});
test('a link that gives away a motor that still counts says so, and another one is quiet', () => {
  const now = Date.parse('2027-01-03T12:00Z'), [mon] = slotsOf('2026-12-28', now), [next] = slotsOf('2027-01-04', now); assert.match(givesAway(['', 'c-1', mon.code], false, now), /^This motor is for a contract of this week’s table\. With the link you give it to others before Sunday is over\.$/); assert.match(givesAway([], true, now), /this week’s fly-off/);
  for (const codes of [[], [''], ['c-1'], [next.code]]) assert.equal(givesAway(codes, false, now), ''); assert.equal(givesAway([mon.code], false, Date.parse('2027-01-04T00:00Z')), '', 'on Monday it is free');
});
test('the key “Copy link” copies such a motor only when it is pressed a second time', async () => {
  const kept = new Map<string, string>(), copied: string[] = [], d = CONTRACT.rival.design, now = Date.parse('2027-01-03T12:00Z'), { code } = slotsOf('2026-12-28', now)[0];
  class El { textContent = ''; className = ''; role = ''; kids: El[] = []; parentElement: El | null = null; setAttribute() {} append(...k: (El | string)[]) { for (const q of k) if (typeof q === 'string') this.textContent += q; else { this.kids.push(q); q.parentElement = this; } } remove() { const p = this.parentElement!; p.kids.splice(p.kids.indexOf(this), 1); } get classList() { return { contains: (c: string) => this.className.split(' ').includes(c) }; } get nextElementSibling(): El | null { const k = this.parentElement!.kids; return k[k.indexOf(this) + 1] ?? null; } after(n: El) { const k = this.parentElement!.kids; k.splice(k.indexOf(this) + 1, 0, n); n.parentElement = this.parentElement; } }
  const g = globalThis as Record<string, unknown>, had = { document: g.document, localStorage: g.localStorage }; Object.assign(g, { document: { createElement: () => new El(), createTextNode: (t: string) => t }, localStorage: { getItem: (k: string) => kept.get(k) ?? null } }); Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (t: string) => void copied.push(t) } } });
  try {
    const { copyLink, gives } = await import('../src/game/copylink.ts'), line = gives(d, [code], now); assert.match(line, /this week’s table/); assert.equal(gives(d, [], now), '');
    kept.set('refdb-motor-delivered', JSON.stringify([{ code, title: 'x', total: 50, d, v: 1 }])); assert.equal(gives(d, [], now), line, 'a copy in the sandbox of a motor that was delivered');
    const box = new El(), line_ = new El(), b = new El(); box.append(line_); line_.append(b); const press = (l: string) => copyLink(b as unknown as HTMLElement, 'LINK', l); await press(line); assert.deepEqual(copied, []); assert.equal(b.textContent, 'Copy it all the same'); assert.equal(box.kids.length, 2); await press(line); assert.deepEqual(copied, ['LINK']); assert.equal(box.kids.length, 1); await press(''); assert.equal(copied.length, 2, 'any other motor at once');
  } finally { Object.assign(g, had); }
  const at = (f: string) => readFileSync(new URL(`../src/game/${f}.ts`, import.meta.url), 'utf8'); for (const f of ['panel', 'start']) { assert.match(at(f), /void copyLink\(/); assert.doesNotMatch(at(f), /clipboard\.writeText\(link\)/); } assert.match(at('duel'), /put\.checked = !slotFor\(put_, Date\.now\(\)\)/); assert.match(at('duel'), /if \(line\) return \[gate\]/);
});
