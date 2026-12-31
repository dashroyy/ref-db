// Guide as a picture book: every chapter has its words, its picture and its way; the six pictures of "How a motor works" show the numbers of the bench; and every picture can be drawn at every moment, on a wide page and on a phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GROUPS, HOWTO } from '../src/lib/game/begin.ts';
import { MISSIONS, PHASE_SAYS } from '../src/lib/game/missions.ts';
import { choicesOf as groupsOf } from '../src/lib/game/making.ts';
import { FIELDS, LATER, burnBackOf, caseLimit, review, sizeThroat } from '../src/lib/game/contract.ts';
import { endOf, type Stand } from '../src/lib/game/ends.ts';
import { lookFor } from '../src/lib/game/asking.ts';
import { glossary } from '../src/lib/game/glossary.ts';
import { bondOf, gasTemp } from '../src/lib/game/heat.ts';
import { CHOICES, PART_NAMES } from '../src/lib/game/options.ts';
import { WORDS, wordFor } from '../src/lib/game/words.ts';
import { SANDBOX } from '../src/lib/game/contract.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { fire, metalOf, propOf } from '../src/lib/game/motor.ts';
import { EVEN, RUBBER, SHAPES, SHOWN, SMALL, THROAT, alongNozzle, behind, crossing, cutAt, doesOf, placeAt, settleAt, shotOf } from '../src/lib/game/works.ts';
import { H, W, pens, type Scene } from '../src/game/scene.ts';
import { WORKS, type Held, type Work } from '../src/game/scenes/works.ts';
import { sceneFor } from '../src/game/scenes/how.ts';
import { pictureOf } from '../src/game/scenes/howwords.ts';
import { placeBeside } from '../src/game/words.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), words = (s: string) => s.split(/\s+/).length;
const near = (a: number, b: number, by: number, say = '') => assert.ok(Math.abs(a - b) <= by, `${say} ${a} against ${b}`);

// ---- the words ----
test('every chapter is in a group, in the order of the page, with two short sentences and a way', () => {
  assert.equal(HOWTO[0].way, 'works'); assert.deepEqual([...new Set(HOWTO.map((q) => q.group))], GROUPS.map((_, i) => i)); assert.ok(HOWTO.every((q, i) => !i || q.group >= HOWTO[i - 1].group));
  for (const q of HOWTO) { const n = q.how.split(/[.](?:\s|$)/).filter(Boolean).length; assert.ok(n >= 1 && n <= 2 && words(q.how) <= 26, `${q.want}: ${n} sentences, ${words(q.how)} words`); assert.ok(!/[!]|&|’s /.test(q.how), q.how); }
});
test('what goes deeper is there: the lesson and the page, by its title', () => {
  for (const [name, m] of [...HOWTO.map((q) => [q.want, q.more] as const), ...WORKS.map((w) => [w.title, w.more] as const)]) { if (!m) continue; if (m.lesson) assert.ok(LESSONS.some((l) => l.key === m.lesson), `${name}: lesson ${m.lesson}`); if (m.page) { const f = new URL(`../src/content/docs/${m.page[0]}.mdx`, import.meta.url); assert.ok(existsSync(f), m.page[0]); assert.equal(/^title:\s*"?(.*?)"?$/m.exec(readFileSync(f, 'utf8'))![1], m.page[1]); } }
});
test('the six pictures have one thing to move each, few words, and an answer in words for each place', () => {
  assert.deepEqual(WORKS.map((w) => w.key), ['parts', 'burn', 'shape', 'balance', 'nozzle', 'heat']);
  for (const w of WORKS) { assert.ok(words(w.words) <= 21 && w.words.endsWith('.'), `${w.title}: ${words(w.words)} words`); assert.ok(w.alt.length > 60); if (w.picks) assert.equal(w.picks.length, w.to - w.from + 1); for (let t = 0; t < 60; t += 0.37) { const v = w.self(t); assert.ok(v >= w.from && v <= w.to, `${w.key} by itself at ${t} s: ${v}`); } if (w.key !== 'parts') for (let i = 0; i <= 8; i++) { const v = w.picks ? Math.min(w.to, i) : +(w.from + ((w.to - w.from) * i) / 8).toFixed(1), s = w.read(v); assert.ok(/\d/.test(s) && s.endsWith('.') === !s.includes('×') && !/NaN|undefined|Infinity/.test(s), `${w.key} ${v}: ${s}`); } }
  for (const [k, name] of SHOWN) { assert.ok(words(doesOf(k)) <= 21, `${name}: ${words(doesOf(k))} words`); assert.ok(!/NaN|undefined|!/.test(doesOf(k))); }
});

// ---- the words and units that the box finds ----
test('what a beginner did not know is found first, by its name and by its short form', () => {
  for (const [name, ...typed] of [['MPa', 'mpa', 'megapascal'], ['kN', 'kn', 'kilonewton'], ['kN·s', 'kNs', 'kn s', 'kN·s'], ['°C', 'C', '°c', 'celsius'], ['Port', 'port', 'hole'], ['Nozzle throat', 'throat'], ['Strength against bursting', 'burst'], ['Burst ÷ maximum expected', 'max expected', 'maximum expected', 'burst ÷ maximum expected'], ['Hoop stress at peak', 'hoop stress', 'hoop'], ['Pressure exponent', 'exponent', 'n', 'pressure exp'], ['Erosive burning', 'erosive'], ['Erosive start', 'erosive start'], ['Offer', 'bid', 'bids', 'offer'], ['Joint', 'closure joint', 'joint'], ['Evenness of the sustain', 'evenness of the sustain'], ['Borescope', 'borescope', 'boresc'], ['FKM', 'fkm', 'viton'], ['EPDM', 'epdm'], ['D6AC', 'd6ac', 'd6ac steel'], ['Resonance', 'resonance', 'resonan'], ['1L', '1l', '1 L'], ['2T', '2t']])
    for (const q of [name, ...typed]) { const f = lookFor(q); assert.equal(f.words[0]?.name, name, `“${q}”`); assert.ok(f.word, `“${q}” opens a chapter before the word`); }
  assert.deepEqual(lookFor('resonance').words.map((w) => w.name), ['Resonance', '1L', '2T']); for (const q of ['MPa', 'kN', 'n']) assert.ok(!lookFor(q).ways.includes('shop'), `“${q}” offers the workshop`); // it was found inside “company”
});
test('a chapter is still found by its name and by its other words, before a word that only speaks of it', () => { for (const q of HOWTO) { const f = lookFor(q.want); assert.equal(f.ways[0], q.way, q.want); } for (const [q, way] of [['duel', 'duel'], ['tour', 'tour'], ['score', 'order'], ['save', 'start'], ['machines', 'shop']] as const) { const f = lookFor(q); assert.equal(f.ways[0], way, q); assert.ok(!f.word, q); } assert.equal(lookFor(' ').ways.length, HOWTO.length); assert.deepEqual(lookFor('xyzzy'), { ways: [], words: [], word: false, near: [] }); });
test('a question in the words of somebody who is new here brings what it asks for, first or second', () => {
  const asked: [string, ...string[]][] = [['what is a throat?', 'Nozzle throat'], ['How do I make it lighter?', 'Total mass'], ['why is it red', 'check'], ['what does breaks mean', 'Breaks a line'], ['why did my motor burst', 'Strength against bursting'], ['what should I type in the call', 'Your call'], ['how do I win', 'order'], ['how do I get more points', 'Points'], ['what number is wrong', 'check'], ['what is sustain?', 'Evenness of the sustain'], ['what is evenness of the sustain?', 'Evenness of the sustain'], ['what is my call?', 'Your call'],
    ['what is erosive burning?', 'Erosive burning'], ['why did I lose money?', 'Cost', 'shop'], ['how do I earn more money', 'board'], ['what can I spend my money on?', 'shop'], ['what is a bid?', 'Offer'], ['what is a closure joint?', 'Joint'], ['what is an erosive start?', 'Erosive start'], ['what is a borescope?', 'Borescope'], ['what is hoop stress?', 'Hoop stress at peak'], ['what does burst ÷ maximum expected mean', 'Burst ÷ maximum expected'], ['it is too hot', 'Case temperature'], ['What do I do now?', 'path'], ['where do I begin?', 'works', 'path'], ['how do I start', 'works', 'path'], ['I’m stuck', 'path'], ['what does kN·s mean', 'kN·s'], ['what’s a kN?', 'kN'], ['what is the hole for?', 'Port'], ['why is there a hole in the fuel', 'Charge', 'Port'], ['what are the bolts for', 'Closure bolts'], ['how does a rocket motor work', 'works'], ['what is the rubber for', 'EPDM', 'Insulation'],
    ['why does the pressure go up', 'Peak pressure'], ['who is the rival?', 'Rival'], ['how is the score worked out', 'order'], ['how do I fire it', 'range'], ['why did I lose a motor', 'Motors lost'], ['why was the batch sent back', 'Motors lost', 'Batch sent back'], ['how thick should the wall be', 'Wall'], ['what is Isp?', 'Specific impulse'], ['how do I change the propellant', 'Propellant'], ['how can I undo', 'part'], ['how do I save my design', 'start'], ['can I play with a friend', 'duel'], ['how do I get a new contract', 'board'], ['where are my medals', 'range', 'board', 'Medal'],
    ['what does the nozzle do', 'Nozzle throat', 'Exit cone'], ['are these numbers real', 'Game value'], ['how do I make it cheaper', 'cost'], ['cheaper', 'cost'], ['how do I lower the cost', 'cost'], ['why is it so expensive', 'cost'], ['how much does it cost', 'Cost', 'cost'], ['why does it take so many days', 'Delivery', 'Working days'], ['how do I see inside', 'inside'], ['why can’t I deliver', 'range', 'check'], ['how long does it burn', 'Burn time'], ['what is this number', 'numbers'], ['what do the curves show', 'tour'], ['what is the workshop for', 'shop'], ['what shape should the hole be', 'Port', 'Port shape'], ['why does the case get hot', 'Case temperature'],
    ['how do I download the 3d model', '3D model'], ['can I 3D print the motor?', '3D model'], ['is there a STEP file', '3D model'], ['can I open it in CAD', '3D model'], ['where is the STL', '3D model'], ['what is a 3MF file?', '3D model']]; assert.ok(asked.length >= 40);
  const wrong = asked.flatMap(([q, ...good]) => { const f = lookFor(q), of = (all: string[]) => all.slice(0, 2), list = f.word ? [...of(f.words.map((w) => w.name)), ...f.ways.slice(0, 1)] : [...of(f.ways), ...f.words.map((w) => w.name).slice(0, 1)]; return good.includes(list[0]) || good.includes(list[1]) ? [] : [`“${q}” brings ${list.join(', ')}`]; }); assert.deepEqual(wrong, []);
  const same = (a: string, b: string) => assert.deepEqual([lookFor(a).words.map((w) => w.name), lookFor(a).ways], [lookFor(b).words.map((w) => w.name), lookFor(b).ways], a); for (const w of ['throat', 'port', 'borescope', 'hoop stress', 'EPDM', '1L', 'lighter', 'duel']) { same(`What is a ${w}?`, w); same(`what does ${w} mean`, w); same(`  ${w}, please! `, w); }
});
test('what is found nowhere offers the words that are spelt nearly so, and no old answer', () => {
  for (const [typed, word] of [['throut', 'throat'], ['presure', 'pressure'], ['nozle', 'nozzle'], ['what is a throte?', 'throat'], ['borescoep', 'borescope'], ['isulation', 'insulation'], ['propelant', 'propellant']]) { const f = lookFor(typed); assert.ok(!f.words.length && !f.ways.length, typed); assert.equal(f.near[0], word, typed); assert.ok(f.near.length <= 3 && lookFor(word).words.length, word); }
  for (const typed of ['thumb', 'zzz', '???']) assert.deepEqual(lookFor(typed).near, [], typed); const how = src('game/howto.ts'); assert.match(how, /if \(!key\) \{ now = ''; six\?\.stop\(\); view\?\.player\.stop\(\); page\.replaceChildren\(instead\(\)\)/); assert.match(how, /LOST: Way\[\] = \['works', 'path'\]/);
});
test('every word has a meaning, a picture and a place that is in the game', () => {
  const all = glossary(), page = src('pages/game/index.astro') + src('game/panel.ts') + src('game/insidepanel.ts').replace(/id: '([\w-]+)'/g, 'id="$1"') /* a part that is built by the script has its id written so */, says = new Set(all.map((w) => w.say)), sizes = new Set<string>([...FIELDS, ...LATER].map((q) => q.key)); assert.equal(new Set(all.map((w) => w.name.toLowerCase())).size, all.length); for (const [name, say] of Object.entries(WORDS)) assert.ok(says.has(say) || all.some((w) => w.name === name), `${name} is not found`);
  for (const w of all) { assert.ok(w.say.length > 10 && !/!|undefined|NaN/.test(w.say), `${w.name}: ${w.say}`); assert.ok(!/undefined/.test(w.place.text) && /^(In|On|Under|Among) /.test(w.place.text), w.place.text); const s = pictureOf(w.pic); assert.ok(s && s.alt.length > 40 && s.still > 0, `${w.name}: ${w.pic}`); const { hit, way, at } = w.place; assert.ok(hit || way || at, w.name); if (hit) assert.ok(hit.part in PART_NAMES); if (way) assert.ok(HOWTO.some((q) => q.way === way)); if (at) for (const [, id] of at.matchAll(/#([\w-]+)/g)) assert.ok(page.includes(`id="${id}"`), at); if (at?.startsWith('#card')) assert.ok(page.includes(/data-k=([\w-]+)/.exec(at)![1]), at); if (hit?.size) assert.ok(sizes.has(hit.size), hit.size); if (hit?.choice) { const c = CHOICES.find((q) => q.key === hit.choice); assert.ok(c, hit.choice); if (hit.v) assert.ok(c.options.some((o) => o.v === hit.v), `${w.name}: ${hit.v}`); } }
});
test('a unit is set against things that are as large as it says', () => {
  const g = 9.80665, say = (n: string) => glossary().find((w) => w.name === n)!.say, f = shotOf(SMALL), F = Math.max(...f.frames.map((q) => q.F)); near((10 * g) / 1e-4 / 1e6, 1, 0.03, '10 kg on 1 cm²'); near(1 / 0.101325, 10, 0.2, 'the air'); near((1025 * g * 1000) / 1e6, 10.1, 0.1, 'the sea'); near(1000 / g, 100, 3, '1 kN'); near(1000 / 100, 10, 1e-9, '1 kN·s on 100 kg'); near(f.peak, +/to ([\d.]+) MPa/.exec(say('MPa'))![1], 0.5); near(F / 1000, +/to ([\d.]+) kN/.exec(say('kN'))![1], 0.5); near(F / g, 1060, 60, 'a small car'); near(gasTemp(0, propOf(SMALL)), +/pictures has ([\d,]+)/.exec(say('°C'))![1].replace(',', ''), 50); assert.ok(say('°C').includes(`${caseLimit(SMALL)} °C`) && say('D6AC').includes(`${SMALL.uts.toLocaleString('en-GB')} MPa`));
});

test('“cheaper” is something to do: Guide answers with the way to the table of the cost, before the meaning of a word', () => {
  for (const q of ['cheaper', 'how do I lower the cost', 'why is it so expensive', 'how do I make it cheaper', 'cheap', 'too expensive', 'price']) { const f = lookFor(q); assert.equal(f.ways[0], 'cost', `“${q}”`); assert.ok(!f.word, `“${q}” opens a word before the way`); }
  const e = endOf('cost', { bench: 'contract', found: null, done: false })!; assert.deepEqual(e.at, ['#bill', '#plan']); assert.match(src('game/makepage.ts'), /className: 'bill', id: 'bill'/); const look = src('game/looktest.ts'); assert.match(look, /cost: \(\) => lead\(\{ make: 'plan' \}\)/); assert.match(look, /if \(to\.make === 'plan'\) \{ const toBill = /);
  assert.equal(lookFor('cost').words[0].name, 'Cost', 'the word itself is still found by its name'); assert.equal(lookFor('cost of one motor').words[0].name, 'Cost of one motor');
});

test('the words that a beginner did not know: Guide finds each, each says what it is, and it stands one rest or tap away where it is met', () => {
  const first = (q: string) => lookFor(q).words[0]?.name, says = (name: string) => glossary().find((w) => w.name === name)!.say;
  for (const [q, name] of [['sustain', 'Evenness of the sustain'], ['closure joint', 'Joint'], ['mandrel', 'Mandrel'], ['what is a mandrel', 'Mandrel'], ['exit ÷ outside pressure', 'Exit ÷ outside pressure'], ['port ÷ throat area', 'Port ÷ throat area'], ['burst factor', 'Burst factor'], ['borescope', 'Borescope'], ['proof test', 'Proof test'], ['what is a proof test', 'Proof test'], ['reference site', 'REF·DB'], ['the reference site', 'REF·DB'], ['select', 'Phases of the campaign'], ['verify', 'Phases of the campaign'], ['detail', 'Phases of the campaign'], ['what does Select mean', 'Phases of the campaign'], ['where it is thick', 'One thickness or two']]) assert.equal(first(q), name, `“${q}”`);
  for (const q of ['size phase', 'join phase', 'size', 'join']) assert.ok(lookFor(q).words.slice(0, 2).some((w) => w.name === 'Phases of the campaign'), `“${q}” does not bring the phases`); assert.equal(lookFor('size').ways[0], 'part', 'and a chapter keeps its place'); assert.equal(lookFor('the bill').ways[0], 'cost');
  // each says what the word itself is, not only how it is worked out
  for (const w of ['Boost ÷ sustain thrust', 'Evenness of the sustain']) assert.match(says(w), /sustain (?:is )?the weaker, longer push that follows/, w); assert.match(says('Exit ÷ outside pressure'), /the exit, the wide end of the nozzle/); assert.match(says('Port ÷ throat area'), /the port, the hole through the charge, ÷ that of the throat, the narrowest place of the nozzle/);
  assert.match(says('Burst ÷ maximum expected'), /call it the burst factor\. A contract calls it “Strength against bursting”\.$/); assert.match(says('Burst factor'), /The line “Strength against bursting” of a contract is this number/); assert.match(says('Mandrel'), /^The round former that a case is made on/); assert.match(says('Proof test'), /pumped up beyond the highest pressure/); for (const m of MISSIONS) { assert.ok(PHASE_SAYS[m.name], m.name); if (m.name !== 'Finale') assert.ok(says('Phases of the campaign').includes(`${m.name} (`), m.name); }
  // where they stand
  assert.match(src('game/makepage.ts'), /h\('summary', \{\}, h\('h2', \{\}, \.\.\.term\(c\.title\)\)/, 'the headings of Make'); for (const g of groupsOf(SANDBOX)) assert.ok(wordFor(g.title), g.title); const camp = src('game/campaign.ts'); assert.match(camp, /h\('b', \{\}, \.\.\.named\(m\.name, phaseSays\(m\.name\)\)\)/, 'the phases on the board'); assert.ok(!/the reference site/.test(camp)); assert.match(src('game/board.ts'), /\.\.\.mustsOf\(o/, 'the contract on the board'); assert.match(src('game/panel.ts'), /whoOf\(order\)/, 'and on the bench');
  assert.ok(!MISSIONS.some((m) => /burst factor|sustain|closure/i.test(m.order.text.join(' '))), 'a contract itself needs no such word');
  // and what took two readings is said another way
  const all = ['lib/game/risk.ts', 'lib/game/advice.ts', 'lib/game/options.ts', 'lib/game/words.ts', 'lib/game/most.ts', 'lib/game/workshop.ts', 'game/rack.ts', 'game/campaign.ts'].map(src).join('\n'); for (const old of ['with the nozzle sized to it', 'more room above the impulse', 'Where it is thick', 'A mandrel, an oven', 'The bill']) assert.ok(!all.includes(old), old);
  assert.match(all, /Wound on a mandrel, a round former; an oven, only 120 °C\./); assert.match(all, /The mandrels, the round formers that a tube is rolled out on,/);
});

// ---- where a chapter ends ----
test('each way ends at something that can be done or seen now, whatever the motor stands like', () => {
  const page = src('pages/game/index.astro') + src('game/panel.ts') + src('game/looktest.ts') + src('game/makepage.ts'), stands: [string, Stand][] = (['contract', 'sandbox', 'lesson'] as const).flatMap((bench) => [null, { missed: [], stale: false }, { missed: [1], stale: false }, { missed: [], stale: true }].flatMap((found) => [false, true].map((done): [string, Stand] => [`${bench} ${JSON.stringify(found)} ${done}`, { bench, found, done }])));
  const own = ['film', 'path', 'port', 'numbers', 'study', 'learn', 'start', 'board', 'shop', 'duel', 'find', 'tour']; // a window, a film, a list or a field that opens says it all by itself
  for (const [name, s] of stands) for (const { way } of HOWTO) { const e = endOf(way, s); if (own.includes(way)) { assert.equal(e, null); continue; } if (!e) { assert.ok(way === 'order' || way === 'part' || (way === 'check' && s.bench !== 'contract'), `${way}, ${name}: nothing is said`); continue; } assert.ok(e.at.length && words(e.say) <= 26 && !/!|more |less |thick|wide|narrow|higher|lower/.test(e.say), `${way}, ${name}: ${e.say}`); for (const at of e.at) { const id = /^#([\w-]+)/.exec(at)![1]; assert.ok(page.includes(`id="${id}"`) || page.includes(`id: '${id}'`), at); } }
  const met: Stand = { bench: 'contract', found: { missed: [], stale: false }, done: false }, red: Stand = { ...met, found: { missed: [1], stale: false } }; for (const s of [met, { ...met, done: true }]) { assert.ok(!endOf('works', s)!.at.includes('#b-check'), 'the grey button'); assert.match(endOf('check', s)!.say, /nothing to repair/); assert.match(endOf('check', s)!.open!, /all-met/); } assert.deepEqual(endOf('works', { ...met, done: true })!.at, ['#b-board']); assert.match(endOf('works', red)!.at[0], /\.bad/); assert.deepEqual(endOf('works', { ...met, found: null })!.at, ['#b-check']);
});

// ---- the numbers ----
test('the motors of the chapter are drawn for the same pressure, and their curves have the shape that the words say', () => {
  for (const [k, d] of Object.entries(SHAPES)) { near(sizeThroat(d, 7).throatD, d.throatD, 0.31, k); near(shotOf(d).peak, 7, 0.08, k); } const F = (d: typeof SMALL) => { const f = shotOf(d), at = (u: number) => f.frames.reduce((a, q) => (Math.abs(q.t - u * f.action) < Math.abs(a.t - u * f.action) ? q : a)).F, top = Math.max(...f.frames.map((q) => q.F)); return [0.03, 0.3, 0.55, 0.8].map((u) => at(u) / top); };
  const r = F(SHAPES.round), s = F(SHAPES.star), c = F(SHAPES.slots), e = F(SHAPES.end); assert.ok(r[0] < 0.35 && r[0] < r[1] && r[1] < r[2] && r[2] < r[3], `round ${r}`); assert.ok(Math.min(...s) > 0.75, `star ${s}`); assert.ok(c[0] > 0.8 && c[3] < 0.5, `slots ${c}`); assert.ok(Math.min(...e) > 0.8 && shotOf(SHAPES.end).action > 6 * shotOf(SMALL).action, `end ${e}`);
  const parts = review(SMALL).checks.filter((q) => ['burst', 'heat', 'port'].includes(q.key)); assert.ok(parts.length === 3 && parts.every((q) => q.pass), 'the small motor holds together');
});
test('the four shapes differ in their hole and in the nozzle that goes with it, and in nothing else', () => { const { port: _, throatD: __, exitD: ___, ...rest } = SHAPES.round; for (const [k, d] of Object.entries(SHAPES)) { const { port, throatD, exitD, ...own } = d; assert.deepEqual(own, rest, k); near((exitD / throatD) ** 2, 8, 0.06, k); } assert.match(WORKS[2].words, /one charge length/i); assert.match(WORKS[2].words, /throat that brings it to 7 MPa/); });
test('what the cone adds is what the bench says for a motor with that cone', () => {
  const thrust = (exitD: number) => Math.max(...shotOf({ ...SMALL, exitD }).frames.map((q) => q.F)); let last = 0; for (const u of [0, 0.1, 0.35, 0.6, 0.8, 1]) { const c = cutAt(u); near(c.F, thrust(c.d.exitD), 1e-6 * c.F, `${u}`); near(c.gain, c.F / thrust(SMALL.throatD) - 1, 1e-6); assert.ok(c.F > last && c.r * 2 === c.d.exitD); last = c.F; }
  assert.equal(cutAt(0).M, 1); assert.equal(cutAt(0).gain, 0); near(cutAt(1).v, placeAt(SMALL, 1).v, 2); near(cutAt(1).gain, 0.3, 0.01, '30%, as the picture says; it was a third while the throat had opened by 1 mm at that moment and the cut cone had not'); const w = WORKS.find((q) => q.key === 'nozzle')!; assert.match(w.alt, /30% more/); assert.match(w.read(1), new RegExp(`${(cutAt(1).F / 1000).toFixed(1)} kN, ${Math.round(100 * cutAt(1).gain)}% more`)); assert.match(w.read(0), new RegExp(`${(cutAt(0).F / 1000).toFixed(1)} kN`));
});
test('the pressure settles where the two lines cross, as the firing says, and a narrow throat bursts the case', () => {
  for (let D = THROAT.from; D <= THROAT.to; D += 1) { const s = settleAt(D), f = fire(s.d, { tempC: 20 }, burnBackOf(s.d)); assert.equal(s.d.throatD, D); assert.equal(s.burst, !!f.burst); near(s.holds, f.burstPressure, 1e-9); const p = crossing(s); near(s.made(p), s.out(p), 1e-9 * s.made(p)); if (!s.burst) { near(s.p, f.peak, 1e-9); near(p / s.p, 1, 0.025, `${D} mm`); } else { near(s.p, s.holds, 1e-9); assert.ok(p > 0.97 * s.holds); } }
  const n = propOf(EVEN).n; near(Math.log(crossing(settleAt(24)) / crossing(settleAt(36))) / Math.log(36 / 24), 2 / (1 - n), 1e-6); assert.ok(settleAt(THROAT.from).burst && !settleAt(THROAT.start).burst);
});
test('along the nozzle the gas is slower than sound before the throat, as fast in it and faster behind it, and gives up pressure all the way', () => {
  const { at, throat, pc } = alongNozzle(SMALL); at.forEach((q, i) => { if (!i) return; assert.ok(q.p < at[i - 1].p + 1e-9 && q.v > at[i - 1].v - 1e-9, `place ${i}`); if (q.u < throat - 1e-9) assert.ok(q.M < 1); if (q.u > throat + 1e-9) assert.ok(q.M > 1); }); assert.equal(placeAt(SMALL, throat).M, 1); near(pc, shotOf(SMALL).peak, 0.02 * pc);
  const eps = (SMALL.exitD / SMALL.throatD) ** 2, jet = review(SMALL).checks.find((q) => q.key === 'nozzle')!.working.join(' '); near(placeAt(SMALL, 1).M, +/Mach ([\d.]+)/.exec(jet)![1], 0.01, `area ratio ${eps}`);
});
test('the case behind the insulation gets as hot as the heat model of the bench says, and thicker rubber keeps it cooler', () => {
  let last = Infinity; for (let t = RUBBER.from; t <= RUBBER.to; t += 1) { const b = behind(t), d = { ...SMALL, endInsulation: t }, q = bondOf(d, fire(d, { tempC: 20 }, burnBackOf(d)), metalOf(d).heat).ends; near(b.peak, q.peak, 1e-6); near(Math.max(...Array.from({ length: 400 }, (_, i) => b.metal(2 * i))), b.peak, 0.03 * b.peak, `${t} mm, the curve`); assert.ok(b.peak < last); last = b.peak; } assert.ok(behind(RUBBER.from).peak > behind(8).limit && behind(RUBBER.start).peak < behind(8).limit && behind(3).when > behind(3).end);
});

// ---- the pictures ----
/** A pen that draws nothing and remembers: numbers that are none, and words with their places. */
function slate(unit: number) {
  const said: { s: string; x: number; w: number; y: number; size: number }[] = [], bad: string[] = [], stack: number[][] = []; let M = [unit, 0, 0, unit, 0, 0], font = 14, align = 'left', depth = 0; const wide = (s: string) => s.length * font * 0.43, ramp = { addColorStop(_: number, c: string) { if (/NaN|undefined/.test(c)) bad.push(`colour ${c}`); } };
  const g = new Proxy({} as Record<string, unknown>, { get(_, k: string) {
    if (k === 'measureText') return (s: string) => ({ width: wide(s) }); if (k === 'getTransform') return () => ({ a: M[0] }); if (k.startsWith('create')) return (...a: number[]) => { if (a.some((v) => !Number.isFinite(v))) bad.push(`${k} ${a}`); return ramp; }; if (k === 'globalAlpha') return alpha[alpha.length - 1]; if (k === 'canvas') return {};
    return (...a: unknown[]) => { if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) bad.push(`${k}(${a})`); if (k === 'save') { stack.push(M.slice()); alpha.push(alpha[alpha.length - 1]); depth++; } if (k === 'restore') { M = stack.pop() ?? M; if (alpha.length > 1) alpha.pop(); depth--; } if (k === 'arc' && (a[2] as number) < 0) bad.push(`arc ${a}`); if (k === 'translate') { M[4] += M[0] * (a[0] as number); M[5] += M[3] * (a[1] as number); } if (k === 'scale') { M[0] *= a[0] as number; M[3] *= a[1] as number; }
      if (k === 'fillText' && alpha[alpha.length - 1] > 0.3) { const s = String(a[0]), w = wide(s), x = (a[1] as number) - (align === 'right' ? w : align === 'center' ? w / 2 : 0); if (/NaN|undefined|Infinity/.test(s)) bad.push(`word ${s}`); said.push({ s, x, w, y: a[2] as number, size: font }); } };
  }, set(_, k: string, v) { if (k === 'font') font = +/([\d.]+)px/.exec(v)![1]; if (k === 'textAlign') align = v; if (k === 'globalAlpha') alpha[alpha.length - 1] = v; if ((k === 'fillStyle' || k === 'strokeStyle') && typeof v === 'string' && /NaN|undefined/.test(v)) bad.push(`${k} ${v}`); if (k === 'lineWidth' && !(v >= 0)) bad.push(`line ${v}`); return true; } }), alpha = [1];
  return { g: g as unknown as CanvasRenderingContext2D, said, bad, get depth() { return depth; } };
}
/** Draws a moment, and says what is wrong with it: numbers that are none, words off the sheet, words over each other, words too small to read. */
function faults(draw: (p: ReturnType<typeof pens>) => void, t: number, T: number, unit: number) {
  const s = slate(unit), out: string[] = []; draw(pens(s.g, t, T)); out.push(...s.bad.slice(0, 3)); if (s.depth) out.push(`${s.depth} saves are left open`); const all = s.said.filter((v) => v.s.trim());
  for (const v of all) { if (v.x < -1 || v.x + v.w > W + 1 || v.y < v.size * 0.6 || v.y > H + 1) out.push(`“${v.s}” is off the sheet: ${v.x.toFixed(0)} to ${(v.x + v.w).toFixed(0)}, ${v.y.toFixed(0)}`); if (v.size * unit < 10.5) out.push(`“${v.s}” is ${(v.size * unit).toFixed(1)} px`); }
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => { const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), dy = Math.min(a.y, b.y) - Math.max(a.y - 0.7 * a.size, b.y - 0.7 * b.size); if (dx > 2 && dy > 1.5) out.push(`“${a.s}” lies over “${b.s}”`); })); return out;
}
const SIZES: [string, number][] = [['a wide page', 1.6], ['a small window', 1], ['a phone', 0.58]];
/** One of the six at a value: after `since` seconds, or as a still. */
const drawn = (w: Work, v: number, since: number) => { const mem: Record<string, number> = {}; return (p: ReturnType<typeof pens>) => { const q: Held = { v, soft: v, since, held: false, mem }; if (Number.isFinite(since)) { const first = slate(1); w.draw(pens(first.g, Math.max(0, p.t - since), 3600), { ...q, since: 0 }); } w.draw(p, q); }; };
test('each of the six pictures can be drawn everywhere in its range, on every page, moving and as a still', () => {
  for (const w of WORKS) for (const [name, unit] of SIZES) for (let i = 0; i <= 10; i++) { const v = w.picks ? Math.min(w.to, w.from + i) : +(w.from + ((w.to - w.from) * i) / 10).toFixed(2); for (const since of [Infinity, 0, 0.3, 1.5, 4, 9]) assert.deepEqual(faults(drawn(w, v, since), 11 + i, 3600, unit), [], `${w.key} at ${v}, ${since} s, on ${name}`); }
});
// The film of the opening is held by game-open.test.ts: there one paper slides over another on purpose.
test('every chapter has a picture of its own, drawn at every moment on every page', () => {
  const seen = new Map<string, string>(), wrong: string[] = []; for (const { way } of HOWTO) { const s: Scene = sceneFor(way); assert.ok(!seen.has(s.key), `${way} has the picture of ${seen.get(s.key)}`); seen.set(s.key, way); assert.ok(s.seconds >= 6 && s.seconds <= (way === 'film' ? 30 : 16) && s.still > 0 && s.still < s.seconds && s.alt.length > 50 && !/click|!/i.test(s.alt), way);
    if (way !== 'film') for (const [name, unit] of SIZES) for (let t = 0; t <= s.seconds; t += unit === 1 ? 0.5 : 0.25) wrong.push(...faults((p) => s.draw(p), t, s.seconds, unit).map((q) => `${way} at ${t} s on ${name}: ${q}`)); }
  assert.deepEqual(wrong, []);
});
// the small pictures of the page (fig:) are held by their own tests
test('the pictures of the words can be drawn, and those of their own at every moment on every page', () => {
  const wrong: string[] = []; for (const pic of new Set(glossary().map((w) => w.pic))) { if (/^(fig|way):/.test(pic)) continue; const s = pictureOf(pic), own = pic.startsWith('own:'); for (const [name, unit] of SIZES) for (let t = 0; t <= s.seconds; t += own ? 0.25 : s.seconds / 5) wrong.push(...faults((p) => s.draw(p), t, s.seconds, unit).map((q) => `${pic} at ${t} s on ${name}: ${q}`)); } assert.deepEqual([...new Set(wrong)], []);
});
const says = (s: Scene, t: number) => { const k = slate(1); s.draw(pens(k.g, t, s.seconds)); return k.said.map((v) => v.s); };
test('the picture of the lessons has the goal of the lesson that it names', () => {
  const l = LESSONS[0], s = sceneFor('learn'), [a, b] = /([\d.]+) to ([\d.]+)/.exec(l.goals[0].label)!.slice(1).map(Number); assert.ok(says(s, s.still).includes(l.title)); const at = (t: number) => +/^([\d.]+) MPa$/.exec(says(s, t).find((q) => /^[\d.]+ MPa$/.test(q))!)![1]; assert.ok(at(s.still) >= a && at(s.still) <= b, `${at(s.still)} MPa at the end`); assert.ok(at(4) > b && at(7.8) < a, 'it is tried on both sides'); assert.ok(shotOf(l.answer).peak >= a && shotOf(l.answer).peak <= b); });
test('the time in the picture of the heat is a time after ignition, not a length of the burn', () => { const w = WORKS.find((q) => q.key === 'heat')!; for (const since of [0.5, 3, 8, Infinity]) { const k = slate(1); drawn(w, w.start, since)(pens(k.g, 20, 3600)); const all = k.said.map((q) => q.s); assert.ok(all.includes('After ignition') && !all.some((q) => /burn is over/i.test(q)), all.join(', ')); } });
test('a press on the motor finds the part that was drawn there, also while the parts still move', () => {
  const w = WORKS[0], lit = SHOWN.findIndex(([k]) => k === 'plug'), at = (u: number) => { const all = SHOWN.map(() => [0, 0, 0]), q: Held = { v: lit, soft: lit, since: 1, held: false, mem: { u } }; for (let x = 4; x < 640; x += 6) for (let y = 60; y < 300; y += 6) { const n = w.pull!(x, y, q, [x, y]); if (n !== null && n >= 0) { all[n][0]++; all[n][1] += x; all[n][2] += y; } } return all.map(([n, x]) => (n ? x / n : NaN)); };
  const apart = at(0), shut = at(1); SHOWN.forEach(([, name], i) => assert.ok(Number.isFinite(apart[i]) && (name === 'Seal' || Number.isFinite(shut[i])), `${name} cannot be pressed`)); const i = SHOWN.findIndex(([k]) => k === 'throat'), c = SHOWN.findIndex(([k]) => k === 'cone'); assert.ok(Math.abs(apart[i] - shut[i]) > 20 && shut[c] > shut[i], 'the throat moves with the motor'); const mem: Record<string, number> = {}, q: Held = { v: i, soft: i, since: 0, held: false, mem }; w.draw(pens(slate(1).g, 10, 3600), { ...q, v: -1, since: 9 }); w.draw(pens(slate(1).g, 10.05, 3600), q); assert.ok(mem.u < 0.5, 'the moment that was drawn is kept');
  assert.match(src('game/works.ts'), /free && !quiet && over\) from \+= dt/); // it waits under the pointer
});
test('on a phone the card of a word has a key to close it, and stands clear of the strip and of its own row', () => {
  for (const v of [{ w: 390, h: 664 }, { w: 390, h: 844 }, { w: 844, h: 390 }]) for (const h of [120, 333]) for (let top = 90; top < v.h - 40; top += 11) { const r = { left: 0, right: v.w, top, bottom: top + 44 }, at = placeBeside(r, { w: v.w - 16, h }, v, undefined, 87), tall = Math.min(h, Math.max(0, at.most ?? h)), y = at.over ? r.top - 8 - tall : at.y; assert.ok(y >= 87 - 1e-9 && y + tall <= v.h, JSON.stringify({ v, r, at })); assert.ok(y >= r.bottom || y + tall <= r.top, 'on its own row'); }
  const word = src('game/words.ts'), css = src('pages/game/index.astro'); assert.match(word, /className: 'tip-x', tabIndex: -1, 'aria-label': 'Close'/); assert.match(css, /\.tip-x\.tip-x \{ display: none; \} \.phone \.tip-x\.tip-x \{[^}]*width: 4\.4rem; height: 4\.4rem/); assert.match(css, /\.opt \.now \{ flex: none;/); // and “now” in a list of options stays one word
});
test('the window is wired: a pause on every picture, no focus for a canvas, and nothing plays behind a closed window', () => {
  const how = src('game/howto.ts'), works = src('game/works.ts'); assert.match(how, /Pause the picture/); assert.match(works, /Pause the picture/); assert.ok(!/tabindex|tabIndex/.test(how + works + src('game/scene.ts')), 'a picture takes focus'); assert.match(how, /addEventListener\('close', \(\) => \{ drop\(\); view\?\.player\.stop\(\); six\?\.stop\(\); \}\)/); assert.match(works, /aria-valuetext/);
  assert.match(how, /role: 'status'/); const css = src('pages/game/index.astro'); assert.match(css, /:is\(#once, #arrived\) \{ position: fixed/); assert.match(css, /@media \(orientation: landscape\)[^@]*\.phone \.wk \{ display: grid/); // on a phone on its side the picture stands beside what moves it
});
test('Guide knows the game round the bench: medals, the rival, rank, money, levels, a batch that comes back, the table, the fly-off, Community, achievements, the campaign', async () => {
  const { GAME_WORDS } = await import('../src/lib/game/glossary.ts'), { PARTS, placeOf } = await import('../src/lib/game/home.ts'), { MEDALS } = await import('../src/lib/game/score.ts'), { RANKS } = await import('../src/lib/game/career.ts'), all = glossary(), game = GAME_WORDS(); assert.equal(game.length, 15);
  // what a newcomer typed and found nothing for, or a wrong thing: “level 2” found a resonance, “how do I earn money” found “Take another contract”
  const ASKED: [string, string][] = [['fly-off', 'Fly-off'], ['flyoff', 'Fly-off'], ['community', 'Community'], ['rank', 'Rank'], ['achievement', 'Achievement'], ['achievements', 'Achievement'], ['bronze', 'Medal'], ['silver', 'Medal'], ['gold medal', 'Medal'], ['medal', 'Medal'], ['weekly table', 'Weekly table'], ['how do I earn money', 'Money'], ['what is money for', 'Money'],
    ['why did I lose', 'Batch sent back'], ['why was my batch sent back', 'Batch sent back'], ['level 2', 'Level of a contract'], ['level', 'Level of a contract'], ['did I win', 'Ahead of the rival'], ['what is the campaign', 'Campaign'], ['online now', 'Community'], ['company size', 'Size of the company'], ['how do I become an engineer', 'Rank'], ['contract of the day', 'Weekly table'], ['share my motor', 'Community'],
    ['only just', 'Only just'], ['what does only just mean', 'Only just'], ['where is my company saved', 'Copy of your company'], ['how do I save my company', 'Copy of your company'], ['save a copy', 'Copy of your company'], ['the abc key', 'Key for a sum (letters)'], ['abc', 'Key for a sum (letters)'], ['what is the abc key for', 'Key for a sum (letters)']];
  for (const [q, name] of ASKED) { const f = lookFor(q); assert.ok(f.word, `${q}: a word answers first`); assert.equal(f.words[0]?.name, name, q); }
  // the old answers stand: the rival and the points of the score, and the chapters by their own names
  assert.equal(lookFor('rival').words[0].name, 'Rival'); assert.equal(lookFor('points').words[0].name, 'Points'); assert.equal(lookFor('Take another contract').ways[0], 'board'); assert.equal(lookFor('Buy machines for your workshop').ways[0], 'shop');
  for (const w of game) {
    assert.ok(all.includes(all.find((q) => q.name === w.name)!), w.name); assert.ok(w.say.split(/\s+/).length <= 62 && !/!|undefined|NaN/.test(w.say), `${w.name}: ${w.say.split(/\s+/).length} words`); assert.ok(w.also.length >= 4);
    // each ends at its place: a page of the window Contracts, or a place on the page
    assert.ok(w.place.tab ? w.place.way === 'board' && /^In Contracts, /.test(w.place.text) : w.place.at || w.place.way, w.name);
    // the place is one that the board has: a page, or a part of the page Company, by the name that stands there
    if (w.place.tab) { const at = placeOf(w.place.tab); assert.ok(at.page === w.place.tab || at.part === w.place.tab, `${w.name}: ${w.place.tab}`); if (at.part) assert.ok(w.place.text.endsWith(`on the page Company, under ${PARTS.find((q) => q.key === at.part)!.name}`), w.place.text); }
  }
  const medal = game.find((w) => w.name === 'Medal')!; for (const m of MEDALS.filter((q) => q.from > 0)) assert.ok(medal.say.includes(`${m.name.toLowerCase()} from ${m.from}`), m.name); const rank = game.find((w) => w.name === 'Rank')!; for (const r of RANKS) assert.ok(rank.say.includes(r.name.toLowerCase()), r.name);
  assert.match(src('game/howto.ts'), /if \(w\.place\.tab && hooks\.tab\) \{ win\.close\(\); return hooks\.tab\(w\.place\.tab\); \}/, 'the window goes to that page');
});
