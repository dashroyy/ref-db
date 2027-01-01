// Emissivity: the light of hot parts, and what an infrared camera makes of them (src/lib/game/radiate.ts), against Planck's law and against the page of the site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BANDS, BURNT, CHARRED, END_SKIN, GLOW_AT, CASE_SKIN, HOT_SKIN, KNEE, LINER_SKIN, MARKS, NIT, RADIATE_GLSL, SCORCH, SCORCH_GLSL, SOURCES, SURFACES, TEMPER, WHITE, cavity, changed, emissivity, fromBand, glow, inBand, openTo, openingOf, reads, routeOf, seenAs, shoulder, skinsOf, slopeFor, surfaceOf, temperOf, type Skin } from '../src/lib/game/radiate.ts';
import { CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION, PAINTS, familyOf } from '../src/lib/game/stock.ts';
import { ROUTES, addedFor, makeOf, routesFor, setMake, type RouteKey } from '../src/lib/game/make.ts';
import { LOOK_MOTOR, type MotorDesign } from '../src/lib/game/motor.ts';

const text = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), near = (a: number, b: number, by: number, say = '') => assert.ok(Math.abs(a - b) <= by, `${say} ${a} is not within ${by} of ${b}`);
/** Planck's law, W/m²·sr·m, at a wavelength in m. */
const planck = (l: number, K: number) => 1.191043e-16 / l ** 5 / (Math.exp(1.438777e-2 / (l * K)) - 1);
/** What a flat detector gets from 8 to 14 µm. */
const band = (K: number) => { let s = 0; const n = 400; for (let i = 0; i <= n; i++) s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * planck((8 + (6 * i) / n) * 1e-6, K); return s; };

test('the parts glow on the scale of the flame', () => {
  const vec = (v: string) => v.split(',').map(Number), m = /vec3 glow\(float K\)\{ return exp\(-vec3\(([^)]+)\) \* \(1\.0 \/ K - 1\.0 \/ (\d+)\.0\)\) \* vec3\(([^)]+)\); \}/.exec(text('src/game/plume.ts'))!;
  assert.ok(m, 'glow() in plume.ts has another form now'); assert.deepEqual(vec(m[1]), [...BANDS]); assert.equal(Number(m[2]), GLOW_AT); assert.deepEqual(vec(m[3]), [...WHITE]);
  assert.deepEqual(glow(2500), [1, 0.44, 0.125]); assert.ok(RADIATE_GLSL.includes('vec3(23600.0,26400.0,31200.0)'));
});

test('the glow follows Planck’s law for red light and for its brightness', () => {
  for (const K of [900, 1200, 1600, 2000, 2800]) near(glow(K)[0] / (planck(14388e-6 / 23600, K) / planck(14388e-6 / 23600, 2500)), 1, 0.001, `${K} K`);
  const g = (l: number, m: number, a: number, b: number) => Math.exp(-0.5 * ((l - m) / (l < m ? a : b)) ** 2), eye = (l: number) => 0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1); // the CIE curve, after Wyman and others, 2013
  for (const K of [1000, 1400, 1800, 2500]) { let s = 0; for (let l = 380; l <= 780; l += 2) s += 683 * eye(l) * planck(l * 1e-9, K) * 2e-9; const [r, a, b] = glow(K); near(s / (0.2126 * r + 0.7152 * a + 0.0722 * b) / NIT, 1, 0.2, `cd/m² at ${K} K`); }
  // where a black wall is as bright as a white one in the light of the hour: near 1540 K in the sun, near 1100 K under floodlights
  const same = (lux: number) => { for (let K = 600; K < 3000; K += 5) if (glow(K)[0] * openTo(lux, 1) > 1 / Math.PI) return K; return 0; };
  near(same(1e5), 1540, 60); near(same(200), 1100, 60);
});

test('every material of the lists has its own surface, and a metal has that of its family', () => {
  for (const [list, skins] of [[CASE_METALS, CASE_SKIN], [{ ...INSERTS, ...CONES }, HOT_SKIN], [CLOSURES, END_SKIN], [INSULATION, LINER_SKIN]] as const) assert.deepEqual(Object.keys(skins).sort(), Object.keys(list).sort());
  for (const [k, m] of Object.entries({ ...INSERTS, ...CONES })) assert.equal(SURFACES[HOT_SKIN[k]].metal, m.look === 'metal', k);
  for (const [k, m] of Object.entries(CLOSURES)) assert.equal(END_SKIN[k], m.heat.rho < 2000 ? 'mg' : m.heat.rho < 3000 ? 'al' : m.heat.rho < 5000 ? 'ti' : 'steel', k);
  assert.equal(skinsOf({ ...LOOK_MOTOR, caseMat: 'ph174' }).case, 'ss'); assert.equal(skinsOf({ ...LOOK_MOTOR, caseMat: 'mg' }).case, 'mg'); assert.equal(skinsOf({ ...LOOK_MOTOR, caseMat: 't800' }).case, 'wound');
  const [a, b] = temperOf('ss'); near(a + b * 290, 215, 3, 'the first straw of stainless steel'); near(a + b * 600, 320, 3, 'and its blue');
});

test('no part borrows the surface of another material: every choice of the game gives the surface of that choice, for every part that it makes', () => {
  const of = (o: Partial<MotorDesign>) => skinsOf({ ...LOOK_MOTOR, ...o });
  for (const k of Object.keys(CASE_METALS)) { const fam = familyOf(k), s = of({ caseMat: k }).case; assert.equal(s, CASE_SKIN[k], k); const good: Record<string, Skin[]> = { steel: ['steel', 'furnace'], al: ['al', 'alcoat'], ss: ['ss'], ti: ['ti'], ni: ['ni'], mg: ['mg'], wound: ['wound'] }; assert.ok(good[fam].includes(s), `${k}: ${s} is not of its family`); }
  for (const k of Object.keys(CLOSURES)) assert.equal(of({ closureMat: k }).closure, END_SKIN[k], k); for (const k of Object.keys(INSULATION)) assert.equal(of({ insul: k }).insulation, LINER_SKIN[k], k); for (const k of Object.keys(INSERTS)) assert.equal(of({ insert: k }).insert, HOT_SKIN[k], k);
  for (const k of Object.keys(CONES)) { const q = of({ coneMat: k }); assert.equal(q.cone, HOT_SKIN[k], k); assert.equal(q.wrap, q.cone, `${k}: the wrap is of the material of the cone, as in the heat model`); }
  for (const k of Object.keys(PAINTS)) assert.equal(of({ paint: k }).case === 'paint', k !== 'bare', k); // one share for all colours: they differ to the eye, not at 8 to 14 µm
  assert.deepEqual(Object.keys(MARKS).sort(), Object.keys(ROUTES).sort()); assert.equal(of({ caseMat: 'gone', closureMat: 'gone', insert: 'gone', coneMat: 'toString', insul: 'gone' }).cone, 'phenolic', 'an old key counts as the material that the model takes for it'); assert.equal(of({ closureMat: 'gone' }).closure, 'al');
});

test('the way a case is made shows on bare metal: sheet and rollers leave it smoother, a printer rougher, and paint, resin and a coat hide it', () => {
  const at = (caseMat: string, route: RouteKey, o: Partial<MotorDesign> = {}) => { const d = { ...LOOK_MOTOR, caseMat, ...o } as MotorDesign; return emissivity(surfaceOf({ ...d, make: { ...makeOf(d), route } }, 'case'), 'camera'); };
  for (const m of ['maraging', 'titanium', 'inconel', 'ph174']) { assert.ok(addedFor(m, 200).includes('lpbf')); assert.ok(at(m, 'weld') < at(m, 'bar') && at(m, 'bar') < at(m, 'lpbf'), m); assert.equal(at(m, 'waam'), at(m, 'bar'), 'a deposited case is turned at the end'); assert.ok(at(m, 'lpbf') < 0.45, 'and a printed one is still far from paint'); assert.equal(at(m, 'lpbf', { paint: 'white' }), 0.9); }
  assert.ok(at('ph174', 'lpbf') > 0.28 && at('ph174', 'lpbf') < 0.37, 'near what a camera for 8 to 13 µm found on printed 316 steel (SAND2018-8585C)'); assert.equal(at('mg', 'bar'), 0.65); assert.equal(at('carbon', 'wound'), 0.88); assert.equal(at('al2219', 'weld'), 0.11, 'the coat covers it');
  for (const m of Object.keys(CASE_METALS)) { const d = { ...LOOK_MOTOR, caseMat: m } as MotorDesign; assert.equal(routeOf(d), makeOf(d).route, m); for (const r of routesFor(m)) for (const has of ['case', 'closure', 'bolts'] as const) { const s = surfaceOf({ ...d, make: { ...makeOf(d), route: r } }, has); assert.ok(s.fresh.camera <= s.hot.camera + 0.13 && s.name.length > 3, `${m} ${r} ${has}`); } }
  assert.equal(surfaceOf(setMake({ ...LOOK_MOTOR, caseMat: 'ph174' }, { route: 'bar' } as never), 'case').name, 'Stainless steel, turned');
  assert.match(seenAs(0.21), /looks colder than it is/); assert.match(seenAs(0.9), /nearly right/); assert.equal(seenAs(0.65), '');
});

test('only pictures read the surfaces, and heat.ts for the outside of the case: nothing else that scores, costs or judges a motor knows them', () => {
  const dir = new URL('../src/lib/game/', import.meta.url), use = readdirSync(dir).filter((f) => f.endsWith('.ts') && f !== 'radiate.ts' && f !== 'heat.ts' && /from '\.\/radiate\.ts'/.test(readFileSync(new URL(f, dir), 'utf8'))); for (const f of use) assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /import \{[^}]*\b(?:SURFACES|surfaceOf|skinsOf|emissivity|MARKS)\b[^}]*\} from '\.\/radiate\.ts'/, f);
});

test('a bright part keeps its order, its start and its limit in the picture', () => {
  assert.equal(shoulder(KNEE, 1), KNEE); near((shoulder(KNEE * 1.001, 1) - KNEE) / (KNEE * 0.001), 1, 0.01, 'slope at the knee'); let was = 0; for (let v = 0.01; v < 1e4; v *= 1.3) { const s = shoulder(v, 0.7); assert.ok(s > was); was = s; }
  for (const top of [5, 60, 1e4]) assert.ok(shoulder(top, slopeFor(top, 4)) <= 4 + 1e-9); assert.equal(slopeFor(0.1, 4), 1);
});

test('a bore acts like a blacker body the deeper one looks into it', () => {
  assert.equal(openingOf(0), 0.5); let was = 1; for (const z of [0, 0.25, 0.5, 1, 2, 5]) { const o = openingOf(z); assert.ok(o > 0 && o < was); was = o; }
  // the view of a ring of a tube on the disc at its end, summed over directions: 1 diameter in
  let sum = 0, all = 0; const n = 400; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const s2 = (i + 0.5) / n, a = (2 * Math.PI * (j + 0.5)) / n, s = Math.sqrt(s2), up = Math.sqrt(1 - s2), x = s * Math.cos(a), y = s * Math.sin(a); all++; if (x > 0) { const t = up / (up * up + y * y); if (t * x > 1) sum++; } } // wall at the foot of a circle of diameter 1, `up` to its middle
  near(openingOf(1), sum / all, 0.003); for (const e of [0.05, 0.43, 0.9]) { near(cavity(e, 1), e, 1e-12); near(cavity(e, 0), 1, 1e-12); assert.ok(cavity(e, 0.2) > e && cavity(e, 0.2) < 1); near(cavity(e, 0.2), Array.from({ length: 4000 }, (_, k) => e * ((1 - e) * 0.8) ** k).reduce((a, b) => a + b, 0), 1e-9); } // the same as every reflection added up
});

test('the camera band is that of Planck’s law, and can be turned round', () => {
  const k = band(293) / inBand(20); for (let T = -60; T <= 3000; T += 20) { near(fromBand(band(T + 273) / k), T, 2, 'against Planck'); near(fromBand(inBand(T)), T, 1e-6); }
});

test('what the camera reads', () => {
  for (const T of [-20, 60, 400, 2000]) { near(reads(T, 0.95, 0.95), T, 1e-6, 'the right setting'); near(reads(T, 0.3, 0.3), T, 1e-6); }
  assert.ok(reads(150, 0.08, 0.95) < 45 && reads(150, 0.08, 0.95) > 25); near(reads(150, 0.9, 0.95), 145, 3); near(reads(20, 0.08, 0.95), 20, 0.01, 'nothing to see where all is at 20 °C');
  assert.ok(reads(60, 0.08, 0.95, 1000) > 150, 'bare metal mirrors a flame'); assert.ok(reads(60, 0.9, 0.95, 1000) < reads(60, 0.08, 0.95, 1000) - 300, 'paint mirrors far less'); assert.ok(reads(100, 0.9, 0.3) > 200, 'a setting that is too low reads too hot');
  let was = -300; for (let e = 0.05; e <= 1; e += 0.05) { const r = reads(300, e, 0.95); assert.ok(r > was); was = r; } assert.ok(Number.isFinite(reads(-60, 0.05, 0.1, -40)));
});

test('every material that can be chosen has a surface, and every surface has two shares', () => {
  const base: MotorDesign = LOOK_MOTOR, of = (o: Partial<MotorDesign>) => skinsOf({ ...base, ...o }), ok = (o: Partial<MotorDesign>) => { for (const s of Object.values(of(o))) assert.ok(SURFACES[s]); };
  for (const caseMat of Object.keys(CASE_METALS)) ok({ caseMat }); for (const insert of Object.keys(INSERTS)) ok({ insert }); for (const coneMat of Object.keys(CONES)) ok({ coneMat }); for (const insul of Object.keys(INSULATION)) ok({ insul }); for (const closureMat of Object.keys(CLOSURES)) ok({ closureMat }); for (const paint of Object.keys(PAINTS)) ok({ paint });
  assert.equal(of({ caseMat: 'inconel' }).case, 'ni'); assert.equal(of({ caseMat: 'carbon' }).case, 'wound'); assert.equal(of({ paint: 'black' }).case, 'paint'); assert.equal(of({ paint: 'bare' }).case, 'steel'); assert.equal(of({ insert: 'tungsten' }).insert, 'tungsten'); assert.equal(of({ coneMat: 'sphen' }).cone, 'glassy'); assert.equal(of({ coneMat: 'cc' }).cone, 'cc');
  for (const [k, s] of Object.entries(SURFACES)) for (const f of [s.fresh, s.hot]) { for (const b of ['eye', 'camera'] as const) assert.ok(f[b] > 0 && f[b] < 1, k); for (const q of [f.eyeFrom, f.cameraFrom]) assert.ok(!q || SOURCES[q]); }
  const s = SURFACES.steel; assert.equal(emissivity(s, 'camera'), 0.21); assert.equal(emissivity(s, 'camera', 900), 0.75); assert.equal(changed(s, 425), 0.5);
});

test('temper colours: straw comes before blue, and titanium takes them later', () => {
  for (let i = 1; i < TEMPER.length; i++) assert.ok(TEMPER[i][0] > TEMPER[i - 1][0]); const at = (T: number) => TEMPER.find(([t]) => t === T)![1], straw = at(235), blue = at(295); assert.ok(straw[0] > 2 * straw[2]); assert.ok(blue[2] > 2 * blue[0]);
  const same = (skin: Skin, T: number) => { const [a, b] = temperOf(skin); return a + b * T; }; assert.equal(same('steel', 295), 295); assert.ok(same('ti', 295) < 195); near(same('ti', 370), 195, 1e-9); assert.deepEqual(temperOf('al'), [0, 0]);
});

test('paint turns brown, then black, then grey ash, and what stands on a case is gone before it gives light', () => {
  let was = 0; for (const [T] of SCORCH) { assert.ok(T > was); was = T; } const brown = SCORCH[SCORCH.length - 1][1], [[a, b, char], [c, d, ash]] = CHARRED, lum = (v: readonly number[]) => 0.3 * v[0] + 0.6 * v[1] + 0.1 * v[2]; assert.ok(brown[0] > 2 * brown[2]); assert.ok(a < b && b < c && c < d); assert.ok(lum(char) < 0.04 && lum(ash) > 1.5 * lum(char));
  for (const skin of ['paint', 'wound'] as const) assert.deepEqual(temperOf(skin), [0, -1]); assert.equal(SCORCH[0][0], TEMPER[0][0], 'one test for both in the shader'); assert.equal(skinsOf(LOOK_MOTOR).coat, 'paint'); assert.match(SCORCH_GLSL, /vec3 brownOf\(float T\)/); assert.match(SCORCH_GLSL, /vec3 scorched\(vec3 c, float T\)/); assert.doesNotMatch(SCORCH_GLSL, /NaN|undefined/);
  assert.ok(BURNT[0] > b && BURNT[0] < BURNT[1]); assert.ok(glow(BURNT[1] + 273)[0] * openTo(200, 4.3) < 0.02, 'under the floodlights of the night its light cannot be seen yet');
});

test('the page of the site has the same numbers and the same table', () => {
  const raw = text('src/content/docs/motor/transient-thermal.mdx'), page = raw.replace(/\s+/g, ' '), whole = (...a: Parameters<typeof reads>) => Math.round(reads(...a)); assert.ok(raw.includes('\n## What an infrared camera reads\n')); assert.ok(text('src/game/looktest.ts').includes('motor/transient-thermal/#what-an-infrared-camera-reads'));
  assert.ok(page.includes(`($\\varepsilon = 0.90$): the camera reads **${whole(100, 0.9, 0.95)} °C**`)); assert.ok(page.includes(`($\\varepsilon = 0.08$): the camera reads **${whole(100, 0.08, 0.95)} °C**`));
  assert.ok(page.includes(`Set 0.08 for the aluminium, and the camera reads ${whole(100, 0.08, 0.08)} °C. But if the real surroundings are at 30 °C and not at 20 °C, it reads **${whole(100, 0.08, 0.08, 30)} °C**.`)); assert.ok(page.includes(`the same error gives ${whole(100, 0.9, 0.9, 30)} °C.`));
  const mark = { henninger: 'a', richmond: 'b', branstetter: 'c', wilson: 'd', shurtz: 'e', taylor: 'f', gonzalez: 'g', adebayo: 'h' } as const, cell = (v: number, from?: keyof typeof SOURCES) => v.toFixed(2) + (from ? ` (${mark[from]})` : '');
  for (const [name, ...skins] of [['Aluminium, turned', 'al'], ['Aluminium with a conversion coat', 'alcoat'], ['Magnesium with a chromate coat', 'mg'], ['Steel, turned', 'steel'], ['Steel, dark from the furnace', 'furnace'], ['Stainless steel, turned', 'ss'], ['Inconel, turned', 'ni'], ['Titanium, turned', 'ti'], ['Tungsten, polished', 'tungsten'], ['Molybdenum, turned', 'moly'], ['Wound fibre under a coat of resin', 'wound'], ['Fine-grained graphite', 'fine'], ['Paint, any colour', 'paint'], ['Rubber insulation, carbon phenolic', 'rubber', 'phenolic'], ['Graphite', 'graphite']] as [string, ...Skin[]][])
    for (const k of skins) { const { fresh: f, hot: h } = SURFACES[k]; assert.ok(raw.includes(`| ${name} | ${cell(f.camera, f.cameraFrom)} | ${cell(h.camera, h.cameraFrom)} | ${cell(h.eye, h.eyeFrom)} |`), `${name}: ${cell(f.camera, f.cameraFrom)} ${cell(h.camera, h.cameraFrom)} ${cell(h.eye, h.eyeFrom)}`); }
  for (const s of Object.values(SOURCES)) assert.ok(page.replace(/[*]/g, '').includes(/NASA (?:RP|TN D|Memo)[- ][\dW-]+|SAND\d{4}-\d+J?|OSTI \d+/.exec(s)![0]), s);
  for (const t of [`by ${MARKS.weld.times} for rolled sheet and for a flow-formed case`, `by ${MARKS.lpbf.times} for a printed skin`]) assert.ok(page.includes(t), t); assert.equal(MARKS.flow.times, MARKS.weld.times);
});
