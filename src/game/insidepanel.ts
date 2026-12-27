// The panel for the inside of the motor on the range: the pressure along the chamber, and the notes that the gas can ring
// at. It also makes the profile that the section draws. The notes (resonance) are an advanced estimate that changes no firing: they are a part of their own (`waves`), folded, for the end of the pane, and only where
// Expert is on (`deep`). Nothing else on the page names them.
import { acrossAt, boresAt, gasAt, headOf, modesAt, FEED, MODES, type Bore, type Feed, type Mode, type ModeKey, type Space } from '../lib/game/chamber.ts';
import { frameAt, isPlain, propOf, type Firing, type Frame, type MotorDesign } from '../lib/game/motor.ts';
import type { BurnBack } from '../lib/grain.ts';
import { spaceOf } from './geometry.ts';
import { h } from './panel.ts';
import { pen, phone } from './size.ts';

/** What the section on the range shows inside the motor. */
export type See = 'gas' | 'press' | 'wave';
export const SEE: [See, string][] = [['gas', 'Hot gas'], ['press', 'Pressure']]; // the wave is shown from its own part
export const PROFILE = 256; // places along the axis
/** Two-ended scale of a wave: below the mean, no change, above the mean. The same colours as in the section. */
export const swing = (x: number) => { const v = 2 * x - 1, a = Math.abs(v), s = (q: number) => q * q * (3 - 2 * q), k = s(Math.min(1, a / 0.6)), m = s(Math.min(1, Math.max(0, (a - 0.55) / 0.45))), c = v > 0 ? [[0.95, 0.3, 0.16], [1, 0.86, 0.62]] : [[0.13, 0.47, 0.95], [0.7, 0.92, 1]]; return [0.1, 0.13, 0.17].map((b, i) => b + (c[0][i] + (c[1][i] - c[0][i]) * m - b) * k); };
const H = 154, L = 32, GROWS = '#ff927c', DIES = '#4a8fdf', hz = (f: number) => (f < 1000 ? `${Math.round(f)} Hz` : `${(f / 1000).toFixed(1)} kHz`), per = (v: number) => (Math.abs(v) < 0.5 ? '0 /s' : `${v < 0 ? '−' : '+'}${Math.abs(Math.round(v))} /s`), ms = (v: number) => (v < 0.01 ? `${(v * 1000).toFixed(1)} ms` : `${Math.round(v * 1000)} ms`);
export const portAt = (bb: BurnBack, y: number) => { const i = bb.steps.findIndex((v) => v.y >= y); return bb.steps[i < 0 ? bb.steps.length - 1 : i].portArea; };

export function makeInsidePanel(site: string, on: { see(v: See): void; mode(): void }) {
  let d!: MotorDesign, f!: Firing, bb!: BurnBack, space!: Space, see: See = 'gas', key: ModeKey = '1L', feed: Feed = { ...FEED }, map: { t: number; modes: Mode[] }[] = [], modes: Mode[] = [], now: Frame | null = null, port = 0, flow: number | Bore[] = 0, front = 0, low = 1, top = 1, drawn = '';
  const seg = h('div', { className: 'seg', role: 'group', 'aria-label': 'Show in the section' }, ...SEE.map(([v, n]) => h('button', { type: 'button', onclick: () => on.see(v) }, n))), moment = h('p', { className: 'hint' }), dl = h('dl'), says = h('p', { className: 'hint' }), pic = h('canvas', { id: 'notes', role: 'img', 'aria-label': 'Frequency of each resonance through the burn' }) as HTMLCanvasElement;
  const list = h('div', { className: 'notes' }, ...MODES.map(([k, n]) => { const b = h('button', { type: 'button', title: n, onclick: () => { key = k; drawn = ''; on.see('wave'); on.mode(); } }, h('b', {}, k), h('span', { className: 'n' }), h('small')); b.dataset.k = k; return b; })), split = h('dl'), verdict = h('p', { className: 'hint' });
  const slide = (id: string, name: string, min: number, max: number, step: number, value: number, text: (v: number) => string, set: (v: number) => void) => { const out = h('output', { className: 'n' }, text(value)), i = h('input', { type: 'range', id, min: String(min), max: String(max), step: String(step), value: String(value), oninput: () => { set(+i.value); out.textContent = text(+i.value); }, onchange: () => sweep() }) as HTMLInputElement; return h('div', { className: 'knob' }, h('label', { htmlFor: id }, name), out, i); };
  // on a phone the two parts start closed, so that the way down to the smoke and the noise is short
  const wide = !phone(), part = (name: string, ...kids: Node[]) => h('details', { className: 'part', open: wide }, h('summary', {}, h('h2', {}, name)), ...kids);
  const root = h('section', { id: 'inside', 'aria-label': 'Inside the motor' }, part('Inside the motor', seg, moment, dl, says, h('details', { className: 'about' }, h('summary', {}, 'How this is worked out, and its limits'), h('p', {}, 'The pressure is that of gas added evenly along a port with no friction, then a flow without losses to the throat. The case is checked at the pressure at the front.'))));
  const shown = h('button', { type: 'button', className: 'wide', onclick: () => on.see(see === 'wave' ? 'gas' : 'wave') }, 'Show the wave in the motor');
  const waves = h('details', { className: 'part deep', id: 'waves' }, h('summary', {}, h('h2', {}, 'Resonance')), h('p', { className: 'hint' }, 'An estimate for those who want it. It changes no firing and no result.'), shown, pic, h('div', { className: 'ends keys' }, h('span', { className: 'dies' }, 'Dies out'), h('span', { className: 'grows' }, 'Grows')), verdict, list, split,
    slide('in-r', 'Response of the burning', 0.5, 5, 0.1, feed.response, (v) => `×${v.toFixed(1)}`, (v) => { feed = { ...feed, response: v }; }), slide('in-d', 'Size of the particles', 0.5, 20, 0.5, feed.size, (v) => `${v} µm`, (v) => { feed = { ...feed, size: v }; }),
    h('details', { className: 'about' }, h('summary', {}, 'How this is worked out, and its limits'), h('p', {}, 'Each resonance is a small wave in the real length and port area. The burning feeds it, because it speeds up when the pressure rises. The nozzle, the new gas that must be turned, and the particles take energy out.'), h('p', {}, 'It is an estimate. How strongly a propellant responds has to be measured. Waves do not change this firing, whatever the estimate says. A star port counts as a round one of the same area.'), h('a', { href: `${site}motor/combustion-instability/`, target: '_blank', rel: 'noopener' }, 'Combustion instability'))) as HTMLDetailsElement;
  waves.addEventListener('toggle', () => { if (waves.open) paint(last); else if (see === 'wave') on.see('gas'); }); // folded again: the picture goes back to the gas
  const rows = (e: HTMLElement, r: [string, string][]) => { const s = JSON.stringify(r); if (e.dataset.s === s) return; e.dataset.s = s; e.replaceChildren(...r.flatMap(([a, b]) => [h('dt', {}, a), h('dd', { className: 'n' }, b)])); }, say = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };
  /** Burn rate of the firing at a time, at the front or at the nozzle end of the charge, mm/s. */
  const rateAt = (t: number, of: 'y' | 'yAft' = 'y') => { const e = f.burnTime; if (!(e > 0)) { const g = f.frames[0], pr = propOf(d); return pr.a * g.pHead ** pr.n * (of === 'y' ? 1 : g.eta); } /* it burst at once: the law at 20 °C, near enough for the waves */ const a = Math.max(0, Math.min(t, e * 0.995) - e * 0.004), b = a + e * 0.008; return Math.max(0.05, (frameAt(f, Math.min(b, e * 0.9999))[of] - frameAt(f, a)[of]) / (Math.min(b, e * 0.9999) - a)); };
  const flowAt = (g: Frame) => (isPlain(d) ? portAt(bb, g.y) : boresAt(d, bb, g));
  const at = (g: Frame) => modesAt(d, space, { p: Math.max(0.05, g.p), throat: g.throat, portArea: flowAt(g), rate: rateAt(g.t) }, feed);
  /** The notes over the whole burn. The last moments, when the pressure falls away, are left out. */
  const sweep = () => { map = []; drawn = ''; if (f.burnTime < 0.05) return; const most = f.peak; for (let i = 0; i <= 48; i++) { const g = frameAt(f, 0.02 + ((f.burnTime * 0.998 - 0.02) * i) / 48); if (g.pHead > 0.15 * most) map.push({ t: g.t, modes: at(g) }); } };
  let last = -1; const paint = (t: number) => {
    last = t; if (!pic.clientWidth) return; /* folded: it is drawn when it is opened */ const [c, W] = pen(pic, H); if (!map.length) return; const all = map.flatMap((m) => m.modes.map((v) => v.f)), lo = Math.log(Math.min(...all) * 0.75), hi = Math.log(Math.max(...all) * 1.2), X = (v: number) => L + ((W - L - 24) * Math.min(1, v / map[map.length - 1].t)), Y = (v: number) => H - 8 - ((H - 16) * (Math.log(v) - lo)) / (hi - lo);
    c.font = `12px 'Barlow Semi Condensed', sans-serif`; c.lineWidth = 1; c.strokeStyle = 'rgba(190,192,194,.25)'; c.fillStyle = '#c6c8c8'; c.textBaseline = 'middle';
    for (const v of [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000]) if (Math.log(v) > lo && Math.log(v) < hi) { c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(W - 24, Y(v)); c.stroke(); c.textAlign = 'right'; c.fillText(v < 1000 ? String(v) : `${v / 1000}k`, L - 6, Y(v)); }
    const ends = map[map.length - 1].modes.map((m, j) => ({ j, y: Y(m.f) })).sort((a, b) => b.y - a.y), names: number[] = []; ends.forEach((q, i) => { if (i) q.y = Math.min(q.y, ends[i - 1].y - 12); names[q.j] = q.y; });
    map[0].modes.forEach((m, j) => {
      for (let i = 1; i < map.length; i++) { const a = map[i - 1].modes[j], b = map[i].modes[j]; c.strokeStyle = b.rate > 0 ? GROWS : DIES; c.globalAlpha = m.key === key ? 1 : 0.5; c.lineWidth = m.key === key ? 3 : 1.5; c.beginPath(); c.moveTo(X(map[i - 1].t), Y(a.f)); c.lineTo(X(map[i].t), Y(b.f)); c.stroke(); }
      const e = map[map.length - 1]; c.globalAlpha = 1; c.fillStyle = m.key === key ? '#fff' : '#c6c8c8'; c.textAlign = 'left'; c.fillText(m.key, X(e.t) + 5, names[j]);
    });
    if (t >= 0) { c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(t), 4); c.lineTo(X(t), H - 4); c.stroke(); }
  };
  new ResizeObserver(() => { if (pic.clientWidth && map.length) paint(last); }).observe(pic); // sharp at each size
  const chosen = () => modes.find((m) => m.key === key)!, place = (s: number) => headOf(space) + s * (space.path[space.path.length - 1][0] - headOf(space));
  const word = () => {
    if (!map.length) return 'The motor fails at once, so there is no burn to look at.';
    const grow = MODES.map(([k], j) => ({ k, t: map.filter((m) => m.modes[j].rate > 0).map((m) => m.t) })).filter((g) => g.t.length);
    if (!grow.length) return 'By this estimate every resonance dies out, through the whole burn.';
    const spans = grow.map((g) => { const a = g.t[0], b = g.t[g.t.length - 1]; return `${g.k} ${a <= map[0].t && b >= map[map.length - 1].t ? 'through the whole burn' : b - a < 0.1 ? `near ${a.toFixed(1)} s` : `between ${a.toFixed(1)} and ${b.toFixed(1)} s`}`; }); return `By this estimate a wave would grow: ${spans.join(', ')}. A real motor would shake there, and its pressure could rise. More particles, a slower response or another port would help.`;
  };
  return {
    root, /** The part about resonance: folded, for the end of the pane, and shown in Expert only. */ waves, get see() { return see; }, set see(v: See) { see = v; [...seg.children].forEach((b, i) => b.setAttribute('aria-pressed', String(SEE[i][0] === v))); shown.setAttribute('aria-pressed', String(v === 'wave')); shown.textContent = v === 'wave' ? 'Showing the wave in the motor' : 'Show the wave in the motor'; }, get mode() { return chosen(); }, /** All of them, as they are now: they can be heard. */ get modes() { return modes; },
    /** The two ends of the pressure scale, as shares of the pressure at the nozzle. */
    get low() { return low; }, get top() { return top; }, get p() { return now?.p ?? 0; },
    /** Another motor or another firing. */
    bring(design: MotorDesign, firing: Firing, burn: BurnBack) { d = design; f = firing; bb = burn; space = spaceOf(d); sweep(); },
    /** Bring the panel to an instant of the firing, and return the profile for the section. `running` while the motor burns; or else `which` says what instant it is. `spent`: the motor has burned out, so the profile stays that of its last moment and nothing is left to read. */
    show(g: Frame, running: boolean, which = '', spent = false): Float32Array {
      now = g; port = portAt(bb, g.y); flow = flowAt(g); modes = at(g); front = g.p > 0 ? g.pHead / g.p : 0; const a = gasAt(d, space, flow, g.throat, headOf(space), front), e = gasAt(d, space, flow, g.throat, space.length / 2, front), P = g.p, rate = rateAt(g.t), aft = rateAt(g.t, 'yAft'), wave = chosen(), out = new Float32Array(PROFILE * 8); top = a.p; low = Math.min(e.p, a.p * 0.9999);
      for (let i = 0; i < PROFILE; i++) { const x = place((i + 0.5) / PROFILE), v = gasAt(d, space, flow, g.throat, x, front); out.set([v.M, Math.log(Math.max(1e-6, v.p)), v.T, wave.along(x)], 4 * i); out[4 * (PROFILE + i)] = acrossAt(wave, (i + 0.5) / PROFILE); }
      say(moment, which || '\u00a0'); // an empty line keeps its place, so that nothing jumps at ignition
      const fall = P * (a.p - e.p), kpa = (v: number) => (v < 0.1 ? `${(v * 1000).toFixed(v < 0.01 ? 1 : 0)} kPa` : `${v.toFixed(2)} MPa`);
      const reading = (s: string) => (spent ? '–' : s); rows(dl, [['Pressure at the front', reading(`${(P * a.p).toFixed(2)} MPa`)], ['At the end of the charge', reading(`${(P * e.p).toFixed(2)} MPa`)], ['Fall along the charge', reading(`${kpa(fall)}, ${((100 * (a.p - e.p)) / a.p).toFixed(1)}%`)], ['Gas at the end of the charge', reading(`Mach ${e.M.toFixed(3)}`)], ['Port ÷ throat area', d.port.kind === 'end' ? 'no port' : (port / ((Math.PI * g.throat ** 2) / 4)).toFixed(1)], ['Burned', `${Math.min(g.y, bb.web).toFixed(1)} of ${bb.web.toFixed(1)} mm`], ['Burn rate, front and nozzle end', spent ? '–' : f.burnTime > 0 ? `${[rate, aft].map((v) => (v > 0.05 ? v.toFixed(1) : '0')).join(' and ')} mm/s` : '–']]);
      const share = (a.p - e.p) / a.p; say(says, spent ? 'Nothing burns now, so there is no flow to read.' : share > 0.05 ? `The port is tight, so the front of the case sees ${(100 * (a.p - 1)).toFixed(0)}% more than the pressure at the nozzle.${g.eta > 1.03 ? ` The fast gas makes the end of the charge burn ${g.eta.toFixed(2)} times as fast as slow gas would.` : ''}` : share > 0.01 ? 'The gas speeds up along the port, so the pressure falls a little towards the nozzle. It evens out as the port opens.' : d.port.kind === 'end' ? 'There is no port: the gas leaves straight from the burning face, so the pressure is the same from end to end.' : 'The port is wide open, so the pressure is almost the same from end to end.');
      for (const b of list.children as unknown as HTMLElement[]) { const m = modes.find((v) => v.key === b.dataset.k)!, half = Math.log(2) / Math.abs(m.rate); b.setAttribute('aria-pressed', String(m.key === key)); b.classList.toggle('bad', !spent && m.rate > 0); say(b.children[1] as HTMLElement, reading(hz(m.f))); say(b.children[2] as HTMLElement, spent ? '' : `${m.rate > 0 ? 'doubles' : 'halves'} in ${half > 9.99 ? 'over 10 s' : half > 1 ? `${half.toFixed(1)} s` : ms(half)}`); }
      rows(split, ([[`${key}: fed by the burning`, wave.gain], ['Lost at the nozzle', -wave.nozzle], ['Lost turning new gas', -wave.turning], ['Lost to particles', -wave.particles], ['In all', wave.rate]] as [string, number][]).map(([n, v]) => [n, reading(per(v))])); say(verdict, word());
      const at_ = `${running ? g.t.toFixed(2) : 'idle'}/${key}`; if (at_ !== drawn) { drawn = at_; paint(running ? g.t : -1); } return out;
    },
    /** What the section shows at a point: x mm along the axis from the middle of the charge, r mm from it, and which side. */
    readAt(x: number, r: number, inPort: number) {
      if (!now || x < headOf(space) || x > space.path[space.path.length - 1][0]) return ''; const v = gasAt(d, space, flow, now.throat, x, front), m = chosen(), P = now.p;
      if (see === 'wave') { const w = Math.abs(m.along(x) * acrossAt(m, Math.min(1, r / inPort))); return `${m.key}: the pressure swings by ${Math.round(100 * w)}% of the most${w < 0.08 ? '. A quiet place' : ''}`; }
      return `${Math.round(x - headOf(space))} mm from the front: ${(P * v.p).toFixed(P * v.p < 1 ? 3 : 2)} MPa, Mach ${v.M.toFixed(v.M < 0.2 ? 3 : 2)}`;
    },
  };
}
