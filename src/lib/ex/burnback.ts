// Three ports burn back in the same case (motor/propellant-grain): a tube, a star, and a core with deep slots. The
// surface moves back at right angles to itself, so after a depth y it is the line at the distance y from the port
// outline: straight edges move parallel to themselves and the tips open into arcs. That line has a closed form, so this
// file draws it exactly. tests/ex-burnback.test.ts checks it against burnBack() of src/lib/grain.ts, which finds the
// same line for any port, in another way. Units: mm. Computed here, for illustration only.
import { ease, lerp, r2, seg, type State } from '../explainer.ts';

type P = [number, number];
export type BbPort =
  | { kind: 'circular'; d: number }
  | { kind: 'star'; points: number; tipD: number; valleyD: number }
  | { kind: 'slots'; slots: number; coreD: number; slotW: number; slotD: number };

export const BURNBACK = {
  ms: [4400, 5000, 5000, 4600],
  od: 150, length: 600, // the grain of the worked example of the page
  n: 0.35, // pressure exponent, the default of the simulator of the page
  ports: [
    { kind: 'circular', d: 80 },
    { kind: 'star', points: 7, tipD: 110, valleyD: 40 },
    { kind: 'slots', slots: 6, coreD: 40, slotW: 8, slotD: 140 },
  ] as BbPort[],
  cx: [146, 433, 720], cy: 157, k: 88 / 75, // the centres of the sections, and px per mm
  chart: { x0: -88, w: 200, y0: 300, y1: 410, yMax: 40, aMax: 0.5 }, // x0 from the centre of the section
  contour: 5, // mm between the contour lines
};
const B = BURNBACK, R = B.od / 2;

/** The burning edge of one half sector (from the axis of a tip to the axis of the next ridge), at the depth y. */
export function bbHalf(port: BbPort, y: number, m = 8): { pts: P[]; sector: number; reps: number } {
  const arc = (c: P, r: number, a0: number, a1: number): P[] => Array.from({ length: m + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / m;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  });
  if (port.kind === 'circular') return { pts: arc([0, 0], port.d / 2 + y, 0, Math.PI / 6), sector: Math.PI / 6, reps: 6 };
  const star = port.kind === 'star';
  const reps = star ? port.points : port.slots, S = Math.PI / reps;
  // the corner that opens into an arc, the straight edge from it (direction e) and the outward normal of that edge
  const rv = star ? port.valleyD / 2 : 0;
  const C: P = star ? [port.tipD / 2, 0] : [port.slotD / 2, port.slotW / 2];
  const V: P = star ? [rv * Math.cos(S), rv * Math.sin(S)] : [0, C[1]];
  const len = Math.hypot(V[0] - C[0], V[1] - C[1]), e: P = [(V[0] - C[0]) / len, (V[1] - C[1]) / len];
  const beta = Math.atan2(-e[0], e[1]); // the angle of the normal (e[1], -e[0])
  const pts: P[] = star ? [] : [[C[0] + y, 0]];
  const A: P = [C[0] + y * Math.cos(beta), C[1] + y * Math.sin(beta)];
  // the end of the edge on the axis of the ridge: cross(A + s·e, axis) = 0
  const cr = (p: P) => p[0] * Math.sin(S) - p[1] * Math.cos(S);
  const s = -cr(A) / cr(e);
  if (s <= 0) {
    // the straight edge is gone: only the arc is left, and it ends on the axis of the ridge
    pts.push(...arc(C, y, 0, S + Math.asin(Math.min(1, cr(C) / Math.max(y, 1e-9)))));
    return { pts, sector: S, reps };
  }
  pts.push(...arc(C, y, 0, beta));
  if (!star) {
    const rc = port.coreD / 2 + y, a1 = Math.asin(Math.min(1, A[1] / rc));
    if (a1 < S) return { pts: [...pts, ...arc([0, 0], rc, a1, S)], sector: S, reps };
  }
  pts.push([A[0] + s * e[0], A[1] + s * e[1]]);
  return { pts, sector: S, reps };
}

/** The length of the burning edge inside the case at the depth y, mm. */
export function bbEdge(port: BbPort, y: number) {
  const { pts, reps } = bbHalf(port, y, 96);
  let sum = 0;
  for (let i = 1; i < pts.length; i++) {
    const [p, q] = [pts[i - 1], pts[i]], d: P = [q[0] - p[0], q[1] - p[1]];
    const a = d[0] ** 2 + d[1] ** 2;
    if (a < 1e-18) continue;
    const b = p[0] * d[0] + p[1] * d[1], c = p[0] ** 2 + p[1] ** 2 - R * R, D = b * b - a * c;
    if (D <= 0) continue; // outside the case
    const t0 = Math.max(0, (-b - Math.sqrt(D)) / a), t1 = Math.min(1, (-b + Math.sqrt(D)) / a);
    if (t1 > t0) sum += (t1 - t0) * Math.sqrt(a);
  }
  return 2 * reps * sum;
}
/** The burning area at the depth y, m² (ends inhibited, as in the worked example). */
export const bbArea = (port: BbPort, y: number) => bbEdge(port, y) * B.length * 1e-6;

/** The depth at which the edge touches the case (web), and the depth at which all is burned. */
export const bbFacts = (port: BbPort) => {
  const T = (port.kind === 'circular' ? port.d : port.kind === 'star' ? port.tipD : port.slotD) / 2, web = R - T;
  // the last point to burn is on the case, on the axis of a ridge: its distance to the tip, or to the side of the slot
  const burnout = port.kind === 'circular' ? web
    : port.kind === 'star' ? Math.sqrt(R * R + T * T - 2 * R * T * Math.cos(Math.PI / port.points))
    : R * Math.sin(Math.PI / port.slots) - port.slotW / 2;
  return { web, burnout };
};
export const bbF = B.ports.map(bbFacts);
export const bbA0 = B.ports.map((p) => bbArea(p, 0));
/** The largest and the smallest area until the edge touches the case. */
export const bbSwing = (port: BbPort, web: number) => {
  const a = Array.from({ length: 201 }, (_, i) => bbArea(port, ((web - 1e-6) * i) / 200));
  return { max: Math.max(...a), min: Math.min(...a) };
};
/** Pressure goes as the area to the power 1/(1 − n). */
export const bbPressure = (ratio: number) => ratio ** (1 / (1 - B.n));

/** The path of the whole edge at the depth y, in the figure (closed; it can go outside the case, so clip it). */
export function bbPath(i: number, y: number, m = 8) {
  const { pts, sector, reps } = bbHalf(B.ports[i], y, m);
  const out: string[] = [];
  for (let q = 0; q < reps; q++) {
    const put = (p: P, mir: boolean) => {
      const x = p[0], v = mir ? -p[1] : p[1], a = 2 * sector * q - Math.PI / 2;
      out.push(`${r2(B.cx[i] + B.k * (x * Math.cos(a) - v * Math.sin(a)))},${r2(B.cy + B.k * (x * Math.sin(a) + v * Math.cos(a)))}`);
    };
    for (let j = pts.length - 1; j > 0; j--) put(pts[j], true);
    for (const p of pts.slice(0, -1)) put(p, false);
  }
  return `M${out.join('L')}Z`;
}

const C = B.chart;
export const bbX = (i: number, y: number) => B.cx[i] + C.x0 + (C.w * y) / C.yMax;
export const bbY = (a: number) => C.y1 - ((C.y1 - C.y0) * a) / C.aMax;
/** The curve of the area against the depth. */
export const bbCurve = (i: number) => {
  const { web, burnout } = bbF[i], N = 70;
  const ys = [...Array.from({ length: N }, (_, j) => (web * j) / N), web - 1e-6, ...(burnout > web + 1e-6 ? Array.from({ length: N }, (_, j) => web + ((burnout - web) * (j + 1)) / N) : [])];
  return `M${ys.map((y) => `${r2(bbX(i, y))},${r2(bbY(y >= burnout ? 0 : bbArea(B.ports[i], y)))}`).join('L')}L${r2(bbX(i, burnout))},${r2(bbY(0))}`;
};

/** The arrows: a start on the port outline, the normal there, and the depth at which that part of the edge is gone. */
export const bbRays = B.ports.map((port) => {
  const one: { p: P; a: number; end: number }[] = [];
  if (port.kind === 'circular') one.push({ p: [port.d / 2, 0], a: 0, end: R - port.d / 2 });
  else {
    const star = port.kind === 'star', S = Math.PI / (star ? port.points : port.slots);
    const tip = (star ? port.tipD : port.slotD) / 2;
    one.push({ p: [tip, 0], a: 0, end: R - tip });
    const h0 = bbHalf(port, 0), C0: P = star ? [tip, 0] : [tip, port.slotW / 2];
    const V0: P = star ? h0.pts[h0.pts.length - 1] : [0, C0[1]];
    const f = star ? 0.42 : 0.3;
    const p: P = [lerp(C0[0], V0[0], f), lerp(C0[1], V0[1], f)];
    const L = Math.hypot(V0[0] - C0[0], V0[1] - C0[1]);
    const a = Math.atan2(-(V0[0] - C0[0]) / L, (V0[1] - C0[1]) / L);
    // cross(p + t·(cos a, sin a), axis of the ridge) = 0
    const end = (p[0] * Math.sin(S) - p[1] * Math.cos(S)) / -(Math.cos(a) * Math.sin(S) - Math.sin(a) * Math.cos(S));
    one.push({ p, a, end }, { p: [p[0], -p[1]], a: -a, end });
  }
  const reps = port.kind === 'circular' ? 8 : port.kind === 'star' ? port.points : port.slots;
  return Array.from({ length: reps }, (_, q) => one.map((r) => {
    const t = (2 * Math.PI * q) / reps - Math.PI / 2;
    return { p: [r.p[0] * Math.cos(t) - r.p[1] * Math.sin(t), r.p[0] * Math.sin(t) + r.p[1] * Math.cos(t)] as P, a: r.a + t, end: r.end };
  })).flat();
});
function arrows(i: number, y: number) {
  let d = '';
  for (const r of bbRays[i]) {
    const L = Math.min(8.5, (r.end - y) * 0.62); // mm. The arrow gets shorter as its part of the edge disappears.
    if (L < 5.5) continue; // a shorter arrow is only a spot, and two of them touch at a ridge
    const ux = Math.cos(r.a), uy = Math.sin(r.a), X = (t: number, w: number) => `${r2(B.cx[i] + B.k * (r.p[0] + (y + t) * ux - w * uy))},${r2(B.cy + B.k * (r.p[1] + (y + t) * uy + w * ux))}`;
    const h = Math.min(3.4, L * 0.45), w = h * 0.55;
    d += `M${X(0.9, 0)}L${X(L, 0)}M${X(L - h, w)}L${X(L, 0)}L${X(L - h, -w)}`;
  }
  return d || 'M0,0';
}

const STAT = ['Tube: the edge only gets longer', 'Star: the tips add edge, the ridges lose it', 'Slots: the largest area comes first, then it falls', 'The last pieces burn in a slow tail-off'];

export function burnback(pr: number[]): State {
  const [u1 = 1, u2 = 1, u3 = 1, u4 = 1] = pr;
  const k = u4 > 0 ? 3 : u3 > 0 ? 2 : u2 > 0 ? 1 : 0;
  const run = (u: number) => { const x = seg(u, 0.08, 0.9); return x * 0.6 + ease(x) * 0.4; };
  const [f1, f2, f3] = bbF;
  const y1 = f1.burnout * run(u1);
  const y2 = u4 > 0 ? lerp(f2.web, f2.burnout, seg(u4, 0.1, 0.72)) : f2.web * run(u2);
  const y3 = f3.burnout * run(u3);
  const a = (i: number, y: number) => bbArea(B.ports[i], y);
  // a panel waits, then burns, then is empty
  const lit = [seg(u1, 0, 0.06), seg(u2, 0, 0.06), seg(u3, 0, 0.06)];
  const out = [seg(u1, 0.9, 1), seg(u4, 0.72, 0.82), seg(u3, 0.9, 1)];
  const move = [seg(u1, 0.02, 0.08) * (1 - seg(u1, 0.84, 0.9)), seg(u2, 0.02, 0.08) * (1 - seg(u2, 0.84, 0.92)), seg(u3, 0.02, 0.08) * (1 - seg(u3, 0.84, 0.9))];
  const panel = (i: number, y: number) => ({
    gas: { d: bbPath(i, y) },
    edge: { d: bbPath(i, y), opacity: r2((0.35 + 0.65 * lit[i]) * (1 - out[i])) },
    glow: { opacity: r2(lit[i] * (1 - out[i])) },
    arr: { d: arrows(i, y), opacity: r2(move[i]) },
    wipe: { width: r2(bbX(i, y) - bbX(i, 0) + 3 * out[i]) }, // the drop at the end shows when the panel is empty
    dot: { cx: r2(bbX(i, y)), cy: r2(bbY(y >= bbF[i].burnout - 1e-6 ? 0 : a(i, y))), opacity: r2(lit[i] * (1 - out[i])) },
  });
  const A = panel(0, y1), S = panel(1, y2), W = panel(2, y3);
  const r0 = (B.ports[0] as { d: number }).d / 2, x1 = (y1 + r0) / r0; // the area of a tube goes as its radius; the test checks it against bbArea()
  const pct = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v)}%`.replace('-', '−').replace(/^\+0%|^−0%/, '0%');
  const left = k === 3 ? bbTail(y2) : 1;
  return {
    stat: { text: STAT[k] },
    rd: {
      text: k === 0 ? `${y1.toFixed(0)} mm burned · area ×${x1.toFixed(2)}`
        : k === 1 ? `${y2.toFixed(0)} mm burned · area ${pct(100 * (a(1, Math.min(y2, f2.web - 1e-6)) / bbA0[1] - 1))}`
        : k === 2 ? (y3 >= f3.burnout - 1e-6 ? `all burned at ${y3.toFixed(1)} mm` : `${y3.toFixed(0)} mm burned · area ${pct(100 * (a(2, y3) / bbA0[2] - 1))}`)
        : left > 1e-6 ? `star slivers left: ${Math.round(100 * left)}% of the propellant` : `${Math.round(100 * bbSliver())}% of the star burned in the tail-off`,
    },
    gasa: A.gas, edgea: A.edge, glowa: A.glow, arra: A.arr, wipea: A.wipe, dota: A.dot,
    gasb: S.gas, edgeb: S.edge, glowb: S.glow, arrb: S.arr, wipeb: S.wipe, dotb: S.dot,
    gasc: W.gas, edgec: W.edge, glowc: W.glow, arrc: W.arr, wipec: W.wipe, dotc: W.dot,
    enda: { opacity: r2(seg(u1, 0.88, 1)) },
    endb: { opacity: r2(seg(u2, 0.88, 1)) },
    endc: { opacity: r2(seg(u3, 0.88, 1)) },
    sliv: { opacity: r2(seg(u4, 0, 0.1)) },
    tail: { opacity: r2(seg(u4, 0.72, 0.85)) },
  };
}
/** The part of the star propellant that is left at the depth y, from a table (the sum of the edge from the end). */
let tail: number[] | undefined;
export const bbTail = (y: number) => {
  const N = 120, { burnout } = bbF[1];
  if (!tail) {
    tail = new Array<number>(N + 1).fill(0);
    for (let i = N - 1; i >= 0; i--) tail[i] = tail[i + 1] + (bbEdge(B.ports[1], (burnout * (i + 0.5)) / N) * burnout) / N;
    const all = tail[0];
    tail = tail.map((v) => v / all);
  }
  const x = Math.min(N, Math.max(0, (y / burnout) * N)), i = Math.min(N - 1, Math.floor(x));
  return lerp(tail[i], tail[i + 1], x - i);
};
/** The part of the star propellant that is left when the flame touches the case. */
export const bbSliver = () => bbTail(bbF[1].web);
