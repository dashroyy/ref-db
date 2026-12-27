// The scenes of the film that stand on the stage, by name (src/lib/game/film.ts says when each one is on).
import type { ActKey } from '../../../lib/game/film.ts';
import { closureAct, jointAct, liningAct, nozzleAct, partsAct, readyAct } from './assembly.ts';
import { chargeAct, drawingAct } from './board.ts';
import { depositAct, heatAct, pressAct, printAct, rollAct, stockAct } from './shaping.ts';
import type { Maker } from './stage.ts';

export const ACTS: Record<ActKey, Maker> = { drawing: drawingAct, stock: stockAct, roll: rollAct, print: printAct, deposit: depositAct, heat: heatAct, press: pressAct, lining: liningAct, charge: chargeAct, closure: closureAct, nozzle: nozzleAct, parts: partsAct, joint: jointAct, ready: readyAct };
