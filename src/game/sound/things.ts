// The voices of the things that move on the range and in the hall: one row for each name of `CUES` (props/cue.ts), and nothing else anywhere.
//
//   To add one   put its name into CUES, with a line on how it should sound, and write a row in THINGS under that name: how loud it is, at how many metres from the camera, how long it lasts, and the layers it is made of. That is all: it is made
//                with the other sounds, it comes from the place that `propCue(name, at)` gives, and the tests of the row are there already.
//   It goes on   with `goes: true` the row is made without a seam, and is heard for as long as somebody asks for it: call propCue in each picture while the thing moves. Half a second after the last
//                call it has died away, whatever became of the thing: nothing has to be told to stop.
//   What else    ends a voice is the same for all of them: the range or the hall is left, another station is looked at, the page is hidden, the sound is off, or the count comes to its last two seconds (one for a row that is `late`).
//
//   The film     of the making has rows of its own, under 'film.' and the name of its cue (lib/game/filmcues.ts). What goes on in it is a machine: a row in MACHINES (hall.ts).
//   The panic    at the siren too: 'panic.' and the name of the moment (lib/game/panic.ts).
//
// They are small beside the motor, the siren and the count. No Web Audio in here.
import { PATTER } from '../../lib/game/panic.ts';
import { bell, filter, rng, sheet, single, type Made } from './make.ts';

const PART = 1023, TAU = 2 * Math.PI, ease = (k: number) => Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, k)));
/** Lays itself over a row of samples. In a voice that goes on, what runs past the end is laid over the beginning. */
type Layer = (d: Float32Array, sr: number, r: () => number, round: boolean) => Generator<undefined, void>;
/** A layer from what it is at each moment, t s after its own beginning. `loud` is its highest point. */
const put = (at: number, secs: number, loud: number, voice: (sr: number, r: () => number, round: boolean) => (t: number, i: number) => number): Layer => function* (d, sr, r, round) {
  const n = Math.round(sr * secs), i0 = Math.round(sr * at), q = new Float32Array(n), v = voice(sr, r, round); let top = 1e-9; for (let i = 0; i < n; i++) { q[i] = v(i / sr, i); top = Math.max(top, Math.abs(q[i])); if (!(i & PART)) yield; }
  for (let i = 0; i < n; i++) { const j = round ? (i0 + i) % d.length : i0 + i; if (j < d.length) d[j] += (loud / top) * q[i]; }
};
/** How it comes and goes, 0–1. Two halves laid over each other are as loud as the whole: of tones that is so for the square, and of noise for the thing itself. */
const swell = (t: number, secs: number, up: number, down: number) => ease(t / up) * ease((secs - t) / down);
/** A motor, or gears: from `hz` to `to`. It winds up from `wind` of its pitch and runs down to it. `edge`: how strong each overtone is beside the one below it. `rough`: how much it grinds. */
export const hum = (at: number, secs: number, loud: number, hz: number, { to = hz, up = 0.2, down = 0.3, edge = 0.5, rough = 0.15, wind = 0.5 } = {}) => put(at, secs, loud, (sr, r, round) => {
  let ph = 0; const dust = filter('band', Math.min(6000, 5 * hz), 0.5, sr), many = Math.min(40, Math.ceil(Math.log(0.03) / Math.log(edge))), low = round ? 1 : wind; return (t) => { const on = swell(t, secs, up, down) ** 2; ph += (TAU * hz * (to / hz) ** (t / secs) * (low + (1 - low) * on)) / sr; let v = 0; for (let h = 1, a = 1; h <= many; h++, a *= edge) v += a * Math.sin(h * ph + 1.3 * h * h); return on * v * (1 + rough * Math.sin(ph / 4)) + Math.sqrt(on) * rough * 1.6 * dust(bell(r)); };
});
/** Air, gas, dust, cloth: noise round a pitch that goes from `hz` to `to`. `q`: how narrow. `beat`: it swells so many times a second. */
export const air = (at: number, secs: number, loud: number, hz: number, { to = hz, q = 0.6, up = 0.1, down = 0.2, beat = 0, deep = 0.8 } = {}) => put(at, secs, loud, (sr, r) => {
  let a = 0, b = 0, g = 0, c = 0, e = 0; return (t, i) => { if (!(i & 31)) { g = Math.tan((Math.PI * Math.min(0.45 * sr, hz * (to / hz) ** (t / secs))) / sr); c = 1 / (1 + g * (g + 1 / q)); e = beat ? 1 - deep * (0.5 + 0.5 * Math.cos(TAU * beat * t)) ** 1.5 : 1; } const w = bell(r) - b, x = c * (a + g * w), y = b + g * x; a = 2 * x - a; b = 2 * y - b; return e * swell(t, secs, up, down) * x; };
});
/** Something is struck, and rings for `ring` s at its lowest pitch `lo`, up to `hi`, in `n` tones that do not fit into each other. `dry`: the knock itself. The same pitches are the same thing, struck again. */
export const hit = (at: number, loud: number, lo: number, ring: number, { hi = 9 * lo, n = 7, dry = 0.4 } = {}) => put(at, Math.max(0.02, 6 * ring), loud, (sr, r) => {
  const s = rng(Math.round(lo * 7 + hi)), tones = sheet(s, n, lo, hi, ring).map(([f, a, tau]) => ({ w: TAU * f, a, tau, p: 0.5 * s() })), high = filter('high', Math.min(3000, 1.5 * lo), 0.6, sr); return (t) => { let v = dry * 2 * high(bell(r)) * Math.exp(-t / Math.min(0.004, 0.2 * ring)); for (const q of tones) v += q.a * Math.exp(-t / q.tau) * Math.sin(q.w * t + q.p); return v * Math.min(1, t / 0.0004); };
});
/** A squeak, or a call: one tone that slides. `shake`: how far it trembles, `rate` times a second. `over`: its overtones. */
export const cry = (at: number, secs: number, loud: number, from: number, to: number, { shake = 0, rate = 33, over = [1, 0.3, 0.12], breath = 0.05 } = {}) => put(at, secs, loud, (sr, r) => {
  let ph = 0; const wind = filter('band', from, 1, sr); return (t) => { const k = t / secs; ph += (TAU * from * (to / from) ** (k * k * (3 - 2 * k)) * (1 + shake * Math.sin(TAU * rate * t))) / sr; let v = 0; over.forEach((a, h) => { v += a * Math.sin((h + 1) * ph); }); return Math.sin(Math.PI * k ** 0.7) ** 1.2 * (v + breath * 6 * wind(bell(r))); };
});
/** Crackle, sizzle, small things that rattle: `many` grains a second between two pitches, each `long` s. */
export const grains = (at: number, secs: number, loud: number, many: number, lo: number, hi: number, { long = 0.0012, up = 0.02, down = 0.2 } = {}) => put(at, secs, loud, (sr, r) => {
  let e = 0; const a = filter('high', lo, 0.6, sr), b = filter('low', hi, 0.6, sr), k = Math.exp(-1 / (long * sr)); return (t) => { if (r() < many / sr) e = Math.max(e, 0.2 + 0.8 * r() ** 2); e *= k; return swell(t, secs, up, down) * b(a(e * bell(r))); };
});
/** The same again, `n` times. */
export const times = (n: number, f: (i: number) => Layer | Layer[]): Layer[] => Array.from({ length: n }, (_, i) => f(i)).flat();

/** `loud`: its highest point, where 1 is full scale, for a camera at `near` m. From there on it grows softer with the distance. */
export interface Thing { loud: number; near: number; /** On the range: how much of it the valley answers. */ echo?: number; /** By how much its pitch differs each time, and by how many dB it may be softer. */ vary?: [pitch: number, dB: number]; /** It goes on for as long as it is asked for. */ goes?: boolean; /** Not again before so many s are over. */ wait?: number; /** On the range: it may be heard until one second before the ignition, and not only until two. For the end of a joke, and nothing else. */ late?: boolean;
  /** How long it lasts, s, what it is made of, and how many versions there are that take turns. */ secs?: number; of?: Layer[]; kinds?: number; /** Or it is the sound of that name. */ like?: string }

const GATE = [hum(0, 2.95, 1, 118, { up: 0.25, down: 0.4, edge: 0.7, rough: 0.3 }), hum(0, 2.9, 0.22, 590, { up: 0.3, down: 0.4, edge: 0.25 }), air(0, 2.9, 0.16, 900, { up: 0.3, down: 0.4 })];
const FOLK = { near: 14 }; // m: as far as most of them are from the camera
const PRESS = { loud: 0.055, near: 4.5 }, BELL = { hi: 5200, n: 5, dry: 0.1 };
export const THINGS: Record<string, Thing> = {
  // ---- the range ----
  'gate-down': { loud: 0.020, near: 14, secs: 3, of: GATE },
  'gate-up': { loud: 0.015, near: 14, like: 'gate-down' },
  'gate-shut': { loud: 0.040, near: 14, echo: 0.15, secs: 0.5, of: [hit(0, 1, 340, 0.045, { hi: 3600 }), hit(0.062, 0.34, 340, 0.045, { hi: 3600 }), hit(0.104, 0.2, 340, 0.045, { hi: 3600 }), hit(0.132, 0.12, 340, 0.045, { hi: 3600 }), hit(0, 0.5, 105, 0.03, { hi: 260, n: 2 })] },
  'flag-up': { loud: 0.020, near: 30, echo: 0.2, secs: 3.75, of: [...times(6, (i) => cry(0.12 + 0.54 * i, 0.17, 0.45 + 0.05 * (i % 3), 1750 + 60 * (i % 2), 2250, { shake: 0.012, over: [1, 0.5, 0.25, 0.1] })), hit(1.34, 0.8, 430, 0.10, { hi: 4200 }), hit(2.52, 0.5, 430, 0.10, { hi: 4200 }), air(3.35, 0.30, 0.9, 380, { q: 0.5, up: 0.015, down: 0.26 }), air(0, 3.4, 0.1, 700, { beat: 1.85 })] },
  'flag-down': { loud: 0.018, near: 30, echo: 0.2, secs: 2.3, of: [...times(15, (i) => cry(0.03 + 0.125 * i, 0.07, 0.35 + 0.1 * (i % 2), 2050 + 25 * i, 2300 + 25 * i, { over: [1, 0.5, 0.2] })), air(0, 2.0, 0.55, 800, { to: 1300, beat: 8, up: 0.15, down: 0.3 }), hit(1.98, 0.9, 430, 0.05, { hi: 4200 })] },
  'beacon-on': { loud: 0.030, near: 3, secs: 3.4, of: [air(0, 3.4, 0.8, 1300, { q: 1.4, beat: 1.4, up: 0.8, down: 1.2 }), hum(0, 3.4, 0.6, 210, { up: 0.7, down: 1.2, edge: 0.4 })] },
  'beacon-off': { loud: 0.026, near: 3, secs: 1.7, of: [air(0, 1.6, 0.8, 1300, { to: 420, q: 1.4, beat: 1.2, up: 0.1, down: 1.3 }), hum(0, 1.6, 0.6, 210, { to: 90, up: 0.1, down: 1.3, edge: 0.4 })] },
  'birds': { loud: 0.070, near: 70, echo: 0.35, secs: 2.9, of: [air(0, 2.4, 0.6, 1150, { q: 0.5, beat: 9.5, up: 0.04, down: 1.9, deep: 0.9 }), air(0.09, 2.3, 0.45, 1500, { q: 0.5, beat: 12.2, up: 0.05, down: 1.8, deep: 0.9 }), grains(0, 1.6, 0.6, 45, 900, 5200, { long: 0.004, down: 1.4 }), ...[0.42, 0.56, 1.12, 1.24, 1.36, 2.05].map((t, i) => cry(t, 0.075, 0.9 - 0.09 * i, 2350 + 120 * (i % 3), 3050, { shake: 0.03, over: [1, 0.55, 0.3], breath: 0.12 }))] },
  'tick': { loud: 0.055, near: 3, echo: 0.05, vary: [0.22, 9], like: 'tick' }, // the ticks are made with the other short sounds, six of them
  'lamp': { loud: 0.050, near: 5, secs: 0.06, of: [hit(0, 1, 820, 0.005, { hi: 5200, n: 5 }), hit(0.0065, 0.55, 1250, 0.004, { hi: 6400, n: 4 })] },
  // ---- the hall ----
  // in a voice that goes on, each pitch fits into its length a whole number of times, and into a quarter of it
  'crane-run': { loud: 0.030, near: 7, goes: true, secs: 4.2, of: [hum(0, 4.5, 1, 60, { up: 0.3, down: 0.3, edge: 0.8, rough: 0.4 }), hum(0, 4.5, 0.16, 1552 / 4.2, { up: 0.3, down: 0.3, edge: 0.3 }), air(0, 4.5, 0.55, 190, { q: 0.5, up: 0.3, down: 0.3 }), ...[0.92, 1.03, 3.02, 3.13].map((t) => hit(t, 0.4, 92, 0.05, { hi: 900, n: 5 })), ...times(4, (i) => hit(0.35 + 1.05 * i, 0.55, 1180, 0.16, BELL))] },
  'crane-hoist': { loud: 0.019, near: 7, goes: true, secs: 2, of: [hum(0, 2.3, 1, 186, { up: 0.3, down: 0.3, edge: 0.6, rough: 0.35 }), hum(0, 2.3, 0.3, 742, { up: 0.3, down: 0.3, edge: 0.3 }), air(0, 2.3, 0.25, 1500, { up: 0.3, down: 0.3 }), ...times(14, (i) => hit(i / 7 + 0.012 * (i % 3), 0.10 + 0.04 * (i % 2), 520, 0.012, { hi: 2600, n: 4 }))] },
  'crane-stop': { loud: 0.042, near: 7, wait: 0.4, secs: 1.5, of: [hum(0, 0.6, 0.45, 60, { to: 34, up: 0.02, down: 0.5, edge: 0.8, rough: 0.4 }), hit(0.14, 1, 118, 0.06, { hi: 2200, n: 9, dry: 0.8 }), hit(0.17, 0.3, 118, 0.06, { hi: 2200, n: 9 }), cry(0.62, 0.34, 0.06, 330, 265, { over: [1, 0.6, 0.4, 0.25], breath: 0.1 }), hit(0.95, 0.10, 640, 0.03, { hi: 3900 }), hit(1.06, 0.06, 640, 0.03, { hi: 3900 })] },
  'printer-coat': { loud: 0.022, near: 4.5, secs: 1.05, of: [air(0, 0.98, 1, 3300, { to: 4300, q: 0.55, up: 0.10, down: 0.16 }), hum(0, 0.98, 0.20, 330, { up: 0.08, down: 0.12, edge: 0.4 }), hit(0.955, 0.30, 700, 0.010, { hi: 4200, n: 5 })] },
  'printer-fire': { loud: 0.026, near: 4.5, secs: 1.75, kinds: 2, of: [grains(0, 1.7, 1, 70, 2600, 8000, { up: 0.05, down: 0.12 }), air(0, 1.7, 0.10, 2100, { up: 0.05, down: 0.12 })] },
  'arc-on': { loud: 0.055, near: 4.5, secs: 1.5, of: [hit(0, 1, 900, 0.004, { hi: 7000, dry: 2 }), grains(0, 0.12, 0.8, 900, 1200, 9000, { up: 0.001, down: 0.1 }), hum(0.02, 1.4, 0.34, 100, { up: 0.015, down: 1.2, edge: 0.86, rough: 0.7, wind: 1 }), grains(0.02, 1.4, 0.4, 260, 2200, 9000, { down: 1.1 })] },
  'arc-off': { loud: 0.030, near: 4.5, secs: 2.6, of: [hum(0, 0.07, 0.6, 100, { up: 0.004, down: 0.05, edge: 0.86, rough: 0.7, wind: 1 }), hit(0.05, 0.8, 1300, 0.004, { hi: 6000 }), air(0.02, 2.4, 0.30, 430, { q: 0.5, up: 0.05, down: 2 }), ...[0.42, 0.71, 1.18, 1.9].map((t, i) => hit(t, 0.75 - 0.1 * i, 2300 + 170 * i, 0.006, { hi: 8200, n: 3, dry: 0.2 }))] },
  'ct-door': { loud: 0.050, near: 4.5, secs: 2, of: [air(0.12, 1.45, 0.42, 170, { q: 0.5, up: 0.3, down: 0.12 }), hum(0.12, 1.45, 0.20, 84, { up: 0.25, down: 0.15, edge: 0.6, rough: 0.3 }), ...[0.38, 0.71, 1.02, 1.31].map((t) => hit(t, 0.12, 210, 0.02, { hi: 1500, n: 5 })), hit(1.56, 1, 66, 0.055, { hi: 620, n: 6, dry: 0.3 }), hit(1.565, 0.25, 330, 0.03, { hi: 2600 })] },
  'ct-scan': { loud: 0.018, near: 4.5, wait: 0.09, secs: 0.09, of: [hit(0, 1, 900, 0.005, { hi: 3400, n: 4, dry: 0.15 }), air(0, 0.08, 0.35, 1900, { up: 0.01, down: 0.05 })] },
  'press-close': { ...PRESS, loud: 0.022, secs: 3.3, of: [hum(0, 3.25, 1, 92, { up: 0.5, down: 0.45, edge: 0.72, rough: 0.35 }), hum(0, 3.25, 0.22, 414, { up: 0.5, down: 0.45, edge: 0.35 }), air(0, 3.2, 0.3, 520, { beat: 2.3, up: 0.5, down: 0.4, deep: 0.5 })] },
  'press-lock': { ...PRESS, secs: 3, of: [air(0, 1.78, 0.36, 140, { q: 0.5, up: 0.4, down: 0.1 }), hum(0, 1.78, 0.16, 71, { up: 0.4, down: 0.12, edge: 0.6, rough: 0.35 }), ...[0.35, 0.44, 0.92, 1.01, 1.4, 1.49].map((t) => hit(t, 0.16, 130, 0.035, { hi: 1100, n: 5 })), hit(1.76, 1, 87, 0.17, { hi: 1700, n: 10, dry: 0.5 }), hit(1.83, 0.18, 87, 0.17, { hi: 1700, n: 10 })] },
  'press-gas': { ...PRESS, loud: 0.022, secs: 4, of: [air(0, 3.9, 1, 650, { to: 3400, q: 1.1, up: 0.25, down: 1.6 }), air(0, 3.9, 0.45, 2200, { to: 5200, q: 0.5, up: 0.15, down: 1.8 }), hit(0, 0.35, 760, 0.012, { hi: 5200 })] },
  // ---- the panic at the siren: small and dry, for whoever listens. The siren lies between 400 and 2000 Hz, so what tells them apart lies above it, or is a knock ----
  'panic.jump': { ...FOLK, loud: 0.028, vary: [0.16, 3], secs: 0.42, of: [air(0, 0.13, 0.5, 1500, { to: 3100, q: 1.1, up: 0.09, down: 0.04 }), hit(0.10, 0.35, 610, 0.010, { hi: 4200, n: 5 }), cry(0.10, 0.31, 1, 1050, 2650, { shake: 0.10, rate: 21, over: [1, 0.4, 0.2, 0.1] })] },
  'panic.hang': { ...FOLK, loud: 0.020, vary: [0.10, 3], secs: 0.36, of: [cry(0, 0.35, 1, 3300, 2150, { shake: 0.010, rate: 14, over: [1, 0.06], breath: 0.10 })] },
  'panic.legs': { ...FOLK, loud: 0.045, vary: [0.10, 3], secs: 0.36, of: [air(0, 0.355, 0.30, 1900, { to: 2500, q: 0.8, beat: 19.2, up: 0.05, down: 0.08 }), ...times(6, (i) => hit(0.004 + PATTER / 6 * i, 0.8 + 0.2 * (i % 2), i % 2 ? 640 : 860, 0.011, { hi: 4300, n: 5, dry: 0.5 }))] },
  'panic.zip': { ...FOLK, loud: 0.034, vary: [0.12, 2], secs: 0.24, of: [air(0, 0.23, 1, 1100, { to: 6200, q: 1.8, up: 0.05, down: 0.10 }), cry(0, 0.17, 0.30, 700, 3600, { over: [1, 0.3] })] },
  'panic.squeak': { ...FOLK, loud: 0.026, vary: [0.14, 3], secs: 0.32, of: [cry(0, 0.20, 1, 2050, 2700, { shake: 0.035, rate: 47, over: [1, 0.6, 0.4, 0.2], breath: 0.12 }), cry(0.17, 0.13, 0.6, 2500, 2150, { shake: 0.035, rate: 47, over: [1, 0.6, 0.4, 0.2], breath: 0.12 }), air(0, 0.3, 0.12, 3000, { up: 0.02, down: 0.1 })] },
  'panic.bonk': { ...FOLK, loud: 0.085, wait: 0.2, vary: [0.08, 1], secs: 0.3, of: [hit(0, 1, 330, 0.034, { hi: 1500, n: 4, dry: 0.3 }), hit(0.001, 0.35, 900, 0.012, { hi: 3600, n: 4 })] },
  'panic.dizzy': { ...FOLK, loud: 0.018, vary: [0.14, 3], secs: 0.62, of: [cry(0, 0.61, 1, 2300, 1500, { shake: 0.13, rate: 7.5, over: [1, 0.12], breath: 0.02 })] },
  'panic.hat': { ...FOLK, loud: 0.085, vary: [0.10, 2], secs: 0.36, of: [hit(0, 1, 760, 0.014, { hi: 3800, n: 5 }), hit(0.236, 0.4, 820, 0.012, { hi: 3800, n: 5 })] },
  'panic.hop': { ...FOLK, loud: 0.080, vary: [0.10, 3], secs: 0.1, of: [hit(0, 1, 820, 0.013, { hi: 3800, n: 5 })] },
  'panic.papers': { ...FOLK, loud: 0.026, secs: 1.5, of: [air(0, 0.3, 1, 2600, { to: 3800, q: 0.6, up: 0.02, down: 0.2, beat: 26 }), air(0.12, 1.35, 0.5, 3400, { q: 0.6, up: 0.1, down: 1.1, beat: 13, deep: 0.95 }), grains(0, 1.45, 0.5, 60, 2200, 8000, { long: 0.003, up: 0.01, down: 1.2 })] },
  'panic.creak': { ...FOLK, loud: 0.034, wait: 0.35, vary: [0.08, 2], secs: 0.62, of: [...times(17, (i) => hit(0.55 * (i / 16) ** 0.72, 0.45 + 0.55 * (i / 16), 680 + 34 * i, 0.007, { hi: 3600 + 90 * i, n: 5, dry: 0.3 })), cry(0.05, 0.54, 0.35, 480, 1050, { shake: 0.06, rate: 41, over: [0.5, 1, 0.7, 0.5, 0.3], breath: 0.1 })] },
  'panic.pop': { ...FOLK, late: true, loud: 0.060, wait: 0.12, vary: [0.12, 1], secs: 0.12, of: [cry(0, 0.055, 1, 420, 1500, { over: [1, 0.15], breath: 0 }), hit(0.030, 0.35, 1150, 0.006, { hi: 5200, n: 4 }), air(0.03, 0.05, 0.25, 2600, { up: 0.003, down: 0.04 })] },
  'panic.knock': { ...FOLK, late: true, loud: 0.055, secs: 0.92, of: times(12, (i) => hit(0.0755 * i, 0.75 + 0.25 * ((i * 5) % 3) / 2, i % 2 ? 420 : 455, 0.014, { hi: 2900, n: 6, dry: 0.5 })) },
  'panic.whoop': { ...FOLK, late: true, loud: 0.026, vary: [0.10, 2], secs: 0.26, of: [cry(0, 0.25, 1, 620, 2300, { over: [1, 0.4, 0.22, 0.1], breath: 0.08 })] },
  // ---- the film of the making: no place, always from in front ----
  'film.scene': { loud: 0.036, near: 1, secs: 0.16, of: [hit(0, 1, 230, 0.013, { hi: 1700, n: 5, dry: 0.25 }), hit(0.052, 0.45, 300, 0.010, { hi: 2000, n: 4, dry: 0.25 })] },
  'film.pen': { loud: 0.022, near: 1, secs: 3, of: times(13, (i) => air(0.04 + 0.222 * i + 0.03 * ((7 * i) % 3), 0.10 + 0.04 * ((5 * i) % 3), 0.5 + 0.16 * ((3 * i) % 4), 2900 + 300 * (i % 3), { to: 4300, q: 0.8, up: 0.015, down: 0.07 })) },
  'film.tick': { loud: 0.032, near: 1, secs: 0.24, of: [air(0, 0.06, 0.7, 3400, { to: 2700, q: 0.8, up: 0.004, down: 0.03 }), hit(0, 0.6, 900, 0.004, { hi: 4200, n: 4 }), air(0.075, 0.13, 1, 2800, { to: 4600, q: 0.8, up: 0.008, down: 0.09 })] },
  'film.cart': { loud: 0.034, near: 1, secs: 2.8, of: [air(0, 2.75, 1, 150, { q: 0.45, up: 0.4, down: 0.7 }), air(0, 2.75, 0.18, 900, { q: 0.4, up: 0.4, down: 0.7, beat: 3.4 }), ...times(9, (i) => hit(0.2 + 0.27 * i, 0.22 + 0.06 * (i % 3), 118, 0.028, { hi: 1000, n: 5 })), ...times(4, (i) => cry(0.42 + 0.58 * i, 0.15, 0.09, 1420, 1600, { shake: 0.012, over: [1, 0.4, 0.2] }))] },
  'film.set-down': { loud: 0.095, near: 1, secs: 1, of: [hit(0, 1, 84, 0.05, { hi: 760, n: 7, dry: 0.7 }), hit(0.028, 0.35, 150, 0.03, { hi: 1300, n: 5 }), air(0.12, 0.75, 0.10, 2700, { to: 1500, up: 0.04, down: 0.6 })] },
  'film.rolls': { loud: 0.030, near: 1, secs: 3.6, of: [hum(0, 3.55, 1, 64, { up: 0.35, down: 0.45, edge: 0.8, rough: 0.4 }), hum(0, 3.5, 0.18, 305, { up: 0.35, down: 0.45, edge: 0.35 }), ...[0.9, 1.75, 2.7].map((t, i) => hit(t, 0.55 - 0.06 * i, 148, 0.09, { hi: 1700, n: 8, dry: 0.2 }))] },
  'film.touch': { loud: 0.055, near: 1, vary: [0.05, 2], secs: 0.6, of: [hit(0, 1, 620, 0.06, { hi: 5400, n: 7, dry: 0.5 }), hit(0, 0.55, 165, 0.018, { hi: 520, n: 3 })] },
  'film.weld-off': { loud: 0.028, near: 1, secs: 0.85, of: [air(0, 0.07, 0.5, 3900, { up: 0.004, down: 0.05 }), hit(0.27, 0.9, 2150, 0.007, { hi: 7800, n: 3, dry: 0.2 }), hit(0.66, 0.6, 2480, 0.006, { hi: 8200, n: 3, dry: 0.2 })] },
  'film.forming-off': { loud: 0.018, near: 1, secs: 1.3, of: [hum(0, 1.25, 1, 98, { to: 42, up: 0.03, down: 1.1, edge: 0.72, rough: 0.35, wind: 0.7 }), air(0, 1, 0.3, 520, { to: 210, up: 0.03, down: 0.85 }), hit(0.015, 0.35, 180, 0.03, { hi: 1500 })] },
  'film.cut-off': { loud: 0.016, near: 1, secs: 1.2, of: [hum(0, 1.15, 1, 176, { to: 74, up: 0.03, down: 1, edge: 0.6, rough: 0.2, wind: 0.7 }), hit(0.01, 0.4, 1150, 0.03, { hi: 6200, n: 5, dry: 0.2 })] },
  'film.winding-off': { loud: 0.020, near: 1, secs: 1.15, of: [hum(0, 0.85, 0.6, 262, { to: 110, up: 0.03, down: 0.75, edge: 0.5, rough: 0.2, wind: 0.7 }), air(0, 0.8, 0.35, 1300, { to: 520, up: 0.03, down: 0.7 }), hit(0.96, 0.8, 2500, 0.006, { hi: 7800, n: 4, dry: 1 }), hit(0.992, 1, 1900, 0.006, { hi: 6900, n: 4, dry: 1 })] },
  'film.arc-off': { loud: 0.030, near: 1, like: 'arc-off' },
  'film.lift': { loud: 0.032, near: 1, secs: 1.6, of: [hum(0, 1.4, 0.2, 208, { up: 0.15, down: 0.3, edge: 0.45 }), grains(0.12, 1.45, 1, 520, 1900, 7500, { long: 0.002, up: 0.2, down: 1 }), air(0.12, 1.4, 0.25, 2600, { to: 3600, up: 0.2, down: 1 })] },
  'film.fill': { loud: 0.032, near: 1, secs: 1.2, of: [air(0, 1.15, 1, 420, { to: 1500, q: 2, up: 0.08, down: 0.14 }), air(0, 1.15, 0.35, 2600, { q: 0.5, up: 0.08, down: 0.14 }), ...times(11, (i) => cry(0.05 + 0.095 * i + 0.02 * ((3 * i) % 4), 0.045, 0.20 + 0.05 * (i % 3), 480 + 85 * i, 700 + 110 * i, { over: [1], breath: 0 }))] },
  'film.gauge-up': { loud: 0.036, near: 1, secs: 2.75, of: [0, 0.29, 0.62, 1.0, 1.45, 1.98].flatMap((t, i) => [hum(t, 0.22 + 0.035 * i, 0.5 + 0.07 * i, 98 - 5 * i, { up: 0.05, down: 0.12, edge: 0.7, rough: 0.35, wind: 1 }), hit(t + 0.2 + 0.03 * i, 0.4 + 0.1 * i, 124, 0.028, { hi: 1000, n: 6 })]) },
  'film.gauge-down': { loud: 0.024, near: 1, secs: 0.95, of: [air(0, 0.92, 1, 4300, { to: 900, q: 0.6, up: 0.012, down: 0.75 }), hit(0, 0.4, 720, 0.010, { hi: 4600 })] },
  'film.slide': { loud: 0.024, near: 1, secs: 1.4, of: [air(0, 1.36, 1, 480, { to: 760, q: 0.8, up: 0.3, down: 0.3, beat: 5.5, deep: 0.3 }), air(0, 1.36, 0.35, 2100, { to: 2700, q: 0.6, up: 0.35, down: 0.35 })] },
  'film.bolts': { loud: 0.048, near: 1, secs: 3, of: times(6, (n) => [...times(7, (i) => hit(0.47 * n + 0.036 * i, 0.4 + 0.05 * i, 1850 + 40 * i, 0.004, { hi: 6400, n: 4 })), hit(0.47 * n + 0.262, 0.95, 690, 0.018, { hi: 4600, n: 5 })]) },
  'film.turn': { loud: 0.030, near: 1, secs: 2.3, of: [...times(4, (i) => air(0.5 * i, 0.46, 0.55 + 0.13 * i, 420 - 28 * i, { to: 330 - 20 * i, q: 1.1, up: 0.12, down: 0.16 })), air(0, 1.95, 0.2, 1900, { to: 1500, up: 0.1, down: 0.1, beat: 2 }), hit(1.98, 1, 122, 0.035, { hi: 900, n: 6, dry: 0.3 })] },
  'film.pins': { loud: 0.080, near: 1, secs: 2.7, of: times(6, (i) => hit(0.45 * i, 0.8 + 0.1 * (i % 3), 205 + 6 * (i % 2), 0.022, { hi: 1700, n: 6, dry: 0.4 })) },
  'film.plate': { loud: 0.034, near: 1, secs: 1.5, of: [air(0, 0.45, 0.5, 1700, { to: 850, up: 0.05, down: 0.25 }), ...times(4, (i) => hit(0.62 + 0.21 * i, 0.85 + 0.05 * (i % 2), 1180, 0.018, { hi: 5600, n: 6 }))] },
  'film.done': { loud: 0.024, near: 1, vary: [0, 0], secs: 2.2, of: [hum(0, 2.15, 1, 196, { up: 0.04, down: 2, edge: 0.28, rough: 0, wind: 1 }), hum(0, 2.15, 0.45, 293.7, { up: 0.06, down: 1.9, edge: 0.2, rough: 0, wind: 1 }), hit(0, 0.10, 392, 0.05, { hi: 1600, n: 3, dry: 0.1 })] },
};
/** One version of a voice, as a row of samples. */
export function* voiced({ secs = 1, of = [], goes = false }: Thing, sr: number, kind = 0): Made {
  const d = new Float32Array(Math.round(sr * secs)), r = rng(900 + 131 * kind + Math.round(1000 * secs)); for (const layer of of) yield* layer(d, sr, r, goes); if (!goes) return single(d, sr, Math.min(0.03, 0.2 * secs)); let top = 1e-9; for (const v of d) top = Math.max(top, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] /= top; return d;
}
/** Every voice that has to be made, with its name. */
export const VOICES: [name: string, make: (sr: number) => Made][] = Object.entries(THINGS).filter(([, q]) => q.of).flatMap(([name, q]) => Array.from({ length: q.kinds ?? 1 }, (_, i): [string, (sr: number) => Made] => [name, (sr) => voiced(q, sr, i)]));
