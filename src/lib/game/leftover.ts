// What a firing leaves behind on the test range: the numbers for the drawing. They are chosen by eye from how a stand looks after some firings. Nothing here is a
// computed result, and no result depends on it.
/** How much of a place is covered after some seconds of a jet, 0–1. `was`: what lay there before. `smoky`: 0 for a clean exhaust, 1 for a dense one. Every second covers the same share of what is still bare, so many short firings leave as much as a long one. */
export const stained = (was: number, seconds: number, smoky: number) => 1 - (1 - was) * Math.exp(-seconds * (0.02 + 0.2 * smoky));
/** The colour that heat alone gives the concrete, 0–1. It comes with a clean exhaust too. */
export const baked = (was: number, seconds: number, power: number) => 1 - (1 - was) * Math.exp(-0.05 * seconds * power);

export interface Loose { x: number; y: number; z: number; vx: number; vy: number; vz: number; turn: number; spin: number; lies: boolean }
/** The wind close to the ground, m/s, at x behind the exit and z to the side, m. `size`: exit diameter of the jet over 121 mm; `high`: height of its axis, m. A free jet widens by about a tenth of its way and slows down as it does, so close to the nozzle the ground feels little. */
export const washAt = (x: number, z: number, size: number, power: number, high: number): number => { if (x <= 0.2) return 0; const w = 0.13 * x + 0.1 * size, u = Math.min(1, (0.9 * size) / x) * 330 * power, a = high / w, b = z / w; return Math.min(26, u * Math.exp(-0.7 * a * a) * Math.exp(-0.45 * b * b)); };
/** One leaf for dt seconds. `wash`: the wind of the jet where it is. It lifts when that is more than some 3 m/s, is carried along, sinks slowly and stays where it comes to rest. `chance`: 0–1, changes from leaf to leaf and from picture to picture. */
export function drift(p: Loose, dt: number, wash: number, side: number, chance: number): void {
  if (p.lies && wash < 3) return; if (p.lies) { p.lies = false; p.vy = 0.5 + 0.16 * wash * chance; p.spin = 6 + 22 * chance; }
  const k = 1 - Math.exp(-dt / 0.35), low = p.y < 0.03; p.vx += (wash * (0.55 + 0.5 * chance) - p.vx) * k * (low && wash < 3 ? 2.5 : 1); p.vz += (side * wash * 0.25 + (chance - 0.5) * 0.5 * Math.min(6, wash) - p.vz) * k; p.vy += (-1.1 + (chance - 0.45) * 0.35 * wash - p.vy) * k; // a leaf falls at about 1 m/s
  p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.turn += p.spin * dt; if (p.y <= 0.008) { p.y = 0.008; p.vy = Math.abs(p.vy) * 0.2; if (wash < 3 && Math.hypot(p.vx, p.vz) < 0.7) { p.lies = true; p.vx = p.vy = p.vz = 0; } }
}
