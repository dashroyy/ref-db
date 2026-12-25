// The surfaces of the machine hall. The light of the hall comes from its lamps and from the daylight in the roof, so it is worked out once as an environment. What stands close
// takes light away: a map of the floor, made on the graphics card from what stands on it, says how much of the roof each place sees, and all that is near the floor reads it too.
// The sun comes through the glass strips in the roof: where its light falls is worked out from the strips, and only what stands in it throws a shadow.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { noise, normalMap, texture } from '../materials.ts';
import { drawLabels } from './decals.ts';
import { HALL } from '../../lib/game/hallplan.ts';
import type { Stuff } from './kit.ts';

// Any material that defines SUN_THROUGH lets only that share of the first directional light through. For all others the text is as it was
{ const C = THREE.ShaderChunk, was = 'getDirectionalLightInfo( directionalLight, directLight );', made = C.lights_fragment_begin.replace(was, `${was}\n#if defined( SUN_THROUGH ) && UNROLLED_LOOP_INDEX == 0\n directLight.color *= SUN_THROUGH;\n#endif`); if (made === C.lights_fragment_begin) console.error('hall: three.js has changed'); C.lights_fragment_begin = made; }

export type Surface = ReturnType<typeof makeSurface>;
/** Heights of the hall, m: the glass strips lie in the roof, `wide` across and `long` along, one in each bay of `bay` m. */
export const ROOF = { eaves: 7.6, glass: 9.1, bay: 6, wide: 2.0, long: 3.4, rows: [-4.4, 6.4] } as const;
const DEEP = 3.2; // m above the floor: what is higher takes no light from it

export function makeSurface() {
  const S = 256, dirt = noise(S, 5, 5, 71), fine = noise(S, 44, 3, 72), run = noise(S, 7, 4, 73, 0.25), nor = normalMap(fine, S, 1.4), n8 = nor.image.data as Uint8Array; nor.dispose();
  const tile = texture(S, (i) => [dirt[i], 0.6 * fine[i] + 0.4 * run[i], n8[4 * i] / 255, n8[4 * i + 1] / 255]); tile.anisotropy = 8; // wide patches; fine grain with runs; its slope
  const u = { uTile: { value: tile }, uSunTo: { value: new THREE.Vector3(0.3, 1, 0.3).normalize() }, uUnder: { value: null as THREE.Texture | null }, uUnderAt: { value: new THREE.Vector4(0, 0, 1, 1) }, uDim: { value: 1 } };
  const HEAD = /* glsl */ `uniform sampler2D uTile, uUnder; uniform vec3 uSunTo; uniform vec4 uUnderAt; uniform float uDim;
    float sunThrough(vec3 P){ vec3 q = P + uSunTo * ((${ROOF.glass.toFixed(2)} - P.y) / max(uSunTo.y, 0.05)); float soft = 0.03 + 0.012 * (${ROOF.glass.toFixed(2)} - P.y), x = abs(fract(q.x / ${ROOF.bay}.0) - 0.5) * ${ROOF.bay}.0 - ${(ROOF.long / 2).toFixed(2)}, s = 0.0; ${ROOF.rows.map((z) => `s = max(s, smoothstep(soft, -soft, abs(q.z - (${z.toFixed(2)})) - ${(ROOF.wide / 2).toFixed(2)}));`).join(' ')} /* the bars of the glass */ float b = abs(fract((q.x + 0.4) / 0.85) - 0.5) * 0.85, c = abs(q.z - (q.z > 1.0 ? ${ROOF.rows[1].toFixed(2)} : ${ROOF.rows[0].toFixed(2)})); return s * smoothstep(soft, -soft, x) * smoothstep(0.02 - soft, 0.02 + soft, b) * smoothstep(0.02 - soft, 0.02 + soft, c); }
    float underAt(vec2 p){ vec2 q = (p - uUnderAt.xy) / uUnderAt.zw; return all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0))) ? texture2D(uUnder, q).r : 1.0; }
    float roomAt(vec3 P){ float d = min(P.z - (${HALL.z0.toFixed(1)}), ${HALL.z1.toFixed(1)} - P.z); return mix(0.70, 1.0, smoothstep(-0.4, 4.6, d)) * mix(0.62, 1.0, smoothstep(-0.2, 2.4, P.y + 1.2 * smoothstep(1.0, 5.0, d))) * mix(1.0, 0.72, smoothstep(5.2, 7.6, P.y)); } // less light comes to the foot of the walls, and none from above the lamps
    #define SUN_THROUGH sunThrough(vHall)\n`;
  /** Give a lit material the light of the hall. `kit`: its colour and its roughness lie in its vertices. */
  const take = <T extends THREE.MeshStandardMaterial>(m: T, kit = false, more = { head: '', map: '', after: '', vertex: ['', ''] }): T => {
    const was = m.onBeforeCompile, key = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
    m.onBeforeCompile = (s, r) => {
      was.call(m, s, r); Object.assign(s.uniforms, u, m.userData.more ?? {});
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vHall, vHallN; ${kit ? 'attribute vec4 tint; varying vec4 vTint;' : ''} ${more.vertex[0]}`).replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 w = vec4(transformed, 1.0); vec3 n = objectNormal;\n#ifdef USE_INSTANCING\n w = instanceMatrix * w; n = mat3(instanceMatrix) * n;\n#endif\n vHall = (modelMatrix * w).xyz; vHallN = mat3(modelMatrix) * n; } ${kit ? 'vTint = vec4(tint.rgb * tint.rgb, tint.a);' : ''} ${more.vertex[1]}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vHall, vHallN; ${kit ? 'varying vec4 vTint;' : ''} ${HEAD} ${more.head}`)
        .replace('#include <map_fragment>', kit ? /* glsl */ `vec4 wear_ = texture2D(uTile, vNormalMapUv); vec4 wide_ = texture2D(uTile, vNormalMapUv * 0.23 + 0.31); diffuseColor.rgb *= vTint.rgb * (0.955 + 0.13 * (wide_.r - 0.35)) * mix(0.72, 1.0, smoothstep(0.0, 0.34, vHall.y + 0.22 * (wear_.r - 0.5))); // a little grey where hands and brooms do not come
          ${more.map}` : `#include <map_fragment>\n${more.map}`)
        .replace('#include <roughnessmap_fragment>', kit ? 'float roughnessFactor = clamp(vTint.a * (0.74 + 0.36 * wear_.g + 0.34 * wide_.r), 0.05, 1.0);' : '#include <roughnessmap_fragment>')
        .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
          { vec3 n = normalize(vHallN); float low = smoothstep(1.5, 0.0, vHall.y), a = mix(1.0, underAt(vHall.xz + n.xz * 0.16), low * mix(1.0, 0.55, max(n.y, 0.0))); a *= mix(1.0, 0.80, max(-n.y, 0.0)) * roomAt(vHall); reflectedLight.indirectDiffuse *= a * uDim; reflectedLight.indirectSpecular *= mix(1.0, a, 0.7) * uDim;
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= mix(1.0, a, 0.7) * uDim;
          #endif
          } ${more.after}`);
    };
    m.customProgramCacheKey = () => `${key}|hall${kit ? 1 : 0}${m.userData.key ?? ''}`; m.needsUpdate = true; return m;
  };
  const labels = drawLabels(), lit = (o: THREE.MeshStandardMaterialParameters) => take(new THREE.MeshStandardMaterial({ normalMap: tile, ...o }), true), M = {
    body: lit({ metalness: 0, normalScale: new THREE.Vector2(0.05, 0.05) }), metal: lit({ metalness: 1, normalScale: new THREE.Vector2(0.05, 0.05) }),
    glow: Object.assign(new THREE.MeshBasicMaterial(), { onBeforeCompile: (s: THREE.WebGLProgramParametersWithUniforms) => { s.uniforms.uDim = u.uDim; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; varying vec3 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = tint.rgb * tint.rgb * tint.a * 12.0;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlow; uniform float uDim;').replace('#include <map_fragment>', 'diffuseColor.rgb = vGlow * mix(0.35, 1.0, uDim);'); }, customProgramCacheKey: () => 'hallglow' }),
    glass: take(new THREE.MeshStandardMaterial({ normalMap: tile, normalScale: new THREE.Vector2(0, 0), metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }), true, { head: '', map: '', after: 'diffuseColor.a = clamp(diffuseColor.a + 0.6 * dot(reflectedLight.indirectSpecular + reflectedLight.directSpecular, vec3(0.33)), 0.0, 1.0);', vertex: ['', ''] }),
  } as unknown as Record<Stuff, THREE.Material>;
  M.mark = take(new THREE.MeshStandardMaterial({ map: labels, metalness: 0, roughness: 0.5, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  // the slope of the grain lies in blue and alpha of the tile, where a normal map has red and green
  const slope = <T extends THREE.Material>(m: T): T => { const was = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/texture2D\( normalMap, vNormalMapUv \)\.xyz/g, 'vec3(wear_.ba, 1.0)')); }; return m; }; for (const m of [M.body, M.metal, M.glass]) slope(m);

  // ---- how much of the roof each place of the floor sees ----
  const size = [1, 1], tall = () => new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), low = tall(), high = tall(), raw = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false }), done = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false });
  const heightM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float h; void main(){ vec4 p = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n p = modelMatrix * p; h = p.y; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(h, 0.0, 0.0, 1.0); }' });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, DEEP), V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: V, fragmentShader, uniforms, depthTest: false, depthWrite: false }));
  const seenU = { tLow: { value: low.texture }, tHigh: { value: high.texture }, uSize: { value: new THREE.Vector2() } }, seen = pass(/* glsl */ `uniform sampler2D tLow, tHigh; uniform vec2 uSize; varying vec2 vUv;
    void main(){ ivec2 q = ivec2(gl_FragCoord.xy); float turn = float((((q.x + q.y) & 3) << 2) + (q.x & 3)) / 16.0, sum = 0.0; // rays by the cosine, as the light of a roof falls on a floor: each point of a square of 4 × 4 looks another way
      for (int i = 0; i < 14; i++) { float k = (float(i) + fract(turn * 7.0 + 0.5)) / 14.0, a = (float(i) * 0.618034 + turn) * 6.2831853, s = sqrt(k), c = sqrt(1.0 - k); vec2 d = vec2(cos(a), sin(a)) * s / max(c, 0.12); float open_ = 1.0;
        for (int j = 0; j < 11; j++) { float y = ${DEEP.toFixed(1)} * pow((float(j) + 0.6) / 11.0, 1.7); vec2 p = vUv + d * y / uSize; if (any(lessThan(p, vec2(0.0))) || any(greaterThan(p, vec2(1.0)))) break; float l = texture2D(tLow, p).r, h = texture2D(tHigh, vec2(p.x, 1.0 - p.y)).r; if (h > 0.0 && y > l - 0.02 && y < h + 0.02) { open_ = 0.0; break; } } sum += open_; }
      gl_FragColor = vec4(vec3(sum / 14.0), 1.0); }`, seenU), meanU = { t: { value: raw.texture } }, mean = pass('uniform sampler2D t; varying vec2 vUv; void main(){ vec2 px = 1.0 / vec2(textureSize(t, 0)); float s = 0.0, w = 0.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { float k = exp(-0.22 * float(x * x + y * y)); s += k * texture2D(t, vUv + vec2(float(x), float(y)) * px).r; w += k; } gl_FragColor = vec4(vec3(s / w), 1.0); }', meanU);
  u.uUnder.value = done.texture;
  /** Kit metal of which only one side of a place along x is there: what a tool has cut away is gone. `side` 1: what lies below that x stays. */
  const cut = (uCut: { value: number }, side: 1 | -1, metalness = 1) => { const m = new THREE.MeshStandardMaterial({ normalMap: tile, normalScale: new THREE.Vector2(0, 0), metalness }); m.userData.more = { uCut }; m.userData.key = `cut${side}`; return slope(take(m, true, { head: 'uniform float uCut; varying float vAlong;', map: `if (vAlong ${side > 0 ? '>' : '<'} uCut) discard;`, after: '', vertex: ['varying float vAlong;', 'vAlong = transformed.x;'] })); };
  return {
    u, M, take, tile, cut,
    /** Look at what stands on the floor between x0 … x1 and z0 … z1, and work out what the floor sees. `root`: all that counts, without floor, walls and roof. */
    under(r: THREE.WebGLRenderer, root: THREE.Object3D, x0: number, x1: number, z0: number, z1: number) {
      const w = Math.round((x1 - x0) * 18), h = Math.round((z1 - z0) * 18); if (size[0] !== w || size[1] !== h) { size[0] = w; size[1] = h; for (const t of [low, high, raw, done]) t.setSize(w, h); } u.uUnderAt.value.set(x0, z0, x1 - x0, z1 - z0); seenU.uSize.value.set(x1 - x0, z1 - z0);
      const list: THREE.Object3D[] = [], stage = new THREE.Scene(); stage.matrixWorldAutoUpdate = false; root.updateWorldMatrix(true, true); root.traverseVisible((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.castShadow) list.push(m); }); stage.children = list; stage.overrideMaterial = heightM;
      const was = r.getRenderTarget(), C = new THREE.Color(), al = r.getClearAlpha(), auto = r.shadowMap.needsUpdate; r.getClearColor(C); r.shadowMap.needsUpdate = false; r.setClearColor(0, 0); Object.assign(cam, { left: x0, right: x1, top: -z0, bottom: -z1, near: 0, far: DEEP }); cam.updateProjectionMatrix();
      // from above the highest thing over each place wins, and z runs down in that picture; from below it is the lowest, and z runs up
      cam.up.set(0, 0, -1); cam.position.set(0, DEEP, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); r.setRenderTarget(high); r.clear(); r.render(stage, cam);
      Object.assign(cam, { top: z1, bottom: z0 }); cam.updateProjectionMatrix(); cam.up.set(0, 0, 1); cam.position.set(0, 0, 0); cam.lookAt(0, 1, 0); cam.updateMatrixWorld(); r.setRenderTarget(low); r.clear(); r.render(stage, cam);
      r.setRenderTarget(raw); seen.render(r); r.setRenderTarget(done); mean.render(r); r.setRenderTarget(was); r.setClearColor(C, al); r.shadowMap.needsUpdate = auto; stage.children = [];
    },
    low, high, done,
  };
}

/** The hall as metal mirrors it: rows of lamps under a pale roof, daylight from the strips and from the windows, and the darker machines at the height of the eye. */
export function hallLight(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene(), made: THREE.Mesh[] = [], box = (w: number, h: number, d: number, at: [number, number, number], c: number, k: number, side: THREE.Side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side })); m.position.set(...at); s.add(m); made.push(m); };
  const face = (w: number, h: number, at: [number, number, number], turn: [number, number, number], c: number, k: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...at); m.rotation.set(...turn); s.add(m); made.push(m); };
  box(44, 9.4, 21, [0, 3.35, 0.4], 0xb9bcbb, 0.40, THREE.BackSide); face(44, 21, [0, -1.33, 0.4], [-Math.PI / 2, 0, 0], 0xa8a7a2, 0.42); face(44, 21, [0, 7.9, 0.4], [Math.PI / 2, 0, 0], 0x9da2a4, 0.24);
  for (const z of [-4.6, 6.2]) for (let i = -3; i <= 3; i++) face(3.4, 2.0, [6 * i, 7.8, z], [Math.PI / 2, 0, 0], 0xdcebff, 9); // the glass in the roof
  for (const z of [-1.9, 3.1]) for (let i = -7; i <= 7; i++) face(1.5, 0.34, [3 * i, 5.6, z], [Math.PI / 2, 0, 0], 0xfff3e2, 26); // the lamps
  for (let i = -3; i <= 3; i++) { face(4.2, 1.5, [6 * i, 2.7, -9.6], [0, 0, 0], 0xcfe2f8, 2.6); face(4.2, 1.5, [6 * i, 3.4, 10.7], [0, 0, 0], 0xcfe2f8, 1.8); } // the windows
  for (const [x, z, w, h] of [[-13, -7, 6, 2.1], [-5, -7.4, 4, 1.8], [6, -7.2, 7, 2.3], [15, -7, 4, 1.7], [-10, 8, 5, 2], [1, 8.4, 6, 1.7], [11, 8, 5, 2.4]] as const) box(w, h, 1.4, [x, -1.33 + h / 2, z], 0x4b5256, 0.30);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.01, 0.1, 60).texture; g.dispose(); for (const m of made) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } return t;
}
