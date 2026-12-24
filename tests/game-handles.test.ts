// The handles on the motor, from src/game/shape.ts: each stands where a pointer can take it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gripsOf } from '../src/game/shape.ts';
import { CONTRACT, SANDBOX } from '../src/lib/game/contract.ts';
import { LOOK_MOTOR } from '../src/lib/game/motor.ts';

test('the handles of the exit and of the cone stand on opposite rims, so none lies over the other', () => {
  for (const d of [SANDBOX, LOOK_MOTOR, CONTRACT.rival.design, { ...SANDBOX, caseOd: 60, exitD: 30, throatD: 12 }]) {
    const at = Object.fromEntries(gripsOf(d).map((g) => [g.key, g.at])); assert.equal(at.exitD[0], at.coneDeg[0]); assert.ok(at.exitD[1] >= d.exitD / 2 && at.coneDeg[1] <= -d.exitD / 2, JSON.stringify(at));
  }
});
