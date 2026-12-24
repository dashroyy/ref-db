// The design panel: the contract or the sandbox, the dimensions of the selected part, and the cross-section of the charge
// with handles to drag. It owns the design; looktest.ts redraws the motor when the design changes.
import { CASE_METALS, CHOICES, CONTRACT, SANDBOX, boltRoom, boltSizes, choose, evaluate, fieldsOf, getField, nameIt, paintIt, rangeOf, randomDesign, readDesign, review, setBolts, setField, setPort, sizeThroat, toContract, bidOf, linesOf, type Bid, type ChoiceKey, type Field, type Line, type Order, type Review } from '../lib/game/contract.ts';
import { CUSTOMERS, GENERATOR, codeFor, readCode, startFor } from '../lib/game/orders.ts';
import { callOf, drawOrder, joined, lockCall, readDesk, readDraw, turnTo, type First } from '../lib/game/desk.ts';
import { CALL_SHARE, compare, weighed } from '../lib/game/score.ts';
import { grainOd, metalOf, propOf, type MotorDesign } from '../lib/game/motor.ts';
import { BOLT_CLASS, PAINTS } from '../lib/game/stock.ts';
import { LESSONS, type Lesson, type Seen } from '../lib/game/lessons.ts';
import { linkOf, readLink, sameDesign } from '../lib/game/link.ts';
import { PARTS } from '../lib/game/words.ts';
import { QTY, readQty } from '../lib/game/making.ts';
import { lessonDone } from './learn.ts';
import type { BurnBack } from '../lib/grain.ts';
import type { PartKey } from './geometry.ts';
import { bandOf, secs } from '../lib/game/view.ts';
import { badge, bidTable, makeOrders, rulesList } from './board.ts';
import { turbo } from './studio.ts';
import { icon, label } from './icons.ts';
import { h, held, morph, off } from './dom.ts';
import { cue, feel } from './sound/cue.ts';
import { rich, term, tied } from './words.ts';
import { phone, px as unit, short, tight } from './size.ts';

export { h };
/** What can be picked in the list: the drawn parts, and two that are not one part. */
export type Item = PartKey | 'motor' | 'propellant';

const byId = (id: string) => document.getElementById(id)!;
const KEY = 'refdb-motor-lab';

/** `change` ends with a call of `show`. `bench` leaves the range, for a design that comes from outside. `called`: the call of this order has been locked in another tab. */
export interface PanelHooks { change(d: MotorDesign, dragging: boolean): void; mode(sandbox: boolean): void; bench(): void; site: string; timeOf(y: number): number; end(): number; select(p: Item): void; seen(): Seen; lessons(): void; board(): void; tab(make: boolean): void; called?(): void }

export function makePanel(hooks: PanelHooks) {
  // the store is shared by all tabs, so what is known of it is read again before each change
  const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const read = (all: string | null) => { try { const s = JSON.parse(all ?? '{}'), lesson = LESSONS.find((l) => l.key === s.lesson) ?? null, old = lesson && s.kept; return { s: s as unknown, contract: readDesign(s.contract), sandbox: readDesign(old || s.sandbox), trial: readDesign(old ? s.sandbox : s.trial), mode: s.mode, lesson, draw: readDraw(s.draw), qty: readQty(s.qty) }; } catch { return { s: null, contract: null, sandbox: null, trial: null, mode: '', lesson: null, draw: 1, qty: QTY.start }; } }; // `kept` was the player's own design in an older version
  let kept = stored(), saved = read(kept); // the store as this tab last read or wrote it. `saved.contract` belongs to the order on the desk of this tab
  /** Three motors, each with an undo of its own. A lesson has a motor to itself, so it never touches the one in the player's sandbox. */
  interface Slot { d: MotorDesign; past: MotorDesign[]; future: MotorDesign[] }
  // the order that is worked on, and what the player has for the others. An order is made again from its code, so it is the same for everyone
  const orders = makeOrders(); let desk = readDesk(saved.s); const c0 = readCode(desk.code), made = c0 ? drawOrder(c0.level, c0.seed, saved.draw) : { o: CONTRACT, n: 1 }; let order: Order = made.o, fresh = !saved.contract; orders.keep(order, made.n); // fresh: the player sees this order for the first time
  const slot = (d: MotorDesign): Slot => ({ d, past: [], future: [] }), on = { contract: slot(toContract(saved.contract ?? startFor(order), order).design), sandbox: slot(saved.sandbox ?? SANDBOX), lesson: slot(saved.trial ?? saved.lesson?.start ?? SANDBOX) };
  let sandbox = saved.mode === 'sandbox', lesson: Lesson | null = saved.lesson, hint = 0, qty = saved.qty; // how much help the lesson shows
  const which = () => (!sandbox ? 'contract' : lesson ? 'lesson' : 'sandbox'), here = () => on[which()];
  let design = here().d, base: MotorDesign | null = null, checked: { d: MotorDesign; r: Review } | null = null, part: Item = 'motor', steady = true, bb: BurnBack | null = null, time = 0, facts: [string, string][] = [], page = '', title = '', grip: string | null = null;
  /** A message on the card, for as long as this design is on the bench. */
  let note: { d: MotorDesign; head: string; list?: string[]; text: string } | null = null;
  const open = new Set<string>(), folds = new Set<string>(); // the lines of the contract that the player has opened, and what else is open (`-` before it: closed) on its card
  /** What this tab has changed since it last wrote. For the rest the store may have a newer copy from another tab, and that one stays. */
  const own = new Set<'contract' | 'sandbox' | 'lesson' | 'qty'>(); let begun = false, loose = false, full = false, waiting = ''; // loose: a drag is not written yet. full: the browser keeps nothing. waiting: the code of a link whose order is being made
  /** Take over a design that another tab has changed and this one has not. */
  const adopt = (k: 'contract' | 'sandbox') => { const v = saved[k], d = v && k === 'contract' ? toContract(v, order).design : v, q = on[k]; if (!d || own.has(k) || sameDesign(d, q.d)) return false; q.past.push(q.d); q.future = []; q.d = d; if (k === 'contract') fresh = false; return true; };
  /** Bring this tab together with what another one has written since. The motor on the bench stays: it does not change in front of the player. */
  const join = () => { const now = stored(); if (!now || now === kept) return; kept = now; saved = read(now); const r = joined(desk, saved.s); desk = r.desk; saved.contract = r.back; if (!own.has('qty')) qty = saved.qty; for (const k of ['contract', 'sandbox'] as const) if (k !== which()) adopt(k); };
  const save = () => {
    join(); loose = false; const was = full, n = orders.draws.get(desk.code) ?? 1, mine = own.has('lesson'); saved = { ...saved, contract: own.has('contract') ? on.contract.d : (saved.contract ?? on.contract.d), sandbox: own.has('sandbox') ? on.sandbox.d : (saved.sandbox ?? on.sandbox.d), lesson: mine ? lesson : saved.lesson, trial: mine ? on.lesson.d : saved.trial, qty };
    try { const s = JSON.stringify({ contract: saved.contract, ...desk, ...(n > 1 ? { draw: { v: GENERATOR, n } } : {}), sandbox: saved.sandbox, qty, mode: sandbox ? 'sandbox' : 'contract', ...(saved.lesson ? { lesson: saved.lesson.key, trial: saved.trial ?? saved.lesson.start } : {}) }); localStorage.setItem(KEY, s); kept = s; own.clear(); full = false; } catch { full = true; /* private window, or no room */ } if (full !== was && begun) card();
  };
  addEventListener('storage', (e) => { if (e.key !== KEY) return; const was = callOf(desk, order.code); join(); if (!begun) return; card(); if (!was && callOf(desk, order.code)) hooks.called?.(); });
  // back in this tab, after another one has gone on with the motor that is on the bench here
  document.addEventListener('visibilitychange', () => { if (document.hidden || !begun || base || document.body.dataset.mode !== 'studio') return; join(); const k = which(); if (k === 'lesson' || !adopt(k)) return; design = here().d; note = { d: design, head: 'You changed this design in another tab.', text: 'Undo brings back the one that was here.' }; settle(); });

  // ---- changes ----
  // A number typed in a box counts when the box loses the focus, and that is in the middle of the next click. The design
  // changes at once, but the page waits until the click has arrived: a panel that moves under the pointer swallows it.
  let down = false, owed = false, keyed = false; // keyed: a slider is moved with a key that is still down
  const settle = () => { owed = false; hooks.change(design, false); card(); props(); buttons(); }, pay = () => { if (owed) settle(); };
  const update = (dragging: boolean) => { if (dragging) { hooks.change(design, true); card(); props(); buttons(); } else if (down) { owed = true; setTimeout(pay, 1500); } else settle(); };
  for (const k of ['pointerdown', 'mousedown']) addEventListener(k, () => { down = true; }, true); for (const k of ['pointerup', 'pointercancel', 'mouseup']) addEventListener(k, () => { down = false; setTimeout(() => { pay(); if (!keyed) letGo(); }); }, true);
  // On a phone, a scroll of the page that starts on a slider moves the slider first. Then the browser takes the finger over, and the slider goes back.
  addEventListener('pointercancel', () => { const from = base, q = here(); if (!held.size || !from) return; held.clear(); base = null; if (q.past[q.past.length - 1] === from) q.past.pop(); put(from); }, true);
  addEventListener('click', pay, true); // before the handler of the button, so that it finds the new design everywhere

  const keep = (d: MotorDesign) => { const q = here(); if (q.past[q.past.length - 1] !== d) q.past.push(d); if (q.past.length > 100) q.past.shift(); q.future = []; };
  const put = (d: MotorDesign, dragging = false) => { design = here().d = d; own.add(which()); if (dragging) loose = true; else save(); update(dragging); }; // the end of a drag saves: see drop()
  /** One change, and one step to undo. A change that changes nothing is none. */
  const set = (d: MotorDesign) => { base = null; if (sameDesign(d, design)) { if (loose) save(); return; } keep(design); put(d); };
  /** One moment of a drag, or of an arrow key that is held. Each starts from the design before it, so that rounding does not add up, and all of it is one step to undo. */
  const drag = (to: (from: MotorDesign) => MotorDesign) => { base ??= design; const d = to(base); if (sameDesign(d, design)) return; keep(base); put(d, true); };
  const drop = () => { const from = base; base = null; if (!from || design === from) return; const q = here(); if (sameDesign(design, from)) { if (q.past[q.past.length - 1] === from) q.past.pop(); design = q.d = from; } save(); update(false); };
  const step = (from: 'past' | 'future', to: 'past' | 'future') => { const q = here(), d = q[from].pop(); if (!d) return; base = null; q[to].push(design); put(d); }, undo = () => step('past', 'future'), redo = () => step('future', 'past');
  /** The hand has left the sliders, or the key is up. A slider that is back where it started sends no event of its own. */
  const letGo = () => { if (!held.size) return; held.clear(); keyed = false; drop(); props(); };
  const buttons = () => { off(byId('b-undo'), !here().past.length); off(byId('b-redo'), !here().future.length); };
  byId('b-undo').onclick = undo; byId('b-redo').onclick = redo;
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase(); if (!(e.ctrlKey || e.metaKey) || e.altKey || (k !== 'z' && k !== 'y')) return;
    if (document.body.dataset.mode !== 'studio' || document.querySelector('dialog[open], #guide:not([hidden])')) return; // the bench is out of sight
    const q = e.target; if (q instanceof HTMLInputElement && q.type === 'text' && q.value !== q.defaultValue) return; // the browser takes back what is being typed
    e.preventDefault(); (k === 'y' || e.shiftKey ? redo : undo)();
  });

  // ---- the contract, the sandbox, a lesson ----
  /** Show another of the three motors. */
  const turn = (v: boolean, l = lesson) => { join(); if (l !== lesson) own.add('lesson'); sandbox = v; lesson = l; base = null; const k = which(); if (k !== 'lesson') adopt(k); design = here().d; save(); hooks.mode(v); settle(); };
  /** Bring the card into sight. On a phone the page scrolls, and the card is below the picture. */
  const toCard = (from = 'modes') => { byId('card').parentElement!.scrollTop = 0; if (phone()) byId(from).scrollIntoView({ block: 'start' }); };
  /** Lay a design on the bench of the contract or of the sandbox, where Undo brings back the one that was there. In the sandbox it ends a lesson. */
  const lay = (v: boolean, d: MotorDesign, head = '', text = '', list?: string[]) => { sandbox = v; if (v && lesson) { lesson = null; own.add('lesson'); } base = null; const q = here(), was = q.d; if (!sameDesign(d, was)) { keep(was); q.d = d; own.add(which()); } design = q.d; note = head ? { d: design, head, list, text: q.d === was ? '' : text } : null; };
  const BACK = 'Undo brings back the design that you had here.', toSandbox = (d: MotorDesign, head = '') => { lay(true, d, head, BACK); turn(true); };
  byId('m-contract').onclick = () => { if (sandbox) { turn(false); toCard(); } }; byId('m-sandbox').onclick = () => { if (!sandbox) { turn(true); toCard(); } };
  const send = () => { const { design: d, kept } = toContract(design, order); lay(false, d, 'Your sandbox design is here.', 'Undo brings back the contract design you had.', kept); turn(false); toCard(); };
  const learn = (key: string) => { const l = LESSONS.find((q) => q.key === key); if (!l) return; on.lesson = slot(l.start); own.add('lesson'); hint = 0; hooks.tab(!!l.make); turn(true, l); if (!l.make) hooks.select(l.part as Item); /* the Make tab shows bare metal and its seam */ toCard('card'); byId('lesson-t').focus({ preventScroll: true }); };
  const leave = () => { turn(true, null); byId('m-sandbox').focus({ preventScroll: true }); };
  /** Another order comes on the bench. The design for the one before it is put away, and one that was left for this order comes back. */
  const bring = (o: Order, head = '', text = '') => {
    sandbox = false; base = null; if (o.code !== order.code) { join(); const r = turnTo(desk, o.code, own.has('contract') ? on.contract.d : (saved.contract ?? on.contract.d)); own.delete('contract'); saved.contract = null; desk = r.desk; order = o; fresh = !r.back; on.contract = slot(toContract(r.back ?? startFor(o), o).design); folds.clear(); checked = null; if (r.back && !head) head = 'This is the design that you left here.'; }
    design = here().d; note = head ? { d: design, head, text } : null;
  };
  const take = (o: Order) => { if (waiting) { waiting = ''; clear(); } bring(o); hooks.bench(); turn(false); toCard(); byId('order-t').focus({ preventScroll: true }); };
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
  const noteBox = () => [...(full ? [line('full', 'This browser keeps nothing now.', 'Your design lasts until the page is closed.')] : []), ...(waiting ? [line('wait', 'Being drawn up:', 'the contract of your link. It will be on the bench in a moment.')] : []), ...(note?.d !== design ? [] : [h('div', { className: 'note', role: 'status' }, h('p', {}, h('b', {}, note.head), note.list ? (note.list.length ? ' This had to change for the contract:' : ' Nothing had to change.') : ''), ...(note.list?.length ? [h('ul', {}, ...note.list.map((k) => h('li', {}, k)))] : []), ...(note.text ? [h('p', {}, note.text)] : []))])];
  let goalsWere = ''; // the lesson and whether all of its goals were met, to hear when the last one is
  const lessonCard = (l: Lesson): [Node[], (Node | string)[]] => {
    const s = hooks.seen(), goals = l.goals.map((g) => ({ g, ok: g.ok(s) })), met = goals.filter((g) => g.ok).length, all = met === goals.length, i = LESSONS.indexOf(l), next = LESSONS[i + 1], miss = goals.find((g) => !g.ok)?.g; if (all) lessonDone(l.key); if (all && goalsWere === `${l.key} open`) cue('pass'); goalsWere = `${l.key} ${all ? 'met' : 'open'}`;
    press(next ? 'Next lesson' : 'Go to the contract', next ? 'learn' : 'check', !all ? null : next ? () => learn(next.key) : () => { turn(false, null); toCard(); }, all);
    return [[...noteBox(), h('div', { className: 'head' }, h('small', {}, `Lesson ${i + 1} of ${LESSONS.length}`), h('button', { type: 'button', className: 'quiet', textContent: 'All lessons', onclick: hooks.lessons }), h('button', { type: 'button', className: 'quiet', textContent: 'Leave', title: 'Back to your own sandbox design', onclick: leave })), h('h2', { id: 'lesson-t', tabIndex: -1 }, l.title), h('p', {}, l.task),
      h('div', { className: 'checks goals' }, ...goals.map(({ g, ok }) => h('div', { className: `todo ${ok ? 'ok' : ''}` }, h('span', { className: 'ck', textContent: ok ? '✓' : '·', role: 'img', 'aria-label': ok ? 'met' : 'not met' }), h('span', { className: 'word' }, ...term(g.label)), h('span', { className: 'n' }, g.now(s))))),
      ...(all ? [h('div', { className: 'note done' }, h('p', {}, h('b', {}, 'Done. '), l.why), h('a', { href: `${hooks.site}${l.page}/`, target: '_blank', rel: 'noopener' }, 'Read more'))] : [...(hint ? [h('div', { className: 'note' }, h('p', {}, l.hint))] : []), h('div', { className: 'row' }, h('button', { type: 'button', textContent: hint ? 'Show an answer' : 'Give me a hint', onclick: () => { if (hint) set(l.answer); else { hint = 1; card(); } } }), h('button', { type: 'button', textContent: 'Start again', onclick: () => set(l.start) }))])],
      all ? [h('span', { className: 'ok' }, goals.length > 1 ? 'Every goal is met.' : 'The goal is met.')] : [goals.length > 1 ? `${met} of ${goals.length} goals met. ` : '', `${miss!.label}: now `, h('b', { className: 'n' }, miss!.now(s))]];
  };
  const sandboxCard = (): [Node[], (Node | string)[]] => {
    const copy = async (e: Event) => { const b = e.currentTarget as HTMLElement, s = `${hooks.site.startsWith('http') ? hooks.site : location.origin + hooks.site}game/${linkOf(design)}`; try { await navigator.clipboard.writeText(s); b.textContent = 'Copied'; } catch { prompt('Copy this link', s); } setTimeout(() => (b.textContent = 'Copy link'), 2500); };
    press('Send to the contract', 'send', send); return [[...noteBox(), h('p', {}, 'Everything can be changed. Pick a part below, or start from a random motor.'), h('div', { className: 'row' }, h('button', { type: 'button', textContent: 'Random', onclick: () => set(randomDesign(Math.random)) }), h('button', { type: 'button', textContent: 'Reset', title: 'Back to the motor that the sandbox starts with', onclick: () => set({ ...SANDBOX }) }), h('button', { type: 'button', textContent: 'Copy link', title: 'A link to this design', onclick: copy }))], ['When you like it, send it to be checked and scored.']];
  };
  /** The bid of a design that has been checked: its mass and its plan. Worked out once, about 30 ms. */
  let bidder: { d: MotorDesign; o: Order; b: Bid } | null = null; const bidNow = () => { if (bidder?.d !== design || bidder.o !== order) bidder = { d: design, o: order, b: bidOf(design, order, bb ?? undefined) }; return bidder.b; };
  const low = tight; // little room: what is not needed is folded
  const flag = (v: string, d = false) => (folds.has(v) ? true : folds.has(`-${v}`) ? false : d), turnFlag = (v: string, d: boolean) => { const to = !flag(v, d); folds.delete(v); folds.delete(`-${v}`); folds.add(to ? v : `-${v}`); card(); };
  /** A line of the order. It opens before the check too, and then tells what the line means. */
  const lineRow = (l: Line, c?: Review['checks'][number]) => {
    const k = !c || !Number.isFinite(c.is) ? 0 : Math.max(0, Math.min(1, (0.7 * c.is) / c.need)), fill = h('i'); fill.style.width = `${100 * k}%`; // the mark of the need stands at 70% of the bar
    return h('details', { className: c ? (c.pass ? 'ok' : 'bad') : 'todo', 'data-k': l.key, open: open.has(l.key), ontoggle: (e: Event) => { if ((e.currentTarget as HTMLDetailsElement).open) open.add(l.key); else open.delete(l.key); } },
      h('summary', {}, h('span', { className: 'ck', textContent: c ? (c.pass ? '✓' : '✕') : '·', role: 'img', 'aria-label': c ? (c.pass ? 'met' : 'not met') : 'not checked' }), h('span', { className: 'word' }, ...term(l.label)), h('span', { className: 'n' }, c ? c.value : '–'), h('span', { className: 'limit', title: `${l.label}: ${l.limit}, ${l.when}` }, l.limit), h('small', { className: 'when' }, l.when)), ...(c ? [h('div', { className: `gauge ${l.better}`, 'aria-hidden': 'true' }, fill)] : []),
      h('p', { className: 'say' }, `${l.say}`), h('p', {}, `The order: ${l.limit}, ${l.when}.`), ...(c ? c.working.map((w) => h('p', {}, ...rich(w))) : []), h('a', { href: `${hooks.site}${l.page}/`, target: '_blank', rel: 'noopener' }, 'Open the topic page'));
  };
  const contractCard = (): [Node[], (Node | string)[]] => {
    const now = checked?.d === design ? checked.r : null, lines = linesOf(order, design), of = (l: Line) => now?.checks.find((q) => q.key === l.key), miss = lines.filter((l) => now && !of(l)?.pass), met = lines.filter((l) => of(l)?.pass), bid = now ? bidNow() : null, points = bid && now!.pass ? Math.round((1 - CALL_SHARE) * weighed(compare(order, bid))) : null;
    press('Check the design', 'check', now ? null : () => { checked = { d: design, r: review(design, bb ?? undefined, order) }; if (fresh) { fresh = false; save(); } card(); cue(checked.r.pass ? 'pass' : 'fail'); if (phone() && !document.body.dataset.make) toCard('card'); });
    const link = (key: string, text: string, d = false) => h('button', { type: 'button', className: 'textual', 'data-k': `t-${key}`, textContent: text, 'aria-expanded': String(flag(key, d)), onclick: () => turnFlag(key, d) }), about = flag('about', fresh), rules = flag('rules'), shown = !low() && !miss.length, all = flag('met', shown), few = fresh && low(), due = !few || flag('due'), brief = fresh && short() && !folds.has('about') && !flag('letter'); // few: the text of the order takes the room of its lines, until the first check
    return [[...noteBox(), h('div', { className: 'order' }, badge(order.customer), h('div', {}, h('h2', { id: 'order-t', tabIndex: -1 }, order.title), h('small', {}, CUSTOMERS[order.customer as keyof typeof CUSTOMERS].name))),
      h('dl', { className: 'block' }, ...([['Order no.', order.code], ['Quantity', `${order.qty} motors`], ['Case', `⌀ ${order.od} mm`]] as const).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))),
      h('div', { className: 'order-links' }, link('about', 'The order', fresh), link('rules', 'How it is scored'), h('button', { type: 'button', className: 'textual', 'data-k': 't-board', textContent: 'All contracts', onclick: hooks.board })),
      ...(about ? [h('div', { className: 'told', 'data-k': 'about' }, h('p', { className: brief ? 'clip' : '' }, order.text.join(' ')), ...(brief ? [link('letter', 'More')] : []), ...(brief ? [] : fresh && !on.contract.past.length ? [h('p', {}, 'On the bench is a first draft that somebody made in a hurry. Check it to see what it misses.')] : [h('button', { type: 'button', textContent: 'Start again from the first draft', onclick: () => set(startFor(order)) })]))] : []), ...(rules ? [h('div', { className: 'told', 'data-k': 'rules' }, rulesList())] : []),
      h('div', { className: 'checks lines' }, ...(now || due ? [h('div', { className: 'lines-h', 'aria-hidden': 'true' }, h('span', {}, 'Requirement'), h('span', {}, 'Design'), h('span', {}, 'Order'))] : []), ...(now || !few ? [] : [h('button', { type: 'button', className: 'textual all-met', 'data-k': 'due', 'aria-expanded': String(due), onclick: () => turnFlag('due', false) }, h('span', { className: 'ck', 'aria-hidden': 'true' }, '·'), `${lines.length} lines to meet`)]), ...(now ? miss : due ? lines : []).map((l) => lineRow(l, of(l))), ...(met.length ? [h('button', { type: 'button', className: 'textual all-met', 'data-k': 'met', 'aria-expanded': String(all), onclick: () => turnFlag('met', shown) }, h('span', { className: 'ck', 'aria-hidden': 'true' }, '✓'), miss.length ? `${met.length} of ${lines.length} lines met` : `All ${lines.length} lines met`), ...(all ? met.map((l) => lineRow(l, of(l))) : [])] : [])),
      bidTable(order, bid)],
      !now ? [checked ? 'The design has changed since the last check.' : 'Not checked yet.'] : now.pass ? [h('span', { className: 'ok' }, 'Every line is met.'), ' On paper this bid is worth ', h('b', { className: 'n' }, `${points} points`), ', before your call.'] : [h('span', { className: 'bad' }, `${miss.length} of ${lines.length} lines not met.`), ' No delivery yet.']];
  };
  const card = () => {
    const box = byId('card'), was = box.contains(document.activeElement); byId('m-contract').setAttribute('aria-pressed', String(!sandbox)); byId('m-sandbox').setAttribute('aria-pressed', String(sandbox));
    const inLesson = sandbox && !!lesson, [kids, state] = inLesson ? lessonCard(lesson!) : sandbox ? sandboxCard() : contractCard(); morph(box, kids); morph(byId('state'), state); byId('b-range').classList.toggle('main', !inLesson); // blue is the next step, and in a lesson that is the next lesson
    if (was && !box.contains(document.activeElement)) act.focus({ preventScroll: true }); // the button that was pressed has gone
  };

  // ---- the selected part ----
  /** The design that this one began as. A value that differs from it is marked. */
  const from = { key: '', d: SANDBOX }, start = () => { const key = !sandbox ? order.code : (lesson?.key ?? ''); if (from.key !== key || from.d === SANDBOX) { from.key = key; from.d = !sandbox ? startFor(order) : (lesson?.start ?? SANDBOX); } return from.d; };
  /** What a box says when it could not take the number that was typed. It goes with the next change. */
  let stop: { key: string; text: string; d: MotorDesign } | null = null;
  const field = (e: Event) => e.currentTarget as HTMLInputElement, ARROW: Record<string, number> = { ArrowUp: 1, ArrowDown: -1 };
  const props = () => {
    const name = (id: string, text: string) => { const q = term(text)[1]; return h('div', { className: 'lab' }, h('label', { htmlFor: id, className: q ? 't' : '' }, tied(text)), ...(q ? [q] : [])); };
    const began = start(), pick = (id: string, text: string, options: [string, string][], value: string, to: (v: string) => void, first = value) => h('div', { className: `field pick${first === value ? '' : ' changed'}`, 'data-k': `k-${id}` }, name(id, text), h('select', { id, onchange: (e: Event) => to((e.currentTarget as HTMLSelectElement).value) }, ...options.map(([v, t]) => h('option', { value: v, selected: v === value }, t))));
    const stock = (key: ChoiceKey, text: string) => pick(`p-${key}`, text, Object.entries(CHOICES[key]).map(([k, m]) => [k, 'about' in m ? `${m.name.replace('Training propellant ', '')}: ${m.about.toLowerCase()}` : m.name]), design[key] ?? Object.keys(CHOICES[key])[0], (v) => set(choose(design, key, v)), began[key] ?? Object.keys(CHOICES[key])[0]);
    /** A slider. A pointer that lets go of it gives a change event. The arrow keys give one for each step, so there the key that comes up counts. */
    const slide = (o: { id: string; min: number; max: number; step: number; value: number; name?: string }, to: (v: number) => (from: MotorDesign) => MotorDesign) => {
      const up = () => { if (keyed) { keyed = false; letGo(); } };
      const e = h('input', { type: 'range', id: o.id, min: String(o.min), max: String(o.max), step: String(o.step), defaultValue: String(o.value), ...(o.name ? { 'aria-label': o.name } : {}), oninput: (v: Event) => { held.add(field(v)); drag(to(+field(v).value)); }, onchange: () => { if (!keyed) letGo(); }, onkeydown: (v: KeyboardEvent) => { if (/^(Arrow|Page|Home|End)/.test(v.key)) keyed = true; }, onkeyup: up, onblur: up });
      e.style.setProperty('--at', `${(100 * (o.value - o.min)) / (o.max - o.min || 1)}%`); return e;
    };
    const slider = (f: Field) => numbers({ key: f.key, label: f.label, unit: f.unit, step: f.step, range: rangeOf(f, design), get: (d) => getField(d, f.key), to: (v) => (from) => setField(from, f.key, v, sandbox, part === 'motor' && steady) });
    /** The row of one size: its name, a box to type in, its unit and a slider. */
    const numbers = (f: { key: string; label: string; unit: string; step: number; range: readonly [number, number]; get: (d: MotorDesign) => number; to: (v: number) => (from: MotorDesign) => MotorDesign; slide?: string }) => {
      const [min, max] = f.range, id = `f-${f.key}`, value = f.get(design), to = f.to, back = (q: HTMLInputElement) => { q.value = q.defaultValue = String(f.get(design)); q.removeAttribute('aria-invalid'); };
      const typed = (e: Event) => { const q = field(e), n = evaluate(q.value); if (Number.isNaN(n)) { stop = { key: f.key, text: 'Type a number', d: design }; props(); q.setAttribute('aria-invalid', 'true'); return; } set(to(n)(design)); const got = f.get(design); stop = Math.abs(got - n) > 0.51 * f.step ? { key: f.key, text: `${got < n ? 'Not more' : 'Not less'} than ${`${got}`.replace('-', '−')}${f.unit && ` ${f.unit}`} for this motor`, d: design } : null; back(q); if (stop) props(); };
      const first = f.get(began), changed = Number.isFinite(first) && Math.abs(first - value) > 1e-6, text = h('input', { type: 'text', id, defaultValue: String(value), inputMode: 'text', autocomplete: 'off', title: `${changed ? `It was ${first} ${f.unit}. ` : ''}You can type a sum, such as 120 + 2*1.5`, onchange: typed, onkeydown: (e: KeyboardEvent) => { const q = field(e), s = ARROW[e.key], n = evaluate(q.value); if (e.key === 'Escape') back(q); if (s) { e.preventDefault(); drag(to((Number.isNaN(n) ? f.get(design) : n) + s * f.step * (e.shiftKey ? 10 : 1))); } }, onkeyup: (e: KeyboardEvent) => { if (ARROW[e.key]) drop(); }, onblur: drop });
      return h('div', { className: `field${changed ? ' changed' : ''}`, 'data-k': `k-${id}` }, name(id, f.label), text, h('span', {}, f.unit === '°' ? 'deg' : f.unit), slide({ id: f.slide ?? `r-${f.key}`, min, max, step: f.step, value, name: f.label }, to), ...(stop?.key === f.key && stop.d === design ? [h('p', { className: 'held', role: 'status' }, stop.text)] : []));
    };
    /** A value that the customer has set, or that belongs to the propellant as it is made. */
    const fixed = (f: Field) => h('div', { className: 'field fixed', 'data-k': `x-${f.key}`, title: f.key === 'caseOd' ? 'The customer has fixed it' : 'It can be changed in the sandbox only' }, h('div', { className: 'lab' }, ...term(f.label)), h('output', {}, icon('lock'), String(getField(design, f.key))), h('span', {}, f.unit === '°' ? 'deg' : f.unit));
    const all = fieldsOf(design, true), row = (f: Field) => (f.sandbox && !sandbox ? fixed(f) : slider(f)), of = (...keys: string[]) => keys.flatMap((k) => all.filter((f) => f.key === k)).map(row), mine = all.filter((f) => f.part === part), wide = (text: string, go: () => void) => h('button', { type: 'button', className: 'wide', textContent: text, 'data-k': text.slice(0, 12), onclick: go });
    // the look changes nothing that was checked
    const restyle = (d: MotorDesign) => { if (sameDesign(d, design)) return; if (checked?.d === design) checked = { ...checked, d }; if (note?.d === design) note = { ...note, d }; set(d); };
    const words = () => h('div', { className: 'field pick', 'data-k': 'k-name' }, h('label', { htmlFor: 'p-name' }, 'Name'), h('input', { type: 'text', id: 'p-name', className: 'words', maxLength: 18, defaultValue: design.name ?? '', placeholder: 'Painted on the case', autocomplete: 'off', onchange: (e: Event) => { restyle(nameIt(design, field(e).value)); field(e).value = field(e).defaultValue = design.name ?? ''; } }));
    const joint = () => pick('p-joint', 'Held by', [['flange', 'Bolted flange'], ['thread', 'Thread in the case']], design.joint ?? 'flange', (v) => set(choose(design, 'joint', v)), began.joint ?? 'flange');
    const kids: Node[] = [];
    if (part === 'motor') kids.push(h('p', { className: 'hint' }, `Drag the handles on the motor, or set its shape here.${sandbox ? '' : ' The customer has fixed the diameter.'}`), ...of('caseOd', 'grainLength'), h('label', { className: 'tick' }, h('input', { type: 'checkbox', id: 'p-steady', checked: steady, onchange: (e: Event) => { steady = field(e).checked; } }), h('span', {}, 'Resize the nozzle too, to keep the pressure')), ...of('dome', 'throatD', 'exitD', 'coneDeg'), h('h2', {}, 'Look'), words(), pick('p-paint', 'Paint', Object.entries(PAINTS).map(([k, q]) => [k, q.name]), design.paint ?? 'bare', (v) => restyle(paintIt(design, v))));
    else if (part === 'case') kids.push(pick('p-metal', 'Material', Object.entries(CASE_METALS).map(([k, m]) => [k, m.name]), design.caseMat ?? 'd6ac', (v) => set(choose(design, 'caseMat', v)), began.caseMat ?? 'd6ac'), ...mine.map(row));
    else if (part === 'charge') kids.push(pick('p-port', 'Port', [['star', 'Star'], ['circular', 'Round bore'], ['slots', 'Slotted']], design.port.kind, (v) => set(setPort(design, v as 'star')), began.port.kind), ...mine.map(row), ...((design.segments ?? 1) > 1 || design.ends ? [h('p', { className: 'hint' }, 'Hot gas reaches the insulation from the start at the gaps and the burning ends, so it has to be thicker.')] : []));
    else if (part === 'propellant') kids.push(stock('propellant', 'Type'), ...mine.map(row), ...(sandbox ? [] : [h('p', { className: 'hint' }, 'Its values can be changed in the sandbox only.')]), ...(design.burn || design.mix ? [wide(`Back to the values of ${propOf(design).name.split(' ').pop()}`, () => set(choose(design, 'propellant', design.propellant ?? 'a')))] : []));
    else if (part === 'closure' || part === 'plug') kids.push(stock('closureMat', 'Material'), ...(part === 'closure' ? [joint()] : []));
    else if (part === 'bolts') {
      const b = design.bolts ?? SANDBOX.bolts!; kids.push(joint()); if (design.joint !== 'thread') kids.push(pick('p-bs', 'Size', boltSizes(design).map((v) => [String(v), `M${v}`]), String(b.size), (v) => set(setBolts(design, { size: +v }))), pick('p-bc', 'Class', Object.keys(BOLT_CLASS).map((v) => [v, v]), b.cls, (v) => set(setBolts(design, { cls: v }))),
        numbers({ key: 'bolts', slide: 'p-bn', label: 'Number', unit: '', step: 1, range: [4, boltRoom(design, b.size)], get: (d) => (d.bolts ?? SANDBOX.bolts!).n, to: (n) => (from) => setBolts(from, { n }) }));
    } else kids.push(stock(({ insulation: 'insul', throat: 'insert', cone: 'coneMat', seal: 'sealMat' } as const)[part], part === 'throat' ? 'Insert' : 'Material'), ...mine.map(row));
    if (part === 'propellant' || part === 'throat') kids.push(wide('Size the nozzle for 8 MPa', () => set(sizeThroat(design, 8, bb ?? undefined))));
    if (!sandbox) kids.push(wide('Copy it to the sandbox', () => toSandbox(design, 'This is a copy of your contract design.')));
    kids.push(h('h2', {}, 'Result'), h('dl', {}, ...facts.flatMap(([a, b]) => [h('dt', {}, ...term(a)), h('dd', {}, b)])), h('a', { href: `${hooks.site}${page}/`, target: '_blank', rel: 'noopener' }, 'Open the topic page'));
    morph(byId('part-t'), term(title, PARTS[part])); byId('cross').hidden = part !== 'charge'; if (part === 'charge' && stale) { place(); draw(); } const box = byId('props'), was = box.contains(document.activeElement); if (box.dataset.part !== part) { box.replaceChildren(); box.dataset.part = part; } morph(box, kids); if (was && !box.contains(document.activeElement)) (box.querySelector('select, input') as HTMLElement | null)?.focus({ preventScroll: true });
  };

  // ---- the cross-section: colour is the time at which the flame arrives ----
  const canvas = byId('section') as HTMLCanvasElement, ctx = canvas.getContext('2d')!, layer = document.createElement('canvas'), lc = layer.getContext('2d')!; let px = 1, S = 0, img!: ImageData, when = new Float32Array(0), stale = true; // stale: the picture is out of date, because nobody could see it
  /** The canvas has as many points as the screen shows of it, at every size of the interface. */
  const fitCross = () => { px = unit(1) * Math.min(2, devicePixelRatio || 1); const n = Math.round(230 * px); if (n === S) return; S = n; for (const c of [canvas, layer]) c.width = c.height = S; img = ctx.createImageData(S, S); when = new Float32Array(S * S); }; fitCross();
  /** The hand feels the steps and the ends of a size that it drags by a handle. */
  const sense = (key: string) => { const f = fieldsOf(design, sandbox).find((q) => q.key === key); if (f) feel(`h-${key}`, getField(design, key), ...rangeOf(f, design), f.step); };
  const scale = () => (S / 2 - 6 * px) / (design.caseOd / 2); // px per mm: the case fills the picture
  // up in the picture is +y of the motor, which is +x of the port; +z is to the right
  const place = () => {
    if (byId('cross').hidden) { stale = true; return; } stale = false; when.fill(-1); if (!bb?.map) return; const { n, h: cell, dist } = bb.map, R = grainOd(design) / 2, k = scale();
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const z = (i + 0.5 - S / 2) / k, y = (S / 2 - j - 0.5) / k; if (z * z + y * y >= R * R) continue; const u = (y + R) / cell - 0.5, v = (z + R) / cell - 0.5, a = Math.max(0, Math.min(n - 2, Math.floor(u))), b = Math.max(0, Math.min(n - 2, Math.floor(v))), fu = u - a, fv = v - b, near = dist[Math.min(n - 1, Math.round(v)) * n + Math.min(n - 1, Math.round(u))]; let q = dist[b * n + a] * (1 - fu) * (1 - fv) + dist[b * n + a + 1] * fu * (1 - fv) + dist[(b + 1) * n + a] * (1 - fu) * fv + dist[(b + 1) * n + a + 1] * fu * fv; if (Number.isNaN(q)) q = near; when[j * S + i] = Number.isNaN(q) ? -1 : q <= 0 ? 0 : Math.max(1e-3, hooks.timeOf(q)); }
  };
  const tipAngle = () => 0, gapAngle = () => (design.port.kind === 'star' ? Math.PI / design.port.points : design.port.kind === 'slots' ? Math.PI / design.port.slots : 0);
  const handles = (): { key: string; r: number; a: number }[] => { const p = design.port; return p.kind === 'star' ? [{ key: 'tipD', r: p.tipD / 2, a: tipAngle() }, { key: 'valleyD', r: p.valleyD / 2, a: gapAngle() }] : p.kind === 'slots' ? [{ key: 'slotD', r: p.slotD / 2, a: 0 }, { key: 'coreD', r: p.coreD / 2, a: gapAngle() }] : p.kind === 'circular' ? [{ key: 'd', r: p.d / 2, a: 0 }] : []; };
  const xy = (r: number, a: number) => [S / 2 + r * Math.sin(a) * scale(), S / 2 - r * Math.cos(a) * scale()];
  const draw = () => {
    if (stale) return; const end = hooks.end(), D = img.data, band = bandOf(end), bands = Math.max(1, end / band); byId('band').textContent = secs(band);
    for (let i = 0; i < when.length; i++) {
      const t = when[i], o = i * 4; if (t < 0) { D[o + 3] = 0; continue; }
      const gas = t <= 0 || t < time; let c: [number, number, number];
      if (gas) c = time > 0 && time < end && time - t < 0.07 && t > 0 ? [1, 0.93, 0.8] : t <= 0 ? [0.07, 0.07, 0.072] : [0.12, 0.1, 0.095];
      else {
        // a dark line between two bands, smoothed over about a point of the screen, and a thicker one at every fifth
        const s = t / band, b = Math.floor(s), right = i % S < S - 1 && when[i + 1] > 0 ? when[i + 1] : t, under = i + S < when.length && when[i + S] > 0 ? when[i + S] : t, slope = Math.max(1e-4, Math.hypot(right - t, under - t) / band), n = Math.round(s), k = slope > 0.6 ? 1 : Math.min(1, Math.max(0.3, Math.abs(s - n) / slope / px - (n % 5 ? 0 : 0.4) + 0.3)); c = turbo(0.06 + (0.88 * (b + 0.5)) / bands); c = [c[0] * k, c[1] * k, c[2] * k];
      }
      D[o] = c[0] * 255; D[o + 1] = c[1] * 255; D[o + 2] = c[2] * 255; D[o + 3] = 255;
    }
    lc.putImageData(img, 0, 0); ctx.clearRect(0, 0, S, S); ctx.drawImage(layer, 0, 0);
    const k = scale(), ring = (r: number, w: number, c: string) => { ctx.beginPath(); ctx.arc(S / 2, S / 2, r * k, 0, 7); ctx.lineWidth = Math.max(px, w * k); ctx.strokeStyle = c; ctx.stroke(); };
    ring(grainOd(design) / 2 + design.insulation / 2, design.insulation, '#4a4d50'); ring(design.caseOd / 2 - design.wall / 2, design.wall, '#c9cbcc');
    // the time beside every fifth line, along the longest way that the flame has. Of ways as long, the one nearest to straight down, where the numbers stand clear of each other
    const ways = Array.from({ length: 72 }, (_, q) => { const a = (q * Math.PI) / 36, [x, y] = xy(grainOd(design) / 2 - 2, a); return { a, v: when[Math.min(S - 1, Math.round(y)) * S + Math.min(S - 1, Math.round(x))] }; }), best = 0.97 * Math.max(...ways.map((w) => w.v)), far = ways.filter((w) => w.v >= best).reduce((p, w) => (Math.cos(w.a) < Math.cos(p.a) - 1e-6 ? w : p)).a; let was = [-99, -99];
    ctx.font = `600 ${12 * px}px 'Barlow Semi Condensed', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3 * px; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.fillStyle = '#fff';
    for (let r = 1, last = 0; r < grainOd(design) / 2 - 5 / k; r += 0.5 / k) { const [x, y] = xy(r, far), v = when[Math.round(y) * S + Math.round(x)], n = Math.floor(v / (5 * band)); if (v > 0 && n > last && n * 5 * band > time && (Math.abs(x - was[0]) > 32 * px || Math.abs(y - was[1]) > 13 * px)) { was = [x, y]; const s = secs(n * 5 * band); ctx.strokeText(s, x, y); ctx.fillText(s, x, y); } last = Math.max(last, n); }
    for (const q of handles()) { const [x, y] = xy(q.r, q.a); const a = 5 * px; ctx.beginPath(); ctx.rect(x - a, y - a, 2 * a, 2 * a); ctx.fillStyle = grip === q.key ? '#83bcec' : '#fff'; ctx.lineWidth = 3 * px; ctx.strokeStyle = '#0d0e0f'; ctx.stroke(); ctx.fill(); }
  };
  const mouse = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * S, ((e.clientY - b.top) / b.height) * S]; };
  canvas.onpointerdown = (e) => { const [x, y] = mouse(e), near = handles().map((q) => { const [a, b] = xy(q.r, q.a); return { q, d: Math.hypot(a - x, b - y) }; }).sort((a, b) => a.d - b.d)[0]; if (!near || near.d > 22 * px) return; grip = near.q.key; base = null; canvas.setPointerCapture(e.pointerId); hooks.select('charge'); };
  canvas.onpointermove = (e) => { const q = grip && handles().find((f) => f.key === grip); if (!q) return; const [x, y] = mouse(e), r = ((x - S / 2) * Math.sin(q.a) - (y - S / 2) * Math.cos(q.a)) / scale(); drag((from) => setField(from, q.key, 2 * r, sandbox)); sense(q.key); };
  canvas.onpointerup = canvas.onpointercancel = () => { if (!grip) return; grip = null; drop(); draw(); };

  return {
    canShape: (key: string) => fieldsOf(design, sandbox).some((f) => f.key === key),
    /** For the handles on the motor. */
    shape(key: string, value: (from: MotorDesign) => number, first: boolean) { if (first) base = null; drag((from) => setField(from, key, value(from), sandbox, steady)); sense(key); }, shaped: drop,
    get design() { return design; }, get sandbox() { return sandbox; }, get lesson() { return sandbox ? (lesson?.key ?? '') : ''; }, get metal() { return metalOf(design); }, get part() { return part; }, sandboxOn() { if (!sandbox) turn(true); }, toSandbox, learn, get checked() { return checked?.d === design; },
    /** The review of the current design, made now if it has not been. */
    /** How many lines of the order the design misses, or null before the check. */
    get misses() { return checked?.d === design ? checked.r.checks.filter((c) => !c.pass).length : null; },
    review() { if (checked?.d !== design) { checked = { d: design, r: review(design, bb ?? undefined, order) }; card(); } return checked!.r; },
    /** The order that is worked on, and whether the player has a design for another one. */
    get order() { return order; }, take, has: (code: string) => desk.code === code || desk.jobs.some((j) => j.code === code), bid: bidNow,
    /** The call of the first firing of this order. It is kept for good: a second one changes nothing. */
    get full() { return full; }, get call() { return callOf(desk, order.code); }, lockCall(f: First) { join(); desk = lockCall(desk, order.code, f); fresh = false; save(); card(); },
    start() { begun = true; hooks.mode(sandbox); hooks.change(design, false); card(); buttons(); },
    show(p: Item, t: string, rows: [string, string][], pg: string) { part = p; title = t; facts = rows; page = pg; props(); },
    burned(b: BurnBack) { bb = b; place(); draw(); }, resized() { fitCross(); place(); draw(); card(); }, at(t: number) { if (Math.abs(t - time) < 0.02 && t !== 0) return; time = t; draw(); }, set,
    /** Another way to make it. What was checked stays checked, as long as no number of the check changes. */
    remake(d: MotorDesign) { if (checked?.d === design && d.jointEff === design.jointEff && d.wall === design.wall) checked = { ...checked, d }; set(d); },
    /** The batch of the sandbox. It is kept with the sandbox, but it is no part of a design. */
    get qty() { return qty; }, setQty(n: number) { qty = n; own.add('qty'); save(); },
  };
}
