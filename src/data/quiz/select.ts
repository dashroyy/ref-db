// The quiz of the section Select. The form of a question is in src/lib/quiz/types.ts; every answer stands on the page that the question names.
import type { Quiz } from '../../lib/quiz/types';

export const QUIZ: Quiz = {
  phase: 'select',
  questions: [
    {
      id: 'select-index', page: 'materials', at: 'shape-changes-the-index', level: 2, kind: 'match',
      ask: 'Four parts. By which number do you rank the materials for each?',
      why: 'The index comes from the job, not from the datasheet. In bending, a thicker section pays so well that the density counts more and the modulus less. So a stiff panel likes light materials.',
      pairs: [
        ['A light pressure vessel that must not yield', 'σ<sub>y</sub>/ρ'],
        ['A light square beam that must be stiff', 'E<sup>1/2</sup>/ρ'],
        ['A light panel of fixed width that must be stiff', 'E<sup>1/3</sup>/ρ'],
        ['A thick vessel that must leak before it breaks', 'K<sub>IC</sub><sup>2</sup>/σ<sub>y</sub>'],
      ],
    },
    {
      id: 'select-d6ac', page: 'materials', at: 'worked-example-choosing-a-case-material', level: 3, kind: 'one',
      ask: 'By strength for each kilogram, D6AC is not among the first ten metals, and it is not very tough either. Why are so many large motor cases made of it?',
      why: 'Large forgings can be bought, the welding and the heat treatment are well known, and many years of test data stand behind it. An index ranks. It does not decide.',
      options: [
        { t: 'Large forgings exist, its welding is proven, and it costs less', right: true },
        { t: 'It leaks before it breaks, which the chart does not show', no: 'It does not. At yield it tolerates a crack of 0.7 mm, less than most of the first ten.' },
        { t: 'It keeps its strength better than the others in the heat', no: 'The insulation keeps the heat of the burn away from the case. That is not where cases are compared.' },
        { t: 'Nobody ranked by strength and mass when it was chosen', no: 'They did, and with a slide rule. They also asked who could forge and weld it.' },
      ],
    },
    {
      id: 'select-must', page: 'trade', at: 'musts-and-wants', level: 1, kind: 'one',
      ask: 'A cheap steel wins your trade study. Then somebody notices that it cannot be welded, and this case has to be welded. What was wrong with the study?',
      why: 'A must is a screen: pass or fail. Give it a weight, and a good price can pay for a weld that does not exist. Screen first, then score what is left.',
      options: [
        { t: 'A must had a weight, where it needed a veto', right: true },
        { t: 'The weight for weldability was far too small', no: 'A larger one only makes the accident rarer. In a sum, something else can always pay for it.' },
        { t: 'The prices were not certain enough to compare', no: 'They may have been exact. The steel would still win, and still not weld.' },
        { t: 'The list held too few materials to choose from', no: 'More candidates do not help when the wrong one is allowed to win.' },
      ],
    },
    {
      id: 'select-reversal', page: 'trade', at: 'rank-reversal', level: 3, kind: 'one',
      ask: 'In your matrix, carbon/epoxy is just ahead of D6AC. Somebody adds a cheap steel as a third option, and now D6AC is ahead of carbon/epoxy. Nothing about the two has changed, and no weight either. How can that be?',
      why: 'Scores from 0 to 1 are set by the best and the worst option in the list. A new extreme moves all the others. So fix the list before you score, and throw out first what fails a must.',
      options: [
        { t: 'The new option has moved the ends of the scales', right: true },
        { t: 'It cannot: there must be an error in the sheet', no: 'It can, and the sheet may be perfect. A matrix ranks the options that it holds, not options in general.' },
        { t: 'The new option has taken weight from the criteria', no: 'The weights belong to the criteria. They do not care how many options there are.' },
        { t: 'The two are a tie, so the order is left to chance', no: 'They are nearly a tie, and that is worth knowing. But a weighted sum has no chance in it.' },
      ],
    },
    {
      id: 'select-held-bar', page: 'sheet', at: 'worked-example-d6ac-or-titanium-for-the-300-mm-case', level: 2, kind: 'guess',
      ask: 'A D6AC steel bar and a Ti-6Al-4V bar are held at both ends and heated by 100 K. How large is the stress in the titanium, as a share of the stress in the steel?',
      why: '98 MPa against 271 MPa. Titanium has a much lower modulus and also expands less, and the stress is the product of the two. The strength of the bar has no part in it.',
      from: 0, to: 200, unit: '%', answer: 36, within: 14,
    },
    {
      id: 'select-typical', page: 'allow', at: 'why-this-matters', level: 1, kind: 'guess',
      ask: 'A datasheet says: yield strength 460 MPa, typical. How much of the material that leaves the mill is weaker than that?',
      why: '“Typical” is the middle of the test results. It is good for comparing materials. In a margin, it means that you bet on the better half.',
      from: 0, to: 100, unit: '%', answer: 50, within: 10,
    },
    {
      id: 'select-weakest', page: 'allow', at: 'worked-example-a-plate-lot-on-a-single-load-path', level: 2, kind: 'one',
      ask: 'You test 20 pieces of plate: 460 MPa on average, 444 MPa for the weakest. A colleague takes 444 MPa as the A-basis value, “because nothing was weaker”. What do you say?',
      why: 'The A-basis is a limit for the plate that you did not test: 99% of it is stronger, with 95% confidence. From these 20 tests it is 430 MPa, below every single result.',
      options: [
        { t: 'It is too high: the weakest plate was not in the test', right: true },
        { t: 'It is too low: one weak piece should not decide alone', no: 'It does not decide at all. The mean and the scatter of all twenty do, and they put the limit lower still.' },
        { t: 'It is right for A-basis, but only with a single lot', no: 'A single lot makes it worse: the scatter from lot to lot is larger than the one that you see.' },
        { t: 'It is right as a B-basis: 90% must be above it', no: 'Not even that. The B-basis of these tests is 442.6 MPa.' },
      ],
    },
    {
      id: 'select-nitrogen', page: 'cryo', at: 'contraction-a-constant-α-is-wrong', level: 2, kind: 'guess',
      ask: 'A joint in stainless steel will see liquid hydrogen at 20 K. You test it in liquid nitrogen at 77 K, which is cheaper and does not burn. How much of the whole contraction does your test show?',
      why: 'The expansion coefficient falls with the temperature, so most of the movement is done above 77 K. For the same reason, the coefficient from room temperature predicts far too much.',
      from: 0, to: 100, unit: '%', answer: 93, within: 6,
    },
    {
      id: 'select-oxygen', page: 'cryo', at: 'oxygen-ignition-not-strength', level: 1, kind: 'many',
      ask: 'A valve for liquid oxygen goes to assembly. What do you take off the bench?',
      why: 'In oxygen, the question is what can catch fire. Titanium can ignite from a knock or a fresh scratch, and grease ignites far more easily than any metal. No chart of strength and mass shows this.',
      options: [
        { t: 'The light Ti-6Al-4V bracket', right: true },
        { t: 'The tin of mineral grease', right: true },
        { t: 'The sleeve in 316L stainless steel', no: 'Austenitic stainless steel is the usual choice for valves and lines of liquid oxygen.' },
        { t: 'The seat in PTFE, tested for impact', no: 'PTFE is a standard seat, after it has passed its impact test.' },
      ],
    },
    {
      id: 'select-chilldown', page: 'cryo', at: 'restraint-and-chilldown', level: 3, kind: 'one',
      ask: 'An aluminium flange with A-286 bolts has enough preload at 90 K, by calculation. On the stand it leaks while the line cools down, and is tight again an hour later. What did the calculation leave out?',
      why: 'The liquid cools the flange first, and the bolts follow through the head and the nut. For a while the flange has shrunk and the bolts have not. Check the joint with a cold flange and warm bolts as well.',
      options: [
        { t: 'The time in which the flange is colder than its bolts', right: true },
        { t: 'The bolts, which get brittle before the flange is cold', no: 'A-286 is one of the metals that stay tough in the cold. And a broken bolt would not be tight an hour later.' },
        { t: 'The strength of the flange, which falls in the cold', no: 'Aluminium gets stronger as it cools. It also shrinks, and that is the trouble.' },
        { t: 'The preload that each cold cycle takes for good', no: 'Then it would go on leaking. This joint comes back when everything has the same temperature.' },
      ],
    },
    {
      id: 'select-names', page: 'xref', at: 'how-the-numbering-systems-read', level: 1, kind: 'match',
      ask: 'Four entries on four old drawings. What does each one tell you?',
      why: 'Three of them name an alloy. Only a specification such as L168 also says how it is made, tested and accepted. That is why stock with the same alloy can still be the wrong stock.',
      pairs: [
        ['EN AW-6082-T6', 'Wrought aluminium, with its temper'],
        ['X2CrNiMo17-12-2', 'A stainless steel, with its composition in the name'],
        ['1.4404', 'A steel by its catalogue number: look it up to see what is in it'],
        ['BS L168', 'A specification: alloy, form, condition and acceptance'],
      ],
    },
    {
      id: 'select-units', page: 'density', at: 'why-this-matters', level: 2, kind: 'guess',
      ask: 'In a finite-element model in mm, N and MPa, somebody has typed the density in kg/mm³. It is 1000 times too high. By which factor is the first natural frequency too low?',
      why: 'The frequency goes with the root of the mass: √1000. The stresses under pressure stay correct, so nothing looks wrong. Compare the total mass of the model with a sum by hand, every time.',
      from: 1, to: 10000, log: true, unit: '×', answer: 31.6, by: 1.6,
    },
    {
      id: 'select-bush', page: 'plastics', at: 'plastics-against-metal', level: 1, kind: 'one',
      ask: 'You press a PEEK bush into an aluminium bracket. On the bench it sits tight. When does it fall out?',
      why: 'Plastics move much more with temperature than metals. A bush in a metal bore is tight when hot and loose when cold. A ring on a shaft does the opposite. Hold the bush with a shoulder, not with friction alone.',
      options: [
        { t: 'In the cold: it shrinks more than the bore', right: true },
        { t: 'In the heat: the bore grows away from it', no: 'The bush grows more than the bore, so it gets tighter there.' },
        { t: 'In the heat: it gets soft and lets go', no: 'It relaxes there, and pays for that in the next cold night. In the heat itself it is tight.' },
        { t: 'Never, if both were measured at 20 °C', no: 'They were, and they fit at 20 °C. The bracket goes outside.' },
      ],
    },
    {
      id: 'select-potted', page: 'elast', at: 'potting-at-the-cold-limit', level: 3, kind: 'guess',
      ask: 'A soft silicone (E = 2 MPa) fills an aluminium box right up to the lid, and holds on to all its walls. The box cools by 65 K. How high would the tension in the silicone get, if it neither tore nor let go?',
      why: 'It cannot shrink in any direction, so its bulk modulus of about 1 GPa counts, not its softness. It tears or lets go of the wall long before that. With a free surface, the same silicone carries 0.065 MPa: leave some air under the lid.',
      from: 0.01, to: 1000, log: true, unit: 'MPa', answer: 50, by: 2.5,
    },
    {
      id: 'select-sticky', page: 'elast', at: 'where-they-fight', level: 2, kind: 'one',
      ask: 'A platinum-cure silicone has set well in its mould, but it stays sticky where it touches a part in polyurethane. What do you suspect?',
      why: 'Amines, tin and sulphur take the platinum that the cure needs, and some parts per million are enough. Keep tools and gloves apart, let the polyurethane cure fully first, and try the pair on a coupon.',
      options: [
        { t: 'Traces from the polyurethane have killed the catalyst', right: true },
        { t: 'The two parts of the silicone were not mixed in ratio', no: 'Then it would be sticky all through, not only at one surface.' },
        { t: 'The silicone needs a longer cure where the part is cold', no: 'Time does not help. The platinum at that surface is taken.' },
        { t: 'The silicone has begun to dissolve the polyurethane', no: 'Silicone wets and dissolves very little. The harm goes the other way here.' },
      ],
    },
    {
      id: 'select-thread', page: 'coat', at: 'size-where-the-thickness-goes', level: 2, kind: 'guess',
      ask: 'A bolt gets a plating of 10 µm. By how much does the pitch diameter of its thread grow?',
      why: 'Four times the thickness: the flank stands at 60°, so 10 µm on it move the flank by 20 µm along the radius, on each side. A plain shank grows by only 20 µm. This is why a thread to be plated is cut to position f or e.',
      from: 0, to: 100, unit: 'µm', answer: 40, within: 6,
    },
    {
      id: 'select-slippery', page: 'coat', at: 'friction-and-torque', level: 2, kind: 'one',
      ask: 'The purchaser changes your bolts from dry zinc to zinc flake with a lubricant. The torque on the drawing stays the same. What happens at assembly?',
      why: 'Most of the torque goes into friction. With less friction, more of it stretches the bolt. A torque belongs to one finish, so both go on the drawing together.',
      options: [
        { t: 'The preload gets higher, perhaps too high', right: true },
        { t: 'The preload gets lower, as the thread slips', no: 'A slippery thread turns further for the same torque. Further means more stretch.' },
        { t: 'Nothing: the torque sets the preload', no: 'It sets the sum of preload and friction. You have just changed the larger part of that sum.' },
        { t: 'The bolts need more torque to reach a stop', no: 'They need less. Class C friction is 0.14 to 0.24, a lubricated zinc flake has 0.08 to 0.16.' },
      ],
    },
    {
      id: 'select-zinc', page: 'coat', at: 'corrosion-protection', level: 1, kind: 'order',
      ask: 'The same zinc-plated bracket hangs in five places. Where does its zinc last longest, and where shortest?',
      why: 'From 0.1 µm a year in a heated room to as much as 25 µm offshore. The life of the zinc is its thickness divided by this rate, so ten micrometres can mean a century or one winter.',
      ends: ['Longest', 'Shortest'],
      items: ['A heated store', 'An unheated shed in dry country', 'A street in a city', 'A factory by the sea', 'An oil platform'],
    },
  ],
};
