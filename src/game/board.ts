// The contract board, a window of four pages. Contracts: each order is a row that opens to its card in place, with today's on top, then three offers, and the rest under "More" until three contracts are
// delivered. Campaign (campaign.ts). Company: where the player stands (rank, money, medals, the next goal), and under it the parts that were pages once: Career, Achievements, Accounts, Workshop, This week.
// Community: what players share, and a line that says who is online. The offer at level 4, for experts, is the fourth row under Offers. An order takes a moment to make, so its row and its card show at once what is known, and the rest when it is ready.
//
//   makeOrders()            makes orders beside the page, and keeps them: ask(level, seed, then). There is one for the whole page
//   makeBoard(hooks)        the window: open(to), where `to` may still be one of the older names (lib/game/home.ts says where each leads), and the career: career(), keep(done)
//   medal, bidTable         the small drawings, also for the card in the panel (panel.ts) and for the debrief (rack.ts)

import { ASK_COPY, KEPT_SAYS } from '../lib/game/schools.ts';
import { CONTRACT, type Bid, type Order } from '../lib/game/contract.ts';
import { BRIEFS, CUSTOMERS, briefOf, codeFor, dailyOf, expertOf, keepDraft, offersOf, orderSteps, readCode, titleFor, type CustomerKey, type Level } from '../lib/game/orders.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { MEDALS, NAMES, RULES, STRICT_RULES, sayLine, type Medal } from '../lib/game/score.ts';
import { compare } from '../lib/game/score.ts';
import { scoreNow } from '../lib/game/figureof.ts';
import { CAMPAIGN_KEY, campaignOf, withCampaign } from '../lib/game/campaign.ts';
import { knownTo, milestonesOf } from '../lib/game/next.ts';
import { fitOf } from '../lib/game/terms.ts';
import { ENDED_KEY as ENDED } from '../lib/game/bankruptcy.ts';
import { rankGift } from '../lib/game/gifts.ts';
import { OFFERS_KEY, dealAgain, dealSays, dealtNow, dealtText, mayDeal, readDealt, type Dealt } from '../lib/game/offered.ts';
import { CAREER_KEY, RANKS, dayOf, holds, linkTo, rankOf, readCareer, record, sayBest, streakOn, type Career, type Done, type Sent } from '../lib/game/career.ts';
import { aboutOf, tidyCode } from '../lib/game/desk.ts';
import { MISSIONS, SPECIALS, missionOf, specialOf } from '../lib/game/missions.ts';
import { campaignPage, fold, letterOf } from './campaign.ts';
import { PARTS, begunApart, folded, goalOf, partsOf, placeOf, sayLeft, wasDaily, weighsMost, type Page, type Part } from '../lib/game/home.ts';
import { AWARDS, AWARDS_KEY, readHeld } from '../lib/game/awards.ts';
import { sayDays } from '../lib/game/daycurve.ts';
import { linkIn } from '../lib/game/group.ts';
import { FLYOFF_KEY, classOf, endOf, entryNow, metres, readStore, weekAt } from '../lib/game/flyoff.ts';
import { stagesOf } from '../lib/game/campaign.ts';
import { icon } from './icons.ts';
import { heldOrders } from './kept.ts';
import { tally as count } from './found.ts';
import { shop } from './workshop.ts';
import { WEIGHED } from '../lib/game/begin.ts';
import { sayTally } from '../lib/game/cause.ts';
import { tally } from './causecard.ts';
import { dayLine, days } from './daycard.ts';
import { h, svg } from './dom.ts';
import { makeWindow } from './report.ts';
import { firm, type FirmHooks } from './company.ts';
import { awardsSection } from './awards.ts';
import { badge, letterhead } from './brand.ts';
import { logo } from './logo.ts';
import { makeLeague, member } from './league.ts';
import { makePresent, sayOnline } from './online.ts';
import type { Guest } from './past.ts';
import { SERVICE } from '../data/league.ts';
import { CAPITAL, STANDINGS, batchPays, growthOf, leavesOf, pounds, readMark, sayMore, standingOf } from '../lib/game/company.ts';
import { leftOf, mustsOf, notesOf, paysOf, rivalLine, strictBox, whoOf, winsBox } from './letter.ts';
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
export function bidTable(o: Pick<Order, 'weights' | 'rival'>, yours?: Pick<Bid, 'mass' | 'cost' | 'days' | 'lost'> | null, before = false, red = false) { // before: that of the design as it was checked last. red: it misses a line, so the customer takes none: “Failures: all of them” said that without saying why
  const say = (b: Pick<Bid, 'mass' | 'cost' | 'days' | 'lost'>) => [sayLine('mass', b.mass), sayLine('cost', b.cost), sayLine('days', b.days), sayLine('reliability', b.lost).replace(' lost', '').replace('fewer than ', '< ')], w = o.weights, KEYS = ['mass', 'cost', 'days', 'reliability'] as const, rival = say(o.rival), mine = yours ? say(yours) : null, better = yours ? [yours.mass < 0.999 * o.rival.mass, yours.cost < 0.999 * o.rival.cost, yours.days < 0.999 * o.rival.days, yours.lost < 0.999 * o.rival.lost] : [], top = Math.max(...KEYS.map((k) => w[k]));
  const now = (lit: string) => JSON.stringify(yours ? scoreNow(compare(o as Order, yours), null, lit) : { rows: [], lit }), head = (k: (typeof KEYS)[number]) => h('th', { scope: 'col', 'data-word': `${NAMES[k]} counts ${w[k]}%`, 'data-say': WEIGHED[k], 'data-fig': 'score', 'data-now': now(k) }, NAMES[k]);
  return h('table', { className: 'bid' }, h('tr', {}, h('th', {}, h('span', { className: 'sr' }, 'What wins the job')), ...KEYS.map(head)), h('tr', { className: 'counts' }, h('th', { scope: 'row' }, 'Counts'), ...KEYS.map((k) => h('td', { className: w[k] === top ? 'most' : '' }, `${w[k]}%`))),
    ...(mine ? [h('tr', { className: before ? 'before' : 'mine' }, h('th', { scope: 'row' }, ...(before ? ['Before'] : firm().tag())), ...mine.map((t, i) => (red && i === 3 ? h('td', { className: 'none', title: NO_DELIVERY.why }, NO_DELIVERY.cell) : h('td', { className: better[i] && !before ? 'ok' : '' }, t))))] : []), h('tr', {}, h('th', { scope: 'row' }, 'Rival'), ...rival.map((t) => h('td', {}, t))));
}
/** The cell “Failures” of a motor that misses a line of its contract. */
export const NO_DELIVERY = { cell: 'no delivery', why: 'A line of the contract is missed, so the customer takes none of these motors: all of them count as lost until every line is met.' };
/** The rules of the score, as a list. */
export const rulesList = () => h('ol', { className: 'rules' }, ...RULES.map((r) => h('li', {}, r)));
/** What is stricter at level 4, under the rules: its own short list, so that the six rules stay the six that count everywhere. */
export const strictList = () => h('div', { className: 'rules-expert' }, h('h4', {}, 'Level 4, for experts'), h('ul', { className: 'rules' }, ...STRICT_RULES.map((r) => h('li', {}, r))));

// ---- making orders ----
type Then = (o: Order) => void;
/** Orders by their code. Each is made once, one after the other: beside the page, or in small steps on it where that cannot be. `draws`: the number of the draw that made each. */
let maker: ReturnType<typeof startOrders> | null = null; export const makeOrders = () => (maker ??= startOrders());
function startOrders() {
  const known = new Map<string, Order>([CONTRACT, ...MISSIONS.map((m) => m.order), ...SPECIALS.map((s) => s.order), ...heldOrders() /* an open contract from an earlier version, in the place of the one of today */].map((o) => [o.code, o])), draws = new Map<string, number>(), waits = new Map<string, { then: Then; stay: boolean }[]>(), queue: { level: Level; seed: number }[] = []; let busy = false, worker: Worker | null | undefined;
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
    /** Are orders made beside the page, and not on it? */
    beside: () => worker !== null && typeof Worker === 'function',
    /** Makes one that nobody waits for, after all the others. */
    quiet(code: string, then: () => void) { const q = readCode(code); if (q) this.ask(q.level, q.seed, then, false, true); },
    /** The board waits for these no more. One that is being made is still kept. */
    drop() { for (const [code, w] of waits) waits.set(code, w.filter((q) => q.stay)); for (const q of queue.splice(0)) { const code = codeFor(q.level, q.seed); if (waits.get(code)?.length) queue.push(q); else waits.delete(code); } },
  };
}

// ---- the board ----
/** A page of the board is asked for by its name. Four are pages; the other names were pages once, and lead now to their part of the page "Company", or to the line of "Community" that says who is online (placeOf in lib/game/home.ts). */
export type BoardTab = Page | Part | 'online';
/** `take` puts an order on the bench. `has`: is there a design of the player for this code? `site`: where the pages of the site begin. */
export interface BoardHooks { site: string; orders: ReturnType<typeof makeOrders>; now(): Order; take(o: Order): void; has(code: string): boolean; codes(): string[]; bench: FirmHooks['bench']; /** The motor on the bench, for the page of the workshop. */ motor: FloorHooks['motor']; /** The motor of another company, from a week that is over: at the range, or on the player's own bench. */ watch(g: Guest): void; copy(g: Guest): void; /** The drawing board with the thrust curve of this day. */ curve(date: string): void;
  /** The line about duels by link (duel.ts). */ duel(): Node[];
  /** The page of the motors that players share (community.ts), drawn into a place of this window. */ community?(into: HTMLElement): void;
  /** The weekly fly-off (flyoff.ts): its card for the contracts, and its finals for the career. */ flyoff?: { card(): HTMLElement; career(): HTMLElement } }
const MOST_MILES = 8, OFFERS = OFFERS_KEY, TABS: [Page, string][] = [['contracts', 'Contracts'], ['campaign', 'Campaign'], ['company', 'Company'], ...(SERVICE ? [['community', 'Community'] as [Page, string]] : [])], blank = (w: number) => { const s = h('span', { className: 'blank' }); s.style.width = `${w / 10}rem`; return s; };
const dateOf = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }), PART_ICONS: Record<Part, string> = { career: 'report', awards: 'check', accounts: 'compare', workshop: 'make', week: 'range' };
/** The first cell of a row that has no customer: an icon of the game's family. That of the fly-off is a rocket, drawn here in the same hand: lines of 1.5, and one solid part. */
const sign = (name: string) => h('span', { className: 'sign', 'aria-hidden': 'true' }, name === 'rocket' ? svg('svg', { viewBox: '0 0 20 20', class: 'i' }, svg('path', { d: 'M10 1.75c2.5 2.25 3.25 5 3.25 8v4.5h-6.5v-4.5c0-3 .75-5.75 3.250-8zM6.75 10.5l-3 3.250v3l3-1.500M13.250 10.500l3 3.250v3l-3-1.500' }), svg('path', { class: 'solid', d: 'M9 6.750h2v2.250H9zM8.500 15.500h3L10 19z' })) : icon(name));

export function makeBoard(hooks: BoardHooks) {
  const win = makeWindow('board', 'Contracts'); let tab: Page = 'contracts', part: Part | '' = '', who = false, endOpen = false, more: boolean | null = null, timer = 0, day = dayOf(), typed: { level: Level; seed: number } | null = null, late: (() => void)[] | null = null, endSeen = false;
  /** The rows that are open: on the page of the contracts by the code of their order, and the part of the company's page. They stay open when the page is drawn again. */
  const shown = new Set<string>();
  /** A page is built, and put into the window. What a part does once it stands on the page (the weekly table, the floor of the workshop and the list of who is online ask whether they are there) waits until then. */
  const soon = (f: () => void) => { if (late) late.push(f); else f(); }, page = (build: () => (Node | string)[]) => { late = []; const kids = build(); win.body.replaceChildren(...kids); const all = late; late = null; for (const f of all) f(); };
  // the career is read again before each change, because another tab may have changed it too
  // the campaign has a second copy, because a page from before it, still open in another tab, drops its results when it writes
  let mem = readCareer(null), kept = true; const career = (): Career => { try { if (kept) mem = withCampaign(readCareer(localStorage.getItem(CAREER_KEY)), readCareer(localStorage.getItem(CAMPAIGN_KEY))); } catch { kept = false; } return mem; };
  const keep = (r: Done | Sent) => { mem = record(career(), r); try { localStorage.setItem(CAREER_KEY, JSON.stringify(mem)); if (missionOf(r.code)) localStorage.setItem(CAMPAIGN_KEY, JSON.stringify(campaignOf(mem))); kept = true; } catch { kept = false; /* private window: the career lives as long as the page */ } return mem; };
  // the four offers: they stay until one of them is delivered or the day ends, and once a day others may be asked for (offered.ts)
  let dealt = (() => { try { return readDealt(localStorage.getItem(OFFERS), dayOf()); } catch { return readDealt(null, dayOf()); } })(); const keepDealt = (d: Dealt) => { dealt = d; try { localStorage.setItem(OFFERS, dealtText(d)); } catch { /* private window */ } }, codesOf = (seed: number) => [...offersOf(seed), expertOf(seed)].map((q) => codeFor(q.level, q.seed));
  /** The seed of the offers for now: new ones come by themselves when one was delivered or sent back, and with a new day. */
  const offersNow = () => { const c = career(), codes = codesOf(dealt.seed), gone = c.done.some((r) => codes.includes(r.code)) || !!c.back?.some((r) => codes.includes(r.code)), now = dealtNow(dealt, dayOf(), gone); if (now.why || !(() => { try { return localStorage.getItem(OFFERS) === dealtText(dealt); } catch { return true; } })()) { if (now.why) hooks.orders.drop(); keepDealt(now.d); } return dealt.seed; };
  const stored = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
  /** The page that closes the campaign is shown once by itself: when all nine are delivered, and nobody has seen it. */
  const ended = () => endSeen || stored(ENDED) === '1', endDue = () => !ended() && stagesOf(career()).every((s) => s.done), seeEnd = () => { if (ended()) return; endSeen = true; try { localStorage.setItem(ENDED, '1'); } catch { /* private window */ } count('campaign-end'); };

  const take = (o: Order) => { win.close(); hooks.take(o); };
  firm().wire({ career, orders: hooks.orders, codes: hooks.codes, kept: () => kept, bench: hooks.bench });
  /** The table that all companies share. It stands in the part "This week" of the company's page, if there is a service for it. */
  const league = makeLeague({ service: SERVICE, company: () => ({ name: firm().name, mark: firm().company?.mark }), found: (then) => firm().edit(then), mark: (v, size) => logo(readMark(v), size), take: (s, done) => hooks.orders.ask(s.level, s.seed, (o) => { done(); if (win.box.open) take(o); }, true), best: (code) => career().done.find((d) => d.code === code && holds(d))?.total ?? null, watch: (g) => { win.close(); hooks.watch(g); }, bench: (g) => { win.close(); hooks.copy(g); } });
  /** Which companies of that table have the game open now. */
  const present = makePresent({ service: SERVICE, own: () => member().tag, mark: (v, size) => logo(readMark(v), size), join: () => go('week') });
  /** The machines of the company, on a floor plan (shopfloor.ts). */
  const floor = makeShopfloor({ career, motor: hooks.motor, counts: () => { turn('contracts'); const q = dailyOf(day), box = win.body.querySelector<HTMLElement>(`.deal[data-code='${codeFor(q.level, q.seed)}']`) ?? unfold(codeFor(q.level, q.seed)), go = box?.querySelector<HTMLElement>('.row > button:not(:disabled)'); if (!box) return; /* the key that takes it, not the first word with a picture */ box.scrollIntoView({ block: 'nearest' }); box.previousElementSibling?.scrollIntoView({ block: 'nearest' }); /* its row too; 'start' would move the window itself */ if (!go) box.tabIndex = -1; (go ?? box).focus({ preventScroll: true }); } });
  /** The card of an order. What the code tells stands there at once; the rest follows. An order of the campaign brings its whole letter. */
  const deal = (q: { level: Level; seed: number }, kind: 'wide' | 'offer', over = '', first = false) => {
    const code = codeFor(q.level, q.seed), B = BRIEFS[briefOf(q.level, q.seed)], box = h('article', { className: `deal sheet ${kind}`, 'data-code': code, 'aria-busy': 'true' }), done = career().done.find((r) => r.code === code && holds(r)) ?? career().done.find((r) => r.code === code), mission = missionOf(code), small = kind === 'offer';
    const fill = (o: Order | null) => {
      const now = hooks.now().code === code, has = hooks.has(code);
      const go = h('button', { type: 'button', className: kind === 'wide' ? 'main' : '', textContent: !o ? 'Being drawn up…' : now ? 'Go on with it' : has ? 'Go back to it' : 'Take it', disabled: !o, 'aria-label': o ? `${now ? 'Go on with' : has ? 'Go back to' : 'Take'} the contract: ${o.title}` : 'Being drawn up', onclick: () => o && take(o) });
      box.replaceChildren(h('div', { className: 'num' }, h('span', {}, `Contract ${code}`), h('span', {}, ...(mission || specialOf(code) ? [] : [h('span', { className: 'pips', 'aria-hidden': 'true' }, ...[1, 2, 3, 4].map((n) => h('i', { className: n <= q.level ? 'on' : '' })))]), q.level === 4 ? 'Level 4 · for experts' : q.level ? `Level ${q.level}` : mission ? 'Campaign' : specialOf(code) ? 'Special' : 'First contract')),
        h('div', { className: 'who' }, ...(over ? [h('p', { className: 'over' }, over)] : []), h('div', { className: 'top' }, letterhead(B.customer, small ? 30 : 38), h('h3', {}, o ? o.title : titleFor(q.level, q.seed) || blank(170)), ...((t, q) => (q ? [h('small', {}, q)] : t ? [h('small', {}, `${CUSTOMERS[B.customer].name} ${t}`)] : []))(knownTo(career(), B.customer), o ? firm().sayMore(o, CUSTOMERS[B.customer].name) : '')), h('p', { className: 'level' }, aboutOf(q.level, q.seed)), ...(o ? [whoOf(o), ...mustsOf(o, small), ...strictBox(o)] : [h('p', { className: 'whofor' }, blank(210)), ...[180, 230, 200, 215, 190].map((w) => h('p', { className: 'whofor' }, blank(w)))])),
        h('div', { className: 'end' }, ...(o ? [winsBox(o, small), ...(small ? [] : [notesOf(o)]), rivalLine(o)] : []), o ? bidTable(o) : bidTable({ weights: q.level ? B.weights : CONTRACT.weights, rival: { ...CONTRACT.rival, mass: NaN, cost: NaN, days: NaN, lost: NaN } }), h('dl', { className: 'figures' }, h('div', {}, h('dt', {}, 'You are paid'), h('dd', {}, o ? paysOf(o, firm().more(o)) : blank(90))), ...(o ? [leftOf(o, firm().more(o))] : []), ...(small ? [h('div', {}, h('dt', {}, 'Motors'), h('dd', {}, o ? String(o.qty) : blank(30)))] : [])), ...(mission ? letterOf(mission, hooks.site, !now && !has, !!done) : [])),
        h('div', { className: 'row' }, ...(done ? [h('p', { className: 'best' }, medal(done.medal, 20), sayBest(done))] : []), go));
      box.setAttribute('aria-busy', String(!o));
    };
    fill(hooks.orders.known.get(code) ?? null); if (!hooks.orders.known.has(code)) hooks.orders.ask(q.level, q.seed, (o) => { const was = box.contains(document.activeElement); fill(o); if (was) box.querySelector('button')?.focus({ preventScroll: true }); }, first); return box;
  };
  const left = () => { const m = Math.max(1, Math.ceil((864e5 - (Date.now() % 864e5)) / 6e4)), H = Math.floor(m / 60); return `${H ? `${H} h ` : ''}${m % 60} min left. A new one comes at 00:00 UTC.`; };

  // ---- rows ----
  /** A row that is not an order: its sign, its name, one line, and what stands at its end. It opens in place like the others. */
  const row = (key: string, cls: string, name: string, about: string, state: Node | string, inside: (box: HTMLDetailsElement) => void, toggled?: (box: HTMLDetailsElement) => void, mark: Node = sign('contracts')) => fold(key, `rw ${cls}`, [mark, h('span', { className: 'ttl' }, h('b', {}, name)), h('span', { className: 'meta' }, h('small', {}, about)), h('span', { className: 'state' }, ...(state ? [typeof state === 'string' ? h('span', {}, state) : state] : []))], inside, shown, toggled ?? reveal);
  /** The row of an order: the customer, the title, the level, the line that counts most, the batch and what it pays, and how far the player is with it. What the code tells stands there at once, and the rest when the order
   * is made. A press opens its card in place. `over`: a word above the title, as for the contract of the day. */
  const job = (q: { level: Level; seed: number }, over = '', first = false) => {
    const code = codeFor(q.level, q.seed), B = BRIEFS[briefOf(q.level, q.seed)], c = career(), done = c.done.find((r) => r.code === code && holds(r)) ?? c.done.find((r) => r.code === code), back = !done && !!c.back?.some((r) => r.code === code), m = missionOf(code), so = back ? 'Sent back' : hooks.now().code === code ? 'On the bench' : hooks.has(code) ? 'Begun' : '';
    const title = h('b', {}), most = h('small', { className: 'above' }), pays = h('small', { className: `pays${q.level ? ' drawn' : ''}` }), terms = h('small', { className: 'terms', hidden: true }), kind = q.level ? `Level ${q.level}` : m ? `Campaign, ${m.n} of ${MISSIONS.length}` : specialOf(code) ? 'Special' : 'First contract';
    const fill = (o: Order | null) => { const more = o ? firm().more(o) : 0; title.replaceChildren(o ? o.title : titleFor(q.level, q.seed) || blank(170)); /* the title is told by the code: a row is never without its name while its order is made */ most.textContent = weighsMost(o ? o.weights : q.level ? B.weights : CONTRACT.weights); pays.textContent = o ? `${o.qty.toLocaleString('en-GB')} ${o.qty === 1 ? 'motor' : 'motors'}, pays ${pounds(batchPays(o, more))}, about ${pounds(leavesOf(o, more))} left for you` : '200 motors, pays £2,500,000, about £210,000 left for you'; pays.classList.toggle('wait', !o); pays.setAttribute('aria-hidden', String(!o)); /* the place of the sums is kept from the start: they came late, and pushed the rows down under the pointer */ const on = standingOf(career(), B.customer).level; /* a customer who knows the company pays more, and the line that says so keeps its place too */ terms.textContent = o ? (more ? firm().sayMore(o) : '') : q.level && on ? `${STANDINGS[on].say}: ${sayMore(on)}` : ''; terms.hidden = !terms.textContent; terms.classList.toggle('wait', !o); pays.title = 'What is left when your motors cost what the rival’s do'; };
    fill(hooks.orders.known.get(code) ?? null); if (!hooks.orders.known.has(code)) hooks.orders.ask(q.level, q.seed, fill, first);
    return fold(code, 'rw job', [badge(B.customer, 24), h('span', { className: 'ttl' }, ...(over ? [h('small', { className: over.startsWith('For you') ? 'fit' : '' }, over)] : []), title), h('span', { className: 'meta' }, h('small', { className: 'for' }, CUSTOMERS[B.customer].name), h('small', { className: 'lvl' }, ...(q.level ? [h('span', { className: 'pips', 'aria-hidden': 'true' }, ...[1, 2, 3, 4].map((n) => h('i', { className: n <= q.level ? 'on' : '' })))] : []), kind), most, pays, terms),
      h('span', { className: 'state' }, ...(done ? [medal(done.medal, 22), h('span', {}, h('b', { className: 'n' }, String(done.total)), ` ${nameOf(done.medal).toLowerCase()}`)] : so ? [h('span', { className: back ? 'bad' : 'next' }, so)] : []))], (box) => box.append(deal(q, 'wide', '', first)), shown, reveal);
  };
  /** A row that was opened comes into sight with as much of what it opened to as the window holds. Not scrollIntoView, which would move the window itself. */
  const reveal = (box: HTMLElement) => { if (!(box as HTMLDetailsElement).open) return; const r = box.getBoundingClientRect(), w = win.body.getBoundingClientRect(); if (r.bottom > w.bottom) win.body.scrollTop += Math.min(r.top - w.top - 6, r.bottom - w.bottom + 6); };
  /** Opens the row with this key, and the fold that it stands in. Its card, if it has one. */
  const unfold = (key: string) => { const r = win.body.querySelector<HTMLDetailsElement>(`.stage[data-k='${key}']`), up = r?.parentElement?.closest('details'); if (up && !up.open) up.open = true; if (r && !r.open) { r.open = true; (r.ontoggle as ((e: Event) => void) | null)?.call(r, new Event('toggle')); } return r?.querySelector<HTMLElement>('.deal') ?? null; };
  /** The fly-off of the week as a row: its class, the time that is left, and the height of the motor that is entered. It opens to its card (flyoff.ts). */
  const fly = () => { const t = Date.now(), week = weekAt(t), cls = classOf(week), e = entryNow(readStore(stored(FLYOFF_KEY)), t); return row('fly', 'event', 'Weekly fly-off', `A motor of ${cls.od} mm carries a test rocket straight up. The highest flight wins. Ends in ${sayLeft(endOf(week) - t)}${endOf(week) - t < 1728e5 ? ', and the next one begins then' : ''}.`, e ? h('span', {}, h('b', { className: 'n' }, metres(e.top)), ' entered') : h('span', { className: 'next' }, 'Not entered'), (box) => box.append(hooks.flyoff!.card()), undefined, sign('rocket')); };
  /** The weekly table as a row among the contracts of today: who leads, or who stands next to the player. Until a first contract is delivered it is not there. It opens to one sentence and the way to the table. */
  const tableRow_ = () => { const state = h('span', {}), e = row('table', '', 'Weekly table', '', state, (b) => b.append(h('div', { className: 'day-line' }, h('p', {}, 'The points of your motor for a contract of the day go on a table that all companies share. It begins anew each Monday, and the contracts of the days before can still be delivered until Sunday night (UTC).'), h('button', { type: 'button', id: 'board-table', textContent: 'Open the weekly table', onclick: () => go('week') }))), undefined, sign('compare')), about = e.querySelector('.meta small')!; league.row((r) => { about.textContent = r.about; state.textContent = r.state; state.className = r.state.startsWith('Place') ? '' : 'next'; }); return e; };
  /** Who has the game open now: one line, which opens to the list of the companies (online.ts). */
  const whoLine = () => { const box = h('details', { className: 'who-on', open: who }, h('summary', {}, h('i', { className: `on-dot${sayOnline() ? '' : ' off'}`, id: 'board-dot', 'aria-hidden': 'true' }), h('span', { id: 'board-online' }, sayOnline() || 'Who has the game open now?'))), fill = () => { if (!box.open || box.childElementCount > 1) return; const s = h('section', { id: 'online' }); box.append(s); soon(() => present.show(s)); }; fill(); box.ontoggle = () => { who = box.open; fill(); }; return box; };

  // ---- the page of the contracts ----
  const contracts = () => page(() => {
    const offers = offersNow();
    const c = career(), fit = fitOf(c), all4 = [...offersOf(offers), expertOf(offers)], offered = [...all4.filter((q) => q.level === fit?.level), ...all4.filter((q) => q.level !== fit?.level)], n = c.done.length, few = folded(c), daily = dailyOf(day), clock = h('span', { id: 'board-clock' }, left()), said = h('p', { className: 'hint', role: 'status' }), spot = h('div', {}), box = h('input', { type: 'text', id: 'board-code', autocomplete: 'off', placeholder: '2-0k3f9', spellcheck: false });
    const show = () => { const q = readCode(box.value), other = q ? '' : linkIn(box.value); if (other) { win.close(); location.hash = other; return; } /* a duel, a motor or a curve: the address opens it, as if the link had been pressed. Some chats open a link in a browser of their own, where the company of the player is not */ if (!q) { typed = null; spot.replaceChildren(); said.className = 'hint bad'; said.textContent = box.value.trim() ? 'That is no contract code. One looks like 2-0k3f9 or c-3, and a link ends with it.' : 'Type a code, or paste a link.'; box.focus(); return; } typed = q; said.className = 'hint'; said.textContent = ''; spot.replaceChildren(deal(q, 'wide', '', true)); spot.scrollIntoView({ block: 'nearest' }); hooks.orders.ask(q.level, q.seed, () => setTimeout(() => spot.scrollIntoView({ block: 'nearest' })), true); /* the card grows when the order is ready */ };
    const rows = (...all: Node[]) => h('div', { className: 'stages' }, ...all), lead = (name: string, ...kids: (Node | string)[]) => h('div', { className: 'lead' }, h('h3', {}, name), ...kids), hint = (t: Node | string) => h('p', { className: 'hint' }, t);
    const stage = stagesOf(c).find((s) => s.next), camp = !n || !stage ? [] : [lead('Campaign', hint(`${stage.m.n} of ${MISSIONS.length}`), h('button', { type: 'button', textContent: 'All nine', onclick: () => turn('campaign') })), rows(job({ level: 0, seed: stage.m.order.seed }, c.done.some((r) => missionOf(r.code)) ? 'Next in the campaign' : 'The campaign comes next'))];
    const duel = hooks.duel(), waits = (duel[0] as Element | undefined)?.querySelector?.('.hint')?.textContent?.trim() ?? '', puzzle = dayLine(day, () => { win.close(); hooks.curve(day); }), rules = () => { const r = win.body.querySelector<HTMLDetailsElement>('#board-rules')!; unfold('rules'); win.body.scrollBy({ top: r.getBoundingClientRect().top - win.body.getBoundingClientRect().top - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); /* not scrollIntoView, which would move the window itself */ };
    if (typed) shown.add('code'); if (waits && more === null) shown.add('duel');
    const puzzleRow = row('curve', '', 'Puzzle of the day', 'You see how a motor pushes, and you draw the hole in the charge that makes it push like that.', (puzzle[0] as Element).querySelector('.hint')?.textContent ?? sayDays(days(), day), (b) => b.append(puzzle[1]), undefined, sign('draw'));
    const specials = [lead('Special contracts', hint('When is it worth it to 3D-print a case? Each of the three gives another answer.')), h('div', { className: 'stages', id: 'board-specials' }, ...SPECIALS.map((s) => job({ level: 0, seed: s.order.seed })))]; // written by hand like the campaign, and no part of it: the place to try a case that is printed or deposited, and to learn when not to
    const others = [row('duel', '', 'Duel by link', 'You and a colleague get the same contract, and the better motor wins.', waits ? h('span', { className: 'next' }, waits) : '', (b) => b.append(...duel.slice(1)), undefined, sign('link')),
      row('code', '', 'A contract by its code', 'Somebody sent you a code or a link: open the contract, the duel or the motor here.', '', (b) => { b.append(h('form', { className: 'save', onsubmit: (e: Event) => { e.preventDefault(); show(); } }, h('label', { htmlFor: 'board-code' }, 'Code or link'), box, h('button', { type: 'submit' }, 'Open')), said, spot); }, (b) => { reveal(b); if (b.open && !typed) box.focus({ preventScroll: true }); }),
      ...(n ? [job({ level: 0, seed: CONTRACT.seed })] : [])];
    // a begun contract whose day is over has no row of its own any more, and only its code brought it back: it stands at the top until it is delivered
    const open = begunApart(hooks.codes(), [CONTRACT.code, ...[daily, ...all4].map((q) => codeFor(q.level, q.seed)), ...SPECIALS.map((s) => s.order.code)], c), begun = !open.length ? [] : [lead('Begun', hint('They wait here until you deliver them.')), Object.assign(rows(...open.map((code) => { const q = readCode(code)!, now = hooks.now().code === code, go = h('button', { type: 'button', textContent: now ? 'Go on with it' : 'Go back to it', onclick: () => hooks.orders.ask(q.level, q.seed, (o) => { if (win.box.open) take(o); }, true) }); return h('div', { className: 'begun' }, job(q, wasDaily(code, Date.now()), true), go); })), { id: 'board-begun' })];
    const rest = few ? [h('details', { className: 'bd-more', open: more ?? (!!typed || !!waits), ontoggle: (e: Event) => { more = (e.currentTarget as HTMLDetailsElement).open; } }, h('summary', {}, h('h3', {}, 'More'), h('span', { className: 'hint' }, 'Three special contracts, the puzzle of the day, a duel by link, a contract by its code')), rows(puzzleRow), ...specials, lead('And'), rows(...others))] : [...specials, lead('More'), rows(...others)];
    if (typed) { box.value = codeFor(typed.level, typed.seed); spot.replaceChildren(deal(typed, 'wide', '', true)); }
    return [
      h('p', {}, 'Each contract says what motor a customer needs. Design one that does all of it, then do better than the rival, another company that wants the same job. A row opens to the whole contract. ', ...(c.done.some((r) => missionOf(r.code)) ? [] : ['New here? ', h('button', { type: 'button', className: 'textual', textContent: 'Begin with the campaign', onclick: () => turn('campaign') }), ', or read ']), ...(c.done.some((r) => missionOf(r.code)) ? ['Read '] : []), h('button', { type: 'button', className: 'textual', textContent: 'how you win a job', onclick: rules }), '.'),
      ...begun, ...(n ? [] : [lead('Start here', hint(`You start with ${pounds(CAPITAL)}. The first contract is the same for everyone, and it is an easy one.`)), rows(job({ level: 0, seed: CONTRACT.seed }))]), ...(few ? camp : []), // on top until a first contract is delivered; then the campaign, until three are
      lead('Today', hint(clock)), rows(job(daily, 'Contract of the day', true), ...(SERVICE && n ? [tableRow_()] : []), ...(few ? [] : [puzzleRow]), ...(hooks.flyoff ? [fly()] : [])),
      lead('Offers', h('button', { type: 'button', textContent: 'Other offers', id: 'board-other', disabled: !mayDeal(dealt, dayOf()), onclick: () => { const d = dealAgain(dealt, dayOf()); if (!d) return; keepDealt(d); hooks.orders.drop(); contracts(); win.body.querySelector<HTMLElement>('#board-rule')?.focus({ preventScroll: true }); } })), Object.assign(hint(dealSays(dealt, dayOf())), { id: 'board-rule', tabIndex: -1 }), rows(...offered.map((q) => job(q, q.level === fit?.level ? fit.say : q.level === 4 ? 'Level 4 · for experts' : ''))), // the fourth offer is for experts, and is dealt again with the three; the one that fits the record of the company stands first
      ...(few ? [] : camp), ...rest,
      h('div', { className: 'stages bd-foot' }, Object.assign(row('rules', '', 'How you win a job', 'The points, the medals, and what the rival has to do with them.', '', (b) => b.append(rulesList(), strictList()), undefined, sign('help')), { id: 'board-rules' })), hint('Customers and rivals are invented. Costs, days and points are game values.')];
  });

  // ---- the page of the company ----
  const kindOf = (d: Done) => { const m = missionOf(d.code); return d.level ? `Level ${d.level}` : m ? `Campaign, ${m.name}` : specialOf(d.code) ? 'Special contract' : 'First contract'; };
  /** The career told again: what was new for the company, and when. */
  const milestones = (c: Career) => { const all = milestonesOf(c); return all.length ? [h('h3', {}, 'Milestones'), h('ul', { className: 'miles' }, ...all.slice(0, MOST_MILES).map(({ when, m }) => h('li', {}, h('span', { className: 'n' }, dateOf(when)), h('b', {}, m.head.replace(/\.$/, '')), h('small', {}, m.text))))] : []; };
  /** The part "Career": the milestones, the finals of the fly-offs and every finished contract. The rank and the medals stand at the head of the page, and the days in a row with the week. */
  const careerPart = (): Node[] => {
    const c = career(), all = [...c.done].sort((a, b) => (a.when < b.when ? 1 : -1));
    const again = (d: Done) => h('button', { type: 'button', textContent: hooks.now().code === d.code ? 'Go on' : 'Again', 'aria-label': `Again: ${d.title}`, onclick: (e: Event) => { const b = e.currentTarget as HTMLButtonElement, q = readCode(d.code); if (!q) return; b.textContent = 'Wait…'; hooks.orders.ask(q.level, q.seed, (o) => { if (win.box.open && b.isConnected) take(o); }, true); } });
    const copy = (d: Done) => h('button', { type: 'button', className: 'quiet', textContent: 'Copy link', 'aria-label': `Copy a link to: ${d.title}`, onclick: async (e: Event) => { const b = e.currentTarget as HTMLElement; try { await navigator.clipboard.writeText(linkTo(d.code)); b.textContent = 'Copied'; } catch { prompt('Copy this link', linkTo(d.code)); } setTimeout(() => (b.textContent = 'Copy link'), 2500); } });
    return [...(tally().named ? [h('p', { className: 'causes-of' }, h('b', {}, sayTally(tally())), ' of motors that were lost, before the report told them. It brings no points, only practice.')] : []),
      ...milestones(c), ...(hooks.flyoff ? [hooks.flyoff.career()] : []), h('h3', {}, 'Finished contracts'), all.length ? h('ul', { className: 'finished' }, ...all.map((d) => h('li', {}, medal(d.medal, 28), h('div', {}, h('b', {}, d.title), h('small', { className: 'for' }, badge(d.customer, 18), `${CUSTOMERS[d.customer as CustomerKey]?.name ?? 'Customer'}. ${kindOf(d)}, ${dateOf(d.when)}${d.daily ? ', contract of the day' : ''}`)), h('span', {}, h('b', { className: 'n' }, String(d.total)), h('small', {}, nameOf(d.medal))), h('div', { className: 'acts' }, again(d), copy(d))))) : h('p', { className: 'hint' }, 'None yet. When a customer accepts a batch, its contract stands here with your best score.'),
      h('p', { className: 'hint' }, kept ? 'The career is kept in this browser only.' : 'This browser window keeps nothing, so the career ends when the page is closed.')];
  };
  /** What a part of the company's page opens to. Each was a page of its own once, and is drawn as it was. */
  const PART_INSIDE: Record<Part, (box: HTMLElement) => void> = {
    career: (box) => box.append(...careerPart()), awards: (box) => box.append(awardsSection()), accounts: (box) => { const s = h('div', {}); box.append(s); firm().page('accounts', s); },
    workshop: (box) => { const s = h('section', { id: 'workshop' }); box.append(s); soon(() => floor.paint(s)); },
    /** One part for all that runs by the week: the contracts of the day in a row, the fly-off with the time that is left, the table of all companies with its seven days, and the player's own best. */
    week: (box) => { const s = h('div', {}), c = career(), n = streakOn(c), days_ = (k: number) => `${k} ${k === 1 ? 'day' : 'days'}`; box.append(...(SERVICE ? [whoLine()] : []), h('p', { className: 'co-run' }, 'Contracts of the day, in a row: ', h('b', {}, days_(n)), '. ', h('span', { className: 'hint' }, `${c.streak.best > n ? `Your best is ${days_(c.streak.best)}. ` : ''}It counts when the batch is accepted on the day of the contract (UTC).`)), ...(hooks.flyoff ? [h('div', { className: 'stages' }, fly())] : []), s); firm().page('week', s); soon(() => league.show(s.querySelector<HTMLElement>('#league')!)); },
  };
  /** Where the company stands in each of its parts, as it is now. */
  const standNow = () => { const t = Date.now(); return partsOf({ career: career(), day, cash: firm().cash(), owned: shop().owned, held: readHeld(stored(AWARDS_KEY))?.length ?? 0, awards: AWARDS.length, flyEnds: hooks.flyoff ? endOf(weekAt(t)) : 0, flew: hooks.flyoff ? (entryNow(readStore(stored(FLYOFF_KEY)), t)?.top ?? null) : null, now: t }); };
  /** A machine was bought or sold while the page is open: the money at its head and the lines of its rows say so at once. The part that is open stays as it is. */
  shop().on(() => { if (!win.box.open || tab !== 'company') return; const cash = win.body.querySelector('#board-cash'); if (cash) cash.textContent = pounds(firm().cash()); for (const p of standNow()) { const e = win.body.querySelector(`.co-part[data-k='${p.key}'] > summary .meta small`); if (e) e.textContent = p.line; } });
  const company = () => page(() => {
    const c = career(), r = rankOf(c), top = RANKS[r.index].from, bar = h('i'), cash = firm().cash(), g = growthOf(c), n = c.done.length, goal = goalOf(c, day); bar.style.width = `${r.next ? (100 * (r.count - top)) / (r.next.from - top) : 100}%`;
    const lines = standNow();
    const reach = () => { if (goal.go === 'first') return take(CONTRACT); if (goal.go === 'campaign' || goal.go === 'chiefs') { rows.clear(); rows.add(goal.key!); return turn('campaign'); } if (goal.key) shown.add(goal.key); turn('contracts'); const b = goal.key ? win.body.querySelector<HTMLElement>(`.deal[data-code='${goal.key}']`) : null; b?.parentElement?.scrollIntoView({ block: 'nearest' }); b?.querySelector<HTMLElement>('.row > button:not(:disabled)')?.focus({ preventScroll: true }); };
    /** One part is open at a time: the page stays short, and the row that was pressed comes to the top. */
    const toggled = (box: HTMLDetailsElement) => { const key = box.dataset.k as Part; if (!box.open) { if (part === key) part = ''; return; } if (key === 'week' && part !== key) league.now(); /* the week starts with this week */ part = key; for (const o of win.body.querySelectorAll<HTMLDetailsElement>('.co-part[open]')) if (o !== box) { o.open = false; shown.delete(o.dataset.k!); } win.body.scrollTop += box.getBoundingClientRect().top - win.body.getBoundingClientRect().top - 6; };
    for (const p of PARTS) shown[p.key === part ? 'add' : 'delete'](p.key);
    return [
      h('section', { className: 'stand sheet', 'aria-label': 'Where your company stands' },
        h('div', { className: 'st-rank' }, h('small', {}, 'Your rank'), h('b', {}, r.name), h('div', { className: 'meter', role: 'img', 'aria-label': r.next ? `${r.count} of ${r.next.from} contracts at silver or better` : 'The highest rank' }, bar), h('p', { className: 'hint' }, r.next ? `${r.next.left} more ${r.next.left === 1 ? 'contract' : 'contracts'} at silver or better for the rank of ${r.next.name.toLowerCase()}.${rankGift(r.index + 1) ? ` It opens the colours “${rankGift(r.index + 1)!.name}” for your logo.` : ''}` : 'There is no higher rank.')),
        h('div', { className: 'st-cash' }, h('small', {}, 'In hand'), h('b', { className: `n${cash < 0 ? ' bad' : ''}`, id: 'board-cash' }, pounds(cash)), h('p', { className: 'hint' }, ...(cash < 0 ? ['Below zero. Go on as before, or see ', h('button', { type: 'button', className: 'textual', textContent: 'Accounts', onclick: () => go('accounts') }), '.'] : [`${n ? `${g.name}, ${n} ${n === 1 ? 'contract' : 'contracts'}.` : `Every company starts with ${pounds(CAPITAL)}.`} Money buys machines for the workshop.`]))),
        h('ul', { className: 'medals' }, ...[...MEDALS].reverse().map((m) => { const k = c.done.filter((d) => d.medal === m.key).length; return h('li', { className: k ? '' : 'none' }, medal(k ? m.key : null, 34), h('b', { className: 'n' }, String(k)), h('small', {}, m.name)); })),
        h('div', { className: 'st-goal' }, h('small', {}, 'Next'), h('p', {}, goal.text), h('button', { type: 'button', className: 'main', id: 'board-goal', textContent: goal.button, onclick: reach }))),
      h('div', { className: 'stages co-parts' }, ...lines.map((p) => fold(p.key, 'rw co-part', [sign(PART_ICONS[p.key]), h('span', { className: 'ttl' }, h('b', {}, p.name)), h('span', { className: 'meta' }, h('small', {}, p.line)), h('span', { className: 'state' })], PART_INSIDE[p.key], shown, toggled))),
      h('p', { className: 'hint', 'data-k': 'kept' }, ...(kept ? [`${KEPT_SAYS.where} `, h('button', { type: 'button', className: 'textual', textContent: KEPT_SAYS.key, onclick: (e: Event) => e.currentTarget!.dispatchEvent(new CustomEvent(ASK_COPY, { bubbles: true })) }), `: ${KEPT_SAYS.why}`] : ['This browser window keeps nothing, so the company ends when the page is closed.']))];
  });
  const community = () => page(() => { const s = h('section', { id: 'community' }); soon(() => hooks.community?.(s)); return [whoLine(), s]; });

  const rows = new Set<string>(), campaign = () => campaignPage(win.body, { career: career(), now: hooks.now().code, open: rows, has: hooks.has, paper: (m) => deal({ level: 0, seed: m.order.seed }, 'wide'), fresh: endOpen || !ended(), seen: () => { endOpen = true; seeEnd(); } }); // once it has opened by itself, the closing page stays open for as long as the window does
  const turn = (k: Page) => { tab = k; paint(); win.body.scrollTop = 0; (win.top.querySelector('[aria-pressed=true]') as HTMLElement | null)?.focus(); };
  /** To a page by any of its names, the older ones too: a part of the company's page opens, and comes into sight. */
  const go = (to: BoardTab) => { const p = placeOf(to, !!SERVICE); part = p.part ?? ''; who = !!p.online; if (part === 'week') league.now(); turn(p.page); settle(); }, settle = () => { const at = part ? win.body.querySelector<HTMLElement>(`.co-part[data-k='${part}']`) : null; if (at) win.body.scrollTop = at.getBoundingClientRect().top - win.body.getBoundingClientRect().top + win.body.scrollTop - 6; };
  const paint = () => {
    firm().head(win.box, 'Contracts'); win.top.replaceChildren(h('div', { className: 'seg', role: 'group', 'aria-label': 'Pages' }, ...TABS.map(([k, t]) => h('button', { type: 'button', textContent: t, 'aria-pressed': String(k === tab), onclick: () => turn(k) })))); if (tab === 'contracts') contracts(); else if (tab === 'campaign') campaign(); else if (tab === 'company') company(); else community();
  };
  const tick = () => { const now = dayOf(), c = document.getElementById('board-clock'), o = document.getElementById('board-online'), said = sayOnline(); if (o && said && o.textContent !== said) { o.textContent = said; document.getElementById('board-dot')?.classList.remove('off'); } if (now !== day) { day = now; if (tab === 'contracts' || tab === 'company') paint(); } else if (c && c.textContent !== left()) c.textContent = left(); };
  win.box.addEventListener('close', () => { clearInterval(timer); hooks.orders.drop(); }); firm().on(() => { if (win.box.open) paint(); void league.renamed(); });
  addEventListener('storage', (e) => { if ((e.key === CAREER_KEY || e.key === CAMPAIGN_KEY) && win.box.open) paint(); });
  return {
    /** While an order of the campaign is on the bench, the window opens at the campaign. `to` may be an older name of a page: it leads to where that page is now. `at`: the order whose row is opened, and whose card gets the focus.
     * While it is still being drawn up the card itself has it, and then its button. The first time that the contracts are asked for after the ninth delivery of the campaign, the window opens at the page that closes it. */
    open(to: BoardTab = missionOf(hooks.now().code) ? 'campaign' : 'contracts', at = '') {
      const p = placeOf(to, !!SERVICE); tab = p.page === 'contracts' && endDue() ? 'campaign' : p.page; part = p.part ?? ''; who = !!p.online; more = null; endOpen = false; day = dayOf(); typed = null; rows.clear(); shown.clear(); if (at) shown.add(at); if (!career().done.length) shown.add(CONTRACT.code); /* a newcomer sees the first contract in full */
      paint(); win.open(); settle(); if (tab === 'campaign') win.body.querySelector('.stage[open]')?.scrollIntoView({ block: 'nearest' }); if (at) unfold(at); clearInterval(timer); timer = window.setInterval(tick, 5000);
      firm().first(() => { const box = at ? win.body.querySelector<HTMLElement>(`.deal[data-code='${at}']`) : null, go_ = (box ?? win.body).querySelector<HTMLElement>(box ? '.row > button:not(:disabled)' : '.deal > .row > button:not(:disabled)'); if (box && !go_) box.tabIndex = -1; (go_ ?? box ?? win.top.querySelector<HTMLElement>('[aria-pressed=true]'))?.focus({ preventScroll: !box }); }); // with no card in sight, the page that is open has it
    },
    /** The page from which a motor came to the range. */ visit(g: Guest) { this.open('week'); league.visit(g); },
    close: win.close, career, keep, /** Sends a delivered motor to the weekly table. The words for the debrief, or null. */ /** What the weekly table has to say to a player who comes back. */ back: league.back, league: league.deliver,
    /** The date of the daily contract that a code is, if it is that of today or, just after midnight, of yesterday. */
    dailyDate(code: string) { for (const t of [Date.now(), Date.now() - 864e5]) { const d = dayOf(t), q = dailyOf(d); if (codeFor(q.level, q.seed) === tidyCode(code)) return d; } return undefined; },
  };
}
