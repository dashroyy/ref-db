// The flame as a lamp: a glowing line, not a point. Three.js has no such light, so one point light carries it: a point light whose
// `decay` is below 0 is a line along the axis of the motor (x) that is −decay metres long, with its middle where the light stands.
// The light on a face is the closed form of lineFace in scatter.ts, the gleam comes from the place on the line that the mirror
// image shows, and a second, fainter line under the floor stands for what the lit apron throws back up (it reaches the underside
// of the shelter and of the bed; where the bounced light of bounce.ts is on, that takes its place: FLOOR_BACK). Its shadow is sharp where the edge that casts it is near and soft further away, and softer along
// the jet than across it, as a long flame has it. One such light costs less than the three points it replaced. Each function has one
// way out and each value a start, and the maps are read without gradients: Direct3D warns of, or slows down on, anything else.
import * as THREE from 'three';

const C = THREE.ShaderChunk, swap = (s: string, a: string | RegExp, b: string) => { const t = s.replace(a, () => b); if (t === s) console.error('firelight: three.js has changed'); return t; };
const HIGH = 1.25, SENT = 'vec3(0.27, 0.225, 0.165)'; // height of the flame above the floor, m, and what concrete sends back of the light

/** The `decay` of a point light that stands for a glowing disc which looks down the range (+x): it lights nothing behind it, and to the side it fades with the cosine. So the hot mouth of a nozzle does not light its own closure. */
export const DISC = 2.001;
/** The flame, as a light that the range can put into its scene. */
export function makeFire() {
  const l = new THREE.PointLight(0xff9c4c, 0, 0, -1); l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.004; l.shadow.normalBias = 0.03; l.shadow.camera.near = 0.15; l.shadow.camera.far = 22; l.shadow.autoUpdate = false;
  return { light: l, /** Where the flame lies: the exit of the nozzle, and its length, m. */ lie(exit: THREE.Vector3, long: number) { const w = 0.86 * long; l.position.set(exit.x + 0.06 * long + 0.5 * w, exit.y, exit.z); l.decay = -Math.max(0.05, w); }, /** The fire of a burst in its place: its middle, and its radius, m. */ at(p: { x: number; y: number; z: number }, r: number) { l.position.set(p.x, p.y, p.z); l.decay = -Math.max(0.05, 1.2 * r); } };
}

C.lights_pars_begin = `${C.lights_pars_begin}
#ifndef FLOOR_BACK
#define FLOOR_BACK 1.0
#endif
#if NUM_POINT_LIGHTS > 0
float lineFace(vec3 a, vec3 d, vec3 n){ // light on a face from the line a … a + d (seen from the point, 1 cd in all): the integral of cos ÷ r² along it, without the part behind the face
  float light = 0.0, na = dot(n, a), nd = dot(n, d), cut = clamp(-na / (nd < 0.0 ? min(nd, -1e-6) : max(nd, 1e-6)), 0.0, 1.0), s = nd > 0.0 && na < 0.0 ? cut : 0.0, e = nd < 0.0 && na > 0.0 ? cut : 1.0; 
  if (na + nd * 0.5 * (s + e) > 0.0) { float c = dot(a, a), m = dot(a, d), l = dot(d, d), D = max(c * l - m * m, 0.004 * l); vec2 t = vec2(s, e), v = (na * (l * t + m) - nd * (m * t + c)) * inversesqrt(max(c + 2.0 * m * t + l * t * t, 1e-4)); light = max(0.0, (v.y - v.x) / D); } return light; }
#endif`;

C.shadowmap_pars_fragment = `${C.shadowmap_pars_fragment}
#if defined(USE_SHADOWMAP) && NUM_POINT_LIGHT_SHADOWS > 0
float flameShadow(sampler2D map, vec2 size, float bias, vec3 v, float near, float far, float wide){ // wide: half the length of the flame, m
  float lit = 1.0, d = max(length(v), 1e-4), ty = 0.5 / size.y, dp = (d - near) / (far - near) + bias, h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0, many = 0.0, look = wide * min(1.6 / d, 0.9); vec3 n = v / d, up = normalize(vec3(0.0, n.z, -n.y) + 1e-4);
  if (d < far && d > near) { for (int i = 0; i < 6; i++){ float s = (float(i) + h) / 3.0 - 1.0, z = unpackRGBAToDepth(textureLod(map, cubeToUV(n + vec3(s * look, 0.0, 0.0), ty), 0.0)); if (z < dp) { sum += z; many += 1.0; } } // what stands between, on average
    if (many > 0.5) { float at = max(near + sum / many * (far - near), 0.1), soft = clamp(1.0 / at - 1.0 / d, 0.0, 1.2), open_ = 0.0; vec3 along = vec3(max(wide * soft, 0.004), 0.0, 0.0); up *= 0.10 * soft + 0.003;
      for (int i = 0; i < 16; i++){ float s = (float(i) + h) * 0.125 - 1.0; open_ += step(dp, unpackRGBAToDepth(textureLod(map, cubeToUV(n + along * s + up * (fract(float(i) * 0.618034 + h) * 2.0 - 1.0), ty), 0.0))); } lit = open_ * 0.0625; } } return lit; }
#endif`;

C.lights_fragment_begin = swap(swap(C.lights_fragment_begin, 'getPointLightInfo( pointLight, geometryPosition, directLight );', `if ( pointLight.decay < 0.0 ) { if ( pointLight.color.r > 0.0 ) {
			vec3 lineD = viewMatrix[ 0 ].xyz * - pointLight.decay, lineA = pointLight.position - 0.5 * lineD - geometryPosition, up_ = viewMatrix[ 1 ].xyz, was_ = reflectedLight.directDiffuse; float open_f = 1.0;
			#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
			if ( receiveShadow ) open_f = flameShadow( pointShadowMap[ i ], pointLightShadows[ i ].shadowMapSize, pointLightShadows[ i ].shadowBias, vPointShadowCoord[ i ].xyz, pointLightShadows[ i ].shadowCameraNear, pointLightShadows[ i ].shadowCameraFar, - 0.5 * pointLight.decay );
			#endif
			vec3 ray_ = reflect( - geometryViewDir, geometryNormal ); float rd = dot( ray_, lineD ), ld = dot( lineD, lineD ), at_ = clamp( ( dot( ray_, lineA ) * rd - dot( lineA, lineD ) ) / max( ld - rd * rd, 1e-3 * ld ), 0.0, 1.0 ); vec3 q_ = lineA + lineD * at_; float r2_ = max( dot( q_, q_ ), 0.01 );
			directLight.direction = q_ * inversesqrt( r2_ ); directLight.visible = true; directLight.color = pointLight.color * open_f / ( r2_ + 0.5 * ld ); /* a gleam that is drawn out along the line is not brighter for it */ RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
			vec3 low_ = lineA - up_ * ${(1.45 * HIGH).toFixed(3)}; float rise_ = - dot( up_, low_ + lineD * clamp( - dot( low_, lineD ) / ld, 0.0, 1.0 ) ); vec3 near_l = low_ + lineD * clamp( - dot( low_, lineD ) / ld, 0.0, 1.0 );
			reflectedLight.directDiffuse = was_ + pointLight.color * ( open_f * lineFace( lineA, lineD, geometryNormal ) + FLOOR_BACK * 2.0 * ${SENT} * lineFace( low_, lineD, geometryNormal ) * max( 0.0, rise_ ) * inversesqrt( dot( near_l, near_l ) + 0.6 ) ) * BRDF_Lambert( material.diffuseColor );
		} } else {
		getPointLightInfo( pointLight, geometryPosition, directLight ); if ( pointLight.decay > ${(DISC - 0.0005).toFixed(4)} ) directLight.color *= max( 0.0, - dot( directLight.direction, viewMatrix[ 0 ].xyz ) );`), /\}\s*#pragma unroll_loop_end/, `} }
	#pragma unroll_loop_end`); // the first loop is that of the point lights
