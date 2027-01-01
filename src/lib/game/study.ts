// Design studies: one size from here to there, two sizes against each other, the options of a list, and what moves a result. Every step is a motor of its own that is fired and checked with the
// functions of the bench (factsOf, review, usualCheck, planOf), so a step says what the bench would say of that motor. No sum is made here a second time, and no page is in here.
//
//   knobsOf(d, …), listsOf(d, …)      what can be varied on this motor
//   valuesOf(knob, from, to, n)       the values of a size, on its own steps; throughNow makes the present motor one of them
//   spotsOf(ask)                      the motors of a study, the coarse picture first and then finer
//   checkAt(ask, spot), planAt(…)     one motor of it: fired and checked, and then its batch planned, which takes twice as long
//   failsOf, runsOf, edgeOf, sayOne   where a line is missed along a size, and in words
//   filled, contourOf                 the grid of a map while it still has holes, and the lines through it
//   barsOf                            the bars of what moves a result
import { CHOICES, PART_NAMES, atSize, changesOf, choiceOf, offered, sizesOf, type Part } from './options.ts';
import { followed } from './handnozzle.ts';
import { SANDBOX, boltRoom, burnBackOf, getField, setBolts, setField, sizeThroat, CONTRACT, weakJet, type Check, type Order } from './contract.ts';
import { withMixes, type OwnMix } from './ownmix.ts';
import { orderOf, type Ask as Asked } from './helper.ts';
import { addedIn, choicesOf as makesOf, oneIn, planOf, pounds, QTY, shareLost, type Terms } from './making.ts';
import { T_REF, fire, propOf, type MotorDesign } from './motor.ts';
import { G0 } from './results.ts';
import { factsOf, linesFor, sizeWall, swap } from './swap.ts';
import { usualCheck } from './usual.ts';
import { DIAMETERS } from './span.ts';
import { bidFrom, worthOf } from './worth.ts';

// ---- what can be varied ----

/** A size that a study can go through. `what`: what Undo and Compare call it. `grid`: the steps in which it is kept. `whole`: a number of things. `day`: it belongs to the day or the batch, and not to the motor. */
export interface Knob { key: string; group: string; label: string; what: string; unit: string; min: number; max: number; now: number; grid: number; whole: boolean; day?: true }
const NAMES: Record<string, string> = { insulation: 'Insulation', endInsulation: 'Insulation at the ends', aftInsulation: 'Insulation at the nozzle end', hotInsulation: 'Insulation where the flame is early', coneDeg: 'Half-angle of the cone', contour: 'Length of the cone ÷ straight 15° cone', grainLength: 'Charge length', 'bolts.n': 'Closure bolts' };
/** The sizes of this motor that its owner may change. `temp`: the days between may be shown, which an order opens with its first firing. `qty`: the batch may be of any size. */
export function knobsOf(d: MotorDesign, sandbox: boolean, o: { temp: boolean; qty?: number } = { temp: sandbox }): Knob[] {
  const out: Knob[] = []; for (const [part, group] of Object.entries(PART_NAMES) as [Part, string][]) {
    for (const f of sizesOf(part, d, sandbox)) if (!f.shut && f.max > f.min) { const whole = !f.unit && f.step >= 1; out.push({ key: f.key, group, label: NAMES[f.key] ?? f.label, what: part === 'insulation' ? `Insulation, ${f.label[0].toLowerCase()}${f.label.slice(1)}` : f.label, unit: f.unit, min: f.min, max: f.max, now: getField(d, f.key), grid: whole ? f.step : (f.grid ?? f.step), whole }); }
    if (part === 'motor' && sandbox) out.push({ key: 'whole', group, label: 'Diameter, whole motor scaled', what: '', unit: 'mm', min: DIAMETERS[0], max: DIAMETERS[1], now: d.caseOd, grid: 1, whole: false });
    if (part === 'bolts' && (d.joint ?? 'flange') === 'flange') { const b = d.bolts ?? SANDBOX.bolts!; out.push({ key: 'bolts.n', group, label: NAMES['bolts.n'], what: 'Bolts', unit: '', min: 4, max: boltRoom(d, b.size), now: b.n, grid: 1, whole: true }); }
  }
  if (o.temp) out.push({ key: 'tempC', group: 'Day and batch', label: 'Temperature of the motor', what: '', unit: '°C', min: -60, max: 80, now: T_REF, grid: 1, whole: false, day: true });
  if (o.qty) out.push({ key: 'qty', group: 'Day and batch', label: 'Motors in the batch', what: '', unit: '', min: QTY.min, max: QTY.max, now: o.qty, grid: 1, whole: true, day: true });
  return out;
}
/** The value that a motor has. The size of a motor that is scaled as a whole is its diameter. */
export const readKnob = (d: MotorDesign, key: string) => (key === 'whole' ? d.caseOd : key === 'bolts.n' ? (d.bolts ?? SANDBOX.bolts!).n : getField(d, key));
const setKnob = (d: MotorDesign, key: string, v: number, sandbox: boolean): MotorDesign => followed(d, key === 'whole' ? atSize(d, v) : key === 'bolts.n' ? setBolts(d, { n: v }) : setField(d, key, v, sandbox)); // a drawn nozzle goes along with the throat and the exit, as on the bench
const onGrid = (v: number, grid: number) => +(Math.round(v / grid) * grid).toFixed(4), held = (v: number, k: Pick<Knob, 'min' | 'max'>) => Math.min(k.max, Math.max(k.min, v));
/** The values from one end to the other in `n` even steps, on the grid of the size and in its range. Two that come out the same are one. */
export function valuesOf(k: Knob, from: number, to: number, n: number): number[] {
  const a = held(Math.min(from, to), k), b = held(Math.max(from, to), k), out = new Set<number>(), m = Math.max(2, Math.round(n)); for (let i = 0; i < m; i++) out.add(onGrid(a + ((b - a) * i) / (m - 1), k.grid)); return [...out].sort((p, q) => p - q);
}
/** The same steps, with the present motor as one of them: the step nearest to it takes its place. So the marker of the bench stands on a motor that was fired. */
export function throughNow(xs: number[], now: number): number[] { if (xs.length < 3 || now <= xs[0] || now >= xs[xs.length - 1] || xs.includes(now)) return xs; let n = 1; for (let i = 1; i < xs.length - 1; i++) if (Math.abs(xs[i] - now) < Math.abs(xs[n] - now)) n = i; return xs.map((x, i) => (i === n ? now : x)); }
/** Where a study starts: a fifth to both sides of the present value, and for a number of things all that there can be, up to 24. */
export function spanFor(k: Knob, share = 0.2): [number, number] {
  if (k.key === 'tempC') return [-40, 60]; if (k.key === 'qty') return [1, Math.max(24, 2 * k.now)]; if (k.whole) { const w = 12 * k.grid; return [held(k.now - w, k), held(k.now + w, k)]; }
  const by = Math.max(share * Math.abs(k.now), 4 * k.grid), a = held(k.now - by, k), b = held(k.now + by, k); return [onGrid(a, k.grid), onGrid(b, k.grid)];
}

/** An option of a list. `no`: why this motor cannot have it. */
export interface Opt { v: string; name: string; group?: string; no: string | null }
/** A list whose options a study can go through. `fair`: what the bench keeps for a fair swap (swap.ts). `make`: a choice of the page Make. */
export interface List { key: string; label: string; group: string; fair?: 'pressure' | 'strength'; make?: true; now: string; options: Opt[] }
export function listsOf(d: MotorDesign, order: Order | null, mixes: OwnMix[] = []): List[] {
  const out: List[] = []; for (const raw of CHOICES) {
    if (raw.shown && !raw.shown(d)) continue; const c = order ? raw : withMixes(raw, mixes, d), group = PART_NAMES[c.part];
    out.push({ key: c.key, group, label: c.label === 'Material' ? `${group}, material` : c.label === 'Shape' ? 'Exit cone, shape' : c.label, now: c.now(d), options: offered(c, d, order ?? undefined).map(({ option: q, no }) => ({ v: q.v, name: q.name, no, ...(q.group ? { group: q.group } : {}) })), ...(c.fit ? { fair: c.fit } : {}) });
  }
  for (const c of makesOf(d, addedIn({ order: order ?? undefined }))) out.push({ key: `make.${c.key}`, group: 'How it is made', label: c.title, make: true, now: String(c.options.find((q) => q.chosen)?.value ?? ''), options: c.options.map((q) => ({ v: String(q.value), name: q.name, no: null })) });
  return out.filter((l) => l.options.filter((q) => !q.no).length > 1);
}

// ---- the question ----

export type Kind = 'one' | 'two' | 'list' | 'move';
/** What stays as it is while a size changes: nothing, the peak pressure (the throat follows), or the strength of the case (the wall follows). In a list anything but `none` is the fair swap of the bench. */
export type Hold = 'none' | 'peak' | 'strength';
export interface Span { key: string; values: number[] }
/** `sandbox`, `order`, `asked`, `terms`: as the bench checks and plans this motor now. `by`: the small step of "What moves it", 0.05 for 5%. */
export interface Ask { kind: Kind; d: MotorDesign; sandbox: boolean; order: Order; asked: Asked | null; terms: Terms; mixes: OwnMix[]; hold: Hold; x?: Span; y?: Span; list?: string; options?: string[]; by?: number; knobs?: Nudge[] }
/** What a row of "What moves it" does to its size. */
export interface Nudge { key: string; less: number | null; more: number | null }
/** One motor of a study. The present one is `{ i: -1, j: 0 }`. `i`: the step of x, the option or the row. `j`: the step of y, or 0 for the smaller and 1 for the larger side. */
export interface Spot { i: number; j: number }
/** A line of the check on one motor. `m`: how far it is met, as a share of the limit. Below 0 it is missed. */
export interface Mark { key: string; is: number; need: number; m: number; pass: boolean; value: string; limit: string }
/** One motor of a study, worked out. `d` null: there is no such motor, and `no` says why. `v`: its results by their key. `said`: what was sized with it. `held`: of a motor that bursts in a firing of the check, the lines whose numbers that cuts short, as of a case that holds. */
export interface Step extends Spot { d: MotorDesign | null; no?: string; v: Record<string, number>; lines: Mark[]; pass: boolean; burst: boolean; broke?: true; held?: Record<string, number>; said?: string; trace?: Trace }
export interface Trace { t: number[]; p: number[]; F: number[] } // s, MPa, kN
export const BASE: Spot = { i: -1, j: 0 };

/** What each size becomes in "What moves it": `by` more and less, at least one step of the size, and the number of things by one. */
export const stepsBy = (knobs: Knob[], by: number): Nudge[] => knobs.filter((k) => k.key !== 'whole' && k.key !== 'qty').map((k) => {
  const w = k.key === 'tempC' ? 400 * by : k.whole ? k.grid : Math.max(k.grid, by * Math.abs(k.now)), at = (v: number) => { const q = onGrid(v, k.grid); return q < k.min - 1e-9 || q > k.max + 1e-9 || q === k.now ? null : q; }; return { key: k.key, less: at(k.now - w), more: at(k.now + w) };
}).filter((p) => p.less !== null || p.more !== null);

interface Made { d: MotorDesign | null; no?: string; said?: string; tempC: number; qty: number }
/** The motor of a spot, as the bench would make it. */
export function motorAt(a: Ask, s: Spot): Made {
  const base: Made = { d: a.d, tempC: T_REF, qty: a.terms.qty }; if (s.i < 0) return base;
  if (a.kind === 'list') {
    const v = a.options![s.i]; if (a.list!.startsWith('make.')) { const o = makesOf(a.d, addedIn(a.sandbox ? {} : { order: a.order })).find((c) => `make.${c.key}` === a.list)!.options.find((q) => String(q.value) === v); return { ...base, d: o?.design ?? null }; }
    const raw = choiceOf(a.list!), c = a.sandbox ? withMixes(raw, a.mixes, a.d) : raw, r = swap(a.d, c, v, a.hold !== 'none'), d = followed(a.d, r.design); /* as the bench takes it */ return { ...base, d, said: [r.said, r.way, d !== r.design ? 'The drawn nozzle goes along.' : ''].filter(Boolean).join(' ') };
  }
  const set: [string, number][] = a.kind === 'move' ? (() => { const k = a.knobs![s.i], v = s.j ? k.more : k.less; return v === null ? [] : [[k.key, v] as [string, number]]; })() : [[a.x!.key, a.x!.values[s.i]], ...(a.kind === 'two' ? [[a.y!.key, a.y!.values[s.j]] as [string, number]] : [])]; if (!set.length) return { ...base, d: null, no: 'This size is at the end of its range.' };
  const put = (order: [string, number][]) => order.reduce((e, [k, v]) => (k === 'tempC' || k === 'qty' ? e : setKnob(e, k, v, a.sandbox)), a.d), sits = (e: MotorDesign) => set.every(([k, v]) => k === 'tempC' || k === 'qty' || Math.abs(readKnob(e, k) - v) < 1e-6), of = (k: string) => set.find((q) => q[0] === k)?.[1];
  let d = put(set); if (!sits(d) && set.length > 1) d = put([...set].reverse()); const day = { tempC: of('tempC') ?? T_REF, qty: of('qty') ?? a.terms.qty }; if (!sits(d)) return { d: null, no: 'The other sizes of this motor leave no room for it.', ...day };
  if (a.hold === 'none' || d === a.d) return { d, ...day }; const was = d; d = a.hold === 'peak' ? followed(d, sizeThroat(d, factsOf(a.d).peak, burnBackOf(d))) : sizeWall(d, factsOf(a.d).hold); if (!sits(d)) return { d: null, no: 'Sized again, it cannot keep this value.', ...day }; const said = changesOf(was, d).map((c) => `${c.what} ${c.bare ?? c.from} to ${c.to}`).join(', '); return { d, said: said && `${said}.`, ...day };
}
/** What can stay the same while these sizes change: a size that is varied cannot also follow. */
export const holdsFor = (keys: string[]): Hold[] => (['none', 'peak', 'strength'] as Hold[]).filter((h) => h === 'none' || !keys.some((k) => k === 'tempC' || k === 'qty' || (h === 'peak' ? k === 'throatD' || k === 'exitD' : k === 'wall')));

// ---- the results ----

/** A result that a study can draw. `lines`: the lines of the check that limit it. `plan`: it needs the plan of the batch. `about`: the day on which it is read, for its full name. `twin`: another result is called nearly the same, so it is never shown without. */
export interface Result { key: string; label: string; unit: string; group: string; k: number; lines: string[]; plan?: true; better?: 'more' | 'less'; about?: string; twin?: true }
/** "Peak thrust at 20 °C" is one number and "Peak thrust on the hottest day" another: the name with its day, for every place that has no heading over it. */
export const fullName = (r: Pick<Result, 'label' | 'about'>) => (r.about ? `${r.label} ${r.about}` : r.label);
/** The name under a heading that says the day. */
export const shortName = (r: Pick<Result, 'label' | 'about' | 'twin'>) => (r.twin ? fullName(r) : r.label);
/** What stands over the results of the firing and of the batch. A temperature or a batch that is varied is not named by one value. */
export const headsOf = (varied: string[], qty: number) => ({ fire: varied.includes('tempC') ? 'Firing at each temperature' : 'Firing at 20 °C', batch: varied.includes('qty') ? 'Batch of each size' : `Batch of ${qty}` });
/** The lines whose value is a result already, and the unit of the others. */
const SAME: Record<string, string> = { length: 'length', burnMin: 'time', burnMax: 'time', range: 'peak', area: 'even' }, UNIT: Record<string, string> = { impulse: 'kN·s', heat: '°C', ring: '°C', skin: '°C', tail: 'mm', ash: '%', wear: '%', thrust: 'kN' }, NOTE: Record<string, string> = { impulse: 'on its worst day', nozzle: 'on the coldest day', port: 'at ignition', ...Object.fromEntries(['thrust', 'heat', 'ring', 'skin', 'burst', 'closure', 'hotwall'].map((k) => [k, 'on the hottest day'])), ...Object.fromEntries(['boost', 'sustain', 'wear', 'steady'].map((k) => [k, 'at 20 °C'])) }, TWINS = ['impulse', 'thrust'];
const PLACES: Record<string, number> = { impulse: 1, heat: 0, ring: 0, skin: 0, tail: 0, ash: 1, wear: 1, thrust: 1, steady: 1 };
/** Places after the point for results that go from a motor for a bench to one of ten tonnes: three or four digits that count. `d`: the present motor. */
export function placesFor(d: MotorDesign): Record<string, number> { const f = factsOf(d), at = (v: number, digits: number) => (v > 0 ? Math.max(0, Math.min(3, digits - 1 - Math.floor(Math.log10(v)))) : 2); return { thrust: at(f.thrust, 4), mean: at(f.mean, 4), total: at(f.impulse, 3), mass: at(f.mass, 4), prop: at(f.prop, 4) }; }
/** The results of a study of this motor. `checks`: its lines, as the bench checks them now. `places`: those of placesFor. `varied`: the keys of what the study varies. */
export function resultsFor(a: Pick<Ask, 'sandbox' | 'terms'>, checks: Pick<Check, 'key' | 'label' | 'better'>[], places: Record<string, number> = {}, varied: string[] = []): Result[] {
  const has = new Set(checks.map((c) => c.key)), of = (key: string) => Object.entries(SAME).filter(([l, k]) => k === key && has.has(l)).map(([l]) => l), { fire: F, batch: B } = headsOf(varied, a.terms.qty), day = varied.includes('tempC') ? 'at each temperature' : 'at 20 °C';
  const r = (group: string, key: string, label: string, unit: string, k: number, better?: Result['better'], plan?: true): Result => ({ key, label, ...(group === F && key !== 'even' ? { about: day } : {}), unit, group, k: places[key] ?? k, lines: of(key), ...(better ? { better } : {}), ...(plan ? { plan } : {}) });
  return [
    r(F, 'peak', 'Peak pressure', 'MPa', 2), r(F, 'thrust', 'Peak thrust', 'kN', 2), r(F, 'mean', 'Mean thrust', 'kN', 2), r(F, 'total', 'Impulse', 'kN·s', 1, 'more'), r(F, 'time', 'Action time', 's', 2), r(F, 'isp', 'Specific impulse', 's', 1, 'more'), r(F, 'even', 'Burning area, max ÷ min', '', 2, 'less'),
    ...checks.filter((c) => !(c.key in SAME)).map((c): Result => ({ key: `c.${c.key}`, label: c.label, ...(NOTE[c.key] ? { about: NOTE[c.key] } : {}), ...(TWINS.includes(c.key) ? { twin: true as const } : {}), unit: UNIT[c.key] ?? '', group: 'Lines of the check', k: PLACES[c.key] ?? 2, lines: [c.key], better: c.better })),
    r('Motor', 'mass', 'Mass', 'kg', 2, 'less'), r('Motor', 'prop', 'Propellant', 'kg', 2), r('Motor', 'share', 'Propellant ÷ mass', '%', 1, 'more'), r('Motor', 'length', 'Length', 'mm', 0),
    r(B, 'cost', 'Cost of one motor', '£', 0, 'less', true), r(B, 'days', 'Days', '', 0, 'less', true), r(B, 'lost', 'Motors lost', '%', 1, 'less', true), ...(a.sandbox ? [] : [r(B, 'points', 'Points on paper', '', 1, 'more', true)]),
  ];
}
/** The first ticks of a study: what an engineer looks at first. */
export const FIRST_TICKS = ['peak', 'total', 'c.burst', 'c.heat', 'mass', 'cost'];
/** A result as it is read. The motors lost are a share, and small shares read better as one in so many. */
export function say(r: Pick<Result, 'key' | 'unit' | 'k'>, v: number | undefined, unit = true): string {
  if (v === undefined || Number.isNaN(v)) return '–'; if (v === Infinity) return r.key === 'c.port' ? 'no port' : '∞'; if (r.key === 'cost') return pounds(v); if (r.key === 'lost') return v > 0 ? `${v.toFixed(v < 9.95 ? 1 : 0)}%${unit ? `, ${oneIn(v / 100)}` : ''}` : unit ? 'none in 2,500' : '0%';
  const s = Math.abs(v) >= 1e4 ? v.toLocaleString('en-GB', { minimumFractionDigits: r.k, maximumFractionDigits: r.k }) : v.toFixed(r.k), n = Number(s) === 0 ? s.replace('-', '') : s.replace('-', '−'); return !unit || !r.unit ? n : r.unit === '%' ? `${n}%` : `${n} ${r.unit}`;
}

const marked = (c: Check, d: MotorDesign): Mark => { const n = Math.abs(c.need) || 1, low = c.key === 'range' ? propOf(d).range[0] : null, m = !Number.isFinite(c.is) ? (c.pass ? 9 : -9) : Math.max(-9, Math.min(9, low !== null ? Math.min(c.need - c.is, c.is - low) / n : (c.better === 'more' ? c.is - c.need : c.need - c.is) / n)); return { key: c.key, is: c.is, need: c.need, m: c.pass ? Math.max(0, m) : Math.min(-1e-9, m), pass: c.pass, value: c.value, limit: c.limit }; };
/** The lines of the check as the bench has them: those of the order, or in the sandbox the usual ones, or what the design helper was asked for. */
export const checksOf = (a: Pick<Ask, 'sandbox' | 'order' | 'asked'>, d: MotorDesign): { checks: Check[]; pass: boolean; burst: boolean; broke: boolean } => { const broke = (r: { hot: { burst?: unknown }; cold: { burst?: unknown }; nominal: { burst?: unknown } }) => !!(r.hot.burst || r.cold.burst || r.nominal.burst); if (!a.sandbox) { const r = linesFor(d, a.order); return { checks: r.checks, pass: r.pass, burst: !!r.nominal.burst, broke: broke(r) }; } const u = usualCheck(d, burnBackOf(d), a.asked); return { checks: u.checks, pass: u.pass, burst: !!u.review.nominal.burst, broke: broke(u.review) }; };

/** Two lines are read from the hot and the cold firing up to a burst: the impulse, and the exit pressure at its lowest. All the others look at a case that holds. These two as if it had held. */
function heldOf(a: Pick<Ask, 'sandbox' | 'order' | 'asked'>, d: MotorDesign): Record<string, number> { const o = !a.sandbox ? a.order : a.asked ? orderOf(a.asked) : CONTRACT, bb = burnBackOf(d), [hot, cold] = [o.tHot, o.tCold].map((tempC) => fire(d, { tempC, holds: true }, bb)); return { impulse: Math.min(hot.impulse, cold.impulse) / 1e3, nozzle: weakJet(d, cold, bb).ratio }; }
/** The margin of a line as a map draws it. A firing that ends in a burst has little impulse, and between that motor and its neighbour a map would draw a limit that is none. So a motor that bursts in one
    of the firings of the check counts there with the numbers of a case that holds. It misses the line of the burst in any case, so the window of motors that pass stays what it is. */
export function drawnMargin(s: Step, key: string): number | undefined { const l = s.lines.find((q) => q.key === key); if (!l) return undefined; const v = s.held?.[key]; return v !== undefined && Number.isFinite(v) ? ((l.limit.startsWith('≥') ? 1 : -1) * (v - l.need)) / (Math.abs(l.need) || 1) : l.m; }

/** One motor of a study: fired at 20 °C, or at the temperature that is varied, and checked. */
export function checkAt(a: Ask, s: Spot, trace = a.kind !== 'two'): Step {
  const { d, no, said, tempC } = motorAt(a, s); if (!d) return { ...s, d: null, ...(no ? { no } : {}), v: {}, lines: [], pass: false, burst: false };
  const f = factsOf(d, 96, tempC), { checks, pass, burst, broke } = checksOf(a, d), lines = checks.map((c) => marked(c, d)), v: Record<string, number> = { peak: f.peak, thrust: f.thrust, mean: f.mean, total: f.impulse, time: f.time, isp: (1e3 * f.impulse) / f.prop / G0, even: f.f.areaRatio, mass: f.mass, prop: f.prop, share: (100 * f.prop) / f.mass, length: f.length };
  for (const l of lines) if (!(l.key in SAME)) v[`c.${l.key}`] = l.is; return { ...s, d, v, lines, pass, burst, ...(broke ? { broke: true as const, held: heldOf(a, d) } : {}), ...(said ? { said } : {}), ...(trace ? { trace: traceOf(f.f.frames) } : {}) };
}
const traceOf = (a: { t: number; pHead: number; F: number }[]): Trace => ({ t: a.map((q) => q.t), p: a.map((q) => q.pHead), F: a.map((q) => q.F / 1e3) });
/** What the batch of a motor comes to. Points only for a motor that meets every line: before that there is no bid. */
export function planAt(a: Ask, s: Spot, made: Pick<Step, 'd' | 'pass'>): Record<string, number> {
  if (!made.d) return {}; const p = planOf(made.d, burnBackOf(made.d), a.kind !== 'list' && a.kind !== 'move' && s.i >= 0 ? { ...a.terms, qty: motorAtQty(a, s) } : a.terms); return { cost: p.cost, days: p.days, lost: 100 * shareLost(p), ...(a.sandbox ? {} : { points: made.pass ? worthOf(a.order, bidFrom(factsOf(made.d).mass, p)) : NaN }) };
}
const motorAtQty = (a: Ask, s: Spot) => (a.x?.key === 'qty' ? a.x.values[s.i] : a.y?.key === 'qty' ? a.y.values[s.j] : a.terms.qty);

// ---- the order in which they are worked out ----

/** The indices of `n` steps at a stride: every `s`th one, and always the last. */
const every = (n: number, s: number) => { const out: number[] = []; for (let i = 0; i < n; i += s) out.push(i); if (out[out.length - 1] !== n - 1) out.push(n - 1); return out; };
const strides = (n: number) => { const out: number[] = []; let s = 1; while (s * 4 < n - 1) s *= 2; for (; s >= 1; s /= 2) out.push(s); return out; };
/** All motors of a study in the order in which they are fired: the present one, then the coarse picture, then what lies between. */
export function spotsOf(a: Ask): Spot[] {
  if (a.kind === 'list') return [BASE, ...a.options!.map((_, i) => ({ i, j: 0 }))]; if (a.kind === 'move') return [BASE, ...a.knobs!.flatMap((k, i) => [...(k.less === null ? [] : [{ i, j: 0 }]), ...(k.more === null ? [] : [{ i, j: 1 }])])];
  const nx = a.x!.values.length, ny = a.kind === 'two' ? a.y!.values.length : 1, out: Spot[] = [BASE], had = new Set<number>(); for (const s of strides(Math.max(nx, ny))) for (const j of ny > 1 ? every(ny, s) : [0]) for (const i of every(nx, s)) { const k = j * nx + i; if (!had.has(k)) { had.add(k); out.push({ i, j }); } } return out;
}

// ---- along one size ----

/** The stretches of an axis on which a line is missed. Between a step that meets it and one that misses it the edge is where a straight line between the two crosses the limit. */
export function failsOf(xs: number[], m: Margin[]): [number, number][] {
  const at = xs.map((x, i) => ({ x, m: m[i] })).filter((q): q is { x: number; m: number | null } => q.m !== undefined), out: [number, number][] = [];
  at.forEach((q, i) => { if (q.m === null) return; const p = i && at[i - 1].m !== null ? (at[i - 1] as { x: number; m: number }) : null, here = { x: q.x, m: q.m }; if (q.m < 0) { if (p && p.m < 0) out[out.length - 1][1] = q.x; else out.push([p ? edgeOf(p, here) : q.x, q.x]); } else if (p && p.m < 0) out[out.length - 1][1] = edgeOf(p, here); }); return out;
}
/** What a line says of a step: how far it is met, below 0 if it is missed. null: there is no such motor, so no line is met or missed there. undefined: it is not worked out yet. */
export type Margin = number | null | undefined;
/** Where no motor can be built: from the last step that can be built to the next one, because nothing is known between the two. A number of things has nothing between two steps, so there it is half a step to both sides. */
export function gapsOf(xs: number[], m: Margin[], whole = false): [number, number][] {
  const out: [number, number][] = [], to = (i: number, by: number) => (xs[i + by] === undefined ? xs[i] : whole ? (xs[i] + xs[i + by]) / 2 : m[i + by] === undefined ? xs[i] : xs[i + by]);
  xs.forEach((_, i) => { if (m[i] !== null) return; if (i && m[i - 1] === null) out[out.length - 1][1] = to(i, 1); else out.push([to(i, -1), to(i, 1)]); }); return out;
}
/** The margins of all lines or of one over the steps. */
export const marginsOf = (steps: (Step | undefined)[], key?: string): Margin[] => steps.map((s) => (!s ? undefined : !s.d ? null : key === undefined ? Math.min(...s.lines.map((l) => l.m)) : s.lines.find((l) => l.key === key)?.m));
/** The steps that cannot be built, in words: "60 to 64 mm". Empty if there are none. */
export const goneOf = (k: Pick<Knob, 'unit'>, xs: number[], steps: (Step | undefined)[]) => and(runsOf(xs, steps.map((s) => (s ? !s.d : undefined))).map(([a, b]) => (a === b ? withUnit(a, k.unit) : `${num(a)} to ${withUnit(b, k.unit)}`)));
export const edgeOf = (p: { x: number; m: number }, q: { x: number; m: number }) => p.x + ((q.x - p.x) * Math.min(9, Math.abs(p.m))) / (Math.min(9, Math.abs(p.m)) + Math.min(9, Math.abs(q.m)) || 1);
/** The runs of steps that meet every line: from the first to the last of each. */
export function runsOf(xs: number[], ok: (boolean | undefined)[]): [number, number][] { const out: [number, number][] = []; let on = false; xs.forEach((x, i) => { if (ok[i] === undefined) return; if (ok[i]) { if (on) out[out.length - 1][1] = x; else out.push([x, x]); } on = !!ok[i]; }); return out; }
const num = (v: number) => String(+v.toFixed(4)).replace('-', '−'), and = (all: string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`);
export const withUnit = (v: number, unit: string) => `${num(v)}${unit && unit !== '°' ? ` ${unit}` : unit}`;
/** What a study of one size has found, in a sentence. Only steps that were fired are named, never a place between two. */
export function sayOne(k: Pick<Knob, 'label' | 'unit'>, xs: number[], steps: (Step | undefined)[]): string {
  const made = steps.filter((s): s is Step => !!s?.d), runs = runsOf(xs, steps.map((s) => (s ? s.pass : undefined))), gone = goneOf(k, xs, steps), also = gone && ` ${gone} cannot be built.`; if (!made.length) return 'There is no such motor.'; if (!runs.length) { const n = Math.max(...made.map((s) => s.lines.filter((l) => l.pass).length)); return `No step meets every line. The best of them meets ${n} of ${made[0].lines.length}.${also}`; }
  if (runs.length === 1 && made.every((s) => s.pass)) return `Every step ${gone ? 'that can be built ' : ''}meets every line.${also}`; return `Every line is met ${and(runs.map(([a, b]) => (a === b ? `at ${withUnit(a, k.unit)}` : `from ${num(a)} to ${withUnit(b, k.unit)}`)))}.${also}`;
}
/** What changed in the motor beside what was varied, in words. */
export function alsoOf(a: Ask, s: Step, knobs: Knob[]): string[] {
  if (!s.d || s.d === a.d || a.kind === 'list') return []; const keys = a.kind === 'move' ? (s.i < 0 ? [] : [a.knobs![s.i].key]) : [a.x!.key, ...(a.y ? [a.y.key] : [])]; if (keys.includes('whole')) return ['All sizes are scaled with the diameter'];
  const own = new Set(keys.map((k) => knobs.find((q) => q.key === k)?.what)); return changesOf(a.d, s.d).filter((c) => !own.has(c.what)).map((c) => (c.to ? `${c.what} ${c.bare ?? c.from} to ${c.to}` : c.what));
}

// ---- a map ----

/** A field over the grid of a map, by rows. NaN: there is no such motor, or nothing is known there yet. What is still missing is taken from the coarser grid round it. */
export function filled(nx: number, ny: number, at: (i: number, j: number) => number | undefined): Float64Array {
  const all = strides(Math.max(nx, ny)), out = new Float64Array(nx * ny).fill(NaN); all.forEach((s, n) => {
    const X = every(nx, s), Y = every(ny, s), P = n ? every(nx, all[n - 1]) : null, Q = n ? every(ny, all[n - 1]) : null, near = (list: number[], v: number): [number, number, number] => { let k = 0; while (k < list.length - 2 && list[k + 1] < v) k++; const a = list[k], b = list[Math.min(k + 1, list.length - 1)]; return [a, b, b > a ? (v - a) / (b - a) : 0]; };
    for (const j of Y) for (const i of X) { const v = at(i, j); if (v !== undefined) { out[j * nx + i] = v; continue; } if (!P || !Q || (P.includes(i) && Q.includes(j))) continue; const [a, b, u] = near(P, i), [c, e, w] = near(Q, j); let sum = 0, all_ = 0; for (const [p, q, k] of [[a, c, (1 - u) * (1 - w)], [b, c, u * (1 - w)], [a, e, (1 - u) * w], [b, e, u * w]] as const) { const z = out[q * nx + p]; if (k > 0 && !Number.isNaN(z)) { sum += k * z; all_ += k; } } if (all_ > 0) out[j * nx + i] = sum / all_; }
  }); return out;
}
/** The least and the most of a field, without what is not known. */
export const reachOf = (f: ArrayLike<number>): [number, number] => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < f.length; i++) { const v = f[i]; if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } } return [lo, hi]; };
/** Lines of one value through a field on a grid (marching squares). Each is a chain of points on the axes, with the higher side on its left when the second axis points up. */
export function contourOf(xs: ArrayLike<number>, ys: ArrayLike<number>, f: ArrayLike<number>, level: number): [number, number][][] {
  const nx = xs.length, ny = ys.length, next = new Map<string, { to: string; a: [number, number]; b: [number, number] }[]>(), v = (i: number, j: number) => { const q = f[j * nx + i]; return q === level ? q + 1e-12 * (Math.abs(q) || 1) : q; };
  const cut = (i: number, j: number, k: number, l: number): [string, [number, number]] => { const [a, b, c, e] = j * nx + i < l * nx + k ? [i, j, k, l] : [k, l, i, j], p = v(a, b), q = v(c, e), t = (level - p) / (q - p); return [`${a} ${b} ${c} ${e}`, [xs[a] + t * (xs[c] - xs[a]), ys[b] + t * (ys[e] - ys[b])]]; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c: [number, number][] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], z = c.map(([p, q]) => v(p, q)); if (z.some((q) => !Number.isFinite(q))) continue; const up = z.map((q) => q > level), ends: { in: boolean; k: string; p: [number, number] }[] = [];
    for (let e = 0; e < 4; e++) { const g = (e + 1) % 4; if (up[e] !== up[g]) { const [k, p] = cut(c[e][0], c[e][1], c[g][0], c[g][1]); ends.push({ in: up[e], k, p }); } } // round the cell against the clock. in: here the line comes in, with the higher corner behind it, so that this corner is on its left
    if (!ends.length) continue; const add = (a: typeof ends[0], b: typeof ends[0]) => { const s = next.get(a.k); const q = { to: b.k, a: a.p, b: b.p }; if (s) s.push(q); else next.set(a.k, [q]); };
    if (ends.length === 2) { const a = ends.find((q) => !q.in)!, b = ends.find((q) => q.in)!; add(b, a); } else { const mid = (z[0] + z[1] + z[2] + z[3]) / 4 > level; for (let e = 0; e < 4; e++) if (ends[e].in) add(ends[e], ends[(e + (mid ? 1 : 3)) % 4]); } // a saddle: the middle of the cell says which corners belong together
  }
  const out: [number, number][][] = [], starts = new Set(next.keys()); for (const s of next.values()) for (const q of s) starts.delete(q.to);
  const walk = (k: string) => { let list = next.get(k); if (!list?.length) return; const line: [number, number][] = [list[0].a]; let at = k; while ((list = next.get(at)) && list.length) { const q = list.shift()!; line.push(q.b); at = q.to; } out.push(line); };
  for (const k of starts) while (next.get(k)?.length) walk(k); for (const k of next.keys()) while (next.get(k)?.length) walk(k); return out;
}
/** A number of things has no value between two. Such an axis is drawn as blocks: every value from half a step before to half a step behind it. */
export function blocky(xs: number[], whole: boolean): { at: number[]; of: number[] } { if (!whole || xs.length < 2) return { at: xs, of: xs.map((_, i) => i) }; const at: number[] = [], of: number[] = []; xs.forEach((x, i) => { const a = i ? (xs[i - 1] + x) / 2 : x - (xs[1] - x) / 2, b = i < xs.length - 1 ? (x + xs[i + 1]) / 2 : x + (x - xs[i - 1]) / 2; at.push(a, b); of.push(i, i); }); return { at, of }; }
/** What a map has found, in a sentence. */
export function sayTwo(steps: Step[]): string {
  const all = steps.filter((s) => s.i >= 0), made = all.filter((s) => s.d), ok = made.filter((s) => s.pass).length, gone = all.length - made.length, also = gone ? ` ${gone} more cannot be built.` : ''; if (!made.length) return 'There is no such motor.'; if (ok) return `${ok} of ${made.length} motors meet every line.${also}`;
  const n = Math.max(...made.map((s) => s.lines.filter((l) => l.pass).length)); return `None of ${made.length} motors meets every line. The best of them meets ${n} of ${made[0].lines.length}.${also}`;
}
/** Why no motor of a study has this result, in a sentence. Points are given only to a motor that meets every line. */
export const noneHas = (r: Pick<Result, 'key' | 'label' | 'about'>, what: string) => (r.key === 'points' ? `No ${what} meets every line, so none has points on paper.` : `No ${what} has a number for ${lower(fullName(r))}.`);
/** The step that is best in one result among those that meet every line. */
export function bestOf(steps: Step[], r: Result): Step | null { if (!r.better) return null; let out: Step | null = null; for (const s of steps) { const v = s.v[r.key]; if (!s.pass || !Number.isFinite(v)) continue; if (!out || (r.better === 'more' ? v > out.v[r.key] : v < out.v[r.key])) out = s; } return out; }

// ---- what moves a result ----

/** A bar: what a step down and a step up do to a result. `less` and `more`: the changes, NaN if there is no such motor. `per`: the change in % for 1% of the size, NaN for a number of things. */
export interface Bar { i: number; key: string; label: string; unit: string; now: number; from: number | null; to: number | null; less: number; more: number; size: number; per: number }
/** Sorted by the larger of the two changes. */
export function barsOf(a: Ask, knobs: Knob[], steps: Step[], r: Result): Bar[] {
  const base = steps.find((s) => s.i < 0)?.v[r.key], at = new Map(steps.map((s) => [2 * s.i + s.j, s])); if (base === undefined) return []; return a.knobs!.map((p, i): Bar => {
    const k = knobs.find((q) => q.key === p.key)!, v = (j: number) => { const s = at.get(2 * i + j), x = s?.d ? s.v[r.key] : NaN; return x === undefined ? NaN : x === base ? 0 : x - base; }, less = v(0), more = v(1), span = (p.more ?? k.now) - (p.less ?? k.now), rise = (Number.isFinite(more) ? more : 0) - (Number.isFinite(less) ? less : 0);
    return { i, key: p.key, label: k.label, unit: k.unit, now: k.now, from: p.less, to: p.more, less, more, size: Math.max(Math.abs(less) || 0, Math.abs(more) || 0), per: k.whole || k.key === 'tempC' || !base || !k.now ? NaN : rise / base / (span / k.now) };
  }).sort((p, q) => q.size - p.size || p.i - q.i);
}
/** Lines that a step gains and loses against the present motor. */
export const turnedOf = (base: Step, s: Step) => { const was = new Map(base.lines.map((l) => [l.key, l.pass])); return { breaks: s.lines.filter((l) => !l.pass && was.get(l.key)).map((l) => l.key), meets: s.lines.filter((l) => l.pass && was.get(l.key) === false).map((l) => l.key) }; };

// ---- a few motors at a time, for a worker ----

/** `n`: the number of the study, so that an answer to an older one is known. `ask` comes once for each study and worker. `plan`: the batches of motors that were checked before. */
export interface Job { n: number; ask?: Ask; check: Spot[]; plan: { s: Spot; d: MotorDesign; pass: boolean }[]; trace?: boolean }
export interface Answer { n: number; steps: Step[]; plans: { s: Spot; v: Record<string, number> }[] }
let known: { n: number; ask: Ask } | null = null;
export function answer(q: Job): Answer { if (q.ask) known = { n: q.n, ask: q.ask }; const a = known!.ask; return { n: q.n, steps: q.check.map((s) => checkAt(a, s, q.trace)), plans: q.plan.map(({ s, d, pass }) => ({ s, v: planAt(a, s, { d, pass }) })) }; }

// ---- the table that a player can save ----

const units = (label: string, unit: string) => (unit ? `${label} (${unit})` : label), lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
/** Every motor of a study on a line, with the unit of each column in its head: what was varied, the results, whether each line is met, and what else changed. The present motor comes first. `names`: the options of a list. */
export function tableOf(a: Ask, knobs: Knob[], results: Result[], labels: Record<string, string>, base: Step | null, steps: Step[], names: string[] = []): { head: string[]; rows: (string | number)[][] } {
  const k = (key: string) => knobs.find((q) => q.key === key)!, varied = a.kind === 'list' ? ['option'] : a.kind === 'move' ? ['size', 'changed to', 'unit'] : [a.x!, ...(a.y ? [a.y] : [])].map((s) => units(k(s.key).label, k(s.key).unit)), n = (v: number | undefined) => (v === undefined || !Number.isFinite(v) ? '' : +v.toPrecision(8)), keys = Object.keys(labels);
  const first = (s: Step): (string | number)[] => (s.i < 0 ? (a.kind === 'list' ? ['present motor'] : a.kind === 'move' ? ['present motor', '', ''] : [a.x!, ...(a.y ? [a.y] : [])].map((q) => k(q.key).now)) : a.kind === 'list' ? [names[s.i] ?? a.options![s.i]] : a.kind === 'move' ? [k(a.knobs![s.i].key).label, (s.j ? a.knobs![s.i].more : a.knobs![s.i].less) ?? '', k(a.knobs![s.i].key).unit] : [a.x!.values[s.i], ...(a.y ? [a.y.values[s.j]] : [])]);
  const row = (s: Step) => [...first(s), ...results.map((r) => n(s.v[r.key])), ...keys.map((key) => { const l = s.lines.find((q) => q.key === key); return l ? (l.pass ? 1 : 0) : ''; }), s.d ? (s.pass ? 1 : 0) : '', s.d ? (s.i < 0 ? '' : [...(s.said ? [s.said] : []), ...alsoOf(a, s, knobs)].join('. ')) : (s.no ?? 'no such motor')];
  return { head: [...varied, ...results.map((r) => units(lower(fullName(r)), r.unit === '£' ? 'GBP' : r.unit)), ...keys.map((key) => `met: ${lower(labels[key])} (1 is yes)`), 'every line met (1 is yes)', 'what else changed'], rows: [...(base ? [base] : []), ...[...steps].sort((p, q) => p.j - q.j || p.i - q.i)].map(row) };
}
