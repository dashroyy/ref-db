// The lines about the gas and about room: the jet where it leaves the cone, the way through the charge, the particles in the exhaust, the length of the motor and the slim tail behind its case.
import { machFromArea, pressureRatio } from '../../lib/nozzle.ts';
import { burnBackOf, weakJet } from '../../lib/game/contract.ts';
import { P_AMB, fire, propOf, type MotorDesign } from '../../lib/game/motor.ts';
import { setOf } from '../../lib/game/nozzlepath.ts';
import { overall, wallAt } from '../../lib/game/outline.ts';
import { INK, during, ease, luck, mix, type Scene } from '../scene.ts';
import { FLOOR, M, WORD, dim, foot, kept, lead, open, solid, sway, type Now, type Pens, type Pt } from './lineparts.ts';

const SPLIT = 0.4; // the share of the outside pressure below which a jet is likely to come off the wall: the limit of this line, by Summerfield
/** The pressure in the chamber at its lowest in the main burn of a cold motor, as the check takes it. */
const cold = kept(() => { const bb = burnBackOf(M); return weakJet(M, fire(M, { tempC: -40 }, bb), bb).p; });
export const nozzle = (now?: Now): Scene => ({
  key: 'nozzle', seconds: 9, still: 5, alt: 'The cone of a nozzle with its jet. The gas of the jet pushes out, the air outside pushes in. While the cone gets wider the pressure of the jet falls, until the air pushes itself between the jet and the wall and the jet comes loose.',
  draw(p) {
    const { g, t } = p, u = sway(t - 0.6 < 0 ? 0 : t - 0.6, 8.8, 0.34), d = { ...M, exitD: mix(M.exitD, 262, u) }, k = 0.86, y = 140, s = setOf(d), o = overall(d), x0 = 118, X = (x: number) => x0 + (x - s.throatX) * k, P = propOf(d), at = (r: number) => (cold() * pressureRatio(machFromArea(Math.max(1.0001, (r / (d.throatD / 2)) ** 2), P.gamma), P.gamma)) / P_AMB, re = d.exitD / 2, pe = at(re); open(p, now);
    let rs = re; if (pe < SPLIT) { let a = d.throatD / 2, b = re; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (at(m) > SPLIT) a = m; else b = m; } rs = a; } const xs = pe < SPLIT ? s.throatX + ((s.exitX - s.throatX) * (rs - d.throatD / 2)) / (re - d.throatD / 2) : s.exitX, loose = pe < SPLIT; // where the pressure along the wall falls below that share
    const line: Pt[] = []; for (let i = 0; i <= 60; i++) { const x = mix(s.throatX - 175, xs, i / 60); line.push([X(x), Math.min(wallAt(s.path, x), 91)]); } const push = Math.max(-0.34, Math.min(0.5, 0.34 * Math.log(Math.max(0.05, loose ? SPLIT : pe)))), end = 700, e = line[line.length - 1]; for (let i = 1; i <= 20; i++) { const v = i / 20; line.push([mix(e[0], end, v), e[1] * (1 + push * Math.sin(Math.min(1, v * 1.5) * Math.PI * 0.5)) + 1.5 * Math.sin(t * 9 - v * 14) * v]); }
    const G = g.createLinearGradient(0, 0, W0, 0); G.addColorStop(0, '#fff3dc'); G.addColorStop(0.18, '#ffd9a0'); G.addColorStop(0.45, '#f08a3c'); G.addColorStop(0.8, 'rgba(190,74,24,0.75)'); G.addColorStop(1, 'rgba(120,40,12,0.15)'); const jet = () => p.path([...line.map(([x, r]): Pt => [x, y - r * k]), ...line.slice().reverse().map(([x, r]): Pt => [x, y + r * k])]); jet(); g.fillStyle = G; g.fill();
    g.save(); jet(); g.clip(); for (let i = 0; i < 60; i++) { const v = (t * (0.5 + 0.4 * luck(i)) + luck(i, 1)) % 1, x = mix(-10, 660, v ** 1.25), r = (luck(i, 2) - 0.5) * 1.6, w = line.reduce((a, q) => (q[0] <= x ? q[1] : a), 40); p.at(0.55 * (1 - 0.7 * v), () => { g.fillStyle = '#fff6e2'; g.fillRect(x, y + r * w * k, 5 + 24 * v, 2.2); }); } g.restore();
    p.motor(d, { x: X((o.head + o.exitX) / 2), y, k, gas: 0 });
    const ax = Math.min(560, X(s.exitX) + 44), r = line.reduce((a, q) => (q[0] <= ax ? q[1] : a), 60) * k, out = 46 * Math.min(1.5, loose ? SPLIT : pe), show = ease(t, 0.3, 0.9); for (const q of [1, -1]) { p.arrow(ax, y + q * (r - out - 2), ax, y + q * (r - 2), { tone: '#fff3dc', width: 10, show }); p.arrow(ax, y + q * (r + 50), ax, y + q * (r + 4), { tone: INK.acc, width: 10, show }); }
    if (loose) p.at(ease(u, 0.55, 0.8), () => { for (const q of [1, -1]) { const a = X(s.exitX) + 26, b = X(xs) + 34, ya = y + q * (re * 0.93) * k, yb = y + q * (rs * 1.12) * k; g.strokeStyle = INK.acc; g.lineWidth = 5; g.setLineDash([16, 9]); g.lineDashOffset = -t * 40; g.beginPath(); g.moveTo(a, ya); g.quadraticCurveTo((a + b) / 2, ya, b, yb); g.stroke(); g.setLineDash([]); } });
    p.text('Air', Math.min(604, ax + 18), Math.max(30, y - r - 26), { size: WORD, bold: true, tone: INK.acc }); p.at(1 - ease(u, 0.1, 0.3), () => p.text('Jet', ax + 62, y + 10, { size: WORD, bold: true, tone: '#2a1408' })); p.at(ease(u, 0.7, 0.95), () => p.text('the jet comes loose', 622, 268, { size: WORD, bold: true, align: 'right' })); foot(p, now);
  },
});
const W0 = 640;

/** The same hole, tighter: all its sizes by the share s, so that its area goes with the square of it. */
const tight = (s: number): MotorDesign => (M.port.kind === 'slots' ? { ...M, port: { ...M.port, coreD: M.port.coreD * s, slotW: M.port.slotW * s, slotD: M.port.slotD * s } } : M);
export const port = (now?: Now): Scene => ({
  key: 'port', seconds: 9, still: 5, alt: 'A motor cut open, with arrows for the gas that runs along the hole in the charge to the nozzle. Below it the opening through the charge and the opening of the throat at the same scale: the first divided by the second is this line. When the hole gets tighter the gas rushes, and the charge near the nozzle burns too fast.',
  draw(p) {
    const { g, t } = p, u = sway(Math.max(0, t - 0.6), 8.8, 0.3), s = mix(1, 0.7, u), d = tight(s), k = 0.385, y = 70, a = M.port.kind === 'slots' ? { ...M.port } : null, L = d.grainLength / 2; open(p, now); const m = p.motor(d, { x: 300, y, k, gas: 0.75, lit: ['charge', 'throat', 'closure', 'case', 'cone'] }); p.jet(m.exit - 2, y, m.exitR * 0.92, 0.9, 100);
    if (!a) return; const fast = 1 / s ** 2; for (let i = 0; i < 5; i++) { const v = (i + 0.5) / 5, x = mix(m.X(-L), m.X(L), v), l = Math.min(74, 13 + 34 * v * fast), z = 7 * Math.sin(t * 6 * fast + i); p.arrow(x - l / 2 + z * v, y, x + l / 2 + z * v, y, { tone: '#fff', width: 6 }); }
    p.at(ease(u, 0.35, 0.8), () => { const x0 = m.X(0.55 * L), x1 = m.X(L), r = (d.port as typeof a).coreD / 2, G = g.createLinearGradient(x0, 0, x1, 0); G.addColorStop(0, 'rgba(255,72,40,0)'); G.addColorStop(1, 'rgba(255,72,40,0.95)'); g.fillStyle = G; for (const q of [1, -1]) g.fillRect(x0, q > 0 ? m.Y(-r) - 4 : m.Y((d.port as typeof a).slotD / 2) - 4, x1 - x0, 8); p.text('burns too fast here', x1 + 6, 148, { size: WORD - 1, align: 'right', tone: INK.bad, bold: true }); });
    const kk = 0.86, cy = 214, x1 = 190, x2 = 412, hole = d.port as typeof a, w = (hole.slotW / 2) * kk, l = (hole.slotD / 2) * kk - w; g.fillStyle = INK.hot; g.beginPath(); g.arc(x1, cy, (hole.coreD / 2) * kk, 0, 7); g.fill(); for (let i = 0; i < hole.slots; i++) { g.save(); g.translate(x1, cy); g.rotate((i * 2 * Math.PI) / hole.slots); g.beginPath(); g.roundRect(-w, -l - w, 2 * w, l + w, [w, w, 0, 0]); g.fill(); g.restore(); }
    g.fillStyle = INK.hot; g.beginPath(); g.arc(x2, cy, (M.throatD / 2) * kk, 0, 7); g.fill(); p.text('Port', x1 - 70, cy + 9, { size: WORD, bold: true, align: 'right' }); p.text('Throat', x2 + 34, cy + 9, { size: WORD, bold: true }); p.text('÷', (x1 + x2) / 2 + 12, cy + 13, { size: 42, bold: true, align: 'center', tone: INK.muted }); foot(p, now);
  },
});

let puff: HTMLCanvasElement | null = null; const smokePuff = () => { if (puff) return puff; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, G = g.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, 'rgba(206,206,202,0.55)'); G.addColorStop(0.6, 'rgba(186,186,182,0.24)'); G.addColorStop(1, 'rgba(170,170,166,0)'); g.fillStyle = G; g.fillRect(0, 0, 64, 64); return (puff = c); };
/** Smoke that runs to the right from (x, y): how thick, 0 to 1. */
export const smoke = (p: Pens, x: number, y: number, r: number, thick: number, L = 460, n = 44) => { const { g, t } = p, c = smokePuff(); for (let i = 0; i < n; i++) { const v = (t * (0.22 + 0.1 * luck(i)) + luck(i, 1)) % 1, size = r * (1.1 + 4.6 * v ** 0.8), yy = y + (luck(i, 2) - 0.5) * r * (1 + 3.4 * v); p.at(thick * Math.min(1, 6 * v) * (1 - v) ** 0.5, () => g.drawImage(c, x + v * L - size, yy - size, 2 * size, 2 * size)); } };
export const ash = (now?: Now): Scene => ({
  key: 'ash', seconds: 9, still: 6.4, alt: 'The jet of a motor blows past a striped board. With few solid particles in the exhaust the board stays in sight. With many it disappears behind the smoke.',
  draw(p) {
    const { g, t } = p, u = ease(t, 3.2, 4.4) * (1 - ease(t, 8.3, 9)), y = 142, k = 0.62; open(p, now); g.save(); g.beginPath(); g.rect(0, -36, W0, now ? FLOOR + 41 : 400); g.clip(); const x = 392, w = 208; g.fillStyle = '#e9e7df'; g.fillRect(x, 42, w, 200); g.fillStyle = '#1b1d1f'; for (let i = 0; i < 5; i++) g.fillRect(x + 14 + i * 38, 56, 19, 172);
    const o = overall(M), ex = 176, m = p.motor(M, { x: ex - ((o.exitX - o.head) / 2) * k, y, k, gas: 1 }); smoke(p, ex + 34, y, 34, mix(0.08, 1, u), 520, 52); p.jet(m.exit - 2, y, m.exitR * 0.92, 1, 210); for (let i = 0; i < 90; i++) { if (luck(i, 5) > mix(0.07, 1, u)) continue; const v = (t * (0.5 + 0.3 * luck(i)) + luck(i, 1)) % 1; p.at(0.95 * (1 - v), () => { g.fillStyle = '#fff1d6'; g.beginPath(); g.arc(ex + v * 380, y + (luck(i, 2) - 0.5) * (66 + 130 * v), 2.6, 0, 7); g.fill(); }); }
    p.at(during(t, 0.3, 3.4, 0.4), () => p.text('few particles', 24, 36, { size: WORD, bold: true })); p.at(ease(t, 3.8, 4.4) * (1 - ease(t, 8.3, 8.8)), () => p.text('many particles', 24, 36, { size: WORD, bold: true })); g.restore(); foot(p, now);
  },
});

export const length = (now?: Now): Scene => ({
  key: 'length', seconds: 8.5, still: 3, alt: 'A motor in a place between two walls, with a dimension line from its front plug to the end of its cone. As the charge gets longer the motor grows, until there is no room left.',
  draw(p) {
    const { g, t } = p, u = ease(t, 3.6, 5.2) * (1 - ease(t, 7, 8.3)), e = { ...M, grainLength: mix(860, 1040, u) }, k = 0.386, o = overall(e), L = (o.exitX - o.head) * k, x0 = 58, y = 112; open(p, now); const full = x0 + L + 2 > 602, tone = full ? INK.bad : '#6d7478';
    solid(p, 12, 30, 34, 200); solid(p, 602, 30, 26, 200, tone); if (full) { g.strokeStyle = INK.bad; g.lineWidth = 4; g.beginPath(); g.moveTo(602, 30); g.lineTo(602, 230); g.stroke(); } p.motor(e, { x: x0 + L / 2, y, k, gas: 0 }); const s = ease(t, 0.5, 1.6); lead(p, x0, y + 40, x0, 214); p.at(s, () => lead(p, x0 + L, y + 40, x0 + L, 214)); dim(p, x0, 204, mix(x0 + 30, x0 + L, s), 204, { text: 'front plug to cone end', ty: 246, tx: 326, show: ease(t, 0.4, 1) }); foot(p, now);
  },
});

export const tail = (now?: Now): Scene => ({
  key: 'tail', seconds: 8.5, still: 4.6, alt: 'A motor whose nozzle sits right behind its case. A slim tube grows between the case and the nozzle, and two parts of the customer’s move in round it. The length of that tube is this line.',
  draw(p) {
    const { t } = p, u = sway(Math.max(0, t - 0.7), 8, 0.42), d: MotorDesign = { ...M, grainLength: 620, tubeL: mix(0.12, 1.5, u), tubeA: 3 }, k = 0.4, y = 124, o = overall(d), x0 = 24, X = (x: number) => x0 + (x - o.head) * k; open(p, now); p.motor(d, { x: X((o.head + o.exitX) / 2), y, k, gas: 0 });
    const s = setOf(d), from = X(d.grainLength / 2 + 74), to = from + d.tubeL! * d.caseOd * k; void s; const show = ease(u, 0.75, 0.98), w = 0.86 * 1.5 * M.caseOd * k, xx = mix(660, from + 0.07 * 1.5 * M.caseOd * k, show); solid(p, xx, 44, w, 56); solid(p, xx, 148, w, 56); p.at(ease(u, 0.2, 0.5), () => { lead(p, from, y + 14, from, 232); lead(p, to, y + 14, to, 232); dim(p, from, 222, to, 222, { text: 'slim tail', ty: 260 }); }); foot(p, now);
  },
});
