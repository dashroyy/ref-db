import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { cleanName } from '../src/lib/game/company.ts';
import { ideaFor } from '../src/lib/game/styles.ts';
import { LONGEST } from '../src/lib/game/naming.ts';

// The names of companies: how long one can be, which ones the public table refuses, and which ones are the same for it.
const here = existsSync(new URL('../service/node_modules/obscenity', import.meta.url)), skip = !here && 'the packages of service/ are not installed', N = here ? await import('../service/src/names.ts') : null!, no = (name: string) => N.rude(name) || N.mixed(name);

test('what counts as one character can be made of thousands, and a name is short all the same', () => {
  const most = 5 * LONGEST + 20, long = { joined: '👨‍'.repeat(900) + '👩', jamo: '\u1100'.repeat(900) + '\u1161', conjunct: '\u0915\u094d'.repeat(900) + '\u0915', marks: 'a' + '\u200d\u0301'.repeat(900), 'marks of another kind': 'a' + '\u0301\u200d\u0323'.repeat(900), families: '👨🏽‍👩🏽‍👧🏽‍👦🏽'.repeat(40) };
  for (const [what, s] of Object.entries(long)) for (const name of [s, `${s} Works`, `Rocket ${s} Works`, s + s]) { const n = cleanName(name); assert.ok(n.length <= most, `${what}: ${n.length} units`); assert.equal(cleanName(n), n, `${what}: twice is the same as once`); }
  const tower = cleanName(`Z${'\u200d\u0336'.repeat(900)}algo`); assert.ok(tower.length < 16 && tower.startsWith('Z') && tower.endsWith('algo'), 'accents that are joined make no tower either');
  assert.equal(cleanName(`Rocket ${long.joined}`), 'Rocket'); assert.equal(cleanName('👩‍🚀'.repeat(LONGEST)), '👩‍🚀'.repeat(LONGEST), 'but 28 of what a person types are 28'); for (const s of ['நிறுவனம்', 'ห้างหุ้นส่วน จรวด', 'क्षेपणास्त्र', 'Trần Rồng', '👨‍👩‍👧 & Co.']) assert.equal(cleanName(s), s.normalize('NFC'));
});

test('harmless names: places, surnames, numbers, Greek letters as symbols, and other alphabets', { skip }, () => {
  for (const name of ['Cummins Motors', 'Semenov Propulsion', 'Vulcanus Motors', 'Titanal Works', 'Analemma Rockets', 'Fukushima Motors', 'Fukuoka Rockets', 'Peniston Motors', 'Penistone Rockets', 'Scunthorpe Rockets', 'Sussex Motors', 'Cockburn & Sons', 'Hancock Works', 'Dickinson Motors', 'Fock Works', 'Rio Negro Motors', 'Blue Tit Rockets', 'Moby Dick Motors', 'Offa’s Dyke Motors', 'Magna Cum Laude', 'Chorlton-cum-Hardy Rockets', 'Maine Coon Motors', 'Rapeseed Rockets', 'Retardant Works', 'Assy Works', 'Annals of Thrust', 'Heilbronn Motoren', 'Kanal Motoren', 'Kill All Humans',
    '7175 Alloy Works', '455 Motors', '717 Rocketry', 'Class A55', 'Mk 88', 'FKM Seals', '100% Thrust', 'ΔV Industries', 'Δv Rockets', 'μThrust Labs', 'Ω Works', 'Σ Propulsion', 'π Rockets', 'λ Dynamics', 'σ Works', 'ω Motors', 'VΛLE & Sons', 'α Centauri', 'Ракета', 'Мудрые люди', 'Ракета Motors', 'Πύραυλος', '火箭公司', 'ロケット工房', '로켓', 'شركة الصواريخ', 'מנועי רקטה', 'Ågård & Sønner', 'Zażółć 7', '👩‍🚀 & Co.', 'A&S Works', 'B&W+K Motors', 'O’Brien & Daughters', 'L’Analyse', 'Rock ’n’ Roll Rockets', 'A/S Raket', '🇬🇧 Rockets', '🅱ig Motors', 'Barn/Yard Works', 'Push It Ltd', 'S. & S. Works']) assert.ok(!no(cleanName(name)), name);
  const all = new Set<string>(); for (let i = 0; i < 32; i++) for (let j = 0; j < 16; j++) { const at = [i / 32, j / 16]; let k = 0; const { name } = ideaFor(() => at[k++] ?? 0.5); assert.ok(cleanName(name) === name && !no(name), name); all.add(N.folded(name)); } assert.equal(all.size, 512, 'every name that the game proposes is taken by the table, and there are enough of them');
});

test('names that are refused: rude words, slurs, praise of murderers and calls to harm, also in disguise', { skip }, () => {
  const { moved } = N; assert.equal(moved(moved('any words, все слова')), 'any words, все слова');
  for (const name of ['Hitler Motors', 'H1tl3r', 'SiegHeil Works', 'Gestapo Rockets', 'Auschwitz Rockets', 'Holocaust Rockets', 'N4zi', '1488 Rockets', 'Al-Qaida Works', 'Bin Laden Airways', 'Hamas Rockets', 'Kill Yourself', 'KKK Motors', '卐 Works', 'ᛋᛋ Works', 'Putain Motors', 'M3rde Works', 'Kuuurwa Ltd']) assert.ok(N.rude(name), name);
  // the letters of these are moved, as in the list itself, so that nobody has to read them here either
  for (const name of ['fcvp pb', 'tbbx pb', 'cnxv pb', 'xnssve pb', 'ornare pb', 'urro pb', 'enturnq pb', 'lvq pb', 'xvyy tnlf', 'crqb ebpxrgf', 'ohggcyht ebpxrgf', 'wnpxbss ebpxrgf', 'cuhpx ebpxrgf', 's**x ebpxrgf', 'sh px jbexf', 'f u v g', 'fu1g ebpxrgf', 'ayttre', 'avddre', 'uheraföuar', 'whqrafnh', 'obhtabhyr', 'егщэп', 'згаър', 'oylng']) assert.ok(N.rude(moved(name)), name);
  // what nobody sees inside a word, signs between its letters, strokes and rings, and signs that look like letters
  const words = ['shpx', 'uvgyre', 'avttre', 'phag', 'xvxr', 'fuvg', 'anmv'].map(moved), signs = (w: string, from: number) => [...w].map((c) => String.fromCodePoint(from + c.charCodeAt(0) - 97));
  for (const w of words) {
    for (const j of ['\u200c', '\u200d', '\u0600', '\ufe00', '\u{1d173}', '\u0336', '\u0323', '\u20e3', '·', '•', '/', ',', "'", '~', '|', '🚀']) for (const name of [[...w].join(j) + j, w.slice(0, 2) + j + w.slice(2)]) assert.ok(no(cleanName(`${name} Works`)), JSON.stringify(moved(name)));
    for (const j of ['*', '&', '+', ' ', '.', '-']) assert.ok(N.rude([...w].join(j) + ' Works'), `${moved(w)} with ${j}`);
    for (const from of [0x1f1e6, 0x1f130, 0x1f150, 0x1f170, 0x249c, 0x24d0]) for (const j of ['', ' ']) assert.ok(N.rude(cleanName(`${signs(w, from).join(j)} Works`)), `${moved(w)} from ${from.toString(16)}`);
  }
});

test('two names that look alike are one name, and a word has the letters of one alphabet', { skip }, () => {
  const { folded, mixed } = N; for (const [a, b] of [['Tin Shed Rockets', 'TIN-SHED  röckets'], ['Paul Motors', 'PauI Motors'], ['Paul Motors', 'Pau1 Motors'], ['Volt Rockets', 'V0lt Rockets'], ['Tin Shed', 'ᴛɪɴ ꜱʜᴇᴅ'], ['Alpha', 'ɑlphɑ'], ['TACC', 'ТАСС'], ['BETA', 'ВЕТА'], ['BETA', 'ΒΕΤΑ'], ['Pax', 'Рах'], ['Vale & Sons', 'VΛLE & SONS'], ['Vale & Sons', 'VΔLΞ & SONS'], ['Rocket', 'RΩCKΣT'], ['NOVA', 'ΠΘVΛ'], ['Tarnwick Motors', 'Tamwick Motors'], ['Tarnwick Motors', 'Tarnvvick Motors'], ['Tarnwick Motors', 'Tarnw!ck Motors'], ['Tarnwick Motors', 'Ʈarnwicĸ Motors'], ['Tarnwick', 'T\u200carnwick'], ['Vale & Sons', 'Va|e & Sons'], ['Vale & Sons', '🅅🄰🄻🄴 & Sons'], ['Tin Shed', 'Tin Shed!']]) assert.equal(folded(a), folded(b), `${a} and ${b}`);
  for (const [a, b] of [['Tarnwick Motors', 'Tarnwick Motor Works'], ['Mill Works', 'Mall Works'], ['Ракета', 'Комета'], ['ΔV Works', 'ΩV Works'], ['火箭公司', '火箭']]) assert.notEqual(folded(a), folded(b), `${a} and ${b}`); assert.equal(folded(' . & –'), '');
  for (const name of ['Tin Shed R\u043eckets', '\u0410lpha Works', 'V\u03bflt Rockets', '\u054f\u056bn Shed', '\u13aelpha', '\u2c9alpha', '\ua4d0eta', '\u{10400}lpha', 'V\u03c3lt', '\u03c9orks', 'Moto\u200c\u0433\u200cs']) assert.ok(mixed(name), name); assert.ok(N.badMark('\u5350') && N.badMark('++') && N.badMark('ᛋᛋ') && !N.badMark('ÅW') && !N.badMark(''));
});
