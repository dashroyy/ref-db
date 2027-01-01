// The window that gives the motor as a model, for a printer, a viewer or a CAD program: a drawing of it, its parts in the order in which they go together, a few choices, and one button. The way in is easy to miss, on purpose.
// It has a second part: the company's logo as a key ring to print (keyring.ts), which is fetched when somebody turns to it. Nothing else on the page points there.
import type { MotorDesign } from '../lib/game/motor.ts';
import type { Pt } from '../lib/game/outline.ts';
import { h } from './dom.ts';
import { tally } from './found.ts';
import { ABOUT, PRINT, bentPort, printFile, printSet, stlFile, wayIn, type Part, type PrintSet, type Printing } from './print.ts';
import { makeWindow } from './report.ts';

const LENGTHS = [100, 150, 200, 250, 300], GAPS: [number, string][] = [[0.1, '0.1 mm, tight'], [0.2, '0.2 mm, usual'], [0.3, '0.3 mm, loose'], [0.4, '0.4 mm, very loose']];
/** The outline of a part as it is drawn. The outline of a charge is solid, because its port need not be round: here it is opened as far as the solid is, at its narrowest place. */
function opened(p: Part): Pt[] {
  if (p.key !== 'charge') return p.o; const least = new Map<number, number>(); for (const { v } of p.meshes) for (let i = 0; i < v.length; i += 3) { const x = Math.round(v[i] * 50) / 50, r = Math.hypot(v[i + 1], v[i + 2]); least.set(x, Math.min(least.get(x) ?? Infinity, r)); }
  const o = p.o.filter(([, r]) => r > 1e-3), port = [...least].sort((a, b) => a[0] - b[0]), end = o.at(-1)!; if (!port.length) return p.o; if (Math.abs(end[0] - port[0][0]) > Math.abs(end[0] - port.at(-1)![0])) port.reverse(); return [...o, ...port];
}
/** A plate with holes for several nozzles, cut through the axis of one of them: what stands above and below the axis of the motor. */
function pierced(p: Part, ring: number, n: number): Pt[][] | null {
  const hole = p.own[0], box = p.main[0] ?? p.o; if (!hole || hole[2][1] < 9e3) return null; const a = hole[0][0], b = hole[1][0], r = hole[0][1], R = Math.max(...box.map((q) => q[1])), slab = (u: number, v: number, up: 1 | -1): Pt[] => [[a, up * u], [b, up * u], [b, up * v], [a, up * v]];
  return [slab(0, ring - r, 1), slab(ring + r, R, 1), ...(n % 2 ? [slab(0, R, -1)] : [slab(0, ring - r, -1), slab(ring + r, R, -1)])];
}
/** The model cut along its axis, to scale, or drawn apart: every part in its colour. */
function drawing(s: PrintSet): string {
  const f = (v: number) => v.toFixed(2), all = s.parts.flatMap((p) => p.o.map(([x, r]): Pt => [x, r + p.ring])), x0 = Math.min(...all.map((q) => q[0])), x1 = Math.max(...all.map((q) => q[0])), R = Math.max(...all.map((q) => q[1])), pad = R * 0.12;
  const outline = new Map(s.parts.map((p) => [p, opened(p)])), line = (p: Part, up: 1 | -1, mid: number, side: 1 | -1) => `<path d="M${outline.get(p)!.map(([x, r]) => `${f(x)} ${f(-up * (mid + side * r))}`).join('L')}Z" fill="${p.color}"/>`;
  const many = s.parts.find((p) => p.n > 1 && p.inside === 'closure'), path = (o: Pt[], fill: string) => `<path d="M${o.map(([x, r]) => `${f(x)} ${f(-r)}`).join('L')}Z" fill="${fill}"/>`, ways = many && many.n % 2 ? [1] : [1, -1];
  const shapes = s.parts.map((p) => {
    if (p.shown) return p.shown.flatMap((o) => [1, -1].map((up) => path(o.map(([x, r]): Pt => [x, up * r]), p.color))).join('');
    if (p.n > 1) return ([1, -1] as const).flatMap((side) => (p.n % 2 ? [line(p, 1, p.ring, side)] : [line(p, 1, p.ring, side), line(p, -1, p.ring, side)])).join('');
    const plate = many && pierced(p, many.ring, many.n), house = plate && p.key === 'closure' ? p.own[1] : null; // the closure of several nozzles has a plate, and a housing for each
    return (plate && p.key !== 'closure' ? '' : line(p, 1, 0, 1) + line(p, -1, 0, 1)) + (plate ?? []).map((o) => path(o, p.color)).join('') + (house ? ways.flatMap((up) => [1, -1].map((side) => path(house.map(([x, r]): Pt => [x, up * (many!.ring + side * r)]), p.color))).join('') : '');
  }).join('');
  return `<svg viewBox="${f(x0 - pad)} ${f(-R - pad)} ${f(x1 - x0 + 2 * pad)} ${f(2 * (R + pad))}" role="img" aria-label="The model cut along its axis, every part in its own colour"><g stroke="#17191b" stroke-width="0.7" vector-effect="non-scaling-stroke" stroke-linejoin="round">${shapes}</g></svg>`;
}
type Format = '3mf' | 'stl' | 'step';
/** The formats, with what each is for. `ends`: what the name of its file ends with. The writer of a STEP file is large and seldom asked for, so it is loaded when it is. */
const FORMATS: Record<Format, { name: string; say: string; ends: string; type: string; file(s: PrintSet, o: Printing, name: string): Promise<BlobPart> }> = {
  '3mf': { name: '3MF', say: 'For printing in colour: one file with all parts, each in its own colour.', ends: '.3mf', type: 'model/3mf', file: async (s, o, name) => (await printFile(s, o, name)) as BlobPart },
  stl: { name: 'STL', say: 'For any printer or viewer: one file for each piece, all in one zip. STL has no colour.', ends: '-stl.zip', type: 'application/zip', file: async (s, o, name) => (await stlFile(s, o, name)) as BlobPart },
  step: { name: 'STEP', say: 'For a CAD program: an assembly of solids with true round faces, each named and coloured.', ends: '.step', type: 'model/step', file: async (s, o, name) => (await import('./cad.ts')).cadFile(s, o, name) },
};

/** `design`: the motor on the bench, asked for when the window opens. */
export function makePrintBox(design: () => MotorDesign) {
  const win = makeWindow('print', '3D print or CAD file'), o = { ...PRINT }; let job = 0, set: PrintSet | null = null, format: Format = '3mf', lying: boolean | null = null; // lying: put together or side by side, once the player has chosen. Until then a CAD program gets the motor and a printer gets its plate
  const pick = (label: string, list: [string, string][], now: string, to: (v: string) => void) => h('label', { className: 'field pick' }, h('span', {}, label), h('select', { onchange: (e: Event) => { to((e.currentTarget as HTMLSelectElement).value); paint(); } }, ...list.map(([v, t]) => h('option', { value: v, selected: v === now }, t))));
  const pic = h('div', { className: 'print-pic' }), facts = h('p', { 'aria-live': 'polite' }), rows = h('tbody'), said = h('div'), save = h('button', { type: 'button', className: 'main', onclick: () => void give() });
  const name = () => design().name || 'Motor';
  const paint = () => { const mine = ++job; save.disabled = true; facts.textContent = 'Working it out …'; setTimeout(() => {
    if (mine !== job || !win.box.open) return; try { set = printSet(design(), o); } catch { set = null; } if (!set) { facts.textContent = 'This motor cannot be made into a model.'; pic.replaceChildren(); rows.replaceChildren(); return; } const s = set, n = s.parts.reduce((q, p) => q + (p.n > 1 ? p.meshes.length : 1), 0);
    pic.innerHTML = drawing(s); facts.textContent = `Scale 1:${(1 / s.scale).toFixed(1)}. ${n} parts, a case of ${s.size.toFixed(0)} mm across. The thinnest wall is ${s.thinnest.mm.toFixed(1)} mm (no. ${s.parts.findIndex((p) => p.name === s.thinnest.name) + 1}, ${s.thinnest.name.toLowerCase()})${+s.thinnest.mm.toFixed(1) < 0.8 ? ': print it larger, or with a fine nozzle or in resin' : ''}.`;
    rows.replaceChildren(...s.parts.map((p, i) => h('tr', {}, h('td', {}, String(i + 1)), h('td', {}, h('i', { className: 'chip', 'aria-hidden': 'true', style: `background:${p.color}` } as never), p.name), h('td', { className: 'n' }, p.n > 1 ? String(p.meshes.length) : '1'), h('td', {}, wayIn(p)))));
    told(); save.disabled = false;
  }, 20); };
  const told = () => { const notes = [...(set?.notes ?? []), ...(set && format === 'step' && bentPort(set) ? ['The port gets wider along the charge. Where its smooth line bends tightly, the STEP file has narrow flat faces in place of a round one.'] : [])]; said.replaceChildren(...notes.map((t) => h('p', {}, t))); said.hidden = !notes.length; };
  const give = async () => {
    if (!set) return; const f = FORMATS[format], s = set; save.disabled = true; save.textContent = 'Making the file …'; went.textContent = ''; await new Promise((r) => setTimeout(r, 30)); // the words first: a large motor takes a moment
    try { const a = h('a', { href: URL.createObjectURL(new Blob([await f.file(s, { ...o }, name())], { type: f.type })), download: `${name().replace(/[^\w-]+/g, '-')}${f.ends}` }); a.click(); tally('model'); setTimeout(() => URL.revokeObjectURL(a.href), 300_000); } catch { went.textContent = `The ${f.name} file could not be made. Try again, or take another format.`; } choose(format);
  };
  const went = h('p', { role: 'status', className: 'print-went' }), what = h('p', { className: 'print-what' }), lie = h('select', { onchange: () => { lying = o.together = lie.value === 'together'; } }, h('option', { value: 'plate' }, 'Side by side, to print'), h('option', { value: 'together' }, 'Put together, to look at'));
  const keys = (Object.keys(FORMATS) as Format[]).map((k) => h('button', { type: 'button', 'data-k': k, onclick: () => { went.textContent = ''; choose(k); if (k === 'step') void import('./cad.ts').catch(() => {}); } }, FORMATS[k].name));
  /** Take a format, and say what it is for. It stays for as long as the page is open. */
  const choose = (k: Format) => { format = k; for (const b of keys) b.setAttribute('aria-pressed', String(b.dataset.k === k)); what.textContent = FORMATS[k].say; o.together = lying ?? k === 'step'; lie.value = o.together ? 'together' : 'plate'; save.textContent = `Download ${FORMATS[k].name}`; save.disabled = !set; told(); };
  const build = () => win.body.replaceChildren(
    h('p', {}, 'A display model of the motor on the bench: every part is a solid of its own, in millimetres.'), pic, facts,
    h('div', { className: 'print-form' }, h('div', { className: 'seg', role: 'group', 'aria-label': 'Format of the file' }, ...keys), what),
    h('div', { className: 'print-set' }, pick('Longest part', LENGTHS.map((v) => [String(v), `${v} mm`]), String(o.longest), (v) => { o.longest = +v; }), pick('Shape', [['cut', 'Cut open, a sector out'], ['whole', 'Whole']], o.cut ? 'cut' : 'whole', (v) => { o.cut = v === 'cut'; }), h('label', { className: 'field pick' }, h('span', {}, 'Lying'), lie), pick('Gap between parts', GAPS.map(([v, t]) => [String(v), t]), String(o.gap), (v) => { o.gap = +v; })), h('div', { className: 'print-go' }, save, went),
    h('table', { className: 'print-parts' }, h('caption', {}, 'In the order in which they go together'), h('thead', {}, h('tr', {}, ...['No.', 'Part', 'Pieces', 'How it goes in'].map((t) => h('th', { scope: 'col' } as never, t)))), rows), said, h('p', { className: 'note' }, ABOUT));
  // ---- its two parts: the motor, and the key ring ----
  let part: 'motor' | 'ring' = 'motor', ring: { box: HTMLElement; shown(): void; hidden(): void } | null = null; const tabs = (['motor', 'ring'] as const).map((k) => h('button', { type: 'button', textContent: k === 'motor' ? 'Motor' : 'Key ring of your logo', onclick: () => turn(k) }));
  const turn = (k: 'motor' | 'ring') => {
    part = k; job++; tabs.forEach((b, i) => b.setAttribute('aria-pressed', String((i ? 'ring' : 'motor') === k))); ring?.hidden(); win.body.scrollTop = 0; if (k === 'motor') { build(); choose(format); return paint(); }
    if (ring) { win.body.replaceChildren(ring.box); return ring.shown(); } const wait = h('p', { className: 'hint', role: 'status' }, 'One moment …'); win.body.replaceChildren(wait); // it is large, and most visits do without it
    void import('./keyring.ts').then(({ makeKeyRing }) => { ring ??= makeKeyRing(); if (part === 'ring' && win.box.open) { win.body.replaceChildren(ring.box); ring.shown(); } }, () => { wait.textContent = 'This part could not be loaded. Load the page again, and open it once more.'; });
  };
  win.top.append(h('div', { className: 'seg', role: 'group', 'aria-label': 'What to print' }, ...tabs)); win.box.addEventListener('close', () => ring?.hidden());
  return { open() { win.open(); turn(part); if (part === 'motor') save.focus({ preventScroll: true }); } };
}
