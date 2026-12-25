// The drawing board for the port: the cross-section of the motor with one arm picked out, whose corners are dragged, stepped or typed, and beside it what the shape does
// when it burns. It works on a copy of the design: only "Use this port" gives it to the bench, as one step of Undo, and Cancel leaves everything as it was.
// What a corner may do, the shapes to start from and the numbers are in lib/game/handport.ts.
import { evaluate } from '../lib/game/contract.ts';
import { HAND } from '../lib/game/cost.ts';
import { STARTS, addCorner, besides, broughtTo, degOf, dropCorner, gridsOf, guideWords, handOf, keepsPort, levelStep, liveOf, makeSteps, moveCorner, radiiOf, roughOf, setArms, setCurve, setRound, shareOf, sharpOf, snapCorner, splitOf, startFrom, whyOf, type Guide, type Hand, type Live, type Split, type Stop } from '../lib/game/handport.ts';
import { grainOd, isPlain, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import { choiceOf } from '../lib/game/options.ts';
import { amount } from '../lib/game/span.ts';
import { DRAWN_MOST, farOf, lastWeb, piecesAt, type Port } from '../lib/grain.ts';
import { h, morph, off, svg } from './dom.ts';
import { icon, label } from './icons.ts';
import { makeWindow } from './report.ts';
import { bestDay, dayBox, dayHow, days, gapOf, keepDay } from './daycard.ts';
import { dayPort, dayStart, offBy } from '../lib/game/daycurve.ts';
import { dayOf } from '../lib/game/career.ts';
import { phone, px } from './size.ts';
import { feel } from './sound/cue.ts';
import { term } from './words.ts';

export interface Aim { label: string; now: string; ok: boolean }
export interface SketchHooks { now(): MotorDesign; use(d: MotorDesign): void; /** In a lesson, its goals, for the port on the drawing: the card that has them is behind the window. */ goals(l: Live): Aim[] }
/** A point of a front: its angle from the axis of the arm, its radius, and what the stretch that ends here is: straight, round, or the case itself. */
type Dot = [t: number, r: number, kind: 0 | 1 | 2];
const TURNS = [0.5, 1, 2, 5], STOPS: Record<Stop, (i: number, d: MotorDesign) => string> = {
  case: (_, d) => `As far out as it goes: ${(grainOd(d) / 2 - radiiOf(d)[1]).toFixed(1)} mm of propellant stays at the case.`, core: () => 'As far in as it goes: the core needs this room at the axis.',
  before: (i) => `The points keep their order, so this one cannot pass point ${i}.`, after: (i) => `The points keep their order, so this one cannot pass point ${i + 2}.`,
};
const mm = (v: number, n = 1) => `${v.toFixed(n)} mm`, deg = (v: number) => `${v.toFixed(1)}°`, clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** A step for an axis or a grid: 1, 2 or 5 times a power of ten, so that `most` of them fill v. */
const nice = (v: number, most: number) => { const e = 10 ** Math.floor(Math.log10(v / most)); return [1, 2, 5, 10].map((q) => q * e).find((q) => v / q <= most)!; };

/** The front after the web y in half an arm, point by point, closed along the case where the flame has reached it. */
function lineOf(p: Port, y: number, R: number): Dot[] {
  const { pieces, S } = piecesAt(p, y, R), out: Dot[] = [], add = (x: number, z: number, kind: 0 | 1 | 2) => out.push([Math.atan2(z, x), Math.hypot(x, z), kind]), along = (a: number, b: number) => { const n = Math.ceil((b - a) / 0.05); for (let i = out.length ? 1 : 0; i <= n; i++) out.push([a + ((b - a) * i) / n, R, 2]); };
  let at = 0; for (const q of pieces) {
    const a = Math.atan2(q.from[1], q.from[0]), b = Math.atan2(q.to[1], q.to[0]); if (a > at + 1e-6) along(at, a); if (!out.length) add(q.from[0], q.from[1], 0); at = b;
    if (q.arc) { const u = Math.atan2(q.from[1] - q.y, q.from[0] - q.x), w = Math.atan2(q.to[1] - q.y, q.to[0] - q.x), turn = ((w - u + 9 * Math.PI) % (2 * Math.PI)) - Math.PI, n = Math.max(1, Math.ceil(Math.abs(turn) / 0.08)); for (let i = 1; i <= n; i++) add(q.x + q.r * Math.cos(u + (turn * i) / n), q.y + q.r * Math.sin(u + (turn * i) / n), 1); }
    else add(q.to[0], q.to[1], q.grows ? 1 : 0);
  }
  if (at < S - 1e-6) along(at, S); return out;
}

export function makeSketcher(hooks: SketchHooks) {
  document.body.append(h('dialog', { id: 'draw', className: 'win' })); const win = makeWindow('draw', 'Draw the port'), box = win.box;
  let steps = makeSteps<MotorDesign>(hooks.now()), cur = steps.now(), was: Live | null = null, live: Live | null = null, split: Split | null = null, tip: ReturnType<typeof levelStep> = null, left: MotorDesign | null = null, first = ''; // was: the motor as it is on the bench. left: a drawing that was given up. first: the port the board opened with
  /** The date, while the board has the curve of the day. `was` is then the motor whose firing is the curve, and nothing goes to the bench. */
  let day = '';
  let sel = 0, keep = true, snap = 1, y = 0, playing = 0, guides: Guide[] = [], stop: Stop | null = null, told = '', busy = false; // snap: which step of the grid, or −1. y: web burned in the picture, mm
  const port = () => handOf(cur), S = () => Math.PI / port().arms, Rg = () => grainOd(cur) / 2, Ro = () => cur.caseOd / 2, same = (a: MotorDesign, b: MotorDesign) => JSON.stringify(a.port) === JSON.stringify(b.port), shift = () => same(cur, steps.now());

  // ---- the page of it ----
  const press = (text: string, name: string, go: () => void, title: string, id = '') => h('button', { type: 'button', ...(id ? { id } : {}), title, onclick: go }, ...(name ? [icon(name)] : []), h('span', {}, text));
  const b = { undo: press('Undo', 'undo', () => go(steps.undo()), 'Undo in this window (Ctrl + Z)', 'dr-undo'), redo: press('Redo', 'redo', () => go(steps.redo()), 'Redo in this window (Ctrl + Shift + Z)', 'dr-redo'), add: press('Add point', 'pt-add', () => insert(), 'A new point after the selected one. Or press on the line'), drop: press('Remove point', 'pt-drop', () => remove(), 'Remove the selected point (Delete)') };
  const arms = h('output', { id: 'dr-arms' }), less = press('−', '', () => count(-1), 'One arm fewer'), more = press('+', '', () => count(1), 'One arm more'); less.setAttribute('aria-label', 'One arm fewer'); more.setAttribute('aria-label', 'One arm more');
  const round = h('input', { type: 'text', id: 'dr-round', autocomplete: 'off', title: 'Radius of the corners that reach into the propellant. You can type a sum' }), kinds = [['Straight', false], ['Smooth', true]] as const, kind = kinds.map(([t, v]) => h('button', { type: 'button', textContent: t, onclick: () => take(setCurve(cur, v), v ? 'A smooth line through the points.' : 'Straight lines between the points.') }));
  const grid = h('select', { id: 'dr-snap', title: 'The grid that a point goes to. Hold Shift to move it freely', onchange: () => { snap = +grid.value; over(); } }), views = [['Whole', 'whole'], ['One arm', 'arm']] as const, view = views.map(([t, v]) => h('button', { type: 'button', textContent: t, onclick: () => { fitTo = v; if (v === 'arm') arm = 0; fit(); paint(); over(); } }));
  const set = (name: string, ...kids: Node[]) => h('div', { className: 'dr-set', role: 'group', 'aria-label': name }, ...kids), word = (text: string, to = '') => (to ? h('label', { htmlFor: to }, text) : h('span', {}, text));
  win.top.append(h('div', { className: 'dr-bar' }, set('Steps', b.undo, b.redo), set('Arms', word('Arms'), h('div', { className: 'dr-count' }, less, arms, more)), set('Line', word('Line'), h('div', { className: 'seg' }, ...kind)), set('Corner radius', word('Corner radius', 'dr-round'), round, word('mm')), set('Points', b.add, b.drop), set('Grid', word('Snap to', 'dr-snap'), grid), set('View', word('View'), h('div', { className: 'seg' }, ...view))));

  const canvas = h('canvas', { 'aria-hidden': 'true' }), ctx = canvas.getContext('2d')!, lay = svg('svg', { class: 'dr-svg', role: 'group', 'aria-label': 'The cross-section. Tab goes from point to point; the arrow keys move a point, and Delete removes it' }) as SVGSVGElement, field = h('div', { className: 'dr-view' }, canvas); field.append(lay);
  const back = svg('g'), line = svg('path', { class: 'dr-line' }), twin = svg('path', { class: 'dr-line twin' }), marks = svg('g'), dots = svg('g'), front = svg('g'); lay.append(back, twin, line, marks, dots, front);
  const says = h('p', { className: 'dr-says' }), where = h('span', { className: 'n' }), play = h('button', { type: 'button', id: 'dr-play', onclick: () => run(!playing) }), scrub = h('input', { type: 'range', id: 'dr-web', min: '0', max: '1000', step: '1', value: '0', 'aria-label': 'Web burned in the drawing', oninput: () => { const v = (+scrub.value / 1000) * last(); run(false); burnTo(v); } }), burned = h('output', { className: 'n' });
  const begin = h('div', { className: 'dr-starts' }), hint = h('p', { className: 'hint' }), table = h('div', { className: 'dr-pts' }), out = h('div', { className: 'dr-out' }), status = h('div', { className: 'sr', role: 'status' });
  const tick = h('input', { type: 'checkbox', id: 'dr-keep', checked: true, onchange: () => { keep = tick.checked; measure(); } }), kept = h('span', {}), use = h('button', { type: 'button', className: 'main', textContent: 'Use this port', onclick: () => { const d = liveOf(cur, keep ? was!.peak : 0).d; done = true; win.close(); hooks.use(d); } });
  const resize = h('label', { className: 'tick', 'data-k': 'keep' }, tick, kept), end = h('div', { className: 'dr-end' }, resize, h('button', { type: 'button', id: 'dr-cancel', textContent: 'Cancel', onclick: () => win.close() }), use); // on a phone the tick stands under the numbers, so that these have the room
  const byDay = h('button', { type: 'button', className: 'textual dr-by-day', textContent: 'Thrust curve of the day', title: 'Another motor, and a curve of thrust to follow. This drawing stays among the shapes', onclick: () => { win.close(); setTimeout(() => self_.open(dayOf())); } });
  const tabs = ['Numbers', 'Points', 'Shapes'], tab = tabs.map((t, i) => h('button', { type: 'button', textContent: t, onclick: () => show(i) })), show = (i: number) => { win.body.dataset.tab = String(i); tab.forEach((q, j) => q.setAttribute('aria-pressed', String(i === j))); };
  win.body.append(h('div', { className: 'dr' }, h('div', { className: 'dr-m' }, field, h('div', { className: 'dr-foot' }, says, where), h('div', { className: 'dr-play' }, play, scrub, burned)), h('div', { className: 'seg dr-tabs' }, ...tab), h('div', { className: 'dr-l' }, h('h2', {}, 'Start from'), begin, hint, byDay, h('h2', { className: 'dr-h' }, 'Points'), table), out, end), status); show(0); let done = false;

  // ---- where things are on the screen ----
  let W = 0, H = 0, V = { s: 1, x: 0, y: 0 }, fitTo: 'whole' | 'arm' | '' = 'whole', arm = 0, side = 1; // V: px for one mm, and where the axis of the motor is. arm, side: the half arm whose points stand on the drawing
  const whole = () => (Math.min(W, H) / 2 - px(14)) / Ro();
  const fit = () => {
    if (!fitTo) return; const m = px(14); if (fitTo === 'whole') V = { s: whole(), x: W / 2, y: H / 2 }; else { const wide = 2 * Ro() * Math.sin(Math.min(S(), Math.PI / 2)), s = Math.min((W - 2 * m) / wide, (H - 2 * m) / (1.04 * Ro())); V = { s, x: W / 2, y: H / 2 + (Ro() * s) / 2 }; }
  };
  const turn = (t: number) => 2 * S() * arm + side * t, at = (r: number, t: number): [number, number] => { const a = turn(t); return [V.x + V.s * r * Math.sin(a), V.y - V.s * r * Math.cos(a)]; }, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const spot = (e: { clientX: number; clientY: number }): [number, number] => { const r = lay.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, polar = (x: number, z: number) => ({ r: Math.hypot(x - V.x, z - V.y) / V.s, a: Math.atan2(x - V.x, V.y - z) });
  /** The half arm in which an angle lies. */
  const copyOf = (a: number): [arm: number, side: number] => { const n = Math.round(a / (2 * S())), N = port().arms; return [((n % N) + N) % N, a - 2 * S() * n < 0 ? -1 : 1]; };

  // ---- the section, on the canvas ----
  let fronts: { y: number; dots: Dot[] }[] = [], cast: Dot[] = [], reach: Dot[] = [], step = 4, shape: Hand | null = null, paths: { cast: Path2D; reach: Path2D; faint: Path2D } | null = null;
  const last = () => lastWeb(port(), Rg()), X = (r: number, a: number) => r * Math.sin(a), Y = (r: number, a: number) => -r * Math.cos(a);
  /** Once round the motor, in mm: half an arm out, its mirror image back, and so for each arm. */
  const round_ = (q: Dot[], path = new Path2D()) => { const N = port().arms, s = S(); for (let n = 0; n < N; n++) { for (let i = 0; i < q.length; i++) { const a = 2 * s * n + q[i][0]; if (!n && !i) path.moveTo(X(q[i][1], a), Y(q[i][1], a)); else path.lineTo(X(q[i][1], a), Y(q[i][1], a)); } for (let i = q.length - 1; i >= 0; i--) { const a = 2 * s * (n + 1) - q[i][0]; path.lineTo(X(q[i][1], a), Y(q[i][1], a)); } } path.closePath(); return path; };
  /** The stretches of a front in one whole arm that are of this kind. */
  const part = (q: Dot[], kind: 0 | 1, path = new Path2D()) => { for (const m of [1, -1]) for (let i = 1; i < q.length; i++) if (q[i][2] === kind) { const a = 2 * S() * arm + m * q[i - 1][0], c = 2 * S() * arm + m * q[i][0]; if (i === 1 || q[i - 1][2] !== kind) path.moveTo(X(q[i - 1][1], a), Y(q[i - 1][1], a)); path.lineTo(X(q[i][1], c), Y(q[i][1], c)); } return path; };
  const rebuild = () => {
    const p = port(), R = Rg(), end = last(), web = Math.min(end, R - farOf(p)); shape = p; step = nice(Math.max(web, 0.25 * R), 9); cast = lineOf(p, 0, R); reach = lineOf(p, web, R); fronts = []; for (let v = step; v < end * 0.995; v += step) fronts.push({ y: v, dots: lineOf(p, v, R) });
    const faint = new Path2D(); for (const f of fronts) for (let n = 0; n < p.arms; n++) for (const m of [1, -1]) f.dots.forEach((q, i) => { const a = 2 * S() * n + m * q[0]; if (!i || q[2] === 2) faint.moveTo(X(q[1], a), Y(q[1], a)); else faint.lineTo(X(q[1], a), Y(q[1], a)); }); paths = { cast: round_(cast), reach: round_(reach), faint };
  };
  /** What is left when the flame first reaches the case is hatched, as a drawing marks a part of its own. */
  const hatch = (() => { const c = document.createElement('canvas'), q = c.getContext('2d')!; let made = 0, p: CanvasPattern | null = null; return (k: number, s: number) => { const n = Math.max(4, Math.round(px(7) * k)); if (n !== made) { made = n; c.width = c.height = n; q.fillStyle = C.left; q.fillRect(0, 0, n, n); q.strokeStyle = 'rgba(255, 255, 255, 0.3)'; q.lineWidth = Math.max(1, 0.9 * k); q.beginPath(); for (const o of [-n, 0, n]) { q.moveTo(o - 2, n + 2); q.lineTo(o + n + 2, -2); } q.stroke(); p = ctx.createPattern(c, 'repeat'); } p!.setTransform(new DOMMatrix([1 / (k * s), 0, 0, 1 / (k * s), 0, 0])); return p!; }; })();
  const C = { case: '#9aa3ab', ins: '#494c4f', prop: '#5b4a3a', left: '#4b4139', gas: '#15171a', burnt: '#2a1f18', grow: '#f39a4d', eat: '#58c7a2', line: 'rgba(0, 0, 0, 0.38)', dim: 'rgba(26, 27, 28, 0.42)' };
  const paint = () => {
    if (!W) return; if (shape !== port()) rebuild(); const g = ctx, k = Math.min(3, devicePixelRatio || 1), R = Rg(), one = px(1) / V.s, disc = (r: number, c: string | CanvasPattern) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = c; g.fill(); }, stroke = (p: Path2D, c: string, w: number) => { g.strokeStyle = c; g.lineWidth = w * one; g.stroke(p); };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(k * V.s, 0, 0, k * V.s, k * V.x, k * V.y); g.lineJoin = 'round';
    disc(Ro(), C.case); disc(Ro() - cur.wall, C.ins); disc(R, hatch(k, V.s)); g.fillStyle = C.prop; g.fill(paths!.reach); stroke(paths!.faint, C.line, 1);
    const now = y > 0 ? lineOf(port(), Math.min(y, last() * (1 - 1e-6)), R) : cast; g.fillStyle = y > 0 ? C.burnt : C.gas; g.fill(y > 0 ? round_(now) : paths!.cast); if (y > 0) { g.fillStyle = C.gas; g.fill(paths!.cast); stroke(paths!.cast, 'rgba(150, 190, 220, 0.35)', 1); }
    // the arms that are not picked out stand back
    const a = 2 * S() * arm, s = S(); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 1.02 * Ro(), a + s - Math.PI / 2, a - s + 1.5 * Math.PI); g.closePath(); g.fillStyle = C.dim; if (port().arms > 1) g.fill();
    for (const f of fronts) if (f.y > y) { stroke(part(f.dots, 0), C.eat, 1.3); stroke(part(f.dots, 1), C.grow, 1.3); } if (y > 0) { stroke(part(now, 0), C.eat, 3); stroke(part(now, 1), C.grow, 3); }
  };

  // ---- what stands over it: axes, line, points, dimensions ----
  const N = (v: number) => v.toFixed(1), text = (x: number, z: number, t: string, cls = '', anchor = 'middle') => svg('text', { x: N(x), y: N(z), class: cls, 'text-anchor': anchor }, t), ray = (t: number, a: number, c: number, cls: string) => { const [x, z] = at(a, t), [u, v] = at(c, t); return svg('path', { d: `M${N(x)} ${N(z)}L${N(u)} ${N(v)}`, class: cls }); };
  const bow = (r: number, a: number, c: number, cls: string) => { const [x, z] = at(r, a), [u, v] = at(r, c), q = r * V.s, big = Math.abs(c - a) > Math.PI ? 1 : 0; return svg('path', { d: `M${N(x)} ${N(z)}A${N(q)} ${N(q)} 0 ${big} ${side * (c - a) > 0 ? 1 : 0} ${N(u)} ${N(v)}`, class: cls }); };
  /** An arrowhead at the end of a dimension, that points from (r0, t0) to (r1, t1). */
  const tipAt = ([x, z]: [number, number], [u, v]: [number, number]) => { const l = Math.hypot(u - x, v - z) || 1, ux = (u - x) / l, uz = (v - z) / l, a = px(9), w = px(2.6); return svg('path', { d: `M${N(u)} ${N(v)}L${N(u - a * ux - w * uz)} ${N(v - a * uz + w * ux)}L${N(u - a * ux + w * uz)} ${N(v - a * uz - w * ux)}Z`, class: 'dr-tip' }); };
  const pathOf = (m: 1 | -1) => cast.map(([t, r], i) => { const a = 2 * S() * arm + m * side * t; return `${i ? 'L' : 'M'}${N(V.x + V.s * r * Math.sin(a))} ${N(V.y - V.s * r * Math.cos(a))}`; }).join('');
  /** The line that a corner is held to, across the arm. */
  const guideAt = (g: Guide) => {
    if (g.kind === 'ring') return bow(g.at, -S(), S(), 'dr-guide'); const s = S(), R = Ro(), of = (u: number, w: number): [number, number] => { const r = Math.hypot(u, w), t = Math.atan2(w, u); return at(r, g.of === 'arm' ? t : s - t); }, [p, q] = g.kind === 'side' ? [of(0, g.at), of(Math.sqrt(R * R - g.at * g.at), g.at)] : [of(g.at, -0.5 * R * Math.sin(s)), of(g.at, 0.8 * R * Math.sin(s))]; return svg('path', { d: `M${N(p[0])} ${N(p[1])}L${N(q[0])} ${N(q[1])}`, class: 'dr-guide' });
  };
  /** A dimension that a press opens for typing: its field in the table takes the focus. */
  const typed = (what: 'r' | 'a', e: SVGElement) => { e.dataset.to = what; return e; };
  const place = (i: number) => { const q = port().pts[i]; return { r: q[1], t: q[0] * S() }; };
  const over = () => {
    if (!W) return; if (shape !== port()) rebuild(); const p = port(), s = S(), R = Ro(), [lo, hi] = radiiOf(cur), g = gridsOf(cur), n = p.pts.length; sel = clamp(sel, 0, n - 1);
    // the grid, and the axes of the arm and of the ridges beside it
    const ring = nice(R, 9), kids: Node[] = []; for (let r = ring; r < Rg(); r += ring) kids.push(bow(r, -s, s, 'dr-grid')); kids.push(ray(0, 0, R * 1.05, 'dr-axis'), ray(s, 0, R * 1.05, 'dr-axis'), ray(-s, 0, R * 1.05, 'dr-axis')); back.replaceChildren(...kids);
    line.setAttribute('d', pathOf(1)); twin.setAttribute('d', pathOf(-1));
    // the points: the same elements stay, so that the focus and a hand that holds one do too
    while (dots.childElementCount > n) dots.lastElementChild!.remove(); while (dots.childElementCount < n) dots.append(svg('g', { class: 'dr-p', tabindex: 0, role: 'slider' }, svg('circle', { r: 0, class: 'hit' }), svg('circle', { r: 0 }), svg('text', {})));
    [...dots.children].forEach((e, i) => {
      const q = place(i), [x, z] = at(q.r, q.t), name = e.lastElementChild!; e.setAttribute('transform', `translate(${N(x)} ${N(z)})`); e.classList.toggle('on', i === sel); e.children[0].setAttribute('r', N(px(14))); e.children[1].setAttribute('r', N(px(i === sel ? 6 : 5)));
      const a = turn(q.t), far = i === 0 || p.pts[i][1] >= p.pts[i - 1]?.[1]; name.textContent = String(i + 1); name.setAttribute('x', N(px(13) * Math.cos(a) * side + (far ? px(4) * Math.sin(a) : 0))); name.setAttribute('y', N(px(13) * Math.sin(a) * side + px(4)));
      for (const [k, v] of Object.entries({ 'aria-label': `Point ${i + 1} of ${n}`, 'aria-valuemin': lo, 'aria-valuemax': hi, 'aria-valuenow': q.r, 'aria-valuetext': `${mm(q.r)} from the centre${i && i < n - 1 ? `, ${deg(degOf(p, p.pts[i][0]))} from the axis of the arm` : i ? ', on the axis of the ridge' : ', on the axis of the arm'}` })) if (e.getAttribute(k) !== String(v)) e.setAttribute(k, String(v));
    });
    // the dimensions of the point that is selected, and the web
    const q = place(sel), O = at(0, 0), a = turn(q.t), nx = Math.cos(a) * side, nz = Math.sin(a) * side, d: Node[] = [ray(q.t, 0, q.r, 'dr-dim'), tipAt(O, at(q.r - px(7) / V.s, q.t))], free = sel > 0 && sel < n - 1;
    // its number stands where it covers the fewest points and the least of the line
    const all = [...p.pts.map((_, i) => place(i)).filter((_, i) => i !== sel), ...cast.map(([t, r]) => ({ r, t }))].flatMap(({ r, t }) => [at(r, t), at(r, -t)]), room = (f: number, m: number) => { const [u, v] = at(q.r * f, q.t); return Math.min(px(34), ...all.map(([x, z]) => Math.hypot((x - u - m * px(26) * nx) * 0.6, z - v - m * px(10) * nz))); };
    let f = 0.5, m = 1, best = -1; for (const k of [-1, 1]) for (const g of [0.5, 0.42, 0.58, 0.34, 0.66, 0.74]) { const w = room(g, k); if (w > best + 1) { best = w; f = g; m = k; } } const mid = at(q.r * f, q.t);
    d.push(typed('r', text(mid[0] + m * px(6) * nx, mid[1] + m * px(6) * nz + px(4), `R ${q.r.toFixed(1)}`, 'dr-num', Math.abs(nx) < 0.3 ? 'middle' : m * nx > 0 ? 'start' : 'end')));
    if (free) { const ra = clamp(q.r * 0.72, px(34) / V.s, 0.9 * R), m = at(ra + px(12) / V.s, q.t / 2); d.push(bow(ra, 0, q.t, 'dr-dim'), typed('a', text(m[0], m[1] + px(4), deg(degOf(p, p.pts[sel][0])), 'dr-num'))); }
    const far = cast.reduce((u, v) => (v[1] > u[1] + 1e-6 ? v : u), cast[0]), E = -far[0], web = Rg() - far[1], w0 = at(far[1], E), w1 = at(Rg(), E), wm = at((far[1] + Rg()) / 2, E), b0 = turn(E); if (web * V.s > px(16)) d.push(ray(E, far[1], Rg(), 'dr-dim web'), tipAt(w1, w0), tipAt(w0, w1), text(wm[0] - px(7) * Math.cos(b0) * side, wm[1] - px(7) * Math.sin(b0) * side + px(4), `web ${web.toFixed(1)}`, 'dr-num web', Math.cos(b0) * side > 0 ? 'end' : 'start'));
    d.push(...guides.map(guideAt)); if (stop) d.push(stop === 'case' ? bow(hi, -s, s, 'dr-stop') : stop === 'core' ? bow(lo, -s, s, 'dr-stop') : ray(p.pts[stop === 'before' ? sel - 1 : sel + 1][0] * s, 0, R, 'dr-stop')); marks.replaceChildren(...d);
    arms.textContent = String(p.arms); off(less, p.arms <= 2); off(more, p.arms >= 12); kind.forEach((e, i) => e.setAttribute('aria-pressed', String(!!p.curve === kinds[i][1]))); if (document.activeElement !== round) round.value = p.curve ? '' : String(p.round ?? 0); round.disabled = !!p.curve; round.placeholder = p.curve ? 'smooth' : '';
    off(b.undo, !steps.back()); off(b.redo, !steps.ahead()); off(b.add, n >= DRAWN_MOST); off(b.drop, !free); view.forEach((e, i) => e.setAttribute('aria-pressed', String(fitTo === views[i][1])));
    if (grid.childElementCount !== 5 || grid.dataset.g !== String(g)) { grid.dataset.g = String(g); grid.replaceChildren(h('option', { value: '-1', textContent: 'nothing' }), ...g.map((v, i) => h('option', { value: String(i), textContent: `${v} mm, ${TURNS[i]}°` }))); } grid.value = String(snap);
    says.textContent = stop ? STOPS[stop](sel, cur) : guides.length ? `${guides.map(guideWords).join('. ')}.` : told || (box.classList.contains('finger') ? 'Drag a point. Touch the line to add one. Two fingers zoom.' : 'Drag a point. Press on the line to add one. The arrow keys move the selected point.'); says.classList.toggle('warn', !!stop);
    points(); marked();
  };

  // ---- the table of the points ----
  const points = () => {
    const p = port(), n = p.pts.length, [lo, hi] = radiiOf(cur), step_ = grids(), cell = (i: number, what: 'r' | 'a') => {
      const v = what === 'r' ? p.pts[i][1] : degOf(p, p.pts[i][0]), to = (d: MotorDesign, x: number) => (what === 'r' ? moveCorner(d, i, handOf(d).pts[i][0], x) : moveCorner(d, i, shareOf(p, x), handOf(d).pts[i][1]));
      return h('input', { type: 'text', id: `dr-${what}${i}`, defaultValue: v.toFixed(1), autocomplete: 'off', 'data-i': i, 'aria-label': `Point ${i + 1}, ${what === 'r' ? 'radius, mm' : 'angle, degrees'}`, title: what === 'r' ? `${lo} to ${hi} mm. You can type a sum` : 'From the axis of the arm. You can type a sum',
        onchange: (e: Event) => { const q = e.currentTarget as HTMLInputElement, x = evaluate(q.value); if (Number.isNaN(x)) { q.setAttribute('aria-invalid', 'true'); say('Type a number.'); return; } q.removeAttribute('aria-invalid'); const m = to(steps.now(), x); stop = m.stop; guides = []; sel = i; take(m.d, '', '', true); q.value = q.defaultValue; },
        onkeydown: (e: KeyboardEvent) => { const s = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!s) return; e.preventDefault(); const m = to(cur, v + s * (e.shiftKey ? 10 : 1) * (what === 'r' ? step_[0] : step_[1])); stop = m.stop; guides = []; take(m.d, '', `type ${what}${i}`, true); } });
    };
    morph(table, [h('table', { className: 'dr-t' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Point'), h('th', { scope: 'col' }, 'Radius, mm'), h('th', { scope: 'col' }, 'Angle, °'))), h('tbody', {}, ...p.pts.map((_, i) => h('tr', { 'data-k': `pt-${i}`, className: i === sel ? 'on' : '' }, h('th', { scope: 'row' }, String(i + 1)), h('td', {}, cell(i, 'r')), h('td', {}, i && i < n - 1 ? cell(i, 'a') : h('output', {}, degOf(p, p.pts[i][0]).toFixed(1)))))))]);
  };
  table.addEventListener('focusin', (e) => { const i = (e.target as HTMLElement).dataset.i; if (i !== undefined && +i !== sel) { sel = +i; stop = null; guides = []; over(); } });
  /** The steps of the arrow keys: those of the grid, or the smallest there are. */
  const grids = (): [number, number] => (snap < 0 ? [0.1, 0.1] : [gridsOf(cur)[snap], TURNS[snap]]);

  // ---- one change ----
  const say = (t: string) => { told = t; stop = null; guides = []; says.textContent = t; };
  /** The drawing as it now is. `key`: what is held down or typed on, so that all of it is one step of Undo. */
  const take = (d: MotorDesign, words = '', key = '', quiet = false) => { if (!quiet) { stop = null; guides = []; } told = words; cur = d; if (!shift()) steps.put(d, key); y = 0; run(false); refresh(); };
  const go = (d: MotorDesign) => { if (d === cur && shift()) return; cur = d; stop = null; guides = []; told = ''; y = 0; run(false); refresh(); };
  const count = (by: number) => { const d = setArms(cur, port().arms + by); if (!same(d, cur)) { arm = 0; take(d); if (fitTo === 'arm') { fit(); refresh(); } } }, remove = () => { const d = dropCorner(cur, sel); if (!d) return say('The two points on the axes stay.'), over(); take(d, `Point ${sel + 1} is gone.`); };
  const insert = () => { const P = port().pts, n = P.length, i = Math.min(sel, n - 2), q = addCorner(cur, (P[i][0] + P[i + 1][0]) / 2); if (!q) { say(n >= DRAWN_MOST ? `Half an arm has at most ${DRAWN_MOST} points.` : 'There is no room for a point between these two.'); return over(); } sel = q.i; take(q.d, `Point ${q.i + 1} is new.`); focus(); };
  const focus = () => (dots.children[sel] as SVGElement | undefined)?.focus({ preventScroll: true });
  /** Do what the hint says. Its key goes away while the next one is looked for, so the point that it moved takes the focus. */
  const follow = (q: { d: MotorDesign; words: string }) => { const a = port().pts, b = handOf(q.d).pts, i = a.length === b.length ? b.findIndex((v, k) => v[0] !== a[k][0] || v[1] !== a[k][1]) : -1; if (i >= 0) sel = i; take(q.d, `Done: ${q.words}.`); focus(); };
  round.onchange = () => { const v = evaluate(round.value); if (Number.isNaN(v)) return say('Type a number.'); take(setRound(cur, v)); round.value = String(port().round ?? 0); }; round.onkeydown = (e) => { const s = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!s) return; e.preventDefault(); take(setRound(cur, (port().round ?? 0) + s * 0.5 * (e.shiftKey ? 10 : 1)), '', 'round'); round.value = String(port().round ?? 0); };

  // ---- the hand on the drawing ----
  const touches = new Map<number, [number, number]>(); let held: { i: number; from: MotorDesign; dx: number; dz: number; arm: number; side: number; moved: boolean } | null = null, press_: { x: number; z: number; share: number; arm: number; side: number } | null = null, pan: { x: number; z: number; V: typeof V } | null = null, pinch: { l: number; V: typeof V; x: number; z: number } | null = null;
  /** The point under the hand, in whichever copy of the arm, or the place on the line. */
  const hit = (x: number, z: number, near: number) => {
    const p = port(), a = polar(x, z).a, n = copyOf(a)[0], was = [arm, side]; let best = near, found: { i: number; arm: number; side: number } | null = null; for (const m of [side, -side]) { arm = n; side = m; p.pts.forEach((q, i) => { const [u, v] = at(q[1], q[0] * S()), l = Math.hypot(u - x, v - z); if (l < best - 1e-6) { best = l; found = { i, arm: n, side: m }; } }); }
    [arm, side] = was; return found as { i: number; arm: number; side: number } | null;
  };
  const onLine = (x: number, z: number, near: number) => {
    const [n, m] = copyOf(polar(x, z).a), was = [arm, side]; arm = n; side = m; let best = near, share = -1; const q = cast.map(([t, r]) => at(r, t)); for (let i = 1; i < q.length; i++) { const [a, c] = q[i - 1], ex = q[i][0] - a, ez = q[i][1] - c, k = clamp(((x - a) * ex + (z - c) * ez) / (ex * ex + ez * ez || 1), 0, 1), l = Math.hypot(x - a - k * ex, z - c - k * ez); if (l < best) { best = l; const o = polar(a + k * ex, c + k * ez).a; share = Math.abs(wrap(o - 2 * S() * n)) / S(); } }
    [arm, side] = was; return share < 0 ? null : { share, arm: n, side: m };
  };
  const drag = (e: PointerEvent) => {
    const g = held!, [x, z] = spot(e), o = polar(x - g.dx, z - g.dz), t = side * wrap(o.a - 2 * S() * arm), P = handOf(g.from).pts, n = P.length, axis = g.i === 0 ? 0 : g.i === n - 1 ? S() : null, r = axis === null ? o.r : Math.max(0, o.r * Math.cos(t - axis)), share = clamp(t / S(), -0.2, 1.2), loose = e.shiftKey || snap < 0;
    const q = loose ? { share, r, guides: [] as Guide[] } : snapCorner(g.from, g.i, share, r, gridsOf(cur)[snap], TURNS[snap], px(e.pointerType === 'mouse' ? 6 : 9) / V.s), m = moveCorner(g.from, g.i, q.share, q.r); stop = m.stop; guides = m.stop ? [] : q.guides; told = ''; cur = m.d; const [lo, hi] = radiiOf(cur); feel(`draw-${g.i}`, place(g.i).r, lo, hi, loose ? 5 : gridsOf(cur)[snap]); g.moved = true; refresh(true);
  };
  const grab = (e: PointerEvent, i: number, on: { arm: number; side: number }, from = cur) => { arm = on.arm; side = on.side; sel = i; const [x, z] = spot(e), q = place(i), [u, v] = at(q.r, q.t); held = { i, from, dx: x - u, dz: z - v, arm, side, moved: false }; stop = null; guides = []; told = ''; y = 0; run(false); lay.classList.add('hold'); };
  const letGo = (undo = false) => { if (held) { if (undo) { cur = steps.now(); say(''); } else if (!shift()) steps.put(cur); held = null; stop = undo ? null : stop; guides = []; refresh(); } press_ = pan = null; lay.classList.remove('hold'); };
  lay.addEventListener('pointerdown', (e) => {
    const to = (e.target as SVGElement).dataset?.to; if (to && !e.button) { e.preventDefault(); show(1); const q = document.getElementById(`dr-${to}${sel}`) as HTMLInputElement | null; q?.focus(); q?.select(); return; }
    const [x, z] = spot(e), touch = e.pointerType !== 'mouse'; box.classList.toggle('finger', touch); touches.set(e.pointerId, [x, z]); lay.setPointerCapture(e.pointerId); if (e.button === 1) { e.preventDefault(); pan = { x, z, V: { ...V } }; return; } if (e.button) return;
    if (touches.size === 2) { letGo(true); const [p, q] = [...touches.values()]; pinch = { l: Math.hypot(p[0] - q[0], p[1] - q[1]), V: { ...V }, x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2 }; return; }
    const q = hit(x, z, px(touch ? 26 : 13)); if (q) { e.preventDefault(); grab(e, q.i, q); over(); paint(); focus(); return; }
    const l = onLine(x, z, px(touch ? 18 : 8)); if (l) { e.preventDefault(); press_ = { x, z, ...l }; return; } if (V.s > 1.02 * whole()) pan = { x, z, V: { ...V } }; else { const [n, m] = copyOf(polar(x, z).a); if (polar(x, z).r < Ro() && (n !== arm || m !== side)) { arm = n; side = m; paint(); over(); } }
  });
  /** The point that a press on the line makes, which then follows the hand. */
  const grow = (e: PointerEvent) => { const l = press_!; press_ = null; const q = addCorner(cur, l.share); if (!q) { say(port().pts.length >= DRAWN_MOST ? `Half an arm has at most ${DRAWN_MOST} points.` : 'There is no room for another point here.'); over(); return; } cur = q.d; grab(e, q.i, l, q.d); held!.dx = held!.dz = 0; told = `Point ${q.i + 1} is new.`; refresh(true); focus(); };
  lay.addEventListener('pointermove', (e) => {
    const [x, z] = spot(e); if (touches.has(e.pointerId)) touches.set(e.pointerId, [x, z]);
    if (pinch && touches.size === 2) { const [p, q] = [...touches.values()], l = Math.hypot(p[0] - q[0], p[1] - q[1]), s = clamp((pinch.V.s * l) / pinch.l, 0.8 * whole(), 40 * px(1)), k = s / pinch.V.s; V = { s, x: (p[0] + q[0]) / 2 - k * (pinch.x - pinch.V.x), y: (p[1] + q[1]) / 2 - k * (pinch.z - pinch.V.y) }; fitTo = ''; paint(); over(); return; }
    if (press_ && Math.hypot(x - press_.x, z - press_.z) > px(4)) grow(e); if (held) { if (held.moved || Math.hypot(x - held.dx - at(place(held.i).r, place(held.i).t)[0], z - held.dz - at(place(held.i).r, place(held.i).t)[1]) > px(2)) drag(e); point(null); return; }
    if (pan) { V = { ...pan.V, x: pan.V.x + x - pan.x, y: pan.V.y + z - pan.z }; fitTo = ''; paint(); over(); return; } if (e.pointerType === 'mouse') point(e);
  });
  const lift = (e: PointerEvent) => { touches.delete(e.pointerId); if (touches.size < 2) pinch = null; if (e.type === 'pointercancel') return letGo(true); if (press_) grow(e); letGo(); }; lay.addEventListener('pointerup', lift); lay.addEventListener('pointercancel', lift); lay.addEventListener('pointerleave', () => point(null));
  lay.addEventListener('wheel', (e) => { e.preventDefault(); const [x, z] = spot(e), s = clamp(V.s * 1.0015 ** -e.deltaY, 0.8 * whole(), 40 * px(1)), k = s / V.s; V = { s, x: x - k * (x - V.x), y: z - k * (z - V.y) }; fitTo = ''; paint(); over(); point(e); }, { passive: false });
  /** Where the mouse is, and what a press there would do. */
  const point = (e: MouseEvent | null) => {
    if (!e) { where.textContent = ''; front.replaceChildren(); return; } const [x, z] = spot(e), o = polar(x, z), n = copyOf(o.a)[0]; where.textContent = o.r > Ro() ? '' : `R ${mm(o.r)}, ${deg((Math.abs(wrap(o.a - 2 * S() * n)) * 180) / Math.PI)}`;
    const q = hit(x, z, px(13)), l = q ? null : onLine(x, z, px(8)); lay.style.cursor = q ? 'grab' : l ? 'copy' : V.s > 1.02 * whole() ? 'move' : ''; if (!l) { front.replaceChildren(); return; } const c = cast, was = [arm, side]; [arm, side] = [l.arm, l.side]; let i = c.findIndex((v) => v[0] >= l.share * S()); i = Math.max(1, i); const f = (l.share * S() - c[i - 1][0]) / (c[i][0] - c[i - 1][0] || 1), [u, v] = at(c[i - 1][1] + f * (c[i][1] - c[i - 1][1]), l.share * S()), a = px(5); [arm, side] = was; front.replaceChildren(svg('circle', { cx: N(u), cy: N(v), r: N(px(5)), class: 'dr-new' }), svg('path', { d: `M${N(u - a / 1.8)} ${N(v)}h${N(a * 1.1)}M${N(u)} ${N(v - a / 1.8)}v${N(a * 1.1)}`, class: 'dr-new' }));
  };
  field.addEventListener('focusin', (e) => { // on the box, not on the drawing: a drawing that listens to the focus becomes a stop of Tab itself
    const i = [...dots.children].indexOf((e.target as Element).closest('.dr-p')!); if (i >= 0 && i !== sel && !held) { sel = i; stop = null; guides = []; told = ''; over(); } });
  lay.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const p = port(), q = p.pts[sel], [dr, da] = grids(), k = e.shiftKey ? 10 : 1, v = { ArrowUp: [dr, 0], ArrowDown: [-dr, 0], ArrowRight: [0, da * side], ArrowLeft: [0, -da * side] }[e.key];
    if (v) { e.preventDefault(); const m = moveCorner(cur, sel, q[0] + shareOf(p, v[1] * k), q[1] + v[0] * k); if (same(m.d, cur) && !m.stop) { say('This point stays on its axis.'); return over(); } stop = m.stop; guides = []; take(m.d, '', `move ${sel}`, true); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); focus(); } else if (e.key === '+' || e.key === 'Insert') { e.preventDefault(); insert(); } else if (e.key === 'Enter') { e.preventDefault(); show(1); (document.getElementById(`dr-r${sel}`) as HTMLInputElement | null)?.select(); document.getElementById(`dr-r${sel}`)?.focus(); }
  });
  addEventListener('keydown', (e) => { // on the page: after a press on an empty place of the window nothing in it has the focus
    if (!box.open || (e.target !== document.body && !box.contains(e.target as Node))) return; const k = e.key.toLowerCase(); if (e.key === 'Escape' && held) { e.preventDefault(); e.stopPropagation(); letGo(true); return; } if (!(e.ctrlKey || e.metaKey) || e.altKey || (k !== 'z' && k !== 'y')) return;
    const f = e.target as HTMLInputElement; if (f instanceof HTMLInputElement && f.type === 'text' && f.value !== f.defaultValue && f !== round) return; /* the text that is being typed goes back first */ e.preventDefault(); e.stopPropagation(); if (held) return letGo(true); go(k === 'y' || e.shiftKey ? steps.redo() : steps.undo());
  });

  // ---- what the shape does when it burns ----
  let frame = 0, rest = 0, soon = 0, spent = 0, lastAt = 0; const DAYS = (v: number) => String(Math.round(v)), POUNDS = (v: number) => `£${(Math.round(v / 100) * 100).toLocaleString('en-GB')}`;
  /** Draw again in the next picture. The numbers follow the hand as fast as the machine can: a coarse burn-back now, and the full one when the hand rests. */
  const refresh = (moving = false) => { busy = moving; if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (!box.open) return; paint(); over(); clearTimeout(rest); const t = performance.now(), wait = Math.max(0, lastAt + Math.min(400, 2.5 * spent) - t); if (wait < 4) rough(); else if (!soon) soon = window.setTimeout(rough, wait); rest = window.setTimeout(measure, 160); }); };
  const rough = () => { soon = 0; if (!box.open) return; const t = performance.now(); if (isPlain(cur) || !live) live = roughOf(cur, keep ? was!.peak : 0, live ?? undefined); /* a charge that changes along the way takes far longer: its firing waits until the hand rests */ split = splitOf(port(), Rg(), 24); tip = null; results(); lastAt = performance.now(); spent = lastAt - t; };
  let aims: Aim[] = []; const measure = () => { clearTimeout(rest); if (soon) clearTimeout(soon); soon = 0; if (!box.open) return; live = liveOf(cur, keep ? was!.peak : 0); aims = day ? [] : hooks.goals(live); split = splitOf(port(), Rg(), 48); if (!busy) tip = day ? null : levelStep(cur); if (day && !busy && steps.back()) keepDay(day, offBy(live.f, was!.f), cur.port); results(); const w = whyOf(split, live.left); status.textContent = `${w.head}. Burning area, max ÷ min: ${live.ratio.toFixed(2)}. Slivers ${(100 * live.left).toFixed(0)}%.${day ? ` ${(100 * offBy(live.f, was!.f)).toFixed(1)}% off the curve of the day.` : ''}`; };
  /** The time at which a web has burned, and back, in the firing of this shape. */
  const timeAt = (f: Firing, v: number) => { const q = f.frames, i = q.findIndex((g) => g.y >= v - 1e-9); if (i <= 0) return i ? q[q.length - 1].t : q[0].t; const a = q[i - 1], c = q[i]; return a.t + ((c.t - a.t) * (v - a.y)) / (c.y - a.y || 1); }, webAt = (f: Firing, t: number) => { const q = f.frames, i = q.findIndex((g) => g.t >= t); if (i <= 0) return i ? q[q.length - 1].y : 0; const a = q[i - 1], c = q[i]; return a.y + ((c.y - a.y) * (t - a.t)) / (c.t - a.t || 1); };
  const burnTo = (v: number) => { y = clamp(v, 0, last()); paint(); play_(); cursors(); };
  const play_ = () => { const e = last(); scrub.value = String(Math.round((1000 * y) / e)); scrub.style.setProperty('--at', `${(100 * y) / e}%`); burned.textContent = `${y.toFixed(1)} of ${mm(e)}${live ? `, ${timeAt(live.f, y).toFixed(1)} s` : ''}`; label(play, playing ? 'Pause' : 'Burn it', playing ? 'pause' : 'play'); };
  const run = (on: boolean) => { cancelAnimationFrame(playing); playing = 0; if (on) { if (y >= last() * 0.999) y = 0; let t0 = 0; const from = y, next = (t: number) => { t0 ||= t; if (!box.open) return; playing = requestAnimationFrame(next); burnTo(from + ((t - t0) / 5000) * last()); if (y >= last()) run(false); }; playing = requestAnimationFrame(next); } play_(); };

  // two plots on one axis of time: what the edge is made of, and the thrust that comes of it
  const PW = 400, L = 38, Rr = 8, T = 8, B = 18; let t1 = 1; const chartEdge = svg('svg', { class: 'dr-plot', id: 'dr-edge', role: 'img' }), chartF = svg('svg', { class: 'dr-plot', id: 'dr-thrust', role: 'img' }), hair = [svg('line', { class: 'cursor' }), svg('line', { class: 'cursor' })];
  const figs = [['edge', 'mm', term('Burning edge'), chartEdge], ['thrust', 'kN', ['Thrust'], chartF]].map(([k, unit, name, e]) => h('div', { className: 'dr-fig', 'data-k': k as string }, h('p', {}, h('b', {}, ...(name as (Node | string)[])), unit as string), e as SVGElement));
  const tx = (t: number, w: number) => L + ((w - L - Rr) * t) / t1; let wide = PW;
  const frame_ = (e: SVGElement, tall: number, top: number, kids: Node[], i: number) => {
    const y1 = tall - B, step_ = nice(top, 4), ys: number[] = []; for (let v = 0; v <= top; v += step_) ys.push(v); const sy = (v: number) => y1 - ((y1 - T) * v) / top, xs = nice(t1, 6), at_: number[] = []; for (let v = 0; v <= t1 * 1.0001; v += xs) at_.push(v);
    e.setAttribute('viewBox', `0 0 ${wide} ${tall}`); e.replaceChildren(...ys.map((v) => svg('path', { d: `M${L} ${N(sy(v))}H${wide - Rr}`, class: 'grid' })), ...kids, svg('path', { d: `M${L} ${T}V${y1}H${wide - Rr}`, class: 'axis' }), ...ys.map((v) => text(L - 5, sy(v) + 4, String(+v.toFixed(2)), '', 'end')), ...at_.map((v, j) => text(tx(v, wide), tall - 4, `${+v.toFixed(2)}${j === at_.length - 1 ? ' s' : ''}`)), hair[i]); hair[i].setAttribute('y1', String(T)); hair[i].setAttribute('y2', String(y1));
  };
  const cursors = () => { if (!live) return; const x = N(tx(timeAt(live.f, y), wide)); for (const q of hair) { q.setAttribute('x1', x); q.setAttribute('x2', x); (q as SVGElement).style.display = y > 0 ? '' : 'none'; } };
  const plots = () => {
    const l = live!, q = split!, f = l.f, a = was!.f, tall = day ? (box.classList.contains('low') ? [80, 124] : [96, 164]) : box.classList.contains('low') ? [116, 88] : [136, 102]; wide = Math.max(240, (chartEdge.clientWidth || px(PW)) / px(1)); t1 = 1.03 * Math.max(f.burnTime, a.burnTime);
    const sum = q.y.map((_, i) => q.round[i] + q.side[i]), top = 1.12 * Math.max(q.around, ...sum), X_ = q.y.map((v) => tx(timeAt(f, v), wide)), y1 = tall[0] - B, sy = (v: number) => y1 - ((y1 - T) * v) / top, area = (lo: number[], hi: number[]) => `M${X_.map((x, i) => `${N(x)} ${N(sy(hi[i]))}`).join('L')}L${X_.map((x, i) => `${N(x)} ${N(sy(lo[i]))}`).reverse().join('L')}Z`, zero = q.y.map(() => 0), xw = tx(timeAt(f, q.web), wide);
    // the name of each part where it is thickest
    const best = (v: number[], lo: number[]) => { let i = 0, m = 0; v.forEach((u, j) => { const x = X_[j]; if (u > m * 1.02 && x > L + 34 && x < wide - 60) { m = u; i = j; } }); return { x: clamp(X_[i], L + 40, wide - 48), y: sy(lo[i] + v[i] / 2) + 4, tall: ((y1 - T) * v[i]) / top }; }, s1 = best(q.side, zero), s2 = best(q.round, q.side);
    frame_(chartEdge, tall[0], top, [svg('path', { d: area(zero, q.side), class: 'eat' }), svg('path', { d: area(q.side, sum), class: 'grow' }), svg('path', { d: `M${X_.map((x, i) => `${N(x)} ${N(sy(sum[i]))}`).join('L')}`, class: 'sum' }), svg('path', { d: `M${L} ${N(sy(q.around))}H${wide - Rr}`, class: 'round' }), text(wide - Rr, sy(q.around) - 4, `once round the case, ${Math.round(q.around)}`, 'end', 'end'), svg('path', { d: `M${N(xw)} ${T}V${y1}`, class: 'reach' }), ...(s1.tall > 15 ? [text(s1.x, s1.y, 'straight sides', 'on')] : []), ...(s2.tall > 15 ? [text(s2.x, s2.y, 'round parts', 'on')] : [])], 0);
    const F1 = 1.12 * Math.max(...f.frames.map((g) => g.F), ...a.frames.map((g) => g.F)) / 1e3, z1 = tall[1] - B, sz = (v: number) => z1 - ((z1 - T) * v) / F1, trace = (g: Firing) => `M${g.frames.map((v) => `${N(tx(v.t, wide))} ${N(sz(v.F / 1e3))}`).join('L')}`; frame_(chartF, tall[1], F1, [...(day ? [svg('path', { d: gapOf(f, a, (v) => N(tx(v, wide)), (v) => N(sz(v / 1e3))), class: 'gap' })] : []), svg('path', { d: trace(a), class: 'ghost' }), svg('path', { d: trace(f), class: 'live pf' })], 1);
    chartEdge.setAttribute('aria-label', `Burning edge against time: ${Math.round(sum[0])} mm at the start, of it ${Math.round(q.side[0])} mm straight. Once round the case is ${Math.round(q.around)} mm.`); chartF.setAttribute('aria-label', `Thrust against time, up to ${(F1 / 1.12).toFixed(1)} kN. Dashed: ${day ? 'the curve of the day' : 'the motor on the bench'}.`); cursors();
  };
  for (const e of [chartEdge, chartF]) { const to = (v: PointerEvent) => { if (!live) return; run(false); const r = e.getBoundingClientRect(), t = (((v.clientX - r.left) / r.width) * wide - L) * (t1 / (wide - L - Rr)); burnTo(t <= 0 ? 0 : webAt(live.f, t)); }; e.addEventListener('pointerdown', (v) => { e.setPointerCapture(v.pointerId); to(v); }); e.addEventListener('pointermove', (v) => { if (e.hasPointerCapture(v.pointerId)) to(v); }); }

  const keyOf = (dashed: string) => [h('p', { className: 'dr-key', 'data-k': 'key' }, h('span', { className: 'k live' }, 'this port'), h('span', { className: 'k ghost' }, dashed))];
  const results = () => {
    if (!live || !split || !was) return; const l = live, a = was, w = whyOf(split, l.left), pc = (v: number) => (100 * v).toFixed(1), ratio = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : 'no port'), low = l.port < 2, rows: [string | (Node | string)[], string, string, string, boolean?][] = [
      ['Web', a.web.toFixed(1), l.web.toFixed(1), 'mm'], [[h('i', {}), ...term('Slivers at the case')], pc(a.left), pc(l.left), '%'], ['Burning area, max ÷ min', a.ratio.toFixed(2), l.ratio.toFixed(2), ''], ['Port ÷ throat area', ratio(a.port), ratio(l.port), '', low], ['Propellant', amount(a.prop), amount(l.prop), 'kg'], ['Impulse', amount(a.impulse), amount(l.impulse), 'kN·s'], ['Peak pressure', a.peak.toFixed(1), l.peak.toFixed(1), 'MPa'], ['Core, once for a batch', POUNDS(a.core.cost), POUNDS(l.core.cost), ''], ['Core, working days', DAYS(a.core.days), DAYS(l.core.days), '']]; if (day) rows.splice(-2); // nobody makes this one
    const notes = [...(low ? ['Port ÷ throat area below 2: the gas flows fast enough to make the propellant beside it burn faster. Open the port near the axis.'] : l.f.frames[0].eta > 1.12 ? ['The thrust begins higher than the edge says: the port is narrow then, the gas in it is fast, and the propellant beside it burns faster.'] : []), ...(sharpOf(port(), cur.caseOd / 200) ? ['The tips are sharp. A charge cracks first at a sharp corner that reaches into it, so give the corners a radius. The game does not work this out.'] : [])];
    const more = besides(cur); out.classList.toggle('late', busy && !isPlain(cur));
    const met = aims.filter((g) => g.ok).length, lesson = !aims.length ? [] : [h('div', { className: 'checks goals dr-goals', 'data-k': 'goals' }, h('p', {}, met === aims.length ? 'Every goal of the lesson is met. Use this port.' : `Lesson: ${met} of ${aims.length} goals met`), ...aims.map((g, i) => h('div', { className: `todo ${g.ok ? 'ok' : ''}`, 'data-k': `goal-${i}` }, h('span', { className: 'ck', textContent: g.ok ? '✓' : '·', role: 'img', 'aria-label': g.ok ? 'met' : 'not met' }), h('span', { className: 'word' }, g.label), h('span', { className: 'n' }, g.now))))];
    const shut = steps.back() ? days()[day] : undefined, dayTop = day ? [...dayBox(day, offBy(l.f, a.f), shut && offBy(l.f, a.f) > shut.off + 5e-4 ? () => { const d = bestDay(day); if (d) { sel = 0; arm = 0; take(d, 'Your best port for this curve.'); } } : null), figs[1], ...keyOf('the curve of the day'), dayHow()] : [];
    morph(out, [...lesson, ...dayTop, h('h3', { className: `dr-head${w.way === 'level' ? ' good' : ''}`, 'data-k': 'head' }, w.head, h('span', { className: 'n' }, more ? `one section, max ÷ min ${w.ratio.toFixed(2)}` : `max ÷ min ${l.ratio.toFixed(2)}`)), h('div', { className: 'dr-why', 'data-k': 'why' }, h('p', {}, day ? w.say.replace(/, which is too (little|much)/, '') : `${w.say}${w.how ? ` ${w.how}` : ''}`), ...(more ? [h('p', { className: 'dr-more' }, `The charge has ${more} as well. All of it together has max ÷ min ${l.ratio.toFixed(2)}.`)] : []), h('p', { className: 'dr-next' }, ...(tip ? [`More level: ${tip.words}, ${tip.from.toFixed(2)} to ${tip.to.toFixed(2)}. `, h('button', { type: 'button', className: 'textual', textContent: 'Do it', onclick: () => { if (tip) follow(tip); } })] : [busy ? '' : '\u00a0']))),
      ...(day ? [figs[0]] : [...figs, ...keyOf('the motor on the bench')]),
      h('table', { className: 'dr-n', 'data-k': 'numbers' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, h('span', { className: 'sr' }, 'Value')), h('th', { scope: 'col' }, day ? 'The day' : 'Bench'), h('th', { scope: 'col' }, 'This port'), h('th', { scope: 'col' }, h('span', { className: 'sr' }, 'Unit')))), h('tbody', {}, ...rows.map(([t, x, z, u, bad]) => h('tr', { className: bad ? 'warn' : '' }, h('th', { scope: 'row' }, ...(typeof t === 'string' ? term(t) : t)), h('td', {}, x), h('td', {}, z), h('td', {}, u))))),
      ...notes.map((t, i) => h('p', { className: 'hint', 'data-k': `note-${i}` }, t)), ...(day ? [] : [h('p', { className: 'hint', 'data-k': 'game' }, `The price and the days of the core are game values: more for each arm, for each point and for corners under ${+((HAND.round * cur.caseOd) / 200).toFixed(1)} mm.`)]), ...(phone() && !day ? [resize] : [])]); if (!phone() && !end.contains(resize)) end.prepend(resize);
    plots(); play_();
    const t = l.d.throatD, u = a.d.throatD; kept.textContent = keep ? `Resize the throat to keep the peak at ${a.peak.toFixed(1)} MPa${Math.abs(t - u) > 0.05 ? `: ${u.toFixed(1)} to ${t.toFixed(1)} mm` : ''}${Math.abs(l.peak / a.peak - 1) > 0.02 && !busy ? ', as far as it goes' : ''}` : `Keep the throat at ${u.toFixed(1)} mm`;
  };

  // ---- the shapes to start from ----
  let base: MotorDesign = hooks.now(); const mini = (p: Hand, R: number) => { const q = lineOf(p, 0, R), s = Math.PI / p.arms, k = 19 / R, d: string[] = []; for (let n = 0; n < p.arms; n++) for (const v of [...q.map((c) => [2 * s * n + c[0], c[1]]), ...[...q].reverse().map((c) => [2 * s * (n + 1) - c[0], c[1]])]) d.push(`${(20 + k * v[1] * Math.sin(v[0])).toFixed(1)} ${(20 - k * v[1] * Math.cos(v[0])).toFixed(1)}`); return svg('svg', { viewBox: '0 0 40 40', 'aria-hidden': 'true' }, svg('circle', { cx: 20, cy: 20, r: 19, class: 'k-prop' }), svg('path', { d: `M${d.join('L')}Z`, class: 'k-gas' })); };
  /** Made when the board opens. After that only the one that is on the drawing changes. */
  let shapes: { key: string; name: string; say: string; d: MotorDesign }[] = []; const starts = () => {
    const mine = day ? bestDay(day) : null; shapes = [...(mine ? [{ key: 'best', name: 'Your best', say: 'Your nearest port to this curve.', d: mine }] : []), ...(!day && keepsPort(hooks.now()) ? [{ key: 'now', name: hooks.now().port.kind === 'drawn' ? 'Your port' : 'From your port', say: 'The port on the bench, with its corners as points.', d: base }] : []), ...STARTS.map((s) => ({ ...s, d: startFrom(base, s.key) })), ...(left && !day ? [{ key: 'left', name: 'Last drawing', say: 'The drawing that you left with Cancel.', d: broughtTo(base, left) }] : [])];
    begin.replaceChildren(...shapes.map((s) => h('button', { type: 'button', title: s.say, onclick: () => { sel = 0; arm = 0; take(s.d, `${s.name}. ${s.say}`); if (fitTo === 'arm') { fit(); refresh(); } } }, mini(handOf(s.d), Rg()), h('span', {}, s.name))));
  }, marked = () => { const on = shapes.findIndex((s) => same(s.d, cur)); [...begin.children].forEach((e, i) => e.setAttribute('aria-pressed', String(i === on))); const t = on >= 0 ? shapes[on].say : 'Take one, and change it.'; if (hint.textContent !== t) hint.textContent = t; };

  // ---- the window ----
  const size = () => { const r = field.getBoundingClientRect(); if (!r.width || (Math.abs(r.width - W) < 0.5 && Math.abs(r.height - H) < 0.5)) return; W = r.width; H = r.height; const k = Math.min(3, devicePixelRatio || 1); canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); lay.setAttribute('viewBox', `0 0 ${W} ${H}`); box.classList.toggle('low', innerHeight / px(1) < 860); fit(); paint(); over(); if (live) results(); }; new ResizeObserver(size).observe(field);
  box.addEventListener('close', () => { run(false); clearTimeout(rest); if (soon) clearTimeout(soon); soon = 0; held = null; touches.clear(); if (!done && !day && JSON.stringify(cur.port) !== first) left = cur; if (document.activeElement === document.body) document.getElementById('c-port')?.focus({ preventScroll: true }); }); // the window gives the focus back to where it was. A handle on the motor may be gone
  const self_ = {
    get on() { return box.open; },
    /** Open the board with the port of the bench, or with the one that this design would have. With a date: with the curve of that day, for a motor of its own. */
    open(date = '', said = '') {
      day = date; box.classList.toggle('day', !!day); document.getElementById('draw-t')!.textContent = day ? 'Thrust curve of the day' : 'Draw the port'; use.hidden = resize.hidden = !!day; byDay.hidden = !!day; document.getElementById('dr-cancel')!.textContent = day ? 'Close' : 'Cancel'; const now = day ? (bestDay(day) ?? dayStart(day)) : hooks.now(); base = now.port.kind === 'drawn' ? now : choiceOf('port').set(now, 'drawn'); cur = base; steps = makeSteps(cur); first = JSON.stringify(cur.port); was = liveOf(day ? dayPort(day) : now); live = null; tip = null; y = 0; sel = 0; arm = 0; side = 1; stop = null; guides = []; told = said; done = false; fitTo = phone() ? 'arm' : 'whole'; W = H = 0; keep = !day && tick.checked; show(0); box.classList.toggle('finger', document.documentElement.matches('.phone, .touch')); // whose words the line below the drawing has: those of a hand, until a mouse comes
      starts(); win.open(); size(); measure(); focus();
    },
  };
  return self_;
}
