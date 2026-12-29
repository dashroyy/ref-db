// The easter eggs: every one in the list has a place that hides it and tells it, its words are plain, the store keeps it once, and the code that writes reports and files cannot reach any of them.
// How they look is judged in pictures, not here.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { EGGS, EGG_KEY, readEggs } from '../src/lib/game/eggs.ts';
import { DASH_LOOK, dashParts, dashSvg } from '../src/game/eggs/dashlogo.ts';

const ROOT = resolve(import.meta.dirname, '..'), HERE = join(ROOT, 'src/game/eggs'), text = (f: string) => readFileSync(f, 'utf8'), files = readdirSync(HERE).filter((f) => f.endsWith('.ts'));
/** The table in index.ts: which file hides which egg. */
const HIDES = Object.fromEntries([...text(join(HERE, 'index.ts')).match(/export const HIDES[^=]*= \{([^}]*)\}/)![1].matchAll(/(\w+): '([\w.]+)'/g)].map((m) => [m[1], m[2]]));

test('every egg has one entry, a place that hides it, and a way to its card', () => {
  assert.equal(new Set(EGGS.map((e) => e.key)).size, EGGS.length); assert.deepEqual(Object.keys(HIDES).sort(), EGGS.map((e) => e.key).sort(), 'index.ts registers just the eggs of the list');
  for (const e of EGGS) { const f = join(HERE, HIDES[e.key]); assert.ok(existsSync(f), `${e.key}: ${HIDES[e.key]}`); assert.match(e.key, /^[a-z]+$/); }
  // a key is named where it is found: in its own file for the page, or in the file that puts its place together
  for (const e of EGGS) assert.ok(files.some((f) => f !== 'index.ts' && new RegExp(`['"]${e.key}['"]`).test(text(join(HERE, f)))), `${e.key} is told nowhere`);
  // found.ts is reached through the card alone, and every place hands its key to `tell`
  for (const f of files) if (f !== 'card.ts') assert.doesNotMatch(text(join(HERE, f)), /foundEgg|from '\.\.\/found\.ts'/, `${f} goes round the card`);
  assert.match(text(join(HERE, 'card.ts')), /foundEgg\(key\)/); const index = text(join(HERE, 'index.ts')); assert.match(index, /r\.found\(cam\.position\); if \(key\) tell\(key\)/); assert.match(index, /under\([^)]*\); if \(key\) tell\(key\)/); assert.match(index, /startPageEggs\(tell\)/);
  for (const k of ['cheat', 'cube', 'word']) assert.match(text(join(HERE, 'page.ts')), new RegExp(`tell\\('${k}'\\)`));
});

test('a good mix: the rocket and three more at the range, two in the workshop, three on the page', () => {
  const at = (w: string) => EGGS.filter((e) => e.where === w).map((e) => e.key); assert.equal(EGGS[0].key, 'dashlabs'); assert.equal(at('range').length, 4); assert.equal(at('workshop').length, 2); assert.equal(at('page').length, 3); assert.equal(EGGS.length, 9);
});

// The same rules as for the words of a contract (tests/game-plainwords.test.ts): no word of the trade, nothing of a weapon, British spelling, short sentences.
const JARGON = /\b(impulses?|thrust|ports?|throats?|webs?|grains?|erosi(ve|on)|expansion|skirts?|stages?|payloads?|boost(ers?|s)?|sustain(er)?|propellants?|liners?|closures?|nominal|margins?|specifi(ed|cation)|requirements?)\b/i;
const NEVER = /\b(weapons?|missiles?|warheads?|targets?|munitions?|ammunition|bombs?|guid(ed|ance)|homing|intercept\w*|army|navy|military|defen[cs]e|soldiers?|enem(y|ies)|combat|fire at|shoot\w*|artillery)\b/i;
const AMERICAN = /\b(?!(?:size|prize|seize)[sd]?\b)(color|center|meter|gray|aluminum|fiber|mold|program(?!m)|\w+(ize|izes|ized|izing))\b/i;
test('the name and the sentence of each egg are short, plain and British', () => {
  for (const e of EGGS) {
    const all = `${e.name}. ${e.say}`, sentences = e.say.split(/(?<=[.!?])\s+/).filter(Boolean);
    assert.doesNotMatch(all, JARGON, e.key); assert.doesNotMatch(all, NEVER, e.key); assert.doesNotMatch(all, AMERICAN, e.key); assert.doesNotMatch(all, /[-–—]\d|\s-\s|[≥≤⌀]/, e.key);
    assert.ok(e.name.length <= 26 && e.name.split(' ').length <= 4, `${e.key}: a name of at most four words`); assert.ok(sentences.length <= 2, `${e.key}: one or two sentences`); assert.match(e.say, /[.!]$/);
    for (const s of sentences) assert.ok(s.split(/\s+/).length <= 16, `${e.key}: "${s}" is long`); assert.ok(e.say.length <= 90, `${e.key}: ${e.say.length} letters`);
  }
});

test('the store keeps an egg once, and drops what is no egg', async () => {
  assert.deepEqual(readEggs('["gnome","gnome","nonsense",7,"duck"]'), ['gnome', 'duck']); assert.deepEqual(readEggs('{"gnome":1}'), []); assert.deepEqual(readEggs('not json'), []); assert.deepEqual(readEggs(null), []);
  const kept = new Map<string, string>(), told: unknown[] = [], G = globalThis as Record<string, unknown>;
  G.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }; G.CustomEvent ??= class { detail: unknown; constructor(_: string, o: { detail: unknown }) { this.detail = o.detail; } }; G.window = { dispatchEvent: (e: { detail: unknown }) => void told.push(e.detail) };
  const { foundEgg, eggsFound } = await import('../src/game/found.ts');
  assert.equal(foundEgg('dashlabs'), true); assert.equal(foundEgg('dashlabs'), false); assert.equal(foundEgg('no-such-egg'), false); assert.equal(foundEgg('duck'), true);
  assert.deepEqual(eggsFound(), ['dashlabs', 'duck']); assert.deepEqual(JSON.parse(kept.get(EGG_KEY)!), ['dashlabs', 'duck']); assert.deepEqual(told, [{ egg: 'dashlabs' }, { egg: 'duck' }]);
});

/** Every file that a file brings in, and what those bring in. */
function reach(from: string[]): Set<string> {
  const seen = new Set<string>(), todo = from.map((f) => join(ROOT, f));
  while (todo.length) { const f = todo.pop()!; if (seen.has(f) || !existsSync(f)) continue; seen.add(f); for (const m of text(f).matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) todo.push(resolve(dirname(f), m[1])); }
  return seen;
}
test('nothing that writes a report, a data sheet, a picture or a file can reach an egg', () => {
  const writers = ['src/game/report.ts', 'src/game/datasheet.ts', 'src/game/savefile.ts', 'src/game/print.ts', 'src/game/printbox.ts', 'src/game/study.ts', 'src/game/studydraw.ts', 'src/game/outlines.ts', 'src/game/mockups.ts', 'src/game/maker.ts', 'src/game/saved.ts', 'src/lib/game/files.ts', 'src/lib/game/sheet.ts', 'src/lib/game/threemf.ts', 'src/lib/game/stl.ts', 'src/lib/game/step.ts', 'src/lib/game/link.ts', 'src/lib/game/career.ts', 'src/lib/game/record.ts', 'src/lib/game/results.ts'];
  for (const f of writers) assert.ok(existsSync(join(ROOT, f)), `${f} is gone: name its heir here`);
  const all = reach(writers); assert.ok(all.size > 40); for (const f of all) assert.ok(!f.startsWith(HERE), `${f} is reached by a writer of files`);
  // and no egg changes a result: nothing in the folder brings in the model of the motor, the score or the orders
  for (const f of files) assert.doesNotMatch(text(join(HERE, f)), /lib\/game\/(motor|score|orders|contract|results|career|company|record)\.ts/, f);
});

test('the DashLabs lettering is drawn as paths alone, and nothing of the logo maker is in it', () => {
  const src = text(join(HERE, 'dashlogo.ts')), svg = dashSvg(), q = dashParts();
  assert.doesNotMatch(src, /fillText|strokeText|\.font\b|font-family|<text/); assert.doesNotMatch(src, /^import /m, 'it brings nothing in: no symbol, no frame and no typeface of the logo maker');
  assert.doesNotMatch(svg, /<text|font|<rect|<circle|<image/); assert.ok((svg.match(/<path /g) ?? []).length >= 9 * 3 + 2 * q.flames.length); assert.match(svg, /aria-label="DashLabs"/);
  assert.equal(q.parts.length, 9, 'eight letters, the h of two strokes'); assert.equal(q.flames.length, 4); assert.ok(q.w / q.h > 4.5 && q.w / q.h < 6, 'a long, low word');
  assert.ok(q.h - 100 < 50, 'the flames lie low: less than half a capital above the letters'); assert.ok(DASH_LOOK.lean > 0.15, 'it leans forward'); assert.equal(DASH_LOOK.shade, 0, 'one even line round it');
  for (const f of q.flames) { assert.ok(f.to < f.from, 'a piece of flame sweeps back'); assert.match(f.d, /^M[-\d. ]+(L[-\d. ]+)+Z/); }
  assert.ok(Math.min(...q.flames.map((f) => f.to)) > -80, 'nothing trails far behind the first letter');
});
