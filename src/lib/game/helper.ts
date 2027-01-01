// The design helper: from what a motor should do to a few drafts that do it in different ways. It works like a designer with a table of web, rate and time: the burn time fixes how thick the
// propellant is for each burn rate, the thickness gives the port, the impulse gives the length. Then sizeMotor, which also makes the contracts, sizes throat, cone, wall and liner, and the lines
// of an order (review) say whether the motor does what was asked. The page takes one step after the other in a worker, so the first drafts are there while it still looks for better ones.
// The answers are drafts with some room in them, not the best there is. Every material and price is that of the game.
import { apart, tens, wholes } from './shown.ts';
import { CONTRACT, RING, burnBackOf, degrees, review, type Check, type Extra, type Order } from './contract.ts';
import { smokeOf, jetOf } from './exhaust.ts';
import { QTY, planOf, shareLost, termsOf, type Terms } from './making.ts';
import { LOOK_MOTOR as CASE, P_AMB, grainOd, metalOf, type MotorDesign } from './motor.ts';
import { harder, widerFor, type Aim, type Built, type Guess, type Kind } from './helpdeep.ts';
import { choiceOf, optionOf } from './options.ts';
import { cooledFor, sizeMotor, type Idea } from './orders.ts';
import type { Floor } from './floor.ts';
import { PROPELLANTS } from './stock.ts';
import { factsOf } from './swap.ts';
import { amount } from './span.ts';

export type Want = 'light' | 'cheap' | 'soon' | 'smoke' | 'short' | 'sure';
/** mm, kN·s, s, mm, °C. `longest`: the whole motor, or null. `rest`: the lines of a contract that the form has no field for. */
/** `qty`: how many are made, 12 if it is not said. `floor`: the machines of the player's own workshop, where the sandbox uses them. */
export interface Ask { qty?: number; floor?: Floor; od: number; impulse: number; time: number; longest: number | null; cold: number; hot: number; factor: number; want: Want; rest?: { code: string; tCase: number; /** The limit of the ring at the nozzle end, if the contract has one. */ tRing?: number; area: number; extra: Extra[]; burn?: Burn } }
/** Was this draft asked for with the numbers and the other limits of the contract `code`? Then it may go straight to that contract, and need not pass through the sandbox. */
export const draftFor = (q: Pick<Ask, 'rest'> | null | undefined, code: string): boolean => !!q?.rest && q.rest.code === code;
/** What a contract says about the time, s: from and to, or null. It counts for as long as the form keeps `time`, which is only where the search starts. */
export interface Burn { time: number; from: number | null; to: number | null }
/** Lines of a contract that need more than a plain draft: they are left to the player, and the helper says so. */
const OWN = new Set(['boost', 'sustain', 'skin', 'tail', 'thrust']);
/** What matters most in a contract, for the form of the helper: little smoke where the contract limits it, and else the line that counts most, so that the helper looks hardest where the points are.
 * With two lines that count the same the first of weight, cost, delivery and failures is taken. */
export function wantOf(o: Pick<Order, 'weights' | 'extra'>): Want {
  if (o.extra.some((e) => e.key === 'ash')) return 'smoke'; const w = o.weights, by: [number, Want][] = [[w.mass, 'light'], [w.cost, 'cheap'], [w.days, 'soon'], [w.reliability, 'sure']], top = Math.max(...by.map(([v]) => v)); return by.find(([v]) => v === top)![1];
}
/** What a contract asks for. If it has no line for the time, it is that of the motor on the bench. */
export function askOfOrder(o: Order, d: MotorDesign): Ask {
  const x = (k: Extra['key']) => o.extra.find((e) => e.key === k)?.limit, lo = x('burnMin'), hi = x('burnMax'), time = lo && hi ? (lo + hi) / 2 : lo ? 1.1 * lo : hi ? 0.9 * hi : askOf(d).time;
  return { qty: o.qty, od: o.od, impulse: +(o.impulse / 1e3).toPrecision(4), time: +time.toPrecision(3), longest: x('length') ?? null, cold: o.tCold, hot: o.tHot, factor: o.burstFactor, want: x('ash') ? 'smoke' : 'cheap', rest: { code: o.code, tCase: o.tCase, ...(o.tRing === undefined ? {} : { tRing: o.tRing }), area: o.areaRatio, extra: o.extra.filter((e) => !['burnMin', 'burnMax', 'length'].includes(e.key)), burn: { time: +time.toPrecision(3), from: lo ?? null, to: hi ?? null } } };
}
export const WANTS: Record<Want, { name: string; best: string }> = {
  light: { name: 'Light', best: 'lightest' }, cheap: { name: 'Cheap', best: 'cheapest' }, soon: { name: 'Soon', best: 'soonest' }, smoke: { name: 'Little smoke', best: 'cleanest' }, short: { name: 'Short', best: 'shortest' }, sure: { name: 'Few motors lost', best: 'surest' },
};
/** What the form takes. The time and the impulse have to be numbers that some motor of the sandbox can do at all. */
export const LIMITS = { od: [40, 1000], impulse: [0.02, 60000], time: [0.2, 200], longest: [60, 14000], cold: [-60, 20], hot: [20, 80], factor: [1.1, 3], qty: [QTY.min, QTY.max] } as const;
const NAMES: Record<keyof typeof LIMITS, [string, string]> = { od: ['The case diameter', 'mm'], impulse: ['The total impulse', 'kN·s'], time: ['The burn time', 's'], longest: ['The longest that it may be', 'mm'], cold: ['The coldest day', '°C'], hot: ['The hottest day', '°C'], factor: ['The burst factor', ''], qty: ['The number of motors', ''] };
/** What is wrong with a question, or null. */
export function wrong(q: Ask): { key: keyof typeof LIMITS; text: string } | null {
  for (const [key, [lo, hi]] of Object.entries(LIMITS) as [keyof typeof LIMITS, readonly [number, number]][]) { const v = q[key], [name, unit] = NAMES[key], u = unit && ` ${unit}`; if ((key === 'longest' && v === null) || (key === 'qty' && v === undefined)) continue; if (typeof v !== 'number' || !Number.isFinite(v)) return { key, text: `${name} needs a number.` }; if (v < lo || v > hi) return { key, text: `${name} goes from ${amount(lo).replace('-', '−')} to ${amount(hi)}${u}.` }; } return null;
}

export interface Draft { d: MotorDesign; family: Family; mass: number; cost: number; days: number; lost: number; length: number; peak: number; impulse: number; time: number; solids: number; smoke: string; port: number; misses: Miss[]; left: Miss[] }
export interface Miss { key: string; label: string; is: string; limit: string; by: number }
export interface Answer { draft: Draft; best: Want[] }
export type Family = 'star' | 'slots' | 'bore' | 'rod' | 'sticks' | 'end' | 'two';

const CF = 1.42, ROOM = { impulse: 1.015, factor: 1.05, heat: 12 }; // thrust ÷ (pressure × throat), less the usual losses: only for the first guess. ROOM: what a draft keeps free of each limit
const rate = (p: string, MPa: number) => PROPELLANTS[p].a * MPa ** PROPELLANTS[p].n, within = (v: number, a: number, b: number) => v >= a && v <= b;
/** Inside of the liner, for a case of 200 mm: heat goes in with the root of time, so a small motor needs more liner for its size. */
const roomOf = (od: number) => 200 - 2 * (1.2 + 4.8 * Math.sqrt(200 / od));
/** The thinnest and thickest propellant that each shape can have, as a share of that. Outside it the port is too tight for the gas, or hardly anything is left to burn. */
type Plain = Exclude<Family, 'end' | 'two'>;
const WEB: Record<Plain, [number, number]> = { star: [0.06, 0.29], slots: [0.07, 0.25], bore: [0.14, 0.36], rod: [0.09, 0.2], sticks: [0.03, 0.058] };
/** Of a few stars or slotted ports with a web, the one whose burning area changes least on the way to the case, and leaves least behind there. mm of a case of 200 mm. */
const evens = new Map<string, Idea['port']>();
function evenPort(kind: 'star' | 'slots', web: number, od: number): Idea['port'] {
  const D = roomOf(od), tip = Math.round(D - 2 * web), k = `${kind} ${tip} ${Math.round(D)}`, old = evens.get(k); if (old) return old; const all: Idea['port'][] = [];
  if (kind === 'star') { for (const points of [5, 6, 8]) for (const s of [0.36, 0.44, 0.52, 0.62]) all.push({ kind, points, tipD: tip, valleyD: Math.max(24, s * tip) }); } else for (const slots of [5, 6, 8]) for (const s of [0.36, 0.46, 0.58]) all.push({ kind, slots, slotD: tip, coreD: Math.max(28, s * tip), slotW: 11 });
  let best = all[0], least = Infinity; for (const port of all) { const bb = burnBackOf({ ...CASE, segments: 1, ends: 0, insulation: (200 - 2 * CASE.wall - D) / 2, port }, 40, 32), a = bb.steps.filter((v) => v.y <= 0.985 * bb.web).map((v) => v.burnArea), swing = Math.max(...a) / Math.min(...a) + 3 * bb.sliverFraction; if (swing < least) { least = swing; best = port; } }
  evens.set(k, best); return best;
}
interface Shape { family: Family; web: number; port: Idea['port']; area: number; open: number; segments: number; ends: number }
/** The port of a family with a web, mm of a case of 200 mm. `area`: of the propellant in a cut, `open`: of the port, both mm² at 200 mm. */
function shapeOf(family: Exclude<Family, 'two'>, web: number, od: number): Shape {
  const D = roomOf(od), full = (Math.PI * D * D) / 4, round = (d: number) => (Math.PI * d * d) / 4, of = (port: Idea['port'], open: number, more: Partial<Shape> = {}): Shape => ({ family, web, port, area: full - open, open, segments: 1, ends: 0, ...more });
  if (family === 'star' || family === 'slots') { const p = evenPort(family, web, od); return of(p, p.kind === 'star' ? (p.points * p.tipD * p.valleyD * Math.sin(Math.PI / p.points)) / 4 : p.kind === 'slots' ? round(p.coreD) + (p.slots * p.slotW * (p.slotD - p.coreD)) / 2 : 0); }
  if (family === 'bore') return of({ kind: 'circular', d: D - 2 * web }, round(D - 2 * web), { ends: 2 });
  if (family === 'rod') { const b = D - 2 * web, r = 2 * web; return of({ kind: 'rod', boreD: b, rodD: r } as Idea['port'], round(b) - round(r)); }
  if (family === 'sticks') { const s = (4 * web) / 0.68, b = 0.32 * s; return of({ kind: 'sticks', sticks: 7, stickD: s, stickBore: b } as Idea['port'], full - 7 * (round(s) - round(b))); }
  return of({ kind: 'end' }, 0);
}

/** One thing to try: a shape with a propellant and a pressure, and what the rest is made of. */
interface Trial { role: Want; propellant: string; p: number; family: Exclude<Family, 'two'>; stuff: Partial<Idea>; far: number }
/** What each wish tries: propellants, metals and the rest, the most promising first. */
const TRY: Record<Want, { propellants: string; p: number[]; families: Exclude<Family, 'two'>[]; stuff: Partial<Idea>[] }> = {
  light: { propellants: 'bkgaejd', p: [7, 9], families: ['star', 'slots', 'bore', 'end', 'rod'], stuff: [{ caseMat: 'carbon', closureMat: 'al7068', coneMat: 'gphen' }, { caseMat: 'titanium', closureMat: 'al7068', coneMat: 'gphen' }, { caseMat: 'maraging', closureMat: 'al' }] },
  cheap: { propellants: 'lahdie', p: [6, 8], families: ['bore', 'slots', 'star', 'end', 'sticks'], stuff: [{ caseMat: 'cdv', insul: 'nbr', coneMat: 'gphen', closureMat: 'steel' }, { caseMat: 'aluminium', insul: 'nbr', coneMat: 'gphen', closureMat: 'al6082' }] },
  soon: { propellants: 'alebid', p: [7, 9], families: ['sticks', 'slots', 'bore', 'end', 'star'], stuff: [{ caseMat: 'aluminium', insul: 'silicone', insert: 'graphite', coneMat: 'gphen', closureMat: 'al6082' }, { caseMat: 'glass', insul: 'silicone', coneMat: 'block', closureMat: 'steel' }] },
  smoke: { propellants: 'ckhf', p: [7, 9], families: ['star', 'bore', 'slots', 'end', 'rod', 'sticks'], stuff: [{ caseMat: 'd6ac' }] },
  short: { propellants: 'gbea', p: [10, 8], families: ['slots', 'star', 'bore', 'rod', 'end'], stuff: [{ caseMat: 'maraging', insert: 'fine' }, { caseMat: 'd6ac' }] },
  sure: { propellants: 'jadc', p: [6, 7], families: ['slots', 'bore', 'star', 'end', 'rod'], stuff: [{ caseMat: 'd6ac', make: { look: 'both', proof: 1.2, charge: 'xray' } }] },
};
/** For a burn of `time`, the web of a family, held to what it can have, and by how much that misses the time (0: not at all). */
function webFor(family: Plain, propellant: string, p: number, q: Ask, fudge = 1) { const D = roomOf(q.od), want = ((rate(propellant, p) * q.time * fudge) / q.od) * 200, [lo, hi] = WEB[family].map((s) => s * D), web = Math.min(hi, Math.max(lo, want)); return { web, far: Math.abs(Math.log(want / web)) }; }
/** Length of the charge ÷ diameter that the impulse needs, and how far that and the room for the gas are from what can be built. */
function lengthFor(s: Shape, propellant: string, p: number, q: Ask) {
  const P = PROPELLANTS[propellant], k = q.od / 200, L = (q.impulse * 1e3) / (P.rhoP * 1e-9 * s.area * k * k * P.cStar * CF), throat = (q.impulse * 1e3) / q.time / (CF * p), ratio = s.family === 'end' ? 9 : (s.open * k * k) / throat, shape = L / q.od, whole = L + 1.8 * q.od;
  const far = Math.max(0, Math.log(shape / 9.5), Math.log(0.85 / shape)) + 2 * Math.max(0, Math.log(2.3 / ratio)) + (q.longest ? 2 * Math.max(0, Math.log(whole / q.longest)) : 0); return { L, far };
}
/** About how much liner a case needs, mm: heat goes in with the root of time, and a case that may only get warm needs more. Gas reaches the liner at every gap of a charge in pieces. */
const linerFor = (caseMat: string, family: Family, q: Ask) => (Math.min(q.rest?.tCase ?? 180, metalOf({ ...CASE, caseMat }).maxT) < 150 ? 1.5 + 4.5 * Math.sqrt(q.time) : 1 + 3 * Math.sqrt(q.time)) * (family === 'bore' ? 1.2 : 1);
/** All trials for a wish, those that should fit first, and of each propellant and family one before the second of any. */
function trialsFor(role: Want, q: Ask): Trial[] {
  const t = TRY[role], ash = (q.rest?.extra.find((e) => e.key === 'ash')?.limit ?? 9), out: (Trial & { turn: number })[] = [];
  t.stuff.forEach((stuff, si) => [...t.propellants].forEach((propellant, i) => t.p.forEach((p, j) => t.families.forEach((family, f) => {
    if (!within(p, ...PROPELLANTS[propellant].range) || PROPELLANTS[propellant].ash > ash) return; const w = family === 'end' ? { web: 0, far: 0 } : webFor(family, propellant, p, q), s = shapeOf(family, w.web, q.od), l = lengthFor(s, propellant, p, q);
    const far = w.far + l.far + (family === 'end' ? Math.abs(Math.log(l.L / rate(propellant, p) / q.time)) : 0) + 1.5 * Math.max(0, Math.log(linerFor(stuff.caseMat ?? 'd6ac', family, q) / (0.07 * q.od))); out.push({ role, propellant, p, family, stuff, far, turn: i + 1.5 * j + 1.2 * f + 2 * si });
  })))); return out.sort((a, b) => Math.round(8 * a.far) - Math.round(8 * b.far) || a.turn - b.turn);
}

/** From when to when it may burn, s, with null for no limit: that of the contract, or 8% on each side of the time in the form. */
export const burnOf = (q: Ask): [from: number | null, to: number | null] => { const b = q.rest?.burn; return b && b.time === q.time ? [b.from, b.to] : [+(0.92 * q.time).toPrecision(3), +(1.08 * q.time).toPrecision(3)]; };
/** What a contract says about the burn time, for the form. Null where the form's own time counts. */
export function burnWords(q: Ask): string | null { const b = q.rest?.burn; if (!b || b.time !== q.time) return null; const n = (v: number) => `${amount(v, v < 100 ? 1 : 0)} s`; return b.from && b.to ? `It may burn ${n(b.from)} to ${n(b.to)}.` : b.from ? `It has to burn ${n(b.from)} or longer.` : b.to ? `It may burn ${n(b.to)} at the most.` : 'It sets no burn time: the one in the form is only where the search starts.'; }
/** The question as an order: its lines are checked like those of a contract. */
export const orderOf = (q: Ask): Order => ({ ...CONTRACT, od: q.od, impulse: q.impulse * 1e3, tCold: q.cold, tHot: q.hot, burstFactor: q.factor, areaRatio: q.rest?.area ?? 9, tCase: q.rest?.tCase ?? CONTRACT.tCase, tRing: q.rest ? q.rest.tRing : RING, extra: [...(q.rest?.extra ?? []), ...(['burnMin', 'burnMax'] as const).flatMap((key, i) => { const limit = burnOf(q)[i]; return limit === null ? [] : [{ key, limit }]; }), ...(q.longest ? [{ key: 'length' as const, limit: q.longest }] : [])] });
/** `by`: what it is ÷ what it should be. */
const missOf = (c: Check): Miss => ({ key: c.key, label: c.label, is: c.value, limit: c.limit, by: c.is / c.need });
/** What a batch of drafts is planned for. The numbers of a contract: as the contract itself plans it, with its limit for the case and its impulse. Others: the days and the factor of the form. */
export const termsFor = (q: Ask, qty: number, floor?: Floor, o = orderOf(q)): Terms => (q.rest ? { ...termsOf(null, o, floor), qty } : { ...termsOf(qty, CONTRACT, floor), factor: q.factor, cold: q.cold, hot: q.hot });
/** What a motor is worth to this question. */
export function draftOf(d: MotorDesign, q: Ask, family: Family): Draft {
  const f = factsOf(d), o = orderOf(q), r = review(d, f.bb, o), p = planOf(d, f.bb, termsFor(q, Math.round(q.qty ?? QTY.start), q.floor, o)), off = (own: boolean) => r.checks.filter((c) => !c.pass && OWN.has(c.key) === own).map(missOf), P = PROPELLANTS[d.propellant ?? 'a'], s = smokeOf(d, jetOf(d, f.mean > 0 ? f.f.peak * 0.8 : 1, d.throatD, P_AMB), 50, 0, f.time);
  return { d, family, mass: f.mass, cost: p.cost, days: p.days, lost: shareLost(p), length: f.length, peak: f.peak, impulse: f.impulse, time: f.time, solids: P.ash + 0.5 * P.vapour, smoke: s.word, port: f.port, misses: off(false), left: off(true) };
}
const limitOf = (q: Ask, key: Extra['key']) => q.rest?.extra.find((e) => e.key === key)?.limit;
/** The blast tube that a contract asks for, and the hottest that the case may get if its outside has a limit too. */
const tailOf = (q: Ask): Partial<Idea> => { const t = limitOf(q, 'tail'); return t ? { tubeL: Math.ceil((20 * t) / q.od + 0.01) / 20, tubeA: 3 } : {}; }, coolest = (q: Ask) => Math.min(orderOf(q).tCase, limitOf(q, 'skin') ?? Infinity);
/** What the throat is made of: dense graphite where the burn is long or the order has a line for the throat, and tungsten where that opens too far. Graphite of the plain kind does for the rest. */
const HARDER = { insert: 'tungsten' }, throatFor = (q: Ask, long: boolean, time: number): { insert?: string } => (time > 25 ? HARDER : long || limitOf(q, 'wear') !== undefined ? { insert: 'fine' } : {});
/** A design against the lines. Is only the ring at its nozzle end too hot, or that too? Then it gets another nozzle or closure (cooledFor), which moves no other line by much. */
function judged(d: MotorDesign, bb: ReturnType<typeof burnBackOf>, o: Order): { d: MotorDesign; checks: Check[] } { const r = review(d, bb, o); if (o.tRing === undefined || r.checks.every((c) => c.key !== 'ring' || c.pass)) return { d, checks: r.checks }; const e = cooledFor(d, o.tHot, o.tRing, bb); return e ? { d: e, checks: review(e, bb, o).checks } : { d, checks: r.checks }; }
/** Sizes one trial. A draft that misses a line by a little is sized again, with another web for the time, more room for heat or impulse, or a shorter cone. */
function build(t: Trial, q: Ask): Draft | null {
  let web = 1, heat = ROOM.heat, more = ROOM.impulse, exit = 0.46, best: MotorDesign | null = null, least = Infinity, was = Infinity; const o = orderOf(q), end = t.family === 'end';
  let throat = throatFor(q, end || q.time > 12, q.time);
  for (let i = 0; i < 5; i++) {
    const s = shapeOf(t.family, end ? 0 : webFor(t.family as Plain, t.propellant, t.p, q, web).web, q.od), L = lengthFor(s, t.propellant, t.p, q).L, segments = t.family === 'bore' ? Math.min(6, Math.max(1, Math.round(L / (1.75 * q.od)))) : 1;
    const d = sizeMotor({ caseMat: 'd6ac', make: {}, joint: 'thread', closureMat: 'al', ...t.stuff, ...throat, ...tailOf(q), propellant: t.propellant, p20: t.p, port: s.port, segments, ends: s.ends }, { od: q.od, impulse: q.impulse * 1e3 * more, tCold: q.cold, tHot: q.hot, burstFactor: q.factor * ROOM.factor, tCase: coolest(q) - heat, exit }, i ? 4 : 2); if (!d) break; // the first is only to see how long it burns
    const f = factsOf(d), long = q.time / f.time, rich = f.impulse / q.impulse; if (!end && (!i || (i < 3 && Math.abs(Math.log(long)) > 0.06))) { web *= long; best ??= d; continue; }
    const held = judged(d, f.bb, o), miss = held.checks.filter((c) => !c.pass && !OWN.has(c.key)).map(missOf), far = miss.reduce((a, m) => a + 0.2 + Math.abs(Math.log(m.by)), 0) + Math.max(0, rich - 1.08), by = (key: string) => miss.find((m) => m.key === key)?.by; if (far < least) { least = far; best = held.d; } if (!far) break; if (by('wear') && throat !== HARDER) { throat = HARDER; continue; } if (far > 0.98 * was) break; was = far; if (!miss.length) { more *= 1.03 / rich; continue; }
    const I = by('impulse'), h = by('heat'), e = by('nozzle'); if (miss.some((m) => !['impulse', 'heat', 'nozzle', 'burnMin', 'burnMax'].includes(m.key))) break; if (I) more *= 1.005 / I; if (h) heat += (h - 1) * o.tCase + 5; if (e) exit += 0.12; if (!end && (by('burnMin') || by('burnMax'))) web *= long;
  } return best && draftOf(best, q, t.family);
}
/** How far a draft is from the question: 0 if it meets every line. */
const off = (a: Draft, q: Ask) => a.misses.length + (a.misses.length ? Math.abs(Math.log(a.time / q.time)) + Math.abs(Math.log(a.impulse / q.impulse)) : 0);

// ---- when no plain draft does it (helpdeep.ts) ----
const HARD = { after: 6, most: 60, enough: 3 }; // plain drafts before it starts, builds at the most, and how many motors that meet every line are enough
const aimOf = (q: Ask): Aim => { const [from, to] = burnOf(q), least = q.impulse / (limitOf(q, 'thrust') ?? Infinity); return { od: q.od, impulse: q.impulse, time: [Math.max(from ?? 0, least), to ?? Infinity], longest: q.longest ?? Infinity, cold: q.cold, hot: q.hot, factor: q.factor, ash: limitOf(q, 'ash') ?? 9, area: q.rest && q.rest.area < 9 ? q.rest.area : Infinity, boost: limitOf(q, 'boost') ?? 0, sustain: limitOf(q, 'sustain') ?? Infinity, thrust: limitOf(q, 'thrust') ?? Infinity, tail: limitOf(q, 'tail') ?? 0 }; };
const KIN: Record<Kind, Family> = { star: 'star', slots: 'slots', bore: 'bore', rod: 'rod', sticks: 'sticks', end: 'end', two: 'two' };
/** The same web in a liner that came out `by` mm thicker or thinner than it was guessed, on the diameter of a case of 200 mm. */
const shifted = (p: Idea['port'], by: number): Idea['port'] => (p.kind === 'star' ? { ...p, tipD: p.tipD + by, valleyD: p.valleyD + by * (p.valleyD / p.tipD) } : p.kind === 'slots' ? { ...p, slotD: p.slotD + by } : p.kind === 'circular' ? { ...p, d: p.d + by } : p.kind === 'rod' ? { ...p, boreD: p.boreD + by } : p);
/** Builds what looks good on paper: sized twice, the second time for the liner that it really needs, and once more with more room if it misses the impulse, the heat, the jet or the strength by a little. */
function buildGuess(g: Guess, q: Ask, stuff: Partial<Idea>, D: number): (Built<MotorDesign> & { family: Family }) | null {
  const { shape: s, aft } = g, o = orderOf(q), k = q.od / 200; let throat = throatFor(q, g.is.time > 12 || s.kind === 'end', g.is.time), port = s.port, rear = s.rear, more = ROOM.impulse, heat = ROOM.heat / 2, strong = ROOM.factor, exit = aft.exit ?? 0.46, best: (Built<MotorDesign> & { family: Family }) | null = null;
  for (let i = 0; i < 4; i++) {
    const segments = s.kind === 'bore' ? Math.min(6, Math.max(1, Math.round(g.is.charge / (1.75 * q.od)))) : 1;
    const d = sizeMotor({ caseMat: 'd6ac', make: {}, joint: 'thread', closureMat: 'al', ...stuff, ...throat, ...tailOf(q), ...aft.idea, propellant: g.propellant, p20: g.p, port, segments, ends: s.ends, ...(rear ? { rear, two: true } : {}) }, { od: q.od, impulse: q.impulse * 1e3 * more, tCold: q.cold, tHot: q.hot, burstFactor: q.factor * strong, tCase: coolest(q) - heat, exit }, i ? 4 : 2); if (!d) return best;
    if (!i && s.kind !== 'end') { const by = grainOd(d) / k - D; if (Math.abs(by) > 0.8) { port = shifted(port, by); if (rear) rear = { ...rear, port: { ...(shifted(rear.port, by) as typeof rear.port), ...(rear.port.kind === 'slots' && port.kind === 'circular' ? { coreD: port.d } : {}) } as typeof rear.port }; } continue; }
    const f = factsOf(d), held = judged(d, f.bb, o), miss = held.checks.filter((c) => !c.pass), far = miss.reduce((a, c) => a + 0.2 + Math.abs(Math.log(c.is / c.need || 9)), 0); if (!best || far < best.far) best = { it: held.d, family: KIN[s.kind], far, did: { time: f.time, length: f.length, port: f.port, boost: f.boost, sustain: f.sustain, level: f.f.areaRatio } };
    const by = (key: string) => { const c = miss.find((m) => m.key === key); return c && c.is / c.need; }, I = by('impulse'), h = by('heat') ?? by('skin'), e = by('nozzle'), b = by('burst'); if (by('wear') && throat !== HARDER) { throat = HARDER; continue; } if (!far || miss.some((c) => !['impulse', 'heat', 'skin', 'nozzle', 'burst'].includes(c.key))) break; if (I) more *= 1.005 / I; if (h) heat += (h - 1) * coolest(q) + 5; if (e) exit += 0.12; if (b) strong *= 1.01 / b;
  } return best;
}

/** All that the search on paper needs for a question: what it aims at, the charge that fits, how a guess is built, and which propellants and nozzles the wish would rather have. */
export function paperOf(q: Ask) { const D = roomOf(q.od), likes = TRY[q.want].propellants; return { aim: aimOf(q), D, make: (g: Guess, stuff: Partial<Idea> = {}) => buildGuess(g, q, stuff, D), taste: (g: Guess) => (likes.indexOf(g.propellant) + 1 || 9) + (g.aft.key === 'plain' ? 0 : 3) }; }

const VALUE: Record<Want, (a: Draft) => number> = { light: (a) => a.mass, cheap: (a) => a.cost, soon: (a) => a.days, smoke: (a) => a.solids, short: (a) => a.length, sure: (a) => a.lost };
const kin = (a: Draft, b: Draft) => (a.family === b.family ? 1 : 0) + ((a.d.caseMat ?? 'd6ac') === (b.d.caseMat ?? 'd6ac') ? 1 : 0) + ((a.d.propellant ?? 'a') === (b.d.propellant ?? 'a') ? 1 : 0);
/** Up to five motors that are really different: first the best at what matters most, then the best at the rest. A motor stands once, with everything that it is best at. */
export function answersOf(all: Draft[], q: Ask, most = 5): Answer[] {
  const plain = all.filter((a) => !a.misses.length), full = plain.filter(doesAll), fit = full.length ? full : plain, pool = fit.length ? fit : [...all].sort((a, b) => off(a, q) - off(b, q)).slice(0, 6), out: Answer[] = [], order: Want[] = [q.want, ...(Object.keys(WANTS) as Want[]).filter((w) => w !== q.want)];
  for (const w of order) { const s = [...pool].sort((a, b) => VALUE[w](a) - VALUE[w](b) || a.cost - b.cost), top = s[0]; if (!top) break; const have = out.find((o) => o.draft === top); if (have) { have.best.push(w); continue; } if (out.length < most && !out.some((o) => kin(o.draft, top) === 3)) out.push({ draft: top, best: [w] }); }
  for (const a of [...pool].sort((x, y) => VALUE[q.want](x) - VALUE[q.want](y))) { if (out.length >= Math.min(4, pool.length)) break; if (!out.some((o) => o.draft === a || kin(o.draft, a) > 1)) out.push({ draft: a, best: [] }); } return out;
}

/** A draft that meets every line, those too that a plain draft leaves to the player. */
export const doesAll = (a: Draft) => !a.misses.length && !a.left.length;
/** One step of the search. `done` counts up with every motor. `why`: at the end, where nothing did it: what stands in the way, and a diameter at which a motor does it, if one was found. `wider`: it is looking for that diameter now, mm, after `own` motors of the one that was asked for. */
export interface Step { done: number; of: number; answers: Answer[]; why?: { text: string; od: number | null }; wider?: number; own?: number }
/** How far it looks for a wider case: these times the diameter that looks right on paper, and so many motors at each. */
const WIDER = { by: [1, 1.1, 1.25, 1.45, 1.8], most: 16 };
/**
 * The whole search, one motor at each step. Where none of them does what is asked, it looks for a diameter at which one does, so that the page never names one that has not been tried.
 * `tries`: how many plain drafts it sizes for each wish, and one and a half times that for the one that matters most. The same question always gives the same motors.
 */
export function* search(q: Ask, tries = 5): Generator<Step> {
  // a step without a motor that passes waits for the next one, because the last of them carries the reason
  let last: Step | null = null, held: Step | null = null; const passes = (s: Step) => s.answers.some((a) => !a.draft.misses.length);
  for (const s of tried(q, tries)) { if (held) yield held; held = null; last = s; if (passes(s)) yield s; else held = s; }
  if (!last || !held) return; const ob = obstacle(q, last.answers[0]?.draft), { done: own, answers } = last, ends = (done: number, text: string, od: number | null): Step => ({ done, of: done, own, answers, why: { text, od } });
  const ladder = ob.od ? [...new Set(WIDER.by.map((k) => Math.min(1000, Math.max(40, 10 * Math.round((ob.od! > q.od ? k * ob.od! : ob.od! / k) / 10)))))].filter((od) => od !== q.od) : [], of = own + ladder.length * WIDER.most; if (!ladder.length) { yield ends(own, ob.text, null); return; }
  let n = own; held = { done: n, of, own, answers, wider: ladder[0] };
  for (const od of ladder) for (const s of tried({ ...q, od }, tries)) { yield held; n++; if (s.answers.some((a) => doesAll(a.draft))) { yield ends(n, `${ob.reason} ${ob.end(od) || `At ${amount(od, 0)} mm of diameter one does it.`}`, od); return; } held = { done: n, of, own, answers, wider: od }; if (s.done >= WIDER.most) break; }
  yield ends(n, `${ob.reason} ${amount(n - own, 0)} more motors between ${amount(Math.min(...ladder), 0)} and ${amount(Math.max(...ladder), 0)} mm of diameter did not do it either.`, null);
}
/** First the plain drafts for each wish, and if none of the first six meets every line, the search on paper (helpdeep.ts). */
function* tried(q: Ask, tries: number): Generator<Step> {
  const two = !!limitOf(q, 'boost'), roles: Want[] = [q.want, ...(Object.keys(WANTS) as Want[]).filter((w) => w !== q.want)], lists = roles.map((r, i) => trialsFor(r, q).slice(0, two ? 1 : Math.round(tries * (i ? 1 : 1.5)))), of = lists.reduce((s, l) => s + l.length, 0), all: Draft[] = [], seen = new Set<string>(); let done = 0;
  const row = Array.from({ length: Math.max(...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat(), near: (Built<MotorDesign> & { family: Family })[] = [], show = (most: number) => ({ done, of: most, answers: answersOf([...all, ...near.map((b) => draftOf(b.it, q, b.family))], q) });
  const plain = function* (from: number, to: number, most: number) { for (const t of row.slice(from, to)) { done++; const id = JSON.stringify([t.propellant, t.p, t.family, t.stuff]); if (seen.has(id)) continue; seen.add(id); const a = build(t, q); if (a) all.push(a); yield show(most); } };
  yield* plain(0, HARD.after, of); if (all.some(doesAll)) { yield* plain(HARD.after, row.length, of); return; }
  // on paper: what is found in plain steel is then dressed for each wish
  const end = done + HARD.most + 2 * roles.length, on = paperOf(q), found: Guess[] = []; let last: Guess | null = null;
  for (const b of harder(on.aim, on.D, (g) => { last = g; return on.make(g); }, HARD.most, HARD.enough, on.taste)) {
    done++; const c = b as (Built<MotorDesign> & { family: Family }) | null; if (c && !c.far) { found.push(last!); all.push(draftOf(c.it, q, c.family)); near.length = 0; } else if (c && !found.length) { near.push(c); near.sort((x, y) => x.far - y.far); near.length = Math.min(near.length, 3); } yield show(end);
  }
  for (const w of roles) for (const g of found.slice(0, 2)) { done++; const c = on.make(g, TRY[w].stuff[0]); if (c && !c.far) all.push(draftOf(c.it, q, c.family)); yield show(end); }
  if (!all.some((v) => !v.misses.length) && all.length + near.length < 5) yield* plain(HARD.after, row.length, done + row.length - HARD.after); // hardly any motor came out at all, so the rest of the plain ones shows at least what is near
}

// ---- words ----
const pounds = (v: number) => `£${(Math.round(v / 10) * 10).toLocaleString('en-GB')}`;
export const FAMILY: Record<Family, string> = { star: 'star', slots: 'slotted port', bore: 'round bore', rod: 'rod in a tube', sticks: 'bundle of sticks', end: 'end burner', two: 'round bore with slots at the nozzle' };
/** What is painted on the case of a draft, in signs that a name may have (nameIt): else the design would come back from the browser with another name than it went in with. */
export const nameOfDraft = (f: Family): string => ({ star: 'Star draft', slots: 'Slotted draft', bore: 'Round bore draft', rod: 'Rod draft', sticks: 'Sticks draft', end: 'End burner draft', two: 'Two-level draft' })[f];
/** One line on what a draft is, beside the others. It is the best of a few dozen that were tried, and one click in a list may beat it: so it says what it is the best of. */
export function headOf(a: Answer): string { const w = a.best.map((b) => WANTS[b].best); return w.length ? `The ${w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}` : w[0]} of those tried` : 'Another way'; }
export function besideOf(a: Answer, all: Answer[], q: Ask): string {
  const to = all.find((b) => b !== a && b.best.includes('cheap')) ?? all.find((b) => b !== a && b.best.includes(q.want)); if (!to) return ''; const x = a.draft, y = to.draft, bits: string[] = [], kg = x.mass - y.mass, c = apart(x.cost, y.cost, tens), t = apart(x.days, y.days, wholes);
  if (Math.abs(kg) > 0.02 * y.mass) bits.push(`${amount(Math.abs(kg), Math.abs(kg) < 10 ? 1 : 0)} kg ${kg < 0 ? 'lighter' : 'heavier'}`); if (Math.abs(c) > 0.02 * y.cost) bits.push(`${pounds(Math.abs(c))} ${c < 0 ? 'cheaper' : 'dearer'}`); if (Math.abs(t) > 1) bits.push(`${Math.abs(t)} days ${t < 0 ? 'sooner' : 'later'}`); const the = to.best.includes('cheap') ? 'cheapest' : WANTS[q.want].best;
  return bits.length ? `Against the ${the}: ${bits.length > 1 ? `${bits.slice(0, -1).join(', ')} and ${bits[bits.length - 1]}` : bits[0]}.` : `Much like the ${the} in mass, price and days.`;
}
/** Where the two main sizes come from: the thickness from the time, and the length from the impulse. */
export function sizesFor(d: MotorDesign, family: Family) {
  const f = factsOf(d), end = family === 'end', web = end ? d.grainLength : f.bb.web, r = rate(d.propellant ?? 'a', 0.93 * f.peak), n = (v: number) => amount(v, v < 20 ? 1 : 0), eats = `The flame eats about ${n(r)} mm in a second at this pressure, so ${n(web)} mm`;
  return end ? [{ name: 'Its length', why: `${eats} of charge last about ${n(web / r)} s.`, page: 'motor/propellant' }] : [{ name: 'Its thickness', why: `${eats} ${family === 'sticks' ? 'from both sides of a wall' : 'between the port and the case'} last about ${n(web / r)} s.`, page: 'motor/propellant' }, { name: 'Its length', why: `${n(f.impulse)} kN·s need ${n(f.prop)} kg of this propellant. Round this port that is a charge ${Math.round(d.grainLength).toLocaleString('en-GB')} mm long.`, page: 'motor/propellant-grain' }];
}
/** Why such a motor looks like this: the shape, the propellant and the case, each in the words that the lists of the game have for it, with the page that explains it. */
export const whyOf = (d: MotorDesign) => (['port', 'propellant', 'caseMat'] as const).map((k) => { const c = choiceOf(k), o = optionOf(c, d); return { name: o.name, why: o.why, page: c.page }; });
const listed = (w: string[]) => (w.length < 2 ? w.join('') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`);
/** What stands in the way when nothing fits, and a diameter that should do on paper, mm, if another one would help; search() tries it. `text` is the `reason` with its `end` for that diameter. `nearest`: of the motors that were tried. Its misses are what is known for certain. */
export function obstacle(q: Ask, nearest?: Draft): { text: string; od: number | null; reason: string; end(od: number): string } {
  const D = (roomOf(q.od) / 200) * q.od, area = (Math.PI * D * D) / 4, keys = Object.keys(PROPELLANTS), slow = Math.min(...keys.map((k) => rate(k, PROPELLANTS[k].range[0] + 2))), fast = Math.max(...keys.map((k) => rate(k, 11))), longest = (WEB.bore[1] * D) / slow, briefest = (WEB.sticks[0] * D) / fast, thrust = q.impulse / q.time, slowly = q.time > 0.5 * longest;
  const ends = Math.max(...keys.flatMap((k) => [5, 10].map((p) => (area * PROPELLANTS[k].rhoP * 1e-9 * rate(k, p) * PROPELLANTS[k].cStar * CF) / 1e3))), n = (v: number) => amount(v, v < 10 ? 1 : 0), full = (q.impulse * 1e12) / (1800 * 1560 * CF * 0.75 * area), lean = full / q.od; // full: the length of a well-filled charge, mm
  const at = (v: number) => { const od = Math.min(1000, Math.max(40, Math.ceil(v / 10) * 10)); return od === q.od ? null : od; }, told = (reason: string, od: number | null, end: (od: number) => string = () => '', none = '') => ({ reason, end, od, text: `${reason} ${od ? end(od) : none}`.trim() }), say = (reason: string, v: number, end: (od: number) => string) => told(reason, at(v), end), wide = (od: number) => `About ${n(od)} mm of diameter would do.`;
  if (q.time > longest && thrust > ends) { // the diameter is the first one that has a motor on paper: a rule of thumb named some at which none passes
    return told(`In a case of ${n(q.od)} mm a charge with a port burns for ${n(longest)} s at most, and one that burns from its end pushes with ${n(ends)} kN at most. You ask for ${n(thrust)} kN for ${n(q.time)} s.`, widerFor(aimOf(q), roomOf), wide, 'On paper no diameter up to 1,000 mm does it either: ask for a shorter burn, or for less impulse.');
  }
  if (q.time < briefest) return say(`The thinnest sticks that fit a case of ${n(q.od)} mm burn for about ${n(briefest)} s.`, (0.8 * q.od * q.time) / briefest, (od) => `A case of about ${n(od)} mm would do.`);
  if (lean > 9.5) return say(`So much impulse needs a charge ${n(lean)} times as long as it is wide, and 10 is the most here.`, q.od * (lean / 7) ** (1 / 3), wide);
  if (lean < 0.8) return say(`So little impulse fills only a slice of a case of ${n(q.od)} mm.`, q.od * (lean / 2.5) ** (1 / 3), (od) => `About ${n(od)} mm of diameter would fit it.`);
  if (q.longest && full + 1.8 * q.od > q.longest) return told(`The propellant alone takes about ${n(full)} mm, and dome, closure and nozzle about ${n(1.8 * q.od)} mm more. That is longer than the ${n(q.longest)} mm you have.`, at(1.15 * q.od), (od) => `A wider case may be shorter: ${n(od)} mm, for one.`);
  if (nearest?.misses.length) { const m = nearest.misses, a = m.map((x) => `${x.label.toLowerCase().replace(/^action time, .*/, 'burn time')} (${x.is}, asked ${x.limit})`); return told(`${m.length > 1 ? 'What the nearest one misses pulls against each other' : 'The nearest one misses only one line'}: ${listed(a)}. ${m.some((x) => x.key === 'burnMin' || (x.key === 'heat' && slowly)) ? 'A shorter burn or a wider case would each make it easier.' : m.some((x) => x.key === 'burnMax') ? 'A longer burn would make it easier.' : 'More time, more length or a wider case would each make it easier.'}`, at(1.15 * q.od)); }
  return told(slowly ? 'These numbers pull against each other: this burn is long for a case of this width. Ask for a shorter one, or give the case more width.' : 'These numbers pull against each other: the port gets too tight for the gas, or the wall too thick. Give the burn a little more time, or the case a little more width.', at(1.15 * q.od));
}
/** The question that the motor on the bench is an answer to. */
export function askOf(d: MotorDesign, want: Want = 'cheap'): Ask { const f = factsOf(d), r = review(d, f.bb, CONTRACT), u = 10 ** (Math.floor(Math.log10(f.impulse)) - 2), I = Math.min(f.impulse, r.cold.impulse / 1e3, r.hot.impulse / 1e3); return { od: d.caseOd, impulse: +(Math.floor(I / u) * u).toPrecision(3), time: +f.time.toPrecision(3), longest: null, cold: CONTRACT.tCold, hot: CONTRACT.tHot, factor: CONTRACT.burstFactor, want }; }

// ---- the question goes to the bench with its draft ----
/** What a draft was made for, in words: '24 motors from −30 to +50 °C, with a burst factor of 1.4'. */
export const askWords = (q: Ask) => `${(q.qty ?? QTY.start) === 1 ? 'one motor' : `${q.qty ?? QTY.start} motors`} from ${degrees(q.cold).replace(' °C', '')} to ${degrees(q.hot)}, with a burst factor of ${q.factor}`;
/** A question from the store of the browser, or null if it is none. The machines of the workshop are not kept with it: the page knows them. */
export function readAsk(v: unknown): Ask | null {
  if (!v || typeof v !== 'object') return null; const { floor: _f, ...q } = v as Ask, r = q.rest as Ask['rest'] | undefined, num = (x: unknown) => typeof x === 'number' && Number.isFinite(x); if (wrong(q) || !Object.hasOwn(WANTS, String(q.want))) return null;
  if (r !== undefined && !(r && typeof r.code === 'string' && num(r.tCase) && (r.tRing === undefined || num(r.tRing)) && num(r.area) && Array.isArray(r.extra) && r.extra.every((e) => e && EXTRAS.has(e.key) && num(e.limit)) && (r.burn === undefined || (r.burn && num(r.burn.time) && [r.burn.from, r.burn.to].every((v) => v === null || num(v)))))) return null; return q;
}
const EXTRAS = new Set<string>(['length', 'ash', 'burnMin', 'burnMax', 'wear', 'skin', 'thrust', 'boost', 'sustain', 'tail'] satisfies Extra['key'][]);
