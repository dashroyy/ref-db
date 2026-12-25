// Quiz of the phase Size: the structure. Each answer stands on the page that the question names. What a question is: src/lib/quiz/types.ts.
import type { Quiz } from '../../lib/quiz/types.ts';

export const QUIZ: Quiz = {
  phase: 'size',
  questions: [
    {
      kind: 'one', id: 'size-which-way-it-splits', page: 'pv', at: 'the-intuition-why-cylinders-split-lengthwise', level: 1,
      ask: 'A tube with closed ends bursts in a pressure test. Its wall is even and has no weld. Which way does the split run?',
      options: [
        { t: 'Around it, as the pressure pulls the ends off', no: 'The pull on the ends is real, but the full circumference carries it. It makes only half the stress of the other direction.' },
        { t: 'Along it, as the hoop stress is the larger one', right: true },
        { t: 'At 45°, as the shear is highest on that plane', no: 'A twisted bar can break at 45°. Under pressure, the hoop stress is the largest, and it opens a seam along the tube.' },
        { t: 'Anywhere, as gas pushes equally on all sides', no: 'The gas does, but the wall does not answer equally. That is true only of a sphere.' },
      ],
      why: 'The force that opens a lengthwise seam grows with the diameter, and only two strips of wall hold it. The hoop stress is twice the axial stress. Sausages and frozen pipes know it.',
    },
    {
      kind: 'many', id: 'size-inside-meop', page: 'pv', at: 'the-three-pressures', level: 1,
      ask: 'Somebody wants to add a little to MEOP, “to be safe”. Which of these does MEOP have in it already?',
      options: [
        { t: 'The hot-day temperature of the grain', right: true },
        { t: 'The factor of the proof test', no: 'Proof is MEOP times its factor. The factor comes on top.' },
        { t: 'The variation from motor to motor', right: true },
        { t: 'The spike at ignition', right: true },
        { t: 'The efficiency of the weld', no: 'That lowers the strength of the wall. MEOP is only about the pressure.' },
      ],
      why: 'MEOP is the highest pressure that a firing should reach, with all that the propellant and the making can add. The factors for proof and burst go on top, and your programme gives them.',
    },
    {
      kind: 'one', id: 'size-stronger-steel', page: 'pv', at: 'leak-before-break', level: 3,
      ask: 'You change a case to a stronger steel and make the wall thinner, for the same burst pressure. As usual, the stronger steel is less tough. What is the most serious thing that you have given up?',
      options: [
        { t: 'Nothing: the margin on burst is the same as before', no: 'It is, for a wall without a crack. With a crack, the stress is higher and the toughness is lower, and both count against you.' },
        { t: 'A little stiffness: the case grows more under pressure', no: 'It does grow more, and the seals and the grain feel it. But you have lost something that you would miss more.' },
        { t: 'Nothing: a thinner wall leaks sooner, so it warns sooner', no: 'The wall gets thinner in step with the stress. The crack that it can stand gets smaller with the square of the stress.' },
        { t: 'The warning: the case may now break before it leaks', right: true },
      ],
      why: 'The critical crack goes with (K<sub>IC</sub>/σ)², so it shrinks faster than the wall. A crack can then run while it is still below the surface. You have moved from the football to the balloon.',
    },
    {
      kind: 'one', id: 'size-grain-in-a-wound-case', page: 'primer-composite', at: 'the-case-grows-and-the-grain-follows', level: 2,
      ask: 'A grain has a good margin in its steel case. The motor gets a carbon case for the same pressure, and nobody touches the grain. What happens to the margin of the grain?',
      options: [
        { t: 'It stays: the grain and the pressure are the same', no: 'The grain is bonded to the case, so it has to go where the case goes. And this one goes further.' },
        { t: 'It rises: carbon fibre is stiffer than steel', no: 'The wall is sized for strength, and a net of fibres at that stress strains 1.36%. The steel case strains 0.45%.' },
        { t: 'It falls: the case grows about three times as much', right: true },
        { t: 'It rises: a carbon case hardly shrinks in the cold', no: 'It hardly does, and that makes it worse. The grain shrinks against a case that stays where it is.' },
      ],
      why: 'The bore strains several times as much as the case. In the example of the page, the strain at the bore from pressure goes from 5.7% to 18.9%, and a grain that passed in steel fails in carbon.',
    },
    {
      kind: 'one', id: 'size-two-knocks', page: 'primer-composite', at: 'impact-damage', level: 3,
      ask: 'Two tools fall on a wound case with the same energy. The one with the narrow tip leaves a mark. The blunt one leaves nothing. Which knock worries you more?',
      options: [
        { t: 'The blunt one: its damage does not show', right: true },
        { t: 'The narrow one: its damage goes deeper', no: 'In the tests on the page, the damage of both had nearly the same depth. The mark only tells you where to look.' },
        { t: 'Neither: the outer fibres are still whole', no: 'Under a blunt object, the largest shear is below the surface. The damage starts inside the wall.' },
        { t: 'Both equally: the energy was the same', no: 'The damage is similar. But one knock gets an inspection, and the other one gets a shrug.' },
      ],
      why: 'In tests on thick carbon/epoxy cylinders, damage without a mark took up to 10% of the tension strength with the small tip, and up to 30% with the blunt one. So record every knock, not only the ones that you can see.',
    },
    {
      kind: 'match', id: 'size-closure-joints', page: 'primer-closures', at: 'choosing-the-joint', level: 2,
      ask: 'Every closure joint has its own way to disappoint you. Which goes with which?',
      pairs: [
        ['Bolted flange', 'Its clamp is only as good as the control of its preload'],
        ['Lock ring in grooves', 'It has axial play, so it moves when the pressure comes on'],
        ['Radial pins', 'The load is not shared equally between them'],
        ['Large threaded closure', 'It can gall, or start at an angle and seize'],
        ['Tang and clevis', 'It rotates, and the gap at the seal opens'],
      ],
      why: 'Only the flange clamps, and the others carry the load in shear. For all of them, check how much the joint opens, not only how much it carries. The best joint is no joint: a dome that is part of the case.',
    },
    {
      kind: 'one', id: 'size-pins-tear-out', page: 'primer-closures', at: 'pins-with-their-ring-and-a-plate-with-several-holes', level: 2,
      ask: 'Twelve pins hold a closure in a steel case. By calculation, they tear out of the 1.2 mm wall before the case itself bursts. What helps most?',
      options: [
        { t: 'Pins of the same size in a stronger steel', no: 'The pins have strength to spare. The metal in front of them gives way.' },
        { t: 'Twice as many pins in the same thin wall', no: 'Each hole then has half the load. But with twelve holes, the metal between them is already at 96% of its strength.' },
        { t: 'A thicker skirt on the closure inside it', no: 'The skirt is at half of what it can bear. The thin part is the case.' },
        { t: 'A short ring, 2 mm thicker, at its end', right: true },
      ],
      why: 'With 3.2 mm in place of 1.2 mm at the holes, the weakest point moves to the pins, and it lies well above the burst pressure of the case. The ring is short, so it weighs little.',
    },
    {
      kind: 'one', id: 'size-glue-and-bolts', page: 'loadpath', at: 'stiffness-and-load-sharing', level: 3,
      ask: 'A lap joint is bonded and bolted. The bond alone would hold 50 kN, and the bolts alone 40 kN. At which load does the joint fail?',
      options: [
        { t: 'At about 90 kN: the two add up', no: 'They sit in the same joint, but they do not pull at the same time. The bond is much stiffer and takes nearly all of the load.' },
        { t: 'At about 80 kN: each one takes half', no: 'Two paths share a load by their stiffness, not in halves. A bolt in its hole has to move before it carries much.' },
        { t: 'At about 50 kN: the bond goes first', right: true },
        { t: 'At about 40 kN: the weaker one decides', no: 'That is the rule for a chain. These two are side by side, and the stiffer one takes the load first.' },
      ],
      why: 'The bond fails at a displacement at which the bolts carry almost nothing. Then the whole load comes on the bolts at once. They are a second line, not extra strength.',
    },
    {
      kind: 'guess', id: 'size-end-load', page: 'loadpath', at: 'follow-the-pressure', level: 1,
      ask: 'A motor has a case bore of 300 mm, a throat of 50 mm and a thrust coefficient of 1.5. How many times the thrust is the force of the pressure on its front dome?',
      from: 1, to: 1000, log: true, unit: '×', answer: 24, by: 1.6,
      why: 'The bore has 36 times the area of the throat, and the thrust coefficient of 1.5 takes that down to 24. The two ends pull against each other through the case wall, so the vehicle never feels it. The closure joint does.',
    },
    {
      kind: 'one', id: 'size-skirt-load', page: 'loadpath', at: 'through-the-skirts-to-the-vehicle', level: 2,
      ask: 'The thrust of a motor is the same for the whole burn. When does its front skirt push hardest on the payload?',
      options: [
        { t: 'Near burnout, when the motor is lightest', right: true },
        { t: 'At ignition, when the motor is heaviest', no: 'Then most of the thrust is busy with the motor itself, which has all of its propellant to move.' },
        { t: 'All the time: equal thrust, equal push', no: 'The thrust is equal, but the mass is not. The acceleration goes up, and the payload feels that.' },
        { t: 'Never much, as the end loads cancel out', no: 'The pressure loads do cancel inside the case. The thrust does not, and it leaves through the skirt.' },
      ],
      why: 'The skirt passes on what the payload needs, its mass times the acceleration. In the example of the page, that goes from 16 g at ignition to 39 g at burnout.',
    },
    {
      kind: 'guess', id: 'size-socket', page: 'access', at: 'check-every-fastener-for', level: 1,
      ask: 'The hex head of an M10 bolt measures 16 mm across its flats. How wide is the typical socket that has to go over it?',
      from: 16, to: 40, unit: 'mm', answer: 24, within: 3,
      why: 'The socket, not the head, sets the distance to the wall and to the next bolt. The CAD model shows only the head, so put the tool in the model too. It takes ten minutes.',
    },
    {
      kind: 'order', id: 'size-check-the-model', page: 'handcalc', at: 'hand-calcs-and-the-finite-element-model', level: 2,
      ask: 'The first run of a finite-element model is finished, and the plot has beautiful colours. In which order do you check it?',
      ends: ['first', 'last'],
      items: [
        'The material cards, with their units',
        'The reactions against the applied loads',
        'The stress away from details, against the hand calculation',
        'The peaks at edges, holes and roots',
      ],
      why: 'Each check stands on the one before it. If the reactions do not agree with the loads, no other result of the model counts. A peak at one single node is often a sharp corner of the mesh and not a stress.',
    },
    {
      kind: 'guess', id: 'size-flat-plate', page: 'handcalc', at: 'worked-example-hand-checks-for-the-300-mm-motors-test-campaign', level: 2,
      ask: 'For a proof test at 11 MPa, a steel hemisphere of 285 mm diameter would need a wall of 1.3 mm. You use a flat plate of the same steel. Its edge is free to turn. How thick does it have to be?',
      from: 1, to: 100, log: true, unit: 'mm', answer: 21.6, by: 1.6,
      why: 'A dome carries the pressure as tension in its wall, a plate only by bending. So a flat end needs ten to twenty times the thickness. That is why pressure vessels have domed heads.',
    },
    {
      kind: 'order', id: 'size-heat-goes-through', page: 'thermal', at: 'conduction-through-slabs-cylinders-and-spheres', level: 2,
      ask: 'One face gets hot. How long does the heat take to go through to the other side?',
      ends: ['shortest', 'longest'],
      items: ['10 mm of aluminium', '10 mm of steel', '10 mm of titanium alloy', '6 mm of EPDM insulation', '150 mm of propellant'],
      why: 'About 1.6 s, 8 s, 35 s, 5 minutes and 36 hours. The time goes with the square of the thickness and against the diffusivity. That is why a grain is conditioned for days, whatever the sensor on the case says.',
    },
    {
      kind: 'one', id: 'size-after-burnout', page: 'thermal', at: 'soak-back', level: 1,
      ask: 'The motor has just burned out. The sensor at a seal behind the insulation still reads 20 °C. Is the seal through the worst?',
      options: [
        { t: 'Yes: without gas, the parts can only cool down now', no: 'The hot face cools. But the heat that it holds has two ways to go, and one of them is inward.' },
        { t: 'Yes: if it got through the burn, it gets through the rest', no: 'The burn was too short for the heat to arrive. That is not the same as being safe from it.' },
        { t: 'No: the heat in the insulation is still on its way to it', right: true },
        { t: 'No: the sensor is slow, and the peak was in the burn', no: 'A slow sensor is late by seconds. This peak comes minutes after the burn.' },
      ],
      why: 'The insulation has stored heat, and that goes on inward. In the example of the page, the metal is at 20 °C at burnout and at 62 °C about eight minutes later. So keep recording when everybody goes for tea.',
    },
    {
      kind: 'guess', id: 'size-infrared', page: 'thermal', at: 'what-an-infrared-camera-reads', level: 2,
      ask: 'A part of bare machined aluminium is at 100 °C, in surroundings at 20 °C. An infrared camera, set for a painted surface, looks at it. Which temperature does the camera show?',
      from: 0, to: 120, unit: '°C', answer: 29, within: 10,
      why: 'Bare metal sends out little and reflects the rest, so the camera sees the room in a mirror. On a painted patch of the same part, it reads 97 °C. Do not test the 29 °C with your hand.',
    },
    {
      kind: 'one', id: 'size-ring-in-the-sun', page: 'diffexp', at: 'fits-that-change-with-temperature', level: 1,
      ask: 'An aluminium ring sits tight around a steel ring at 20 °C, with 0.10 mm of interference on a diameter of 310 mm. What does the fit do at +60 °C?',
      options: [
        { t: 'It comes loose, as the outer ring grows more', right: true },
        { t: 'It gets tighter, as aluminium grows into the steel', no: 'A ring that is heated grows as a whole, and its hole grows with it. It moves away from the steel, not into it.' },
        { t: 'It stays as it is, as both rings are equally warm', no: 'Equally warm, but aluminium grows almost twice as much as steel for each degree.' },
        { t: 'It gets a little looser, but 40 °C is too little to matter', no: 'On 310 mm, 40 °C makes a difference of 0.14 mm. There was only 0.10 mm to lose.' },
      ],
      why: 'The mismatch is 3.4 µm for each degree here, so 0.10 mm of interference turns into 0.04 mm of clearance. At −40 °C, the same ring grips three times as hard. Let the fit centre the part, and let pins or bolts carry the load.',
    },
    {
      kind: 'many', id: 'size-bond-ends', page: 'diffexp', at: 'bonded-joints', level: 2,
      ask: 'A carbon-fibre skirt is bonded to a steel case. In the cold, the adhesive is sheared too much at the two ends of the overlap. What brings that peak down?',
      options: [
        { t: 'A longer overlap', no: 'The middle of a long bond carries no shear. More length only adds more of that middle.' },
        { t: 'A thicker bondline', right: true },
        { t: 'A softer adhesive', right: true },
        { t: 'A faster cool-down', no: 'A slow one relaxes some of the stress. A cold shock does not leave the time for it.' },
        { t: 'Tapered ends', right: true },
      ],
      why: 'The bond moves the mismatch from one part to the other over a short length at each end. For a long overlap, the peak goes with √(G/t): twice the thickness of the bondline takes it down by √2.',
    },
  ],
};
