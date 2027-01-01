// What a fired batch shows: the reliability that the firings prove, how the motor follows its temperature, the scatter between motors, and
// where the next motors will lie. Firings find the mean and the scatter; analysis and inspection carry the reliability (/verify/reliability/).
// Nothing is fired here. The values are those of the firings themselves, without the errors of gauges. Units: MPa, s, kN·s, °C.
import { noncentralTCdf, normalQuantile, toleranceFactor } from '../allowables.ts';
import { lowerBound, trialsNeeded } from '../reliability.ts';
import type { Order, Shot } from './contract.ts';
import { roughly } from './cost.ts';
import { T_REF } from './motor.ts';
import type { Row } from './results.ts';

export const CONFIDENCE = 0.9; // of the reliability that is shown, as on /verify/reliability/
export const SHARE = 0.99, FEWEST = 5; // the share of the motors that a tolerance limit covers, with 95% confidence; motors that held for a line through them

/** A straight line through ln(value) against the firing temperature. The shares are of the value: 0.002 is 0.2%. */
export interface Fit { n: number; perK: number; u: number; scatter: number; at: (tempC: number) => number; lever: (tempC: number) => number } // change for each K, with ± two standard errors; scatter of one motor about the line, one standard deviation; the value on the line; how unsure the line itself is there, as a variance in units of scatter²: 1/n in the middle of the temperatures and more at the ends
/** Least squares. ln(peak) goes nearly straight with the temperature, because the burn rate goes as exp(σ_p·T): the slope of the peak is π_K = σ_p ÷ (1 − n). NaN with fewer than three points or with one temperature. */
export function fitLine(T: number[], value: number[]): Fit {
  const n = T.length, y = value.map(Math.log), mT = T.reduce((a, b) => a + b, 0) / n, mY = y.reduce((a, b) => a + b, 0) / n, sxx = T.reduce((a, t) => a + (t - mT) ** 2, 0), k = T.reduce((a, t, i) => a + (t - mT) * (y[i] - mY), 0) / sxx;
  const s = Math.sqrt(y.reduce((a, v, i) => a + (v - mY - k * (T[i] - mT)) ** 2, 0) / (n - 2)); return n > 2 && sxx > 0 ? { n, perK: k, u: (2 * s) / Math.sqrt(sxx), scatter: s, at: (t) => Math.exp(mY + k * (t - mT)), lever: (t) => 1 / n + (t - mT) ** 2 / sxx } : { n, perK: NaN, u: NaN, scatter: NaN, at: () => NaN, lever: () => NaN };
}
/**
 * How many scatters a limit has to lie from a fitted line, so that a share p of the motors keeps it with confidence γ. It is toleranceFactor of allowables.ts with one more degree of
 * freedom spent on the slope and the variance h of the line at that place, in place of 1/n: k = t′_γ(ν = n − 2, δ = z_p ÷ √h) · √h.
 */
export function lineFactor(n: number, h: number, p = SHARE, gamma = 0.95) {
  const nu = n - 2, delta = normalQuantile(p) / Math.sqrt(h); let lo = delta, hi = delta + 20 * Math.sqrt(1 + (delta * delta) / (2 * nu)) + 10;
  for (let i = 0; i < 36; i++) { const m = (lo + hi) / 2; if (noncentralTCdf(m, nu, delta) < gamma) lo = m; else hi = m; } return ((lo + hi) / 2) * Math.sqrt(h);
}

/** A limit that all but 1 motor in 100 should keep, with 95% confidence: the line at `tempC`, moved by k scatters. `plain` is the k of the same number of motors all fired at one temperature. */
export interface Limit { v: number; tempC: number; k: number; plain: number; want: number; ok: boolean }
export interface LotReport {
  fired: number; undelivered: number; held: number; // held: neither burst nor burned through
  lost: number; by: { burst: number; burned: number; short: number }; // of those fired
  at: number; // °C: where the lines are read, 20 °C or the end of the range that lies nearest to it
  shown: number; needs: number; // the reliability that the firings show at 90% confidence; the firings without a loss that would show 0.99
  peak: Fit | null; time: Fit | null; impulse: Fit | null; // null with fewer than FEWEST motors that held
  push: Limit | null; load: Limit | null; // impulse at the cold end against the order; peak at the hot end against the maximum expected pressure, if it was given
}
/** The report of a fired batch. `most`: the maximum expected pressure of the design, MPa (maxExpected of contract.ts), for the limit of the peak. */
export function lotReport(shots: Shot[], order: Pick<Order, 'impulse' | 'tCold' | 'tHot'>, most?: number): LotReport {
  const fired = shots.filter((s) => s.end !== 'undelivered'), count = (end: Shot['end']) => fired.filter((s) => s.end === end).length, by = { burst: count('burst'), burned: count('burned'), short: count('short') }, lost = by.burst + by.burned + by.short;
  const held = fired.filter((s) => s.result && (s.end === 'good' || s.end === 'short')), T = held.map((s) => s.tempC), /* those with gauges: since version 8 a sample of the batch (gauged of contract.ts) */ of = (f: (v: NonNullable<Shot['result']>['firing']) => number) => { const v = held.map((s) => f(s.result!.firing)), l = v.length >= FEWEST && v.every((x) => x > 0) ? fitLine(T, v) : null; return l && Number.isFinite(l.perK) ? l : null; };
  const peak = of((f) => f.peak), time = of((f) => f.action), impulse = of((f) => f.impulse / 1e3), plain = held.length >= FEWEST ? toleranceFactor(held.length, SHARE) : NaN;
  const limit = (l: Fit | null, tempC: number, side: 1 | -1, want: number | undefined): Limit | null => { if (!l || !want) return null; const k = lineFactor(l.n, l.lever(tempC)), v = l.at(tempC) * Math.exp(side * k * l.scatter); return { v, tempC, k, plain, want, ok: side * (v - want) <= 0 }; };
  return { fired: fired.length, undelivered: shots.length - fired.length, held: held.length, lost, by, at: Math.min(Math.max(T_REF, order.tCold), order.tHot), shown: fired.length ? lowerBound(fired.length, lost, CONFIDENCE) : 0, needs: trialsNeeded(0.99, CONFIDENCE), peak, time, impulse, push: limit(impulse, order.tCold, -1, order.impulse / 1e3), load: limit(peak, order.tHot, 1, most) };
}

const fix = (v: number, k = 1) => (Number.isFinite(v) ? v.toFixed(k).replace(/^-/, '−') : '–'), deg = (t: number) => `${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(t)} °C`, some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/**
 * The table "What this batch shows", in the row shape of the results window. `plan`: the share of the motors on the stand that the plan expects to lose (Plan.risk.lost + risk.short, without those that never leave the shop), to stand beside what the firings show.
 */
export function lotRows(r: LotReport, plan?: number): Row[] {
  const row = (key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark']): Row => ({ key, group: 'What this batch shows', label, value, page, say, how, mark }), rel = 'verify/reliability';
  const why = [r.by.burst && some(r.by.burst, 'burst', 'burst'), r.by.burned && some(r.by.burned, 'lost to heat', 'lost to heat'), r.by.short && some(r.by.short, 'gave too little push', 'gave too little push')].filter(Boolean).join(', '), out: Row[] = [];
  out.push(row('l-shown', 'Motors that work, as these firings show', r.fired ? `at least ${Math.floor(100 * r.shown + 0.02)}%` : '–', rel, `${r.fired ? `${some(r.fired, 'motor')} fired, ${r.lost ? `${r.lost} lost (${why})` : 'none lost'}` : 'No motor was fired'}. That is all that firings alone can prove, with 90% confidence.`, [r.lost ? 'The binomial bound of Clopper and Pearson.' : `(1 − 0.9)^(1/${r.fired || 'n'}).`, `To show that no more than 1 motor in 100 is lost takes ${r.needs} firings without a loss.`, ...(plan === undefined ? [] : [`The plan expects to lose ${plan > 0 ? `1 in ${roughly(1 / plan).toLocaleString('en-GB')}` : 'fewer than its sample can show'}. That number comes from motors on paper: from the margins, their scatter and the inspections, not from these firings.`]), ...(r.undelivered ? [`${some(r.undelivered, 'motor')} did not leave the shop, and ${r.undelivered === 1 ? 'is' : 'are'} not counted here.`] : [])]));
  if (!r.peak || !r.time || !r.impulse) { out.push(row('l-few', 'Temperature and scatter', '–', rel, `${r.held < FEWEST ? `Only ${some(r.held, 'motor')} held. A line through the results needs ${FEWEST} or more` : 'The results do not give a line: the motors made no thrust, or all had one temperature'}.`, [])); return out; }
  const slope = (f: Fit) => `${f.perK > 0 ? '+' : ''}${fix(100 * f.perK, 2)} ± ${fix(100 * f.u, 2)} %/K`;
  out.push(row('l-peak', 'Highest pressure and temperature', slope(r.peak), 'motor/propellant', 'How much more pressure a warmer charge makes. The case is sized for the hottest day, so this number sets its wall.', [`A straight line through ln(peak) of the ${r.held} motors that held, against the temperature of each. ± is two standard errors of the slope.`, `On the line at ${deg(r.at)} the peak is ${fix(r.peak.at(r.at), 2)} MPa.`]));
  out.push(row('l-time', 'Time of the push and temperature', slope(r.time), 'motor/propellant', 'A warmer charge burns faster, so it is over sooner.', [`On the line at ${deg(r.at)} the action time is ${fix(r.time.at(r.at), 2)} s.`]));
  out.push(row('l-scatter', 'From motor to motor', `pressure ${fix(100 * r.peak.scatter, 1)}%, time ${fix(100 * r.time.scatter, 1)}%, push ${fix(100 * r.impulse.scatter, 1)}%`, rel, 'What is left when the temperature is taken out: no two motors are made quite the same.', ['One standard deviation about the lines. It is not an error of the gauges, and more careful gauges would not make it smaller.', 'Pressure scatters more than burn rate, because a change of burn rate grows by the power 1 ÷ (1 − n).']));
  const lim = (key: string, label: string, l: Limit, unit: string, say: string, end: string) => row(key, label, `at ${unit === 'MPa' ? 'most' : 'least'} ${fix(l.v, unit === 'MPa' ? 2 : 1)} ${unit}`, 'materials/allowables', say, [`The line at ${deg(l.tempC)}, moved by ${fix(l.k, 2)} scatters: a one-sided tolerance limit for 99% of the motors with 95% confidence, from ${some(r.held, 'motor')}.`, `${some(r.held, 'motor')} all fired at one temperature would need ${fix(l.plain, 2)}. Here the slope has to be found from the same firings, and the line is least sure at the ends.`, end], l.ok ? 'ok' : 'note');
  // first what happened, and then what so few firings can prove: a batch that was taken must not read as if it had failed
  const proves = `${some(r.held, 'firing')} alone can prove`, few = 'with more firings the limit comes nearer to the motors';
  if (r.push) out.push(lim('l-push', 'Total push of 99 motors in 100, cold', r.push, 'kN·s', `${r.by.short ? `${some(r.by.short, 'motor')} fell short.` : 'No motor of this batch fell short.'} ${proves} this much for 99 motors in 100 on the coldest day, ${r.push.ok ? `and the contract asks for ${fix(r.push.want, 1)} kN·s` : `and not yet the ${fix(r.push.want, 1)} kN·s of the contract: ${few}`}.`, r.push.ok ? 'It is above the line of the contract, so the firings alone support the impulse.' : 'It is below the line of the contract. That does not say that a motor will miss it: with so few firings the limit has to be wide.'));
  if (r.load) out.push(lim('l-load', 'Highest pressure of 99 in 100, hot', r.load, 'MPa', `${r.by.burst ? `${some(r.by.burst, 'case')} burst.` : 'No case of this batch burst.'} ${proves} this for 99 motors in 100 on the hottest day, ${r.load.ok ? `and the case is judged at a highest pressure of ${fix(r.load.want, 2)} MPa` : `and not yet the highest pressure of ${fix(r.load.want, 2)} MPa at which the case is judged: ${few}`}.`, r.load.ok ? 'It is below the maximum expected pressure, so the firings support it.' : 'It is above the maximum expected pressure. The three standard deviations of that value are known from many motors. These firings are few, so their limit has to be wider.'));
  return out;
}
