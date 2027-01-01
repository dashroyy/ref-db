// Short lessons at the bench. Each one starts from a motor with one fault and has goals that are measured on the design.
// `answer` is one way to meet them; a test checks that the start misses a goal and the answer meets them all.
import type { BurnBack } from '../grain.ts';
import { CONTRACT, SANDBOX, caseLimit, choose, maxExpected, setField, setPort, startOf, tidy, tubeMass, twoLevels, weakJet } from './contract.ts';
import { startFrom } from './handport.ts';
import { drawnOn, movePoint, sizesNow } from './handnozzle.ts';
import { bondOf, type Bond } from './heat.ts';
import { atSize, choiceOf } from './options.ts';
import { exitLoss, fire, metalOf, type Firing, type MotorDesign } from './motor.ts';
import { linerOf, throatOf } from './liner.ts';
import { setMake } from './make.ts';
import { oneIn, planOf, shareLost, termsOf } from './making.ts';
import { overall } from './outline.ts';
import type { Plan } from './plan.ts';

/** What a goal can read: the design, its firing at 20 °C and its burn-back. The rest is worked out once, when it is asked for. `bond` is for the hottest firing. */
export interface Seen { d: MotorDesign; f: Firing; bb: BurnBack; hot: Firing; cold: Firing; bond: Bond; plan: Plan } // plan: of a batch of 120
export function seen(d: MotorDesign, f: Firing, bb: BurnBack): Seen {
  let hot: Firing | null = null, cold: Firing | null = null, bond: Bond | null = null, plan: Plan | null = null;
  return { d, f, bb, get hot() { return (hot ??= fire(d, { tempC: CONTRACT.tHot, holds: true }, bb)); }, get cold() { return (cold ??= fire(d, { tempC: CONTRACT.tCold, holds: true }, bb)); }, get bond() { return (bond ??= bondOf(d, this.hot, metalOf(d).heat)); }, get plan() { return (plan ??= planOf(d, bb, termsOf(120))); } };
}
export interface Goal { label: string; now(s: Seen): string; ok(s: Seen): boolean }
/** `showed`: its recipe in one line, for the contract that it was opened from. It stands under a missed line there, so it names what decides, never a direction or an amount. Every lesson has one; the file of a lost motor has none. */
export interface Lesson { key: string; title: string; showed?: string; part: string; task: string; hint: string; why: string; page: string; start: MotorDesign; goals: Goal[]; answer: MotorDesign; make?: boolean; qty?: number } // make: it is done in the Make tab. qty: the batch that it plans, if that is not 12

const with_ = (d: MotorDesign, o: Record<string, number>) => Object.entries(o).reduce((e, [k, v]) => setField(e, k, v, true), d);
const between = (label: string, of: (s: Seen) => number, lo: number, hi: number, unit = '', k = 1): Goal => ({
  label: `${label} ${lo === -Infinity ? `≤ ${hi}` : hi === Infinity ? `≥ ${lo}` : `${lo} to ${hi}`}${unit}`, now: (s) => of(s).toFixed(k), ok: (s) => { const v = +of(s).toFixed(k); return v >= lo && v <= hi; },
});
const steep = with_(SANDBOX, { coneDeg: 20 }); // a short cone that opens wide
const J = (s: Seen) => s.bb.portArea0 / ((Math.PI * s.d.throatD ** 2) / 4), burst = (s: Seen) => s.f.burstPressure / maxExpected(s.d, s.hot).p, jump = (s: Seen) => { const a = startOf(s.d, s.f, s.bb); return a.p / a.even; }, impulse = (s: Seen) => s.f.impulse / 1e3;
/** The limit belongs to the material of the case, so it stands beside the value. */
const cool: Goal = { label: 'Case within its limit, at +60 °C', now: (s) => `${s.bond.peak.toFixed(0)} of ${caseLimit(s.d)} °C`, ok: (s) => s.bond.peak <= caseLimit(s.d) };
const exit = (s: Seen) => weakJet(s.d, s.cold, s.bb).ratio; // the same number as in the order and in the full results

const round = setPort(SANDBOX, 'circular'), thin = with_(SANDBOX, { wall: 0.8 }), bare = with_(SANDBOX, { insulation: 1.6 }), quick: MotorDesign = with_(with_(SANDBOX, { n: 0.6 }), { throatD: 46.5 }), heavy = with_(choose(SANDBOX, 'caseMat', 's4130'), { wall: 3 });
const few: Goal = { label: 'Motors lost ≤ 1 in 200', now: (s) => oneIn(shareLost(s.plan), s.plan.risk.n), ok: (s) => shareLost(s.plan) <= 1 / 200 };
/** A round bore with room for a second shape, a charge in three pieces with thick insulation all along, and a charge without a port. */
const slim = with_(round, { d: 60 }), thick = with_(round, { segments: 3, ends: 2, throatD: 40, insulation: 9, endInsulation: 11 }), full = setPort(SANDBOX, 'end');
const pieces = with_(round, { segments: 3, ends: 2, throatD: 40 });
/** Goals and motors of the lessons on time, wear, checks, size, height and days. Cost and days are those of a batch of 120. */
const pick = (d: MotorDesign, o: Record<string, string>) => Object.entries(o).reduce((e, [k, v]) => choiceOf(k).set(e, v), d), dear = (most: number): Goal => ({ label: `Cost of one motor ≤ £${most.toLocaleString('en-GB')}`, now: (s) => `£${(Math.round(s.plan.cost / 10) * 10).toLocaleString('en-GB')}`, ok: (s) => s.plan.cost <= most });
/** The pressure at the front when 97% of the web has burned ÷ that at ignition: the main burn of the trace, without its tail. */
const held = (s: Seen) => { const on = s.f.frames.filter((q) => Math.max(q.y, q.yAft) <= 0.97 * s.bb.web); return on[on.length - 1].pHead / on[0].pHead; }, opened = (s: Seen) => 100 * ((s.f.frames[s.f.frames.length - 1].throat / s.f.frames[0].throat) ** 2 - 1), spread = (s: Seen) => (s.d.exitD / s.d.throatD) ** 2;
const rod = pick(setPort(SANDBOX, 'rod'), { insert: 'moulded' }), soon = pick(rod, { insert: 'cphen' }), checked = setMake(with_(round, { d: 70, wall: 1.4, insulation: 1.8, endInsulation: 9, throatD: 43, exitD: 122 }), { look: 'both', proof: 1.25 }), waits = pick(SANDBOX, { insert: 'pyro' });

/** In the digits of the row in the full results. A throat that never opens waits for the whole burn. */
const waited = (s: Seen) => { const t = throatOf(s.d, s.f)?.starts ?? -1; return t < 0 ? s.f.burnTime : t; }, later: Goal = { label: 'Wear of the throat starts after ≥ 1 s', now: (s) => waited(s).toFixed(waited(s) < 0.095 ? 2 : 1), ok: (s) => +waited(s).toFixed(1) >= 1 };

/** The plan of another batch than 120, for a lesson with a `qty` of its own. Its goals read this one, and the Make tab shows the same. */
const planIn = (n: number) => (s: Seen) => planOf(s.d, s.bb, termsOf(n)), fewIn = (n: number): Goal => ({ label: 'Motors lost ≤ 1 in 200', now: (s) => oneIn(shareLost(planIn(n)(s)), planIn(n)(s).risk.n), ok: (s) => shareLost(planIn(n)(s)) <= 1 / 200 });
/** The motors of the three lessons on a case that is printed: a short one of 150 mm in maraging steel, and a wide one of 350 mm. Both fit the powder bed in one piece. */
const short = choose(setField(setField(SANDBOX, 'caseOd', 150, true, true), 'grainLength', 440, true, true), 'caseMat', 'maraging'), wide = with_(choose(setField(setField(SANDBOX, 'caseOd', 350, true, true), 'grainLength', 440, true, true), 'caseMat', 'maraging'), { wall: 1.2, throatD: 40.25 });
const rolled = setMake(short, { route: 'flow', look: 'pt' }), printed = setMake(short, { route: 'lpbf', look: 'ct' }), scanned = setMake(wide, { route: 'lpbf', look: 'ct' });

export const LESSONS: Lesson[] = [
  {
    key: 'throat', title: 'The throat sets the pressure', showed: 'The throat sets the pressure: the gas that is made has to leave through it.', part: 'throat', page: 'motor/nozzle', start: with_(SANDBOX, { throatD: 39 }),
    task: 'This motor runs at too high a pressure. Bring the peak down to about 7 MPa by changing the throat diameter only.',
    goals: [between('Peak pressure', (s) => s.f.peak, 6.8, 7.2, ' MPa')], hint: 'Gas is made at the burning surface and leaves through the throat. Give it a wider way out: try 46.2 mm.',
    why: 'The pressure settles where the gas made equals the gas that leaves. The burning rate rises with pressure too, so the pressure moves by more than the throat area: here, to the power 1.54. That is why throats are measured to hundredths of a millimetre.', answer: with_(SANDBOX, { throatD: 46.2 }),
  },
  {
    key: 'port', title: 'Shape the port, shape the trace', showed: 'The shape of the port shapes the trace: a star burns nearly level.', part: 'charge', page: 'motor/propellant-grain', start: round,
    task: 'A round bore gets bigger as it burns, so the pressure climbs all the way. Choose another port, so that the burning area changes by less than 40%.',
    goals: [between('Even push', (s) => s.f.areaRatio, -Infinity, 1.4, '', 2), between('Total push', impulse, 75, Infinity, ' kN·s')], hint: 'Pick the charge and change the port to a star. Look at the coloured bands of the cross-section: each one is the same time of burning, so wide bands burn fast.',
    why: 'The flame moves straight into the surface. In a round bore the circle grows. In a star the points burn away while the bore grows, and the two nearly cancel. A flat trace uses the case well through the whole burn.', answer: SANDBOX,
  },
  {
    key: 'segments', title: 'Level a round bore', showed: 'Pieces that burn at their ends too can level a round bore.', part: 'charge', page: 'motor/charge-design', start: round,
    task: 'Keep the round bore this time. Cut the charge into segments, and let their ends burn, until the burning area changes by less than 20%.',
    goals: [{ label: 'Port: a round bore', now: (s) => (s.d.port.kind === 'circular' ? 'yes' : 'no'), ok: (s) => s.d.port.kind === 'circular' }, between('Even push', (s) => s.f.areaRatio, -Infinity, 1.2, '', 2)], hint: 'Let both ends of each segment burn. Then try two, three and four segments. Too many, and the trace falls.',
    why: 'The bore grows while the ends eat the segment shorter. With the right length the two cancel. The price is at the gaps: hot gas touches the insulation there from the start, so it has to be much thicker.', answer: pieces,
  },
  {
    key: 'hot', title: 'Size the case for the hot day', showed: 'The wall is sized for the hottest firing, with the factor on top.', part: 'case', page: 'motor/case-sizing', start: thin,
    task: 'A warm charge burns faster and at a higher pressure. Take the peak at +60 °C and add 5%, because no two motors are the same: that is the maximum expected pressure. Make this case at least 1.5 times as strong as that needs, with a tube no heavier than 5 kg.',
    goals: [between('Strength against bursting', burst, 1.5, Infinity, '', 2), between('Case tube', (s) => tubeMass(s.d, 0).shell, -Infinity, 5, ' kg')], hint: 'Pick the case and add wall, a little at a time. The burst pressure grows in step with the wall.',
    why: 'Hoop stress is pressure × radius ÷ wall. The case is sized for the maximum expected pressure: the hottest firing, and three standard deviations of the scatter between motors. The factor then covers what is not known, such as flaws and loads that nobody thought of.', answer: with_(SANDBOX, { wall: 1.1 }),
  },
  {
    key: 'metal', title: 'Strength for its weight', showed: 'What counts in a case is strength for its weight, and the heat that it stands.', part: 'case', page: 'motor/composite-cases', start: heavy,
    task: 'The case of this motor is a common low-alloy steel, and heavy. Keep the strength against bursting at 1.5 or more, and bring the tube below 2.5 kg.',
    goals: [between('Strength against bursting', burst, 1.5, Infinity, '', 2), between('Case tube', (s) => tubeMass(s.d, 0).shell, -Infinity, 2.5, ' kg')], hint: 'What counts is strength ÷ density. Try titanium and the wound cases, then make the wall as thin as the factor allows.',
    why: 'A wound carbon case is about as strong as a very good steel at a fifth of the density. The catch is heat: its resin softens near 120 °C, and with this insulation it would reach about 160 °C after a firing on the hottest day. It needs more insulation than steel does.', answer: with_(choose(SANDBOX, 'caseMat', 'carbon'), { wall: 1 }),
  },
  {
    key: 'insulation', title: 'Keep the case cool', showed: 'Two things keep the case cool: how thick the insulation is, and what it is made of.', part: 'insulation', page: 'motor/insulation', start: bare,
    task: 'The insulation is too thin, and the case gets too hot after a firing on the hottest day. Protect it, behind the charge and at the ends, but use no more than 3 kg of insulation on the tube.',
    goals: [cool, between('Insulation on the tube', (s) => tubeMass(s.d, 0).liner, -Infinity, 3, ' kg')], hint: 'Two things help: thickness, and the material. The panel of the insulation shows the hottest case at +60 °C. The ends are bare from ignition, so they need about twice as much.',
    why: 'Heat soaks through rubber slowly. The case is often hottest long after the burn, while the charred layer cools through it. Twice the thickness takes about four times as long to cross. The charge covers the insulation until the flame gets there, but nothing covers it at the ends.', answer: with_(SANDBOX, { insulation: 4 }),
  },
  {
    key: 'push', title: 'All of it in a second and a half', showed: 'The burn lasts as long as the flame needs to cross the web.', part: 'charge', page: 'motor/propellant-grain', start: with_(SANDBOX, { throatD: 43.3 }),
    task: 'This motor pushes with 12 kN for six and a half seconds. The customer wants one short, hard push: at least 55 kN·s in no more than 1.5 s. The gas still needs room to get out, and the case has to stay strong enough.',
    goals: [between('Action time', (s) => s.f.action, -Infinity, 1.5, ' s', 2), between('Total push', impulse, 55, Infinity, ' kN·s'), between('Room for the gas', J, 2, Infinity, '', 2), between('Strength against bursting', burst, 1.5, Infinity, '', 2)],
    hint: 'The burn lasts as long as the flame needs to cross the web, and the web of this star is 34 mm. Pick the charge and choose the bundle of sticks as its port. The flame eats each stick from outside and inside, so it has only 10 mm to go. Then make room for the gas: a bore of 23 mm in each stick, and a throat of 84 mm.',
    why: 'Burn time is web ÷ burn rate. A web of 9 mm in place of 34 is gone in about a second. Seven sticks have more than three times the burning surface of the star, and their gas needs a throat of more than three times the area. The price is more than a quarter of the propellant, because the gas needs room between the sticks. And the case wall is in the hot gas from ignition.', answer: tidy({ ...SANDBOX, port: { kind: 'sticks', sticks: 7, stickD: 59, stickBore: 23 }, throatD: 84, exitD: 196 }), // written out: setPort would work out a burn while the page loads
  },
  {
    key: 'cone', title: 'Match the exit cone', showed: 'The exit is right when the gas leaves at the pressure of the air outside.', part: 'cone', page: 'motor/nozzle', start: with_(SANDBOX, { exitD: 88, coneDeg: 20 }),
    task: 'The jet leaves with pressure to spare. Change the cone until the jet at its weakest, in a cold firing, leaves at 0.9 to 1.1 times the outside pressure, and raise the total push to 78.7 kN·s.',
    goals: [between('Fit of the nozzle', exit, 0.9, 1.1, '', 2), between('Total push', impulse, 78.7, Infinity, ' kN·s')], hint: 'A wider exit lets the gas expand further. Then make the half-angle smaller, about 12°, so that less gas leaves sideways.',
    why: 'The nozzle turns pressure into speed. Too small a cone wastes pressure; too large a one drops below the outside air and is pulled back. The best size depends on the pressure outside, so nozzles for high altitude are much larger.', answer: with_(SANDBOX, { exitD: 114, coneDeg: 12 }),
  },
  {
    key: 'exponent', title: 'A touchy propellant', showed: 'The pressure exponent decides how touchy the pressure is.', part: 'propellant', page: 'motor/propellant', start: quick,
    task: 'The burn rate of this propellant follows the pressure too closely. Change its pressure exponent until the peak rises by no more than 25% from −40 to +60 °C.',
    goals: [between('Hot peak ÷ cold peak', (s) => s.hot.peak / s.cold.peak, -Infinity, 1.25, '', 2), between('Peak pressure', (s) => s.f.peak, 6, 10, ' MPa')], hint: 'Pick the propellant and lower the pressure exponent. Watch the peak pressure as well.',
    why: 'Every change of burn rate or area is raised to the power 1 ÷ (1 − n). At n = 0.35 that is 1.5, and at 0.6 it is 2.5. At n = 1 nothing would hold the pressure at all, so real propellants stay well below that.', answer: with_(quick, { n: 0.35 }),
  },
  {
    key: 'wear', title: 'The charge burns level, the pressure falls', showed: 'A trace that falls has two possible reasons: the burning area, or a throat that wears.', part: 'charge', page: 'motor/nozzle', start: rod,
    task: 'Look at the trace. A rod stands in this charge: what the rod loses in burning surface, the bore round it gains. So the pressure should stay level, but it falls by a third. Something else changes during the burn. Find it, and bring the end of the trace to 0.99 of its start or more, for no more than £18,500 a motor in a batch of 120.',
    goals: [between('Even push', (s) => s.f.areaRatio, -Infinity, 1.1, '', 2), between('Pressure at the end ÷ at the start', held, 0.99, Infinity, '', 2), dear(18500)],
    hint: 'The pressure follows the burning area ÷ the throat area. The first one is level, so look at the second. Pick the throat and compare its diameter before and after the burn: this cheap insert wears fast. Then compare the wear and the price of the others.',
    why: 'The area of the throat grew by 30%, and that to the power −1.54 leaves 67% of the pressure. So a trace that falls has two possible reasons, less burning surface or a wider throat, and a look at the throat after the firing says which. The impulse was only 2% lower, because the same propellant left through nearly the same nozzle.', answer: pick(rod, { insert: 'wcu' }),
  },
  {
    key: 'waits', title: 'The throat that waits', showed: 'A throat of carbon waits until its surface is hot, and only then it wears.', part: 'throat', page: 'motor/nozzle', start: soon,
    task: 'The charge burns level, but the pressure falls from the first moment, because this insert starts to wear at once. Choose Throat wear under Show and look at the two curves. Then make the throat wait for a second or more before it opens, for no more than £17,000 a motor in a batch of 120.',
    goals: [later, between('Wear of the nozzle', opened, -Infinity, 1.5, '%'), between('Total push', impulse, 71, Infinity, ' kN·s'), dear(17000)],
    hint: 'A cool wall of carbon hardly reacts. Graphite leads the heat away into the whole insert, so its surface warms slowly. Compare the graphites, and see when each of them starts. A lower pressure brings less heat to the wall too.',
    why: 'Carbon phenolic hardly leads heat away, so its surface is hot within hundredths of a second, and its resin gives off gas. In graphite the heat spreads through the whole insert. Its surface needs nearly two seconds to get to 1,800 °C, and until then it loses next to nothing. In a short burn that wait is worth more than anything that comes after it.', answer: pick(soon, { insert: 'fine' }),
  },
  {
    key: 'clean', title: 'Clean is not gentle', showed: 'Carbon is not scoured away: the gas takes it, and a clean exhaust can be the harder one.', part: 'propellant', page: 'motor/nozzle', start: with_(pick(SANDBOX, { propellant: 'k' }), { throatD: 51.2 }),
    task: 'Somebody chose this clean propellant to spare the nozzle, because it has hardly any particles that could scour the wall. Yet the throat wears twice as fast as it did before, and so does the wall in front of it. Bring the rate at the throat down to 0.06 mm/s and the loss in the entrance to 0.45 mm, and keep 75 kN·s.',
    goals: [between('How fast the throat wears', (s) => throatOf(s.d, s.f)?.rate ?? 0, -Infinity, 0.06, ' mm/s', 3), between('Deepest loss in the entrance', (s) => { const l = linerOf(s.d, s.f); return l ? Math.max(...l.lost.filter((_, i) => l.spots[i].zone === 'entrance')) : 0; }, -Infinity, 0.45, ' mm', 2), between('Total push', impulse, 75, Infinity, ' kN·s')],
    hint: 'Open the list of propellants and press Chart. It can set “Wear of graphite” against “Particles in the exhaust” for all of them. Each needs a throat of its own: with the tick for the same peak pressure the throat follows.',
    why: 'A wall of carbon is not scoured away, it reacts: the oxidising part of the hot gas takes the carbon with it. How much of that a gas carries has nothing to do with its smoke, and this clean one carries more than twice as much as the smoky one. Particles count where they strike the wall, in a steep entrance or a cone that turns back. In this entrance they took less than a tenth of the loss.', answer: with_(SANDBOX, { throatD: 43.3 }),
  },
  {
    key: 'loading', title: 'Full, but not too full', showed: 'The gas needs room to get out: the port against the throat.', part: 'charge', page: 'motor/erosive-burning', start: with_(SANDBOX, { valleyD: 34, tipD: 92, throatD: 50 }),
    task: 'The port is so tight that the gas rushes through it, and the charge near the nozzle burns twice as fast. Look at the chart: the pressure starts 1.6 times as high as it would without that (the dotted line). Bring this jump down to 1.2 times, and keep 80 kN·s.',
    goals: [between('Erosive jump at the start', jump, -Infinity, 1.2, ' times', 2), between('Total push', impulse, 80, Infinity, ' kN·s')], hint: 'Drag the white points of the cross-section outwards, until the port has about 2.5 times the area of the throat. Open it too far and you lose propellant.',
    why: 'Propellant is only useful if the gas can get out. Fast gas along the port strips heat into the charge, and the end near the nozzle burns faster (erosive burning). The pressure jumps at the start, and that end burns through first. A smaller throat hardly helps, although it makes the ratio look better: the higher pressure makes more gas, which rushes just as much.', answer: with_(SANDBOX, { valleyD: 50, tipD: 110, throatD: 45 }),
  },
  {
    key: 'draw', title: 'Draw a port that burns level', showed: 'Only the shape of the port decides how level it burns.', part: 'charge', page: 'motor/propellant-grain', start: startFrom(SANDBOX, 'round'),
    task: 'The edge of this round port is 239 mm long at the start. At the end the flame runs once round the case, and that is 591 mm, so the thrust climbs. Draw a port with an edge about that long from the start. Press Draw beside the cross-section, and pull in ridges between the arms.',
    goals: [{ label: 'Port: drawn by hand', now: (s) => (s.d.port.kind === 'drawn' ? 'yes' : 'no'), ok: (s) => s.d.port.kind === 'drawn' }, between('Even push', (s) => s.f.areaRatio, -Infinity, 1.1, '', 2), between('Slivers at the case', (s) => 100 * s.bb.sliverFraction, -Infinity, 10, '%', 0), between('Total push', impulse, 75, Infinity, ' kN·s')],
    hint: 'Start from the star on the board. It burns level, but 12% of it is left as slivers. Pull its points in from 62 to 58 mm: the web gets thicker, and less is left. More arms leave less, too.',
    why: 'The flame moves at the same speed everywhere, so only the shape decides. Where the port reaches into the charge its edge is round, and grows as the circle did. The ridges between the arms burn from both sides and get shorter. In a level port the one makes up for the other. And since every port ends once round the case, a level one has to start with an edge of that length.', answer: tidy({ ...SANDBOX, port: { kind: 'drawn', arms: 8, pts: [[0, 58], [1, 26]] } }),
  },
  {
    key: 'sides', title: 'A nozzle that wastes less at the sides', showed: 'Only the last piece of the wall decides at which angle the gas leaves.', part: 'cone', page: 'motor/nozzle', start: steep,
    task: 'This cone opens at 20°, so that the motor is short. But the gas at its wall leaves at 20° too, and 3.0% of the push goes to the sides. Draw a wall that loses 2.0% at most and is no longer than this one, 121 mm from the throat to the lip. Press Draw the nozzle beside its shape.',
    goals: [{ label: 'Nozzle: drawn by hand', now: (s) => (s.d.profile ? 'yes' : 'no'), ok: (s) => !!s.d.profile }, between('Lost to the sides', (s) => 100 * (1 - exitLoss(s.d, (s.d.exitD / s.d.throatD) ** 2)), -Infinity, 2, '%', 1), between('Throat to lip', (s) => sizesNow(s.d).len, -Infinity, 121, ' mm', 0), between('Total push', impulse, 78, Infinity, ' kN·s')],
    hint: 'Leave the lip where it is, and pull points 1 and 2 outwards, about 3 mm each. The wall then opens faster behind the throat, and turns back before the lip. Watch the direction of the gas at the wall fall. The board also names the best small step.',
    why: 'Only the last piece of the wall decides at which angle the gas leaves. So a wall may open steeply at first, while the gas is still dense, and then turn it back to the axis. That is why most nozzles have a contour: this one loses as little as a straight cone that is a fifth longer. Turn it back too hard, and the pressure climbs along the wall, where a real flow can come off.', answer: movePoint(movePoint(drawnOn(steep), 0, 24, 28.6).d, 1, 72.1, 46.7).d,
  },
  {
    key: 'seam', title: 'The seam nobody X-rayed', showed: 'An inspection has to find a flaw before it is deep enough to burst the case.', part: 'case', page: 'make/ndt', make: true, start: setMake(SANDBOX, { look: 'none' }),
    task: 'This case is rolled and welded, and nobody has looked into the seam. One motor in ten is lost, although each of them looks sound. Bring that below 1 in 200 and the strength against bursting to 1.5, for no more than £16,200 a motor in a batch of 120. The choices are in the Make tab.',
    goals: [few, between('Strength against bursting', burst, 1.5, Infinity, '', 2), { label: 'Cost of one motor ≤ £16,200', now: (s) => `£${(Math.round(s.plan.cost / 10) * 10).toLocaleString('en-GB')}`, ok: (s) => s.plan.cost <= 16200 }],
    hint: 'Compare two numbers on the drawing of the wall: the flaw that the inspection finds, and the smaller one that bursts the case. The first has to come below the second. Two inspections do it. So does ultrasonic, which finds 0.76 mm in any wall, if you make the wall a little thicker in Design.',
    why: 'A burst factor covers what is not known, but a deep flaw in a seam takes more than the whole factor. What counts is whether the inspection finds a flaw before it is large enough to burst the case. A thicker wall helps twice: the stress falls, and the critical flaw gets deeper. A proof test does the same job another way, because a case that has held more than the hottest peak has no flaw that would burst it at that temperature. A cold case is less tough, and the proof factor has to cover that too.',
    answer: setMake(with_(SANDBOX, { wall: 1.4 }), { look: 'ut' }),
  },
  {
    key: 'checks', title: 'Three checks, and none of them finds it', showed: 'A check finds only what it looks at: first ask what the motors are lost to.', part: 'case', page: 'make/grain-flaws', make: true, start: checked,
    task: 'Each case of this batch is X-rayed, looked at with ultrasonic and proof tested. Still one motor in thirty is lost. Find out what they are lost to, and choose the checks that find it: no more than 1 in 200 lost, for no more than £16,000 a motor in a batch of 120, with the total push as it is.',
    goals: [few, dear(16000), between('Total push', impulse, 87, Infinity, ' kN·s')],
    hint: 'The list “What motors are lost to” names a fault in the charge, and no check of a case can see that. X-ray the charges. Then save the money on the cases: ultrasonic alone finds flaws that are smaller than the one that bursts this wall.',
    why: 'In about 3 of 100 charges the propellant has come away from the case somewhere (a game value). Gas gets in there at ignition, so 1.8 mm of insulation has to last for nine seconds and not only for the last moment. A check finds only what it looks at, so first ask what the motors are lost to. Thicker insulation does it too: 3.4 mm would last, and take the room of one and a half kilograms of propellant.', answer: setMake(checked, { look: 'ut', proof: 0, charge: 'xray' }),
  },
  {
    key: 'whole', title: 'Put it together', showed: 'Port, throat, wall, insulation: round and round, because each pulls on the others.', part: 'motor', page: 'motor/charge-design', start: with_(round, { wall: 0.9, insulation: 2.5, throatD: 40 }),
    task: 'Now the whole motor. Meet every goal at once. Each change moves more than one of them.',
    goals: [between('Impulse at −40 °C', (s) => s.cold.impulse / 1e3, 75, Infinity, ' kN·s'), between('Even push', (s) => s.f.areaRatio, -Infinity, 1.5, '', 2), between('Strength against bursting', burst, 1.5, Infinity, '', 2), cool, between('Room for the gas', J, 2, Infinity, '', 2), between('Tube, liner, charge', (s) => tubeMass(s.d, s.f.propMass).total, -Infinity, 42, ' kg')],
    hint: 'Go in this order: port, throat, wall, insulation. Then take off mass where a goal has room to spare. "What if" in the full results shows which size does what.',
    why: 'This is how a motor is really designed: round and round, because everything pulls on everything else. You are ready for the first contract. The lessons after this one go with the later ones: a bigger motor, two levels of thrust, a long burn, little room, thin air, a date to keep.', answer: with_(SANDBOX, { wall: 1.05, insulation: 4, grainLength: 860, throatD: 42.6 }),
  },
  {
    key: 'size', title: 'Eight times the impulse, in the same time', showed: 'Size changes the burn time: the propellant, the throat and the port have to follow.', part: 'motor', page: 'motor/propellant-grain', start: SANDBOX,
    task: 'A customer likes this motor, but needs 630 kN·s, eight times as much. It still has to be over in 7 seconds. Make it twice as large, and then see what else has to change.',
    goals: [between('Total push', impulse, 630, Infinity, ' kN·s'), between('Action time', (s) => s.f.action, -Infinity, 7, ' s'), between('Room for the gas', J, 2, Infinity, '', 2), between('Strength against bursting', burst, 1.5, Infinity, '', 2)],
    hint: 'Set the case diameter to 400 mm and scale the whole motor with it. The impulse is there, but the flame now has twice the way to go. So it has to be twice as fast: pick the propellant and set its burn rate to 15 mm/s at 7 MPa. Then the throat has to let out far more gas. Try 116 mm, an exit of 328 mm, and a wall of 2.6 mm.',
    why: 'Twice as large in every direction is eight times the propellant, and so eight times the impulse. But the web is twice as thick, so by itself the motor burns twice as long, with four times the thrust. To keep the time, the gas has to flow eight times as fast, and that takes a throat of nearly eight times the area. The port has only grown four times, so it is tight now: large motors that burn fast need wide ports.', answer: with_(atSize(SANDBOX, 400), { r7: 15, throatD: 116, exitD: 328, wall: 2.6 }),
  },
  {
    key: 'levels', title: 'First a shove, then a steady push', showed: 'Two shapes in one charge make two levels of thrust.', part: 'charge', page: 'motor/propellant-grain', start: slim,
    task: 'Some customers want two pushes from one motor: a strong start to get going, and then a steady push to keep going. A round bore does the opposite and climbs. Give the nozzle end another shape, until the start is at least twice as strong as the push after it, and that push stays steady.',
    goals: [between('Strong start', (s) => twoLevels(s.f).boost, 2, Infinity, '', 2), between('Steady push after the start', (s) => twoLevels(s.f).sustain, -Infinity, 2, '', 2), { label: 'Another shape at the nozzle end', now: (s) => (s.d.rear ? 'yes' : 'no'), ok: (s) => !!s.d.rear }],
    hint: 'Pick the charge and put slots at the nozzle end. They start with a large burning area and are gone early, and then the round bore burns on alone. For more boost, make them more and deeper: 10 slots out to 152 mm, over 30% of the length. That is three quarters of this motor’s diameter: another motor takes its own share.',
    why: 'Thrust follows the burning area. The slots add a lot of it at the start, for a short time, and the thick web of the round bore carries the rest of the burn. The price is a second core, and a case that is bare early behind the slots, so the insulation there has to be thick from the start.',
    answer: tidy({ ...slim, rear: { share: 0.3, port: { kind: 'slots', slots: 10, coreD: 60, slotW: 12, slotD: 152 } } }),
  },
  {
    key: 'endburner', title: 'Half a minute of thrust', showed: 'Without a port the burn time follows the length of the charge.', part: 'charge', page: 'motor/charge-design', start: SANDBOX,
    task: 'This motor is done in seven seconds. Make one of the same diameter that pushes gently for half a minute or more, with a jet that never leaves far below the outside pressure and a case within its limit.',
    goals: [between('Action time', (s) => s.f.action, 30, Infinity, ' s'), between('Fit of the nozzle', exit, 0.4, Infinity, '', 2), cool], hint: 'Pick the charge and choose the end burner: it burns like a cigarette, from the nozzle end to the front. The burn has to last five times as long as now. With the sizes that it comes with it lasts ten times as long, and the case gets far too hot. Make the insulation about 11 mm, and the charge 250 mm.',
    why: 'Without a port the flame has the whole length of the charge to cross, not only the web, so the time follows the length. The burning area is only the end face, so the thrust is low and the throat is small. A small throat in a large block of graphite stays cool for long, and there the particles of the exhaust freeze on it: it ends the burn a little narrower than it was made, and the pressure climbs. Behind a clean and hotter gas it would open instead. And the case wall behind the flame is bare for longer and longer, so the insulation is thick.', answer: with_(full, { insulation: 11, endInsulation: 11, grainLength: 250 }),
  },
  {
    key: 'cluster', title: 'Short of room', showed: 'Several nozzles in place of one take a fraction of its length.', part: 'closure', page: 'motor/nozzle', start: SANDBOX,
    task: 'The place for this motor is 1,130 mm long, and the motor is over 120 mm longer. Make it fit, and keep 76 kN·s. The charge can stay as it is.',
    goals: [between('Length of the motor', (s) => overall(s.d).length, -Infinity, 1130, ' mm', 0), between('Total push', impulse, 76, Infinity, ' kN·s')], hint: 'The exit cone is the part to shorten. A steeper cone is shorter, but not by enough. Pick the closure and give it four nozzles: each cone has half the diameter, so it needs half the length.',
    why: 'Four small throats together let out as much gas as one large one, and each has a cone of half the size. The price is more wall for the same gas: more friction, more heat, and throats that open faster because the same wear takes more of a small throat. That costs about two parts in a hundred of the impulse, and more work.', answer: tidy({ ...SANDBOX, nozzles: 4 }),
  },
  {
    key: 'thinair', title: 'A wide cone, close to the ground', showed: 'The area ratio and the chamber pressure together set the pressure at the exit.', part: 'cone', page: 'motor/nozzle', start: with_(SANDBOX, { exitD: 180 }),
    task: 'This motor starts at the ground but does most of its work in thin air, so the customer wants an area ratio of 16 or more. On the stand, on the coldest day, the jet comes off the wall of the cone, and that shakes the nozzle. Keep the wide cone, and bring the jet back to 0.4 of the outside pressure or more.',
    goals: [between('Area ratio', spread, 16, Infinity), between('Fit of the nozzle', exit, 0.4, Infinity, '', 2), between('Strength against bursting', burst, 1.5, Infinity, '', 2)],
    hint: 'The area ratio decides which share of the chamber pressure is left at the exit. So raise the pressure in the chamber: a throat of 40 mm, with an exit of 160 mm for the ratio of 16. Then the case needs more wall.',
    why: 'At an area ratio of 16, 1/148 of the chamber pressure is left at the exit. For 0.4 of the air outside, that takes 6 MPa in the chamber at the weakest moment of a cold firing. At the ground this cone gives 1% less impulse than one with half its area ratio, and with no air outside 5% more. That is why motors that start low and work high burn at a high pressure, and why the widest cones are tested on the ground with a shorter one.', answer: with_(SANDBOX, { throatD: 40, exitD: 160, wall: 1.35 }),
  },
  {
    key: 'zones', title: 'Thick only where it has to be', showed: 'Insulation has to last as long as the flame is on it, place by place.', part: 'insulation', page: 'motor/insulation', start: thick,
    task: 'Between the segments of this charge the insulation is bare from ignition, so it has to be thick there. Behind the segments the charge covers it for most of the burn, and there the thick rubber only takes the place of propellant. Get 35 kg of propellant into the same case, with the case within its limit and no more than 1 motor in 200 lost.',
    goals: [between('Propellant', (s) => s.f.propMass, 35, Infinity, ' kg'), cool, few, { label: 'Insulation in two thicknesses', now: (s) => (s.d.hotInsulation ? 'yes' : 'no'), ok: (s) => !!s.d.hotInsulation }], hint: 'Pick the insulation and choose two thicknesses. Keep 9 mm where the flame is early, and thin the rest to 3 mm. At 2 mm more motors are lost: behind a bad bond the flame gets to the thin part at once, and it does not last.',
    why: 'Insulation has to last as long as the flame is on it, and that is different from place to place. Two thicknesses follow that. But the thin part trusts the charge to cover it. If the charge has come loose there, gas gets behind it from the start. Either the thin part can take that for one burn, or somebody has to look at the bonds of every charge with X-ray.', answer: { ...with_(thick, { insulation: 3 }), hotInsulation: 9 },
  },
  {
    key: 'dates', title: 'The step that sets the date', showed: 'The longest chain of steps sets the date: look again after each change.', part: 'throat', page: 'make/process-and-am', make: true, start: waits,
    task: 'A hundred and twenty of these motors take 106 working days, and the customer waits no more than 75. The throat may not grow by more than 1%, and 72 kN·s have to stay. The Make tab shows each step as a bar. Only the steps that set the date count: a day saved on another one saves nothing. The parts themselves are changed in Design.',
    goals: [between('Working days', (s) => s.plan.days, -Infinity, 75, '', 0), between('Wear of the nozzle', opened, -Infinity, 1, '%'), between('Total push', impulse, 72, Infinity, ' kN·s')],
    hint: 'All wait 80 days for the washers of pyrolytic graphite. Pick the throat and take an insert that wears as little and comes sooner, such as tungsten-copper. Then look at the bars again: now the cases, their insulation and the charges set the date, one after the other. Make the charges beside the cases: pick the charge and have it held as a loose cartridge.',
    why: 'Steps that wait for each other add up, and steps side by side do not. The longest chain sets the date. Make it shorter and another chain takes its place, so look again after each change. Here 20 days came from another insert, and 13 from making two parts at the same time. The sleeve and its gap take 5 kN·s for that. All days are game values; real ones depend on the supplier.', answer: pick(waits, { insert: 'wcu', mount: 'loose' }),
  },
  // a case that is printed from powder: where it wins, where it loses, and what its inspection cannot do. Every number of it is a game value (ADDED_NOTE of make.ts)
  {
    key: 'notool', title: 'No tool to wait for', showed: 'A printed case waits for no tool and no forged stock, until another step sets the date.', part: 'case', page: 'make/process-and-am', make: true, qty: 40, start: rolled,
    task: 'Forty of these small motors take 90 working days, and the customer has 65. Their cases are flow formed, and the rollers wait 55 days for their tools. Here a case may be printed from metal powder. Bring the days to 65 or fewer, with a strength against bursting of 1.5 and no more than 1 motor in 200 lost. The choices are in the Make tab.',
    goals: [between('Working days', (s) => planIn(40)(s).days, -Infinity, 65, '', 0), between('Strength against bursting', burst, 1.5, Infinity, '', 2), fewIn(40)],
    hint: 'Choose “Printed in a powder bed” as the route of the case. Its powder lies ready, and it needs no tool. Then read what the wall counts for: 0.80 of the metal while nobody has looked inside it. Choose the CT scan as well.',
    why: 'Tools and forged stock are ordered and waited for. Powder lies on a shelf. So a printed case is there weeks sooner, and with forty motors nobody misses the tools. Look at the bars now: the core for the port sets the date, so a still faster case would save nothing more. The price is the machine: each case takes it for a day, the fortieth as long as the first. All of these numbers are game values, because we found no public data on printed motor cases.',
    answer: printed,
  },
  {
    key: 'twenty', title: 'Two hundred of them', showed: 'A batch shares the price of a tool, but every case pays for its own machine hours.', part: 'case', page: 'make/process-and-am', make: true, qty: 200, start: printed,
    task: 'The forty printed motors did well, and now the customer orders two hundred. Printed, each costs about £12,400. Bring that to £9,500 or less, with a strength against bursting of 1.5 and no more than 1 motor in 200 lost.',
    goals: [{ label: 'Cost of one motor ≤ £9,500', now: (s) => `£${(Math.round(planIn(200)(s).cost / 10) * 10).toLocaleString('en-GB')}`, ok: (s) => planIn(200)(s).cost <= 9500 }, between('Strength against bursting', burst, 1.5, Infinity, '', 2), fewIn(200)],
    hint: 'Try each route, and read “Paid once” and “Each motor” in the bill. Rolled and welded, with an X-ray of the seam, has its tools to pay once, and two hundred motors share them. So has flow forming.',
    why: 'A printed case takes the same hours of a dear machine whether it is the first or the two hundredth, so its price stays where it is. A tool costs much once, and little for each case after that. Divide the tool by the batch, and there is a number of motors from which it pays: here fifty for the rollers of the flow former, five on each of the ten lines. The welded case is cheaper from the first motor on. With forty motors the print is still ready ten days before it, and with two hundred that lead is gone, because every case waits for the machine. Game values, all of them.',
    answer: setMake(printed, { route: 'weld', look: 'rt' }),
  },
  {
    key: 'scanner', title: 'What the scanner cannot see', showed: 'A CT scan sees a share of what it scans, and what it misses can burst a wide case.', part: 'case', page: 'make/ndt', make: true, qty: 20, start: scanned,
    task: 'Twenty wide motors with printed cases, and each case is CT scanned. Still about one motor in 160 is lost, and the strength against bursting is only 1.17. Bring the losses to 1 in 200 or fewer and the strength against bursting to 1.5.',
    goals: [fewIn(20), between('Strength against bursting', burst, 1.5, Infinity, '', 2)],
    hint: 'Look at the drawing of the wall in the Make tab. In a case of 350 mm the scan finds 9 flaws in 10 from 0.53 mm, and a flaw of 0.49 mm bursts this wall. Make the flaw that bursts it the deeper one: more wall in Design, or hot isostatic pressing, which also shuts the pores inside the wall.',
    why: 'A scanner has only so many dots across its picture, so the smallest thing that it shows is a share of what it scans: 0.23 mm in a case of 150 mm, 0.53 mm in this one, and twice that for a flat flaw. In a small motor that clears the wall. In a wide one the wall has to carry what the scan lets through: by its thickness, by pressing, or by a proof test, which tries the case itself. A test bar printed beside the case would not help. It shows that the machine was well, and not that this wall is. Game values, all of them.',
    answer: setMake(with_(scanned, { wall: 1.8 }), {}),
  },
];
