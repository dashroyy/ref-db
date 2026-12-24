// The weekly table on the page: joining and leaving it, the table, and sending a delivered motor. Without an address of the service there is none. No company, name or motor is sent before the player has joined.
import { COUNTED, MOST, slotFor, slotsOf, type Place, type Slot, type Table, type Told } from '../lib/game/league.ts';
import { GENERATOR } from '../lib/game/orders.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { h } from './dom.ts';
import { sayOnline } from './online.ts';

const KEY = 'refdb-motor-league', NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], DAY = 864e5;
/** What this browser keeps: the secret that makes the row the player's own, the name and mark that the table has (`as`), and the motors that could not be sent yet, one for each contract. */
interface Kept { token: string; tag: string; as: string; joined: boolean; wait: { code: string; v: number; design: MotorDesign }[] }
function read(text: string | null): Kept {
  let q: Partial<Kept> = {}; try { q = JSON.parse(text ?? '{}') ?? {}; } catch { /* as if there were nothing */ }
  return { token: typeof q.token === 'string' && /^[0-9a-f]{32}$/.test(q.token) ? q.token : '', tag: typeof q.tag === 'string' ? q.tag.slice(0, 12) : '', as: typeof q.as === 'string' ? q.as : '', joined: q.joined === true && !!q.token, wait: Array.isArray(q.wait) ? q.wait.filter((w) => w && typeof w.code === 'string' && w.design).slice(-7) : [] };
}
export interface LeagueHooks { service: string; company(): { name: string; mark: unknown }; mark(v: unknown, size: number): Node; take(s: Slot, done: () => void): void; /** Asks for the name of the company, and goes on when it has one. */ found(then: () => void): void; best(code: string): number | null; now?(): number }
const pts = (v: number) => v.toFixed(1), left = (ms: number) => { const m = Math.max(0, Math.ceil(ms / 6e4)), d = Math.floor(m / 1440), hrs = Math.floor((m % 1440) / 60); return d ? `${d} ${d === 1 ? 'day' : 'days'} ${hrs} h` : hrs ? `${hrs} h ${m % 60} min` : `${m} min`; };

export function makeLeague(hooks: LeagueHooks) {
  const now = hooks.now ?? Date.now, on = !!hooks.service; let mem = read(null), kept = true, table: Table | null = null, at = 0, wrong = '', box: HTMLElement | null = null, busy = false;
  const mine = () => { if (kept) try { mem = read(localStorage.getItem(KEY)); } catch { kept = false; } return mem; }, keep = (k: Partial<Kept>) => { mem = { ...mine(), ...k }; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { kept = false; } };
  /** One question to the service. It throws words that can be shown. */
  const ask = async <T>(what: string, body?: object, fresh = false): Promise<T> => {
    let r: Response; try { r = await fetch(`${hooks.service}/${what}`, { method: body ? 'POST' : 'GET', cache: fresh ? 'reload' : 'default', ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20_000) }); } catch { throw Object.assign(new Error('The table cannot be reached now.'), { again: true }); }
    const a = await r.json().catch(() => null) as (T & { error?: string }) | null; if (!r.ok || !a) throw Object.assign(new Error(a?.error ?? 'The table is not available now.'), { again: r.status >= 500 || r.status === 429 || !a }); return a;
  };
  const who = () => { const c = hooks.company(); return { token: mine().token, name: c.name, mark: c.mark }; }, looks = () => { const c = hooks.company(); return JSON.stringify([c.name, c.mark]); };
  const load = async (fresh = false) => { if (!on || (!fresh && table && now() - at < 6e4)) return; try { table = await ask<Table>('week', undefined, fresh); at = now(); wrong = ''; } catch (e) { wrong = (e as Error).message; } paint(); };

  /** A batch has been accepted. If its contract is one of this week and the player has joined, the motor goes to the table. Null: nothing to say. */
  const deliver = async (code: string, design: MotorDesign): Promise<string | null> => {
    const s = on ? slotFor(code, now()) : null; if (!s) return null; if (!mine().joined) return 'This is a contract of the weekly table. Join the table on the page “This week” to be on it.';
    const { name: _n, ...plain } = design, item = { code: s.code, v: GENERATOR, design: plain as MotorDesign }; // the name of a motor is the player's own words, and the table has no use for it
    try { const t = await ask<Told>('result', { ...who(), ...item }); keep({ wait: mine().wait.filter((w) => w.code !== s.code) }); table = null; void load(true); return `Weekly table: ${pts(t.points)} points for this motor${t.best > t.points ? `, and ${pts(t.best)} from an earlier one count` : ''}. ${t.place ? `You are in place ${t.place} of ${t.count} with ${pts(t.total)}.` : ''}`.trim(); }
    catch (e) { if (!(e as { again?: boolean }).again) return `Weekly table: ${(e as Error).message}`; keep({ wait: [...mine().wait.filter((w) => w.code !== s.code), item].slice(-7) }); return `Weekly table: ${(e as Error).message} Your motor is kept, and goes there the next time that you open the table.`; }
  };
  /** What could not be sent before. */
  const flush = async () => { let sent = false; for (const w of mine().joined ? mine().wait : []) { if (!slotFor(w.code, now()) || w.v !== GENERATOR) { keep({ wait: mine().wait.filter((q) => q.code !== w.code) }); continue; } try { await ask('result', { ...who(), ...w }); sent = true; } catch (e) { if ((e as { again?: boolean }).again) break; } keep({ wait: mine().wait.filter((q) => q.code !== w.code) }); } return sent; };
  /** The company has a new name or mark. */
  const renamed = async () => { if (!on || !mine().joined || !hooks.company().name || mine().as === looks()) return; try { const as = looks(); await ask('company', who()); keep({ as }); await load(true); } catch (e) { wrong = `${(e as Error).message} Until then the table shows the old name.`; paint(); } };

  const join = async () => { if (busy) return; if (!hooks.company().name) return hooks.found(() => { if (hooks.company().name) void join(); }); busy = true; wrong = ''; paint(); if (!mine().token) keep({ token: [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join('') }); try { const as = looks(), { tag } = await ask<{ tag: string }>('company', who()); keep({ joined: true, tag, as }); await load(true); } catch (e) { wrong = (e as Error).message; } busy = false; paint(); };
  const leave = async () => { if (busy || !confirm('Leave the weekly table? Your company and all of its points are deleted there. Your career here stays.')) return; busy = true; try { await ask('leave', { token: mine().token }); keep({ token: '', tag: '', as: '', joined: false, wait: [] }); await load(true); } catch (e) { wrong = (e as Error).message; } busy = false; paint(); };

  const row = (r: Place) => h('tr', { className: r.tag === mine().tag ? 'own' : '' }, h('td', { className: 'n' }, String(r.place)), h('th', { scope: 'row' } as never, h('span', {}, hooks.mark(r.mark, 22), h('b', {}, r.name), ...(r.tag === mine().tag ? [h('small', {}, 'you')] : []))), ...r.days.map((p) => h('td', { className: 'n day' }, p === null ? '–' : pts(p))), h('td', { className: 'n sum' }, pts(r.points)));
  const paint = () => {
    if (!box?.isConnected) return; const t = now(), me = mine(), rows = table?.rows ?? [], week = slotsOf(table?.week ?? weekNow(), t), focus = (document.activeElement as HTMLElement | null)?.id;
    box.hidden = false; box.replaceChildren(
      h('div', { className: 'lead' }, h('h3', {}, 'Weekly table'), h('p', { className: 'hint' }, `Starts again from nothing in ${left(week0(week) + 7 * DAY - t)}`)), h('p', { id: 'lg-online', className: 'hint' }, sayOnline()),
      h('p', {}, `Seven contracts, one opens each day, the same for every company. Your best ${COUNTED} count, up to ${MOST} points. The points are those of your bid against the rival’s; your call is left out, because the table cannot check it.`),
      h('ol', { className: 'slots' }, ...week.map((s, i) => { const b = hooks.best(s.code); return h('li', { className: s.open ? '' : 'shut' }, h('b', {}, NAMES[i]), h('small', {}, `Level ${s.level}`), s.open ? h('button', { type: 'button', textContent: b === null ? 'Open' : 'Again', 'aria-label': `${b === null ? 'Open' : 'Again'}: contract of ${NAMES[i]}, level ${s.level}`, onclick: (e: Event) => { const b_ = e.currentTarget as HTMLButtonElement, was = b_.textContent; b_.textContent = 'Wait …'; b_.disabled = true; hooks.take(s, () => { b_.textContent = was; b_.disabled = false; }); } }) : h('small', {}, 'Not open yet')); })),
      ...(rows.length ? [h('div', { className: 'league-t' }, h('table', {}, h('caption', { className: 'sr' }, 'The companies of this week, with their points for each day'), h('thead', {}, h('tr', {}, ...['Place', 'Company', ...NAMES, 'Points'].map((n, i) => h('th', { scope: 'col', className: i > 1 && i < 9 ? 'day' : '' } as never, n)))), h('tbody', {}, ...rows.map(row)))), ...(table!.count > rows.length ? [h('p', { className: 'hint' }, `The first ${rows.length} of ${table!.count} companies.`)] : [])] : [h('p', { className: 'hint' }, wrong ? '' : table ? 'No company has points yet this week.' : 'Asking for the table …')]),
      ...(table?.last ? [h('p', { className: 'won' }, h('b', {}, 'Last week: '), table.last.rows.map((r) => `${r.place}. ${r.name}, ${pts(r.points)}`).join('   '))] : []),
      h('p', { role: 'status', className: 'bad' }, wrong),
      me.joined ? h('div', { className: 'row' }, h('span', { className: 'hint' }, `On the table as ${hooks.company().name}. Motors that you deliver for these contracts go there by themselves.`), h('button', { type: 'button', id: 'lg-leave', className: 'quiet', textContent: 'Leave the table', disabled: busy, onclick: () => void leave() }))
        : h('div', { className: 'join' }, h('p', {}, 'If you join, the name and the logo of your company and the motors that you deliver for these contracts are sent to the server of the table, and everyone can see the name, the logo and the points. Use an invented name, not your own and not that of a real company. You can leave at any time, and then all of it is deleted.'), h('button', { type: 'button', id: 'lg-join', className: 'main', textContent: busy ? 'Wait …' : hooks.company().name ? `Join as ${hooks.company().name}` : 'Name the company and join', disabled: busy, onclick: () => void join() })));
    if (focus?.startsWith('lg-')) (document.getElementById(focus) ?? box.querySelector<HTMLElement>('#lg-leave, #lg-join'))?.focus({ preventScroll: true });
  };
  const week0 = (w: Slot[]) => Date.parse(w[0].date), weekNow = () => { const t = now(), d = (Math.floor(t / DAY) + 3) % 7; return new Date((Math.floor(t / DAY) - d) * DAY).toISOString().slice(0, 10); };
  return { on, deliver, renamed, /** Show it in this section, which stays hidden if there is no service. */ show(into: HTMLElement) { box = into; if (!on) return; if (table && table.ends <= now()) table = null; paint(); void flush().then((sent) => load(sent)); } };
}
