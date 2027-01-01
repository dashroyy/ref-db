import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { mock, test } from 'node:test';
import { setField } from '../src/lib/game/contract.ts';
import { drawOrder } from '../src/lib/game/desk.ts';
import { judge, slotNear, slotsOf } from '../src/lib/game/league.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { GENERATOR, type Order } from '../src/lib/game/orders.ts';
import { scoreOf } from '../src/lib/game/score.ts';
import { ROOM, drop, pause, put, readWaiting, type Waiting } from '../src/lib/game/waiting.ts';
import type { LeagueHooks } from '../src/game/league.ts';

// What becomes of a motor that a player has delivered? The page's own table (src/game/league.ts) runs against the real service, in a browser of cardboard, over a network that can be cut, with a clock for the player and one for the service.
const at = (s: string) => Date.parse(s), clock = { player: 0, service: 0 }, set = (t: string, ahead = 0) => { clock.service = at(t); clock.player = at(t) + ahead; };
class Thing { childNodes: Thing[] = []; parent: Element_ | null = null; nodeValue: string | null = null; constructor(text?: string) { if (text !== undefined) this.nodeValue = text; } get textContent(): string { return this.nodeValue ?? this.childNodes.map((n) => n.textContent).join(''); } }
class Element_ extends Thing {
  tagName: string; has = new Map<string, string>(); isConnected = true; onclick: ((e: object) => unknown) | null = null; constructor(tag: string) { super(); this.tagName = tag.toUpperCase(); }
  get attributes() { return [...this.has].map(([name, value]) => ({ name, value })); } getAttribute(k: string) { return this.has.get(k) ?? null; } setAttribute(k: string, v: string) { this.has.set(k, String(v)); } hasAttribute(k: string) { return this.has.has(k); } removeAttribute(k: string) { this.has.delete(k); } get classList() { return this.className.split(' ').filter(Boolean); }
  get textContent() { return super.textContent; } set textContent(t: string) { this.childNodes = []; if (t) this.append(t); } get id() { return this.getAttribute('id') ?? ''; } set id(v: string) { this.setAttribute('id', v); } get className() { return this.getAttribute('class') ?? ''; } set className(v: string) { this.setAttribute('class', v); }
  append(...kids: (Thing | string)[]) { for (const k of kids) this.insertBefore(typeof k === 'string' ? new Thing(k) : k, null); } insertBefore(n: Thing, next: Thing | null) { n.parent?.removeChild(n); this.childNodes.splice(next ? this.childNodes.indexOf(next) : this.childNodes.length, 0, n); n.parent = this; } removeChild(n: Thing) { if (this.contains(browser.activeElement) && n instanceof Element_ && n.contains(browser.activeElement)) browser.activeElement = null; this.childNodes.splice(this.childNodes.indexOf(n), 1); n.parent = null; }
  contains(n: Thing | null) { for (; n; n = n.parent) if (n === this) return true; return false; } all(is: (e: Element_) => boolean): Element_[] { return [...(is(this) ? [this] : []), ...this.childNodes.flatMap((n) => (n instanceof Element_ ? n.all(is) : []))]; } querySelector(ids: string) { return this.all((e) => ids.split(', ').includes(`#${e.id}`))[0] ?? null; } focus() { browser.activeElement = this; }
}
const store = new Map<string, string>(), browser = { activeElement: null as Element_ | null, createElement: (tag: string) => new Element_(tag), createTextNode: (t: string) => new Thing(t) };
Object.assign(globalThis, { document: browser, Element: Element_, HTMLInputElement: class {}, HTMLSelectElement: class {}, confirm: () => true, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } });
mock.timers.enable({ apis: ['setTimeout'] }); // the page tries again after a while, and the test turns that clock too
const { makeLeague } = await import('../src/game/league.ts');

/** The contracts of one week, each drawn once for all of these tests. */
const week = slotsOf('2026-12-28', at('2027-01-03T12:00Z')), [FRI, SUN] = [4, 6], drawn = new Map<string, Order>(), order = (i: number) => { const { code, level, seed } = week[i]; if (!drawn.has(code)) drawn.set(code, drawOrder(level, seed).o); return drawn.get(code)!; };
/** Two motors for one contract, the better one first, and what each is worth. */
const two = (i: number) => { const a = order(i).rival.design, all = [a, setField(a, 'wall', a.wall + 0.4)].map((d) => ({ d, points: judge(order(i), d) })).sort((x, y) => y.points - x.points); assert.ok(all[0].points > all[1].points && all[1].points > 0); return all; };
const here = existsSync(new URL('../service/node_modules/obscenity', import.meta.url)), skip = !here && 'the packages of service/ are not installed';
/** The service behind the network. `cut`: no answer at all. `says`: another answer than its own. */
async function serve() {
  const { League, No } = await import('../service/src/table.ts'), db = new DatabaseSync(':memory:'), sql = (q: string, ...v: (string | number | null)[]) => (/^\s*SELECT/.test(q) ? db.prepare(q).all(...v) : (db.prepare(q).run(...v), [])) as Record<string, unknown>[], L = new League(sql), order_ = L.order.bind(L);
  L.order = (s) => { const i = week.findIndex((w) => w.code === s.code); return i < 0 ? order_(s) : order(i); };
  const net = { L, cut: false, asked: [] as string[], says: null as ((what: string, q: Record<string, unknown>, cache: string) => { status: number; body?: unknown } | null) | null, open: 0, rest: async () => { for (let quiet = 0; quiet < 6; quiet = net.open ? 0 : quiet + 1) await new Promise((r) => setImmediate(r)); }, table: () => L.table(clock.service).rows.map((r) => [r.name, r.points]) };
  globalThis.fetch = (async (url: string, o: { body?: string; cache?: string } = {}) => {
    const what = url.split('/').pop()!, q = o.body ? JSON.parse(o.body) : {}, say = (status: number, body?: unknown) => ({ ok: status < 400, status, json: async () => { if (body === undefined) throw new SyntaxError('no JSON'); return JSON.parse(JSON.stringify(body)); } }); net.asked.push(what); net.open++;
    try { if (net.cut) throw new TypeError('Failed to fetch'); const other = net.says?.(what, q, o.cache ?? ''); if (other) return say(other.status, other.body); return say(200, what === 'week' ? L.table(clock.service) : what === 'result' ? await L.result(q, clock.service) : what === 'company' ? { tag: (await L.company(q, clock.service)).tag } : (await L.leave(q), {})); }
    catch (e) { if (e instanceof No) return say(e.status, { error: e.message }); throw e; } finally { net.open--; }
  }) as unknown as typeof fetch;
  return net;
}
type Served = Awaited<ReturnType<typeof serve>>;
/** The page of a player. A second one with the same company is the page after a reload. */
function visit(net: Served, co: { name: string }, more: Partial<LeagueHooks> = {}) {
  const box = new Element_('section'), league = makeLeague({ service: 'https://table.example', company: () => ({ name: co.name, mark: { text: 'AB' } }), mark: () => new Element_('i') as unknown as Node, take() {}, found: (then) => then(), best: () => null, now: () => clock.player, ...more }), find = (is: (e: Element_) => boolean) => box.all(is), kept = () => JSON.parse(store.get('refdb-motor-league') ?? '{}') as { wait?: Waiting[]; lost?: string[]; joined?: boolean };
  return { box, league, kept, find, async open() { league.show(box as unknown as HTMLElement); await net.rest(); }, async press(id: string) { find((e) => e.id === id)[0].onclick!({}); await net.rest(); }, deliver: (i: number, d: MotorDesign) => league.deliver(week[i].code, { ...d, name: 'The player’s own words' }, scoreOf(order(i), d, null).lines), said: () => find((e) => e.getAttribute('role') === 'status').map((e) => e.childNodes.map((n) => n.textContent).join('\n')).join('\n'), get waits() { return (kept().wait ?? []).length; } };
}
const start = async (t: string, name = 'Alpha Motors', ahead = 0) => { store.clear(); browser.activeElement = null; set(t, ahead); const net = await serve(), co = { name }, p = visit(net, co); await p.open(); return { net, co, p }; }, joined = async (t: string, ahead = 0) => { const s = await start(t, 'Alpha Motors', ahead); await s.p.press('lg-join'); assert.equal(s.p.kept().joined, true); s.net.asked.length = 0; return s; };
const one = (v: number) => v.toFixed(1);

test('the list of motors that wait: the better one of two for a contract stays, and nothing that is still wanted falls off its end', () => {
  const m = (code: string, points?: number, v = GENERATOR) => ({ code, v, points, design: { wall: points } }) as unknown as Waiting, a = m('a', 40), b = m('a', 50);
  assert.deepEqual(put([a], b), [b]); assert.deepEqual(put([b], a), [b], 'whatever comes first'); assert.deepEqual(put([b], m('a', 50)), [b]); assert.equal(put([a], m('a', 50, GENERATOR + 1)).length, 2, 'points of two versions are not compared'); const old = m('a'); assert.deepEqual(put([old], a), [old, a], 'a list of the first pages has no points: the service says which one is better');
  let list: Waiting[] = []; for (let i = 0; i < 30; i++) list = put(list, m(`c${i}`, 1)); assert.equal(list.length, ROOM); assert.equal(list.at(-1)!.code, 'c29'); assert.ok(ROOM >= 14, 'room for two weeks'); assert.deepEqual(drop([a, m('b', 1)], a).map((w) => w.code), ['b']); assert.deepEqual(drop([b], a), [b], 'another tab has put a better one there');
  assert.deepEqual(readWaiting(JSON.parse(JSON.stringify([a]))), JSON.parse(JSON.stringify([a]))); for (const junk of [null, 5, 'x', {}, [null, 7, {}, { code: 5, design: {} }, { code: 'a' }]]) assert.deepEqual(readWaiting(junk), []);
});
test('a contract of the week before and of the week to come is told apart from one that never was on the table', () => {
  const now = at('2027-01-01T12:00Z'); assert.equal(slotNear(week[FRI].code, now)?.open, true); assert.equal(slotNear(week[SUN].code, now)?.open, false); assert.equal(slotNear(week[SUN].code, at('2027-01-05T00:00Z'))?.date, '2027-01-03'); assert.equal(slotNear(week[SUN].code, at('2026-12-27T00:00Z'))?.open, false); assert.equal(slotNear(week[SUN].code, at('2027-01-12T00:00Z')), null); assert.equal(slotNear('1-abc', now), null); assert.equal(slotNear(null, now), null);
});

test('a motor that was delivered before the player joined goes to the table with the company', { skip }, async () => {
  const { net, p } = await start('2027-01-01T12:00Z'), [{ d, points }] = two(FRI);
  assert.match((await p.deliver(FRI, d))!, /Join the table .* before the week is over, and this motor goes there too/); await p.league.renamed(); assert.deepEqual(net.asked.filter((a) => a !== 'week'), [], 'nothing is sent before the player has joined');
  await p.open(); assert.match(p.box.textContent, /Your motor for Friday, delivered already, goes there too\./); await p.press('lg-join'); assert.deepEqual(net.table(), [['Alpha Motors', points]]); assert.equal(p.waits, 0); assert.equal(p.said(), '');
  assert.ok(!store.get('refdb-motor-league')!.includes('own words'), 'the name of a motor stays out of it');
});
test('a new name that the table refuses stops no motor, and the page says so until the names agree', { skip }, async () => {
  const { net, co, p } = await joined('2027-01-01T12:00Z'), [{ d, points }] = two(FRI); await net.L.company({ token: 'e'.repeat(32), name: 'Beta Works', mark: {} }, clock.service);
  co.name = 'Beta Works'; await p.league.renamed(); await p.open(); const q = visit(net, co); await q.league.renamed(); await q.open(); /* after a reload */ for (const v of [p, q]) { assert.match(v.said(), /Another company on the table has this name.*“Name and logo”.*the old name/); assert.match(v.box.textContent, /Alpha Motors is on the table\./); assert.ok(!/Beta Works is on the table/.test(v.box.textContent)); }
  assert.match((await q.deliver(FRI, d))!, new RegExp(`^Weekly table, without your call: ${one(points)} points for this motor\\. You are in place 1 of 1`)); assert.deepEqual(net.table(), [['Alpha Motors', points]]); assert.equal(q.waits, 0);
  co.name = 'Gamma Works'; net.asked.length = 0; await Promise.all([q.open(), q.league.renamed()]); assert.deepEqual(net.asked.filter((a) => a === 'company'), ['company'], 'the tab is painted and the name is new, but it goes once'); assert.deepEqual(net.table(), [['Gamma Works', points]]); assert.equal(q.said(), ''); assert.match(q.box.textContent, /Gamma Works is on the table\./);
});
test('a name that is taken: the words about it go with the next name', { skip }, async () => {
  const { net, co, p } = await start('2027-01-01T12:00Z'); await net.L.company({ token: 'e'.repeat(32), name: 'ALPHA motors', mark: {} }, clock.service); await p.press('lg-join'); assert.match(p.said(), /^Another company on the table has this name\. Please choose another one\. The button “Name and logo” is at the top of this window\.$/); assert.equal(p.kept().joined, false);
  co.name = 'Gamma Works'; await p.league.renamed(); assert.equal(p.said(), ''); assert.match(p.box.textContent, /Join as Gamma Works/); await p.press('lg-join'); assert.match(p.box.textContent, /Gamma Works is on the table\./);
});
test('a company far down the table finds its own row', { skip }, async () => {
  const { net, co, p } = await joined('2027-01-01T12:00Z'), fill = (key: string, points: number) => { net.L.sql('INSERT OR IGNORE INTO company (key, tag, name, folded, mark, seen) VALUES (?, ?, ?, ?, ?, ?)', key, key.slice(0, 12), `Company ${key}`, key, '{}', clock.service); net.L.sql('INSERT INTO result VALUES (?, ?, 4, ?, ?, ?)', week[0].date, key, points, 'x', clock.service); };
  for (let i = 0; i < 60; i++) fill(`${100 + i}`.padEnd(64, '0'), 90 - i / 10); fill(String(net.L.sql('SELECT key FROM company WHERE name = ?', co.name)[0].key), 5); net.L.held.clear(); clock.player += 12e4; await p.open();
  const rows = (v: typeof p) => v.find((e) => e.tagName === 'TR').slice(1).map((e) => e.childNodes[0].textContent); assert.equal(rows(p).length, 51); assert.deepEqual(rows(p).slice(-2), ['50', '61']); assert.match(p.find((e) => e.className === 'own')[0].textContent, /Alpha Motors/); assert.match(p.box.textContent, /The first 50 of 61 companies, and yours\./);
  store.clear(); const q = visit(net, co); await q.open(); assert.equal(rows(q).length, 50); assert.match(q.box.textContent, /The first 50 of 61 companies\./);
});
test('a contract that is being drawn up says so until it is there, also when the table is painted meanwhile', { skip }, async () => {
  const { net, co } = await start('2027-01-01T12:00Z'), drawing: (() => void)[] = [], p = visit(net, co, { take: (_s, done) => void drawing.push(done) }); await p.open(); const b = p.find((e) => e.tagName === 'BUTTON')[0]; b.focus();
  b.onclick!({}); await p.league.renamed(); assert.equal(b.textContent, 'Wait …'); assert.equal(b.getAttribute('aria-disabled'), 'true'); b.onclick!({}); assert.equal(drawing.length, 1, 'it is asked for once'); drawing[0](); assert.equal(b.textContent, 'Open'); assert.equal(b.getAttribute('aria-disabled'), null); assert.equal(browser.activeElement, b);
  b.onclick!({}); await p.open(); assert.equal(b.textContent, 'Open', 'the board forgets it when it is closed');
});
test('a company that the table has forgotten, and whose name has gone to another one: the motor waits for a good name', { skip }, async () => {
  const { net, co, p } = await joined('2027-01-01T12:00Z'), [{ d, points }] = two(FRI); net.L.sql('DELETE FROM company'); await net.L.company({ token: 'e'.repeat(32), name: 'ALPHA motors', mark: {} }, clock.service);
  assert.match((await p.deliver(FRI, d))!, /has this name\. Please choose another one\. Your motor is kept/); assert.equal(p.waits, 1); await p.open(); assert.match(p.said(), /^Your motor for Friday waits to be sent\. Another company .*“Name and logo”.*The game tries again/); co.name = 'Gamma Works'; await p.league.renamed(); assert.deepEqual(net.table(), [['Gamma Works', points]]); assert.equal(p.waits, 0);
});
test('no network: motors wait, the better one of two counts, and they go by themselves when the service is back', { skip }, async () => {
  const [good, less] = two(FRI); for (const pair of [[good, less], [less, good]]) {
      const { net, p } = await joined('2027-01-01T12:00Z'); net.cut = true; for (const { d } of pair) assert.match((await p.deliver(FRI, d))!, /cannot be reached now\. Your motor is kept\. The game sends it again by itself, until the week is over\./); assert.equal(p.waits, 1); clock.player += 12e4; await p.open(); assert.equal(p.said(), 'The table cannot be reached now.\nYour motor for Friday waits to be sent. The game tries again by itself, until the week is over.');
      const n = net.asked.length; for (let i = 0; i < 60; i++) { mock.timers.tick(6e4); await net.rest(); } assert.ok(net.asked.length - n >= 6 && net.asked.length - n <= 20, `it does not ask all the time: ${net.asked.length - n} in an hour`); net.cut = false; mock.timers.tick(45 * 6e4); await net.rest(); assert.deepEqual(net.table(), [['Alpha Motors', good.points]]); assert.equal(p.waits, 0); assert.equal(p.said(), ''); const m = net.asked.length; mock.timers.tick(36e5); await net.rest(); assert.equal(net.asked.length, m, 'and then it is quiet');
    }
    // the better one waits still when the worse one is delivered
    const { net, p } = await joined('2027-01-01T12:00Z'); net.cut = true; await p.deliver(FRI, good.d); net.cut = false; assert.match((await p.deliver(FRI, less.d))!, new RegExp(`: ${one(less.points)} points for this motor, and ${one(good.points)} from an earlier one count\\.`)); assert.equal(p.waits, 0); assert.deepEqual(net.table(), [['Alpha Motors', good.points]]);
    // a limit of the host is a page of its own, not an answer of the service: neither the end of the motor nor a reason to ask fourteen times
    net.says = (what) => (what === 'result' ? { status: 429 } : null); net.asked.length = 0; assert.match((await p.deliver(FRI, setField(good.d, 'wall', good.d.wall + 0.7)))!, /not available now\. Your motor is kept/); for (const status of [400, 404, 413, 500, 522]) { net.says = (what) => (what === 'result' ? { status } : null); await p.open(); assert.equal(p.waits, 1, `a page with the status ${status} that is not from the table`); }
});
test('a clock that is ahead: the motor for a contract that is not open yet waits for its day', { skip }, async () => {
  const { net, p } = await joined('2027-01-02T23:30Z', 36e5), [{ d, points }] = two(SUN); assert.match((await p.deliver(SUN, d))!, /not open yet\. Your motor is kept/); assert.equal(p.waits, 1); await p.open(); assert.match(p.said(), /Your motor for Sunday waits to be sent\. This contract is not open yet\./); assert.deepEqual(net.table(), []);
  const [{ d: other, points: more }] = two(FRI); await p.deliver(FRI, other); assert.deepEqual(net.table(), [['Alpha Motors', more]], 'it stops no other motor'); set('2027-01-03T09:00Z', 36e5); await visit(net, { name: 'Alpha Motors' }).league.renamed(); assert.deepEqual(net.table(), [['Alpha Motors', Math.round(10 * (more + points)) / 10]]); assert.equal(p.waits, 0);
});
test('a page and a service of two versions: a motor waits for the newer rules, and one of older rules is told', { skip }, async () => {
  const { net, p } = await joined('2027-01-01T12:00Z'), [{ d, points }] = two(FRI), result = net.L.result.bind(net.L), shift = (by: number) => { net.L.result = (q, now) => result({ ...q, v: Number(q.v) + by }, now); };
  shift(1); assert.match((await p.deliver(FRI, d))!, /being updated now\. Your motor is kept/); assert.equal(p.waits, 1); shift(0); await p.league.renamed(); assert.deepEqual(net.table(), [['Alpha Motors', points]]); assert.equal(p.waits, 0);
  shift(-1); const text = (await p.deliver(FRI, setField(d, 'wall', d.wall + 0.7)))!; assert.match(text, /Load the page again, and deliver the batch once more\.$/); assert.ok(!/kept/.test(text)); assert.equal(p.waits, 0); assert.deepEqual(p.kept().lost, [], 'the debrief has said it');
});
test('at the end of the week a motor goes with a word, which stays until the player has seen it', { skip }, async () => {
  const { net, p } = await joined('2027-01-03T21:00Z'), [{ d }] = two(SUN); net.cut = true; await p.deliver(SUN, d); net.cut = false; set('2027-01-04T08:00Z'); const q = visit(net, { name: 'Alpha Motors' }); await q.league.renamed(); assert.equal(q.waits, 0); await visit(net, { name: 'Alpha Motors' }).league.renamed();
  const r = visit(net, { name: 'Alpha Motors' }), words = 'Your motor for Sunday is not on the table. The week of this contract is over.'; await r.open(); assert.equal(r.said(), words); await r.open(); assert.equal(r.said(), words, 'it does not vanish when the page is painted again'); const next = visit(net, { name: 'Alpha Motors' }); await next.open(); assert.equal(next.said(), '');
  assert.equal(await r.deliver(FRI, two(FRI)[0].d), 'Weekly table: The week of this contract is over.'); assert.deepEqual(net.table(), []);
});
test('who joins in a new week hears nothing of the motors of the last one', { skip }, async () => {
  const { net, p } = await start('2027-01-03T21:00Z'); await p.deliver(SUN, two(SUN)[0].d); set('2027-01-04T08:00Z'); await p.open(); assert.ok(!/delivered already/.test(p.box.textContent)); await p.press('lg-join'); assert.equal(p.said(), ''); assert.equal(p.waits, 0); assert.deepEqual(net.table(), []);
});
test('who leaves the table leaves it: a motor on its way arrives before, not after', { skip }, async () => {
  const { net, p } = await joined('2027-01-01T12:00Z'), going = p.deliver(FRI, two(FRI)[0].d); p.find((e) => e.id === 'lg-leave')[0].onclick!({}); await going; await net.rest(); assert.deepEqual(net.asked.filter((a) => a !== 'week'), ['result', 'leave']); assert.deepEqual(net.table(), []); assert.equal(net.L.sql('SELECT * FROM company').length + net.L.sql('SELECT * FROM result').length, 0); assert.deepEqual([p.kept().joined, p.waits], [false, 0]);
});
test('two tabs: one leaves the table while the other one is still sending, and leaves it again', { skip }, async () => {
  const { net, co, p } = await joined('2027-01-01T12:00Z'), q = visit(net, co); await q.open(); net.cut = true; await p.deliver(FRI, two(FRI)[0].d); await p.deliver(3, two(3)[0].d); net.cut = false; assert.equal(p.waits, 2); net.asked.length = 0;
  const real = globalThis.fetch; let go: (() => void) | null = null; globalThis.fetch = (async (...a: Parameters<typeof fetch>) => { const r = await real(...a); if (String(a[0]).endsWith('/result') && !go) await new Promise<void>((f) => { go = f; }); return r; }) as typeof fetch;
  void p.league.renamed(); while (!go) await new Promise((r) => setImmediate(r)); await q.press('lg-leave'); (go as () => void)(); await net.rest(); await p.open(); await q.open();
  assert.deepEqual(net.asked.filter((a) => a !== 'week'), ['result', 'leave'], 'the second motor is not sent without a key'); assert.deepEqual(net.table(), []); assert.deepEqual([p.said(), q.said()], ['', '']); assert.deepEqual(p.kept().lost, []);
  // a tab that still shows the button of a company that has left
  await p.press('lg-join'); await q.open(); const old = q.find((e) => e.id === 'lg-leave')[0]; await p.press('lg-leave'); net.asked.length = 0; old.onclick!({}); await net.rest(); assert.deepEqual(net.asked, ['week']); assert.equal(q.said(), ''); assert.equal(q.find((e) => e.id === 'lg-join').length, 1);
});
test('coming back: who has passed the company since the last visit is told once, and on Monday the place of last week, once too', { skip }, async () => {
  const { net, co, p } = await joined('2027-01-01T12:00Z'), [good, less] = two(FRI), other = 'e'.repeat(32); net.says = (what) => (what.startsWith('week?of=') ? { status: 200, body: net.L.past(what.slice(8), clock.service) } : null);
  await p.deliver(FRI, less.d); assert.equal(await visit(net, co).league.back(), '', 'nobody has passed'); await net.L.result({ token: other, name: 'Beta Works', mark: {}, code: week[FRI].code, v: GENERATOR, design: good.d }, clock.service);
  net.asked.length = 0; const gap = `${one(good.points - less.points)} point`; assert.ok((await visit(net, co).league.back()).startsWith(`Beta Works has passed you: ${gap}`)); assert.deepEqual(net.asked, ['week'], 'one look at the public table, and nothing is sent'); assert.equal(await visit(net, co).league.back(), '', 'told once');
  set('2027-01-04T09:00Z'); net.asked.length = 0; assert.equal(await visit(net, co).league.back(), 'You finished 2nd of 2 last week. A new week has begun.\n1 Beta Works, 2 you'); assert.deepEqual(net.asked, ['week', 'week?of=2026-12-28']); net.asked.length = 0; assert.equal(await visit(net, co).league.back(), '', 'told once'); assert.deepEqual(net.asked, ['week']);
  const kept = JSON.parse(store.get('refdb-motor-league')!); store.set('refdb-motor-league', JSON.stringify({ ...kept, seen: { week: '2026-12-28', ahead: [] } })); net.says = (what) => (what.startsWith('week?of=') ? { status: 500 } : null); assert.match(await visit(net, co).league.back(), /^You finished 2nd last week\./, 'the first three are known without it');
  const { seen: _s, ...old } = kept; store.set('refdb-motor-league', JSON.stringify(old)); net.asked.length = 0; assert.equal(await visit(net, co).league.back(), '', 'a browser from before this was kept'); assert.deepEqual(net.asked, []); net.cut = true; store.set('refdb-motor-league', JSON.stringify(kept)); assert.equal(await visit(net, co).league.back(), '');
  store.clear(); net.asked.length = 0; assert.equal(await visit(net, co).league.back(), ''); assert.deepEqual(net.asked, [], 'a company that is not on the table asks nothing');
});
test('the page says it where a screen reader hears it, keeps the focus, and shows names as they are', { skip }, async () => {
  const { net, p } = await start('2027-01-01T12:00Z', 'מנועי דרום'), speaks = p.find((e) => e.getAttribute('role') === 'status')[0], button = p.find((e) => e.id === 'lg-join')[0]; button.focus(); button.onclick!({}); assert.equal(button.getAttribute('aria-disabled'), 'true'); assert.equal(browser.activeElement, button, 'a button that waits keeps the focus'); await net.rest(); assert.equal(browser.activeElement?.id, 'lg-leave');
  const slot = p.find((e) => e.tagName === 'BUTTON')[2]; slot.focus(); net.cut = true; await p.deliver(FRI, two(FRI)[0].d); await p.league.renamed(); assert.equal(browser.activeElement, slot); assert.equal(p.find((e) => e.getAttribute('role') === 'status')[0], speaks, 'the same element, or nothing is read out'); assert.match(speaks.textContent, /waits to be sent/); net.cut = false; await p.league.renamed();
  set('2027-01-04T08:00Z'); await p.open(); const won = p.find((e) => e.className === 'won')[0]; assert.deepEqual(won.all((e) => e.tagName === 'BDI').map((e) => e.textContent), ['מנועי דרום'], 'a name that runs from right to left keeps its numbers beside it');
});
test('on Monday the page does not stay with a copy of the old week', { skip }, async () => {
  const { net, p } = await joined('2027-01-03T23:59Z'), old = net.L.table(clock.service); set('2027-01-04T00:00:10Z'); net.says = (what, _q, cache) => (what === 'week' && cache !== 'reload' ? { status: 200, body: old } : null); await p.open(); assert.match(p.box.textContent, /in 7 days 0 h/); assert.equal(p.find((e) => e.className === 'shut').length, 6, 'Monday is open'); assert.equal(net.asked.filter((a) => a === 'week').length, 2);
});
test('a clock that is some seconds ahead on Monday: the page asks again until the new week is there, and not for ever', { skip }, async (t) => {
  t.mock.method(Math, 'random', () => 0.5); // the waits without their chance
  const { net, p } = await joined('2027-01-03T23:59:50Z', 20_000), pass = async (s: number) => { clock.service += 1000 * s; clock.player += 1000 * s; mock.timers.tick(1000 * s); await net.rest(); }, asked = () => net.asked.filter((a) => a === 'week').length; await p.open(); assert.match(p.box.textContent, /in 0 min/); const n = asked(); await pass(30); assert.equal(asked(), n);
  await pass(31); assert.match(p.box.textContent, /in 6 days 23 h/); assert.equal(p.find((e) => e.className === 'shut').length, 6, 'Monday is open'); assert.equal(asked(), n + 1); await pass(3600); assert.equal(asked(), n + 1, 'then it is quiet');
  clock.player += 2 * 7 * 864e5; await p.open(); const m = asked(); for (let i = 0; i < 60; i++) await pass(60); assert.ok(asked() - m >= 5 && asked() - m <= 8, `a clock that is weeks ahead: ${asked() - m} in an hour`);
});
test('the waits between two tries grow to half an hour, and no two pages have the same', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 50].map((n) => pause(n, 0.5) / 6e4), [1, 2, 4, 8, 16, 30, 30, 30]); assert.equal(pause(1, 0), 3e4); assert.equal(pause(1, 1), 9e4);
  const all = Array.from({ length: 1000 }, () => pause(1)), full = [...new Set(all.map((t) => Math.floor(t / 1000)))].length; assert.ok(full > 45, `a thousand pages that lost the service at once come back within ${full} different seconds`);
});
test('whatever stands in the place of the service, no motor is lost, and the page says it in calm words', { skip }, async () => {
  const [good] = two(FRI), { net, p } = await joined('2027-01-01T12:00Z'), broken: [string, { status: number; body?: unknown }][] = [['a limit of the host, 1015', { status: 429 }], ['the day is used up, 1027', { status: 429 }], ['an error of the service', { status: 500 }], ['a gateway', { status: 502 }], ['too much to do', { status: 503, body: { error: 'The service has too much to do now. Please try again later.' } }], ['half an answer', { status: 200 }], ['a word of its own', { status: 200, body: 'ok' }], ['an empty list', { status: 200, body: [] }], ['another thing', { status: 200, body: { login: 'please' } }], ['numbers that are none', { status: 200, body: { points: 'x', best: null, total: 1, place: 1, count: 1, rows: 3, ends: 'soon' } }]];
  for (const [what, answer] of broken) { net.says = () => answer; const said = await p.deliver(FRI, good.d); await net.rest(); assert.match(said!, /^Weekly table: .*Your motor is kept\. The game sends it again by itself, until the week is over\.$/, what); await p.open(); assert.equal(p.waits, 1, what); assert.match(p.said(), /waits to be sent/, what); assert.ok(!/undefined|NaN|null/.test(p.box.textContent), what); assert.ok(p.said().split('\n').length <= 2, `${what}: ${p.said()}`); }
  net.says = null; await p.league.renamed(); assert.equal(p.waits, 0); assert.deepEqual(net.table(), [['Alpha Motors', good.points]]); // a join that got such an answer has not joined
  const q = await start('2027-01-01T12:00Z'); q.net.says = (what) => (what === 'company' ? { status: 200, body: { login: 'please' } } : null); await q.p.press('lg-join'); assert.ok(!q.p.kept().joined); assert.match(q.p.said(), /not available now/);
});
test('a page that stands open over midnight on Sunday turns to the new week by itself, within a minute, and a motor that comes too late is told', { skip }, async () => {
  mock.timers.reset(); mock.timers.enable({ apis: ['setTimeout'] }); // the pages of the tests before ask no more
  const { net, p } = await joined('2027-01-03T23:58Z'), pass = async (s: number) => { clock.service += 1000 * s; clock.player += 1000 * s; mock.timers.tick(1000 * s); await net.rest(); }; await p.deliver(SUN, two(SUN)[0].d); await p.open(); assert.match(p.box.textContent, /in 2 min/); net.asked.length = 0; await pass(119); assert.equal(net.asked.length, 0);
  for (let i = 0; i < 62; i++) await pass(1); assert.equal(net.asked.filter((a) => a === 'week').length, 1); assert.match(p.box.textContent, /in (7 days 0|6 days 23) h/); assert.match(p.box.textContent, /Last week: 1\..Alpha Motors/); assert.equal(p.find((e) => e.className === 'shut').length, 6); assert.deepEqual(net.table(), []); assert.equal(net.L.table(clock.service).week, '2027-01-04');
  assert.equal(await p.deliver(SUN, two(SUN)[1].d), 'Weekly table: The week of this contract is over.'); assert.equal(p.waits, 0);
});
