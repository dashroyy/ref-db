// What a missed line of a check names as worth changing is what really moves it. Every size of a motor is made a fifth smaller and a quarter larger, and every choice that is named (and those that are not) is swapped at the same peak pressure
// and strength. Each line is read again, and the lists of both cards are held against that: the one under a missed line of a contract (begin.ts) and the one of the usual check in the sandbox (places.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { curesOf } from '../src/lib/game/begin.ts';
import { burnBackOf, fieldsOf, getField, rangeOf, review, setField, type Extra, type Order } from '../src/lib/game/contract.ts';
import { MISSIONS } from '../src/lib/game/missions.ts';
import type { MotorDesign } from '../src/lib/game/motor.ts';
import { choicesOf, offered, type Part } from '../src/lib/game/options.ts';
import { moversOf } from '../src/lib/game/places.ts';
import { swap } from '../src/lib/game/swap.ts';
import { hotAtEnds } from '../src/lib/game/usual.ts';

const EXTRA: Extra[] = (['length', 'burnMin', 'burnMax', 'wear', 'skin', 'thrust', 'boost', 'sustain'] as const).map((key) => ({ key, limit: 5 })), PARTS: Part[] = ['case', 'insulation', 'charge', 'propellant', 'closure', 'throat', 'cone'];
type Moves = Record<string, Record<string, number>>; // row → line → the largest change, as a logarithm
interface Seen { name: string; d: MotorDesign; ends: Record<string, boolean>; weak: 'case' | 'dome' | 'closure'; moves: Moves; lines: string[] }
/** Every row of a motor and how far it moves each line. `all`: every choice too, and not only what is named. */
function seenOf(name: string, d: MotorDesign, from: Order, all: string[]): Seen {
  const o = { ...from, areaRatio: 1.5, extra: EXTRA }, see = (e: MotorDesign) => { const r = review(e, burnBackOf(e), o); return r.hot.burst || r.cold.burst ? null : r; }, r0 = see(d)!, was = new Map(r0.checks.map((c) => [c.key as string, c.is])), moves: Moves = {};
  const put = (row: string, e: MotorDesign) => { const r = see(e), m = (moves[row] ??= {}); if (r) for (const c of r.checks) { const v = Math.abs(Math.log(c.is / was.get(c.key)!)); if (Number.isFinite(v)) m[c.key] = Math.max(m[c.key] ?? 0, v); } };
  for (const f of fieldsOf(d, false)) if (f.key !== 'caseOd') { const now = getField(d, f.key), [lo, hi] = rangeOf(f, d); for (const v of [0.8 * now, 1.25 * now]) { const w = Math.min(hi, Math.max(lo, v)); if (Math.abs(w - now) > 1e-9) put(f.key, setField(d, f.key, w, false, f.key === 'grainLength')); } }
  for (const part of PARTS) for (const c of choicesOf(part, d)) if (all.includes(c.key)) for (const { option, no } of offered(c, d, o)) if (!no && option.v !== c.now(d)) { let e: MotorDesign; try { e = swap(d, c, option.v).design; } catch { continue; } if (e !== d) put(`*${c.key}`, e); }
  const heat = r0.checks.find((c) => c.key === 'heat')!; return { name, d, ends: { heat: hotAtEnds(heat), skin: hotAtEnds(heat) }, weak: r0.hot.weakest, moves, lines: [...was.keys()] };
}
const [, two, , join] = MISSIONS, star = MISSIONS[7], rear = setField(two.chief, 'rear.slotD', 116, false), NAMED = ['port', 'rear', 'propellant', 'insert', 'insul', 'caseMat'];
let kept: Seen[] | null = null; const motors = () => (kept ??= [seenOf('round bore, slots at the nozzle', two.chief, two.order, NAMED), seenOf('shallow slots at the nozzle', rear, two.order, ['rear', 'propellant']), seenOf('finale', MISSIONS[8].chief, MISSIONS[8].order, []), seenOf('star', star.chief, star.order, NAMED), seenOf('bore in pieces', join.chief, join.order, ['port', 'propellant'])]);
/** Both lists for a line, as rows of the table: a choice has a star before it. */
const listsOf = (key: string, s: Seen): string[][] => [curesOf(key, s.d, s.weak, s.ends[key]).map((c) => (c.choice ? `*${c.key}` : c.key)), moversOf(key, s.d, s.ends[key]).map((m) => (m.to.choice ? `*${m.to.choice}` : m.to.size!))];
/** The sizes of the port stand under the choice of the port, so a link there leads to them. */
const OF_PORT = /^(tipD|valleyD|slotD|coreD|slotW|slots|points|d|fillet|segments|ends)$/;
/** These lines are about the charge. The others it moves too, by the time and the pressure, but then it moves every line: there the lists name what moves the line alone. */
const CHARGE = ['impulse', 'area', 'port', 'length', 'burnMin', 'burnMax', 'thrust', 'boost', 'sustain'];

test('every row that is named moves the line that it is named for', () => {
  for (const which of [0, 1]) { const best = new Map<string, number>(); for (const s of motors()) for (const key of s.lines) for (const row of listsOf(key, s)[which]) if (s.moves[row]) { const k = `${key} ${row}`; best.set(k, Math.max(best.get(k) ?? 0, s.moves[row][key] ?? 0)); } for (const [k, v] of best) assert.ok(v >= 0.03, `${k}: ${(100 * v).toFixed(1)}%`); assert.ok(best.size > 20, String(best.size)); }
});
test('no size that is left out moves a line much more than those that are named', () => {
  for (const s of motors()) for (const key of s.lines) for (const list of listsOf(key, s)) {
    const top = Math.max(...list.map((row) => s.moves[row]?.[key] ?? 0)); if (!list.some((row) => s.moves[row])) continue;
    for (const [row, m] of Object.entries(s.moves)) { if (row.startsWith('*') || list.includes(row) || (OF_PORT.test(row) && (list.includes('*port') || !CHARGE.includes(key)))) continue; assert.ok((m[key] ?? 0) <= Math.max(0.05, 1.6 * top), `${s.name}, ${key}: ${row} moves it by ${(100 * m[key]).toFixed(0)}%, and what is named (${list.join(', ')}) by ${(100 * top).toFixed(0)}%`); }
  }
});
test('on the lines about the charge the strongest choices are named: the port, the propellant and the second port', () => {
  for (const s of motors()) for (const key of s.lines) if (CHARGE.includes(key)) for (const list of listsOf(key, s)) { const top = Math.max(...list.map((row) => s.moves[row]?.[key] ?? 0)); for (const row of ['*port', '*propellant', '*rear']) if (s.moves[row] && !list.includes(row)) assert.ok((s.moves[row][key] ?? 0) <= Math.max(0.05, 2 * top), `${s.name}, ${key}: ${row} ${(100 * s.moves[row][key]).toFixed(0)}%, named ${(100 * top).toFixed(0)}%`); }
});
test('two levels of thrust: the length of the second port, its depth, the number and width of its slots, and the propellant are all named', () => {
  for (const s of motors().slice(0, 3)) for (const key of ['boost', 'sustain']) for (const list of listsOf(key, s)) for (const row of ['*rear', 'rear.share', 'rear.slotD', 'rear.slots', 'rear.slotW', '*propellant']) assert.ok(list.includes(row), `${s.name}, ${key}: ${row}`);
  const first = motors()[0].moves; assert.ok(first['rear.share'].boost > 3 * first['rear.slotW'].boost, 'the length counts for more than the width'); assert.ok(first['*propellant'].boost > 0.1);
});
