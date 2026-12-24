// How sure a prediction is: what each input does to it, and how the shares add up. Used by the static firing page and by the design game.

/** Independent spreads add as the root of the sum of their squares: NASA SP-8039 (NTRS 19720011135), eq. 77, p. 82. */
export const rss = (...parts: number[]) => Math.hypot(...parts);
