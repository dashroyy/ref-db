// Two eggs in the sky over the range. 'star': a falling star that crosses the night sky now and then, over the wood behind the long house; a click on its track finds it. 'newyear': when a
// motor has been fired on the first of January, fireworks go up behind the wood for a few seconds. Both are light alone: a sensor does not see them, they are behind the trees and the roof
// where those stand in the way, and they stay away for a player who asked for less movement. Until one of them is due, each is a mesh that is not drawn.
import * as THREE from 'three';
import { rng } from '../materials.ts';

/** A falling star: a streak that runs along a short track in a second. `track`: where it runs, for the click. */
export function makeStar() {
  const u = { uK: { value: 0 }, uA: { value: 0 } }, mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uK, uA; varying vec2 v; void main(){ float across = (v.y - 0.5) * 2.0, tail = smoothstep(uK - 0.42, uK, v.x) * step(v.x, uK), head = exp(-pow((v.x - uK) * 60.0, 2.0)); gl_FragColor = vec4(vec3(1.9, 2.2, 2.9) * uA * (tail * tail * exp(-across * across * 30.0) + 1.6 * head * exp(-across * across * 6.0)), 1.0); }' }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 2; mesh.name = 'egg-star'; let t = -1; const SECS = 1.1, SEEN = 3.4, r = rng(Math.floor(1e6 * Math.random())), from = new THREE.Vector3(), to = new THREE.Vector3(), balls: [number, number, number, number][] = [];
  return { mesh, balls,
    /** Let one fall now. */ go() { const way = r() < 0.5 ? -1 : 1; from.set(-20 + 44 * r(), 62 + 22 * r(), -172); to.set(from.x + way * (34 + 16 * r()), from.y - 13 - 9 * r(), -172); mesh.position.copy(from).add(to).multiplyScalar(0.5); mesh.scale.set(from.distanceTo(to), 2.6, 1); mesh.rotation.z = Math.atan2(to.y - from.y, to.x - from.x); mesh.updateMatrixWorld(); balls.length = 0; for (const k of [0.25, 0.5, 0.75]) balls.push([from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z, 13]); t = 0; mesh.visible = true; },
    /** `real` s on. Returns true while it can still be seen or found. */
    step(real: number) { if (t < 0) return false; t += real; u.uK.value = Math.min(1.2, t / SECS); u.uA.value = t < SECS ? Math.min(1, 6 * t) : Math.max(0, 1 - (t - SECS) / 0.5); if (t > SECS + 0.5) mesh.visible = false; if (t > SEEN) { t = -1; balls.length = 0; } return t >= 0; },
    stop() { t = -1; mesh.visible = false; balls.length = 0; }, get on() { return t >= 0; } };
}

/** Fireworks behind the wood: five bursts in seven seconds. Where each spark is follows from the time alone, so the picture is the same however fast the computer is. */
export function makeFireworks() {
  const r = rng(2027), N = 64, at: number[] = [], dir: number[] = [], col: number[] = [], pos: number[] = [], TONES = [[3.2, 1.5, 0.5], [0.7, 2.2, 3.2], [3.0, 0.6, 0.5], [2.8, 2.5, 1.0], [1.0, 3.0, 1.2]];
  for (let b = 0; b < 5; b++) { const c = [4 + 26 * r(), 23 + 9 * r(), -80 + 8 * r(), 0.2 + 1.25 * b]; for (let i = 0; i < N; i++) { const z = 2 * r() - 1, a = 2 * Math.PI * r(), s = Math.sqrt(1 - z * z), k = 0.75 + 0.25 * r(); at.push(...c); dir.push(s * Math.cos(a) * k, z * k, s * Math.sin(a) * k); col.push(...TONES[b]); pos.push(0, 0, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 4)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  const u = { uT: { value: 0 }, uTall: { value: 540 } }, mesh = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 aAt; attribute vec3 aDir, aCol; uniform float uT, uTall; varying vec4 vC; void main(){ float t = uT - aAt.w, live = step(0.0, t) * (1.0 - smoothstep(1.3, 2.4, t)); t = max(t, 0.0); vec3 p = aAt.xyz + aDir * 8.5 * (1.0 - exp(-2.4 * t)) - vec3(0.0, 1.5 * t * t, 0.0); vec4 e = viewMatrix * vec4(p, 1.0); vC = vec4(aCol * live * (0.5 + 0.5 * exp(-3.0 * t)), 1.0); gl_Position = projectionMatrix * e; gl_PointSize = live * uTall * 0.28 / -e.z; }',
    fragmentShader: 'varying vec4 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float a = max(0.0, 1.0 - 4.0 * dot(d, d)); gl_FragColor = vec4(vC.rgb * a * a, 1.0); }' }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 2; mesh.name = 'egg-newyear'; let t = -1; const SECS = 8;
  return { mesh, go() { t = 0; mesh.visible = true; }, step(real: number, tall: number) { if (t < 0) return false; t += real; u.uT.value = t; u.uTall.value = tall; if (t > SECS) { t = -1; mesh.visible = false; } return t >= 0; }, stop() { t = -1; mesh.visible = false; }, get on() { return t >= 0; } };
}
/** The first of January, by the clock of the player. */
export const newYearsDay = (d = new Date()) => d.getMonth() === 0 && d.getDate() === 1;
