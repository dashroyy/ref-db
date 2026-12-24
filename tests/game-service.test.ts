import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as modules from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { mock, test } from 'node:test';

// The front door of the service (service/src/index.ts): who may call, how often, and what an answer that is no answer looks like. It runs on a server of Cloudflare; here it gets a store of Node and a server of cardboard.
const here = existsSync(new URL('../service/node_modules/obscenity', import.meta.url)) && 'registerHooks' in modules, skip = !here && 'the packages of service/ are not installed';
if (here) modules.registerHooks({ resolve: (name, context, next) => (name === 'cloudflare:workers' ? { url: 'data:text/javascript,export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }', shortCircuit: true } : next(name, context)) });
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-24T12:00Z') }); const PAGE = 'https://game.example', HOME = '203.0.113.7';
async function serve() {
  const { default: door, League } = await import('../service/src/index.ts'), db = new DatabaseSync(':memory:'), asked: string[] = []; let alarm: number | null = null;
  const env: Record<string, unknown> = { ORIGINS: `${PAGE} http://localhost:4321`, ADMIN: 'a long password' }, league = new League({ storage: { sql: { exec: (q: string, ...v: (string | number | null)[]) => ({ toArray: () => (asked.push(q), /^\s*SELECT/.test(q) ? db.prepare(q).all(...v) : (db.prepare(q).run(...v), [])) }) }, getAlarm: async () => alarm, setAlarm: async (t: number) => void (alarm = t) }, blockConcurrencyWhile: (f: () => unknown) => f() } as never, env as never); env.LEAGUE = { idFromName: (n: string) => n, get: () => league };
  const call = async (what: string, body?: unknown, ip = HOME, more: Record<string, string> = {}) => { const r = await door.fetch(new Request(`https://table.example/${what}`, { method: body === undefined ? 'GET' : 'POST', headers: { Origin: PAGE, 'CF-Connecting-IP': ip, ...more }, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) }), env as never); return { status: r.status, said: (await r.json()) as Record<string, unknown> }; };
  return { call, league, asked };
}
const token = (i: number) => i.toString(16).padStart(32, '0'), co = (i: number) => ({ token: token(i), name: `Company No ${i + 100}`, mark: { text: 'AB' } });

test('sixty calls in ten minutes for each line, also while nobody else calls', { skip }, async () => {
  const { call } = await serve(), timer = mock.method(globalThis, 'setTimeout');
  assert.equal((await call('company', co(0))).status, 200); assert.equal(timer.mock.callCount(), 0, 'one call leaves the server asleep'); assert.equal((await call('company', co(1))).status, 200); assert.equal(timer.mock.callCount(), 1); assert.equal(timer.mock.calls[0].arguments[1], 6e5, 'the server sleeps after ten quiet seconds and forgets the calls, unless a timer keeps it awake');
  for (let i = 2; i < 60; i++) assert.equal((await call('company', co(i))).status, 200); assert.deepEqual(await call('company', co(60)), { status: 429, said: { error: 'That was a lot at once. Please try again in a few minutes.' } }); assert.equal((await call('week')).status, 200, 'the table can be read'); assert.equal((await call('company', co(60), '203.0.113.8')).status, 200, 'and the neighbour is served');
  mock.timers.tick(9 * 6e4); assert.equal((await call('company', co(61))).status, 429); mock.timers.tick(61e3); assert.equal((await call('company', co(61))).status, 200); timer.mock.restore();
});
test('a household with an IPv6 line is one line, however its addresses are written', { skip }, async () => {
  const { call } = await serve(), some = ['2001:db8:1:2::1', '2001:db8:1:2:0:0:0:1', '2001:db8:1:2:abcd:ef01:2345:6789', '2001:db8:1:2:9::']; for (let i = 0; i < 60; i++) assert.equal((await call('company', co(i), i < 4 ? some[i] : `2001:db8:1:2:${i.toString(16)}::${i}`)).status, 200); for (const ip of [...some, '2001:db8:1:2:ffff::']) assert.equal((await call('leave', {}, ip)).status, 429, ip);
  for (const ip of ['2001:db8:1:3::1', '2001:db8::1:2:0:0:1', '::1', '203.0.113.7']) assert.equal((await call('company', co(70 + ip.length), ip)).status, 200, ip); const short = (await serve()).call; for (let i = 0; i < 60; i++) assert.equal((await short('leave', { token: token(1) }, i % 2 ? '2001:db8::1' : '2001:db8:0:0:5::7')).status, 200); assert.equal((await short('leave', {}, '2001:db8:0:0::9')).status, 429, 'zeros that are left out are zeros');
});
test('the owner is never stopped by the brake, and whoever guesses the password is', { skip }, async () => {
  const { call } = await serve(), tag = ((await call('company', co(1))).said as { tag: string }).tag, hide = (admin: unknown, ip = HOME) => call('hide', { admin, tag }, ip, { Origin: '' });
  for (let i = 0; i < 80; i++) assert.equal((await hide('a long password')).status, 200); assert.equal((await hide('a long password')).said.hidden, 1); for (let i = 0; i < 60; i++) assert.equal((await hide(`guess ${i}`, '203.0.113.9')).status, 404); assert.equal((await hide('guess', '203.0.113.9')).status, 429); assert.equal((await hide(undefined, '203.0.113.10')).status, 404); assert.equal((await hide('a long password', '203.0.113.9')).status, 200); assert.deepEqual(await call('hide', { admin: 'a long password', tag: 'none' }), { status: 404, said: { error: 'No company has this tag.' } }); assert.equal((await call('hide', { admin: 'a long password', tag, hidden: false })).said.hidden, 0);
});
test('what cannot be read or is too long is refused for good, and only the game may write', { skip }, async () => {
  const { call, asked } = await serve(); for (const body of ['', 'x', '[]', 'null', "'{admin:x,tag:y}'", `{"name":"${'x'.repeat(13_000)}"}`]) { const { status, said } = await call('result', body); assert.equal(status, 400, body.slice(0, 20)); assert.equal(typeof said.error, 'string'); }
  assert.equal((await call('company', co(1), HOME, { Origin: 'https://elsewhere.example' })).status, 403); assert.equal((await call('company', co(1), HOME, { Origin: '' })).status, 403); for (const what of ['', 'admin', 'here']) assert.equal((await call(what)).status, 404);
  // the table is asked for once in half a minute, however many read it, and a player who has just changed something asks past the copy
  await call('company', co(1)); asked.length = 0; const first = await call('week'); assert.equal(first.status, 200); const n = asked.length; await call('week'); assert.equal(asked.length, n); await call('company', { ...co(1), name: 'Another Name' }); await call('week', undefined, HOME, { 'Cache-Control': 'no-cache' }); assert.ok(asked.length > n);
});
