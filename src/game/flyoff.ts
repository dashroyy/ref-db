// The weekly fly-off on the page: its card on the Contracts board, entering a motor, watching the field as it stands, the final when the week is over, and the finals of past weeks on the Career page.
// The rules are in src/lib/game/flyoff.ts, the picture in flyoffscene.ts, and the service keeps the books of who entered (service/src/flyoff.ts). Without a service, or with one from before the fly-off, the field is the
// rivals and the player. No name and no motor is sent before the player presses "Enter". Everything that a person typed goes in as text, never as HTML.
//
//   makeFlyoff(hooks)   card(): the card for the board; career(): the finals for the Career page; start(): once, when the page is there: a final that is owed is settled, and a notice offers its cut scene
//   prizes()            the prize money of all finals, £, for the accounts and for the cash that buys machines
import { AWARDS } from '../lib/game/awards.ts';
import { codeOf, readShared } from '../lib/game/community.ts';
import { pounds, sayWeek } from '../lib/game/company.ts';
import { FIELD, FLYOFF_KEY, PRIZES, check, checkSteps, classOf, endOf, entryNow, fieldOf, firmsOf, metres, nth, owed, prizesOf, ranked, readFlight, readListing, readStore, rewardOf, rivalRows, rivalSteps, sayClass, seenFinal, sentRows, settle, stageOf, starterOf, storeText, weekAt, weekBefore, withEntry, type Checked, type Final, type Flight, type Placed, type Row, type Store } from '../lib/game/flyoff.ts';
import { paintsOf, readMark, type Mark } from '../lib/game/mark.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { cleanName } from '../lib/game/naming.ts';
import { GENERATOR } from '../lib/game/orders.ts';
import { patch } from './awards.ts';
import { h, idle, svg } from './dom.ts';
import { showFlyoff, type Ranked, type RangeStage, type ShowRow, type ShowSound } from './flyoffscene.ts';
import { tally } from './found.ts';

export interface FlyHooks {
  service: string; /** The company of this browser: its name, '' while it has none, and its logo. */ company(): { name: string; mark: Mark }; /** The window for the name and the logo. `then`: when it has closed. */ found(then: () => void): void; logo(m: Mark, size: number): Node;
  /** The motor on the bench. */ bench(): MotorDesign; /** Puts a motor on the bench of the sandbox, with a line that says what it is. */ open(d: MotorDesign, say: string): void; /** The key of the company on the weekly table, if it has joined: there its name is its own. */ table(): string;
  /** Fewer puffs and clouds: the picture is on Low, or this is a phone. */ low(): boolean; /** Less movement is set. */ calm(): boolean; /** The sound of the game for the film, with the jet of a motor (the player's own; without one, the motor on the bench). `calm`: less movement is set, and only the podium is heard. */ sound?(d: MotorDesign | null, calm: boolean): ShowSound | undefined; /** Opens the board at the contracts. */ board(): void; now?(): number; /** The range of the game, for the cut scene to be filmed at. */ stage?(): RangeStage | null;
}
/** Why something was not done, in words that can be shown. `shut`: the service is an older one, without the fly-off. `never`: it will not be taken later either. `looks`: it is the name or the logo. */
type No = Error & { shut?: boolean; never?: boolean; looks?: boolean };
const RIVALS_KEY = 'refdb-motor-flyoff-rivals', OFF = 'The fly-off cannot be reached now.';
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

export function makeFlyoff(hooks: FlyHooks) {
  const now = hooks.now ?? Date.now, on = !!hooks.service; let mem = readStore(null), kept = true, shut = false, busy = '', said = '', bad = false, seen: Checked | null = null, seenFor = '', listing: { week: string; rows: Row[]; count: number; at: number; final: boolean } | null = null, tagOf = '', noted = '';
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
    if (!r.ok || !a) throw no(a?.error || OFF, { never: r.status === 400, looks: r.status === 409 || r.status === 422 }); return a;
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
  const ownRow = (week: string, code: string, at: number): Row | null => { const flight = ownFlight(week, code), c = hooks.company(); return flight ? { id: 'here', name: c.name || 'Your company', mark: c.mark, flight, at, own: true } : null; };

  /** The companies of a week as the service has them, with this browser's own row among them; without a service, that row alone. `final`: the week is over, and the service has said its last word, or there is none to ask. */
  const companies = async (week: string, code: string | null, at: number, fresh = false): Promise<{ rows: Row[]; count: number; final: boolean; reached: boolean }> => {
    const over = endOf(week) <= now(), mine = code ? ownRow(week, code, at) : null, alone = (reached: boolean) => ({ rows: mine ? [mine] : [], count: mine ? 1 : 0, final: over, reached });
    if (!on || shut) return alone(true); if (listing && listing.week === week && !fresh && now() - listing.at < 30_000) return { rows: listing.rows, count: listing.count, final: listing.final, reached: true };
    try { const t = await tag(), l = readListing(await ask<unknown>(`flyoff?${over ? `of=${week}&` : ''}${t ? `tag=${t}` : ''}`, undefined, fresh)); if (!l || l.week !== week) return alone(false); const rows = sentRows(l, t); if (mine && !rows.some((r) => r.own)) rows.push(mine); listing = { week, rows, count: Math.max(l.count, rows.length), at: now(), final: l.final }; return { rows, count: listing.count, final: l.final, reached: true }; }
    catch (e) { if ((e as No).shut) { shut = true; return alone(true); } return alone(false); }
  };
  /** A field in its order: the companies, filled up to eight with the rivals of that week. */
  const fieldNow = (week: string, rows: Row[], then: (all: Placed[]) => void) => rivals(week, (r) => then(ranked(fieldOf(rows, r))));

  // ---- the cut scene ----
  const rowsFor = (all: Placed[]): { rows: ShowRow[]; ranking: Ranked[] } => ({ rows: stageOf(all).map((r) => ({ id: r.id, name: r.name, mark: r.mark, place: r.place, flight: r.flight, own: !!r.own, rival: !!r.rival })), ranking: all.map((r) => ({ place: r.place, name: r.name, mark: r.mark, top: r.flight.top, fail: !!r.flight.fail, own: !!r.own, rival: !!r.rival })) });
  const soundFor = (code: string | null | undefined) => hooks.sound?.(code ? readShared(code) : null, hooks.calm());
  /** What a place in a final has brought, for the foot of its ranking. */
  const rewardNodes = (f: Final): Node[] => {
    const r = rewardOf(f.place), won = AWARDS.filter((a) => a.key === 'flown' || (f.place <= 3 && a.key === 'podium') || (f.place === 1 && a.key === 'champion'));
    return [h('div', { className: 'fo-reward' }, h('div', { className: 'fo-patches' }, ...won.map((a) => patch(a, true, 58))), h('div', {}, h('b', {}, `You finished ${nth(f.place)} of ${f.of}, at ${metres(f.top)}.`), h('span', {}, r.prize ? `Prize money: ${pounds(r.prize)}, in your accounts. ` : '', r.opens.length ? `New in the logo maker: ${r.opens.map((q) => q.name.toLowerCase()).join(', ')}.` : f.place > 3 ? `The first three win ${pounds(PRIZES[2])} or more, and new colours for the logo.` : '')))];
  };
  /** The field as it stands, with the player's own motor in it. */
  const watchNow = async () => {
    const e = entryNow(store(), now()); if (!e || busy) return; busy = 'field'; paint(); const c = await companies(e.week, e.code, e.at);
    fieldNow(e.week, c.rows, (all) => { busy = ''; paint(); if (!all.some((r) => r.own)) { say('Your motor could not be flown here. Enter it again.', true); return; } const q = rowsFor(all); tally('flyoff-watched'); showFlyoff({ ...q, all: q.ranking, title: 'Weekly fly-off', sub: `${classOf(e.week).od} mm class, ${sayWeek(e.week)}. The field so far${c.reached ? '' : ', without the other companies: the service cannot be reached'}`, final: false, low: hooks.low(), calm: hooks.calm(), logo: hooks.logo, sound: soundFor(e.code), closed: () => hooks.board(), stage: hooks.stage, motor: readShared(e.code) }); });
  };
  /** The final of a week that is kept, once more. */
  const watchFinal = (f: Final) => {
    if (!f.rows.length) return; const rows: ShowRow[] = [...f.rows].sort((a, b) => a.place - b.place || (a.own ? -1 : 0)).map((r) => ({ id: r.id, name: r.name, mark: r.mark, place: r.place, flight: r.flight, own: !!r.own, rival: !!r.rival })), all: Ranked[] = rows.map((r) => ({ place: r.place, name: r.name, mark: r.mark, top: r.flight.top, fail: !!r.flight.fail, own: r.own, rival: r.rival }));
    tally('flyoff-final'); keep(seenFinal(store(), f.week)); dropNote(); paint();
    showFlyoff({ rows, all, title: 'Weekly fly-off', sub: `${classOf(f.week).od} mm class, ${sayWeek(f.week)}. The final`, final: true, low: hooks.low(), calm: hooks.calm(), logo: hooks.logo, reward: () => rewardNodes(f), sound: soundFor(null), closed: () => hooks.board(), stage: hooks.stage, motor: null });
  };

  // ---- the turn of the week: a final that is owed is settled once, and a notice offers its cut scene ----
  let settling = false; const settleOwed = async () => {
    const week = owed(store(), now()), e = store().entry; if (!week || !e || settling) return; settling = true;
    try { const c = await companies(week, e.code, e.at, true); if (!c.reached && e.sent) return; /* the service has the entry, and cannot be asked now: later */ if (!c.final) return;
      await new Promise<void>((done) => fieldNow(week, c.rows, (all) => { const next = settle(store(), week, all, now()); if (next !== mem) { keep(next); listing = null; note(next.finals.find((f) => f.week === week)!); paint(); } done(); })); } finally { settling = false; }
  };
  /** A small notice in the corner of the page: the fly-off of last week is over. It stays until the player has watched the final, or has closed it. */
  let noteBox: HTMLElement | null = null; const dropNote = () => { noteBox?.remove(); noteBox = null; };
  const note = (f: Final) => {
    if (noted === f.week || f.seen) return; noted = f.week; dropNote(); const r = rewardOf(f.place);
    noteBox = h('div', { className: 'fo-note', role: 'status' }, h('div', {}, h('small', {}, `Weekly fly-off, ${sayWeek(f.week)}`), h('b', {}, `The final is over. You finished ${nth(f.place)} of ${f.of}.`), h('span', {}, r.prize ? `${pounds(r.prize)} prize money is in your accounts.` : 'Watch how it went.')),
      h('div', { className: 'row' }, h('button', { type: 'button', className: 'quiet', textContent: 'Later', onclick: () => { keep(seenFinal(store(), f.week)); dropNote(); paint(); } }), h('button', { type: 'button', className: 'main', textContent: 'Watch the final', onclick: () => watchFinal(f) })));
    noteBox.setAttribute('popover', 'manual'); document.body.append(noteBox); try { (noteBox as HTMLElement & { showPopover(): void }).showPopover(); } catch { /* an older browser: it lies on the page */ }
  };

  // ---- entering ----
  const say = (t: string, wrong = false) => { said = t; bad = wrong; paint(); };
  /** Sends the entry of this browser, if the service does not have it yet. True if the field has changed. */
  const send = async (): Promise<boolean> => {
    const e = entryNow(store(), now()); if (!on || shut || !e || e.sent) return false; const c = hooks.company();
    try { await ask('flyoff', { token: key(), v: GENERATOR, week: e.week, name: c.name, mark: c.mark, code: e.code, ...(hooks.table() ? { table: hooks.table() } : {}) }); const s = store(); if (s.entry?.code === e.code && s.entry.week === e.week) keep({ ...s, entry: { ...s.entry, sent: true } }); listing = null; return true; }
    catch (err) { const no = err as No; if (no.shut) { shut = true; return false; } say(no.looks ? `${no.message} The button “Name and logo” is at the top of the Contracts window. Until then your motor flies against the rivals alone.` : no.never ? `${no.message} It flies against the rivals alone.` : `${no.message} Your motor is kept here, and is sent when the fly-off can be reached again.`, true); return false; }
  };
  /** The motor on the bench against the class, line by line. It takes a moment, in small steps. */
  const look = (then?: () => void) => {
    const d = hooks.bench(), c = classOf(weekAt(now())), id = `${c.week} ${codeOf(d)}`; if (busy) return; if (seenFor === id && seen) { paint(); then?.(); return; } busy = 'check'; said = ''; paint(); const steps = checkSteps(c, d);
    const go = () => { const s = steps.next(); if (!s.done) return void setTimeout(go, 12); seen = s.value; seenFor = id; busy = ''; paint(); then?.(); }; setTimeout(go, 30);
  };
  const enter = () => {
    const named = () => { if (!hooks.company().name) return hooks.found(() => { if (hooks.company().name) enter(); }); look(() => { if (!seen?.fits || !seen.flight) return; const d = hooks.bench(), t = now(); keep(withEntry(store(), codeOf(d), seen.flight.top, t)); ownFlights.set(`${weekAt(t)} ${codeOf(d)}`, seen.flight); tally('flyoff-entered'); listing = null; say(''); void send().then(() => paint()); }); }; named();
  };
  const withdraw = async () => { const e = entryNow(store(), now()); if (!e) return; keep({ ...store(), entry: null }); listing = null; say('Your motor is out of the fly-off. You can enter another one until Sunday night.'); if (on && !shut && e.sent) try { await ask('flyoff', { token: key(), off: true }); } catch { /* it is out here; the service drops it with the week */ } };
  const starter = () => { const c = classOf(weekAt(now())); busy = 'starter'; paint(); setTimeout(() => { const d = starterOf(c); busy = ''; if (d) { hooks.open({ ...d, name: `Fly-off ${c.od}` }, `A plain motor for this week’s fly-off: ${c.od} mm, at most ${c.length.toLocaleString('en-GB')} mm and ${c.mass} kg. Make it fly higher.`); seen = null; } else say('No motor could be drawn up. Set the case diameter in the sandbox yourself.', true); paint(); }, 30); };

  // ---- the card ----
  const fill = (box: HTMLElement) => {
    const t = now(), week = weekAt(t), c = classOf(week), e = entryNow(store(), t), last = store().finals[0], [what, wins] = sayClass(c), firms = firmsOf(c), d = hooks.bench(), fitsNow = d.caseOd === c.od, id = `${week} ${codeOf(d)}`, checked = seenFor === id ? seen : null, same = !!e && e.code === codeOf(d);
    const facts = h('dl', { className: 'fo-facts' }, ...([['Case', `${c.od} mm`], ['Length, at most', `${c.length.toLocaleString('en-GB')} mm`], ['Loaded, at most', `${c.mass} kg`], ['Ends in', left(endOf(week) - t)]] as const).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', { className: 'n' }, b))));
    const lines = checked ? h('ul', { className: 'fo-lines' }, ...checked.lines.map((l) => h('li', { className: l.pass ? 'ok' : 'no' }, h('span', {}, l.label), h('b', { className: 'n' }, l.is), h('small', { className: 'n' }, l.limit)))) : null;
    const verdict = checked ? h('p', { className: `fo-verdict ${checked.fits ? 'ok' : 'no'}` }, checked.fits && checked.flight ? (checked.flight.fail ? `It may be entered, but in this week’s flight it would fail after ${checked.flight.fail.toFixed(1)} s: of such motors ${Math.round(100 * checked.lost)} in 100 are lost. Inspect more, or build it stronger.` : `It may be entered. It would carry the test rocket to ${metres(checked.flight.top)}.`) : checked.why) : null;
    const bench = h('div', { className: 'fo-bench' }, h('h4', {}, 'The motor on your bench'), ...(lines ? [lines, verdict!] : [h('p', { className: 'hint' }, fitsNow ? 'Check it against the class. Nothing is sent.' : `Its case is ${d.caseOd} mm, and the class is ${c.od} mm. Start from a plain motor of the class, or set the diameter in the sandbox.`)]),
      h('div', { className: 'row' }, h('button', { type: 'button', textContent: busy === 'starter' ? 'Drawing it up…' : 'Start a motor of this class', onclick: starter }), ...(fitsNow && !checked ? [h('button', { type: 'button', textContent: busy === 'check' ? 'Checking…' : 'Check it', onclick: () => look() })] : []),
        ...(checked?.fits ? [h('button', { type: 'button', className: 'main', textContent: same ? 'This motor is entered' : e ? 'Enter it in place of yours' : 'Enter this motor', disabled: same, onclick: enter })] : [])));
    const entered = e ? h('div', { className: 'fo-mine' }, h('h4', {}, 'Your entry'), h('p', {}, 'It reaches ', h('b', { className: 'n' }, metres(e.top)), `. Entered ${new Date(e.at).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}${on && !shut ? (e.sent ? '' : '. Not sent yet') : ''}.`),
      h('div', { className: 'row' }, h('button', { type: 'button', className: 'quiet', textContent: 'Take it back', onclick: () => void withdraw() }), h('button', { type: 'button', className: 'main', textContent: busy === 'field' ? 'Getting the field…' : 'Watch the fly-off so far', onclick: () => void watchNow() }))) : h('div', { className: 'fo-mine' }, h('h4', {}, 'How it goes'), h('p', {}, 'Enter one motor. You may replace it until Sunday night (UTC). Then the final is flown, and you can watch it here.'));
    const field = h('div', { className: 'fo-field' }, h('small', {}, listing && listing.week === week && listing.count ? `${listing.count} ${listing.count === 1 ? 'company has' : 'companies have'} entered. The rivals fill the field up to ${FIELD}:` : `This week’s rivals:`), h('ul', {}, ...firms.map((f) => h('li', { title: `${f.name}. ${f.say}.` }, hooks.logo(f.mark, 26), h('span', { className: 'sr' }, f.name)))));
    box.replaceChildren(h('div', { className: 'fo-pic' }, h('div', {}, banner([...firms.slice(0, 3).map((f) => f.mark), hooks.company().mark, ...firms.slice(3, 7).map((f) => f.mark)]), h('span', { className: 'fo-flag' }, 'This week’s big event')), h('dl', { className: 'fo-prizes' }, ...([['1st', `${pounds(PRIZES[0])}, the champion’s patch, three pairs of colours and three frames for your logo`], ['2nd, 3rd', `${pounds(PRIZES[1])} and ${pounds(PRIZES[2])}, a patch and a pair of colours`], ['Everyone', 'a patch for having flown']] as const).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))),
      h('div', { className: 'fo-what' }, h('h3', {}, 'Weekly fly-off', h('small', {}, sayWeek(week))), h('p', { className: 'fo-say' }, what, ' ', wins), facts, field),
      h('div', { className: 'fo-do' }, entered, bench, ...(said ? [h('p', { className: `hint${bad ? ' bad' : ''}`, role: 'status' }, said)] : []), ...(last ? [h('p', { className: 'fo-last' }, `Last final, ${sayWeek(last.week)}: ${nth(last.place)} of ${last.of}. `, ...(last.rows.length ? [h('button', { type: 'button', className: 'textual', textContent: 'Watch it again', onclick: () => watchFinal(last) })] : []))] : [])));
  };
  const paint = () => { for (const b of boxes) if (b.isConnected) { const at = document.activeElement, was = at instanceof HTMLElement && b.contains(at) ? at.textContent : null; fill(b); if (was) [...b.querySelectorAll('button')].find((q) => q.textContent === was)?.focus({ preventScroll: true }); } else boxes.delete(b); for (const l of lists) if (l.isConnected) fillCareer(l); else lists.delete(l); };
  const fillCareer = (box: HTMLElement) => {
    const all = store().finals; box.replaceChildren(h('h3', {}, 'Weekly fly-offs'), all.length ? h('ul', { className: 'fo-past' }, ...all.map((f) => h('li', {}, h('b', { className: 'n' }, nth(f.place)), h('div', {}, h('b', {}, `${classOf(f.week).od} mm class, ${sayWeek(f.week)}`), h('small', {}, `Of ${f.of} rockets, at ${metres(f.top)}${f.prize ? `. Prize money ${pounds(f.prize)}` : ''}`)), ...(f.rows.length ? [h('button', { type: 'button', textContent: 'Watch', 'aria-label': `Watch the final of ${sayWeek(f.week)}`, onclick: () => watchFinal(f) })] : [h('span', {})])))) : h('p', { className: 'hint' }, 'None yet. Enter a motor in the weekly fly-off on the Contracts page, and its final stands here on Monday.'));
  };
  if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === FLYOFF_KEY) paint(); });

  return {
    /** The card for the Contracts board. It brings itself up to date while it is on the page. */
    card(): HTMLElement { const box = h('article', { className: 'fo-card', 'aria-label': 'Weekly fly-off' }); boxes.add(box); fill(box); void settleOwed(); const e = entryNow(store(), now()); if (on && !shut) void (async () => { const changed = await send(); const c = await companies(weekAt(now()), e?.code ?? null, e?.at ?? 0, changed); if (c.reached && box.isConnected) fill(box); })(); rivals(weekAt(now()), () => {}); return box; },
    /** The finals of past weeks, for the Career page. */
    career(): HTMLElement { const box = h('section', { className: 'fo-career', 'aria-label': 'Weekly fly-offs' }); lists.add(box); fillCareer(box); return box; },
    /** Once, when the page is there: a final that is owed is settled; one that nobody has watched yet is offered again; and the week before is looked at as soon as the service answers. */
    start() { const s = store(), open = s.finals.find((f) => !f.seen && f.rows.length && f.week === weekBefore(weekAt(now()))); if (open) note(open); if (owed(s, now())) void settleOwed(); setInterval(() => { if (!document.hidden && owed(store(), now())) void settleOwed(); }, 60_000); },
    /** For the checks. */ watchNow, settleOwed,
  };
}
