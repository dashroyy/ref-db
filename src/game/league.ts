// The weekly table on the page: joining and leaving it, the table, and sending a delivered motor. Without an address of the service there is none. No company, name or motor is sent before the player has joined.
// A delivered motor goes on a list in this browser first (src/lib/game/waiting.ts), and only an answer of the service takes it off again. What the service will never take is told on the page, until the player has seen it.
import { COUNTED, MOST, NEVER, slotNear, slotsOf, worth, type Slot, type Table, type Told } from '../lib/game/league.ts';
import { GENERATOR, versionNow } from '../lib/game/orders.ts';
import { weekOf } from '../lib/game/company.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import type { ScoreLine } from '../lib/game/score.ts';
import { ROOM, drop, pause, put, readWaiting, type Waiting } from '../lib/game/waiting.ts';
import { h, morph } from './dom.ts';
import { onClock, readSeen, sayGap, sayLastWeek, sayPassed, sayWeekEnd, seenOf, tableRow, type Seen } from '../lib/game/group.ts';
import { sayOthers, sayWho } from './online.ts';
import { DAYS, NAMES, firstOf, makePast, pts, sayRest, tableOf, type Guest, type PastHooks } from './past.ts';

const KEY = 'refdb-motor-league', DAY = 864e5;
/** What this browser keeps: the secret that makes the row the player's own, the name and logo that the table has (`as`), the motors that wait to be sent, what is still to be said of motors that will never be taken, and who was ahead when the table was last here (`seen`), which is never sent. */
interface Kept { token: string; tag: string; as: string; joined: boolean; wait: Waiting[]; lost: string[]; seen: Seen | null }
/** Why something was not done, in words that can be shown. `never`: this motor will not be taken later either. `stop`: there is no use in asking for the next one now. `looks`: the table does not take the name or the logo. */
type Refusal = Error & { never?: boolean; stop?: boolean; looks?: boolean };
function read(text: string | null): Kept {
  let q: Partial<Kept> = {}; try { q = JSON.parse(text ?? '{}') ?? {}; } catch { /* as if there were nothing */ }
  return { token: typeof q.token === 'string' && /^[0-9a-f]{32}$/.test(q.token) ? q.token : '', tag: typeof q.tag === 'string' ? q.tag.slice(0, 12) : '', as: typeof q.as === 'string' ? q.as : '', joined: q.joined === true && !!q.token, wait: readWaiting(q.wait), lost: Array.isArray(q.lost) ? q.lost.filter((t) => typeof t === 'string').slice(-ROOM) : [], seen: readSeen(q.seen) };
}
export interface LeagueHooks { service: string; company(): { name: string; mark: unknown }; mark(v: unknown, size: number): Node; take(s: Slot, done: () => void): void; /** Asks for the name of the company, and goes on when it has one. */ found(then: () => void): void; best(code: string): number | null; now?(): number; watch: PastHooks['watch']; bench: PastHooks['bench'] }

/** The name in `as`. */
const asOf = (as: string) => { try { const v = JSON.parse(as); return Array.isArray(v) && typeof v[0] === 'string' ? v[0] : ''; } catch { return ''; } };

/** The secret and the public tag of the company here, if it is on the table. */
export let member = () => ({ token: '', tag: '' });

export function makeLeague(hooks: LeagueHooks) {
  const now = hooks.now ?? Date.now, on = !!hooks.service; let mem = read(null), kept = true, table: Table | null = null, at = 0, nth = 0, wrong = '', refused = '', later = '', told: string[] = [], box: HTMLElement | null = null, busy = false, tries = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const mine = () => { if (kept) try { mem = read(localStorage.getItem(KEY)); } catch { kept = false; } return mem; }, keep = (k: Partial<Kept>) => { mem = { ...mine(), ...k }; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { kept = false; } };
  member = () => { const { joined, token, tag } = mine(); return joined ? { token, tag } : { token: '', tag: '' }; };
  if (on && typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === KEY) sayWho(); }); // another tab has joined or left
  /** One question to the service. It throws a refusal. */
  const ask = async <T>(what: string, body?: object, fresh = false): Promise<T> => {
    const no = (text: string, how: Partial<Refusal> = {}): Refusal => Object.assign(new Error(text), how);
    let r: Response; try { r = await fetch(`${hooks.service}/${what}`, { method: body ? 'POST' : 'GET', cache: fresh ? 'reload' : 'default', ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20_000) }); } catch { throw no('The table cannot be reached now.', { stop: true }); }
    const a = await r.json().catch(() => null) as (T & { error?: string }) | null; if (!r.ok || !a) throw a?.error ? no(a.error, { never: r.status === NEVER, stop: r.status === 429, looks: r.status === 409 || r.status === 422 }) : no('The table is not available now.', { stop: true });
    if (what === 'week' ? !Array.isArray((a as Partial<Table>).rows) || !Number.isFinite((a as Partial<Table>).ends) : what === 'result' ? !['points', 'best', 'total', 'place', 'count'].every((k) => Number.isFinite((a as Record<string, unknown>)[k])) : what === 'company' && typeof (a as { tag?: unknown }).tag !== 'string') throw no('The table is not available now.', { stop: true }); /* an answer, but not one of the table: a network in between has put its own word there. The motor stays on the list */ return a;
  };
  /** What changes the table goes one after the other, so that no motor arrives after its company has left. */
  let last: Promise<unknown> = Promise.resolve(); const inTurn = <T>(f: () => Promise<T>): Promise<T> => { const p = last.then(f); last = p.catch(() => {}); return p; };
  const who = () => { const c = hooks.company(); return { token: mine().token, name: c.name, mark: c.mark }; }, looks = () => { const c = hooks.company(); return JSON.stringify([c.name, c.mark]); }, words = (no: Refusal) => `${no.message}${no.looks ? ' The button “Name and logo” is at the top of this window.' : ''}`;
  /** For as long as the table is looked at, the page asks again by itself: when the week ends, within a minute by chance, and after an answer that did not come, or that is of a week that is over (the clock here can be ahead), with longer and longer waits. */
  let early = 0, wake: ReturnType<typeof setTimeout> | undefined; const load = async (fresh = false) => {
    if (on && (fresh || !table || now() - at >= 6e4)) {
      const n = ++nth; let got: Table | null = null, no = ''; try { got = await ask<Table>('week', undefined, fresh); if (!fresh && got.ends <= now()) got = await ask<Table>('week', undefined, true); /* that was a copy from before Monday */ } catch (e) { no = (e as Error).message; }
      if (n !== nth) return; /* a later question has the newer answer */ wrong = no; if (got) { table = got; at = now(); const me = mine(), seen = seenOf(got, me.tag); if (me.joined && got.ends > now() && JSON.stringify(seen) !== JSON.stringify(me.seen)) keep({ seen }); }
      clearTimeout(wake); const good = !!got && got.ends > now(); if (good) early = 0; wake = setTimeout(() => { if (box?.isConnected && !box.hidden) { if (table && table.ends <= now()) table = null; void load(true); } }, good ? Math.min(2 ** 31 - 1, got!.ends - now() + 2000 + 58_000 * Math.random()) : pause(++early));
    } paint();
  };

  /** The contracts that are being drawn up because the player wants to open them. */
  const taking = new Set<string>();
  /** The days of the contracts of these motors, in words. */
  const days = (list: Waiting[]) => [...new Set(list.map((w) => { const s = slotNear(w.code, now()); return s ? DAYS[(new Date(s.date).getUTCDay() + 6) % 7] : 'an earlier week'; }))].join(', ').replace(/, ([^,]*)$/, ' and $1'), motors = (list: Waiting[]) => `${list.length === 1 ? 'motor' : 'motors'} for ${days(list)}`;
  /** The motors whose debrief waits for an answer (null), and the answers to them. */
  const asked = new Map<string, Told | Refusal | null>();
  /** Sends the motors that wait, the oldest first. True if the table has changed. `joining`: motors of a week that was over before the player joined go without a word, because the page has promised nothing for them. */
  const flush = (joining = false) => inTurn(async () => {
    let halt: Refusal | null = null, news = false; later = ''; clearTimeout(timer);
    for (const w of mine().joined ? mine().wait : []) {
      if (!mine().joined) break; // another tab has left the table meanwhile, and nothing waits any more
      const a: Told | Refusal = halt ?? await ask<Told>('result', { ...who(), code: w.code, v: w.v, design: w.design }).catch((e: Refusal) => e), no: Refusal | null = a instanceof Error ? a : null, text = JSON.stringify(w), here = asked.get(text) === null;
      if (here) asked.set(text, a); if (no?.stop) halt = no; if (no && !no.never) { later = words(no); continue; } news ||= !no;
      keep({ wait: drop(mine().wait, w), lost: [...mine().lost, ...(no && !here && (!joining || slotNear(w.code, now())?.open) ? [`Your ${motors([w])} is not on the table. ${no.message}`] : [])] });
    }
    if (mine().joined && mine().wait.length) timer = setTimeout(() => void update(), pause(++tries)); else tries = 0; return news;
  });
  /** Brings the table up to date with this browser: when the page is opened, when the company has a new name or logo, and from time to time while a motor waits. The name goes first, because it can be the reason why a motor waits. */
  let soon: Promise<void> | null = null; const update = () => (soon ??= Promise.resolve().then(async () => { /* asked for twice at once, by the tab and by the new name, it runs once */
    soon = null; if (!on) return; sayWho(); /* another tab may have joined or left */ if (!mine().joined) { refused = ''; return paint(); }
    const news = await inTurn(async () => {
      const as = looks(); refused = ''; if (!mine().joined || !hooks.company().name || mine().as === as) return false;
      try { await ask('company', who()); keep({ as }); return true; } catch (e) { refused = `${words(e as Refusal)} For now the table shows the old name and logo.`; return false; }
    });
    if ((await flush()) || news) await load(true); else paint();
  }));

  /** A batch has been accepted. If its contract is one of the table, the motor goes there. `scored`: its score against the rival, or what works it out for the standard shop, with null if the batch would be sent back there. The words for the debrief, or null if there is nothing to say. */
  const deliver = async (code: string, design: MotorDesign, scored: ScoreLine[] | (() => ScoreLine[] | null)): Promise<string | null> => {
    const s = on ? slotNear(code, now()) : null; if (!s) return null; if (versionNow(code) !== GENERATOR) return 'You took this contract before the contracts changed, so the weekly table does not count it.';
    // a motor from the player's workshop is worked out again for the standard shop, as the table does it, when the debrief stands
    const own_ = typeof scored === 'function'; if (own_) await new Promise((go) => setTimeout(go, 1500)); const lines = own_ ? scored() : scored; if (!lines) return 'The weekly table counts every motor without a workshop. Made in the standard shop this batch would have been sent back, so it does not go there.';
    const { name: _n, ...plain } = design, m: Waiting = { code: s.code, v: GENERATOR, points: worth(lines), design: plain as MotorDesign }; // the name of a motor is the player's own words, and the table has no use for it
    const list = put(mine().wait, m), goes = list.includes(m) ? m : list.find((w) => w.code === m.code && w.v === m.v && w.points! >= m.points!)!, text = JSON.stringify(goes); keep({ wait: list }); /* `goes`: a better one can be waiting already */ if (!mine().joined) return s.open ? 'This is a contract of the weekly table. Join the table under Contracts, Company, This week, before the week is over, and this motor goes there too.' : null;
    asked.set(text, null); await flush(); const a = asked.get(text); if (!a) return null; if (a instanceof Error) return `Weekly table: ${a.message}${a.never ? '' : ' Your motor is kept. The game sends it again by itself, until the week is over.'}`;
    await load(true); const own = goes === m ? a.points : m.points!, row = table?.rows.find((r) => r.tag === mine().tag), gap = row && Math.abs(row.points - a.total) < 0.05 ? sayGap(table!.rows, row.tag) : ''; /* who is next: the one moment at which the player hears of the others without looking for them */ return `Weekly table, without your call${own_ ? ' and without your workshop' : ''}: ${pts(own)} points for this motor${a.best > own ? `, and ${pts(a.best)} from an earlier one count` : ''}. ${a.place ? `You are in place ${a.place} of ${a.count} with ${pts(a.total)}.` : ''} ${gap}`.trim();
  };

  /** What the table has to say to a player who comes back, in two short lines, or '': the place of last week on the first visit of a new one, else who has passed the company since. Asked once when the page opens, and only for a company that is on the table. It reads the public table, without any key. */
  const back = async (): Promise<string> => {
    const { joined, tag, seen: was } = mine(); if (!on || !joined || !was) return ''; await load(); const t = table; if (!t || t.ends <= now()) return ''; if (was.week === t.week) return sayPassed(t.rows, was, tag); if (!t.last || was.week > t.week) return '';
    const all = await ask<Table>(`week?of=${t.last.week}`).catch(() => null); return sayLastWeek(all && Array.isArray(all.rows) ? all : { rows: t.last.rows, count: 0 }, tag); /* without an answer the first three are known all the same */
  };

  const join = async () => {
    if (busy) return; if (!hooks.company().name) return hooks.found(() => { if (hooks.company().name) void join(); }); busy = true; refused = ''; paint(); if (!mine().token) keep({ token: [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join('') });
    try { await inTurn(async () => { const as = looks(), { tag } = await ask<{ tag: string }>('company', who()); keep({ joined: true, tag, as }); sayWho(); }); await flush(true); await load(true); } catch (e) { refused = words(e as Refusal); } busy = false; paint();
  };
  const leave = async () => {
    if (!busy && !mine().joined) { refused = later = ''; told = []; clearTimeout(timer); return void load(true); } /* another tab has left already */ if (busy || !confirm(`Leave the weekly table? Your company and all of its points are deleted there${mine().wait.length ? ', and the motors that wait are not sent' : ''}. Your career here stays.`)) return; busy = true; paint();
    try { await inTurn(async () => { await ask('leave', { token: mine().token }); keep({ token: '', tag: '', as: '', joined: false, wait: [], lost: [], seen: null }); sayWho(); }); refused = later = ''; told = []; clearTimeout(timer); await load(true); } catch (e) { refused = (e as Error).message; } busy = false; paint();
  };

  /** The weeks that are over. While one of them is on the page, this week is not. */
  const past = makePast({ ask, mark: hooks.mark, own: () => mine().tag, watch: hooks.watch, bench: hooks.bench, changed: () => paint() }); let ended: string[] = [];
  const paint = () => {
    if (!box?.isConnected) return; if (table?.before) ended = table.before; if (past.on) { box.hidden = false; morph(box, past.page(ended)); return past.settle(box); }
    const t = now(), end = week0(slotsOf(table?.week ?? weekNow(), t)) + 7 * DAY, ends = sayWeekEnd(end, t, onClock(end)), me = mine(), mineNow = me.wait.filter((w) => slotNear(w.code, t)?.open), rows = firstOf(table?.rows ?? [], me.tag), week = slotsOf(table?.week ?? weekNow(), t), here = box.contains(document.activeElement), idle = busy ? { 'aria-disabled': 'true' } : {};
    box.hidden = false; morph(box, [
      h('div', { className: 'lead' }, h('h3', {}, 'Weekly table'), h('p', { className: 'hint' }, ends.head), ...past.pick(ended)), h('p', { id: 'lg-online', className: 'hint' }, sayOthers()), ...(ends.more ? [h('p', { className: 'hint', 'data-k': 'week-end' }, ends.more)] : []),
      // who stands where comes before how it works: that is what the players of a small group look for
      ...(rows.length ? [tableOf(rows, 'The companies of this week, with their points for each day', me.tag, hooks.mark), ...sayRest(table!.count, rows.length), h('p', { className: 'hint' }, 'When the week is over, you can look at the motors of these companies here and watch them fire.')] : [h('p', { className: 'hint' }, wrong ? '' : table ? 'No company has points yet this week.' : 'Asking for the table …')]),
      h('p', {}, `Seven contracts, the same for every company. One opens each day, and it stays open until the week is over: whoever joins on a Thursday has missed nothing. Your best ${COUNTED} count, up to ${MOST} points. The points are those of your motor against the rival’s; your call is left out, because the table cannot check it. Every motor is counted as made in the standard shop, without the machines of a workshop.`),
      h('ol', { className: 'slots' }, ...week.map((s, i) => { const wait = taking.has(s.code), act = wait ? 'Wait …' : hooks.best(s.code) === null ? 'Open' : 'Again'; return h('li', { className: s.open ? '' : 'shut' }, h('b', {}, NAMES[i]), h('small', {}, `Level ${s.level}`), s.open ? h('button', { type: 'button', textContent: act, 'aria-label': `${act}: contract of ${NAMES[i]}, level ${s.level}`, ...(wait ? { 'aria-disabled': 'true' } : {}), onclick: () => { if (taking.has(s.code)) return; taking.add(s.code); paint(); hooks.take(s, () => { taking.delete(s.code); paint(); }); } }) : h('small', {}, 'Not open yet')); })),
      ...(table?.last ? [h('p', { className: 'won' }, h('b', {}, 'Last week: '), ...table.last.rows.flatMap((r, i) => [`${i ? '   ' : ''}${r.place}.\u00a0`, h('bdi', {}, r.name), `, ${pts(r.points)}`]), ...(ended.includes(table.last.week) ? ['   ', h('button', { type: 'button', className: 'textual co', textContent: 'Look at their motors', onclick: () => void past.go(table!.last!.week) })] : []))] : []),
      h('div', { role: 'status', className: 'said' }, ...[...new Set([refused, wrong && !(me.joined && me.wait.length) ? `${wrong} The game asks again by itself.` : wrong, ...told, ...me.lost, me.joined && me.wait.length ? `Your ${motors(me.wait)} ${me.wait.length === 1 ? 'waits' : 'wait'} to be sent. ${later && later !== wrong ? `${later} ` : ''}The game tries again by itself, until the week is over.` : ''])].filter(Boolean).map((q) => h('p', {}, q))),
      me.joined ? h('div', { className: 'row' }, h('span', { className: 'hint' }, h('bdi', {}, asOf(me.as) || hooks.company().name), ' is on the table. Motors that you deliver for these contracts go there by themselves.'), h('button', { type: 'button', id: 'lg-leave', className: 'quiet', textContent: 'Leave the table', ...idle, onclick: () => void leave() }))
        : h('div', { className: 'join' }, h('p', {}, `If you join, the name and the logo of your company and the motors that you deliver for these contracts are sent to the server of the table. Everyone can see the name, the logo and the points, and when your company has the game open. Once the week is over, everyone can also look at your motors and watch them fire.${mineNow.length ? ` Your ${motors(mineNow)}, delivered already, ${mineNow.length === 1 ? 'goes' : 'go'} there too.` : ''}`), h('p', {}, `Use an invented name, not your own and not that of a real company. You can leave at any time, from this browser. Then all of it is deleted, and after 30 days it is gone from the backups of the server too. Only the name of a company that had to be taken off the table is kept, so that it does not come back.`), h('button', { type: 'button', id: 'lg-join', className: 'main', textContent: busy ? 'Wait …' : hooks.company().name ? `Join as ${hooks.company().name}` : 'Name the company and join', ...idle, onclick: () => void join() }))]);
    past.settle(box); if (here && !box.contains(document.activeElement)) box.querySelector<HTMLElement>('#lg-leave, #lg-join')?.focus({ preventScroll: true }); // the other one of the two has come
  };
  const week0 = (w: Slot[]) => Date.parse(w[0].date), weekNow = () => { const t = now(), d = (Math.floor(t / DAY) + 3) % 7; return new Date((Math.floor(t / DAY) - d) * DAY).toISOString().slice(0, 10); };
  return { on, deliver, back, renamed: update, /** The page “This week” starts with this week. Who comes back from watching a motor finds the week that it was in. */ now() { if (past.on) void past.go(''); }, /** The row of the table among the contracts of today: its line and its state, at once, and once more when the service has answered. The table is asked for at most once a minute, and without any key. */
    row(then: (r: { about: string; state: string }) => void) { const say = () => then(tableRow(table, mine().tag, mine().joined)); if (table && table.ends <= now()) table = null; say(); if (on) void load().then(say); }, /** The motors of the company that made this one. */ visit(g: Guest) { void past.go(weekOf(g.day), g.tag); }, /** Show it in this section, which stays hidden if there is no service. */ show(into: HTMLElement) { box = into; early = 0; taking.clear(); /* the board forgets them when it is closed */ if (!on) return; const { lost } = mine(); if (lost.length) { told = [...told, ...lost].slice(-ROOM); keep({ lost: [] }); } if (table && table.ends <= now()) table = null; paint(); void load(); void update(); } };
}
