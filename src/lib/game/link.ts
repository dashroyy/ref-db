// A design as text: in a link, and in the list of saved designs. Whatever comes back goes through readDesign, so that every
// value is held in its range.
import { idOf, readDesign } from './contract.ts';
import type { MotorDesign } from './motor.ts';

/** The same motor, down to the name, the paint and the name of its propellant. The order in which its choices were made does not count. */
export const sameDesign = (a: MotorDesign, b: MotorDesign) => a === b || (a.name === b.name && a.paint === b.paint && a.mixName === b.mixName && idOf(a) === idOf(b));
/** The same motor to build and fire, whatever its name and paint. */
export const sameMotor = (a: MotorDesign, b: MotorDesign) => a === b || idOf(a) === idOf(b);

/** The end of a link, from the #: the design in UTF-8, so that a name in any alphabet gets through, as base64 that is safe in an address. */
export function linkOf(d: MotorDesign): string {
  let s = ''; for (const b of new TextEncoder().encode(JSON.stringify(d))) s += String.fromCharCode(b);
  return `#d=${btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}
/** The design in a link. Null if the link is broken, undefined if it is no link to a design at all. */
export function readLink(hash: string): MotorDesign | null | undefined {
  const m = /^#d=([\w-]*)/.exec(hash); if (!m) return undefined;
  try {
    const s = atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), bytes = Uint8Array.from(s, (c) => c.charCodeAt(0));
    let text = s; try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { /* a link from before UTF-8: one byte is one letter */ }
    return readDesign(JSON.parse(text));
  } catch { return null; }
}

export interface Saved { name: string; d: MotorDesign; mass: Record<string, number> }
export const MOST_SAVED = 24;
/** The saved designs, from the storage of the browser. An entry that is broken is left out, and does not spoil the others. */
export function readSaved(text: string | null): Saved[] {
  let all: unknown; try { all = JSON.parse(text ?? '[]'); } catch { return []; } if (!Array.isArray(all)) return [];
  return all.flatMap((v: unknown) => {
    const s = (v ?? {}) as Partial<Saved>, d = readDesign(s.d), m = s.mass && typeof s.mass === 'object' ? Object.values(s.mass) : [];
    return d && m.length && m.every(Number.isFinite) ? [{ name: String(s.name ?? 'Design').slice(0, 24), d, mass: s.mass! }] : [];
  }).slice(0, MOST_SAVED);
}
/** A name that no saved design has yet: this one, or the next free number behind it. "Mule" is followed by "Mule 2", and "Kestrel 7" by "Kestrel 8". */
export function freeName(name: string, all: { name: string }[]): string {
  const taken = new Set(all.map((s) => s.name)), [, stem, k] = /^(.*?)(?: (\d{1,6}))?$/.exec(name)!; let n = name, i = +(k ?? 1); while (taken.has(n)) n = `${stem} ${++i}`; return n;
}
