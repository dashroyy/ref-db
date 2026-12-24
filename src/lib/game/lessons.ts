// Short lessons at the bench. Each one starts from a motor with one fault and has goals that are measured on the design.
// `answer` is one way to meet them; a test checks that the start misses a goal and the answer meets them all.
import type { BurnBack } from '../grain.ts';
import { expansionState, thrustCoefficient } from '../nozzle.ts';
import { CONTRACT, SANDBOX, caseLimit, choose, maxExpected, setField, setPort, startOf, tubeMass } from './contract.ts';
import { bondOf, type Bond } from './heat.ts';
import { P_AMB, fire, metalOf, propOf, type Firing, type MotorDesign } from './motor.ts';
import { action } from './results.ts';
import { setMake } from './make.ts';
import { oneIn, planOf, shareLost, termsOf } from './making.ts';
import type { Plan } from './plan.ts';

/** What a goal can read: the design, its firing at 20 °C and its burn-back. The rest is worked out once, when it is asked for. `bond` is for the hottest firing. */
export interface Seen { d: MotorDesign; f: Firing; bb: BurnBack; hot: Firing; cold: Firing; bond: Bond; plan: Plan } // plan: of a batch of 12
export function seen(d: MotorDesign, f: Firing, bb: BurnBack): Seen {
  let hot: Firing | null = null, cold: Firing | null = null, bond: Bond | null = null, plan: Plan | null = null;
  return { d, f, bb, get hot() { return (hot ??= fire(d, { tempC: CONTRACT.tHot, holds: true }, bb)); }, get cold() { return (cold ??= fire(d, { tempC: CONTRACT.tCold, holds: true }, bb)); }, get bond() { return (bond ??= bondOf(d, this.hot, metalOf(d).heat)); }, get plan() { return (plan ??= planOf(d, bb, termsOf(12))); } };
}
export interface Goal { label: string; now(s: Seen): string; ok(s: Seen): boolean }
export interface Lesson { key: string; title: string; part: string; task: string; hint: string; why: string; page: string; start: MotorDesign; goals: Goal[]; answer: MotorDesign; make?: boolean } // make: it is done in the Make tab

const with_ = (d: MotorDesign, o: Record<string, number>) => Object.entries(o).reduce((e, [k, v]) => setField(e, k, v, true), d);
const between = (label: string, of: (s: Seen) => number, lo: number, hi: number, unit = '', k = 1): Goal => ({
  label: `${label} ${lo === -Infinity ? `≤ ${hi}` : hi === Infinity ? `≥ ${lo}` : `${lo} to ${hi}`}${unit}`, now: (s) => of(s).toFixed(k), ok: (s) => { const v = +of(s).toFixed(k); return v >= lo && v <= hi; },
});
const J = (s: Seen) => s.bb.portArea0 / ((Math.PI * s.d.throatD ** 2) / 4), burst = (s: Seen) => s.f.burstPressure / maxExpected(s.d, s.hot).p, jump = (s: Seen) => { const a = startOf(s.d, s.f, s.bb); return a.p / a.even; }, impulse = (s: Seen) => s.f.impulse / 1e3;
/** The limit belongs to the material of the case, so it stands beside the value. */
const cool: Goal = { label: 'Case within its limit, at +60 °C', now: (s) => `${s.bond.peak.toFixed(0)} of ${caseLimit(s.d)} °C`, ok: (s) => s.bond.peak <= caseLimit(s.d) };
const exit = (s: Seen) => expansionState(thrustCoefficient(propOf(s.d).gamma, (s.d.exitD / s.d.throatD) ** 2, action(s.f).p, P_AMB).pe, P_AMB).ratio;

const round = setPort(SANDBOX, 'circular'), thin = with_(SANDBOX, { wall: 0.8 }), bare = with_(SANDBOX, { insulation: 1.6 }), quick: MotorDesign = with_(with_(SANDBOX, { n: 0.6 }), { throatD: 46.5 }), heavy = with_(choose(SANDBOX, 'caseMat', 's4130'), { wall: 3 });
const pieces = with_(round, { segments: 3, ends: 2, throatD: 40 });

export const LESSONS: Lesson[] = [
  {
    key: 'throat', title: 'The throat sets the pressure', part: 'throat', page: 'motor/nozzle', start: with_(SANDBOX, { throatD: 39 }),
    task: 'This motor runs at too high a pressure. Bring the peak down to about 7 MPa by changing the throat diameter only.',
    goals: [between('Peak pressure', (s) => s.f.peak, 6.8, 7.2, ' MPa')], hint: 'Gas is made at the burning surface and leaves through the throat. Give it a wider way out: try 46 mm.',
    why: 'The pressure settles where the gas made equals the gas that leaves. The burning rate rises with pressure too, so the pressure moves by more than the throat area: here, to the power 1.54. That is why throats are measured to hundredths of a millimetre.', answer: with_(SANDBOX, { throatD: 46 }),
  },
  {
    key: 'port', title: 'Shape the port, shape the trace', part: 'charge', page: 'motor/propellant-grain', start: round,
    task: 'A round bore gets bigger as it burns, so the pressure climbs all the way. Choose another port, so that the burning area changes by less than 40%.',
    goals: [between('Burning area, max ÷ min', (s) => s.f.areaRatio, -Infinity, 1.4, '', 2), between('Total impulse', impulse, 75, Infinity, ' kN·s')], hint: 'Pick the charge and change the port to a star. Look at the coloured bands of the cross-section: each one is the same time of burning, so wide bands burn fast.',
    why: 'The flame moves straight into the surface. In a round bore the circle grows. In a star the points burn away while the bore grows, and the two nearly cancel. A flat trace uses the case well through the whole burn.', answer: SANDBOX,
  },
  {
    key: 'segments', title: 'Level a round bore', part: 'charge', page: 'motor/charge-design', start: round,
    task: 'Keep the round bore this time. Cut the charge into segments, and let their ends burn, until the burning area changes by less than 20%.',
    goals: [{ label: 'Port: a round bore', now: (s) => (s.d.port.kind === 'circular' ? 'yes' : 'no'), ok: (s) => s.d.port.kind === 'circular' }, between('Burning area, max ÷ min', (s) => s.f.areaRatio, -Infinity, 1.2, '', 2)], hint: 'Let both ends of each segment burn. Then try two, three and four segments. Too many, and the trace falls.',
    why: 'The bore grows while the ends eat the segment shorter. With the right length the two cancel. The price is at the gaps: hot gas touches the insulation there from the start, so it has to be much thicker.', answer: pieces,
  },
  {
    key: 'hot', title: 'Size the case for the hot day', part: 'case', page: 'motor/case-sizing', start: thin,
    task: 'A warm charge burns faster and at a higher pressure. Take the peak at +60 °C and add 5%, because no two motors are the same: that is the maximum expected pressure. Make this case at least 1.5 times as strong as that needs, and no heavier than 5 kg.',
    goals: [between('Burst ÷ maximum expected', burst, 1.5, Infinity, '', 2), between('Case tube', (s) => tubeMass(s.d, 0).shell, -Infinity, 5, ' kg')], hint: 'Pick the case and add wall, a little at a time. The burst pressure grows in step with the wall.',
    why: 'Hoop stress is pressure × radius ÷ wall. The case is sized for the maximum expected pressure: the hottest firing, and three standard deviations of the scatter between motors. The factor then covers what is not known, such as flaws and loads that nobody thought of.', answer: with_(SANDBOX, { wall: 1.1 }),
  },
  {
    key: 'metal', title: 'Strength for its weight', part: 'case', page: 'motor/composite-cases', start: heavy,
    task: 'The case of this motor is a common low-alloy steel, and heavy. Keep the burst factor at 1.5 or more, and bring the tube below 2.5 kg.',
    goals: [between('Burst ÷ maximum expected', burst, 1.5, Infinity, '', 2), between('Case tube', (s) => tubeMass(s.d, 0).shell, -Infinity, 2.5, ' kg')], hint: 'What counts is strength ÷ density. Try titanium and the wound cases, then make the wall as thin as the factor allows.',
    why: 'A wound carbon case is about as strong as a very good steel at a fifth of the density. The catch is heat: its resin softens near 120 °C, and with this insulation it would reach about 160 °C after a firing on the hottest day. It needs more insulation than steel does.', answer: with_(choose(SANDBOX, 'caseMat', 'carbon'), { wall: 1 }),
  },
  {
    key: 'insulation', title: 'Keep the case cool', part: 'insulation', page: 'motor/insulation', start: bare,
    task: 'The insulation is too thin, and the case gets too hot after a firing on the hottest day. Protect it, behind the charge and at the ends, but use no more than 3 kg of insulation.',
    goals: [cool, between('Insulation', (s) => tubeMass(s.d, 0).liner, -Infinity, 3, ' kg')], hint: 'Two things help: thickness, and the material. The panel of the insulation shows the hottest case at +60 °C. The ends are bare from ignition, so they need about twice as much.',
    why: 'Heat soaks through rubber slowly. The case is often hottest long after the burn, while the charred layer cools through it. Twice the thickness takes about four times as long to cross. The charge covers the insulation until the flame gets there, but nothing covers it at the ends.', answer: with_(SANDBOX, { insulation: 4 }),
  },
  {
    key: 'cone', title: 'Match the exit cone', part: 'cone', page: 'motor/nozzle', start: with_(SANDBOX, { exitD: 88, coneDeg: 20 }),
    task: 'The jet leaves with pressure to spare. Change the cone until it leaves at 0.9 to 1.1 times the outside pressure, and raise the impulse to 79.3 kN·s.',
    goals: [between('Exit ÷ outside pressure', exit, 0.9, 1.1, '', 2), between('Total impulse', impulse, 79.3, Infinity, ' kN·s')], hint: 'A wider exit lets the gas expand further. Then make the half-angle smaller, about 12°, so that less gas leaves sideways.',
    why: 'The nozzle turns pressure into speed. Too small a cone wastes pressure; too large a one drops below the outside air and is pulled back. The best size depends on the pressure outside, so nozzles for high altitude are much larger.', answer: with_(SANDBOX, { exitD: 119, coneDeg: 12 }),
  },
  {
    key: 'exponent', title: 'A touchy propellant', part: 'propellant', page: 'motor/propellant', start: quick,
    task: 'The burn rate of this propellant follows the pressure too closely. Change its pressure exponent until the peak rises by no more than 25% from −40 to +60 °C.',
    goals: [between('Hot peak ÷ cold peak', (s) => s.hot.peak / s.cold.peak, -Infinity, 1.25, '', 2), between('Peak pressure', (s) => s.f.peak, 6, 10, ' MPa')], hint: 'Pick the propellant and lower the pressure exponent. Watch the peak pressure as well.',
    why: 'Every change of burn rate or area is raised to the power 1 ÷ (1 − n). At n = 0.35 that is 1.5, and at 0.6 it is 2.5. At n = 1 nothing would hold the pressure at all, so real propellants stay well below that.', answer: with_(quick, { n: 0.35 }),
  },
  {
    key: 'loading', title: 'Full, but not too full', part: 'charge', page: 'motor/erosive-burning', start: with_(SANDBOX, { valleyD: 34, tipD: 92, throatD: 50 }),
    task: 'The port is so tight that the gas rushes through it, and the charge near the nozzle burns twice as fast. Look at the chart: the pressure starts 1.6 times as high as it would without that (the dotted line). Bring this jump down to 1.2 times, and keep 80 kN·s.',
    goals: [between('Erosive jump at the start', jump, -Infinity, 1.2, ' times', 2), between('Total impulse', impulse, 80, Infinity, ' kN·s')], hint: 'Drag the white points of the cross-section outwards, until the port has about 2.5 times the area of the throat. Open it too far and you lose propellant.',
    why: 'Propellant is only useful if the gas can get out. Fast gas along the port strips heat into the charge, and the end near the nozzle burns faster (erosive burning). The pressure jumps at the start, and that end burns through first. A smaller throat hardly helps, although it makes the ratio look better: the higher pressure makes more gas, which rushes just as much.', answer: with_(SANDBOX, { valleyD: 50, tipD: 110, throatD: 45 }),
  },
  {
    key: 'seam', title: 'The seam nobody X-rayed', part: 'case', page: 'make/ndt', make: true, start: setMake(SANDBOX, { look: 'none' }),
    task: 'This case is rolled and welded, and nobody has looked into the seam. One motor in ten is lost, although each of them looks sound. Bring that below 1 in 200 and the burst factor to 1.5, for no more than £8,100 a motor in a batch of 12. The choices are in the Make tab.',
    goals: [{ label: 'Motors lost ≤ 1 in 200', now: (s) => oneIn(shareLost(s.plan), s.plan.risk.n), ok: (s) => shareLost(s.plan) <= 1 / 200 }, between('Burst ÷ maximum expected', burst, 1.5, Infinity, '', 2), { label: 'Cost of one motor ≤ £8,100', now: (s) => `£${(Math.round(s.plan.cost / 10) * 10).toLocaleString('en-GB')}`, ok: (s) => s.plan.cost <= 8100 }],
    hint: 'Compare two numbers on the drawing of the wall: the flaw that the inspection finds, and the smaller one that bursts the case. The first has to come below the second. Two inspections do it. So does ultrasonic, which finds 0.76 mm in any wall, if you make the wall a little thicker in Design.',
    why: 'A burst factor covers what is not known, but a deep flaw in a seam takes more than the whole factor. What counts is whether the inspection finds a flaw before it is large enough to burst the case. A thicker wall helps twice: the stress falls, and the critical flaw gets deeper. A proof test does the same job another way, because a case that has held more than the hottest peak has no flaw that would burst it there.',
    answer: setMake(with_(SANDBOX, { wall: 1.4 }), { look: 'ut' }),
  },
  {
    key: 'whole', title: 'Put it together', part: 'motor', page: 'motor/charge-design', start: with_(round, { wall: 0.9, insulation: 2.5, throatD: 40 }),
    task: 'Now the whole motor. Meet every goal at once. Each change moves more than one of them.',
    goals: [between('Impulse at −40 °C', (s) => s.cold.impulse / 1e3, 75, Infinity, ' kN·s'), between('Burning area, max ÷ min', (s) => s.f.areaRatio, -Infinity, 1.5, '', 2), between('Burst ÷ maximum expected', burst, 1.5, Infinity, '', 2), cool, between('Port ÷ throat area', J, 2, Infinity, '', 2), between('Tube, liner, charge', (s) => tubeMass(s.d, s.f.propMass).total, -Infinity, 42, ' kg')],
    hint: 'Go in this order: port, throat, wall, insulation. Then take off mass where a goal has room to spare. "What if" in the full results shows which size does what.',
    why: 'This is how a motor is really designed: round and round, because everything pulls on everything else. You are ready for the contract.', answer: with_(SANDBOX, { wall: 1.05, insulation: 4, grainLength: 850, throatD: 42 }),
  },
];
