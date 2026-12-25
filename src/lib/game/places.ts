// Where a piece of advice leads. The advice of score.ts is one sentence that names what usually helps; here each of its phrases is tied to the
// choice, the size or the page that it speaks of, so that the page can put a link on the words. A test sends the advice for many motors through it.
import { choiceOf, choicesOf } from './options.ts';
import { getField } from './contract.ts';
import { makeOf } from './make.ts';
import type { MotorDesign } from './motor.ts';
import type { Part } from './options.ts';

/** One place of the page: a choice or a size of a part, a group of the Make tab (`plan`: its bill and its dates), or the range. */
export interface Place { part?: Part; choice?: string; size?: string; make?: 'route' | 'look' | 'proof' | 'charge' | 'plan' | 'dates'; call?: boolean }

/** The phrases of the advice, the longer ones before those that are a part of them. */
const PHRASES: [RegExp, Place][] = [
  [/made beside the case, loose or potted/, { part: 'charge', choice: 'mount' }],
  [/thick only where the flame comes early|thick insulation everywhere/, { part: 'insulation', choice: 'zones' }],
  [/insulation that (?:holds even behind a crack|is only as thick as it must be)|(?:thicker|more) insulation(?: there)?/, { part: 'insulation', size: 'insulation' }],
  [/a slightly longer charge/, { part: 'charge', size: 'grainLength' }],
  [/a little more propellant in the same length|a round bore(?: from end to end)?/, { part: 'charge', choice: 'port' }],
  [/a propellant with more impulse for each kg/, { part: 'propellant', choice: 'propellant' }],
  [/a (?:tougher metal|case with more strength for its weight|case that stands more heat)/, { part: 'case', choice: 'caseMat' }],
  [/a (?:slightly )?thicker wall|more margin in the wall|no more wall/, { part: 'case', size: 'wall' }],
  [/an X-ray of the charge|a borescope besides the X-ray/, { make: 'charge' }],
  [/a look into the port with a borescope/, { make: 'charge' }],
  [/an inspection of the case|a better inspection/, { make: 'look' }],
  [/a milder proof test|no proof test|a proof test/, { make: 'proof' }],
  [/a cheaper route for the case/, { make: 'route' }],
  [/the largest parts of your bill/, { make: 'plan' }],
  [/the step that the date waits for|The Make tab shows them/, { make: 'dates' }],
  [/your call/, { call: true }],
];
export interface Bit { t: string; to?: Place }
/** The advice in pieces: plain words, and words that lead somewhere. Each place is linked once. */
export function placesIn(text: string): Bit[] {
  const found: { at: number; t: string; to: Place }[] = [];
  for (const [re, to] of PHRASES) { const m = re.exec(text); if (m && !found.some((f) => m.index < f.at + f.t.length && f.at < m.index + m[0].length)) found.push({ at: m.index, t: m[0], to }); }
  const out: Bit[] = []; let at = 0; for (const f of found.sort((a, b) => a.at - b.at)) { if (f.at > at) out.push({ t: text.slice(at, f.at) }); out.push({ t: f.t, to: f.to }); at = f.at + f.t.length; }
  if (at < text.length) out.push({ t: text.slice(at) }); return out;
}
/** What a design has at a place, to see whether the advice has been taken. The bill, the schedule and the call are nothing that a design has. */
export const valueAt = (d: MotorDesign, to: Place): string => (to.choice ? choiceOf(to.choice).now(d) : to.size ? String(getField(d, to.size)) : to.make && to.make !== 'plan' && to.make !== 'dates' ? String(makeOf(d)[to.make]) : '');
export const valuesOf = (d: MotorDesign, text: string): string[] => placesIn(text).flatMap((b) => (b.to ? [valueAt(d, b.to)] : []));

/** What moves a line of a check most, the first one first. `ends`: the case is hottest at the ends and not behind the charge. */
export function moversOf(key: string, d: MotorDesign, ends = false): { word: string; to: Place }[] {
  const wall = { word: 'Wall', to: { part: 'case', size: 'wall' } as Place }, throat = { word: 'Throat', to: { part: 'throat', size: 'throatD' } as Place }, port = { word: 'Port shape', to: { part: 'charge', choice: 'port' } as Place }, long = { word: 'Charge length', to: { part: 'charge', size: 'grainLength' } as Place };
  const liner = ends ? { word: 'Insulation at the ends', to: { part: 'insulation', size: 'endInsulation' } as Place } : { word: 'Insulation', to: { part: 'insulation', size: 'insulation' } as Place }, mix = { word: 'Propellant', to: { part: 'propellant', choice: 'propellant' } as Place }, cone = { word: 'Exit diameter', to: { part: 'cone', size: 'exitD' } as Place }, metal = { word: 'Case material', to: { part: 'case', choice: 'caseMat' } as Place };
  const early = !ends && d.hotInsulation ? [{ word: 'Insulation where the flame is early', to: { part: 'insulation', size: 'hotInsulation' } as Place }] : []; // the thick places have a size of their own, and mostly they are the hottest
  return ({ impulse: [long, port], area: [port], burst: [wall, throat], heat: [...early, liner, metal], hotwall: [...early, liner, wall], port: [port, throat], nozzle: [cone, throat], range: [throat, mix], steady: [throat], closure: d.joint === 'flange' || !d.joint ? [{ word: 'Joint', to: { part: 'closure', choice: 'joint' } }] : [wall, { word: 'Joint', to: { part: 'closure', choice: 'joint' } }], length: [long], ash: [mix], burnMin: [mix, throat], burnMax: [mix, throat], wear: [{ word: 'Throat insert', to: { part: 'throat', choice: 'insert' } }], skin: [...early, liner], thrust: [throat, port], boost: choicesOf('charge', d).some((c) => c.key === 'rear') ? [{ word: 'Port at the nozzle end', to: { part: 'charge', choice: 'rear' } }] : [port] /* sticks, a rod or a charge without a port have no second shape */, sustain: [port], tail: [d.tubeL ? { word: 'Tube length', to: { part: 'closure', size: 'tubeL' } } : { word: 'Place of the nozzle', to: { part: 'closure', choice: 'seat' } }] } as Record<string, { word: string; to: Place }[]>)[key] ?? [];
}
