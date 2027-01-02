// Where a piece of advice leads. The advice of score.ts is one sentence that names what usually helps; here each of its phrases is tied to the
// choice, the size or the page that it speaks of, so that the page can put a link on the words. A test sends the advice for many motors through it.
import { CHOICES, choiceOf, choicesOf } from './options.ts';
import { FIELDS, LATER, fieldsOf, getField } from './contract.ts';
import { MAKE_WORDS, choiceWord } from './costways.ts';
import { makeOf } from './make.ts';
import { sizeWord } from './most.ts';
import type { MotorDesign } from './motor.ts';
import type { Part } from './options.ts';

/** One place of the page: a choice or a size of a part, a group of the Make tab (`plan`: its bill and its dates), or the range. */
export interface Place { part?: Part; choice?: string; /** The option at which its list opens, tried. */ v?: string; size?: string; make?: 'route' | 'look' | 'hip' | 'proof' | 'charge' | 'plan' | 'dates'; call?: boolean }

/** The phrases of the advice, the longer ones before those that are a part of them. */
const PHRASES: [RegExp, Place][] = [
  [/made beside the case, loose or potted/, { part: 'charge', choice: 'mount' }],
  [/thick only where the flame comes early|thick insulation everywhere/, { part: 'insulation', choice: 'zones' }],
  [/insulation that (?:holds even behind a crack|is only as thick as it must be)|(?:thicker|more) insulation(?: there)?/, { part: 'insulation', size: 'insulation' }],
  [/a slightly longer charge/, { part: 'charge', size: 'grainLength' }],
  [/a little more propellant in the same length|a round bore(?: from end to end)?/, { part: 'charge', choice: 'port' }],
  [/a propellant with more push for each kg/, { part: 'propellant', choice: 'propellant' }],
  [/a (?:tougher metal|case with more strength for its weight|case that stands more heat)/, { part: 'case', choice: 'caseMat' }],
  [/a (?:slightly )?thicker wall|more margin in the wall|no more wall/, { part: 'case', size: 'wall' }],
  [/an X-ray of the charge|a borescope besides the X-ray/, { make: 'charge' }],
  [/a look into the port with a borescope/, { make: 'charge' }],
  [/an inspection of the case|a better inspection/, { make: 'look' }],
  [/hot isostatic pressing/, { make: 'hip' }],
  [/a milder proof test|no proof test|a proof test/, { make: 'proof' }],
  [/a cheaper route for the case/, { make: 'route' }],
  [/the largest parts of your bill/, { make: 'plan' }],
  [/the step that the date waits for|The Make tab shows them/, { make: 'dates' }],
  [/your call/, { call: true }],
  // the big step of a contract (bigstep.ts)
  [/a wound fibre case/, { part: 'case', choice: 'caseMat', v: 'carbon' }],
  [/a case of 4130 steel/, { part: 'case', choice: 'caseMat', v: 's4130' }],
  [/turned from bar/, { make: 'route' }],
  [/a round hole in the charge/, { part: 'charge', choice: 'port', v: 'circular' }],
  [/slots at the nozzle end(?=, set deeper slots|\. (?:Still to take|Now mend)|, ✓)/, { part: 'charge', choice: 'rear', v: 'slots' }],
  [/deeper slots/, { part: 'charge', size: 'rear.slotD' }],
];
/** The rows by their names on the page, as the report writes them with what to do in brackets: “Charge length (shorter: +7.9)” (pays.ts). Made when they are first asked for. */
let named: [RegExp, Place][] | null = null;
const rowNames = () => (named ??= ([...Object.entries(MAKE_WORDS).map(([make, word]) => [word, { make }]), ...CHOICES.flatMap((c) => (c.key === 'draft' ? [] : [[choiceWord(c), { part: c.part, choice: c.key }]])), ...[...FIELDS, ...LATER].flatMap((f) => (f.sandbox || f.part === 'motor' ? [] : [[sizeWord(f), { part: f.part, size: f.key }]]))] as [string, Place][]).map(([word, to]) => [new RegExp(`${word.replace(/[()?*+.]/g, '\\$&')}(?= \\()`), to]));
export interface Bit { t: string; to?: Place }
/** The advice in pieces: plain words, and words that lead somewhere. Each place is linked once. */
export function placesIn(text: string): Bit[] {
  const found: { at: number; t: string; to: Place }[] = [];
  for (const [re, to] of [...PHRASES, ...rowNames()]) { const m = re.exec(text); if (m && !found.some((f) => m.index < f.at + f.t.length && f.at < m.index + m[0].length)) found.push({ at: m.index, t: m[0], to }); }
  const out: Bit[] = []; let at = 0; for (const f of found.sort((a, b) => a.at - b.at)) { if (f.at > at) out.push({ t: text.slice(at, f.at) }); out.push({ t: f.t, to: f.to }); at = f.at + f.t.length; }
  if (at < text.length) out.push({ t: text.slice(at) }); return out;
}
/** What a design has at a place, to see whether the advice has been taken. The bill, the schedule and the call are nothing that a design has. */
export const valueAt = (d: MotorDesign, to: Place): string => (to.choice ? choiceOf(to.choice).now(d) : to.size ? String(getField(d, to.size)) : to.make && to.make !== 'plan' && to.make !== 'dates' ? String(makeOf(d)[to.make]) : '');
export const valuesOf = (d: MotorDesign, text: string): string[] => placesIn(text).flatMap((b) => (b.to ? [valueAt(d, b.to)] : []));

/** A charge in pieces that burn at their ends too: how long each piece is decides how even the burning area stays, more than the bore does. */
export const pieceRows = (d: MotorDesign): [Part, string][] => (d.ends && fieldsOf(d, false).some((f) => f.key === 'segments') ? [['charge', 'segments'], ['charge', 'grainLength']] : []);
/** The rows that move the two levels of thrust, and how even they are. Without a port of its own at the nozzle end that is the first thing to choose. With one, its length and its depth move them most, then the number and the
 *  width of its slots, and the exponent of the propellant: with a high one the pressure follows the burning area more. Worked out over 28 motors, and tests/game-movers.test.ts holds every list here against the model. */
export function levelRows(d: MotorDesign): [Part, string][] {
  const pieces = pieceRows(d); if (!d.rear) return [['charge', 'rear'], ['charge', 'port'], pieces[0] ?? ['propellant', 'propellant']]; // in pieces it cannot have a second port, so their number stands beside it
  const has = new Set(fieldsOf(d, false).map((f) => f.key)); return [['charge', 'rear'], ...['share', 'slotD', 'tipD', 'd', 'slots', 'points', 'slotW'].map((k) => `rear.${k}`).filter((k) => has.has(k)).map((k): [Part, string] => ['charge', k]), ['charge', 'port'], ['propellant', 'propellant']];
}
/** What moves a line of a check most, the first one first. `ends`: the case is hottest at the ends and not behind the charge. */
export function moversOf(key: string, d: MotorDesign, ends = false): { word: string; to: Place }[] {
  const wall = { word: 'Wall', to: { part: 'case', size: 'wall' } as Place }, throat = { word: 'Throat', to: { part: 'throat', size: 'throatD' } as Place }, port = { word: 'Port shape', to: { part: 'charge', choice: 'port' } as Place }, long = { word: 'Charge length', to: { part: 'charge', size: 'grainLength' } as Place };
  const liner = ends ? { word: 'Insulation at the ends', to: { part: 'insulation', size: 'endInsulation' } as Place } : { word: 'Insulation', to: { part: 'insulation', size: 'insulation' } as Place }, mix = { word: 'Propellant', to: { part: 'propellant', choice: 'propellant' } as Place }, cone = { word: 'Exit diameter', to: { part: 'cone', size: 'exitD' } as Place }, metal = { word: 'Case material', to: { part: 'case', choice: 'caseMat' } as Place };
  const behind = { word: 'Port at the nozzle end', to: { part: 'charge', choice: 'rear' } as Place }, stuff = { word: 'Kind of insulation', to: { part: 'insulation', choice: 'insul' } as Place }, name: Record<string, string> = { rear: behind.word, port: port.word, propellant: mix.word, 'rear.share': 'Length of that port', grainLength: long.word };
  const size = (k: string) => fieldsOf(d, false).find((f) => f.key === k), rows = (all: [Part, string][]) => all.filter(([part, k]) => size(k) || choicesOf(part, d).some((c) => c.key === k)) /* sticks, a rod or a charge without a port have no second shape */.map(([part, k]) => ({ word: name[k] ?? size(k)!.label, to: (size(k) ? { part, size: k } : { part, choice: k }) as Place })), levels = rows(levelRows(d));
  const early = !ends && d.hotInsulation ? [{ word: 'Insulation where the flame is early', to: { part: 'insulation', size: 'hotInsulation' } as Place }] : []; // the thick places have a size of their own, and mostly they are the hottest
  const tail = ends && d.aftInsulation ? [{ word: 'Insulation at the nozzle end', to: { part: 'insulation', size: 'aftInsulation' } as Place }] : [];
  return ({ impulse: [long, port, mix], area: d.rear ? [port, behind] : [port, ...rows(pieceRows(d))], burst: [wall, throat], heat: [...early, liner, ...tail, stuff, metal], ring: [{ word: 'Insert thickness', to: { part: 'throat', size: 'insertT' } }, { word: 'Cone material', to: { part: 'cone', choice: 'coneMat' } }, { word: 'Closure material', to: { part: 'closure', choice: 'closureMat' } }], hotwall: [...early, liner, ...tail, stuff, wall], port: [port, mix, throat], nozzle: [cone, throat], range: [throat, mix], steady: [throat], closure: d.joint === 'flange' || !d.joint ? [{ word: 'Joint', to: { part: 'closure', choice: 'joint' } }] : [wall, { word: 'Joint', to: { part: 'closure', choice: 'joint' } }], length: [long, port], ash: [mix], burnMin: [port, mix, throat], burnMax: [port, mix, throat], wear: [{ word: 'Throat insert', to: { part: 'throat', choice: 'insert' } }, throat, mix], skin: [...early, liner, ...tail, stuff], thrust: [port, mix, throat], boost: levels, sustain: levels, tail: [d.tubeL ? { word: 'Tube length', to: { part: 'closure', size: 'tubeL' } } : { word: 'Place of the nozzle', to: { part: 'closure', choice: 'seat' } }] } as Record<string, { word: string; to: Place }[]>)[key] ?? [];
}
/** The other way round: the line of an order that a size moves most, or null. `moversOf` names the strongest row first, so the line that has it highest in its list wins. */
export function lineOfSize(size: string, d: MotorDesign): string | null {
  let best: string | null = null, at = Infinity; for (const key of ['burst', 'impulse', 'nozzle', 'heat']) { const i = size === 'endInsulation' || size === 'aftInsulation' ? (key === 'heat' ? 0 : -1) : moversOf(key, d).findIndex((m) => m.to.size === size); if (i >= 0 && i < at) { best = key; at = i; } } return best;
}
