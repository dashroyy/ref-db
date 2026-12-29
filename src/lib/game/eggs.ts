// Small surprises hidden in the game, found by chance. The list is here: the name of each and what its card says once it is found. Where each hides is in src/game/eggs/.
// Finding one is kept in this browser (src/game/found.ts) and earns a hidden achievement. None stands in the way of the work, and none appears in a report or a file.
// The same store keeps plain counts of things done ('fired', 'shared'), which achievements read as well.

export interface Egg { key: string; /** Its name, shown only once it is found. */ name: string; /** One or two short sentences on its card, said with a smile. */ say: string; /** Where it hides: at the test range, in the workshop, or on the page itself. Absent: not said. */ where?: 'range' | 'workshop' | 'page' }
export const EGGS: Egg[] = [
  { key: 'dashlabs', name: 'DashLabs test flight 7', say: 'A small test rocket that came down early. They will get it next time.', where: 'range' },
  { key: 'gnome', name: 'The range gnome', say: 'He wears ear defenders and has not missed a firing yet.', where: 'range' },
  { key: 'star', name: 'A falling star', say: 'It crossed the night sky over the range. Make a wish for the next firing.', where: 'range' },
  { key: 'newyear', name: 'Happy New Year', say: 'Fireworks behind the wood, for the first firing of the year.', where: 'range' },
  { key: 'cat', name: 'The workshop cat', say: 'Asleep on the warmest machine in the hall. Please do not wake her.', where: 'workshop' },
  { key: 'duck', name: 'The rubber duck', say: 'It listens to every problem and has never been wrong.', where: 'workshop' },
  { key: 'cheat', name: 'The old cheat code', say: 'Up, up, down, down. No extra lives here: a motor still has to pass its checks.', where: 'page' },
  { key: 'cube', name: 'Dizzy cube', say: 'Round and round it goes. The motor is the same from every side.', where: 'page' },
  { key: 'word', name: 'Kaboom', say: 'No part has that name. We work hard to keep it that way.', where: 'page' },
];
export const EGG_KEY = 'refdb-motor-eggs', TALLY_KEY = 'refdb-motor-tally';
/** The eggs found, oldest first, as kept in the browser. Whatever is not a known egg is dropped. */
export function readEggs(text: string | null | undefined): string[] { try { const v: unknown = JSON.parse(text ?? '[]'); return Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === 'string' && EGGS.some((e) => e.key === k)))] : []; } catch { return []; } }
/** How often things were done that an achievement counts. A name is short and plain, and a count never falls. */
export type Tally = Record<string, number>;
export function readTally(text: string | null | undefined): Tally {
  try { const v: unknown = JSON.parse(text ?? '{}'), out: Tally = {}; if (v && typeof v === 'object' && !Array.isArray(v)) for (const [k, n] of Object.entries(v)) if (/^[a-z][a-z0-9.-]{0,23}$/.test(k) && typeof n === 'number' && Number.isFinite(n) && n > 0) out[k] = Math.min(1e9, Math.floor(n)); return out; } catch { return {}; }
}
