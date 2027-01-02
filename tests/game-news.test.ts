// What is new in the game, for a player who comes back: the list, who is told what, and that every key leads somewhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOST_NEWS, MOST_TEXT, NEWS, NEWS_TO, newsFor, readNews, shutNews, usedNews, type News, type NewsKept } from '../src/lib/game/news.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), page = src('pages/game/index.astro'), code = src('game/looktest.ts'), lines = src('game/news.ts');
const item = (key: string, date = '2027-01-10'): News => ({ key, date, text: `${key}.`, to: 'guide' }), keys = (q: { show: News[] }) => q.show.map((n) => n.key);

test('the list: the newest first, each with its day, one short line and a place to go', () => {
  assert.ok(NEWS.length > 0); assert.equal(new Set(NEWS.map((n) => n.key)).size, NEWS.length, 'a key is used once');
  for (const [i, n] of NEWS.entries()) {
    assert.match(n.date, /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, n.key); assert.ok(!Number.isNaN(Date.parse(n.date))); if (i) assert.ok(n.date <= NEWS[i - 1].date, `${n.key} is newer than the one over it`);
    assert.ok(n.text.length <= MOST_TEXT, `${n.key}: ${n.text.length} characters`); assert.ok(n.text.length >= 20 && /^[A-Z0-9].*\.$/.test(n.text) && !/[!\n]|\bclick\b|undefined/.test(n.text), n.text); assert.ok(n.key.length <= 24 && Object.hasOwn(NEWS_TO, n.to), n.key);
  }
  assert.equal(MOST_NEWS, 3); assert.equal(MOST_TEXT, 70); assert.deepEqual(NEWS.map((n) => n.to).sort(), ['board', 'board', 'board', 'board', 'board', 'board', 'board', 'board', 'board', 'board', 'board', 'board', 'board', 'board', 'board', 'career', 'career', 'community', 'files', 'guide', 'guide', 'guide', 'guide', 'guide', 'guide', 'lines', 'lines', 'lines', 'lines', 'lines', 'lines', 'lines', 'lines', 'make', 'make', 'make', 'people', 'people', 'people', 'people', 'people', 'people', 'wear'], 'the throat that waits, the lines that show a forecast, the people, the files of the 3D model, Guide, on Make the routes of the case and the film, and the achievements and surprises on Career'); assert.equal(NEWS[0].key, 'paint', 'the newest stands first');
});

test('every key leads to something that is on the page', () => {
  for (const [to, q] of Object.entries(NEWS_TO)) { assert.match(q.at, /^#[a-z-]+$/); assert.ok(page.includes(`id="${q.at.slice(1)}"`), `${to}: ${q.at} is not on the page`); assert.ok(q.button.length <= 20 && /^[A-Z]/.test(q.button), q.button); }
  assert.match(page, /<button type="button" id="b-people" class="switch"[^>]*>People in the scene<\/button>/, 'the switch for the people'); assert.match(page, /<details id="settings">(?:(?!<\/details>)[\s\S])*id="b-people"/, 'which stands in Settings');
  assert.match(code, /makeNews\(\$\('news'\), \{ go: \(to\) => \{ if \(to === 'files'\) print\.open\(\); else if \(to === 'guide'\) howto\.open\(\); else if \(to === 'lines'\) \{ if \(mode !== 'studio' \|\| making\) go\('studio'\); panel\.sandboxOff\(\); at\('#card'\); \} else if \(to === 'make'\) \{ if \(mode !== 'studio' \|\| !making\) go\('make'\); \} else if \(to === 'wear'\) \{ if \(mode !== 'studio' \|\| making\) go\('studio'\); const v = \$<HTMLSelectElement>\('v-studio'\); v\.value = 'wear'; v\.dispatchEvent\(new Event\('change'\)\); \} else if \(to === 'career'\) board\.open\('career'\); else if \(to === 'community'\) board\.open\('community'\); else if \(to === 'board'\) board\.open\('contracts'\); else \{ \$\('settings'\)\.setAttribute\('open', ''\); at\('#b-people'\); \} \}/, 'the download window, Guide, the card of the order, the Make tab, the wear on the cutaway, the Career tab, and Settings with the switch in sight');
  assert.match(code, /\$\('b-print'\)\.onclick = \(\) => print\.open\(\)/); assert.match(code, /\$\('b-guide'\)\.onclick = \(\) => howto\.open\(\)/);
});

test('a first visit is told nothing, and somebody from before the list is told its newest things once', () => {
  const first = newsFor(null, false); assert.deepEqual(first.show, []); assert.deepEqual(first.keep, { seen: NEWS.map((n) => n.key), open: [] }); assert.deepEqual(newsFor(first.keep, true).show, [], 'and nothing on the next day either');
  const back = newsFor(null, true); assert.deepEqual(keys(back), NEWS.slice(0, MOST_NEWS).map((n) => n.key)); assert.deepEqual(keys(newsFor(back.keep, true)), keys(back), 'the lines stay until they are used or closed');
  const long = [item('f'), item('e'), item('d'), item('c', '2027-01-02'), item('b', '2027-01-01')]; assert.deepEqual(keys(newsFor(null, true, long)), ['f', 'e', 'd'], 'three at most, the newest'); assert.deepEqual(keys(newsFor(newsFor(null, true, long).keep, true, long)), ['f', 'e', 'd'], 'what did not fit is not brought up later');
});

test('a line that is used goes, the × closes all for good, and only what comes later is told again', () => {
  let kept: NewsKept = newsFor(null, true).keep; kept = usedNews(kept, NEWS[0].key); assert.deepEqual(keys(newsFor(kept, true)), NEWS.slice(1, MOST_NEWS).map((n) => n.key)); kept = shutNews(kept); assert.deepEqual(newsFor(kept, true).show, []);
  const later = [item('new'), ...NEWS], q = newsFor(kept, true, later); assert.deepEqual(keys(q), ['new'], 'a thing that came since'); assert.deepEqual(newsFor(shutNews(q.keep), true, later).show, []); assert.deepEqual(keys(newsFor(usedNews(q.keep, 'x'), true, later)), ['new']);
  assert.deepEqual(newsFor(q.keep, true, later.slice(0, 1)).keep.seen, ['new'], 'what is taken out of the list is forgotten'); assert.deepEqual(keys(newsFor({ seen: ['gone'], open: ['gone'] }, true)), NEWS.slice(0, MOST_NEWS).map((n) => n.key));
  const same = [item('second', NEWS[0].date), ...NEWS]; assert.deepEqual(keys(newsFor(newsFor(null, false).keep, true, same)), ['second'], 'also when it has the date of one that was seen');
});

test('the note is read from anything', () => {
  for (const bad of [null, '', 'x', '7', '[]', '{}', '{"seen":1}', '{"open":["a"]}']) assert.equal(readNews(bad), null, String(bad));
  assert.deepEqual(readNews('{"seen":["a",7,"","b"],"open":"x"}'), { seen: ['a', 'b'], open: [] }); assert.deepEqual(readNews(JSON.stringify({ seen: ['a'], open: ['a', 'y'.repeat(30)] })), { seen: ['a'], open: ['a'] }); assert.deepEqual(readNews(JSON.stringify(newsFor(null, true).keep)), newsFor(null, true).keep);
});

test('on the page they are quiet lines under the toolbar: never a window, one key each, and a × for good', () => {
  assert.match(page, /<div id="told" class="studio"><div id="news" role="group" aria-label="New in the game" hidden><\/div><p id="since" role="status" hidden><\/p><\/div>/, 'over the line of the day, and hidden until there is something to say');
  assert.match(page, /main > #told \{ grid-area: since; \} main > #told:not\(:has\(> :not\(\[hidden\]\)\)\) \{ display: none; \}/); assert.ok(!/<dialog[^>]*id="news"/.test(page) && !/showModal|makeWindow|window_\(/.test(lines), 'no window');
  assert.match(lines, /h\('li', \{ 'data-k': n\.key \}, h\('span', \{\}, n\.text\), h\('button', \{ type: 'button', textContent: NEWS_TO\[n\.to\]\.button, onclick: \(\) => \{ keep\(usedNews\(kept, n\.key\)\);/, 'one line, one key'); assert.match(lines, /'aria-label': 'Close these lines for good', onclick: \(\) => \{[^}]*keep\(shutNews\(kept\)\)/);
  assert.match(lines, /const BACK = \(\(\) => \{ try \{ return \['refdb-motor-visit', 'refdb-motor-career', 'refdb-motor-lab'\]\.some\(/, 'who was here before is known from what the game had kept by then'); assert.match(lines, /newsFor\(was, BACK\)/);
  assert.ok(!/class="main"|className: 'main'/.test(lines), 'blue is the next step, and news is none');
});
