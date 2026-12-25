// The topic and phase icons: Tabler outline icons (MIT licence, @tabler/icons), gathered at build time into one SVG
// sprite (src/pages/topic-icons.svg.ts). A page refers to each icon with <use> (src/components/hud/Ico.astro), so the
// browser loads the sprite once and caches it. Server-side only: never import this file from a client script, because
// it reads the whole Tabler set.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PHASES, ZONE_PLAN } from '../data/zones.mjs';

type IconNode = [string, Record<string, string | number>];
// The package exports only its SVG folder, so read the node list from the project's node_modules (the build runs there).
let SET: Record<string, IconNode[]> | null = null;
const set = () => (SET ??= JSON.parse(readFileSync(join(process.cwd(), 'node_modules/@tabler/icons/tabler-nodes-outline.json'), 'utf8')));

/** The icons of the controls: the header, and the arrows between topics. */
const CONTROLS = ['player-pause', 'player-play', 'sun', 'moon', 'planet', 'chevron-left', 'chevron-right', 'arrow-right', 'search',
  'calculator', 'table', 'printer', 'list-details', 'ruler-measure', 'atom', 'file-text', 'math-function'];
/** Every icon that the navigation and the controls use, once each. */
export const ICONS: string[] = [...new Set([...PHASES.map((p) => p.ico), ...ZONE_PLAN.map((z) => z[3]), ...CONTROLS])];

const attr = (v: string | number) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** One icon as a <symbol>. Stroke colour and width come from the element that uses it (currentColor, CSS). */
export function symbolOf(name: string) {
  const parts = set()[name];
  if (!parts) throw new Error(`There is no Tabler outline icon "${name}"`);
  const body = parts.map(([tag, a]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${attr(v)}"`).join(' ')}/>`).join('');
  return `<symbol id="${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${body}</symbol>`;
}

/** The sprite with every icon of the navigation. */
export const sprite = () => `<svg xmlns="http://www.w3.org/2000/svg">${ICONS.map(symbolOf).join('')}</svg>`;
