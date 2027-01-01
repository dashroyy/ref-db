// The sums behind the picture: where the camera must stand to show a motor in the part of the picture that no card covers,
// how wide the bands of the burn map are, where names go beside an exploded motor, and when to lower the picture quality.
// Pure: no DOM and no three.js, so that the tests can check them.

export type V3 = readonly [number, number, number];
/** How much of the picture is covered or kept free at each side, px. */
export interface Inset { l: number; t: number; r: number; b: number }
export interface Rect { x0: number; y0: number; x1: number; y1: number } // px from the top left corner of the picture

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/**
 * The nearest place from which every point is inside the free part of the picture. `toward` points from the motor to the
 * camera and `fov` is the full upright angle, in degrees. The middle of the view is taken to lie in the middle of the free
 * part (the camera is shifted for that), so the fit is the same as for a smaller picture. It is exact, with perspective: for
 * a point at (x, z) and a camera at (cx, cz) that looks along z, |x − cx| ≤ k (z − cz) gives one bound on cz for each side.
 */
export function fitView(points: readonly V3[], toward: V3, fov: number, W: number, H: number, keep: Inset, near = 0.05): { pos: V3; target: V3; size: number } {
  const f = unit([-toward[0], -toward[1], -toward[2]]), right = unit(cross(f, Math.abs(f[1]) > 0.999 ? [0, 0, 1] : [0, 1, 0])), up = cross(right, f), k = Math.tan((fov * Math.PI) / 360) / (H / 2);
  const kx = k * Math.max(20, W - keep.l - keep.r) * 0.5, ky = k * Math.max(20, H - keep.t - keep.b) * 0.5;
  let ax = -Infinity, bx = Infinity, ay = -Infinity, by = Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of points) { const x = dot(p, right), y = dot(p, up), z = dot(p, f); ax = Math.max(ax, x - kx * z); bx = Math.min(bx, x + kx * z); ay = Math.max(ay, y - ky * z); by = Math.min(by, y + ky * z); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const cz = Math.min((bx - ax) / (2 * kx), (by - ay) / (2 * ky), z0 - near), cx = (ax + bx) / 2, cy = (ay + by) / 2, zt = (z0 + z1) / 2;
  const at = (z: number): V3 => [0, 1, 2].map((i) => cx * right[i] + cy * up[i] + z * f[i]) as unknown as V3;
  return { pos: at(cz), target: at(zt), size: 1 / Math.max(1e-6, zt - cz) };
}

/** Every way to keep clear of the cards that lie over the picture: past each one either beside it or above (below) it.
 * If only a strip would be left, the motor goes behind the largest card: that is better than a motor too small to see. */
export function freeParts(W: number, H: number, cards: readonly Rect[]): Inset[] {
  let out: Inset[] = [{ l: 0, t: 0, r: 0, b: 0 }];
  for (const c of cards) out = out.flatMap((q) => {
    if (c.x1 <= q.l || c.x0 >= W - q.r || c.y1 <= q.t || c.y0 >= H - q.b) return [q]; // it is out of the way already
    const left = c.x0 + c.x1 < W, top = c.y0 + c.y1 < H; return [left ? { ...q, l: Math.max(q.l, c.x1) } : { ...q, r: Math.max(q.r, W - c.x0) }, top ? { ...q, t: Math.max(q.t, c.y1) } : { ...q, b: Math.max(q.b, H - c.y0) }];
  });
  const roomy = out.filter((q) => W - q.l - q.r > 0.36 * W && H - q.t - q.b > 0.27 * H); if (roomy.length || !cards.length) return roomy.length ? roomy : out;
  const size = (c: Rect) => (c.x1 - c.x0) * (c.y1 - c.y0), big = cards.reduce((a, b) => (size(b) > size(a) ? b : a)); return freeParts(W, H, cards.filter((c) => c !== big));
}

/** Seconds of burning in one band of the burn map, so that a burn of any length has about 7 to 17 of them. */
export const bandOf = (burnTime: number) => { for (let d = 0.001; d < 1e3; d *= 10) for (const k of [1, 2, 5]) if (burnTime <= 17 * k * d) return +(k * d).toFixed(3); return 1e3; };
/** A number of seconds without needless zeros: 0.5 s, 0.05 s, 2 s. */
export const secs = (v: number) => `${+v.toFixed(3)} s`;

/**
 * Places for the names over or under an exploded motor, px: each as close to its part as it can be, in the same order as the
 * parts, `gap` apart and inside the picture. `at` is the part, `w` the width of the name. If they do not all fit, they overlap evenly.
 */
export function spread(names: readonly { at: number; w: number }[], from: number, to: number, gap = 8): number[] {
  const order = names.map((_, i) => i).sort((a, b) => names[a].at - names[b].at), need = names.reduce((s, n) => s + n.w + gap, -gap), g = need > to - from && names.length > 1 ? gap - (need - (to - from)) / (names.length - 1) : gap;
  // blocks that touch move together, to the mean of the places that their names want
  const blocks: { want: number; n: number; w: number; ids: number[] }[] = [];
  for (const i of order) {
    let b = { want: names[i].at - names[i].w / 2, n: 1, w: names[i].w, ids: [i] };
    for (let last = blocks[blocks.length - 1]; last && last.want + last.w + g > b.want; last = blocks[blocks.length - 1]) { blocks.pop(); const off = last.w + g; b = { want: (last.want * last.n + (b.want - off) * b.n) / (last.n + b.n), n: last.n + b.n, w: off + b.w, ids: [...last.ids, ...b.ids] }; }
    blocks.push(b);
  }
  // hold the row inside the picture, from the left and then from the right
  const out = Array<number>(names.length).fill(0); for (const b of blocks) { let x = b.want; for (const i of b.ids) { out[i] = x; x += names[i].w + g; } }
  let x = from; for (const i of order) { out[i] = Math.max(out[i], x); x = out[i] + names[i].w + g; }
  let e = to; for (const i of [...order].reverse()) { out[i] = Math.min(out[i], e - names[i].w); e = out[i] - g; }
  return out;
}

// ---- the size lines of the motor ----
/** What is measured, m, in the axes of the motor (x runs along it): its ends, the radius at the exit, and the widest place and the case, each with its radius. k: the size against a case of 200 mm. */
export interface Body { x0: number; x1: number; tail: number; wide: { x: number; r: number }; case: { x: number; r: number }; k: number;
  more?: { key: 'rear' | 'tube'; x0: number; x1: number; text: string }[]; circle?: { x: number; r: number; text: string }; ring?: string } // more: lengths along the axis that only some motors have, on the other side of the motor. circle: that of the axes of several nozzles. ring: what stands at the widest place, if it is not a flange
export interface SizeLine { key: 'length' | 'dia' | 'case' | 'rear' | 'tube' | 'circle'; a: V3; b: V3; ext: [V3, V3][]; text?: string } // from a to b, and the thin lines that run out to it from what is measured
/** Is this place hidden behind the end of the motor that is nearer to the eye? So it is when the motor is looked at along its axis. */
export function behind(o: Body, eye: V3, p: V3): boolean {
  const near = eye[0] < (o.x0 + o.x1) / 2 ? o.case : o.wide, t = (near.x - p[0]) / (eye[0] - p[0]); return t > 0.05 && t < 1 && Math.hypot(p[1] + t * (eye[1] - p[1]), p[2] + t * (eye[2] - p[2])) < near.r;
}
/**
 * The three size lines, laid out for the eye. They stand on `u`, which is square to the motor and to the line of sight, so that a size is seen
 * at its full length and never lies across the motor. Seen along the motor, the diameter of the nearer end stands beside the disc. The other
 * end is hidden behind it then, and the length runs away from the eye, so neither has a line.
 */
export function sizeLines(o: Body, eye: V3): SizeLine[] {
  const mid = (o.x0 + o.x1) / 2, from = (x: number) => unit([eye[0] - x, eye[1], eye[2]]), s = from(mid), out = Math.hypot(s[1], s[2]), right: V3 = unit([s[2], 0, -s[0] || 1e-9]), k = o.k, over = 0.018 * k, gap = 0.008 * k, rim = Math.max(o.wide.r, o.case.r);
  let u: V3 = out > 0.15 ? [0, -s[2] / out, s[1] / out] : [0, -1, 0]; if (0.3 * dot(u, right) < u[1]) u = [0, -u[1], -u[2]]; // down on the screen, or else to the right
  const w = cross([1, 0, 0], u), at = (x: number, r: number, q = 0): V3 => [x, r * u[1] + q * w[1], r * u[2] + q * w[2]], lines: SizeLine[] = [];
  if (out > 0.26) { const r = rim + 0.045 * k, line = (x: number, r0: number): [V3, V3] => [at(x, r0 + gap), at(x, r + over)]; lines.push({ key: 'length', a: at(o.x0, r), b: at(o.x1, r), ext: [line(o.x0, 0.05 * k), line(o.x1, o.tail)] });
    for (const m of o.more ?? []) lines.push({ key: m.key, a: at(m.x0, -r), b: at(m.x1, -r), ext: [m.x0, m.x1].map((x): [V3, V3] => [at(x, -(m.key === 'tube' ? 0.6 : 1) * rim - gap), at(x, -r - over)]), text: m.text }); }
  for (const [key, { x, r }, x1, side] of [['dia', o.wide, o.x1, 1], ['case', o.case, o.x0, -1]] as const) {
    if (behind(o, eye, at(x, r)) || behind(o, eye, at(x, -r))) continue;
    const say = key === 'dia' && o.ring ? { text: o.ring } : {}, e = from(x); if (side * e[0] < 0.77) { const xd = x1 + side * 0.07 * k; lines.push({ key, a: at(xd, r), b: at(xd, -r), ext: [r, -r].map((q): [V3, V3] => [at(x + side * gap, q), at(xd + side * over, q)]), ...say }); continue; }
    const far = side * (dot(w, out > 0.15 ? [1 - e[0] * e[0], -e[0] * e[1], -e[0] * e[2]] : right) < 0 ? -1 : 1), q = rim + 0.07 * k, q0 = Math.sqrt(Math.max(0, rim * rim - r * r)) + 0.012 * k; // the widest place on the side to which the nozzle points
    lines.push({ key, a: at(x, r, far * q), b: at(x, -r, far * q), ext: [r, -r].map((v): [V3, V3] => [at(x, v, far * q0), at(x, v, far * (q + over))]), ...say });
  }
  if (o.circle) { const { x, r, text } = o.circle, e = from(x), xd = x + 0.24 * k; if (e[0] < 0.77 && !behind(o, eye, at(x, r)) && !behind(o, eye, at(x, -r))) lines.push({ key: 'circle', a: at(xd, r), b: at(xd, -r), ext: [r, -r].map((q): [V3, V3] => [at(x + gap, q), at(xd + over, q)]), text }); }
  return lines;
}

// ---- the picture quality that sets itself ----
export const STEPS = ['low', 'medium', 'high', 'ultra'] as const;
export type Step = (typeof STEPS)[number];
export const SLOW = 22; // ms for a frame. Above it the picture is not smooth
/**
 * Watches the time between frames that follow each other. When the middle one of 60 is slow, the quality goes down by one step, or by two when it is very slow.
 * If that does not help although the frames are not very slow, the browser or the screen holds the speed (30 a second on some
 * batteries), so the step is taken back and the watch ends. It never goes up by itself, because that would make it swing.
 * Sixty frames of half a second would be half a minute of a picture that stands still. So where every frame since the last rest was very slow, 12 of them or some four seconds are enough, and so are four seconds of the frames that are left out at first.
 * `first`: the quality that it began with on an earlier visit, if this one begins lower because of what was found then.
 */
export function makePace(at: Step, n = 60, first: Step = at) {
  let step = at, before: { step: Step; ms: number } | null = null, times: number[] = [], skip = 10, over = false, held = 0, last = 0, waited = 0, bad = 0, lag = 0; // bad, lag: the very slow frames since the last rest and their time, ms. −1: there was a better one
  const fresh = () => { times = []; bad = lag = 0; };
  return {
    first, get step() { return step; }, get done() { return over; }, get heldAt() { return held; }, /* ms per frame of a screen that is slow by itself */ get last() { return last; }, // ms of the middle frame when it looked last
    /** Start to count again: after a new picture size, a new motor, or a pause. `keep`: a pause at the bench, where nothing has moved. The frames before it still count, or a slow computer would never come to sixty. */
    rest(frames = 10, keep = false) { if (!keep) fresh(); skip = Math.max(skip, frames); waited = 0; },
    /** One frame, ms. Returns the new step when the quality should change. */
    frame(ms: number): Step | null {
      if (over || !(ms > 0)) return null; if (skip > 0) { skip--; waited += ms; if (waited >= 4000) skip = 0; return null; }
      times.push(ms); if (ms <= 3 * SLOW) bad = -1; else if (bad >= 0) { bad++; lag += ms; } const soon = bad >= 12 || (bad > 3 && lag > 4200); if (times.length < n && !soon) return null;
      const mid = times.sort((a, b) => a - b)[times.length >> 1], i = STEPS.indexOf(step); last = mid; times = []; if (soon) fresh();
      if (before) { const was = before; before = null; if (mid > SLOW && mid > 0.88 * was.ms && mid < 45) { over = true; held = mid; step = was.step; skip = 10; return step; } }
      if (mid <= SLOW) return null; if (!i) { over = true; return null; }
      before = { step, ms: mid }; step = STEPS[Math.max(0, i - (mid > 3 * SLOW ? 2 : 1))]; skip = 20; waited = 0; fresh(); return step;
    },
  };
}
/** The highest quality that Automatic begins with and goes up to. A computer begins with the best, for its graphics card shows within seconds whether it can. What the browser draws without a card, and a phone held either way, begin with the lowest. A tablet is in between:
 * the best picture would take half a gigabyte of a memory that the browser shares with it, and there is no stepping down from a page that the system has closed. The player can still choose Ultra in Settings on any of them. `wide`, `high`: the window, px. `touch`: a finger is its main pointer. */
export const topStep = (gpu: string, wide: number, high: number, touch: boolean): Step => (/swiftshader|llvmpipe|basic render/i.test(gpu) || wide < 800 || (touch && Math.min(wide, high) < 500) ? 'low' : !touch ? 'ultra' : /apple/i.test(gpu) ? 'high' : 'medium');
/** The share of the picture's points to a side that is drawn where even the lowest quality is far from smooth (`ms` a frame): a large window on a computer that draws without a graphics card. Half a million points is what such a computer manages, and under 0.6 the motor can no longer be read. 1: all of them. */
export const thinned = (ms: number, w: number, h: number) => (ms > 45 ? Math.min(1, Math.max(0.6, Math.sqrt(5e5 / Math.max(1, w * h)))) : 1);
/** Whether the edges of the finished picture are smoothed (SMAA): always where it is drawn with several samples to a point, and on a touch screen at the lowest quality too, for its small picture showed stairs on every edge. `rough`: this machine could not keep up. */
export const smoothed = (samples: number, touch: boolean, rough: boolean) => samples > 0 || (touch && !rough);
/** How far the axis of a second motor lies above that of the first one, mm, when both stand in one picture: between them is a third of the wider one. */
export const heightOf = (dia: number, above: number) => (dia + above) / 2 + Math.max(dia, above) / 3;
