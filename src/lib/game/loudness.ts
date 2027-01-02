// The loudness plan of the game, and the measure that it is kept by. Loudness is in LUFS as ITU-R BS.1770 defines it: the sound is weighted as the ear hears it (the "K" curve: less bass, a little more
// treble), and the loudest 0.4 s count. A sound that is made in code can be measured here by a test; what the browser mixes while it plays (the places, the siren, the jet) was measured on the page's own
// sound code, rendered offline, on 30 December 2026: those rows say what was found, and a change that moves one of them by more than 2 LU should be measured again. Pure: no DOM, no Web Audio.
//
//   All of it at the volumes of a first visit (100/100/90/75), at full master volume, in the wide view where a firing is heard.
//
//   bench −57 · hall −51 to −45 by machine · range, dry and calm −50 (day) to −46 (night) · rain −39 to −37 · wind of 8 m/s −33
//   siren −25 (smallest motor) to −18 · jet −24 (40 mm) to −16 (1 m), with peaks to −2.5 dBFS · burst −12 for a moment, the loudest thing there is
//   Wind and rain are 8 dB lower from the start of the count until the last gas has gone (UNDER in sound/place.ts).
//   The film of the weekly fly-off: eight ignitions −17 for a moment, their jets −18 at the most (FLIGHT.top in acoustics.ts) and thinner from there, the wind of the climb −40, the winner alone −46.

/** The loudest 0.4 s that each kind of single sound may have, LUFS: [softest, loudest]. A new voice goes into the row of its kind, and the tests hold it there. */
export const PLAN = {
  /** The tools of the page: a tab, a step of a slider, a check, a lock; and what the player earns, finds, gives and gets. They tell, and do not call. */
  tool: [-45, -30],
  /** One motor of a batch in its rack. A burst may stand out. */
  rack: [-42, -28],
  /** The stamp on a batch and the medal: the end of a contract is the loudest thing away from the range. */
  stamp: [-30, -25],
  /** A bird at its nearest. All kinds alike, within this: one that is louder than the others is heard as a fault of the place. */
  bird: [-42, -37],
  /** One drop after rain. */
  drip: [-62, -44],
  /** The tune over a lost motor, either of the two. */
  tune: [-26, -22],
  /** The knock on wood for the podium of the fly-off: as much as a stamp at the most, the first place a little more than the others. */
  sting: [-32, -25],
  /** A motor that fails in the film of the fly-off: soft. */
  thud: [-36, -27],
  /** A rocket that falls away in it: a breath, under a tab of the tools. */
  breath: [-48, -37],
  /** Race day in it: one rocket passes another. A light knock, about as much as a tool, far under the podium's. */
  nudge: [-42, -33],
} as const satisfies Record<string, readonly [number, number]>;
/** Nothing that is played as a single sound may be louder than this, LUFS: the burst is the top of the mix, and the limiter of the desk holds it at −1.9 dBFS. */
export const TOP = -10;

type Biquad = [b0: number, b1: number, b2: number, a1: number, a2: number];
/** The two filters of the K curve for a sample rate (the standard gives them for 48 kHz; these are the same ones at any rate): a shelf that lifts the treble by 4 dB, and a high pass at 38 Hz. */
export function kCurve(sr: number): [Biquad, Biquad] {
  const K = Math.tan((Math.PI * 1681.974450955533) / sr), Q = 0.7071752369554196, Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416, a0 = 1 + K / Q + K * K;
  const k = Math.tan((Math.PI * 38.13547087602444) / sr), q = 0.5003270373238773, c0 = 1 + k / q + k * k;
  return [[(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0], [1, -2, 1, (2 * (k * k - 1)) / c0, (1 - k / q + k * k) / c0]];
}
/** The loudest 0.4 s of a sound that both loudspeakers play alike at `gain`, LUFS. A sound shorter than that is measured with the silence round it, as a meter does. */
export function loudest(d: Float32Array, sr: number, gain = 1): number {
  const k = kCurve(sr), n = Math.round(0.4 * sr), y = new Float64Array(d.length + n), s = [[0, 0], [0, 0]];
  for (let i = 0; i < y.length; i++) { let x = i < d.length ? d[i] : 0; for (let j = 0; j < 2; j++) { const [b0, b1, b2, a1, a2] = k[j], out = b0 * x + s[j][0]; s[j][0] = b1 * x - a1 * out + s[j][1]; s[j][1] = b2 * x - a2 * out; x = out; } y[i] = x * x; }
  let sum = 0, most = 0; for (let i = 0; i < y.length; i++) { sum += y[i]; if (i >= n) sum -= y[i - n]; if (sum > most) most = sum; }
  return -0.691 + 10 * Math.log10((2 * gain * gain * most) / n + 1e-16);
}
