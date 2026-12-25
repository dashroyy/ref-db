import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// A blank field was read as zero without a message in these calculators. The results were then too good:
// the stored energy of the domes only, no measurement uncertainty, a motor without its heaviest part.
const src = (name: string) => readFileSync(new URL(`../src/components/${name}.astro`, import.meta.url), 'utf8');

test('a blank field that makes the result too good has a message', () => {
  assert.match(src('ProofRigCalc'), /field\('L'\)\.value\.trim\(\) === '' \? 'Enter the cylinder length/);
  assert.match(src('MarginCalc'), /Not in the report: row/);
  assert.match(src('FiringCalc'), /No uncertainty for: /);
  assert.match(src('FiringCalc'), /No value: \$\{blank\.join/);
  assert.match(src('ChainCalc'), /\['vr', 'burn-rate variation'\].*\['ret', 'capability left at end of life'\]/);
  assert.match(src('CorrelCalc'), /Taken as zero: /);
  assert.match(src('MassBudgetCalc'), /Counted as 0 kg: /);
  assert.match(src('BurnbackSim'), /\['n', 'pressure exponent'\]/);
  assert.match(src('NozzleCalc'), /const num = val;/);
  assert.match(src('HeatingCalc'), /\[field\('t0'\), field\('lim'\)\]\.some/);
});

test('the map of the exposed case needs a char front temperature between the start and the surface', () => {
  // a blank char front temperature gave 24,576 mm of insulation, and one above the surface gave almost none
  assert.match(src('ExposureMap'), /num\('er'\) >= 0 && num\('tp'\) > 20 && num\('ts'\) > num\('tp'\)/);
});
