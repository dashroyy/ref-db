// The families of the case materials, for the head of their list in Simple: the first choice of the campaign was a list of 21 alloys by their trade names, and the idea behind the choice, strength for its
// weight and the heat that the metal stands, stood on the second tab and in the report. Five rows say it before any name: each family with two bars. No page in here.
//
//   familiesOf(options)   the families in the order of the list, each with how many it holds and its two bars, 0 to 1 against the best family
import { CASE_METALS } from './stock.ts';

export interface FamilyRow { group: string; n: number; /** Strength for its weight of its best member, against the best of all. */ light: number; /** The heat that its best member stands, against the best of all. */ heat: number; /** The names of those two members. */ lightest: string; hottest: string }
/** `maxT`: the temperature that a material stands, °C. Strength for its weight: what a welded or wound wall of it holds, for each kg (the seam counts). */
const lightOf = (k: string) => { const m = CASE_METALS[k]; return (m.uts * m.eff) / m.rho; };
export const FAMILIES_SAY = 'What counts in a case is strength for its weight, and the heat that it stands.', FAMILY_BARS = ['Strength for its weight', 'Heat it stands'] as const;
export function familiesOf(options: readonly { v: string; group?: string }[]): FamilyRow[] {
  const rows: FamilyRow[] = [], own = options.filter((o) => o.group && Object.hasOwn(CASE_METALS, o.v)); if (!own.length) return []; const top = Math.max(...own.map((o) => lightOf(o.v))), hot = Math.max(...own.map((o) => CASE_METALS[o.v].maxT));
  for (const o of own) { let r = rows.find((q) => q.group === o.group); if (!r) rows.push((r = { group: o.group!, n: 0, light: 0, heat: 0, lightest: '', hottest: '' })); r.n++; const l = lightOf(o.v) / top, t = CASE_METALS[o.v].maxT / hot; if (l > r.light) { r.light = l; r.lightest = CASE_METALS[o.v].name; } if (t > r.heat) { r.heat = t; r.hottest = CASE_METALS[o.v].name; } }
  return rows;
}
