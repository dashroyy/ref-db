// The stress and the plastic strain of the motor on the stand, live with its firing: the solid model (src/lib/game/plastic.ts) stands in the place of the metal, and its colours are those of this moment. The states are
// worked out beside the page (solidrun.ts), the graphics card mixes two of them between their moments. One scale holds for the whole firing. The firing never waits for it, and nothing of it is read by a score.
import * as THREE from 'three';
import { FULL, HALF } from './geometry.ts';
import { h } from './dom.ts';
import { NAMES, STRAIN, aboutOf, amountOf, makeKey, nameIn, placeOf, readOn, says, scaleOf, spanOf } from './feakey.ts';
import { makeFeaMesh } from './feamesh.ts';
import { phone, px } from './size.ts';
import { makeSolidRun, type Course } from './solidrun.ts';
import type { Body, Built, Shot, Top } from './soliddesk.ts';
import type { Show } from '../lib/game/plastic.ts';
import type { Firing, MotorDesign } from '../lib/game/motor.ts';
import type { Heat } from '../lib/game/heat.ts';
import type { Lost } from '../lib/game/hotwall.ts';
import { whyLost } from './whylost.ts';

/** The motor on the stand. `f`: null before it is fired. `built`: how the real motor differs from its drawing. `flaw`: a sentence, where it has a flaw or a crack that the model leaves out. */
export interface Subject { d: MotorDesign; f: Firing | null; built?: Built; /** MPa, the air outside. */ outside?: number; heat?: Heat | null; flaw?: string; /** The depth of a flaw in the wall, mm. */ deep?: number; /** How its case was lost to heat. */ hot?: Lost | null; /** The player is still to name the cause of this loss, so the card does not tell it. */ open?: boolean }
export type LiveKind = 'stress' | 'plastic';
/** Between two moments: the value of the highest, and the place that it had in the nearer one. */
const blend = (a: Top | null, b: Top | null, k: number): Top | null => (!a || !b ? null : { ...(k < 0.5 ? a : b), value: a.value + k * (b.value - a.value), T: a.T + k * (b.T - a.T) });

export function makeLiveView(stage: HTMLElement, site: string, on: { /** The model has other parts, so the stand takes others away. */ parts(hide: string[]): void; /** Something is to be drawn. */ wake(): void; /** The card has another height, so the motor is to be framed anew. */ fits(): void }) {
  const fea = makeFeaMesh(), run = makeSolidRun(() => { fresh = true; on.wake(); }); let kind: LiveKind | null = null, q: Show = 'use', sub: Subject | null = null, m: Body | null = null, course: Course | null = null, open = false, coarse = false, fresh = true, pair: [Shot | null, Shot | null] = [null, null], told = -1e9, toldAt = NaN, scaled: Shot[] | null = null, top: Top | null = null, cold = false, deep = true, built = '';

  // ---- the panel ----
  const title = h('b'), what = h('p', { className: 'what' }), key = makeKey(), pick = h('select', { 'aria-label': 'What the colours show' }), dl = h('dl'), wait = h('p', { className: 'wait', role: 'status' }), after = h('div', { className: 'seg', role: 'group', 'aria-label': 'Moment after the burn' }), more = h('p', { className: 'hint' }), about = h('details', { className: 'about' }, h('summary', {}, 'About this model'), more, h('p', { className: 'hint' }, ...readOn(site, false)));
  const seg = ([['Still hot', false], ['Cold again', true]] as const).map(([t, v]) => h('button', { type: 'button', onclick: () => { cold = v; fresh = true; on.wake(); } }, t)); after.append(...seg); const flaw = h('p', { className: 'flaw' }), past = h('p', { className: 'flaw' }), nums = h('details', { className: 'nums', open: !phone() }, h('summary', {}, 'Numbers'), dl), panel = h('div', { className: 'card-fea' }, title, what, key.head, key.root, key.signs, pick, wait, nums, after, past, flaw, about); // on a phone the numbers are folded, so that the picture keeps its room
  let tall = 0; new ResizeObserver(() => { const t = panel.offsetHeight; if (kind && t && Math.abs(t - tall) > px(24)) { tall = t; on.fits(); } }).observe(panel);
  pick.onchange = () => { q = pick.value as Show; scaled = null; fresh = true; on.wake(); }; const tag = h('div', { className: 'tag worst', hidden: true }, h('i'), h('span')), marks = h('div', { className: 'range live-marks', 'aria-hidden': 'true' }, tag); stage.insertBefore(marks, document.getElementById('legend')); // under the cards

  const wound = () => !!m?.wound, choices = (): Show[] => (kind === 'plastic' ? ['plastic'] : deep ? ['use', 'vm', 'principal', 'hoop', 'along', 'temp'] : ['use', 'temp']);
  const menu = () => { const list = choices(); if (!list.includes(q)) q = list[0]; pick.hidden = list.length < 2; pick.replaceChildren(...list.map((k) => h('option', { value: k, selected: k === q }, NAMES[k]))); };
  const mesh = () => { if (!m) return; const s = `${open} ${coarse}`; if (built === s && fea.mesh?.el === m.el) return; built = s; fea.build({ el: m.el, x: m.x, r: m.r, unit: 0.001 * m.size, region: m.region }, open ? HALF : FULL, coarse ? 5 : 2.5); pair = [null, null]; fresh = true; const has = (p: string) => m!.regions.some((r, i) => r.part === p && Array.prototype.includes.call(m!.region, i)); on.parts(['case', ...(has('closure') && !m.left ? ['closure'] : []), ...(has('nozzle') && !m.left ? ['throat', 'cone'] : []), ...(open ? ['charge', 'insulation', 'grid'] : [])]); /* in the section the charge would cover the inside of the wall */ };
  const zero = (): Float64Array => { const v = new Float64Array(m!.el.length); if (q === 'plastic') for (let i = 0; i < v.length; i++) if (m!.regions[m!.region[i >> 3]].kind !== 'metal') v[i] = NaN; if (q === 'use' && m!.mute) for (let i = 0; i < v.length; i++) if (m!.mute.regions.includes(m!.region[i >> 3])) v[i] = NaN; return v; };
  /** One scale for the whole firing. Until all of it is known, the share of the limit and the strain have theirs already; the others wait. */
  const colours = () => { if (!m) return; const s = course?.done && course.shots.length ? course.shots : null; if (scaled === s && s) return; scaled = s; const scale = scaleOf(q, s ? spanOf(s, q) : [0, 1]); fea.scale(scale); key.set(scale, q); key.name(q); key.told(q === 'plastic', q === 'plastic' ? (m.regions.some((r) => r.kind !== 'metal') ? 'cannot stretch for good' : '') : q === 'use' ? (m.mute?.why ?? '') : ''); what.textContent = says(q, wound()); };
  const known = () => !!course && !!sub?.f && !!m && course.shots.length > 0 && (course.done || q === 'use' || q === 'plastic');

  /** The two states round the time t, and how far it is between them. After the burn the last ones stay. */
  const at = (t: number): [Shot, Shot, number] | null => {
    if (!known() || t < 0) return null; /* before ignition nothing is told: the states are those of the real motor, which nobody has measured yet */ const s = course!.shots, end = s.findIndex((v) => v.when === 'cold'), last = end > 0 ? end - 1 : s.length - 1; if (cold && end > 0 && t > sub!.f!.burnTime) return [s[end], s[end], 0];
    if (t <= s[0].t) return [s[0], s[0], 0]; if (t >= s[last].t) return course!.done || s[last].when === 'after' ? [s[last], s[last], 0] : null; let a = 0, b = last; while (b - a > 1) { const c = (a + b) >> 1; if (s[c].t <= t) a = c; else b = c; } return [s[a], s[b], (t - s[a].t) / (s[b].t - s[a].t || 1)];
  };
  const row = (name: string, v: string, where = '') => [h('dt', {}, name), h('dd', {}, h('b', { className: 'n' }, v), where ? h('span', {}, where) : '')];
  const words = (t: number, now: [Shot, Shot, number] | null) => {
    const f = sub?.f ?? null, tail = course?.done ? course.shots.at(-1) : undefined, ends = tail?.when === 'burn' ? tail : null /* its last state has pressure on it: the motor burst, or the model gave up */, over = !!f && t >= f.burnTime, share = course ? Math.round(100 * course.share) : 0; title.textContent = `${kind === 'plastic' ? 'Plastic strain' : 'Stress'}${!f || t < 0 ? ', before the firing' : f.burst && t >= f.burst.t ? `, just before the burst at ${f.burst.t.toFixed(2)} s` : ends && t > ends.t + 1e-3 && !f.burst ? `, at ${ends.t.toFixed(1)} s, where the model stops` : over ? (cold ? ', cold again' : ', after the burn') : `, ${t.toFixed(1)} s`}`;
    wait.hidden = !course || course.done || !f; wait.textContent = `Working out the stress: ${share}%`; after.hidden = !(f && !f.burst && over && course?.done); seg.forEach((b, i) => b.setAttribute('aria-pressed', String(cold === !!i)));
    flaw.hidden = !sub?.flaw || !!sub.open || !(over || (f?.burst && t >= f.burst.t)); /* a hidden flaw is not given away while the motor burns */ flaw.textContent = sub?.flaw ?? ''; more.textContent = m ? ['The stand pushes back on the front end with the thrust, so the edge of the front dome bends less than on the bench at the same pressure.', ...aboutOf(m)].join(' ') : ''; about.hidden = !more.textContent; tag.hidden = !now; nums.hidden = !now; past.hidden = true; if (!now || !m) { top = null; key.now(null); return; }
    const [a, b, k] = now; top = blend(a.top[q], b.top[q], k); key.now(top?.value ?? null); const vm = blend(a.metal, b.metal, k), use = blend(a.shell, b.shell, k), ep = blend(a.top.plastic, b.top.plastic, k), own = blend(a.kept, b.kept, k), noz = blend(a.nozzle, b.nozzle, k);
    const kept = ep ? row('Highest plastic strain', amountOf('plastic', ep.value), ep.value > 1e-7 ? placeOf(ep) : 'all of the metal springs back') : [], plastic = kind === 'plastic', washers = m.mute && m.mute.regions.length < 2 ? '; the insert is not judged' : m.rough && noz && /^throat insert/.test(noz.place) ? '; a rough value' : ''; // each view has its own number first
    dl.replaceChildren(...(plastic ? kept : []), ...(vm ? row(wound() ? 'Von Mises stress in metal' : 'Highest von Mises stress', amountOf('vm', vm.value), `${placeOf(vm)}, ${amountOf('temp', vm.T)}`) : []), ...(use ? row(use.kind === 'metal' ? 'Share of yield strength' : 'Share of strength', amountOf('use', use.value), use.at !== vm?.at ? placeOf(use) : 'at the same place') : []), ...(noz ? row('Nozzle, share of strength', amountOf('use', noz.value), `${placeOf(noz)}${washers}`) : []), ...(plastic ? [] : kept));
    const near = k < 0.5 ? a : b, say = f?.burst && t >= f.burst.t ? `The last state before the case burst${near.tube > 0.5 ? ': the whole tube is at its yield strength' : ''}. Choose “Normal” under Show to see the burst itself.` : near.tube > 0.5 ? 'The whole tube has reached its yield strength. A little more pressure would stretch it a lot.' : near.begun > 0.5 && !near.large ? 'The whole tube has begun to yield, by a little.' : own && own.value >= STRAIN[0] && !near.large ? /closure/.test(own.place) ? 'A part of the aft closure has yielded, where it is hot.' : 'Only a narrow place has yielded, where the wall bends. A tough case survives that.' : (k < 0.5 ? a : b).large ? 'More than 2% in the case: the metal has changed its shape, and the model reads low from here on.' : ends && t > ends.t && !f?.burst ? 'From here the wall would stretch on by itself, and the model has no answer.' : ''; const hot = ep && ep.value >= STRAIN[0] && /^throat insert/.test(ep.place) ? `The insert has stretched for good${own && own.value >= STRAIN[0] ? ' too' : ''}: it is hot, and the parts round it hold it.${own && own.value >= STRAIN[0] ? '' : ' The case has not.'}` : ''; const lost = !!f && !!sub && (f.burst ? t >= f.burst.t : over && sub.hot?.how === 'through'), why = !lost ? '' : f!.burst && sub!.open ? 'Why it broke is still open: name the cause in the report of the batch.' : whyLost({ d: sub!.d, f: f!, built: sub!.built, flaw: sub!.deep, hot: sub!.hot }, near.tube > 0.5);
    if (/^The flaw/.test(why) && !/cracks/.test(sub!.flaw ?? '')) flaw.hidden = true; /* it is told once */ const shut = f ? course!.shots.reduce<Top | null>((w, s) => (s.when !== 'cold' && s.t <= Math.max(t, a.t) && s.shut && s.shut.value > (w?.value ?? 0) ? s.shut : w), null) : null, hotEnd = shut && shut.value > m.gone ? `The thin end of the aft closure reached ${amountOf('temp', shut.value)}. Above ${m.gone} °C ${m.metal} has no strength left, so this closure is ruined. Nothing insulates it from this cone. A phenolic cone keeps the heat out.` : ''; const told = [hotEnd, why, !why ? say : f!.burst ? 'Choose “Normal” under Show to see the burst itself.' : '' /* the title says already which moment it is */, hot].filter(Boolean); past.hidden = !told.length; past.textContent = told.join(' ');
    tag.hidden = !top || (q === 'plastic' && top.value < STRAIN[0]); if (top) (tag.lastChild as HTMLElement).replaceChildren(h('b', { className: 'n' }, amountOf(q, top.value)), ` ${placeOf(top)}`);
  };
  const v3 = new THREE.Vector3(), eye = new THREE.Vector3();
  return {
    panel, group: fea.group, get on() { return !!kind; }, get kind() { return kind; }, get course() { return course; }, get model() { return m; }, get top() { return top; },
    /** Show the stress or the strain, or nothing. */
    set(k: LiveKind | null) { if (k === kind) return; kind = k; cold = false; if (!k) { run.stop(); marks.hidden = true; course = null; sub = null; m = null; built = ''; return; } marks.hidden = false; q = k === 'plastic' ? 'plastic' : 'use'; scaled = null; menu(); fresh = true; },
    /** Another choice of quantity, for the checks. */
    show(v: Show) { q = v; menu(); scaled = null; fresh = true; },
    /** What the player sees: with the section open the far half, simpler on a weak computer, all quantities in Expert. */
    look(o: boolean, simple: boolean, expert: boolean) { if (o === open && simple === coarse && expert === deep) return; open = o; coarse = simple; if (expert !== deep) { deep = expert; menu(); scaled = null; } if (kind) mesh(); },
    /** The motor on the stand and its firing. false: there is no answer for it. */
    bring(s: Subject): boolean {
      if (!kind) return true; if (sub?.d === s.d && sub.f === s.f && course) { sub = s; /* what may be told of it can change */ return !course.none || !!course.body; } if (sub?.f !== s.f) cold = false; sub = s; course = s.f ? run.of(s.d, s.f, s.built, s.outside, s.heat) : run.body(s.d); m = null; scaled = null; pair = [null, null]; fresh = true; return true;
    },
    /** The picture and the words of the time t, s from ignition. */
    tick(t: number, clock: number) {
      if (!kind || !course) return; if (course.body !== m) { m = course.body; if (m) { menu(); mesh(); scaled = null; pair = [null, null]; fresh = true; } } if (!m) return words(t, null); if (!scaled || fresh) colours(); const now = at(t), [a, b, k] = now ?? [null, null, 0]; if (fresh || a !== pair[0] || b !== pair[1]) { pair = [a, b]; fea.paint(a ? a.v[q] : zero(), b ? b.v[q] : undefined); told = -1e9; } fea.mix(k); fresh = false;
      const tenth = Math.round(10 * t); if (Math.abs(clock - told) > 0.2 || tenth !== toldAt) { told = clock; toldAt = tenth; words(t, now); } // the card and the colours are of one moment, that of the clock over the picture
    },
    gain: fea.gain,
    /** What is under a ray, in words. */
    under(ray: THREE.Raycaster): string { if (!m || !kind) return ''; const hit = fea.under(ray); if (!hit) return ''; const r = m.regions[m.region[hit.i >> 3]]; return `${r.name[0].toUpperCase()}${r.name.slice(1)} (${r.made}): ${pair[0] ? (Number.isFinite(hit.value) ? `${nameIn(q)} ${amountOf(q, hit.value)}` : 'not judged here') : 'no numbers yet'}`; },
    mark(cam: THREE.Camera, W: number, H: number) {
      if (!kind || tag.hidden || !top) return; fea.group.updateMatrixWorld(); eye.copy(cam.position); fea.group.worldToLocal(eye); fea.spot(top.at, eye, v3); fea.group.localToWorld(v3).project(cam); const off = v3.z > 1 || Math.abs(v3.x) > 1.02 || Math.abs(v3.y) > 1.02; tag.style.display = off ? 'none' : ''; const x = (v3.x / 2 + 0.5) * W; tag.style.transform = `translate(${x.toFixed(1)}px, ${((0.5 - v3.y / 2) * H).toFixed(1)}px)`; tag.classList.toggle('left', x > Math.max(W - 300, W / 2));
    },
  };
}
