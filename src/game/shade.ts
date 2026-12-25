// Shade close to things, for the two higher qualities. Two things that a photograph has and a plain picture lacks:
// - Contact: where two parts come close, less of the sky reaches them. Before the picture, the solid parts are drawn once at half its size (their
//   slopes and distances), and how much of the sky each point sees is worked out from that. The lit materials read it while they are drawn, and it takes
//   away light of the sky and of the surroundings only: no lamp, no flame, no smoke and no glow. So nothing dark can lie round the motor or over the fire.
// - Soft shadows: the sun is a disc and a floodlight is a pair of heads, so the edge of a shadow is sharp where a thing touches the ground and widens with the
//   distance from it. The sun has two maps: one of the whole stand, and a finer one round the motor for the close views. The widths follow from the size of the light.
// The maps are drawn again only when something has moved (`stale`), as before.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const taken = new WeakSet<THREE.Material>(); // each material belongs to one scene
const V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', FAR = 60; // m, up to which the half-size picture knows distances
const PACK = /* glsl */ `vec2 two(float v){ v = clamp(v, 0.0, 1.0) * 65535.0; float h = floor(v / 256.0); return vec2(h, floor(v - 256.0 * h)) / 255.0; } float one(vec2 v){ return (floor(v.x * 255.0 + 0.5) * 256.0 + floor(v.y * 255.0 + 0.5)) / 65535.0; }`;

/** The sky that a point sees, in `r`, and the share of the floodlight that reaches it, in `g`; `ba` is its distance. Along a few lines through the point on the screen the highest thing on both sides is found, and the open angle between them counts by the cosine to the surface
 * (Jimenez and others, Practical Realtime Strategies for Accurate Indirect Occlusion, 2016). Every point of a square of 4 × 4 looks along other lines, and the next pass takes their mean. */
const SEEN = /* glsl */ `uniform sampler2D tN, tZ, tLamp; uniform mat4 uProj, uInv, uCam, uLampM; uniform vec2 uPx; uniform vec4 uLamp; uniform float uR; varying vec2 vUv; ${PACK}
  vec3 at(vec2 uv){ float d = textureLod(tZ, uv, 0.0).r; vec4 p = uInv * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  void main(){ gl_FragColor = vec4(1.0); float d0 = textureLod(tZ, vUv, 0.0).r; if (d0 < 1.0) {
    vec3 P = at(vUv), N = normalize(textureLod(tN, vUv, 0.0).rgb * 2.0 - 1.0), E = normalize(-P); ivec2 q = ivec2(gl_FragCoord.xy); float turn = float((((q.x + q.y) & 3) << 2) + (q.x & 3)) / 16.0, start = float((q.y - q.x) & 3) * 0.25, ao = 1.0, lit = 1.0, z = -P.z;
    float wide = uR * uProj[1][1] * 0.5 / z, fade = smoothstep(45.0, 25.0, z); P += N * 0.0006 * z;
    if (fade > 0.0) { wide = min(wide, 0.16); float sum = 0.0;
      for (int s = 0; s < SLICES; s++) { float a = (float(s) + turn) * 3.14159265 / float(SLICES); vec2 dir = vec2(cos(a), sin(a)); vec3 D = vec3(dir, 0.0), O = D - dot(D, E) * E, A = normalize(cross(O, E)), pn = N - A * dot(N, A); float l = length(pn), cn = clamp(dot(pn, E) / max(l, 1e-4), 0.0, 1.0), n = sign(dot(O, pn)) * acos(cn); vec2 h = vec2(cos(n + 1.5707963), cos(n - 1.5707963));
        vec2 step_ = dir * vec2(uPx.x / uPx.y, 1.0) * wide;
        for (int j = 0; j < STEPS; j++) { float t = (float(j) + 0.15 + 0.85 * start) / float(STEPS); t = t * t + 1.3 * uPx.y / max(wide, 1e-4); for (int k = 0; k < 2; k++) { vec3 v = at(vUv + (k == 0 ? step_ : -step_) * t) - P; float len = length(v), c = dot(v, E) / max(len, 1e-5), w = clamp(1.6 - 1.6 * len / uR, 0.0, 1.0); if (k == 0) h.x = max(h.x, mix(h.x, c, w)); else h.y = max(h.y, mix(h.y, c, w)); } }
        float h0 = -acos(clamp(h.y, -1.0, 1.0)), h1 = acos(clamp(h.x, -1.0, 1.0)); h0 = n + max(h0 - n, -1.5707963); h1 = n + min(h1 - n, 1.5707963); sum += l * 0.25 * (2.0 * cn + 2.0 * (h0 + h1) * sin(n) - cos(2.0 * h0 - n) - cos(2.0 * h1 - n)); }
      ao = mix(1.0, clamp(sum / float(SLICES), 0.03, 1.0), fade); }
    if (uLamp.x > 0.0) { vec4 L = uLampM * uCam * vec4(P + N * (0.012 + 0.0012 * z), 1.0); vec3 m = L.xyz / L.w; if (L.w > 0.0 && all(greaterThan(m, vec3(0.0))) && all(lessThan(m, vec3(1.0)))) { // the floodlight, by the size of its heads: first what stands in the way, then how wide the edge is
        float near_ = 0.0, count = 0.0, far_ = 1.0 - m.z * uLamp.y; float turn2 = turn * 6.2831853; for (int i = 0; i < 6; i++) { float a = turn2 + float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 6.0) * uLamp.z; float d = textureLod(tLamp, m.xy + r * vec2(cos(a), sin(a)), 0.0).r; if (d < m.z - 0.00006) { near_ += 1.0 - d * uLamp.y; count++; } }
        if (count > 0.0) { float w = clamp(uLamp.w * far_ * (near_ / count / far_ - 1.0), 0.0006, uLamp.z); lit = 0.0; for (int i = 0; i < 8; i++) { float a = turn2 * 1.0 + start + float(i) * 2.399963, r = sqrt((float(i) + 0.5) / 8.0) * w; lit += step(m.z - 0.00006, textureLod(tLamp, m.xy + r * vec2(cos(a), sin(a)), 0.0).r); } lit /= 8.0; } } }
    gl_FragColor = vec4(ao, lit, two(z / ${FAR}.0)); } }`;
const MEAN = /* glsl */ `uniform sampler2D tSeen; varying vec2 vUv; ${PACK}
  void main(){ ivec2 q = ivec2(gl_FragCoord.xy), top = textureSize(tSeen, 0) - 1; vec4 own = texelFetch(tSeen, q, 0); float z = one(own.ba), sum = 0.0; vec2 s = vec2(0.0); gl_FragColor = own; if (z < 1.0) {
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec4 t = texelFetch(tSeen, clamp(q + ivec2(x, y), ivec2(0), top), 0); float w = max(0.0, 1.0 - abs(one(t.ba) - z) / (0.025 * z + 0.0004)) + 1e-4; s += w * t.rg; sum += w; } gl_FragColor = vec4(s / sum, own.ba); } }`;
/** The map of the sun with, beside each distance, the nearest one within three points of the map: with one reading a place in the open knows that nothing stands in its light, and any other how far off that is. */
const LEAST = /* glsl */ `uniform sampler2D tZ, tRow; uniform float uSide; varying vec2 vUv; ${PACK} void main(){ ivec2 q = ivec2(gl_FragCoord.xy), top = textureSize(tZ, 0) - 1; float m = 1.0; for (int i = -3; i <= 3; i++) { ivec2 k = clamp(q + (uSide > 0.5 ? ivec2(0, i) : ivec2(i, 0)), ivec2(0), top); m = min(m, uSide > 0.5 ? one(texelFetch(tRow, k, 0).ba) : texelFetch(tZ, k, 0).r); } gl_FragColor = vec4(two(texelFetch(tZ, q, 0).r), two(m)); }`;

// Direct3D wants a start value for every variable and every result, and loops with a fixed end, so each function here has one result that is set first, and one return
const HEAD = /* glsl */ `uniform sampler2D uSeen; uniform vec4 uSeenAt; vec2 seen_ = vec2(1.0);
  vec2 seenAt(float z){ vec2 s = vec2(1.0); if (uSeenAt.z > 0.5) { vec2 q = gl_FragCoord.xy * uSeenAt.xy - 0.5, f = fract(q); ivec2 i = ivec2(floor(q)), top = textureSize(uSeen, 0) - 1; float sum = 1e-6; s = vec2(1e-6); // the four points round this one that lie as far away as it does
    for (int k = 0; k < 4; k++) { ivec2 o = ivec2(k & 1, k >> 1); vec4 t = texelFetch(uSeen, clamp(i + o, ivec2(0), top), 0); float d = (floor(t.b * 255.0 + 0.5) * 256.0 + floor(t.a * 255.0 + 0.5)) * ${(FAR / 65535).toExponential(6)}, w = ((o.x > 0 ? f.x : 1.0 - f.x) * (o.y > 0 ? f.y : 1.0 - f.y) + 0.02) / (0.004 + abs(d - z) / z); s += w * t.rg; sum += w; } s /= sum; } return s; }`;
const SUN = /* glsl */ `uniform sampler2D uSunFine, uSunWide; uniform mat4 uFineM, uWideM; uniform vec4 uSunK; // uSunK: metres from the near to the far end of the maps, metres of a point in the wide and in the fine map, and the width of the sun as an angle
  float edge(bool fine, vec2 uv, float z, float h){ vec2 p = uv * (fine ? vec2(textureSize(uSunFine, 0)) : vec2(textureSize(uSunWide, 0))) - 0.5; ivec2 i = ivec2(floor(p)); vec2 f = p - vec2(i); float s = 0.0, sum = 1e-6; // a smooth tent, h points to each side
    for (int y = -2; y < 4; y++) for (int x = -2; x < 4; x++) { vec2 d = max(1.0 - abs(vec2(float(x), float(y)) - f) / h, 0.0); float k = d.x * d.y, m = 1.0; if (k > 0.0) { if (fine) m = texelFetch(uSunFine, i + ivec2(x, y), 0).r; else { vec4 t = texelFetch(uSunWide, i + ivec2(x, y), 0); m = (floor(t.r * 255.0 + 0.5) * 256.0 + floor(t.g * 255.0 + 0.5)) / 65535.0; } s += k * step(z, m); sum += k; } } return s / sum; }
  float sunShade(vec3 view, vec3 N){ float lit = 1.0; vec3 P = cameraPosition - (vec4(view, 0.0) * viewMatrix).xyz, n = (vec4(N, 0.0) * viewMatrix).xyz, a = (uWideM * vec4(P + n * 0.012, 1.0)).xyz; if (uSunK.x > 0.0 && all(greaterThan(a, vec3(0.0))) && all(lessThan(a, vec3(1.0)))) {
    vec4 t = texelFetch(uSunWide, ivec2(a.xy * vec2(textureSize(uSunWide, 0))), 0); float gap = (a.z - (floor(t.b * 255.0 + 0.5) * 256.0 + floor(t.a * 255.0 + 0.5)) / 65535.0) * uSunK.x; if (gap > 0.004) { // m to the first thing in the way. Without one there is nothing more to read
      float w = 0.6 * gap * uSunK.w; vec3 b = (uFineM * vec4(P + n * 0.004, 1.0)).xyz; vec2 e = min(b.xy, 1.0 - b.xy); bool fine = w < 3.0 * uSunK.z && min(e.x, e.y) > 0.01;
      lit = edge(fine, fine ? b.xy : a.xy, fine ? b.z - 0.0015 / uSunK.x : a.z - 0.004 / uSunK.x, clamp(w / (fine ? uSunK.z : uSunK.y), 1.8, 3.0)); } } return lit; }`;
// what the light of the sky and the surroundings loses. Light that is thrown back and forth in a corner takes on the colour of the surface, so a pale one is less dark (Jimenez and others, as above)
const LESS = (back: number) => /* glsl */ `{ float ao = mix(${back.toFixed(2)}, 1.0, seen_.x); // the first number: what ground in the sun and pale walls throw back under things, which nothing else here works out
     vec3 A = min(diffuseColor.rgb, vec3(0.9)), many = max(vec3(ao), ((ao * (2.0404 * A - 0.3324) + 0.6417 - 4.7951 * A) * ao + 2.7552 * A + 0.6903) * ao); reflectedLight.indirectDiffuse *= many;
    float so = clamp(pow(clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0) + ao, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + ao, 0.0, 1.0); reflectedLight.indirectSpecular *= so;
    #ifdef USE_CLEARCOAT
      clearcoatSpecularIndirect *= so;
    #endif
  }`;

export type Shade = ReturnType<typeof makeShade>;
/** `sun` and `lamp`: the lights whose shadows are made here while it is on. Without them the scene keeps its own shadows, and only the contact is added. */
export function makeShade(scene: THREE.Scene, lights: { sun: THREE.DirectionalLight; lamp: THREE.SpotLight } | null = null) {
  let day = false; const u = { uSeen: { value: null as THREE.Texture | null }, uSeenAt: { value: new THREE.Vector4(0.5, 0.5, 0, 0) }, uSunFine: { value: null as THREE.Texture | null }, uSunWide: { value: null as THREE.Texture | null }, uFineM: { value: new THREE.Matrix4() }, uWideM: { value: new THREE.Matrix4() }, uSunK: { value: new THREE.Vector4(55, 0.0088, 0.003, 0.0093) } };
  let on = false, stale = true, w = 0, h = 0, ultra = false; const middle = new THREE.Vector4(0, 0.8, 0, 2.6), all = new Set<THREE.Material>();
  const solids: THREE.Object3D[] = [], casters: THREE.Object3D[] = [], stage = new THREE.Scene(); stage.matrixWorldAutoUpdate = false; // a list of parts that is drawn as a scene. They stay where they belong
  const slope = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }), deep = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
  const target = (tw: number, th: number, depth: boolean, format: THREE.PixelFormat = THREE.RGBAFormat) => { const t = new THREE.WebGLRenderTarget(tw, th, { format: format as THREE.PixelFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: depth }); if (depth) { t.depthTexture = new THREE.DepthTexture(tw, th, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; } return t; };
  let T: Record<'pre' | 'raw' | 'mean', THREE.WebGLRenderTarget> | null = null, S: Record<'fine' | 'wide' | 'row' | 'least' | 'lamp', THREE.WebGLRenderTarget> | null = null;
  const full = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines: Record<string, number> = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: V, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }));
  const seenU = { tN: { value: null as THREE.Texture | null }, tZ: { value: null as THREE.Texture | null }, tLamp: { value: null as THREE.Texture | null }, uProj: { value: new THREE.Matrix4() }, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Matrix4() }, uLampM: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uLamp: { value: new THREE.Vector4() }, uR: { value: 0.45 } }, meanU = { tSeen: { value: null as THREE.Texture | null } }, leastU = { tZ: { value: null as THREE.Texture | null }, tRow: { value: null as THREE.Texture | null }, uSide: { value: 0 } };
  const seen = full(SEEN, seenU, { SLICES: 2, STEPS: 3 }), mean = full(MEAN, meanU), least = full(LEAST, leastU);
  const wideC = new THREE.OrthographicCamera(-9, 9, 7, -7, 5, 60), fineC = new THREE.OrthographicCamera(-1, 1, 1, -1, 5, 60), lampC = new THREE.PerspectiveCamera(42, 1, 4, 30), BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

  // a mirror draws the scene from another place, for which nothing was worked out
  let eye: THREE.Camera | null = null; scene.onBeforeRender = (_r, _s, c) => { u.uSeenAt.value.z = c === eye ? 1 : 0; }; scene.onAfterRender = (_r, _s, c) => { if (c !== eye) u.uSeenAt.value.z = eye ? 1 : 0; };
  /** A lit material reads the shade while this is on. When it is off, the material is as it was. */
  const take = (m: THREE.MeshStandardMaterial) => {
    if (taken.has(m)) return; taken.add(m); all.add(m); const was = m.onBeforeCompile, named = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey : () => was.toString(); m.addEventListener('dispose', () => all.delete(m));
    m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, u); if (!on) return; // three.js keeps the uniforms of the shader that it built last, also when it goes back to an older one
      let L = THREE.ShaderChunk.lights_fragment_begin; if (lights) { L = L.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX == 0\n if ( directLight.color.r + directLight.color.g + directLight.color.b > 0.0 ) directLight.color *= dot( geometryNormal, directLight.direction ) > 0.0 ? sunShade( vViewPosition, nonPerturbedNormal ) : 0.0;\n#endif').replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight );\n#if UNROLLED_LOOP_INDEX == 0\n directLight.color *= seen_.y;\n#endif'); }
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${lights ? SUN : ''}`).replace('#include <lights_fragment_begin>', `seen_ = seenAt(vViewPosition.z);\n${L}`).replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${LESS(lights ? 0.3 : 0)}`); };
    m.customProgramCacheKey = () => `${named.call(m)}${on ? `|shade${lights ? 1 : 0}` : ''}`; m.needsUpdate = true;
  };
  const gather = () => { solids.length = casters.length = 0; scene.traverseVisible((o) => { const m = o as THREE.Mesh, q = m.material as THREE.MeshStandardMaterial; if (!m.isMesh || !q || Array.isArray(q) || !q.isMeshStandardMaterial) return; take(q); if (!q.transparent) { solids.push(m); if (m.castShadow) casters.push(m); } }); };
  const cover = (r: THREE.WebGLRenderer, list: THREE.Object3D[], with_: THREE.Material, cam: THREE.Camera, to: THREE.WebGLRenderTarget) => { stage.children = list; stage.overrideMaterial = with_; r.setRenderTarget(to); r.clear(); r.render(stage, cam); }, run = (r: THREE.WebGLRenderer, q: FullScreenQuad, to: THREE.WebGLRenderTarget) => { r.setRenderTarget(to); q.render(r); };
  const setOn = (v: boolean) => { if (v === on) return; on = v; stale = true; if (!v) { for (const o of [T, S]) if (o) for (const t of Object.values(o)) t.dispose(); T = S = null; w = 0; u.uSeen.value = u.uSunFine.value = u.uSunWide.value = null; } for (const m of all) m.needsUpdate = true; if (lights && !v) lights.sun.castShadow = lights.sun.intensity > 0.5; };
  /** While this is on, the scene draws no maps of its own for the two lights. */
  const hold = () => { if (!lights || !on) return; const { sun, lamp } = lights, d = sun.intensity > 0.5; sun.castShadow = lamp.castShadow = false; if (d !== day || sun.shadow.needsUpdate || lamp.shadow.needsUpdate) stale = true; day = d; sun.shadow.needsUpdate = lamp.shadow.needsUpdate = false; if (!d) u.uSunK.value.x = 0; }; // the moon is too weak for a shadow
  /** The maps of the sun and of the floodlight. */
  const maps = (r: THREE.WebGLRenderer) => {
    const { sun, lamp } = lights!, fine = ultra ? 3072 : 2048; if (!S || S.fine.width !== fine) { if (S) for (const t of Object.values(S)) t.dispose(); S = { fine: target(fine, fine, true, THREE.RedFormat), wide: target(2048, 1593, true, THREE.RedFormat), row: target(2048, 1593, false), least: target(2048, 1593, false), lamp: target(2048, 2048, true, THREE.RedFormat) }; }
    { const q = sun.shadow.camera; if (q.right !== wideC.right || q.top !== wideC.top) Object.assign(wideC, { left: q.left, right: q.right, top: q.top, bottom: q.bottom }); } // a large motor needs a wider map
    if (day) { const dir = sun.position.clone().sub(sun.target.position).normalize(), place = (c: THREE.OrthographicCamera, at: THREE.Vector3, M: THREE.Matrix4) => { c.position.copy(at).addScaledVector(dir, 32); c.lookAt(at); c.updateProjectionMatrix(); c.updateMatrixWorld(); M.multiplyMatrices(BIAS, c.projectionMatrix).multiply(c.matrixWorldInverse); };
      const k = middle.w; Object.assign(fineC, { left: -k, right: k, top: k, bottom: -k }); place(wideC, sun.target.position, u.uWideM.value); place(fineC, new THREE.Vector3(middle.x, middle.y, middle.z), u.uFineM.value); u.uSunK.value.set(55, (wideC.right - wideC.left) / 2048, (2 * k) / fine, 0.0093); // the sun is 0.53° wide
      cover(r, casters, deep, wideC, S.wide); cover(r, casters, deep, fineC, S.fine); leastU.tZ.value = S.wide.depthTexture; leastU.tRow.value = null; /* it still holds the picture that is drawn now, and a card refuses to read what it writes: the shadows would stay those of the first time */ leastU.uSide.value = 0; run(r, least, S.row); leastU.tRow.value = S.row.texture; leastU.uSide.value = 1; run(r, least, S.least); u.uSunFine.value = S.fine.depthTexture; u.uSunWide.value = S.least.texture; }
    if (lamp.visible && lamp.intensity > 0) { lampC.fov = Math.max(42, 1 + (360 * lamp.angle) / Math.PI); lampC.updateProjectionMatrix(); lampC.position.copy(lamp.position); lampC.lookAt(lamp.target.position); lampC.updateMatrixWorld(); cover(r, casters, deep, lampC, S.lamp); seenU.uLampM.value.multiplyMatrices(BIAS, lampC.projectionMatrix).multiply(lampC.matrixWorldInverse); seenU.tLamp.value = S.lamp.depthTexture; }
  };
  return {
    u, get on() { return on; }, setOn, /** The middle of the finer map, m, and how far it reaches to each side. */ round(x: number, y: number, z: number, reach: number) { if (middle.x === x && middle.y === y && middle.z === z && middle.w === reach) return; middle.set(x, y, z, reach); stale = true; },
    /** All lit materials that are in the scene now, so that they are compiled before they are seen. */
    ready() { hold(); scene.traverse((o) => { const q = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if ((o as THREE.Mesh).isMesh && q && !Array.isArray(q) && q.isMeshStandardMaterial) take(q); }); },
    /** `fine`: more lines through each point. `reach`: how far a thing darkens another, m. */
    size(tw: number, th: number, fine: boolean, reach = 0.45) { seenU.uR.value = reach; const d = (seen.material as THREE.ShaderMaterial).defines; if (ultra !== fine || d.SLICES !== (fine ? 3 : 2)) { ultra = fine; d.SLICES = fine ? 3 : 2; d.STEPS = fine ? 4 : 3; (seen.material as THREE.Material).needsUpdate = true; stale = true; }
      const a = Math.max(1, Math.ceil(tw / 2)), b = Math.max(1, Math.ceil(th / 2)); u.uSeenAt.value.set(a / tw, b / th, 1, 0); if (T && a === w && b === h) return; w = a; h = b; if (T) for (const t of Object.values(T)) t.dispose(); T = { pre: target(a, b, true), raw: target(a, b, false), mean: target(a, b, false) }; },
    /** Before the picture: what each point sees, from this camera. Without `contact`, only the maps. */
    draw(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, contact = true) {
      if (!on || !T) return; hold(); eye = contact ? cam : null; u.uSeenAt.value.z = contact ? 1 : 0; const auto = r.shadowMap.needsUpdate, was = r.getRenderTarget(), clear = r.autoClear, C = new THREE.Color(), al = r.getClearAlpha(); r.getClearColor(C); r.shadowMap.needsUpdate = false; r.autoClear = false; r.setClearColor(0x8080ff, 1); scene.updateMatrixWorld(); cam.updateMatrixWorld(); gather();
      if (lights && stale) maps(r); stale = false;
      if (contact) {
      cover(r, solids, slope, cam, T.pre); seenU.tN.value = T.pre.texture; seenU.tZ.value = T.pre.depthTexture; seenU.uProj.value.copy(cam.projectionMatrix); seenU.uInv.value.copy(cam.projectionMatrixInverse); seenU.uCam.value.copy(cam.matrixWorld); seenU.uPx.value.set(1 / w, 1 / h);
      const lamp = lights?.lamp; if (lamp?.visible && lamp.intensity > 0 && S) seenU.uLamp.value.set(1, 1 - 4 / 30, 0.022, 0.9 / (4 * Math.tan((lampC.fov * Math.PI) / 360) * 4)); else seenU.uLamp.value.x = 0; // two heads side by side, some 0.9 m across
      run(r, seen, T.raw); meanU.tSeen.value = T.raw.texture; run(r, mean, T.mean); u.uSeen.value = T.mean.texture; }
      stage.children = []; r.setRenderTarget(was); r.autoClear = clear; r.setClearColor(C, al); r.shadowMap.needsUpdate = auto;
    },
    dispose() { setOn(false); for (const q of [seen, mean, least]) { (q.material as THREE.Material).dispose(); q.dispose(); } slope.dispose(); deep.dispose(); },
  };
}
