// The campaign: nine orders written by hand. Eight of them follow the phases of the site, from Select to Release, and each turns on one decision of its phase. The last one needs all of them.
// Here is only what each of them is: the order, the first draft on the bench, the motor of the chief engineer, and the pages to read. How a batch is judged against its decision, the words
// of the debrief and the progress are in campaign.ts. Customers and orders are invented.
//
//   MISSIONS          all nine, in the order in which they are best played. None is locked
//   missionOf(code)   the mission of a code such as c-3, or null. missionAt(seed): the same by the seed of the order, for whoever knows only that
//   SPECIALS          contracts that are written by hand as well, and are no part of the campaign: specialOf(code) for a code such as x-1, specialAt(seed)
//
// The orders are at level 0 like the demonstration: they do not come out of the generator, and its version does not change them. Each has a seed of its own, for the luck of its batch. The seeds
// are far from the small numbers, and chosen: the first draft of missions 3, 6 and 8 comes back, and the chief engineer loses no motor. The numbers of the rivals are those of bidOf. Tests hold all of this.

import { readDesign, type Extra, type Order, type Weights } from './contract.ts';
import type { MotorDesign } from './motor.ts';
import type { BriefKey, CustomerKey } from './orders.ts';

/** What each phase of the campaign is about, by its name on the board: the phases of a motor project as the website around this game teaches them. The name alone said nothing to somebody new. */
export const PHASE_SAYS: Record<string, string> = { Select: 'choose the materials', Design: 'design the motor: propellant, charge, nozzle', Size: 'size the structure: the case and what it has to hold', Join: 'joints and seals: what holds the closure on', Verify: 'prove that it survives, on the coldest and on the hottest day', Detail: 'tolerances: no two motors are the same', Make: 'produce and inspect', Release: 'the checks and papers that release a motor', Finale: 'all of them together' };
/** All of them in one sentence, for Guide. */
export const PHASES_SAY = `The campaign follows the phases of a motor project, as the website around this game teaches them: ${Object.entries(PHASE_SAYS).filter(([k]) => k !== 'Finale').map(([k, v]) => `${k} (${v.split(':')[0]})`).join(', ')}. Each contract turns on one decision of its phase, and the last one needs them all.`;
/** A page of the site, by its address and its title, and the section of it that explains this decision, by its heading. */
export interface Page { slug: string; title: string; part: string }
/** The anchor that the site gives to a heading. */
export const anchorOf = (part: string) => part.toLowerCase().replace(/[^a-z0-9 _-]/g, '').replace(/ /g, '-');
/** A number stays on one line with its unit, and with the sign in front of it. */
export const bound = (t: string) => t.replace(/(\d) (?=(?:mm|s|m|kg|kN|MPa|°C|days)(?![a-z]))/g, '$1\u00a0').replace(/([≥≤<]) (?=[\d£])/g, '$1\u00a0');
/** `phase`: the key of the phase in zones.mjs, or '' for the last one. `bench`: what the player is told about the first draft. `draft`: what a hurried engineer would send in. `chief`: a sound answer, but not the best there is. */
export interface Mission { n: number; code: string; phase: string; name: string; order: Order; bench: string; draft: MotorDesign; chief: MotorDesign; before: Page[]; after: Page[] }

/** What most of these motors have in common. What is written for one goes over it. readDesign adds the rest, and takes only what a player can choose as well. */
const USUAL = { caseMat: 'd6ac', propellant: 'a', insul: 'epdm', insert: 'graphite', coneMat: 'cphen', closureMat: 'al', joint: 'thread', make: {}, segments: 1, ends: 0 };
const motor = (v: object): MotorDesign => readDesign({ ...USUAL, ...v })!;
const star = (points: number, tipD: number, valleyD: number) => ({ kind: 'star', points, tipD, valleyD }), slots = (n: number, coreD: number, slotW: number, slotD: number) => ({ kind: 'slots', slots: n, coreD, slotW, slotD }), bore = (d: number) => ({ kind: 'circular', d });
const w = (mass: number, cost: number, days: number, reliability: number): Weights => ({ mass, cost, days, reliability });
const page = (slug: string, title: string, part: string): Page => ({ slug, title, part });

/** An order as it is written below. `bid`: what the rival offers with its motor: kg, £, days and the share of motors lost. */
interface Written {
  phase: string; name: string; seed: number; customer: CustomerKey; brief: BriefKey; title: string; text: string[]; od: number; qty: number; from: [tCold: number, tHot: number]; impulse: number; burstFactor: number; tCase: number; extra?: Partial<Record<Extra['key'], number>>; weights: Weights;
  bid: [mass: number, cost: number, days: number, lost: number]; rival: object; draft: object; chief: object; bench: string; before: Page[]; after: Page[];
}
const WRITTEN: Written[] = [
  { phase: 'select', name: 'Select', seed: 1001, customer: 'tessaly', brief: 'lightweight', title: 'Boost stage, crew at the rail',
    text: ['Every kilogram you leave out of this boost stage is one more for the instruments, so we look at the mass first.', 'Our crew works beside the loaded motor, and for that the safety office asks for a burst factor of 2.25 instead of 1.5.', 'The rocket drops this stage after 1.6 s, so the motor has to be out by then, and between the fins and the stage above there is room for 1,150 mm.', 'Nothing of ours touches the case, so for our part it may reach 250 °C.', 'We need 12 motors of 180 mm, for any day from −20 to +50 °C.'],
    od: 180, qty: 12, from: [-20, 50], impulse: 50e3, burstFactor: 2.25, tCase: 250, extra: { length: 1150, burnMax: 1.6 }, weights: w(60, 10, 10, 20),
    bid: [32.38, 15036, 106.3, 0.0096], rival: { caseOd: 180, caseMat: 'glass', make: { charge: 'xray' }, propellant: 'e', wall: 2.7, insul: 'nbr', insulation: 2.3, endInsulation: 6.6, grainLength: 755, port: slots(8, 72, 9, 117), throatD: 55.6, exitD: 165.6, coneMat: 'gphen' },
    bench: 'On the bench is a first draft in D6AC steel, the metal that the shop uses for most of its cases. It meets every line of the order.',
    draft: { caseOd: 180, make: { charge: 'xray' }, propellant: 'e', wall: 2.25, insulation: 0.6, endInsulation: 1.3, grainLength: 700, port: slots(8, 72, 9, 117), throatD: 52.9, exitD: 165.6 },
    chief: { caseOd: 180, caseMat: 'aramid', make: { look: 'ut', charge: 'both' }, propellant: 'e', wall: 2.6, insulation: 1.8, endInsulation: 5.5, grainLength: 735, port: slots(8, 72, 9, 117), throatD: 54.9, exitD: 165.6 },
    before: [page('materials/trade-study', 'Trade study', 'Musts and wants'), page('materials/selection', 'Material selection', 'The idea: a performance index')],
    after: [page('motor/composite-cases', 'Composite cases', 'Temperature, moisture and the resin'), page('materials/selection', 'Material selection', 'Worked example: choosing a case material')] },

  { phase: 'motor', name: 'Design', seed: 1007, customer: 'varrick', brief: 'boost', title: 'Sled motor for brake tests',
    text: ['First a hard shove, and then a steady hand.', 'The sled starts with its brakes on: while the first quarter of the impulse is made the thrust has to be 2.4 times what follows, or it does not break loose.', 'After that we measure at one speed, so the highest thrust may be no more than twice the lowest.', 'The bay under the sled takes a motor of 170 mm and 1,100 mm, and its paint stands 180 °C.', 'We have ten runs, from the end of winter at −30 °C to the middle of summer at +50 °C, and nobody stands near them, so the usual burst factor of 1.5 will do.'],
    od: 170, qty: 10, from: [-30, 50], impulse: 42e3, burstFactor: 1.5, tCase: 180, extra: { boost: 2.4, sustain: 2, length: 1100 }, weights: w(30, 25, 20, 25),
    bid: [33.23, 13352, 86.5, 0.018], rival: { caseOd: 170, make: { look: 'ut', charge: 'both' }, wall: 0.8, insulation: 7.9, endInsulation: 7.7, grainLength: 785, port: bore(49), rear: { share: 0.3, port: slots(10, 49, 12, 133) }, throatD: 35.8, exitD: 86, joint: 'flange', bolts: { n: 19, size: 5, cls: '10.9' } },
    bench: 'On the bench is a first draft with the charge of an ordinary sled motor: one star from end to end.',
    draft: { caseOd: 170, make: { look: 'ut', charge: 'xray' }, wall: 1, insulation: 3.8, endInsulation: 6.4, grainLength: 745, port: star(6, 111, 58), throatD: 37.4, exitD: 125.6 },
    chief: { caseOd: 170, make: { look: 'both', charge: 'xray' }, wall: 0.95, insulation: 0.6, hotInsulation: 8.6, endInsulation: 7.9, grainLength: 700, port: bore(49), rear: { share: 0.33, port: slots(10, 49, 13, 139) }, throatD: 33.7, exitD: 79.4 },
    before: [page('motor/propellant-grain', 'Propellant grain', 'Shape sets the thrust curve'), page('verify/static-firing', 'Static firing', 'Boost and sustain')],
    after: [page('motor/propellant-grain', 'Propellant grain', 'Shapes that change along the charge'), page('motor/insulation', 'Insulation & liners', 'One thickness, or two')] },

  { phase: 'size', name: 'Size', seed: 1076, customer: 'quillon', brief: 'shortpulse', title: 'Sled pusher, forty shots',
    text: ['Short and hard: the sled has to be at full speed after 3 s, because there the measuring track begins.', 'We fire forty of these, two a day, and each one that bursts costs us the sled and a month.', 'The last supplier showed us a sound calculation, and we still lost three.', 'Nobody is near the track, so a burst factor of 1.4 is enough, and the clamps take a case of 250 mm and 180 °C.', 'The track lies in the open, from −40 to +60 °C.'],
    od: 250, qty: 40, from: [-40, 60], impulse: 165e3, burstFactor: 1.4, tCase: 180, extra: { burnMax: 3 }, weights: w(15, 20, 20, 45),
    bid: [118.25, 26984, 233.9, 0.0084], rival: { caseOd: 250, make: { look: 'ut', charge: 'both' }, propellant: 'e', wall: 1.9, insulation: 2.4, endInsulation: 4.7, grainLength: 1285, port: star(8, 175, 95), throatD: 85, exitD: 230, closureMat: 'steel' },
    bench: 'On the bench is a first draft. It meets every line of the order, and its seams are X-rayed.',
    draft: { caseOd: 250, make: { charge: 'xray' }, propellant: 'e', wall: 1.85, insulation: 2.2, endInsulation: 4.4, grainLength: 1275, port: star(8, 175, 95), throatD: 85, exitD: 230 },
    chief: { caseOd: 250, make: { look: 'ut', charge: 'xray' }, propellant: 'e', wall: 2.4, insulation: 1.6, endInsulation: 3.7, grainLength: 1280, port: star(8, 175, 95), throatD: 85, exitD: 230 },
    before: [page('motor/case-sizing', 'Case sizing', 'The three pressures'), page('materials/selection', 'Material selection', 'Fracture needs its own index')],
    after: [page('make/ndt', 'NDT', 'Worked example: can NDT clear the D6AC case?'), page('verify/proof-testing', 'Proof testing', 'What a pass says about cracks')] },

  { phase: 'feature', name: 'Join', seed: 1002, customer: 'corrow', brief: 'production', title: 'Gas source for the tunnel, wide case',
    text: ['We count every penny, so we look at the price first.', 'The motor stands in a pit under our blow-down tunnel and fills its tank, and the pit takes a case of 400 mm.', 'Your 200 mm motor has worked for us for years, and we would like the same, only larger.', 'The control room is next door, so the burst factor stays at 1.5, and the lining of the pit takes 180 °C.', 'We need 24, and the pit has no heating: −20 to +50 °C.'],
    od: 400, qty: 24, from: [-20, 50], impulse: 280e3, burstFactor: 1.5, tCase: 180, weights: w(15, 55, 10, 20),
    bid: [213.73, 37742, 188.2, 0.0088], rival: { caseOd: 400, make: { look: 'ut', charge: 'xray' }, wall: 1.8, insul: 'nbr', insulation: 2.9, endInsulation: 7.1, grainLength: 870, port: star(8, 280, 152), throatD: 71.2, exitD: 235, coneMat: 'sphen', joint: 'pins', pins: { n: 8, size: 19 } },
    bench: 'On the bench is the motor of 200 mm, drawn for 400 mm.',
    draft: { caseOd: 400, make: { look: 'ut', charge: 'xray' }, wall: 1.9, insulation: 3.4, endInsulation: 7.2, grainLength: 810, port: star(6, 260, 136), throatD: 62.9, exitD: 200, joint: 'flange', bolts: { n: 24, size: 8, cls: '10.9' } },
    chief: { caseOd: 400, make: { look: 'ut' }, wall: 2, insulation: 8.7, endInsulation: 7.1, grainLength: 775, port: bore(144), segments: 2, ends: 2, throatD: 53.7, exitD: 126, coneMat: 'gphen', joint: 'pins', pins: { n: 8, size: 20 } },
    before: [page('joints/bolted-joints', 'Bolted joints', 'Pressure closures on a motor'), page('motor/closures', 'Case closures', 'The end load')],
    after: [page('motor/closures', 'Case closures', 'Choosing the joint'), page('joints/threads', 'Threads', 'Thread stripping')] },

  { phase: 'verify', name: 'Verify', seed: 1015, customer: 'norrvik', brief: 'coldstore', title: 'Line thrower for the coast stations',
    text: ['Our stores have no heating, and the motor has to work anyway.', 'It carries a rescue line out to a ship, from a hut in January at −54 °C or from a deck in the sun at +71 °C, and nobody can choose the day.', 'The line tears above 16 kN, so the thrust may never be higher.', 'The crew stands close by, so we ask for a burst factor of 1.6 and a case that stays below 170 °C.', 'We need 16 motors of 160 mm, one for each station.'],
    od: 160, qty: 16, from: [-54, 71], impulse: 38e3, burstFactor: 1.6, tCase: 170, extra: { thrust: 16 }, weights: w(30, 20, 15, 35),
    bid: [29.9, 12076, 106.9, 0.0036], rival: { caseOd: 160, make: { look: 'both', proof: 1.1, charge: 'xray' }, propellant: 'd', wall: 0.7, insul: 'nbr', insulation: 6.4, endInsulation: 9.1, grainLength: 850, port: star(6, 104, 54), throatD: 31.6, exitD: 104, joint: 'flange', bolts: { n: 17, size: 5, cls: '10.9' } },
    bench: 'On the bench is a first draft. It was worked out for a mild day at +20 °C, and there it does all that the order asks.',
    draft: { caseOd: 160, make: { look: 'both', charge: 'xray' }, propellant: 'b', wall: 0.75, insulation: 4.4, endInsulation: 7.2, grainLength: 745, port: star(6, 104, 54), throatD: 42.2, exitD: 146 },
    chief: { caseOd: 160, make: { look: 'both', charge: 'xray' }, wall: 0.85, insulation: 5.3, endInsulation: 7.9, grainLength: 815, port: star(6, 104, 54), throatD: 39.1, exitD: 127.8 },
    before: [page('verify/margin-policy', 'Margin policy', 'Load levels'), page('fundamentals/duty-cycle', 'Duty cycle & environment', 'Temperature')],
    after: [page('motor/propellant', 'Propellant properties', 'Temperature: why the hot day sets MEOP'), page('verify/margin-policy', 'Margin policy', 'Pairing: the most common finding')] },

  { phase: 'detail', name: 'Detail', seed: 1016, customer: 'brannock', brief: 'longburn', title: 'Turbine drive for the cold chamber',
    text: ['We would like a long, even push, and no surprises.', 'The motor drives a test turbine in our cold chamber, between −30 and −20 °C: the turbine needs 10 s to settle, and a run counts only if the motor gives its full 75 kN·s.', 'Two people carry each motor in by hand, so a light one is worth a lot to us.', 'The stand takes 200 mm and 1,300 mm, and its rubber clamps take 160 °C.', 'We need 40, enough for a winter of runs, with the usual burst factor of 1.5.'],
    od: 200, qty: 40, from: [-30, -20], impulse: 75e3, burstFactor: 1.5, tCase: 160, extra: { burnMin: 10, length: 1300 }, weights: w(35, 10, 10, 45),
    bid: [51.52, 13735, 169.2, 0.012], rival: { make: { look: 'both' }, propellant: 'd', wall: 0.85, insulation: 8.9, endInsulation: 6.8, grainLength: 920, port: bore(72), segments: 2, ends: 2, throatD: 28.1, exitD: 97.9, coneMat: 'sphen' },
    bench: 'On the bench is a first draft, trimmed to the last gram. It meets every line of the order.',
    draft: { make: { proof: 1.1, charge: 'both' }, propellant: 'd', wall: 0.8, insulation: 8.4, endInsulation: 6.6, grainLength: 910, port: bore(74), segments: 3, ends: 2, throatD: 28.1, exitD: 95.6 },
    chief: { make: { proof: 1.1, charge: 'both' }, propellant: 'd', wall: 0.8, insulation: 0.7, hotInsulation: 9.1, endInsulation: 7.2, grainLength: 835, port: bore(74), segments: 3, ends: 2, throatD: 27.4, exitD: 81.8 },
    before: [page('drawing/tolerance-stack', 'Tolerance stack', 'Worst case and RSS'), page('motor/insulation', 'Insulation & liners', 'Exposure time sets the thickness')],
    after: [page('verify/reliability', 'Reliability', 'Margin and scatter'), page('motor/insulation', 'Insulation & liners', 'One thickness, or two')] },

  { phase: 'make', name: 'Make', seed: 1003, customer: 'osmund', brief: 'rush', title: 'Four motors before the window',
    text: ['The last supplier let us down, and the date has not moved.', 'Every day that we have the motors before the launch window is a day to practise, so the date comes first and the price second.', 'The bay is built: 150 mm wide and 1,050 mm long, with a skin that takes 180 °C.', 'We need four motors, and there will never be a fifth.', 'They fly between −20 and +50 °C, with the usual burst factor of 1.5.'],
    od: 150, qty: 4, from: [-20, 50], impulse: 30e3, burstFactor: 1.5, tCase: 180, extra: { length: 1050 }, weights: w(5, 30, 50, 15),
    bid: [24.99, 10666, 63.1, 0.022], rival: { caseOd: 150, make: { look: 'none' }, wall: 1.35, insulation: 6.5, endInsulation: 5.2, grainLength: 665, port: bore(54), segments: 2, ends: 2, throatD: 26.9, exitD: 93.8, coneMat: 'sphen', closureMat: 'steel' },
    bench: 'On the bench is a first draft, made in the way that gives the best case. It meets every line of the order.',
    draft: { caseOd: 150, make: { route: 'flow', look: 'ut', charge: 'xray' }, wall: 0.65, insulation: 4.2, endInsulation: 6.7, grainLength: 710, port: star(6, 98, 51), throatD: 35.6, exitD: 117 },
    chief: { caseOd: 150, caseMat: 's4130', make: { route: 'bar', look: 'none' }, wall: 1.5, insulation: 6.5, endInsulation: 5.3, grainLength: 685, port: bore(56), segments: 3, ends: 2, throatD: 28.2, exitD: 99.2, coneMat: 'gphen', joint: 'flange', bolts: { n: 15, size: 5, cls: '10.9' } },
    before: [page('make/process-and-am', 'Process & AM', 'What each process can hold'), page('make/cost', 'Cost', 'Where the money goes')],
    after: [page('make/process-and-am', 'Process & AM', 'Cost and quantity'), page('make/cost', 'Cost', 'Quantity and the learning curve')] },

  { phase: 'spec', name: 'Release', seed: 1018, customer: 'sollen', brief: 'endurance', title: 'Motors for the far stations',
    text: ['Take your time, because that is what we pay for.', 'These sixty go to weather stations that a ship reaches once a year, and a motor that fails there leaves a gap of a year in the record.', 'Nobody out there can look inside a motor, so what leaves your shop is what flies.', 'The launch tube takes 200 mm and 1,400 mm, and its lining takes 170 °C.', 'It stands far from the huts, so a burst factor of 1.4 is enough, but it stands in every weather: frost of −40 °C, and a sun that heats it to +60 °C.'],
    od: 200, qty: 60, from: [-40, 60], impulse: 75e3, burstFactor: 1.4, tCase: 170, extra: { length: 1400 }, weights: w(10, 20, 5, 65),
    bid: [54.17, 14891, 229.6, 0.0064], rival: { make: { look: 'ut', charge: 'both' }, wall: 1.15, insul: 'nbr', insulation: 5.4, endInsulation: 8.1, grainLength: 990, port: star(6, 130, 68), throatD: 48.6, exitD: 156.4, joint: 'pins', pins: { n: 8, size: 10 } },
    bench: 'On the bench is a first draft. It meets every line of the order, and its seams are X-rayed.',
    draft: { wall: 0.85, insulation: 5.4, endInsulation: 8.1, grainLength: 980, port: star(6, 130, 68), throatD: 48.5, exitD: 155.4 },
    chief: { make: { look: 'both', charge: 'xray' }, wall: 1, insulation: 5.2, endInsulation: 8.1, grainLength: 980, port: star(6, 130, 68), throatD: 48.5, exitD: 155.4 },
    before: [page('drawing/design-guides', 'Design guides', 'Choosing an NDT method'), page('make/grain-flaws', 'Grain flaws', 'The flaws')],
    after: [page('make/ndt', 'NDT', 'Every method has a blind orientation'), page('make/grain-flaws', 'Grain flaws', 'Setting the acceptance criteria')] },

  { phase: '', name: 'Finale', seed: 1010, customer: 'halden', brief: 'demonstration', title: 'Boost stage for the whole programme',
    text: ['Everything that we have built in five years is waiting for this stage.', 'It leaves a short rail, so the first quarter of the impulse has to push 2.3 times as hard as the rest, and then it climbs with a thrust that stays within a factor of 2.', 'It flies twenty times, from the far north at −46 °C to the desert at +63 °C, and the range asks for a burst factor of 1.5.', 'The airframe is built: 260 mm wide and 1,700 mm long, and its glue takes 170 °C.', 'Our board has four members: one looks at the mass, one at the price, one at the date and one at the motors that we lose, and each has one vote.'],
    od: 260, qty: 20, from: [-46, 63], impulse: 170e3, burstFactor: 1.5, tCase: 170, extra: { boost: 2.3, sustain: 2, length: 1700 }, weights: w(25, 25, 25, 25),
    bid: [130.763, 26717, 154.1, 0.0136], rival: { caseOd: 260, make: { look: 'ut', charge: 'both' }, wall: 1.5, insulation: 9.9, endInsulation: 9.4, grainLength: 1255, port: bore(75), rear: { share: 0.3, port: slots(10, 75, 18, 203) }, throatD: 53.8, exitD: 135.6, coneMat: 'gphen', closureMat: 'steel' },
    bench: 'On the bench is a first draft that somebody made in a hurry.',
    draft: { caseOd: 260, wall: 1.25, insulation: 4.3, endInsulation: 7.3, grainLength: 1200, port: star(6, 169, 88), throatD: 58.7, exitD: 205.5, joint: 'flange', bolts: { n: 24, size: 8, cls: '10.9' } },
    chief: { caseOd: 260, make: { look: 'both', charge: 'both' }, wall: 1.6, insulation: 0.9, hotInsulation: 10.7, endInsulation: 10, grainLength: 1175, port: bore(78), rear: { share: 0.34, port: slots(10, 78, 17, 208) }, throatD: 55.3, exitD: 127.3, joint: 'pins', pins: { n: 8, size: 14 } },
    before: [page('fundamentals/worked-example', 'Worked example', 'How the steps connect'), page('fundamentals/requirements', 'Requirements & ICD', 'Budgets and margins')],
    after: [page('fundamentals/worked-example', 'Worked example', 'What the example shows'), page('drawing/revision-and-sign-off', 'Revision & sign-off', 'The sign-off route')] },
];

const NO_AREA = 9; // an order with this number sets no line for the burning area (linesOf in contract.ts)
export const MISSIONS: Mission[] = WRITTEN.map((v, i) => {
  const { phase, name, bench, before, after, bid: [mass, cost, days, lost], from: [tCold, tHot], extra = {}, rival, draft, chief, ...o } = v, code = `c-${i + 1}`;
  const order: Order = { code, level: 0, tCold, tHot, areaRatio: NO_AREA, ...o, text: o.text.map(bound), extra: (Object.entries(extra) as [Extra['key'], number][]).map(([key, limit]) => ({ key, limit })), rival: { design: motor(rival), mass, cost, days, lost } };
  return { n: i + 1, code, phase, name, order, bench: bound(bench), draft: motor(draft), chief: motor(chief), before, after };
});
export const missionOf = (code: string): Mission | null => MISSIONS.find((m) => m.code === code) ?? null;
export const missionAt = (seed: number): Mission | null => MISSIONS.find((m) => m.order.seed === seed) ?? null;

// ---- the special contracts ----

/**
 * A contract that is written by hand like those of the campaign, and is no part of it: it stands on the board under the offers, its code begins with x, and it counts in the career as a drawn order does.
 * `about`: what the board says of it in the place of a level. `bench`: what the player is told about the first draft, and `draft`: that draft. The numbers of its rival are those of bidOf (a test holds them).
 */
export interface Special { code: string; order: Order; about: string; bench: string; draft: MotorDesign }
/** The first one takes a printed case (`added`; it is too small for a deposited one), and is the place to try one: two short motors against the clock, where a tool and forged stock never pay. Two and not one, because a customer takes one lost motor of every 20 or part of 20: of a single motor that would be all of them. */
const REVIEW: Order = {
  code: 'x-1', seed: 1101, level: 0, customer: 'halden', brief: 'demonstration', title: 'One before the review',
  text: ['Our design review is in eleven weeks, and the board wants to see one motor fire before it.', 'Two motors: one for that day, and one in reserve. No batch follows, because the design may still change once they have seen it.', 'So the date comes first. Print the case if that is quicker: we have no rule against it.', 'The stand takes a motor of 160 mm that is no longer than 800 mm, and its clamps take 180 °C.', 'Nobody stands near it, so the usual burst factor of 1.5 will do, on any day from −20 to +50 °C.'].map(bound),
  od: 160, qty: 2, tCold: -20, tHot: 50, impulse: 20e3, areaRatio: NO_AREA, burstFactor: 1.5, tCase: 180, extra: [{ key: 'length', limit: 800 }], weights: w(5, 20, 60, 15), added: true,
  rival: { design: motor({ caseOd: 160, caseMat: 's4130', make: { route: 'bar', look: 'none' }, wall: 1.5, insulation: 7.1, endInsulation: 7.1, grainLength: 440, port: bore(58), segments: 2, ends: 2, throatD: 28.9, exitD: 72, coneMat: 'gphen', closureMat: 'steel' }), mass: 20.81, cost: 10315, days: 53.8, lost: 0 },
};
export const SPECIALS: Special[] = [{ code: REVIEW.code, order: REVIEW, about: 'A special contract: two motors against the clock, and their cases may be printed', bench: bound('On the bench is a first draft with the case that the shop likes best: maraging steel, flow formed. It meets every line of the order.'),
  draft: motor({ caseOd: 160, caseMat: 'maraging', make: { route: 'flow', look: 'ut', charge: 'xray' }, wall: 0.9, insulation: 7.1, endInsulation: 7.1, grainLength: 440, port: bore(58), segments: 2, ends: 2, throatD: 28.9, exitD: 72 }) }];
export const specialOf = (code: string): Special | null => SPECIALS.find((s) => s.code === code) ?? null;
export const specialAt = (seed: number): Special | null => SPECIALS.find((s) => s.order.seed === seed) ?? null;
