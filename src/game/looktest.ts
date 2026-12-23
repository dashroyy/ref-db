// The look test: one motor in the studio and one firing at night, to judge the graphics on a real computer before the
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
import { makeStudio, studioEnvironment, turbo } from './studio.ts';
import { makeRange, AXIS } from './range.ts';
import { makeSound } from './sound.ts';
import { nozzlePath, type PartKey } from './geometry.ts';
import { burnBack } from '../lib/grain.ts';
import { LOOK_MOTOR as D, GAME_PROPELLANT, caseRi, fire, frameAt, grainOd, type Firing } from '../lib/game/motor.ts';

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;

const QUALITY = {
  low: { px: 1, samples: 0, bloom: true, ao: false, mirror: false, mirrorSize: 256, steps: 18, density: 0.4, fireShadow: false, shadow: false },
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
  const M = makeMaterials(), env = studioEnvironment(renderer), studio = makeStudio(D, M, env), range = makeRange(D, M, env), sound = makeSound();
  const cam = new THREE.PerspectiveCamera(34, 1, 0.03, 400), ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = 0.07;

  // ---- the three firings, computed once ----
  const bb = burnBack({ od: grainOd(D), length: D.grainLength, segments: 1, burningEnds: 0, port: D.port });
  const SHOTS = {
    sound: { name: 'As designed', f: fire(D, { tempC: 20 }, bb) },
    cracked: { name: 'Cracked charge', f: fire(D, { tempC: -40, cracks: { count: 6, depth: 26 } }, bb) },
    weld: { name: 'Missed weld flaw', f: fire(D, { tempC: 20, weldFlaw: 0.65 }, bb) },
  };
  type Shot = keyof typeof SHOTS;
  const ref = SHOTS.sound.f, Fref = Math.max(...ref.frames.map((q) => q.F));
  let mode: 'studio' | 'range' = 'studio', q: Q = 'high', shot: Shot = 'sound', t = -1e9, firing: Firing | null = null, speed = 1, speedTo = 1, shake = 0, clock = 0, expo = 1, replay = false, calm = reduce, muted = false, playing = false, webT = 0;

  // ---- the picture ----
  let composer!: EffectComposer, renderPass!: RenderPass, ao: GTAOPass | null = null, finish!: ShaderPass;
  const build = () => {
    const c = QUALITY[q], w = stage.clientWidth, h = stage.clientHeight, px = Math.min(devicePixelRatio || 1, c.px);
    composer?.dispose(); ao?.dispose(); ao = null;
    renderer.setPixelRatio(px); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w * px, h * px, { type: THREE.HalfFloatType, samples: c.samples })); composer.setPixelRatio(px); composer.setSize(w, h);
    const scene = mode === 'studio' ? studio.scene : range.scene; renderPass = new RenderPass(scene, cam); composer.addPass(renderPass);
    if (c.ao && mode === 'studio') { ao = new GTAOPass(scene, cam, w * px, h * px); ao.updateGtaoMaterial({ radius: 0.09, distanceExponent: 1.4, thickness: 1, scale: 1.25, samples: 16 }); composer.addPass(ao); }
    if (c.bloom) composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), mode === 'studio' ? 0.22 : 0.42, 0.65, mode === 'studio' ? 1.2 : 1.05));
    finish = new ShaderPass(FINISH); finish.uniforms.uAsp.value = w / h; composer.addPass(finish); composer.addPass(new OutputPass()); if (c.samples) composer.addPass(new SMAAPass(w * px, h * px));
    range.quality(c); studio.shadows(c.shadow);
    // compile every effect now, the hidden ones too, so that nothing stutters at ignition
    renderer.setRenderTarget(composer.renderTarget1); renderer.compile(scene, cam); renderer.setRenderTarget(null);
  };

  const VIEWS = {
    studio: { iso: [[-0.62, 0.66, 1.5], [0.03, -0.03, 0]], side: [[0.02, 0.3, 2.05], [0.02, -0.02, 0]], nozzle: [[0.95, 0.42, 0.78], [0.44, -0.01, 0]] },
    range: { wide: [[-0.5, 1.5, 5.6], [1.55, 1.42, 0]], close: [[-0.35, 1.6, 2.3], [0.72, 1.24, 0]], down: [[8.2, 0.95, 4.0], [0.3, 1.5, 0]] },
  } as const;
  const look = (v: readonly (readonly number[])[]) => { const narrow = Math.max(1, 1.25 / cam.aspect), to = new THREE.Vector3(...(v[1] as [number, number, number])); cam.position.set(...(v[0] as [number, number, number])).sub(to).multiplyScalar(narrow).add(to); ctl.target.copy(to); ctl.update(); };
  const go = (m: typeof mode) => {
    mode = m; document.body.dataset.mode = m; for (const b of document.querySelectorAll<HTMLButtonElement>('[data-go]')) b.setAttribute('aria-pressed', String(b.dataset.go === m));
    ctl.minDistance = m === 'studio' ? 0.45 : 1; ctl.maxDistance = m === 'studio' ? 5 : 26; ctl.maxPolarAngle = m === 'studio' ? Math.PI * 0.62 : Math.PI * 0.492;
    build(); look(m === 'studio' ? VIEWS.studio.iso : VIEWS.range.wide); chart();
  };

  // ---- panels ----
  const { exitX, throatX } = nozzlePath(D), mm = (v: number, d = 1) => `${v.toFixed(d)} mm`, web = bb.web;
  const PARTS: Record<PartKey, { name: string; page: string; rows: [string, string][] }> = {
    case: { name: 'Case', page: 'motor/case-sizing', rows: [['Outside diameter', mm(D.caseOd)], ['Wall', mm(D.wall)], ['Material', 'D6AC steel'], ['Ultimate strength', `${D.uts} MPa`], ['Joint efficiency', String(D.jointEff)], ['Burst pressure', `${ref.burstPressure.toFixed(1)} MPa`], ['Hoop stress at peak', `${Math.max(...ref.frames.map((f) => f.hoop)).toFixed(0)} MPa`]] },
    insulation: { name: 'Insulation', page: 'motor/insulation', rows: [['On the cylinder', mm(D.insulation)], ['Material', 'EPDM rubber'], ['Bore', mm(grainOd(D))]] },
    charge: { name: 'Charge', page: 'motor/propellant-grain', rows: [['Port', '6-point star'], ['Tip / valley', '120 / 60 mm'], ['Length', mm(D.grainLength, 0)], ['Web', mm(web)], ['Mass', `${ref.propMass.toFixed(1)} kg`], ['Burning area, max ÷ min', ref.areaRatio.toFixed(2)], ['Propellant', `${GAME_PROPELLANT.name} (invented)`]] },
    throat: { name: 'Nozzle throat', page: 'motor/nozzle', rows: [['Throat diameter', mm(D.throatD)], ['Insert', 'Graphite'], ['Position', mm(throatX, 0)]] },
    cone: { name: 'Exit cone', page: 'motor/nozzle', rows: [['Exit diameter', mm(D.exitD)], ['Area ratio', ((D.exitD / D.throatD) ** 2).toFixed(1)], ['Half-angle', `${D.coneDeg}°`], ['Exit Mach number', ''], ['Exit plane', mm(exitX, 0)]] },
    closure: { name: 'Aft closure', page: 'motor/closures', rows: [['Type', 'Bolted flange'], ['Material', 'Aluminium alloy'], ['Seal diameter', mm(2 * caseRi(D))]] },
    seal: { name: 'O-ring', page: 'seals/o-ring-design', rows: [['Section', mm(3.9)], ['Gland', 'Piston groove'], ['Status', 'Drawn only, not yet checked']] },
    bolts: { name: 'Closure bolts', page: 'joints/bolted-joints', rows: [['Number', '24'], ['Size', 'M8'], ['Status', 'Drawn only, not yet checked']] },
    plug: { name: 'Front plug', page: 'motor/closures', rows: [['Bolts', '8'], ['Load path', 'Pushes on the load cell']] },
  };
  const site = document.body.dataset.site ?? '/';
  const select = (k: PartKey | null) => {
    studio.select(k); for (const b of document.querySelectorAll<HTMLButtonElement>('#tree button')) b.setAttribute('aria-pressed', String(b.dataset.part === k));
    const p = PARTS[k ?? 'case'], box = $('props'); box.replaceChildren();
    const h = document.createElement('h2'); h.textContent = p.name; const dl = document.createElement('dl');
    for (const [a, b] of p.rows) { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b || studio.machMax.toFixed(2); dl.append(dt, dd); }
    const a = document.createElement('a'); a.href = `${site}${p.page}/`; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Open the topic page'; box.append(h, dl, a);
  };
  $('tree').append(...(Object.keys(PARTS) as PartKey[]).map((k) => { const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.dataset.part = k; b.textContent = PARTS[k].name; b.onclick = () => select(studio.selected === k ? null : k); li.append(b); return li; }));
  const ray = new THREE.Raycaster(); let down = [0, 0];
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (mode !== 'studio' || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam);
    const hit = ray.intersectObject(studio.pickable(), true)[0]; select((hit?.object.userData.part as PartKey) ?? null);
  });

  // ---- the chart: pressure, drawn as the motor burns ----
  const svg = $<SVGSVGElement>('chart'), NS = 'http://www.w3.org/2000/svg';
  let cursor: SVGLineElement, live: SVGPathElement, dot: SVGCircleElement, sx = (v: number) => v, sy = (v: number) => v;
  const chart = () => {
    const W = svg.clientWidth || 600, H = svg.clientHeight || 120, cur = mode === 'range' ? SHOTS[shot].f : ref, tMax = 10, pMax = 18;
    const l = 34, r = 12, top = 16, b = 20; sx = (v) => l + ((W - l - r) * v) / tMax; sy = (v) => H - b - ((H - top - b) * v) / pMax;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren();
    const el = (n: string, a: Record<string, string | number>, txt?: string) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); if (txt) e.textContent = txt; svg.append(e); return e; };
    for (const v of [0, 5, 10, 15]) { el('line', { x1: l, x2: W - r, y1: sy(v), y2: sy(v), class: 'grid' }); el('text', { x: l - 6, y: sy(v) + 4, 'text-anchor': 'end' }, String(v)); }
    for (let v = 0; v <= tMax; v += 2) el('text', { x: sx(v), y: H - 5, 'text-anchor': 'middle' }, `${v} s`);
    const path = (f: Firing, upTo = Infinity) => f.frames.filter((g) => g.t <= upTo).map((g, i) => `${i ? 'L' : 'M'}${sx(g.t).toFixed(1)} ${sy(g.p).toFixed(1)}`).join('') || 'M0 0';
    el('line', { x1: l, x2: W - r, y1: sy(cur.burstPressure), y2: sy(cur.burstPressure), class: 'limit' }); el('text', { x: W - r, y: sy(cur.burstPressure) - 5, 'text-anchor': 'end', class: 'limit-t' }, mode === 'range' && shot === 'weld' ? 'Strength of the case as built' : 'Burst strength of the case');
    el('path', { d: path(ref), class: mode === 'range' ? 'ghost' : 'live' });
    live = el('path', { d: 'M0 0', class: 'live' }) as SVGPathElement; cursor = el('line', { y1: top, y2: H - b, class: 'cursor' }) as SVGLineElement; dot = el('circle', { r: 4, class: 'dot' }) as SVGCircleElement;
    const mark = (at: number) => { const f = mode === 'range' ? SHOTS[shot].f : ref, on = at >= 0 && at <= f.burnTime; for (const e of [cursor, dot]) e.style.display = on ? '' : 'none'; const g = frameAt(f, Math.min(Math.max(at, 0), f.burnTime - 1e-6)); cursor.setAttribute('x1', String(sx(at))); cursor.setAttribute('x2', String(sx(at))); dot.setAttribute('cx', String(sx(at))); dot.setAttribute('cy', String(sy(g.p))); };
    chart.tick = (at: number) => { mark(at); if (mode === 'range') { const f = SHOTS[shot].f; live.setAttribute('d', at > 0 ? path(f, at) : 'M0 0'); } };
    chart.tick(mode === 'range' ? t : webT);
  };
  chart.tick = (_: number) => {};
  const num = (id: string, v: string) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  const readout = (p: number, F: number, hoop: number) => { num('r-p', p.toFixed(1)); num('r-f', (F / 1000).toFixed(1)); num('r-h', hoop.toFixed(0)); };

  // ---- controls ----
  const press = (id: string, on: (v: boolean) => void, v = false) => { const b = $<HTMLButtonElement>(id); b.setAttribute('aria-pressed', String(v)); b.onclick = () => { const n = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(n)); on(n); }; return (n: boolean) => { b.setAttribute('aria-pressed', String(n)); on(n); }; };
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-go]')) b.onclick = () => go(b.dataset.go as typeof mode);
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-view]')) b.onclick = () => { const [m, v] = b.dataset.view!.split('.') as ['studio', 'iso']; look(VIEWS[m][v]); };
  const setSection = press('b-section', (v) => { studio.setSection(v); if (!v) { $('b-flow').setAttribute('aria-pressed', 'false'); $('legend').hidden = true; } }, true);
  const setExplode = press('b-explode', (v) => { studio.setExplode(v); if (v && $('b-flow').getAttribute('aria-pressed') === 'true') setFlow(false); });
  const setFlow = press('b-flow', (v) => { studio.setFlow(v); $('legend').hidden = !v; if (v) { studio.refreshFlow(); $('b-section').setAttribute('aria-pressed', 'true'); if ($('b-explode').getAttribute('aria-pressed') === 'true') setExplode(false); num('l-max', `Mach ${studio.machMax.toFixed(1)}`); } });
  void setSection;
  $('l-bar').style.background = `linear-gradient(90deg, ${Array.from({ length: 12 }, (_, i) => `rgb(${turbo(i / 11).map((c) => Math.round(c * 255)).join(',')})`).join(',')})`;
  const slider = $<HTMLInputElement>('burn'), setBurn = (v: number) => { webT = v; const g = frameAt(ref, Math.min(v, ref.burnTime - 1e-6)); studio.setWeb(v > 0 ? g.y : 0); readout(v > 0 ? g.p : 0, v > 0 ? g.F : 0, v > 0 ? g.hoop : 0); chart.tick(v); num('burn-t', `${v.toFixed(1)} s`); };
  slider.max = ref.burnTime.toFixed(2); slider.oninput = () => { playing = false; $('b-play').textContent = 'Play'; setBurn(+slider.value); };
  $('b-play').onclick = () => { playing = !playing; if (playing && webT >= ref.burnTime - 0.05) webT = 0; $('b-play').textContent = playing ? 'Pause' : 'Play'; };
  const verdict = (title: string, text: string, page?: [string, string]) => { const v = $('verdict'); v.replaceChildren(); v.hidden = !title; if (!title) return; const h = document.createElement('h2'), p = document.createElement('p'); h.textContent = title; p.textContent = text; v.append(h, p); if (page) { const a = document.createElement('a'); a.href = site + page[0]; a.target = '_blank'; a.rel = 'noopener'; a.textContent = page[1]; v.append(a); } };
  const launch = (again = false) => {
    sound.start(); sound.mute(muted); range.reset(); firing = SHOTS[shot].f; replay = again; verdict('', '');
    if (again && firing.burst) { t = firing.burst.t - 0.35; speed = speedTo = 0.12; look(VIEWS.range.close); range.step(0.3, t - 0.05, firing, Fref, calm); } else { t = again ? 0 : -3; speed = speedTo = again ? 0.25 : 1; }
    chart(); $<HTMLButtonElement>('b-replay').disabled = true;
  };
  $('b-fire').onclick = () => launch(); $('b-replay').onclick = () => launch(true);
  for (const r of document.querySelectorAll<HTMLInputElement>('input[name=shot]')) r.onchange = () => { shot = r.value as Shot; range.reset(); firing = null; t = -1e9; verdict('', ''); readout(0, 0, 0); num('count', ''); chart(); $<HTMLButtonElement>('b-replay').disabled = true; };
  $<HTMLSelectElement>('quality').value = q; $<HTMLSelectElement>('quality').onchange = (e) => { q = (e.target as HTMLSelectElement).value as Q; build(); acc = n = 0; };
  press('b-sound', (v) => { muted = !v; sound.mute(muted); }, true); press('b-calm', (v) => { calm = v; }, calm);
  addEventListener('keydown', (e) => { if ((e.target as HTMLElement).closest('input,select,button,a')) return; if (e.key === '1') go('studio'); if (e.key === '2') go('range'); if (e.key === ' ' && mode === 'range') { e.preventDefault(); launch(); } });

  const finishText = () => {
    const f = firing!; $<HTMLButtonElement>('b-replay').disabled = false;
    if (shot === 'sound') verdict('Firing complete', `Peak ${f.peak.toFixed(1)} MPa and ${(f.impulse / 1000).toFixed(1)} kN·s in ${f.burnTime.toFixed(1)} s. The curve followed the prediction.`, ['verify/static-firing/', 'Static firing']);
    else if (shot === 'cracked') verdict('It held, but only on margin', `Cracks in the cold charge added burning surface: the peak was ${f.peak.toFixed(1)} MPa, not the ${fire(D, { tempC: -40 }, bb).peak.toFixed(1)} MPa expected at −40 °C. The burst factor saved the case.`, ['make/grain-flaws/', 'Grain flaws']);
    else verdict('Case burst', `At ${f.burst!.t.toFixed(2)} s the pressure reached ${f.burst!.p.toFixed(1)} MPa, the strength of the wall left under a 0.65 mm weld flaw. The seam was not X-rayed or proof tested.`, ['make/ndt/', 'NDT']);
  };

  // ---- the loop ----
  let acc = 0, n = 0, fps = 0, was = performance.now(), told = false;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), off = new THREE.Vector3();
  const frame = (dt: number, draw = true) => {
    clock += dt; ctl.update();
    if (mode === 'studio') {
      if (playing) { webT += dt; if (webT >= ref.burnTime) { webT = ref.burnTime; playing = false; $('b-play').textContent = 'Play'; } slider.value = String(webT); setBurn(webT); }
      studio.step(dt); expo += (1.05 - expo) * 0.2;
    } else {
      speed += (speedTo - speed) * (1 - Math.exp(-dt * 6)); const h = dt * speed; t += h;
      const hit = range.step(h, t, firing, Fref, calm), dist = cam.position.distanceTo(range.exit);
      if (hit) { shake = calm ? 0 : 1; speed = speedTo = 0.12; sound.boom(dist); told = false; }
      if (firing?.burst && t > firing.burst.t + 0.42) speedTo = 1;
      const now = firing && t >= 0 ? frameAt(firing, t) : null, live = !!now && !range.burst; readout(live ? now!.p : 0, live ? now!.F : 0, live ? now!.hoop : 0);
      num('count', firing && t < 0 && t > -4 ? `T − ${Math.ceil(-t)}` : firing && t < firing.burnTime ? `T + ${t.toFixed(1)} s` : '');
      sound.set(range.power, dist, speed);
      const end = firing ? firing.burnTime + (firing.burst ? 1.6 : 0.8) : Infinity; if (firing && t > end && !told) { told = true; finishText(); } if (t < 0) told = false;
      if (draw) range.draw(cam); chart.tick(firing ? Math.min(t, firing.burnTime) : -1);
      shake *= Math.exp(-dt * 2.2); const k = calm ? 0 : (0.007 * range.power * Math.min(1, 5 / dist) + 0.075 * shake); off.set(Math.sin(clock * 71) + Math.sin(clock * 113), Math.sin(clock * 83) + Math.sin(clock * 127), Math.sin(clock * 97)).multiplyScalar(k * 0.5); cam.position.add(off);
      // the eye adapts: the picture darkens a little when the plume lights up
      const want = 1.35 / (1 + 0.85 * range.power + 1.8 * range.flash); expo += (want - expo) * (1 - Math.exp(-dt * 7));
      A.copy(range.exit).project(cam); B.copy(range.exit).add(off.clone().set(3.2, 0, 0)).project(cam); finish.uniforms.uA.value.set(A.x / 2 + 0.5, A.y / 2 + 0.5); finish.uniforms.uB.value.set(B.x / 2 + 0.5, B.y / 2 + 0.5);
    }
    finish.uniforms.uHaze.value = mode === 'range' && !calm && A.z < 1 && B.z < 1 ? range.power : 0; finish.uniforms.uT.value = clock % 100; finish.uniforms.uExp.value = expo;
    if (draw) composer.render(); if (mode === 'range') cam.position.sub(off);
  };
  const tick = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - was) / 1000); was = now; if (document.hidden) return;
    acc += dt; n++; if (acc >= 1) { fps = n / acc; acc = n = 0; num('fps', `${fps.toFixed(0)} fps`); }
    frame(dt);
  };
  new ResizeObserver(() => { build(); chart(); }).observe(stage);
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  $('b-copy').onclick = async () => { const text = `Look test: ${fps.toFixed(0)} fps, ${mode}, ${q}, ${canvas.width}×${canvas.height} px, ${gpu}`; try { await navigator.clipboard.writeText(text); num('b-copy', 'Copied'); } catch { num('b-copy', text); } setTimeout(() => num('b-copy', 'Copy speed report'), 4000); };
  const weak = /swiftshader|llvmpipe|basic render/i.test(gpu) || innerWidth < 800; if (weak) { q = 'low'; $<HTMLSelectElement>('quality').value = q; }
  go('studio'); select(null); setBurn(0); document.body.dataset.ready = 'yes';
  const manual = location.hash === '#still'; if (!manual) renderer.setAnimationLoop(tick);
  // For screenshots: `#still` stops the clock, and this advances it
  Object.assign(window, { lookTest: { frame, go, look, VIEWS, launch, studio, range, setBurn, setFlow, setExplode, select, set shot(v: Shot) { shot = v; chart(); }, set quality(v: Q) { q = v; build(); }, get t() { return t; }, cam } });
}

try { start(); } catch (e) { console.error(e); $('fail').hidden = false; document.body.dataset.ready = 'failed'; }
