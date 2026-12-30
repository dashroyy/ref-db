import assert from 'node:assert/strict';
import { test } from 'node:test';
import { A_DAY, HELD_SAYS, MOST_BENCHES, MOST_CODE, MOST_CREDITS, MOST_KEPT, MOST_MINE, REPORTS, afterOf, bareOf, bestOf, builtOn, byLikes, byNewest, codeOf, creditOf, dropped, heldUntil, hiddenBy, motorKey, over, ranked, rawOf, readCard, readCredit, readCredits, readListing, readMine, readShared, sayAge, shareBody, weekStart, withCredit, withId, type Card, type Credit } from '../src/lib/game/community.ts';
import { cutsOf, numbersFor, numbersOf, sayNumbers } from '../src/lib/game/communitycard.ts';
import { idOf, readDesign, setField } from '../src/lib/game/contract.ts';
import { makeMemory } from '../src/lib/game/goback.ts';
import { slotsOf } from '../src/lib/game/league.ts';
import { linkOf } from '../src/lib/game/link.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import { CONTRACT } from '../src/lib/game/contract.ts';
import { check, classOf, starterOf } from '../src/lib/game/flyoff.ts';
import { goodMotor } from '../src/lib/game/options.ts';
import { flownFor, flyPurpose, flyWeek, mayAnswer, purposeFor, readPurpose, sayPurpose } from '../src/lib/game/purpose.ts';
import { factsOf } from '../src/lib/game/swap.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';

// The rules of the community that the page and the service share (src/lib/game/community.ts), and the page's own part: what a card shows, and whose motor a copy began as.
const at = (s: string) => Date.parse(s), DAY = 864e5, b64 = (text: string) => Buffer.from(text).toString('base64url'), WORKHORSE = buildTemplate(TEMPLATES.find((t) => t.name === 'Workhorse')!), STICKS = buildTemplate(TEMPLATES.find((t) => t.name === 'Seven sticks')!);
let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, card = (id: string, likes: number, when: number | string) => ({ id, likes, at: typeof when === 'string' ? at(when) : when });
const whole = (more: Record<string, unknown> = {}): Record<string, unknown> => ({ id: 'k3f9x0a2bq', name: 'Kestrel 2', company: 'Quarry Lane', mark: { text: 'QL', shape: 'shield', hue: 175 }, code: codeOf(WORKHORSE), likes: 12, built: 3, at: at('2026-12-29T10:00Z'), ...more });

test('the week of the community is that of the weekly table: Monday 00:00 to Sunday 24:00 UTC, also over New Year', () => {
  assert.equal(weekStart(at('2026-12-30T12:00Z')), at('2026-12-28T00:00Z')); assert.equal(weekStart(at('2027-01-03T23:59:59.999Z')), at('2026-12-28T00:00Z')); assert.equal(weekStart(at('2027-01-04T00:00Z')), at('2027-01-04T00:00Z')); assert.equal(weekStart(at('2026-12-28T00:00Z')), at('2026-12-28T00:00Z'));
  const rows = [card('sunday0000', 9, '2026-12-27T23:59:59Z'), card('monday0000', 1, '2026-12-28T00:00Z'), card('friday0000', 4, '2027-01-01T08:00Z'), card('nextweek00', 7, '2027-01-04T00:00Z')];
  assert.deepEqual(ranked(rows.slice(0, 3), 'week', at('2027-01-03T12:00Z')).map((c) => c.id), ['friday0000', 'monday0000'], 'what was shared before Monday is not of this week'); assert.deepEqual(ranked(rows, 'week', at('2027-01-04T00:00Z')).map((c) => c.id), ['nextweek00']);
});
test('newest first, most liked first, and of two with as many likes the newer one; a tie is always dealt the same way', () => {
  const rows = [card('aaaaaa', 2, 100), card('bbbbbb', 5, 50), card('cccccc', 2, 300), card('dddddd', 0, 300), card('eeeeee', 5, 50)], was = JSON.stringify(rows);
  assert.deepEqual(ranked(rows, 'new', 1e6).map((c) => c.id), ['dddddd', 'cccccc', 'aaaaaa', 'eeeeee', 'bbbbbb']); assert.deepEqual(ranked(rows, 'liked', 1e6).map((c) => c.id), ['eeeeee', 'bbbbbb', 'cccccc', 'aaaaaa', 'dddddd']); assert.equal(JSON.stringify(rows), was, 'the list that came in stays as it was');
  for (const by of [byNewest, byLikes]) { assert.equal(by(rows[0], rows[0]), 0); for (const a of rows) for (const b of rows) if (a !== b) assert.ok(by(a, b) !== 0 && Math.sign(by(a, b)) === -Math.sign(by(b, a)), `${a.id} ${b.id}`); }
  const many = Array.from({ length: 200 }, (_, i) => card(`id${String(i).padStart(4, '0')}`, Math.floor(rnd() * 4), Math.floor(rnd() * 20))), shuffled = [...many].sort(() => rnd() - 0.5); for (const sort of ['new', 'liked', 'week'] as const) assert.deepEqual(ranked(shuffled, sort, 5), ranked(many, sort, 5), `${sort}: the order does not hang on the order in which they came`);
});
test('the design of the week: the most liked of the last full week, the earlier one of two, and none without a like', () => {
  const now = at('2026-12-30T12:00Z'), rows = [card('thisweek01', 50, '2026-12-28T00:00Z'), card('sunday0001', 3, '2026-12-27T23:59:59.999Z'), card('monday0001', 3, '2026-12-21T00:00Z'), card('midweek001', 2, '2026-12-24T12:00Z'), card('older00001', 90, '2026-12-20T23:59:59.999Z')];
  assert.equal(bestOf(rows, now)?.id, 'monday0001'); assert.equal(bestOf(rows.filter((c) => c.id !== 'monday0001'), now)?.id, 'sunday0001'); assert.equal(bestOf(rows.map((c) => ({ ...c, likes: 0 })), now), null); assert.equal(bestOf([], now), null);
  assert.equal(bestOf(rows, at('2027-01-04T00:00Z'))?.id, 'thisweek01', 'on Monday the week before is the one that counts'); assert.equal(bestOf([card('bbbbbbbb', 2, 5), card('aaaaaaaa', 2, 5)], 8 * DAY + 4 * DAY)?.id ?? null, null, 'both are older than the last week');
  assert.equal(bestOf([card('bbbbbbbb', 2, at('2026-12-22T00:00Z')), card('aaaaaaaa', 2, at('2026-12-22T00:00Z'))], now)?.id, 'aaaaaaaa', 'the same moment and the same likes: by the id, always the same one');
});
test('a motor for a contract of the running week is shared only from Monday, when that week is over', () => {
  const wed = at('2026-12-30T12:00Z'), monday = at('2027-01-04T00:00Z'), week = slotsOf('2026-12-28', wed).map((s) => s.code), before = slotsOf('2026-12-21', wed).map((s) => s.code); assert.equal(week.length, 7);
  for (const code of week) assert.equal(heldUntil([code], wed), monday, `${code}: the contract of the day, the earlier ones of this week, and those that are not open yet`); assert.equal(heldUntil([week[2]], at('2026-12-28T00:00Z')), monday, 'from the first moment of the week'); assert.equal(heldUntil([week[2]], monday - 1), monday, 'to its last');
  for (const code of week) assert.equal(heldUntil([code], monday), 0, 'on Monday the week is over'); for (const code of before) assert.equal(heldUntil([code], wed), 0, 'a contract of an earlier week');
  assert.equal(heldUntil([], wed), 0, 'the sandbox'); assert.equal(heldUntil([''], wed), 0); assert.equal(heldUntil([CONTRACT.code], wed), 0, 'the first contract'); for (const m of MISSIONS) assert.equal(heldUntil([m.code], wed), 0, `the campaign: ${m.code}`); assert.equal(heldUntil(['9-zzzzz', 'no code'], wed), 0);
  assert.equal(heldUntil([CONTRACT.code, before[0], week[6]], wed), monday, 'a motor that lies on the desk for a contract of this week too'); assert.equal(HELD_SAYS, 'You can share this motor from Monday, when its contract’s week is over.');
});
test('how often a day: six shares for a browser, twelve for an address, and a ceiling for everyone', () => {
  assert.deepEqual(A_DAY, { share: { browser: 6, line: 12, all: 500 }, like: { line: 150, all: 6000 }, copy: { line: 100, all: 3000 }, report: { line: 10, all: 500 } });
  assert.equal(over('share', { browser: 5, line: 11, all: 499 }), ''); assert.equal(over('share', { browser: 6, line: 0, all: 0 }), 'browser'); assert.equal(over('share', { browser: 0, line: 12, all: 0 }), 'line'); assert.equal(over('share', { browser: 0, line: 0, all: 500 }), 'all'); assert.equal(over('share', { browser: 9, line: 99, all: 999 }), 'browser');
  assert.equal(over('like', { browser: 1e6, line: 149, all: 5999 }), '', 'a like is counted by the address, because a browser can call itself a new one'); assert.equal(over('like', { line: 150, all: 0 }), 'line'); assert.equal(over('like', { line: 0, all: 6000 }), 'all'); assert.equal(over('copy', { line: 100, all: 0 }), 'line'); assert.equal(over('report', { line: 10, all: 0 }), 'line'); assert.equal(over('report', { line: 9, all: 499 }), '');
  const rowsADay = 8 * A_DAY.share.all + 5 * A_DAY.like.all + 4 * A_DAY.like.all + 4 * A_DAY.copy.all + 4 * A_DAY.report.all; assert.ok(rowsADay < 75_000, `even when every ceiling is reached, the community writes ${rowsADay} rows, and the free plan has 100,000 a day, which the weekly table shares`);
});
test('three browsers on three addresses hide a design; three browsers of one household do not', () => {
  const r = (key: string, line: string) => ({ key, line }); assert.equal(REPORTS, 3);
  assert.equal(hiddenBy([r('a', '1'), r('b', '2'), r('c', '3')]), true); assert.equal(hiddenBy([r('a', '1'), r('b', '2')]), false); assert.equal(hiddenBy([r('a', '1'), r('b', '1'), r('c', '1'), r('d', '1')]), false); assert.equal(hiddenBy([r('a', '1'), r('a', '2'), r('a', '3')]), false, 'one browser that moves about');
  assert.equal(hiddenBy([r('a', '1'), r('b', '1'), r('c', '2'), r('d', '3')]), true); assert.equal(hiddenBy([]), false);
});
test('when the shelf is full the oldest without a like goes first, then the least liked, and never the one that has just come', () => {
  const rows = [card('liked00001', 3, 10), card('old0000001', 0, 20), card('older00001', 0, 5), card('one0000001', 1, 1), card('new0000001', 0, 99)]; assert.equal(MOST_KEPT, 3000);
  assert.deepEqual(dropped(rows, 5), []); assert.deepEqual(dropped(rows, 9), []); assert.deepEqual(dropped(rows, 4, 'new0000001').map((c) => c.id), ['older00001']); assert.deepEqual(dropped(rows, 2, 'new0000001').map((c) => c.id), ['older00001', 'old0000001', 'one0000001']);
  assert.deepEqual(dropped(rows, 3).map((c) => c.id), ['older00001', 'old0000001']); assert.deepEqual(dropped(rows.map((c) => ({ ...c, likes: 2 })), 4, 'new0000001').map((c) => c.id), ['one0000001'], 'all liked alike: the oldest'); assert.deepEqual(dropped([card('only000001', 0, 1)], 0, 'only000001'), []);
});
test('a code holds the motor and nothing but the motor: no words on the case, no name of a propellant', () => {
  const d = { ...WORKHORSE, name: 'KESTREL', paint: 'white' }, code = codeOf(d), back = readShared(code)!; assert.match(code, /^[\w-]+$/); assert.ok(code.length < 1000); assert.equal(back.name, undefined); assert.equal(back.paint, 'white'); assert.equal(idOf(back), idOf(WORKHORSE)); assert.equal(readShared(code), back, 'read once, kept');
  assert.equal(code, linkOf(bareOf(d)).slice(3), 'a link to a design without the #d= and the name'); assert.equal(codeOf(back), codeOf(readShared(codeOf(back))!), 'reading it and writing it again changes nothing');
  const own = readDesign({ ...WORKHORSE, burn: { r7: 9, n: 0.4 }, mixName: 'My own brew' })!; assert.equal(own.mixName, 'My own brew'); assert.equal(readShared(codeOf(own))!.mixName, undefined); assert.deepEqual(readShared(codeOf(own))!.burn, own.burn, 'its numbers stay');
  for (const bad of [null, 5, '', 'a b', '<script>', 'AAAA', b64('{"port":{"kind":"nothing"}}'), `${code}${'A'.repeat(MOST_CODE)}`]) { assert.equal(readShared(bad), null, String(bad).slice(0, 20)); } assert.equal(rawOf(`${code}${'A'.repeat(MOST_CODE)}`), null); assert.deepEqual(rawOf(b64('{"a":1}')), { a: 1 }); assert.equal(rawOf(btoa('{"a":1}')), null, 'a code has no = at its end'); assert.equal(rawOf('%%%'), null);
  for (let i = 0; i < 25; i++) { const m = goodMotor(rnd), c = codeOf(m); assert.ok(c.length < MOST_CODE / 2, `${c.length} signs`); assert.equal(idOf(readShared(c)!), idOf(readDesign(m)!)); }
});
test('all that is sent with a share: the motor, its name, the name and the logo of the company, and the key of the browser', () => {
  const key = 'ab'.repeat(16), co = { name: ' Quarry  Lane ', mark: { text: 'ql', shape: 'shield', hue: 175, tag: 'Motors since 2026' }, founded: '2026-12-01', money: 5 }, credit: Credit = { id: 'k3f9x0a2bq', name: 'Sparrow', company: 'Vale Rocketry' };
  const b = shareBody(key, '  Kestrel   2  and far too long a name', co, { ...WORKHORSE, name: 'ON THE CASE' }); assert.deepEqual(Object.keys(b).sort(), ['code', 'company', 'mark', 'name', 'token']); assert.equal(b.name, 'Kestrel 2 and far too lo'); assert.equal(b.company, 'Quarry Lane'); assert.equal(b.code, codeOf(WORKHORSE)); assert.ok(!JSON.stringify(b).includes('ON THE CASE') && !JSON.stringify(b).includes('founded'));
  const c = shareBody(key, 'Kite', co, WORKHORSE, credit, 'cd'.repeat(16)); assert.equal(c.after, 'k3f9x0a2bq'); assert.equal(c.table, 'cd'.repeat(16)); assert.ok(!JSON.stringify(c).includes('Sparrow') && !JSON.stringify(c).includes('Vale'), 'the original goes by its id: its names are the service’s to say');
});
test('a card is read out of anything: what a newer service adds is ignored, markup stays text, and a card with something wrong is left out', () => {
  const c = readCard(whole({ badge: 'gold', push: 1e9, html: '<b>x</b>', v: 9, after: { id: 'orig000001', name: 'Sparrow', company: 'Vale Rocketry', url: 'https://x.example' } }))!;
  assert.deepEqual(Object.keys(c).sort(), ['after', 'at', 'built', 'code', 'company', 'id', 'likes', 'mark', 'name']); assert.deepEqual(c.after, { id: 'orig000001', name: 'Sparrow', company: 'Vale Rocketry' }); assert.equal(c.likes, 12); assert.deepEqual(readCard(JSON.parse(JSON.stringify(c))), c);
  const odd = readCard(whole({ name: '<img src=x onerror=alert(1)>  and more words than fit', company: 'A\u202eB\u0000 Co', likes: -4, built: 2.9, at: 'yesterday', mark: '<svg>', hidden: 'yes', after: { id: '<b>', name: 'x', company: 'y' } }))!;
  assert.equal(odd.name, '<img src=x onerror=alert'); assert.equal(odd.company, 'AB Co'); assert.equal(odd.likes, 0); assert.equal(odd.built, 2); assert.equal(odd.at, 0); assert.deepEqual(odd.mark, { text: 'RM', shape: 'plate', hue: 205 }); assert.equal(odd.hidden, undefined); assert.equal(odd.after, undefined); assert.equal(readCard(whole({ hidden: true }))!.hidden, true);
  for (const bad of [null, 'card', [], whole({ id: 'UPPER' }), whole({ id: '../../x' }), whole({ name: '' }), whole({ company: '\u200b' }), whole({ code: 'AAAA' }), whole({ code: undefined }), whole({ code: { toString: () => codeOf(WORKHORSE) } })]) assert.equal(readCard(bad), null);
  const l = readListing({ v: 2, week: '2026-12-28', best: whole({ id: 'best000001' }), rows: [whole(), whole(), whole({ id: 'second0001', code: 'broken' }), whole({ id: 'third00001' }), 7], more: true, pinned: [whole()], notice: '<script>alert(1)</script>', next: 'https://x.example' })!;
  assert.deepEqual(Object.keys(l).sort(), ['best', 'more', 'rows', 'week']); assert.deepEqual(l.rows.map((r) => r.id), ['k3f9x0a2bq', 'third00001'], 'one twice is one, and a broken one is left out'); assert.equal(l.best?.id, 'best000001'); assert.equal(l.more, true); assert.equal(l.week, '2026-12-28');
  assert.deepEqual(readListing({ rows: [] }), { week: '', best: null, rows: [], more: false }); for (const bad of [null, 'x', { error: 'Not found.' }, { rows: 'none' }, []]) assert.equal(readListing(bad), null); assert.equal(readListing({ rows: Array.from({ length: 500 }, (_, i) => whole({ id: `row${String(i).padStart(6, '0')}` })) })!.rows.length, 200);
});
test('the numbers on a card come from its code alone: what the service says beside it changes nothing', () => {
  const honest = readCard(whole())!, boast = readCard(whole({ push: 1e9, time: 999, mass: 0.001, numbers: { push: 1e9 }, name: 'The strongest motor ever', likes: 1e9 }))!, f = factsOf(WORKHORSE), n = numbersFor(honest)!;
  assert.deepEqual(numbersFor(boast), n); assert.deepEqual(n, { push: f.impulse, time: f.time, mass: f.mass, dia: 200, length: f.length }, 'the same firing as the list of Start from'); assert.deepEqual(numbersFor({ code: codeOf(WORKHORSE) }), n); assert.equal(numbersFor({ code: 'broken' }), null);
  assert.deepEqual(numbersOf({ ...WORKHORSE, name: 'ANOTHER NAME', paint: 'red' }), n); assert.notDeepEqual(numbersFor({ code: codeOf(STICKS) }), n); assert.ok(n.push > 50 && n.push < 110 && n.time > 4 && n.time < 9 && n.mass > 40 && n.mass < 70 && n.length > 1100 && n.length < 1400, JSON.stringify(n));
  assert.deepEqual(sayNumbers({ push: 77.205, time: 6.44, mass: 55.28, dia: 200, length: 1251.3 }).map((q) => [q.name, q.value]), [['Total push', '77 kN·s'], ['Burn time', '6.4 s'], ['Weight', '55 kg'], ['Size', '⌀ 200 × 1,251 mm']]);
  assert.deepEqual(sayNumbers({ push: 3.456, time: 54.3, mass: 4.26, dia: 40, length: 310.6 }).map((q) => q.value), ['3.5 kN·s', '54 s', '4.3 kg', '⌀ 40 × 311 mm']); for (const q of sayNumbers(n)) assert.ok(q.term.length > 10 && !/[<>]/.test(q.term + q.value));
});
test('the drawing of a card is made on the device, of numbers only', () => {
  for (const d of [WORKHORSE, STICKS, readShared(codeOf(goodMotor(rnd)))!]) { const c = cutsOf(d); for (const q of [c.across, c.along]) { assert.match(q.box, /^-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+$/); assert.ok(q.svg.length > 100); assert.doesNotMatch(q.svg, /<script|<text|href|on\w+=|<foreignObject|<image|url\(/i); assert.match(q.svg, /^(<(path|g)[^<>]*>|<\/g>)+$/, 'paths and groups, and nothing else'); } const [x, y, w, t] = c.across.box.split(' ').map(Number); assert.ok(Math.abs(w - 1.06 * d.caseOd) < 0.1 && w === t && Math.abs(x + w / 2) < 0.1 && x === y, 'the cut across is a square round the axis, a little wider than the case'); }
});
test('whose motor a copy began as: the line stays with the motor through every change, a save and a new start of the page', () => {
  const credit: Credit = { id: 'k3f9x0a2bq', name: 'Sparrow', company: 'Vale Rocketry' }; assert.equal(builtOn(credit), 'Built on Sparrow by Vale Rocketry'); assert.equal(afterOf(credit), 'after Sparrow by Vale Rocketry');
  // on the bench: it goes along from each motor to the one that was made of it, and Undo finds it again
  const had = makeMemory(), copy = { ...WORKHORSE }; had.afterFor(copy, credit); const wider = setField(copy, 'throatD', copy.throatD + 2, true); had.changed(copy, wider); const named = { ...wider, name: 'MINE' }; had.changed(wider, named); const taken = setField(named, 'grainLength', 900, true); had.took(named, taken, 'port');
  for (const d of [copy, wider, named, taken]) assert.equal(had.after(d), credit); const other = { ...STICKS }; had.start(other); had.changed(taken, other); assert.equal(had.after(other), null, 'another motor altogether has no such line'); assert.equal(had.after({ ...taken }), null, 'the line hangs on the motor on the bench, not on one that looks like it');
  had.afterFor(taken, null); assert.equal(had.after(taken), null); assert.equal(had.after(named), credit);
  // in the browser: for the motor in the sandbox, and for saved designs
  const k1 = motorKey(copy), k2 = motorKey(taken); assert.match(k1, /^[0-9a-z]{7}$/); assert.notEqual(k1, k2); assert.equal(motorKey({ ...copy, name: 'X', paint: 'red' }), k1, 'the name and the paint are not the motor');
  let all = readCredits(null); assert.deepEqual(all, { now: [], kept: [] }); all = withCredit(all, k1, credit); assert.deepEqual(creditOf(all, k1), credit); assert.equal(creditOf(all, k2), null);
  all = withCredit(all, k2, credit, k1); assert.equal(creditOf(all, k1), null, 'the motor was changed: its line has moved on with it'); assert.deepEqual(creditOf(all, k2), credit); assert.equal(all.now.length, 1);
  const second: Credit = { id: 'orig000002', name: 'Kite', company: 'Dale Rocketry' }, k3 = motorKey(STICKS); all = withCredit(all, k3, second); assert.deepEqual([creditOf(all, k2), creditOf(all, k3)], [credit, second], 'the sandbox and a contract each have a bench');
  all = withCredit(all, k2, credit, '', true); all = withCredit(all, k2, null, k2); assert.deepEqual(creditOf(all, k2), credit, 'saved: the line comes back with the saved design, although the bench has another motor now'); assert.deepEqual(all.now.map((p) => p[0]), [k3]);
  const back = readCredits(JSON.stringify(all)); assert.deepEqual(back, all, 'the round trip through the storage of the browser'); assert.deepEqual(creditOf(back, k2), credit); assert.equal(shareBody('ab'.repeat(16), 'Kite', { name: 'Co', mark: {} }, taken, creditOf(back, k2)).after, credit.id, 'and it is sent again when the copy is shared');
  for (let i = 0; i < 60; i++) all = withCredit(all, `key${String(i).padStart(4, '0')}`, { ...credit, id: `orig${String(i).padStart(6, '0')}` }, '', true); assert.equal(all.kept.length, MOST_CREDITS); assert.equal(all.now.length, MOST_BENCHES); assert.equal(all.kept.at(-1)![0], 'key0059'); assert.equal(creditOf(all, k2), null, 'the oldest go');
  assert.deepEqual(readCredits('{"now":[["zzzzzzz",{"id":"orig000001","name":"<b>Sparrow</b> with a name that is too long","company":"Vale"}]],"kept":[["short",{}],["abcdefg",{"id":"X","name":"a","company":"b"}],7,null,["abcdefg",{"id":"orig000002","name":"a","company":"b","extra":1}]],"more":1}'), { now: [['zzzzzzz', { id: 'orig000001', name: '<b>Sparrow</b> with a na', company: 'Vale' }]], kept: [['abcdefg', { id: 'orig000002', name: 'a', company: 'b' }]] });
  for (const bad of ['', 'x', '[]', 'null', '{"now":5,"kept":"all"}']) assert.deepEqual(readCredits(bad), { now: [], kept: [] }); assert.equal(readCredit({ id: 'orig000001', name: '', company: 'x' }), null); assert.equal(readCredit(null), null);
});
test('a card names the motor that it was built on, and the same line comes back from the service', () => {
  const copy = readCard(whole({ id: 'copy000001', name: 'Sparrow Hawk', after: { id: 'k3f9x0a2bq', name: 'Kestrel 2', company: 'Quarry Lane' } }))!, original = readCard(whole())!, credit: Credit = { id: original.id, name: original.name, company: original.company };
  assert.deepEqual(copy.after, credit); assert.equal(afterOf(copy.after!), 'after Kestrel 2 by Quarry Lane'); assert.equal(builtOn(credit), 'Built on Kestrel 2 by Quarry Lane'); assert.equal(readCard(whole({ after: null }))!.after, undefined); assert.equal(readCard(whole({ after: 'k3f9x0a2bq' }))!.after, undefined);
});
test('what a browser keeps of the community: a key, and the ids of what it shared, liked, built on and reported', () => {
  assert.deepEqual(readMine(null), { key: '', shared: [], liked: [], built: [], reported: [], praised: [], likes: 0, copies: 0 }); const m = readMine(JSON.stringify({ key: 'AB'.repeat(16), shared: ['k3f9x0a2bq', 'k3f9x0a2bq', '<b>', 5, 'second0001'], liked: 'all', built: [null], reported: ['r00001'], praised: ['p00001', 'p00001'], likes: 7.9, copies: -2, more: 1 }));
  assert.deepEqual(m, { key: '', shared: ['k3f9x0a2bq', 'second0001'], liked: [], built: [], reported: ['r00001'], praised: ['p00001'], likes: 7, copies: 0 }, 'a key has 32 small hex signs'); assert.equal(readMine(JSON.stringify({ key: 'ab'.repeat(16) })).key, 'ab'.repeat(16)); for (const bad of ['', 'x', '[]', 'null', '5']) assert.deepEqual(readMine(bad), readMine(null));
  assert.deepEqual(withId(['a', 'b'], 'c'), ['a', 'b', 'c']); assert.deepEqual(withId(['a', 'b'], 'a'), ['b', 'a'], 'the newest last'); assert.deepEqual(withId(['a', 'b'], 'a', false), ['b']); assert.deepEqual(withId(['a'], 'z', false), ['a']); let long: string[] = []; for (let i = 0; i < MOST_MINE + 20; i++) long = withId(long, `id${i}`); assert.equal(long.length, MOST_MINE); assert.equal(long[0], 'id20');
});
test('how long ago a design was shared, in plain words', () => {
  const now = at('2026-12-30T12:00Z'); assert.equal(sayAge(at('2026-12-30T00:00Z'), now), 'today'); assert.equal(sayAge(at('2026-12-29T23:59Z'), now), 'yesterday'); assert.equal(sayAge(at('2026-12-27T12:00Z'), now), '3 days ago'); assert.equal(sayAge(at('2026-12-17T12:00Z'), now), '13 days ago');
  assert.equal(sayAge(at('2026-12-16T12:00Z'), now), '2 weeks ago'); assert.equal(sayAge(at('2026-10-25T12:00Z'), now), '9 weeks ago'); assert.equal(sayAge(at('2026-10-01T12:00Z'), now), '1 Oct 2026'); assert.equal(sayAge(now + 5 * DAY, now), 'today', 'a clock that is ahead');
});

test('what a shared motor answers: a contract by its code, or the fly-off of a week whose class it has; anything else is a free design', () => {
  const week = '2026-12-28', wed = at('2026-12-30T12:00Z'), c = classOf(week), fly = starterOf(c)!, other = setField(fly, 'caseOd', c.od + 20, true), p = flyPurpose(week); assert.equal(p, 'f-2026-12-28'); assert.equal(flyWeek(p), week);
  for (const good of ['c-3', 'c-9', CONTRACT.code, '2-0k3f9', '3-zzzzz', p, 'f-2027-01-04']) assert.equal(readPurpose(good), good, good);
  for (const bad of [null, 7, {}, '', 'c-99', 'C-3', ' c-3', 'c-3 ', '#c=c-3', '2-k3f9', '2-0K3F9', '9-zzzzz', 'f-2026-12-29', 'f-2027-13-01', 'f-', 'f-2026-12-28x', 'x'.repeat(40), '<b>c-3</b>']) assert.equal(readPurpose(bad), '', String(bad));
  assert.equal(flyWeek('c-3'), ''); assert.equal(flyWeek('f-2026-12-30'), '', 'a Wednesday begins no fly-off');
  // on the bench: the contract that the motor lies on comes first; in the sandbox a motor of this week's class is for the fly-off, and any other motor is free
  assert.equal(purposeFor(['c-3'], fly, wed), 'c-3'); assert.equal(purposeFor(['no code', '2-0k3f9'], fly, wed), '2-0k3f9'); assert.equal(purposeFor([], fly, wed), p); assert.equal(purposeFor(['no code'], fly, wed), p); assert.equal(purposeFor([], other, wed), ''); assert.equal(purposeFor([], { ...fly, burn: { a: 9, n: 0.3 } } as typeof fly, wed), '', 'a propellant of one’s own enters no fly-off');
  assert.notEqual(purposeFor([], fly, at('2027-01-06T12:00Z')), p, 'next week has a class of its own');
  // what the service asks before it writes a purpose on a card
  assert.equal(mayAnswer(p, fly, wed), true); assert.equal(mayAnswer(p, other, wed), false, 'not a motor of that class'); assert.equal(mayAnswer('f-2027-01-04', fly, wed), false, 'a fly-off that has not begun'); assert.equal(mayAnswer(p, fly, at('2027-03-01T00:00Z')), true, 'a fly-off of the past stays on its card'); assert.equal(mayAnswer('c-3', other, wed), true); assert.equal(mayAnswer('nonsense', fly, wed), false);
  // the words, and the height: worked out by whoever looks
  assert.equal(sayPurpose('c-3', 'Forty motors for a fast test sled'), 'For contract c-3: Forty motors for a fast test sled'); assert.equal(sayPurpose('2-0k3f9'), 'For contract 2-0k3f9'); assert.equal(sayPurpose(''), ''); assert.match(sayPurpose(p), new RegExp(`^For the fly-off of 28 December 2026 to 3 January 2027: ${c.od} mm class$`)); assert.equal(sayPurpose(p, '', wed), `For this week’s fly-off: ${c.od} mm class`); assert.match(sayPurpose(p, '', at('2027-01-06T12:00Z')), /^For the fly-off of 28 December/);
  const flown = flownFor(p, fly)!, seen = check(c, fly); assert.deepEqual(flown, { fits: true, top: seen.flight!.top, fail: 0 }); assert.equal(flownFor('c-3', fly), null); assert.equal(flownFor(p, other)!.fits, false);
  // the card and the share
  assert.equal(readCard(whole({ for: 'c-3' }))!.for, 'c-3'); assert.equal(readCard(whole({ for: p }))!.for, p); for (const bad of ['C-3', '<b>', 7, null, 'f-2026-12-29']) assert.equal('for' in readCard(whole({ for: bad }))!, false, `${String(bad)}: the card stays, as a free design`);
  const key = 'ab'.repeat(16), co = { name: 'Quarry Lane', mark: { text: 'ql' } }; assert.equal(shareBody(key, 'Kite', co, fly, null, '', p).for, p); assert.equal('for' in shareBody(key, 'Kite', co, fly, null, '', 'nonsense'), false); assert.equal('for' in shareBody(key, 'Kite', co, fly), false, 'a free design sends none');
  assert.deepEqual(ranked([card('a', 0, 5), card('b', 9, 1), card('c', 2, 9)], 'fly', wed).map((r) => r.id), ['c', 'a', 'b'], 'the list of the fly-off: the newest first');
});
