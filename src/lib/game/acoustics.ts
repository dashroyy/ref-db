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
/** The loudness that is played as it is, dB. The sample motor at the usual place, to the side of its nozzle, has about 136. */
export const REF = 142;
/** What is played for a real loudness. No speaker gives 142 dB: 2 dB of the real difference become 1, and above the sample motor even less, so that the largest motor is never more than 6 dB louder. */
export const played = (dB: number) => { const x = dB - REF; return x <= 0 ? Math.max(-34, x / 2) : 6 * (1 - Math.exp(-x / 16)); };

// ---- on the way through the air ----
/** What still air takes from a tone on its way, dB per metre at f Hz (ISO 9613-1, at one atmosphere). Damp air carries the treble further. */
export function airLoss(f: number, humidity = 50, tempC = 20) {
  const T = tempC + 273.15, k = T / 293.15, h = humidity * 10 ** (-6.8346 * (273.16 / T) ** 1.261 + 4.6151); // h: share of water vapour, %
  const O = 24 + 4.04e4 * h * ((0.02 + h) / (0.391 + h)), N = (9 + 280 * h * Math.exp(-4.17 * (k ** (-1 / 3) - 1))) / Math.sqrt(k); // where oxygen and nitrogen take the most, Hz
  return 8.686 * f * f * (1.84e-11 * Math.sqrt(k) + k ** -2.5 * ((0.01275 * Math.exp(-2239.1 / T)) / (O + (f * f) / O) + (0.1068 * Math.exp(-3352 / T)) / (N + (f * f) / N)));
}
/** The range is small, so what the distance does to the treble is played twice as strong as it is. */
const STRETCH = 2;
/** Above this pitch a sound has lost 6 dB to the air on its way, Hz. */
export function brightTo(dist: number, humidity = 50) { let a = Math.log(700), b = Math.log(17000); if (airLoss(17000, humidity) * dist * STRETCH < 6) return 17000; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (airLoss(Math.exp(m), humidity) * dist * STRETCH < 6) a = m; else b = m; } return Math.exp(a); }
/** Time is slowed for the picture. The sound goes down with it, but not all the way: at an eighth of the speed nothing would be left to hear. */
export const slowed = (speed: number) => (speed >= 1 ? 1 : Math.max(0.36, speed ** 0.45));

// ---- a long burn ----
/** Past `LONG` s a burn may be run through: the clock of the motor then goes `RUSH` times as fast, and what is written down stays the same. */
export const LONG = 20, RUSH = 8;
/** May this burn be run through? The first firing of a contract from `SOON` s of burning, and a firing that the player has watched once already from `AGAIN` s: nobody has to sit through the same eleven seconds twice.
 * (LONG stays what calls a burn long: a replay of one is not in slow motion.) `seen`: a firing of this contract has been watched to its end. */
export const SOON = 10, AGAIN = 4;
export const mayRunThrough = (burnTime: number, seen: boolean): boolean => burnTime > (seen ? AGAIN : SOON);
/** What is worth seeing at its own pace, [from, to] in s, in order: the ignition, each change of thrust by more than a seventh of the highest within two seconds, what the caller adds (a case that burns through), a burst, and the end. */
export function sights(f: Firing, more: number[] = []): [from: number, to: number][] {
  const { top, fades } = endOf(f), F = (t: number) => frameAt(f, Math.max(0, Math.min(f.burnTime, t))).F, all: [number, number][] = [[-Infinity, 2], [Math.min(fades, f.burst?.t ?? Infinity) - 1.5, Infinity], ...more.map((t): [number, number] => [t - 1.5, t + 2.5])];
  for (let t = 1.5; t < fades; t += 0.25) if (Math.abs(F(t + 1) - F(t - 1)) > top / 7) all.push([t - 1, t + 1]); all.sort((a, b) => a[0] - b[0]);
  return all.reduce<[number, number][]>((l, [a, b]) => { const q = l[l.length - 1]; if (q && a <= q[1] + 1) q[1] = Math.max(q[1], b); else l.push([a, b]); return l; }, []);
}
const seen = new WeakMap<Firing, { key: string; all: [number, number][] }>();
/** How fast the clock should go at a time t of a firing that is being run through: `RUSH`, and 1 from 1.5 s before each sight, for the clock needs a moment to slow down. */
export function paceAt(f: Firing, t: number, more: number[] = []): number { const key = more.join(); let s = seen.get(f); if (s?.key !== key) seen.set(f, (s = { key, all: sights(f, more) })); return s!.all.some(([a, b]) => t > a - 1.5 && t < b) ? 1 : RUSH; }

// ---- the jet ----
/** What the camera hears at one moment. `core`: length of the core of the jet, m, which says how large the jet is. `share`: thrust now ÷ the highest of the firing. `slow`: speed of the time, 1 or less. `inside`: the motor is cut open. */
export interface Heard { dB: number; hz: number; core: number; dist: number; share: number; slow: number; humidity: number; inside: boolean }
/** Gains (1 is the sample motor at the usual place), pitches in Hz, how wide the jet stands between the speakers, 0–1, and how strong the valley answers against the jet itself: it hears the same firing wherever the camera is. */
export interface JetMix { soft: number; torn: number; tear: number; low: number; hiss: number; peak: number; lowTo: number; bright: number; wide: number; echo: number }
/**
 * How far the waves of a jet have steepened into shocks, 0–1. It follows the loudness at one metre: a small motor roars, a big one tears. But no rocket is without them: the shocks come with the speed
 * of the gas, which is the same in a small motor (NASA SP-8072, fig. 2: the same noise from nozzles of four sizes), so a third of the noise is torn at the least (`ROUGH`).
 */
export const ROUGH = 0.35, crackle = (dB: number, dist: number) => Math.max(ROUGH, ease(141, 158, dB + 20 * Math.log10(Math.max(1, dist))));
export function jetMix(h: Heard): JetMix {
  const slow = slowed(h.slow), d = Math.max(0.3, h.dist), held = 2 * Math.max(0.1, h.core), at = (4.4 * d) / held, near = 1 - ease(2, 14, at), share = clamp(h.share, 0, 1.2), full = h.inside ? 1 : near, from = Math.max(1, d, held), dB = h.dB + Math.max(0, 10 * Math.log10((1.9 * held) / d)); // at: the distance as it would be with the sample motor, for a jet three times as wide is close by from three times as far. full: close to the nozzle, or inside the motor. from: where the number of the model holds
  // Nearer than `held`, two lengths of the core, the model keeps its number (`loudness` in exhaust.ts). The sound comes from all along the jet there, so it grows with 1 ÷ distance and not with its square. That is added
  // here, from a little further out, so that there is no step: who walks up to a jet does not hear it get softer.
  // the ear is keener on a high pitch than on a low one, and the camera stands closer to a small motor, so that both fill the picture and both have about 137 dB there. A motor of
  // half a kilogram would sound as loud as one of ten tonnes: `even` takes that back. And half
  // of the fall in loudness is in the dB already. The other half is played too, because within one firing the ear should hear all of it.
  // Close up the jet is fuller, brighter and wider, but hardly louder: a burst still has to stand out from it
  const pitch = clamp(h.hz, 45, 3200), even = clamp((400 / pitch) ** 0.4, 0.55, 1.8), a = share > 0 ? amp(played(dB)) * even * share ** 0.25 * ease(0, 0.03, share) * (1 - 0.13 * near) : 0, k = crackle(h.dB, from), calm = h.slow < 1 ? 0.75 : 1, peak = pitch * slow;
  return {
    soft: a * calm * Math.sqrt(1 - 0.96 * k), torn: a * calm * Math.sqrt(0.96 * k), tear: a * k * (0.35 + 0.65 * full) * (h.slow < 1 ? 0.25 : 1),
    low: a * calm * (pitch < 330 ? (pitch / 330) ** 0.25 : 330 / pitch) * (1 + 0.5 * full), hiss: a * (0.35 + 0.65 * near) * (h.slow < 1 ? 0.2 : 1),
    peak, lowTo: clamp(0.4 * peak, 40, 170), bright: Math.max(900, brightTo(d, h.humidity) * slow), wide: 0.25 + 0.65 * (1 - ease(2, 24, at)), echo: clamp(amp(played(dB + 20 * Math.log10(from / 25)) - played(dB)), 0.1, 3),
  };
}
/** Below this pressure in the chamber the flame does not hold: it goes out, lights again and puffs, MPa. */
export const HOLDS = 0.9;
/** How unsteady the jet is as the pressure falls away: depth 0–1, and beats per second. */
export const flutter = (p: number) => ({ depth: 0.75 * (1 - ease(0.35, HOLDS * 2, p)), rate: 7 + 11 * clamp(p / HOLDS) });
/**
 * The end of a burn: the highest thrust, N, when the thrust falls below `low` of it for the last time, and when there is none left to speak of, s. `low` is a seventh, and less for a motor that pushes on softly after a boost:
 * its thrust has not faded while it holds its lower level. `drop`: the pressure below which the jet is falling away and may flutter, MPa.
 */
export interface End { top: number; fades: number; gone: number; low: number; drop: number }
const ends = new WeakMap<Firing, End>();
export function endOf(f: Firing): End {
  let e = ends.get(f); if (e) return e; const top = f.frames.reduce((m, g) => Math.max(m, g.F), 1), a = f.frames; let half = 0; for (let i = 1; i < a.length; i++) half += ((a[i].F + a[i - 1].F) * (a[i].t - a[i - 1].t)) / 4;
  let j = a.length - 1; for (let left = half; j > 0 && left > 0; j--) left -= ((a[j].F + a[j - 1].F) * (a[j].t - a[j - 1].t)) / 2; const level = a.slice(j).reduce((m, g) => (g.F > m.F ? g : m), a[a.length - 1]), soft = level.F < 0.375 * top, low = soft ? (0.4 * level.F) / top : 0.15; // `level`: the highest thrust in the second half of the impulse
  const last = (share: number) => { let i = f.frames.length - 1; while (i > 0 && f.frames[i].F < share * top) i--; return Math.min(f.frames[i].t, f.burnTime); };
  ends.set(f, (e = { top, fades: last(low), gone: last(0.01), low, drop: 0.6 * (soft ? level.p : f.peak) })); return e;
}
/** The pressure, and the share of the highest thrust, at a time of a firing. */
export function pushAt(f: Firing, t: number) { const g = frameAt(f, t); return { p: g.p, share: g.F / endOf(f).top }; }
/**
 * The hiss of the last gas, 0–1. It comes out from under the jet as the thrust goes, is strongest when there is none left, and dies away
 * from there, however long the chamber still takes to empty: many a motor has no thrust for two seconds before its curve is at zero.
 */
export function lastGas(f: Firing, t: number) {
  const { fades, gone, low } = endOf(f); if (f.burst || t < fades) return 0;
  return 0.5 * (t < gone ? 1 - ease(0.01, low, pushAt(f, t).share) : Math.exp(-(t - gone) / clamp(0.7 * (f.burnTime - gone), 0.5, 1.6)));
}
/** The puffs of a charge that goes out and lights again, `over` s after the last thrust: how strong, 0–1, and the shortest and the longest wait for the next one, s. They grow weaker and rarer. */
export const puffs = (over: number) => (over < 0 ? { g: 1, wait: [0.10, 0.34] } : { g: over < 2.2 ? Math.exp(-over / 0.6) : 0, wait: [0.18 + 0.25 * over, 0.45 + 0.35 * over] });
/** The same for the size of the motor, by the length of the core of its jet, m: how strong they are, their pitch, and how much rarer. A chamber chuffs when it is small for its throat: a big one empties slowly, and hardly does it. */
export const chuffing = (core: number) => { const s = Math.max(0.1, core) / 2.2; return { g: Math.min(1.2, s ** -0.7), rate: clamp(s ** -0.3, 0.5, 1.5), rare: clamp(s ** 0.5, 0.7, 3) }; };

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
/**
 * How a burst is played: how strong, and how long and how low its gas rolls out and its steel tears. The length of a blast grows with the cube root of its energy, and half of that is played: the
 * charge of a 40 mm motor gives a sharp bang, that of a metre rolls for five seconds. How strong follows the distance measured in the same root, for that is what sets the pressure.
 */
export const bang = (b: Blast, dist: number) => { const Z = dist / Math.cbrt(b.tnt); return { k: clamp(0.86 + 0.12 * Math.log10(b.tnt / 0.1), 0.5, 1.15) * Math.min(1, 20 / Z) ** 0.35, long: clamp((b.tnt / 0.07) ** (1 / 6), 0.6, 1.9) }; };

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
/** How long the count runs, s: long enough for the siren to be heard as one. A second press starts the last second at once. */
export const LEAD = 6, LAST = 1;
/** How soon the motor of the siren brings the rotor up when the count is cut short, s. It has only that last second to find its voice. */
export const HASTE = 0.4;
/** How loud a firing is, LUFS at full volume, where the loudest three seconds of it are what `mix` says. */
export const loudOf = (mix: JetMix) => 20 * Math.log10(Math.hypot(mix.soft, mix.torn, 1e-3)) - 17.5;
/** The siren is the alarm for this firing, so it goes with it: `GAP` LU softer than the firing in the wide view, never louder than its full voice, `FULL` LUFS, and never more than 5 dB under that (`LEAST`), for a small motor needs a strong siren too. Both were measured over three seconds. */
export const FULL = -18, GAP = 1, LEAST = -5, sirenUnder = (firing: number) => clamp(firing - GAP - FULL, LEAST, 0);
/**
 * The warning siren. A motor turns a rotor, and the ports in it chop the air: each rotor has rows of ports, and a row with n of them
 * gives n puffs in one turn. `hz`: pitch of the first row of the first rotor at full speed. `loud`: gain, which makes one siren as loud as
 * another. `rotors`: speed against the first one, strength, and its rows as [ports, strength]. `up` and `down`: how slowly it takes speed and
 * loses it, s (it is heavy: the motor is only switched on and off, and the wail comes from that). `rough`: how unlike each other the ports
 * are, 0–1, which is the growl. `mouth`: the lowest pitch that the horn passes and the two that it favours, Hz. `drive`: when the motor is
 * switched on (1) and off (0), s of the count.
 */
export interface SirenVoice { hz: number; loud: number; rotors: [speed: number, strength: number, rows: [ports: number, strength: number][]][]; up: number; down: number; rough: number; mouth: [number, number, number]; drive: [t: number, on: 0 | 1][] }
export const SIRENS = {
  /** Two rotors, 6 to 5, that beat against each other. It wails. */
  wail: { hz: 415, loud: 0.73, rotors: [[1, 1, [[10, 1]]], [1.199, 0.85, [[10, 1]]]], up: 0.8, down: 2.6, rough: 0.12, mouth: [210, 780, 1750], drive: [[-LEAD, 1], [-3.9, 0], [-2.8, 1], [-0.15, 0]] },
  /** One big rotor with two rows of ports: deeper, slower and rougher. It wails too. */
  heavy: { hz: 235, loud: 1, rotors: [[1, 1, [[10, 1], [12, 0.8]]]], up: 1.2, down: 3.6, rough: 0.4, mouth: [180, 620, 1500], drive: [[-LEAD, 1], [-3.5, 0], [-2.4, 1], [-0.15, 0]] },
  /** Two rotors that run almost alike. It winds up and holds one note, with a slow beat in it. */
  steady: { hz: 330, loud: 0.62, rotors: [[1, 1, [[10, 1]]], [1.0036, 0.9, [[10, 1]]]], up: 0.9, down: 2.8, rough: 0.16, mouth: [170, 700, 1650], drive: [[-LEAD, 1], [-0.15, 0]] },
} satisfies Record<string, SirenVoice>;
/** The one that is heard on the range. */
export const SIREN: keyof typeof SIRENS = 'heavy';
/**
 * Three things that can be had in two ways, for the owner to choose by ear; the first of each is what players hear. `siren`: under the jet the rotor 'runs' down by itself, for eight seconds, or it 'drops':
 * a brake stops it as the motor lights, and it is gone in a second. `lost`: the tune over a lost motor is 'comic' (a bass that steps down, a trombone that cannot hold its note, a washer) or 'grave' (a
 * drum and two low horns). `phone`: on an iPhone the game is 'playback', heard although the switch at the side says silent, which stops the player's own music; or 'ambient', which lets their music play
 * and obeys the switch.
 */
export interface Choices { siren: 'runs' | 'drops'; lost: 'comic' | 'grave'; phone: 'playback' | 'ambient' }
export const CHOICES: Choices = { siren: 'runs', lost: 'comic', phone: 'playback' };
/** How soon the brake stops the rotor of a siren that drops, s. */
export const BRAKE = 0.45;
/** Is the motor of the siren switched on at this time of the count? */
export const driven = (v: SirenVoice, t: number) => v.drive.reduce((on, [at, to]) => (at <= t ? to : on), 0);
/** The speed of the rotor, 0–1, if the count has run from its start until now. `first`: the speed that the motor gives it at once. */
export function rotorAt(v: SirenVoice, t: number, first = 0) {
  let w = first; v.drive.forEach(([at, on], i) => { if (t > at) w = on + (w - on) * Math.exp(-(Math.min(t, v.drive[i + 1]?.[0] ?? Infinity) - at) / (on ? v.up : v.down)); }); return t > v.drive[0][0] ? w : 0;
}
/** How loud it is at a speed, 0–1. The faster the rotor, the harder it throws the air. */
export const throws = (w: number) => clamp(w) ** 1.2;
/**
 * One turn of a rotor as harmonics of the turn itself (cosine and sine parts, with a strength of 1 together). A port lets the air through for `OPEN` of
 * the way to the next one and needs `EDGE` of it to open and to close, which gives a strong row of harmonics. If all ports were the same,
 * only every tenth harmonic would sound: the small differences fill the gaps, and that is heard as a growl at the pace of the turn.
 */
export function chopped(rows: [ports: number, strength: number][], rough: number, chance: () => number, most = 420) {
  const OPEN = 0.3, EDGE = 0.08, sinc = (x: number) => (x ? Math.sin(Math.PI * x) / (Math.PI * x) : 1), cos = new Float32Array(most + 1), sin = new Float32Array(most + 1);
  for (const [n, strength] of rows) { const port = Array.from({ length: n }, (_, i) => ({ g: 1 + rough * (2 * chance() - 1), at: (i + 0.12 * rough * (2 * chance() - 1)) / n })); for (let m = 1; m <= most; m++) { const k = m / n, a = strength * sinc(OPEN * k) * sinc(EDGE * k); for (const { g, at } of port) { cos[m] += (a * g * Math.cos(2 * Math.PI * m * at)) / n; sin[m] += (a * g * Math.sin(2 * Math.PI * m * at)) / n; } } }
  let e = 0; for (let m = 1; m <= most; m++) e += (cos[m] ** 2 + sin[m] ** 2) / 2; const k = 1 / Math.sqrt(e); return { cos: cos.map((v) => v * k), sin: sin.map((v) => v * k) };
}
/** Birds are quiet while people are busy, for half a minute after a firing, and for longer after a burst, s. */
export const hush = (burst: boolean) => (burst ? 45 : 26);

// ---- the cut scene of the weekly fly-off ----
/**
 * GAME: how the film of the fly-off sounds. `top`: the loudest that its jets together may be, LUFS: under a firing of a metre (−15) and far under a burst (−12), for it is a film that is watched, not a test that
 * is stood beside. `within`: all rockets light inside so many s, each at its own moment: eight at once would be one click. `ground`: by this height, m, the range below is no longer heard. `aloft`: from
 * the first to the second height, m, the wind of the climb comes up; `held`: what is left of it while the winner flies alone. `stings`: the knock on wood for the podium by place, [voice, gain]: the first
 * place a little more than the second and third, any other place one knock. `fail`: the gain of the thud of a motor that fails, and `drop` of the breath of air with which a rocket falls away; on race day `gust` of the puff of a gust, and `pass` of the light knock when one of the first passes another.
 */
export const FLIGHT = { top: -18, within: 0.32, ground: 160, aloft: [40, 700] as [number, number], held: 0.45, fail: 0.2, drop: 0.04, gust: 0.026, pass: 0.16, stings: { first: ['sting1', 0.34], podium: ['sting2', 0.33], placed: ['sting', 0.28] } } as const;
/**
 * The jets of the film: the mix of one motor, of which `burning` burn (a fraction while one lights or dies), in air of `air` times the density at the ground. The power of sound adds up, so n jets are √n
 * as strong as one; thin air carries less, with the root of its density. Never louder than `FLIGHT.top`.
 */
export function flightMix(one: JetMix, burning: number, air: number): JetMix {
  const k0 = Math.sqrt(Math.max(0, burning) * clamp(air, 0, 1)), k = k0 * Math.min(1, amp(FLIGHT.top - loudOf({ ...one, soft: one.soft * k0, torn: one.torn * k0 }))); return { ...one, soft: one.soft * k, torn: one.torn * k, tear: one.tear * k, low: one.low * k, hiss: one.hiss * k };
}
/** When the i-th of n rockets lights, s after the first: in a row, each a little off its place in it (`chance` 0–1), so that they are heard as many and never as one. */
export const litAt = (i: number, n: number, chance: number) => ((i + 0.7 * clamp(chance)) * FLIGHT.within) / Math.max(1, n);
/** The wind of the climb, 0–1, at a height in m; `alone`: the winner flies on by itself, and all is held quiet. */
export const windAloft = (high: number, alone: boolean) => { const k = clamp((high - FLIGHT.aloft[0]) / (FLIGHT.aloft[1] - FLIGHT.aloft[0])); return k * k * (3 - 2 * k) * (alone ? FLIGHT.held : 1); };
/** Which knock the podium gets for a place: 0 or none is a place outside the picture. */
export const stingOf = (place: number) => FLIGHT.stings[place === 1 ? 'first' : place === 2 || place === 3 ? 'podium' : 'placed'];

// ---- the tools ----
/** What a hand feels when a size moves from `was` to `now`: a stop at either end, a click at each step if there are few of them, or at every tenth. */
export function detent(was: number, now: number, min: number, max: number, step: number): '' | 'step' | 'stop' {
  if (was === now || !(max > min)) return ''; const e = step / 1000; if ((now >= max - e && was < max - e) || (now <= min + e && was > min + e)) return 'stop';
  const n = (max - min) / step, each = n <= 24 ? step : n <= 240 ? 10 * step : (max - min) / 20, at = (v: number) => Math.floor((v - min) / each + 1e-6); return at(was) !== at(now) ? 'step' : '';
}

// ---- the settings ----
/**
 * Volumes in %, as the sliders show them. `all` is the master. These are the values of a first visit; whoever has moved a slider or the switch keeps what was stored then. They are set for a phone and a
 * laptop, which show about 20 LU between the softest and the loudest thing: a click of the tools lies near −36 LUFS, the night near −48, a small motor near −23 and the largest near −15.
 */
export interface Volumes { on: boolean; all: number; range: number; place: number; tools: number }
export const VOLUMES: Volumes = { on: true, all: 100, range: 100, place: 90, tools: 75 }, VOLUME_KEY = 'refdb-motor-sound';
export function readVolumes(text: string | null): Volumes {
  let s: Record<string, unknown> = {}; try { const v = JSON.parse(text ?? '{}'); if (v && typeof v === 'object') s = v; } catch { /* not ours */ }
  const n = (k: 'all' | 'range' | 'place' | 'tools') => { const v = s[k]; return typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), 0, 100) : VOLUMES[k]; }; return { on: typeof s.on === 'boolean' ? s.on : true, all: n('all'), range: n('range'), place: n('place'), tools: n('tools') };
}
/** The gain of a volume: the ear hears each step of the slider as about the same. */
export const gainOf = (v: number) => clamp(v / 100) ** 2;
