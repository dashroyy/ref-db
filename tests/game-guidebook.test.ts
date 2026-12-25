// Guide as a picture book: every chapter has its words, its picture and its way; the six pictures of "How a motor works" show the numbers of the bench; and every picture can be drawn at every moment, on a wide page and on a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GROUPS, HOWTO } from '../src/lib/game/begin.ts';
import { burnBackOf, review, sizeThroat } from '../src/lib/game/contract.ts';
import { bondOf } from '../src/lib/game/heat.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { fire, metalOf, propOf } from '../src/lib/game/motor.ts';
import { EVEN, RUBBER, SHAPES, SHOWN, SMALL, THROAT, alongNozzle, behind, crossing, doesOf, placeAt, settleAt, shotOf } from '../src/lib/game/works.ts';
import { H, W, pens, type Scene } from '../src/game/scene.ts';
import { WORKS, type Held, type Work } from '../src/game/scenes/works.ts';
import { sceneFor } from '../src/game/scenes/how.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), words = (s: string) => s.split(/\s+/).length;
const near = (a: number, b: number, by: number, say = '') => assert.ok(Math.abs(a - b) <= by, `${say} ${a} against ${b}`);

// ---- the words ----
test('every chapter is in a group, in the order of the page, with two short sentences and a way', () => {
  assert.equal(HOWTO[0].way, 'works'); assert.deepEqual([...new Set(HOWTO.map((q) => q.group))], GROUPS.map((_, i) => i)); assert.ok(HOWTO.every((q, i) => !i || q.group >= HOWTO[i - 1].group));
  for (const q of HOWTO) { const n = q.how.split(/[.](?:\s|$)/).filter(Boolean).length; assert.ok(n >= 1 && n <= 2 && words(q.how) <= 26, `${q.want}: ${n} sentences, ${words(q.how)} words`); assert.ok(!/[!]|&|’s /.test(q.how), q.how); }
});
test('what goes deeper is there: the lesson and the page, by its title', () => {
  for (const [name, m] of [...HOWTO.map((q) => [q.want, q.more] as const), ...WORKS.map((w) => [w.title, w.more] as const)]) { if (!m) continue; if (m.lesson) assert.ok(LESSONS.some((l) => l.key === m.lesson), `${name}: lesson ${m.lesson}`); if (m.page) { const f = new URL(`../src/content/docs/${m.page[0]}.mdx`, import.meta.url); assert.ok(existsSync(f), m.page[0]); assert.equal(/^title:\s*"?(.*?)"?$/m.exec(readFileSync(f, 'utf8'))![1], m.page[1]); } }
});
test('the six pictures have one thing to move each, few words, and an answer in words for each place', () => {
  assert.deepEqual(WORKS.map((w) => w.key), ['parts', 'burn', 'shape', 'balance', 'nozzle', 'heat']);
  for (const w of WORKS) { assert.ok(words(w.words) <= 21 && w.words.endsWith('.'), `${w.title}: ${words(w.words)} words`); assert.ok(w.alt.length > 60); if (w.picks) assert.equal(w.picks.length, w.to - w.from + 1); for (let t = 0; t < 60; t += 0.37) { const v = w.self(t); assert.ok(v >= w.from && v <= w.to, `${w.key} by itself at ${t} s: ${v}`); } if (w.key !== 'parts') for (let i = 0; i <= 8; i++) { const v = w.picks ? Math.min(w.to, i) : +(w.from + ((w.to - w.from) * i) / 8).toFixed(1), s = w.read(v); assert.ok(/\d/.test(s) && s.endsWith('.') === !s.includes('×') && !/NaN|undefined|Infinity/.test(s), `${w.key} ${v}: ${s}`); } }
  for (const [k, name] of SHOWN) { assert.ok(words(doesOf(k)) <= 21, `${name}: ${words(doesOf(k))} words`); assert.ok(!/NaN|undefined|!/.test(doesOf(k))); }
});

// ---- the numbers ----
test('the motors of the chapter are drawn for the same pressure, and their curves have the shape that the words say', () => {
  for (const [k, d] of Object.entries(SHAPES)) { near(sizeThroat(d, 7).throatD, d.throatD, 0.31, k); near(shotOf(d).peak, 7, 0.08, k); } const F = (d: typeof SMALL) => { const f = shotOf(d), at = (u: number) => f.frames.reduce((a, q) => (Math.abs(q.t - u * f.action) < Math.abs(a.t - u * f.action) ? q : a)).F, top = Math.max(...f.frames.map((q) => q.F)); return [0.03, 0.3, 0.55, 0.8].map((u) => at(u) / top); };
  const r = F(SHAPES.round), s = F(SHAPES.star), c = F(SHAPES.slots), e = F(SHAPES.end); assert.ok(r[0] < 0.35 && r[0] < r[1] && r[1] < r[2] && r[2] < r[3], `round ${r}`); assert.ok(Math.min(...s) > 0.75, `star ${s}`); assert.ok(c[0] > 0.8 && c[3] < 0.5, `slots ${c}`); assert.ok(Math.min(...e) > 0.8 && shotOf(SHAPES.end).action > 6 * shotOf(SMALL).action, `end ${e}`);
  const parts = review(SMALL).checks.filter((q) => ['burst', 'heat', 'port'].includes(q.key)); assert.ok(parts.length === 3 && parts.every((q) => q.pass), 'the small motor holds together');
});
test('the pressure settles where the two lines cross, as the firing says, and a narrow throat bursts the case', () => {
  for (let D = THROAT.from; D <= THROAT.to; D += 1) { const s = settleAt(D), f = fire(s.d, { tempC: 20 }, burnBackOf(s.d)); assert.equal(s.d.throatD, D); assert.equal(s.burst, !!f.burst); near(s.holds, f.burstPressure, 1e-9); const p = crossing(s); near(s.made(p), s.out(p), 1e-9 * s.made(p)); if (!s.burst) { near(s.p, f.peak, 1e-9); near(p / s.p, 1, 0.025, `${D} mm`); } else { near(s.p, s.holds, 1e-9); assert.ok(p > 0.97 * s.holds); } }
  const n = propOf(EVEN).n; near(Math.log(crossing(settleAt(24)) / crossing(settleAt(36))) / Math.log(36 / 24), 2 / (1 - n), 1e-6); assert.ok(settleAt(THROAT.from).burst && !settleAt(THROAT.start).burst);
});
test('along the nozzle the gas is slower than sound before the throat, as fast in it and faster behind it, and gives up pressure all the way', () => {
  const { at, throat, pc } = alongNozzle(SMALL); at.forEach((q, i) => { if (!i) return; assert.ok(q.p < at[i - 1].p + 1e-9 && q.v > at[i - 1].v - 1e-9, `place ${i}`); if (q.u < throat - 1e-9) assert.ok(q.M < 1); if (q.u > throat + 1e-9) assert.ok(q.M > 1); }); assert.equal(placeAt(SMALL, throat).M, 1); near(pc, shotOf(SMALL).peak, 0.02 * pc);
  const eps = (SMALL.exitD / SMALL.throatD) ** 2, jet = review(SMALL).checks.find((q) => q.key === 'nozzle')!.working.join(' '); near(placeAt(SMALL, 1).M, +/Mach ([\d.]+)/.exec(jet)![1], 0.01, `area ratio ${eps}`);
});
test('the case behind the insulation gets as hot as the heat model of the bench says, and thicker rubber keeps it cooler', () => {
  let last = Infinity; for (let t = RUBBER.from; t <= RUBBER.to; t += 1) { const b = behind(t), d = { ...SMALL, endInsulation: t }, q = bondOf(d, fire(d, { tempC: 20 }, burnBackOf(d)), metalOf(d).heat).ends; near(b.peak, q.peak, 1e-6); near(Math.max(...Array.from({ length: 400 }, (_, i) => b.metal(2 * i))), b.peak, 0.03 * b.peak, `${t} mm, the curve`); assert.ok(b.peak < last); last = b.peak; } assert.ok(behind(RUBBER.from).peak > behind(8).limit && behind(RUBBER.start).peak < behind(8).limit && behind(3).when > behind(3).end);
});

// ---- the pictures ----
/** A pen that draws nothing and remembers: numbers that are none, and words with their places. */
function slate(unit: number) {
  const said: { s: string; x: number; w: number; y: number; size: number }[] = [], bad: string[] = [], stack: number[][] = []; let M = [unit, 0, 0, unit, 0, 0], font = 14, align = 'left', depth = 0; const wide = (s: string) => s.length * font * 0.43, ramp = { addColorStop(_: number, c: string) { if (/NaN|undefined/.test(c)) bad.push(`colour ${c}`); } };
  const g = new Proxy({} as Record<string, unknown>, { get(_, k: string) {
    if (k === 'measureText') return (s: string) => ({ width: wide(s) }); if (k === 'getTransform') return () => ({ a: M[0] }); if (k.startsWith('create')) return (...a: number[]) => { if (a.some((v) => !Number.isFinite(v))) bad.push(`${k} ${a}`); return ramp; }; if (k === 'globalAlpha') return alpha[alpha.length - 1]; if (k === 'canvas') return {};
    return (...a: unknown[]) => { if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) bad.push(`${k}(${a})`); if (k === 'save') { stack.push(M.slice()); alpha.push(alpha[alpha.length - 1]); depth++; } if (k === 'restore') { M = stack.pop() ?? M; if (alpha.length > 1) alpha.pop(); depth--; } if (k === 'arc' && (a[2] as number) < 0) bad.push(`arc ${a}`); if (k === 'translate') { M[4] += M[0] * (a[0] as number); M[5] += M[3] * (a[1] as number); } if (k === 'scale') { M[0] *= a[0] as number; M[3] *= a[1] as number; }
      if (k === 'fillText' && alpha[alpha.length - 1] > 0.3) { const s = String(a[0]), w = wide(s), x = (a[1] as number) - (align === 'right' ? w : align === 'center' ? w / 2 : 0); if (/NaN|undefined|Infinity/.test(s)) bad.push(`word ${s}`); said.push({ s, x, w, y: a[2] as number, size: font }); } };
  }, set(_, k: string, v) { if (k === 'font') font = +/([\d.]+)px/.exec(v)![1]; if (k === 'textAlign') align = v; if (k === 'globalAlpha') alpha[alpha.length - 1] = v; if ((k === 'fillStyle' || k === 'strokeStyle') && typeof v === 'string' && /NaN|undefined/.test(v)) bad.push(`${k} ${v}`); if (k === 'lineWidth' && !(v >= 0)) bad.push(`line ${v}`); return true; } }), alpha = [1];
  return { g: g as unknown as CanvasRenderingContext2D, said, bad, get depth() { return depth; } };
}
/** Draws a moment, and says what is wrong with it: numbers that are none, words off the sheet, words over each other, words too small to read. */
function faults(draw: (p: ReturnType<typeof pens>) => void, t: number, T: number, unit: number) {
  const s = slate(unit), out: string[] = []; draw(pens(s.g, t, T)); out.push(...s.bad.slice(0, 3)); if (s.depth) out.push(`${s.depth} saves are left open`); const all = s.said.filter((v) => v.s.trim());
  for (const v of all) { if (v.x < -1 || v.x + v.w > W + 1 || v.y < v.size * 0.6 || v.y > H + 1) out.push(`“${v.s}” is off the sheet: ${v.x.toFixed(0)} to ${(v.x + v.w).toFixed(0)}, ${v.y.toFixed(0)}`); if (v.size * unit < 10.5) out.push(`“${v.s}” is ${(v.size * unit).toFixed(1)} px`); }
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => { const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), dy = Math.min(a.y, b.y) - Math.max(a.y - 0.7 * a.size, b.y - 0.7 * b.size); if (dx > 2 && dy > 1.5) out.push(`“${a.s}” lies over “${b.s}”`); })); return out;
}
const SIZES: [string, number][] = [['a wide page', 1.6], ['a small window', 1], ['a phone', 0.58]];
/** One of the six at a value: after `since` seconds, or as a still. */
const drawn = (w: Work, v: number, since: number) => { const mem: Record<string, number> = {}; return (p: ReturnType<typeof pens>) => { const q: Held = { v, soft: v, since, held: false, mem }; if (Number.isFinite(since)) { const first = slate(1); w.draw(pens(first.g, Math.max(0, p.t - since), 3600), { ...q, since: 0 }); } w.draw(p, q); }; };
test('each of the six pictures can be drawn everywhere in its range, on every page, moving and as a still', () => {
  for (const w of WORKS) for (const [name, unit] of SIZES) for (let i = 0; i <= 10; i++) { const v = w.picks ? Math.min(w.to, w.from + i) : +(w.from + ((w.to - w.from) * i) / 10).toFixed(2); for (const since of [Infinity, 0, 0.3, 1.5, 4, 9]) assert.deepEqual(faults(drawn(w, v, since), 11 + i, 3600, unit), [], `${w.key} at ${v}, ${since} s, on ${name}`); }
});
// The film of the opening is held by game-open.test.ts: there one paper slides over another on purpose.
test('every chapter has a picture of its own, drawn at every moment on every page', () => {
  const seen = new Map<string, string>(), wrong: string[] = []; for (const { way } of HOWTO) { const s: Scene = sceneFor(way); assert.ok(!seen.has(s.key), `${way} has the picture of ${seen.get(s.key)}`); seen.set(s.key, way); assert.ok(s.seconds >= 6 && s.seconds <= (way === 'film' ? 30 : 16) && s.still > 0 && s.still < s.seconds && s.alt.length > 50 && !/click|!/i.test(s.alt), way);
    if (way !== 'film') for (const [name, unit] of SIZES) for (let t = 0; t <= s.seconds; t += unit === 1 ? 0.5 : 0.25) wrong.push(...faults((p) => s.draw(p), t, s.seconds, unit).map((q) => `${way} at ${t} s on ${name}: ${q}`)); }
  assert.deepEqual(wrong, []);
});
test('the window is wired: a pause on every picture, no focus for a canvas, and nothing plays behind a closed window', () => {
  const how = src('game/howto.ts'), works = src('game/works.ts'); assert.match(how, /Pause the picture/); assert.match(works, /Pause the picture/); assert.ok(!/tabindex|tabIndex/.test(how + works + src('game/scene.ts')), 'a picture takes focus'); assert.match(how, /addEventListener\('close', \(\) => \{ drop\(\); view\?\.player\.stop\(\); six\?\.stop\(\); \}\)/); assert.match(works, /aria-valuetext/);
});
