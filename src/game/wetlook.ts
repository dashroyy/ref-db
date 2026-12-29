// Long reflections on wet ground. A puddle is flat and shows a lamp as a point (ground.ts). The wet film on rough concrete and asphalt is water over grain: each small face of it is tilted a little, and a
// face tilted towards the eye shows what stands higher. So a lamp or a flame is drawn out into a streak that runs from under itself towards the eye, long and narrow, and by day the wet ground carries
// a blurred picture of the sky, the wall and the trees. In the mirrored picture a tilt towards the eye is a step down the picture, the same step for every place on the ground: so the streaks are one
// blur of the mirrored picture along its height, made once for each picture at a quarter of its size (32 readings for each of its points), and the ground reads it once.
// For that the mirror has to see what stands high above the ground, a lamp on its post, although its mirror image lies below the lower edge of the screen: its picture reaches further down than the screen.
// Physics: the law of the mirror, tilts spread as a bell curve (0.1 as their usual slope: a game value near what wet asphalt shows), and no face that would look under the ground. Set by eye: how much of the ground is film.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import type { Reflector } from 'three/examples/jsm/objects/Reflector.js';

/** How much further down than the screen the mirror's picture reaches, in heights of the screen, and how much higher its picture is for that (a little coarser for it). */
export const DEEP = 0.6, TALL = 1.28;
const SLOPE = 0.1, TAPS = 32; // the usual slope of the film's small faces, and readings along a streak

export function makeStreak(mirror: Reflector) {
  const from = mirror.getRenderTarget(); from.texture.generateMipmaps = true; from.texture.minFilter = THREE.LinearMipmapLinearFilter; // the blur reads it coarse, so that a lamp of a few points does not flicker
  const out = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const u = { tMirror: { value: from.texture }, uK: { value: new THREE.Vector4() } }; // uK: where the horizon lies in the picture (0 at its lower edge), the picture's height for each radian, the spread of the reflected ray, rad, and how coarse it is read
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `uniform sampler2D tMirror; uniform vec4 uK; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0); float s = 0.0, all = 0.0; for (int i = 0; i < ${TAPS}; i++) { float f = (float(i) + 0.5) / ${TAPS}.0 * 2.0 - 1.0, w = exp(-2.88 * f * f), y = vUv.y - f * 2.4 * uK.z * uK.y; all += w; if (y < uK.x && y > 0.0) { c += w * min(textureLod(tMirror, vec2(vUv.x, y), uK.w).rgb, vec3(400.0)); s += w; } } // above the horizon of the mirrored picture there is nothing: such a face would look under the ground
        gl_FragColor = vec4(c / max(s, 0.5 * all), 1.0); }` }));
  const deep = new THREE.PerspectiveCamera(), S = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1 / (1 + DEEP), 0, DEEP / (1 + DEEP), 0, 0, 1, 0, 0, 0, 0, 1), f = new THREE.Vector3(), v = new THREE.Vector4(), turn = new THREE.Matrix4();
  const yOf = (rise: number) => { v.set(f.x * Math.cos(rise), Math.sin(rise), f.z * Math.cos(rise), 0).applyMatrix4(turn).applyMatrix4(deep.projectionMatrix); return 0.5 + (0.5 * v.y) / v.w; };
  return {
    /** The blurred picture, for the ground to read where it reads the mirror. */ texture: out.texture,
    /** The camera that the mirror is to be drawn for: this one, with a picture that reaches further down. */
    deeper(c: THREE.Camera) { deep.matrixWorld.copy(c.matrixWorld); deep.matrixWorldInverse.copy(c.matrixWorldInverse); deep.projectionMatrix.copy(c.projectionMatrix).premultiply(S); deep.far = (c as THREE.PerspectiveCamera).far ?? 1000; return deep; },
    /** After the mirror has drawn its picture for the camera of `deeper`: the blur. It is called while the scene is drawn, as the mirror itself is. */
    draw(r: THREE.WebGLRenderer) {
      const w = Math.max(8, from.width >> 2), h = Math.max(8, from.height >> 2); if (out.width !== w || out.height !== h) out.setSize(w, h);
      deep.matrixWorld.extractBasis(new THREE.Vector3(), new THREE.Vector3(), f); f.negate().setY(0); if (f.lengthSq() < 1e-6) return; f.normalize(); turn.extractRotation(deep.matrixWorldInverse); // level, the way the camera looks
      const y0 = yOf(0), each = Math.abs(yOf(0.02) - y0) / 0.02, reach = 9.6 * SLOPE * each; u.uK.value.set(y0, each, 2 * SLOPE, Math.max(1.5, Math.log2(Math.max(1, (0.6 * reach * from.height) / TAPS)))); // a tilt of a turns the reflected ray by 2 a
      const was = r.getRenderTarget(); r.setRenderTarget(out); quad.render(r); r.setRenderTarget(was);
    },
    dispose() { out.dispose(); (quad.material as THREE.Material).dispose(); quad.dispose(); },
  };
}
