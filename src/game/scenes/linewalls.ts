// The lines that a wall decides: what the case holds against what the pressure comes to, how warm it gets behind its insulation and on its outside, and how much of the throat is worn away.
// The numbers come from the check and from the heat model of the game, for the motor of these figures on the hottest day of the demonstration order.
import { heatRatio } from '../../lib/nozzle.ts';
import { CONTRACT, burnBackOf, caseLimit, maxExpected, metalOf } from '../../lib/game/contract.ts';
import { bartz, bondOf, contacts, gasIn, wall, type Layer } from '../../lib/game/heat.ts';
import { caseRi, fire, insulOf, propOf } from '../../lib/game/motor.ts';
import { setOf } from '../../lib/game/nozzlepath.ts';
import { overall, solidsOf } from '../../lib/game/outline.ts';
import { ringOf } from '../../lib/game/ringheat.ts';
import { INK, during, ease, firingOf, luck, mix, type Scene } from '../scene.ts';
import { M, RUBBER, STEEL, WORD, area, dim, foot, heatTone, kept, level, open, type Now, type Pens, type Pt } from './lineparts.ts';

const hot = kept(() => { const f = fire(M, { tempC: CONTRACT.tHot, holds: true }, burnBackOf(M)), real = fire(M, { tempC: CONTRACT.tHot }, burnBackOf(M)), most = maxExpected(M, f); return { f, most, holds: real.burstPressure }; });

export const burst = (now?: Now): Scene => ({
  key: 'burst', seconds: 9, still: 6.6, alt: 'The gas in a burning motor pushes on its wall. Two bars grow: the highest pressure to expect, and the pressure that the wall holds. The second divided by the first is this line.',
  draw(p) {
    const { t, g } = p, { f, most, holds } = hot(), T = f.frames[f.frames.length - 1].t, u = t < 0.5 ? null : Math.min(1, (t - 0.5) / 5), y = 62, factor = now?.is && Number.isFinite(now.is) ? now.is : holds / most.p; open(p, now);
    const m = p.motor(M, { x: 300, y, k: 0.38, burn: u, lit: ['case', 'closure', 'plug', 'charge'] }); p.jet(m.exit - 2, y, m.exitR * 0.92, m.b ? Math.min(1, m.b.p / f.peak) : 0, 90); const push = m.b ? m.b.p / firingOf(M).peak : 0; // the two bars follow the factor of the motor of the player once it is known
    if (push > 0.05) for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const x = m.X(mix(-360, 360, i / 5)), y0 = y + s * 6, L = 26 * push; p.arrow(x, y0, x, y0 + s * L, { tone: '#fff3dc', width: 5 }); }
    const x0 = 30, full = 580, ask = now?.need ?? 0, scale = full / Math.max(1, factor, ask), P = scale, H = scale * factor, top = f.peak / most.p, row = (yy: number, w: number, tone: string, word: string, ink: string) => { g.fillStyle = '#26292b'; g.fillRect(x0, yy, full, 42); g.fillStyle = tone; g.fillRect(x0, yy, w, 42); g.save(); g.beginPath(); g.rect(x0, yy, w, 42); g.clip(); p.text(word, x0 + 14, yy + 31, { size: WORD, bold: true, tone: ink }); g.restore(); }; // the word comes with its bar
    const now_ = u === null ? 0 : Math.max(...f.frames.filter((q) => q.t <= u * T + 1e-9).map((q) => q.pHead)) / f.peak, more = ease(t, 2.2, 3); row(136, P * top * now_, INK.c1, 'Highest pressure', '#fff'); g.fillStyle = 'rgba(221,122,48,0.55)'; g.fillRect(x0 + P * top * now_, 136, P * (1 - top) * more, 42); /* what the hottest motor of a batch may add */ row(196, H * ease(t, 3, 4.2), STEEL, 'The motor holds', '#15181a');
    const s = ease(t, 4.6, 5.3); const wide = H - P > 130; if (Math.abs(H - P) > 26) dim(p, x0 + Math.min(P, H), H > P ? (wide ? 168 : 157) : 217, x0 + mix(Math.min(P, H), Math.max(P, H), s), H > P ? (wide ? 168 : 157) : 217, { show: s, tone: H > P && now?.pass !== false ? INK.good : INK.bad, ...(wide ? { text: 'margin', ty: 158 } : {}) }); p.at(s, () => { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + P, 130); g.lineTo(x0 + P, 246); g.stroke(); if (ask) { g.strokeStyle = INK.warn; g.lineWidth = 4; g.beginPath(); g.moveTo(x0 + P * ask, 190); g.lineTo(x0 + P * ask, 244); g.stroke(); p.text('order', x0 + P * ask, 268, { size: WORD - 1, tone: INK.warn, align: P * ask > 500 ? 'right' : 'center' }); } }); /* so much the order wants it to hold */ foot(p, now);
  },
});

/** The wall behind the charge through a firing and long after it: the temperatures through insulation and case, and those of the case. The film of gas and the moment at which the flame arrives are those of the check. */
export const throughWall = kept(() => {
  const { f } = hot(), P = propOf(M), gas = gasIn(M, f), from = contacts(M, f).usual, Rg = caseRi(M) - M.insulation, film = bartz(1, M.throatD, P) * heatRatio(Math.max(1, (2 * Rg) / M.throatD) ** 2), layers: Layer[] = [{ m: insulOf(M).heat, t: M.insulation, n: 40 }, { m: metalOf(M).heat, t: M.wall, n: 6 }];
  const last = 210, t = [0, ...Array.from({ length: 160 }, (_, i) => from + (gas.end - from) * ((i + 1) / 160) ** 1.6), ...Array.from({ length: 16 }, (_, i) => gas.end + ((gas.off - gas.end) * (i + 1)) / 16), ...Array.from({ length: 200 }, (_, i) => gas.off + (last - gas.off) * ((i + 1) / 200) ** 2.6)].filter((v, i, a) => !i || v > a[i - 1] + 1e-9);
  const rows = wall(layers, t, (s) => (s >= from ? film * gas.p(s) ** 0.8 : 0), f.tempC, 46, 0.85, P.tFlame - 273); return { t, rows, last, from, end: gas.end, limit: caseLimit(M), inner: t.map((s, i): Pt => [s, rows[i][40]]), outer: t.map((s, i): Pt => [s, rows[i][46]]) };
});
/** The moment of the firing that is shown: the burn takes three seconds, and the minutes after it four. */
const clock = (t: number, end: number, last: number) => (t < 0.5 ? 0 : t < 3.4 ? (end * (t - 0.5)) / 2.9 : end + (last - end) * ease(t, 3.4, 7.6) ** 1.3);
const layersAt = (p: Pens, s: number, out = false) => {
  const { g, t } = p, q = throughWall(), y = 46, h = 222, x1 = 96, x2 = 226, x3 = 260, burns = s < q.end && s > 0; let i = 0; while (i < q.t.length - 2 && q.t[i + 1] < s) i++; const u = Math.min(1, Math.max(0, (s - q.t[i]) / (q.t[i + 1] - q.t[i] || 1))), T = (j: number) => mix(q.rows[i][j], q.rows[i + 1][j], u);
  const front = mix(26, x1, Math.min(1, s / Math.max(0.01, q.from))), heat = s <= 0 ? 0 : s < q.end ? 1 : Math.max(0, 1 - (s - q.end) / 3); g.fillStyle = '#0d0e0f'; g.fillRect(20, y, x1 - 20, h); if (heat > 0) { const G = g.createLinearGradient(20, 0, front, 0); G.addColorStop(0, `rgba(255,214,150,${0.95 * heat})`); G.addColorStop(1, `rgba(255,140,56,${0.95 * heat})`); g.fillStyle = G; g.fillRect(20, y, front - 20, h); g.save(); g.beginPath(); g.rect(20, y, front - 20, h); g.clip(); for (let n = 0; n < 26; n++) { const v = (t * (0.8 + 0.6 * luck(n)) + luck(n, 1)) % 1; p.at(0.7 * heat, () => { g.fillStyle = '#fff6e2'; g.fillRect(22 + luck(n, 2) * (x1 - 26), y + v * h, 2.4, 13); }); } g.restore(); }
  if (front < x1 - 0.5) { const G = g.createLinearGradient(0, y, 0, y + h); G.addColorStop(0, '#c98a4d'); G.addColorStop(1, '#8f5a2c'); g.fillStyle = G; g.fillRect(front, y, x1 - front, h); if (burns) { g.fillStyle = '#ffe9b8'; g.fillRect(front - 3, y, 5, h); } }
  const G1 = g.createLinearGradient(x1, 0, x2, 0); for (let j = 0; j <= 10; j++) G1.addColorStop(j / 10, heatTone(T(j * 4))); g.fillStyle = G1; g.fillRect(x1, y, x2 - x1, h); const G2 = g.createLinearGradient(x2, 0, x3, 0); G2.addColorStop(0, heatTone(T(40))); G2.addColorStop(1, heatTone(T(46))); g.fillStyle = G2; g.fillRect(x2, y, x3 - x2, h);
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; g.strokeRect(x1, y, x2 - x1, h); g.strokeRect(x2, y, x3 - x2, h); if (!out) { g.strokeStyle = INK.acc; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x2, y - 4); g.lineTo(x2, y + h + 4); g.stroke(); }
  p.text('Insulation', (x1 + x2) / 2 - 8, 34, { size: WORD, align: 'center', tone: out ? INK.muted : INK.ink }); p.text('Case', x2 + 2, 34, { size: WORD, bold: true, tone: out ? INK.ink : INK.acc }); void RUBBER; return { x3, y, h, T, q };
};
const warm = (key: 'heat' | 'skin', alt: string) => (now?: Now): Scene => ({
  key, seconds: 9.5, still: 7.2, alt,
  draw(p) {
    const { t, g } = p, q = throughWall(), s = clock(t, q.end, q.last), out = key === 'skin'; open(p, now); const w = layersAt(p, s, out), c = out ? q.outer : q.inner, b = { x: 330, y: 46, w: 280, h: 222 }, X = (v: number) => b.x + (v / q.last) * b.w, H = 1.3 * q.limit, Y = (v: number) => b.y + b.h - (v / H) * b.h;
    if (out) { const T = w.T(46), x = w.x3; g.fillStyle = heatTone(0.8 * T); g.beginPath(); g.roundRect(x + 2, 112, 34, 92, 5); g.fill(); g.strokeStyle = '#8f979c'; g.lineWidth = 2; g.stroke(); g.strokeStyle = INK.acc; g.lineWidth = 3.4; g.beginPath(); g.moveTo(x, 42); g.lineTo(x, 272); g.stroke(); }
    g.fillStyle = 'rgba(255,138,61,0.24)'; g.fillRect(b.x, b.y, X(Math.min(q.end, Math.max(0, s))) - b.x, b.h); area(p, b, c, { x: q.last, y: H, to: Math.max(0.01, s), tone: '#ffb060', fill: 0.14, dot: t < 7.6 }); level(p, b.x, b.x + b.w, Y(q.limit), INK.warn, 1); p.text('limit', b.x + b.w - 2, Y(q.limit) - 9, { size: WORD, tone: INK.warn, align: 'right' });
    p.at(during(t, 0.7, 3.9, 0.4), () => p.text('it burns', b.x + 22, b.y + b.h - 92, { size: WORD, tone: INK.fire })); p.at(ease(t, 4.2, 4.9), () => p.text('after the burn', b.x + 0.56 * b.w, b.y + b.h - 18, { size: WORD, tone: INK.muted, align: 'center' })); foot(p, now);
  },
});
export const heat = warm('heat', 'A cut through the wall of a motor: hot gas, the insulation, the case. After the burn the heat goes on soaking through the insulation. A curve of the temperature of the case rises for a minute or more, and its highest point has to stay below the limit.');
export const skin = warm('skin', 'A cut through the wall of a motor, with something of the customer’s that touches the outside of the case. Heat soaks through after the burn, and a curve of the temperature outside rises for a minute or more. Its highest point has to stay below the limit.');

/** The nozzle end through the minutes after the burn: the ring as the check works it out. */
const afterwards = kept(() => { const { f } = hot(), line: Pt[] = [], r = ringOf(M, f, bondOf(M, f, metalOf(M).heat).ends, line), last = 1.9 * r.when, k = 1 / 60; return { end: gasIn(M, f).end, last, limit: CONTRACT.tRing ?? 250, line: line.filter(([s]) => s <= last).map(([s, T]): Pt => [s * k, T]), at: (s: number) => { const i = Math.max(1, line.findIndex(([q]) => q >= s)), [a, b] = [line[i - 1], line[i] ?? line[line.length - 1]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (s - a[0]) / (b[0] - a[0] || 1))); } }; });
export const ring = (now?: Now): Scene => ({
  key: 'ring', seconds: 10, still: 7.8, alt: 'The nozzle end of a motor, cut open. In the burn the nozzle and the end closure get hot. After the burn that heat creeps outwards into the ring at the end of the case, which is marked. A curve of its temperature rises for minutes, and its highest point has to stay below the limit.',
  draw(p) {
    const { t, g } = p, q = afterwards(), s = t < 0.5 ? 0 : t < 2.6 ? (q.end * (t - 0.5)) / 2.1 : q.end + (q.last - q.end) * ease(t, 2.6, 8) ** 1.5, T = q.at(s), o = overall(M), k = 0.94, x0 = M.grainLength / 2 - 36, X = (x: number) => 14 + (x - x0) * k, y = 146, burn = during(t, 0.5, 2.6, 0.25), left = Math.max(0, 1 - (s - q.end) / (0.6 * q.last)), glow = burn > 0 ? 1 : t < 0.5 ? 0 : left, b = { x: 356, y: 40, w: 256, h: 228 }; open(p, now);
    g.save(); g.beginPath(); g.rect(0, 0, 340, 281); g.clip(); const warm = (v: number) => heatTone(20 + 2.1 * (v - 20)); // drawn warmer than it is: steel at 200 °C looks as it does when it is cold
    for (const q_ of solidsOf(M)) { const all = q_.outline; if (all.every(([x]) => x < x0)) continue; const end = q_.part === 'closure' || (q_.part === 'case' && q_.stuff === 'closure'), hotPart = q_.part === 'throat' || q_.part === 'cone'; for (const sgn of [1, -1]) { p.path(all.map(([x, r]): Pt => [X(x), y - sgn * r * k])); g.fillStyle = q_.part === 'charge' ? '#a86f3c' : q_.part === 'insulation' ? RUBBER : end ? warm(T) : hotPart ? heatTone(20 + 1500 * glow) : q_.part === 'case' ? warm(0.45 * T + 12) : STEEL; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1.2; g.stroke(); } }
    if (burn > 0) { const th = setOf(M).throatX; p.at(burn, () => { const G = g.createLinearGradient(X(x0), 0, X(o.exitX) + 40, 0); G.addColorStop(0, 'rgba(255,190,110,0.5)'); G.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = G; for (const [a, c, r0, r1] of [[x0, th, 0.8 * M.throatD, M.throatD / 2], [th, o.exitX + 60, M.throatD / 2, M.exitD / 2]] as const) { g.beginPath(); g.moveTo(X(a), y - r0 * k); g.lineTo(X(c), y - r1 * k); g.lineTo(X(c), y + r1 * k); g.lineTo(X(a), y + r0 * k); g.fill(); } }); }
    const rx = X(M.grainLength / 2 + 24), ry = (M.caseOd / 2) * k; p.at(during(t, 2.9, 7.4, 0.5), () => { const u = 7 * Math.sin(3 * t); for (const sgn of [1, -1]) { const a = y - sgn * (0.5 * ry + u); p.arrow(rx + 34, a, rx + 14, a - sgn * 36, { tone: '#fff0d8', width: 8 }); } }); // the heat goes outwards
    p.at(ease(t, 2.4, 3), () => { g.strokeStyle = INK.acc; g.lineWidth = 3.4; for (const sgn of [1, -1]) { g.beginPath(); g.roundRect(rx - 16, sgn > 0 ? y - ry - 9 : y + ry - 15, 58, 24, 6); g.stroke(); } p.text('the ring', rx + 52, y - ry + 13, { size: WORD, bold: true, tone: INK.acc }); }); g.restore();
    const H = 1.3 * q.limit, Y = (v: number) => b.y + b.h - (v / H) * b.h; area(p, b, q.line, { x: q.last / 60, y: H, to: Math.max(0.01, s / 60), tone: '#ffb060', fill: 0.14, dot: t < 8 }); level(p, b.x, b.x + b.w, Y(q.limit), INK.warn, 1); p.text('limit', b.x + b.w - 2, Y(q.limit) - 9, { size: WORD, tone: INK.warn, align: 'right' }); p.at(ease(t, 3.4, 4.2), () => p.text('minutes later', b.x + 0.54 * b.w, b.y + b.h - 18, { size: WORD, tone: INK.muted, align: 'center' })); foot(p, now);
  },
});

const TIMES = 12; /** The throat over a firing at 20 °C: first it waits until its surface is hot, and then it opens. Drawn 12 times as much, or nobody would see it. */
export const wear = (now?: Now): Scene => ({
  key: 'wear', seconds: 8.5, still: 6.4, alt: 'The narrowest place of the nozzle, cut open. The wall gets hot first. Then the hot gas takes a little of it away, so the opening grows. Beside it the opening seen from behind, with the ring that has gone. The wear is drawn 12 times as large as it is.',
  draw(p) {
    const { t, g } = p, f = firingOf(M), s0 = Math.min(1, Math.max(0, (t - 0.8) / 4.4)) * f.burnTime, i0 = Math.max(1, f.frames.findIndex((q) => q.t >= s0)), [qa, qb] = [f.frames[i0 - 1], f.frames[i0]], w = TIMES * (qa.throat + (qb.throat - qa.throat) * Math.min(1, (s0 - qa.t) / (qb.t - qa.t || 1)) - M.throatD), d = { ...M, throatD: M.throatD + w }, k = 2.5, s = setOf(M), y = 146, x = 200, glow = during(t, 0.3, 6, 0.6); open(p, now);
    g.save(); g.beginPath(); g.rect(0, 0, 404, 281); g.clip(); const o = overall(d), m = p.motor(d, { x: x - (setOf(d).throatX - (o.head + o.exitX) / 2) * k, y, k, gas: 0.25 + 0.75 * glow, lit: ['throat'], hush: 0.62 }); // the throat stands still in the picture
    g.save(); g.setLineDash([9, 6]); g.strokeStyle = '#fff'; g.lineWidth = 2.6; for (const sgn of [1, -1]) { p.path(s.path.filter(([v]) => Math.abs(v - s.throatX) < 24).map(([v, r]): Pt => [x + (v - s.throatX) * k, y - sgn * r * k]), false); g.stroke(); } g.restore();
    for (let i = 0; i < 26; i++) { const v = (t * (0.7 + 0.5 * luck(i)) + luck(i, 1)) % 1; p.at(during(t, 1, 5.4, 0.6) * (1 - v), () => { g.fillStyle = '#ffd7a0'; g.fillRect(x + v * 200, y + (i % 2 ? 1 : -1) * (M.throatD / 2) * k * (0.96 - 0.1 * luck(i, 2)) * (1 + 0.8 * v * v), 5, 2.4); }); } void m; g.restore();
    const cx = 524, cy = 112, r0 = 56, r1 = r0 * (d.throatD / M.throatD); g.fillStyle = '#3b4045'; g.beginPath(); g.arc(cx, cy, 88, 0, 7); g.fill(); g.fillStyle = INK.fire; g.beginPath(); g.arc(cx, cy, r1, 0, 7); g.fill(); g.fillStyle = '#121314'; g.beginPath(); g.arc(cx, cy, r0, 0, 7); g.fill(); p.text('Throat', cx, cy + 9, { size: WORD, align: 'center', bold: true }); p.at(ease(t, 3.6, 4.4), () => { p.text('worn away', cx, 234, { size: WORD, align: 'center', tone: INK.fire, bold: true }); p.text(`drawn ${TIMES} times`, cx, 264, { size: WORD - 3, align: 'center', tone: INK.muted }); }); foot(p, now);
  },
});
