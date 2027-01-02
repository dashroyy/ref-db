// The levers of the cost. "Cost of one motor" is a table of rows, and each row is set by a few choices of the player. Here each row names them, so that the page can lead there, the largest row first. And one
// sentence says which single choice would save the most on this very motor, as the lists do for points. No page in here.
//
//   COST                       the one name of the thing, everywhere
//   ranked(bill, qty)          the rows of the bill with what has to be done again, the largest first: £ for one motor
//   leversOf(row, d)           the choices and sizes that set a row, the one that moves it most first. Every one is on the page for this motor
//   for (const _ of savingSteps(d, bb, t, charge))   looks for the single choice that saves most (some 0.1 s a step). Returns it, or null when none saves anything without a price elsewhere
//   saysSaving(s)              that choice in one sentence
//
// A saving counts only if the motor still meets every line of the order with it, the batch would still be taken, and the bid is worth no fewer points on paper: an inspection that is left out saves money too,
// and loses the batch. So the search first sorts every option by what the bare bill says (no firing, under a millisecond each), and then tries only the best few in earnest, with the fair swap of the lists.
import type { BurnBack } from '../grain.ts';
import { burnBackOf, fieldsOf } from './contract.ts';
import { billOf, type Bill } from './cost.ts';
import { addedIn, choicesOf as groupsOf, planOf, soundOf, type Terms } from './making.ts';
import { makeOf } from './make.ts';
import { massOf } from './mass.ts';
import type { MotorDesign } from './motor.ts';
import { PART_NAMES, choiceOf, choicesOf, offered, type Choice, type Part } from './options.ts';
import type { Place } from './places.ts';
import { tooMany } from './score.ts';
import { apart, tens, tenths } from './shown.ts';
import { linesFor, swap } from './swap.ts';
import { bidFrom, worthOf } from './worth.ts';

export const COST = 'Cost of one motor';
export interface Lever { word: string; to: Place }
/** The groups of Make by the names of their headings. */
export const MAKE_WORDS = { route: 'Route of the case', look: 'Inspection of the case', hip: 'Treatment of the printed case', proof: 'Proof test', charge: 'Inspection of the charge' } as const;
/** A choice by the name that the lists give it: its label alone would be "Material" three times. */
export const choiceWord = (c: Choice) => ({ Material: `${PART_NAMES[c.part]} material`, 'One thickness or two': 'Insulation: one thickness or two', Insert: 'Throat insert', Shape: 'Cone shape', 'Front end': 'Front end', Joint: 'Closure joint', 'How it is held': 'How the charge is held' })[c.label] ?? c.label;
const made = (k: keyof typeof MAKE_WORDS) => (): Lever[] => [{ word: MAKE_WORDS[k], to: { make: k } }];
const pick = (key: string) => (d: MotorDesign): Lever[] => { const c = choiceOf(key); return choicesOf(c.part, d).includes(c) ? [{ word: choiceWord(c), to: { part: c.part, choice: key } }] : []; };
/** A size by a name that says its part too: inside its pane the insulation is only "Thickness". */
const SIZES: Record<string, string> = { wall: 'Wall', insulation: 'Insulation thickness', grainLength: 'Charge length' };
const size = (part: Part, key: string) => (d: MotorDesign): Lever[] => (fieldsOf(d, false).some((q) => q.key === key) ? [{ word: SIZES[key], to: { part, size: key } }] : []);
/** What sets each row, the heaviest lever first. `again`: what has to be done again comes from how the case is made and what the inspections find. */
const ROWS: Record<string, ((d: MotorDesign) => Lever[])[]> = {
  case: [made('route'), pick('caseMat'), size('case', 'wall')], heat: [made('route'), (d) => (makeOf(d).route === 'lpbf' ? made('hip')() : [])], look: [made('look')], proof: [made('proof')], insulation: [pick('insul'), size('insulation', 'insulation'), pick('zones')], charge: [pick('propellant'), pick('port'), pick('mount')], chargeLook: [made('charge')], grid: [pick('port')],
  nozzle: [pick('insert'), pick('coneMat'), pick('nozzles')], front: [pick('front'), pick('lid'), pick('endring')], closures: [pick('joint'), pick('closureMat'), pick('sealMat')], assembly: [size('charge', 'grainLength')], again: [made('route'), made('look'), made('charge')],
};
export const leversOf = (row: string, d: MotorDesign): Lever[] => (ROWS[row] ?? []).flatMap((of) => of(d));

export interface CostRow { key: string; name: string; once: number; each: number; /** £ for one motor of the batch. */ one: number }
export function ranked(b: Bill, qty: number): CostRow[] {
  const n = Math.max(1, Math.round(qty)), again = b.rework / n; return [...b.rows.map((r) => ({ ...r, one: r.each + r.once / n })), ...(again >= 0.5 ? [{ key: 'again', name: 'Done again', once: 0, each: again, one: again }] : [])].filter((r) => r.once + r.each >= 0.5).sort((a, c) => c.one - a.one);
}

/** `saves`: £ for one motor, as the page rounds it. `points`: what the bid gains on paper with it, in tenths. `kind`: the choice, for the list that opens. */
export interface Saving { word: string; option: string; to: Place; saves: number; points: number }
/** The choices of the motor that a row of the bill hangs on. The shapes of the port and of the nozzle are left out: they are chosen for the thrust, not for the price. */
export const TRIED = ['caseMat', 'insul', 'zones', 'mount', 'propellant', 'insert', 'coneMat', 'joint', 'closureMat', 'sealMat', 'front', 'lid'];
export function* savingSteps(d: MotorDesign, bb: BurnBack, t: Terms, charge: number, most = 12): Generator<void, Saving | null> {
  const o = t.order; if (!o) return null; const p = planOf(d, bb, t), bare = (e: MotorDesign) => billOf(e, massOf(e, charge).parts, charge, t.qty, undefined, t.floor).one, base = bare(d), now = worthOf(o, bidFrom(massOf(d, charge).total, p));
  const all: { word: string; option: string; to: Place; of: () => MotorDesign; by: number }[] = [];
  for (const key of TRIED) { const c = choiceOf(key); if (!choicesOf(c.part, d).includes(c)) continue; for (const { option, no } of offered(c, d, o)) { if (no || option.v === c.now(d)) continue; const quick = key === 'caseMat' ? swap(d, c, option.v).design : c.set(d, option.v); if (quick !== d) all.push({ word: choiceWord(c), option: option.name, to: { part: c.part, choice: key }, of: () => swap(d, c, option.v).design, by: base - bare(quick) }); } }
  for (const g of groupsOf(d, addedIn(t))) for (const q of g.options) if (!q.chosen) all.push({ word: MAKE_WORDS[g.key], option: q.name, to: { make: g.key }, of: () => q.design, by: base - bare(q.design) });
  yield; let best: Saving | null = null;
  // the bare bill is a good guide and no more: so the best `most` are tried, and the search ends early once the next one promises less than half of what is found
  for (const c of all.filter((q) => q.by >= 10).sort((a, b) => b.by - a.by).slice(0, most)) {
    if (best && c.by < 0.5 * best.saves) break; const e = c.of(); if (!linesFor(e, o).pass) { yield; continue; } yield; const b2 = burnBackOf(e), p2 = planOf(e, b2, t); yield; if (tooMany(p2.lost, t.qty)) continue; // it would come back
    const saves = apart(p.cost, p2.cost, tens), points = apart(worthOf(o, bidFrom(massOf(e, soundOf(e, b2, t).b.charge).total, p2)), now, tenths); if (saves > 0 && points >= 0 && saves > (best?.saves ?? 0)) best = { word: c.word, option: c.option, to: c.to, saves, points };
  }
  return best;
}
/** All of it at once, for the tests. */
export function savingOf(d: MotorDesign, bb: BurnBack, t: Terms, charge: number, most = 12): Saving | null { const g = savingSteps(d, bb, t, charge, most); for (;;) { const s = g.next(); if (s.done) return s.value; } }
const pounds = (v: number) => `£${v.toLocaleString('en-GB')}`;
/** `head`: before the link. `link`: the words that lead to the choice. `tail`: after it. */
export const saysSaving = (s: Saving | null): { head: string; link: string; tail: string } => (s ? { head: 'The single choice that saves most: ', link: `${s.word}, ${s.option}`, tail: `. ${pounds(s.saves)} less for one motor${s.points > 0 ? `, and ${s.points.toFixed(1)} points more on paper` : ''}, with every line still met.` } : { head: 'No single choice makes it cheaper without a missed line, a batch sent back or fewer points. ', link: '', tail: 'The rows below still lead to what sets each.' });
