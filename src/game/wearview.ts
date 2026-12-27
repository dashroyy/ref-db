// The strip under the picture while it shows the wear of the wall: how much larger the loss is drawn than it is, what stands for what, the numbers, and the throat over the burn (throatchart.ts).
// It also hands the studio the wall at a time of the burn (liner.ts), drawn larger by that factor.
import { coneOf, insertOf, type Firing, type MotorDesign } from '../lib/game/motor.ts';
import { drawnTimes, linerOf, marginsOf, throatOf, wallNow, whereOf, type Liner, type ThroatStory } from '../lib/game/liner.ts';
import { h } from './dom.ts';
import type { Worn } from './geometry.ts';
import { phone } from './size.ts';
import { throatChart, type ThroatChart } from './throatchart.ts';
import { term } from './words.ts';

const STEPS = 160; // moments of the burn at which the wall is drawn anew
const FLAT: Worn = { at: () => 0, xs: [] };
export function makeWearView() {
  const panel = h('div', { className: 'fea wv' }), now = h('dd', { className: 'n' }), gone = h('dd', { className: 'n' }), layer = h('dd', { className: 'n' }); let d: MotorDesign | null = null, f: Firing | null = null, how = '', liner: Liner | null = null, story: ThroatStory | null = null, chart: ThroatChart | null = null, times = 1, step = -1, worn: Worn = FLAT, xs: number[] = [];
  /** The wall at a moment of the burn, for the studio. The same moment gives the same object, so nothing is built twice. */
  const wall = (t: number): Worn => { if (!liner || !f) return FLAT; const i = Math.round(STEPS * Math.min(1, Math.max(0, t / f.burnTime))); if (i !== step) { step = i; const at = wallNow(liner, (i / STEPS) * f.burnTime), k = times; worn = i ? { at: (x) => k * at(x), xs } : FLAT; } return worn; };
  const tick = (t: number) => { if (!story || !chart || !f) return; chart.tick(t); const a = Math.min(t, f.burnTime), log = story.log; let i = 0; while (i < log.t.length - 1 && log.t[i + 1] <= a) i++; now.textContent = `${story.before.toFixed(2)} → ${(story.before + 2 * (log.lost[i] - log.dep[i])).toFixed(2)} mm`; gone.textContent = `${log.lost[i].toFixed(2)} mm`; layer.textContent = `${log.dep[i].toFixed(2)} mm`; };
  return {
    panel, wall, tick, /** When the throat starts to open, s, or null. */ get opens() { return story && story.starts >= 0 ? story.starts : null; },
    /** `deep`: with the numbers of the expert. `tones`: the colours of the two materials on the cut face. */
    set(D: MotorDesign, F: Firing, deep: boolean, tones: { insert: string; cone: string }) {
      const as = `${deep} ${phone()} ${tones.insert} ${tones.cone}`; if (D === d && F === f && as === how) return; d = D; f = F; how = as; step = -1; liner = linerOf(D, F); story = throatOf(D, F); chart = phone() ? throatChart(D, F, 366, 56, true, true) : throatChart(D, F, 520, 104, true);
      if (!liner || !story || !chart) { times = 1; worn = FLAT; panel.replaceChildren(h('p', {}, 'The throat of this firing was held as it was made, so there is no wear to see.')); return; }
      times = drawnTimes(liner); xs = liner.spots.map((q) => q.x); const i = liner.deepest, W = insertOf(D), C = coneOf(D), key = (cls: string, words: string, tone = '') => { const e = h('i', { className: cls }); if (tone) e.style.background = tone; return h('span', {}, e, words); }, row = (name: string, v: HTMLElement | string) => h('div', {}, h('dt', {}, ...term(name)), typeof v === 'string' ? h('dd', { className: 'n' }, v) : v), w = marginsOf(liner).reduce((a, b) => (b.margin < a.margin ? b : a));
      panel.replaceChildren(
        h('div', { className: 'scale' }, h('b', {}, 'Wear of the wall'), h('small', { id: 'wv-x' }, times > 1 ? `Loss drawn ${times} times as large as it is` : 'Loss drawn as large as it is'),
          h('div', { className: 'wv-k' }, key('line', 'As it was made'), key('gone', 'Lost'), ...(story.most > 0.005 ? [key('froze', 'Particles frozen on it')] : []), key('mat', W.name, tones.insert), ...(C.name === W.name && tones.cone === tones.insert ? [] : [key('mat', C.name === W.name ? `${C.name}, cone` : C.name, tones.cone)])),
          h('small', { className: 'hint' }, phone() ? 'An estimate, good to a factor of about 2, with game values.' : 'An estimate, good to a factor of about 2. Its rates are game values, set against firings published by NASA.')),
        h('dl', { className: 'wv-n' }, row('Throat', now), row('Lost at the throat', gone), ...(story.most > 0.005 ? [row('Particles on it', layer)] : []), row('Deepest loss, at the end', `${liner.lost[i].toFixed(2)} mm`), h('div', { className: 'at' }, whereOf(liner, i, story.before)),
          ...(deep ? [row('Hottest surface of the burn', `${(Math.round(story.hot / 10) * 10).toLocaleString('en-GB')} °C`), row('Thickness ÷ loss, less 1', Number.isFinite(w.margin) ? (w.margin > 99 ? 'over 99' : w.margin.toFixed(w.margin < 10 ? 1 : 0)) : '–')] : [])),
        chart.el);
    },
  };
}
