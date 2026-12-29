// Bounced light in a scene (the rules and the sums are in lib/game/bounce.ts): the grid of probes as two small pictures with depth, one for the sun, the sky and the lamps, one for a flame of 1 cd,
// and the few lines that every lit material of the scene gets to read them. Cost for each pixel: six readings of a picture of some 120 × 5 × 13 points, no pass over the screen. The grid is
// worked out a few milliseconds at a time over the next pictures after the hour, the weather or the stand has changed; until it is done the last one stays.
// The picture of the surroundings (scene.environment) knows no place: it lights a face under the roof like one in the open, from a sky and an even lit floor. With the grid, the sky's part counts by
// what a place sees of the sky, and the floor's part goes, because the grid holds what the real ground and walls send back there: less under a roof or over wet ground, more beside a sunlit wall or in
// the pool of a lamp. The shade close to things (shade.ts) darkens it like all light from the surroundings.
import * as THREE from 'three';
import { EACH, gather, layout, lightOn, mend, patchesOf, probes, rangeGround, type Body, type Floor, type Grid, type Light, type Patches, type V3 } from '../lib/game/bounce.ts';
import { solidsOf } from '../lib/game/around.ts';
import type { Site } from '../lib/game/site.ts';

const taken = new WeakMap<THREE.Material, object>(); // each material belongs to one scene
const HEAD = /* glsl */ `
#define BOUNCED
#define FLOOR_BACK ( 1.0 - uBounceK.y )
uniform highp sampler3D uBounce, uFlameBack; uniform vec3 uBounceAt, uBounceBy, uBounceN, uFlameC, uBounceSky, uBounceFloor; uniform float uBounceWet; uniform vec2 uBounceK; // uBounceK: how much of it shows (0 in the views of a sensor), and whether the flame's share is in it
vec3 bounceKeep_ = vec3(1.0); float skyOpen_ = 1.0; // what is left of the light of the surroundings on this face (kept() in lib/game/bounce.ts), and the share of the sky that it sees
vec3 bounced(vec3 view, vec3 N){ vec3 e = vec3(0.0); if (uBounceK.x > 0.0) {
  vec3 n = normalize((vec4(N, 0.0) * viewMatrix).xyz), q = (cameraPosition - (vec4(view, 0.0) * viewMatrix).xyz + n * 0.3 - uBounceAt) * uBounceBy, in_ = clamp(q, vec3(0.0), uBounceN - 1.0), t = (in_ + 0.5) / uBounceN, w = n * n, off = abs(q - in_) / uBounceBy;
  vec3 sx = vec3((t.x + (n.x < 0.0 ? 0.0 : 1.0)) / 6.0, t.yz), sy = vec3((t.x + (n.y < 0.0 ? 2.0 : 3.0)) / 6.0, t.yz), sz = vec3((t.x + (n.z < 0.0 ? 4.0 : 5.0)) / 6.0, t.yz); // the three sides of the probes that this face is turned to
  vec4 g = w.x * textureLod(uBounce, sx, 0.0) + w.y * textureLod(uBounce, sy, 0.0) + w.z * textureLod(uBounce, sz, 0.0);
  if (uBounceK.y > 0.0 && uFlameC.r + uFlameC.g + uFlameC.b > 0.0) g.rgb += uFlameC * (w.x * textureLod(uFlameBack, sx, 0.0).rgb + w.y * textureLod(uFlameBack, sy, 0.0).rgb + w.z * textureLod(uFlameBack, sz, 0.0).rgb);
  float k = uBounceK.x * (1.0 - smoothstep(0.0, 4.0, max(off.x, max(off.y, off.z)))); /* past the last probes it fades out in 4 m */ vec3 sky = uBounceSky * (0.5 + 0.5 * n.y), low = uBounceFloor * (0.5 - 0.5 * n.y);
  e = max(g.rgb, vec3(0.0)) * k; skyOpen_ = mix(1.0, clamp(g.a, 0.0, 1.0), k); bounceKeep_ = mix(vec3(1.0), sky * clamp(g.a, 0.0, 1.0) / max(sky + low, vec3(1e-6)), k); } return e; }
`;

// Rain lies on what stands under the open sky: a film of water fills the grain, so a wet thing shines more and, where it soaks in (dull paint, concrete, wood), is darker. Faces that look down and
// places under a roof stay dry (the share of the sky from the probes). Set by eye: how smooth and how dark. Cost: nothing to read.
const SHEEN = /* glsl */ `
#ifndef OWN_WET
if ( uBounceWet > 0.0 ) { float wet_ = uBounceWet * skyOpen_ * ( 0.35 + 0.65 * smoothstep( - 0.2, 0.6, ( vec4( normal, 0.0 ) * viewMatrix ).y ) ), dull_ = material.roughness;
  material.roughness = mix( dull_, min( dull_, 0.16 ), 0.85 * wet_ ); material.diffuseColor *= 1.0 - 0.34 * wet_ * smoothstep( 0.45, 0.9, dull_ ); }
#endif`;

export type Bounce = ReturnType<typeof makeBounce>;
/** The bounced light of one scene. `G`: its probes; they stay where they are. */
export function makeBounce(scene: THREE.Scene, G: Grid) {
  const n = probes(G), w = 6 * G.nx, blank = () => { const t = new THREE.Data3DTexture(new Uint16Array(4 * w * G.ny * G.nz), w, G.ny, G.nz); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  const world = blank(), flame = blank(), u = { uBounce: { value: world }, uFlameBack: { value: flame }, uBounceAt: { value: new THREE.Vector3(G.x0, G.y0, G.z0) }, uBounceBy: { value: new THREE.Vector3(1 / G.dx, 1 / G.dy, 1 / G.dz) }, uBounceN: { value: new THREE.Vector3(G.nx, G.ny, G.nz) }, uFlameC: { value: new THREE.Color(0, 0, 0) }, uBounceSky: { value: new THREE.Vector3(1, 1, 1) }, uBounceFloor: { value: new THREE.Vector3(0, 0, 0) }, uBounceWet: { value: 0 }, uBounceK: { value: new THREE.Vector2(0, 0) } };
  let on = false, shown = true, has = false, hasFlame = false, P: Patches | null = null, bodies: readonly Body[] = []; const all = new Set<THREE.Material>();
  interface Job { E: Float32Array; out: Float32Array; next: number; to: THREE.Data3DTexture; done: () => void }
  const jobs: { world?: Job; flame?: Job } = {}, level = () => { u.uBounceK.value.set(on && shown && has ? 1 : 0, on && shown && has && hasFlame ? 1 : 0); };
  const write = (j: Job) => { const t = layout(G, mend(G, j.out)), d = j.to.image.data as unknown as Uint16Array; for (let i = 0; i < t.length; i++) d[i] = THREE.DataUtils.toHalfFloat(t[i]); j.to.needsUpdate = true; j.done(); level(); };
  /** A lit material reads the grid while this is on. When it is off, the material is as it was. */
  const take = (m: THREE.MeshStandardMaterial) => {
    if (taken.has(m)) return; taken.set(m, u); all.add(m); const was = m.onBeforeCompile, named = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey : () => was.toString(); m.addEventListener('dispose', () => all.delete(m));
    m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, u); if (!on) return;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nvec3 bounce_ = bounced( vViewPosition, normal );\n${SHEEN}`).replace('#include <lights_fragment_maps>', 'irradiance += bounce_;\n#include <lights_fragment_maps>\niblIrradiance *= bounceKeep_;'); };
    m.customProgramCacheKey = () => `${named.call(m)}${on ? '|bounce' : ''}`; if (on) m.needsUpdate = true;
  };
  return {
    u, grid: G, get on() { return on; }, /** Whether there is still something to work out. */ get busy() { return on && !!(jobs.world || jobs.flame); },
    setOn(v: boolean) { if (v === on) return; on = v; for (const m of all) m.needsUpdate = true; level(); },
    /** Not in the views of a sensor. */ show(v: boolean) { shown = v; level(); },
    /** All lit materials that are in the scene now. Cheap when nothing is new. */
    ready() { if (!on) return; scene.traverse((o) => { const q = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if ((o as THREE.Mesh).isMesh && q && !Array.isArray(q) && q.isMeshStandardMaterial) take(q); }); },
    /** What stands there: the ground, the bodies, and the size of a patch, m. What was worked out for another place no longer holds. */
    place(floor: Floor | null, solid: readonly Body[], cell = 2) { bodies = solid; P = patchesOf(floor, solid, cell); delete jobs.world; delete jobs.flame; },
    /** The lights of this hour. `sky`: the light of the sky on open level ground, and `floor`: the even lit floor that the picture of the surroundings holds (its colour times the light on it); the probes take the floor's place. */
    light(lights: readonly Light[], sky: V3, floor: V3) { if (!P) return; jobs.world = { E: lightOn(P, lights, bodies), out: new Float32Array(EACH * n), next: 0, to: world, done: () => { has = true; u.uBounceSky.value.set(...sky); u.uBounceFloor.value.set(...floor); } }; },
    /** Where the flame lies, as a line. Its bounce is worked out for 1 cd and follows `fire`. Without a line there is none. */
    flameAt(line: readonly [V3, V3] | null) { delete jobs.flame; if (!P || !line) { hasFlame = false; level(); return; } jobs.flame = { E: lightOn(P, [{ line, I: [1, 1, 1] }], bodies), out: new Float32Array(EACH * n), next: 0, to: flame, done: () => { hasFlame = true; } }; },
    /** How wet things under the open sky are, 0 to 1 (wetter() in lib/game/bounce.ts). */ wet(v: number) { u.uBounceWet.value = v; },
    /** The light of the flame now: its colour times its candelas. */
    fire(c: THREE.Color, k: number) { u.uFlameC.value.setRGB(c.r * k, c.g * k, c.b * k); },
    /** Works for about `ms` milliseconds on what is still to be worked out; all of it with Infinity. */
    work(ms = 3) { if (!on || !P) return; const end = performance.now() + ms; for (const k of ['world', 'flame'] as const) { const j = jobs[k]; if (!j) continue; while (j.next < n) { const to = Math.min(n, j.next + 12); gather(G, P, j.E, bodies, j.out, j.next, to); j.next = to; if (performance.now() > end) return; } delete jobs[k]; write(j); } },
    dispose() { world.dispose(); flame.dispose(); },
  };
}

/** The bodies of the range with their colours (what they send back, set by eye from their paint): the roof and the walls of the shelter, the thrust block, the bed, the pale buildings, the barrier. */
export function rangeBodies(site: Site, long: number, far: readonly (readonly [number, number, number, number, number])[]): Body[] {
  return solidsOf(site, long, far).map(({ b }, i): Body => ({ b, rho: i < 6 ? [0.42, 0.43, 0.42] /* sheet, galvanised and painted */ : i === 6 ? [0.50, 0.46, 0.38] /* cast concrete */ : i === 7 ? [0.10, 0.10, 0.11] /* the painted bed */ : [0.55, 0.52, 0.45] /* white walls */ }));
}
/** The ground of the range, as far as the probes reach. */
export const rangeFloor = (damp: number): Floor => ({ x0: -14, x1: 28, z0: -13, z1: 15, cell: 2, rho: (x, z) => rangeGround(x, z, damp) });
