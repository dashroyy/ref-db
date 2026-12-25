// The flame as a light on what stands far from it: which colour it has, and where the middle of its light is at a moment. Pure: range.ts sets the lamps by this.
import { WHITE, glow } from './radiate.ts';

/** The colour of the light of a flame against that of one at 2,500 K (1, 1, 1), its red being 1. A hotter flame is less orange, and a propellant may name a tint of its own. */
export const hueOf = (K: number, tint: readonly number[] = [1, 1, 1]): [number, number, number] => { const g = glow(K), r = (g[0] / WHITE[0]) * tint[0]; return g.map((v, i) => ((v / WHITE[i]) * tint[i]) / r) as [number, number, number]; };

/** Where the middle of the light is, as shares of the length of the flame: along it, and to the side and up. The bright folds run down the flame, so the middle of its light is never at rest, and the shadows that it throws are not either.
 * What the eye can follow, 1 to 6 swings in a second, and how far it swings, are game values: the folds of a real jet are faster than that. */
export const wander = (t: number): [along: number, up: number, side: number] => [0.48 + 0.34 * Math.sin(8.3 * t) * Math.sin(3.1 * t + 1) + 0.12 * Math.sin(21.7 * t + 2), 0.02 + 0.06 * Math.sin(11.9 * t + 0.6) * Math.sin(5.3 * t), 0.24 * Math.sin(9.7 * t + 1.9) * Math.sin(4.1 * t + 0.4) + 0.08 * Math.sin(27.1 * t)];
