// Collects what the search answers directly: the calculators, the topics, the symbols, the standards, the alloy names and the
// materials with their properties. src/pages/lookup.json.ts writes it into one file at the build; tests/lookup.test.ts uses it too.
import { MATERIALS } from './materials.ts';
import { matchRows } from './datasheet.ts';
import { brief } from './describe.ts';
import { PROPS, type Entry, type Lookup, type Mat } from './lookup.ts';
import { TOOLS, linkOf } from '../data/tools.ts';
import { SYMBOLS } from '../data/symbols.ts';
import { THREAD_TABLES } from './threadtables.ts';
import { ORING_TABLES } from './oringtables.ts';
import type { RefTable } from './reftables.ts';
import { BRIEFING, PHASES, route, word } from '../data/zones.mjs';
import xref from '../data/xref.json' with { type: 'json' };
import standards from '../data/standards.json' with { type: 'json' };

type Row = Parameters<typeof matchRows>[1][number];
/** The anchor of a heading, as the page makes it. */
export const anchor = (s: string) => s.toLowerCase().replace(/\\/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
const real = (x: string) => !!x && x !== '—';
const names = (r: Row) => [r.enNo, r.en, r.legacyBs, r.uns, r.aero].filter(real).join(' · ').replace(/ ?\((nearest|see note|no direct)\)/g, '');
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Number(x.toPrecision(4)) : null);

/** `pages`: the title and the description of each page by its folder/name. */
export function lookupData(pages: Map<string, { title: string; description?: string }>): Lookup {
  const phase = (k: string) => word(PHASES.find((p) => p.k === k)!.n), zones = route().filter((z) => z.slug), label = new Map(zones.map((z) => [z.slug, z.label]));
  const entries: Entry[] = [
    { k: 'game', t: 'Rocket Engineer Simulator', s: 'Design a motor, make it and fire it on a test stand, in 3D', u: 'game/', w: 'game play simulator simulation' },
    ...TOOLS.map((t): Entry => ({ k: 'tool', t: t.title, s: t.does, u: linkOf(t, '/').slice(1), w: [t.words, label.get(t.page), t.kind ? '' : 'calculator'].filter(Boolean).join(' ') })),
    ...zones.map((z): Entry => ({ k: 'topic', t: z.label, s: brief(pages.get(z.slug!)?.description ?? '') || phase(z.phase), u: `${z.slug}/`, w: z.key })),
    ...BRIEFING.map((b): Entry => ({ k: 'topic', t: b.label, s: 'Guide', u: `${b.slug}/`, ...(b.slug === 'start/quiz' ? { w: 'quizzes test questions check what you know' } : b.slug === 'privacy' ? { w: 'email mail support data protection cookies storage delete report a problem error bug feedback' } : {}) })),
    ...SYMBOLS.map((s): Entry => ({ k: 'symbol', t: s.s, n: s.name, s: `${s.unit ? `In ${s.unit}. ` : ''}Explained in ${label.get(s.page)}`, u: `${s.page}/${s.at ? `#${anchor(s.at)}` : ''}`, w: s.w })),
    ...standards.standards.map((s): Entry => ({ k: 'standard', t: s.ref, s: s.title })),
    ...(xref.rows as Row[]).map((r): Entry => ({ k: 'alloy', t: r.name, s: names(r) })),
  ];
  const materials = MATERIALS.map((m): Mat => {
    const v: Record<string, unknown> = { Fty: m.Fty, Ftu: m.Ftu, E: m.E && m.E / 1000, rho: m.rho && m.rho / 1000, kic: m.kicDefault ? null : m.kic, alpha: m.alpha && m.alpha * 1e6, k: m.k, cp: m.defaults?.includes('cp') ? null : m.cp, maxT: m.maxT };
    return { n: m.name, key: m.key, f: m.familyName, v: PROPS.map((p) => num(v[p.key])), w: [...new Set(matchRows(m, xref.rows as Row[]).slice(0, 2).flatMap((r) => [r.enNo, r.uns, r.legacyBs, r.en]).filter(real))].join(' ') };
  });
  // the names of the tables and of their columns; the rows stay in their own files
  const heads = (list: RefTable[]) => list.map((t) => ({ key: t.key, group: t.group, name: t.name, std: t.std, cols: t.cols, rows: [], n: t.rows.length }));
  const tables = [{ page: 'joints/thread-data', file: 'thread-tables.json', list: heads(THREAD_TABLES) }, { page: 'seals/o-ring-data', file: 'oring-tables.json', list: heads(ORING_TABLES) }];
  return { entries, materials, tables };
}
