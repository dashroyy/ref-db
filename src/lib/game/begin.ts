// The first ten minutes in words: the short tour, the list behind Guide, the hints that come once at their place, what to change for a line of the order that is missed, and what each line of the
// score means. No page in here, so that the tests can hold every word to what the game does. The pages are guide.ts (tour), howto.ts (list), tips.ts (hints) and scored.ts (score).
//
//   tourOf(sandbox)       the three cards of the tour. With an order on the bench, and without one
//   HOWTO                 the chapters of Guide: what somebody wants to do, how it is done, and the key by which the page knows where to go
//   TIPS                  one hint for each place
//   curesOf(key, d, weak) the choices and sizes that move a line of the order. It names them, and leaves the direction and the amount to the player
//   scoreRows(o, bid)     the score as a table: the player's number beside that of the rival, and a sentence for each

import { CALL_SPAN, type Bid, type Order } from './contract.ts';
import { weakSize } from './front.ts';
import type { MotorDesign, Weakest } from './motor.ts';
import { choiceOf, choicesOf, nameOf, readSize, sizesOf, lengthOf, type Part } from './options.ts';
import { levelRows, pieceRows } from './places.ts';
import { CALL_SHARE, compare, weighed, type LineKey, type ScoreLine } from './score.ts';

/** `at`: what the card stands beside, as the page finds it. `to`: on a wide screen, what else has the light. `live`: what the motor on the bench does meanwhile. */
export interface Card { at: string; to?: string; title: string; text: string; live?: 'apart' | 'burn' }
export const tourOf = (sandbox: boolean): Card[] => [
  { at: '#stage', live: 'apart', title: 'Your motor', text: 'A case, a charge with a hole through it, a nozzle. Click a part to change it.' },
  { at: '#stage', to: '#chart', live: 'burn', title: 'How it burns', text: 'From the hole outwards. The curves show the pressure inside and the thrust.' },
  sandbox ? { at: '#card', title: 'Contract or sandbox', text: 'This is the sandbox: no customer, no limits. Contract, beside it, holds a job for a customer.' }
    : { at: '#card', title: 'What the customer wants', text: 'Each line is something your motor shall do. Below them is the rival’s motor: beat it.' },
];
/** The same words for a finger. `column`: the page stands in one column, as on a phone, so there is no left and no right. */
export const forTouch = (s: string, column = false) => { const t = s.replace('Click', 'Tap').replace(' The key / goes there.', ''); return !column ? t : t.replace('in the list on the left', 'in the list of parts').replace('in the left column, over the parts of the motor', 'under the picture, over the list of parts').replace('in the right column', 'under the list of parts'); };

export type Way = 'works' | 'order' | 'check' | 'part' | 'port' | 'inside' | 'make' | 'range' | 'numbers' | 'study' | 'start' | 'board' | 'shop' | 'duel' | 'learn' | 'find' | 'tour' | 'film' | 'path' | 'cost';
/** The three groups of Guide, in the order of the page. */
export const GROUPS = ['Your first motor', 'Design and understand', 'Everything else'] as const;
/** What goes deeper: a lesson of Learn by its key, and a page of the website. */
export interface More { lesson?: string; page?: [slug: string, title: string] }
/** The chapters of Guide. `want`: what somebody wants to do. `how`: two short sentences beside the picture (src/game/scenes/how.ts). `way`: where the page goes. `also`: words that the search finds it by. */
export const HOWTO: { way: Way; group: 0 | 1 | 2; want: string; how: string; also?: string; more?: More }[] = [
  { way: 'works', group: 0, want: 'How a motor works', how: 'Six pictures, and in each of them you move one thing. Start here if this is your first motor.', also: 'parts charge burn port shape thrust throat pressure nozzle speed heat insulation propellant basics rocket begin beginner start explain' },
  { way: 'film', group: 0, want: 'Watch the opening', how: 'The whole game in half a minute, from the contract to the medal.', also: 'film video intro start' },
  { way: 'path', group: 0, want: 'See what to do next', how: 'A strip over the picture names the next step. Show me points at its button.', also: 'path strip help next show me stuck what do i do now what should i do begin start first grey confused' },
  { way: 'order', group: 0, want: 'See what the customer wants', how: 'What the motor “shall” do is binding. What it “should” do is scored against the motor of a rival, and the better motor wins.', also: 'contract requirements requirement shall should binding must limits rival score bid win winning beat goal' },
  { way: 'check', group: 0, want: 'Find out what a design misses', how: 'Check the design goes down the lines of the contract. What is missed turns red and names the rows that change it.', also: 'red line margin burst review check checked wrong missed mistake error problem fix deliver ready' },
  { way: 'part', group: 0, want: 'Change a size or a material', how: 'Pick a part in the list or on the motor. Change one of its rows, and the motor and its numbers follow at once.', also: 'wall metal steel simple expert row undo', more: { lesson: 'hot', page: ['motor/case-sizing', 'Case sizing'] } },
  { way: 'make', group: 0, want: 'Say how it is made and inspected', how: 'Each way to make the case has its price, its days and its risk. An inspection finds flaws that would lose a motor.', also: 'weld cost days x-ray proof test flaw route', more: { lesson: 'seam', page: ['make/ndt', 'NDT'] } },
  { way: 'range', group: 0, want: 'Fire it and deliver the batch', how: 'First you say what the gauges will read: that is your call. Then the motors of the batch are fired, one after the other.', also: 'call launch test stand range points score medal', more: { page: ['verify/static-firing', 'Static firing'] } },
  { way: 'port', group: 1, want: 'Change how the thrust runs', how: 'The shape of the hole in the charge decides it. The list shows the curve of each shape in your own motor.', also: 'port star slots curve trace level', more: { lesson: 'port', page: ['motor/charge-design', 'Charge design'] } },
  { way: 'inside', group: 1, want: 'Look inside the motor', how: 'Show draws the burn, the gas, the stress or the heat. In Infrared, shiny metal looks colder than it is; paint tells the truth.', also: 'burn map flow stress heat temperature infrared show colours emissivity camera paint shiny bare play', more: { page: ['motor/transient-thermal', 'Transient thermal'] } },
  { way: 'numbers', group: 1, want: 'See every number and its working', how: 'Full results has them all, and each opens to show its sum. It also says how sure each number is.', also: 'results formula what if compare data sheet losses', more: { lesson: 'cone', page: ['motor/nozzle', 'Nozzle design'] } },
  { way: 'study', group: 1, want: 'Find out what to change first', how: 'Study fires your motor again and again while one size grows. The curves show what that size buys and what it costs.', also: 'sensitivity sweep map tornado compare', more: { lesson: 'whole' } },
  { way: 'cost', group: 1, want: 'Make the motor cheaper', how: 'On Make, the table of the cost has its largest row first. Each row leads to the choice that sets it.', also: 'cheap cheaper cost costs price prices expensive dear bill lower afford' },
  { way: 'learn', group: 1, want: 'Learn what each part does', how: 'Short lessons, each with a motor to put right. The goals are measured as you work.', also: 'lessons lost motors fault' },
  { way: 'start', group: 2, want: 'Start from another motor', how: 'Ready-made motors, drafts from the design helper, and the designs that you saved. They open in the sandbox.', also: 'template save saved helper sandbox random' },
  { way: 'board', group: 2, want: 'Take another contract', how: 'Contracts has a campaign of nine, a new one each day, and offers at four levels.', also: 'campaign daily contract career medal week table earn paid profit money' },
  { way: 'shop', group: 2, want: 'Buy machines for your workshop', how: 'Contracts earn money for your company. A machine of your own makes the same motor cheaper, sooner or surer.', also: 'workshop company money hall machine invest spend' },
  { way: 'duel', group: 2, want: 'Challenge a colleague', how: 'Send a link to the same contract. When both of you have delivered, the two motors stand side by side.', also: 'duel link friend together play' },
  { way: 'find', group: 2, want: 'Find a choice or a size by its name', how: 'Type a part of the name in the box over the picture. The key / goes there.', also: 'search' },
  { way: 'tour', group: 2, want: 'Take the tour of the screen', how: 'Three short cards, while the motor comes apart and burns.', also: 'screen help first graph chart curves plot buttons' },
];

export type Tip = 'missed' | 'changed' | 'list' | 'make';
/** `side`: which side of its place it stands on when there is room for both. `touch`: the words for a finger. */
export const TIPS: Record<Tip, { at: string; text: string; touch?: string }> = {
  missed: { at: '#card .lines', text: 'Red is what this motor misses. Press what stands under a red line to go to its row, change it, and check again. Open the line itself to see how it was worked out.' },
  changed: { at: '#stats', text: 'The numbers in blue are the change from your last design. Rest the mouse on a word with dots under it, and it is explained.', touch: 'The numbers in blue are the change from your last design. A ? explains the word before it.' },
  list: { at: '#pick', text: 'Rest the mouse on an option: the picture, the curves and the numbers show your motor with it. Click to use it. Leave the list, and nothing has changed.', touch: 'Tap an option to see your motor with it. Then use it, or go back, and nothing has changed.' },
  make: { at: '#making', text: 'Here you choose how the case is made and what is inspected. An inspection costs money and days, and finds flaws that would lose a motor.' },
};

// ---- what to change for a line that is missed ----
/** A row of the design pane: a choice or a size of a part. */
export interface Cure { key: string; part: Part; choice: boolean; label: string; now: string }
const TURN: Record<string, [Part, string][]> = {
  impulse: [['charge', 'grainLength'], ['charge', 'port'], ['propellant', 'propellant']], area: [['charge', 'port'], ['charge', 'rear']], heat: [['insulation', 'insulation'], ['insulation', 'hotInsulation'], ['insulation', 'endInsulation'], ['insulation', 'aftInsulation']], nozzle: [['cone', 'exitD']], port: [['charge', 'port'], ['propellant', 'propellant'], ['throat', 'throatD']],
  length: [['charge', 'grainLength'], ['charge', 'port']], ash: [['propellant', 'propellant']], burnMin: [['charge', 'port'], ['propellant', 'propellant'], ['throat', 'throatD']], burnMax: [['charge', 'port'], ['propellant', 'propellant'], ['throat', 'throatD']],
  ring: [['throat', 'insertT'], ['cone', 'coneMat'], ['closure', 'closureMat']], wear: [['throat', 'insert'], ['throat', 'throatD'], ['propellant', 'propellant']], skin: [['insulation', 'insulation'], ['insulation', 'hotInsulation'], ['insulation', 'endInsulation'], ['insulation', 'aftInsulation']], tail: [['closure', 'seat'], ['closure', 'tubeL']], thrust: [['throat', 'throatD'], ['charge', 'port'], ['propellant', 'propellant']],
};
/** One row of the pane, as a line of the check names it. Null if this motor does not have it, or if the customer has fixed it. */
export function rowAt(part: Part, k: string, d: MotorDesign): Cure | null {
  const c = choicesOf(part, d).find((q) => q.key === k), f = c ? null : sizesOf(part, d, false).find((q) => q.key === k && !q.shut); if (!c && !f) return null;
  return c ? { key: k, part, choice: true, label: k === 'insert' ? 'Throat insert' : k === 'coneMat' ? 'Material of the cone' : k === 'closureMat' ? 'Material of the closure' : k === 'joint' ? 'Closure joint' : k === 'rear' ? 'Port at the nozzle end' : choiceOf(k).label, now: nameOf(c, d) } : { key: k, part, choice: false, label: k === 'insulation' ? 'Insulation' : k === 'endInsulation' ? 'Insulation at the ends' : k === 'hotInsulation' ? 'Insulation where the flame is early' : k === 'aftInsulation' ? 'Insulation at the nozzle end' : k === 'throatD' ? 'Throat' : k === 'insertT' ? 'Thickness of the insert' : k === 'tubeL' ? 'Tube length' : k === 'rear.share' ? 'Length of that port' : f!.label, now: k === 'tubeL' || k === 'rear.share' ? lengthOf(d, k)! : `${readSize(d, k)} ${f!.unit}`.trim() };
}
/** The rows for the two levels of thrust. With a port at the nozzle end its depth stands first, because that mends a weak start alone: the strip points to the first link, and that was the kind of the port. All the others stay named. */
const levelRowsFor = (d: MotorDesign): [Part, string][] => { const all = levelRows(d), deep = d.rear ? all.find((r) => r[1] === 'rear.slotD' || r[1] === 'rear.tipD') : undefined; return deep ? [deep, ...all.filter((r) => r !== deep)] : all; };
/** `ends`: where the case is hottest, if that is known: true is at the ends, false behind the charge. The insulation of the other place does not move the line. `weak`: the part that would go first, for the line on the burst pressure. A row that this motor does not have is left out, and so is one that the customer has fixed. */
export function curesOf(key: string, d: MotorDesign, weak: Weakest = 'case', ends?: boolean): Cure[] {
  const ways: [Part, string][] = key === 'boost' || key === 'sustain' ? levelRowsFor(d) : key === 'area' ? [...TURN.area, ...pieceRows(d)] : key !== 'burst' ? (TURN[key] ?? []) : weak === 'front' ? [['plug', weakSize(d) ?? 'front'], ['plug', 'front'], ['throat', 'throatD']] : weak === 'closure' ? [['closure', 'joint'], ['throat', 'throatD']] : [['case', 'wall'], ['throat', 'throatD']], out: Cure[] = [], tube = key === 'tail' && !!d.tubeL; // the tube is there already, so only its length is left to change
  for (const [part, k] of ways) {
    if ((k === 'aftInsulation' && (d.aftInsulation === undefined || ends === false)) || (tube && k === 'seat') || (key === 'area' && k === 'rear' && !d.rear)) continue; if (ends !== undefined && (key === 'heat' || key === 'skin') && (ends ? k === 'hotInsulation' || (k === 'insulation' && d.endInsulation !== undefined) : k === 'endInsulation')) continue;
    const row = rowAt(part, k, d); if (row) out.push(row);
  }
  return out;
}

// ---- the score as a table ----
/** `counts`: the weight that the customer gives it, in %, as the order shows it. `points`: 0 to 100. */
export interface ScoreRow { key: LineKey; name: string; counts: number; yours: string; rivals: string; points: number; better: boolean; say: string }
const bare = (s: string) => s.replace(' lost', '').replace('fewer than ', '< ');
/** What the customer weighs, line by line. For the heads of the table of bids too. */
export const WEIGHED: Record<LineKey, string> = { mass: 'What one motor weighs, ready to fire.', cost: 'What it costs to make one motor.', days: 'Working days until all motors are delivered.', reliability: 'How many motors would fail, as one in so many: by a hidden flaw, or because no two motors are the same. The inspections on Make lower it.' };
const SAY: Record<LineKey, (l: ScoreLine) => string> = {
  mass: () => WEIGHED.mass, cost: () => WEIGHED.cost, days: () => WEIGHED.days,
  reliability: (l) => `Of ${bare(l.said.rivals).replace(/^.*in /, '')} motors like the rival’s one would fail: by a hidden flaw, or because no two motors are the same. The inspections on Make lower it.`,
};
/** The score so far. `call`: the points of the first firing, or null before it. `bid`: the four lines together, 0 to 100. `total`: with the call, of 100. `share`: what the bid counts, in %; the call is the rest. */
export function scoreRows(o: Order, bid: Pick<Bid, 'mass' | 'cost' | 'days' | 'lost'>, call: number | null): { rows: ScoreRow[]; bid: number; share: number; total: number } {
  const lines = compare(o, bid), all = weighed(lines);
  return { rows: lines.map((l) => ({ key: l.key, name: l.name, counts: l.weight, yours: bare(l.said.yours), rivals: bare(l.said.rivals), points: l.points, better: l.better, say: `${SAY[l.key](l)} ${bare(l.said.full)} brings 100 points.` })), bid: Math.round(all), share: Math.round(100 * (1 - CALL_SHARE)), total: Math.round((1 - CALL_SHARE) * all + CALL_SHARE * (call ?? 0)) };
}
/** What the call is, for the same table. */
export const CALL_SAYS = `Before the first firing you say what the gauges will read. A number that is ${Math.round(100 * CALL_SPAN)}% off brings nothing.`;
