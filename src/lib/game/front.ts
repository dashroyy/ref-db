// The front end of the motor, in this one place: what closes it, its igniter port, how strong it is, and the room that it leaves for the gas.
// `headEndOf` has the sizes of the boss and the plug of a dome. Everything that draws, weighs, loads or meshes the front asks here, so no size of it is typed in twice.
// Units: where it says "of a 200 mm case" the lengths are those of a case of 200 mm, as in outline.ts: multiply them by sizeOf(d). Everything else is mm in the real size, MPa and N.
import type { MotorDesign } from './motor.ts';

/** The port in the front dome, of a 200 mm case: the hole, the boss round it and the plug in it. Radii, unless it says otherwise. */
export interface HeadEnd {
  bore: number; // of the hole. The gas pushes the plug off over this area
  pole: number; // where the dome meets the boss; the fibres of a wound dome turn round here
  split: number; // where a wound dome starts
  foot: { out: number; in: number }; blend: { out: number; in: number }; // where the faces of the boss end, and the width of the fillet after them
  proud: number; sunk: number; // how far the faces of the boss stand in front of and behind the place where the dome meets it, along the axis
  seat: number; // as far out as this the plug sits on the boss, and pulls at it
  plug: { long: number; rim: number; edge: number; stem: number; play: number }; // how far the plug stands out in front of that place, its radius, the chamfer of its edge, how far it reaches in behind that place, and the play round it
  bolts: { pcd: number; n: number; dia: number; length: number } | null; // what holds it
}
/** The port of the first games: one shape for every pressure, and heavy. Every motor without a `plug` of its own has it, to the gram. */
const FIRST: HeadEnd = { bore: 24, pole: 30, split: 51, foot: { out: 47, in: 42 }, blend: { out: 18, in: 14 }, proud: 20, sunk: 6, seat: 46.5, plug: { long: 34, rim: 46, edge: 2, stem: 8, play: 0.2 }, bolts: { pcd: 38, n: 8, dia: 8, length: 38 } };
export const headEndOf = (_d: MotorDesign): HeadEnd => FIRST;
