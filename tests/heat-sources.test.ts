// The heat data of the game's materials: conductivity, heat capacity and density. Each number has a source in src/data/heat.json, or it is said there that none was found, and then the game marks it or it is typical.
// The game and the website show the same number, also where the library has only the value of the family.
import test from 'node:test';
import assert from 'node:assert/strict';
import heat from '../src/data/heat.json' with { type: 'json' };
import { MATERIALS, material } from '../src/lib/materials.ts';
import { CASE_METALS, CLOSURES, CONES, INSERTS, INSULATION, isGame, type Solid, type Stock } from '../src/lib/game/stock.ts';

type Row = [how: string, source: string, says: string]; const ROWS = heat.materials as unknown as Record<string, Record<'k' | 'cp' | 'rho', Row>>, SOURCES = heat.sources as Record<string, string>;
const LIKE: Record<string, string> = { carbon: 'Carbon/epoxy, filament-wound case (hoop)', t800: 'Carbon/epoxy, filament-wound case (hoop)', aramid: 'Aramid/epoxy (Kevlar)', glass: 'S-glass/epoxy' };
/** Differences that wait for the next version of the contracts, or stand in in-step.test.ts with their reason: table, material, what. */
const WAIT = new Set(['CASE_METALS aluminium rho', 'CLOSURES al rho', 'CLOSURES al k', 'INSERTS pyro k', 'INSERTS pyro cp']);
const all = Object.entries({ CASE_METALS, INSULATION, INSERTS, CONES, CLOSURES }).flatMap(([t, list]) => Object.entries(list).map(([k, m]) => ({ at: `${t} ${k}`, k, m: m as Stock & { heat: Solid } })));

test('every heat value of the game has a source, or says that it has none', () => {
  const used = new Set<string>(); let read = 0, none = 0;
  for (const { at, k, m } of all) {
    const name = m.lib ? material(m.lib)!.name : LIKE[k], row = ROWS[name] ?? assert.fail(`${at}: ${name} is not in heat.json`); used.add(name);
    for (const p of ['k', 'cp', 'rho'] as const) { const [how, source, says] = row[p]; assert.ok(['read', 'search', 'none'].includes(how), `${at} ${p}`); if (how === 'none') none++; else { assert.ok(SOURCES[source], `${at} ${p}: no source ${source}`); assert.match(says, /\d/, `${at} ${p}: what the source says`); if (how === 'read') read++; } if (source) assert.ok(SOURCES[source], source); }
    // a value that the text calls a game value is marked in the stock too, for the page shows the mark
    for (const p of ['k', 'cp'] as const) if (/^GAME/.test(row[p][2])) assert.ok(isGame(m, p) || !m.lib, `${at} ${p} is a game value without its mark`);
  }
  assert.deepEqual(Object.keys(ROWS).filter((n) => !used.has(n)), []); assert.ok(read > 40, `${read} read, ${none} without a source`);
  for (const n of Object.keys(ROWS)) assert.ok(MATERIALS.some((m) => m.name === n), n);
});
test('a source that was read agrees with the value: the first number of its row that is in our unit is within a tenth', () => {
  // the rows that give ours another way say so: a mean of a warm wall, a mean of two directions, another temperature
  const other = /ours is|is the mean|Ours, |only nominal|cal|Btu|lb\/|figure|of that model|through the thickness/;
  for (const [n, row] of Object.entries(ROWS)) for (const p of ['k', 'cp', 'rho'] as const) { const [how, , says] = row[p]; if (how !== 'read' || other.test(says)) continue; const v = +/[\d.]*\d/.exec(says)![0], q = MATERIALS.find((m) => m.name === n)!, is = p === 'k' ? (q.kz ?? q.k!) : q[p]!; assert.ok(Math.abs(v / is - 1) <= 0.1, `${n} ${p}: the library has ${is}, the source ${v}`); }
});
test('the game and the website show the same heat values, those of the family too', () => {
  for (const { at, m } of all) { if (!m.lib) continue; const q = material(m.lib)!; for (const p of ['k', 'cp', 'rho'] as const) { const site = p === 'k' ? (q.kz ?? q.k) : q[p]; if (site === undefined || WAIT.has(`${at} ${p}`)) continue; assert.equal(m.heat[p], site, `${at} ${p}: the game has ${m.heat[p]} and the site ${site}`); } }
  for (const w of WAIT) { const [t, k, p] = w.split(' '), { m } = all.find((v) => v.at === `${t} ${k}`)!; assert.notEqual(m.heat[p as 'k'], material(m.lib!)![p as 'k'], `${w} agrees now: take it out of WAIT`); }
});
