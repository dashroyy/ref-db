// The jet of the drawn motors (scene.ts): the film, the Guide and the pictures behind the words. It used to be 14 gradients laid over each other, whose edges showed as rings. Now it is worked out once, point by
// point, as eight small pictures that follow each other: a bright core that closes, the cells in it, a body that opens and is torn at its end, and a trace of chance in the last place, so that no step of a shade shows.
// Pure: the numbers of the picture, without a page.

/** Size of one picture, px; how many there are; what it covers: this many exit radii to each side of the axis, and this share of the length of the jet. */
export const JETS = { w: 256, h: 96, frames: 8, side: 2.7, along: 1.12 } as const;

const cap = (v: number) => Math.min(1, Math.max(0, v)), soft = (a: number, b: number, v: number) => { const u = cap((v - a) / (b - a)); return u * u * (3 - 2 * u); };
const luck = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Noise that repeats after nx cells along and ny across. */
const noise = (x: number, y: number, nx: number, ny: number) => { const i = Math.floor(x), j = Math.floor(y), f = soft(0, 1, x - i), g = soft(0, 1, y - j), at = (a: number, b: number) => luck(((a % nx) + nx) % nx, 57 + (((b % ny) + ny) % ny)); return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; };
const HEAT: [number, number, number, number][] = [[0, 236, 74, 16], [0.3, 255, 122, 36], [0.62, 255, 186, 92], [0.85, 255, 236, 190], [1, 255, 252, 240]]; // how bright: red, green and blue
const tone = (v: number) => { let i = 1; while (i < HEAT.length - 1 && v > HEAT[i][0]) i++; const a = HEAT[i - 1], b = HEAT[i], u = cap((v - a[0]) / (b[0] - a[0])); return [1, 2, 3].map((c) => a[c] + (b[c] - a[c]) * u); };

/** How bright the jet is, 0 to 1, at a share u of its length and v exit radii from its axis, in picture k. */
export function jetAt(u: number, v: number, k: number): number {
  const way = k / JETS.frames, n = 0.62 * noise(6 * (u / 0.6 - way), 1.5 * v + 9, 6, 64) + 0.38 * noise(14 * (u / 0.6 - way), 3.6 * v + 31, 14, 64) - 0.5, far = soft(0.1, 0.9, u); // the noise runs along by one of its rounds while the eight pictures pass, so the last one goes over into the first
  const wide = (1 + 0.9 * soft(0, 0.45, u)) * Math.sqrt(1 - soft(0.42, 1.04, u) ** 1.3) * (1 + 1.1 * n * far), r = Math.abs(v), edge = 0.3 + 0.65 * far, body = wide > 0.02 ? soft(wide, wide * (1 - edge) - 0.02, r) : 0;
  const long = 1 - u / 0.62, core = long > 0 ? soft(0.98 * long ** 0.8, 0.12 * long, r) * soft(0, 0.3, long) : 0, cell = 0.5 + 0.5 * Math.cos((2 * Math.PI * u) / 0.155 - 0.6), knot = cell ** 3 * Math.exp(-3.4 * u) * soft(0.9, 0, r);
  return cap(body * (0.62 * Math.max(0, 1 - u) ** 0.9 + 0.10) * soft(1.06, 0.72, u) * (1 + 0.9 * n * soft(0, 0.3, u)) + core * (0.34 + 0.20 * knot) + 0.42 * knot * body);
}
/** One picture: red, green, blue and how much of it there is, for each point, to be laid over the page as light. */
export function jetPicture(k: number): Uint8ClampedArray<ArrayBuffer> {
  const { w, h, side, along } = JETS, out = new Uint8ClampedArray(4 * w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = 4 * (j * w + i), b = jetAt(((i + 0.5) / w) * along, ((2 * (j + 0.5)) / h - 1) * side, k); if (b <= 0) continue; const c = tone(b); for (let q = 0; q < 3; q++) out[o + q] = c[q]; out[o + 3] = 255 * (1 - Math.exp(-3.1 * b)) + 1.6 * (luck(i + 7 * k, j) - 0.5); }
  return out;
}
