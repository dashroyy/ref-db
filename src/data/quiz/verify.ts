// The questions of the section Verify (src/data/zones.mjs). Each answer stands on the page that the question names. The form: src/lib/quiz/types.ts.
import type { Quiz } from '../../lib/quiz/types.ts';

export const QUIZ: Quiz = { phase: 'verify', questions: [
  {
    id: 'v-large-margin', kind: 'one', page: 'margins', at: 'conservatism-and-the-heavy-part-rule', level: 3,
    ask: 'Mass matters on this motor, and the lowest margin of the closure bolts is +1.20. What do you do with this number?',
    options: [
      { t: 'Keep it: more margin is more safety, and it costs little', no: 'It is safety against this one failure. The joint can open long before the bolt breaks, and no row says so.' },
      { t: 'Take smaller bolts at once, until the margin is near zero', no: 'Not before you know what sizes them. Preload, joint separation or the thread can need the larger bolt.' },
      { t: 'Look for the check that really sizes the bolts, and add its row', right: true },
      { t: 'Repeat the check with a lower allowable, to be on the safe side', no: 'A pessimistic allowable makes the number look normal and hides the question.' },
    ],
    why: 'A large margin is a finding too. Above about 0.5, the part is heavier than necessary, or another failure mode governs and has no row yet.',
  },
  {
    id: 'v-thin-shell', kind: 'guess', page: 'buckling', at: 'the-sp-8007-knockdown', level: 2,
    ask: 'A very thin cylinder (r/t = 1000) is pressed along its axis. Theory gives the stress at which a perfect shell buckles. Which share of it may you use, by the lower limit of the tests?',
    from: 0, to: 100, unit: '%', answer: 22, within: 10,
    why: 'The knockdown at r/t = 1000 is 0.22, and still only 0.58 at r/t = 100. The perfect shell is unstable when it starts to buckle, so a dent that you can hardly see is enough to start it early.',
  },
  {
    id: 'v-vacuum-inside', kind: 'order', page: 'buckling', at: 'external-pressure-is-a-different-problem', level: 2,
    ask: 'An empty case has too little reserve against a vacuum inside. Sort these changes by how much they raise the outside pressure at which it buckles.',
    ends: ['Changes nothing', 'Raises it most'],
    items: ['A steel with twice the yield strength', 'A wall that is 10% thicker', 'A stiffening ring at mid-length', 'A wall that is twice as thick'],
    why: 'Buckling asks for stiffness, and all steels have about the same. The pressure goes with t<sup>2.5</sup> or more: 10% more wall gives 27%, twice the wall more than five times. The ring halves the free length and doubles the pressure, for very little mass.',
  },
  {
    id: 'v-leak-first', kind: 'many', page: 'lbb', at: 'what-it-means-for-a-motor-case', level: 2,
    ask: 'The analysis shows that a crack leaks before it breaks the vessel. Where is this a real protection?',
    options: [
      { t: 'On the stand, for a case in its hydrostatic proof test', right: true },
      { t: 'In flight, for the case of a motor that burns', no: 'What leaks here is hot combustion gas. It usually burns through the wall and stops the flight.' },
      { t: 'On a gas bottle whose leak harms nobody', right: true },
      { t: 'On a pressure line in a room that nobody enters', no: 'A leak is a warning, and a warning needs somebody who finds it in time.' },
    ],
    why: 'The leak must be harmless, and somebody must notice it. Water on the floor of the proof stand is both.',
  },
  {
    id: 'v-three-db', kind: 'guess', page: 'vibration', at: 'fatigue-steinbergs-three-bands', level: 3,
    ask: 'By mistake, the shaker ran 3 dB above the specified level, for the correct time. The S-N line of the part is steep: life goes with stress to the power of 12. How many times the planned fatigue damage has the part had?',
    from: 1, to: 1000, log: true, unit: 'times', answer: 64, by: 2,
    why: '3 dB doubles the ASD, so the stress is 1.41 times as high, and 1.41<sup>12</sup> is 64. Twice the test time would only have doubled the damage. This is why test levels are controlled in dB.',
  },
  {
    id: 'v-nozzle-shakes', kind: 'spot', page: 'vibration', at: 'what-it-means-for-a-solid-rocket-motor', level: 2,
    ask: 'The motor is on the shaker, and the nozzle swings at its first natural frequency. Which place do you check for the 3σ load?',
    art: 'motor', alt: 'A solid motor in section, the front on the left: case, grain, and a nozzle that hangs from the rear of the case.',
    spots: [
      { x: 14, y: 76, name: 'the skirt at the front', no: 'It carries the whole motor and needs its own check. But the nozzle hangs at the other end.' },
      { x: 71.8, y: 32.7, name: 'the joint between the case and the nozzle', right: true },
      { x: 80.5, y: 55.7, name: 'the throat', no: 'A thick place in the middle of the lever. The bending still grows from here to the support.' },
      { x: 90, y: 66.8, name: 'the end of the exit cone', no: 'It moves most and carries least. Check the clearance here, to the skirt and the actuators.' },
    ],
    why: 'The nozzle is a heavy mass on the end of a beam, often with a low first mode. The joint at the root carries it all, and its preload must keep it closed.',
  },
  {
    id: 'v-narrow-cradle', kind: 'one', page: 'primer-handling', at: 'cradles-the-local-problem', level: 1,
    ask: 'A motor lies in two narrow cradles on a truck, at 3 g. Where does its thin case have the highest stress?',
    options: [
      { t: 'In the middle between the cradles, where it sags', no: 'As a beam, a case hardly notices its weight: 1 MPa for the 300 mm motor at 3 g.' },
      { t: 'At the edge of a cradle, where the wall is bent', right: true },
      { t: 'At the domes, where the case hangs over', no: 'The domes help. A cradle near a dome is better off, because the dome keeps the shell round.' },
      { t: 'Along the whole bottom, where the weight rests', no: 'The weight rests only on the cradles. The bottom between them hangs free.' },
    ],
    why: 'A case is built for pressure, which pulls it evenly. A cradle pushes on a small area and bends the ring of the wall: in the example, 94 MPa at the edge against 1 MPa for the case as a beam.',
  },
  {
    id: 'v-proof-passed', kind: 'many', page: 'proof', at: 'what-a-proof-test-proves-and-what-it-does-not', level: 1,
    ask: 'A steel case has passed its hydrostatic proof test. What do you know now?',
    options: [
      { t: 'It has margin up to the burst pressure', no: 'Proof is below burst on purpose. Analysis and cases that were tested to failure show the margin.' },
      { t: 'Its material and workmanship are sound', right: true },
      { t: 'Its cracks, if any, are below a certain size', right: true },
      { t: 'The test has left it as it was before', no: 'Proof is the highest stress before flight, and it can make a small crack longer. This is why NDT follows it.' },
      { t: 'It also stands the bending in flight', no: 'The test applies pressure and nothing else. Thrust, bending and handling need their own proof.' },
    ],
    why: 'The test finds the bad weld, the wrong heat treatment and the wall that was machined too thin. It says nothing about loads that it did not apply.',
  },
  {
    id: 'v-hold-drops', kind: 'one', page: 'proof', at: 'why-hold-pressure-drifts', level: 2,
    ask: 'During the hold of a hydrostatic proof test, the gauge slowly loses 0.1 MPa. The floor is dry. What do you look at first?',
    options: [
      { t: 'The temperature of the water', right: true },
      { t: 'The welds, from close by', no: 'Nobody goes near a vessel under pressure. And a leak would show on the floor.' },
      { t: 'The yield of the case wall', no: 'The strain gauges would show it as a knee in their line. A cause that needs no damage comes first.' },
      { t: 'The seal of the pressure gauge', no: 'Two independent gauges are there for this doubt. If the two agree, read the thermometer.' },
    ],
    why: 'A vessel full of water is very stiff. In the example case, one degree is worth about 0.12 MPa, more than 1% of the proof pressure. Most leaks during a hold are water that cools.',
  },
  {
    id: 'v-cold-day', kind: 'one', page: 'proof', at: 'choosing-the-proof-factor', level: 3,
    ask: 'A steel case passed its proof test in a warm hall, with a proof factor of 1.10. On a cold day, its toughness is 20% lower. What does the pass tell you about cracks on that day?',
    options: [
      { t: 'The same as in the hall: the cracks are the same', no: 'The cracks are the same, but the steel is not. A colder steel lets go of a smaller crack.' },
      { t: 'A little less: half of the proof factor is left', no: 'Both numbers count as their squares: 1.21 for the factor, 0.64 for the toughness. The product is below 1.' },
      { t: 'More: cold steel is stronger than warm steel', no: 'Its yield is higher, but a crack asks for toughness, and this falls in the cold.' },
      { t: 'Nothing: the cold takes away the whole benefit', right: true },
    ],
    why: 'A crack that just survived the test is larger than the one that runs on the cold day: 1.10<sup>2</sup> × 0.8<sup>2</sup> = 0.77. Do the test cold, or show that the toughness does not fall.',
  },
  {
    id: 'v-no-throat', kind: 'many', page: 'primer-firing', at: 'from-traces-to-performance', level: 2,
    ask: 'The motor has fired, the throat is worn, and nobody measured it before. Which results can you no longer trust?',
    options: [
      { t: 'The total impulse of the burn', no: 'It is the area under the thrust trace. The load cell does not ask about the throat.' },
      { t: 'The thrust coefficient', right: true },
      { t: 'The specific impulse', no: 'It is the impulse divided by the weight of the propellant. No throat in it, so it is the most accurate result of a firing.' },
      { t: 'The characteristic velocity', right: true },
    ],
    why: 'The thrust coefficient and c* need the throat area during the burn. It is estimated between a measurement before and one after, so without the first there is nothing to estimate from.',
  },
  {
    id: 'v-which-worries', kind: 'one', page: 'primer-firing', at: 'does-the-firing-agree-with-the-prediction', level: 3,
    ask: 'The first firing of a motor gives 7% more pressure and 5% less total impulse than predicted. Which difference worries you more?',
    options: [
      { t: 'The pressure, because it is further off', no: 'A burn rate that is a few per cent higher does this, and that is hard to know before the first firing.' },
      { t: 'Both alike: a prediction is good to 3% or it is not', no: 'Each result has its own spread. From motor to motor, the pressure scatters by about 2% and the impulse by 0.3%.' },
      { t: 'The impulse, although it is closer', right: true },
      { t: 'Neither: a single firing proves nothing', no: 'The error of the model is the same in every motor of the design. One firing is enough to see it.' },
    ],
    why: 'A higher burn rate gives a stronger and shorter burn, but the same propellant goes through the same nozzle. So the impulse is easy to predict. If it is off, look at the nozzle, at the propellant mass and c*, or at the load cell.',
  },
  {
    id: 'v-ten-firings', kind: 'guess', page: 'primer-reliability', at: 'what-firings-can-show', level: 1,
    ask: 'Ten motors were fired, and none failed. Which reliability does this demonstrate, at 90% confidence?',
    from: 50, to: 100, unit: '%', answer: 79, within: 5,
    why: 'To demonstrate 99% needs 230 firings without a failure, and no programme pays for them. The firings show that no failure mode was forgotten. The margins, their scatter and the control of the process carry the number.',
  },
  {
    id: 'v-one-element', kind: 'match', page: 'feamat', at: 'checking-a-card-before-you-trust-it', level: 1,
    ask: 'Before you trust a material card, you load a single element with it. Which number does each test check?',
    pairs: [
      ['Stretch it, with the sides free', 'Young’s modulus'],
      ['Press on all of its faces', 'Bulk modulus'],
      ['Heat it, with nothing in its way', 'Expansion coefficient'],
      ['Let gravity act on it', 'Density'],
    ],
    extra: ['Fracture toughness'],
    why: 'You can see a bad mesh, but not a bad card: it runs, converges and gives smooth contours. A density in the wrong units stays hidden in a static pressure analysis until the first vibration case.',
  },
  {
    id: 'v-sharp-corner', kind: 'one', page: 'fea', at: 'singularities', level: 2,
    ask: 'You halve the mesh three times. Each time, the peak stress at a sharp inside corner goes up by 1.37 times. What goes into the report?',
    options: [
      { t: 'The value of the finest mesh, called conservative', no: 'It is not conservative, and it is no result. One mesh finer, and it would be a third higher.' },
      { t: 'No value from here: first model the real radius', right: true },
      { t: 'The value extrapolated to a mesh of size zero', no: 'Extrapolation needs changes that get smaller. These do not, and the value for size zero is infinite.' },
      { t: 'The value from one element beside the corner', no: 'That depends on the mesh too. Read a stress where a method defines the point, not where the element ends.' },
    ],
    why: 'At a sharp inside corner the elastic stress is infinite, so no mesh ever gets there. Model the fillet of the drawing, and make it converge. The radius is then a requirement on the drawing too.',
  },
  {
    id: 'v-gauge-pattern', kind: 'match', page: 'correl', at: 'finding-why-they-differ', level: 2,
    ask: 'The test and the model do not agree. Which cause belongs to which pattern?',
    pairs: [
      ['All gauges are off by the same ratio', 'The pressure calibration'],
      ['At one station, hoop and axial are off by the same ratio', 'Another wall thickness there'],
      ['At one station, only one direction is off', 'The gauge or its wiring'],
      ['The lowest mode is furthest off, the higher ones are close', 'The stiffness of a support'],
    ],
    extra: ['A density that is too high'],
    why: 'Read the pattern before you turn a knob. In the worked example, 7% more modulus corrects the two bad gauges and spoils the other six. One thickness measurement solves it.',
  },
  {
    id: 'v-warm-hour', kind: 'guess', page: 'ageing', at: 'the-average-temperature-is-the-wrong-average', level: 1,
    ask: 'A store without heating or cooling has 38 °C in the afternoon and 12 °C at night. One hour at 38 °C ages a rubber seal as much as how many hours at 12 °C? (Activation energy 79 kJ/mol.)',
    from: 1, to: 100, log: true, unit: 'h', answer: 16, by: 1.8,
    why: 'Ageing is chemistry, and it gets exponentially faster with temperature. So the plain average flatters a store. The mean kinetic temperature is the right one, and you cannot have it without a temperature log.',
  },
  {
    id: 'v-cold-months', kind: 'one', page: 'primer-cycles', at: 'cycles-miners-rule', level: 1,
    ask: 'A motor stands in a cold depot for ten years. When does the weather use up most of the life of its grain?',
    options: [
      { t: 'In the hot months, because heat ages everything', no: 'Heat ages the seals and the chemistry. The cycles strain the grain, and warm days strain it least.' },
      { t: 'In spring and autumn, with the fastest changes', no: 'The size of the strain counts, not the change from week to week.' },
      { t: 'All year alike, because each day is one cycle', no: 'Each day is one cycle, but not an equal one: a strain 9% higher doubles the damage of the day.' },
      { t: 'In the cold months, because the strain is highest', right: true },
    ],
    why: 'The damage grows steeply with the strain, and the cold strains the bore most. In the example of the page, the coldest quarter of the year does 60% of the damage.',
  },
] };
