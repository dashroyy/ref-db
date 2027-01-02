// Designs that more than one test uses.
import { SANDBOX, readDesign, setMetal } from '../src/lib/game/contract.ts';
import { LOOK_MOTOR, type MotorDesign } from '../src/lib/game/motor.ts';

/** The first draft of the contract c-2 until January 2027: one star from end to end, where no single change comes near a strong start. The place to see what the page says to somebody who is stuck. */
export const ONE_STAR: MotorDesign = readDesign({ caseMat: 'd6ac', propellant: 'a', insul: 'epdm', insert: 'graphite', coneMat: 'cphen', closureMat: 'al', joint: 'thread', segments: 1, ends: 0, caseOd: 170, make: { look: 'ut', charge: 'xray' }, wall: 1, insulation: 4, endInsulation: 6.8, grainLength: 750, port: { kind: 'star', points: 6, tipD: 111, valleyD: 58 }, throatD: 37.5, exitD: 125.6 })!;

/** The first draft of the contract c-3 until January 2027: it meets every line, and its thin wall bursts from flaws that the X-ray misses. */
export const THIN_WALL: MotorDesign = readDesign({ caseMat: 'd6ac', insul: 'epdm', insert: 'graphite', coneMat: 'cphen', closureMat: 'al', joint: 'thread', segments: 1, ends: 0, caseOd: 250, make: { charge: 'xray' }, propellant: 'e', wall: 1.85, insulation: 2.6, endInsulation: 5.4, grainLength: 1280, port: { kind: 'star', points: 8, tipD: 175, valleyD: 95 }, throatD: 85, exitD: 234 })!;

/** A light motor with a wound carbon case, slots and a tungsten throat. */
export const WOUND: MotorDesign = {
  ...SANDBOX, ...setMetal(LOOK_MOTOR, 'carbon'), propellant: 'b', insert: 'tungsten', wall: 2.45, insulation: 0.9, grainLength: 630,
  port: { kind: 'slots', slots: 9, coreD: 70, slotW: 10.5, slotD: 106 }, throatD: 29.8, exitD: 125.7, coneDeg: 10, bolts: { n: 24, size: 10, cls: '10.9' },
};
/** One charge shape from end to end where the ninth contract asks for a strong start: its draft until version 9. No single change is enough, and two together come near. */
export const ONE_SHAPE: MotorDesign = {"caseOd":260,"wall":1.25,"uts":1520,"jointEff":0.9,"caseRho":7850,"insulation":4.5,"grainLength":1205,"port":{"kind":"star","points":6,"tipD":169,"valleyD":88},"throatD":58.8,"exitD":205.5,"coneDeg":15,"dome":0.5,"joint":"flange","bolts":{"n":24,"size":8,"cls":"10.9"},"insul":"epdm","insert":"graphite","coneMat":"cphen","closureMat":"al","propellant":"a","caseMat":"d6ac","make":{"route":"weld","look":"rt","proof":0,"charge":"none"},"endInsulation":7.8,"segments":1,"ends":0};
