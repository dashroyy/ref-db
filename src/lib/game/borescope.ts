// What a look into the port can find, and when it pays. A borescope sees the cracks that are open to the port, fine ones too, and nothing of the bond to the case. But a crack harms a motor only if it runs at
// ignition, and how deep it has to be for that hangs on the motor. So the page says it with the numbers of this one: how many charges have a crack, how many of those would run, and how many have a bad bond.
// Everything here is worked out with the functions of make.ts, which also make the batch. Nothing is new in it, and nothing is drawn by luck.
import { crackChance, crackLimit, chargeChance, isWound, makeOf, setMake, type Basis } from './make.ts';
import { badOf, isLooseIn } from './mount.ts';
import type { MotorDesign } from './motor.ts';
import { normCdf } from '../ndt.ts';
import { knownPlan, knownSound, type Terms } from './making.ts';

/** Shares of the charges as they are cast. `cracks` and `bonds`: with a crack, and with a bad bond. `run`: with a crack that goes through to the case, on a day anywhere in the range. `seen`: of `run`, what a borescope finds and what an X-ray finds. `from`: the depth, mm, from which a crack runs on the coldest and on the hottest day. */
export interface Odds { cracks: number; bonds: number; run: number; seen: { bore: number; xray: number }; from: [cold: number, hot: number] }
const MED = 0.012, SD = 0.8, BOND = 0.03, DAYS = 11, STEPS = 60; // the depth of a crack ÷ the diameter, and the share of bad bonds, as in newCharge (a test holds the two together)
/** Null for a charge whose cracks cannot run: an end burner, loose sticks, and a charge that is loose in its case. */
export function oddsOf(d: MotorDesign, b: Basis): Odds | null {
  if (d.port.kind === 'end' || d.port.kind === 'sticks' || isLooseIn(d)) return null; const cracks = crackChance(d, b), at = (T: number) => crackLimit(d, b, T), web = b.bb.web; let run = 0, bore = 0, xray = 0;
  for (let i = 0; i < DAYS; i++) { const T = b.cold + ((b.hot - b.cold) * (i + 0.5)) / DAYS, need = Math.min(web, at(T) || 0); for (let j = 0; j < STEPS; j++) { const g = -3 + (6 * (j + 0.5)) / STEPS, w = (normCdf(g + 3 / STEPS) - normCdf(g - 3 / STEPS)) / DAYS, depth = Math.min(web, MED * d.caseOd * Math.exp(SD * g)); if (depth < need) continue; const f = { kind: 'crack' as const, depth, share: 0.5 }; run += w; bore += w * chargeChance('bore', d, f).bore; xray += w * chargeChance('xray', d, f).xray; } }
  return { cracks, bonds: BOND * badOf(d), run: cracks * run, seen: { bore: run ? bore / run : 0, xray: run ? xray / run : 0 }, from: [at(b.cold), at(b.hot)] };
}
/** Is there something for a borescope to find beside an X-ray: cracks that would run and that the X-ray misses, in 2 or more of 1,000 charges (game value)? */
export const adds = (d: MotorDesign, b: Basis): boolean => { const o = oddsOf(d, b); return !!o && 1000 * o.run * (1 - o.seen.xray) * o.seen.bore >= 2; };
/** Of 1,000 motors, how many a borescope has to save before the page says that it pays. A game value. */
export const WORTH = 4;
/** What a borescope saves of 1,000 motors, alone and beside an X-ray: from the plans of this motor with each inspection, as they stand beside the options. Null until all four are worked out. */
export function savedBy(d: MotorDesign, t: Terms): { alone: number; beside: number } | null {
  const [none, bore, xray, both] = (['none', 'bore', 'xray', 'both'] as const).map((charge) => knownPlan(makeOf(d).charge === charge ? d : setMake(d, { charge }), t)?.risk.lost); return none === undefined || bore === undefined || xray === undefined || both === undefined ? null : { alone: 1000 * (none - bore), beside: 1000 * (xray - both) };
}
/** A few sentences beside the inspections of the charge: what a borescope can find in this motor, what it cannot, and whether it pays. Empty while the plans are not worked out yet. */
export function sayBore(d: MotorDesign, t: Terms): string {
  const s = knownSound(d, t), saved = s && savedBy(d, t); if (!s || !saved) return ''; const o = oddsOf(d, s.b), n = (v: number) => (v < 0.5 ? 'none' : `about ${Math.round(v)}`), pays = Math.max(saved.alone, saved.beside) >= WORTH, wound = isWound(d), from = o ? Math.min(o.from[0] || 0, s.b.bb.web) : 0;
  const start = !o ? `A borescope sees cracks in the port${d.port.kind === 'end' ? ' and in the burning face' : ''}, but in this charge nothing stretches a crack open, so it does not run to the case.` : `Of 1,000 charges like this one ${n(1000 * o.cracks)} have a crack and ${n(1000 * o.bonds)} a bad bond (game values). A crack is dangerous if it runs to the case at ignition: here from a depth of ${from < 1 ? from.toFixed(2) : from.toFixed(1)} mm on the coldest day, and ${1000 * o.run < 0.5 ? 'hardly any is so deep' : `over all days ${n(1000 * o.run)} would`}. A borescope sees cracks, and never a bad bond.`;
  const count = `So it saves ${n(saved.alone)} of 1,000 motors alone, and ${n(saved.beside)} beside an X-ray.`;
  return `${start} ${count} ${pays ? (wound ? 'It pays here: a wound case gives more than metal, the port stretches, and fine cracks run that an X-ray misses.' : 'It pays here, where fine cracks run that an X-ray misses.') : `${o ? 'It turns down harmless cracks too, and those charges are cast again, which takes its days. ' : ''}It does not pay here${wound ? '' : '. It does where fine cracks run, as in many wound cases, which give more than metal and let the port stretch'}.`}`;
}
