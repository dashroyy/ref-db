// Small surprises hidden in the game, found by chance. The list is here: the name of each and what its card says once it is found. Where each hides is in src/game/eggs/.
// Finding one is kept in this browser (src/game/found.ts) and earns a hidden achievement. None stands in the way of the work, and none appears in a report or a file.
// The same store keeps plain counts of things done ('fired', 'shared'), which achievements read as well.

export interface Egg { key: string; /** Its name, shown only once it is found. */ name: string; /** One sentence on its card, said with a smile. */ say: string }
export const EGGS: Egg[] = [
  { key: 'dashlabs', name: 'DashLabs was here', say: 'A test rocket that came down early. They will get it next time.' },
];
export const EGG_KEY = 'refdb-motor-eggs', TALLY_KEY = 'refdb-motor-tally';
/** The eggs found, oldest first, as kept in the browser. Whatever is not a known egg is dropped. */
export function readEggs(text: string | null | undefined): string[] { try { const v: unknown = JSON.parse(text ?? '[]'); return Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === 'string' && EGGS.some((e) => e.key === k)))] : []; } catch { return []; } }
/** How often things were done that an achievement counts. A name is short and plain, and a count never falls. */
export type Tally = Record<string, number>;
export function readTally(text: string | null | undefined): Tally {
  try { const v: unknown = JSON.parse(text ?? '{}'), out: Tally = {}; if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, n] of Object.entries(v)) if (/^[a-z][a-z0-9.-]{0,23}$/.test(k) && typeof n === 'number' && Number.isFinite(n) && n > 0) out[k] = Math.min(1e9, Math.floor(n)); return out; } catch { return {}; }
}
