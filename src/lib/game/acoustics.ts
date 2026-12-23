// What a firing sounds like, worked out from the motor: how loud it is played, how low, how much it tears, how dull and how late it
// arrives, where it comes back from, and what a burst does to the air. Numbers only, so that they can be tested: the sound itself is
// made in src/game/sound/. Units: dB re 20 µPa where the camera stands, Hz, m, s, MPa. What is played is in dB against the sample
// motor seen from the usual place, which is 0.
import type { Mode } from './chamber.ts';
import { frameAt, propOf, type Firing, type MotorDesign } from './motor.ts';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const amp = (dB: number) => 10 ** (dB / 20);
export const AIR = 343; // speed of sound, m/s

// ---- how loud ----
/** The sample motor at the usual place, dB. */
export const REF = 147;
/** What is played for a real loudness. No speaker gives 147 dB: 2 dB of the real difference become 1, and above the sample motor even less, so that the largest motor is never more than 6 dB louder. */
export const played = (dB: number) => { const x = dB - REF; return x <= 0 ? Math.max(-34, x / 2) : 6 * (1 - Math.exp(-x / 16)); };

// ---- on the way through the air ----
/** What still air takes from a tone on its way, dB per metre at f Hz (ISO 9613-1, at one atmosphere). Damp air carries the treble further. */
export function airLoss(f: number, humidity = 50, tempC = 20) {
  const T = tempC + 273.15, k = T / 293.15, h = humidity * 10 ** (-6.8346 * (273.16 / T) ** 1.261 + 4.6151); // h: share of water vapour, %
  const O = 24 + 4.04e4 * h * ((0.02 + h) / (0.391 + h)), N = (9 + 280 * h * Math.exp(-4.17 * (k ** (-1 / 3) - 1))) / Math.sqrt(k); // where oxygen and nitrogen take the most, Hz
  return 8.686 * f * f * (1.84e-11 * Math.sqrt(k) + k ** -2.5 * ((0.01275 * Math.exp(-2239.1 / T)) / (O + (f * f) / O) + (0.1068 * Math.exp(-3352 / T)) / (N + (f * f) / N)));
}
/** The range is small, so what the distance does to the treble is played four times as strong as it is. */
const STRETCH = 4;
/** Above this pitch a sound has lost 6 dB to the air on its way, Hz. */
export function brightTo(dist: number, humidity = 50) { let a = Math.log(700), b = Math.log(17000); if (airLoss(17000, humidity) * dist * STRETCH < 6) return 17000; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (airLoss(Math.exp(m), humidity) * dist * STRETCH < 6) a = m; else b = m; } return Math.exp(a); }
/** Time is slowed for the picture. The sound goes down with it, but not all the way: at an eighth of the speed nothing would be left to hear. */
export const slowed = (speed: number) => (speed >= 1 ? 1 : Math.max(0.36, speed ** 0.45));

// ---- the jet ----
/** What the camera hears at one moment. `share`: thrust now ÷ the highest of the firing. `slow`: speed of the time, 1 or less. `inside`: the motor is cut open. */
export interface Heard { dB: number; hz: number; dist: number; share: number; slow: number; humidity: number; inside: boolean }
/** Gains (1 is the sample motor at the usual place), pitches in Hz, how wide the jet stands between the speakers, 0–1, and how strong the valley answers against the jet itself: it hears the same firing wherever the camera is. */
export interface JetMix { soft: number; torn: number; tear: number; low: number; hiss: number; peak: number; lowTo: number; bright: number; wide: number; echo: number }
/** How far the waves of a jet have steepened into shocks, 0–1. It follows the loudness at one metre: a small motor roars, a big one tears. */
export const crackle = (dB: number, dist: number) => ease(146, 163, dB + 20 * Math.log10(Math.max(1, dist)));
export function jetMix(h: Heard): JetMix {
  const slow = slowed(h.slow), d = Math.max(0.5, h.dist), near = 1 - ease(2, 14, d), share = clamp(h.share, 0, 1.2), full = h.inside ? 1 : near; // full: close to the nozzle, or inside the motor
  // the ear is keener on a high pitch than on a low one, so a small motor would sound as loud as a big one: `even` takes that back. And half
  // of the fall in loudness is in the dB already. The other half is played too, because within one firing the ear should hear all of it
  const even = clamp((400 / clamp(h.hz, 45, 1600)) ** 0.4, 0.5, 1.3), a = share > 0 ? amp(played(h.dB)) * even * share ** 0.25 * ease(0, 0.03, share) : 0, k = crackle(h.dB, d), calm = h.slow < 1 ? 0.75 : 1, peak = clamp(h.hz, 45, 1600) * slow;
  return {
    soft: a * calm * Math.sqrt(1 - 0.96 * k), torn: a * calm * Math.sqrt(0.96 * k), tear: a * k * (0.35 + 0.65 * full) * (h.slow < 1 ? 0.25 : 1),
    low: a * calm * clamp((330 / clamp(h.hz, 90, 900)) ** 0.6, 0.35, 1.7) * (1 + 0.5 * full), hiss: a * (0.35 + 0.65 * near) * (h.slow < 1 ? 0.2 : 1),
    peak, lowTo: clamp(0.4 * peak, 40, 170), bright: Math.max(900, brightTo(d, h.humidity) * slow), wide: 0.25 + 0.65 * (1 - ease(2, 24, d)), echo: clamp(amp(played(h.dB + 20 * Math.log10(d / 25)) - played(h.dB)), 0.1, 3),
  };
}
/** Below this pressure in the chamber the flame does not hold: it goes out, lights again and puffs, MPa. */
export const HOLDS = 0.9;
/** How unsteady the jet is as the pressure falls away: depth 0–1, and beats per second. */
export const flutter = (p: number) => ({ depth: 0.75 * (1 - ease(0.35, HOLDS * 2, p)), rate: 7 + 11 * clamp(p / HOLDS) });
/** The hiss of the last gas, 0–1: what still flows when there is no thrust to speak of. `since`: s after the end of the burn. */
export const lastGas = (p: number, since: number) => (since > 0 ? 0.55 * Math.exp(-since / 1.4) : 0.55 * (1 - ease(0.15, HOLDS, p)) * clamp(0.4 + p / 0.2));

// ---- ignition ----
/**
 * How long the pressure takes to rise, s. The empty space has to fill: V ÷ (Γ²·c*·At) is the time for one filling, and the burning
 * that speeds up with the pressure makes it 1 ÷ (1 − n) times as long. The flame needs a few milliseconds more to run along the charge.
 */
export function riseTime(d: MotorDesign, portArea: number) {
  const P = propOf(d), g = P.gamma, G2 = g * (2 / (g + 1)) ** ((g + 1) / (g - 1)), V = (portArea * d.grainLength + Math.PI * (d.caseOd / 2) ** 2 * 0.2 * d.caseOd) * 1e-9, At = (Math.PI * d.throatD ** 2) / 4e6;
  return clamp((2.2 * V) / (G2 * P.cStar * At) / (1 - P.n) + d.grainLength / 1000 / 200, 0.004, 0.16);
}
/** Crack and thump of the ignition against the roar after it, and the pitch of the thump. A pressure that jumps up cracks; one that takes its time thumps low. */
export const ignition = (rise: number, calm: boolean) => ({ crack: (calm ? 0.35 : 1) * clamp((0.03 / rise) ** 0.6, 0.35, 1.5), thump: (calm ? 0.5 : 1) * clamp((0.03 / rise) ** 0.25, 0.6, 1.3), hz: clamp(50 + 1 / rise, 58, 160) });

// ---- the waves in the chamber ----
/** How loud a wave rings, 0–1, from the rate at which it grows, 1/s. A wave that dies out is still pushed by the noise of the flame, so it colours the roar a little. */
export const ring = (rate: number) => (rate <= 0 ? (0.12 * 12) / (12 - rate) : 0.12 + 0.88 * (1 - Math.exp(-rate / 45)));
/** One step of a wave on its way to that loudness. The faster it grows, the sooner it is there. */
export const swell = (now: number, rate: number, dt: number) => { const to = ring(rate); return now + (to - now) * (1 - Math.exp(-dt * clamp(Math.abs(rate) / 12, 1.2, 14))); };
/** The two waves that are heard: the one that grows most and the one after it. A pitch beyond hearing is left out. */
export const loudest = (modes: Mode[]) => modes.filter((m) => m.f > 40 && m.f < 11000).sort((a, b) => b.rate - a.rate).slice(0, 2);

// ---- a burst ----
export interface Blast { tnt: number; kPa: number; plus: number; dB: number }
/**
 * The pressure wave of a burst. The gas gives up pV ÷ (γ − 1), about half of it to the wave. Kilograms of TNT, the peak in kPa and
 * the length of the push in s follow from the usual open formulas for a blast in air (Brode, Sadovsky). `V` in litres.
 */
export function blast(p: number, V: number, dist: number, gamma = 1.2): Blast {
  const tnt = Math.max(1e-4, (0.5 * p * 1e6 * V * 1e-3) / (gamma - 1) / 4.5e6), Z = Math.max(0.6, dist / Math.cbrt(tnt)), kPa = 100 * Math.max(0.004, 0.975 / Z + 1.455 / Z ** 2 + 5.85 / Z ** 3 - 0.019);
  return { tnt, kPa, plus: 1.35e-3 * tnt ** (1 / 6) * Math.sqrt(Math.max(0.5, dist)), dB: 20 * Math.log10((kPa * 1000) / 2e-5) };
}
export interface Landing { t: number; speed: number; x: number; z: number; kind: 'plate' | 'piece' | 'tail' }
/** Pieces of a burst that come down: each flies, lands, and hops a few times with a third of its speed. The page follows the drawn ones; this is for a burst without a picture. */
export function landings(rand: () => number): Landing[] {
  const out: Landing[] = [], g = (s: number) => (rand() + rand() + rand() - 1.5) * s, fly = (kind: Landing['kind'], y: number, vx: number, vy: number, vz: number) => { let t = 0, x = 0, z = 0; for (let i = 0; i < 6; i++) { const up = (vy + Math.sqrt(vy * vy + 2 * 9.81 * y)) / 9.81, hit = 9.81 * up - vy; t += up; x += vx * up; z += vz * up; y = 0; if (hit < 0.6) break; out.push({ t, speed: Math.hypot(hit, 0.3 * Math.hypot(vx, vz)), x, z, kind }); vy = 0.32 * hit; vx *= 0.66; vz *= 0.66; } };
  for (let i = 0; i < 28; i++) { const a = 2 * Math.PI * rand(), v = 5 + 38 * rand() ** 1.7; fly('plate', 1.25, g(9), Math.cos(a) * v + 5, Math.sin(a) * v); }
  for (let i = 0; i < 26; i++) { const a = 2 * Math.PI * rand(), v = 5 + rand() * 13; fly('piece', 1.25, g(9) + 2, Math.abs(Math.cos(a)) * v * 0.9 + 1.5, Math.sin(a) * v); }
  fly('tail', 1.25, 33, 7, 2.2); return out.filter((l) => Number.isFinite(l.t)).sort((a, b) => a.t - b.t);
}

// ---- after the burn ----
/** Ticks of the case per second, `since` s after the burn: the steel first grows with the heat that soaks out and then shrinks. */
export const ticks = (since: number) => (since < 1.2 ? 0 : 2.6 * ease(1.2, 5, since) * Math.exp(-(since - 1.2) / 26));

// ---- the place ----
/** What sends the sound back: where it stands (x down the range, z towards the cameras, m), how much weaker than a wall that sends all back (dB), how long it smears the echo (s), and the highest pitch that it returns. The wood stands on a bank 45 to 100 m away, and hills close the valley. */
export interface Mirror { x: number; z: number; loss: number; smear: number; top: number }
export const PLACE: Mirror[] = [
  { x: -12.2, z: -8.1, loss: 13, smear: 0.004, top: 9000 }, { x: 17.4, z: -6.5, loss: 15, smear: 0.004, top: 8000 }, // the cabin and the white block
  { x: -2.5, z: -28.7, loss: 6, smear: 0.006, top: 7000 }, { x: 9.6, z: -31.9, loss: 9, smear: 0.006, top: 7000 }, // the low buildings
  { x: -40, z: 18, loss: 13, smear: 0.07, top: 2400 }, { x: -10, z: 58, loss: 14, smear: 0.09, top: 2300 }, { x: 26, z: -62, loss: 12, smear: 0.09, top: 2300 }, { x: -18, z: -54, loss: 13, smear: 0.08, top: 2300 }, { x: 98, z: 12, loss: 9, smear: 0.13, top: 1800 }, // the wood
  { x: 150, z: -90, loss: 4, smear: 0.22, top: 1000 }, { x: -130, z: 150, loss: 5, smear: 0.26, top: 900 }, { x: 330, z: 60, loss: 1, smear: 0.42, top: 520 }, { x: 200, z: -380, loss: 2, smear: 0.5, top: 420 }, // the sides and the end of the valley
];
export interface Echo { late: number; gain: number; pan: number; smear: number; top: number }
/** The echoes of a sound from `from`, heard at `to`: how much later than the sound itself, how strong against the sound at 1 m, and from which side (the listener looks at the stand). */
export const echoes = (from: [number, number], to: [number, number], place = PLACE): Echo[] => { const straight = Math.hypot(from[0] - to[0], from[1] - to[1]), look = Math.atan2(from[1] - to[1], from[0] - to[0]);
  return place.map((m) => { const a = Math.hypot(m.x - from[0], m.z - from[1]), b = Math.hypot(m.x - to[0], m.z - to[1]), side = Math.atan2(m.z - to[1], m.x - to[0]) - look; return { late: (a + b - straight) / AIR, gain: amp(-m.loss) / (a + b), pan: Math.sin(side), smear: m.smear, top: m.top }; }).sort((p, q) => p.late - q.late); };

// ---- before a firing ----
/** The warning horn and the short beeps of the last seconds: what sounds between two moments of the countdown. */
export const COUNT = [{ t: -3, what: 'horn' }, { t: -2, what: 'beep' }, { t: -1, what: 'beep' }] as const;
export const counted = (from: number, to: number) => COUNT.filter((c) => c.t > from && c.t <= to).map((c) => c.what);
/** Birds are quiet while people are busy, for half a minute after a firing, and for longer after a burst, s. */
export const hush = (burst: boolean) => (burst ? 45 : 26);

// ---- the tools ----
/** What a hand feels when a size moves from `was` to `now`: a stop at either end, a click at each step if there are few of them, or at every tenth. */
export function detent(was: number, now: number, min: number, max: number, step: number): '' | 'step' | 'stop' {
  if (was === now || !(max > min)) return ''; const e = step / 1000; if ((now >= max - e && was < max - e) || (now <= min + e && was > min + e)) return 'stop';
  const n = (max - min) / step, each = n <= 24 ? step : n <= 240 ? 10 * step : (max - min) / 20, at = (v: number) => Math.floor((v - min) / each + 1e-6); return at(was) !== at(now) ? 'step' : '';
}

// ---- the settings ----
/** Volumes in %, as the sliders show them. `all` is the master. The tools of the page start low. */
export interface Volumes { on: boolean; all: number; range: number; place: number; tools: number }
export const VOLUMES: Volumes = { on: true, all: 70, range: 100, place: 70, tools: 40 }, VOLUME_KEY = 'refdb-motor-sound';
export function readVolumes(text: string | null): Volumes {
  let s: Record<string, unknown> = {}; try { const v = JSON.parse(text ?? '{}'); if (v && typeof v === 'object') s = v; } catch { /* not ours */ }
  const n = (k: 'all' | 'range' | 'place' | 'tools') => { const v = s[k]; return typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), 0, 100) : VOLUMES[k]; }; return { on: typeof s.on === 'boolean' ? s.on : true, all: n('all'), range: n('range'), place: n('place'), tools: n('tools') };
}
/** The gain of a volume: the ear hears each step of the slider as about the same. */
export const gainOf = (v: number) => clamp(v / 100) ** 2;

/** The pressure and the share of the highest thrust at a time of a firing, for the sound. */
const tops = new WeakMap<Firing, number>();
export function pushAt(f: Firing, t: number) { let top = tops.get(f); if (top === undefined) tops.set(f, (top = f.frames.reduce((m, g) => Math.max(m, g.F), 1))); const g = frameAt(f, t); return { p: g.p, share: g.F / top }; }
