// What the colours of the solid model mean: the scale of each quantity, its bar with the numbers, and the words. The bench (strainview.ts) and the range (liveview.ts) share them.
import { MOST_BANDS, NONE, OVER, REST, bandOf, type Scale } from './feamesh.ts';
import { h } from './dom.ts';
import { px } from './size.ts';
import { minus, stepOf } from './stress.ts';
import type { Show } from '../lib/game/plastic.ts';
import type { Shot, Top } from './soliddesk.ts';

/** The strain is shown in fixed steps, each about twice the last, for every motor alike: so a colour always means the same, and the first yield shows as well as a large strain. */
export const STRAIN = [0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05];
/** The names are those of analysis software and of the pages of the site. The strain is the accumulated equivalent plastic strain, the sum of √(2/3 dε:dε), as solid.ts adds it up at each return to the yield surface. */
export const NAMES: Record<Show, string> = { use: 'Share of strength', vm: 'Von Mises stress', principal: 'Largest principal stress', hoop: 'Hoop stress', along: 'Stress along the wall', plastic: 'Equivalent plastic strain', temp: 'Temperature', move: 'Movement' };
/** The name in the middle of a sentence. */
export const nameIn = (q: Show) => NAMES[q][0].toLowerCase() + NAMES[q].slice(1);
/** What the colours say, in one line. `fibre`: the case is wound, so nothing of it stretches for good. */
export const says = (q: Show, fibre: boolean, whole = true): string => ({
  use: fibre ? 'Red: near the strength of the fibres, or the yield strength of a metal part.' : 'Red: near the strength of the part. For metal that is its yield strength: from there on it stretches for good.', vm: `Red: the highest stress of ${whole ? 'the whole firing' : 'this load'}, with the pulls in all directions taken together.`, principal: 'Red: the strongest pull, whichever way it points. Brittle parts are judged by it.', hoop: 'Red: the strongest pull round the motor. Blue: pressed together.', along: 'Red: the strongest pull along the wall. Blue: pressed together.',
  plastic: 'Yellow to dark red: stretched for good, like a paper clip that stays bent. Grey: it springs back.', temp: `Red: the hottest metal of ${whole ? 'the whole firing' : 'this load'}.`, move: 'Red: what moves furthest.',
})[q];
const units: Record<Show, string> = { use: '%', vm: 'MPa', principal: 'MPa', hoop: 'MPa', along: 'MPa', plastic: '%', temp: '°C', move: 'mm' };
const few = (v: number) => String(+(100 * v).toPrecision(2)); // a strain in %, two figures
/** A value in words. */
export const amountOf = (q: Show, v: number) => (!Number.isFinite(v) ? '–' : q === 'use' ? `${minus(100 * v)}%` : q === 'plastic' ? (v < STRAIN[0] ? (v > 1e-7 ? 'under 0.01%' : 'none') : `${few(v)}%`) : q === 'temp' ? `${minus(v)} °C` : q === 'move' ? `${v < 0.1 ? v.toFixed(3) : v.toFixed(2)} mm` : `${minus(v)} MPa`);

/** The lowest and the highest value of some states. */
export function spanOf(shots: readonly Shot[], q: Show): [number, number] { let a = Infinity, b = -Infinity; for (const s of shots) { const v = s.v[q]; for (let i = 0; i < v.length; i++) { if (v[i] < a) a = v[i]; if (v[i] > b) b = v[i]; } } return a <= b ? [a, b] : [0, 1]; }
/** The scale of a quantity. The share of a limit and the strain have fixed ones. The others go from the lowest to the highest value, in round steps. */
export function scaleOf(q: Show, [a, b]: [number, number]): Scale {
  if (q === 'plastic') return { edges: STRAIN, rest: true, past: true }; if (q === 'use') return { edges: Array.from({ length: 11 }, (_, i) => i / 10), rest: false, past: true };
  const lo_ = q === 'temp' ? a : Math.min(0, a), hi_ = Math.max(lo_ + (q === 'temp' ? 10 : q === 'move' ? 0.01 : 1), b), step = stepOf(lo_, hi_, MOST_BANDS - 1), lo = Math.floor(lo_ / step + 1e-6), hi = Math.ceil(hi_ / step - 1e-6); return { edges: Array.from({ length: hi - lo + 1 }, (_, i) => (lo + i) * step), rest: false, past: false };
}

/** The bar with its numbers. A mark over it follows the highest value of now. */
export function makeKey() {
  const head = h('b', { className: 'head' }), root = h('div', { className: 'key' }), sign = (c: readonly number[], t: string) => { const e = h('i'); e.style.background = `rgb(${c.map((v) => Math.round(255 * v)).join(',')})`; return h('span', {}, e, t); }, none = sign(NONE, ''), rest = sign(REST, 'elastic: springs back'), signs = h('div', { className: 'signs' }, rest, none), at = h('span', { className: 'at', hidden: true }); let s: Scale | null = null, q: Show = 'use'; const css = (k: readonly number[]) => `rgb(${k.map((w) => Math.round(255 * w)).join(',')})`;
  const all = () => s!.edges.length - 1 + (s!.rest ? 1 : 0) + (s!.past ? 1 : 0);
  /** Above 2% the model does not follow the change of shape: the scale says so there. */
  const lowOf = () => { const e = h('b', { className: 'low' }, 'reads low'), i = s!.edges.findIndex((v) => v >= 0.02); e.style.left = `${(100 * (i + 1)) / all()}%`; return e; };
  return {
    root, /** What the scale is of, with its unit: it stands over the scale. `more`: a word on the moment or the part. */ head, name(of: Show, more = '', name = NAMES[of]) { head.textContent = `${name}, ${units[of]}${more ? `, ${more}` : ''}`; }, /** What the greys mean. They stand under the scale of the strain. */ signs, told(springs: boolean, plain: string) { rest.hidden = !springs; none.hidden = !plain; none.lastChild!.textContent = plain; signs.hidden = !springs && !plain; }, // `plain`: what the dark grey is, or ''
    set(to: Scale, of: Show) {
      s = to; q = of; const n = s.edges.length - 1, a = s.rest ? 1 : 0, cols = [...(s.rest ? [REST] : []), ...Array.from({ length: n }, (_, i) => bandOf(i, n, s!.rest)), ...(s.past ? [OVER] : [])], step = Math.abs(s.edges[1] - s.edges[0]), num = (v: number) => (q === 'use' ? `${Math.round(100 * v)}` : q === 'plastic' ? few(v) : minus(v, step < 0.1 ? 2 : step < 1 ? 1 : 0));
      const wide = Math.max(...s.edges.map((v) => num(v).length)) * px(7.3) + px(8), each = (root.clientWidth || px(230)) / all(), every = Math.max(1, Math.ceil(wide / each)), last = s.past && !s.rest ? n - 1 : n; // the numbers stand at the edges of the bands, as many as there is room for
      root.replaceChildren(h('div', {}, ...cols.map((k) => { const e = h('i'); e.style.background = css(k); return e; })), ...s.edges.map((v, i) => ({ v, i })).filter(({ i }) => i <= n && (i === n || (i % every === 0 && n - i >= every)) && (last === n || i <= n)).map(({ v, i }) => { const e = h('span', {}, num(v)); e.style.left = `${(100 * (i + a)) / all()}%`; if (!i && !a) e.className = 'first'; return e; }), ...(q === 'plastic' ? [lowOf()] : []), at); root.classList.toggle('strains', q === 'plastic');
    },
    /** The highest value of now. */
    now(v: number | null, word = '') { // word: what stands there instead of the number
      at.hidden = v === null || !s || !Number.isFinite(v); if (at.hidden || v === null || !s) return; const n = s.edges.length - 1; let x = 0; if (s.rest) x = v < s.edges[0] ? 0.5 : 1; for (let i = 0; i < n; i++) x += Math.min(1, Math.max(0, (v - s.edges[i]) / (s.edges[i + 1] - s.edges[i]))); if (s.past && v > s.edges[n]) x += 0.5; const u = (100 * x) / all(); at.style.left = `${u}%`; at.classList.toggle('before', u > 45); at.textContent = `${q === 'temp' ? 'hottest' : 'highest'}${word ? `: ${word}` : ` ${amountOf(q, v)}`}`;
    },
  };
}
/** What the model takes for granted, as sentences. The parts that are no bodies in it are named first. */
export const aboutOf = (m: { left: string | null; assumed: string[] }): string[] => ['The bolts, the thread, the O-ring, the insulation and the charge are not bodies in this model, so they have no colour: they only hold, or pass on the load.', ...(m.left ? [m.left] : ['The numbers are rough at corners where two parts of the nozzle meet: such a place has its colour, but the highest value is taken beside it.']), ...m.assumed.filter((s) => !s.startsWith('The insulation and the charge are not bodies'))];
/** The sections of the website that explain such a picture, as links: `bench` is the closed pressure test, and the firing has the heat as well. */
export const readOn = (site: string, bench: boolean) => ['Read more: ', ...([['verify/fea-and-test/#how-to-read-a-plastic-result', 'How to read a plastic result'], bench ? ['motor/case-sizing/#after-the-first-yield', 'After the first yield'] : ['motor/nozzle/#stress-from-heat', 'Stress from heat']] as const).flatMap(([at, name], i) => [i ? ', ' : '', h('a', { href: `${site}${at}`, target: '_blank', rel: 'noopener' }, name)]), '.'];
/** "0.42% where the dome meets the tube, inside": the value and its place, for a row or a mark on the picture. */
export const placeOf = (p: Pick<Top, 'place' | 'side'>) => `${p.place}${p.side && !/inside|outside/.test(p.place) ? `, ${p.side}` : ''}`;
