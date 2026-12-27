// The sky of the test range by day, at dusk and at night. The cumulus clouds are worked out once for each hour: a layer of
// cloud, one to two kilometres up, is ray-marched into a picture of the whole sky, with the light of the sun let in. After
// that the sky costs two texture reads. The reflections on paint and steel come from the same sky.
import * as THREE from 'three';
import { DAY_GRADE, GRADE } from '../lib/game/seen.ts';

/** The light of one hour: where the sun (at night the moon) stands, and the colours of the sky and of the clouds. */
export interface SkyLook { hour: number; sun: THREE.Vector3; lit: readonly number[]; shade: readonly number[]; cover: number; /** Rain: one grey cover of cloud, in this colour. */ grey?: readonly number[] }
const v3 = (a: readonly number[] = [0, 0, 0]) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) }), QUAD_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// How the picture of the clouds lies on the sky: 360° across, and most of its height for the lowest 40°, where a camera on the ground looks
const LAYOUT = /* glsl */ `const float PI2 = 6.2831853; float upOf(float v){ return v < 0.84 ? v / 0.84 * 0.70 : mix(0.70, 1.5708, (v - 0.84) / 0.16); } float vOf(float e){ return e < 0.70 ? e / 0.70 * 0.84 : 0.84 + 0.16 * (e - 0.70) / 0.8708; }`;

// Noise for the clouds, 64³ and seamless: billows (red), finer billows (green), and soft patches (blue)
const NOISE = /* glsl */ `precision highp float; uniform float uZ; varying vec2 vUv;
  vec3 h3(vec3 p, float n){ p = mod(p, n); p = fract(p * vec3(0.1031, 0.1030, 0.0973) + n * 0.017); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  float cells(vec3 p, float n){ p *= n; vec3 i = floor(p), f = fract(p); float d = 1.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++){ vec3 o = vec3(x, y, z), r = o + h3(i + o, n) - f; d = min(d, dot(r, r)); } return 1.0 - sqrt(d); }
  float soft(vec3 p, float n){ p *= n; vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float s = 0.0; for (int k = 0; k < 8; k++){ vec3 o = vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1), w = mix(1.0 - f, f, o); s += w.x * w.y * w.z * h3(i + o, n).x; } return s; }
  void main(){ vec3 p = vec3(vUv, uZ); float a = 0.60 * cells(p, 4.0) + 0.27 * cells(p, 9.0) + 0.13 * cells(p, 17.0), b = 0.60 * cells(p, 7.0) + 0.40 * cells(p, 15.0), c = 0.52 * soft(p, 4.0) + 0.28 * soft(p, 9.0) + 0.20 * soft(p, 18.0); gl_FragColor = vec4(a, b, c, 1.0); }`;

const CLOUDS = /* glsl */ `precision highp float; precision highp sampler3D; uniform sampler3D uN; uniform vec3 uSun, uLit, uShade; uniform float uCover, uSteps; varying vec2 vUv; ${LAYOUT}
  const float BASE = 1.0, DEEP = 1.15; // km: the flat base, and the height of the tallest cloud
  float dens(vec3 p, float fine){ float y = (p.y - BASE) / DEEP; if (y < 0.0 || y > 1.0) return 0.0; vec2 q = p.xz + vec2(3.1, 7.7);
    float where = texture(uN, vec3(q * 0.047, 0.21)).b * 0.55 + texture(uN, vec3(q * 0.118 + 0.4, 0.67)).b * 0.45; // which places have a cloud, and how high it grows
    float s = where - uCover - 0.115 * pow(y, 0.62) - 0.06 * smoothstep(0.10, 0.0, y); if (s < -0.06) return 0.0;
    float big = texture(uN, p * vec3(0.36, 0.42, 0.36)).r; s += (big - 0.56) * 0.155 * (0.45 + 0.8 * y); if (fine > 0.5) s += (texture(uN, p * 1.13 + big * 0.10).g - 0.55) * 0.060 + (texture(uN, p * 3.7).g - 0.55) * 0.021; return clamp(s * 26.0, 0.0, 1.0); }
  float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){ float az = vUv.x * PI2, e = max(upOf(vUv.y), 0.030); vec3 d = vec3(cos(e) * cos(az), sin(e), cos(e) * sin(az)); float t0 = BASE / d.y, t1 = min((BASE + DEEP) / d.y, t0 + 14.0), n = uSteps, dt = (t1 - t0) / n, T = 1.0, far = 0.0; vec3 L = vec3(0.0); float t = t0 + dt * h1(gl_FragCoord.xy);
    float mu = dot(d, uSun), face = 0.80 + 0.45 * pow(max(mu, 0.0), 6.0) + 0.20 * pow(max(-mu, 0.0), 2.0);
    for (int i = 0; i < 160; i++){ if (float(i) >= n || T < 0.02) break; vec3 p = d * t; float k = dens(p, 1.0); if (k > 0.004){
        float od = 0.0, s = 0.045; vec3 q = p; for (int j = 0; j < 6; j++){ q += uSun * s; od += dens(q, j < 3 ? 1.0 : 0.0) * s; s *= 1.55; } // the way of the light through the cloud
        float y = clamp((p.y - BASE) / DEEP, 0.0, 1.0), lit = 0.74 * exp(-od * 17.0) + 0.26 * exp(-od * 3.2), rim = 1.0 - 0.45 * exp(-k * 3.0) * (1.0 - max(mu, 0.0));
        float swell = texture(uN, p * vec3(0.72, 0.84, 0.72) + 0.31).r, low = smoothstep(0.0, 0.42, y); vec3 c = uLit * lit * face * rim * mix(0.62, 1.06, smoothstep(0.38, 0.66, swell)) * mix(0.66, 1.0, low) + uShade * (0.55 + 0.80 * sqrt(y)); /* the hollows between the swellings and the flat base are grey */ float a = 1.0 - exp(-k * dt * 15.0); L += T * a * c; far += T * a * t; T *= 1.0 - a; }
      t += dt; }
    float A = 1.0 - T; if (A < 0.004) { gl_FragColor = vec4(0.0); return; } gl_FragColor = vec4(L, A) * exp(-max(0.0, far / A - 3.0) / 21.0); }`; // air in front of a distant cloud: it runs into the colour of the sky

const SKY = /* glsl */ `precision highp float; uniform float uView, uHour, uFine, uRain, uWood; uniform vec3 uSun, uGrey, uTrees; uniform sampler2D uClouds, uTile; varying vec3 v; ${LAYOUT}
  float h(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main(){ vec3 d = normalize(v); float y = max(d.y, 0.0), sd = max(dot(d, uSun), 0.0);
    if (uView > 1.5) { gl_FragColor = vec4(0.004, 0.003, 0.010, 1.0); return; }
    if (uWood > 0.5 && d.y < 0.150 + 0.030 * sin(7.0 * atan(d.z, d.x)) + 0.05 * texture2D(uTile, vec2(atan(d.z, d.x) * 2.3, 0.4)).r) { gl_FragColor = vec4(uTrees, 1.0); return; } // the picture in wet ground is drawn without the wood: there the lowest sky takes its colour
    if (uRain > 0.5) { if (uView > 0.5) { gl_FragColor = vec4(6.0, 0.0, 0.0, 1.0); return; } vec2 q = d.xz / (y + 0.16); float n = 0.6 * texture2D(uTile, q * 0.055).r + 0.4 * texture2D(uTile, q * vec2(0.16, 0.21) + 0.3).r; gl_FragColor = vec4(uGrey * (0.45 + 0.75 * y) * (0.62 + 0.76 * n) + (uHour < 0.5 ? vec3(0.045, 0.026, 0.012) * exp(-y * 9.0) * (0.45 + 0.55 * d.x) : vec3(0.0)), 1.0); return; } // a closed cover is brightest overhead
    vec2 uv = vec2(atan(d.z, d.x) / PI2, vOf(asin(min(y, 1.0)))); vec4 k = texture2D(uClouds, uv);
    if (uView > 0.5) { gl_FragColor = vec4(mix(6.0 - 30.0 * sqrt(y), 2.0, k.a), 0.0, 0.0, 1.0); return; } // clouds are warmer than the clear sky
    vec2 n = texture2D(uTile, uv * vec2(46.0, 11.0)).rg; float e = clamp(k.a + (n.g - 0.5) * 1.1 * k.a * (1.0 - k.a) * uFine, 0.0, 1.0); k *= mix(1.0, smoothstep(0.02, 0.60, e) * e / max(k.a, 0.02), step(0.004, k.a)); k.rgb = min(k.rgb, vec3(k.a * 1.6)); // fine wisps at the edge, finer than the picture of the clouds
    vec3 c;
    if (uHour > 1.5) { c = mix(vec3(0.150, 0.330, 0.640), vec3(0.052, 0.178, 0.490), smoothstep(0.02, 0.30, y)); c = mix(c, vec3(0.026, 0.090, 0.310), smoothstep(0.25, 0.95, y)); c += vec3(0.30, 0.34, 0.36) * exp(-y * 16.0) + vec3(0.9, 0.8, 0.6) * (0.16 * pow(sd, 8.0) + 6.0 * smoothstep(0.99990, 0.99996, sd));${DAY_GRADE ? ` c = mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), ${GRADE.blue}); c = mix(c, vec3(0.66, 0.74, 0.82), ${GRADE.haze} * exp(-y * y / 0.019)); k *= 1.0 - 0.45 * exp(-y * y / 0.010);` : ''} }
    else if (uHour > 0.5) { c = mix(vec3(0.62, 0.30, 0.15), vec3(0.055, 0.085, 0.19), smoothstep(0.0, 0.42, y)) * (0.42 + 0.58 * sd) + vec3(1.5, 0.56, 0.16) * pow(sd, 16.0) * exp(-y * 3.6) + vec3(0.75, 0.27, 0.065) * pow(sd, 90.0) + vec3(2.2, 0.90, 0.26) * pow(sd, 1500.0) + vec3(15.0, 7.0, 2.1) * smoothstep(0.999972, 0.999988, sd); } // a small sun, a little over half a degree wide, in a wide warm glow
    else { c = mix(vec3(0.020, 0.028, 0.046), vec3(0.0022, 0.0034, 0.0075), pow(y, 0.45)) + vec3(0.045, 0.026, 0.012) * exp(-y * 9.0) * (0.45 + 0.55 * d.x); // the glow of a town behind the hills, stars, and the moon
      vec3 g = floor(d * 210.0), f = fract(d * 210.0) - 0.5; float s = h(g), m = fract(s * 7919.0); m *= m * m; c += step(0.985, s) * smoothstep(0.24 + 0.14 * m, 0.0, length(f)) * smoothstep(0.06, 0.35, y) * mix(vec3(1.0, 0.86, 0.70), vec3(0.72, 0.84, 1.0), fract(s * 3571.0)) * (0.05 + 0.95 * m * m); /* many faint ones and a few bright ones */ c += vec3(0.8, 0.9, 1.0) * (1.6 * smoothstep(0.99985, 0.99990, sd) + 0.03 * pow(sd, 60.0)); }
    gl_FragColor = vec4(c * (1.0 - k.a) + k.rgb, 1.0); }`;

/** `sizes` are the widths of the picture of the clouds, px, for the four picture qualities. */
export function makeSky(renderer: THREE.WebGLRenderer, tile: THREE.IUniform, weak: boolean) {
  const u = { uView: { value: 0 }, uHour: { value: 2 }, uFine: { value: 1 }, uRain: { value: 0 }, uWood: { value: 0 }, uTrees: v3(), uGrey: v3(), uSun: v3([0, 1, 0]), uClouds: { value: null as THREE.Texture | null }, uTile: tile };
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(180, 48, 24), mat); mesh.renderOrder = 3;
  const bakes = new Map<number, { t: THREE.WebGLRenderTarget; w: number }>(), envs = new Map<number, THREE.WebGLRenderTarget>(); let width = weak ? 1536 : 4096, look: SkyLook | null = null;

  /** Draw a full-screen quad into a target, in strips: one long piece of work would hold up the whole computer. */
  const paint = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget, strips: number, each?: (i: number) => void) => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), c = new THREE.Camera(), was = renderer.getRenderTarget(), auto = renderer.autoClear, sh = renderer.shadowMap.needsUpdate; q.frustumCulled = false; s.add(q); renderer.autoClear = false; renderer.shadowMap.needsUpdate = false;
    for (let i = 0; i < strips; i++) { if (each) { each(i); renderer.setRenderTarget(to, i); } else { to.scissorTest = true; to.scissor.set(Math.floor((to.width * i) / strips), 0, Math.ceil(to.width / strips) + 1, to.height); renderer.setRenderTarget(to); } renderer.render(s, c); }
    to.scissorTest = false; renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.shadowMap.needsUpdate = sh; q.geometry.dispose();
  };
  const clouds = (l: SkyLook) => {
    const known = bakes.get(l.hour); if (known && known.w === width) return known.t; known?.t.dispose(); const N = weak ? 48 : 64;
    const vol = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false }); Object.assign(vol.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const nm = new THREE.ShaderMaterial({ uniforms: { uZ: { value: 0 } }, vertexShader: QUAD_V, fragmentShader: NOISE, depthTest: false, depthWrite: false, toneMapped: false }); paint(nm, vol, N, (i) => { nm.uniforms.uZ.value = (i + 0.5) / N; nm.uniformsNeedUpdate = true; }); nm.dispose();
    const t = new THREE.WebGLRenderTarget(width, Math.round(width / 6), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
    const m = new THREE.ShaderMaterial({ uniforms: { uN: { value: vol.texture }, uSun: { value: l.sun }, uLit: v3(l.lit), uShade: v3(l.shade), uCover: { value: l.cover }, uSteps: { value: weak ? 44 : 96 } }, vertexShader: QUAD_V, fragmentShader: CLOUDS, depthTest: false, depthWrite: false, toneMapped: false }); paint(m, t, 16); m.dispose(); vol.dispose();
    bakes.set(l.hour, { t, w: width }); return t;
  };
  return {
    mesh, u,
    /** Take the sky of an hour. The first time it is worked out. */
    set(l: SkyLook) { look = l; u.uHour.value = l.hour; u.uSun.value.copy(l.sun); u.uRain.value = l.grey ? 1 : 0; if (l.grey) u.uGrey.value.set(l.grey[0], l.grey[1], l.grey[2]); else u.uClouds.value = clouds(l).texture; },
    /** The graphics card has lost all that was worked out here. What is needed is made again. */
    forget() { bakes.clear(); envs.clear(); },
    /** The width of the picture of the clouds, px. A new one is made only when the picture quality asks for a finer sky. */
    size(w: number) { w = weak ? Math.min(w, 1536) : Math.min(w, renderer.capabilities.maxTextureSize); if (w <= width) return; width = w; if (look) this.set(look); },
    /** What paint and steel at the stand reflect: this sky, and what `round` adds to it (land, wood, roof and lamps). */
    env(round: (s: THREE.Scene) => void) {
      const at = look!.hour + (look!.grey ? 3 : 0), known = envs.get(at); if (known) return known.texture; const s = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16), mat), view = u.uView.value; s.add(dome); round(s); u.uView.value = 0;
      const g = new THREE.PMREMGenerator(renderer), sh = renderer.shadowMap.needsUpdate, t = g.fromScene(s, 0, 0.1, 100); g.dispose(); renderer.shadowMap.needsUpdate = sh; u.uView.value = view; s.traverse((o) => { const q = o as THREE.Mesh; q.geometry?.dispose(); if (q.material && q.material !== mat) (q.material as THREE.Material).dispose(); }); envs.set(at, t); return t.texture;
    },
  };
}
