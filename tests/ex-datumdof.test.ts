import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DDOF as D, DD_BY, datumdof, ddLean, ddLift, ddMove, ddPlane, ddPose } from '../src/lib/ex/datumdof.ts';

const st = (u: number) => [0, 1, 2, 3].map((i) => Math.min(1, Math.max(0, u - i)));

test('datumdof: the three high points come down one after the other, and the plane goes through them', () => {
  const pts = D.high.az.map((a) => [D.high.r * Math.cos((a * Math.PI) / 180), D.high.r * Math.sin((a * Math.PI) / 180), 0] as [number, number, number]);
  // an independent check of the plane: the height of each point after the motion
  for (const h of [[0, 0, 0], [0, 12, 27], [5, 9, 1]]) {
    const p = ddPlane(h), m = ddMove({ ...p, tx: 0, ty: 0, th: 0 });
    pts.forEach((q, i) => assert.ok(Math.abs(m(q)[2] - h[i]) < 1e-9));
  }
  const touch = [0, 1, 2].map((i) => { let u = 0; while (ddPose([u, 0, 0, 0]).h[i] > 1e-9) u += 0.002; return u; });
  assert.ok(touch[0] < touch[1] && touch[1] < touch[2] && touch[2] < 0.54, String(touch));
  // on the plate, the face is flat and the part slides inside the opening of the plate
  for (let u = 0.52; u <= 1; u += 0.01) {
    const { pose: q } = ddPose([u, 0, 0, 0]);
    assert.ok(Math.abs(q.b) + Math.abs(q.c) + Math.abs(q.tz) < 1e-9);
    assert.ok(Math.hypot(q.tx, q.ty) + D.lean * -D.z.pilot + D.R.pilot < D.plate.ri, `at ${u}`);
  }
});

test('datumdof: the ring holds the pilot in steps 2 to 4, and the pilot is straight at the end', () => {
  // the pilot surface at a depth z, over the height of the ring under its chamfer
  const clear = (pr: number[]) => {
    const { pose, top } = ddPose(pr), m = ddMove(pose);
    const z0 = Math.max(D.z.pilot + 4, top - D.ring.t), z1 = top - D.ring.ch;
    return [1, -1].flatMap((s) => [z0, z1].map((z) => D.ring.ri - s * m([s * D.R.pilot + D.lean * z, 0, z])[0]));
  };
  for (let u = 0.6; u <= 3; u += 0.05) for (const c of clear([1, ...st(u).slice(0, 3)])) assert.ok(c > -0.05 && c < 3.4, `${c} at ${u}`);
  const { pose, t } = ddPose([1, 1, 1, 1]);
  assert.equal(t, 1);
  const m = ddMove(pose), axis = (z: number) => m([D.lean * z, 0, z])[0];
  assert.ok(Math.abs(axis(-30)) < 0.05 && Math.abs(axis(-10)) < 0.05, 'the pilot axis is vertical and on the centre');
  // the face touches at the left edge only, and lifts at the right
  assert.ok(Math.abs(m([-D.R.flange, 0, 0])[2]) < 1e-9);
  assert.ok(m([D.R.flange, 0, 0])[2] > 20);
});

test('datumdof: the lift, the count and the datum letters', () => {
  assert.ok(Math.abs(ddLift - (0.02 / 20) * 285) < 1e-12);
  assert.ok(Math.abs(ddLean - 0.02) < 1e-12);
  const free = (u: number) => /^(\d) of 6/.exec(String(datumdof(st(u)).rd.text))?.[1];
  assert.deepEqual([0, 1, 2].map(free), ['6', '3', '1']);
  assert.match(String(datumdof([1, 1, 1, 0]).rd.text), /0 of 6/);
  for (const n of ['Tx', 'Ty', 'Tz', 'Rx', 'Ry', 'Rz'] as const) {
    assert.equal(datumdof([1, 1, 1, 0])[`by${n}`].text, DD_BY[n][0]);
    assert.equal(datumdof([1, 1, 1, 1])[`by${n}`].text, DD_BY[n][1]);
  }
  const count = (i: 0 | 1, d: string) => Object.values(DD_BY).filter((v) => v[i] === d).length;
  assert.deepEqual(['A', 'B', 'C'].map((d) => count(0, d)), [3, 2, 1]);
  assert.deepEqual(['A', 'B', 'C'].map((d) => count(1, d)), [1, 4, 1]);
  // the readout and the label on the drawing agree, and the page has the same closure
  const end = datumdof([1, 1, 1, 1]);
  assert.ok(String(end.rd.text).includes(String(end.liftv.text)));
  const page = readFileSync(new URL('../src/content/docs/drawing/datums-and-position.mdx', import.meta.url), 'utf8');
  assert.match(page, /thirty ⌀11\.0–11\.2 holes on a basic ⌀285 circle, with position ⌀0\.5 at MMC to A, B at\s+MMB, C/);
});

test('datumdof: finite, opacities 0 to 1, no jump, and short readouts', () => {
  const nums = (d: string) => (d.match(/-?[\d.]+/g) ?? []).map(Number);
  let last = datumdof(st(0));
  for (let j = 1; j <= 1600; j++) {
    const s = datumdof(st(j / 400));
    for (const [k, v] of Object.entries(s)) for (const [a, x] of Object.entries(v)) {
      assert.ok(typeof x === 'string' ? !/NaN|undefined|Infinity/.test(x) : Number.isFinite(x), `${k}.${a} at ${j}`);
      if (a === 'opacity' && !/^f[ABC]$/.test(k)) assert.ok(Number(x) >= 0 && Number(x) <= 1 && Math.abs(Number(x) - Number(last[k][a])) < 0.2, `${k} opacity at ${j}`);
      if (typeof x === 'number' && a !== 'opacity') assert.ok(Math.abs(x - Number(last[k][a])) < 3, `${k}.${a} at ${j}`);
      if (a === 'd' && k !== 'lift') {
        const p = nums(String(x)), q = nums(String(last[k][a]));
        if (p.length === q.length && k !== 'holes') p.forEach((n, i) => assert.ok(Math.abs(n - q[i]) < 3, `${k}.d at ${j}`));
      }
    }
    assert.ok(`${s.stat.text}${s.rd.text}`.length <= 105 && String(s.stat.text).length <= 52);
    last = s;
  }
});
