// Light that is thrown back once: the sun, the sky, the lamps and the flame fall on the ground and the walls, and what these send back lights the things near them. A place is cut into
// patches (the ground in squares, each wall in pieces); every patch gets the light that reaches it, with what stands in the way; and a grid of points in the air ("probes") adds up what
// the patches send to it from six sides. A material reads the grid by its place and the way its face looks (src/game/bounce.ts). It is worked out when the hour, the weather or the stand
// changes, not for each picture; the flame's share is worked out for a flame of 1 cd and follows the firing by one number.
// Physics: a patch sends back its colour times what arrives, evenly to all sides (Lambert); a patch counts by its size, both slopes and the square of the distance (the form factor of a disc,
// which never exceeds 1); the shares of all patches for one side of a probe never add up to more than 1, so a bounce never returns more than the brightest surface holds.
// Set by eye: the colours of the surfaces, the size of the patches, and that it stops after one bounce. Pure: no DOM and no three.js.
import { ISLES } from './crew.ts';

export type V3 = readonly [number, number, number];
/** A box, m: x from, to, y from, to, z from, to, and what its faces send back of the light on them (0 to 1 for red, green and blue). */
export interface Body { b: readonly number[]; rho: V3 }
/** The ground: where it is cut into squares of `cell` m, and what it sends back at a place. */
export interface Floor { x0: number; x1: number; z0: number; z1: number; cell: number; rho: (x: number, z: number) => V3 }
/** The patches: middle, the way each looks, m², its two sides, m (along the axes that follow the one it looks along: x, y, z, x), colour, and the body each belongs to (−1: the ground). */
export interface Patches { n: number; p: Float32Array; nor: Float32Array; a: Float32Array; s: Float32Array; rho: Float32Array; of: Int16Array }
/** A light. `sun`: the way to it, and the light on a face turned to it. `sky`: the light of an even sky on open level ground. `at`: a lamp with a cone (cd, half its angle, rad, and the share of the angle over which it fades). `line`: a glowing line of `I` cd in all, as the flame is (firelight.ts). */
export type Light = { sun: V3; E: V3 } | { sky: V3 } | { at: V3; to: V3; I: V3; cone: number; soft: number } | { line: readonly [V3, V3]; I: V3 };
/** The probes: the first one, the steps between them, m, and how many there are each way. */
export interface Grid { x0: number; y0: number; z0: number; dx: number; dy: number; dz: number; nx: number; ny: number; nz: number }

/** The sides of a probe, and of a box: −x, +x, −y, +y, −z, +z. */
export const SIDES: readonly V3[] = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];
/** The apron of the range, m (as ground.ts draws it), and the colours of its ground, dry. */
export const APRON = { x0: -10.05, x1: 23.95, z0: -4.4, z1: 8.6 }, CONCRETE: V3 = [0.30, 0.25, 0.195], ASPHALT: V3 = [0.10, 0.095, 0.095], GRASS: V3 = [0.085, 0.12, 0.022];
/** What the ground of the range sends back at a place: concrete on the apron, grass in the two strips, asphalt round it. `damp`: 0 dry, 1 after rain, when all of it is darker. */
export function rangeGround(x: number, z: number, damp = 0): V3 {
  for (const i of ISLES) { const qx = Math.abs(x - i.x) - i.w, qz = Math.abs(z - i.z) - i.d; if (Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) < i.r) return GRASS.map((c) => c * (1 - 0.35 * damp)) as unknown as V3; }
  const on = x > APRON.x0 && x < APRON.x1 && z > APRON.z0 && z < APRON.z1, k = on ? 1 - 0.55 * damp : 1 - 0.5 * damp; return (on ? CONCRETE : ASPHALT).map((c) => c * k) as unknown as V3; // wet concrete and wet asphalt are about half as bright (the same share as in ground.ts)
}

/** Cuts the ground and the faces of the bodies into patches of at most `cell` m. Ground under a body that stands on it, the face a body stands on, and a body that sends nothing back (colour 0) get no patches. */
export function patchesOf(floor: Floor | null, bodies: readonly Body[], cell = 2): Patches {
  const p: number[] = [], nor: number[] = [], a: number[] = [], s: number[] = [], rho: number[] = [], of: number[] = [];
  if (floor) { const nx = Math.max(1, Math.round((floor.x1 - floor.x0) / floor.cell)), nz = Math.max(1, Math.round((floor.z1 - floor.z0) / floor.cell)), sx = (floor.x1 - floor.x0) / nx, sz = (floor.z1 - floor.z0) / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = floor.x0 + (i + 0.5) * sx, z = floor.z0 + (j + 0.5) * sz; if (bodies.some(({ b }) => b[2] <= 0.02 && b[3] > 0.3 && x > b[0] && x < b[1] && z > b[4] && z < b[5])) continue; p.push(x, 0, z); nor.push(0, 1, 0); a.push(sx * sz); s.push(sz, sx); rho.push(...floor.rho(x, z)); of.push(-1); } }
  bodies.forEach(({ b, rho: c }, k) => { if (c[0] + c[1] + c[2] <= 0) return; /* a black body only stands in the way */ for (let f = 0; f < 6; f++) { const ax = f >> 1, u = (ax + 1) % 3, v = (ax + 2) % 3, lu = b[2 * u + 1] - b[2 * u], lv = b[2 * v + 1] - b[2 * v]; if ((f === 2 && b[2] <= 0.02) || lu * lv < 0.05) continue;
    const nu = Math.max(1, Math.ceil(lu / cell)), nv = Math.max(1, Math.ceil(lv / cell)); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [0, 0, 0]; q[ax] = b[f]; q[u] = b[2 * u] + ((i + 0.5) * lu) / nu; q[v] = b[2 * v] + ((j + 0.5) * lv) / nv; p.push(q[0], q[1], q[2]); nor.push(...SIDES[f]); a.push((lu * lv) / (nu * nv)); s.push(lu / nu, lv / nv); rho.push(...c); of.push(k); } } });
  return { n: a.length, p: new Float32Array(p), nor: new Float32Array(nor), a: new Float32Array(a), s: new Float32Array(s), rho: new Float32Array(rho), of: new Int16Array(of) };
}

/** Whether a body stands between two points. `skip`: the body that one of them lies on. */
export function blocked(bodies: readonly Body[], ax: number, ay: number, az: number, bx: number, by: number, bz: number, skip = -1): boolean {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  for (let k = 0; k < bodies.length; k++) { if (k === skip) continue; const b = bodies[k].b; let t0 = 1e-4, t1 = 1 - 1e-4;
    if (Math.abs(dx) < 1e-9) { if (ax < b[0] || ax > b[1]) continue; } else { const s = (b[0] - ax) / dx, e = (b[1] - ax) / dx; t0 = Math.max(t0, Math.min(s, e)); t1 = Math.min(t1, Math.max(s, e)); if (t0 >= t1) continue; }
    if (Math.abs(dy) < 1e-9) { if (ay < b[2] || ay > b[3]) continue; } else { const s = (b[2] - ay) / dy, e = (b[3] - ay) / dy; t0 = Math.max(t0, Math.min(s, e)); t1 = Math.min(t1, Math.max(s, e)); if (t0 >= t1) continue; }
    if (Math.abs(dz) < 1e-9) { if (az < b[4] || az > b[5]) continue; } else { const s = (b[4] - az) / dz, e = (b[5] - az) / dz; t0 = Math.max(t0, Math.min(s, e)); t1 = Math.min(t1, Math.max(s, e)); if (t0 >= t1) continue; }
    return true; }
  return false;
}

// 21 ways into the sky, in three rings and the zenith, each for the same share of it
const SKY: V3[] = [[0, 1, 0]]; for (const [up, n, turn] of [[0.82, 5, 0], [0.5, 7, 0.4], [0.17, 8, 0.9]] as const) for (let i = 0; i < n; i++) { const a = turn + (2 * Math.PI * i) / n, r = Math.sqrt(1 - up * up); SKY.push([r * Math.cos(a), up, r * Math.sin(a)]); }
const SKY_ALL = SKY.reduce((s, d) => s + d[1], 0);

/** The light that reaches each patch from these lights, with what stands in the way: three numbers for each patch. It is the mean of `n` × `n` places on the patch: the edge of a shadow and the pool of a lamp fall across patches (4 where light comes through openings smaller than a patch). */
export function lightOn(P: Patches, lights: readonly Light[], bodies: readonly Body[], n = 2): Float32Array {
  const E = new Float32Array(3 * P.n);
  for (let i = 0; i < P.n; i++) { const nx = P.nor[3 * i], ny = P.nor[3 * i + 1], nz = P.nor[3 * i + 2], own = P.of[i], ax = Math.abs(nx) > 0.5 ? 0 : Math.abs(ny) > 0.5 ? 1 : 2, q = [0, 0, 0]; let r = 0, g = 0, b = 0;
    for (let s = 0; s < n * n; s++) { q[0] = P.p[3 * i] + 0.02 * nx; q[1] = P.p[3 * i + 1] + 0.02 * ny; q[2] = P.p[3 * i + 2] + 0.02 * nz; q[(ax + 1) % 3] += (((s % n) + 0.5) / n - 0.5) * P.s[2 * i]; q[(ax + 2) % 3] += ((Math.floor(s / n) + 0.5) / n - 0.5) * P.s[2 * i + 1]; const [x, y, z] = q;
    for (const l of lights) {
      if ('sun' in l) { const c = nx * l.sun[0] + ny * l.sun[1] + nz * l.sun[2]; if (c > 0 && !blocked(bodies, x, y, z, x + 80 * l.sun[0], y + 80 * l.sun[1], z + 80 * l.sun[2], own)) { r += c * l.E[0]; g += c * l.E[1]; b += c * l.E[2]; } }
      else if ('sky' in l) { let open = 0; for (const d of SKY) { const c = nx * d[0] + ny * d[1] + nz * d[2]; if (c > 0 && !blocked(bodies, x, y, z, x + 80 * d[0], y + 80 * d[1], z + 80 * d[2], own)) open += c; } open /= SKY_ALL; r += open * l.sky[0]; g += open * l.sky[1]; b += open * l.sky[2]; }
      else if ('at' in l) { const vx = l.at[0] - x, vy = l.at[1] - y, vz = l.at[2] - z, d2 = vx * vx + vy * vy + vz * vz, d = Math.sqrt(d2), c = (nx * vx + ny * vy + nz * vz) / d; if (c <= 0) continue;
        const tx = l.to[0] - l.at[0], ty = l.to[1] - l.at[1], tz = l.to[2] - l.at[2], along = -(vx * tx + vy * ty + vz * tz) / (d * Math.hypot(tx, ty, tz)), c0 = Math.cos(l.cone), c1 = Math.cos(l.cone * (1 - l.soft)), t = Math.min(1, Math.max(0, (along - c0) / Math.max(1e-6, c1 - c0))), k = (t * t * (3 - 2 * t) * c) / d2; // the cone fades as that of three.js does
        if (k > 0 && !blocked(bodies, x, y, z, l.at[0], l.at[1], l.at[2], own)) { r += k * l.I[0]; g += k * l.I[1]; b += k * l.I[2]; } }
      else { const [A, B] = l.line, N = 6; for (let j = 0; j < N; j++) { const t = (j + 0.5) / N, px = A[0] + t * (B[0] - A[0]), py = A[1] + t * (B[1] - A[1]), pz = A[2] + t * (B[2] - A[2]), vx = px - x, vy = py - y, vz = pz - z, d2 = Math.max(0.04, vx * vx + vy * vy + vz * vz), c = (nx * vx + ny * vy + nz * vz) / Math.sqrt(d2); if (c <= 0 || blocked(bodies, x, y, z, px, py, pz, own)) continue; const k = c / d2 / N; r += k * l.I[0]; g += k * l.I[1]; b += k * l.I[2]; } }
    } }
    E[3 * i] = r / (n * n); E[3 * i + 1] = g / (n * n); E[3 * i + 2] = b / (n * n); }
  return E;
}

/** Where a probe stands. */
export const probeAt = (G: Grid, i: number): V3 => { const ix = i % G.nx, iy = Math.floor(i / G.nx) % G.ny, iz = Math.floor(i / (G.nx * G.ny)); return [G.x0 + ix * G.dx, G.y0 + iy * G.dy, G.z0 + iz * G.dz]; };
export const probes = (G: Grid) => G.nx * G.ny * G.nz;
/** A grid over a box, with steps of about `step` m and `high` m, and probes on its faces. */
export const gridOver = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, step: number, high = step): Grid => { const nx = Math.max(2, Math.round((x1 - x0) / step) + 1), ny = Math.max(2, Math.round((y1 - y0) / high) + 1), nz = Math.max(2, Math.round((z1 - z0) / step) + 1); return { x0, y0, z0, dx: (x1 - x0) / (nx - 1), dy: (y1 - y0) / (ny - 1), dz: (z1 - z0) / (nz - 1), nx, ny, nz }; };

/** Numbers for each probe: six sides, and for each the three colours of the bounced light and the share of the sky that the side sees past the bodies (1 in the open). */
export const EACH = 24;
/**
 * What the lit patches send to the probes `from` … `to` − 1, written into `out` (EACH numbers for each probe; one array for the whole grid).
 * `E`: the light on the patches (lightOn). A patch that is nearer than three times its size is counted in up to 8 × 8 pieces, or the ground under a low probe would count for too little.
 * A probe inside a body gets NaN and is filled in by `mend`. Returns how many pairs of probe and patch it looked at.
 */
export function gather(G: Grid, P: Patches, E: Float32Array, bodies: readonly Body[], out: Float32Array, from = 0, to = probes(G)): number {
  let pairs = 0; const share = [0, 0, 0, 0, 0, 0], sum = new Float64Array(18), q = [0, 0, 0];
  for (let i = from; i < to; i++) { const [qx, qy, qz] = probeAt(G, i), o = EACH * i; sum.fill(0); share.fill(0);
    if (bodies.some(({ b }) => qx > b[0] && qx < b[1] && qy > b[2] && qy < b[3] && qz > b[4] && qz < b[5])) { out.fill(NaN, o, o + EACH); continue; }
    for (let j = 0; j < P.n; j++) { const nx = P.nor[3 * j], ny = P.nor[3 * j + 1], nz = P.nor[3 * j + 2], cx = P.p[3 * j], cy = P.p[3 * j + 1], cz = P.p[3 * j + 2], off = nx * (qx - cx) + ny * (qy - cy) + nz * (qz - cz); if (off <= 1e-3) continue; // the probe is behind this patch
      const r2 = (cx - qx) ** 2 + (cy - qy) ** 2 + (cz - qz) ** 2, su = P.s[2 * j], sv = P.s[2 * j + 1], size = Math.max(su, sv), m = r2 < 9 * size * size ? Math.min(8, Math.ceil((3 * size) / Math.sqrt(r2))) : 1, a = P.a[j] / (m * m);
      if (m === 1 && (P.a[j] * off) / (Math.sqrt(r2) * (Math.PI * r2 + P.a[j])) < 1e-4) continue; pairs++; if (blocked(bodies, qx, qy, qz, cx + 0.02 * nx, cy + 0.02 * ny, cz + 0.02 * nz, P.of[j])) continue;
      const br = P.rho[3 * j] * E[3 * j], bg = P.rho[3 * j + 1] * E[3 * j + 1], bb = P.rho[3 * j + 2] * E[3 * j + 2], ax = Math.abs(nx) > 0.5 ? 0 : Math.abs(ny) > 0.5 ? 1 : 2, u = (ax + 1) % 3, v = (ax + 2) % 3;
      for (let s = 0; s < m; s++) for (let t = 0; t < m; t++) { q[0] = cx; q[1] = cy; q[2] = cz; q[u] += ((s + 0.5) / m - 0.5) * su; q[v] += ((t + 0.5) / m - 0.5) * sv; const vx = q[0] - qx, vy = q[1] - qy, vz = q[2] - qz, d2 = vx * vx + vy * vy + vz * vz, d = Math.sqrt(d2), k = (a * off) / (d * (Math.PI * d2 + a)); // its size, its slope and the square of the distance: the share of a small disc
        for (let f = 0; f < 6; f++) { const c = (f === 0 ? -vx : f === 1 ? vx : f === 2 ? -vy : f === 3 ? vy : f === 4 ? -vz : vz) / d; if (c <= 0) continue; const w = k * c; share[f] += w; sum[3 * f] += w * br; sum[3 * f + 1] += w * bg; sum[3 * f + 2] += w * bb; } } }
    for (let f = 0; f < 6; f++) { const k = share[f] > 1 ? 1 / share[f] : 1; /* patches close by, counted by their middles, can add up to more than all there is to see */ for (let c = 0; c < 3; c++) out[o + 4 * f + c] = k * sum[3 * f + c];
      let open = 0, all = 0; for (const d of SKY) { const c = d[0] * SIDES[f][0] + d[1] * SIDES[f][1] + d[2] * SIDES[f][2]; if (c <= 0) continue; all += c; if (!blocked(bodies, qx, qy, qz, qx + 80 * d[0], qy + 80 * d[1], qz + 80 * d[2])) open += c; } out[o + 4 * f + 3] = all ? open / all : 1; } }
  return pairs;
}

/** After `gather`: a probe inside a body takes the mean of its neighbours in the open, so that a face near a wall does not read the dark inside of it. */
export function mend(G: Grid, out: Float32Array): Float32Array {
  const n = probes(G), at = (x: number, y: number, z: number) => x + G.nx * (y + G.ny * z);
  for (let pass = 0; pass < G.nx + G.ny + G.nz; pass++) { const fill: [number, number[]][] = [];
    for (let z = 0; z < G.nz; z++) for (let y = 0; y < G.ny; y++) for (let x = 0; x < G.nx; x++) { const i = at(x, y, z); if (!Number.isNaN(out[EACH * i])) continue; const sum = new Array(EACH).fill(0); let many = 0;
      for (const [a, b, c] of SIDES) { const X = x + a, Y = y + b, Z = z + c; if (X < 0 || Y < 0 || Z < 0 || X >= G.nx || Y >= G.ny || Z >= G.nz) continue; const k = at(X, Y, Z); if (Number.isNaN(out[EACH * k])) continue; many++; for (let q = 0; q < EACH; q++) sum[q] += out[EACH * k + q]; }
      if (many) fill.push([i, sum.map((v) => v / many)]); }
    if (!fill.length) break; for (const [i, v] of fill) out.set(v, EACH * i); }
  for (let i = 0; i < n; i++) if (Number.isNaN(out[EACH * i])) for (let q = 0; q < EACH; q++) out[EACH * i + q] = q % 4 === 3 ? 1 : 0;
  return out;
}

/** The bounced light on a face at `p` that looks along `n`, as the materials read it: between the eight probes round the place, and from the three sides of each that the face is turned to, by the squares of its slopes. The fourth number is the share of the sky that the face sees. */
export function readAt(G: Grid, data: Float32Array, p: V3, n: V3): [number, number, number, number] {
  const fx = Math.min(G.nx - 1, Math.max(0, (p[0] - G.x0) / G.dx)), fy = Math.min(G.ny - 1, Math.max(0, (p[1] - G.y0) / G.dy)), fz = Math.min(G.nz - 1, Math.max(0, (p[2] - G.z0) / G.dz)), ix = Math.min(G.nx - 2, Math.floor(fx)), iy = Math.min(G.ny - 2, Math.floor(fy)), iz = Math.min(G.nz - 2, Math.floor(fz)), out: [number, number, number, number] = [0, 0, 0, 0];
  for (let k = 0; k < 8; k++) { const a = k & 1, b = (k >> 1) & 1, c = k >> 2, w = (a ? fx - ix : 1 - fx + ix) * (b ? fy - iy : 1 - fy + iy) * (c ? fz - iz : 1 - fz + iz), o = EACH * (ix + a + G.nx * (iy + b + G.ny * (iz + c)));
    for (let ax = 0; ax < 3; ax++) { const f = 2 * ax + (n[ax] >= 0 ? 1 : 0), s = w * n[ax] * n[ax]; for (let q = 0; q < 4; q++) out[q] += s * data[o + 4 * f + q]; } }
  return out;
}

/** The grid as a picture with depth, for the graphics card: six blocks side by side along x, one for each side of the probes; four numbers for each point. */
export function layout(G: Grid, data: Float32Array): Float32Array {
  const w = 6 * G.nx, t = new Float32Array(4 * w * G.ny * G.nz);
  for (let i = 0; i < probes(G); i++) { const ix = i % G.nx, rest = (i - ix) / G.nx; for (let f = 0; f < 6; f++) { const o = 4 * (f * G.nx + ix + w * rest); for (let q = 0; q < 4; q++) t[o + q] = data[EACH * i + 4 * f + q]; } }
  return t;
}

/**
 * What is left of the light of the surroundings (the picture round the scene, which knows no place) on a face that looks `up` (the y of its normal) and sees the share `open` of the sky: for each colour a share of 0 to 1.
 * That picture holds a sky, which lights an open level face with `sky`, and an even lit floor, which sends back `floor`. The sky's part counts by what the face sees of the sky; the floor's part goes, because the probes hold
 * what the real ground sends back. So a face that looks down keeps nothing of it, one that looks up keeps `open`, and nothing can turn out darker than black. The materials work out the same (src/game/bounce.ts).
 */
export const kept = (up: number, open: number, sky: V3, floor: V3): V3 => sky.map((s, i) => { const a = s * (0.5 + 0.5 * up), b = floor[i] * (0.5 - 0.5 * up); return a + b > 1e-9 ? (a * open) / (a + b) : open; }) as unknown as V3;

/** The machine hall: its floor from wall to wall, its two long walls, and its roof, which is only in the way of the sun, with the strips of glass left open (`glass`: their height, `bay`: one strip in each bay of that length, `long` and `wide`: its size, `rows`: z of the rows). */
export function hallBodies(plan: { x0: number; x1: number; z0: number; z1: number }, roof: { eaves: number; glass: number; bay: number; wide: number; long: number; rows: readonly number[] }, wall: V3): Body[] {
  const all: Body[] = [], y0 = roof.glass, y1 = roof.glass + 0.2, x0 = plan.x0 - 8, x1 = plan.x1 + 8, dark: V3 = [0, 0, 0], rows = [...roof.rows].sort((a, b) => a - b), edge = [plan.z0 - 8, ...rows.flatMap((z) => [z - roof.wide / 2, z + roof.wide / 2]), plan.z1 + 8];
  for (let i = 0; i < edge.length; i += 2) all.push({ b: [x0, x1, y0, y1, edge[i], edge[i + 1]], rho: dark }); // the roof between the rows of glass
  for (const z of rows) for (let k = Math.floor(x0 / roof.bay); k <= Math.ceil(x1 / roof.bay); k++) all.push({ b: [k * roof.bay + roof.bay / 2 + roof.long / 2, (k + 1) * roof.bay + roof.bay / 2 - roof.long / 2, y0, y1, z - roof.wide / 2, z + roof.wide / 2], rho: dark }); // and between the strips of a row: each strip lies in the middle of its bay
  all.push({ b: [plan.x0, plan.x1, 0, roof.eaves, plan.z0 - 0.3, plan.z0], rho: wall }, { b: [plan.x0, plan.x1, 0, roof.eaves, plan.z1, plan.z1 + 0.3], rho: wall }); return all;
}

/** Which of the new effects a quality has: bounced light from Medium up, reflections of what is on the screen and the wet sheen from High up. Low, which is what a phone starts with, has none. */
export const EFFECTS = { low: { bounce: false, ssr: false }, medium: { bounce: true, ssr: false }, high: { bounce: true, ssr: true }, ultra: { bounce: true, ssr: true } } as const;

/** How wet things are, 0 to 1: they are wet within a quarter of a minute of rain and dry in some minutes, slower the nearer they are to dry (a game value; real concrete takes an hour). */
export const wetter = (wet: number, rains: boolean, dt: number) => (rains ? wet + (1 - wet) * (1 - Math.exp(-dt / 6)) : Math.max(0, wet * Math.exp(-dt / 150) - dt / 900));
