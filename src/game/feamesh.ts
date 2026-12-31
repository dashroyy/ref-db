// The picture of a finite-element model that goes round the axis: its skin turned about the axis, the cut faces with every element, and the colours in bands. The bench's view of the plastic strain and the
// range's live view share it. A node of an element has a value at two moments, and the graphics card mixes them, so between two computed moments nothing has to be sent to it again.
import * as THREE from 'three';
import type { Arc } from './geometry.ts';
import { turbo } from './studio.ts';
import { untone as lightOf } from '../lib/game/tone.ts';

/** A mesh of 8-node elements, corners first: `el` has 8 nodes for each element, x and r are in units of `unit` metres, `region` is a number for each element. */
export interface Meshed { el: ArrayLike<number>; x: ArrayLike<number>; r: ArrayLike<number>; unit: number; region: ArrayLike<number> }
/** How the numbers become colours: the edges of the bands, from low to high. `rest`: what is below the first edge (nothing yielded) is plain grey, and the bands have the colours of the strain. `past`: more than the last edge has a colour of its own. */
export interface Scale { edges: number[]; rest: boolean; past: boolean }

export const MOST_BANDS = 12, OVER = [0.86, 0.2, 0.72] as const, REST = [0.55, 0.6, 0.64] as const, NONE = [0.3, 0.31, 0.32] as const; // past the scale: a colour that it does not have; springy metal; a part that cannot have this value
const EDGES = [[0, 4, 1], [1, 5, 2], [2, 6, 3], [3, 7, 0]], FAN = [0, 4, 7, 1, 5, 4, 2, 6, 5, 3, 7, 6, 4, 5, 6, 4, 6, 7], XI = [0, 1, 1, 0, 0.5, 1, 0.5, 0], ET = [0, 0, 1, 1, 0, 0.5, 1, 0.5], LINES = 5; // degrees between two mesh lines on the skin
/** The strain has one colour family that only gets darker, from pale yellow to dark red, so that it can also be read without colours. */
const HEAT = [[0.99, 0.95, 0.66], [0.99, 0.8, 0.38], [0.97, 0.6, 0.2], [0.89, 0.36, 0.13], [0.7, 0.15, 0.13], [0.42, 0.05, 0.13]];
/** Colour of a band on the screen, sRGB. The stress keeps a little off the brightest, so that it never glows. */
export function bandOf(i: number, n: number, heat = false): number[] {
  const u = i / Math.max(1, n - 1); if (!heat) return turbo(0.07 + 0.86 * u).map((v) => 0.05 + 0.85 * v);
  const a = Math.min(HEAT.length - 2, Math.floor(u * (HEAT.length - 1))), k = u * (HEAT.length - 1) - a; return HEAT[a].map((v, j) => v + k * (HEAT[a + 1][j] - v));
}

const VERT = 'attribute vec3 aV; attribute vec2 aG; attribute float aK; varying vec2 vV, vG; varying float vK; varying vec3 vN, vP; uniform float uMix; void main(){ vV = vec2(mix(aV.x, aV.y, uMix), aV.z); vG = aG; vK = aK; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }';
const FRAG = /* glsl */ `uniform vec3 uC[${MOST_BANDS + 1}], uRest, uNone; uniform float uE[${MOST_BANDS + 1}], uN, uMesh, uGain, uFoot; varying vec2 vV, vG; varying float vK; varying vec3 vN, vP;
  void main(){ vec3 N = normalize(vN), V = normalize(-vP), L = normalize(vec3(-0.25, 0.85, 0.6)); float d = max(dot(N, L), 0.0), e = abs(dot(N, V)), light = 0.56 + 0.4 * d + 0.12 * e + 0.12 * pow(max(dot(N, normalize(L + V)), 0.0), 40.0); if (vK > 0.5) light = 1.0;
    vec3 c; if (vV.y < 0.99) { float w = 6.0, h = abs(fract((gl_FragCoord.x + gl_FragCoord.y) / (1.4 * w)) - 0.5) * 2.0; c = uNone * (0.86 + 0.5 * smoothstep(0.62, 0.8, h)); } // hatched: this part cannot have such a value
    else { float s = min(0.0, (vV.x - uE[0]) / (uE[1] - uE[0])), z = 1.0; int top = int(uN); for (int i = 0; i < ${MOST_BANDS}; i++) if (i < top) { z = uE[i + 1] - uE[i]; s += clamp((vV.x - uE[i]) / z, 0.0, 1.0); if (i == top - 1) s += max(0.0, (vV.x - uE[i + 1]) / z); } float k = floor(s + 0.5), a = clamp((s - k) / max(fwidth(s), 1e-4) + 0.5, 0.0, 1.0); int n = int(uN), hi = clamp(int(k), 0, n), lo = clamp(int(k) - 1, 0, n); c = mix(uC[lo], uC[hi], a); // the bands meet over one pixel
      if (uFoot > 0.0) { float t = (vV.x - uFoot) / max(fwidth(vV.x), 1e-9), on = clamp(t + 0.5, 0.0, 1.0); c = mix(uRest, c, on); c = mix(c, vec3(0.02), 0.85 * clamp(1.6 - abs(t - 0.6), 0.0, 1.0)); } } // a dark line runs round what has yielded
    vec2 g = max(fwidth(vG), vec2(1e-6)), l = (1.0 - clamp(abs(fract(vG - 0.5) - 0.5) / g - 0.15, 0.0, 1.0)) * clamp((1.0 / g - 4.0) / 9.0, 0.0, 1.0); // the lines fade where they would be closer than a few pixels
    gl_FragColor = vec4(c * light * uGain * (1.0 - 0.62 * uMesh * max(l.x, l.y)), 1.0); }`;

interface Edge { e: number; n: number[]; prev: number; next: number }

export function makeFeaMesh() {
  const uC = Array.from({ length: MOST_BANDS + 1 }, () => new THREE.Vector3()), light = (c: readonly number[]) => new THREE.Vector3(...lightOf(c)), u = { uC: { value: uC }, uRest: { value: light(REST) }, uNone: { value: light(NONE) }, uN: { value: 10 }, uE: { value: Array.from({ length: MOST_BANDS + 1 }, (_, i) => i) }, uMesh: { value: 1 }, uGain: { value: 1 }, uFoot: { value: 0 }, uMix: { value: 0 } };
  const geo = new THREE.BufferGeometry(), solid = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG })), group = new THREE.Group(); solid.castShadow = true; solid.frustumCulled = false; group.add(solid);
  let m: Meshed | null = null, arc: Arc = { from: 0, to: 1 }, turn = 1, COS: number[] = [], SIN: number[] = [], edges: Edge[] = [], ne = 0, skin = 0, cuts = 0, pos = new Float32Array(0), nor = new Float32Array(0), val = new Float32Array(0), of = new Int32Array(0), lists: number[][] = [], U: ArrayLike<number> | null = null, grow = 0;
  /** What does not change with the load: the skin, the cut faces and which values each place has. `step`: degrees between two sections of the skin. */
  const build = (mesh: Meshed, a: Arc, step = 2.5) => {
    m = mesh; arc = a; U = null; grow = 0; turn = Math.round(((a.to - a.from) * 180) / Math.PI / step); const th = Array.from({ length: turn + 1 }, (_, j) => a.from + ((a.to - a.from) * j) / turn); COS = th.map(Math.cos); SIN = th.map(Math.sin);
    const { el, x, r, region } = mesh; ne = el.length / 8; const mid = new Map<number, number[]>(); for (let e = 0; e < ne; e++) for (let s = 0; s < 4; s++) { const k = el[8 * e + EDGES[s][1]], q = mid.get(k); if (q) q.push(4 * e + s); else mid.set(k, [4 * e + s]); }
    // the free edges are the skin. Each runs with the solid on its left, whichever way its element is numbered
    edges = []; const sides: number[] = []; for (const q of mid.values()) if (q.length === 1) { const e = q[0] >> 2, s = q[0] & 3, c = [0, 1, 2, 3].map((k) => el[8 * e + k]); let area = 0; for (let k = 0; k < 4; k++) { const i = c[k], j = c[(k + 1) % 4]; area += x[i] * r[j] - x[j] * r[i]; } const n = EDGES[s].map((k) => el[8 * e + k]); edges.push({ e, n: area < 0 ? n.reverse() : n, prev: -1, next: -1 }); sides.push(s); }
    const start = new Map(edges.map((q, i) => [q.n[0], i])); edges.forEach((q, i) => { const k = start.get(q.n[2]); if (k !== undefined) { q.next = k; edges[k].prev = i; } });
    // The wall is about one pixel thick from a distance, so the skin of a thin wall has the highest value through it: from each free edge the elements across the wall are followed to the other side. A thick part shows the value at its surface
    const at = new Map<string, Set<number>>(), key = (n: number, e: number) => `${n} ${region[e]}`, add = (n: number, e: number, v: number) => { const k = key(n, e); (at.get(k) ?? at.set(k, new Set()).get(k)!).add(v); };
    const spot = (e: number, s: number) => { const k = el[8 * e + EDGES[s][1]]; return [x[k], r[k]]; };
    edges.forEach((q, i) => {
      const way: [number, number][] = []; let e = q.e, s = sides[i], thick = 0; // the elements across the wall, each with the side that looks to the free edge
      for (let n = 0; n < 40; n++) { way.push([e, s]); const o = (s + 2) % 4, [xa, ra] = spot(e, s), [xb, rb] = spot(e, o); thick += Math.hypot(xa - xb, ra - rb); const next = mid.get(el[8 * e + EDGES[o][1]])!.find((v) => v >> 2 !== e); if (next === undefined || region[next >> 2] !== region[e]) break; e = next >> 2; s = next & 3; }
      const thin = thick < 0.12 * r[q.n[1]]; let end = q.n[0]; // the node of each element's near side that belongs to the first end of the free edge
      for (const [w, t] of thin ? way : way.slice(0, 1)) {
        const a = EDGES[t], o = EDGES[(t + 2) % 4], near = el[8 * w + a[0]] === end ? 0 : 2; add(q.n[0], q.e, 8 * w + a[near]); add(q.n[1], q.e, 8 * w + a[1]); add(q.n[2], q.e, 8 * w + a[2 - near]); if (!thin) break;
        add(q.n[0], q.e, 8 * w + o[2 - near]); add(q.n[1], q.e, 8 * w + o[1]); add(q.n[2], q.e, 8 * w + o[near]); add(q.n[0], q.e, 8 * w + EDGES[(t + (near ? 1 : 3)) % 4][1]); add(q.n[2], q.e, 8 * w + EDGES[(t + (near ? 3 : 1)) % 4][1]); end = el[8 * w + o[2 - near]];
      }
    });
    lists = []; const listOf = new Map<string, number>(), id = (n: number, e: number) => { const k = key(n, e); let i = listOf.get(k); if (i === undefined) { listOf.set(k, (i = lists.length)); lists.push([...at.get(k)!]); } return i; };
    const row = turn + 1, whole = a.to - a.from > 2 * Math.PI - 1e-6; skin = edges.length * 3 * row; cuts = whole ? 0 : 2; const total = skin + cuts * 8 * ne, g = new Float32Array(2 * total), kind = new Float32Array(total), ix = new Uint32Array(edges.length * turn * 12 + cuts * ne * FAN.length); let q = 0;
    pos = new Float32Array(3 * total); nor = new Float32Array(3 * total); val = new Float32Array(3 * total); of = new Int32Array(total); // of: −1 − a list, or a node of an element
    edges.forEach((c, i) => { for (let k = 0; k < 3; k++) { const l = -1 - id(c.n[k], c.e); for (let j = 0; j < row; j++) { const o = (3 * i + k) * row + j; of[o] = l; g[2 * o] = k / 2; g[2 * o + 1] = ((th[j] * 180) / Math.PI) / LINES; if (k < 2 && j < turn) for (const v of [o, o + row, o + 1, o + 1, o + row, o + row + 1]) ix[q++] = v; } } });
    for (let f = 0; f < cuts; f++) for (let e = 0; e < ne; e++) { const o = skin + 8 * (f * ne + e); let area = 0; for (let k = 0; k < 4; k++) { const i = el[8 * e + k], j = el[8 * e + ((k + 1) % 4)]; area += x[i] * r[j] - x[j] * r[i]; } const t = (f === 1) === area > 0; for (let k = 0; k < 8; k++) { of[o + k] = 8 * e + k; g[2 * (o + k)] = XI[k]; g[2 * (o + k) + 1] = ET[k]; kind[o + k] = 1; } for (let k = 0; k < FAN.length; k += 3) { ix[q++] = o + FAN[k]; ix[q++] = o + FAN[k + (t ? 1 : 2)]; ix[q++] = o + FAN[k + (t ? 2 : 1)]; } }
    geo.dispose(); geo.setIndex(new THREE.BufferAttribute(ix, 1)); for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['aV', val, 3], ['aG', g, 2], ['aK', kind, 1]] as const) geo.setAttribute(k, new THREE.BufferAttribute(v, n)); move(null, 0);
  };
  const place = (v: number): [number, number] => [(m!.x[v] + (U ? grow * U[2 * v] : 0)) * m!.unit, Math.max(0, m!.r[v] + (U ? grow * U[2 * v + 1] : 0)) * m!.unit];
  /** Put the nodes where the load moves them, `by` times larger than it does. The movement is in the units of the mesh, x and r for each node. */
  const move = (to: ArrayLike<number> | null, by: number) => {
    if (!m) return; U = to; grow = by; const row = turn + 1, P = edges.map((e) => e.n.map(place)), N = P.map((p) => [[0, 1], [0, 2], [1, 2]].map(([a, b]) => { const dx = p[b][0] - p[a][0], dr = p[b][1] - p[a][1], l = Math.hypot(dx, dr) || 1; return [dr / l, -dx / l]; })), meet = (a: number[], b: number[]) => { if (a[0] * b[0] + a[1] * b[1] < 0.82) return a; const s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(s[0], s[1]); return [s[0] / l, s[1] / l]; }; // corners sharper than about 35° stay sharp
    edges.forEach((e, i) => { const n = [e.prev >= 0 ? meet(N[i][0], N[e.prev][2]) : N[i][0], N[i][1], e.next >= 0 ? meet(N[i][2], N[e.next][0]) : N[i][2]]; for (let k = 0; k < 3; k++) { const [X, R] = P[i][k], [a, b] = n[k]; let o = 3 * (3 * i + k) * row; for (let j = 0; j < row; j++, o += 3) { pos[o] = X; pos[o + 1] = R * COS[j]; pos[o + 2] = R * SIN[j]; nor[o] = a; nor[o + 1] = b * COS[j]; nor[o + 2] = b * SIN[j]; } } });
    for (let f = 0; f < cuts; f++) { const j = f ? turn : 0, d = f ? 1 : -1; for (let i = 0; i < 8 * ne; i++) { const o = 3 * (skin + f * 8 * ne + i), [X, R] = place(m.el[i]); pos[o] = X; pos[o + 1] = R * COS[j]; pos[o + 2] = R * SIN[j]; nor[o + 1] = -SIN[j] * d; nor[o + 2] = COS[j] * d; } }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true; geo.boundingSphere = null;
  };
  /** The values at two moments, one for each node of each element. NaN: this part has none. */
  const paint = (a: ArrayLike<number>, b: ArrayLike<number> = a) => {
    if (!m) return; const top = (v: ArrayLike<number>) => lists.map((l) => { let t = NaN; for (const i of l) if (!(v[i] <= t) && v[i] === v[i]) t = v[i]; return t; }), A = top(a), B = b === a ? A : top(b);
    for (let o = 0; o < of.length; o++) { const i = of[o], p = i < 0 ? A[-1 - i] : a[i], q = i < 0 ? B[-1 - i] : b[i], ok = p === p && q === q; val[3 * o] = ok ? p : 0; val[3 * o + 1] = ok ? q : 0; val[3 * o + 2] = ok ? 1 : 0; } geo.attributes.aV.needsUpdate = true;
  };
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], w = new THREE.Vector3();
  return {
    group, build, move, paint,
    get mesh() { return m; }, get arc() { return arc; },
    /** Between the two moments: 0 is the first and 1 the second. */
    mix(k: number) { u.uMix.value = k; }, lines(on: boolean) { u.uMesh.value = on ? 1 : 0; }, /** 1 ÷ the exposure of the picture, so that the colours are those of the scale. */ gain(v: number) { u.uGain.value = v; },
scale(s: Scale) { const n = s.edges.length - 1; uC.forEach((c, i) => c.set(...(lightOf(i < n ? bandOf(i, n, s.rest) : s.past ? OVER : bandOf(n - 1, n, s.rest)) as [number, number, number]))); u.uN.value = n; u.uE.value = Array.from({ length: MOST_BANDS + 1 }, (_, i) => s.edges[Math.min(i, n)]); u.uFoot.value = s.rest ? s.edges[0] : 0; },
    /** Where a node of an element is drawn: on the cut face that stands up, or, on a whole motor, on the side of `eye` (in the space of the group). */
    spot(i: number, eye: THREE.Vector3, out: THREE.Vector3) { const [X, R] = place(m!.el[i]); if (cuts) return out.set(X, R * COS[turn], R * SIN[turn]); const l = Math.hypot(eye.y, eye.z) || 1; return out.set(X, (R * eye.y) / l, (R * eye.z) / l); },
    /** The place under a ray: the node of an element that is nearest, and the value there. `skin`: it lies on the skin, whose value is the highest through a thin wall. */
    under(ray: THREE.Raycaster): { i: number; value: number; skin: boolean; distance: number } | null {
      if (!m) return null; const hit = ray.intersectObject(solid, false)[0]; if (!hit?.face) return null; const f = [hit.face.a, hit.face.b, hit.face.c]; f.forEach((v, k) => p[k].fromArray(pos, 3 * v)); THREE.Triangle.getBarycoord(solid.worldToLocal(hit.point.clone()), p[0], p[1], p[2], w);
      const at = f[w.x >= w.y && w.x >= w.z ? 0 : w.y >= w.z ? 1 : 2], k = u.uMix.value, v = (o: number) => (val[3 * o + 2] ? val[3 * o] + k * (val[3 * o + 1] - val[3 * o]) : NaN), l = of[at] < 0 ? lists[-1 - of[at]] : null; return { i: l ? l[0] : of[at], value: v(f[0]) * w.x + v(f[1]) * w.y + v(f[2]) * w.z, skin: !!l, distance: hit.distance };
    },
    dispose() { geo.dispose(); (solid.material as THREE.Material).dispose(); },
  };
}
export type FeaMesh = ReturnType<typeof makeFeaMesh>;
