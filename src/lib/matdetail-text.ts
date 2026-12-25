// The types and the text of a detail record (see matdetail.ts), apart from the data, so that the browser script of the
// datasheet does not carry the JSON.

/** S, A, B: the bases of MIL-HDBK-5; min: a specification minimum; typ: a typical value. */
export type Basis = 'S' | 'A' | 'B' | 'min' | 'typ';
export type Comp = [string, number | null | 'bal', number | null];
export interface Detail {
  form?: string; basis: Basis;
  /** elongation at break, % */ el?: number;
  hard?: string;
  /** solidus and liquidus, °C */ melt?: [number, number];
  /** element, minimum, maximum in wt% (null: no limit); [element, 'bal', null] is the balance */ comp?: Comp[];
  ht?: string;
  /** [°C, yield MPa, ultimate MPa], in ascending temperature, from one source */ hot?: [number, number | null, number | null][];
  /** what the source of the hot strengths does not say, for example the time at heat */ hotNote?: string;
  /** resistance to stress corrosion cracking: tables I, II and III of MSFC-STD-3029 */ scc?: 'high' | 'moderate' | 'low'; sccNote?: string;
  /** stress MPa, cycles, stress ratio, surface */ fat?: [number, number, number | null, string];
  note?: string; src: string[];
}
export interface Source { t: string; u: string }

export const BASIS_TEXT: Record<Basis, string> = {
  S: 'S-basis: the specification minimum', A: 'A-basis (99% of values, 95% confidence)', B: 'B-basis (90% of values, 95% confidence)',
  min: 'specification minimum', typ: 'typical',
};
export const SCC_TEXT = { high: 'high (MSFC-STD-3029, Table I)', moderate: 'moderate (Table II): needs a justification', low: 'low (Table III): avoid sustained tension' } as const;

/** "15.0–17.5" for a range, "≤ 0.07" for a maximum, "balance". */
export function compText([, lo, hi]: Comp) {
  if (lo === 'bal') return 'balance';
  if (lo === null) return hi === null ? '—' : `≤ ${hi}`;
  return hi === null ? `≥ ${lo}` : lo === hi ? `${lo}` : `${lo}–${hi}`;
}

/** Yield and ultimate at a temperature, linear between the published points. Undefined outside them. */
export function strengthAt(d: Pick<Detail, 'hot'>, T: number) {
  const h = d.hot;
  if (!h || h.length < 2 || T < h[0][0] || T > h[h.length - 1][0]) return undefined;
  const i = Math.max(1, h.findIndex((p) => p[0] >= T)), a = h[i - 1], b = h[i], u = (T - a[0]) / (b[0] - a[0]);
  const mix = (p: number | null, q: number | null) => (p === null || q === null ? undefined : p + u * (q - p));
  return { Fty: mix(a[1], b[1]), Ftu: mix(a[2], b[2]) };
}

/** A curve of the strength-temperature chart, with the yield and ultimate that the table above the chart prints. */
export interface HotSet { name: string; tag?: string; d: Pick<Detail, 'basis' | 'hot' | 'hotNote'>; Fty?: number; Ftu?: number }

/** The point of a curve at room temperature (15 to 30 °C), if yield or ultimate is more than 5% away from the table. */
export function hotOffset({ d, Fty, Ftu }: HotSet) {
  const p = d.hot?.find((q) => q[0] >= 15 && q[0] <= 30);
  const off = (v: number | null, w?: number) => v !== null && !!w && Math.abs(v / w - 1) > 0.05;
  return p && (off(p[1], Fty) || off(p[2], Ftu)) ? p : undefined;
}

/** The caption of the chart. It says "short time at heat" only when no source leaves the time open, and it tells the
 *  reader when a curve does not start from the strength in the table. */
export function hotCaption(sets: HotSet[]) {
  const names = sets.map((s) => `${s.name}${sets.length > 1 && s.tag ? ` (${s.tag})` : ''}`).join(' and ');
  const notes = [...new Set(sets.map((s) => s.d.hotNote).filter(Boolean))];
  const offs = sets.map((s) => ({ s, p: hotOffset(s) })).filter((x) => x.p).map(({ s, p }) => {
    const why = s.d.basis === 'typ' ? 'comes from another source' : `gives the ${BASIS_TEXT[s.d.basis].replace(/^.*: the /, '')}`;
    return `The curve of ${s.name} is at ${p![1] ?? '—'}/${p![2] ?? '—'} MPa (yield/ultimate) at ${p![0]} °C, not at the ${s.Fty ?? '—'}/${s.Ftu ?? '—'} MPa of the table. The table ${why}, so use the shape of the curve, not its level.`;
  });
  return [`Strength at temperature${notes.length ? '' : ' after a short time at heat'}: ${names}.`, ...notes, ...offs,
    'Long exposure can lower it further. The points are published values, and the lines only join them.'].join(' ');
}
