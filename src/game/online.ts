// How many people have the game open now. Each page holds a line (a WebSocket) to the service (service/, class Room), and the service counts the lines.
// A dot goes over it now and then, which says that the page is still there. A company that has joined the weekly table also gives its key, so that the others see on the page “Online now” that it is here.
// Nothing else goes over it: no name and nothing of the game. A page that nobody looks at lets go after a minute.
import { SHOWN, type Here, type Present } from '../lib/game/league.ts';
import { h, morph } from './dom.ts';

const BEAT = 50_000, REST = 60_000, SOON = 3000, LATE = 600_000, HOLD = 15_000, ANEW = 20_000, FRESH = 5000, LEAST = 10_000, MOST = 120_000, STEADY = 10_000;
/** The count as it is now, with this page in it, or null while it is not known. */
export let online: number | null = null;
export const sayOnline = () => (online === null ? '' : online === 1 ? 'Nobody else has the game open now.' : `${online.toLocaleString('en-GB')} people have the game open now, you included.`);

/** The same above the weekly table, where a player who is alone need not be told so once more. */
export const sayOthers = () => (online !== null && online > 1 ? sayOnline() : '');

/** Says again which company plays here: after it has joined or left the table, or has another key. */
export let sayWho = () => {};
/** The page “Online now” hears of each new count too. */
let news = () => {};
/** `changed` is called with each new count. `key`: the key of the company that is on the weekly table, or nothing. Without the address of a service nothing is sent, and there is no count. */
export function watchOnline(service: string, changed: () => void, key = () => '') {
  if (!service || typeof WebSocket === 'undefined') return; const to = `${service.replace(/^http/, 'ws')}/here`, set = (n: number | null) => { if (n === online) return; online = n; changed(); news(); };
  let line: WebSocket | null = null, wait = SOON, answered = true, again = 0, beat = 0, rest = 0, blank = 0, steady = 0, brief = 0, said = '', hush = 0;
  const end = () => { clearInterval(beat); clearTimeout(again); clearTimeout(steady); steady = 0; const l = line; line = null; if (l) { l.onopen = l.onmessage = l.onclose = null; l.close(); } };
  sayWho = () => { const k = key(); if (line?.readyState === 1 && k !== said && Date.now() >= hush) line.send((said = k) || '-'); };
  /** The line is gone: a new version of the service, or no network. The count stays for a moment, so that it does not blink, and each try waits longer than the one before. All lines go at one moment when the service changes its version, so the more people are here, the wider the pages scatter. */
  const lost = () => { if (steady) brief++; end(); clearTimeout(blank); blank = window.setTimeout(() => set(null), HOLD); if (document.hidden) return; again = window.setTimeout(open, Math.max(wait, 2 * (online ?? 0)) * (0.5 + Math.random())); wait = Math.min(2 * wait, LATE); };
  const open = () => {
    if (line || document.hidden) return; clearTimeout(again); answered = true; said = ''; const l = (line = new WebSocket(to)); l.onopen = sayWho;
    l.onmessage = (e) => { if (e.data === '.') { answered = true; return; } const n = Number(e.data); if (Number.isInteger(n) && n > 0) { clearTimeout(blank); if (brief < 3) wait = SOON; /* a service that takes a line and drops it at once, time after time, is asked less and less too */ if (!steady) steady = window.setTimeout(() => { steady = 0; brief = 0; wait = SOON; }, STEADY); set(n); } };
    l.onclose = (e) => { if (e?.code === 1008 && said) hush = Date.now() + LATE; lost(); }; /* a service from before the names hangs up on a key: then only the count, for a while */ beat = window.setInterval(() => { if (l.readyState !== 1) return; if (!answered) { lost(); return; } answered = false; l.send('.'); }, BEAT);
  };
  document.addEventListener('visibilitychange', () => { clearTimeout(rest); if (document.hidden) rest = window.setTimeout(end, REST); else open(); }); addEventListener('pagehide', end); addEventListener('pageshow', open); open();
}

/**
 * The page “Online now”: the companies of the weekly table that have the game open. Only those have agreed that everyone sees their name, so all others are only counted. While somebody looks at it, it asks again every 20 seconds, and the longer the page just stands there, the less often: a list that nobody watches would else be the dearest thing in the game.
 * `own`: the tag of the company here, if it is on the table. `join`: goes to the weekly table.
 */
export function makePresent(hooks: { service: string; own(): string; mark(v: unknown, size: number): Node; join(): void }) {
  let box: HTMLElement | null = null, got: Present | null = null, wrong = '', timer = 0, nth = 0, due = Infinity, last = 0, since = 0; const next = (ms: number) => { clearTimeout(timer); due = Date.now() + ms; timer = window.setTimeout(() => void load(), ms); }; const looked = () => !!box?.isConnected && box.closest('dialog')?.open !== false;
  const load = async () => {
    clearTimeout(timer); due = Infinity; last = Date.now(); const n = ++nth; let now: Present | null = null; if (!document.hidden) try { const r = await fetch(`${hooks.service}/online`, { cache: 'no-store', signal: AbortSignal.timeout(20_000) }), a = await r.json() as Present; if (r.ok && Array.isArray(a.rows)) now = a; } catch { /* it is told below */ }
    if (n !== nth || !looked()) return; if (!document.hidden) { wrong = now ? '' : 'The list cannot be reached now. The game asks again by itself.'; got = now ?? got; paint(); } if (due === Infinity) next(calm(Date.now() - since, ANEW));
  };
  const row = (r: Here) => { const own = r.tag === hooks.own(); return h('tr', { className: own ? 'own' : '' }, h('td', { className: 'n' }, r.place ? String(r.place) : '–'), h('th', { scope: 'row' } as never, h('span', {}, hooks.mark(r.mark, 22), h('b', {}, r.name), ...(own ? [h('small', {}, 'you')] : []))), h('td', { className: 'n sum' }, r.points ? r.points.toFixed(1) : '–')); };
  const paint = () => {
    if (!box?.isConnected) return; const own = hooks.own(), n = got?.companies ?? 0, rows = (got?.rows ?? []).filter((r, i) => i < SHOWN.seen || r.tag === own);
    morph(box, [
      h('div', { className: 'lead' }, h('h3', {}, 'Online now'), h('p', { className: 'hint' }, got ? sayPresent(Math.max(online ?? got.count, n), n) : '')),
      ...(rows.length ? [h('div', { className: 'league-t' }, h('table', {}, h('caption', { className: 'sr' }, 'The companies that have the game open now, with their place and points of this week'), h('thead', {}, h('tr', {}, ...['Place', 'Company', 'Points this week'].map((t) => h('th', { scope: 'col' } as never, t)))), h('tbody', {}, ...rows.map(row)))), ...(n > rows.length ? [h('p', { className: 'hint' }, `The first ${SHOWN.seen} of ${n} companies${rows.length > SHOWN.seen ? ', and yours' : ''}.`)] : [])] : [h('p', { className: 'hint' }, got ? 'No company of the weekly table has the game open now.' : wrong ? '' : 'Asking who is here …')]),
      h('div', { role: 'status', className: 'said' }, ...(wrong ? [h('p', {}, wrong)] : [])),
      own ? h('p', { className: 'hint' }, !got ? '' : rows.some((r) => r.tag === own) ? 'Your company stands here for as long as you have the game open.' : 'Your company is not in this list at the moment.') : h('div', { className: 'join' }, h('p', {}, 'Here stand the companies that are on the weekly table and have the game open now. Everyone else is only counted. Join the table, and your company stands here too.'), h('button', { type: 'button', id: 'on-join', className: 'main', textContent: 'To the weekly table', onclick: hooks.join })),
    ]);
  };
  news = () => { if (!looked()) return; paint(); const at = askAt(Date.now(), last, due, calm(Date.now() - since, LEAST)); if (at < due) next(at - Date.now()); };
  return { show(into: HTMLElement) { box = into; since = Date.now(); paint(); void load(); } };
}
/**
 * When the page asks who is here, after somebody has come or gone: five seconds later, because the newcomer says a moment later for which company, and the service keeps its answer for four. Never twice within ten seconds, and a
 * question that is due already is not put off, or a busy room would never be asked. `last`: when it asked last. `due`: when it would ask by itself.
 */
export const askAt = (now: number, last: number, due: number, least = LEAST) => Math.min(due, Math.max(now + FRESH, last + least));
/** The wait between two questions of a page that has been open for `open` ms: `least` for the first two minutes or so, then longer and longer, and never more than two minutes. */
export const calm = (open: number, least: number) => Math.min(MOST, Math.max(least, open * (least / MOST)));
/** How many people and how many companies are here, in words. */
export const sayPresent = (people: number, companies: number) => `${people <= 1 ? 'Nobody else has the game open now' : `${people.toLocaleString('en-GB')} people have the game open now, you included`}${people > 1 && companies ? `. ${companies === 1 ? 'One company of the weekly table is' : `${companies.toLocaleString('en-GB')} companies of the weekly table are`} here` : ''}.`;
