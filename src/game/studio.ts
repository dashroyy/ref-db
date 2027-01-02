// The design studio: the motor in a dark room under large soft lights, with a cutaway, an exploded view, the burn-back
// a one-dimensional flow view, a map of when each part of the charge burns, and the wear of the throat.
import * as THREE from 'three';
import { buildMotor, domeOf, gasWall, nozzlePath, overall, piecesOf, sectionOf, sizeOf, spaceOf, wallAt, FULL, type Motor, type PartKey, type Pt, type Worn } from './geometry.ts';
import { chargeMesh, webField, webGrid, type ChargeMesh, type Cut } from './chargemesh.ts';
import { bandOf, sizeLines, type Body, type V3 } from '../lib/game/view.ts';
import type { BurnMap } from '../lib/grain.ts';
import { cutOf, gapsIn, gasOf, isLoose, type Patch } from '../lib/game/free.ts';
import { holdersOf, metalAt } from '../lib/game/grid.ts';
import { BENCH, dropView, makeField, radiating } from './views.ts';
import { gasTemp } from '../lib/game/heat.ts';
import { TONE_GLSL, untone as lightOf } from '../lib/game/tone.ts';
import { sectorOf } from '../lib/grain3d.ts';
import { pressureRatio } from '../lib/nozzle.ts';
import { clock, dress, faces, ownMaterials, cutTone, type Materials } from './materials.ts';
import { boresAt, gasAt } from '../lib/game/chamber.ts';
import { caseWall } from '../lib/game/outline.ts';
import { frontShape } from '../lib/game/front.ts';
import { oneOf } from '../lib/game/nozzlepath.ts';
import { gridFor } from '../lib/game/site.ts';
import { makeFigure, PERSON } from './figure.ts';
import { makeBeside } from './beside.ts';
import { endInsulOf, frameAt, grainOd, isPlain, nozzlesOf, liningOd, machAt, portRadii, propOf, caseRi, type Firing, type MotorDesign } from '../lib/game/motor.ts';

/** Light for the reflections: soft boxes in a dark room, made into an environment map. */
export function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), box = (w: number, h: number, p: [number, number, number], c: number, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: 0x07090c, side: THREE.BackSide })));
  box(11, 2.6, [0, 6.2, 3.4], 0xfff4e6, 7.5); box(12, 1.1, [0, 1.6, 8], 0xdfe9f5, 1.6); // the key: a long box above
  box(1.2, 6, [-7.5, 1.5, 3.5], 0xbfd8ff, 5); box(1.0, 6, [8, 1.2, -1.5], 0xffd9bd, 5); // edges
  box(10, 0.5, [0, 0.6, -8], 0x9fc4ff, 3); box(10, 0.5, [0, -1.2, -8], 0x9fc4ff, 2); /* the last one draws the lower edge of the motor against the floor */ box(13, 4, [0, -4.4, 5.4], 0xaab8c4, 1.4); box(12, 0.5, [0, -1.2, 8], 0xbfd4ea, 3.5); // from the floor in front, so that the underside of the case shows its shape
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.012).texture; g.dispose();
  s.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material)?.dispose(); });
  return t;
}

/** The rainbow scale of analysis software (Google's Turbo, a polynomial fit). */
export const turbo = (x: number): [number, number, number] => {
  const t = Math.min(1, Math.max(0, x)), p = (...c: number[]) => Math.min(1, Math.max(0, c.reduceRight((a, v) => a * t + v, 0)));
  return [p(0.1357, 4.6154, -42.6603, 132.1311, -152.9424, 59.2864), p(0.0914, 2.1942, 4.843, -14.185, 4.2773, 2.8296), p(0.1067, 12.6419, -60.582, 110.3628, -89.9031, 27.3482)];
};

/** The light at the bench that comes out as this sRGB colour: a model gets the colours of its legend, and the background those of the page. The bench is shown at an exposure of 1.05. */
export const untone = (rgb: readonly number[]) => new THREE.Vector3(...lightOf(rgb)).divideScalar(1.05);

export type FlowOf = 'mach' | 'temp' | 'press';
const BACK = [[0.145, 0.153, 0.161], [0.235, 0.247, 0.259]]; // the background, at the top and at the foot of the picture, sRGB

export function makeStudio(first: MotorDesign, shared: Materials, env: THREE.Texture) {
  const field = makeField(), M = ownMaterials(shared); radiating(M, field); faces(M, 0.16);
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.85; scene.background = new THREE.Color(0x1d1f21);
  const key = new THREE.SpotLight(0xfff1e0, 52, 0, 0.42, 1, 2); key.position.set(-1.6, 3.6, 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0002; key.shadow.normalBias = 0.004; key.shadow.camera.near = 1; key.shadow.camera.far = 9; key.shadow.radius = 5;
  const rim = new THREE.SpotLight(0xc4d8f0, 16, 0, 0.3, 1, 2); rim.position.set(1.6, 1.0, -3.4);
  scene.add(key, key.target, rim, rim.target, new THREE.HemisphereLight(0xc2c9d0, 0x202224, 0.42)); // the last one fills the shadows softly

  // The background is the same in every view: neutral grey, a little lighter at the foot of the picture, as in drawing software. The floor has
  // the same colours and takes no light, so of it only a faint grid and the soft shadow of the motor are seen. The grid: 100 mm, and a
  // clearer line each 500 mm; finer or coarser for a very small or a very large motor. The lines keep their width, and fade before they run together
  const gridU = { value: 1 }, backU = { uTop: { value: untone(BACK[0]) }, uFoot: { value: untone(BACK[1]) } }, BACK_GLSL = 'uniform vec3 uTop, uFoot; varying vec2 vClip; vec3 back(){ return mix(uFoot, uTop, smoothstep(-1.0, 0.7, vClip.x / vClip.y)); }';
  const floorM = new THREE.MeshLambertMaterial({ color: 0 }); floorM.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, backU, { uGrid: gridU }); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat, vClip;').replace('#include <project_vertex>', '#include <project_vertex>\nvFlat = position.xy; vClip = gl_Position.yw;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      ${BACK_GLSL} varying vec2 vFlat; uniform float uGrid; float rule(vec2 p, float px){ vec2 w = max(fwidth(p), 1e-6), d = abs(fract(p - 0.5) - 0.5) / w; vec2 l = (1.0 - smoothstep(px - 0.6, px + 0.6, d)) * smoothstep(0.32, 0.08, w); return max(l.x, l.y); }`)
      .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>').replace('#include <opaque_fragment>', '{ vec2 p = vFlat / uGrid; float far = smoothstep(4.0, 0.4, length(vFlat)); outgoingLight = back() * mix(0.72, 1.0, getShadowMask()) + far * (0.0045 * rule(p * 10.0, 0.5) + 0.011 * rule(p * 2.0, 0.6)); }\n#include <opaque_fragment>');
  };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(18, 64), floorM); // as far as the room behind it, so that no edge is seen where it ends
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.36; floor.receiveShadow = true; scene.add(floor);
  const room = new THREE.Mesh(new THREE.SphereGeometry(18, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uView: { value: 0 }, ...backU }, vertexShader: 'varying vec2 vClip; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vClip = gl_Position.yw; }',
    fragmentShader: `${BACK_GLSL} uniform float uView; void main(){ if (uView > 0.5) { gl_FragColor = vec4(uView < 1.5 ? 4.0 : 0.0, 0.0, 0.0, 1.0); return; } gl_FragColor = vec4(back(), 1.0); }` })); floor.renderOrder = 1; room.renderOrder = 2; scene.add(room); // last, so that what the motor hides is not drawn twice

  // The motor cut open, and the whole one. Each is built when it is first seen, because the other one is hidden then
  let design = first, cut: Motor | null = null, whole: Motor | null = null, fresh = true; const root = new THREE.Group(); root.position.x = -0.1; scene.add(root);

  // Flow: Mach number on the two cut faces, and streaks that move with it
  let path: Pt[] = [], throatX = 0, exitX = 0, L = 0, X: number[] = [], aft: number[] = [];
  // Where the cuts go, and what they go through: the axis of a nozzle may lie `off` the axis of the motor. A charge that changes along its length has a mesh of its own here, for its cut faces
  let TH = [0, 0], bell = wallAt.bind(null, path), lipX = -Infinity, off = 0, through = [true, true], skin: ChargeMesh | null = null, firing: Firing | null = null; const CAP = 520;
  const axes = () => {
    ({ path, throatX, exitX } = nozzlePath(design)); L = design.grainLength / 2; const arc = sectionOf(design), o = oneOf(design), k = sizeOf(design); TH = [arc.from, arc.to]; bell = gasWall(design); off = o.n > 1 ? o.pitch * k : 0; lipX = off ? o.path[o.lip][0] * k : -Infinity;
    through = TH.map((th) => !off || Array.from({ length: o.n }, (_, i) => (i * 2 * Math.PI) / o.n).some((a) => Math.abs(Math.sin((a - th) / 2)) < 1e-6)); skin = isPlain(design) ? null : chargeMesh(design, arc); aft = Array.from({ length: 91 }, (_, i) => path[0][0] + 0.01 + ((exitX - path[0][0] - 0.01) * i) / 90); if (off) aft = [...aft, lipX - 0.01, lipX + 0.01].sort((a, b) => a - b); X = [...Array.from({ length: 71 }, (_, i) => -L + (2 * L * i) / 70), ...aft];
    if (isLoose(design)) { const g = holdersOf(design)[1].x1 * k + 0.02; aft = [g, ...aft.filter((x) => x > g)]; X = [...X.slice(0, 71), g - 0.01, ...aft]; } // the gas goes round propellant that stands free and through the grid behind it: see `lanes`
  };
  axes();
  const wall = (x: number) => wallAt(path, x);
  const flowGeo = new THREE.BufferGeometry(), cols = 2, n = CAP;
  flowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * cols * 2 * 3), 3)); flowGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * cols * 2 * 3), 3));
  const fi: number[] = []; for (let s = 0; s < 2; s++) for (let i = 0; i < n - 1; i++) { const q = (s * n + i) * 2; if (s) fi.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else fi.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } flowGeo.setIndex(fi); // both halves turn their back to the eye: the corner shading of the higher qualities then passes them over, and does not blacken their colours
  const flow = new THREE.Group(), sheet = new THREE.Mesh(flowGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true })); sheet.renderOrder = 1;
  const S = 220, lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(S * 6), 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })); lines.frustumCulled = false; lines.renderOrder = 2;
  const lanes = new THREE.Mesh(new THREE.BufferGeometry(), sheet.material); lanes.renderOrder = 1; let ways: Patch[][] | null = null; flow.add(lanes);
  /** Beside propellant that stands free the gas has several ways at once: a strip on the cut faces for each of them, and for each opening of the grid. */
  const layLanes = (y: number) => {
    const k = sizeOf(design), g = holdersOf(design)[1], R = grainOd(design) / 2; ways = TH.map((th) => gasOf(design, y, th)); const p: number[] = [], c: number[] = [], ix: number[] = [];
    TH.forEach((th, e) => { for (const q of [...ways![e], ...gapsIn(metalAt(g, th), g.hoop[0]).map(([r0, r1]): Patch => ({ x0: L, x1: g.x1 * k, r0: r0 * k, r1: Math.min(R, r1 * k) }))]) { const m = Math.max(1, Math.round((40 * (q.x1 - q.x0)) / (2 * L))); for (let i = 0; i <= m; i++) { const x = q.x0 + ((q.x1 - q.x0) * i) / m, v = untone(turbo(tint(lookup(mach, Math.min(x, L))))), o = p.length / 3; for (const r of [q.r0 + (q.r0 ? 0.3 : 0), q.r1 - 0.3]) { p.push(x / 1000, (r / 1000) * Math.cos(th), (r / 1000) * Math.sin(th)); c.push(v.x, v.y, v.z); } if (i) { if (e) ix.push(o - 2, o - 1, o, o - 1, o + 1, o); else ix.push(o - 2, o, o - 1, o - 1, o, o + 1); } } } });
    lanes.geometry.dispose(); lanes.geometry = new THREE.BufferGeometry(); lanes.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); lanes.geometry.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); lanes.geometry.setIndex(ix);
  };
  /** Where a streak runs that would be at the radius r: in the way beside it, if propellant is there. */
  const inLane = (e: 0 | 1, x: number, r: number) => { let best = r, far = Infinity; for (const q of ways![e]) { if (x < q.x0 || x > q.x1) continue; const v = Math.min(q.r1 - 1, Math.max(q.r0 && q.r0 + 1, r)), w = Math.abs(v - r); if (w < far) { far = w; best = v; } } return best; };
  flow.add(sheet, lines); flow.visible = false; root.add(flow);
  const streak = Array.from({ length: S }, (_, i) => ({ x: X[0] + ((exitX - X[0]) * ((i * 0.618) % 1)), s: 0.06 + 0.88 * ((i * 0.377) % 1), e: i % 2 as 0 | 1 }));
  let mach: number[] = [], rad: number[][] = [], low: number[][] = [], machMax = 3, of: FlowOf = 'mach';
  /** How far along the colour scale a Mach number is: Mach itself on a square-root scale, or the temperature or pressure it goes with. */
  const tint = (m: number) => (of === 'mach' ? Math.sqrt(m / machMax) : of === 'temp' ? (gasT(m) - gasT(machMax)) / (gasT(0) - gasT(machMax)) : pressureRatio(m, propOf(design).gamma)), gasT = (m: number) => gasTemp(m, propOf(design));
  const lookup = (a: number[], x: number) => { let i = X.findIndex((v) => v >= x); if (i <= 0) i = 1; const k = Math.min(1, Math.max(0, (x - X[i - 1]) / (X[i] - X[i - 1]))); return a[i - 1] + k * (a[i] - a[i - 1]); };
  /** The port on the two cut faces, from the front of the charge to its end: x, and the two radii, mm. In a gap, and behind a face that burns, it is as wide as the insulation. */
  const portOf = (cuts: Cut[]) => { const k = sizeOf(design), R = liningOd(design) / 2, out: [number, number, number][] = [], gap = (a: number, b: number) => { if (b > a + 0.02) out.push([a + 0.01, R, R], [b - 0.01, R, R]); }; let at = -L; for (const c of cuts) { gap(at, c.x[0] * k - L); c.x.forEach((x, i) => out.push([x * k - L, c.r[0][i] * k, c.r[1][i] * k])); at = c.x[c.x.length - 1] * k - L; } gap(at, L); return out; };
  const updateFlow = (y: number) => {
    if (skin) { const port = portOf(skin.cuts(y, webs)), q = firing?.bb?.cells ? boresAt(design, firing.bb, { ...firing.frames[0], y, webs: webs && Float32Array.from(webs) }) : null, s = spaceOf(design), a = port.length ? port.reduce((t, v) => t + Math.PI * v[1] * v[2], 0) / port.length : 1; if (port.length > CAP - aft.length) port.length = CAP - aft.length;
      X = [...port.map((v) => v[0]), ...aft]; mach = X.map((x) => (x <= L ? (q ? gasAt(design, s, q, design.throatD, x).M : machAt(design, { portArea: a, f: (x + L) / (2 * L) })) : machAt(design, { area: Math.PI * wall(x) ** 2, downstream: x > throatX }))); rad = [1, 2].map((e) => port.map((v) => Math.max(0, v[e] - 0.4)));
    } else {
    const R = grainOd(design) / 2, A = Array.from({ length: 360 }, (_, i) => (i * Math.PI) / 180), rs = portRadii(design.port, y, A, R, 1), portArea = rs.reduce((s, r) => s + (r * r * Math.PI) / 360, 0);
    const ends = portRadii(design.port, y, TH, R, 1);
    mach = X.map((x) => (x <= L ? machAt(design, { portArea, f: (x + L) / (2 * L) }) : machAt(design, { area: Math.PI * wall(x) ** 2, downstream: x > throatX })));
    rad = TH.map((_, e) => X.slice(0, X.length - aft.length).map(() => (isLoose(design) ? 0 : ends[e] - 0.4)));
    }
    // behind the lip of a set of nozzles the gas is in the nozzle that the cut goes through, about its own axis
    low = rad.map((r, e) => [...r.map(() => 0), ...aft.map((x) => (x > lipX && off ? (through[e] ? off - bell(x) + 0.4 : 0) : 0))]); rad = rad.map((r, e) => [...r, ...aft.map((x) => (x > lipX && off ? (through[e] ? off + bell(x) - 0.4 : 0) : wall(x) - 0.4))]); machMax = Math.max(...mach);
    const p = flowGeo.attributes.position.array as Float32Array, c = flowGeo.attributes.color.array as Float32Array, last = X.length - 1;
    TH.forEach((th, e) => { for (let j = 0; j < n; j++) { const i = Math.min(j, last);
      const c1 = untone(turbo(tint(mach[i])));
      [low[e][i], rad[e][i]].forEach((r, v) => { const q = ((e * n + j) * 2 + v) * 3; p.set([X[i] / 1000, (r / 1000) * Math.cos(th), (r / 1000) * Math.sin(th)], q); c.set([c1.x, c1.y, c1.z], q); });
    } });
    flowGeo.attributes.position.needsUpdate = flowGeo.attributes.color.needsUpdate = true; flowGeo.computeBoundingSphere();
    lanes.visible = isLoose(design); if (lanes.visible) layLanes(y); else ways = null;
  };

  // Burn map: the two cut faces of the charge, coloured by the time at which the flame arrives
  const times = new THREE.DataTexture(new Float32Array(768), 256, 3, THREE.RedFormat, THREE.FloatType); times.minFilter = times.magFilter = THREE.NearestFilter;
  const mapU = { uTimes: { value: times }, uNow: { value: 0 }, uEnd: { value: 8 }, uBand: { value: 0.5 }, uFace: { value: 0 }, uR: { value: 90 }, uCell: { value: 1 }, uDist: { value: null as THREE.DataTexture | null }, uWhen: { value: null as THREE.DataTexture | null }, uZone: { value: 0 } }, mapGeo = new THREE.BufferGeometry(), mapM = new THREE.ShaderMaterial({ uniforms: mapU, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec2 aR, aE; varying vec2 vR, vE; void main(){ vR = aR; vE = aE; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `${TONE_GLSL} uniform sampler2D uTimes, uDist, uWhen; uniform float uNow, uEnd, uBand, uFace, uR, uCell, uZone; varying vec2 vR, vE;
      float when(vec2 p, float e){ ivec2 n = textureSize(uWhen, 0); int h = n.y / 2; vec2 q = clamp(p, 0.0, 1.0) * vec2(float(n.x - 1), float(h - 1)); ivec2 i = min(ivec2(q), ivec2(n.x - 2, h - 2)); vec2 f = q - vec2(i); i.y += e > 0.5 ? h : 0; return mix(mix(texelFetch(uWhen, i, 0).r, texelFetch(uWhen, i + ivec2(1, 0), 0).r, f.x), mix(texelFetch(uWhen, i + ivec2(0, 1), 0).r, texelFetch(uWhen, i + ivec2(1, 1), 0).r, f.x), f.y); }
      float web(vec2 p){ ivec2 n = textureSize(uDist, 0) - 1; vec2 q = clamp((p + uR) / uCell - 0.5, vec2(0.0), vec2(n)); ivec2 i = ivec2(floor(q)), j = min(i + 1, n); vec2 f = fract(q); return mix(mix(texelFetch(uDist, i, 0).r, texelFetch(uDist, ivec2(j.x, i.y), 0).r, f.x), mix(texelFetch(uDist, ivec2(i.x, j.y), 0).r, texelFetch(uDist, j, 0).r, f.x), f.y); }
      float at(float u, int row){ float x = clamp(u, 0.0, 1.0) * 255.0; int i = int(floor(x)); return mix(texelFetch(uTimes, ivec2(i, row), 0).r, texelFetch(uTimes, ivec2(min(i + 1, 255), row), 0).r, fract(x)); }
      vec3 turbo(float t){ vec4 a = vec4(1.0, t, t * t, t * t * t); vec2 b = a.zw * a.z; return clamp(vec3(dot(a, vec4(0.1357, 4.6154, -42.6603, 132.1311)) + dot(b, vec2(-152.9424, 59.2864)), dot(a, vec4(0.0914, 2.1942, 4.843, -14.185)) + dot(b, vec2(4.2773, 2.8296)), dot(a, vec4(0.1067, 12.6419, -60.582, 110.3628)) + dot(b, vec2(-89.9031, 27.3482))), 0.0, 1.0); }
      void main(){ float t = at(vR.x, vR.y > 1.5 ? 2 : vR.y > 0.5 ? 1 : 0), e = min(vE.x, vE.y); if (t > 0.0 && e < 1.0) t = min(t, max(1e-3, at(e, 2))); // the flame comes from the port, or from a burning end
        if (uZone > 0.5 && uFace < 0.5) t = max(1e-3, when(vR, vE.x)); // a charge that changes along its length: a table of times over each cut face
        if (uFace > 0.5) { float y = web(vR); t = y <= 0.02 ? 0.0 : max(1e-3, at(y / uR, 2)); }
        if (t < uNow || t <= 0.0) discard; float s = t / uBand, w = max(fwidth(s), 1e-4), n = floor(s + 0.5), d = abs(s - n) / w, thick = mod(n, 5.0) < 0.5 ? 0.55 : 0.0; vec3 c = untoned(turbo(0.06 + 0.88 * (floor(s) + 0.5) / max(1.0, uEnd / uBand))) / 1.05; // every fifth line is thicker, and it has its time beside it
        gl_FragColor = vec4(mix(c * 0.12, c, max(smoothstep(0.15 + thick, 0.85 + thick, d), smoothstep(0.25, 0.6, w))), 1.0); }` });
  const mapMesh = new THREE.Mesh(mapGeo, mapM); mapMesh.visible = false; mapMesh.renderOrder = 1; root.add(mapMesh);
  // the same on the end of the charge. For it the map takes the nozzle off, so that the end can be seen
  const faceGeo = new THREE.BufferGeometry(), faceM = mapM.clone(); Object.assign(faceM.uniforms, mapU, { uFace: { value: 1 } }); const face = new THREE.Mesh(faceGeo, faceM); face.renderOrder = 1; mapMesh.add(face); faceM.polygonOffset = true;
  let mapOf: Parameters<typeof setMap> | null = null, marks: { t: number; at: THREE.Vector3 }[] = [];
  /** The map is worked out when it is on the screen. */
  const askMap = (...a: Parameters<typeof setMap>) => { mapOf = a; if (a[3] !== undefined && firing !== a[3]) { firing = a[3]; if (flow.visible) updateFlow(web); } if (mapMesh.visible) drawMap(); }, drawMap = () => { if (mapOf) setMap(...mapOf); mapOf = null; };
  /** `timeOf` turns a burned web (mm) into the time of the flame (s). `map` holds the web that has to burn before the flame reaches each place of the cross-section. */
  const setMap = (timeOf: (y: number) => number, end: number, map: BurnMap | null = null, _of?: Firing) => {
    mapU.uZone.value = skin ? 1 : 0; if (skin) { zoned(timeOf, end); return; }
    mapU.uBand.value = bandOf(end); const R = grainOd(design) / 2, ys = Array.from({ length: 81 }, (_, i) => (R * i) / 80), a = times.image.data as unknown as Float32Array, rows = ys.map((y) => portRadii(design.port, y, TH, R, 1));
    TH.forEach((_, e) => { for (let i = 0; i < 256; i++) { const r = (R * i) / 255, k = rows.findIndex((q) => q[e] >= r - 1e-6); const y = k <= 0 ? 0 : ys[k - 1] + ((ys[k] - ys[k - 1]) * (r - rows[k - 1][e])) / Math.max(1e-9, rows[k][e] - rows[k - 1][e]); a[e * 256 + i] = k === 0 ? 0 : k < 0 ? end : Math.max(1e-3, timeOf(y)); } });
    for (let i = 0; i < 256; i++) a[512 + i] = timeOf((R * i) / 255);
    times.needsUpdate = true; mapU.uEnd.value = end; const p: number[] = [], q: number[] = [], w: number[] = [], ix: number[] = [], cuts = piecesOf(design), ends = design.ends ?? 0;
    TH.forEach((th, e) => cuts.forEach(([x0, x1]) => { const o = p.length / 3; [x0, x1].forEach((x) => [0, R - 0.2].forEach((r) => { p.push(x / 1000, (r / 1000) * Math.cos(th), (r / 1000) * Math.sin(th)); q.push(r / R, e); w.push(ends === 2 ? (x - x0) / R : 1e3, ends ? (x1 - x) / R : 1e3); })); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }));
    // propellant that stands free: the web grows from both sides toward the middle of its wall, or toward the axis of a rod
    if (isLoose(design)) TH.forEach((th) => { for (const c of cutOf(design, 0, th)) { if (!c.free) continue; const rod = design.port.kind === 'rod', m = rod ? c.r0 : (c.r0 + c.r1) / 2, rows: [number, number][] = [...(rod ? [] : [[c.r0, 0] as [number, number]]), [m, c.r1 - m], [c.r1, 0]]; rows.forEach(([r, y], i) => { const o = p.length / 3; for (const x of [c.x0, c.x1]) { p.push(x / 1000, (r / 1000) * Math.cos(th), (r / 1000) * Math.sin(th)); q.push(y / R, 2); w.push(ends === 2 ? (x - c.x0) / R : 1e3, ends ? (c.x1 - x) / R : 1e3); } if (i) ix.push(o - 2, o - 1, o, o - 1, o + 1, o); }); } });
    mapGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); mapGeo.setAttribute('aR', new THREE.Float32BufferAttribute(q, 2)); mapGeo.setAttribute('aE', new THREE.Float32BufferAttribute(w, 2)); mapGeo.setIndex(ix); mapGeo.computeBoundingSphere();
    marks = []; face.visible = !!map && !ends; if (!map || ends) return; endFace(map, timeOf, cuts[cuts.length - 1][1] + 0.3);
  };
  /** The end of the charge: the web that burns before the flame comes to each place of it, over the whole circle, and the times that stand beside its lines. */
  const endFace = ({ n, h, dist }: BurnMap, timeOf: (y: number) => number, x: number) => {
    const R = grainOd(design) / 2, clean = new Float32Array(n * n), near = (y: number, z: number) => dist[Math.min(n - 1, Math.max(0, Math.floor((z + R) / h))) * n + Math.min(n - 1, Math.max(0, Math.floor((y + R) / h)))];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = dist[j * n + i]; if (Number.isNaN(v)) { const y = (i + 0.5) * h - R, z = (j + 0.5) * h - R, k = (R - 1.5 * h) / Math.hypot(y, z); v = near(y * k, z * k); } clean[j * n + i] = Number.isNaN(v) ? 0 : v; } // outside the case: the value just inside it
    if (mapU.uDist.value?.image.width !== n) { mapU.uDist.value?.dispose(); mapU.uDist.value = new THREE.DataTexture(clean, n, n, THREE.RedFormat, THREE.FloatType); mapU.uDist.value.minFilter = mapU.uDist.value.magFilter = THREE.NearestFilter; } else mapU.uDist.value.image.data = clean as unknown as Uint8ClampedArray; mapU.uDist.value.needsUpdate = true; mapU.uR.value = R; mapU.uCell.value = h;
    const N = 96, fp: number[] = [], fr: number[] = [], fx: number[] = []; for (let i = 0; i <= N; i++) { const th = TH[0] + ((TH[1] - TH[0]) * i) / N; for (const r of [0, R - 0.2]) { const y = r * Math.cos(th), z = r * Math.sin(th); fp.push(x / 1000, y / 1000, z / 1000); fr.push(y, z); } if (i) fx.push(2 * i - 2, 2 * i - 1, 2 * i + 1); }
    faceGeo.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); faceGeo.setAttribute('aR', new THREE.Float32BufferAttribute(fr, 2)); faceGeo.setAttribute('aE', new THREE.Float32BufferAttribute(new Float32Array((fp.length / 3) * 2), 2)); faceGeo.setIndex(fx); faceGeo.computeBoundingSphere();
    // times go along the longest way that the flame has on this face, in the far part, which the case does not hide
    let best = Math.PI, most = -1; for (let q = 205; q <= 330; q += 5) { const th = (q * Math.PI) / 180, v = near(Math.cos(th) * (R - 2 * h), Math.sin(th) * (R - 2 * h)); if (v > most) { most = v; best = th; } }
    const five = 5 * mapU.uBand.value; for (let r = 1, was = 0; r < R - 2 * h; r += h / 2) { const v = near(r * Math.cos(best), r * Math.sin(best)), t = v > 0 ? timeOf(v) : 0; if (t > 0 && Math.floor(t / five) > Math.floor(was / five)) marks.push({ t: Math.floor(t / five) * five, at: new THREE.Vector3(x / 1000, (r * Math.cos(best)) / 1000, (r * Math.sin(best)) / 1000) }); was = t; }
  };

  /** The same for a charge that changes along its length. The time of a place is when the web of its own length has come to what burns before it, so each length needs the webs of the firing. */
  const zoned = (timeOf: (y: number) => number, end: number) => {
    const q = skin!, c = q.charge, k = sizeOf(design), R = grainOd(design) / 2, nx = 512, nr = 64, grid = webGrid(c, TH, nx, nr, R / k), at = webField(design), f = firing?.frames[0]?.webs ? firing : null, frames = f ? Array.from({ length: 161 }, (_, i) => frameAt(f, (f.burnTime * i) / 160.001)) : [];
    /** The time at which a web, mm of a 200 mm case, has burned at a place along the charge. */
    const clockAt = (x: number) => { if (!f) return (w: number) => (w <= 0 ? 0 : timeOf(w * k)); let best = 0, gap = Infinity; c.pieces.forEach((p, i) => { const g = Math.max(p.from - x, x - p.to, 0); if (g < gap) { gap = g; best = i; } }); const p = c.pieces[best], u = Math.min(p.to, Math.max(p.from, x)), web = frames.map((g) => at.at(g.webs, g.y, best, u)); return (w: number) => { if (w <= 0) return 0; let a = 0, b = web.length - 1; if (w >= web[b]) return end; while (b - a > 1) { const m = (a + b) >> 1; if (web[m] <= w) a = m; else b = m; } return frames[a].t + ((frames[b].t - frames[a].t) * (w - web[a])) / Math.max(1e-9, web[b] - web[a]); }; };
    const out = new Float32Array(nx * nr * 2); for (let i = 0; i < nx; i++) { const t = clockAt((c.length * i) / (nx - 1)); for (let j = 0; j < 2 * nr; j++) out[j * nx + i] = t(grid[j * nx + i]); }
    mapU.uWhen.value?.dispose(); mapU.uWhen.value = new THREE.DataTexture(out, nx, 2 * nr, THREE.RedFormat, THREE.FloatType); mapU.uWhen.value.minFilter = mapU.uWhen.value.magFilter = THREE.NearestFilter; mapU.uWhen.value.needsUpdate = true;
    mapU.uBand.value = bandOf(end); mapU.uEnd.value = end; const p: number[] = [], r: number[] = [], w: number[] = [], ix: number[] = []; for (const cut of q.cuts(0)) TH.forEach((th, e) => { const o = p.length / 3; cut.x.forEach((x, i) => { for (const v of [cut.r[e][i], cut.R[i]]) { p.push((x * k - L) / 1000, ((v * k) / 1000) * Math.cos(th), ((v * k) / 1000) * Math.sin(th)); r.push(x / c.length, (v * k) / R); w.push(e, 0); } if (i) ix.push(o + 2 * i - 2, o + 2 * i - 1, o + 2 * i, o + 2 * i - 1, o + 2 * i + 1, o + 2 * i); }); });
    mapGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); mapGeo.setAttribute('aR', new THREE.Float32BufferAttribute(r, 2)); mapGeo.setAttribute('aE', new THREE.Float32BufferAttribute(w, 2)); mapGeo.setIndex(ix); mapGeo.computeBoundingSphere(); marks = [];
    const last = c.pieces[c.pieces.length - 1], five = 5 * mapU.uBand.value, tail = clockAt(last.to); face.visible = !last.aft;
    if (last.aft) { if (design.port.kind === 'end') { const j = Math.round(0.6 * (nr - 1)), th = TH[1]; for (let i = nx - 1, was = 0; i >= 0; i--) { const t = out[(nr + j) * nx + i]; if (t > 0 && Math.floor(t / five) > Math.floor(was / five)) marks.push({ t: Math.floor(t / five) * five, at: new THREE.Vector3(((c.length * k * i) / (nx - 1) - L) / 1000, (0.6 * R * Math.cos(th)) / 1000, (0.6 * R * Math.sin(th)) / 1000) }); was = t; } } return; }
    // the end face, from a table over the angle and the radius of the smallest part of the circle that repeats
    const times_ = times.image.data as unknown as Float32Array; for (let i = 0; i < 256; i++) times_[512 + i] = tail((R * i) / 255 / k); times.needsUpdate = true; const { S, least } = sectorOf(last), na = 72 * Math.round(S / least), polar = webGrid(c, Array.from({ length: na + 1 }, (_, i) => (S * i) / na), 2, nr, R / k), m = 200, h = (2 * R) / m, dist = new Float64Array(m * m);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const y = (i + 0.5) * h - R, z = (j + 0.5) * h - R, a = ((Math.atan2(z, y) % (2 * S)) + 2 * S) % (2 * S), u = ((a > S ? 2 * S - a : a) / S) * na, v = (Math.min(R, Math.hypot(y, z)) / R) * (nr - 1), a0 = Math.min(na - 1, Math.floor(u)), v0 = Math.min(nr - 2, Math.floor(v)), g = (b: number, d: number) => polar[(b * nr + d) * 2 + 1]; dist[j * m + i] = k * ((1 - (u - a0)) * ((1 - (v - v0)) * g(a0, v0) + (v - v0) * g(a0, v0 + 1)) + (u - a0) * ((1 - (v - v0)) * g(a0 + 1, v0) + (v - v0) * g(a0 + 1, v0 + 1))); }
    endFace({ n: m, h, dist }, (w) => tail(w / k), L + 0.3);
  };

  // Wear: the wall as it was drawn, as a thin line; what is lost behind it, down to the wall as it is now, which keeps its own material; and what froze on it. The caller has drawn it larger than it is, and says by how much
  const flat = (color: THREE.ColorRepresentation, opacity: number) => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  const wear = new THREE.Group(), gone = flat(0x8e2c1a, 0.62), frozen = flat(0xe0a92e, 1), wearLine = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf4f4f1 })); let wearOn = false, wearNow: Worn | null = null;
  wear.add(gone, frozen, wearLine); wear.visible = false; root.add(wear);
  const setWear = () => {
    cut?.setWear(wearOn ? wearNow : null); const q = wearNow; wear.visible = wearOn && !!q; if (!wearOn || !q) return;
    const x0 = off ? lipX : path[0][0], xs = [...new Set([x0, exitX, ...path.map(([x]) => x), ...q.xs])].filter((x) => x >= x0 && x <= exitX).sort((a, b) => a - b), n = xs.length, l: number[] = [], bands = [[gone, (v: number) => [0, Math.max(0, v)]], [frozen, (v: number) => [Math.min(0, v), 0]]] as const;
    for (const [mesh, of] of bands) {
      const p: number[] = [], ix: number[] = []; let o = 0; TH.forEach((th, e) => { for (const side of !off ? [1] : through[e] ? [1, -1] : []) { xs.forEach((x, i) => { const r = bell(x), [a, b] = of(q.at(x)); for (const v of [off + side * (r + a), off + side * (r + b)]) p.push(x / 1000, (v / 1000) * Math.cos(th), (v / 1000) * Math.sin(th)); if (i) ix.push(o + 2 * i - 2, o + 2 * i - 1, o + 2 * i, o + 2 * i - 1, o + 2 * i + 1, o + 2 * i); }); o += 2 * n; } });
      mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); mesh.geometry.setIndex(ix); mesh.geometry.computeBoundingSphere();
    }
    TH.forEach((th, e) => { for (const side of !off ? [1] : through[e] ? [1, -1] : []) xs.forEach((x, i) => { const v = off + side * bell(x), at = [x / 1000, (v / 1000) * Math.cos(th), (v / 1000) * Math.sin(th)]; l.push(...at); if (i && i < n - 1) l.push(...at); }); });
    wearLine.geometry.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); wearLine.geometry.computeBoundingSphere();
  };

  // highlight of the selected part
  const outline = new THREE.Group(); root.add(outline);
  const hi = new THREE.MeshBasicMaterial({ color: 0x5a9be0, transparent: true, opacity: 0.22, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  /** What the size lines measure. They are drawn over the picture (dims.ts). The widest place is the lip of the cone, or else the flange. */
  const body = (): Body => {
    const o = overall(design), k = sizeOf(design), L = design.grainLength / 2, j = caseWall(design).joint, one = oneOf(design), pinned = j.kind === 'pins', re = design.exitD / 2 / Math.sqrt(one.n), end = o.head + o.length, more: NonNullable<Body['more']> = [], mm = (v: number) => `${Math.round(v)} mm`;
    if (design.rear) more.push({ key: 'rear', x0: (L - 2 * L * design.rear.share) / 1000, x1: L / 1000, text: `second port ${mm(2 * L * design.rear.share)}` }); if (one.tube) more.push({ key: 'tube', x0: (one.tube[0] * k) / 1000, x1: (one.tube[1] * k) / 1000, text: `tube ${mm((one.tube[1] - one.tube[0]) * k)}` });
    return { x0: o.head / 1000, x1: end / 1000, tail: end > o.exitX + 1e-6 ? o.dia / 2000 : (off + re) / 1000 + 0.006 * k, wide: { x: Math.abs(o.dia - design.exitD - 11 * k) < 1e-6 ? o.exitX / 1000 : pinned ? (j.fx * k) / 1000 : (L + 50 * k) / 1000, r: o.dia / 2000 }, case: { x: domeOf(design).x / 1000, r: design.caseOd / 2000 }, k, ...(more.length ? { more } : {}), ...(off ? { circle: { x: o.exitX / 1000, r: off / 1000, text: `circle ⌀ ${mm(2 * off)}` } } : {}), ...(pinned && end > 0 ? { ring: `ring ⌀ ${mm(o.dia)}` } : {}) };
  };
  // The motor rests on two V-blocks, as on a surface plate: the notch of 120° touches the case at two lines, and a foot under it stands on the floor. One block for both, drawn for a radius of 1 and sized where it is placed.
  const REST = 0.06, vee = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.80, -1.24], [0.80, -1.24], [0.80, -0.78], [0.72, -0.739], [0, -1.1547], [-0.72, -0.739], [-0.80, -0.78]].map(([z, y]) => new THREE.Vector2(z, y))), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5).rotateY(Math.PI / 2), restM = new THREE.MeshStandardMaterial({ color: 0x4d5359, roughness: 0.46, metalness: 0.5 }), footG = new THREE.BoxGeometry(1, 1, 1);
  const blocks = [-1, 1].map((side) => { const g = new THREE.Group(), v = new THREE.Mesh(vee, restM), foot = new THREE.Mesh(footG, restM); for (const m of [v, foot]) { m.castShadow = m.receiveShadow = true; m.raycast = () => {}; g.add(m); } root.add(g); return { side, g, v, foot }; });
  /** The blocks under the case, for this motor at this size. They leave with the motor when the stress view takes its place. */
  const rests = () => { const R = design.caseOd / 2000, L = design.grainLength / 2000, wide = Math.min(0.045 / fit, 0.5 * L), deep = floorAt(fit) / fit - 1.24 * R; for (const b of blocks) { b.g.position.x = b.side * 0.55 * L; b.v.scale.set(wide, R, R); b.foot.scale.set(1.25 * wide, Math.max(1e-4, deep), 1.9 * R); b.foot.position.y = -1.24 * R - deep / 2; b.g.visible = !bare; } };
  // any size of motor fills the same part of the picture, and the squares of the grid stay as large as they say. A person beside the motor stands on the floor, which is never further below the axis than 1.25 m
  const person = makeFigure(); root.add(person); const standBy = () => { person.position.set(personAt(active().spans(explode)), floor.position.y / fit, 0); }, personAt = (s: ReturnType<Motor['spans']>) => Math.min(...Object.values(s).map((q) => q.x0)) - 0.62 - design.caseOd / 4000 /* clear of the size line of the case */, fitOf = (d: MotorDesign) => { const o = overall(d); return Math.min(1.253 / (o.length / 1000), 0.5 / (o.dia / 1000), person.visible ? 1.3 / PERSON : Infinity); };
  let fit = 1, fitTo = 1, mid = 0, held = false; const middle = () => { const o = overall(design); return (o.head + o.exitX) / 2000; }, place = () => { root.scale.setScalar(fit); gridU.value = (fit * gridFor(fitTo)) / 100; root.position.x = -0.0155 - fit * mid; floor.position.y = -floorAt(fit); rests(); if (person.visible) standBy(); }, floorAt = (k: number) => (k * overall(design).dia) / 2000 + REST; // the floor lies close under the widest part of the motor, which rests on two V-blocks: it used to hang 0.36 over its own shadow

  let selected: PartKey | null = null, explode = 0, explodeTo = 0, section = true, web = 0, webs: ArrayLike<number> | undefined, bare = false; // bare: the stress view takes the place of the motor
  const made = (): Motor[] => [cut, whole].filter((m) => !!m);
  /** The motor that is on the screen. It is built here if it is not there yet. */
  const active = () => {
    const was = section ? cut : whole; if (was) { was.setWeb(web, section ? burning * dim() : burning, webs); return was; } const m = buildMotor(design, M, section ? sectionOf(design) : FULL); if (section) cut = m; else whole = m; root.add(m.group);
    if (explode > 1e-3) m.explode(explode); m.setWeb(web, section ? burning * dim() : burning, webs); if (section && wearOn) m.setWear(wearNow); if (tracing) trace(m); fresh = true; return m;
  };
  // For the infrared camera, where a motor that is still cold is as dark as the room: the edges of the parts, a little warmer than what is behind them
  const edgeM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uView: { value: 0 } }, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z -= 4e-4 * gl_Position.w; }', fragmentShader: 'uniform float uView; void main(){ if (abs(uView - 1.0) > 0.5) discard; gl_FragColor = vec4(60.0, 0.0, 0.0, 1.0); }' }); // the picture of that camera holds °C
  let tracing = false; const traced = new WeakSet<Motor>(), trace = (m: Motor) => {
    if (traced.has(m)) return; traced.add(m); for (const k of ['case', 'closure', 'throat', 'cone', 'plug', 'lid', 'lock', 'grid'] as PartKey[]) for (const q of [...(m.parts[k]?.children ?? [])] as THREE.Mesh[]) if (q.isMesh && !q.userData.coat && !(q as THREE.InstancedMesh).isInstancedMesh && !(q.material as THREE.Material).transparent) { // a band of colour is no edge of a part
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(q.geometry, 38), edgeM); l.position.copy(q.position); l.raycast = () => {}; m.parts[k].add(l); }
  };
  let burning = 0; const dim = () => (wearOn || flow.visible || mapMesh.visible ? 0.06 : 1);
  const mark = () => {
    dropView(root); outline.clear();
    if (!selected || bare) return;
    const g = active().parts[selected]; if (!g?.visible) return;
    g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.visible || (m.userData.part && m.userData.part !== selected)) return; /* the lining of a lid moves with the lid, and is insulation */ if (m.userData.coat && (m.material as THREE.Material).transparent) { m.renderOrder = 4; return; } /* a plate and letters are drawn over the mark, or they turn blue with the case */ const c = (m as THREE.InstancedMesh).isInstancedMesh ? m.clone() : new THREE.Mesh(m.geometry); c.position.copy(m.position); (c as THREE.Mesh).material = hi; c.castShadow = false; c.renderOrder = 3; outline.add(c); });
    outline.position.copy(g.position);
  };
  // the motor of the chief engineer over the one on the bench, while the page asks for it
  const beside = makeBeside(root, shared); let pair = false; const stand = () => beside.place(design, section, pair && !bare);
  const NOZZLE: PartKey[] = ['closure', 'throat', 'cone', 'seal', 'bolts', 'grid']; // the grid would hide the end of the charge
  const show = () => { const m = active(); for (const q of made()) q.group.visible = q === m && !bare; for (const k of NOZZLE) m.parts[k].visible = !mapMesh.visible; fresh = true; mark(); stand(); };
  const load = (d: MotorDesign) => {
    const start = !cut && !whole; design = d; for (const m of made()) { dropView(m.group); root.remove(m.group); m.dispose(); } cut = whole = null;
    fitTo = fitOf(d); if (start) { fit = fitTo; mid = middle(); } dress(M, d);
    firing = null; axes(); web = burning = 0; webs = undefined; active(); place();
    field.skin(d); field.shape(liningOd(d) / 2, d.caseOd / 2, caseRi(d) - endInsulOf(d), domeOf(d).x, path[0][0], exitX, domeOf(d).depth, d); updateFlow(0); setWear(); mark3(); show();
  };
  // One station of the charge, for a panel that shows its cross-section: a line on both cut faces and round the case, and the edge of the port there
  let station: number | null = null; const ruler = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: new THREE.Color(0.5, 1.5, 3) })); ruler.visible = false; ruler.frustumCulled = false; ruler.raycast = () => {}; root.add(ruler);
  const mark3 = () => {
    ruler.visible = station !== null && !bare; if (station === null) return; const x = station / 1000 - L / 1000, R = (design.caseOd / 2 + 5 * sizeOf(design)) / 1000, p: number[] = [], to = (r: number, th: number) => [x, r * Math.cos(th), r * Math.sin(th)], arc = section ? TH : [0, 2 * Math.PI]; if (section) TH.forEach((th, e) => { const d = (e ? 1 : -1) * 0.0006, a = to(0, th), b = to(R, th); for (const q of [a, b]) p.push(q[0], q[1] - Math.sin(th) * d, q[2] + Math.cos(th) * d); });
    for (let i = 0; i < 96; i++) p.push(...to(R, arc[0] + ((arc[1] - arc[0]) * i) / 96), ...to(R, arc[0] + ((arc[1] - arc[0]) * (i + 1)) / 96)); ruler.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); fresh = true;
  };
  return {
    scene, root, field, load, setMap: askMap, get body() { return body(); }, get mass() { return active().mass; }, get fit() { return fit; },
    /** Hide the motor: the stress view (stress.ts) draws its own model. */
    setBare(v: boolean) { bare = v; if (v) section = true; mark3(); show(); rests(); },
    /** Mark one station of the charge, mm from its front, or null for none. It stays while the design changes. */
    setStation(x: number | null) { station = x === null ? null : Math.min(design.grainLength, Math.max(0, x)); mark3(); fresh = true; }, get station() { return station; },
    /** The angles of the two cuts, rad. */
    get cuts() { return TH; },
    /** Another name or paint. The shape stays, so nothing is built again. */
    restyle(d: MotorDesign) { design = d; field.skin(d); dress(M, d); for (const m of made()) m.letter(d.name, d.paint); fresh = true; mark(); },
    /** Times on the end of the charge, for the labels of the burn map: every fifth line. */
    get marks() { return mapMesh.visible ? marks : []; },
    /** Points round the motor in the scene, as it will stand after the zoom to its size: all of it, or some of its parts; whole or exploded; with its size lines, as they stand for a camera that looks from `toward`, or without. */
    around(k: number, only: PartKey[] | null, toward: V3 | null): V3[] {
      const s = active().spans(k), m = middle(), to = (x: number, y: number, z: number): V3 => [-0.0155 + fitTo * (x - m), fitTo * y, fitTo * z];
      const at = personAt(s), foot = -floorAt(fitTo) / fitTo, by: V3[] = person.visible && !only ? [-0.29, 0.29].flatMap((x) => [0, PERSON].map((y) => to(at + x, foot + y, 0.1))) : [];
      const o = only ? null : beside.over; if (o) by.push(...[o.x0, o.x1].flatMap((x) => Array.from({ length: 12 }, (_, i) => to(x, o.y + o.r * Math.cos((i * Math.PI) / 6), o.r * Math.sin((i * Math.PI) / 6)))));
      return [...by, ...Object.entries(s).filter(([p]) => !only || only.includes(p as PartKey)).flatMap(([, q]) => [q.x0, q.x1].flatMap((x) => Array.from({ length: 12 }, (_, i) => to(x, q.r * Math.cos((i * Math.PI) / 6), q.r * Math.sin((i * Math.PI) / 6))))), ...(toward ? sizeLines(body(), [1e3 * toward[0], 1e3 * toward[1], 1e3 * toward[2]]).filter((q) => !only || q.key === 'dia').flatMap((q) => [q.a, q.b, ...q.ext.map((e) => e[1])]).map((e) => to(...(e as [number, number, number]))) : [])];
    },
    /** The wall of the nozzle on the upper cut face, from before the insert to the exit, for the view of its wear; and the colours of its two materials there. */
    wallAround(): V3[] { const m = middle(), k = sizeOf(design) / Math.sqrt(nozzlesOf(design)), a = Math.max(path[0][0], throatX - 66 * k) / 1000, b = exitX / 1000, R = Math.max(bell(exitX), bell(throatX) + 40 * k) / 1000, o = off / 1000; return [a, b].flatMap((x) => [Math.max(0, o - R), o + R].map((y): V3 => [-0.0155 + fitTo * (x - m), fitTo * y, 0])); },
    /** The front joint on the upright cut face: from the head of what holds the lid to a little behind the lid, and as far towards the axis as shows its seals. For a front in one piece with the case its corner, and for a dome its port. */
    frontAround(): V3[] {
      const q = frontShape(design), k = sizeOf(design), m = middle(), o = overall(design).head / 1000, w = caseWall(design); let x0 = o, x1 = ((w.bx + 30) * k) / 1000, r0 = 0, r1 = (1.5 * w.head.seat * k) / 1000;
      if (q) { const lid = !!q.lid, front = Math.min(q.end, q.held?.kind === 'bolts' ? q.held.x - 1.2 * q.held.dia : q.end, q.s.flat ? q.x - q.s.t / k : q.end); x0 = (front * k) / 1000; x1 = (Math.max(...(q.lining ?? q.coat.inner.slice(0, 2)).map((p) => p[0]), q.from) * k) / 1000; r1 = (q.wide * k) / 1000 + (q.held?.kind === 'bolts' ? 0.002 * k : 0); r0 = ((lid ? q.s.a / k - 26 : q.s.a / k - 34) * k) / 1000; }
      if (!section) return [x0, x1].flatMap((x) => ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const).map(([y, z]): V3 => [-0.0155 + fitTo * (x - m), fitTo * y * r1, fitTo * z * r1])); // not cut open: the whole face
      const grow = Math.max(0, 0.06 / fitTo - (r1 - r0)); r0 -= grow; x0 -= 0.2 * grow; x1 += 0.6 * grow; return [x0, x1].flatMap((x) => [r0, r1].map((r): V3 => [-0.0155 + fitTo * (x - m), fitTo * r, 0])); // never nearer than the camera may come
    },
    get tones() { return { insert: cutTone(M.graphite), cone: cutTone(M.cone) }; },
    /** Draw the edges of the parts in the infrared view. */
    setTrace(v: boolean) { tracing = v; if (v) trace(active()); },
    /** Where the parts are now, in the axes of the motor (m), and the shadows: true once after something has moved. */
    spans: () => active().spans(explode), get explosion() { return explode; }, takeFresh() { const v = fresh; fresh = false; return v; }, /** Something on the motor looks different now, such as letters whose font has come late. */ touch() { fresh = true; },
    /** A point on the axis (mm) in the scene, after the zoom to the new size has ended. */
    axisAt: (x: number) => { const o = overall(design); return -0.0155 + fitTo * (x / 1000 - (o.head + o.exitX) / 2000); }, get fitTo() { return fitTo; }, settle() { fit = fitTo; mid = middle(); place(); }, hold(v: boolean) { held = v; }, toWorld: (p: THREE.Vector3) => root.localToWorld(p),
    setBurnMap(v: boolean) { const was = mapMesh.visible; mapMesh.visible = v; if (v) { section = true; drawMap(); } if (v || was) show(); }, setNow(t: number) { mapU.uNow.value = t; },
    setWear(v: boolean) { wearOn = v; if (v) { section = true; show(); } setWear(); }, /** The wall now, drawn larger than it is (wearview.ts), or null for the wall as it was made. */ wear(q: Worn | null) { if (q === wearNow) return; wearNow = q; setWear(); },
    setFlowOf(v: FlowOf) { of = v; updateFlow(web); }, get bore() { return caseRi(design); },
    pickable: () => active().group,
    /** The highlight is bright at first and then almost goes, so that the material of the part can be seen. */
    select(p: PartKey | null) { if (p !== selected) hi.opacity = 0.32; selected = p; mark(); }, get selected() { return selected; },
    setSection(v: boolean) { section = v; mark3(); if (!v) { flow.visible = mapMesh.visible = false; wearOn = false; setWear(); } show(); }, get section() { return section; }, setExplode(v: boolean, jump = false) { explodeTo = v ? 1 : 0; if (jump) { explode = explodeTo; for (const m of made()) m.explode(explode); if (person.visible) standBy(); show(); } },
    /** The figure of a person beside the head end (figure.ts). `jump`: the motor takes its new size in the picture at once. */
    setFigure(v: boolean, jump = false) { if (v === person.visible) return; person.visible = v; fitTo = fitOf(design); if (jump) { fit = fitTo; mid = middle(); } place(); fresh = true; }, get person() { return person.visible; }, /** The squares of the grid, mm. */ get grid() { return gridFor(fitTo); },
    setFlow(v: boolean) { flow.visible = v; if (v) { section = true; show(); } }, get machMax() { return machMax; }, get mach() { return { X, mach }; },
    /** Burned web (mm), whether it burns, and the web of each length (`webs` of the frame). The glow is dimmed under the coloured layers, so that they can be read. */
    setWeb(y: number, b: number, of?: ArrayLike<number>) { web = y; webs = of; burning = b; active(); fresh = true; if (flow.visible) updateFlow(y); },
    /** The motor of the chief engineer (beside.ts): which one, whether the picture shows it now, how far it has burned, and where it stands. */
    setBeside(d: MotorDesign | null) { beside.set(d); stand(); fresh = true; }, pairUp(v: boolean) { if (v === pair) return false; pair = v; stand(); fresh = true; return true; }, burnBeside: beside.burn, get beside() { return beside.over; },
    refreshFlow() { updateFlow(web); },
    /** One step of what moves by itself: the zoom, the explosion, the highlight and the flow. Returns true while something does. */
    step(dt: number): boolean {
      field.shine(dim() < 1 ? 0 : burning ? 20 : BENCH, 2, 60); // hot parts: held back while the motor burns, then as in a bright room
      clock.value = (clock.value + dt) % 600;
      let busy = flow.visible || hi.opacity > 0.004; hi.opacity += (0 - hi.opacity) * (1 - Math.exp(-2.2 * dt));
      const m = middle(); if (!held && Math.abs(fit / fitTo - 1) + Math.abs(mid - m) > 1e-4) { const k = 1 - Math.exp(-7 * dt); fit += (fitTo - fit) * k; mid += (m - mid) * k; place(); busy = fresh = true; }
      if (Math.abs(explode - explodeTo) > 1e-4) { explode += (explodeTo - explode) * (1 - Math.exp(-5 * dt)); for (const q of made()) q.explode(explode); if (person.visible) standBy(); if (selected) outline.position.copy(active().parts[selected].position); busy = fresh = true; }
      if (flow.visible) {
        const p = lineGeo.attributes.position.array as Float32Array;
        streak.forEach((k, i) => {
          const v = 130 + 900 * lookup(mach, k.x); k.x += v * dt * 0.55; if (k.x > exitX) k.x = X[0];
          const x2 = Math.min(exitX, k.x + v * 0.016), th = TH[k.e], off = 0.0008;
          [k.x, x2].forEach((x, j) => { const a = lookup(low[k.e], x), r = (ways && x < L ? inLane(k.e, x, k.s * grainOd(design) / 2) : a + k.s * (lookup(rad[k.e], x) - a)) / 1000, s = k.e ? 1 : -1; p.set([x / 1000, r * Math.cos(th) + s * -Math.sin(th) * off, r * Math.sin(th) + s * Math.cos(th) * off], i * 6 + j * 3); });
        });
        lineGeo.attributes.position.needsUpdate = true;
      }
      return busy;
    },
    shadows(on: boolean) { key.castShadow = on; },
  };
}
