// The Make page without its page: what its plan is worked out for, the plans of all options in small jobs, the wall that a
// change of route allows, and the words. The page is src/game/makepage.ts; the models are in make.ts, plan.ts and cost.ts.
//
//   t = termsOf(null)                 the order of the contract, or termsOf(12) for a batch of 12 in the sandbox
//   for (const _ of work(d, bb, t))   works out the plan, every option and the wall. Rest between two steps
//   knownPlan(d, t), knownFit(d, t)   what is ready. planOf(d, bb, t) does not wait
import { throughCritical } from '../lbb.ts';
import { hoopLame } from '../pv.ts';
import type { BurnBack } from '../grain.ts';
import { roughly } from './cost.ts';
import { CONTRACT, FIELDS, addedOpen, burnBackOf, caseLimit, degrees, maxExpected, rangeOf, review, setField, type Order } from './contract.ts';
import { caseSends } from './heat.ts';
import { ADDED_NOTE, CHARGE_LOOKS, HIP, KNOCK_MOST, LOOKS, PRINT, PROOFS, ROUTES, UNSEEN, a90, addedFor, basisOf, countsFor, isAdded, isWound, jointEffOf, kicAt, looksFor, madeIn, makeOf, realShare, setMake, usualShape, wallFor, waysOf, whyNot, type Basis, type ChargeLook, type Look, type Make, type RouteKey, linesOf, perLine } from './make.ts';
import { massOf } from './mass.ts';
import { caseRi, endsHold, fire, metalOf, strengths, type Firing, type MotorDesign } from './motor.ts';
import { plan, type Choice, type Plan, type Slot } from './plan.ts';
import { lookSay } from './freemake.ts';
import { CASE_METALS, TOUGH } from './stock.ts';
import type { Floor } from './floor.ts';
import { apart, tens, wholes } from './shown.ts';

// ---- what the plan is for ----

/** `factor`: burst ÷ maximum expected pressure. `impulse`: the least impulse, N·s; the sandbox has none. A case is lost to heat at the limit of its material, as in a delivered batch, not at the lower one that a customer may ask for. `order`: the lines that the wall has to leave as they are; the sandbox has none. `floor`: the machines of the player's workshop; without it the standard shop makes the batch. */
export interface Terms { qty: number; factor: number; cold: number; hot: number; impulse?: number; order?: Order; floor?: Floor }
/** The only place where the Make page reads the order. `qty` null: the contract. A number: a batch of that size in the sandbox. */
/** Are the two routes that add metal offered for this batch? In the sandbox and in a lesson they are; a contract says so itself (addedOpen). */
export const addedIn = (t: Pick<Terms, 'order'>) => !t.order || addedOpen(t.order);
export const termsOf = (qty: number | null, c: Order = CONTRACT, floor?: Floor): Terms => ({ qty: qty ?? c.qty, factor: c.burstFactor, cold: c.tCold, hot: c.tHot, ...(qty === null ? { impulse: c.impulse, order: c } : {}), ...(floor ? { floor } : {}) });
/** The batch of the sandbox. */
export const QTY = { min: 1, max: 2000, start: 120 }, readQty = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(QTY.max, Math.max(QTY.min, Math.round(v))) : QTY.start);

// ---- the plans, each worked out once ----

/** The numbers that need the firing. `most`: the maximum expected pressure, MPa. They stay as they are when only the make changes. */
interface Sound { b: Basis; most: number }
const looks = ({ name: _n, paint: _p, ...d }: MotorDesign) => d, body = (d: MotorDesign) => { const { make: _m, jointEff: _j, ...q } = looks(d); return q; };
/** Keeps the last `most` values that were asked for, so that nothing of the page on the screen can fall out. */
const memo = <T>(most: number) => { const m = new Map<string, T>(); return { get: (k: string) => { const v = m.get(k); if (v !== undefined) { m.delete(k); m.set(k, v); } return v; }, put: (k: string, v: T) => { if (m.size >= most) m.delete(m.keys().next().value!); m.set(k, v); return v; } }; };
const sounds = memo<Sound>(6), plans = memo<Plan>(120), fits = memo<Fit>(20);
/** Where a case of this batch is lost to heat, °C: the limit of its material, or a lower one of the customer. */
const limitFor = (d: MotorDesign, t: Terms) => (t.order ? caseLimit(d, t.order) : metalOf(d).maxT);
const soundKey = (d: MotorDesign, t: Terms) => JSON.stringify([body(d), caseSends(d), t.cold, t.hot, limitFor(d, t)]), planKey = (d: MotorDesign, t: Terms) => JSON.stringify([looks(d), caseSends(d), makeOf(d), { ...t, order: undefined }, limitFor(d, t)]);
const fitKey = (d: MotorDesign, t: Terms) => { const o = t.order; return planKey(d, { ...t, qty: 0 }) + (o ? JSON.stringify([o.areaRatio, o.tCase, o.extra]) : ''); }; // a plan does not need the other lines of the order, but the wall does
export function soundOf(d: MotorDesign, bb: BurnBack, t: Terms): Sound {
  const k = soundKey(d, t), old = sounds.get(k); if (old) return old; const b = basisOf(d, bb, t.cold, t.hot, limitFor(d, t));
  return sounds.put(k, { b, most: maxExpected(d, { peak: b.peak[2] } as Firing).p }); // of the hot firing only its peak is used
}
export const knownPlan = (d: MotorDesign, t: Terms) => plans.get(planKey(d, t)), knownSound = (d: MotorDesign, t: Terms) => sounds.get(soundKey(d, t));
export function planOf(d: MotorDesign, bb: BurnBack, t: Terms): Plan { const k = planKey(d, t), old = plans.get(k); if (old) return old; const s = soundOf(d, bb, t); /* the mass goes with the route: a case without a seam holds more, its closure is made for that, and so it is heavier and dearer */ return plans.put(k, plan(d, madeIn(s.b, t.floor), massOf(d, s.b.charge).parts, t.qty, { impulse: t.impulse })); }

/** What an inspection of the case does, for the way in which the case is made: a weld and a wound case count for less when nobody looks inside them, and a wound case has knocks and no cracks. */
const aboutLook = (route: RouteKey, l: Look, od = 200): string => (route === 'waam' ? (l === 'none' ? `Nothing is looked for. A deposited wall is weld metal, and then counts for ${f2(0.65)} of it.` : l === 'pt' ? `A dye shows flaws that are open to a surface, and no others. The wall still counts for ${f2(0.65)} of the metal.` : LOOKS[l].about)
  : route === 'lpbf' ? (l === 'none' ? `Nothing is looked for. A printed wall then counts for ${f2(PRINT.counts.none)} of the metal, or ${f2(PRINT.counts.hip)} after hot isostatic pressing.` : `Many X-ray pictures make one picture in depth. In a case of ${od} mm it finds 9 in 10 flaws of ${f2(a90('ct', 0, od))} mm, and flat ones from twice that depth. The wall then counts for ${f2(PRINT.counts.ct)}, or ${f2(PRINT.counts.both)} after the pressing.`)
  : route === 'weld' ? LOOKS[l].about : l === 'none' ? (route === 'wound' ? `Nothing is looked for. A knock may hide in the case, so its strength counts for ${f2(UNSEEN)} (game value).` : 'Nothing is looked for.') : l === 'pt' ? 'A dye shows flaws that are open to a surface, and no others.' : route !== 'wound' ? LOOKS[l].about : l === 'rt' ? 'Finds 9 in 10 of the cases that lost a quarter of their strength to a knock (game value).' : l === 'ut' ? 'Finds 9 in 10 of the cases that lost a tenth of their strength to a knock (game value).' : LOOKS[l].about);
/**
 * What an inspection of a wound case can save here, beside its options. With the burst factors that orders ask for, the largest knock of the game leaves enough strength, so every inspection shows the
 * same losses; the page says why, and from which factor down it pays. Empty for a case that is not wound, or while its firing is not worked out yet.
 */
export function sayKnock(d: MotorDesign, t: Terms): string {
  const s = isWound(d) ? knownSound(d, t) : undefined; if (!s) return ''; const q = strengths(d), none = makeOf(d).look === 'none', has = Math.min(q.case, q.dome) / d.jointEff / s.most /* a sound case: the allowance for what nobody has seen is on paper only */, left = has * (1 - KNOCK_MOST), down = (v: number) => f2(Math.floor(100 * v + 1e-9) / 100), most = Math.round(100 * KNOCK_MOST), p = knownPlan(d, t), gone = p?.risk.by.flaw ?? 0;
  const start = `A knock takes at most ${most}% of the strength of a wound case. ${none ? 'A sound one of this wall' : 'This one'} holds ${down(has)} × the maximum expected pressure, so the largest knock leaves ${down(left)} ×.`;
  if (left >= 1 && !gone) return `${start} It holds all the same, so an inspection saves no motor here. What it saves is wall: ${none ? `without one the strength counts for only ${f2(UNSEEN)} (a game value), and the wall has to make up for that` : `without it the strength would count for only ${f2(UNSEEN)} (a game value), and the wall would have to be thicker`}.`;
  return `${start} So a large knock can burst it${gone ? `, and ${oneIn(gone, p!.risk.n)} is lost to that` : ''}. ${makeOf(d).look === 'none' ? 'An inspection finds most of them before the firing. So does more wall, which needs no inspection.' : 'The inspection finds most of them before the firing.'}`;
}

export interface Choosing { key: Choice; title: string; options: Item[] }
/** `note`: small print under an option, for one that is about printed or deposited metal. `value` false: a printed case without hot isostatic pressing. */
export interface Item { value: Make[Choice] | false; name: string; about: string; page: string; chosen: boolean; design: MotorDesign; note?: string }
/**
 * The choices with the options that this motor has, and the design that each option gives: four of them, and a fifth for a printed case. `added`: the two routes that add metal are offered (addedIn).
 * A route that is on the motor already stays in the list, whatever the order says.
 */
export function choicesOf(d: MotorDesign, added: boolean): Choosing[] {
  const now = makeOf(d), of = <T extends Make[Choice]>(key: Choice, title: string, values: T[], words: (v: T) => { name: string; about: string; page: string; note?: string }): Choosing => ({ key, title, options: values.map((value) => { const { name, about, page, note } = words(value), chosen = now[key] === value; return { value, name, about, page, chosen, design: chosen ? d : setMake(d, { [key]: value }), ...(note ? { note } : {}) }; }) });
  const ways = waysOf(d, added), press: Choosing = { key: 'hip', title: 'Treatment of the printed case', options: [false, true].map((value) => { const chosen = !!now.hip === value; return { value, name: value ? HIP.name : HIP.short, about: value ? HIP.about : HIP.none, page: HIP.page, chosen, design: chosen ? d : setMake(d, { hip: value || undefined }), ...(value ? { note: ADDED_NOTE } : {}) }; }) };
  return [of('route', 'Route of the case', ways.includes(now.route) ? ways : [...ways, now.route], (v) => ({ ...ROUTES[v], ...(isAdded(v) ? { note: ADDED_NOTE } : {}) })), of('look', 'Inspection of the case', looksFor(now.route), (v) => ({ ...LOOKS[v], about: aboutLook(now.route, v, d.caseOd), ...(v === 'ct' ? { note: ADDED_NOTE } : {}) })), ...(now.route === 'lpbf' ? [press] : []),
    of('proof', 'Proof test', [...new Set([...PROOFS.map((p) => p.factor), now.proof])].sort((x, y) => x - y), (v) => PROOFS.find((p) => p.factor === v) ?? { ...PROOFS[1], name: `${v.toFixed(2)} × the hottest peak` }), of('charge', 'Inspection of the charge', Object.keys(CHARGE_LOOKS) as ChargeLook[], (v) => ({ ...CHARGE_LOOKS[v], about: lookSay(d, v) ?? CHARGE_LOOKS[v].about }))];
}
/** Work out what the page shows, the present plan first. Each step takes some 10 to 40 ms. It skips what is known already. */
export function* work(d: MotorDesign, bb: BurnBack, t: Terms): Generator<'plan' | 'option' | 'fit' | 'rest'> {
  if (!knownPlan(d, t)) { if (!knownSound(d, t)) { soundOf(d, bb, t); yield 'rest'; } planOf(d, bb, t); yield 'plan'; }
  for (const c of choicesOf(d, addedIn(t))) for (const o of c.options) if (!knownPlan(o.design, t)) { planOf(o.design, bb, t); yield 'option'; }
  if (!knownFit(d, t)) { const s = fitSteps(d, bb, t); while (!s.next().done) yield 'rest'; yield 'fit'; }
}

// ---- the wall after a change of route or inspection ----

/**
 * `factor`: burst ÷ maximum expected pressure now, and `after` with the wall of `design`. `weak` is what holds least now: another wall does not help a closure. `end`: the range of the wall is too small.
 * `stop`: the wall that the tube alone would take, and what that wall would spoil: lines that this motor meets now. The fit stays on this side of it.
 */
export interface Fit { from: number; to: number; factor: number; after: number; closure: number; weak: 'tube' | 'dome' | 'closure' | 'front'; end: boolean; stop: { at: number; lines: string[] } | null; design: MotorDesign }
const shell = (d: MotorDesign) => { const s = strengths(d); return Math.min(s.case, s.dome); };
export const knownFit = (d: MotorDesign, t: Terms) => fits.get(fitKey(d, t));
/** What a design meets: the lines of the order, or in the sandbox the burst factor alone. `p`: its maximum expected pressure. */
const meets = (d: MotorDesign, p: number, t: Terms): string[] => (t.order ? review(d, burnBackOf(d), t.order).checks.filter((c) => c.pass).map((c) => c.label) : Math.min(shell(d), endsHold(d)) >= t.factor * p ? ['Strength against bursting'] : []);
/**
 * The thinnest wall, in steps of 0.05 mm, with which the tube and the domes have the burst factor. Another wall changes the charge a little, and with it the pressure, so it is worked out again until it fits.
 * It also moves everything else: a thinner wall gives the closure a larger area to hold and the heat less metal, and a thicker one leaves less room for the charge. So the fit goes only as far as every line that is met stays met.
 */
export function* fitSteps(d: MotorDesign, bb: BurnBack, t: Terms): Generator<void, Fit> {
  const f = FIELDS.find((q) => q.key === 'wall')!, [lo, hi] = rangeOf(f, d), s0 = strengths(d), p0 = soundOf(d, bb, t).most, need = (p: number) => { let w = Math.min(hi, Math.max(lo, wallFor(d, t.factor, p))); while (w < hi && shell({ ...d, wall: w }) < t.factor * p) w = +(w + f.step).toFixed(2); return w; };
  let e = d, p = p0, w = need(p0);
  for (let i = 0; i < 6 && w !== e.wall; i++) { e = setField(d, 'wall', w, true); yield; p = maxExpected(e, fire(e, { tempC: t.hot, holds: true }, burnBackOf(e))).p; const n = need(p); if (n < w && i) break; w = n; } // it may swing between two steps: then the thicker one stays
  const end = shell(e) < t.factor * p, most = (q: MotorDesign) => maxExpected(q, fire(q, { tempC: t.hot, holds: true }, burnBackOf(q))).p; let stop: Fit['stop'] = null;
  if (e.wall < d.wall && endsHold(d) < t.factor * p0) { e = d; p = p0; } // a closure that is too weak already holds still less behind a thinner wall, so its bolts come first
  if (e.wall !== d.wall) {
    yield; const now = meets(d, p0, t), spoils = (q: MotorDesign, at: number) => { const m = meets(q, at, t); return now.filter((k) => !m.includes(k)); }; yield; const lines = spoils(e, p);
    if (lines.length) { // the present wall spoils nothing. Halve the way back to it; a thicker wall that cannot go all the way would give nothing, so that one stays as it is
      stop = { at: e.wall, lines }; e = d; p = p0; let bad = stop.at; const steps = () => Math.round((e.wall - bad) / f.step); while (steps() > 1) { yield; const q = setField(d, 'wall', bad + Math.floor(steps() / 2) * f.step, true), at = most(q); if (spoils(q, at).length) bad = q.wall; else { e = q; p = at; } }
    }
  }
  const s = strengths(e), left = (q: typeof s) => Math.min(q.case, q.dome, q.closure, q.front ?? Infinity), least = left(s0); return fits.put(fitKey(d, t), { from: d.wall, to: e.wall, factor: least / p0, after: left(s) / p, closure: s.closure / p, weak: least === s0.closure ? 'closure' : least === s0.front ? 'front' : least === s0.dome && s0.dome < s0.case ? 'dome' : 'tube', end, stop, design: e });
}
const f2 = (v: number) => v.toFixed(2);
/** What the wall has to do with the choice, in one or two sentences. */
export function sayFit(d: MotorDesign, f: Fit, t: Terms): string {
  const m = makeOf(d), share = jointEffOf(d.caseMat ?? 'd6ac', m), counts = m.route === 'waam' ? `A deposited wall is weld metal all through, and counts for ${f2(d.jointEff)} of the strength in the list${m.look === 'none' || m.look === 'pt' ? ', because nobody has looked inside it' : ''} (game value).` : m.route === 'lpbf' ? `A printed wall counts for ${f2(d.jointEff)} of the metal${countsFor(m) < PRINT.counts.both ? ' until more is done to it' : ', with its CT scan and its pressing'} (game value).` : m.route === 'weld' ? `The seam counts for ${f2(d.jointEff)} of the metal${m.look === 'none' || m.look === 'pt' ? ', because nobody has looked inside it' : ''}.` : m.route === 'wound' ? (share < 1 ? `Nobody looks inside this wound case, so its strength counts for ${f2(share)}.` : 'A wound case has no seam.') : `Without a seam the wall counts in full${share < 1 ? `, less what the thick bar loses in the heat treatment: ${f2(share)}` : ''}.`;
  const has = f2(f.factor < t.factor ? Math.floor(100 * f.factor + 1e-9) / 100 : f.factor), now = `The case holds ${has} × the maximum expected pressure`, asks = `${f2(t.factor)} is asked for`; // a factor that falls short is never rounded up to the one that is asked for
  if (f.weak === 'front' && f.factor < t.factor) return `${counts} The front end is the weakest part, at ${has} × the maximum expected pressure. ${asks}, and no wall helps with that: make it thicker in Design, or set its sizes back.`;
  if (f.weak === 'closure' && f.factor < t.factor) return `${counts} The closure is the weakest part, at ${has} × the maximum expected pressure. ${asks}, and no wall helps with that: ${d.joint === 'thread' ? 'lower the pressure' : d.joint === 'pins' ? 'use more or thicker pins' : 'change its bolts'} in Design.`;
  if (f.end) return `${counts} ${now}, and ${asks}. No wall in the range gives that: use a stronger material or lower the pressure.`;
  const spoils = f.stop ? `“${f.stop.lines.join('” and “')}”, which this motor meets now` : '';
  if (f.stop && f.stop.at > f.from) return `${counts} ${now}, and ${asks}. A wall of ${f2(f.stop.at)} mm would hold it, but it would spoil ${spoils}. Make room for that first.`;
  if (f.to === f.from) return `${counts} ${now}, and ${asks}: this wall fits.${f.stop ? ` A thinner one would spoil ${spoils}.` : ''}`;
  return `${counts} ${now}, and ${asks}. ${f.to < f.from ? `A thinner wall would do. It is lighter, but ${isWound(d) ? 'a knock' : 'a flaw'} takes a larger part of it.${f.stop ? ` Thinner than ${f2(f.to)} mm it would spoil ${spoils}.` : ''}` : 'The wall has to be thicker.'}`;
}

// ---- leak or burst ----

/** What becomes of a flaw that breaks through the wall, at the hottest peak: `half`: half the length of the crack that it leaves, mm, and `stable`: the longest that stays as it is. SITE: the page on leak before break. Null for a wound case. */
export function throughCrack(d: MotorDesign, b: Basis, depth: number): { half: number; stable: number; holds: boolean } | null {
  if (isWound(d)) return null; const m = makeOf(d), mat = d.caseMat ?? 'd6ac', k = realShare(mat, m.route), ri = caseRi(d), half = depth / usualShape(m), i = b.peak.indexOf(b.hotPeak), stable = throughCritical(hoopLame(b.hotPeak, ri, ri + d.wall), ri + d.wall / 2, d.wall, kicAt(d, m, b.temps[i]), (k * (d.uts + TOUGH[mat].fty)) / 2).c; return { half, stable, holds: half < stable };
}
/** The idea of leak or burst for this wall, in a sentence or two. Empty when the case is too weak without any flaw. */
export function sayLeak(d: MotorDesign, b: Basis, critical: number | null): string {
  if (critical === null) return 'A wound case has no single crack that grows. Broken fibres take strength away, and no leak warns you first.'; if (critical < TINY) return '';
  const c = throughCrack(d, b, critical)!, deep = `${critical < d.wall ? 'It breaks through as' : 'If one grows through the wall, it is'} a crack ${long(2 * c.half)} long, and the wall holds`;
  return c.holds ? `${deep} up to ${long(2 * c.stable)}: the case leaks before it bursts.` : `${deep} only ${long(2 * c.stable)}: the case bursts, with no leak as a warning.`;
}
const TINY = 0.05, long = (v: number) => `${v.toFixed(v < 9.95 ? 1 : 0)} mm`;

// ---- words ----

/** All that is not delivered or does not work ÷ all motors. */
export const shareLost = (p: Plan) => Math.min(1, p.risk.lost + p.risk.short + p.risk.undelivered);
/** A share as "1 in 58". A sample of `n` motors in which none was lost says no more than "fewer than 3 in n" (95% sure). */
export function oneIn(p: number, n = 2500): string { if (p > 0.995) return 'all of them'; if (p > 0.4) return `${Math.round(100 * p)} in 100`; return p > 0 ? `1 in ${(p > 0.2 ? +(1 / p).toFixed(1) : roughly(1 / p)).toLocaleString('en-GB')}` : `fewer than 1 in ${roughly(n / 3).toLocaleString('en-GB')}`; }
export const percent = (p: number) => (p <= 0 ? '0%' : p < 0.0005 ? 'under 0.1%' : p > 0.995 && p < 1 ? 'over 99%' : `${(100 * p).toFixed(p < 0.0995 ? 1 : 0)}%`);
/** The chance to lose at least one motor of the batch. None lost on paper is not none at all, so then it is a limit. */
export const atLeastOne = (p: Plan) => (shareLost(p) > 0 ? percent(p.any) : `below ${percent(1 - (1 - 3 / p.risk.n) ** lotOf(p.qty))}`);
/** A batch is made in ten lots, one on each line of the works (LINES of make.ts), and `any` of a plan is the chance to lose a motor in one of them: for the whole batch of version 8 it would read 100% for nearly every design. `lotOf`: the motors of a lot. `inALot`: the words for it. */
export const lotOf = (qty: number) => Math.max(1, Math.round(perLine(qty))), inALot = (qty: number) => (qty <= 1 ? 'the one motor' : lotOf(qty) === 1 ? 'any one motor' : `a motor in a lot of ${lotOf(qty)}`), lotsSay = (qty: number) => (lotOf(qty) > 1 ? `A batch of ${qty.toLocaleString('en-GB')} is made in ${linesOf(qty)} lots of ${lotOf(qty)}, one on each line of the works. ` : '');
/** Why that chance is not the share of the motors lost, for the place where both are read. */
export const firstSays = (qty: number) => `${qty > 1 ? 'The first one' : 'It'} is fired near the cold or the hot end of that range, and this chance counts that.`;
/** One scale of words for the chance to lose at least one motor of a batch, the same wherever the page says it: the strip, the foot of the card and Make. GAME: its steps are those at which the page speaks up (risk.ts):
 * from a quarter one lost motor can cost what the contract leaves, and from a half a loss is more likely than not. So "low" never follows a number that was called high. */
export const CHANCE = { some: 0.1, dear: 0.25, even: 0.5 }, chanceWord = (any: number) => (any < CHANCE.some ? 'low' : any < CHANCE.dear ? 'moderate' : any < CHANCE.even ? 'high' : 'very high');
/** The word and the number together: "moderate: 14%". */
export const chanceOf = (p: Plan) => `${chanceWord(p.any)}: ${atLeastOne(p)}`;
export const pounds = (v: number) => `£${(Math.round(v / 10) * 10).toLocaleString('en-GB')}`;
/** A change with its sign. What rounds to nothing is "same". */
export const more = (v: number, to: (v: number) => string) => { const s = to(Math.abs(v)); return /[1-9]/.test(s) ? `${v < 0 ? '−' : '+'}${s}` : 'same'; };
/** Above so many working days, which are two years, a number of days says nothing to a reader: the page speaks of years then, for every route. The plan itself keeps its days. */
export const LONG = 500; const years = (v: number) => { const n = (2 * v) / LONG; return `${n < 10 ? +n.toFixed(1) : Math.round(n)} years`; }, days = (v: number) => (Math.round(v) > LONG ? years(v) : `${Math.round(v)} day${Math.round(v) === 1 ? '' : 's'}`);
export const sayDays = (v: number) => (Math.round(v) > LONG ? `about ${years(v)}` : days(v));
/** What Make says of a plan that is longer than that, and '' of any other. `own`: the reader sets the size of the batch. */
export function sayLong(p: Plan, own: boolean): string {
  if (Math.round(p.days) <= LONG) return ''; const s = p.slots.reduce((a, b) => (b.days > a.days ? b : a)), made = s.key === 'case', tips = [...(made ? ['another route for the case'] : []), ...(own && p.qty > 1 ? ['fewer motors'] : [])];
  return `This batch would take ${sayDays(p.days)}, and no customer waits that long. The longest step is ${made ? 'making the cases' : `“${s.name}”`}, ${sayDays(s.days)}.${tips.length ? ` Try ${tips.join(', or ')}.` : ''}`;
}
export const changeOf = (now: Plan, to: Plan) => ({ cost: more(apart(to.cost, now.cost, tens), pounds), days: more(apart(to.days, now.days, wholes), days), lost: oneIn(shareLost(to), to.risk.n) });
/** The first sentence, for a row with little room. */
export const first = (s: string) => /^.*?[.](?= |$)/.exec(s)?.[0] ?? s;
/** The name of a choice inside a sentence: "X-ray" keeps its capital. */
const low = (s: string) => (/^(X-|CT )/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
/** How a motor is made, in one line. */
export const madeBy = (d: MotorDesign) => { const m = makeOf(d); return `${ROUTES[m.route].name}, ${m.hip ? 'pressed hot (HIP), ' : ''}case ${m.look === 'none' ? 'not inspected' : `inspected by ${low(LOOKS[m.look].name)}`}, ${m.proof ? `proof test ${f2(m.proof)}` : 'no proof test'}`; };
/** Why the routes that add metal are not on the list of this motor, where an order has them: a sentence for each that is missing, for under the routes. */
export const sayAdded = (d: MotorDesign, added: boolean): string[] => (added ? (['lpbf', 'waam'] as const).map((r) => whyNot(d, r)).filter(Boolean) : []);
/** And what to do about it, if neither of them takes the metal of this case: the metals that can be printed or deposited at this diameter. */
export const sayPrints = (d: MotorDesign, added: boolean): string => { const at = (mat: string) => addedFor(mat, d.caseOd).length > 0, all = Object.keys(CASE_METALS).filter(at).map((mat) => CASE_METALS[mat].name.replace(/,.*$/, '').replace(/^(Aluminium|Maraging|Titanium)/, (w) => w.toLowerCase())); return !added || at(d.caseMat ?? 'd6ac') || all.length < 2 ? '' : `To 3D-print this case, choose another metal for it on Design: ${all.slice(0, -1).join(', ')} or ${all[all.length - 1]}.`; };
/** A step of the schedule in words. */
export const sayStep = (s: Slot) => `${s.name}: day ${Math.round(s.start)} to day ${Math.round(s.end)}, ${sayDays(apart(s.end, s.start, wholes))}. ${s.critical ? 'It sets the date: a day more here is a day more for the batch.' : `It can slip ${days(s.slack)} without moving the date.`}`;
export interface CauseRow { key: string; name: string; share: number }
/** What the motors are lost to. The last three rows come only when there is something to say. */
export function causesOf(d: MotorDesign, p: Plan): CauseRow[] {
  const { by, short, undelivered } = p.risk; return [{ key: 'flaw', name: isWound(d) ? 'Damage in the case' : 'A flaw in the case', share: by.flaw }, { key: 'charge', name: 'A fault in the charge', share: by.charge }, { key: 'design', name: 'No fault, but too weak', share: by.design },
    ...(by.heat ? [{ key: 'heat', name: 'No fault, but too little insulation', share: by.heat }] : []), ...(short ? [{ key: 'short', name: 'Too little impulse', share: short }] : []), ...(undelivered ? [{ key: 'undelivered', name: 'No case passed its tests', share: undelivered }] : [])];
}
/** What the drawing of the wall says about the inspection, in a few sentences. */
export function sayWall(d: MotorDesign, p: Plan, b: Basis): string {
  const m = makeOf(d), where = m.route === 'weld' ? 'seam' : 'wall'; if (p.missed === null || p.critical === null) return `Ultrasonic finds 9 of 10 cases that lost a tenth of their strength, and X-ray 9 of 10 that lost a quarter (game values).${m.look === 'none' ? ' Nobody looks here.' : ''}`;
  if (p.critical < TINY) return `This case is too weak for its hottest peak, ${b.hotPeak.toFixed(1)} MPa, even without a flaw. The wall has to come first.`;
  if (p.critical >= d.wall && p.long! < d.wall) return `No flaw of the usual shape that stays inside the wall bursts this case, cold or hot. A long one does, from a depth of ${f2(p.long!)} mm.`;
  if (p.critical >= d.wall) return 'No flaw that stays inside the wall bursts this case, cold or hot.'; const crit = f2(p.critical), least = `A flaw of ${crit} mm or more bursts the case`;
  if (p.leaves !== null && p.leaves <= p.critical) return `A flaw of ${crit} mm bursts the case in its worst firing, but one of more than ${f2(p.leaves)} mm would already fail the proof test (both of the usual shape).`;
  if (m.look === 'none') return `Nobody looks into the ${where}. ${least}, and it goes out unseen.`; if (m.look === 'pt') return `Penetrant shows only what reaches a surface. ${least}, and inside the wall it goes out unseen.`;
  return p.missed > p.critical ? `A flaw between ${crit} and ${f2(p.missed)} mm deep can pass the inspection and still burst the case.` : `${least}. The inspection finds smaller ones, so it is likely to stop such a case.`;
}

/** One line of the full results: see Row in results.ts. */
type AddRow<R> = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[]) => R;
/** The group "Making" of the full results. */
export function makingRows<R>(d: MotorDesign, made: { p: Plan; t: Terms }, row: AddRow<R>): R[] {
  const { p, t } = made, m = makeOf(d), q = ROUTES[m.route], add = (key: string, label: string, value: string, page: string, say: string, how: string[]) => row('Making', key, label, value, page, say, how), whole = (v: number) => `£${Math.round(v).toLocaleString('en-GB')}`, seen = LOOKS[m.look];
  return [
    add('made', 'Made by', q.name, q.page, `${madeBy(d)}. ${q.about}`, [...(isAdded(m.route) ? [ADDED_NOTE] : []), ...(m.route === 'lpbf' ? [m.hip ? `After printing: hot isostatic pressing. ${HIP.about}` : `After printing: stress relief and ageing. ${HIP.none}`] : []), `Inspection of the case: ${low(seen.name)}. ${aboutLook(m.route, m.look, d.caseOd)}`, m.proof ? `Every case is tested with water at ${f2(m.proof)} × the hottest peak before it is filled.` : 'There is no proof test: the first full pressure is the firing.', `Inspection of the charge: ${low(CHARGE_LOOKS[m.charge].name)}. ${lookSay(d, m.charge) ?? CHARGE_LOOKS[m.charge].about}`]),
    ...(t.floor ? [add('shop', 'Made in', 'Your own workshop', 'make/cost', `${t.floor.key.split(',').length === 1 ? 'One machine' : `${t.floor.key.split(',').length} machines`} of your own shop changed the cost, the days and the motors lost below. What a machine changes is a game value.`, ['Contracts, Company, Workshop shows for each machine what it does to this motor.'])] : []),
    add('one', `Cost of one motor, in a batch of ${t.qty}`, pounds(p.cost), 'make/cost', 'With its share of what is paid once, and what has to be done again on average.', [`(${whole(p.bill.once)} paid once + ${t.qty.toLocaleString('en-GB')} × ${whole(p.bill.each)} + ${whole(p.bill.rework)} for work done again) ÷ ${t.qty.toLocaleString('en-GB')} = ${whole(p.cost)}.`, ...p.bill.rows.filter((r) => r.once + r.each >= 0.5).map((r) => `${r.name}: ${r.once >= 0.5 ? `${whole(r.once)} once, and ` : ''}${whole(r.each)} for each motor.`)]),
    add('ready', 'Days for the batch', sayDays(p.days), 'make/cost', 'Working days from the contract to the delivery. Every number of days is a game value.', [`These steps follow each other without a gap, and so set the date: ${p.slots.filter((s) => s.critical).map((s) => `${s.name.toLowerCase()} ${Math.round(s.days)}`).join(', ')}. Each is rounded to a whole day.`]),
    add('gone', 'Motors lost', oneIn(shareLost(p), p.risk.n), 'verify/reliability', `Of ${p.risk.n.toLocaleString('en-GB')} motors that were made and fired on paper, from ${degrees(t.cold).replace(' °C', '')} to ${degrees(t.hot)}. The flaw rates are game values.`, [...causesOf(d, p).map((c) => `${c.name}: ${percent(c.share)}.`), `${lotsSay(t.qty)}The chance to lose ${inALot(t.qty)} is ${atLeastOne(p)}. ${firstSays(t.qty)}`]),
    add('found', 'Smallest flaw found', p.missed === null ? 'No single size' : m.look === 'none' ? 'Not inspected' : m.look === 'pt' ? 'At the surface only' : p.missed >= d.wall ? 'None reliably' : `${f2(p.missed)} mm`, 'make/ndt', p.missed === null ? 'In a wound case an inspection looks for damage over an area, not for a crack of one depth.' : `The depth of a flaw that the chosen inspection finds 9 times out of 10.${m.look !== 'none' && m.look !== 'pt' && p.missed >= d.wall ? ' This wall is thinner than that, so it can miss a flaw of any depth here.' : ''}`,
      [aboutLook(m.route, m.look, d.caseOd)]),
    add('deadly', 'Critical flaw', p.critical === null ? 'No single size' : p.critical < TINY ? 'Too weak without one' : p.critical < d.wall ? `${f2(p.critical)} mm` : p.long! < d.wall ? `Only a long one, ${f2(p.long!)} mm deep` : 'None inside the wall', 'verify/leak-before-break', 'The depth of the smallest flaw that bursts this case in the worst firing, cold or hot.', p.critical === null ? ['Broken fibres take away strength, and there is no crack that grows.'] : ['The flaw has the usual shape for this route. It fails by fracture (Newman and Raju) or when the metal under it gives way (NG-18), whichever comes first.', ...(p.leaves !== null ? [p.leaves >= d.wall ? 'No flaw of the usual shape that stays inside the wall would fail the proof test.' : `A flaw of the usual shape deeper than ${f2(p.leaves)} mm would fail the proof test.`] : [])]),
  ];
}
/** Make in Simple (the switch of Design): of the groups of choices only the one that the motors are mostly lost to stands open, and the cost row by row and the schedule wait behind one key. The page was 4,100 px of
 * everything on a first contract. `worst`: what most motors are lost to (worstOf in score.ts). The group that looks for it, or the route of the case where no inspection deals with it. Every other group keeps its heading
 * with what is chosen, one press away. */
export const SIMPLE_GROUP: Record<string, string> = { flaw: 'look', charge: 'charge', undelivered: 'proof' };
export const openInSimple = (worst: string | null | undefined): string => SIMPLE_GROUP[worst ?? ''] ?? 'route';
/** The words of the key that shows and hides the rest. */
export const ALL_OF_MAKING = { more: 'All of it: the cost row by row, and the schedule', less: 'Less: only the plan and what motors are lost to' };
