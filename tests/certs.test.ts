import { test } from 'node:test';
import assert from 'node:assert/strict';
import { certRank, hrcToHv, hvToHrc, hrcToHb, hbToHrc, utsFromHrc, reviewCert, accept, rateAt, zeroAcceptN, acceptLot, lotRates, zeroAcceptLot, type CertInputs } from '../src/lib/certs.ts';

const close = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('certificate types rank 2.1 < 2.2 < 3.1 < 3.2', () => {
  assert.ok(certRank('2.1') < certRank('2.2') && certRank('2.2') < certRank('3.1') && certRank('3.1') < certRank('3.2'));
  assert.equal(certRank('CoC'), 0);
});

test('hardness conversions for steel', () => {
  assert.equal(hrcToHv(40), 392); close(hrcToHv(43), 424.4, 1e-9); close(hvToHrc(hrcToHv(47.3)), 47.3, 1e-9);
  assert.equal(hrcToHb(50), 481); close(hbToHrc(421), 45, 1e-9); assert.ok(Number.isNaN(hrcToHb(58)));
  close(utsFromHrc(45), 1472, 1); close(utsFromHrc(30), 997, 1);
});

const closure: CertInputs = {
  required: '3.1', supplied: '3.1', specDrawing: 'AMS 6431', specCert: 'AMS6431', issueDrawing: '', issueCert: '',
  condDrawing: 'Hardened and double tempered', condCert: 'hardened and double-tempered', heatPart: 'H 41872', heatCert: 'H41872',
  minUts: 1520, minYs: 1450, minEl: 8, uts: 1586, ys: 1475, el: 9, hrc: 43, steel: true, testDir: 'L', loadDir: 'ST', signed: true, source: 'distributor-with-mill',
};

test('worked example: the closure forging certificate', () => {
  const r = reviewCert(closure);
  assert.equal(r.bad, 0); assert.equal(r.verdict, 'query');
  const f = (item: string) => r.findings.find((x) => x.item === item)!;
  assert.equal(f('Hardness ÷ UTS').status, 'warn'); assert.match(f('Hardness ÷ UTS').text, /1401 MPa, 12% below/);
  assert.equal(f('Test direction').status, 'warn');
  assert.equal(f('Specification').status, 'ok', 'spaces and case do not matter');
  assert.equal(reviewCert({ ...closure, hrc: 47, testDir: 'ST' }).verdict, 'accept');
  assert.equal(reviewCert({ ...closure, heatCert: 'H41873' }).verdict, 'reject');
  assert.equal(reviewCert({ ...closure, supplied: '2.2' }).verdict, 'reject');
  assert.equal(reviewCert({ ...closure, required: null, hrc: 47, testDir: 'ST' }).verdict, 'incomplete');
  // a blank minimum is a check that was not made: it must not end in "accept". 0 states that the drawing gives none
  const noMin = reviewCert({ ...closure, hrc: 47, testDir: 'ST', minYs: NaN });
  assert.equal(noMin.verdict, 'incomplete'); assert.equal(noMin.findings.find((x) => x.item === 'Yield')!.status, 'need');
  assert.equal(reviewCert({ ...closure, hrc: 47, testDir: 'ST', minYs: 0 }).verdict, 'accept');
  assert.equal(reviewCert({ ...closure, uts: 1500 }).findings.find((x) => x.item === 'UTS')!.status, 'bad');
  assert.equal(reviewCert({ ...closure, specDrawing: '' }).findings.find((x) => x.item === 'Specification')!.status, 'bad');
  // two blank condition fields are equal, but they are not evidence: the drawing must give the condition
  const blankCond = reviewCert({ ...closure, condDrawing: '', condCert: '' }).findings.find((x) => x.item === 'Condition')!;
  assert.equal(blankCond.status, 'bad'); assert.match(blankCond.text, /Enter the condition on the drawing/);
  assert.equal(reviewCert({ ...closure, condCert: 'annealed' }).findings.find((x) => x.item === 'Condition')!.status, 'bad');
});

test('attribute sampling', () => {
  close(accept(13, 0, 0.01), 0.99 ** 13, 1e-12);
  close(accept(5, 1, 0.2), 0.8 ** 5 + 5 * 0.2 * 0.8 ** 4, 1e-12);
  close(rateAt(13, 0, 0.1), 1 - 0.1 ** (1 / 13), 1e-9, 'LTPD'); close(rateAt(13, 0, 0.95), 1 - 0.95 ** (1 / 13), 1e-9, 'AQL');
  assert.equal(zeroAcceptN(0.05, 0.95), 59); assert.equal(zeroAcceptN(0.1, 0.9), 22);
  assert.ok(accept(50, 1, 0.02) > accept(50, 0, 0.02));
});

test('a lot of known size: hypergeometric sampling', () => {
  // hand checks: P(no defective) = C(N - D, n) / C(N, n)
  close(acceptLot(20, 13, 0, 1), 7 / 20, 1e-12); close(acceptLot(20, 13, 0, 2), (7 * 6) / (20 * 19), 1e-12);
  // N 50, n 10, D 5, c 1: C(45,10)/C(50,10) + 5 C(45,9)/C(50,10) = (3190187286 + 5 x 886163135) / 10272278170
  close(acceptLot(50, 10, 1, 5), (3190187286 + 5 * 886163135) / 10272278170, 1e-12);
  assert.equal(acceptLot(20, 13, 0, 0), 1); assert.equal(acceptLot(20, 13, 0, 8), 0, 'the sample must hold a defective');
  // a large lot tends to the binomial
  close(acceptLot(100000, 13, 0, 1000), accept(13, 0, 0.01), 1e-4);
  // page: one defective closure in a lot of 20 (5%), 95% confidence: 19 of the 20; a large lot needs 59
  assert.equal(zeroAcceptLot(20, 0.05, 0.95), 19); assert.equal(zeroAcceptN(0.05, 0.95), 59);
  assert.equal(zeroAcceptLot(100000, 0.05, 0.95), 59);
  assert.ok(zeroAcceptLot(1000, 0.05, 0.95) < 59, 'a finite lot needs fewer');
  const r = lotRates(20, 13, 0); close(r.aql, 0, 0); close(r.ltpd, 3 / 20, 1e-12); // P(D = 3) = 210 / 6840 = 0.031 <= 0.10
  // the binomial sample size has no finite value at 100% confidence: the calculator must refuse it
  assert.equal(zeroAcceptN(0.05, 1), Infinity); assert.ok(Number.isNaN(zeroAcceptN(0.05, 1.2)));
});
