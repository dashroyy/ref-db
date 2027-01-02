// The player's own case, as it lies on the machines of the hall: its diameter, wall, length and metal are those of the design, and its look is that of the studio (materials.ts).
import * as THREE from 'three';
import { overall } from '../../lib/game/outline.ts';
import { caseRi, metalOf, type MotorDesign } from '../../lib/game/motor.ts';
import { buildMotor, revolve, FULL, type Motor } from '../geometry.ts';
import { dress, faces, ownMaterials, seamOf, type Materials } from '../materials.ts';
import type { Surface } from './surface.ts';

export interface Sizes { /** Outer radius, wall and length of the tube, m. */ R: number; wall: number; L: number; /** Size of tools against those for a case of 200 mm. */ s: number; /** Height of the axis of the work over the floor, m. */ Y: number; rho: number }
/** The length of the charge, mm, out of these sizes: a station asks with it in how many pieces the plan makes the case. */
export const grainOf = ({ L, R }: Pick<Sizes, 'L' | 'R'>) => ({ grainLength: Math.round(1000 * L - 600 * R) });
export function sizesOf(d: MotorDesign): Sizes { const R = d.caseOd / 2000, k = d.caseOd / 200; return { R, wall: d.caseOd / 2000 - caseRi(d) / 1000, L: (d.grainLength + 60 * k) / 1000, s: Math.min(3.2, Math.max(0.55, k ** 0.6)), Y: Math.max(1.06, 0.74 + 1.5 * R), rho: metalOf(d).heat.rho }; }

const HOT = /* glsl */ `vec3 hot_(float t){ return vec3(1.0, 0.0, 0.0) * smoothstep(0.02, 0.45, t) * 1.3 + vec3(0.6, 0.55, 0.0) * smoothstep(0.25, 0.75, t) * 2.2 + vec3(1.4, 2.0, 2.4) * smoothstep(0.62, 1.0, t) * 2.2; }`;
export function makeWork(shared: Materials, S: Surface, first: MotorDesign) {
  const M = ownMaterials(shared); faces(M, 0.12); let d = first, size = sizesOf(d), motor: Motor | null = null;
  /** The torch: its place along the tube, m, and how hot the metal under it is, 0–1. */
  const torch = { value: new THREE.Vector4(0, 0, 0, 0) }, tubeM = M.case.clone(); // the tube on the welder: its seam is only there behind the torch
  faces({ ...ownMaterials(shared), case: tubeM }, 0.12); /* the other ones have their faces already */ tubeM.userData.more = { uTorch: torch }; tubeM.userData.key = 'seam';
  S.take(tubeM, false, { head: `uniform vec4 uTorch; ${HOT}`, map: '', vertex: ['', ''], after: /* glsl */ `{ float r = length(vObj.yz), sd = (atan(vObj.z, vObj.y) - 0.98) * r, b = uTorch.x - vObj.x, k = uTorch.z; if (uTorch.w > 0.5) {
      float gap = step(b, 0.0) * smoothstep(0.0014 * k + 0.0007, 0.0004 * k, abs(sd)), tack = smoothstep(0.0055 * k, 0.0035 * k, length(vec2((fract(vObj.x / (0.11 * k)) - 0.5) * 0.11 * k * 0.6, sd))); reflectedLight.directDiffuse *= 1.0 - 0.9 * gap * (1.0 - tack); reflectedLight.indirectDiffuse *= 1.0 - 0.9 * gap * (1.0 - tack); reflectedLight.indirectSpecular *= 1.0 - 0.88 * gap * (1.0 - tack); reflectedLight.directSpecular *= 1.0 - 0.9 * gap;
      float back = max(b, 0.0) / k, near_ = b < 0.0 ? exp(b * 420.0 / k) : 1.0, wide = 0.0032 + 0.018 * sqrt(back * 0.09), t = uTorch.y * near_ * exp(-back / 0.075) * exp(-sd * sd / (wide * wide * k * k)); totalEmissiveRadiance += hot_(t) * 4.0; } }` });
  for (const [m, key] of [[M.case, 'c'], [M.closure, 'cl'], [M.black, 'b'], [M.steel, 's'], [M.rubber, 'r'], [M.wrap, 'w'], [M.graphite, 'g'], [M.cone, 'co'], [M.seal, 'se'], [M.pin, 'p'], [M.lock, 'lk'], [M.backing, 'ba'], [M.grid, 'gr'], [M.charge, 'ch'], [M.burning, 'bu'], [M.sleeve, 'sl'], [M.filler, 'fi']] as const) { m.userData.key = key; S.take(m as THREE.MeshStandardMaterial); }
  const cuts: THREE.MeshPhysicalMaterial[] = [], wear = () => { dress(M, d); for (const m of [tubeM, ...cuts]) dress({ ...M, case: m as typeof M.case }, d); const k = d.caseOd / 200, q = seamOf(tubeM); torch.value.z = k; if (q) q.value.set(-size.L / 2 - 0.02, size.L / 2, d.caseOd / 2000, size.rho < 3500 ? 0.4 : 1); }; wear();
  return {
    M, tubeM, torch, seam: () => seamOf(tubeM)!.value, get d() { return d; }, get size() { return size; },
    /** Another motor. Everything that was made of the old one has to be made again by whoever made it. */
    set(next: MotorDesign) { d = next; size = sizesOf(d); motor?.dispose(); motor = null; wear(); },
    /** The metal of the case, but only on one side of a place along the tube: `side` 1 is what lies below that x. For a tube that is still growing. */
    part(uEdge: { value: number }, side: 1 | -1) { const m = M.case.clone(); faces({ ...ownMaterials(shared), case: m }, 0.12); m.userData.more = { uEdge }; m.userData.key = `part${side}`; S.take(m, false, { head: 'uniform float uEdge;', map: `if (vObj.x ${side > 0 ? '>' : '<'} uEdge) discard;`, after: '', vertex: ['', ''] }); dress({ ...M, case: m }, d); cuts.push(m as unknown as THREE.MeshPhysicalMaterial); return { material: m, done() { cuts.splice(cuts.indexOf(m as unknown as THREE.MeshPhysicalMaterial), 1); m.dispose(); } }; },
    /** A piece of tube with its middle at x = 0. */
    tube(L = size.L, R = size.R, wall = size.wall, seg = 128) { return revolve([[-500 * L, 1000 * (R - wall)], [500 * L, 1000 * (R - wall)], [500 * L, 1000 * R], [-500 * L, 1000 * R]], FULL, seg); },
    /** The whole motor, with its middle at x = 0: built once and lent to the station that shows it. */
    motor(): Motor { if (!motor) { motor = buildMotor(d, M, FULL, 72); const o = overall(d); motor.group.position.x = -(o.head + o.length / 2) / 1000; } return motor; },
    /** A copy of the whole motor to stand somewhere. It uses the shapes of the first one. */
    copy(): THREE.Group { const m = this.motor(), inside = (['charge', 'insulation', 'seal'] as const).map((k) => m.parts[k]); for (const p of inside) p.visible = false; /* it is closed: nobody sees them */ const g = m.group.clone(true); for (const p of inside) p.visible = true; g.userData.fine = true; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true; }); return g; },
  };
}
export type Work = ReturnType<typeof makeWork>;
