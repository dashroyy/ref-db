// The stress and the plastic strain of the motor on the stand, live with its firing: the solid model (src/lib/game/plastic.ts) stands in the place of the metal, and its colours are those of this moment. The states are
// worked out beside the page (solidrun.ts), the graphics card mixes two of them between their moments. One scale holds for the whole firing. The firing never waits for it, and nothing of it is read by a score.
import * as THREE from 'three';
import { FULL, HALF } from './geometry.ts';
import { h } from './dom.ts';
import { NAMES, STRAIN, amountOf, makeKey, placeOf, says, scaleOf, spanOf } from './feakey.ts';
import { makeFeaMesh } from './feamesh.ts';
import { phone } from './size.ts';
import { makeSolidRun, type Course } from './solidrun.ts';
import { between, field, peak, solidModel, type Peak, type Region, type Show, type SolidModel, type SolidState } from '../lib/game/plastic.ts';
import type { Firing, MotorDesign } from '../lib/game/motor.ts';

/** The motor on the stand. `f`: null before it is fired. `built`: how the real motor differs from its drawing. `flaw`: a sentence, where it has a flaw or a crack that the model leaves out. */
export interface Subject { d: MotorDesign; f: Firing | null; built?: { wall: number; strength: number }; flaw?: string }
export type LiveKind = 'stress' | 'plastic';
const isMetal = (r: Region) => r.kind === 'metal', isNozzle = (r: Region) => r.part === 'nozzle';

export function makeLiveView(stage: HTMLElement, on: { /** The model has other parts, so the stand takes others away. */ parts(hide: string[]): void; /** Something is to be drawn. */ wake(): void }) {
  const fea = makeFeaMesh(), run = makeSolidRun(() => { fresh = true; on.wake(); }); let kind: LiveKind | null = null, q: Show = 'use', sub: Subject | null = null, m: SolidModel | null = null, course: Course | null = null, open = false, coarse = false, fresh = true, pair: [SolidState | null, SolidState | null] = [null, null], told = -1e9, scaled: SolidState[] | null = null, top: Peak | null = null, cold = false, deep = true, built = '';
  const fields = new WeakMap<SolidState, Map<Show, Float64Array>>(), of = (s: SolidState) => { let k = fields.get(s); if (!k) fields.set(s, (k = new Map())); let v = k.get(q); if (!v) k.set(q, (v = field(m!, s, q))); return v; };

  // ---- the panel ----
  const title = h('b'), what = h('p', { className: 'what' }), key = makeKey(), pick = h('select', { 'aria-label': 'What the colours show' }), dl = h('dl'), wait = h('p', { className: 'wait', role: 'status' }), after = h('div', { className: 'seg', role: 'group', 'aria-label': 'Moment after the burn' }), more = h('p', { className: 'hint' }), about = h('details', { className: 'about' }, h('summary', {}, 'What the model leaves out'), more);
  const seg = ([['Just after', false], ['Cold again', true]] as const).map(([t, v]) => h('button', { type: 'button', onclick: () => { cold = v; fresh = true; on.wake(); } }, t)); after.append(...seg); const flaw = h('p', { className: 'flaw' }), nums = h('details', { className: 'nums', open: !phone() }, h('summary', {}, 'Numbers'), dl), panel = h('div', { className: 'live' }, title, what, key.root, pick, wait, nums, after, flaw, about); // on a phone the numbers are folded, so that the picture keeps its room
  pick.onchange = () => { q = pick.value as Show; scaled = null; fresh = true; on.wake(); }; const tag = h('div', { className: 'tag worst', hidden: true }, h('i'), h('span')), marks = h('div', { className: 'range live-marks', 'aria-hidden': 'true' }, tag); stage.insertBefore(marks, document.getElementById('legend')); // under the cards

  const wound = () => !!m && m.regions.some((r) => r.part === 'case' && r.kind === 'fibre'), choices = (): Show[] => (kind === 'plastic' ? ['plastic'] : deep ? ['use', 'vm', 'principal', 'hoop', 'along', 'temp'] : ['use', 'temp']);
  const menu = () => { const list = choices(); if (!list.includes(q)) q = list[0]; pick.hidden = list.length < 2; pick.replaceChildren(...list.map((k) => h('option', { value: k, selected: k === q }, NAMES[k]))); };
  const mesh = () => { if (!m) return; const s = `${open} ${coarse}`; if (built === s && fea.mesh?.el === m.mesh.el) return; built = s; fea.build({ el: m.mesh.el, x: m.mesh.x, r: m.mesh.r, unit: 0.001 * m.size, region: m.region }, open ? HALF : FULL, coarse ? 5 : 2.5); pair = [null, null]; fresh = true; const has = (p: string) => m!.regions.some((r, i) => r.part === p && m!.region.includes(i)); on.parts(['case', ...(has('closure') && !m.left ? ['closure'] : []), ...(has('nozzle') && !m.left ? ['throat', 'cone'] : []), ...(open ? ['charge', 'insulation', 'grid'] : [])]); /* in the section the charge would cover the inside of the wall */ };
  const zero = (): Float64Array => { const v = new Float64Array(m!.mesh.el.length); if (q === 'plastic') for (let i = 0; i < v.length; i++) if (m!.regions[m!.region[i >> 3]].kind !== 'metal') v[i] = NaN; return v; };
  /** One scale for the whole firing. Until all of it is known, the share of the limit and the strain have theirs already; the others wait. */
  const colours = () => { if (!m) return; const s = course?.done && course.states.length ? course.states : null; if (scaled === s && s) return; scaled = s; const scale = scaleOf(q, s ? spanOf(m, s, q) : [0, 1]); fea.scale(scale); key.set(scale, q); what.textContent = says(q, wound()); };
  const known = () => !!course && !course.none && course.states.length > 0 && (course.done || q === 'use' || q === 'plastic');

  /** The two states round the time t, and how far it is between them. After the burn the last ones stay. */
  const at = (t: number): [SolidState, SolidState, number] | null => {
    if (!known()) return null; const s = course!.states, end = s.findIndex((v) => v.when === 'cold'), last = end > 0 ? end - 1 : s.length - 1; if (cold && end > 0 && t > sub!.f!.burnTime) return [s[end], s[end], 0];
    if (t <= s[0].t) return [s[0], s[0], 0]; if (t >= s[last].t) return course!.done || s[last].when === 'after' ? [s[last], s[last], 0] : null; let a = 0, b = last; while (b - a > 1) { const c = (a + b) >> 1; if (s[c].t <= t) a = c; else b = c; } return [s[a], s[b], (t - s[a].t) / (s[b].t - s[a].t || 1)];
  };
  const row = (name: string, v: string, where = '') => [h('dt', {}, name), h('dd', {}, h('b', { className: 'n' }, v), where ? h('span', {}, where) : '')];
  const words = (t: number, now: [SolidState, SolidState, number] | null) => {
    const f = sub?.f ?? null, over = !!f && t >= f.burnTime, share = course ? Math.round(100 * course.share) : 0; title.textContent = `${kind === 'plastic' ? 'Plastic strain' : 'Stress'}${!f || t < 0 ? ', before the firing' : f.burst && t >= f.burst.t ? `, just before the burst at ${f.burst.t.toFixed(2)} s` : over ? (cold ? ', cold again' : ', after the burn') : `, ${t.toFixed(1)} s`}`;
    wait.hidden = !course || (course.done && !course.none); wait.textContent = course?.none ? 'There is no answer for this motor.' : `Working out the stress: ${share}%`; after.hidden = !(f && !f.burst && over && course?.done); seg.forEach((b, i) => b.setAttribute('aria-pressed', String(cold === !!i)));
    flaw.hidden = !sub?.flaw; flaw.textContent = sub?.flaw ?? ''; more.textContent = m ? [m.left, ...m.assumed].filter(Boolean).join(' ') : ''; about.hidden = !more.textContent; tag.hidden = !now; nums.hidden = !now; if (!now || !m) { top = null; key.now(null); if (!course) dl.replaceChildren(); return; }
    const s = now[2] ? between(...now) : now[0]; top = peak(m, s, q); key.now(top?.value ?? null); const vm = peak(m, s, 'vm', isMetal), use = peak(m, s, 'use'), ep = peak(m, s, 'plastic'), noz = peak(m, s, 'use', isNozzle), T = field(m, s, 'temp'), it = use ?? vm;
    dl.replaceChildren(...(vm ? row(wound() ? 'Highest stress in metal' : 'Highest stress now', amountOf('vm', vm.value), placeOf(vm)) : []), ...(use ? row(m.regions.find((r) => r.name === use.region)?.kind === 'metal' ? 'Share of its yield' : 'Share of its strength', amountOf('use', use.value), !vm || use.at !== vm.at ? placeOf(use) : 'at the same place') : []), ...(noz && noz.at !== use?.at ? row('Nozzle, of its strength', amountOf('use', noz.value), placeOf(noz)) : []), ...(ep ? row('Stretched for good', amountOf('plastic', ep.value), ep.value > 1e-7 ? placeOf(ep) : 'all of the metal springs back') : []), ...(it && Number.isFinite(T[it.at]) ? row('Temperature there', amountOf('temp', T[it.at])) : []));
    tag.hidden = !top || (q === 'plastic' && top.value < STRAIN[0]); if (top) (tag.lastChild as HTMLElement).replaceChildren(h('b', { className: 'n' }, amountOf(q, top.value)), ` ${placeOf(top)}`);
  };
  const v3 = new THREE.Vector3(), eye = new THREE.Vector3();
  return {
    panel, group: fea.group, get on() { return !!kind; }, get kind() { return kind; }, get course() { return course; }, get model() { return m; }, get top() { return top; },
    /** Show the stress or the strain, or nothing. */
    set(k: LiveKind | null) { if (k === kind) return; kind = k; cold = false; if (!k) { run.stop(); marks.hidden = true; course = null; built = ''; return; } marks.hidden = false; q = k === 'plastic' ? 'plastic' : 'use'; scaled = null; menu(); fresh = true; },
    /** Another choice of quantity, for the checks. */
    show(v: Show) { q = v; menu(); scaled = null; fresh = true; },
    /** What the player sees: with the section open the far half, simpler on a weak computer, all quantities in Expert. */
    look(o: boolean, simple: boolean, expert: boolean) { if (o === open && simple === coarse && expert === deep) return; open = o; coarse = simple; if (expert !== deep) { deep = expert; menu(); scaled = null; } if (kind) mesh(); },
    /** The motor on the stand and its firing. false: there is no model of it. */
    bring(s: Subject): boolean {
      if (!kind) return true; const same = sub?.d === s.d && sub.f === s.f && m; if (same && (course || !s.f)) return true; if (sub?.f !== s.f) cold = false; sub = s; const c = s.f ? run.of(s.d, s.f, s.built) : null, next = c ? c.m : solidModel(s.d); course = c; m = next; scaled = null; pair = [null, null]; fresh = true; if (!m) return false; menu(); mesh(); return true;
    },
    /** The picture and the words of the time t, s from ignition. */
    tick(t: number, clock: number) {
      if (!kind || !m) return; if (!scaled || fresh) colours(); const now = at(t), [a, b, k] = now ?? [null, null, 0]; if (fresh || a !== pair[0] || b !== pair[1]) { pair = [a, b]; fea.paint(a ? of(a) : zero(), b ? of(b) : undefined); told = -1e9; } fea.mix(k); fresh = false;
      if (Math.abs(clock - told) > 0.2) { told = clock; words(t, now); }
    },
    gain: fea.gain,
    /** What is under a ray, in words. */
    under(ray: THREE.Raycaster): string { if (!m || !kind) return ''; const hit = fea.under(ray); if (!hit) return ''; const r = m.regions[m.region[hit.i >> 3]]; return `${r.name[0].toUpperCase()}${r.name.slice(1)} (${r.made}): ${pair[0] ? (Number.isFinite(hit.value) ? `${NAMES[q].toLowerCase()} ${amountOf(q, hit.value)}` : 'it cannot stretch for good') : 'no numbers yet'}`; },
    mark(cam: THREE.Camera, W: number, H: number) {
      if (!kind || tag.hidden || !top) return; fea.group.updateMatrixWorld(); eye.copy(cam.position); fea.group.worldToLocal(eye); fea.spot(top.at, eye, v3); fea.group.localToWorld(v3).project(cam); const off = v3.z > 1 || Math.abs(v3.x) > 1.02 || Math.abs(v3.y) > 1.02; tag.style.display = off ? 'none' : ''; const x = (v3.x / 2 + 0.5) * W; tag.style.transform = `translate(${x.toFixed(1)}px, ${((0.5 - v3.y / 2) * H).toFixed(1)}px)`; tag.classList.toggle('left', x > Math.max(W - 300, W / 2));
    },
  };
}
