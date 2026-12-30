// Bounced light in a scene (the rules and the sums are in lib/game/bounce.ts): the grid of probes as two small pictures with depth, one for the sun, the sky and the lamps, one for a flame of 1 cd,
// and the few lines that every lit material of the scene gets to read them. Cost for each pixel: six readings of a picture of some 120 × 5 × 15 points, no pass over the screen. The grid is
// worked out a few milliseconds at a time over the next pictures after the hour, the weather or the stand has changed; until it is done the last one stays, and then the new one comes in
// over a second (TURN), so that the light never jumps.
// The picture of the surroundings (scene.environment) knows no place: it lights a face under the roof like one in the open, from a sky and an even lit floor. With the grid, the sky's part counts by
// what a place sees of the sky, and the floor's part goes, because the grid holds what the real ground and walls send back there: less under a roof or over wet ground, more beside a sunlit wall or in
// the pool of a lamp. The shade close to things (shade.ts) darkens it like all light from the surroundings.
// The same lines make things wet in the rain (SHEEN below), because the grid knows what stands under a roof.
import * as THREE from 'three';
import { EACH, gather, hallBodies, layout, lightOn, mend, patchesOf, probes, rangeGround, type Body, type Floor, type Grid, type Light, type Patches, type V3 } from '../lib/game/bounce.ts';
import { solidsOf } from '../lib/game/around.ts';
import type { Site } from '../lib/game/site.ts';

const taken = new WeakMap<THREE.Material, object>(); // each material belongs to one scene
const TURN = 1000; // ms in which a new grid takes the place of the last one, and the first one comes in
const HEAD = /* glsl */ `
#define BOUNCED
#define FLOOR_BACK ( 1.0 - uBounceK.y )
uniform highp sampler3D uBounce, uFlameBack; uniform vec3 uBounceAt, uBounceBy, uBounceN, uFlameC, uBounceSky, uBounceFloor; uniform float uBounceWet; uniform vec2 uBounceK; // uBounceK: how much of it shows (0 in the views of a sensor), and whether the flame's share is in it
vec3 bounceKeep_ = vec3(1.0), filmRadiance_ = vec3(0.0); float skyOpen_ = 1.0, wetFilm_ = 0.0; // bounceKeep_: what is left of the light of the surroundings on this face (kept() in lib/game/bounce.ts). skyOpen_: the share of the sky that it sees. wetFilm_: how much of a film of water lies on it, and filmRadiance_: what that film mirrors (SHEEN below)
vec3 bounced(vec3 view, vec3 N){ vec3 e = vec3(0.0); if (uBounceK.x > 0.0) {
  vec3 n = normalize((vec4(N, 0.0) * viewMatrix).xyz), q = (cameraPosition - (vec4(view, 0.0) * viewMatrix).xyz + n * 0.3 - uBounceAt) * uBounceBy, in_ = clamp(q, vec3(0.0), uBounceN - 1.0), t = (in_ + 0.5) / uBounceN, w = n * n, off = abs(q - in_) / uBounceBy;
  vec3 sx = vec3((t.x + (n.x < 0.0 ? 0.0 : 1.0)) / 6.0, t.yz), sy = vec3((t.x + (n.y < 0.0 ? 2.0 : 3.0)) / 6.0, t.yz), sz = vec3((t.x + (n.z < 0.0 ? 4.0 : 5.0)) / 6.0, t.yz); // the three sides of the probes that this face is turned to
  vec4 g = w.x * textureLod(uBounce, sx, 0.0) + w.y * textureLod(uBounce, sy, 0.0) + w.z * textureLod(uBounce, sz, 0.0);
  if (uBounceK.y > 0.0 && uFlameC.r + uFlameC.g + uFlameC.b > 0.0) g.rgb += uFlameC * (w.x * textureLod(uFlameBack, sx, 0.0).rgb + w.y * textureLod(uFlameBack, sy, 0.0).rgb + w.z * textureLod(uFlameBack, sz, 0.0).rgb);
  float k = uBounceK.x * (1.0 - smoothstep(0.0, 4.0, max(off.x, max(off.y, off.z)))); /* past the last probes it fades out in 4 m */ vec3 sky = uBounceSky * (0.5 + 0.5 * n.y), low = uBounceFloor * (0.5 - 0.5 * n.y);
  e = max(g.rgb, vec3(0.0)) * k; skyOpen_ = mix(1.0, clamp(g.a, 0.0, 1.0), k); bounceKeep_ = mix(vec3(1.0), sky * clamp(g.a, 0.0, 1.0) / max(sky + low, vec3(1e-6)), k); } return e; }
`;

// Rain lies on what stands under the open sky. A wet thing has a film of water on it: the film is smooth and mirrors like water (2 % straight on, nearly all at a flat angle: Fresnel), what is
// under it is as rough as before but shines a little more, and where water soaks in (dull paint, concrete, wood) it is darker. Faces that look down and places under a roof stay dry (the share of the
// sky from the probes). Physics: the film's mirror law. Set by eye: how much smoother and how much darker, and how much of a film a dull thing holds. Cost: one more reading of the surroundings for each wet pixel.
const SHEEN = /* glsl */ `
#ifndef OWN_WET
if ( uBounceWet > 0.0 ) { wetFilm_ = uBounceWet * skyOpen_ * ( 0.35 + 0.65 * smoothstep( - 0.2, 0.6, ( vec4( normal, 0.0 ) * viewMatrix ).y ) ); float dull_ = material.roughness;
  material.diffuseColor *= 1.0 - 0.34 * wetFilm_ * smoothstep( 0.45, 0.9, dull_ ); wetFilm_ *= 1.0 - 0.85 * smoothstep( 0.55, 0.95, dull_ ); material.roughness = mix( dull_, min( dull_, 0.34 ), 0.7 * wetFilm_ ); } /* soil, bark and bare concrete soak the water up: they get darker, and hold little of a film that shines or mirrors. With all of it, thrown-up soil shone like foil */
#endif`;
const FILM = /* glsl */ `
#if defined( USE_ENVMAP ) && defined( STANDARD ) && ! defined( OWN_WET )
if ( wetFilm_ > 0.0 ) filmRadiance_ = getIBLRadiance( geometryViewDir, geometryNormal, 0.08 ) * bounceKeep_; /* what the film mirrors: the surroundings, or what the screen shows there (shade.ts) */
#endif`;
const FILM_END = /* glsl */ `
#ifndef OWN_WET
if ( wetFilm_ > 0.0 ) reflectedLight.indirectSpecular += wetFilm_ * ( 0.02 + 0.98 * pow( 1.0 - clamp( dot( geometryNormal, geometryViewDir ), 0.0, 1.0 ), 5.0 ) ) * filmRadiance_;
#endif`;

export type Bounce = ReturnType<typeof makeBounce>;
/** The bounced light of one scene. `G`: its probes; there are always as many of them. */
export function makeBounce(scene: THREE.Scene, first: Grid) {
  let G = first; const n = probes(G), w = 6 * G.nx, blank = () => { const t = new THREE.Data3DTexture(new Uint16Array(4 * w * G.ny * G.nz), w, G.ny, G.nz); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  const world = blank(), flame = blank(), u = { uBounce: { value: world }, uFlameBack: { value: flame }, uBounceAt: { value: new THREE.Vector3(G.x0, G.y0, G.z0) }, uBounceBy: { value: new THREE.Vector3(1 / G.dx, 1 / G.dy, 1 / G.dz) }, uBounceN: { value: new THREE.Vector3(G.nx, G.ny, G.nz) }, uFlameC: { value: new THREE.Color(0, 0, 0) }, uBounceSky: { value: new THREE.Vector3(1, 1, 1) }, uBounceFloor: { value: new THREE.Vector3(0, 0, 0) }, uBounceWet: { value: 0 }, uBounceK: { value: new THREE.Vector2(0, 0) } };
  let on = false, shown = true, has = false, hasFlame = false, wetNow = 0, P: Patches | null = null, bodies: readonly Body[] = []; const all = new Set<THREE.Material>();
  interface Job { E: Float32Array; out: Float32Array; next: number; to: Sheet; open: boolean; done: () => void }
  /** One of the two pictures: what it shows now, and the grid that is coming in. `since`: when the very first grid came, for the way in from nothing. */
  interface Sheet { tex: THREE.Data3DTexture; now: Float32Array; from: Float32Array; to: Float32Array | null; at: number; since: number }
  const sheet = (tex: THREE.Data3DTexture): Sheet => ({ tex, now: new Float32Array(4 * w * G.ny * G.nz), from: new Float32Array(4 * w * G.ny * G.nz), to: null, at: 0, since: -1 }), sheets = { world: sheet(world), flame: sheet(flame) };
  const send = (q: Sheet) => { const d = q.tex.image.data as unknown as Uint16Array; for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(q.now[i]); q.tex.needsUpdate = true; };
  const light = { sky: [1, 1, 1], floor: [0, 0, 0], skyFrom: [1, 1, 1], floorFrom: [0, 0, 0], skyTo: [1, 1, 1], floorTo: [0, 0, 0] }; // what the picture of the surroundings holds, which turns with the grid
  const jobs: { world?: Job; flame?: Job } = {}, ease = (a: number) => a * a * (3 - 2 * a), inOf = (q: Sheet, t: number) => (q.since < 0 ? 0 : ease(Math.min(1, (t - q.since) / TURN)));
  const level = (t = performance.now()) => { const k = on && shown && has ? inOf(sheets.world, t) : 0; u.uBounceK.value.set(k, k > 0 && hasFlame ? k * inOf(sheets.flame, t) : 0); u.uBounceWet.value = on && shown ? wetNow : 0; u.uBounceSky.value.set(light.sky[0], light.sky[1], light.sky[2]); u.uBounceFloor.value.set(light.floor[0], light.floor[1], light.floor[2]); };
  /** A grid is done: the first one is shown and comes in from nothing; a later one takes the place of what is shown now, over TURN. */
  const write = (j: Job) => { const t = layout(G, mend(G, j.out)), q = j.to, first = q.since < 0, time = performance.now(); if (!j.open) for (let i = 3; i < t.length; i += 4) t[i] = 1;
    if (first) { q.now.set(t); q.to = null; q.since = time; send(q); } else { q.from.set(q.now); q.to = t; q.at = time; } j.done(); if (q === sheets.world) { if (first) { light.sky = [...light.skyTo]; light.floor = [...light.floorTo]; } else { light.skyFrom = [...light.sky]; light.floorFrom = [...light.floor]; } } level(time); };
  /** The grids that are coming in, a step further. */
  const turn = (t: number) => { let moving = false; for (const q of [sheets.world, sheets.flame]) { if (q.since >= 0 && t - q.since < TURN) moving = true; if (!q.to) continue; moving = true; const a = Math.min(1, (t - q.at) / TURN), k = ease(a); for (let i = 0; i < q.now.length; i++) q.now[i] = q.from[i] + (q.to[i] - q.from[i]) * k; send(q);
      if (q === sheets.world) for (let c = 0; c < 3; c++) { light.sky[c] = light.skyFrom[c] + (light.skyTo[c] - light.skyFrom[c]) * k; light.floor[c] = light.floorFrom[c] + (light.floorTo[c] - light.floorFrom[c]) * k; } if (a >= 1) q.to = null; } if (moving || settling) level(t); settling = moving; }; let settling = false;
  /** A lit material reads the grid while this is on. When it is off, the material is as it was. */
  const take = (m: THREE.MeshStandardMaterial) => {
    if (taken.has(m)) return; taken.set(m, u); all.add(m); const was = m.onBeforeCompile, named = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey : () => was.toString(); m.addEventListener('dispose', () => all.delete(m));
    m.onBeforeCompile = (s, r) => { was.call(m, s, r); Object.assign(s.uniforms, u); if (!on) return;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`).replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nvec3 bounce_ = bounced( vViewPosition, normal );\n${SHEEN}`).replace('#include <lights_fragment_maps>', `irradiance += bounce_;${FILM}\n#include <lights_fragment_maps>\niblIrradiance *= bounceKeep_;`).replace('#include <lights_fragment_end>', `${FILM_END}\n#include <lights_fragment_end>`); };
    m.customProgramCacheKey = () => `${named.call(m)}${on ? '|bounce' : ''}`; if (on) m.needsUpdate = true;
  };
  return {
    u, get grid() { return G; }, get on() { return on; }, /** Whether there is still something to work out, or a grid still coming in. */ get busy() { const t = performance.now(); return on && (!!(jobs.world || jobs.flame) || [sheets.world, sheets.flame].some((q) => !!q.to || (q.since >= 0 && t - q.since < TURN))); },
    setOn(v: boolean) { if (v === on) return; on = v; for (const m of all) m.needsUpdate = true; level(); },
    /** Not in the views of a sensor. */ show(v: boolean) { shown = v; level(); },
    /** All lit materials that are in the scene now. Cheap when nothing is new. */
    ready() { if (!on) return; scene.traverse((o) => { const q = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if ((o as THREE.Mesh).isMesh && q && !Array.isArray(q) && q.isMeshStandardMaterial) take(q); }); },
    /** What stands there: the ground, the bodies, and the size of a patch, m. What was worked out for another place no longer holds. `grid`: the probes stand elsewhere now (as many as before). */
    place(floor: Floor | null, solid: readonly Body[], cell = 2, grid: Grid | null = null) { bodies = solid; P = patchesOf(floor, solid, cell); delete jobs.world; delete jobs.flame; if (grid && grid.nx === G.nx && grid.ny === G.ny && grid.nz === G.nz) { G = grid; u.uBounceAt.value.set(G.x0, G.y0, G.z0); u.uBounceBy.value.set(1 / G.dx, 1 / G.dy, 1 / G.dz); has = hasFlame = false; for (const q of [sheets.world, sheets.flame]) { q.since = -1; q.to = null; } level(); } }, // probes in other places: what is shown no longer fits, and the next grid comes in from nothing
    /** The lights of this hour. `sky`: the light of the sky on open level ground, and `floor`: the even lit floor that the picture of the surroundings holds (its colour times the light on it); the probes take the floor's place. Without them the picture of the surroundings is that of this very room and stays as it is: the probes only add what it lacks. */
    light(lights: readonly Light[], sky: V3 | null = null, floor: V3 | null = null) { if (!P) return; jobs.world = { E: lightOn(P, lights, bodies, sky ? 2 : 4), out: new Float32Array(EACH * n), next: 0, to: sheets.world, open: !!sky, done: () => { has = true; light.skyTo = [...(sky ?? [1, 1, 1])]; light.floorTo = [...(floor ?? [0, 0, 0])]; } }; },
    /** Where the flame lies, as a line. Its bounce is worked out for 1 cd and follows `fire`. Without a line there is none. */
    flameAt(line: readonly [V3, V3] | null) { delete jobs.flame; if (!P || !line) { hasFlame = false; sheets.flame.since = -1; sheets.flame.to = null; level(); return; } jobs.flame = { E: lightOn(P, [{ line, I: [1, 1, 1] }], bodies), out: new Float32Array(EACH * n), next: 0, to: sheets.flame, open: true, done: () => { hasFlame = true; } }; },
    /** How wet things under the open sky are, 0 to 1 (wetter() in lib/game/bounce.ts). */ wet(v: number) { wetNow = v; level(); },
    /** The light of the flame now: its colour times its candelas. */
    fire(c: THREE.Color, k: number) { u.uFlameC.value.setRGB(c.r * k, c.g * k, c.b * k); },
    /** Works for about `ms` milliseconds on what is still to be worked out; all of it with Infinity. */
    work(ms = 3) { if (!on || !P) return; turn(performance.now()); const end = performance.now() + ms; for (const k of ['world', 'flame'] as const) { const j = jobs[k]; if (!j) continue; while (j.next < n) { const to = Math.min(n, j.next + 12); gather(G, P, j.E, bodies, j.out, j.next, to); j.next = to; if (performance.now() > end) return; } delete jobs[k]; write(j); } },
    dispose() { world.dispose(); flame.dispose(); },
  };
}

/** The bodies of the range with their colours (what they send back, set by eye from their paint): the roof and the walls of the shelter, the thrust block, the bed, the pale buildings, the barrier. */
export function rangeBodies(site: Site, long: number, far: readonly (readonly [number, number, number, number, number])[]): Body[] {
  return solidsOf(site, long, far).map(({ b }, i): Body => ({ b, rho: i < 6 ? [0.42, 0.43, 0.42] /* sheet, galvanised and painted */ : i === 6 ? [0.50, 0.46, 0.38] /* cast concrete */ : i === 7 ? [0.10, 0.10, 0.11] /* the painted bed */ : [0.55, 0.52, 0.45] /* white walls */ }));
}
/** The ground of the range, as far as the probes reach. */
export const rangeFloor = (damp: number): Floor => ({ x0: -14, x1: 28, z0: -17, z1: 15, cell: 2, rho: (x, z) => rangeGround(x, z, damp) });

/** The machine hall: the sun through the glass in the roof falls on the floor and on the rear wall, and they light what stands near. The hall's own picture of its surroundings holds an even floor without these patches, and stays. */
export const HALL_PROBES = [21, 5, 7] as const;
export const hallGrid = (plan: { x0: number; x1: number; z0: number; z1: number }): Grid => { const [nx, ny, nz] = HALL_PROBES, x0 = plan.x0 + 1.5, z0 = plan.z0 + 0.8; return { x0, y0: 0.4, z0, dx: (plan.x1 - 1.5 - x0) / (nx - 1), dy: 1.5, dz: (plan.z1 - 0.8 - z0) / (nz - 1), nx, ny, nz }; };
export function hallPlace(b: Bounce, plan: { x0: number; x1: number; z0: number; z1: number }, roof: Parameters<typeof hallBodies>[1], way: V3, sun: V3) {
  b.place({ x0: plan.x0, x1: plan.x1, z0: plan.z0, z1: plan.z1, cell: 1.5, rho: () => [0.235, 0.228, 0.212] /* the floor, as floor.ts paints it */ }, hallBodies(plan, roof, [0.52, 0.54, 0.53]), 3, hallGrid(plan)); b.light([{ sun: way, E: sun }]);
}
