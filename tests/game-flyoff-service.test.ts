import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as modules from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { mock, test } from 'node:test';
import { codeOf, readShared } from '../src/lib/game/community.ts';
import { idOf, setField } from '../src/lib/game/contract.ts';
import { A_DAY, MOST_SENT, check, classOf, endOf, ranked, readListing, rivalsOf, sentRows, type Flight, type Sent } from '../src/lib/game/flyoff.ts';
import { LATER, NEVER } from '../src/lib/game/league.ts';
import { GENERATOR } from '../src/lib/game/orders.ts';

// The service's side of the weekly fly-off (service/src/flyoff.ts): what it takes, what it refuses, how often, how the week turns, and that nobody is sent a motor. It gets the database of Node, and at the end a front door of cardboard.
const here = existsSync(new URL('../service/node_modules/obscenity', import.meta.url)) && 'registerHooks' in modules, skip = !here && 'the packages of service/ are not installed';
if (here) modules.registerHooks({ resolve: (name, context, next) => (name === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true } : next(name, context)) });
const { Pad } = here ? await import('../service/src/flyoff.ts') : null!, { League, No } = here ? await import('../service/src/table.ts') : null!;
const WEEK = '2027-01-04', T0 = Date.parse('2027-01-06T12:00Z'), DAY = 864e5, END = endOf(WEEK), HOME = '203.0.113.7', token = (i: number) => i.toString(16).padStart(32, '0'), C = classOf(WEEK);
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: T0 }); // for the front door at the end, whose clock is that of the server
/** The motors of the week's rivals are motors that may be entered: the tests fly them under other names. Each is another motor, and one more is a little shorter than the first. */
const MOTORS = rivalsOf(C).map((r) => r.design), code = (i: number) => codeOf(MOTORS[i]);
function open() {
  const db = new DatabaseSync(':memory:'), asked: string[] = [], sql = (q: string, ...v: (string | number | null)[]) => { asked.push(q); return /^\s*SELECT/.test(q) ? (db.prepare(q).all(...v) as Record<string, unknown>[]) : (db.prepare(q).run(...v), []); };
  const table = new League(sql), pad = new Pad(sql, async (from: string) => `line of ${from}`);
  const enter = (i: number, by = 0, more: Record<string, unknown> = {}, from = HOME, now = T0) => pad.enter({ token: token(by), v: GENERATOR, name: `Company No ${by + 100}`, mark: { text: 'AB' }, code: code(i), ...more }, from, now) as Promise<{ top: number; fail: boolean; place: number; count: number }>;
  /** A row straight into the books, for the tests that need many. */
  const put = (week: string, by: number, top: number, failed = 0, at = T0) => void sql('INSERT INTO flyoff (week, key, tag, name, mark, code, motor, top, failed, flight, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', week, `key ${by}`, by.toString(16).padStart(12, '0'), `Firm ${by}`, '{"text":"AB","shape":"plate","hue":205}', code(0), `motor ${by}`, top, failed, JSON.stringify({ top, at: 30, out: 5, fast: 400, fail: failed ? 2 : 0, dt: 15, h: [0, Math.round(top / 2), top] } satisfies Flight), at);
  return { db, sql, asked, table, pad, enter, put };
}
const refused = async (work: Promise<unknown>, status: number, words?: RegExp) => { await assert.rejects(work, (e: unknown) => { assert.ok(e instanceof No, String(e)); assert.equal(e.status, status, e.message); if (words) assert.match(e.message, words); return true; }); };

test('a motor is entered: the service checks it and flies it itself, and says how it flew and never what it is', { skip }, async () => {
  const { pad, enter, sql } = open(), said = await enter(0, 1, { name: '  Quarry   Lane ', mark: { text: 'ql', shape: 'shield', hue: 175, rim: 'laurel', tag: 'a line under the name' }, top: 99999, place: 1, flight: { top: 99999 } }), own = check(C, MOTORS[0]);
  assert.deepEqual(said, { top: own.flight!.top, fail: !!own.flight!.fail, place: 1, count: 1, body: '4ps', paint: '' }, 'the height is worked out here, whatever was sent; a page that says no body flies the plain one');
  const l = pad.list('', '', T0); assert.equal(l.week, WEEK); assert.equal(l.final, false); assert.equal(l.ends, END); assert.equal(l.count, 1); assert.equal(l.rows.length, 1); const r = l.rows[0];
  assert.deepEqual({ ...r, tag: '' }, { tag: '', name: 'Quarry Lane', mark: { text: 'QL', shape: 'shield', hue: 175, rim: 'laurel' }, flight: own.flight, at: T0 }, 'the name, the logo with what a winner wears, and the flight'); assert.match(r.tag, /^[0-9a-f]{12}$/);
  const wire = JSON.stringify(l); assert.ok(!wire.includes(code(0)) && !/code|motor|key|token/.test(wire), 'no motor and no key goes out'); assert.deepEqual(readListing(JSON.parse(wire)), l, 'the page reads what the service says');
  assert.match(String(sql('SELECT key FROM flyoff')[0].key), /^[0-9a-f]{64}$/, 'the key is kept as a hash'); assert.equal(idOf(readShared(String(sql('SELECT code FROM flyoff')[0].code))!), idOf(MOTORS[0]), 'the motor is kept, for the day when the week is over');
});
test('one motor for each company in a week: a new one takes the place of the one before, and the same one again costs nothing', { skip }, async () => {
  const { pad, enter, sql } = open(), first = await enter(0, 1), again = await enter(0, 1, {}, HOME, T0 + 5000); assert.deepEqual(again, first); assert.equal(Number(sql('SELECT at FROM flyoff')[0].at), T0, 'its turn stays');
  const other = await enter(2, 1, {}, HOME, T0 + 9000); assert.equal(other.count, 1); assert.notEqual(other.top, first.top); assert.equal(pad.list('', '', T0 + 9000).rows.length, 1); assert.equal(Number(sql('SELECT at FROM flyoff')[0].at), T0 + 9000, 'a new motor is a new turn');
  await enter(2, 1, { name: 'Company No 777' }, HOME, T0 + 9500); assert.equal(pad.list('', '', T0 + 9e4).rows[0].name, 'Company No 777', 'the same motor under a new name'); assert.equal(Number(sql('SELECT at FROM flyoff')[0].at), T0 + 9000);
  assert.equal(Number(sql("SELECT n FROM quota WHERE who LIKE 'fly b %'")[0].n), 2, 'two motors were flown, not four');
  // taken back
  assert.deepEqual(await pad.enter({ token: token(1), off: true }, HOME, T0 + 1e5), {}); assert.equal(pad.list('', '', T0 + 2e5).count, 0); assert.deepEqual(await pad.enter({ token: token(1), off: true }, HOME, T0 + 1e5), {}, 'twice does no harm');
});
test('what is refused: a motor that misses a line of the class, anything that is no motor, and a name that the table would not take', { skip }, async () => {
  const { pad, enter, table } = open(), long = setField(MOTORS[0], 'grainLength', 1.7 * C.length, true), wide = setField(MOTORS[0], 'caseOd', C.od + 20, true);
  await refused(enter(0, 1, { code: codeOf(long) }), NEVER, /cannot be entered\. (Length of the motor|Mass when loaded)/); await refused(enter(0, 1, { code: codeOf(wide) }), NEVER, /class of this week is \d+ mm/); await refused(enter(0, 1, { code: codeOf({ ...MOTORS[0], burn: { a: 30, n: 0.3 } }) }), NEVER, /stays in the sandbox/);
  for (const bad of ['', 'x', '!!', 'e30', 'a'.repeat(5000), 5, null, { caseOd: 100 }]) await refused(enter(0, 1, { code: bad }), NEVER, /not a motor/); await refused(pad.enter({ v: GENERATOR, name: 'A', mark: {}, code: code(0) }, HOME, T0), NEVER, /no key/); await refused(pad.enter({ token: 'short', off: true }, HOME, T0), NEVER, /no key/);
  const raw = JSON.parse(Buffer.from(code(0).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')), unknown = Buffer.from(JSON.stringify({ ...raw, caseMat: 'unobtainium' })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await refused(enter(0, 1, { code: unknown }), LATER, /being updated/); await refused(enter(0, 1, { v: GENERATOR + 1 }), LATER, /being updated/); await refused(enter(0, 1, { v: GENERATOR - 1 }), NEVER, /Load the page again/); await refused(enter(0, 1, { v: undefined }), NEVER); await refused(enter(0, 1, { week: '2026-12-28' }), NEVER, /week of this fly-off is over/);
  for (const name of ['', '   ', '!!!', '\u200b']) await refused(enter(0, 1, { name }), 422, /needs a name/); for (const name of ['Nazi Rocketry', 'Shit & Sons']) await refused(enter(0, 1, { name }), 422, /does not take the name/); await refused(enter(0, 1, { name: 'Motor Кestrel' }), 422, /two alphabets/); await refused(enter(0, 1, { mark: { text: '卐' } }), 422);
  assert.equal(pad.list('', '', T0).count, 0, 'none of them flies');
  // a company of the weekly table keeps its name: only its own browser flies under it
  await table.company({ token: token(50), name: 'Tin Shed Rockets', mark: { text: 'TS' } }, T0); await refused(enter(0, 1, { name: 'tin shed  rockets' }), 409, /weekly table has this name/); assert.equal((await enter(0, 1, { name: 'Tin Shed Rockets', table: token(50) })).count, 1);
  await refused(enter(1, 2, { name: 'Tin Shed Rockets', table: token(50) }), 409, /Another company in this fly-off/); await enter(1, 2); await refused(enter(1, 2, { name: 'Tin Shed Rockets', table: token(50) }), 409);
  table.hide((await table.company({ token: token(51), name: 'Gone Wrong Ltd', mark: {} }, T0)).tag, true); await refused(enter(2, 3, { name: 'Gone Wrong Ltd' }), 422, /does not take the name/);
});
test('limits like the community’s: so many motors a day for a browser, for a line of the network, and for everyone', { skip }, async () => {
  const { enter, sql } = open(); assert.deepEqual(A_DAY, { browser: 12, line: 150, all: 2400 });
  sql("INSERT INTO quota VALUES ('2027-01-06', ?, ?)", `fly b ${(await (await import('../service/src/table.ts')).hash(token(1))).slice(0, 16)}`, A_DAY.browser - 1); assert.equal((await enter(0, 1)).count, 1); await refused(enter(1, 1), 429, /12 motors today/); assert.equal((await enter(0, 1)).count, 1, 'the motor that is in stays, and asking for it again is free');
  assert.equal((await enter(1, 1, {}, HOME, T0 + DAY)).count, 1, 'tomorrow there is room again'); sql("INSERT INTO quota VALUES ('2027-01-06', ?, ?) ON CONFLICT DO UPDATE SET n = excluded.n", `fly l line of ${HOME}`, A_DAY.line); await refused(enter(0, 2), 429, /from your network/); assert.equal((await enter(0, 2, {}, '198.51.100.9')).count, 2);
  sql("INSERT INTO quota VALUES ('2027-01-06', 'fly *', ?) ON CONFLICT DO UPDATE SET n = excluded.n", A_DAY.all); await refused(enter(1, 3, {}, '198.51.100.10'), 429, /as many motors as it can today/);
  // a motor that is refused for its name costs nothing, and one that misses a line costs one: it had to be flown to know
  const fresh = open(); await refused(fresh.enter(0, 1, { name: 'Shit & Sons' }), 422); assert.equal(fresh.sql("SELECT COUNT(*) AS n FROM quota WHERE who LIKE 'fly%'")[0].n, 0);
});
test('the order of a field, and the row of whoever asks: the highest first, a failed motor last, the best fifty sent', { skip }, async () => {
  const { pad, put, enter } = open(); for (let i = 1; i <= 70; i++) put(WEEK, i, 3000 + 10 * i, i % 9 === 0 ? 1 : 0, T0 - i); put(WEEK, 71, 3700, 0, T0 - 500); put(WEEK, 72, 3700, 0, T0 - 900);
  const l = pad.list('', '', T0); assert.equal(l.count, 72); assert.equal(l.rows.length, MOST_SENT); assert.equal(MOST_SENT, 50); assert.equal(l.mine, undefined);
  assert.deepEqual(l.rows.map((r) => r.tag), ranked(sentRows(l, '')).map((r) => r.id), 'in the order of the rules'); assert.deepEqual(l.rows.slice(0, 3).map((r) => r.name), ['Firm 72', 'Firm 71', 'Firm 70'], 'of two at one height the one that entered first'); assert.ok(l.rows.every((r) => !r.flight.fail), 'those that failed are behind fifty that held');
  const low = (5).toString(16).padStart(12, '0'), mine = pad.list('', low, T0); assert.equal(mine.mine?.name, 'Firm 5'); assert.equal(mine.rows.length, 50); assert.equal(sentRows(mine, low).filter((r) => r.own).length, 1); assert.equal(pad.list('', (70).toString(16).padStart(12, '0'), T0).mine, undefined, 'one that is among the fifty is not sent twice'); assert.equal(pad.list('', 'not a tag', T0).mine, undefined);
  // a motor that is entered now: its place is that of the rules among all companies of the week, whatever it reaches and whether it holds or fails in this week's flight. No height of it is written down here: the firings change with each version of the contracts
  const said = await enter(3, 200); assert.equal(said.count, 73); const all = ranked(pad.sql('SELECT tag, top, failed, at FROM flyoff WHERE hidden = 0').map((r) => ({ id: String(r.tag), name: 'x', mark: { text: 'AB', shape: 'plate' as const, hue: 205 }, at: Number(r.at), flight: { top: Number(r.top), at: 30, out: 5, fast: 400, fail: Number(r.failed) ? 2 : 0, dt: 15, h: [0, Number(r.top)] } }))), own = all.find((r) => r.flight.top === said.top && !!r.flight.fail === said.fail && r.at === T0)!;
  assert.equal(all.length, 73); assert.ok(own, 'it is in the books with the height and the end that the service said'); assert.equal(said.place, own.place, 'its place among the companies, by the order of the rules'); assert.equal(said.place, 1 + all.filter((r) => (r.flight.fail ? 1 : 0) < (said.fail ? 1 : 0) || (!!r.flight.fail === said.fail && r.flight.top > said.top)).length, 'one more than those that stand before it: every motor that held before one that failed, then the higher ones');
});
test('the turn of the week: on Monday the field is empty again, and that of the week before stands as it ended', { skip }, async () => {
  const { pad, enter, put, sql } = open(), NEXT = rivalsOf(classOf('2027-01-11')).map((r) => codeOf(r.design)); /* another week, another class: last week's motors do not fit it */ await enter(0, 1, {}, HOME, END - 5000); await enter(1, 2, {}, HOME, END - 4000); const before = pad.list('', '', END - 1000); assert.equal(before.final, false); assert.equal(before.count, 2);
  assert.equal(pad.list(WEEK, '', END - 1000).week, WEEK, 'the running week by its own Monday');
  const now = pad.list('', '', END + 1); assert.equal(now.week, '2027-01-11'); assert.equal(now.count, 0); assert.deepEqual(now.rows, []); assert.equal(now.final, false);
  const final = pad.list(WEEK, '', END + 1); assert.equal(final.final, true); const byTag = (rows: Sent[]) => rows.map(({ body: _, ...r }) => r).sort((a, b) => (a.tag < b.tag ? -1 : 1)); assert.deepEqual(byTag(final.rows), byTag(before.rows), 'no name, logo or flight on paper changes any more; the order is now that of the day, and the bodies are told (game-raceday-service.test.ts)'); assert.equal(final.count, 2);
  await refused(enter(2, 3, { week: WEEK }, HOME, END + 1), NEVER, /week of this fly-off is over/); await refused(enter(2, 3, { week: '2027-01-11' }, HOME, END + 1), NEVER, /class of this week is \d+ mm/); assert.equal((await enter(2, 3, { week: '2027-01-11', code: NEXT[0] }, HOME, END + 1)).count, 1, 'a motor of Monday is in the new week'); assert.equal(pad.list(WEEK, '', END + 6e4).count, 2); assert.equal((await enter(0, 1, { code: NEXT[1] }, HOME, END + 2)).count, 2, 'and last week’s company flies again');
  await pad.enter({ token: token(1), off: true }, HOME, END + 3); assert.equal(pad.list(WEEK, '', END + 9e4).count, 2, 'what is taken back is this week’s entry: a final stays');
  // four weeks that are over are kept, like the tables; an older one, a week that has not begun and anything else are refused
  for (const w of ['2027-01-18', '2026-11-30', 'last', '2027-01-05']) assert.throws(() => pad.list(w, '', END + 1), (e: unknown) => e instanceof No && e.status === 404, w); for (const w of ['2026-12-28', '2026-12-21', '2026-12-14']) assert.equal(pad.list(w, '', END + 1).final, true);
  put('2026-11-30', 9, 5000); put('2026-12-14', 9, 5000); pad.daily(END + 1); assert.deepEqual(sql('SELECT DISTINCT week FROM flyoff ORDER BY week').map((r) => r.week), ['2026-12-14', WEEK, '2027-01-11'], 'what is older goes');
});
test('the owner of the site takes an entry out, and that browser does not come back', { skip }, async () => {
  const { pad, enter } = open(); await enter(0, 1); await enter(1, 2); const tag = pad.list('', '', T0).rows.find((r) => r.name === 'Company No 101')!.tag;
  assert.deepEqual({ ...pad.hide(tag, true) }, { tag, name: 'Company No 101', hidden: 1 }); const l = pad.list('', tag, T0); assert.equal(l.count, 1); assert.equal(l.rows.length, 1); assert.equal(l.mine, undefined); await refused(enter(2, 1, {}, HOME, T0 + 5), 422, /does not take the name/);
  assert.equal(pad.hide('0'.repeat(12), true), null); assert.equal(pad.hide('x', true), null); pad.hide(tag, false); assert.equal(pad.list('', '', T0).count, 2);
});

const PAGE_AT = 'https://game.example';
async function serve() {
  const { default: door, League: Door } = await import('../service/src/index.ts'), db = new DatabaseSync(':memory:'), asked: string[] = []; let alarm: number | null = null;
  const env: Record<string, unknown> = { ORIGINS: PAGE_AT, ADMIN: 'a long password' }, league = new Door({ storage: { sql: { exec: (q: string, ...v: (string | number | null)[]) => ({ toArray: () => (asked.push(q), /^\s*SELECT/.test(q) ? db.prepare(q).all(...v) : (db.prepare(q).run(...v), [])) }) }, getAlarm: async () => alarm, setAlarm: async (t: number) => void (alarm = t) }, blockConcurrencyWhile: (f: () => unknown) => f() } as never, env as never); env.LEAGUE = { idFromName: (n: string) => n, get: () => league };
  const call = async (what: string, body?: unknown, o: { ip?: string; origin?: string; more?: Record<string, string> } = {}) => { const r = await door.fetch(new Request(`https://table.example/${what}`, { method: body === undefined ? 'GET' : 'POST', headers: { ...(o.origin === '' ? {} : { Origin: o.origin ?? PAGE_AT }), 'CF-Connecting-IP': o.ip ?? HOME, ...o.more }, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) }), env as never); return { status: r.status, said: (await r.json()) as Record<string, unknown>, head: r.headers }; };
  return { call, asked };
}
test('the front door: everyone reads the field, only the game enters a motor, and the old doors answer as before', { skip }, async () => {
  const { call, asked } = await serve(), body = (i: number, by = 0) => ({ token: token(by), v: GENERATOR, name: `Company No ${by + 100}`, mark: { text: 'AB' }, code: code(i) });
  const none = await call('flyoff'); assert.equal(none.status, 200); assert.deepEqual(none.said, { week: WEEK, ends: END, count: 0, rows: [], final: false }); assert.equal(none.head.get('Cache-Control'), 'public, max-age=30'); assert.equal((await call('flyoff', undefined, { origin: 'https://elsewhere.example' })).status, 200);
  assert.equal((await call('flyoff', body(0), { origin: 'https://elsewhere.example' })).status, 403); assert.equal((await call('flyoff', body(0), { origin: '' })).status, 403); assert.equal((await call('flyoff', '{', {})).status, NEVER);
  const made = await call('flyoff', body(0)); assert.equal(made.status, 200); assert.equal(made.said.count, 1); assert.equal(readListing((await call('flyoff')).said)!.rows.length, 1, 'the field that the player asks for next is new');
  const tag = readListing((await call('flyoff')).said)!.rows[0].tag; assert.equal((await call(`flyoff?tag=${tag}`)).status, 200); assert.equal((await call('flyoff?of=2026-12-28')).head.get('Cache-Control'), 'public, max-age=60'); assert.equal((await call('flyoff?of=2026-11-02')).status, 404); assert.equal((await call('flyoff?of=<script>&tag=zz')).status, 404);
  // the table and the community are left alone
  assert.equal((await call('week')).status, 200); asked.length = 0; await call('flyoff', body(1, 2)); await call('flyoff'); assert.equal((await call('week')).status, 200); assert.equal(asked.filter((q) => /FROM result|JOIN company/.test(q)).length, 0, 'an entry does not make the table read its books again');
  assert.equal((await call('community')).status, 200); assert.equal((await call('company', { token: token(5), name: 'Company No 105', mark: { text: 'AB' } })).status, 200); assert.equal((await call('leave', { token: token(5) })).status, 200); assert.equal((await call('nothing')).status, 404);
  // the owner hides an entry by its tag
  assert.equal((await call('hide', { admin: 'wrong', tag }, { origin: '' })).status, 404); const hid = await call('hide', { admin: 'a long password', tag }, { origin: '' }); assert.equal(hid.status, 200); assert.equal(readListing((await call('flyoff')).said)!.rows.some((r) => r.tag === tag), false, 'gone at once');
  // the week turns at the front door too
  mock.timers.setTime(END + 1000); const next = readListing((await call('flyoff', undefined, { more: { 'Cache-Control': 'no-cache' } })).said)!; assert.equal(next.week, '2027-01-11'); assert.equal(next.count, 0); const last = readListing((await call(`flyoff?of=${WEEK}`)).said)!; assert.equal(last.final, true); assert.equal(last.rows.length, 1);
});
