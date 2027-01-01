import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPITAL } from '../src/lib/game/company.ts';
import { FILE_KIND, FILE_VERSION, MOST_FILE, OF_DEVICE, companyIn, copyDue, fileName, fileOf, ofCompany, readFile, saySummary, summaryOf, withCompany } from '../src/lib/game/companyfile.ts';
import { SANDBOX } from '../src/lib/game/contract.ts';

const WHEN = new Date(Date.UTC(2026, 11, 30, 9, 30)), company = JSON.stringify({ name: 'Skerrow Thrust Co.', mark: { text: 'ST', shape: 'shield', hue: 175 }, founded: '2026-12-01' });
const store = (): Record<string, string> => ({ 'refdb-motor-company': company, 'refdb-motor-career': JSON.stringify({ done: [], streak: { n: 0, best: 0, last: '' } }), 'refdb-motor-saved': JSON.stringify([{ name: 'One', d: SANDBOX, mass: { case: 7 } }, { name: 'Two', d: SANDBOX, mass: { case: 7 } }]), 'refdb-motor-lab': '{"mode":"sandbox"}', 'refdb-found': '{"eggs":["gnome"]}',
  'refdb-motor-picture': 'low', 'refdb-motor-size': '115', 'refdb-motor-sound': '{"on":true}', 'refdb-motor-pace': '{"q":"low"}', 'refdb-motor-order': '{"build":"x"}', 'refdb-quiz': 'of another page', 'theme': 'dark' });

test('the company file holds what the company owns, and nothing of the device or of other pages', () => {
  const f = JSON.parse(fileOf(store(), WHEN)); assert.equal(f.kind, FILE_KIND); assert.equal(f.version, FILE_VERSION); assert.equal(f.saved, '2026-12-30T09:30:00.000Z'); assert.equal(f.name, 'Skerrow Thrust Co.');
  assert.deepEqual(Object.keys(f.entries).sort(), ['refdb-found', 'refdb-motor-career', 'refdb-motor-company', 'refdb-motor-lab', 'refdb-motor-saved']);
  for (const k of OF_DEVICE) assert.ok(!ofCompany(k), k); for (const k of ['refdb-quiz', 'refdb-motor-', 'refdb-motor-UPPER', 'x-refdb-motor-lab', '__proto__', 'refdb-motor-lab ']) assert.ok(!ofCompany(k), k); assert.ok(ofCompany('refdb-motor-flyoff-rivals'));
  assert.equal(fileName('Skerrow Thrust Co.', WHEN), 'skerrow-thrust-co-2026-12-30.rocket.json'); assert.equal(fileName('Ракета 7', WHEN), '7-2026-12-30.rocket.json'); assert.equal(fileName('火箭', WHEN), 'company-2026-12-30.rocket.json'); assert.equal(fileName('../../etc/passwd', WHEN), 'etc-passwd-2026-12-30.rocket.json');
});

test('a copy comes back as it was saved, and the card says what it holds before anything changes', () => {
  const r = readFile(fileOf(store(), WHEN)); assert.ok('file' in r); if (!('file' in r)) return;
  assert.deepEqual(r.file.entries, companyIn(store())); assert.equal(r.summary.name, 'Skerrow Thrust Co.'); assert.equal(r.summary.contracts, 0); assert.equal(r.summary.cash, CAPITAL); assert.equal(r.summary.designs, 2); assert.equal(r.summary.mark?.text, 'ST');
  assert.equal(saySummary(r.summary), '0 contracts delivered · £500,000 in hand · 2 saved designs'); assert.equal(saySummary({ ...r.summary, contracts: 1, cash: -1420, designs: 1 }), '1 contract delivered · −£1,420 in hand · 1 saved design');
  assert.equal(summaryOf({}).name, 'Your company', 'a store without a company has a summary too');
});

test('loading a copy replaces the company and leaves the device as it is; a new company leaves only the device', () => {
  const here = { ...store(), 'refdb-motor-picture': 'ultra', 'refdb-motor-workshop': '{"deals":[]}', 'refdb-motor-checks': '{}' }, copy = { 'refdb-motor-company': '{"name":"Other"}', 'refdb-motor-picture': 'low', 'refdb-quiz': 'smuggled', 'evil': 'x' }, to = withCompany(here, copy);
  assert.equal(to['refdb-motor-company'], '{"name":"Other"}'); assert.equal(to['refdb-motor-picture'], 'ultra', 'the picture of this device stays'); assert.equal(to['refdb-quiz'], 'of another page'); assert.equal(to.theme, 'dark'); assert.ok(!('evil' in to));
  for (const k of ['refdb-motor-workshop', 'refdb-motor-checks', 'refdb-motor-saved', 'refdb-motor-career', 'refdb-found', 'refdb-motor-lab']) assert.ok(!(k in to), `${k} of the old company has gone`);
  const none = withCompany(here); assert.deepEqual(Object.keys(none).sort(), ['refdb-motor-order', 'refdb-motor-pace', 'refdb-motor-picture', 'refdb-motor-size', 'refdb-motor-sound', 'refdb-quiz', 'theme']);
  assert.deepEqual(withCompany(withCompany(here, copy), companyIn(here)), here, 'Undo brings back every entry');
});

test('what is no copy of a company is refused in plain words, and never throws', () => {
  const good = JSON.parse(fileOf(store(), WHEN));
  for (const [text, says] of [['', /cannot be read/], ['{', /cannot be read/], ['[]', /not a copy/], ['null', /not a copy/], ['{"kind":"other","entries":{}}', /not a copy/], [JSON.stringify({ ...good, entries: [] }), /not a copy/], [JSON.stringify({ ...good, version: FILE_VERSION + 1 }), /newer version/], [JSON.stringify({ ...good, version: 'x' }), /newer version/], [JSON.stringify({ ...good, entries: { 'refdb-quiz': 'x', 'refdb-motor-size': '90' } }), /empty/], ['x'.repeat(MOST_FILE + 1), /too large/]] as const) { const r = readFile(text); assert.ok('error' in r && says.test(r.error), `${text.slice(0, 40)}: ${'error' in r ? r.error : 'taken'}`); }
  // entries that are no text are left out, a broken date is no date, and broken parts load as an empty company does
  const odd = readFile(JSON.stringify({ ...good, saved: 'yesterday', name: 7, entries: { 'refdb-motor-company': 7, 'refdb-motor-career': '{broken', 'refdb-motor-saved': '{"not":"a list"}', 'refdb-motor-flyoff': '[1,2' } })); assert.ok('file' in odd); if (!('file' in odd)) return;
  assert.equal(odd.file.saved, ''); assert.equal(odd.file.name, '7'); assert.deepEqual(Object.keys(odd.file.entries).sort(), ['refdb-motor-career', 'refdb-motor-flyoff', 'refdb-motor-saved']); assert.deepEqual([odd.summary.name, odd.summary.contracts, odd.summary.cash, odd.summary.designs], ['Your company', 0, CAPITAL, 0]);
});

test('every tenth delivery reminds of a copy', () => { assert.deepEqual([0, 1, 9, 10, 11, 20, 25, 30].filter(copyDue), [10, 20, 30]); });
