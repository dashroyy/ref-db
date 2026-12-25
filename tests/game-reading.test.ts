// The left pane: what is new is brought into sight whole, and the tree gives way to the card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scrollFor } from '../src/game/reading.ts';

test('a text that is new is scrolled into sight by no more than it takes, and a long one starts at its top', () => {
  assert.equal(scrollFor(200, 300, 100, 400), 0, 'it is in sight already'); assert.equal(scrollFor(350, 450, 100, 400), 50, 'its foot is cut off'); assert.equal(scrollFor(60, 160, 100, 400), -40, 'its top is cut off'); assert.equal(scrollFor(300, 900, 100, 400), 200, 'it is longer than the room');
  for (let i = 0; i < 200; i++) { const top = i * 7 - 400, end = top + 20 + ((i * 37) % 260), by = scrollFor(top, end, 100, 400); assert.ok(top - by >= 100 && end - by <= 400, `${top} to ${end}`); }
});
test('the style sheet lets the tree shrink before the card does, and leaves it some rows', () => {
  const css = readFileSync(new URL('../src/pages/game/index.astro', import.meta.url), 'utf8'), one = (re: RegExp) => { const m = re.exec(css); assert.ok(m, String(re)); return m.slice(1).map(Number); };
  const [roll] = one(/> \.roll \{ flex: 1 ([\d.]+) auto; \}/), [tree] = one(/#model \{ flex: 0 ([\d.]+) auto; \}/), [rows] = one(/#model\[open\] \{ min-height: calc\(([\d.]+) \* var\(--strip\)\); \}/);
  assert.ok(roll >= 1, 'below 1 only a part of what is missing would be taken away, and the card would run out of the pane'); assert.ok(tree >= 1000 * roll); assert.ok(rows >= 4);
});
