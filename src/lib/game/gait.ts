// How a plain figure walks, runs, stands and works: the angles of its joints at one moment. A way is laid out once, with the time, the speed and the count of the steps at each of its points, and with
// the places where the feet are put down. From these follow the legs, by the two sides of a triangle, so that a foot which stands does not slide, whatever the pace, on a bend, at the start and at the stop.
// Everything is a drawing by eye, for figures in the background. Pure: no DOM and no three.js. Metres, seconds and radians; a figure of 1.75 m looks along +z, and its left side is +x.

/** The joints of a figure of 1.75 m, m above the ground. `apart`: from the middle to a hip. `wide`: to a shoulder. `ball`, `heel`: from the ankle to what the foot rolls over. */
export const JOINT = { hip: 0.9, knee: 0.485, ankle: 0.085, apart: 0.09, waist: 0.98, neck: 1.5, shoulder: 1.395, wide: 0.18, elbow: 1.12, ball: 0.13, heel: 0.05 } as const;
export const PERSON_IS = 1.75;
/** Who it is. `tall`: m. `wide`, `hips`: against the plain figure. `hat`, `hair`: 0 or 1. `holds`: what they carry with them. */
export interface Who { tall: number; wide: number; hips: number; hat: number; hair: number; seed: number; pace: number; holds?: 'board' | 'case' }
/** How somebody goes: as anybody does, or for a laugh. `panic`: knees high, arms over the head. `sneak`: on tiptoe. `mug`: as fast as goes without spilling. `yank`: pulled by an arm. `roll`: head over heels. */
export type Manner = 'panic' | 'sneak' | 'mug' | 'yank' | 'roll';
export type Act = 'fright' | 'spin' | 'stuck' | 'hammer' | 'pick' | 'grab' | 'jump' | 'five' | 'oh' | 'shake' | 'stand' | 'talk' | 'listen' | 'look' | 'bend' | 'write' | 'point' | 'crouch' | 'hips' | 'cheer' | 'head' | 'panel' | 'pendant' | 'up';

export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** The same angle, less than half a turn from another one. */
export const near = (a: number, to: number) => a - 2 * Math.PI * Math.round((a - to) / (2 * Math.PI));

// ---- a way ----
interface Plant { /** The count of steps at which it lands, and the share of a stride that it stands. */ f: number; d: number; x: number; z: number }
export interface Way { n: number; x: Float64Array; z: Float64Array; s: Float64Array; t: Float64Array; v: Float64Array; f: Float64Array; /** The way ahead, rad from +z to +x. */ a: Float64Array; long: number; time: number; /** The way that they look before and after it. */ h0: number; h1: number; quick: boolean; manner?: Manner; feet: [Plant[], Plant[]] }
export interface Pace { /** m/s */ v: number; /** m/s² */ up?: number; down?: number; /** They turn on the first steps, at once, and lean into the bends. */ quick?: boolean; /** How fast they still are at the end, m/s: they go on where nobody sees them. */ end?: number; /** How fast they are already at the start. */ from?: number; manner?: Manner }
/** Two steps, m: longer when they are faster, and all in the air between them in a run. */
const stride = (v: number) => (v < 2 ? 0.48 + 0.64 * v : 0.96 + 0.4 * v + 0.18 * smooth(2, 3.4, v));
/** How much of a run it is, 0–1. */
const runs = (v: number, how?: Manner) => (how === 'mug' || how === 'sneak' ? 0 : smooth(1.9, 3.4, v)), SHORT: Partial<Record<Manner, number>> = { panic: 0.8, sneak: 0.6, mug: 0.6, yank: 0.6 }; // whoever is in a panic takes short, quick steps
const duty = (v: number, how?: Manner) => mix(0.6, 0.29, runs(v, how)), STEP = 0.12, TREAD = 0.1, REACH = 0.56; // the share of a stride that one foot stands; m between two points of a way; from the middle to a foot of somebody who stands; how far behind them a foot leaves the ground at the latest, also in a quick start
/** Corners become bends. */
export function bend(pts: readonly (readonly [number, number])[], r = 0.9): [number, number][] {
  const p = pts.filter((q, i) => !i || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 1e-3), out: [number, number][] = [[p[0][0], p[0][1]]];
  for (let i = 1; i + 1 < p.length; i++) { const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, 0.48 * la, 0.48 * lc), A = [b[0] + ((a[0] - b[0]) * k) / la, b[1] + ((a[1] - b[1]) * k) / la], C = [b[0] + ((c[0] - b[0]) * k) / lc, b[1] + ((c[1] - b[1]) * k) / lc]; for (let j = 0; j <= 8; j++) { const t = j / 8, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * b[0] + t * t * C[0], u * u * A[1] + 2 * u * t * b[1] + t * t * C[1]]); } }
  if (p.length > 1) out.push([p[p.length - 1][0], p[p.length - 1][1]]); return out;
}
/** Lay out a way through these points (already bent). It starts and ends at rest, looking along h0 and h1. */
export function wayOf(pts: readonly (readonly [number, number])[], h0: number, h1: number, pace: Pace, tall = PERSON_IS): Way {
  const sum = [0]; for (let i = 1; i < pts.length; i++) sum.push(sum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const long = Math.max(1e-6, sum[sum.length - 1]), n = Math.max(5, Math.ceil(long / STEP) + 1), arr = () => new Float64Array(n), [x, z, s, t, v, f, a] = [arr(), arr(), arr(), arr(), arr(), arr(), arr()], ds = long / (n - 1);
  for (let i = 0, k = 0; i < n; i++) { s[i] = i * ds; while (k + 2 < pts.length && sum[k + 1] < s[i]) k++; const u = pts.length > 1 ? Math.min(1, (s[i] - sum[k]) / Math.max(1e-9, sum[k + 1] - sum[k])) : 0, q = pts[k + 1] ?? pts[k]; x[i] = mix(pts[k][0], q[0], u); z[i] = mix(pts[k][1], q[1], u); }
  for (let i = 0; i < n; i++) { const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1); a[i] = Math.atan2(x[q] - x[p], z[q] - z[p]); if (i) a[i] = near(a[i], a[i - 1]); }
  const { up = 1.6, down = 1.5 } = pace; for (let i = 0; i < n; i++) { const turn = i && i + 1 < n ? Math.abs(a[i + 1] - a[i - 1]) / (2 * ds) : 0; v[i] = Math.min(pace.v, Math.sqrt((pace.quick ? 16 : 2.4) / Math.max(1e-6, turn))); } // slower on a bend
  v[0] = pace.from ?? 0; v[n - 1] = pace.end ?? 0; for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * up * ds)); for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * down * ds));
  for (let i = 1; i < n; i++) { const m = (v[i] + v[i - 1]) / 2; t[i] = t[i - 1] + ds / m; f[i] = f[i - 1] + ds / (stride(m) * (SHORT[pace.manner!] ?? 1) * (tall / PERSON_IS)); }
  { const end = Math.max(1, Math.round(2 * f[n - 1]) / 2), k = end / f[n - 1]; for (let i = 0; i < n; i++) f[i] *= k; } // it ends with both feet on the ground
  const w: Way = { n, x, z, s, t, v, f, a, long, time: t[n - 1], h0: near(h0, a[0]), h1: near(h1, a[n - 1]), quick: !!pace.quick, manner: pace.manner, feet: [[], []] }, end = f[n - 1];
  for (const j of [0, 1]) { const side = j ? -1 : 1, o = j / 2, foot = (px: number, pz: number, h: number, off: number, at: number, d: number) => { let i = find(f, at).i, was = 0, now = 0; const most = REACH * (tall / PERSON_IS); while (i < n - 1 && f[i] < at + d && now < most) { i++; was = now; now = Math.hypot(x[i] - px, z[i] - pz); } w.feet[j].push({ f: at, d: Math.max(0.12, Math.min(d, now < most ? 1 : mix(f[i - 1], f[i], (most - was) / (now - was)) - at)), x: px + side * off * Math.cos(h), z: pz - side * off * Math.sin(h) }); };
    for (let k = j ? -1 : 0; k + o <= end + 1e-6; k++) { const at = k + o, q = find(f, at), d = duty(mix(v[q.i], v[q.i + 1], q.u), pace.manner); if (at < 1e-6) foot(x[0], z[0], w.h0, TREAD, at, 0.62); else if (at > end - 0.75) foot(x[n - 1], z[n - 1], w.h1, TREAD, at, 0.62); else { const run = runs(v[q.i], pace.manner), p = find(f, at + mix(0.43, 0.48, run) * d); foot(mix(x[p.i], x[p.i + 1], p.u), mix(z[p.i], z[p.i + 1], p.u), mix(a[p.i], a[p.i + 1], p.u), mix(0.07, 0.035, run), at, d); } } }
  return w;
}
function find(of: Float64Array, v: number): { i: number; u: number } { let lo = 0, hi = of.length - 1; if (v <= of[0]) return { i: 0, u: 0 }; if (v >= of[hi]) return { i: hi - 1, u: 1 }; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (of[m] <= v) lo = m; else hi = m; } return { i: lo, u: (v - of[lo]) / Math.max(1e-12, of[hi] - of[lo]) }; }

/** Where a way is at a time, without the legs. */
export function spotAt(w: Way, time: number): [number, number] { const { i, u } = find(w.t, time); return [mix(w.x[i], w.x[i + 1], u), mix(w.z[i], w.z[i + 1], u)]; }
/** Where somebody is at one moment, and what the legs do: the count of steps, and for each foot its place, how far it is lifted, and how far its heel is up. */
export interface Moment { x: number; z: number; h: number; v: number; /** m/s², along the way. */ push: number; f: number; feet: { x: number; z: number; lift: number; tip: number; down: boolean }[]; manner?: Manner; /** How far through the way, 0–1. */ part?: number; /** How much of the arms goes into stopping, 0–1. */ stop?: number; /** m off the ground, in a jump. */ up?: number }
export const still = (x: number, z: number, h: number): Moment => ({ x, z, h, v: 0, push: 0, f: 0, feet: [1, -1].map((s) => ({ x: x + s * TREAD * Math.cos(h), z: z - s * TREAD * Math.sin(h), lift: 0, tip: 0, down: true })) });
/** On a way, `time` seconds after its start. */
export function along(w: Way, time: number): Moment {
  const T = Math.min(w.time, Math.max(0, time)), { i, u } = find(w.t, T), dt = T - w.t[i], step = w.t[i + 1] - w.t[i], push = (w.v[i + 1] - w.v[i]) / step, v = w.v[i] + push * dt, share = Math.min(1, (w.v[i] * dt + 0.5 * push * dt * dt) / (w.s[i + 1] - w.s[i])), at = (q: Float64Array) => mix(q[i], q[i + 1], u >= 1 ? 1 : share), f = at(w.f);
  const turn = (d: number) => (w.quick ? 0.2 + 0.12 * Math.abs(d) : 0.35 + 0.24 * Math.abs(d)), a = at(w.a), k0 = 1 - smooth(0, turn(w.h0 - w.a[0]), T), k1 = smooth(w.time - turn(w.h1 - w.a[w.n - 1]), w.time, T), h = a + (w.h0 - w.a[0]) * k0 + (w.h1 - w.a[w.n - 1]) * k1, how = w.manner, run = runs(v, how), firm = Math.min(1, v / 0.9), high = how === 'panic' ? 1.45 : how === 'sneak' ? 3.4 : 1, toes = how === 'sneak' ? 0.6 : 0;
  const feet = w.feet.map((list, j) => { const c = f - j / 2 + 1e-9, k = Math.floor(c), at_ = Math.min(list.length - 1, k + j), p = list[at_], q = list[at_ + 1], g = f - p.f, off = mix(0.66, 1.05, run) * firm, on = mix(-0.32, -0.08, run) * firm;
    if (!q || g < p.d) { const r = Math.min(1, g / p.d); return { x: p.x, z: p.z, lift: 0, tip: toes || (r < 0.2 ? on * (1 - r / 0.2) : r > 0.55 && q ? off * ((r - 0.55) / 0.45) ** 1.4 : 0), down: true }; }
    const r = Math.min(1, (g - p.d) / (1 - p.d)), e = mix(r * r * (3 - 2 * r), r, mix(0.15, 0.55, run)); return { x: mix(p.x, q.x, e), z: mix(p.z, q.z, e), lift: high * (mix(0.055, 0.30, run) * (0.35 + 0.65 * firm)) * Math.sin(Math.PI * r ** 0.85) * mix(1, smooth(-0.12, 0.36, r), run), tip: toes || mix(off, on, smooth(0.05, 0.9, r)), down: false }; });
  return { x: at(w.x), z: at(w.z), h, v, push, f, feet, manner: how, part: T / w.time, stop: w.v[w.n - 1] ? 0 : 1 - smooth(0.1, 0.45, w.time - T) };
}

/** Legs that run and get nowhere: `far` is how far the feet slip, m, `rate` steps a second. */
export const slipping = (m: Moment, t: number, far: number, rate: number): Moment => { const s = Math.sin(m.h), c = Math.cos(m.h), at = still(m.x, m.z, m.h).feet; return { ...m, v: 0, push: 0, f: rate * t, feet: at.map((q, j) => { const a = 2 * Math.PI * (rate * t - j / 2), u = far * Math.cos(a), up = ((1 - Math.sin(a)) / 2) ** 1.6; return { x: q.x * 0.75 + m.x * 0.25 + u * s, z: q.z * 0.75 + m.z * 0.25 + u * c, lift: 1.15 * far * up, tip: 1.5 * Math.max(0, 0.1 - u) * up + 0.15 * up, down: up < 0.02 }; }) }; };
/** Off the ground with both feet, m. */
export const hop = (m: Moment, up: number): Moment => ({ ...m, up, feet: m.feet.map((q) => ({ ...q, lift: up, tip: Math.min(0.8, 5 * up), down: up < 0.01 })) });

// ---- the joints ----
/** The numbers of a figure, four to a line, as the shader reads them (src/game/crew.ts). */
export const PARTS = { x: 0, seen: 1, z: 2, h: 3, size: 4, wide: 5, hips: 6, tone: 7, px: 8, py: 9, lean: 10, bend: 11, twist: 12, side: 13, pz: 14, hat: 15, yaw: 16, nod: 17, hair: 18, board: 19, legL: 20, legR: 24, armL: 28, armR: 32, case: 36, patch: 37, roll: 38, mug: 39, many: 40 } as const;
// what the hands and the back do: lean of the hips, bend and twist of the back, to the side, down, back, sway, head to the side and down, and for each arm: forward, out, elbow, forearm inwards
const REST = [0, 0, 0, 0, 0, 0, 0, 0, 0.04, 0.05, 0.05, 0.2, 0.1, 0.05, 0.05, 0.2, 0.1], pose = new Float64Array(REST.length), other = new Float64Array(REST.length);
type Pose = Float64Array; const set = (p: Pose, o: Partial<Record<'lean' | 'bend' | 'twist' | 'side' | 'down' | 'back' | 'sway' | 'yaw' | 'nod', number>>, L?: readonly number[], R?: readonly number[]) => { const k = ['lean', 'bend', 'twist', 'side', 'down', 'back', 'sway', 'yaw', 'nod'] as const; k.forEach((n, i) => { if (o[n] !== undefined) p[i] = o[n]!; }); if (L) for (let i = 0; i < 4; i++) p[9 + i] = L[i]; if (R) for (let i = 0; i < 4; i++) p[13 + i] = R[i]; };
/** A slow, never quite repeating to and fro between −1 and 1. */
export const waver = (t: number, seed: number) => 0.6 * Math.sin(t + 5.1 * seed) + 0.4 * Math.sin(1.73 * t + 2.3 * seed);
/** From one pose to the next and back: held for a while, then changed. */
const now_ = (t: number, seed: number, each: number, share = 0.5) => { const u = (((t / each + 0.37 * seed) % 1) + 1) % 1; return smooth(0, 0.09, u) * (1 - smooth(share, share + 0.09, u)); };
function work(p: Pose, act: Act, t: number, who: Who) {
  const s = who.seed, w = waver(0.42 * t, s), q = waver(1.7 * t, s + 1), board = who.holds === 'board'; p.set(REST); p[6] = 0.028 * Math.sin(0.5 * t + 3 * s); p[3] = -0.9 * p[6]; p[7] = 0.5 * Math.sin(0.31 * t + 2 * s) * now_(t, s, 11, 0.6); p[8] += 0.05 * w; p[1] = 0.03 + 0.012 * Math.sin(1.5 * t + s);
  if (act === 'talk') { const g = 0.5 + 0.5 * waver(2.1 * t, s), on = now_(t, s, 7, 0.62); set(p, { yaw: 0.12 * w, nod: 0.05 + 0.05 * q, twist: 0.08 * w, bend: 0.05 }, board ? undefined : [0.10 + 0.25 * on * (1 - g), 0.08, 0.35 + 0.75 * on, 0.35], [0.12 + 0.42 * on * g, 0.12, 0.35 + 1.05 * on - 0.3 * on * g, 0.25 + 0.2 * q]); }
  else if (act === 'fright') { const u = smooth(0.12, 0.34, t), a = 11 * t + s; set(p, { bend: -0.16 * u, down: 0.03, nod: -0.22 * u, yaw: 0 }, [mix(0.1, 2.75, u) + 0.12 * u * Math.sin(a), mix(0.2, 0.5, u), mix(0.7, 0.25, u), 0], [mix(0.1, 2.75, u) - 0.12 * u * Math.sin(a), mix(0.2, 0.5, u), mix(0.7, 0.25, u), 0]); }
  else if (act === 'spin' || act === 'stuck') { const a = 13 * t + s, k = act === 'spin' ? 1 : 0.35; set(p, { lean: 0.24, bend: 0.14, down: act === 'spin' ? 0.14 : 0.08, side: act === 'stuck' ? 0.1 * Math.sin(10 * t) : 0, twist: act === 'stuck' ? 0.18 * Math.sin(8 * t) : 0.2 * Math.sin(a), nod: -0.2 }, [1.5 + 1.0 * k * Math.sin(a), 0.1, 0.6, 0], [1.5 - 1.0 * k * Math.sin(a), 0.1, 0.6, 0]); }
  else if (act === 'hammer') { const a = Math.sin(16 * t); set(p, { lean: 0.1, bend: 0.06, nod: -0.2, twist: 0.16 * a, side: 0.05 * a, yaw: 1.1 * smooth(0.36, 0.46, t) * (1 - smooth(0.58, 0.68, t)) }, [2.45 + 0.6 * a, 0.5, 0.7 - 0.5 * a, 0], [2.45 - 0.6 * a, 0.5, 0.7 + 0.5 * a, 0]); }
  else if (act === 'pick') { const u = smooth(0, 0.14, t) * (1 - smooth(0.24, 0.36, t)); set(p, { lean: 0.95 * u, bend: 0.75 * u, down: 0.24 * u, back: 0.22 * u, nod: -0.2 }, [mix(0.4, 1.35, u), 0.05, mix(0.9, 0.05, u), 0], [mix(0.4, 0.9, u), 0.3, 0.5, 0]); }
  else if (act === 'grab') set(p, { lean: 0.3, bend: 0.2, back: 0.08, nod: -0.3 }, [1.75, 0.02, 0.1, 0], [1.85, 0.02, 0.05, 0]);
  else if (act === 'jump') set(p, { bend: -0.08, nod: -0.2, twist: 0.2 * Math.sin(5 * t + s) }, [2.7 + 0.2 * Math.sin(12 * t), 0.35, 0.25, 0], [2.7 - 0.2 * Math.sin(12 * t), 0.35, 0.25, 0]);
  else if (act === 'five') { const u = smooth(0.5, 0.78, t % 1.5) * (1 - smooth(0.86, 1.2, t % 1.5)); set(p, { lean: 0.05 * u, nod: -0.05 }, [0.1, 0.15, 0.4, 0], [mix(0.25, 2.0, u), mix(0.25, 0.02, u), mix(1.0, 0.22, u), 0]); }
  else if (act === 'oh') { const u = smooth(0.2, 0.6, t); set(p, { yaw: 0.12 * w, nod: 0.12, bend: 0.06 + 0.04 * q, down: 0.02 }, [2.4 * u, 0.78 * u, 2.3 * u, 0.35 * u], [2.4 * u, 0.78 * u, 2.3 * u, 0.35 * u]); }
  else if (act === 'shake') set(p, { yaw: 0.55 * Math.sin(2.3 * t), nod: 0.3, bend: 0.1 }, [-0.28, 0.72, 1.55, 0.95], [-0.28, 0.72, 1.55, 0.95]);
  else if (act === 'listen') set(p, { yaw: 0.08 * w, nod: 0.07 + 0.09 * Math.max(0, Math.sin(3.1 * t)) * now_(t, s, 5, 0.3), bend: 0.02 }, [0.30, 0.03, 1.62, 1.0], [0.24, 0.03, 1.72, 1.02]); // arms folded
  else if (act === 'look') set(p, { yaw: 0.28 * w, nod: 0.24 + 0.05 * q, bend: 0.12 + 0.03 * w, lean: 0.03 }, board ? undefined : [0.08, 0.42, 1.25, 0.65], [0.1, 0.08, 0.3, 0.1]);
  else if (act === 'bend') { const k = 0.86 + 0.14 * w; set(p, { lean: 0.5 * k, bend: 0.42 * k, down: 0.07, back: 0.13, nod: -0.12, yaw: 0.15 * w }, board ? undefined : [0.55, 0.18, 0.7, 0.2], [1.2 + 0.06 * q, 0.04, 0.42 + 0.1 * q, 0.15]); }
  else if (act === 'write') { const u = now_(t, s, 8, 0.7); set(p, { nod: 0.16 + 0.34 * u, yaw: 0.35 * (1 - u) * (w > 0 ? 1 : -1) * Math.min(1, 4 * Math.abs(w)), bend: 0.07 }, [0.34, 0.06, 1.28, 0.42], [0.38 + 0.015 * u * Math.sin(9 * t), 0.02, 1.42 + 0.03 * u * Math.sin(13 * t), 0.72 + 0.04 * u * Math.sin(5.3 * t)]); }
  else if (act === 'point') { const u = smooth(0.2, 0.9, t) * (1 - smooth(3.6, 4.4, t)); set(p, { twist: 0.18 * u, yaw: -0.1, bend: 0.03 }, undefined, [mix(0.1, 1.42 + 0.05 * q, u), 0.1, mix(0.3, 0.08, u), 0.05]); }
  else if (act === 'crouch') set(p, { down: 0.40, back: 0.13, lean: 0.42, bend: 0.36, nod: 0.05 + 0.06 * q, yaw: 0.25 * w }, [0.85, 0.12, 0.75, 0.25], [1.05 + 0.08 * q, 0.05, 0.5 + 0.12 * w, 0.3]);
  else if (act === 'hips') set(p, { yaw: 0.35 * w, nod: 0.12, bend: 0.04 }, [-0.28, 0.72, 1.55, 0.95], [-0.28, 0.72, 1.55, 0.95]);
  else if (act === 'head') { const u = smooth(0.4, 1.3, t); set(p, { yaw: 0.18 * w, nod: 0.15, bend: 0.05, side: 0.05 }, [-0.28 * u, 0.72 * u, 1.55 * u, 0.95 * u], [mix(0.05, 1.55, u), mix(0.05, 0.45, u), mix(0.2, 2.35, u) + 0.05 * q * u, 0.35 * u]); }
  else if (act === 'cheer') { const u = smooth(0.3, 0.8, t) * (1 - smooth(3.2, 4.2, t)); set(p, { bend: -0.06 * u, nod: 0.05 - 0.15 * u, side: 0.05 * u }, undefined, [mix(0.05, 2.75 + 0.12 * Math.sin(7 * t), u), mix(0.05, 0.22, u), mix(0.2, 0.32, u), 0]); }
  else if (act === 'panel') { const u = now_(t, s, 10, 0.72); set(p, { nod: 0.22 * u + 0.05, yaw: 0.45 * (1 - u) * (Math.sin(0.23 * t + s) > 0 ? 1 : -1), bend: 0.06 + 0.05 * u }, [mix(0.06, 0.62, u), 0.05, mix(0.2, 0.95, u) + 0.05 * q * u, 0.12], [mix(0.06, 0.70 + 0.07 * q, u), 0.05, mix(0.2, 0.86, u) - 0.09 * q * u, 0.12]); }
  else if (act === 'pendant') set(p, { nod: -0.16 + 0.05 * w, yaw: 0.16 * w, bend: -0.02 }, [0.34, 0.03, 1.45, 0.62], [0.36, 0.03, 1.5, 0.62]);
  else if (act === 'up') set(p, { nod: -0.3 + 0.05 * w, yaw: 0.25 * w, bend: -0.04 });
}
const L1 = JOINT.hip - JOINT.knee, L2 = JOINT.knee - JOINT.ankle, FULL_ = 0.998 * (L1 + L2);
export interface Doing { act: Act; /** Seconds since it began, for what goes through once, and how much of it is there, 0–1. */ t: number; k: number }
/** All joints at one moment: into `out` from `o` on. `t`: a clock that always runs, for what breathes and wavers. `face`: a way that the head turns to, in the axes of the ground, and how much. */
export function joints(out: Float32Array, o: number, who: Who, m: Moment, doing: Doing | null, t: number, face: { h: number; k: number } | null = null) {
  const P = PARTS, S = who.tall / PERSON_IS, v = m.v, how = m.manner, run = runs(v, how), go = Math.min(1, v / 1.1), c = Math.cos(2 * Math.PI * m.f);
  // walking: the arms swing against the legs, the back turns with them, a run leans forward, and more while it gets faster
  const lean = mix(0.035 * go, 0.17, run) + 0.03 * Math.max(-3, Math.min(4, m.push)) * Math.min(1, v), sw = mix(0.33 * go, 0.62, run), A0 = mix(0.03, 0.02, run), el = mix(0.2 + 0.12 * go, 1.62, run), arm = (d: number) => [A0 + d * sw, mix(0.05, 0.13, run), el + (d > 0 ? 0.25 : 0.1) * sw * d, mix(0.1, 0.35, run)];
  other.set(REST); set(other, { lean: 0.45 * lean, bend: 0.55 * lean, twist: mix(0.09 * go, 0.2, run) * c, sway: mix(0.02 * go, 0.008, run) * Math.cos(2 * Math.PI * (m.f - 0.3)), yaw: -mix(0.07 * go, 0.16, run) * c + 0.22 * waver(0.4 * t, who.seed) * (1 - run), nod: mix(0.04, -0.1, run) }, arm(-c), arm(c));
  if (who.holds === 'board') { other[9] = 0.05 - 0.45 * sw * c * (1 - run); other[10] = 0.09; other[11] = mix(0.3, 1.5, run); other[12] = mix(0.1, 0.45, run); } if (who.holds === 'case') { other[13] = 0.02 + 0.16 * sw * c; other[14] = 0.12; other[15] = 0.1; other[16] = 0; }
  if (how === 'panic') { // each in their own way: arms that wave over the head, or both hands on the hat. Whoever has to stop leans back and beats the air
    const a = 10.5 * t + 5 * who.seed, stop = m.stop ?? 0, hands = who.seed * 1.7 % 1 > 0.92; for (const j of [0, 1]) { const w = Math.sin(a + 2.2 * j), arm = hands ? [2.45, 0.75, 2.3, 0.35] : [mix(2.6 + 0.45 * w, 1.9 + 1.1 * w, stop), 0.62 + 0.3 * Math.cos(1.3 * a + j), 0.32 + 0.3 * w, 0]; for (let i = 0; i < 4; i++) other[9 + 4 * j + i] = arm[i]; } other[0] = mix(0.05 + 0.11 * run, -0.28, stop); other[1] = mix(0.04 + 0.12 * run, -0.12, stop); other[8] = -0.18; other[3] = 0.1 * Math.sin(0.5 * a);
  } else if (how === 'sneak') { const a = 2 * Math.PI * m.f; set(other, { lean: 0.16, bend: 0.3, down: 0.07, nod: -0.25, yaw: 0.5 * Math.sin(2.6 * t), twist: 0 }, [0.95 + 0.3 * Math.cos(a), 0.08, 1.75, 0.1], [0.95 - 0.3 * Math.cos(a), 0.08, 1.75, 0.1]); }
  else if (how === 'mug') set(other, { lean: -0.06, bend: -0.04, twist: 0.12 * c, nod: 0.3, yaw: 0, sway: 0.03 * c }, [0.05, 0.95 + 0.12 * Math.sin(5 * t), 0.35, 0], [0.62, 0.02, 1.1, 0.12]);
  else if (how === 'yank') set(other, { lean: 0.5, bend: 0.1, nod: -0.5 }, [0.2, 0.9, 0.5, 0], [1.75, 0.02, 0.03, 0]);
  if (doing) { work(pose, doing.act, doing.t, who); if (who.holds === 'board' && !['write', 'listen'].includes(doing.act)) { pose[9] = 0.06; pose[10] = 0.09; pose[11] = 0.34; pose[12] = 0.1; } if (who.holds === 'case') { pose[13] = 0.03; pose[14] = 0.12; pose[15] = 0.1; pose[16] = 0; } const k = smooth(0, 1, doing.k); for (let i = 0; i < pose.length; i++) pose[i] = mix(other[i], pose[i], k); } else pose.set(other);
  if (face && face.k > 0) { const d = near(face.h, m.h) - m.h, y = Math.max(-1.15, Math.min(1.15, d)); pose[7] = mix(pose[7], y, face.k); pose[2] = mix(pose[2], 0.35 * Math.max(-1.4, Math.min(1.4, d)), face.k); pose[7] -= pose[2] * face.k; }
  const rise = mix(-0.012 - 0.016 * go * Math.cos(4 * Math.PI * (m.f - 0.06)) - 0.008 * go, -0.045 + 0.035 * Math.cos(4 * Math.PI * (m.f - 0.39)), run); const high = rise - pose[4] - (how === 'panic' || how === 'yank' ? 0.105 * smooth(0.5, 3, m.v) : 0); let py = high + (m.up ?? 0) / S; const px = pose[6], pz = -pose[5] + 0.02 * lean, C = Math.cos(m.h), Q = Math.sin(m.h), to: number[][] = [];
  for (const j of [0, 1]) { const g = m.feet[j], dx = (g.x - m.x) / S, dz = (g.z - m.z) / S, side = j ? -1 : 1, b = g.tip, up = b > 0 ? JOINT.ankle * Math.cos(b) + JOINT.ball * Math.sin(b) : JOINT.ankle * Math.cos(b) - JOINT.heel * Math.sin(b), fore = b > 0 ? JOINT.ball * (1 - Math.cos(b)) + JOINT.ankle * Math.sin(b) : -JOINT.heel * (1 - Math.cos(b)) + JOINT.ankle * Math.sin(b); /* it rolls over the ball of the foot, or over the heel */
    const ax = dx * C - dz * Q - px - side * JOINT.apart, az = dx * Q + dz * C + fore - pz, ay = up + g.lift / S; to.push([ax, ay, az, b]); py = Math.max(high + (m.up ?? 0) / S - 0.13, Math.min(py, ay + Math.sqrt(Math.max(0.09, FULL_ * FULL_ - ax * ax - az * az)) - JOINT.hip + (g.down ? 0 : 2.5 * g.lift))); /* the hips come down as far as the leg asks, and are let go when the foot is up */ }
  out[o + P.x] = m.x; out[o + P.seen] = 1; out[o + P.z] = m.z; out[o + P.h] = m.h; out[o + P.size] = S; out[o + P.wide] = who.wide; out[o + P.hips] = who.hips; out[o + P.tone] = 1;
  out[o + P.px] = px; out[o + P.py] = py; out[o + P.pz] = pz; out[o + P.lean] = pose[0]; out[o + P.bend] = pose[1]; out[o + P.twist] = pose[2]; out[o + P.side] = pose[3]; out[o + P.hat] = who.hat; out[o + P.yaw] = pose[7]; out[o + P.nod] = pose[8]; out[o + P.hair] = who.hair; out[o + P.board] = who.holds === 'board' ? 1 : 0; out[o + P.case] = who.holds === 'case' ? 1 : 0; out[o + P.roll] = 0; out[o + P.mug] = how === 'mug' ? 1 : 0;
  for (const j of [0, 1]) { const [ax, ay, az, b] = to[j], q = o + (j ? P.legR : P.legL), y = JOINT.hip + py - ay, down = Math.hypot(ax, y), far = Math.hypot(down, az), most = FULL_ * (how === 'panic' ? 0.84 : 0.9), L = Math.max(0.25, Math.min(FULL_, far > most ? mix(far, most + (FULL_ - most) * (1 - Math.exp((most - far) / (FULL_ - most))), Math.min(1, m.feet[j].lift / 0.12)) : far)), /* a leg in the air is never quite straight, or its knee would snap */ knee = Math.PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - L * L) / (2 * L1 * L2)))), fore = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L * L - L2 * L2) / (2 * L1 * L)))), flex = Math.atan2(az, down) + fore;
    out[q] = flex; out[q + 1] = Math.atan2(ax, y); out[q + 2] = knee; out[q + 3] = b + flex - knee; }
  for (let i = 0; i < 4; i++) { out[o + P.armL + i] = pose[9 + i]; out[o + P.armR + i] = pose[13 + i]; }
  if (how === 'roll') { // rolled up, and once round: the ball turns about its middle (the shader does that)
    const u = m.part ?? 0, k = smooth(0, 0.3, u) * (1 - smooth(0.74, 1, u)), to = (i: number, a: number) => { out[o + i] = mix(out[o + i], a, k); }; const turn = 2 * Math.PI * smooth(-0.05, 1.05, u); to(P.py, -0.61 - 0.13 * (1 - Math.cos(turn))); to(P.pz, 0); to(P.lean, 0.5); to(P.bend, 1.0); to(P.nod, 0.7); to(P.twist, 0); to(P.yaw, 0); for (const q of [P.legL, P.legR]) { to(q, 2.15); to(q + 1, 0.06); to(q + 2, 2.35); to(q + 3, 0.2); } for (const q of [P.armL, P.armR]) { to(q, 1.0); to(q + 1, 0.1); to(q + 2, 0.9); to(q + 3, 0.3); } out[o + P.roll] = turn; }
}
/** Where a point of a foot is, m, by the joints that `joints` has written: the same sums as in the shader. `at`: m in front of the ankle, on the sole. For the tests: a foot that stands does not move. */
export function soleOf(out: ArrayLike<number>, o: number, j: 0 | 1, at = 0): [number, number, number] {
  const P = PARTS, q = o + (j ? P.legR : P.legL), side = j ? -1 : 1, [flex, away, knee, ankle] = [out[q], out[q + 1], out[q + 2], out[q + 3]], turn = (y: number, z: number, a: number) => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  let [y, z] = turn(-JOINT.ankle, at, ankle); [y, z] = turn(y - L2, z, knee); [y, z] = turn(y - L1, z, -flex); const x = -y * Math.sin(away) + side * JOINT.apart + out[o + P.px]; y = y * Math.cos(away) + JOINT.hip + out[o + P.py]; z += out[o + P.pz]; const S = out[o + P.size], C = Math.cos(out[o + P.h]), Q = Math.sin(out[o + P.h]); return [out[o + P.x] + S * (x * C + z * Q), S * y, out[o + P.z] + S * (z * C - x * Q)];
}
