// What the machines of a workshop change, as factors on numbers that the shop has already: £ and days of its steps, how many flaws a route leaves, how much a
// wall scatters, and how small a flaw an inspection finds. No floor is the standard shop, in which the rival and the weekly table are always worked out, and
// it gives every number to the last bit as it was. The machines themselves are in workshop.ts.

import type { ChargeLook, Look, RouteKey } from './make.ts';

/** `£…`: money. `d…`: days of a step (the key of plan.ts), or of an inspection. `flaws`: how many a route leaves; for a wound case, how many are knocked. `scatter`: of the wall. `sees`: the depth of flaw that is found 9 times out of 10. */
export type Lever = `£tool.${RouteKey}` | `£work.${RouteKey}` | `flaws.${RouteKey}` | `scatter.${RouteKey}` | `d.tool.${RouteKey}` | `d.case.${RouteKey}` | `£look.${'pt' | 'rt' | 'ut' | 'bore'}` | `d.look.${'pt' | 'rt' | 'ut' | 'bore'}` | `sees.${'rt' | 'ut'}`
  | '£tools' | '£repair' | '£rig' | '£proof' | '£lining' | '£closures' | '£assembly' | 'd.tools' | 'd.stock' | 'd.blank' | 'd.core' | 'd.line' | 'd.cast' | 'd.fit' | 'd.proof' | 'd.repair';
/** `key`: the machines, for whatever is kept under a key. `by`: the factors; what is not named stays as it is. */
export interface Floor { key: string; by: Partial<Record<Lever, number>> }
/** The factor on one number. 1 in the standard shop, and a number times 1 is that number. */
export const by = (f: Floor | undefined, k: Lever): number => f?.by[k] ?? 1;

type Parts = readonly (readonly ['pt' | 'rt' | 'ut' | 'bore', number])[];
/** One number of an inspection: `both` has a part for each of its two methods, and each goes with its own machine. */
const shared = (f: Floor | undefined, what: '£look' | 'd.look', whole: number, parts: Parts): number => { if (!f) return whole; const sum = parts.reduce((s, [, v]) => s + v, 0); return sum > 0 ? (whole * parts.reduce((s, [k, v]) => s + v * by(f, `${what}.${k}`), 0)) / sum : whole; };
const EYES: Record<Look, Parts[number][0][]> = { none: [], pt: ['pt'], rt: ['rt'], ut: ['ut'], both: ['rt', 'ut'], ct: [] /* a scan is sent out: no machine of the workshop makes it yet */ }, SEEN: Record<ChargeLook, Parts[number][0][]> = { none: [], bore: ['bore'], xray: ['rt'], both: ['bore', 'rt'] };
/** What an inspection of the cases or the charges costs or takes. `whole`: in the standard shop; `of`: the same for one method alone. */
export const looking = (f: Floor | undefined, what: '£look' | 'd.look', look: Look, whole: number, of: (l: Look) => number) => shared(f, what, whole, EYES[look].map((e) => [e, of(e as Look)]));
export const seeing = (f: Floor | undefined, what: '£look' | 'd.look', look: ChargeLook, whole: number, of: (l: ChargeLook) => number) => shared(f, what, whole, SEEN[look].map((e) => [e, of(e === 'rt' ? 'xray' : 'bore')]));
