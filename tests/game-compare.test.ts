// The comparison of four motors on the page about trade studies: its numbers are those of the game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHOICES } from '../src/lib/game/options.ts';
import { factsOf, swap } from '../src/lib/game/swap.ts';
import { TEMPLATES, buildTemplate } from '../src/lib/game/templates.ts';

const page = readFileSync(new URL('../src/content/docs/materials/trade-study.mdx', import.meta.url), 'utf8');
const base = buildTemplate(TEMPLATES.find((t) => t.key === 'work')!), choice = (k: string) => CHOICES.find((c) => c.key === k)!;
const FOUR = [['Star, steel case', 'port', 'star'], ['Round bore', 'port', 'circular'], ['Slotted', 'port', 'slots'], ['Wound carbon case', 'caseMat', 'carbon']] as const;
const motor = (k: string, v: string, fair: boolean) => { const d = swap(base, choice(k), v, fair).design; return { d, f: factsOf(d) }; };

test('trade study: the tables of the four motors are what the game gives', () => {
  for (const fair of [false, true]) for (const [name, k, v] of FOUR) {
    const { d, f } = motor(k, v, fair), cells = [name, ...(fair ? [d.throatD.toFixed(1), d.wall.toFixed(2)] : []), f.peak.toFixed(1), (f.hold / f.peak).toFixed(2), f.mass.toFixed(1), f.impulse.toFixed(1), (f.impulse / f.mass).toFixed(2 + 1), ...(fair ? [f.mean.toFixed(1), f.time.toFixed(1)] : [])], row = `| ${cells.join(' | ')} |`;
    assert.ok(page.includes(row), row);
  }
});

test('trade study: what the text says of them', () => {
  const each = (fair: boolean) => FOUR.map(([, k, v]) => { const { f } = motor(k, v, fair); return f.impulse / f.mass; }), asIs = each(false), fair = each(true), more = (a: number[], i: number) => `${(100 * (a[i] / a[0] - 1)).toFixed(1).replace('-', '−')}%`;
  assert.ok(asIs[1] < asIs[0] && fair[1] > fair[0], 'the round bore and the star change places');
  for (const s of [more(asIs, 2), more(fair, 2), more(fair, 3)]) assert.ok(page.includes(s), s);
  // the same basis: one peak pressure and one strength
  for (const [, k, v] of FOUR) { const { f } = motor(k, v, true), was = factsOf(base); assert.ok(Math.abs(f.peak / was.peak - 1) < 0.01 && f.hold / was.hold > 0.999 && f.hold / was.hold < 1.02); }
});
