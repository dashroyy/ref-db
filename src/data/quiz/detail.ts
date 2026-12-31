// The questions of the section Detail (src/data/zones.mjs). Each answer stands on the page that the question names. The form: src/lib/quiz/types.ts.
import type { Quiz } from '../../lib/quiz/types.ts';

export const QUIZ: Quiz = { phase: 'detail', questions: [
  {
    id: 'd-round-zone', kind: 'guess', page: 'gdt', at: 'why-this-matters', level: 1,
    ask: 'The place of a hole has a ± tolerance on x and on y: a square. A position tolerance with the same worst case is the circle round this square. How much more area does the circle give the shop?',
    from: 0, to: 100, unit: '%', answer: 57, within: 12,
    why: 'The corner of the square is as far from the centre as the circle is all round. If a hole in the corner is good, a hole at the same distance in any other direction is good too, and the ± tolerance rejects it.',
  },
  {
    id: 'd-bonus-cell', kind: 'spot', page: 'gdt', at: 'mmc-bonus-tolerance-and-virtual-condition', level: 2,
    ask: 'The holes were drilled near their largest size. What on this drawing gives them a larger position zone than ⌀0.2?',
    art: 'frame', alt: 'A drawing of a flange with a spigot: six holes with their size and a frame for the position tolerance, two datums, a boxed bolt circle and a title block.',
    spots: [
      { x: 8.8, y: 60, name: 'the boxed diameter of the bolt circle', no: 'An exact dimension puts the centre of the zone in its place. It has no tolerance, and it gives none.' },
      { x: 57.5, y: 10.4, name: 'the size of the holes', no: 'It says how large a hole may be. Without a modifier in the frame, a larger hole earns nothing.' },
      { x: 69.8, y: 33.3, name: 'the letter M after the tolerance', right: true },
      { x: 90, y: 33.3, name: 'the datum B', no: 'A datum of its own size could let the whole pattern shift, but only with an M beside it. It does not enlarge the zone of a hole.' },
    ],
    why: 'The M says that ⌀0.2 is for the smallest hole. Each tenth that a hole is larger goes on top of its position tolerance, because the bolt then has more room.',
  },
  {
    id: 'd-leaning-thread', kind: 'one', page: 'gdt', at: 'mmc-bonus-tolerance-and-virtual-condition', level: 2,
    ask: 'Bolts go through a thick closure into threaded holes of the flange. All the holes are in tolerance at the flange face, and some bolts still do not start. What is missing on the drawing?',
    options: [
      { t: 'A finer position tolerance for the holes of the closure', no: 'It costs money and does not stop a thread that leans. The bolt still moves aside over the height of the closure.' },
      { t: 'A projected tolerance zone on the threaded holes', right: true },
      { t: 'An M after the position tolerance of the threaded holes', no: 'It would give the threads more tolerance, not less.' },
      { t: 'A third datum, which clocks the pattern of the holes', no: 'Then all the bolts would be off in the same direction. Here each hole leans in its own way.' },
    ],
    why: 'The bolt follows the lean of its thread, over the whole thickness of the closure. A projected zone puts the tolerance above the face, where the bolt is.',
  },
  {
    id: 'd-silent-runout', kind: 'one', page: 'gdt', at: 'tolerancing-motor-hardware', level: 3,
    ask: 'The drawing gives no runout for the groove of a radial O-ring. The title block says ISO 2768-mK. The inspector finds 0.15 mm of runout. What happens to the part?',
    options: [
      { t: 'It fails: a seal groove must run true to its pilot', no: 'It should. But the inspector checks the drawing, not what the designer had in mind.' },
      { t: 'It fails: the runout must stay within the size tolerance', no: 'This is the rule for roundness. Runout has a value of its own in the table.' },
      { t: 'It passes: without a tolerance, the runout is free', no: 'It is not free: the title block covers it. But the limit is a generous one.' },
      { t: 'It passes: the title block permits even more than this', right: true },
    ],
    why: 'Class K permits 0.2 mm on any round feature. In the example of the page, this takes the squeeze from 10.7% to 9.2%, below its minimum, on a part that passes every dimension of the drawing.',
  },
  {
    id: 'd-datum-order', kind: 'order', page: 'gdtprac', at: 'building-a-datum-reference-frame-from-function', level: 1,
    ask: 'A closure is bolted to a case. Which of its features is datum A, which is B, and which is C?',
    ends: ['Primary (A)', 'Tertiary (C)'],
    items: ['The face that sits on the case flange', 'The pilot that centres it in the case bore', 'The dowel hole that clocks it'],
    why: 'The datums follow the assembly: first what touches and holds most, then what centres, then what clocks. With the pilot first, a face that is not square makes the part tilt on the gauge, and every result moves.',
  },
  {
    id: 'd-cmm-against-gauge', kind: 'one', page: 'gdtprac', at: 'checking-it-functional-gauges-and-cmms', level: 3,
    ask: 'The measuring machine rejects a closure: three holes are out of position. The functional gauge accepts it. The pilot is datum B, at its maximum material boundary. What do you do first?',
    options: [
      { t: 'Ask if the program lets the pattern shift on the pilot', right: true },
      { t: 'Scrap it: the machine gives numbers, the gauge does not', no: 'Exact numbers from the wrong set-up are still wrong. First make sure that both checked the same drawing.' },
      { t: 'Measure again with more points, to get a better average', no: 'More points give the same datum more exactly. But the datum is held where the drawing lets it move.' },
      { t: 'Ship it: the gauge is the assembly in hardware, so it decides', no: 'It is probably good. But two results that disagree have a cause, and until you know it, the report still says “rejected”.' },
    ],
    why: 'The boundary leaves the pilot some room, and the whole pattern may move with it. The gauge does this by itself. A program that holds the pattern to the real axis of the pilot rejects parts that the drawing accepts.',
  },
  {
    id: 'd-no-tolerance', kind: 'guess', page: 'fits', at: 'general-tolerances-iso-2768', level: 2,
    ask: 'A diameter of 150 mm has no tolerance on the drawing, and the title block says ISO 2768-m. How wide is the band in which it passes, from the smallest to the largest?',
    from: 0.01, to: 10, log: true, unit: 'mm', answer: 1, by: 1.8,
    why: 'Class m gives ±0.5 mm here. An IT7 fit of the same size has 0.04 mm, which is 25 times less. A general tolerance is good for all that the function does not need.',
  },
  {
    id: 'd-loose-to-tight', kind: 'order', page: 'fits', at: 'clearance-transition-and-interference', level: 1,
    ask: 'Five fits for the same nominal size. Sort them by how tightly the shaft sits in the hole.',
    ends: ['Loosest', 'Tightest'],
    items: ['H11/c11', 'H8/f7', 'H7/g6', 'H7/k6', 'H7/s6'],
    why: 'The hole stays at H, and the letter of the shaft moves up the alphabet from below the nominal size to above it. The g shaft slides in by hand, the k shaft needs light taps, and the s shaft grips well enough to carry load.',
  },
  {
    id: 'd-warm-ring', kind: 'one', page: 'fits', at: 'a-shrink-fit-needs-time', level: 2,
    ask: 'By the formula, a ring needs 28 K above its seat to slide on. You heat it by 35 K, to be safe. What do you expect?',
    options: [
      { t: 'It slides home, with 7 K in reserve', no: 'The reserve lasts for seconds. Through the thin air gap, the ring gives its heat to the seat very quickly.' },
      { t: 'It slides home, but it grips less later', no: 'The grip comes from the interference after cooling. It does not remember how hot the ring was.' },
      { t: 'It can grip on the way, and stay there', right: true },
      { t: 'It needs a press too, like all tight fits', no: 'Heat takes the place of the press, if there is enough of it. In the example of the page, this is about 75 K.' },
    ],
    why: 'The formula gives the temperature at which the ring only just goes on. It must also stay large long enough to be pushed home in one movement, and to be corrected if it goes on at an angle.',
  },
  {
    id: 'd-halve-them-all', kind: 'one', page: 'stack', at: 'the-nozzle-seal', level: 3,
    ask: 'The squeeze of a seal scatters by ±0.14 mm (RSS). The bought O-ring makes 88% of the variance. The shop offers to halve all four machined tolerances. What do you get for the money?',
    options: [
      { t: 'About half of the scatter, as four of the five tolerances get better', no: 'The number of them does not count. RSS adds squares, and four small squares stay small.' },
      { t: 'About 12% of the scatter, which is the share of the machining', no: '12% is the share of the variance, and the scatter is its root. Half a tolerance also leaves a quarter of its variance.' },
      { t: 'Less than 0.01 mm of the scatter, and a larger invoice', right: true },
      { t: 'Enough that you can buy a cheaper O-ring with a coarser section', no: 'The other way round. A ring with ±0.08 mm in place of ±0.13 mm gains about seven times as much as the whole shop.' },
    ],
    why: 'In a sum of squares, the largest term is nearly everything. Before you tighten a tolerance, look at the share of each one. Here the money belongs to the O-ring.',
  },
  {
    id: 'd-worst-or-rss', kind: 'many', page: 'stack', at: 'worst-case-and-rss', level: 2,
    ask: 'A stack decides if a seal has enough squeeze. What speaks for the worst case, and against RSS?',
    options: [
      { t: 'Nobody can see the fault at assembly', right: true },
      { t: 'The stack has very many dimensions', no: 'This speaks for RSS. In a long stack the errors mostly cancel, and the worst case gets very wide.' },
      { t: 'You have no data from the shop', right: true },
      { t: 'You build only a few motors', right: true },
      { t: 'An inspection finds the bad ones', no: 'Then a small number of bad ones can be acceptable, and RSS does its work.' },
    ],
    why: 'RSS is a bet that the parts are independent, centred and normal. Even when it is right, about 0.27% of the assemblies are outside. Do not take the bet if one hidden failure costs the motor.',
  },
  {
    id: 'd-lying-down', kind: 'one', page: 'stack', at: 'radial-stacks', level: 2,
    ask: 'The same parts, the same bolts, the same torque. But now the motors are assembled lying down, and more nozzles are too far off the axis. Why?',
    options: [
      { t: 'Gravity takes up every clearance in the same direction', right: true },
      { t: 'The case sags, and the drawing does not allow for this', no: 'A loaded case hardly bends under its own weight. The clearances of the pilots move much further.' },
      { t: 'The bolts lose preload, because they carry the weight', no: 'The nozzle has moved before the wrench arrives. The bolts then hold it exactly where it lies.' },
      { t: 'The position tolerances apply only to an upright part', no: 'They apply to the part in every position. The parts have not changed, only the way they come together.' },
    ],
    why: 'Upright, the clearances point in random directions and partly cancel. Lying down, all of them point to the floor and add up. In the worked example the stack then fails, and no part has changed.',
  },
  {
    id: 'd-good-ra-leaks', kind: 'one', page: 'surf', at: 'seal-faces', level: 1,
    ask: 'The face of a gas seal has Ra 0.3 µm, where 0.4 µm is permitted. It leaks. What do you look for first?',
    options: [
      { t: 'A finer finish, near Ra 0.1 µm', no: 'Finer is not always better. Ra 0.4 µm or finer is enough for gas, and the ring fills such small valleys.' },
      { t: 'Marks that run round in circles', no: 'This is the lay that you want. A circle never crosses the seal.' },
      { t: 'A face that is too smooth', no: 'A very smooth face can let the ring slide. But 0.3 µm is far from that.' },
      { t: 'A scratch from inside to outside', right: true },
    ],
    why: 'Ra is an average, and one scratch hardly moves an average. But across the seal it is a channel. This is why the drawing also needs the lay and the note “no radial scratches”.',
  },
  {
    id: 'd-two-readings', kind: 'many', page: 'surf', at: 'measuring-it', level: 2,
    ask: 'The supplier and the customer measure the same turned bore. One finds Ra 0.26 µm, the other 0.52 µm. Which reasons are possible?',
    options: [
      { t: 'They used different cutoffs', right: true },
      { t: 'They used different acceptance rules', no: 'The 16% rule and the max rule decide about the values. They do not change them.' },
      { t: 'One measured along the marks', right: true },
      { t: 'One gave CLA, the other Ra', no: 'CLA is only the old British name for Ra. The number is the same.' },
    ],
    why: 'A cutoff that is too long counts waviness as roughness, and a stylus that runs along the marks hardly sees them. In the worked example, the cutoff alone doubles the value of a good bore. So write it on the drawing.',
  },
  {
    id: 'd-smooth-to-rough', kind: 'order', page: 'surf', at: 'what-each-process-can-give', level: 1,
    ask: 'Which surface does each process usually leave? Sort them by Ra.',
    ends: ['Smoothest', 'Roughest'],
    items: ['Honing', 'Turning', 'Powder-bed AM, as built', 'Sand casting'],
    why: 'Honing usually gives Ra 0.05 to 0.4 µm, turning 0.4 to 3.2 µm. A part from the powder bed has 6.3 to 12.5 µm, nearer to a sand casting than to a machined part, so its sealing and fatigue surfaces need machining.',
  },
  {
    id: 'd-who-finds-it', kind: 'match', page: 'gauge', at: 'measuring-motor-hardware', level: 1,
    ask: 'Which tool finds which fault?',
    pairs: [
      ['A two-point gauge, turned in the bore', 'The bore is oval'],
      ['A three-point gauge', 'The bore has three lobes'],
      ['A functional gauge with pins', 'The bolt holes are out of position'],
      ['An ultrasonic gauge', 'The case wall is too thin'],
    ],
    extra: ['The seal face is scratched'],
    why: 'A bore with three lobes, for example from a three-jaw chuck, has almost the same width in every direction. A two-point gauge calls it round. A three-point gauge finds the lobes, but it does not find an oval.',
  },
  {
    id: 'd-near-the-limit', kind: 'one', page: 'gauge', at: 'decision-rules-and-guard-bands', level: 2,
    ask: 'A bore may be up to 150.063 mm. You read 150.061 mm, with an uncertainty of ±5 µm. The contract says that the supplier must prove conformance. What do you do with the part?',
    options: [
      { t: 'Accept it: the value is inside the limits', no: 'This is simple acceptance. It shares the risk with the customer, so it must be agreed before.' },
      { t: 'Do not accept it: this value does not prove it', right: true },
      { t: 'Accept it: the error can go either way', no: 'It can, and this is the trouble. The bore can be 150.066 mm.' },
      { t: 'Read it five times, and take the mean', no: 'This makes the scatter smaller. The error of the setting ring and of the temperature stays.' },
    ],
    why: 'If you must prove it, the limits move inwards by the uncertainty, here to 150.058 mm. The part is probably good. To show it, make the uncertainty smaller: often it is enough to let the part and the ring get to the same temperature.',
  },
] };
