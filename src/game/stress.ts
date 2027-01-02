// The stress view of the studio: the finite-element model of the case and its closure (src/lib/game/shell.ts), turned about
// the axis and coloured in bands, as analysis software shows it. The wall is about one pixel thick from a distance, so the
// outside skin has the highest value through the wall, and the two cut faces show every element with its own values.
import * as THREE from 'three';
import { closureMetal, frontMetal, sectionOf, type Arc } from './geometry.ts';
import { cutOf, withoutDome } from '../lib/game/frontcut.ts';
import { h } from './panel.ts';
import { px } from './size.ts';
import { turbo, untone } from './studio.ts';
import { degrees } from '../lib/game/contract.ts';
import { REGIONS, caseOf, firstLimit, highest, placeOf, sideOf, wallLine, type CaseModel, type CaseState, type First, type Line, type Quantity } from '../lib/game/shell.ts';
import { BOLT_AREA, boltUts, ELASTIC } from '../lib/game/stock.ts';
import type { MotorDesign } from '../lib/game/motor.ts';

const MM = 0.001, STEP = 2.5, LINES = 5, BANDS = 11; // degrees between two sections of the skin and between two mesh lines on it; bands of the scale at the most
let ARC: Arc = { from: 0, to: 1 }, TURN = 1, RAD: number[] = [], COS: number[] = [], SIN: number[] = []; // where the cuts go: with several nozzles, through their axes
const turnTo = (a: Arc) => { ARC = a; TURN = Math.round(((a.to - a.from) * 180) / Math.PI / STEP); RAD = Array.from({ length: TURN + 1 }, (_, j) => a.from + ((a.to - a.from) * j) / TURN); COS = RAD.map(Math.cos); SIN = RAD.map(Math.sin); };
const EDGES = [[0, 4, 1], [1, 5, 2], [2, 6, 3], [3, 7, 0]], FAN = [0, 4, 7, 1, 5, 4, 2, 6, 5, 3, 7, 6, 4, 5, 6, 4, 6, 7], XI = [0, 1, 1, 0, 0.5, 1, 0.5, 0], ET = [0, 0, 1, 1, 0, 0.5, 1, 0.5]; // of an 8-node element
const GROW = [1, 3, 10, 30, 100]; // how much the movement can be drawn larger
const OVER: [number, number, number] = [0.86, 0.2, 0.72]; // past the limit: a colour that the scale does not have

/** Colour of a band on the screen. It stays a little off the brightest, so that it never glows. */
const band = (i: number, n: number) => turbo(0.07 + (0.86 * i) / Math.max(1, n - 1)).map((v) => 0.05 + 0.85 * v);

const MESH_V = 'attribute vec2 aV, aG; varying vec2 vV, vG; varying vec3 vN, vP; void main(){ vV = aV; vG = aG; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }';
const MESH_F = /* glsl */ `uniform vec3 uC[${BANDS + 1}], uSteel; uniform float uN, uMesh; varying vec2 vV, vG; varying vec3 vN, vP;
  void main(){ vec3 N = normalize(vN), V = normalize(-vP), L = normalize(vec3(-0.25, 0.85, 0.6)); float d = max(dot(N, L), 0.0), e = abs(dot(N, V)), light = 0.56 + 0.4 * d + 0.12 * e + 0.12 * pow(max(dot(N, normalize(L + V)), 0.0), 40.0);
    if (vV.y > 1.5) { gl_FragColor = vec4(uSteel * light, 1.0); return; } // a bolt
    float s = vV.x * uN, k = floor(s + 0.5), a = clamp((s - k) / max(fwidth(s), 1e-4) + 0.5, 0.0, 1.0); int n = int(uN), hi = clamp(int(k), 0, n), lo = clamp(int(k) - 1, 0, n); vec3 c = mix(uC[lo], uC[hi], a); // the bands meet over one pixel
    vec2 g = max(fwidth(vG), vec2(1e-6)), l = (1.0 - clamp(abs(fract(vG - 0.5) - 0.5) / g - 0.15, 0.0, 1.0)) * clamp((1.0 / g - 4.0) / 9.0, 0.0, 1.0); // the lines fade where they would be closer than a few pixels
    c *= vV.y > 0.5 ? 1.0 : light; gl_FragColor = vec4(c * (1.0 - 0.62 * uMesh * max(l.x, l.y)), 1.0); }`;

export const minus = (v: number, d = 0) => { const s = Math.abs(v).toFixed(d); return v < 0 && /[1-9]/.test(s) ? `−${s}` : s; };
/** The smallest round step that needs no more than n parts from lo to hi. */
export const stepOf = (lo: number, hi: number, n = BANDS) => { for (let p = 10 ** Math.floor(Math.log10(Math.max(1e-9, hi - lo) / n)); ; p *= 10) for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8]) if (Math.ceil(hi / (m * p) - 1e-6) - Math.floor(lo / (m * p) + 1e-6) <= n) return m * p; };

type Load = 'peak' | 'time' | 'yield';
/** What the view needs to know about the firings of a design. */
export interface Loads { d: MotorDesign; hot: () => number; hotC: number } // hot: highest pressure of the hottest firing, MPa, at hotC °C

export function makeStress(root: THREE.Group, marks: HTMLElement) {
  // ---- the picture ----
  const uC = Array.from({ length: BANDS + 1 }, () => new THREE.Vector3()), u = { uC: { value: uC }, uN: { value: 10 }, uMesh: { value: 1 }, uSteel: { value: untone([0.62, 0.65, 0.68]) } };
  const geo = new THREE.BufferGeometry(), solid = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: MESH_V, fragmentShader: MESH_F })), rest = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xc9d6de, transparent: true, opacity: 0.4 }));
  solid.castShadow = true; const group = new THREE.Group(); group.name = 'stress'; group.add(solid, rest); group.visible = false; root.add(group);
  // A closure that the model leaves out stands there in plain grey, as a part without a mesh does in analysis software
  const grey = new THREE.Group(); group.add(grey); const greyM = new THREE.ShaderMaterial({ uniforms: u, vertexShader: MESH_V, fragmentShader: MESH_F });
  const stand = (m: CaseModel) => { for (const q of [...grey.children] as THREE.Mesh[]) { q.geometry.dispose(); grey.remove(q); } const cut_ = cutOf(m); for (const { g, y, z, part } of [...(m.left ? closureMetal(m.d, ARC).map((v) => ({ ...v, part: 'closure' as const })) : []), ...(cut_ ? frontMetal(m.d, ARC, cut_.x) : [])]) { const n = g.attributes.position.count, a = new Float32Array(2 * n); for (let i = 0; i < n; i++) a[2 * i + 1] = 2; g.setAttribute('aV', new THREE.BufferAttribute(a, 2)); g.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(2 * n), 2)); const q = new THREE.Mesh(g, greyM); q.position.set(0, y, z); q.castShadow = true; q.userData.part = part; grey.add(q); } };

  let c: CaseModel | null = null, first: First | null = null, state: CaseState | null = null, loads: Loads | null = null, line: Line | null = null, built: CaseModel | null = null;
  let q: Quantity = 'vm', grow = 10, own = false, load: Load = 'peak', lo = 0, hi = 1, step = 0.1, bands = 10, worst = { at: 0, value: 0 }, slid = { v: 0, p: 0, when: '' }, vals = new Float64Array(0);
  // what each vertex of the drawing is: `node` in the mesh, and `val`, a node of an element, whose value it has. Values below 0 stand for the station −1 − val of the wall, with the highest value through it
  let edges: { n: number[]; v: number[]; prev: number; next: number }[] = [], through: number[][] = [], station = new Map<number, number>(), pos = new Float32Array(0), nor = new Float32Array(0), val = new Float32Array(0), of = new Int32Array(0), skin = 0, cut = 0, heads: { x: number; pcd: number; node: number[] } | null = null;
  const HEX = (() => { const g = new THREE.CylinderGeometry(1, 1, 1, 6, 1).toNonIndexed(); return { p: g.attributes.position.array as Float32Array, n: g.attributes.normal.array as Float32Array, count: g.attributes.position.count }; })();

  /** Everything that does not change with the pressure: which nodes the drawing has, and its triangles. */
  const build = (m: CaseModel) => {
    turnTo(sectionOf(m.d)); stand(m);
    const skip = cutOf(m)?.skip, { el, mat } = m.mesh, ne = mat.length, used = new Map<number, number>(); for (let e = 0; e < ne; e++) if (!skip?.[e]) for (let k = 4; k < 8; k++) used.set(el[8 * e + k], (used.get(el[8 * e + k]) ?? 0) + 1);
    station = new Map(); const steps = 2 * m.strip.nu, wall = 2 * m.strip.nv; for (let i = 0; i <= steps; i++) for (let j = 0; j <= wall; j++) if (m.strip.id(i, j) >= 0) station.set(m.strip.id(i, j), i);
    through = Array.from({ length: steps + 1 }, () => []); el.forEach((v, i) => { const s = i < 8 * m.strip.nu * m.strip.nv ? station.get(v) : undefined; if (s !== undefined) through[s].push(i); }); const out = new Set(Array.from({ length: steps + 1 }, (_, i) => m.strip.id(i, wall)));
    // the free edges of the elements, each with the metal on its left, are the skin of the model
    edges = []; for (let e = 0; e < ne; e++) if (!skip?.[e]) for (const t of EDGES) { if (used.get(el[8 * e + t[1]]) !== 1) continue; const n = t.map((k) => el[8 * e + k]), high = n.every((v) => out.has(v)); edges.push({ n, v: t.map((k, i) => (high ? -1 - station.get(n[i])! : 8 * e + k)), prev: -1, next: -1 }); }
    const start = new Map(edges.map((e, i) => [e.n[0], i])); edges.forEach((e, i) => { const k = start.get(e.n[2]); if (k !== undefined) { e.next = k; edges[k].prev = i; } });
    const row = TURN + 1, B = m.d.bolts ?? { n: 24, size: 8 }, bolts = m.preload ? Array.from({ length: B.n }, (_, i) => ((i + 0.5) / B.n) * 2 * Math.PI).filter((t) => t > ARC.from + 0.06 && t < ARC.to - 0.02) : [];
    skin = edges.length * 3 * row; cut = 2 * 8 * ne; const total = skin + cut + bolts.length * HEX.count, g = new Float32Array(2 * total), ix: number[] = [];
    pos = new Float32Array(3 * total); nor = new Float32Array(3 * total); val = new Float32Array(2 * total); of = new Int32Array(total).fill(-1e9);
    edges.forEach((e, i) => { for (let k = 0; k < 3; k++) for (let j = 0; j < row; j++) { const o = (3 * i + k) * row + j; of[o] = e.v[k]; g[2 * o] = k / 2; g[2 * o + 1] = ((RAD[j] * 180) / Math.PI) / LINES; if (k < 2 && j < TURN) ix.push(o, o + row, o + 1, o + 1, o + row, o + row + 1); } });
    for (let f = 0; f < 2; f++) for (let e = 0; e < ne; e++) { const o = skin + 8 * (f * ne + e); for (let k = 0; k < 8; k++) { of[o + k] = 8 * e + k; g[2 * (o + k)] = XI[k]; g[2 * (o + k) + 1] = ET[k]; val[2 * (o + k) + 1] = 1; } if (!skip?.[e]) for (let k = 0; k < FAN.length; k += 3) ix.push(o + FAN[k], o + FAN[k + (f ? 1 : 2)], o + FAN[k + (f ? 2 : 1)]); }
    // the heads of the bolts. They only show where the bolts are: the model has them as a ring of springs
    heads = null; if (bolts.length) {
      const ring = m.blocks[1], back = Array.from({ length: 2 * ring.nu + 1 }, (_, i) => ring.id(i, 2 * ring.nv)).filter((v) => v >= 0), pcd = m.wall.Ro + m.wall.fw * 0.528, dia = (B.size / m.size) * 0.86; heads = { x: dia, pcd, node: back.sort((a, b) => Math.abs(m.mesh.r[a] - pcd) - Math.abs(m.mesh.r[b] - pcd)).slice(0, 1) };
      bolts.forEach((t, i) => { for (let k = 0; k < HEX.count; k++) { const o = skin + cut + i * HEX.count + k, [x, y, z] = [HEX.p[3 * k], HEX.p[3 * k + 1], -HEX.p[3 * k + 2]]; pos[3 * o] = y; pos[3 * o + 1] = x * dia; pos[3 * o + 2] = z * dia; const [a, b, d] = [HEX.n[3 * k], HEX.n[3 * k + 1], -HEX.n[3 * k + 2]], C = Math.cos(t), S = Math.sin(t); nor.set([b, a * C - d * S, a * S + d * C], 3 * o); val[2 * o] = t; val[2 * o + 1] = 2; ix.push(o); } });
      hex = pos.slice(3 * (skin + cut));
    }
    geo.dispose(); geo.setIndex(ix); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['aV', val, 2], ['aG', g, 2]] as const) geo.setAttribute(k, new THREE.BufferAttribute(a, n));
    const l: number[] = [], U = MM * m.size; for (const j of [0, TURN]) for (const e of edges) for (const [a, b] of [[e.n[0], e.n[1]], [e.n[1], e.n[2]]]) for (const v of [a, b]) l.push(m.mesh.x[v] * U, m.mesh.r[v] * U * COS[j], m.mesh.r[v] * U * SIN[j]); rest.geometry.dispose(); rest.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); built = m;
  };
  let hex = new Float32Array(0);

  /** Move and colour the drawing for the state that is shown now. */
  const paint = () => {
    if (!c || !state) return; if (built !== c) build(c); const { x, r } = c.mesh, ne = c.mesh.mat.length, U = state.U, row = TURN + 1, at = (v: number): [number, number] => [(x[v] * c!.size + grow * U[2 * v]) * MM, Math.max(0, r[v] * c!.size + grow * U[2 * v + 1]) * MM], norm = (v: number) => (v - lo) / (hi - lo);
    const top = through.map((s) => { let m = -Infinity; for (const i of s) if (vals[i] > m) m = vals[i]; return m; }), value = (i: number) => norm(i < 0 ? top[-1 - i] : vals[i]);
    const P = edges.map((e) => e.n.map(at)), N = P.map((p) => [[0, 1], [0, 2], [1, 2]].map(([a, b]) => { const dx = p[b][0] - p[a][0], dr = p[b][1] - p[a][1], l = Math.hypot(dx, dr) || 1; return [dr / l, -dx / l]; })), meet = (a: number[], b: number[]) => { if (a[0] * b[0] + a[1] * b[1] < 0.82) return a; const s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(s[0], s[1]); return [s[0] / l, s[1] / l]; }; // corners sharper than about 35° stay sharp
    edges.forEach((e, i) => { const n = [e.prev >= 0 ? meet(N[i][0], N[e.prev][2]) : N[i][0], N[i][1], e.next >= 0 ? meet(N[i][2], N[e.next][0]) : N[i][2]]; for (let k = 0; k < 3; k++) { const [X, R] = P[i][k], [a, b] = n[k], v = value(e.v[k]); let o = (3 * i + k) * row; for (let j = 0; j < row; j++, o++) { pos[3 * o] = X; pos[3 * o + 1] = R * COS[j]; pos[3 * o + 2] = R * SIN[j]; nor[3 * o] = a; nor[3 * o + 1] = b * COS[j]; nor[3 * o + 2] = b * SIN[j]; val[2 * o] = v; } } });
    for (let f = 0; f < 2; f++) { const j = f ? TURN : 0, d = f ? 1 : -1; for (let i = 0; i < 8 * ne; i++) { const o = skin + f * 8 * ne + i, [X, R] = at(c.mesh.el[i]); pos[3 * o] = X; pos[3 * o + 1] = R * COS[j]; pos[3 * o + 2] = R * SIN[j]; nor[3 * o + 1] = -SIN[j] * d; nor[3 * o + 2] = COS[j] * d; val[2 * o] = value(i); } }
    if (heads) { const m = MM * c.size, [X, R] = at(heads.node[0]), y0 = R + (heads.pcd - r[heads.node[0]]) * m, x0 = X; for (let o = skin + cut, k = 0; o < val.length / 2; o++, k++) { const t = val[2 * o], C = Math.cos(t), S = Math.sin(t), a = hex[3 * k + 1] * m, b = hex[3 * k + 2] * m; pos[3 * o] = x0 + (hex[3 * k] + 0.5) * heads.x * m * 1.15; pos[3 * o + 1] = (y0 + a) * C - b * S; pos[3 * o + 2] = (y0 + a) * S + b * C; } }
    for (const k of ['position', 'normal', 'aV']) geo.attributes[k].needsUpdate = true; geo.boundingSphere = null; rest.visible = grow > 1;
    worstAt.fromArray(pos, 3 * (skin + 8 * ne + worst.at)); // on the cut face that stands up
  };
  const worstAt = new THREE.Vector3();

  // ---- the panel: the scale, the choices, and the stress along the wall ----
  const NAMES: Record<Quantity, string> = { vm: 'von Mises', hoop: 'Hoop, round the case', along: 'Axial, along the wall', use: 'Share of yield' }, pick = <T extends string>(label: string, on: (v: T) => void) => { const s = h('select', { 'aria-label': label }); s.onchange = () => on(s.value as T); return s; };
  const sq = pick<Quantity>('What the colours show', (v) => { q = v; scale(); }), sg = pick<string>('Movement', (v) => { grow = +v; own = true; paint(); }), sl = pick<Load>('Load case', (v) => { load = v; scale(); }), lines = h('input', { type: 'checkbox', checked: true }), key = h('div', { className: 'key' }), title = h('b'), note = h('small', { id: 'l-note' }), facts = h('small', { className: 'facts' }), hand = h('small', { id: 'l-plate', hidden: true });
  sg.append(...GROW.map((v) => h('option', { value: String(v) }, v === 1 ? 'Movement as it is' : `Movement ×${v}`))); lines.onchange = () => { u.uMesh.value = lines.checked ? 1 : 0; };
  const NS = 'http://www.w3.org/2000/svg', plot = document.createElementNS(NS, 'svg'), wallBox = h('details', { open: innerHeight > px(640) && innerWidth > px(1140) }, h('summary', {}, 'From the front to the back'), plot); plot.setAttribute('role', 'img');
  const panel = h('div', { className: 'fea' }, h('div', { className: 'scale' }, title, key, note, hand, facts), h('div', { className: 'picks' }, sq, sl, sg, h('label', { className: 'check' }, lines, 'Mesh lines')), wallBox);
  const tag = h('div', { className: 'tag worst', hidden: true }, h('i'), h('span')); marks.append(tag);
  const show = (v: number) => (q === 'use' ? `${minus(100 * v)}%` : `${minus(v)} MPa`);

  const pressure = () => (load === 'yield' && first ? first.p : load === 'time' ? slid.p : loads ? loads.hot() : 0);
  /** The scale is made for the load case, and stays while the time runs. */
  const scale = () => {
    if (!c || !loads) return; const p = load === 'time' ? loads.hot() : pressure(), v = c.values(c.at(p), q); let a = 0, b = 0; for (const w of v) { if (w < a && w !== -Infinity) a = w; if (w > b) b = w; }
    if (q === 'use') { lo = 0; hi = 1; step = 0.1; bands = 10; } else { step = stepOf(a, b); lo = Math.floor(a / step + 1e-6) * step; hi = Math.ceil(b / step - 1e-6) * step; bands = Math.round((hi - lo) / step); }
    const cap = q === 'use', cs = Array.from({ length: bands }, (_, i) => band(i, bands)); uC.forEach((k, i) => k.copy(untone(i < bands ? cs[i] : cap ? OVER : cs[bands - 1]))); u.uN.value = bands;
    if (!own) { const far = c.at(p).U.reduce((m, w) => Math.max(m, Math.abs(w)), 0); grow = GROW.filter((g) => g * far < 0.09 * c!.d.caseOd).at(-1) ?? 1; sg.value = String(grow); } // until the player chooses, as much as can be seen without folding the shape
    const css = (k: readonly number[]) => `rgb(${k.map((w) => Math.round(255 * w)).join(',')})`, num = (w: number) => (q === 'use' ? `${Math.round(100 * w)}` : minus(w, step < 1 ? 1 : 0)); // the numbers stand at the edges of the bands
    const wide = Math.max(num(lo).length, num(hi).length) * px(7.3) + px(7), every = Math.max(1, Math.ceil((wide * bands) / (key.clientWidth || 160))), zero = Math.round(-lo / step), part = (k: readonly number[], cls = '') => { const e = h('i', { className: cls }); e.style.background = css(k); return e; }, mark = (i: number, text: string) => { const e = h('span', {}, text); e.style.left = `${(100 * i) / (bands + (cap ? 1.6 : 0))}%`; if (!i) e.className = 'first'; return e; };
    key.replaceChildren(h('div', {}, ...cs.map((k) => part(k)), ...(cap ? [part(OVER, 'past')] : [])), ...Array.from({ length: bands + 1 }, (_, i) => i).filter((i) => (cap ? i % every === 0 && i < bands : i === 0 || i === bands || ((i - zero) % every === 0 && i >= every && bands - i >= every))).map((i) => mark(i, num(lo + i * step))), ...(cap ? [mark(bands + 1.1, '>100')] : []), h('em', {}, cap ? '%' : 'MPa'), ...points);
    solve();
  };
  /** Two marks over the scale: the highest stress of now, and yield. The lower one has its words on its left and the higher one on its right, so they never meet. */
  const points = [h('span', { className: 'at' }), h('span', { className: 'at yield' })], limit = () => (q === 'vm' && !c!.wound ? ELASTIC[c!.d.caseMat ?? 'd6ac'].fy : 0);
  const point = () => { const cap = q === 'use', v = cap ? worst.value : Math.max(worst.value, lo), fy = limit(), at = (w: number) => (100 * (cap && w > 1 ? bands + 0.8 : ((w - lo) / (hi - lo)) * bands)) / (bands + (cap ? 1.6 : 0)); points.forEach((e, i) => { const w = i ? fy : v, on = i ? fy > 0 && fy <= hi : true; e.hidden = !on; if (!on) return; const x = Math.min(100, Math.max(0, at(w))); e.style.left = `${x}%`; e.classList.toggle('before', x > 30 && (i ? fy <= v : !(fy > 0 && fy <= hi) || v < fy)); e.textContent = `${i ? 'yield' : 'highest'} ${cap ? `${Math.round(100 * w)}%` : minus(w)}`; }); };
  /** The answer at the pressure of now. */
  const solve = () => {
    if (!c || !loads || !group.visible) return; const p = pressure(); state = c.at(p); vals = c.values(state, q) as Float64Array<ArrayBuffer>; worst = highest(vals, load === 'yield' && q === 'use' && c.wound ? (i) => c!.mesh.mat[i >> 3] === 0 : undefined); line = wallLine(c, state, q); first_ = Math.max(0, line.inside.findIndex(Number.isFinite)); for (let i = 0; i < first_; i++) line.hand[i] = NaN; yields = q !== 'use' && !c.wound && highest(c.values(state, 'use')).value > 1; paint(); said = ''; words(); draw();
    point();
    title.textContent = load === 'time' ? `${slid.when}, ${p.toFixed(1)} MPa` : load === 'yield' ? `${c.wound ? 'First fibres break' : 'First yield'}, ${p.toFixed(1)} MPa` : `${degrees(loads.hotC)} firing, ${p.toFixed(1)} MPa`;
    const side = sideOf(c, worst.at), t = tag.lastChild as HTMLElement; t.replaceChildren(h('b', { className: 'n' }, show(worst.value)), ` ${placeOf(c, worst.at)}${side ? `, ${side}` : ''}`);
  };
  const words = () => { if (!c || !state) return; const past = q === 'use' && worst.value > 1, text = said || (past ? (fibre() ? 'Past the strength of the fibres at the marked place. A real dome gets more layers there.' : 'Past yield at the marked place. A tough metal shares the load there, so this is not the burst.') : yields ? 'Past yield in places. The metal gives way there, so the real stress is lower than this linear model shows.' : q === 'use' && c.wound ? 'Winding: share of the strength of the fibres. Metal parts: share of yield. Point at the model to read it.' : 'Outside: the highest value through the wall. Cut faces: every element. Point at the model to read it.'); if (note.textContent !== text) note.textContent = text; note.classList.toggle('plain', !said && !past && !yields); };
  let said = '', yields = false; const fibre = () => c!.wound && c!.mesh.mat[worst.at >> 3] === 0;

  // the values along the wall, with one step for each element, so that the short ones at the bends get room
  let W = 300, spot = -1, first_ = 0; /* the first station that is shown: behind the front end, if that is no dome */ const H = 134, X0 = 36, Y0 = 34, Y1 = 115; // px of the size 100%, as wide as its box is
  const draw = () => {
    if (!c || !line || !wallBox.open) return; const el = (n: string, a: Record<string, string | number>, text?: string) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); if (text) e.textContent = text; plot.append(e); return e; };
    W = Math.max(240, plot.clientWidth / px(1) || 300); plot.setAttribute('viewBox', `0 0 ${W} ${H}`); const l = line, n = l.s.length, m = q === 'use' ? 100 : 1, all = [l.inside, l.middle, l.outside, l.hand].flat().filter(Number.isFinite), a = Math.min(0, ...all) * m, b = Math.max(1e-6, ...all) * m, st = stepOf(a, b, 5), bot = Math.floor(a / st) * st, top = Math.ceil(b / st) * st, X = (i: number) => X0 + ((W - X0 - 4) * Math.max(0, i - first_)) / (n - 1 - first_), Y = (v: number) => Y1 - ((Y1 - Y0) * (v * m - bot)) / (top - bot), path = (v: number[]) => v.map((w, i) => (Number.isFinite(w) ? `${i && Number.isFinite(v[i - 1]) ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(w).toFixed(1)}` : '')).join('');
    plot.replaceChildren(); for (let v = bot; v <= top + 1e-9; v += st) { el('line', { x1: X0, x2: W - 4, y1: Y(v / m), y2: Y(v / m), class: 'grid' }); el('text', { x: X0 - 5, y: Y(v / m) + 4, 'text-anchor': 'end' }, minus(v, st < 1 ? 1 : 0)); }
    const s = c.wall.s, x = (d: number) => X(Math.max(0, c!.stations.findIndex((w) => w >= d - 1e-6))), marks_: [number, number, string][] = first_ ? [[0, s.ring, 'tube'], [s.ring, s.end, 'ring']] : [[0, s.boss, 'boss'], [s.boss, s.dome, 'dome'], [s.dome, s.ring, 'tube'], [s.ring, s.end, 'ring']];
    for (const [f, t, name] of marks_) { if (f) el('line', { x1: x(f), x2: x(f), y1: Y0, y2: Y1, class: 'part' }); el('text', { x: f ? (x(f) + x(t)) / 2 : X0, y: H - 4, 'text-anchor': f ? 'middle' : 'start' }, name); }
    const fy = q === 'use' ? 1 : limit(), on = fy * m < top, word = q === 'use' ? (fibre() ? 'strength of the fibres' : 'yield') : `yield ${minus(fy)} MPa`; if (fy && on) el('line', { x1: X0, x2: W - 4, y1: Y(fy), y2: Y(fy), class: 'limit' });
    for (const [k, v] of [['hand', l.hand], ['mid', l.middle], ['out', l.outside], ['in', l.inside]] as const) el('path', { d: path(v) || 'M0 0', class: k });
    let tx = W < 296 ? 2 : X0; for (const [k, t] of [['in', 'inside'], ['mid', 'middle'], ['out', 'outside'], ['hand', W < 290 ? 'theory' : 'thin-wall theory']]) { el('line', { x1: tx, x2: tx + 9, y1: 5, y2: 5, class: k }); el('text', { x: tx + 12, y: 9, class: 'k' }, t); tx += 22 + t.length * 5.4; }
    el('text', { x: X0, y: 26, class: 'name' }, q === 'use' ? 'Share of yield, %' : `${NAMES[q].split(',')[0]}, MPa`); if (fy) el('text', { x: W - 4, y: on ? Math.max(26, Y(fy) - 4) : 26, 'text-anchor': 'end', class: 'limit-t' }, on ? word : `${word}, above this plot`);
    if (spot >= 0) el('line', { x1: X(spot), x2: X(spot), y1: Y0, y2: Y1, class: 'cursor' });
    plot.setAttribute('aria-label', `${NAMES[q]}, from the ${first_ ? 'front' : 'front boss'} to the end ring. Highest inside ${show(Math.max(...l.inside))}, outside ${show(Math.max(...l.outside))}.`);
  };
  wallBox.ontoggle = draw; new ResizeObserver(() => draw()).observe(plot);
  /** The three values at a station of the wall, in words. */
  const wallText = (i: number, place: string) => { const l = line!, hand = l.hand[i]; return `${place[0].toUpperCase()}${place.slice(1)}: inside ${show(l.inside[i])}, outside ${show(l.outside[i])}${Number.isFinite(hand) ? `, thin-wall theory ${show(hand)}` : ''}.`; }, say = (text: string, i: number) => { said = text; words(); if (i !== spot) { spot = i; draw(); } };
  const over = (e: PointerEvent | null) => { if (!c || !line) return; const b = plot.getBoundingClientRect(), n = line.s.length, i = e ? Math.round((((e.clientX - b.left) / b.width) * W - X0) / ((W - X0 - 4) / (n - 1 - first_))) + first_ : -1; if (i < first_ || i >= n) return say('', -1); const node = c.strip.id(i, 0), k = through[i].find((v) => c!.mesh.el[v] === node)!; say(wallText(i, placeOf(c, k)), i); };
  plot.addEventListener('pointermove', over); plot.addEventListener('pointerdown', over); plot.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') over(null); });

  /** What is under a ray: the part, and the values there in words. */
  const byHand = () => (c?.plate ? `Plate value by formula: ${c.plate.say[0].toLowerCase()}${c.plate.say.slice(1)}` : '');
  const under = (ray: THREE.Raycaster) => {
    if (grey.children.length && state) { const g = ray.intersectObjects(grey.children, false)[0], s = g && ray.intersectObject(solid, false)[0]; if (g && (!s || g.distance < s.distance)) return g.object.userData.part === 'closure' ? { part: 'closure' as const, station: -1, text: `Closure, not in the model. ${byHand()}` } : { part: g.object.userData.part as 'case' | 'lid' | 'lock' | 'plug', station: -1, text: 'Front end: worked out by hand formulas, not in this model.' }; }
    const hit = c && state ? ray.intersectObject(solid, false)[0] : undefined; if (!hit?.face || !c || !state) return null; const f = [hit.face.a, hit.face.b, hit.face.c], B = c.d.bolts ?? { size: 8, cls: '10.9' };
    if (f[0] >= skin + cut) return { part: 'bolts' as const, station: -1, text: `Bolt: ${(state.bolt / 1e3).toFixed(1)} kN of ${((BOLT_AREA[B.size] * boltUts(B.cls, B.size)) / 1e3).toFixed(1)} kN. The model has the bolts as a ring, and does not colour them.` };
    const p = f.map((i) => new THREE.Vector3().fromArray(pos, 3 * i)), w = new THREE.Vector3(); THREE.Triangle.getBarycoord(group.worldToLocal(hit.point.clone()), p[0], p[1], p[2], w); const v = lo + (hi - lo) * (val[2 * f[0]] * w.x + val[2 * f[1]] * w.y + val[2 * f[2]] * w.z), near = of[f[w.x >= w.y && w.x >= w.z ? 0 : w.y >= w.z ? 1 : 2]], i = near < 0 ? through[-1 - near].at(-1)! : near, node = c.mesh.el[i], s = station.get(node) ?? -1, part = REGIONS[c.mesh.group[i >> 3]] === 'aft closure' ? ('closure' as const) : ('case' as const), place = placeOf(c, i);
    return { part, station: s, text: s >= 0 && f[0] < skin ? wallText(s, place) : `${place[0].toUpperCase()}${place.slice(1)}: ${show(v)}.` };
  };
  const box = new THREE.Vector3();
  return {
    group, panel, under,
    get on() { return group.visible; }, get model() { return c; }, get state() { return state; }, get highest() { return worst; }, get first() { return first; },
    /** Show or hide the view. false if there is no answer for this design. */
    show(v: boolean) { group.visible = v; tag.hidden = !v; if (v) { load = 'peak'; return this.load(loads); } return true; },
    /** A new design. The model is made only while the view is open. */
    load(l: Loads | null): boolean {
      loads = l; if (!l || !group.visible) return true; const whole = caseOf(l.d), next = whole && withoutDome(whole); if (!next) return false;
      if (next !== c) { c = next; first = firstLimit(c); const of_: Quantity[] = c.wound ? ['use', 'hoop', 'along'] : ['vm', 'hoop', 'along', 'use']; if (!of_.includes(q)) q = 'use'; sq.replaceChildren(...of_.map((k) => h('option', { value: k, selected: k === q }, k === 'use' && c!.wound ? 'Share of strength' : NAMES[k]))); }
      sl.replaceChildren(...([['peak', `Peak at ${degrees(l.hotC)}`], ['time', 'Time slider, 20 °C'], ['yield', c.wound ? 'First fibres break' : 'First yield']] as const).map(([k, t]) => h('option', { value: k, selected: k === load }, t)));
      facts.textContent = `${c.mesh.mat.length} elements with 8 nodes, ${c.fem.n.toLocaleString('en-GB')} nodes. Linear, no heat.${l.d?.front ? ' Grey in front: the front end, which is worked out by hand formulas. The model has a dome in its place, which is left out of the picture.' : ''}`; facts.title = 'The bolts are a ring of springs with their preload, and the faces of the joint can part. Left out: yielding, large movements, bolt holes, friction, the seal groove and the strength of the nozzle parts.'; hand.hidden = !c.left; if (c.left) { hand.textContent = `Grey: the closure, which is not in this model. ${byHand()}`; hand.title = c.left; } scale(); return true;
    },
    /** The time slider: at v s the 20 °C firing has the pressure p. When it moves, the view follows it. */
    slide(v: number, p: number, when: string) { const moved = v !== slid.v; slid = { v, p, when }; if (!group.visible) return; if (moved && load !== 'time') { load = 'time'; sl.value = 'time'; scale(); } else if (load === 'time' && (!state || Math.abs(state.p - p) > 0.002 * (loads?.hot() ?? 1) || p === 0)) solve(); else if (load === 'time') title.textContent = `${when}, ${p.toFixed(1)} MPa`; },
    point(ray: THREE.Raycaster | null) { const r = ray && under(ray); say(r ? r.text : '', r ? r.station : -1); },
    /** Put the marker on the highest value. */
    mark(cam: THREE.Camera, W_: number, H_: number) { if (!group.visible) return; box.copy(worstAt); group.localToWorld(box).project(cam); const off = box.z > 1 || Math.abs(box.x) > 1.02 || Math.abs(box.y) > 1.02; tag.style.display = off ? 'none' : ''; const x = (box.x / 2 + 0.5) * W_; tag.style.transform = `translate(${x.toFixed(1)}px, ${((0.5 - box.y / 2) * H_).toFixed(1)}px)`; tag.classList.toggle('left', x > Math.max(W_ - 300, W_ / 2)); },
  };
}
