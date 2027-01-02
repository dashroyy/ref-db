// The fire of a burst, as simple physics without a picture. The hot gas of the chamber and the crumbs that burn in it fly apart, stop in the air, and send out their heat as light: a body
// that cools by radiation alone loses it as the fourth power of its temperature, so T⁻³ grows evenly with time. Hot gas rises, and because it rises fastest in the middle it rolls up into a ring,
// like the smoke ring of a chimney: up through the middle, out over the top, down on the outside and back in below. How large it is and how long it burns are game values, which go with the size of
// the motor as large fires do: the time with the root of the size. No pressure wave is worked out, and nothing here says what a burst would do to anything.
import { glow } from './radiate.ts';

export const HOT = 2400, COLD = 300; // K: the gas at the first moment, and the air
/** How far the fire reaches from the middle of the motor, m, and the time in which its gas cools from 2,400 to about 1,500 K, s. `open`: only the aft closure has gone, and the fire comes out of that end. */
export const ballOf = (caseOd: number, open = false) => { const s = caseOd / 200, R = 2.5 * s ** 0.85 * (open ? 0.8 : 1); return { R, time: 1.3 * Math.sqrt(R / 2.5) }; };
/** The temperature after dt seconds, K. `time`: see ballOf. */
export const cooled = (T: number, dt: number, time: number) => (T ** -3 + (3.1 * dt) / (time * HOT ** 3)) ** (-1 / 3);
/** The light of gas at T against that of the first moment: red light, by which the picture is judged. */
export const shineOf = (T: number) => glow(Math.max(400, T))[0] / glow(HOT)[0];
/** 0 to 1 for the cells of the smoke, and back. */
export const heatOfK = (T: number) => Math.min(1, Math.max(0, (T - COLD) / (HOT - COLD)));

/** A ring of rolling gas: its middle, its radius, and how fast it turns, m²/s. */
export interface Ring { x: number; y: number; z: number; R: number; spin: number }
/** The speed that the ring gives to the air at a place, m/s: up inside of it, down outside. Its core is a third of its radius wide, in which the speed falls to nothing. */
export function rolled(g: Ring, x: number, y: number, z: number): [number, number, number] {
  const dx = x - g.x, dz = z - g.z, rho = Math.hypot(dx, dz), a = g.R / 3, dr = rho - g.R, dy = y - g.y, k = (g.spin / (dr * dr + dy * dy + a * a)) * Math.exp(-(dr * dr + dy * dy) / (4 * g.R * g.R)), out = rho > 1e-3 ? (k * dy * Math.min(1, rho / a)) / rho : 0; return [out * dx, -k * dr, out * dz];
}

export interface Lump { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; grow: number; m: number; life: number; soot: number; rise: number; brake: number; T?: number; slow?: number } // brake: how quickly the air stops it, 1/s; T: K; slow: how slowly it cools against the others
/** All that a burst throws into the air. `x`, `y`: the middle of the motor, `L`: its length, `open`: see ballOf, and `front`: it is the other end, which looks at the thrust block. `rand`: numbers from 0 to 1. First the fire, then the soot round it, then the dust that the blow drives over the ground. */
export function lumpsOf(rand: () => number, x: number, y: number, L: number, caseOd: number, open: boolean, front = false): Lump[] {
  const { R, time } = ballOf(caseOd, open), g = () => rand() + rand() + rand() - 1.5, all: Lump[] = [], BRAKE = 6.5 / Math.sqrt(R / 2.5), at = open ? x + L / 2 : x;
  const way = (): [number, number, number] => { let a = g(), b = g(), c = g(); const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; return [a, b, c]; };
  for (let i = 0; i < 64; i++) { const [a, b, c] = way(), v = R * BRAKE * (0.30 + 0.62 * ((i + rand()) / 64) ** 0.6), core = rand(); // near its first place the gas is dense and stays hot longest
    all.push({ x: at + (open ? 0.1 * R * rand() : 0.45 * L * g()), y: y + 0.06 * R * b, z: 0.06 * R * c, vx: v * (open ? 0.75 + 0.9 * Math.abs(a) : 0.85 * a), vy: v * (0.8 * b + 0.22), vz: v * c * (open ? 0.6 : 1), r: R * (0.13 + 0.08 * rand()), grow: R * (0.62 + 0.35 * rand()), m: 0.17 * R ** 3 * (0.35 + rand()), life: (9 + 13 * rand()) * Math.sqrt(time), soot: 0.80 + 0.2 * rand(), rise: 1.1 + 0.5 * R ** 0.5 * core, brake: BRAKE, T: HOT * (0.86 + 0.14 * rand()), slow: 0.55 + 1.5 * core * core }); }
  for (let i = 0; i < 22; i++) { const [a, b, c] = way(), v = R * BRAKE * (0.25 + 0.4 * rand()); all.push({ x: at + 0.4 * L * g(), y, z: 0, vx: v * a * (open ? 1.2 : 0.8) + (open ? 0.5 * v : 0), vy: v * (0.7 * Math.abs(b) + 0.1), vz: v * c, r: R * 0.13, grow: R * (0.5 + 0.3 * rand()), m: 0.064 * R ** 3 * (0.3 + rand()), life: 10 + 12 * rand(), soot: 0.55 + 0.4 * rand(), rise: 0.45, brake: BRAKE }); }
  for (let i = 0; i < 40; i++) { const a = ((i + rand()) / 40) * 2 * Math.PI, v = R * (1.4 + 3.6 * rand()); all.push({ x: x + 0.35 * L * Math.cos(a) + 0.3 * R * Math.cos(a), y: 0.08 * R, z: 0.3 * R * Math.sin(a), vx: v * Math.cos(a), vy: 0.10 * v * rand(), vz: v * Math.sin(a), r: 0.09 * R, grow: R * (0.22 + 0.2 * rand()), m: 0.024 * R ** 3 * (0.3 + rand()), life: 5 + 7 * rand(), soot: 0.5, rise: 0.05, brake: 0.42 * BRAKE }); }
  if (front) for (const q of all) { q.x = 2 * x - q.x; q.vx *= -0.3; q.vy *= 1.15; q.vz *= 1.2; } // the thrust block stops it, and it spreads to the sides
  return all;
}
/** How long the wreck smokes after its fire has gone out, s, and what it sends up, parcels a second: dark smoke from what still burns and chars in the stand, less and less of it. */
export const SMOULDER = 26;
export const smoulders = (since: number) => (since < 0.5 || since > SMOULDER ? 0 : 9 * Math.min(1, (since - 0.5) / 0.7) * (1 - since / SMOULDER) ** 0.7);
/** One parcel of that smoke, from a place `at` on the wreck. It climbs by its own warmth and widens on its way. */
export const wreckOf = (rand: () => number, since: number, at: { x: number; y: number; z: number }, R: number): Lump => { const g = () => rand() + rand() + rand() - 1.5, k = R / 2.5, left = 1 - 0.6 * Math.min(1, since / SMOULDER); return { x: at.x + 0.16 * R * g(), y: at.y + 0.05 * R * rand(), z: at.z + 0.06 * R * g(), vx: 0.4 * g(), vy: 1.6 + rand(), vz: 0.4 * g(), r: 0.15 * R * (0.8 + 0.5 * rand()), grow: 0.42 * k ** 0.5 * (0.7 + 0.6 * rand()), m: 1.9 * k * k * left * (0.5 + rand()), life: 8 + 8 * rand(), soot: 0.82 + 0.18 * rand(), rise: 1.25 * k ** 0.4 * (0.8 + 0.4 * rand()), brake: 0.3 }; };
