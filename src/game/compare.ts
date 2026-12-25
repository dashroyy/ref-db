// Designs side by side: the list of the saved ones, and up to four of them beside the motor on the bench, with their sections, their thrust on one
// pair of axes, their results, and the choices and sizes in which they differ.
import { burnBackOf, getField, review, type Order } from '../lib/game/contract.ts';
import { sameDesign } from '../lib/game/link.ts';
import { madeBy, planOf, type Terms } from '../lib/game/making.ts';
import { fire, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import { CHOICES, PART_NAMES, nameOf, sizesOf, type Part } from '../lib/game/options.ts';
import { overall } from '../lib/game/outline.ts';
import { action } from '../lib/game/results.ts';
import { motorSvg } from '../lib/game/sketch.ts';
import type { BurnBack } from '../lib/grain.ts';
import { h, morph, svg } from './dom.ts';
import { labelOf } from './picker.ts';
import { MOST_SAVED, type Saved, type Shelf } from './saved.ts';
import { phone } from './size.ts';
import { amount } from '../lib/game/span.ts';
import { term } from './words.ts';

/** `hide`: in a contract that is not checked, its burst factor stays covered. `bb`: the burn-back of the motor on the bench, which is known already. */
export interface Side { d: MotorDesign; mass: Record<string, number>; bb: BurnBack; order: Order; terms: Terms; hide: boolean }
export interface CompareHooks { shelf: Shelf; load(d: MotorDesign): void; pinned(p: { name: string; f: Firing } | null): void }
interface Facts { f: Firing; rows: (number | string)[] }
const MOST = 4, BURST = 'Burst ÷ maximum expected', sum = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);
const LINES: [name: string, unit: string, digits: number][] = [['Total mass', 'kg', 1], ['Propellant', 'kg', 1], ['Overall length', 'mm', 0], ['Cost of one', '£', 0], ['Working days', '', 0], ['Impulse', 'kN·s', 1], ['Impulse ÷ mass', 'kN·s/kg', 2], ['Specific impulse', 's', 0], ['Peak thrust', 'kN', 1], ['Mean thrust', 'kN', 1], ['Peak pressure', 'MPa', 1], ['Action time', 's', 1], [BURST, '', 2], ['Made by', '', 0]];
const bare = ({ name: _n, paint: _p, ...d }: MotorDesign) => d; // the look changes no number

export function makeCompare(body: HTMLElement, hooks: CompareHooks) {
  const { shelf } = hooks, idOf = (s: { d: MotorDesign; mass: Record<string, number> }) => JSON.stringify([bare(s.d), s.mass]), facts = new Map<string, Facts>(), keyOf = (s: Saved) => `${s.name} ${idOf(s)}`; let side: Side | null = null, stamp = '', picked: string[] | null = null, pin = '', differ = true, run = 0; // stamp: for whom the facts were worked out
  const factsOf = (s: { d: MotorDesign; mass: Record<string, number> }, bb?: BurnBack): Facts => {
    const id = idOf(s), old = facts.get(id); if (old) return old; const at = side!; bb ??= burnBackOf(s.d); const f = fire(s.d, { tempC: 20, holds: true }, bb), all = sum(s.mass) + f.propMass, burst = review(s.d, bb, at.order).checks.find((c) => c.key === 'burst'), plan = planOf(s.d, bb, at.terms);
    const k: Facts = { f, rows: [all, f.propMass, overall(s.d).length, Math.round(plan.cost / 10) * 10, plan.days, f.impulse / 1e3, f.impulse / 1e3 / all, f.impulse / f.propMass / 9.80665, Math.max(...f.frames.map((q) => q.F)) / 1e3, action(f).F / 1e3, f.peak, f.action, burst ? parseFloat(burst.value) : NaN, madeBy(s.d)] }; if (facts.size > 60) facts.clear(); facts.set(id, k); return k;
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
    side = at; const now = `${JSON.stringify(at.terms)} ${at.order.code}`; if (now !== stamp) { stamp = now; facts.clear(); } const fresh = !picked; draw(); if (fresh) { const list = body.querySelector('.shelf'); if (list) list.scrollTop = list.scrollHeight; } /* the ones that are ticked are the last */ work();
  };
  /** The columns fill one after the other, because each motor takes a while. */
  const work = () => { const mine = ++run, next = () => { if (mine !== run || !body.isConnected || !(body.closest('dialog')?.open ?? true)) return; const s = [side!, ...shown(), ...shelf.all].find((q) => !facts.has(idOf(q))); if (!s) return; factsOf(s, s === side ? side.bb : undefined); draw(); setTimeout(next); }; setTimeout(next); };
  /** The ones that are ticked, in the order of the list. At first the last that were saved. */
  const shown = () => { const all = shelf.all; picked = (picked ?? all.slice(-MOST).map(keyOf)).filter((k) => all.some((s) => keyOf(s) === k)); return all.filter((s) => picked!.includes(keyOf(s))); };
  const draw = () => {
    const at = side!, all = shelf.all, cols = shown(), own = facts.get(idOf(at)), name = shelf.nameFor(at.d), box = () => body.querySelector<HTMLInputElement>('#save-name'), was = body.contains(document.activeElement), full = cols.length >= MOST;
    const keep = () => { const as = shelf.add(at.d, at.mass, box()!.value.trim() || name); if (!as) return; const s = shelf.all[shelf.all.length - 1]; if (picked!.length < MOST) picked!.push(keyOf(s)); box()!.defaultValue = ''; draw(); work(); };
    const tick = (s: Saved) => { const k = keyOf(s); picked = picked!.includes(k) ? picked!.filter((q) => q !== k) : [...picked!, k].slice(0, MOST); draw(); }, unpin = () => { pin = ''; hooks.pinned(null); };
    const line = (s: Saved) => { const k = keyOf(s), on = picked!.includes(k), v = facts.get(idOf(s))?.rows, cell = (i: number) => h('td', { className: 'n' }, show(v?.[i], i)); return h('tr', { 'data-k': k, className: on ? 'on' : '' },
      h('th', { scope: 'row' }, h('label', {}, h('input', { type: 'checkbox', checked: on, disabled: full && !on, onchange: () => tick(s) }), s.name)), cell(0), cell(5), cell(8), cell(11), cell(3), h('td', { className: 'do' }, h('button', { type: 'button', textContent: 'Open', title: `Open ${s.name} in the sandbox`, onclick: () => hooks.load(s.d) }), h('button', { type: 'button', textContent: 'On the chart', title: `Draw the firing of ${s.name} behind the one on the bench`, 'aria-pressed': String(pin === k), onclick: () => { if (pin === k) unpin(); else { pin = k; hooks.pinned({ name: s.name, f: factsOf(s).f }); } draw(); } }), h('button', { type: 'button', textContent: 'Delete', title: `Delete ${s.name}`, onclick: () => { if (!confirm(`Delete ${s.name}? It cannot be brought back.`)) return; if (pin === k) unpin(); shelf.remove(s); draw(); } }))); };
    const motors = [at.d, ...cols.map((s) => s.d)], heads = ['Now', ...cols.map((s) => s.name)], sames = cols.map((s) => sameDesign(bare(s.d), bare(at.d))), ready = [{ cls: 's0', name: 'Now', k: own }, ...cols.map((s, i) => ({ cls: `s${i + 1}`, name: s.name, k: facts.get(idOf(s)) }))].flatMap((q) => (q.k ? [{ cls: q.cls, name: q.name, f: q.k.f }] : [])), rows = cols.length ? rowsOf(motors) : [];
    const group = (title: string) => { const mine = rows.filter((q) => q.group === title); return !mine.length ? [] : [h('tr', { 'data-k': `g-${title}`, className: 'g' }, h('th', { colSpan: heads.length + 1, scope: 'colgroup' }, title)), ...mine.map((q) => h('tr', { 'data-k': `r-${q.label}` }, h('td', { className: 'word' }, ...term(q.label)), ...q.cells.map((t) => h('td', { className: 'n text' }, t))))]; };
    morph(body, [h('p', { 'data-k': 'lead' }, all.length ? `Tick up to four designs to stand beside the motor you have now.` : 'Save this design, change it, and see what you gained. Saved designs stay in this browser.'),
      h('div', { className: 'save' }, h('label', { htmlFor: 'save-name' }, 'Name'), h('input', { type: 'text', className: 'words', id: 'save-name', maxLength: 24, defaultValue: name, autocomplete: 'off', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') keep(); } }), h('button', { type: 'button', textContent: 'Save this design', disabled: shelf.full, onclick: keep }), h('span', { className: 'hint' }, shelf.full ? `${MOST_SAVED} designs is the most. Delete one to save another.` : `${all.length} of ${MOST_SAVED} saved`)),
      ...(!all.length ? [] : [h('div', { className: 'shelf', 'data-k': 'shelf' }, h('table', {}, h('tr', { 'data-k': 'head' }, h('th', { scope: 'col' }, 'Saved design'), ...[0, 5, 8, 11, 3].map((i) => h('th', { scope: 'col', className: 'n' }, LINES[i][0])), h('td', {})), ...all.map(line)))]),
      ...(!cols.length ? [] : [...(ready.length ? [chart(ready)] : []),
        h('div', { className: 'wide-t', 'data-k': 'side' }, h('table', { className: 'cmp' }, h('tr', { 'data-k': 'names' }, h('td', {}), ...heads.map((t, i) => h('th', { scope: 'col', className: `n s${i}` }, t))), h('tr', { 'data-k': 'cut' }, h('td', { className: 'word' }, 'Cut open'), ...motors.map((d) => { const c = h('td', { className: 'pic' }); c.innerHTML = motorSvg(d); return c; })),
          h('tr', { 'data-k': 'g-Results', className: 'g' }, h('th', { colSpan: heads.length + 1, scope: 'colgroup' }, 'Results')), ...LINES.map(([label], i) => { const veil = at.hide && label === BURST, a = own?.rows[i]; return h('tr', { 'data-k': `l-${label}` }, h('td', { className: 'word' }, ...term(label)), h('td', { className: typeof a === 'string' ? 'n text' : 'n' }, veil ? '–' : show(a, i)), ...cols.map((s, j) => { const v = facts.get(idOf(s))?.rows[i], by = typeof v === 'number' && typeof a === 'number' && !veil ? num(v, i) - num(a, i) : 0, t = show(Math.abs(by), i).replace(/ .*/, ''); return h('td', { className: typeof v === 'string' ? 'n text' : 'n' }, h('small', {}, /[1-9]/.test(t) && by ? `${by > 0 ? '+' : '−'}${t}` : ''), veil && sames[j] ? '–' : show(v, i)); })); }), ...group('Choices'), ...group('Sizes'))),
        h('label', { className: 'check', 'data-k': 'differ' }, h('input', { type: 'checkbox', checked: differ, onchange: (e: Event) => { differ = (e.currentTarget as HTMLInputElement).checked; draw(); } }), 'Only the choices and sizes that differ'), h('p', { className: 'hint', 'data-k': 'small' }, `Small numbers show the difference from the motor you have now. The firings are at 20 °C, and only the burst factor is that of the hottest day. Costs and days are for a batch of ${at.terms.qty}.${at.hide ? ' In a contract, its burst factor shows once you have checked the design.' : ''}`)])]);
    if (was && !body.contains(document.activeElement)) box()?.focus({ preventScroll: true });
  };
  shelf.changed(() => { if (pin && !shelf.all.some((s) => keyOf(s) === pin)) { pin = ''; hooks.pinned(null); } if (side && body.isConnected && body.querySelector('#save-name')) { draw(); work(); } });
  return { paint, stop() { run++; } };
}
