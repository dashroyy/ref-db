// "Plastic strain (FEA)" on the bench: the solid model (src/lib/game/plastic.ts) in a cold pressure test. The player presses the pressure up and sees where the case stretches for good first, and how that place grows.
// The picture is feamesh.ts, the colours and their words are feakey.ts. It only shows: what the motor holds is still the burst rule's.
import * as THREE from 'three';
import { closureMetal, frontMetal, sectionOf } from './geometry.ts';
import { h } from './dom.ts';
import { px } from './size.ts';
import { NAMES, STRAIN, aboutOf, amountOf, makeKey, placeOf, readOn, says, scaleOf, spanOf } from './feakey.ts';
import { makeFeaMesh } from './feamesh.ts';
import { minus, stepOf } from './stress.ts';
import { makeLine } from './solidrun.ts';
import type { Body, First, Shot, Top } from './soliddesk.ts';
import type { Show } from '../lib/game/plastic.ts';
import type { MotorDesign } from '../lib/game/motor.ts';

/** `hot`: highest pressure of the hottest firing, MPa, at hotC °C. `burst`: the pressure at which the burst rule has the first part break. */
export interface Tests { d: MotorDesign; hot: () => number; hotC: number; burst: () => number }
const GROW = [1, 3, 10, 30, 100], N = 14; // how much the movement can be drawn larger; points of the curve
type Mark = 'hot' | 'first' | 'tube' | 'burst';

/** `fits`: the panel has another height, so the motor is to be framed anew. */
export function makeStrainView(root: THREE.Group, marks: HTMLElement, site: string, fits: () => void) {
  const fea = makeFeaMesh(), group = fea.group; fea.gain(1 / 1.05); group.name = 'strain'; group.visible = false; root.add(group); // the bench is shown at an exposure of 1.05
  const grey = new THREE.Group(), greyM = new THREE.MeshStandardMaterial({ color: 0x5f6467, roughness: 0.8, metalness: 0.2 }); group.add(grey);
  let m: Body | null = null, s: Shot | null = null, tests: Tests | null = null, first: First = null, top: Top | null = null, d: MotorDesign | null = null, full: Shot | null = null /* the highest pressure of the slider, which sets the colours */, ready = false, none = false, busy = 0, asked = 0, next: (() => void) | null = null, off = false, soon = 0, tube = 0 /* MPa: the whole tube is at its yield strength */, q: Show = 'plastic', p = 0, most = 10, grow = 10, own = false, said = '', curve: [number, number][] = [], stop = Infinity;

  // ---- the panel ----
  const title = h('b'), key = makeKey(), what = h('small', { className: 'what' }), note = h('small', { id: 'l-note' }), facts = h('small', { className: 'facts' }), tag = h('div', { className: 'tag worst', hidden: true }, h('i'), h('span')); marks.append(tag);
  const sq = h('select', { 'aria-label': 'What the colours show' }), sg = h('select', { 'aria-label': 'Movement' }, ...GROW.map((v) => h('option', { value: String(v) },  `Movement ×${v}`))), lines = h('input', { type: 'checkbox', checked: true });
  const slider = h('input', { type: 'range', id: 'fea-p', min: '0', max: '1000', step: '1', 'aria-label': 'Pressure in the motor' }), out = h('output', { className: 'n' }), jump = h('div', { className: 'jumps' }), why = h('small', { className: 'why-rule', hidden: true }), rest = h('input', { type: 'checkbox' }), wait = h('p', { className: 'wait', role: 'status' }, 'Working out the strain'); rest.onchange = () => { off = rest.checked; solve(); };
  const NS = 'http://www.w3.org/2000/svg', plot = document.createElementNS(NS, 'svg'), box = h('details', { open: innerHeight > px(640) && innerWidth > px(1140) }, h('summary', {}, 'Strain against pressure'), plot); plot.setAttribute('role', 'img');
  const panel = h('div', { className: 'fea strain' }, h('div', { className: 'scale' }, title, what, key.head, key.root, key.signs, wait, note, facts), h('div', { className: 'picks' }, h('div', { className: 'press' }, h('label', { htmlFor: 'fea-p' }, 'Pressure in the motor'), out, slider, jump, why), h('div', { className: 'two' }, sq, sg), h('div', { className: 'two' }, h('label', { className: 'check', title: 'What is left in the case when the pressure is gone: the permanent strain and the residual stress' }, rest, 'Release the pressure'), h('label', { className: 'check lines' }, lines, 'Mesh lines')), h('small', { className: 'reads' }, ...readOn(site, true))), box);
  sq.onchange = () => { q = sq.value as Show; recolour(); }; sg.onchange = () => { grow = +sg.value; own = true; draw(); }; lines.onchange = () => fea.lines(lines.checked); box.ontoggle = () => plotIt(); new ResizeObserver(() => plotIt()).observe(plot);
  let tall = 0; new ResizeObserver(() => { const t = panel.offsetHeight; if (group.visible && t && Math.abs(t - tall) > px(6)) { tall = t; fits(); } }).observe(panel);
  slider.oninput = () => { p = (most * +slider.value) / 1000; tell(); solve(); };

  const wound = () => !!m?.wound, at = (k: Mark) => (k === 'hot' ? tests!.hot() : k === 'burst' ? tests!.burst() : k === 'tube' ? tube : (first?.p ?? 0)), to = (v: number) => { p = Math.min(most, Math.max(0, v)); slider.value = String((1000 * p) / most); tell(); solve(); };
  const tell = () => { out.textContent = `${p.toFixed(1)} MPa`; slider.style.setProperty('--at', `${(100 * p) / most}%`); slider.setAttribute('aria-valuetext', `${p.toFixed(1)} MPa`); };
  /** The answers of the desk. Only the newest pressure is asked for: what the slider passes while an answer is under way is left out. */
  const line = makeLine((a) => {
    if (a.say === 'body') { m = a.body; fea.build({ el: m.el, x: m.x, r: m.r, unit: 0.001 * m.size, region: m.region, skip: m.cut?.skip }, sectionOf(d!), 2.5); stand(); own = false; const list: Show[] = wound() ? ['plastic', 'use', 'hoop', 'along', 'move'] : ['plastic', 'vm', 'use', 'move']; if (!list.includes(q)) q = 'plastic'; sq.replaceChildren(...list.map((k) => h('option', { value: k, selected: k === q }, k === 'use' && !wound() ? 'Share of yield strength' : NAMES[k]))); why.hidden = !m.rule.why; why.textContent = m.rule.why ?? ''; signs(); fea.paint(new Float32Array(m.el.length).fill(NaN)); }
    else if (a.say === 'first') { first = a.first; ready = true; settle(); }
    else if (a.say === 'none') { none = true; busy = 0; words(); }
    else if (a.say === 'point') { curve.push([a.p, a.v]); if (a.stopped) stop = Math.min(stop, a.p); plotIt(); }
    else if (a.say === 'tube') { tube = a.p; marksOf(); words(); }
    else if (a.say === 'shot' && a.id === busy) { busy = 0; if (a.shot.p < a.shot.asked - 1e-6 * most) stop = Math.min(stop, a.shot.p); if (!full) { full = a.shot; recolour(); solve(); return; } s = a.shot; if (next) { const go = next; next = null; go(); } if (!own) { let far = 0; for (const v of full.U) far = Math.max(far, Math.abs(v)); grow = GROW.filter((g) => g * far < 0.05 * d!.caseOd).at(-1) ?? 1; sg.value = String(grow); } draw(); words(); }
  });
  /** The colours stay while the pressure moves: they are those of the highest pressure on the slider. */
  const signs = () => key.told(q === 'plastic', q === 'plastic' || q === 'use' ? (wound() ? (q === 'use' ? '' : 'wound fibres: cannot stretch for good') : m?.left ? '' : 'nozzle: not loaded in this test') : ''), recolour = () => { if (!m || !full) return; const scale = scaleOf(q, spanOf([full], q)); fea.scale(scale); key.set(scale, q); signs(); what.textContent = says(q, wound(), false); draw(); words(); };
  const solve = () => { if (!m || !ready || !group.visible) return; const go = () => { busy = ++asked; line.ask({ do: 'press', p: full ? p : most, off: full ? off : false, id: busy }); }; if (busy) next = go; else go(); };
  const draw = () => { if (!m || !s) return; fea.move(s.U, grow / m.size); fea.paint(s.v[q]); };
  const words = () => {
    wait.hidden = !!s && !none; wait.textContent = none ? 'There is no answer for this motor.' : 'Working out the strain'; if (!m || !s) { title.textContent = 'Plastic strain'; tag.hidden = true; return; } top = s.top[q]; const ep = s.top.plastic, some = !!ep && ep.value >= STRAIN[0], stopped = s.p < s.asked - 1e-6 * most;
    const lead = !first ? 'Nothing in this motor yields' : some ? `${amountOf('plastic', ep!.value)}, ${placeOf(ep!)}` : ep && ep.value > 1e-7 ? `Just starts to yield: ${placeOf(ep)}` : `Nothing yields up to ${first.p.toFixed(1)} MPa`; title.textContent = off ? `After ${p.toFixed(1)} MPa: ${some ? `${amountOf('plastic', ep!.value)} stays, ${placeOf(ep!)}` : 'nothing stays'}` : `${p.toFixed(1)} MPa: ${lead[0].toLowerCase()}${lead.slice(1)}`;
    const text = said || (stopped ? `The model stops at ${s.p.toFixed(1)} MPa: from there the wall stretches on without more pressure. The picture shows that moment.` : s.large ? 'More than 2% in the case: the metal has changed its shape, and the model reads low from here on.' : wound() && q === 'plastic' ? 'The wound fibres spring back until they break, so they have no plastic strain. Show “Share of strength” for them.' : off && some ? 'This is what the case keeps: a permanent strain, and a residual stress, because the metal round that place wants to spring back and cannot. Choose the stress to see it.' : s.tube > 0.5 ? 'The whole tube has reached its yield strength. This is the serious one: a little more pressure now stretches it a lot.' : s.begun > 0.5 ? `The whole tube has begun to yield, by a little.${tube ? ` It reaches its yield strength at ${tube.toFixed(1)} MPa, and that is the serious one.` : ''}` : some ? 'Only a narrow place yields, where the wall bends. A tough case survives that: it is not the burst. Release the pressure, and this much stays.' : first ? `Press the pressure up. ${first.place[0].toUpperCase()}${first.place.slice(1)} is the first to yield${first.side ? `, on the ${first.side}` : ''}.` : 'Point at the model to read it.');
    if (note.textContent !== text) note.textContent = text; key.name(q, off ? 'left after release' : '', q === 'use' && !wound() ? 'Share of yield strength' : undefined); key.now(top?.value ?? null); const e = tag.lastChild as HTMLElement; tag.hidden = !group.visible || !top || (q === 'plastic' && !some); if (top) e.replaceChildren(h('b', { className: 'n' }, amountOf(q, top.value)), ` ${placeOf(top)}`); plotIt();
  };

  const plotIt = () => {
    if (!m || !s || !box.open || !group.visible) return; const W = Math.max(240, plot.clientWidth / px(1) || 300), H = 152, X0 = 40, Y0 = 44, Y1 = 130, el = (n: string, a: Record<string, string | number>, text?: string) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); if (text) e.textContent = text; plot.append(e); return e; }; plot.replaceChildren(); plot.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const here = s.top.plastic?.value ?? 0, hi = Math.max(0.1, 105 * Math.max(...curve.map((c) => c[1]), here)), st = stepOf(0, hi, 4), all = Math.ceil(hi / st) * st, X = (v: number) => X0 + ((W - X0 - 8) * v) / most, Y = (v: number) => Y1 - ((Y1 - Y0) * 100 * v) / all, step = stepOf(0, most, 6);
    for (let v = 0; v <= all + 1e-9; v += st) { el('line', { x1: X0, x2: W - 8, y1: Y(v / 100), y2: Y(v / 100), class: 'grid' }); el('text', { x: X0 - 5, y: Y(v / 100) + 4, 'text-anchor': 'end' }, String(+v.toPrecision(2))); } for (let v = 0; v <= most && X(v) < W - 34; v += step) el('text', { x: X(v), y: H - 6, 'text-anchor': 'middle' }, minus(v, step % 1 ? 1 : 0)); el('text', { x: W - 4, y: H - 6, 'text-anchor': 'end', class: 'name' }, 'MPa'); el('text', { x: X0, y: 13, class: 'name' }, 'Highest plastic strain, %');
    const b = tests!.burst(); /* the two limits often lie close together: each has a row of its own above the plot, and its line goes up to it */
    if (tube) { el('line', { x1: X(tube), x2: X(tube), y1: 24, y2: Y1, class: 'limit tube' }); el('text', { x: (b < tube && X(tube) - X(b) < 70 ? X(b) : X(tube)) - 5, y: 33, 'text-anchor': 'end', class: 'limit-t' }, 'tube yields'); } if (b < most) { el('line', { x1: X(b), x2: X(b), y1: 5, y2: Y1, class: 'limit' }); el('text', { x: X(b) - 5, y: 15, 'text-anchor': 'end', class: 'limit-t' }, 'burst rule'); } if (curve.length) el('path', { d: curve.map(([a, v], i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), class: 'out' }); el('line', { x1: X(p), x2: X(p), y1: Y0, y2: Y1, class: 'cursor' }); el('circle', { cx: X(off ? 0 : Math.min(p, s.p)), cy: Y(here), r: 4, class: 'spot' });
    plot.setAttribute('aria-label', first ? `The highest plastic strain against the pressure. It starts at ${first.p.toFixed(1)} MPa.` : 'Nothing yields at any pressure of this plot.');
  };
  const stand = () => { for (const g of [...grey.children] as THREE.Mesh[]) { g.geometry.dispose(); grey.remove(g); } if (!m) return; for (const { g, y, z, part } of [...(m.left ? closureMetal(d!, sectionOf(d!)).map((v) => ({ ...v, part: 'closure' as const })) : []), ...(m.cut ? frontMetal(d!, sectionOf(d!), m.cut.x) : [])]) { const e = new THREE.Mesh(g, greyM); e.position.set(0, y, z); e.castShadow = true; e.userData.part = part; grey.add(e); } };

  /** What is under a ray: the part, and the values there in words. */
  const under = (ray: THREE.Raycaster) => {
    if (!m || !s) return null; const g = ray.intersectObjects(grey.children, false)[0], hit = fea.under(ray); if (g && (!hit || g.distance < hit.distance)) return g.object.userData.part === 'closure' ? { part: 'closure' as const, text: 'Closure, not in the model.' } : { part: g.object.userData.part as 'case' | 'lid' | 'lock' | 'plug', text: 'Front end: worked out by hand formulas, not in this model.' }; if (!hit) return null; const r = m.regions[m.region[hit.i >> 3]], v = (k: Show) => s!.v[k][hit.i], bits = r.kind === 'metal' ? [`${amountOf('vm', v('vm'))}, ${amountOf('use', v('use'))} of its yield`, `plastic strain ${amountOf('plastic', v('plastic'))}`] : [`${amountOf('use', v('use'))} of its strength`, 'it cannot stretch for good'];
    return { part: r.part === 'case' ? ('case' as const) : r.part === 'closure' ? ('closure' as const) : ('throat' as const), text: `${r.name[0].toUpperCase()}${r.name.slice(1)} (${r.made}): ${Number.isFinite(v('vm')) || Number.isFinite(v('use')) ? bits.join(', ') : 'not loaded in a pressure test'}.` };
  };
  /** The pressures that mean something. The first yield is in a narrow ring that bends; the tube at its yield strength is the serious one. */
  const marksOf = () => { const l = tests!; jump.replaceChildren(...([['hot', `Peak at ${l.hotC} °C`.replace('-', '−'), ''], ...(first && first.p < most ? [['first', 'First yield', '0.01% permanent strain']] : []), ...(tube ? [['tube', 'Tube yields', '0.2%, the book’s yield strength']] : []), ['burst', 'Burst rule', '']] as [Mark, string, string][]).map(([k, t, fine]) => h('button', { type: 'button', onclick: () => to(at(k)) }, h('span', {}, t), h('span', { className: 'n' }, `${at(k).toFixed(1)} MPa`), fine ? h('small', {}, fine) : ''))); };
  /** The mesh and the first yield are there: the slider, its marks and the curve. */
  const settle = () => {
    const l = tests!, hot = l.hot(); most = Math.ceil(1.12 * Math.max(l.burst(), first?.p ?? 0, hot)); marksOf();
    facts.textContent = `${(m!.el.length / 8).toLocaleString('en-GB')} elements with 8 nodes. A cold pressure test: no heat, and the nozzle parts carry nothing.${m!.cut ? ' Grey in front: the front end, which is worked out by hand formulas (Full results, Strength). The model has a dome in its place, which is left out of the picture.' : ''}${m!.left ? ` ${m!.left}` : ''}`; facts.title = aboutOf(m!).join(' '); p = p ? Math.min(most, p) : hot; slider.value = String((1000 * p) / most); tell(); solve();
    if (first) { const a = first.p; curve = [[0, 0], [a, 0]]; line.ask({ do: 'curve', ps: Array.from({ length: N }, (_, i) => a + ((most - a) * (i + 1)) / N) }); }
  };
  const v3 = new THREE.Vector3(), NOWHERE = new THREE.Vector3(0, 1, 0);
  return {
    group, panel, under, get on() { return group.visible; }, get state() { return s; }, get first() { return first; }, get stop() { return stop; }, get busy() { return !none && (!s || !!busy); }, /** Set the pressure of the test, MPa. */ press: to, get p() { return p; },
    show(v: boolean) { group.visible = v; tag.hidden = true; if (v) return this.load(tests); line.stop(); d = null; return true; },
    /** Another design. The model is made only while the view is open. */
    load(l: Tests | null): boolean {
      tests = l; if (!l || !group.visible || l.d === d) return true; const was = !!d; d = l.d; m = s = full = first = next = null; tube = 0; none = ready = false; busy = 0; stop = Infinity; curve = []; if (!was) p = 0; for (const g of [...grey.children] as THREE.Mesh[]) { g.geometry.dispose(); grey.remove(g); } clearTimeout(soon); soon = window.setTimeout(() => { if (d) line.begin({ do: 'bench', d: { ...d } }); }, was ? 150 : 0); /* while a size is dragged, only where it stops */ words(); return true;
    },
    point(ray: THREE.Raycaster | null) { const r = ray && under(ray), text = r ? r.text : ''; if (text !== said) { said = text; words(); } },
    /** Put the marker on the highest value. */
    mark(cam: THREE.Camera, W: number, H: number) { if (!group.visible || tag.hidden || !top) return; fea.spot(top.at, NOWHERE, v3); group.localToWorld(v3).project(cam); const off = v3.z > 1 || Math.abs(v3.x) > 1.02 || Math.abs(v3.y) > 1.02; tag.style.display = off ? 'none' : ''; const x = (v3.x / 2 + 0.5) * W; tag.style.transform = `translate(${x.toFixed(1)}px, ${((0.5 - v3.y / 2) * H).toFixed(1)}px)`; tag.classList.toggle('left', x > Math.max(W - 300, W / 2)); },
  };
}
