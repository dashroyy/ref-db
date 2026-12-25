// The quiz of the section Orient. The form of a question is in src/lib/quiz/types.ts; every answer stands on the page that the question names.
import type { Quiz } from '../../lib/quiz/types';

export const QUIZ: Quiz = {
  phase: 'orient',
  questions: [
    {
      id: 'orient-tap', page: 'primer-srm', at: 'why-chamber-pressure-settles-at-one-value', level: 1, kind: 'one',
      ask: 'A solid motor has no valve and no regulator. Why does its chamber pressure settle at one value all the same?',
      why: 'The gas that leaves grows in step with the pressure, the gas that is made only with p<sup>n</sup>. While n is below 1, the throat wins. At n = 1 or more it never would, for any size of throat.',
      options: [
        { t: 'A higher pressure drives out more gas than it makes', right: true },
        { t: 'The propellant burns at the same rate at any pressure', no: 'It burns faster under pressure. The pressure settles in spite of that.' },
        { t: 'The burning surface keeps its size through the burn', no: 'That keeps a pressure level. It does not bring the pressure back after a disturbance.' },
        { t: 'The case stretches and gives the gas more room', no: 'The room in the chamber sets how fast the pressure settles, a matter of milliseconds. It does not set where.' },
      ],
    },
    {
      id: 'orient-burns', page: 'primer-srm', at: 'how-the-propellant-burns', level: 1, kind: 'spot', art: 'motor', alt: 'A solid motor in section with five numbered places',
      ask: 'One second into the burn: which of these places is burning?',
      why: 'Only an exposed surface burns, and it moves back at right angles to itself. So the shape of the bore decides how much gas there is at each moment.',
      spots: [
        { x: 38, y: 26, name: 'the wall of the case', no: 'The case is steel, and it should never learn how hot it is inside.' },
        { x: 48, y: 27.8, name: 'the insulation under the grain', no: 'The grain still covers it. The flame arrives here only when the web is gone.' },
        { x: 35, y: 65, name: 'the middle of the grain', no: 'The grain is a solid block. The inside waits until the surface has moved back to it.' },
        { x: 57.5, y: 59, name: 'the surface of the bore', right: true },
        { x: 80.5, y: 55.7, name: 'the throat', no: 'The gas only passes here. It was made further forward.' },
      ],
    },
    {
      id: 'orient-amplify', page: 'primer-srm', at: 'the-consequence-for-hardware-small-changes-are-amplified', level: 2, kind: 'guess',
      ask: 'The burning area of a motor comes out 6% too large. The pressure exponent n is 0.4. By how much is the chamber pressure too high?',
      why: 'The error is multiplied by 1/(1 − n), here 1.7. More pressure makes the propellant burn faster, which makes more pressure. This is one reason why MEOP lies well above the nominal pressure.',
      from: 0, to: 30, unit: '%', answer: 10, within: 2,
    },
    {
      id: 'orient-shall', page: 'reqs', at: 'words-that-make-a-requirement-unverifiable', level: 1, kind: 'many',
      ask: '“The bracket shall have adequate stiffness and shall weigh no more than 0.5 kg.” What do you change?',
      why: '“Adequate” has no threshold, so nobody can fail it. And one row of the compliance matrix can carry only one requirement with one method of proof.',
      options: [
        { t: '“Adequate” becomes a stiffness in N/mm', right: true },
        { t: 'The sentence becomes two requirements', right: true },
        { t: '“Shall” becomes “should”, to leave some room', no: '“Should” does not bind in most specifications. The room that it leaves is all of it.' },
        { t: '“No more than 0.5 kg” becomes “minimise the mass”', no: '“Minimise” has no end point. A limit can be weighed.' },
      ],
    },
    {
      id: 'orient-point', page: 'reqs', at: 'interface-loads', level: 2, kind: 'one',
      ask: 'The ICD gives 65 kN axial and 0.88 kN lateral for the nozzle joint, signed by both teams. What do you still need before you size the bolts?',
      why: 'The same force at another point has another moment. In the example of the page, the side load acts 120 mm aft of the joint and puts 106 N·m on it. Without the point, that moment can be any size.',
      options: [
        { t: 'The point at which these two loads act', right: true },
        { t: 'The preload that the bolts are going to have', no: 'That is your answer to these loads. It comes out of the joint calculation, not into it.' },
        { t: 'The stress in the flange of the other team', no: 'Forces and moments cross an interface. The stress on the other side is theirs to look after.' },
        { t: 'The latest CAD model of the other team', no: 'Design to the ICD. The model is right until they move a hole, and nobody signs that.' },
      ],
    },
    {
      id: 'orient-drop', page: 'duty', at: 'handling-transport-and-shock', level: 2, kind: 'one',
      ask: 'A loaded motor can fall 0.3 m onto a steel cradle, and the shock is too high. Which change takes more off the peak?',
      why: 'The peak goes with the impact speed divided by the length of the pulse. Twice the pulse halves it. The speed goes with the root of the height, so half the height takes off only 29%.',
      options: [
        { t: 'A cushion that makes the pulse twice as long', right: true },
        { t: 'A procedure that halves the lifting height', no: 'Half the height is still 71% of the speed. It helps, but less than it looks.' },
        { t: 'Both the same: each halves the energy', no: 'The cushion takes the same energy, only over a longer time. That is why the peak falls.' },
        { t: 'Neither: the peak depends on the mass', no: 'The mass sets the force on the cradle. The peak in g comes from the speed and the time.' },
      ],
    },
    {
      id: 'orient-rpn', page: 'risk', at: 'a-design-fmea-that-is-useful', level: 3, kind: 'one',
      ask: 'Your DFMEA acts on every RPN above 100. Corrosion of a seal groove has S 8, O 3, D 6: 144. The wrong O-ring compound has S 10, O 2, D 4: 80. Which line needs a named control?',
      why: 'Look at the severity first. Every line with a severity of 9 or 10 needs a control and an owner at any RPN, and the corrosion is above your own limit. The product of three scores hides this, because the scores are not on one scale.',
      options: [
        { t: 'Both lines, each for its own reason', right: true },
        { t: 'The corrosion: only 144 is above the limit', no: 'This is how a catastrophic mode slips through: rare, fairly easy to find, and under the limit.' },
        { t: 'The compound: severity 10 beats severity 8', no: 'Severity comes first, but the corrosion does not go away for that. It is above the limit.' },
        { t: 'Neither, once better detection lowers the scores', no: 'A better D is worth having. It changes the number, not what happens when the seal fails.' },
      ],
    },
    {
      id: 'orient-pair', page: 'risk', at: 'redundancy-and-common-cause', level: 2, kind: 'guess',
      ask: 'One seal fails in 2 of 10,000 joints. You put a second, identical seal behind it. 5% of the failures have a cause that takes both. How many times better is the pair?',
      why: 'If the seals were independent, it would be 5,000 times. But the common cause alone gives 5% of 2 in 10,000, and that is almost all of the failure that remains. Another design for the second barrier does more than a third seal of the same kind.',
      from: 1, to: 10000, log: true, unit: '×', answer: 20, by: 2,
    },
    {
      id: 'orient-cold', page: 'metal', at: 'crystals-grains-and-dislocations', level: 2, kind: 'many',
      ask: 'A bracket works at −60 °C. For which of these metals do you ask for an impact test at that temperature?',
      why: 'Ferritic and martensitic steels are body-centred cubic: tough at room temperature, and brittle below their transition. The face-centred metals have no transition.',
      options: [
        { t: '4340, quenched and tempered', right: true },
        { t: 'S355 structural steel', right: true },
        { t: '316L stainless steel', no: 'It is austenitic, so face-centred. It stays tough far below −60 °C.' },
        { t: '6061-T6 aluminium', no: 'Aluminium is face-centred. Tanks for liquid oxygen are made of its relatives.' },
      ],
    },
    {
      id: 'orient-relief', page: 'metal', at: 'worked-example-the-heat-treatment-of-the-d6ac-case', level: 2, kind: 'guess',
      ask: 'A D6AC case was tempered at 565 °C for 4 h. After a weld repair, the shop relieves the stress at 600 °C for 2 h: “only 35 degrees more”. How many more hours at 565 °C would do the same to the steel?',
      why: 'Time and temperature trade through the Hollomon–Jaffe parameter, and temperature is the stronger one. The case falls below its allowables and must be hardened again. A note on the drawing with the highest temperature for later heat prevents it.',
      from: 0.1, to: 1000, log: true, unit: 'h', answer: 14, by: 2.2,
    },
    {
      id: 'orient-strong', page: 'fatigue', at: 'from-a-laboratory-coupon-to-your-part', level: 2, kind: 'one',
      ask: 'A machined steel bracket cracks in fatigue. You change to a steel with 30% more strength and leave the machining as it is. How much endurance limit do you gain?',
      why: 'The stronger the steel, the more a rough surface takes from it. A better surface at the fillet often gives more than a better steel: in the example of the page, a gentle grind makes the life 2.1 times longer.',
      options: [
        { t: 'Less than 30%: a strong steel minds the surface more', right: true },
        { t: 'About 30%: the endurance limit follows the strength', no: 'That is true for a polished coupon, up to about 1400 MPa. Your bracket is not polished.' },
        { t: 'More than 30%: fatigue goes with a high power of stress', no: 'The life goes with a high power. The question is how far the limit itself moves.' },
        { t: 'Nothing: the endurance limit is the same for all steels', no: 'For coupons it is about half the ultimate strength, so it does move.' },
      ],
    },
    {
      id: 'orient-few', page: 'fatigue', at: 'worked-example-an-actuator-bracket', level: 3, kind: 'one',
      ask: 'A bracket in 1280 MPa steel sees 5 million vibration cycles (±90 MPa on a mean of 50 MPa), 20,000 firing cycles (±180 on 60 MPa) and 2,000 lifts from zero to 500 MPa. Its machined fillet has K<sub>t</sub> = 1.8. What uses most of its life?',
      why: 'The lifts do 84% of the damage. Damage goes with a high power of the stress, so count the large events first. They are often the ones that nobody calls a load case.',
      options: [
        { t: 'The 2,000 lifts', right: true },
        { t: 'The 5 million vibration cycles', no: 'With the notch and the mean stress they are at 172 MPa. The endurance limit of the part is 310 MPa: no damage at all.' },
        { t: 'The 20,000 firing cycles', no: 'They are just above the endurance limit and do 16% of the damage.' },
        { t: 'All three about equally', no: 'It would be a strange coincidence. Here one of the three does nothing at all.' },
      ],
    },
    {
      id: 'orient-back', page: 'visco', at: 'worked-example-a-fluoroelastomer-seal', level: 2, kind: 'guess',
      ask: 'After a year of squeeze, a rubber seal is released at 40 °C and gets back 63% of its squeeze within 0.1 s. How much does it get back in the same time at 0 °C?',
      why: 'At 0 °C everything in this rubber is about 32,000 times slower than at 40 °C. The joint opens, and the seal is still thinking about it. The cure is a warm seal, a compound with a lower glass transition, or a joint that does not open.',
      from: 1, to: 100, log: true, unit: '%', answer: 6.4, by: 1.8,
    },
    {
      id: 'orient-prony', page: 'visco', at: 'into-a-solver', level: 3, kind: 'one',
      ask: 'The solver has your Prony series and, as the elastic modulus, the value from the datasheet of the rubber. The stress has the right shape over time, but it is far too low everywhere. What do you check first?',
      why: 'The series is normalised by the instantaneous modulus, and most solvers expect that one. A datasheet value was measured at some rate that nobody wrote down. Mix the two, and every stress is wrong by one factor.',
      options: [
        { t: 'Which modulus the card wants: instantaneous or long-term', right: true },
        { t: 'Whether the series has enough arms for each decade', no: 'Too few arms put ripples into tan δ. They do not move the whole curve down.' },
        { t: 'Whether the shift factor belongs to this temperature', no: 'A wrong shift moves the curve along the time axis. Here the level is wrong.' },
        { t: 'Whether the normalised terms add up to exactly 1', no: 'They must add up to less than 1. The rest is the long-term share, and with 1 the solver stops.' },
      ],
    },
    {
      id: 'orient-chains', page: 'sandbox', at: 'what-the-model-shows', level: 1, kind: 'match',
      ask: 'Inside a filled rubber: what does each of these do?',
      why: 'Crosslinks make the net, entanglements only delay, and a plasticiser makes room. The bond to the filler is the weak link: when it breaks, the rubber gets voids long before it tears.',
      pairs: [
        ['A crosslink', 'Ties two chains for good, so the rubber cannot flow'],
        ['An entanglement', 'Holds for a while, until the chain has slid out'],
        ['A plasticiser', 'Gives the chains room, so the rubber stays soft in the cold'],
        ['The bond to a filler particle', 'Breaks first under strain, and leaves a void'],
      ],
    },
    {
      id: 'orient-chain', page: 'worked', at: 'worked-example-the-300-mm-motor-end-to-end', level: 1, kind: 'order',
      ask: 'Each of these steps needs the answer of the one before. What is the order?',
      why: 'The answer of one step is an input of the next. So when the pressure changes, everything below it changes too, down to the notes. Run the chain again, not only the first step.',
      ends: ['First', 'Last'],
      items: ['The highest pressure on a hot day (MEOP)', 'The wall of the case', 'The critical flaw in that wall', 'The NDT method that finds this flaw', 'The notes on the drawing'],
    },
    {
      id: 'orient-vacuum', page: 'worked', at: 'what-the-example-shows', level: 3, kind: 'one',
      ask: 'You change the case of a 300 mm motor to a stronger steel and size the wall again: thinner and lighter. Which check is the most likely to fail now?',
      why: 'The empty case holds 125 bar from inside but only about 1.5 bar from outside. With the first steel, the margin on buckling was +0.21, and buckling does not care about strength. Vent the case, support it, or add a ring.',
      options: [
        { t: 'The leak check that puts a vacuum in the empty case', right: true },
        { t: 'The proof test that puts 1.1 × MEOP in the case', no: 'The new wall was sized for this pressure, with the strength of the new steel.' },
        { t: 'The burst test that takes a case to 1.25 × MEOP', no: 'This is the load that sized the wall. A stronger steel gets there with less wall, as intended.' },
        { t: 'The four leak checks that put 7 bar in the case', no: 'From inside, 7 bar is nothing for a wall that is sized for 125.' },
      ],
    },
    {
      id: 'orient-source', page: 'read', at: 'why-this-matters', level: 1, kind: 'one',
      ask: 'You need the yield strength of a steel for a stress report that will be released. You have found it on this site, and it looks right. What do you cite?',
      why: 'Every number on this site is a screening value. Use it to make the list shorter. Then go to the source, and record its issue, so that a reviewer can find what you used.',
      options: [
        { t: 'MMPDS or the specification of the contract, with its issue', right: true },
        { t: 'This site, with the address of the page and the date', no: 'It is kind of you. But a page can change, and it has no authority over your part.' },
        { t: 'A well-known textbook, with its edition and the page', no: 'Take the method from the textbook. The allowables come from your requirements.' },
        { t: 'The supplier’s website, with the grade and the temper', no: 'That is typical data for a sale. Nobody has promised that your bar is at least as good.' },
      ],
    },
  ],
};
