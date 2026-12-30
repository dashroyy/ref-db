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

/** Where a saved design came from: the contract that was on the bench (its code and title), and the last check of it there, if this very motor was checked. */
export interface SavedFrom { code: string; title: string; check?: { met: number; of: number; points: number | null } }
/** `from` and `at` (when it was saved, ms) are absent in designs saved before the shelf knew them, and for a motor of the sandbox there is no `from`. */
export interface Saved { name: string; d: MotorDesign; mass: Record<string, number>; from?: SavedFrom; at?: number }
export const MOST_SAVED = 24;
const whole = (v: unknown, most: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= most ? v : -1);
const readFrom = (v: unknown): SavedFrom | null => {
  const o = (v ?? {}) as Record<string, unknown>, code = typeof o.code === 'string' && /^[\w-]{1,40}$/.test(o.code) ? o.code : '', c = (o.check ?? {}) as Record<string, unknown>, of = whole(c.of, 99), met = whole(c.met, 99); if (!code) return null;
  return { code, title: String(o.title ?? '').slice(0, 80), ...(of > 0 && met >= 0 && met <= of ? { check: { met, of, points: typeof c.points === 'number' && Number.isFinite(c.points) ? Math.max(0, Math.min(100, c.points)) : null } } : {}) };
};
/** The saved designs, from the storage of the browser. An entry that is broken is left out, and does not spoil the others. */
export function readSaved(text: string | null): Saved[] {
  let all: unknown; try { all = JSON.parse(text ?? '[]'); } catch { return []; } if (!Array.isArray(all)) return [];
  return all.flatMap((v: unknown) => {
    const s = (v ?? {}) as Partial<Saved>, d = readDesign(s.d), m = s.mass && typeof s.mass === 'object' ? Object.values(s.mass) : [], from = readFrom(s.from);
    return d && m.length && m.every(Number.isFinite) ? [{ name: String(s.name ?? 'Design').slice(0, LONGEST_NAME), d, mass: s.mass!, ...(from ? { from } : {}), ...(typeof s.at === 'number' && Number.isFinite(s.at) && s.at > 0 ? { at: s.at } : {}) }] : [];
  }).slice(0, MOST_SAVED);
}
/** A name is 24 letters at the most as the player types it; the number that keeps two names apart may stand behind that. */
export const LONGEST_NAME = 30;
/** The first name of a design that is saved from a contract: its code and the start of its title, so that the list says where each came from. "c-1 Weather rocket", then "c-1 Weather rocket 2". */
export function nameFrom(code: string, title: string): string {
  const words = title.replace(/^(light |small |short |long )?motors? for (an? |the )?/i, '').trim().split(/\s+/), most = 20; let s = code; for (const w of words) { if (`${s} ${w}`.length > most) break; s += ` ${w}`; }
  return s === code ? `${code} design` : s.replace(/^(\S+ )(.)/, (_, c: string, l: string) => c + l.toUpperCase());
}
/** The saved designs in the order of a list: as they were saved (the newest last, as before), the newest first, or by their contract and then the newest first. Designs without a date count as the oldest, and those without a contract stand last. */
export function sortSaved(all: Saved[], by: 'saved' | 'newest' | 'contract'): Saved[] {
  if (by === 'saved') return all; const at = new Map(all.map((s, i) => [s, (s.at ?? 0) + i * 1e-3])), newest = (a: Saved, b: Saved) => at.get(b)! - at.get(a)!;
  return [...all].sort(by === 'newest' ? newest : (a, b) => (a.from?.code === b.from?.code ? newest(a, b) : !a.from ? 1 : !b.from ? -1 : a.from.code < b.from.code ? -1 : 1));
}
/** Where and when a saved design came from, in one line: "c-1 Light motor for a weather rocket · 30 Dec 2026 · 5 of 6 lines". "–" for a design from before the shelf kept this. */
export function sayFrom(s: Saved): string {
  const c = s.from?.check, day = s.at ? new Date(s.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  return [s.from ? `${s.from.code} ${s.from.title}`.trim() : s.at ? 'Sandbox' : '', day, c ? `${c.met === c.of ? 'every line met' : `${c.met} of ${c.of} lines`}${c.points === null ? '' : `, ${c.points.toFixed(1)} points`}` : ''].filter(Boolean).join(' · ') || '–';
}
/** A name that no saved design has yet: this one, or the next free number behind it. "Mule" is followed by "Mule 2", and "Kestrel 7" by "Kestrel 8". */
export function freeName(name: string, all: { name: string }[]): string {
  const taken = new Set(all.map((s) => s.name)), [, stem, k] = /^(.*?)(?: (\d{1,6}))?$/.exec(name)!; let n = name, i = +(k ?? 1); while (taken.has(n)) n = `${stem} ${++i}`; return n;
}
