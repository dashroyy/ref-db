import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as modules from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { mock, test } from 'node:test';
import { A_DAY, MOST_CODE, MOST_KEPT, MOST_NAME, PAGE, REPORTS, bestOf, codeOf, dropped, ranked, readCard, readListing, readShared, type Sort } from '../src/lib/game/community.ts';
import { idOf, readDesign } from '../src/lib/game/contract.ts';
import { classOf, starterOf } from '../src/lib/game/flyoff.ts';
import { slotsOf } from '../src/lib/game/league.ts';
import { LATER, NEVER } from '../src/lib/game/league.ts';
import { goodMotor } from '../src/lib/game/options.ts';

// The service's side of the community (service/src/community.ts): what it takes, what it refuses, how often, and in which order it deals the cards. It gets the database of Node, and at the end a front door of cardboard.
const here = existsSync(new URL('../service/node_modules/obscenity', import.meta.url)) && 'registerHooks' in modules, skip = !here && 'the packages of service/ are not installed';
if (here) modules.registerHooks({ resolve: (name, context, next) => (name === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true } : next(name, context)) });
const { Shelf } = here ? await import('../service/src/community.ts') : null!, { League, No } = here ? await import('../service/src/table.ts') : null!;
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-30T12:00Z') }); // for the front door at the end, whose clock is that of the server
const T0 = Date.parse('2026-12-30T12:00Z'), DAY = 864e5, HOME = '203.0.113.7', token = (i: number) => i.toString(16).padStart(32, '0'), lineNo = (i: number) => `198.51.${Math.floor(i / 250)}.${i % 250}`;
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, MOTORS = Array.from({ length: 40 }, () => goodMotor(rnd)), code = (i: number) => codeOf(MOTORS[i]);
function open() {
  const db = new DatabaseSync(':memory:'), asked: string[] = [], sql = (q: string, ...v: (string | number | null)[]) => { asked.push(q); return /^\s*SELECT/.test(q) ? (db.prepare(q).all(...v) as Record<string, unknown>[]) : (db.prepare(q).run(...v), []); };
  const table = new League(sql), shelf = new Shelf(sql); shelf.salt = 'a word for the tests'; // so that the same addresses fall on the same numbers each time
  const share = (i: number, by = 0, more: Record<string, unknown> = {}, from = HOME, now = T0) => shelf.share({ token: token(by), name: `Motor ${i}`, company: `Company No ${by + 100}`, mark: { text: 'AB' }, code: code(i), ...more }, from, now);
  /** A design straight into the books, for the tests that need thousands. */
  const put = (id: string, at: number, likes = 0, by = 0) => void sql('INSERT INTO shared (id, key, name, company, mark, code, motor, after, at, likes) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)', id, `key ${by}`, `Motor ${id}`, `Company ${by}`, '{"text":"AB","shape":"plate","hue":205}', code(0), `motor ${id}`, at, likes);
  return { db, sql, asked, table, shelf, share, put };
}
const refused = async (work: Promise<unknown>, status: number, words?: RegExp) => { await assert.rejects(work, (e: unknown) => { assert.ok(e instanceof No, String(e)); assert.equal(e.status, status, e.message); if (words) assert.match(e.message, words); return true; }); };

test('a shared motor comes back as a card: the two names, the logo and the motor, and nothing else that was sent', { skip }, async () => {
  const { shelf, sql } = open(), d = { ...MOTORS[0], name: 'WORDS ON THE CASE', paint: 'white' }, sent = codeOf(d);
  const { id } = await shelf.share({ token: token(1), name: '  Kestrel   2 ', company: 'Quarry Lane', mark: { text: 'ql', shape: 'shield', hue: 175, tag: 'a line under the name' }, code: sent, likes: 99, built: 7, at: 5, hidden: 0, push: 1e9, after: 'nosuchdesign' }, HOME, T0);
  const l = shelf.list('new', 0, T0), c = l.rows[0]; assert.equal(l.rows.length, 1); assert.deepEqual({ ...c, mark: null }, { id, name: 'Kestrel 2', company: 'Quarry Lane', mark: null, code: codeOf(readDesign(d)!), likes: 0, built: 0, at: T0 }); assert.equal(readShared(c.code)!.caseOd, readShared(sent)!.caseOd); assert.deepEqual(c.mark, { text: 'QL', shape: 'shield', hue: 175 }, 'the line under the name is not shown, so it is not kept');
  assert.equal(readShared(c.code)!.name, undefined, 'the words on the case are not shared'); assert.equal(readShared(c.code)!.paint, 'white'); assert.equal(idOf(readShared(c.code)!), idOf(d)); assert.deepEqual(readCard(JSON.parse(JSON.stringify(c))), c, 'the page reads what the service says');
  assert.match(String(sql('SELECT key FROM shared')[0].key), /^[0-9a-f]{64}$/, 'the key is kept as a hash'); assert.equal(l.week, '2026-12-28'); assert.equal(l.best, null); assert.equal(l.more, false);
});
test('a name of a motor has 24 characters at most and goes through the filter of the table, with the name of the company and beside it', { skip }, async () => {
  const { shelf, share } = open(); assert.equal(MOST_NAME, 24);
  for (const name of ['', '   ', '!!!', '\u200b']) await refused(share(0, 0, { name }), 422, /needs a name/); await refused(share(0, 0, { company: '' }), 422, /company needs a name/);
  for (const name of ['Fuck it', 'Sh1t storm', 'H1tler', 'Motor Кestrel']) await refused(share(0, 0, { name }), 422); for (const company of ['Nazi Rocketry', 'Shit & Sons']) await refused(share(0, 0, { company }), 422, /company/);
  await refused(share(0, 0, { name: 'Kill all', company: 'Jews' }), 422, /name for a motor/); await refused(share(0, 0, { mark: { text: '卐' } }), 422); assert.equal(shelf.list('new', 0, T0).rows.length, 0, 'none of them is on the shelf');
  await share(0, 0, { name: 'A name that is much longer than twenty-four characters' }); assert.equal(shelf.list('new', 0, T0).rows[0].name, 'A name that is much long'); await share(1, 0, { name: 'Scunthorpe Mk 2', company: 'Cummins & Sons' }); // harmless ones pass
  await refused(shelf.share({ name: 'x', company: 'y', code: code(2) }, HOME, T0), NEVER, /no key/); await refused(shelf.share({ token: 'short', name: 'x', company: 'y', code: code(2) }, HOME, T0), NEVER);
});
test('a code is of bounded size and must read back as a motor; what is out of range is held in it', { skip }, async () => {
  const { shelf, share } = open(), enc = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
  for (const bad of [undefined, 5, '', 'not a code!', enc('text'), enc({ port: { kind: 'no such port' } }), enc([1, 2]), `${code(0)}${'A'.repeat(MOST_CODE)}`]) await refused(share(0, 0, { code: bad }), NEVER, /not a motor/);
  await refused(share(0, 0, { code: enc({ ...MOTORS[0], caseMat: 'unobtainium' }) }), LATER, /being updated/); // a material that this version does not know: the page is the newer one
  const wild = { ...MOTORS[1], caseOd: 1e9, wall: -3, throatD: 0, script: '<script>alert(1)</script>', name: '<img src=x onerror=alert(1)>' }; await share(1, 0, { code: enc(wild) }); const kept = shelf.list('new', 0, T0).rows[0].code, d = readShared(kept)!;
  assert.equal(kept, codeOf(readDesign(wild)!)); assert.ok(d.caseOd <= 1000 && d.wall > 0 && d.throatD > 0); assert.ok(!Buffer.from(kept, 'base64url').toString().includes('script') && !Buffer.from(kept, 'base64url').toString().includes('onerror'), 'what is no part of a motor is not kept'); assert.ok(kept.length < MOST_CODE);
});
test('the same motor is on the shelf once, whatever its name and paint', { skip }, async () => {
  const { share, shelf } = open(); await share(0, 0, { name: 'First' }); await refused(share(0, 0, { name: 'Again' }), 409, /You have shared this motor already, as First\./); await refused(share(0, 1, { name: 'Mine now' }), 409, /in the community already, as First by Company No 100\./);
  await refused(share(0, 1, { code: codeOf({ ...MOTORS[0], paint: 'red', name: 'OTHER' }) }), 409); await shelf.withdraw({ token: token(0), id: shelf.list('new', 0, T0).rows[0].id }); await share(0, 1, { name: 'Mine now' }); // once it is withdrawn, the motor is free again
});
test('six designs a day from one browser, forty from one address, five hundred from everyone; the next day starts afresh', { skip }, async () => {
  const { share, sql, shelf } = open(); assert.deepEqual(A_DAY.share, { browser: 6, line: 40, all: 500 });
  for (let i = 0; i < 6; i++) await share(i, 0); await refused(share(6, 0), 429, /six|6 designs today/); for (let i = 6; i < 12; i++) await share(i, 1); sql("UPDATE quota SET n = 40 WHERE who LIKE 'share l %'"); await refused(share(12, 2), 429, /from your network/); await share(12, 2, {}, lineNo(1)); // the neighbour is served
  await refused(share(13, 0, {}, lineNo(2)), 429, /6 designs today/); // the browser has its six, from wherever it calls
  sql("UPDATE quota SET n = 499 WHERE who = 'share *'"); await share(13, 3, {}, lineNo(3)); await refused(share(14, 4, {}, lineNo(4)), 429, /as many designs as it can today/);
  await share(14, 0, {}, HOME, T0 + DAY); shelf.daily(T0 + DAY); assert.deepEqual(sql('SELECT day FROM quota GROUP BY day').map((r) => r.day), ['2026-12-31'], 'the counts of yesterday are gone');
  await refused(share(15, 0, { name: 'Shit' }, HOME, T0 + DAY), 422); await refused(share(14, 5, {}, HOME, T0 + DAY), 409); assert.equal(Number(sql("SELECT n FROM quota WHERE who = 'share *' AND day = '2026-12-31'")[0].n), 1, 'what is refused for another reason is not counted');
});
test('a like counts once for each browser and can be taken back; none for one’s own design; 150 a day from one address', { skip }, async () => {
  const { share, shelf, sql } = open(), { id } = await share(0, 0), like = (by: number, on = true, from = HOME) => shelf.like({ token: token(by), id, on }, from, T0);
  assert.deepEqual(await like(1), { likes: 1 }); assert.deepEqual(await like(1), { likes: 1 }, 'twice is once'); assert.deepEqual(await like(2), { likes: 2 }); assert.deepEqual(await like(1, false), { likes: 1 }); assert.deepEqual(await like(1, false), { likes: 1 }); assert.deepEqual(await like(3, false), { likes: 1 }, 'nothing to take back');
  await refused(like(0), NEVER, /your own design/); await refused(shelf.like({ token: token(1), id: 'nosuchdesign' }, HOME, T0), 404); await refused(shelf.like({ token: token(1), id: '<b>' }, HOME, T0), NEVER); assert.equal(shelf.list('liked', 0, T0 + 6e4).rows[0].likes, 1);
  assert.equal(A_DAY.like.line, 150); sql("UPDATE quota SET n = 150 WHERE who LIKE 'like l %'"); await refused(like(4), 429, /likes from your network/); assert.deepEqual(await like(2, false), { likes: 0 }, 'taking one back is always possible'); assert.deepEqual(await like(4, true, lineNo(7)), { likes: 1 });
  sql("UPDATE quota SET n = 3000 WHERE who = 'like *'"); await refused(like(5, true, lineNo(8)), 429, /as many likes as it can/);
});
test('a copy to build on counts once for each browser and never for the maker; the card of a shared copy names the original from the books', { skip }, async () => {
  const { share, shelf } = open(), { id } = await share(0, 0, { name: 'Sparrow' }), copy = (by: number) => shelf.copy({ token: token(by), id }, HOME, T0);
  assert.deepEqual(await copy(1), { built: 1 }); assert.deepEqual(await copy(1), { built: 1 }); assert.deepEqual(await copy(0), { built: 1 }, 'not the maker'); assert.deepEqual(await copy(2), { built: 2 }); await refused(shelf.copy({ token: token(1), id: 'nosuchdesign' }, HOME, T0), 404);
  const second = await share(1, 1, { name: 'Sparrow Hawk', after: id, afterName: 'A FALSE NAME', afterCompany: 'A FALSE COMPANY' }, HOME, T0 + 1), third = await share(2, 2, { name: 'Kite', after: second.id }, HOME, T0 + 2), cards = shelf.list('new', 0, T0 + 9).rows;
  assert.deepEqual(cards.map((c) => [c.name, c.after ?? null]), [['Kite', { id: second.id, name: 'Sparrow Hawk', company: 'Company No 101' }], ['Sparrow Hawk', { id, name: 'Sparrow', company: 'Company No 100' }], ['Sparrow', null]]); assert.equal(cards[2].built, 2);
  await shelf.withdraw({ token: token(0), id }); assert.equal(shelf.list('new', 0, T0 + 99).rows.find((c) => c.id === second.id)!.after, undefined, 'the original is gone, and so is its name'); assert.ok(third.id);
});
test('three browsers on three addresses hide a design, and the reporter is told nothing; the owner shows it again for good', { skip }, async () => {
  const { share, shelf, sql } = open(), { id } = await share(0, 0), other = await share(1, 0), report = (by: number, from: string, what = id) => shelf.report({ token: token(by), id: what }, from, T0), seen = () => shelf.list('new', 0, T0).rows.map((c) => c.id); assert.equal(REPORTS, 3);
  assert.deepEqual(await report(1, lineNo(1)), {}); assert.deepEqual(await report(1, lineNo(2)), {}, 'the same browser again'); assert.deepEqual(await report(2, lineNo(1)), {}); assert.deepEqual(await report(3, lineNo(1)), {}); assert.deepEqual(await report(4, lineNo(1)), {});
  assert.ok(seen().includes(id), 'four browsers of one address are one report'); assert.deepEqual(await report(0, lineNo(5)), {}); assert.ok(seen().includes(id), 'the maker cannot report it away'); assert.deepEqual(await report(5, lineNo(2)), {}); assert.ok(seen().includes(id), 'two addresses');
  assert.deepEqual(await report(6, lineNo(3)), {}); assert.deepEqual(seen(), [other.id], 'the third address hides it'); assert.deepEqual(await report(7, lineNo(4)), {}); assert.deepEqual(await report(8, lineNo(4), 'nosuchdesign'), {}, 'the same answer for a design that is not there');
  await refused(shelf.like({ token: token(9), id }, HOME, T0), 404); await refused(shelf.copy({ token: token(9), id }, HOME, T0), 404); assert.equal(shelf.list('liked', 0, T0).rows.length, 1); assert.equal(shelf.list('week', 0, T0).rows.length, 1);
  assert.deepEqual((await shelf.mine({ token: token(0), ids: [id, other.id, 'nosuchdesign', 7] })).rows.map((c) => [c.id, c.hidden ?? false]).sort(), [[id, true], [other.id, false]].sort(), 'its maker is told'); assert.deepEqual((await shelf.mine({ token: token(1), ids: [id] })).rows, [], 'and nobody else');
  assert.deepEqual(shelf.tend({}).rows.map((r) => [r.id, r.reports, r.hidden, r.cleared]), [[id, 6, 1, 0]]); assert.deepEqual(shelf.tend({ id, hidden: false }).rows.map((r) => [r.hidden, r.cleared]), [[0, 1]]); assert.ok(seen().includes(id));
  for (let i = 10; i < 14; i++) await report(i, lineNo(i)); assert.ok(seen().includes(id), 'cleared by the owner: reports hide it no more'); shelf.tend({ id }); assert.ok(!seen().includes(id), 'the owner hides it'); assert.throws(() => shelf.tend({ id: 'nosuchdesign' }), /No design has this id/);
  shelf.tend({ id: other.id, maker: true }); assert.deepEqual(seen(), [], 'everything of one browser'); assert.equal(A_DAY.report.line, 10); for (let i = 20; i < 31; i++) await share(i, i, {}, lineNo(i)); for (let i = 0; i < 12; i++) await shelf.report({ token: token(50), id: seen()[i % 11] }, lineNo(40), T0);
  assert.equal(Number(sql("SELECT n FROM quota WHERE who LIKE 'report l %' ORDER BY n DESC")[0].n), 10, 'ten reports a day from one address, and the eleventh is dropped without a word');
});
test('the pages are dealt in the order of the rules, 24 to a page, and no card twice', { skip }, async () => {
  const { shelf, put, sql } = open(), all: { id: string; likes: number; at: number }[] = []; let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 130; i++) { const c = { id: `design${String(i).padStart(4, '0')}`, at: T0 - Math.floor(r() * 12 * DAY / 36e5) * 36e5, likes: r() < 0.5 ? 0 : Math.floor(r() * 6) }; all.push(c); put(c.id, c.at, c.likes, i % 9); } sql("UPDATE shared SET hidden = 1 WHERE id = 'design0003'"); const shown = all.filter((c) => c.id !== 'design0003');
  for (const sort of ['new', 'liked', 'week'] as Sort[]) {
    const want = ranked(shown, sort, T0).map((c) => c.id), got: string[] = []; for (let from = 0; ; from += PAGE) { const l = shelf.list(sort, from, T0); got.push(...l.rows.map((c) => c.id)); assert.equal(l.more, from + PAGE < want.length, `${sort} from ${from}`); if (!l.more) break; }
    assert.deepEqual(got, want, sort); assert.equal(new Set(got).size, got.length); if (sort === 'week') assert.ok(want.length > 20 && want.length < shown.length, 'some are of this week, and some are not');
  }
  assert.equal(shelf.list('new', 0, T0).best?.id, bestOf(shown, T0)!.id); assert.equal(shelf.list('new', 31, T0).rows[0].id, ranked(shown, 'new', T0)[PAGE].id, 'a page begins at a multiple of 24'); assert.equal(shelf.list('new', -5, T0).rows[0].id, shelf.list('new', NaN, T0).rows[0].id);
});
test('the design of the week is the most liked of the week that is over, and without a like there is none', { skip }, () => {
  const { shelf, put, sql } = open(), mon = Date.parse('2026-12-28T00:00Z'); put('thisweek01', mon + 5, 50); put('lastweek01', mon - 1, 3); put('lastweek02', mon - 7 * DAY, 3); put('lastweek03', mon - 2 * DAY, 2); put('older00001', mon - 7 * DAY - 1, 90);
  assert.equal(shelf.list('new', 0, T0).best?.id, 'lastweek02', 'of two with three likes, the one that was shared first'); sql("UPDATE shared SET hidden = 2 WHERE id = 'lastweek02'"); shelf.forget(); assert.equal(shelf.list('new', 0, T0).best?.id, 'lastweek01');
  sql("UPDATE shared SET likes = 0 WHERE id LIKE 'lastweek%'"); shelf.forget(); assert.equal(shelf.list('new', 0, T0).best, null); assert.equal(shelf.list('new', 0, mon + 7 * DAY).best?.id, 'thisweek01', 'a week later');
});
test('no page reads the whole shelf: each one goes through an index and stops at its limit', { skip }, () => {
  const { shelf, put, db, asked } = open(); for (let i = 0; i < 300; i++) put(`design${String(i).padStart(4, '0')}`, T0 - i * 36e5, i % 5);
  for (const sort of ['new', 'liked', 'week'] as Sort[]) { asked.length = 0; shelf.list(sort, 24, T0); const lists = asked.filter((q) => /FROM shared/.test(q)); assert.ok(lists.length >= 1); for (const q of lists) { const plan = (db.prepare(`EXPLAIN QUERY PLAN ${q}`).all(...Array((q.match(/\?/g) ?? []).length).fill(1)) as { detail: string }[]).map((p) => p.detail).join(' | '); assert.doesNotMatch(plan, /SCAN s(?! USING)|TEMP B-TREE/, `${sort}: ${plan}`); } }
  shelf.forget(); shelf.list('new', 0, T0); asked.length = 0; shelf.list('new', 0, T0 + 29_000); assert.equal(asked.filter((q) => /FROM shared/.test(q)).length, 0, 'a page is kept for half a minute'); shelf.list('new', 0, T0 + 61_000); assert.ok(asked.length > 0);
});
test('when the shelf is full, those without a like go first, the oldest of them first', { skip }, async () => {
  const { shelf, put, sql, share } = open(), all: { id: string; likes: number; at: number }[] = []; assert.equal(MOST_KEPT, 3000);
  for (let i = 0; i < MOST_KEPT; i++) { const c = { id: `design${String(i).padStart(4, '0')}`, at: T0 - (i + 1) * 6e4, likes: i % 4 === 3 ? 0 : 1 + (i % 3) }; all.push(c); put(c.id, c.at, c.likes); } sql("INSERT INTO sign VALUES ('design2999', 'l', 'somebody', '')");
  const a = await share(0, 0, {}, lineNo(1)), now = [...all, { id: a.id, likes: 0, at: T0 }], gone = dropped(now, MOST_KEPT, a.id).map((c) => c.id); assert.deepEqual(gone, ['design2999'], 'the oldest one without a like, and not the one that has just come');
  assert.equal(sql('SELECT COUNT(*) AS n FROM shared')[0].n, MOST_KEPT); assert.equal(sql("SELECT COUNT(*) AS n FROM shared WHERE id = 'design2999'")[0].n, 0); assert.equal(sql("SELECT COUNT(*) AS n FROM sign WHERE id = 'design2999'")[0].n, 0, 'its likes go with it'); assert.equal(shelf.list('new', 0, T0).rows[0].id, a.id);
  sql("UPDATE shared SET likes = 2 WHERE likes = 0 AND id <> ?", a.id); const b = await share(1, 1, {}, lineNo(2)); assert.equal(sql('SELECT COUNT(*) AS n FROM shared WHERE id = ?', a.id)[0].n, 0, 'then the newcomer of before, which nobody liked'); assert.equal(sql('SELECT COUNT(*) AS n FROM shared')[0].n, MOST_KEPT); assert.ok(b.id);
  sql("DELETE FROM note WHERE k = 'n'"); await share(2, 2, {}, lineNo(3)); assert.equal(sql('SELECT COUNT(*) AS n FROM shared')[0].n, MOST_KEPT, 'the number of designs is counted again when it was lost');
});
test('only its maker withdraws a design, and its likes go with it', { skip }, async () => {
  const { share, shelf, sql } = open(), { id } = await share(0, 0); await shelf.like({ token: token(1), id }, HOME, T0); await shelf.copy({ token: token(1), id }, HOME, T0);
  assert.deepEqual(await shelf.withdraw({ token: token(1), id }), {}); assert.equal(shelf.list('new', 0, T0).rows.length, 1, 'not somebody else'); assert.deepEqual(await shelf.withdraw({ token: token(0), id }), {}); assert.equal(shelf.list('new', 0, T0).rows.length, 0); assert.equal(sql('SELECT COUNT(*) AS n FROM sign')[0].n, 0);
  assert.deepEqual(await shelf.withdraw({ token: token(0), id }), {}, 'twice is once'); await refused(shelf.withdraw({ id }), NEVER); assert.equal(Number(sql("SELECT v FROM note WHERE k = 'n'")[0].v), 0);
});
test('a company of the weekly table keeps its name: only the browser with its key shares under it', { skip }, async () => {
  const { share, table } = open(); await table.company({ token: token(70), name: 'Vale Rocketry', mark: { text: 'VR' } }, T0);
  await refused(share(0, 1, { company: 'Vale Rocketry' }), 409, /company of the weekly table has this name/); await refused(share(0, 1, { company: 'VΛLE  ROCKETRY' }), 409); await refused(share(0, 1, { company: 'Vale Rocketry', table: token(71) }), 409); await share(0, 1, { company: 'Vale Rocketry', table: token(70) });
  await share(1, 2, { company: 'Dale Rocketry' }); await share(2, 3, { company: 'Dale Rocketry' }); // a name that is on no table is free to all
  table.hide((await table.company({ token: token(70), name: 'Vale Rocketry', mark: { text: 'VR' } }, T0)).tag, true); await refused(share(3, 1, { company: 'Vale Rocketry', table: token(70) }), 422, /does not take the name of this company/);
});

// ---- the front door ----
const PAGE_AT = 'https://game.example';
async function serve() {
  const { default: door, League: Door } = await import('../service/src/index.ts'), db = new DatabaseSync(':memory:'), asked: string[] = []; let alarm: number | null = null;
  const env: Record<string, unknown> = { ORIGINS: PAGE_AT, ADMIN: 'a long password' }, league = new Door({ storage: { sql: { exec: (q: string, ...v: (string | number | null)[]) => ({ toArray: () => (asked.push(q), /^\s*SELECT/.test(q) ? db.prepare(q).all(...v) : (db.prepare(q).run(...v), [])) }) }, getAlarm: async () => alarm, setAlarm: async (t: number) => void (alarm = t) }, blockConcurrencyWhile: (f: () => unknown) => f() } as never, env as never); env.LEAGUE = { idFromName: (n: string) => n, get: () => league };
  const call = async (what: string, body?: unknown, o: { ip?: string; origin?: string; more?: Record<string, string> } = {}) => { const r = await door.fetch(new Request(`https://table.example/${what}`, { method: body === undefined ? 'GET' : 'POST', headers: { ...(o.origin === '' ? {} : { Origin: o.origin ?? PAGE_AT }), 'CF-Connecting-IP': o.ip ?? HOME, ...o.more }, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) }), env as never); return { status: r.status, said: (await r.json()) as Record<string, unknown>, head: r.headers }; };
  return { call, asked, league };
}
test('a card carries what its motor answers; a motor of the fly-off that runs waits until Monday, and so does an answer to a contract of the running week; older books get the column', { skip }, async () => {
  const { shelf, share, put, db, asked } = open(), week = '2026-12-28', MON = Date.parse('2027-01-04T00:00Z'), c = classOf(week), fly = starterOf(c)!, far = MOTORS.findIndex((m, i) => m.caseOd !== c.od && MOTORS[i + 1].caseOd !== c.od), forOf = (id: string, now = MON) => readListing(shelf.list('new', 0, (shelf.forget(), now)))!.rows.find((r) => r.id === id)!.for;
  const flyer = (more: Record<string, unknown>, now: number, by = 1) => shelf.share({ token: token(by), name: 'Flyer', company: `Company No ${by + 100}`, mark: { text: 'AB' }, code: codeOf(fly), ...more }, HOME, now);
  // while the week runs: no motor of its class is taken, whatever the page says it is for, to its last moment; a motor that lies on a contract is an answer to that
  for (const more of [{ for: `f-${week}` }, {}, { for: 'nonsense' }, { for: 'f-2026-12-21' }]) await refused(flyer(more, T0), 409, /from Monday, when the fly-off is over/); await refused(flyer({ for: `f-${week}` }, MON - 1), 409, /when the fly-off is over/);
  const a = await flyer({ for: `f-${week}` }, MON); assert.equal(forOf(a.id), `f-${week}`, 'on Monday it is taken, as what it was built for');
  const b = await share(far, 2, { for: `f-${week}` }, HOME, MON); assert.equal(forOf(b.id), undefined, 'not a motor of that class: shared as a free design'); const d = await share(far + 1, 3, { for: 'c-3' }); assert.equal(forOf(d.id), 'c-3');
  for (const [i, bad] of ['nonsense', 'C-3', 'f-2027-01-04', '<b>', 7, null].entries()) { const q = await share(2 + i, 4 + i, { for: bad }, lineNo(i), MON + 8 * DAY); assert.equal(forOf(q.id, MON + 8 * DAY), undefined, String(bad)); }
  const day = slotsOf(week, T0)[0].code; await refused(share(12, 12, { for: day }, lineNo(20)), 409, /when its contract’s week is over/); assert.equal((await share(12, 12, { for: day }, lineNo(20), MON + 8 * DAY)).id.length, 10, 'after its week it is taken');
  // the list of the fly-offs: only those that answer one, the last week first, through an index
  put('free000001', MON + 5, 3); shelf.forget(); asked.length = 0; const l = readListing(shelf.list('fly', 0, MON + 10))!; assert.deepEqual(l.rows.map((r) => r.id), [a.id]); assert.equal(l.more, false);
  const lists = asked.filter((x) => /s\.purpose >= 'f-'/.test(x)); assert.equal(lists.length, 1); assert.deepEqual(readListing(shelf.list('fly', 0, MON + 20 * DAY))!.rows.map((r) => r.id), [a.id], 'in later weeks too: the list is of the fly-offs that are over'); for (const q of lists) { const plan = (db.prepare(`EXPLAIN QUERY PLAN ${q}`).all(...Array((q.match(/\?/g) ?? []).length).fill(1)) as { detail: string }[]).map((x) => x.detail).join(' | '); assert.match(plan, /shared_for/); assert.doesNotMatch(plan, /SCAN s(?! USING)|TEMP B-TREE/, plan); }
  assert.equal(((await shelf.mine({ token: token(1), ids: [a.id] })).rows[0] as { for?: string }).for, `f-${week}`);
  // books from before the column: it is added once, what was there reads as before, and a second start changes nothing
  const old = new DatabaseSync(':memory:'), run = (q: string, ...v: (string | number | null)[]) => (/^\s*SELECT/.test(q) ? (old.prepare(q).all(...v) as Record<string, unknown>[]) : (old.prepare(q).run(...v), []));
  run('CREATE TABLE shared (id TEXT PRIMARY KEY, key TEXT NOT NULL, name TEXT NOT NULL, company TEXT NOT NULL, mark TEXT NOT NULL, code TEXT NOT NULL, motor TEXT NOT NULL UNIQUE, after TEXT, at INTEGER NOT NULL, likes INTEGER NOT NULL DEFAULT 0, built INTEGER NOT NULL DEFAULT 0, reports INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, cleared INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID');
  run('INSERT INTO shared (id, key, name, company, mark, code, motor, after, at) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)', 'before0001', 'key', 'Old one', 'Company', '{"text":"AB","shape":"plate","hue":205}', code(0), 'motor', T0 - DAY);
  new League(run); const again = new Shelf(run), had = readListing(again.list('new', 0, T0))!.rows; assert.equal(had.length, 1); assert.equal(had[0].name, 'Old one'); assert.equal('for' in had[0], false); again.salt = 'a word';
  const made = await again.share({ token: token(1), name: 'Flyer', company: 'Company No 101', mark: { text: 'AB' }, code: codeOf(fly), for: `f-${week}` }, HOME, MON); const twice = new Shelf(run); assert.equal(readListing(twice.list('fly', 0, MON))!.rows[0].id, made.id); assert.equal(readListing(twice.list('new', 0, MON))!.rows.length, 2);
});

test('the front door: everyone reads the shelf, only the game writes on it, and only the owner tends it', { skip }, async () => {
  const { call, asked } = await serve(), body = (i: number, by = 0) => ({ token: token(by), name: `Motor ${i}`, company: `Company No ${by + 100}`, mark: { text: 'AB' }, code: code(i) });
  const none = await call('community'); assert.equal(none.status, 200); assert.deepEqual(none.said, { week: '2026-12-28', best: null, rows: [], more: false }); assert.equal(none.head.get('Cache-Control'), 'public, max-age=30'); assert.equal((await call('community?sort=liked', undefined, { origin: 'https://elsewhere.example' })).status, 200);
  assert.equal((await call('share', body(0), { origin: 'https://elsewhere.example' })).status, 403); assert.equal((await call('share', body(0), { origin: '' })).status, 403); assert.equal((await call('like', '{', {})).status, NEVER); assert.equal((await call('share', { ...body(0), pad: 'x'.repeat(12_000) })).status, NEVER, 'too long');
  const made = await call('share', body(0)); assert.equal(made.status, 200); const id = String(made.said.id); assert.match(id, /^[0-9a-z]{10}$/); assert.equal(readListing((await call('community')).said)!.rows[0].id, id, 'the page that the sharer asks for next is new');
  assert.deepEqual((await call('like', { token: token(1), id })).said, { likes: 1 }); assert.equal(readListing((await call('community')).said)!.rows[0].likes, 0, 'a like is on the page within half a minute'); assert.equal(readListing((await call('community', undefined, { more: { 'Cache-Control': 'no-cache' } })).said)!.rows[0].likes, 0, 'the server keeps its own copy as long');
  mock.timers.tick(31_000); assert.equal(readListing((await call('community')).said)!.rows[0].likes, 1); asked.length = 0; for (const q of ['community?sort=zzz', 'community?from=7', 'community?from=-24', 'community?from=1e9', 'community?sort=new&from=0&x=<script>']) assert.equal((await call(q)).status, 200); assert.equal(asked.filter((q) => /FROM shared/.test(q)).length, 0, 'whatever the address says, it is one of thirty pages');
  assert.deepEqual((await call('report', { token: token(2), id })).said, {}); assert.deepEqual((await call('copy', { token: token(2), id })).said, { built: 1 }); assert.equal(((await call('mine', { token: token(0), ids: [id] })).said.rows as unknown[]).length, 1);
  assert.equal((await call('shelf', { admin: 'wrong', id }, { origin: '' })).status, 404); const tended = await call('shelf', { admin: 'a long password', id }, { origin: '' }); assert.equal(tended.status, 200); assert.equal(readListing((await call('community')).said)!.rows.length, 0, 'hidden at once');
  assert.deepEqual((await call('shelf', { admin: 'a long password' }, { origin: '' })).said.rows, [{ id, name: 'Motor 0', company: 'Company No 100', reports: 1, hidden: 2, cleared: 0 }]); assert.deepEqual((await call('withdraw', { token: token(0), id })).said, {}); assert.equal((await call('community', {})).status, 404, 'nothing is posted to the shelf itself');
});
test('the community leaves the weekly table alone: a like does not make the table read its books again, and the old doors answer as before', { skip }, async () => {
  const { call, asked } = await serve(), made = await call('share', { token: token(0), name: 'Motor', company: 'Company No 100', mark: { text: 'AB' }, code: code(0) }), id = String(made.said.id); assert.equal((await call('week')).status, 200); asked.length = 0;
  await call('like', { token: token(1), id }); await call('copy', { token: token(1), id }); await call('report', { token: token(1), id }); await call('mine', { token: token(0), ids: [id] }); await call('share', { token: token(1), name: 'Motor', company: 'Company No 101', mark: { text: 'AB' }, code: code(1) }); assert.equal((await call('week')).status, 200); assert.equal(asked.filter((q) => /FROM result|FROM company c|JOIN company/.test(q)).length, 0, 'the copy of the table stays');
  assert.equal((await call('company', { token: token(5), name: 'Company No 105', mark: { text: 'AB' } })).status, 200); assert.equal((await call('leave', { token: token(5) })).status, 200); assert.equal((await call('nothing')).status, 404); assert.equal((await call('hide', { admin: 'wrong', tag: 'x' }, { origin: '' })).status, 404);
  for (let i = 0; i < 190; i++) await call('like', { token: token(1), id, on: i % 2 === 0 }); assert.equal((await call('like', { token: token(1), id })).status, 429, '180 calls in ten minutes for each address, as for the table'); assert.equal((await call('community')).status, 200, 'and reading is free');
});
