// The printable model: every part closed, none in another, each able to slide to its place, and a file that a 3MF reader takes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { ABOUT, MOST, PRINT, blocked, printFile, printSet, room, simple, solidsFor, spans, type PrintSet } from '../src/game/print.ts';
import { crc32, modelXml } from '../src/lib/game/threemf.ts';
import type { Pt } from '../src/lib/game/outline.ts';
import { SANDBOX, setField } from '../src/lib/game/contract.ts';
import { STARTS, startFrom } from '../src/lib/game/handport.ts';
import { choiceOf, randomMotor } from '../src/lib/game/options.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';

const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Edges that are not shared by two triangles, one in each direction; and the volume, mm³. */
function weigh({ v, t }: { v: number[]; t: number[] }) {
  const e = new Map<number, number>(), n = v.length / 3; let vol = 0; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [3 * t[i], 3 * t[i + 1], 3 * t[i + 2]]; vol += (v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) + v[a + 1] * (v[b + 2] * v[c] - v[b] * v[c + 2]) + v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c])) / 6; for (let k = 0; k < 3; k++) { const p = t[i + k], q = t[i + ((k + 1) % 3)], key = p < q ? p * n + q : q * n + p; e.set(key, (e.get(key) ?? 0) + (p < q ? 1000 : 1001)); } }
  return { open: [...e.values()].filter((c) => c !== 2001).length, vol, used: new Set(t).size === n };
}
const lap = (p: Pt[], q: Pt[]) => { let s = 0; const lim = (o: Pt[], f: 'min' | 'max') => Math[f](...o.map((v) => v[0])); for (let x = Math.max(lim(p, 'min'), lim(q, 'min')) + 0.02, b = Math.min(lim(p, 'max'), lim(q, 'max')); x < b; x += 0.1) for (const [u, v] of spans(p, x)) for (const [c, d] of spans(q, x)) s = Math.max(s, Math.min(v, d) - Math.max(u, c)); return s; };
function sound(s: PrintSet, say: string) {
  assert.ok(s.scale <= MOST && s.parts[0].key === 'case', say);
  for (const p of s.parts) {
    assert.ok(simple(p.o), `${say}: ${p.name} crosses itself`); assert.ok(p.key === 'case' || p.from, `${say}: ${p.name} goes in from neither end`); assert.match(p.color, /^#[0-9a-f]{6}$/); assert.ok(p.meshes.length, `${say}: ${p.name} is empty`);
    for (const m of p.meshes) { const w = weigh(m); assert.equal(w.open, 0, `${say}: ${p.name} is open`); assert.ok(w.vol > 0 && w.used && m.v.every(Number.isFinite), `${say}: ${p.name} ${w.vol}`); }
  }
  const one = s.parts.filter((p) => p.n === 1); one.forEach((p, i) => one.slice(i + 1).forEach((q) => assert.ok(lap(p.o, q.o) < 0.03, `${say}: ${p.name} and ${q.name} overlap by ${lap(p.o, q.o)} mm`)));
}

test('every ready-made motor comes apart into closed parts that go back together', () => { for (const t of TEMPLATES) { const b = buildTemplate(t) as MotorDesign | { design: MotorDesign }, d = 'design' in b ? b.design : b; for (const cut of [true, false]) sound(printSet(d, { ...PRINT, cut }), `${t.name} ${cut}`); } });
test('so does a charge whose port was drawn by hand, in a small motor and in a large one', () => { for (const s of STARTS) for (const od of [80, 200, 380]) { const d = startFrom(setField(SANDBOX, 'caseOd', od, true, true), s.key); sound(printSet(d, { ...PRINT, cut: od !== 200 }), `${s.key} ${od}`); } });
test('so does a motor with each front end: the lid goes in from the front, then what holds it, then the plug', () => {
  for (const mat of ['d6ac', 'carbon']) for (const kind of ['flat', 'ring', 'bolts', 'thread', 'pins']) for (const lid of ['flat', 'dished']) { const d = choiceOf('lid').set(choiceOf('front').set(choiceOf('caseMat').set(SANDBOX, mat), kind), lid); if (!d.front) { assert.equal(`${mat} ${kind}`, 'carbon flat'); continue; } const s = printSet(d), keys = s.parts.map((p) => p.key); sound(s, `${mat} ${kind} ${lid}`); if (kind !== 'flat') { assert.ok(keys.indexOf('lid') < keys.indexOf('plug')); assert.equal(s.parts.find((p) => p.key === 'lid')!.from, 'front'); } }
});
test('so do forty motors drawn at random, with any of the choices', () => { const r = random(2024); for (let i = 0; i < 40; i++) { const s = printSet(randomMotor(r), { ...PRINT, cut: i % 3 > 0, longest: i % 2 ? 200 : 300 }); sound(s, `#${i}`); for (const p of s.parts) if (p.key === 'insulation') assert.ok(room(s.parts[0].o, p.o) > 0.4 * PRINT.gap, `#${i}: ${p.name} has ${room(s.parts[0].o, p.o)} mm in the case`); } });
test('the model keeps the shape: its length, and the gap between the parts', () => {
  const s = printSet(SANDBOX), x = s.parts[0].o.map((p) => p[0]), long = Math.max(...x) - Math.min(...x); assert.ok(long <= PRINT.longest && long > PRINT.longest - 3, `${long}`); for (const t of TEMPLATES) { const b = buildTemplate(t) as MotorDesign | { design: MotorDesign }, q = printSet('design' in b ? b.design : b, { ...PRINT, longest: 150 }); for (const p of q.parts) { const v = p.o.map((w) => w[0]); assert.ok(Math.max(...v) - Math.min(...v) < 151.5, `${t.name} ${p.name}`); } }
  const tight = printSet(SANDBOX, { ...PRINT, gap: 0.1 }), loose = printSet(SANDBOX, { ...PRINT, gap: 0.4 }), bore = (q: PrintSet) => { const c = spans(q.parts[0].o, 0)[0], i = spans(q.parts.find((p) => p.key === 'insulation')!.o, 0)[0]; return c[0] - i[1]; }; assert.ok(Math.abs(bore(tight) - 0.1) < 0.05 && Math.abs(bore(loose) - 0.4) < 0.05, `${bore(tight)} ${bore(loose)}`);
  assert.ok(printSet({ ...SANDBOX, grainLength: 200 }, { ...PRINT, longest: 5000 }).scale === MOST); // never the real size
});
test('what stands in the way is seen', () => { const ring: Pt[] = [[0, 5], [10, 5], [10, 8], [0, 8]], lip: Pt[] = [[-5, 7], [-1, 7], [-1, 12], [-5, 12]]; assert.ok(blocked(ring, [lip], 'front') > 1); assert.equal(blocked(ring, [lip], 'rear'), 0); });
test('the file is a zip archive with the three parts of a 3MF, and says what it is', async () => {
  const s = printSet({ ...SANDBOX, paint: 'orange' }), b = await printFile(s, PRINT, 'A "name" & <more>'), v = new DataView(b.buffer, b.byteOffset, b.length), end = b.length - 22; assert.equal(v.getUint32(end, true), 0x06054b50); let at = v.getUint32(end + 16, true); const files: Record<string, string> = {};
  for (let i = 0; i < v.getUint16(end + 10, true); i++) { assert.equal(v.getUint32(at, true), 0x02014b50); const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), n = v.getUint16(at + 28, true), from = v.getUint32(at + 42, true), name = new TextDecoder().decode(b.subarray(at + 46, at + 46 + n)), data = b.subarray(from + 30 + n, from + 30 + n + size), raw = how ? inflateRawSync(data) : data; assert.equal(crc32(raw), v.getUint32(at + 16, true)); files[name] = new TextDecoder().decode(raw); at += 46 + n; }
  assert.deepEqual(Object.keys(files), ['[Content_Types].xml', '_rels/.rels', '3D/3dmodel.model']); const x = files['3D/3dmodel.model'];
  assert.match(x, /unit="millimeter"/); assert.ok(x.includes('A &quot;name&quot; &amp; &lt;more&gt;') && x.includes(ABOUT) && x.includes('displaycolor="#E0701A"')); assert.equal((x.match(/<object /g) ?? []).length, solidsFor(s, false).length); assert.equal((x.match(/<item /g) ?? []).length, solidsFor(s, false).length); assert.ok(!/NaN|undefined|Infinity|e-\d/.test(x));
  assert.deepEqual(Buffer.from(await printFile(s, PRINT, 'A "name" & <more>')), Buffer.from(b)); // the same motor, the same file
});
test('on the plate the parts stand on the bed and beside each other', () => {
  for (const d of [SANDBOX, { ...SANDBOX, nozzles: 4 }]) { const boxes = solidsFor(printSet(d), false).map((s) => { const { turn: m = [1, 0, 0, 0, 1, 0, 0, 0, 1], shift } = s.at[0], b = [[1e9, -1e9], [1e9, -1e9], [1e9, -1e9]]; for (let j = 0; j < s.v.length; j += 3) for (let k = 0; k < 3; k++) { const c = m[3 * k] * s.v[j] + m[3 * k + 1] * s.v[j + 1] + m[3 * k + 2] * s.v[j + 2] + shift[k]; b[k][0] = Math.min(b[k][0], c); b[k][1] = Math.max(b[k][1], c); } return b; });
    boxes.forEach((a, i) => { assert.ok(Math.abs(a[2][0]) < 1e-6); boxes.slice(i + 1).forEach((b) => assert.ok(a[0][1] < b[0][0] || b[0][1] < a[0][0] || a[1][1] < b[1][0] || b[1][1] < a[1][0])); }); }
});
test('names in the file are safe', () => assert.ok(modelXml([{ name: 'a<b>&"', color: '#ffffff', v: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], t: [0, 2, 1, 0, 1, 3, 1, 2, 3, 0, 3, 2], at: [{ shift: [0, 0, 0] }] }]).includes('name="a&lt;b&gt;&amp;&quot;"')));
