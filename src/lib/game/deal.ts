// The dealing: dice that a number starts, and a pick among many by their weights that remembers what came lately. Nothing comes twice in a row, and what came lately is held back, so that the rare ones have
// their turn. Pure: whoever deals keeps the memory (in the browser it is one short line of text).
export type Dice = () => number;
/** Numbers from 0 to 1, always the same after the same seed. */
export const diceOf = (seed: number): Dice => { let q = (Math.abs(Math.imul(Math.floor(seed) + 1, 1540483477) ^ 0x5f356495) % 2147483646) + 1; const next = () => (q = (q * 16807) % 2147483647) / 2147483647; next(); next(); return next; };
export const oneOf = <T>(list: readonly T[], dice: Dice): T => list[Math.min(list.length - 1, Math.floor(dice() * list.length))];
export const shuffled = <T>(list: readonly T[], dice: Dice): T[] => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(dice() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const KEPT = 24; // how many of the last ones are remembered
export interface Dealer { /** One of them, or null if there is none but the last one. It counts as shown from now on. */ pick<T extends { id: string; w: number }>(all: readonly T[], dice: Dice): T | null; readonly last: readonly string[]; /** This one is shown now, however it was chosen. */ show(id: string): void }
/** `was`: what was shown lately, the latest first. `tell`: is told of each change. */
export function makeDealer(was: readonly string[] = [], tell: (last: readonly string[]) => void = () => {}): Dealer {
  let last = was.slice(0, KEPT); const show = (id: string) => { last = [id, ...last.filter((k) => k !== id)].slice(0, KEPT); tell(last); };
  return { get last() { return last; }, pick(all, dice) {
    const far = Math.min(KEPT, 0.75 * all.length), w = all.map((q) => { const k = last.indexOf(q.id); return k < 0 ? q.w : k === 0 ? 0 : q.w * Math.min(1, k / far) ** 2; }), sum = w.reduce((a, b) => a + b, 0); if (!(sum > 0)) return null;
    let r = dice() * sum, i = 0; while (i + 1 < all.length && (r >= w[i] || !w[i])) r -= w[i++]; while (!w[i]) i--; const one = all[i]; show(one.id); return one;
  }, show };
}
