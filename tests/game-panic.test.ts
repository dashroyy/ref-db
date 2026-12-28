// What is heard of the panic at the siren: the moments of the plan, and that the page asks for each of them once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makePeople } from '../src/game/people.ts';
import { THINGS } from '../src/game/sound/things.ts';
import { SIREN, makeRange, type Fired, type Ground } from '../src/lib/game/crew.ts';
import { makeDealer } from '../src/lib/game/deal.ts';
import type { Part } from '../src/lib/game/exits.ts';
import { siteFor } from '../src/lib/game/site.ts';
import { ENDS, LAST_END, LATEST, PANIC_CUES, PATTER, heard, type PanicCue } from '../src/lib/game/panic.ts';

const groundOf = (D: number, long: number): Ground => { const site = siteFor(D, long); return { site, exit: site.head + long - 0.034, R: D / 2000 }; }, ground = groundOf(200, 1.32), range = makeRange(ground);
const fired = (seed: number, o: { calm?: boolean; only?: Part } = {}, n = 4, t0 = SIREN): Fired => range.fire(range.deal({ seed, n, env: { hour: seed % 3, wind: 1, rain: false, mood: '' }, dealer: makeDealer(), acts: !o.calm }), 5 + 3.1 * (seed % 19), t0, 4, false, { seed, ...o }), of = (f: Fired, cue: PanicCue) => f.noises.filter((q) => q.cue === cue);

// The last two seconds of the count belong to the siren and the horn, but for three: the cork, the knocking and the whoop. They are the ends of their jokes (stuck in the door, the door is shut, pulled in), and a joke
// without its end is none. They fall so late because whoever plays them has run to the door first, and they are over one second before the ignition.
test('what is planned can be heard: each moment lies in the panic, where somebody is, and none over the last two seconds of the count but the ends of three jokes, and these not over the last one', () => {
  const seen = new Set<PanicCue>(); let most = 0; for (let s = 0; s < 90; s++) { const f = fired(s, s % 3 ? { only: (['bump', 'hammer', 'dive', 'jam', 'past', 'fetch'] as const)[s % 6] } : {}); let last = -9; most = Math.max(most, f.noises.length);
    for (const q of f.noises) { seen.add(q.cue); assert.ok(q.t > SIREN + 0.3 && q.t < (['pop', 'knock', 'whoop'].includes(q.cue) ? LAST_END : LATEST) && q.t >= last, `${s}: ${q.cue} at ${q.t}`); last = q.t; if (!['hat', 'hop', 'papers', 'squeak'].includes(q.cue)) assert.ok(f.cast.some((_, i) => { const { m, seen } = f.now(i, q.t); return seen && Math.hypot(m.x - q.x, m.z - q.z) < 0.35; }), `${s}: nobody is there for ${q.cue} at ${q.t}`); }
    f.cast.forEach((part, i) => { if (part === 'plain' && f.starts[i] > -9) assert.ok(of(f, 'zip').length > 0, `${s}`); }); if (f.small?.id === 'papers') assert.equal(of(f, 'papers').length, 1); if (f.small?.id === 'hat') assert.ok(of(f, 'hat').length > 0); if (f.small?.id === 'trot') { const l = of(f, 'hop'); for (let i = 1; i < l.length; i++) assert.ok(l[i].t - l[i - 1].t > 0.25); } }
  assert.ok(most > 12 && most < 45, `${most} in one firing`); assert.deepEqual([...seen].sort(), Object.keys(PANIC_CUES).sort(), 'each of them can happen'); assert.ok(LATEST <= -2.4 && LAST_END <= -1.3); assert.deepEqual(Object.keys(THINGS).filter((k) => THINGS[k].late), ENDS.map((k) => `panic.${k}`), 'those that are planned later are played later, and no others');
  for (const [only, cue] of [['jam', 'pop'], ['hammer', 'knock'], ['hammer', 'whoop']] as const) { let n = 0, told = 0; for (let s = 0; s < 200 && n < 10; s++) { const f = fired(s, { only }); if (f.cast.includes(only)) { n++; told += +(of(f, cue).length > 0); } } assert.ok(n === 10 && told >= 9, `${only}: ${cue} in ${told} of ${n}`); }
});

test('the plan of one of them, stretch by stretch', () => {
  const way = (v: number, manner = 'panic') => ({ n: 2, v: Float64Array.of(3, v), manner }), run = { first: true, last: true }, on = { first: false, last: true }, all = (l: Parameters<typeof heard>[0]) => heard(l).map((q) => q.cue).join(' ');
  assert.equal(all([{ a: 0, b: 0.3, act: 'gather' }, { a: 0.3, b: 0.77, act: 'star' }, { a: 0.77, b: 0.9, act: 'windup' }, { a: 0.9, b: 0.9 + 2.5 * PATTER, act: 'rev' }, { a: 2, b: 4, way: way(3), toon: run }]), 'jump hang legs legs legs zip'); assert.equal(all([{ a: 0, b: 0.29, act: 'star' }, { a: 0.29, b: 0.39, act: 'rev' }, { a: 0.4, b: 2, way: way(0), toon: run }]), 'jump legs zip squeak');
  assert.equal(all([{ a: 0, b: 1, act: 'stuck' }, { a: 1, b: 1.2, act: 'gather' }, { a: 1.2, b: 2, way: way(3), toon: on }]), 'creak pop'); assert.equal(all([{ a: 0, b: 1, act: 'hammer' }, { a: 1, b: 2, way: way(3, 'yank') }]), 'knock whoop'); assert.equal(all([{ a: 0, b: 1, act: 'dive' }, { a: 1, b: 2, act: 'dive' }, { a: 2, b: 3, act: 'dive' }]), 'creak pop whoop'); assert.equal(all([{ a: 0, b: 0.34, act: 'bonk' }, { a: 0.34, b: 1, act: 'dazed' }, { a: 1, b: 1.26, act: 'star' }]), 'bonk dizzy jump');
});

test('nothing of it in the calm walk, when nobody is out, or when the count is joined late', () => {
  for (let s = 0; s < 12; s++) { assert.deepEqual(fired(s, { calm: true }).noises, []); assert.deepEqual(fired(s, {}, 4, SIREN + 1).noises, []); }
});

test('the page asks for each moment once as the count passes it: not without people, not while it stands still, and not for what a jump went over', () => {
  const p = makePeople(new THREE.Scene(), new THREE.MeshStandardMaterial(), [], () => {}), firing = () => ({ burst: null, burnTime: 1 }) as unknown as Parameters<typeof p.step>[2]; let asked: string[] = []; p.ear = (kind) => { if (kind.startsWith('panic.')) asked.push(kind); }; p.place(ground, ground.site.roof);
  const begin = (many: number, quiet: boolean, luck: number) => { p.many = 0; p.step(0, -1e9, null, 0.1); p.quiet = quiet; p.luck = luck; p.many = many; for (let i = 0; i < 20; i++) p.step(0, -1e9, null, 0.1); p.mark(); asked = []; return firing(); }; let total = 0;
  for (let s = 1; s < 9; s++) for (const dt of [1 / 60, 0.09]) { const f = begin(4, false, 10 * s); for (let t = SIREN; t < 0.5; t += dt) { p.step(dt, t, f, dt); p.step(0, t, f, 0.05); } const plan = p.now.noises!.map((q) => `panic.${q.cue}`); total += plan.length; assert.deepEqual(asked, plan, `draw ${s}`); for (const k of asked) assert.ok(k in THINGS, k); }
  assert.ok(total > 60, `${total}`);
  { const f = begin(4, false, 10); p.step(1 / 60, SIREN, f, 1 / 60); p.step(1 / 60, -1, f, 1 / 60); for (let t = -1; t < 1; t += 1 / 60) p.step(1 / 60, t, f, 1 / 60); assert.ok(p.now.noises!.length > 3); assert.deepEqual(asked, []); }
  for (const [many, quiet] of [[0, false], [4, true]] as const) { const f = begin(many, quiet, 10); for (let t = SIREN; t < 1; t += 1 / 60) p.step(1 / 60, t, f, 1 / 60); assert.deepEqual(asked, [], `${many} people, ${quiet}`); }
});
