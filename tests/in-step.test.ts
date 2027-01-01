// The website and the game on it in step: every number that both hold is the same, but for the differences in APART, each with its reason; the same inputs give the same answers;
// what a card says of a price is true; and every link from the one to the other leads somewhere. A shared value that changes on one side only fails here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import GithubSlugger from 'github-slugger';
import orings from '../src/data/orings.json' with { type: 'json' };
import threads from '../src/data/threadref.json' with { type: 'json' };
import { GRADES, metricThread } from '../src/lib/bolts.ts';
import { shearAllow } from '../src/lib/closures.ts';
import { FIBRES, RESIN_RHO } from '../src/lib/composite.ts';
import { cumulativeCost } from '../src/lib/cost.ts';
import { MATERIALS } from '../src/lib/materials.ts';
import { RETENTION, retention } from '../src/lib/allowables.ts';
import { curveKey, hotShare } from '../src/lib/hotstrength.ts';
import { METHODS, pod } from '../src/lib/ndt.ts';
import { performance } from '../src/lib/grain.ts';
import { divergence, throatFilm, thrustCoefficient } from '../src/lib/nozzle.ts';
import { sizeCase } from '../src/lib/pv.ts';
import { surfaceCriticalDepth } from '../src/lib/lbb.ts';
import { SANDBOX, burnBackOf } from '../src/lib/game/contract.ts';
import { CASE, CLOSURE, HOT, HOUR, INSUL, PRICE, billOf, sizeOf } from '../src/lib/game/cost.ts';
import { bartz } from '../src/lib/game/heat.ts';
import { KNOCK_MOST, ROUTES, a90, chanceOf, flawStress, makeOf, realShare, tooThin } from '../src/lib/game/make.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { P_AMB, TERMS, caseRi, fire, nozzleLoss, propOf, strengths, type MotorDesign } from '../src/lib/game/motor.ts';
import { CHOICES } from '../src/lib/game/options.ts';
import { LARGE, alongFiring, atPressure, peak, solidModel, type SolidModel, type SolidState } from '../src/lib/game/plastic.ts';
import { RIG } from '../src/lib/game/record.ts';
import { STIFF, along } from '../src/lib/game/solidstuff.ts';
import { BOLT_AREA, BOLT_CLASS, CASE_METALS, CLOSURES, CONES, ELASTIC, FIBRE_E, INSERTS, INSULATION, LAYERS, SEALS, TOUGH, familyOf, isGame, taped, type Stock } from '../src/lib/game/stock.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';

const ROOT = join(import.meta.dirname, '..'), read = (f: string) => readFileSync(join(ROOT, f), 'utf8'), DOCS = 'src/content/docs';
const page = (slug: string) => ['.mdx', '.md'].map((x) => `${DOCS}/${slug}${x}`).find((f) => existsSync(join(ROOT, f)));
const lib = (n: string) => MATERIALS.find((m) => m.name === n) ?? assert.fail(`${n} is not in the library`);
type Value = number | string | boolean | undefined;

/** What differs on purpose, or waits for a new version of the contracts because it moves scores: the value of the game, the value of the site, and why. A pair that agrees again has to leave this list. Values marked `game` in stock.ts have their own test in game-stock. */
const APART: Record<string, [game: Value, site: Value, why: string]> = {
  'price of a motor ÷ metal, hours and tools': [2, 1, 'a shop asks for its rent, paperwork and profit: the owner asked for doubled prices, and everyone pays them'],
  'aluminium density for heat': [2800, 2810, 'rounded: 0.4%. It moves case temperatures a little, so it waits for the next version of the contracts'],
  'al density': [2800, 2810, 'rounded: 0.4%. It moves the mass of a closure, so it waits for the next version of the contracts'],
  'carbon density against the library': [1560, 1570, 'worked out from fibre and resin at 60% fibre, as the page on composite cases does'],
  'aramid density against the library': [1344, 1380, 'worked out from fibre and resin at 60% fibre, as the page on composite cases does'],
  'glass density against the library': [1956, 2000, 'worked out from fibre and resin at 60% fibre, as the page on composite cases does'],
  'class 8.8 above M16': [800, 830, 'one strength for every size, on the safe side. It moves the joint, so it waits for the next version of the contracts'],
  'thread shear ÷ tensile strength': [0.577, 0.6, 'the game takes von Mises, the closures page 0.6 of ultimate: 4% on the safe side. It moves the joint, so it waits for the next version of the contracts'],
  'outside pressure, MPa': [0.1013, 0.101325, 'rounded: 0.02%. It moves the thrust a little, so it waits for the next version of the contracts'],
  'history of the throat, share of its growth': [0.15, 0.1, 'a game value: a throat that waits until it is hot opens later than the law of the page'],
};
/** Case metals that keep another share of their strength in the game than on the site (hotstrength.ts), at a temperature that they may reach. The change moves contracts, so it waits. */
const HOT_APART = ['al2219', 'al6061', 'al7068', 'alli', 'aluminium', 'inconel', 'mg', 'ph174'];
const seen = new Set<string>(); let pairs = 0;
const same = (what: string, game: Value, site: Value, by = 1e-9) => {
  pairs++; const equal = game === site || (typeof game === 'number' && typeof site === 'number' && Math.abs(game - site) <= by * Math.abs(site)), a = APART[what];
  if (!a) return assert.ok(equal, `${what}: the game has ${game} and the site ${site}. Correct the wrong side, or say in APART why they differ`);
  seen.add(what); assert.ok(!equal, `${what}: both sides agree now, so take it out of APART`); assert.deepEqual([game, site], a.slice(0, 2), what);
};

test('materials: density, strength, stiffness, toughness, heat and price', () => {
  const price = { CASE_METALS: (k: string) => CASE[k][0], CLOSURES: (k: string) => CLOSURE[k][0], INSERTS: (k: string) => HOT[k][0], CONES: (k: string) => HOT[k][0], INSULATION: (k: string) => INSUL[k][0] };
  type Any = Stock & { lib?: string; look?: string; rho?: number; uts?: number; maxT?: number; char?: number; erosion?: number; heat: { k: number; cp: number; rho: number } };
  for (const [table, list] of Object.entries({ CASE_METALS, CLOSURES, INSERTS, CONES, INSULATION })) for (const [k, m] of Object.entries(list) as [string, Any][]) {
    if (!m.lib) continue; const q = lib(m.lib), at = `${table} ${k}`, own = (p: string, v: Value, w: Value) => { if (v !== undefined && !isGame(m, p)) same(`${at} ${p}`, v, w); };
    if (m.rho) { same(`${at} density`, m.rho, q.rho); same(k === 'aluminium' ? 'aluminium density for heat' : `${at} density for heat`, m.heat.rho, q.rho); } else same(table === 'CLOSURES' && k === 'al' ? 'al density' : `${at} density`, m.heat.rho, q.rho);
    if (m.uts) same(`${at} strength`, m.uts, m.look === 'wound' ? taped(q.Ftu!) : q.Ftu); own('k', m.heat.k, q.k); own('cp', m.heat.cp, q.cp); own('maxT', m.maxT, q.maxT); own('char', m.char, q.tPyro); own('erosion', m.erosion, q.erosion); same(`${at} price`, price[table as keyof typeof price](k), q.price);
    const e = ELASTIC[k], t = table === 'CASE_METALS' ? TOUGH[k] : undefined; if (e) { same(`${at} E`, e.E, q.E); same(`${at} ν`, e.nu, q.nu); same(`${at} yield`, e.fy, q.Fty); }
    if (t) { same(`${at} yield for a flaw`, t.fty, q.Fty); same(`${at} toughness`, t.kic, q.kic); same(`${at} E for a flaw`, t.E, q.E); same(`${at} ν for a flaw`, t.nu, q.nu); same(`${at} expansion`, t.alpha, q.alpha); same(`${at} weld`, t.weld, q.weldable); same(`${at} machinability`, t.cut, q.machinability); same(`${at} family`, familyOf(k), q.family); }
  }
  assert.ok(pairs > 350, `${pairs}`);
});
test('wound cases: fibre and resin of the page on composite cases', () => {
  for (const [k, f] of [['carbon', 't700'], ['t800', 't800'], ['aramid', 'aramid'], ['glass', 's2']]) { const q = FIBRES.find((v) => v.key === f)!; same(`${k} fibre strength`, LAYERS[k].fibre, q.strength); same(`${k} fibre E`, FIBRE_E[k], q.E * 1000); same(`${k} density`, CASE_METALS[k].rho, Math.round(1000 * (0.6 * q.rho + 0.4 * RESIN_RHO))); }
  for (const [k, n] of [['carbon', 'Carbon/epoxy, filament-wound case (hoop)'], ['aramid', 'Aramid/epoxy (Kevlar)'], ['glass', 'S-glass/epoxy']]) same(`${k} density against the library`, CASE_METALS[k].rho, lib(n).rho);
  same('carbon price', CASE.carbon[0], lib('Carbon/epoxy, filament-wound case (hoop)').price); // the library has no T800 case and no price for aramid and glass, so those three are the game's
});
test('seals, bolts and threads', () => {
  for (const [k, s] of Object.entries(SEALS)) { const q = orings.compounds.find((v) => v.code === s.code) ?? assert.fail(`${k} has no compound of the O-ring page`); same(`${k} coldest`, s.min, q.tMin); same(`${k} hottest`, s.max, q.tMax); }
  const pitch: Record<string, number> = { 42: 4.5, 48: 5, 56: 5.5 }; // coarse threads that the table of proof loads does not reach
  for (const [d, A] of Object.entries(BOLT_AREA)) { const q = threads.proofLoads.find((r) => r.d === +d); if (q) same(`M${d} stress area`, A, q.As); else same(`M${d} stress area`, A, metricThread(`M${d}`, +d, pitch[d]).As, 0.004); }
  for (const [c, Rm] of Object.entries(BOLT_CLASS)) same(`class ${c}`, Rm, GRADES.find((g) => g.key === c)!.Rm); same('class 8.8 above M16', BOLT_CLASS['8.8'], GRADES.find((g) => g.key === '8.8L')!.Rm);
  assert.match(read('src/lib/game/motor.ts'), /\(0\.577 \* Math\.min\(d\.uts, closureOf\(d\)\.uts\)/); same('thread shear ÷ tensile strength', 0.577, shearAllow({ uts: 1, yield: 1 }).u);
});
test('strength when hot: the game keeps its older curves until its contracts change, and only these metals differ from the site', () => {
  const T = [100, 150, 200, 300, 400, 500], off: string[] = []; for (const [k, m] of Object.entries(CASE_METALS)) { if (!m.lib || m.look === 'wound') continue; const fam = familyOf(k), own = fam === 'mg' ? 'al' : fam, site = curveKey(m.lib, lib(m.lib).family); if (T.some((t) => t <= (m.maxT ?? 0) && Math.abs(retention(own, t) - hotShare(site, t)) > 0.02)) off.push(k); }
  assert.deepEqual(off.sort(), HOT_APART.slice().sort()); assert.ok(RETENTION.steel && RETENTION.ti);
  for (const f of ['steel', 'ti']) for (const t of T) same(`${f} at ${t} °C`, retention(f, t), hotShare(f, t));
});
test('making and inspecting: tolerances, depths that are found, seams, learning and the price of an hour', () => {
  for (const wall of [1, 1.4, 3]) for (const e of ['ut', 'rt'] as const) { const q = METHODS.find((m) => m.key === e)!.depth(wall)!; same(`${e} depth at ${wall} mm`, a90(e, wall), q); for (const a of [0.3, 0.8, 1.6]) same(`${e} chance for ${a} mm at ${wall} mm`, chanceOf(e, { a, open: false } as Parameters<typeof chanceOf>[1], wall), pod(a, q, 0.4)); }
  assert.match(read(`${DOCS}/make/ndt.mdx`), /\$a_\{90\} = 0\.76\$ mm and \$\\sigma = 0\.4\$/); // the spread that the line above holds the game to
  const eta = /ETA: Record<Look, number> = (\{.*?\});/.exec(read('src/lib/game/make.ts'))![1], seam = /\| Single-welded with a backing strip left in \| ([\d.]+) \| [\d.]+ \| ([\d.]+) \|/.exec(read(`${DOCS}/make/welding.mdx`))!; same('seam with full X-ray', +/rt: ([\d.]+)/.exec(eta)![1], +seam[1]); same('seam with none', +/none: ([\d.]+)/.exec(eta)![1], +seam[2]);
  same('strength left after a knock', 1 - KNOCK_MOST, +/\| Barely visible impact damage \(BVID\) \| ([\d.]+) \|/.exec(read(`${DOCS}/motor/composite-cases.mdx`))![1]);
  same('£ for an hour', HOUR, +/cycle time at £(\d+)\/h/.exec(read(`${DOCS}/make/cost.mdx`))![1]); same('£ for an hour, calculator', HOUR, +/name="rate"[^>]*value="(\d+)"/.exec(read('src/components/CostCalc.astro'))![1]); same('price of a motor ÷ metal, hours and tools', PRICE, 1);
  // the routes learn at the rates of the cost page: 80 to 85% by hand and 90 to 95% on machines, and what is part of each lies between. A print does not learn by its count: a game value
  assert.match(read(`${DOCS}/make/cost.mdx`), /80–85% for/); for (const k of ['weld', 'flow', 'bar', 'wound'] as const) assert.ok(ROUTES[k].lr >= 0.8 && ROUTES[k].lr <= 0.95, k); for (const k of ['lpbf', 'waam'] as const) assert.ok(ROUTES[k].lr > 0.95 && ROUTES[k].lr < 1, k);
  assert.ok(Math.abs(cumulativeCost(100, 2, 0.85) - 185) < 1e-9);
});
test('the test stand: the errors of the calculator for static firing', () => {
  const calc = read('src/components/FiringCalc.astro'), at = (n: string) => +(new RegExp(`name="${n}"[^>]*value="([\\d.]+)"`).exec(calc) ?? assert.fail(n))[1];
  for (const [what, game, site] of [['load cell, kN/mm', RIG.kCell, at('kc')], ['structure, kN/mm', RIG.kFrame, at('ks')], ['mount, kg', RIG.mount, at('mm')], ['error of thrust', RIG.uF, at('uF') / 100], ['error of pressure', RIG.uP, at('up') / 100], ['error of mass, kg', RIG.uMass, at('um')], ['error of throat, mm', RIG.uThroat, at('ud')], ['error of web, mm', RIG.uWeb, at('uw')], ['history of the throat, share of its growth', RIG.uHistory, at('ue') / 100], ['outside pressure, MPa', P_AMB, at('pa')]] as [string, number, number][]) same(what, game, site);
});
test('the grain: strain, moduli and fracture energy of the pages about it', () => {
  const make = read('src/lib/game/make.ts'), grain = read(`${DOCS}/motor/propellant-grain.mdx`), flaws = read(`${DOCS}/make/grain-flaws.mdx`), one = (r: RegExp, t: string) => +(r.exec(t) ?? assert.fail(String(r)))[1];
  same('relaxed modulus, MPa', one(/openingStress\(([\d.]+),/, make), one(/relaxed modulus of ([\d.]+) MPa/, grain)); same('bulk modulus, MPa', one(/axial, p, (\d+)\)/, make), 1000 * one(/bulk modulus of ([\d.]+) GPa/, grain));
  same('stress-free temperature, °C', one(/Math\.min\(0, b\.cold - (\d+)\)/, make), one(/stress-free temperature is (\d+) °C/, grain)); same('modulus at a cold ignition, MPa', one(/E = (\d+) \* Math\.exp/, make), one(/cold ignition of (\d+) MPa/, flaws)); same('fracture energy, J/m²', one(/E, (\d+)\);/, make), one(/fracture energy of (\d+) J\/m²/, flaws));
});

test('the same motor on both sides: pressure, burn time, stress, burst, thrust, heat, the critical flaw and the cost of a case', () => {
  const near = (a: number, b: number, by: number, say: string) => assert.ok(Math.abs(a / b - 1) <= by, `${say}: the game ${a}, the site ${b}`);
  for (const key of ['work', 'shop', 'giant', 'pencil']) {
    const d: MotorDesign = buildTemplate(TEMPLATES.find((t) => t.key === key)!), p = propOf(d), bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true, erosion: 0, wear: 0, off: TERMS }, bb), q = performance(bb, { a: p.a, n: p.n, rhoP: p.rhoP, cStar: p.cStar }, d.throatD, 1.5), top = Math.max(...f.frames.map((v) => v.p));
    near(top, q.pMax, 0.005, `${key} peak`); near(f.burnTime, q.burnTime, 0.02, `${key} burn time`);
    const v = f.frames[Math.floor(f.frames.length / 3)], cf = thrustCoefficient(p.gamma, (d.exitD / v.throat) ** 2, v.p, P_AMB, divergence(d.contour ? 15 : d.coneDeg)).cf, lost = nozzleLoss(d); near(v.F / v.p / ((Math.PI * v.throat ** 2) / 4) / (1 - lost.particles - lost.wall), cf, 0.006, `${key} thrust coefficient, without the losses to particles and wall that only the game takes off`);
    near(bartz(v.p, v.throat, p), throatFilm(v.p, v.throat, { gamma: p.gamma, cStar: p.cStar, tFlame: p.tFlame }), 1e-6, `${key} film at the throat`);
    const k = d.caseMat ?? 'd6ac', m = lib(CASE_METALS[k].lib ?? assert.fail(`${key}: is not a metal case`)), ri = caseRi(d), c = sizeCase({ idMm: 2 * ri, meop: f.peak, proofFactor: 1.1, burstFactor: 1.5, weldEff: d.jointEff, lengthMm: d.grainLength, dome: 'ellip2', tMm: d.wall, material: { uts: d.uts, yield: m.Fty!, density: d.caseRho / 1000, kic: m.kic } });
    near(Math.max(...f.frames.map((w) => w.hoop)), c.hoopMeop, 0.002, `${key} hoop stress`); near(strengths(d).case, c.predictedBurst!, 0.002, `${key} burst`);
    // a flaw as deep as the page's critical one fails the game's case at the same stress, or a little earlier, because the game looks at its ends and at the metal under it too
    const route = makeOf(d).route, kic = m.kic! * ROUTES[route].tough, a = surfaceCriticalDepth(c.hoopMeop, 0.4, d.wall, kic)!; if (a < 0.95 * d.wall) { const s = flawStress(a, 0.4, d.wall, ri, d.uts * realShare(k, route), kic); assert.ok(s <= 1.002 * c.hoopMeop && s > 0.93 * c.hoopMeop, `${key} critical flaw of ${a} mm: ${s} for ${c.hoopMeop}`); }
    if (!ROUTES[route].buy) continue; // a bar is bought by its own size, not by the mass of the case
    // the case: metal, work that is learnt and tools, by the page's sums
    const g = fire(d, { tempC: 20, holds: true }, bb), kg = massOf(d, g.propMass).parts, bill = billOf(d, kg, g.propMass, 12).rows[0], q12 = ROUTES[route], work = q12.work * CASE[k][1] * sizeOf(d) * tooThin(d, route); near(bill.each + bill.once / 12, PRICE * (kg.case * q12.buy * m.price! + cumulativeCost(work, 12, q12.lr) / 12 + (q12.tool * (d.caseOd / 200) * (0.5 + 0.5 * CASE[k][1])) / 12), 0.002, `${key} cost of a case`);
  }
});

test('the cards say of a price what the library says', () => {
  const said = (k: string, v: string) => { const o = CHOICES.find((c) => c.key === k)!.options.find((x) => x.v === v)!; return `${o.why} ${o.price}`; }, R = (a: string, b: string) => lib(a).price! / lib(b).price!;
  const dear = R('Al 7068-T6511', 'Al 7075-T6'); assert.ok(dear > 1.45 && dear < 1.65); for (const k of ['caseMat', 'closureMat']) assert.match(said(k, 'al7068'), /Half as dear again as 7075/);
  const wcu = R(INSERTS.wcu.lib!, INSERTS.tungsten.lib!); assert.ok(wcu > 0.8 && wcu < 1); assert.match(said('insert', 'wcu'), /Nearly as dear as tungsten/);
  assert.equal(Object.values(CONES).reduce((a, m) => (lib(m.lib!).price! < lib(a.lib!).price! ? m : a)), CONES.gphen); assert.match(said('coneMat', 'cotton'), /cheap by the kilogram/); assert.match(said('coneMat', 'gphen'), /^Cheap/);
  for (const [k, T] of [['epdm', SEALS.epdm.min], ['nbr', SEALS.nbr.min], ['vmq', SEALS.vmq.min], ['vmq', SEALS.vmq.max], ['fkm', SEALS.fkm.min], ['nbr', SEALS.nbr.max], ['hnbr', SEALS.hnbr.max], ['fvmq', SEALS.fvmq.min], ['ffkm', SEALS.ffkm.min], ['ffkm', SEALS.ffkm.max]] as [string, number][]) assert.ok(said('sealMat', k).includes(`${T}`.replace('-', '−')), `${k} ${T}`);
});

test('every link leads somewhere: the pages and sections that the game names, and the game from the pages', () => {
  const files = ['src/lib/game', 'src/game', 'src/pages/game'].flatMap((d) => (readdirSync(join(ROOT, d), { recursive: true }) as string[]).filter((f) => /\.(ts|astro)$/.test(f)).map((f) => `${d}/${f}`)), areas = readdirSync(join(ROOT, DOCS), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  const slug = new RegExp(`['"\`}]((?:${areas.join('|')})/[a-z0-9-]+)/?(?:#([a-z0-9-]+))?(?=['"\`])`, 'g'), ids = (s: string) => { const g = new GithubSlugger(); return [...read(page(s)!).replace(/```[\s\S]*?```/g, '').matchAll(/^#{2,4} (.+)$/gm)].map((h) => g.slug(h[1].trim())); }; let n = 0;
  for (const f of files) for (const [, s, a] of read(f).matchAll(slug)) { if (/^start\/|\.(ts|js|svg)$/.test(s)) continue; n++; assert.ok(page(s), `${f}: ${s} is no page`); if (a) assert.ok(ids(s).includes(a), `${f}: ${s} has no section #${a}`); }
  assert.ok(n > 200, `${n} links read`); for (const c of CHOICES) if (c.page) assert.ok(page(c.page), `${c.key}: ${c.page}`);
  assert.ok(ids('motor/propellant').concat(ids('motor/propellant-grain')).includes(/'#(temperature-[a-z0-9-]+)'/.exec(read('src/game/callhelp.ts'))![1]));
  assert.ok(existsSync(join(ROOT, 'src/pages/game/index.astro'))); const to = (readdirSync(join(ROOT, DOCS), { recursive: true }) as string[]).filter((f) => /\.mdx?$/.test(f)).flatMap((f) => [...read(`${DOCS}/${f}`).matchAll(/\]\(((?:\.\.\/)+game\/[^)]*)\)/g)].map((m) => [f, m[1]])); assert.ok(to.length >= 6);
  for (const [f, l] of to) assert.equal(l.split('?')[0].split('#')[0], '../'.repeat(f.replace(/\/?index\.mdx?$/, '').split('/').length) + 'game/', `${f}: ${l}`);
});
test('no difference in the list is stale, and each has its reason', () => {
  for (const [k, [, , why]] of Object.entries(APART)) { assert.ok(seen.has(k), `${k} is compared nowhere`); assert.ok(why.length > 15, k); }
  console.log(`${pairs} pairs, ${seen.size} apart on purpose or waiting`);
});

test('the pages that explain the stress view quote the solver', () => { // a number there comes from a run of the model, so a change of the model has to change the page as well
  const firing = (d: MotorDesign, count: number): [SolidModel, SolidState[]] => { const m = solidModel(d)!, g = alongFiring(m, fire(d, { tempC: 20, holds: true }, burnBackOf(d)), { count }); let r = g.next(); while (!r.done) r = g.next(); return [m, r.value]; };
  const says = (slug: string, ...bits: string[]) => { const t = read(page(slug)!).replace(/\s+/g, ' '); for (const b of bits) assert.ok(t.includes(b), `${slug} no longer says “${b}”`); }, near = (v: number, want: number, by: number, what: string) => assert.ok(Math.abs(v - want) <= by, `${what}: the page has ${want} and the model ${v}`);
  assert.equal(LARGE, 0.02); says('verify/fea-and-test', 'above a plastic strain of approximately 2%');
  says('verify/fea-cards', 'After 30 minutes at 200 °C, aluminium 7075-T6 keeps approximately 80% of its modulus, but only 57% of its yield strength'); near(along(STIFF.al7, 200), 0.8, 0.02, 'stiffness of 7075 at 200 °C'); near(hotShare('al', 200, 'y'), 0.57, 0.005, 'yield strength of 7075 at 200 °C');
  { says('verify/fea-and-test', 'at 14.2 MPa. The front dome had 0.19% of plastic strain in the firing and 0.34% in the pressure test'); const [m, all] = firing({ ...SANDBOX, throatD: 36 }, 36), top = all.reduce((a, b) => (b.p > a.p ? b : a)), pc = (s: SolidState) => 100 * peak(m, s, 'plastic', 'front dome')!.value; near(top.p, 14.2, 0.1, 'pressure'); near(pc(top), 0.19, 0.01, 'firing'); near(pc(atPressure(m, top.p)), 0.34, 0.01, 'pressure test'); }
  says('motor/nozzle', '31 MPa of tension at the outside, 1.6 s after ignition | 29% in the burn, at the highest pressure. Approximately 26% five minutes later', '25 MPa of tension at the outside, 2 s after ignition | 22% in the burn. Approximately 87% two minutes later, at 230 °C', 'It yields in the first second. Its plastic strain grows to 0.6% at the end of the burn | 30% in the burn. Approximately 33% five minutes later');
  for (const [key, insert, mpa, when, burn, share, later] of [['work', 'graphite', 31, 1.6, 8.7, 0.29, 0.26], ['shop', 'graphite', 25, 2, 4.3, 0.22, 0.87], ['work', 'tungsten', 0, 0, 8.7, 0.3, 0.33]] as const) {
    const d = { ...buildTemplate(TEMPLATES.find((t) => t.key === key)!), insert } as MotorDesign, [m, all] = firing(d, 24), hot = all.filter((s) => s.when === 'burn'), what = `${key}, ${insert}`, most = (q: 'use' | 'principal' | 'plastic' | 'temp', part: string, of: SolidState[]) => of.map((s) => ({ t: s.t, ...peak(m, s, q, part)! })).reduce((a, b) => (b.value > a.value ? b : a)); near(hot.at(-1)!.t, burn, 0.05, `${what}: burn`);
    near(most('use', 'aft closure', hot).value, share, 0.012, `${what}: housing in the burn`); const after = most('use', 'aft closure', all.filter((s) => s.when === 'after' && s.t > burn + 30)); near(after.value, later, 0.02, `${what}: housing later`); near((after.t - burn) / 60, key === 'shop' ? 2 : 5, 0.5, `${what}: minutes after the burn`);
    if (insert === 'tungsten') { near(100 * most('plastic', 'throat insert', all).value, 0.6, 0.05, `${what}: strain of the insert`); assert.ok(hot.some((s) => s.t < 1 && peak(m, s, 'plastic', 'throat insert')!.value > 1e-3), 'it yields in the first second'); } else { const p = most('principal', 'throat insert', hot); near(p.value, mpa, 0.5, `${what}: tension of the insert`); near(p.t, when, 0.15, `${what}: its moment`); assert.equal(p.side, 'outside'); assert.ok(p.t < burn / 2); }
    if (key === 'shop') near(most('temp', 'aft closure', all).value, 230, 5, 'temperature of the housing'); assert.equal(most('plastic', 'aft closure', all).value, 0, 'the page says of no housing that it yields');
  }
});
