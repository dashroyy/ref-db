// The key ring of a logo (src/lib/game/keyring.ts): closed solids from a map of labels, the sizes in millimetres, the check for thin lines and narrow gaps, and the files. This file runs in Node:
// maps of our own are drawn from paths, and real logos are painted without a canvas (game-keyring-paint.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { LUGS, OUTLINES, RING, SIZES, adviceOf, fewer, fileOf, howTo, keyRing, ringMf, ringStl, thinOf, weigh, type Art, type KeyRing, type Wish } from '../src/lib/game/keyring.ts';
import { FACES, PANEL, PAPER, readMark, type Mark } from '../src/lib/game/mark.ts';
import { STYLES, ideaFor, ideasFor, type StyleKey } from '../src/lib/game/styles.ts';
import { crc32 } from '../src/lib/game/threemf.ts';
import { artOf, drawn, lettersPath, loadFonts } from './game-keyring-paint.ts';

const keys = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[], dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, WISH: Wish = { size: 50, outline: 'follow', lug: 'top', plate: '#ebe9e1' };
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`, bar = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`, box = (m: { v: number[] }) => { const b = [[1e9, -1e9], [1e9, -1e9], [1e9, -1e9]]; for (let i = 0; i < m.v.length; i++) { b[i % 3][0] = Math.min(b[i % 3][0], m.v[i]); b[i % 3][1] = Math.max(b[i % 3][1], m.v[i]); } return b; };
/** A bar of a width, turned about its middle. */
const slanted = (x: number, y: number, long: number, wide: number, deg: number) => { const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180), at = (u: number, v: number) => `${(x + u * c - v * s).toFixed(3)} ${(y + u * s + v * c).toFixed(3)}`; return `M${at(-long / 2, -wide / 2)}L${at(long / 2, -wide / 2)}L${at(long / 2, wide / 2)}L${at(-long / 2, wide / 2)}z`; };
/** Every solid closed, with its faces outward, and nothing in it that is no number; the plate and the colours together fill the one solid, no more and no less. */
function sound(k: KeyRing | null, say: string): KeyRing {
  assert.ok(k, `${say}: no key ring`); assert.ok(k.sound, `${say}: a solid is not closed`); let sum = 0; assert.equal(k.bodies[0].name, 'Plate');
  for (const b of [...k.bodies, ...(k.one ? [{ ...k.one, name: 'all of it', from: 0, to: k.size[2] }] : [])]) {
    const q = weigh(b), z = box(b)[2]; assert.equal(q.open, 0, `${say}: ${b.name} is open`); assert.ok(q.volume > 0, `${say}: ${b.name} has its faces inward`); assert.ok(b.v.every(Number.isFinite) && b.t.length % 3 === 0, say); assert.equal(new Set(b.t).size, b.v.length / 3, `${say}: ${b.name} has a corner that no triangle uses`);
    assert.ok(Math.abs(z[0] - b.from) < 1e-9 && Math.abs(z[1] - b.to) < 1e-9, `${say}: ${b.name} from ${z[0]} to ${z[1]}`); if (b.name !== 'all of it') sum += q.volume;
  }
  if (k.one) assert.ok(Math.abs(sum - weigh(k.one).volume) < 1e-6 * sum, `${say}: ${sum} and ${weigh(k.one).volume}`); assert.ok(k.triangles <= 150_000, `${say}: ${k.triangles} triangles`); return k;
}
/** Maps of our own, about 0.07 mm to a square at 50 mm: letters with holes; islands in three colours; thin lines; a ring. */
async function maps(): Promise<Record<string, Art>> {
  await loadFonts(); return {
    letters: drawn(640, 240, [{ d: lettersPath('BOARD 8', FACES.heavy, 170, 12, 190), v: 1 }, { d: lettersPath('e&g', FACES.slab, 60, 470, 60), v: 2 }]),
    islands: drawn(560, 300, [{ d: circle(150, 150, 140), v: 1 }, { d: circle(150, 150, 100), v: 2 }, { d: circle(150, 150, 55), v: 1 }, { d: circle(150, 150, 20), v: 3 }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ d: circle(340 + 40 * (i % 3), 110 + 80 * Math.floor(i / 3), 9 + 3 * i), v: 1 + (i % 3) })), { d: bar(470, 60, 80, 180), v: 3 }, { d: bar(490, 80, 40, 60), v: 0 }, { d: bar(500, 170, 20, 30), v: 2 }]),
    lines: drawn(600, 260, [{ d: bar(10, 10, 580, 240), v: 1 }, { d: bar(30, 30, 540, 200), v: 0 }, ...[3, 5, 8, 12, 16].map((w, i) => ({ d: bar(60, 50 + 34 * i, 300, w), v: 2 })), { d: slanted(470, 130, 150, 6, 35), v: 3 }, { d: slanted(470, 130, 150, 9, -50), v: 2 }, { d: 'M390 60L560 75', v: 3, wide: 4 }]),
    ring: drawn(400, 400, [{ d: circle(200, 200, 190), v: 1 }, { d: circle(200, 200, 150), v: 0 }]),
  };
}

test('every solid is closed and printable: letters with holes, islands, thin lines, a ring, three colours', async () => {
  const all = await maps(); let n = 0; for (const [name, art] of Object.entries(all)) for (const [i, outline] of keys(OUTLINES).entries()) for (const [j, lug] of keys(LUGS).entries()) {
    if ((name === 'lines' || name === 'ring') && i !== j) continue; // these two with three of the nine ways
    const o: Wish = { ...WISH, outline, lug, flush: n % 2 === 1, thicken: n % 3 === 2 }, say = `${name}, ${outline}, ${lug}${o.flush ? ', flush' : ''}${o.thicken ? ', thicker' : ''}`, k = sound(keyRing(art, o), say); n++;
    assert.equal(k.bodies.length, 1 + art.colours.filter((_, i) => art.px.includes(i + 1)).length, say); assert.equal(!k.one, !!o.flush, say); assert.ok(k.check.line > 0 && k.check.gap > 0, say);
    if (o.flush) assert.ok(k.bodies.slice(1).every((b) => b.from === RING.thick - RING.step && b.to === RING.thick && b.swap === undefined), say); else k.bodies.slice(1).forEach((b, i) => assert.ok(b.from === RING.thick && Math.abs(b.to - RING.thick - RING.step * (i + 1)) < 1e-9 && Math.abs(b.swap! - RING.thick - RING.step * i) < 1e-9, say));
  }
  // the same map: level with the plate, all of it is as much as the plate alone where the logo is raised
  for (const art of Object.values(all)) { const up = keyRing(art, WISH)!, level = keyRing(art, { ...WISH, flush: true })!, sum = level.bodies.reduce((s, b) => s + weigh(b).volume, 0); assert.ok(Math.abs(sum - weigh(up.bodies[0]).volume) < 1e-6 * sum); }
  const twice = [keyRing(all.islands, WISH)!, keyRing(all.islands, WISH)!]; assert.deepEqual(twice[0].one, twice[1].one, 'the same map gives the same solid'); assert.equal(keyRing({ w: 9, h: 9, px: new Uint8Array(81), colours: ['#000000'] }, WISH), null, 'an empty picture gives nothing');
});

test('the sizes are in millimetres: the longest side with the lug, a plate of 3 mm, a hole of 4.5 mm with 2 mm of wall, a margin round the logo', async () => {
  const all = await maps(); for (const size of SIZES) for (const outline of keys(OUTLINES)) for (const lug of keys(LUGS)) {
    const art = size % 20 ? all.islands : all.letters, k = sound(keyRing(art, { ...WISH, size, outline, lug }), `${size} ${outline} ${lug}`), say = `${size} mm, ${outline}, ${lug}`, b = box(k.one!), plate = k.bodies[0], [bx, by] = box(plate);
    assert.ok(Math.abs(Math.max(b[0][1] - b[0][0], b[1][1] - b[1][0]) - size) < 0.12, `${say}: ${b[0][1] - b[0][0]} by ${b[1][1] - b[1][0]}`); assert.ok(Math.abs(b[0][0]) < 0.06 && Math.abs(b[1][0]) < 0.06 && b[2][0] === 0, `${say}: it stands in the corner, on the bed`);
    assert.ok(Math.abs(k.size[0] - (b[0][1] - b[0][0])) < 0.12 && Math.abs(k.size[1] - (b[1][1] - b[1][0])) < 0.12 && k.size[2] === b[2][1], say); assert.ok(Math.abs(k.size[2] - RING.thick - RING.step * (k.bodies.length - 1)) < 1e-9 && box(plate)[2][1] === RING.thick, say);
    // round the middle of the hole: nothing nearer than its edge, its edge all at one distance, and then 2 mm of plate at least before the next edge
    const near: number[] = [], far: number[] = []; for (let i = 0; i < plate.v.length; i += 3) if (plate.v[i + 2] === 0) { const d = Math.hypot(plate.v[i] - k.hole.x, plate.v[i + 1] - k.hole.y); (d < 3.2 ? near : far).push(d); }
    assert.ok(near.length > 12 && Math.min(...near) > RING.hole / 2 - 0.08 && Math.max(...near) < RING.hole / 2 + 0.08, `${say}: the hole from ${Math.min(...near)} to ${Math.max(...near)}`); assert.ok(Math.abs(k.hole.d - RING.hole) < 0.03 && Math.min(...far) > RING.hole / 2 + RING.wall - 0.1, `${say}: a wall of ${Math.min(...far) - RING.hole / 2}`);
    for (const ink of k.bodies.slice(1)) { const [ix, iy] = box(ink); assert.ok(ix[0] - bx[0] > RING.margin - 0.15 && bx[1] - ix[1] > RING.margin - 0.15 && iy[0] - by[0] > RING.margin - 0.15 && by[1] - iy[1] > RING.margin - 0.15, `${say}: the margin`); }
  }
});

test('the thinnest line and the narrowest gap are measured: shapes of a known width', () => {
  const mm = 0.05, W = 420, H = 300, on = (...all: { d: string; v: number; wide?: number }[]) => { const a = drawn(W, H, [{ d: bar(8, 8, W - 16, H - 16), v: 1 }, ...all]); return thinOf(a.px, W, H, mm); }, about = (v: number, want: number, say: string, by = 0.07) => assert.ok(Math.abs(v - want) <= by, `${say}: ${v}, not ${want}`), block = { d: bar(40, 40, 150, 200), v: 2 };
  assert.deepEqual(on(block), { line: Infinity, gap: Infinity }, 'a block: its corners are no lines'); for (const w of [4, 6, 10, 15, 22]) { const t = on({ d: bar(60, 100, 300, w), v: 2 }); about(t.line, w * mm, `a bar of ${w} squares`, 0.051); assert.equal(t.gap, Infinity); }
  for (const deg of [20, 35, 45, 70]) about(on({ d: slanted(210, 150, 240, 12, deg), v: 2 }).line, 0.6, `a bar at ${deg}°`, 0.09); about(on({ d: circle(210, 150, 80), v: 2 }, { d: circle(210, 150, 70), v: 1 }).line, 0.5, 'a ring'); about(on({ d: circle(210, 150, 6), v: 2 }).line, 0.6, 'a dot', 0.1);
  about(on(block, { d: bar(190, 130, 180, 9), v: 2 }).line, 0.45, 'a line on a block'); const two = on(block, { d: bar(198, 40, 150, 200), v: 2 }); about(two.gap, 0.4, 'a gap between two blocks'); assert.equal(two.line, Infinity);
  const star = `M210 30${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `L${(210 + (i % 2 ? 48 : 125) * Math.sin((i * Math.PI) / 5)).toFixed(2)} ${(155 - (i % 2 ? 48 : 125) * Math.cos((i * Math.PI) / 5)).toFixed(2)}`).join('')}z`; assert.deepEqual(on({ d: star, v: 2 }), { line: Infinity, gap: Infinity }, 'a star: its points are no lines');
  const o = on({ d: circle(210, 150, 60), v: 2 }, { d: circle(210, 150, 5), v: 1 }); about(o.gap, 0.5, 'the eye of a letter', 0.1); assert.equal(o.line, Infinity); about(on({ d: bar(60, 100, 300, 10), v: 2 }, { d: bar(60, 110, 300, 12), v: 3 }).line, 0.5, 'a thin colour beside another one');
  assert.equal(on({ d: bar(60, 100, 300, 2), v: 2 }).line, Infinity, 'a hair is dust, and not a line'); about(on({ d: bar(60, 100, 300, 2), v: 2 }, { d: bar(60, 150, 300, 14), v: 2 }).line, 0.7, 'the line beside the hair');
});

test('what is too thin is said in plain words, with the size that mends it, and thin lines grow without closing a gap', async () => {
  // a block and a line: 0.5 mm at 50 mm, which 80 mm brings to 0.8 mm
  const art = drawn(700, 300, [{ d: bar(20, 20, 300, 260), v: 1 }, { d: bar(320, 140, 360, 8), v: 1 }]), k = sound(keyRing(art, WISH), 'a thin line'), a = adviceOf(k, WISH); assert.ok(Math.abs(k.check.line - 8 * k.mm) < 0.03 && k.check.line > 0.45 && k.check.line < 0.6 && k.check.gap === Infinity, `${k.check.line}`);
  assert.equal(a.say, `The thinnest line is 0.5 mm: a 0.4 mm nozzle needs 0.8 mm. Choose 80 mm, or thicken the lines.`); assert.ok(!a.ok && a.offer && !k.grown && !k.lost); const large = keyRing(art, { ...WISH, size: 80 })!; assert.ok(adviceOf(large, { ...WISH, size: 80 }).ok, `${large.check.line}`); assert.match(adviceOf(large, { ...WISH, size: 80 }).say, /^It prints well with a 0\.4 mm nozzle/);
  const thick = sound(keyRing(art, { ...WISH, thicken: true }), 'thicker'), t = adviceOf(thick, { ...WISH, thicken: true }); assert.ok(thick.grown && t.ok && !t.offer && thick.check.line >= RING.line - thick.mm / 2 && thick.check.line < RING.line + 0.2, `${thick.check.line}`); assert.equal(t.say, 'Thin lines have grown to 0.8 mm.'); assert.ok(weigh(thick.one!).volume > weigh(k.one!).volume);
  // a hair of less than 0.1 mm goes, and is said to; thicker lines keep it
  const hair = drawn(700, 300, [{ d: bar(20, 20, 300, 260), v: 1 }, { d: bar(360, 150, 300, 1), v: 1 }]), lost = sound(keyRing(hair, WISH), 'a hair'); assert.ok(lost.lost && lost.check.line === Infinity); assert.match(adviceOf(lost, WISH).say, /What is finer than 0\.2 mm is left out: thicker lines keep it\.$/); assert.ok(adviceOf(lost, WISH).offer);
  const kept = sound(keyRing(hair, { ...WISH, thicken: true }), 'a hair, thicker'); assert.ok(kept.grown && !kept.lost && kept.check.line >= RING.line - kept.mm / 2, `${kept.check.line}`); assert.ok(box(kept.bodies[1])[0][1] - box(lost.bodies[1])[0][1] > 15, 'the hair is there again');
  // two thin lines with a gap of 0.6 mm between them: they grow away from each other, and the gap stays
  const pair = drawn(700, 300, [{ d: bar(20, 20, 200, 260), v: 1 }, { d: bar(260, 120, 400, 6), v: 1 }, { d: bar(260, 135, 400, 6), v: 1 }]), was = keyRing(pair, WISH)!, now = sound(keyRing(pair, { ...WISH, thicken: true }), 'two lines'); assert.ok(was.check.gap > 0.5 && was.check.gap < 0.75 && was.check.line < 0.5, `${was.check.gap} ${was.check.line}`);
  assert.ok(now.grown && now.check.gap >= RING.gap - now.mm && now.check.line > was.check.line + 0.15, `${now.check.gap} ${now.check.line}`); assert.match(adviceOf(was, WISH).say, /thinnest line is 0\.\d mm/);
  // a gap that is too narrow: only a larger size helps, and thicker lines are not offered for it
  const slot = drawn(700, 300, [{ d: bar(20, 20, 300, 260), v: 1 }, { d: bar(326, 20, 300, 260), v: 1 }]), s = keyRing(slot, WISH)!, said = adviceOf(s, WISH); assert.ok(!said.ok && !said.offer && s.check.line === Infinity); assert.match(said.say, /^The narrowest gap is 0\.[34] mm: under 0\.5 mm it closes up in print\. Choose (60|80) mm\.$/);
  for (const text of [a.say, t.say, said.say, ...howTo(k), ...howTo(keyRing(art, { ...WISH, flush: true })!)]) assert.ok(!/undefined|NaN|Infinity|\d-\d/.test(text) && /[.]$/.test(text) && text.length < 190, text);
});

test('the files: an STL of one solid with every triangle, a 3MF with a body for each colour, and a name that says what and how long', async () => {
  const all = await maps(), k = keyRing(all.islands, WISH)!, s = await ringStl(k, 'Skerrow & Sons key ring'), v = new DataView(s.bytes.buffer, s.bytes.byteOffset, s.bytes.length), n = v.getUint32(80, true); assert.ok(!s.zipped); assert.equal(n, k.one!.t.length / 3); assert.equal(s.bytes.length, 84 + 50 * n);
  const head = new TextDecoder().decode(s.bytes.subarray(0, 80)); assert.match(head, /^Key ring, 50 mm long, in millimetres\. Rocket Engineer Simulator\. +$/); assert.ok(!/^solid/i.test(head));
  // read back in, it is the solid: as large, and every face with its normal outward
  const lim = [[1e9, -1e9], [1e9, -1e9], [1e9, -1e9]]; let volume = 0; for (let i = 0, o = 84; i < n; i++, o += 50) { const f = (j: number) => v.getFloat32(o + 4 * j, true), [ax, ay, az, bx, by, bz, cx, cy, cz] = [3, 4, 5, 6, 7, 8, 9, 10, 11].map(f); for (let j = 3; j < 12; j++) { lim[j % 3][0] = Math.min(lim[j % 3][0], f(j)); lim[j % 3][1] = Math.max(lim[j % 3][1], f(j)); }
    volume += (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6; const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); assert.ok(f(0) * nx + f(1) * ny + f(2) * nz >= 0 && Math.abs(Math.hypot(f(0), f(1), f(2)) - 1) < 1e-3 && v.getUint16(o + 48, true) === 0); }
  assert.ok(Math.abs(lim[0][1] - lim[0][0] - k.size[0]) < 0.1 && Math.abs(lim[1][1] - lim[1][0] - k.size[1]) < 0.1 && Math.abs(lim[2][1] - k.size[2]) < 1e-5 && lim[2][0] === 0, `${lim}`); assert.ok(Math.abs(volume - weigh(k.one!).volume) < 1e-3 * volume);
  const unzip = (b: Uint8Array) => { const d = new DataView(b.buffer, b.byteOffset, b.length), end = b.length - 22, files: Record<string, Uint8Array> = {}; assert.equal(d.getUint32(end, true), 0x06054b50); let at = d.getUint32(end + 16, true); for (let i = 0; i < d.getUint16(end + 10, true); i++) { const how = d.getUint16(at + 10, true), size = d.getUint32(at + 20, true), m = d.getUint16(at + 28, true), from = d.getUint32(at + 42, true), name = new TextDecoder().decode(b.subarray(at + 46, at + 46 + m)), data = b.subarray(from + 30 + m, from + 30 + m + size), raw = how ? inflateRawSync(data) : data; assert.equal(crc32(raw), d.getUint32(at + 16, true)); files[name] = raw; at += 46 + m; } return files; };
  const b = await ringMf(k, 'Skerrow & Sons key ring'), files = unzip(b), x = new TextDecoder().decode(files['3D/3dmodel.model']); assert.deepEqual(Object.keys(files), ['[Content_Types].xml', '_rels/.rels', '3D/3dmodel.model']); assert.match(x, /unit="millimeter"/); assert.ok(x.includes('Skerrow &amp; Sons key ring') && x.includes('Rocket Engineer Simulator') && x.includes('Lay it flat'));
  assert.deepEqual([...x.matchAll(/<object id="\d+" type="model" name="([^"]+)"/g)].map((q) => q[1]), ['Plate', 'First colour', 'Second colour', 'Third colour']); assert.deepEqual([...x.matchAll(/<base name="([^"]+)" displaycolor="([^"]+)"/g)].map((q) => `${q[1]} ${q[2]}`), ['Plate #EBE9E1', 'First colour #1C2D63', 'Second colour #F3F1EA', 'Third colour #B4251C']);
  assert.equal((x.match(/<item /g) ?? []).length, 4); assert.equal((x.match(/<triangle /g) ?? []).length, k.bodies.reduce((q, m) => q + m.t.length / 3, 0)); assert.equal((x.match(/<vertex /g) ?? []).length, k.bodies.reduce((q, m) => q + m.v.length / 3, 0)); assert.ok(!/NaN|undefined|Infinity|e-\d/.test(x)); assert.deepEqual(Buffer.from(await ringMf(k, 'Skerrow & Sons key ring')), Buffer.from(b));
  // level with the plate one solid would be a blank plate: there the STL is a file for each colour, in one archive
  const level = keyRing(all.islands, { ...WISH, flush: true })!, z = await ringStl(level, 'A key ring'), parts = unzip(z.bytes); assert.ok(z.zipped); assert.deepEqual(Object.keys(parts), ['read-me.txt', '1-plate.stl', '2-first-colour.stl', '3-second-colour.stl', '4-third-colour.stl']);
  level.bodies.forEach((m, i) => { const f = parts[Object.keys(parts)[i + 1]]; assert.equal(new DataView(f.buffer, f.byteOffset, f.length).getUint32(80, true), m.t.length / 3); assert.equal(f.length, 84 + 50 * (m.t.length / 3)); }); assert.match(new TextDecoder().decode(parts['read-me.txt']), /2-first-colour\.stl {2}First colour, #1c2d63/);
  assert.equal(fileOf('Skerrow & Sons, Motors', 50, '.3mf'), 'skerrow-sons-motors-key-ring-50mm.3mf'); assert.equal(fileOf('Луна', 80, '.stl'), 'луна-key-ring-80mm.stl'); assert.equal(fileOf('!!', 40, '-stl.zip'), 'company-key-ring-40mm-stl.zip');
  const how = howTo(k); assert.equal(how[1], 'Lay it flat on the bed, with the logo up. It needs no supports.'); assert.equal(how[3], 'With one nozzle, pause and change the plastic at 3.0 mm for the first colour, at 3.6 mm for the second colour and at 4.2 mm for the third colour.'); assert.match(how[0], /^It is \d+ × \d+ mm and 4\.8 mm high, with a hole of 4\.5 mm for the ring\.$/); assert.match(howTo(level)[3], /changes colours by itself/);
});

test('a logo of many colours keeps the four that differ most, and none that is not seen', () => {
  const px = new Uint8Array(100); [1, 2, 3, 5, 6].forEach((v, i) => px.fill(v, 10 * i, 10 * i + 10)); const art: Art = { w: 10, h: 10, px, colours: ['#b4251c', '#f3f1ea', '#97241d', '#00ff00', '#74221e', '#1c2d63'] }, few = fewer(art, 4);
  assert.deepEqual(few.colours, ['#b4251c', '#f3f1ea', '#74221e', '#1c2d63'], 'the colour that is not seen goes, and the two reds that are most alike become one'); assert.deepEqual([...new Set(few.px)].sort(), [0, 1, 2, 3, 4]); assert.equal(few.px[25], 1, 'the darker red is now the first red'); assert.equal(few.px[35], 3); assert.equal(few.px[45], 4);
  assert.deepEqual(fewer(art, 9).colours.length, 5); assert.deepEqual(fewer(art, 1).colours, ['#b4251c']); assert.ok(fewer(art, 1).px.every((v, i) => v === (i < 50 ? 1 : 0)));
});

test('every logo gives a key ring: thirty at random, each style, and the logos from before there was a choice', async () => {
  await loadFonts(); const roll = dice(2027), old: Mark[] = [{ text: 'SP', shape: 'shield', hue: 22 }, { text: 'W', shape: 'plate', hue: 205 }, { text: 'RM', shape: 'disc', hue: 140, art: 'rocket', fill: 'solid', two: 50 }, { text: 'TK', shape: 'hex', hue: 228, fill: 'halves', two: 363, face: 'stencil', caps: true }, { text: 'AB', shape: 'bare', hue: 4, art: 'flame', fill: 'ring', face: 'script', wear: 'band' }, { text: 'QZ', shape: 'gear', hue: 315, fill: 'quarters', two: 44, face: 'roman', caps: true, wear: 'none' }].map(readMark);
  const all: { name: string; mark: Mark }[] = [...Array.from({ length: 30 }, () => ideaFor(roll)), ...keys(STYLES).map((style: StyleKey) => ({ name: 'Brackendale Rocket Works', mark: ideasFor('Brackendale Rocket Works', 1, roll, { style })[0] })), ...old.map((mark, i) => ({ name: ['Skerrow Propulsion', 'Wexmoor'][i % 2], mark }))]; let most = 0;
  all.forEach(({ name, mark }, i) => {
    const size = SIZES[i % 4], ground = i % 5 === 4 ? PANEL : PAPER, o: Wish = { size, outline: keys(OUTLINES)[i % 3], lug: keys(LUGS)[Math.floor(i / 3) % 3], plate: ground, flush: i % 4 === 3, thicken: i % 2 === 1 }, say = `${i}: ${name} ${JSON.stringify(mark)} ${JSON.stringify(o)}`, art = fewer(artOf(name, mark, ground, i % 10 ? 9 * size : 17 * size));
    assert.ok(art.colours.length >= 1 && art.colours.length <= 4, say); const k = sound(keyRing(art, o), say), b = box(k.bodies[0]); most = Math.max(most, k.triangles); assert.ok(Math.abs(Math.max(b[0][1] - b[0][0], b[1][1] - b[1][0]) - size) < 0.2, say); assert.equal(k.bodies.length, art.colours.length + 1, say); assert.ok(adviceOf(k, o).say.length > 20, say);
  }); assert.ok(most > 5000 && most <= 150_000, `the most triangles: ${most}`);
});
