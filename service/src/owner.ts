// A page for the owner of the site, made for a phone: GET /owner. It lists what players have put up, hides or shows it again, and pauses a part of the service. It can do nothing by itself: every button sends the password (the secret ADMIN)
// to the doors that the README describes, and without that secret those doors do nothing. What players have typed goes in as text, never as HTML. The password is kept nowhere but in the field.
import { weekAt } from '../../src/lib/game/flyoff.ts';
import type { Sql } from './table.ts';

/** The parts that the owner can pause. What is there stays there, and the pages of the players keep what they could not send. Taking something back always works. */
export const PARTS = { table: 'The weekly table', flyoff: 'The weekly fly-off', community: 'The community' } as const;
export type Part = keyof typeof PARTS;
/** What players have put up, read past every copy and also while its part is paused: the newest shared motors, those that were reported, the companies that were taken off, and the entries of the fly-off of this week. */
export const overview = (sql: Sql, now: number) => ({
  odd: sql('SELECT id, name, company, reports, hidden FROM shared WHERE hidden <> 0 OR reports > 0 ORDER BY at DESC LIMIT 200'), fresh: sql('SELECT id, name, company FROM shared INDEXED BY shared_new WHERE hidden = 0 AND reports = 0 ORDER BY at DESC LIMIT 60'),
  gone: sql("SELECT tag, name FROM company WHERE hidden = 1 AND name <> '' UNION SELECT tag, name FROM flyoff WHERE hidden <> 0 LIMIT 200"), fly: sql('SELECT tag, name, top FROM flyoff WHERE week = ? AND hidden = 0 ORDER BY failed, top DESC LIMIT 60', weekAt(now)),
  idle: sql("SELECT tag, name FROM company WHERE hidden = 0 AND name <> '' AND key NOT IN (SELECT key FROM result) ORDER BY seen DESC LIMIT 60") });
export const partsIn = (v: unknown): Part[] => (Object.keys(PARTS) as Part[]).filter((k) => Array.isArray(v) && v.includes(k));

const SCRIPT = `
const $ = (id) => document.getElementById(id), PARTS = ${JSON.stringify(PARTS)}, el = (tag, text, more) => Object.assign(document.createElement(tag), { textContent: text ?? '' }, more);
const say = (t, bad) => { $('say').textContent = t; $('say').className = bad ? 'bad' : ''; };
const post = async (what, body) => { const r = await fetch(what, { method: 'POST', body: JSON.stringify({ admin: $('pw').value, ...body }) }), a = await r.json().catch(() => null); if (!r.ok || !a) throw new Error(r.status === 404 && a && a.error === 'Not found.' ? 'The password is wrong, or the secret ADMIN is not set.' : (a && a.error) || 'The service does not answer now.'); return a; };
const get = async (what) => { const r = await fetch(what, { cache: 'reload' }); if (!r.ok) throw new Error('The service does not answer now.'); return r.json(); };
const act = (f) => async (e) => { const b = e.currentTarget; b.disabled = true; try { await f(); } catch (x) { say(x.message, true); } b.disabled = false; };
const line = (name, more, hidden, flip) => { const li = el('li'), t = el('div'), b = el('button', hidden ? 'Show' : 'Hide', { type: 'button' }); t.append(el('b', name), el('small', more)); if (hidden) li.className = 'off'; b.onclick = act(async () => { await flip(!hidden); li.replaceWith(line(name, more, !hidden, flip)); say((hidden ? 'Shown again: ' : 'Hidden: ') + name); }); li.append(t, b); return li; };
const list = (title, rows) => { const s = el('section'), ul = el('ul'); s.append(el('h2', title + ' (' + rows.length + ')'), rows.length ? ul : el('p', 'Nothing here.')); ul.append(...rows); return s; };
let firms = new Map();
const switches = (off) => $('parts').replaceChildren(...Object.entries(PARTS).map(([k, name]) => { const shut = off.includes(k), li = el('li', null, { className: shut ? 'off' : '' }), b = el('button', shut ? 'Switch on' : 'Pause', { type: 'button' }), t = el('div'); t.append(el('b', name), el('small', shut ? 'Paused: nothing new comes in' : 'On')); b.onclick = act(async () => { if (!shut && !confirm('Pause: ' + name + '?')) return; const a = await post('switch', { part: k, on: shut }); switches(a.off); say(name + (shut ? ' is on again.' : ' is paused.')); }); li.append(t, b); return li; }));
const load = async () => {
  say('One moment …'); const { off, odd, fresh, gone, fly, idle } = await post('switch', {}), week = await get('week'); switches(off); firms = new Map(gone.map((r) => [r.tag, true]));
  const firm = (r, more) => line(r.name, more, firms.get(r.tag) ?? false, async (hide) => { await post('hide', { tag: r.tag, hidden: hide }); firms.set(r.tag, hide); }), motor = (r, more, hidden) => line(r.name, 'by ' + r.company + more, hidden, (hide) => post('shelf', { id: r.id, hidden: hide }));
  $('lists').replaceChildren(list('Shared motors that were reported or hidden', odd.map((r) => motor(r, ', reports: ' + r.reports, !!r.hidden))), list('Newest shared motors', fresh.map((r) => motor(r, '', false))), list('Companies on the table', week.rows.map((r) => firm(r, 'Place ' + r.place + ', ' + r.points + ' points'))), list('In the fly-off', fly.map((r) => firm(r, r.top + ' m'))), list('Companies without points', idle.map((r) => firm(r, ''))), list('Companies that you have hidden', gone.map((r) => firm(r, ''))));
  say('Up to date.');
};
$('f').onsubmit = (e) => { e.preventDefault(); load().catch((x) => say(x.message, true)); };`;
const STYLE = 'body{font:17px/1.45 system-ui,sans-serif;margin:0 auto;max-width:640px;padding:16px;background:#15181c;color:#e8eaed}h1{font-size:21px}h2{font-size:17px;margin:28px 0 6px}ul{list-style:none;margin:0;padding:0}li{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid #333a42}li div{min-width:0;overflow-wrap:anywhere}small{display:block;color:#a7b0ba}li.off b{text-decoration:line-through}button,input{font:inherit;min-height:44px;padding:0 16px;border-radius:6px;border:1px solid #56616d;background:#262c33;color:inherit}input{width:100%;box-sizing:border-box;margin:6px 0 10px}.bad{color:#ff9d8a}#say{min-height:1.5em}';
const sha = async (t: string) => `'sha256-${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))))}'`;
/** The page. It runs its own script and no other, and talks to this service and to nobody else. */
export const ownerPage = async () => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Motor table: for the owner</title><style>${STYLE}</style></head><body><h1>Motor table: for the owner</h1><form id="f"><label for="pw">Password (the secret ADMIN)</label><input id="pw" type="password" autocomplete="current-password" required><button>Open</button></form><p id="say" role="status"></p><ul id="parts"></ul><div id="lists"></div><script>${SCRIPT}</script></body></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': `default-src 'none'; script-src ${await sha(SCRIPT)}; style-src ${await sha(STYLE)}; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'` } });
