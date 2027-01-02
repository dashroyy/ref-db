// The paint shop: the panel "Paint" under the large drawing of the rocket on the card of the weekly fly-off. Patterns and finishes as small pictures in the player's own colours, a shelf of colours for each part, and how the logo and the name stand.
// Everything is worn at once, like the shape. A look that is still locked has a small lock: it can be tried on the drawing, with one line on how it opens, and the rocket goes on wearing what it wore. What there is and what is open is in src/lib/game/rocketpaint.ts.
//
//   paintShop(box, tools, hooks)   fills the panel, and `tools` beside the drawing: the steps back and the ways to begin again; sync(): the logo, the name, the nose or an achievement may have changed
import { STATE_KEYS, AWARDS_KEY, grant, openedBy, opensOf, readHeld, stateOf } from '../lib/game/awards.ts';
import type { Mark } from '../lib/game/mark.ts';
import { FINISHES, PAINT_SAYS, PATTERNS, SHADES, colourOf, lostPattern, meritFinish, meritPattern, metalOf, openPaint, ownPaint, paintCode, readPaint, samePaint, wearable, type FinishKey, type Open, type Paint, type PatternKey, type Shade } from '../lib/game/rocketpaint.ts';
import { h } from './dom.ts';
import { icon } from './icons.ts';
import { NOSES, noseAt } from './rocketbody.ts';
import { skinOf } from './rocketskin.ts';
import { drawOn } from './rocketview.ts';

/** `wear`: the code of a paint, or nothing for the one made from the logo. `show`: what the drawing shows when that is not what is worn: a look that is only tried, or a colour that is being dragged; null: what is worn. */
export interface ShopHooks { now(): { name: string; mark: Mark; paint?: string }; wear(code: string | undefined): void; show(code: string | null): void }
type Part = 'nose' | 'body' | 'fins' | 'second';
const PARTS: [Part, string][] = [['nose', 'Nose'], ['body', 'Body'], ['fins', 'Fins'], ['second', 'Pattern']];
/** What is open to this browser now. An achievement counts from the moment in which its deed is in the books, also when its notice is still on the way. */
const openNow = (): Open => { const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }; try { return openPaint(opensOf(grant(readHeld(get(AWARDS_KEY)) ?? [], stateOf(get), '2000-01-01').held)); } catch { return openPaint([]); } };
const sameBooks = () => { try { return [AWARDS_KEY, ...STATE_KEYS].map((k) => localStorage.getItem(k)?.length ?? 0).join(); } catch { return ''; } };
let books0 = '', open0: Open | null = null;
/** The paint that a company may wear: what its books claim, without a look that it has not earned. The editor never writes such a one, but the books can come out of a file that somebody has changed by hand, and the other players should be able to trust a golden rocket. */
export const earnedPaint = (code: string | undefined, mark: Mark): string | undefined => { if (!code) return code; const p = readPaint(code, mark); if (!meritPattern(p.pattern) && !meritFinish(p.finish)) return code; const b = sameBooks(); if (!open0 || b !== books0) { open0 = openNow(); books0 = b; } const may = wearable(p, open0, ownPaint(mark)); return samePaint(may, p) ? code : paintCode(may); };
/** Sets of colours that go together, for "Surprise me": nose, body, fins, pattern. */
const SETS: [Shade, Shade, Shade, Shade][] = [['#b4251c', '#e6e5df', '#b4251c', '#1f2326'], ['#1c2d63', '#e6e5df', '#e2711b', '#1c2d63'], ['#ecc22c', '#1c2d63', '#ecc22c', '#ecc22c'], ['#1f2326', '#e2711b', '#1f2326', '#1f2326'], ['body', '#147a78', 'body', '#e6e5df'], ['#e6e5df', '#b4251c', '#e6e5df', '#e6e5df'], ['#5a1e2c', '#cdb98f', '#5a1e2c', '#5a1e2c'], ['body', '#1f2326', '#ecc22c', '#ecc22c'], ['#e6e5df', '#6fb4d6', '#1c2d63', '#1c2d63'], ['#d0587f', '#e6e5df', '#5d3b9e', '#5d3b9e'], ['body', '#2c7a43', 'body', '#ecc22c'], ['#e2711b', '#4a5157', '#e2711b', '#e6e5df']];

/** A small picture of the lower half of a rocket, where the pattern and the fins are; of the flames the upper half, where they start. */
function smallOn(c: HTMLCanvasElement, p: Paint, mark: Mark, W: number, H: number) {
  const k = Math.min(2.5, devicePixelRatio || 1), nose = NOSES.pointed, R = W / 4.7, up = p.pattern === 'flames'; c.width = Math.round(W * k); c.height = Math.round(H * k); const g = c.getContext('2d')!; g.scale(k, k);
  const skin = skinOf({ mark, name: '', paint: p, nose: nose.long }, 'eye', Math.round(6.3 * R * k), true); drawOn(g, skin, { x: W / 2, y: up ? H + 4.9 * R : H - 0.62 * R, R: up ? 1.15 * R : R, spin: 0, fins: [0.5, 0.5 + Math.PI / 2, 0.5 + Math.PI, 0.5 + 1.5 * Math.PI], span: 1, nose: { long: nose.long, at: (u) => noseAt(nose, u) }, dots: k, finish: p.finish });
}

let shops = 0;
export function paintShop(box: HTMLElement, tools: HTMLElement, hooks: ShopHooks): { sync(): void } {
  const id = `ps${++shops}`; let open = openNow(), books = sameBooks(), mark = hooks.now().mark, worn = readPaint(hooks.now().paint, mark), shown = worn, code = hooks.now().paint, part: Part = 'body', wait = 0, due = 0, drawn = '', going = ''; const past: Paint[] = [];
  const locked = () => !open.pattern(shown.pattern) || !open.finish(shown.finish);
  /** What is worn goes into the books: at once, and while a colour is dragged only when the hand rests. */
  const wear = (later: boolean) => { clearTimeout(due); due = 0; if (later) { due = window.setTimeout(() => wear(false), 250); return; } hooks.wear(code); hooks.show(locked() ? paintCode(shown) : null); };
  /** `kind`: what is dragged in one go is one step back. */
  const put = (p: Paint, kind = '') => { if (samePaint(p, shown)) return; if (!kind || kind !== going) { past.push(shown); if (past.length > 60) past.shift(); } going = kind; shown = p; const next = wearable(p, open, worn); if (!samePaint(next, worn) || (code === undefined) !== samePaint(next, ownPaint(mark))) { worn = next; code = samePaint(worn, ownPaint(mark)) ? undefined : paintCode(worn); wear(!!kind); } if (due || locked()) hooks.show(paintCode(shown)); else hooks.show(null); draw(); }, change = (q: Partial<Paint>, kind = '') => put({ ...shown, ...q }, kind);

  // ---- keys with a picture: a pattern, a finish ----
  const keysOf = <K extends string>(what: 'pattern' | 'finish', list: Record<K, { name: string }>) => (Object.keys(list) as K[]).map((k) => {
    const pic = h('canvas', { 'aria-hidden': 'true' }), input = h('input', { type: 'radio', name: `${id}-${what}`, value: k, onchange: () => change({ [what]: k }) }), lock = h('span', { className: 'mk-lock-i' }, icon('lock')), label = h('label', {}, input, pic, h('b', {}, list[k].name), lock);
    return { k, label, free: () => (open[what] as (q: string) => boolean)(k), set() { const free = (open[what] as (q: string) => boolean)(k), on = shown[what] === (k as string), how = free ? '' : openedBy(what, k)?.how ?? ''; if (input.checked !== on) input.checked = on; label.classList.toggle('on', on); label.classList.toggle('locked', !free); lock.hidden = free; input.setAttribute('aria-label', free ? list[k].name : `${list[k].name}. Locked. ${how}`); label.title = free ? '' : `Locked. ${how}`; }, paint() { const W = pic.clientWidth, H = pic.clientHeight; if (W > 20) smallOn(pic, { ...shown, [what]: k }, mark, W, H); } };
  });
  const patterns = keysOf<PatternKey>('pattern', PATTERNS), finishes = keysOf<FinishKey>('finish', FINISHES), says = h('p', { className: 'ps-says' }, 'Those with a lock open by what you do. Press one to see it on the drawing.');

  // ---- colours: a part, and then a shelf for it ----
  const tabs = PARTS.map(([k, name]) => { const chip = h('i', { 'aria-hidden': 'true' }), b = h('button', { type: 'button', onclick: () => { part = k; going = ''; draw(); } }, chip, h('span', {}, name)); return { k, set() { const c = colourOf(shown, k), on = part === k; chip.style.background = c.metal ? SHINE[shown.finish as 'gold'] : c.hex; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); }, b }; });
  const same = h('label', { className: 'ps-same', title: 'The same as the body' }, h('input', { type: 'radio', name: `${id}-shade`, 'aria-label': 'The same as the body', onchange: () => change({ [part]: 'body' }) }), h('i', { 'aria-hidden': 'true' }), h('small', {}, 'As body'));
  const shelf = SHADES.map((s) => { const input = h('input', { type: 'radio', name: `${id}-shade`, 'aria-label': s.name, onchange: () => change({ [part]: s.hex }) }), face = h('i', { 'aria-hidden': 'true' }); face.style.background = s.hex; return { s, input, label: h('label', { title: s.name }, input, face) }; });
  const own = h('input', { type: 'color', 'aria-label': 'A colour of your own', oninput: () => change({ [part]: own.value.toLowerCase() }, `own-${part}`), onchange: () => { going = ''; } }), mine = h('label', { className: 'ps-own', title: 'A colour of your own' }, own, h('small', {}, 'Your own')), shades = h('div', { className: 'ps-shelf', role: 'group' }, same, ...shelf.map((q) => q.label), mine), note = h('p', { className: 'ps-says', role: 'status' });
  // ---- the logo and the name ----
  const pairs = ([['logo', 'Logo', [['normal', 'Normal'], ['large', 'Large']]], ['at', 'Place of the logo', [['high', 'On top'], ['middle', 'In the middle']]], ['name', 'Name', [['up', 'Up the body'], ['band', 'On a band']]]] as const).map(([key, name, both]) => { const keys = both.map(([v, text]) => { const input = h('input', { type: 'radio', name: `${id}-${key}`, value: v, onchange: () => change({ [key]: v }) }); return { v, input, label: h('label', {}, input, h('span', {}, text)) }; }); return { node: h('fieldset', { className: 'ps-pair' }, h('legend', {}, name), h('div', {}, ...keys.map((q) => q.label))), set() { for (const { v, input, label } of keys) { const on = shown[key] === v; if (input.checked !== on) input.checked = on; label.classList.toggle('on', on); } } }; });
  // ---- steps back, and ways to begin again ----
  const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)], back = h('button', { type: 'button', onclick: () => { const p = past.pop(); if (!p) return; const was = past.length; put(p); past.length = was; draw(); } }, icon('undo'), h('span', {}, 'Undo')), logo = h('button', { type: 'button', onclick: () => put(ownPaint(mark)) }, h('span', {}, 'From my logo')), wild = h('button', { type: 'button', onclick: () => { const [nose, body_, fins, second] = pick(SETS.filter((q) => q[1] !== shown.body)); put({ ...shown, nose, body: body_, fins, second, pattern: pick((Object.keys(PATTERNS) as PatternKey[]).filter((k) => open.pattern(k) && k !== 'plain' && k !== shown.pattern)), finish: open.finish(shown.finish) ? shown.finish : 'gloss' }); } }, icon('random'), h('span', {}, 'Surprise me'));

  /** Beside the drawing: what it shows, and that it is only tried, if it is. */
  const sum = h('b', { className: 'fo-set' }), shut = h('p', { className: 'ps-says shut', role: 'status' });
  /** The keys follow what is shown at once, and their pictures a moment later: while a colour is dragged only the large drawing has to keep up. */
  const draw = () => {
    for (const q of [...patterns, ...finishes, ...tabs, ...pairs]) q.set(); sum.textContent = `${PATTERNS[shown.pattern].name}, ${FINISHES[shown.finish].name.toLowerCase()}`; const no = locked(), how = [open.pattern(shown.pattern) ? '' : openedBy('pattern', shown.pattern)?.how ?? '', open.finish(shown.finish) ? '' : openedBy('finish', shown.finish)?.how ?? ''].filter(Boolean).join(' '); shut.hidden = !no; wild.hidden = no; if (no && shut.dataset.t !== how) { shut.dataset.t = how; shut.replaceChildren(icon('lock'), h('span', {}, `Locked, only on this drawing. ${how}`)); } says.hidden = [...patterns, ...finishes].every((q) => q.free()); back.disabled = !past.length; logo.disabled = samePaint(shown, ownPaint(mark)); const metal = metalOf(shown.finish), bare = part === 'body' && !!metal, v = shown[part], name = PARTS.find(([k]) => k === part)![1];
    shades.setAttribute('aria-label', `Colour: ${name}`); shades.hidden = bare; same.hidden = part === 'body'; (same.firstChild as HTMLInputElement).checked = v === 'body'; same.classList.toggle('on', v === 'body'); (same.children[1] as HTMLElement).style.background = metal ? SHINE[shown.finish as 'gold'] : shown.body; let found = v === 'body'; for (const { s, input, label } of shelf) { const on = v === s.hex; input.checked = on; label.classList.toggle('on', on); found ||= on; } mine.classList.toggle('on', !found); if (!found || own.value === '#000000') own.value = v === 'body' ? shown.body : v; mine.style.setProperty('--own', found ? 'transparent' : v);
    const text = bare ? `The body is bare ${FINISHES[shown.finish].name.toLowerCase()} and needs no colour. Nose, fins and pattern can have one.` : part === 'second' && shown.pattern === 'plain' ? 'Plain has no pattern. Choose one above to see this colour.' : lostPattern(shown) ? 'The pattern has the colour of the body, so it cannot be seen.' : ''; if (note.textContent !== text) note.textContent = text; note.hidden = !text;
    clearTimeout(wait); wait = window.setTimeout(small, drawn ? 140 : 0);
  };
  const small = () => { const key = `${paintCode(shown)}|${box.clientWidth}`; if (!box.clientWidth || key === drawn) return; drawn = key; const all = [...patterns, ...finishes]; let i = 0; const some = () => { const t = performance.now(); while (i < all.length && performance.now() - t < 10) all[i++].paint(); if (i < all.length && drawn === key) requestAnimationFrame(some); }; some(); }; // a few at a time, so that no picture of the page is late
  const group = (name: string, cls: string, ...kids: Node[]) => h('fieldset', { className: cls }, h('legend', {}, name), ...kids);
  tools.replaceChildren(sum, shut, back, logo, wild);
  box.replaceChildren(group('Pattern', 'ps-pics', h('div', {}, ...patterns.map((q) => q.label))), group('Finish', 'ps-pics three', h('div', {}, ...finishes.map((q) => q.label)), says), group('Colours', 'ps-colours', h('div', { className: 'ps-parts', role: 'group', 'aria-label': 'Which part' }, ...tabs.map((q) => q.b)), shades, note), h('div', { className: 'ps-pairs' }, ...pairs.map((q) => q.node)), h('p', { className: 'hint' }, PAINT_SAYS));
  draw(); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { clearTimeout(wait); wait = window.setTimeout(small, 60); }).observe(box);
  return { sync() {
    const n = hooks.now(), b = sameBooks(); if (b !== books) { books = b; const was = locked(); open = openNow(); if (was && !locked()) { const p = shown; shown = worn; put(p); } draw(); } // what was tried is open now: it is worn
    if (!due && (n.paint !== code || JSON.stringify(n.mark) !== JSON.stringify(mark))) { const trying = locked(); mark = n.mark; code = n.paint; worn = readPaint(code, mark); if (!trying) shown = worn; drawn = ''; draw(); }
  } };
}
/** Bare metal on a chip. */
const SHINE = { gold: 'linear-gradient(100deg, #8a5d17, #f6d27a 30%, #fff3c6 42%, #b57f22 70%, #f0c864)', copper: 'linear-gradient(100deg, #7c3b1f, #eaa27c 30%, #ffe0cd 42%, #a5552f 70%, #e69d74)', chrome: 'linear-gradient(100deg, #59646d, #e9eff3 30%, #ffffff 42%, #5c6973 70%, #c9d3da)' };
