import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guess } from '../src/lib/lost.ts';
import { BRIEFING, route } from '../src/data/zones.mjs';
import { TOOLS } from '../src/data/tools.ts';

const pages = [...route().filter((z) => z.slug), ...BRIEFING].map((z) => [z.slug!, z.label, TOOLS.filter((t) => t.page === z.slug).map((t) => t.title).join(' ')]);
const first = (path: string) => guess(path, pages)[0]?.[0];

test('a wrong address leads to the page that it means', () => {
  for (const [path, slug] of [['/motor/case-size', 'motor/case-sizing'], ['/bolted-joint', 'joints/bolted-joints'], ['/seals/oring-design/', 'seals/o-ring-design'], ['/nozzles.html', 'motor/nozzle'], ['/welding', 'make/welding'], ['/material-selection', 'materials/selection'], ['/drawing/gdandt', 'drawing/gdt'], ['/calculator', 'start/calculators'], ['/buckling', 'verify/shell-buckling']])
    assert.equal(first(path), slug, path);
});

test('the right last word finds a page in any folder, and nonsense finds nothing', () => {
  for (const [slug] of pages) assert.equal(first(`/old/${slug.split('/').pop()}`), slug, slug);
  assert.deepEqual(guess('/xyz', pages), []); assert.deepEqual(guess('/', pages), []); assert.deepEqual(guess('/wp-login.php', pages), []);
});
