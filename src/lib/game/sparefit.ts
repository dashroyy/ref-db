// A line that is met only just (justOf in forecast.ts) needs more spare than it has, and the page said so without a number: "more insulation", 0.1 mm a press, while the hottest place moved between the tube and
// the ends and each row sent the player to the other. This works out the sizes that give the line its spare, as "Fit the wall" does for the wall: for the heat the two thicknesses of the insulation together,
// for the push the length of the charge. It changes nothing: the page offers the sizes as a target and as one key. No page in here.
//
//   spareFitSteps(d, o, j, missed?, terms?)   in small jobs, one check each: the sizes, the design with them, what the line reads then, and the lines that it would break
//   spareFit(d, o, j)        the same at once, for the tests
//                            Another line that the motor meets now is kept: the charge or the throat goes along with the insulation where it would be lost
//   fitSays(f)               "Insulation 1.7 → 1.9 mm, at the ends 5.7 → 6.3 mm", for the key
import { burnBackOf, FIELDS, getField, reviewSteps, setField, type Check, type Order, type Review } from './contract.ts';
import type { Just } from './forecast.ts';
import type { MotorDesign } from './motor.ts';
import { planOf, shareLost, type Terms } from './making.ts';
import { hotAtEnds } from './usual.ts';

/** `rows`: the sizes that it changes, with their names on the page. `after`: what the line reads with them. `done`: the line has its spare. `breaks`: lines that the motor meets now and would miss with these sizes. */
export interface SpareFit { key: 'heat' | 'impulse'; target: number; unit: string; rows: { size: string; word: string; from: number; to: number; unit: string }[]; design: MotorDesign; after: number; done: boolean; breaks: string[]; /** The share of the batch that is lost on paper, as it is and with these sizes. Absent without a batch to ask about, and for a line that is missed. */ lost?: { was: number; is: number } }
const WORDS: Record<string, string> = { insulation: 'Insulation', endInsulation: 'at the ends', grainLength: 'Charge length', throatD: 'Throat' }, MOST = 12, MEND = 8; // checks at the most: each is some tens of ms
const field = (key: string) => FIELDS.find((f) => f.key === key)!, up = (v: number, step: number) => +(Math.ceil(v / step - 1e-9) * step).toFixed(4);
/** The burst has no single number of spare (forecast.ts), and the wall has its own fit on Make: null. Null too where the line is not met, or no size of the range is enough. */
/** GAME: the spare that a missed case temperature is fitted with, as a share of its limit: about what a batch takes (3 to 5 °C at 150 °C). The batch's own number is known only once the line is met. */
export const RED_SPARE = 0.03;
/** `missed`: the line is missed now (the case temperature in red): the fit brings it under its limit with `j.spare` to spare. Two rows traded the hottest place there, 0.1 mm a press, and each sent the player to the other. */
export function* spareFitSteps(d: MotorDesign, o: Order, j: Pick<Just, 'key' | 'spare'>, missed = false, t?: Terms): Generator<void, SpareFit | null> {
  if (j.key === 'burst' || !j.spare) return null; const look = function* (e: MotorDesign): Generator<void, Review> { const r = yield* reviewSteps(e, burnBackOf(e), o); yield; return r; }, of = (r: Review) => r.checks.find((c) => c.key === j.key) as Check | undefined;
  const first = yield* look(d), c0 = of(first); if (!c0 || c0.pass === missed) return null; const heat = j.key === 'heat', target = heat ? c0.need - j.spare : c0.need + j.spare, enough = (c: Check) => (heat ? c.is <= target : c.is >= target);
  let e = d, r = first; const last = new Map<string, { v: number; is: number }>();
  for (let i = 0; i < MOST && !enough(of(r)!); i++) {
    const c = of(r)!, key = !heat ? 'grainLength' : hotAtEnds(c) ? 'endInsulation' : 'insulation', f = field(key), v = getField(e, key), gap = Math.abs(c.is - target), was = last.get(key);
    // what one mm buys is learnt from the last step of the same size; before that a tenth more of it is tried. A step never more than four tenths, so that a wrong guess stays small
    const gain = was && v !== was.v ? Math.abs((c.is - was.is) / (v - was.v)) : 0, by = Math.min(0.4 * v, Math.max(f.step, gain > 0 ? (1.08 * gap) / gain : 0.1 * v)), to = Math.min(f.max, up(v + by, f.step)); if (!(to > v)) break; // the end of its range
    last.set(key, { v, is: c.is }); e = setField(e, key, to); r = yield* look(e); if (!of(r)) break;
  }
  // enough: now as little as will do. Each size that was moved goes back a step at a time while the line keeps its spare, three tries in all
  for (let n = 0, moved = true; n < 3 && moved && of(r) && enough(of(r)!); ) { moved = false; for (const key of ['endInsulation', 'insulation', 'grainLength']) { const f = field(key), v = getField(e, key); if (n >= 3 || !(v - f.step > getField(d, key) + 1e-9)) continue; const back = setField(e, key, +(v - f.step).toFixed(4)), q = yield* look(back); n++; if (of(q) && enough(of(q)!)) { e = back; r = q; moved = true; } } }
  // thicker insulation leaves less room for the charge, and the thinner charge burns otherwise: a motor that stood close to another limit lost that line by it. So the size that moves that line goes along, a little at
  // a time: the charge gets longer, and a wider throat lowers the pressure. Where that does not keep every line that was met, the fit stays as it was, and says what it would cost
  const lostBy = (q: Review) => first.checks.filter((c) => c.pass && !q.checks.find((x) => x.key === c.key)?.pass).map((c) => q.checks.find((x) => x.key === c.key)).filter((c): c is Check => !!c), good = (q: Review) => !!of(q) && enough(of(q)!);
  if (e !== d && good(r) && lostBy(r).length) {
    let g = e, q = r; for (let n = 0; n < MEND; n++) {
      const off = lostBy(q); if ((good(q) && !off.length) || off.some((c) => c.key !== 'impulse' && c.key !== 'burst')) break; const was = g;
      for (const c of off) { const key = c.key === 'burst' ? 'throatD' : 'grainLength', f = field(key), v = getField(g, key), by = ((c.need / c.is) * 1.001) ** (key === 'throatD' ? 1 / 3 : 1) /* the pressure falls faster than the opening grows */, to = Math.min((f.wide ?? [f.min, f.max])[1], up(v * by, f.step)); if (to > v) g = setField(g, key, to, true); }
      if (!good(q)) { const key = heat ? (hotAtEnds(of(q)!) ? 'endInsulation' : 'insulation') : 'grainLength', f = field(key); g = setField(g, key, Math.min((f.wide ?? [f.min, f.max])[1], up(getField(g, key) + f.step, f.step)), true); }
      if (g === was) break; q = yield* look(g); if (!of(q)) break;
    }
    if (good(q) && !lostBy(q).length) { e = g; r = q; }
  }
  const c = of(r); if (!c || e === d) return null; const rows = ['insulation', 'endInsulation', 'grainLength', 'throatD'].filter((k) => getField(e, k) !== getField(d, k)).map((k) => ({ size: k, word: WORDS[k], from: getField(d, k), to: getField(e, k), unit: field(k).unit ?? 'mm' }));
  // spare for this line can cost another what it gains: a longer charge burns hotter and longer, and the batch of a player lost one in 41 after the key and one in 47 before it. So the whole batch is asked too
  const lostOf = (q: MotorDesign) => shareLost(planOf(q, burnBackOf(q), t!)); let lost: SpareFit['lost']; if (t && !missed) { const was = lostOf(d); yield; lost = { was, is: lostOf(e) }; yield; }
  return { ...(lost ? { lost } : {}), key: j.key, target, unit: heat ? '°C' : 'kN·s', rows, design: e, after: c.is, done: enough(c), breaks: first.checks.filter((q) => q.pass && !r.checks.find((x) => x.key === q.key)?.pass).map((q) => q.label) };
}
export function spareFit(d: MotorDesign, o: Order, j: Pick<Just, 'key' | 'spare'>, missed = false, t?: Terms): SpareFit | null { const s = spareFitSteps(d, o, j, missed, t); for (;;) { const q = s.next(); if (q.done) return q.value; } }
const mm = (v: number, unit: string) => `${unit === 'mm' && v < 100 ? (Math.abs(v * 10 - Math.round(v * 10)) > 1e-6 ? v.toFixed(2) : v.toFixed(1)) : Math.round(v).toLocaleString('en-GB')}`;
const low = (s: string) => `${s[0].toLowerCase()}${s.slice(1)}`;
/** The sizes of a fit in a few words: for the key, and with `short` for the strip ("Insulation: try 1.9 mm, at the ends 6.3 mm"). */
export const fitSays = (f: Pick<SpareFit, 'rows'>, short = false): string => f.rows.map((r, i) => (short ? `${i ? low(r.word) : `${r.word[0].toUpperCase()}${r.word.slice(1)}: try`} ${mm(r.to, r.unit)} ${r.unit}` : `${i ? low(r.word) : `${r.word[0].toUpperCase()}${r.word.slice(1)}`} ${mm(r.from, r.unit)} → ${mm(r.to, r.unit)} ${r.unit}`)).join(', ');
/** May the fit be offered as one key? It gives the line its spare, breaks no other line, and the batch loses fewer motors with it. */
export const fitOffered = (f: SpareFit | null | undefined): f is SpareFit => !!f && f.done && !f.breaks.length && f.rows.length > 0 && !(f.lost && f.lost.is >= f.lost.was);
/** What a line has of spare now, in its unit: "2 °C", "0.7 kN·s". Rounded down: it is what the motor has for sure. */
export const hasSays = (c: Pick<Check, 'key' | 'is' | 'need'>): string => (c.key === 'heat' ? (c.need - c.is < 1 ? 'under 1 °C' : `${Math.floor(c.need - c.is + 1e-9)} °C`) : c.key === 'impulse' ? `${(Math.max(0, Math.floor(10 * (c.is - c.need) + 1e-9)) / 10).toFixed(1)} kN·s` : '');
/** For the foot of the bench, in the place of the green “Every line is met”: the head, one sentence with the spare that the batch takes and the spare that the line has, and the rows that move it. */
export const justHead = (labels: string[]) => `Every line is met, but ${labels.map((l) => `“${l}”`).join(' and ')} only just.`;
export const justSay = (j: Pick<Just, 'key' | 'spare' | 'unit'>, has: string, qty: number): string => (j.spare && has ? `A batch of ${qty.toLocaleString('en-GB')} needs about ${j.unit === ' °C' ? Math.max(1, Math.ceil(j.spare)) : (Math.ceil(j.spare * 10) / 10).toFixed(1)}${j.unit} of spare, and this motor has ${has}.` : `In a batch of ${qty.toLocaleString('en-GB')} some motors would not hold.`);
