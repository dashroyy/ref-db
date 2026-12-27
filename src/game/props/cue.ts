// The sounds that the new things of the range and of the workshop ask for. Nothing here makes a sound: each event calls propCue with a name, and whoever builds the sound listens with
// hearProps. The list says what each one should sound like, and where in the scene it comes from if that is known (m, in the axes of the scene).
export const CUES = {
  // ---- the range ----
  'gate-down': 'The barrier across the track comes down as the siren starts: a small electric motor hums for 2.6 s, 14 m from the stand, very quiet under the siren.',
  'gate-shut': 'The boom lands in its fork: one soft metal clack with a short rattle.',
  'gate-up': 'The barrier goes up again when the range is open: the same hum, 2.6 s, with nothing else to hide it.',
  'flag-up': 'The red flag is run up its mast at the long house: a pulley squeaks five or six times in 3.4 s, a line slaps the pole, cloth flaps once at the top. Far off.',
  'flag-down': 'The flag comes down: the pulley runs free and fast, about 2 s.',
  'beacon-on': 'The beacon on the roof of the long house starts to turn: a faint whirr that goes round 1.4 times a second, only heard close to the house.',
  'beacon-off': 'The beacon runs down and stops.',
  'birds': 'At ignition some birds leave the trees far down the range: a clatter of wings and two or three alarm calls, 70 m off, a quarter of a second after the bang, soon lost under the jet.',
  'tick': 'Hot metal ticks as it cools after the burn: one dry, bright tick from the nozzle, each a little different; many at first, fewer and fewer over half a minute.',
  'lamp': 'The lamp on the cabinet of instruments changes colour: a relay clicks once, under the roof of the shelter.',
  'arrive-roll': 'A motor is rolled in on its trolley: four hard castors on brushed concrete for 2.6 s, with a click at each joint of the slabs.',
  'arrive-lift': 'The hoist takes the motor off the trolley: a chain runs through its block, link by link, for a second.',
  'arrive-seat': 'The motor is let down into the saddles of the stand: a heavy, dull clunk, and the chain goes slack.',
  // ---- the workshop ----
  'crane-run': 'The overhead crane travels along the hall: the deep hum of its motors and wheels on steel rails, with a warning bell that rings slowly while it moves.',
  'crane-stop': 'The crane stops: the hum falls away, a brake claps, the load sways once.',
  'crane-hoist': 'The crane lifts or lowers: a higher whine of the hoist and the rope on its drum.',
  'printer-coat': 'The powder-bed printer spreads a layer: a blade sweeps over the bed with a soft, dry hiss, about a second.',
  'printer-fire': 'Its laser works on the layer: no sound of its own, only the fans of the chamber and a faint crackle.',
  'arc-on': 'The wire-arc cell strikes its arc: a sharp crack, then a steady harsh buzz with sizzling, while the table turns.',
  'arc-off': 'The arc stops: the buzz cuts off, the hood still draws air, the metal ticks.',
  'ct-door': 'The door of the CT cabinet slides shut or open: a heavy slab on rollers, 1.5 s, ending in a thud.',
  'ct-scan': 'The scanner works: a low hum, the turntable steps round with a quiet tick for each picture.',
  'press-close': 'The lid of the hot press is swung over on its yoke and comes down: slow hydraulics, then a deep clang of steel on steel.',
  'press-gas': 'The vessel is filled: gas rushes through a pipe, rising in pitch, and then nothing but a pump.',
  'xray-door': 'The lead door of the X-ray room rolls shut before the source is on, and open afterwards.',
} as const;
export type PropCue = keyof typeof CUES;
type Ear = (name: PropCue, at?: readonly [number, number, number]) => void;
let ear: Ear | null = null;
/** Something has happened that wants a sound. Until somebody listens, this does nothing. */
export function propCue(name: PropCue, at?: readonly [number, number, number]) { ear?.(name, at); }
/** Whoever makes the sounds says so here; null takes it away again. */
export const hearProps = (f: Ear | null) => { ear = f; };
