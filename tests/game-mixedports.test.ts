// A charge with one number of arms in front and another behind: five arms drawn by hand before seven slots, say. Every length is drawn, burned and heated with its own port, and not with the smallest sector of them all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargeMesh, type Block } from '../src/game/chargemesh.ts';
import { PRINT, printSet, stlFile } from '../src/game/print.ts';
import { SANDBOX } from '../src/lib/game/contract.ts';
import { heatOf } from '../src/lib/game/heat.ts';
import { burnBackFor, chargeOf, fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { drawnCorners, frontOf, frontRadii, halfSector, partsAt, repeatsOf, type Port } from '../src/lib/grain.ts';
import { cellAt, sectorOf, stationAt, webAt } from '../src/lib/grain3d.ts';

const TAU = 2 * Math.PI, WHOLE = { from: 0, to: TAU }, CUT = { from: Math.PI / 2, to: TAU };
const star = (points: number, more = {}): Port => ({ kind: 'star', points, tipD: 130, valleyD: 60, ...more }), slots = (n: number): Port => ({ kind: 'slots', slots: n, coreD: 60, slotW: 12, slotD: 130 }), drawn = (arms: number, more: { round?: number; curve?: boolean } = { round: 1.6 }): Port => ({ kind: 'drawn', arms, pts: [[0, 60], [0.35, 25], [1, 45]], ...more });
const PAIRS: [string, Port, Port][] = [['5 arms, 7 slots', drawn(5), slots(7)], ['5 arms, 7 points', drawn(5), star(7)], ['7 slots, 5 arms', slots(7), drawn(5)], ['6 points, 8 slots', star(6), slots(8)], ['8 slots, 6 points', slots(8), star(6)], ['5 points, 7 points', star(5), star(7)], ['4 arms, 8 slots', drawn(4), slots(8)], ['7 wide points, 5 slots', star(7, { open: 0.3, fillet: 4 }), slots(5)], ['5 smooth arms, 7 slots', drawn(5, { curve: true }), slots(7)], ['3 points, 10 slots', star(3), slots(10)],
  ['6 points, 6 slots', star(6), slots(6)], ['5 arms, 5 slots', drawn(5), slots(5)], ['5 arms, a round bore', drawn(5), { kind: 'circular', d: 80 }]];
const of = (front: Port, rear: Port, draft: number): MotorDesign => ({ ...SANDBOX, port: front, rear: { port: rear, share: 0.4 }, ...(draft ? { draft } : {}) });

/** What the skin of a piece holds between two places along the axis, m³, from its triangles alone: the sum over the plane of the section, each triangle cut to that part. */
function between(b: Block, x0: number, x1: number): number {
  let vol = 0; for (const { pos, index } of [b.skin, b.fire]) for (let i = 0; i < index.length; i += 3) {
    let p = [0, 1, 2].map((k) => { const j = 3 * index[i + k]; return [pos[j], pos[j + 1], pos[j + 2]]; });
    for (const [at, way] of [[x0, 1], [x1, -1]] as const) { const out: number[][] = []; p.forEach((a, k) => { const c = p[(k + 1) % p.length], u = way * (a[0] - at), v = way * (c[0] - at); if (u >= 0) out.push(a); if (u >= 0 !== v >= 0) out.push(a.map((q, d) => q + ((c[d] - q) * u) / (u - v))); }); p = out; }
    // through the faces that look outward from the axis: ∫ r²/2 dθ dx, which leaves out the flat faces at the two ends
    for (let k = 1; k + 1 < p.length; k++) { const [a, c, e] = [p[0], p[k], p[k + 1]], ny = (c[2] - a[2]) * (e[0] - a[0]) - (c[0] - a[0]) * (e[2] - a[2]), nz = (c[0] - a[0]) * (e[1] - a[1]) - (c[1] - a[1]) * (e[0] - a[0]); vol += (((a[1] + c[1] + e[1]) / 3) * ny + ((a[2] + c[2] + e[2]) / 3) * nz) / 4; }
  } return vol;
}
test('the mesh of each length holds its own port: its area times its length, with and without a draught', () => {
  for (const [name, a, b] of PAIRS) for (const draft of [0, 4]) for (const arc of [WHOLE, CUT]) {
    const d = of(a, b, draft), m = chargeMesh(d, arc), c = m.charge, share = (arc.to - arc.from) / TAU; m.move(0); assert.equal(c.pieces.length, 1);
    for (const l of c.pieces[0].lengths) {
      const x0 = l.from + 0.01, x1 = l.to - 0.01, half = halfSector(l.port!), R = (l.od ?? c.od) / 2 - 0.15, hole = [[0, 1], [0.5, 4], [1, 1]].reduce((s, [t, w]) => s + (w / 6) * frontOf(partsAt(half, (draft * (x0 + (x1 - x0) * t)) / c.length), half.S, R).area, 0) * (x1 - x0); // the port alone, as the rules of its own shape have it
      if (share < 1 && Math.abs(((share * repeatsOf(l.port!)) % 1) - 0.5) > 1e-6 && (share * repeatsOf(l.port!)) % 1) continue; // a cut that goes through an arm beside its middle leaves no simple share of it
      const got = (Math.PI * R * R * (x1 - x0) * share - 1e9 * between(m.blocks[0], (x0 - c.length / 2) / 1000, (x1 - c.length / 2) / 1000)) / share; assert.ok(Math.abs(got / hole - 1) < 0.01, `${name}, draught ${draft}, ${l.port!.kind}: the port in the mesh has ${got.toFixed(0)} mm³, and by itself ${hole.toFixed(0)}`);
    }
  }
});
test('its corners stand at the angles of its own arms, in front and behind', () => {
  for (const [name, a, b] of PAIRS) {
    const p = chargeOf(of(a, b, 0)).pieces[0], { S, least } = sectorOf(p); for (const l of p.lengths) for (let i = 0; i < 40; i++) { const t = 0.01 + i * 0.157, r = frontRadii(l.port!, 0, [t, t + 2 * S, -t, 2 * S - t]); for (const v of r) assert.ok(Math.abs(v - r[0]) < 1e-6, `${name}: ${l.port!.kind} does not repeat itself`); } if (repeatsOf(a) === repeatsOf(b)) assert.equal(S, least, name);
    const m = chargeMesh(of(a, b, 0), WHOLE); m.move(0); const { pos } = m.blocks[0].fire, far = [a, b].map(() => 0), half = m.charge.length / 2; for (let j = 0; j < pos.length; j += 3) { const x = 1000 * pos[j] + half, r = 1000 * Math.hypot(pos[j + 1], pos[j + 2]), k = x < p.lengths[0].to - 1 ? 0 : x > 0.61 * m.charge.length ? 1 : -1, port = [a, b][k]; if (!port) continue; far[k] = Math.max(far[k], r); assert.ok(Math.abs(r - frontRadii(port, 0, [Math.atan2(pos[j + 2], pos[j + 1])])[0]) < 0.05, `${name}: ${r} mm`); }
    [a, b].forEach((q, k) => assert.ok(far[k] > Math.max(...frontRadii(q, 0, Array.from({ length: 5040 }, (_, i) => (TAU * i) / 5040))) - 0.05, `${name}: a point is cut off`));
  }
});
test('what is drawn is what the flame has reached, also where one port runs into the other', () => {
  for (const [name, a, b] of PAIRS) for (const y of [4, 15]) { const m = chargeMesh(of(a, b, 3), WHOLE), c = m.charge, p = c.pieces[0]; m.move(y); const { pos } = m.blocks[0].fire; let n = 0; for (let j = 0; j < pos.length; j += 3) { const u = 1000 * pos[j + 1], v = 1000 * pos[j + 2]; if (Math.hypot(u, v) > c.od / 2 - 0.3) continue; n++; const x = 1000 * pos[j] + c.length / 2, w = webAt(c, p, x, u, v); assert.ok(Math.abs(w - y) < 0.05, `${name}: at ${x.toFixed(1)} mm the flame is at ${w.toFixed(3)}, not ${y}`); } assert.ok(n > 1000, name); }
});
test('the model to print has the same ports', async () => {
  const d = of(drawn(5), slots(7), 0), s = printSet(d, { ...PRINT, cut: false }), q = s.parts.find((p) => p.key === 'charge')!.meshes[0], form = q.form!; assert.ok(form.kind === 'charge'); const l = form.lengths[0], port = l.port!, tips = new Set<number>(); let most = 0; for (let j = 0; j < q.v.length; j += 3) if (Math.abs(q.v[j] - (l.x[0] + l.x[1]) / 2) < (l.x[1] - l.x[0]) / 3) { const r = Math.hypot(q.v[j + 1], q.v[j + 2]); if (r < l.R - 0.01) most = Math.max(most, r); }
  for (let j = 0; j < q.v.length; j += 3) if (Math.abs(q.v[j] - (l.x[0] + l.x[1]) / 2) < (l.x[1] - l.x[0]) / 3) { const r = Math.hypot(q.v[j + 1], q.v[j + 2]), t = Math.atan2(q.v[j + 2], q.v[j + 1]); if (r < l.R - 0.01) assert.ok(Math.abs(r - frontRadii(port, 0, [t])[0]) < 0.08, `${r}`); if (Math.abs(r - most) < 0.01) tips.add(Math.round((t * 5) / TAU + 5) % 5); }
  assert.equal(tips.size, 5); assert.ok((await stlFile(s, PRINT)).length > 1000);
});

type Pt = [number, number];
/** The outline of a port all the way round, straight from its sizes: no half sector, and nothing of grain.ts but the points of a drawn line. Points at most `ds` mm apart. */
function outline(port: Port, ds = 0.2): Pt[] {
  const at = (r: number, a: number): Pt => [r * Math.cos(a), r * Math.sin(a)], N = repeatsOf(port), S = Math.PI / N; let half: Pt[] = [];
  if (port.kind === 'circular') return Array.from({ length: 4000 }, (_, i) => at(port.d / 2, (TAU * i) / 4000));
  if (port.kind === 'slots') { const w = port.slotW / 2, c = port.coreD / 2, L = port.slotD / 2, foot = Math.asin(w / c); half = [[L, 0], [L, w], ...Array.from({ length: 60 }, (_, i) => at(c, foot + ((S - foot) * i) / 59))]; }
  if (port.kind === 'star') {
    const T = port.tipD / 2, V = at(port.valleyD / 2, S), A = (port.open ?? 0) * S, f = port.fillet ?? 0; half = [[T, 0]];
    if (A) { const C = at(T - f, A), to = Math.atan2(V[1] - C[1], V[0] - C[0]), open = Math.acos(f / Math.hypot(V[0] - C[0], V[1] - C[1])), ends = [to - open, to + open].map((a): [number, Pt] => [a, [C[0] + f * Math.cos(a), C[1] + f * Math.sin(a)]]), [turn] = ends.find(([, q]) => { const side = (x: number, y: number) => (V[0] - q[0]) * (y - q[1]) - (V[1] - q[1]) * (x - q[0]); return side(0, 0) * side(...C) > 0; })!; // the flank that has the axis and the round on one side
      half = [...Array.from({ length: 80 }, (_, i) => at(T, (A * i) / 80)), ...Array.from({ length: 81 }, (_, i): Pt => { const a = A + ((turn - A) * i) / 80; return [C[0] + f * Math.cos(a), C[1] + f * Math.sin(a)]; })]; }
    half.push(V);
  }
  if (port.kind === 'drawn') half = drawnCorners(port);
  const turn = ([x, y]: Pt, a: number): Pt => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; let all: Pt[] = []; for (let k = 0; k < N; k++) { all.push(...half.map((q) => turn(q, 2 * S * k)), ...half.slice(1, -1).reverse().map(([x, y]) => turn([x, -y], 2 * S * (k + 1)))); if (half.at(-1)![1] === 0) all.pop(); }
  all = all.filter((q, i) => Math.hypot(q[0] - all[(i + 1) % all.length][0], q[1] - all[(i + 1) % all.length][1]) > 1e-9);
  if (port.kind === 'drawn' && !port.curve && port.round) all = all.flatMap((p, i) => { // each corner that reaches outward gets its round
    const a = all.at(i - 1)!, b = all[(i + 1) % all.length], u = Math.atan2(p[1] - a[1], p[0] - a[0]), v = Math.atan2(b[1] - p[1], b[0] - p[0]), bend = Math.atan2(Math.sin(v - u), Math.cos(v - u)), f = port.round!; if (bend <= 0) return [p];
    const t = f * Math.tan(bend / 2), C = [p[0] - t * Math.cos(u) - f * Math.sin(u), p[1] - t * Math.sin(u) + f * Math.cos(u)]; return Array.from({ length: 41 }, (_, j): Pt => { const g = u - Math.PI / 2 + (bend * j) / 40; return [C[0] + f * Math.cos(g), C[1] + f * Math.sin(g)]; });
  });
  return all.flatMap((p, i) => { const q = all[(i + 1) % all.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / ds)); return Array.from({ length: n }, (_, j): Pt => [p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n]); });
}
const RAYS = 2880, lines = new Map<string, Pt[]>(), fronts = new Map<string, Float64Array>();
/** How far the flame of one port is from the axis on each ray after a web: a disc round every point of its outline, and the outermost counts. */
function moved(port: Port, web: number): Float64Array {
  const id = JSON.stringify(port), key = `${id}|${web.toFixed(6)}`, had = fronts.get(key); if (had) return had; let line = lines.get(id); if (!line) lines.set(id, (line = outline(port))); const out = new Float64Array(RAYS), by = TAU / RAYS;
  for (const [x, y] of line) { const l = Math.hypot(x, y), a = Math.atan2(y, x), w = web < l ? Math.asin(web / l) : Math.PI; for (let i = Math.ceil((a - w) / by); i <= (a + w) / by; i++) { const c = Math.cos(i * by - a), r = l * c + Math.sqrt(Math.max(0, web * web - l * l * (1 - c * c))), k = ((i % RAYS) + RAYS) % RAYS; if (r > out[k]) out[k] = r; } }
  fronts.set(key, out); return out;
}
/** Area and burning perimeter of the outermost of some fronts inside the case. */
const within = (each: Float64Array[], R: number) => { const r = Array.from({ length: RAYS }, (_, i) => Math.min(R, Math.max(...each.map((e) => e[i])))), by = TAU / RAYS; let area = 0, perimeter = 0; r.forEach((a, i) => { const b = r[(i + 1) % RAYS]; area += (a * b * Math.sin(by)) / 2; if (a < R || b < R) perimeter += Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(by)); }); return { area, perimeter }; };
const shoelace = (q: Pt[]) => q.reduce((s, [x, y], i) => { const [u, v] = q[(i + 1) % q.length]; return { area: s.area + (x * v - y * u) / 2, perimeter: s.perimeter + Math.hypot(u - x, v - y) }; }, { area: 0, perimeter: 0 });
/** The two ends of such a charge, each with its port. The insulation divides it once more, which the port does not show. */
const partsOf = (c: { length: number }, a: Port, b: Port) => [{ from: 0, to: 0.6 * c.length, port: a }, { from: 0.6 * c.length, to: c.length, port: b }];

test('the burn-back has the area and the perimeter of each port: against its outline alone, moved out point by point', () => {
  let area = 0, line = 0, n = 0; for (const [name, a, b] of PAIRS) for (const draft of [0, 4]) {
    const c = chargeOf(of(a, b, draft)), p = c.pieces[0], [front, rear] = partsOf(c, a, b), join = front.to, R = c.od / 2, cut = (x: number) => (draft * x) / c.length;
    const held = (x: number, y: number, is: { area: number; perimeter: number }) => { const q = stationAt(c, p, x, y), u = Math.abs(q.area / is.area - 1), v = Math.abs(q.perimeter - is.perimeter) / is.perimeter; area = Math.max(area, u); line = Math.max(line, v); n++; assert.ok(u < 5e-4 && v < 0.006, `${name}, draught ${draft}, ${x.toFixed(0)} mm, web ${y}: ${q.area.toFixed(1)} mm² and ${q.perimeter.toFixed(1)} mm, the outline says ${is.area.toFixed(1)} and ${is.perimeter.toFixed(1)}`); };
    if (!draft) for (const l of [front, rear]) held((l.from + l.to) / 2, 0, shoelace(outline(l.port))); // as cast
    for (const y of [4, 11, 22]) { for (const l of [front, rear]) { const x = (l.from + l.to) / 2; held(x, y, within([moved(l.port, y + cut(x))], R)); } // where the other port is out of reach
      for (const dz of [-0.6 * y, 0.35 * y]) { const x = join + dz, e = Math.sqrt(y * y - dz * dz), own = y + cut(x), far = e + cut(join); held(x, y, within([moved(front.port, dz < 0 ? own : far), moved(rear.port, dz > 0 ? own : far)], R)); } } // where the flame of both has come
  } assert.ok(n > 330 && area < 2e-4 && line < 0.004, `${n} places, ${area}, ${line}`);
});
test('the propellant is that of the two lengths, and all of it burns', () => {
  let worst = 0, most = 0;   for (const [name, a, b] of PAIRS) for (const draft of [0, 4]) {
    const d = of(a, b, draft), c = chargeOf(d), bb = burnBackFor(d, 160, 60), hole = (port: Port, x: number) => (draft ? within([moved(port, Math.max(1e-3, (draft * x) / c.length))], c.od / 2) : shoelace(outline(port))).area; // the draught is a web that is already gone
    let sum = 0; for (const l of partsOf(c, a, b)) { const L = l.to - l.from, m = (l.from + l.to) / 2, h = (0.7745966692 * L) / 2; sum += L * ((Math.PI * c.od ** 2) / 4 - (draft ? (5 * hole(l.port, m - h) + 8 * hole(l.port, m) + 5 * hole(l.port, m + h)) / 18 : hole(l.port, m))); }
    worst = Math.max(worst, Math.abs(bb.propVolume / sum - 1)); most = Math.max(most, ...bb.cells!.map((q) => Math.abs(q.cast - 1))); assert.ok(Math.abs(bb.propVolume / sum - 1) < 1e-3, `${name}, draught ${draft}: ${bb.propVolume} against ${sum}`); for (const q of bb.cells!) assert.ok(Math.abs(q.cast - 1) < 0.015, `${name}: the burning area of a length adds up to ${1 / q.cast} of what is in it`);
  } assert.ok(worst < 2e-4 && most < 0.006, `${worst}, ${most}`);
});
test('a length that the other port does not reach burns as in a charge of its own', () => {
  for (const [name, a, b] of PAIRS) for (const draft of [0, 4]) { const c = chargeOf(of(a, b, draft)), alone = [a, b].map((q) => chargeOf(of(q, q, draft))), L = c.length, join = 0.6 * L; for (const y of [0, 3, 14, 30]) for (const [k, u, v] of [[0, 0, join - 31], [1, join + 31, L]] as const) { const q = cellAt(c, u, v, y), w = cellAt(alone[k], u, v, y); for (const key of ['V', 'B', 'wet'] as const) assert.ok(Math.abs(q[key] - w[key]) <= 1e-9 * w.V, `${name}: ${key} ${q[key]} against ${w[key]}`); } }
});
test('the same port written with half its arms, or a quarter, changes nothing: six points as three arms with three points each', () => {
  const twice = (n: number, arms: number): Port => ({ kind: 'drawn', arms, pts: Array.from({ length: n / arms + 1 }, (_, i): [number, number] => [(i * arms) / n, i % 2 ? 30 : 65]) });
  for (const [n, arms, rear] of [[6, 3, slots(6)], [8, 2, slots(8)], [6, 2, star(6, { tipD: 110 })]] as [number, number, Port][]) for (const draft of [0, 3]) {
    const x = of(star(n), rear, draft), y = of(twice(n, arms), rear, draft), [p, q] = [x, y].map((d) => burnBackFor(d)); assert.notEqual(sectorOf(chargeOf(y).pieces[0]).least, sectorOf(chargeOf(y).pieces[0]).S); assert.ok(Math.abs(p.propVolume / q.propVolume - 1) < 1e-9 && Math.abs(p.web - q.web) < 1e-3 && Math.abs(p.burnout - q.burnout) < 1e-3, `${n}: ${p.web} ${q.web} ${p.burnout} ${q.burnout}`);
    const [f, g] = [fire(x, { tempC: 20, holds: true }, p), fire(y, { tempC: 20, holds: true }, q)], top = (r: typeof f) => Math.max(...r.frames.map((m) => m.p)); assert.ok(Math.abs(top(f) / top(g) - 1) < 1e-4 && Math.abs(f.impulse / g.impulse - 1) < 1e-4 && Math.abs(f.burnTime / g.burnTime - 1) < 1e-3, `${top(f)} ${top(g)}, ${f.impulse} ${g.impulse}, ${f.burnTime} ${g.burnTime}`);
  }
});
test('the case gets hot at the points of the port that is in front of it: five lines at the front, seven at the nozzle end', () => {
  const d = of(drawn(5), slots(7), 0), f = fire(d, { tempC: 20, holds: true }), h = heatOf(d, f, []), L = d.grainLength, t = h.end + 10; for (const [x, n] of [[-0.3 * L, 5], [0.35 * L, 7]] as const) { const T = Array.from({ length: 96 }, (_, i) => h.outside(t, x, (TAU * i) / 96)), wave = (k: number) => { let c = 0, s = 0; T.forEach((v, i) => { c += v * Math.cos((TAU * k * i) / 96); s += v * Math.sin((TAU * k * i) / 96); }); return [Math.hypot(c, s), c]; }, all = Array.from({ length: 13 }, (_, k) => wave(k)); assert.ok(all[n][1] > 0 && all.every(([v], k) => !k || k === n || v < 0.5 * all[n][0]), `at ${x.toFixed(0)} mm: ${all.map((q) => q[0].toFixed(0))}`); }
});
