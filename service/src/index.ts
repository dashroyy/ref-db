// The service behind the weekly table (Cloudflare Workers). GET /week: the table. POST /result, /company, /leave: from the game. POST /hide: for the owner.
// All of it runs in one Durable Object, because an ordinary request of the free plan has 10 ms of computing time and one batch of motors takes some hundred.
import { DurableObject } from 'cloudflare:workers';
import { League as Books, No, type Sql } from './table.ts';

interface Env { LEAGUE: DurableObjectNamespace<League>; ADMIN?: string; ORIGINS: string; VERSION?: WorkerVersionMetadata }
const DAY = 864e5, LONGEST = 12_000;

export class League extends DurableObject<Env> {
  books: Books; calls = new Map<string, number[]>();
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env); const sql: Sql = (q, ...v) => ctx.storage.sql.exec(q, ...v).toArray() as Record<string, unknown>[]; this.books = new Books(sql, env.VERSION?.id);
    void ctx.blockConcurrencyWhile(async () => { if (this.books.blank || (await ctx.storage.getAlarm()) === null) await ctx.storage.setAlarm(Date.now() + 1000); });
  }
  async alarm() { const now = Date.now(); await this.ctx.storage.setAlarm((Math.floor(now / DAY) + 1) * DAY + 5000); this.books.daily(now); }
  /** `from`: the address of the caller. It is kept in memory for ten minutes to stop a flood, and is never written down. */
  async ask(what: string, text: string, from: string): Promise<{ status: number; text: string }> {
    const now = Date.now(), done = (body: unknown, status = 200) => ({ status, text: JSON.stringify(body) }); try {
      if (what === 'week') return done(this.books.table(now));
      const lately = (this.calls.get(from) ?? []).filter((t) => t > now - 6e5); if (lately.length >= 60) throw new No(429, 'That was a lot at once. Please try again in a few minutes.'); if (this.calls.size > 2000) this.calls.clear(); this.calls.set(from, [...lately, now]);
      let q: Record<string, unknown>; try { q = JSON.parse(text); if (!q || typeof q !== 'object' || Array.isArray(q)) throw 0; } catch { throw new No(400, 'The service could not read this.'); }
      if (what === 'result') return done(await this.books.result(q, now));
      if (what === 'company') { const { tag } = await this.books.company(q, now); return done({ tag }); }
      if (what === 'leave') { await this.books.leave(q); return done({}); }
      if (what === 'hide') { if (!this.env.ADMIN || q.admin !== this.env.ADMIN) throw new No(404, 'Not found.'); return done(this.books.hide(String(q.tag), q.hidden !== false)); }
      throw new No(404, 'Not found.');
    } catch (e) { if (e instanceof No) return done({ error: e.message }, e.status); console.error(e); return done({ error: 'The table is not available now.' }, 500); }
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
    if (request.method !== 'POST' || !['result', 'company', 'leave', 'hide'].includes(what)) return say(404, { error: 'Not found.' });
    if (what !== 'hide' && !known) return say(403, { error: 'Only the game can do this.' }); // a page elsewhere cannot write in a player's name
    const text = await request.text(); if (text.length > LONGEST) return say(413, { error: 'This is too long.' });
    const a = await books().ask(what, text, request.headers.get('CF-Connecting-IP') ?? ''); if (a.status === 200) kept = null; return say(a.status, a.text);
  },
} satisfies ExportedHandler<Env>;
