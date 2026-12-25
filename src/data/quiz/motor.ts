// Quiz of the phase Design: the motor itself. Each answer stands on the page that the question names. What a question is: src/lib/quiz/types.ts.
import type { Quiz } from '../../lib/quiz/types.ts';

export const QUIZ: Quiz = {
  phase: 'motor',
  questions: [
    {
      kind: 'match', id: 'motor-three-pressures', page: 'rocket', at: 'the-three-pressures-meop-proof-and-burst', level: 1,
      ask: 'A case is judged against three pressures. What stands behind each one?',
      pairs: [
        ['MEOP', 'The highest that a firing should reach: hot grain, scatter and ignition peak included'],
        ['Proof', 'A test of the units that you deliver: no yield, no leak, no permanent set'],
        ['Burst', 'The ultimate capability, shown on articles that do not survive it'],
      ],
      extra: ['The mean over the burn, read from a test stand'],
      why: 'MEOP is a maximum, not a mean. Proof lies above it and also screens for flaws. Burst is shown by analysis and by the destruction of qualification articles.',
    },
    {
      kind: 'guess', id: 'motor-one-kilogram', page: 'rocket', at: 'the-number-every-part-answers-to-mass-fraction', level: 2,
      ask: 'Your case comes out 1 kg too heavy. The mass at ignition is 2.5 times the mass at burnout. How much <b>more propellant</b> gives the same Δv again?',
      from: 0, to: 5, unit: 'kg', answer: 1.5, within: 0.3,
      why: 'The mass ratio has to stay at 2.5, so each kilogram of hardware asks for 2.5 − 1 = 1.5 kg of propellant. That propellant needs a longer case and more insulation, which weigh something too.',
    },
    {
      kind: 'one', id: 'motor-hot-and-cold', page: 'propellant', at: 'temperature-why-the-hot-day-sets-meop', level: 1,
      ask: 'You fire two equal motors, one at the cold limit and one at the hot limit. How does the hot trace differ from the cold one?',
      options: [
        { t: 'Higher pressure for the same time, so more total impulse', no: 'A warm grain burns faster, so it is also finished sooner. The same propellant gives nearly the same impulse.' },
        { t: 'The same pressure, as the throat sets it, but a shorter burn', no: 'The throat sets the pressure only together with the gas that it has to pass. A faster burn makes more gas, and the balance moves up.' },
        { t: 'Higher pressure, a shorter burn, nearly the same total impulse', right: true },
        { t: 'Lower pressure and a longer burn, as warm gas leaves more easily', no: 'Some tens of degrees in the grain hardly change the gas. They change the burn rate, and that goes up.' },
      ],
      why: 'A warm grain burns faster, and the pressure amplifies that. The same mass burns with almost the same c*, so the two traces have almost the same area.',
    },
    {
      kind: 'one', id: 'motor-first-firing', page: 'propellant', at: 'building-meop', level: 3,
      ask: 'You built the MEOP from the scatter of burn rate, burning area and throat. The first firing at full size runs 9% above your nominal pressure, far outside the band. What do you suspect first?',
      options: [
        { t: 'The prediction itself: its error is the same for every motor', right: true },
        { t: 'The band: three sigma was not enough, so take four', no: 'A wider band covers motors that differ from each other. An error of the prediction moves all of them the same way.' },
        { t: 'The method: a worst case belongs there, not a root-sum-square', no: 'A worst case is more conservative, but it starts from the same nominal pressure. If that one is wrong, both are.' },
        { t: 'The motor: one of a kind, so fire a few more before you act', no: 'More firings are welcome. But far outside the band, one motor is already a message about the nominal value.' },
      ],
      why: 'In some programmes, the burn rate of small test motors had to be scaled by 5 to 7% to fit the large motor. With n = 0.35 that is 8 to 11% in the pressure. Correct the nominal pressure with the first firings, then build the MEOP again.',
    },
    {
      kind: 'order', id: 'motor-test-to-margin', page: 'primer-proptests', at: 'from-the-curve-to-an-allowable', level: 2,
      ask: 'You have a set of tensile tests on a propellant, over rates and temperatures. Put the way to a margin in order.',
      ends: ['first', 'last'],
      items: [
        'Shift each test to its reduced rate',
        'Fit one smooth curve through all tests',
        'Go down to a statistical lower bound',
        'Correct for the stress state and the age',
        'Compare with the strain of the analysis, times the factor',
      ],
      why: 'Each step down is modest. In the example of the page, they take 42% of the capability together, and a grain that passed on the mean curve fails.',
    },
    {
      kind: 'one', id: 'motor-cold-bore', page: 'grain', at: 'cool-down-why-the-bore-cracks', level: 1,
      ask: 'A grain is bonded to its steel case, and the motor goes into a cold store. What does the bore do?',
      options: [
        { t: 'It gets wider, and its surface is stretched', right: true },
        { t: 'It gets narrower, as the propellant shrinks on all sides', no: 'A loose ring would do that. This one is held at its outside, so it cannot move inward.' },
        { t: 'It stays the same, as the case holds the grain in shape', no: 'The case holds the outside only. The bore is free, so the whole shrinkage has to show there.' },
        { t: 'It gets shorter, but its diameter does not change', no: 'Along the axis, the bond holds a long grain as well. What the volume loses has to come from the bore.' },
      ],
      why: 'Propellant wants to shrink about eight times as much as steel. Its outside is held, so the hole gets larger. That is why cold grains crack at the bore.',
    },
    {
      kind: 'match', id: 'motor-port-and-thrust', page: 'grain', at: 'shape-sets-the-thrust-curve', level: 1,
      ask: 'The shape of the port sets the thrust curve. Which one gives which?',
      pairs: [
        ['Round bore', 'Rises until the end of the burn'],
        ['Star', 'Nearly level, with a slow tail'],
        ['Wagon wheel with deep slots', 'Starts very high and falls'],
        ['No bore, burns on its end face', 'Level, low and very long'],
      ],
      why: 'A round bore only gets larger. In a star, the points shrink while the round part grows, and a sliver stays behind. Slots start with a large area that goes as they open, and an end face keeps its area.',
    },
    {
      kind: 'many', id: 'motor-loose-charge', page: 'primer-charge', at: 'three-ways-to-build-it', level: 2,
      ask: 'A free-standing charge slides into its case and stands on supports. Which of these worries come with it?',
      options: [
        { t: 'When it is hot, the gap to the case can close', right: true },
        { t: 'When it is cold, the case holds it and strains its bore', no: 'That is the worry of a bonded charge. This one can shrink away from the case, so its bore has almost no strain from the cold.' },
        { t: 'When it is cold, the spring that presses on it can let go', right: true },
        { t: 'If its outside burns, the case wall is in gas from ignition', right: true },
        { t: 'If the charge is bad, the case and the liner are lost with it', no: 'It slides out again. You can look at all its sides and replace it, which is its best side.' },
      ],
      why: 'Without the bond, the bore is no longer strained in the cold. The problem moves to the parts that hold the charge: they have to follow it over the whole temperature range.',
    },
    {
      kind: 'one', id: 'motor-bond-sample', page: 'primer-bond', at: 'how-a-bond-is-tested', level: 2,
      ask: 'A bond sample from the last cast holds more stress than you asked for. But then it parts cleanly between liner and propellant. What do you do?',
      options: [
        { t: 'Accept it: the stress is above the requirement', no: 'The number is good today. But a bond that lets go at an interface points to the process, and the next one may hold less.' },
        { t: 'Accept it: a clean break shows a strong propellant', no: 'It shows a bond that is weaker than the propellant. Each interface should be the stronger of the two.' },
        { t: 'Pull the next sample faster, until the propellant tears', no: 'Another rate gives another number. It does not tell you why this bond let go where it did.' },
        { t: 'Take it as a warning, and look for a fault in the process', right: true },
      ],
      why: 'A good bond tears the propellant and leaves some of it on both faces. A clean break is a warning even at a high stress: a dirty surface, or a liner that was cured too far or not far enough.',
    },
    {
      kind: 'one', id: 'motor-slow-propellant', page: 'primer-erosive', at: 'what-it-is', level: 2,
      ask: 'A long motor with a small port has some erosive burning at ignition. You change to a propellant that burns more slowly, and the mass flux along the port stays the same. What happens to the erosive burning?',
      options: [
        { t: 'It gets weaker, as everything burns more calmly', no: 'What counts is the flow against the gas that leaves the surface. A slow propellant sends out less gas to hold against it.' },
        { t: 'It gets stronger, as less gas leaves the surface', right: true },
        { t: 'It does not change, as only the port area counts', no: 'The port area sets the flow. How much the surface feels of that flow depends on its own burn rate too.' },
        { t: 'It stops, as a slow propellant has a higher threshold', no: 'The other way round: the threshold goes up with the burn rate, so a slow propellant gets there first.' },
      ],
      why: 'The gas that leaves the surface keeps the hot flow away from it. With less of that gas, the same flow brings more heat to the propellant. So check again when the propellant changes.',
    },
    {
      kind: 'one', id: 'motor-howl', page: 'primer-instability', at: 'the-modes-of-a-motor', level: 2,
      ask: 'A motor with a round bore runs smoothly at first. In every firing, it starts to oscillate at some kilohertz about halfway through the burn. What has changed by then?',
      options: [
        { t: 'The bore is longer, so the waves along it have a lower note', no: 'The modes along the chamber hardly change in the burn. In a long motor they are at tens to hundreds of hertz.' },
        { t: 'The throat is larger, so the nozzle damps the waves less', no: 'The nozzle takes energy mostly from the waves along the chamber. A kilohertz note in a bore runs across it.' },
        { t: 'The bore is wider, so a mode across it has a lower note', right: true },
        { t: 'The grain is thinner, so the case shakes with less damping', no: 'The structure takes a little energy from the waves. But the note is chosen by the cavity in which the gas swings.' },
      ],
      why: 'The modes across the bore fall as it grows. At some diameter, one of them comes down into the range where the propellant answers best. So it starts at the same time in every burn.',
    },
    {
      kind: 'spot', id: 'motor-thickest-insulation', page: 'ablative', at: 'exposure-time-sets-the-thickness', level: 1,
      ask: 'The insulation inside a case is not equally thick everywhere. Where does it have to be thickest?',
      art: 'motor', alt: 'A solid motor in section, the front on the left, with a grain that has a round bore and is bonded to the case.',
      spots: [
        { x: 13.7, y: 37, name: 'the forward dome', no: 'It is exposed from ignition too. But the gas is slow here, so a moderate thickness will do.' },
        { x: 48, y: 27.8, name: 'the cylinder behind the grain', no: 'The propellant covers it until the web burns through. It sees only the tail-off, and is usually the thinnest.' },
        { x: 69.5, y: 67.6, name: 'the aft dome', right: true },
      ],
      why: 'The aft dome is exposed for the whole burn. The gas is fast there and changes direction, and particles hit the wall. So the thickest and toughest grades go there.',
    },
    {
      kind: 'one', id: 'motor-hot-wall', page: 'ablative', at: 'heat-during-the-burn-against-strength-heat-after-it-against-limits', level: 3,
      ask: 'After a firing, the record shows that the steel case went up to 620 °C. It keeps less than 40% of its strength there, and it needs more than that at full pressure. Why did it not burst?',
      options: [
        { t: 'The factor of safety covered it: that is what it is for', no: 'A burst factor of 1.25 leaves a fifth of the strength to spare. It does not pay for the loss of more than half.' },
        { t: 'The insulation stood behind the wall and helped to hold it', no: 'Insulation keeps the heat out. It is rubber, and carries no pressure that steel would notice.' },
        { t: 'The sensor on the outside read too high: the wall was cooler', no: 'A thin steel wall has nearly one temperature all through. The value is right, but look at its time.' },
        { t: 'The wall got that hot after the burn, with no pressure on it', right: true },
      ],
      why: 'The insulation goes on giving heat to the wall when the motor has stopped. In the example of the page, the wall is at 357 °C as the burn ends and at 624 °C some seconds later. Compare the strength with the pressure of the same moment.',
    },
    {
      kind: 'guess', id: 'motor-best-cone', page: 'primer-nozzle', at: 'the-exit-cone-from-pressure-to-speed', level: 2,
      ask: 'A nozzle has an area ratio of 8. At a height of 3 km, the best ratio for this motor would be almost twice as large. How much more thrust would that longer cone give?',
      from: 0, to: 30, unit: '%', answer: 1.6, within: 1.5,
      why: 'Only 1.6%, for an exit of 197 mm in place of 141 mm. Near the optimum, the last part of the cone brings almost nothing. So mass and length decide where the cone ends.',
    },
    {
      kind: 'guess', id: 'motor-price-of-steering', page: 'primer-tvc', at: 'side-force-and-what-it-costs', level: 1,
      ask: 'The nozzle turns by 5° to push the motor sideways. How much of the axial thrust is lost while it is turned?',
      from: 0.01, to: 100, log: true, unit: '%', answer: 0.38, by: 2,
      why: 'The loss goes with 1 − cos 5°, which is 0.38%. The side force goes with sin 5°, which is almost 9% of the thrust. A good bargain, and only paid while the nozzle is turned.',
    },
    {
      kind: 'one', id: 'motor-bearing-pads', page: 'primer-tvc', at: 'three-numbers-set-the-design', level: 3,
      ask: 'In a flexible bearing, the rubber pads bulge too much under the blow-off load, and that strains them over the limit. The actuator has no torque to spare. What do you change?',
      options: [
        { t: 'Fewer and thicker pads, with the same rubber in total', no: 'More room makes it worse. A thick pad bulges more under the same load, and the bulge is what strains it.' },
        { t: 'More and thinner pads, with the same rubber in total', right: true },
        { t: 'A stiffer rubber in the pads that you have', no: 'It bulges less. But the torque grows with the shear modulus, and the actuator has nothing left.' },
        { t: 'More pads of the same thickness as before', no: 'That eases the turn, as more pads share the angle. The bulge of each pad stays as large as it was.' },
      ],
      why: 'A thin pad between two shims can hardly bulge. The torque follows the total thickness of the rubber, so it does not change. The price is a few more shims.',
    },
    {
      kind: 'match', id: 'motor-moving-balance', page: 'primer-mass', at: 'worked-example-the-300-mm-motor-and-its-payload', level: 2,
      ask: 'A motor burns from its bore. It has a heavy nozzle at the back and carries a payload in front. What happens from ignition to burnout?',
      pairs: [
        ['Centre of gravity of the motor alone', 'Moves aft'],
        ['Centre of gravity of motor and payload together', 'Moves forward'],
        ['Pitch inertia of motor and payload together', 'Falls by about half'],
        ['Arm from the nozzle pivot to the common centre of gravity', 'Gets longer'],
      ],
      why: 'Without its propellant, the motor balances nearer to the heavy nozzle. For the vehicle, the propellant was behind the common centre, so that centre moves the other way. With half the inertia and a longer arm, the same nozzle angle starts a turn 2.6 times as sharply.',
    },
    {
      kind: 'guess', id: 'motor-bare-case', page: 'primer-heating', at: 'worked-example-the-300-mm-motor-as-a-booster', level: 2,
      ask: 'A bare carbon/epoxy case with a wall of 1.2 mm flies at Mach 2.5 at a height of 6 km. It starts at 20 °C. How long until it passes the 120 °C that its resin can take?',
      from: 0.1, to: 100, log: true, unit: 's', answer: 1.7, by: 2,
      why: 'A wall that loses no heat would reach about 250 °C in this flow, and the thin case has little mass to warm up. Less than 1 kg of cork keeps this case below its limit for the whole flight.',
    },
  ],
};
