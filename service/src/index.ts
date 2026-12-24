// The service behind the weekly table (Cloudflare Workers). GET /week: the table. POST /result, /company, /leave: from the game. POST /hide: for the owner. A WebSocket to /here: how many people have the game open.
// All of the table runs in one Durable Object, because an ordinary request of the free plan has 10 ms of computing time and one batch of motors takes some hundred.
import { DurableObject } from 'cloudflare:workers';
import { NEVER } from '../../src/lib/game/league.ts';
import { League as Books, No, type Sql } from './table.ts';

interface Env { LEAGUE: DurableObjectNamespace<League>; ADMIN?: string; ORIGINS: string; VERSION?: WorkerVersionMetadata; ROOM: DurableObjectNamespace<Room> }
const DAY = 864e5, LONGEST = 12_000, ROUND = 120_000, SILENT = 150_000, SPAN = 600_000, CALLS = 60;
/** The line that a call comes from: an IPv4 address, or the first half of an IPv6 one, because a household has the whole second half for itself. “::” stands for the zeros that are left out. */
const lineOf = (r: Request) => { const ip = r.headers.get('CF-Connecting-IP') || '-'; if (!ip.includes(':')) return ip; const [a, b] = ip.split('::').map((s) => (s ? s.split(':') : [])); return (b ? [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a).slice(0, 4).join(':'); };

export class League extends DurableObject<Env> {
  books: Books; calls = new Map<string, number[]>(); awake: number | null = null;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env); const sql: Sql = (q, ...v) => ctx.storage.sql.exec(q, ...v).toArray() as Record<string, unknown>[]; this.books = new Books(sql, env.VERSION?.id);
    void ctx.blockConcurrencyWhile(async () => { if (this.books.blank || (await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(Date.now() + 1000); });
  }
  async alarm() { const now = Date.now(); await this.ctx.storage.setAlarm((Math.floor(now / DAY) + 1) * DAY + 5000); this.books.daily(now); }
  /** Stops a flood: 60 calls in ten minutes for each line. They stay in memory and are never written down. The object falls asleep after ten quiet seconds and forgets them, so from the second call of a line on a timer that does nothing keeps it awake. One call in ten seconds is within the limit anyway. */
  brake(from: string, now: number) {
    const lately = (this.calls.get(from) ?? []).filter((t) => t > now - SPAN); if (lately.length >= CALLS) throw new No(429, 'That was a lot at once. Please try again in a few minutes.');
    if (this.calls.size > 2000) this.calls.clear(); this.calls.set(from, [...lately, now]); if (lately.length) { clearTimeout(this.awake); this.awake = setTimeout(() => {}, SPAN); }
  }
  /** `from`: the line of the caller. */
  async ask(what: string, text: string, from: string): Promise<{ status: number; text: string }> {
    const now = Date.now(), done = (body: unknown, status = 200) => ({ status, text: JSON.stringify(body) }); try {
      if (what === 'week') return done(this.books.table(now));
      let q: Record<string, unknown> | null = null; try { const v = JSON.parse(text); if (v && typeof v === 'object' && !Array.isArray(v)) q = v; } catch { /* it is told below */ }
      const owner = what === 'hide' && !!this.env.ADMIN && q?.admin === this.env.ADMIN; if (!owner) this.brake(from, now); /* so whoever guesses the password is braked */ if (!q) throw new No(NEVER, 'The service could not read this.');
      if (what === 'result') return done(await this.books.result(q, now));
      if (what === 'company') { const { tag } = await this.books.company(q, now); return done({ tag }); }
      if (what === 'leave') { await this.books.leave(q); return done({}); }
      if (owner) { const c = this.books.hide(String(q.tag), q.hidden !== false); if (!c) throw new No(404, 'No company has this tag.'); return done(c); }
      throw new No(404, 'Not found.');
    } catch (e) { if (e instanceof No) return done({ error: e.message }, e.status); console.error(e); return done({ error: 'The table is not available now.' }, 500); }
  }
}

/**
 * How many people have the game open now. Each page holds a line, and here the lines are counted. Nothing is stored and nothing is known of the players; the address of a caller only marks its lines while they are open, so that one
 * computer cannot pretend to be a crowd. The object sleeps between two events and keeps the lines, so a quiet room costs nothing.
 */
export class Room extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('.', '.')); } // a page says every 50 seconds that it is still there. The answer comes without waking the object
  async fetch(request: Request) {
    const from = lineOf(request); if (this.ctx.getWebSockets(from).length >= 40 || this.ctx.getWebSockets().length >= 5000) return new Response(null, { status: 429 });
    const { 0: page, 1: line } = new WebSocketPair(); this.ctx.acceptWebSocket(line, [from]); line.serializeAttachment({ at: Date.now(), told: 0 }); this.tell(); if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + ROUND); return new Response(null, { status: 101, webSocket: page });
  }
  webSocketMessage(line: WebSocket) { line.close(1008); this.tell(line); } // the game never says anything else
  webSocketClose(line: WebSocket) { this.tell(line); }
  webSocketError(line: WebSocket) { this.tell(line); }
  async alarm() { if (this.tell()) await this.ctx.storage.setAlarm(Date.now() + ROUND); }
  /** Tells each page the count, if it is another one than it heard last. A line that has been silent for long is cut: that computer sleeps, or has lost its network. */
  tell(gone?: WebSocket) {
    const now = Date.now(), here: [WebSocket, { at: number; told: number }][] = []; for (const l of this.ctx.getWebSockets()) { if (l === gone || l.readyState !== WebSocket.OPEN) continue; const a = l.deserializeAttachment() as { at: number; told: number }; if (now - Math.max(a.at, this.ctx.getWebSocketAutoResponseTimestamp(l)?.getTime() ?? 0) > SILENT) l.close(1000); else here.push([l, a]); }
    for (const [l, a] of here) if (a.told !== here.length) try { l.send(String(here.length)); l.serializeAttachment({ ...a, told: here.length }); } catch { /* it is closing at this moment */ } return here.length;
  }
}

let kept: { at: number; text: string } | null = null; // the table, for half a minute, so that many readers cost one question
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url), what = url.pathname.slice(1), origin = request.headers.get('Origin') ?? '', known = env.ORIGINS.split(' ').includes(origin), head: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', Vary: 'Origin', ...(known ? { 'Access-Control-Allow-Origin': origin } : {}) };
    const say = (status: number, body: unknown, more = {}) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { ...head, 'Cache-Control': 'no-store', ...more } }), books = () => env.LEAGUE.get(env.LEAGUE.idFromName('one'));
    if (request.method === 'GET' && what === 'week') {
      if (!kept || Date.now() - kept.at > 30_000 || /no-cache/.test(request.headers.get('Cache-Control') ?? '')) /* a player who has just changed something asks past the copy */ { const a = await books().ask('week', '', ''); if (a.status !== 200) return say(a.status, a.text); kept = { at: Date.now(), text: a.text }; }
      return say(200, kept.text, { 'Cache-Control': 'public, max-age=30' });
    }
    if (what === 'here' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') return known ? env.ROOM.get(env.ROOM.idFromName('one')).fetch(request) : say(403, { error: 'Only the game can do this.' });
    if (request.method !== 'POST' || !['result', 'company', 'leave', 'hide'].includes(what)) return say(404, { error: 'Not found.' });
    if (what !== 'hide' && !known) return say(403, { error: 'Only the game can do this.' }); // a page elsewhere cannot write in a player's name
    const text = await request.text(); if (text.length > LONGEST) return say(NEVER, { error: 'This is too long.' });
    const a = await books().ask(what, text, lineOf(request)); if (a.status === 200) kept = null; return say(a.status, a.text);
  },
} satisfies ExportedHandler<Env>;
