// Designs side by side: the list of the saved ones, of those delivered and of the ready-made motors, and up to four of them beside the motor on the bench, with their sections, their thrust on one
// pair of axes, their results, and the choices and sizes in which they differ.
import { burnBackOf, getField, review, type Order } from '../lib/game/contract.ts';
import { sameDesign } from '../lib/game/link.ts';
import { madeBy, planOf, termsOf, type Terms } from '../lib/game/making.ts';
import { fire, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import { CHOICES, PART_NAMES, nameOf, sizesOf, type Part } from '../lib/game/options.ts';
import { overall } from '../lib/game/outline.ts';
import { action } from '../lib/game/results.ts';
import { sideBySide } from '../lib/game/sketch.ts';
import type { Batch, Taken } from '../lib/game/delivered.ts';
import { massOf } from '../lib/game/mass.ts';
import { TEMPLATES, buildTemplate } from '../lib/game/templates.ts';
import type { BurnBack } from '../lib/grain.ts';
import { h, morph, svg } from './dom.ts';
import { labelOf } from './picker.ts';
import { MOST_SAVED, type Saved, type Shelf } from './saved.ts';
import { phone, px } from './size.ts';
import { amount } from '../lib/game/span.ts';
import { term } from './words.ts';

/** `hide`: in a contract that is not checked, its burst factor stays covered. `bb`: the burn-back of the motor on the bench, which is known already. */
export interface Side { d: MotorDesign; mass: Record<string, number>; bb: BurnBack; order: Order; terms: Terms; hide: boolean }
/** A row of the list: a design that the player has saved, one that a customer has taken, or a ready-made motor. `of` builds it, which takes a moment, so that happens when its turn comes. */
interface Entry { key: string; from: 'saved' | 'done' | 'ready'; name: string; tip?: string; saved?: Saved; of?(): MotorDesign; d?: MotorDesign; mass?: Record<string, number>; /** A motor that was delivered has the batch of its own order: the cost and the days as the report had them, or else what they are worked out for. */ made?: Batch; terms?: Terms }
type Full = Entry & { d: MotorDesign; mass: Record<string, number> };
type Motor = Pick<Full, 'd' | 'mass' | 'made' | 'terms'>;
const GROUPS: [Entry['from'], string][] = [['saved', 'Your saved designs'], ['done', 'Motors that you delivered'], ['ready', 'Ready-made motors']];
/** `delivered`: the motors that customers have taken. */
export interface CompareHooks { shelf: Shelf; delivered(): (Taken & { order?: Order })[]; load(d: MotorDesign, head: string): void; pinned(p: { name: string; f: Firing } | null): void }
interface Facts { f: Firing; rows: (number | string)[] }
const MOST = 4, BURST = 'Burst ÷ maximum expected', sum = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);
const LINES: [name: string, unit: string, digits: number][] = [['Total mass', 'kg', 1], ['Propellant', 'kg', 1], ['Overall length', 'mm', 0], ['Cost of one', '£', 0], ['Working days', '', 0], ['Impulse', 'kN·s', 1], ['Impulse ÷ mass', 'kN·s/kg', 2], ['Specific impulse', 's', 0], ['Peak thrust', 'kN', 1], ['Mean thrust', 'kN', 1], ['Peak pressure', 'MPa', 1], ['Action time', 's', 1], [BURST, '', 2], ['Made by', '', 0]];
const bare = ({ name: _n, paint: _p, ...d }: MotorDesign) => d; // the look changes no number

export function makeCompare(body: HTMLElement, hooks: CompareHooks) {
  const { shelf } = hooks, idOf = (s: Motor) => JSON.stringify([bare(s.d), s.mass, s.made ?? (s.terms ?? side!.terms).qty]), facts = new Map<string, Facts>(), keyOf = (s: Saved) => `${s.name} ${JSON.stringify([bare(s.d), s.mass])}`; let oneScale = true, taken: ReturnType<CompareHooks['delivered']> = [] /* read once, when the page is opened */, side: Side | null = null, stamp = '', picked: string[] | null = null, pin = '', differ = true, run = 0; // stamp: for whom the facts were worked out
  const factsOf = (s: Motor, bb?: BurnBack): Facts => {
    const id = idOf(s), old = facts.get(id); if (old) return old; const at = side!; bb ??= burnBackOf(s.d); const f = fire(s.d, { tempC: 20, holds: true }, bb), all = sum(s.mass) + f.propMass, burst = review(s.d, bb, at.order).checks.find((c) => c.key === 'burst'), plan = s.made ?? planOf(s.d, bb, s.terms ?? at.terms);
    const k: Facts = { f, rows: [all, f.propMass, overall(s.d).length, Math.round(plan.cost / 10) * 10, plan.days, f.impulse / 1e3, f.impulse / 1e3 / all, f.impulse / f.propMass / 9.80665, Math.max(...f.frames.map((q) => q.F)) / 1e3, action(f).F / 1e3, f.peak, f.action, burst ? parseFloat(burst.value) : NaN, madeBy(s.d)] }; if (facts.size > 120) facts.clear(); /* more than all the lists together */ facts.set(id, k); return k;
  };
  const show = (v: number | string | undefined, i: number) => { const [, unit, k] = LINES[i]; return v === undefined ? '…' : typeof v === 'string' ? v : !Number.isFinite(v) ? '–' : unit === '£' ? `£${v.toLocaleString('en-GB')}` : `${heavy(i) ? amount(v, k) : v.toFixed(k)}${unit ? ` ${unit}` : ''}`; };
  const heavy = (i: number) => /^k(g|N|N·s)$/.test(LINES[i][1]); // masses, forces and impulses go over six powers of ten
  const num = (v: number, i: number) => (heavy(i) ? +amount(v, LINES[i][2]).replace(/,/g, '').replace('−', '-') : +v.toFixed(LINES[i][2])); // a difference is that of the two numbers as they stand in the table

  /** The thrust of all of them on one pair of axes. */
  const chart = (all: { cls: string; name: string; f: Firing }[]) => {
    const W = phone() ? 360 : 1040, H = phone() ? 170 : 190, l = 34, r = 8, top = 18, b = 20, T = Math.max(...all.map((q) => q.f.burnTime)), F = 1.08 * Math.max(...all.flatMap((q) => q.f.frames.map((g) => g.F / 1e3))), step = (m: number, n: number) => { const p = 10 ** Math.floor(Math.log10(m / n)); return [1, 2, 5, 10].map((k) => k * p).find((s) => m / s <= n)!; }, sx = step(T, 8), sy = step(F, 5), tMax = Math.ceil(T / sx) * sx, X = (t: number) => l + ((W - l - r) * t) / tMax, Y = (v: number) => H - b - ((H - b - top) * v) / F, digits = (s: number) => Math.max(0, -Math.floor(Math.log10(s) + 1e-9)), kids: Node[] = [];
    for (let v = 0; v <= F; v += sy) kids.push(svg('path', { d: `M${l} ${Y(v)}H${W - r}`, class: 'grid' }), svg('text', { x: l - 5, y: Y(v) + 4, 'text-anchor': 'end' }, v.toFixed(digits(sy)))); for (let v = 0; v <= tMax + 1e-9; v += sx) kids.push(svg('text', { x: X(v), y: H - 5, 'text-anchor': v > tMax - sx / 2 ? 'end' : 'middle' }, `${v.toFixed(digits(sx))}${v > tMax - sx / 2 ? ' s' : ''}`));
    kids.push(svg('text', { x: l, y: 12, class: 'name' }, 'Thrust, kN')); for (const q of [...all].reverse()) kids.push(svg('path', { d: q.f.frames.map((g, i) => `${i ? 'L' : 'M'}${X(g.t).toFixed(1)} ${Y(g.F / 1e3).toFixed(1)}`).join(''), class: `cs ${q.cls}` }));
    return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'cmp-c', 'data-k': 'chart', role: 'img', 'aria-label': `Thrust against time of ${all.map((q) => q.name).join(', ')}` }, ...kids);
  };
  /** The choices and the sizes of the motors in the columns, in words. A part of the table for each. */
  const rowsOf = (all: MotorDesign[]) => {
    const out: { group: string; label: string; cells: string[] }[] = CHOICES.map((c) => ({ group: 'Choices', label: labelOf(c), cells: all.map((d) => (c.shown && !c.shown(d) ? '–' : nameOf(c, d))) })), n = out.length;
    for (const part of Object.keys(PART_NAMES) as Part[]) for (const d of all) for (const s of sizesOf(part, d, true)) { const label = part === 'insulation' ? `Insulation, ${s.label[0].toLowerCase()}${s.label.slice(1)}` : s.label; let row = out.slice(n).find((q) => q.label === label); if (!row) out.push((row = { group: 'Sizes', label, cells: all.map(() => '–') })); all.forEach((e, i) => { if (e === d) row!.cells[i] = `${String(getField(d, s.key)).replace('-', '−')}${s.unit ? ` ${s.unit}` : ''}`; }); }
    const bolts = all.map((d) => (!d.bolts || (d.joint ?? 'flange') !== 'flange' ? '–' : `${d.bolts.n} × M${d.bolts.size}, ${d.bolts.cls}`)); out.push({ group: 'Sizes', label: 'Closure bolts', cells: bolts });
    return differ ? out.filter((q) => new Set(q.cells).size > 1) : out;
  };

  const paint = (at: Side) => {
    side = at; taken = hooks.delivered(); const now = `${JSON.stringify(at.terms)} ${at.order.code}`; if (now !== stamp) { stamp = now; facts.clear(); } const fresh = !picked; draw(); if (fresh) { const list = body.querySelector('.shelf'); list?.querySelector('tr.on')?.scrollIntoView({ block: 'nearest' }); } work();
  };
  /** The columns fill one after the other, because each motor takes a while. */
  const work = () => { const mine = ++run, next = () => { if (mine !== run || !body.isConnected || !(body.closest('dialog')?.open ?? true)) return; const s = [side!, ...shown(), ...entries()].find((q) => !q.d || !facts.has(idOf(q as Full))); if (!s) return; if (!s.d) built(s as Entry); else factsOf(s as Full, s === side ? side.bb : undefined); draw(); setTimeout(next); }; setTimeout(next); };
  /** The ones that are ticked, in the order of the list. At first the last that were saved. */
  /** How many motors the cost and the days of a column are for. */
  const batchFor = (s: Partial<Motor>) => s.made?.qty ?? (s.terms ?? side!.terms).qty;
  const shown = (): Full[] => { const all = entries(); picked = (picked ?? (shelf.all.length ? shelf.all.slice(-MOST).map(keyOf) : ['ready work'])).filter((k) => all.some((s) => s.key === k)); return all.filter((s) => picked!.includes(s.key)).map(built); };
  /** Everything that can stand beside the motor on the bench. What was worked out for a row stays with it. */
  const rowsKept = new Map<string, Entry>(), entries = (): Entry[] => [...shelf.all.map((s): Entry => ({ key: keyOf(s), from: 'saved', name: s.name, saved: s, d: s.d, mass: s.mass })), ...taken.map((q): Entry => ({ key: `done ${q.code} ${JSON.stringify(q.d)}`, from: 'done', name: `${q.title} (${q.code})`, tip: q.left ? 'The design that you left on the desk for this order. It may have changed since you delivered.' : `Delivered for ${q.total} points`, of: () => q.d, ...(q.made ? { made: q.made } : q.order ? { terms: termsOf(null, q.order) } : q.qty ? { terms: { ...side!.terms, qty: q.qty } } : {}) })), ...TEMPLATES.map((t): Entry => ({ key: `ready ${t.key}`, from: 'ready', name: t.name, tip: t.say, of: () => buildTemplate(t) }))].map((e) => { const old = rowsKept.get(e.key); if (old && !e.saved) { old.terms = e.terms; return old; } rowsKept.set(e.key, e); return e; });
  const built = (e: Entry): Full => { e.d ??= e.of!(); e.mass ??= massOf(e.d, 0).parts; return e as Full; };
  const draw = () => {
    const at = side!, all = entries(), cols = shown(), own = facts.get(idOf(at)), name = shelf.nameFor(at.d), box = () => body.querySelector<HTMLInputElement>('#save-name'), was = body.contains(document.activeElement), full = cols.length >= MOST;
    const keep = () => { const as = shelf.add(at.d, at.mass, box()!.value.trim() || name); if (!as) return; const s = shelf.all[shelf.all.length - 1]; if (picked!.length < MOST) picked!.push(keyOf(s)); box()!.defaultValue = ''; draw(); work(); };
    const tick = (s: Entry) => { const k = s.key; picked = picked!.includes(k) ? picked!.filter((q) => q !== k) : [...picked!, k].slice(0, MOST); draw(); work(); }, unpin = () => { pin = ''; hooks.pinned(null); };
    const line = (s: Entry) => { const k = s.key, on = picked!.includes(k), v = s.d && facts.get(idOf(s as Full))?.rows, cell = (i: number) => h('td', { className: 'n' }, show(v?.[i], i)); return h('tr', { 'data-k': k, className: on ? 'on' : '' },
      h('th', { scope: 'row', title: s.tip ?? '' }, h('label', {}, h('input', { type: 'checkbox', checked: on, disabled: full && !on, onchange: () => tick(s) }), s.name)), cell(0), cell(5), cell(8), cell(11), cell(3), h('td', { className: 'n' }, String(batchFor(s))), h('td', { className: 'do' }, h('button', { type: 'button', textContent: 'Open', title: `Open ${s.name} in the sandbox`, onclick: () => hooks.load(built(s).d, s.from === 'saved' ? 'This is one of your saved designs.' : s.from === 'done' ? `This is your motor for ${s.name}.` : `${s.name} is on the bench.`) }), h('button', { type: 'button', textContent: 'On the chart', title: `Draw the firing of ${s.name} behind the one on the bench`, 'aria-pressed': String(pin === k), onclick: () => { if (pin === k) unpin(); else { pin = k; hooks.pinned({ name: s.name, f: factsOf(built(s)).f }); } draw(); } }), ...(s.saved ? [h('button', { type: 'button', textContent: 'Delete', title: `Delete ${s.name}`, onclick: () => { if (!confirm(`Delete ${s.name}? It cannot be brought back.`)) return; if (pin === k) unpin(); shelf.remove(s.saved!); draw(); } })] : []))); };
    const lines = GROUPS.flatMap(([from, title]) => { const mine = all.filter((s) => s.from === from); return mine.length ? [h('tr', { 'data-k': `from-${from}`, className: 'from' }, h('th', { colSpan: 8, scope: 'colgroup' }, title)), ...mine.map(line)] : []; }), cuts = sideBySide([at.d, ...cols.map((s) => s.d)], oneScale, Math.max(1.5, (body.clientWidth - px(phone() ? 0 : 200)) / (phone() ? 2.6 : cols.length + 1) / px(54)));
    const batches = [at, ...cols].map((s: Partial<Motor> & { from?: string }) => { const n = batchFor(s); return `${n === 1 ? 'one motor' : `batch of ${n}`}${s.from === 'done' ? ', as delivered' : ''}`; }), mixed = new Set([at, ...cols].map(batchFor)).size > 1;
    const motors = [at.d, ...cols.map((s) => s.d)], heads = ['Now', ...cols.map((s) => s.name)], sames = cols.map((s) => sameDesign(bare(s.d), bare(at.d))), ready = [{ cls: 's0', name: 'Now', k: own }, ...cols.map((s, i) => ({ cls: `s${i + 1}`, name: s.name, k: facts.get(idOf(s)) }))].flatMap((q) => (q.k ? [{ cls: q.cls, name: q.name, f: q.k.f }] : [])), rows = cols.length ? rowsOf(motors) : [];
    const group = (title: string) => { const mine = rows.filter((q) => q.group === title); return !mine.length ? [] : [h('tr', { 'data-k': `g-${title}`, className: 'g' }, h('th', { colSpan: heads.length + 1, scope: 'colgroup' }, title)), ...mine.map((q) => h('tr', { 'data-k': `r-${q.label}` }, h('td', { className: 'word' }, ...term(q.label)), ...q.cells.map((t) => h('td', { className: 'n text' }, t))))]; };
    morph(body, [h('p', { 'data-k': 'lead' }, `Tick up to four motors to stand beside the one you have now.${shelf.all.length ? '' : ' Save this design, change it, and see what you gained. Saved designs stay in this browser.'}`),
      h('div', { className: 'save' }, h('label', { htmlFor: 'save-name' }, 'Name'), h('input', { type: 'text', className: 'words', id: 'save-name', maxLength: 24, defaultValue: name, autocomplete: 'off', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') keep(); } }), h('button', { type: 'button', textContent: 'Save this design', disabled: shelf.full, onclick: keep }), h('span', { className: 'hint' }, shelf.full ? `${MOST_SAVED} designs is the most. Delete one to save another.` : `${shelf.all.length} of ${MOST_SAVED} saved`)),
      h('div', { className: 'shelf', 'data-k': 'shelf' }, h('table', {}, h('tr', { 'data-k': 'head' }, h('th', { scope: 'col' }, 'Motor'), ...[0, 5, 8, 11, 3].map((i) => h('th', { scope: 'col', className: 'n' }, LINES[i][0])), h('th', { scope: 'col', className: 'n', title: 'How many motors the cost is for' }, 'In a batch of'), h('td', {})), ...lines)),
      ...(!cols.length ? [] : [...(ready.length ? [chart(ready)] : []),
        h('div', { className: 'wide-t', 'data-k': 'side' }, h('table', { className: 'cmp' }, h('tr', { 'data-k': 'names' }, h('td', {}), ...heads.map((t, i) => h('th', { scope: 'col', className: `n s${i}` }, t, h('small', { className: 'lot' }, batches[i])))), h('tr', { 'data-k': 'cut' }, h('td', { className: 'word' }, 'Cut open', h('button', { type: 'button', className: 'textual', textContent: oneScale ? 'Draw each as large as it fits' : 'Draw all to one scale', onclick: () => { oneScale = !oneScale; draw(); } })), ...cuts.map((c, i) => { const p = h('span', {}), d = motors[i], much = !oneScale && c.times > 1.05; p.innerHTML = c.svg; return h('td', { className: 'pic' }, p, h('small', { className: much ? 'more' : '' }, `⌀ ${Math.round(d.caseOd)} × ${Math.round(overall(d).length).toLocaleString('en-GB')} mm${much ? `, drawn ${c.times < 9.95 ? c.times.toFixed(1) : Math.round(c.times)} times larger` : oneScale ? '' : ', to scale'}`)); })),
          h('tr', { 'data-k': 'g-Results', className: 'g' }, h('th', { colSpan: heads.length + 1, scope: 'colgroup' }, 'Results')), ...LINES.map(([label], i) => { const veil = at.hide && label === BURST, a = own?.rows[i]; return h('tr', { 'data-k': `l-${label}` }, h('td', { className: 'word' }, ...term(label)), h('td', { className: typeof a === 'string' ? 'n text' : 'n' }, veil ? '–' : show(a, i)), ...cols.map((s, j) => { const v = facts.get(idOf(s))?.rows[i], by = typeof v === 'number' && typeof a === 'number' && !veil ? num(v, i) - num(a, i) : 0, t = show(Math.abs(by), i).replace(/ .*/, ''); return h('td', { className: typeof v === 'string' ? 'n text' : 'n' }, h('small', {}, /[1-9]/.test(t) && by ? `${by > 0 ? '+' : '−'}${t}` : ''), veil && sames[j] ? '–' : show(v, i)); })); }), ...group('Choices'), ...group('Sizes'))),
        h('label', { className: 'check', 'data-k': 'differ' }, h('input', { type: 'checkbox', checked: differ, onchange: (e: Event) => { differ = (e.currentTarget as HTMLInputElement).checked; draw(); } }), 'Only the choices and sizes that differ'), h('p', { className: 'hint', 'data-k': 'small' }, `Small numbers show the difference from the motor you have now. The firings are at 20 °C, and only the burst factor is that of the hottest day. ${mixed ? 'Costs and days are for the batch under each name: the larger it is, the less one motor costs.' : `Costs and days are for a batch of ${at.terms.qty}.`}${at.hide ? ' In a contract, its burst factor shows once you have checked the design.' : ''}`)])]);
    if (was && !body.contains(document.activeElement)) box()?.focus({ preventScroll: true });
  };
  shelf.changed(() => { if (pin && !entries().some((s) => s.key === pin)) { pin = ''; hooks.pinned(null); } if (side && body.isConnected && body.querySelector('#save-name')) { draw(); work(); } });
  return { paint, stop() { run++; } };
}
