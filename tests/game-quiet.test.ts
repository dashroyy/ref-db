// Resonance out of the way. The waves of the chamber are an estimate that changes no firing, and hardly any motor meets one that grows: so nothing names them in the first view of a page, in Simple, in the strip,
// in a chapter of Guide, in a lesson, a hint, a contract or the news. They stay for somebody who looks: a folded part at the very end of the range's right pane, in Expert, and the glossary, which says where.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { lookFor } from '../src/lib/game/asking.ts';
import { GROUPS, HOWTO } from '../src/lib/game/begin.ts';
import { glossary } from '../src/lib/game/glossary.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { MISSIONS, PHASE_SAYS } from '../src/lib/game/missions.ts';
import { NEWS } from '../src/lib/game/news.ts';
import { BRIEFS } from '../src/lib/game/orders.ts';
import { MODES, modesAt, FEED } from '../src/lib/game/chamber.ts';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), NAMES = /resonan|instabilit|pressure wave|standing wave|\b[123][LTR]\b(?! \w*\d)/i;

test('the right pane of the range: the part about resonance is folded, last, and there in Expert only', () => {
  const pane = read('src/game/insidepanel.ts'), flow = read('src/game/flowpanel.ts'), page = read('src/pages/game/index.astro'), depth = read('src/game/depth.ts');
  assert.match(pane, /export const SEE: \[See, string\]\[\] = \[\['gas', 'Hot gas'\], \['press', 'Pressure'\]\];/, 'no tab for it beside Hot gas and Pressure');
  const root = pane.slice(pane.indexOf("const root = h('section', { id: 'inside'"), pane.indexOf('const shown =')), waves = pane.slice(pane.indexOf("const waves = h('details'"), pane.indexOf("waves.addEventListener('toggle'"));
  assert.ok(root.length > 50 && !NAMES.test(root), 'the part that opens by itself has the pressure along the charge, and no word of a wave'); assert.match(waves, /^const waves = h\('details', \{ className: 'part deep', id: 'waves' \}, h\('summary', \{\}, h\('h2', \{\}, 'Resonance'\)\)/); assert.ok(!/open:/.test(waves.slice(0, 80)), 'folded');
  for (const q of ["id: 'notes'", 'verdict, list, split', "'in-r'", "'in-d'", 'Combustion instability']) assert.ok(waves.includes(q) || pane.slice(0, pane.indexOf('const root')).includes(q), `its chart, its list and its knobs are in it: ${q}`);
  assert.match(flow, /noiseDl, noiseSays, last\);/, 'after the noise, at the very end of the pane'); assert.match(read('src/game/looktest.ts'), /\}, inside\.root, inside\.waves\), TO = /);
  assert.match(page, /body\[data-depth='simple'\] \.deep \{ display: none; \}/); assert.match(depth, /document\.body\.dataset\.depth = simple \? 'simple' : 'expert';/);
});

test('the page as it is sent says nothing of it, and neither do the menu under Show nor the sound unless Expert is on', () => {
  const page = read('src/pages/game/index.astro'), html = page.slice(page.indexOf('<!doctype html>'), page.indexOf('<style is:global>')); assert.ok(html.length > 5000 && !NAMES.test(html), String(html.match(NAMES)));
  const look = read('src/game/looktest.ts'); assert.equal(look.match(/'see-wave' \}, 'Resonance'\)/g)?.length, 1); assert.match(look, /\.\.\.\(deep\(\) \? \[h\('option', \{ value: 'see-wave' \}, 'Resonance'\)\] : \[\]\)/, 'the wave can be chosen under Show in Expert only'); assert.match(look, /if \(!deep\(\) && inside\.see === 'wave'\) \{ setSee\('gas'\)/);
  assert.match(look, /modes: deep\(\) \? inside\.modes : \[\] \}/, 'and its notes are heard in Expert only'); assert.match(look, /const deep = \(\) => document\.body\.dataset\.depth !== 'simple'/);
});

test('no lesson, contract, hint, chapter of Guide, strip or news names it, so none can need it', () => {
  const said: [string, string][] = [['lessons', JSON.stringify(LESSONS)], ['briefs of the orders', JSON.stringify(BRIEFS)], ['campaign', JSON.stringify([MISSIONS, PHASE_SAYS])], ['chapters of Guide', JSON.stringify([GROUPS, HOWTO])], ['what is new', JSON.stringify(NEWS)]];
  for (const f of ['src/lib/game/lessons.ts', 'src/lib/game/orders.ts', 'src/lib/game/contract.ts', 'src/lib/game/missions.ts', 'src/lib/game/campaign.ts', 'src/lib/game/news.ts', 'src/lib/game/begin.ts', 'src/lib/game/ends.ts', 'src/lib/game/helpdeep.ts', 'src/lib/game/advice.ts', 'src/lib/game/helper.ts', 'src/lib/game/failures.ts', 'src/lib/game/cause.ts', 'src/lib/game/callrule.ts', 'src/lib/game/risk.ts', 'src/lib/game/next.ts', 'src/lib/game/path.ts', 'src/lib/game/works.ts', 'src/game/path.ts', 'src/game/guide.ts', 'src/game/tips.ts', 'src/game/learn.ts', 'src/game/opening.ts', 'src/game/news.ts', 'src/game/scenes/works.ts', 'src/game/scenes/how.ts', 'src/game/scenes/open.ts']) said.push([f, read(f)]);
  for (const [where, text] of said) assert.ok(text.length > 200 && !/resonan|instabilit|pressure wave|standing wave/i.test(text), `${where}: ${text.match(/.{0,40}(resonan|instabilit|pressure wave|standing wave).{0,40}/i)?.[0]}`);
});

test('somebody who looks for it finds it: the glossary has the words, and says where the part is', () => {
  assert.deepEqual(lookFor('resonance').words.map((w) => w.name), ['Resonance', '1L', '2T']); for (const w of glossary().filter((q) => ['Resonance', '1L', '2T'].includes(q.name))) { assert.equal(w.place.way, 'range'); assert.equal(w.place.at, '#waves'); assert.match(w.place.text, /Expert on: the last part on the right, Resonance/); }
  assert.ok(!glossary().some((w) => w.place.at === '#v-range'), 'no word sends to the menu that no longer has it in Simple');
});

test('the physics is as it was: six notes, and none grows in the sample motor', async () => {
  const { LOOK_MOTOR, fire, frameAt } = await import('../src/lib/game/motor.ts'), { spaceOf } = await import('../src/lib/game/outline.ts'), { burnBackOf } = await import('../src/lib/game/contract.ts');
  const d = LOOK_MOTOR, bb = burnBackOf(d), f = fire(d, { tempC: 20 }, bb), g = frameAt(f, 0.5), i = bb.steps.findIndex((v) => v.y >= g.y), m = modesAt(d, spaceOf(d), { p: g.p, throat: g.throat, portArea: bb.steps[i].portArea, rate: 7 }, FEED);
  assert.deepEqual(MODES.map(([k]) => k), ['1L', '2L', '3L', '1T', '2T', '1R']); assert.equal(m.length, 6); assert.ok(m.every((q) => q.rate < 0 && q.f > 300 && q.f < 30000), m.map((q) => `${q.key} ${Math.round(q.f)} Hz ${Math.round(q.rate)}/s`).join(', ')); assert.ok(Math.abs(m[0].f - 430) < 25, `1L at ${m[0].f} Hz`);
});
