// The cut across the charge beside its sizes. Colour is the time at which the flame arrives, and the white points change the port. A charge that is not
// the same all along has a station to choose: the cut is made there, with the web and the pace of the flame of that place.
import { radiiAt, sectorOf, webAt, type Charge, type Piece } from '../lib/grain3d.ts';
import { frontRadii, webTo, type BurnBack, type Port } from '../lib/grain.ts';
import { bodiesOf, circlesOf, isLoose, lastWebOf } from '../lib/game/free.ts';
import { repeatsOf } from '../lib/grain.ts';
import { pictureSector } from './chargemesh.ts';
import { isPlain, chargeOf, grainOd, liningOd, type MotorDesign } from '../lib/game/motor.ts';
import { getField } from '../lib/game/contract.ts';
import { motorSvg, motorSection } from '../lib/game/sketch.ts';
import { bandOf, secs } from '../lib/game/view.ts';
import { label } from './icons.ts';
import { px as unit } from './size.ts';
import { turbo } from './studio.ts';

export interface CrossHooks {
  now(): MotorDesign; burned(): BurnBack | null; end(): number; // end: of the burn, s
  /** The time at which this web has burned, s. `cell`: which length of a charge that changes along the way, or −1. */
  timeOf(web: number, cell: number): number;
  drag(key: string, to: (from: MotorDesign) => number): void; drop(): void; grab(): void;
  /** A corner of a port drawn by hand goes to this share of the angle and this radius. And the board on which all of them are. */
  corner(i: number, share: number, r: number): void; board(): void;
}
const byId = (id: string) => document.getElementById(id)!;
interface Grip { key: string; r: number; a: number; y?: number } // y: how far above the axis of the motor the stick stands that it belongs to
/** Which corner of a port drawn by hand a handle is, or −1. */
const cornerOf = (key: string) => (/^pt\d+$/.test(key) ? +key.slice(2) : -1);

export function makeCross(hooks: CrossHooks) {
  const canvas = byId('section') as HTMLCanvasElement, ctx = canvas.getContext('2d')!, layer = document.createElement('canvas'), lc = layer.getContext('2d')!, box = byId('cross'), slider = byId('station') as HTMLInputElement, view = byId('side');
  label(byId('b-draw'), 'Draw', 'draw'); // opens the board: from any shape, because every one of them can be drawn on
  let px = 1, S = 0, img!: ImageData, when = new Float32Array(0), far = new Float32Array(0), turn = new Float32Array(0), stale = true, time = 0, grip: { key: string; from: number } | null = null, share = 0.4, seen = ''; // stale: the picture is out of date, because nobody could see it. far, turn: where a point lies, seen from the axis. share: of the length, from the front
  /** The canvas has as many points as the screen shows of it, at every size of the interface. */
  const fit = () => {
    px = unit(1) * Math.min(2, devicePixelRatio || 1); const n = Math.round((box.classList.contains('long') ? 190 : 230) * px); if (n === S) return false; S = n; for (const c of [canvas, layer]) c.width = c.height = S; img = ctx.createImageData(S, S); when = new Float32Array(S * S); far = new Float32Array(S * S); turn = new Float32Array(S * S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const z = i + 0.5 - S / 2, y = S / 2 - j - 0.5; far[j * S + i] = Math.hypot(y, z); turn[j * S + i] = Math.abs(Math.atan2(z, y)); } return true;
  };
  const scale = () => (S / 2 - 6 * px) / (hooks.now().caseOd / 2); // px per mm: the case fills the picture
  /** A charge that is the same all along needs no station. */
  const long = (d: MotorDesign) => !isPlain(d) || (d.segments ?? 1) > 1 || !!d.ends || d.port.kind === 'end';
  /** Where the cut is: the piece, the length of it with one port, and the length of the burn-back. In a gap between two pieces it is the end of the nearer one. */
  const place = (d: MotorDesign): { c: Charge; p: Piece; x: number; port: Port | null; cell: number; rear: boolean; groove: boolean } => {
    const c = chargeOf(d), want = share * c.length, off = (q: Piece) => Math.max(q.from - want, want - q.to, 0), p = c.pieces.reduce((a, b) => (off(b) < off(a) ? b : a)), x = Math.min(p.to - 0.01, Math.max(p.from + 0.01, want)), l = p.lengths.find((q) => x <= q.to) ?? p.lengths[p.lengths.length - 1], cell = hooks.burned()?.cells?.findIndex((q) => x >= q.from - 1e-6 && x <= q.to + 1e-6) ?? -1;
    return { c, p, x, port: l.port, cell, rear: !!d.rear && x > c.length * (1 - d.rear.share), groove: !!l.groove };
  };
  const radii = (at: ReturnType<typeof place>, a: number[]) => radiiAt(at.c, at.p, at.x, 0, a, frontRadii);

  // up in the picture is +y of the motor, which is +x of the port; +z is to the right
  const fill = () => {
    const d = hooks.now(), bb = hooks.burned(); if (!bb) return; if (isLoose(d)) { apart(d); return; } const at = place(d), k = scale(), R = (at.p.lengths.find((l) => at.x <= l.to)?.od ?? at.c.od) / 2, half = pictureSector(at.p), least = sectorOf(at.p), A = half === least ? 72 : Math.round((36 * half) / least), N = 90;
    round = []; // the web is worked out on a grid of angles and radii, over half a sector, and the points of the picture read it from there
    const web = new Float32Array((A + 1) * (N + 1)); let most = 0; for (let i = 0; i <= A; i++) { const a = (half * i) / A, c = Math.cos(a), s = Math.sin(a); for (let j = 0; j <= N; j++) { const r = (R * j) / N, v = webAt(at.c, at.p, at.x, r * c, r * s); web[i * (N + 1) + j] = v; if (v > most && Number.isFinite(v)) most = v; } }
    const M = 400, times = Float32Array.from({ length: M + 2 }, (_, i) => hooks.timeOf((most * i) / M, at.cell)), timeOf = (v: number) => { const u = Math.min(M, (v / (most || 1)) * M), i = Math.floor(u); return times[i] + (u - i) * (times[i + 1] - times[i]); };
    for (let q = 0; q < when.length; q++) {
      const r = far[q] / k; if (r >= R) { when[q] = -1; continue; } let a = turn[q] % (2 * half); if (a > half) a = 2 * half - a;
      const u = (a / half) * A, v = (r / R) * N, i = Math.min(A - 1, Math.floor(u)), j = Math.min(N - 1, Math.floor(v)), f = u - i, g = v - j, o = i * (N + 1) + j, y = (web[o] * (1 - g) + web[o + 1] * g) * (1 - f) + (web[o + N + 1] * (1 - g) + web[o + N + 2] * g) * f; when[q] = Math.max(1e-3, timeOf(y));
    }
    // the port as it was cast has a sharp edge, so it is drawn as an outline
    const own = repeatsOf(at.port), n = at.port ? Math.round((2 * Math.PI) / (own > 1 ? Math.PI / own : least)) * 48 : 0, all = Array.from({ length: n }, (_, i) => (2 * Math.PI * i) / n); port = n ? radii(at, all).map((r, i) => [Math.min(R, r), all[i]] as const) : []; if (Math.max(0, ...port.map((q) => q[0])) <= 0) port = [];
  };
  let port: (readonly [r: number, a: number])[] = [], round: [y: number, z: number, r: number][] = [];
  /** Propellant that stands free: a table of times against the web, and the web of each point from the nearest surface. */
  const apart = (d: MotorDesign) => {
    const at = place(d), k = scale(), R = grainOd(d) / 2, web = webTo(d.port, R), most = lastWebOf(d), M = 400, times = Array.from({ length: M + 2 }, (_, i) => hooks.timeOf((most * i) / M, at.cell)); port = []; round = circlesOf(d);
    for (let j = 0, q = 0; j < S; j++) for (let i = 0; i < S; i++, q++) { if (far[q] >= R * k) { when[q] = -1; continue; } const u = Math.min(M, (web((S / 2 - j - 0.5) / k, (i + 0.5 - S / 2) / k) / most) * M), n = Math.floor(u); when[q] = Math.max(1e-3, times[n] + (u - n) * (times[n + 1] - times[n])); }
  };
  const grips = (): Grip[] => {
    const d = hooks.now(), at = place(d), p = at.port, pre = at.rear ? 'rear.' : ''; if (!p) return []; if (p.kind === 'rod') return [{ key: 'boreD', r: p.boreD / 2, a: 0 }, { key: 'rodD', r: p.rodD / 2, a: Math.PI / 2 }];
    if (p.kind === 'sticks') { const y = Math.max(...bodiesOf(d).map((q) => q.y)); return [{ key: 'stickD', r: p.stickD / 2, a: Math.PI / 2, y }, { key: 'stickBore', r: p.stickBore / 2, a: -Math.PI / 2, y }]; } // on the uppermost stick, to its sides: there they stay while the ring of sticks finds its new place
    const gap = p.kind === 'star' ? Math.PI / p.points : p.kind === 'slots' ? Math.PI / p.slots : 0, on = (key: string, a: number) => ({ key, r: radii(at, [a])[0], a });
    if (p.kind === 'drawn' && !at.groove && !at.rear) return p.pts.map(([u, r], i) => { const a = (u * Math.PI) / p.arms; return { key: `pt${i}`, r: r + wider(at, p, a), a }; }); // the corners of half an arm
    return at.groove ? [on('grooves.d', 0)] : p.kind === 'star' ? [on(`${pre}tipD`, 0), on(`${pre}valleyD`, gap)] : p.kind === 'slots' ? [on(`${pre}slotD`, 0), on(`${pre}coreD`, gap)] : p.kind === 'circular' ? [on(`${pre}d`, 0)] : [];
  };
  /** A tapered core is wider here than its corners say, mm. */
  const wider = (at: ReturnType<typeof place>, p: Port, a: number) => radii(at, [a])[0] - frontRadii(p, 0, [a])[0];
  const xy = (r: number, a: number, y = 0) => [S / 2 + r * Math.sin(a) * scale(), S / 2 - (y + r * Math.cos(a)) * scale()];
  const draw = () => {
    if (stale) return; const d = hooks.now(), end = hooks.end(), D = img.data, band = bandOf(end), bands = Math.max(1, end / band); byId('band').textContent = secs(band); byId('grab').hidden = d.port.kind === 'end';
    for (let i = 0; i < when.length; i++) {
      const t = when[i], o = i * 4; if (t < 0) { D[o + 3] = 0; continue; } let c: [number, number, number];
      if (t < time) c = time < end && time - t < 0.07 ? [1, 0.93, 0.8] : [0.12, 0.1, 0.095];
      else {
        // a dark line between two bands, smoothed over about a point of the screen, and a thicker one at every fifth
        const s = t / band, b = Math.floor(s), right = i % S < S - 1 && when[i + 1] > 0 ? when[i + 1] : t, under = i + S < when.length && when[i + S] > 0 ? when[i + S] : t, slope = Math.max(1e-4, Math.hypot(right - t, under - t) / band), n = Math.round(s), k = !n || slope > 0.6 ? 1 : Math.min(1, Math.max(0.3, Math.abs(s - n) / slope / px - (n % 5 ? 0 : 0.4) + 0.3)); c = turbo(Math.min(0.94, 0.06 + (0.88 * (b + 0.5)) / bands)); c = [c[0] * k, c[1] * k, c[2] * k];
      }
      D[o] = c[0] * 255; D[o + 1] = c[1] * 255; D[o + 2] = c[2] * 255; D[o + 3] = 255;
    }
    lc.putImageData(img, 0, 0); ctx.clearRect(0, 0, S, S); ctx.drawImage(layer, 0, 0);
    if (port.length) { ctx.beginPath(); for (const [r, a] of port) { const [x, y] = xy(r, a); ctx.lineTo(x, y); } ctx.closePath(); ctx.fillStyle = time > 0 ? '#1f1a18' : '#121212'; ctx.fill(); }
    if (round.length) { ctx.beginPath(); for (const [y, z, r] of round) { const [u, v] = xy(z, Math.PI / 2, y), q = r * scale(); ctx.moveTo(u + q, v); ctx.arc(u, v, q, 0, 7); } ctx.fillStyle = time > 0 ? '#1f1a18' : '#121212'; ctx.fill('evenodd'); }
    const k = scale(), ring = (r: number, w: number, c: string) => { ctx.beginPath(); ctx.arc(S / 2, S / 2, r * k, 0, 7); ctx.lineWidth = Math.max(px, w * k); ctx.strokeStyle = c; ctx.stroke(); }, at = place(d), R = (at.p.lengths.find((l) => at.x <= l.to)?.od ?? grainOd(d)) / 2, Ri = d.caseOd / 2 - d.wall;
    const m = d.mount, Rl = m ? liningOd(d) / 2 : R; ring((Rl + Ri) / 2, Ri - Rl, '#4a4d50'); if (m?.kind === 'loose') { ring(Rl - m.gap / 2, m.gap, '#17181a'); ring(R + m.sleeve / 2, m.sleeve, '#c9b27a'); } else if (m) ring((R + Rl) / 2, m.fill, '#8fb3c4'); ring(d.caseOd / 2 - d.wall / 2, d.wall, '#c9cbcc');
    // the time beside every fifth line, along the longest way that the flame has. Of ways as long, the one nearest to straight down, where the numbers stand clear of each other
    const read = (r: number, a: number) => { const [x, y] = xy(r, a); return when[Math.min(S - 1, Math.round(y)) * S + Math.min(S - 1, Math.round(x))]; }, ways = Array.from({ length: 72 }, (_, q) => { const a = (q * Math.PI) / 36; return { a, v: read(R - 2, a) }; }), best = 0.97 * Math.max(...ways.map((w) => w.v)), way = ways.filter((w) => w.v >= best).reduce((p, w) => (Math.cos(w.a) < Math.cos(p.a) - 1e-6 ? w : p), ways[36]).a; let was = [-99, -99];
    const beside = (from: number, to: number, a: number, down = 0) => { const s = Math.sign(to - from); for (let i = 0, last = 0; i * 0.5 / k < Math.abs(to - from); i++) { const r = from + (s * i * 0.5) / k, [x, y] = xy(r, a, -down), v = when[Math.min(S - 1, Math.round(y)) * S + Math.min(S - 1, Math.round(x))], n = Math.floor(v / (5 * band)); if (v > 0 && n > last && n * 5 * band > time && (Math.abs(x - was[0]) > 32 * px || Math.abs(y - was[1]) > 13 * px)) { was = [x, y]; say(secs(n * 5 * band), x, y); } last = Math.max(last, n); } };
    ctx.font = `600 ${12 * px}px 'Barlow Semi Condensed', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3 * px; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.fillStyle = '#fff'; const say = (s: string, x: number, y: number) => { ctx.strokeText(s, x, y); ctx.fillText(s, x, y); };
    if (round.length) { const y0 = Math.min(...round.slice(1).map((q) => q[0])), b = d.port.kind === 'sticks' ? d.port : null, m = b ? (b.stickD + b.stickBore) / 4 : 0; for (const [from, to] of d.port.kind === 'rod' ? [[d.port.rodD / 2, 0], [d.port.boreD / 2, R]] : b && (b.stickD - b.stickBore) * k > 100 * px ? [[b.stickD / 2, m], [b.stickBore / 2, m]] : []) beside(from, to, Math.PI, -y0); } // straight down, from each burning face inward; the walls of thin sticks have no room for words
    else if (!port.length) say(`Burns at ${secs(+read(R / 2, 0).toFixed(1))}`, S / 2, S / 2); // the flame of an end burner comes to the whole cut at once
    else beside(1, R - 5 / k, way);
    for (const q of grips()) { const [x, y] = xy(q.r, q.a, q.y), a = 5 * px; ctx.beginPath(); ctx.rect(x - a, y - a, 2 * a, 2 * a); ctx.fillStyle = grip?.key === q.key ? '#83bcec' : '#fff'; ctx.lineWidth = 3 * px; ctx.strokeStyle = '#0d0e0f'; ctx.stroke(); ctx.fill(); }
  };
  /** The motor from the side, with the line where it is cut. */
  const side = (d: MotorDesign) => {
    const L = d.grainLength, x = place(d).x; slider.max = String(Math.round(L)); slider.value = String(Math.round(x)); byId('station-o').textContent = `${Math.round(x)} mm`; slider.setAttribute('aria-valuetext', `${Math.round(x)} mm from the front of the charge`); slider.style.setProperty('--at', `${(100 * x) / L}%`);
    const id = JSON.stringify(d); if (seen !== id) { seen = id; view.innerHTML = motorSvg(d); } const svg = view.firstElementChild!, b = motorSection(d).box, line = svg.querySelector('.cut') ?? svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')); line.setAttribute('class', 'cut'); line.setAttribute('d', `M${(x - L / 2).toFixed(1)} ${b[1]}v${b[3]}`);
  };
  /** The design or its burn-back has changed, or the picture has come into sight. */
  const fresh = () => { if (box.hidden || !box.getClientRects().length) { stale = true; return; } stale = false; const d = hooks.now(), is = long(d); box.classList.toggle('long', is); fit(); if (is) side(d); fill(); draw(); };

  const mouse = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * S, ((e.clientY - b.top) / b.height) * S]; }, radius = (e: PointerEvent, a: number) => { const [x, y] = mouse(e); return ((x - S / 2) * Math.sin(a) - (y - S / 2) * Math.cos(a)) / scale(); };
  canvas.onpointerdown = (e) => { const [x, y] = mouse(e), near = grips().map((q) => { const [a, b] = xy(q.r, q.a, q.y); return { q, d: Math.hypot(a - x, b - y) }; }).sort((a, b) => a.d - b.d)[0]; if (!near || near.d > 22 * px) return; const pt = cornerOf(near.q.key), at = place(hooks.now()); grip = { key: near.q.key, from: pt < 0 ? near.q.r - getField(hooks.now(), near.q.key) / 2 : wider(at, at.port!, near.q.a) }; canvas.setPointerCapture(e.pointerId); hooks.grab(); }; // from: a tapered core is wider here than its size says
  canvas.onpointermove = (e) => { const q = grip && grips().find((f) => f.key === grip!.key); if (!q || !grip) return; const i = cornerOf(q.key); if (i >= 0) { const [x, y] = mouse(e), a = Math.atan2(x - S / 2, S / 2 - y); hooks.corner(i, (a * repeatsOf(hooks.now().port)) / Math.PI, Math.hypot(x - S / 2, y - S / 2) / scale() - grip.from); return; } const v = 2 * (radius(e, q.a) - grip.from); hooks.drag(q.key, () => v); };
  canvas.onpointerup = canvas.onpointercancel = () => { if (!grip) return; grip = null; hooks.drop(); draw(); };
  canvas.ondblclick = () => { if (hooks.now().port.kind !== 'end') hooks.board(); }; byId('b-draw').onclick = () => hooks.board();
  const move = (x: number) => { share = Math.max(0, Math.min(1, x / hooks.now().grainLength)); fresh(); };
  slider.oninput = () => move(+slider.value);
  view.onpointerdown = (e) => { view.setPointerCapture(e.pointerId); pull(e); }; view.onpointermove = (e) => { if (e.buttons) pull(e); }; const pull = (e: PointerEvent) => { const svg = view.firstElementChild as SVGSVGElement, m = svg?.getScreenCTM(); if (m) move((e.clientX - m.e) / m.a + hooks.now().grainLength / 2); };
  return {
    fresh, get stale() { return stale; }, resized() { S = 0; fresh(); }, at(t: number) { if (Math.abs(t - time) < 0.02 && t !== 0) return; time = t; draw(); },
    /** Cut where this size can be seen. */
    see(key: string) { const d = hooks.now(), r = d.rear?.share, was = share; if (key.startsWith('rear') && r) { if (share < 1 - r) share = 1 - r / 2; } else if (key.startsWith('grooves') && d.grooves) { const l = chargeOf(d).pieces[0].lengths.find((q) => q.groove); if (l && !place(d).groove) share = (l.from + l.to) / 2 / d.grainLength; } else if (r && /^(tipD|valleyD|d|slotD|slotW|slots|coreD|points)$/.test(key) && share > 1 - r) share = 0.4; if (share !== was && !stale) fresh(); },
  };
}
