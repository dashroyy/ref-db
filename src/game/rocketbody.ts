// The body of the test rocket that carries the motor in the weekly fly-off: its shape, its paint, and the drawing of it on the card, which turns slowly and changes with each choice. The film builds its rockets from the same shapes (flyoffscene.ts).
// What the parts do on race day is in src/lib/game/raceday.ts: here they are only drawn.
//
//   NOSES, noseAt, finAngles   the shapes, as shares of the radius of the body
//   drawRocket()               the large drawing: node, and set(body, mark, name, calm). Its skin is that of the film (rocketcoat.ts)
//   partSign(part, step)       the small picture on a key
import { blend, type Mark } from '../lib/game/mark.ts';
import { PLAIN_BODY, type Body, type Fins, type Igniter, type Nose } from '../lib/game/raceday.ts';
import { sayBody } from '../lib/game/raceshow.ts';
import { h, svg } from './dom.ts';
import { fontsFor, ready } from './logo.ts';
import { BODY_LONG, skinOf, type Skin } from './rocketcoat.ts';

/** A nose: its length in radii of the body, and how full it is: at a share u of its length it is (1 − u^a)^b of a radius thick. Round is half an egg, pointed a slim arch, and the needle nearly a cone. */
export const NOSES: Record<Nose, { long: number; a: number; b: number }> = { round: { long: 1.5, a: 2, b: 0.5 }, pointed: { long: 4.3, a: 1.75, b: 0.8 }, needle: { long: 7.6, a: 1.12, b: 1.02 } };
export const noseAt = (n: { a: number; b: number }, u: number) => Math.max(0, 1 - u ** n.a) ** n.b;
/** Where the fins stand round the body, rad. The first one is the same for every number of them. */
export const finAngles = (n: Fins) => Array.from({ length: n }, (_, i) => (2 * Math.PI * i) / n);
/** How the fins stand when nothing turns, rad: so that they can be counted from the side. */
export const FINS_REST: Record<Fins, number> = { 3: 0.72, 4: 0.5, 6: 0.2 };

// ---- the small pictures on the keys ----
const P = (d: string, cls = '') => svg('path', { d, ...(cls ? { class: cls } : {}) }), sign = (...k: Node[]) => svg('svg', { viewBox: '0 0 56 40', class: 'fo-sign', 'aria-hidden': 'true' }, ...k);
/** The outline of a nose that stands on y0, as a path. */
const noseD = (n: { a: number; b: number }, x: number, y0: number, R: number, L: number, close = true) => { const k = 14, pts = Array.from({ length: k + 1 }, (_, i) => { const u = 1 - (1 - i / k) ** 1.6; return [R * noseAt(n, u), y0 - L * u]; }), f = (v: number) => v.toFixed(2); return `M${f(x - R)} ${f(y0)}${pts.map(([r, y]) => `L${f(x - r)} ${f(y)}`).join('')}${[...pts].reverse().map(([r, y]) => `L${f(x + r)} ${f(y)}`).join('')}${close ? 'z' : ''}`; };
export function partSign(v: Fins | Nose | Igniter): SVGElement {
  if (typeof v === 'number') return sign(...finAngles(v).map((a) => { const c = Math.sin(a), s = -Math.cos(a), x = 28, y = 20; return P(`M${(x + 7 * c).toFixed(2)} ${(y + 7 * s).toFixed(2)}L${(x + 17.500 * c).toFixed(2)} ${(y + 17.500 * s).toFixed(2)}`, 'fin'); }), svg('circle', { cx: 28, cy: 20, r: 7, class: 'body' }), svg('circle', { cx: 28, cy: 20, r: 3.2, class: 'bell' })); // from below: so they are counted at once
  if (v === 'round' || v === 'pointed' || v === 'needle') { const R = 7.5, y0 = 33.5, L = { round: 10, pointed: 20, needle: 30.5 }[v]; return sign(P(`M${28 - R} 39.500V${y0}H${28 + R}V39.500`, 'body'), P(noseD(NOSES[v], 28, y0, R, L), 'tip')); }
  const [w, l, b] = { gentle: [4.2, 11, 0], standard: [5.4, 19, 0], punchy: [6.6, 26, 1] }[v]; // the bell of the motor, and what comes out of it at the start
  return sign(P('M23 2h10l2.500 7h-15z', 'body'), P(`M${28 - w} 10Q${28 - w * 1.15} ${10 + 0.55 * l} 28 ${10 + l}Q${28 + w * 1.15} ${10 + 0.55 * l} ${28 + w} 10z`, 'fire'), ...(b ? [P('M17 12l-8-2M17.500 19l-7.500 3M20 26l-5 6M39 12l8-2M38.500 19l7.500 3M36 26l5 6', 'ray')] : []));
}

// ---- the large drawing ----
/** The drawing, in its own units: how wide it is, and how high at least (a higher one has more sky), the axis, the radius of the body, its length, the ground, and how far the fins stand out. */
const W = 230, H = 380, X = 115, R = 20, LONG = BODY_LONG * R, GROUND_Y = 356, SPAN = 27, TAU = 2 * Math.PI, TURNS = 0.34;
/** How far it has turned after so many s, rad: slowly while a side with the logo faces the eye, faster in between. */
const turned = (t: number) => { const a = TURNS * t; return a - 0.47 * Math.sin(2 * a); };
/** How the start looks: how high the rocket is over its plate at this moment, how long and wide the flame is, and how much smoke there is. */
const STARTS: Record<Igniter, { lift: number; flame: number; wide: number; smoke: number }> = { gentle: { lift: 9, flame: 19, wide: 7, smoke: 0.5 }, standard: { lift: 20, flame: 36, wide: 9, smoke: 0.85 }, punchy: { lift: 38, flame: 66, wide: 12, smoke: 1.35 } };
const share = (v: number) => Math.max(0, Math.min(1, v));
export function drawRocket() {
  const e = h('canvas', { className: 'fo-big', role: 'img' }), g = e.getContext('2d')!, back = document.createElement('canvas'); let k = 2, sky_ = 0; // k: dots for one unit; sky_: how much more sky there is over the drawing
  let body: Body = PLAIN_BODY, want = '', skin: Skin | null = null, still = true, running = false, seen = true, was = 0, clock = 0; // `want`: whose skin it is
  const goal = () => { const n = NOSES[body.nose], s = STARTS[body.igniter]; return { long: n.long, a: n.a, b: n.b, span: 1, ...s, flash: 0 }; }; let now = goal();
  const fill = (d: string | Path2D, c: string | CanvasGradient) => { g.fillStyle = c; g.fill(typeof d === 'string' ? new Path2D(d) : d); }, across = (stops: [number, string][]) => { const q = g.createLinearGradient(X - R, 0, X + R, 0); for (const [o, c] of stops) q.addColorStop(o, c); return q; };
  /** The light from the left, on everything that is round. */
  const ROUND: [number, string][] = [[0, 'rgba(8,12,18,0.5)'], [0.14, 'rgba(8,12,18,0.16)'], [0.27, 'rgba(255,255,255,0.32)'], [0.4, 'rgba(255,255,255,0.06)'], [0.62, 'rgba(8,12,18,0.12)'], [0.86, 'rgba(8,12,18,0.42)'], [1, 'rgba(8,12,18,0.62)']];
  /** What stands still behind the rocket: the evening sky, a line of wood, the apron, the rail on its plate. Painted once for a size. */
  const ground = () => { back.width = e.width; back.height = e.height; const q = back.getContext('2d')!; q.setTransform(k, 0, 0, k, 0, k * sky_); const sky = q.createLinearGradient(0, -sky_, 0, GROUND_Y); for (const [o, c] of [[0, '#101823'], [0.55, '#20364f'], [1, '#587a96']] as const) sky.addColorStop(o, c); q.fillStyle = sky; q.fillRect(0, -sky_, W, H + sky_); q.fillStyle = '#1d2b33'; q.beginPath(); q.moveTo(0, GROUND_Y); for (let x = 0; x <= W; x += 2) q.lineTo(x, GROUND_Y - 11 - 3 * Math.sin(0.09 * x) - 2 * Math.sin(0.31 * x + 1) - 1.3 * Math.sin(1.7 * x)); q.lineTo(W, GROUND_Y); q.fill(); const land = q.createLinearGradient(0, GROUND_Y - 5, 0, H); land.addColorStop(0, '#39403f'); land.addColorStop(1, '#1a1e1f'); q.fillStyle = land; q.fillRect(0, GROUND_Y - 5, W, H);
    q.fillStyle = '#7f878d'; q.fillRect(X - 2.5, 8, 5, GROUND_Y - 8); q.fillStyle = 'rgba(255,255,255,0.28)'; q.fillRect(X - 2.5, 8, 1.4, GROUND_Y - 8); q.strokeStyle = 'rgba(15,18,20,0.45)'; q.lineWidth = 0.7; q.beginPath(); for (let y = 22; y < GROUND_Y; y += 14) { q.moveTo(X - 2.5, y); q.lineTo(X + 2.5, y); } q.stroke(); q.fillStyle = '#596167'; q.beginPath(); q.moveTo(X - 46, GROUND_Y); q.lineTo(X + 46, GROUND_Y); q.lineTo(X + 54, GROUND_Y + 7); q.lineTo(X - 54, GROUND_Y + 7); q.fill(); q.fillStyle = '#32383c'; q.fillRect(X - 54, GROUND_Y + 7, 108, 3); };
  const fins = (turn: number, front: boolean, y: number) => { for (const { c, z } of finAngles(body.fins).map((a) => ({ c: Math.cos(a + turn), z: Math.sin(a + turn) })).filter((q) => q.z > 0 === front).sort((p, q) => p.z - q.z)) { // z: towards the eye
    const s = SPAN * now.span, x0 = X + R * 0.97 * c, x1 = X + (R + s) * c, w = 1.1 * Math.abs(z) + 0.55, side = c < 0 ? -1 : 1, lit = 0.5 - 0.3 * c + 0.28 * z, tone = lit > 0.6 ? blend(skin!.fins, '#ffffff', 0.45 * (lit - 0.6)) : blend(skin!.fins, '#0b0f14', 0.95 * (0.6 - lit)), P = (x: number, yy: number) => `${x.toFixed(2)} ${(y + yy).toFixed(2)}`;
    fill(`M${P(x0 - side * w, -58)}L${P(x1 - side * w, -17)}L${P(x1 + side * w, -16)}L${P(x1 + side * w, 10)}L${P(x1 - side * w, 10)}L${P(x0 - side * w, -3)}z`, tone); g.strokeStyle = 'rgba(8,12,18,0.35)'; g.lineWidth = 0.5; g.stroke(new Path2D(`M${P(x0 - side * w, -58)}L${P(x1 - side * w, -17)}L${P(x1 - side * w, 10)}L${P(x0 - side * w, -3)}`)); } };
  /** The rocket itself: what is behind the body, the body with its skin laid round it, the nose, what is in front. `spin`: how far it has turned, rad. `y`: the foot of its body. */
  const rocket = (spin: number, y: number) => {
    const turn = FINS_REST[body.fins] + spin, top = y - LONG, L = R * now.long; fins(turn, false, y); fill(`M${X - 9} ${y + 3}h18l3 9h-24z`, across([[0.2, '#15181b'], [0.42, '#8b949b'], [0.8, '#1b1f22']])); fill(`M${X - R} ${y}h${2 * R}l-6 7h${12 - 2 * R}z`, skin!.tail); fill(`M${X - R} ${y}h${2 * R}l-6 7h${12 - 2 * R}z`, across(ROUND));
    const dots = Math.max(24, Math.round(2 * R * k)), { width: sw, height: sh } = skin!.body; for (let i = 0; i < dots; i++) { const a0 = Math.asin(-1 + (2 * i) / dots), a1 = Math.asin(-1 + (2 * (i + 1)) / dots), u = (((0.5 + (a0 + spin) / TAU) % 1) + 1) % 1, wide = Math.max(1, ((a1 - a0) / TAU) * sw); g.drawImage(skin!.body, Math.min(u * sw, sw - 1), 0, Math.min(wide, sw - u * sw) || 1, sh, X - R + (2 * R * i) / dots, top, (2 * R) / dots + (i < dots - 1 ? 0.35 / k : 0), LONG); } // strip by strip: a strip at the edge holds more of the way round than one in the middle
    fill(`M${X - R} ${top}h${2 * R}v${LONG}h${-2 * R}z`, across(ROUND)); const d = new Path2D(noseD(now, X, top, R, L)); fill(d, skin!.nose); fill(d, across(ROUND)); g.strokeStyle = 'rgba(8,12,18,0.45)'; g.lineWidth = 0.8; g.stroke(new Path2D(`M${X - R} ${top}h${2 * R}`)); fins(turn, true, y);
  };
  const paint = () => {
    if (!skin || !e.width) return; const t = still ? 0 : clock, spin = turned(t), y = GROUND_Y - 9 - now.lift - (still ? 0 : 0.7 * Math.sin(2.1 * t)), flick = still ? 1 : 1 + 0.07 * Math.sin(31 * t) + 0.05 * Math.sin(47 * t + 1); // y: the foot of the body
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.setTransform(k, 0, 0, k, 0, k * sky_);
    // the start: a glow, the flame, what of it strikes the plate, and the smoke
    const from = y + 11, len = now.flame * flick * (1 + 0.5 * now.flash), w = now.wide * (1 + 0.25 * now.flash), to = Math.min(from + len, GROUND_Y + 3), over = from + len - to, gy = from + 0.4 * now.flame, gr = (4 * w + 0.45 * now.flame) * (1 + 0.5 * now.flash), glow = g.createRadialGradient(X, gy, 0, X, gy, gr); for (const [o, c] of [[0, 'rgba(255,200,115,0.75)'], [0.4, 'rgba(255,154,60,0.26)'], [1, 'rgba(255,154,60,0)']] as const) glow.addColorStop(o, c); g.fillStyle = glow; g.fillRect(0, gy - gr, W, 2 * gr);
    const puff = (i: number) => { const u = (i / 16 + (still ? 0.35 : 0.15 * t * (0.7 + 0.3 * now.smoke))) % 1, side = i % 2 ? 1 : -1, r = (5 + 15 * u) * (0.55 + 0.45 * now.smoke), x = X + side * now.smoke * (16 + 82 * u ** 0.8), yy = GROUND_Y + 3 - 0.6 * r - 12 * now.smoke * u * (((i * 7) % 5) / 5), lit = g.createRadialGradient(x - 0.3 * r, yy - 0.4 * r, 0.1 * r, x, yy, r), a = 0.8 * Math.min(1, 6 * u) * (1 - u) ** 0.7; lit.addColorStop(0, `rgba(255,${Math.round(246 - 30 * (1 - u))},${Math.round(236 - 60 * (1 - u))},${a})`); lit.addColorStop(0.7, `rgba(190,196,202,${0.8 * a})`); lit.addColorStop(1, 'rgba(150,158,166,0)'); g.fillStyle = lit; g.fillRect(x - r, yy - r, 2 * r, 2 * r); };
    for (let i = 0; i < 16; i += 1) if (i % 4 < 2) puff(i);
    const jet = g.createLinearGradient(0, from, 0, to + 1); for (const [o, c] of [[0, 'rgba(255,248,226,1)'], [0.4, 'rgba(255,210,110,0.95)'], [1, 'rgba(255,138,43,0.55)']] as const) jet.addColorStop(o, c); const my = from + 0.5 * (to - from); fill(`M${X - 0.8 * w} ${from}Q${X - 1.3 * w} ${my} ${X - 0.3 * w - 1.1 * over} ${to}H${X + 0.3 * w + 1.1 * over}Q${X + 1.3 * w} ${my} ${X + 0.8 * w} ${from}z`, jet); fill(`M${X - 0.5 * w} ${from}L${X} ${Math.min(to, from + 0.6 * len)}L${X + 0.5 * w} ${from}z`, 'rgba(255,255,246,0.95)');
    const ray = Math.max(now.flash, share((now.wide - 9.5) / 2.5)); if (ray > 0.03) { g.strokeStyle = `rgba(255,214,120,${0.9 * ray})`; g.lineWidth = 2; g.lineCap = 'round'; const ry = from + 9; g.beginPath(); for (const s of [-1, 1]) for (const [a, b] of [[1, -0.28], [1, 0.16], [0.86, 0.55]]) { g.moveTo(X + s * a * 25, ry + b * 34); g.lineTo(X + s * a * (25 + 17 * ray * flick), ry + b * (34 + 24 * ray)); } g.stroke(); }
    for (let i = 0; i < 16; i += 1) if (i % 4 >= 2) puff(i);
    rocket(spin, y);
  };
  const beat = (ms: number) => { if (!running) return; if (still || !e.isConnected || !seen || document.hidden) { running = false; return; } requestAnimationFrame(beat); if (ms - was < 30) return; const dt = Math.min(0.1, was ? (ms - was) / 1000 : 0.03); was = ms; clock += dt; // some thirty pictures a second are enough for a slow turn
    const to = goal(), q = 1 - Math.exp(-9 * dt), n = now as Record<string, number>; for (const [i, v] of Object.entries(to)) n[i] += (v - n[i]) * (i === 'flash' ? 1 - Math.exp(-4 * dt) : q); paint(); };
  const run = () => { if (still || running || !seen || document.hidden || !e.isConnected) return; running = true; was = 0; requestAnimationFrame(beat); };
  const size = () => { const w = e.clientWidth, hh = e.clientHeight; if (!w || !hh) return; const d = Math.min(3, devicePixelRatio || 1, 1400 / w, 2400 / hh), W_ = Math.round(w * d), H_ = Math.round(hh * d); if (e.width !== W_ || e.height !== H_) { e.width = W_; e.height = H_; k = Math.min(W_ / W, H_ / H); sky_ = H_ / k - H; ground(); paint(); } };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { size(); run(); }).observe(e); if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver((q) => { seen = q[q.length - 1].isIntersecting; run(); }).observe(e); document.addEventListener('visibilitychange', () => { if (e.isConnected) run(); });
  return { node: e, /** What it shows from now on. A new part grows in its place; with less movement it is there at once, and nothing turns. */ set(b: Body, m: Mark, name: string, calm: boolean) {
    const next = `${JSON.stringify(m)}|${name}`, other = b.fins !== body.fins, kick = b.igniter !== body.igniter; body = b; still = calm;
    if (next !== want) { want = next; skin = skinOf(m, name); void ready(fontsFor(name, m))?.then(() => { if (want === next) { skin = skinOf(m, name); paint(); } }); } // letters are painted again when their font has come
    if (still) now = goal(); else { if (other) now.span = 0.2; if (kick) now.flash = { gentle: 0, standard: 0.35, punchy: 1 }[b.igniter]; } e.setAttribute('aria-label', `Your rocket from the side: ${sayBody(b)}`); size(); paint(); run(); } };
}
