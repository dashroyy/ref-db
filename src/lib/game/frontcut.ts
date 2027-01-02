// The finite-element models have a dome in front (shell.ts). A motor with another front end is shown without it: the front is worked out by hand formulas, so nothing that the model says about its dome, or about the
// tube as far as the dome bends it, is said of that motor. The picture draws the real front there in plain grey (frontMetal in geometry.ts).
import { frontShape } from './front.ts';
import { placeOf as placeIn, type CaseModel } from './shell.ts';

/** What is left out of a model: 1 for each such element of the case, and where the rest begins, x in the lengths of a 200 mm case. */
export interface Cut { skip: Uint8Array; x: number }
const BOSS = 0, DOME = 1, TUBE = 2, made = new WeakMap<CaseModel, Cut>();
/** null for a motor whose front is the dome of the model. */
export function cutOf(c: CaseModel): Cut | null {
  const q = frontShape(c.d); if (!q) return null; const was = made.get(c); if (was) return was;
  const { el, x, group } = c.mesh, n = el.length / 8, skip = new Uint8Array(n), mid = (e: number) => (x[el[8 * e]] + x[el[8 * e + 1]] + x[el[8 * e + 2]] + x[el[8 * e + 3]]) / 4, ends = (e: number) => Math.max(...[0, 1, 2, 3].map((k) => x[el[8 * e + k]]));
  let dome = -Infinity; for (let e = 0; e < n; e++) if (group[e] === DOME) dome = Math.max(dome, ends(e)); const from = Math.min(0.3 * dome, Math.max(q.from, dome + 3 * Math.sqrt(c.wall.Ro * c.wall.wall))); // as far as a dome bends the tube (placeOf in shell.ts)
  let at = -Infinity; for (let e = 0; e < n; e++) if (group[e] === BOSS || group[e] === DOME || (group[e] === TUBE && mid(e) < from)) { skip[e] = 1; at = Math.max(at, ends(e)); }
  const cut = { skip, x: at }; made.set(c, cut); return cut;
}
const shown = new WeakMap<CaseModel, CaseModel>();
/** The same model, but its dome has no values: less than any other number, so that no highest one is found there. */
export function withoutDome(c: CaseModel): CaseModel {
  const cut = cutOf(c); if (!cut) return c; const was = shown.get(c); if (was) return was;
  const own: CaseModel = { ...c, values(s, q) { const v = c.values(s, q); for (let i = 0; i < v.length; i++) if (cut.skip[i >> 3]) v[i] = -Infinity; return v; } }; made.set(own, cut); shown.set(c, own); return own;
}
/** The words of shell.ts for a place, where a dome is that the motor does not have: the front of the tube that is left is plain tube. */
export const plainPlace = (place: string) => (place === 'tube, beside the dome' ? 'case tube' : place);
export const placeOf = (c: CaseModel, i: number) => (cutOf(c) ? plainPlace(placeIn(c, i)) : placeIn(c, i));
