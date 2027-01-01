// The community on the page: the tab of the company window with the motors that players have shared, and the small window in which one is shared.
// The rules are in src/lib/game/community.ts, and the service keeps the books (service/src/community.ts). Without an address of the service there is neither, and nothing is sent.
// Every picture and every number on a card is worked out here, from the code of the design: the service sends none. Everything that a person typed goes in as text, never as HTML.
//
//   makeCommunity(hooks)   on: is there a service?   page(into): the tab "Community"   share(): the window "Share this motor"
import { HELD_SAYS, MINE_KEY, MOST_NAME, PAGE, SORTS, bareOf, codeOf, heldUntil, readListing, readMine, readShared, sayAge, shareBody, withId, type Card, type Credit, type Mine, type Sort } from '../lib/game/community.ts';
import { cutsOf, numbersOf, sayNumbers } from '../lib/game/communitycard.ts';
import { PAGE as GAME } from '../lib/game/career.ts';
import { sayWeek } from '../lib/game/company.ts';
import { motorText } from '../lib/game/group.ts';
import { linkOf } from '../lib/game/link.ts';
import type { Mark } from '../lib/game/mark.ts';
import { metres } from '../lib/game/flyoff.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { cleanName } from '../lib/game/naming.ts';
import { FLY_HELD_SAYS, flownFor, flyWeek, purposeFor, sayPurpose, waitsUntil } from '../lib/game/purpose.ts';
import { h, idle, svg } from './dom.ts';
import { tally } from './found.ts';
import { makeWindow } from './report.ts';
import { cue } from './sound/cue.ts';

export interface CommunityHooks {
  service: string;
  /** The company of this browser: its name, '' while it has none, and its logo. */
  company(): { name: string; mark: Mark };
  /** The window for the name and the logo. `then`: when it has closed. */
  found(then: () => void): void;
  mark(m: Mark, size: number): Node;
  /** The motor on the bench; the contracts that it is for (the one on the bench, or those on the desk with this same motor; none for a motor of the sandbox alone); and the shared motor that it was built on. */
  bench(): { d: MotorDesign; codes: string[]; after: Credit | null };
  /** Puts a copy on the bench of the sandbox, with the line that says whose motor it was. `code`: the contract that the motor answers: that contract comes on the bench too, so that the copy can be sent to it. */
  open(d: MotorDesign, c: Credit, code?: string): void;
  /** The title of a contract that the page knows, or ''. */
  title?(code: string): string;
  /** The key of the company on the weekly table, if it has joined: there its name is its own. */
  table(): string;
  /** Opens the company window at the community. */
  show(): void;
}
type Tab = Sort | 'mine';
/** Why something was not done, in words that can be shown. `shut`: the service is an older one, without the community. `gone`: the design is not there any more. */
type No = Error & { shut?: boolean; gone?: boolean };
const SOON = 'The community opens shortly.', OFF = 'The community cannot be reached now.', FRESH = 30_000, HELD = 90_000;
const bdi = (name: string) => h('bdi', {}, name), many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : more}`, times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n.toLocaleString('en-GB')} times`);
/** The sign on the Share button: a tray, and an arrow out of it. Drawn like the other icons of the bar (icons.ts). */
export const shareIcon = () => { const s = svg('svg', { viewBox: '0 0 20 20', class: 'i', 'aria-hidden': 'true' }); s.append(svg('path', { d: 'M3.25 11.25v5.5h13.5v-5.5M10 13V6.5' }), svg('path', { class: 'solid', d: 'M10 2l4.5 5.25h-9z' })); return s; };
/** The two cuts of a motor, drawn: across the charge, and along the axis. They are made of the numbers of the design and of nothing else. */
const drawn = (d: MotorDesign): SVGElement[] => { const c = cutsOf(d); return ([[c.across, 'cm-across'], [c.along, 'cm-along']] as const).map(([q, cls]) => { const e = svg('svg', { viewBox: q.box, class: cls, 'aria-hidden': 'true' }); e.innerHTML = q.svg; return e; }); };

/** A motor of the player's own, for a chat: a line of text with a link that holds the motor itself, so nothing is asked of the service and it opens for somebody who has never played. */
const forChat = (m: { name: string; company: string; d: MotorDesign }) => { const WORDS = 'Copy a link for a chat', text = () => { const n = sayNumbers(numbersOf(m.d)), v = (k: string) => n.find((q) => q.name === k)!.value; return motorText({ name: m.name, company: m.company, push: v('Total push'), weight: v('Weight') }, `${GAME}${linkOf({ ...bareOf(m.d), name: m.name })}`); };
  return h('button', { type: 'button', textContent: WORDS, onclick: async (e: Event) => { const b = e.currentTarget as HTMLElement, s = text(); try { await navigator.clipboard.writeText(s); b.textContent = 'Copied'; cue('copied'); } catch { prompt('Copy this', s); } setTimeout(() => { b.textContent = WORDS; }, 2500); } }); };

export function makeCommunity(hooks: CommunityHooks) {
  const on = !!hooks.service; let tab: Tab = 'new', box: HTMLElement | null = null, busy = false, shut = false, wrong = '', said = '', nth = 0, best: Card | null = null, week = '', filling = 0;
  const got: Partial<Record<Sort, { rows: Card[]; pages: number; more: boolean; at: number }>> = {}; let own: { rows: Card[]; at: number } | null = null;
  // what this browser keeps: read again before each change, because another tab may have changed it too
  let mem = readMine(null), kept = true; const mine = () => { if (kept) try { mem = readMine(localStorage.getItem(MINE_KEY)); } catch { kept = false; } return mem; }, keep = (k: Partial<Mine>) => { mem = { ...mine(), ...k }; try { localStorage.setItem(MINE_KEY, JSON.stringify(mem)); } catch { kept = false; /* private window: it holds for this visit */ } };
  const key = () => { if (!mine().key) keep({ key: [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join('') }); return mem.key; };
  /** One question to the service. It throws a refusal. */
  const ask = async <T>(what: string, body?: object, fresh = false): Promise<T> => {
    const no = (text: string, how: Partial<No> = {}): No => Object.assign(new Error(text), how);
    let r: Response; try { r = await fetch(`${hooks.service}/${what}`, { method: body ? 'POST' : 'GET', cache: fresh ? 'reload' : 'default', ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20_000) }); } catch { throw no(OFF); }
    const a = await r.json().catch(() => null) as (T & { error?: string }) | null; if (r.status === 404 && (!a || a.error === 'Not found.')) throw no(SOON, { shut: true }); // a service from before the community: it goes live a little before the page, or after it
    if (!r.ok || !a) throw no(a?.error || OFF, { gone: r.status === 404 }); return a;
  };
  /** The likes of a design as this page last heard them: an answer to a like is newer than a list that the service keeps for half a minute. */
  const heard = new Map<string, { likes: number; until: number }>(), likesOf = (c: Card) => { const q = heard.get(c.id); return q && q.until > Date.now() ? q.likes : c.likes; };

  // ---- one card ----
  interface Shown { el: HTMLElement; c: Card; set(c: Card): void; fill(): boolean }
  const cards = new Map<string, Shown>(), facts = new Map<string, ReturnType<typeof sayNumbers>>(), flights = new Map<string, ReturnType<typeof flownFor>>();
  /** `how`: a card of a list; the design of the week, which is larger; one of the player's own, which can be withdrawn; or the one in the window where a motor is shared, which has no buttons. */
  const cardOf = (first: Card, how: 'list' | 'best' | 'mine' | 'draft' = 'list'): Shown => {
    let c = first, done = false, liking = false; const mineToo = () => mine().shared.includes(c.id), pic = h('div', { className: 'cm-pic', role: 'img', 'aria-label': `${c.name}, cut open: across the charge, and along its axis` }), nums = h('dl', { className: 'cm-nums' }, ...['Total push', 'Burn time', 'Weight', 'Size'].map((t) => h('div', {}, h('dt', {}, t), h('dd', {}, '…'))));
    const n = h('b', {}), like = h('button', { type: 'button', className: 'cm-like', onclick: () => void toggle() }, h('span', {}, 'Like'), n), likes = h('span', { className: 'cm-likes' }), built = h('span', { className: 'cm-built' }), foot = h('div', { className: 'cm-foot' }), ask_ = h('div', { className: 'cm-ask', role: 'group' }), el = h('li', { className: `cm-card cm-${how}`, 'data-id': c.id }), flew = h('b', { className: 'n' }), why = c.for ? h('p', { className: 'cm-for' }, sayPurpose(c.for, flyWeek(c.for) ? '' : (hooks.title?.(c.for) ?? ''), Date.now()), flew) : null; // what it answers: a contract, or a fly-off with the height that it reaches there
    const toggle = async () => {
      if (liking) return; const want = !mine().liked.includes(c.id); liking = true; like.setAttribute('aria-busy', 'true');
      ask_.replaceChildren(); try { const a = await ask<{ likes: number }>('like', { token: key(), id: c.id, on: want }), m = mine(); heard.set(c.id, { likes: Number(a.likes) || 0, until: Date.now() + HELD }); keep({ liked: withId(m.liked, c.id, want), ...(want && !m.praised.includes(c.id) ? { praised: withId(m.praised, c.id) } : {}) }); if (want && !m.praised.includes(c.id)) tally('liked'); if (want) cue('liked'); say(''); }
      catch (e) { const no = e as No; if (no.gone) { drop(c.id); say(no.message); } else tell(no.message); } finally { liking = false; like.removeAttribute('aria-busy'); for (const s of cards.values()) if (s.c.id === c.id) s.set(s.c); }
    };
    const open = () => { const d = readShared(c.code), m = mine(); if (!d) return; if (!m.shared.includes(c.id) && !m.built.includes(c.id)) { keep({ built: withId(m.built, c.id) }); tally('builton'); void ask('copy', { token: key(), id: c.id }).catch(() => { /* the copy opens all the same: only the count stays */ }); } hooks.open({ ...d }, { id: c.id, name: c.name, company: c.company }, c.for && !flyWeek(c.for) ? c.for : undefined); };
    /** What went wrong with this card, said in the card, where the eye is. */
    const tell = (text: string) => { foot.hidden = false; ask_.replaceChildren(h('span', { className: 'cm-no', role: 'status' }, text)); };
    /** A question in the card itself, with its two answers. `then`: after yes. */
    const sure = (words: string, yes: string, no: string, then: () => void) => { const back = () => { ask_.replaceChildren(); foot.hidden = false; foot.querySelector<HTMLElement>('.cm-more')?.focus(); }, go = h('button', { type: 'button', className: 'main', textContent: yes, onclick: () => { back(); then(); } }); ask_.replaceChildren(h('span', {}, words), go, h('button', { type: 'button', textContent: no, onclick: back })); foot.hidden = true; go.focus(); };
    const report = () => sure('Report this design as not fit for the community?', 'Report', 'No', () => { keep({ reported: withId(mine().reported, c.id) }); void ask('report', { token: key(), id: c.id }).catch(() => { /* the answer is the same whatever happens */ }); for (const s of cards.values()) if (s.c.id === c.id) s.set(s.c); });
    const withdraw = () => sure('Take it out of the community? Its likes go with it.', 'Withdraw', 'Keep it', async () => { try { await ask('withdraw', { token: key(), id: c.id }); keep({ shared: withId(mine().shared, c.id, false) }); anew = Date.now() + FRESH + 5000; for (const t of Object.keys(got) as Sort[]) delete got[t]; drop(c.id); say(`${c.name} is withdrawn.`); ui?.sort.querySelector<HTMLElement>('[aria-pressed=true]')?.focus(); } catch (e) { tell((e as Error).message); } });
    const set = (to: Card) => {
      c = to; const m = mine(), mineIs = mineToo(), liked = m.liked.includes(c.id), k = likesOf(c); n.textContent = k.toLocaleString('en-GB'); like.setAttribute('aria-pressed', String(liked)); like.setAttribute('aria-label', `${liked ? 'Take back your like for' : 'Like'} ${c.name}. ${many(k, 'like')} now`); like.title = liked ? 'You like it. Press to take that back' : 'Say that you like it';
      likes.textContent = many(k, 'like'); built.textContent = c.built ? `Built on ${times(c.built)}` : ''; built.title = c.built ? `${many(c.built, 'player has', 'players have')} opened a copy to build on` : '';
      if (how === 'draft') return; const at = foot.contains(document.activeElement), forCode = c.for && !flyWeek(c.for) ? c.for : '', copy = h('button', { type: 'button', className: how === 'best' ? 'main' : '', textContent: mineIs ? 'Open it' : forCode ? `Open a copy for ${forCode}` : 'Open a copy', title: forCode ? `Puts a copy on your bench, in the sandbox, and contract ${forCode} beside it: “Send to contract” takes it there. Your own design for that contract stays as it is` : 'Puts a copy on your bench, in the sandbox. Your contract motor stays as it is', onclick: open });
      foot.replaceChildren(...(mineIs ? [likes] : [like]), copy, built, ...(how === 'mine' ? [...((d) => (d ? [forChat({ name: c.name, company: c.company, d })] : []))(readShared(c.code)), h('button', { type: 'button', className: 'cm-more', textContent: 'Withdraw', onclick: withdraw })] : mineIs ? [h('span', { className: 'cm-yours' }, 'Yours')] : m.reported.includes(c.id) ? [h('span', { className: 'cm-yours', role: 'status' }, 'Thank you.')] : [h('button', { type: 'button', className: 'textual cm-more', textContent: 'Report', title: 'Tell us that this design, or its name, does not belong here', onclick: report })])); if (at) copy.focus({ preventScroll: true }); // the button that had the focus is a new one now
    };
    /** The drawing and the four numbers: about a twentieth of a second of work, so each card gets them when the page has a moment. True if there was something to do. */
    const fill = () => { if (done) return false; done = true; const d = readShared(c.code); if (!d) return false; pic.replaceChildren(...drawn(d)); let f = facts.get(c.code); if (!f) { f = sayNumbers(numbersOf(d)); if (facts.size > 600) facts.clear(); facts.set(c.code, f); } nums.replaceChildren(...f.map((q) => h('div', { title: q.term }, h('dt', {}, q.name), h('dd', {}, q.value)))); if (c.for && flyWeek(c.for)) { let q = flights.get(`${c.for} ${c.code}`); if (q === undefined) { q = flownFor(c.for, d); if (flights.size > 300) flights.clear(); flights.set(`${c.for} ${c.code}`, q); } flew.textContent = !q || !q.fits ? '' : q.fail ? ' · its motor fails in that flight' : ` · reaches ${metres(q.top)}`; } return true; };
    el.append(...(how === 'best' ? [h('p', { className: 'cm-crown' }, h('b', {}, 'Design of the week'), week ? ` The most liked motor of ${sayWeek(new Date(Date.parse(week) - 7 * 864e5).toISOString().slice(0, 10))}` : '')] : []), pic,
      h('div', { className: 'cm-who' }, h('b', { className: 'cm-name' }, bdi(c.name)), h('span', { className: 'cm-by' }, hooks.mark(c.mark, how === 'best' ? 26 : 20), bdi(c.company)), ...(how === 'draft' ? [] : [h('small', {}, `Shared ${sayAge(c.at, Date.now())}`)]), ...(why ? [why] : [])),
      ...(c.after ? [h('p', { className: 'cm-after' }, 'after ', bdi(c.after.name), ' by ', bdi(c.after.company))] : []), ...(c.hidden ? [h('p', { className: 'cm-held' }, 'Not shown at the moment: it was reported, and waits to be looked at.')] : []), nums, foot, ask_);
    const s: Shown = { el, get c() { return c; }, set, fill }; set(c); return s;
  };
  /** The card of a design in a list: the one that is there already, with its picture, or a new one. */
  const shownAs = (c: Card, how: 'list' | 'best' | 'mine'): Shown => { const k = `${how} ${c.id}`, had = cards.get(k); if (had && had.c.code === c.code && had.c.name === c.name && !!had.c.hidden === !!c.hidden && had.c.after?.id === c.after?.id && had.c.for === c.for) { had.set(c); return had; } const s = cardOf(c, how); if (cards.size > 800) cards.clear(); cards.set(k, s); return s; };
  /** A design has gone: from every list of this page, and from what the browser remembers. */
  const drop = (id: string) => { for (const q of Object.values(got)) q.rows = q.rows.filter((c) => c.id !== id); if (own) own.rows = own.rows.filter((c) => c.id !== id); if (best?.id === id) best = null; for (const k of [...cards.keys()]) if (k.endsWith(` ${id}`)) cards.delete(k); paint(); };
  /** The cards that are on the page get their pictures one after the other, from the top. */
  const fillAll = () => { const run = ++filling, next = () => { if (run !== filling || !box?.isConnected) return; for (const e of box.querySelectorAll<HTMLElement>('.cm-card')) { const s = [...cards.values()].find((q) => q.el === e); if (s?.fill()) { idle(next); return; } } }; idle(next); };

  // ---- the page ----
  // Its parts are made once for each place and then only corrected, so that the focus and a question in a card outlive an answer of the service.
  let ui: { lead: HTMLElement; go: HTMLElement; top: HTMLElement; sort: HTMLElement; grid: HTMLElement; none: HTMLElement; more: HTMLElement; said: HTMLElement; wrong: HTMLElement; about: HTMLElement } | null = null, anew = 0; // anew: until then a list is asked for past every copy, because this browser has just changed it
  const TABS: [Tab, string][] = [...SORTS, ['mine', 'My designs']];
  const say = (text: string) => { said = text; ui?.said.replaceChildren(...(text ? [h('p', {}, text)] : [])); };
  /** The cards of a list, in their order. One that is there already stays where it is. */
  const lay = (ul: HTMLElement, all: HTMLElement[]) => { all.forEach((e, i) => { if (ul.children[i] !== e) ul.insertBefore(e, ul.children[i] ?? null); }); while (ul.children.length > all.length) ul.lastElementChild!.remove(); };
  const load = async (t: Tab, more = false, fresh = false) => {
    const n = ++nth; busy = true; wrong = ''; paint();
    try {
      if (t === 'mine') { const ids = mine().shared.slice(-60); own = { rows: ids.length ? (readListing(await ask<unknown>('mine', { token: key(), ids }))?.rows ?? []) : [], at: Date.now() }; praise(own.rows); }
      else { const had = more ? got[t] : undefined, l = readListing(await ask<unknown>(`community?sort=${t}&from=${had ? had.pages * PAGE : 0}`, undefined, fresh || Date.now() < anew)); if (!l) throw new Error(OFF); const seen = new Set(had?.rows.map((c) => c.id)); got[t] = { rows: [...(had?.rows ?? []), ...l.rows.filter((c) => !seen.has(c.id))], pages: (had?.pages ?? 0) + 1, more: l.more, at: Date.now() }; best = l.best; week = l.week; }
      shut = false;
    } catch (e) { const no = e as No; if (no.shut) shut = true; else wrong = no.message; }
    if (n === nth) { busy = false; paint(); }
  };
  /** What the player's own designs have earned since the page last looked, for the achievements: likes, and copies that others opened. Only what is more than before counts. */
  const praise = (rows: Card[]) => { const m = mine(), likes = rows.reduce((q, c) => q + c.likes, 0), copies = rows.reduce((q, c) => q + c.built, 0); if (likes > m.likes) tally('likesgot', likes - m.likes); if (copies > m.copies) tally('copiesgot', copies - m.copies); if (likes > m.likes || copies > m.copies) keep({ likes: Math.max(likes, m.likes), copies: Math.max(copies, m.copies) }); };
  const turn = (t: Tab) => { tab = t; say(''); const had = t === 'mine' ? own : got[t]; if (!had || Date.now() - had.at > FRESH) void load(t); else paint(); };
  const build = (into: HTMLElement) => {
    const go = h('button', { type: 'button', id: 'cm-share', className: 'main', onclick: () => share() }, shareIcon(), 'Share the motor on the bench');
    ui = { go, lead: h('div', { className: 'lead' }, h('h3', {}, 'Community'), h('p', { className: 'hint' }, 'Motors that players have designed and shared. Open a copy, change it, and share what you made of it.'), go), top: h('ul', { className: 'cm-grid cm-top' }),
      sort: h('div', { className: 'seg cm-sort', role: 'group', 'aria-label': 'Which designs, and in which order' }, ...TABS.map(([k, t]) => h('button', { type: 'button', textContent: t, 'data-tab': k, onclick: () => turn(k) }))), grid: h('ul', { className: 'cm-grid' }), none: h('p', { className: 'cm-none', role: 'status' }),
      more: h('div', { className: 'row cm-on' }, h('button', { type: 'button', onclick: () => { if (!busy && tab !== 'mine') void load(tab, true); } })), said: h('div', { role: 'status', className: 'said' }), wrong: h('div', { className: 'cm-wrong' }, h('p'), h('button', { type: 'button', textContent: 'Try again', onclick: () => void load(tab, false, true) })), about: h('p', { className: 'hint cm-about' }) };
    into.replaceChildren(ui.lead, ui.top, ui.sort, ui.grid, ui.none, ui.more, ui.said, ui.wrong, ui.about); box = into;
  };
  const paint = () => {
    if (!box?.isConnected || !ui) return; const m = mine(), list = tab === 'mine' ? own : got[tab], rows = shut ? [] : tab === 'fly' ? (list?.rows ?? []).filter((c) => !!c.for && !!flyWeek(c.for)) /* a service from before this list deals the newest instead */ : (list?.rows ?? []), top = best && tab !== 'mine' && !shut ? [shownAs(best, 'best').el] : [];
    ui.go.hidden = shut; ui.sort.hidden = shut; ui.about.hidden = shut; for (const b of ui.sort.querySelectorAll<HTMLElement>('button')) { const k = b.dataset.tab as Tab; b.setAttribute('aria-pressed', String(k === tab)); if (k === 'mine') b.textContent = `My designs${m.shared.length ? ` (${m.shared.length})` : ''}`; }
    lay(ui.top, top); ui.top.hidden = !top.length; lay(ui.grid, rows.map((c) => shownAs(c, tab === 'mine' ? 'mine' : 'list').el)); ui.grid.hidden = !rows.length; ui.grid.setAttribute('aria-busy', String(busy));
    ui.none.textContent = shut ? SOON : busy ? 'Asking the community …' : wrong ? '' : tab === 'mine' ? 'Nothing from this browser is in the community. Share is beside Save, on Design.' : tab === 'week' ? 'Nothing has been shared this week yet.' : tab === 'fly' ? 'No motor of a fly-off has been shared yet. A motor of this week’s class can be shared from Monday, when the fly-off is over, and then stands here with the height that it reaches.' : 'Nothing has been shared yet. Be the first: Share is beside Save, on Design.'; ui.none.hidden = !!rows.length || !ui.none.textContent;
    ui.more.hidden = shut || tab === 'mine' || !got[tab]?.more; ui.more.firstElementChild!.textContent = busy ? 'One moment …' : 'Show more'; ui.wrong.hidden = shut || !wrong; ui.wrong.firstElementChild!.textContent = `${wrong}${wrong === OFF && rows.length ? ' What you see may be older.' : ''}`; say(shut ? '' : said);
    ui.about.textContent = tab === 'fly' ? 'Motors of fly-offs that are over, the last week first. The height on each card is worked out on your device, as its week would have flown it. A motor of the class that still runs is shared from Monday: nobody is given one that can still be entered.' : tab === 'mine' ? `Only this browser can withdraw what it has shared: the service knows it by a random key, and by nothing else.${kept ? '' : ' This browser window keeps nothing, so the key is lost when the page is closed.'}` : 'The pictures and the numbers are worked out on your device, from the design itself: nobody can post a motor that claims more than it does. The design of the week is the most liked of those that were shared from Monday to Sunday (UTC).';
    for (const [k, q] of cards) if (cards.size > 600 && !q.el.isConnected) cards.delete(k); fillAll();
  };
  /** The tab, in a place of the company window. It asks again when what it has is older than half a minute, and now and then how the player's own designs fare. */
  const page = (into: HTMLElement) => {
    build(into); const had = tab === 'mine' ? own : got[tab]; paint(); if (!busy && (!had || Date.now() - had.at > FRESH)) void load(tab);
    if (tab !== 'mine' && mine().shared.length && (!own || Date.now() - own.at > 10 * FRESH)) void ask<unknown>('mine', { token: key(), ids: mine().shared.slice(-60) }).then((a) => { const l = readListing(a); if (l) { own = { rows: l.rows, at: Date.now() }; praise(l.rows); } }, () => { /* it is asked again with the page of the player's own designs */ });
  };

  // ---- sharing a motor ----
  let win: ReturnType<typeof makeWindow> | null = null, typed: { d: MotorDesign; name: string } | null = null;
  const share = () => {
    if (!on) return; if (!win) { document.body.append(h('dialog', { id: 'share', className: 'win' })); win = makeWindow('share', 'Share this motor'); } const w = win, b = hooks.bench(), d = b.d, co = hooks.company(), named = !!co.name, purpose = purposeFor(b.codes, d, Date.now()), waits = heldUntil(b.codes, Date.now()) > 0 ? HELD_SAYS : waitsUntil(purpose, Date.now()) ? FLY_HELD_SAYS : '', held = !!waits; let sending = false; // a motor for a contract or a fly-off of the running week waits until Monday // held: its contract still counts for the table of this week
    const input = h('input', { type: 'text', id: 'cm-name', className: 'words', maxLength: MOST_NAME, autocomplete: 'off', spellcheck: false, placeholder: 'Such as Kestrel 2', value: typed?.d === d ? typed.name : cleanName(d.name ?? '', MOST_NAME) }), status = h('p', { className: 'cm-says', role: 'status' });
    input.oninput = () => { typed = { d, name: input.value }; }; const draft = cardOf({ id: 'draft0', name: cleanName(input.value, MOST_NAME) || 'Your motor', company: co.name || 'Your company', mark: co.mark, code: codeOf(d), likes: 0, built: 0, at: 0, ...(purpose ? { for: purpose } : {}) }, 'draft');
    const go = h('button', { type: 'submit', className: 'main', ...(named && !held ? {} : { 'aria-disabled': 'true' }) }, shareIcon(), 'Share'), done = (id: string, name: string) => {
      typed = null; keep({ shared: withId(mine().shared, id) }); tally('shared'); if (purpose) tally('shared-answer'); cue('shared'); anew = Date.now() + FRESH + 5000; for (const t of Object.keys(got) as Sort[]) delete got[t]; own = null; tab = 'new'; if (box?.isConnected) void load(tab); const see = h('button', { type: 'button', className: 'main', textContent: 'See it in the community', onclick: () => { w.close(); hooks.show(); } });
      w.body.replaceChildren(h('div', { className: 'cm-share' }, h('p', { className: 'cm-done', role: 'status' }, h('b', {}, 'Shared. '), bdi(name), ' is in the community now, under the name of ', bdi(co.name), '.'), h('p', { className: 'hint' }, 'You can take it back at any time: Community, My designs.'), h('div', { className: 'row' }, h('button', { type: 'button', textContent: 'Close', onclick: () => w.close() }), forChat({ name, company: co.name, d }), see))); see.focus();
    };
    const send = async () => {
      const name = cleanName(input.value, MOST_NAME); if (sending) return; if (held) { status.textContent = waits; return; } if (!named) { status.textContent = 'Your company needs a name first.'; return; } if (!name) { status.textContent = 'Give the motor a name first.'; input.focus(); return; }
      sending = true; go.setAttribute('aria-busy', 'true'); status.textContent = 'Sending …';
      try { const a = await ask<{ id: string }>('share', shareBody(key(), name, co, d, b.after, hooks.table(), purpose)); done(String(a.id), name); } catch (e) { const no = e as No; status.textContent = no.shut ? `${SOON} Your motor stays on the bench.` : no.message === OFF ? `${OFF} Nothing was sent. Your motor stays on the bench.` : no.message; } finally { sending = false; go.removeAttribute('aria-busy'); }
    };
    w.body.replaceChildren(h('form', { className: 'cm-share', onsubmit: (e: Event) => { e.preventDefault(); void send(); } },
      h('ul', { className: 'cm-grid cm-one' }, draft.el),
      h('label', { className: 'cm-field', htmlFor: 'cm-name' }, h('span', {}, 'Name of the motor'), input, h('small', {}, `At most ${MOST_NAME} characters. Everyone can read it.`)),
      h('div', { className: 'cm-field' }, h('span', {}, 'Shared by'), named ? h('span', { className: 'cm-by' }, hooks.mark(co.mark, 26), bdi(co.name)) : h('span', { className: 'cm-by cm-unnamed' }, 'Your company has no name yet'), h('button', { type: 'button', className: named ? '' : 'main', textContent: named ? 'Name and logo' : 'Name your company', onclick: () => hooks.found(() => { if (w.box.open) share(); }) })),
      ...(b.after ? [h('p', { className: 'cm-after' }, 'Built on ', bdi(b.after.name), ' by ', bdi(b.after.company), '. The card will say so.')] : []), ...(held ? [h('p', { className: 'cm-care', id: 'cm-wait' }, waits)] : []),
      h('p', { className: 'cm-sent' }, h('b', {}, 'What is sent: '), `the design, its name, ${purpose ? (flyWeek(purpose) ? 'the fly-off that it is for, ' : `that it is for contract ${purpose}, `) : ''}and the name and the logo of your company. Everyone can see these, and open a copy. A random key of this browser goes with them, so that only you can withdraw the motor. Nothing else.`), status,
      h('div', { className: 'row' }, h('button', { type: 'button', textContent: 'Cancel', onclick: () => w.close() }), go)));
    input.addEventListener('input', () => { const e = draft.el.querySelector('.cm-name bdi'); if (e) e.textContent = cleanName(input.value, MOST_NAME) || 'Your motor'; }); w.open(); idle(() => draft.fill()); if (named && !held) { input.focus(); input.select(); }
  };
  return { on, page, share };
}
