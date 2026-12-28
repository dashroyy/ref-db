// While a firing runs, the picture has the window. From the press on Fire until a few seconds after the last reading the panels of the range step aside:
// the left one always (its choices were made before the firing), the right one too unless the window is very wide. The keys that count during a firing
// (Fire now, Run through the burn) keep their place at the lower left, and the gauges and curves stay under the picture. Pure: looktest.ts asks `onShow`
// in each frame and writes it to <body data-show>, the style block of the page does the rest, and the automatic camera keeps its wide seat as long (`STAY`).

/** How long after the end of a burn the picture keeps the window, and the automatic camera its seat with the smoke in it, s. */
export const STAY = 4;
/** The count before a firing never lasts longer than this, s: before it nothing runs. */
const LONGEST_COUNT = 20;
/**
 * Does the picture have the window now? `t`: s after ignition (negative in the count); `end`: when the burn and the last reading are over, s;
 * `skip`: the player went on to the heat that soaks out, which is read from the panels.
 */
export const onShow = (q: { firing: boolean; t: number; end: number; skip?: boolean }): boolean => q.firing && !q.skip && q.t > -LONGEST_COUNT && q.t < q.end + STAY;
/** Which panels step aside, by the classes that fitSize() puts on <html>: on a phone none (there the page is one column, and the curves stand under the picture already). */
export const folds = (w: { phone?: boolean; vast?: boolean }): { left: boolean; right: boolean } => ({ left: !w.phone, right: !w.phone && !w.vast });
/** The automatic camera after the burn: it stays where it was while the picture has the window, and then goes to the motor. A burst has its own seat. */
export const staysWide = (t: number, burnTime: number): boolean => t <= burnTime + STAY;
