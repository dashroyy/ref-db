// The sign of the weather on race day: a windsock on a pole, hanging, half out, or straight out in the wind. The same small drawing on the card, in the corner of the film and over the ranking; the one at the range is in flyoffscene.ts.
import type { Weather } from '../lib/game/raceday.ts';
import { svg } from './dom.ts';

/** A windsock on a pole, as a small drawing: the same sign on the card, in the film and over the ranking. */
export function windsock(w: Weather): SVGElement {
  const down = { calm: 74, breezy: 34, gusty: 6 }[w], e = svg('svg', { viewBox: '0 0 28 24', class: 'fo-sock', 'aria-hidden': 'true' }), sock = svg('g', { transform: `translate(6.500 4) rotate(${down})` }); sock.append(svg('path', { d: 'M0-2.900L17-1.300V1.300L0 2.900z', class: 'a' }), svg('path', { d: 'M4.200-2.500l4.200.4v4.200l-4.200.4zM12.400-1.740l4.600.44v2.600l-4.600.44z', class: 'b' })); e.append(svg('path', { d: 'M5.500 1.500V23M2.500 23h6', class: 'pole' }), sock); if (w === 'gusty') e.append(svg('path', { d: 'M11 13.500h11q2.400 0 2.400-2M13 17.500h7', class: 'air' })); return e;
}
