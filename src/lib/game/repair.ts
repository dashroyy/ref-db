// After a burst: how far the pressure was going, what the motor holds, and which single size would have held that same
// firing with the burst factor of the contract. For the card on the range.
import type { BurnBack } from '../grain.ts';
import { CONTRACT, boltRoom, boltSizes, burnBackOf, getField, rangeOf, setBolts, setField, FIELDS } from './contract.ts';
import { fire, metalOf, type FiringConditions, type MotorDesign, type Weak } from './motor.ts';

export interface Repair { part: 'case' | 'throat' | 'bolts'; text: string; design: MotorDesign }
export interface Why { peak: number; holds: number; weak: Weak; part: 'case' | 'bolts'; page: string; cause: string; repairs: Repair[] } // MPa

/** Burst pressure ÷ peak of a firing in the same conditions, if nothing could burst. */
export const marginOf = (d: MotorDesign, c: FiringConditions, bb: BurnBack = burnBackOf(d)) => { const f = fire(d, { ...c, holds: true }, bb); return { f, k: f.burstPressure / f.peak }; };

/** The first of a row of designs, from weak to strong, that is good enough. The row has to be in order. */
const first = (n: number, at: (i: number) => MotorDesign, ok: (d: MotorDesign) => boolean): MotorDesign | null => {
  if (n < 1 || !ok(at(n))) return null; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (ok(at(m))) b = m; else a = m; } return at(b);
};

export function whyItBurst(d: MotorDesign, c: FiringConditions, bb: BurnBack = burnBackOf(d), factor = CONTRACT.burstFactor): Why {
  const { f } = marginOf(d, c, bb), weak = f.weakest, repairs: Repair[] = [], good = (e: MotorDesign, same?: BurnBack) => marginOf(e, c, same ?? burnBackOf(e)).k >= factor;
  /** One field, step by step from its present value to the end of its range. */
  const field = (key: string) => { const q = FIELDS.find((v) => v.key === key)!, now = getField(d, key); return { n: Math.floor((rangeOf(q, d)[1] - now) / q.step + 1e-6), at: (i: number) => setField(d, key, now + i * q.step, true) }; };
  if (weak !== 'closure') {
    // A thicker wall makes the charge a little smaller. The strength is found first, for this peak, and then the whole firing is checked
    const w = field('wall'); for (let need = factor * f.peak, i = 0; i < 4; i++) {
      const e = first(w.n, w.at, (q) => fire(q, { ...c, holds: true }, bb).burstPressure >= need); if (!e) break;
      const { k } = marginOf(e, c); if (k >= factor) { repairs.push({ part: 'case', text: `a wall of ${e.wall.toFixed(2)} mm`, design: e }); break; } need *= (1.002 * factor) / k;
    }
    if (weak === 'dome') { const q = field('dome'), e = first(q.n, q.at, (v) => good(v, bb)); if (e) repairs.push({ part: 'case', text: `domes ${e.dome!.toFixed(2)} of their radius deep`, design: e }); }
  } else if (d.joint !== 'thread' && d.bolts) {
    const b = d.bolts, more = first(boltRoom(d, b.size) - b.n, (i) => setBolts(d, { n: b.n + i }), (e) => good(e, bb)), sizes = boltSizes(d).filter((s) => s > b.size), e = more ?? first(sizes.length, (i) => setBolts(d, { size: sizes[Math.max(0, i - 1)] }), (q) => good(q, bb));
    if (e) repairs.push({ part: 'bolts', text: `${e.bolts!.n} bolts of M${e.bolts!.size}`, design: e });
  }
  const t = field('throatD'), e = first(t.n, t.at, (q) => good(q, bb)); if (e) repairs.push({ part: 'throat', text: `a throat of ${e.throatD.toFixed(1)} mm`, design: e });
  const page = c.cracks ? 'make/grain-flaws' : c.weldFlaw && weak === 'case' ? 'make/ndt' : weak === 'closure' ? 'motor/closures' : metalOf(d).look === 'wound' ? 'motor/composite-cases' : 'motor/case-sizing';
  const cause = c.cracks ? 'The cracks added burning surface, so there was more gas.' : c.weldFlaw && weak === 'case' ? `The flaw left ${Math.max(0, d.wall - c.weldFlaw).toFixed(2)} mm of the wall of ${d.wall.toFixed(2)} mm.` : '';
  return { peak: f.peak, holds: f.burstPressure, weak, part: weak === 'closure' ? 'bolts' : 'case', page, cause, repairs };
}
const NAME: Record<Weak, string> = { case: 'case', dome: 'front dome', closure: 'aft closure' };
const sayFactor = (v: number) => (Math.abs(10 * v - Math.round(10 * v)) < 1e-9 ? v.toFixed(1) : v.toFixed(2));
/** The same in words, with the repairs or without them. */
export function sayWhy(w: Why, fixes = true, factor = CONTRACT.burstFactor) {
  const [a, ...more] = w.repairs.map((r) => r.text), up = (s: string) => s[0].toUpperCase() + s.slice(1);
  const reason = `${w.cause ? `${w.cause} ` : ''}The pressure was on its way to ${w.peak.toFixed(1)} MPa, and the ${NAME[w.weak]} holds ${w.holds.toFixed(1)}.`; if (!fixes) return reason;
  return `${reason} ${a ? `${up([a, ...more].join(', or '))}${more.length ? ',' : ''} would hold it with a factor of ${sayFactor(factor)}.` : `No single size would hold it with a factor of ${sayFactor(factor)}: a stronger material or a slower propellant is needed.`}`;
}
