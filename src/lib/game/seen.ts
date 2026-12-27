// How the camera of the range is set at night, at dusk and by day, and what it makes of the light of the flame. Pure: range.ts sets the scene by this, and the shader of the flame (plume.ts) takes its last lines from here,
// so that a test can say which colour a flame has on the screen.
import { glow } from './radiate.ts';
import { tone } from './tone.ts';

/** THE ONE SWITCH of the day graded like a photograph: a pale haze over the lowest sky and the line of trees, leaves and grass a third less green, more sun on the smoke, streaks and a darker plinth on the white buildings. It is OFF: the day follows photographs of the owner, who first compares the two. With `false` every shader and every number is as it was. */
export const DAY_GRADE: boolean = false;
/** What the switch changes in the light of the dry day (HOURS in range.ts): the colour and thickness of the air, the sun and the sky on the leaves, and the sun on the smoke. */
export const GRADED = { fog: 0xa3b4c1, dens: 0.0040, wc: [0.95, 0.87, 0.66], ws: [0.42, 0.45, 0.40], c1: [1.62, 1.56, 1.43], hill: [0x566c70, 0x7a92a0] } as const;
/** How much of the green is taken out of leaves and grass, how pale the sky is just over the land, how much of its blue is taken out everywhere, and how bright the smoke is beside the concrete. */
export const GRADE = { dull: 0.34, haze: 0.86, blue: 0.24, lit: 1.35 } as const;

/** At night it closes for the flame, and the cells and folds in it show. By day it is set for the sun, and the flame, a hundred times brighter than the ground, runs into white with a thin rim of yellow: so there most of its light is not held back (`keep`), or it would come out as cream. */
export const SEEN = [ // expo, adapt: exposure, and how much it closes for the flame; gain, spark: how bright flame and sparks are; keep: how much of the light and dark inside the flame is kept instead of running into white; thin: how much less light a clean flame gives, by day only, so that its cells still show; warm: the light of the flame on its own smoke; long: the share of its length that is seen, for the dim end of it is lost in daylight; light, smoke: what the flame throws on the ground and on the smoke; lit: how bright the smoke is beside the concrete; shade: its shadow; shutter: s
  { expo: 1.35, adapt: 1, gain: 20, keep: 0.7, thin: 0, warm: 3.6, long: 1, light: 1, smoke: 1.7, lit: 1, shade: 0.2, shutter: 1 / 60, spark: 0.8, vignette: 0.75, bloom: { threshold: 1.2, strength: 0.2, radius: 0.6 } },
  { expo: 1.05, adapt: 0.5, gain: 28, keep: 0.85, thin: 0, warm: 5.04, long: 1, light: 0.5, smoke: 0.5, lit: 1, shade: 0.3, shutter: 1 / 80, spark: 0.9, vignette: 0.6, bloom: { threshold: 2.2, strength: 0.13, radius: 0.45 } },
  { expo: 1.95, adapt: 0.15, gain: 160, keep: 0.45, thin: 0.6, warm: 7, long: 0.74, light: 0.08, smoke: 0.12, lit: DAY_GRADE ? GRADE.lit : 1.1, shade: 0.42, shutter: 1 / 320, spark: 0.3, vignette: 0.35, bloom: { threshold: 5, strength: 0.11, radius: 0.4 } },
];
const JUDGED = [1.35, 1.05, 0.78];
/** All that is drawn here (flame, smoke, sparks) was matched at the exposures of JUDGED. Set `expo` to what the place needs, and it follows. */
export const air = (hour: number) => JUDGED[hour] / SEEN[hour].expo;
/** How bright the flame of a propellant is, and how much of its light and dark is kept. `clean`: 1 for one that leaves no ash. With reduced motion (`calm`) the folds that run through the flame are fainter. */
export const flameLight = (hour: number, clean: number, calm = false) => { const s = SEEN[hour], clear = s.thin * clean; return { gain: s.gain * (1 - clear), keep: (calm ? 0.5 : 1) * (s.keep + (1 - s.keep) * clear) }; };

/**
 * Each seat of the camera, set as a photographer would set a camera that stands there. One exposure for all seats made the flame a flat cream field from close by and hid the cells that the flow solver
 * works out. So: close to the nozzle stands a high-speed camera behind a dark filter (it closes nearly two stops more for the flame: the surroundings go dark, and streaks, cells and the lip show); from the side
 * a camera that closes one stop more; from far away one that stays open for the range, as in a long exposure at night (the core of the flame runs into white, with a wide glare round it). Every other
 * seat, and every seat with "Less shake and flash", is as it was. For each hour (night, dusk, day): `stops`: by how much less (−) or more (+) light it lets in while the motor burns at full thrust, beside
 * the camera of that hour; `hold`: how much more (+, towards all) or less (−, towards none) of the light and dark inside the flame is kept; `glare`: the bloom's strength, radius and threshold, as factors.
 */
export interface SeatSet { stops: readonly [number, number, number]; hold: readonly [number, number, number]; glare: readonly [strength: number, radius: number, threshold: number] }
export const SEATS: Record<string, SeatSet> = {
  'range.close': { stops: [-1.7, -1.3, -1], hold: [0.6, 0.5, 0.5], glare: [0.6, 0.8, 1.2] },
  'range.wide': { stops: [-1, -0.7, 0], hold: [0.35, 0.2, 0], glare: [0.8, 1, 1.1] },
  'range.far': { stops: [0.4, 0.3, 0], hold: [-0.5, -0.5, 0], glare: [1.4, 1.2, 1] },
  'range.down': { stops: [0, 0, 0], hold: [-0.25, -0.25, 0], glare: [1.2, 1.1, 1] },
};
const FULL = 0.85; // how much of `adapt` a flame at full thrust is worth (looktest.ts)
/** The camera at a seat: `adapt` in place of the hour's own, `hold` for `held`, and the bloom. `calm`: "Less shake and flash", which keeps the one camera of before. */
export const seatLook = (hour: number, seat: string, calm = false) => {
  const s = SEEN[hour], q = calm ? undefined : SEATS[seat], stops = q?.stops[hour] ?? 0, g = q?.glare ?? [1, 1, 1];
  return { adapt: Math.max(0, ((1 + FULL * s.adapt) * 2 ** -stops - 1) / FULL), hold: q?.hold[hour] ?? 0, bloom: { strength: s.bloom.strength * g[0], radius: Math.min(1, s.bloom.radius * g[1]), threshold: s.bloom.threshold * g[2] } };
};
/** How much of the light and dark inside the flame is kept at a seat: `keep` moved by `hold` towards 1 or towards 0. */
export const held = (keep: number, hold: number) => (hold >= 0 ? keep + (1 - keep) * hold : keep * (1 + hold));
/** How much light the picture lets in while the flame burns with `power` (0 to 1) and a burst flashes with `flash`: the seat counts for the flame, the hour for the flash. */
export const exposureAt = (hour: number, seat: string, power: number, flash: number, calm = false) => SEEN[hour].expo / (1 + seatLook(hour, seat, calm).adapt * FULL * power + SEEN[hour].adapt * 1.8 * flash);

const WELL = 14, KNEE = 1.25, SCALE = 0.96, f = (v: number) => v.toFixed(3);
/** What the sensor makes of the light L of the flame. Each colour of it fills up, and what is much too bright turns white. On a scale of ratios the cells and folds inside the white still show: `keep` is the share of that. */
export const caught = (L: readonly number[], keep: number) => L.map((v) => (1 - keep) * WELL * (1 - Math.exp(-v / WELL)) + keep * SCALE * Math.log(1 + v / KNEE));
/** GLSL: the same, and in the last place what is hidden of what lies behind, of which the flame lets T through. That goes through the same curve, on top of the light of the flame: behind a bright flame it is lost. */
export const CAUGHT_GLSL = `vec4 caught(vec3 L, float T, float keep){ return vec4(mix(${f(WELL)} * (1.0 - exp(-L / ${f(WELL)})), ${f(SCALE)} * log(1.0 + L / ${f(KNEE)}), keep), 1.0 - T / (1.0 + keep * dot(L, vec3(0.3, 0.5, 0.2)) / ${f(KNEE)})); }`;
/** The colour on the screen, sRGB 0 to 1, of a flame at K kelvin that nothing can be seen through, while the motor burns at its full thrust. */
export const flameOnScreen = (hour: number, K: number, clean = 0, seat = '') => { const { gain, keep } = flameLight(hour, clean), look = seatLook(hour, seat), k = air(hour) * exposureAt(hour, seat, 1, 0); return tone(caught(glow(K).map((v) => v * gain), held(keep, look.hold)).map((v) => v * k)); };
