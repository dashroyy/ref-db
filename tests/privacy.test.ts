// The privacy page says what the code does. Each test holds a sentence of the page to the place in the code that makes it true: whoever changes that place changes the page too.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CODE } from '../src/data/visits.ts';
import { KEPT_WEEKS } from '../src/lib/game/league.ts';
import { MOST_KEPT } from '../src/lib/game/community.ts';
import { REPORT_SAYS, SAFETY, buildOf, problemBody, problemUrl } from '../src/lib/game/problem.ts';
import { ISSUES } from '../src/lib/report.ts';

const root = new URL('../', import.meta.url), src = (f: string) => readFileSync(new URL(f, root), 'utf8'), page = src('src/content/docs/privacy.mdx'), says = (t: string) => assert.ok(page.includes(t), `the page says: ${t}`);
const code = (dir: string) => (readdirSync(new URL(dir, root), { recursive: true }) as string[]).filter((f) => /\.(ts|astro|mjs|js)$/.test(f)).map((f) => [f, src(`${dir}/${f.replace(/\\/g, '/')}`)]);

test('the counter of visits: the page names it as soon as it is on, and says that nobody counts while it is off', () => {
  const m = /\{CODE \? <p>(.*?)<\/p> : <p>(.*?)<\/p>\}/s.exec(page); assert.ok(m && /from '\.\.\/\.\.\/data\/visits\.ts'/.test(page), 'the page reads the same CODE as the counter');
  assert.match(m![1], /GoatCounter/); assert.match(m![1], /address of the page/); assert.match(m![1], /internet address/); assert.equal(m![2], 'No visits are counted.'); if (CODE) says('GoatCounter');
  for (const f of ['src/components/Count.astro', 'src/components/Visits.astro']) assert.match(src(f), /\{CODE && /, `${f} does nothing while CODE is empty`);
  assert.match(src('public/count.js'), /q: location\.search/); // why the page says "with the values in it"
});

test('no cookie is set, and the browser talks to nobody but this site, its own service and the counter', () => {
  says('There are no accounts and no cookies here.');
  for (const [f, t] of [...code('src'), ...code('service/src')]) { assert.ok(!/document\.cookie|Set-Cookie/i.test(t), `${f} sets a cookie`); for (const q of t.matchAll(/(?:fetch|sendBeacon|WebSocket|EventSource)\(\s*['"`](https?:|wss?:|\/\/)/g)) assert.fail(`${f} calls another server: ${q[0]}`); }
});

test('the times and the numbers are those of the service', () => {
  const table = src('service/src/table.ts'), shelf = src('service/src/community.ts'), pad = src('service/src/flyoff.ts'), index = src('service/src/index.ts');
  assert.equal(KEPT_WEEKS, 5); assert.match(pad, /KEPT = 5 \* 7 \* DAY/); says('the results for about five weeks'); says('for about five weeks.'); assert.match(table, /then = now - 7 \* DAY/); says('deleted a week after it was last here');
  assert.equal(MOST_KEPT, 3000); says('more than 3,000 motors'); assert.match(shelf, /\.slice\(0, 4\)/); says('65,536'); assert.match(shelf, /DELETE FROM quota WHERE day < \?/); says('The counts are deleted the next day.'); assert.match(src('src/game/kept.ts'), /localStorage\.setItem\(DRAWN_KEY/); says('the contracts that you have begun');
  assert.match(index, /SPAN = 600_000/); says('in ten minutes and in a day'); says('at the latest after twenty minutes'); says('at midnight (UTC)'); /* held with a moved clock in game-service.test.ts */ assert.match(index, /getWebSockets\(from\)\.length >= 40/); says('cannot open more than 40');
  assert.match(src('src/game/online.ts'), /REST = 60_000/); says('in the background for a minute'); assert.match(src('src/scripts/recent.ts'), /\.slice\(0, 12\)/); says('the last 12 pages');
  assert.match(src('service/wrangler.jsonc'), /"invocation_logs": false/); says('keeps no log of visits');
});

test('the rocket for race day: the page says that its shape and its paint are sent, that the paint is public, and that nobody sees the shape before the race', () => {
  says('one motor and the rocket that you shape and paint for it, with the name and the logo of your company'); says('the name, the logo, the paint of the rocket and the flight, but not the motor.'); says('The shape of your rocket (fins, nose and igniter) is shown only after the race.'); says('changes of the rocket'); assert.doesNotMatch(page, /\bplans?\b/i); assert.match(src('src/game/flyoff.ts'), /ask<[^(]*>\('flyoff', \{ token: key\(\), v: GENERATOR, week: e\.week, name: c\.name, mark: c\.mark, code: e\.code, body: bodyCode\(bodyOf\(e\)\), paint: e\.paint \?\? '', \.\.\.\(hooks\.table\(\) \? \{ table: hooks\.table\(\) \} : \{\}\) \}\)/, 'this is all that is sent');
  const pad = src('service/src/flyoff.ts'); assert.match(pad, /if \(now >= endOf\(w\) && hasRace\(w\)\) return this\.final\(/); assert.match(pad, /`\$\{what\} b \$\{browser\}`, line: `\$\{what\} l \$\{line\}`/); // that no list of a running week has a body in it is held in game-raceday-service.test.ts
});

test('the page names the buttons with which things are taken back, as the game writes them', () => {
  for (const [f, word] of [['league', 'Leave the table'], ['flyoff', 'Take it back'], ['community', 'Withdraw'], ['community', 'My designs'], ['community', 'Report'], ['companyfile', 'Save a copy']]) { says(`**${word}**`); assert.ok(src(`src/game/${f}.ts`).includes(`'${word}'`), `${f}: ${word}`); }
});

test('the page is found from every foot, from the search and from the Settings of the game', () => {
  assert.match(src('src/components/overrides/Footer.astro'), /privacy\/`\}>Privacy and contact/); assert.match(src('src/lib/lookupdata.ts'), /b\.slug === 'privacy'/); assert.match(src('src/data/zones.mjs'), /slug: 'privacy', label: 'Privacy and contact'/);
  const game = src('src/pages/game/index.astro'); assert.match(game, /\$\{site\}privacy\//); assert.match(game, /<a id="b-problem"/); assert.match(game, /\{REPORT_SAYS\}/); assert.match(game, /\{SAFETY\}/); assert.match(src('src/game/opening.ts'), /textContent: SAFETY/); assert.match(src('src/components/hud/HomeHero.astro'), /\{SAFETY\}/);
  assert.match(SAFETY, /for learning/); assert.match(SAFETY, /invented/); assert.match(SAFETY, /Do not use/);
});

test('a report of a problem carries the version, the browser and the contract, and nothing of the player', () => {
  const f = { rules: 7, build: 'CZLuiSqT', browser: 'Mozilla/5.0 `x`\n(Test)', window: '390 × 844', contract: 'L2-5F' }, url = problemUrl(f), body = new URL(url).searchParams.get('body')!;
  assert.ok(url.startsWith(`${ISSUES}?`) && url.length < 6000); assert.equal(body, problemBody(f)); assert.match(body, /Game: rules 7, build CZLuiSqT\nBrowser: Mozilla\/5\.0 x \(Test\)\nWindow: 390 × 844\nContract: L2-5F$/); assert.match(REPORT_SAYS, /free account/); assert.match(REPORT_SAYS, /public/);
  assert.equal(buildOf('https://a.example/_astro/index.astro_astro_type_script_index_0_lang.CZLuiSqT.js'), 'CZLuiSqT'); assert.equal(buildOf('file:///src/game/looktest.ts'), 'not published');
  const fill = /problemUrl\(\{(.*?)\}\)/s.exec(src('src/game/looktest.ts'))![1]; assert.ok(!/firm|member|token|design|name\b/.test(fill), 'no company, key or motor goes into the form');
});

test('no id stands twice on the page of the game: the second one would take the work of the first', () => {
  const ids = [...src('src/pages/game/index.astro').matchAll(/<[a-z][^<>]*?\sid="([\w-]+)"/g)].map((m) => m[1]); assert.ok(ids.length > 100); assert.deepEqual(ids.filter((v, i) => ids.indexOf(v) !== i), []);
});
