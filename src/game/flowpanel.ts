// The panel beside the range: a section through the nozzle and the jet from the flow solver, the numbers that belong to it,
// the smoke and the noise.
import { NOZ, JET, HEIGHT, LENGTH, flameOf, likened, loudness, loudnessA, quietFrom, tooClose, LOUDEST, SAFE, TOO_CLOSE, type Jet, type Level, type Noise, type Smoke } from '../lib/game/exhaust.ts';
import { expansionState, separatedThrust, SEPARATION_RATIO } from '../lib/nozzle.ts';
import { each, exitLoss, nozzlesOf, P_AMB, type MotorDesign } from '../lib/game/motor.ts'; // P_AMB: at sea level
import { h } from './panel.ts';
import type { Flow } from './flow.ts';
import { crowdOf, joined } from './plume.ts';
import { turbo } from './studio.ts';
import { pen } from './size.ts';

export type Quantity = 'mach' | 'press' | 'whole' | 'temp' | 'gas';
/** What the shader of the section calls them. */
export const CODE: Record<Quantity, number> = { mach: 0, press: 1, temp: 2, gas: 3, whole: 4 };
export const QUANTITIES: [Quantity, string][] = [['mach', 'Mach number'], ['press', 'Pressure in the jet'], ['whole', 'Pressure, chamber to jet'], ['temp', 'Gas temperature'], ['gas', 'Share of exhaust']];
type Mix = { a: Level; b: Level; k: number; shift: number };
const mpa = (v: number) => v.toFixed(v < 1 ? 3 : v < 10 ? 2 : 1), times = (v: number) => v.toFixed(v < 10 ? 2 : 0);
const W = 432, H = 150, HALF = 4.2, REACH = 24; // picture, px; and what it shows, exit radii

const pick = (data: Float32Array, w: number, hh: number, x: number, y: number, out: number[], k: number) => { // bilinear, x and y in cells
  const u = Math.min(w - 1.001, Math.max(0, x)), v = Math.min(hh - 1.001, Math.max(0, y)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, n = 4 * (j * w + i), m = n + 4 * w;
  for (let c = 0; c < 4; c++) out[c] += k * ((data[n + c] * (1 - a) + data[n + 4 + c] * a) * (1 - b) + (data[m + c] * (1 - a) + data[m + 4 + c] * a) * b);
};
/** Mach number, ln(p ÷ outside), temperature in 1000 K and share of exhaust at a point in exit radii; null inside the metal. */
export function flowAt(f: Mix, x: number, r: number): number[] | null {
  const out = [0, 0, 0, 0];
  if (x < 0) {
    const X = f.a.x, n = NOZ.w; if (x < X[0]) return null; let i = 0; while (i < n - 1 && X[i + 1] < x) i++; const s = (x - X[i]) / (X[i + 1] - X[i]), wall = f.a.r[i] + s * (f.a.r[i + 1] - f.a.r[i]); if (r > wall) return null;
    for (const [l, k] of [[f.a, 1 - f.k], [f.b, f.k]] as const) pick(l.noz, NOZ.w, NOZ.h, i + s - 0.5, (r / wall) * NOZ.h - 0.5, out, k); out[1] += f.shift; return out;
  }
  const L = f.a.first + (f.b.first - f.a.first) * f.k, y = Math.min(1, r / HEIGHT) ** (1 / JET.bend) * JET.h - 0.5;
  for (const [l, k] of [[f.a, 1 - f.k], [f.b, f.k]] as const) pick(l.jet, JET.w, JET.h, ((x * l.first) / L / LENGTH) * JET.w - 0.5, y, out, k); return out;
}

export function makeFlowPanel(box: HTMLElement, flow: Flow, site: string, changed: (q: Quantity, low: number, top: number, ends: string[]) => void, inside: HTMLElement, last: HTMLElement) { // inside: the pressure in the chamber, under the head. last: what goes to the very end, folded
  let of: Quantity = 'mach', d!: MotorDesign, drawn = '', mix: Mix | null = null, solved = false, loudest = 0, air = P_AMB, mouse: [number, number] | null = null; // air: MPa outside
  const pic = h('canvas', { width: W, height: H, id: 'cfd', 'aria-label': 'Section through the nozzle and the jet, in false colour' }) as HTMLCanvasElement, line = h('canvas', { id: 'cfd-axis', 'aria-label': 'Pressure along the axis of the jet' }) as HTMLCanvasElement;
  const sel = h('select', { id: 'cfd-of', 'aria-label': 'Quantity shown' }, ...QUANTITIES.map(([v, n]) => h('option', { value: v }, n))) as HTMLSelectElement, bar = h('div', { className: 'bar' }), ends = h('div', { className: 'ends' }), probe = h('p', { className: 'probe', role: 'status' }), dl = h('dl'), says = h('p', { className: 'hint' }), smokeDl = h('dl'), smokeSays = h('p', { className: 'hint' }), flameSays = h('p', { className: 'hint', id: 'faint', hidden: true }), noiseDl = h('dl'), noiseSays = h('p', { className: 'hint' }), which = h('small'); // which: of several nozzles the picture shows one
  const link = (p: string, t: string) => h('a', { href: `${site}${p}/`, target: '_blank', rel: 'noopener' }, t);
  bar.style.background = `linear-gradient(90deg, ${Array.from({ length: 12 }, (_, i) => `rgb(${turbo((i + 0.5) / 12).map((c) => Math.round(c * 255)).join(',')}) ${(100 * i) / 12}% ${(100 * (i + 1)) / 12}%`).join(',')})`;
  const loud = h('b', { className: 'n' }), smoky = h('b');
  box.replaceChildren(h('h2', {}, 'Exhaust'), h('div', { className: 'two' }, h('div', {}, h('small', {}, 'Loudness at camera'), loud), h('div', {}, h('small', {}, 'Smoke'), smoky)), flameSays, inside, h('h2', {}, 'Flow (CFD)'), sel, which, h('div', { className: 'wide-pic' }, pic), bar, ends, probe, h('small', {}, 'Pressure on the axis ÷ outside'), line, dl, says,
    h('details', { className: 'about' }, h('summary', {}, 'What is solved, and what is not'), h('p', {}, 'The Euler equations for a round nozzle and jet, second order, on 248 by 52 cells, with an eddy viscosity for the mixing. Your nozzle is solved at a row of chamber pressures, and the picture moves between them as the pressure changes.'), h('p', {}, 'Left out: the boundary layer, flow that leaves the wall, burning of the exhaust in the air, drag of the particles, and the wear of the throat. The strength of the shocks far down the jet depends on the mixing model.'), link('motor/nozzle', 'Nozzle page')),
    h('h2', { className: 'gap' }, 'Smoke'), smokeDl, smokeSays, h('h2', { className: 'gap' }, 'Noise'), noiseDl, noiseSays, last);
  const rows = (e: HTMLElement, r: [string, string][]) => { const s = JSON.stringify(r); if (e.dataset.s === s) return; e.dataset.s = s; e.replaceChildren(...r.flatMap(([a, b]) => [h('dt', {}, a), h('dd', { className: 'n' }, b)])); }, say = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };
  const foot = () => (air > 0.08 ? 0.02 : +(air / 5).toPrecision(1)); // MPa, the low end of the scale of the whole pressure
  const top = () => (of === 'mach' ? Math.ceil(2 * Math.max(mix?.a.n.machMax ?? 4, mix?.b.n.machMax ?? 4)) / 2 : of === 'press' ? Math.log(4) : of === 'whole' ? Math.log(Math.ceil(flow.peak) / air) : of === 'temp' ? Math.ceil((mix?.a.tc ?? 3000) / 250) / 4 : 1);
  const low = () => (of === 'press' ? -Math.log(4) : of === 'whole' ? Math.log(foot() / air) : 0), share = (v: number[], l: number, t: number) => (v[CODE[of] === 4 ? 1 : CODE[of]] - l) / (t - l);
  const tell = (v: number[]) => `Mach ${v[0].toFixed(2)}, ${mpa(air * Math.exp(v[1]))} MPa (${times(Math.exp(v[1]))} × outside), ${Math.round(v[2] * 1000 - 273)} °C, ${Math.round(100 * Math.min(1, v[3]))}% exhaust`;
  const x0 = () => mix!.a.x[0], toX = (px: number) => x0() + (px / W) * (REACH - x0());
  const paint = () => {
    if (!mix) return; const g = pic.getContext('2d')!, im = g.createImageData(W, H), t = top(), l = low();
    for (let i = 0; i < W; i++) for (let j = 0; j < H / 2; j++) {
      const v = flowAt(mix, toX(i + 0.5), ((j + 0.5) / (H / 2)) * HALF), c = v ? turbo(Math.min(0.985, Math.max(0.015, share(v, l, t)))) : [0.29, 0.3, 0.31];
      for (const q of [H / 2 + j, H / 2 - 1 - j]) { const n = 4 * (q * W + i); im.data[n] = 255 * c[0]; im.data[n + 1] = 255 * c[1]; im.data[n + 2] = 255 * c[2]; im.data[n + 3] = solved || !v ? 255 : 70; }
    }
    g.putImageData(im, 0, 0);
    const marks = of === 'whole' ? [`${foot()} MPa`, mpa(Math.sqrt(foot() * Math.ceil(flow.peak))), `${Math.ceil(flow.peak)} MPa`] : of === 'mach' ? ['0', `Mach ${t.toFixed(1)}`] : of === 'press' ? ['¼ of outside', 'Outside', '4 times'] : of === 'temp' ? ['−273', `${Math.round(t * 1000 - 273)} °C`] : ['Air', 'Exhaust']; ends.replaceChildren(...marks.map((s) => h('span', {}, s))); changed(of, l, t, marks); axis();
  };
  /** The pressure along the axis of the jet, under the picture. */
  const axis = () => {
    if (!mix) return; const hh = 62, [c, W] = pen(line, hh), along = (x: number) => x0() + (x / W) * (REACH - x0()), Y = (lnp: number) => hh / 2 - (Math.min(1.75, Math.max(-1.75, lnp)) / 1.75) * (hh / 2 - 5); c.lineWidth = 1; c.strokeStyle = 'rgba(190,192,194,.35)'; c.fillStyle = '#c6c8c8'; c.font = `12px 'Barlow Semi Condensed', sans-serif`;
    for (const [p, n] of [[4, '4'], [1, '1'], [0.25, '¼']] as const) { const y = Y(Math.log(p)); c.beginPath(); c.moveTo(16, y); c.lineTo(W, y); c.stroke(); c.fillText(n, 3, y + 4); }
    const e = ((0 - x0()) / (REACH - x0())) * W; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(e, 0); c.lineTo(e, hh); c.stroke(); c.setLineDash([]); if (!solved) return;
    c.strokeStyle = '#dd7a30'; c.lineWidth = 2; c.beginPath(); for (let i = 17; i < W; i++) { const v = flowAt(mix, along(i), 0.03); if (v) c.lineTo(i, Y(v[1])); } c.stroke();
  };
  new ResizeObserver(() => { if (line.clientWidth) axis(); }).observe(line);
  const read = () => {
    const [x, r] = mouse ?? [0, 0], v = mouse && solved && mix ? flowAt(mix, x, r) : null;
    say(probe, !solved ? '' : v ? tell(v) : mouse ? 'Nozzle wall' : 'Point at the picture to read the flow there.');
  };
  const point = (e: PointerEvent) => { if (!mix) return; const b = pic.getBoundingClientRect(); mouse = [toX(((e.clientX - b.left) / b.width) * W), Math.abs(((e.clientY - b.top) / b.height) * 2 - 1) * HALF]; read(); };
  pic.onpointermove = point; pic.onpointerdown = point; pic.onpointerleave = () => { mouse = null; read(); }; sel.onchange = () => { of = sel.value as Quantity; drawn = ''; };
  return {
    get quantity() { return of; }, set quantity(v: Quantity) { of = v; sel.value = v; drawn = ''; },
    /** The flow in words at a point on the upright plane, in exit radii of a nozzle as large as all, from the middle of the exits (y up), for the pointer in the 3D view. */
    readAt(x: number, y: number) {
      const c = crowdOf(d), side = c.n % 2 ? y : Math.abs(y); // inside, a point belongs to the nozzle that the plane cuts there: at the top, and with an even number at the bottom too
      const [X, r] = x < 0 && c.n > 1 ? [x / c.own, Math.abs(side - c.at) / c.own] : joined(c, x, y, 0), v = mix && solved ? flowAt(mix, X, r) : null; return v && (x < 0 || (r < HEIGHT && X < LENGTH)) ? tell(v) : '';
    },
    get nozzleFrom() { return mix ? mix.a.x[0] * crowdOf(d).own : 0; }, get solved() { return solved; },
    set design(v: MotorDesign) { d = v; drawn = ''; loudest = 0; const n = nozzlesOf(d); which.hidden = n < 2; say(which, n > 1 ? `Nozzle 1 of ${n}, by itself` : ''); }, /** The pressure outside, MPa. */ set outside(v: number) { if (v !== air) { air = v; drawn = ''; loudest = 0; } },
    quiet() { loudest = 0; },
    /** Bring the panel to a chamber pressure. `live` while the motor burns, `spent` when it has burned out and nothing is left to read, unless `kept` says which moment is shown instead; `heard` is the noise and where the camera is. */
    show(p: number, live: boolean, jet: Jet, s: Smoke, noise: Noise, at: { dist: number; angle: number }, spent = false, kept = '') {
      const now = flow.at(p), st = flow.state, near = now && (Math.abs(Math.log(p / now.a.p)) < Math.abs(Math.log(p / now.b.p)) ? now.a : now.b), eps = (d.exitD / d.throatD) ** 2, exitP = near?.solved ? (near.n.exitP * p) / near.p : jet.exitRatio, parted = exitP < SEPARATION_RATIO; // inside the nozzle the flow ÷ chamber pressure is always the same
      if (now) { mix = now; solved = now.solved; const key = `${now.a.p}/${now.b.p}/${now.k.toFixed(2)}/${now.shift.toFixed(1)}/${solved}/${of}/${Math.ceil(flow.peak)}`; if (key !== drawn) { drawn = key; paint(); read(); } }
      const n = (f: (l: Level) => number) => { if (!mix) return NaN; const a = f(mix.a), b = f(mix.b); return a + (b - a) * mix.k; }, many = nozzlesOf(d), De = each(d, d.exitD), one = separatedThrust(mix?.a.gamma ?? 1.2, eps, p, air, exitLoss(d, eps)), ok = solved && !parted, f = (v: number, k: number) => (ok && Number.isFinite(v) ? v.toFixed(k) : '–');
      const asRead = (all: [string, string][]): [string, string][] => (spent && !kept ? all.map(([k]) => [k, '–']) : all); rows(dl, asRead([['Chamber pressure', `${p.toFixed(1)} MPa`], ['Exit Mach number', f(n((l) => l.n.exitMach), 2)], ['Exit pressure ÷ outside', f(exitP, 2)], ['Thrust coefficient', f(near ? near.n.cf + eps * air * (1 / near.p - 1 / p) : NaN, 3)], ['By 1D theory', one.cf.toFixed(3)], [many > 1 ? `Mass flow, all ${many}` : 'Mass flow', `${jet.mdot.toFixed(2)} kg/s`], ['Exhaust speed', `${Math.round(jet.speed)} m/s`], ['First shock on the axis', ok ? `${Math.round(n((l) => l.n.peaks[0] ?? l.first / 2) * De)} mm` : '–'], ['Undisturbed core', ok ? `${(n((l) => l.n.core) * De / 1000).toFixed(2)} m` : '–']]));
      const kind = expansionState(exitP, 1).state;
      say(says, kept && solved ? kept : spent ? 'The motor has burned out, so nothing leaves the nozzle. The picture holds the flow just after ignition.' : !st.n ? 'At every pressure of this burn the flow would leave the nozzle wall, so there is nothing to solve. Make the exit smaller or the pressure higher.' : !solved ? `Solving the flow: ${Math.round(st.share * 100)}% of the first case.` : `${parted ? 'Below 0.4 of the outside pressure the flow leaves the nozzle wall. That is not solved: the picture holds the last case.' : kind === 'over' ? 'Over-expanded: the outside air squeezes the jet as it leaves, and shocks start at the lip.' : kind === 'under' ? 'Under-expanded: the jet still has pressure to lose, and swells as it leaves.' : 'Close to ideal: the jet leaves at about the outside pressure.'}${many > 1 && !parted ? ' Further down the jets join. That is drawn on the range, not solved.' : ''}${st.busy ? ` Solved ${st.done} of ${st.n} pressures.` : ''}`);
      const kg = (v: number) => `${(v * 1000).toFixed(v < 0.01 ? 1 : 0)} g/s`;
      rows(smokeDl, asRead([['Smoke', s.word], ['Particles', kg(s.solids)], ['Droplets', kg(s.haze)], ['Soot from insulation', kg(s.soot)], ['Light that gets through', s.through < 0.01 ? 'Under 1%' : `${Math.round(s.through * 100)}%`]]));
      say(smokeSays, spent ? 'What hangs in the air was made during the burn.' : s.haze > s.solids && s.depth > 0.35 ? 'Most of it is water droplets that form in the damp air. In dry air it would nearly vanish.' : s.depth > 1.2 ? 'It comes from the propellant. A low-smoke one clears it, at some cost in energy.' : 'Seen across the jet, 60 exit diameters out.');
      say(flameSays, spent ? '' : flameOf(d).why); flameSays.hidden = !flameSays.textContent;
      const near0 = tooClose(noise, at.dist), here = live ? loudness(noise, at.dist, at.angle) : 0, ear = live ? loudnessA(noise, at.dist, at.angle) : 0, said = !live ? '–' : near0 ? TOO_CLOSE[0].toUpperCase() + TOO_CLOSE.slice(1) : `${Math.round(here)} dB`; if (!near0) loudest = Math.max(loudest, here); const safe = quietFrom(noise);
      rows(noiseDl, [['At the camera', said], ['Camera to nozzle', `${at.dist.toFixed(at.dist < 10 ? 1 : 0)} m`], ['Loudest so far', loudest ? `${Math.round(loudest)} dB` : '–'], ['At 100 m, loudest side', `${Math.round(loudness(noise, 100, LOUDEST))} dB, ${Math.round(loudnessA(noise, 100, LOUDEST))} dBA`], ['Loudest pitch', `${Math.round(noise.peakHz)} Hz`], [`Below ${SAFE} dBA from`, safe > 995 ? `${(safe / 1000).toFixed(1)} km` : `${Math.round(safe / 10) * 10} m`]]);
      say(noiseSays, air < 0.08 ? 'Worked out for air at sea level. Thin air carries less of it.' : live && !near0 ? `At the camera: ${Math.round(ear)} dBA to the ear, ${likened(ear)}.` : 'Half a percent of the jet’s power, spread over hard ground. Good to about 5 dB. dBA is what the ear makes of it: deep sound counts less.');
      say(loud, said); say(smoky, spent ? '–' : s.word); return here;
    },
  };
}
