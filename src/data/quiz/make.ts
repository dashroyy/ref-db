// The questions of the section Make (src/data/zones.mjs). Each answer stands on the page that the question names. The form: src/lib/quiz/types.ts.
import type { Quiz } from '../../lib/quiz/types.ts';

export const QUIZ: Quiz = { phase: 'make', questions: [
  {
    id: 'm-cut-free', kind: 'guess', page: 'process', at: 'additive-manufacturing', level: 2,
    ask: 'A printed bridge of a nickel alloy is 75 mm long. It is flat on its build plate, and nobody has stress relieved it. You cut it free and leave one end joined. How far does the other end rise?',
    from: 0.01, to: 10, log: true, unit: 'mm', answer: 1.28, by: 2,
    why: 'Each layer shrinks on the colder metal below it, so the top of the part is in tension, and only the plate keeps it flat. Stress relieve it before the cut, and do not believe a dimension that was measured on the plate.',
  },
  {
    id: 'm-hip-leaves', kind: 'one', page: 'process', at: 'additive-manufacturing', level: 2,
    ask: 'A printed titanium part goes through hot isostatic pressing (HIP), which closes pores with hot argon under pressure. Which pore is still open after it?',
    options: [
      { t: 'The largest one inside', no: 'Its size does not save it. In the tests on the page, the internal pores shrank to less than about 5 µm.' },
      { t: 'One in the middle of a thick wall', no: 'Its depth does not save it. The gas pushes on the whole part from outside.' },
      { t: 'None: this is what HIP is for', no: 'It closes much, but not everything. And a heat treatment that is hotter than the HIP can open pores again.' },
      { t: 'One that reaches the surface', right: true },
    ],
    why: 'The argon goes into an open pore and pushes from inside as hard as from outside. So machine the rough skin off after the HIP, and do the CT after the last hot step.',
  },
  {
    id: 'm-fiftieth', kind: 'guess', page: 'cost', at: 'quantity-and-the-learning-curve', level: 2,
    ask: 'A shop learns at a rate of 85%. The first set of motor hardware takes 100 hours. How long does the 50th take?',
    from: 0, to: 100, unit: 'h', answer: 40, within: 8,
    why: 'The 85% belongs to each doubling of the quantity, and from 1 to 50 there are more than five of them. Only the labour learns. The material costs the same for every set.',
  },
  {
    id: 'm-pocket-corner', kind: 'one', page: 'cost', at: 'design-for-machining', level: 1,
    ask: 'The corners of a pocket have exactly the radius of a stock cutter. The shop asks for a little more. Why?',
    options: [
      { t: 'The cutter could not get down to the floor', no: 'It could. How deep it gets depends on its length, not on the corner.' },
      { t: 'The cutter then goes round and does not stop', right: true },
      { t: 'The shop could then leave out the finishing', no: 'The walls still need it. But the finishing pass runs more quietly in a wider corner.' },
      { t: 'The part would crack in the sharper corner', no: 'A larger radius is good for the stress too, but that is your worry. The shop thinks of its cutter.' },
    ],
    why: 'With the same radius, the cutter stops in the corner with much of its edge in the metal, and there it chatters first. With a slightly larger radius it runs along an arc.',
  },
  {
    id: 'm-next-morning', kind: 'one', page: 'weld', at: 'hydrogen-cracking-and-preheat', level: 1,
    ask: 'You inspect a weld in high-strength steel when it is cold, and it is clean. The next morning there is a crack beside it. What is the usual cause?',
    options: [
      { t: 'Hydrogen in the hard zone beside the weld', right: true },
      { t: 'A crack in the centre when the weld froze', no: 'That one runs along the middle of the weld, and it was there before the weld was cold.' },
      { t: 'Fatigue from the cooling during the night', no: 'One slow cooling is not fatigue. The crack needs no cycles, only time.' },
      { t: 'A crack that the inspector did not see', no: 'Do not blame the inspector yet. This kind of crack often comes hours after the welding.' },
    ],
    why: 'Hydrogen from moisture moves to the hard, stressed metal beside the weld and cracks it when it is colder than about 150 °C. Preheat and dry consumables prevent it. The drawing also says how long the inspection must wait.',
  },
  {
    id: 'm-weld-at-flange', kind: 'one', page: 'weld', at: 'fatigue-of-welded-joints', level: 3,
    ask: 'A girth weld sits directly at a flange. After a few thousand pressure cycles, a fatigue crack starts at its root. Which change helps most?',
    options: [
      { t: 'A stronger steel, with the same wall and the same weld', no: 'The small flaws and the notch at the weld stay, so the welded joint does not get stronger with the steel.' },
      { t: 'The same pressure range, with a lower mean pressure', no: 'The residual stress at the weld is already near yield. It hardly notices the mean of the load.' },
      { t: 'A longer neck, which moves the weld away from the flange', right: true },
      { t: 'A ground and peened weld toe, for the same position', no: 'This is good against cracks from the toe. A crack from the root does not notice it.' },
    ],
    why: 'Only the stress range and the detail count, and near the flange the wall also bends. In the example of the page, a weld 60 mm away with an inspected root lasts 124 times as long. On the drawing, this is one dimension.',
  },
  {
    id: 'm-almen-strip', kind: 'one', page: 'residual', at: 'shot-peening-intensity-and-coverage', level: 2,
    ask: 'Under the shot stream, the Almen strip is saturated after 8 s. The part is harder than the strip. Is it fully peened after 8 s too?',
    options: [
      { t: 'Yes: saturated means that the surface is full of dents', no: 'That is coverage. Saturation is about the bow of the strip, not about the surface of the part.' },
      { t: 'Yes: a harder part needs less time than the strip', no: 'It gets smaller dents. For this reason it needs more of them, and more time.' },
      { t: 'No: first the strip must get to a coverage of 200%', no: '200% is twice the time to full coverage of the part. The strip says nothing about it.' },
      { t: 'Probably not: a harder part takes longer to cover', right: true },
    ],
    why: 'The strip measures how hard the shot hits. If the dents cover the part, only a look at the part can tell. So the drawing gives two numbers, the intensity and the coverage.',
  },
  {
    id: 'm-compression', kind: 'many', page: 'residual', at: 'where-it-comes-from', level: 2,
    ask: 'Which of these leave the surface in compression, which is good against fatigue cracks?',
    options: [
      { t: 'Shot peening', right: true },
      { t: 'Fast grinding with little coolant', no: 'The heat leaves tension, with a softened layer below. The finish and the size look as good as ever.' },
      { t: 'Rolling a thread', right: true },
      { t: 'Welding', no: 'The weld shrinks and the cold plate holds it. Along the weld, the tension is near yield.' },
      { t: 'Quenching thick aluminium', right: true },
    ],
    why: 'A surface that is stretched by force, or that cools first, ends in compression. The tension is then inside the part. This is why thick quenched aluminium moves when you machine it.',
  },
  {
    id: 'm-blind-spots', kind: 'match', page: 'ndt', at: 'every-method-has-a-blind-orientation', level: 1,
    ask: 'Every inspection method has flaws that it cannot see. Which belongs to which?',
    pairs: [
      ['Radiography', 'A thin flaw across the beam'],
      ['Ultrasonic', 'A flaw along the beam'],
      ['Penetrant', 'A crack that is smeared shut'],
      ['Magnetic particle', 'A crack along the field'],
    ],
    extra: ['Nothing, if the inspector is good'],
    why: 'Radiography sees a change of thickness, and ultrasonic sees a reflection, so each one is blind where the other sees well. This is why case welds get both. Choose the method for the flaw that the process makes.',
  },
  {
    id: 'm-second-look', kind: 'one', page: 'ndt', at: 'probability-of-detection', level: 3,
    ask: 'An ultrasonic inspection misses one in ten of the flaws of a certain size. You have it repeated by the same procedure. How often do both inspections miss a flaw of this size?',
    options: [
      { t: 'In 1 of 100 cases, because the chances multiply', no: 'Only if the two are independent. But the crack lies in the same direction as yesterday.' },
      { t: 'In more than 1 of 100: they miss for the same reasons', right: true },
      { t: 'In 1 of 20 cases, because two looks halve the risk', no: 'Nothing halves here. Independent inspections would multiply, and these two are not independent.' },
      { t: 'In 1 of 10 cases, because a repeat finds nothing new', no: 'It does find some more, for example what a tired inspector missed. It only helps less than you expect.' },
    ],
    why: 'The direction of the flaw, the access and a tight crack are the same at the second try. A second, different method helps more. And even 90% found means that you must assume such a flaw in every part.',
  },
  {
    id: 'm-before-the-shot', kind: 'order', page: 'ndt', at: 'preparation-access-and-people', level: 2,
    ask: 'A fracture-critical steel fitting is hardened and still needs these four steps. In which order?',
    ends: ['First', 'Last'],
    items: ['Finish machining', 'Etching', 'Penetrant inspection', 'Shot peening'],
    why: 'Machining and peening both smear metal over a crack. The etch opens the crack again, the penetrant finds it, and only then may the shot close the surface.',
  },
  {
    id: 'm-worst-flaw', kind: 'spot', page: 'primer-flaws', at: 'an-unbond-at-the-end-of-the-bond-is-the-worst', level: 1,
    ask: 'The radiographs of a loaded motor show a small flaw. In which of these places is it worst?',
    art: 'motor', alt: 'A solid motor in section, the front on the left: case, insulation, a grain with a bore, and a nozzle.',
    spots: [
      { x: 35, y: 65, name: 'inside the grain, half way to the case', no: 'A small void here adds a little burning surface when the flame gets to it. The page calls it the knot hole in the log.' },
      { x: 48, y: 27.8, name: 'at the bond, in the middle of the cylinder', no: 'Here the flaw is closed. The gas cannot get into it before the grain is burned through.' },
      { x: 62.7, y: 28.8, name: 'at the bond, at the end of the grain', right: true },
    ],
    why: 'An opening at the end of the bond lets the gas in from the start. The grain then burns from both sides, and the insulation behind it sees the gas for the whole burn. This is why the limits for flaws are set by place.',
  },
  {
    id: 'm-no-flaw-at-all', kind: 'one', page: 'primer-flaws', at: 'why-this-matters', level: 2,
    ask: 'Somebody wants to write into the specification: reject every loaded motor whose radiographs show any flaw at all. What is wrong with this?',
    options: [
      { t: 'Nothing: with a motor, nobody can be too careful', no: 'You can. A limit that is too strict costs good motors, and it makes none of the others better.' },
      { t: 'It is not strict enough: radiographs miss some flaws', no: 'They do. But a stricter limit does not find what the inspection cannot see.' },
      { t: 'It scraps good motors: some flaws make no difference', right: true },
      { t: 'It must say how many flaws are permitted in all', no: 'The number says little. It counts where a flaw is, and what it does there.' },
    ],
    why: 'A small void deep in the grain does nothing, and the same void beside the bore can crack the grain. So the limits go by place and by effect, and they must be written before the first motor is there to be judged.',
  },
  {
    id: 'm-one-cubic-cm', kind: 'guess', page: 'leak', at: 'leak-rate-units', level: 1,
    ask: 'A joint leaks 10<sup>−6</sup> mbar·L/s. How long does it take until 1 cm³ of gas, at 1 bar, is lost?',
    from: 0.1, to: 1000, log: true, unit: 'days', answer: 12, by: 2.5,
    why: '1 mbar·L/s is 1 cm³ of gas at 1 bar in each second, and a million seconds are 12 days. Every seal leaks at some rate. So a requirement is a number with its gas and its pressure, and not “no leaks”.',
  },
  {
    id: 'm-finest-leak', kind: 'order', page: 'leak', at: 'the-methods', level: 1,
    ask: 'Four leak tests. Sort them by the smallest leak that they can show.',
    ends: ['Only large leaks', 'The smallest leaks'],
    items: ['Bubbles in a water bath', 'A helium sniffer along the joint', 'Helium collected under a hood', 'Helium into a vacuum'],
    why: 'From bubbles to vacuum there are five powers of ten or more. The sniffer finds the place, but it does not measure the total. The hood measures the total, but not the place.',
  },
  {
    id: 'm-dry-later', kind: 'one', page: 'leak', at: 'leak-testing-motor-hardware', level: 3,
    ask: 'A case comes out of its hydrostatic proof test and passes the gas leak check on the same day. A month later, the same check finds a leak in a weld. What do you suspect first?',
    options: [
      { t: 'The pressure of the first check was too low', no: 'The same check with the same pressure finds it now. Something else has changed.' },
      { t: 'The proof test has opened the weld a little', no: 'The first check came after the proof test, so it would have found this too.' },
      { t: 'The gas of the first check was the wrong one', no: 'It is the same check, with the same gas. The case is what has changed.' },
      { t: 'Water of the proof test had closed the path', right: true },
    ],
    why: 'Water stays in a path of some micrometres and holds the test gas back. The case has dried since then. Dry it by a validated method before the gas check, and record the time between the two tests.',
  },
  {
    id: 'm-annealed-bar', kind: 'one', page: 'certs', at: 'the-material-certificate-is-not-the-part-certificate', level: 2,
    ask: 'The bar for a hardened steel case comes with a 3.1 certificate: right heat number, all results in the limits. Does it prove the strength in your stress report?',
    options: [
      { t: 'Yes: a 3.1 certificate has results of this very batch', no: 'It has, but for the condition in which the bar was delivered.' },
      { t: 'No: the bar was tested soft, before it was hardened', right: true },
      { t: 'Yes: the heat number connects the bar with the case', no: 'It proves which metal you have, but not what the furnace did with it.' },
      { t: 'No: a pressure part always needs a 3.2 certificate', no: 'Usually 3.1 is enough. Not a better certificate is missing here, but another one.' },
    ],
    why: 'The strength comes later, from hardening and tempering. The evidence is the heat-treatment certificate, with coupons from the same furnace load, and a hardness test of each part.',
  },
  {
    id: 'm-odd-certificate', kind: 'many', page: 'certs', at: 'suspect-and-counterfeit-material', level: 2,
    ask: 'New material has arrived with its papers. Which of these make you stop?',
    options: [
      { t: 'Two different heats have exactly the same results', right: true },
      { t: 'The yield strength is below the tensile strength', no: 'It must be. The other way round would be the alarm.' },
      { t: 'The hardness does not agree with the strength', right: true },
      { t: 'A copy of the producer’s certificate is attached', no: 'This is how it should be. Without it, the certificate of a distributor is not complete.' },
      { t: 'It cost half as much as from the other suppliers', right: true },
    ],
    why: 'Put it in quarantine and ask. Do not send it back before somebody has investigated it: it can return through another door.',
  },
] };
