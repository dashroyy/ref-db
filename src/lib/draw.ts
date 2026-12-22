// Shared shapes for the section drawings, so that a bolt, an O-ring or a motor looks the same in every figure. All
// functions return SVG path data. Schematic: proportions follow the real parts, no design dimensions are implied.

export type Pt = [number, number];

const f = (v: number) => (Math.round(v * 10) / 10 + 0).toString();
/** A path through points. close adds Z. */
export const path = (pts: Pt[], close = true) => `M${pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' L')}${close ? ' Z' : ''}`;
/** n + 1 values from a to b. */
export const span = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n);
/** The closed region between two lines that run in the same direction. */
export const ring = (a: Pt[], b: Pt[]) => path([...a, ...b.slice().reverse()]);
/** Points on a cubic Bezier curve. */
export const bezier = (p: [Pt, Pt, Pt, Pt], n = 40): Pt[] =>
  span(0, 1, n).map((u) => [0, 1].map((d) => (1 - u) ** 3 * p[0][d] + 3 * (1 - u) ** 2 * u * p[1][d] + 3 * (1 - u) * u * u * p[2][d] + u ** 3 * p[3][d]) as Pt);

// ---------------------------------------------------------------------------------------------------------------------
// Fasteners. The axis is vertical at x = cx, and y grows downward. Turn the group for another direction.
// ---------------------------------------------------------------------------------------------------------------------

/** The outline of a threaded length between y0 and y1: 60° teeth of the pitch p on both sides of the diameter d. */
export function threadOutline(cx: number, y0: number, y1: number, d: number, p = d / 6): string {
  const n = Math.max(1, Math.round((y1 - y0) / p)), q = (y1 - y0) / n, h = 0.61 * q;
  const side = (s: 1 | -1): Pt[] => span(0, n, n).flatMap((k) => (k < n ? [[cx + (s * d) / 2 - s * h, y0 + k * q], [cx + (s * d) / 2, y0 + (k + 0.5) * q]] : [[cx + (s * d) / 2 - s * h, y1]]) as Pt[]);
  return path([...side(1), ...side(-1).reverse()]);
}

/**
 * A hexagon head bolt seen from the side: the underside of the head is at y, and the bolt points down.
 * head: 1.7 d wide and 0.65 d high, with a chamfer. nutAt gives the top face of a nut (0.8 d high), if there is one.
 */
export function hexBolt(cx: number, y: number, d: number, length: number, thread: number, nutAt?: number) {
  const block = (yt: number, h: number, up: boolean): string => {
    const w = 0.85 * d, c = 0.14 * d, yb = yt + h;
    return up
      ? path([[cx - w, yb], [cx - w, yt + c], [cx - w + 2 * c, yt], [cx + w - 2 * c, yt], [cx + w, yt + c], [cx + w, yb]])
      : path([[cx - w, yt], [cx - w, yb - c], [cx - w + 2 * c, yb], [cx + w - 2 * c, yb], [cx + w, yb - c], [cx + w, yt]]);
  };
  const edges = (yt: number, h: number) => [-0.42, 0.42].map((s) => `M${f(cx + s * d)},${f(yt + 0.1 * d)} V${f(yt + h - 0.1 * d)}`).join(' ');
  const yT = y + length - thread;
  return {
    head: block(y - 0.65 * d, 0.65 * d, true),
    headEdges: edges(y - 0.65 * d, 0.65 * d),
    shank: path([[cx - d / 2, y], [cx + d / 2, y], [cx + d / 2, yT], [cx - d / 2, yT]]),
    thread: threadOutline(cx, yT, y + length, d),
    nut: nutAt === undefined ? '' : block(nutAt, 0.8 * d, false),
    nutEdges: nutAt === undefined ? '' : edges(nutAt, 0.8 * d),
    washer: (yt: number) => path([[cx - 1.05 * d, yt], [cx + 1.05 * d, yt], [cx + 1.05 * d, yt + 0.16 * d], [cx - 1.05 * d, yt + 0.16 * d]]),
  };
}

/**
 * The section of an O-ring of free diameter w that is squeezed to the height h (h = w gives a circle). The area stays
 * the same, as in rubber: a flat of the needed length joins two half circles.
 */
export function oRing(cx: number, cy: number, w: number, h = w, squeeze: 'vertical' | 'horizontal' = 'vertical'): string {
  const r = h / 2, flat = Math.max(0, (Math.PI * (w * w - h * h)) / 4 / h), a = flat / 2;
  return squeeze === 'vertical'
    ? `M${f(cx - a)},${f(cy - r)} H${f(cx + a)} A${f(r)},${f(r)} 0 0 1 ${f(cx + a)},${f(cy + r)} H${f(cx - a)} A${f(r)},${f(r)} 0 0 1 ${f(cx - a)},${f(cy - r)} Z`
    : `M${f(cx + r)},${f(cy - a)} V${f(cy + a)} A${f(r)},${f(r)} 0 0 1 ${f(cx - r)},${f(cy + a)} V${f(cy - a)} A${f(r)},${f(r)} 0 0 1 ${f(cx + r)},${f(cy - a)} Z`;
}

// ---------------------------------------------------------------------------------------------------------------------
// The motor in section: elliptical domes, insulation, a bonded grain, a smooth nozzle contour. The layers always meet.
// ---------------------------------------------------------------------------------------------------------------------
export interface MotorOptions {
  /** The y of the centreline, and the stations where the cylinder starts and ends. */
  cy: number; xF: number; xA: number;
  /** The outside radius, the depth of the domes and the wall thickness. */
  ro: number; dome?: number; wall?: number;
  /** The radius of the forward and the aft opening. */
  rFwd?: number; rAft?: number;
  /** The insulation at the forward dome, the cylinder and the aft dome. */
  ins?: [number, number, number];
  /** The bore radius at the forward and the aft end of the grain. */
  bore?: [number, number];
  /** The nozzle: the throat station and radius, and the exit station and radius. */
  xT?: number; rT?: number; xE?: number; rE?: number;
}

/**
 * The top half of a motor section (y = cy - r). Draw the bottom half with the same paths in a group with the
 * transform `mirror`. boreR(x) and nozzleR(x) give the local radius of the gas path.
 */
export function motorSection(o: MotorOptions) {
  const { cy, xF, xA, ro } = o, dome = o.dome ?? 0.64 * ro, wall = o.wall ?? 0.068 * ro;
  const rFwd = o.rFwd ?? 0.25 * ro, rAft = o.rAft ?? 0.525 * ro, [i0, i1, i2] = o.ins ?? [0.076 * ro, 0.06 * ro, 0.17 * ro];
  const [b0, b1] = o.bore ?? [0.27 * ro, 0.35 * ro];
  const N = 37, up = (pts: Pt[]) => pts.map(([x, r]): Pt => [x, cy - r]);
  const area = (pts: Pt[]) => path(up(pts));
  const domePt = (x0: number, s: 1 | -1, t: number, phi: number): Pt => [x0 + s * (dome - t) * Math.cos(phi), (ro - t) * Math.sin(phi)];
  const profile = (tF: number, tC: number, tA: number): Pt[] => {
    const p0 = Math.asin(rFwd / (ro - tF)), p1 = Math.asin(rAft / (ro - tA));
    return [
      ...span(p0, Math.PI / 2, N - 1).map((phi) => domePt(xF, -1, tF + (tC - tF) * Math.sin(phi) ** 3, phi)),
      ...span(Math.PI / 2, p1, N - 1).map((phi) => domePt(xA, 1, tC + (tA - tC) * Math.cos(phi) ** 0.8, phi)),
    ];
  };
  const pOut = profile(0, 0, 0), pCase = profile(wall, wall, wall), pIns = profile(wall + i0, wall + i1, wall + i2);
  const between = (a: Pt[], b: Pt[]) => area([...a, ...b.slice().reverse()]);
  const both = (pts: Pt[]) => `${path(up(pts), false)} L${pts.slice().reverse().map(([x, r]) => `${f(x)},${f(cy + r)}`).join(' L')} Z`;
  // the grain
  const g0 = xF - 0.26 * ro, xEnd = xA - 0.22 * ro, c = 0.1 * ro;
  const boreR = (x: number) => b0 + ((b1 - b0) * (x - g0)) / (xEnd - g0);
  const k0 = pIns.findIndex(([, r]) => r > b0 + 0.12 * ro);
  const grain = area([
    ...pIns.slice(k0, N), [xEnd + 1.5 * c, pIns[N][1]], [xEnd + 0.7 * c, 0.63 * ro], [xEnd, b1 + c], [xEnd - 0.35 * c, b1 + 0.35 * c], [xEnd - c, boreR(xEnd - c)],
    [g0, b0], [g0 - c, b0 + 0.35 * c],
  ]);
  const boreBack = both([[g0 - c, b0 + 0.35 * c], [g0, b0], [xEnd - c, boreR(xEnd - c)]]);
  // the nozzle
  const pN = pOut[pOut.length - 1], xN = pN[0] - 0.034 * ro, rN = 0.42 * ro;
  const xT = o.xT ?? xN + 0.62 * ro, rT = o.rT ?? 0.18 * ro, xE = o.xE ?? xT + 1.17 * ro, rE = o.rE ?? 0.695 * ro;
  const contour: Pt[] = [
    ...bezier([[xN, rN], [xN + 0.45 * (xT - xN), rN], [xT - 0.36 * (xT - xN), rT], [xT, rT]]),
    ...bezier([[xT, rT], [xT + 0.174 * (xE - xT), rT], [xT + 0.478 * (xE - xT), rT + 0.672 * (rE - rT)], [xE, rE]]).slice(1),
  ];
  const nozzleR = (x: number) => {
    const i = Math.max(1, contour.findIndex((p) => p[0] >= x) === -1 ? contour.length - 1 : contour.findIndex((p) => p[0] >= x));
    const [a, b] = [contour[i - 1], contour[i]];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1);
  };
  const x1 = xT - 0.24 * ro, x2 = xT + 0.22 * ro, x3 = xT + 0.32 * ro, th = 0.076 * ro;
  const housing = (x: number) => 0.627 * ro - (0.203 * ro * (x - xN)) / (x3 - xN);
  const tLin = (x: number) => ro * (0.093 - (0.042 * (x - x2)) / (xE - x2));
  const layer = (a: number, b: number, lo: (x: number) => number, hi: (x: number) => number) => {
    const xs = span(a, b, 30);
    return area([...xs.map((x): Pt => [x, lo(x)]), ...xs.reverse().map((x): Pt => [x, hi(x)])]);
  };
  const pI = pIns[pIns.length - 1], pC = pCase[pCase.length - 1];
  return {
    mirror: `matrix(1 0 0 -1 0 ${2 * cy})`,
    fwdDome: between(pOut.slice(0, N), pCase.slice(0, N)),
    cylinder: between(pOut.slice(N - 1, N + 1), pCase.slice(N - 1, N + 1)),
    aftDome: between(pOut.slice(N), pCase.slice(N)),
    insulation: between(pCase, pIns),
    /** The insulation that turns from the aft dome into the nozzle. */
    turn: area([pI, [xN, rN], [xN, rAft - 0.034 * ro], pC]),
    grain, boreBack,
    /** The gas space, both halves: the chamber, the turn into the nozzle, and the nozzle. */
    chamber: both(pIns), turnGas: both([[pI[0] - 0.5, pI[1]], [xN + 0.5, rN]]), nozzleGas: both(contour),
    entrance: layer(xN, x1, nozzleR, (x) => housing(x) - th),
    insert: layer(x1, x2, nozzleR, (x) => housing(x) - th),
    housing: layer(xN, x3, (x) => Math.max(housing(x) - th, x > x2 ? nozzleR(x) + tLin(x) : 0), housing),
    exitLiner: layer(x2, xE, nozzleR, (x) => nozzleR(x) + tLin(x)),
    exitShell: layer(x3, xE, (x) => nozzleR(x) + tLin(x), (x) => nozzleR(x) + tLin(x) + 0.034 * ro),
    boreR, nozzleR, xN, rN, xT, rT, xE, rE, xEnd, rAft,
    /** The outer, case-inner and insulation-inner lines as [x, radius], from the forward to the aft opening. */
    lines: { outer: pOut, caseIn: pCase, insIn: pIns },
  };
}
