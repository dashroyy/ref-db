// The words for a charge that stands free in the gas: a rod in a tube, or a bundle of sticks. What its grid leaves open, what covers the wall, what to watch and what to do about it. No DOM.
import { freeAt } from '../grain.ts';
import { grainOd, segmentsOf, type MotorDesign } from './motor.ts';
import { isLoose } from './free.ts';
import { openOf } from './grid.ts';
import { LATE, bareCase } from './heat.ts';

const cm2 = (mm2: number, of = mm2) => `${(mm2 / 100).toFixed(of < 2e4 ? 1 : 0)} cm²`, kg = (v: number) => `${v.toFixed(v < 10 ? 2 : 1)} kg`, mm = (v: number) => `${v.toFixed(1)} mm`, cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** What stands free: 'the rod', 'the stick' or 'the 7 sticks'. */
export const looseName = (d: MotorDesign) => (d.port.kind === 'sticks' ? (d.port.sticks > 1 ? `the ${d.port.sticks} sticks` : 'the stick') : 'the rod');
/** Below this open area ÷ throat area the grid begins to be a throat of its own: at 1 the gas would be as fast between its bars as in the throat. A game value, and the review does not judge by it. */
export const OPEN_LEAST = 1.2;
/** The support grid in the panel of a part: its name, the topic page, and its results. */
export function gridPart(d: MotorDesign, mass: number): { name: string; page: string; rows: [string, string][] } {
  const o = openOf(d); return { name: 'Support grid', page: 'motor/propellant-grain', rows: !o ? [] : [['Holds', looseName(d)], ['Port at ignition', cm2(o.port)], ['Left open by the grid', cm2(o.open, o.port)], ['Open ÷ throat area', o.ratio.toFixed(2)], ['Mass', kg(mass)], ['Status', 'Game values, not checked']] };
}
/** How thick the propellant of a free body is, mm: what burns there before it is gone. */
export const freeWeb = (d: MotorDesign) => (isLoose(d) ? freeAt(d.port, 0).web : 0);
/** The wall of the tube round a rod, mm. */
const tubeWeb = (d: MotorDesign) => grainOd(d) / 2 - (d.port.kind === 'rod' ? d.port.boreD / 2 : 0), few = (d: MotorDesign) => d.port.kind === 'sticks' && d.port.sticks === 1, tips = (d: MotorDesign) => segmentsOf(d).ends;

/** What covers the insulation behind a loose charge, in sentences. */
export function coverSay(d: MotorDesign): string[] {
  if (d.port.kind === 'sticks') return [`${few(d) ? 'The stick covers' : 'The sticks cover'} no insulation. The whole wall round ${few(d) ? 'it' : 'them'} is in the hot gas from ignition, so the insulation has to last for the whole burn.`, 'The gas rushes past that wall as it does in a port, and not slowly, as behind a bonded charge. So it gives the wall more heat and wears the insulation more.'];
  const tube = tubeWeb(d), more = freeWeb(d) - tube, ends = tips(d); return [`Only the tube covers the insulation, until its wall of ${mm(tube)} has burned. The rod stands in the gas and protects nothing.${ends ? ` Where the tube burns at its end${ends > 1 ? 's' : ''}, the insulation is bare from ignition.` : ''}`, ...(ends ? [] : [`No charge burns quite evenly, so the flame counts as there in the last ${100 * LATE}% of the burn at the latest (a game value).`]), ...(more > 0.5 ? [`The rod still has ${mm(more)} to burn when the tube is gone. All of the wall is bare for that time.`] : [])];
}
/** What to do if the case gets too hot, in one sentence. */
export const coolSay = (d: MotorDesign) => `If the case gets too hot, make the insulation thicker, ${d.port.kind === 'sticks' ? `make the burn shorter with a thinner wall of the stick${few(d) ? '' : 's'}` : tips(d) ? 'leave out the burning ends' : freeWeb(d) > tubeWeb(d) + 0.5 ? 'make the rod thinner, so that it does not outlast the tube' : 'make the bore round the rod smaller, so that the tube covers the wall for longer'}, or take a case material with a higher limit.`;
/** The hint in the panel of the charge. */
export const heatHint = (d: MotorDesign) => `${coverSay(d)[0]} ${coolSay(d)}`;
/** Where the infrared picture of the case is warm early, and why. '' if nothing lies bare. */
export const bandSay = (d: MotorDesign) => (d.port.kind === 'sticks' ? ` The case is warm all along ${looseName(d)}: the insulation there is bare from ignition.` : !bareCase(d) ? '' : isLoose(d) ? ' Hot bands: bare insulation where the tube burns at its ends. Real bands are wider and cooler.' : ' Hot bands: bare insulation at gaps and burning ends. Real bands are wider and cooler.');
/** What the grid leaves of the port, and what to do if that is little. */
export function gridSay(d: MotorDesign): string {
  const o = openOf(d); return !o ? '' : `The support grid at the nozzle end leaves ${cm2(o.open, o.port)} of ${cm2(o.port)} open: ${o.ratio.toFixed(2)} times the throat area.${o.ratio < OPEN_LEAST ? ` Below ${OPEN_LEAST} times (a game value) the gas is nearly as fast between its bars as in the throat. ${d.port.kind === 'sticks' ? 'Use thinner sticks or a wider bore' : 'Use a thinner rod'}, or a smaller throat.` : ''}`;
}
/** How a loose charge burns: its webs, and why its area stays level. */
export function webSay(d: MotorDesign): string {
  if (d.port.kind === 'sticks') return `A stick burns on its outside and in its bore, so its web is a quarter of the difference between the two diameters: ${mm(freeWeb(d))}.`;
  const tube = tubeWeb(d), rod = freeWeb(d); return `There are two webs: the wall of the tube, ${mm(tube)}, and the radius of the rod, ${mm(rod)}. ${Math.abs(tube - rod) <= 0.5 ? 'They are gone together.' : rod > tube ? 'The rod burns on when the flame has reached the case.' : 'The rod is gone first, and the bore burns on alone.'}`;
}
export const levelSay = (d: MotorDesign) => `${d.port.kind === 'sticks' ? 'The bore of a stick grows as fast as its outside shrinks, so the burning area stays level until the end.' : 'The bore grows as fast as the rod shrinks, so the burning area stays level as long as both burn.'}${tips(d) ? ' Burning ends add area at the start, and it falls as they make the charge shorter.' : ''}`;
/** The room that the gas has beside the free bodies, as one round passage: 4 × its area ÷ the edge that burns, mm. */
export const passageOf = (d: MotorDesign, port: number) => (4 * port) / (freeAt(d.port, 0).perimeter + (d.port.kind === 'rod' ? Math.PI * d.port.boreD : 0));

/** Sticks never bring the flame to the case, so what happens when it gets there is told of the sticks. And a loose charge has no segments. */
const told = (d: MotorDesign, s: string, t = s.replace('the segments have burned out', 'the charge has burned out')) => (d.port.kind !== 'sticks' ? t : t.replace(/the flame (first )?reaches the case/g, (_, first?: string) => `the stick${few(d) ? '' : 's'} ${first ?? ''}burn${few(d) ? 's' : ''} through`));
type Found = Record<string, () => [is: number, decimals: number, unit: string, working: string[]]>;
/** The lines of the review for a loose charge: the sentences that speak of a bonded one are put right. */
export function inWords(d: MotorDesign, found: Found): void {
  const say = (key: string, to: (working: string[]) => string[]) => { const was = found[key]; found[key] = () => { const [is, k, unit, working] = was(); return [is, k, unit, to(working.map((t) => told(d, t)))]; }; };
  say('area', ([a]) => [a, webSay(d), levelSay(d)]); say('nozzle', (w) => w);
  say('heat', (w) => w.flatMap((t) => (!t.startsWith('Behind the charge:') ? [t] : [`${t.slice(0, t.indexOf(','))}.`, ...coverSay(d), coolSay(d)])));
  say('port', (w) => [...w, gridSay(d)]);
}
type Said = { key: string; say: string; how: string[] };
/** The rows of the results for a loose charge, in the same way. `port`: its area at ignition, mm². */
export function looseRows<R extends Said>(d: MotorDesign, port: number, rows: R[]): R[] {
  if (!isLoose(d)) return rows; const last = (r: Said, t: string) => [...r.how.slice(0, -1), t], own: Record<string, (r: Said) => Partial<Said>> = {
    web: (r) => ({ say: `${webSay(d)} ${r.say.slice(r.say.indexOf('Web ÷ rate'))}`, how: last(r, d.port.kind === 'sticks' ? 'Nothing is left over: a stick burns through all round at once.' : freeWeb(d) > tubeWeb(d) + 0.5 ? r.how[r.how.length - 1].replace('Sliver left', 'Rod left') : `Nothing is left over: the tube burns through all round at once${Math.abs(freeWeb(d) - tubeWeb(d)) <= 0.5 ? ', and the rod is gone with it' : ''}.`) }), shape: (r) => ({ how: last(r, `${levelSay(d)} Fast gas in a tight port adds pressure at the start.`) }),
    load: (r) => ({ say: 'More propellant in the same case gives more impulse, but it leaves the gas less room.', how: [`${d.port.kind === 'rod' ? 'A tube on the insulation, and a rod that stands free in it' : `${few(d) ? 'One stick, loose' : `${cap(looseName(d).slice(4))}, loose`} in the case`}${tips(d) ? `, with ${tips(d) === 1 ? 'a burning end' : 'burning ends'}` : ''}.`, ...r.how.slice(1)] }),
    port: (r) => ({ how: [...last(r, `The law of Mukunda and Paul was checked with ports of 20 to 90 mm. The room beside ${looseName(d)} counts here as one passage of ${passageOf(d, port).toFixed(0)} mm: 4 × its area ÷ the edge that burns.`), gridSay(d)] }),
  };
  return rows.map((r) => { const q = { ...r, ...own[r.key]?.(r) }; return { ...q, say: told(d, q.say), how: q.how.map((t) => told(d, t)) }; });
}

/** A size of a loose charge after a change, for the list of changes. The pieces keep room for each other and for the gas, so the step may be smaller than asked for, or another size gives way to it. null when there was no room at all. */
export function steppedSay(d: MotorDesign, e: MotorDesign, key: string): string | null {
  const a = d.port as unknown as Record<string, number>, b = e.port as unknown as Record<string, number>, mm = (v: number) => `${+v.toFixed(2)} mm`; if (Math.abs(b[key] - a[key]) < 1e-9) return null;
  const other = ([['boreD', 'bore'], ['rodD', 'rod'], ['stickD', 'each'], ['stickBore', 'bore']] as const).filter(([k]) => k !== key && a[k] !== undefined && Math.abs(b[k] - a[k]) > 1e-9).map(([k, name]) => `, ${name} ${mm(b[k])}`); return `${key === 'sticks' ? b[key] : mm(b[key])}${other.join('')}`;
}
