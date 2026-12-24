// A propellant of the player's own: a listed one with other numbers, under a name. The design carries the numbers and the name, so it fires the
// same wherever it is opened. The list of them is kept in the browser (src/game/mixes.ts). They are for the sandbox: toContract puts the listed
// numbers back, and the weekly table takes no motor with others.
//
//   mixOf(design)                 its numbers and their name, or null if they are those of the list
//   useMix(design, own)           the motor with this one
//   readMixes(text)               the list that the browser kept, each number held in its range
//   keepMix, putMix, renameMix, dropMix   the list after a change
//   withMixes(choice, list, design)       the choice of the propellant with the player's own above the listed ones
import { SANDBOX, choose, getField, readDesign } from './contract.ts';
import { freeName } from './link.ts';
import { propOf, type MotorDesign } from './motor.ts';
import { LONGEST, cleanName } from './naming.ts';
import type { Choice, Option } from './options.ts';

/** `base`: the listed propellant that it was made from. What is not in `burn` and `mix` is still that of the base: its smoke, its wear of the throat and its answer to the temperature. */
export interface OwnMix { name: string; base: string; burn?: MotorDesign['burn']; mix?: MotorDesign['mix'] }
export const MOST_OWN = 12, UNNAMED_MIX = 'Own propellant';
const numbersOf = (d: MotorDesign) => ['r7', 'n', 'rhoP', 'cStar', 'tFlame', 'gamma'].map((k) => getField(d, k)), same = (a: MotorDesign, b: MotorDesign) => { const x = numbersOf(a), y = numbersOf(b); return x.every((v, i) => Math.abs(v - y[i]) < 1e-9); };

export function mixOf(d: MotorDesign): OwnMix | null {
  const base = d.propellant ?? 'a'; if ((!d.burn && !d.mix) || same(d, choose(d, 'propellant', base))) return null;
  return { name: d.mixName ?? '', base, ...(d.burn ? { burn: { ...d.burn } } : {}), ...(d.mix ? { mix: { ...d.mix } } : {}) };
}
export const useMix = (d: MotorDesign, m: OwnMix): MotorDesign => ({ ...choose(d, 'propellant', m.base), ...(m.burn ? { burn: { ...m.burn } } : {}), ...(m.mix ? { mix: { ...m.mix } } : {}), ...(m.name ? { mixName: m.name } : {}) });
/** The same numbers on the same base, whatever the names. */
export const sameMix = (a: OwnMix, b: OwnMix) => a.base === b.base && same(useMix(SANDBOX, a), useMix(SANDBOX, b));

/** An entry that is broken is left out, and does not spoil the others. */
export function readMixes(text: string | null): OwnMix[] {
  let all: unknown; try { all = JSON.parse(text ?? '[]'); } catch { return []; } if (!Array.isArray(all)) return [];
  let out: OwnMix[] = []; for (const v of all) { const s = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, d = readDesign({ ...SANDBOX, propellant: s.base, burn: s.burn, mix: s.mix, mixName: s.name }), m = d && mixOf(d); if (m?.name) out = keepMix(out, m).all; } return out;
}
/** This name, or the next that is free. A long one gives up its end for the number, because a name that is longer than cleanName allows would be cut when a design with it is read. */
const nextName = (name: string, all: OwnMix[]): string => { let as = freeName(name, all); for (let most = LONGEST - 2; cleanName(as) !== as; most--) as = freeName(`${cleanName(name, most)} 2`, all); return as; };
/** One more, under its own name or the next that is free. `as` is that name, or null if the list is full. */
export function keepMix(all: OwnMix[], m: OwnMix): { all: OwnMix[]; as: string | null } { if (all.length >= MOST_OWN) return { all, as: null }; const as = nextName(cleanName(m.name) || UNNAMED_MIX, all); return { all: [...all, { ...m, name: as }], as }; }
/** Other numbers under the same name. */
export const putMix = (all: OwnMix[], m: OwnMix): OwnMix[] => all.map((q) => (q.name === m.name ? m : q));
export function renameMix(all: OwnMix[], from: string, to: string): { all: OwnMix[]; as: string } { const name = cleanName(to), as = name && name !== from ? nextName(name, all.filter((q) => q.name !== from)) : from; return { all: all.map((q) => (q.name === from ? { ...q, name: as } : q)), as }; }
export const dropMix = (all: OwnMix[], name: string): OwnMix[] => all.filter((q) => q.name !== name);

/** The option of each is `own0`, `own1` … A named one that only this design has, from a link for example, stands among them too. */
export function withMixes(c: Choice, all: OwnMix[], d: MotorDesign): Choice {
  if (c.key !== 'propellant') return c; const mine = mixOf(d), at = (list: OwnMix[], m: OwnMix | null) => (m?.name ? list.findIndex((q) => q.name === m.name && sameMix(q, m)) : -1), list = mine?.name && at(all, mine) < 0 ? [mine, ...all] : all; if (!list.length) return c;
  const now = (q: MotorDesign) => { const i = at(list, mixOf(q)); return i < 0 ? c.now(q) : `own${i}`; }, own = list.map((m, i): Option => ({ v: `own${i}`, name: m.name, group: 'Your own', why: `Propellant ${m.base.toUpperCase()} with your numbers.`, price: m === mine ? 'Only this design has it: it is not on your list yet.' : 'A contract allows only the listed propellants.', made: propOf(useMix(d, m)), base: m.base }));
  return { ...c, options: [...own, ...c.options.map((o) => ({ ...o, group: 'Listed' }))], now, set: (q, v) => { if (now(q) === v) return q; const m = /^own\d+$/.test(v) ? list[+v.slice(3)] : null; return m ? useMix(q, m) : choose(q, 'propellant', v); } };
}
