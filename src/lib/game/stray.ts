// A motor that reads far outside the scatter of its drawing. Pure.
//
//   strayOf(design, predicted, read)   how far the peak that was read lies outside, or null while scatter and gauge are enough to explain it
//   sayFar, sayBand, sayKinds          the same in words, and the kinds of cause that make a trace look like that, without naming the one it was
//
// Two motors of one drawing never read the same: burn rate, burning area and throat scatter from motor to motor (SCATTER in contract.ts), and the gauge has its own error (RIG in record.ts).
// Together they are one standard deviation of about 1.7% of the peak. 35 sound motors of each of ten ready-made designs stayed inside two of them, so a peak outside three has another reason.
import { rss } from '../spread.ts';
import { SCATTER, degrees } from './contract.ts';
import { propOf, type MotorDesign } from './motor.ts';
import { RIG } from './record.ts';

/** So many standard deviations are the usual limit of what is still scatter. */
export const FAR = 3;
/** `off`: read ÷ predicted − 1. `sd`: one standard deviation of motors and gauge together, as a ratio. `band`: FAR of them. */
export interface Stray { off: number; sd: number; band: number; times: number }
/** Both peaks in MPa, for the same temperature and the same air outside. */
export function strayOf(d: MotorDesign, predicted: number, read: number): Stray | null {
  if (!(predicted > 0 && read > 0)) return null; const sd = rss(rss(SCATTER.rate, SCATTER.area, SCATTER.throat) / (1 - propOf(d).n), RIG.uP), off = read / predicted - 1, times = Math.abs(off) / sd; return times > FAR ? { off, sd, band: FAR * sd, times } : null;
}
const pc = (v: number) => `${(100 * Math.abs(v)).toFixed(Math.abs(v) < 0.095 ? 1 : 0)}%`;
/** What scatter and gauge can explain. */
export const sayBand = (s: Stray) => `Scatter and the gauge explain up to ±${pc(s.band)} (three standard deviations), and this is ${s.times.toFixed(s.times < 9.95 ? 1 : 0)} of them.`;
/** How far outside. */
export const sayFar = (s: Stray, tempC: number) => `Its peak is ${pc(s.off)} ${s.off < 0 ? 'below' : 'above'} the prediction for ${degrees(tempC).replace(' ', '\u00a0')}, and scatter with the error of the gauge explains no more than ±${pc(s.band)}.`;
/** The kinds of cause, never which one it was: one trace cannot tell them apart, and the player finds out with the batch. */
export const sayKinds = (s: Stray) => (s.off > 0 ? 'A peak this high means more burning surface than drawn, as from a crack or a bad bond, a throat that is too small, or propellant that burns too fast.' : 'A peak this low means that propellant is missing when the peak should come, as after a crack that burned early, or a throat that is too wide, or propellant that burns too slowly.');
