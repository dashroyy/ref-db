// Eight words that a beginner met and did not know. Each has its short meaning where it stands, one rest of the pointer or one tap away, and Guide finds each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lookFor } from '../src/lib/game/asking.ts';
import { rowAt } from '../src/lib/game/begin.ts';
import { CONTRACT, toContract } from '../src/lib/game/contract.ts';
import { figureOf } from '../src/lib/game/figureof.ts';
import { glossary } from '../src/lib/game/glossary.ts';
import { CHARGE_LOOKS } from '../src/lib/game/make.ts';
import { startFor } from '../src/lib/game/orders.ts';
import { WORDS, wordFor } from '../src/lib/game/words.ts';

const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), page = src('pages/game/index.astro'), words = src('game/words.ts'), panel = src('game/panel.ts'), look = src('game/looktest.ts');
/** The word as the beginner met it, the label that has its meaning, and what Guide is asked. */
const MET: [met: string, label: string, asked: string[]][] = [
  ['burst ÷ maximum expected', 'Burst ÷ maximum expected', ['burst ÷ maximum expected', 'maximum expected']], ['strength against bursting', 'Strength against bursting', ['strength against bursting', 'burst']], ['offer', 'Offer', ['offer', 'bid', 'what is a bid?']], ['closure joint', 'Closure joint', ['closure joint', 'what is a closure joint?']], ['evenness of the sustain', 'Evenness of the sustain', ['evenness of the sustain']],
  ['erosive start', 'Erosive start', ['erosive start', 'what is an erosive start?']], ['borescope', 'Borescope', ['borescope', 'what is a borescope?']], ['hoop stress', 'Hoop stress, MPa', ['hoop stress', 'what is hoop stress?']],
];

test('each of them has a short meaning under the label as it stands, and Guide finds it', () => {
  const all = glossary();
  for (const [met, label, asked] of MET) {
    const say = wordFor(label); assert.ok(say && say.length > 30 && say.length < 260 && /\.$/.test(say) && !/!/.test(say), `${met}: ${say}`); assert.ok(say.split('. ').length <= 3, `${met}: two or three short sentences`);
    for (const q of asked) { const f = lookFor(q), first = f.words[0]; assert.ok(first && f.word, `Guide finds nothing for “${q}”`); assert.ok(first.say === say || first.say === WORDS[label === 'Hoop stress, MPa' ? 'Hoop stress at peak' : label], `“${q}” brings ${first.name}`); }
    assert.ok(all.some((w) => w.say === say), `${met} is in the book of words`);
  }
  assert.equal(WORDS['Closure joint'], WORDS.Joint, 'one thing, said once'); assert.equal(all.find((w) => w.name === 'Borescope')!.say, WORDS.Borescope); assert.equal(all.find((w) => w.name === 'Offer')!.place.at, '#card [data-k=t-rules]'); assert.equal(all.find((w) => w.name === 'Erosive start')!.place.at, '#chart');
});

test('where each stands, the page brings its meaning: the sign of a film, the “?”, or the word itself under the pointer', () => {
  // two are lines of an order: the label of a line is a word with its picture
  assert.match(panel, /h\('span', \{ className: 'word' \}, \.\.\.rid\(l\.key\), \.\.\.term\(l\.label, undefined, now\), \.\.\.\(l\.term/); assert.equal(figureOf('Burst ÷ maximum expected'), 'burst'); assert.equal(figureOf('Evenness of the sustain'), 'sustain');
  // the bid: in the sentence under the card of a design that meets every line
  assert.match(panel, /' On paper ', \.\.\.termAs\('your offer', 'Offer'\), ' is worth '/); assert.match(words, /export const termAs = \(shown: string, label: string\)[^\n]*\[h\('span', \{ className: 't' \}, shown\), mark\(label, say\)\]/);
  // the closure joint: a name under a missed line. The pointer on the name, or the "?" behind it
  const d = toContract(startFor(CONTRACT)).design; assert.equal(rowAt('closure', 'joint', d)?.label, 'Closure joint'); const cure = src('game/advise.ts'); assert.match(cure, /const says = saysOf\(c\.label\), b = h\('button', \{ type: 'button', className: 'textual'/); assert.match(cure, /h\('span', \{ className: 'cure-w' \}, b, ask\(c\.label\)!\)/);
  assert.match(words, /export const ask = [^\n]*className: 'q', textContent: '\?'/); assert.match(words, /const under = [^\n]*e\?\.closest<HTMLElement>\('\[data-say\]'\)/, 'the pointer on a thing that brings its words');
  // the erosive start: a word of the chart, which is a drawing. The pointer on it, or a finger
  assert.match(look, /class: 'jump-t', \.\.\.saysOf\('Erosive start'\) \}, said\)/); assert.match(words, /closest<HTMLElement>\('\.q, svg \[data-say\]'\)/, 'a tap on a word of a drawing'); assert.match(page, /#chart text\[data-say\] \{ cursor: help; \}/);
  // the borescope: an option on Make. One sentence under its name says what it is, and the pointer on the name brings the rest
  assert.match(CHARGE_LOOKS.bore.about, /^A camera in the port /); assert.match(src('game/makepage.ts'), /h\('b', saysOf\(o\.name\), o\.name\), h\('small', \{\}, `\$\{o\.chosen \? o\.about : first\(o\.about\)\}/);
  // the hoop stress: a reading beside the slider, which the page explains like every label there
  assert.match(page, /<div class="read">[^\n]*<small>Hoop stress, MPa<\/small>/); assert.match(words, /document\.querySelectorAll\('aside\.range h2, aside\.range label\[for\], \.read small'\)\) explain\(e\)/);
});
