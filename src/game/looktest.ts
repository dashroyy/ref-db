// The look test: a motor to design in the studio and to fire on the range, to judge the graphics and the ideas before the
// game is built. Step 0 of docs/game-plan.md. The page is src/pages/game/index.astro.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { makeMaterials } from './materials.ts';
import { makeStudio, studioEnvironment, turbo, WEAR_X, type FlowOf } from './studio.ts';
import { SENSOR, VIEW_ID, applyView, iron, onScale, type View } from './views.ts';
import { makePanel, h } from './panel.ts';
import { makeRange } from './range.ts';
import { makeSound } from './sound.ts';
import { nozzlePath, nozzleStations, type PartKey } from './geometry.ts';
import type { BurnBack } from '../lib/grain.ts';
import { LOOK_MOTOR, GAME_PROPELLANT, caseRi, fire, frameAt, grainOd, type Firing, type FiringConditions, type MotorDesign } from '../lib/game/motor.ts';
import { CONTRACT, REFERENCE_MASS, WEIGHTS, batch, builtFor, burnBackOf, callScore, metalOf, score, type Call } from '../lib/game/contract.ts';
import { ANGLES, COOL, DEPTHS, STATIONS, gasTemp, heatOf, webToCase, type Heat } from '../lib/game/heat.ts';

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;

const QUALITY = {
  low: { px: 1, samples: 0, bloom: true, ao: false, mirror: false, mirrorSize: 256, steps: 18, density: 0.6, fireShadow: false, shadow: false },
  medium: { px: 1, samples: 4, bloom: true, ao: false, mirror: true, mirrorSize: 640, steps: 30, density: 0.7, fireShadow: false, shadow: true },
  high: { px: 1.5, samples: 4, bloom: true, ao: true, mirror: true, mirrorSize: 1024, steps: 44, density: 1, fireShadow: true, shadow: true },
  ultra: { px: 2, samples: 8, bloom: true, ao: true, mirror: true, mirrorSize: 1600, steps: 80, density: 1.3, fireShadow: true, shadow: true },
};
type Q = keyof typeof QUALITY;

// The end of the picture: heat haze round the plume, a soft vignette and a little grain
const FINISH = {
  uniforms: { tDiffuse: { value: null }, uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uHaze: { value: 0 }, uT: { value: 0 }, uAsp: { value: 1.6 }, uExp: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `uniform sampler2D tDiffuse; uniform vec2 uA, uB; uniform float uHaze, uT, uAsp, uExp; varying vec2 vUv;
    void main(){ vec2 k = vec2(uAsp, 1.0), p = vUv * k, a = uA * k, b = uB * k, ab = b - a; float s = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0), d = length(p - a - ab * s);
      float m = uHaze * exp(-d * d * 90.0) * smoothstep(0.0, 0.06, d + 0.03);
      vec2 w = vec2(sin(p.y * 95.0 + uT * 23.0) + sin(p.x * 71.0 - uT * 31.0), cos(p.x * 88.0 - uT * 27.0) + sin(p.y * 63.0 + uT * 19.0)) * 0.0011 * m;
      vec3 c = texture2D(tDiffuse, vUv + w).rgb; vec2 v = vUv - 0.5; c *= 1.0 - dot(v, v) * 0.75;
      c += (fract(sin(dot(gl_FragCoord.xy + fract(uT) * 91.7, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.006;
      gl_FragColor = vec4(max(c, 0.0) * uExp, 1.0); }`,
};

function start() {
  const canvas = $<HTMLCanvasElement>('view'), stage = $('stage'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  THREE.ColorManagement.enabled = true;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const M = makeMaterials(), env = studioEnvironment(renderer), studio = makeStudio(LOOK_MOTOR, M, env), range = makeRange(LOOK_MOTOR, M, env), sound = makeSound();
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown', weak = /swiftshader|llvmpipe|basic render/i.test(gpu) || innerWidth < 800;
  range.smoke.bake(renderer, weak ? 96 : 256);
  const cam = new THREE.PerspectiveCamera(34, 1, 0.03, 400), ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = 0.07;

  // ---- the design on the bench. Its curve is for a case that cannot burst, so that all of the burn can be studied ----
  let D: MotorDesign = LOOK_MOTOR, bb: BurnBack = burnBackOf(D), ref!: Firing, bench!: Heat, burstAt: number | null = null;
  const heatFor = (d: MotorDesign, f: Firing) => heatOf(d, f, nozzleStations(d), metalOf(d).heat);
  const solve = () => { bb = burnBackOf(D); ref = fire({ ...D, uts: 1e6 }, { tempC: 20 }, bb); const real = fire(D, { tempC: 20 }, bb); burstAt = real.burst ? real.burst.t : null; ref.burstPressure = real.burstPressure; };
  solve();

  // ---- the firings ----
  type Shot = 'sound' | 'cracked' | 'weld' | 'own';
  const bbS = bb, FIXED: Record<Exclude<Shot, 'own'>, FiringConditions> = { sound: { tempC: 20 }, cracked: { tempC: -40, cracks: { count: 6, depth: 26 } }, weld: { tempC: 20, weldFlaw: 0.65 } };
  const fixed = Object.fromEntries(Object.entries(FIXED).map(([k, c]) => [k, fire(LOOK_MOTOR, c, bbS)])) as Record<Exclude<Shot, 'own'>, Firing>;
  const Fref = Math.max(...fixed.sound.frames.map((v) => v.F));
  const val = (id: string) => +$<HTMLInputElement>(id).value;
  const order = { seed: Math.floor(Math.random() * 1e6), tempC: 0 }, roll = () => { order.seed = Math.floor(Math.random() * 1e6); order.tempC = Math.round(-30 + 80 * Math.random()); };
  roll();
  /** The conditions of the player's own firing: from the order in the contract, from the sliders in the sandbox. */
  const own = (): FiringConditions => (panel.sandbox ? { tempC: val('x-temp'), cracks: val('x-cracks') ? { count: val('x-cracks'), depth: val('x-depth') } : undefined, weldFlaw: (val('x-weld') / 100) * D.wall, wear: val('x-wear') } : { tempC: order.tempC, built: builtFor(order.seed) });
  const heats = new WeakMap<Firing, Heat | null>(), heatOfFiring = (d: MotorDesign, f: Firing) => { if (!heats.has(f)) heats.set(f, f.burnTime > 0.05 ? heatFor(d, f) : null); return heats.get(f)!; };
  const shotDesign = () => (shot === 'own' ? D : LOOK_MOTOR), shotFiring = () => (shot === 'own' ? (firing ?? ref) : fixed[shot]), predicted = () => (shot === 'own' ? ref : fixed.sound);
  let mode: 'studio' | 'range' = 'studio', q: Q = 'high', shot: Shot = 'sound', t = -1e9, firing: Firing | null = null, speed = 1, speedTo = 1, shake = 0, clock = 0, expo = 1, calm = reduce, muted = false, playing = false, webT = 0;
  let view: View = 'normal', sensors = false, wide = true, skip = false, heat: Heat | null = null, layer: 'none' | 'flow' | 'map' | 'wear' = 'none', flowOf: FlowOf = 'mach', fan: Firing[] = [], call: Call | null = null;

  // ---- the picture ----
  let composer!: EffectComposer, renderPass!: RenderPass, ao: GTAOPass | null = null, finish!: ShaderPass, sensor: ShaderPass | null = null;
  const build = () => {
    const c = QUALITY[q], w = stage.clientWidth, h = stage.clientHeight, px = Math.min(devicePixelRatio || 1, c.px);
    composer?.dispose(); ao?.dispose(); ao = null;
    renderer.setPixelRatio(px); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w * px, h * px, { type: THREE.HalfFloatType, samples: c.samples })); composer.setPixelRatio(px); composer.setSize(w, h);
    const scene = mode === 'studio' ? studio.scene : range.scene; renderPass = new RenderPass(scene, cam); composer.addPass(renderPass);
    finish = new ShaderPass(FINISH); finish.uniforms.uAsp.value = w / h; sensor = null;
    if (view !== 'normal') { sensor = new ShaderPass(SENSOR); sensor.uniforms.uMode.value = VIEW_ID[view]; sensor.uniforms.uPx.value.set(1 / (w * px), 1 / (h * px)); composer.addPass(sensor); range.quality(c); studio.shadows(c.shadow); return; }
    if (c.ao && mode === 'studio') { ao = new GTAOPass(scene, cam, w * px, h * px); ao.updateGtaoMaterial({ radius: 0.09, distanceExponent: 1.4, thickness: 1, scale: 1.25, samples: 16 }); composer.addPass(ao); }
    if (c.bloom) composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), mode === 'studio' ? 0.22 : 0.42, 0.65, mode === 'studio' ? 1.2 : 1.05));
    composer.addPass(finish); composer.addPass(new OutputPass()); if (c.samples) composer.addPass(new SMAAPass(w * px, h * px));
    range.quality(c); studio.shadows(c.shadow);
    // compile every effect now, the hidden ones too, so that nothing stutters at ignition
    renderer.setRenderTarget(composer.renderTarget1); renderer.compile(scene, cam); renderer.setRenderTarget(null);
  };

  const VIEWS = {
    studio: { iso: [[-0.62, 0.66, 1.5], [0.03, -0.03, 0]], side: [[0.02, 0.3, 2.05], [0.02, -0.02, 0]], nozzle: [[0.95, 0.42, 0.78], [0.44, -0.01, 0]] },
    range: { wide: [[-0.5, 1.5, 5.6], [1.55, 1.42, 0]], close: [[-0.35, 1.6, 2.3], [0.72, 1.24, 0]], down: [[8.2, 0.95, 4.0], [0.3, 1.5, 0]], far: [[-3.5, 2.6, 17], [5.5, 3.4, 0]] },
  } as const;
  const look = (v: readonly (readonly number[])[]) => { const narrow = Math.max(1, 1.25 / cam.aspect), to = new THREE.Vector3(...(v[1] as [number, number, number])); cam.position.set(...(v[0] as [number, number, number])).sub(to).multiplyScalar(narrow).add(to); ctl.target.copy(to); ctl.update(); };
  const go = (m: typeof mode) => {
    endLost();
    mode = m; document.body.dataset.mode = m; for (const b of document.querySelectorAll<HTMLButtonElement>('[data-go]')) b.setAttribute('aria-pressed', String(b.dataset.go === m));
    ctl.minDistance = m === 'studio' ? 0.45 : 1; ctl.maxDistance = m === 'studio' ? 5 : 26; ctl.maxPolarAngle = m === 'studio' ? Math.PI * 0.62 : Math.PI * 0.492;
    if (m === 'range') { range.setDesign(shotDesign()); firing = null; t = -1e9; fan = []; heat = null; skip = false; verdict('', ''); resetReadout(); }
    setView('normal', false); build(); look(m === 'studio' ? VIEWS.studio.iso : VIEWS.range.wide); chart(); legend();
  };

  // ---- panels ----
  const mm = (v: number, d = 1) => `${v.toFixed(d)} mm`, site = document.body.dataset.site ?? '/';
  const parts = (): Record<PartKey, { name: string; page: string; rows: [string, string][] }> => { const { exitX, throatX } = nozzlePath(D), web = bb.web; return {
    case: { name: 'Case', page: 'motor/case-sizing', rows: [['Outside diameter', mm(D.caseOd)], ['Material', metalOf(D).name], ['Ultimate strength', `${D.uts} MPa`], ['Joint efficiency', String(D.jointEff)], ['Hoop stress at peak', `${Math.max(...ref.frames.map((f) => f.hoop)).toFixed(0)} MPa`]] },
    insulation: { name: 'Insulation', page: 'motor/insulation', rows: [['Material', 'EPDM rubber'], ['Bore', mm(grainOd(D))], ['Charred, 20 °C firing', mm(bench.char)], ['Peak behind it', `${bench.bondPeak.toFixed(0)} °C`]] },
    charge: { name: 'Charge', page: 'motor/propellant-grain', rows: [['Web', mm(web)], ['Mass', `${ref.propMass.toFixed(1)} kg`], ['Burning area, max ÷ min', ref.areaRatio.toFixed(2)], ['Propellant', `${GAME_PROPELLANT.name} (invented)`]] },
    throat: { name: 'Nozzle throat', page: 'motor/nozzle', rows: [['Insert', 'Graphite'], ['After the burn', mm(ref.frames[ref.frames.length - 1].throat, 2)], ['Position', mm(throatX, 0)]] },
    cone: { name: 'Exit cone', page: 'motor/nozzle', rows: [['Area ratio', ((D.exitD / D.throatD) ** 2).toFixed(1)], ['Exit Mach number', studio.machMax.toFixed(2)], ['Exit plane', mm(exitX, 0)]] },
    closure: { name: 'Aft closure', page: 'motor/closures', rows: [['Type', 'Bolted flange'], ['Material', 'Aluminium alloy'], ['Seal diameter', mm(2 * caseRi(D))]] },
    seal: { name: 'O-ring', page: 'seals/o-ring-design', rows: [['Section', mm(3.9)], ['Gland', 'Piston groove'], ['Status', 'Drawn only, not yet checked']] },
    bolts: { name: 'Closure bolts', page: 'joints/bolted-joints', rows: [['Number', '24'], ['Size', 'M8'], ['Status', 'Drawn only, not yet checked']] },
    plug: { name: 'Front plug', page: 'motor/closures', rows: [['Bolts', '8'], ['Load path', 'Pushes on the load cell']] },
  }; };
  const select = (k: PartKey | null) => {
    studio.select(k); for (const b of document.querySelectorAll<HTMLButtonElement>('#tree button')) b.setAttribute('aria-pressed', String(b.dataset.part === k));
    const key = k ?? 'case', p = parts()[key]; panel.show(key, p.name, p.rows, p.page);
  };
  $('tree').append(...(['case', 'insulation', 'charge', 'throat', 'cone', 'closure', 'seal', 'bolts', 'plug'] as PartKey[]).map((k) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.dataset.part = k; b.textContent = { case: 'Case', insulation: 'Insulation', charge: 'Charge', throat: 'Nozzle throat', cone: 'Exit cone', closure: 'Aft closure', seal: 'O-ring', bolts: 'Closure bolts', plug: 'Front plug' }[k]; b.onclick = () => select(studio.selected === k ? null : k); li.append(b); return li; }));
  const ray = new THREE.Raycaster(); let down = [0, 0];
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (mode !== 'studio' || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam);
    const hit = ray.intersectObject(studio.pickable(), true)[0]; select((hit?.object.userData.part as PartKey) ?? null);
  });

  // ---- the chart: pressure, drawn as the motor burns ----
  const svg = $<SVGSVGElement>('chart'), NS = 'http://www.w3.org/2000/svg';
  let cursor: SVGLineElement, dot: SVGCircleElement, sx = (v: number) => v, sy = (v: number) => v;
  /** The time axis when cooling is shown: the burn takes 60% of the width, and the cooling after it is squeezed. */
  const end = () => (mode === 'range' && firing ? firing.burnTime : ref.burnTime), uOf = (v: number, e = end()) => (v <= e ? (0.6 * v) / e : 0.6 + 0.4 * Math.sqrt(Math.min(1, (v - e) / COOL))), tOf = (u: number, e = end()) => (u <= 0.6 ? (u / 0.6) * e : e + COOL * ((u - 0.6) / 0.4) ** 2);
  const nice = (v: number) => { const p = 10 ** Math.floor(Math.log10(v)); return p * [1, 2, 3, 4, 5, 10].find((q) => q * p >= v * 0.999)!; };
  const chart = () => {
    const W = svg.clientWidth || 600, H = svg.clientHeight || 120, cur = mode === 'range' ? shotFiring() : ref, pre = mode === 'range' ? predicted() : ref, l = 38, r = 12, top = 16, b = 20;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren();
    const el = (n: string, a: Record<string, string | number>, txt?: string) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); if (txt) e.textContent = txt; svg.append(e); return e; };
    const hot = sensors ? (mode === 'studio' ? bench : heat) : null; $('chart-t').textContent = sensors ? 'Temperature, °C. The cooling after the burn is squeezed.' : 'Chamber pressure, MPa';
    cursor = el('line', { y1: top, y2: H - b, class: 'cursor' }) as SVGLineElement; dot = el('circle', { r: 4, class: 'dot' }) as SVGCircleElement; const hide = (v: boolean) => { cursor.style.display = v ? 'none' : ''; };
    if (sensors) {
      const e = hot ? hot.end : end(); sx = (v) => l + (W - l - r) * uOf(v, e); sy = (v) => H - b - (H - top - b) * Math.max(0, (onScale(v, true) - onScale(10, true)) / (1 - onScale(10, true)));
      for (const v of [20, 100, 300, 1000, 3000]) { el('line', { x1: l, x2: W - r, y1: sy(v), y2: sy(v), class: 'grid' }); el('text', { x: l - 6, y: sy(v) + 4, 'text-anchor': 'end' }, String(v)); }
      for (const v of [0, 0.5, 1]) el('text', { x: sx(e * v), y: H - 5, 'text-anchor': 'middle' }, `${(e * v).toFixed(1)} s`); for (const v of [30, 100, 300]) el('text', { x: Math.min(W - r - 14, sx(e + v)), y: H - 5, 'text-anchor': 'middle' }, `+${v} s`);
      const lines = probes.map((p) => el('path', { d: 'M0 0', class: `t ${p.key}` })), pts: number[] = Array.from({ length: 90 }, (_, i) => tOf(i / 89, e));
      const rows = hot ? pts.map((v) => { const c = hot.caseAt(v), n = hot.nozzleAt(v); return probes.map((p) => p.read(c, n)); }) : [];
      chart.tick = (at) => { hide(at < 0 || !hot); cursor.setAttribute('x1', String(sx(Math.max(0, at)))); cursor.setAttribute('x2', String(sx(Math.max(0, at)))); dot.style.display = 'none'; lines.forEach((q, j) => q.setAttribute('d', rows.map((w, i) => (mode === 'studio' || pts[i] <= at ? `${i ? 'L' : 'M'}${sx(pts[i]).toFixed(1)} ${sy(w[j]).toFixed(1)}` : '')).join('') || 'M0 0')); };
      chart.tick(mode === 'range' ? t : webT); return;
    }
    const tMax = nice(Math.max(pre.burnTime, cur.burnTime, ...fan.map((f) => f.burnTime)) / 5) * 5, peak = Math.max(pre.peak, cur.peak, ...fan.map((f) => f.peak)), pMax = Math.max(peak * 1.12, Math.min(cur.burstPressure * 1.12, peak * 2.4));
    sx = (v) => l + ((W - l - r) * v) / tMax; sy = (v) => H - b - ((H - top - b) * v) / pMax;
    for (let v = 0; v <= pMax; v += nice(pMax / 4)) { el('line', { x1: l, x2: W - r, y1: sy(v), y2: sy(v), class: 'grid' }); el('text', { x: l - 6, y: sy(v) + 4, 'text-anchor': 'end' }, String(+v.toFixed(2))); }
    for (let i = 0; i <= 5; i++) el('text', { x: sx((tMax * i) / 5), y: H - 5, 'text-anchor': 'middle' }, `${+((tMax * i) / 5).toFixed(1)} s`);
    const path = (f: Firing, upTo = Infinity) => f.frames.filter((g) => g.t <= upTo).map((g, i) => `${i ? 'L' : 'M'}${sx(g.t).toFixed(1)} ${sy(g.p).toFixed(1)}`).join('') || 'M0 0';
    const over = cur.burstPressure > pMax, yb = over ? top : sy(cur.burstPressure); if (!over) el('line', { x1: l, x2: W - r, y1: yb, y2: yb, class: 'limit' });
    el('text', { x: W - r, y: Math.max(11, yb - 5), 'text-anchor': 'end', class: 'limit-t' }, `${mode === 'range' && shot === 'weld' ? 'Strength of the case as built' : 'Burst strength of the case'}${over ? ` ${cur.burstPressure.toFixed(0)} MPa, above this chart` : mode === 'studio' && burstAt !== null ? `: it would burst at ${burstAt.toFixed(1)} s` : ''}`);
    for (const f of fan) el('path', { d: path(f), class: f.burst ? 'fan bad' : 'fan' });
    el('path', { d: path(pre), class: mode === 'range' ? 'ghost' : 'live' }); const live = el('path', { d: 'M0 0', class: 'live' }); svg.append(cursor, dot);
    chart.tick = (at) => { const f = mode === 'range' ? shotFiring() : ref, on = at >= 0 && at <= f.burnTime && !fan.length; for (const e of [cursor, dot]) e.style.display = on ? '' : 'none'; const g = frameAt(f, Math.min(Math.max(at, 0), Math.max(0, f.burnTime - 1e-6))); cursor.setAttribute('x1', String(sx(at))); cursor.setAttribute('x2', String(sx(at))); dot.setAttribute('cx', String(sx(at))); dot.setAttribute('cy', String(sy(g.p))); if (mode === 'range') live.setAttribute('d', at > 0 && firing && !fan.length ? path(f, at) : 'M0 0'); };
    chart.tick(mode === 'range' ? t : webT);
  };
  chart.tick = (_: number): void => {};
  const num = (id: string, v: string) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  const readout = (p: number, F: number, hoop: number) => { num('r-p', p.toFixed(1)); num('r-f', (F / 1000).toFixed(1)); num('r-h', hoop.toFixed(0)); }, resetReadout = () => { readout(0, 0, 0); num('count', ''); };

  // ---- controls ----
  const press = (id: string, on: (v: boolean) => void, v = false) => { const b = $<HTMLButtonElement>(id); b.setAttribute('aria-pressed', String(v)); b.onclick = () => { const n = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(n)); on(n); }; return (n: boolean) => { b.setAttribute('aria-pressed', String(n)); on(n); }; };
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-go]')) b.onclick = () => go(b.dataset.go as typeof mode);
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-view]')) b.onclick = () => { const [m, v] = b.dataset.view!.split('.') as ['studio', 'iso']; look(VIEWS[m][v]); };
  // one layer at a time on the cutaway, and one camera at a time
  const setLayer = (v: typeof layer) => { layer = v; if (v !== 'none') { setSection(true); if (view !== 'normal') setView('normal'); if (v !== 'wear' && $('b-explode').getAttribute('aria-pressed') === 'true') setExplode(false); } studio.setFlow(v === 'flow'); studio.setBurnMap(v === 'map'); studio.setWear(v === 'wear'); if (v === 'flow') studio.refreshFlow(); for (const [k, id] of [['flow', 'b-flow'], ['map', 'b-map'], ['wear', 'b-wear']]) $(id).setAttribute('aria-pressed', String(v === k)); legend(); setBurn(webT); };
  for (const [k, id] of [['flow', 'b-flow'], ['map', 'b-map'], ['wear', 'b-wear']] as const) $<HTMLButtonElement>(id).onclick = () => { const on = layer === k; setLayer(on ? 'none' : k); if (!on && k === 'wear') look(VIEWS.studio.nozzle); };
  const setSection = press('b-section', (v) => { studio.setSection(v); if (!v && layer !== 'none') setLayer('none'); if (v && view === 'lamp') setView('normal'); }, true);
  const setExplode = press('b-explode', (v) => { studio.setExplode(v); if (v && layer !== 'none') setLayer('none'); });
  const setView = (v: View, rebuild = true) => {
    if (v !== view) { applyView(studio.scene, 'normal', studio.field, { ground: 20, lamp: 20 }); applyView(range.scene, 'normal', range.field, { ground: 14, lamp: 20 }); view = v; dev = 0; if (v !== 'normal' && layer !== 'none') setLayer('none'); if (v === 'lamp') setSection(false); if (rebuild) build(); }
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-cam]')) b.setAttribute('aria-pressed', String(b.dataset.cam === v)); legend();
  };
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-cam]')) b.onclick = () => setView(b.dataset.cam === view ? 'normal' : (b.dataset.cam as View));
  const toggleSensors = (v: boolean) => { sensors = v; for (const b of document.querySelectorAll('[data-sensors]')) b.setAttribute('aria-pressed', String(v)); chart(); };
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-sensors]')) b.onclick = () => toggleSensors(!sensors);
  const bar = (f: (x: number) => number[]) => `linear-gradient(90deg, ${Array.from({ length: 16 }, (_, i) => `rgb(${f(i / 15).map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255)).join(',')})`).join(',')})`;
  const legend = () => {
    const box = $('legend'); box.hidden = true; const put = (title: string, scale: ((x: number) => number[]) | null, ends: string[], note: string, ...more: Node[]) => { box.hidden = false; box.replaceChildren(h('b', {}, title), ...(scale ? [Object.assign(h('div', { className: 'bar' }), {}), h('div', { className: 'ends' }, ...ends.map((e) => h('span', {}, e)))] : []), h('small', { id: 'l-note' }, note), ...more); if (scale) (box.querySelector('.bar') as HTMLElement).style.background = bar(scale); };
    if (view === 'ir') put('Infrared camera', iron, wide ? ['−20', '100', '700', '3000 °C'] : ['10', '80', '150 °C'], mode === 'studio' ? 'Case, insulation and nozzle are calculated. Move the time to see the heat soak through after the burn.' : 'Case and nozzle are calculated. The exhaust and the ground are drawn.', h('button', { type: 'button', textContent: wide ? 'Narrow the scale to the case' : 'Full scale', onclick: () => { wide = !wide; legend(); } }));
    else if (view === 'uv') put('Ultraviolet camera', (x) => [x * x * 0.8 + 0.1 * x, x * x * 0.7, x], ['Dark', 'Bright'], 'Drawn. The flame is bright in UV, and cool smoke does not hide it here.');
    else if (view === 'lamp') put('UV lamp and penetrant', null, [], 'The case with the missed weld flaw. Dye bleeds out and glows green. It only finds flaws that are open to the surface.', h('a', { href: `${site}make/ndt/`, target: '_blank', rel: 'noopener' }, 'NDT'));
    else if (mode === 'studio' && layer === 'flow') { const s = h('select', { 'aria-label': 'Flow quantity' }, ...([['mach', 'Mach number'], ['temp', 'Gas temperature'], ['press', 'Pressure ÷ chamber']] as const).map(([v, n]) => h('option', { value: v, selected: v === flowOf }, n))); s.onchange = () => { flowOf = s.value as FlowOf; studio.setFlowOf(flowOf); legend(); }; const m = studio.machMax; put('Flow, 1D solution drawn in 3D', turbo, flowOf === 'mach' ? ['0', `Mach ${m.toFixed(1)}`] : flowOf === 'temp' ? [`${gasTemp(m).toFixed(0)}`, `${gasTemp(0).toFixed(0)} °C`] : ['0', '1'], flowOf === 'mach' ? 'Square-root scale' : 'Linear scale', s); }
    else if (mode === 'studio' && layer === 'map') put('When the flame arrives', (x) => turbo(0.06 + 0.88 * x), ['0 s', `${ref.burnTime.toFixed(1)} s`], 'One band is 0.5 s. Wide bands burn fast.');
    else if (mode === 'studio' && layer === 'wear') put(`Throat wear, drawn ×${WEAR_X}`, null, [], '');
    wearText();
  };
  const wearText = () => { if (layer !== 'wear' || mode !== 'studio') return; const g = frameAt(ref, Math.min(webT, ref.burnTime - 1e-6)), k = g.throat / D.throatD, full = ref.frames[ref.frames.length - 1].throat; num('l-note', `Throat ${D.throatD.toFixed(1)} → ${(webT > 0 ? g.throat : D.throatD).toFixed(2)} mm, area +${((webT > 0 ? k * k - 1 : 0) * 100).toFixed(1)}%. At the end ${full.toFixed(2)} mm, which takes ${((1 - (D.throatD / full) ** (2 / (1 - (D.burn?.n ?? GAME_PROPELLANT.n)))) * 100).toFixed(0)}% off the pressure. Red is lost, the line is as drawn.`); };

  // ---- sensors: places on the motor where the computed temperature is read ----
  interface Probe { key: string; name: string; x: number; r: number; th: number; read(c: Float32Array, n: Float32Array): number }
  let probes: Probe[] = [], probesOf: MotorDesign | null = null;
  const setProbes = (d: MotorDesign) => {
    if (probesOf === d) return; probesOf = d; const deg = Array.from({ length: 56 }, (_, i) => 118 + i), w = webToCase(d.port, grainOd(d) / 2, deg.map((a) => (a * Math.PI) / 180)), tip = deg[w.indexOf(Math.min(...w))], gap = d.port.kind === 'circular' ? tip + 30 : deg[w.indexOf(Math.max(...w))], { path, throatX, exitX } = nozzlePath(d), x0 = path[0][0];
    const row = (a: number) => (Math.round((a / 360) * ANGLES) % ANGLES) * DEPTHS + DEPTHS - 1, st = (x: number, deep: number) => Math.round(((x - x0) / (exitX - x0)) * (STATIONS - 1)) * DEPTHS + Math.round((deep / 60) * (DEPTHS - 1)), rad = (a: number) => (a * Math.PI) / 180, star = d.port.kind !== 'circular';
    probes = [
      { key: 't1', name: star ? 'T1 case, over a tip' : 'T1 case', x: 90, r: d.caseOd / 2, th: rad(tip), read: (c) => c[row(tip)] }, { key: 't2', name: star ? 'T2 case, between tips' : 'T2 case', x: -130, r: d.caseOd / 2, th: rad(gap), read: (c) => c[row(gap)] },
      { key: 't3', name: 'T3 throat insert, 8 mm deep', x: throatX, r: d.throatD / 2 + 8, th: rad(100), read: (_, n) => n[st(throatX, 8)] }, { key: 't4', name: 'T4 exit cone, outside', x: exitX - 14, r: d.exitD / 2 + 5, th: rad(125), read: (_, n) => n[st(exitX - 14, Math.max(3, 5.5))] },
    ];
  };
  const tags = $('tags'), tagEls = ['t1', 't2', 't3', 't4'].map((k) => { const e = h('div', { className: `tag ${k}` }, h('i'), h('span')); tags.append(e); return e; }), at3 = new THREE.Vector3();
  const drawTags = () => {
    tags.hidden = !sensors; if (!sensors) return; setProbes(mode === 'studio' ? D : shotDesign()); const F = mode === 'studio' ? studio : range, c = F.field.u.uCase.value.image.data as unknown as Float32Array, n = F.field.u.uNoz.value.image.data as unknown as Float32Array, W = stage.clientWidth, H = stage.clientHeight; if (mode === 'studio') studio.root.updateMatrixWorld();
    probes.forEach((p, i) => { at3.set(p.x / 1000, (p.r / 1000) * Math.cos(p.th), (p.r / 1000) * Math.sin(p.th)); F.toWorld(at3).project(cam); const e = tagEls[i], off = at3.z > 1 || Math.abs(at3.x) > 1.05 || (mode === 'range' && range.burst); e.style.display = off ? 'none' : ''; if (off) return; const x = (at3.x / 2 + 0.5) * W, y = (0.5 - at3.y / 2) * H; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; e.classList.toggle('left', x > W - (p.key === 't3' ? 270 : 215)); const s = `${p.name} `, v = `${p.read(c, n).toFixed(0)} °C`; const q = e.lastChild as HTMLElement; if (q.textContent !== s + v) q.replaceChildren(s, h('b', { className: 'n' }, v)); });
  };

  const slider = $<HTMLInputElement>('burn'), setBurn = (v: number) => { webT = v; const e = ref.burnTime, on = v > 0 && v < e, g = frameAt(ref, Math.min(v, e - 1e-6)); studio.setWeb(v > 0 ? g.y + (v >= e ? 1 : 0) : 0, on ? 1 : 0); studio.setNow(v); studio.field.set(bench, v); studio.wear(v > 0 ? (g.throat - D.throatD) / 2 : 0); panel.at(Math.min(v, e)); readout(on ? g.p : 0, on ? g.F : 0, on ? g.hoop : 0); chart.tick(v); wearText(); num('burn-t', v <= e ? `${v.toFixed(1)} s` : `+${(v - e).toFixed(0)} s`); if (document.activeElement !== slider || playing) slider.value = String(uOf(v, e) * 100); };
  slider.oninput = () => { playing = false; $('b-play').textContent = 'Play'; setBurn(tOf(+slider.value / 100, ref.burnTime)); };
  $('b-play').onclick = () => { playing = !playing; if (playing && webT >= ref.burnTime + COOL - 1) webT = 0; $('b-play').textContent = playing ? 'Pause' : 'Play'; };
  // ---- the failure screen: a big title over a grey picture, then the card with the reason ----
  let lostIn = 0, lostFor = 0, lostText: string[] = [], after: (() => void) | null = null;
  /** A dry last line. Each list is used in turn, so that it does not repeat at once. */
  const QUIPS = {
    ignition: ['The igniter did its job. The case took it personally.', 'Shortest firing of the day. Shortest possible, in fact.', 'The countdown lasted longer than the motor.'],
    burst: ['The nozzle has been reassigned to down range.', 'The stand has asked for a transfer.', 'One motor went in. Several came out.', 'Good data, right up to the point where it was not.', 'Please return all parts of the case to the design office.'],
    contract: ['They sent the drawings back with a sad face on them.', 'They have stopped answering the phone.', 'They would like their diameter back.'],
  }, turn = { ignition: 0, burst: 0, contract: 0 };
  const quip = (k: keyof typeof QUIPS) => QUIPS[k][turn[k]++ % QUIPS[k].length];
  const showLost = (on: boolean) => { stage.classList.toggle('lost', on); stage.classList.toggle('calm', calm); const e = $('lost'); e.replaceChildren(); e.hidden = !on; if (on) { e.append(h('b', {}, lostText[0]), h('span', {}, lostText[1]), h('em', {}, lostText[2])); sound.fall(); } };
  const endLost = () => { lostIn = lostFor = 0; after = null; if (!$('lost').hidden) showLost(false); };
  /** Show the title after `wait` s. With `then`, it closes itself after 3.4 s; without it, the next card closes it. */
  const lose = (title: string, why: string, kind: keyof typeof QUIPS, wait: number, then: (() => void) | null = null) => { lostText = [title, why, quip(kind)]; lostIn = wait; lostFor = then ? 3.4 : 0; after = then; if (!wait) showLost(true); };
  const stepLost = (dt: number) => { if (lostIn > 0) { lostIn -= dt; if (lostIn <= 0) showLost(true); } else if (lostFor > 0) { lostFor -= dt; if (lostFor <= 0) { const f = after; endLost(); f?.(); } } };
  const redesign = (text: string) => h('button', { type: 'button', className: 'wide', textContent: text, onclick: () => go('studio') });
  const verdict = (title: string, text: string | Node, ...more: Node[]) => { endLost(); const v = $('verdict'); v.replaceChildren(); v.hidden = !title; if (title) v.append(h('h2', {}, title), typeof text === 'string' ? h('p', {}, text) : text, ...more); };
  const pageLink = (p: string, text: string) => h('a', { href: `${site}${p}/`, target: '_blank', rel: 'noopener' }, text);
  let again_ = false;
  const launch = (again = false) => {
    again_ = again; sound.start(); sound.mute(muted); range.reset(); fan = []; skip = false; if (!again || !firing) firing = shot === 'own' ? fire(D, own(), bb) : fixed[shot]; verdict('', ''); $('b-skip').hidden = true;
    if (!again && shot === 'own' && !panel.sandbox) call = { peak: val('c-peak'), time: val('c-time'), impulse: val('c-imp') };
    heat = heatOfFiring(shotDesign(), firing); setProbes(shotDesign());
    if (again && firing.burst) { t = firing.burst.t - 0.35; speed = speedTo = 0.12; look(VIEWS.range.close); range.step(0.3, t - 0.05, firing, Fref, calm, heat); } else { t = again ? 0 : -3; speed = speedTo = again ? 0.25 : 1; }
    chart(); $<HTMLButtonElement>('b-replay').disabled = true;
  };
  $('b-fire').onclick = () => launch(); $('b-replay').onclick = () => launch(true);
  const clear = () => { firing = null; heat = null; fan = []; skip = false; t = -1e9; range.setDesign(shotDesign()); verdict('', ''); resetReadout(); chart(); $<HTMLButtonElement>('b-replay').disabled = true; $('b-skip').hidden = true; };
  const setShot = (v: Shot) => { shot = v; $<HTMLInputElement>(`s-${v}`).checked = true; $('own').hidden = v !== 'own'; clear(); };
  for (const r of document.querySelectorAll<HTMLInputElement>('input[name=shot]')) r.onchange = () => setShot(r.value as Shot);
  $('b-skip').onclick = () => { skip = true; $('b-skip').hidden = true; verdict('', ''); if (view !== 'ir') setView('ir'); wide = false; legend(); look(VIEWS.range.close); if (!sensors) toggleSensors(true); };
  const showVal = (id: string, f: (v: number) => string) => { const e = $<HTMLInputElement>(id), out = $(`${id}-o`), go = () => { out.textContent = f(+e.value); }; e.addEventListener('input', go); go(); return go; };
  const world = () => range.setWorld({ hour: +$<HTMLSelectElement>('w-hour').value, wind: val('w-wind'), smoke: val('w-smoke') });
  showVal('w-wind', (v) => `${v} m/s`); showVal('w-smoke', (v) => `${Math.round(v * 100)}%`); showVal('x-temp', (v) => `${v} °C`.replace('-', '−')); showVal('x-cracks', (v) => (v ? String(v) : 'None')); showVal('x-depth', (v) => `${v} mm`); const weldText = showVal('x-weld', (v) => (v ? `${((v / 100) * D.wall).toFixed(2)} mm` : 'None')); showVal('x-wear', (v) => `${v.toFixed(2)} mm/s`);
  for (const id of ['w-hour', 'w-wind', 'w-smoke']) $(id).addEventListener('input', world); for (const id of ['x-temp', 'x-cracks', 'x-depth', 'x-weld', 'x-wear']) $(id).addEventListener('change', () => { if (firing) clear(); });
  $('b-range').onclick = () => { go('range'); setShot('own'); };
  $<HTMLSelectElement>('quality').value = q; $<HTMLSelectElement>('quality').onchange = (e) => { q = (e.target as HTMLSelectElement).value as Q; build(); acc = n = 0; };
  press('b-sound', (v) => { muted = !v; sound.mute(muted); }, true); press('b-calm', (v) => { calm = v; }, calm);
  addEventListener('keydown', (e) => { if ((e.target as HTMLElement).closest('input,select,button,a')) return; if (e.key === '1') go('studio'); if (e.key === '2') go('range'); if (e.key === ' ' && mode === 'range') { e.preventDefault(); launch(); } });

  const finishText = () => {
    const f = firing!; $<HTMLButtonElement>('b-replay').disabled = false; $('b-skip').hidden = !!f.burst || !heat;
    if (shot === 'own') return ownText(f);
    if (shot === 'sound') verdict('Firing complete', `Peak ${f.peak.toFixed(1)} MPa and ${(f.impulse / 1000).toFixed(1)} kN·s in ${f.burnTime.toFixed(1)} s. The curve followed the prediction.`, pageLink('verify/static-firing', 'Static firing'));
    else if (shot === 'cracked') verdict('It held, but only on margin', `Cracks in the cold charge added burning surface: the peak was ${f.peak.toFixed(1)} MPa, not the ${fire(LOOK_MOTOR, { tempC: -40 }, bbS).peak.toFixed(1)} MPa expected at −40 °C. The burst factor saved the case.`, pageLink('make/grain-flaws', 'Grain flaws'));
    else verdict('Case burst', `At ${f.burst!.t.toFixed(2)} s the pressure reached ${f.burst!.p.toFixed(1)} MPa, the strength of the wall left under a 0.65 mm weld flaw. The seam was not X-rayed or proof tested.`, pageLink('make/ndt', 'NDT'));
  };
  const table = (head: string[], rows: string[][]) => h('table', {}, h('tr', {}, ...head.map((c) => h('th', {}, c))), ...rows.map((r) => h('tr', {}, ...r.map((c, i) => h('td', { className: i ? 'n' : '' }, c)))));
  const ownText = (f: Firing) => {
    const was = f.burst ? `The case burst at ${f.burst.t.toFixed(2)} s and ${f.burst.p.toFixed(1)} MPa.` : `Peak ${f.peak.toFixed(1)} MPa and ${(f.impulse / 1000).toFixed(1)} kN·s in ${f.burnTime.toFixed(1)} s.`;
    if (panel.sandbox) return verdict(f.burst ? 'Case burst' : 'Firing complete', `${was}${heat ? ` The throat wore to ${f.frames[f.frames.length - 1].throat.toFixed(2)} mm, and ${heat.char.toFixed(1)} of ${D.insulation} mm of insulation charred.` : ''}`, ...(f.burst ? [redesign('Change the design')] : []));
    const c = call!, said = (v: number, k: number) => (v > 0 ? v.toFixed(k) : '–'), pts = Math.round(callScore(c, f));
    verdict(f.burst ? 'Case burst' : 'Firing complete', table(['', 'Your call', 'Measured'], [['Peak, MPa', said(c.peak, 1), f.peak.toFixed(1)], ['Time, s', said(c.time, 1), f.burnTime.toFixed(1)], ['Impulse, kN·s', said(c.impulse, 1), (f.impulse / 1000).toFixed(1)]]), h('p', {}, `${f.burst ? `${was} ` : ''}Your call scores ${pts} of 100.`),
      h('button', { type: 'button', className: 'wide', textContent: `Fire the batch of ${CONTRACT.qty}`, onclick: () => deliver(pts) }), ...(f.burst ? [redesign('Change the design')] : []));
  };
  const deliver = (pts: number) => {
    const units = batch(D, order.seed + 1, bb), r = panel.review(), s = score(r, pts, units), good = units.filter((v) => v.ok).length, miss = r.checks.filter((q) => !q.pass).map((q) => q.label.toLowerCase());
    fan = units.map((v) => v.firing); if (sensors) toggleSensors(false); else chart(); $('b-skip').hidden = true;
    const card = () => verdict(r.pass ? `Score ${s.total} of 100` : 'Batch rejected', table(['', 'Points', 'Weight'], [[`Mass ${r.mass.total.toFixed(1)} kg, best known ${REFERENCE_MASS.toFixed(1)}`, s.mass.toFixed(0), `${WEIGHTS.mass * 100}%`], ['Your call', s.call.toFixed(0), `${WEIGHTS.call * 100}%`], [`Batch: ${good} of ${units.length} good`, s.batch.toFixed(0), `${WEIGHTS.batch * 100}%`]]),
      h('p', {}, r.pass ? 'Each motor was built a little different and fired at its own temperature. Cost and lead time are not scored yet.' : `The design misses: ${miss.join(', ')}. It scores nothing until every line is met.`), h('button', { type: 'button', className: 'wide', textContent: 'Back to the design', onclick: () => { newOrder(); go('studio'); } }));
    if (r.pass) card(); else { verdict('', ''); lose('Contract lost', `${CONTRACT.customer} rejected the batch: ${miss.length} of ${r.checks.length} lines missed`, 'contract', 0, card); }
  };
  const newOrder = () => { roll(); for (const id of ['c-peak', 'c-time', 'c-imp']) $<HTMLInputElement>(id).value = ''; num('c-temp', `${order.tempC} °C`.replace('-', '−')); };
  newOrder();

  // ---- the loop ----
  let dev = 0, acc = 0, n = 0, fps = 0, was = performance.now(), told = false;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), off = new THREE.Vector3();
  let drawn = 0;
  const frame = (dt: number, draw = true) => {
    clock += dt; ctl.update(); stepLost(dt);
    if (mode === 'studio') {
      if (playing) { const e = ref.burnTime; let v = webT < e ? webT + dt : tOf(uOf(webT, e) + dt * 0.055, e); if (v >= e + COOL) { v = e + COOL; playing = false; $('b-play').textContent = 'Play'; } setBurn(v); }
      studio.step(dt); expo += (1.05 - expo) * 0.2;
    } else {
      if (skip && firing) { speedTo = t < firing.burnTime + COOL ? 1 + 14 * Math.min(1, (t - firing.burnTime) / 12) : 0; }
      speed += (speedTo - speed) * (1 - Math.exp(-dt * 6)); const h = dt * speed; t += h;
      const hit = range.step(h, t, firing, Fref, calm, heat), dist = cam.position.distanceTo(range.exit);
      if (hit) { shake = calm ? 0 : 1; speed = speedTo = 0.12; sound.boom(dist); told = false; if (!again_) lose('Motor lost', `The case burst at ${firing!.burst!.t.toFixed(2)} s and ${firing!.burst!.p.toFixed(1)} MPa`, firing!.burst!.t < 0.05 ? 'ignition' : 'burst', 0.9); }
      if (firing?.burst && t > firing.burst.t + 0.42) speedTo = 1;
      const now = firing && t >= 0 ? frameAt(firing, t) : null, live = !!now && !range.burst; readout(live ? now!.p : 0, live ? now!.F : 0, live ? now!.hoop : 0);
      num('count', firing && t < 0 && t > -4 ? `T − ${Math.ceil(-t)}` : firing && (t < firing.burnTime || (skip && t < 1e6)) ? `T + ${t.toFixed(skip ? 0 : 1)} s` : '');
      sound.set(range.power, dist, Math.min(1, speed));
      const over = firing ? firing.burnTime + (firing.burst ? 1.6 : 0.8) : Infinity; if (firing && t > over && !told) { told = true; finishText(); } if (t < 0) told = false;
      if (draw) range.draw(cam); if (Math.abs(t - drawn) > (skip ? 0.4 : 0.03)) { drawn = t; chart.tick(firing ? (sensors ? t : Math.min(t, firing.burnTime)) : -1); }
      shake *= Math.exp(-dt * 2.2); const k = calm ? 0 : (0.007 * range.power * Math.min(1, 5 / dist) + 0.075 * shake); off.set(Math.sin(clock * 71) + Math.sin(clock * 113), Math.sin(clock * 83) + Math.sin(clock * 127), Math.sin(clock * 97)).multiplyScalar(k * 0.5); cam.position.add(off);
      // the eye adapts: the picture darkens a little when the plume lights up
      const want = range.exposure / (1 + range.adapt * (0.85 * range.power + 1.8 * range.flash)); expo += (want - expo) * (1 - Math.exp(-dt * 7));
      A.copy(range.exit).project(cam); B.copy(range.exit).add(off.clone().set(3.2, 0, 0)).project(cam); finish.uniforms.uA.value.set(A.x / 2 + 0.5, A.y / 2 + 0.5); finish.uniforms.uB.value.set(B.x / 2 + 0.5, B.y / 2 + 0.5);
    }
    finish.uniforms.uHaze.value = mode === 'range' && !calm && A.z < 1 && B.z < 1 ? range.power : 0; finish.uniforms.uT.value = clock % 100; finish.uniforms.uExp.value = expo;
    if (view !== 'normal') {
      dev = Math.min(1, dev + dt / 3); const F = mode === 'studio' ? studio : range; F.field.u.uDev.value = dev * dev * (3 - 2 * dev); applyView(F.scene, view, F.field, { ground: mode === 'studio' ? 20 : 13, lamp: 70 });
      const s = sensor!.uniforms; s.uSpan.value.set(wide ? -20 : 10, wide ? 3000 : 150); s.uLog.value = wide ? 1 : 0; s.uT.value = clock % 10;
    }
    if (draw) { composer.render(); drawTags(); } if (mode === 'range') cam.position.sub(off);
  };
  const tick = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - was) / 1000); was = now; if (document.hidden) return;
    acc += dt; n++; if (acc >= 1) { fps = n / acc; acc = n = 0; num('fps', `${fps.toFixed(0)} fps`); }
    frame(dt);
  };
  new ResizeObserver(() => { build(); chart(); }).observe(stage);
  $('b-copy').onclick = async () => { const text = `Look test: ${fps.toFixed(0)} fps, ${mode}, ${q}, ${canvas.width}×${canvas.height} px, ${gpu}`; try { await navigator.clipboard.writeText(text); num('b-copy', 'Copied'); } catch { num('b-copy', text); } setTimeout(() => num('b-copy', 'Copy speed report'), 4000); };
  if (weak) { q = 'low'; $<HTMLSelectElement>('quality').value = q; }
  // ---- the design changes: redraw what depends on it. During a drag the 3D follows a moment later ----
  let later = 0; const timeOf = (y: number) => { const f = ref.frames; let a = 0, b = f.length - 1; if (y >= f[b].y) return f[b].t; while (b - a > 1) { const m = (a + b) >> 1; if (f[m].y <= y) a = m; else b = m; } return f[a].t + ((y - f[a].y) / (f[b].y - f[a].y || 1)) * (f[b].t - f[a].t); };
  const redraw = () => {
    clearTimeout(later); later = 0; const was = view; if (was !== 'normal') applyView(studio.scene, 'normal', studio.field, { ground: 20, lamp: 20 });
    M.case.color.set({ d6ac: 0xb9c2ca, maraging: 0xa9b0b8, s4130: 0x9aa3ab, titanium: 0xa89f97, aluminium: 0xdfe5ea }[D.caseMat ?? 'd6ac'] ?? 0xb9c2ca); bench = heatFor(D, ref); studio.load(D); studio.setMap(timeOf, ref.burnTime); if (layer === 'flow') studio.setFlow(true); setBurn(Math.min(webT, ref.burnTime + COOL));
    const k = studio.selected ?? 'case', p = parts()[k]; panel.show(k, p.name, p.rows, p.page); probesOf = null; setProbes(D); weldText(); chart(); legend(); if (firing && shot === 'own') { firing = null; }
  };
  const panel = makePanel({
    site, timeOf, end: () => ref.burnTime, select: (p) => { if (studio.selected !== p) select(p); },
    mode: (v) => { $('own-contract').hidden = v; $('own-sandbox').hidden = !v; num('own-name', v ? 'Your sandbox motor' : 'Your contract motor'); },
    change: (d, dragging) => { const fresh = d !== D; D = d; if (fresh) { solve(); panel.burned(bb); chart(); } if (dragging) { if (!later) later = window.setTimeout(redraw, 160); } else redraw(); },
  });
  bench = heatFor(D, ref); panel.burned(bb); panel.start(); world();
  go('studio'); select(null); setBurn(0); document.body.dataset.ready = 'yes';
  const manual = location.hash === '#still'; if (!manual) renderer.setAnimationLoop(tick);
  // For screenshots: `#still` stops the clock, and this advances it
  Object.assign(window, { lookTest: { frame, go, look, VIEWS, launch, studio, range, setBurn, setLayer, setExplode, setView, toggleSensors, setShot, select, panel, world, set quality(v: Q) { q = v; build(); }, get t() { return t; }, cam } });
}

try { start(); } catch (e) { console.error(e); $('fail').hidden = false; document.body.dataset.ready = 'failed'; }
