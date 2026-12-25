import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lint, lintAll, complianceTsv, method, cross, transfer, boltPattern, budget } from '../src/lib/reqs.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);
const problems = (s: string) => lint(s).issues.map((i) => i.problem);

test('requirement wording', () => {
  assert.deepEqual(problems('The bracket shall have a mass of 0.2 kg or less.'), []);
  assert.ok(problems('The finish shall be adequate.').includes('No threshold'));
  assert.ok(problems('The seal shall be tested and the bolts shall be torqued to 60 N·m.').includes('More than one requirement'));
  assert.ok(problems('The case will hold 10 MPa.').includes('No binding verb'));
  assert.ok(problems('The case shall withstand TBD MPa.').includes('Open item'));
  assert.ok(!problems('The case shall withstand TBD MPa.').includes('No value'), 'a TBD is already flagged');
  assert.equal(method('The thread shall be M10 × 1.5 6g.'), 'Inspection'); assert.equal(method('The closure shall be removable in 10 minutes.'), 'Demonstration');
});

test('worked example: the nozzle ICD requirements', () => {
  const r = lintAll(`1. The nozzle shall be suitable for the motor environment.
2. The nozzle-to-closure joint shall not leak more than 1e-5 std cm³/s of helium at 700 kPa gauge.
3. The nozzle mass should be minimised.
4. The interface bolts and/or pins shall be supplied by the nozzle team as required.
5. The throat insert shall withstand a peak chamber pressure of TBD MPa.
6. The nozzle shall have a mass of 6.0 kg or less.`);
  assert.equal(r.length, 6);
  assert.deepEqual(r.map((x) => x.issues.filter((i) => i.level === 'bad').length), [1, 0, 2, 2, 0, 0]);
  assert.deepEqual(r.map((x) => x.method), ['Analysis', 'Test', 'Test', 'Analysis', 'Test or analysis', 'Test']);
});

test('worked example: nozzle loads at the interface plane', () => {
  assert.deepEqual(cross([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
  // the ICD gives 65.6 kN axial and 15 g × 6 kg lateral at a point 120 mm aft of the interface plane
  const t = transfer([65.6, 0.883, 0], [0, 0, 0], [120, 0, 0], [0, 0, 0]);
  close(t.M[2], 105.96, 1e-9, 'kN·mm = N·m'); close(t.M[1], 0, 0);
  const b = boltPattern(t.F, t.M, 12, 150);
  close(b.axial, 5.467, 0.001); close(b.bend, 0.2355, 0.0001); close(b.max, 5.702, 0.001); close(b.increase, 0.043, 0.001);
  close(boltPattern([0, 0, 0], [0, 100, 0], 8, 100).bend, 0.5, 1e-12);
  // no axial force: the bending is not a percentage of 1 kN (it was 23.5% before the fix)
  const lat = boltPattern(transfer([0, 0.883, 0], [0, 0, 0], [120, 0, 0], [0, 0, 0]).F, transfer([0, 0.883, 0], [0, 0, 0], [120, 0, 0], [0, 0, 0]).M, 12, 150);
  close(lat.bend, 0.2355, 0.0001); assert.equal(lat.increase, Infinity);
  assert.equal(boltPattern([0, 0, 0], [0, 0, 0], 8, 100).increase, 0);
  close(boltPattern([-10, 0, 0], [0, 100, 0], 8, 100).increase, 0.5 / 1.25, 1e-12, 'compression: relative to the size of the axial share');
});

test('compliance matrix: one tab-separated row for each requirement', () => {
  const r = lintAll('1. The nozzle shall have a mass of 6.0 kg or less.\n2. The seal shall be adequate.');
  const rows = complianceTsv(r).split('\n');
  assert.equal(rows.length, 3);
  assert.equal(rows[0], 'No.\tRequirement\tIssues\tVerification method\tEvidence\tOwner\tStatus');
  assert.deepEqual(rows[1].split('\t'), ['1', 'The nozzle shall have a mass of 6.0 kg or less.', 'none found', 'Test', '', '', '']);
  const c2 = rows[2].split('\t');
  assert.equal(c2.length, 7); assert.match(c2[2], /No threshold \(adequate\)/); assert.equal(c2[3], 'Analysis');
  assert.equal(complianceTsv([lint('The part\tshall weigh 2 kg.')]).split('\n')[1].split('\t').length, 7, 'a tab inside a requirement does not add a column');
});

test('worked example: the inert mass budget', () => {
  const r = budget([{ name: 'Case', value: 11.77, growth: 0.05 }, { name: 'Insulation', value: 4.84, growth: 0.15 }, { name: 'Nozzle', value: 6, growth: 0.15 }, { name: 'Other hardware', value: 4, growth: 0.25 }], 30, 1.5);
  close(r.current, 26.61, 1e-9, 'the hardware page'); close(r.predicted, 29.82, 0.01); close(r.marginNow, 1.89, 1e-9); close(r.margin, -1.32, 0.01);
  close(r.growth, 3.21, 0.01);
});

test('an item with a value and no name counts in the budget', () => {
  // it was left out without a message: a 5 kg item with no name turned −3 kg into +2 kg
  const r = budget([{ name: 'Case', value: 20, growth: 0 }, { name: '', value: 5, growth: 0 }, { name: '', value: NaN, growth: 0 }], 22, 0);
  assert.equal(r.rows.length, 2); assert.equal(r.rows[1].name, 'Item 2');
  close(r.predicted, 25, 1e-12); close(r.margin, -3, 1e-12);
});
