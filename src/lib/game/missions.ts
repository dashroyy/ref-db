// The campaign: nine orders written by hand. Eight of them follow the phases of the site, from Select to Release, and each turns on one decision of its phase. The last one needs all of them.
// Here is only what each of them is: the order, the first draft on the bench, the motor of the chief engineer, and the pages to read. How a batch is judged against its decision, the words
// of the debrief and the progress are in campaign.ts. Customers and orders are invented.
//
//   MISSIONS          all nine, in the order in which they are best played. None is locked
//   missionOf(code)   the mission of a code such as c-3, or null. missionAt(seed): the same by the seed of the order, for whoever knows only that
//   SPECIALS          contracts that are written by hand as well, and are no part of the campaign: specialOf(code) for a code such as x-1, specialAt(seed)
//
// The orders are at level 0 like the demonstration: they do not come out of the generator, and its version does not change them. Each has a seed of its own, for the luck of its batch. The seeds
// are far from the small numbers, and chosen: the first draft of mission 8 comes back, and the chief engineer loses no motor. The first drafts of missions 3 and 6 came back every time until January 2027, to players who had seen no red line: now the customer takes them, just, and the page warns. The numbers of the rivals are those of bidOf. Tests hold all of this.

import { RING, readDesign, type Extra, type Order, type Weights } from './contract.ts';
import type { MotorDesign } from './motor.ts';
import type { Why } from './contractwords.ts';
import type { BriefKey, CustomerKey } from './orders.ts';

/** What each phase of the campaign is about, by its name on the board: the phases of a motor project as the website around this game teaches them. The name alone said nothing to somebody new. */
export const PHASE_SAYS: Record<string, string> = { Select: 'choose the materials', Design: 'shape the push of the motor', Size: 'make the case strong enough', Join: 'hold the end of the case on', Verify: 'make sure that it works on the coldest and on the hottest day', Detail: 'leave some room, because no two motors are the same', Make: 'choose how it is made', Release: 'find the faults before the motor leaves', Finale: 'all of them together' };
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
  phase: string; name: string; seed: number; customer: CustomerKey; brief: BriefKey; title: string; text: string[]; why: Why; od: number; qty: number; from: [tCold: number, tHot: number]; impulse: number; burstFactor: number; tCase: number; tRing?: number; extra?: Partial<Record<Extra['key'], number>>; weights: Weights; fee?: number;
  bid: [mass: number, cost: number, days: number, lost: number]; rival: object; draft: object; chief: object; bench: string; before: Page[]; after: Page[];
}
const WRITTEN: Written[] = [
  { phase: 'select', name: 'Select', seed: 1001, customer: 'tessaly', brief: 'lightweight', title: 'Light motor for a weather rocket',
    text: ['We launch small weather rockets.', 'Your motor gives the rocket a short, hard push at the start.'],
    why: { burnMax: 'because the rocket drops the empty motor then', fits: 'the rocket', burst: 'because our crew works beside it', heat: 'because nothing touches it', wins: 'Every kilogram you save is one more for our instruments.' },
    od: 180, qty: 120, from: [-20, 50], impulse: 50e3, burstFactor: 2.25, tCase: 250, extra: { length: 1150, burnMax: 1.6 }, weights: w(60, 10, 10, 20), fee: 120e3 /* since version 9: the chief's fibre case brought £37,000, for the work that earns the most points here */,
    bid: [32.48, 15053, 106.3, 0.01], rival: { caseOd: 180, caseMat: 'glass', make: { charge: 'xray' }, propellant: 'e', wall: 2.7, insul: 'nbr', insulation: 2.2, endInsulation: 6, grainLength: 755, port: slots(8, 72, 9, 117), throatD: 55.6, exitD: 165.6, coneMat: 'gphen' },
    bench: 'You start with a first draft in D6AC steel, the metal that this workshop uses for most of its cases. It meets every line.',
    draft: { caseOd: 180, make: { charge: 'xray' }, propellant: 'e', wall: 2.25, insulation: 0.6, endInsulation: 1.3, grainLength: 700, port: slots(8, 72, 9, 117), throatD: 52.9, exitD: 165.6 },
    chief: { caseOd: 180, caseMat: 'aramid', make: { look: 'ut', charge: 'both' }, propellant: 'e', wall: 2.6, insulation: 1.8, endInsulation: 5.5, grainLength: 735, port: slots(8, 72, 9, 117), throatD: 54.9, exitD: 165.6 },
    before: [page('materials/trade-study', 'Trade study', 'Musts and wants'), page('materials/selection', 'Material selection', 'The idea: a performance index')],
    after: [page('motor/composite-cases', 'Composite cases', 'Temperature, moisture and the resin'), page('materials/selection', 'Material selection', 'Worked example: choosing a case material')] },

  { phase: 'motor', name: 'Design', seed: 1007, customer: 'varrick', brief: 'boost', title: 'Motor for a sled that tests brakes',
    text: ['We test brakes on a sled that runs on rails.', 'Your motor gets the sled moving, and then keeps it moving.'],
    why: { boost: 'because the brakes are on', sustain: 'because we measure at one speed', fits: 'under the sled', heat: 'because the sled’s paint would burn', temps: 'because we test all year round', wins: 'With a lighter motor the sled is easier to get moving.' },
    od: 170, qty: 100, from: [-30, 50], impulse: 42e3, burstFactor: 1.5, tCase: 180, extra: { boost: 2.4, sustain: 2, length: 1100 }, weights: w(30, 25, 20, 25),
    bid: [33.809, 13620, 86.7, 0.0226], rival: { caseOd: 170, make: { look: 'ut', charge: 'both' }, wall: 0.8, insulation: 8.6, endInsulation: 8.4, grainLength: 805, port: bore(49), rear: { share: 0.3, port: slots(10, 49, 12, 133) }, throatD: 36.2, exitD: 86, joint: 'flange', bolts: { n: 24, size: 5, cls: '10.9' } },
    bench: 'You start with a round hole through the charge, and slots at the nozzle end that give the strong start. They are not deep enough yet.',
    // until January 2027 this was a star from end to end, and no single change came near the two lines of the curve: the second contract was a wall. Now the slots are there, and making them strong enough is left to the player
    draft: { caseOd: 170, make: { look: 'ut', charge: 'xray' }, wall: 1, insulation: 9, endInsulation: 8.8, grainLength: 790, port: bore(49), rear: { share: 0.3, port: slots(10, 49, 12, 110) }, throatD: 36, exitD: 86, coneMat: 'gphen' /* the line of the boost is enough for a second contract: with carbon the nozzle end came to 237 °C here, and went over its limit on the way */ },
    chief: { caseOd: 170, make: { look: 'both', charge: 'xray' }, wall: 0.95, insulation: 0.6, hotInsulation: 9.5, endInsulation: 8.5, grainLength: 710, port: bore(49), rear: { share: 0.33, port: slots(10, 49, 13, 137) }, throatD: 33.9, exitD: 79.4, coneMat: 'gphen' /* carbon until version 9: the ring at its nozzle end got to 257 °C */ },
    before: [page('motor/propellant-grain', 'Propellant grain', 'Shape sets the thrust curve'), page('verify/static-firing', 'Static firing', 'Boost and sustain')],
    after: [page('motor/propellant-grain', 'Propellant grain', 'Shapes that change along the charge'), page('motor/insulation', 'Insulation & liners', 'One thickness, or two')] },

  { phase: 'size', name: 'Size', seed: 1076, customer: 'quillon', brief: 'shortpulse', title: 'Four hundred motors for a fast test sled',
    text: ['Your motor brings a sled up to full speed on our test track.', 'Thirty motors of our last supplier burst, although the sums on paper were right.'],
    why: { burnMax: 'because the measuring starts after that', fits: 'the clamps of the sled', heat: 'because the clamps hold it', temps: 'because the track is outdoors', wins: 'Each motor that bursts costs us a sled and a month.' },
    od: 250, qty: 400, from: [-40, 60], impulse: 165e3, burstFactor: 1.4, tCase: 180, extra: { burnMax: 3 }, weights: w(15, 20, 20, 45),
    bid: [118.263, 26986, 234, 0.0082], rival: { caseOd: 250, make: { look: 'ut', charge: 'both' }, propellant: 'e', wall: 1.9, insulation: 2.4, endInsulation: 4.9, grainLength: 1285, port: star(8, 175, 95), throatD: 85, exitD: 230, closureMat: 'steel' },
    bench: 'You start with a first draft that meets every line. Its welds are X-rayed.',
    draft: { caseOd: 250, make: { charge: 'xray' }, propellant: 'e', wall: 2.9 /* 1.85 until January 2027, and the batch came back every time. This one may come back, about one time in three, still from flaws that the X-ray misses */, insulation: 2.6, endInsulation: 5.4, grainLength: 1310, port: star(8, 175, 95), throatD: 85, exitD: 234, closureMat: 'steel' /* as the rival has it: with the light one the better inspection alone earned silver, and the lesson is the inspection and the wall together */ },
    chief: { caseOd: 250, make: { look: 'ut', charge: 'xray' }, propellant: 'e', wall: 2.4, insulation: 1.7, endInsulation: 4, grainLength: 1275, port: star(8, 175, 95), throatD: 84.8, exitD: 230 },
    before: [page('motor/case-sizing', 'Case sizing', 'The three pressures'), page('materials/selection', 'Material selection', 'Fracture needs its own index')],
    after: [page('make/ndt', 'NDT', 'Worked example: can NDT clear the D6AC case?'), page('verify/proof-testing', 'Proof testing', 'What a pass says about cracks')] },

  { phase: 'feature', name: 'Join', seed: 1002, customer: 'corrow', brief: 'production', title: 'Wide gas motor for a wind tunnel',
    text: ['Our wind tunnel runs on gas from a motor that stands in a pit.', 'Your 200 mm motor has worked for years, and now we want the same, only larger.'],
    why: { fits: 'the pit', burst: 'because the control room is next door', heat: 'because the pit’s lining would burn', temps: 'because the pit has no heating', wins: 'We count every penny.' },
    od: 400, qty: 240, from: [-20, 50], impulse: 280e3, burstFactor: 1.5, tCase: 180, weights: w(15, 55, 10, 20),
    bid: [213.559, 37735, 188.2, 0.0115], rival: { caseOd: 400, make: { look: 'ut', charge: 'xray' }, wall: 1.8, insul: 'nbr', insulation: 3, endInsulation: 6.7, grainLength: 870, port: star(8, 280, 152), throatD: 71.2, exitD: 235, coneMat: 'sphen', joint: 'pins', pins: { n: 8, size: 19 } },
    bench: 'You start with the old motor of 200 mm, drawn for 400 mm.',
    draft: { caseOd: 400, make: { look: 'ut', charge: 'xray' }, wall: 1.9, insulation: 3.4, endInsulation: 7.5, grainLength: 810, port: star(6, 260, 136), throatD: 62.9, exitD: 200, joint: 'flange', bolts: { n: 24, size: 8, cls: '10.9' } },
    chief: { caseOd: 400, make: { look: 'ut' }, wall: 2, insulation: 9.6, endInsulation: 7.3, grainLength: 780, port: bore(144), segments: 2, ends: 2, throatD: 53.7, exitD: 126, coneMat: 'gphen', joint: 'pins', pins: { n: 8, size: 20 } },
    before: [page('joints/bolted-joints', 'Bolted joints', 'Pressure closures on a motor'), page('motor/closures', 'Case closures', 'The end load')],
    after: [page('motor/closures', 'Case closures', 'Choosing the joint'), page('joints/threads', 'Threads', 'Thread stripping')] },

  { phase: 'verify', name: 'Verify', seed: 1015, customer: 'norrvik', brief: 'coldstore', title: 'Rescue rope motor for the coast',
    text: ['When a ship is in trouble, your motor carries a rescue rope out to it.', 'Nobody can choose the day, so it has to work in any weather.'],
    why: { fits: 'the launch box', thrust: 'because the rescue rope tears above that', burst: 'because the crew stands close by', heat: 'because the launch box touches it', temps: 'in icy huts and on hot decks', wins: 'A crew at sea depends on it.', count: 'One goes to each rescue station.' },
    od: 160, qty: 160, from: [-54, 71], impulse: 38e3, burstFactor: 1.6, tCase: 170, extra: { thrust: 16 }, weights: w(30, 20, 15, 35),
    bid: [29.866, 12130, 106.9, 0.0071], rival: { caseOd: 160, make: { look: 'both', proof: 1.1, charge: 'xray' }, propellant: 'd', wall: 0.7, insul: 'nbr', insulation: 6.2, endInsulation: 8.9, grainLength: 850, port: star(6, 104, 54), throatD: 31.6, exitD: 104, joint: 'flange', bolts: { n: 19, size: 5, cls: '10.9' } },
    bench: 'You start with a first draft that was worked out for a mild day at +20 °C. On such a day it does all that is asked.',
    draft: { caseOd: 160, make: { look: 'both', charge: 'xray' }, propellant: 'b', wall: 0.75, insulation: 4.7, endInsulation: 7.8, grainLength: 750, port: star(6, 104, 54), throatD: 42.3, exitD: 146, coneMat: 'gphen' },
    chief: { caseOd: 160, make: { look: 'both', charge: 'xray' }, wall: 0.85, insulation: 5.8, endInsulation: 8.6, grainLength: 830, port: star(6, 104, 54), throatD: 39.3, exitD: 127.8, coneMat: 'sphen' },
    before: [page('verify/margin-policy', 'Margin policy', 'Load levels'), page('fundamentals/duty-cycle', 'Duty cycle & environment', 'Temperature')],
    after: [page('motor/propellant', 'Propellant properties', 'Temperature: why the hot day sets MEOP'), page('verify/margin-policy', 'Margin policy', 'Pairing: the most common finding')] },

  { phase: 'detail', name: 'Detail', seed: 1016, customer: 'brannock', brief: 'longburn', title: 'Long push for a test turbine',
    text: ['Hot gas from your motor turns a test turbine in our cold chamber.', 'A test counts only if the motor gives its full push.'],
    why: { burnMin: 'because the turbine needs that long to settle', fits: 'our test stand', heat: 'because rubber clamps hold it', temps: 'because our chamber is that cold', wins: 'Two people carry each motor in by hand, so a light one helps.' },
    od: 200, qty: 400, from: [-30, -20], impulse: 75e3, burstFactor: 1.5, tCase: 160, extra: { burnMin: 10, length: 1300 }, weights: w(35, 10, 10, 45), fee: 200e3 /* since version 9: the chief's motor, which no batch loses, cost £43,000 more than it brought */,
    bid: [52.032, 13842, 170.3, 0.011], rival: { make: { look: 'both' }, propellant: 'd', wall: 0.85, insulation: 9.7, endInsulation: 7.4, grainLength: 935, port: bore(72), segments: 2, ends: 2, throatD: 28.2, exitD: 97.9, coneMat: 'sphen' },
    bench: 'You start with a first draft, trimmed to the last gram. It meets every line.',
    draft: { make: { proof: 1.1 } /* and both inspections of the charge until version 9: they cost about £390,000 a batch, so whoever followed the strip lost money on a good motor. The lesson is the length of the charge, which they say nothing about */, propellant: 'd', wall: 0.8, insulation: 10, endInsulation: 7.6, grainLength: 950 /* 940 until January 2027: a quarter of the motors fell short. Now about 16 of 400 do, where 20 are taken */, port: bore(74), segments: 3, ends: 2, throatD: 28.3, exitD: 95.6 },
    chief: { make: { proof: 1.1, charge: 'both' }, propellant: 'd', wall: 0.85 /* 0.8 until version 8: of 400 motors the thinner wall lost 7, where of 40 it had lost none, and that cost the silver */, insulation: 0.7, hotInsulation: 10.5, endInsulation: 8.3, grainLength: 845, port: bore(74), segments: 3, ends: 2, throatD: 27.4, exitD: 81.8 },
    before: [page('drawing/tolerance-stack', 'Tolerance stack', 'Worst case and RSS'), page('motor/insulation', 'Insulation & liners', 'Exposure time sets the thickness')],
    after: [page('verify/reliability', 'Reliability', 'Margin and scatter'), page('motor/insulation', 'Insulation & liners', 'One thickness, or two')] },

  { phase: 'make', name: 'Make', seed: 1003, customer: 'osmund', brief: 'rush', title: 'Forty motors in a hurry',
    text: ['Our last supplier let us down, but our launch day has not moved.', 'We need forty motors for our rockets as soon as you can make them.'],
    why: { fits: 'the rocket', heat: 'because the rocket’s skin touches it', wins: 'Every day that we have them early is a day to practise.', count: 'There will never be a fifth.' },
    od: 150, qty: 40, from: [-20, 50], impulse: 30e3, burstFactor: 1.5, tCase: 180, extra: { length: 1050 }, weights: w(5, 30, 50, 15), fee: 160e3 /* since version 9: forty motors pay for little else than themselves. With 110e3 the first draft lost £84,000 and none of the first four pieces of advice reached a profit; now it loses about £35,000, and the first one brings the money back */,
    bid: [25.221, 10719, 63.1, 0.0232], rival: { caseOd: 150, make: { look: 'none' }, wall: 1.35, insulation: 6.9, endInsulation: 5.4, grainLength: 675, port: bore(54), segments: 2, ends: 2, throatD: 27.1, exitD: 93.8, coneMat: 'sphen', closureMat: 'steel' },
    bench: 'You start with a first draft, made in the way that gives the best case. It meets every line.',
    draft: { caseOd: 150, make: { route: 'flow', look: 'ut', charge: 'xray' }, wall: 0.65, insulation: 4.5, endInsulation: 7.2, grainLength: 720, port: star(6, 98, 51), throatD: 35.8, exitD: 117, coneMat: 'gphen' },
    chief: { caseOd: 150, caseMat: 's4130', make: { route: 'bar', look: 'none' }, wall: 1.5, insulation: 6.9, endInsulation: 5.5, grainLength: 695, port: bore(56), segments: 3, ends: 2, throatD: 28.3, exitD: 99.2, coneMat: 'gphen', joint: 'flange', bolts: { n: 18, size: 5, cls: '10.9' } /* 15 until version 9: see PRY in orders.ts */ },
    before: [page('make/process-and-am', 'Process & AM', 'What each process can hold'), page('make/cost', 'Cost', 'Where the money goes')],
    after: [page('make/process-and-am', 'Process & AM', 'Cost and quantity'), page('make/cost', 'Cost', 'Quantity and the learning curve')] },

  { phase: 'spec', name: 'Release', seed: 1022 /* 1018 until version 8: of 600 motors the draft loses 5.1%, where 5% are taken, and in that batch it lost just 30 and was taken. The lesson needs it to come back */, customer: 'sollen', brief: 'endurance', title: '600 motors for lonely weather stations',
    text: ['Small rockets carry instruments up from weather stations far away.', 'A ship comes only once a year, so a motor that fails costs a whole year.'],
    why: { fits: 'the launch tube', heat: 'to save the launch tube’s lining', temps: 'in frost and in strong sun', wins: 'Nobody out there can look inside a motor: what leaves your workshop is what flies.' },
    od: 200, qty: 600, from: [-40, 60], impulse: 75e3, burstFactor: 1.4, tCase: 170, extra: { length: 1400 }, weights: w(10, 20, 5, 65),
    bid: [54.067, 14886, 229.6, 0.0086], rival: { make: { look: 'ut', charge: 'both' }, wall: 1.15, insul: 'nbr', insulation: 5.4, endInsulation: 8, grainLength: 990, port: star(6, 130, 68), throatD: 48.6, exitD: 156.4, joint: 'pins', pins: { n: 8, size: 10 } },
    bench: 'You start with a first draft that meets every line. Its welds are X-rayed.',
    draft: { wall: 0.85, insulation: 5.8, endInsulation: 8.9, grainLength: 990, port: star(6, 130, 68), throatD: 48.7, exitD: 155.4 },
    chief: { make: { look: 'both', charge: 'xray' }, wall: 1.05 /* 1 until version 8: of 600 motors that wall lost 6, and with them the silver */, insulation: 5.5, endInsulation: 8.8, grainLength: 990, port: star(6, 130, 68), throatD: 48.7, exitD: 155.4 },
    before: [page('drawing/design-guides', 'Design guides', 'Choosing an NDT method'), page('make/grain-flaws', 'Grain flaws', 'The flaws')],
    after: [page('make/ndt', 'NDT', 'Every method has a blind orientation'), page('make/grain-flaws', 'Grain flaws', 'Setting the acceptance criteria')] },

  { phase: '', name: 'Finale', seed: 1010, customer: 'halden', brief: 'demonstration', title: 'The big motor for our research rocket',
    text: ['We have worked on this research rocket for five years.', 'Now it needs the motor that carries it up.'],
    why: { boost: 'because its launch rail is short', sustain: 'so that the rocket climbs smoothly', fits: 'the rocket', heat: 'because the rocket’s glue would melt', ring: 'the fins are glued to that ring', temps: 'from the far north to the desert', wins: 'Each of our four board members cares about one of them.' },
    od: 260, qty: 200, from: [-46, 63], impulse: 170e3, burstFactor: 1.5, tCase: 170, tRing: 200, extra: { boost: 2.3, sustain: 2, length: 1700 }, weights: w(25, 25, 25, 25),
    bid: [132.19, 26978, 155, 0.0124], rival: { caseOd: 260, make: { look: 'ut', charge: 'both' }, wall: 1.5, insulation: 10.9, endInsulation: 10.2, grainLength: 1275, port: bore(75), rear: { share: 0.3, port: slots(10, 75, 18, 203) }, throatD: 54.4, exitD: 135.6, coneMat: 'gphen', closureMat: 'steel' },
    bench: 'You start with a first draft that somebody made in a hurry. Its push starts weak. Check it to see what it misses.',
    // until January 2027 this was one star from end to end with five red lines, and slots at the nozzle end, the answer, moved its weak start from 0.83 to 0.94 of 2.3: a wall. Now the same choice takes it from 0.50 to 1.96, and deeper slots mend it and the steady push together. At a share of 0.32 no depth is enough, and at 0.34 the push is no longer steady
    // The draft that version 9 was first given, the motor of the second contract grown, had an X-ray and a thin liner: whoever mended its red lines lost 12 batches of 12 (£360,000 down). This one loses none, and its thick ends keep the ring at 174 °C, under its 200 °C
    draft: { caseOd: 260, make: { look: 'ut' } /* with an X-ray about half of the batches came back from flaws that it misses, to players who had mended every red line */, wall: 1.15, insulation: 10.9, endInsulation: 10.4, grainLength: 1230, port: bore(70), rear: { share: 0.33, port: bore(112) }, throatD: 54.5, exitD: 132, joint: 'flange', bolts: { n: 24, size: 8, cls: '10.9' } },
    chief: { caseOd: 260, make: { look: 'both', charge: 'both' }, wall: 1.65, insulation: 0.8, hotInsulation: 11.9, endInsulation: 10.9, grainLength: 1190, port: bore(78), rear: { share: 0.34, port: slots(10, 78, 17, 208) }, throatD: 55.6, exitD: 127.3, coneMat: 'gphen', joint: 'pins', pins: { n: 8, size: 14 } },
    before: [page('fundamentals/worked-example', 'Worked example', 'How the steps connect'), page('fundamentals/requirements', 'Requirements & ICD', 'Budgets and margins')],
    after: [page('fundamentals/worked-example', 'Worked example', 'What the example shows'), page('drawing/revision-and-sign-off', 'Revision & sign-off', 'The sign-off route')] },
];

const NO_AREA = 9; // an order with this number sets no line for the burning area (linesOf in contract.ts)
export const MISSIONS: Mission[] = WRITTEN.map((v, i) => {
  const { phase, name, bench, before, after, bid: [mass, cost, days, lost], from: [tCold, tHot], extra = {}, rival, draft, chief, ...o } = v, code = `c-${i + 1}`;
  const order: Order = { code, level: 0, tCold, tHot, areaRatio: NO_AREA, tRing: RING, ...o, text: o.text.map(bound), extra: (Object.entries(extra) as [Extra['key'], number][]).map(([key, limit]) => ({ key, limit })), near: true, rival: { design: motor(rival), mass, cost, days, lost } }; // near: the first motor fired lies near its drawing, so the campaign teaches the rule of the call before it teaches scatter
  return { n: i + 1, code, phase, name, order, bench: bound(bench), draft: motor(draft), chief: motor(chief), before, after };
});
export const missionOf = (code: string): Mission | null => MISSIONS.find((m) => m.code === code) ?? null;
export const missionAt = (seed: number): Mission | null => MISSIONS.find((m) => m.order.seed === seed) ?? null;

// ---- the special contracts ----

/**
 * A contract that is written by hand like those of the campaign, and is no part of it: it stands on the board under the offers, its code begins with x, and it counts in the career as a drawn order does. All of them ask when a case is best 3D-printed, each in its own way.
 * `about`: what the board says of it in the place of a level. `bench`: what the player is told about the first draft, and the question. `draft`: that draft. `chief`: a sound answer, but not the best there is. After the delivery the report says `learnt`: the
 * answer in one sentence, `why` it is so, `how` the chief engineer did it, and what to `read`. The numbers of a rival are those of bidOf (a test holds them), and its insulation leaves room for the scatter of the heat, as the generator does.
 */
export interface Special { code: string; order: Order; about: string; bench: string; draft: MotorDesign; chief: MotorDesign; learnt: string; why: string; how: string; read: Page[] }
interface Wanted extends Omit<Special, 'code' | 'order' | 'draft' | 'chief'> { seed: number; customer: CustomerKey; brief: BriefKey; title: string; text: string[]; says: Why; od: number; qty: number; from: [tCold: number, tHot: number]; impulse: number; extra?: Partial<Record<Extra['key'], number>>; /** null: no limit for the ring at the nozzle end. */ tRing?: null; weights: Weights; bid: [mass: number, cost: number, days: number, lost: number]; rival: object; draft: object; chief: object }
/** The motors of one contract differ from each other in little: `all` is what they share. */
const alike = (all: object) => (v: object) => ({ closureMat: 'steel', segments: 2, ends: 2, ...all, ...v }), small = alike({ caseOd: 160, port: bore(58), exitD: 72 }), wide = alike({ caseOd: 600, port: bore(222), exitD: 180, coneMat: 'gphen' }), many = alike({ caseOd: 130, port: bore(48), exitD: 73, coneMat: 'gphen' });
const WANTED: Wanted[] = [
  // the print wins: two short motors against the clock, where a tool and forged stock never pay. Two and not one: one is a spare, and of two the customer takes one that is lost. Too small for a deposited case
  { seed: 1101, customer: 'halden', brief: 'demonstration', title: 'Twenty motors before the big meeting',
    text: ['In eleven weeks our board wants to see a motor fire.', 'One motor is for that day, and one is a spare.'],
    says: { fits: 'our test stand', heat: 'because the clamps hold it', print: 'if that is quicker', wins: 'The day of the meeting is fixed, so we cannot wait.', count: 'No more will follow, because the design may still change.' },
    od: 160, qty: 20, from: [-20, 50], impulse: 20e3, extra: { length: 800 }, tRing: null /* they are fired on a stand and then thrown away: nobody minds how hot the end gets afterwards, so the quick cone of solid graphite may be used */, weights: w(5, 20, 60, 15), bid: [21.167, 10395, 53.8, 0],
    about: 'Special: twenty small motors, as soon as possible',
    bench: 'You start with a first draft in the favourite steel of this workshop. It meets every line, but it comes late. Which part do you wait for longest?',
    rival: small({ caseMat: 's4130', make: { route: 'bar', look: 'none' }, wall: 1.5, insulation: 7.6, endInsulation: 7.5, grainLength: 450, throatD: 29.1, coneMat: 'gphen' }),
    draft: small({ caseMat: 'maraging', make: { route: 'flow', look: 'ut', charge: 'xray' }, wall: 0.9, insulation: 7.7, endInsulation: 7.6, grainLength: 445, throatD: 28.9, closureMat: 'al' }),
    chief: small({ caseMat: 'titanium', make: { route: 'lpbf', look: 'ct' }, wall: 0.7, insulation: 8.4, endInsulation: 7.6, grainLength: 430, throatD: 28.5, coneMat: 'block' }),
    learnt: 'A printed case waits for no tool.', why: 'Tools and special steel are ordered first, and that takes weeks. Metal powder lies on the shelf. For twenty motors, the days that this saves are worth the higher price.',
    how: 'A case printed in titanium, and a scan that looks into its wall. Then a simple nozzle, so that nothing else keeps the motor waiting.', read: [page('make/process-and-am', 'Process & AM', 'Additive manufacturing'), page('make/process-and-am', 'Process & AM', 'Cost and quantity')] },
  // the deposited case wins: at this width the ring forgings and the tools take months. Far too wide for the powder bed
  { seed: 1102, customer: 'varrick', brief: 'boost', title: 'Ten motors for the big sleds on the ice',
    text: ['Our biggest sleds run on a frozen lake.', 'Your motors have to push them before the ice melts.'],
    says: { fits: 'under the sled', burst: 'because our crew stands on the ice', heat: 'because the sled touches it', temps: 'because it is winter out there', print: 'to save time', wins: 'When the ice is gone, we have to wait a whole year.', count: 'We have ten sleds, and each makes one run.' },
    od: 600, qty: 10, from: [-30, 20], impulse: 900e3, weights: w(10, 20, 55, 15), bid: [668.538, 129440, 71.4, 0.0055],
    about: 'Special: ten very wide motors, before the ice melts',
    bench: 'You start with a case that is rolled out of one thick steel ring. It meets every line, but a ring this wide takes months to come.',
    rival: wide({ make: { route: 'weld', look: 'both' }, wall: 2.5, insulation: 11.2, endInsulation: 8.7, grainLength: 1095, throatD: 80.3, closureMat: 'al' }),
    draft: wide({ make: { route: 'flow', look: 'pt' }, wall: 2.4, insulation: 11.3, endInsulation: 8.7, grainLength: 1100, throatD: 80.2, closureMat: 'al' }),
    chief: wide({ caseMat: 'al2219', make: { route: 'waam', look: 'ut' }, wall: 8.8, insulation: 7.5, endInsulation: 4.9, grainLength: 1110, throatD: 80.1, closureMat: 'al' }),
    learnt: 'A wide case can be built up from wire.', why: 'Wide rings and wide tools are made to order, and that takes months. A welding robot needs only wire, and builds the case in days. The printer with metal powder is too small for this one.',
    how: 'A case of aluminium wire, laid down by a robot and turned smooth. All of its wall is weld metal, so it is thick, and sound waves search it for faults.', read: [page('make/process-and-am', 'Process & AM', 'Additive manufacturing'), page('make/ndt', 'NDT', 'Every method has a blind orientation')] },
  // the print looks tempting and loses: the first draft is the one that won x-1, and every one of two hundred and forty cases takes the machine for as long as the first
  { seed: 1103, customer: 'tessaly', brief: 'lightweight', title: 'Motors for a winter of northern lights',
    text: ['Small rockets measure the northern lights for us.', 'This winter we launch two hundred and forty of them, each with one of your motors.'],
    says: { fits: 'the rocket', heat: 'because the rocket’s skin touches it', temps: 'because we launch in the far north', print: 'if that keeps the price down', wins: 'All of them come out of one small budget.', count: 'After this winter we will not need any more.' },
    od: 130, qty: 240, from: [-30, 50], impulse: 18e3, weights: w(10, 45, 20, 25), bid: [13.89, 6720, 92.9, 0.0024],
    about: 'Special: two hundred and forty small motors, and a small budget',
    bench: 'You start with a 3D-printed case, because it needs no tool. It meets every line. Now look at what two hundred and forty of them cost.',
    rival: many({ make: { route: 'weld', look: 'rt' }, wall: 0.6, insulation: 7.9, endInsulation: 6.6, grainLength: 590, throatD: 24.7, closureMat: 'al' }),
    draft: many({ caseMat: 'titanium', make: { route: 'lpbf', look: 'ct' }, wall: 0.95, insulation: 7.7, endInsulation: 6.5, grainLength: 585, throatD: 24.5, closureMat: 'al' }),
    chief: many({ caseMat: 's4130', make: { route: 'bar', look: 'none' }, wall: 1.4, insulation: 6.8, endInsulation: 5.5, grainLength: 575, throatD: 24.5, closureMat: 'al' }),
    learnt: 'A printer is no cheaper for the last case than for the first.', why: 'Every case takes the machine for the same hours, and every hour costs the same. A lathe needs one simple tool, and then each case goes quickly. So print a few, and count again when you need many.',
    how: 'A case turned from a bar of plain steel. It is a little heavier, but it costs far less. The lathe also has all twenty-four ready first.', read: [page('make/process-and-am', 'Process & AM', 'Cost and quantity'), page('make/cost', 'Cost', 'Quantity and the learning curve')] },
];
export const SPECIALS: Special[] = WANTED.map((v, i) => {
  const { about, bench, learnt, why, how, read, says, rival, draft, chief, bid: [mass, cost, days, lost], from: [tCold, tHot], extra = {}, tRing, ...o } = v, code = `x-${i + 1}`;
  const order: Order = { code, level: 0, tCold, tHot, areaRatio: NO_AREA, burstFactor: 1.5, tCase: 180, ...(tRing === null ? {} : { tRing: RING }), ...o, text: o.text.map(bound), why: says, extra: (Object.entries(extra) as [Extra['key'], number][]).map(([key, limit]) => ({ key, limit })), added: true, rival: { design: motor(rival), mass, cost, days, lost } };
  return { code, order, about, bench: bound(bench), draft: motor(draft), chief: motor(chief), learnt, why: bound(why), how: bound(how), read };
});
export const specialOf = (code: string): Special | null => SPECIALS.find((s) => s.code === code) ?? null;
export const specialAt = (seed: number): Special | null => SPECIALS.find((s) => s.order.seed === seed) ?? null;
/** What a player is told about the motor that a contract begins with. */
export const benchOf = (code: string): string => missionOf(code)?.bench ?? specialOf(code)?.bench ?? 'You start with a first draft that somebody made in a hurry. Check it to see what it misses.';
