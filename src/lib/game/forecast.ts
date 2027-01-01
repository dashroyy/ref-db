// A forecast: what the lines of an order would read for a design that has changed since its check. It is the check itself (review of contract.ts), so the two cannot differ: only the firings are left
// out of what the page is given. Nothing of it is kept or sent, and nothing works from it: delivery, the call, the weekly table and the strip ask for a real check. It shows the player what their own change does, a moment after
// they make it. The words of the game still never name the direction or the amount for a missed line: here the player moves a size and reads the number.
//
//   forecastOf(d, o)          the lines, at once (in a worker)
//   forecastSteps(d, o, bb)   the same in small steps, for a page that has no worker
//   turnsOf(was, is)          line by line: how it stands against the last check ('broke': it was met and would be missed)
//   sayFore(turns)            the sentence at the foot of the card
//   justOf(basis, plan, lines)  the lines that are met with too little spare for the scatter of the batch; sayJust(j): in one sentence
//   makeAsker(send, tell)     one question out at a time, and only the newest waits: stale work is dropped
//   shortOf(key)              the short name of a line, for a mark
//   marksOf(advice, missed)   an answer of "Is one change enough?" as marks: the lines it meets, breaks, sets further off and leaves
import type { BurnBack } from '../grain.ts';
import type { Advice } from './advice.ts';
import { SCATTER, burnBackOf, review, reviewSteps, type Check, type Order, type Review } from './contract.ts';
import { LOT, bent, hotterBy, lostOver, lotsOf, probit, sampleTemp, type Basis } from './make.ts';
import { CHANCE, chanceWord, percent, planOf, soundOf, type Terms, inALot, lotOf } from './making.ts';
import type { MotorDesign } from './motor.ts';
import { lostOf, type Lost } from './path.ts';
import { LINE_NAMES, type LineName } from './linenames.ts';
import type { Plan } from './plan.ts';
import { massOf } from './mass.ts';
import { apart, tenths } from './shown.ts';
import { bidFrom, worthOf } from './worth.ts';

/** A line as a forecast has it: a line of the check, with its working, so that the heat can say where it is hottest. */
export type Fore = Check;
/**
 * What a forecast brings back of a check. `weakest`: the part that goes first in the hottest firing, which decides the rows that move the line on the burst.
 * `lost`: what the batch would lose (lostOf of path.ts), from the plan that the check itself works out a moment after it: the same 2,500 motors on paper, so a caution in a forecast is the caution of the
 * check. Null: not worked out, because no batch was given (`t`). `just`: the lines that are met with too little spare for the scatter of the batch.
 */
export interface Forecast { checks: Fore[]; weakest: Review['hot']['weakest']; lost: Lost | null; just: Just[]; /** What the offer would be worth on paper, in points, by the sums of the score (worth.ts). Null without a batch: it needs the plan. */ worth: number | null }
/** The risk of the batch: its plan (five firings for the basis, 16 to 33 ms, and the motors on paper, 5 to 15 ms). It is the plan of making.ts, kept there, so the page that asks again gets the same one. */
const risked = (d: MotorDesign, bb: BurnBack, t: Terms | undefined, checks: Fore[]): Pick<Forecast, 'lost' | 'just' | 'worth'> => { if (!t) return { lost: null, just: [], worth: null }; const p = planOf(d, bb, t), b = soundOf(d, bb, t).b; return { lost: lostOf(d, p), just: justOf(b, p, checks), worth: t.order ? worthOf(t.order, bidFrom(massOf(d, b.charge).total, p)) : null }; };
/** `t`: the batch of the order, for the risk. Without it the forecast speaks of the lines alone. */
export const forecastOf = (d: MotorDesign, o: Order, bb: BurnBack = burnBackOf(d), t?: Terms): Forecast => { const r = review(d, bb, o); return { checks: r.checks, weakest: r.hot.weakest, ...risked(d, bb, t, r.checks) }; };
/** Each step is one firing or the heat: 3 to 11 ms on a desktop. The risk comes last, in one piece of 25 to 45 ms: a page that works in steps leaves it out while a hand is on a size. */
export function* forecastSteps(d: MotorDesign, o: Order, bb: BurnBack = burnBackOf(d), t?: Terms): Generator<void, Forecast> { const r = yield* reviewSteps(d, bb, o); yield; return { checks: r.checks, weakest: r.hot.weakest, ...risked(d, bb, t, r.checks) }; }

// ---- met, but only just ----
/**
 * A line that is met with too little spare for the scatter of its batch. The motors of a batch differ (burn rate, burning area, throat), and the customer fires them on any day of the order, so a line that
 * the drawing meets by a hair is missed by some of them. `share`: of the motors, on paper. `any`: the chance that at least one of the batch does, which is high (CHANCE.dear, the word of making.ts), or there would be no mark: it counts that a batch comes from one lot of propellant and how its temperatures are chosen (Lots in make.ts). `spare`: what the line needs over its limit so that the chance that any motor of the batch misses it is no longer
 * high, in the unit of the line: a property of the batch, whatever the design. Null where the scatter has no single number (the burst).
 */
export interface Just { key: 'impulse' | 'heat' | 'burst'; share: number; any: number; spare: number | null; unit: string }
const MOTORS = 2000, lerp3 = (b: Basis, v: number[], T: number) => { const i = T <= b.temps[1] ? 0 : 1, w = b.temps[i + 1] - b.temps[i], k = w > 0 ? (T - b.temps[i]) / w : 0; return v[i] + k * (v[i + 1] - v[i]); };
/** How far a line has to move until the chance that a motor of the batch misses it is no longer high. `any`: that chance, when it has moved by so much; `most`: more than enough. */
function spareFor(any: (by: number) => number, most: number): number { let lo = 0, hi = most; for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (any(mid) >= CHANCE.dear) lo = mid; else hi = mid; } return hi; }
export function justOf(b: Basis, p: Pick<Plan, 'qty' | 'risk'>, checks: Pick<Check, 'key' | 'is' | 'need' | 'pass'>[]): Just[] {
  const out: Just[] = [], line = (key: string) => checks.find((c) => c.key === key && c.pass), z = (i: number) => probit(((i + 0.5) * 0.7548776662466927) % 1 || 0.5), zs = Array.from({ length: MOTORS }, (_, i) => z(i)), chance = (lost: (T: number, off: number, i: number) => boolean) => lostOver(lotsOf(b, MOTORS, lost), lotOf(p.qty), 0, 1), /* in one lot, as every chance of the page since version 8 (inALot of making.ts) */ shareOf = (f: (i: number) => boolean) => { let n = 0; for (let i = 0; i < MOTORS; i++) if (f(i)) n++; return n / MOTORS; };
  // the impulse: the day of the firing, and the scatter of rate, throat and area with the powers of this motor (as robustness of make.ts has them), of which the lot has its part in common
  const imp = line('impulse'); if (imp) {
    const sd = Math.hypot(b.iRate * SCATTER.rate, b.iRate * SCATTER.throat, b.iArea * SCATTER.area), lot = b.iRate * SCATTER.rate * LOT.lot, own = Math.sqrt(sd * sd - lot * lot), low = (by: number) => (T: number, off: number, i: number) => (lerp3(b, b.impulse, T) * Math.exp(lot * off + own * zs[i])) / 1e3 + by < imp.need, any = chance(low(0));
    if (any >= CHANCE.dear) out.push({ key: 'impulse', share: shareOf((i) => (lerp3(b, b.impulse, sampleTemp(b, i)) * Math.exp(sd * zs[i])) / 1e3 < imp.need), any, spare: Math.max(0, imp.is + spareFor((by) => chance(low(by)), 0.2 * imp.need) - imp.need), unit: ' kN·s' });
  }
  // the heat of the case: the day, a faster burn of some motors, and insulation that holds less well than drawn
  const heat = line('heat'); if (heat) {
    const hottest = b.walls.map((w) => w.sound.peak), quick = (b.fast ? (b.fast.peak - hottest[1]) / 0.02 : 0) * SCATTER.rate, hotter = hotterBy(b), felt = zs.map((_, i) => hotter(1 + SCATTER.insul * Math.max(-3, Math.min(3, probit(((i + 0.5) * 0.5698402909980532) % 1 || 0.5))))), high = (by: number) => (T: number, off: number, i: number) => bent(b, hottest, T) + quick * (LOT.lot * off + LOT.own * zs[i]) + felt[i] - by > heat.need, any = chance(high(0));
    if (any >= CHANCE.dear) out.push({ key: 'heat', share: shareOf((i) => bent(b, hottest, sampleTemp(b, i)) + quick * zs[i] + felt[i] > heat.need), any, spare: Math.max(0, heat.need + spareFor((by) => chance(high(by)), heat.need) - heat.is), unit: ' °C' });
  }
  // the burst: the motors that the plan loses although nothing hides in them
  const bursts = p.risk.by.design, any = p.risk.lots ? lostOver(p.risk.lots.design, lotOf(p.qty), 0, 1) : 1 - (1 - bursts) ** lotOf(p.qty); if (line('burst') && any >= CHANCE.dear) out.push({ key: 'burst', share: bursts, any, spare: null, unit: '' });
  return out;
}
/** The line of the order that a cause of loss belongs to, where it is a matter of spare. A flaw or a fault of the charge is looked for on Make, and has no line. */
export const lineOfLoss = (l: Pick<Lost, 'key' | 'back'> | null): string | null => (l?.back ? ({ short: 'impulse', heat: 'heat', design: 'burst' } as Record<string, string>)[l.key] ?? null : null);
const about = (v: number, unit: string) => `${unit === ' °C' ? Math.max(1, Math.ceil(v)) : (Math.ceil(v * 10) / 10).toFixed(1)}${unit}`;
/** The spare that the batch takes, in a few words: for the row of a size. '' where the scatter has no single number. */
export const spareSays = (j: Just): string => (j.spare ? `A batch like this needs about ${about(j.spare, j.unit)} of spare ${j.key === 'heat' ? 'under' : 'over'} the limit.` : '');
/** In one sentence or two, under the line. It names the scatter of the batch and the spare that it takes, never a row and never which way to turn one. `qty`: the motors of the batch. */
export const sayJust = (j: Just, qty: number): string => { return `Met, but only just: the chance that ${inALot(qty)} ${j.key === 'impulse' ? 'falls short of it' : j.key === 'heat' ? 'passes it' : 'does not hold'} is ${chanceWord(j.any)}, ${percent(j.any)}. Motors differ, and so do the days of the contract.${spareSays(j) ? ` ${spareSays(j)}` : ''}`; };

/** What the row of a size shows of the other lines, each once and in a steady order: one that was met and would be missed, one on its limit, one that is met only just, one that would be met. `own`: the line of the row itself, which is left out. */
export interface Other { t: Turned; kind: 'breaks' | 'edge' | 'just' | 'meets' }
export function othersOf(turns: Turned[], own: string | null, just: Pick<Just, 'key'>[] = []): Other[] {
  const rank = { breaks: 0, edge: 1, just: 2, meets: 3 }, out: Other[] = [];
  for (const t of turns) { if (t.key === own) continue; const kind = t.edge ? 'edge' : t.turn === 'broke' ? 'breaks' : t.is.pass && just.some((j) => j.key === t.key) ? 'just' : t.turn === 'mended' ? 'meets' : null; if (kind) out.push({ t, kind }); }
  return out.sort((a, b) => rank[a.kind] - rank[b.kind]);
}

/** 'broke': met at the last check, and missed with the change. 'mended': missed at the last check, and met with the change. */
export type Turn = 'met' | 'missed' | 'mended' | 'broke';
/**
 * `moved`: its number, its limit or its verdict differs from the last check. `limited`: the limit itself is another one (the case material sets that of the heat).
 * `edge`: the line has moved and stands within EDGE of its limit, on either side. The model answers a change of any size with a hair's breadth in every number, so such a line would flicker between met and
 * missed while another size is dragged. It is shown as what it is, "on its limit", with its number; the tick or the cross of the check comes back where the hand itself moves the line.
 */
export interface Turned { key: string; label: string; was: Pick<Check, 'value' | 'pass' | 'limit'> | null; is: Fore; turn: Turn; moved: boolean; limited: boolean; edge: boolean }
export const EDGE = 0.002;
export const turnsOf = (was: Pick<Check, 'key' | 'value' | 'pass' | 'limit'>[], is: Fore[]): Turned[] => is.map((c) => { const p = was.find((q) => q.key === c.key) ?? null, moved = !p || p.value !== c.value || p.pass !== c.pass || p.limit !== c.limit; return { key: c.key, label: c.label, was: p, is: c, turn: c.pass ? (p && !p.pass ? 'mended' : 'met') : p?.pass ? 'broke' : 'missed', moved, limited: !!p && p.limit !== c.limit, edge: moved && Number.isFinite(c.is) && Math.abs(c.is - c.need) <= EDGE * Math.abs(c.need) }; });

/** Under the lines of the card while they show a forecast. */
export const FORE_SAYS = 'A forecast of your change. Only a check counts.';
/**
 * The foot of the card. `ok`: every line would be met. `tried`: the forecast is for an option that a list is trying. `risk`: the risk of the batch is in the forecast (Forecast.lost); without it the forecast
 * speaks of the lines alone, and says that the check decides whether the batch would be taken. A line on its limit is named as that, and where no other line is missed the sentence has no number, so it stands still while
 * another size is dragged. `tone`: how the head is painted.
 */
export function sayFore(t: Turned[], tried = false, risk = false, just: string[] = []): { ok: boolean; tone: 'ok' | 'bad' | 'warn'; head: string; rest: string } {
  const edge = t.filter((q) => q.edge), sure = t.some((q) => !q.is.pass && !q.edge), miss = sure ? t.filter((q) => !q.is.pass).length : 0, broke = t.filter((q) => q.turn === 'broke').length, /* the number is the one that the check will give: a line a hair under its limit is missed there too */ counts = tried ? 'Take the option and check, to make it count.' : 'Check to make it count.', ok = t.every((q) => q.is.pass);
  const on = edge.length ? `${edge.map((q) => `“${q.label}”`).join(' and ')} ${edge.length > 1 ? 'stand' : 'stands'} right on ${edge.length > 1 ? 'their limits' : 'its limit'}` : '';
  if (miss) return { ok, tone: 'bad', head: `Forecast: ${miss} of ${t.length} lines would be missed`, rest: `${broke ? `, ${broke === miss ? (broke === 1 ? 'and it was met' : 'and all were met') : `${broke} of them met`} at the last check` : ''}.${on ? ` ${on}.` : ''} ${counts}` };
  if (on) return { ok, tone: 'warn', head: `Forecast: ${on}.`, rest: ` The ${t.length - edge.length === 1 ? 'other line' : `other ${t.length - edge.length} lines`} would be met.${edge.some((q) => just.includes(q.label)) ? ' A batch needs more spare than that.' : ''} ${counts}` };
  if (just.length) return { ok: true, tone: 'warn', head: `Forecast: every line would be met, ${just.map((l) => `“${l}”`).join(' and ')} only just.`, rest: ` ${counts}` }; // `just`: the labels of the lines that are met with too little spare for the batch
  return { ok: true, tone: 'ok', head: 'Forecast: every line would be met.', rest: tried || risk ? ` ${counts}` : ' The check makes it count, and says whether the batch would be taken.' };
}

/** What a change brings in points, behind the head of the forecast: a size that was typed said only that every line would be met, and whether it had paid came with the next check. `was`: what the offer of the last check is worth, or null where that
 * check missed a line, which has no offer. `is`: Forecast.worth. '' without one, or where a line would be missed. */
export function sayGain(t: Turned[], is: number | null, was: number | null): string {
  if (is === null || !t.every((q) => q.is.pass)) return ''; const by = was === null ? 0 : apart(is, was, tenths), on = `${is.toFixed(1)} on paper`;
  return was === null ? `On paper it would be worth about ${is.toFixed(1)} points.` : !by ? `It brings no points: ${on}, as now.` : by > 0 ? `It brings about +${by.toFixed(1)} points: ${on}.` : `It costs about ${Math.abs(by).toFixed(1)} points: ${on}.`;
}

/**
 * One question is out at a time, and while it is, only the newest waits: what waited before it is dropped, so a drag never piles work up. `send` starts the work, and `heard` brings its answer back.
 * `drop()`: nobody wants an answer any more (a check was made, or the change was taken back); the one that is out is then not told. `wanted(n)`: for work in steps, to end early.
 */
export function makeAsker<Q, A>(send: (n: number, q: Q) => void, tell: (a: A, q: Q) => void) {
  let n = 0, out: { n: number; q: Q; wanted: boolean } | null = null, next: { q: Q } | null = null;
  const go = (q: Q) => { out = { n: ++n, q, wanted: true }; send(out.n, q); };
  return {
    ask(q: Q) { if (out) next = { q }; else go(q); },
    heard(k: number, a: A) { if (!out || k !== out.n) return; const { q, wanted } = out, w = next; out = next = null; if (w) go(w.q); if (wanted) tell(a, q); },
    drop() { next = null; if (out) out.wanted = false; },
    wanted: (k: number) => out?.n === k && out.wanted,
    /** The question that is out, to ask it another way when the first way has failed. */
    get out() { return out ? { n: out.n, q: out.q } : null; },
    get busy() { return !!next || !!out?.wanted; },
  };
}

// ---- marks ----
/** The short name of a line, for a mark beside a row. Within one order no two are alike. */
/** A case that holds more than twice what is asked for: no fault, but every millimetre of it is paid for and weighs. The row of the wall says so while it is changed. */
export const farOver = (key: string, c: Pick<Check, 'pass' | 'value' | 'limit'>): boolean => key === 'burst' && c.pass && parseFloat(c.value) > 2 * parseFloat(c.limit.replace(/[^\d.]/g, ''));
export const shortOf = (key: string, label = key) => (LINE_NAMES as Record<string, LineName>)[key]?.short ?? label;
/** What a change does to another line. 'meets': missed, and met with it. 'breaks': met, and missed with it. 'worse': missed, and further off with it. 'leaves': missed, and as it is. */
export interface Mark { kind: 'meets' | 'breaks' | 'worse' | 'leaves'; key: string; label: string; short: string; /** The mark in a whole sentence, for a pointer that rests on it and for a screen reader. */ says: string }
const SAYS: Record<Mark['kind'], (l: string) => string> = { meets: (l) => `“${l}” would be met too`, breaks: (l) => `“${l}” is met now, and would be missed`, worse: (l) => `“${l}” is missed, and would be further off`, leaves: (l) => `“${l}” stays missed` };
/** The marks of one answer. `missed`: the lines that the check found missed, with the one that was asked about, which gets no mark: the row is enough for it. */
export function marksOf(a: Pick<Advice, 'breaks' | 'worse' | 'meets'>, missed: { key: string; label: string }[], asked: string): Mark[] {
  const mark = (kind: Mark['kind'], q: { key: string; label: string }): Mark => ({ kind, key: q.key, label: q.label, short: shortOf(q.key, q.label), says: SAYS[kind](q.label) }), others = missed.filter((q) => q.key !== asked), met = others.filter((q) => a.meets.includes(q.label));
  return [...met.map((q) => mark('meets', q)), ...a.breaks.map((q) => mark('breaks', q)), ...a.worse.map((q) => mark('worse', q)), ...others.filter((q) => !met.includes(q) && !a.worse.some((w) => w.key === q.key)).map((q) => mark('leaves', q))];
}
