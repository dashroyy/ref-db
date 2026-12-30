// The paint of the things that are hidden on the range. The colour of a part lies in its vertices, as with the other things there (props/moving.ts), or in a picture. At night the nearest
// floodlight lays a faint, cold light on it: that is worked out here by hand for these few things, because one more real lamp would cost every picture of the range something.
import * as THREE from 'three';

export interface EggPaint { m: THREE.MeshStandardMaterial; /** How strong the lamps of the range are: 1 at night, less at dusk, 0 by day. */ lamp(k: number): void }
/** `tinted`: the colour and the roughness of each part lie in its vertices (hall/kit.ts). `lampAt`: the head of the floodlight that reaches it, m. `glow`: how much of that light arrives. */
export function eggPaint(o: { map?: THREE.Texture | null; tinted?: boolean; lampAt: readonly [number, number, number]; glow?: number; roughness?: number }): EggPaint {
  const u = { uEggLamp: { value: new THREE.Vector3(...o.lampAt) }, uEggGlow: { value: new THREE.Color(0, 0, 0) } }, m = new THREE.MeshStandardMaterial({ map: o.map ?? null, roughness: o.roughness ?? 0.6, metalness: 0.02 }), t = !!o.tinted;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vEggP, vEggN;${t ? ' attribute vec4 tint; varying vec4 vTint;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvEggP = (modelMatrix * vec4(transformed, 1.0)).xyz; vEggN = normalize(mat3(modelMatrix) * objectNormal);${t ? ' vTint = vec4(tint.rgb * tint.rgb, tint.a);' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 uEggLamp, uEggGlow; varying vec3 vEggP, vEggN;${t ? ' varying vec4 vTint;' : ''}`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse += uEggGlow * diffuseColor.rgb * (0.14 + 0.86 * max(0.0, dot(normalize(vEggN), normalize(uEggLamp - vEggP))));');
    if (t) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vTint.rgb;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vTint.a;');
  };
  m.customProgramCacheKey = () => `egg-${t ? 'tint' : 'map'}`;
  return { m, lamp(k) { u.uEggGlow.value.setRGB(0.83, 0.89, 1).multiplyScalar((o.glow ?? 0.085) * k); } };
}
