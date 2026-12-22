// Label placement for the charts of the calculators: a label goes to the first of its places that is clear of the
// curves and of the other labels, and a gridline has a gap where it would run through a label. All values are in the
// units of the svg (1 unit is about 1 px).

export type Pt = [number, number];
export type Box = [x0: number, y0: number, x1: number, y1: number];
export type Anchor = 'start' | 'middle' | 'end';
export type Place = [x: number, y: number, anchor: Anchor];

/** The heights of a curve (x increasing) between a and b. */
function heights(c: Pt[], a: number, b: number) {
  const out: number[] = [];
  for (let i = 1; i < c.length; i++) {
    const [x0, y0] = c[i - 1], [x1, y1] = c[i];
    if (x1 < a || x0 > b) continue;
    const at = (x: number) => (x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
    out.push(at(Math.max(a, x0)), at(Math.min(b, x1)));
  }
  return out;
}

/** The box of a text of font size fs, for a monospaced font. */
export function textBox(text: string, fs: number, [x, y, anchor]: Place): Box {
  const w = text.length * fs * 0.605, x0 = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
  return [x0, y - fs * 0.8, x0 + w, y + fs * 0.25];
}

/**
 * Finds places for labels in a plot. `put` returns the first place that is inside the plot and clear of every curve and
 * of every label before it, and keeps its box. With no clear place it returns undefined, or the last one if `must`.
 */
export function placer(plot: Box, curves: Pt[][]) {
  const boxes: Box[] = [];
  const clear = (b: Box) =>
    b[0] >= plot[0] && b[2] <= plot[2] && b[1] >= plot[1] && b[3] <= plot[3]
    && !boxes.some((o) => b[0] < o[2] + 6 && b[2] > o[0] - 6 && b[1] < o[3] + 2 && b[3] > o[1] - 2)
    && !curves.some((c) => { const h = heights(c, b[0] - 3, b[2] + 3); return h.length > 0 && Math.min(...h) < b[3] + 2 && Math.max(...h) > b[1] - 2; });
  return {
    boxes,
    put(text: string, fs: number, places: Place[], must = false): Place | undefined {
      const p = places.find((q) => clear(textBox(text, fs, q))) ?? (must ? places[places.length - 1] : undefined);
      if (p) boxes.push(textBox(text, fs, p));
      return p;
    },
  };
}

/** Places around a dot: beside it, above and below, then further away. */
export const around = (x: number, y: number, r = 5): Place[] =>
  [r + 3, r + 12, r + 24].flatMap((d): Place[] => [
    [x + r + 4, y - d, 'start'], [x - r - 4, y + d + 9, 'end'], [x - r - 4, y - d, 'end'], [x + r + 4, y + d + 9, 'start'],
    [x, y - d - 3, 'middle'], [x, y + d + 12, 'middle'],
  ]);

/** Places along a curve: above it or below it, from the fraction `from` to the fraction `to` of its length in x. */
export function along(c: Pt[], side: 'above' | 'below', from = 0.05, to = 0.95): Place[] {
  const xa = c[0][0], xb = c[c.length - 1][0], out: Place[] = [];
  for (const gap of [8, 13, 19]) for (let k = 0; k <= 24; k++) {
    const x = xa + (xb - xa) * (from + ((to - from) * k) / 24), y = heights(c, x, x)[0];
    if (y === undefined) continue;
    for (const a of ['start', 'end'] as Anchor[]) out.push([x, side === 'above' ? y - gap : y + gap + 9, a]);
  }
  return out;
}

/** Breaks each line with `data-grid` where it would run through a label. Call it when the svg is complete. */
export function clearGrid(svg: SVGSVGElement) {
  const boxes = [...svg.querySelectorAll<SVGTextElement>('text:not([transform])')].map((t) => t.getBBox()).filter((b) => b.width > 0);
  svg.querySelectorAll<SVGLineElement>('line[data-grid]').forEach((l) => {
    const n = (k: string) => +l.getAttribute(k)!, up = n('x1') === n('x2'), at = up ? n('x1') : n('y1'), k = up ? 'y' : 'x';
    let from = Math.min(n(`${k}1`), n(`${k}2`));
    const to = Math.max(n(`${k}1`), n(`${k}2`));
    const cuts = boxes.filter((b) => (up ? at > b.x - 3 && at < b.x + b.width + 3 : at > b.y && at < b.y + b.height))
      .map((b) => (up ? [b.y, b.y + b.height] : [b.x - 4, b.x + b.width + 4])).sort((a, b) => a[0] - b[0]);
    if (!cuts.length) return;
    for (const [a, b] of [...cuts, [to, to]]) {
      if (Math.min(a, to) > from + 1) {
        const s = l.cloneNode() as SVGLineElement;
        s.setAttribute(`${k}1`, String(from)); s.setAttribute(`${k}2`, String(Math.min(a, to)));
        l.before(s);
      }
      from = Math.max(from, b);
    }
    l.remove();
  });
}
