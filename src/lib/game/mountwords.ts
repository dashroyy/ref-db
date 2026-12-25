// The words for a charge that was put into its case in whole: loose in a sleeve, or potted. No DOM.
import { gapAt } from './make.ts';
import { HOLD, coverOf, gapVolume, stuffVolume } from './mount.ts';
import { liningOd, type MotorDesign } from './motor.ts';

const mm = (v: number, k = 1) => `${v.toFixed(k)} mm`, deg = (T: number) => `${T > 0 ? '+' : T < 0 ? '−' : ''}${Math.abs(T)} °C`;
/** What holds the charge, as a part of the motor. */
export const mountName = (d: MotorDesign) => (d.mount?.kind === 'loose' ? 'Sleeve and rings' : 'Filler'), mountStuff = (d: MotorDesign) => (d.mount?.kind === 'loose' ? 'Fibre and steel' : 'Soft rubber');
/** How it is held, in a few words, for a list. Empty for a charge that is bonded in. */
export const mountShort = (d: MotorDesign) => (!d.mount ? '' : d.mount.kind === 'loose' ? 'loose in a sleeve' : 'potted');
/** The share of the room inside the insulation that the charge gives up for it, from 0 to 1. */
export const roomLost = (d: MotorDesign) => { const od = liningOd(d); return (stuffVolume(d, od) + gapVolume(d, od)) / ((Math.PI / 4) * od ** 2 * d.grainLength); };
/** The part in its panel: its name, the topic page, and its results. */
export function mountPart(d: MotorDesign, mass: number): { name: string; page: string; rows: [string, string][] } {
  const m = d.mount!, all: [string, string][] = m.kind === 'loose' ? [['Sleeve', mm(m.sleeve)], ['Gap round it', mm(m.gap)], ['Gap at +60 °C', mm(gapAt(d, 60), 2)]] : [['Thickness', mm(m.fill)], ['Counts as insulation', mm(coverOf(d))]];
  return { name: mountName(d), page: 'motor/charge-design', rows: [['Holds', 'the charge'], ...all, ['Room taken from the charge', `${(100 * roomLost(d)).toFixed(1)}%`], ['Mass', `${mass.toFixed(2)} kg`], ['Status', 'Game values, not checked']] };
}
/** The row of the results: what it is, in one line and in several. */
export function mountSays(d: MotorDesign, cold: number, hot: number): { value: string; say: string; how: string[]; close: boolean } {
  const m = d.mount!, lost = `${(100 * roomLost(d)).toFixed(1)}% of the room inside the insulation`;
  if (m.kind === 'potted') return { value: `potted, ${mm(m.fill)} of filler`, say: 'The charge was made beside the case, and a soft filler closes the ring round it. The filler holds the charge, gives way when it shrinks, and keeps some heat from the case.', how: [`The filler takes ${lost}.`, `In the heat it counts as ${mm(coverOf(d))} of insulation (a game value).`, 'What the filler has to carry is not worked out here.'], close: false };
  const g = gapAt(d, hot); return { value: `loose, ${mm(m.gap)} gap`, say: `The charge lies in a sleeve of its own, with a gap round it. It needs the gap to slide in, and to grow in the heat: propellant grows several times as much as the case. ${g > 0 ? 'Here the gap stays open on the hottest day.' : 'Here the gap closes on the hottest day, and the charge would press on the case: make it wider.'}`,
    how: [`On the radius the gap is ${mm(gapAt(d, cold), 2)} at ${deg(cold)}, ${mm(m.gap, 2)} at +20 °C and ${mm(Math.max(0, g), 2)} at ${deg(hot)}.`, `Sleeve and gap take ${lost}.`, `Gas stands in the gap from ignition, and warms the insulation with ${100 * HOLD.still}% of the heat of flowing gas until the flame gets there (a game value).`, 'What the rings have to carry is not worked out here.'], close: g < 0.1 * (d.caseOd / 200) };
}
