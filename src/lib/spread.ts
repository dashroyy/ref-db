// How sure a prediction is, and what a firing says about it: what each input does to the results of a motor, how the shares add up, when a measured value agrees with a predicted one, and what the
// difference points to. For the static firing page and the design game. Shown and derived on /verify/static-firing/. All changes are ratios: 0.02 is 2%.

/** Independent spreads add as the root of the sum of their squares: NASA SP-8039 (NTRS 19720011135), eq. 77, p. 82. */
export const rss = (...parts: number[]) => Math.hypot(...parts);

/** What full-scale motors of one design scatter by, one standard deviation over the mean: NASA SP-8039, table III, p. 53, for n = 0.2. The burn rate there comes from small test motors. */
export const REAL_MOTORS = { rate: 0.02, mass: 0.0015, isp: 0.002, pressure: 0.02, time: 0.02, thrust: 0.021, impulse: 0.003 };

export type Cause = 'rate' | 'mass' | 'throat' | 'cStar' | 'cF';
export const CAUSES: Cause[] = ['rate', 'mass', 'throat', 'cStar', 'cF'];
/** The level of the pressure, the burn time, the mean thrust, the pressure integral (pressure × time) and the total impulse. */
export interface Result { p: number; t: number; F: number; J: number; I: number }
export const RESULTS: (keyof Result)[] = ['p', 't', 'F', 'J', 'I'];
export const NAMES: Record<keyof Result, string> = { p: 'Pressure', t: 'Burn time', F: 'Mean thrust', J: 'Pressure integral', I: 'Total impulse' };
/**
 * What 1% more of an input does to each result, in %. For a charge that burns at a steady level through a web that stays the same: gas made = gas that leaves gives p ∝ (a·m·c* / A_t)^k with
 * k = 1/(1 − n), and then t ∝ 1/(a·pⁿ), F = C_F·p·A_t, J = p·t = c*·m / A_t and I = F·t = C_F·c*·m. The mass stands for the burning area and the density.
 */
export function powers(n: number): Record<Cause, Result> {
  const k = 1 / (1 - n), m = n * k;
  return { rate: { p: k, t: -k, F: k, J: 0, I: 0 }, mass: { p: k, t: -m, F: k, J: 1, I: 1 }, throat: { p: -k, t: m, F: -m, J: -1, I: 0 }, cStar: { p: k, t: -m, F: k, J: 1, I: 1 }, cF: { p: 0, t: 0, F: 1, J: 0, I: 1 } };
}
/** One standard deviation of each result, from those of the inputs. */
export function spreadOf(n: number, u: Partial<Record<Cause, number>>): Result {
  const q = powers(n), of = (r: keyof Result) => rss(...CAUSES.map((c) => q[c][r] * (u[c] ?? 0))); return { p: of('p'), t: of('t'), F: of('F'), J: of('J'), I: of('I') };
}

/** Is a measured value as predicted? The difference may be two standard deviations of all that is not known, so about one right prediction in 20 fails by chance. `ratio`: measured over predicted. */
export const agrees = (ratio: number, ...sd: number[]) => Math.abs(ratio - 1) <= 2 * rss(...sd);
/** One standard deviation of the next motor of the design, predicted from the mean of `fired` ones: that mean is itself off by the scatter over √fired. The gauges stay the same, so their error does not average out. */
export const nextMotor = (motors: number, gauges: number, fired: number) => rss(motors, motors / Math.sqrt(fired), gauges);

/** A prediction and a firing: the level of the pressure (MPa), the burn time (s), the mean thrust (kN) and the total impulse (kN·s), both by the same definitions. The spreads are one standard deviation, as ratios. */
export interface Check { n: number; predicted: Omit<Result, 'J'>; measured: Omit<Result, 'J'>; model: Partial<Record<Cause, number>>; motors: Partial<Record<Cause, number>>; gauges: { p: number; t: number; F: number }; fired: number }
/**
 * What a firing says about its prediction. `rows`: each result with its shares, and whether it is inside two standard deviations of them all. `were`: the inputs over the predicted ones and how well the
 * gauges know them. For a steady level that needs no approximation: a = w / (t·pⁿ), c*·m / A_t = p·t and C_F·A_t = F / p. A charge or a throat that is not the predicted one stays in the last two. `next`: the next motor.
 */
export function checkFiring(c: Check) {
  const [P, T, F, I] = (['p', 't', 'F', 'I'] as const).map((k) => c.measured[k] / c.predicted[k]), g = c.gauges, ratio: Result = { p: P, t: T, F, J: P * T, I };
  const model = spreadOf(c.n, c.model), motors = spreadOf(c.n, c.motors), gauge: Result = { ...g, J: rss(g.p, g.t), I: g.F };
  const rows = RESULTS.map((key) => ({ key, name: NAMES[key], ratio: ratio[key], model: model[key], motors: motors[key], gauge: gauge[key], all: rss(model[key], motors[key], gauge[key]), ok: agrees(ratio[key], model[key], motors[key], gauge[key]) }));
  const were = { rate: { ratio: 1 / (T * P ** c.n), gauge: rss(g.t, c.n * g.p) }, cStar: { ratio: P * T, gauge: gauge.J }, cF: { ratio: F / P, gauge: rss(g.F, g.p) } };
  return { rows, ok: rows.every((r) => r.ok), were, even: (F * T) / I, next: { p: nextMotor(motors.p, gauge.p, c.fired), I: nextMotor(motors.I, gauge.I, c.fired) } };
}
/**
 * What the differences point to, as far as the gauges can tell. The burn rate moves neither the pressure integral nor the impulse: it only makes the burn stronger and shorter. So these two tell the other
 * causes apart. The throat moves only the integral, the thrust coefficient only the impulse, and c* and the mass of the charge move both.
 */
export type Finding = 'rate' | 'throat' | 'gas' | 'nozzle';
export function findingsOf({ rows, were }: ReturnType<typeof checkFiring>): Finding[] {
  const seen = (q: { ratio: number; gauge: number }) => Math.abs(q.ratio - 1) > 2 * q.gauge, integral = seen(rows[3]), impulse = seen(rows[4]), out: Finding[] = seen(were.rate) ? ['rate'] : [];
  if (integral) out.push(impulse && (rows[3].ratio > 1) === (rows[4].ratio > 1) ? 'gas' : 'throat'); if (seen(were.cF) && !(integral && !impulse)) out.push('nozzle'); return out;
}
/** The example of the page: EXAMPLE_FIRING (firing.ts) as the prediction and EXAMPLE_FIRED as the firing. Its spreads: the burn rate from SP-8039, p. 45 and table III, C_F from p. 32, the scatter of the charge and of C_F from table III; the rest is illustrative. */
export const EXAMPLE_CHECK: Check = {
  n: 0.35, predicted: { p: 8.15, t: 11.96, F: 20.22, I: 254.5 }, measured: { p: 8.73, t: 11.14, F: 21.15, I: 248.5 },
  model: { rate: 0.03, cStar: 0.01, cF: 0.015 }, motors: { rate: REAL_MOTORS.rate, mass: REAL_MOTORS.mass, throat: 0.003, cF: REAL_MOTORS.isp }, gauges: { p: 0.005, t: 0.004, F: 0.005 }, fired: 1,
};
