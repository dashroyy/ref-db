// The picture of a prediction and a firing: one row for each result. The bars are the ± of the prediction, the point is the measured value with the ± of its gauge. The figure and the
// calculator of the static firing page share it. All numbers are in % of the predicted value, and 0 is the prediction.

export interface Band { name: string; motors: number; all: number; seen: number; gauge: number; ok: boolean } // ± from motor to motor, ± with the doubt of the model as well; the measured difference and the ± of its gauge
/** A step of 1, 2 or 5 that makes at most `n` steps of the span. */
const stepOf = (span: number, n: number) => { const p = 10 ** Math.floor(Math.log10(span / n)); return [1, 2, 5, 10].map((k) => k * p).find((k) => k >= (span / n) * 0.999)!; };
const signed = (v: number, dp = 1) => `${v < -0.5 * 10 ** -dp ? '−' : v >= 0.5 * 10 ** -dp ? '+' : ''}${Math.abs(v).toFixed(dp)}`;

/** The markup inside an <svg> of the width `W`, and the height that it needs. The names come from the page, never from the reader. */
export function bandsSvg(rows: Band[], W: number): { H: number; body: string } {
  const slim = W < 520, L = slim ? 88 : 146, R = slim ? 70 : 118, TOP = slim ? 62 : 44, ROW = 46, H = TOP + rows.length * ROW + 46, x0 = L, x1 = W - R, mid = (x0 + x1) / 2, out: string[] = [], n1 = (v: number) => v.toFixed(1);
  const top = 1.06 * Math.max(1, ...rows.map((r) => Math.max(r.all, Math.abs(r.seen) + r.gauge))), X = (v: number) => mid + (v / top) * ((x1 - x0) / 2), step = stepOf(2 * top, slim ? 5 : 9), y1 = TOP + rows.length * ROW;
  const text = (x: number, y: number, s: string, fill = 'var(--rd-ink)', a = 'start', size = 12.5, more = '') => out.push(`<text x="${n1(x)}" y="${n1(y)}" text-anchor="${a}" font-size="${size}" fill="${fill}" ${more}>${s}</text>`);
  const bar = (v: number, y: number, h: number, o: number) => out.push(`<rect x="${n1(X(-v))}" y="${n1(y - h / 2)}" width="${n1(X(v) - X(-v))}" height="${h}" fill="var(--rd-blue)" fill-opacity="${o}"/>`);
  const dot = (x: number, y: number, ok: boolean) => out.push(`<circle cx="${n1(x)}" cy="${n1(y)}" r="5" fill="${ok ? 'var(--rd-ink)' : 'var(--rd-accent)'}" stroke="var(--rd-panel)" stroke-width="1.5"/>`);
  // what the marks mean
  const key: [number, (x: number, y: number) => void, string][] = [[26, (x, y) => out.push(`<rect x="${n1(x)}" y="${n1(y - 9)}" width="18" height="11" fill="var(--rd-blue)" fill-opacity="0.55"/>`), slim ? 'motor to motor' : 'from motor to motor'], [26, (x, y) => out.push(`<rect x="${n1(x)}" y="${n1(y - 9)}" width="18" height="11" fill="var(--rd-blue)" fill-opacity="0.2"/>`), slim ? 'and the model' : 'with the doubt of the model'], [26, (x, y) => dot(x + 9, y - 4, true), slim ? 'measured' : 'measured, with the ± of its gauge']];
  let kx = slim ? 8 : L, ky = 18; for (const [w, mark, s] of key) { const wide = w + 7.6 * s.length + 20; if (kx + wide > W + 14 && kx > 8) { kx = slim ? 8 : L; ky += 20; } mark(kx, ky); text(kx + w, ky, s, 'var(--rd-muted)'); kx += wide; }
  // the scale
  for (let k = -Math.floor(top / step); k <= Math.floor(top / step); k++) { const x = X(k * step); out.push(`<line x1="${n1(x)}" x2="${n1(x)}" y1="${TOP}" y2="${y1}" stroke="${k ? 'var(--rd-line)' : 'var(--rd-ink)'}" stroke-width="${k ? 1 : 1.4}"/>`); text(x, y1 + 17, signed(k * step, step < 1 ? 1 : 0), 'var(--rd-muted)', 'middle', 12); }
  text(slim ? W / 2 : mid, y1 + 36, 'difference from the prediction, %', 'var(--rd-ink)', 'middle');
  rows.forEach((r, i) => {
    const y = TOP + (i + 0.5) * ROW, c = r.ok ? 'var(--rd-ink)' : 'var(--rd-accent)', a = X(r.seen - r.gauge), b = X(r.seen + r.gauge);
    bar(r.all, y, 24, 0.2); bar(Math.min(r.all, r.motors), y, 24, 0.42);
    out.push(`<path d="M${n1(a)},${n1(y - 5)}v10M${n1(a)},${n1(y)}H${n1(b)}M${n1(b)},${n1(y - 5)}v10" fill="none" stroke="${c}" stroke-width="1.6"/>`); dot(X(r.seen), y, r.ok);
    const at = slim && r.name.length > 9 ? r.name.lastIndexOf(' ') : -1; if (at > 0) { text(x0 - 10, y - 3, r.name.slice(0, at), 'var(--rd-ink)', 'end'); text(x0 - 10, y + 12, r.name.slice(at + 1), 'var(--rd-ink)', 'end'); } else text(x0 - 10, y + 4, r.name, 'var(--rd-ink)', 'end'); text(x1 + 10, y - 3, `${signed(r.seen)}%`, c, 'start', 13, 'font-weight="700"'); text(x1 + 10, y + 13, `${slim ? '' : 'of '}± ${r.all.toFixed(1)}%`, 'var(--rd-muted)', 'start', 12);
  });
  return { H, body: out.join('') };
}
