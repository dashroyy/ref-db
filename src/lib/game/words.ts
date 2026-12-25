// The technical words of the game, each explained in one or two short sentences. The key is the label as it stands on the
// screen, so that a label brings its own explanation wherever it is shown (src/game/words.ts draws the "?").
import { CALL_SPAN } from './contract.ts';

/** What each part is for. */
export const PARTS: Record<string, string> = {
  motor: 'The loaded motor. Its charge burns from the inside, the case holds the pressure, and the nozzle turns the pressure into thrust.',
  case: 'The pressure vessel: a tube with a dome at each end. It has to hold the peak pressure of the hottest firing with a margin.',
  insulation: 'Rubber between the charge and the case. It chars slowly and keeps the heat of the gas away from the wall.',
  charge: 'The block of propellant. It burns on the surface of the port, the hole through its middle, and the surface moves back towards the case.',
  propellant: 'What the charge is made of, as a set of performance numbers. All of them are invented for this game.',
  throat: 'The narrowest place of the nozzle. Its area sets the pressure in the motor, and an insert protects it from wear.',
  cone: 'The part after the throat, where the gas expands and speeds up. It adds a good part of the thrust.',
  closure: 'The end that carries the nozzle and closes the case. The gas tries to push it off with the pressure on its whole area.',
  bolts: 'What holds the aft closure on the case. If it fails, the closure and the nozzle leave the motor.',
  seal: 'A rubber ring in a groove, squeezed between the closure and the case. It keeps the hot gas in.',
  grid: 'Steel that holds propellant which stands free in the gas: a grid behind it, against which the gas presses it, and a lighter one in front. It burns nothing and only costs a little mass, money and room for the gas.',
  plug: 'It closes the front end. On the stand, the motor pushes through it on the load cell.',
};

const IMPULSE = 'Thrust multiplied by the time that it lasts: the whole push of the motor. Without drag and weight, 1 kN·s makes 100 kg faster by 10 m/s.';
const BEHIND = 'The hottest that the case wall gets under the insulation. It often comes long after the burn, while the heat soaks through.';
const MASS = 'The whole loaded motor as it is drawn: case, insulation, charge, nozzle and closures.';
export const WORDS: Record<string, string> = {
  // the summary
  'Total mass': MASS, 'Mass, as drawn': MASS,
  'Tube, liner, charge': 'The tube, its insulation (the liner) and the charge. The domes, the closures and the nozzle are in the total mass, but not in this number.',
  'Cost of one': 'One motor of the batch, with its share of the tools and of the work that has to be done again. The metal and rubber prices are from this site; the propellant prices and the cost of the work are game values.',
  // how it is made
  'Cost of one motor': 'All that the batch costs, shared by its motors: tools that are paid once, what each motor takes, and what has to be done again. Work, prices of tools and flaw rates are game values.',
  'Working days': 'From the order to the delivery of the last motor. The longest chain of steps sets the date. Every number of days is a game value.',
  'Motors lost': 'The share of a large batch that bursts, burns through or falls short, with the scatter and the hidden flaws of this way of making it. The flaw rates are game values.',
  'Made by': 'The route of the case, how it is inspected, and its proof test. The Make tab changes them.',
  'Smallest flaw found': 'The depth of a flaw that the inspection finds 9 times out of 10. A smaller one is more likely to be missed.',
  'Critical flaw': 'The smallest flaw that bursts the case. An inspection is only worth its money if it finds flaws smaller than this.',
  Impulse: IMPULSE, 'Total impulse': IMPULSE,
  'Specific impulse': 'Impulse for each unit of propellant weight, in seconds. It says how good the propellant and the nozzle are, whatever the size of the motor.',
  'Peak pressure': 'The highest pressure in the chamber during the burn. A warm motor goes higher than a cold one, and the case has to hold that.',
  'Action time': 'How long the pressure stays above a tenth of its peak. A warm charge burns faster, so a hot motor is done sooner and pushes harder.',
  'Burn time': 'From a tenth of the peak on the way up to the point where the flame reaches the case. On a test record that point is found with two tangents where the pressure begins to fall. What burns after that are slivers.',
  'Burn, action and total time': 'Three times of one firing: until the flame reaches the case, until the pressure is down to a tenth of its peak, and until all of the gas has left.',
  // the whole motor
  'Largest diameter': 'Over the widest part. With a bolted closure that is the flange, which is wider than the case.',
  'Overall length': 'From the front plug to the exit of the nozzle.',
  'Propellant share': 'Propellant ÷ total mass, also called the mass fraction. The rest is dead weight. Large motors reach more than small ones.',
  'Weakest part': 'The part that fails first when the pressure rises, and the pressure that it takes.',
  'Case diameter': 'Outside diameter of the tube. A new diameter scales the wall, the insulation, the port and the bolts with it.',
  // the case
  Wall: 'Thickness of the tube. The burst pressure grows in step with it, and so does the weight.',
  'Dome depth ÷ radius': '1 is a half sphere, and 0.5 is the usual 2:1 ellipse. A dome flatter than that is weaker than the tube.',
  'Dome wall ÷ tube wall': 'At 1 the domes are as thick as the tube. Thicker domes are stronger where they meet the tube and the closure, and heavier.',
  'Strength round the case': 'What the wound wall carries round the tube, with the resin and the winding directions counted. The fibre alone is far stronger.',
  'Ultimate strength': 'The stress at which the metal breaks in a tensile test.',
  'Joint efficiency': 'The strength of the weld seam as a share of the metal beside it. 1 is a case without a weld.',
  'Hoop stress at peak': 'Stress round the case at the peak pressure, about pressure × radius ÷ wall. It is twice the stress along the tube.',
  'Hoop stress, MPa': 'Stress round the case at this moment, about pressure × radius ÷ wall. It is twice the stress along the tube.',
  'Tube bursts at': 'The pressure that would tear the tube open, from the Lamé equation and the ultimate strength.',
  'Domes burst at': 'The pressure that would tear a dome at its crown. The domes are as strong as the tube unless they are flatter than half their radius.',
  'Case tube': 'The straight tube only, without the domes and the closures.',
  // the insulation
  Thickness: 'Insulation on the tube, under the charge. Heat needs about four times as long to cross twice the thickness.',
  'Thickness at the ends': 'Insulation at the front dome and at the nozzle end, beyond the charge. The gas reaches it from ignition, so it has to be thicker than on the tube.',
  'Where it is thick': 'The case needs the thickest insulation where the flame reaches it first: beside gaps, burning ends and grooves, and behind the shape with the thinner web. Elsewhere it can be thin.',
  'Thickness where the flame is early': 'Insulation beside gaps, burning ends and grooves, and behind the shape with the thinner web. The other thickness is for the rest of the case.',
  'Case where the flame is early': 'The hottest that the case gets under the thicker insulation, where the flame comes long before the end. The best split makes it as hot as the case behind the thin part.',
  'Hot case: strength ÷ pressure': 'What the case still holds at its temperature ÷ the pressure on it, at the worst moment of the burn. Below 1 it burns through. How a metal ends above the site’s curves is a game value.',
  'Charred, 20 °C firing': 'How deep the rubber got hot enough to turn into char. What is left has to keep the case cool.',
  'Peak behind it': BEHIND, 'Case behind insulation': BEHIND,
  Case: 'The hottest that the case gets behind the insulation, against the limit for its material.',
  'Case good to': 'The limit used here for this case. Above it the metal, or the resin of a wound case, loses too much strength.',
  // the charge
  'How it is held': 'What joins the charge to the case. Most charges are cast straight into the case and bonded to its wall. One that is made beside the case is put in later: loose in a sleeve, or potted. It decides how much propellant fits, what the wall feels in the burn, and which jobs in the shop can go on side by side.',
  Sleeve: 'The thin shell that a loose charge comes in. It keeps the outside of the charge from burning, and it takes room from the propellant.',
  'Gap round the sleeve': 'Room to slide the charge in, on the radius. Warm gas stands in it from ignition, so the insulation begins to heat before the flame gets there.',
  Filler: 'The soft layer that closes the ring round a potted charge. In the heat it counts for half its thickness of insulation: a game value.',
  Port: 'The hole through the charge. Its shape sets how the burning surface changes, and with it the thrust over time.',
  'Star points': 'Each point adds burning surface at the start. The points then burn away while the bore grows, and the two can balance.',
  'Tip diameter': 'Across the outer ends of the star. The propellant between them and the case is the web: when it has burned the flame is at the case, and only the slivers are left.',
  'Valley diameter': 'Across the inner ends of the star, where the propellant comes closest to the axis.',
  Bore: 'Diameter of the round hole through the charge.',
  Slots: 'Number of slots cut from the core towards the case. Each one adds burning surface at the start.',
  'Core diameter': 'The round hole in the middle, from which the slots start.',
  'Slot tip diameter': 'Across the outer ends of the slots. The propellant between them and the case is the web: when it has burned the flame is at the case, and only the slivers are left.',
  'Slot width': 'A wider slot gives the gas more room and holds less propellant.',
  'Charge length': 'Length of the propellant, with the gaps between its segments. The case gets longer with it.',
  Segments: 'Pieces that the charge is cast in. At the gaps between them the hot gas touches the insulation from the start.',
  'Burning ends of each': 'How many ends of each segment may burn. They eat the segment shorter while the bore grows, which can keep the burning surface level.',
  'Each segment': 'Length of one piece of the charge.',
  'Port shape': 'The shape of the hole through the charge. The flame moves away from it at the same speed everywhere, so the shape sets how the burning surface changes.',
  'Points of the star': 'Sharp points hold the most propellant. Wide points with round corners give the gas more room, and keep the burning surface more level.',
  'Width of a point ÷ pitch': 'How much of the way round one point takes, against the distance to the next. At 0 the point is sharp.',
  'Corner radius of the points': 'Rounds the two corners of a wide point. A charge cracks first at a sharp corner. It gets smaller by itself where a point has no room for it.',
  'Bore around the rod': 'The hole through the outer charge, in which the rod stands. The gas flows through the gap between the two.',
  'Rod diameter': 'The rod in the middle burns from the outside in, and the charge round it from the inside out. What one loses in surface the other gains, so the thrust stays level.',
  Sticks: 'Number of sticks in the case, side by side. Each one burns on its outside and in its bore, so many thin ones burn out fast and give a high thrust.',
  'Stick diameter': 'Across one stick. Together the sticks have to fit into the case with room for the gas between them.',
  'Bore of a stick': 'The hole through each stick. It grows while the outside shrinks, so the burning surface stays the same until the stick is gone.',
  Arms: 'How often the drawn shape is repeated round the axis.',
  'Corner radius': 'Rounds the corners of the shape that you have drawn. A corner that has no room for it gets a smaller one.',
  'Port at the nozzle end': 'A second shape near the nozzle, where all the gas comes together. It gives the thrust two levels, or makes room for the gas. The charge is then one piece.',
  'Share of the length, nozzle end': 'How much of the charge has the second shape. A longer part makes a stronger start, and bares more of the case early.',
  Grooves: 'Rings cut into a round bore. Their two faces burn as well, so the thrust starts higher. Behind each one the flame is at the case early.',
  'Groove width': 'Along the motor. A wide groove holds less propellant. The faces burn away from each other, so the width hardly changes the thrust.',
  'Groove diameter': 'Across the bottom of the groove. A deep one adds more burning surface, and the flame reaches the case behind it sooner.',
  Core: 'The tool that leaves the port in the charge. With draught it is a little thicker at the nozzle end.',
  'Draught at the nozzle end': 'How much further out the port is at the nozzle end than at the front, on each side. The charge there is thinner, so it burns out first.',
  Web: 'The thickness that burns: the shortest way of the flame from the port to the case, or to the middle of a segment if both of its ends burn.',
  'Burning area, max ÷ min': 'How much the burning surface changes during the burn. Close to 1 the pressure stays level, and the case is used well all the time.',
  'Port ÷ throat area': 'A port that is small for its throat makes the gas fast, and fast gas makes the charge burn faster near the nozzle. A usual first screen asks for 2 or more.',
  // the propellant
  'Burn rate at 7 MPa': 'How fast the burning surface moves back, at 7 MPa and 20 °C.',
  'Pressure exponent': 'The n in rate = a · pⁿ: how closely the burn rate follows the pressure. With a high n every small fault makes the pressure jump.',
  Density: 'With a denser propellant more mass fits in the same case.',
  'Characteristic velocity c*': 'Pressure × throat area ÷ mass flow. It says how much pressure each kilogram of gas makes, and it belongs to the propellant, not to the nozzle.',
  'Delivered c* and stay time': 'What the gas gives of the c* in the table, and how long it stays in the chamber. In a small chamber some of it leaves before all in it has burned. The size of that loss is a game value.',
  'c* efficiency': 'Delivered c* ÷ the c* of the table. Below 1 some of the gas has left before all in it had burned. The size of that loss is a game value.',
  'L* and margin against puffing': 'L* is the free volume of the chamber ÷ the area of the throat. With too little of it, at a low pressure, a motor can go out and light again in puffs. Below a margin of 1 it would.',
  'Flame temperature': 'Temperature of the gas in the chamber, in kelvin (°C + 273). Here it sets the heating of the insulation and the nozzle. In a real propellant c* would change with it.',
  'Ratio of specific heats': 'The γ of the gas. With the area ratio it sets how far the gas cools and speeds up in the nozzle.',
  'Hot peak ÷ cold peak': 'Peak pressure of a motor fired at +60 °C ÷ the peak at −40 °C.',
  // the nozzle
  'Throat diameter': 'All the gas has to leave through this hole. A smaller one raises the pressure, and by more than its area shrinks.',
  'After the burn': 'Throat diameter at the end. Hot gas and particles wear it, so the pressure falls a little during the burn.',
  'Metal behind the throat': 'The hottest that the metal gets that holds the throat insert. The insert is hot at once; the metal behind it follows after the burn.',
  'Wear, graphite is 1': 'How fast this insert wears against bulk graphite in the same gas. The gas of some propellants wears every insert faster, and that is a game value.',
  Insert: 'The ring at the throat. It meets the hottest and fastest gas, and should keep its shape.',
  'Exit diameter': 'Inner diameter at the end of the cone. With the throat it sets the area ratio.',
  'Half-angle': 'Angle between the wall of the cone and the axis; 15° is usual. In a narrow cone less gas leaves sideways, but it is longer and heavier.',
  'Area ratio': 'Exit area ÷ throat area. A larger one expands the gas further. Near the ground too much of it costs thrust.',
  'Exit Mach number': 'Speed of the gas at the exit ÷ the speed of sound in that gas.',
  'Throat to exit': 'Length of the cone along the axis.',
  'Number of nozzles': 'Several small nozzles have short cones, so the motor is shorter. They have more wall for the same gas, and small throats wear faster.',
  Shape: 'A straight cone lets some gas leave sideways. A contoured one opens fast and then turns the gas back to the axis, so it can be shorter for the same thrust.',
  'Length ÷ straight 15° cone': 'Length of the contoured cone against a straight one with a half-angle of 15° and the same exit. A short one turns the gas harder and loses a little more.',
  'Place of the nozzle': 'Behind the case, partly inside it, or at the end of a blast tube. Inside, the motor is shorter, but hot gas is on both sides of the nozzle.',
  'Nozzle inside the case ÷ diameter': 'How far the throat moves into the case. The motor gets shorter by it, and a little of the thrust is lost.',
  'Tube length ÷ diameter': 'Length of the blast tube against the case diameter. Something else can stand round it, but the tube adds mass, and its wall is hot from ignition.',
  'Tube area ÷ throat area': 'A wide tube keeps the gas slow, so little pressure is lost. A narrow one leaves more room round it.',
  'Exit ÷ outside pressure': 'Pressure of the jet at the exit ÷ that of the air outside. 1 is a perfect match. Below about 0.4 the jet comes off the wall of the cone, and the rest of the cone does nothing. That happens in the tail of nearly every firing.',
  'Jet off the wall': 'At a low pressure the air outside pushes in behind the jet, which then leaves the wall of the cone (separation). The cone beyond that place gives no thrust.',
  'Combustion not finished': 'Some of the gas leaves before all in it has burned. The longer it stays in the chamber, the less is lost. The size of this loss is a game value.',
  'Standard specific impulse': 'The specific impulse worked out for one agreed case, so that motors and propellants can be compared: 6.9 MPa in the chamber, a cone that fits the air at sea level, and a half-angle of 0°.',
  // the closures
  'Held by': 'A bolted flange is heavier than a thread, and usually wider. A thread needs a thick ring round it, and cutting it costs more money and days on a wide case. Those prices and days are game values.',
  Class: 'Strength class of the bolts. The first number × 100 is about the tensile strength in MPa: 8.8, 10.9 and 12.9 give 800, 1040 and 1220 MPa.',
  'Seal diameter': 'The bore that the O-ring seals. The pressure pushes on the closure over this whole area.',
  'Thread length': 'Length of the thread, as drawn. Half of it is counted to carry the load in shear.',
  Joint: 'What holds the aft closure on the case: bolts through a flange, a thread, or a row of pins.',
  Pins: 'Number of pins round the case. More of them share the load, but each one needs a hole, and the metal between two holes must not tear.',
  'Pin diameter': 'A thick pin holds more in shear, but its hole takes more out of the ring and the closure.',
  'Pinned joint': 'The pressure at which the first part of the joint goes: the pins in shear, a hole that is crushed, or the ring between two holes.',
  'Closure blows off at': 'The pressure that breaks the bolts, or shears the thread, or opens the ring round the thread. Bending of the flange, prying and preload are left out.',
  Section: 'Thickness of the ring.',
  'Usual range': 'Typical temperatures for this rubber in a seal that does not move. A seal that is too cold gets stiff and can leak.',
  // comparing
  'Impulse ÷ mass': 'Impulse for each kilogram of the whole motor: a good single number to compare motors of different size.',
  'Mean thrust': 'The average while the pressure is above a tenth of its peak.',
  'Burst ÷ maximum expected': 'How many times the maximum expected pressure the motor can take. That is the peak of the hottest firing, with a little more because no two motors are the same.',
  'Burst factor': 'Burst pressure ÷ maximum expected pressure.',
  // the special demands of an order
  'Length of the motor': 'From the front plug to the exit of the nozzle, with everything between. The motor has to fit into a place that is already there.',
  'Particles in the exhaust': 'The share of the exhaust that is solid particles. They make the smoke, and they wear the nozzle.',
  'Action time, at least': 'The time while the pressure is above a tenth of its peak, at 20 °C. The customer wants a long push.',
  'Action time, at most': 'The time while the pressure is above a tenth of its peak, at 20 °C. The customer wants a short, hard push.',
  'Growth of the throat': 'How much larger the area of the throat is after the firing. The insert, the gas, the pressure and the time set it.',
  'Outside of the case': 'The hottest that the outer surface gets, often long after the burn. Something that cannot take the heat is close to it.',
  'Peak thrust': 'The highest push at any moment, in the hottest firing. The structure that holds the motor has to take it.',
  'Boost ÷ sustain thrust': 'Mean thrust while the first quarter of the impulse is made ÷ mean thrust from 40 to 90% of it, at 20 °C. Two shapes in one charge make two levels.',
  'Evenness of the sustain': 'Largest ÷ smallest thrust while the motor makes 40 to 90% of its impulse, at 20 °C. 1 is a perfectly level push.',
  'Slim tail behind the case': 'Something has to fit round the back of the motor. A blast tube sets the nozzle that far behind the case, and is much thinner than the case.',
  // the range
  // the order, the call and the score
  'Your call': `What you expect from the first motor: peak pressure, action time and impulse. Each of the three numbers has 100 points when it is exact, and none when it is ${Math.round(100 * CALL_SPAN)}% off. It is 10% of the score, and only the first firing of an order counts.`,
  Rival: 'Another maker with a sound design for the same order. A line that is as good as the rival has 50 points, and a better one has up to 100.',
  Points: 'From 0 to 100 for each line. The customer has said how much each line counts, and the weighted points make the total.',
  Cost: 'The bill of the batch divided by its motors: material, tools, work, checks, and what the shop has to make again. The prices of work and propellant are game values.',
  Days: 'Working days until the whole batch is ready. The longest chain of steps sets it, from the material to the last test. All of them are game values.',
  Reliability: 'How many motors this plan is likely to lose, worked out from the flaws that its checks and tests let through. 1 in 100 means one motor in a hundred.',
  'Acceptance firing': 'The first motor of the batch, fired at a temperature that the customer has set. It shows what the design does, and it takes your call.',
  Conditioning: 'The motor is kept at one temperature until it is the same right through, and is then fired. A warm charge burns faster.',
  'Cracks in the charge': 'Both faces of a crack burn too. More burning surface means a higher pressure.',
  'Flaw in the case': 'Depth of a long flaw in the weld seam. The wall that is left under it carries the whole load.',
  'Graphite wear, 7 MPa': 'How fast the radius of a graphite throat grows at 7 MPa. The other inserts follow from it.',
  'Erosive burning': 'Fast gas along the port strips more heat into the charge, which then burns faster near the nozzle. 1 is the usual strength, and 0 leaves it out.',
  'Humidity of the air': 'Part of the exhaust can take up water, and makes a thicker white trail in humid air.',
};
/** The explanation of a label, if there is one. A goal such as "Web ≥ 30 mm" is explained by its first words, and a size of the port at the nozzle end as the same size of any port. */
export const wordFor = (label: string): string | undefined => { const k = Object.hasOwn(WORDS, label) ? label : label.replace(/, nozzle end$| (?=[≤≥\d]).*$/, ''); return Object.hasOwn(WORDS, k) ? WORDS[k] : undefined; };

/** A true minus sign for every hyphen that stands before a number and not inside a word: "-40" and "25 to -5", but "Thin-wall" and "Ti-6Al-4V" stay. */
export const minus = (s: string) => s.replace(/(^|[\s(=×÷→≈~£])-(?=[\d.])/g, '$1−');

/** A formula in plain text, cut into pieces: C_F and r_o have a subscript, p^0.35 and x^(1/(1−n)) a power. */
export interface Piece { t: string; as?: 'sub' | 'sup' }
export function pieces(s: string): Piece[] {
  const out: Piece[] = [], re = /(?<=[\p{L}*])_([A-Za-z0-9]+)|\^(?:\(((?:[^()]|\([^()]*\))*)\)|([−-]?\d+(?:\.\d+)?|[A-Za-z]))/gu; let at = 0;
  for (const m of s.matchAll(re)) { if (m.index > at) out.push({ t: s.slice(at, m.index) }); out.push(m[1] ? { t: m[1], as: 'sub' } : { t: m[2] ?? m[3], as: 'sup' }); at = m.index + m[0].length; }
  if (at < s.length) out.push({ t: s.slice(at) }); return out;
}
