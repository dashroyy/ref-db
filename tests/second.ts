// Second solutions for the tests: the burn, the firing, the nozzle and the heat, each worked out again from first principles, the slow and plain way.
// Nothing here comes from src/: only numbers go in. So where the game and these agree, two different ways of working came to one answer.
//   Burn      gapTo, burnt2D: the distance from every cell of a grid to the port, by brute force. burnt3D: the same in space, by a distance transform of cells that are gas or not
//   Firing    burnSlowly: mass and momentum along the port in thin slices, and small even steps of time, with or without the gas that the chamber stores
//   Nozzle    push: thrust from the speed and the pressure at the exit, without any closed form for the coefficient. pipeLoss: friction in a tube, step by step
//   Heat      halfSpace, twoLayers: exact, by the error function and by turning a Laplace transform back. soak: a wall in thin slices, with everything that the game counts
// Units: mm, MPa, s, kg, N and °C at the door, SI inside.

const PI = Math.PI;

// ---------- the burn ----------

/** What a port is, by its sizes. A star is a polygon from tip to valley; `open` is the share of the pitch that the round end of a tip takes, and `fillet` the radius of its corners. */
export type Hole = { kind: 'circular'; d: number } | { kind: 'star'; points: number; tipD: number; valleyD: number; open?: number; fillet?: number } | { kind: 'slots'; slots: number; coreD: number; slotW: number; slotD: number };

/** The outline of a star, point by point all the way round. The corner circle touches the round end from inside, and the straight flank from the valley touches the circle. */
function starRound(p: Extract<Hole, { kind: 'star' }>): [number, number][] {
  const S = PI / p.points, T = p.tipD / 2, V = p.valleyD / 2, A = (p.open ?? 0) * S, f = p.fillet ?? 0, half: [number, number][] = [], polar = (r: number, t: number): [number, number] => [r * Math.cos(t), r * Math.sin(t)]; // half a tip, from its axis to the valley
  for (let i = 0; A > 0 && i < 12; i++) half.push(polar(T, (A * i) / 12)); if (!f) half.push(polar(T, A));
  else { // turn round the circle until the way to the valley leaves it at a right angle to the radius
    const [cx, cy] = polar(T - f, A), [vx, vy] = polar(V, S), turn = (t: number) => { const x = cx + f * Math.cos(t), y = cy + f * Math.sin(t); return (vx - x) * Math.cos(t) + (vy - y) * Math.sin(t); }; let lo = A, hi = A + 1e-4; while (turn(hi) < 0 && hi < A + PI) hi += 1e-3; lo = hi - 2e-3; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (turn(m) < 0) lo = m; else hi = m; }
    for (let i = 0; i <= 12; i++) { const t = A + ((hi - A) * i) / 12; half.push([cx + f * Math.cos(t), cy + f * Math.sin(t)]); }
  }
  const tip = [...half, polar(V, S), ...half.slice(1).reverse().map(([x, y]): [number, number] => { const r = Math.hypot(x, y), t = 2 * S - Math.atan2(y, x); return polar(r, t); })], out: [number, number][] = [];
  for (let k = 0; k < p.points; k++) for (const [x, y] of tip) out.push(polar(Math.hypot(x, y), Math.atan2(y, x) + 2 * S * k)); return out;
}
/** The distance from a point to the edge of the port as cast, mm: less than 0 in the port. Every edge is looked at. */
export function gapTo(p: Hole): (x: number, y: number) => number {
  if (p.kind === 'circular') return (x, y) => Math.hypot(x, y) - p.d / 2;
  if (p.kind === 'slots') return (x, y) => { let d = Math.hypot(x, y) - p.coreD / 2; for (let k = 0; k < p.slots; k++) { const c = Math.cos((2 * PI * k) / p.slots), s = Math.sin((2 * PI * k) / p.slots), u = x * c + y * s, v = Math.abs(y * c - x * s) - p.slotW / 2, w = Math.max(u - p.slotD / 2, -u); d = Math.min(d, w < 0 && v < 0 ? Math.max(w, v) : Math.hypot(Math.max(0, w), Math.max(0, v))); } return d; }; // a slot is a box from the axis outwards
  const q = starRound(p), n = q.length; return (x, y) => {
    let d = Infinity, inside = false; for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay] = q[j], [bx, by] = q[i], ex = bx - ax, ey = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))); d = Math.min(d, Math.hypot(x - ax - k * ex, y - ay - k * ey));
      if (ay > y !== by > y && x < ax + ((y - ay) * ex) / ey) inside = !inside; // a ray to the side crosses the outline an odd number of times
    } return inside ? -d : d;
  };
}

/** What has burned after a web y: `V`, mm³ (mm² of a section), and `A`, the burning area then, mm² (mm). `rim`: the burning edge that a cut across the axis shows, added up along the piece, mm² (mm): the same as `A` where no face looks along the axis. `port`: the space as cast, `all`: the propellant, `out`: the last web, mm. */
export interface Burnt { A(y: number): number; rim(y: number): number; V(y: number): number; port: number; all: number; out: number }
const DY = 0.05, LOW = 8; // mm: the steps of the web, and how far a cell on the edge may reach into the port
/**
 * Adds up cells. Along the way to the port a small box has the profile of its shadow: a trapeze, as long as its two sides together. So the burning areas of neighbours join without a gap or an overlap.
 * The profile is kept by its four kinks, `LOW` mm of the port included, and what lies there is port.
 */
class Pile {
  kinks = new Float64Array(0); edge = new Float64Array(0); port = 0; out = 0; constructor(top: number) { this.kinks = new Float64Array(Math.ceil((top + 2 * LOW) / DY)); this.edge = this.kinks.slice(); }
  at(y: number, v: number, side: number) { const u = (y + LOW) / DY, i = Math.floor(u), f = u - i; this.kinks[i] += v * (1 - f); this.kinks[i + 1] += v * f; this.edge[i] += side * v * (1 - f); this.edge[i + 1] += side * v * f; }
  /** A cell of volume w about `mid`. `p`, `q`: how much the distance changes over its two sides. `side`: how much of the way to the port lies across the axis, from 0 to 1. */
  add(w: number, mid: number, p: number, q: number, side: number) { p = Math.max(DY, p); q = Math.max(DY, q); const a = mid - (p + q) / 2, b = a + p + q, k = w / p / q; if (b <= 0 || a < -LOW) { this.port += w; return; } this.at(a, k, side); this.at(a + p, -k, side); this.at(a + q, -k, side); this.at(b, k, side); if (b > this.out) this.out = b; }
  /** `whole`: the volume inside the case, to which the cells are held. */
  done(whole: number): Burnt {
    const n = this.kinks.length, m = Math.round(LOW / DY), A = new Float64Array(n), E = new Float64Array(n), V = new Float64Array(n); let a = 0, e = 0; for (let i = 1; i < n; i++) { a += this.kinks[i - 1]; e += this.edge[i - 1]; A[i] = A[i - 1] + a * DY; E[i] = E[i - 1] + e * DY; V[i] = V[i - 1] + ((A[i] + A[i - 1]) / 2) * DY; }
    const port = this.port + V[m], all = V[n - 1] - V[m], fit = whole / (port + all), read = (q: Float64Array, from = 0) => (y: number) => { const u = Math.max(0, Math.min(n - 1.001 - m, y / DY)) + m, i = Math.floor(u); return fit * (q[i] + (u - i) * (q[i + 1] - q[i]) - from); }; return { A: read(A), rim: read(E), V: read(V, V[m]), port: port * fit, all: all * fit, out: this.out };
  }
}
/** The lowest of many parabolas: out[q] = min over k of f[k] + (q − k − shift)², for q from 0 to n. Felzenszwalb and Huttenlocher. */
function lowest(f: Float64Array, shift: number, out: Float64Array, v: Int32Array, z: Float64Array) {
  const n = f.length; let k = -1; for (let q = 0; q < n; q++) { if (f[q] === Infinity) continue; let s = -Infinity; while (k >= 0) { s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); if (s > z[k]) break; k--; } if (k < 0) s = -Infinity; v[++k] = q; z[k] = s; z[k + 1] = Infinity; }
  if (k < 0) return void out.fill(Infinity); for (let q = 0, i = 0; q <= n; q++) { const x = q - shift; while (z[i + 1] < x) i++; out[q] = (x - v[i]) ** 2 + f[v[i]]; }
}
/** A piece of a charge in space, z from its front end. `gap(x, y)`: gives for each z how far a point is from the port as cast there, measured in that section, less than 0 in the port. `od(z)`: its outside. `fore`, `aft`: does this end burn. `repeats`: how many times its section repeats itself round the axis; it is its own mirror image. */
export interface Block { length: number; od(z: number): number; gap(x: number, y: number): (z: number) => number; fore?: boolean; aft?: boolean; repeats: number }
/**
 * Every place burns when the web is its distance to the gas. The way there is the shortest of the ways to every section of the port, √(gap² + dz²), whatever the shape is, and all sections are tried,
 * each as a slab of about `dz` mm. The cells lie between rings, rays and slabs, so the circle of the case is exact, and each has the distances at its corners. The answer is for `count` equal lengths of the piece.
 */
export function burnt3D(b: Block, count = 1, dz = 1, rings = 200, rays = 40): Burnt[] {
  const each = Math.max(1, Math.round(b.length / count / dz)), n = each * count, h = b.length / n, mid = (k: number) => (k + 0.5) * h, Ro = Float64Array.from({ length: n }, (_, k) => b.od(mid(k)) / 2), R = Math.max(...Ro), dr = R / rings, f = new Float64Array(n), own = new Float64Array(n), left = new Float64Array(n + 1), right = new Float64Array(n + 1), v = new Int32Array(n), z = new Float64Array(n + 1);
  const piles = Array.from({ length: count }, () => new Pile(1.5 * R + b.length)), whole = new Float64Array(count); Ro.forEach((r, k) => (whole[Math.floor(k / each)] += PI * r * r * h));
  const W = n + 1; let now = new Float64Array(W * (rings + 1)), was = now.slice(); for (let j = 0; j <= rays; j++) {
    const t = (PI * j) / rays / b.repeats, c = Math.cos(t), s = Math.sin(t); for (let i = 0; i <= rings; i++) {
      const gap = b.gap(i * dr * c, i * dr * s); for (let k = 0; k < n; k++) { own[k] = gap(mid(k)); f[k] = (Math.max(0, own[k]) / h) ** 2; } lowest(f, 0, left, v, z); lowest(f, 1, right, v, z); // the way to the near face of a slab further on, and of one before
      for (let k = 0; k <= n; k++) { const far = Math.min(left[k], right[k]); now[i * W + k] = Math.min(far > 0 ? h * Math.sqrt(far) : Math.min(0, Math.max(k ? own[k - 1] : -Infinity, k < n ? own[k] : -Infinity)), b.fore ? k * h : Infinity, b.aft ? b.length - k * h : Infinity); }
    }
    if (j) for (let i = 1; i <= rings; i++) for (let k = 0; k < n; k++) {
      const r0 = (i - 1) * dr, r1 = Math.min(i * dr, Ro[k]); if (r1 <= r0) continue; const o = i * W + k, u = o - W, A = now[o], B = now[o + 1], C = now[u], D = now[u + 1], E = was[o], F = was[o + 1], G = was[u], H = was[u + 1]; // the eight corners
      const by = (A + B + E + F - C - D - G - H) / 4, turn = (A + B + C + D - E - F - G - H) / 4, along = (B + D + F + H - A - C - E - G) / 4; const [x, y, w] = [Math.abs(by), Math.abs(turn), Math.abs(along)].sort((a, b) => b - a); piles[Math.floor(k / each)].add((r1 * r1 - r0 * r0) / 2, (A + B + C + D + E + F + G + H) / 8, x, Math.hypot(y, w), Math.sqrt(Math.max(0, 1 - (along / h) ** 2))); // the way to the port is a straight line: what does not go along the axis goes across it
    } [now, was] = [was, now];
  }
  return piles.map((q, i) => q.done(whole[i]));
}
/** A section of a port that is the same all along: areas in mm², edges in mm. */
export const burnt2D = (p: Hole, od: number, rings = 400, rays = 90): Burnt => { const gap = gapTo(p); return burnt3D({ length: 1, od: () => od, gap: (x, y) => { const d = gap(x, y); return () => d; }, repeats: p.kind === 'star' ? p.points : p.kind === 'slots' ? p.slots : 1 }, 1, 1, rings, rays)[0]; };

// ---------- the firing ----------

/** One slice of the charge, from the front to the nozzle: its length (mm) and what burns of it. */
export interface Slice { dz: number; burnt: Burnt }
/** Slices `first` to `last` are one segment that also burns at its front face, its back face or both. Its slices then hold only the port, and the faces walk through them. */
export interface Segment { first: number; last: number; fore: boolean; aft: boolean }
export interface Shot {
  slices: Slice[]; segments?: Segment[]; swept?: boolean; // `swept`: does the stream speed up the burning of a face too, as it does in the port beside it
  rhoP: number; rate(p: number): number; cStar: number; gamma: number; // kg/m³; mm/s in still gas at a pressure, MPa; m/s
  throatD: number; wear(p: number, D: number, dt: number): number; // mm; mm/s of radius over the next dt s: it is asked once a step, in the order of time
  share(stay: number): number; free: number; idle?: number; // delivered c* ÷ c*, for gas that stays so many s; mm³ free at ignition, and the part of it where the gas stays no time
  pipe?(D: number): number; // share of the pressure that a tube between the charge and the nozzle takes
  thrust(p: number, D: number): number; outside: number; // N; MPa
  erosive: number; mu: number; // scale of the erosive law, 0 is off; Pa·s
  dt: number; stores: boolean; // s; does the chamber store gas, or does all that is made leave at once
}
export interface Told { peak: number; mean: number; time: number; action: number; impulse: number; made: number; left: number; held: number; steps: number; trace: { t: number; p: number; pHead: number; F: number }[] } // MPa at the front; MPa at the nozzle over the action time; s; N·s; kg made by the charge, gone through the throat, and in the chamber at the end

/**
 * Burn a charge with small even steps of time. Along the port each slice adds its gas at right angles to the stream, so with F = pA + ṁu:
 *   F stays the same along a slice, and takes ∫p dA where the port changes;   ṁ·u²·(γ+1)/(2γ) − F·u + ṁ·R·T₀ = 0 from the mass, the momentum and the energy of the stream.
 * The rate of a slice goes with the pressure there and with the speed of the gas (Mukunda and Paul). The nozzle passes p₀·At ÷ c*. With `stores` the chamber fills and empties: V/(R·T₀)·dp/dt = made − out − p/(R·T₀)·dV/dt.
 * It starts full, at the pressure at which as much gas leaves as is made.
 */
export function burnSlowly(s: Shot): Told {
  const g = s.gamma, N = s.slices.length, G2 = g * (2 / (g + 1)) ** ((g + 1) / (g - 1)), y = new Float64Array(N), r = new Float64Array(N), area = new Float64Array(N), port = new Float64Array(N), dh = new Float64Array(N);
  const face = new Float64Array(N), live = new Float64Array(N).fill(1), parts = s.segments ?? [], gone = parts.map(() => [0, 0]), rf = new Float64Array(N), at = parts.map((q) => [q.first, q.last]);
  let D = s.throatD, t = 0, ratio = 1.02, p0 = s.outside, pH = 1, steps = 0, burned = 0, made = 0, left = 0, I = 0; const trace: Told['trace'] = [];
  /** What has burned of a slice, mm³: of the length that is still there, and all of the rest. */
  const eaten = (k: number) => { const b = s.slices[k].burnt; return b.V(y[k]) * live[k] + b.all * (1 - live[k]); };
  /** The burning area, the port and its width in each slice, and where the faces are. */
  const look = () => {
    face.fill(0); parts.forEach((q, i) => { let z = 0; const long = s.slices.slice(q.first, q.last + 1).reduce((m, v) => m + v.dz, 0), a = gone[i][0], b = long - gone[i][1]; for (let k = q.first; k <= q.last; k++) { const dz = s.slices[k].dz, w = s.slices[k].burnt, ring = y[k] < w.out ? (w.all - w.V(y[k])) / dz : 0; live[k] = Math.max(0, Math.min(z + dz, b) - Math.max(z, a)) / dz; if (a < b) { if (q.fore && a >= z && a < z + dz) { face[k] += ring; at[i][0] = k; } if (q.aft && b > z && b <= z + dz) { face[k] += ring; at[i][1] = k; } } z += dz; } });
    let all = 0; for (let k = 0; k < N; k++) { const { dz, burnt: b } = s.slices[k]; area[k] = y[k] >= b.out ? 0 : b.A(y[k]) * live[k]; port[k] = Math.max(1e-6, (b.port + eaten(k)) / dz); const round = 2 * Math.sqrt(port[k] / PI), rim = b.rim(y[k]); dh[k] = area[k] > 0 && rim > 0 ? Math.min(round, (4 * port[k] * dz) / rim) : round; all += area[k] + face[k]; } return all;
  };
  /** Through the port from the pressure pH at the front. Gives the gas made (kg/s) and the stagnation pressure behind the port, or null where the stream cannot get through. */
  const through = (pH: number, RT: number): [number, number] | null => {
    let m = 0, F = pH * port[0], p = pH, u = 0; const state = (A: number) => { if (!(m > 0)) { p = F / A; u = 0; return true; } const q = F * F - (2 * m * m * RT * (g + 1)) / g; if (q < 0) return false; u = ((F - Math.sqrt(q)) * g) / (m * (g + 1)); p = (F - m * u) / A; return true; }; // N, kg/s, m/s: p·A in MPa·mm² is N
    for (let k = 0; k < N; k++) {
      const A = port[k]; if (k && A !== port[k - 1]) { const F0 = F, was = p; for (let i = 0; i < 6; i++) { F = F0 + ((was + p) / 2) * (A - port[k - 1]); if (!state(A)) return null; } }
      const fast = (q: number, flow: number) => { const r0 = s.rate(Math.max(q, s.outside)), G = flow / (A * 1e-6), m0 = (s.rhoP * r0) / 1000, x = (G / m0) * ((m0 * dh[k]) / 1000 / s.mu / 1000) ** -0.125; return r0 * (s.erosive && x > 35 ? 1 + 0.023 * s.erosive * (x ** 0.8 - 35 ** 0.8) : 1); };
      const m0 = m, was = p; let v = fast(p, m), w = 0; for (let i = 0; i < 3; i++) { w = s.swept ? v : s.rate(Math.max((was + p) / 2, s.outside)); m = m0 + (s.rhoP * (v * area[k] + w * face[k])) / 1e9; if (!state(A)) return null; v = fast((was + p) / 2, (m0 + m) / 2); } r[k] = v; rf[k] = w; m = m0 + (s.rhoP * (v * area[k] + w * face[k])) / 1e9; if (!state(A)) return null;
    }
    const T = 1 - (((g - 1) / (2 * g)) * u * u) / RT; return [m, p * T ** (-g / (g - 1))];
  };
  const At = () => (PI * D * D) / 4, keep = () => 1 - (s.pipe?.(D) ?? 0); let all = look();
  while (all > 0 && steps < 4e6) {
    const V = s.free + burned, c = s.cStar * s.share((V - (s.idle ?? 0)) / 1000 / (G2 * s.cStar * At())), RT = G2 * c * c, open = At() * keep(); let flow: [number, number] | null = null;
    if (s.stores && steps) { pH = p0 * ratio; for (let i = 0; i < 60 && !(flow = through(pH, RT)); i++) pH *= 1.02; if (!flow) break; ratio = pH / flow[1]; } // the pressure behind the port is known, and the front follows from the port
    else { // the gas made has to be the gas that leaves: false position on the logarithm of the two, between a pressure that is too low and one that is too high
      const miss = (p: number) => { flow = through(p, RT); return flow ? Math.log((flow[0] * c) / (flow[1] * open)) : 9; }; let lo = pH, e0 = miss(lo), hi = lo, e1 = e0; while (e0 < 0) { hi = lo; e1 = e0; e0 = miss((lo /= 1.05)); } while (e1 > 0) { lo = hi; e0 = e1; e1 = miss((hi *= 1.05)); }
      for (let i = 0; i < 60 && hi / lo > 1 + 1e-8; i++) { const x = e0 > 5 ? Math.sqrt(lo * hi) : lo * (hi / lo) ** Math.max(0.02, Math.min(0.98, e0 / (e0 - e1))), e = miss((pH = x)); if (Math.abs(e) < 1e-8) break; if (e > 0) { lo = x; e0 = e; e1 *= 0.6; } else { hi = x; e1 = e; e0 = e0 > 5 ? e0 : e0 * 0.6; } } if (!flow) { miss(hi); pH = hi; } if (!flow) break; p0 = Math.max(s.outside, (flow[0] * c) / open); ratio = pH / flow[1];
    }
    const out = (p0 * open) / c, F = s.thrust(p0 * keep(), D); trace.push({ t, p: p0 * keep(), pHead: Math.max(p0, pH), F }); I += F * s.dt; made += flow[0] * s.dt; const vent = s.stores && p0 <= s.outside && out > flow[0] ? flow[0] : out; left += vent * s.dt; // at the outside pressure the gas that is made just drifts out
    const was = burned; burned = 0; for (let k = 0; k < N; k++) if (area[k] > 0) y[k] += r[k] * s.dt; parts.forEach((q, i) => { if (q.fore) gone[i][0] += rf[at[i][0]] * s.dt; if (q.aft) gone[i][1] += rf[at[i][1]] * s.dt; });
    all = look(); for (let k = 0; k < N; k++) burned += eaten(k); if (s.stores) p0 = Math.max(s.outside, p0 + ((flow[0] - vent) * RT * s.dt * 1e3 - p0 * (burned - was)) / V); // kg/s·m²/s²·s = J = 1e3 MPa·mm³
    D += 2 * s.wear(p0, D, s.dt) * s.dt; t += s.dt; steps++;
  }
  const time = t, V = s.free + burned, c = s.cStar * s.share((V - (s.idle ?? 0)) / 1000 / (G2 * s.cStar * At())), held = s.stores ? (p0 * V * 1e-3) / (G2 * c * c) : 0; if (s.stores) while (p0 > 1.001 * s.outside) { I += s.thrust(p0 * keep(), D) * s.dt; left += ((p0 * At() * keep()) / c) * s.dt; p0 *= Math.exp((-s.dt * 1000 * G2 * c * At() * keep()) / V); t += s.dt; steps++; trace.push({ t, p: p0 * keep(), pHead: p0, F: s.thrust(p0 * keep(), D) }); } // nothing burns any more, and the chamber empties
  const peak = trace.reduce((m, q) => Math.max(m, q.pHead), 0), lim = 0.1 * peak, first = trace.findIndex((q) => q.pHead >= lim), last = trace.findLastIndex((q) => q.pHead >= lim), a = trace[last], b = trace[last + 1], end = b ? a.t + ((a.pHead - lim) / (a.pHead - b.pHead)) * (b.t - a.t) : a.t; // from a tenth of the peak to a tenth of the peak
  let sum = 0; for (let i = first; i < last; i++) sum += ((trace[i].p + trace[i + 1].p) / 2) * (trace[i + 1].t - trace[i].t); const action = end - trace[first].t, mean = (sum + a.p * (end - a.t)) / action;
  return { peak, mean, time, action, impulse: I, made, left, held, steps, trace };
}

// ---------- the nozzle ----------

/** Mach number at an area of A ÷ throat area, above the speed of sound, by Newton on ln A. */
export function machOut(eps: number, g: number) { let M = 1 + Math.sqrt(eps - 1 + 1e-12); for (let i = 0; i < 100; i++) { const k = 1 + ((g - 1) / 2) * M * M, f = ((g + 1) / (2 * (g - 1))) * Math.log((2 * k) / (g + 1)) - Math.log(M) - Math.log(eps), d = ((g + 1) * M) / (2 * k) - 1 / M, step = f / d; M = Math.max(1 + (M - 1) / 5, M - step); if (Math.abs(step) < 1e-13 * M) break; } return M; }
/** Thrust ÷ (pressure × throat area) of a cone that flows full: gas leaves with ṁ = p·At/c* at the speed M·√(γRT), and the pressure at the exit pushes on its area against that outside. `along`: the share of the momentum that points along the axis. */
export function push(g: number, eps: number, pc: number, pa: number, along = 1, RT = 1e6) {
  const M = machOut(eps, g), T = 1 / (1 + ((g - 1) / 2) * M * M), pe = pc * T ** (g / (g - 1)), u = M * Math.sqrt(g * RT * T), c = Math.sqrt(RT) / Math.sqrt(g * (2 / (g + 1)) ** ((g + 1) / (g - 1))); return { cf: (along * u) / c + ((pe - pa) * eps) / pc, M, pe };
}

/**
 * The share of the stagnation pressure that friction takes in a tube, by small steps upstream from the nozzle: dM²/M² = γM²·(1 + (γ−1)M²/2) ÷ (1 − M²)·dx and dp₀/p₀ = −γM²/2·dx, with x in lengths of D ÷ 4f.
 * `area`: tube ÷ throat. `long`: 4f·L/D.
 */
export function pipeLoss(g: number, area: number, long: number, n = 2000) {
  let lo = 1e-6, hi = 1; for (let i = 0; i < 80; i++) { const M = (lo + hi) / 2; if (((2 / (g + 1)) * (1 + ((g - 1) / 2) * M * M)) ** ((g + 1) / (2 * (g - 1))) / M > area) lo = M; else hi = M; } let q = lo * lo, ln = 0; const dx = long / n, slope = (m: number) => (g * m * m * (1 + ((g - 1) / 2) * m)) / (1 - m); // q = M²
  for (let i = 0; i < n; i++) { const half = q - (slope(q) * dx) / 2; ln += ((g * half) / 2) * dx; q -= slope(half) * dx; } return 1 - Math.exp(-ln);
}

// ---------- the heat ----------

export interface Stuff { k: number; rho: number; cp: number; warm?: [number, number][] } // W/m·K, kg/m³, J/kg·K
/** erfc(x)·exp(x²), by its continued fraction or its series, to about 1e-12. */
function erfcx(x: number) { if (x < 2.5) { let s = 0, t = x; for (let n = 0; n < 200; n++) { s += t / (2 * n + 1); t *= (-x * x) / (n + 1); } return Math.exp(x * x) * (1 - (2 / Math.sqrt(PI)) * s); } let f = 0; for (let n = 80; n > 0; n--) f = n / 2 / (x + f); return 1 / (x + f) / Math.sqrt(PI); }
/** How far a deep wall has warmed at a depth x (mm) after t s, from 0 to 1, under gas that gives it h W/m²K (Carslaw and Jaeger). */
export function halfSpace(m: Stuff, h: number, x: number, t: number) { const a = m.k / (m.rho * m.cp), X = x / 1000, s = 2 * Math.sqrt(a * t), H = (h * Math.sqrt(a * t)) / m.k, z = X / s; return Math.exp(-z * z) * (erfcx(z) - erfcx(z + H)); }

type C = [number, number]; const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], add = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]], over = (a: C, b: C): C => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, times = (a: C, k: number): C => [a[0] * k, a[1] * k], root = (a: C): C => { const r = Math.hypot(a[0], a[1]), x = Math.sqrt((r + a[0]) / 2); return [x, (a[1] < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (r - a[0]) / 2))]; }, exp = (a: C): C => [Math.exp(a[0]) * Math.cos(a[1]), Math.exp(a[0]) * Math.sin(a[1])];
/**
 * A wall of two layers that touch, at rest at 0. From t = 0 gas of temperature 1 gives h W/m²K to the first face, and air at 0 takes `out` W/m²K from the last one. The temperature at a depth x (mm) after t s.
 * Exact: in the Laplace transform each layer is A·cosh(qx) + B·sinh(qx) with q = √(s/α), and the transform is turned back on Talbot's path.
 */
export function twoLayers(a: Stuff, ta: number, b: Stuff, tb: number, h: number, out: number, x: number, t: number, M = 32) {
  const A = ta / 1000, B = tb / 1000, X = x / 1000, one: C = [1, 0]; let sum = 0;
  const F = (s: C): C => {
    const qa = root(times(s, (a.rho * a.cp) / a.k)), qb = root(times(s, (b.rho * b.cp) / b.k)), hyp = (q: C, l: number): [C, C] => { const e = exp(times(q, l)), f = over(one, e); return [times(add(e, f), 0.5), times(add(e, times(f, -1)), 0.5)]; };
    // from the back: temperature 1 and a flow of `out` into the air; then through both layers to the front, where the flow is h·(1/s − T)
    const back = (T: C, q: C, m: Stuff, k: C, l: number): [C, C] => { const [c, d] = hyp(k, l), kq = times(k, m.k); return [add(mul(T, c), over(mul(q, d), kq)), add(mul(mul(T, kq), d), mul(q, c))]; }, [T1, q1] = back(one, [out, 0], b, qb, B), [T0, q0] = back(T1, q1, a, qa, A), scale = over([h, 0], mul(s, add(times(T0, h), q0)));
    return mul(scale, X >= A ? back(one, [out, 0], b, qb, A + B - X)[0] : back(T1, q1, a, qa, A - X)[0]);
  };
  const r = (2 * M) / (5 * t); { const v = F([r, 0]); sum = 0.5 * Math.exp(r * t) * v[0]; }
  for (let k = 1; k < M; k++) { const th = (k * PI) / M, cot = 1 / Math.tan(th), s: C = [r * th * cot, r * th], v = F(s), e = exp(times(s, t)), w: C = [1, th + (th * cot - 1) * cot], q = mul(mul(e, v), w); sum += q[0]; } return (r / M) * sum;
}

/** A wall in the game's way of seeing it, in thin slices with small explicit steps. */
export interface Wall {
  first: Stuff; t1: number; second: Stuff; t2: number; // the insulation and the case, mm
  start: number; flame: number; air: number; // °C
  film(t: number): number; wear(t: number): number; // W/m²K at the hot face, 0 when there is no gas; mm/s
  still: number; outside: number; emissivity: number | ((top: number) => number); // W/m²K: inside when there is no gas, and outside. The emissivity as a number, or from the hottest that the outside has been, °C: bare metal grows a skin of oxide
}
export interface Soaked { peak: number; when: number; end(t: number): number; entered: number; stored: number; lost: number; worn: number } // °C of the metal at the insulation; J/m²: through the hot face, more in the wall at the end than at the start, out at the back, and gone with the worn insulation, above its first temperature
/** Follow the wall for `last` s. The first slice gets thinner as it wears, and what is left of a very thin one joins the next: a different way of wearing from a grid that shrinks as a whole. What wears away leaves with the heat of the surface. */
export function soak(w: Wall, last: number, n1 = 60, n2 = 6): Soaked {
  const N = n1 + n2, m = (i: number) => (i < n1 ? w.first : w.second), dx = Float64Array.from({ length: N }, (_, i) => (i < n1 ? w.t1 / n1 : w.t2 / n2) / 1000), T = new Float64Array(N).fill(w.start), G = new Float64Array(N + 1), C = new Float64Array(N), Q = new Float64Array(N + 1), half = (i: number) => dx[i] / 2 / m(i).k, set = (i: number) => { C[i] = m(i).rho * m(i).cp * dx[i]; if (i) G[i] = 1 / (half(i - 1) + half(i)); };
  const line = w.second.warm, cpAt = (v: number) => { const c = line!; if (v <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (v <= c[i][0]) return c[i - 1][1] + ((v - c[i - 1][0]) * (c[i][1] - c[i - 1][1])) / (c[i][0] - c[i - 1][0]); return c[c.length - 1][1]; }, took = new Float64Array(N), hold = (i: number) => { C[i] = w.second.rho * cpAt(T[i]) * dx[i]; }; // a metal whose heat capacity goes with the temperature: each slice has the value of its own temperature, and `took` counts its heat
  for (let i = 0; i < N; i++) set(i); if (line) for (let i = n1; i < N; i++) hold(i); let i0 = 0, t = 0, peak = w.start, when = 0, entered = 0, lost = 0, worn = 0, rest = Infinity, k = 0, top = -273; const e = typeof w.emissivity === 'number' ? () => w.emissivity as number : w.emissivity, seen: [number, number][] = []; for (let i = 2; i < N; i++) rest = Math.min(rest, C[i] / (G[i] + (G[i + 1] || 0))); // the longest step that the slices behind the first two can take
  while (t < last) {
    const h = w.film(t), hot = 1 / (1 / (h > 0 ? h : w.still) + half(i0)), a = T[N - 1] + 273, b = w.air + 273, back = 1 / (1 / (w.outside + e((top = Math.max(top, T[N - 1]))) * 5.67e-8 * (a * a + b * b) * (a + b)) + half(N - 1)), dt = Math.min(0.4 * rest, (0.4 * C[i0]) / (hot + G[i0 + 1]), (0.4 * C[i0 + 1]) / (G[i0 + 1] + G[i0 + 2]), last - t);
    Q[i0] = ((h > 0 ? w.flame : w.air) - T[i0]) * hot; for (let i = i0 + 1; i < N; i++) Q[i] = (T[i - 1] - T[i]) * G[i]; Q[N] = (T[N - 1] - w.air) * back; entered += Q[i0] * dt; lost += Q[N] * dt; for (let i = i0; i < N; i++) T[i] += ((Q[i] - Q[i + 1]) * dt) / C[i]; if (line) for (let i = n1; i < N; i++) { took[i] += (Q[i] - Q[i + 1]) * dt; hold(i); }
    if (h > 0 && i0 < n1 - 2) { const e = (w.wear(t) / 1000) * dt, face = T[i0] + Q[i0] * half(i0); worn += e * w.first.rho * w.first.cp * (face - w.start); T[i0] = (T[i0] * dx[i0] - face * e) / (dx[i0] - e); dx[i0] -= e; if (dx[i0] < (0.3 * w.t1) / 1000 / n1) { T[i0 + 1] = (T[i0] * dx[i0] + T[i0 + 1] * dx[i0 + 1]) / (dx[i0] + dx[i0 + 1]); dx[i0 + 1] += dx[i0]; i0++; } set(i0); set(i0 + 1); }
    t += dt; const v = T[n1 - 1] + ((T[n1] - T[n1 - 1]) * half(n1 - 1)) / (half(n1 - 1) + half(n1)); if (v > peak) { peak = v; when = t; } if (k++ % 20 === 0) seen.push([t, v]);
  }
  let stored = 0; for (let i = i0; i < N; i++) stored += line && i >= n1 ? took[i] : C[i] * (T[i] - w.start); return { peak, when, entered, stored, lost, worn, end(s) { let i = 0; while (i < seen.length - 1 && seen[i][0] < s) i++; return seen[i][1]; } };
}
