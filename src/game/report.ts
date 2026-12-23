// The window with the full results: every number with its meaning and its working, where the specific impulse goes, what a
// small change of each size would do, and saved designs side by side.
import { burnBackOf, readDesign, review } from '../lib/game/contract.ts';
import { costOf, roughly, type Masses } from '../lib/game/cost.ts';
import { fire, metalOf, propOf, segmentsOf, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import { action, losses, resultsOf, whatIfSteps, type Change, type Of, type Row } from '../lib/game/results.ts';
import { h } from './panel.ts';

export type Tab = 'results' | 'losses' | 'what' | 'compare';
export interface Now extends Of { when: string; sandbox: boolean; checked: boolean; mass: Record<string, number> }
export interface ReportHooks { site: string; now(): Now; load(d: MotorDesign): void; pinned(p: { name: string; f: Firing } | null): void }
interface Saved { name: string; d: MotorDesign; mass: Record<string, number> }

const KEY = 'refdb-motor-saved', MOST = 8, TABS: [Tab, string][] = [['results', 'Results'], ['losses', 'Losses'], ['what', 'What if'], ['compare', 'Compare']];
const minus = (s: string) => s.replace('-', '−'), sum = (m: Record<string, number>) => Object.values(m).reduce((a, b) => a + b, 0);

/** A window over the page: a title, a close button and a body. Escape and a click outside close it. */
export function makeWindow(id: string, title: string) {
  const box = document.getElementById(id) as HTMLDialogElement, body = h('div', { className: 'win-b' }), top = h('div', { className: 'win-x' });
  box.setAttribute('aria-labelledby', `${id}-t`); box.append(h('div', { className: 'win-t' }, h('h2', { id: `${id}-t` }, title), h('button', { type: 'button', className: 'quiet', textContent: 'Close', onclick: () => box.close() })), top, body);
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
  return { box, body, top, open: () => { if (!box.open) box.showModal(); body.scrollTop = 0; }, close: () => box.close() };
}

export function makeReport(hooks: ReportHooks) {
  const win = makeWindow('report', 'Full results'); let tab: Tab = 'results', job = 0, pin: Saved | null = null, known: { d: MotorDesign; sandbox: boolean; rows: Change[] } | null = null;
  const link = (p: string) => h('a', { href: `${hooks.site}${p}/`, target: '_blank', rel: 'noopener' }, 'Open the topic page');
  const saved: Saved[] = (() => { try { return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as Saved[]).flatMap((s) => { const d = readDesign(s.d), ok = s.mass && Object.values(s.mass).length > 0 && Object.values(s.mass).every(Number.isFinite); return d && ok ? [{ name: String(s.name).slice(0, 24), d, mass: s.mass }] : []; }).slice(0, MOST); } catch { return []; } })();
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* private window */ } };
  const flip = (rows: Row[], hide: boolean) => rows.map((r) => (r.margin && hide ? { ...r, value: '–', mark: undefined, hidden: true } : { ...r, hidden: false }));

  const results = (n: Now) => {
    const rows = flip(resultsOf(n), !n.sandbox && !n.checked), groups = [...new Set(rows.map((r) => r.group))], bad = rows.filter((r) => r.mark === 'bad');
    const text = () => [`${n.d.name ?? 'Motor'}: ${n.when}`, ...rows.map((r) => `${r.label}: ${r.value}`)].join('\n'), copy = h('button', { type: 'button', textContent: 'Copy as text', onclick: async () => { try { await navigator.clipboard.writeText(text()); copy.textContent = 'Copied'; } catch { prompt('Copy these results', text()); } setTimeout(() => (copy.textContent = 'Copy as text'), 2500); } });
    win.body.append(h('p', {}, `${n.when}. Open a line to see what it means and how it is worked out.${rows.some((r) => r.hidden) ? ' In a contract the margins show once you have checked the design.' : bad.length ? ` ${bad.length === 1 ? 'One line needs' : `${bad.length} lines need`} attention.` : ''}`),
      h('div', { className: 'groups' }, ...groups.map((g) => h('section', {}, h('h3', {}, g), h('div', { className: 'checks' }, ...rows.filter((r) => r.group === g).map((r) => h('details', { className: r.mark === 'note' ? '' : (r.mark ?? ''), open: r.mark === 'bad' },
        h('summary', {}, h('span', { className: 'ck', textContent: r.mark === 'ok' ? '✓' : r.mark === 'bad' ? '✕' : '', 'aria-label': r.mark === 'ok' ? 'good' : r.mark === 'bad' ? 'needs attention' : '' }), h('span', {}, r.label), h('span', { className: 'n' }, minus(r.value))), ...(r.hidden ? [h('p', {}, 'Check the design first.')] : [h('p', { className: 'say' }, r.say), ...r.how.map((w) => h('p', {}, minus(w)))]), link(r.page))))))), h('div', { className: 'row end' }, copy));
  };

  const lost = (n: Now) => {
    const l = losses(n.d, n.f), all = l.ideal - l.real, top = Math.max(1, ...l.steps.map((s) => s.isp));
    win.body.append(h('p', {}, `${n.when}. A perfect nozzle at the peak pressure would give this propellant `, h('b', {}, `${l.ideal.toFixed(0)} s`), ' of specific impulse. This motor makes ', h('b', {}, `${l.real.toFixed(0)} s`), `, so ${((100 * all) / l.ideal).toFixed(1)}% is lost. Here is where it goes.`),
      h('ul', { className: 'bars' }, ...[...l.steps].sort((a, b) => b.isp - a.isp).map((s) => { const bar = h('i'); bar.style.width = `${Math.max(0, (100 * s.isp) / top)}%`; return h('li', { title: `${s.label}: ${s.isp.toFixed(1)} s, ${((100 * s.isp) / l.ideal).toFixed(1)}% of the ideal` }, h('b', {}, s.label), h('span', { className: 'n' }, `${Math.max(0, s.isp).toFixed(1)} s`), h('div', {}, bar), h('p', {}, s.say)); })),
      h('p', { className: 'hint' }, 'Left out here: heat lost to the walls, particles that lag behind the gas, and burning that is not complete. A real motor loses a few per cent more to those.'), link('motor/nozzle'));
  };

  const COLS: [keyof Change, string][] = [['peak', 'Peak pressure'], ['impulse', 'Impulse'], ['mass', 'Mass'], ['time', 'Burn time'], ['burst', 'Burst factor']];
  const what = (n: Now) => {
    const table = h('table', { className: 'what' }), note = h('p', { className: 'hint', role: 'status' }, 'Working it out…'), mine = ++job;
    win.body.append(h('p', {}, 'Each line changes one size by 5%, keeps the rest, and fires the motor again at 20 °C. The largest changes show what matters most.'), table, note);
    const show = (rows: Change[]) => {
      const top = Math.max(5, ...rows.flatMap((r) => COLS.map(([k]) => Math.abs(r[k] as number)))); note.replaceChildren(h('span', { className: 'up' }, 'more'), h('span', { className: 'dn' }, 'less'), ` The mass is that of the tube, the liner and the charge.`);
      table.replaceChildren(h('tr', {}, h('th', {}, 'Change'), ...COLS.map(([, t]) => h('th', {}, t))), ...rows.map((r) => h('tr', {}, h('td', {}, r.label, h('small', {}, minus(`${r.from} → ${r.to}`))), ...COLS.map(([k, t]) => {
        const v = r[k] as number, flat = Math.abs(v) < 0.05, bar = h('i', { className: v > 0 ? 'up' : 'dn' }); bar.style.width = `${(50 * Math.abs(v)) / top}%`; bar.style[v > 0 ? 'left' : 'right'] = '50%'; return h('td', { className: 'n', title: `${r.label}, ${r.from} to ${r.to}: ${t.toLowerCase()} ${flat ? 'no change' : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`}` }, flat ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}%`, h('div', {}, ...(flat ? [] : [bar]))); }))));
    };
    if (known?.d === n.d && known.sandbox === n.sandbox) return show(known.rows);
    const steps = whatIfSteps(n.d, n.sandbox), rows: Change[] = [], next = () => { if (mine !== job || !win.box.open) return; rows.push(steps[rows.length]()); if (rows.length < steps.length) setTimeout(next); else { known = { d: n.d, sandbox: n.sandbox, rows }; show(rows); } }; setTimeout(next);
  };

  // ---- saved designs ----
  interface Facts { f: Firing; rows: (number | string)[] }
  const facts = new WeakMap<MotorDesign, Facts>();
  const LINES: [string, string, number][] = [['Total mass', 'kg', 1], ['Propellant', 'kg', 1], ['Cost, about', '£', 0], ['Impulse', 'kN·s', 1], ['Impulse ÷ mass', 'kN·s/kg', 2], ['Specific impulse', 's', 0], ['Mean thrust', 'kN', 1], ['Peak pressure', 'MPa', 1], ['Burn time', 's', 1], ['Burst ÷ hottest peak', '', 2], ['Case', '', 0], ['Port', '', 0], ['Propellant type', '', 0]];
  const PORT: Record<string, string> = { star: 'Star', circular: 'Round bore', slots: 'Slotted' };
  const factsOf = (s: Saved): Facts => {
    let k = facts.get(s.d); if (k) return k; const f = fire(s.d, { tempC: 20, holds: true }, burnBackOf(s.d)), all = sum(s.mass) + f.propMass, g = segmentsOf(s.d), burst = review(s.d).checks.find((c) => c.key === 'burst');
    k = { f, rows: [all, f.propMass, roughly(costOf(s.d, s.mass as unknown as Masses, f.propMass).total), f.impulse / 1e3, f.impulse / 1e3 / all, f.impulse / f.propMass / 9.80665, action(f).F / 1e3, f.peak, f.burnTime, burst ? parseFloat(burst.value) : NaN, metalOf(s.d).name.split(/,|\/epoxy/)[0], `${PORT[s.d.port.kind] ?? s.d.port.kind}${g.n > 1 ? ` × ${g.n}` : ''}`, propOf(s.d).name.split(' ').pop()!] }; facts.set(s.d, k); return k;
  };
  const compare = (n: Now) => {
    const now: Saved = { name: 'Now', d: n.d, mass: n.mass }, name = h('input', { type: 'text', className: 'words', id: 'save-name', maxLength: 24, value: n.d.name ?? `Design ${saved.length + 1}`, autocomplete: 'off' }), full = saved.length >= MOST;
    const keep = () => { saved.push({ name: name.value.trim() || `Design ${saved.length + 1}`, d: n.d, mass: { ...n.mass } }); store(); paint(); };
    win.body.append(h('p', {}, 'Save this design, change it, and see what you gained. Saved designs stay in this browser.'), h('div', { className: 'save' }, h('label', { htmlFor: 'save-name' }, 'Name'), name, h('button', { type: 'button', textContent: 'Save this design', disabled: full, onclick: keep })), ...(full ? [h('p', { className: 'hint' }, `${MOST} designs is the most. Delete one to save another.`)] : []));
    name.onkeydown = (e) => { if (e.key === 'Enter' && !full) keep(); };
    if (!saved.length) return; const mine = factsOf(now).rows, hide = !n.sandbox && !n.checked;
    const cols = saved.map((s) => ({ s, rows: factsOf(s).rows })), show = (v: number | string, i: number) => { const [, unit, k] = LINES[i]; return typeof v === 'string' ? v : !Number.isFinite(v) ? '–' : unit === '£' ? `£${v.toLocaleString('en-GB')}` : `${v.toFixed(k)}${unit ? ` ${unit}` : ''}`; };
    win.body.append(h('div', { className: 'wide-t' }, h('table', { className: 'cmp' }, h('tr', {}, h('th', {}), h('th', {}, 'Now'), ...cols.map(({ s }) => h('th', {}, s.name))),
      h('tr', {}, h('td', {}), h('td', {}), ...cols.map(({ s }) => h('td', {}, h('div', { className: 'acts' }, h('button', { type: 'button', textContent: 'Open', title: 'Open this design in the sandbox', onclick: () => { hooks.load(s.d); win.close(); } }), h('button', { type: 'button', textContent: 'On the chart', 'aria-pressed': String(pin === s), onclick: () => { pin = pin === s ? null : s; hooks.pinned(pin && { name: pin.name, f: factsOf(pin).f }); paint(); } }), h('button', { type: 'button', textContent: 'Delete', onclick: () => { if (pin === s) { pin = null; hooks.pinned(null); } saved.splice(saved.indexOf(s), 1); store(); paint(); } }))))),
      ...LINES.map(([label], i) => h('tr', {}, h('td', {}, label), h('td', { className: 'n' }, hide && i === 9 ? '–' : show(mine[i], i)), ...cols.map(({ rows }) => { const v = rows[i], a = mine[i], by = typeof v === 'number' && typeof a === 'number' && !(hide && i === 9) ? v - a : 0, t = show(Math.abs(by), i).replace(/ .*/, ''); return h('td', { className: 'n' }, show(v, i), h('small', {}, /[1-9]/.test(t) && by ? `${by > 0 ? '+' : '−'}${t}` : '')); }))),)), h('p', { className: 'hint' }, 'Small numbers show the difference from the design you have now.'));
  };

  const paint = () => {
    job++; const n = hooks.now(), at = (document.activeElement as HTMLElement | null)?.dataset?.tab; win.body.replaceChildren(); win.top.replaceChildren(h('div', { className: 'seg', role: 'group', 'aria-label': 'Pages' }, ...TABS.map(([k, t]) => { const b = h('button', { type: 'button', textContent: t, 'aria-pressed': String(k === tab), onclick: () => { tab = k; paint(); win.body.scrollTop = 0; } }); b.dataset.tab = k; return b; })));
    ({ results, losses: lost, what, compare })[tab](n); if (at) win.top.querySelector<HTMLElement>(`[data-tab=${at}]`)?.focus();
  };
  return { open(t: Tab) { tab = t; win.open(); paint(); }, get isOpen() { return win.box.open; } };
}
