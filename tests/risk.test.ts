import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leastShown } from '../src/lib/factors.ts';
import { classify, fluidEnergy, fmea, sealPair, coverageForPair, PV_ENERGY } from '../src/lib/risk.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const rel = (a: number, b: number, r: number, msg?: string) => assert.ok(Math.abs(a / b - 1) <= r, `${msg ?? ''} ${a} vs ${b}`);

test('worked example: classifying the case and a bracket', () => {
  const caseA = classify({ cons: 'cat', failSafe: false, pressurised: true, p: 11, V: 85, medium: 'n2' });
  assert.equal(caseA.cls, 'A'); assert.ok(caseA.fracture); assert.deepEqual(caseA.pvWhy, ['stored energy', 'pressure']);
  rel(caseA.energy!.E, 1.742e6, 0.001, 'the proof-testing page: 1.7 MJ in nitrogen');
  const water = fluidEnergy(11, 85, 'water'); close(water.E, 2337.5, 0.1); assert.ok(water.E < PV_ENERGY);
  assert.deepEqual(classify({ cons: 'cat', failSafe: false, pressurised: true, p: 11, V: 85, medium: 'water' }).pvWhy, ['pressure'], 'still a pressure vessel by its pressure');
  const bracket = classify({ cons: 'marg', failSafe: false, pressurised: false });
  assert.equal(bracket.cls, 'C'); assert.ok(!bracket.fracture);
  assert.ok(!classify({ cons: 'cat', failSafe: true, pressurised: false }).fracture, 'a demonstrated fail-safe structure');
  assert.equal(classify({ cons: 'crit', failSafe: false, pressurised: false }).cls, 'B');
});

test('worked example: FMEA of the aft closure joint', () => {
  const rows = [
    { mode: 'Primary O-ring cut at assembly', s: 10, o: 4, d: 3 },
    { mode: 'Closure bolt preload low', s: 10, o: 3, d: 5 },
    { mode: 'Seal groove corrosion in storage', s: 8, o: 3, d: 6 },
    { mode: 'Insulation debond at the closure', s: 10, o: 2, d: 7 },
    { mode: 'Wrong O-ring compound', s: 10, o: 2, d: 4 },
  ];
  const f = fmea(rows, 100);
  assert.deepEqual(f.byRpn.map((r) => r.rpn), [150, 144, 140, 120, 80]);
  assert.equal(f.byRpn[1].s, 8, 'RPN puts a severity-8 mode above three severity-10 modes');
  assert.equal(f.act[f.act.length - 1].s, 8, 'acting by severity first moves it to the end');
  assert.equal(f.actions, 5); assert.equal(f.rows.filter((r) => r.over).length, 4);
  assert.ok(f.rows.find((r) => r.rpn === 80)!.sev, 'severity 10 needs action whatever its RPN');
});

test('worked example: two seals with and without a port', () => {
  const p = sealPair({ q: 1e-4, d: 1e-2, c: 0.99, beta: 0.05, port: true });
  rel(p.single, 2e-4, 1e-9); rel(p.pair, 1.0036e-5, 1e-4); close(p.gain, 19.9, 0.05);
  assert.ok(p.ccf > 100 * p.indep, 'common cause controls a tested pair');
  const n = sealPair({ q: 1e-4, d: 1e-2, c: 0.99, beta: 0.05, port: false });
  // the joint test finds a defect in both seals, so the pair is almost as good; what it cannot find is one cut ring
  let sum = 0; // every combination of the independent states: good, random failure, defect
  const s: [string, number][] = [['r', 0.95 * 1e-4], ['d', 0.95 * 1e-2]];
  for (const [a, pa] of s) for (const [b, pb] of s) sum += pa * pb * (a === 'd' && b === 'd' ? 0.01 : 1);
  rel(n.pair, sum + 0.05 * (1e-4 + 1e-2 * 0.01), 1e-9); rel(n.pair, 1.27e-5, 0.002);
  close(n.hidden * 1e4, 198, 0.5); close(p.hidden * 1e4, 1.98, 0.01);
  for (const c of [0, 0.5, 0.9, 1]) {
    const w = sealPair({ q: 1e-4, d: 1e-2, c, beta: 0.05, port: true }), o = sealPair({ q: 1e-4, d: 1e-2, c, beta: 0.05, port: false });
    assert.ok(w.pair <= o.pair + 1e-15 && o.pair < o.single, 'a port never hurts, and two seals never do worse than one');
  }
});

test('test coverage that the seal pair needs for the allowed probability', () => {
  const pair = { q: 1e-4, d: 1e-2, beta: 0.05 };
  // hand calculation: 0.9025 Q² + 0.05 Q = 1e-4 gives Q = 1.9326e-3, so c = 1 − (Q − q)/d = 0.8167 (page step 5: 81.7%)
  const Q = (-0.05 + Math.sqrt(0.05 ** 2 + 4 * 0.9025 * 1e-4)) / (2 * 0.9025);
  const c = coverageForPair(pair, 1e-4);
  close(c, 1 - (Q - 1e-4) / 1e-2, 1e-9);
  close(c, 0.8167, 0.0005);
  rel(sealPair({ ...pair, c, port: true }).pair, 1e-4, 1e-9); // that coverage gives exactly the allowed value
  assert.equal(coverageForPair(pair, 3e-6), Infinity); // common cause alone is above 3e-6: no test is enough
  assert.equal(coverageForPair(pair, 0.5), 0); // a loose allowance needs no test
  assert.ok(Number.isNaN(coverageForPair(pair, 0)));
});

test('the share of defects that the test must find is rounded up, and the pair with it meets the allowed probability', () => {
  for (const allowed of [1e-4, 5e-5, 2.5e-5, 1.2e-5]) {
    const at = { q: 1e-4, d: 1e-2, beta: 0.05 }, share = leastShown(coverageForPair(at, allowed) * 100, 1) / 100;
    assert.ok(sealPair({ ...at, c: share, port: true }).pair <= allowed, `${share} for ${allowed}`);
  }
  assert.match(readFileSync(new URL('../src/components/RiskCalc.astro', import.meta.url), 'utf8'), /leastShown\(cn \* 100, 1\)/);
});

test('a row that is only half filled in is named, and not left out in silence', () => {
  for (const [file, message] of [['RiskCalc', 'Not counted: '], ['DutyCalc', 'Not counted: '], ['FatigueCalc', 'Not in the damage: '], ['ReqCalc', 'No value: ']]) {
    assert.ok(readFileSync(new URL(`../src/components/${file}.astro`, import.meta.url), 'utf8').includes(message), file);
  }
});
