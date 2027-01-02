// The sounds themselves, as rows of samples worked out in small steps: each maker is a generator that stops every few thousand
// samples, so that a long one never holds the page. No Web Audio in here, so that they can be measured outside a browser. Every
// maker gets the sample rate, and every single sound begins and ends at zero.
import type { Echo } from '../../lib/game/acoustics.ts';

export type Made<T = Float32Array> = Generator<undefined, T>;
const PART = 2047, TAU = 2 * Math.PI, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export const rng = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const bell = (r: () => number) => (r() + r() + r() + r() - 2) * 1.732; // near-normal, spread 1

/** The usual second-order filters. */
export function filter(kind: 'low' | 'high' | 'band', f: number, q: number, sr: number) {
  const w = (TAU * Math.min(f, 0.47 * sr)) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, b = kind === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : kind === 'high' ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [al, 0, -al], [b0, b1, b2] = b.map((v) => v / a0), a1 = (-2 * c) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x: number) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
/** Do something for each number below n, a few thousand at a time. */
function* each(n: number, f: (i: number) => void): Generator<undefined, void> { for (let i = 0; i < n; i++) { f(i); if ((i & 8191) === 8191) yield; } }
/** A loop without a seam: what runs on past the end is laid over the beginning. */
function* looped(d: Float32Array, n: number): Made { const x = d.length - n, out = d.slice(0, n); yield; for (let i = 0; i < x; i++) { const k = (i + 0.5) / x; out[i] = d[i] * Math.sin((Math.PI / 2) * k) + d[n + i] * Math.cos((Math.PI / 2) * k); } return out; }
/** A single sound: no step at the start, faded out at the end, and its highest point at 1. */
export function single(d: Float32Array, sr: number, fade = 0.012) { const a = Math.round(sr * 0.00025), b = Math.min(d.length >> 1, Math.round(sr * fade)); for (let i = 0; i < a; i++) d[i] *= i / a; for (let i = 0; i < b; i++) d[d.length - 1 - i] *= i / b; let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); if (top) for (let i = 0; i < d.length; i++) d[i] /= top; return d; }

// ---- the jet ----
/** The noise of the jet is made with its peak here, Hz, and played faster or slower for another motor. */
export const JET_HZ = 300;
/**
 * It is made for a big motor and for a small one too, for a noise can only be played so much slower or faster: at a sixth of its speed the fronts of
 * its shocks are six times as long and nothing is left above 2 kHz, and a big motor sounds as if it stood behind a wall. In a real one the roar gets lower with
 * the size, but the shocks stay almost as sudden. At nine times its speed the noise would come round again in less than a second.
 */
export const JETS = [75, JET_HZ, 1200];
/** Which of them is played for a pitch, Hz: the highest that need not be slowed down by more than a fifth. */
export const jetFor = (hz: number) => JETS.filter((v) => hz >= 0.8 * v).pop() ?? JETS[0];
/**
 * How far the torn noise has travelled as a loud wave (`steep` of `jetNoise`). Further, and its shocks have run into each other: one saw-tooth is left, whose strength falls with the square
 * of the pitch from the peak on, 8 dB under the measured spectrum at ten times the peak. At 0.6 the many small shocks are still there, as they are near a rocket.
 */
export const TORN = 1.0;
/**
 * Noise of a jet. Its spectrum is the sound-power spectrum of chemical rockets in NASA SP-8072 (section 2.1.2, fig. 5; NTRS 19710023719), read off the faired curve: per hertz, against the peak
 * (which is at a Strouhal number of 0.02), −11 dB at a tenth of the peak, −5 at a quarter, −1.5 at half, −1 at 2.5 times, −3 at 5 times, −7 at 10 times, −14 at 25 times, −21 at 50 times. That is one
 * rise of first order below a third of the peak and one fall of first order above five times the peak, which is a band filter of Q 0.24 at 1.27 times the peak. In third-octave bands it is level
 * within 4 dB from the peak to 25 times the peak: a rocket is no boom, and half of its sound lies above five times its peak.
 * With `steep` 0 that is all. Above it, the wave travels as a loud wave does: its crests run faster than its troughs, until fronts
 * stand up like shocks and the noise tears. That is the equation of Burgers without losses, solved exactly: the time at which a point of the
 * wave set out is the best of all parabolas (Hopf and Lax), and those are found in one run over the samples. The shocks take treble from the wave between them; a shelf gives it back, so that
 * the torn noise has the measured spectrum too (within 3 dB up to 50 times the peak).
 */
const HUMP = [1.27, 0.24], MILD = [1.15, 0.26], SHELF = [1.5, 5]; // the band filter: pitch ÷ peak, and Q. `MILD` is that of the noise without shocks, which falls a little sooner (2 dB less at 25 times the peak): where
// both are heard, the treble is that of the shocks, and they are not drowned. The shelf: how much treble it adds at `TORN`, and from how many times the peak. The torn noise of a small motor is made half as high again:
// its shocks lie above what a loudspeaker plays, so the shelf cannot give all of the treble back, and the wave would come out too low
/**
 * Above the pitch `from` a front is hardly longer than a sample, and nobody can hear one by itself. What is heard of the shocks of a small motor is that they come in bunches, some tens of them in a second:
 * that rasp makes it rip like a torch, where even noise hisses like a radio. `long`: how many waves a bunch lasts. `deep`: how far it stands out.
 */
const RIPS = { from: 600, long: 30, deep: 0.6 };
export function* jetNoise(sr: number, secs: number, steep: number, seed: number, hz = JET_HZ): Made {
  const n = Math.round(sr * secs), N = n + Math.round(sr * 0.08), r = rng(seed), [at, q] = steep ? HUMP : MILD, hump = filter('band', hz * at * (steep && hz > RIPS.from ? 1.5 : 1), q, sr), swell = filter('low', hz / 14, 0.6, sr), out = new Float32Array(N), u = new Float64Array(N);
  for (let i = 0; i < N; i++) { const s = clamp(swell(bell(r)) * 11, -2.2, 2.2); u[i] = hump(bell(r)) * Math.exp((steep ? 0.42 : 0.16) * s); if (!(i & PART)) yield; } // louder and softer spells, a few waves long
  let k = 0; yield* each(N, (i) => { k += u[i] * u[i]; }); k = 1 / Math.sqrt(k / N); yield* each(N, (i) => { u[i] *= k; });
  if (!steep) { out.set(u); } else {
    yield* each(N, (i) => { u[i] += 0.07 * (u[i] * u[i] - 1); }); // more push than pull, as in a loud jet
    const sig = (steep * sr) / (TAU * hz), phi = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1); let c = 0; for (let i = 0; i < N; i++) { c += u[i]; phi[i] = -c; if (!(i & PART)) yield; } // the parabolas are widest at `sig` samples for one unit of pressure
    let m = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < N; q++) { let s = 0; for (;;) { const p = v[m]; s = ((phi[q] - phi[p]) / (q - p)) * sig + (q + p) / 2; if (s > z[m]) break; m--; } m++; v[m] = q; z[m] = s; z[m + 1] = Infinity; if (!(q & PART)) yield; }
    for (let i = 0, j = 0; i < N; i++) { while (z[j + 1] < i) j++; let at = v[j]; // to a part of a sample: the wave keeps its value along the way
      for (const a of [at - 1, at]) { if (a < 0 || a + 1 >= N) continue; const u0 = u[a], du = u[a + 1] - u0, x = (i + sig * u0 - a) / (1 - sig * du); if (x >= 0 && x <= 1) { at = a + x; break; } } out[i] = (at - i) / sig; if (!(i & PART)) yield; }
  }
  if (steep) { const g = SHELF[0] * (steep / TORN) ** 0.6, k = 1 - Math.exp((-TAU * hz * SHELF[1]) / sr); let lo = 0; for (let i = 0; i < N; i++) { lo += k * (out[i] - lo); out[i] += g * (out[i] - lo); if (!(i & PART)) yield; } }
  const soft = filter('low', hz < 150 ? 8000 : 13500, 0.6, sr), deep = filter('high', 22, 0.7, sr), f = hz / RIPS.long, bunch = steep && hz > RIPS.from ? filter('low', f, 0.6, sr) : null, even = RIPS.deep / Math.sqrt((2.1 * f) / sr); for (let i = 0; i < N; i++) { out[i] = deep(soft(out[i])) * (bunch ? Math.exp(clamp(even * bunch(bell(r)), -1.3, 1.3)) : 1); if (!(i & PART)) yield; }
  let e = 0; yield* each(N, (i) => { e += out[i] * out[i]; }); const g = 0.2 / Math.sqrt(e / N); yield* each(N, (i) => { out[i] *= g; }); return yield* looped(out, n);
}
/** Even noise, for all that hisses, and through a filter for all that rumbles. */
export function* hiss(sr: number, secs: number, seed: number): Made { const n = Math.round(sr * secs), d = new Float32Array(n + Math.round(sr * 0.05)), r = rng(seed); for (let i = 0; i < d.length; i++) { d[i] = 0.2 * bell(r); if (!(i & PART)) yield; } return yield* looped(d, n); }

// ---- the place ----
/** The answer of the valley to a clap: each wall as a short knock, each edge of the wood and each hill as a wash of its own length and dullness, and a thin tail. Two channels, with an energy of 1 together. */
export function* valley(sr: number, echo: Echo[], seed = 5): Made<[Float32Array, Float32Array]> {
  const secs = 3, n = Math.round(sr * secs), out: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)], r = rng(seed);
  for (const e of echo) for (const side of [0, 1]) {
    const g = e.gain * Math.sqrt(0.5 * (1 + (side ? 1 : -1) * 0.8 * e.pan)), i0 = Math.round(sr * e.late), wall = e.smear < 0.02, long = Math.round(sr * e.smear * (wall ? 1.6 : 3.2)), f = filter('low', e.top, 0.6, sr), g2 = filter('low', e.top * 1.3, 0.6, sr); let sum = 0; const bit = new Float32Array(long + 400);
    for (let i = 0; i < bit.length; i++) { const t = i / sr, x = wall ? (i < long && r() < 14 / long ? bell(r) * Math.exp((-2.5 * i) / long) : i === 0 ? 1.6 : 0) : bell(r) * Math.sin(Math.PI / 2 * Math.min(1, t / (0.6 * e.smear))) ** 2 * Math.exp((-1.9 * t) / e.smear), y = g2(f(x)); bit[i] = y; sum += y * y; if (!(i & PART)) yield; }
    const k = g / Math.sqrt(sum || 1); for (let i = 0; i < bit.length && i0 + i < n; i++) out[side][i0 + i] += bit[i] * k * Math.min(1, (bit.length - i) / 300);
  }
  let all = 0; for (const d of out) yield* each(n, (i) => { all += d[i] * d[i]; });
  for (const d of out) { let a = 0, b = 0, sum = 0; const w = new Float32Array(n); for (let i = Math.round(0.09 * sr); i < n; i++) { const t = i / sr, c = 1 - Math.exp((-TAU * (350 + 2600 * Math.exp(-t / 0.35))) / sr); a += c * (bell(r) - a); b += c * (a - b); w[i] = b * Math.min(1, (t - 0.09) / 0.15) * Math.exp(-t / 0.42) * (1 + 2.2 * Math.exp(-t / 0.2)); sum += w[i] * w[i]; if (!(i & PART)) yield; } const k = Math.sqrt((0.16 * all) / sum); yield* each(n, (i) => { d[i] += k * w[i]; }); } // between the echoes: leaves and stones send back a little from everywhere
  all = 0; for (const d of out) yield* each(n, (i) => { all += d[i] * d[i]; }); const k = 1 / Math.sqrt(all), end = Math.round(sr * 0.3); for (const d of out) yield* each(n, (i) => { d[i] *= k * Math.min(1, (n - 1 - i) / end); }); return out;
}
/** Leaves: thousands of tiny ticks and scrapes, as even as leaves can be. The gusts are made when it is played: in here the same ones would come again and again. */
export function* leaves(sr: number, secs: number, seed: number): Made { const n = Math.round(sr * secs), d = new Float32Array(n + Math.round(sr * 0.4)), r = rng(seed), band = filter('band', 3800, 0.45, sr), high = filter('high', 900, 0.6, sr), gust = filter('low', 0.9, 0.6, sr); let e = 0, k = 0.99; for (let i = 0; i < d.length; i++) { const many = Math.exp(clamp(gust(bell(r)) * 30, -0.2, 0.2)); if (r() < (650 * many) / sr) { e = Math.max(e, (0.25 + r() * r()) * many); k = Math.exp(-1 / (sr * (0.0006 + 0.0035 * r()))); } e *= k; d[i] = high(band(bell(r) * (e + 0.05 * many))); if (!(i & PART)) yield; } let q = 0; yield* each(d.length, (i) => { q += d[i] * d[i]; }); const g = 0.1 / Math.sqrt(q / d.length); yield* each(d.length, (i) => { d[i] *= g; }); return yield* looped(d, n); }

/** Single drops on the sheets of a roof, each on a spot of its own: some light, a few heavy that fall from the edge of the sheet. Two channels, for they fall left and right of whoever stands under it. */
export function* drops(sr: number, secs: number, seed = 17): Made<[Float32Array, Float32Array]> {
  const n = Math.round(sr * secs), out: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)], r = rng(seed), taps: Float32Array[] = []; for (let i = 0; i < 7; i++) taps.push(yield* struck(sr, 0.09, 400 + i, [{ tones: sheet(rng(420 + i), 7, 240 + 60 * i, 5200, 0.016, 0.1), rush: [0.9, 0.0018, 1100, 9000] }], 0.03));
  let c = 0; for (let at = 0.05; at < secs - 0.15; at += -Math.log(1 - 0.98 * r()) / 17) { const tap = taps[Math.floor(r() * taps.length)], g = 0.1 + 0.9 * r() ** 3.5, rate = 0.8 + 0.6 * r(), side = 0.5 + 0.42 * (2 * r() - 1), i0 = Math.round(sr * at), m = Math.floor((tap.length - 1) / rate), a = g * Math.sqrt(1 - side), b = g * Math.sqrt(side); for (let i = 0; i < m && i0 + i < n; i++) { const x = i * rate, k = Math.floor(x), v = tap[k] + (x - k) * (tap[k + 1] - tap[k]); out[0][i0 + i] += a * v; out[1][i0 + i] += b * v; if (!(++c & PART)) yield; } }
  return out;
}

/** Notes of a bird: when, how long, from which pitch to which, how loud, how far it trembles. */
type Note = [at: number, long: number, from: number, to: number, loud: number, shake?: number];
function* sung(sr: number, notes: Note[], over: number[] = [1, 0.12, 0.04], breath = 0.02, seed = 3): Made {
  const secs = Math.max(...notes.map((q) => q[0] + q[1])) + 0.03, d = new Float32Array(Math.round(sr * secs)), r = rng(seed), air = filter('band', 2 * notes[0][2], 0.8, sr); let c = 0;
  for (const [at, long, from, to, loud, shake = 0] of notes) { let ph = 0; const n = Math.round(sr * long), i0 = Math.round(sr * at); for (let i = 0; i < n; i++) { const k = i / n, f = from * (to / from) ** (k * k * (3 - 2 * k)) * (1 + shake * Math.sin(TAU * 31 * (i / sr))), env = Math.sin(Math.PI * k ** 0.7) ** 1.3 * loud; ph += (TAU * f) / sr; let v = 0; over.forEach((a, h) => { v += a * Math.sin((h + 1) * ph); }); d[i0 + i] += env * (v + breath * air(bell(r)) * 8); if (!(++c & PART)) yield; } }
  return single(d, sr, 0.02);
}
export const BIRDS: Record<string, { hour: 'day' | 'dusk' | 'night'; loud: number; make: (sr: number) => Made }> = {
  tit: { hour: 'day', loud: 0.5, make: (sr) => sung(sr, [0, 1, 2, 3, 4].flatMap((i): Note[] => [[i * 0.31, 0.10, 4350, 4250, 0.9], [i * 0.31 + 0.13, 0.14, 3180, 3080, 1]])) }, // two notes, up and down like a small saw
  finch: { hour: 'day', loud: 0.42, make: (sr) => sung(sr, [...Array.from({ length: 11 }, (_, i): Note => { const at = 0.115 * i - 0.0026 * i * i, f = 4700 - 190 * i; return [at, 0.062, f * 1.12, f * 0.82, 0.55 + 0.04 * i]; }), [1.02, 0.07, 2500, 3500, 1], [1.10, 0.05, 4300, 3300, 0.8], [1.17, 0.16, 2300, 3900, 0.9, 0.02]]) }, // a run downhill with a flourish
  dove: { hour: 'day', loud: 0.75, make: (sr) => sung(sr, [[0, 0.30, 455, 440, 0.6], [0.36, 0.62, 500, 470, 1], [1.06, 0.55, 480, 445, 0.8], [1.78, 0.24, 470, 460, 0.6], [2.08, 0.34, 475, 440, 0.7]], [1, 0.05], 0.10) }, // a wood pigeon, far off
  thrush: { hour: 'dusk', loud: 0.5, make: (sr) => sung(sr, [[0, 0.20, 1900, 2150, 0.9], [0.22, 0.13, 2500, 2350, 0.8], [0.37, 0.30, 1750, 1950, 1, 0.006], [0.72, 0.12, 2700, 2100, 0.7], [0.86, 0.26, 2050, 1800, 0.9], [1.16, 0.04, 5200, 4400, 0.35], [1.21, 0.04, 5600, 4200, 0.35], [1.27, 0.05, 4900, 5900, 0.3]], [1, 0.16, 0.05]) }, // a blackbird: slow flute notes and a twitter
  robin: { hour: 'dusk', loud: 0.35, make: (sr) => sung(sr, [[0, 0.09, 5200, 4300, 0.7], [0.12, 0.22, 3300, 3700, 0.8, 0.01], [0.38, 0.05, 6100, 5200, 0.5], [0.44, 0.05, 5900, 5000, 0.5], [0.50, 0.05, 5700, 4900, 0.5], [0.60, 0.34, 4100, 2700, 0.9, 0.008]]) },
  owl: { hour: 'night', loud: 0.56, make: (sr) => sung(sr, [[0, 0.75, 760, 800, 0.9], [2.1, 0.12, 780, 760, 0.35], [2.42, 1.35, 770, 730, 1, 0.022]], [1, 0.09, 0.03], 0.05) }, // a tawny owl: one long call, a pause, then the trembling one
};
/** Two crickets in the grass, each with its own pitch and its own time. */
export function* crickets(sr: number, secs: number, seed = 9): Made<[Float32Array, Float32Array]> {
  const n = Math.round(sr * secs), out: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)], r = rng(seed); let c = 0;
  for (const [f, every, side, loud] of [[4380, 0.47, 0.25, 1], [4710, 0.61, 0.8, 0.55]]) for (let at = 0.1; at < secs - 0.3; at += every * (0.94 + 0.12 * r()) + (r() < 0.06 ? 0.9 : 0)) for (let s = 0; s < 4; s++) { const i0 = Math.round(sr * (at + s * 0.034)), long = Math.round(sr * 0.021), g = loud * (0.55 + 0.15 * s); for (let i = 0; i < long; i++) { const k = i / long, v = g * Math.sin(Math.PI * k) ** 1.5 * Math.sin(TAU * f * (1 - 0.012 * k) * (i / sr)); out[0][i0 + i] += v * (1 - side); out[1][i0 + i] += v * side; if (!(++c & PART)) yield; } }
  return out;
}

// ---- things that are struck ----
/** One blow: tones that ring down (pitch, strength, time in s) and a rush of noise between two pitches. */
interface Blow { at?: number; g?: number; tones?: number[][]; rush?: [strength: number, time: number, from: number, to: number]; bend?: number }
function* struck(sr: number, secs: number, seed: number, blows: Blow[], fade?: number): Made {
  const d = new Float32Array(Math.round(sr * secs)), r = rng(seed); let c = 0;
  for (const { at = 0, g = 1, tones = [], rush, bend = 0 } of blows) { const i0 = Math.round(sr * at);
    for (const [f, a, tau] of tones) { const ph0 = 0.4 * r(), n = Math.min(d.length - i0, Math.round(sr * tau * 7)), up = sr * 0.0003; let ph = ph0; for (let i = 0; i < n; i++) { const t = i / sr; ph += (TAU * f * (1 + bend * Math.exp(-t / (tau * 0.5)))) / sr; d[i0 + i] += g * a * Math.min(1, i / up) * Math.exp(-t / tau) * Math.sin(ph); if (!(++c & PART)) yield; } }
    if (rush) { const [a, tau, lo, hi] = rush, h = filter('high', lo, 0.7, sr), l = filter('low', hi, 0.7, sr), n = Math.min(d.length - i0, Math.round(sr * tau * 7)); for (let i = 0; i < n; i++) { d[i0 + i] += g * a * Math.exp(-i / sr / tau) * l(h(bell(r))); if (!(++c & PART)) yield; } } }
  return single(d, sr, fade);
}
/** Tones of a sheet that lies on nothing: they do not fit into each other, and the high ones die first. */
export const sheet = (r: () => number, n: number, lo: number, hi: number, tau: number, tilt = 0.35) => Array.from({ length: n }, (_, i) => { const f = lo * (hi / lo) ** ((i + r()) / n); return [f, (0.5 + 0.5 * r()) * (lo / f) ** tilt, tau * (lo / f) ** 0.55 * (0.7 + 0.6 * r())]; });

/** A plate of the case that lands on concrete, and rattles until it lies. */
const plate = (seed: number) => (sr: number) => { const r = rng(seed), tones = sheet(r, 13, 420 + 260 * r(), 6200, 0.085), blows: Blow[] = []; let at = 0, gap = 0.045 + 0.05 * r(), g = 1; for (let i = 0; i < 7 && g > 0.06; i++) { blows.push({ at, g, tones, rush: [0.9, 0.0016, 900, 11000] }); at += gap; gap *= 0.62 + 0.1 * r(); g *= 0.44 + 0.2 * r(); } return struck(sr, 0.62, seed, blows); };
/** A lump of propellant: soft, with grit under it. */
const lump = (seed: number) => (sr: number) => { const r = rng(seed); return struck(sr, 0.16, seed, [{ tones: [[150 + 60 * r(), 1, 0.014], [310 + 90 * r(), 0.5, 0.008]], rush: [0.5, 0.007, 250, 2600] }, { at: 0.021 + 0.01 * r(), g: 0.35, rush: [0.6, 0.012, 700, 4200] }]); };
/** Cooling metal gives way by a hair. */
const tick = (seed: number) => (sr: number) => { const r = rng(seed), f = 1900 + 2600 * r(); return struck(sr, 0.06, seed, [{ tones: [[f, 1, 0.0055 + 0.004 * r()], [f * 1.593, 0.5, 0.003], [f * 2.47, 0.25, 0.002], [310 + 120 * r(), 0.22, 0.007]], rush: [0.18, 0.0004, 1500, 12000] }]); };

/** The pressure wave of a burst, with a push of 3 ms: a front, the push, and a long weaker pull. Something follows it from the ground, and `blow` is the gas that bursts out behind it, a rush that is bright for a moment: on a small speaker that is most of what is heard. */
export const FRONT = 0.003;
function* front(sr: number, push = FRONT, secs = 0.07, seed = 4, blow = 0): Made { const n = Math.round(sr * secs), d = new Float32Array(n), r = rng(seed); for (const [at, g] of [[0, 1], [push * 1.45, 0.42]]) for (let i = Math.round(sr * at); i < n; i++) { const t = i / sr - at, x = t / push; d[i] += g * (x < 1 ? (1 - x) * Math.exp(-0.9 * x) : -0.30 * Math.sin(Math.PI * Math.min(1, (x - 1) / 3.6))); } const rough = filter('high', 700, 0.6, sr); for (let i = 0; i < n; i++) d[i] += 0.22 * rough(bell(r)) * Math.exp(-i / sr / 0.009); yield; if (blow) { const rush = filter('band', 3400, 0.5, sr); for (let i = 0; i < n; i++) { const t = i / sr; d[i] += blow * rush(bell(r)) * (1 - Math.exp(-t / 0.002)) * Math.exp(-t / 0.06); } yield; } return single(d, sr, 0.03); }
/** The gas that rushes out and rolls: noise that grows darker and slower, with a heave in it. */
function* rolling(sr: number): Made { const n = Math.round(sr * 2.9), d = new Float32Array(n), r = rng(12), heave = filter('low', 7, 0.7, sr), mid = filter('band', 430, 0.35, sr); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = 1 - Math.exp((-TAU * (52 + 1500 * Math.exp(-t / 0.055) + 210 * Math.exp(-t / 0.45))) / sr), w = bell(r); a += k * (w - a); b += k * (a - b); c += k * (b - c); d[i] = 0.85 * mid(w) * Math.exp(-t / 0.13) * (1 - Math.exp(-t / 0.002)) + (0.35 * b + c) * (1 - Math.exp(-t / 0.004)) * (Math.exp(-t / 0.10) * 0.8 + Math.exp(-t / 0.62) * Math.exp(clamp(heave(bell(r)) * 26, -0.9, 0.9)) * (0.55 + 1.5 * Math.min(1, t / 0.3))); if (!(i & PART)) yield; } return single(d, sr, 0.5); }
/** Steel that tears: it holds and slips, eighty times a second and slower, and every slip strikes the sheet. */
function* ripped(sr: number): Made { const n = Math.round(sr * 0.75), d = new Float32Array(n), r = rng(23), bank = sheet(r, 11, 360, 5200, 1).map(([f, a]) => ({ a, f: filter('band', f, 16 + 22 * r(), sr) })), dry = filter('high', 1300, 0.6, sr); let next = 0, e = 0; for (let i = 0; i < n; i++) { const t = i / sr; let x = 0; if (i >= next) { x = (r() < 0.5 ? -1 : 1) * (0.4 + r()); e = Math.abs(x); next = i + (sr / (95 * Math.exp(-t / 0.5) + 18)) * (0.45 + 1.1 * r()); } e *= 0.9965; x += e * 0.22 * bell(r); let y = 0.10 * dry(x); for (const b of bank) y += b.a * b.f(x); d[i] = y * Math.exp(-t / 0.19); if (!(i & 511)) yield; } return single(d, sr, 0.1); }
/** The igniter: a crack like a whip, and the first sparks behind it. */
function* crack(sr: number): Made { const n = Math.round(sr * 0.16), d = new Float32Array(n), r = rng(31), high = filter('high', 500, 0.6, sr); for (let i = 0; i < n; i++) { const t = i / sr, x = t / 0.00055; d[i] = (x < 1 ? (1 - x) * 1.1 : -0.4 * Math.exp(-(x - 1) / 1.4)) + 0.8 * high(bell(r)) * Math.exp(-t / 0.0035) + 0.22 * high(bell(r)) * Math.exp(-t / 0.028); } yield; for (let q = 0; q < 9; q++) { const i0 = Math.round(sr * (0.004 + 0.05 * r() ** 1.5)), g = 0.4 * r() * Math.exp(-i0 / sr / 0.03), w = sr * (0.0002 + 0.0003 * r()); for (let i = 0; i < 5 * w && i0 + i < n; i++) d[i0 + i] += g * (1 - i / w) * Math.exp(-i / w); } return single(d, sr, 0.04); }
/**
 * The horn of the range, for the last three seconds of the count: a disc that a magnet makes buzz, as on a lorry or a boat, short and always the same. Most of it lies between 1.5 and 3.5 kHz,
 * where the siren that wails beside it has little, and where a phone is loudest.
 */
function* pip(sr: number): Made { const long = 0.17, n = Math.round(sr * 0.24), d = new Float32Array(n), r = rng(41), air = filter('band', 2300, 0.7, sr); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, f = 415 * (1 - 0.06 * Math.exp(-t / 0.012)) * (1 + 0.004 * Math.sin(TAU * 27 * t)); ph += (TAU * f) / sr; let v = 0; for (let h = 1; h <= 12; h++) { const q = h * f; v += (0.30 / h + 0.55 * Math.exp(-(((q - 830) / 330) ** 2)) + 0.8 * Math.exp(-(((q - 2500) / 750) ** 2))) * Math.sin(h * ph + 1.7 * h * h); } d[i] = (v + 0.5 * air(bell(r))) * (1 - Math.exp(-t / 0.004)) * (t < long ? 1 : Math.exp(-(t - long) / 0.014)); if (!(i & 1023)) yield; } return single(d, sr, 0.02); }
/** The push of the gas as the pressure rises, at 100 Hz. */
function* thump(sr: number): Made { const n = Math.round(sr * 0.55), d = new Float32Array(n), r = rng(37), air = filter('low', 320, 0.7, sr); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += (TAU * 100 * (0.5 + 0.75 * Math.exp(-t / 0.045))) / sr; d[i] = (1 - Math.exp(-t / 0.003)) * (Math.exp(-t / 0.085) * (Math.sin(ph) + 0.28 * Math.sin(2 * ph + 0.6)) + 1.1 * air(bell(r)) * Math.exp(-t / 0.06)); if (!(i & PART)) yield; } return single(d, sr, 0.15); }
/** A puff of a charge that goes out and lights again. */
const chuff = (seed: number) => function* (sr: number): Made { const n = Math.round(sr * 0.30), d = new Float32Array(n), r = rng(seed), body = filter('band', 210, 0.7, sr), air = filter('band', 1100, 0.5, sr); for (let i = 0; i < n; i++) { const t = i / sr, w = bell(r); d[i] = (1 - Math.exp(-t / 0.007)) * (3 * body(w) * Math.exp(-t / 0.055) + 0.8 * air(w) * Math.exp(-t / 0.032)); if (!(i & PART)) yield; } return single(d, sr, 0.1); };

/** For a lost motor: three plucked steps down on a double bass, a muted trombone that cannot hold its last note, and a washer that is the last thing to lie down. */
function* lost(sr: number): Made {
  const n = Math.round(sr * 2.75), d = new Float32Array(n), r = rng(53);
  for (const [at, f, g] of [[0, 98, 0.85], [0.27, 92.5, 0.8], [0.54, 87.3, 1]]) { // a string is a loop that loses its edge a little on every trip
    const L = sr / f - 0.5, size = Math.floor(L), part = L - size, line = new Float32Array(size + 1), i0 = Math.round(sr * at), long = Math.min(n - i0, Math.round(sr * 0.95)), body = filter('band', 190, 1.1, sr), skin = filter('low', 1500, 0.7, sr); let s = 0, a = 0, last = 0; for (let i = 0; i <= size; i++) { a += 0.22 * (bell(r) - a); line[i] = a * (i < size * 0.55 ? 1 : 0.5); } let mean = 0; for (const v of line) mean += v / line.length; for (let i = 0; i <= size; i++) line[i] -= mean;
    for (let i = 0; i < long; i++) { const x = line[s], y = line[(s + 1) % (size + 1)], v = x + part * (y - x); last = 0.5 * v + 0.5 * last; line[s] = 0.9935 * last; s = (s + 1) % (size + 1); d[i0 + i] += 2.6 * g * (skin(v) + 0.9 * body(v)) * Math.min(1, (long - i) / 900); if (!(i & PART)) yield; }
  }
  const from = 0.55, long = 1.05, i0 = Math.round(sr * from), m = Math.round(sr * long), breath = filter('band', 1500, 0.8, sr); let ph = 0;
  for (let i = 0; i < m; i++) { const t = i / sr, k = t / long, f = 207.65 * 2 ** (-(0.6 * Math.max(0, k - 0.25) ** 1.6 * 2.6) / 12 - 0.5 * Math.exp(-t / 0.03) / 12) * (1 + 0.007 * k * Math.sin(TAU * 5.4 * t)), open = 520 + 1150 * Math.sin(Math.PI * Math.min(1, 0.16 + 1.02 * k)) ** 1.5; ph += (TAU * f) / sr; let v = 0; for (let h = 1; h <= 14; h++) { const q = h * f, bump = 1 / (1 + ((q - open) / 420) ** 2) + 0.24 / (1 + ((q - 2500) / 500) ** 2); v += (bump * Math.sin(h * ph + 0.3 * h)) / h ** 0.45; } d[i0 + i] += 0.42 * (v + 0.10 * breath(bell(r))) * Math.min(1, t / 0.035) * Math.min(1, (long - t) / 0.22) * (0.75 + 0.25 * Math.exp(-t / 0.2)); if (!(i & 255)) yield; }
  let at = 1.62, gap = 0.085; const tones = [[2930, 0.5, 0.020], [4710, 0.35, 0.013], [7180, 0.2, 0.007], [860, 0.25, 0.006]]; for (let q = 0; q < 30 && at < 2.68; q++) { const i1 = Math.round(sr * at), g = 0.30 * (q ? 0.55 * 0.965 ** q : 1) * (0.7 + 0.5 * r()); for (const [f, a, tau] of tones) for (let i = 0; i < sr * tau * 5 && i1 + i < n; i++) d[i1 + i] += g * a * Math.exp(-i / sr / tau) * Math.sin(TAU * f * (i / sr)) * Math.min(1, i / 8); at += gap; gap = Math.max(0.013, gap * 0.915); yield; }
  return single(d, sr, 0.05);
}

/**
 * The same moment taken seriously (`Choices.lost` in acoustics.ts): one soft stroke on a large drum, and two low horns that step down a third and hold it while it dies away. No slide, and nothing that
 * falls over. The horns are two players each, a few cents apart, and dark: most of them lies below 900 Hz, with enough overtones for a phone to carry the notes.
 */
function* lostGrave(sr: number): Made {
  const n = Math.round(sr * 3.1), d = new Float32Array(n), r = rng(57), felt = filter('low', 260, 0.7, sr); let ph = 0;
  for (let i = 0; i < sr * 1.1; i++) { const t = i / sr; ph += (TAU * (52 + 34 * Math.exp(-t / 0.035))) / sr; d[i] += 0.5 * (1 - Math.exp(-t / 0.004)) * (Math.exp(-t / 0.26) * Math.sin(ph) + 0.5 * felt(bell(r)) * Math.exp(-t / 0.05)); if (!(i & PART)) yield; } // the drum: a skin that sinks back, and the felt of the stick
  for (const [at, long, f, g] of [[0.06, 1.0, 146.83, 0.8], [1.0, 2.05, 123.47, 1], [1.0, 2.05, 61.74, 0.5]]) for (const cents of [-4, 5]) { // D, then B below it, with the octave under the B
    const i0 = Math.round(sr * at), m = Math.min(n - i0, Math.round(sr * long)), breath = filter('band', 900, 0.8, sr), hz = f * 2 ** (cents / 1200); let p = TAU * r();
    for (let i = 0; i < m; i++) { const t = i / sr, k = t / long, swell = Math.min(1, t / 0.09) * Math.min(1, (long - t) / (0.45 * long)) ** 1.5 * (0.8 + 0.2 * Math.exp(-t / 0.3)), open = 620 + 520 * swell; p += (TAU * hz * (1 - 0.004 * Math.exp(-t / 0.05) + 0.0012 * Math.sin(TAU * 4.6 * t) * k)) / sr; let v = 0; for (let h = 1; h <= 12; h++) { const q = h * hz; v += Math.sin(h * p + 0.4 * h) / (h ** 0.35 * (1 + (q / open) ** 2.2) ** 0.5); } d[i0 + i] += 0.25 * g * swell * (v + 0.05 * breath(bell(r))); if (!(i & 255)) yield; }
  }
  return single(d, sr, 0.3);
}

// ---- the rack: a motor of the batch, very small ----
const puff = (f: number, long: number, seed: number, top = 1) => function* (sr: number): Made { const n = Math.round(sr * (long * 5)), d = new Float32Array(n), r = rng(seed), body = filter('band', f, 0.9, sr), air = filter('band', f * 4.3, 0.6, sr); for (let i = 0; i < n; i++) { const t = i / sr, w = bell(r); d[i] = (1 - Math.exp(-t / 0.005)) * (body(w) + 0.33 * top * air(w)) * Math.exp(-t / long); if (!(i & PART)) yield; } return single(d, sr, long); };
const join = (sr: number, parts: Float32Array[], gains: number[], at: number[] = []) => { const d = new Float32Array(Math.max(...parts.map((p, i) => p.length + Math.round(sr * (at[i] ?? 0))))); parts.forEach((p, i) => { const o = Math.round(sr * (at[i] ?? 0)); for (let q = 0; q < p.length; q++) d[o + q] += gains[i] * p[q]; }); return single(d, sr, 0.01); };

/**
 * The frame of a stamp as it meets the desk: a hard clack between 1 and 3 kHz, with the slap of the pad. The thump of the stamp lies below 200 Hz, where a phone and a
 * laptop play nothing: without the clack an accepted batch was silent there. `pitch`: lower for the heavier stamp of a batch that comes back.
 */
const CLACK = (g: number, pitch = 1): Blow => ({ at: 0.0005, g, tones: [[1680 * pitch, 0.7, 0.0045], [2740 * pitch, 0.5, 0.003], [3900 * pitch, 0.22, 0.002]], rush: [0.75, 0.006, 1200, 6500] });
/** Every short sound by name, each with a few versions, so that two in a row are never the same. */
export const SOUNDS: Record<string, ((sr: number) => Made)[]> = {
  pip: [pip], crack: [crack], thump: [thump], chuff: [chuff(61), chuff(62), chuff(63)],
  front: [(sr) => front(sr, FRONT, 0.3, 4, 0.7)], rolling: [rolling], ripped: [ripped],
  plate: [71, 72, 73, 74, 75].map(plate), piece: [81, 82, 83].map(lump), tail: [(sr) => struck(sr, 1.5, 91, [{ tones: [[262, 1, 0.20], [617, 0.7, 0.24], [1131, 0.5, 0.17], [1843, 0.35, 0.11], [2710, 0.25, 0.07], [92, 0.9, 0.03]], rush: [0.8, 0.003, 600, 9000] }, { at: 0.13, g: 0.35, tones: [[262, 0.7, 0.10], [617, 1, 0.14], [1843, 0.6, 0.07]], rush: [0.8, 0.002, 900, 9000] }, { at: 0.21, g: 0.16, tones: [[617, 1, 0.10], [1131, 0.8, 0.09]], rush: [0.8, 0.002, 900, 9000] }], 0.2)],
  turf: [(sr) => struck(sr, 0.2, 95, [{ tones: [[88, 1, 0.022]], rush: [1.2, 0.018, 60, 700] }])], tick: [101, 102, 103, 104, 105, 106].map(tick), lost: [lost], lostgrave: [lostGrave],
  // after rain: a drop that falls from the roof into a puddle sings for a moment as its bubble closes, from low to high, and a second one may follow where it splashed; one that lands on bare concrete only pats
  drip: [301, 302, 303, 304, 305, 306].map((s, i) => (sr: number) => { const r = rng(s), f = 1250 + 1500 * r(); return i % 3 === 2 ? struck(sr, 0.05, s, [{ tones: [[300 + 90 * r(), 0.45, 0.004]], rush: [1, 0.0028, 900, 5200] }], 0.01) : struck(sr, 0.14, s, [{ g: 0.5, rush: [1, 0.0007, 2200, 9500] }, { at: 0.002, tones: [[f, 1, 0.009 + 0.006 * r()]], bend: -0.26 - 0.1 * r() }, ...(r() < 0.6 ? [{ at: 0.05 + 0.03 * r(), g: 0.3 + 0.2 * r(), tones: [[f * (1.25 + 0.3 * r()), 1, 0.007]], bend: -0.2 } as Blow] : [])], 0.02); }),
  // the rack
  good: [610, 655, 700, 745].map((f, i) => (sr: number) => struck(sr, 0.075, 111 + i, [{ tones: [[0.42 * f, 1, 0.007], [f, 0.55, 0.005]], rush: [0.8, 0.010, 350, 4200] }])), // a soft pop: many in a row are the sound of a counting machine
  short: [161, 174].map((f, i) => (sr: number) => struck(sr, 0.07, 121 + i, [{ tones: [[f, 1, 0.009], [2.3 * f, 0.4, 0.005], [5.3 * f, 0.5, 0.0045], [8.9 * f, 0.22, 0.003]], rush: [0.5, 0.004, 200, 3200], bend: 0.2 }])), /* with two overtones above 800 Hz: on a phone the thud alone was 12 dB down, and a motor that fell short was not heard */ burned: [131, 132].map((s) => function* (sr: number): Made { const a = yield* puff(2300, 0.05, s, 1.2)(sr), b = yield* puff(420, 0.02, s + 5, 0.5)(sr); return join(sr, [b, a], [1, 0.6], [0, 0.012]); }),
  burst: [141, 142, 143].map((s) => function* (sr: number): Made { const a = yield* front(sr, 0.0016, 0.05, s), b = yield* struck(sr, 0.22, s, [0, 0.05, 0.085, 0.12].map((at, i) => ({ at, g: 0.8 * 0.6 ** i, tones: sheet(rng(s), 7, 900, 6500, 0.02), rush: [0.4, 0.001, 1500, 9000] as [number, number, number, number] }))), c = yield* puff(190, 0.03, s, 0.3)(sr); return join(sr, [a, b, c], [1, 0.22, 0.8], [0, 0.03, 0.001]); }),
  undelivered: [151, 152].map((s) => (sr: number) => struck(sr, 0.09, s, [{ tones: [[205, 1, 0.011], [420, 0.4, 0.007], [905, 0.5, 0.005], [1630, 0.2, 0.003]], rush: [0.35, 0.002, 300, 4200] }])), // the same for the one that was not delivered
  accepted: [(sr) => struck(sr, 0.34, 161, [{ tones: [[118, 1, 0.034], [236, 0.45, 0.018], [540, 0.22, 0.009]], rush: [0.75, 0.0035, 500, 5200], bend: 0.25 }, CLACK(1.5), { at: 0.016, g: 0.4, tones: [[171, 0.8, 0.03]], rush: [0.35, 0.012, 900, 3600] }, { at: 0.155, g: 0.13, rush: [0.9, 0.012, 1300, 6000], tones: [[760, 0.4, 0.006]] }], 0.05)], // a rubber stamp on a desk: down hard, then off the paper
  returned: [(sr) => struck(sr, 0.62, 162, [{ tones: [[92, 1, 0.045], [184, 0.5, 0.022], [330, 0.25, 0.012]], rush: [0.6, 0.004, 300, 2800], bend: 0.3 }, CLACK(1.2, 0.8), { at: 0.012, g: 0.35, tones: [[140, 0.8, 0.03]] }, ...Array.from({ length: 9 }, (_, i): Blow => ({ at: 0.23 + 0.026 * i, g: 0.05 + 0.055 * Math.sin((Math.PI * (i + 0.5)) / 9), rush: [1, 0.022, 1100, 5200] }))], 0.08)], // the same stamp, heavier, and the papers slide back over the desk
  medal: [(sr) => struck(sr, 0.9, 171, [{ tones: [[2140, 1, 0.10], [3490, 0.55, 0.08], [5630, 0.35, 0.05], [8120, 0.15, 0.02], [410, 0.6, 0.012]], rush: [0.25, 0.0012, 2000, 12000] }, { at: 0.092, g: 0.42, tones: [[2140, 1, 0.08], [3490, 0.8, 0.07], [5630, 0.5, 0.04]], rush: [0.3, 0.001, 2000, 12000] }, { at: 0.148, g: 0.16, tones: [[2140, 1, 0.07], [3490, 1, 0.05]] }], 0.2)], // a medal laid on a table
  // the tools: switches, stops and a latch of good equipment
  tab: [181, 182, 183].map((s) => (sr: number) => { const r = rng(s), k = 0.95 + 0.1 * r(); return struck(sr, 0.07, s, [{ g: 0.55, tones: [[1750 * k, 0.6, 0.0022], [390, 0.5, 0.006]], rush: [0.5, 0.0008, 900, 7000] }, { at: 0.017 + 0.003 * r(), tones: [[1180 * k, 0.8, 0.004], [262, 0.7, 0.009], [545 * k, 0.8, 0.007]], rush: [0.5, 0.0012, 600, 5200] }]); }), // a rotary switch: off one contact, onto the next
  step: [191, 192, 193, 194].map((s) => (sr: number) => { const r = rng(s); return struck(sr, 0.025, s, [{ tones: [[2300 + 260 * r(), 0.5, 0.0013], [640, 0.6, 0.0035]], rush: [0.35, 0.0005, 1200, 8000] }]); }),
  stop: [201, 202, 203].map((s) => (sr: number) => { const r = rng(s); return struck(sr, 0.09, s, [{ tones: [[212 + 14 * r(), 0.8, 0.012], [470, 0.6, 0.007], [860, 0.5, 0.004], [1900, 0.2, 0.0018]], rush: [0.35, 0.0011, 500, 4800], bend: 0.12 }]); }),
  pass: [211, 212].map((s) => (sr: number) => struck(sr, 0.16, s, [{ g: 0.6, tones: [[1420, 0.6, 0.003], [505, 0.8, 0.0055], [330, 0.5, 0.007]], rush: [0.4, 0.001, 900, 7000] }, { at: 0.062, tones: [[2190, 0.7, 0.004], [810, 0.8, 0.0065], [395, 0.7, 0.008], [3300, 0.3, 0.003]], rush: [0.4, 0.0009, 1200, 8000] }])), // two relays close one after the other, the second one brighter
  fail: [221, 222].map((s) => (sr: number) => struck(sr, 0.2, s, [{ tones: [[171, 0.8, 0.017], [390, 0.7, 0.010], [905, 0.3, 0.004]], rush: [0.3, 0.0016, 300, 3000], bend: 0.1 }, { at: 0.075, g: 0.5, tones: [[142, 0.8, 0.019], [318, 0.7, 0.011]], rush: [0.2, 0.0016, 300, 2400] }])), // one relay that drops out
  lock: [231, 232].map((s) => (sr: number) => struck(sr, 0.24, s, [...Array.from({ length: 5 }, (_, i): Blow => ({ at: 0.011 * i, g: 0.12 + 0.03 * i, rush: [1, 0.006, 1500, 7000] })), { at: 0.068, tones: [[148, 1, 0.024], [690, 0.55, 0.012], [1910, 0.4, 0.007], [3350, 0.2, 0.004]], rush: [0.6, 0.0014, 600, 8000] }, { at: 0.094, g: 0.3, tones: [[930, 0.7, 0.010], [2480, 0.4, 0.005]], rush: [0.4, 0.001, 1000, 8000] }])), // a bolt that slides home
  // what the player has earned, found, given and got: as short and as quiet as the tools, each a thing of metal, tin, paper or wood that lies on a desk
  award: [241, 242].map((s) => (sr: number) => { const r = rng(s), k = 0.97 + 0.06 * r(); return struck(sr, 0.34, s, [{ g: 0.5, tones: [[188, 0.8, 0.012], [405, 0.5, 0.007]], rush: [0.45, 0.004, 400, 3000] }, { at: 0.072, tones: [[1540 * k, 0.8, 0.006], [2460 * k, 0.6, 0.024], [3710 * k, 0.42, 0.034], [5230 * k, 0.16, 0.018], [300, 0.5, 0.008]], rush: [0.5, 0.0009, 1500, 9000] }], 0.08); }), // a badge pressed into its case: the pad gives, and the clasp snaps shut with a short ring of brass
  egg: [251, 252].map((s) => (sr: number) => { const r = rng(s), k = 0.96 + 0.08 * r(); return struck(sr, 0.26, s, [{ tones: [[2050 * k, 0.8, 0.0055], [3170 * k, 0.45, 0.004], [690 * k, 0.6, 0.008]], rush: [0.4, 0.0007, 1500, 9000] }, { at: 0.105 + 0.02 * r(), g: 0.85, tones: [[1610 * k, 0.8, 0.008], [2590 * k, 0.45, 0.005], [540 * k, 0.7, 0.011]], rush: [0.35, 0.0009, 1200, 8000], bend: 0.12 }], 0.05); }), // a tin clicker, the toy frog of a pocket: in, and out again
  shared: [261, 262].map((s) => (sr: number) => { const r = rng(s); return struck(sr, 0.36, s, [...Array.from({ length: 8 }, (_, i): Blow => ({ at: 0.018 * i, g: 0.12 + 0.24 * Math.sin((Math.PI * (i + 0.5)) / 8) ** 1.5, rush: [1, 0.016, 1400 + 260 * i, 5200 + 500 * i] })), { at: 0.168, g: 0.6, tones: [[236 + 10 * r(), 0.8, 0.014], [512, 0.55, 0.008], [1180, 0.3, 0.004]], rush: [0.4, 0.0012, 600, 5200] }, { at: 0.196, g: 0.22, tones: [[790, 0.6, 0.006]], rush: [0.5, 0.004, 1500, 6000] }], 0.06); }), // a sheet slid into the out tray, and the tray taken
  liked: [271, 272, 273].map((s) => (sr: number) => { const r = rng(s), k = 0.95 + 0.1 * r(); return struck(sr, 0.2, s, [{ tones: [[418 * k, 0.8, 0.010], [795 * k, 0.5, 0.006], [1510 * k, 0.28, 0.003]], rush: [0.3, 0.0009, 700, 5200] }, { at: 0.088 + 0.012 * r(), g: 0.7, tones: [[441 * k, 0.8, 0.010], [830 * k, 0.5, 0.006], [1590 * k, 0.25, 0.003]], rush: [0.28, 0.0009, 700, 5200] }], 0.04); }), // two knuckles on the desk, as a lecture hall of engineers says well done
  ready: [281, 282].map((s) => (sr: number) => { const r = rng(s), ring = [[2950, 0.5, 0.026], [4420, 0.36, 0.019], [6480, 0.18, 0.011]]; return struck(sr, 0.36, s, [{ tones: [[1250, 0.7, 0.005], [2090, 0.5, 0.004], [455, 0.65, 0.009]], rush: [0.5, 0.001, 900, 7000] }, { at: 0.052, g: 0.2, tones: ring, rush: [0.2, 0.0006, 3000, 12000] }, { at: 0.108 + 0.01 * r(), g: 0.14, tones: [...ring, [1250, 0.9, 0.004], [455, 0.6, 0.007]] }, { at: 0.151, g: 0.06, tones: ring }], 0.08); }), // a small part falls into the tray, and its ring settles on it
  // moments of play. The first "every line is met" and the money are a little warmer than a tick of the tools: wood and a coin among the relays, and still no tune
  'met-first': [311, 312].map((s) => (sr: number) => { const r = rng(s), k = 0.97 + 0.06 * r(); return struck(sr, 0.86, s, [...[0, 0.13, 0.25, 0.36, 0.46].map((at, i): Blow => ({ at, g: 0.26 + 0.035 * i, tones: [[(2450 - 90 * i) * k, 0.5, 0.003], [690, 0.45, 0.004]], rush: [0.3, 0.0006, 1500, 8000] })), { at: 0.585, g: 0.7, tones: [[1320 * k, 0.5, 0.004], [495 * k, 0.8, 0.011], [330 * k, 0.6, 0.017]], rush: [0.4, 0.001, 900, 7000] }, { at: 0.65, tones: [[1980 * k, 0.6, 0.005], [742 * k, 0.8, 0.012], [371 * k, 0.7, 0.019], [3000 * k, 0.25, 0.003]], rush: [0.4, 0.0009, 1200, 8000] }], 0.08); }), // a pen ticks down the list, and two relays close on a wooden board
  'money-in': [321, 322].map((s) => (sr: number) => { const r = rng(s), coin = [[3120, 0.5, 0.013], [4680, 0.32, 0.009], [6890, 0.14, 0.005]]; return struck(sr, 0.4, s, [{ g: 0.85, tones: coin, rush: [0.3, 0.0006, 2500, 11000] }, { at: 0.062 + 0.01 * r(), g: 0.6, tones: coin.map(([f, a, t]) => [f * 1.06, a, t]) }, { at: 0.128 + 0.012 * r(), g: 0.75, tones: coin.map(([f, a, t]) => [f * 0.94, a, t]), rush: [0.3, 0.0006, 2500, 11000] }, { at: 0.2, g: 0.55, tones: [[214, 0.8, 0.017], [448, 0.6, 0.010], [1040, 0.3, 0.005]], rush: [0.45, 0.0014, 500, 4500] }], 0.08); }), // three coins into the tray, and the drawer pushed home
  'money-out': [331, 332].map((s) => (sr: number) => { const r = rng(s); return struck(sr, 0.36, s, [{ g: 0.55, tones: [[186, 0.8, 0.016], [395, 0.6, 0.010], [905, 0.4, 0.005]], rush: [0.45, 0.0014, 400, 3600] }, ...Array.from({ length: 5 }, (_, i): Blow => ({ at: 0.04 + 0.017 * i, g: 0.14 + 0.12 * Math.sin((Math.PI * (i + 0.5)) / 5), rush: [1, 0.012, 900 + 100 * i, 4200] })), { at: 0.165 + 0.01 * r(), g: 0.7, tones: [[2210, 0.5, 0.011], [3350, 0.3, 0.007], [640, 0.4, 0.006]], rush: [0.3, 0.0006, 2000, 9000], bend: 0.04 }], 0.06); }), // the drawer comes open, a note slides out, and one coin is left to ring, lower
  bought: [341, 342].map((s) => (sr: number) => { const r = rng(s); return struck(sr, 0.4, s, [{ tones: [[82, 0.5, 0.04], [164, 0.4, 0.024], [415, 0.85, 0.013], [985, 0.7, 0.008], [1730, 0.3, 0.004]], rush: [0.7, 0.004, 400, 3800], bend: 0.15 }, { at: 0.085 + 0.01 * r(), g: 0.45, tones: [[620, 0.6, 0.010], [1450, 0.45, 0.006], [96, 0.6, 0.02]], rush: [0.4, 0.002, 800, 5000] }, { at: 0.15, g: 0.12, tones: [[1450, 0.5, 0.005]], rush: [0.5, 0.002, 1500, 6000] }], 0.08); }), // a machine set down in its bay: its weight, its steel feet, and once more as it settles
  sold: [351, 352].map((s) => (sr: number) => { const r = rng(s); return struck(sr, 0.38, s, [...Array.from({ length: 5 }, (_, i): Blow => ({ at: 0.032 * i + 0.006 * r(), g: 0.2 + 0.05 * i, tones: [[1650 + 210 * i, 0.5, 0.004], [2900 + 160 * i, 0.3, 0.003], [540, 0.35, 0.005]], rush: [0.35, 0.0007, 1500, 8000] })), { at: 0.19, g: 0.6, tones: [[128, 0.5, 0.024], [262, 0.6, 0.014], [705, 0.6, 0.008]], rush: [0.6, 0.006, 450, 3000], bend: -0.12 }], 0.08); }), // the chain of the hoist runs taut, and the machine comes off the floor
  'rank-up': [361, 362].map((s) => (sr: number) => { const r = rng(s), k = 0.97 + 0.06 * r(); return struck(sr, 0.4, s, [...Array.from({ length: 4 }, (_, i): Blow => ({ at: 0.016 * i, g: 0.08 + 0.05 * i, rush: [1, 0.010, 1800 + 200 * i, 6500] })), { at: 0.085, g: 0.75, tones: [[1180 * k, 0.6, 0.016], [1770 * k, 0.35, 0.011], [355, 0.6, 0.010]], rush: [0.45, 0.001, 900, 7000] }, { at: 0.185, tones: [[1575 * k, 0.6, 0.020], [2360 * k, 0.38, 0.014], [470, 0.6, 0.011], [3540 * k, 0.15, 0.006]], rush: [0.45, 0.0009, 1200, 8000] }], 0.08); }), // a brass plate slid into its holder on the door, and its two screws: the second a fourth higher
  goal: [371, 372].map((s) => (sr: number) => { const r = rng(s), k = 0.96 + 0.08 * r(); return struck(sr, 0.24, s, [{ g: 0.3, rush: [1, 0.006, 1800, 6000] }, ...Array.from({ length: 4 }, (_, i): Blow => ({ at: 0.03 + 0.012 * i, g: 0.16 + 0.05 * i, rush: [1, 0.008, 2200 + 350 * i, 7500] })), { at: 0.1, tones: [[2060 * k, 0.65, 0.0045], [770 * k, 0.8, 0.008], [385 * k, 0.6, 0.011], [3100 * k, 0.25, 0.003]], rush: [0.4, 0.0009, 1200, 8000] }], 0.05); }), // chalk makes its tick on the board, short down and long up, and one relay closes
  copied: [381, 382].map((s) => (sr: number) => { const r = rng(s), k = 0.95 + 0.1 * r(), tick = (at: number, g: number): Blow => ({ at, g, tones: [[1240 * k, 0.6, 0.0035], [585 * k, 0.6, 0.006], [2700 * k, 0.2, 0.002]], rush: [0.4, 0.0008, 1000, 7000] }); return struck(sr, 0.16, s, [tick(0, 1), tick(0.072, 0.55)], 0.03); }), // the same small tick twice, the second fainter: the original and its copy
  answered: [391, 392].map((s) => (sr: number) => { const r = rng(s); return struck(sr, 0.3, s, [...Array.from({ length: 4 }, (_, i): Blow => ({ at: 0.014 * i, g: 0.12 + 0.05 * i, rush: [1, 0.009, 2500 + 300 * i, 8000] })), { at: 0.075, g: 0.7, tones: [[152 + 8 * r(), 0.55, 0.02], [318, 0.6, 0.012], [660, 0.45, 0.007]], rush: [0.5, 0.003, 500, 4200], bend: 0.2 }, { at: 0.0755, g: 0.8, tones: [[1560, 0.6, 0.004], [2540, 0.4, 0.003]], rush: [0.6, 0.005, 1200, 6000] }], 0.06); }), // a pen signs, and a small stamp goes down beside the name
  // the cut scene of the weekly fly-off: a motor that fails up there is a soft thud and a tube that tumbles away, and the podium a dry knock on wood, one for a place, two for the second and third, three and a touch of brass for the first
  flyfail: [401, 402].map((s) => (sr: number) => { const r = rng(s); return struck(sr, 1.25, s, [{ g: 0.7, tones: [[92, 0.7, 0.05], [178, 0.5, 0.03], [420, 0.45, 0.014]], rush: [0.9, 0.03, 150, 1800], bend: 0.3 }, { at: 0.012, g: 0.45, rush: [1, 0.02, 600, 3200] }, ...Array.from({ length: 7 }, (_, i): Blow => ({ at: 0.2 + 0.135 * i + 0.02 * r(), g: 0.6 * 0.74 ** i, rush: [1, 0.04, 600 + 90 * (i % 2), 2000 + 700 * (i % 2)] }))], 0.3); }),
  flydrop: [421, 422, 423].map((s) => (sr: number) => { const r = rng(s); return struck(sr, 0.75, s, Array.from({ length: 9 }, (_, i): Blow => ({ at: 0.055 * i + 0.01 * r(), g: Math.sin((Math.PI * (i + 0.6)) / 9.6) ** 1.6, rush: [1, 0.05, 950 - 60 * i, 2400 - 170 * i] })), 0.25); }), // a rocket that falls away: a breath of air that sinks
  // race day in that film: a gust is a soft puff that swells and goes by, a breath longer than a rocket's that falls away; an overtaking a light knock on wood, one and then a smaller one, far under the podium's
  flygust: [431, 432].map((s) => (sr: number) => { const r = rng(s); return struck(sr, 0.7, s, Array.from({ length: 10 }, (_, i): Blow => ({ at: 0.042 * i + 0.01 * r(), g: Math.sin((Math.PI * (i + 0.7)) / 10.7) ** 1.3, rush: [1, 0.055, 420 + 70 * Math.sin((Math.PI * i) / 9) * 4, 1900 + 900 * Math.sin((Math.PI * i) / 9)] })), 0.25); }),
  flypass: [441, 442].map((s) => (sr: number) => { const r = rng(s), k = 0.97 + 0.06 * r(); return struck(sr, 0.2, s, [{ g: 0.8, tones: [[690 * k, 0.7, 0.009], [1380 * k, 0.45, 0.005], [235, 0.4, 0.012]], rush: [0.4, 0.001, 900, 6000] }, { at: 0.07, g: 0.5, tones: [[860 * k, 0.7, 0.009], [1720 * k, 0.4, 0.005]], rush: [0.35, 0.001, 1000, 6500] }], 0.05); }),
  sting: [(sr) => struck(sr, 0.22, 411, [{ tones: [[540, 0.8, 0.016], [1090, 0.5, 0.009], [2150, 0.25, 0.004], [180, 0.6, 0.02]], rush: [0.5, 0.0012, 700, 6000] }], 0.05)],
  sting2: [(sr) => struck(sr, 0.34, 412, [{ g: 0.8, tones: [[540, 0.8, 0.016], [1090, 0.5, 0.009], [2150, 0.25, 0.004], [180, 0.6, 0.02]], rush: [0.5, 0.0012, 700, 6000] }, { at: 0.115, tones: [[645, 0.8, 0.018], [1300, 0.5, 0.010], [2560, 0.25, 0.004], [180, 0.6, 0.02]], rush: [0.5, 0.0012, 700, 6000] }], 0.06)],
  sting1: [(sr) => struck(sr, 0.52, 413, [{ g: 0.7, tones: [[540, 0.8, 0.016], [1090, 0.5, 0.009], [2150, 0.25, 0.004], [180, 0.6, 0.02]], rush: [0.5, 0.0012, 700, 6000] }, { at: 0.105, g: 0.8, tones: [[645, 0.8, 0.018], [1300, 0.5, 0.010], [2560, 0.25, 0.004], [180, 0.6, 0.02]], rush: [0.5, 0.0012, 700, 6000] }, { at: 0.21, tones: [[810, 0.8, 0.022], [1620, 0.5, 0.012], [3230, 0.25, 0.005], [135, 0.8, 0.03], [2140, 0.3, 0.05], [3490, 0.16, 0.04]], rush: [0.55, 0.0012, 700, 7000] }], 0.1)],
};
