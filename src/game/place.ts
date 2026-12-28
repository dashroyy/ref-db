// What stands on the test range besides the test stand: an open steel shelter with a corrugated roof over the head end of the
// motor, low white concrete buildings, the instrument cabin, a white block down the range, kerbs, a fence and small things.
// All pieces of one material are one mesh, with their colours in the vertices. Lengths are in metres.
import * as THREE from 'three';
import { DAY_GRADE } from '../lib/game/seen.ts';
import { corrugated, makeKit, tinted, weather } from './kit.ts';
import { edgeAt } from './wood.ts';
import { rng, type Materials } from './materials.ts';
import type { Roof } from '../lib/game/site.ts';
import { DOOR, DOORS, HOUSES, ISLES, type Head } from '../lib/game/crew.ts';

/** Buildings that stand outside the shadow map: [x, z, half width, half depth, height]. */
export const FAR = HOUSES;

export function makePlace(scene: THREE.Scene, M: Materials) {
  const kit = makeKit(), { put, box, rod } = kit, r = rng(41), WHITE = 0xe9e8e2, OFF = 0xd9d6cc, STEEL = 0xcfd2cf, SHEET = 0xb9bfc2, PLINTH = DAY_GRADE ? 0x66645d : 0x8f8d85, DARK = 0x23282b;

  /** The shelter: posts, braces, beams and a corrugated roof that rises to the mouth. The bay beside the motor is open towards the cameras. `rolled`: it stands on rails, back from the motor. */
  const shelter = (kit: ReturnType<typeof makeKit>, ROOF: Roof, rolled: boolean) => {
    const { put, box, rod, beam } = kit, roofAt = (x: number) => ROOF.low + ((x - ROOF.x0) / (ROOF.x1 - ROOF.x0)) * (ROOF.high - ROOF.low), zp = ROOF.z - 0.28, back = ROOF.x0 + 0.4, last = ROOF.x1 - 2.82, many = Math.round((last - back) / 2.5), bays = Array.from({ length: many + 1 }, (_, i) => back + ((last - back) * i) / many), thick = rolled ? 1.4 : 1, clad = ROOF.low - 0.82;
    for (const s of [-1, 1]) {
      const xs = s < 0 ? [...bays, ROOF.x1 - 0.3] : bays; beam('steel', STEEL, [ROOF.x0 + 0.1, roofAt(ROOF.x0) - 0.17, s * zp], [ROOF.x1 - 0.06, roofAt(ROOF.x1) - 0.17, s * zp], 0.2 * thick, 0.1 * thick);
      for (const x of xs) { beam('steel', STEEL, [x, 0.02, s * zp], [x, roofAt(x) - 0.27, s * zp], 0.15 * thick, 0.15 * thick); box('steel', 0x8a8f90, 0.3 * thick, 0.025, 0.3 * thick, [x, 0.0125, s * zp]); for (const e of [-1, 1]) if (x + e * 0.75 > back - 0.1 && x + e * 0.75 < ROOF.x1) rod('steel', STEEL, [x, roofAt(x) - 0.95, s * zp], [x + e * 0.62, roofAt(x + e * 0.62) - 0.26, s * zp], 0.028); }
      for (let i = 1; i < xs.length; i++) if (s < 0 || i === 1) { const a = xs[i - 1], b = xs[i]; for (const [p, q] of [[0.16, 1], [1, 0.16]]) rod('steel', STEEL, [a, p === 1 ? roofAt(a) - 0.45 : p, s * zp + 0.03 * p], [b, q === 1 ? roofAt(b) - 0.45 : q, s * zp + 0.03 * p], 0.022 * thick); }
      if (s > 0) rod('steel', STEEL, [last, 0.57 * ROOF.low, zp], [last + 1.8, roofAt(last + 1.8) - 0.27, zp], 0.045 * thick); // the roof reaches out over the open bay on this side
      if (rolled) { box('steel', 0x6d6a64, ROOF.x1 - ROOF.x0 + 9, 0.05, 0.07, [(ROOF.x0 + ROOF.x1 + 9) / 2, 0.025, s * zp]); beam('steel', STEEL, [ROOF.x0 + 0.1, 0.3, s * zp], [ROOF.x1 - 0.1, 0.3, s * zp], 0.2, 0.14); for (const x of xs) for (const e of [-0.24, 0.24]) put('steel', new THREE.CylinderGeometry(0.12, 0.12, 0.07, 18).rotateX(Math.PI / 2), DARK, [x + e, 0.17, s * zp]); } // the rails that it runs on, its sill and its wheels
    }
    for (let x = ROOF.x0 + 0.1; x < ROOF.x1; x += 1.2) beam('steel', 0xa9adab, [x, roofAt(x) - 0.085, -ROOF.z + 0.05], [x, roofAt(x) - 0.085, ROOF.z - 0.05], 0.1, 0.05);
    beam('steel', 0xa9adab, [ROOF.x1 - 0.05, roofAt(ROOF.x1) - 0.085, -ROOF.z + 0.05], [ROOF.x1 - 0.05, roofAt(ROOF.x1) - 0.085, ROOF.z - 0.05], 0.1, 0.05);
    { const y = ROOF.low - 0.3, h = ROOF.x0 + 2.3; beam('steel', 0xc8a02a, [ROOF.x0 + 0.3, y, 0.55], [ROOF.x1 - 0.67, ROOF.high - 0.48, 0.55], 0.18 * thick, 0.09 * thick); box('steel', 0xc8a02a, 0.34 * thick, 0.2 * thick, 0.2 * thick, [h, y - 0.06, 0.55]); rod('steel', DARK, [h, y - 0.12, 0.55], [h, y - 0.67, 0.55], 0.008 * thick); } // a crane rail with its hoist
    const slope = Math.atan2(ROOF.high - ROOF.low, ROOF.x1 - ROOF.x0), long = Math.hypot(ROOF.high - ROOF.low, ROOF.x1 - ROOF.x0) + 0.1; put('sheet', corrugated(long, 2 * ROOF.z), SHEET, [(ROOF.x0 + ROOF.x1) / 2 - 0.03, (ROOF.low + ROOF.high) / 2, 0], [0, 0, slope]);
    put('sheet', corrugated(0.78, 2 * ROOF.z + 0.06), 0xd3d7d7, [ROOF.x1 + 0.05, ROOF.high + 0.27, 0], [0, 0, Math.PI / 2]); // boards of sheet over the mouth and along the side
    for (const s of [-1, 1]) { const m = (ROOF.x0 + ROOF.x1) / 2; put('sheet', corrugated(0.55, long).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), 0xcdd1d1, [m, (ROOF.low + ROOF.high) / 2 + 0.17, s * (ROOF.z + 0.02)], [0, 0, slope]); }
    { const far = last - back + 0.1; put('sheet', corrugated(clad, far), SHEET, [ROOF.x0 + 0.3 + far / 2, 0.4 + clad / 2, -ROOF.z + 0.12], [Math.PI / 2, Math.PI / 2, 0]); put('sheet', corrugated(clad, 2 * zp), SHEET, [back - 0.12, 0.4 + clad / 2, 0], [0, 0, Math.PI / 2]); } // cladding on the back and on the far side
  };

  // ---- the buildings ----
  const house = ([x, z, w, d, h]: readonly number[], doors: number[], panes: [number, number][], lip = 0.16) => {
    box('wall', 0xb4b3ab, 2 * w + 2 * lip, 0.17, 2 * d + 2 * lip, [x, h + 0.085, z]); const f = z + d, open = DOORS.some((q) => HOUSES[q.house][0] === x), back = open ? DOOR.deep + 0.2 : 0; box('wall', WHITE, 2 * w, h, 2 * d - back, [x, h / 2, z - back / 2]); box('wall', PLINTH, 2 * w + 0.05, 0.28, 2 * d + 0.025 - back, [x, 0.14, z - 0.0125 - back / 2 + (open ? 0 : 0.025)]);
    if (open) { // a front with holes for the doors, and a passage behind it: people walk in, and aside (lib/game/crew.ts)
      const edge = [x - w, ...[...doors].sort((a, b) => a - b).flatMap((t) => [x + t - 0.475, x + t + 0.475]), x + w]; for (let i = 0; i < edge.length; i += 2) { const a = edge[i], b = edge[i + 1], m = (a + b) / 2; box('wall', WHITE, b - a, h, 0.2, [m, h / 2, f - 0.1]); box('wall', PLINTH, b - a + (i && i + 2 < edge.length ? 0 : 0.025), 0.28, 0.025, [m + (!i ? -0.0125 : i + 2 < edge.length ? 0 : 0.0125), 0.14, f + 0.0125]); }
      for (const t of doors) box('wall', WHITE, 0.95, h - 2.06, 0.2, [x + t, (h + 2.06) / 2, f - 0.1]); for (const e of [-1, 1]) { box('wall', WHITE, 0.16, h, DOOR.deep, [x + e * (w - 0.08), h / 2, f - 0.2 - DOOR.deep / 2]); box('wall', PLINTH, 0.025, 0.28, DOOR.deep + 0.2, [x + e * (w + 0.0125), 0.14, f - 0.1 - DOOR.deep / 2]); } }
    for (const t of doors) { if (!open) box('steel', 0x4f5f63, 0.95, 2.02, 0.06, [x + t, 1.05, f + 0.01]); box('steel', 0x9a9d99, 1.09, 0.07, 0.1, [x + t, 2.1, f + 0.02]); if (!open) box('steel', DARK, 0.05, 0.14, 0.05, [x + t + 0.36, 1.02, f + 0.06]); else { box('steel', 0x9a9d99, 0.34, 0.05, 0.2, [x + t, 2.36, f + 0.1]); box('wall', WHITE, 0.24, 0.05, 0.12, [x + t, 2.31, f + 0.11]); } }
    for (const [t, wide] of panes) { box('steel', 0x9a9d99, wide + 0.12, 0.66, 0.05, [x + t, h - 0.86, f + 0.01]); box('pane', 0x0c1114, wide, 0.54, 0.03, [x + t, h - 0.86, f + 0.035]); }
    rod('steel', 0x9a9d99, [x + w - 0.18, 0.2, f + 0.06], [x + w - 0.18, h, f + 0.06], 0.045);
  };
  house(FAR[0], [-4.4, 4.6], [[-1.9, 1.6], [0.9, 1.6]]); house(FAR[1], [2.1], [[-1.3, 1.2]]); house(FAR[2], [0], []); house(FAR[4], [-1.1], [[0.75, 1.5]], 0.12);
  box('wall', OFF, 5.2, 0.5, 2.6, [-1.6, 2.9, -32.2]); box('steel', 0xa9adab, 0.9, 0.7, 0.7, [-6.4, 3.02, -31.2]); box('steel', 0xa9adab, 0.62, 0.5, 0.26, [-10.9, 0.85, -8.0]); rod('steel', 0xa9adab, [-13.6, 0, -8.4], [-13.6, 4.6, -8.4], 0.035); // plant on the roof, the air conditioner of the cabin, and its aerial
  { const [x, z, w, d, h] = FAR[3]; box('wall', 0xd8d6cd, 2 * w, h - 0.12, 2 * d, [x, h / 2 + 0.06, z]); box('wall', 0x9b998f, 2 * w + 0.5, 0.12, 2 * d + 0.4, [x, 0.06, z]); } // the white block, on its foot
  box('wall', 0xa8a69c, 1.5, 0.42, 1.0, [-9.6, 0.21, -6.6]); // the lid of a cable pit

  // ---- the end of the range: a row of barriers across it ----
  const bar = new THREE.Shape(([[-0.3, 0], [0.3, 0], [0.3, 0.12], [0.14, 0.3], [0.09, 0.85], [-0.09, 0.85], [-0.14, 0.3], [-0.3, 0.12]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  for (let i = 0; i < 6; i++) put('wall', new THREE.ExtrudeGeometry(bar, { depth: 2.7, bevelEnabled: false }), i % 3 === 1 ? 0xbdb9ac : 0xa9a699, [31.5 + 0.08 * (i % 2), 0, -8 + 2.86 * i], [0, 0.03 * (r() - 0.5), 0]);

  // ---- kerbs round the strip of grass ----
  for (const { x: kx, z: kz, w: kw, d: kd, r: kr } of ISLES) { const R = kr + 0.06, runs: [number, number, number][] = [], arc = 2 * Math.PI * R, around = 4 * kw + 4 * kd + arc, pieces = Math.round(around / 0.305);
  for (let i = 0; i < pieces; i++) { let s = ((i + 0.5) / pieces) * around; const q = arc / 4, sides = [2 * kw, q, 2 * kd, q, 2 * kw, q, 2 * kd, q]; let k = 0; while (s > sides[k]) s -= sides[k++]; const f = s / sides[k], a = f * Math.PI / 2, cx = [0, kw, 0, kw, 0, -kw, 0, -kw][k], cz = [0, kd, 0, -kd, 0, -kd, 0, kd][k];
    runs.push(k === 0 ? [-kw + s, kd + R, 0] : k === 4 ? [kw - s, -kd - R, 0] : k === 2 ? [kw + R, kd - s, Math.PI / 2] : k === 6 ? [-kw - R, -kd + s, Math.PI / 2] : [cx + R * [0, Math.sin(a), 0, Math.cos(a), 0, -Math.sin(a), 0, -Math.cos(a)][k], cz + R * [0, Math.cos(a), 0, -Math.sin(a), 0, -Math.cos(a), 0, Math.sin(a)][k], [0, a, 0, Math.PI / 2 + a, 0, a, 0, Math.PI / 2 + a][k]]); }
  runs.forEach(([x, z, a], i) => box('wall', [0xaaa79b, 0xa39f92, 0xb2afa4][Math.floor(i / 3) % 3], 0.312 - (i % 3 ? 0 : 0.018), 0.10, 0.115, [kx + x, 0.035, kz + z], [0, a, 0])); }

  // ---- a fence in front of the wood, and small things ----
  for (let a = -2.75; a < -0.10; ) { const e = edgeAt(a) - 6.5, x = 4 + e * Math.cos(a), z = e * Math.sin(a), b = a + 2.9 / e, e2 = edgeAt(b) - 6.5, x2 = 4 + e2 * Math.cos(b), z2 = e2 * Math.sin(b), t = Math.atan2(z - z2, x2 - x), l = Math.hypot(x2 - x, z2 - z); box('wall', 0x8d8577, 0.13, 1.25, 0.13, [x, 0.6, z], [0, t, 0]); for (const y of [0.55, 1.05]) box('wall', 0x9a9284, l, 0.11, 0.045, [(x + x2) / 2, y + 0.03 * (r() - 0.5), (z + z2) / 2], [0, t, 0]); a = b; }
  for (const [x, z] of [[7.6, -5.0], [18.6, -6.9], [-5.6, 5.6], [24.6, 9.4]]) { put('steel', new THREE.CylinderGeometry(0.035, 0.13, 0.62, 14), 0xd8481a, [x, 0.33, z]); put('steel', new THREE.CylinderGeometry(0.068, 0.092, 0.13, 14), 0xf0efe9, [x, 0.40, z]); box('steel', 0xd8481a, 0.34, 0.03, 0.34, [x, 0.015, z]); } // cones
  box('steel', 0xb01c12, 0.5, 0.72, 0.28, [-9.6, 0.78, -6.6]); rod('steel', 0xb8bcbc, [27.5, 0, -14.6], [27.5, 5.2, -14.6], 0.035); // the fire point, and the pole of the wind sock

  const g = kit.done(), add = (geo: THREE.BufferGeometry, m: THREE.Material, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o); return o; };
  const clean = weather(0), rusty = weather(1); clean.repeat.set(0.5, 0.5);
  // by night a small lamp burns over each door that people use: it lights the wall round it, and its own glass
  const porch = { value: 0 }, porchLight = /* glsl */ `if (uPorch > 0.0) { ${DOORS.map((q) => `{ vec3 l = vAt - vec3(${q.x.toFixed(2)}, 2.27, ${(q.z + 0.3).toFixed(2)}); float d2 = dot(l, l) + 0.02; reflectedLight.directDiffuse += uPorch * (step(abs(l.x), 0.13) * step(abs(l.y - 0.04), 0.03) * step(-0.27, l.z) * vec3(5.0, 4.0, 2.6) + diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * (smoothstep(0.12, -0.30, l.y) * 0.30 / (d2 * sqrt(d2) + 0.10) + step(-0.35, l.z) * 0.11 / (1.0 + 0.10 * d2))); }`).join(' ')} }`;
  const more = <T extends THREE.MeshStandardMaterial>(m: T, key: string, code: string, end = '', side = ''): T => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, q) => { was.call(m, s, q); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vFace = abs(normal); vFace = step(max(vFace.x, max(vFace.y, vFace.z)), vFace);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vFace;').replace('diffuseColor.rgb *= vTint;', `diffuseColor.rgb *= vTint; ${code}`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${side}`).replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${end}`); }; m.customProgramCacheKey = () => key; return m; };
  const wall = more(tinted(new THREE.MeshStandardMaterial({ map: clean, roughness: 0.9, normalMap: M.maps.gritN, normalScale: new THREE.Vector2(0.10, 0.10) })), 'wall', /* glsl */ `{ float run = texture2D(map, vec2((vAt.x + vAt.z) * 0.61, vAt.y * 0.035 + 0.3)).r, spot = texture2D(map, vAt.xy * 0.13 + vAt.z * 0.07).r, up = vFace.y, low = smoothstep(0.60 + 1.5 * (spot - 0.85), 0.0, vAt.y) * (1.0 - up);
      diffuseColor.rgb *= 1.0 - ${DAY_GRADE ? '0.55' : '0.30'} * smoothstep(0.96, 0.74, run) * (1.0 - up); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.60, 0.48), low); }`, porchLight), // rain runs down it in streaks, and the foot of a wall is dirty and green
    steel = tinted(new THREE.MeshStandardMaterial({ map: rusty, roughness: 0.55, metalness: 0.05 })), pane = tinted(new THREE.MeshStandardMaterial({ roughness: 0.08, metalness: 0, emissive: 0xffb45e, emissiveIntensity: 0 })), paneWas = pane.onBeforeCompile,
    sheet = more(tinted(Object.assign(new THREE.MeshStandardMaterial({ map: clean, roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide }), { defines: { STANDARD: '', THIN: '0.3' } })), 'sheet', '', '{ float under = smoothstep(0.2, 0.8, -inverseTransformDirection(normal, viewMatrix).y); reflectedLight.indirectDiffuse *= 1.0 - 0.62 * under; reflectedLight.indirectSpecular *= 1.0 - 0.75 * under; }',
      'vec3 out_ = inverseTransformDirection(normal, viewMatrix); if (dot(out_ * vFace, cameraPosition - vAt) < 0.0) { normal = -normal; out_ = -out_; } if (vFace.y > 0.5 && cameraPosition.y < vAt.y) normal = normalize((viewMatrix * vec4(mix(vec3(0.0, -1.0, 0.0), out_, 0.25), 0.0)).xyz);'); // which side of a wave is seen follows from where the camera stands: for a wave seen edge-on the computer guesses, and it glitters. From below the waves are drawn flatter, or lamps that stand higher than the roof would light their flanks.
  { const p = g.pane.attributes.position, t = g.pane.attributes.uv; for (let i = 0; i < p.count; i += 36) { const b = new THREE.Box3(); for (let k = i; k < i + 36; k++) b.expandByPoint(new THREE.Vector3().fromBufferAttribute(p, k)); for (let k = i; k < i + 36; k++) t.setXY(k, (p.getX(k) - b.min.x) / (b.max.x - b.min.x), (p.getY(k) - b.min.y) / (b.max.y - b.min.y) + 0.5 + i / 18); } } // 0 to 1 across each pane and up it, and which pane it is: a box has 36 corners
  const heads = { value: Array.from({ length: 6 }, () => new THREE.Vector4(-9, 0, 0, 0)) }; // who stands behind a pane and looks out: which pane, m from its middle, the top of the head, m, and 1 with a hard hat
  // what is seen through a lit window: a lamp under the ceiling, the wall behind it, dark things in front of that, a bar in the middle, and a blind that hangs lower in some than in others
  pane.onBeforeCompile = (s, q) => { paneWas.call(pane, s, q); s.uniforms.uHeads = heads; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoom;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoom; uniform vec4 uHeads[6];').replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
      { float id = floor(vRoom.y * 0.5), drop = id < 0.5 ? 0.86 : id < 1.5 ? 1.10 : id < 2.5 ? 0.36 : 0.80, x = vRoom.x, y = vRoom.y - 2.0 * id - 0.5, px = fwidth(y) + 1e-4, room = (0.16 + 0.50 * smoothstep(0.1, 0.95, y)) * (0.65 + 0.55 * sin(2.6 * x + 1.7 * id));
        room = mix(room, 0.03, smoothstep(px, -px, y - (0.20 + 0.16 * step(0.55, fract(1.7 * x + 0.37 * id)) + 0.05 * step(0.6, fract(5.3 * x))))); room += 1.9 * smoothstep(0.045 + px, 0.03, abs(y - 0.90)) * step(abs(x - 0.45), 0.27);
        for (int i = 0; i < 6; i++) { vec4 h = uHeads[i]; if (abs(h.x - id) > 0.25) continue; vec2 q = vec2((x - 0.5) * (id < 1.5 ? 1.6 : id < 2.5 ? 1.2 : 1.5) - h.y, 1.37 + 0.54 * y - h.z); float e = 0.54 * px / 0.09, a = length((q + vec2(0.0, 0.112)) / vec2(0.078, 0.112)), b = length((q + vec2(0.0, 0.53)) / vec2(0.235, 0.23)), c = max(abs(q.x) / 0.054, abs(q.y + 0.26) / 0.08), d = h.w > 0.5 ? max(length((q + vec2(0.0, 0.075)) / vec2(0.10, 0.10)), (-q.y - 0.075) / 0.075 + 1.0) : 9.0; room *= 1.0 - 0.95 * smoothstep(1.0 + e, 1.0 - e, min(min(a, b), min(c, d))); }
        float slat = mix(0.62, 0.45 + 0.35 * sin(y * 130.0), smoothstep(0.03, 0.012, px)); room = mix(room, slat * (0.42 + 0.25 * y), smoothstep(-px, px, y - drop)); room *= 1.0 - 0.95 * smoothstep(0.018 + px, 0.012, abs(x - 0.5)); totalEmissiveRadiance *= room; }`); }; pane.customProgramCacheKey = () => 'pane';
  { const was = wall.onBeforeCompile; wall.onBeforeCompile = (s, q) => { was.call(wall, s, q); s.uniforms.uPorch = porch; s.fragmentShader = s.fragmentShader.replace('varying vec3 vAt, vFace;', 'uniform float uPorch;\nvarying vec3 vAt, vFace;'); }; }
  add(g.wall, wall, false); add(g.steel, steel); add(g.pane, pane, false); const thinDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); // a thin sheet would throw a shadow on itself
  let over: THREE.Mesh[] = [];

  // the wind sock: five rings of cloth that hang when it is calm and stand out in a wind
  const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.27, 1.9, 12, 10, true).rotateZ(Math.PI / 2).translate(-0.95, 0, 0), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 })); sock.position.set(27.5, 5.05, -14.6); scene.add(sock); const flat = sock.geometry.attributes.position.array.slice() as Float32Array;
  sock.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBand;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvBand = uv.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBand;').replace('#include <map_fragment>', 'diffuseColor.rgb = fract(vBand * 2.5) > 0.5 ? vec3(0.72, 0.70, 0.64) : vec3(0.80, 0.16, 0.03);'); };
  // grass: dense on the strips, longer round posts and in corners, and weeds in the joints of the slabs
  const grass: number[][] = [], shrubs = [[9.7, 8.3, 0.5], [10.9, 7.1, 0.72], [12.6, 8.8, 0.7], [16.5, 7.4, 0.95], [21.5, 9.2, 0.85], [-14.6, -7.6, 0.8]];
  for (const { x, z, w, d, r: e } of ISLES) for (let i = 0; i < 60 * (w + e) * (d + e) * (z > 0 ? 1.8 : 1.3); i++) { const u = (r() * 2 - 1) * (w + e), v = (r() * 2 - 1) * (d + e); if (Math.hypot(Math.max(0, Math.abs(u) - w), Math.max(0, Math.abs(v) - d)) < e - 0.06) grass.push([x + u, z + v, 0.08 + 0.08 * r() + (r() < 0.04 ? 0.16 * r() : 0), 0.35 * r() ** 2 + (r() < 0.04 ? 0.5 : 0)]); }
  for (const [x, z] of [[14.5, -12.6], [-9, -11], [-5, 10.5], [27.5, -14.6], ...[-6.6, -3.8, -0.9, 2, 4.8, 7.7].map((q) => [31.2, q])]) for (let i = 0; i < 14; i++) grass.push([x + 0.8 * (r() - 0.5), z + 0.8 * (r() - 0.5), 0.14 + 0.22 * r(), 0.7 * r()]);
  for (let i = 0; i < 110; i++) { const a = r() < 0.5, k = Math.floor(r() * 8), x = a ? -10.05 + 4.25 * k : -10 + 34 * r(), z = a ? -4.4 + 13 * r() : -4.4 + 4.3333 * Math.floor(r() * 4); if (Math.hypot(x - 1, z) > 3.2 && !(x > 0 && Math.abs(z) < 3)) grass.push([x + 0.02 * (r() - 0.5), z + 0.02 * (r() - 0.5), 0.05 + 0.08 * r() ** 2, 0.8 * r()]); }
  return {
    wall, steel, sheet, grass, shrubs,
    /** Puts the shelter up, in the size and at the place that the motor on the stand needs. */
    shelter(roof: Roof, rolled: boolean) { for (const o of over) { scene.remove(o); o.geometry.dispose(); } const k = makeKit(); shelter(k, roof, rolled); const q = k.done(); over = [add(q.steel, steel), add(q.sheet, sheet)]; over[1].customDepthMaterial = thinDepth; },
    /** Lights behind the windows, 0–1, and the lamps over the doors. */
    lit(k: number) { pane.emissiveIntensity = 1.9 * k; porch.value = k > 0.5 ? k * k : 0; }, porch,
    /** Who looks out of the windows. */
    look(list: readonly Head[]) { heads.value.forEach((v, i) => { const q = list[i]; if (q) v.set(q.pane, q.x, q.who.tall - q.down, q.who.hat); else v.x = -9; }); },
    /** Turn the wind sock into the wind, m/s. */
    wind(v: THREE.Vector3) {
      const w = Math.hypot(v.x, v.z), rise = Math.min(1, w / 7), p = sock.geometry.attributes.position; let y = 0, x = 0; const at: [number, number, number][] = []; for (let i = 0; i <= 10; i++) { const sag = -(1 - rise) * 1.45 * Math.min(1, 0.35 + i / 9); at.push([x, y, sag]); x += 0.19 * Math.cos(sag); y += 0.19 * Math.sin(sag); }
      for (let i = 0; i < p.count; i++) { const s = Math.min(10, Math.max(0, Math.round(-flat[3 * i] / 0.19))), [cx, cy, a] = at[s], h = flat[3 * i + 1]; p.setXYZ(i, cx - h * Math.sin(a), cy + h * Math.cos(a), flat[3 * i + 2]); } p.needsUpdate = true; sock.geometry.computeVertexNormals(); sock.rotation.y = Math.atan2(-v.z, v.x || 1e-6);
    },
  };
}
