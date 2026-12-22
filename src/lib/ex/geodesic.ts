// The boss opening sets the wind angle of a filament-wound case (motor/composite-cases): one band goes over the dome and
// turns at the boss, the pattern closes, a band at another angle does not get to the boss, and a larger opening gives a
// larger angle and less hoop fibre. The paths are true geodesics on the isotensoid dome of src/lib/composite.ts, in a
// parallel projection with the aft end turned to the viewer. Computed here, for illustration only.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';
import { angleAt, domeGeodesic, geodesicAngle, isotensoid, netting } from '../composite.ts';

type P = [number, number];
export const GEODESIC = {
  ms: [5000, 5000, 5000, 5000],
  R: 112, cy: 180, xc: 283, yaw: (32 * Math.PI) / 180, // px, and how far the aft end turns to the viewer
  LR: 2.497, // length of the cylinder ÷ R. With this length, the pattern for R/3 closes after 17 circuits.
  open: [1 / 3, 1 / 2], // r0/R before and after
  circuits: 17,
  cross: 0.66, // where the first band crosses the front of the cylinder, as a part of its length
  cut: 0.5, // the hoop layer is cut away from here on, as a part of the length
  neck: 3, // how far the boss stands out, px. Small, so that it does not hide the fibre that runs around it.
  chart: { x0: 628, x1: 812, y0: 64, y1: 186 },
  bar: { x0: 628, w: 184, y: [258, 292], h: 18, max: 1.5 },
};
const G = GEODESIC, { R, cy, xc, yaw } = G;
const L = G.LR * R, cs = Math.cos(yaw), sn = Math.sin(yaw);
/** The angle of the fibre on the cylinder for each opening, degrees. */
export const gdAngle = G.open.map((o) => geodesicAngle(1, o));
/** The fibre of the cylinder for each opening, in units of p·R/σ. */
export const gdNet = gdAngle.map((a) => netting(1, 1, a, 1));

/** A point of the case (x along the axis from the middle, radius r, azimuth φ from the top to the viewer), on the screen. */
export const gdXY = (x: number, r: number, phi: number): P => [xc + x * cs - r * Math.sin(phi) * sn, cy - r * Math.cos(phi)];
const fmt = (p: P) => `${r2(p[0])},${r2(p[1])}`;

/** dz/dρ of the isotensoid (positive), for the opening o. */
const slope = (rho: number, o: number) => {
  const k = 1 - o * o, D = rho * rho - o * o - rho ** 6 * k;
  return D > 1e-9 ? (rho ** 3 * Math.sqrt(k)) / Math.sqrt(D) : 1e5;
};
interface V { x: number; r: number; phi: number; front: boolean; s: number }
const once = <T>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };
/** The slope that decides if a point of the dome faces the viewer. The short neck at the boss is behind the shoulder. */
const facing = (rho: number, i: number) => slope(Math.max(rho, inflect()[i]), G.open[i]);
const inflect = once(() => G.open.map((o, i) => domes()[i].iso.profile.reduce((m, p) => (slope(p.rho, o) < slope(m, o) ? p.rho : m), 0.9)));
const domes = once(() => G.open.map((o) => ({ iso: isotensoid(o), geo: domeGeodesic(o, 40) })));

/** The path of `n` circuits on the case with the opening o. step: the azimuth between two circuits (none: the true one). */
function windPath(i: number, n: number, step?: number): V[] {
  const o = G.open[i], { iso, geo } = domes()[i], a = Math.asin(o), tan = Math.tan(a);
  const T = geo.turn + Math.acos(o / iso.rhoC); // to the opening: the last part is the flat seat of the boss
  const half = [...geo.pts.map((p) => ({ ...p, g: facing(p.rho, i) })), ...[0.35, 0.7, 1].map((u) => {
    const f = Math.acos(o / iso.rhoC) * u; // a straight line on the flat seat, to the point where it touches the opening
    return { rho: o / Math.cos(Math.acos(o / iso.rhoC) - f), z: iso.height, phi: geo.turn + f, g: facing(o, i) };
  })];
  const out: V[] = [];
  let phi = Math.PI / 2 - (G.cross * L * tan) / R, last: number[] | null = null, s = 0;
  const put = (x: number, r: number, ph: number, front: boolean) => {
    const q = [x, r * Math.cos(ph), r * Math.sin(ph)];
    if (last) s += Math.hypot(q[0] - last[0], q[1] - last[1], q[2] - last[2]);
    last = q;
    out.push({ x, r, phi: ph, front, s });
  };
  const run = (dir: number) => {
    const N = 20;
    for (let j = 0; j <= N; j++) { const ph = phi + (((L * tan) / R) * j) / N; put(dir * (-L / 2 + (L * j) / N), R, ph, Math.sin(ph) > 0); }
    phi += (L * tan) / R;
  };
  const dome = (dir: number, dwell = 0) => {
    const at = (p: { rho: number; z: number; phi: number; g: number }, ph: number) =>
      put(dir * (L / 2 + p.z * R), p.rho * R, ph, dir * sn + p.g * cs * Math.sin(ph) > 1e-9);
    for (const p of half) at(p, phi + p.phi);
    // the mandrel turns a little more while the eye waits: the fibre runs on around the boss
    for (let j = 1; j <= 6 && dwell > 0; j++) at(half[half.length - 1], phi + T + (dwell * j) / 6);
    for (const p of half.slice(0, -1).reverse()) at(p, phi + dwell + 2 * T - p.phi);
    phi += dwell + 2 * T;
  };
  for (let c = 0; c < n; c++) {
    const turn = (2 * L * tan) / R + 4 * T, full = 2 * Math.PI;
    run(1); dome(1); run(-1); dome(-1, step === undefined ? 0 : (((step - turn) % full) + full) % full);
  }
  run(1);
  return out;
}
/** The path as text that can be cut at any length: the front of the case, and the parts behind it. */
function cuttable(v: V[]) {
  const mk = (want: boolean) => {
    let d = '', on = false;
    const cut = v.map((p, j) => {
      const see = v[Math.max(0, j - 1)].front === want || p.front === want; // an edge point belongs to both
      if (p.front === want || (see && on)) d += `${on ? 'L' : 'M'}${fmt(gdXY(p.x, p.r, p.phi))}`;
      on = p.front === want;
      return d.length;
    });
    return { d, cut };
  };
  return { v, front: mk(true), back: mk(false), total: v[v.length - 1].s };
}
/** The point on the path at the length s, and the path up to it. */
function upTo(c: ReturnType<typeof cuttable>, s: number) {
  let lo = 0, hi = c.v.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c.v[m].s <= s) lo = m; else hi = m; }
  const a = c.v[lo], b = c.v[hi], u = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s || 1)));
  const x = lerp(a.x, b.x, u), r = lerp(a.r, b.r, u), xy = gdXY(x, r, lerp(a.phi, b.phi, u));
  const end = (q: { d: string; cut: number[] }, is: boolean) => (q.d.slice(0, q.cut[u >= 1 ? hi : lo]) + (is && a.front === b.front && u < 1 && q.cut[lo] ? `L${fmt(xy)}` : '')) || 'M0,0';
  return { front: end(c.front, a.front), back: end(c.back, !a.front), xy, r: r / R, seen: a.front };
}
const wound = once(() => cuttable(windPath(0, G.circuits)));
const wound2 = once(() => cuttable(windPath(1, G.circuits, (2 * Math.PI) / G.circuits)));
/** The lengths where the first band touches the aft boss, and where step 1 ends: back at the forward end of the cylinder. */
const firstLeg = once(() => {
  const v = wound().v, turn = v.findIndex((p) => p.r <= G.open[0] * R + 1e-6);
  let end = turn;
  while (v[end].x > -L / 2 + 1e-6) end++;
  return { turn: v[turn].s, end: v[end].s };
});

/** The dome profile between the two openings (w: 0 to 1). */
const profile = (w: number) => {
  const [a, b] = domes().map((d) => d.iso.profile);
  return a.map((p, i) => ({ rho: lerp(p.rho, b[i].rho, w), z: lerp(p.z, b[i].z, w) }));
};
/** The outline of the case: the convex hull of its projected circles. */
function hull(w: number) {
  const pr = profile(w).filter((_, i) => i % 2 === 0), pts: P[] = [];
  for (const dir of [-1, 1]) for (const p of pr) for (let j = 0; j <= 72; j++) {
    const f = (j / 72) * 2 * Math.PI; // 5° steps: a coarser outline shows its corners
    if (Math.cos(f) >= -1e-9) pts.push(gdXY(dir * (L / 2 + p.z * R), p.rho * R, f)); // the upper half. The lower one is its mirror.
  }
  pts.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const up: P[] = [];
  for (const p of pts) {
    while (up.length > 1) {
      const [a, b] = [up[up.length - 2], up[up.length - 1]];
      if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) up.pop(); else break;
    }
    up.push(p);
  }
  return `M${up.map(fmt).join('L')}L${up.slice().reverse().map((p) => fmt([p[0], 2 * cy - p[1]])).join('L')}Z`;
}
const hulls = once(() => [hull(0), hull(1)]);

/** An ellipse: the circle with radius r at x along the axis, on the screen. */
export const gdRing = (x: number, r: number) => {
  const [a, b] = [xc + x * cs, r * sn];
  return `M${r2(a)},${r2(cy - r)}A${r2(b)},${r2(r)} 0 1 1 ${r2(a)},${r2(cy + r)}A${r2(b)},${r2(r)} 0 1 1 ${r2(a)},${r2(cy - r)}Z`;
};
/** A round bar along the axis from xa to xb, with radius r: its side and its aft face. */
export const gdBar = (xa: number, xb: number, r: number) => {
  const a = xc + xa * cs, b = xc + xb * cs;
  return `M${r2(a)},${r2(cy - r)}L${r2(b)},${r2(cy - r)}A${r2(r * sn)},${r2(r)} 0 0 1 ${r2(b)},${r2(cy + r)}L${r2(a)},${r2(cy + r)}A${r2(r * sn)},${r2(r)} 0 0 1 ${r2(a)},${r2(cy - r)}Z`;
};
/** Half the length of the case, px along the axis. */
export const gdEnd = (w: number) => L / 2 + lerp(domes()[0].iso.height, domes()[1].iso.height, w) * R;

/**
 * A band that leaves the cylinder at the angle asin(c0) on the dome for R/3, and turns at the radius ratio tau. With
 * tau = c0, r·sin α stays constant: this is the geodesic. With tau < c0, someone pushes the band nearer to the boss.
 */
export function gdBand(tau: number, c0 = G.open[1], n = 60) {
  const o = G.open[0], { iso } = domes()[0], c = (r: number) => c0 - (c0 - tau) * ((1 - r) / (1 - tau));
  const at = (t: number) => tau + ((1 - tau) * (1 + Math.cos(t))) / 2; // 1 at t = 0, tau at t = π
  const zAt = (r: number) => {
    const pr = iso.profile, j = pr.findIndex((p) => p.rho <= r);
    return j < 0 ? iso.height : j === 0 ? 0 : lerp(pr[j - 1].z, pr[j].z, (pr[j - 1].rho - r) / (pr[j - 1].rho - pr[j].rho || 1));
  };
  const half: { rho: number; z: number; phi: number; g: number }[] = [{ rho: 1, z: 0, phi: 0, g: 1e5 }];
  let phi = 0;
  const M = 6;
  for (let j = 1; j <= n; j++) {
    for (let q = 0; q < M; q++) {
      const t = ((j - 1 + (q + 0.5) / M) / n) * Math.PI, r = at(t), g = r > iso.rhoC ? Math.min(slope(r, o), 60) : 0, k = c(r);
      phi += ((k * Math.sqrt(1 + g * g)) / (r * Math.sqrt(Math.max(1e-9, r * r - k * k)))) * ((1 - tau) / 2) * Math.sin(t) * (Math.PI / n / M);
    }
    const r = at((j / n) * Math.PI);
    half.push({ rho: r, z: zAt(r), phi, g: facing(r, 0) });
  }
  return { half, turn: phi };
}
/** The visible part of that band on the case: along the cylinder, around, and back behind the case. */
function bandPath(tau: number) {
  const tan = Math.tan(Math.asin(G.open[1])), { half, turn } = gdBand(tau);
  const phi = Math.PI / 2 - (G.cross * L * tan) / R, end = phi + (L * tan) / R;
  const pts: { p: P; f: boolean }[] = [];
  for (let j = 0; j <= 20; j++) { const f = phi + (((L * tan) / R) * j) / 20; pts.push({ p: gdXY(-L / 2 + (L * j) / 20, R, f), f: Math.sin(f) > 0 }); }
  const see = (g: number, f: number) => sn + g * cs * Math.sin(f) > 0;
  for (const h of half) pts.push({ p: gdXY(L / 2 + h.z * R, h.rho * R, end + h.phi), f: see(h.g, end + h.phi) });
  for (const h of half.slice(0, -1).reverse()) pts.push({ p: gdXY(L / 2 + h.z * R, h.rho * R, end + 2 * turn - h.phi), f: see(h.g, end + 2 * turn - h.phi) });
  let d = '', on = false;
  for (const q of pts) { if (q.f) d += `${on ? 'L' : 'M'}${fmt(q.p)}`; on = q.f; }
  return d;
}
const bandEnds = once(() => [bandPath(G.open[0]), bandPath(G.open[1])]);
/** The ring that a 30° winding leaves bare: from the turning radius to the boss, on the dome for R/3. */
export const gdBare = () => {
  const { iso } = domes()[0], pr = iso.profile, j = pr.findIndex((p) => p.rho <= G.open[1]);
  return `${gdRing(L / 2 + pr[j].z * R, G.open[1] * R)}${gdRing(L / 2 + iso.height * R, iso.rhoC * R)}`;
};

/** The hoop layer from the forward tangent line, n turns wide: the visible half of each turn, and the region they cover. */
const PITCH = 6.4;
export const gdTurns = Math.floor((G.cut * L) / PITCH);
const hoop = (x: number, flip = false) => {
  const a = xc + x * cs;
  return flip ? `L${r2(a)},${r2(cy + R)}A${r2(R * sn)},${R} 0 0 1 ${r2(a)},${r2(cy - R)}Z` : `M${r2(a)},${r2(cy - R)}A${r2(R * sn)},${R} 0 0 0 ${r2(a)},${r2(cy + R)}`;
};
const hoops = once(() => Array.from({ length: gdTurns }, (_, j) => hoop(-L / 2 + PITCH * (j + 0.5))));
const hoopBack = (n: number) => `${hoop(-L / 2)}${hoop(-L / 2 + PITCH * n, true)}`;
export const gdHoopEnd = xc + (-L / 2 + PITCH * gdTurns) * cs;

/** Where the angle is drawn: the first band crosses the front of the cylinder here, and the axis is level. */
export const gdMark = gdXY((G.cross - 0.5) * L, R, Math.PI / 2);
const angleMark = (deg: number) => {
  const a = (deg * Math.PI) / 180, t = Math.atan2(Math.sin(a), Math.cos(a) * cs); // the angle on the screen
  const [x, y] = gdMark, q = 58;
  // the point of the fibre at about the length s from the mark: the red line lies on the fibre, which curves around the case
  const on = (s: number) => { const u = (s * Math.cos(t)) / cs; return gdXY((G.cross - 0.5) * L + u, R, Math.PI / 2 + (u * Math.tan(a)) / R); };
  const e = on(q), f = Math.atan2(e[1] - y, e[0] - x);
  return { arc: `M${r2(x + q)},${r2(y)}A${q},${q} 0 0 1 ${r2(x + q * Math.cos(f))},${r2(y + q * Math.sin(f))}`, line: `M${Array.from({ length: 9 }, (_, i) => fmt(on((66 * i) / 8))).join('L')}`, t };
};

const { chart: C, bar: Q } = G;
export const gdX = (rho: number) => C.x0 + (C.x1 - C.x0) * rho;
export const gdY = (deg: number) => C.y1 - ((C.y1 - C.y0) * deg) / 90;
/** The curve of the fibre angle against r/R, from the cylinder to the opening. */
export const gdCurve = (o: number) => `M${Array.from({ length: 61 }, (_, i) => {
  const r = o + (1 - o) * (1 - i / 60) ** 2; // close steps near the opening, where the curve is steep
  return `${r2(gdX(r))},${r2(gdY(angleAt(r, o)))}`;
}).join('L')}`;

const STAT = ['The fibre turns where its angle gets to 90°', 'Circuit after circuit, the pattern closes', 'At 30°, the fibre does not get to this boss', 'A larger opening: more helical, less hoop'];

export function geodesic(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  const W = wound(), W2 = wound2(), { turn, end: s1 } = firstLeg();
  const go = seg(u1, 0.05, 0.95), s = k === 0 ? s1 * (go * 0.55 + ease(go) * 0.45) : lerp(s1, W.total, seg(u2, 0, 0.92) ** 1.7);
  const one = upTo(W, s);
  const ask = seg(u3, 0.02, 0.14); // the first pattern goes pale
  const slide = ease(seg(u3, 0.42, 0.68));
  const [forced, free] = bandEnds();
  const w = ease(seg(u4, 0.08, 0.34)), gone = 1 - seg(u4, 0, 0.08);
  const two = upTo(W2, W2.total * seg(u4, 0.34, 0.6));
  const nh = gdTurns * seg(u4, 0.6, 0.82), H = hoops();
  const e = gdEnd(w), r0 = lerp(G.open[0], G.open[1], w) * R, xb = e + G.neck;
  const lb: P = [xc + xb * cs + 0.4 * r0 * sn, cy + 0.74 * r0]; // the label ends on the face of the boss, below the bore
  const alpha = k < 2 ? gdAngle[0] : gdAngle[1];
  const M = angleMark(alpha);
  const show30 = seg(u3, 0.14, 0.22);
  const markOn = k === 0 ? seg(u1, 0.3, 0.38) : k === 2 ? (u3 < 0.14 ? 1 - ask : show30) : k === 3 ? Math.max(gone, seg(u4, 0.5, 0.6)) : 1;
  const old = k < 2 || u3 < 0.14, mk = old ? angleMark(gdAngle[0]) : M;
  const chA = angleAt(Math.max(one.r, G.open[0]), G.open[0]);
  const rMin = s < turn ? one.r : G.open[0]; // the curve is drawn as far as the band has been
  const b = seg(u4, 0.62, 0.92), rho0 = r0 / R, yR = cy - r0;
  const w30 = seg(u3, 0.14, 0.4); // the band is laid
  const wide = (q: number) => r2((Q.w * q) / Q.max);
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k === 0 ? `r = ${one.r.toFixed(2)} R · angle ${chA.toFixed(1)}°`
        : k === 1 ? `${Math.min(G.circuits, Math.floor((s / W.total) * (G.circuits + 0.2) + 1e-6))} circuits at ±${gdAngle[0].toFixed(1)}°`
        : k === 2 ? (slide > 0 ? `it turns at ${lerp(G.open[0], G.open[1], slide).toFixed(2)} R, the boss is at ${G.open[0].toFixed(2)} R` : `pushed to the boss at ${G.open[0].toFixed(2)} R`)
        : `r₀ = ${rho0.toFixed(2)} R · angle ${geodesicAngle(1, rho0).toFixed(1)}°`,
    },
    body: { d: w <= 0 ? hulls()[0] : w >= 1 ? hulls()[1] : hull(w) },
    shade: { d: w <= 0 ? hulls()[0] : w >= 1 ? hulls()[1] : hull(w) },
    rim: { d: w <= 0 ? hulls()[0] : w >= 1 ? hulls()[1] : hull(w) },
    fboss: { d: gdBar(-e - G.neck, -e + 30, r0 * 0.97) },
    back: { d: one.back, opacity: k === 0 ? 0.55 : r2(0.55 * (1 - seg(u2, 0, 0.12))) },
    front: { d: one.front, opacity: k < 2 ? 1 : r2(lerp(1, 0.22, ask) * gone) },
    head: { cx: r2(one.xy[0]), cy: r2(one.xy[1]), opacity: k === 0 ? r2(seg(u1, 0, 0.04) * (one.seen ? 1 : 0.45)) : r2((one.seen ? 1 : 0.45) * (1 - seg(u2, 0, 0.08))) },
    bare: { opacity: r2(seg(u3, 0.72, 0.84) * gone) },
    ghost: { opacity: r2(slide > 0 ? 0.55 * seg(slide, 0, 0.2) * gone : 0) },
    band: { d: slide <= 0 ? forced : slide >= 1 ? free : bandPath(lerp(G.open[0], G.open[1], slide)), opacity: r2(gone * seg(w30, 0, 0.1)) },
    lay: { width: r2(20 + 480 * w30) },
    wind: { d: two.front, opacity: r2(seg(u4, 0.34, 0.36)) },
    hoopb: { d: hoopBack(Math.max(0.01, nh)), opacity: r2(seg(nh, 0, 1)) },
    hoops: { d: H.slice(0, Math.max(1, Math.ceil(nh))).join(''), opacity: r2(seg(nh, 0, 1)) },
    boss: { d: gdBar(e - 4, xb, r0 * 0.97) },
    face: { d: gdRing(xb, r0 * 0.97) },
    bore: { d: gdRing(xb, r0 * 0.72) },
    blab: { d: `M508,282L${fmt(lb)}` },
    bdot: { cx: r2(lb[0]), cy: r2(lb[1]) },
    r0e: { d: `M${r2(xc + xb * cs + 4)},${r2(yR)}H547` },
    r0d: { y2: r2(yR) },
    r0t: { y: r2(cy - r0 / 2 + 4.5) },
    ang: { d: mk.line, opacity: r2(markOn) },
    arc: { d: mk.arc, opacity: r2(markOn) },
    angt: { text: `${(old ? gdAngle[0] : alpha).toFixed(old ? 1 : 0)}°`, y: r2(cy + 74 * Math.tan(mk.t) * 0.5 + 5), opacity: r2(markOn) },
    lhel: { opacity: r2(Math.min(1, seg(u2, 0.6, 0.8)) * (k < 2 ? 1 : k === 2 ? 1 - ask : seg(u4, 0.5, 0.62))) },
    lbare: { opacity: r2(seg(u3, 0.76, 0.9) * gone) },
    lhoop: { opacity: r2(seg(u4, 0.74, 0.86)) },
    wipe: { x: r2(gdX(rMin) - 1.5), width: r2(gdX(1) + 3.5 - gdX(rMin)) },
    dot: { cx: r2(gdX(one.r)), cy: r2(gdY(chA)), opacity: k === 0 ? 1 : r2(1 - seg(u2, 0, 0.08)) },
    curve2: { opacity: r2(seg(u3, 0.72, 0.86)) },
    hel1: { width: wide(gdNet[0].helical * seg(b, 0, 0.3)) },
    hel2: { width: wide(gdNet[1].helical * seg(b, 0, 0.3)) },
    hop1: { x: r2(Q.x0 + wide(gdNet[0].helical * seg(b, 0, 0.3))), width: wide(gdNet[0].hoop * seg(b, 0.3, 0.85)) },
    hop2: { x: r2(Q.x0 + wide(gdNet[1].helical * seg(b, 0, 0.3))), width: wide(gdNet[1].hoop * seg(b, 0.3, 0.85)) },
    bval: { opacity: r2(seg(b, 0.85, 1)) },
  };
}
/** The band that is pushed to the boss, as a ghost. */
export const gdForced = () => bandEnds()[0];
/** The full paths, for the test. */
export const gdWound = () => [wound(), wound2()];
export const gdSlope = slope;
