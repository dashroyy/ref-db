// The design studio: the motor in a dark room under large soft lights, with a cutaway, an exploded view, the burn-back
// a one-dimensional flow view, a map of when each part of the charge burns, and the wear of the throat.
import * as THREE from 'three';
import { buildMotor, domeOf, nozzlePath, overall, piecesOf, sizeOf, wallAt, wearAt, SECTION, FULL, type Motor, type PartKey, type Pt } from './geometry.ts';
import { dropView, glowing, makeField } from './views.ts';
import { gasTemp } from '../lib/game/heat.ts';
import { pressureRatio } from '../lib/nozzle.ts';
import { clock, dress, faces, ownMaterials, type Materials } from './materials.ts';
import { endInsulOf, grainOd, machAt, portRadii, propOf, caseRi, type MotorDesign } from '../lib/game/motor.ts';

/** Light for the reflections: soft boxes in a dark room, made into an environment map. */
export function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), box = (w: number, h: number, p: [number, number, number], c: number, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: 0x07090c, side: THREE.BackSide })));
  box(11, 2.6, [0, 6.2, 3.4], 0xfff4e6, 7.5); box(12, 1.1, [0, 1.6, 8], 0xdfe9f5, 1.6); // the key: a long box above
  box(1.2, 6, [-7.5, 1.5, 3.5], 0xbfd8ff, 5); box(1.0, 6, [8, 1.2, -1.5], 0xffd9bd, 5); // edges
  box(10, 0.5, [0, 0.6, -8], 0x9fc4ff, 3); box(13, 4, [0, -4.4, 5.4], 0xaab8c4, 1.4); box(12, 0.5, [0, -1.2, 8], 0xbfd4ea, 3.5); // from the floor in front, so that the underside of the case shows its shape
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.012).texture; g.dispose();
  s.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material)?.dispose(); });
  return t;
}

/** The rainbow scale of analysis software (Google's Turbo, a polynomial fit). */
export const turbo = (x: number): [number, number, number] => {
  const t = Math.min(1, Math.max(0, x)), p = (...c: number[]) => Math.min(1, Math.max(0, c.reduceRight((a, v) => a * t + v, 0)));
  return [p(0.1357, 4.6154, -42.6603, 132.1311, -152.9424, 59.2864), p(0.0914, 2.1942, 4.843, -14.185, 4.2773, 2.8296), p(0.1067, 12.6419, -60.582, 110.3628, -89.9031, 27.3482)];
};

export type FlowOf = 'mach' | 'temp' | 'press';
/** Exaggeration of the wear, so that a millimetre can be seen. */
export const WEAR_X = 8;

export function makeStudio(first: MotorDesign, shared: Materials, env: THREE.Texture) {
  const field = makeField(), M = ownMaterials(shared); glowing(M.cone, field); glowing(M.graphite, field); faces(M, 0.16);
  const HORIZON = 0x141e28, scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.85; scene.background = new THREE.Color(HORIZON); scene.fog = new THREE.Fog(HORIZON, 3.2, 10.5);
  const key = new THREE.SpotLight(0xfff1e0, 52, 0, 0.42, 1, 2); key.position.set(-1.6, 3.6, 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0002; key.shadow.normalBias = 0.004; key.shadow.camera.near = 1; key.shadow.camera.far = 9; key.shadow.radius = 5;
  const rim = new THREE.SpotLight(0xc4d8f0, 16, 0, 0.3, 1, 2); rim.position.set(1.6, 1.0, -3.4);
  scene.add(key, key.target, rim, rim.target, new THREE.HemisphereLight(0xaec4dc, 0x1c2228, 0.42)); // the last one fills the shadows softly

  // The floor carries its own grid: 100 mm, and a stronger line each 500 mm. The lines keep their width and fade before they run together
  const gridU = { value: 1 }, floorM = new THREE.MeshStandardMaterial({ color: 0x0f151c, roughness: 0.62, metalness: 0, envMapIntensity: 0.22 });
  floorM.onBeforeCompile = (q) => {
    q.uniforms.uGrid = gridU; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = position.xy;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec2 vFlat; uniform float uGrid; float rule(vec2 p, float px){ vec2 w = max(fwidth(p), 1e-6), d = abs(fract(p - 0.5) - 0.5) / w; vec2 l = (1.0 - smoothstep(px - 0.6, px + 0.6, d)) * smoothstep(0.32, 0.08, w); return max(l.x, l.y); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec2 p = vFlat / uGrid; float far = smoothstep(6.5, 0.6, length(vFlat)); totalEmissiveRadiance += far * (vec3(0.015, 0.023, 0.030) * rule(p * 10.0, 0.5) + vec3(0.028, 0.046, 0.058) * rule(p * 2.0, 0.7)); }');
  };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), floorM);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.36; floor.receiveShadow = true; scene.add(floor);
  // a soft horizon: the room is a little lighter where the floor ends
  const room = new THREE.Mesh(new THREE.SphereGeometry(18, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uView: { value: 0 }, uC: { value: new THREE.Color(HORIZON) } }, vertexShader: 'varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uC; uniform float uView; varying float vY; void main(){ if (uView > 0.5) { gl_FragColor = vec4(uView < 1.5 ? 4.0 : 0.0, 0.0, 0.0, 1.0); return; } gl_FragColor = vec4(uC * mix(1.15, 0.32, smoothstep(0.0, 0.6, vY)), 1.0); }' })); floor.renderOrder = 1; room.renderOrder = 2; scene.add(room); // last, so that what the motor hides is not drawn twice

  let design = first, cut!: Motor, whole!: Motor; const root = new THREE.Group(); root.position.x = -0.1; scene.add(root);

  // Flow: Mach number on the two cut faces, and streaks that move with it
  let path: Pt[] = [], throatX = 0, exitX = 0, L = 0; const X: number[] = Array(162).fill(0);
  const axes = () => { ({ path, throatX, exitX } = nozzlePath(design)); L = design.grainLength / 2; for (let i = 0; i <= 70; i++) X[i] = -L + (2 * L * i) / 70; for (let i = 0; i <= 90; i++) X[71 + i] = path[0][0] + 0.01 + ((exitX - path[0][0] - 0.01) * i) / 90; };
  axes();
  const wall = (x: number) => wallAt(path, x);
  const TH = [SECTION.from, SECTION.to], flowGeo = new THREE.BufferGeometry(), cols = 2, n = X.length;
  flowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * cols * 2 * 3), 3)); flowGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * cols * 2 * 3), 3));
  const fi: number[] = []; for (let s = 0; s < 2; s++) for (let i = 0; i < n - 1; i++) { const q = (s * n + i) * 2; fi.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } flowGeo.setIndex(fi);
  const flow = new THREE.Group(), sheet = new THREE.Mesh(flowGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })); sheet.renderOrder = 1;
  const S = 220, lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(S * 6), 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })); lines.frustumCulled = false; lines.renderOrder = 2;
  flow.add(sheet, lines); flow.visible = false; root.add(flow);
  const streak = Array.from({ length: S }, (_, i) => ({ x: X[0] + ((exitX - X[0]) * ((i * 0.618) % 1)), s: 0.06 + 0.88 * ((i * 0.377) % 1), e: i % 2 }));
  let mach: number[] = [], rad: number[][] = [], machMax = 3, of: FlowOf = 'mach';
  /** How far along the colour scale a Mach number is: Mach itself on a square-root scale, or the temperature or pressure it goes with. */
  const tint = (m: number) => (of === 'mach' ? Math.sqrt(m / machMax) : of === 'temp' ? (gasT(m) - gasT(machMax)) / (gasT(0) - gasT(machMax)) : pressureRatio(m, propOf(design).gamma)), gasT = (m: number) => gasTemp(m, propOf(design));
  const lookup = (a: number[], x: number) => { let i = X.findIndex((v) => v >= x); if (i <= 0) i = 1; const k = Math.min(1, Math.max(0, (x - X[i - 1]) / (X[i] - X[i - 1]))); return a[i - 1] + k * (a[i] - a[i - 1]); };
  const updateFlow = (y: number) => {
    const R = grainOd(design) / 2, A = Array.from({ length: 360 }, (_, i) => (i * Math.PI) / 180), rs = portRadii(design.port, y, A, R, 1), portArea = rs.reduce((s, r) => s + (r * r * Math.PI) / 360, 0);
    const ends = portRadii(design.port, y, TH, R, 1);
    mach = X.map((x) => (x <= L ? machAt(design, { portArea, f: (x + L) / (2 * L) }) : machAt(design, { area: Math.PI * wall(x) ** 2, downstream: x > throatX })));
    rad = TH.map((_, e) => X.map((x) => (x <= L ? ends[e] : wall(x)) - 0.4)); machMax = Math.max(...mach);
    const p = flowGeo.attributes.position.array as Float32Array, c = flowGeo.attributes.color.array as Float32Array, col = new THREE.Color();
    TH.forEach((th, e) => X.forEach((x, i) => {
      const rgb = turbo(tint(mach[i])); col.setRGB(...rgb, THREE.SRGBColorSpace);
      [0, rad[e][i]].forEach((r, j) => { const q = ((e * n + i) * 2 + j) * 3; p.set([x / 1000, (r / 1000) * Math.cos(th), (r / 1000) * Math.sin(th)], q); c.set([col.r * 0.9, col.g * 0.9, col.b * 0.9], q); });
    }));
    flowGeo.attributes.position.needsUpdate = flowGeo.attributes.color.needsUpdate = true; flowGeo.computeBoundingSphere();
  };

  // Burn map: the two cut faces of the charge, coloured by the time at which the flame arrives
  const times = new THREE.DataTexture(new Float32Array(768), 256, 3, THREE.RedFormat, THREE.FloatType); times.minFilter = times.magFilter = THREE.NearestFilter;
  const mapU = { uTimes: { value: times }, uNow: { value: 0 }, uEnd: { value: 8 } }, mapGeo = new THREE.BufferGeometry(), mapM = new THREE.ShaderMaterial({ uniforms: mapU, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec2 aR, aE; varying vec2 vR, vE; void main(){ vR = aR; vE = aE; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `uniform sampler2D uTimes; uniform float uNow, uEnd; varying vec2 vR, vE;
      float at(float u, int row){ float x = clamp(u, 0.0, 1.0) * 255.0; int i = int(floor(x)); return mix(texelFetch(uTimes, ivec2(i, row), 0).r, texelFetch(uTimes, ivec2(min(i + 1, 255), row), 0).r, fract(x)); }
      vec3 turbo(float t){ vec4 a = vec4(1.0, t, t * t, t * t * t); vec2 b = a.zw * a.z; return clamp(vec3(dot(a, vec4(0.1357, 4.6154, -42.6603, 132.1311)) + dot(b, vec2(-152.9424, 59.2864)), dot(a, vec4(0.0914, 2.1942, 4.843, -14.185)) + dot(b, vec2(4.2773, 2.8296)), dot(a, vec4(0.1067, 12.6419, -60.582, 110.3628)) + dot(b, vec2(-89.9031, 27.3482))), 0.0, 1.0); }
      void main(){ float t = at(vR.x, vR.y > 0.5 ? 1 : 0), e = min(vE.x, vE.y); if (t > 0.0 && e < 1.0) t = min(t, max(1e-3, at(e, 2))); // the flame comes from the port, or from a burning end
        if (t < uNow || t <= 0.0) discard; float s = t / 0.5, d = abs(fract(s - 0.5) - 0.5) / max(fwidth(s), 1e-4); vec3 c = pow(turbo(0.06 + 0.88 * (floor(s) + 0.5) / max(1.0, uEnd / 0.5)), vec3(2.2)); gl_FragColor = vec4(mix(vec3(0.01), c * 0.85, smoothstep(0.4, 1.4, d)), 1.0); }` });
  const mapMesh = new THREE.Mesh(mapGeo, mapM); mapMesh.visible = false; mapMesh.renderOrder = 1; root.add(mapMesh);
  /** `timeOf` turns a burned web (mm) into the time of the flame (s). */
  const setMap = (timeOf: (y: number) => number, end: number) => {
    const R = grainOd(design) / 2, ys = Array.from({ length: 81 }, (_, i) => (R * i) / 80), a = times.image.data as unknown as Float32Array, rows = ys.map((y) => portRadii(design.port, y, TH, R, 1));
    TH.forEach((_, e) => { for (let i = 0; i < 256; i++) { const r = (R * i) / 255, k = rows.findIndex((q) => q[e] >= r - 1e-6); const y = k <= 0 ? 0 : ys[k - 1] + ((ys[k] - ys[k - 1]) * (r - rows[k - 1][e])) / Math.max(1e-9, rows[k][e] - rows[k - 1][e]); a[e * 256 + i] = k === 0 ? 0 : k < 0 ? end : Math.max(1e-3, timeOf(y)); } });
    for (let i = 0; i < 256; i++) a[512 + i] = timeOf((R * i) / 255);
    times.needsUpdate = true; mapU.uEnd.value = end; const p: number[] = [], q: number[] = [], w: number[] = [], ix: number[] = [], cuts = piecesOf(design), ends = design.ends ?? 0;
    TH.forEach((th, e) => cuts.forEach(([x0, x1]) => { const o = p.length / 3; [x0, x1].forEach((x) => [0, R - 0.2].forEach((r) => { p.push(x / 1000, (r / 1000) * Math.cos(th), (r / 1000) * Math.sin(th)); q.push(r / R, e); w.push(ends === 2 ? (x - x0) / R : 1e3, ends ? (x1 - x) / R : 1e3); })); ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }));
    mapGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); mapGeo.setAttribute('aR', new THREE.Float32BufferAttribute(q, 2)); mapGeo.setAttribute('aE', new THREE.Float32BufferAttribute(w, 2)); mapGeo.setIndex(ix); mapGeo.computeBoundingSphere();
  };

  // Wear: the material that has gone, in red on the cut faces, and the nozzle as it was drawn, as a line
  const wearGeo = new THREE.BufferGeometry(), wear = new THREE.Group(), wearLine = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x9be7f5 })); let wearOn = false, wearNow = 0;
  wear.add(new THREE.Mesh(wearGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.16, 0.08), side: THREE.DoubleSide, transparent: true, opacity: 0.8 })), wearLine); wear.visible = false; root.add(wear);
  const setWear = () => {
    const k = wearOn ? wearNow * WEAR_X : 0; cut.setWear(k); wear.visible = wearOn; if (!wearOn) return;
    const at = wearAt(design, path, throatX, k), p: number[] = [], ix: number[] = [], l: number[] = [], m = 60, x0 = throatX - 36 * sizeOf(design);
    TH.forEach((th, e) => { for (let i = 0; i <= m; i++) { const x = x0 + ((exitX - x0) * i) / m, r = wall(x), o = (e * (m + 1) + i) * 2; for (const v of [r, r + at(x)]) p.push(x / 1000, (v / 1000) * Math.cos(th), (v / 1000) * Math.sin(th)); if (i < m) { ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } if (i) { const q = p.length - 6, u = q - 6; l.push(p[u], p[u + 1], p[u + 2], p[q], p[q + 1], p[q + 2]); } } });
    wearGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); wearGeo.setIndex(ix); wearGeo.computeBoundingSphere(); wearLine.geometry.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); wearLine.geometry.computeBoundingSphere();
  };

  // highlight of the selected part
  const outline = new THREE.Group(); root.add(outline);
  const hi = new THREE.MeshBasicMaterial({ color: 0x4fb3c6, transparent: true, opacity: 0.2, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  // Sizes: lines for the overall length and diameter
  const size = new THREE.Group(), lineM = new THREE.LineBasicMaterial({ color: 0xdfe9ef }), dims = new THREE.LineSegments(new THREE.BufferGeometry(), lineM); size.add(dims); size.visible = false; root.add(size);
  const at = { length: new THREE.Vector3(), dia: new THREE.Vector3() };
  const setSize = () => {
    const o = overall(design), k = sizeOf(design), x0 = o.head / 1000, x1 = o.exitX / 1000, r = o.dia / 2000, y = -r - 0.045 * k, p: number[] = [], t = 0.018 * k;
    p.push(x0, y, 0, x1, y, 0, x0, y - t, 0, x0, -0.05 * k, 0, x1, y - t, 0, x1, -design.exitD / 2000, 0); const xd = x1 + 0.07 * k; p.push(xd, -r, 0, xd, r, 0, xd - t, r, 0, xd + t, r, 0, xd - t, -r, 0, xd + t, -r, 0);
    dims.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); dims.geometry.computeBoundingSphere();
    at.length.set((x0 + x1) / 2, y, 0); at.dia.set(xd, 0, 0);
  };
  // any size of motor fills the same part of the picture, and the squares of the grid stay 100 mm
  let fit = 1, fitTo = 1, mid = 0, held = false; const middle = () => { const o = overall(design); return (o.head + o.exitX) / 2000; }, place = () => { root.scale.setScalar(fit); gridU.value = fit; root.position.x = -0.0155 - fit * mid; };

  let selected: PartKey | null = null, explode = 0, explodeTo = 0, section = true, web = 0, bare = false; // bare: the stress view takes the place of the motor
  const active = () => (section ? cut : whole);
  const mark = () => {
    dropView(root); outline.clear();
    if (!selected || bare) return;
    const g = active().parts[selected];
    g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return; const c = (m as THREE.InstancedMesh).isInstancedMesh ? m.clone() : new THREE.Mesh(m.geometry); c.position.copy(m.position); (c as THREE.Mesh).material = hi; c.castShadow = false; c.renderOrder = 3; outline.add(c); });
    outline.position.copy(g.position);
  };
  const show = () => { cut.group.visible = section && !bare; whole.group.visible = !section && !bare; mark(); };
  const load = (d: MotorDesign) => {
    design = d; for (const m of [cut, whole]) if (m) { dropView(m.group); root.remove(m.group); m.dispose(); }
    const o = overall(d); fitTo = Math.min(1.253 / (o.length / 1000), 0.5 / (o.dia / 1000)); if (d === first) { fit = fitTo; mid = middle(); } place(); setSize(); dress(M, d);
    axes(); cut = buildMotor(d, M, SECTION); whole = buildMotor(d, M, FULL); root.add(cut.group, whole.group); web = 0; if (explode > 1e-3) { cut.explode(explode); whole.explode(explode); }
    field.shape(grainOd(d) / 2, d.caseOd / 2, caseRi(d) - endInsulOf(d), domeOf(d).x, path[0][0], exitX, domeOf(d).depth, wall); updateFlow(0); setWear(); show();
  };
  load(first);
  return {
    scene, root, field, load, setMap, size: at, get mass() { return cut.mass; }, get fit() { return fit; }, setSizes(v: boolean) { size.visible = v; },
    /** Hide the motor: the stress view (stress.ts) draws its own model. */
    setBare(v: boolean) { bare = v; if (v) section = true; show(); },
    /** A point on the axis (mm) in the scene, after the zoom to the new size has ended. */
    axisAt: (x: number) => { const o = overall(design); return -0.0155 + fitTo * (x / 1000 - (o.head + o.exitX) / 2000); }, get fitTo() { return fitTo; }, settle() { fit = fitTo; mid = middle(); place(); }, hold(v: boolean) { held = v; }, toWorld: (p: THREE.Vector3) => root.localToWorld(p),
    setBurnMap(v: boolean) { mapMesh.visible = v; if (v) { section = true; show(); } }, setNow(t: number) { mapU.uNow.value = t; },
    setWear(v: boolean) { wearOn = v; if (v) { section = true; show(); } setWear(); }, wear(k: number) { if (Math.abs(k - wearNow) < 0.004 && k > 0) return; wearNow = k; setWear(); },
    setFlowOf(v: FlowOf) { of = v; updateFlow(web); }, get bore() { return caseRi(design); },
    pickable: () => active().group,
    /** The highlight is bright at first and then almost goes, so that the material of the part can be seen. */
    select(p: PartKey | null) { if (p !== selected) hi.opacity = 0.32; selected = p; mark(); }, get selected() { return selected; },
    setSection(v: boolean) { section = v; if (!v) { flow.visible = mapMesh.visible = false; wearOn = false; setWear(); } show(); }, get section() { return section; }, setExplode(v: boolean) { explodeTo = v ? 1 : 0; },
    setFlow(v: boolean) { flow.visible = v; if (v) { section = true; show(); } }, get machMax() { return machMax; }, get mach() { return { X, mach }; },
    /** Burned web (mm) and whether it burns. The glow is dimmed under the coloured layers, so that they can be read. */
    setWeb(y: number, b: number) { web = y; const dim = wearOn || flow.visible || mapMesh.visible ? 0.06 : 1; field.u.uGlowK.value = dim === 1 ? 0.10 : 0; cut.setWeb(y, b * dim); whole.setWeb(y, b); if (flow.visible) updateFlow(y); },
    refreshFlow() { updateFlow(web); },
    step(dt: number) {
      clock.value = (clock.value + dt) % 600;
      hi.opacity += (0 - hi.opacity) * (1 - Math.exp(-2.2 * dt));
      const m = middle(); if (!held && Math.abs(fit / fitTo - 1) + Math.abs(mid - m) > 1e-4) { const k = 1 - Math.exp(-7 * dt); fit += (fitTo - fit) * k; mid += (m - mid) * k; place(); }
      if (Math.abs(explode - explodeTo) > 1e-4) { explode += (explodeTo - explode) * (1 - Math.exp(-5 * dt)); cut.explode(explode); whole.explode(explode); if (selected) outline.position.copy(active().parts[selected].position); }
      if (flow.visible) {
        const p = lineGeo.attributes.position.array as Float32Array;
        streak.forEach((k, i) => {
          const v = 130 + 900 * lookup(mach, k.x); k.x += v * dt * 0.55; if (k.x > exitX) k.x = X[0];
          const x2 = Math.min(exitX, k.x + v * 0.016), th = TH[k.e], off = 0.0008;
          [k.x, x2].forEach((x, j) => { const r = (k.s * lookup(rad[k.e], x)) / 1000, s = k.e ? 1 : -1; p.set([x / 1000, r * Math.cos(th) + s * -Math.sin(th) * off, r * Math.sin(th) + s * Math.cos(th) * off], i * 6 + j * 3); });
        });
        lineGeo.attributes.position.needsUpdate = true;
      }
    },
    shadows(on: boolean) { key.castShadow = on; },
  };
}
