// The egg 'dashlabs': a small test rocket of DashLabs that came down early. It stands nose first at the far end of the grass beyond the track, behind the fence line and out of the way: the
// cameras at the side of the stand and far off do not have it in their pictures of a firing, and whoever turns the camera down the range finds it, with long grass in front of its foot.
// It leans, one fin is bent and one lies in the grass, its paint is scorched, and soil is thrown up round it. After a burst the camera that looks at what is left has it small at its edge.
// The lettering on its side is drawn in dashlogo.ts. Low-poly, built as the other things of the range are (props/things.ts), in two meshes: the tube with its picture, and everything else.
import * as THREE from 'three';
import { makeBag, type Shape, type Stuff, type V3 } from '../hall/kit.ts';
import { rng } from '../materials.ts';
import { dashParts, paintDash } from './dashlogo.ts';
import { eggPaint } from './paint.ts';

/** Where it stands (m, in the axes of the range), how far it leans from upright and which way (rad), how much of it shows above the ground along its axis, and its radius. */
export const ROCKET = { x: 23.6, z: -13.3, lean: 0.62, turn: -0.3, long: 1.9, R: 0.1, roll: -1.05 } as const;
const WHITE = '#e7e5dd', FIN = 0x9f2f1a, BURNT = 0x5f2415, SOOT = 0x151413, EARTH = 0x3b2b1d;

/** The picture round the tube: x runs from the ground to the tail, y round it. White paint, the lettering, a band of squares that shows how far it has rolled, its number, soot from the tail and mud from the ground. */
function skin(W: number, H: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!, r = rng(77), L = ROCKET.long, mx = W / L, my = H / (2 * Math.PI * ROCKET.R), at = (m: number) => m * mx; // px for a metre along it and round it
  g.fillStyle = WHITE; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, l = (0.04 + 0.3 * r()) * W; g.fillStyle = `rgba(${r() < 0.5 ? '70,66,58' : '120,112,98'},${(0.02 + 0.05 * r()).toFixed(3)})`; g.fillRect(x, y, l, 1 + 3 * r()); } // rain and dust have run along it
  // two rings in the colour of the fins, and between them the band of squares
  { const x0 = at(1.385), sq = at(0.055), n = 8; g.fillStyle = '#1b1b1c'; for (let i = 0; i < 2; i++) for (let j = 0; j < n; j++) if ((i + j) % 2) g.fillRect(x0 + i * sq, (j * H) / n, sq, H / n); g.fillStyle = '#a9321a'; g.fillRect(at(1.345), 0, at(0.02), H); g.fillRect(at(1.515), 0, at(0.02), H); }
  // the lettering, 0.9 m long: its letters lie a little below the middle of the side that is seen, so that their flames show too
  { const q = dashParts(), long = at(0.9), k = long / q.w; g.save(); g.translate(at(0.28), 0.54 * H - (q.y0 - 50) * k * (my / mx)); g.scale(1, my / mx); paintDash(g, 0, 0, long); g.restore(); }
  // its number, as a stencil between two fins: test flight 7
  { const s = at(0.075), tall = s * (my / mx); g.save(); g.translate(at(1.575), 0.5 * H + 0.5 * tall); g.scale(1, my / mx); g.transform(1, 0, -0.25, 1, 0, 0); g.strokeStyle = '#26272a'; g.lineWidth = 0.19 * s; g.beginPath(); g.moveTo(0, -0.9 * s); g.lineTo(0.28 * s, -0.9 * s); g.moveTo(0.38 * s, -0.9 * s); g.lineTo(0.66 * s, -0.9 * s); g.lineTo(0.46 * s, -0.5 * s); g.moveTo(0.41 * s, -0.4 * s); g.lineTo(0.22 * s, 0); g.stroke(); g.restore(); }
  // soot: thick at the tail, in tongues along the tube, and round the hole that the fire made in its side, where the motor begins: that is why it came down
  const blot = (x: number, y: number, a: number, b: number, tone: string, k: number) => { for (const dy of [-H, 0, H]) { g.save(); g.translate(x, y + dy); g.scale(a, b); const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, `rgba(${tone},${k})`); f.addColorStop(0.55, `rgba(${tone},${(0.55 * k).toFixed(3)})`); f.addColorStop(1, `rgba(${tone},0)`); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore(); } };
  for (let i = 0; i < 54; i++) blot(W - (0.01 + 0.12 * r() * r()) * W, r() * H, (0.03 + 0.08 * r()) * W, (0.03 + 0.07 * r()) * H, '18,16,14', 0.5 + 0.4 * r());
  for (let i = 0; i < 22; i++) blot(W - (0.1 + 0.22 * r()) * W, r() * H, (0.06 + 0.12 * r()) * W, (0.012 + 0.03 * r()) * H, '34,28,22', 0.16 + 0.2 * r());
  { const x = at(1.262), y = 0.455 * H; for (let i = 0; i < 12; i++) blot(x + at(0.05 + 0.4 * r()), y + (r() - 0.5) * 0.16 * H, at(0.06 + 0.12 * r()), (0.012 + 0.012 * r()) * H, '36,27,20', 0.28 + 0.2 * r()); blot(x + at(0.04), y, at(0.17), 0.12 * H, '84,52,24', 0.5); blot(x + at(0.025), y, at(0.09), 0.075 * H, '24,18,14', 0.9); blot(x, y, at(0.03), 0.032 * H, '3,2,2', 1); blot(x, y, at(0.017), 0.02 * H, '0,0,0', 1); }
  // mud and scratches where it went into the ground
  for (let i = 0; i < 70; i++) blot(r() * r() * 0.2 * W, r() * H, (0.004 + 0.03 * r()) * W, (0.008 + 0.05 * r()) * H, r() < 0.6 ? '74,54,34' : '52,40,28', 0.35 + 0.5 * r());
  g.strokeStyle = 'rgba(60,58,54,0.5)'; g.lineWidth = Math.max(1, H / 400); for (let i = 0; i < 26; i++) { const x = r() * 0.3 * W, y = r() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (0.02 + 0.08 * r()) * W, y + (r() - 0.5) * 0.02 * H); g.stroke(); }
  return c;
}

/** The tube, turned about its own axis (y), with the picture round it: it has folded a little where it met the ground, and narrows to the tail. `v` = 0.5 lies on the side that `roll` turns to the cameras. */
function tube(seg: number): THREE.BufferGeometry {
  const { R, long, roll } = ROCKET, line: [number, number][] = [[-0.34, R], [0.02, R], [0.07, 1.09 * R], [0.115, 0.95 * R], [0.165, 1.08 * R], [0.21, 0.96 * R], [0.26, R], [1.80, R], [long, 0.9 * R]], p: number[] = [], n: number[] = [], uv: number[] = [], idx: number[] = [], m = line.length;
  line.forEach(([y, rad], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(m - 1, i + 1)], dy = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dy, dr); for (let j = 0; j <= seg; j++) { const th = roll + (2 * Math.PI * j) / seg, co = Math.cos(th), si = Math.sin(th); p.push(rad * co, y, rad * si); n.push((dy / l) * co, -dr / l, (dy / l) * si); uv.push(Math.min(1, Math.max(0, y / long)), j / seg); } });
  for (let i = 0; i + 1 < m; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

/** The soil that it threw up: a low heap with a hollow where the tube stands, uneven all round, and widest on the side that the rocket was heading for (−x). */
function heap(q: () => number): Shape {
  const N = 20, rings: [number, number][] = [[0.13, 0.02], [0.2, 0.075], [0.3, 0.115], [0.44, 0.07], [0.6, 0.02], [0.72, -0.012]], ph = [q(), q(), q(), q()].map((v) => 2 * Math.PI * v), p: number[] = [0, 0.02, 0], n: number[] = [0, 1, 0], idx: number[] = [], M = rings.length;
  const wide = (a: number) => 1 + 0.16 * Math.sin(2 * a + ph[0]) + 0.1 * Math.sin(5 * a + ph[1]) - 0.28 * Math.cos(a), high = (a: number) => 0.85 + 0.3 * Math.sin(3 * a + ph[2]) + 0.16 * Math.sin(7 * a + ph[3]) - 0.2 * Math.cos(a), at = (i: number, j: number): [number, number, number] => { const a = (2 * Math.PI * j) / N, k = i / (M - 1), r = rings[i][0] * (1 + (wide(a) - 1) * k); return [r * Math.cos(a), rings[i][1] * (i && i < M - 1 ? high(a) : 1), r * Math.sin(a)]; };
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = at(Math.max(0, i - 1), j), b = at(Math.min(M - 1, i + 1), j), c = at(i, (j + N - 1) % N), d = at(i, (j + 1) % N), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], m = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...m) || 1; p.push(...at(i, j)); n.push(m[0] / l, m[1] / l, m[2] / l); }
  for (let j = 0; j < N; j++) { const k = (j + 1) % N; idx.push(0, 1 + k, 1 + j); for (let i = 0; i + 1 < M; i++) { const a = 1 + i * N + j, b = 1 + i * N + k, c = a + N, d = b + N; idx.push(a, b, c, b, d, c); } }
  return { p, n, i: idx };
}

/** The rocket with what lies round it, as one group at its place. `fine`: the picture round it at its full size; a phone gets half of that. */
export function makeRocket(lampAt: V3, fine: boolean) {
  const { x, z, lean, turn, long, R } = ROCKET, root = new THREE.Group(), ship = new THREE.Group(); root.name = 'egg-dashlabs'; root.position.set(x, 0, z); root.rotation.y = turn; ship.rotation.z = -lean; root.add(ship);
  const map = new THREE.CanvasTexture(skin(fine ? 2048 : 1024, fine ? 512 : 256)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.wrapT = THREE.RepeatWrapping;
  const paint = eggPaint({ map, lampAt, roughness: 0.5 }), body = eggPaint({ tinted: true, lampAt }), of = { body: body.m } as unknown as Record<Stuff, THREE.Material>;
  ship.add(new THREE.Mesh(tube(fine ? 24 : 16), paint.m));
  // ---- what is on the tube: three fins of four (one of them bent over), the ring and the nozzle at the tail, and the two buttons that ran in the rail ----
  const b = makeBag(0.002), fin: [number, number][] = [[R - 0.006, 1.40], [R + 0.21, 1.66], [R + 0.21, 1.86], [R - 0.006, 1.895]], half = 0.11, cut = (a: [number, number], e: [number, number]): [number, number] => { const k = (R + half - a[0]) / (e[0] - a[0]); return [R + half, a[1] + k * (e[1] - a[1])]; }, lead = cut(fin[0], fin[1]), trail = cut(fin[3], fin[2]);
  for (const [i, bent] of [[0, 0], [1, 0.95], [2, 0]] as const) b.within([0, 0, 0], [0, 0.35 - (i * Math.PI) / 2, 0], () => {
    if (!bent) return b.plate('body', FIN, fin, 0.008, [0, 0, 0], { r: 0.5, c: 0.002 });
    b.plate('body', FIN, [fin[0], lead, trail, fin[3]], 0.008, [0, 0, 0], { r: 0.5, c: 0.002 }); b.within([R + half, 0, 0], [0, bent, 0.12], () => b.plate('body', FIN, [[0, lead[1]], [fin[1][0] - R - half, fin[1][1]], [fin[2][0] - R - half, fin[2][1]], [0, trail[1]]], 0.008, [0, 0, 0], { r: 0.5, c: 0.002 }));
  });
  b.within([0, 0, 0], [0, 0.35 - (3 * Math.PI) / 2, 0], () => b.plate('body', BURNT, [[R - 0.006, 1.42], [R + 0.035, 1.47], [R + 0.02, 1.62], [R + 0.05, 1.78], [R - 0.006, 1.86]], 0.008, [0, 0, 0], { r: 0.7, c: 0.001 })); // the root of the fourth, torn off
  b.turned('body', SOOT, [[long - 0.012, 0.92 * R], [long + 0.012, 0.9 * R], [long + 0.018, 0.56 * R], [long + 0.085, 0.72 * R], [long + 0.085, 0.62 * R], [long + 0.01, 0.4 * R]], [0, 0, 0], 'y', { r: 0.8, seg: 16 });
  for (const y of [0.62, 1.3]) b.bar('body', 0x2b2c2e, 0.011, 0.022, [(R + 0.008) * Math.cos(ROCKET.roll + 0.3), y, (R + 0.008) * Math.sin(ROCKET.roll + 0.3)], 'y', { r: 0.5, seg: 8 });
  const parts = b.done(of, false); ship.add(parts);
  // ---- on the ground: the soil that it threw up, clods and torn turf further out, and the fin that came off ----
  const s = makeBag(0), q = rng(91); s.put('body', heap(q), EARTH, [-0.12, 0, 0], { r: 0.97 });
  for (let i = 0; i < 18; i++) { const a = Math.PI + (q() - 0.5) * 3.4, d = 0.35 + 1.05 * q() * q(), w = 0.05 + 0.1 * q(); s.box('body', i % 3 ? EARTH : 0x4a3826, [w, 0.62 * w, 0.82 * w], [d * Math.cos(a) - 0.12, 0.24 * w + (d < 0.62 ? 0.07 * (1 - d / 0.62) + 0.02 : 0), d * Math.sin(a)], { r: 0.97, c: 0.3 * w, turn: [q(), 3 * q(), q()] }); }
  s.within([1.25, 0.012, 0.75], [-Math.PI / 2 + 0.05, 0, 0.9], () => s.plate('body', BURNT, [[0, 0], [0.21, 0.26], [0.21, 0.46], [0.02, 0.49], [0.05, 0.38], [0.02, 0.22], [0.035, 0.07]], 0.008, [0, 0, 0], { r: 0.6, c: 0.002 }));
  // long grass and a low bush on the side of the cameras, so that its foot and the soil are half hidden
  for (let i = 0; i < 46; i++) { const a = 2.6 + 2.0 * q(), d = 0.75 + 0.75 * q(), h = 0.28 + 0.34 * q(), w = 0.022 + 0.02 * q(), lean = 0.5 * (q() - 0.5); s.plate('body', [0x4d6a25, 0x3f5a1f, 0x5f7a2c, 0x6b7a34][i % 4], [[-w, 0], [w, 0], [w * 0.2 + lean * h, h]], 0.004, [d * Math.cos(a), 0, -d * Math.sin(a)], { r: 0.9, c: 0, turn: [0.25 * (q() - 0.5), 6.3 * q(), 0] }); }
  for (const [bx, bz, br] of [[-1.05, 0.85, 0.3], [-0.72, 1.15, 0.24], [-1.3, 0.5, 0.2]] as const) for (let i = 0; i < 5; i++) s.box('body', i % 2 ? 0x2f4a1c : 0x3c5a22, [br * (0.7 + 0.5 * q()), br * (0.6 + 0.5 * q()), br * (0.7 + 0.5 * q())], [bx + 0.5 * br * (q() - 0.5), 0.4 * br + 0.3 * br * q(), bz + 0.5 * br * (q() - 0.5)], { r: 0.95, c: 0.3 * br, turn: [q(), 3 * q(), q()] });
  const ground = s.done(of, false); root.add(ground);
  root.traverse((o) => { o.castShadow = false; o.receiveShadow = false; o.updateMatrix(); o.matrixAutoUpdate = false; }); root.updateMatrixWorld(true);
  // where a click finds it: three balls along the part that shows, in the axes of the range
  const balls = [0.3, 0.95, 1.6].map((y): [number, number, number, number] => { const v = new THREE.Vector3(0, y, 0).applyMatrix4(ship.matrixWorld); return [v.x, v.y, v.z, 0.36]; });
  return { root, balls, /** The middle of what shows of it. */ mid: new THREE.Vector3(...(balls[1].slice(0, 3) as [number, number, number])), /** Night, dusk or day. */ lamp(k: number) { paint.lamp(k); body.lamp(k); }, /** Half a length of soft shade on the ground: [x, z, half length, half width, turn, how dark]. */ shade: [x + 0.45 * Math.cos(turn), z - 0.45 * Math.sin(turn), 1.0, 0.5, turn, 0.5] as const };
}
