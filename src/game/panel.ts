// The design panel: the contract or the sandbox, the dimensions of the selected part, and the cross-section of the charge
// with handles to drag. It owns the design; looktest.ts redraws the motor when the design changes.
import { points as sayPoints, worthOf } from '../lib/game/worth.ts';
import { shop } from './workshop.ts';
import { CONTRACT, OPENING, burnBackOf, SANDBOX, boltRoom, boltSizes, choose, evaluate, fieldsOf, getField, limitSays, nameIt, paintIt, rangeOf, readDesign, review, setBolts, setField, sizeThroat, toContract, bidOf, linesOf, type Bid, type Line, type Order, type Review } from '../lib/game/contract.ts';
import { CHOICES, choiceOf, choicesOf, nameOf, optionOf, goodMotor, sizesOf, wordsOf, type Choice, type SizeRow } from '../lib/game/options.ts';
import { MOST_OWN, UNNAMED_MIX, mixOf, sameMix } from '../lib/game/ownmix.ts';
import { LONGEST, cleanName } from '../lib/game/naming.ts';
import { CUSTOMERS, GENERATOR, codeFor, readCode, startFor } from '../lib/game/orders.ts';
import { AGAIN, isOld, callOf, drawOrder, joined, lockCall, readDesk, readDraw, stowed, turnTo, unstowed, type First } from '../lib/game/desk.ts';
import { benchOf, missionOf, specialOf } from '../lib/game/missions.ts';
import { keepOrder, keptOrder } from './kept.ts';
import { reads } from './campaign.ts';
import { makeLetter, whoOf } from './letter.ts';
import { printOf } from '../lib/game/contractwords.ts';
import { CALL_SHARE, compare, weighed } from '../lib/game/score.ts';
import { ALSO, ONLY, burstFirst, burstIn, burstOf, missedOf, type Burst } from '../lib/game/burstfirst.ts';
import { metalOf, type MotorDesign } from '../lib/game/motor.ts';
import { isLoose } from '../lib/game/free.ts';
import { heatHint } from '../lib/game/freewords.ts';
import { BOLT_CLASS, PAINTS } from '../lib/game/stock.ts';
import { LESSONS, type Lesson, type Seen } from '../lib/game/lessons.ts';
import { FAILURES, failureAt, lessonAt } from '../lib/game/failures.ts';
import { seen } from '../lib/game/lessons.ts';
import { linkOf, readLink, sameDesign } from '../lib/game/link.ts';
import { CREDITS_KEY, creditOf, motorKey, readCredits, withCredit, type Credit } from '../lib/game/community.ts';
import { idOf } from '../lib/game/contract.ts';
import { CHOICE_WORDS, PARTS } from '../lib/game/words.ts';
import { QTY, knownPlan, readQty, soundOf, type Terms } from '../lib/game/making.ts';
import { LANDING, blueInSandbox, cautionOf, lostOf, metMoment, type Lost } from '../lib/game/path.ts';
import type { Plan } from '../lib/game/plan.ts';
import { PANEL } from '../lib/game/mark.ts';
import { lessonDone } from './learn.ts';
import { taught, taughtSays } from './taught.ts';
import { fileDone } from './failcard.ts';
import type { BurnBack } from '../lib/grain.ts';
import type { PartKey } from './geometry.ts';
import { bidTable, makeOrders } from './board.ts';
import { badge } from './brand.ts';
import { curesOf, rowAt, type Cure } from '../lib/game/begin.ts';
import { makeScored } from './scored.ts';
import { point } from './howto.ts';
import type { Tip } from '../lib/game/begin.ts';
import { firm } from './company.ts';
import { payOf, pounds } from '../lib/game/company.ts';
import { logo } from './logo.ts';
import { makeMixes } from './mixes.ts';
import { labelOf, makePicker, type Tried } from './picker.ts';
import { makeCross } from './cross.ts';
import { gridsOf, moveCorner, radiiOf, snapCorner } from '../lib/game/handport.ts';
import { makeSketcher } from './sketcher.ts';
import { makeNozzleBoard } from './nozzleboard.ts';
import { followed, refusal } from '../lib/game/handnozzle.ts';
import { NO_ANSWER } from '../lib/game/nozzleflow.ts';
import { icon, label } from './icons.ts';
import { calmNow, h, held, morph, off } from './dom.ts';
import { cue, feel } from './sound/cue.ts';
import { cureBox, cureShut, makeAdviser } from './advise.ts';
import { foreRow, makeLive } from './live.ts';
import { FORE_SAYS, justOf, lineOfLoss, sayFore, sayJust, shortOf, turnsOf, type Just, type Turned } from '../lib/game/forecast.ts';
import { rich, term, termAs, tied } from './words.ts';
import { figureBox, fillFigures, films } from './figures.ts';
import { film } from './words.ts';
import { nowOf } from '../lib/game/figureof.ts';
import { sayLimit } from '../lib/game/linenames.ts';
import { phone, tight } from './size.ts';
import { stepOf } from '../lib/game/span.ts';
import { PART_NAMES, atSize, lengthOf, typedWords, type Part } from '../lib/game/options.ts';
import { makeMemory, widerFrom } from '../lib/game/goback.ts';
import { FIRST, beyond, isFirst, lessonNeeds, orderNeeds, partsOf, setWords } from '../lib/game/depth.ts';
import { makeDepth } from './depth.ts';
import { PAIRS, hasPair, together, type Pair } from '../lib/game/pairs.ts';
import { hotAtEnds, usualCheck, type Usual } from '../lib/game/usual.ts';
import { askWords, draftFor, orderOf, readAsk, type Ask } from '../lib/game/helper.ts';
import { valuesOf, type Place } from '../lib/game/places.ts';
import { riskSteps, type Risky } from '../lib/game/risk.ts';
import { mostOf, type Most } from '../lib/game/most.ts';
import { benchScale } from './scalebar.ts';
import { DECIDED_WORDS, DECISIONS } from '../lib/game/decided.ts';
import { ASK_CAMPAIGN, customerOf } from '../lib/game/schools.ts';
import { LIMIT_AT, nearOf } from '../lib/game/near.ts';
import { adviceBits, figuresBox, goesAsItIs, insertBox, metBox, moversRow, nozzleBox, sealBox, sendBox, textLink } from './usualcard.ts';

export { h };
/** What can be picked in the list: the drawn parts, and two that are not one part. */
export type Item = PartKey | 'motor' | 'propellant';

const byId = (id: string) => document.getElementById(id)!;
const KEY = 'refdb-motor-lab';

/** `change` ends with a call of `show`. `bench` leaves the range, for a design that comes from outside. `called`: the call of this contract has been locked in another tab. `trial`: a motor to show while the picker tries it, or null for the one on the bench. `batch`: what the price is for. `blue`: the key at the foot that the strip leads to (path.ts), or null where it has no say. */
export interface PanelHooks { blue(): 'check' | 'make' | 'range' | 'none' | null; change(d: MotorDesign, dragging: boolean): void; mode(sandbox: boolean): void; bench(): void; site: string; timeOf(y: number, cell?: number): number; end(): number; select(p: Item): void; seen(): Seen; lessons(files?: boolean): void; /** The file of a lost motor. */ file?(key: string): void; board(): void; tab(make: boolean): void; called?(): void; trial(t: Tried | null): void; batch(): Terms; say(text: string): void; start(tab?: 'ready' | 'helper' | 'saved'): void; /** Brings the rows of the picked part into sight on a phone. `quiet`: only the scroll. */ look(quiet?: boolean): void; tell?(k: Tip, done?: boolean): void; /** Lead the player to a choice, a size, or a page. */ lead(to: Place): void; /** The design has been checked: the results of the part may say more now. */ facts(): void; /** The contract on the bench is delivered: what it brought, and the step that follows (onBench of lib/game/next.ts). */ delivered?(): { say: string; button: string; go(): void } | null }

/** At the end of a lesson: the contract of the campaign that asks what it taught (schools.ts). The page opens the campaign. */
const forCustomer = (key: string): Node[] => { const m = customerOf(key); return m ? [h('p', { className: 'hint for-customer', 'data-k': 'customer' }, h('b', {}, 'Now for a customer: '), h('button', { type: 'button', className: 'textual', textContent: `campaign ${m.n}, ${m.order.title}`, onclick: (e: Event) => e.currentTarget!.dispatchEvent(new CustomEvent(ASK_CAMPAIGN, { bubbles: true })) }), '.')] : []; };

/** In the row of a line: how near the motor is to the limit (near.ts). The allowed side is tinted, the limit is a mark, the motor a dot. The numbers stand beside it. */
const nearBar = (c: { is: number; need: number } | undefined, l: { better: 'more' | 'less' }): Node[] => { const q = c && nearOf(c.is, c.need, l.better); if (!q) return []; const side = h('i', { className: 'side' }), dot = h('i', { className: 'dot' }); side.style.left = `${q.from}%`; side.style.width = `${q.to - q.from}%`; dot.style.left = `${q.at}%`; const bar = h('span', { className: `near ${q.ok ? 'in' : 'out'}`, 'aria-hidden': 'true' }, side, dot); bar.style.setProperty('--at', `${LIMIT_AT}%`); return [bar]; };

/** The one decision of an order of the campaign, as a line on its card: the name of the phase as a chip, and what the contract turns on, with the picture of its word. */
const decisionBox = (code: string): Node[] => { const m = missionOf(code), d = m && DECISIONS[m.phase]; return m && d ? [h('p', { className: 'decision', 'data-k': 'decision' }, h('span', { className: 'dec-ph' }, m.name), ' This contract turns on ', ...termAs(d.what, DECIDED_WORDS[m.phase] ?? 'Points'), '.')] : []; };

export function makePanel(hooks: PanelHooks) {
  const depth = makeDepth(() => { if (begun) props(); }), asked = new Set<string>(); // asked: what the player has looked up in Simple although it is not one of its rows. It stays there for this visit
  // the store is shared by all tabs, so what is known of it is read again before each change
  const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const read = (all: string | null) => { try { const s: any = unstowed(JSON.parse(all ?? '{}')), lesson = lessonAt(s.lesson), old = lesson && s.kept; return { s: s as unknown, contract: readDesign(s.contract), sandbox: readDesign(old || s.sandbox), trial: readDesign(old ? s.sandbox : s.trial), mode: s.mode, lesson, home: s.home === 'contract', draw: readDraw(s.draw), qty: readQty(s.qty) }; } catch { return { s: null, contract: null, sandbox: null, trial: null, mode: '', lesson: null, home: false, draw: 1, qty: QTY.start }; } }; // `kept` was the player's own design in an older version
  let kept = stored(), saved = read(kept); // the store as this tab last read or wrote it. `saved.contract` belongs to the order on the desk of this tab
  /** Three motors, each with an undo of its own. A lesson has a motor to itself, so it never touches the one in the player's sandbox. */
  interface Slot { d: MotorDesign; past: MotorDesign[]; future: MotorDesign[] }
  // the order that is worked on, and what the player has for the others. An order is made again from its code, so it is the same for everyone
  const orders = makeOrders(); let desk = readDesk(saved.s); const c0 = readCode(desk.code), made = c0 ? (keptOrder(desk.code) ?? drawOrder(c0.level, c0.seed, saved.draw)) : { o: CONTRACT, n: 1 }; let order: Order = made.o, fresh = !saved.contract; orders.keep(order, made.n); // fresh: the player sees this order for the first time
  const slot = (d: MotorDesign): Slot => ({ d, past: [], future: [] }), on = { contract: slot(toContract(saved.contract ?? startFor(order), order).design), sandbox: slot(saved.sandbox ?? OPENING), lesson: slot(saved.trial ?? saved.lesson?.start ?? SANDBOX) };
  let sandbox = saved.mode === 'sandbox', lesson: Lesson | null = saved.lesson, home: { contract: boolean; make: boolean; part: Item } = { contract: saved.home, make: false, part: 'motor' } /* where the lesson was opened: Leave goes back there */, hint = 0, qty = saved.qty; // how much help the lesson shows
  const which = () => (!sandbox ? 'contract' : lesson ? 'lesson' : 'sandbox'), here = () => on[which()];
  let design = here().d, base: MotorDesign | null = null, checked: { d: MotorDesign; r: Review } | null = null, part: Item = 'motor', steady = true, bb: BurnBack | null = null, facts: [string, string][] = [], page = '', title = '';
  /** A message on the card, for as long as this design is on the bench. */
  let note: { d: MotorDesign; head: string; list?: string[]; text: string; /** where it was said: only there does Undo do what it promises */ v?: boolean; /** One thing to do about it. */ go?: { text: string; run(): void } } | null = null;
  const open = new Set<string>(), folds = new Set<string>(); // the lines of the contract that the player has opened, and what else is open (`-` before it: closed) on its card
  /** What this tab has changed since it last wrote. For the rest the store may have a newer copy from another tab, and that one stays. */
  const own = new Set<'contract' | 'sandbox' | 'lesson' | 'qty'>(); let begun = false, loose = false, full = false, waiting = ''; // loose: a drag is not written yet. full: the browser keeps nothing. waiting: the code of a link whose order is being made
  /** Gives a motor that comes on a bench the line that says whose motor it began as, if the browser has kept one for it (see below, at `had`). */
  let creditFor: (d: MotorDesign, bench?: string) => void = () => {};
  /** Take over a design that another tab has changed and this one has not. */
  const adopt = (k: 'contract' | 'sandbox') => { const v = saved[k], d = v && k === 'contract' ? toContract(v, order).design : v, q = on[k]; if (!d || own.has(k) || sameDesign(d, q.d)) return false; q.past.push(q.d); q.future = []; q.d = d; creditFor(d); if (k === 'contract') fresh = false; return true; };
  /** Bring this tab together with what another one has written since. The motor on the bench stays: it does not change in front of the player. */
  const join = () => { const now = stored(); if (!now || now === kept) return; kept = now; saved = read(now); const r = joined(desk, saved.s); desk = r.desk; saved.contract = r.back; if (!own.has('qty')) qty = saved.qty; for (const k of ['contract', 'sandbox'] as const) if (k !== which()) adopt(k); };
  const save = () => {
    join(); loose = false; const was = full, n = orders.draws.get(desk.code) ?? 1, mine = own.has('lesson'); saved = { ...saved, contract: own.has('contract') ? on.contract.d : (saved.contract ?? on.contract.d), sandbox: own.has('sandbox') ? on.sandbox.d : (saved.sandbox ?? on.sandbox.d), lesson: mine ? lesson : saved.lesson, home: mine ? home.contract : saved.home, trial: mine ? on.lesson.d : saved.trial, qty };
    try { const s = JSON.stringify({ v: GENERATOR, ...stowed(desk, saved.contract), ...(n > 1 ? { draw: { v: GENERATOR, n } } : {}), sandbox: saved.sandbox, qty, mode: sandbox ? 'sandbox' : 'contract', ...(saved.lesson ? { lesson: saved.lesson.key, trial: saved.trial ?? saved.lesson.start, ...(saved.home ? { home: 'contract' } : {}) } : {}) }); localStorage.setItem(KEY, s); kept = s; own.clear(); full = false; } catch { full = true; /* private window, or no room */ } if (full !== was && begun) card(); keepAsk(); keepAfter();
  };
  addEventListener('storage', (e) => { if (e.key !== KEY) return; const was = callOf(desk, order.code); join(); if (!begun) return; card(); if (!was && callOf(desk, order.code)) hooks.called?.(); });
  // back in this tab, after another one has gone on with the motor that is on the bench here
  document.addEventListener('visibilitychange', () => { if (document.hidden || !begun || base || document.body.dataset.mode !== 'studio') return; join(); const k = which(); if (k === 'lesson' || !adopt(k)) return; design = here().d; note = { d: design, head: 'You changed this design in another tab.', text: 'Undo brings back the one that was here.' }; settle(); });

  // ---- changes ----
  // A number typed in a box counts when the box loses the focus, and that is in the middle of the next click. The design
  // changes at once, but the page waits until the click has arrived: a panel that moves under the pointer swallows it.
  let down = false, owed = false, keyed = false; // keyed: a slider is moved with a key that is still down
  /** The row in hand with the lines under it stays whole in its pane (a desktop: on a phone the page is the pane). */
  const handInSight = () => { if (phone() || base) return; const e = document.getElementById(`f-${hand || came?.key || ''}`)?.closest<HTMLElement>('.field'); if (e?.querySelector('.fore-row')) e.scrollIntoView({ block: 'nearest' }); };
  const settle = () => { owed = false; hooks.change(design, false); card(); props(); buttons(); handInSight(); }, pay = () => { if (owed) settle(); };
  const update = (dragging: boolean) => { if (dragging) { hooks.change(design, true); if (!foreAsked()) card(); /* a card that shows a forecast is drawn again when the answer comes: once for each step, as before, and not twice */ props(); } else if (down) { owed = true; setTimeout(pay, 1500); } else settle(); };
  for (const k of ['pointerdown', 'mousedown']) addEventListener(k, () => { down = true; }, true); for (const k of ['pointerup', 'pointercancel', 'mouseup']) addEventListener(k, () => { down = false; setTimeout(() => { pay(); if (!keyed) letGo(); }); }, true);
  // On a phone, a scroll of the page that starts on a slider moves the slider first. Then the browser takes the finger over, and the slider goes back.
  addEventListener('pointercancel', () => { const from = base, q = here(); if (!held.size || !from) return; held.clear(); base = null; if (q.past[q.past.length - 1] === from) q.past.pop(); put(from); }, true);
  addEventListener('click', pay, true); // before the handler of the button, so that it finds the new design everywhere

  const had = makeMemory(); // what the player had before a choice took it along
  // the question of a draft stays with it over a reload, as long as the same motor is in the sandbox
  const ASK = 'refdb-motor-asked', keepAsk = () => { const q = had.ask(on.sandbox.d); try { if (q) localStorage.setItem(ASK, JSON.stringify({ id: idOf(on.sandbox.d), q: { ...q, floor: undefined } })); else localStorage.removeItem(ASK); } catch { /* private window */ } };
  try { const v = JSON.parse(localStorage.getItem(ASK) ?? 'null'), q = v && v.id === idOf(on.sandbox.d) ? readAsk(v.q) : null; if (q) had.askFor(on.sandbox.d, q); } catch { /* none is kept */ }
  // A copy from the community says whose motor it began as (lib/game/community.ts). The line goes along with the motor through every change, as the question above does, and to a contract and back.
  // The browser keeps it for the motor on each bench, and for a design that was saved with it, each under a short sum of the motor: so it is found again after the page was closed.
  const benchKey: Record<string, string> = {}, benchName = () => (!sandbox ? `c ${order.code}` : lesson ? '' : 's'), creditsNow = () => { try { return readCredits(localStorage.getItem(CREDITS_KEY)); } catch { return readCredits(null); } };
  creditFor = (d, bench = '') => { let c = had.after(d); if (!c) { c = creditOf(creditsNow(), motorKey(d)); if (c) had.afterFor(d, c); } if (c && bench) benchKey[bench] = motorKey(d); };
  /** After each change: the line of the motor on the bench moves on to what the motor is now. `held`: the design was saved, so its line is kept for the day when it comes back. Most motors have none, and then nothing is read or written. */
  const keepAfter = (held = false) => { const k = benchName(), c = k ? had.after(design) : null, was = k ? (benchKey[k] ?? '') : ''; if (!k || (!c && !was)) return; const key = motorKey(design), before = creditsNow(), all = withCredit(before, key, c, Object.entries(benchKey).some(([q, v]) => q !== k && v === was) ? '' : was, held), text = JSON.stringify(all); benchKey[k] = c ? key : ''; if (text !== JSON.stringify(before)) try { localStorage.setItem(CREDITS_KEY, text); } catch { /* private window: the line holds for this visit */ } };
  creditFor(on.sandbox.d, 's'); creditFor(on.contract.d, `c ${order.code}`);
  let askOrder: { q: Ask; order: Order } | null = null; /** The question that the motor in the sandbox answers, and its limits as an order. */ const askedFor = () => { const q = sandbox && !lesson ? had.ask(design) : null; if (!q) return null; if (askOrder?.q !== q) askOrder = { q, order: orderOf(q) }; return askOrder; };
  /** An option of a list is taken. Another metal can have the case made in another way: then the card says it too, because the list has gone. */
  let byName = false; // the option was named in the find box, and no list was read: the card says what was taken
  const taken = (d: MotorDesign, words: string, key: string, said: string) => {
    tryD = null; /* what was tried is the motor now */ had.took(design, d, key); const limit = sandbox ? '' : limitSays(design, d, order); /* a material can move the limit of the heat line: said at the moment it does */ const made = said ? 'How it is made stands on Make, with its price and its days.' : '';
    if (byName) { note = { d, head: `Taken: ${words}.`, text: [said, made, limit, 'Undo brings back the motor that you had.'].filter(Boolean).join(' ') }; hooks.say(`Taken: ${words}. Undo brings back the motor that you had.`); } else if (said || limit) note = { d, head: said || limit, text: [made, said ? limit : ''].filter(Boolean).join(' ') };
    set(d);
  };
  const keep = (d: MotorDesign) => { const q = here(); if (q.past[q.past.length - 1] !== d) q.past.push(d); if (q.past.length > 100) q.past.shift(); q.future = []; };
  const put = (d: MotorDesign, dragging = false) => { had.changed(design, d); design = here().d = d; own.add(which()); if (dragging) loose = true; else save(); update(dragging); }; // the end of a drag saves: see drop()
  /** One change, and one step to undo. A change that changes nothing is none. */
  /** A drawn nozzle goes along with a new throat or exit, where it would lose its answer otherwise, and the card says so. */
  const along = (from: MotorDesign, to: MotorDesign) => { const d = followed(from, to); if (d !== to) note = { d, head: 'The drawn nozzle went along.', text: 'At the new size its first point would have come too near to the round behind the throat. The points moved with that round, and the wall between it and the lip kept its form.' }; return d; };
  const set = (to: MotorDesign) => { const d = along(design, to); base = null; if (sameDesign(d, design)) { if (loose) save(); return; } keep(design); put(d); };
  /** One moment of a drag, or of an arrow key that is held. Each starts from the design before it, so that rounding does not add up, and all of it is one step to undo. */
  const drag = (to: (from: MotorDesign) => MotorDesign) => { base ??= design; const d = along(base, to(base)); if (sameDesign(d, design)) return; keep(base); put(d, true); };
  const drop = () => { const from = base; base = null; if (!from || design === from) return; const q = here(); if (sameDesign(design, from)) { if (q.past[q.past.length - 1] === from) q.past.pop(); design = q.d = from; } save(); update(false); };
  const step = (from: 'past' | 'future', to: 'past' | 'future') => { const q = here(), d = q[from].pop(); if (!d) return; base = null; note = null; /* it spoke of the step that goes */ q[to].push(design); put(d); }, undo = () => step('past', 'future'), redo = () => step('future', 'past');
  /** The hand has left the sliders, or the key is up. A slider that is back where it started sends no event of its own. */
  const letGo = () => { if (!held.size) return; held.clear(); keyed = false; drop(); props(); };
  /** What differs between two motors, in one line. */
  const change = (a: MotorDesign, b: MotorDesign) => { const w = wordsOf(a, b); return !w.length ? 'the look' : w.length > 2 ? `${w[0]}, and ${w.length - 1} more changes` : w.join(', '); };
  const buttons = () => { for (const [id, list, name, key] of [['b-undo', 'past', 'Undo', 'Ctrl + Z'], ['b-redo', 'future', 'Redo', 'Ctrl + Shift + Z']] as const) { const q = here()[list], b = byId(id), to = q[q.length - 1]; off(b, !to); b.title = !to ? `${name}: nothing to ${name.toLowerCase()} (${key})` : `${name}: ${list === 'past' ? change(to, design) : change(design, to)} (${key})`; } };
  const back = (go: () => void, word: string, from: 'past' | 'future') => { const q = here()[from], to = q[q.length - 1]; if (!to) return; const s = from === 'past' ? change(to, design) : change(design, to); go(); hooks.say(`${word}: ${s}`); };
  byId('b-undo').onclick = () => back(undo, 'Undone', 'past'); byId('b-redo').onclick = () => back(redo, 'Done again', 'future');
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase(); if (!(e.ctrlKey || e.metaKey) || e.altKey || (k !== 'z' && k !== 'y')) return;
    if (document.body.dataset.mode !== 'studio' || document.querySelector('dialog[open], #guide:not([hidden])')) return; // the bench is out of sight
    const q = e.target; if (q instanceof HTMLInputElement && q.type === 'text' && q.value !== q.defaultValue) return; // the browser takes back what is being typed
    e.preventDefault(); byId(k === 'y' || e.shiftKey ? 'b-redo' : 'b-undo').click();
  });

  // ---- the contract, the sandbox, a lesson ----
  /** Show another of the three motors. */
  const turn = (v: boolean, l = lesson) => { join(); if (l !== lesson) own.add('lesson'); sandbox = v; lesson = l; base = null; const k = which(); if (k !== 'lesson') adopt(k); design = here().d; save(); hooks.mode(v); settle(); };
  /** Bring the card into sight. On a phone the page scrolls, and the card is below the picture. */
  const toCard = (from = 'modes') => { byId('card').parentElement!.scrollTop = 0; if (phone()) byId(from).scrollIntoView({ block: 'start' }); };
  /** Lay a design on the bench of the contract or of the sandbox, where Undo brings back the one that was there. In the sandbox it ends a lesson. */
  const lay = (v: boolean, d: MotorDesign, head = '', text = '', list?: string[]) => { sandbox = v; if (v && lesson) { lesson = null; own.add('lesson'); } base = null; const q = here(), was = q.d; if (!sameDesign(d, was)) { keep(was); q.d = d; own.add(which()); creditFor(d); if (v) usual = null; else checked = null; /* another motor: the last check says nothing of it */ } design = q.d; note = head ? { d: design, head, list, text: q.d === was ? '' : text, v } : null; };
  const BACK = 'Undo brings back the design that you had here.';
  /** `asked`: a draft of the design helper comes with the question that it answers. The check, the price and the plan are then for that. */
  /** `after`: the motor is a copy from the community, and this is the shared motor that it was built on. */
  const toSandbox = (d: MotorDesign, head = '', asked?: Ask, after?: Credit | null) => { lay(true, d, head, BACK); if (asked) { had.askFor(design, asked); if (asked.qty) { qty = asked.qty; own.add('qty'); } usual = null; } if (after) had.afterFor(design, after); turn(true); };
  byId('m-contract').onclick = () => { if (sandbox) { turn(false); toCard(); } }; byId('m-sandbox').onclick = () => { if (!sandbox) { turn(true); toCard(); } };
  const send = () => { const { design: d, kept } = toContract(design, order), c = had.after(design); lay(false, d, 'Your sandbox design is here.', 'Undo brings back the contract design you had.', kept); if (c) had.afterFor(design, c); /* whose motor it began as goes along */ turn(false); toCard(); };
  const learn = (key: string) => { const l = lessonAt(key); if (!l) return; if (!sandbox || !lesson) home = { contract: !sandbox, make: !!document.body.dataset.make, part }; on.lesson = slot(l.start); own.add('lesson'); hint = 0; hooks.tab(!!l.make); turn(true, l); if (!l.make) hooks.select(l.part as Item); /* the Make tab shows bare metal and its seam */ toCard('card'); byId('lesson-t').focus({ preventScroll: true }); };
  const leave = () => { const { contract, make, part: p } = home, was = lesson?.key; hooks.tab(make); turn(!contract, null); if (!make) hooks.select(p); toCard(contract ? 'card' : 'modes'); byId(contract ? 'm-contract' : 'm-sandbox').focus({ preventScroll: true }); hooks.say(contract ? `Back at your contract. The motor is as you left it.${taughtSays(was, LESSONS)}` : 'Back in the sandbox. The motor is as you left it.'); };
  /** Another order comes on the bench. The design for the one before it is put away, and one that was left for this order comes back. */
  const bring = (o: Order, head = '', text = '') => {
    sandbox = false; base = null; if (o.code !== order.code) { join(); const r = turnTo(desk, o.code, own.has('contract') ? on.contract.d : (saved.contract ?? on.contract.d)); own.delete('contract'); saved.contract = null; desk = r.desk; order = o; keepOrder(o, orders.draws.get(o.code) ?? 1); fresh = !r.back; on.contract = slot(toContract(r.back ?? startFor(o), o).design); creditFor(on.contract.d, `c ${o.code}`); folds.clear(); adviser.shut(); checked = null; came = null; joinedUp.clear(); offered.clear(); if (r.back && !head) head = 'This is the design that you left here.'; }
    design = here().d; note = head ? { d: design, head, text } : null;
  };
  const take = (o: Order, head = '', text = '') => { if (waiting) { waiting = ''; clear(); } bring(o, head, text); hooks.bench(); turn(false); toCard(); byId('order-t').focus({ preventScroll: true }); };
  const clear = () => { try { history.replaceState(null, '', location.pathname + location.search); } catch { /* the address stays */ } }, CAME = 'This contract came with the link.';
  const arrive = (o: Order) => { if (waiting !== o.code) return; if (down || base) return void setTimeout(() => arrive(o), 200); waiting = ''; clear(); bring(o, CAME); hooks.bench(); turn(false); toCard(); }; // not in the middle of a click or a drag
  /** A contract in the address opens, and a design in it goes to the sandbox. Both leave the address: a reload would bring them back over the player's changes. A contract that has to be made first is made beside the page. */
  const linked = () => {
    const hash = location.hash, c = /^#c=/i.test(hash), d = c ? null : readLink(hash); if (d === undefined) return false;
    const q = c ? readCode(hash) : null, code = q ? codeFor(q.level, q.seed) : '', o = code === order.code ? order : orders.known.get(code); waiting = o ? '' : code; if (q && !o) { orders.ask(q.level, q.seed, arrive, true, true); return true; } clear();
    if (c) { if (o) bring(o, CAME); else { sandbox = false; design = here().d; note = { d: design, head: 'The link to a contract could not be read.', text: 'It may have been cut short on the way. The contract that you had is still here.' }; } save(); return true; }
    if (d) lay(true, d, 'This design came with the link.', BACK); else note = { d: design, head: 'The link could not be read.', text: 'It may have been cut short on the way. Ask for it again.' }; save(); return true;
  };
  if (made.n !== saved.draw && saved.contract) save(); linked(); addEventListener('hashchange', () => { if (!linked()) return; for (const w of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) w.close(); hooks.bench(); if (waiting) card(); else turn(sandbox); toCard(); });

  const act = byId('b-check'), press = (text: string, icon: string, go: (() => void) | null, main = false) => { label(act, text, icon); off(act, !go); act.onclick = go; act.classList.toggle('main', main); };
  const line = (key: string, head: string, text: string) => h('div', { className: 'note', role: 'status', 'data-k': key }, h('p', {}, h('b', {}, head), ` ${text}`));
  const noteBox = () => [...(full ? [line('full', 'This browser keeps nothing now.', 'Your design lasts until the page is closed.')] : []), ...(waiting ? [line('wait', 'Being drawn up:', 'the contract of your link. It will be on the bench in a moment.')] : []), ...(note?.d !== design || (note.v ?? sandbox) !== sandbox ? [] : [h('div', { className: 'note', role: 'status' }, h('p', {}, h('b', {}, note.head), note.list ? (note.list.length ? ' This had to change for the contract:' : ' Nothing had to change.') : ''), ...(note.list?.length ? [h('ul', {}, ...note.list.map((k) => h('li', {}, k)))] : []), ...(note.text ? [h('p', {}, note.text)] : []), ...(note.go ? [h('button', { type: 'button', 'data-k': 'note-go', textContent: note.go.text, onclick: note.go.run })] : []))])];
  let goalsWere = ''; // the lesson and whether all of its goals were met, to hear when the last one is
  /** The last goal is often met far below the card: on a phone, and in the lists of the Make tab. Without this the player goes on and never sees the reason. */
  const readWhy = () => h('button', { type: 'button', className: 'why', textContent: 'Read why', onclick: () => { const q = byId('card').querySelector<HTMLElement>('.done'); if (!q) return; q.tabIndex = -1; q.scrollIntoView({ block: 'center' }); q.focus({ preventScroll: true }); } });
  const lessonCard = (l: Lesson): [Node[], (Node | string)[]] => {
    const s = hooks.seen(), goals = l.goals.map((g) => ({ g, ok: g.ok(s) })), met = goals.filter((g) => g.ok).length, all = met === goals.length, file = failureAt(l.key), list: Lesson[] = file ? FAILURES : LESSONS, i = list.indexOf(l), next = list[i + 1], miss = goals.find((g) => !g.ok)?.g; if (all) (file ? fileDone : lessonDone)(l.key); if (all && goalsWere === `${l.key} open`) cue('goal'); goalsWere = `${l.key} ${all ? 'met' : 'open'}`;
    // opened from a contract, the key at the foot is the way back from the first moment, and blue once the goals are met: the next lesson is a plain key under “Done” then
    const toNext = next ? () => (file ? hooks.file?.(next.key) : learn(next.key)) : null, nextName = file ? 'Next file' : 'Next lesson';
    if (home.contract) press('Back to your contract', 'contracts', leave, all); else press(next ? nextName : 'Go to the contract', next ? 'learn' : 'check', !all ? null : (toNext ?? (() => { turn(false, null); toCard(); })), all);
    return [[...noteBox(), h('div', { className: 'head' }, h('small', {}, `${file ? 'File' : 'Lesson'} ${i + 1} of ${list.length}`), ...(file ? [h('button', { type: 'button', className: 'quiet', textContent: 'The file', title: 'The letter, the drawing and the evidence', onclick: () => hooks.file?.(l.key) })] : []), h('button', { type: 'button', className: 'quiet', textContent: file ? 'All files' : 'All lessons', onclick: () => hooks.lessons(!!file) }), h('button', { type: 'button', className: 'quiet', textContent: 'Leave', title: home.contract ? 'Back to your contract, with your motor as you left it' : 'Back to your own sandbox design', onclick: leave })), h('h2', { id: 'lesson-t', tabIndex: -1 }, l.title), h('p', {}, l.task), ...(phone() && !l.make && !all ? [h('button', { type: 'button', className: 'wide', id: 'b-place', 'data-k': 'place', textContent: `Go to the rows of the ${l.part === 'motor' ? 'whole motor' : PART_NAMES[l.part as Part].toLowerCase()}`, onclick: () => { hooks.select(l.part as Item); hooks.look(); } })] : []), // on a phone the rows lie below the card, out of sight when the task asks for them
      h('div', { className: 'checks goals' }, ...goals.map(({ g, ok }) => h('div', { className: `todo ${ok ? 'ok' : ''}` }, h('span', { className: 'ck', textContent: ok ? '✓' : '·', role: 'img', 'aria-label': ok ? 'met' : 'not met' }), h('span', { className: 'word' }, ...term(g.label)), h('span', { className: 'n' }, g.now(s))))),
      ...(all ? [h('div', { className: 'note done' }, h('p', {}, h('b', {}, 'Done. '), l.why), h('a', { href: `${hooks.site}${l.page}/`, target: '_blank', rel: 'noopener' }, 'Read more')), ...forCustomer(l.key), ...(home.contract && toNext ? [h('div', { className: 'row', 'data-k': 'onward' }, h('button', { type: 'button', id: 'b-onward', textContent: nextName, onclick: toNext }))] : [])] : [...(hint ? [h('div', { className: 'note' }, h('p', {}, l.hint))] : []), h('div', { className: 'row' }, h('button', { type: 'button', textContent: hint ? 'Show an answer' : 'Give me a hint', onclick: () => { if (hint) set(l.answer); else { hint = 1; card(); } } }), h('button', { type: 'button', textContent: 'Start again', onclick: () => set(l.start) }))])],
      all ? [h('span', { className: 'ok' }, goals.length > 1 ? 'Every goal is met.' : 'The goal is met.'), readWhy()] : [goals.length > 1 ? `${met} of ${goals.length} goals met. ` : '', `${miss!.label}: now `, h('b', { className: 'n' }, miss!.now(s))]];
  };
  /** The check of a motor without an order, against the usual limits. */
  let usual: { d: MotorDesign; u: Usual } | null = null, sending: MotorDesign | null = null, lastBid: { r: Review; b: Bid } | null = null;
  const endsHot = (r: Review) => hotAtEnds(r.checks.find((c) => c.key === 'heat'));
  // ---- the advice of the last batch: it stays on the card until what it speaks of has been changed, or it is closed ----
  const TIP = 'refdb-motor-advice'; let tip: { code: string; text: string; was: string[] } | null = (() => { try { const v = JSON.parse(localStorage.getItem(TIP) ?? 'null'); return v && typeof v.code === 'string' && typeof v.text === 'string' && Array.isArray(v.was) ? v : null; } catch { return null; } })();
  const keepTip = (v: typeof tip) => { tip = v; try { if (v) localStorage.setItem(TIP, JSON.stringify(v)); else localStorage.removeItem(TIP); } catch { /* private window */ } };
  const adviceBox = (): Node[] => { if (!tip || tip.code !== order.code) return []; const now = valuesOf(design, tip.text); if (now.some((v, i) => v !== tip!.was[i])) return []; return [h('div', { className: 'note tip', 'data-k': 'tip' }, h('b', {}, 'After the last batch'), h('button', { type: 'button', className: 'quiet', textContent: 'Close', 'aria-label': 'Close this advice', onclick: () => { keepTip(null); card(); act.focus({ preventScroll: true }); } }), h('p', {}, ...adviceBits(tip.text, hooks.lead)))]; };
  /** Whose motor this one began as, if it is a copy from the community. */
  const afterBox = (): Node[] => { const c = had.after(design); return c ? [h('p', { className: 'hint built-on', 'data-k': 'after' }, 'Built on ', h('bdi', {}, c.name), ' by ', h('bdi', {}, c.company), '. If you share it, its card says so.')] : []; };
  let sandboxBlue: ReturnType<typeof blueInSandbox> = 'none';
  let benchDone: ReturnType<NonNullable<PanelHooks['delivered']>> = null;
  /** A note that says where a design came from (“Your sandbox design is here”) has done its work at the next check by hand, or when the player goes to Make or to the range. One with something to do in it stays. */
  let stay = false; const arrived = () => { if (note && !note.go) note = null; };
  /** The first “Every line is met” of a contract: the lines stay open for a moment and their ticks come one after the other, then they fold as always. With less movement asked for nothing moves, and the sound says it alone. */
  const metOnce = new Set<string>(); let landing: MotorDesign | null = null, landed = 0; const land = () => { if (calmNow()) return; landing = design; clearTimeout(landed); const box = byId('card'); box.classList.add('landing'); box.style.setProperty('--land', `${LANDING.step}ms`); landed = window.setTimeout(() => { landing = null; box.classList.remove('landing'); card(); }, LANDING.stay); };
  const sandboxCard = (): [Node[], (Node | string)[]] => {
    const copy = async (e: Event) => { const b = e.currentTarget as HTMLElement, s = `${hooks.site.startsWith('http') ? hooks.site : location.origin + hooks.site}game/${linkOf(design)}`; try { await navigator.clipboard.writeText(s); b.textContent = 'Copied'; cue('copied'); } catch { prompt('Copy this link', s); } setTimeout(() => (b.textContent = 'Copy link'), 2500); };
    const other = (d: MotorDesign) => { if (!sameDesign(d, design)) usual = null; /* as in lay() */ had.start(d); set(d); };
    const now = usual?.d === design ? usual.u : null, old = !now && usual ? usual.u : null, lines = (now ?? old)?.checks ?? [], miss = now ? lines.filter((l) => !l.pass) : [], met = now ? lines.filter((l) => l.pass) : [], shown = !low() && !miss.length, all = flag('met', shown);
    press(old ? 'Check again' : 'Check the design', 'check', now ? null : () => { usual = { d: design, u: usualCheck(design, bb ?? undefined, askedFor()?.q) }; card(); hooks.facts(); cue(usual.u.pass ? 'pass' : 'fail'); if (phone() && !document.body.dataset.make) toCard('card'); });
    const at_ = askedFor()?.order ?? CONTRACT, cut = now ? burstOf(design, bb ?? burnBackOf(design), at_, now.review) : burstIn(old?.review ?? null);
    const result = now || old ? [h('div', { className: 'checks lines' }, h('div', { className: 'lines-h' }, h('span', { className: 'word' }, ...term((now ?? old)!.asked ? 'What you asked for' : 'Usual limits, no contract')), h('span', {}, old ? 'Last check' : 'Design'), h('span', {}, 'Limit')), ...burstFirst(now ? miss : lines, cut).flatMap((l) => [lineRow(l, now ? l : undefined, l, endsHot((now ?? old)!.review)), ...(l.pass ? [] : under(l, cut, () => []))]), ...(met.length ? [h('button', { type: 'button', className: 'textual all-met', 'data-k': 'met', 'aria-expanded': String(all), onclick: () => turnFlag('met', shown) }, h('span', { className: 'ck', 'aria-hidden': 'true' }, '✓'), miss.length ? `${met.length} of ${lines.length} limits met` : `All ${lines.length} limits met`), ...(all ? met.map((l) => lineRow(l, l)) : [])] : [])), ...(now ? [...figuresBox(now, design, hooks.lead), ...sealBox(design, askedFor()?.order ?? CONTRACT, hooks.lead)] : [])] : [];
    const asked_ = sending === design, ask = () => { if (goesAsItIs(design, order)) return send(); sending = design; card(); byId('sending-t').focus({ preventScroll: true }); toCard('card'); };
    const q_ = askedFor()?.q, blue = (sandboxBlue = blueInSandbox({ checked: !!now, pass: !!now?.pass, forOrder: draftFor(q_, order.code) })), kind = q_ ? 'limits' : 'usual limits', forWhat = q_ ? [h('p', { className: 'hint', 'data-k': 'asked' }, `A draft for ${askWords(q_)}. Its check, its price and its plan are for that. `, h('button', { type: 'button', className: 'textual', onclick: () => { had.askFor(design, null); usual = null; keepAsk(); settle(); act.focus({ preventScroll: true }); } }, 'Take the usual limits'))] : [];
    const toOrder = h('div', { className: 'row', 'data-k': 'send' }, h('button', { type: 'button', className: blue === 'send' ? 'main' : '', textContent: `Send to contract ${order.code}`, title: 'Shows first what the contract would change', onclick: ask }));
    return [[...noteBox(), ...afterBox(), ...(asked_ ? [sendBox(design, order, () => { sending = null; send(); }, () => { sending = null; card(); act.focus({ preventScroll: true }); })] : []), ...forWhat, ...(blue === 'send' ? [toOrder] : []) /* the next step stands where it is seen, above the lines and not under them */, ...nozzleBox(design, hooks.lead), ...result, h('p', {}, 'Everything can be changed: pick a part, and its list has every choice. Or start from another motor.'), h('div', { className: 'row', 'data-k': 'ready' }, h('button', { type: 'button', textContent: 'Ready-made motors', onclick: () => hooks.start() }), h('button', { type: 'button', textContent: 'Design helper', title: 'Say what the motor has to do, and get a few drafts', onclick: () => hooks.start('helper') })), h('div', { className: 'row', 'data-k': 'more' }, h('button', { type: 'button', textContent: 'Random', title: 'A motor with any of the choices', onclick: () => other(goodMotor(Math.random)) }), h('button', { type: 'button', textContent: 'Reset', title: 'Back to the motor that the sandbox starts with', onclick: () => other({ ...OPENING }) }), h('button', { type: 'button', textContent: 'Copy link', title: 'A link to this design', onclick: copy })), ...(blue === 'send' ? [] : [toOrder])],
      !now ? [old ? 'The design has changed. In grey: the last check.' : q_ ? 'Does it do what you asked? Check it.' : 'Is it sound? Check it against the usual limits.'] : now.pass ? [h('span', { className: 'ok' }, q_ ? 'It does what you asked.' : 'Every usual limit is met.'), now.notes.length ? ' Under the limits it says what could be better.' : now.figures.length ? ' Its figures are usual for its size, or better.' : ''] : [h('span', { className: 'bad' }, `${miss.length} of ${lines.length} ${kind} not met.`), ' Open a red line to see why.']];
  };
  /** The bid of a design that has been checked: its mass and its plan. Worked out once, about 30 ms. */
  let bidder: { d: MotorDesign; o: Order; f?: string; b: Bid } | null = null; const bidNow = () => { const floor = shop().floorFor(order.code); if (bidder?.d !== design || bidder.o !== order || bidder.f !== floor?.key) bidder = { d: design, o: order, f: floor?.key, b: bidOf(design, order, bb ?? undefined, undefined, undefined, floor) }; return bidder.b; };
  /** One line under the lines of the order, until a picture has been opened for the first time. */
  const filmHint = () => h('p', { className: 'film-hint', 'data-k': 'film-hint' }, film(), phone() || matchMedia('(pointer: coarse)').matches ? ' Press this sign: a picture shows what the word means.' : ' Point at a word with this sign: a picture shows what it means.'); films.onMet(() => { if (begun && !sandbox) card(); });
  const low = tight; // little room: what is not needed is folded
  const lying = () => document.documentElement.classList.contains('low'); // a phone on its side: the foot lies over the page
  const flag = (v: string, d = false) => (folds.has(v) ? true : folds.has(`-${v}`) ? false : d), turnFlag = (v: string, d: boolean) => { const to = !flag(v, d); folds.delete(v); folds.delete(`-${v}`); folds.add(to ? v : `-${v}`); card(); };
  /** A line of the order. It opens before the check too, and then tells what the line means. */
  const lineRow = (l: Line, c?: Review['checks'][number], was?: Review['checks'][number], ends = false, t?: Turned, just = false) => { // was: the value of the last check, of the design before it was changed. t: what the line would read now, a forecast. just: met, but with too little spare for the batch
    const now = nowOf(l, c, sandbox ? 'Limit' : 'Contract'), k = !c || !Number.isFinite(c.is) ? 0 : Math.max(0, Math.min(1, (0.7 * c.is) / c.need)), fill = h('i'); fill.style.width = `${100 * k}%`; // the mark of the need stands at 70% of the bar
    const f = !c && was ? t : undefined, moved = !!f?.moved, only = just && (c ?? f?.is)?.pass ? [h('b', { className: 'justmet' }, 'only just')] : [], turn = f?.edge ? [h('b', { className: 'justmet' }, 'on its limit')] : f?.turn === 'broke' ? [h('b', { className: 'wasmet' }, 'was met')] : only.length ? only : f?.turn === 'mended' ? [h('b', { className: 'nowmet' }, 'would be met')] : [];
    return h('details', { className: c ? `${c.pass ? 'ok' : 'bad'}${only.length ? ' just' : ''}` : was ? `todo was${f ? ` fore ${f.turn}${moved ? ' moved' : ''}${f.edge ? ' edge' : only.length ? ' just' : ''}` : ''}` : 'todo', 'data-k': l.key, open: open.has(l.key), ontoggle: (e: Event) => { const q = e.currentTarget as HTMLDetailsElement; if (q.open) open.add(l.key); else open.delete(l.key); fillFigures(q); } },
      h('summary', {}, h('span', { className: 'ck', textContent: c ? (c.pass ? '✓' : '✕') : f ? (f.edge ? '≈' : f.is.pass ? '✓' : '✕') : '·', role: 'img', 'aria-label': c ? (c.pass ? (only.length ? 'met, but only just' : 'met') : 'not met') : f ? `forecast: ${f.edge ? 'right on its limit' : `would be ${f.is.pass ? (only.length ? 'met, but only just' : 'met') : 'missed'}`}. At the last check: ${was!.pass ? 'met' : 'not met'}` : was ? `not checked since the change. Before it: ${was.pass ? 'met' : 'not met'}` : 'not checked' }), h('span', { className: 'word' }, ...term(l.label, undefined, now), ...(l.term && l.term !== l.label ? [h('small', { className: 'deep eng' }, l.term)] : [])) /* the engineer's name, in Expert alone (CSS) */, h('span', { className: 'n' }, c ? c.value : moved ? f!.is.value : (was?.value ?? '–')), h('span', { className: 'limit', title: `${l.label}: ${sayLimit(l.limit)}, ${l.when}` }, sayLimit(l.limit)),
        moved ? h('small', { className: 'when then' }, `last check ${was!.value}${f!.limited ? `, limit ${sayLimit(was!.limit)}` : ''}${l.key === 'heat' ? (hotAtEnds(was) !== hotAtEnds(f!.is) ? `, now hottest ${hotAtEnds(f!.is) ? 'at the ends' : 'behind the charge'}` : `, ${hotAtEnds(f!.is) ? 'at the ends' : 'behind the charge'}`) : ''}`, ...turn) : h('small', { className: 'when' }, l.key === 'heat' && (c ?? f?.is ?? was) ? l.when.replace('its hottest', `its hottest, ${hotAtEnds(c ?? f?.is ?? was) ? 'at the ends' : 'behind the charge'}`) : l.when, ...only), ...nearBar(c ?? (moved ? f!.is : was), l)), ...(c ? [h('div', { className: `gauge ${l.better}`, 'aria-hidden': 'true' }, fill)] : []), ...figureBox(l.key, now),
      ...(was && !c ? [h('p', {}, moved ? `With your change it would read ${f!.is.value}: a forecast. ${was.value} is from the last check, and only a check counts.` : `${was.value} belongs to the design of the last check, before you changed it. Check again to see what it is now.`)] : []),
      h('p', { className: 'say' }, `${l.say}`), h('p', {}, `${!sandbox ? 'The contract' : askedFor() ? 'The limit' : 'The usual limit'}: ${sayLimit(l.limit)}, ${l.when}.${l.term && l.term !== l.label ? ` Engineers call it “${l.term}”.` : ''}`), ...(c ? c.working.map((w) => h('p', {}, ...rich(w))) : []), ...(l.key === 'heat' ? [h('p', {}, 'The results of the insulation also show the case in a firing at 20 °C. It is cooler there, because the motor starts cooler.')] : []), ...moversRow(l.key, design, hooks.lead, ends), h('a', { href: `${hooks.site}${l.page}/`, target: '_blank', rel: 'noopener' }, 'Open the topic page'));
  };
  /** Under a line that is missed: the rows that move it. A press goes to the row. */
  const curesFor = (l: Line, r: Review) => { const c0 = r.checks.find((c) => c.key === l.key); return curesOf(l.key, design, r.hot.weakest, c0 && hotAtEnds(c0)); };
  /** With more than one line missed only the first shows its rows, which is the one that the strip leads to. The others keep one word that opens them, and stay open then. */
  /** A line that has just broken comes into sight with the rows that move it, once the hand has let go: never in the middle of a drag, and not on a phone, where the page itself would move away from the size in hand. */
  const brokeSeen = new Set<string>(), inSightNow = (box: HTMLElement) => { if (sandbox) return; const all = [...box.querySelectorAll<HTMLElement>('.lines details.fore.broke')], keys = new Set(all.map((e) => e.dataset.k!)); for (const k of brokeSeen) if (!keys.has(k)) brokeSeen.delete(k); if (base || phone()) return; const fresh = all.filter((e) => !brokeSeen.has(e.dataset.k!)); for (const e of fresh) brokeSeen.add(e.dataset.k!); const last = fresh[fresh.length - 1], rows = last?.nextElementSibling; (rows?.classList.contains('cure') ? (rows.nextElementSibling?.classList.contains('cure') ? rows.nextElementSibling : rows) : last)?.scrollIntoView({ block: 'nearest' }); };
  let openAlso = ''; // under a forecast: the first line that is still missed. Its rows are open like those of the line in hand, without a second press
  const oneByOne = (l: Line, first: Line | undefined, rows: () => Node[]): Node[] => (l === first || flag(`rows-${l.key}`) || came?.line === l.key || openAlso === l.key ? rows() : [cureShut(l.key, l.label, () => turnFlag(`rows-${l.key}`, false))]);
  /** What stands under a missed line of a motor that bursts: the burst itself is the news, and a line that is missed only because of it names nothing to change. `rows`: what stands there otherwise. */
  const under = (l: Line, cut: Burst | null, rows: () => Node[]): Node[] => { const say = (t: string) => cureBox(`${l.key}-burst`, '', [], toRow, h('p', {}, t)); return !cut ? rows() : l.key === 'burst' ? [say(cut.says), ...rows()] : cut.only.includes(l.key) ? [say(ONLY)] : cut.also.includes(l.key) ? [say(ALSO), ...rows()] : rows(); };
  /** Bring a row of the pane to the hand. A finger does not get the keyboard at once: it covers half of a phone, and the slider may be what is wanted. */
  const toRow = (c: Pick<Cure, 'key' | 'part' | 'choice'> & { label?: string }, line?: string) => {
    if (line && !sandbox) came = { line: line.replace(/-burst$/, ''), key: c.key }; atRow = { d: design, part: c.part as Item, key: c.key, label: c.label ?? c.key }; hooks.tell?.('missed', true); hooks.select(c.part as Item); if (c.choice) { hooks.look(true); return picker.open(c.key); } if (depth.simple && (!document.getElementById(`f-${c.key}`) || c.key === 'endInsulation')) { asked.add(c.key); props(); } /* the insulation at the ends gets a row of its own, and then no longer goes with the other */ else if (line) props(); /* the row shows the line that it was opened for */ if (line && begun && !sandbox) card(); // and the name that was pressed is marked
    const e = document.getElementById(`f-${c.key}`) as HTMLInputElement | null, row = e?.closest('.field'); if (!e || !row) return; const fold = row.closest('details'); if (fold) fold.open = true; row.scrollIntoView({ block: phone() ? 'center' : 'nearest' }); if (!phone() && !matchMedia('(pointer: coarse)').matches) { e.focus({ preventScroll: true }); e.select(); } point(row);
  };
  const letter = makeLetter(() => { const m = missionOf(order.code); return { order, bench: benchOf(order.code), reads: m ? [reads('Read first', m.before, hooks.site)] : [], again: fresh && !on.contract.past.length ? null : () => set(startFor(order)), known: firm().known(order.customer) }; });
  const scored = makeScored(() => ({ order, bid: bidNow(), misses: checked?.d === design ? checked.r.checks.filter((c) => !c.pass).length : null, call: callOf(desk, order.code)?.points ?? null }));
  /** For the strip that says what to do now (path.ts): the row that a missed line has led to, and what the last check found, the first line to read first. */
  let atRow: { d: MotorDesign; part: Item; key: string; label: string } | null = null; const missing = new WeakMap<Review, { key: string; label: string }[]>();
  let first_: { d: MotorDesign; o: Order; is: boolean } | null = null;
  const found = () => { if (!checked) return null; const { d, r } = checked; let m = missing.get(r); if (!m) missing.set(r, (m = (d === design ? missedOf(design, bb ?? burnBackOf(design), order, r) : r.checks.filter((c) => !c.pass)).map((c) => ({ key: c.key, label: c.label })))); return { id: r, missed: m, stale: d !== design }; };
  /** What the losses would cost in this batch, worked out between two pictures after a check that is met. The words of the hint lead to what they name. */
  let risk: { d: MotorDesign; t: string; r: Risky | null | undefined } | null = null;
  const riskBox = (): Node[] => {
    if (!bb) return []; const t = hooks.batch(), key = `${order.code} ${t.floor?.key ?? ''}`; if (risk?.d !== design || risk.t !== key) {
      const mine = (risk = { d: design, t: key, r: undefined as Risky | null | undefined }), work = riskSteps(design, bb, t); const step = () => { if (risk !== mine || sandbox) return; const s = work.next(); if (!s.done) return void setTimeout(step); mine.r = s.value; if ((s.value || backNow()) && checked?.d === design) card(); }; setTimeout(step, 30);
    }
    return risk.r ? [h('p', { className: 'risk', 'data-k': 'risk' }, ...adviceBits(risk.r.text, hooks.lead))] : [];
  };
  /** A batch that would hardly be taken (lib/game/path.ts). The plan is that of the risk box, so it is known a moment after the check. */
  const backOf = (d: MotorDesign) => { const p = bb && !sandbox ? knownPlan(d, hooks.batch()) : undefined; return p ? cautionOf(lostOf(d, p), d) : null; }, backNow = () => backOf(design);
  /** Under a forecast: the caution that the last check gave, as it was told, until the next check. */
  const keptCaution = (c: ReturnType<typeof backOf>): Node[] => { if (!c) return []; const all = metBox(c, hooks.lead); for (const n of all) if (n instanceof HTMLElement) { n.classList.add('kept'); n.prepend(h('span', { className: 'from' }, 'Last check')); } return all; };
  /** Where the points are, once every line is met: which of the four things leaves most to win, and the rows that move it. Worked out once for each bid. */
  const mosts = new WeakMap<Bid, Most | null>(), mostBox = (bid: Bid): Node[] => { let m = mosts.get(bid); if (m === undefined) mosts.set(bid, (m = mostOf(order, bid, design))); return m ? [h('p', { className: 'most', 'data-k': 'most' }, m.text, ...(m.rows.length ? [' What moves it: ', ...m.rows.flatMap((q, i) => [...(i ? [', '] : []), textLink(q.word, () => hooks.lead(q.to))]), '.'] : []))] : []; };
  // ---- the live lines: what the lines would read with a change that has not been checked (live.ts). A forecast: nothing of it is kept, and whatever counts asks `checked` ----
  /** `tryD`: the motor that a list is trying. `came`: the missed line and the row of the name that was pressed under it; it stays marked until the next check. `hand`: the size that was changed last. */
  let tryD: MotorDesign | null = null, came: { line: string; key: string } | null = null, hand = '';
  const live = makeLive(() => { if (begun && !sandbox) { card(); foreRows(); } });
  /** Rows that go together and are moved as one step (pairs.ts). The tick stands under the first row of a pair once an answer has named the pair, or while it is set. */
  const joinedUp = new Set<Pair>(), offered = new Set<Pair>();
  const pairTick = (key: string): Node[] => { if (key === 'grainLength') return part === 'motor' || sandbox ? [] : [h('label', { className: 'tick pair', 'data-k': 'pair-length' }, h('input', { type: 'checkbox', id: 'p-steady2', checked: steady, onchange: (e: Event) => { steady = (e.currentTarget as HTMLInputElement).checked; } }), h('span', {}, 'Resize the nozzle too, to keep the pressure'))]; const p = (['cover', 'nozzle'] as const).find((q) => PAIRS[q].row === key); if (!p || !hasPair(p, design) || !(joinedUp.has(p) || offered.has(p))) return []; return [h('label', { className: 'tick pair', 'data-k': `pair-${p}` }, h('input', { type: 'checkbox', id: `p-pair-${p}`, checked: joinedUp.has(p), onchange: (e: Event) => { if ((e.currentTarget as HTMLInputElement).checked) joinedUp.add(p); else joinedUp.delete(p); } }), h('span', {}, PAIRS[p].says))]; };
  /** The key "As one step" of an answer: the tick is set and the hand is led to the row. The charge length has its tick in the pane of the whole motor. */
  const asOne = (kind: 'cover' | 'nozzle' | 'length', line: string) => { if (kind === 'length') { steady = true; came = { line, key: 'grainLength' }; hooks.select('motor'); props(); card(); const e = document.getElementById('f-grainLength') as HTMLInputElement | null, t = document.getElementById('p-steady') as HTMLInputElement | null; if (t) t.checked = true; e?.closest('.field')?.scrollIntoView({ block: phone() ? 'center' : 'nearest' }); if (e && !phone()) { e.focus({ preventScroll: true }); e.select(); } point(e?.closest('.field') ?? null); return; }
    joinedUp.add(kind); offered.add(kind); toRow({ key: PAIRS[kind].row, part: kind === 'cover' ? 'insulation' : 'throat', choice: false }, line); };
  let foreDrawn: MotorDesign | null = null; // the check whose forecast the card shows now
  /** In the middle of a drag: the card shows a forecast already, so the question for the new motor is all that it needs. False: the card has to be drawn. */
  const foreAsked = () => { if (sandbox || !checked || checked.d === design || foreDrawn !== checked.d || tryD) return false; live.want(design, order, !!base); return true; };
  /** The answer has come: the lines under the sizes in hand, in place. The rows around them stay as they are. */
  const foreRows = () => { for (const key of new Set([came?.key ?? '', hand])) { if (!key) continue; const old = [...byId('props').querySelectorAll<HTMLElement>('.fore-row')].find((e) => e.dataset.k === `fore-${key}`), now = liveRow(key)[0] as HTMLElement | undefined; if (old && now) morph(old, [...now.childNodes]); else if (!old !== !now && document.getElementById(`f-${key}`)) props(); } handInSight(); };
  /** The forecast for the motor on the bench, or for the one that a list is trying, against the last check of this order. Null: there is no check, or this is the motor that was checked. `turns` is null until the first answer. */
  const foreNow = (): { d: MotorDesign; turns: Turned[] | null; weakest: Review['hot']['weakest'] | null; lost: Lost | null; just: Just[]; busy: boolean; tried: boolean } | null => { const d = tryD ?? design; if (sandbox || !checked || d === checked.d) { live.drop(); return null; } const { f, exact } = live.want(d, order, !!base, hooks.batch()); return { d, turns: f ? turnsOf(checked.r.checks, f.checks) : null, weakest: f?.weakest ?? null, lost: f?.lost ?? null, just: f?.just ?? [], busy: !exact, tried: !!tryD }; };
  /** The same of the motor that was checked: what its batch would lose and the lines that are met only just, from the plan that the card works out a moment after the check. Null until then. */
  const risks = new WeakMap<Plan, { lost: Lost; just: Just[] }>(), riskNow = () => { if (sandbox || !bb || checked?.d !== design) return null; const t = hooks.batch(), p = knownPlan(design, t); if (!p) return null; let r = risks.get(p); if (!r) risks.set(p, (r = { lost: lostOf(design, p), just: justOf(soundOf(design, bb, t).b, p, checked.r.checks) })); return r; };
  /** Under a size: the line that its row was opened for, with its number moving, and every line that the change would turn. It stands there from the check on, so nothing jumps when the hand begins. */
  const liveRow = (key: string): Node[] => { if (sandbox || !checked) return []; const own = came?.key === key ? came.line : null; if (!own && hand !== key) return []; const f = foreNow(), turns = f?.turns ?? turnsOf(checked.r.checks, checked.r.checks), heat = turns.find((t) => t.key === 'heat'), at = heat && !heat.is.pass ? (hotAtEnds(heat.is) ? 'endInsulation' : 'insulation') : '', row = at && at !== key && (key === 'insulation' || key === 'endInsulation') ? rowAt('insulation', at, design) : null;
    const e = foreRow(key, turns, own, !!f?.busy, f ? f.just : (riskNow()?.just ?? []), row ? { says: `The case is hottest ${at === 'endInsulation' ? 'at the ends' : 'behind the charge'} now, where this row does not reach. What holds it: `, row: row.label, go: () => toRow(row, 'heat') } : null); return e ? [e] : []; };
  /** What stands under a line of the last check, after a change: as it was told, and marked as that. */
  const keptAs = (all: Node[], burst = false) => { for (const n of all) if (n instanceof HTMLElement && n.classList.contains('cure') && (!burst || /^cure-\w+-burst$/.test(n.dataset.k ?? ''))) { n.classList.add('kept'); n.title = 'From the last check'; } return all; };
  /** After a check the row can also say which of its names is enough alone. */
  const recipe = <T extends HTMLElement>(row: T, line: string) => taught(row, line, (key) => learn(key)); // a lesson that is done leaves its recipe under the line (taught.ts)
  const adviser0 = makeAdviser({ pair: (kind, line) => asOne(kind, line), go: (r, line) => (r.make ? hooks.lead({ make: r.make }) : toRow(r, line)), again: () => { if (begun && !sandbox) card(); }, say: hooks.say, learn: (key) => learn(key) }), adviser = { ...adviser0, row: (...a: Parameters<typeof adviser0.row>) => taught(adviser0.row(...a), a[0].key, (key) => learn(key)), /* after a change the recipe stays, under what the last check was told */ kept: (...a: Parameters<typeof adviser0.kept>) => { const e = adviser0.kept(...a); return e && recipe(e, a[0].key); } };
  /** On a phone the rows of a part lie a long swipe below the lines. The foot of the page is always in reach there, so it gets a key that goes back to the red lines. */
  const toLines = (): (Node | string)[] => (phone() ? [' ', h('button', { type: 'button', className: 'why', 'data-k': 'to-lines', id: 'b-lines', textContent: 'Back to the lines', onclick: () => { const e = byId('card').querySelector<HTMLElement>('.checks details:is(.bad, .fore.missed, .fore.broke)') ?? byId('card').querySelector<HTMLElement>('.checks'); /* red by the check, or by the forecast */ e?.scrollIntoView({ block: 'center' }); point(e); } })] : []);
  const contractCard = (): [Node[], (Node | string)[]] => {
    if (checked && checked.d !== design && sameDesign(checked.d, design)) checked = { ...checked, d: design }; // the change was taken back by hand: it is as before
    // real: the check of the motor on the bench. fore: a forecast for the motor as it has changed since, or as a list tries it. The lines show one or the other; the key, the bid and the blue go by the check alone
    const real = checked?.d === design ? checked.r : null, fore = foreNow(), now = fore ? null : real; foreDrawn = fore ? checked!.d : null; const old = fore ? checked!.r : null, lines = linesOf(order, fore?.d ?? design), of = (l: Line) => now?.checks.find((q) => q.key === l.key), miss = lines.filter((l) => now && !of(l)?.pass), met = lines.filter((l) => of(l)?.pass), bid = real ? bidNow() : null, worth = bid && real!.pass ? sayPoints((1 - CALL_SHARE) * weighed(compare(order, bid))) : '';
    const cut = now ? burstOf(design, bb ?? burnBackOf(design), order, now) : burstIn(checked?.r ?? null); // a burst cuts other lines short, so its line stands first
    if (bid && real) lastBid = { r: real, b: bid }; const before = (l: Line) => old?.checks.find((q) => q.key === l.key), turn = (l: Line) => fore?.turns?.find((t) => t.key === l.key);
    press(checked && !real ? 'Check again' : 'Check the design', 'check', real ? null : () => { if (stay) stay = false; else arrived(); const t = picker.dropped(); checked = { d: design, r: review(design, bb ?? undefined, order) }; came = null; hand = ''; live.drop(); live.warm(); if (t) note = { d: design, head: `“${t.name}” was only tried.`, text: 'It is not in the motor, so this check is without it.', go: { text: `Use ${t.name}`, run: () => { picker.take(t.key, t.v); } } }; if (fresh) { fresh = false; save(); } const moment = metMoment({ pass: checked.r.pass, code: order.code, had: metOnce }); if (moment === 'met-first') { metOnce.add(order.code); land(); } card(); hooks.facts(); cue(moment); if (phone() && !document.body.dataset.make) toCard('card'); if (!checked.r.pass) hooks.tell?.('missed'); });
    const red = burstFirst(now ? miss : lines.filter((l) => old && !before(l)?.pass), cut), lost = red.map((l) => ({ key: l.key, label: l.label })); openAlso = fore?.turns ? (red.find((l) => !turn(l)?.is.pass)?.key ?? '') : '';
    // the batch: what it would lose and the lines that are met only just, by the forecast or by the plan of the check. The caution counts only where every line is met, as at the foot of a check
    const risk = fore ? (fore.lost ? { lost: fore.lost, just: fore.just } : null) : riskNow(), allMet = fore ? !!fore.turns?.every((t) => t.is.pass) : !!real?.pass, caution = allMet && risk ? cautionOf(risk.lost, fore?.d ?? design) : null, cause = caution ? lineOfLoss(risk!.lost) : null;
    const justOn = (l: Line) => ((fore ? turn(l)?.is.pass : of(l)?.pass) ? risk?.just.find((j) => j.key === l.key) : undefined), close = (l: Line) => !!justOn(l) || cause === l.key, shaky = (l: Line) => close(l) || !!turn(l)?.edge;
    const noteOf = (l: Line): Node[] => { const j = justOn(l), text = j ? sayJust(j, hooks.batch().qty) : cause === l.key ? 'Most of the motors that this batch would lose are lost to this line.' : ''; return text ? [h('div', { className: 'cure just', 'data-k': `just-${l.key}` }, h('p', {}, text))] : []; };
    // the rows that move a line now: with a forecast for the motor on the bench they go by it, because a change can move the hottest place or the part that goes first
    const moves = (l: Line): Cure[] => { const t = turn(l); return t && fore!.weakest && !fore!.tried ? curesOf(l.key, design, fore!.weakest, hotAtEnds(t.is)) : curesFor(l, old!); }, changeRow = (l: Line): Node[] => { const all = moves(l); return all.length ? [recipe(cureBox(l.key, 'Change', all, toRow), l.key)] : []; };
    const link = (key: string, text: string, open: () => void) => h('button', { type: 'button', className: 'textual', 'data-k': key, textContent: text, 'aria-haspopup': 'dialog', onclick: open }), shown = !low() && !red.length, all = flag('met', shown) || landing === design, began = fresh && !on.contract.past.length;
    // after a change the card keeps the places of the last check: its missed lines with what they were told, then the lines that were met. One of those that would now be missed stands in sight under them, fold or no fold. Nothing above it moves
    const wasMet = old ? lines.filter((l) => before(l)?.pass) : [], broke = wasMet.filter((l) => turn(l)?.turn === 'broke'), fold = (n: number, said: string, rows: Node[]) => (n ? [h('button', { type: 'button', className: 'textual all-met', 'data-k': 'met', 'aria-expanded': String(all), onclick: () => turnFlag('met', shown) }, h('span', { className: 'ck', 'aria-hidden': 'true' }, '✓'), said), ...rows] : []);
    const chip = (l: Line, calm: boolean) => h('button', { type: 'button', className: `lm ${calm ? 'worse' : 'breaks'}`, 'data-k': `wb-${l.key}`, title: `${l.label}: bring its row into sight`, onclick: () => byId('card').querySelector(`details[data-k='${l.key}']`)?.scrollIntoView({ block: 'nearest' }) }, h('i', { 'aria-hidden': 'true' }, calm ? '≈' : '✕'), shortOf(l.key, l.label));
    /** One line that stays in sight over the bid, however far the card is scrolled (CSS): the lines that would break, and those that are close to their limit. The rows themselves stand under it. */
    const inSight = (bad: Line[], near: Line[]): Node[] => (bad.length || near.length ? [h('div', { className: 'would-break', 'data-k': 'would-break' }, ...(bad.length ? [h('span', {}, 'Was met, would be missed'), ...bad.map((l) => chip(l, false))] : []), ...(near.length ? [h('span', {}, near.some((l) => close(l)) ? 'Met, but only just' : 'On its limit'), ...near.map((l) => chip(l, true))] : []))] : []);
    const rows: Node[] = now ? [...burstFirst(miss, cut).flatMap((l) => [lineRow(l, of(l), undefined, endsHot(now)), ...under(l, cut, () => oneByOne(l, red[0], () => [adviser.row(l, curesFor(l, now), design, order, lost)]))]), ...fold(met.length, miss.length ? `${met.length} of ${lines.length} lines met` : `All ${lines.length} lines met`, [...inSight([], all ? [] : met.filter(close)), ...(all ? met : met.filter(close)).flatMap((l) => [lineRow(l, of(l), undefined, endsHot(now), undefined, close(l)), ...noteOf(l), ...(close(l) ? [recipe(cureBox(l.key, 'Change', curesFor(l, now), toRow), l.key)] : [])])])]
      : old ? [...red.flatMap((l) => [lineRow(l, undefined, before(l), endsHot(old), turn(l), close(l)), ...noteOf(l), ...keptAs(under(l, cut, () => oneByOne(l, red[0], () => { const k = adviser.kept(l, moves(l), checked!.d, order, lost, design); return k ? keptAs([k]) : changeRow(l); })), true)]), ...fold(wasMet.length, `${red.length ? `${wasMet.length} of ${lines.length}` : `All ${lines.length}`} lines met at the last check`,
          [...inSight(broke.filter((l) => !turn(l)?.edge), wasMet.filter(shaky)), ...(all ? wasMet : wasMet.filter((l) => broke.includes(l) || shaky(l))).flatMap((l) => [lineRow(l, undefined, before(l), endsHot(old), turn(l), close(l)), ...noteOf(l), ...((turn(l)?.turn === 'broke' || shaky(l)) && !fore!.tried ? changeRow(l) : [])])]), h('p', { className: 'fore-says', 'data-k': 'fore-says' }, FORE_SAYS)]
        : lines.map((l) => lineRow(l));
    const done_ = (benchDone = hooks.delivered?.() ?? null); // a contract that is delivered: the foot says what it brought and what follows, and not only “Not checked yet”
    return [[...noteBox(), ...adviceBox(), ...afterBox(), h('div', { className: 'order' }, badge(order.customer, 42), h('div', {}, h('h2', { id: 'order-t', tabIndex: -1 }, order.title), h('small', {}, [CUSTOMERS[order.customer as keyof typeof CUSTOMERS].name, firm().known(order.customer)].filter(Boolean).join(', ')))),
      h('dl', { className: 'block' }, ...([['Contract', order.code], ['Motors', `${order.qty} at ${pounds(payOf(order))}`], ['Case', `⌀ ${order.od} mm`]] as const).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))),
      ...decisionBox(order.code), // an order of the campaign: its one decision, named before the report tells it
      ...(printOf(order) ? [h('p', { className: 'hint may', 'data-k': 'print' }, printOf(order))] : []), // a 3D-printed case: welcome, or not and why
      h('div', { className: 'order-links' }, link('t-about', 'Read the contract', () => letter.open()), link('t-rules', 'How you win the job', () => scored.open()), h('button', { type: 'button', className: 'textual', 'data-k': 't-board', textContent: 'All contracts', onclick: hooks.board })),
      ...(began ? [h('div', { className: 'told', 'data-k': 'about' }, whoOf(order))] : []), // who wants it and what for: what a first look needs. All of it is in the window
      ...(began ? [h('p', { className: 'task', 'data-k': 'task' }, benchOf(order.code))] : []), // the one sentence that a first visit needs: never folded
      ...nozzleBox(design, hooks.lead), // above the lines: it is why they are missed
      h('div', { className: `checks lines${low() && !now && !old ? ' dense' : ''}` }, h('div', { className: 'lines-h' }, h('span', {}, checked ? 'What it must do' : `${lines.length} things it must do`), h('span', {}, fore?.turns ? `Forecast${fore.busy ? ' …' : ''}` : old ? 'Last check …' : 'Yours'), h('span', {}, 'Limit')), ...rows),
      ...(films.met ? [] : [filmHint()]),
      ...(real ? [...sealBox(design, order, hooks.lead), ...insertBox(design, hooks.lead)] : []),
      bidTable(order, bid ?? (old && lastBid?.r === old ? lastBid.b : null), !real && !!old), ...(lying() && real?.pass ? [...(backNow() ? [] : mostBox(bid!)), ...riskBox()] : [])],
      // the foot. A forecast speaks of the lines alone: how many motors the batch would lose is worked out with the check, so a caution of the last check stays, marked, and the forecast says that the check decides it
      fore ? [...(!fore.turns ? ['The design has changed. Working out what the lines would read …'] : ((v) => (v.ok && caution ? [...metBox({ ...caution, head: caution.head.replace('Every line is met', 'Forecast: every line would be met') }, hooks.lead), h('span', { className: 'rest' }, fore.tried ? ' Take the option and check, to make it count.' : ' Check to make it count.')] /* the caution of the check, a check early: the same plan of the batch, worked out beside the page */
          : [h('span', { className: v.tone === 'ok' ? (fore.lost || !(old!.pass && backOf(checked!.d)) ? 'ok' : '') /* no green beside a caution of the last check: green would say “ready” */ : v.tone }, v.head), v.rest]))(sayFore(fore.turns, fore.tried, !!fore.lost, lines.filter((l) => justOn(l)).map((l) => l.label)))), ...(fore.lost ? [] : keptCaution(old!.pass ? backOf(checked!.d) : null)), ...(old && !old.pass ? toLines() : []), ...(old?.pass && fore.turns?.some((t) => !t.is.pass) ? toLines() : [])]
        : !now ? (done_ ? [h('span', { className: 'ok' }, done_.say), h('div', { className: 'row', 'data-k': 'onward' }, h('button', { type: 'button', className: on.contract.past.length ? '' : 'main', onclick: done_.go }, done_.button))] : ['Not checked yet.']) : now.pass ? [...metBox(backNow(), hooks.lead), h('span', { className: 'rest' }, ' On paper ', ...termAs('your offer', 'Offer'), ' is worth ', h('b', { className: 'n' }, worth), `${shop().floorFor(order.code) ? ', made in your workshop' : ''}. Your call at the range can add up to ${Math.round(100 * CALL_SHARE)}.`), benchScale((1 - CALL_SHARE) * weighed(compare(order, bid!))), ...(lying() ? [] : [...(backNow() ? [] : mostBox(bid!)) /* points are no news for a batch that comes back */, h('button', { type: 'button', className: 'why fold', 'aria-expanded': String(flag('foot')), textContent: flag('foot') ? 'Less' : 'More', onclick: () => turnFlag('foot', false) }) /* the long paragraph on the risk waits behind it; on a phone, over the rows of Make, the rest does too (CSS) */, ...riskBox()])] : [h('span', { className: 'bad' }, `${miss.length} of ${lines.length} lines not met.`), ' No delivery yet.', ...toLines()]];
  };
  /** A phone shows the picture first. Two keys under it say that there is an order, and what is picked, and go there. */
  const jump = (inLesson: boolean) => { const a = byId('to-card'), n = checked?.d === design ? checked.r.checks.filter((c) => !c.pass).length : null; a.hidden = sandbox && !inLesson; morph(a, [h('small', {}, inLesson ? (failureAt(lesson!.key) ? 'The file' : 'The lesson') : 'The contract'), h('span', {}, inLesson ? lesson!.title : n === null ? `${linesOf(order, design).length} things it must do` : n ? `${n} of ${checked!.r.checks.length} lines missed` : backNow() ? 'Met, but the batch may come back' : 'Every line is met')]); };
  byId('to-card').onclick = () => { toCard('card'); point(byId('card').querySelector('.order h2, #lesson-t')); }; byId('to-rows').onclick = () => hooks.look();
  const card = () => {
    const box = byId('card'), was = box.contains(document.activeElement); byId('m-contract').setAttribute('aria-pressed', String(!sandbox)); byId('m-sandbox').setAttribute('aria-pressed', String(sandbox));
    const inLesson = sandbox && !!lesson, [kids, state] = inLesson ? lessonCard(lesson!) : sandbox ? sandboxCard() : contractCard(); if (came && !sandbox) for (const k of kids) if (k instanceof Element) for (const q of k.querySelectorAll(`[data-k='cure-${came.line}-${came.key}']`)) { q.classList.add('came'); q.setAttribute('aria-current', 'true'); } /* the name that led to the row in hand */ morph(box, kids); fillFigures(box); if (box.querySelector('.would-break')) box.style.setProperty('--bid-h', `${Math.round(box.querySelector('.bid')?.getBoundingClientRect().height ?? 0)}px`); inSightNow(box); morph(byId('state'), state); byId('b-range').classList.toggle('main', !inLesson); // blue is the next step, and in a lesson that is the next lesson
    if (!sandbox) { // on an order it is the check, then what the check says, then Make, and then the range. The strip knows which, and without it Make is left out
      const now = checked?.d === design ? checked.r : null, next = hooks.blue(), way = !!now?.pass && next === 'make'; if (way) press('Go to Make', 'make', () => hooks.tab(true)); act.dataset.to = way ? 'make' : ''; act.classList.toggle('main', way || (!now && (next ?? 'check') === 'check')); byId('b-range').classList.toggle('main', !!now?.pass && (next ?? 'range') === 'range'); if (benchDone && !now && !on.contract.past.length) act.classList.remove('main'); /* the one blue key is the step after the delivery, in the line above */
    } else { act.dataset.to = ''; const blue = inLesson ? 'none' : sandboxBlue; if (!inLesson) act.classList.toggle('main', blue === 'check'); byId('b-range').classList.toggle('main', blue === 'range'); } // in the sandbox the blue key is the one that the line above talks about (blueInSandbox)
    jump(inLesson);
    if (was && !box.contains(document.activeElement)) act.focus({ preventScroll: true }); // the button that was pressed has gone
  };

  // ---- the selected part ----
  /** The design that this one began as. A value that differs from it is marked. */
  const from = { key: '', d: SANDBOX }, start = () => { const key = !sandbox ? order.code : (lesson?.key ?? ''); if (from.key !== key || from.d === SANDBOX) { from.key = key; from.d = !sandbox ? startFor(order) : (lesson?.start ?? OPENING); } return from.d; };
  /** What a box says when it could not take the number that was typed. It goes with the next change. */
  let stop: { key: string; text: string; d: MotorDesign } | null = null;
  const field = (e: Event) => e.currentTarget as HTMLInputElement, ARROW: Record<string, number> = { ArrowUp: 1, ArrowDown: -1 };
  /** A press in a box of a size takes the whole number, so that the first key replaces it. The browser sets its cursor after the focus, with a finger later than with a mouse, so the end of the same press takes it again. A second press sets the cursor. */
  let newly: HTMLInputElement | null = null; const whole = { onfocus: (e: Event) => { newly = field(e); newly.select(); }, onclick: (e: Event) => { const q = field(e); if (newly === q && q.selectionStart === q.selectionEnd) q.select(); newly = null; } };
  let more = false, also = false; // the rare sizes are unfolded; in Simple, what else is set
  const mixes = makeMixes(), stale = () => { const m = design.mixName ? mixOf(design) : null, was = m && mixes.all.find((q) => q.name === m.name); return !!was && !sameMix(was, m!); }; // the numbers have changed since it was kept
  mixes.changed(() => { if (begun && part === 'propellant') props(); });
  const props = () => {
    const name = (id: string, text: string, shown = text) => { const own = CHOICE_WORDS[id.slice(2)], q = own ? term(id === 'c-caseMat' ? 'Case material' : text, own)[1] : term(text)[1]; return h('div', { className: 'lab' }, h('label', { htmlFor: id, className: q ? 't' : '' }, tied(shown)), ...(q ? [q] : [])); }; // shown: shorter than the word that is explained
    const began = start(), pick = (id: string, text: string, options: [string, string][], value: string, to: (v: string) => void, first = value) => h('div', { className: `field pick${first === value ? '' : ' changed'}`, 'data-k': `k-${id}` }, name(id, text), h('select', { id, onchange: (e: Event) => to((e.currentTarget as HTMLSelectElement).value) }, ...options.map(([v, t]) => h('option', { value: v, selected: v === value }, t))));
    /** The row of one choice: what the motor has now. It opens the picker, in the place of this grid. */
    const choice = (c: Choice, text = c.label.replace('at the nozzle', 'at nozzle')) => { const id = `c-${c.key}`, o = optionOf(c, design), was = optionOf(c, began), is = `${nameOf(c, design)}${c.key === 'propellant' && stale() ? ', changed' : ''}`; return h('div', { className: `field pick${o === was ? '' : ' changed'}`, 'data-k': `k-${id}` }, name(id, c.label, text), h('button', { type: 'button', id, className: 'open', 'aria-haspopup': 'listbox', 'aria-label': `${text}: ${is}. Change it`, title: `${o === was ? '' : `It was: ${was.name}. `}${c.ask}`, onclick: () => picker.open(c.key) }, h('span', {}, is), h('i', { 'aria-hidden': 'true' }, '…'))); };
    /** A slider. A pointer that lets go of it gives a change event. The arrow keys give one for each step, so there the key that comes up counts. */
    const slide = (o: { id: string; key?: string; min: number; max: number; step: number; value: number; name?: string }, to: (v: number) => (from: MotorDesign) => MotorDesign) => {
      const up = () => { if (keyed) { keyed = false; letGo(); } };
      const e = h('input', { type: 'range', id: o.id, min: String(o.min), max: String(o.max), step: String(o.step), defaultValue: String(o.value), ...(o.name ? { 'aria-label': o.name } : {}), oninput: (v: Event) => { held.add(field(v)); drag(to(+field(v).value)); cross.see(o.key ?? ''); }, onchange: () => { if (!keyed) letGo(); }, onkeydown: (v: KeyboardEvent) => { if (/^(Arrow|Page|Home|End)/.test(v.key)) keyed = true; }, onkeyup: up, onblur: up });
      e.style.setProperty('--at', `${(100 * (o.value - o.min)) / (o.max - o.min || 1)}%`); return e;
    };
    const paired = (key: string): Pair | null => (['cover', 'nozzle'] as const).find((q) => PAIRS[q].row === key && joinedUp.has(q) && hasPair(q, design)) ?? null;
    const slider = (f: SizeRow, sub = false) => numbers({ key: f.key, label: f.label, unit: f.unit, step: f.step, grid: f.grid, range: [f.min, f.max], sub, get: (d) => getField(d, f.key), to: (v) => (from) => { const p = paired(f.key); return p ? together(p, from, v, sandbox) /* what goes with the row moves along (pairs.ts) */ : ends(from, setField(from, f.key, v, sandbox, (part === 'motor' || (!sandbox && f.key === 'grainLength')) && steady)); /* on a contract the charge length takes the nozzle along in the pane of the charge too: a longer charge alone raises the pressure, and the burst line breaks */ } }), ends = (from: MotorDesign, e: MotorDesign) => (depth.simple && !asked.has('endInsulation') && from.endInsulation !== undefined && e.insulation !== from.insulation && e.caseOd === from.caseOd ? setField(e, 'endInsulation', Math.max(e.insulation, from.endInsulation + e.insulation - from.insulation), sandbox) : e); // in Simple the insulation at the ends has no row until a line of the check leads there, so it gets thicker or thinner by as much
    /** The row of one size: its name, a box to type in, its unit and a slider. */
    const numbers = (f: { key: string; label: string; unit: string; step: number; grid?: number; range: readonly [number, number]; get: (d: MotorDesign) => number; to: (v: number) => (from: MotorDesign) => MotorDesign; slide?: string; sub?: boolean }) => {
      const [min, max] = f.range, id = `f-${f.key}`, value = f.get(design), to = (v: number) => { hand = f.key; return f.to(v); }, back = (q: HTMLInputElement) => { q.value = q.defaultValue = String(f.get(design)); q.removeAttribute('aria-invalid'); };
      const typed = (e: Event) => { const q = field(e), n = evaluate(q.value); if (Number.isNaN(n)) { stop = { key: f.key, text: 'Type a number', d: design }; props(); q.setAttribute('aria-invalid', 'true'); return; } set(to(n)(design)); cross.see(f.key); const got = f.get(design); const said = typedWords(n, got, f.grid ?? f.step, f.unit); stop = said ? { key: f.key, text: said, d: design } : null; back(q); if (stop) props(); };
      const first = f.get(began), changed = Number.isFinite(first) && Math.abs(first - value) > 1e-6, text = h('input', { type: 'text', id, defaultValue: String(value), inputMode: 'text', autocomplete: 'off', title: `${changed ? `It was ${first} ${f.unit}. ` : ''}You can type a sum, such as 120 + 2*1.5`, ...whole, onchange: typed, onkeydown: (e: KeyboardEvent) => { const q = field(e), s = ARROW[e.key], n = evaluate(q.value); if (e.key === 'Escape') back(q); if (s) { e.preventDefault(); drag(to((Number.isNaN(n) ? f.get(design) : n) + s * f.step * (e.shiftKey ? 10 : 1))); } }, onkeyup: (e: KeyboardEvent) => { if (ARROW[e.key]) drop(); }, onblur: drop });
      return h('div', { className: `field${changed ? ' changed' : ''}${f.sub ? ' sub' : ''}`, 'data-k': `k-${id}` }, name(id, f.label, f.sub ? f.label.replace(', nozzle end', '') : f.key === 'insulation' && part === 'motor' ? 'Insulation' : f.label), text, h('span', {}, f.unit === '°' ? 'deg' : f.unit), slide({ id: f.slide ?? `r-${f.key}`, key: f.key, min, max, step: f.step, value, name: f.label }, to), ...inMm(f.key), ...(stop?.key === f.key && stop.d === design ? [h('p', { className: 'held', role: 'status' }, stop.text)] : []), ...liveRow(f.key), ...pairTick(f.key));
    };
    /** Under a size that is a ratio: how long it is, and what the order asks of it. */
    const inMm = (key: string): Node[] => { const mm = lengthOf(design, key), tail = !sandbox && key === 'tubeL' && order.extra.find((e) => e.key === 'tail'); return mm ? [h('p', { className: 'does', 'data-k': `mm-${key}` }, `That is ${mm}.${tail ? ` The contract asks for ${tail.limit} mm or more.` : ''}`)] : []; };
    /** A value that the customer has set, or that belongs to the propellant as it is made. */
    const fixed = (f: SizeRow) => h('div', { className: 'field fixed', 'data-k': `x-${f.key}`, title: `${f.shut}${f.key === 'caseOd' ? '' : ': it can be changed in the sandbox only'}` }, h('div', { className: 'lab' }, ...term(f.label)), h('output', {}, icon('lock'), String(getField(design, f.key))), h('span', {}, f.unit === '°' ? 'deg' : f.unit));
    const row = (f: SizeRow, sub = false) => (f.shut ? fixed(f) : slider(f, sub)), of = (...keys: string[]) => keys.flatMap((k) => (['motor', 'charge', 'throat', 'cone', 'closure'] as const).flatMap((p) => sizesOf(p, design, sandbox).filter((f) => f.key === k))).map((f) => row(f));
    /** The choices of the part, the sizes of each right under it, then the other sizes, and the rare ones folded away. */
    const grid = (p: Item) => {
      const sizes = sizesOf(p, design, sandbox), used = new Set<SizeRow>(), out: Node[] = []; for (const c of choicesOf(p, design)) { out.push(choice(c)); for (const f of sizes) if (!f.rare && optionOf(c, design).sizes?.includes(f.key) && !used.has(f)) { used.add(f); out.push(row(f, true)); } if (c.key === 'contour') out.push(...bend()); }
      const rare = sizes.filter((f) => f.rare), other = rare.filter((f) => Math.abs(getField(design, f.key) - getField(began, f.key)) > 1e-6).length; out.push(...sizes.filter((f) => !f.rare && !used.has(f)).map((f) => row(f)));
      if (rare.length) out.push(h('details', { className: 'sec more', 'data-k': 'more', open: more, ontoggle: (e: Event) => { more = (e.currentTarget as HTMLDetailsElement).open; } }, h('summary', {}, `More sizes `, h('small', {}, `${rare.length}${other ? `, ${other} changed` : ''}`)), ...rare.map((f) => row(f)))); return out;
    };
    /** The board on which the nozzle is drawn, whatever its shape is now. */
    const bend = () => { const no = design.profile ? refusal(design, true) : null; return [wide(design.profile ? 'Change the drawing' : 'Draw the nozzle', () => bender.open(), 'bend'), ...(no ? [h('p', { className: 'hint warn', 'data-k': 'bent' }, `${no} Until then ${Math.round(100 * (1 - NO_ANSWER))}% of the push counts as lost to the sides (a game value).`)] : [])]; };
    const wide = (text: string, go: () => void, key = text.slice(0, 12)) => h('button', { type: 'button', className: 'wide', textContent: text, 'data-k': key, onclick: go });
    // the look changes nothing that was checked
    const restyle = (d: MotorDesign) => { if (sameDesign(d, design)) return; if (checked?.d === design) checked = { ...checked, d }; if (usual?.d === design) usual = { ...usual, d }; if (note?.d === design) note = { ...note, d }; set(d); };
    const words = () => h('div', { className: 'field pick', 'data-k': 'k-name' }, h('label', { htmlFor: 'p-name' }, 'Name'), h('input', { type: 'text', id: 'p-name', className: 'words', maxLength: 18, defaultValue: design.name ?? '', placeholder: firm().name ? 'Painted under the company' : 'Painted on the case', autocomplete: 'off', onchange: (e: Event) => { restyle(nameIt(design, field(e).value)); field(e).value = field(e).defaultValue = design.name ?? ''; } }));
    const owner = () => { const c = firm().company; return h('div', { className: 'field pick', 'data-k': 'k-firm' }, h('label', { htmlFor: 'p-firm' }, 'Company'), h('button', { type: 'button', id: 'p-firm', className: 'open', 'aria-haspopup': 'dialog', title: 'Its name and logo stand on every motor', onclick: () => firm().edit() }, ...(c?.name ? [logo(c.mark, 20, PANEL)] : []), h('span', {}, c?.name || 'Give it a name and a logo'), h('i', { 'aria-hidden': 'true' }, '…'))); };
    /** The numbers of the propellant as one of the player's own: its name, and whether it is on the list. */
    const ownMix = (): Node[] => {
      const m = mixOf(design), head = h('h2', {}, 'Your own propellant'); if (!m) return [head, h('p', { className: 'hint' }, 'Change a number above, and you can keep the set under a name, for your other designs too.')];
      const was = mixes.all.find((q) => q.name === m.name), kept = !!was && sameMix(was, m), call = (as: string | null) => { const { mixName: _, ...rest } = design; if (as !== null) restyle(as ? { ...rest, mixName: as } : rest); props(); };
      return [head, h('div', { className: 'field pick', 'data-k': 'k-mix' }, h('label', { htmlFor: 'p-mix' }, 'Name'), h('input', { type: 'text', id: 'p-mix', className: 'words', maxLength: 60, defaultValue: m.name, placeholder: UNNAMED_MIX, autocomplete: 'off', title: `At most ${LONGEST} characters`, onchange: (e: Event) => { const as = cleanName(field(e).value); call(kept && as ? mixes.rename(m.name, as) : as); field(e).value = field(e).defaultValue = design.mixName ?? ''; } })),
        kept ? wide('Delete it from your list', () => { mixes.drop(m.name); props(); }, 'keep') : was ? wide('Keep the new numbers', () => { mixes.put(m); props(); }, 'keep') : mixes.full ? h('p', { className: 'hint' }, `Your list is full, with ${MOST_OWN} of them. Choose one that you do not need, and delete it here.`) : wide('Keep it on your list', () => call(mixes.keep(m)), 'keep'),
        h('p', { className: 'hint', role: 'status' }, kept ? `It is on your list of propellants${mixes.kept ? ', in this browser' : ' until you close this page: the browser stores nothing'}.` : was ? `“${m.name}” on your list has other numbers. Designs that use it keep theirs.` : 'Its smoke, its wear of the throat and its answer to the temperature stay those of propellant ' + m.base.toUpperCase() + '.')];
    };
    /** The joint at the back, with the bolts or the pins of it. */
    const jointRows = (): Node[] => { const b = design.bolts ?? SANDBOX.bolts!; return [choice(choiceOf('joint')), ...((design.joint ?? 'flange') === 'flange' ? [pick('p-bs', 'Size', boltSizes(design).map((v) => [String(v), `M${v}`]), String(b.size), (v) => set(setBolts(design, { size: +v })), String((began.bolts ?? b).size)), pick('p-bc', 'Class', Object.keys(BOLT_CLASS).map((v) => [v, v]), b.cls, (v) => set(setBolts(design, { cls: v })), (began.bolts ?? b).cls),
        numbers({ key: 'bolts', slide: 'p-bn', label: 'Number', unit: '', step: 1, range: [4, boltRoom(design, b.size)], get: (d) => (d.bolts ?? SANDBOX.bolts!).n, to: (n) => (from) => setBolts(from, { n }) })] : of('pins.n', 'pins.size'))]; };
    const mountRows = (): Node[] => [choice(choiceOf('mount')), ...sizesOf('charge', design, sandbox).filter((f) => f.key.startsWith('mount.')).map((f) => row(f, true))];
    const follow = () => h('label', { className: 'tick', 'data-k': 'steady' }, h('input', { type: 'checkbox', id: 'p-steady', checked: steady, onchange: (e: Event) => { steady = field(e).checked; } }), h('span', {}, 'Resize the nozzle too, to keep the pressure'));
    /** The line under the diameter. Right after a large step of it the length is as it was, and often the whole motor was meant: then the offer to scale it stands in the place of the line, so that no row moves while a hand is on its way to it. */
    const grown = (): (Node | string)[] => {
      const was = sandbox && !base ? widerFrom(here().past, design) : null; if (!was) return [FIRST.caseOd]; // only after the hand has changed the diameter and nothing else: any other step has another motor before it
      return [h('button', { type: 'button', className: 'textual', 'data-k': 'scale', title: 'So far only the diameter has changed. This takes the length and all the other sizes along', onclick: () => set(atSize(was, design.caseOd)) }, `Scale the whole motor from ${was.caseOd} to ${design.caseOd} mm`)];
    };
    /** The line under a row that says what it does. */
    const says = (e: HTMLElement, key: string) => { if (FIRST[key]) { e.append(h('p', { className: 'does', id: `d-${key}`, ...(key === 'caseOd' && sandbox ? { role: 'status' } : {}) }, ...(key === 'caseOd' ? grown() : [FIRST[key]]))); e.querySelector('input, .open')?.setAttribute('aria-describedby', `d-${key}`); } return e; };
    const look = (): Node[] => [h('h2', {}, 'Look'), owner(), words(), pick('p-paint', 'Paint', Object.entries(PAINTS).map(([k, q]) => [k, q.name]), design.paint ?? 'bare', (v) => restyle(paintIt(design, v)))];
    /** Simple: the rows that decide most, each with a line on what it does; what the lesson or the order turns on; and folded, by name, what else is set on this motor. */
    const few = (): Node[] => {
      const mission = !sandbox ? (missionOf(order.code) ?? specialOf(order.code)) : null, chief = mission ? CHOICES.filter((c) => (!c.shown || c.shown(mission.chief)) && c.now(mission.draft) !== c.now(mission.chief) && !isFirst(c.key)).map((c) => c.key) : []; // a contract of the campaign, or a special one, turns on these: the report names them, so Simple has to have their rows
      const needs = !sandbox ? [...new Set([...orderNeeds(order), ...chief])] : lesson ? lessonNeeds(lesson) : [], under = (keys: Iterable<string>) => [...keys].flatMap((k) => [k, ...(CHOICES.some((c) => c.key === k) ? (optionOf(choiceOf(k), design).sizes ?? []) : [])]), wants = new Set(under([...needs, ...asked]));
      const on = (key: string) => isFirst(key) || wants.has(key), told = says, used = new Set<string>();
      const rows = (p: Item, keys?: string[]): Node[] => { const out: Node[] = [], sizes = sizesOf(p, design, sandbox).filter((f) => on(f.key) && !used.has(f.key) && (!keys || keys.includes(f.key))), put = (f: SizeRow, sub = false) => { used.add(f.key); out.push(told(row(f, sub), f.key)); }; for (const c of choicesOf(p, design)) if (on(c.key) && !used.has(c.key) && (!keys || keys.includes(c.key))) { used.add(c.key); out.push(told(choice(c, part === 'motor' ? labelOf(c) : undefined), c.key)); for (const f of sizesOf(p, design, sandbox)) if (on(f.key) && !used.has(f.key) && optionOf(c, design).sizes?.includes(f.key)) put(f, true); } for (const f of sizes) if (!used.has(f.key)) put(f); return out; };
      const out: Node[] = [], all = part === 'motor', head = (t: string, ...q: Node[]) => { if (q.length) out.push(h('h2', {}, t), ...q); };
      if (all) {
        out.push(...rows('motor', ['caseOd']), ...rows('charge', ['grainLength']), follow()); head('Charge', ...rows('propellant', ['propellant']), ...rows('charge', ['port', ...Object.keys(FIRST)])); head('Case', ...rows('case', ['caseMat', 'wall']), ...rows('insulation', ['insulation'])); head('Nozzle', ...rows('throat', ['throatD']), ...rows('cone', ['exitD']), ...rows('closure', ['nozzles']), wide('Size the nozzle for 8 MPa', () => set(sizeThroat(design, 8, bb ?? undefined))));
        const everywhere = (keys: Iterable<string>) => { const k = under(keys); return partsOf('motor').flatMap((p) => rows(p, k)); }; head(sandbox ? (failureAt(lesson?.key) ? 'For this file' : 'For this lesson') : 'For this contract', ...everywhere(needs)); head('Looked up', ...everywhere(asked));
      } else if (part === 'bolts' && design.joint !== 'thread') out.push(...jointRows()); else if (part === 'grid' && design.mount) out.push(...mountRows()); else { out.push(...rows(part)); if (part === 'cone') out.push(...bend()); }
      const more = beyond(part, design, sandbox, new Set([...wants, ...used, ...(part === 'bolts' || part === 'grid' ? ['joint', 'mount'] : [])])), names = setWords(more, design, labelOf), own = new Set(more.set.sizes.map((f) => f.key));
      if (names.length) { const inside: Node[] = []; for (const c of more.set.choices) { inside.push(choice(c, labelOf(c))); for (const f of more.set.sizes) if (own.has(f.key) && optionOf(c, design).sizes?.includes(f.key)) { own.delete(f.key); inside.push(row(f, true)); } } inside.push(...more.set.sizes.filter((f) => own.has(f.key)).map((f) => row(f))); out.push(h('details', { className: 'sec more', 'data-k': 'also', open: also, ontoggle: (e: Event) => { also = (e.currentTarget as HTMLDetailsElement).open; } }, h('summary', {}, h('span', {}, 'Also set '), h('small', {}, names.join(', '))), ...inside)); }
      const c = more.choices.length, n = more.sizes.length, count = (k: number, a: string) => `${k} ${a}${k === 1 ? '' : 's'}`, what = [c && count(c, 'more choice'), n && count(n, 'more size')].filter(Boolean).join(' and '); if (!out.length) out.push(h('p', { className: 'hint' }, part === 'bolts' ? 'The aft closure is screwed in with a thread, so there are no bolts.' : part === 'plug' ? 'The plug is made of the same metal as the aft closure.' : 'Simple has nothing to change on this part.'));
      if (what) out.push(h('p', { className: 'hint rest', 'data-k': 'rest' }, all ? `Expert has ${what}.` : `Expert has ${what} here: ${[...more.choices.map((q) => (q.label === 'Material' && part === 'plug' ? labelOf(q) : q.label)), ...(c ? [] : more.sizes.map((f) => f.label))].map((t) => (/^[A-Z]-|^[A-Z]{2}/.test(t) ? t : t[0].toLowerCase() + t.slice(1))).join(', ')}.`), wide('Show everything', depth.all, 'expert')); return out;
    };
    const kids: Node[] = []; if (depth.simple) kids.push(...few());
    else if (part === 'motor') kids.push(h('p', { className: 'hint' }, 'Each row opens a list with every option.'), ...CHOICES.filter((c) => !c.shown || c.shown(design)).map((c) => choice(c, labelOf(c))), h('h2', {}, 'Sizes'), ...of('caseOd').map((e) => (sandbox ? says(e, 'caseOd') : e)), ...of('grainLength'), follow(), ...of('throatD', 'exitD', 'coneDeg'));
    else if (part === 'plug') kids.push(choice(choiceOf('closureMat')));
    else if (part === 'bolts') kids.push(...jointRows());
    else if (part === 'grid' && design.mount) kids.push(...mountRows()); // the sleeve or the filler: its sizes belong to the charge, and one can change them here too
    else kids.push(...grid(part));
    if (part === 'motor') kids.push(...look());
    if (part === 'charge' && isLoose(design)) kids.push(h('p', { className: 'hint' }, heatHint(design)));
    else if (part === 'charge' && ((design.segments ?? 1) > 1 || design.ends)) kids.push(h('p', { className: 'hint' }, 'Hot gas reaches the insulation from the start at the gaps and the burning ends, so it has to be thicker.'));
    if (part === 'propellant') kids.push(...(sandbox ? [] : [h('p', { className: 'hint' }, 'Contracts and the weekly table allow only the listed propellants, with their own numbers. The sandbox lets you change them, and keep one of your own.')]), ...(design.burn || design.mix ? [wide(`Back to the values of ${(design.propellant ?? 'a').toUpperCase()}`, () => set(choose(design, 'propellant', design.propellant ?? 'a')))] : []), ...(sandbox && !(depth.simple && !mixOf(design)) ? ownMix() : []));
    if (part === 'propellant' || part === 'throat') kids.push(wide('Size the nozzle for 8 MPa', () => set(sizeThroat(design, 8, bb ?? undefined))));
    if (!sandbox) kids.push(wide('Copy it to the sandbox', () => toSandbox(design, 'This is a copy of your contract design.', undefined, had.after(design))));
    kids.push(h('h2', {}, 'Result'), h('dl', {}, ...facts.flatMap(([a, b]) => [h('dt', {}, ...term(a)), h('dd', {}, b)])), h('a', { href: `${hooks.site}${page}/`, target: '_blank', rel: 'noopener' }, 'Open the topic page'));
    morph(byId('part-t'), term(title, PARTS[part])); byId('cross').hidden = part !== 'charge'; if (part === 'charge' && cross.stale) cross.fresh(); const box = byId('props'), was = box.contains(document.activeElement); if (box.dataset.part !== part) { box.replaceChildren(); box.dataset.part = part; } morph(box, kids); if (was && !box.contains(document.activeElement)) (box.querySelector('select, input, .open') as HTMLElement | null)?.focus({ preventScroll: true });
  };
  const picker = makePicker(byId('pick'), { now: () => ({ d: design, order: sandbox ? null : order, terms: hooks.batch(), mixes: mixes.all, past: had, bids: !sandbox && checked?.d === design && checked.r.pass, missed: !sandbox && !!checked && !(checked.d === design && checked.r.pass), line: came?.line }), use: taken, draw: (key) => (key === 'contour' ? bender : sketcher).open(), opened: () => { if (!phone()) hooks.tell?.('list'); /* there the list fills the screen, with its own keys to use or leave */ }, trial: (t) => { hooks.trial(t); const d = t && !phone() ? t.d : null; if (d === tryD) return; tryD = d; if (!begun || sandbox || !checked) return; const draw = () => { if (begun && !sandbox) card(); }; if (down) addEventListener('pointerup', () => setTimeout(draw), { once: true, capture: true }); else draw(); /* the lines of the card show what they would read with the option; a card that moves under a press swallows it, so it waits for the press to end */ }, closed: (key, focus) => { if (tryD) { tryD = null; if (begun && !sandbox) card(); } if (depth.simple && !document.getElementById(`c-${key}`)) { asked.add(key); props(); } /* it was found by its name, or it is as plain as before: its row stays in sight */ cross.see(key); if (cross.stale) cross.fresh(); if (focus) (document.getElementById(`c-${key}`) ?? byId('props').querySelector<HTMLElement>('.open'))?.focus({ preventScroll: phone() ? false : true }); } });

  /** The board on which the port is drawn. What it gives back is one step, like the choice of a shape. */
  const sketcher = makeSketcher({ now: () => design, use: set, goals: (l) => { if (!lesson) return []; const s = seen(l.d, l.f, l.bb); return lesson.goals.map((g) => ({ label: g.label, now: g.now(s), ok: g.ok(s) })); } });
  /** The board on which the nozzle is drawn. */
  const bender = makeNozzleBoard({ now: () => design, use: set, goals: (d, f) => { if (!lesson) return []; const s = seen(d, f, f.bb); return lesson.goals.map((g) => ({ label: g.label, now: g.now(s), ok: g.ok(s) })); } });
  /** A corner that is dragged in the cross-section goes by the same rules as on the board: on a grid, and in line with its neighbours. */
  const corner = (i: number, share: number, r: number) => { drag((from) => { const [fine, step] = gridsOf(from), q = snapCorner(from, i, share, r, step, 1, 2 * fine); return moveCorner(from, i, q.share, q.r).d; }); const [lo, hi] = radiiOf(design); if (design.port.kind === 'drawn') feel(`h-pt${i}`, design.port.pts[i][1], lo, hi, gridsOf(design)[1]); };
  /** The hand feels the steps and the ends of a size that it drags by a handle. */
  const sense = (key: string) => { const f = fieldsOf(design, sandbox).find((q) => q.key === key); if (f) feel(`h-${key}`, getField(design, key), ...rangeOf(f, design), stepOf(f, design)); };
  const cross = makeCross({ now: () => design, burned: () => bb, end: hooks.end, timeOf: hooks.timeOf, grab: () => { base = null; hooks.select('charge'); }, drag: (key, to) => { hand = key; drag((from) => setField(from, key, to(from), sandbox)); sense(key); }, drop, corner, board: () => sketcher.open() });

  firm().on(() => { if (begun && part === 'motor') props(); });
  return {
    canShape: (key: string) => fieldsOf(design, sandbox).some((f) => f.key === key),
    /** For the handles on the motor. */
    shape(key: string, value: (from: MotorDesign) => number, first: boolean) { if (first) base = null; hand = key; drag((from) => setField(from, key, value(from), sandbox, steady)); sense(key); }, shaped: drop,
    /** A draft that the helper made for the contract on the bench goes straight to it, fitted as “Send to contract” fits one, and is checked at once. Undo brings back the design that was there. */
    toOrder(d: MotorDesign, head: string) { const { design: fit, kept } = toContract(d, order); lay(false, fit, head, 'Undo brings back the contract design you had.', kept); turn(false); toCard(); const key = byId('b-check'); if (key.getAttribute('aria-disabled') !== 'true') { stay = true; key.click(); } },
    /** The player has gone to Make or to the range. */
    away() { if (note && !note.go) { arrived(); card(); } },
    get design() { return design; }, get sandbox() { return sandbox; }, get asked() { return askedFor(); }, get lesson() { return sandbox ? (lesson?.key ?? '') : ''; }, /** The lesson on the bench was opened from a contract. */ get home() { return sandbox && !!lesson && home.contract; }, get metal() { return metalOf(design); }, get part() { return part; }, sandboxOn() { if (!sandbox) turn(true); }, sandboxOff() { if (sandbox) { turn(false, null); toCard(); } }, toSandbox, /** The shared motor that the one on the bench was built on, if it began as a copy from the community. */ get after() { return sandbox && lesson ? null : had.after(design); }, /** The design on the bench was saved: its line is kept with it. */ keepCredit() { keepAfter(true); }, learn, get checked() { return checked?.d === design; },
    /** The review of the current design, made now if it has not been. */
    /** How many lines of the order the design misses, or null before the check. */
    get misses() { return checked?.d === design ? checked.r.checks.filter((c) => !c.pass).length : null; },
    /** What the bid is worth on paper, once a check has met every line, and where most is left to win. */
    get worth() { if (sandbox || checked?.d !== design || !checked.r.pass) return null; const b = bidNow(); return { points: worthOf(order, b), rival: worthOf(order, order.rival), most: mosts.get(b)?.key ?? null }; },
    /** Is the motor still the first draft of the order, as it came? */
    get draft() { if (first_?.d !== design || first_.o !== order) first_ = { d: design, o: order, is: !sandbox && sameDesign(design, startFor(order)) }; return first_.is; },
    get found() { return found(); }, get row() { return atRow && atRow.d === design && atRow.part === part ? { key: atRow.key, label: atRow.label } : null; },
    /** The missed lines in the order in which to read them: a burst first. */
    missed() { const r = this.review(); return missedOf(design, bb ?? burnBackOf(design), order, r); },
    review() { if (checked?.d !== design) { checked = { d: design, r: review(design, bb ?? undefined, order) }; card(); } return checked!.r; },
    /** The order that is worked on, and whether the player has a design for another one. */
    get order() { return order; }, take, has: (code: string) => desk.code === code || desk.jobs.some((j) => j.code === code), codes: () => [desk.code, ...desk.jobs.map((j) => j.code)], /** The designs that lie on the desk, by the code of their order. */ jobs: () => [{ code: desk.code, d: on.contract.d }, ...desk.jobs], bid: bidNow,
    /** The call of the first firing of this order. It is kept for good: a second one changes nothing. */
    get full() { return full; }, get call() { return callOf(desk, order.code); }, /** The points of the best call that was locked so far, on any order. */ get bestCall() { return Math.max(0, ...Object.values(desk.calls).map((c) => c.points)); }, lockCall(f: First) { join(); desk = lockCall(desk, order.code, f); fresh = false; save(); card(); },
    start() { begun = true; keepOrder(order, made.n); if (isOld(saved.s) && !note) { note = { d: design, ...AGAIN }; save(); } hooks.mode(sandbox); hooks.change(design, false); card(); buttons(); },
    show(p: Item, t: string, rows: [string, string][], pg: string) { part = p; title = t; facts = rows; page = pg; props(); },
    burned(b: BurnBack) { bb = b; cross.fresh(); }, picker, mixes,
    /** An option that the player has named in the find box is taken, as one step of Undo, and the card says so. False: it cannot be taken, and its list stands open at it. */
    pickOption(key: string, v: string) { byName = true; try { return picker.take(key, v); } finally { byName = false; } },
    /** For the tests of the page: is the forecast worked out beside the page (true), on it in steps (false), or not asked for yet (null)? */
    get liveBeside() { return live.beside; }, get liveStats() { return live.stats; },
    /** The drawing board of the port. */
    sketcher, bender,
    /** Bring one size of the part that is shown to the hand. */
    toSize(key: string) { if (depth.simple && !document.getElementById(`f-${key}`)) { asked.add(key); props(); } const e = document.getElementById(`f-${key}`); const fold = e?.closest('details'); if (fold) fold.open = true; (e ?? byId('props').querySelector<HTMLElement>('.open'))?.focus(); (e as HTMLInputElement | null)?.select?.(); (e?.closest('.field') ?? e)?.scrollIntoView({ block: phone() ? 'center' : 'nearest' }); /* on a phone the keys lie over the foot of the page */ },
    /** To one line of the order on its card: open, with its numbers and what moves it. */
    toLine(key: string) { open.add(key); card(); const e = byId('card').querySelector<HTMLDetailsElement>(`details[data-k=${key}]`); if (!e) return toCard(); e.open = true; e.querySelector('summary')!.focus({ preventScroll: true }); e.scrollIntoView({ block: phone() ? 'start' : 'nearest' }); point(e); },
    /** The advice of a batch comes to the bench with its design. */
    advise(text: string, see = false) { keepTip({ code: order.code, text, was: valuesOf(design, text) }); card(); if (see) toCard(); },
    resized() { cross.resized(); card(); }, /** Something that the card says or shows in blue is different now. */ again() { if (begun) card(); }, /** The workshop has changed, and with it the bid. */ priced() { if (begun) card(); }, at: cross.at, set,
    /** Another way to make it. What was checked stays checked, as long as no number of the check changes. */
    remake(d: MotorDesign) { if (checked?.d === design && d.jointEff === design.jointEff && d.wall === design.wall) checked = { ...checked, d }; if (usual?.d === design && d.jointEff === design.jointEff && d.wall === design.wall) usual = { ...usual, d }; set(d); },
    /** The batch of the sandbox. It is kept with the sandbox, but it is no part of a design. */
    get qty() { return qty; }, setQty(n: number) { qty = n; own.add('qty'); save(); },
  };
}
