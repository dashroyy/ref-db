// The sounds that the film of the making asks for (film.ts says when). Nothing here makes a sound: the film calls filmCue with a name, and whoever builds the sound listens with hearFilm. The list says what
// each one should sound like. A sound that goes on lasts until the scene ends or its "-off" comes.
export const FILM_CUES = {
  scene: 'The next scene comes: a very soft, low click, like a slide in a projector. It is skipped when the scene has its own sound at the start.',
  pen: 'A pencil on paper, quick short strokes, for as long as the drawing grows (about 3 s).',
  tick: 'Something is found to be good: one light, dry tick of a pen on a form.',
  cart: 'A hand pallet truck or a trolley rolls over the concrete floor: a low rumble of hard wheels with a faint squeak, 2 to 3 s.',
  'set-down': 'A heavy load is set down on the floor: a wooden thump and a small hiss of a lift that lets go.',
  rolls: 'Three rolls bend a plate: a slow, deep hum of a gear motor, and the plate that gives now and then.',
  touch: 'Two parts of metal meet: a short, solid click with a little ring in it.',
  weld: 'The seam is welded: a steady, bright hiss with a fine crackle. Goes on.', 'weld-off': 'The arc goes out: the hiss stops, the metal ticks twice.',
  forming: 'Rollers press the ring thin: a heavy, turning rumble with a fluid that runs. Goes on.', 'forming-off': 'The rollers let go and the spindle runs down, 1 s.',
  cutting: 'A lathe cuts: a clear, even tone with chips that patter into a tray. Goes on.', boring: 'The bore is opened: the same lathe, darker and more hollow, from inside the metal. Goes on.', 'cut-off': 'The tool leaves the metal and the spindle runs down, 1 s.',
  winding: 'A band of fibre runs off its bobbins on to a turning mandrel: a soft, regular whirr that turns round at each end. Goes on.', 'winding-off': 'The mandrel runs out, and the band is cut: one snip.',
  printing: 'Inside a closed chamber: fans, a fine sizzle, and every half second a blade that wipes over powder. Goes on.', lift: 'The plate comes up, and fine powder slides off and trickles, 1.5 s.',
  arc: 'A wire is melted ring on ring: a rough, buzzing arc, lower than the welding of the seam. Goes on.', 'arc-off': 'The arc stops, a fan runs on for a moment.',
  furnace: 'A furnace: a deep, soft roar behind a wall. Goes on.', press: 'Gas is pumped into a thick vessel: a rising, very low hum, then a long hold.',
  scan: 'An instrument at work: a quiet electric hum with a slow, even click. Goes on.', fill: 'Water runs into a closed vessel, the note rises as it fills, 1 s.', 'gauge-up': 'A pump raises the pressure: strokes that come slower and heavier, 2.5 s, then quiet while it holds.', 'gauge-down': 'The pressure is let off: a short hiss that falls.',
  slide: 'One part slides into another with little room round it: a long, soft rub of rubber or metal, 1 to 1.5 s.', bolts: 'Bolts are turned in one after the other: a quick, light ratchet for each, one for each bolt that is seen.', turn: 'A large thread turns home: a slow, greased scrape that gets tighter, and a dull stop.', pins: 'Pins are pushed in: a dull knock for each.',
  plate: 'The name plate goes on: a sheet that is pressed flat, and four small taps.', done: 'The film is over: one low, warm, short tone. No fanfare.',
} as const;
export type FilmCue = keyof typeof FILM_CUES;
type Ear = (name: FilmCue) => void;
let ear: Ear | null = null;
/** Something in the film wants a sound. Until somebody listens, this does nothing. */
export const filmCue = (name: FilmCue) => ear?.(name);
/** Whoever makes the sounds says so here; null takes it away again. */
export const hearFilm = (f: Ear | null) => { ear = f; };
