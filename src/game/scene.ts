// The animated drawings of the guide: one player and one set of pens, so that all of them look like one hand drew them. A scene is a function of time: the same time gives the same picture, so it can be
// stopped, run back, tested and photographed. It is drawn on a sheet of 640 × 360 units, whatever its size on the page.
//
//   makePlayer(box, scene)       a canvas in `box` that plays it, only while it can be seen. With reduced motion it shows the still at `scene.still`
//   pens(g, w, h, t)             what a scene draws with: motor, jet, note, arrow, plot, meter, hand …
//
// A scene never says more than the game does: its motors, curves and numbers come from the functions of the bench (scenery.ts, motor.ts), or it shows no number.
import { burnBackOf } from '../lib/game/contract.ts';
import { CASE_METALS, CLOSURES, CONES, INSERTS } from '../lib/game/stock.ts';
import { fire, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import { frontShape } from '../lib/game/front.ts';
import { overall, solidsOf, sizeOf, type PartKey, type Pt } from '../lib/game/outline.ts';
import { burnsAt, chargeAt, coreAt, flameAt } from '../lib/game/scenery.ts';
import { JETS, jetPicture } from '../lib/game/jetdraw.ts';
import { h } from './dom.ts';

export const W = 640, H = 360;
/** The colours of the page, for a canvas. */
export const INK = { back: '#17191b', grid: 'rgba(255,255,255,0.035)', line: '#5d6266', ink: '#ecece9', muted: '#a9adae', acc: '#83bcec', on: '#3d7fb8', fire: '#ff8a3d', hot: '#ffd9a0', good: '#83c795', bad: '#ff8f79', warn: '#e8b14a', c1: '#dd7a30', c2: '#4a8fdf', mk: '#e2c044', case: '#8f9aa3', prop: '#b87840', prop2: '#8f5a2c' };
const UI = "'Barlow Semi Condensed', 'Arial Narrow', system-ui, sans-serif", TITLE = "'Barlow Condensed', 'Barlow Semi Condensed', system-ui, sans-serif";

/** `seconds`: one round. `still`: the second that tells the most, for reduced motion and for print. `alt`: what somebody hears who does not see it. */
export interface Scene { key: string; seconds: number; still: number; alt: string; draw(p: Pens): void }

const cap = (v: number) => Math.min(1, Math.max(0, v));
/** From 0 to 1 between two seconds, soft at both ends. */
export const ease = (t: number, a: number, b: number) => { const u = cap((t - a) / (b - a || 1e-9)); return u * u * (3 - 2 * u); };
/** Comes between a and a + d, stays, and goes between b − d and b. */
export const during = (t: number, a: number, b: number, d = 0.4) => Math.min(ease(t, a, a + d), 1 - ease(t, b - d, b));
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** The same random number for the same i, 0 to 1. */
export const luck = (i: number, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

const shots = new Map<string, Firing>(); /** A firing at 20 °C with a case that holds, once for each motor. */
export const firingOf = (d: MotorDesign): Firing => { const id = JSON.stringify(d); let f = shots.get(id); if (!f) { f = fire(d, { tempC: 20, holds: true }, burnBackOf(d)); shots.set(id, f); if (shots.size > 24) shots.delete(shots.keys().next().value!); } return f; };
const hex = (c: number, k = 1) => `rgb(${[16, 8, 0].map((s) => Math.round(Math.min(255, ((c >> s) & 255) * k))).join(',')})`;

/** Where a motor stands: `x`, `y` the middle of its length on the axis, `k` units for each mm. `burn`: 0 to 1 of the time of its firing, or null before it. `apart`: 0 to 1, its parts drawn away from each other. `lit`: the parts that are spoken of, the others go back. `gas`: how bright the gas is, by default from the pressure. */
export interface Stand { x: number; y: number; k: number; burn?: number | null; apart?: number; lit?: PartKey[]; gas?: number; hush?: number }
export type Pens = ReturnType<typeof pens>;

export function pens(g: CanvasRenderingContext2D, t: number, T: number) {
  const path = (p: Pt[], shut = true) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (shut) g.closePath(); };
  const at = <R,>(alpha: number, f: () => R): R | void => { if (alpha <= 0.004) return; g.save(); g.globalAlpha *= Math.min(1, alpha); const r = f(); g.restore(); return r; };
  const q = {
    g, t, T, u: t / T, W, H, INK, at, path,
    /** The empty sheet, with the faint squares of a drawing. */
    sheet(grid = true) { g.fillStyle = INK.back; g.fillRect(0, 0, W, H); if (grid) { g.strokeStyle = INK.grid; g.lineWidth = 1; g.beginPath(); for (let x = 20; x < W; x += 40) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 20; y < H; y += 40) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); } },
    text(s: string, x: number, y: number, o: { size?: number; tone?: string; align?: CanvasTextAlign; bold?: boolean; title?: boolean; wide?: number } = {}) {
      const size = o.size ?? 15; g.font = `${o.bold || o.title ? 600 : 500} ${size}px ${o.title ? TITLE : UI}`; g.fillStyle = o.tone ?? INK.ink; g.textAlign = o.align ?? 'left'; g.textBaseline = 'alphabetic'; if (!o.wide) { g.fillText(s, x, y); return y; }
      let line = '', at_ = y; for (const w of s.split(' ')) { const n = line ? `${line} ${w}` : w; if (line && g.measureText(n).width > o.wide) { g.fillText(line, x, at_); at_ += size * 1.3; line = w; } else line = n; } g.fillText(line, x, at_); return at_;
    },
    /** A name with a thin line to what it names. (x, y) is where it points, (tx, ty) where the word stands. */
    note(s: string, x: number, y: number, tx: number, ty: number, o: { tone?: string; size?: number; show?: number; sub?: string } = {}) {
      const u = o.show ?? 1; at(u, () => { const size = o.size ?? 14, left = tx < x, tone = o.tone ?? INK.ink; g.font = `600 ${size}px ${UI}`; const wide = Math.max(g.measureText(s).width, o.sub ? g.measureText(o.sub).width * 0.86 : 0); tx = left ? Math.max(tx, wide + 8) : Math.min(tx, W - wide - 8); /* the words stay on the sheet */ g.strokeStyle = tone; g.globalAlpha *= 0.7; g.lineWidth = 1; g.beginPath(); const ex = left ? tx + 6 : tx - 6, ey = ty - size * 0.33; g.moveTo(ex, ey); g.lineTo(mix(ex, x, u), mix(ey, y, u)); g.stroke(); g.fillStyle = tone; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); g.globalAlpha /= 0.7;
        q.text(s, tx, ty, { size, tone, align: left ? 'right' : 'left', bold: true }); if (o.sub) q.text(o.sub, tx, ty + size * 1.15, { size: size - 2, tone: INK.muted, align: left ? 'right' : 'left' }); });
    },
    arrow(x0: number, y0: number, x1: number, y1: number, o: { tone?: string; width?: number; show?: number } = {}) {
      const u = o.show ?? 1, w = o.width ?? 3, a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0) * u, n = Math.min(L, 3.2 * w); if (L < 1) return; g.save(); g.translate(x0, y0); g.rotate(a); g.fillStyle = o.tone ?? INK.acc; g.beginPath(); g.moveTo(0, -w / 2); g.lineTo(L - n, -w / 2); g.lineTo(L - n, -1.35 * w); g.lineTo(L, 0); g.lineTo(L - n, 1.35 * w); g.lineTo(L - n, w / 2); g.lineTo(0, w / 2); g.closePath(); g.fill(); g.restore();
    },
    /** A pointer that presses: `down` 0 to 1. */
    hand(x: number, y: number, down = 0) {
      if (down > 0) { g.strokeStyle = INK.acc; g.lineWidth = 2; g.globalAlpha *= 1; at(1 - down, () => { g.beginPath(); g.arc(x, y, 4 + 16 * down, 0, 7); g.stroke(); }); }
      g.save(); g.translate(x, y); g.scale(1.15 - 0.12 * Math.sin(Math.PI * down), 1.15 - 0.12 * Math.sin(Math.PI * down)); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 16.5); g.lineTo(4.1, 12.9); g.lineTo(6.9, 19.2); g.lineTo(9.7, 18); g.lineTo(6.9, 11.8); g.lineTo(12.2, 11.4); g.closePath(); g.fill(); g.stroke(); g.restore();
    },
    /** A curve that has been drawn as far as `to` (0 to 1 along x). `pts` in the units of the axes. */
    plot(b: { x: number; y: number; w: number; h: number }, pts: Pt[], o: { x: number; y: number; to?: number; tone?: string; name?: string; ghost?: Pt[]; limit?: number; limitName?: string; dot?: boolean }) {
      const X = (v: number) => b.x + (v / o.x) * b.w, Y = (v: number) => b.y + b.h - (v / o.y) * b.h, tone = o.tone ?? INK.c2; g.strokeStyle = INK.line; g.lineWidth = 1; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x, b.y + b.h); g.lineTo(b.x + b.w, b.y + b.h); g.stroke(); if (o.name) q.text(o.name, b.x, b.y - 8, { size: 13, tone: INK.muted });
      if (o.limit !== undefined) { g.save(); g.setLineDash([6, 4]); g.strokeStyle = INK.warn; g.beginPath(); g.moveTo(b.x, Y(o.limit)); g.lineTo(b.x + b.w, Y(o.limit)); g.stroke(); g.restore(); if (o.limitName) q.text(o.limitName, b.x + b.w, Y(o.limit) - 5, { size: 12, tone: INK.warn, align: 'right' }); }
      const draw = (p: Pt[], to: number) => { g.beginPath(); let last: Pt = p[0]; const end = to * o.x; for (let i = 0; i < p.length && p[i][0] <= end; i++) { last = p[i]; if (i) g.lineTo(X(p[i][0]), Y(p[i][1])); else g.moveTo(X(p[i][0]), Y(p[i][1])); } g.stroke(); return last; };
      if (o.ghost) { g.save(); g.setLineDash([4, 4]); g.strokeStyle = '#8b8f92'; g.lineWidth = 1.3; draw(o.ghost, 1); g.restore(); } g.strokeStyle = tone; g.lineWidth = 2.4; g.lineJoin = 'round'; const e = draw(pts, o.to ?? 1); if (o.dot !== false && (o.to ?? 1) > 0) { g.fillStyle = '#fff'; g.beginPath(); g.arc(X(e[0]), Y(e[1]), 3.4, 0, 7); g.fill(); }
    },
    /** A bar with a limit. `v` and `limit` 0 to 1 of its length. Whether it is met is said by a sign too, not by its colour alone. */
    meter(name: string, x: number, y: number, w: number, v: number, limit: number, more = true) {
      const ok = more ? v >= limit : v <= limit; q.text(name, x, y - 7, { size: 13, tone: INK.muted }); g.fillStyle = '#2b2e30'; g.fillRect(x, y, w, 9); g.fillStyle = ok ? INK.good : INK.bad; g.fillRect(x, y, w * cap(v), 9); g.fillStyle = '#fff'; g.fillRect(x + w * limit - 1, y - 4, 2, 17); q.tick(x + w + 14, y + 5, ok);
    },
    tick(x: number, y: number, ok: boolean, s = 5) { g.strokeStyle = ok ? INK.good : INK.bad; g.lineWidth = 2.4; g.lineCap = 'round'; g.beginPath(); if (ok) { g.moveTo(x - s, y); g.lineTo(x - s * 0.25, y + s * 0.75); g.lineTo(x + s, y - s * 0.85); } else { g.moveTo(x - s * 0.8, y - s * 0.8); g.lineTo(x + s * 0.8, y + s * 0.8); g.moveTo(x + s * 0.8, y - s * 0.8); g.lineTo(x - s * 0.8, y + s * 0.8); } g.stroke(); g.lineCap = 'butt'; },
    /** The jet behind an exit of radius r. `power` 0 to 1. */
    jet(x: number, y: number, r: number, power: number, L = 190) {
      if (power <= 0.01) return; const len = L * (0.5 + 0.5 * power) * (1 + Math.sin(t * 31) * 0.02 + Math.sin(t * 47) * 0.015), one = jetOf(Math.floor(t * 24) % JETS.frames); g.save(); g.globalCompositeOperation = 'lighter';
      if (one) at(Math.min(1, 4 * power) /* a weak flame is shorter, not greyer */, () => g.drawImage(one, x, y - JETS.side * r, JETS.along * len, 2 * JETS.side * r));
      g.lineCap = 'round'; for (let i = 0; i < 34; i++) { const v = (t * (0.7 + 0.7 * luck(i)) + luck(i, 1)) % 1, a = (luck(i, 2) - 0.5) * 2, q = 1 - (1 - v) ** 1.6, X = x + 1.3 * len * q, Y = y + a * r * (0.5 + 1.9 * q) + 0.5 * r * luck(i, 3) * v * v, l = (1.6 + 5 * luck(i, 4)) * (1 - 0.7 * v); at((1 - v) ** 1.4 * 0.85 * power * (v < 0.06 ? v / 0.06 : 1), () => { g.strokeStyle = v < 0.45 ? '#ffe2b4' : '#ff9d4a'; g.lineWidth = 0.5 + 0.8 * luck(i, 5); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + l, Y + (a * r * 1.2 * l) / len); g.stroke(); }); } g.restore(); // sparks: short strokes that leave with the gas, slow down and fall a little
    },
    /** The motor cut open, as the bench has it. Gives back where things are, in units of the sheet. */
    motor(d: MotorDesign, s: Stand) {
      const o = overall(d), k = s.k, mid = (o.head + o.exitX) / 2, X = (x: number) => s.x + (x - mid) * k, Y = (r: number) => s.y - r * k, on = (p: PartKey) => (!s.lit || s.lit.includes(p) ? 1 : (s.hush ?? 0.28)), b = s.burn === null || s.burn === undefined ? null : burnsAt(firingOf(d), s.burn) /* a motor that does not burn is not fired: its size may move from picture to picture */, y = b?.y ?? 0, away = (s.apart ?? 0) * 70 / k, size = sizeOf(d), front = frontShape(d);
      const move: Partial<Record<PartKey, number>> = { plug: -1.5 * away, lock: -1.1 * away, lid: -0.7 * away, closure: away, throat: 1.7 * away, cone: 2.5 * away, bolts: 1.4 * away, seal: 0.6 * away }, L = d.grainLength / 2, glow = s.gas ?? (b ? cap(b.p / firingOf(d).peak) : 0);
      // the gas first, so that every part stands before it
      if (glow > 0.01 && !(s.apart && s.apart > 0.05)) { const at0 = coreAt(d, y), core: Pt[] = [...(front ? [[front.x * size, 0], [front.x * size, 0.44 * d.caseOd]] as Pt[] : [[o.head + 34 * size, 0.18 * d.caseOd], [-L - 0.16 * d.caseOd, 0.4 * d.caseOd]] as Pt[]), [-L - 1, 0.455 * d.caseOd], ...at0] /* the dome in front of the charge fills too */, pts = [...core.map(([x, r]): Pt => [X(x), Y(r)]), ...core.slice().reverse().map(([x, r]): Pt => [X(x), Y(-r)])], G = g.createLinearGradient(X(-L), 0, X(o.exitX), 0); G.addColorStop(0, `rgba(255,150,60,${0.55 * glow})`); G.addColorStop(0.62, `rgba(255,205,130,${0.85 * glow})`); G.addColorStop(0.8, `rgba(255,244,220,${0.95 * glow})`); G.addColorStop(1, `rgba(255,150,70,${0.55 * glow})`); path(pts); g.fillStyle = '#2a1408'; g.fill(); g.fillStyle = G; g.fill();
        g.save(); path(pts); g.clip(); g.globalCompositeOperation = 'lighter'; const x0 = -L, x1 = o.exitX, rAt = (x: number) => { let i = 0; while (i < core.length - 2 && core[i + 1][0] < x) i++; return core[i][1]; }; for (let i = 0; i < 90; i++) { const v = ((t * (0.35 + 0.25 * luck(i, 3)) + luck(i)) % 1) ** 1.7, x = mix(x0, x1, v), r = (luck(i, 1) - 0.5) * 1.7 * rAt(x), l = 2 + 26 * v ** 2; at(0.55 * glow, () => { g.fillStyle = '#fff0cf'; g.fillRect(X(x), Y(r), l, 1.2); }); } g.restore(); }
      const edge = (tone: string, w = 0.8) => { g.strokeStyle = tone; g.lineWidth = w; g.stroke(); };
      at(on('charge'), () => { for (const c of chargeAt(d, y)) { path(c.line.map(([x, r]): Pt => [X(x), Y(r)])); const G = g.createLinearGradient(0, s.y - (d.caseOd / 2) * k, 0, s.y + (d.caseOd / 2) * k); G.addColorStop(0, c.rear ? '#a56a37' : '#cf8d50'); G.addColorStop(1, c.rear ? '#744620' : '#96602f'); g.fillStyle = G; g.fill(); edge('rgba(20,10,2,0.5)'); } });
      if (glow > 0.01) { g.save(); g.globalCompositeOperation = 'lighter'; for (const [w, a] of [[9, 0.12], [5, 0.28], [2, 0.95]] as const) for (const l of flameAt(d, y)) { path(l.map(([x, r]): Pt => [X(x), Y(r)]), false); g.strokeStyle = `rgba(255,${w > 4 ? 130 : 226},${w > 4 ? 40 : 170},${a * glow})`; g.lineWidth = w; g.stroke(); } g.restore(); }
      const tone: Record<string, number> = { case: (CASE_METALS[d.caseMat ?? 'd6ac'] ?? CASE_METALS.d6ac).color, closure: (CLOSURES[d.closureMat ?? 'al'] ?? CLOSURES.al).color, insulation: 0x54585c, wrap: 0x7d6a4d, insert: 0x4d5257, backing: 0x3a3d42, cone: (CONES[d.coneMat ?? 'cphen'] ?? CONES.cphen).color, grid: 0x7f8a94, lock: 0xb9863a, sleeve: 0xc9b27a, filler: 0x8fb3c4 }; void INSERTS;
      for (const p of solidsOf(d)) { const n = p.n ?? 1, r = (p.at ?? 0) * size, all = n === 1 ? [0] : n % 2 ? [r, -r * Math.cos(Math.PI / n)] : [r, -r], dx = move[p.part] ?? 0; at(on(p.part), () => { for (const m of all) for (const side of [1, -1]) { const line = p.outline.map(([x, v]): Pt => [X(x * size + dx), Y(m + side * v * size)]), ys = line.map((v) => v[1]), G = g.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys)), c = tone[p.stuff] ?? 0x888888; G.addColorStop(0, hex(c, side > 0 ? 1.25 : 1)); G.addColorStop(1, hex(c, side > 0 ? 0.92 : 0.7)); path(line); g.fillStyle = G; g.fill(); edge('rgba(255,255,255,0.22)', 0.7); } }); }
      return { d, get f() { return firingOf(d); }, b, glow, X, Y, head: X(o.head), exit: X(o.exitX), exitR: (d.exitD / 2) * k, throat: X(o.exitX) - 0, top: Y(d.caseOd / 2), foot: Y(-d.caseOd / 2), L };
    },
  };
  return q;
}

/** The pictures of the jet, each made when it is first drawn. */
const jets: (HTMLCanvasElement | null)[] = [], jetOf = (k: number) => { if (jets[k] === undefined) { const c = typeof ImageData === 'undefined' ? null /* a test */ : document.createElement('canvas'), q = c ? Object.assign(c, { width: JETS.w, height: JETS.h }).getContext('2d') : null; if (q) q.putImageData(new ImageData(jetPicture(k), JETS.w, JETS.h), 0, 0); jets[k] = q ? c : null; } return jets[k]; };

/** Plays a scene in a box, over and over. It stands still while it is out of sight, while the page is hidden, and with reduced motion. */
export function makePlayer(box: HTMLElement, first: Scene, o: { loop?: boolean; on?: (t: number) => void } = {}) {
  let scene = first, t = 0, was = 0, id = 0, seen = true, stopped = false; const still = matchMedia('(prefers-reduced-motion: reduce)'), c = h('canvas', { role: 'img' }) as HTMLCanvasElement; c.className = 'scene'; box.append(c); const g = c.getContext('2d')!;
  const paint = () => { const r = c.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * k)), t_ = Math.min(t, scene.seconds); if (c.width !== w) { c.width = w; c.height = Math.round((w * H) / W); } g.setTransform(w / W, 0, 0, w / W, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; scene.draw(pens(g, t_, scene.seconds)); o.on?.(t_); };
  const step = (now: number) => { id = 0; const dt = Math.min(0.1, (now - was) / 1000); was = now; t += dt; if (t >= scene.seconds) t = o.loop === false ? scene.seconds : t % scene.seconds; paint(); if (!(o.loop === false && t >= scene.seconds)) go(); };
  const go = () => { if (id || stopped || !seen || document.hidden || still.matches || !c.isConnected) return; id = requestAnimationFrame((n) => { if (!was || n - was > 250) was = n; step(n); }); }, halt = () => { cancelAnimationFrame(id); id = 0; };
  const eye = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; if (seen) go(); else halt(); }), size = new ResizeObserver(() => paint()), hidden = () => (document.hidden ? halt() : go()); eye.observe(c); size.observe(c); document.addEventListener('visibilitychange', hidden); still.addEventListener('change', hidden);
  const set = (s: Scene) => { scene = s; c.setAttribute('aria-label', s.alt); t = still.matches ? s.still : 0; was = 0; paint(); go(); }; set(first);
  return { canvas: c, set, get t() { return t; }, get playing() { return !stopped && !still.matches; }, seek(v: number) { t = v; paint(); }, stop() { stopped = true; halt(); }, play() { stopped = false; if (o.loop === false && t >= scene.seconds) t = 0; was = 0; go(); }, shut() { stopped = true; halt(); eye.disconnect(); size.disconnect(); document.removeEventListener('visibilitychange', hidden); still.removeEventListener('change', hidden); c.remove(); } };
}
