// The places of the four drawings for questions of the kind "spot". All drawings are 1000 × 600, so x is a percentage of the width and
// y of the height. A question takes x and y of the places that it wants, exactly as they stand here; the test compares them:
//   spots: [{ x: 80.5, y: 55.3, name: 'the throat', right: true }, { x: 40, y: 26, name: 'the case', no: '…' }]
// Three to five places for one question, and not two that lie side by side. The number does not stand on the place itself, where it would
// hide the part, but at nx, ny at the edge of the drawing, with a line to the place. No names stand on the drawings: a name would
// be the answer. `what` is for the writer only.
export interface Place { x: number; y: number; nx: number; ny: number; what: string }

export const PLACES: Record<string, Place[]> = {
  // Motor.astro: a case-bonded motor in section, the front on the left. Case and closures steel, insulation violet, grain brown.
  motor: [
    { x: 10.5, y: 50, nx: 4, ny: 50, what: 'the forward closure, which plugs the small opening of the front dome' },
    { x: 13.7, y: 37, nx: 6, ny: 8, what: 'the forward dome (the steel)' },
    { x: 21.6, y: 43.5, nx: 18, ny: 8, what: 'the surface of the bore at its front end' },
    { x: 35, y: 65, nx: 35, ny: 92, what: 'the middle of the grain, half way between bore and case' },
    { x: 38, y: 26, nx: 38, ny: 8, what: 'the wall of the case, in the middle of the cylinder' },
    { x: 48, y: 27.8, nx: 49, ny: 8, what: 'the insulation in the middle of the cylinder, covered by the grain' },
    { x: 57.5, y: 59, nx: 52, ny: 92, what: 'the surface of the bore at its aft end' },
    { x: 62.7, y: 28.8, nx: 60, ny: 8, what: 'the aft end of the bond between the grain and the insulation' },
    { x: 69.5, y: 67.6, nx: 67, ny: 92, what: 'the insulation of the aft dome' },
    { x: 71.8, y: 32.7, nx: 71, ny: 8, what: 'the bolted joint between the case and the nozzle' },
    { x: 80.5, y: 55.7, nx: 80, ny: 92, what: 'the throat' },
    { x: 80.5, y: 50, nx: 82, ny: 8, what: 'the gas in the middle of the throat' },
    { x: 90, y: 66.8, nx: 93, ny: 92, what: 'the exit cone near its end' },
    { x: 14, y: 76, nx: 16, ny: 92, what: 'the skirt at the front, which joins the motor to the vehicle' },
  ],
  // Joint.astro: two flanges, a bolt with a nut and two washers. The load P pulls the flanges apart at the wall on the left.
  joint: [
    { x: 21.8, y: 32, nx: 34, ny: 8, what: 'the root of the upper flange, where the wall meets it' },
    { x: 16, y: 50, nx: 5, ny: 50, what: 'the contact of the flanges under the wall, on the line of the load' },
    { x: 47.5, y: 31.2, nx: 43, ny: 8, what: 'the fillet between the shank and the head of the bolt' },
    { x: 52, y: 41, nx: 57, ny: 8, what: 'the plain shank of the bolt' },
    { x: 60.2, y: 32.1, nx: 71, ny: 8, what: 'the washer under the head' },
    { x: 47.5, y: 59, nx: 40, ny: 92, what: 'the run-out of the thread, where the plain shank ends' },
    { x: 65, y: 50, nx: 78, ny: 25, what: 'the contact of the flanges close to the bolt' },
    { x: 82, y: 50, nx: 94, ny: 50, what: 'the outer edge of the flanges, away from the load' },
    { x: 47.6, y: 70.5, nx: 51, ny: 94, what: 'the first engaged thread, at the bearing face of the nut' },
    { x: 56.5, y: 79.5, nx: 65, ny: 94, what: 'the last engaged thread, at the free face of the nut' },
    { x: 60.2, y: 67.9, nx: 74, ny: 88, what: 'the washer under the nut' },
  ],
  // Gland.astro: an O-ring in the groove of a piston, under pressure from the left. Housing above, open end on the right.
  gland: [
    { x: 24, y: 39.8, nx: 20, ny: 8, what: 'the clearance gap on the pressure side' },
    { x: 36, y: 55, nx: 36, ny: 92, what: 'the free part of the groove, on the pressure side of the ring' },
    { x: 51.3, y: 38.4, nx: 48, ny: 8, what: 'the contact of the ring with the bore of the housing' },
    { x: 51.3, y: 70, nx: 51, ny: 92, what: 'the contact of the ring with the floor of the groove' },
    { x: 65, y: 55, nx: 66, ny: 92, what: 'the wall of the groove on the low-pressure side, against which the ring lies' },
    { x: 66.3, y: 39.8, nx: 64, ny: 8, what: 'the clearance gap on the low-pressure side, beside the ring' },
    { x: 78, y: 38.4, nx: 78, ny: 8, what: 'the bore between the ring and the open end' },
    { x: 88.6, y: 34.6, nx: 92, ny: 8, what: 'the lead-in chamfer at the open end of the housing' },
  ],
  // Frame.astro: a flange with a spigot on a drawing, the frame of a position tolerance, sizes, datums, texture and the title block.
  frame: [
    { x: 50.5, y: 33.3, nx: 44, ny: 45, what: 'the cell with the symbol of the characteristic (position)' },
    { x: 60.5, y: 33.3, nx: 57, ny: 45, what: 'the cell with the size of the zone, ⌀0.2' },
    { x: 69.8, y: 33.3, nx: 69, ny: 45, what: 'the letter M in a circle after the tolerance' },
    { x: 80, y: 33.3, nx: 80, ny: 45, what: 'the first datum in the frame, A' },
    { x: 90, y: 33.3, nx: 91, ny: 45, what: 'the second datum in the frame, B' },
    { x: 57.5, y: 10.4, nx: 80, ny: 7, what: 'the size of the holes with its limits, above the frame' },
    { x: 8.8, y: 60, nx: 4, ny: 42, what: 'the boxed dimension ⌀228 of the bolt circle' },
    { x: 24.6, y: 27, nx: 32, ny: 8, what: 'the triangle of datum A, on the face of the flange' },
    { x: 43.5, y: 80.5, nx: 34, ny: 90, what: 'the triangle of datum B, on the diameter of the spigot' },
    { x: 39.8, y: 44.3, nx: 48.5, ny: 56.5, what: 'the texture symbol on the spigot, Ra 0.8' },
    { x: 77, y: 76.7, nx: 77, ny: 62, what: 'the title block with the general tolerances' },
  ],
};
