// The six pictures of "How a motor works", the first chapter of Guide. In each of them the player moves one thing and the picture answers at once; until then it moves by itself. The numbers are those of
// src/lib/game/works.ts. A picture is a function of the time and of what is held: `v` where the player has put it, `soft` the same with a little delay, so that a pressure is seen to climb or fall.
import { EVEN, RUBBER, SHAPES, SHOWN, SMALL, THROAT, alongNozzle, behind, crossing, placeAt, pushOn, settleAt, shotOf, type Shape } from '../../lib/game/works.ts';
import { grainOd, propOf, type Firing, type MotorDesign } from '../../lib/game/motor.ts';
import { nozzlePath, oringOf, overall, piecesOf, sizeOf, solidsOf, type PartKey, type Pt } from '../../lib/game/outline.ts';
import { burnsAt, chargeAt } from '../../lib/game/scenery.ts';
import { INK, ease, during, firingOf, luck, mix, type Pens, type Stand } from '../scene.ts';
import { away, blend, figure, grip, lens, section, small, warm, wide } from './how-kit.ts';

/** What is moved: `v` its value, `soft` the value that follows it, `since` seconds since it last changed, `held` whether it is in the hand, and `mem` what the picture keeps for itself between two frames. */
export interface Held { v: number; soft: number; since: number; held: boolean; mem: Record<string, number> }
export interface Work {
  key: string; tab: string; title: string; words: string; alt: string;
  /** The one thing to move: its name, its range, and the choices if it is a choice. */
  label: string; from: number; to: number; step: number; start: number; picks?: string[]; unit?: string;
  /** The value that it has by itself after t seconds, until the player takes it. */
  self(t: number): number;
  /** What it comes to, for the line under the picture and for a screen reader. */
  read(v: number): string;
  draw(p: Pens, q: Held): void;
  /** Where the picture itself can be taken: the value for a point on the sheet, or null. `was`: where the hand came down. */
  pull?(x: number, y: number, q: Held, was: [number, number]): number | null;
  /** The lessons and pages of the website that go deeper. */
  more: { lesson?: string; page?: [slug: string, title: string] };
}
const kN = (v: number) => (v / 1000).toFixed(v < 9950 ? 1 : 0), ten = (v: number) => (Math.round(v / 10) * 10).toLocaleString('en-GB');
/** The stand that puts the place (x, r) of a motor at (cx, cy) on the sheet. */
const standAt = (d: MotorDesign, x: number, r: number, cx: number, cy: number, k: number): Stand => { const o = overall(d); return { x: cx - (x - (o.head + o.exitX) / 2) * k, y: cy + r * k, k }; };
/** The share of a firing after which a web of y mm has burned. */
const shareOf = (f: Firing, y: number) => { const a = f.frames, T = a[a.length - 1].t; let i = 0; while (i < a.length - 2 && a[i + 1].y < y) i++; return Math.min(1, Math.max(0, (a[i].t + ((a[i + 1].t - a[i].t) * (y - a[i].y)) / (a[i + 1].y - a[i].y || 1)) / T)); };
/** The burning surface after a web of y mm, against that at the start. */
const surface = (f: Firing, y: number) => { const s = f.bb.steps; let i = 0; while (i < s.length - 2 && s[i + 1].y < y) i++; const k = Math.min(1, Math.max(0, (y - s[i].y) / (s[i + 1].y - s[i].y || 1))); return (s[i].burnArea + k * (s[i + 1].burnArea - s[i].burnArea)) / s[0].burnArea; };
const thrusts = (f: Firing): Pt[] => f.frames.map((q) => [q.t, q.F / 1000]);

// ---- 1. the parts ----
const MOVE: Partial<Record<PartKey, number>> = { plug: -105, closure: 70, throat: 119, cone: 175, seal: 42 }; // units, as the pen draws them apart
const hold1 = (u: number): Stand => ({ x: mix(300, 296, u), y: mix(182, 150, u), k: mix(0.455, 0.52, u), apart: 0.62 * (1 - u) });
/** Where a name points: x and r in mm, and where the word stands while the parts lie apart. */
const NAMES: Record<string, (d: MotorDesign) => [x: number, r: number, tx: number, ty: number]> = {
  plug: (d) => [overall(d).head + 14, -20, 92, 296], case: (d) => [-0.24 * d.grainLength, d.caseOd / 2, 128, 70], insulation: (d) => [-d.grainLength / 2 - 24, -d.caseOd / 2 + 22, 222, 296], charge: () => [60, 66, 284, 70],
  seal: (d) => [oringOf(d).x * sizeOf(d), oringOf(d).r * sizeOf(d), 420, 70], closure: (d) => [d.grainLength / 2 + 40, -88, 404, 296], throat: (d) => [nozzlePath(d).throatX, 30, 534, 70], cone: (d) => [overall(d).exitX - 40, -44, 530, 296],
};
const taps: { i: number; x: number; y: number; w: number; h: number }[] = []; // where the names were drawn last
const parts: Work = {
  key: 'parts', tab: 'The parts', title: 'What it is made of', words: 'Eight parts, and none of them moves. Press one: it lights up and says what it does.', alt: 'A rocket motor cut open, with its parts drawn apart and named: front plug, case, insulation, charge, seal, closure, throat and exit cone. The part that is chosen lights up and shows what it does.',
  label: 'Part', from: -1, to: SHOWN.length - 1, step: 1, start: -1, picks: ['All', ...SHOWN.map((q) => q[1])],
  self: (t) => { const u = t % 38; return u < 5 ? -1 : Math.min(SHOWN.length - 1, Math.floor((u - 5) / 4)); }, read: () => '',
  draw(p, q) {
    const d = SMALL, key = q.v < 0 ? null : SHOWN[q.v][0], open = q.v < 0, since = q.mem.open === (open ? 1 : 0) ? p.t - q.mem.at : 0; if (since === 0 || since < 0) { q.mem.open = open ? 1 : 0; q.mem.at = Number.isFinite(q.since) ? p.t : -1e9; }
    const w = Number.isFinite(q.since) ? ease(p.t - q.mem.at, 0, 0.9) : 1, u = open ? 1 - w : w, k = wide(p), s = hold1(u), on = p.t - q.mem.at > 0.5 || w === 1; p.sheet(); const loop = (p.t * 0.13) % 1, m = p.motor(d, { ...s, burn: key && u > 0.96 ? (key === 'charge' ? 0.04 + 0.9 * loop : 0.34) : null, gas: key ? 0.92 * ease(u, 0.96, 1) : 0, lit: key ? [key, 'charge'] : undefined, hush: 0.32 });
    if (key && key !== 'charge') { const r = 42 + (m.b?.y ?? 0), R = grainOd(d) / 2; p.g.fillStyle = 'rgba(23,25,27,0.68)'; for (const e of [1, -1]) p.g.fillRect(m.X(-d.grainLength / 2), Math.min(m.Y(e * r), m.Y(e * R)), d.grainLength * s.k, (R - r) * s.k); } // the charge steps back, and the gas does not shine through it
    if (key && u > 0.96) p.jet(m.exit - 2, s.y, m.exitR * 0.92, 0.75 * ease(p.t - q.mem.at, 0.8, 1.5) || (w === 1 && !Number.isFinite(q.since) ? 0.75 : 0), 116);
    if (s.apart! > 0.03 && (!key || key === 'seal')) p.at(Math.min(1, s.apart! * 4), () => { const o = oringOf(d), X = m.X(o.x * sizeOf(d)) + 42 * s.apart!, r = o.r * sizeOf(d), g = p.g; for (const [w, tone] of [[6, '#c9cdd0'], [4, '#34383c']] as const) { g.strokeStyle = tone; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(X, m.Y(r)); g.lineTo(X, m.Y(-r)); g.stroke(); } g.lineCap = 'butt'; }); // the ring from the side: too thin to be seen as it is
    taps.length = 0; if (open) SHOWN.forEach(([part, name], i) => { const [x, r, tx, ty] = NAMES[part](d), show = Number.isFinite(q.since) ? ease(p.t - q.mem.at, 0.5 + 0.12 * i, 0.9 + 0.12 * i) : 1; p.note(name, m.X(x) + (MOVE[part] ?? 0) * s.apart!, m.Y(r), tx, ty + (ty > 180 ? 6 * (k - 1) : -8 * (k - 1)), { size: 15 * k, show }); taps.push({ i, x: tx, y: ty - 6, w: 58 * k, h: 26 }); });
    if (!key || !on) return; const beat = (i: number) => (p.t * 0.9 + i * 0.137) % 1, show = Number.isFinite(q.since) ? ease(q.since, 0.1, 0.5) : 1, R = d.caseOd / 2, L = d.grainLength / 2, y0 = s.y, tone = INK.hot;
    const name = (x: number, r: number, tx: number, ty: number) => p.note(SHOWN[q.v][1], m.X(x), m.Y(r), tx, ty, { size: 17 * Math.min(k, 1.3), show }); const push = (i: number, x0: number, ya: number, x1: number, yb: number, width = 3, dark = false) => p.at(show * during(beat(i), 0, 1, 0.3), () => p.arrow(x0, ya, mix(x0, x1, 0.45 + 0.55 * beat(i)), mix(ya, yb, 0.45 + 0.55 * beat(i)), { tone: dark ? '#8f3d0e' : tone, width }));
    if (key === 'plug') { name(m.d ? overall(d).head + 20 : 0, 16, 92, 58); for (let i = 0; i < 5; i++) { const r = (i - 2) * 34; push(i, m.X(-L - 4), m.Y(r), m.X(-L - 46), m.Y(r)); } p.at(show, () => p.arrow(m.head - 6, y0, m.head - 52, y0, { tone: INK.acc, width: 9 })); p.at(show, () => figure(p, 'Push on the vehicle, up to', kN(Math.max(...shotOf(d).frames.map((v) => v.F))), 'kN', 40, 322, { tone: INK.acc })); }
    if (key === 'case') { name(-60, R, 210, 48); for (let i = 0; i < 9; i++) for (const e of [1, -1]) push(i, m.X(-L + 20 + i * 62), m.Y(e * (R + 5)), m.X(-L + 20 + i * 62), m.Y(e * (R + 56))); p.at(show, () => figure(p, 'Highest pressure of the gas', shotOf(d).peak.toFixed(1), 'MPa', 40, 322)); }
    if (key === 'charge') { name(-70, 72, 180, 48); const b = burnsAt(firingOf(d), 0.04 + 0.9 * loop); p.at(show, () => { section(p, d, 116, 282, 58, b.y, { glow: 0.9, ghost: true }); p.text('It burns from the hole outwards', 200, 288, { size: 15 * Math.min(k, 1.25), tone: INK.hot }); p.text('Cut across', 200, 268, { size: 13 * k, tone: INK.muted }); }); }
    if (key === 'closure') { name(L + 66, 84, 500, 48); for (let i = 0; i < 3; i++) for (const e of [1, -1]) push(i, m.X(L - 34), m.Y(e * (26 + 24 * i)), m.X(L + 66 - 18 * i), m.Y(e * (26 + 24 * i)), 4, true); p.at(show, () => figure(p, 'The gas pushes it with the weight of', pushOn(d).toFixed(0), 'tonnes', 40, 322)); }
    if (key === 'insulation') { name(-120, R - 4, 190, 48); const b = behind(d.endInsulation!), T = b.rows[b.times.findIndex((v) => v >= b.end)], n = T.length - 1, X = 470, Y = 276, y1 = Y - 22, mm = 6, steel = y1 + b.t * mm, g = p.g; // the wall in the burn, with its real temperatures
      lens(p, X, Y, 76, m.X(L + 12), m.Y(-R + 5), 11, () => { const G = g.createLinearGradient(0, Y - 76, 0, y1); G.addColorStop(0, '#ffdca4'); G.addColorStop(1, '#ffa94e'); g.fillStyle = G; g.fillRect(X - 76, Y - 76, 152, y1 - Y + 76); for (let i = 0; i < n; i++) { g.fillStyle = warm((T[i] + T[i + 1]) / 2); g.fillRect(X - 76, y1 + (i * (b.t + b.wall) * mm) / n, 152, ((b.t + b.wall) * mm) / n + 0.7); } g.fillStyle = '#a9b4bc'; g.fillRect(X - 76, steel, 152, b.wall * mm); g.fillStyle = '#202224'; g.fillRect(X - 76, steel + b.wall * mm, 152, 80); for (let i = 0; i < 5; i++) push(i, X - 56 + 28 * i, Y - 64, X - 56 + 28 * i, y1 + 10, 4, true); }, show);
      p.at(show, () => { p.text('Hot gas', 384, Y - 40, { size: 14 * k, tone: INK.hot, align: 'right' }); p.text('Rubber', 384, y1 + 28, { size: 14 * k, align: 'right' }); p.text('Case', 384, steel + 9, { size: 14 * k, tone: '#b9c4cc', align: 'right' }); }); }
    if (key === 'seal') { const o = oringOf(d), x = o.x * sizeOf(d), r = o.r * sizeOf(d); name(x, r, 330, 48); lens(p, 500, 268, 78, m.X(x), m.Y(-r), 10, () => { p.motor(d, { ...standAt(d, x, -r, 500, 268, 7), burn: 0.34, gas: 0.9, hush: 1 }); const c = o.section * sizeOf(d) * 7; p.g.fillStyle = '#16181a'; p.g.strokeStyle = '#fff'; p.g.lineWidth = 1.6; p.g.beginPath(); p.g.ellipse(500, 268, c * 1.06, c * 0.94, 0, 0, 7); p.g.fill(); p.g.stroke(); for (let i = 0; i < 3; i++) push(i, 440, 246 + 10 * i, 472, 252 + 8 * i, 3); }, show); p.at(show, () => { p.text('The ring stands in a groove', 404, 268, { size: 14 * k, align: 'right' }); p.text('between closure and case', 404, 268 + 19 * k, { size: 14 * k, tone: INK.muted, align: 'right' }); }); }
    if (key === 'throat' || key === 'cone') { const { throatX, exitX } = nozzlePath(d), at = key === 'throat', x = at ? throatX : (throatX + exitX) / 2 + 6, big = at ? 2.3 : 1.12; if (at) name(x, 26, 420, 48); else name(x, 40, 440, 48);
      lens(p, 330, 268, 80, m.X(x), y0, at ? 17 : 36, () => { const l = p.motor(d, { ...standAt(d, x, 0, 330, 268, big), burn: 0.34, gas: 0.95, lit: ['throat', 'cone'], hush: 0.6 }); if (!at) p.jet(l.exit - 2, 268, l.exitR * 0.92, 0.7, 200); if (at) for (const e of [1, -1]) for (let i = 0; i < 2; i++) push(i, 272 - 16 * i, 268 + e * (54 - 20 * i), 306, 268 + e * (17 - 8 * i), 4, true); else [0, 1, 2].forEach((i) => p.at(show, () => { const X = 268 + i * 34, n = 12 + 14 * i; p.arrow(X, 268, X + n * (0.8 + 0.2 * Math.sin(p.t * 5 - i)), 268, { tone: '#2b5f96', width: 4 }); })); }, show);
      p.at(show, () => (at ? figure(p, 'Width', d.throatD.toFixed(1), 'mm', 226, 280, { align: 'right' }) : figure(p, 'Speed at the exit', `${(placeAt(d, 1).v / 1000).toFixed(1)}`, 'km/s', 226, 280, { align: 'right' }))); }
  },
  pull(x, y, q, was) {
    if (Math.hypot(x - was[0], y - was[1]) > 6) return null; const d = SMALL; if (q.v < 0) { const n = taps.find((a) => Math.abs(x - a.x) < a.w && Math.abs(y - a.y) < a.h); if (n) return n.i; }
    const s = hold1(q.v < 0 ? 0 : 1), o = overall(d), mid = (o.head + o.exitX) / 2, size = sizeOf(d); let best = 9, at = -1;
    const see = (part: PartKey, line: Pt[]) => { const i = SHOWN.findIndex((a) => a[0] === part); if (i < 0) return; const n = away(line, x, y); if (n < best) { best = n; at = i; } };
    for (const z of solidsOf(d)) for (const e of [1, -1]) see(z.part, z.outline.map(([a, r]): Pt => [s.x + (a * size - mid) * s.k + (MOVE[z.part] ?? 0) * (s.apart ?? 0), s.y - e * r * size * s.k])); if (best > 0) for (const c of chargeAt(d, 0)) see('charge', c.line.map(([a, r]): Pt => [s.x + (a - mid) * s.k, s.y - r * s.k])); return at === q.v ? -1 : at;
  },
  more: { page: ['motor/hardware', 'Motor hardware'] },
};

// ---- 2. it burns from the hole outwards ----
const B2 = { x: 246, y: 226, w: 352, h: 98 }, S2: Stand = { x: 262, y: 104, k: 0.54 };
const outwards: Work = {
  key: 'burn', tab: 'The burn', title: 'It burns from the hole outwards', words: 'Drag the flame. The hole grows, so more surface burns, more gas is made, and the thrust climbs.', alt: 'The motor cut along and cut across. The flame starts on the wall of the hole and moves outwards to the case, while a curve of the thrust climbs.',
  label: 'Time of the burn', from: 0, to: 1, step: 0.005, start: 0.45, self: (t) => Math.min(1, Math.max(0, ((t % 13) - 1) / 10)),
  read(v) { const f = shotOf(SMALL), b = burnsAt(f, v); return `${b.t.toFixed(1)} s: thrust ${kN(b.F)} kN, burning surface × ${surface(f, b.y).toFixed(1)}`; },
  draw(p, q) {
    const d = SMALL, f = firingOf(d), k = wide(p), few = small(p), u = q.v, T = f.frames[f.frames.length - 1].t, Fm = Math.max(...f.frames.map((v) => v.F)), over = u >= 0.999; p.sheet();
    const m = p.motor(d, { ...S2, burn: Math.min(u, 0.9999), ...(over ? { gas: 0 } : {}) }), b = m.b!; if (!over) p.jet(m.exit - 2, S2.y, m.exitR * 0.92, b.F / Fm, 150);
    section(p, d, 112, 272, 66, b.y, { glow: over ? 0 : Math.max(0.35, m.glow), ghost: true, lines: [0.2, 0.4, 0.6, 0.8].map((s) => burnsAt(f, s).y) }); if (!few) { p.text('Cut across', 112, 354, { size: 13, tone: INK.muted, align: 'center' }); p.text('Cut along', 40, 30, { size: 13, tone: INK.muted }); }
    p.plot(B2, thrusts(f), { x: T, y: (1.12 * Fm) / 1000, to: u, ghost: thrusts(f), tone: INK.c2 }); p.text('Thrust', B2.x, B2.y - 10, { size: 13 * k, tone: INK.muted }); p.text(few ? `${T.toFixed(0)} s` : `Time, ${T.toFixed(1)} s in all`, B2.x + B2.w, B2.y + B2.h + 17 * Math.min(k, 1.2), { size: 13 * k, tone: INK.muted, align: 'right' });
    const X = B2.x + u * B2.w, Y = B2.y + B2.h - (b.F / (1.12 * Fm)) * B2.h, right = u < 0.62; if (!over) p.text(`${kN(b.F)} kN`, X + (right ? 14 : -14), Y + (right ? 22 : -8), { size: 20 * Math.min(k, 1.3), title: true, align: right ? 'left' : 'right' }); else p.text('Burnt out', X - 14, Y - 8, { size: 18 * Math.min(k, 1.3), title: true, align: 'right' });
    if (!few) p.note('Burning surface', m.X(40), m.Y(-(40 + b.y)), 330, 190, { show: over ? 0 : 1, tone: INK.hot, sub: `${surface(f, b.y).toFixed(1)} times that at the start` });
    if (!over) grip(p, m.X(-110), m.Y(40 + b.y), 'y', q.held);
  },
  pull(x, y, q, was) { const f = firingOf(SMALL); if (was[1] > 196 && was[0] > 200) return Math.min(1, Math.max(0, (x - B2.x) / B2.w)); if (was[1] > 196) { const r = Math.hypot(x - 112, y - 272) / 0.66; return shareOf(f, r - 40); } const r = Math.abs(y - S2.y) / S2.k; return shareOf(f, r - 40); },
  more: { lesson: 'port', page: ['motor/propellant-grain', 'Propellant grain'] },
};

// ---- 3. the shape of the hole makes the curve ----
const KINDS: Shape[] = ['round', 'star', 'slots', 'end'], B3 = { x: 304, y: 96, w: 300, h: 196 };
const SAYS: Record<Shape, string> = { round: 'The hole grows, and the push grows with it.', star: 'The points burn away while the hole grows. The two cancel, so the push stays level.', slots: 'Deep cuts give much surface at once: a hard push first, and then it fades.', end: 'It burns from one end to the other, like a candle: a weak push that lasts long.' };
const shapes: Work = {
  key: 'shape', tab: 'The hole', title: 'The shape of the hole makes the curve', words: 'The same case and the same propellant. Only the shape of the hole (port) is another one.', alt: 'The charge cut across while it burns, beside the curve of its thrust. A round hole makes a push that climbs, a star a level push, deep slots a hard push that fades, and a charge without a hole a weak push that lasts long.',
  label: 'Shape of the hole', from: 0, to: 3, step: 1, start: 0, picks: ['Round', 'Star', 'Slots', 'No hole'], self: (t) => Math.floor((t % 32) / 8),
  read(v) { const f = shotOf(SHAPES[KINDS[v]]); return `${SAYS[KINDS[v]]} Up to ${kN(Math.max(...f.frames.map((q) => q.F)))} kN, and over after ${f.burnTime.toFixed(f.burnTime < 20 ? 1 : 0)} s.`; },
  draw(p, q) {
    const d = SHAPES[KINDS[q.v]], f = firingOf(d), k = wide(p), few = small(p), T = f.frames[f.frames.length - 1].t, Fm = Math.max(...f.frames.map((v) => v.F)), still = !Number.isFinite(q.since), run = still ? 0.42 : Math.min(1, Math.max(0, (((q.since - 0.5) % 8) + 0) / 6.4)), u = still ? run : q.since < 0.5 ? 0 : run, b = burnsAt(f, Math.min(u, 0.9999)), glow = u >= 1 ? 0 : (0.45 + 0.55 * Math.min(1, b.p / f.peak)) * (b.F > 0.02 * Fm ? 1 : 0.2); p.sheet();
    p.at(still ? 1 : ease(q.since, 0, 0.45), () => { section(p, d, 140, 134, 104, b.y, { glow: q.since < 0.3 ? 0 : glow, lines: [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84].map((s) => burnsAt(f, s * (f.action / T)).y) });
      const m = p.motor(d, { x: 118, y: 302, k: 0.225, burn: q.since < 0.3 ? null : Math.min(u, 0.9999), ...(u >= 1 ? { gas: 0 } : {}) }); if (u < 1 && !(q.since < 0.3)) p.jet(m.exit - 1, 302, m.exitR * 0.92, b.F / Fm, 58); });
    p.plot(B3, f.frames.map((v): Pt => [v.t / T, v.F / Fm]), { x: 1, y: 1.12, to: u, ghost: f.frames.map((v): Pt => [v.t / T, v.F / Fm]), tone: INK.c2 }); const Y = B3.y + B3.h - B3.h / 1.12; p.g.strokeStyle = INK.line; p.g.lineWidth = 1; p.g.beginPath(); p.g.moveTo(B3.x - 4, Y); p.g.lineTo(B3.x + 4, Y); p.g.stroke();
    p.text('Thrust', B3.x, 40, { size: 13 * k, tone: INK.muted }); p.text(`${kN(Fm)} kN`, B3.x, 40 + 26 * Math.min(k, 1.25), { size: 25 * Math.min(k, 1.25), title: true }); p.text('Burn time', B3.x + B3.w, 40, { size: 13 * k, tone: INK.muted, align: 'right' }); p.text(`${T.toFixed(T < 20 ? 1 : 0)} s`, B3.x + B3.w, 40 + 26 * Math.min(k, 1.25), { size: 25 * Math.min(k, 1.25), title: true, align: 'right' });
    if (!few) p.text('Each curve is drawn as high and as wide as the frame.', B3.x + B3.w, B3.y + B3.h + 20, { size: 12.5, tone: INK.muted, align: 'right' });
  },
  more: { lesson: 'port', page: ['motor/propellant-grain', 'Propellant grain'] },
};

// ---- 4. pressure is a balance ----
const B4 = { x: 58, y: 212, w: 500, h: 116 }, TOP4 = { p: 21, m: 6 }, S4: Stand = { x: 262, y: 98, k: 0.52 };
/** The two pieces of the charge as whole blocks, with the gas in the gap between them. The flame is on the wall of the hole and on both ends. */
function blocks(p: Pens, d: MotorDesign, m: ReturnType<Pens['motor']>, y: number, glow: number) {
  const g = p.g, all = piecesOf(d, y), R = grainOd(d) / 2, r = 40 + y, a = `rgba(214,140,70,${0.35 + 0.5 * glow})`; for (const e of [1, -1]) { const y0 = Math.min(m.Y(e * r), m.Y(e * R)), h = Math.abs(m.Y(R) - m.Y(r)); g.fillStyle = '#4a2c14'; g.fillRect(m.X(all[0][1]) - 1, y0, m.X(all[1][0]) - m.X(all[0][1]) + 2, h); g.fillStyle = a; g.fillRect(m.X(all[0][1]) - 1, y0, m.X(all[1][0]) - m.X(all[0][1]) + 2, h);
    for (const [x0, x1] of all) { const G = g.createLinearGradient(0, m.Y(R), 0, m.Y(-R)); G.addColorStop(0, '#cf8d50'); G.addColorStop(1, '#96602f'); g.fillStyle = G; g.fillRect(m.X(x0), y0, m.X(x1) - m.X(x0), h); g.save(); g.globalCompositeOperation = 'lighter'; for (const [w, b] of [[9, 0.1], [5, 0.22], [2, 0.9]] as const) { g.beginPath(); g.moveTo(m.X(x0), m.Y(e * R)); g.lineTo(m.X(x0), m.Y(e * r)); g.lineTo(m.X(x1), m.Y(e * r)); g.lineTo(m.X(x1), m.Y(e * R)); g.strokeStyle = `rgba(255,${w > 4 ? 130 : 226},${w > 4 ? 40 : 170},${b * glow})`; g.lineWidth = w; g.stroke(); } g.restore(); } }
}
const balance: Work = {
  key: 'balance', tab: 'The pressure', title: 'Pressure is a balance', words: 'The flame makes gas, the throat lets it out. The pressure settles where the two are equal.', alt: 'The motor cut open over a plot of two lines against pressure: the gas that the flame makes, and the gas that the throat lets out. The pressure settles where they cross. A narrow throat moves the crossing to the right, up to the pressure at which the case bursts.',
  label: 'Throat', unit: 'mm', from: THROAT.from, to: THROAT.to, step: THROAT.step, start: THROAT.start, self: (t) => { const AT = [30, 26, 36, 21], n = Math.floor(t / 4.5), a = AT[(n + 3) % 4], b = AT[n % 4]; return n === 0 ? 30 : +(Math.round(2 * mix(a, b, ease(t % 4.5, 0, 1.4))) / 2).toFixed(1); },
  read(v) { const s = settleAt(v); return s.burst ? `The case bursts at ${s.p.toFixed(1)} MPa, before the pressure can settle.` : `The pressure goes up to ${s.p.toFixed(1)} MPa. The case holds ${s.holds.toFixed(1)} MPa.`; },
  draw(p, q) {
    const s = settleAt(q.v), k = wide(p), few = small(p), n = propOf(s.d).n, want = s.burst ? crossing(s) : s.p, now = want * (q.soft / q.v) ** (-2 / (1 - n)), broken = now >= s.holds, at = Math.min(now, s.holds); if (broken) q.mem.burst ??= p.t; else delete q.mem.burst; const since = broken ? (Number.isFinite(q.since) ? p.t - q.mem.burst : 2) : 0;
    p.sheet(); const f = firingOf(s.d), y = burnsAt(firingOf(EVEN), settleAt(EVEN.throatD).web).y, share = at / s.holds, m = p.motor(s.d, { ...S4, burn: shareOf(f, y), gas: broken ? Math.max(0.12, 1 - since * 1.6) : 0.3 + 0.7 * share }); blocks(p, s.d, m, y, m.glow); if (!broken || since < 0.6) p.jet(m.exit - 2, S4.y, m.exitR * 0.92, Math.min(1, 0.35 + 0.75 * share) * (broken ? 1 - since / 0.6 : 1), 150);
    if (broken) { const X = m.X(-30), g = p.g; for (const e of [1, -1]) { p.path([[X - 9, S4.y - e * 54], [X - 3, S4.y - e * 49], [X - 5, S4.y - e * 45], [X + 6, S4.y - e * 45], [X + 4, S4.y - e * 50], [X + 11, S4.y - e * 54]]); g.fillStyle = INK.back; g.fill(); g.save(); g.translate(X, S4.y - e * 50); g.rotate((-e * Math.PI) / 2); p.jet(0, 0, 9, Math.min(1, 0.45 + 0.6 * Math.max(0, 1 - since)), 74); g.restore(); } p.at(Math.max(0, 1 - since * 1.8), () => { const F = g.createRadialGradient(X, S4.y, 0, X, S4.y, 230); F.addColorStop(0, 'rgba(255,246,224,0.95)'); F.addColorStop(0.35, 'rgba(255,186,96,0.55)'); F.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = F; g.fillRect(0, 0, 640, 360); }); }
    else { const rt = (s.d.throatD / 2) * S4.k, X = m.X(nozzlePath(s.d).throatX); for (const e of [1, -1]) grip(p, X, S4.y - e * (rt + 24), 'y', q.held); if (!few) p.note(`Throat ${q.v.toFixed(1)} mm`, X, S4.y - rt - 43, 452, 24, { size: 15 }); }
    // gas made and gas let out, against pressure
    const g = p.g, X = (v: number) => B4.x + (v / TOP4.p) * B4.w, Y = (v: number) => B4.y + B4.h - (v / TOP4.m) * B4.h, line = (fn: (v: number) => number, tone: string) => { g.strokeStyle = tone; g.lineWidth = 2.4; g.beginPath(); for (let i = 0; i <= 80; i++) { const v = TOP4.p * (i / 80) ** 2; if (i) g.lineTo(X(v), Y(fn(v))); else g.moveTo(X(v), Y(fn(v))); } g.stroke(); };
    g.strokeStyle = INK.line; g.lineWidth = 1; g.beginPath(); g.moveTo(B4.x, B4.y - 8); g.lineTo(B4.x, B4.y + B4.h); g.lineTo(B4.x + B4.w, B4.y + B4.h); g.stroke(); g.save(); g.beginPath(); g.rect(B4.x, B4.y - 8, B4.w, B4.h + 8); g.clip(); g.fillStyle = 'rgba(255,143,121,0.09)'; g.fillRect(X(s.holds), B4.y - 8, B4.w, B4.h + 8); line(s.made, INK.c1); line(s.out, INK.c2); if (!broken && Math.abs(now - want) > 0.05) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(at), Y(s.made(at))); g.lineTo(X(at), Y(s.out(at))); g.stroke(); g.setLineDash([]); } g.restore();
    g.save(); g.setLineDash([6, 4]); g.strokeStyle = INK.bad; g.beginPath(); g.moveTo(X(s.holds), B4.y - 8); g.lineTo(X(s.holds), B4.y + B4.h); g.stroke(); g.restore(); p.text(`${few ? 'Bursts at' : 'The case bursts at'} ${s.holds.toFixed(1)} MPa`, B4.x + B4.w, B4.y - 15, { size: 13 * k, tone: INK.bad, align: 'right' });
    p.text('Gas made', B4.x + 6, Y(s.made(few ? 4 : 2.6)) - 9, { size: 14 * k, tone: '#f0a066', bold: true }); const e = Math.min(TOP4.p * 0.96, (TOP4.m * 0.93) / s.out(1)); { const lo = e > TOP4.p * (few ? 0.72 : 0.6), on = few ? 4.6 : 8.6; p.text('Gas let out', X(lo ? on : e) + (lo ? 0 : 10), lo ? Y(s.out(on)) + 20 * k : Math.max(B4.y + 8, Y(s.out(e)) + 4), { size: 14 * k, tone: INK.acc, bold: true }); }
    g.fillStyle = broken ? INK.bad : '#fff'; g.beginPath(); g.arc(X(at), Y(s.made(at)), 5, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(at), Y(s.made(at))); g.lineTo(X(at), B4.y + B4.h); g.stroke(); const size = 20 * Math.min(k, 1.3), wideP = at > 12.4 && !broken; p.text(broken ? 'Burst' : `${at.toFixed(1)} MPa`, X(at) + (wideP || broken ? -8 : 8), B4.y + B4.h - 8, { size, title: true, tone: broken ? INK.bad : INK.ink, align: wideP || broken ? 'right' : 'left' }); p.text(few ? 'Pressure' : 'Pressure in the motor', B4.x + B4.w, B4.y + B4.h + 17 * Math.min(k, 1.2), { size: 13 * k, tone: INK.muted, align: 'right' });
  },
  pull(_x, y, _q, was) { return was[1] < 190 ? Math.min(THROAT.to, Math.max(THROAT.from, Math.round(((2 * Math.max(0, Math.abs(y - S4.y) - 24)) / S4.k) * 2) / 2)) : null; },
  more: { lesson: 'throat', page: ['motor/nozzle', 'Nozzle design'] },
};

// ---- 5. the nozzle turns pressure into speed ----
const S5 = { k: 1.9, y: 118, x0: 34 }, B5 = { y: 246, h: 82 };
/** Slower than sound in fire, as fast as sound pale, faster in blue: pressure turns into speed. */
const machTone = (M: number, top: number) => (M < 1 ? blend('#e0661f', '#ffe6c4', M) : blend('#ffe6c4', '#3f86d6', (M - 1) / (top - 1)));
let drift: { d: MotorDesign; at: number[]; all: number } | null = null; /** How far along a bit of gas is after a share of its way, by time and not by length: it spends most of the time in the slow part. */
const driftOf = (d: MotorDesign) => { if (drift?.d === d) return drift; const { at } = alongNozzle(d), sum = [0]; for (let i = 1; i < at.length; i++) sum.push(sum[i - 1] + 1 / ((at[i].v + at[i - 1].v) / 2) ** 0.75); return (drift = { d, at: sum, all: sum[sum.length - 1] }); };
const speed: Work = {
  key: 'nozzle', tab: 'The nozzle', title: 'The nozzle turns pressure into speed', words: 'Move along the nozzle. The gas gives up pressure and speeds up: at the throat it is as fast as sound.', alt: 'The nozzle cut open. The gas goes slowly before the throat, reaches the speed of sound in it, and leaves the cone at three times the speed of sound, while its pressure falls to nearly that of the air.',
  label: 'Place along the nozzle', from: 0, to: 1, step: 0.005, start: 0.46, self: (t) => { const u = (t % 16) / 8; return ease(u < 1 ? u : 2 - u, 0.04, 0.96); },
  read(v) { const q = placeAt(SMALL, v); return `Mach ${q.M.toFixed(q.M < 0.1 ? 2 : 1)}: ${ten(q.v)} m/s. The pressure there is ${q.p.toFixed(q.p < 1 ? 2 : 1)} MPa.`; },
  draw(p, q) {
    const d = SMALL, { at, throat, pc } = alongNozzle(d), g = p.g, k = wide(p), few = small(p), a = at[0], z = at[at.length - 1], X = (x: number) => S5.x0 + (x - a.x) * S5.k, here = placeAt(d, q.v), hx = X(here.x), top = z.M, x1 = X(z.x); p.sheet();
    g.save(); g.beginPath(); g.rect(0, 0, 640, 214); g.clip(); p.motor(d, { ...standAt(d, a.x, 0, S5.x0, S5.y, S5.k), burn: null, hush: 1 });
    for (let i = 0; i < at.length - 1; i++) { const u = at[i], v = at[i + 1]; g.fillStyle = machTone((u.M + v.M) / 2, top); g.beginPath(); g.moveTo(X(u.x), S5.y - u.r * S5.k); g.lineTo(X(v.x) + 1.2, S5.y - v.r * S5.k); g.lineTo(X(v.x) + 1.2, S5.y + v.r * S5.k); g.lineTo(X(u.x), S5.y + u.r * S5.k); g.fill(); } g.fillStyle = machTone(0, top); g.fillRect(0, S5.y - a.r * S5.k, S5.x0, 2 * a.r * S5.k); // the end of the charge room
    const D = driftOf(d); for (let i = 0; i < 90; i++) { const s = ((p.t * 0.16 + luck(i)) % 1) * D.all; let j = 0; while (j < D.at.length - 2 && D.at[j + 1] < s) j++; const e = (s - D.at[j]) / (D.at[j + 1] - D.at[j]), x = at[j].x + e * (at[j + 1].x - at[j].x), r = (luck(i, 1) - 0.5) * 1.86 * at[j].r, l = 2 + 30 * (at[j].v / z.v) ** 1.3; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(X(x), S5.y - r * S5.k, l, 1.5); }
    { const G = g.createLinearGradient(x1, 0, 640, 0), r = z.r * S5.k; G.addColorStop(0, '#3f86d6'); G.addColorStop(1, 'rgba(63,134,214,0.05)'); g.fillStyle = G; g.beginPath(); g.moveTo(x1, S5.y - r); g.lineTo(640, S5.y - r * 1.16); g.lineTo(640, S5.y + r * 1.16); g.lineTo(x1, S5.y + r); g.fill(); for (let i = 0; i < 16; i++) { const v = (p.t * 1.9 + luck(i, 5)) % 1; g.fillStyle = `rgba(255,255,255,${0.75 * (1 - v)})`; g.fillRect(x1 + v * 130, S5.y + (luck(i, 6) - 0.5) * 2 * r, 32, 1.5); } } g.restore(); // the jet goes on as fast as it left
    const tx = X(a.x + throat * (z.x - a.x)); p.text(few ? 'Throat' : 'Throat: Mach 1', tx + 7, B5.y - 14, { size: 13 * k, tone: INK.muted });
    // pressure and speed, one under the other's place
    const Y = (v: number) => B5.y + B5.h * (1 - v), curve = (f: (q: (typeof at)[number]) => number, tone: string) => { g.strokeStyle = tone; g.lineWidth = 2.4; g.beginPath(); at.forEach((v, i) => (i ? g.lineTo(X(v.x), Y(f(v))) : g.moveTo(X(v.x), Y(f(v))))); g.stroke(); };
    g.strokeStyle = INK.line; g.lineWidth = 1; g.beginPath(); g.moveTo(S5.x0, B5.y + B5.h); g.lineTo(x1, B5.y + B5.h); g.stroke(); g.save(); g.setLineDash([3, 4]); g.beginPath(); g.moveTo(tx, 216); g.lineTo(tx, B5.y + B5.h); g.stroke(); g.restore(); curve((v) => v.p / pc, INK.c1); curve((v) => v.v / z.v, INK.c2);
    p.text('Pressure', S5.x0 + 6, B5.y - 8, { size: 14 * k, tone: '#f0a066', bold: true }); p.text('Speed', x1, B5.y - 8, { size: 14 * k, tone: INK.acc, bold: true, align: 'right' });
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(hx, S5.y - here.r * S5.k); g.lineTo(hx, B5.y + B5.h); g.stroke(); for (const [v, tone] of [[here.p / pc, INK.c1], [here.v / z.v, INK.c2]] as const) { g.fillStyle = '#fff'; g.strokeStyle = tone; g.lineWidth = 2; g.beginPath(); g.arc(hx, Y(v), 4.2, 0, 7); g.fill(); g.stroke(); } grip(p, hx, S5.y, 'x', q.held);
    const s = Math.min(k, 1.2), rx = 622; p.text(`Mach ${here.M.toFixed(here.M < 0.1 ? 2 : 1)}`, rx, 256, { size: 26 * s, title: true, align: 'right' }); p.text(`${ten(here.v)} m/s`, rx, 256 + 26 * s, { size: 19 * s, title: true, tone: INK.acc, align: 'right' }); p.text(`${here.p.toFixed(here.p < 1 ? 2 : 1)} MPa`, rx, 256 + 50 * s, { size: 19 * s, title: true, tone: '#f0a066', align: 'right' });
  },
  pull(x) { const { at } = alongNozzle(SMALL), a = at[0], z = at[at.length - 1]; return Math.min(1, Math.max(0, ((x - S5.x0) / S5.k) / (z.x - a.x))); },
  more: { page: ['motor/nozzle', 'Nozzle design'] },
};

// ---- 6. the insulation keeps the case cool ----
const MM = 17, B6 = { x: 352, y: 92, w: 256, h: 196 }, END6 = 300, WALL = { x: 292, y0: 128, y1: 318 }; // MM: units for each mm of the wall. WALL.x: the outside of the case
/** The clock of the picture: the burn takes a third of it, and the five minutes after it the rest. */
const clock = (t: number, burn: number) => { const u = Math.min(1, (t % 13) / 10.5); return u < 0.28 ? (u / 0.28) * burn : burn + (END6 - burn) * ((u - 0.28) / 0.72) ** 1.7; };
const heat: Work = {
  key: 'heat', tab: 'The heat', title: 'Rubber keeps the case cool', words: 'The gas is hotter than melted steel. The insulation has to hold the heat back until long after the burn.', alt: 'The wall at the nozzle end, cut and drawn large: hot gas, rubber, steel. Heat creeps through the rubber, and a curve shows how hot the case gets. With thin rubber it passes its limit after the burn.',
  label: 'Insulation', unit: 'mm', from: RUBBER.from, to: RUBBER.to, step: RUBBER.step, start: RUBBER.start, self: (t) => [8, 3][Math.floor(t / 13) % 2],
  read(v) { const b = behind(v); return `The case gets to ${b.peak.toFixed(0)} °C, ${b.when > b.end + 1 ? `${b.when < 90 ? `${b.when.toFixed(0)} s` : `${(b.when / 60).toFixed(0)} minutes`} after ignition` : 'during the burn'}. Its limit is ${b.limit} °C.`; },
  draw(p, q) {
    const b = behind(q.v), g = p.g, k = wide(p), few = small(p), sec = Number.isFinite(q.since) ? clock(q.since, b.end) : Math.min(END6, b.when), ok = b.peak <= b.limit, d = SMALL, thick = b.t + b.wall, x0 = WALL.x - thick * MM, steel = WALL.x - b.wall * MM, now = b.metal(sec); p.sheet();
    let i = 0; while (i < b.times.length - 2 && b.times[i + 1] < sec) i++; const j = Math.min(1, Math.max(0, (sec - b.times[i]) / (b.times[i + 1] - b.times[i] || 1))), row = b.rows[i], next = b.rows[i + 1], T = (n: number) => row[n] + j * (next[n] - row[n]), N = row.length - 1, burning = sec < b.end, h_ = WALL.y1 - WALL.y0;
    // where it is
    const m = p.motor(d, { x: 150, y: 62, k: 0.29, burn: burning ? Math.min(0.999, sec / b.end) : 0.9999, gas: burning ? 0.8 : 0 }); if (burning) p.jet(m.exit - 1, 62, m.exitR * 0.92, 0.6, 60); const px = m.X(d.grainLength / 2 + 14), py = m.Y(-d.caseOd / 2 + 4); g.strokeStyle = INK.acc; g.lineWidth = 1; g.strokeRect(px - 8, py - 7, 16, 14); g.beginPath(); g.moveTo(px - 8, py + 7); g.lineTo(38, WALL.y0); g.moveTo(px + 8, py + 7); g.lineTo(WALL.x + 32, WALL.y0); g.stroke();
    // the wall, large
    g.save(); g.beginPath(); g.rect(38, WALL.y0, WALL.x + 32 - 38, h_); g.clip(); g.fillStyle = '#202224'; g.fillRect(38, WALL.y0, 400, h_); if (burning) { const G = g.createLinearGradient(38, 0, x0, 0); G.addColorStop(0, '#fff0cf'); G.addColorStop(1, '#ffb45c'); g.fillStyle = G; g.fillRect(38, WALL.y0, x0 - 38, h_); for (let n = 0; n < 40; n++) { const Y = WALL.y0 + h_ * ((luck(n) + p.t * (0.5 + 0.4 * luck(n, 1))) % 1); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(40 + luck(n, 2) * (x0 - 44), Y, 1.4, 14); } }
    for (let n = 0; n < N; n++) { g.fillStyle = warm((T(n) + T(n + 1)) / 2); g.fillRect(x0 + (thick * MM * n) / N, WALL.y0, (thick * MM) / N + 0.7, h_); } g.fillStyle = 'rgba(150,165,176,0.42)'; g.fillRect(steel, WALL.y0, b.wall * MM, h_); g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1; g.beginPath(); for (const x of [x0, steel, WALL.x]) { g.moveTo(x, WALL.y0); g.lineTo(x, WALL.y1); } g.stroke(); g.restore(); g.strokeStyle = INK.acc; g.strokeRect(38, WALL.y0, WALL.x + 32 - 38, h_);
    const lab = (s: string, x: number, tone: string, align: CanvasTextAlign = 'center') => p.text(s, x, WALL.y1 + 17 * Math.min(k, 1.25), { size: 14 * Math.min(k, 1.35), tone, align }); if (x0 > 74) lab('Gas', (38 + x0) / 2, INK.hot); lab('Rubber', (x0 + steel) / 2, INK.ink); lab('Case', WALL.x - 6, '#b9c4cc', few ? 'left' : 'center'); grip(p, x0, WALL.y0 + h_ / 2, 'x', q.held); if (!few) p.text(`${b.t.toFixed(1)} mm`, (x0 + steel) / 2, WALL.y0 + 20, { size: 15, bold: true, align: 'center', tone: '#fff' });
    // how hot the case gets
    const top = 380, X = (s: number) => B6.x + (Math.min(s, END6) / END6) ** 0.6 * B6.w, Y = (v: number) => B6.y + B6.h * (1 - v / top); g.strokeStyle = INK.line; g.lineWidth = 1; g.beginPath(); g.moveTo(B6.x, B6.y); g.lineTo(B6.x, B6.y + B6.h); g.lineTo(B6.x + B6.w, B6.y + B6.h); g.stroke(); g.fillStyle = 'rgba(255,138,61,0.10)'; g.fillRect(B6.x, B6.y, X(b.end) - B6.x, B6.h);
    for (const [s, name] of [[b.end, few ? '' : 'Burn ends'], [60, '1 min'], [180, '3 min']] as const) { g.strokeStyle = INK.line; g.beginPath(); g.moveTo(X(s), B6.y + B6.h); g.lineTo(X(s), B6.y + B6.h + 5); g.stroke(); p.text(name, X(s), B6.y + B6.h + 19 * Math.min(k, 1.2), { size: 12.5 * k, tone: INK.muted, align: 'center' }); }
    g.fillStyle = 'rgba(255,143,121,0.08)'; g.fillRect(B6.x, B6.y, B6.w, Y(b.limit) - B6.y); g.save(); g.setLineDash([6, 4]); g.strokeStyle = INK.bad; g.beginPath(); g.moveTo(B6.x, Y(b.limit)); g.lineTo(B6.x + B6.w, Y(b.limit)); g.stroke(); g.restore(); p.text(`Limit ${b.limit} °C`, B6.x + B6.w, Y(b.limit) - 6, { size: 13 * k, tone: INK.bad, align: 'right' });
    const draw = (to: number) => { g.beginPath(); for (let n = 0; n <= 120; n++) { const s = END6 * (n / 120) ** (1 / 0.6); if (s > to) { g.lineTo(X(to), Y(b.metal(to))); break; } if (n) g.lineTo(X(s), Y(b.metal(s))); else g.moveTo(X(0), Y(b.metal(0))); } g.stroke(); }; g.save(); g.setLineDash([4, 4]); g.strokeStyle = '#8b8f92'; g.lineWidth = 1.3; draw(END6); g.restore(); g.strokeStyle = ok ? INK.good : INK.bad; g.lineWidth = 2.6; draw(sec); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(sec), Y(now), 4.4, 0, 7); g.fill();
    p.text('The case', B6.x, 40, { size: 13 * k, tone: INK.muted }); const s2 = 25 * Math.min(k, 1.2); p.text(`${now.toFixed(0)} °C`, B6.x, 40 + s2 * 1.05, { size: s2, title: true, tone: now > b.limit ? INK.bad : INK.ink }); p.text(few ? 'Time' : burning ? 'Burning' : 'The burn is over', B6.x + B6.w, 40, { size: 13 * k, tone: burning ? INK.hot : INK.muted, align: 'right' }); p.text(`${sec.toFixed(0)} s`, B6.x + B6.w, 40 + s2 * 1.05, { size: s2, title: true, align: 'right' }); if (!few && (now > b.limit || b.peak <= b.limit)) p.tick(B6.x + 96, 57, now <= b.limit, 7); // no tick for a case that is still going to be too hot
  },
  pull(x, _y, _q, was) { return was[0] < WALL.x + 32 && was[1] > 110 ? Math.min(RUBBER.to, Math.max(RUBBER.from, Math.round(((WALL.x - x) / MM - SMALL.wall) * 2) / 2)) : null; },
  more: { lesson: 'insulation', page: ['motor/insulation', 'Insulation & liners'] },
};

export const WORKS: Work[] = [parts, outwards, shapes, balance, speed, heat];
