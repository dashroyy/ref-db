// The opening film: its parts, its words, that it can be drawn at every second, that its numbers are those of the game, and that it gives nothing away of the first draft that the player has to repair.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pens } from '../src/game/scene.ts';
import { GOOD, PARTS, SECONDS, SHORT, openScene } from '../src/game/scenes/open.ts';
import { CONTRACT, review } from '../src/lib/game/contract.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { startFor } from '../src/lib/game/orders.ts';

Object.assign(globalThis, { Path2D: class {} }); // the logo of the customer is made of paths, and Node knows none
/** A canvas that draws nothing: it writes down the words, and refuses a number that is none. */
const sheet = (words: Set<string>) => new Proxy({ globalAlpha: 1 } as Record<string, unknown>, {
  get: (o, k: string) => (k in o ? o[k] : k === 'measureText' ? (s: string) => ({ width: s.length * 8 }) : (...a: unknown[]) => { for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${k}(${a})`); if (k === 'fillText') words.add(String(a[0])); return /Gradient|Pattern/.test(k) ? { addColorStop: (v: number) => assert.ok(v >= 0 && v <= 1) } : undefined; }),
  set: (o, k: string, v) => { if (typeof v === 'number') assert.ok(Number.isFinite(v), k); o[k] = v; return true; },
});
const missed = (d: MotorDesign) => review(d, undefined, CONTRACT).checks.filter((c) => !c.pass).map((c) => c.key);

test('five parts in under half a minute, each with a title, at most 15 words, and a still that lies in it', () => {
  assert.deepEqual(PARTS.map((q) => q.title), ['Win the job', 'Design the motor', 'Check it', 'Fire it', 'Deliver the batch']); assert.ok(PARTS[0].at === 0 && SECONDS < 30);
  PARTS.forEach((q, i) => { const end = PARTS[i + 1]?.at ?? SECONDS; assert.ok(q.still > q.at && q.still < end && end - q.at > 4, q.title); assert.ok(q.say.split(/\s+/).length <= 15 && q.say.endsWith('.') && !/!/.test(q.say), q.say); });
});

test('the film can be drawn at every second, for a wide window and for a phone, and its values are those of the check', () => {
  for (const near of [false, true]) { const words = new Set<string>(), s = openScene(near), g = sheet(words) as unknown as CanvasRenderingContext2D; for (let t = 0; t <= s.seconds + 0.001; t += 0.1) s.draw(pens(g, t, s.seconds));
    const at = (d: MotorDesign) => review(d, undefined, CONTRACT).checks[0].value; for (const w of [at(SHORT), at(GOOD), 'Halden Dynamics', 'Nozzle', 'Length', 'Thrust', 'ACCEPTED']) assert.ok(words.has(w), `${near}: ${w}`); for (const w of words) assert.ok(!/NaN|undefined|null/.test(w), w); }
});

test('the film misses one line and repairs it, and it is no line that the first draft of the player misses', () => {
  assert.deepEqual(missed(SHORT), ['impulse']); assert.deepEqual(missed(GOOD), []); for (const key of missed(startFor(CONTRACT))) assert.ok(!missed(SHORT).includes(key), key);
});

test('it can be skipped and paused, runs once, stands still for reduced motion, and never opens for somebody who has delivered', () => {
  const src = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), 'utf8'), page = src('opening.ts'), guide = src('guide.ts'), look = src('looktest.ts');
  assert.match(page, /loop: false/); assert.match(page, /'Skip'/); assert.match(page, /'Pause'/); assert.match(page, /prefers-reduced-motion/); assert.match(guide, /!seen\(\) && !known\(\)/); assert.match(look, /live, \(\) => board\.career\(\)\.done\.length > 0, \(\) => sixPictures\(\)\)/); assert.match(look, /!manual && !location\.hash\) guide\.first\(\)/);
});

test('after the change every line of the film shows the value of the new motor, so a longer charge is seen to cost something elsewhere', () => {
  const values = (d: MotorDesign) => review(d, undefined, CONTRACT).checks.map((c) => c.value), was = values(SHORT), now = values(GOOD); assert.ok(was.filter((v, i) => v !== now[i]).length >= 3, 'more than the one line moves');
  const drawn = (t: number) => { const words = new Set<string>(), s = openScene(false); s.draw(pens(sheet(words) as unknown as CanvasRenderingContext2D, t, s.seconds)); return words; }, before = drawn(PARTS[2].at + 2.4), after = drawn(PARTS[2].at + 5);
  for (const [i, v] of was.entries()) assert.ok(before.has(v), v); for (const [i, v] of now.entries()) { assert.ok(after.has(v), v); if (was[i] !== v) assert.ok(!after.has(was[i]), was[i]); }
});
