// What a firing says, for the results window: each number with its meaning and its working, where the specific impulse
// goes, and what a small change of each dimension would do.
import { divergence, expansionState, machFromPressure, optimumAreaRatio, thrustCoefficient } from '../nozzle.ts';
import type { BurnBack } from '../grain.ts';
import { CONTRACT, FIELDS, burnBackOf, caseLimit, fieldsOf, getField, tubeMass } from './contract.ts';
import { bareCase, bondPeakOf } from './heat.ts';
import { massOf } from './mass.ts';
import { P_AMB, burnLaw, caseRi, fire, grainOd, metalOf, propOf, segmentsOf, strengths, type Firing, type FiringConditions, type MotorDesign } from './motor.ts';
import { caseOf, firstLimit } from './shell.ts';
import { BOLT_AREA, BOLT_CLASS, ELASTIC } from './stock.ts';

export const G0 = 9.80665;
export interface Row { key: string; group: string; label: string; value: string; mark?: 'ok' | 'bad' | 'note'; say: string; how: string[]; page: string; margin?: boolean } // margin: hidden in a contract until the design is checked
export interface Loss { label: string; isp: number; say: string } // s

const fix = (v: number, k = 1) => (Number.isFinite(v) ? v.toFixed(k) : '–'), rootOf = (D: number) => (Math.PI * D * D) / 4;
/** Mean of a value over the time in which the pressure is above a tenth of the peak: the action time. */
export function action(f: Firing) {
  const lim = 0.1 * f.peak, on = f.frames.filter((q) => q.p >= lim), a = on[0], b = on[on.length - 1], time = Math.max(1e-6, b.t - a.t); let F = 0, p = 0;
  for (let i = 1; i < on.length; i++) { const dt = on[i].t - on[i - 1].t; F += ((on[i].F + on[i - 1].F) / 2) * dt; p += ((on[i].p + on[i - 1].p) / 2) * dt; }
  return { time, F: F / time, p: p / time };
}

/**
 * Where the specific impulse goes. It starts from the charge burned at the highest pressure through a nozzle that always
 * expands to the outside pressure, and takes one ideal away at a time, down to the thrust of the firing.
 */
export function losses(d: MotorDesign, f: Firing): { ideal: number; steps: Loss[]; real: number } {
  const g = propOf(d).gamma, Cf = (p: number, eps: number, l = 1) => thrustCoefficient(g, eps, p, P_AMB, l).cf, lambda = divergence(d.coneDeg);
  const best = (p: number) => Cf(p, Math.max(1.0001, optimumAreaRatio(g, p, P_AMB))), choked = 2.2 * P_AMB, counts = 4 * P_AMB; // `fire` gives no thrust below 4 times the outside pressure
  const sum = (from: number, of: (p: number, D: number) => number) => { let I = 0; const q = f.frames.map((v) => (v.p > from ? of(v.p, v.throat) * v.p * rootOf(v.throat) : 0)); for (let i = 1; i < q.length; i++) I += ((q[i] + q[i - 1]) / 2) * (f.frames[i].t - f.frames[i - 1].t); return I; };
  const W = Math.max(1e-9, burnedMass(d, f) * G0), top = best(f.peak), I = [sum(0, () => top), sum(choked, best), sum(counts, best), sum(counts, (p, D) => Cf(p, (d.exitD / D) ** 2)), sum(counts, (p, D) => Cf(p, (d.exitD / D) ** 2, lambda))].map((v) => v / W);
  const word: [string, string][] = [
    ['Pressure below the peak', 'Gas from a lower pressure expands less, so it leaves more slowly. A flatter trace loses less here.'],
    ['Weak tail of the burn', 'At the end the pressure is too low for the nozzle to work well. This model counts no thrust below 0.4 MPa.'],
    ['Exit cone not matched', 'One cone fits one pressure. When the jet leaves above or below the outside pressure, some thrust is lost. The wear of the throat changes the match too.'],
    ['Gas leaving at an angle', 'Gas along the wall of the cone leaves sideways by the half-angle. A narrower cone loses less, but it is longer and heavier.'],
  ];
  return { ideal: I[0], steps: word.map(([label, say], i) => ({ label, say, isp: I[i] - I[i + 1] })), real: I[4] };
}
/** The propellant that has burned: all of it, or the part before a burst. */
export function burnedMass(d: MotorDesign, f: Firing) {
  if (!f.burst) return f.propMass; let m = 0; const c = propOf(d).cStar; for (let i = 1; i < f.frames.length; i++) { const [a, b] = [f.frames[i - 1], f.frames[i]]; m += ((a.p * rootOf(a.throat) + b.p * rootOf(b.throat)) / 2 / c) * (b.t - a.t); } return Math.min(f.propMass, m);
}

const SHAPE = (start: number, peak: number, late: number) => (peak / Math.min(start, late) < 1.12 ? 'neutral' : late > 1.08 * start ? 'progressive' : late < 0.92 * start ? 'regressive' : 'humped');
/** Is the pressure level, climbing or falling up to the first contact with the case? */
export function shapeOf(f: Firing, bb: BurnBack) { const on = f.frames.filter((q) => q.y <= bb.web * 0.97 + 1e-9), a = on[0].p, b = on[on.length - 1].p; return SHAPE(a, Math.max(...on.map((q) => q.p)), b); }

export interface Of { d: MotorDesign; f: Firing; bb: BurnBack; tempC: number; dry: number } // dry: mass of the motor without its charge, kg
export function resultsOf({ d, f, bb, tempC, dry }: Of): Row[] {
  const P = propOf(d), law = burnLaw(d), act = action(f), A0 = rootOf(d.throatD), eps = (d.exitD / d.throatD) ** 2, metal = metalOf(d), s = segmentsOf(d), hot = fire(d, { tempC: CONTRACT.tHot, holds: true }, bb), cold = fire(d, { tempC: CONTRACT.tCold, holds: true }, bb);
  const burned = burnedMass(d, f), isp = f.impulse / Math.max(1e-9, burned) / G0, all = dry + f.propMass, area = bb.steps.filter((q) => q.burnArea > 0), Kn = Math.max(...area.map((q) => q.burnArea)) / A0, shape = shapeOf(f, bb), pick = expansionState(thrustCoefficient(P.gamma, eps, act.p, P_AMB).pe, P_AMB), best = optimumAreaRatio(P.gamma, act.p, P_AMB);
  const factor = f.burstPressure / hot.peak, bond = bondPeakOf(d, f.burst ? fire(d, { tempC, holds: true }, bb) : f, metal.heat), limit = caseLimit(d), J = bb.portArea0 / A0, ro = d.caseOd / 2, ri = ro - d.wall, end = f.frames[f.frames.length - 1].throat, k = 1 / (1 - law.n), rate = f.frames.filter((q) => q.p >= 0.1 * f.peak), mean = rate[rate.length - 1].y / act.time;
  const weak = f.weakest === 'case' ? 'the tube' : f.weakest === 'dome' ? 'the domes' : 'the closure', row = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin = false): Row => ({ key, group, label, value, page, say, how, mark, margin });
  return [
    row('Thrust', 'impulse', 'Total impulse', `${fix(f.impulse / 1e3)} kN·s`, 'motor/charge-design', 'The whole push of the motor: thrust multiplied by the time it lasts. It is the first number that a customer asks for.', ['I = ∫ F dt, the area under the thrust trace.', `Mean thrust ${fix(act.F / 1e3)} kN × ${fix(act.time)} s ≈ ${fix((act.F * act.time) / 1e3)} kN·s, and the rest comes from the tail.`]),
    row('Thrust', 'thrust', 'Mean and peak thrust', `${fix(act.F / 1e3)} and ${fix(Math.max(...f.frames.map((q) => q.F)) / 1e3)} kN`, 'verify/static-firing', 'The mean is taken over the action time, while the pressure is above a tenth of its peak.', ['F = C_F · p · A_t: a pressure, on the area of the throat, times a coefficient for the nozzle.', `The action time is ${fix(act.time)} s, and the whole burn takes ${fix(f.burnTime)} s.`]),
    row('Thrust', 'isp', 'Specific impulse', `${fix(isp, 0)} s`, 'motor/propellant', 'Impulse for each unit of propellant weight. It says how good the propellant and the nozzle are, whatever the size of the motor.', ['I_sp = I ÷ (m · g).', `${fix(f.impulse / 1e3)} kN·s ÷ (${fix(burned)} kg × 9.81 m/s²) = ${fix(isp, 0)} s.`, 'The Losses page shows where the rest of the ideal value went.']),
    row('Thrust', 'flow', 'Mean mass flow', `${fix(burned / f.burnTime, 2)} kg/s`, 'motor/propellant-grain', 'How fast the charge turns to gas.', ['ṁ = p · A_t ÷ c*, and it also equals density × burning area × burn rate.', `c* is ${fix(P.cStar, 0)} m/s for this propellant.`]),
    row('Pressure', 'peak', 'Peak and mean pressure', `${fix(f.peak)} and ${fix(act.p)} MPa`, 'motor/propellant-grain', 'The case has to carry the peak. The mean sets how well the nozzle works.', [`The pressure settles where the gas made equals the gas that leaves: p = (ρ · a · c* · K_n)^(1/(1−n)), with K_n = burning area ÷ throat area. The highest K_n is ${fix(Kn, 0)}.`, `With n = ${fix(law.n, 2)} the power is ${fix(k, 2)}: 10% more burning area gives ${fix(100 * (1.1 ** k - 1), 0)}% more pressure.`]),
    row('Pressure', 'shape', 'Shape of the trace', shape[0].toUpperCase() + shape.slice(1), 'motor/propellant-grain', { neutral: 'The pressure stays nearly level, so the case is used well through the whole burn.', progressive: 'The pressure climbs, because the burning area grows. The case is sized by the last moment and is too strong before it.', regressive: 'The pressure falls, because the burning area shrinks. The peak comes at the start.', humped: 'The pressure rises and falls again, so the peak is in the middle of the burn.' }[shape], [`Burning area, largest ÷ smallest before the flame reaches the case: ${fix(f.areaRatio, 2)}.`, 'A round bore climbs. A star, slots or burning ends can level it.'], shape === 'neutral' ? 'ok' : 'note'),
    row('Pressure', 'temp', 'Peak, cold to hot', `${fix(cold.peak)} to ${fix(hot.peak)} MPa`, 'motor/propellant', 'A warm charge burns faster. The case is sized for the hottest firing, and the impulse is checked in the coldest.', [`From −40 to +60 °C the burn rate changes by ${fix(100 * (Math.exp(P.sigmaP * 100) - 1), 0)}% at one pressure.`, `The pressure changes by more, to the power ${fix(k, 2)}: ${fix(100 * (hot.peak / cold.peak - 1), 0)}%.`], undefined, true),
    row('Charge', 'web', 'Web and mean burn rate', `${fix(bb.web)} mm at ${fix(mean)} mm/s`, 'motor/charge-design', 'The web is the shortest way for the flame from the port to the case, or half a segment if both ends burn. Web ÷ rate gives the burn time.', [`Rate = a · pⁿ = ${fix(law.a, 2)} × p^${fix(law.n, 2)}, in mm/s with p in MPa, at 20 °C.`, `Sliver left when the flame first reaches the case: ${fix(100 * bb.sliverFraction, 1)}% of the charge. It burns in the tail.`]),
    row('Charge', 'load', 'Space filled with propellant', `${fix((100 * bb.propVolume) / (rootOf(grainOd(d)) * d.grainLength), 0)}%`, 'motor/charge-design', 'More propellant in the same case gives more impulse, but it leaves a smaller port and longer way for heat and strain.', [`${s.n > 1 ? `${s.n} segments of ${fix(s.each, 0)} mm, with ${fix(s.gap, 0)} mm between them` : 'One piece'}${s.ends ? `, and ${s.ends === 1 ? 'one burning end' : 'two burning ends'} on each` : ''}.`, `The charge weighs ${fix(f.propMass)} kg.`]),
    row('Charge', 'port', 'Port ÷ throat area', fix(J, 2), 'motor/erosive-burning', 'A tight port makes the gas fast. Fast gas makes the charge burn faster near the nozzle (erosive burning), and the pressure jumps at the start. This model leaves that jump out.', [`${fix(bb.portArea0, 0)} mm² ÷ ${fix(A0, 0)} mm².`, 'A usual first screen asks for 2 or more.'], J >= 2 ? 'ok' : 'bad', true),
    row('Nozzle', 'exit', 'Exit ÷ outside pressure', fix(pick.ratio, 2), 'motor/nozzle', { optimum: 'The jet leaves at the outside pressure: the most thrust for this chamber pressure.', over: 'The cone is a little too large here: the jet leaves below the outside pressure, and the air squeezes it.', under: 'The cone is small: the jet leaves with pressure to spare, and spreads outside.', separated: 'The cone is much too large here: the jet is likely to come off the wall.', vacuum: '' }[pick.state], [`At the mean pressure of ${fix(act.p)} MPa the best area ratio is ${fix(best)}. This one is ${fix(eps)}.`, `Gas speeds up to Mach ${fix(machFromPressure((pick.ratio * P_AMB) / act.p, P.gamma), 2)} at the exit.`], pick.state === 'separated' ? 'bad' : undefined, true),
    row('Nozzle', 'wear', 'Throat, before and after', `${fix(d.throatD)} to ${fix(end)} mm`, 'motor/nozzle', 'Hot gas and particles wear the throat. It opens, so the pressure falls towards the end.', [`Area up by ${fix(100 * ((end / d.throatD) ** 2 - 1))}%. The pressure follows that to the power ${fix(k, 2)}.`]),
    row('Strength', 'burst', 'Burst ÷ hottest peak', fix(factor, 2), 'motor/case-sizing', `How much stronger the motor is than it has to be at +60 °C. Here ${weak} would fail first, at ${fix(f.burstPressure)} MPa.`, [`Lamé, at the bore: p = σ (r_o² − r_i²) ÷ (r_o² + r_i²), with σ = ${fix(d.uts * d.jointEff, 0)} MPa.`, `Hoop stress at the peak of this firing: ${fix(Math.max(...f.frames.map((q) => q.hoop)), 0)} MPa. Thin-wall check: p · r ÷ t = ${fix((f.peak * ri) / d.wall, 0)} MPa.`], factor >= CONTRACT.burstFactor ? 'ok' : 'bad', true),
    row('Strength', 'mass', 'Propellant share of the mass', `${fix((100 * f.propMass) / all, 0)}%`, 'motor/mass-properties', 'The part of the motor that does the work. Large motors reach a higher share than small ones.', [`${fix(f.propMass)} kg of propellant in a motor of ${fix(all)} kg, as drawn.`, `Tube, liner and charge alone: ${fix((100 * f.propMass) / tubeMass(d, f.propMass).total, 0)}%.`]),
    ...stressRows(d, hot.peak, row),
    row('Heat', 'bond', 'Case behind the insulation', `${fix(bond, 0)} °C`, 'motor/insulation', `The hottest that the ${metal.look === 'wound' ? 'wound case' : 'metal'} gets, often long after the burn, while heat soaks through.`, [`Limit used here: ${fix(limit, 0)} °C.`, bareCase(d) ? 'The gaps and the burning ends leave some insulation bare from the start, so it has to last for the whole burn.' : 'The charge covers the insulation until the flame gets there, and that saves a lot of thickness.'], bond <= limit ? 'ok' : 'bad', true),
  ];
}

type MakeRow = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin?: boolean) => Row;
/** What the finite-element model adds (shell.ts): the first place that yields, and the bolted joint at the back, at the peak of the hottest firing. */
function stressRows(d: MotorDesign, peak: number, row: MakeRow): Row[] {
  const c = caseOf(d); if (!c) return [];
  const first = firstLimit(c), s = c.at(peak), S = strengths(d), burst = Math.min(S.case, S.dome), where = `${first.place}${first.side ? `, on the ${first.side}` : ''}`, share = `${fix((100 * peak) / first.p, 0)}%`, model = 'This comes from the finite-element model that the studio shows under Stress (FEA). It is linear, and it leaves out bolt holes, friction and heat.';
  const out = [c.wound
    ? row('Strength', 'yield', 'First fibres to break', `${fix(first.p)} MPa`, 'motor/composite-cases', `They are at this place: ${where}. The wall bends there, and that adds to the pull of the pressure. The burst rule of ${fix(burst)} MPa is for the tube away from its ends.`, [`The hottest peak, ${fix(peak)} MPa, uses ${share} of the strength of these fibres.`, 'The layers are assumed: helical fibres on the shortest path round the bosses, and hoops on the tube only. A real dome gets extra layers. The game takes no points for this.', model], first.p >= peak ? 'ok' : 'note', true)
    : row('Strength', 'yield', 'First yield', `${fix(first.p)} MPa`, 'motor/case-sizing', `The first place to yield: ${where}. The case still holds up to ${fix(burst)} MPa, because a tough metal that yields in one place shares the load with the metal round it.`, [`The hottest peak, ${fix(peak)} MPa, is ${share} of this. A flat dome bends most at its edge: make the dome deeper, or its wall thicker. Much more than 1.5 times the wall of the tube does not help, because a stiff dome bends the tube beside it.`, `Yield strength of the case: ${fix(ELASTIC[d.caseMat ?? 'd6ac'].fy, 0)} MPa. On the tube it is multiplied by the joint efficiency, ${d.jointEff}, because the seam is there.`, model], first.p >= peak ? 'ok' : 'note', true)];
  if (!c.preload) return out;
  const b = d.bolts ?? { n: 24, size: 8, cls: '10.9' }, holds = (BOLT_AREA[b.size] * BOLT_CLASS[b.cls]) / 1e3, push = (peak * Math.PI * caseRi(d) ** 2) / b.n / 1e3, kN = s.bolt / 1e3;
  out.push(
    row('Strength', 'joint', 'Joint opening at the seal', `${s.gap >= 0 ? '+' : '−'}${fix(Math.abs(s.gap), 2)} mm`, 'motor/closures', 'How much the gap round the O-ring grows at the hottest peak, in the radius. The flange tilts under the load and the case swells away from the closure, and the rubber has to follow.', [s.touch ? `At the bore, the two faces of the joint part by ${fix(s.open, 2)} mm. Further out they stay pressed together.` : `The two faces of the joint part by ${fix(s.open, 2)} mm at the bore, and they no longer touch anywhere. Use more bolts or stronger ones.`, 'From the same finite-element model. The bolts are tightened to 60% of their strength.'], s.touch ? undefined : 'note', true),
    row('Strength', 'bolt', 'Force in each bolt', `${fix(kN)} of ${fix(holds)} kN`, 'joints/bolted-joints', 'The force at the hottest peak, and what one bolt can hold. The gas pushes inside the ring of bolts, so the flange tilts and pries on them, and the force grows by more than the push alone.', [`An M${b.size} ${b.cls} bolt is tightened to ${fix(c.preload / 1e3)} kN. The gas pushes with ${fix(push)} kN for each bolt.`, 'The burst check compares only that push with the strength of the bolts: it leaves the prying out.'], kN < holds ? 'ok' : 'bad', true));
  return out;
}

export interface Change { key: string; label: string; from: string; to: string; peak: number; impulse: number; mass: number; time: number; burst: number } // changes in %
/** What a change of 5% in each dimension does (one step for whole numbers), and 20 °C more. */
export const whatIf = (d: MotorDesign, sandbox: boolean, tempC = 20): Change[] => whatIfSteps(d, sandbox, tempC).map((f) => f());
/** The same as a list of small jobs, so that a page can do one at a time and stay quick. */
export function whatIfSteps(d: MotorDesign, sandbox: boolean, tempC = 20): (() => Change)[] {
  const free: FiringConditions = { tempC, holds: true }, run = (e: MotorDesign, c = free) => { const f = fire(e, c, burnBackOf(e)); return { peak: f.peak, impulse: f.impulse, mass: massOf(e, f.propMass).total, time: f.burnTime, burst: f.burstPressure / f.peak }; }, base = run(d), pct = (a: number, b: number) => 100 * (a / b - 1);
  const row = (key: string, label: string, from: string, to: string, q: ReturnType<typeof run>): Change => ({ key, label, from, to, peak: pct(q.peak, base.peak), impulse: pct(q.impulse, base.impulse), mass: pct(q.mass, base.mass), time: pct(q.time, base.time), burst: pct(q.burst, base.burst) });
  const skip = ['caseOd', 'dome', 'domeWall', 'segments', 'ends', 'rhoP', 'cStar', 'tFlame', 'gamma'], out = fieldsOf(d, sandbox).filter((f) => !skip.includes(f.key)).map((f) => () => {
    const v = getField(d, f.key), whole = f.key === 'points' || f.key === 'slots', to = whole ? v + 1 : v * 1.05, e = put(d, f.key, to), show = (x: number) => `${+x.toFixed(whole ? 0 : 2)}${f.unit ? ` ${f.unit}` : ''}`;
    return row(f.key, f.part === 'insulation' ? 'Insulation' : f.label, show(v), show(to), run(e));
  });
  return [...out, () => row('temp', 'Temperature of the motor', `${tempC} °C`, `${tempC + 20} °C`, run(d, { tempC: tempC + 20, holds: true }))];
}
/** Set a dimension as it is, without its range or step. */
function put(d: MotorDesign, key: string, v: number): MotorDesign {
  const f = FIELDS.find((q) => q.key === key)!; if (f.port) return { ...d, port: { ...d.port, [key]: v } as MotorDesign['port'] };
  if (f.within === 'burn') return { ...d, burn: { r7: getField(d, 'r7'), n: getField(d, 'n'), [key]: v } }; return { ...d, [key]: v };
}
