// The picker: all options of one choice, in the place of the property grid. Rest the pointer on one, or go to it with the arrow keys, and the
// charts, the numbers and the model show the motor with it. Leave it, and the motor is as it was. Only "use" changes the design, as one step of Undo.
// It never touches the design itself: what is tried goes to `trial`, and what is taken to `use`. The options of a material stand as rows or as
// points on a chart (pickchart.ts), as the player likes: trying, using and leaving are the same for both.
// What a row says of the order (lib/game/listed.ts) comes from the same check as the card's, with the full burn-back: the curves alone are drawn from the quick one.
import { LINE_NAMES, sameName } from '../lib/game/linenames.ts';
import { FAMILIES_SAY, FAMILY_BARS, familiesOf } from '../lib/game/families.ts';
import { type Order, type Review } from '../lib/game/contract.ts';
import { planOf, type Terms } from '../lib/game/making.ts';
import { isWound } from '../lib/game/make.ts';
import type { Firing, MotorDesign } from '../lib/game/motor.ts';
import type { Plan } from '../lib/game/plan.ts';
import { PART_NAMES, listOf, offered, type Choice, type Option } from '../lib/game/options.ts';
import { STAR, numbers, sketch, trace } from '../lib/game/sketch.ts';
import { backWords, routeWords, type makeMemory } from '../lib/game/goback.ts';
import { withMixes, type OwnMix } from '../lib/game/ownmix.ts';
import { factsOf, swap, withMetal, type Facts } from '../lib/game/swap.ts';
import { backSays, heatSays, linesOfOption, rowSays, type RowSays } from '../lib/game/listed.ts';
import { axesOf, type Axis } from '../lib/game/ashby.ts';
import { curesOf } from '../lib/game/begin.ts';
import { hotAtEnds } from '../lib/game/usual.ts';
import { h } from './dom.ts';
import { makePlot } from './pickchart.ts';
import { phone } from './size.ts';
import { term } from './words.ts';
import { amount } from '../lib/game/span.ts';
import { apart, tenths, wholes } from '../lib/game/shown.ts';
import { bidFrom, points, sayWorth, worthOf } from '../lib/game/worth.ts';
import { LONG, changeOf, more, oneIn, sayDays, shareLost } from '../lib/game/making.ts';
import { COST } from '../lib/game/costways.ts';
import { aheadOf } from '../lib/game/ahead.ts';
import { batchSays } from '../lib/game/trade.ts';
import { firm } from './company.ts';

/** A motor that is tried. */
export interface Tried { d: MotorDesign; facts: Facts; name: string; cost?: number } // cost: of one in this batch, once its plan is worked out
/** The motor on the bench. `order`: in a contract, the order whose lines count. `terms`: the batch that the price is for. `mixes`: the player's own propellants, for the sandbox. */
export interface Bench { d: MotorDesign; order: Order | null; terms: Terms; mixes: OwnMix[]; past?: ReturnType<typeof makeMemory>; /** The design is checked and meets every line of its order: then each option shows what it does to the bid. */ bids?: boolean; /** It is checked and misses some, or it has changed since its check: then each option shows how many lines it would miss, and the order of the list says nothing about it. */ missed?: boolean; /** A word about the big step of the contract, at the head of the list (bigstep.ts). */ big?(key: string): string; /** The line in hand: the missed line under which the list was opened. Each option says how far it moves. */ line?: string } // past: what the player had before, for an option that they go back to
export interface PickHooks { now(): Bench; use(d: MotorDesign, words: string, key: string, said: string): void; /** Opens the board on which a port is drawn: nothing changes until something is drawn there. */ draw(key: string): void; trial(t: Tried | null): void; closed(key: string, focus: boolean): void; /** The list is open. */ opened?(): void }
interface Entry { o: Option; no: string | null; row: HTMLElement; d?: MotorDesign; said?: string | null; facts?: Facts; plan?: Plan; lines?: Review }

/** Fewer lengths of a charge that changes along the way than in the finished design: every number on the screen comes out the same, in half the time. */
const NODES = 32, REST = 70, BACK = 250;
const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 400 }) : setTimeout(f, 16));
/** What a choice is called outside its part: 'Case material', not 'Material'. */
export const labelOf = (c: Choice) => ({ Material: `${PART_NAMES[c.part]} material`, 'One thickness or two': 'Insulation thickness', 'Port at the nozzle end': 'Port at nozzle end', Insert: 'Throat insert', Shape: 'Cone shape', Joint: 'Closure joint' })[c.label] ?? c.label;
const signed = (v: number, of: (v: number) => string) => { const s = of(Math.abs(v)); return /[1-9]/.test(s) ? `${v > 0 ? '+' : '−'}${s}` : ''; };
/** The number in a text with its unit. */
const figure = (s: string) => +s.replace(/[^\d.−]/g, '').replace('−', '-');
export const pounds = (v: number) => `£${(Math.round(v / 10) * 10).toLocaleString('en-GB')}`;

export function makePicker(box: HTMLElement, hooks: PickHooks) {
  /** What the batch of this contract would bring when it is made by this plan. */
  const batchOf = (p: Plan) => aheadOf(at!.order!, p, firm().more(at!.order!));
  let c: Choice | null = null, at: Bench | null = null, all: Entry[] = [], fair = true, run = 0, timer = 0, late = 0, tried: Entry | null = null, near: Entry | null = null, want: Entry | null = null, spot = '', finger = false; // near: whose price is shown. want: under the pointer, and not tried yet
  const list = h('div', { id: 'pick-l', role: 'listbox' }), strip = h('div', { id: 'pick-s', role: 'status' }), head = h('div', { className: 'pick-h' }), foot = h('div', { className: 'pick-f' }), plot = makePlot(() => star()); box.append(head, list, plot.el, strip, foot);
  const entry = (v: string | null | undefined) => all.find((e) => e.o.v === v) ?? null, of = (t: EventTarget | null) => entry((t as Element | null)?.closest?.('.opt, .pt')?.getAttribute('data-v')), now = () => all.find((e) => e.d === at!.d)!;
  let came = ''; // where the pointer last moved, on the option that it wants
  let charted = false; const hit = (ev: MouseEvent) => of(ev.target) ?? (charted ? entry(plot.hit(ev)) : null); // beside the points of a chart the nearest one is meant

  // ---- what an option is worth. Each step is worked out once, when it is asked for or when the page has nothing else to do ----
  const facts = (e: Entry) => { if (!e.facts) { if (e.o.v === c!.now(at!.d)) { e.d = at!.d; e.said = null; } else { const m = at!.past, p = fair || !c!.fit ? m?.before(at!.d, c!, e.o.v) : null, r = p ? { design: p, said: backWords(at!.d, p, c!), way: '' } : swap(at!.d, c!, e.o.v, fair, NODES, m?.makeFor(at!.d)); e.d = r.design; e.said = [r.way, r.said].filter(Boolean).join(' ') || null; } e.facts = factsOf(e.d, NODES); draw(e); } return e.facts; };
  const plan = (e: Entry) => { if (!e.plan) { e.plan = planOf(e.d!, facts(e).bb, at!.terms); bids(e); } return e.plan; };
  const lines = (e: Entry) => (!at!.order ? undefined : (e.lines ??= (facts(e), linesOfOption(e.d!, at!.order))));
  /** Under an option, in the bid of a design that meets its order: mass, cost and days against now, and the points that come of it. The points wait for the lines, because an option that breaks one has none. */
  const bids = (e: Entry) => {
    const q = e.row.querySelector('.bids'), n = now(); if (!q) return; const verdict = (v: RowSays | null) => [h('b', { className: v?.tone ?? '' }, v?.text ?? '…'), ...(v?.more ? [h('small', {}, v.more)] : [])];
    if (at!.missed) { q.replaceChildren(...verdict(e.lines ? rowSays({ key: c!.key, own: e === n, d: e.d!, now: lines(n)!, to: e.lines, line: at!.line }) : null)); return; }
    if (!e.plan || !n.plan) return; const o = at!.order!, a = bidFrom(n.facts!.mass, n.plan), b = bidFrom(e.facts!.mass, e.plan), own = e === n, by = changeOf(n.plan, e.plan), kg = more(apart(b.mass, a.mass, tenths), (v) => `${v.toFixed(1)} kg`), holds = !e.lines || e.lines.pass;
    q.replaceChildren(h('span', {}, own ? `${a.mass.toFixed(1)} kg, ${pounds(a.cost)}, ${sayDays(a.days)}, ${oneIn(shareLost(n.plan), n.plan.risk.n)} lost` : [...[[kg, 'mass'], [by.cost, 'cost'], [by.days, 'days']].map(([v, w]) => (v === 'same' ? `same ${w}` : v)), ...(holds && sayWorth(o, a, b).lost ? [`${by.lost} lost`] : []) /* only where it moves the points */].join(', ')), ...(own ? [h('b', {}, points(worthOf(o, a)))] : verdict(e.lines ? rowSays({ key: c!.key, own, d: e.d!, now: lines(n)!, to: e.lines, bid: { o, a, b, plan: e.plan }, from: at!.d }) : null)));
  };
  /** One option after the other: first its trace, then its price, then the lines of the order. A click or a key goes in between. */
  const work = () => {
    const price = (e: Entry) => () => { plan(e); if (e === near) told(e); else if (!near && e === now()) say(); /* the foot shows the motor in use until one is tried */ if (charted) plot.fresh(); }, check = (e: Entry) => () => { lines(e); bids(e); if (e === near) say(); };
    const mine = ++run, left = all.filter((e) => !e.no), seen = (e: Entry) => { const r = e.row.getBoundingClientRect(), q = list.getBoundingClientRect(); return r.bottom > q.top && r.top < q.bottom; }, first = at!.bids || at!.missed ? [now(), ...left.filter((e) => e !== now() && seen(e)), ...left.filter((e) => e !== now() && !seen(e))] : left; // every change is against the motor in use, so that one comes first, and then what is in sight
    const jobs = [...left.map((e) => () => { if (!e.facts) facts(e); }), frame, ...first.flatMap((e) => [price(e), ...(at!.bids ? [check(e)] : [])]), tags, ...(at!.order && !at!.bids ? first.map(check) : [])];
    const next = () => { if (mine !== run) return; if (want && want !== near) { if (!want.no) facts(want); idle(next); return; } /* the pointer is on its way to be answered: only that option counts now */ const job = jobs.shift(); if (!job) return; job(); idle(next); }; idle(next);
  };

  // ---- the list ----
  const put = (e: Entry, cls: string, html: string) => { const q = e.row.querySelector(`.${cls}`)!; q.innerHTML = html; }; // drawings made by sketch.ts from numbers, never from a text of the player
  /** The thrust is drawn where it can differ. A case or a seal leaves it as it is. */
  const curves = () => c!.fit === 'pressure' || c!.key === 'insert' || c!.look === 'nozzles';
  let T = 0, F = 0; const curve = (e: Entry) => { if (e.facts && curves()) put(e, 'curve', trace(e.facts.f, T, F, 64, 26)); };
  const draw = (e: Entry) => { put(e, 'pic', sketch(c!, e.o.v, e.d!, at!.d)); frame(); };
  /** All traces stand on the same scale. One that burns or pushes for far longer than the motor of now runs out of its frame, or the others would be a dot. */
  const frame = () => { const got = all.filter((e) => e.facts), n = now().facts!, most = (v: (f: Facts) => number) => Math.min(2.4 * v(n), Math.max(...got.map((e) => v(e.facts!)))); T = 1.04 * most((f) => f.f.burnTime); F = 1.08 * most((f) => f.thrust); got.forEach(curve); if (charted) plot.fresh(); };
  /** The best of the list in one number each, if it leads by more than a hundredth. */
  const tags = () => {
    const got = all.filter((e) => e.facts), best = (word: string, v: (f: Facts, e: Entry) => number, low = false) => { const s = [...got].sort((a, b) => (low ? 1 : -1) * (v(a.facts!, a) - v(b.facts!, b))); if (s.length > 1 && Math.abs(v(s[0].facts!, s[0]) / v(s[1].facts!, s[1]) - 1) > 0.01) words.set(s[0], [...(words.get(s[0]) ?? []), word]); }, words = new Map<Entry, string[]>();
    best('lightest', (f) => f.mass, true); best('cheapest', (_f, e) => plan(e).cost, true); best('most impulse', (f) => f.impulse); best('longest burn', (f) => f.time); best('most thrust', (f) => f.thrust); best('shortest', (f) => f.length, true);
    for (const e of got) e.row.querySelector('.lead')!.textContent = (words.get(e) ?? []).slice(0, c!.look === 'stock' ? 1 : 2).join(', ');
  };
  /** Where a metal has the case made in another way than now, its row says so before it is tried. That a case of fibre is wound says its name. */
  const way = (v: string) => { if (c!.key !== 'caseMat') return ''; const want = at!.past?.makeFor(at!.d), to = withMetal(at!.d, c!, v, want); return isWound(to) ? '' : ` ${routeWords(at!.d, to, want)}`.trimEnd(); };
  const row = ({ option: o, no }: { option: Option; no: string | null }): Entry => {
    const is = c!.now(at!.d) === o.v, num = numbers(c!, o.v);
    return { o, no, row: h('div', { className: `opt ${c!.look}`, role: 'option', id: `o-${o.v}`, 'data-v': o.v, tabIndex: -1, 'aria-selected': String(is), ...(no ? { 'aria-disabled': 'true' } : {}) }, h('span', { className: 'pic', 'aria-hidden': 'true' }), h('div', { className: 'name' }, h('b', {}, o.name), ...(is ? [h('span', { className: 'now' }, 'now')] : [])), ...(curves() ? [h('span', { className: 'curve', 'aria-hidden': 'true' })] : []), h('p', {}, no ?? `${o.why}${way(o.v)}`), h('p', { className: 'num' }, num), h('span', { className: 'lead' }), ...((at!.bids || at!.missed) && !no ? [h('p', { className: 'bids' }, '…')] : [])) };
  };
  /** The rows, each under the heading of its group if the options have one. */
  /** On a phone a long list is 7 screens of rows. There its groups fold: the one with the option in use stands open, the others show their name and how many they hold, and open at a press. */
  const folds = () => phone() && all.length > 8, unfolded = new Set<string>();
  const grouped = (rows: Entry[]) => { const out: HTMLElement[] = [], here = now()?.o.group; for (const e of rows) { const g = e.o.group, last = out[out.length - 1]; if (!g) out.push(e.row); else if (last?.dataset.g === g) last.append(e.row); else if (!folds()) out.push(h('div', { role: 'group', 'aria-label': g, 'data-g': g }, h('div', { className: 'opt-g', 'aria-hidden': 'true' }, g), e.row)); else { const n = rows.filter((q) => q.o.group === g).length, open = g === here || unfolded.has(g); out.push(h('div', { role: 'group', 'aria-label': g, 'data-g': g, className: open ? '' : 'shut' }, h('button', { type: 'button', className: 'opt-g fold', 'aria-expanded': String(open), onclick: (ev: Event) => { const box = (ev.currentTarget as HTMLElement).parentElement!, shut = box.classList.toggle('shut'); (ev.currentTarget as HTMLElement).setAttribute('aria-expanded', String(!shut)); if (shut) unfolded.delete(g); else unfolded.add(g); } }, g, h('small', {}, ` ${n}`)), e.row)); } } return out; };
  const stop = (e: Entry) => { if (charted) plot.stop(e.o.v); for (const q of all) q.row.tabIndex = q === e ? 0 : -1; };
  /** What each option makes of this motor, as axes of the chart: undefined until it is worked out. */
  const here = (): Axis[] => { const a = (key: string, label: string, unit: string, of: (e: Entry) => number | undefined): Axis => ({ key, label, unit, of: (o) => { const e = entry(o.v); return e ? of(e) : undefined; } }); return [a('mass', 'Total mass', 'kg', (e) => e.facts?.mass), a('cost', COST, '£', (e) => e.plan && Math.round(e.plan.cost / 10) * 10), ...(c!.fit === 'pressure' ? [a('impulse', 'Impulse', 'kN·s', (e) => e.facts?.impulse), a('time', 'Action time', 's', (e) => e.facts?.time)] : [])]; };
  /** The options as rows, or as points on the chart. */
  /** In Simple, at the head of the case materials: the five families, each with two bars, before any trade name (families.ts). A press goes to the family and opens it. */
  const toFamily = (g: string) => { const box = [...list.querySelectorAll<HTMLElement>('[data-g]')].find((q) => q.dataset.g === g); if (!box) return; if (box.classList.contains('shut')) box.querySelector<HTMLElement>('.opt-g.fold')?.click(); box.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const families = (): HTMLElement[] => { if (c?.key !== 'caseMat' || document.body.dataset.depth !== 'simple') return []; const rows = familiesOf(all.map((e) => e.o)), bar = (v: number, name: string) => { const b = h('i'); b.style.width = `${Math.round(100 * v)}%`; return h('span', { className: 'fam-b', title: name }, b); }, use = now()?.o.group; if (rows.length < 2) return [];
    return [h('div', { className: 'fams', 'data-k': 'families' }, h('p', {}, h('b', {}, `${rows.length} families. `), FAMILIES_SAY), h('div', { className: 'fam fam-h', 'aria-hidden': 'true' }, h('span', {}), ...FAMILY_BARS.map((n) => h('small', {}, n))), ...rows.map((r) => h('button', { type: 'button', className: `fam${r.group === use ? ' on' : ''}`, 'aria-label': `${r.group}, ${r.n} materials${r.group === use ? ', in use' : ''}. ${FAMILY_BARS[0]}: ${Math.round(100 * r.light)}% of the best family. ${FAMILY_BARS[1]}: ${Math.round(100 * r.heat)}%.`, onclick: () => toFamily(r.group) }, h('span', {}, r.group, h('small', {}, ` ${r.n}${r.group === use ? ', in use' : ''}`)), bar(r.light, `Best: ${r.lightest}`), bar(r.heat, `Best: ${r.hottest}`))))]; };
  const lay = () => { list.hidden = charted; plot.el.hidden = !charted; if (charted) { list.replaceChildren(); plot.fill(c!, all, now().o.v, here()); } else { plot.shut(); list.replaceChildren(...families(), ...grouped(all)); } star(); mark(); };
  /** The line that says what a star means, where there is one. */
  const star = () => { const s = head.querySelector<HTMLElement>('.star'); if (s) s.hidden = !(charted ? plot.starred : c!.options.some((o) => numbers(c!, o.v).includes('*'))); };

  // ---- what the option at hand costs, and what it does to the order ----
  const say = () => {
    const e = near ?? now(); if (!e || !at) return; const bad: string[] = [], good: string[] = [], mend = new Set<string>(), was = lines(now()), is = e.no || e === now() ? null : e.lines;
    if (was && is) for (const q of is.checks) { const p = was.checks.find((v) => v.key === q.key); if (!p || p.pass === q.pass) continue; (q.pass ? good : bad).push(`${q.label.toLowerCase()} ${q.value}`); if (!q.pass) for (const w of curesOf(q.key, e.d!, is.hot.weakest, hotAtEnds(q))) if (w.key !== c!.key) mend.add(w.label.toLowerCase()); }
    const missed = is?.checks.filter((q) => !q.pass).length ?? 0, days = e.plan && now().plan ? apart(e.plan.days, now().plan!.days, wholes) : 0, n = at.terms.qty;
    strip.replaceChildren(charted && !e.no ? h('p', {}, h('b', {}, e.o.name), `. ${e.o.why} ${e.o.price}`) : h('p', {}, h('b', {}, `${e.o.name}: `), e.no ?? `${e.o.price[0].toLowerCase()}${e.o.price.slice(1)}`),
      ...(bad.length ? [h('p', { className: 'bad' }, `Breaks: ${bad.join(', ')}`), ...(mend.size ? [h('p', { className: 'm' }, `This can often be put right afterwards. What moves ${bad.length > 1 ? 'these lines' : 'this line'}: ${[...mend].join(', ')}.`)] : [])] : []), ...(was && is && at.order && heatSays(at.d, e.d!, at.order, was, is) ? [h('p', { className: 'm', 'data-k': 'heat-says' }, heatSays(at.d, e.d!, at.order, was, is))] : []), ...(good.length ? [h('p', { className: 'good' }, `Meets: ${good.join(', ')}`)] : []), ...(is && !bad.length && !good.length ? [h('p', { className: 'm' }, missed ? `The same ${missed === 1 ? 'line' : `${missed} lines`} of the contract stay${missed === 1 ? 's' : ''} unmet.` : 'Every line of the contract is still met.')] : []),
      ...(at.bids && is && !missed && e.plan && now().plan ? [((b) => { const back = backSays(e.d!, e.plan!, worthOf(at!.order!, b)), money = back ? null : batchSays(batchOf(now().plan!), batchOf(e.plan!)); return h('p', back || money?.warn ? { className: 'warn' } : {}, back ?? [sayWorth(at!.order!, bidFrom(now().facts!.mass, now().plan!), b).text, money!.say].filter(Boolean).join(' ')); })(bidFrom(e.facts!.mass, e.plan))] : []), ...(e.said ? [h('p', { className: 'm' }, e.said)] : []),
      ...(!at.bids && e !== now() && e.plan && days ? [h('p', { className: 'm' }, Math.round(e.plan.days) > LONG ? `A batch of ${n} would take ${sayDays(e.plan.days)}.` : `Working days for ${n}: ${Math.round(e.plan.days)}, ${Math.abs(days)} ${days > 0 ? 'more' : 'fewer'} than now.`)] : [])); // beside the points the row has the days already
    if (foot.childElementCount) keys(e);
  };
  /** This option opens the board on which the port or the nozzle is drawn. */
  const board = (e: Entry) => (c!.key === 'port' || c!.key === 'contour') && e.o.v === 'drawn';
  /** On a phone the sheet covers the page, so it has the trace, four numbers and the two keys. A tablet has the keys only. */
  const keys = (e: Entry) => {
    const a = now().facts, b = e.facts, use = foot.querySelector<HTMLButtonElement>('.main')!; use.textContent = e === now() ? 'In use now' : `Use ${e.o.made || !/^[A-Z][a-z]/.test(e.o.name) ? e.o.name : e.o.name[0].toLowerCase() + e.o.name.slice(1)}`; if (e.no || e === now()) use.setAttribute('aria-disabled', 'true'); else use.removeAttribute('aria-disabled');
    if (board(e) && !e.no) { use.textContent = e === now() ? 'Change the drawing' : 'Draw it'; use.removeAttribute('aria-disabled'); }
    if (!a || !b || !phone()) return; const four: [string, number, number, (v: number) => string][] = [['Total mass', b.mass, a.mass, (v) => `${amount(v)} kg`], [COST, e.plan?.cost ?? b.cost, (e.plan && now().plan?.cost) || a.cost, pounds], [sameName('Action time', document.body.dataset.depth === 'simple'), b.time, a.time, (v) => `${v.toFixed(1)} s`], [document.body.dataset.depth === 'simple' ? LINE_NAMES.thrust.name : 'Peak thrust', b.thrust, a.thrust, (v) => `${amount(v)} kN`]];
    foot.querySelector('.four')!.replaceChildren(...four.map(([t, v, w, f]) => h('div', {}, h('dt', {}, t), h('dd', {}, f(v)), h('dd', { className: 'ch' }, e === now() ? '' : signed(apart(v, w, (x) => figure(f(x))), f))))); foot.querySelector('.big')!.innerHTML = both(a.f, b.f, e === now());
  };
  /** The thrust of the motor as it is, dashed, and with the option. */
  const both = (a: Firing, b: Firing, same: boolean) => {
    const W = 340, H = 88, l = 26, t = 1.04 * Math.max(a.burnTime, b.burnTime), f = 1.1 * Math.max(...a.frames.map((q) => q.F), ...b.frames.map((q) => q.F)), X = (v: number) => l + ((W - l) * v) / t, Y = (v: number) => H - 14 - ((H - 18) * v) / f, d = (q: Firing) => q.frames.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)} ${Y(p.F).toFixed(1)}`).join('');
    const step = (m: number) => { const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 5, 10].map((k) => k * p).find((s) => m / s <= 3.4)!; }, sy = step(f / 1e3), sx = step(t), ys = Array.from({ length: Math.floor(f / 1e3 / sy) + 1 }, (_, i) => +(i * sy).toFixed(3)), xs = Array.from({ length: Math.floor(t / sx) + 1 }, (_, i) => +(i * sx).toFixed(3));
    return `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${ys.map((v) => `<path class="grid" d="M${l} ${Y(v * 1e3).toFixed(1)}H${W}"/><text x="${l - 4}" y="${(Y(v * 1e3) + 4).toFixed(1)}" text-anchor="end">${v}</text>`).join('')}${xs.map((v) => `<text x="${X(v).toFixed(1)}" y="${H - 2}" text-anchor="${v ? 'middle' : 'start'}">${v}${v === xs[xs.length - 1] ? ' s' : ''}</text>`).join('')}${same ? '' : `<path class="ghost" d="${d(a)}"/>`}<path class="live pf" d="${d(b)}"/></svg>`;
  };

  // ---- trying, going back, using ----
  const mark = () => { for (const e of all) e.row.classList.toggle('at', e === near); if (charted) plot.mark((near ?? now()).o.v); };
  /** The motor as it is comes back. */
  /** `outside`: a press beside the list ends the trial. It is remembered for a moment: a check that follows says that the option was only tried (dropped). */
  let lost: { name: string; key: string; v: string; at: number } | null = null;
  const rest = (outside = false) => { clearTimeout(timer); clearTimeout(late); want = null; if (near) { near = null; mark(); say(); } if (tried) { if (outside && c) lost = { name: tried.o.name, key: c.key, v: tried.o.v, at: performance.now() }; tried = null; hooks.trial(null); } };
  const show = (e: Entry) => { tried = e; const f = facts(e); hooks.trial({ d: e.d!, facts: f, name: e.o.name, cost: e.plan?.cost }); };
  /** The price of the option that is tried has come. */
  const told = (e: Entry) => { if (tried === e) show(e); say(); };
  const attempt = (e: Entry) => {
    clearTimeout(timer); clearTimeout(late); want = e; if (!c || (near === e && (tried === e || !!e.no || e === now()))) return; near = e; mark();
    if (e.no || e === now()) { if (tried) { tried = null; hooks.trial(null); } } else show(e);
    say(); if (!e.no && (!e.plan || (at!.order && !e.lines))) late = window.setTimeout(() => { if (near !== e) return; const had = !!e.plan; plan(e); lines(e); bids(e); if (had) say(); else told(e); }, 60); // the price and the order a moment after the picture
  };
  const soon = (e: Entry) => { want = e; clearTimeout(timer); timer = window.setTimeout(() => attempt(e), REST); };
  const use = (e: Entry | null) => {
    if (!c || !e || e.no) return; facts(e); const d = e.d!, key = c.key, words = `${labelOf(c)}: ${e.o.name}`, note = c.key === 'caseMat' ? routeWords(at!.d, d, at!.past?.makeFor(at!.d)) : '', same = e === now(), drawn = board(e); tried = null; shut(); // the design that was tried is the one that is taken, to the last figure
    if (drawn) { hooks.trial(null); hooks.closed(key, true); hooks.draw(key); return; }
    if (same) hooks.trial(null); else hooks.use(d, words, key, note); hooks.closed(key, true);
  };
  const shut = () => { clearTimeout(still); still = 0; clearTimeout(timer); clearTimeout(late); run++; want = null; unfolded.clear(); c = null; at = null; all = []; near = null; box.hidden = true; delete document.body.dataset.pick; list.replaceChildren(); plot.shut(); strip.replaceChildren(); foot.replaceChildren(); };
  const leave = (focus = false) => { if (!c) return; const key = c.key; if (tried) { tried = null; hooks.trial(null); } shut(); hooks.closed(key, focus); };

  // The pointer has to move onto an option: a list that scrolls or opens under a pointer that rests tries nothing
  for (const k of ['pointermove', 'pointerdown']) addEventListener(k, (ev) => { if (![list, plot.plot].some((q) => q.contains(ev.target as Node)) || k === 'pointerdown') spot = `${(ev as PointerEvent).clientX} ${(ev as PointerEvent).clientY}`; }, true);
  const left = () => { want = null; clearTimeout(timer); timer = window.setTimeout(() => rest(), BACK); };
  // The wheel turns the list under a pointer that rests, and no pointer event says so: the page went on trying the option that had been there, and a press would have taken it. So that trial ends, and once the list stands still the option
  // that is under the pointer now is tried. The arrow keys scroll the list too, and there the option is the right one
  let wheel = false, still = 0; list.addEventListener('wheel', () => { wheel = true; }, { passive: true }); list.addEventListener('pointerdown', (ev) => { wheel = ev.target === list; /* its scroll bar */ }); for (const k of ['pointermove', 'keydown']) list.addEventListener(k, (ev) => { if (ev instanceof KeyboardEvent || `${(ev as PointerEvent).clientX} ${(ev as PointerEvent).clientY}` !== came) wheel = false; });
  const beneath = () => { const [x, y] = came.split(' ').map(Number), e = came ? document.elementFromPoint(x, y) : null; return e && list.contains(e) ? of(e) : null; };
  list.addEventListener('scroll', () => { if (!wheel || finger || !came || (!near && !want && !still)) return; if (near !== beneath()) rest(); clearTimeout(still); still = window.setTimeout(() => { still = 0; const e = c ? beneath() : null; if (e && e !== near) soon(e); }, 160); }, { passive: true });
  for (const q of [list, plot.plot]) {
    q.addEventListener('pointermove', (ev) => { const s = `${ev.clientX} ${ev.clientY}`; if (ev.pointerType !== 'mouse' || s === spot) return; const e = hit(ev); if (charted) q.classList.toggle('on', !!e); if (!e) { if (charted && want) left(); return; } spot = s; came = s; /* the pointer was on this option when it last moved */ if (e !== want) soon(e); });
    q.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') left(); });
    q.addEventListener('focusin', (ev) => { const e = of(ev.target); if (!e) return; stop(e); if ((ev.target as Element).matches(':focus-visible')) soon(e); });
    q.addEventListener('pointerdown', (ev) => { finger = ev.pointerType !== 'mouse'; });
    q.addEventListener('click', (ev) => { const e = hit(ev); if (!e) return; if (finger && near !== e) attempt(e); else if (!finger) use(want && came === `${ev.clientX} ${ev.clientY}` ? want : e); /* a pointer that has rested takes the option that the page shows: the rows fill while it rests, and one that grows can push its neighbour under the pointer */ });
    q.addEventListener('keydown', (ev) => {
      const e = of(ev.target), i = all.indexOf(e!); if (!e || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) use(want ?? e); /* the one that the page shows, which the pointer may have chosen */ return; }
      if (charted) { const v = plot.next(e.o.v, ev.key); if (v !== null) { ev.preventDefault(); plot.focus(v); } return; }
      const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[ev.key]; if (to !== undefined) { ev.preventDefault(); all[to]?.row.focus(); all[to]?.row.scrollIntoView({ block: 'nearest' }); }
    });
  }
  box.addEventListener('keydown', (ev) => { if (ev.key !== 'Escape' || ev.defaultPrevented) return; ev.preventDefault(); ev.stopPropagation(); leave(true); });
  // whatever is done elsewhere is done to the motor as it is, so the one that is tried goes first
  for (const k of ['pointerdown', 'focusin']) document.addEventListener(k, (ev) => { if (c && !box.contains(ev.target as Node)) rest(k === 'pointerdown'); }, true);

  const open = (key: string, v = '', quiet = false) => {
    if (hooks.opened && !quiet) setTimeout(hooks.opened, 300);
    if (c) leave(); at = hooks.now(); const c0 = listOf(key, at.d); if (c0.key !== key) { key = c0.key; v = ''; } const q = at.order ? c0 : withMixes(c0, at.mixes, at.d); c = q; charted = plot.on(q); T = F = 0; finger = false; box.hidden = false; document.body.dataset.pick = key; const back = PART_NAMES[q.part];
    head.replaceChildren(h('h2', {}, h('button', { type: 'button', className: 'to', title: 'Back, and change nothing (Esc)', onclick: () => leave(true) }, `‹ ${back}`), h('span', { id: 'pick-t' }, ...term(q.label)), ...(axesOf(q).length > 1 ? [how()] : [])), h('p', { className: 'ask' }, q.ask, ...(at.big?.(key) ? [h('small', { className: 'big-step', 'data-k': 'big-step' }, at.big(key))] : []), h('small', { className: 'star', hidden: true }, STAR), ...(key === 'propellant' ? [h('small', {}, at.order ? 'Contracts and the weekly table allow only these, with these numbers.' : 'Change the numbers of one, and you can keep it as your own.')] : [])), ...(q.fit ? [h('label', { className: 'tick' }, h('input', { type: 'checkbox', id: 'pick-fair', checked: fair, onchange: (e: Event) => { fair = (e.currentTarget as HTMLInputElement).checked; fill(); } }), h('span', {}, q.fit === 'pressure' ? 'Resize the throat to keep the peak pressure' : 'Resize the wall to keep the strength'))] : []));
    for (const l of [list, plot.plot]) l.setAttribute('aria-label', q.ask); foot.classList.toggle('named', !!v); if (phone() || document.documentElement.classList.contains('touch') || v) foot.replaceChildren( /* a list that opens at an option, from Guide or from a note, is trying it: then the key that takes it is in sight on a desktop too */...(phone() ? [h('div', { className: 'big' }), h('dl', { className: 'four' })] : []), h('button', { type: 'button', textContent: 'Back', onclick: () => leave(true) }), h('button', { type: 'button', className: 'main', onclick: () => { if (near) use(near); } }));
    fill(); const e = entry(v) ?? now(); stop(e); if (charted) plot.focus(e.o.v); else { e.row.focus({ preventScroll: true }); if (!v && list.querySelector('.fams')) list.scrollTop = 0; /* the five families begin with their sentence, which the row in use had pushed under the fixed head */ else e.row.scrollIntoView({ block: 'nearest' }); } if (v && e !== now()) attempt(e);
  };
  /** Rows or a chart: two keys at the end of the title. */
  const how = () => { const key = (text: string, on: boolean) => h('button', { type: 'button', textContent: text, 'aria-pressed': String(charted === on), onclick: (ev: Event) => { if (charted === on) return; charted = on; plot.turn(on); for (const b of (ev.currentTarget as Element).parentElement!.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget)); lay(); const e = near ?? now(); stop(e); say(); if (!on) e.row.scrollIntoView({ block: 'nearest' }); } }); return h('div', { className: 'how', role: 'group', 'aria-label': 'Show the options as' }, key('List', false), key('Chart', true)); };
  /** The rows, for the motor on the bench. */
  const fill = () => { if (tried) { tried = null; hooks.trial(null); } near = want = null; T = F = 0; all = offered(c!, at!.d, at!.order ?? undefined).filter(({ option: q }) => !q.deep || document.body.dataset.depth !== 'simple' || q.v === c!.now(at!.d)).map(row); const e = entry(c!.now(at!.d))!; e.d = at!.d; lay(); facts(e); for (const q of all) if (q.no) put(q, 'pic', sketch(c!, q.o.v, c!.set(at!.d, q.o.v), at!.d)); stop(e); say(); work(); };
  /** An option that the player has named, in the find box: it is taken, as one step of Undo. False: it cannot be taken or the motor has it already, and then the list stands open at it. */
  const take = (key: string, v: string) => { open(key, v, true); const e = c && c.key === key ? entry(v) : null; if (!e || e.no || e === now() || board(e)) { if (hooks.opened) setTimeout(hooks.opened, 300); return false; } use(e); return true; };
  return { open, take, /** The option whose trial a press beside the list has just ended. */ dropped: () => { const l = lost; lost = null; return l && performance.now() - l.at < 2500 ? l : null; }, leave, rest: () => rest(), get key() { return c?.key ?? ''; }, get trying() { return tried?.o.name ?? ''; }, get busy() { return all.some((e) => !e.no && (!e.plan || (!!at?.order && !e.lines))); } };
}
