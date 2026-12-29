// The search in the command bar: every part, choice, option and size by its name. A hit opens the place where it is changed. An option that is picked here is taken, as one step of Undo (`picked`): whoever
// names "Cork phenolic" means it, and a list that only tried it once let a check drop it without a word. Guide leads to the same places and takes nothing.
import type { Order } from '../lib/game/contract.ts';
import { CHOICES, PART_NAMES, nameOf, offered, optionOf, sizesOf, type Part } from '../lib/game/options.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { isLoose } from '../lib/game/free.ts';
import { withMixes, type OwnMix } from '../lib/game/ownmix.ts';
import { h } from './dom.ts';
import { labelOf } from './picker.ts';

/** Where a hit leads: to a part, and there to the list of a choice (on one option of it), or to a size. */
export interface Hit { part: Part; choice?: string; v?: string; size?: string; print?: true; sheet?: true; firm?: true; draw?: 'port' | 'nozzle'; helper?: true; duel?: true; study?: true }
interface Entry extends Hit { name: string; at: string; words: string }
/** Other words for the same thing. */
const ALSO: Record<string, string> = { port: 'grain core bore hole', insul: 'liner rubber', hotInsulation: 'liner', aftInsulation: 'liner aft closure', insulation: 'liner', contour: 'bell drawn by hand draw', caseMat: 'metal steel alloy', closureMat: 'metal alloy', throatD: 'nozzle', exitD: 'nozzle', coneDeg: 'nozzle angle', insert: 'nozzle', segments: 'grain pieces', grainLength: 'grain', nozzles: 'cluster', joint: 'thread flange pins bolts', wall: 'thickness', charge: 'grain', seal: 'gasket', mount: 'retained hold held cast casting cartridge potting case bonded free sleeve filler liner' };
const MOST = 12;

/** All that can be found for this motor. `mixes`: the player's own propellants, which an order does not allow. */
export function entriesOf(d: MotorDesign, order: Order | null, mixes: OwnMix[] = []): Entry[] {
  const e = (hit: Hit, name: string, at: string, key: string): Entry => ({ ...hit, name, at, words: `${name} ${at} ${ALSO[key] ?? ''}`.toLowerCase() }), parts = (Object.entries(PART_NAMES) as [Part, string][]).filter(([p]) => p !== 'grid' || isLoose(d));
  return [...parts.map(([part, name]) => e({ part }, name, 'Part', part)), { ...e({ part: 'motor', print: true }, '3D print or CAD file', 'this motor as 3MF, STL or STEP', ''), words: 'print this motor 3d print printer printing cad file model 3mf stl step stp download export solid assembly' }, { ...e({ part: 'motor', sheet: true }, 'Data sheet', 'two pages to print or to keep as a PDF', ''), words: 'data sheet datasheet pdf print drawing section specification report' }, { ...e({ part: 'motor', firm: true }, 'Company name and logo', 'on every motor, bid and report', ''), words: 'company name and logo mark brand firm lettering colour paint sticker' },
    { ...e({ part: 'motor', helper: true }, 'Design helper', 'say what the motor has to do, and get drafts', ''), words: 'design helper draft suggest proposal target requirement wizard find a motor for me start from' },
    { ...e({ part: 'motor', duel: true }, 'Duel by link', 'the same contract for you and a colleague', ''), words: 'duel by link challenge a colleague friend compete compare share send versus' },
    { ...e({ part: 'motor', study: true }, 'Design study', 'one size, two sizes or a list run through, and what moves a result', ''), words: 'design study parameter sweep range trade carpet plot map contour sensitivity tornado optimise optimize what if vary compare sizes curves' },
    { ...e({ part: 'charge', draw: 'port' }, 'Draw the port', 'a board to draw its shape on', ''), words: 'draw the port sketch drawing board shape profile core grain points by hand' },
    { ...e({ part: 'cone', draw: 'nozzle' }, 'Draw the nozzle', 'a board to draw its wall on, with the gas in it', ''), words: 'draw the nozzle sketch drawing board shape contour profile bell cone throat points by hand flow mach' },
    ...CHOICES.filter((c) => !c.shown || c.shown(d)).map((c) => e({ part: c.part, choice: c.key }, labelOf(c), `now: ${nameOf(c, d)}`, c.key)),
    ...CHOICES.map((c) => (order ? c : withMixes(c, mixes, d))).flatMap((c) => offered(c, d, order ?? undefined).map(({ option: o, no }) => e({ part: c.part, choice: c.key, v: o.v }, o.name, c.shown && !c.shown(d) ? 'not for this port' : no ? `${labelOf(c)}, not now` : optionOf(c, d) === o ? `${labelOf(c)}, in use` : labelOf(c), c.key))),
    ...parts.flatMap(([part, name]) => sizesOf(part, d, !order).map((s) => e({ part, size: s.key }, s.label, `${name}, ${s.shut ? 'locked' : 'size'}`, s.key)))];
}
/** The hits for a text, the best first: all of its words have to be there. A name that begins with the text stands before one that holds it. */
export function search(all: Entry[], text: string): Entry[] {
  const q = text.trim().toLowerCase(), want = q.split(/\s+/).filter(Boolean); if (!want.length) return [];
  const rank = (e: Entry) => { const n = e.name.toLowerCase(), first = want[0]; return n.startsWith(q) ? 0 : n.split(/[\s-]/).some((w) => w.startsWith(first)) ? 1 : n.includes(first) ? 2 : 3; };
  return all.filter((e) => want.every((w) => e.words.includes(w))).map((e, i) => ({ e, i, r: rank(e) })).sort((a, b) => a.r - b.r || a.i - b.i).slice(0, MOST).map((v) => v.e);
}

export function makeFind(hooks: { now(): { d: MotorDesign; order: Order | null; mixes?: OwnMix[] }; /** `picked`: by the player's own hand, in the list of hits. */ go(hit: Hit, picked?: boolean): void }) {
  const box = document.getElementById('find') as HTMLInputElement, list = document.getElementById('found')!; let hits: Entry[] = [], at = 0, all: Entry[] | null = null, back: HTMLElement | null = null;
  const shut = () => { list.hidden = true; box.setAttribute('aria-expanded', 'false'); box.removeAttribute('aria-activedescendant'); };
  const mark = () => { [...list.children].forEach((li, i) => { li.setAttribute('aria-selected', String(i === at)); if (i === at) { li.scrollIntoView({ block: 'nearest' }); box.setAttribute('aria-activedescendant', li.id); } }); };
  const show = () => {
    const now = hooks.now(); all ??= entriesOf(now.d, now.order, now.mixes); hits = search(all, box.value); at = 0; if (!box.value.trim()) return shut(); list.hidden = false; box.setAttribute('aria-expanded', 'true');
    list.replaceChildren(...(hits.length ? hits.map((e, i) => h('li', { id: `hit-${i}`, role: 'option' }, h('b', {}, e.name), h('small', {}, e.at))) : [h('li', { className: 'none' }, 'Nothing has this name.')])); mark();
    const r = box.getBoundingClientRect(); list.style.left = `${Math.max(0, Math.min(r.left, innerWidth - list.offsetWidth - 4))}px`; list.style.top = `${r.bottom + 2}px`;
  };
  const take = (e?: Entry) => { if (!e) return; box.value = ''; shut(); if (!e.print && !e.firm && !e.helper && !e.duel && !e.study) box.blur(); hooks.go(e, true); }; // a window gives the focus back to where it was, so the field keeps it for one
  box.addEventListener('focus', () => { all = null; if (box.value) show(); }); box.addEventListener('input', show); box.addEventListener('blur', () => { shut(); });
  box.addEventListener('keydown', (e) => {
    const n = hits.length, to = { ArrowDown: at + 1, ArrowUp: at - 1 }[e.key]; e.stopPropagation(); if (to !== undefined && n) { e.preventDefault(); at = (to + n) % n; mark(); } else if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) take(hits[at]); }
    else if (e.key === 'Escape') { e.preventDefault(); box.value = ''; shut(); box.blur(); if (back?.isConnected) back.focus(); /* where the player was before */ }
  });
  list.addEventListener('pointerdown', (e) => e.preventDefault()); /* the field keeps the focus */ list.addEventListener('click', (e) => take(hits[[...list.children].indexOf((e.target as Element).closest('li')!)]));
  // the key: not where a text is typed, because a size takes a sum such as 120/2
  addEventListener('keydown', (e) => { if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest?.('input:not([type=radio], [type=checkbox], [type=range]), select, dialog, #guide') || !box.getClientRects().length) return; e.preventDefault(); back = document.activeElement as HTMLElement; box.focus(); box.select(); });
  return (hit: Hit) => hooks.go(hit); // Guide leads to the place of a word in the same way, and takes nothing
}
