// The window in which a company gets its name and its logo: suggestions for the name, each part of the logo as a row of pictures, and how it all looks on paper and on the
// side of a motor. Everything a person typed goes in as text, never as HTML. The company itself is kept in company.ts.

import { SERVICE } from '../data/league.ts';
import { ideaFor } from '../lib/game/company.ts';
import type { Room } from '../lib/game/livery.ts';
import { FACES, FILLS, INKS, PANEL, SHAPES, WEARS, ideasFor, paintOf, readMark, sameMark, type FaceKey, type FillKey, type Mark, type ShapeKey, type WearKey } from '../lib/game/mark.ts';
import { LONGEST, cleanLetters, cleanName, lettersOf } from '../lib/game/naming.ts';
import { ARTS, ART_GROUPS } from '../lib/game/signs.ts';
import { h, off, svg } from './dom.ts';
import { paintSide } from './livery.ts';
import { faceOf, fontsOf, logo, named, ready } from './logo.ts';
import { phone } from './size.ts';

export interface MakerHooks {
  start: { name: string; mark: Mark }; /** It has a name already, so this is a change. */ known: boolean; /** Before the first contract: only the name and the suggestions, until the player wants more. */ first: boolean; /** What the company is called while it has no name. */ blank: string;
  /** The letterhead with this name and logo. */ paper(name: string, m: Mark): Node; /** The motor on the bench: its own name and the room on its case. */ bench(): { own: string; room: Room } | null; save(name: string, m: Mark): void; cancel(): void;
}
/** The form, and what to do when it is on the page: only then is it known how wide it is. */
export function makeMaker(o: MakerHooks): { form: HTMLElement; shown(): void } {
  let m = readMark(o.start.mark), ideas: Mark[] = [], late = 0, typing = false, typed = '', mine = o.known; /* mine: the player has chosen something of the logo. Until then it follows the name */ const past: { m: Mark; name?: string; text?: string }[] = [], /* name and letters only where a step has changed them */ sync: (() => void)[] = [], dice = Math.random;
  const name = h('input', { type: 'text', id: 'co-name', autocomplete: 'off', spellcheck: false, value: o.start.name, 'aria-describedby': 'co-said' }), text = h('input', { type: 'text', id: 'co-text', autocomplete: 'off', spellcheck: false, 'aria-label': 'Letters of the logo, one or two', value: o.known && m.text !== lettersOf(o.start.name) ? m.text : '' });
  const said = h('p', { id: 'co-said', className: 'hint', role: 'status' }), sheet = h('div', { className: 'sheet co-view' }), side = h('canvas', { className: 'mk-side', role: 'img' }), box = h('div', { className: 'mk-ideas' }), called = () => cleanName(name.value), say = (t: string, bad = false) => { said.className = bad ? 'hint bad' : 'hint'; said.textContent = t; };
  const back = h('button', { type: 'button', textContent: 'Undo', onclick: () => { const was = past.pop(); if (!was) return; typing = false; m = was.m; if (was.text !== undefined) text.value = was.text; if (was.name !== undefined) { name.value = was.name; suggest(); } draw(); } });
  const put = (next: Mark) => { mine = true; if (sameMark(next, m)) return; past.push({ m }); typing = false; m = next; draw(); }, change = (part: Partial<Mark>) => put(readMark({ ...m, ...part }));

  // ---- the parts of the logo, each as a row of pictures ----
  const cells = <T,>(key: string, all: { name: string; v: T; face: Element }[], is: (v: T) => boolean, take: (v: T) => void, again?: (v: T) => Element) => all.map((q) => {
    const input = h('input', { type: 'radio', name: `mk-${key}`, 'aria-label': q.name, onchange: () => take(q.v) }), cell = h('label', { title: q.name }, input, q.face); let face = q.face; sync.push(() => { input.checked = is(q.v); if (again) { const next = again(q.v); face.replaceWith(next); face = next; } }); return cell; // the button itself stays, and with it the focus
  });
  const row = (title: string, cls: string, ...kids: Node[]) => { const [word, rest] = title.split('|'); return h('fieldset', { className: cls }, h('legend', {}, word, ...(rest ? [h('span', { className: 'sr' }, rest)] : [])), h('div', {}, ...kids)); }, blank = () => h('i', {}), keys = <K extends string>(list: Record<K, { name: string }>) => Object.entries(list).map(([v, q]) => ({ name: (q as { name: string }).name, v: v as K, face: blank() }));
  const glyph = (d: string) => svg('svg', { viewBox: '0 0 256 256', class: 'mk-art', 'aria-hidden': 'true' }, svg('path', { d })), swatch = (hue: number) => { const i = blank(); i.style.background = paintOf(hue); return i; }, none = () => { const i = blank(); i.className = 'auto'; return i; };
  const letters = h('b', {}); sync.push(() => { letters.textContent = m.text; });
  const symbols = h('fieldset', { className: 'mk-arts' }, h('legend', { className: 'sr' }, 'Symbol or letters'), h('div', { className: 'mk-g' }, h('span', {}, 'Letters'), h('div', {}, ...cells('art', [{ name: 'Letters', v: undefined, face: letters }], () => !m.art, () => change({ art: undefined })), text, h('span', { className: 'hint' }, 'One or two'))),
    ...ART_GROUPS.map(([title, arts]) => h('div', { className: 'mk-g' }, h('span', {}, title), h('div', {}, ...cells('art', arts.map((a) => ({ name: ARTS[a].name, v: a, face: glyph(ARTS[a].d) })), (a) => m.art === a, (a) => change({ art: a }))))));
  const small = (part: Partial<Mark>) => logo(readMark({ ...m, ...part }), 28, PANEL), inks = INKS.map((i) => ({ name: i.name, v: i.hue as number | undefined, face: swatch(i.hue) }));
  const caps = h('input', { type: 'checkbox', id: 'mk-caps', onchange: () => change({ caps: caps.checked || undefined }) }); sync.push(() => { caps.checked = !!m.caps; });
  const word = () => (called() || o.blank).split(' ')[0].slice(0, 12);
  const parts = h('div', { className: 'mk-r' }, h('h3', {}, 'The logo'), symbols,
    row('Frame', 'mk-pic', ...cells('shape', keys<ShapeKey>(SHAPES), (k) => m.shape === k, (k) => change({ shape: k }), (k) => small({ shape: k }))), row('Finish', 'mk-pic', ...cells('fill', keys<FillKey>(FILLS), (k) => (m.fill ?? 'line') === k, (k) => change({ fill: k }), (k) => small({ fill: k }))),
    row('Colour', 'mk-ink', ...cells('hue', inks, (v) => m.hue === v, (v) => change({ hue: v }))), row('Second| colour', 'mk-ink', ...cells('two', [{ name: 'Whatever suits the first', v: undefined as number | undefined, face: none() }, ...inks.map((i) => ({ ...i, face: swatch(i.v!) }))], (v) => m.two === v, (v) => change({ two: v }))),
    h('h3', {}, 'The name'), row('Lettering', 'mk-face', ...cells('face', [{ name: 'Standard: plain on paper, a stencil on the motor', v: undefined as FaceKey | undefined, face: blank() }, ...keys<FaceKey>(FACES)], (k) => m.face === k, (k) => change({ face: k }), (k) => (k ? named(word(), { ...m, face: k }, 15) : h('span', {}, 'Standard')))), h('label', { className: 'tick' }, caps, h('span', {}, 'In capitals')),
    row('On motors', 'mk-word', ...cells('wear', [{ name: 'Automatic: on a plate if the case is bare, painted on if it has a colour', v: undefined as WearKey | undefined, face: h('span', {}, 'Automatic') }, ...Object.entries(WEARS).map(([v, t]) => ({ name: t, v: v as WearKey | undefined, face: h('span', {}, t) }))], (k) => m.wear === k, (k) => change({ wear: k }))));

  // ---- suggestions ----
  const suggest = () => { ideas = ideasFor(called() || o.blank, form.classList.contains('brief') ? 8 : phone() ? 6 : 12, dice); offer(); }, own = (i: Mark) => readMark({ ...i, text: cleanLetters(text.value) || i.text, wear: m.wear });
  const ruler = document.createRange(), fit = () => { for (const e of box.querySelectorAll<HTMLElement>('.co-name')) { const full = (e.style.fontSize = e.dataset.full ??= e.style.fontSize); ruler.selectNodeContents(e); const has = e.getBoundingClientRect().width, need = ruler.getBoundingClientRect().width; if (has && need > has + 0.02) e.style.fontSize = `${((0.985 * parseFloat(full) * has) / need).toFixed(3)}rem`; } }; // a long name in wide letters gets smaller instead of losing its end
  const say2 = (i: Mark) => `Suggestion: ${[i.art ? ARTS[i.art].name.toLowerCase() : `the letters ${Array.from(i.text).join(' ')}`, ...[SHAPES[i.shape].name, FILLS[i.fill ?? 'line'].name, INKS.find((q) => q.hue === i.hue)?.name ?? ''].map((t) => t.toLowerCase())].join(', ')}`;
  const offer = () => { // the buttons stay when what is on them changes, and with them the focus
    const n = called() || o.blank; while (box.children.length > ideas.length) box.lastElementChild!.remove(); while (box.children.length < ideas.length) box.append(h('button', { type: 'button' }));
    ideas.forEach((i, k) => { const it = own(i), b = box.children[k] as HTMLButtonElement, key = JSON.stringify([n, it]); b.setAttribute('aria-pressed', String(sameMark(it, m))); if (b.dataset.key === key) return; b.dataset.key = key; b.setAttribute('aria-label', say2(it)); b.onclick = () => put(it); b.replaceChildren(logo(it, 40, PANEL), named(n, it, 15)); }); fit(); const wait = ready(fontsOf(ideas.map((i) => faceOf(i)), `${n}${n.toLocaleUpperCase('en')}`)); if (wait) void wait.then(fit); };

  const onSide = () => { const b = o.bench(), n = called() || o.blank; if (!b || !side.clientWidth) return; const wait = paintSide(side, side.clientWidth, { name: n, mark: m }, b.own, b.room); side.setAttribute('aria-label', `The side of the motor with ${m.wear === 'none' ? 'no company on it' : `the logo and the name ${n}`}`); if (wait) void wait.then(() => { if (side.isConnected) onSide(); }); };
  const draw = () => {
    const n = called(), all = Array.from(name.value.trim()).length; m = readMark({ ...m, text: cleanLetters(text.value) || lettersOf(n || o.blank) }); text.placeholder = lettersOf(n || o.blank); typed = text.value; sheet.replaceChildren(o.paper(n, m)); for (const f of sync) f(); off(back, !past.length); // not `disabled`, or the last step back would lose the focus
   
    offer(); onSide(); name.removeAttribute('aria-invalid'); say(all > LONGEST && n.length < name.value.trim().length ? `The first ${LONGEST} characters count.` : '');
  };
  const follow = () => { clearTimeout(late); late = 0; if (!form.isConnected) return; suggest(); if (!mine && called()) { m = own(ideas.find((i) => i.art) ?? ideas[0]); draw(); } }; // the suggestions, and a logo that nobody has touched yet, go with the name
  name.oninput = () => { draw(); clearTimeout(late); late = window.setTimeout(follow, 350); }; text.oninput = () => { mine = true; if (!typing) { past.push({ m, text: typed }); typing = true; } /* one step back for all that is typed in one go */ if (m.art && cleanLetters(text.value)) m = readMark({ ...m, art: undefined }); draw(); };
  const more = h('button', { type: 'button', textContent: 'Design it yourself', onclick: () => { form.classList.remove('brief'); more.remove(); draw(); parts.querySelector('input')?.focus({ preventScroll: true }); } });
  const form = h('form', { className: `maker${o.first ? ' brief' : ''}`, noValidate: true, onsubmit: (e: Event) => { e.preventDefault(); if (late) follow(); const n = called(); if (n) return o.save(n, m); name.setAttribute('aria-invalid', 'true'); say('A name needs at least one letter or number.', true); name.focus(); } },
    h('div', { className: 'mk-l' }, h('div', { className: 'co-row' }, h('label', { htmlFor: 'co-name' }, 'Name'), name, h('button', { type: 'button', textContent: 'Invent one', title: 'A name and a logo made up for you. Undo brings yours back', 'aria-label': 'Invent one: a name and a logo made up for you', onclick: () => { past.push({ m, name: name.value, text: text.value }); typing = false; const i = ideaFor(dice); name.value = i.name; text.value = ''; m = readMark({ ...i.mark, wear: m.wear }); suggest(); draw(); } })), said, sheet, side,
      h('div', { className: 'mk-h' }, h('h3', {}, 'Suggestions'), h('button', { type: 'button', textContent: 'More', 'aria-label': 'More suggestions', onclick: suggest }), back, ...(o.first ? [more] : [])), box), parts,
    h('p', { className: 'hint' }, 'Name and logo stand on your bids and reports, over the range, and on every motor unless you choose “Not at all”. They are kept in this browser, and you can change them at any time.', ...(SERVICE ? [' If your company is on the weekly table, they are sent there too, for everyone to see.'] : [])),
    h('div', { className: 'row' }, h('button', { type: 'button', textContent: o.first ? 'Skip' : 'Cancel', onclick: o.cancel }), h('button', { type: 'submit', className: 'main', textContent: o.known ? 'Save' : 'Found the company' })));
  suggest(); return { form, shown() { draw(); name.focus(); name.select(); } };
}
