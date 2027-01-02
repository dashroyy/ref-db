// Which words of the page have a small moving picture, and what it has to know. No page and no canvas in here: src/game/figures.ts draws them.
//   figureOf(label)      the picture of a word as it stands on the screen, or undefined. The words of the lines, of the rows of Simple, of the score, the call and the batch have one
//   nowOf(line, check)   the limit of a line for the foot of its picture, and the motor's own value once it has been checked: the same two numbers as in its row, and nothing about what to change
import type { Check, Line } from './contract.ts';
import { LINE_NAMES } from './linenames.ts';

/** The lines that an order can have, by their keys (linesOf in contract.ts). */
export const LINE_FIGURES = ['impulse', 'area', 'burst', 'heat', 'ring', 'nozzle', 'port', 'length', 'ash', 'burnMin', 'burnMax', 'wear', 'skin', 'boost', 'sustain', 'tail', 'thrust'] as const;
/** The rows of Simple, by their keys (FIRST in depth.ts). `shape` is the choice of the port, because `port` is a line. */
export const SIZE_FIGURES = ['propellant', 'shape', 'points', 'tipD', 'd', 'slots', 'slotD', 'rodD', 'boreD', 'sticks', 'stickD', 'arms', 'grainLength', 'caseOd', 'caseMat', 'front', 'wall', 'insulation', 'throatD', 'exitD', 'nozzles'] as const;
export const OTHER_FIGURES = ['score', 'call', 'batch'] as const;
export type FigureKey = (typeof LINE_FIGURES)[number] | (typeof SIZE_FIGURES)[number] | (typeof OTHER_FIGURES)[number];

/** The words as the page writes them. A word that means the same as a line or a row has its picture too, wherever it stands. */
const WORDS: Record<string, FigureKey> = {
  ...(Object.fromEntries(Object.entries(LINE_NAMES).map(([key, l]) => [l.name, key])) as Record<string, FigureKey>), // the plain names of the lines, and under them what engineers call these
  'Total impulse': 'impulse', Impulse: 'impulse', 'Burning area, max ÷ min': 'area', 'Burst ÷ maximum expected': 'burst', 'Case behind insulation': 'heat', 'Soak-back into the aft ring': 'ring', 'Ring at the nozzle end': 'ring', 'Exit ÷ outside pressure': 'nozzle', 'Port ÷ throat area': 'port', 'Length of the motor': 'length', 'Overall length': 'length',
  'Particles in the exhaust': 'ash', 'Action time': 'burnMin', 'Action time, at least': 'burnMin', 'Action time, at most': 'burnMax', 'Growth of the throat': 'wear', 'Outside of the case': 'skin', 'Boost ÷ sustain thrust': 'boost', 'Evenness of the sustain': 'sustain', 'Slim tail behind the case': 'tail', 'Peak thrust': 'thrust',
  Propellant: 'propellant', 'Port shape': 'shape', 'Star points': 'points', 'Tip diameter': 'tipD', Bore: 'd', Slots: 'slots', 'Slot tip diameter': 'slotD', 'Rod diameter': 'rodD', 'Bore around the rod': 'boreD', Sticks: 'sticks', 'Stick diameter': 'stickD', Arms: 'arms',
  'Charge length': 'grainLength', 'Case diameter': 'caseOd', 'Case material': 'caseMat', 'Front end': 'front', Wall: 'wall', Thickness: 'insulation', 'Throat diameter': 'throatD', 'Exit diameter': 'exitD', 'Number of nozzles': 'nozzles',
  'Your call': 'call', 'Motors lost': 'batch',
};
export const figureOf = (label: string): FigureKey | undefined => { const k = Object.hasOwn(WORDS, label) ? label : label.replace(/ (?=[≤≥\d]).*$/, ''); return Object.hasOwn(WORDS, k) ? WORDS[k] : undefined; };

/** What the foot of the picture of a line says. `by`: who sets the limit. `value` and `is` only after a check of the motor as it is now. */
export interface Now { by: string; limit: string; need: number; better: 'more' | 'less'; is?: number; value?: string; pass?: boolean }
export const nowOf = (l: Line, c?: Check, by = 'Contract'): Now => ({ by, limit: l.limit, need: l.need, better: l.better, ...(c ? { is: c.is, value: c.value, pass: c.pass } : {}) });
/** Where a value stands on the track at the foot, 0 to 1, with 0 at its left end: the limit has a fixed place, and the track is true to scale up to its end. */
export const LIMIT_AT = { more: 0.45, less: 0.6 };
export const placeOf = (n: Pick<Now, 'need' | 'better'>, v: number) => Math.min(1, Math.max(0, (LIMIT_AT[n.better] * v) / (n.need || 1)));

/** What the picture of the call has to know: the temperature of the firing, so that it shows the warmer or the colder motor. `only`: just how a call is scored, as beside the table of the score. */
export interface CallNow { tempC?: number; only?: 'score' }
/** What the picture of the score has to know: for each of the four things the player's value ÷ that of the rival, what it counts in %, and its points. `call`: the points of the first firing, or null before it. `lit`: the one that is asked about. `own`: these are the numbers of the player's bid, not an example. */
export interface ScoreNow { rows: { key: string; ratio: number; counts: number; points: number }[]; call?: number | null; own?: boolean; lit?: string }
export const scoreNow = (lines: { key: string; yours: number; rivals: number; weight: number; points: number }[], call: number | null = null, lit?: string): ScoreNow => ({ rows: lines.map((l) => ({ key: l.key, ratio: Number.isFinite(l.yours / l.rivals) ? +(l.yours / l.rivals).toFixed(4) : 1, counts: l.weight, points: +l.points.toFixed(1) })), call, own: true, ...(lit ? { lit } : {}) });
