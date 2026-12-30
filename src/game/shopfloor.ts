// The page “Workshop” of the contract board: the floor plan with its halls and bays, what the machine in a bay does for the motor on the bench, before and after, and
// buying and selling, with a question first. The list below the plan says the same in words, for a small screen and a screen reader.
//
//   makeShopfloor(hooks)   paint(box): the page. It works the plans out one after the other, when the page has a moment, and stops when it is not looked at
import { booksOf, growthOf, SIZES } from '../lib/game/company.ts';
import type { Career } from '../lib/game/career.ts';
import type { BurnBack } from '../lib/grain.ts';
import type { Floor } from '../lib/game/floor.ts';
import { knownPlan, oneIn, planOf, pounds as tens, shareLost, type Terms } from '../lib/game/making.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import type { Plan } from '../lib/game/plan.ts';
import { floorPlan, lines, machineLines, type Box } from '../lib/game/shopplan.ts';
import { prizes } from './flyoff.ts';
import { HALLS, MACHINES, WORKSHOP_NOTE, bringsNow, cashOf, deal, effectOn, effectsOf, floorOf, idleFor, machineOf, refuse, soldFor, spentOn, type Deal, type Machine, COUNTS } from '../lib/game/workshop.ts';
import { countAt, pounds } from '../lib/game/company.ts';
import { calmNow, countTo, h, idle, morph, svg } from './dom.ts';
import { cue } from './sound/cue.ts';
import { phone } from './size.ts';
import { shop } from './workshop.ts';

/** `what`: the motor on the bench in words, and `t` its batch, as the standard shop would make it. `note`: where the workshop does not work for it. `points`: what a plan brings on this order, once the design meets it. */
export interface FloorHooks { /** To a contract in which the machines count: the contract of the day, on its page of the board. */ counts?(): void; career(): Career; motor(): { d: MotorDesign; bb: BurnBack; t: Terms; what: string; note: string; points: ((p: Plan) => number) | null } }
const days = (v: number) => `${Math.round(v)} days`, many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`, low = (s: string) => (/^X-/.test(s) ? s : s[0].toLowerCase() + s.slice(1)), lostIn = (p: Plan) => oneIn(shareLost(p), p.risk.n);

export function makeShopfloor(hooks: FloorHooks) {
  let box: HTMLElement | null = null, at = MACHINES[0].key, asks: Deal['what'] | '' = '', said = '', job = 0;
  const on = () => !!box?.isConnected, terms = (t: Terms, floor?: Floor): Terms => { const { floor: _f, ...q } = t; return floor ? { ...q, floor } : q; };

  // ---- what the machines do for the motor on the bench ----
  /** The plans that the page needs: with what stands there, and with one machine more or less. The one that is looked at comes first. */
  const wants = (): (Floor | undefined)[] => { const own = shop().owned, of = (k: string) => { const need = machineOf(k)!.needs, rest = own.filter((q) => q !== k), base = need && !rest.includes(need) ? [...rest, need] : rest; return [floorOf(base), floorOf([...base, k])]; }; return [floorOf(own), undefined, ...of(at), ...MACHINES.flatMap((m) => of(m.key))]; };
  const step = (mine: number) => { if (mine !== job || !on()) return; const { d, bb, t } = hooks.motor(), next = wants().find((f) => !knownPlan(d, terms(t, f))), none = wants().every((f) => knownPlan(d, terms(t, f))); if (!none) { planOf(d, bb, terms(t, next)); draw(); idle(() => step(mine)); } };
  const ready = (f?: Floor) => { const { d, t } = hooks.motor(); return knownPlan(d, terms(t, f)); };
  /** Before and after, if both plans are there. A machine that needs another is shown as if that one stood there. */
  const effect = (m: Machine) => { const own = shop().owned, base = m.needs && !own.includes(m.needs) ? [...own, m.needs] : own; try { return effectOn((f) => { const p = ready(f); if (!p) throw 0; return p; }, base, m.key); } catch { return null; } };
  /** In a few words, for the list. */
  const brief = (m: Machine) => { const { d } = hooks.motor(), why = idleFor(m, d); if (why) return why; const e = effect(m); if (!e) return '…'; if (e.none) return 'It changes nothing that would show for this motor.'; const less = (v: (p: Plan) => number, say: (v: number) => string) => { const by = v(e.without) - v(e.with); return by ? `${by > 0 ? '−' : '+'}${say(Math.abs(by))}` : ''; }, was = lostIn(e.without), is = lostIn(e.with); return [less((p) => 10 * Math.round(p.cost / 10), (v) => `${pounds(v)} for one`), less((p) => Math.round(p.days), (v) => many(v, 'day')), is === was ? '' : `lost: ${was} → ${is}`].filter(Boolean).join(', ') || 'Too little to show for this motor.'; }; // the difference of the two numbers as the card shows them

  // ---- buying and selling ----
  const result = () => booksOf(hooks.career()).result + prizes() /* with the prize money of the weekly fly-offs */, focus = (sel: string) => box?.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
  const pick = (k: string, how: '' | 'plan' | 'list' = '') => { if (k !== at) said = ''; at = k; asks = ''; draw(); if (how === 'plan') focus(`.fl-plan [data-k='${k}']`); if (how === 'list') box!.querySelector('.fl-card')!.scrollIntoView({ block: 'nearest' }); job++; idle(() => step(job)); };
  /** The machine that was bought a moment ago: it is set down in its bay, once. A second drawing inside that moment goes on where the first one was. */
  let set = '', setAt = 0;
  const settle = (what: Deal['what']) => { const m = machineOf(at)!, sum = what === 'buy' ? m.price : bringsNow(shop().all, at), why = refuse(shop().all, at, what, result()); asks = ''; const had = cashOf(result(), shop().all), done = !why && shop().change((w) => deal(w, at, what, result())); said = done ? (what === 'buy' ? `Bought for ${pounds(sum)}. The ${low(m.name)}${m.key === 'jigs' ? ' stand' : ' stands'} in the ${low(HALLS.find((q) => q.key === m.hall)!.name)}.` : `Sold for ${pounds(sum)}.`) : why || 'Nothing has changed.'; set = done && what === 'buy' && !calmNow() ? at : ''; setAt = performance.now(); fresh(); setTimeout(() => (set = ''), 700); if (done) { cue(what === 'buy' ? 'bought' : 'sold'); const cell = box?.querySelector<HTMLElement>("tr[data-k='In hand'] td"); if (cell) countTo(cell, had, cashOf(result(), shop().all), pounds, countAt); } /* the till runs to its new sum, and the machine is set down in its bay */ focus('.fl-act button, .fl-card h3'); };
  const act = (m: Machine): Node => {
    const w = shop().all, own = shop().owned.includes(m.key), what = own ? 'sell' : 'buy', why = refuse(w, m.key, what, result()), sum = own ? bringsNow(w, m.key) : m.price, cash = cashOf(result(), w), ask = (v: typeof asks) => { asks = v; said = ''; draw(); focus(v ? '#fl-no' : '#fl-go'); };
    if (asks === what && !why) return h('div', { className: 'fl-act fl-ask', role: 'group', 'aria-labelledby': 'fl-q', 'data-k': 'ask', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ask(''); } } }, h('p', { id: 'fl-q' }, h('b', {}, `${own ? 'Sell' : 'Buy'} the ${low(m.name)} for ${pounds(sum)}?`), own ? ` It cost ${pounds(m.price)}, and it brings back 60%.` : ` Then ${pounds(cash - sum)} stay in hand. Sold again, it brings back 60%.`),
      h('div', { className: 'row' }, h('button', { type: 'button', id: 'fl-no', textContent: own ? 'Keep it' : 'Not now', onclick: () => ask('') }), h('button', { type: 'button', id: 'fl-yes', className: 'main', textContent: own ? 'Sell it' : 'Buy it', onclick: () => settle(what) })));
    return h('div', { className: 'fl-act', 'data-k': 'act' }, h('button', { type: 'button', id: 'fl-go', className: own ? '' : 'main', textContent: `${own ? 'Sell' : 'Buy'} for ${pounds(sum)}`, ...(why ? { 'aria-disabled': 'true', 'aria-describedby': 'fl-why' } : {}), onclick: () => { if (!refuse(shop().all, at, what, result())) ask(what); } }), h('p', { className: 'hint', id: 'fl-why' }, why));
  };

  // ---- the plan ----
  const drawing = (): Node => {
    const narrow = phone(), p = floorPlan(narrow), own = shop().owned, size = growthOf(hooks.career()).index, r = (b: Box, a: Record<string, string | number> = {}) => svg('rect', { x: b.x, y: b.y, width: b.w, height: b.h, ...a }), word = (x: number, y: number, s: string, a: Record<string, string | number> = {}) => svg('text', { x, y, ...a }, s), up = (key: string) => { const q = HALLS.find((v) => v.key === key)!; return size >= q.size || MACHINES.some((m) => m.hall === key && own.includes(m.key)); };
    const out: Node[] = [], built = p.halls.filter((q) => up(q.key)), open = p.halls.filter((q) => !up(q.key)), { x: X, y: Y } = p.walls, end = { x: X[X.length - 1], y: Y[Y.length - 1] };
    if (!narrow) { X.forEach((x, i) => out.push(svg('path', { class: 'axis', d: `M${x} 19V${p.halls[0].y - 4}` }), svg('circle', { class: 'bub', cx: x, cy: 11, r: 8 }), word(x, 14.5, 'ABCDEF'[i], { class: 'mid' }))); Y.forEach((y, i) => out.push(svg('path', { class: 'axis', d: `M19 ${y}H${X[0] - 4}` }), svg('circle', { class: 'bub', cx: 11, cy: y, r: 8 }), word(11, y + 3.5, String(i + 1), { class: 'mid' }))); }
    for (const q of open) out.push(r(q, { class: 'later' })); for (const q of built) out.push(r(q, { class: 'hall' })); for (const q of built) out.push(r(q, { class: 'wall' }));
    for (const d of p.doors) if (built.some((q) => Math.abs(q.x - d.x - 3) < 1 || Math.abs(q.x + q.w - d.x - 3) < 1) && built.some((q) => d.y > q.y && d.y < q.y + q.h && (Math.abs(q.x - d.x - 3) < 1 || Math.abs(q.x + q.w - d.x - 3) < 1))) out.push(r(d, { class: 'gap' }), svg('path', { class: 'door', d: `M${d.x + 3} ${d.y}v${d.h}` }));
    if (own.includes('xray')) out.push(r(p.room, { class: 'thick' }));
    for (const q of p.halls) { const y = q.aisle.y + 11.5, name = `${q.name}${up(q.key) ? '' : `: from “${SIZES[HALLS.find((v) => v.key === q.key)!.size].name}”, or its first machine`}`; out.push(word(q.aisle.x + 3, y, name, { class: up(q.key) ? 'aisle' : 'aisle no' })); if (q.key === 'first') out.push(r({ x: q.aisle.x + q.aisle.w - 11, y: q.aisle.y + 4.5, w: 8, h: 8 }, { class: 'kettle' }), word(q.aisle.x + q.aisle.w - 15, y, 'Kettle', { class: 'far small' })); }
    for (const m of MACHINES) {
      const b = p.bays[m.key], mine = own.includes(m.key), name = lines(m.name, b.w - 10), now = m.key === at, e = svg('g', { class: `bay${mine ? ' has' : ''}${m.key === set ? ' new' : ''}${now ? ' on' : ''}${!mine && !refuse(shop().all, m.key, 'buy', result()) ? ' can' : ''}`, 'data-k': m.key, role: 'button', tabindex: now ? 0 : -1, 'aria-pressed': String(now), 'aria-label': `${m.name}, ${HALLS.find((q) => q.key === m.hall)!.name.toLowerCase()}: ${mine ? 'stands there' : `empty bay, ${pounds(m.price)}`}`, ...(m.key === set ? { style: `--since: ${Math.round(performance.now() - setAt)}ms` } : {}) }, r(b, { class: 'bed' }));
      if (mine) { e.append(...machineLines(m.key, b).map((s) => svg('path', { class: s.as, d: s.d })), word(b.x + 5, b.y + 11.5, name.length > 1 && b.w < 100 ? name.join(' ') : m.name, { class: 'name' })); } else { const text = [...name, pounds(m.price)], y0 = b.y + b.h / 2 - 6.5 * (text.length - 1) + 3.5; text.forEach((s, i) => e.append(word(b.x + b.w / 2, y0 + 13 * i, s, { class: i < name.length ? 'mid name' : 'mid small' }))); }
      e.onclick = () => pick(m.key, 'plan'); out.push(e);
    }
    const y = end.y + (narrow ? 14 : 16); if (!narrow) { const xs = X.filter((x) => p.halls.some((q) => q.y + q.h === end.y && (q.x === x || q.x + q.w === x))); xs.forEach((x, i) => { out.push(svg('path', { class: 'dim', d: `M${x} ${end.y + 6}v14M${x - 3} ${y + 3}l6 -6` })); if (i) out.push(svg('path', { class: 'dim', d: `M${xs[i - 1]} ${y}H${x}` }), word((x + xs[i - 1]) / 2, y - 3, `${((x - xs[i - 1]) / 10).toFixed(1)} m`, { class: 'mid small' })); }); }
    else out.push(svg('path', { class: 'dim', d: `M${X[0]} ${y}h100M${X[0]} ${y - 3}v6M${X[0] + 50} ${y - 3}v6M${X[0] + 100} ${y - 3}v6` }), word(X[0] + 106, y + 3.5, '10 m', { class: 'small' }));
    const pic = svg('svg', { viewBox: `0 0 ${p.w} ${p.h}`, class: 'fl-plan', role: 'group', 'aria-label': `Floor plan: ${own.length} of ${MACHINES.length} bays have a machine. The arrow keys go from bay to bay.` }, ...out);
    pic.onkeydown = (e) => { const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(at, 'plan'); return void focus('#fl-go'); } if (!go || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); const to = nearest(p.bays, at, go[0], go[1]); if (to) pick(to, 'plan'); };
    return pic;
  };

  // ---- the card of a bay ----
  const card = (): Node[] => {
    const m = machineOf(at)!, own = shop().owned, mine = own.includes(at), { d, t, what, note, points } = hooks.motor(), why = idleFor(m, d), e = why ? null : effect(m), row = (name: string, a: string, b: string, better: boolean) => h('tr', { 'data-k': name }, h('th', { scope: 'row' }, name), h('td', { className: 'n' }, a), h('td', { className: `n${better ? ' ok' : ''}` }, b)), alone = m.needs && !own.includes(m.needs) ? machineOf(m.needs)! : null;
    return [h('h3', { tabIndex: -1 }, m.name), h('p', { className: 'fl-at' }, `${HALLS.find((q) => q.key === m.hall)!.name}. ${mine ? 'It stands there.' : 'The bay is empty.'}`), h('p', {}, m.about), h('p', { className: 'hint', 'data-k': 'until' }, `Without it: ${low(m.until)}`),
      h('table', { className: 'fl-does' }, h('caption', { className: 'sr' }, 'What it changes'), h('tbody', {}, ...effectsOf(m).map(([a, b]) => h('tr', { 'data-k': a }, h('th', { scope: 'row' }, a), h('td', { className: 'n' }, b))))),
      h('h4', { 'data-k': 'for' }, 'For the motor on the bench'), h('p', { className: 'hint', 'data-k': 'what' }, `${what}${alone ? `, with the ${low(alone.name)} there too` : ''}.${note ? ` ${note}` : ''}`),
      ...(why ? [h('p', { className: 'fl-idle', 'data-k': 'idle' }, `${why} So it does nothing here.`)] : [h('table', { className: `fl-both${e ? '' : ' old'}` }, h('thead', {}, h('tr', {}, h('td', {}), h('th', { scope: 'col' }, 'Without'), h('th', { scope: 'col' }, 'With'))), h('tbody', {}, ...(e ? [row('Cost of one motor', tens(e.without.cost), tens(e.with.cost), tens(e.with.cost) !== tens(e.without.cost)), row('Working days', String(Math.round(e.without.days)), String(Math.round(e.with.days)), Math.round(e.with.days) < Math.round(e.without.days)), row('Motors lost', lostIn(e.without), lostIn(e.with), lostIn(e.with) !== lostIn(e.without) && shareLost(e.with) < shareLost(e.without)), ...(points ? [row('Points of your offer', points(e.without).toFixed(1), points(e.with).toFixed(1), points(e.with) - points(e.without) >= 0.05)] : [])] : [row('Cost of one motor', '…', '…', false), row('Working days', '…', '…', false), row('Motors lost', '…', '…', false)]))),
        h('p', { className: 'hint', 'data-k': 'saves' }, !e ? 'Working it out.' : e.none ? 'Nothing that would show: what it makes shorter does not set the date of this batch.' : e.saves >= 50 ? `It saves ${tens(e.saves)} on this batch of ${t.qty}.${mine ? '' : m.price / e.saves > 30 ? ' That alone pays for it only after many batches.' : ` After ${Math.ceil(m.price / e.saves)} such ${Math.ceil(m.price / e.saves) === 1 ? 'batch' : 'batches'} it has paid for itself.`}` : 'It saves days or motors here, and no money.')]),
      act(m), h('p', { className: 'fl-said', role: 'status', 'data-k': 'said' }, said)];
  };

  // ---- the whole page ----
  const fresh = () => { draw(); job++; idle(() => step(job)); };
  const draw = () => {
    if (!on()) return; const w = shop().all, own = shop().owned.filter((k) => machineOf(k)), books = result(), cash = cashOf(books, w), g = growthOf(hooks.career()), { what } = hooks.motor(), spent = spentOn(w), sold = soldFor(w), a = ready(), b = ready(floorOf(own)), row = (n: string, v: string, cls = '') => h('tr', { className: cls, 'data-k': n }, h('th', { scope: 'row' }, n), h('td', { className: 'n' }, v));
    const words = !own.length ? (cash < Math.min(...MACHINES.map((m) => m.price)) ? `The first machine costs ${pounds(Math.min(...MACHINES.map((m) => m.price)))}. What your contracts earn pays for it.` : 'There is money for a first machine. Pick a bay to see what a machine would do for the motor on your bench.') : a && b ? `With ${own.length === 1 ? 'your machine' : `your ${own.length} machines`} the motor on the bench costs ${tens(b.cost)}${tens(a.cost) === tens(b.cost) ? ', as without' : ` instead of ${tens(a.cost)}`}, and the batch takes ${days(b.days)}${Math.round(a.days) === Math.round(b.days) ? ', as without' : ` instead of ${Math.round(a.days)}`}. Motors lost: ${lostIn(b)}${lostIn(a) === lostIn(b) ? ', as without' : ` instead of ${lostIn(a)}`}.` : 'Working out what your machines do for this motor.';
    morph(box!, [h('article', { className: 'sheet accounts floor' }, h('div', { className: 'fl-top' }, h('div', {}, h('h3', {}, 'Workshop'), h('p', { className: 'fl-where', 'data-k': 'where' }, h('b', {}, COUNTS), ...(hooks.counts ? [' ', h('button', { type: 'button', id: 'b-counts', textContent: 'Open the contract of the day', onclick: () => hooks.counts!() })] : [])), h('p', {}, 'Your company works in a standard shop, as the rival does. A machine of your own makes the same motor cheaper, sooner or surer. Nothing is locked without one.'), h('p', { 'data-k': 'words' }, words)),
        h('table', { className: 'money' }, h('tbody', {}, row('Result of the contracts', pounds(books - prizes())), ...(prizes() ? [row('Prize money, weekly fly-offs', pounds(prizes()))] : []), ...(spent ? [row('Machines bought', pounds(-spent))] : []), ...(sold ? [row('Machines sold', pounds(sold))] : [])), h('tbody', {}, row('In hand', pounds(cash), `total${cash < 0 ? ' bad' : ''}`)))),
      h('div', { className: 'num' }, h('span', {}, 'Floor plan'), h('span', {}, `Size of the company: ${g.name}`), h('span', {}, `${many(own.length, 'machine')} in ${MACHINES.length} bays`)), h('div', { className: 'fl-two' }, h('div', { className: 'fl-sheet', 'data-k': 'plan' }, drawing()), h('section', { className: 'fl-card', 'aria-label': 'The bay that is picked' }, ...card())),
      h('h3', {}, 'All machines'), h('p', { className: 'hint', 'data-k': 'of' }, `What each one does for the motor on the bench: ${low(what)}.`), h('table', { className: 'fl-list' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Machine'), h('th', { scope: 'col', className: 'far' }, 'For this motor'), h('th', { scope: 'col', className: 'n' }, 'Price'))), h('tbody', {}, ...MACHINES.map((m) => h('tr', { 'data-k': m.key, className: m.key === at ? 'on' : '' }, h('th', { scope: 'row' }, h('button', { type: 'button', className: 'textual', textContent: m.name, 'aria-pressed': String(m.key === at), onclick: () => pick(m.key, 'list') }), ...(phone() ? [h('small', {}, brief(m))] : [])), h('td', { className: 'far' }, brief(m)), h('td', { className: 'n' }, own.includes(m.key) ? 'Yours' : pounds(m.price)))))),
      h('p', { className: 'hint', 'data-k': 'fair' }, `The rival’s motor never changes. The weekly table counts every motor as made in the standard shop, and so do the campaign and the lessons. A link to a design carries no workshop. ${WORKSHOP_NOTE}${shop().kept ? ' The workshop is kept in this browser only.' : ' This browser window keeps nothing, so the workshop closes with the page.'}`))]);
  };
  shop().on(() => { if (on()) fresh(); });
  return { paint(into: HTMLElement) { box = into; asks = ''; said = ''; into.replaceChildren(); fresh(); }, /** Another motor is on the bench, or the books have changed. */ fresh: () => { if (on()) fresh(); } };
}
/** The next bay in a direction: the one that is nearest, with what lies aside counting double. */
function nearest(bays: Record<string, Box>, from: string, dx: number, dy: number): string {
  const c = (b: Box) => [b.x + b.w / 2, b.y + b.h / 2], [x, y] = c(bays[from]); let best = '', far = Infinity;
  for (const [k, b] of Object.entries(bays)) { const [u, v] = c(b), on = (u - x) * dx + (v - y) * dy, off = Math.abs((u - x) * dy) + Math.abs((v - y) * dx); if (k !== from && on > 1 && on + 2 * off < far) { far = on + 2 * off; best = k; } } return best;
}
