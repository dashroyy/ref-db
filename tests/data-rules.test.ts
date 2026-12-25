// The tables that follow a rule, worked out again from the rule: every row, not a sample. A value that somebody mistypes, or
// a row that slips by one, fails here. The rules are the formulas that the standards print next to their tables.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import R from '../src/data/threadref.json' with { type: 'json' };
import ISO965 from '../src/data/iso965.json' with { type: 'json' };
import PIPE from '../src/data/pipethreads.json' with { type: 'json' };
import AS568 from '../src/data/as568.json' with { type: 'json' };
import O from '../src/data/oringref.json' with { type: 'json' };
import { THREAD_DB } from '../src/lib/threaddb.ts';
import { THREAD_TABLES } from '../src/lib/threadtables.ts';

type Any = Record<string, any>;
const near = (got: number, want: number, tol: number, msg: string) => assert.ok(Math.abs(got - want) <= tol + 1e-9, `${msg}: ${got}, the rule gives ${+want.toFixed(5)}`);
/** An inch size as a number: "1 1/4", "#10" (0.060 + 0.013 per number), "10-32" of a bolt table. */
const inch = (s: string) => s.startsWith('#') ? 0.06 + 0.013 * +s.slice(1) : s.split(' ').reduce((a, x) => a + (x.includes('/') ? +x.split('/')[0] / +x.split('/')[1] : +x), 0);
const sig3 = (x: number) => { const e = 10 ** (2 - Math.floor(Math.log10(x))); return Math.round(x * e) / e; };
/** Steps of the R40 series of preferred numbers between two values: ISO 965-1 rounds its tolerances to this series. */
const steps = (a: number, b: number) => Math.abs(40 * Math.log10(a / b));

test('ISO 965-1: every crest and pitch tolerance follows its formula to the rounding of the R40 series', () => {
  // the standard smooths some values of its table: they are more than one step from the formula, and a second table agrees with them
  let n = 0, far = 0;
  const cmp = (got: number | undefined, f: number, msg: string) => {
    if (got === undefined) return;
    const k = steps(got, f); n++; if (k > 1) far++;
    assert.ok(k < 2.6, `${msg}: ${got} µm, the formula gives ${f.toFixed(1)}`);
  };
  for (const r of ISO965.crest as Any[]) {
    const P = r.P, Td6 = 180 * P ** (2 / 3) - 3.15 / Math.sqrt(P), TD6 = P <= 0.8 ? 433 * P - 190 * P ** 1.22 : 230 * P ** 0.7;
    for (const [g, k] of [['4', 0.63], ['6', 1], ['8', 1.6]] as const) cmp(r.Td?.[g], k * Td6, `Td${g} P${P}`);
    for (const [g, k] of [['4', 0.63], ['5', 0.8], ['6', 1], ['7', 1.25], ['8', 1.6]] as const) cmp(r.TD1?.[g], k * TD6, `TD1 ${g} P${P}`);
    for (const [p, a] of [['e', 50], ['f', 30], ['g', 15]] as const) if (r[p] !== undefined) near(r[p], a + 11 * P, Math.max(2, (P < 0.7 ? 0.1 : 0.04) * (a + 11 * P)), `deviation ${p} P${P}`);
  }
  for (const r of ISO965.pitch as Any[]) {
    const b = 90 * r.P ** 0.4 * Math.sqrt(r.over * r.upTo) ** 0.1, id = `over ${r.over} to ${r.upTo}, P${r.P}`;
    for (const [g, k] of [['3', 0.5], ['4', 0.63], ['5', 0.8], ['6', 1], ['7', 1.25], ['8', 1.6], ['9', 2]] as const) cmp(r.Td2[g], k * b, `Td2 ${g} ${id}`);
    for (const [g, k] of [['4', 0.85], ['5', 1.06], ['6', 1.32], ['7', 1.7], ['8', 2.12]] as const) cmp(r.TD2[g], k * b, `TD2 ${g} ${id}`);
  }
  assert.ok(n > 650, `${n} values`); assert.ok(far <= 25, `${far} values are more than one step from the formula`);
});

test('each thread of the library: pitch diameter and stress area from the size and the pitch', () => {
  for (const t of THREAD_DB) {
    if (!['M', 'MJ', 'UNC', 'UNF', 'UNEF', 'UN'].includes(t.family)) continue;
    near(t.d2, t.d - 0.649519 * t.P, 0.0011, `${t.key} pitch diameter`);
    if (t.family !== 'MJ') near(t.As, Math.PI / 4 * (t.d - (t.tpi ? 0.9743 : 0.938194) * t.P) ** 2, 0.002 * t.As, `${t.key} stress area`); // ASME B1.1 and ISO 898-1 use different factors
    if (t.tpi) near(t.P * t.tpi, 25.4, 1e-3, `${t.key} pitch`);
  }
});

test('power threads: trapezoidal, Acme, stub Acme and buttress from their profiles', () => {
  const ac = new Map((R.trapProfile as Any[]).map((r) => [r.P, r.ac]));
  for (const r of R.trapSizes as Any[]) {
    const k = `Tr${r.d}x${r.P}`, a = ac.get(r.P);
    near(r.d2, r.d - r.P / 2, 5e-4, `${k} d2`); near(r.D4, r.d + 2 * a, 5e-4, `${k} D4`); near(r.d3, r.d - r.P - 2 * a, 5e-4, `${k} d3`); near(r.D1, r.d - r.P, 5e-4, `${k} D1`);
  }
  // the deviations c and e are table values: farther from the basic size for a larger pitch, and c farther than e
  (R.trapDev as Any[]).forEach((r, i, a) => { assert.ok(r.es_c < r.es_e && r.es_e < 0, `Tr P${r.P}`); if (i) assert.ok(r.es_c < a[i - 1].es_c && r.es_e < a[i - 1].es_e, `Tr P${r.P}`); });
  for (const r of R.trapCrest as Any[]) {
    assert.ok(steps(r.TD1_4H, 0.63 * 230 * r.P ** 0.7) < 1, `Tr 4H P${r.P}`);
    assert.ok(steps(r.Td_4h, 0.63 * (180 * r.P ** (2 / 3) - 3.15 / Math.sqrt(r.P))) < 1, `Tr 4h P${r.P}`);
  }
  for (const [rows, ks] of [[R.trapTd2, { 7: 1.25, 8: 1.6, 9: 2 }], [R.trapTD2, { 7: 1.7, 8: 2.12, 9: 2.65 }]] as [Any[], Any][])
    for (const r of rows) for (const g in ks) if (r[g]) assert.ok(steps(r[g], ks[g] * 90 * r.P ** 0.4 * Math.sqrt(r.over * r.upTo) ** 0.1) < 1.3, `Tr grade ${g}, over ${r.over}, P${r.P}`);
  for (const r of R.acme as Any[]) {
    const p = 1 / r.tpi; near(r.D, inch(r.size), 1e-6, r.size); near(r.d2, r.D - p / 2, 6e-5, `Acme ${r.size} d2`); near(r.d1, r.D - p, 6e-5, `Acme ${r.size} d1`); near(r.h, p / 2, 6e-5, `Acme ${r.size} h`);
    near(r.pdTol2G, 0.03 * Math.sqrt(p) + 0.006 * Math.sqrt(r.D), 6e-5, `Acme ${r.size} tolerance`); near(r.allowance2G, 0.008 * Math.sqrt(r.D), 5e-4, `Acme ${r.size} allowance`);
  }
  // the allowance of Acme threads is a step for each range of sizes, so 5/16 and 7/16 differ a little from the formula
  for (const r of R.stub as Any[]) { const p = 1 / r.tpi; near(r.d2, r.D - 0.3 * p, 6e-5, `stub ${r.size} d2`); near(r.d1, r.D - 0.6 * p, 6e-5, `stub ${r.size} d1`); near(r.pdTol, 0.03 * Math.sqrt(p) + 0.006 * Math.sqrt(r.D), 6e-5, `stub ${r.size} tolerance`); }
  for (const r of R.buttress as Any[]) { const k = `S${r.d}x${r.P}`; near(r.d2, r.d - 0.75 * r.P, 6e-4, `${k} d2`); near(r.D1, r.d - 1.5 * r.P, 6e-4, `${k} D1`); near(r.d3, r.d - 1.735534 * r.P, 8e-4, `${k} d3`); }
});

test('British threads: BSW, BSF and BA from the Whitworth and the BA profile', () => {
  for (const r of R.bsw as Any[]) { near(r.D, inch(r.size), 6e-5, `${r.size} BSW`); near(r.effective, r.D - 0.640327 / r.tpi, 1.1e-4, `${r.size} BSW effective`); near(r.minor, r.D - 1.280654 / r.tpi, 1.1e-4, `${r.size} BSW core`); }
  for (const r of R.bsf as Any[]) { const D = inch(r.size); near(r.effective_mm, 25.4 * (D - 0.640327 / r.tpi), 2.6e-3, `${r.size} BSF effective`); near(r.minor_mm, 25.4 * (D - 1.280654 / r.tpi), 4.5e-3, `${r.size} BSF core`); }
  // BA: pitch 0.9^n mm, diameter 6·p^1.2, each rounded to two figures
  const two = (x: number) => { const e = 10 ** (1 - Math.floor(Math.log10(x))); return Math.round(x * e) / e; };
  for (const r of R.ba as Any[]) { const P = 0.9 ** r.no, D = two(6 * P ** 1.2); near(r.P_mm, P, 5.1e-3, `${r.no} BA`); near(r.effective_mm, D - 0.6 * two(P), 7.6e-3, `${r.no} BA effective`); near(r.minor_mm, D - 1.2 * two(P), 7.6e-3, `${r.no} BA core`); }
});

test('tap drills: the thread depth is that of the drill, and the drill is inside the minor diameter limits or the note says so', () => {
  const TD1 = new Map((ISO965.crest as Any[]).map((r) => [r.P, r.TD1]));
  for (const r of R.drillMetric as Any[]) {
    near(r.percent, 100 * (r.d - r.drill) / (1.299038 * r.P), 0.6, `${r.thread} depth`);
    const min = r.d - 1.082532 * r.P; assert.ok(r.drill >= min && r.drill <= min + TD1.get(r.P)['6'] / 1000, `${r.thread}: drill ${r.drill} is outside 6H`);
  }
  let small = 0;
  for (const r of R.drillInch as Any[]) for (const x of r.drills) {
    const D = inch(r.size), min = D - 1.082532 / r.tpi; near(x.percent, 100 * (D - x.d) * r.tpi / 1.299038, 1.01, `${r.size}-${r.tpi} ${x.drill}`);
    if (/^\d+( \d+)?\/\d+$/.test(x.drill ?? '')) near(x.d, inch(x.drill), 1.1e-4, `${r.size}-${r.tpi} ${x.drill}`);
    if (x.d < min - 5e-5) { small++; assert.ok(x.percent > 83, `${r.size}-${r.tpi} ${x.drill} is under the least minor diameter, and its depth does not show it`); }
  }
  assert.ok(small > 0); assert.match(THREAD_TABLES.find((t) => t.key === 'drilli')!.notes!.join(' '), /above 83% .*smaller than the least minor diameter/);
});

test('holes for wire inserts: the basic diameters from the profile', () => {
  for (const r of R.stiMetric as Any[]) { near(r.D1min, r.d + 0.216506 * r.P, 1.1e-3, `${r.thread} minor`); near(r.D2min, r.d + 0.649519 * r.P, 1.1e-3, `${r.thread} pitch`); assert.ok(r.D2min < r.D2max4H && r.D2max4H < r.D2max5H, r.thread); }
  for (const r of R.stiInch as Any[]) { const D = inch(r.size), k = `${r.size}-${r.tpi}`; near(r.D, D, 1e-6, k); near(r.D1min, D + 0.216506 / r.tpi, 1.6e-4, `${k} minor`); near(r.D2min, D + 0.649519 / r.tpi, 1.1e-4, `${k} pitch`); assert.ok(r.D2min < r.D2max3B && r.D2max3B < r.D2max2B, k); }
});

test('pipe threads: the diameters and gauge lengths follow the profile, and the two files agree', () => {
  for (const r of [...R.G, ...R.R] as Any[]) { const h = +(0.640327 * 25.4 / r.tpi).toFixed(3); near(r.d2, r.d - h, 1.1e-3, `${r.size} d2`); near(r.d1, r.d - 2 * h, 1.1e-3, `${r.size} d1`); }
  for (const r of R.R as Any[]) { const p = 25.4 / r.tpi; near(r.T1half, r.T1turns * p, 0.051, `R ${r.size} T1/2`); near(r.gaugeMax - r.gauge, r.T1half, 0.051, `R ${r.size} gauge max`); near(r.gauge - r.gaugeMin, r.T1half, 0.051, `R ${r.size} gauge min`); near(r.usefulNom, r.gauge + r.fitting, 0.051, `R ${r.size} useful`); near(r.RpTol, r.T2turns * p / 16, 1e-3, `Rp ${r.size}`); }
  for (const r of R.NPT as Any[]) { const p = 1 / r.tpi, E0 = r.D - (0.05 * r.D + 1.1) * p, L2 = (0.8 * r.D + 6.8) * p; near(r.E0, E0, 1.1e-5, `NPT ${r.size} E0`); near(r.L2, L2, 1.1e-5, `NPT ${r.size} L2`); if (r.L1) near(r.E1, E0 + r.L1 / 16, 1.1e-5, `NPT ${r.size} E1`); }
  const by = (rows: Any[]) => new Map(rows.map((r) => [r.size, r])), G = by(R.G), T = by(R.R), N = by(R.NPT);
  for (const r of PIPE.G as Any[]) { const q = G.get(r.size)!; for (const k of ['tpi', 'P', 'd', 'd2', 'd1']) assert.equal(r[k], q[k], `G ${r.size} ${k}`); near(r.dmin, q.d - q.Td, 6e-4, `G ${r.size}`); near(r.d2minA, q.d2 - q.Td2A, 6e-4, `G ${r.size} A`); near(r.d2minB, q.d2 - q.Td2B, 6e-4, `G ${r.size} B`); }
  for (const r of PIPE.R as Any[]) { const q = T.get(r.size)!; assert.deepEqual([r.tpi, r.d, r.d2, r.d1, r.a, r.t1, r.t2turns, r.rp], [q.tpi, q.d, q.d2, q.d1, q.gauge, q.T1half, q.T2turns, q.RpTol], `R ${r.size}`); }
  for (const r of PIPE.NPT as Any[]) { const q = N.get(r.size)!; assert.deepEqual([r.D, r.tpi], [q.D, q.tpi], `NPT ${r.size}`); if (q.L1) assert.equal(r.L1, q.L1, `NPT ${r.size} L1`); }
});

test('bolt and nut loads: the stress of the class times the area', () => {
  const P: Record<number, number> = { 3: 0.5, 3.5: 0.6, 4: 0.7, 5: 0.8, 6: 1, 7: 1, 8: 1.25, 10: 1.5, 12: 1.75, 14: 2, 16: 2, 18: 2.5, 20: 2.5, 22: 2.5, 24: 3, 27: 3, 30: 3.5, 33: 3.5, 36: 4, 39: 4 };
  for (const r of R.proofLoads as Any[]) {
    const A = sig3(Math.PI / 4 * (r.d - 0.9382 * P[r.d]) ** 2); assert.equal(r.As, A, `M${r.d} stress area`);
    for (const [k, s] of [['F4_6', 225], ['F8_8', r.d <= 16 ? 580 : 600], ['F10_9', 830], ['F12_9', 970]] as const) near(r[k], A * s, 0.006 * A * s, `M${r.d} ${k}`);
  }
  // both aerospace tables use the area at the pitch diameter, not the tensile stress area
  const pitchArea = (D: number, tpi: number) => Math.PI / 4 * (D - 0.649519 / tpi) ** 2;
  for (const r of R.bolts180 as Any[]) {
    const i = r.size.lastIndexOf('-'), tpi = +r.size.slice(i + 1), D = r.size.startsWith('10-') ? 0.19 : inch(r.size.slice(0, i));
    const s = r.ultimateTension_lbf / pitchArea(D, tpi) / 1000; near(s, D < 0.374 ? 173.1 : 179.9, 0.8, `${r.size} tension stress, ksi`);
    near(r.doubleShear_lbf, 216000 * Math.PI / 4 * D * D, 0.006 * r.doubleShear_lbf, `${r.size} shear`); near(r.ultimateTension_kN, r.ultimateTension_lbf * 0.00444822, 0.06, r.size);
  }
  for (const r of R.bolts220 as Any[]) {
    const [d, tpi] = r.size.split('-').map(Number), D = d === 0.19 ? d : Math.round(d * 16) / 16;
    near(r.ultimateTensionMin_lbf / pitchArea(D, tpi) / 1000, 220, 0.8, `${r.size} tension stress, ksi`); near(r.ultimateTensionMin_kN, r.ultimateTensionMin_lbf * 0.00444822, 0.06, r.size);
  }
  const notes = (k: string) => THREAD_TABLES.find((t) => t.key === k)!.notes!.join(' ');
  for (const k of ['b180', 'b220']) assert.match(notes(k), /area at the pitch diameter/, k);
});

test('AS568 and the glands: inches and millimetres agree, and the port rings are the same in both files', () => {
  const ring = new Map((AS568.rings as Any[]).map((r) => [r.dash, r])); assert.equal(ring.size, AS568.rings.length);
  for (const r of ring.values()) {
    for (const [a, b] of [['id', 'idIn'], ['idTol', 'idTolIn'], ['cs', 'csIn'], ['csTol', 'csTolIn']]) near(r[a], r[b] * 25.4, 5.1e-3, `${r.dash} ${a}`);
    const n = +r.dash.slice(1), s = n <= 3 ? [0, 0.04, 0.05, 0.06][n] : n < 100 ? 0.07 : n < 200 ? 0.103 : n < 300 ? 0.139 : n < 400 ? 0.21 : n < 500 ? 0.275 : null;
    if (s) assert.equal(r.csIn, s, `${r.dash} section`);
  }
  for (const r of R.rings900 as Any[]) { const q = ring.get(r.dash)!; assert.deepEqual([r.ID, r.IDtol, r.W, r.Wtol], [q.idIn, q.idTolIn, q.csIn, q.csTolIn], r.dash); }
  for (const rows of Object.values(O.glands) as Any[][]) for (const r of rows) for (const k in r) if (/In$/.test(k) && Array.isArray(r[k]) && Array.isArray(r[k.slice(0, -2)]))
    r[k].forEach((v: number, i: number) => near(r[k.slice(0, -2)][i], v * 25.4, 0.011, `${r.use} ${r.section} ${k}`));
});

test('sizes that must be in order: clearance holes, heads, and screw heads in their counterbores', () => {
  for (const r of R.clearance as Any[]) assert.ok(r.d < r.fine && r.fine <= r.medium && r.medium <= r.coarse, `M${r.d}`);
  for (const r of R.socketHeads as Any[]) { assert.equal(r.kMax, r.d, `M${r.d}: the head is as high as the thread`); assert.ok(r.dwMin < r.dkMax && r.socket < r.dkMax, `M${r.d}`); if (r.d > 1.6) assert.equal(r.bRef, 2 * r.d + 12, `M${r.d}`); }
  for (const r of R.hexHeads as Any[]) near(r.eMin, 1.13 * (r.grade === 'A' ? r.sMinA : r.sMinB), 0.011, `M${r.d} across corners`);
});

test('the same value in two places: fastener heads, and O-ring tolerances', async () => {
  const { HEADS } = await import('../src/lib/access.ts'), { bs4518IdTol, BS4518 } = await import('../src/lib/oringdb.ts'), { CS_TOL } = await import('../src/lib/oring.ts');
  for (const d in HEADS) {
    const h = HEADS[d], s = (R.socketHeads as Any[]).find((r) => r.d === +d)!, x = (R.hexHeads as Any[]).find((r) => r.d === +d)!;
    assert.deepEqual([h.shcsDk, h.shcsKey, h.hexAF, h.hexK], [s.dkMax, s.socket, x.s, x.k], `M${d}`);
    assert.ok(h.cbore > s.dkMax + 0.33, `M${d}: a knurled head (up to 0.33 mm larger) goes into the counterbore`);
  }
  for (const r of BS4518) { assert.equal(bs4518IdTol(r.id), r.idTol, `BS 4518 ${r.dash}`); assert.equal(CS_TOL[r.cs.toFixed(2)], r.csTol, `BS 4518 ${r.dash} section`); }
  for (const r of AS568.rings as Any[]) if (CS_TOL[r.cs.toFixed(2)] !== undefined) assert.equal(CS_TOL[r.cs.toFixed(2)], r.csTol, `${r.dash} section`);
});
