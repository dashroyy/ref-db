// The contract board: the order of the day, three offers, the demonstration and a box for a code; the campaign (campaign.ts); and the career of the player.
// Each order is a card. An order takes a moment to make, so the card shows at once what is known, and the rest when it is ready.
//
//   makeOrders()            makes orders beside the page, and keeps them: ask(level, seed, then). There is one for the whole page
//   makeBoard(hooks)        the window: open(tab), and the career: career(), keep(done)
//   medal, bidTable         the small drawings, also for the card in the panel (panel.ts) and for the debrief (rack.ts)

import { CONTRACT, type Bid, type Order } from '../lib/game/contract.ts';
import { BRIEFS, CUSTOMERS, briefOf, codeFor, dailyOf, expertOf, keepDraft, offersOf, orderSteps, readCode, type CustomerKey, type Level } from '../lib/game/orders.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { MEDALS, NAMES, RULES, STRICT_CARD, STRICT_RULES, sayLine, type Medal } from '../lib/game/score.ts';
import { compare } from '../lib/game/score.ts';
import { scoreNow } from '../lib/game/figureof.ts';
import { CAMPAIGN_KEY, campaignOf, withCampaign } from '../lib/game/campaign.ts';
import { knownTo, milestonesOf } from '../lib/game/next.ts';
import { CAREER_KEY, RANKS, dayOf, holds, linkTo, rankOf, readCareer, record, sayBest, streakOn, type Career, type Done, type Sent } from '../lib/game/career.ts';
import { aboutOf, tidyCode } from '../lib/game/desk.ts';
import { MISSIONS, SPECIALS, missionOf, specialOf } from '../lib/game/missions.ts';
import { campaignPage, letterOf } from './campaign.ts';
import { WEIGHED } from '../lib/game/begin.ts';
import { sayTally } from '../lib/game/cause.ts';
import { tally } from './causecard.ts';
import { dayLine } from './daycard.ts';
import { h, svg } from './dom.ts';
import { makeWindow } from './report.ts';
import { firm, type FirmHooks, type FirmTab } from './company.ts';
import { awardsSection } from './awards.ts';
import { badge, letterhead } from './brand.ts';
import { logo } from './logo.ts';
import { makeLeague, member } from './league.ts';
import { makePresent } from './online.ts';
import type { Guest } from './past.ts';
import { SERVICE } from '../data/league.ts';
import { readMark } from '../lib/game/company.ts';
import { countOf, mustsOf, paysOf, whoOf, winsBox } from './letter.ts';
import { makeShopfloor, type FloorHooks } from './shopfloor.ts';

// ---- small drawings ----
const DISC: Record<Medal, [string, string, string]> = { bronze: ['#c4824f', '#8d5630', '#f3cdaa'], silver: ['#b9c6cd', '#7f8f99', '#f5fafc'], gold: ['#e3b341', '#a3761a', '#fff0be'], platinum: ['#a9dfe6', '#5f9fae', '#f2feff'] };
/** A medal on its ribbon. Null is an empty place for one. */
export function medal(key: Medal | null, size = 48) {
  const [face, edge, light] = key ? DISC[key] : ['none', '#8a8d90', '#8a8d90'], star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 4.6 : 10.6, a = (i * Math.PI) / 5; return `${(24 + r * Math.sin(a)).toFixed(1)},${(39 - r * Math.cos(a)).toFixed(1)}`; }).join(' ');
  const s = svg('svg', { viewBox: '0 0 48 60', style: `width: ${size / 10}rem; height: ${size / 8}rem`, class: 'medal', 'aria-hidden': 'true' }, ...(key ? [svg('path', { d: 'M12 2h10l5 17-8 5zM36 2H26l-5 17 8 5z', fill: '#a2392a' }), svg('path', { d: 'M15.500 2h3l5.600 19-2.500 1.500zM32.500 2h-3l-5.600 19 2.500 1.500z', fill: '#e9e4da' })] : []),
    svg('circle', { cx: 24, cy: 39, r: 18, fill: face, stroke: edge, 'stroke-width': 2, ...(key ? {} : { 'stroke-dasharray': '4 3' }) }), ...(key ? [svg('circle', { cx: 24, cy: 39, r: 14, fill: 'none', stroke: light, 'stroke-width': 1, opacity: 0.8 }), svg('polygon', { points: star, fill: light })] : [])); return s;
}
export const nameOf = (m: Medal) => MEDALS.find((q) => q.key === m)!.name;

/** The four things that win the job: how much each counts, and what the rival has. With `yours` the player's own motor stands above that of the rival. */
export function bidTable(o: Pick<Order, 'weights' | 'rival'>, yours?: Pick<Bid, 'mass' | 'cost' | 'days' | 'lost'> | null, before = false) { // before: that of the design as it was checked last
  const say = (b: Pick<Bid, 'mass' | 'cost' | 'days' | 'lost'>) => [sayLine('mass', b.mass), sayLine('cost', b.cost), sayLine('days', b.days), sayLine('reliability', b.lost).replace(' lost', '').replace('fewer than ', '< ')], w = o.weights, KEYS = ['mass', 'cost', 'days', 'reliability'] as const, rival = say(o.rival), mine = yours ? say(yours) : null, better = yours ? [yours.mass < 0.999 * o.rival.mass, yours.cost < 0.999 * o.rival.cost, yours.days < 0.999 * o.rival.days, yours.lost < 0.999 * o.rival.lost] : [], top = Math.max(...KEYS.map((k) => w[k]));
  const now = (lit: string) => JSON.stringify(yours ? scoreNow(compare(o as Order, yours), null, lit) : { rows: [], lit }), head = (k: (typeof KEYS)[number]) => h('th', { scope: 'col', 'data-word': `${NAMES[k]} counts ${w[k]}%`, 'data-say': WEIGHED[k], 'data-fig': 'score', 'data-now': now(k) }, NAMES[k]);
  return h('table', { className: 'bid' }, h('tr', {}, h('th', {}, h('span', { className: 'sr' }, 'What wins the job')), ...KEYS.map(head)), h('tr', { className: 'counts' }, h('th', { scope: 'row' }, 'Counts'), ...KEYS.map((k) => h('td', { className: w[k] === top ? 'most' : '' }, `${w[k]}%`))),
    ...(mine ? [h('tr', { className: before ? 'before' : 'mine' }, h('th', { scope: 'row' }, ...(before ? ['Before'] : firm().tag())), ...mine.map((t, i) => h('td', { className: better[i] && !before ? 'ok' : '' }, t)))] : []), h('tr', {}, h('th', { scope: 'row' }, 'Rival'), ...rival.map((t) => h('td', {}, t))));
}
/** The rules of the score, as a list. */
export const rulesList = () => h('ol', { className: 'rules' }, ...RULES.map((r) => h('li', {}, r)));
/** What is stricter at level 4, under the rules: its own short list, so that the six rules stay the six that count everywhere. */
export const strictList = () => h('div', { className: 'rules-expert' }, h('h4', {}, 'Level 4, for experts'), h('ul', { className: 'rules' }, ...STRICT_RULES.map((r) => h('li', {}, r))));

// ---- making orders ----
type Then = (o: Order) => void;
/** Orders by their code. Each is made once, one after the other: beside the page, or in small steps on it where that cannot be. `draws`: the number of the draw that made each. */
let maker: ReturnType<typeof startOrders> | null = null; export const makeOrders = () => (maker ??= startOrders());
function startOrders() {
  const known = new Map<string, Order>([CONTRACT, ...MISSIONS.map((m) => m.order), ...SPECIALS.map((s) => s.order)].map((o) => [o.code, o])), draws = new Map<string, number>(), waits = new Map<string, { then: Then; stay: boolean }[]>(), queue: { level: Level; seed: number }[] = []; let busy = false, worker: Worker | null | undefined;
  const done = (o: Order, n: number) => { known.set(o.code, o); draws.set(o.code, n); busy = false; const all = waits.get(o.code) ?? []; waits.delete(o.code); for (const w of all) w.then(o); next(); };
  const here = (q: { level: Level; seed: number }) => { const steps = orderSteps(q.level, q.seed); let n = 1; const step = () => { const s = steps.next(); if (s.done) done(s.value, n); else { n = s.value + 1; setTimeout(step, 20); } }; setTimeout(step, 20); };
  const next = () => {
    if (busy) return; const q = queue.shift(); if (!q) return; if (known.has(codeFor(q.level, q.seed))) return next(); busy = true;
    if (worker === undefined) try { worker = new Worker(new URL('./orders.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e: MessageEvent<{ o: Order; n: number } | { code: string; d: MotorDesign }>) => { const v = e.data; if ('o' in v) return done(v.o, v.n); const o = known.get(v.code); if (o) keepDraft(o, v.d); /* the first draft comes after it */ }; } catch { worker = null; }
    if (!worker) return here(q); worker.onerror = () => { worker!.terminate(); worker = null; here(q); }; worker.postMessage(q);
  };
  return {
    known, draws, keep: (o: Order, n = 0) => { known.set(o.code, o); if (n) draws.set(o.code, n); },
    /** `first`: before all others that still wait. `stay`: whoever asks still waits when the board is closed. */
    ask(level: Level, seed: number, then: Then, first = false, stay = false) {
      const code = codeFor(level, seed), o = known.get(code); if (o) return then(o); const w = waits.get(code); if (w) w.push({ then, stay }); else { waits.set(code, [{ then, stay }]); queue[first ? 'unshift' : 'push']({ level, seed }); } next();
    },
    /** The board waits for these no more. One that is being made is still kept. */
    drop() { for (const [code, w] of waits) waits.set(code, w.filter((q) => q.stay)); for (const q of queue.splice(0)) { const code = codeFor(q.level, q.seed); if (waits.get(code)?.length) queue.push(q); else waits.delete(code); } },
  };
}

// ---- the board ----
export type BoardTab = 'contracts' | 'campaign' | 'career' | 'online' | 'workshop' | 'community' | FirmTab;
/** `take` puts an order on the bench. `has`: is there a design of the player for this code? `site`: where the pages of the site begin. */
export interface BoardHooks { site: string; orders: ReturnType<typeof makeOrders>; now(): Order; take(o: Order): void; has(code: string): boolean; codes(): string[]; bench: FirmHooks['bench']; /** The motor on the bench, for the page of the workshop. */ motor: FloorHooks['motor']; /** The motor of another company, from a week that is over: at the range, or on the player's own bench. */ watch(g: Guest): void; copy(g: Guest): void; /** The drawing board with the thrust curve of this day. */ curve(date: string): void;
  /** The line about duels by link (duel.ts). */ duel(): Node[];
  /** The page of the motors that players share (community.ts), drawn into a place of this window. */ community?(into: HTMLElement): void;
  /** The weekly fly-off (flyoff.ts): its card for the contracts, and its finals for the career. */ flyoff?: { card(): HTMLElement; career(): HTMLElement } }
const MOST_MILES = 8, OFFERS = 'refdb-motor-offers', TABS: [BoardTab, string][] = [['contracts', 'Contracts'], ['campaign', 'Campaign'], ['career', 'Career'], ['accounts', 'Accounts'], ['workshop', 'Workshop'], ['week', 'This week'], ...(SERVICE ? [['online', 'Online now'] as [BoardTab, string]] : [])], blank = (w: number) => { const s = h('span', { className: 'blank' }); s.style.width = `${w / 10}rem`; return s; };
const dateOf = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
if (SERVICE) TABS.splice(6, 0, ['community', 'Community']); // beside the weekly table: what players share with each other. Without a service there is no such page

export function makeBoard(hooks: BoardHooks) {
  const win = makeWindow('board', 'Contracts'); let tab: BoardTab = 'contracts', timer = 0, day = dayOf(), typed: { level: Level; seed: number } | null = null;
  // the career is read again before each change, because another tab may have changed it too
  // the campaign has a second copy, because a page from before it, still open in another tab, drops its results when it writes
  let mem = readCareer(null), kept = true; const career = (): Career => { try { if (kept) mem = withCampaign(readCareer(localStorage.getItem(CAREER_KEY)), readCareer(localStorage.getItem(CAMPAIGN_KEY))); } catch { kept = false; } return mem; };
  const keep = (r: Done | Sent) => { mem = record(career(), r); try { localStorage.setItem(CAREER_KEY, JSON.stringify(mem)); if (missionOf(r.code)) localStorage.setItem(CAMPAIGN_KEY, JSON.stringify(campaignOf(mem))); kept = true; } catch { kept = false; /* private window: the career lives as long as the page */ } return mem; };
  let offers = (() => { try { const n = Number(localStorage.getItem(OFFERS)); return Number.isInteger(n) && n > 0 && n < 2 ** 31 ? n : 0; } catch { return 0; } })(); const newOffers = () => { offers = 1 + Math.floor(Math.random() * (2 ** 31 - 2)); try { localStorage.setItem(OFFERS, String(offers)); } catch { /* private window */ } }; if (!offers) newOffers();

  const take = (o: Order) => { win.close(); hooks.take(o); };
  firm().wire({ career, orders: hooks.orders, codes: hooks.codes, kept: () => kept, bench: hooks.bench });
  /** The table that all companies share. It stands on the page "This week", if there is a service for it. */
  const league = makeLeague({ service: SERVICE, company: () => ({ name: firm().name, mark: firm().company?.mark }), found: (then) => firm().edit(then), mark: (v, size) => logo(readMark(v), size), take: (s, done) => hooks.orders.ask(s.level, s.seed, (o) => { done(); if (win.box.open) take(o); }, true), best: (code) => career().done.find((d) => d.code === code && holds(d))?.total ?? null, watch: (g) => { win.close(); hooks.watch(g); }, bench: (g) => { win.close(); hooks.copy(g); } });
  /** Which companies of that table have the game open now. */
  const present = makePresent({ service: SERVICE, own: () => member().tag, mark: (v, size) => logo(readMark(v), size), join: () => turn('week') });
  /** The machines of the company, on a floor plan (shopfloor.ts). */
  const floor = makeShopfloor({ career, motor: hooks.motor, counts: () => { turn('contracts'); const q = dailyOf(day), box = win.body.querySelector<HTMLElement>(`.deal[data-code='${codeFor(q.level, q.seed)}']`), go = box?.querySelector<HTMLElement>('button:not(:disabled)'); if (!box) return; box.scrollIntoView({ block: 'nearest' }); box.previousElementSibling?.scrollIntoView({ block: 'nearest' }); /* its heading too; 'start' would move the window itself */ if (!go) box.tabIndex = -1; (go ?? box).focus({ preventScroll: true }); } });
  /** The card of an order. What the code tells stands there at once; the rest follows. An order of the campaign brings its whole letter. */
  const deal = (q: { level: Level; seed: number }, kind: 'wide' | 'offer', over = '', first = false) => {
    const code = codeFor(q.level, q.seed), B = BRIEFS[briefOf(q.level, q.seed)], box = h('article', { className: `deal sheet ${kind}`, 'data-code': code, 'aria-busy': 'true' }), done = career().done.find((r) => r.code === code && holds(r)) ?? career().done.find((r) => r.code === code), mission = missionOf(code), small = kind === 'offer';
    const fill = (o: Order | null) => {
      const now = hooks.now().code === code, has = hooks.has(code);
      const go = h('button', { type: 'button', className: kind === 'wide' ? 'main' : '', textContent: !o ? 'Being drawn up…' : now ? 'Go on with it' : has ? 'Go back to it' : 'Take it', disabled: !o, 'aria-label': o ? `${now ? 'Go on with' : has ? 'Go back to' : 'Take'} the contract: ${o.title}` : 'Being drawn up', onclick: () => o && take(o) });
      box.replaceChildren(h('div', { className: 'num' }, h('span', {}, `Contract ${code}`), h('span', {}, ...(mission || specialOf(code) ? [] : [h('span', { className: 'pips', 'aria-hidden': 'true' }, ...[1, 2, 3, 4].map((n) => h('i', { className: n <= q.level ? 'on' : '' })))]), q.level === 4 ? 'Level 4 · for experts' : q.level ? `Level ${q.level}` : mission ? 'Campaign' : specialOf(code) ? 'Special' : 'First contract')),
        h('div', { className: 'who' }, ...(over ? [h('p', { className: 'over' }, over)] : []), h('div', { className: 'top' }, letterhead(B.customer, small ? 30 : 38), h('h3', {}, o ? o.title : blank(170)), ...((t) => (t ? [h('small', {}, `${CUSTOMERS[B.customer].name} ${t}`)] : []))(knownTo(career(), B.customer))), h('p', { className: 'level' }, aboutOf(q.level, q.seed)), ...(q.level === 4 ? [h('p', { className: 'expert', 'data-k': 'expert' }, STRICT_CARD)] : []), ...(o ? [whoOf(o), ...mustsOf(o, small), ...(small ? [] : [countOf(o)])] : [h('p', { className: 'whofor' }, blank(210)), ...[180, 230, 200, 215, 190].map((w) => h('p', { className: 'whofor' }, blank(w)))])),
        h('div', { className: 'end' }, ...(o ? [winsBox(o, small)] : []), o ? bidTable(o) : bidTable({ weights: q.level ? B.weights : CONTRACT.weights, rival: { ...CONTRACT.rival, mass: NaN, cost: NaN, days: NaN, lost: NaN } }), h('dl', { className: 'figures' }, h('div', {}, h('dt', {}, 'You are paid'), h('dd', {}, o ? paysOf(o) : blank(90))), ...(small ? [h('div', {}, h('dt', {}, 'Motors'), h('dd', {}, o ? String(o.qty) : blank(30)))] : [])), ...(mission ? letterOf(mission, hooks.site, !now && !has, !!done) : [])),
        h('div', { className: 'row' }, ...(done ? [h('p', { className: 'best' }, medal(done.medal, 20), sayBest(done))] : []), go));
      box.setAttribute('aria-busy', String(!o));
    };
    fill(hooks.orders.known.get(code) ?? null); if (!hooks.orders.known.has(code)) hooks.orders.ask(q.level, q.seed, (o) => { const was = box.contains(document.activeElement); fill(o); if (was) box.querySelector('button')?.focus({ preventScroll: true }); }, first); return box;
  };
  const left = () => { const m = Math.max(1, Math.ceil((864e5 - (Date.now() % 864e5)) / 6e4)), H = Math.floor(m / 60); return `${H ? `${H} h ` : ''}${m % 60} min left. A new one comes at 00:00 UTC.`; };

  const contracts = () => {
    const daily = dailyOf(day), won = career().done.some((r) => r.daily === day), clock = h('span', { id: 'board-clock' }, left()), said = h('p', { className: 'hint', role: 'status' }), spot = h('div', {}), box = h('input', { type: 'text', id: 'board-code', autocomplete: 'off', placeholder: '2-0k3f9', spellcheck: false });
    const show = () => { const c = readCode(box.value); if (!c) { typed = null; spot.replaceChildren(); said.className = 'hint bad'; said.textContent = box.value.trim() ? 'That is no contract code. One looks like 2-0k3f9 or c-3, and a link ends with it.' : 'Type a code, or paste a link.'; box.focus(); return; } typed = c; said.className = 'hint'; said.textContent = ''; spot.replaceChildren(deal(c, 'wide', '', true)); spot.scrollIntoView({ block: 'nearest' }); hooks.orders.ask(c.level, c.seed, () => setTimeout(() => spot.scrollIntoView({ block: 'nearest' })), true); /* the card grows when the order is ready */ };
    const first = [h('div', { className: 'lead' }, h('h3', {}, 'Start here'), h('p', { className: 'hint' }, 'The first contract is the same for everyone, and it is an easy one.')), deal({ level: 0, seed: CONTRACT.seed }, 'wide')]; // on top until a first contract is delivered
    win.body.replaceChildren(
      h('p', {}, 'Each contract says what motor a customer needs. Design one that does all of it. Then do better than the rival, another company that wants the same job, on weight, cost, delivery and failures. The percentages say how much each of the four counts. New here? ', h('button', { type: 'button', className: 'textual', textContent: 'Begin with the campaign', onclick: () => turn('campaign') }), ', or read ', h('button', { type: 'button', className: 'textual', textContent: 'how you win a job', onclick: () => win.body.scrollBy({ top: win.body.querySelector('#board-rules')!.getBoundingClientRect().top - win.body.getBoundingClientRect().top - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) /* not scrollIntoView, which would move the window itself */ })),
      ...(career().done.length ? [] : first), ...(hooks.flyoff ? [hooks.flyoff.card()] : []), // the competition of the week: one card, larger than the others
      h('div', { className: 'lead' }, h('h3', {}, 'Contract of the day'), h('p', { className: 'hint' }, won ? 'Delivered. ' : '', clock)), deal(daily, 'wide', '', true),
      ...dayLine(day, () => { win.close(); hooks.curve(day); }),
      ...hooks.duel(),
      h('div', { className: 'lead' }, h('h3', {}, 'Offers'), h('button', { type: 'button', textContent: 'Other offers', id: 'board-other', onclick: () => { newOffers(); hooks.orders.drop(); contracts(); win.body.querySelector<HTMLElement>('#board-other')?.focus({ preventScroll: true }); } })), h('div', { className: 'deals' }, ...offersOf(offers).map((q) => deal(q, 'offer'))),
      h('div', { className: 'lead', id: 'board-expert' }, h('h3', {}, 'For experts'), h('p', { className: 'hint' }, 'One offer at level 4. It changes with the other offers.')), deal(expertOf(offers), 'wide'), // the fourth offer, on a card of its own under the three
      // written by hand like the campaign, and no part of it: the place to try a case that is printed or deposited, and to learn when not to
      h('div', { className: 'lead' }, h('h3', {}, 'Special contracts'), h('p', { className: 'hint' }, 'When is it worth it to 3D-print a case? Each of the three gives another answer.')), h('div', { className: 'deals', id: 'board-specials' }, ...SPECIALS.map((s) => deal({ level: 0, seed: s.order.seed }, 'offer'))),
      ...(career().done.length ? first : []),
      h('div', { className: 'lead' }, h('h3', {}, 'Open a contract by its code')), h('form', { className: 'save', onsubmit: (e: Event) => { e.preventDefault(); show(); } }, h('label', { htmlFor: 'board-code' }, 'Code or link'), box, h('button', { type: 'submit' }, 'Open')), said, spot,
      h('div', { className: 'lead', id: 'board-rules' }, h('h3', {}, 'How you win a job')), rulesList(), strictList(), h('p', { className: 'hint' }, 'Customers and rivals are invented. Costs, days and points are game values.'));
    if (typed) { box.value = codeFor(typed.level, typed.seed); spot.replaceChildren(deal(typed, 'wide', '', true)); }
  };

  const kindOf = (d: Done) => { const m = missionOf(d.code); return d.level ? `Level ${d.level}` : m ? `Campaign, ${m.name}` : specialOf(d.code) ? 'Special contract' : 'First contract'; };
  /** The career told again: what was new for the company, and when. */
  const milestones = (c: Career) => { const all = milestonesOf(c); return all.length ? [h('h3', {}, 'Milestones'), h('ul', { className: 'miles' }, ...all.slice(0, MOST_MILES).map(({ when, m }) => h('li', {}, h('span', { className: 'n' }, dateOf(when)), h('b', {}, m.head.replace(/\.$/, '')), h('small', {}, m.text))))] : []; };
  const careerPage = () => {
    const c = career(), r = rankOf(c), n = streakOn(c), top = RANKS[r.index].from, bar = h('i'); bar.style.width = `${r.next ? (100 * (r.count - top)) / (r.next.from - top) : 100}%`; const all = [...c.done].sort((a, b) => (a.when < b.when ? 1 : -1)), days = (k: number) => `${k} ${k === 1 ? 'day' : 'days'}`;
    const again = (d: Done) => h('button', { type: 'button', textContent: hooks.now().code === d.code ? 'Go on' : 'Again', 'aria-label': `Again: ${d.title}`, onclick: (e: Event) => { const b = e.currentTarget as HTMLButtonElement, q = readCode(d.code); if (!q) return; b.textContent = 'Wait…'; hooks.orders.ask(q.level, q.seed, (o) => { if (win.box.open && b.isConnected) take(o); }, true); } });
    const copy = (d: Done) => h('button', { type: 'button', className: 'quiet', textContent: 'Copy link', 'aria-label': `Copy a link to: ${d.title}`, onclick: async (e: Event) => { const b = e.currentTarget as HTMLElement; try { await navigator.clipboard.writeText(linkTo(d.code)); b.textContent = 'Copied'; } catch { prompt('Copy this link', linkTo(d.code)); } setTimeout(() => (b.textContent = 'Copy link'), 2500); } });
    win.body.replaceChildren(
      h('section', { className: 'rank sheet' }, h('div', {}, h('small', {}, 'Your rank'), h('b', {}, r.name), h('div', { className: 'meter', role: 'img', 'aria-label': r.next ? `${r.count} of ${r.next.from} contracts at silver or better` : 'The highest rank' }, bar), h('p', { className: 'hint' }, r.next ? `${r.next.left} more ${r.next.left === 1 ? 'contract' : 'contracts'} at silver or better for the rank of ${r.next.name.toLowerCase()}.` : 'There is no higher rank.')),
        h('ul', { className: 'medals' }, ...[...MEDALS].reverse().map((m) => { const k = c.done.filter((d) => d.medal === m.key).length; return h('li', { className: k ? '' : 'none' }, medal(k ? m.key : null, 40), h('b', { className: 'n' }, String(k)), h('small', {}, m.name)); })),
        h('div', {}, h('small', {}, 'Contracts of the day, in a row'), h('b', {}, days(n)), h('p', { className: 'hint' }, `${c.streak.best > n ? `Your best is ${days(c.streak.best)}. ` : ''}It counts when the batch is accepted on the day of the contract (UTC).`))),
      ...(tally().named ? [h('p', { className: 'causes-of' }, h('b', {}, sayTally(tally())), ' of motors that were lost, before the report told them. It brings no points, only practice.')] : []),
      awardsSection(), ...milestones(c), ...(hooks.flyoff ? [hooks.flyoff.career()] : []), h('h3', {}, 'Finished contracts'), all.length ? h('ul', { className: 'finished' }, ...all.map((d) => h('li', {}, medal(d.medal, 28), h('div', {}, h('b', {}, d.title), h('small', { className: 'for' }, badge(d.customer, 18), `${CUSTOMERS[d.customer as CustomerKey]?.name ?? 'Customer'}. ${kindOf(d)}, ${dateOf(d.when)}${d.daily ? ', contract of the day' : ''}`)), h('span', {}, h('b', { className: 'n' }, String(d.total)), h('small', {}, nameOf(d.medal))), h('div', { className: 'acts' }, again(d), copy(d))))) : h('p', { className: 'hint' }, 'None yet. When a customer accepts a batch, its contract stands here with your best score.'),
      h('p', { className: 'hint' }, kept ? 'The career is kept in this browser only.' : 'This browser window keeps nothing, so the career ends when the page is closed.'));
  };
  const rows = new Set<string>(), campaign = () => campaignPage(win.body, { career: career(), now: hooks.now().code, open: rows, has: hooks.has, paper: (m) => deal({ level: 0, seed: m.order.seed }, 'wide') });
  const turn = (k: BoardTab) => { tab = k; if (k === 'week') league.now(); paint(); win.body.scrollTop = 0; (win.top.querySelector('[aria-pressed=true]') as HTMLElement | null)?.focus(); };
  const paint = () => {
    firm().head(win.box, 'Contracts'); win.top.replaceChildren(h('div', { className: 'seg', role: 'group', 'aria-label': 'Pages' }, ...TABS.map(([k, t]) => h('button', { type: 'button', textContent: t, 'aria-pressed': String(k === tab), onclick: () => turn(k) })))); if (tab === 'contracts') contracts(); else if (tab === 'campaign') campaign(); else if (tab === 'career') careerPage(); else if (tab === 'workshop') { const s = h('section', { id: 'workshop' }); win.body.replaceChildren(s); floor.paint(s); } else if (tab === 'online') { const s = h('section', { id: 'online' }); win.body.replaceChildren(s); present.show(s); } else if (tab === 'community') { const s = h('section', { id: 'community' }); win.body.replaceChildren(s); hooks.community?.(s); } else firm().page(tab, win.body); if (tab === 'week') league.show(document.getElementById('league')!);
  };
  const tick = () => { const now = dayOf(), c = document.getElementById('board-clock'); if (now !== day) { day = now; if (tab === 'contracts' || tab === 'week') paint(); } else if (c && c.textContent !== left()) c.textContent = left(); };
  win.box.addEventListener('close', () => { clearInterval(timer); hooks.orders.drop(); }); firm().on(() => { if (win.box.open) paint(); void league.renamed(); });
  addEventListener('storage', (e) => { if ((e.key === CAREER_KEY || e.key === CAMPAIGN_KEY) && win.box.open) paint(); });
  return {
    /** While an order of the campaign is on the bench, the window opens at the campaign. `at`: the order whose card gets the focus. While it is still being drawn up the card itself has it, and then its button. */
    open(to: BoardTab = missionOf(hooks.now().code) ? 'campaign' : 'contracts', at = '') { tab = to; day = dayOf(); typed = null; rows.clear(); paint(); win.open(); if (tab === 'campaign') win.body.querySelector('.stage[open]')?.scrollIntoView({ block: 'nearest' }); clearInterval(timer); timer = window.setInterval(tick, 5000); firm().first(() => { const box = at ? win.body.querySelector<HTMLElement>(`.deal[data-code='${at}']`) : null, go = (box ?? win.body).querySelector<HTMLElement>(box ? 'button:not(:disabled)' : '.deal button:not(:disabled)'); if (box && !go) box.tabIndex = -1; (go ?? box)?.focus({ preventScroll: !box }); }); },
    /** The page from which a motor came to the range. */ visit(g: Guest) { this.open('week'); league.visit(g); },
    close: win.close, career, keep, /** Sends a delivered motor to the weekly table. The words for the debrief, or null. */ league: league.deliver,
    /** The date of the daily contract that a code is, if it is that of today or, just after midnight, of yesterday. */
    dailyDate(code: string) { for (const t of [Date.now(), Date.now() - 864e5]) { const d = dayOf(t), q = dailyOf(d); if (codeFor(q.level, q.seed) === tidyCode(code)) return d; } return undefined; },
  };
}
