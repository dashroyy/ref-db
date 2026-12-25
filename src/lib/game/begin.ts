// The first ten minutes in words: the short tour, the list behind Guide, the hints that come once at their place, what to change for a line of the order that is missed, and what each line of the
// score means. No page in here, so that the tests can hold every word to what the game does. The pages are guide.ts (tour), howto.ts (list), tips.ts (hints) and scored.ts (score).
//
//   tourOf(sandbox)       the cards of the tour. With an order on the bench, and without one
//   HOWTO                 the rows of Guide: what somebody wants to do, how it is done, and the key by which the page knows where to go
//   TIPS                  one hint for each place
//   curesOf(key, d, weak) the choices and sizes that move a line of the order. It names them, and leaves the direction and the amount to the player
//   scoreRows(o, bid)     the score as a table: the player's number beside that of the rival, and a sentence for each

import { CALL_SPAN, type Bid, type Order } from './contract.ts';
import type { MotorDesign, Weak } from './motor.ts';
import { choiceOf, choicesOf, nameOf, readSize, sizesOf, lengthOf, type Part } from './options.ts';
import { levelRows, pieceRows } from './places.ts';
import { CALL_SHARE, compare, weighed, type LineKey, type ScoreLine } from './score.ts';

/** `at`: what the card stands beside, as the page finds it. '' is the middle of the window. */
export interface Card { at: string; title: string; text: string }
export const tourOf = (sandbox: boolean): Card[] => [
  { at: '', title: 'Rocket Design Simulator', text: 'Design a solid rocket motor for a customer, fire it on the range and deliver the batch. Four short cards show where things are.' },
  sandbox ? { at: '#card', title: 'Contract or sandbox', text: 'This is the sandbox: no order and no limits. Contract, beside it, holds an order from a customer, with the lines that the motor has to meet and the bid of a rival to beat.' }
    : { at: '#card', title: 'What the customer wants', text: 'This is the order: the lines that the motor has to meet, and the bid of a rival to beat. Sandbox, beside Contract, has no order and no limits.' },
  { at: '.right-pane', title: 'Change the motor', text: 'Click a part in the list on the left, or on the motor itself. Its choices and sizes are here. A row that ends in … opens a list. Undo takes every change back.' },
  sandbox ? { at: '#m-contract', title: 'Check it', text: 'On a contract, Check the design sets your motor against every line of the order. A line that it misses turns red, and says what to change.' }
    : { at: '#b-check', title: 'Check it', text: 'This sets your motor against every line of the order. A line that it misses turns red, and says what to change. Check as often as you like.' },
  { at: '#b-range', title: 'Fire it', text: 'Watch the motor burn on the range. When it meets every line of its order, deliver the batch: each motor is fired, and you get your points. Guide, at the top, has the rest.' },
];
/** The same words for a finger. `column`: the page stands in one column, as on a phone, so there is no left and no right. */
export const forTouch = (s: string, column = false) => { const t = s.replace('Click', 'Tap').replace(' The key / goes there.', ''); return !column ? t : t.replace('in the list on the left', 'in the list of parts').replace('in the left column, over the parts of the motor', 'under the picture, over the list of parts').replace('in the right column', 'under the list of parts'); };

export type Way = 'order' | 'check' | 'part' | 'port' | 'inside' | 'make' | 'range' | 'numbers' | 'study' | 'start' | 'board' | 'learn' | 'find' | 'tour';
export const HOWTO: { way: Way; want: string; how: string }[] = [
  { way: 'order', want: 'See what the customer wants', how: 'The lines to meet stand in the left column, over the parts of the motor.' },
  { way: 'check', want: 'Find out what a design misses', how: 'Check the design turns each missed line red and says what to change. Open the line to see how it was worked out.' },
  { way: 'part', want: 'Change a size or a material', how: 'Pick a part in the list or on the motor. Its rows stand in the right column. Simple has the few that decide most, Expert has all.' },
  { way: 'port', want: 'Change how the thrust runs', how: 'The shape of the hole in the charge decides it. The list shows the thrust of each shape in your motor.' },
  { way: 'inside', want: 'Look inside the motor', how: 'Show, over the picture, draws the burn map, the gas flow, the wear, the stress or the heat on it.' },
  { way: 'make', want: 'Say how it is made and inspected', how: 'Make shows what each choice costs, how many days it takes, and how many motors would be lost.' },
  { way: 'range', want: 'Fire it and deliver the batch', how: 'The first motor is fired with your call. Then the whole batch is fired, and the customer gives the points.' },
  { way: 'numbers', want: 'See every number and its working', how: 'Full results has them all, what a small change of each size would do, and saved designs side by side.' },
  { way: 'study', want: 'Find out what to change first', how: 'Study runs through one size, two sizes or a list of options, and shows which size moves a result most.' },
  { way: 'start', want: 'Start from another motor', how: 'Ready-made motors, drafts from the design helper, and the designs that you saved. They open in the sandbox.' },
  { way: 'board', want: 'Take another order', how: 'Contracts has the campaign, a new order each day, offers at three levels, and your company.' },
  { way: 'learn', want: 'Learn what each part does', how: 'Short lessons, each with a motor to put right and goals that are measured as you work.' },
  { way: 'find', want: 'Find a choice or a size by its name', how: 'Type a part of the name in the box over the picture. The key / goes there.' },
  { way: 'tour', want: 'Take the tour of the screen', how: 'Five short cards.' },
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
  impulse: [['charge', 'grainLength'], ['charge', 'port'], ['propellant', 'propellant']], area: [['charge', 'port'], ['charge', 'rear']], heat: [['insulation', 'insulation'], ['insulation', 'hotInsulation'], ['insulation', 'endInsulation']], nozzle: [['cone', 'exitD']], port: [['charge', 'port'], ['propellant', 'propellant'], ['throat', 'throatD']],
  length: [['charge', 'grainLength'], ['charge', 'port']], ash: [['propellant', 'propellant']], burnMin: [['charge', 'port'], ['propellant', 'propellant'], ['throat', 'throatD']], burnMax: [['charge', 'port'], ['propellant', 'propellant'], ['throat', 'throatD']],
  wear: [['throat', 'insert'], ['throat', 'throatD']], skin: [['insulation', 'insulation'], ['insulation', 'hotInsulation'], ['insulation', 'endInsulation']], tail: [['closure', 'seat'], ['closure', 'tubeL']], thrust: [['throat', 'throatD'], ['charge', 'port'], ['propellant', 'propellant']],
};
/** One row of the pane, as a line of the check names it. Null if this motor does not have it, or if the customer has fixed it. */
export function rowAt(part: Part, k: string, d: MotorDesign): Cure | null {
  const c = choicesOf(part, d).find((q) => q.key === k), f = c ? null : sizesOf(part, d, false).find((q) => q.key === k && !q.shut); if (!c && !f) return null;
  return c ? { key: k, part, choice: true, label: k === 'insert' ? 'Throat insert' : k === 'joint' ? 'Closure joint' : k === 'rear' ? 'Port at the nozzle end' : choiceOf(k).label, now: nameOf(c, d) } : { key: k, part, choice: false, label: k === 'insulation' ? 'Insulation' : k === 'endInsulation' ? 'Insulation at the ends' : k === 'hotInsulation' ? 'Insulation where the flame is early' : k === 'throatD' ? 'Throat' : k === 'tubeL' ? 'Tube length' : k === 'rear.share' ? 'Length of that port' : f!.label, now: k === 'tubeL' || k === 'rear.share' ? lengthOf(d, k)! : `${readSize(d, k)} ${f!.unit}`.trim() };
}
/** `ends`: where the case is hottest, if that is known: true is at the ends, false behind the charge. The insulation of the other place does not move the line. `weak`: the part that would go first, for the line on the burst pressure. A row that this motor does not have is left out, and so is one that the customer has fixed. */
export function curesOf(key: string, d: MotorDesign, weak: Weak = 'case', ends?: boolean): Cure[] {
  const ways: [Part, string][] = key === 'boost' || key === 'sustain' ? levelRows(d) : key === 'area' ? [...TURN.area, ...pieceRows(d)] : key !== 'burst' ? (TURN[key] ?? []) : weak === 'closure' ? [['closure', 'joint'], ['throat', 'throatD']] : [['case', 'wall'], ['throat', 'throatD']], out: Cure[] = [], tube = key === 'tail' && !!d.tubeL; // the tube is there already, so only its length is left to change
  for (const [part, k] of ways) {
    if ((tube && k === 'seat') || (key === 'area' && k === 'rear' && !d.rear)) continue; if (ends !== undefined && (key === 'heat' || key === 'skin') && (ends ? k === 'hotInsulation' || (k === 'insulation' && d.endInsulation !== undefined) : k === 'endInsulation')) continue;
    const row = rowAt(part, k, d); if (row) out.push(row);
  }
  return out;
}

// ---- the score as a table ----
/** `counts`: the weight that the customer gives it, in %, as the order shows it. `points`: 0 to 100. */
export interface ScoreRow { key: LineKey; name: string; counts: number; yours: string; rivals: string; points: number; better: boolean; say: string }
const bare = (s: string) => s.replace(' lost', '').replace('fewer than ', '< ');
/** What the customer weighs, line by line. For the heads of the table of bids too. */
export const WEIGHED: Record<LineKey, string> = { mass: 'One motor, loaded.', cost: 'What one motor of the batch costs to make.', days: 'Working days until the batch is delivered.', reliability: 'Motors that would fail, by a hidden flaw or the scatter, as one in so many. The inspections on Make lower it.' };
const SAY: Record<LineKey, (l: ScoreLine) => string> = {
  mass: () => WEIGHED.mass, cost: () => WEIGHED.cost, days: () => WEIGHED.days,
  reliability: (l) => `Of ${bare(l.said.rivals).replace(/^.*in /, '')} motors like the rival’s one would fail, by a hidden flaw or the scatter. The inspections on Make lower it.`,
};
/** The score so far. `call`: the points of the first firing, or null before it. `bid`: the four lines together, 0 to 100. `total`: with the call, of 100. `share`: what the bid counts, in %; the call is the rest. */
export function scoreRows(o: Order, bid: Pick<Bid, 'mass' | 'cost' | 'days' | 'lost'>, call: number | null): { rows: ScoreRow[]; bid: number; share: number; total: number } {
  const lines = compare(o, bid), all = weighed(lines);
  return { rows: lines.map((l) => ({ key: l.key, name: l.name, counts: l.weight, yours: bare(l.said.yours), rivals: bare(l.said.rivals), points: l.points, better: l.better, say: `${SAY[l.key](l)} ${bare(l.said.full)} brings 100 points.` })), bid: Math.round(all), share: Math.round(100 * (1 - CALL_SHARE)), total: Math.round((1 - CALL_SHARE) * all + CALL_SHARE * (call ?? 0)) };
}
/** What the call is, for the same table. */
export const CALL_SAYS = `You say what the first firing will measure, before it is fired. A number that is ${Math.round(100 * CALL_SPAN)}% off brings nothing.`;
