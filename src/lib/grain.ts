// Propellant grain: burn-back geometry, 0-D ballistics over the burn, and
// closed-form structural screening for a case-bonded cylindrical grain.
// Units: mm, MPa, s, N unless stated. Shown and derived on /motor/propellant-grain/.

import { equilibriumPressure } from './ballistics.ts';

// ---------------------------------------------------------------------------
// Port cross-sections
// ---------------------------------------------------------------------------

export type Port =
  | { kind: 'circular'; d: number }
  | { kind: 'star'; points: number; tipD: number; valleyD: number; open?: number; fillet?: number } // open: share of the pitch that the round end of a point takes, 0 is a sharp point. fillet: its corner radius, mm
  | { kind: 'slots'; slots: number; coreD: number; slotW: number; slotD: number }
  | { kind: 'rod'; boreD: number; rodD: number } // a round bore with a rod of propellant that stands free in its middle
  | { kind: 'sticks'; sticks: number; stickD: number; stickBore: number } // loose tubes side by side, burning inside and outside: how many, their outside diameter and their bore
  | { kind: 'drawn'; arms: number; pts: [share: number, radius: number][]; round?: number; curve?: boolean } // drawn by hand: `arms` equal parts, two or more, each its own mirror image. pts: the corners of half a part, in order. share: of the angle of that half, 0 to 1. radius: mm. round: radius of the corners that reach outward, mm. curve: a smooth line through the points
  | { kind: 'end' }; // end burner: no port, burns from one face

export interface GrainGeometry {
  od: number; // grain outer diameter (bonded to case)
  length: number; // length of one segment
  segments: number;
  burningEnds: 0 | 1 | 2; // per segment
  port: Port;
}

/** Where the loose tubes of a bundle stand, mm from the axis: up to six on one ring, and a seventh in the middle. In a case of radius R the ring lies in the middle of the room that it has, so the gas finds a way on both sides. */
export function sticksAt(port: Extract<Port, { kind: 'sticks' }>, R = 0): [number, number][] {
  const n = port.sticks === 7 ? 6 : port.sticks, r = port.stickD / 2, least = n > 1 ? Math.max(r / Math.sin(Math.PI / n), port.sticks === 7 ? 2 * r : 0) : 0, ring = n > 1 ? least + Math.max(0, R - r - least) / 2 : 0;
  return [...(port.sticks === 7 ? [[0, 0] as [number, number]] : []), ...Array.from({ length: n }, (_, i): [number, number] => { const a = (2 * Math.PI * i) / n; return [ring * Math.cos(a), ring * Math.sin(a)]; })];
}
/** The widest tubes of a bundle that find room side by side in a case of radius R, mm. */
export const stickRoom = (sticks: number, R: number) => { const n = sticks === 7 ? 6 : sticks; return n < 2 ? 2 * R : (2 * R) / (1 + Math.max(1 / Math.sin(Math.PI / n), sticks === 7 ? 2 : 0)); };
/** Propellant that stands free in the gas: its burning perimeter and its area after a web y, and the web that it has. */
export function freeAt(port: Port, y: number): { perimeter: number; area: number; web: number } {
  if (port.kind === 'rod') { const r = Math.max(0, port.rodD / 2 - y); return { perimeter: 2 * Math.PI * r, area: Math.PI * r * r, web: port.rodD / 2 }; }
  if (port.kind === 'sticks') { const o = port.stickD / 2 - y, b = port.stickBore / 2 + y, web = (port.stickD - port.stickBore) / 4; return o > b ? { perimeter: 2 * Math.PI * port.sticks * (o + b), area: Math.PI * port.sticks * (o * o - b * b), web } : { perimeter: 0, area: 0, web }; }
  return { perimeter: 0, area: 0, web: 0 };
}

/** The corners of a drawn port in one half sector, [x, y], from the axis of an arm to the axis of the gap beside it. */
export function drawnCorners(port: Extract<Port, { kind: 'drawn' }>): [number, number][] {
  const S = Math.PI / port.arms, P = port.pts, at = (u: number, r: number): [number, number] => [r * Math.cos(u * S), r * Math.sin(u * S)]; if (!port.curve || P.length < 2) return P.map(([u, r]) => at(u, r));
  // a smooth line that never swings past its points: cubics with the slopes of Fritsch and Carlson, and level at both axes, where the mirror image goes on. It is drawn in short pieces, shorter at the points, where it turns the most
  const h = P.slice(1).map((p, i) => p[0] - P[i][0]), s = P.slice(1).map((p, i) => (p[1] - P[i][1]) / h[i]), m = P.map((_, i) => (!i || i === P.length - 1 || s[i - 1] * s[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / s[i - 1] + (h[i] + 2 * h[i - 1]) / s[i])));
  return P.flatMap(([u, r], i) => { if (i === P.length - 1) return [at(u, r)]; const n = Math.max(5, Math.min(14, Math.ceil(30 * h[i]))); return Array.from({ length: n }, (_, k) => { const t = 0.5 * (k / n) + 0.25 * (1 - Math.cos((Math.PI * k) / n)), a = t * t; return at(u + t * h[i], r + t * h[i] * m[i] + a * (3 * (P[i + 1][1] - r) - h[i] * (2 * m[i] + m[i + 1])) + a * t * (h[i] * (m[i] + m[i + 1]) - 2 * (P[i + 1][1] - r))); }); });
}

/** True if (x, y) lies inside the initial port (gas) region. */
export function inPort(port: Port, x: number, y: number): boolean {
  const r = Math.hypot(x, y);
  switch (port.kind) {
    case 'circular':
      return r <= port.d / 2;
    case 'star': {
      // Straight-sided star: tips at tipD/2, valleys at valleyD/2, alternating.
      const n = port.points;
      const seg = Math.PI / n; // angle from tip to valley
      let th = Math.atan2(y, x);
      th = ((th % (2 * seg)) + 2 * seg) % (2 * seg); // 0 = tip, seg = valley, 2seg = tip
      const phi = th <= seg ? th : 2 * seg - th; // angle from nearest tip, 0..seg
      const rt = port.tipD / 2, rv = port.valleyD / 2;
      // Polar line through tip (rt, 0) and valley (rv·cos seg, rv·sin seg).
      const x1 = rt, y1 = 0, x2 = rv * Math.cos(seg), y2 = rv * Math.sin(seg);
      const px = r * Math.cos(phi), py = r * Math.sin(phi);
      // Point is inside if it is on the origin side of the tip–valley edge.
      const cross = (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1);
      return cross >= 0;
    }
    case 'slots': {
      if (r <= port.coreD / 2) return true;
      const n = port.slots;
      for (let k = 0; k < n; k++) {
        const a = (2 * Math.PI * k) / n;
        const u = x * Math.cos(a) + y * Math.sin(a); // along the slot
        const v = -x * Math.sin(a) + y * Math.cos(a); // across the slot
        if (u >= 0 && u <= port.slotD / 2 && Math.abs(v) <= port.slotW / 2) return true;
      }
      return false;
    }
    case 'rod':
      return r <= port.boreD / 2 && r >= port.rodD / 2;
    case 'sticks':
      return !sticksAt(port).some(([u, v]) => { const q = Math.hypot(x - u, y - v); return q < port.stickD / 2 && q > port.stickBore / 2; });
    case 'drawn':
      return webTo(port)(x, y) === 0;
    case 'end':
      return false;
  }
}

/** Points along the true port outline, spaced at most `ds` apart. */
export function portOutline(port: Port, ds: number): [number, number][] {
  const pts: [number, number][] = [];
  const line = (x1: number, y1: number, x2: number, y2: number, keep: (x: number, y: number) => boolean = () => true) => {
    const k = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / ds));
    for (let i = 0; i < k; i++) {
      const x = x1 + ((x2 - x1) * i) / k, y = y1 + ((y2 - y1) * i) / k;
      if (keep(x, y)) pts.push([x, y]);
    }
  };
  const circle = (r: number, keep: (x: number, y: number) => boolean = () => true) => {
    const k = Math.max(16, Math.ceil((2 * Math.PI * r) / ds));
    for (let i = 0; i < k; i++) {
      const a = (2 * Math.PI * i) / k, x = r * Math.cos(a), y = r * Math.sin(a);
      if (keep(x, y)) pts.push([x, y]);
    }
  };
  switch (port.kind) {
    case 'circular':
      circle(port.d / 2);
      break;
    case 'star': {
      const n = port.points, seg = Math.PI / n;
      for (let k = 0; k < 2 * n; k++) {
        const r1 = k % 2 ? port.valleyD / 2 : port.tipD / 2, r2 = k % 2 ? port.tipD / 2 : port.valleyD / 2;
        line(r1 * Math.cos(k * seg), r1 * Math.sin(k * seg), r2 * Math.cos((k + 1) * seg), r2 * Math.sin((k + 1) * seg));
      }
      break;
    }
    case 'slots': {
      const rc = port.coreD / 2, L = port.slotD / 2, w = port.slotW / 2, n = port.slots;
      const inSlot = (x: number, y: number, skip: number) => {
        for (let k = 0; k < n; k++) {
          if (k === skip) continue;
          const a = (2 * Math.PI * k) / n;
          const u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a);
          if (u > 0 && u < L && Math.abs(v) < w) return true;
        }
        return false;
      };
      circle(rc, (x, y) => !inSlot(x, y, -1));
      for (let k = 0; k < n; k++) {
        const a = (2 * Math.PI * k) / n, c = Math.cos(a), s = Math.sin(a);
        const P = (u: number, v: number): [number, number] => [u * c - v * s, u * s + v * c];
        const keep = (x: number, y: number) => Math.hypot(x, y) > rc && !inSlot(x, y, k);
        line(...P(0, -w), ...P(L, -w), keep); // each line leaves out its last point, so go round: then both corners are in
        line(...P(L, -w), ...P(L, w), keep);
        line(...P(L, w), ...P(0, w), keep);
      }
      break;
    }
    case 'rod':
      circle(port.boreD / 2); circle(port.rodD / 2);
      break;
    case 'sticks':
      for (const [u, v] of sticksAt(port)) for (const r of [port.stickD / 2, port.stickBore / 2]) { const from = pts.length; circle(r); for (let i = from; i < pts.length; i++) pts[i] = [pts[i][0] + u, pts[i][1] + v]; }
      break;
    case 'drawn': {
      const { S, circles, edges } = halfSector(port), half: [number, number][] = []; // arcs and edges in the order of the angle
      for (const [x1, y1, x2, y2] of edges) { const k = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / ds)); for (let i = 0; i <= k; i++) half.push([x1 + ((x2 - x1) * i) / k, y1 + ((y2 - y1) * i) / k]); }
      for (const [cx, cy, r, a0, a1] of circles) if (r > 0) { const k = Math.max(2, Math.ceil((2 * Math.PI * r) / ds)); for (let i = 0; i < k; i++) { const a = (2 * Math.PI * i) / k, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a), t = Math.atan2(y, x); if (t >= 0 && t <= S && (a1 === undefined || (t >= a0 && t <= a1)) && frontRadii(port, 0, [t])[0] <= Math.hypot(x, y) + 1e-6) half.push([x, y]); } }
      half.sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]));
      for (let k = 0; k < port.arms; k++) { const c = Math.cos(2 * S * k), s = Math.sin(2 * S * k); for (const [x, y] of half) pts.push([x * c - y * s, x * s + y * c]); for (let i = half.length - 2; i > 0; i--) { const [x, y] = half[i], c2 = Math.cos(2 * S * (k + 1)), s2 = Math.sin(2 * S * (k + 1)); pts.push([x * c2 + y * s2, x * s2 - y * c2]); } }
      break;
    }
    case 'end':
      break;
  }
  return pts;
}

// ---------------------------------------------------------------------------
// Burn-back: the burning surface moves normal to itself at uniform speed, so
// the surface after burning a distance y is the set of points at distance y
// from the initial port (Huygens / "grass fire").
//
// Method: the front has a closed form. A corner of the port opens into a circle
// of radius y, a straight edge moves parallel to itself, and a round part grows
// by y. Seen from the axis, the front is the outermost of these in each
// direction, cut at the case. That holds for any gap between tips or slots,
// because each of these ports is seen whole from the axis (star-shaped), and so
// is its front. The perimeter and the port area are then sums of arcs and
// straight lines: no grid, no noise, and the corner in the curve where the flame
// first touches the case stays sharp.
//
// The port is its own mirror image about the axis of every tip and every ridge.
// So the part of the port that is nearest to a point lies in the same half
// sector, from the axis of a tip to the axis of the ridge beside it, and one
// half sector is enough.
// ---------------------------------------------------------------------------

/** The port as cast, in one half sector: the angle of the sector, circles [x, y, radius] (radius 0 at a corner), and straight edges [x1, y1, x2, y2] that run anticlockwise. */
export function halfSector(port: Port): { S: number; circles: number[][]; edges: number[][] } {
  if (port.kind === 'circular') return { S: Math.PI, circles: [[0, 0, port.d / 2]], edges: [] };
  if (port.kind === 'star') {
    const S = Math.PI / port.points, T = port.tipD / 2, x = (port.valleyD / 2) * Math.cos(S), y = (port.valleyD / 2) * Math.sin(S), f = port.fillet ?? 0, A = (port.open ?? 0) * S;
    if (!f && !A) return { S, circles: [[T, 0, 0], [x, y, 0]], edges: [[T, 0, x, y]] };
    // a wide point: an arc about the axis up to the angle A, a round corner, and a straight flank that touches it and runs to the ridge
    const cx = (T - f) * Math.cos(A), cy = (T - f) * Math.sin(A), l = Math.hypot(x - cx, y - cy), k = Math.min(1, f / l), h = Math.sqrt(1 - k * k), ux = (x - cx) / l, uy = (y - cy) / l, nx = ux * k + uy * h, ny = uy * k - ux * h;
    return { S, circles: [...(A ? [[0, 0, T, 0, A]] : []), [cx, cy, f], [x, y, 0]], edges: [[cx + f * nx, cy + f * ny, x, y]] };
  }
  if (port.kind === 'slots') {
    const S = Math.PI / port.slots, L = port.slotD / 2, w = port.slotW / 2, wide = Math.atan2(w, L);
    // the corners of a slot that is wider than its sector stand between the slots beside it, so those count too
    const K = wide <= S ? 0 : Math.ceil(wide / (2 * S) + 0.5), circles = [[0, 0, port.coreD / 2]], edges: number[][] = [];
    for (let k = -K; k <= K; k++) {
      const c = Math.cos(2 * S * k), s = Math.sin(2 * S * k), P = (u: number, v: number) => [u * c - v * s, u * s + v * c];
      circles.push([...P(L, -w), 0], [...P(L, w), 0]);
      edges.push([...P(0, -w), ...P(L, -w)], [...P(L, -w), ...P(L, w)], [...P(L, w), ...P(0, w)]);
    }
    return { S, circles, edges };
  }
  if (port.kind === 'rod') return { S: Math.PI, circles: [[0, 0, port.boreD / 2]], edges: [] }; // of the tube around it. The rod is propellant that stands free: freeAt
  if (port.kind === 'sticks') return { S: Math.PI, circles: [[0, 0, OPEN]], edges: [] }; // nothing is at the case: gas all the way, but for the tubes (freeAt)
  if (port.kind === 'drawn') {
    const had = halves.get(port); if (had) return had;
    const S = Math.PI / port.arms, P = drawnCorners(port), n = P.length, f = port.curve ? 0 : (port.round ?? 0), mirror = ([x, y]: number[], a: number) => [x * Math.cos(2 * a) + y * Math.sin(2 * a), x * Math.sin(2 * a) - y * Math.cos(2 * a)];
    // Each corner with the ones beside it; past an axis that is the mirror image. A corner that reaches outward can be rounded: `cut` is how much of its edges the round takes, for a radius of 1
    const Q = P.map((p, i) => { const a = i ? P[i - 1] : mirror(P[1], 0), b = i < n - 1 ? P[i + 1] : mirror(P[n - 2], S), la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), ux = (p[0] - a[0]) / la, uy = (p[1] - a[1]) / la, vx = (b[0] - p[0]) / lb, vy = (b[1] - p[1]) / lb, turn = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return { p, ux, uy, vx, vy, la, lb, cut: turn > 1e-6 ? Math.tan(turn / 2) : 0, r: 0 }; });
    if (f) for (const q of Q) if (q.cut) q.r = f;
    // two rounds on one edge share it, and one alone may take nearly all of it
    if (f) for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { const q = Q[i], left = (j: number, l: number) => { const o = Q[j < 0 ? 1 : j >= n ? n - 2 : j]; return o.cut ? Math.max(0.5 * l, 0.98 * l - o.r * o.cut) : 0.98 * l; }; if (q.r) q.r = Math.min(q.r, left(i - 1, q.la) / q.cut, left(i + 1, q.lb) / q.cut); }
    // and no round reaches through another edge: beside a short edge it gets smaller until it lies inside all of them, and inside their mirror images
    const off = ([x, y]: number[], [a, b]: number[], [c, d]: number[]) => { const ex = c - a, ey = d - b, k = Math.min(1, Math.max(0, ((x - a) * ex + (y - b) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(x - a - k * ex, y - b - k * ey); };
    if (f) for (const q of Q) for (; q.r; q.r = q.r > 0.05 ? 0.85 * q.r : 0) { const c = [q.p[0] - q.ux * q.r * q.cut - q.uy * q.r, q.p[1] - q.uy * q.r * q.cut + q.ux * q.r]; if ([c, mirror(c, 0), mirror(c, S)].every((m) => P.every((p, i) => !i || off(m, P[i - 1], p) > q.r * (1 - 1e-6)))) break; }
    const from = Q.map((q) => [q.p[0] + q.vx * q.r * q.cut, q.p[1] + q.vy * q.r * q.cut]), to = Q.map((q) => [q.p[0] - q.ux * q.r * q.cut, q.p[1] - q.uy * q.r * q.cut]);
    // The front of a corner is an arc from the normal of the edge before it to that of the edge after it, and a corner that reaches inward has none. In a list of six and more the last four numbers are these two directions
    const fan = (q: (typeof Q)[number], i: number) => (q.cut ? [...(i ? [q.uy, -q.ux] : [1, 0]), ...(i < n - 1 ? [q.vy, -q.vx] : [Math.cos(S), Math.sin(S)])] : [0, 0, 0, 0]), none = undefined as unknown as number;
    const half = { S, circles: Q.map((q, i) => [...(q.r ? [to[i][0] - q.uy * q.r, to[i][1] + q.ux * q.r, q.r] : [q.p[0], q.p[1], 0]), none, none, ...fan(q, i)]), edges: P.slice(1).map((_, i) => [from[i][0], from[i][1], to[i + 1][0], to[i + 1][1]]) }; halves.set(port, half); return half;
  }
  return { S: Math.PI, circles: [], edges: [] };
}
const OPEN = 1e6; // mm: the front of a port that is open to the case all round
const halves = new WeakMap<Port, { S: number; circles: number[][]; edges: number[][] }>(); // of drawn ports: a burn-back asks for the same one some hundred times
/** The most corners that a drawn port has in one half of an arm. */
export const DRAWN_MOST = 12;

/**
 * A star that can be drawn. The round corner may take at most 0.8 of the flank, and has to touch it at least 1 degree before the ridge. Where the sizes do not allow that
 * the corner gets smaller, and if a sharp one does not fit either, the point gets narrower. A port drawn by hand gets its corners in order, from one axis to the other, with
 * room between them: no edge may run straight outward, because the axis has to see all of it. Any other port comes back as it is.
 */
export function soundPort(port: Port): Port {
  if (port.kind === 'drawn') {
    const least = 1 / 120, p = port.pts.map(([u, r]): [number, number] => [Math.min(1, Math.max(0, u)), r]).sort((a, b) => a[0] - b[0]).slice(0, DRAWN_MOST), n = p.length; if (n < 2) return { ...port, arms: Math.max(2, port.arms), pts: [[0, p[0]?.[1] ?? 1], [1, p[0]?.[1] ?? 1]] };
    p[0][0] = 0; for (let i = 1; i < n; i++) p[i][0] = Math.max(p[i][0], p[i - 1][0] + least); p[n - 1][0] = 1; for (let i = n - 2; i > 0; i--) p[i][0] = Math.min(p[i][0], p[i + 1][0] - least);
    return { ...port, arms: Math.max(2, port.arms), pts: p.map(([u, r]): [number, number] => [+u.toFixed(4), r]) };
  }
  if (port.kind !== 'star' || !(port.open || port.fillet)) return port; let open = Math.max(0, port.open ?? 0), fillet = Math.max(0, port.fillet ?? 0);
  const fits = () => { const { S, circles, edges: [[x, y, u, v]] } = halfSector({ ...port, open, fillet }), c = circles[circles.length - 2], l = Math.hypot(u - c[0], v - c[1]); return fillet <= 0.8 * l && Math.atan2(y, x) <= S - Math.PI / 180 && x * v - y * u > 0; };
  while (fillet > 0 && !fits()) fillet = Math.max(0, +(fillet - 0.1).toFixed(2)); while (open > 0 && !fits()) open = Math.max(0, +(open - 0.05).toFixed(2)); return { ...port, open, fillet };
}

/** One part of the front: a circle about (x, y), or the line nx·x + ny·y = d between the angles a0 and a1. */
export type Part = ({ arc: true; x: number; y: number; r: number; a0?: number; a1?: number } | { arc: false; nx: number; ny: number; d: number; a0: number; a1: number }) & { w?: number }; // w: how fast it moves in this plane ÷ the burn rate

export function partsAt({ circles, edges }: { circles: number[][]; edges: number[][] }, y: number): Part[] {
  return [
    ...(circles[0]?.length > 5 ? fans(circles, y) : circles.map(([cx, cy, r, a0, a1]): Part => (a1 === undefined ? { arc: true, x: cx, y: cy, r: r + y } : { arc: true, x: cx, y: cy, r: r + y, a0, a1 }))),
    ...edges.map(([x1, y1, x2, y2]): Part => {
      const l = Math.hypot(x2 - x1, y2 - y1) || 1, nx = (y2 - y1) / l, ny = (x1 - x2) / l;
      return { arc: false, nx, ny, d: nx * x1 + ny * y1 + y, a0: Math.atan2(y1 + y * ny, x1 + y * nx), a1: Math.atan2(y2 + y * ny, x2 + y * nx) };
    }),
  ];
}

/** The arcs of a drawn port, each only as wide as its corner makes it. With whole circles the front would be the same, but in a smooth line each of a hundred would lie over many others. */
const fans = (circles: number[][], y: number) => circles.flatMap(([cx, cy, q, , , ax, ay, bx, by]): Part[] => { const r = q + y; return ax || ay ? [{ arc: true, x: cx, y: cy, r, a0: Math.atan2(cy + r * ay, cx + r * ax), a1: Math.atan2(cy + r * by, cx + r * bx) }] : []; });

/** How far a part reaches along the ray with the cosine c and the sine s, from the axis outward. */
function along(q: Part, c: number, s: number) {
  if (!q.arc) return q.d / (q.nx * c + q.ny * s);
  const off = q.x * s - q.y * c;
  return q.x * c + q.y * s + Math.sqrt(Math.max(0, q.r * q.r - off * off));
}
/** The same at the angle a, and 0 where the part is not there. */
const reach = (q: Part, a: number, c: number, s: number) =>
  ((!q.arc || Math.abs(q.x * s - q.y * c) <= q.r * (1 + 1e-9)) && (q.a1 === undefined || (a > q.a0! - 1e-9 && a < q.a1 + 1e-9))) ? along(q, c, s) : 0;

/** Where two parts cross, if they do. The angles at which a line starts and ends are not checked here. */
function meet(p: Part, q: Part): number[][] {
  if (!p.arc && !q.arc) {
    const k = p.nx * q.ny - p.ny * q.nx;
    return Math.abs(k) < 1e-12 ? [] : [[(p.d * q.ny - q.d * p.ny) / k, (q.d * p.nx - p.d * q.nx) / k]];
  }
  const [c, o] = (p.arc ? [p, q] : [q, p]) as [Extract<Part, { arc: true }>, Part];
  let nx, ny, s; // the crossings lie on a line with this normal, at the distance s from the centre of c
  if (o.arc) {
    const dx = o.x - c.x, dy = o.y - c.y, l = Math.hypot(dx, dy);
    if (l < 1e-12) return [];
    nx = dx / l; ny = dy / l; s = (c.r * c.r - o.r * o.r + l * l) / (2 * l);
  } else { nx = o.nx; ny = o.ny; s = o.d - nx * c.x - ny * c.y; }
  const h2 = c.r * c.r - s * s;
  if (!(h2 >= 0)) return [];
  const h = Math.sqrt(h2), x = c.x + s * nx, y = c.y + s * ny;
  return [[x - h * ny, y + h * nx], [x + h * ny, y - h * nx]];
}

/** A piece of a front in one half sector, from one point to the next: an arc with its centre and radius, or straight. For a drawing. `grows`: it is one of the round parts, which get longer as they burn. */
export interface Piece { from: number[]; to: number[]; arc: boolean; x: number; y: number; r: number; grows: boolean }
/**
 * The front of a port after a web y, piece by piece. `round` and `side`, mm all the way round: the corners that reach outward open into arcs, and the lines between them get shorter where
 * two meet at a ridge. In a smooth line all that bulges outward counts as round. `open`: the angle of all arcs together, which is how fast they grow, mm for each mm of web.
 */
export function piecesAt(port: Port, y: number, R: number): { pieces: Piece[]; side: number; round: number; open: number; S: number } {
  const half = halfSector(port), out = half.circles.map((c) => !!(c[5] || c[6])), smooth = port.kind === 'drawn' && !!port.curve, parts = partsAt(half, y), first = parts.length - half.edges.length, pieces: Piece[] = [];
  const f = frontOf(parts.map((q, i) => ({ ...q, w: q.arc || (smooth && out[i - first] && out[i - first + 1]) ? 1 : 0 })), half.S, R, port.kind === 'drawn', pieces), open = pieces.reduce((s, q) => (q.arc && q.r > 0 ? s + 2 * Math.asin(Math.min(1, Math.hypot(q.to[0] - q.from[0], q.to[1] - q.from[1]) / 2 / q.r)) : s), 0);
  return { pieces, side: f.perimeter - f.sweep, round: f.sweep, open: (open * 2 * Math.PI) / half.S, S: half.S };
}
/** The burning perimeter inside the case (mm) and the port area (mm²) after a web y has burned, in a case of radius R. Exact. */
export function frontAt(port: Port, y: number, R: number): { perimeter: number; area: number } { const half = halfSector(port), f = frontOf(partsAt(half, y), half.S, R, port.kind === 'drawn'), free = freeAt(port, y); return free.web ? { perimeter: f.perimeter + free.perimeter, area: f.area - free.area } : f; }
/** The same for parts that come from several ports, each after a web of its own. `sweep` is the perimeter with the weight w of each part: how fast the area grows. */
/** `many`: a drawn port has a hundred parts and more, and each one shows only between two angles. Then only parts that share an angle are held against each other, which gives the same front in half the time. */
export function frontOf(parts: Part[], S: number, R: number, many = false, seen?: Piece[]): { perimeter: number; area: number; sweep: number } {
  const all: Part[] = [...parts, { arc: true, x: 0, y: 0, r: R }], span = many ? all.map((q): [number, number] => { if (q.a1 !== undefined) return [q.a0! - 1e-9, q.a1 + 1e-9]; const c = q as Extract<Part, { arc: true }>, l = Math.hypot(c.x, c.y), a = Math.atan2(c.y, c.x), w = c.r < l ? Math.asin(c.r / l) + 1e-9 : 7; return [a - w, a + w]; }) : [];
  // between two of these angles, the same part is the outermost one all the way
  const cuts = [0, S], cut = (a: number) => { if (a > 0 && a < S) cuts.push(a); };
  for (let i = 0; i < all.length; i++) {
    const q = all[i];
    if (q.a1 !== undefined) { cut(q.a0!); cut(q.a1); }
    for (let j = 0; j < i; j++) { if (many && (span[i][0] > span[j][1] || span[i][1] < span[j][0])) continue; for (const [px, py] of meet(all[j], q)) cut(Math.atan2(py, px)); }
  }
  cuts.sort((a, b) => a - b);
  let perimeter = 0, area = 0, sweep = 0;
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1], b = cuts[i], m = (a + b) / 2;
    if (b - a < 1e-12) continue;
    let top = 0, q: Part | null = null;
    const cm = Math.cos(m), sm = Math.sin(m); for (let j = 0; j < parts.length; j++) { if (many && (m < span[j][0] || m > span[j][1])) continue; const w = parts[j], r = reach(w, m, cm, sm); if (r > top) { top = r; q = w; } }
    if (!q) continue;
    if (top >= R) { area += (R * R * (b - a)) / 2; continue; } // the flame is at the case here
    const [p1, p2] = [a, b].map((t) => { const c = Math.cos(t), s = Math.sin(t), r = along(q, c, s); return [r * c, r * s]; });
    if (seen) seen.push({ from: p1, to: p2, grows: q.w === 1, ...(q.arc ? { arc: true, x: q.x, y: q.y, r: q.r } : { arc: false, x: 0, y: 0, r: 0 }) });
    area += (p1[0] * p2[1] - p1[1] * p2[0]) / 2;
    if (q.arc) {
      const [ux, uy, vx, vy] = [p1[0] - q.x, p1[1] - q.y, p2[0] - q.x, p2[1] - q.y], turn = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy));
      perimeter += q.r * turn; sweep += q.r * turn * (q.w ?? 1);
      area += (q.r * q.r * (turn - Math.sin(turn))) / 2;
    } else { const l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); perimeter += l; sweep += l * (q.w ?? 1); }
  }
  const reps = (2 * Math.PI) / S;
  return { perimeter: perimeter * reps, area: area * reps, sweep: sweep * reps };
}

/** Turns an angle into the half sector: 0 on the axis of a tip or slot, S on the axis of a ridge. */
const fold = (a: number, S: number) => { const b = Math.abs(a) % (2 * S); return b > S ? 2 * S - b : b; };

/** The distance from the axis to the front, at each angle, after a web y has burned (mm). Not cut at the case. */
export function frontRadii(port: Port, y: number, angles: number[]): number[] {
  const half = halfSector(port), parts = partsAt(half, y);
  return angles.map((t) => {
    const a = fold(t, half.S), c = Math.cos(a), s = Math.sin(a);
    let r = 0;
    for (const q of parts) { const v = reach(q, a, c, s); if (v > r) r = v; }
    return r;
  });
}

/** Gives the distance from a point (x, y) of the cross-section to the port as cast, mm: the web that burns before the flame gets there. 0 in the port. R: radius of the case, which says where the tubes of a bundle stand. */
export function webTo(port: Port, R = 0): (x: number, y: number) => number {
  if (port.kind === 'rod') return (x, y) => { const r = Math.hypot(x, y); return Math.max(0, port.rodD / 2 - r, r - port.boreD / 2); };
  if (port.kind === 'sticks') { const at = sticksAt(port, R); return (x, y) => { let d = 0; for (const [u, v] of at) { const q = Math.hypot(x - u, y - v); d = Math.max(d, Math.min(port.stickD / 2 - q, q - port.stickBore / 2)); } return d; }; }
  const { S, circles, edges } = halfSector(port), cast = partsAt({ circles, edges }, 0);
  return (x, y) => {
    const rho = Math.hypot(x, y), a = fold(Math.atan2(y, x), S), c = Math.cos(a), s = Math.sin(a), px = rho * c, py = rho * s;
    let d = Infinity;
    for (const q of cast) if (rho <= reach(q, a, c, s)) return 0;
    for (const [cx, cy, r, a0, a1] of circles) if (a1 === undefined || (a >= a0 && a <= a1)) d = Math.min(d, Math.hypot(px - cx, py - cy) - r);
    for (const [x1, y1, x2, y2] of edges) {
      const ex = x2 - x1, ey = y2 - y1, k = Math.min(1, Math.max(0, ((px - x1) * ex + (py - y1) * ey) / (ex * ex + ey * ey || 1)));
      d = Math.min(d, Math.hypot(px - x1 - k * ex, py - y1 - k * ey));
    }
    return Math.max(0, d);
  };
}

export interface BurnMap {
  n: number; // grid cells per side
  h: number; // cell size, mm
  /** Distance from the initial port to each cell centre, mm. NaN outside the grain OD; 0 in the port. */
  dist: Float64Array;
}

/** The same distance in every cell of a grid, for a picture of the burn. */
export function burnMap(od: number, port: Port, n = 400): BurnMap {
  const R = od / 2, h = od / n, dist = new Float64Array(n * n), web = webTo(port, R);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = -R + (i + 0.5) * h, y = -R + (j + 0.5) * h;
      dist[j * n + i] = Math.hypot(x, y) > R ? NaN : web(x, y);
    }
  return { n, h, dist };
}

export interface BurnStep {
  y: number; // web burned, mm
  perimeter: number; // burning perimeter of the port cross-section, mm
  portArea: number; // mm²
  burnArea: number; // total burning surface, all segments, mm²
}

export interface BurnBack {
  steps: BurnStep[]; // in even steps of web, and one more at the first contact with the case
  web: number; // distance to first case contact, mm
  burnout: number; // distance at which all propellant is gone, mm
  caseArea: number; // mm²
  portArea0: number; // mm²
  propVolume: number; // mm³
  volumetricLoading: number;
  sliverFraction: number; // propellant (by area) left at first case contact
  /** For the picture only. It is made when it is first read, and a copy of this object ({ ...bb }) does not have it. */
  map: BurnMap | null;
  /** For a charge with more than one shape (grain3d.ts): the burn-back of each length of it, `from` and `to` in mm from its front. The sums over them are the steps above. */
  cells?: (BurnBack & { from: number; to: number; piece: number; length: number; cast: number; groove?: boolean })[];
  pace?: [from: number, by: number][]; // the steps that the burn may take from a web on, mm
}

/** The web at the last propellant. It is at the case, because the flame moves outward along every ray from the axis. */
export function lastWeb(port: Port, R: number) {
  if (port.kind === 'rod') return Math.max(R - port.boreD / 2, port.rodD / 2); if (port.kind === 'sticks') return freeAt(port, 0).web;
  const { S } = halfSector(port), web = webTo(port), at = (a: number) => web(R * Math.cos(a), R * Math.sin(a));
  let k = 0;
  for (let i = 1; i <= 64; i++) if (at((S * i) / 64) > at((S * k) / 64)) k = i;
  // golden section round the best of 65 angles
  let lo = (S * Math.max(0, k - 1)) / 64, hi = (S * Math.min(64, k + 1)) / 64;
  for (let i = 0; i < 40; i++) { const u = 0.381966 * (hi - lo); if (at(lo + u) < at(hi - u)) lo += u; else hi -= u; }
  return Math.max(at((S * k) / 64), at((lo + hi) / 2));
}

/** The outermost point of a port as cast, mm from the axis: the bore, a tip of the star, a corner of a slot, or of a drawn port. */
export function farOf(port: Port): number {
  switch (port.kind) {
    case 'circular': return port.d / 2;
    case 'star': return Math.max(port.tipD, port.valleyD) / 2;
    case 'slots': return Math.max(port.coreD / 2, Math.hypot(port.slotD, port.slotW) / 2);
    case 'rod': return port.boreD / 2;
    case 'sticks': return OPEN;
    case 'drawn': return Math.max(...halfSector(port).circles.map(([x, y, r]) => Math.hypot(x, y) + r));
    case 'end': return 0;
  }
}

/** The innermost point of a port as cast, mm from the axis. */
export function nearOf(port: Port): number {
  switch (port.kind) {
    case 'circular': return port.d / 2;
    case 'star': return Math.min(port.tipD, port.valleyD) / 2;
    case 'slots': return port.coreD / 2;
    case 'rod': return port.boreD / 2;
    case 'sticks': return OPEN;
    case 'drawn': { const { circles, edges } = halfSector(port); let near = Infinity; for (const [x, y, r] of circles) if (!r) near = Math.min(near, Math.hypot(x, y)); for (const [x1, y1, x2, y2] of edges) { const ex = x2 - x1, ey = y2 - y1, k = Math.min(1, Math.max(0, -(x1 * ex + y1 * ey) / (ex * ex + ey * ey || 1))); near = Math.min(near, Math.hypot(x1 + k * ex, y1 + k * ey)); } return near; }
    case 'end': return 0;
  }
}
/** Into how many equal parts a port repeats itself: its points, slots or arms, and 1 where it is round. */
export const repeatsOf = (p?: Port | null): number => (p?.kind === 'star' ? p.points : p?.kind === 'slots' ? p.slots : p?.kind === 'drawn' ? p.arms : 1);
/** A charge that stands free in the gas, in part or as a whole: no port along a case-bonded charge describes it. */
export const isFree = (p?: Port | null): boolean => p?.kind === 'rod' || p?.kind === 'sticks';

/** `n`: cells per side of the picture. The curve does not depend on it. */
export function burnBack(g: GrainGeometry, steps = 160, n = 400): BurnBack {
  const R = g.od / 2;
  const caseArea = Math.PI * R * R;

  if (g.port.kind === 'end') {
    const web = g.length * g.segments; // segments stacked, burning from one face
    const out: BurnStep[] = [];
    for (let i = 0; i <= steps; i++) {
      const y = (web * i) / steps;
      out.push({ y, perimeter: 0, portArea: 0, burnArea: i < steps ? caseArea : 0 });
    }
    return {
      steps: out, web, burnout: web, caseArea, portArea0: 0,
      propVolume: caseArea * web, volumetricLoading: 1, sliverFraction: 0, map: null,
    };
  }

  const port = g.port, ends = g.burningEnds;
  // the outermost point of the port as cast: the bore, a tip of the star, or a corner of a slot
  const far = farOf(port);
  const touch = port.kind === 'sticks' ? lastWeb(port, R) : Math.max(0, R - far), last = port.kind === 'circular' ? touch : Math.max(touch, lastWeb(port, R)); // a bundle has nothing at the case: its web is that of its tubes
  const burnout = ends > 0 ? Math.min(last, g.length / ends) : last, web = Math.min(touch, burnout), dy = burnout / steps;
  const at = (y: number): BurnStep => {
    const f = frontAt(port, y, R), len = Math.max(0, g.length - ends * y);
    return { y, perimeter: f.perimeter, portArea: f.area, burnArea: g.segments * (f.perimeter * len + ends * Math.max(0, caseArea - f.area)) };
  };

  const ys = Array.from({ length: steps }, (_, s) => s * dy);
  // The curve has a corner where the flame first touches the case, and often its peak: put a step there.
  if (web > 0 && web < burnout - 1e-6 * dy) {
    const k = ys.findIndex((y) => y > web - 1e-6 * dy);
    if (k < 0) ys.push(web); else if (ys[k] < web + 1e-6 * dy) ys[k] = web; else ys.splice(k, 0, web);
  }
  const out = ys.map(at), end = at(burnout * (1 - 1e-9));
  // The round ends of wide star points come to the case all at once, and so does a round stretch of a drawn port. The area drops there: the step at the first contact is the one before the drop.
  if (((port.kind === 'star' && port.open) || port.kind === 'rod' || port.kind === 'drawn') && web < burnout) { const k = out.findIndex((s) => s.y === web); out.splice(k, 1, { ...at(web * (1 - 1e-9)), y: web }, at(web * (1 + 1e-9))); }
  // A tube burns through everywhere at once, and so does a segment whose ends meet: the area is still there a hair before the end.
  if (end.burnArea > 1e-3 * out[0].burnArea) out.push(end);
  out.push({ y: burnout, perimeter: 0, portArea: frontAt(port, burnout, R).area, burnArea: 0 });

  const portArea0 = out[0].portArea, propArea0 = caseArea - portArea0;
  const bb: BurnBack = {
    steps: out,
    web,
    burnout,
    caseArea,
    portArea0,
    propVolume: propArea0 * g.length * g.segments,
    volumetricLoading: propArea0 / caseArea,
    sliverFraction: propArea0 > 0 ? Math.max(0, caseArea - frontAt(port, touch, R).area) / propArea0 : 0,
    map: null,
  };
  let map: BurnMap | null = null;
  Object.defineProperty(bb, 'map', { enumerable: false, get: () => (map ??= burnMap(g.od, port, n)) });
  return bb;
}

// ---------------------------------------------------------------------------
// Ballistics over the burn (quasi-steady, no erosive burning or transients)
// ---------------------------------------------------------------------------

export interface Propellant {
  rhoP: number; // kg/m³
  a: number; // mm/s per MPaⁿ
  n: number;
  cStar: number; // m/s
}

export interface TracePoint { t: number; y: number; p: number; F: number; kn: number; }

export interface Performance {
  trace: TracePoint[];
  throatD: number; // mm
  burnTime: number; // s
  mainBurnTime: number; // s, until the flame first reaches the case
  pMax: number; pAvg: number; // MPa; average over the main burn
  fMax: number; fAvg: number; // N; average over the main burn
  impulse: number; // N·s
  propMass: number; // kg
  isp: number; // s, delivered = I / (m·g0)
  knMin: number; knMax: number;
  progressivity: number; // A_b,max / A_b,min over the main burn (before sliver tail-off)
  profile: 'progressive' | 'neutral' | 'regressive' | 'progressive-regressive';
  portToThroat: number; // initial port area / throat area
}

/** Throat diameter (mm) that gives a chosen peak chamber pressure. */
export function throatForPeak(bb: BurnBack, prop: Propellant, pPeak: number) {
  const abMax = Math.max(...bb.steps.map((s) => s.burnArea));
  // p^(1−n) = ρ a c* Kn / 1e9  →  Kn = 1e9 p^(1−n) / (ρ a c*)
  const kn = (1e9 * Math.pow(pPeak, 1 - prop.n)) / (prop.rhoP * prop.a * prop.cStar);
  return 2 * Math.sqrt(abMax / kn / Math.PI);
}

/**
 * The burn rate at 1 atm, mm/s. The last of a sliver has almost no area, and with the pressure balance alone it would burn
 * for ever. But the chamber does not fall below the outside pressure, so the charge does not burn slower than this.
 */
export const slowestRate = (prop: Propellant) => prop.a * Math.pow(0.1013, prop.n);

export function performance(bb: BurnBack, prop: Propellant, throatD: number, cf: number): Performance {
  const at = (Math.PI * throatD * throatD) / 4; // mm²
  const trace: TracePoint[] = [];
  const slowest = slowestRate(prop);
  let t = 0, impulse = 0, pInt = 0, fInt = 0, tMain = 0, prev: TracePoint | null = null;
  // Main burn: up to first contact with the case. After that is sliver tail-off.
  const active = bb.steps.filter((s) => s.burnArea > 0 && s.y <= bb.web + 1e-9);
  for (const s of bb.steps) {
    const kn = s.burnArea / at;
    const p = s.burnArea > 0 ? equilibriumPressure({ ...prop, kn }) : 0;
    if (prev) {
      // time to burn this web increment at the average burn rate across it
      const rPrev = prop.a * Math.pow(prev.p, prop.n);
      const rNow = p > 0 ? prop.a * Math.pow(p, prop.n) : rPrev;
      // after the last of the propellant has gone there is nothing to burn, so no time passes
      const dt = prev.p > 0 || p > 0 ? (s.y - prev.y) / Math.max(slowest, (rPrev + rNow) / 2) : 0;
      t += dt;
    }
    const F = cf * p * at; // MPa·mm² = N
    if (prev) {
      impulse += ((F + prev.F) / 2) * (t - prev.t);
      if (s.y <= bb.web + 1e-9) {
        pInt += ((p + prev.p) / 2) * (t - prev.t);
        fInt += ((F + prev.F) / 2) * (t - prev.t);
        tMain = t;
      }
    }
    prev = { t, y: s.y, p, F, kn };
    trace.push(prev);
  }
  const burnTime = t;
  const abs = active.map((s) => s.burnArea);
  const first = abs[0] ?? 0, last = abs[abs.length - 1] ?? 0;
  const abMax = Math.max(...abs), abMin = Math.min(...abs);
  const rel = (v: number) => v / first;
  let profile: Performance['profile'] = 'neutral';
  const peakIdx = abs.indexOf(abMax);
  if (rel(abMax) > 1.15 && rel(last) < 0.87 * rel(abMax) && peakIdx > 0 && peakIdx < abs.length - 1) profile = 'progressive-regressive';
  else if (rel(last) > 1.15) profile = 'progressive';
  else if (rel(last) < 0.87) profile = 'regressive';
  const propMass = bb.propVolume * 1e-9 * prop.rhoP;
  return {
    trace,
    throatD,
    burnTime,
    pMax: Math.max(...trace.map((x) => x.p)),
    mainBurnTime: tMain,
    pAvg: tMain > 0 ? pInt / tMain : trace[0].p, // a port that is at the case as cast has no main burn
    fMax: Math.max(...trace.map((x) => x.F)),
    fAvg: tMain > 0 ? fInt / tMain : trace[0].F,
    impulse,
    propMass,
    isp: propMass > 0 ? impulse / (propMass * 9.80665) : 0,
    knMin: abMin / at,
    knMax: abMax / at,
    progressivity: abMax / abMin,
    profile,
    portToThroat: bb.portArea0 / at,
  };
}

// ---------------------------------------------------------------------------
// Structural screening: long case-bonded cylindrical grain, incompressible
// propellant, generalised plane strain (axial strain = case axial strain).
// a = bore radius, b = grain outer (bond) radius, m = b/a.
// ---------------------------------------------------------------------------

/**
 * Propellant classes for the structural screen, carried over from REF·DB v1. Illustrative, not measured data:
 * α in µm/m·K, relaxed modulus E in MPa, strain capability in % on the warm and cold plateaus, Tg in °C.
 */
export const PROPELLANT_CLASSES = [
  { key: 'comp', name: 'Composite (HTPB type)', alpha: 100, E: 3.6, capWarm: 42, capCold: 10, tg: -70 },
  { key: 'cmdb', name: 'Composite-modified double-base', alpha: 85, E: 105, capWarm: 25, capCold: 3, tg: -5 },
  { key: 'db', name: 'Double-base', alpha: 80, E: 180, capWarm: 22, capCold: 2, tg: 5 },
] as const;
export type PropellantClass = (typeof PROPELLANT_CLASSES)[number];

/** Illustrative strain capability (%) at temperature T: a smooth step from the warm to the cold plateau through Tg. */
export const strainCapability = (T: number, p: { capWarm: number; capCold: number; tg: number }) =>
  p.capCold + (p.capWarm - p.capCold) / (1 + Math.exp(-(T - p.tg) / 12));

export interface GrainStructInputs {
  boreD: number; // mm
  od: number; // mm
  alphaP: number; // propellant CTE, 1/K
  alphaC: number; // case CTE, 1/K
  dT: number; // service temperature − stress-free temperature, K (negative when cold)
  eRelaxed: number; // propellant relaxation modulus for slow thermal loads, MPa
  bulkK: number; // propellant bulk modulus, MPa
  pressure: number; // MPa
  caseE: number; // MPa
  caseNu: number;
  caseT: number; // case wall, mm
  kt: number; // strain concentration factor at the bore (1 for a circular port)
  // Case strains at MEOP given directly (a filament-wound case, from netting or a laminate analysis). When both are
  // given they replace the thin isotropic wall: a wound case has no single E and ν for the hoop and axial directions.
  caseHoop?: number;
  caseAxial?: number;
}

/** Bore hoop strain from cooling (positive = tensile). */
export function thermalBoreStrain(i: GrainStructInputs) {
  const m2 = (i.od / i.boreD) ** 2;
  return i.dT * (((3 * i.alphaP - i.alphaC) / 2) * (1 - m2) + m2 * i.alphaC);
}

/** Case strains at the bond under internal pressure: the given strains of a wound case, or a thin closed isotropic cylinder. */
export function caseStrains(i: GrainStructInputs) {
  if (i.caseHoop !== undefined && i.caseAxial !== undefined) return { hoop: i.caseHoop, axial: i.caseAxial };
  const s = (i.pressure * (i.od / 2)) / (i.caseE * i.caseT);
  return { hoop: s * (1 - i.caseNu / 2), axial: s * (0.5 - i.caseNu) };
}

/** Bore hoop strain from pressurisation for given case strains at the bond: the case dilation, amplified by m². */
export const boreStrainFromCase = (m2: number, hoop: number, axial: number, pressure: number, bulkK: number) =>
  m2 * hoop + ((m2 - 1) / 2) * (axial + pressure / bulkK);

/** Bore hoop strain from pressurisation, with the case strains of a thin isotropic case. */
export function pressureBoreStrain(i: GrainStructInputs) {
  const c = caseStrains(i);
  return boreStrainFromCase((i.od / i.boreD) ** 2, c.hoop, c.axial, i.pressure, i.bulkK);
}

/** Radial tensile stress at the case bond from cooling, MPa. */
export function thermalBondStress(i: GrainStructInputs) {
  const m2 = (i.od / i.boreD) ** 2;
  return i.eRelaxed * (m2 - 1) * (i.alphaP - i.alphaC) * -i.dT;
}

export function grainStructure(i: GrainStructInputs) {
  const m = i.od / i.boreD;
  const thermal = i.kt * thermalBoreStrain(i);
  const press = i.kt * pressureBoreStrain(i);
  return {
    m,
    webFraction: 1 - i.boreD / i.od,
    thermal,
    pressure: press,
    combined: thermal + press,
    bond: thermalBondStress(i),
    caseHoop: caseStrains(i).hoop,
  };
}

export type GrainLoad = 'thermal' | 'pressure' | 'combined' | 'bond';

/**
 * Largest web fraction (b − a)/b at which each screened strain and the bond stress stay at or below its allowable
 * (capability ÷ SF). Each result of grainStructure is linear in m², so two evaluations give it exactly.
 * wf 0: no web passes; wf 1: no limit from this screen (for example a warm case, where nothing is in tension).
 */
export function webLimit(i: GrainStructInputs, allow: Record<GrainLoad, number>): { wf: number; governs: GrainLoad | null } {
  const at = (m2: number) => grainStructure({ ...i, boreD: i.od / Math.sqrt(m2) });
  const g1 = at(1), g4 = at(4);
  let m2lim = Infinity, governs: GrainLoad | null = null;
  for (const k of ['thermal', 'pressure', 'combined', 'bond'] as const) {
    const B = (g4[k] - g1[k]) / 3, A = g1[k] - B;
    if (!(B > 0)) continue; // this load does not grow with the web
    const m2 = (allow[k] - A) / B;
    if (m2 < m2lim) { m2lim = m2; governs = k; }
  }
  if (!Number.isFinite(m2lim)) return { wf: 1, governs: null };
  return { wf: m2lim <= 1 ? 0 : 1 - 1 / Math.sqrt(m2lim), governs };
}
