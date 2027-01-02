import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as modules from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { mock, test } from 'node:test';
import { codeOf } from '../src/lib/game/community.ts';
import { MOST_SENT, PLANS_A_DAY, classOf, endOf, fieldOf, ranked, readListing, readStore, rivalRows, rivalsOf, sentRows, settle, storeText, withEntry, type Flight } from '../src/lib/game/flyoff.ts';
import { LATER, NEVER } from '../src/lib/game/league.ts';
import { GENERATOR } from '../src/lib/game/orders.ts';
import { PLAN_KEYS, RACE_FROM, hasRace, isSeed, raceField } from '../src/lib/game/raceday.ts';

// The service's side of race day (service/src/flyoff.ts): it keeps the plans to itself while a week runs, draws the luck of the race once when the week is over, and the store that is live now survives the new column.
const here = existsSync(new URL('../service/node_modules/obscenity', import.meta.url)) && 'registerHooks' in modules, skip = !here && 'the packages of service/ are not installed';
if (here) modules.registerHooks({ resolve: (name, context, next) => (name === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true } : next(name, context)) });
const { Pad } = here ? await import('../service/src/flyoff.ts') : null!, { League, No, hash } = here ? await import('../service/src/table.ts') : null!;
const WEEK = '2027-01-04', T0 = Date.parse('2027-01-06T12:00Z'), DAY = 864e5, END = endOf(WEEK), HOME = '203.0.113.7', token = (i: number) => i.toString(16).padStart(32, '0'), tagAt = (i: number) => i.toString(16).padStart(12, '0');
const RIVALS = rivalsOf(classOf(WEEK)), code = (i: number) => codeOf(RIVALS[i].design), flight = (top: number): Flight => ({ top, at: 30, out: 5, fast: 400, fail: 0, dt: 3, h: Array.from({ length: 11 }, (_, i) => Math.round(top * (1 - (1 - i / 10) ** 2))) });
type Db = InstanceType<typeof DatabaseSync>;
const sqlOf = (db: Db, asked: string[] = []) => (q: string, ...v: (string | number | null)[]) => { asked.push(q); return /^\s*SELECT/.test(q) ? (db.prepare(q).all(...v) as Record<string, unknown>[]) : (db.prepare(q).run(...v), []); };
function open(db = new DatabaseSync(':memory:')) {
  const asked: string[] = [], sql = sqlOf(db, asked); new League(sql); const pad = new Pad(sql, async (from: string) => `line of ${from}`);
  const enter = (i: number, by: number, more: Record<string, unknown> = {}, now = T0) => pad.enter({ token: token(by), v: GENERATOR, name: `Company No ${by + 100}`, mark: { text: 'AB' }, code: code(i), ...more }, HOME, now) as Promise<{ top: number; place: number; count: number; plan: string }>;
  const put = (week: string, by: number, top: number, plan: string | null = null) => void sql('INSERT INTO flyoff (week, key, tag, name, mark, code, motor, top, failed, flight, at, plan) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)', week, `key ${by}`, tagAt(by), `Firm ${by}`, '{"text":"AB","shape":"plate","hue":205}', 'x', `motor ${by}`, top, JSON.stringify(flight(top)), T0 + by, plan);
  return { db, sql, asked, pad, enter, put };
}
const refused = async (work: Promise<unknown>, status: number, words?: RegExp) => { await assert.rejects(work, (e: unknown) => { assert.ok(e instanceof No, String(e)); assert.equal(e.status, status, e.message); if (words) assert.match(e.message, words); return true; }); };

/** The store as the service from before race day makes it: these lines are those of service/src/flyoff.ts of 1 January 2027, and must not be brought up to date. */
const OLD = ['CREATE TABLE IF NOT EXISTS flyoff (week TEXT, key TEXT, tag TEXT NOT NULL, name TEXT NOT NULL, mark TEXT NOT NULL, code TEXT NOT NULL, motor TEXT NOT NULL, top INTEGER NOT NULL, failed INTEGER NOT NULL, flight TEXT NOT NULL, at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (week, key)) WITHOUT ROWID',
  'CREATE INDEX IF NOT EXISTS flyoff_order ON flyoff (week, hidden, failed, top DESC, at, tag)', 'CREATE INDEX IF NOT EXISTS flyoff_tag ON flyoff (tag)', 'CREATE TABLE IF NOT EXISTS quota (day TEXT, who TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, who)) WITHOUT ROWID'];
const OLD_ENTRY = 'INSERT INTO flyoff (week, key, tag, name, mark, code, motor, top, failed, flight, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET name = excluded.name, mark = excluded.mark, code = excluded.code, motor = excluded.motor, top = excluded.top, failed = excluded.failed, flight = excluded.flight, at = excluded.at';

test('the store that is live now: its rows stay as they are, they play it safe, and the service from before goes on working with it', { skip }, () => {
  const db = new DatabaseSync(':memory:'), old = sqlOf(db); for (const q of OLD) old(q); const row = (by: number, week = WEEK) => old(OLD_ENTRY, week, `key ${by}`, tagAt(by), `Firm ${by}`, '{"text":"AB"}', 'x', `motor ${by}`, 5000 + by, 0, JSON.stringify(flight(5000 + by)), T0);
  row(1); row(2); row(3, '2026-12-21'); const was = old('SELECT * FROM flyoff ORDER BY week, key').map((r) => ({ ...r }));
  const { pad } = open(db); assert.deepEqual(old('SELECT * FROM flyoff ORDER BY week, key').map((r) => ({ ...r })), was.map((r) => ({ ...r, plan: null })), 'one column more, and nothing else'); open(db); open(db); // and the service starts again, and again
  assert.equal(pad.list('', '', T0).count, 2); const l = pad.list(WEEK, '', END + 1); assert.deepEqual(l.rows.map((r) => r.plan), ['safe', 'safe']); assert.ok(isSeed(l.seed));
  for (const q of OLD) old(q); row(1); row(4); assert.equal(old('SELECT COUNT(*) AS n FROM flyoff')[0].n, 4, 'rolled back, the old service starts, and enters motors as before'); open(db).pad.list(WEEK, '', END + 2);
});
test('while the week runs nobody is told a plan or a seed: not of the others, and not even of itself, because anybody can ask with any tag', { skip }, async () => {
  const { pad, enter, sql } = open(), said = await enter(0, 1, { plan: 'bold' }); assert.equal(said.plan, 'bold', 'only the answer to the browser with the key says which plan it has'); await enter(1, 2, { plan: 'follow' }); for (let i = 0; i < 60; i++) sql(OLD_ENTRY, WEEK, `key ${i}`, tagAt(i), `Firm ${i}`, '{"text":"AB"}', 'x', `motor ${i}`, 9000 + i, 0, JSON.stringify(flight(9000 + i)), T0); pad.forget();
  const own = (await hash(token(1))).slice(0, 12); for (const now of [T0, END - 1]) for (const tag of ['', own, tagAt(3)]) for (const week of ['', WEEK]) { const l = pad.list(week, tag, now), wire = JSON.stringify(l); assert.equal(l.final, false); assert.ok(!/plan|seed|weather|stands|best|bold|follow/.test(wire), wire.slice(0, 200)); if (tag === own) assert.equal(l.mine?.tag, own); }
  assert.equal(sql('SELECT COUNT(*) AS n FROM race')[0].n, 0, 'there is no seed yet, not even in the books');
});
test('another plan alone: no check, no flight and no new turn, and twenty a day', { skip }, async () => {
  const { enter, sql, pad } = open(), first = await enter(0, 1), flown = () => Number(sql("SELECT n FROM quota WHERE who LIKE 'fly b %'")[0].n), plans = () => Number(sql("SELECT n FROM quota WHERE who LIKE 'plan b %'")[0]?.n ?? 0); assert.equal(first.plan, 'safe'); assert.equal(plans(), 0, 'the plan that comes with a motor costs nothing more');
  for (let i = 0; i < PLANS_A_DAY.browser; i++) assert.equal((await enter(0, 1, { plan: PLAN_KEYS[(i + 1) % 4] }, T0 + 1000 * i)).plan, PLAN_KEYS[(i + 1) % 4]); assert.equal(PLANS_A_DAY.browser, 20); assert.ok(PLANS_A_DAY.line >= 20 * 12, 'a class of twenty behind one line can each change twelve times'); assert.equal(flown(), 1); assert.equal(plans(), 20); assert.equal(Number(sql('SELECT at FROM flyoff')[0].at), T0, 'its turn stays');
  const last = PLAN_KEYS[20 % 4]; await refused(enter(0, 1, { plan: 'bold' }), 429, /changed your plan many times/); assert.equal((await enter(0, 1, { plan: last })).plan, last, 'the same plan again is free'); assert.equal((await enter(0, 1)).plan, last, 'a page that says none leaves it as it is'); assert.equal((await enter(2, 1)).plan, last, 'also with another motor'); assert.equal((await enter(2, 1, { plan: 'early' }, T0 + DAY)).plan, 'early', 'tomorrow there is room again');
  await refused(enter(0, 1, { plan: 'sideways' }), LATER, /being updated/); await refused(enter(0, 1, { plan: 7 }), LATER); // a plan of a newer page: that browser sends it again later
  await pad.enter({ token: token(1), off: true }, HOME, T0 + DAY); assert.equal((await enter(0, 1, {}, T0 + DAY)).plan, 'safe', 'taken back is taken back with its plan');
  for (let i = 0; i < 2; i++) sql('INSERT INTO quota VALUES (?, ?, ?) ON CONFLICT DO UPDATE SET n = excluded.n', '2027-01-06', i ? 'plan *' : `plan l line of ${HOME}`, i ? PLANS_A_DAY.all : 0); await enter(1, 5); await refused(enter(1, 5, { plan: 'bold' }), 429, /as many changes of plan/); assert.equal((await enter(3, 5, { plan: 'bold' })).plan, 'bold', 'with another motor it still goes');
});
test('the luck is drawn once, at the first question after the week, and everybody sees the same race: the service, a service that has started again, and the page', { skip }, async () => {
  const db = new DatabaseSync(':memory:'), { pad, enter, sql, asked } = open(db); await enter(0, 1, { plan: 'bold' }); await enter(1, 2, { plan: 'early' }); await enter(2, 3);
  const l = pad.list(WEEK, '', END); assert.equal(l.final, true); assert.ok(isSeed(l.seed)); assert.deepEqual({ ...sql('SELECT * FROM race')[0] }, { week: WEEK, seed: l.seed, at: END }); assert.deepEqual(l.rows.map((r) => r.plan).sort(), ['bold', 'early', 'safe']);
  for (const later of [1000, 40_000, 3 * DAY]) assert.equal(pad.list(WEEK, tagAt(7), END + later).seed, l.seed); assert.deepEqual(open(db).pad.list(WEEK, '', END + 5 * DAY), l, 'a service that has started again tells the same race');
  asked.length = 0; for (let i = 0; i < 50; i++) pad.list(WEEK, tagAt(i), END + 31_000 * i); assert.equal(asked.filter((q) => /FROM flyoff INDEXED BY flyoff_order|FROM race/.test(q)).length, 0, 'the race is flown once, not at each question');
  // the page: the same companies with the rivals of the week among them, each of the companies with the same flight of the day
  const back = readListing(JSON.parse(JSON.stringify(l)))!; assert.deepEqual(back, l); const rivals = rivalRows(RIVALS), { all, race } = raceField(WEEK, fieldOf(sentRows(back, back.rows[0].tag), rivals), back.seed!), alone = raceField(WEEK, sentRows(back, ''), back.seed!); assert.equal(all.length, 8);
  assert.deepEqual(alone.all.map((r) => r.id), l.rows.map((r) => r.tag), 'the rows come in the order of the day'); for (const r of all.filter((q) => !q.rival && q.plan !== 'follow')) assert.deepEqual(r.flight, alone.all.find((q) => q.id === r.id)!.flight); assert.equal(race.weather, alone.race.weather);
  assert.notEqual(open().pad.list(WEEK, '', END).seed, l.seed, 'another store, other luck');
});
test('a call that waited over midnight changes nothing in a race whose luck is drawn', { skip }, async () => {
  const { pad, enter } = open(); await enter(0, 1, { plan: 'bold' }, END - 9000); const late = enter(0, 1, { plan: 'early' }, END - 1), gone = pad.enter({ token: token(1), off: true }, HOME, END - 1); const l = pad.list(WEEK, '', END); // both calls wait for a hash while the first question comes in
  await Promise.all([late, gone].map((q) => refused(q, NEVER, /week of this fly-off is over/))); assert.deepEqual(pad.list(WEEK, '', END + 1e5).rows, l.rows); assert.equal(l.rows[0].plan, 'bold');
});
test('weeks without an entry, with one, with 20 and with 200; and a week from before race day', { skip }, () => {
  for (const n of [0, 1, 20, 200]) {
    const { pad, put } = open(); for (let i = 1; i <= n; i++) put(WEEK, i, 4000 + ((i * 37) % 200) * 10, PLAN_KEYS[i % 4]); const before = pad.list('', '', END - 1); assert.equal(before.count, n); const l = pad.list(WEEK, '', END); assert.equal(l.final, true); assert.ok(isSeed(l.seed)); assert.equal(l.count, n); assert.equal(l.rows.length, Math.min(n, MOST_SENT)); assert.equal(pad.list('', '', END).count, 0, 'the new week is empty'); assert.equal(pad.list('', '', END).seed, undefined);
    const wire = readListing(JSON.parse(JSON.stringify(l)))!; assert.deepEqual(wire, l); if (n <= MOST_SENT) { assert.ok(l.rows.every((r) => !r.stands) && !l.best, 'who has all the rows counts the places'); continue; }
    // more than are sent: the best of the day, each with its two places among all, and the best on paper if it is not among them
    assert.deepEqual(l.rows.map((r) => r.stands![0]).slice(0, 3), [1, 2, 3]); const low = Array.from({ length: n }, (_, i) => pad.list(WEEK, tagAt(i + 1), END)).find((q) => q.mine?.stands && q.mine.stands[0] > 100)!, rows = sentRows(low, low.mine!.tag), { all } = raceField(WEEK, rows, low.seed!), own = all.find((r) => r.own)!;
    assert.equal(own.place, low.mine!.stands![0]); assert.equal(own.paperPlace, low.mine!.stands![1]); const kept = readStore(storeText(settle(withEntry(readStore(null), 'abc', 5000, T0), WEEK, all, END, low.seed!, low.count))).finals[0]; assert.deepEqual([kept.place, kept.of, kept.race!.paperPlace], [own.place, 200, own.paperPlace], 'a final far down a large field is kept and read back'); assert.equal(all.filter((r) => r.paperPlace === 1).length, 1, 'the best on paper has its line of honour'); assert.ok(all.every((r, i) => !i || r.place >= all[i - 1].place));
    const whole = raceField(WEEK, Array.from({ length: n }, (_, i) => { const t = tagAt(i + 1); return sentRows(pad.list(WEEK, t, END), '').find((r) => r.id === t)!; }).map(({ stands: _, ...r }) => r), low.seed!).all; for (const r of all) { const q = whole.find((w) => w.id === r.id)!; assert.deepEqual([r.place, r.paperPlace, r.flight.top], [q.place, q.paperPlace, q.flight.top], 'the same as in the race of all 200'); }
  }
  const { pad, put, sql } = open(); assert.equal(RACE_FROM >= '2026-12-28', true); assert.equal(hasRace('2026-12-21'), false); for (let i = 1; i <= 5; i++) put('2026-12-21', i, 5000 + i, 'bold'); const old = pad.list('2026-12-21', '', T0); assert.equal(old.final, true); assert.equal(old.seed, undefined); assert.ok(!/plan|seed|stands/.test(JSON.stringify(old))); assert.deepEqual(old.rows.map((r) => r.tag), ranked(sentRows(old, '')).map((r) => r.id), 'in its order on paper'); assert.equal(sql('SELECT COUNT(*) AS n FROM race')[0].n, 0);
  pad.list(WEEK, '', END); pad.daily(END + 36 * DAY); assert.equal(sql('SELECT COUNT(*) AS n FROM race')[0].n, 0, 'a seed goes with its week');
});
test('the front door: the plan goes in and does not come out before Monday', { skip }, async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: T0 }); try {
    const { default: door, League: Door } = await import('../service/src/index.ts'), db = new DatabaseSync(':memory:'), sql = sqlOf(db); let alarm: number | null = null; const env: Record<string, unknown> = { ORIGINS: 'https://game.example' }, league = new Door({ storage: { sql: { exec: (q: string, ...v: (string | number | null)[]) => ({ toArray: () => sql(q, ...v) }) }, getAlarm: async () => alarm, setAlarm: async (t: number) => void (alarm = t) }, blockConcurrencyWhile: (f: () => unknown) => f() } as never, env as never); env.LEAGUE = { idFromName: (n: string) => n, get: () => league };
    const call = async (what: string, body?: unknown) => { const r = await door.fetch(new Request(`https://table.example/${what}`, { method: body ? 'POST' : 'GET', headers: { Origin: 'https://game.example', 'CF-Connecting-IP': HOME, 'Cache-Control': 'no-cache' }, ...(body ? { body: JSON.stringify(body) } : {}) }), env as never); return (await r.json()) as Record<string, unknown>; };
    assert.equal((await call('flyoff', { token: token(1), v: GENERATOR, name: 'Company No 101', mark: { text: 'AB' }, code: code(0), plan: 'early' })).plan, 'early'); const tag = (await hash(token(1))).slice(0, 12); assert.ok(!/early|seed/.test(JSON.stringify([await call('flyoff'), await call(`flyoff?tag=${tag}`), await call(`flyoff?of=${WEEK}&tag=${tag}`)])));
    mock.timers.setTime(END + 1000); const [a, b] = [await call(`flyoff?of=${WEEK}`), await call(`flyoff?of=${WEEK}&tag=${tag}`)].map((v) => readListing(v)!); assert.ok(isSeed(a.seed)); assert.equal(a.seed, b.seed); assert.equal(a.rows[0].plan, 'early');
  } finally { mock.timers.reset(); }
});
