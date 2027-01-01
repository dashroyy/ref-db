// The one line at the top of the report of a delivery: what decided the medal. It stood far down the page, under the table of the score, and a player who had just got a medal did not scroll to it.
//
//   decidedOf(score, mission)   what decided it, the word of the page that goes with it (its meaning and its picture are one rest of the pointer away), and one short sentence
//
// For an order of the campaign that is its decision (campaign.ts): the thing that the order was written about. For every other order it is the line of the score that left most points, the call among them. A batch that
// came back was decided by the motors that were lost. No page in here.
import { CALL_SHARE, type Score, type ScoreLine } from './score.ts';
import { SCORE_NAMES } from './linenames.ts';

/** The phases of the campaign whose one decision is made on Make, with what it is about (as campaign.ts calls it in the report). The page of Make says so at its head: a first draft that meets every line gives no other sign of where the work is. */
export const ON_MAKE: Record<string, string> = { size: 'the flaw that nobody saw', make: 'what is made only once', spec: 'the checks before delivery' };
/** The one decision of each order of the campaign, for the strip and for the card on the bench, before the report tells it: what it is about (as campaign.ts calls it), the row of the motor that it is made in (a choice by its
 * key), or that it is made on Make, or neither: then it is a matter of the whole motor and has no row of its own. A first draft that meets every line gave no sign of where the work is. */
export interface Decision { what: string; choice?: string; make?: boolean }
export const DECISIONS: Record<string, Decision> = {
  select: { what: 'the material of the case', choice: 'caseMat' }, motor: { what: 'the shape of the charge', choice: 'port' }, size: { what: ON_MAKE.size, make: true }, feature: { what: 'the joint of the closure', choice: 'joint' },
  verify: { what: 'the coldest and the hottest day' }, detail: { what: 'the scatter from motor to motor' }, make: { what: ON_MAKE.make, make: true }, spec: { what: ON_MAKE.spec, make: true }, '': { what: 'all eight decisions' },
};
/** For the chip on the card of the contract: the name of the phase and the decision, as one short line. */
export const decisionSays = (name: string, d: Decision) => `${name}: ${d.what}`;
/** `mark`: the question of a campaign order is answered, or still open. `more`: the report says more about it further down. */
export interface Decided { what: string; word: string; say: string; mark?: 'ok' | 'open'; more: boolean }
/** The word of the page for the decision of each phase of the campaign, by the key of the phase ('' is the last order). Each has its meaning in words.ts, and a picture where there is one. */
export const DECIDED_WORDS: Record<string, string> = { select: 'Case material', motor: 'Port shape', size: 'Flaw in the case', feature: 'Joint', verify: 'Conditioning', detail: 'Motors lost', make: 'Working days', spec: 'Motors lost', '': 'Points' };
// by the names of the contract's card (SCORE_NAMES in linenames.ts): the strip and the bench say “delivery” and “failures”, and the report said “the days” and “the motors that were lost” for the same two lines
const LINES: Record<ScoreLine['key'], [what: string, word: string]> = { mass: [`the ${SCORE_NAMES.mass}`, 'Total mass'], cost: [`the ${SCORE_NAMES.cost}`, 'Cost of one motor'], days: [`the ${SCORE_NAMES.days}`, 'Working days'], reliability: [`the ${SCORE_NAMES.reliability}`, 'Motors lost'] };
/** The same while the cause of a lost motor is still open: what it was about, and not how it went, which could give the cause away. The line was left out then, so whoever lost a motor never read what the contract had been about. */
export const sealedDecided = (d: Decided): Decided => (d.more ? { what: d.what, word: d.word, say: 'How you did is told with the cause of what was lost.', more: true } : d);
export function decidedOf(s: Pick<Score, 'state' | 'lines' | 'call'>, mission?: { phase: string; what: string; answered: boolean } | null): Decided {
  if (s.state !== 'accepted') return { what: 'the motors that were lost', word: 'Motors lost', say: 'More were lost than this customer takes, so the batch came back.', more: true };
  if (mission) return { what: mission.what, word: DECIDED_WORDS[mission.phase] ?? 'Points', say: mission.answered ? 'You answered it.' : 'It is still open.', mark: mission.answered ? 'ok' : 'open', more: true };
  const left = s.lines.map((l) => ({ what: LINES[l.key][0], word: LINES[l.key][1], left: ((1 - CALL_SHARE) * l.weight * (100 - l.points)) / 100, of: (1 - CALL_SHARE) * l.weight })), call = { what: 'your call', word: 'Your call', left: (CALL_SHARE * (100 - s.call)), of: 100 * CALL_SHARE }, most = [...left, call].sort((a, b) => b.left - a.left)[0];
  return { what: most.what, word: most.word, say: most.left < 0.5 ? 'Hardly a point was left anywhere.' : `Most points were left there: ${Math.round(most.left)} of the ${Math.round(most.of)} that it can bring.`, more: false };
}
