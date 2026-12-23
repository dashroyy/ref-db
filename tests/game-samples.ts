// Designs that more than one test uses.
import { SANDBOX, setMetal } from '../src/lib/game/contract.ts';
import { LOOK_MOTOR, type MotorDesign } from '../src/lib/game/motor.ts';

/** A light motor with a wound carbon case, slots and a tungsten throat. */
export const WOUND: MotorDesign = {
  ...SANDBOX, ...setMetal(LOOK_MOTOR, 'carbon'), propellant: 'b', insert: 'tungsten', wall: 2.45, insulation: 0.9, grainLength: 630,
  port: { kind: 'slots', slots: 9, coreD: 70, slotW: 10.5, slotD: 106 }, throatD: 29.8, exitD: 125.7, coneDeg: 10, bolts: { n: 24, size: 10, cls: '10.9' },
};
