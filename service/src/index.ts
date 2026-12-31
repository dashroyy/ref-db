// The service behind the weekly table (Cloudflare Workers). GET /week: the table. GET /week?of=MONDAY: that of a week that is over, and GET /motors?week=MONDAY&tag=TAG: the motors of a company in it. GET /online: the companies that have the game open. POST /result, /company, /leave: from the game. POST /hide: for the owner. A WebSocket to /here: how many people have the game open.
// The community (community.ts): GET /community?sort=new|liked|week|fly&from=N: a page of shared motors. POST /share, /like, /copy, /report, /withdraw, /mine: from the game. POST /shelf: for the owner.
// The weekly fly-off (flyoff.ts): GET /flyoff: the field of this week; GET /flyoff?of=MONDAY: that of a week that is over; &tag=TAG: with the row of that browser. POST /flyoff: a motor is entered, or taken back.
// All of the table runs in one Durable Object, because an ordinary request of the free plan has 10 ms of computing time and one batch of motors takes some hundred.
import { DurableObject } from 'cloudflare:workers';
import { NEVER } from '../../src/lib/game/league.ts';
import { PAGE, PAGES, SORTS, type Sort } from '../../src/lib/game/community.ts';
import { Shelf } from './community.ts';
import { Pad } from './flyoff.ts';
import { League as Books, No, type Sql } from './table.ts';

interface Env { LEAGUE: DurableObjectNamespace<League>; ADMIN?: string; ORIGINS: string; VERSION?: WorkerVersionMetadata; ROOM: DurableObjectNamespace<Room> }
const DAY = 864e5, COMMUNITY = ['share', 'like', 'copy', 'report', 'withdraw', 'mine'], LONGEST = 12_000, ROUND = 120_000, SILENT = 150_000, SPAN = 600_000, CALLS = 60, TOLD = 20;
/** The line that a call comes from: an IPv4 address, or the first half of an IPv6 one, because a household has the whole second half for itself. “::” stands for the zeros that are left out. */
const lineOf = (r: Request) => { const ip = r.headers.get('CF-Connecting-IP') || '-'; if (!ip.includes(':')) return ip; const [a, b] = ip.split('::').map((s) => (s ? s.split(':') : [])); return (b ? [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a).slice(0, 4).join(':'); };

export class League extends DurableObject<Env> {
  books: Books; shelf: Shelf; pad: Pad; calls = new Map<string, number[]>(); awake: number | null = null; watched: number | null = null;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env); const sql: Sql = (q, ...v) => ctx.storage.sql.exec(q, ...v).toArray() as Record<string, unknown>[]; this.books = new Books(sql, env.VERSION?.id); this.shelf = new Shelf(sql); this.pad = new Pad(sql, (from) => this.shelf.lineOf(from)); // the shared motors and the fly-off live in the same store, in tables of their own: no second object, and nothing to set up
    void ctx.blockConcurrencyWhile(async () => { if (this.books.blank || (await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(Date.now() + 1000); });
  }
  async alarm() { const now = Date.now(); await this.ctx.storage.setAlarm((Math.floor(now / DAY) + 1) * DAY + 5000); this.books.daily(now); this.shelf.daily(now); this.pad.daily(now); }
  /** Stops a flood: 60 calls in ten minutes for each line. They stay in memory and are never written down. The object falls asleep after ten quiet seconds and forgets them, so from the second call of a line on a timer that does nothing keeps it awake. One call in ten seconds is within the limit anyway. */
  brake(from: string, now: number) {
    const lately = (this.calls.get(from) ?? []).filter((t) => t > now - SPAN); if (lately.length >= CALLS) throw new No(429, 'That was a lot at once. Please try again in a few minutes.');
    if (this.calls.size > 2000) this.calls.clear(); this.calls.set(from, [...lately, now]); if (lately.length) { clearTimeout(this.awake); this.awake = setTimeout(() => {}, SPAN); }
  }
  /** For the room, which knows its pages only by their keys. */
  async tagOf(token: string) { try { return await this.books.tagOf(token); } catch { return null; } }
  /** `from`: the line of the caller. */
  async ask(what: string, text: string, from: string): Promise<{ status: number; text: string }> {
    const now = Date.now(), done = (body: unknown, status = 200) => ({ status, text: JSON.stringify(body) }); try {
      if (what === 'community') { const { sort, from: at } = JSON.parse(text) as { sort: Sort; from: number }; return done(this.shelf.list(sort, at, now)); } // whoever looks at the shelf does not keep the server awake: a page of it costs a few rows
      if (what === 'field') { const { of, tag } = JSON.parse(text || '{}') as { of?: string; tag?: string }; return done(this.pad.list(of ?? '', tag ?? '', now)); } // whoever looks at the field keeps nothing awake either
      if (what === 'week' || what === 'online') { clearTimeout(this.watched); this.watched = setTimeout(() => {}, 6e4); /* whoever looks asks again soon: until then the object stays awake and does not read all the books anew */ if (what === 'online') return done(this.books.here(JSON.parse(text) as string[], now)); const { of, tag } = JSON.parse(text || '{}') as { of?: string; tag?: string }; return done(tag !== undefined ? this.books.visit(of, tag, now) : of !== undefined ? this.books.past(of, now) : this.books.table(now)); }
      let q: Record<string, unknown> | null = null; try { const v = JSON.parse(text); if (v && typeof v === 'object' && !Array.isArray(v)) q = v; } catch { /* it is told below */ }
      const owner = (what === 'hide' || what === 'shelf') && !!this.env.ADMIN && q?.admin === this.env.ADMIN; if (!owner) this.brake(from, now); /* so whoever guesses the password is braked */ if (!q) throw new No(NEVER, 'The service could not read this.');
      if (what === 'result') return done(await this.books.result(q, now));
      if (what === 'company') { const { tag } = await this.books.company(q, now); return done({ tag }); }
      if (what === 'leave') { await this.books.leave(q); return done({}); }
      if (what === 'flyoff') return done(await this.pad.enter(q, from, now));
      if (what === 'share') return done(await this.shelf.share(q, from, now)); if (what === 'like') return done(await this.shelf.like(q, from, now)); if (what === 'copy') return done(await this.shelf.copy(q, from, now));
      if (what === 'report') return done(await this.shelf.report(q, from, now)); if (what === 'withdraw') return done(await this.shelf.withdraw(q)); if (what === 'mine') return done(await this.shelf.mine(q));
      if (owner && what === 'shelf') return done(this.shelf.tend(q));
      if (owner) { const c = this.books.hide(String(q.tag), q.hidden !== false), f = this.pad.hide(String(q.tag), q.hidden !== false); if (!c && !f) throw new No(404, 'No company has this tag.'); return done(c ?? f); } // a tag of the table, or one of the fly-off
      throw new No(404, 'Not found.');
    } catch (e) { if (e instanceof No) return done({ error: e.message }, e.status); console.error(e); return done({ error: 'The table is not available now.' }, 500); }
  }
}

/**
 * How many people have the game open now. Each page holds a line, and here the lines are counted. Nothing is stored and nothing is known of the players; the address of a caller only marks its lines while they are open, so that one
 * computer cannot pretend to be a crowd. A page whose company is on the weekly table says so with its key, and the line keeps the public tag of that company, so that the others can see who is here.
 * The object sleeps between two events and keeps the lines, so a quiet room costs nothing.
 */
interface Seat { at: number; told: number; asked?: number; tag?: string } // asked: how often this line has named a company
export class Room extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('.', '.')); } // a page says every 50 seconds that it is still there. The answer comes without waking the object
  async fetch(request: Request) {
    const from = lineOf(request); if (this.ctx.getWebSockets(from).length >= 40 || this.ctx.getWebSockets().length >= 5000) return new Response(null, { status: 429 });
    const { 0: page, 1: line } = new WebSocketPair(); this.ctx.acceptWebSocket(line, [from]); line.serializeAttachment({ at: Date.now(), told: 0 }); this.tell(); if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + ROUND); return new Response(null, { status: 101, webSocket: page });
  }
  /** The key of a company, or "-" when it has left the table. The game never says anything else. */
  async webSocketMessage(line: WebSocket, said: string | ArrayBuffer) {
    const { tag: _, ...seat } = line.deserializeAttachment() as Seat, asked = (seat.asked ?? 0) + 1; if (typeof said !== 'string' || !/^(-|[0-9a-f]{32})$/.test(said) || asked > TOLD) { line.close(1008); this.tell(line); return; }
    line.serializeAttachment({ ...seat, asked }); if (said === '-') return; const tag = await this.env.LEAGUE.get(this.env.LEAGUE.idFromName('one')).tagOf(said), now = line.deserializeAttachment() as Seat; if (tag && now.asked === asked) line.serializeAttachment({ ...now, tag }); // unless the line has said something newer meanwhile
  }
  /** Who is here: the number of all, and the tags of the companies. */
  who() { const all = this.ctx.getWebSockets().filter((l) => l.readyState === WebSocket.OPEN).map((l) => l.deserializeAttachment() as Seat); return { count: all.length, tags: [...new Set(all.flatMap((a) => a.tag ?? []))] }; }
  webSocketClose(line: WebSocket) { this.tell(line); }
  webSocketError(line: WebSocket) { this.tell(line); }
  async alarm() { if (this.tell()) await this.ctx.storage.setAlarm(Date.now() + ROUND); }
  /** Tells each page the count, if it is another one than it heard last. A line that has been silent for long is cut: that computer sleeps, or has lost its network. */
  tell(gone?: WebSocket) {
    const now = Date.now(), here: [WebSocket, Seat][] = []; for (const l of this.ctx.getWebSockets()) { if (l === gone || l.readyState !== WebSocket.OPEN) continue; const a = l.deserializeAttachment() as Seat; if (now - Math.max(a.at, this.ctx.getWebSocketAutoResponseTimestamp(l)?.getTime() ?? 0) > SILENT) l.close(1000); else here.push([l, a]); }
    for (const [l, a] of here) if (a.told !== here.length) try { l.send(String(here.length)); l.serializeAttachment({ ...a, told: here.length }); } catch { /* it is closing at this moment */ } return here.length;
  }
}

type Copy = { at: number; text: string } | null; let kept: Copy = null, seen: Copy = null; // the table for half a minute, and who is here for some seconds, so that many readers cost one question
const shelves = new Map<string, NonNullable<Copy>>(); // and each page of the community for half a minute
const fields = new Map<string, NonNullable<Copy>>(); // and each field of the fly-off
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url), what = url.pathname.slice(1), origin = request.headers.get('Origin') ?? '', known = env.ORIGINS.split(' ').includes(origin), head: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', Vary: 'Origin', ...(known ? { 'Access-Control-Allow-Origin': origin } : {}) };
    const say = (status: number, body: unknown, more = {}) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { ...head, 'Cache-Control': 'no-store', ...more } }), books = () => env.LEAGUE.get(env.LEAGUE.idFromName('one')), room = () => env.ROOM.get(env.ROOM.idFromName('one'));
    const query = url.searchParams, of = query.get(what === 'motors' ? 'week' : 'of'); if (request.method === 'GET' && (what === 'motors' || (what === 'week' && of !== null))) { // nothing changes there any more, unless a company goes
      const a = await books().ask('week', JSON.stringify({ of: of ?? '', ...(what === 'motors' ? { tag: query.get('tag') ?? '' } : {}) }), ''); return say(a.status, a.text, a.status === 200 ? { 'Cache-Control': 'public, max-age=60' } : {});
    }
    if (request.method === 'GET' && what === 'week') {
      if (!kept || Date.now() - kept.at > 30_000 || /no-cache/.test(request.headers.get('Cache-Control') ?? '')) /* a player who has just changed something asks past the copy */ { const a = await books().ask('week', '', ''); if (a.status !== 200) return say(a.status, a.text); kept = { at: Date.now(), text: a.text }; }
      return say(200, kept.text, { 'Cache-Control': 'public, max-age=30' });
    }
    if (request.method === 'GET' && what === 'online') {
      if (!seen || Date.now() - seen.at > 4000) { const { count, tags } = await room().who(), a = await books().ask('online', JSON.stringify(tags), ''); if (a.status !== 200) return say(a.status, a.text); seen = { at: Date.now(), text: JSON.stringify({ count, ...JSON.parse(a.text) }) }; }
      return say(200, seen.text, { 'Cache-Control': 'no-cache' });
    }
    if (request.method === 'GET' && what === 'community') { // only 40 pages can be asked for (ten of each order), whatever the address says
      const sort = SORTS.find(([k]) => k === query.get('sort'))?.[0] ?? 'new', n = Number(query.get('from')), from = Number.isInteger(n) && n > 0 && n < PAGES * PAGE ? n - (n % PAGE) : 0, key = `${sort} ${from}`; let copy = shelves.get(key);
      if (!copy || Date.now() - copy.at > 30_000 || /no-cache/.test(request.headers.get('Cache-Control') ?? '')) { const a = await books().ask('community', JSON.stringify({ sort, from }), ''); if (a.status !== 200) return say(a.status, a.text); shelves.set(key, (copy = { at: Date.now(), text: a.text })); }
      return say(200, copy.text, { 'Cache-Control': 'public, max-age=30' });
    }
    if (request.method === 'GET' && what === 'flyoff') { // a week that is over changes no more: it may be kept for a minute by whoever asked
      const week = query.get('of') ?? '', tag = /^[0-9a-f]{12}$/.test(query.get('tag') ?? '') ? query.get('tag')! : '', key = `${week} ${tag}`; let copy = fields.get(key);
      if (!copy || Date.now() - copy.at > 30_000 || /no-cache/.test(request.headers.get('Cache-Control') ?? '')) { const a = await books().ask('field', JSON.stringify({ of: week, tag }), ''); if (a.status !== 200) return say(a.status, a.text); if (fields.size > 500) fields.clear(); fields.set(key, (copy = { at: Date.now(), text: a.text })); }
      return say(200, copy.text, { 'Cache-Control': week ? 'public, max-age=60' : 'public, max-age=30' });
    }
    if (what === 'here' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') return known ? room().fetch(request) : say(403, { error: 'Only the game can do this.' });
    if (request.method !== 'POST' || !['result', 'company', 'leave', 'hide', 'shelf', 'flyoff', ...COMMUNITY].includes(what)) return say(404, { error: 'Not found.' });
    if (what !== 'hide' && what !== 'shelf' && !known) return say(403, { error: 'Only the game can do this.' }); // a page elsewhere cannot write in a player's name
    const text = await request.text(); if (text.length > LONGEST) return say(NEVER, { error: 'This is too long.' });
    const a = await books().ask(what, text, lineOf(request)); if (a.status === 200) { if (what === 'share' || what === 'withdraw' || what === 'shelf') shelves.clear(); else if (what === 'flyoff') fields.clear(); else if (!COMMUNITY.includes(what)) { kept = seen = null; if (what === 'hide') fields.clear(); } } /* a like changes no table, and is on the pages within half a minute */ return say(a.status, a.text);
  },
} satisfies ExportedHandler<Env>;
