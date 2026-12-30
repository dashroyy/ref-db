// How sure the main numbers of the results are. No input of the model is known exactly. Each one gets a spread with its source, the game's own
// model runs again with one input at a time off by one standard deviation, and the changes add up as the root of the sum of their squares (NASA
// SP-8039, eq. 77). There are two kinds of spread. Some say how far motors of one drawing lie from each other: those of a batch. The others say how
// far the model may lie from all of them, and nobody knows that before the first firing at full size. The game never shows it, because its motors
// are this model. A ± is two standard deviations, as in the test report. tests/game-sure.test.ts fires some hundred motors with all inputs at random.
// Left out: flaws, the spike of the igniter, mistakes, and the error of the sums themselves, which is under 1% (tests/game-second.test.ts).

import { rss } from '../spread.ts';
import { CONTRACT, SCATTER, maxExpected } from './contract.ts';
import { at100 } from './exhaust.ts';
import { LATE, T_AIR, bondOf } from './heat.ts';
import { LOT, PRINT, makeOf, wallSd } from './make.ts';
import { massOf } from './mass.ts';
import { isLoose } from './free.ts';
import { passageOf } from './freewords.ts';
import { P_AMB, fire, metalOf, propOf, type Built, type Firing, type FiringConditions } from './motor.ts';
import { action, heldOf, rangeNote, type Of, type Row } from './results.ts';

export type Key = 'rate' | 'area' | 'throat' | 'wall' | 'strength' | 'scale' | 'finish' | 'flow' | 'wear' | 'push' | 'film' | 'rubber' | 'insul' | 'early' | 'burst' | 'parts' | 'sound' | 'side';
/** An input that is not known exactly. `sd`: one standard deviation, as a ratio, but in dB for the two of the sound, and as a logarithm for the heat from the gas. `of`: what it tells apart. `name` goes into a list, `says` tells the size and its source, and `cure` what would settle it. */
export interface Input { key: Key; of: 'motors' | 'model'; sd: number; name: string; says: string; cure?: string }
/** How many standard deviations each input is off. Nothing said is none. */
export type Off = Partial<Record<Key, number>>;
export type Reading = 'peak' | 'thrust' | 'time' | 'impulse' | 'burst' | 'bond' | 'ends' | 'mass' | 'loud'; // MPa, N, s, N·s, –, °C, °C, kg, dB
export const READINGS: Reading[] = ['peak', 'thrust', 'time', 'impulse', 'burst', 'bond', 'ends', 'mass', 'loud'];

/** The ports, mm across, with which the law of the erosive burning was checked (page on erosive burning). */
const CHECKED = [20, 90];
const pct = (sd: number) => { const v = 200 * sd; return `± ${v.toFixed(v < 1 || Math.abs(v - Math.round(v)) > 0.05 ? 1 : 0)}%`; };
export function inputsOf({ d, bb }: Pick<Of, 'd' | 'bb'>): Input[] {
  const route = makeOf(d).route, port = isLoose(d) ? passageOf(d, bb.portArea0) : 2 * Math.sqrt(bb.portArea0 / Math.PI), far = d.port.kind !== 'end' && port > CHECKED[1], wall = wallSd(d, route), strength = route === 'wound' ? 0.03 : route === 'lpbf' ? PRINT.scatter : SCATTER.strength, game = 'a game value';
  const of = (kind: Input['of'], key: Key, sd: number, name: string, says: string, cure?: string): Input => ({ key, of: kind, sd, name, says, cure });
  return [
    of('model', 'scale', 0.03, 'the burn rate at full size', `Burn rate at full size, ${pct(0.03)}. It comes from small test motors. In some programmes that rate had to change by 5 to 7% to fit motors ten times as large (NASA SP-8039, p. 45).`, 'one firing at full size with a pressure gauge'),
    of('model', 'push', 0.015, 'the efficiency of the nozzle', `Efficiency of the nozzle, ${pct(0.015)}. A real nozzle usually gives 0.92 to 0.98 of the ideal thrust (NASA SP-8039, p. 32).`, 'one firing with a load cell and a pressure gauge'),
    of('model', 'finish', 0.25, 'the share of c* that is delivered', `What is lost because the combustion does not finish, ± half of it (${game}).`, 'the c* of one firing'),
    of('model', 'flow', far ? 0.3 : 0.15, 'the erosive burning', `Erosive burning, ${pct(far ? 0.3 : 0.15)} of what it adds (${game})${far ? `. Its law was checked with ports of ${CHECKED[0]} to ${CHECKED[1]} mm, and this one is ${port.toFixed(0)} mm wide, so the spread counts double` : ''}. No law predicts it without firings (NASA SP-8039, p. 49).`, 'one firing with a gauge at the front of the charge'),
    of('model', 'wear', 0.25, 'the wear of the throat', `Wear of the throat, ${pct(0.25)}: a game value, for a motor like others before it. For a new size or exhaust this estimate is good to a factor of 2 to 3.`, 'the throat of a fired motor, measured'),
    of('model', 'film', Math.log(2) / 2, 'the heat from the gas', 'Heat from the gas to the wall, up to twice as much or half as much. The flow alone can give one place twice as much as another (NASA SP-8093, p. 32). The glow of the gas has been measured at 2 to 3 times the heat of the flow (p. 35), and here it is an estimate: the model takes it that the gas from the char keeps out the same share of the glow as of the flow, which is known for the flow alone (NASA SP-8115, p. 82). The heat that charring takes up is left out, and works the other way.', 'one firing with thermocouples under the insulation'),
    of('model', 'rubber', 0.125, 'how much the insulation holds back', `Insulation, ${pct(0.125)} of its thickness (${game}): how it conducts, chars and wears. A new motor usually gets 25 to 50% more than the sums ask for (NASA SP-8093, p. 39).`, 'a fired motor, cut open to measure the insulation that is left'),
    of('model', 'early', LATE / 2, 'how evenly the charge burns', `When the flame gets to the case, ± ${100 * LATE}% of the burn (${game}).`, 'a fired motor, cut open to see where the flame was first'),
    of('model', 'burst', 0.05, 'the burst rule', `Burst rule, ${pct(0.05)}. Three thin steel tanks burst at 0.92 to 1.15 times the stress that broke test bars of the same sheet (a test report of 1963, NTRS 19660009180).`, 'one case, burst with water'),
    of('model', 'parts', 0.025, 'the mass of the parts', `Mass of the parts without the charge, ${pct(0.025)}: the drawing is simple, and the igniter, the paint and the adhesive are left out (${game}).`, 'the parts, weighed'),
    of('model', 'sound', 1.75, 'how much of the jet’s power becomes sound', 'Share of the jet’s power that becomes sound, 0.2 to 1%, with 0.5% as the best guess: ± 3.5 dB (NASA SP-8072, section 2.1.1).', 'a microphone at a firing'),
    of('model', 'side', 1.75, 'where the sound goes', `How the sound spreads over the angles, ± 3.5 dB (${game}).`, 'microphones round a firing'),
    of('motors', 'rate', SCATTER.rate, 'the burn rate from motor to motor', `Burn rate from motor to motor, ${pct(SCATTER.rate)} (${game}). With the two below it makes ${pct(rss(SCATTER.rate, SCATTER.area, SCATTER.throat) / (1 - propOf(d).n))} in the pressure. A table of NASA has ± 4% for the pressure of motors at full size, and ± 4% for the burn rate of small test motors (SP-8039, p. 53). Of the burn rate ${pct(LOT.lot * SCATTER.rate)} is from one lot of propellant to the next, and ${pct(LOT.own * SCATTER.rate)} from motor to motor of one lot.`),
    of('motors', 'area', SCATTER.area, 'the burning area', `Burning area, ${pct(SCATTER.area)}, and the mass of the charge goes with it (${game}).`),
    of('motors', 'throat', SCATTER.throat, 'the area of the throat', `Area of the throat, ${pct(SCATTER.throat)} (${game}).`),
    of('motors', 'insul', SCATTER.insul, 'how well the insulation holds from motor to motor', `How well the insulation holds back the heat, ${pct(SCATTER.insul)} of its thickness (${game}). What fired motors have lost of their inert parts, mostly insulation, varied by ± 22% (NASA SP-8039, p. 53).`),
    of('motors', 'wall', wall, 'the thickness of the wall', `Thickness of the wall, ${pct(wall)}: ${route === 'wound' ? game : 'the tolerance of the way the case is made, from the process page of this site, taken as three standard deviations'}.`),
    of('motors', 'strength', strength, 'the strength of the case', `Strength of the case, ${pct(strength)} (${game}).`),
  ];
}

const AS_DRAWN: Built = { rate: 1, area: 1, throat: 1, wall: 1, strength: 1 }, FIRED: Key[] = ['rate', 'area', 'throat', 'scale', 'finish', 'flow', 'wear'];
/** The model with its inputs off: gives every reading of the results for any set of them. What an input does not touch is worked out only once. */
export function modelOf(n: Of): { inputs: Input[]; at(z: Off): Record<Reading, number> } {
  const { d, bb } = n, inputs = inputsOf(n), sd = Object.fromEntries(inputs.map((i) => [i.key, i.sd])) as Record<Key, number>, P = propOf(d), o = n.order ?? CONTRACT, metal = metalOf(d).heat, own: FiringConditions = n.cond ?? { tempC: n.tempC }, outside = own.outside ?? P_AMB, shots = new Map<string, Firing>(), warm = new Map<string, [number, number]>();
  const by = (z: Off, k: Key) => 1 + (z[k] ?? 0) * sd[k]; let left = 0.03; // the share of c* that the motor does not deliver
  const shot = (z: Off, c: FiringConditions, which: string) => {
    const id = which + FIRED.map((k) => z[k] ?? 0).join('/'), known = shots.get(id); if (known) return known; const as = c.built ?? AS_DRAWN, k = 1 - ((z.finish ?? 0) * sd.finish * left) / (1 - left);
    const f = fire(z.finish ? { ...d, mix: { ...d.mix, cStar: P.cStar * k } } : d, { ...c, holds: true, built: { ...as, rate: as.rate * by(z, 'rate') * by(z, 'scale'), area: as.area * by(z, 'area'), throat: as.throat * by(z, 'throat') }, wear: (c.wear ?? 1) * by(z, 'wear'), erosion: (c.erosion ?? 1) * by(z, 'flow') }, bb); shots.set(id, f); return f;
  };
  const base = shot({}, own, 'now'), flow = base.frames.slice(1).map((q, i) => (q.mdot + base.frames[i].mdot) * (q.t - base.frames[i].t)), all = flow.reduce((a, b) => a + b, 0); if (all > 0) left = 1 - flow.reduce((s, m, i) => s + (m * (base.frames[i].cEff + base.frames[i + 1].cEff)) / 2, 0) / all;
  const shell = massOf(d, 0).parts.case, strong = shot({}, { tempC: o.tHot }, 'hot').burstPressure;
  return {
    inputs,
    at(z) {
      const f = shot(z, own, 'now'), act = action(f), push = by(z, 'push'), { rate: _r, area: _a, throat: _t, ...sure } = z, hot = shot(sure, { tempC: o.tHot }, 'hot'); // the maximum expected pressure has the scatter of the pressure in it already
      const heat = `${FIRED.map((k) => z[k] ?? 0)}/${z.film ?? 0}/${z.rubber ?? 0}/${z.insul ?? 0}/${z.early ?? 0}`; let T = warm.get(heat); if (!T) { const b = bondOf(d, { ...f, insul: (f.insul ?? 1) * by(z, 'insul') }, metal, 1, undefined, undefined, { thick: 1 / by(z, 'rubber'), sooner: (z.early ?? 0) * sd.early * f.burnTime, heat: Math.exp((z.film ?? 0) * sd.film) }); T = [Math.max(b.tube.peak, b.early?.peak ?? -Infinity), b.ends.peak]; warm.set(heat, T); }
      const last = f.frames[f.frames.length - 1], heard = act.p > 0 ? at100(d, act.p, Math.sqrt((f.frames[0].throat ** 2 + last.throat ** 2) / 2), outside, 1 - left).dB : 0; // the power of the jet goes with the square of the efficiency of the nozzle
      return {
        peak: f.peak, thrust: act.F * push, time: act.time, impulse: f.impulse * push, bond: T[0], ends: T[1],
        burst: (strong * by(z, 'wall') * by(z, 'strength') * by(z, 'burst')) / maxExpected(d, hot).p,
        mass: n.dry * by(z, 'parts') + shell * (by(z, 'wall') - 1) + f.propMass,
        loud: heard + 20 * Math.log10(push) + (z.sound ?? 0) * sd.sound + (z.side ?? 0) * sd.side,
      };
    },
  };
}

export interface Share { input: Input; by: number } // what one standard deviation of the input does to the reading, in the unit of the reading
/** One standard deviation of a reading: all of it, what motors of one drawing differ by, and what the model does not know. `shares`: the largest first. */
export interface Sure { value: number; sd: number; motors: number; model: number; shares: Share[] }
export function sureOf(n: Of): Record<Reading, Sure> {
  const m = modelOf(n), base = m.at({}), runs = m.inputs.map((input) => { const far = input.of === 'motors' ? 3 : 1, up = m.at({ [input.key]: far }), down = BENDS.includes(input.key) ? m.at({ [input.key]: -far }) : null; return { input, by: (k: Reading) => (down ? (up[k] - down[k]) / 2 : up[k] - base[k]) / far }; });
  return Object.fromEntries(READINGS.map((k) => {
    const shares = runs.map(({ input, by }) => ({ input, by: by(k) })).filter((s) => Math.abs(s.by) > 1e-9 * Math.abs(base[k])).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)), sum = (of?: Input['of']) => rss(...shares.filter((s) => !of || s.input.of === of).map((s) => s.by));
    return [k, { value: base[k], sd: sum(), motors: sum('motors'), model: sum('model'), shares }];
  })) as Record<Reading, Sure>;
}
/** One step up is enough: nearly every reading follows its inputs in a straight line that far. For these four the heat does not, so they get a step down as well. What differs from motor to motor is small, and gets a step of three, or the steps of the calculation would show. */
const BENDS: Key[] = ['film', 'rubber', 'insul', 'early'];

// ---- in words ----

/** The rows of the results that get a ±: the row, what is sure, and how it is written. */
const SHOWN: Record<string, { of: Reading; lead?: string; unit: string; per?: number; dp: number }> = {
  impulse: { of: 'impulse', unit: ' kN·s', per: 1e-3, dp: 1 }, thrust: { of: 'thrust', lead: 'mean ', unit: ' kN', per: 1e-3, dp: 1 }, time: { of: 'time', lead: 'action ', unit: ' s', dp: 1 }, peak: { of: 'peak', lead: 'peak ', unit: ' MPa', dp: 1 },
  burst: { of: 'burst', unit: '', dp: 2 }, mass: { of: 'mass', unit: ' kg', dp: 1 }, loud: { of: 'loud', unit: ' dB', dp: 0 }, bond: { of: 'bond', lead: 'hottest ', unit: ' °C', dp: 0 }, ends: { of: 'ends', lead: 'hottest ', unit: ' °C', dp: 0 },
};
const list = (all: string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`);
/** No line ends between a ± and its number. */
const tied = (s: string) => s.replace(/± /g, '±\u00a0');
/** The two or three inputs that make most of a spread: the largest ones, down to those that hardly show. */
export const largest = (s: Sure): Share[] => s.shares.slice(0, 3).filter((q, i) => i === 0 || Math.abs(q.by) > 0.15 * s.sd);
/**
 * The rows of the results with how sure they are: a ± beside the value, where most of it comes from, and what part of it tells the motors of a batch apart. The
 * last row lists every spread with its source. `hide`: the player has not checked the design yet. Then nothing is added at all, because the size of a ±
 * and its causes would tell how tight the port is and how hot the case gets.
 */
export function withSure<R extends Row>(rows: R[], n: Of, hide = false): R[] {
  if (hide) return rows; const s = sureOf(n), f = heldOf(n), guess = rangeNote(n.d, f.peak), burst = !!n.f.burst, limit = (n.order ?? CONTRACT).burstFactor;
  const out = rows.map((r) => {
    const w = SHOWN[r.key], q = w && s[w.of]; if (!w || !(q.sd > 0) || !Number.isFinite(q.sd) || (r.key === 'impulse' && burst) || (w.of === 'bond' || w.of === 'ends') && q.value < T_AIR + 3) return r; // a cold motor only warms up to the air outside
    const pm = (sd: number, dp = w.dp) => { const v = 2 * Math.abs(sd) * (w.per ?? 1); return `± ${v.toFixed(v < 0.95 * 10 ** -dp ? dp + 1 : dp)}${w.unit}`; }, fine = w.of === 'loud' ? 1 : w.dp, big = largest(q), cure = q.shares.find((x) => x.input.of === 'model')?.input.cure, spread = `${w.lead ?? ''}${pm(q.sd)}`, low = q.value - 2 * q.sd;
    const how = [
      `How sure: ${spread}. Most of it comes from ${list(big.map((x) => `${x.input.name} (${pm(x.by, fine)})`))}.${r.key === 'peak' && guess ? ' The burn law is a guess at this pressure, so the real spread is larger.' : ''}`,
      `Motors of one drawing differ by ${pm(q.motors, fine)}. What the model does not know makes ${pm(q.model, fine)}.${cure ? ` To know more: ${cure}.` : ''}`,
      ...(r.key === 'burst' ? [`The low end of the ± is ${low.toFixed(2)}. ${low > 1 ? `The case bursts at 1, and the ${limit} that the contract asks for is there to cover doubts like these.` : 'At 1 the case bursts, so a real motor of this drawing may burst on the hottest day: make the case stronger.'} The pressure from motor to motor is in the maximum expected pressure already, so it is not in this ±.`] : []),
    ];
    return { ...r, sure: [r.value, tied(spread)], value: `${r.value} (${tied(spread)})`, how: [...r.how, ...how.map(tied)] };
  });
  const all = inputsOf(n), row = { key: 'sure', group: 'How sure these numbers are', label: 'What a ± is made of', value: 'two standard deviations', page: 'verify/static-firing', say: 'A ± says how far a real motor of this drawing could lie from the number. About 19 in 20 would lie inside it, if the spreads below are right. A firing of the game shows only the part by which motors of one drawing differ, because it comes from this same model.',
    how: ['What the model does not know:', ...all.filter((i) => i.of === 'model').map((i) => tied(i.says)), 'What tells the motors of one drawing apart:', ...all.filter((i) => i.of === 'motors').map((i) => tied(i.says)), 'Each input is changed by itself, the motor is fired again, and the changes add up as the root of the sum of their squares (NASA SP-8039, eq. 77). Left out: flaws, the spike of the igniter, and mistakes.'] };
  return [...out, row as unknown as R];
}
