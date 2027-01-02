// The handles on the motor, from src/game/shape.ts: each stands where a pointer can take it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gripsOf } from '../src/game/shape.ts';
import { CONTRACT, SANDBOX, getField, setField, tidy } from '../src/lib/game/contract.ts';
import { FRONTS, type Front } from '../src/lib/game/front.ts';
import { LOOK_MOTOR } from '../src/lib/game/motor.ts';

test('the handles of the exit and of the cone stand on opposite rims, so none lies over the other', () => {
  for (const d of [SANDBOX, LOOK_MOTOR, CONTRACT.rival.design, { ...SANDBOX, caseOd: 60, exitD: 30, throatD: 12 }]) {
    const at = Object.fromEntries(gripsOf(d).map((g) => [g.key, g.at])); assert.equal(at.exitD[0], at.coneDeg[0]); assert.ok(at.exitD[1] >= d.exitD / 2 && at.coneDeg[1] <= -d.exitD / 2, JSON.stringify(at));
  }
});

test('a front end has handles in place of the one of the dome, and each follows the pointer', () => {
  const fronts = FRONTS.flatMap((kind) => (kind === 'flat' ? [{ kind }] : (['flat', 'dished'] as const).flatMap((lid) => (kind === 'bolts' ? [{ kind, lid }] : (['out', 'in', 'both'] as const).map((ring) => ({ kind, lid, ...(ring === 'out' ? {} : { ring }) })))))) as Front[];
  for (const od of [60, 200, 800]) for (const front of [undefined, ...fronts]) {
    const d = tidy({ ...setField(SANDBOX, 'caseOd', od, true, true), ...(front ? { front } : { plug: {} }) }), say = `${od} mm ${JSON.stringify(front ?? 'port')}`, all = gripsOf(d), keys = all.map((g) => g.key); assert.equal(keys.includes('dome'), !front, say); assert.ok(keys.includes('plug.hole'), say); assert.equal(keys.includes('front.t'), !!front, say); assert.equal(keys.includes('front.h'), front?.kind === 'ring', say); assert.equal(keys.includes('front.le'), front?.kind === 'thread', say);
    for (const g of all) if (/^(front|plug)\./.test(g.key)) for (const way of [1, -1]) { // pull it by a fifth of its size, and look where the handle of the new motor stands
      const was = getField(d, g.key), pull = way * 0.2 * was, next = setField(d, g.key, g.value(d, pull)), is = getField(next, g.key); assert.notEqual(is, was, `${say} ${g.key}: it does not move`); const q = gripsOf(next).find((v) => v.key === g.key)!, i = g.along ? 0 : 1, went = q.at[i] - g.at[i]; assert.ok(Math.sign(went) === way, `${say} ${g.key}: pulled ${pull}, went ${went}, ${was} to ${is}`); assert.ok(Math.abs(went) < 2.2 * Math.abs(pull), `${say} ${g.key}: pulled ${pull}, went ${went}, ${was} to ${is}`);
    }
  }
});
