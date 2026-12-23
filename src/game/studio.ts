// The design studio: the motor in a dark room under large soft lights, with a cutaway, an exploded view, the burn-back
// and a one-dimensional flow view.
import * as THREE from 'three';
import { buildMotor, nozzlePath, SECTION, FULL, type PartKey } from './geometry.ts';
import type { Materials } from './materials.ts';
import { grainOd, machAt, portRadii, type MotorDesign } from '../lib/game/motor.ts';

/** Light for the reflections: soft boxes in a dark room, made into an environment map. */
export function studioEnvironment(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), box = (w: number, h: number, p: [number, number, number], c: number, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: 0x07090c, side: THREE.BackSide })));
  box(11, 2.6, [0, 6.2, 3.4], 0xfff4e6, 11); box(12, 1.1, [0, 1.6, 8], 0xdfe9f5, 2); // the key: a long box above
  box(1.2, 6, [-7.5, 1.5, 3.5], 0xbfd8ff, 5); box(1.0, 6, [8, 1.2, -1.5], 0xffd9bd, 5); // edges
  box(10, 0.5, [0, 0.6, -8], 0x9fc4ff, 3); box(8, 1.4, [0, -5, 4], 0x3c5068, 1.6);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.012).texture; g.dispose();
  s.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material)?.dispose(); });
  return t;
}

/** The rainbow scale of analysis software (Google's Turbo, a polynomial fit). */
export const turbo = (x: number): [number, number, number] => {
  const t = Math.min(1, Math.max(0, x)), p = (...c: number[]) => Math.min(1, Math.max(0, c.reduceRight((a, v) => a * t + v, 0)));
  return [p(0.1357, 4.6154, -42.6603, 132.1311, -152.9424, 59.2864), p(0.0914, 2.1942, 4.843, -14.185, 4.2773, 2.8296), p(0.1067, 12.6419, -60.582, 110.3628, -89.9031, 27.3482)];
};

export function makeStudio(design: MotorDesign, M: Materials, env: THREE.Texture) {
  const scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.85; scene.background = new THREE.Color(0x05070a); scene.fog = new THREE.Fog(0x05070a, 5, 13);
  const key = new THREE.SpotLight(0xfff1e0, 95, 0, 0.3, 1, 2); key.position.set(-1.6, 3.6, 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0002; key.shadow.normalBias = 0.004; key.shadow.camera.near = 1; key.shadow.camera.far = 9; key.shadow.radius = 5;
  const rim = new THREE.SpotLight(0xc4d8f0, 9, 0, 0.26, 1, 2); rim.position.set(1.6, 1.0, -3.4);
  scene.add(key, key.target, rim, rim.target);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshPhysicalMaterial({ color: 0x080b10, roughness: 0.6, metalness: 0, envMapIntensity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.36; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(8, 80, 0x30424f, 0x182028); grid.position.y = -0.3595; (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.5; scene.add(grid);

  const cut = buildMotor(design, M, SECTION), whole = buildMotor(design, M, FULL), root = new THREE.Group();
  root.add(cut.group, whole.group); root.position.x = -0.1; scene.add(root);

  // Flow: Mach number on the two cut faces, and streaks that move with it
  const { path, throatX, exitX } = nozzlePath(design), L = design.grainLength / 2, X: number[] = [];
  for (let i = 0; i <= 70; i++) X.push(-L + (2 * L * i) / 70);
  for (let i = 0; i <= 90; i++) X.push(L + 24.01 + ((exitX - L - 24.01) * i) / 90);
  const wall = (x: number) => { for (let i = 1; i < path.length; i++) if (x <= path[i][0]) { const [a, b] = [path[i - 1], path[i]], k = Math.max(0, (x - a[0]) / (b[0] - a[0])); return a[1] + k * (b[1] - a[1]); } return path[path.length - 1][1]; };
  const TH = [SECTION.from, SECTION.to], flowGeo = new THREE.BufferGeometry(), cols = 2, n = X.length;
  flowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * cols * 2 * 3), 3)); flowGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * cols * 2 * 3), 3));
  const fi: number[] = []; for (let s = 0; s < 2; s++) for (let i = 0; i < n - 1; i++) { const q = (s * n + i) * 2; fi.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } flowGeo.setIndex(fi);
  const flow = new THREE.Group(), sheet = new THREE.Mesh(flowGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })); sheet.renderOrder = 1;
  const S = 220, lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(S * 6), 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })); lines.frustumCulled = false; lines.renderOrder = 2;
  flow.add(sheet, lines); flow.visible = false; root.add(flow);
  const streak = Array.from({ length: S }, (_, i) => ({ x: X[0] + ((exitX - X[0]) * ((i * 0.618) % 1)), s: 0.06 + 0.88 * ((i * 0.377) % 1), e: i % 2 }));
  let mach: number[] = [], rad: number[][] = [], machMax = 3;
  const lookup = (a: number[], x: number) => { let i = X.findIndex((v) => v >= x); if (i <= 0) i = 1; const k = Math.min(1, Math.max(0, (x - X[i - 1]) / (X[i] - X[i - 1]))); return a[i - 1] + k * (a[i] - a[i - 1]); };
  const updateFlow = (y: number) => {
    const R = grainOd(design) / 2, A = Array.from({ length: 360 }, (_, i) => (i * Math.PI) / 180), rs = portRadii(design.port, y, A, R, 1), portArea = rs.reduce((s, r) => s + (r * r * Math.PI) / 360, 0);
    const ends = portRadii(design.port, y, TH, R, 1);
    mach = X.map((x) => (x <= L ? machAt(design, { portArea, f: (x + L) / (2 * L) }) : machAt(design, { area: Math.PI * wall(x) ** 2, downstream: x > throatX })));
    rad = TH.map((_, e) => X.map((x) => (x <= L ? ends[e] : wall(x)) - 0.4)); machMax = Math.max(...mach);
    const p = flowGeo.attributes.position.array as Float32Array, c = flowGeo.attributes.color.array as Float32Array, col = new THREE.Color();
    TH.forEach((th, e) => X.forEach((x, i) => {
      const rgb = turbo(Math.sqrt(mach[i] / machMax)); col.setRGB(...rgb, THREE.SRGBColorSpace);
      [0, rad[e][i]].forEach((r, j) => { const q = ((e * n + i) * 2 + j) * 3; p.set([x / 1000, (r / 1000) * Math.cos(th), (r / 1000) * Math.sin(th)], q); c.set([col.r * 0.9, col.g * 0.9, col.b * 0.9], q); });
    }));
    flowGeo.attributes.position.needsUpdate = flowGeo.attributes.color.needsUpdate = true; flowGeo.computeBoundingSphere();
  };
  updateFlow(0);

  // highlight of the selected part
  const outline = new THREE.Group(); root.add(outline);
  const hi = new THREE.MeshBasicMaterial({ color: 0x4fb3c6, transparent: true, opacity: 0.2, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  let selected: PartKey | null = null, explode = 0, explodeTo = 0, section = true, web = 0;
  const active = () => (section ? cut : whole);
  const mark = () => {
    outline.clear();
    if (!selected) return;
    const g = active().parts[selected];
    g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return; const c = (m as THREE.InstancedMesh).isInstancedMesh ? m.clone() : new THREE.Mesh(m.geometry); (c as THREE.Mesh).material = hi; c.castShadow = false; c.renderOrder = 3; outline.add(c); });
    outline.position.copy(g.position);
  };
  const show = () => { cut.group.visible = section; whole.group.visible = !section; mark(); };
  show();
  return {
    scene, root, length: (cut.exitX - cut.headX),
    pickable: () => active().group,
    select(p: PartKey | null) { selected = p; mark(); }, get selected() { return selected; },
    setSection(v: boolean) { section = v; if (!v) flow.visible = false; show(); }, setExplode(v: boolean) { explodeTo = v ? 1 : 0; },
    setFlow(v: boolean) { flow.visible = v; if (v) { section = true; show(); } }, get machMax() { return machMax; }, get mach() { return { X, mach }; },
    setWeb(y: number) { if (Math.abs(y - web) < 0.02 && y !== 0) return; web = y; const b = y > 0.05 ? 1 : 0; cut.setWeb(y, b); whole.setWeb(y, b); if (flow.visible) updateFlow(y); },
    refreshFlow() { updateFlow(web); },
    step(dt: number) {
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
