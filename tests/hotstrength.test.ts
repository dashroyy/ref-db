// The one table of hot strength: every curve falls, says where it is from and for how long the metal was hot, and agrees with the producers' tables in the material library.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HOT_STRENGTH, curveKey, hotShare, lastShare, type Curve } from '../src/lib/hotstrength.ts';
import { MATERIALS } from '../src/lib/materials.ts';
import detail from '../src/data/matdetail.json' with { type: 'json' };

test('every curve starts whole at 20 °C, only falls, and has its source and its time at temperature', () => {
  for (const [k, q] of Object.entries(HOT_STRENGTH)) { assert.ok(q.src.length > 20 && /hour|minute|short-time/.test(q.soak) && q.name, k); for (const c of [q.u, q.y].filter(Boolean) as Curve[]) { assert.deepEqual(c[0], [20, 1], k); assert.ok(c.every(([t, s], i) => !i || (t > c[i - 1][0] && s <= c[i - 1][1] && s > 0)), k); assert.ok(Number.isNaN(hotShare(k, c[c.length - 1][0] + 1, c === q.y ? 'y' : 'u')), 'no estimate beyond the end'); } }
  assert.equal(hotShare('al', 149), 0.74); assert.ok(Math.abs(hotShare('al', 135) - 0.78) < 1e-12); assert.equal(hotShare('steel', 300, 'y'), 0.88, 'without a curve for the yield it falls as the ultimate does'); assert.ok(Number.isNaN(hotShare('nothing', 100))); assert.equal(lastShare('mg'), 0.4);
});
test('the curves agree with the tables of the material library', () => {
  type Row = [number, number, number]; const all = (detail as unknown as { detail: Record<string, { hot?: Row[] }> }).detail; let n = 0;
  const check = (names: string[], k: string, by: number, upTo = 900, y = false) => { for (const name of names) { const hot = all[name]?.hot ?? assert.fail(name), m = MATERIALS.find((q) => q.name === name)!, room = hot.find(([t]) => t >= 15 && t <= 30) ?? [20, m.Fty!, m.Ftu!]; for (const [t, fty, ftu] of hot) { if (t < 90 || t > upTo) continue; const u = hotShare(k, t), v = hotShare(k, t, 'y'); if (Number.isNaN(u)) continue; n++; assert.ok(Math.abs(u - ftu / room[2]) <= by, `${name} ${t} °C: ${(ftu / room[2]).toFixed(3)} for ${u.toFixed(3)}`); if (y) assert.ok(Math.abs(v - fty / room[1]) <= 0.15, `${name} ${t} °C, yield: ${(fty / room[1]).toFixed(3)} for ${v.toFixed(3)}`); } } };
  check(['H-11 Mod (260 ksi, AMS 6487)', 'HP 9-4-20 (AMS 6523)'], 'steel', 0.03, 400); check(['Stainless 304', 'Stainless 316', 'Stainless 347H', 'Nitronic 50 (XM-19)'], 'ss', 0.1); check(['Stainless 304', 'Nitronic 50 (XM-19)'], 'ss', 0.1, 900, true);
  check(['17-4PH (H900)', '17-4PH (H1150)', 'PH15-7Mo (RH950)', 'AM-355 (SCT1000)', 'Greek Ascoloy 418 (566 °C temper)'], 'ph', 0.08); check(['Inconel 725 (aged)', 'Inconel 783 (aged)', 'Nimonic 901 / Incoloy 901 (aged)', 'Incoloy 907 (aged)', 'Haynes 242 (aged)'], 'ni', 0.15); assert.ok(n > 50, `${n} points`);
});
test('each material has the curve of its alloy, and the two calculators read the one table', () => {
  for (const [name, k] of [['17-4PH (H1025)', 'ph'], ['Stainless 410', 'ph'], ['Stainless 304', 'ss'], ['Stainless 430', 'ss'], ['Stainless 446', 'ss'], ['Al 2219-T87', 'al2219'], ['Al 6061-T6', 'al6'], ['Al 6061-T4', 'al'], ['Al 7075-T6', 'al'], ['Inconel 718', 'ni718'], ['A286 (Fe-Ni-Cr)', 'a286'], ['Inconel 725 (aged)', 'ni'], ['D6AC (AMS 6431)', 'steel']]) { const m = MATERIALS.find((q) => q.name === name) ?? assert.fail(name); assert.equal(curveKey(m.name, m.family), k, name); }
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'); assert.match(src('components/AllowablesCalc.astro'), /hotShare/); assert.match(src('lib/selection.ts'), /hotShare/); for (const f of ['components/AllowablesCalc.astro', 'lib/selection.ts']) assert.doesNotMatch(src(f), /RETENTION/);
});
