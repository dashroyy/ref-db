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
import { hotterBy, sampleTemp, type Basis } from './make.ts';
import { CHANCE, chanceWord, percent, planOf, soundOf, type Terms } from './making.ts';
import type { MotorDesign } from './motor.ts';
import { lostOf, type Lost } from './path.ts';
import type { Plan } from './plan.ts';

/** A line as a forecast has it: a line of the check, with its working, so that the heat can say where it is hottest. */
export type Fore = Check;
/**
 * What a forecast brings back of a check. `weakest`: the part that goes first in the hottest firing, which decides the rows that move the line on the burst.
 * `lost`: what the batch would lose (lostOf of path.ts), from the plan that the check itself works out a moment after it: the same 2,500 motors on paper, so a caution in a forecast is the caution of the
 * check. Null: not worked out, because no batch was given (`t`). `just`: the lines that are met with too little spare for the scatter of the batch.
 */
export interface Forecast { checks: Fore[]; weakest: Review['hot']['weakest']; lost: Lost | null; just: Just[] }
/** The risk of the batch: its plan (five firings for the basis, 16 to 33 ms, and the motors on paper, 5 to 15 ms). It is the plan of making.ts, kept there, so the page that asks again gets the same one. */
const risked = (d: MotorDesign, bb: BurnBack, t: Terms | undefined, checks: Fore[]): Pick<Forecast, 'lost' | 'just'> => { if (!t) return { lost: null, just: [] }; const p = planOf(d, bb, t); return { lost: lostOf(d, p), just: justOf(soundOf(d, bb, t).b, p, checks) }; };
/** `t`: the batch of the order, for the risk. Without it the forecast speaks of the lines alone. */
export const forecastOf = (d: MotorDesign, o: Order, bb: BurnBack = burnBackOf(d), t?: Terms): Forecast => { const r = review(d, bb, o); return { checks: r.checks, weakest: r.hot.weakest, ...risked(d, bb, t, r.checks) }; };
/** Each step is one firing or the heat: 3 to 11 ms on a desktop. The risk comes last, in one piece of 25 to 45 ms: a page that works in steps leaves it out while a hand is on a size. */
export function* forecastSteps(d: MotorDesign, o: Order, bb: BurnBack = burnBackOf(d), t?: Terms): Generator<void, Forecast> { const r = yield* reviewSteps(d, bb, o); yield; return { checks: r.checks, weakest: r.hot.weakest, ...risked(d, bb, t, r.checks) }; }

// ---- met, but only just ----
/**
 * A line that is met with too little spare for the scatter of its batch. The motors of a batch differ (burn rate, burning area, throat), and the customer fires them on any day of the order, so a line that
 * the drawing meets by a hair is missed by some of them. `share`: of the motors, on paper. `spare`: what the line needs over its limit so that the chance that any motor of the batch misses it is no longer
 * high (CHANCE.dear, the word of making.ts), in the unit of the line: a property of the batch, whatever the design. Null where the scatter has no single number (the burst).
 */
export interface Just { key: 'impulse' | 'heat' | 'burst'; share: number; spare: number | null; unit: string }
/** The inverse of the normal distribution (Acklam), good to 1e-9: for a scatter that is the same every time. */
function probit(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572], c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], e = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((e[0] * q + e[1]) * q + e[2]) * q + e[3]) * q + 1); } if (p > 1 - 0.02425) return -probit(1 - p);
  const q = p - 0.5, r = q * q; return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
const MOTORS = 2000, lerp3 = (b: Basis, v: number[], T: number) => { const i = T <= b.temps[1] ? 0 : 1, w = b.temps[i + 1] - b.temps[i], k = w > 0 ? (T - b.temps[i]) / w : 0; return v[i] + k * (v[i + 1] - v[i]); }, bent = (b: Basis, v: number[], T: number) => { const w = b.temps[2] - b.temps[1], x = w > 0 ? (T - b.temps[1]) / w : 0; return v[1] + (x * (v[2] - v[0])) / 2 + x * x * ((v[2] + v[0]) / 2 - v[1]); };
/** The share of a batch from which on a line is called "only just": with it, the chance that at least one of the `qty` motors misses the line is high. */
export const justShare = (qty: number) => 1 - (1 - CHANCE.dear) ** (1 / Math.max(1, qty));
export function justOf(b: Basis, p: Pick<Plan, 'qty' | 'risk'>, checks: Pick<Check, 'key' | 'is' | 'need' | 'pass'>[]): Just[] {
  const out: Just[] = [], q0 = justShare(p.qty), line = (key: string) => checks.find((c) => c.key === key && c.pass), z = (i: number) => probit(((i + 0.5) * 0.7548776662466927) % 1 || 0.5), at = (sorted: number[], share: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(share * sorted.length)))];
  // the impulse: the day of the firing, and the scatter of rate, throat and area with the powers of this motor (as robustness of make.ts has them)
  const imp = line('impulse'); if (imp) { const sd = Math.hypot(b.iRate * SCATTER.rate, b.iRate * SCATTER.throat, b.iArea * SCATTER.area), all = Array.from({ length: MOTORS }, (_, i) => (lerp3(b, b.impulse, sampleTemp(b, i)) * Math.exp(sd * z(i))) / 1e3).sort((x, y) => x - y), share = all.filter((v) => v < imp.need).length / MOTORS; if (share >= q0) out.push({ key: 'impulse', share, spare: Math.max(0, imp.is - at(all, q0)), unit: ' kN·s' }); }
  // the heat of the case: the day, a faster burn of some motors, and insulation that holds less well than drawn
  const heat = line('heat'), hottest = b.walls.map((w) => w.sound.peak), quick = b.fast ? (b.fast.peak - hottest[1]) / 0.02 : 0, hotter = hotterBy(b), z2 = (i: number) => probit(((i + 0.5) * 0.5698402909980532) % 1 || 0.5); if (heat) { const all = Array.from({ length: MOTORS }, (_, i) => bent(b, hottest, sampleTemp(b, i)) + quick * SCATTER.rate * z(i) + hotter(1 + SCATTER.insul * Math.max(-3, Math.min(3, z2(i))))).sort((x, y) => x - y), share = all.filter((v) => v > heat.need).length / MOTORS; if (share >= q0) out.push({ key: 'heat', share, spare: Math.max(0, at(all, 1 - q0) - heat.is), unit: ' °C' }); }
  // the burst: the motors that the plan loses although nothing hides in them
  if (line('burst') && p.risk.by.design >= q0) out.push({ key: 'burst', share: p.risk.by.design, spare: null, unit: '' });
  return out;
}
/** The line of the order that a cause of loss belongs to, where it is a matter of spare. A flaw or a fault of the charge is looked for on Make, and has no line. */
export const lineOfLoss = (l: Pick<Lost, 'key' | 'back'> | null): string | null => (l?.back ? ({ short: 'impulse', heat: 'heat', design: 'burst' } as Record<string, string>)[l.key] ?? null : null);
const about = (v: number, unit: string) => `${unit === ' °C' ? Math.max(1, Math.ceil(v)) : (Math.ceil(v * 10) / 10).toFixed(1)}${unit}`;
/** The spare that the batch takes, in a few words: for the row of a size. '' where the scatter has no single number. */
export const spareSays = (j: Just): string => (j.spare ? `A batch like this needs about ${about(j.spare, j.unit)} of spare ${j.key === 'heat' ? 'under' : 'over'} the limit.` : '');
/** In one sentence or two, under the line. It names the scatter of the batch and the spare that it takes, never a row and never which way to turn one. `qty`: the motors of the batch. */
export const sayJust = (j: Just, qty: number): string => { const any = 1 - (1 - j.share) ** qty; return `Met, but only just: the chance that one of the ${qty} motors ${j.key === 'impulse' ? 'falls short of it' : j.key === 'heat' ? 'passes it' : 'does not hold'} is ${chanceWord(any)}, ${percent(any)}. Motors differ, and so do the days of the order.${spareSays(j) ? ` ${spareSays(j)}` : ''}`; };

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
 * speaks of the lines alone, and says that the check decides whether the batch would be taken. A line on its limit is named as that and counted with neither side, so the sentence stands still while
 * another size is dragged. `tone`: how the head is painted.
 */
export function sayFore(t: Turned[], tried = false, risk = false, just: string[] = []): { ok: boolean; tone: 'ok' | 'bad' | 'warn'; head: string; rest: string } {
  const edge = t.filter((q) => q.edge), miss = t.filter((q) => !q.is.pass && !q.edge).length, broke = t.filter((q) => q.turn === 'broke' && !q.edge).length, counts = tried ? 'Take the option and check, to make it count.' : 'Check to make it count.', ok = t.every((q) => q.is.pass);
  const on = edge.length ? `${edge.map((q) => `“${q.label}”`).join(' and ')} ${edge.length > 1 ? 'stand' : 'stands'} right on ${edge.length > 1 ? 'their limits' : 'its limit'}` : '';
  if (miss) return { ok, tone: 'bad', head: `Forecast: ${miss} of ${t.length} lines would be missed`, rest: `${broke ? `, ${broke === miss ? (broke === 1 ? 'and it was met' : 'and all were met') : `${broke} of them met`} at the last check` : ''}.${on ? ` ${on}.` : ''} ${counts}` };
  if (on) return { ok, tone: 'warn', head: `Forecast: ${on}.`, rest: ` The ${t.length - edge.length === 1 ? 'other line' : `other ${t.length - edge.length} lines`} would be met.${edge.some((q) => just.includes(q.label)) ? ' A batch needs more spare than that.' : ''} ${counts}` };
  if (just.length) return { ok: true, tone: 'warn', head: `Forecast: every line would be met, ${just.map((l) => `“${l}”`).join(' and ')} only just.`, rest: ` ${counts}` }; // `just`: the labels of the lines that are met with too little spare for the batch
  return { ok: true, tone: 'ok', head: 'Forecast: every line would be met.', rest: tried || risk ? ` ${counts}` : ' The check makes it count, and says whether the batch would be taken.' };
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
const SHORT: Record<string, string> = { impulse: 'Impulse', area: 'Area', burst: 'Burst', heat: 'Case heat', nozzle: 'Exit', port: 'Port', length: 'Length', ash: 'Particles', burnMin: 'Time', burnMax: 'Time', wear: 'Wear', skin: 'Outside', boost: 'Boost', sustain: 'Evenness', tail: 'Tail', thrust: 'Thrust' };
export const shortOf = (key: string, label = key) => SHORT[key] ?? label;
/** What a change does to another line. 'meets': missed, and met with it. 'breaks': met, and missed with it. 'worse': missed, and further off with it. 'leaves': missed, and as it is. */
export interface Mark { kind: 'meets' | 'breaks' | 'worse' | 'leaves'; key: string; label: string; short: string; /** The mark in a whole sentence, for a pointer that rests on it and for a screen reader. */ says: string }
const SAYS: Record<Mark['kind'], (l: string) => string> = { meets: (l) => `“${l}” would be met too`, breaks: (l) => `“${l}” is met now, and would be missed`, worse: (l) => `“${l}” is missed, and would be further off`, leaves: (l) => `“${l}” stays missed` };
/** The marks of one answer. `missed`: the lines that the check found missed, with the one that was asked about, which gets no mark: the row is enough for it. */
export function marksOf(a: Pick<Advice, 'breaks' | 'worse' | 'meets'>, missed: { key: string; label: string }[], asked: string): Mark[] {
  const mark = (kind: Mark['kind'], q: { key: string; label: string }): Mark => ({ kind, key: q.key, label: q.label, short: shortOf(q.key, q.label), says: SAYS[kind](q.label) }), others = missed.filter((q) => q.key !== asked), met = others.filter((q) => a.meets.includes(q.label));
  return [...met.map((q) => mark('meets', q)), ...a.breaks.map((q) => mark('breaks', q)), ...a.worse.map((q) => mark('worse', q)), ...others.filter((q) => !met.includes(q) && !a.worse.some((w) => w.key === q.key)).map((q) => mark('leaves', q))];
}
