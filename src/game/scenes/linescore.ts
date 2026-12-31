// The four things that the customer weighs, the call, and the batch. The points come from the functions of the score (score.ts, callScore). Without a bid of the player the bars show an example, and no numbers.
import { CALL_SPAN, CONTRACT, burnBackOf, callScore, setPort } from '../../lib/game/contract.ts';
import type { CallNow, ScoreNow } from '../../lib/game/figureof.ts';
import { fire, type Firing } from '../../lib/game/motor.ts';
import { CALL_SHARE, MEDALS, mayLose, pointsOf, type LineKey } from '../../lib/game/score.ts';
import { INK, ease, firingOf, mix, type Scene } from '../scene.ts';
import { M, STEEL, WORD, area, dim, kept, lead, level, type Pens, type Pt } from './lineparts.ts';

const NAME: Record<string, string> = { mass: 'Weight', cost: 'Cost', days: 'Delivery', reliability: 'Failures' };
/** A bid a little lighter, cheaper and safer than that of the rival, and a little later. */
const SAMPLE = kept((): ScoreNow => { const w = CONTRACT.weights, q: [LineKey, number, number][] = [['mass', 0.92, CONTRACT.rival.mass], ['cost', 0.86, CONTRACT.rival.cost], ['days', 1.04, CONTRACT.rival.days], ['reliability', 0.55, CONTRACT.rival.lost]]; return { rows: q.map(([key, ratio, rival]) => ({ key, ratio, counts: w[key], points: pointsOf(key, ratio * rival, rival) })) }; });
export const score = (now?: ScoreNow): Scene => ({
  key: 'score', seconds: 10, still: 7.4, alt: 'Four pairs of bars: weight, cost, delivery and failures, yours over that of the rival. Shorter is better. Each brings points by what it counts, and the points together run along a scale with marks for silver, gold and platinum.',
  draw(p) {
    const { g, t } = p, q = now?.rows.length ? now : { ...SAMPLE(), lit: now?.lit }, x = 104, unit = 196, most = 330; p.sheet(false); let sum = 0;
    q.rows.forEach((r, i) => {
      const y = 38 + i * 54, at = 0.5 + i * 1.1, u = ease(t, at, at + 0.8), far = r.ratio * unit > most, w = Math.min(most, r.ratio * unit), good = r.ratio < 0.999, points = Math.round(r.points), quiet = q.lit && q.lit !== r.key ? 0.38 : 1;
      p.at(quiet, () => { p.text(NAME[r.key], x - 16, y + 30, { size: WORD, bold: q.lit === r.key, align: 'right' }); g.fillStyle = good ? INK.good : INK.acc; g.fillRect(x, y + 4, w * u, 18); if (far && u > 0.95) { g.fillStyle = INK.back; for (const a of [18, 28]) { g.beginPath(); g.moveTo(x + w - a, y + 26); g.lineTo(x + w - a + 9, y); g.lineTo(x + w - a + 14, y); g.lineTo(x + w - a + 5, y + 26); g.fill(); } } g.fillStyle = '#71797e'; g.fillRect(x, y + 25, unit * ease(t, at - 0.2, at + 0.4), 9); p.at(ease(t, at + 0.6, at + 1), () => p.text(`${points}`, 508, y + 32, { size: WORD + 3, bold: true, align: 'right', tone: good ? INK.good : INK.ink })); });
      const share = ((1 - CALL_SHARE) * r.counts * r.points) / 100, go = ease(t, at + 0.8, at + 1.5), left = 30 + 5.8 * sum; if (go > 0.001) p.at(quiet, () => { g.fillStyle = good ? INK.good : INK.acc; g.fillRect(left, 292, 5.8 * share * go - 1.5, 22); }); sum += share;
    });
    p.text('Yours', x, 24, { size: WORD - 1, tone: INK.good }); p.text('Rival', x + 74, 24, { size: WORD - 1, tone: '#9aa2a7' }); p.text('Points', 508, 24, { size: WORD - 1, tone: INK.muted, align: 'right' }); p.text('less', 626, 126, { size: WORD - 1, tone: INK.muted, align: 'right' }); p.text('is better', 626, 156, { size: WORD - 1, tone: INK.muted, align: 'right' }); if (!q.own) p.text('Example', 626, 216, { size: WORD - 1, tone: INK.warn, align: 'right' });
    if (typeof q.call === 'number') { const go = ease(t, 5.4, 6); g.fillStyle = INK.warn; g.fillRect(30 + 5.8 * sum, 292, 5.8 * CALL_SHARE * q.call * go, 22); if (q.call > 25) p.at(go, () => p.text('call', 30 + 5.8 * sum, 282, { size: WORD - 2, tone: INK.warn })); }
    g.strokeStyle = INK.line; g.lineWidth = 2; g.strokeRect(29, 291, 582, 24); for (const m of MEDALS) if (m.from) { const X = 30 + 5.8 * m.from; g.fillStyle = '#fff'; g.fillRect(X - 1.5, 284, 3, 38); p.text(m.name.toLowerCase(), m.key === 'platinum' ? 612 : X, 346, { size: WORD - 2, tone: INK.ink, align: m.key === 'platinum' ? 'right' : 'center' }); }
  },
});

/** A round hole: the pressure rises to a peak at the end, where it is seen best. */
const LATE = kept(() => setPort(M, 'circular'));
/** The same motor at 20 °C and on a hot and a cold day, as far off as the orders go, so that the difference can be seen. */
const DAYS = kept(() => { const d = LATE(), bb = burnBackOf(d), at = (tempC: number) => fire(d, { tempC, holds: true }, bb); return { usual: at(20), warm: at(60), cold: at(-40) }; });
const curveOf = (f: Firing) => f.frames.map((q): Pt => [q.t, q.pHead]);
const FIRST = 7.4; // s, the part with the two temperatures
/** First what the temperature does to a motor: a higher peak, a shorter burn, the same area. */
function days(p: Pens, t: number, warm: boolean) {
  const { g } = p, { usual, ...q } = DAYS(), f = warm ? q.warm : q.cold, a = curveOf(usual), c = curveOf(f), Ta = a[a.length - 1][0], Tc = c[c.length - 1][0], X = 1.05 * Math.max(Ta, Tc), H = 1.16 * Math.max(usual.peak, f.peak), b = { x: 34, y: 62, w: 346, h: 244 }, x = (v: number) => b.x + (v / X) * b.w, y = (v: number) => b.y + b.h - (v / H) * b.h, tone = warm ? INK.c1 : INK.c2;
  const u = Math.min(1, Math.max(0, (t - 0.2) / 1.2)), v = Math.min(1, Math.max(0, (t - 1.7) / (1.2 * (Tc / Ta)))), top = (l: Pt[]) => l.reduce((m, z) => (z[1] > m[1] ? z : m)), A = top(a), C = top(c), says = (s: string, i: number, k: string) => p.at(ease(t, 3 + i * 0.8, 3.5 + i * 0.8), () => { p.text(k, 408, 118 + i * 74, { size: WORD, tone: INK.muted }); p.text(s, 408, 148 + i * 74, { size: WORD + 2, bold: true }); });
  g.strokeStyle = INK.line; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x, b.y + b.h); g.lineTo(b.x + b.w, b.y + b.h); g.stroke(); g.save(); g.setLineDash([9, 6]); area(p, b, a, { x: X, y: H, to: Math.max(0.01, u * Ta), tone: '#a9b0b4', fill: 0.14, line: 3, axes: false }); g.restore(); if (v > 0) area(p, b, c, { x: X, y: H, to: Math.max(0.01, v * Tc), tone, fill: 0.2, dot: v < 1, axes: false });
  p.text('20 °C', b.x + 8, 34, { size: WORD, tone: '#a9b0b4' }); p.at(ease(t, 1.5, 1.9), () => p.text(warm ? 'warmer' : 'colder', b.x + 96, 34, { size: WORD, bold: true, tone })); p.text('Pressure', b.x + 12, b.y + b.h - 20, { size: WORD - 2, tone: INK.muted });
  p.at(ease(t, 3, 3.4), () => { lead(p, x(A[0]), y(A[1]), x(Math.max(A[0], C[0])) + 14, y(A[1]), '#fff'); lead(p, x(C[0]), y(C[1]), x(Math.max(A[0], C[0])) + 14, y(C[1]), '#fff'); dim(p, x(Math.max(A[0], C[0])) + 10, y(A[1]), x(Math.max(A[0], C[0])) + 10, y(C[1]), { tone: '#fff' }); }); p.at(ease(t, 3.8, 4.2), () => dim(p, x(Ta), b.y + b.h + 14, x(Tc), b.y + b.h + 14, { tone: '#fff' }));
  says(warm ? 'higher' : 'lower', 0, 'Highest pressure'); says(warm ? 'shorter' : 'longer', 1, 'Time of the push'); says('about the same', 2, 'Total push (area)');
}
/** Then three calls of one firing: far off, nearer, and right. After the first part two of them are enough. */
const TRIES = [0.062, 0.03, 0];
export const call = (now?: CallNow): Scene => {
  const only = now?.only === 'score', warm = (now?.tempC ?? 60) > 20, tries = only ? TRIES : [TRIES[0], TRIES[2]], from = only ? 0 : FIRST; return {
  key: 'call', seconds: from + 3.5 * tries.length, still: 5.6, alt: `${only ? '' : `The same motor is fired at 20 °C and ${warm ? 'warmer. Warm it has a higher peak and a shorter burn' : 'colder. Cold it has a lower peak and a longer burn'}, and the area under the curve, its total push, stays about the same. `}A line for the peak pressure is drawn before the firing: the call. Then the motor is fired and its curve is measured. The nearer the line is to the measured peak, the more points it brings. A call that is right brings 100, one that is 8% off none.`,
  draw(p) {
    if (p.t < from) { p.sheet(false); return p.at(ease(p.t, -0.25, 0.2) * (1 - ease(p.t, from - 0.35, from)), () => days(p, p.t, warm)); }
    const { g } = p, t = p.t - from, f = firingOf(LATE()), c = curveOf(f), T = c[c.length - 1][0], i = Math.min(tries.length - 1, Math.floor(t / 3.5)), v = t - i * 3.5, off = tries[i], b = { x: 34, y: 62, w: 290, h: 244 }, H = 1.22 * f.peak, Y = (z: number) => b.y + b.h - (z / H) * b.h, u = Math.min(1, Math.max(0, (v - 0.8) / 1.1)), said = f.peak * (1 + 1.7 * off); p.sheet(false);
    p.text('Your call', b.x + 6, 34, { size: WORD, bold: true, tone: INK.warn }); level(p, b.x, b.x + b.w, Y(said), INK.warn, ease(v, 0, 0.6) * (1 - ease(v, 3.25, 3.5))); area(p, b, c, { x: T, y: H, to: Math.max(0.01, u * T), tone: INK.c1, fill: 0.16, dot: u < 1 && u > 0 }); p.text('Measured', b.x + 14, b.y + b.h - 22, { size: WORD, tone: '#f0b98e' }); const top = c.reduce((a, q) => (q[1] > a[1] ? q : a)); p.at(ease(u * T, top[0], top[0] + 0.2), () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x + (top[0] / T) * b.w, Y(top[1]), 6, 0, 7); g.fill(); });
    // how near it came, and what that is worth: straight from 100 at the middle to nothing at the ends
    const x0 = 372, x1 = 616, m = (x0 + x1) / 2, y0 = 262, y1 = 92, X = m + ((x1 - x0) / 2) * (off / CALL_SPAN), near = ease(v, 2, 2.6) * (1 - ease(v, 3.25, 3.5)), points = Math.round(callScore({ peak: f.peak * (1 + off), time: f.action * (1 + off), impulse: (f.impulse / 1e3) * (1 + off) }, f)), py = mix(y0, y1, points / 100);
    p.path([[x0, y0], [m, y1], [x1, y0]]); g.fillStyle = '#26313c'; g.fill(); g.strokeStyle = INK.acc; g.lineWidth = 3; p.path([[x0, y0], [m, y1], [x1, y0]], false); g.stroke(); g.strokeStyle = INK.line; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 - 6, y0); g.lineTo(x1 + 6, y0); g.stroke();
    p.text('exact', m, 292, { size: WORD - 1, align: 'center', tone: INK.muted }); const pc = `${Math.round(100 * CALL_SPAN)}%`; p.text(`−${pc}`, x0 - 4, 292, { size: WORD - 1, tone: INK.muted }); p.text(`+${pc}`, x1 + 6, 292, { size: WORD - 1, align: 'right', tone: INK.muted }); p.at(near, () => { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(X, y0); g.lineTo(X, py); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X, py, 8, 0, 7); g.fill(); p.text(`${points} points`, m, 54, { size: WORD + 6, bold: true, align: 'center' }); });
  },
}; };

/** A small motor, drawn plainly: there are eight of them. `state`: 0 full, 0 to 1 burning, 1 empty. */
function small(p: Pens, x: number, y: number, state: number, lost: number) {
  const { g } = p, L = 150, r = 17; if (lost > 0) { // it burst: two halves apart, and smoke that goes
    const a = 26 * ease(lost, 0, 0.5); p.at(1 - ease(lost, 0.15, 0.8), () => { const G = g.createRadialGradient(x + 78, y, 0, x + 78, y, 74); G.addColorStop(0, 'rgba(255,236,190,1)'); G.addColorStop(0.4, 'rgba(255,138,48,0.8)'); G.addColorStop(1, 'rgba(120,40,10,0)'); g.fillStyle = G; g.fillRect(x, y - 74, 156, 148); });
    for (const q of [-1, 1]) { g.save(); g.translate(x + 78 + q * (a + 20), y + q * 4); g.rotate(q * 0.16 * ease(lost, 0, 0.5)); g.fillStyle = '#4a4441'; g.beginPath(); const e: Pt[] = q < 0 ? [[-46, -r], [14, -r], [2, -5], [16, 3], [6, r], [-46, r]] : [[46, -r], [-8, -r], [4, -4], [-10, 5], [2, r], [46, r]]; e.forEach(([a_, b], i) => (i ? g.lineTo(a_, b) : g.moveTo(a_, b))); g.closePath(); g.fill(); g.strokeStyle = '#8b7a70'; g.lineWidth = 2; g.stroke(); g.restore(); } return;
  }
  const hot = state > 0 && state < 1; if (hot) p.jet(x + L + 18, y, 9, 1, 96); g.fillStyle = STEEL; g.beginPath(); g.moveTo(x + 14, y - r); g.lineTo(x + L - 8, y - r); g.lineTo(x + L + 2, y - 6); g.lineTo(x + L + 20, y - 12); g.lineTo(x + L + 20, y + 12); g.lineTo(x + L + 2, y + 6); g.lineTo(x + L - 8, y + r); g.lineTo(x + 14, y + r); g.quadraticCurveTo(x - 4, y + r - 3, x - 4, y); g.quadraticCurveTo(x - 4, y - r + 3, x + 14, y - r); g.closePath(); g.fill();
  const web = (r - 3 - 4) * (1 - state); g.fillStyle = state > 0 ? (hot ? '#ffb968' : '#26282a') : '#131415'; g.fillRect(x + 12, y - r + 3, L - 24, 2 * r - 6); if (web > 0.4) { g.fillStyle = '#b87840'; g.fillRect(x + 12, y - r + 3, L - 24, web); g.fillRect(x + 12, y + r - 3 - web, L - 24, web); }
}
export const batch = (): Scene => ({
  key: 'batch', seconds: 13, still: 5.4, alt: `Eight motors are fired one after the other: one of the ten lots of a batch of eighty. First one of them bursts: with one lost in a lot the customer still takes the batch. Then two burst: with two in a lot the batch comes back.`,
  draw(p) {
    const { t } = p, n = 8, half = 6.5, i = t < half ? 0 : 1, v = t - i * half, bad = i ? [2, 5] : [5], show = 1 - ease(v, half - 0.35, half); p.sheet(false); p.at(show * ease(v, -0.25, 0.2), () => {
      let lost = 0; for (let k = 0; k < n; k++) { const x = 26 + (k % 2) * 298, y = 38 + Math.floor(k / 2) * 62, at = 0.5 + k * 0.42, u = Math.min(1, Math.max(0, (v - at) / 0.75)), gone = bad.includes(k) ? Math.min(1, Math.max(0, (v - at - 0.25) / 1)) : 0; if (gone > 0) lost++; small(p, x, y, Math.min(0.999, u) === u ? u : 1, gone); if (u >= 1) p.tick(x + 234, y, !bad.includes(k), 10); }
      const ok = lost <= mayLose(10 * n) / 10, /* the eight stand for one of the ten lots of a batch of 80, which may lose 10 */ s = ease(v, 4.3, 4.8); p.at(s, () => { p.text(`${lost} lost in a lot`, 30, 326, { size: WORD + 6, bold: true, tone: ok ? INK.ink : INK.bad }); p.arrow(142, 316, 142 + 62 * s, 316, { tone: INK.muted, width: 6 }); p.text(ok ? 'the customer takes the batch' : 'the batch comes back', 224, 326, { size: WORD + 2, bold: true }); p.tick(610, 316, ok, 12); });
    });
  },
});
