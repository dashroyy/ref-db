// The weekly fly-off on the page: its card on the Contracts board, entering a motor, watching the field as it stands, the final when the week is over, and the finals of past weeks on the Career page.
// The rules are in src/lib/game/flyoff.ts, the picture in flyoffscene.ts, and the service keeps the books of who entered (service/src/flyoff.ts). Without a service, or with one from before the fly-off, the field is the
// rivals and the player. No name and no motor is sent before the player presses "Enter". Everything that a person typed goes in as text, never as HTML.
//
//   makeFlyoff(hooks)   card(): the card for the board; career(): the finals for the Career page; start(): once, when the page is there: a final that is owed is settled, and a notice offers its cut scene
//                       bench(d, checked, sound): the fly-off on the bench, while a motor of the week's class stands in the sandbox: after every check how high it would fly and where it would stand, and the key that enters it
//                       practice(from): the field as it stands, flown with new luck and the player's own rocket body; it brings nothing and is kept nowhere
//   prizes()            the prize money of all finals, £, for the accounts and for the cash that buys machines
import { AWARDS } from '../lib/game/awards.ts';
import { codeOf, readShared } from '../lib/game/community.ts';
import { sayWhy } from '../lib/game/contractwords.ts';
import { pounds, sayWeek } from '../lib/game/company.ts';
import { FIELD, FLYOFF_KEY, PRIZES, asksOf, bodyOf, check, checkSteps, classOf, endOf, enterKey, entryNow, fieldOf, firmsOf, mayHave, metres, nth, owed, prizesOf, ranked, readFlight, readListing, readStore, rewardOf, rivalRows, rivalSteps, sayClass, sayStanding, seenFinal, sending, sentRows, settle, stageOf, standingIn, starterOf, storeText, taken, unsent, weekAt, weekBefore, withBody, withEntry, withPaint, type Checked, type Final, type FlyClass, type Flight, type Placed, type Row, type Store } from '../lib/game/flyoff.ts';
import { sayBody, sayReport, sayRow } from '../lib/game/raceshow.ts';
import { paintsOf, readMark, type Mark } from '../lib/game/mark.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { cleanName } from '../lib/game/naming.ts';
import { GENERATOR } from '../lib/game/orders.ts';
import { PLAIN_BODY, bodyCode, hasRace, newSeed, raceField, type Body, type Weather } from '../lib/game/raceday.ts';
import { rivalPaint } from '../lib/game/rocketpaint.ts';
import { motorSection } from '../lib/game/sketch.ts';
import { pause } from '../lib/game/waiting.ts';
import { patch } from './awards.ts';
import { h, idle, svg } from './dom.ts';
import { showFlyoff, type Ranked, type RangeStage, type ShowDay, type ShowRow, type ShowSound } from './flyoffscene.ts';
import { tally } from './found.ts';
import { paintShop } from './paintshop.ts';
import { raceBox } from './racecard.ts';
import { NOSES, finAngles, noseAt } from './rocketbody.ts';

export interface FlyHooks {
  service: string; /** The company of this browser: its name, '' while it has none, its logo, and the code of its paint, if it has one of its own. */ company(): { name: string; mark: Mark; paint?: string }; /** The window for the name and the logo. `then`: when it has closed. */ found(then: () => void): void; logo(m: Mark, size: number): Node;
  /** The motor on the bench. */ bench(): MotorDesign; /** Puts a motor on the bench of the sandbox, with a line that says what it is. */ open(d: MotorDesign, say: string): void; /** The key of the company on the weekly table, if it has joined: there its name is its own. */ table(): string;
  /** Fewer puffs and clouds: the picture is on Low, or this is a phone. */ low(): boolean; /** Less movement is set. */ calm(): boolean; /** The sound of the game for the film, with the jet of a motor (the player's own; without one, the motor on the bench). `calm`: less movement is set, and only the podium is heard. */ sound?(d: MotorDesign | null, calm: boolean): ShowSound | undefined; /** The company paints its rocket: the code of the paint (rocketpaint.ts), or nothing for the one made from the logo. Without it there is no panel “Paint” on the card. */ wear?(code: string | undefined): void; /** Opens the board at the contracts. */ board(): void; now?(): number; /** The card of the bench is drawn again: what the fly-off says there has changed. */ again?(): void; /** A final has brought its prize: the money in hand is written anew. */ paid?(): void; /** The motor in the sandbox, if the sandbox is what the bench shows now. */ inSandbox?(): MotorDesign | null; /** Shows the bench: every window closed, on the Design page. */ show?(): void; /** The range of the game, for the cut scene to be filmed at. */ stage?(): RangeStage | null;
}
/** Why something was not done, in words that can be shown. `shut`: the service is an older one, without the fly-off. `never`: it will not be taken later either. `looks`: it is the name or the logo. */
type No = Error & { shut?: boolean; never?: boolean; looks?: boolean };
/** So many companies stand on the card with their heights. */
const MOST_IN = 10, RIVALS_KEY = 'refdb-motor-flyoff-rivals', OFF = 'The fly-off cannot be reached now.';
const left = (ms: number) => { const m = Math.max(0, Math.ceil(ms / 6e4)), d = Math.floor(m / 1440), hrs = Math.floor((m % 1440) / 60); return d ? `${d} ${d === 1 ? 'day' : 'days'} ${hrs} h` : hrs ? `${hrs} h ${m % 60} min` : `${m} min`; };
/** The prize money of all finals, £. Until the page has made its fly-off, none. */
export let prizes = (): number => { try { return prizesOf(readStore(localStorage.getItem(FLYOFF_KEY))); } catch { return 0; } };

/** The picture on the card: the test rockets of the week's field, each in the colours of its firm, a moment after lift-off. Drawn, not rendered: the card is there at once. */
function banner(marks: Mark[]): SVGElement {
  const W = 320, H = 150, e = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fo-art', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMax slice' }), n = marks.length, id = `fo-sky-${Math.random().toString(36).slice(2, 7)}`;
  e.append(svg('defs', {}, svg('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': '#0d1930' }), svg('stop', { offset: 0.55, 'stop-color': '#2f66a8' }), svg('stop', { offset: 1, 'stop-color': '#a9c9e6' }))), svg('rect', { width: W, height: H, fill: `url(#${id})` }));
  for (const [x, y, r] of [[40, 22, 0.9], [96, 12, 0.6], [150, 30, 0.7], [214, 16, 0.9], [270, 34, 0.6], [300, 10, 0.8], [20, 48, 0.5]]) e.append(svg('circle', { cx: x, cy: y, r, fill: '#dfe8f5', opacity: 0.8 }));
  e.append(svg('path', { d: 'M0 128q40-16 84-6t88-4 148 2v30H0z', fill: '#dfe9f2', opacity: 0.55 }), svg('path', { d: 'M0 138q60-12 120-4t200-6v22H0z', fill: '#f2f6fa', opacity: 0.8 }));
  marks.forEach((m, i) => { const [A, B] = paintsOf(m), x = ((i + 0.5) * W) / n, lift = [58, 22, 74, 40, 88, 30, 64, 48][i % 8], y = 112 - lift, g = svg('g', { transform: `translate(${x.toFixed(1)} ${y})` });
    g.append(svg('path', { d: `M-3 20q-5 ${(lift + 26) / 2} -9 ${lift + 26}h24q-4-${(lift + 26) / 2} -9-${lift + 26}z`, fill: '#eef2f5', opacity: 0.82 }), svg('path', { d: 'M-2.200 19l2.200 9 2.200-9z', fill: '#ffb54a' }), svg('path', { d: 'M-3-8h6v27h-6z', fill: '#ecebe6' }), svg('path', { d: 'M-3-8q0-9 3-14 3 5 3 14z', fill: A }), svg('path', { d: 'M-3 13l-4 7h4zM3 13l4 7h-4z', fill: A }), svg('path', { d: 'M-3-4h6v2.500h-6z', fill: B ?? '#2b2f33' })); e.append(g); });
  return e;
}

/** What the fly-off says on the bench. `box`: for the card, under the note. `state`: the line over the keys at the foot. `blue`: "Enter" is the next step, so no other key is blue. */
export interface OnBench { box: Node[]; state: (Node | string)[]; blue: boolean }
/** The test rocket of a class with a motor in it, cut open along its axis, nose at the left, with the fins and the nose that the player has chosen. Every body holds as much: it is as long as the longest motor of the class and a bay for its instruments, so a short motor
 *  shows the room that it leaves. Drawn from the numbers of the design and of the class, in mm. */
const cuts = new WeakMap<MotorDesign, ReturnType<typeof motorSection>>(); // the card of the bench is drawn often for one design
function rocketPic(c: FlyClass, d: MotorDesign, body: Body): SVGElement {
  let m = cuts.get(d); if (!m) cuts.set(d, (m = motorSection(d))); const [mx, my, mw, mh] = m.box, D = 1000 * c.rocket.d, R = D / 2, tail = mx + mw, bay = tail - c.length - 0.012 * mw, front = bay - 1.5 * D, nose = NOSES[body.nose], far = front - NOSES.needle.long * R, fin = 0.8 * D, pad = 0.12 * D, f = (v: number) => +v.toFixed(1);
  const e = svg('svg', { viewBox: `${f(far - pad)} ${f(-R - fin - pad)} ${f(tail - far + 2 * pad)} ${f(2 * (R + fin + pad))}`, class: 'fo-rocket', role: 'img', 'aria-label': `Your test rocket, cut open, with this motor in it: ${sayBody(body)}` }), inner = svg('svg', { x: f(mx), y: f(my), width: f(mw), height: f(mh), viewBox: m.box.map(f).join(' '), class: 'fo-motor' }); inner.innerHTML = m.svg;
  const side = finAngles(body.fins).map((a) => ({ up: Math.cos(a), to: Math.sin(a) })).sort((p, q) => p.to - q.to), edge = Array.from({ length: 21 }, (_, i) => { const u = 1 - (1 - i / 20) ** 1.6; return [front - nose.long * R * u, R * noseAt(nose, u)]; }); // the fins as they are seen from the side: those that do not stand in the plane of the cut look shorter
  e.append(...side.map(({ up }) => svg('path', { class: 'fo-fins', d: `M${f(tail - 1.7 * D)} ${f(-R * up)}L${f(tail - 0.5 * D)} ${f(-(R + fin) * up)}H${f(tail)}V${f(-R * up)}z` })),
    svg('path', { class: 'fo-skin', d: `M${f(tail)} ${f(-R)}${edge.map(([x, y]) => `L${f(x)} ${f(-y)}`).join('')}${[...edge].reverse().map(([x, y]) => `L${f(x)} ${f(y)}`).join('')}L${f(tail)} ${f(R)}z` }), svg('path', { class: 'fo-bay', d: `M${f(front)} ${f(-R)}V${f(R)}M${f(bay)} ${f(-R)}V${f(R)}` }), inner);
  return e;
}

export function makeFlyoff(hooks: FlyHooks) {
  const now = hooks.now ?? Date.now, on = !!hooks.service; let mem = readStore(null), kept = true, shut = false, busy = '', said = '', bad = false, seen: Checked | null = null, seenFor = '', listing: { week: string; rows: Row[]; count: number; at: number; final: boolean; seed?: string } | null = null, tagOf = '', noted = '', draft: Body = PLAIN_BODY; // draft: the body that is chosen while no motor is entered yet
  const boxes = new Set<HTMLElement>(), lists = new Set<HTMLElement>();
  // what this browser keeps: read again before each change, because another tab may have changed it too
  const store = (): Store => { if (kept) try { mem = readStore(localStorage.getItem(FLYOFF_KEY)); } catch { kept = false; } return mem; }, keep = (s: Store) => { mem = s; try { localStorage.setItem(FLYOFF_KEY, storeText(s)); } catch { kept = false; /* a private window: it holds for this visit */ } };
  const key = () => { if (!store().key) keep({ ...mem, key: [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join('') }); return mem.key; };
  /** The public tag of this browser, as the service works it out: the start of the hash of its key. */
  const tag = async () => { if (tagOf || !store().key) return tagOf; try { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(mem.key)); tagOf = [...new Uint8Array(d)].map((v) => v.toString(16).padStart(2, '0')).join('').slice(0, 12); } catch { /* no hash here: its row comes from this browser then */ } return tagOf; };
  prizes = () => prizesOf(store());
  /** One question to the service. It throws a refusal. */
  const ask = async <T>(what: string, body?: object, fresh = false): Promise<T> => {
    const no = (text: string, how: Partial<No> = {}): No => Object.assign(new Error(text), how); let r: Response; try { r = await fetch(`${hooks.service}/${what}`, { method: body ? 'POST' : 'GET', cache: fresh ? 'reload' : 'default', ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(25_000) }); } catch { throw no(OFF); }
    const a = await r.json().catch(() => null) as (T & { error?: string }) | null; if (r.status === 404 && (!a || a.error === 'Not found.')) throw no(OFF, { shut: true }); // a service from before the fly-off: it goes live a little before the page, or after it
    if (!r.ok || !a) throw no(a?.error || OFF, { never: r.status === 400, looks: r.status === 409 || r.status === 422 }); if (body && !('off' in body) && !Number.isFinite((a as { top?: unknown }).top)) throw no(OFF); /* an answer, but not one of the fly-off: the entry stays to be sent */ return a;
  };

  // ---- the rivals of a week: sized and flown here, a little at a time, and kept for the week ----
  const rivalsHeld = new Map<string, Row[]>(), waiting = new Map<string, ((rows: Row[]) => void)[]>();
  const rivals = (week: string, then: (rows: Row[]) => void) => {
    const had = rivalsHeld.get(week); if (had) return then(had); const w = waiting.get(week); if (w) return void w.push(then); waiting.set(week, [then]);
    const done = (rows: Row[]) => { rivalsHeld.set(week, rows); const all = waiting.get(week) ?? []; waiting.delete(week); for (const f of all) f(rows); };
    try { const q = JSON.parse(localStorage.getItem(RIVALS_KEY) ?? 'null') as { v?: unknown; weeks?: Record<string, unknown[]> } | null, rows = q?.v === GENERATOR && Array.isArray(q.weeks?.[week]) ? q.weeks![week].flatMap((r): Row[] => { const o = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>, flight = readFlight(o.flight), name = cleanName(o.name); return flight && name && typeof o.id === 'string' ? [{ id: o.id.slice(0, 40), name, mark: readMark(o.mark), flight, at: 0, rival: true, ...(typeof o.say === 'string' ? { say: o.say.slice(0, 80) } : {}) }] : []; }) : []; if (rows.length) return done(rows); } catch { /* they are worked out again */ }
    const steps = rivalSteps(classOf(week)), go = () => { const s = steps.next(); if (!s.done) return void idle(go); const rows = rivalRows(s.value); try { const q = JSON.parse(localStorage.getItem(RIVALS_KEY) ?? 'null') as { v?: unknown; weeks?: Record<string, unknown> } | null, weeks = q?.v === GENERATOR && q.weeks ? q.weeks : {}; weeks[week] = rows; for (const k of Object.keys(weeks).sort().slice(0, -3)) delete weeks[k]; localStorage.setItem(RIVALS_KEY, JSON.stringify({ v: GENERATOR, weeks })); } catch { /* a private window */ } done(rows); }; idle(go);
  };
  /** The flight of this browser's own entry, worked out here: for a field without a service, and for an entry that the service does not have. */
  const ownFlights = new Map<string, Flight | null>(), ownFlight = (week: string, code: string) => { const k = `${week} ${code}`; if (!ownFlights.has(k)) { const d = readShared(code); ownFlights.set(k, d ? check(classOf(week), d).flight : null); } return ownFlights.get(k) ?? null; };
  const ownRow = (week: string, code: string, at: number): Row | null => { const flight = ownFlight(week, code), c = hooks.company(); return flight ? { id: 'here', name: c.name || 'Your company', mark: c.mark, ...(c.paint ? { paint: c.paint } : {}), flight, at, own: true, ...bodyNow(week) } : null; };
  /** The rocket body of this browser for a week, as a part of its row: the service tells nobody a body before the race, and its own player knows it from here. */
  const bodyNow = (week: string): { body?: Body } => { const e = store().entry; return e?.week === week ? { body: bodyOf(e) } : {}; };

  /** The companies of a week as the service has them, with this browser's own row among them; without a service, that row alone. `final`: the week is over, and the service has said its last word, or there is none to ask.
   *  `seed`: that of its race day. A final without one, of a week that should have it, comes from a service of before race day: a newer one is waited for, a day at most, and then the week goes by the paper. */
  const companies = async (week: string, code: string | null, at: number, fresh = false): Promise<{ rows: Row[]; count: number; final: boolean; reached: boolean; seed?: string }> => {
    const over = endOf(week) <= now(), mine = code ? ownRow(week, code, at) : null, alone = (reached: boolean) => ({ rows: mine ? [mine] : [], count: mine ? 1 : 0, final: over, reached });
    if (!on || shut) return alone(true); if (listing && listing.week === week && !fresh && now() - listing.at < 30_000) return { rows: listing.rows, count: listing.count, final: listing.final, reached: true, seed: listing.seed };
    try { const t = await tag(), l = readListing(await ask<unknown>(`flyoff?${over ? `of=${week}&` : ''}${t ? `tag=${t}` : ''}`, undefined, fresh)); if (!l || l.week !== week) return alone(false); const rows = sentRows(l, t).map((r) => (r.own && !r.body && !l.final ? { ...r, ...bodyNow(week) } : r)), final = l.final && (!hasRace(week) || !!l.seed || now() > endOf(week) + 864e5); if (mine && !rows.some((r) => r.own)) rows.push(mine); listing = { week, rows, count: Math.max(l.count, rows.length), at: now(), final, seed: l.seed }; return { rows, count: listing.count, final, reached: true, seed: l.seed }; }
    catch (e) { if ((e as No).shut) { shut = true; return alone(true); } return alone(false); }
  };
  /** A field in its order: the companies, filled up to eight with the rivals of that week. */
  const fieldNow = (week: string, rows: Row[], then: (all: Placed[]) => void) => rivals(week, (r) => then(ranked(fieldOf(rows, r))));


  // ---- the cut scene ----
  const coat = (r: { id: string; paint?: string; rival?: true }) => { const code = r.paint ?? (r.rival ? rivalPaint(r.id) : undefined); return code ? { paint: code } : {}; };
  const toRow = (r: Omit<Placed, 'at'>): ShowRow => ({ id: r.id, name: r.name, mark: r.mark, place: r.place, flight: r.flight, own: !!r.own, rival: !!r.rival, ...(r.happened ? { happened: r.happened } : {}), ...(r.body ? { body: r.body } : {}), ...coat(r) }), toLine = (r: Omit<Placed, 'at'>): Ranked => ({ place: r.place, name: r.name, mark: r.mark, top: r.flight.top, fail: !!r.flight.fail, own: !!r.own, rival: !!r.rival, line: sayRow(r), ...(r.paperPlace ? { paperPlace: r.paperPlace } : {}) });
  const rowsFor = (all: Placed[]): { rows: ShowRow[]; ranking: Ranked[] } => ({ rows: stageOf(all).map(toRow), ranking: all.map(toLine) });
  /** What the film and the ranking say of a race day. */
  const dayFor = (all: readonly Omit<Placed, 'at'>[], weather: Weather, practice: boolean, count: number, best: ShowDay['best'], fresh?: () => void): ShowDay => { const own = all.find((r) => r.own), shown = new Set(stageOf(all as Placed[]).map((r) => r.id)); return { weather, practice, report: own ? sayReport(own, weather) : '', best, rest: all.filter((r) => !shown.has(r.id)).map((r) => r.flight), count, ...(fresh ? { fresh } : {}) }; };
  const soundFor = (code: string | null | undefined) => hooks.sound?.(code ? readShared(code) : null, hooks.calm());
  /** What a place in a final has brought, for the foot of its ranking. */
  const rewardNodes = (f: Final): Node[] => {
    const r = rewardOf(f.place), won = AWARDS.filter((a) => a.key === 'flown' || (f.place <= 3 && a.key === 'podium') || (f.place === 1 && a.key === 'champion'));
    return [h('div', { className: 'fo-reward' }, h('div', { className: 'fo-patches' }, ...won.map((a) => patch(a, true, 58))), h('div', {}, h('b', {}, `You finished ${nth(f.place)} of ${f.of}, at ${metres(f.top).replace(' ', '\u00a0')}.`), h('span', {}, r.prize ? `Prize money: ${pounds(r.prize)}, in your accounts. ` : '', r.opens.length ? `New in the logo maker: ${r.opens.map((q) => q.name.toLowerCase()).join(', ')}. New for the paint of your rocket: dazzle.` : f.place > 3 ? `The first three win ${pounds(PRIZES[2])} or more, and new colours for the logo.` : '')))];
  };
  /** The field as it stands, with the player's own motor in it. */
  const watchNow = async () => {
    const e = entryNow(store(), now()); if (!e || busy) return; busy = 'field'; paint(); const c = await companies(e.week, e.code, e.at);
    fieldNow(e.week, c.rows, (all) => { busy = ''; paint(); if (!all.some((r) => r.own)) { say('Your motor could not be flown here. Enter it again.', true); return; } const q = rowsFor(all); tally('flyoff-watched'); showFlyoff({ ...q, all: q.ranking, title: 'Weekly fly-off', sub: `${classOf(e.week).od} mm class, ${sayWeek(e.week)}. The field so far${c.reached ? '' : ', without the other companies: the service cannot be reached'}`, final: false, low: hooks.low(), calm: hooks.calm(), logo: hooks.logo, sound: soundFor(e.code), closed: () => hooks.board(), improve, stage: hooks.stage, motor: readShared(e.code) }); });
  };
  /**
   * A practice race: the field as it stands, with new luck each time, the player's own body, and bodies by lot for the others, because theirs are secret and nobody is sent them. It brings nothing and is kept nowhere.
   * `from` the card the entry flies, or else the motor on the bench if it may be entered, or else a plain one, so that anybody can see on the first day what a race is like; from the bench it is the motor that stands there.
   */
  const practice = async (from: 'card' | 'bench' = 'card') => {
    if (busy) return; const t = now(), week = weekAt(t), c = classOf(week), e = entryNow(store(), t), co = hooks.company(), body = e ? bodyOf(e) : draft, code = codeOf(hooks.bench()), here = flown.get(`${week} ${code}`) ?? (seenFor === `${week} ${code}` ? seen : null); busy = 'field'; paint(); await new Promise((done) => setTimeout(done, 30));
    const ready = here?.fits && here.flight ? { code, flight: here.flight } : null, own = (from === 'bench' && ready) || (e && ((f) => (f ? { code: e.code, flight: f } : null))(ownFlight(week, e.code))) || ready || ((d) => { const f = d && check(c, d).flight; return d && f ? { code: codeOf(d), flight: f, plain: true } : null; })(starterOf(c)); if (!own) { busy = ''; say('No motor can fly here now. Enter one first.', true); return; }
    const field = await companies(week, e?.code ?? null, e?.at ?? 0), mine: Row = { id: 'here', name: co.name || 'Your company', mark: co.mark, ...(co.paint ? { paint: co.paint } : {}), flight: own.flight, at: e?.at ?? t, own: true, body }, others = field.rows.filter((q) => !q.own), which = 'plain' in own ? 'with a plain motor for you, as you have none in it yet' : e && own.code === e.code ? 'with your entry' : 'with the motor on your bench';
    rivals(week, (r) => { busy = ''; paint(); tally('flyoff-practice'); const { race, all } = raceField(week, fieldOf([mine, ...others], r), newSeed(), true), q = rowsFor(all), best = all.find((x) => x.paperPlace === 1);
      showFlyoff({ rows: q.rows, all: q.ranking, title: 'Weekly fly-off', sub: `${c.od} mm class, practice race ${which}${field.reached ? '' : '. The other companies are missing: the service cannot be reached'}`, final: false, low: hooks.low(), calm: hooks.calm(), logo: hooks.logo, sound: soundFor(own.code), closed: () => (from === 'bench' ? hooks.show?.() : hooks.board()), ...('plain' in own ? {} : { improve }), stage: hooks.stage, motor: readShared(own.code),
        day: dayFor(all, race.weather, true, all.length, best ? { name: best.name, mark: best.mark, top: best.paper ?? best.flight.top } : null, () => void practice(from)) }); });
  };
  /** The whole field of a final with more rockets than this browser keeps for its film: as it was settled a moment ago, or flown once more from the seed of the service, which gives the same race. Undefined if it cannot be had within some seconds: then the kept ones stand alone. */
  const whole = new Map<string, Placed[]>(), wholeOf = async (f: Final): Promise<Placed[] | undefined> => {
    if (!f.race || f.of <= f.rows.length || whole.has(f.week)) return whole.get(f.week); const c = await Promise.race([companies(f.week, null, 0), new Promise<null>((done) => setTimeout(() => done(null), 6000))]); listing = null; if (c?.seed !== f.race.seed) return undefined;
    const all = raceField(f.week, fieldOf(c.rows, []), f.race.seed).all; if (all.find((r) => r.own)?.place !== f.place) return undefined; whole.set(f.week, all); return all;
  };
  /** The final of a week that is kept, once more. */
  const watchFinal = async (f: Final) => {
    if (!f.rows.length || busy === 'field') return; busy = 'field'; tally('flyoff-final'); keep(seenFinal(store(), f.week)); dropNote(); paint(); const many = await wholeOf(f).catch(() => undefined); busy = ''; paint();
    const kept_ = [...f.rows].sort((a, b) => a.place - b.place || (a.own ? -1 : 0)), rows = kept_.map(toRow), flew = many ?? kept_, all = flew.map(toLine);
    showFlyoff({ rows, all, title: 'Weekly fly-off', sub: `${classOf(f.week).od} mm class, ${sayWeek(f.week)}. The final`, final: true, low: hooks.low(), calm: hooks.calm(), logo: hooks.logo, reward: () => rewardNodes(f), sound: soundFor(null), closed: () => hooks.board(), stage: hooks.stage, motor: null, ...(f.race ? { day: dayFor(flew, f.race.weather, false, f.of, { name: f.race.best.name, mark: f.race.best.mark, top: f.race.best.paper }) } : {}) });
  };

  // ---- the turn of the week: a final that is owed is settled once, and a notice offers its cut scene ----
  let settling = false; const settleOwed = async () => {
    const week = owed(store(), now()), e = store().entry; if (!week || !e || settling) return; settling = true;
    try { const c = await companies(week, e.code, e.at, true); if (!c.reached && mayHave(e)) return; /* the service has the entry, and cannot be asked now: later */ if (!c.final) return;
      const seed = !hasRace(week) ? undefined : c.seed ?? (c.reached && on && !shut ? undefined : newSeed()); // the service has drawn the luck for everybody; without one, this browser does, once: what is settled stays
      await new Promise<void>((done) => fieldNow(week, c.rows, (paper) => { const all = seed ? raceField(week, paper, seed).all : paper, next = settle(store(), week, all, now(), seed, c.count); if (next !== mem) { keep(next); if (seed) whole.set(week, all); listing = null; note(next.finals.find((f) => f.week === week)!); paint(); hooks.paid?.(); } done(); })); } finally { settling = false; }
  };
  /** A small notice in the corner of the page: the fly-off of last week is over. It stays until the player has watched the final, or has closed it. */
  let noteBox: HTMLElement | null = null; const dropNote = () => { noteBox?.remove(); noteBox = null; };
  const note = (f: Final) => {
    if (noted === f.week || f.seen) return; noted = f.week; dropNote(); const r = rewardOf(f.place);
    noteBox = h('div', { className: 'fo-note', role: 'status' }, h('div', {}, h('small', {}, `Weekly fly-off, ${sayWeek(f.week)}`), h('b', {}, `The final is over. You finished ${nth(f.place)} of ${f.of}.`), h('span', {}, r.prize ? `${pounds(r.prize)} prize money is in your accounts.` : 'Watch how it went.')),
      h('div', { className: 'row' }, h('button', { type: 'button', className: 'quiet', textContent: 'Later', onclick: () => { keep(seenFinal(store(), f.week)); dropNote(); paint(); } }), h('button', { type: 'button', className: 'main', textContent: 'Watch the final', onclick: () => void watchFinal(f) })));
    noteBox.setAttribute('popover', 'manual'); document.body.append(noteBox); try { (noteBox as HTMLElement & { showPopover(): void }).showPopover(); } catch { /* an older browser: it lies on the page */ }
  };

  // ---- entering ----
  const say = (t: string, wrong = false) => { said = t; bad = wrong; paint(); };
  /** Sends the entry of this browser, if the service does not have it yet, and again by itself after longer and longer waits if the service could not take it now. True if the field has changed. */
  let tries = 0, retry: ReturnType<typeof setTimeout> | undefined, turn: Promise<unknown> = Promise.resolve(); const send = (): Promise<boolean> => { const mine = turn.then(sendNow); turn = mine.catch(() => {}); return mine; }; // one after the other: of two shapes that are chosen quickly the last one counts
  const sendNow = async (): Promise<boolean> => {
    clearTimeout(retry);
    const e = entryNow(store(), now()); if (!on || shut || !e || !unsent(e)) return false; const c = hooks.company();
    keep(sending(store(), e)); try { const a = await ask<{ body?: unknown; paint?: unknown }>('flyoff', { token: key(), v: GENERATOR, week: e.week, name: c.name, mark: c.mark, code: e.code, body: bodyCode(bodyOf(e)), paint: e.paint ?? '', ...(hooks.table() ? { table: hooks.table() } : {}) }); keep(taken(store(), e, a.body, a.paint)); if (!e.sent) listing = null; /* another motor changes the field, and another body does not */ tries = 0; return true; }
    catch (err) { const no = err as No; if (no.shut) { shut = true; return false; } if (!no.never && !no.looks) retry = setTimeout(() => void send().then((done) => { if (done) { said = ''; renew(); } }), pause(++tries)); say(e.sent ? (no.message === OFF ? `${OFF} Your rocket is kept here, and the game sends it again by itself.` : no.message) /* only the body has not arrived */ : no.looks ? `${no.message} The button “Name and logo” is at the top of the Contracts window. Until then your motor flies against the rivals alone.` : no.never ? `${no.message} It flies against the rivals alone.` : `${no.message} Your motor is kept here, and the game sends it again by itself.`, true); return false; }
  };
  /** The card once more, and the companies of the week again if the field has changed: a new entry would else stand there without the others until the board is opened anew. */
  const renew = () => { paint(); const t = now(), e = entryNow(store(), t); if (on && !shut && !listing) void companies(weekAt(t), e?.code ?? null, e?.at ?? 0, true).then((c) => { if (c.reached) paint(); }); };
  /** The motor on the bench against the class, line by line. It takes a moment, in small steps. */
  const look = (then?: () => void) => {
    const d = hooks.bench(), c = classOf(weekAt(now())), id = `${c.week} ${codeOf(d)}`; if (busy) return; if (seenFor === id && seen) { flown.set(id, seen); paint(); then?.(); return; } busy = 'check'; said = ''; paint(); const steps = checkSteps(c, d);
    const go = () => { const s = steps.next(); if (!s.done) return void setTimeout(go, 12); seen = s.value; seenFor = id; busy = ''; if (flown.size > 24) flown.delete(flown.keys().next().value!); flown.set(id, seen); if (cur?.id !== id) { prev = cur; cur = { id, top: seen.fits && seen.flight && !seen.flight.fail ? seen.flight.top : (cur?.top ?? 0) }; } paint(); then?.(); }; setTimeout(go, 30);
  };
  const enter = () => {
    const named = () => { if (!hooks.company().name) return hooks.found(() => { if (hooks.company().name) enter(); }); look(() => { if (!seen?.fits || !seen.flight) return; const d = hooks.bench(), t = now(), had = entryNow(store(), t); if (had && seen.flight.top > had.top && !seen.flight.fail) tally('flyoff-bettered'); keep(withEntry(store(), codeOf(d), seen.flight.top, t)); keep(withPaint(store(), hooks.company().paint, t)); if (!had) keep(withBody(store(), draft, t)); ownFlights.set(`${weekAt(t)} ${codeOf(d)}`, seen.flight); tally('flyoff-entered'); listing = null; say(''); void send().then(() => renew()); }); }; named();
  };
  /** Another body: it needs no new check. It is sent a moment later, so that somebody who tries several sends one. */
  let soon: ReturnType<typeof setTimeout> | undefined; const sendSoon = () => { clearTimeout(soon); soon = setTimeout(() => void send().then((done) => { if (done) renew(); }), 1500); };
  /** The company has painted its rocket anew: the entry wears it too. */
  const repaint = () => { const e = entryNow(store(), now()), code = hooks.company().paint; if (!e || (e.paint ?? '') === (code ?? '')) return; keep(withPaint(store(), code, now())); paint(); sendSoon(); };
  const choose = (p: Body) => { if (!entryNow(store(), now())) { draft = p; paint(); return; } keep(withBody(store(), p, now())); tally('flyoff-body'); if (said && bad) said = ''; paint(); sendSoon(); };
  const withdraw = async () => { const e = entryNow(store(), now()); if (!e) return; draft = bodyOf(e); keep({ ...store(), entry: null }); listing = null; say('Your motor is out of the fly-off. You can enter another one until Sunday night.'); if (on && !shut && mayHave(e)) { tries = 0; await takeBack(); } };
  /** The service is told too, again and again if it must be, unless another motor has been entered meanwhile. */
  const takeBack = async (): Promise<void> => { clearTimeout(retry); if (entryNow(store(), now())) return; try { await ask('flyoff', { token: key(), off: true }); tries = 0; renew(); } catch { retry = setTimeout(() => void takeBack(), pause(++tries)); } };
  const starter = () => { const c = classOf(weekAt(now())); busy = 'starter'; paint(); setTimeout(() => { const d = starterOf(c); busy = ''; if (d) { hooks.open({ ...d, name: `Fly-off ${c.od}` }, `A plain motor for this week’s fly-off: ${c.od} mm, at most ${c.length.toLocaleString('en-GB')} mm and ${c.mass} kg. Make it fly higher.`); seen = null; } else say('No motor could be drawn up. Set the case diameter in the sandbox yourself.', true); paint(); }, 30); };

  // ---- on the bench: while a motor of the week's class stands in the sandbox, the fly-off is there with it ----
  // A check of the bench is followed by the check against the class (about 150 ms, in steps). What it found is kept for the last few motors, so that Undo shows a height at once.
  const flown = new Map<string, Checked>(), wanted = new Set<string>(); let due = '', cur: { id: string; top: number } | null = null, prev: { id: string; top: number } | null = null;
  /** To the rocket on the card. */ const toShape = () => { hooks.board(); let tries_ = 0; const go = () => { const at = [...boxes].find((b) => b.isConnected)?.querySelector('.fo-body'); if (at?.getClientRects().length) { at.scrollIntoView({ block: 'start' }); at.querySelector<HTMLInputElement>('input:checked')?.focus({ preventScroll: true }); } else if (++tries_ < 20) setTimeout(go, 50); }; go(); };
  const again = () => hooks.again?.(), fromBench = (go: () => void) => () => { go(); again(); };
  const bench = (d: MotorDesign, checked: boolean, sound: boolean): OnBench | null => {
    const t = now(), week = weekAt(t), c = classOf(week); if (d.caseOd !== c.od) return null;
    const code = codeOf(d), id = `${week} ${code}`, e = entryNow(store(), t), same = !!e && e.code === code, got = flown.get(id) ?? null, working = busy === 'check' || due === id;
    if (checked && !got && !working) { due = id; setTimeout(() => { if (due !== id) return; due = ''; if (codeOf(hooks.bench()) !== code) return; look(() => { if (on && !shut && !(listing && listing.week === week && now() - listing.at < 30_000)) void companies(week, e?.code ?? null, e?.at ?? 0).then((q) => { if (q.reached) again(); }); }); }, 0); } // the answer of the service brings the companies of the week into the field
    if (!rivalsHeld.has(week) && !wanted.has(week)) { wanted.add(week); let here = true; rivals(week, () => { if (!here) again(); }); here = false; } const held = rivalsHeld.get(week); // worked out when the page has a moment (a second or two, once a week), and then the card is drawn again
    const fl = got?.fits ? got.flight : null, st = fl && held ? standingIn(fl, listing && listing.week === week ? listing.rows : [], held) : null, key = got && fl ? enterKey({ fits: true, top: fl.top, fail: fl.fail, same, entry: e ? e.top : null }) : null, diff = fl && !fl.fail && prev && cur?.id === id ? fl.top - prev.top : 0;
    const head = h('div', { className: 'fo-here-h' }, h('b', {}, 'Weekly fly-off'), h('span', {}, `${c.od} mm class · ends in ${left(endOf(week) - t)}`)), pic = h('figure', { className: 'fo-here-pic' }, rocketPic(c, d, e ? bodyOf(e) : draft), h('figcaption', {}, `The test rocket weighs the same for everybody: ${c.rocket.mass} kg without the motor. The motor may be ${c.length.toLocaleString('en-GB')} mm long and weigh ${c.mass} kg loaded. `, h('button', { type: 'button', className: 'textual', textContent: 'Rules and prizes', onclick: () => hooks.board() })));
    const rows = st && fl && held ? ranked(fieldOf([...(listing && listing.week === week ? listing.rows.filter((r) => !r.own) : []), { id: 'bench', name: 'This motor', mark: hooks.company().mark, flight: fl, at: Number.MAX_SAFE_INTEGER, own: true }], held)) : [];
    const field = rows.length ? [h('details', { className: 'fo-here-field', 'data-k': 'fly-field' }, h('summary', {}, hasRace(week) ? 'The field so far, on paper' : 'The field so far'), h('ol', {}, ...rows.map((r) => h('li', { className: `${r.own ? 'own' : ''}${r.flight.fail ? ' failed' : ''}` }, h('span', { className: 'n' }, nth(r.place)), hooks.logo(r.mark, 18), h('b', {}, h('bdi', {}, r.name)), h('span', { className: 'n' }, r.flight.fail ? 'motor fails' : metres(r.flight.top))))))] : [];
    const missed = got ? got.lines.filter((l) => !l.pass) : [], result: Node[] = !got ? [h('p', { className: 'hint', 'data-k': 'fly-say' }, working ? 'Working out the flight …' : checked ? 'One moment …' : cur ? 'The design has changed. Check it again, and this box says how high it flies now.' : 'This motor is of this week’s class. Check it, and this box says how high it carries the test rocket.')]
      : !got.fits || !fl ? [h('p', { className: 'fo-verdict no', 'data-k': 'fly-say' }, h('b', {}, 'Not for the fly-off yet. '), missed.length > 1 ? `${missed.length} lines of the class are missed.` : got.why || 'It bursts on the stand at 20 °C.'), ...(missed.length > 1 ? [h('ul', { className: 'fo-lines', 'data-k': 'fly-lines' }, ...missed.map((l) => h('li', { className: 'no' }, h('span', {}, ...idOfLine(c, l.key), l.label), h('b', { className: 'n' }, l.is), h('small', { className: 'n' }, l.limit))))] : [])]
      : [h('p', { className: `fo-here-top${fl.fail ? ' no' : ''}`, 'data-k': 'fly-say' }, h('small', {}, fl.fail ? 'It would fail in this week’s flight, at' : hasRace(week) ? 'Would fly to, on paper' : 'Would fly to'), h('b', { className: 'n' }, metres(fl.top)), ...(st ? [h('span', {}, sayStanding(st))] : [])),
        ...(fl.fail ? [h('p', { className: 'hint', 'data-k': 'fly-fail' }, `It may be entered, but its motor would go out after ${fl.fail.toFixed(1)} s: of such motors ${Math.round(100 * got.lost)} in 100 are lost, and this week’s draw is against it. Inspect more, or build it stronger.`)] : []),
        ...(diff || (e && !fl.fail) ? [h('p', { className: 'fo-here-diff', 'data-k': 'fly-diff' }, ...(diff && !(e && !same && diff === fl.top - e.top) ? [h('b', { className: `n ${diff > 0 ? 'up' : 'down'}` }, `${diff > 0 ? '+' : '−'}${metres(Math.abs(diff))}`), ' against your last check. '] : []), ...(same ? ['This motor is your entry.'] : e ? [`Your entry reaches ${metres(e.top)}${fl.fail ? '' : fl.top > e.top ? `: this one flies ${metres(fl.top - e.top)} higher` : fl.top < e.top ? `: this one flies ${metres(e.top - fl.top)} lower` : ', as this one does'}.`] : []))] : []),
        ...(checked && !sound ? [h('p', { className: 'hint', 'data-k': 'fly-days' }, 'The class is checked for 0 to +40 °C. The usual limits below are for −40 to +60 °C: they do not count in the fly-off.')] : []), ...field];
    const keys = h('div', { className: 'row', 'data-k': 'fly-keys' }, ...(hasRace(week) ? (got?.fits && fl ? [flyKey(same, 'bench')] : []) : e ? [h('button', { type: 'button', className: same ? 'main' : '', textContent: busy === 'field' ? 'Getting the field…' : 'Watch the fly-off so far', onclick: () => void watchNow() })] : []), ...(key && !key.off ? [h('button', { type: 'button', className: key.main ? 'main' : '', textContent: key.text, onclick: fromBench(enter) })] : []));
    const state: (Node | string)[] = !got ? [checked || working ? 'Working out the flight …' : 'A motor of this week’s fly-off class. Check it to see how high it would fly.'] : !got.fits || !fl ? [h('span', { className: 'bad' }, 'Not for the fly-off yet.'), ` ${got.why}`] : fl.fail ? [h('span', { className: 'bad' }, 'It would fail in this week’s flight.'), ' Inspect more, or build it stronger.'] : [h('span', { className: 'ok' }, `Would fly to ${metres(fl.top)}`), st ? `: ${sayStanding(st)}.` : '.', same ? ' It is your entry.' : ''];
    return { box: [h('section', { className: 'fo-here', 'data-k': 'fly', 'aria-label': 'Weekly fly-off' }, head, pic, ...result, ...(said ? [h('p', { className: `hint${bad ? ' bad' : ''}`, 'data-k': 'fly-said', role: 'status' }, said)] : []), ...(hasRace(week) && got?.fits && fl ? [h('p', { className: 'hint', 'data-k': 'fly-body' }, 'Your rocket for race day: ', h('b', {}, sayBody(e ? bodyOf(e) : draft)), '. ', h('button', { type: 'button', className: 'textual', textContent: 'Shape it', onclick: () => toShape() }))] : []), ...(keys.childElementCount ? [keys] : []))], state, blue: (!!key?.main || same) && !working }; // entered: the film of the field is the next step
  };
  /** After the ranking of the field so far: back to the bench, to make the motor fly higher. A motor of the class that is in the sandbox stays; else the entry goes there, as one step of Undo. */
  const improve = () => { tally('flyoff-improve'); const e = entryNow(store(), now()), c = classOf(weekAt(now())), there = hooks.inSandbox?.(), d = e ? readShared(e.code) : null; if (there && there.caseOd === c.od) return hooks.show?.(); if (d) hooks.open({ ...d, name: `Fly-off ${c.od}` }, `Your entry for this week’s fly-off: it reaches ${metres(e!.top)}. Make it fly higher, check it, and enter it in its place.`); else hooks.show?.(); };

  // ---- the card ----
  /** What a motor shall do to be entered, as numbered requirements like those of a contract. Folded: the three that make the class stand over it as figures. */
  let asksOpen = false; const idOfLine = (c: FlyClass, key: string) => { const d = asksOf(c).find((q) => q.key === key); return d ? [h('small', { className: 'rid' }, d.id)] : []; };
  const asksBox = (c: FlyClass) => { const all = asksOf(c); return h('details', { className: 'fo-asks', open: asksOpen, ontoggle: (e: Event) => { asksOpen = (e.currentTarget as HTMLDetailsElement).open; } }, h('summary', {}, `The ${all.length} requirements`), h('ol', {}, ...all.map((d) => h('li', {}, h('span', { className: 'rid' }, d.id), h('span', {}, h('b', {}, `${d.name}. `), d.shall, ...(d.why ? [h('small', { className: 'why' }, sayWhy(d))] : [])))))); };
  /** The key that flies a practice race. */
  const flyKey = (main: boolean, from: 'card' | 'bench') => h('button', { type: 'button', className: main ? 'main' : '', textContent: busy === 'field' ? 'Getting the field…' : 'Fly a practice race', onclick: () => void practice(from) });
  const races = new WeakMap<HTMLElement, { week: string; shop?: ReturnType<typeof paintShop> } & ReturnType<typeof raceBox>>(); let tried: string | null = null; // tried: a paint with a look that is still locked, on the drawing alone
  const bodyHere = () => { const e = entryNow(store(), now()); return e ? bodyOf(e) : draft; }, shopFor = (into: HTMLElement, tools: HTMLElement) => paintShop(into, tools, { now: () => hooks.company(), wear: (code) => { hooks.wear!(code); tally('flyoff-paint'); repaint(); }, show: (code) => { tried = code; for (const b of boxes) show(b); } });
  /** The drawing, the keys and the paint of the rocket on the card, as they are now. */
  const show = (box: HTMLElement) => { const race = races.get(box), co = hooks.company(); if (!race) return; race.set({ body: bodyHere(), entered: !!entryNow(store(), now()), name: co.name || 'Your company', mark: co.mark, calm: hooks.calm(), paint: tried ?? co.paint }); race.shop?.sync(); };
  const fill = (box: HTMLElement) => {
    const t = now(), week = weekAt(t), c = classOf(week), e = entryNow(store(), t), last = store().finals[0], [what, wins] = sayClass(c), firms = firmsOf(c), d = hooks.bench(), fitsNow = d.caseOd === c.od, id = `${week} ${codeOf(d)}`, checked = seenFor === id ? seen : null, same = !!e && e.code === codeOf(d);
    const facts = h('dl', { className: 'fo-facts' }, ...([['Case', `${c.od} mm`], ['Length, at most', `${c.length.toLocaleString('en-GB')} mm`], ['Loaded, at most', `${c.mass} kg`], ['Ends in', left(endOf(week) - t)]] as const).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', { className: 'n' }, b))));
    const lines = checked ? h('ul', { className: 'fo-lines' }, ...checked.lines.map((l) => h('li', { className: l.pass ? 'ok' : 'no' }, h('span', {}, ...idOfLine(c, l.key), l.label), h('b', { className: 'n' }, l.is), h('small', { className: 'n' }, l.limit)))) : null;
    const verdict = checked ? h('p', { className: `fo-verdict ${checked.fits && !checked.flight?.fail ? 'ok' : 'no'}` }, checked.fits && checked.flight ? (checked.flight.fail ? `It may be entered, but in this week’s flight it would fail after ${checked.flight.fail.toFixed(1)} s: of such motors ${Math.round(100 * checked.lost)} in 100 are lost. Inspect more, or build it stronger.` : `It may be entered. It would carry the test rocket to ${metres(checked.flight.top)}.`) : checked.why) : null;
    const bench = h('div', { className: 'fo-bench' }, h('h4', {}, 'The motor on your bench'), ...(lines ? [lines, verdict!] : [h('p', { className: 'hint' }, fitsNow ? 'Check it against the class. Nothing is sent.' : `Its case is ${d.caseOd} mm, and the class is ${c.od} mm. Start from a plain motor of the class, or set the diameter in the sandbox.`)]),
      h('div', { className: 'row' }, h('button', { type: 'button', textContent: busy === 'starter' ? 'Drawing it up…' : 'Start a motor of this class', onclick: starter }), ...(fitsNow && !checked ? [h('button', { type: 'button', textContent: busy === 'check' ? 'Checking…' : 'Check it', onclick: () => look() })] : []),
        ...(checked?.fits ? [h('button', { type: 'button', className: 'main', textContent: same ? 'This motor is entered' : e ? 'Enter it in place of yours' : 'Enter this motor', disabled: same, onclick: enter })] : [])), ...(on && checked?.fits && !same ? [h('p', { className: 'hint' }, 'If you enter, this motor and the name and the logo of your company are sent to the server of the fly-off, with the body and the paint of your rocket. Everyone can see the name, the logo, the paint and the flight, and the body only after the race.')] : []));
    const entered = e ? h('div', { className: 'fo-mine' }, h('h4', {}, 'Your entry'), h('p', {}, 'It reaches ', h('b', { className: 'n' }, metres(e.top)), `${hasRace(week) ? ' on paper' : ''}. Entered ${new Date(e.at).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}${on && !shut ? (e.sent ? '' : '. Not sent yet') : ''}.`),
      h('div', { className: 'row' }, h('button', { type: 'button', className: 'quiet', textContent: 'Take it back', onclick: () => void withdraw() }), hasRace(week) ? flyKey(true, 'card') : h('button', { type: 'button', className: 'main', textContent: busy === 'field' ? 'Getting the field…' : 'Watch the fly-off so far', onclick: () => void watchNow() }))) : h('div', { className: 'fo-mine' }, h('h4', {}, 'How it goes'), h('p', {}, hasRace(week) ? 'Enter one motor and shape the rocket around it. You may change both until Sunday night (UTC). Then the race is flown, once, and you can watch it here.' : 'Enter one motor. You may replace it until Sunday night (UTC). Then the final is flown, and you can watch it here.'), ...(hasRace(week) ? [h('div', { className: 'row' }, flyKey(!checked?.fits, 'card'))] : []));
    const flown_ = hasRace(week) ? [h('p', { className: 'hint' }, 'A practice race flies the field as it stands, with new luck each time. It brings no prize.')] : [];
    const inIt = listing && listing.week === week ? listing.count : 0, fill_ = firms.slice(0, Math.max(0, FIELD - inIt)); // only the rivals that fly: a company takes the place of one
    const held = listing && listing.week === week ? ranked(listing.rows.filter((r) => !r.rival)) : [], inList = held.filter((r, i) => i < MOST_IN || r.own), others = held.length && !held.every((r) => r.own) ? [h('ol', { className: 'fo-in', 'data-k': 'fly-in' }, ...inList.map((r) => h('li', { className: r.own ? 'own' : '' }, hooks.logo(r.mark, 18), h('b', {}, h('bdi', {}, r.name)), h('span', { className: 'n' }, r.flight.fail ? 'motor fails' : metres(r.flight.top)))), ...(held.length > inList.length ? [h('li', { className: 'more' }, `and ${held.length - inList.length} more`)] : []))] : []; // who is in it, and how high: a friend’s height is the best reason to change one’s own motor
    const field = h('div', { className: 'fo-field' }, h('small', {}, inIt ? `${inIt} ${inIt === 1 ? 'company has' : 'companies have'} entered.${fill_.length ? ` ${fill_.length === 1 ? 'One rival fills' : 'These rivals fill'} the field up to ${FIELD}:` : ''}` : `This week’s rivals:`), ...others, h('ul', {}, ...fill_.map((f) => h('li', { title: `${f.name}. ${f.say}.` }, hooks.logo(f.mark, 26), h('span', { className: 'sr' }, f.name)))));
    const kids = [h('div', { className: 'fo-pic' }, h('div', {}, banner([...firms.slice(0, 3).map((f) => f.mark), hooks.company().mark, ...firms.slice(3, 7).map((f) => f.mark)]), h('span', { className: 'fo-flag' }, 'This week’s big event')), h('dl', { className: 'fo-prizes' }, ...([['1st', `${pounds(PRIZES[0])}, the champion’s patch, three pairs of colours and three frames for your logo`], ['2nd, 3rd', `${pounds(PRIZES[1])} and ${pounds(PRIZES[2])}, a patch, a pair of colours and the dazzle pattern for your rocket`], ['Everyone', 'a patch for having flown, and metallic paint for your rocket']] as const).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))),
      h('div', { className: 'fo-what' }, h('h3', {}, 'Weekly fly-off', h('small', {}, sayWeek(week))), h('p', { className: 'fo-say' }, what, ' ', wins), facts, asksBox(c), field),
      h('div', { className: 'fo-do' }, entered, ...flown_, bench, ...(said ? [h('p', { className: `hint${bad ? ' bad' : ''}`, role: 'status' }, said)] : []), ...(last ? [h('p', { className: 'fo-last' }, `Last final, ${sayWeek(last.week)}: ${nth(last.place)} of ${last.of}. `, ...(last.rows.length ? [h('button', { type: 'button', className: 'textual', textContent: 'Watch it again', onclick: () => void watchFinal(last) })] : []))] : []))];
    // the rocket stays where it is while the rest is made anew: so it goes on turning, and the key that was pressed keeps the focus
    let race = races.get(box); if (!hasRace(week)) { box.replaceChildren(...kids); return; } if (!race || race.week !== week) { race = { week, ...raceBox(week, { pick: choose, ...(hooks.wear ? { paint: (into: HTMLElement, tools: HTMLElement) => { races.get(box)!.shop = shopFor(into, tools); } } : {}) }) }; tried = null; races.set(box, race); } if (race.node.parentNode !== box) box.replaceChildren(...kids, race.node); else { while (box.firstChild !== race.node) box.firstChild!.remove(); race.node.before(...kids); }
    show(box);
  };
  /** The card once more, with the focus where it was: on a key of the part that is made anew. The rocket keeps its own. */
  const refill = (b: HTMLElement) => { const at = document.activeElement, was = at instanceof HTMLElement && b.contains(at) ? at.textContent : null; fill(b); if (was && document.activeElement !== at) [...b.querySelectorAll('button')].find((q) => q.textContent === was)?.focus({ preventScroll: true }); };
  const paint = () => { again(); for (const b of boxes) if (b.isConnected) refill(b); else boxes.delete(b); for (const l of lists) if (l.isConnected) fillCareer(l); else lists.delete(l); };
  const fillCareer = (box: HTMLElement) => {
    const all = store().finals; box.replaceChildren(h('h3', {}, 'Weekly fly-offs'), all.length ? h('ul', { className: 'fo-past' }, ...all.map((f) => h('li', {}, h('b', { className: 'n' }, nth(f.place)), h('div', {}, h('b', {}, `${classOf(f.week).od} mm class, ${sayWeek(f.week)}`), h('small', {}, `Of ${f.of} rockets, at ${metres(f.top)}${f.prize ? `. Prize money ${pounds(f.prize)}` : ''}`)), ...(f.rows.length ? [h('button', { type: 'button', textContent: 'Watch', 'aria-label': `Watch the final of ${sayWeek(f.week)}`, onclick: () => void watchFinal(f) })] : [h('span', {})])))) : h('p', { className: 'hint' }, 'None yet. Enter a motor in the weekly fly-off on the Contracts page, and its final stands here on Monday.'));
  };
  if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === FLYOFF_KEY) { paint(); hooks.paid?.(); } });

  return {
    /** The card for the Contracts board. It brings itself up to date while it is on the page. */
    card(): HTMLElement { const box = h('article', { className: 'fo-card', 'aria-label': 'Weekly fly-off' }); boxes.add(box); fill(box); void settleOwed(); const e = entryNow(store(), now()); if (on && !shut) void (async () => { const changed = await send(); const c = await companies(weekAt(now()), e?.code ?? null, e?.at ?? 0, changed); if (c.reached && box.isConnected) refill(box); })(); rivals(weekAt(now()), () => {}); return box; },
    /** The finals of past weeks, for the Career page. */
    career(): HTMLElement { const box = h('section', { className: 'fo-career', 'aria-label': 'Weekly fly-offs' }); lists.add(box); fillCareer(box); return box; },
    /** Once, when the page is there: an entry that the service does not have yet is sent, some seconds later; a final that is owed is settled; one that nobody has watched yet is offered again; and the week before is looked at as soon as the service answers. */
    start() { const s = store(), open = s.finals.find((f) => !f.seen && f.rows.length && f.week === weekBefore(weekAt(now()))); if (open) note(open); if (owed(s, now())) void settleOwed(); const e = entryNow(s, now()); if (on && e && unsent(e)) retry = setTimeout(() => void send(), 1e4 * (0.5 + Math.random())); setInterval(() => { if (!document.hidden && owed(store(), now())) void settleOwed(); }, 60_000); },
    /** The fly-off on the bench, for the card of the sandbox: null unless the motor has the diameter of the week's class. `checked`: the bench has just checked this very design. `sound`: and it met the usual limits. */ bench,
    /** After the company has painted its rocket anew. */ repaint, /** For the checks. */ watchNow, settleOwed, practice, show: showFlyoff,
  };
}
