// The cut scene of the weekly fly-off: the test rockets stand in a row, lift off together and climb side by side, through cloud into a darker sky; one by one they drop off, until one flies on alone.
// Then its name, the podium of three and the whole ranking. What happens when is worked out in src/lib/game/flyoff.ts (stagingOf, flightTime): here it is only drawn. Every height on the screen is one of the flights.
//
//   showFlyoff(hooks)   opens it over the page, and plays it. It can be paused, skipped and played again. With "less movement" it is a calm chart of height against time that draws itself, with the same ending
//
// The picture is a stage and no map: near the ground one unit is one metre, and the higher the leader is, the more metres go into one unit, or eight rockets some kilometres apart would not be in one picture.
// What is in front keeps its order and nothing ever overtakes on the screen that does not overtake in the flight. The sky darkens with the share of the winner's height that is reached.
// It has its own small renderer, so the bench and the range are left as they are, and it draws nothing while it is paused or closed. On Low and on a phone there are fewer puffs of smoke and fewer clouds, and the staging is the same.

import * as THREE from 'three';
import { SHOW, flightTime, heightAt, metres, nth, shownAt, stagingOf, type Cue, type Flight } from '../lib/game/flyoff.ts';
import { BLACK, WHITE, contrast, paintsOf, type Mark } from '../lib/game/mark.ts';
import { h, svg } from './dom.ts';
import { fontsFor, paintLogo, ready } from './logo.ts';

/** One rocket of the picture. The rows come in the order of their places: the first one is the winner. */
export interface ShowRow { id: string; name: string; mark: Mark; place: number; flight: Flight; own?: boolean; rival?: boolean }
/** One line of the whole ranking. */
export interface Ranked { place: number; name: string; mark: Mark; top: number; fail: boolean; own?: boolean; rival?: boolean }
/** What the sound of the game is asked for: the motor of the leader from lift-off on, moment by moment; a small pop for a motor that fails; and silence at the end. */
export interface ShowSound { start(): void; frame(t: number, pace: number, dist: number): void; pop(pan: number): void; stop(): void }
export interface ShowHooks {
  rows: ShowRow[]; all: Ranked[]; /** Above the picture: "Weekly fly-off", and the class and the week. */ title: string; sub: string; /** The final of a week, or the field as it stands. */ final: boolean;
  /** Fewer puffs and clouds. */ low: boolean; /** Less movement: the chart. */ calm: boolean; logo(m: Mark, size: number): Node; /** What the player's place has brought, for the foot of the ranking. */ reward?(): Node[]; sound?: ShowSound; /** It was closed. `seen`: after the winner was shown. */ closed?(seen: boolean): void;
}

const TAU = 2 * Math.PI, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (k: number) => { const u = clamp(k); return u * u * (3 - 2 * u); };
const hashOf = (s: string) => { let v = 2166136261; for (let i = 0; i < s.length; i++) v = Math.imul(v ^ s.charCodeAt(i), 16777619) >>> 0; return v; }, dice = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
/** GAME: the rocket of the picture, m; how fast the ground and the clouds pass (the larger, the slower); and the share of the winner's height at which the cloud begins and ends. */
const LONG = 3.4, RADIUS = 0.23, WARP = 14, CLOUD: [number, number] = [0.1, 0.4], LENS = 24, HALF = 8.4; // LENS: a long lens, so that the rockets at the sides stand as straight as those in the middle. HALF: half the height of what it sees where the rockets are, m
/** A height as the scenery has it: metres near the ground, and ever more metres in one unit above. */
const warp = (m: number) => WARP * Math.log(1 + Math.max(0, m) / WARP);
const short = (name: string, most: number) => (Array.from(name).length > most ? `${Array.from(name).slice(0, most - 1).join('').trimEnd()}…` : name);

// ---- cards: puffs of smoke and clouds, each a flat picture that faces the camera ----
/** A soft, lumpy puff: only how thick it is. The light comes from the same side on every card. */
function puffPicture(seed: number): THREE.Texture {
  const N = 96, c = document.createElement('canvas'), r = dice(seed); c.width = c.height = N; const g = c.getContext('2d')!, px = g.createImageData(N, N), blobs = Array.from({ length: 9 }, (_, i) => ({ x: 0.5 + (i ? 0.2 * (r() - 0.5) * 2 : 0), y: 0.5 + (i ? 0.2 * (r() - 0.5) * 2 : 0), s: i ? 0.1 + 0.09 * r() : 0.2 }));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let d = 0; for (const b of blobs) { const dx = x / N - b.x, dy = y / N - b.y; d += Math.exp(-(dx * dx + dy * dy) / (2 * b.s * b.s)); } const edge = Math.hypot(x / N - 0.5, y / N - 0.5), a = clamp((d - 0.55) / 1.5) * clamp((0.5 - edge) / 0.12), i = 4 * (y * N + x); px.data[i] = px.data[i + 1] = px.data[i + 2] = 255; px.data[i + 3] = Math.round(255 * a ** 0.8); }
  g.putImageData(px, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
/** A cloud: a heap of round lumps on a flat base, twice as wide as high. Only how thick it is; the light is the card's. */
function cloudPicture(seed: number): THREE.Texture {
  const W = 256, H = 128, c = document.createElement('canvas'), r = dice(seed); c.width = W; c.height = H; const g = c.getContext('2d')!; g.fillStyle = '#fff';
  for (let i = 0; i < 52; i++) { const u = 0.8 * (r() + r() + r() - 1.5), span = 1 - Math.abs(u) / 1.5, rad = 12 + 16 * r() * span + 5 * span, x = W / 2 + u * W * 0.25, y = 0.78 * H - 0.5 * rad - r() * 0.4 * H * span * span; /* towards the sides they are small and low, so that none hangs in the air alone */ g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill(); }
  const px = g.getImageData(0, 0, W, H), a = new Float32Array(W * H), b = new Float32Array(W * H); for (let i = 0; i < W * H; i++) a[i] = px.data[4 * i + 3] / 255;
  for (let pass = 0; pass < 3; pass++) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -2; k <= 2; k++) v += a[y * W + Math.max(0, Math.min(W - 1, x + k))]; b[y * W + x] = v / 5; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let k = -2; k <= 2; k++) v += b[Math.max(0, Math.min(H - 1, y + k)) * W + x]; a[y * W + x] = v / 5; } } // soft at the rim, and no more
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, base = clamp((0.86 * H - y) / (0.1 * H)), side = clamp(Math.min(x, W - 1 - x) / 14); px.data[4 * i] = px.data[4 * i + 1] = px.data[4 * i + 2] = 255; px.data[4 * i + 3] = Math.round(255 * clamp(1.25 * a[i]) * base * side); }
  g.putImageData(px, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
}
function makeCards(max: number, map: THREE.Texture, additive = false) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const P = new Float32Array(4 * max), C = new Float32Array(4 * max), R = new Float32Array(2 * max), aP = new THREE.InstancedBufferAttribute(P, 4).setUsage(THREE.DynamicDrawUsage), aC = new THREE.InstancedBufferAttribute(C, 4).setUsage(THREE.DynamicDrawUsage), aR = new THREE.InstancedBufferAttribute(R, 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', aP); g.setAttribute('aC', aC); g.setAttribute('aR', aR);
  const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: map } }, transparent: true, depthWrite: false, ...(additive ? { blending: THREE.AdditiveBlending } : {}),
    vertexShader: /* glsl */ `attribute vec4 aP, aC; attribute vec2 aR; varying vec2 vUv, vQ; varying vec4 vC; // aP: where, and half its width; aC: colour and how thick; aR: its turn, and how much taller than wide
      void main(){ vQ = position.xy; float c = cos(aR.x), s = sin(aR.x); vUv = vec2(c * vQ.x - s * vQ.y, s * vQ.x + c * vQ.y) * 0.5 + 0.5; vC = aC; vec4 mv = viewMatrix * vec4(aP.xyz, 1.0); mv.xy += vQ * aP.w * vec2(1.0, aR.y); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform sampler2D uMap; varying vec2 vUv, vQ; varying vec4 vC;
      void main(){ float d = texture2D(uMap, vUv).a, a = d * vC.a; if (a < 0.004) discard; float lit = clamp(0.56 + 0.5 * dot(vQ, vec2(0.3, 0.9)), 0.0, 1.0); gl_FragColor = vec4(vC.rgb * mix(vec3(0.66, 0.71, 0.8), vec3(1.0), lit), a); } // lit from above: a bright top and a grey-blue foot` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; let n = 0;
  return { mesh, max, begin() { n = 0; }, add(x: number, y: number, z: number, size: number, r: number, gCol: number, b: number, a: number, turn = 0, tall = 1) { if (n >= max) return; P.set([x, y, z, size], 4 * n); C.set([r, gCol, b, a], 4 * n); R.set([turn, tall], 2 * n); n++; }, end() { g.instanceCount = n; aP.needsUpdate = aC.needsUpdate = aR.needsUpdate = true; } };
}

// ---- the sky: one picture behind everything, from the blue of the ground to the dark above, with the haze over the horizon ----
function makeSky() {
  const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uUp: { value: 0 }, uLine: { value: 0.3 }, uWide: { value: 1.6 }, uOver: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uUp, uLine, uWide, uOver; varying vec2 vUv; // uUp: the share of the winner's height. uLine: where the horizon lies on the picture, from its foot
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){ float v = clamp((vUv.y - uLine) / (1.0 - uLine), 0.0, 1.0), up = uUp;
        vec3 low = mix(vec3(0.72, 0.83, 0.93), vec3(0.34, 0.55, 0.86), up), high = mix(vec3(0.20, 0.44, 0.78), vec3(0.012, 0.022, 0.06), up), mid = mix(vec3(0.42, 0.63, 0.88), vec3(0.05, 0.11, 0.30), up);
        vec3 c = v < 0.35 ? mix(low, mid, smoothstep(0.0, 0.35, v)) : mix(mid, high, smoothstep(0.35, 1.0, v)); c += vec3(0.5, 0.6, 0.7) * (0.25 + 0.5 * up) * exp(-v * mix(9.0, 26.0, up)); // the bright haze just over the horizon gets thinner with height
        vec2 q = vec2((vUv.x - 0.5) * uWide, vUv.y), sun = vec2(0.36 * uWide, 0.86); float far = distance(q, sun); c += vec3(1.0, 0.93, 0.8) * (0.9 * exp(-far * far * 900.0) + 0.16 * exp(-far * 5.0)); // the sun, and its glow
        vec2 grid = vec2(vUv.x * uWide, vUv.y) * 90.0, cell = floor(grid), spot = fract(grid) - 0.5 - 0.3 * (vec2(hash(cell + 1.0), hash(cell + 2.0)) - 0.5); float star = step(0.985, hash(cell)) * (0.4 + 0.6 * hash(cell + 3.0)) * smoothstep(0.012, 0.0, dot(spot, spot)); c += vec3(0.85, 0.9, 1.0) * star * smoothstep(0.45, 0.95, up) * smoothstep(0.1, 0.5, v) * 0.9; // a few stars, late
        if (vUv.y < uLine) { float d = (uLine - vUv.y) / max(uLine, 0.001); vec3 land = mix(vec3(0.42, 0.52, 0.5), vec3(0.40, 0.55, 0.78), up); land = mix(land, mix(vec3(0.93, 0.95, 0.97), vec3(0.60, 0.70, 0.87), up * up) * (1.0 - 0.12 * d), uOver); c = mix(c, land, smoothstep(0.0, 0.05, d)); } // below the horizon: the land in its haze, and once the cloud is passed, the top of the cloud
        gl_FragColor = vec4(c, 1.0); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); mesh.frustumCulled = false; mesh.renderOrder = -10; return { mesh, u: mat.uniforms };
}

// ---- the ground: a concrete apron in grass, with a wood behind it, as the range of the game has it ----
function makeGround(xs: number[], low: boolean) {
  const group = new THREE.Group(), c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!, r = dice(7); g.fillStyle = '#5d7b46'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < (low ? 2500 : 6000); i++) { g.fillStyle = `rgba(${40 + 60 * r()}, ${80 + 70 * r()}, ${30 + 40 * r()}, 0.35)`; g.fillRect(512 * r(), 512 * r(), 2 + 4 * r(), 1 + 2 * r()); }
  const grassMap = new THREE.CanvasTexture(c); grassMap.wrapS = grassMap.wrapT = THREE.RepeatWrapping; grassMap.repeat.set(60, 60); grassMap.colorSpace = THREE.SRGBColorSpace; grassMap.anisotropy = 4;
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshLambertMaterial({ map: grassMap })); grass.rotation.x = -Math.PI / 2; group.add(grass);
  const wide = Math.max(8, xs[xs.length - 1] - xs[0] + 8), slab = document.createElement('canvas'); slab.width = slab.height = 256; const q = slab.getContext('2d')!; q.fillStyle = '#aeaca4'; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { q.fillStyle = `rgba(${r() < 0.5 ? '60,60,58' : '230,228,220'}, ${0.05 + 0.1 * r()})`; q.fillRect(256 * r(), 256 * r(), 1 + 5 * r(), 1 + 3 * r()); } q.strokeStyle = 'rgba(40,40,38,0.55)'; q.lineWidth = 2; q.strokeRect(1, 1, 254, 254);
  const slabMap = new THREE.CanvasTexture(slab); slabMap.wrapS = slabMap.wrapT = THREE.RepeatWrapping; slabMap.repeat.set(wide / 3, 4); slabMap.colorSpace = THREE.SRGBColorSpace; slabMap.anisotropy = 4; // concrete in slabs of three metres, as on the apron of the range
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(wide, 12), new THREE.MeshLambertMaterial({ map: slabMap })); apron.rotation.x = -Math.PI / 2; apron.position.set(0, 0.02, 1.5); group.add(apron);

  // the wood behind: two rows of dark firs, each a flat cut-out, the far one paler in the haze
  const fir = new THREE.Shape(); fir.moveTo(-1, 0); fir.lineTo(-0.16, 0); fir.lineTo(-0.16, 0.5); fir.lineTo(-1, 0.5); fir.lineTo(-0.5, 1.5); fir.lineTo(-0.8, 1.5); fir.lineTo(-0.3, 2.5); fir.lineTo(-0.55, 2.5); fir.lineTo(0, 3.8); fir.lineTo(0.55, 2.5); fir.lineTo(0.3, 2.5); fir.lineTo(0.8, 1.5); fir.lineTo(0.5, 1.5); fir.lineTo(1, 0.5); fir.lineTo(0.16, 0.5); fir.lineTo(0.16, 0); const firG = new THREE.ShapeGeometry(fir);
  for (const [z, col, n, k] of [[-34, 0x2c4a33, low ? 50 : 90, 2.6], [-52, 0x47664f, low ? 40 : 70, 3.4]] as const) { const m = new THREE.InstancedMesh(firG, new THREE.MeshBasicMaterial({ color: col, fog: true }), n), q = new THREE.Object3D(); for (let i = 0; i < n; i++) { q.position.set((i - n / 2) * (150 / n) + 1.4 * (r() - 0.5), 0, z - 3 * r()); const s = k * (0.75 + 0.6 * r()); q.scale.set(s * (0.8 + 0.3 * r()), s, 1); q.updateMatrix(); m.setMatrixAt(i, q.matrix); } m.frustumCulled = false; group.add(m); }
  // a rail behind each rocket, and a plate under it
  const steel = new THREE.MeshLambertMaterial({ color: 0x5b6166 }), rail = new THREE.BoxGeometry(0.08, 4.6, 0.08), foot = new THREE.BoxGeometry(1, 0.1, 1);
  for (const x of xs) { const a = new THREE.Mesh(rail, steel); a.position.set(x, 2.3, -0.36); const b = new THREE.Mesh(foot, steel); b.position.set(x, 0.05, -0.1); group.add(a, b); }
  // under the firs it is dark: a band of undergrowth, so that no sky shows between the trunks
  for (const [z, col, tall] of [[-36.5, 0x24402c, 2.6], [-55, 0x3d5c46, 3.4]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(400, tall), new THREE.MeshBasicMaterial({ color: col, fog: true })); m.position.set(0, tall / 2, z); group.add(m); }
  return group;
}
/** The trail of a rocket: one long band of smoke from its nozzle down out of the picture, wider the further down. Its pattern stays where it is in the air while the rocket climbs past, and when the motor is spent its upper end falls away. */
const trailG = new THREE.PlaneGeometry(1, 1, 1, 40);
function makeTrail(seed: number) {
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uAt: { value: new THREE.Vector3() }, uLong: { value: 20 }, uCut: { value: 0 }, uFloor: { value: -99 }, uScroll: { value: 0 }, uSeed: { value: seed }, uHot: { value: 0 }, uThin: { value: 1 } },
    vertexShader: /* glsl */ `uniform vec3 uAt; uniform float uLong; varying vec2 vQ; varying float vY; // vQ: across from -1 to 1, and how far below the nozzle
      void main(){ float d = (0.5 - position.y) * uLong, w = 0.2 + 0.36 * sqrt(d) + 0.012 * d; vQ = vec2(position.x * 2.0, d); vY = uAt.y - d; gl_Position = projectionMatrix * viewMatrix * vec4(uAt.x + position.x * 2.0 * w, vY, uAt.z, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uLong, uCut, uFloor, uScroll, uSeed, uHot, uThin; varying vec2 vQ; varying float vY;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main(){ float d = vQ.y; if (d < uCut || vY < uFloor) discard; vec2 p = vec2(vQ.x * 1.3 + uSeed, (d + uScroll) * 0.42); float lump = 0.55 * noise(p) + 0.3 * noise(p * 2.3 + 7.0) + 0.15 * noise(p * 5.1);
        float edge = 1.0 - abs(vQ.x), body = smoothstep(0.04, 0.34, edge * (0.5 + lump)), a = body * smoothstep(uCut, uCut + 0.7, d) * smoothstep(0.0, 0.12, d) * (1.0 - smoothstep(0.82 * uLong, uLong, d)) * mix(0.97, 0.8, smoothstep(2.0, 16.0, d)) * uThin;
        float lit = clamp(0.6 + 0.4 * vQ.x + 0.55 * (lump - 0.5), 0.0, 1.0); vec3 c = mix(vec3(0.56, 0.6, 0.67), vec3(1.0, 0.99, 0.97), lit); c = mix(c, vec3(1.0, 0.78, 0.5), uHot * exp(-d * 1.4)); gl_FragColor = vec4(c, a); }` });
  const mesh = new THREE.Mesh(trailG, mat); mesh.frustumCulled = false; mesh.renderOrder = 1; return { mesh, u: mat.uniforms };
}

// ---- a rocket: a plain test rocket in the colours of its company, with its logo on the body ----
const tube = new THREE.CylinderGeometry(RADIUS, RADIUS, 0.66 * LONG, 24, 1, true), noseG = (() => { const pts: THREE.Vector2[] = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push(new THREE.Vector2(RADIUS * Math.sqrt(1 - (1 - u) ** 2.2), -0.24 * LONG * u)); } return new THREE.LatheGeometry(pts.reverse().map((p) => new THREE.Vector2(p.x, p.y + 0.24 * LONG)), 24); })();
const finG = (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.5, -0.12); s.lineTo(0.5, 0.2); s.lineTo(0, 0.78); const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }); g.translate(0, 0, -0.015); return g; })(), tailG = new THREE.CylinderGeometry(0.8 * RADIUS, 0.62 * RADIUS, 0.1 * LONG, 20, 1, false), bellG = new THREE.CylinderGeometry(0.4 * RADIUS, 0.62 * RADIUS, 0.08 * LONG, 16, 1, true);
/** The paint of a rocket: white, with bands in its two colours, a roll pattern as test rockets have it, and the logo where the camera sees it. */
function paintBody(m: Mark): { map: THREE.CanvasTexture; one: string; two: string } {
  const [A, second] = paintsOf(m), one = contrast(A, '#e9e8e2') >= 1.35 ? A : '#2b2f33', two = second && contrast(second, '#e9e8e2') >= 1.25 && contrast(second, one) >= 1.3 ? second : contrast(one, BLACK) >= 3 ? '#2b2f33' : '#c9cdd0';
  const W = 256, H = 400, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; g.fillStyle = '#e9e8e2'; g.fillRect(0, 0, W, H); g.fillStyle = one; g.fillRect(0, 0, W, 0.13 * H); g.fillRect(0, 0.86 * H, W, 0.14 * H); g.fillStyle = two; g.fillRect(0, 0.13 * H, W, 0.035 * H); g.fillRect(0, 0.825 * H, W, 0.035 * H);
  g.fillStyle = '#23272a'; for (let i = 0; i < 4; i++) if (i % 2) g.fillRect((i * W) / 4, 0.7 * H, W / 4, 0.085 * H); // two black quarters round the body: the film shows how it rolls
  const side = 0.33 * W; paintLogo(g, m, (W - side) / 2, 0.27 * H, side, '#e9e8e2'); g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 1; for (const y of [0.2, 0.66]) { g.beginPath(); g.moveTo(0, y * H); g.lineTo(W, y * H); g.stroke(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return { map, one, two };
}
function makeRocket(m: Mark) {
  const paint = paintBody(m), group = new THREE.Group(), body = new THREE.Mesh(tube, new THREE.MeshStandardMaterial({ map: paint.map, roughness: 0.5, metalness: 0.05, fog: false })), solid = new THREE.MeshStandardMaterial({ color: paint.one, roughness: 0.55, metalness: 0.05, fog: false }), dark = new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.6, metalness: 0.3, fog: false }); // the haze is for the ground and the wood: the rockets are near
  body.rotation.y = Math.PI; body.position.y = 0.1 * LONG + 0.33 * LONG; const nose = new THREE.Mesh(noseG, solid); nose.position.y = 0.76 * LONG; const tail = new THREE.Mesh(tailG, solid); tail.position.y = 0.05 * LONG; const bell = new THREE.Mesh(bellG, dark); bell.position.y = -0.03 * LONG; group.add(body, nose, tail, bell);
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(finG, new THREE.MeshStandardMaterial({ color: i % 2 ? paint.two : paint.one, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide, fog: false })); f.position.set(0, 0.03 * LONG, 0); f.rotation.y = i * (Math.PI / 2) + Math.PI / 4; f.translateX(0.9 * RADIUS); group.add(f); }
  // the flame: a cone of light under the nozzle, and a glow round it
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.72 * RADIUS, 1.9, 14, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uOn: { value: 0 } },
    vertexShader: /* glsl */ `varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uT, uOn; varying float vY; void main(){ float k = vY, f = 0.85 + 0.15 * sin(uT * 61.0 + k * 9.0) * sin(uT * 37.0); vec3 c = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.95, 0.8), smoothstep(0.35, 1.0, k)); gl_FragColor = vec4(c * f, uOn * smoothstep(0.0, 0.5, k)); }` }));
  flame.rotation.x = Math.PI; flame.position.y = -0.06 * LONG - 0.95; group.add(flame); return { group, flame, paint, dispose() { paint.map.dispose(); } };
}

// ---- the ending, and the chart: plain pages over the picture ----
const rankRow = (o: ShowHooks, r: Ranked) => h('li', { className: `${r.own ? 'own' : ''}${r.fail ? ' failed' : ''}` }, h('span', { className: 'n' }, nth(r.place)), o.logo(r.mark, 22), h('b', {}, h('bdi', {}, r.name), ...(r.own ? [h('i', {}, 'you')] : r.rival ? [] : [])), h('span', { className: 'n' }, metres(r.top)), h('small', {}, r.fail ? 'motor failed' : ''));
function ending(o: ShowHooks, again: () => void, close: () => void): HTMLElement {
  const first = o.all.filter((r) => r.place <= 3).slice(0, 3), step = (r: Ranked | undefined, k: number) => h('div', { className: `fo-step p${k}${r?.own ? ' own' : ''}` }, ...(r ? [h('div', { className: 'who' }, o.logo(r.mark, k === 1 ? 84 : 64), h('b', {}, h('bdi', {}, r.name), ...(r.own ? [h('em', {}, 'you')] : [])), h('span', { className: 'n' }, metres(r.top))), h('i', { className: 'n' }, String(r.place))] : [h('i', {})]));
  return h('div', { className: 'fo-end' }, h('div', { className: 'fo-podium', role: 'img', 'aria-label': `The first three: ${first.map((r) => `${nth(r.place)} ${r.name}, ${metres(r.top)}`).join('; ')}` }, step(first[1], 2), step(first[0], 1), step(first[2], 3)),
    h('div', { className: 'fo-rank' }, h('h3', {}, o.final ? 'Final ranking' : 'Ranking so far', h('small', {}, `${o.all.length} ${o.all.length === 1 ? 'rocket' : 'rockets'}`)), h('ol', {}, ...o.all.map((r) => rankRow(o, r))), ...(o.reward?.() ?? []), h('div', { className: 'row' }, h('button', { type: 'button', textContent: 'Watch again', onclick: again }), h('button', { type: 'button', className: 'main', textContent: 'Close', onclick: close }))));
}

export function showFlyoff(o: ShowHooks) {
  const rows = o.rows.slice(0, 8), n = rows.length, plan = stagingOf(rows), cues: Cue[] = plan.cues, top = Math.max(1, rows[0]?.flight.top ?? 1), TOTAL = SHOW.intro + SHOW.climb + SHOW.last + SHOW.hold, order = rows.map((_, i) => i).sort((a, b) => hashOf(`${rows[a].id}${top}`) - hashOf(`${rows[b].id}${top}`)); // who stands where does not give the result away
  const slotOf = rows.map((_, i) => order.indexOf(i)), box = h('dialog', { className: `fo-show${o.calm ? ' chart' : ''}`, 'aria-label': `${o.title}: the fly-off` }), canvas = h('canvas', { 'aria-hidden': 'true' }), stage = h('div', { className: 'fo-stage' }, canvas), tags = h('div', { className: 'fo-tags', 'aria-hidden': 'true' }), count = h('div', { className: 'fo-count', 'aria-hidden': 'true' }), fog = h('div', { className: 'fo-fog', 'aria-hidden': 'true' });
  const clock = h('span', { className: 'n' }), lead = h('span', { className: 'n' }), pause = h('button', { type: 'button', textContent: 'Pause', onclick: () => setPlaying(!playing) }), skip = h('button', { type: 'button', textContent: 'Skip', onclick: () => seek(TOTAL) }), shut = h('button', { type: 'button', className: 'quiet', textContent: 'Close', onclick: () => close() });
  const head = h('div', { className: 'fo-head' }, h('div', {}, h('b', {}, o.title), h('small', {}, o.sub)), h('div', { className: 'fo-read' }, clock, lead), h('div', { className: 'fo-keys' }, pause, skip, shut)), winner = h('div', { className: 'fo-winner', hidden: true }), said = h('p', { className: 'sr', role: 'status' });
  const cells = rows.map((r) => h('li', { className: r.own ? 'own' : '' }, o.logo(r.mark, 24), h('b', {}, h('bdi', {}, short(r.name, 20))), h('span', { className: 'n' }, '0 m'))), strip = h('ol', { className: 'fo-strip', 'aria-label': 'Who is still flying' }, ...order.map((i) => cells[i]));
  const labels = rows.map((r) => h('div', { className: `fo-tag${r.own ? ' own' : ''}` }, h('b', {}, h('bdi', {}, r.own ? `${short(r.name, 16)} · you` : short(r.name, 16))), h('span', { className: 'n' }, ''))); tags.append(...labels);
  let finish: HTMLElement | null = null; stage.append(tags, fog, count, winner); box.append(head, stage, strip, said); document.body.append(box);
  let tau = 0, playing = true, frame = 0, last = 0, closed = false, seen = false, heard = false, popped = new Set<number>(), told = -1;
  const setPlaying = (v: boolean) => { playing = v; pause.textContent = v ? 'Pause' : 'Play'; pause.setAttribute('aria-pressed', String(!v)); if (v) { last = performance.now(); loop(); } else o.sound?.stop(); };

  // ---- what each rocket does at a moment of the picture ----
  /** The moment of the flight, the height of each rocket there, and who leads among those still in the picture. */
  const at = (s: number) => { const t = flightTime(plan, s), hs = rows.map((r) => heightAt(r.flight, t)), inIt = rows.map((_, i) => t < cues[i].drop || cues[i].how === 'wins'); let best = 0; hs.forEach((v, i) => { if (inIt[i] && v > best) best = v; }); return { t, hs, inIt, best: Math.max(best, hs[0]) }; };
  const sayState = (i: number, t: number, hNow: number) => { const c = cues[i], r = rows[i], out = t >= c.drop && c.how !== 'wins', cell = cells[i], text = out ? (c.how === 'fail' ? `${nth(r.place)} · motor failed` : `${nth(r.place)} · ${metres(r.flight.top)}`) : metres(hNow); if (cell.lastElementChild!.textContent !== text) cell.lastElementChild!.textContent = text; cell.classList.toggle('out', out); cell.classList.toggle('spent', !out && t >= c.out && t > 0); cell.classList.toggle('failed', out && c.how === 'fail'); return out; };
  const ended = () => { if (finish) return; seen = true; o.sound?.stop(); finish = ending(o, () => { finish?.remove(); finish = null; winner.hidden = true; seek(0); setPlaying(true); }, () => close()); box.append(finish); box.classList.add('over'); (finish.querySelector('button.main') as HTMLElement | null)?.focus(); said.textContent = `${rows[0].name} wins with ${metres(rows[0].flight.top)}.`; };
  const showWinner = (k: number) => { if (winner.hidden) { const r = rows[0]; winner.replaceChildren(o.logo(r.mark, 84), h('div', {}, h('small', {}, o.final ? 'Winner of the weekly fly-off' : 'In the lead so far'), h('b', {}, h('bdi', {}, r.name)), h('span', { className: 'n' }, metres(r.flight.top)))); winner.hidden = false; } winner.style.opacity = String(ease(k / 0.5)); };
  const head_ = (s: number, a: ReturnType<typeof at>) => { const sec = Math.ceil(SHOW.intro - tau), now = tau < SHOW.intro ? (sec <= 3 ? String(sec) : '') : s < 0.9 ? 'Lift-off' : ''; if (count.textContent !== now) { count.textContent = now; count.classList.toggle('go', now === 'Lift-off'); } clock.textContent = s > 0 ? `T+ ${a.t.toFixed(1)} s` : 'On the pad'; lead.textContent = s > 0 ? `Highest ${metres(a.best)}` : ''; };

  // ---- the chart, for less movement ----
  let draw: (s: number) => void, resize = () => {}, dispose = () => {}, advance: ((s: number, dt: number) => void) | null = null, show = () => {}, reset: ((from: number) => void) | null = null;
  if (o.calm) {
    const W = 1000, H = 520, pad = { l: 64, r: 150, t: 22, b: 44 }, tMost = Math.max(...rows.map((r) => r.flight.at), 1), X = (t: number) => pad.l + ((W - pad.l - pad.r) * t) / tMost, Y = (m: number) => H - pad.b - ((H - pad.t - pad.b) * m) / (1.06 * top), art = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'fo-chart', role: 'img', 'aria-label': 'Height of each rocket against time' });
    const tick = (v: number, unit: number) => { const raw = v / 5, p = 10 ** Math.floor(Math.log10(raw)), k = raw / p; return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * p * unit; }, dy = tick(1.06 * top, 1), dx = tick(tMost, 1);
    for (let m = 0; m <= 1.06 * top; m += dy) art.append(svg('path', { d: `M${pad.l} ${Y(m)}H${W - pad.r}`, class: 'grid' }), svg('text', { x: pad.l - 8, y: Y(m) + 4, 'text-anchor': 'end' }, m >= 1000 ? `${(m / 1000).toLocaleString('en-GB')} km` : `${m} m`)); for (let t = 0; t <= tMost; t += dx) art.append(svg('text', { x: X(t), y: H - pad.b + 20, 'text-anchor': 'middle' }, `${t} s`));
    art.append(svg('text', { x: pad.l, y: 14, class: 'axis' }, 'Height'), svg('text', { x: W - pad.r, y: H - 8, 'text-anchor': 'end', class: 'axis' }, 'Time since lift-off'));
    const lines = rows.map((r, i) => { const [A] = paintsOf(r.mark), tone = contrast(A, '#26282b') >= 2.6 ? A : contrast(WHITE, A) > 6 ? '#aeb9c0' : A, path = svg('path', { class: `line${r.own ? ' own' : ''}`, stroke: tone, d: '' }), dot = svg('circle', { r: r.own ? 5 : 3.5, fill: tone, class: r.own ? 'own' : '' }), name = svg('text', { class: `name${r.own ? ' own' : ''}`, x: 0, y: 0 }, short(r.name, 18)); art.append(path, dot, name); return { r, c: cues[i], path, dot, name }; });
    stage.replaceChildren(art, count, winner); canvas.remove();
    draw = (s: number) => {
      const a = at(s), ends: { y: number; e: SVGElement }[] = []; head_(s, a);
      lines.forEach((q, i) => { const stop = Math.min(a.t, q.r.flight.at); let d = ''; for (let k = 0; k <= 60; k++) { const t = (stop * k) / 60; d += `${k ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(heightAt(q.r.flight, t)).toFixed(1)}`; } q.path.setAttribute('d', d); const x = X(stop), y = Y(heightAt(q.r.flight, stop)); q.dot.setAttribute('cx', String(x)); q.dot.setAttribute('cy', String(y)); q.name.setAttribute('x', String(x + 9)); ends.push({ y, e: q.name }); sayState(i, a.t, a.hs[i]); q.path.classList.toggle('done', a.t >= q.r.flight.at); });
      ends.sort((p, q) => p.y - q.y); let free = -99; for (const q of ends) { const y = Math.max(q.y + 4, free + 13); q.e.setAttribute('y', String(y)); free = y; } // the names do not lie on each other
      if (tau >= TOTAL - SHOW.hold) showWinner(tau - (TOTAL - SHOW.hold)); if (tau >= TOTAL) ended();
    };
  } else {
    // ---- the picture ----
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !o.low, powerPreference: 'high-performance', alpha: false }); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, o.low ? 1.25 : 2));
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(LENS, 1, 0.5, 4000), sky = makeSky(), smokeMap = puffPicture(11), cloudMap = cloudPicture(29), smoke = makeCards(o.low ? 300 : 800, smokeMap), clouds = makeCards(o.low ? 44 : 110, cloudMap), near = makeCards(o.low ? 20 : 44, cloudMap), sparks = makeCards(80, smokeMap, true), rnd = dice(hashOf(rows.map((r) => r.id).join()));
    scene.fog = new THREE.Fog(0xb9d4ea, 30, 420); scene.add(sky.mesh, new THREE.HemisphereLight(0xdfeaff, 0x56604a, 1.15)); const sun = new THREE.DirectionalLight(0xfff2dc, 2.1); sun.position.set(6, 9, 7); scene.add(sun);
    let space = 2, xs = rows.map(() => 0), ground = makeGround(xs, o.low), half = 8, wideHalf = 12; clouds.mesh.renderOrder = 0; smoke.mesh.renderOrder = 2; near.mesh.renderOrder = 3; sparks.mesh.renderOrder = 4; scene.add(ground, smoke.mesh, clouds.mesh, near.mesh, sparks.mesh); // the clouds behind the rockets are drawn before the smoke, and those in front after it: nothing here writes how deep it is
    const birds = rows.map((r, i) => { const q = makeRocket(r.mark), trail = makeTrail(3.7 * i + 1); scene.add(q.group, trail.mesh); return { ...q, trail, cut: 0, emit: 0, since: -1, lean: (rnd() < 0.5 ? -1 : 1) * (0.9 + 0.5 * rnd()), drift: (rnd() - 0.5) * 1.4, y: 0, x: 0 }; });
    void Promise.all(rows.map((r) => ready(fontsFor(r.name, r.mark)))).then(() => { if (closed) return; birds.forEach((b, i) => { const p = paintBody(rows[i].mark); (b.group.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.map = p.map; b.paint.map.dispose(); b.paint = p; }); render(); }); // letters of a logo are painted again when their font has come
    // puffs of smoke: where, how fast, how old. A ring of them, the oldest is taken over
    const MAXP = smoke.max, px = new Float32Array(MAXP), py = new Float32Array(MAXP), pz = new Float32Array(MAXP), vx = new Float32Array(MAXP), vy = new Float32Array(MAXP), age = new Float32Array(MAXP).fill(9), life = new Float32Array(MAXP).fill(1), size = new Float32Array(MAXP), turn = new Float32Array(MAXP), tone = new Float32Array(MAXP), hot = new Float32Array(MAXP), stays = new Float32Array(MAXP); let nextP = 0; // stays: how much of the way of the air it does not go, because it comes along with its rocket
    const puff = (x: number, y: number, z: number, ux: number, uy: number, s: number, l: number, t: number, warm = 0, stay = 0) => { const i = nextP; stays[i] = stay; nextP = (nextP + 1) % MAXP; px[i] = x; py[i] = y; pz[i] = z; vx[i] = ux; vy[i] = uy; age[i] = 0; life[i] = l; size[i] = s; turn[i] = TAU * rnd(); tone[i] = t; hot[i] = warm; };
    const sp: { x: number; y: number; vx: number; vy: number; age: number }[] = [];
    /** The clouds: where each one is across the picture, how deep, and at which share of the cloud's height. */
    const puffs = Array.from({ length: clouds.max }, (_, i) => { const farOff = i % 3 === 0, high = i % 9 === 4; return { x: (rnd() - 0.5) * 2, z: farOff ? -70 + 45 * rnd() : -9 + 13 * rnd(), at: high ? 1.7 + 0.5 * rnd() : rnd(), size: farOff ? 14 + 16 * rnd() : high ? 6 + 6 * rnd() : 4 + 6 * rnd(), a: high ? 0.3 + 0.2 * rnd() : farOff ? 0.8 + 0.2 * rnd() : 0.55 + 0.4 * rnd(), flat: high ? 0.2 : 0.5 }; }); // a third of them far behind, large and slow; a few high and thin, long after the cloud
    let wasWarp = 0, groundY = 0, wake = 0;
    const layout = () => { const w = stage.clientWidth || 800, hh = stage.clientHeight || 500; renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); const tall = HALF; half = tall; wideHalf = tall * cam.aspect; space = clamp((1.56 * wideHalf) / Math.max(1, n), 0.95, 2.9); xs = rows.map((_, i) => (slotOf[i] - (n - 1) / 2) * space); scene.remove(ground); ground = makeGround([...xs].sort((a, b) => a - b), o.low); scene.add(ground); birds.forEach((b, i) => { b.x = xs[i]; }); };
    resize = () => { layout(); render(); };

    /** Everything at a moment `s` after lift-off. `dt`: how much of the picture's time has passed since the last one, for the smoke; 0 while it stands still. */
    const step = (s: number, dt: number) => {
      const a = at(s), up = clamp(a.best / top), floor = -0.56 * half, goal = 0.34 * half, A = goal - floor, yLead = floor + A * (1 - Math.exp(-a.best / A)), w = warp(a.best), most = 0.86 * half, G = Math.max(most, 0.2 * a.best);
      const sank = dt > 0 && s > 0 ? yLead - w - groundY : 0; /* how far the ground has sunk in the picture since the last one: the smoke that hangs over it sinks with it */ groundY = yLead - w; wake = dt > 0 ? mix(wake, clamp((w - wasWarp) / dt, 0, 34), 0.3) : wake; wasWarp = w; head_(s, a);
      // the camera: along the row at first, then back to where all of them fit, with a slow sway; at the end towards the one that is left
      const intro = ease(tau / (SHOW.intro - 0.4)), hold = ease((tau - (TOTAL - SHOW.hold - 1.5)) / 2.5), sway = 0.4 * Math.sin(0.23 * tau), full = HALF / Math.tan((LENS * Math.PI) / 360), far = mix(mix(0.36 * full, full, intro), 0.62 * full, hold), cx = mix(mix(-0.5 * (n - 1) * space * 0.6, sway, intro), birds[0].x, hold), cy = mix(mix(floor + 1.9, 0, intro), mix(0, yLead + 0.5 * LONG - 0.12 * half, hold), intro);
      const rise = ease(s / 2.5); cam.position.set(cx, mix(floor + mix(1.3, 2.4, intro), cy - 0.115 * far, rise), far); cam.lookAt(mix(cx * 0.5, birds[0].x, hold), cy, 0); // on the pad from the height of somebody who stands there; then from a little below, so that the horizon lies in the lower quarter of the picture cam.rotation.z += 0.008 * Math.sin(0.31 * tau);
      sky.u.uUp.value = up ** 0.75; sky.u.uWide.value = cam.aspect; { const v = new THREE.Vector3(0, cam.position.y, -2000).project(cam); sky.u.uLine.value = clamp(0.5 + 0.5 * v.y, 0, 0.9); }
      { const u = up ** 0.75, f = scene.fog as THREE.Fog; f.color.setRGB(mix(0.42, 0.40, u), mix(0.52, 0.55, u), mix(0.5, 0.78, u), THREE.SRGBColorSpace); f.near = mix(60, 4, clamp(a.best / 500)); f.far = mix(520, 50, clamp(a.best / 900)); } // the haze has the colour of the land in the sky's picture: the ground goes over into it without a seam
      ground.position.y = groundY; ground.visible = a.best < 1000;
      // the cloud: two layers, and loose clouds between them that pass the rockets
      const c0 = CLOUD[0] * top, c1 = CLOUD[1] * top, inCloud = clamp(Math.min((a.best - c0) / (0.04 * top), (c1 - a.best) / (0.04 * top))); fog.style.opacity = (0.2 * inCloud).toFixed(3); sky.u.uOver.value = clamp((a.best - c1) / (0.08 * top));
      const dim = mix(1, 0.82, up * up); clouds.begin(); near.begin(); for (const q of puffs) { const hc = c0 + (c1 - c0) * q.at, par = q.z < 0 ? 1 / (1 - 0.035 * q.z) : 1 + 0.05 * q.z, y = (yLead - (w - warp(hc))) * par, x = q.x * (wideHalf + 8) * (q.z < -20 ? 2.4 : 1); if (y > -half * 2.6 - q.size && y < half * 2.6 + q.size) (q.z > 0.4 ? near : clouds).add(x, y, q.z, q.size, dim, mix(dim, 0.9, 0.4 * up), mix(1, 0.92, up), q.a * (q.z > 0.4 ? 0.5 : 1), 0, q.flat * clamp(1 + (wake * par) / 30, 1, 1.5)); } clouds.end(); near.end();
      // the rockets
      birds.forEach((b, i) => {
        const c = cues[i], gap = Math.max(0, a.best - a.hs[i]), onPad = s <= 0 || (a.hs[i] < 0.2 && a.t < c.out); let y = onPad ? groundY + 0.1 : yLead - most * (1 - Math.exp(-gap / G)), x = b.x, rz = 0, rx = 0; const out = sayState(i, a.t, a.hs[i]), since = out ? Math.max(0, tau - (SHOW.intro + shownAt(plan, c.drop))) : -1; b.since = since;
        if (since >= 0 && c.how === 'top') { rz = b.lean * 2.3 * ease(since / 1.5); y -= 1.1 * since * since + 0.4 * since; x += b.drift * since; } // it tips over at the top of its flight, and falls away
        else if (since >= 0 && c.how === 'behind') { y -= 1.4 * since * since; rz = b.lean * 0.1 * ease(since); } // still climbing, far below: it slides out of the picture
        else if (since >= 0 && c.how === 'fail') { rz = b.lean * (7 * since + 1.2 * Math.sin(5 * since)); rx = 0.9 * Math.sin(3.3 * since); y += 1.3 * since - 2.1 * since * since; x += b.drift * 1.2 * since + 0.25 * Math.sin(6 * since); } // a comic tumble: a little hop, end over end, and away
        b.y = y; b.group.position.set(x, y, 0); b.group.rotation.set(rx, 0, rz); b.group.visible = y > -half - 9 && y < half + 9;
        const burning = s > 0 && a.t < c.out, lit = burning ? clamp(a.t / 0.25) * clamp((c.out - a.t) / 0.5 + 0.35) : 0, u = (b.flame.material as THREE.ShaderMaterial).uniforms; u.uT.value = tau + i; u.uOn.value = 0.95 * lit; b.flame.visible = lit > 0.01; b.flame.scale.set(1, 0.7 + 0.5 * lit, 1);
        // its trail: it begins at the nozzle while the motor burns, and falls away from it afterwards
        if (dt > 0) b.cut = burning || s <= 0 ? 0 : Math.min(99, b.cut + dt * (4 + 0.8 * wake + 0.5 * b.cut)); const tr = b.trail.u; b.trail.mesh.visible = s > 0 && b.cut < 2.4 * half; (tr.uAt.value as THREE.Vector3).set(x - Math.sin(rz) * 0.2, y - 0.12, -0.05); tr.uLong.value = 2.5 * half; tr.uCut.value = b.cut; tr.uFloor.value = groundY + 0.15; tr.uScroll.value = warp(a.hs[i]) + 3 * i; tr.uHot.value = lit; tr.uThin.value = clamp(a.t / 0.4);
        if (dt > 0 && burning && y - groundY < 5) { b.emit += dt * (o.low ? 16 : 40); while (b.emit >= 1) { b.emit--; puff(x + 0.3 * (rnd() - 0.5), groundY + 0.3 + 0.4 * rnd(), 0.8 * (rnd() - 0.5), (rnd() - 0.5) * 7.5, 0.4 + 1.3 * rnd(), 0.5 + 0.6 * rnd(), 1.8 + 1.6 * rnd(), 0.86 + 0.1 * rnd(), 0.4); } } // on the pad the smoke rolls out to the sides
        if (c.how === 'fail' && since >= 0 && !popped.has(i)) { popped.add(i); if (dt > 0) { for (let k = 0; k < (o.low ? 16 : 34); k++) { const ang = TAU * rnd(), v = 0.8 + 3 * rnd(); puff(x, y + 0.6, 0.3, v * Math.cos(ang), v * Math.sin(ang) + 0.5, 0.6 + 0.6 * rnd(), 1.5 + 1 * rnd(), 0.36 + 0.22 * rnd(), 0, 0.985); } for (let k = 0; k < 14; k++) { const ang = TAU * rnd(), v = 3 + 5 * rnd(); sp.push({ x, y: y + 0.2, vx: v * Math.cos(ang), vy: v * Math.sin(ang) + 1.5, age: 0 }); } o.sound?.pop(clamp(x / wideHalf, -1, 1)); } } // a harmless puff
        // its name and its height, beside it
        const tag = labels[i], p = new THREE.Vector3(x, y + LONG + 0.25, 0).project(cam), shown = b.group.visible && p.z < 1 && tau > 0.6 && (since < 0 || since < 1.4) && tau < TOTAL - 0.2; tag.hidden = !shown; if (shown) { const wpx = stage.clientWidth, hpx = stage.clientHeight; tag.style.transform = `translate(${((0.5 + 0.5 * p.x) * wpx).toFixed(1)}px, ${((0.5 - 0.5 * p.y) * hpx).toFixed(1)}px) translate(-50%, -100%)`; const text = out ? nth(rows[i].place) : s > 0 ? metres(a.hs[i]) : ''; if (tag.lastElementChild!.textContent !== text) tag.lastElementChild!.textContent = text; tag.classList.toggle('out', out); tag.style.opacity = since > 0.7 ? String(clamp(1 - (since - 0.7) / 0.7)) : '1'; }
      });
      // the smoke moves: it stays behind, grows and thins
      smoke.begin(); for (let i = 0; i < MAXP; i++) { if (age[i] >= life[i]) continue; if (dt > 0) { age[i] += dt; px[i] += vx[i] * dt; py[i] += vy[i] * dt + sank * (1 - stays[i]); vx[i] *= Math.exp(-1.6 * dt); if (py[i] < groundY + 0.2 && groundY > -half - 4 && !stays[i]) { py[i] = groundY + 0.2; vy[i] = 0.3; } size[i] += dt * (0.55 + 0.5 * size[i]); } const k = age[i] / life[i], aNow = 0.78 * (1 - k) ** 1.3 * clamp(age[i] / 0.06), glow = hot[i] * Math.max(0, 1 - age[i] / 0.22), t = tone[i]; smoke.add(px[i], py[i], pz[i], size[i], t + 0.5 * glow, t + 0.22 * glow, t - 0.06 * glow, aNow, turn[i]); } smoke.end();
      sparks.begin(); for (let i = sp.length - 1; i >= 0; i--) { const q = sp[i]; if (dt > 0) { q.age += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy -= 9 * dt; } if (q.age > 0.8) { sp.splice(i, 1); continue; } sparks.add(q.x, q.y, 0.2, 0.07, 1, 0.7, 0.3, 1 - q.age / 0.8); } sparks.end();
      if (tau >= TOTAL - SHOW.hold) showWinner(tau - (TOTAL - SHOW.hold)); if (tau >= TOTAL) ended();
      if (o.sound && dt > 0 && s > 0) { if (!heard) { heard = true; o.sound.start(); } o.sound.frame(a.t, dt > 0 ? clamp((flightTime(plan, s) - flightTime(plan, s - dt)) / dt, 0.2, 4) : 1, 30 + 0.4 * a.best); }
    };
    const render = () => renderer.render(scene, cam);
    draw = (s: number) => { step(s, 0); render(); };
    advance = step; show = render;
    dispose = () => { renderer.dispose(); smokeMap.dispose(); cloudMap.dispose(); for (const b of birds) b.dispose(); scene.traverse((v) => { const m = v as THREE.Mesh; m.geometry?.dispose?.(); const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []; for (const q of mats) { (q as THREE.MeshBasicMaterial).map?.dispose(); q.dispose(); } }); renderer.forceContextLoss(); };
    /** From the beginning: no smoke in the air, nobody has gone yet. */
    reset = (from: number) => { age.fill(9); sp.length = 0; popped = new Set(); wasWarp = warp(at(from).best); wake = 0; const t = flightTime(plan, from); birds.forEach((b, i) => { b.emit = 0; b.since = -1; b.cut = t >= cues[i].out ? 99 : 0; }); heard = false; };
    layout();
  }
  /** To a moment of the picture, as if it had run up to there: the smoke of the last seconds is in the air. */
  function seek(to: number) { const goal = clamp(to, 0, TOTAL); reset?.(Math.max(0, goal - 3) - SHOW.intro); if (goal < TOTAL) { finish?.remove(); finish = null; box.classList.remove('over'); if (goal < TOTAL - SHOW.hold) winner.hidden = true; } tau = Math.max(0, goal - 3); if (advance) for (; tau < goal - 1e-6; tau = Math.min(goal, tau + 1 / 30)) advance(tau - SHOW.intro, tau > 0 ? 1 / 30 : 0); /* the smoke of the last three seconds, without a picture of each step */ tau = goal; draw(tau - SHOW.intro); o.sound?.stop(); heard = true; }
  function loop() { cancelAnimationFrame(frame); if (closed || !playing) return; frame = requestAnimationFrame((now) => { const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; if (tau < TOTAL) { tau = Math.min(TOTAL, tau + dt); if (advance) { advance(tau - SHOW.intro, dt); show(); } else draw(tau - SHOW.intro); const sec = Math.floor(tau); if (sec !== told && tau > SHOW.intro) { told = sec; const flying = rows.filter((_, i) => flightTime(plan, tau - SHOW.intro) < cues[i].drop).length; said.textContent = flying > 1 ? `${flying} rockets are still flying.` : ''; } } if (tau < TOTAL) loop(); }); }
  function close() { if (closed) return; closed = true; cancelAnimationFrame(frame); o.sound?.stop(); sized?.disconnect(); removeEventListener('keydown', keys, true); document.removeEventListener('visibilitychange', hidden); dispose(); if (box.open) box.close(); box.remove(); delete (window as unknown as { flyoffShow?: unknown }).flyoffShow; o.closed?.(seen); }
  const hidden = () => { if (document.hidden && playing && !closed) setPlaying(false); }, keys = (e: KeyboardEvent) => { if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); setPlaying(!playing); } };
  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); box.addEventListener('close', () => close()); addEventListener('keydown', keys, true); document.addEventListener('visibilitychange', hidden);
  const sized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { resize(); if (!playing) draw(tau - SHOW.intro); }); box.showModal(); sized?.observe(stage); resize(); draw(-SHOW.intro); last = performance.now(); loop(); pause.focus();
  const api = { close, seek, /** For the checks: one moment, standing still. */ still(to: number) { setPlaying(false); seek(to); }, get at() { return tau; }, total: TOTAL, plan };
  (window as unknown as { flyoffShow?: typeof api }).flyoffShow = api; return api;
}
