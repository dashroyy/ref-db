// The glow round what is brighter than white: the bloom of three.js, made to fade to nothing, and with a guard. A pixel whose
// sum has no result (0 ÷ 0) is one black dot in the picture, but the blur would carry it over all of it and the screen would
// go black. So such a pixel gives no glow.
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/** The glow at the bench. */
export const GLOW = { strength: 0.22, radius: 0.65, threshold: 1.2, enabled: true };
/** Strength, width and the brightness where it begins are set by the time of day (looktest.ts). */
export function makeBloom(w: number, h: number) {
  const b = new UnrealBloomPass(new THREE.Vector2(w, h), GLOW.strength, GLOW.radius, GLOW.threshold), high = b.materialHighPassFilter, read = 'vec4 texel = texture2D( tDiffuse, vUv );', made = high.fragmentShader.replace(read, `${read} if ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 );`);
  if (made === high.fragmentShader) console.error('bloom: three.js has changed'); high.fragmentShader = made;
  for (const m of b.separableBlurMaterials) { const g = m.uniforms.gaussianCoefficients.value as number[]; g.forEach((_, i) => { g[i] = Math.exp(-0.5 * ((2.5 * i) / g.length) ** 2); }); } // as it comes, a lamp has a square glow
  return b;
}
