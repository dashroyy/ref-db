// The opening film: a customer sends an order, the motor is drawn and comes apart, a check turns one line red and a change turns it green, it burns on the range, and the batch goes out of the door. One picture that moves on, in five
// parts. The motor is the rival's of the demonstration, first with a shorter charge, so that it misses the impulse of the order: that line, and no line that the player's first draft misses. Order, limits, values and curve come from
// the functions of the game.
//
//   PARTS             the five parts: when each begins, its title and its sentence, for the page around the picture
//   openScene(near)   the film. `near`: for a phone, where the words in the picture are few and large
import { sayLimit } from '../../lib/game/linenames.ts';
import { INK, W, during, ease, firingOf, luck, mix, type Pens, type Scene } from '../scene.ts';
import { CONTRACT, linesOf, review } from '../../lib/game/contract.ts';
/** The film draws eight motors for the eighty of the first contract: each stands for ten. */
const SHOWN = 8;
import { CUSTOMERS, type CustomerKey } from '../../lib/game/orders.ts';
import type { MotorDesign } from '../../lib/game/motor.ts';
import { overall, solidsOf, type Pt } from '../../lib/game/outline.ts';
import { chargeAt } from '../../lib/game/scenery.ts';
import { sayLine } from '../../lib/game/score.ts';
import { tonesOn } from '../../lib/game/brands.ts';
import { paintBrand } from '../brand.ts';

export const PARTS = [
  { at: 0, still: 3.6, title: 'Win the job', say: 'A customer needs eighty rocket motors. A rival wants the job too.' },
  { at: 4.8, still: 9.25, title: 'Design the motor', say: 'You choose the case, the charge (the fuel), its port (the hole) and the nozzle.' },
  { at: 10.6, still: 13.25, title: 'Check it', say: 'Each requirement of the contract is checked. Red means: change the motor.' },
  { at: 16.4, still: 19.6, title: 'Fire it', say: 'The charge burns from the inside outwards. The gauges draw the push.' },
  { at: 22, still: 27.2, title: 'Deliver the batch', say: 'All eighty are fired for the customer. A better motor brings a better medal.' },
], SECONDS = 27.6;

export const GOOD: MotorDesign = CONTRACT.rival.design, SHORT: MotorDesign = { ...GOOD, grainLength: GOOD.grainLength - 115 }, GROW = GOOD.grainLength - SHORT.grainLength, PAPER = '#eeece6', PEN = '#26313b';
const wide = (d: MotorDesign) => overall(d).length;
/** The motor with its front end at `hx`. */
const motorAt = (p: Pens, d: MotorDesign, hx: number, y: number, k: number, o: { burn?: number | null; apart?: number } = {}) => p.motor(d, { x: hx + (wide(d) * k) / 2, y, k, ...o });
/** The short motor with its middle drawn out by `u` of what it lacks. The tube is the same all along, so only a slice of it is stretched. */
function grown(p: Pens, hx: number, y: number, k: number, u: number) {
  const g = p.g, cut = hx - overall(SHORT).head * k, dx = GROW * k * u, part = (x: number, w: number, f: () => void) => { g.save(); g.beginPath(); g.rect(x, 0, w, 360); g.clip(); f(); motorAt(p, SHORT, hx, y, k); g.restore(); };
  if (u <= 0) return void motorAt(p, SHORT, hx, y, k); part(-W, W + cut + 0.8, () => {}); /* the pieces overlap a little, or a hairline shows between them */ part(cut, dx + 0.5, () => { g.translate(cut, 0); g.scale(dx + 2, 1); g.translate(-cut, 0); }); part(cut + dx - 0.8, W, () => g.translate(dx, 0));
}
/** The lines of a drawing, as somebody has drawn them on paper: every part as an outline. */
let lines: Pt[][] | null = null; const outlines = () => (lines ??= [...solidsOf(SHORT).flatMap((s) => ((s.n ?? 1) > 1 ? [] : [s.outline, s.outline.map(([x, r]): Pt => [x, -r])])), ...chargeAt(SHORT, 0).map((c) => c.line)]);
const wire = (p: Pens, hx: number, y: number, k: number, tone: string, w: number, from = -1e4) => { const g = p.g, h0 = overall(SHORT).head; g.save(); g.beginPath(); g.rect(from, 0, 2e4, 360); g.clip(); g.strokeStyle = tone; g.lineWidth = w; g.lineJoin = 'round'; for (const l of outlines()) { p.path(l.map(([x, r]): Pt => [hx + (x - h0) * k, y - r * k])); g.stroke(); } g.restore(); };
/** The outside of the closed motor, nose at 0, as [x, radius]. */
let skin: Pt[] | null = null; const skinOf = () => { if (skin) return skin; const h0 = overall(GOOD).head, L = wide(GOOD), all = solidsOf(GOOD), out: Pt[] = []; for (let i = 0; i <= 160; i++) { const x = h0 + (L * i) / 160; let r = 0; for (const s of all) for (let j = 0; j < s.outline.length; j++) { const [a, b] = [s.outline[j], s.outline[(j + 1) % s.outline.length]]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) r = Math.max(r, Math.abs(a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]))); } out.push([x - h0, r]); } return (skin = out); };

// ---- the five parts, each with its own clock ----
let rows: { label: string; limit: string; was: string; now: string; ok: boolean; share: number }[] | null = null;
/** The lines of the order with the values of both motors. */
const checked = () => { if (!rows) { const a = review(SHORT, undefined, CONTRACT).checks, b = review(GOOD, undefined, CONTRACT).checks; rows = linesOf(CONTRACT, GOOD).map((l, i) => ({ label: l.label, limit: sayLimit(l.limit), was: a[i].value, now: b[i].value, ok: a[i].pass, share: a[i].is / a[i].need })); } return rows; };

/** A sheet of paper with its middle at (x, y). `f` writes on it, from its upper left corner. */
function paper(p: Pens, x: number, y: number, w: number, hh: number, turn: number, show: number, f: () => void) { const g = p.g; p.at(show, () => { g.translate(x, y); g.rotate(turn); g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 26; g.shadowOffsetY = 10; g.fillStyle = PAPER; g.fillRect(-w / 2, -hh / 2, w, hh); g.restore(); g.translate(-w / 2, -hh / 2); f(); }); }
const rule = (p: Pens, x: number, y: number, w: number, tone = '#b9b5a9') => { p.g.fillStyle = tone; p.g.fillRect(x, y, w, 0.8); };
const badgeOn = (p: Pens, x: number, y: number, s: number) => paintBrand(p.g, CONTRACT.customer, 'sign', [x, y, s, s], tonesOn(CONTRACT.customer as CustomerKey, PAPER));

function order(p: Pens, t: number, near: boolean) {
  const go = ease(t, 3.7, 4.75), fade = 1 - ease(t, 3.65, 4.2), inn = ease(t, 0.05, 1.05), w = near ? 330 : 268, hh = near ? 330 : 306, px = near ? 320 : 226, py = 180 + 40 * (1 - fade), px0 = mix(px - 70, px, inn), k0 = (w - 40) / wide(SHORT);
  if (!near) { const r = ease(t, 1.9, 2.8), o = CONTRACT.rival; paper(p, mix(540, 482, r), 176 + 40 * (1 - fade), 196, 178, mix(0.08, 0.035, r), r * fade, () => { p.text('The rival’s motor', 16, 30, { size: 17, tone: PEN, title: true }); rule(p, 16, 40, 164, '#77746c'); ([['Weight', sayLine('mass', o.mass)], ['Cost', sayLine('cost', o.cost)], ['Delivery', sayLine('days', o.days)], ['Failures', sayLine('reliability', o.lost).replace(' lost', '')]] as const).forEach(([a, b], i) => { p.at(ease(t, 2.5 + 0.12 * i, 2.8 + 0.12 * i), () => { p.text(a, 16, 63 + 27 * i, { size: 14, tone: '#55565a' }); p.text(b, 180, 63 + 27 * i, { size: 14.5, tone: '#1c1d1e', align: 'right', bold: true }); rule(p, 16, 71 + 27 * i, 164); }); }); }); }
  paper(p, px0, py, w, hh, mix(-0.05, 0, inn), inn * fade, () => {
    badgeOn(p, 18, 16, near ? 34 : 28); p.text(CUSTOMERS[CONTRACT.customer as CustomerKey].name, near ? 64 : 56, near ? 32 : 28, { size: near ? 21 : 16, tone: PEN, title: true }); p.text(`Contract for ${CONTRACT.qty} motors`, near ? 64 : 56, near ? 50 : 43, { size: near ? 16 : 13, tone: '#55565a' }); rule(p, 18, near ? 60 : 54, w - 36, '#77746c');
    const top = near ? 172 : 146, step = near ? 34 : 24.5; checked().slice(0, near ? 4 : 6).forEach((l, i) => p.at(ease(t, 1.1 + 0.16 * i, 1.4 + 0.16 * i), () => { rule(p, 18, top + step * i, w - 36); p.text(l.label, 18, top + step * (i + 0.68), { size: near ? 18 : 13.5, tone: '#1c1d1e' }); p.text(l.limit, w - 18, top + step * (i + 0.68), { size: near ? 18 : 13.5, tone: '#1c1d1e', align: 'right', bold: true }); }));
  });
  // the sketch on the sheet leaves it and becomes the motor of the next part
  const y0 = 180 - hh / 2 + (near ? 116 : 100), hx0 = px0 - w / 2 + 20; p.at(ease(t, 0.8, 1.3), () => wire(p, mix(hx0, HX, go), mix(y0, HY, go), mix(k0, HK, go), go > 0.4 ? INK.acc : PEN, mix(0.7, 1.1, go)));
}
const HK = 0.44, HX = (W - wide(SHORT) * HK) / 2, HY = 172, AK = 0.33, AX = 106, FAR = 0.7; // where the motor stands large, and where its parts have room
function design(p: Pens, t: number, near: boolean) {
  const fill = ease(t, 0.1, 1.2), out = ease(t, 1.3, 2.4), back = ease(t, 5, 5.8), a = out * (1 - back), k = mix(mix(HK, AK, out), CK, back), hx = mix(mix(HX, AX, out), CX, back), y = mix(HY, near ? 96 : CY, back), g = p.g, edge = mix(HX - 6, W - HX + 6, fill);
  if (fill < 1) { wire(p, HX, HY, HK, INK.acc, 1.1, edge); g.save(); g.beginPath(); g.rect(0, 0, edge, 360); g.clip(); motorAt(p, SHORT, HX, HY, HK); g.restore(); p.at(1 - ease(fill, 0.9, 1), () => { g.fillStyle = INK.acc; g.fillRect(edge - 0.7, HY - 62, 1.4, 124); }); return; }
  const m = motorAt(p, SHORT, hx, y, k, { apart: FAR * a }), R = 0.5 * SHORT.caseOd * k, size = near ? 22 : 16, end = 5.1, far = FAR * 70 * a, note = (at: number, s: string, sub: string, x: number, yy: number, tx: number, ty: number) => p.note(s, x, yy, tx, ty, { size, show: during(t, at, end, 0.45), ...(near ? {} : { sub }) });
  p.at(0.45 * a, () => { g.strokeStyle = INK.muted; g.lineWidth = 0.8; g.setLineDash([14, 4, 2, 4]); g.beginPath(); g.moveTo(14, y); g.lineTo(W - 14, y); g.stroke(); g.setLineDash([]); });
  note(2.2, near ? 'Case' : 'Case', 'holds the pressure', m.X(-0.36 * SHORT.grainLength), y - R + 1, near ? 150 : 128, near ? 70 : 84); note(2.75, near ? 'Charge, the fuel' : 'Charge', 'the fuel. The hole is its port', m.X(0.08 * SHORT.grainLength), y - 0.62 * R, near ? 330 : 322, near ? 60 : 62); if (!near) note(3.3, 'Insulation', 'keeps the heat off the case', m.X(-0.2 * SHORT.grainLength), y + 0.955 * R, 196, 282);
  note(3.85, 'Nozzle', 'turns pressure into speed', m.exit + 2.5 * far - 22, y + 0.5 * R, near ? 500 : 470, near ? 290 : 282);
}
const CK = 0.42, CX = 56, CY = 78;
function check(p: Pens, t: number, near: boolean) {
  const all = near ? checked().slice(0, 4) : checked(), y = near ? 96 : CY, pull = ease(t, 2.7, 4.2), g = p.g, top = near ? 194 : 170, step = near ? 40 : 27, x0 = near ? 40 : 96, x1 = near ? 600 : 544, size = near ? 21 : 15.5, off = ease(t, 5.4, 5.8), done = t > 4.55;
  p.at(1 - off, () => { all.forEach((l, i) => p.at(ease(t, 0.05 + 0.05 * i, 0.4 + 0.05 * i), () => {
    const at = 0.55 + 0.17 * i, seen = t > at, bad = !l.ok && !done, yy = top + step * i, u = ease(t, at, at + 0.25), glow = !l.ok ? (done ? 1 - ease(t, 4.7, 5.5) : ease(t, at, at + 0.3)) : 1 - ease(t, at + 0.05, at + 0.6); if (seen) p.at(0.16 * glow, () => { g.fillStyle = bad ? INK.bad : INK.good; g.fillRect(x0 - 10, yy, x1 - x0 + 20, step); });
    rule(p, x0 - 10, yy + step, x1 - x0 + 20, '#3b3e40'); if (seen) p.at(u, () => p.tick(x0 + 4, yy + step * 0.5, !bad, near ? 7 : 5.5)); else { g.strokeStyle = INK.muted; g.lineWidth = 1.2; g.strokeRect(x0, yy + step * 0.5 - 4, 8, 8); }
    p.text(l.label, x0 + 24, yy + step * 0.66, { size, tone: seen && bad ? INK.bad : INK.ink, bold: seen && bad }); p.text(l.limit, x1, yy + step * 0.66, { size, tone: INK.muted, align: 'right' }); const drag = !l.ok && pull > 0 && !done; if (seen && !drag) p.at(u, () => p.text(done ? l.now : l.was, x1 - (near ? 124 : 104), yy + step * 0.66, { size, tone: bad ? INK.bad : INK.good, align: 'right', bold: true }));
    if (drag) { const X = x1 - (near ? 230 : 190), L = near ? 104 : 86, v = Math.min(1, mix(l.share, 1.025, pull) * 0.82); g.fillStyle = '#2b2e30'; g.fillRect(X, yy + step * 0.42, L, 6); g.fillStyle = v >= 0.82 ? INK.good : INK.bad; g.fillRect(X, yy + step * 0.42, L * v, 6); g.fillStyle = '#fff'; g.fillRect(X + 0.82 * L - 0.8, yy + step * 0.42 - 3, 1.6, 12); }
  })); });
  grown(p, CX, y, CK, pull); const R = 0.5 * SHORT.caseOd * CK, tail = CX + (wide(SHORT) - 250) * CK + GROW * CK * pull, a = CX + 40; // the size that is changed: the length of the tube
  p.at(during(t, 1.9, 5.3), () => { const yy = y + R + 20; g.strokeStyle = INK.acc; g.lineWidth = 1.1; g.beginPath(); g.moveTo(a, y + R + 3); g.lineTo(a, yy + 5); g.moveTo(tail, y + R + 3); g.lineTo(tail, yy + 5); g.moveTo(a, yy); g.lineTo(tail, yy); g.stroke(); for (const [x, s] of [[a, 1], [tail, -1]] as const) { g.fillStyle = INK.acc; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + 9 * s, yy - 3); g.lineTo(x + 9 * s, yy + 3); g.fill(); } p.text('Length', (a + tail) / 2, yy - 4, { size: near ? 19 : 14, tone: INK.acc, align: 'center', bold: true }); });
  p.at(during(t, 1.7, 4.9, 0.3), () => { const u = ease(t, 1.7, 2.5), hx = mix(560, tail, u), hy = mix(300, y + R + 19, u) - 30 * Math.sin(Math.PI * u); p.hand(t < 2.5 ? hx : tail, t < 2.5 ? hy : y + R + 19, t < 2.5 ? 0 : Math.min(1, (t - 2.5) / 0.5)); });
}
/** Smoke that the light of the jet reaches. `d`: seconds since ignition. */
function smoke(p: Pens, x: number, y: number, d: number, power: number) { const g = p.g; for (let i = 0; i < 30; i++) { const born = i * 0.115, a = d - born; if (a <= 0) continue; const v = a / 3.4; if (v > 1.4) continue; const X = x + 175 * (1 - Math.exp(-2.2 * a)) + 26 * a * luck(i, 1), Y = y + (luck(i, 2) - 0.5) * 34 - 16 * a * luck(i, 3), r = 12 + 34 * Math.sqrt(a), lit = power * Math.max(0, 1 - a / 1.6), G = g.createRadialGradient(X, Y, 0, X, Y, r), tone = `${Math.round(mix(96, 226, lit))},${Math.round(mix(100, 160, lit))},${Math.round(mix(104, 104, lit))}`; G.addColorStop(0, `rgba(${tone},${0.2 * Math.max(0, 1 - v / 1.4)})`); G.addColorStop(1, `rgba(${tone},0)`); g.fillStyle = G; g.fillRect(X - r, Y - r, 2 * r, 2 * r); } }
function fires(p: Pens, t: number, near: boolean) {
  const g = p.g, f = firingOf(GOOD), T = f.frames[f.frames.length - 1].t, top = Math.max(...f.frames.map((q) => q.F)), inn = ease(t, 0, 0.7), k = mix(CK, 0.28, inn), y = mix(near ? 96 : CY, 128, inn), hx = mix(CX, 78, inn), t0 = 1.75, u = Math.min(1, Math.max(0, (t - t0) / 3.1)), lit = t > t0, floor = 196, R = 0.5 * GOOD.caseOd * k, gone = 1 - ease(t, 5.2, 5.6), x1 = hx + wide(GOOD) * k;
  const frame = f.frames.reduce((a, b) => (Math.abs(b.t - u * T) < Math.abs(a.t - u * T) ? b : a)), power = lit && u < 1 ? Math.min(1, frame.F / top) * ease(t, t0, t0 + 0.12) : 0, flick = 1 + 0.05 * Math.sin(t * 43) + 0.04 * Math.sin(t * 71);
  p.at(inn * gone, () => { const F = g.createLinearGradient(0, floor, 0, floor + 34); F.addColorStop(0, '#23272a'); F.addColorStop(1, INK.back); g.fillStyle = F; g.fillRect(0, floor, W, 34); g.fillStyle = '#2e3235'; g.fillRect(0, floor, W, 1); g.fillStyle = '#33383b'; g.fillRect(28, 58, 34, floor - 58); g.fillStyle = '#42484c'; g.fillRect(28, 58, 34, 2); g.fillStyle = '#5b6368'; g.fillRect(62, y - 5, Math.max(0, hx - 62), 10);
    if (power) { g.save(); g.globalCompositeOperation = 'lighter'; const G = g.createRadialGradient(x1 + 90, floor + 4, 4, x1 + 90, floor + 4, 250); G.addColorStop(0, `rgba(255,150,70,${0.5 * power * flick})`); G.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = G; g.beginPath(); g.ellipse(x1 + 90, floor + 1, 240, 30, 0, 0, Math.PI); g.fill(); const S = g.createRadialGradient(x1 + 40, y, 4, x1 + 40, y, 300); S.addColorStop(0, `rgba(255,140,60,${0.13 * power * flick})`); S.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = S; g.fillRect(0, 0, W, floor); g.restore(); }
    for (const v of [0.2, 0.62]) { const x = hx + wide(GOOD) * k * v; g.fillStyle = '#596167'; g.beginPath(); g.moveTo(x - 8, y + R - 2); g.lineTo(x + 8, y + R - 2); g.lineTo(x + 15, floor); g.lineTo(x - 15, floor); g.fill(); g.fillStyle = '#727b81'; g.fillRect(x - 9, y + R - 3, 18, 3); }
    for (let i = 0; i < 3; i++) { const on = t > 0.75 + 0.3 * i && t < t0 + 0.1; g.fillStyle = on ? '#ff5a3a' : '#3b2422'; g.beginPath(); g.arc(45, 74 + 13 * i, 3.6, 0, 7); g.fill(); if (on) p.at(0.35, () => { g.beginPath(); g.arc(45, 74 + 13 * i, 8, 0, 7); g.fill(); }); } });
  p.at(gone, () => { if (lit) smoke(p, x1 + 26, y, t - t0, power); const shake = power * 0.5; g.save(); g.translate(shake * Math.sin(t * 61), shake * Math.sin(t * 83)); const m = motorAt(p, GOOD, hx, y, k, { burn: lit ? u : null }); p.jet(m.exit - 2, y, m.exitR * 0.92, power, 250); g.restore();
    p.at(ease(t, t0, t0 + 0.05) * (1 - ease(t, t0 + 0.06, t0 + 0.5)) * 0.3, () => { g.globalCompositeOperation = 'lighter'; g.fillStyle = '#ffd9a8'; g.fillRect(0, 0, W, 360); }); });
  sides(p, inn, 60); p.at(ease(t, 0.7, 1.2) * gone, () => { const box = near ? { x: 40, y: 268, w: 560, h: 76 } : { x: 78, y: 262, w: 484, h: 74 }; p.plot(box, f.frames.map((q) => [q.t, q.F / 1000]), { x: T, y: (1.12 * top) / 1000, to: lit ? u : 0, tone: INK.c2, dot: lit }); p.text('Thrust', box.x, box.y - 8, { size: near ? 19 : 14, tone: INK.muted }); });
  p.at(during(t, 2.3, 5.1), () => p.note('It burns from the inside outwards', hx + wide(GOOD) * k * 0.36, y - 0.42 * R, near ? 216 : 210, near ? 36 : 52, { size: near ? 20 : 15, tone: INK.hot }));
}
function delivers(p: Pens, t: number, near: boolean) {
  const g = p.g, inn = ease(t, 0, 0.5), floor = 286, D0 = 404, D1 = 566, D2 = 92, up = ease(t, 0.35, 1.5), roll = 600 * ease(t, 1, 3.7), k = 0.118, L = wide(GOOD) * k, rest = 1 - 0.55 * ease(t, 3.4, 4.1);
  p.at(inn * rest, () => {
    g.fillStyle = '#202325'; g.fillRect(0, 0, W, floor); g.fillStyle = '#26292b'; for (let x = 18; x < W; x += 74) g.fillRect(x, 0, 2, floor); g.fillStyle = '#2c3032'; g.fillRect(0, 62, W, 7); g.fillStyle = '#1b1d1f'; g.fillRect(0, floor, W, 74); for (const [a, b] of [[0, 58], [360, floor + 6]]) { const V = g.createLinearGradient(0, a, 0, b); V.addColorStop(0, INK.back); V.addColorStop(1, 'rgba(23,25,27,0)'); g.fillStyle = V; g.fillRect(0, Math.min(a, b), W, Math.abs(a - b)); } g.fillStyle = '#34383a'; g.fillRect(0, floor, W, 1);
    g.save(); g.beginPath(); g.rect(D0, D2, D1 - D0, floor - D2); g.clip(); const sky = g.createLinearGradient(0, D2, 0, floor); sky.addColorStop(0, '#6f8da3'); sky.addColorStop(0.72, '#d9dfdc'); sky.addColorStop(0.73, '#7d8583'); sky.addColorStop(1, '#a3a9a6'); g.fillStyle = sky; g.fillRect(D0, D2, D1 - D0, floor - D2); g.restore();
    p.at(0.2 * up, () => { g.fillStyle = '#dfe8ea'; g.beginPath(); g.moveTo(D0, floor); g.lineTo(D1, floor); g.lineTo(D1 - 60, floor + 40); g.lineTo(D0 - 190, floor + 40); g.fill(); });
    const y1 = mix(floor, D2 + 14, up); g.fillStyle = '#3a3f42'; g.fillRect(D0, D2, D1 - D0, y1 - D2); g.fillStyle = '#4a5054'; for (let y = y1 - 4; y > D2; y -= 13) g.fillRect(D0, y, D1 - D0, 1.6); // the shutter goes up
    g.save(); g.beginPath(); g.rect(-20, 0, D1 + 20, 360); g.clip(); const X0 = 46 + roll, all = SHOWN, gap = 40; g.fillStyle = '#70787d'; g.fillRect(X0 - 24, floor - 12, all * gap + 8, 5); g.fillStyle = '#23272a'; g.strokeStyle = '#8b9398'; g.lineWidth = 1.4; for (const v of [0, 0.5, 1]) { g.beginPath(); g.arc(X0 - 6 + v * (all * gap - 28), floor - 4, 4.6, 0, 7); g.fill(); g.stroke(); }
    const s = skinOf(); for (let i = 0; i < all; i++) { const x = X0 + gap * i, y = floor - 12, at = Math.min(1, Math.max(0, (x - D0 + 20) / 40)), r = 118 * k, G = g.createLinearGradient(x - r, 0, x + r, 0), dark = mix(1, 0.62, at), c = (a: number, b: number, d: number) => `rgb(${Math.round(a * dark)},${Math.round(b * dark)},${Math.round(d * dark)})`; if (x > D1 + 30) continue; G.addColorStop(0, c(78, 86, 92)); G.addColorStop(0.3, c(176, 187, 194)); G.addColorStop(0.55, c(126, 136, 143)); G.addColorStop(1, c(52, 58, 63)); const pts: Pt[] = [...s.map(([a, q]): Pt => [x + q * k, y - L + a * k]), ...s.slice().reverse().map(([a, q]): Pt => [x - q * k, y - L + a * k])]; p.path(pts); g.fillStyle = G; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 0.6; g.stroke(); g.fillStyle = c(60, 66, 70); g.fillRect(x - r * 0.86, y - L * 0.62, r * 1.72, 1.2); }
    g.restore(); g.fillStyle = '#202325'; g.fillRect(D1, D2, W - D1, floor - D2); g.fillStyle = '#596167'; g.fillRect(D0 - 5, D2 - 5, D1 - D0 + 10, 5); g.fillRect(D0 - 5, D2, 5, floor - D2); g.fillRect(D1, D2, 5, floor - D2);
  });
  sides(p, 1); const fall = Math.min(1, Math.max(0, (t - 3.7) / 0.42)), landed = t - 4.12, cx = near ? 200 : 146, cy = near ? 150 : 168; if (fall > 0) { const y = mix(-90, cy, fall * fall); if (landed > 0 && landed < 0.9) p.at(1 - landed / 0.9, () => { g.strokeStyle = '#fff0be'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy + 18, 46 + 90 * Math.sqrt(landed / 0.9), 0, 7); g.stroke(); }); medalAt(p, cx, y, 2.5); }
  p.at(ease(t, 4.35, 4.5), () => { const s = mix(1.35, 1, ease(t, 4.35, 4.55)); g.translate(near ? 200 : 290, near ? 306 : 190); g.rotate(-0.07); g.scale(s, s); g.strokeStyle = g.fillStyle = INK.good; g.lineWidth = 3; g.font = "600 32px 'Barlow Condensed', 'Barlow Semi Condensed', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText('ACCEPTED').width + 26; g.strokeRect(-w / 2, -22, w, 44); g.fillText('ACCEPTED', 0, 1.5); });
}
/** The picture ends softly at its sides, because the window may be wider than it is. */
const sides = (p: Pens, show: number, w = 70) => p.at(show, () => { for (const [a, b] of [[0, w], [W, W - w]]) { const G = p.g.createLinearGradient(a, 0, b, 0); G.addColorStop(0, INK.back); G.addColorStop(1, 'rgba(23,25,27,0)'); p.g.fillStyle = G; p.g.fillRect(Math.min(a, b), 0, w, 360); } });
/** The gold medal of the game (board.ts), its ribbon and disc, with the middle at (x, y). */
function medalAt(p: Pens, x: number, y: number, s: number) { const g = p.g, poly = (q: number[], c: string) => { g.beginPath(); for (let i = 0; i < q.length; i += 2) if (i) g.lineTo(q[i], q[i + 1]); else g.moveTo(q[i], q[i + 1]); g.closePath(); g.fillStyle = c; g.fill(); }; g.save(); g.translate(x, y); g.scale(s, s); g.translate(-24, -32); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 18; g.shadowOffsetY = 6; poly([12, 2, 22, 2, 27, 19, 19, 24], '#a2392a'); poly([36, 2, 26, 2, 21, 19, 29, 24], '#a2392a'); g.shadowColor = 'transparent'; poly([15.5, 2, 18.5, 2, 24.1, 21, 21.6, 22.5], '#e9e4da'); poly([32.5, 2, 29.5, 2, 23.9, 21, 26.4, 22.5], '#e9e4da');
  g.beginPath(); g.arc(24, 39, 18, 0, 7); g.fillStyle = '#e3b341'; g.fill(); g.strokeStyle = '#a3761a'; g.lineWidth = 2; g.stroke(); g.beginPath(); g.arc(24, 39, 14, 0, 7); g.strokeStyle = 'rgba(255,240,190,0.8)'; g.lineWidth = 1; g.stroke(); poly(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 4.6 : 10.6, a = (i * Math.PI) / 5; return [24 + r * Math.sin(a), 39 - r * Math.cos(a)]; }).flat(), '#fff0be'); g.restore(); }

/** What takes time is worked out before the first picture, so that no part begins with a hitch. */
const ready = () => { checked(); firingOf(SHORT); firingOf(GOOD); outlines(); skinOf(); };
export const openScene = (near = false): Scene => (ready(), {
  key: 'open', seconds: SECONDS, still: PARTS[1].still, alt: 'The game in half a minute. A customer orders eighty motors. The motor is drawn and comes apart into case, charge, insulation and nozzle. A check turns one line of the contract red, the motor is made longer, and the line turns green. It burns on the test range and draws its thrust. The motors leave through the door, eight of them in the picture, and a gold medal lands.',
  draw(p) { const { t } = p; let i = PARTS.length - 1; while (i && t < PARTS[i].at) i--; p.sheet(false); [order, design, check, fires, delivers][i](p, t - PARTS[i].at, near); },
});
