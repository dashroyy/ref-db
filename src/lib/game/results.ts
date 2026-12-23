// What a firing says, for the results window: each number with its meaning and its working, where the specific impulse
// goes, and what a small change of each dimension would do.
import { divergence, expansionState, machFromPressure, optimumAreaRatio, thrustCoefficient } from '../nozzle.ts';
import type { BurnBack } from '../grain.ts';
import { CONTRACT, FIELDS, burnBackOf, caseLimit, degrees, fieldsOf, getField, maxExpected, rangeOf, startOf, tubeMass, type Order } from './contract.ts';
import { LATE, bareCase, bondOf, bondPeakOf } from './heat.ts';
import { makingRows, type Terms } from './making.ts';
import { massOf } from './mass.ts';
import { P_AMB, P_THRUST, T_REF, actionOf, burnLaw, caseRi, endInsulOf, fire, frameAt, grainOd, metalOf, nozzleLoss, propOf, segmentsOf, strengths, type Firing, type FiringConditions, type Frame, type MotorDesign } from './motor.ts';
import { caseOf, firstLimit } from './shell.ts';
import type { Plan } from './plan.ts';
import { BOLT_AREA, BOLT_CLASS, ELASTIC } from './stock.ts';

export const G0 = 9.80665;
export interface Row { key: string; group: string; label: string; value: string; mark?: 'ok' | 'bad' | 'note' | 'warn'; say: string; how: string[]; page: string; margin?: boolean } // margin: hidden in a contract until the design is checked
export interface Loss { label: string; isp: number; say: string } // s

const fix = (v: number, k = 1) => (Number.isFinite(v) ? v.toFixed(k) : '–'), rootOf = (D: number) => (Math.PI * D * D) / 4, deg = (T: number) => `${fix(T, 0)} °C`.replace('-', '−');
/** ∫ of a value over some frames. */
const area = (q: Frame[], of: (g: Frame) => number) => { let I = 0; for (let i = 1; i < q.length; i++) I += ((of(q[i]) + of(q[i - 1])) / 2) * (q[i].t - q[i - 1].t); return I; };
const gas = (g: Frame) => g.p * rootOf(g.throat); // what leaves the throat goes with this
/**
 * Means over the action time: thrust N, pressure at the nozzle MPa, and mass flow kg/s. All three are taken over the same
 * time, so mean thrust ÷ (mean flow × g) is the specific impulse of the main burn.
 */
export function action(f: Firing) {
  const [from, to] = actionOf(f.frames), last = f.frames[f.frames.length - 1], at = (t: number) => (t >= last.t ? last : frameAt(f, t)), q = [at(from), ...f.frames.filter((g) => g.t > from && g.t < to), at(to)], time = Math.max(1e-6, to - from), all = area(f.frames, gas);
  return { time, from, to, F: area(q, (g) => g.F) / time, p: area(q, (g) => g.p) / time, share: all > 0 ? area(q, gas) / all : 0 }; // share of the gas that leaves in this time
}
/** When the flame first reaches the case (or the segments have burned out from their ends), at the front and at the aft end, s. NaN if the firing ends before. */
export function webTimes(f: Firing, web: number) {
  const when = (of: (g: Frame) => number) => { const i = f.frames.findIndex((g) => of(g) >= web * (1 - 1e-6)); if (i < 1) return NaN; const [a, b] = [f.frames[i - 1], f.frames[i]]; return a.t + ((web - of(a)) / (of(b) - of(a) || 1)) * (b.t - a.t); };
  const front = when((g) => g.y), aft = when((g) => g.yAft); return { front, aft, first: Math.min(front, aft) };
}
/** Is the pressure outside the range in which the burn law of the propellant holds? Then in words what that means. */
export function rangeNote(d: MotorDesign, peak: number): string | null {
  const [lo, hi] = propOf(d).range, is = `The burn law of this propellant counts as measured from ${lo} to ${hi} MPa (a game value).`;
  return peak < 1 ? `${is} Below about 1 MPa a real motor may not keep burning: it can go out, or burn in puffs.` : peak < lo ? `${is} This motor stays below that, so its numbers are a guess.` : peak > hi ? `${is} This motor goes above that, so its numbers are a guess. Real propellants often burn much faster there.` : null;
}

/**
 * Where the specific impulse goes. It starts from the charge burned at the highest pressure through a nozzle that always
 * expands to the outside pressure, and takes one ideal away at a time, down to the thrust of the firing.
 */
export function losses(d: MotorDesign, f: Firing): { ideal: number; steps: Loss[]; real: number } {
  const g = propOf(d).gamma, Cf = (p: number, eps: number, l = 1) => Math.max(0, thrustCoefficient(g, eps, p, P_AMB, l).cf), lambda = divergence(d.coneDeg), lost = nozzleLoss(d), good = 1 - lost.particles; // no thrust below 0, frame by frame, as in fire()
  const best = (p: number) => Cf(p, Math.max(1.0001, optimumAreaRatio(g, p, P_AMB))), choked = 2.2 * P_AMB, sum = (from: number, of: (p: number, D: number) => number) => area(f.frames, (v) => (v.p > from ? of(v.p, v.throat) * gas(v) : 0));
  const W = Math.max(1e-9, burnedMass(d, f) * G0), top = best(Math.max(2.3 * P_AMB, ...f.frames.map((q) => q.p))), bent = sum(P_THRUST, (p, D) => Cf(p, (d.exitD / D) ** 2, lambda));
  const I = [sum(0, () => top), sum(choked, best), sum(P_THRUST, best), sum(P_THRUST, (p, D) => Cf(p, (d.exitD / D) ** 2)), bent, good * bent, f.impulse].map((v) => v / W);
  const word: [string, string][] = [
    ['Pressure below the peak', 'Gas from a lower pressure expands less, so it leaves more slowly. A flatter trace loses less here.'],
    ['Weak tail of the burn', 'At the end the pressure is too low for the nozzle to work well. This model counts no thrust below 0.4 MPa.'],
    ['Exit cone not matched', 'One cone fits one pressure. When the jet leaves above or below the outside pressure, some thrust is lost. The wear of the throat changes the match too.'],
    ['Gas leaving at an angle', 'Gas along the wall of the cone leaves sideways by the half-angle. A narrower cone loses less, but it is longer and heavier.'],
    ['Particles lag behind the gas', `The solid particles in the exhaust are slower and hotter than the gas around them. ${(100 * lost.particles).toFixed(1)}% of the thrust here (a game value): more with a smoky propellant, and more in a small nozzle.`],
    ['Slow gas along the wall', `A thin layer of gas sticks to the wall of the nozzle. ${(100 * lost.wall).toFixed(0)}% of the thrust (a game value).`],
  ];
  return { ideal: I[0], steps: word.map(([label, say], i) => ({ label, say, isp: I[i] - I[i + 1] })), real: I[6] };
}
/** The propellant that has burned: all of it, or the part before a burst. */
export const burnedMass = (d: MotorDesign, f: Firing) => (f.burst ? Math.min(f.propMass, area(f.frames, gas) / propOf(d).cStar) : f.propMass);

const SHAPE = (start: number, peak: number, late: number) => (peak / Math.min(start, late) < 1.12 ? 'neutral' : late > 1.08 * start ? 'progressive' : late < 0.92 * start ? 'regressive' : 'humped');
/** Is the pressure level, climbing or falling up to the first contact with the case? */
export function shapeOf(f: Firing, bb: BurnBack) { const on = f.frames.filter((q) => Math.max(q.y, q.yAft) <= bb.web * 0.97 + 1e-9), a = on[0].pHead, b = on[on.length - 1].pHead; return SHAPE(a, Math.max(...on.map((q) => q.pHead)), b); }

export interface Of { d: MotorDesign; f: Firing; bb: BurnBack; tempC: number; dry: number; cond?: FiringConditions; order?: Order; made?: { p: Plan; t: Terms } } // dry: mass of the motor without its charge, kg. cond: how it was fired, if not just at tempC. order: whose limits and temperatures count, if not those of the demonstration. made: the plan of its batch, for the group Making
/** The firing to read means and times from. After a burst it is the same firing in a case that holds, because a burst at ignition has no means. */
export const heldOf = ({ d, f, bb, tempC, cond }: Of) => (f.burst ? fire(d, { ...(cond ?? { tempC }), holds: true }, bb) : f);
export function resultsOf(n: Of): Row[] {
  const { d, bb, tempC, dry, order: o = CONTRACT } = n, was = n.f, f = heldOf(n), if_ = was.burst ? ', if it had held' : '';
  const P = propOf(d), law = burnLaw(d), act = action(f), A0 = rootOf(d.throatD), eps = (d.exitD / d.throatD) ** 2, metal = metalOf(d), s = segmentsOf(d), hot = fire(d, { tempC: o.tHot, holds: true }, bb), cold = fire(d, { tempC: o.tCold, holds: true }, bb), most = maxExpected(d, hot), HOT = degrees(o.tHot);
  const isp = f.impulse / f.propMass / G0, flow = (f.propMass * act.share) / act.time, all = dry + f.propMass, burns = bb.steps.filter((q) => q.burnArea > 0), Kn = Math.max(...burns.map((q) => q.burnArea)) / A0, shape = shapeOf(f, bb), thrusts = f.impulse > 0, pick = expansionState(thrustCoefficient(P.gamma, eps, act.p, P_AMB).pe, P_AMB), best = optimumAreaRatio(P.gamma, act.p, P_AMB);
  const factor = f.burstPressure / most.p, bond = bondOf(d, f, metal.heat), worst = bondOf(d, hot, metal.heat), limit = caseLimit(d, o), J = bb.portArea0 / A0, ro = d.caseOd / 2, ri = ro - d.wall, end = f.frames[f.frames.length - 1].throat, k = 1 / (1 - law.n), web = webTimes(f, bb.web), first = f.frames[0], note = rangeNote(d, f.peak), lost = nozzleLoss(d);
  const left = (bb.sliverFraction * Math.max(0, s.each - s.ends * bb.web)) / s.each, eaten = s.ends > 0 && bb.web >= bb.burnout * (1 - 1e-9), start = startOf(d, f, bb, n.cond ?? { tempC }), same = Math.abs(web.front - web.aft) < 0.05;
  const weak = f.weakest === 'case' ? 'the tube' : f.weakest === 'dome' ? 'the domes' : 'the closure', row = (group: string, key: string, label: string, value: string, page: string, say: string, how: string[], mark?: Row['mark'], margin = false): Row => ({ key, group, label, value, page, say, how, mark, margin });
  return [
    row('Thrust', 'impulse', was.burst ? 'Total impulse, up to the burst' : 'Total impulse', `${fix(was.impulse / 1e3)} kN·s`, 'motor/charge-design', 'The whole push of the motor: thrust multiplied by the time it lasts. It is the first number that a customer asks for.', ['I = ∫ F dt, the area under the thrust trace.', was.burst ? `The case burst at ${fix(was.burst.t)} s. If it had held, the motor would have made ${fix(f.impulse / 1e3)} kN·s.` : thrusts ? `Mean thrust ${fix(act.F / 1e3)} kN × ${fix(act.time)} s ≈ ${fix((act.F * act.time) / 1e3)} kN·s, and the rest comes from the tail.` : 'The pressure stays below 0.4 MPa, where this model counts no thrust.']),
    row('Thrust', 'thrust', `Mean and peak thrust${if_}`, `${fix(act.F / 1e3)} and ${fix(Math.max(...f.frames.map((q) => q.F)) / 1e3)} kN`, 'verify/static-firing', 'The mean is taken over the action time, while the pressure is above a tenth of its peak.', ['F = C_F · p · A_t: a pressure, on the area of the throat, times a coefficient for the nozzle.', `The action time is ${fix(act.time)} s. The mean pressure and the mean mass flow are taken over the same time.`]),
    row('Thrust', 'time', `Web, action and total time${if_}`, `${fix(web.first)}, ${fix(act.time)} and ${fix(f.burnTime)} s`, 'verify/static-firing', 'The action time is the burn time that this game quotes everywhere. It runs while the pressure is above a tenth of its peak. The total time is longer, because the last slivers burn on at a low pressure.', [`Web time: ${eaten ? 'the segments have burned out from their ends' : 'the flame first reaches the case'} at ${fix(web.first)} s.`, `Action time: from ${fix(act.from)} s to ${fix(act.to)} s.`, `Total time: the last propellant is gone at ${fix(f.burnTime)} s. That end is a thin tail, so it is the least certain of the three.`]),
    row('Thrust', 'isp', `Specific impulse${if_}`, `${fix(isp, 0)} s`, 'motor/propellant', 'Impulse for each unit of propellant weight. It says how good the propellant and the nozzle are, whatever the size of the motor.', ['I_sp = I ÷ (m · g).', `${fix(f.impulse / 1e3)} kN·s ÷ (${fix(f.propMass)} kg × 9.81 m/s²) = ${fix(isp, 0)} s.`, `Particles in the exhaust and slow gas at the wall take ${fix(100 * (lost.particles + lost.wall))}% of the thrust here (game values). The Losses page shows where the rest of the ideal value went.`]),
    row('Thrust', 'flow', `Mean mass flow${if_}`, `${fix(flow, 2)} kg/s`, 'motor/propellant-grain', 'How fast the charge turns to gas, over the action time.', ['ṁ = p · A_t ÷ c*, and it also equals density × burning area × burn rate.', `c* is ${fix(P.cStar, 0)} m/s for this propellant.`, ...(thrusts ? [`Check: ${fix(act.F / 1e3)} kN ÷ (${fix(flow, 2)} kg/s × 9.81 m/s²) = ${fix(act.F / flow / G0, 0)} s, the specific impulse without the weak tail.`] : [])]),
    row('Pressure', 'peak', `Peak and mean pressure${if_}`, `${fix(f.peak)} and ${fix(act.p)} MPa`, 'motor/propellant-grain', `${note ? `${note} ` : ''}The case has to carry the peak, at the front of the charge. The mean, at the nozzle, sets how well the nozzle works.`, [`The pressure settles where the gas made equals the gas that leaves: p = (ρ · a · c* · K_n)^(1/(1−n)), with K_n = burning area ÷ throat area. The highest K_n is ${fix(Kn, 0)}.`, `With n = ${fix(law.n, 2)} the power is ${fix(k, 2)}: 10% more burning area gives ${fix(100 * (1.1 ** k - 1), 0)}% more pressure.`, `At the start the front sees ${fix(first.pHead, 2)} MPa and the nozzle ${fix(first.p, 2)} MPa, because the gas gives up pressure to speed up along the port. The gap closes as the port opens.`], note ? 'warn' : undefined),
    row('Pressure', 'shape', 'Shape of the trace', shape[0].toUpperCase() + shape.slice(1), 'motor/propellant-grain', { neutral: 'The pressure stays nearly level, so the case is used well through the whole burn.', progressive: 'The pressure climbs, because the burning area grows. The case is sized by the last moment and is too strong before it.', regressive: 'The pressure falls. The peak comes at the start.', humped: 'The pressure rises and falls again, so the peak is in the middle of the burn.' }[shape], [`Burning area, largest ÷ smallest before the flame reaches the case: ${fix(f.areaRatio, 2)}.`, 'A round bore climbs. A star, slots or burning ends can level it. Fast gas in a tight port adds pressure at the start.'], shape === 'neutral' ? 'ok' : 'note'),
    row('Pressure', 'temp', 'Peak, cold to hot', `${fix(cold.peak)} to ${fix(hot.peak)} MPa`, 'motor/propellant', 'A warm charge burns faster. The case is sized for the hottest firing, and the impulse is checked in the coldest.', [`From ${degrees(o.tCold).replace(' °C', '')} to ${HOT} the burn rate changes by ${fix(100 * (Math.exp(P.sigmaP * (o.tHot - o.tCold)) - 1), 0)}% at one pressure.`, `The pressure changes by more, to the power ${fix(k, 2)}: ${fix(100 * (hot.peak / cold.peak - 1), 0)}%.`], undefined, true),
    row('Pressure', 'most', 'Maximum expected pressure', `${fix(most.p)} MPa`, 'motor/case-sizing', 'The highest pressure to count on in any motor of a batch: the peak of the hottest firing at the front of the charge, and some more because no two motors are the same.', [`Hot peak ${fix(hot.peak, 2)} MPa × (1 + 3 × ${fix(100 * most.sigma)}%) = ${fix(most.p, 2)} MPa.`, `One standard deviation is 1% of burn rate, 0.3% of burning area and 0.3% of throat area (game values). Together they are ${fix((100 * most.sigma) / k, 2)}%, and the pressure follows them to the power ${fix(k, 2)}.`], undefined, true),
    row('Charge', 'web', `Web and mean burn rate${if_}`, `${fix(bb.web)} mm at ${fix(bb.web / web.first)} mm/s`, 'motor/charge-design', `The web is the shortest way for the flame from the port to the case, or half a segment if both ends burn. Web ÷ rate gives the time until ${eaten ? 'the segments have burned out' : 'the flame first reaches the case'}, ${fix(web.first)} s.${eaten ? '' : ` The slivers then burn until ${fix(f.burnTime)} s.`}`, [`Rate = a · pⁿ = ${fix(law.a, 2)} × p^${fix(law.n, 2)}, in mm/s with p in MPa, at 20 °C and in slow gas.`, ...(same ? [] : [`The web is gone after ${fix(web.aft, 2)} s at the nozzle end and after ${fix(web.front, 2)} s at the front${web.aft < web.front ? ', because the fast gas near the nozzle makes the charge burn faster' : ', where the pressure is a little higher'}.`]), eaten ? 'Nothing is left: the segments burn out from their ends first.' : `Sliver left when the flame first reaches the case: ${fix(100 * left)}% of the charge. It burns in the tail.`]),
    row('Charge', 'load', 'Space filled with propellant', `${fix((100 * bb.propVolume) / (rootOf(grainOd(d)) * d.grainLength), 0)}%`, 'motor/charge-design', 'More propellant in the same case gives more impulse, but it leaves a smaller port and longer way for heat and strain.', [`${s.n > 1 ? `${s.n} segments of ${fix(s.each, 0)} mm, with ${fix(s.gap, 0)} mm between them` : 'One piece'}${s.ends ? `, and ${s.ends === 1 ? 'one burning end' : 'two burning ends'} on each` : ''}.`, `The charge weighs ${fix(f.propMass)} kg.`]),
    row('Charge', 'port', 'Port ÷ throat area', fix(J, 2), 'motor/erosive-burning', `A tight port makes the gas fast. Fast gas makes the charge burn faster near the nozzle (erosive burning), and the pressure jumps at the start. ${start.say}`, [`${fix(bb.portArea0, 0)} mm² ÷ ${fix(A0, 0)} mm².`, 'A usual first screen asks for 2 or more. The burst factor counts the jump, but below 2 it grows so steeply that a small error in the law would matter.', 'The law of Mukunda and Paul was checked with ports of 20 to 90 mm. A star or a slotted port counts here with one mean diameter.'], J >= 2 ? 'ok' : 'bad', true),
    row('Nozzle', 'exit', 'Exit ÷ outside pressure', fix(pick.ratio, 2), 'motor/nozzle', { optimum: 'The jet leaves at the outside pressure: the most thrust for this chamber pressure.', over: 'The cone is a little too large here: the jet leaves below the outside pressure, and the air squeezes it.', under: 'The cone is small: the jet leaves with pressure to spare, and spreads outside.', separated: 'The cone is much too large here: the jet is likely to come off the wall.', vacuum: '' }[pick.state], [`At the mean pressure of ${fix(act.p)} MPa ${Number.isFinite(best) ? `the best area ratio is ${fix(best)}. This one is ${fix(eps)}.` : 'the gas does not even reach the speed of sound, so no cone would help.'}`, `Gas speeds up to Mach ${fix(machFromPressure((pick.ratio * P_AMB) / act.p, P.gamma), 2)} at the exit.`], pick.state === 'separated' ? 'bad' : undefined, true),
    row('Nozzle', 'wear', 'Throat, before and after', `${fix(d.throatD)} to ${fix(end)} mm`, 'motor/nozzle', 'Hot gas and particles wear the throat. It opens, so the pressure falls towards the end.', [`Area up by ${fix(100 * ((end / d.throatD) ** 2 - 1))}%. The pressure follows that to the power ${fix(k, 2)}.`]),
    row('Strength', 'burst', 'Burst ÷ maximum expected', fix(factor, 2), 'motor/case-sizing', `The burst factor: how much stronger the motor is than the maximum expected pressure needs. Here ${weak} would fail first, at ${fix(f.burstPressure)} MPa.`, [`Lamé, at the bore: p = σ (r_o² − r_i²) ÷ (r_o² + r_i²), with σ = ${fix(d.uts * d.jointEff, 0)} MPa.`, `${fix(f.burstPressure, 2)} ÷ ${fix(most.p, 2)} MPa = ${fix(factor, 2)}.`, `Hoop stress at the peak of this firing: ${fix(Math.max(...f.frames.map((q) => q.hoop)), 0)} MPa. Thin-wall check: p · r ÷ t = ${fix((f.peak * ri) / d.wall, 0)} MPa.`], factor >= o.burstFactor ? 'ok' : 'bad', true),
    row('Strength', 'mass', 'Total mass and propellant share', `${fix(all)} kg, ${fix((100 * f.propMass) / all, 0)}%`, 'motor/mass-properties', 'The share is the part of the motor that does the work. Large motors reach a higher share than small ones.', [`${fix(f.propMass)} kg of propellant in a motor of ${fix(all)} kg, as drawn.`, `Tube, liner and charge alone: ${fix((100 * f.propMass) / tubeMass(d, f.propMass).total, 0)}%.`]),
    ...stressRows(d, hot.peak, row),
    row('Heat', 'bond', 'Case behind the charge', deg(bond.tube.peak), 'motor/insulation', `The hottest that the ${metal.look === 'wound' ? 'wound case' : 'metal'} gets behind the charge, often long after the burn, while heat soaks through.`, [`On the hottest day, starting at ${HOT}: ${deg(worst.tube.peak)}. Limit used here: ${deg(limit)}.`, bareCase(d) ? 'The gaps and the burning ends leave some insulation bare from the start, so it has to last for the whole burn.' : `The charge covers the insulation until the flame gets there, and that saves a lot of thickness. No charge burns quite evenly, so the flame is taken to be there in the last ${100 * LATE}% of the burn at the latest (a game value).`], worst.tube.peak <= limit ? 'ok' : 'bad', true),
    row('Heat', 'ends', 'Case at the ends', deg(bond.ends.peak), 'motor/insulation', 'The hottest that the case gets at the front dome and behind the charge. No propellant covers the insulation there, so it is bare from ignition.', [`On the hottest day, starting at ${HOT}: ${deg(worst.ends.peak)}. Limit used here: ${deg(limit)}.`, `The gas wears ${fix(bond.ends.worn)} mm of the ${fix(endInsulOf(d))} mm away, with the heat that is in it, and the char goes ${fix(bond.ends.char)} mm deep. The rates of wear are illustrative.`], worst.ends.peak <= limit ? 'ok' : 'bad', true),
    ...(n.made ? makingRows(d, n.made, row) : []),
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

export type Effect = 'peak' | 'impulse' | 'mass' | 'time' | 'burst' | 'bond' | 'port';
/** Changes in %, and of the case temperature (`bond`) in °C. A value is NaN when there is nothing to compare with. `limit`: a limit that the change would break, or one that it would meet again. */
export interface Change extends Record<Effect, number> { key: string; label: string; from: string; to: string; limit: Partial<Record<Effect, 'breaks' | 'meets'>> }
/** What a change of 5% in each dimension does (one step for whole numbers), and 20 °C more. `by` is −0.05 for the other direction. */
export const whatIf = (d: MotorDesign, sandbox: boolean, tempC = T_REF, by = 0.05, o: Order = CONTRACT): Change[] => whatIfSteps(d, sandbox, tempC, by, o).map((f) => f());
/** The same as a list of small jobs, so that a page can do one at a time and stay quick. */
export function whatIfSteps(d: MotorDesign, sandbox: boolean, tempC = T_REF, by = 0.05, o: Order = CONTRACT): (() => Change)[] {
  const run = (e: MotorDesign, T = tempC) => {
    const bb = burnBackOf(e), f = fire(e, { tempC: T, holds: true }, bb), hot = fire(e, { tempC: o.tHot, holds: true }, bb), most = maxExpected(e, hot), v = { peak: f.peak, impulse: f.impulse, mass: massOf(e, f.propMass).total, time: f.action, burst: f.burstPressure / most.p, bond: bondPeakOf(e, f, metalOf(e).heat), port: (4 * bb.portArea0) / (Math.PI * e.throatD ** 2) };
    // the limits of the results page. The impulse is a limit only in a contract, and in the cold
    return { v, ok: { burst: v.burst >= o.burstFactor, bond: bondPeakOf(e, hot, metalOf(e).heat) <= caseLimit(e, o), port: v.port >= 2, ...(sandbox ? {} : { impulse: fire(e, { tempC: o.tCold, holds: true }, bb).impulse >= o.impulse }) } as Partial<Record<Effect, boolean>> };
  };
  let base: ReturnType<typeof run> | null = null; const row = (key: string, label: string, from: string, to: string, e: MotorDesign, T = tempC): Change => {
    const was = (base ??= run(d)), q = run(e, T), pct = (k: Effect) => (was.v[k] > 0 ? 100 * (q.v[k] / was.v[k] - 1) : NaN), limit: Change['limit'] = {}; for (const k of Object.keys(q.ok) as Effect[]) if (q.ok[k] !== was.ok[k]) limit[k] = q.ok[k] ? 'meets' : 'breaks';
    return { key, label, from, to, limit, peak: pct('peak'), impulse: pct('impulse'), mass: pct('mass'), time: pct('time'), burst: pct('burst'), port: pct('port'), bond: q.v.bond - was.v.bond };
  };
  const skip = ['caseOd', 'dome', 'domeWall', 'segments', 'ends', 'rhoP', 'cStar', 'tFlame', 'gamma'], whole = (f: { key: string }) => f.key === 'points' || f.key === 'slots', less = by < 0 ? -1 : 1, out = fieldsOf(d, sandbox).filter((f) => !skip.includes(f.key) && !(whole(f) && getField(d, f.key) + less < rangeOf(f, d)[0])).map((f) => () => {
    const v = getField(d, f.key), to = whole(f) ? v + less : v * (1 + by), show = (x: number) => `${+x.toFixed(whole(f) ? 0 : 2)}${f.unit ? ` ${f.unit}` : ''}`;
    return row(f.key, f.key === 'endInsulation' ? 'Insulation at the ends' : f.part === 'insulation' ? 'Insulation' : f.label, show(v), show(to), put(d, f.key, to));
  });
  return [...out, () => row('temp', 'Temperature of the motor', `${tempC} °C`, `${tempC + 20 * less} °C`, d, tempC + 20 * less)];
}
/** Set a dimension as it is, without its range or step. */
function put(d: MotorDesign, key: string, v: number): MotorDesign {
  const f = FIELDS.find((q) => q.key === key)!; if (f.port) return { ...d, port: { ...d.port, [key]: v } as MotorDesign['port'] };
  if (f.within === 'burn') return { ...d, burn: { r7: getField(d, 'r7'), n: getField(d, 'n'), [key]: v } }; return { ...d, [key]: v };
}
