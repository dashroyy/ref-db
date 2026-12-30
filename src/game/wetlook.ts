// Long reflections on wet ground. A puddle is flat and shows a lamp as a point (ground.ts). The wet film on rough concrete and asphalt is water over grain: each small face of it is tilted a little, and a
// face tilted towards the eye shows what stands higher. So a lamp or a flame is drawn out into a streak that runs from under itself towards the eye, long and narrow, and by day the wet ground carries
// a blurred picture of the sky, the wall and the trees. In the mirrored picture a tilt towards the eye is a step down the picture, the same step for every place on the ground: so the streaks are one
// blur of the mirrored picture along its height, made once for each picture at a quarter of its size, and the ground reads it once. The blur is made in two steps, a short one (16 readings,
// as close together as the copy of the picture that they read is coarse) and a long one over the result (24 readings, no further apart than the short one is wide): so a lamp of a few points
// leaves one unbroken smear, brightest at its mirror image, and not a row of bars. Sideways the smear is as wide as the eye looks steeply down on the place: a line far off, a broad pale band near the eye.
// For that the mirror has to see what stands high above the ground, a lamp on its post, although its mirror image lies below the lower edge of the screen: its picture reaches further down than the screen.
// Physics: the law of the mirror, tilts spread as a bell curve (0.1 as their usual slope: a game value near what wet asphalt shows), and no face that would look under the ground. Set by eye: how much of the ground is film.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import type { Reflector } from 'three/examples/jsm/objects/Reflector.js';

/** How much further down than the screen the mirror's picture reaches, in heights of the screen, and how much higher its picture is for that (a little coarser for it). */
export const DEEP = 0.6, TALL = 1.28;
const SLOPE = 0.1; // the usual slope of the film's small faces
const SHORT = { taps: 16, wide: 3.3 }, LONG = { taps: 24, wide: 5 }; // readings of each step, and the width of its bell curve in readings: both reach 2.3 widths to each side

export function makeStreak(mirror: Reflector) {
  const from = mirror.getRenderTarget(); from.texture.generateMipmaps = true; from.texture.minFilter = THREE.LinearMipmapLinearFilter; // the blur reads it coarse, between two of its copies, so that a lamp of a few points does not flicker
  const target = () => new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }), mid = target(), out = target(); out.texture.generateMipmaps = true; out.texture.minFilter = THREE.LinearMipmapLinearFilter; // the ground reads the blur coarser the nearer it lies to the eye (`spread`), between two of its copies
  // uK: where the horizon lies in the picture (0 at its lower edge), the step between two readings (in heights of the picture), the width of the bell in readings, and how coarse a copy is read. uLeast: the least share of the readings that counts as all of them
  const pass = (taps: number, tex: THREE.Texture) => { const u = { tFrom: { value: tex }, uK: { value: new THREE.Vector4() }, uLeast: { value: 0 } }; return { u, quad: new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `uniform sampler2D tFrom; uniform vec4 uK; uniform float uLeast; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0); float s = 0.0, all = 0.0; for (int i = 0; i < ${taps}; i++) { float f = float(i) - ${((taps - 1) / 2).toFixed(1)}, w = exp(-0.5 * f * f / (uK.z * uK.z)), y = vUv.y - f * uK.y; all += w; if (y < uK.x && y > 0.0) { c += w * min(textureLod(tFrom, vec2(vUv.x, y), uK.w).rgb, vec3(400.0)); s += w; } } // above the horizon of the mirrored picture there is nothing: such a face would look under the ground
        gl_FragColor = vec4(c / max(s, max(uLeast * all, 1e-4)), 1.0); }` })) }; };
  const short = pass(SHORT.taps, from.texture), long = pass(LONG.taps, mid.texture); long.u.uLeast.value = 0.5; // near the horizon half of the faces would look under the ground: what is left does not shine twice as bright for it
  const deep = new THREE.PerspectiveCamera(), S = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1 / (1 + DEEP), 0, DEEP / (1 + DEEP), 0, 0, 1, 0, 0, 0, 0, 1), f = new THREE.Vector3(), v = new THREE.Vector4(), turn = new THREE.Matrix4();
  const spread = { value: 0 }, xOf = (side: number) => { v.set(f.x * Math.cos(side) - f.z * Math.sin(side), 0, f.z * Math.cos(side) + f.x * Math.sin(side), 0).applyMatrix4(turn).applyMatrix4(deep.projectionMatrix); return 0.5 + (0.5 * v.x) / v.w; };
  const yOf = (rise: number) => { v.set(f.x * Math.cos(rise), Math.sin(rise), f.z * Math.cos(rise), 0).applyMatrix4(turn).applyMatrix4(deep.projectionMatrix); return 0.5 + (0.5 * v.y) / v.w; };
  return {
    /** The blurred picture, for the ground to read where it reads the mirror. */ texture: out.texture,
    /** How wide the smear is at a place on the ground, in points of the blurred picture, for each unit of the slope at which the eye looks down on that place. A face tilted sideways by a turns the mirrored ray sideways by 2 a times that slope: so the smear is a thin line far away and widens towards the eye, and its light is spread thinner there. */ spread,
    /** The camera that the mirror is to be drawn for: this one, with a picture that reaches further down. */
    deeper(c: THREE.Camera) { deep.matrixWorld.copy(c.matrixWorld); deep.matrixWorldInverse.copy(c.matrixWorldInverse); deep.projectionMatrix.copy(c.projectionMatrix).premultiply(S); deep.far = (c as THREE.PerspectiveCamera).far ?? 1000; return deep; },
    /** After the mirror has drawn its picture for the camera of `deeper`: the blur. It is called while the scene is drawn, as the mirror itself is. */
    draw(r: THREE.WebGLRenderer) {
      const w = Math.max(8, from.width >> 2), h = Math.max(8, from.height >> 2); for (const t of [mid, out]) if (t.width !== w || t.height !== h) t.setSize(w, h);
      deep.matrixWorld.extractBasis(new THREE.Vector3(), new THREE.Vector3(), f); f.negate().setY(0); if (f.lengthSq() < 1e-6) return; f.normalize(); turn.extractRotation(deep.matrixWorldInverse); // level, the way the camera looks
      const y0 = yOf(0), each = Math.abs(yOf(0.02) - y0) / 0.02, all = 2 * SLOPE * each, far = all / LONG.wide, near = Math.max(0.8 * far, 2 / from.height) / SHORT.wide; // a tilt of a turns the reflected ray by 2 a. `all`: the width of the whole bell, in heights of the picture; the short step is as wide as the long one's readings are apart
      short.u.uK.value.set(y0, near, SHORT.wide, Math.max(0, Math.log2(Math.max(1, near * from.height)))); long.u.uK.value.set(y0, Math.sqrt(Math.max(1e-8, all * all - (near * SHORT.wide) ** 2)) / LONG.wide, LONG.wide, 0); // the two widths add up by their squares
      spread.value = 2 * SLOPE * (Math.abs(xOf(0.02) - xOf(0)) / 0.02) * w;
      const was = r.getRenderTarget(); r.setRenderTarget(mid); short.quad.render(r); r.setRenderTarget(out); long.quad.render(r); r.setRenderTarget(was);
    },
    dispose() { for (const t of [mid, out]) t.dispose(); for (const q of [short.quad, long.quad]) { (q.material as THREE.Material).dispose(); q.dispose(); } },
  };
}
