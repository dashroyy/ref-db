// The batch: every motor as a small tube in a rack, fired one after the other at a quick pace, and then the debrief: the medal,
// the four lines against the rival, and for each lost motor what broke, which decision allowed it and what would have found it.
//
//   makeRack(box, hooks)   run(lot, order, end): makes the show and calls `end` once with all shots. show(), hide(), holds(lot)
//   storyNodes(story)      the failure card of one motor, also for the card on the range
//
// A lost motor whose evidence tells its cause is not explained at once: the player may name the cause first (causecard.ts), or press “Show me”. Until then nothing in the window names it. One answer opens all motors that went the same way.

import { degrees, fireOne, type Lot, type Shot } from '../lib/game/contract.ts';
import { explain, type Story } from '../lib/game/make.ts';
import { CUSTOMERS, type CustomerKey } from '../lib/game/orders.ts';
import { rivalName } from '../lib/game/rivals.ts';
import { CALL_SHARE, strictSays, type Score } from '../lib/game/score.ts';
import { h, svg } from './dom.ts';
import { cue } from './sound/cue.ts';
import { rich, term, termAs } from './words.ts';
import type { Decided } from '../lib/game/decided.ts';
import type { Place } from '../lib/game/places.ts';
import { adviceBits } from './usualcard.ts';
import type { Row } from '../lib/game/results.ts';
import { gaugeLine, type Read } from './twonumbers.ts';
import { minus } from '../lib/game/words.ts';
import { medal, nameOf } from './board.ts';
import { badge, letterhead } from './brand.ts';
import { firm } from './company.ts';
import { netOf, type Money } from '../lib/game/company.ts';
import { phone } from './size.ts';
import { reportScale } from './scalebar.ts';
import { sameName } from '../lib/game/linenames.ts';
import { ASK_SAMPLE, AT_STAKE, SAMPLES } from '../lib/game/schools.ts';
import { CONTRACT } from '../lib/game/contract.ts';
import { medalAhead, type Loss, type Moment, type Step } from '../lib/game/next.ts';
import { askable, blameOf, type Blame, type Evidence, type Tally } from '../lib/game/cause.ts';
import { causeCard, count as countCause, verdictOf } from './causecard.ts';

type End = Shot['end'];
/** How a motor ended, for one and for a sentence. */
export const ENDS: Record<End, [name: string, some: string]> = { good: ['Good', 'good'], short: ['Too little impulse', 'short of impulse'], burst: ['Burst', 'burst'], burned: ['Lost to heat', 'lost to heat'], undelivered: ['Scrapped in the shop', 'scrapped in the shop'] };
const ORDER: End[] = ['good', 'short', 'burst', 'burned', 'undelivered'], pc = (v: number) => (v > 0.995 ? 'certain' : v < 0.005 ? 'no chance' : `${Math.round(100 * v)}%`);

const lower = (s: string) => (/^[A-Z][a-z ]/.test(s) ? `${s[0].toLowerCase()}${s.slice(1)}` : s); // for the middle of a sentence. “X-ray” keeps its capital
/** What broke, which decision allowed it, and what would have found it. */
export function storyNodes(s: Story, site: string, fold = false): Node[] {
  const list = h('ul', { className: 'finders' }, ...s.finders.map((f) => { const bar = h('i'); bar.style.width = `${100 * f.chance}%`; return h('li', { className: f.used ? 'used' : '' }, h('span', {}, f.name, ...(f.used ? [h('small', {}, 'you chose this')] : [])), h('div', { 'aria-hidden': 'true' }, bar), h('span', { className: 'n' }, pc(f.chance))); })), what = 'What would have found it, and its chance';
  return [...s.what.map((w) => h('p', {}, ...rich(w))), ...(s.decision ? [h('p', { className: 'why' }, ...rich(s.decision))] : []), ...(s.finders.length ? (fold ? [h('details', { className: 'about' }, h('summary', {}, what), list)] : [h('h4', {}, what), list]) : []), ...(s.lost ? [h('p', {}, h('a', { href: `${site}${s.page}/`, target: '_blank', rel: 'noopener' }, 'Read about it on the topic page'))] : [])];
}
/** How much impulse is missing. Most motors that fall short do so by a few tenths of a per cent, and then the two totals look the same. */
const gapOf = (lot: Lot, s: Shot) => { const by = lot.order.impulse - s.result!.firing.impulse; return by < 99.5 ? `${Math.max(1, Math.round(by))} N·s` : `${(by / 1e3).toFixed(1)} kN·s`; };
/** A motor that held, but pushed too little. explain() of make.ts tells only of motors that were lost. */
export const shortStory = (lot: Lot, s: Shot): string[] => { const f = s.result!.firing; return [`It held, but it gave ${(f.impulse / 1e3).toFixed(1)} kN·s at ${degrees(s.tempC)}. That is ${gapOf(lot, s)} less than the ${(lot.order.impulse / 1e3).toFixed(1)} kN·s of the contract.`, 'No two motors are the same: burn rate, charge and throat all scatter a little. The design needs some push to spare above what the contract asks.']; };

// ---- the tube of one motor, standing on its nozzle ----
const BODY = 'M7 22a13 13 0 0 1 26 0v34H7z', NOZZLE = 'M15 56h10v3l5 8H10l5-8z';
const tube = (end: End | null) => svg('svg', { viewBox: '0 0 40 70', 'aria-hidden': 'true' }, svg('path', { class: 'flame', d: 'M12 68c-1 6 5 9 8 17 3-8 9-11 8-17z' }), ...(end === 'burst' ? [svg('path', { class: 'body', d: 'M7 22a13 13 0 0 1 26 0v9l-6-4-5 6-5-6-5 5-5-4z' }), svg('path', { class: 'body', d: 'M7 56V43l5-5 5 6 5-6 5 6 6-4v16z' }), svg('path', { class: 'body', d: NOZZLE }), svg('path', { class: 'mark', d: 'M2 30l-1-5M38 30l1-6M3 40l-3 3M37 41l3 3' })]
  : [svg('path', { class: 'body', d: BODY }), svg('path', { class: 'body', d: NOZZLE }), ...(end === 'good' ? [svg('path', { class: 'mark', d: 'M13.500 36l5 5 8.500-10' })] : end === 'short' ? [svg('path', { class: 'fill', d: 'M9 43h22v11H9z' }), svg('path', { class: 'mark', d: 'M20 23v13M15.500 32l4.500 5 4.500-5' })] : end === 'burned' ? [svg('path', { class: 'mark', d: 'M33 33c-5-1-9 2-9 6s4 7 9 6M36 34c4 1 1 4 4 5-3 1 0 4-4 5' })] : end === 'undelivered' ? [svg('path', { class: 'mark', d: 'M13 29l14 16M27 29L13 45' })] : [])]));

export interface RackHooks { site: string; /** What the gauges of the stand read of a motor, or null if its case burst. */ read(l: Lot, s: Shot): Read | null; calm(): boolean; watch(i: number): void; /** Back to the bench, with the advice, or straight to what it speaks of. */ design(advice: string, to?: Place): void; /** Open what the next step names, or the board. */ next(s: Step | null): void; /** The data sheet of this motor. */ sheet(): void; shown(on: boolean): void; left(): void }
/** What came of a batch. `best`: the total that the player had before, if this order was finished before. `quip`: a last line for a batch that was sent back. */
/** What the player gets to see of the batch as a whole. `shows`: what its firings prove. */
export interface Outcome { score: Score; money: Money; shows: Row[]; share: string | null; /** The one line that decided the medal (lib/game/decided.ts). */ decided?: Decided; /** What the batch of a campaign order would have cost with the player's machines, in a sentence. */ machines?: string; /** What the weekly table says to it, once it has answered. */ league?: Promise<string | null> | null; /** The debrief of an order of the campaign: what decided it (campaign.ts). */ mission?: Node[] | null;
  /** The duels by link that wait for this contract, or the button for a new one (duel.ts). */ duel?: { lines: Node[]; button: Node | null }; best: number | null; quip: string;
  /** What was good about it for the company, and the step after it (next.ts). That needs to know what each lost motor was lost to. */ moments: Moment[]; /** How far the next rank is, when this delivery counted for it (rankAhead). */ rank?: string; next(lost: Loss[]): Step }

export function makeRack(box: HTMLElement, hooks: RackHooks) {
  let lot: Lot | null = null, shots: (Shot | null)[] = [], stories: (Story | null)[] = [], out: Outcome | null = null, job = 0; const cells: HTMLButtonElement[] = [];
  const title = h('h2', { id: 'batch-t', tabIndex: -1 }), count = h('p', { id: 'batch-n', role: 'status' }), rack = h('div', { className: 'rack', role: 'group' }), key = h('ul', { className: 'rack-key' }), unit = h('section', { id: 'unit', 'aria-live': 'polite' }), debrief = h('section', { id: 'debrief' }), shop = h('details', { className: 'about', id: 'shop' });
  box.setAttribute('aria-labelledby', 'batch-t'); box.append(h('div', { className: 'batch-t' }, title, h('button', { type: 'button', className: 'quiet', id: 'b-stand', textContent: 'Back to the stand', onclick: () => leave() })), h('div', { className: 'batch-b' }, h('div', { className: 'floor' }, count, rack, key, shop, unit), debrief));

  // the causes that are still open: the evidence of each lost motor that can be asked about, what has been opened, and what the player said
  let files: (Evidence | null)[] = [], said: ({ said: Blame | null; now: Tally | null } | null)[] = []; const opened = new Set<Blame>(), known = new WeakMap<Lot, Set<number>>(); // known: told on the stand before the batch
  const sealed = (i: number) => !!files[i] && !opened.has(blameOf(stories[i]!.cause)!);
  /** An answer to the motor on the card, or “Show me” (null). The story opens, and with it those of all that went the same way. */
  const answer = (i: number, b: Blame | null) => { const is = blameOf(stories[i]!.cause)!; said[i] = { said: b, now: b ? countCause(lot!.order.code, i + 1, b === is) : null }; opened.add(is); pick(i); again(); if (b) cue(b === is ? 'pass' : 'step'); unit.querySelector<HTMLElement>('.named h4')?.focus({ preventScroll: true }); };
  /** Everything at once, from the report. */
  const tellAll = () => { for (const s of stories) if (s) { const b = blameOf(s.cause); if (b) opened.add(b); } const i = cells.findIndex((c) => c.getAttribute('aria-pressed') === 'true'); pick(Math.max(0, i)); again(); debrief.querySelector<HTMLElement>('.losses .chips button')?.focus({ preventScroll: true }); };
  /** The report once more, with what has been opened. It stays where the reader is. */
  const again = () => { const at = debrief.scrollTop; finish(); debrief.scrollTop = at; };

  const say = (s: Shot) => `Motor ${s.i + 1}: ${ENDS[s.end][0].toLowerCase()}`, sum = (e: End) => shots.filter((s) => s?.end === e).length;
  const light = (i: number, state: End | 'fire' | 'wait') => { const c = cells[i]; c.dataset.end = state; c.replaceChildren(tube(state === 'fire' || state === 'wait' ? null : state), h('span', {}, String(i + 1))); const s = shots[i]; c.setAttribute('aria-label', state === 'fire' || state === 'wait' || !s ? `Motor ${i + 1}: waiting` : say(s)); };
  const tell = () => { const n = shots.filter(Boolean).length, all = shots.length; count.textContent = n < all ? `Fired: ${n} of ${all}` : `${sum('good') === all ? (all === 1 ? 'The one motor is good.' : `All ${all} motors are good.`) : ORDER.filter((e) => sum(e)).map((e) => `${sum(e)} ${ENDS[e][1]}`).join(', ').replace(/^/, all === 1 ? 'Of one motor: ' : `Of ${all} motors: `)}${sum('good') === all ? '' : '.'}`; };
  /** The card of one motor. */
  const pick = (i: number, focus = false) => {
    cells.forEach((c, k) => { c.setAttribute('aria-pressed', String(k === i)); c.tabIndex = k === i ? 0 : -1; }); const s = shots[i]; if (!s || !lot) { unit.replaceChildren(); return; } if (focus) cells[i].focus();
    const f = s.result?.firing, cell = (a: string, b: string, bad = false) => h('div', { className: bad ? 'bad' : '' }, h('dt', {}, a), h('dd', {}, b)), t = s.end === 'undelivered' ? null : (stories[i] ??= explain(lot.design, s.unit, s.result!, lot.basis)), shut = sealed(i), heading = s.end === 'burst' && !shut ? `Burst, ${lower(t!.title)}` : ENDS[s.end][0];
    const step = (by: number, text: string, name: string) => h('button', { type: 'button', textContent: text, 'aria-label': name, disabled: i + by < 0 || i + by >= shots.length, onclick: () => { pick(i + by); unit.querySelector<HTMLElement>(by < 0 ? '.to button:first-child' : '.to button:last-child')?.focus({ preventScroll: true }); } });
    const simple = document.body.dataset.depth === 'simple'; // one name for one thing: in Simple the contract's word (linenames.ts)
    unit.dataset.end = s.end; unit.replaceChildren(h('div', { className: 'head' }, h('h3', {}, `Motor ${i + 1}: ${lower(heading)}`), h('div', { className: 'to' }, step(-1, '‹', 'The motor before'), step(1, '›', 'The next motor'))),
      ...(f ? [h('dl', { className: 'figures' }, cell('Fired at', degrees(s.tempC)), cell(sameName('Peak pressure', simple), `${f.peak.toFixed(1)} MPa`, !!f.burst), cell(sameName('Impulse', simple), `${(f.impulse / 1e3).toFixed(1)} kN·s${s.end === 'short' ? `, ${gapOf(lot, s)} short` : ''}`, f.impulse < lot.order.impulse), cell(f.burst ? 'Burst after' : sameName('Action time', simple), `${(f.burst ? f.burst.t : f.action).toFixed(2)} s`, !!f.burst))] : []),
      ...(f && !f.burst ? [h('p', { className: 'hint', id: 'unit-read' }, gaugeLine(hooks.read(lot, s)))] : []),
      ...(shut ? causeCard(files[i]!, { bb: lot.basis.bb, seed: 1000 * lot.order.seed + i + 1, no: i + 1, say: (b) => answer(i, b) }) : files[i] && said[i] ? verdictOf(files[i]!, said[i]!.said, i, said[i]!.now) : t && !files[i] && files.some(Boolean) && !known.get(lot)?.has(i) ? [h('p', { className: 'hint' }, 'The evidence on this one points two ways, or nowhere. That would be no fair question, so the report tells it.')] : []),
      ...(shut ? [] : s.unit.notes).map((n) => h('p', { className: 'hint' }, `In the shop: ${lower(n)}`)),
      ...(s.end === 'undelivered' ? [h('p', {}, 'None of the cases that were made for this motor passed, so it was never delivered. It counts as lost.'), h('p', { className: 'why' }, 'Either the way of making the case leaves too many flaws, or the proof test asks more of it than it can take.')] : shut ? [] : s.end === 'short' ? shortStory(lot, s).map((p) => h('p', {}, p)) : storyNodes(t!, hooks.site)),
      ...(f ? [h('div', { className: 'row' }, h('button', { type: 'button', id: 'b-watch', textContent: 'Watch this one in 3D', onclick: () => hooks.watch(i) }))] : []));
  };
  rack.addEventListener('keydown', (e) => {
    const i = cells.indexOf(document.activeElement as HTMLButtonElement); if (i < 0) return; const across = Math.max(0, cells.findIndex((c) => c.offsetTop > cells[0].offsetTop)), by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across, Home: -i, End: cells.length - 1 - i }[e.key]; if (by === undefined) return;
    e.preventDefault(); const to = Math.max(0, Math.min(cells.length - 1, i + by)); cells.forEach((c, k) => { c.tabIndex = k === to ? 0 : -1; }); cells[to].focus();
  });

  /** One line of the score: its bar is as long as the line counts, and as full as its points. The mark in the middle is the rival. */
  const bar = (points: number, weight: number, most: number, mark: boolean) => { const track = h('div', { className: `worth${mark ? ' mark' : ''}`, 'aria-hidden': 'true' }), fill = h('i'); fill.style.width = `${points}%`; track.style.width = `${(100 * weight) / most}%`; track.append(fill); return track; };
  const button = (text: string, go: () => void, id: string, main = false) => h('button', { type: 'button', id, className: main ? 'main' : '', textContent: text, onclick: go });
  const finish = () => {
    if (!lot || !out) return; const { score: s, best } = out, who = CUSTOMERS[lot.order.customer as CustomerKey].name, lost = shots.filter((q): q is Shot => !!q && !q.ok), took = s.state === 'accepted', call = 100 * CALL_SHARE, most = Math.max(...s.lines.map((l) => l.weight * (1 - CALL_SHARE)), call);
    // the lost motors, by what broke. The first of each kind tells the decision
    const kinds = new Map<string, Shot[]>(); const some = lost.some((q) => sealed(q.i)), waits = (q: Shot) => some && !!stories[q.i] && (sealed(q.i) || (!files[q.i] && !known.get(lot!)?.has(q.i))), open = lost.filter((q) => !waits(q)), shut = lost.filter(waits); /* a motor that cannot be asked about waits with the others, or its name would tell theirs */ for (const q of open) { const k = q.end === 'short' || q.end === 'undelivered' ? ENDS[q.end][0] : stories[q.i]!.title; kinds.set(k, [...(kinds.get(k) ?? []), q]); }
    const losses = lost.length ? [h('h3', {}, lost.length === 1 ? 'The motor that was lost' : 'The motors that were lost'), h('ul', { className: 'losses' }, ...[...kinds].sort((a, b) => b[1].length - a[1].length).map(([name, all]) => h('li', {}, h('p', {}, h('b', {}, `${all.length > 1 ? `${all.length} × ` : ''}${all.length > 1 ? lower(name) : name}`), ...(stories[all[0].i]?.decision && all[0].end !== 'short' ? [`. ${stories[all[0].i]!.decision}`] : ['.'])), h('div', { className: 'chips' }, ...all.slice(0, 14).map((q) => h('button', { type: 'button', textContent: String(q.i + 1), 'aria-label': `Show motor ${q.i + 1}`, onclick: () => { pick(q.i); unit.scrollIntoView({ block: 'nearest' }); } })), ...(all.length > 14 ? [h('span', {}, `and ${all.length - 14} more`)] : [])))), ...(shut.length ? [h('li', {}, h('p', {}, h('b', {}, shut.length === 1 ? 'One cause is still open' : `The causes of ${shut.length} are still open`), `. Look at the evidence and name ${shut.length === 1 ? 'it, or let the report tell it' : 'them, or let the report tell them'}.`), h('div', { className: 'chips' }, ...shut.slice(0, 14).map((q) => h('button', { type: 'button', textContent: String(q.i + 1), 'aria-label': `Look into motor ${q.i + 1}`, onclick: () => { pick(q.i); unit.scrollIntoView({ block: 'nearest' }); } })), ...(shut.length > 14 ? [h('span', {}, `and ${shut.length - 14} more`)] : []), h('button', { type: 'button', id: 'b-tell-all', textContent: 'Show me', onclick: tellAll })))] : []))] : [];
    // the check that was left out and that would have found the most of them
    const found = new Map<string, { name: string; part: string; n: number }>(); for (const q of lost) { const w = stories[q.i]; for (const f of w?.finders ?? []) if (!f.used) { const part = w!.cause === 'crack' || w!.cause === 'unbond' ? 'charge' : 'case', k = `${part} ${f.name}`, e = found.get(k) ?? { name: f.name, part, n: 0 }; e.n += f.chance; found.set(k, e); } }
    const most_ = [...found.values()].sort((a, b) => b.n - a.n)[0], n = most_ ? Math.round(most_.n) : 0, worst = [...kinds.values()].sort((a, b) => b.length - a.length)[0]?.[0].end;
    const advice = took ? s.advice : worst === 'undelivered' ? 'The proof test broke the cases in the shop. Make the wall thicker, or change how the case is made.' : worst === 'short' ? 'Leave some push to spare above what the contract asks: no two motors are the same.' : n ? `Of the checks that you left out, this one would have found the most: ${lower(most_.name)}, for the ${most_.part}. It finds about ${n} of these ${lost.length}.` : 'Ask for less of the case and of the liner: more wall, or more insulation.';
    const copy = button('Copy the result', async () => { const b = debrief.querySelector<HTMLElement>('#b-share')!; try { await navigator.clipboard.writeText(out!.share!); b.textContent = 'Copied'; } catch { prompt('Copy this result', out!.share!); } setTimeout(() => { b.textContent = 'Copy the result'; }, 2500); }, 'b-share');
    // what the firings of this batch prove, and what they do not: the first look is a number and a sentence, the working is folded
    const showsIn = [h('p', { className: 'hint' }, 'This is what the firings can prove by themselves. It is no judgement on the batch: a few firings always prove less than the design and the inspections make likely.'), h('div', { className: 'checks shows' }, ...out.shows.map((r) => h('details', { className: r.mark === 'ok' ? 'ok' : '' }, h('summary', {}, h('span', {}, r.label), h('span', { className: 'n' }, minus(r.value)), h('small', {}, ...rich(minus(r.say)))), ...r.how.map((w) => h('p', {}, ...rich(minus(w)))), h('p', {}, h('a', { href: `${hooks.site}${r.page}/`, target: '_blank', rel: 'noopener' }, 'Open the topic page'))))), h('p', { className: 'hint' }, 'Worked out from the firings themselves, without the errors of the gauges. All the motors are fired once, so none of them is left to fly. In a real lot a few are fired, and the rest are judged by them.')], shows = document.body.dataset.depth === 'simple' ? [h('details', { className: 'about shows-fold', 'data-k': 'shows' }, h('summary', {}, 'What this batch shows'), ...showsIn)] : [h('h3', {}, 'What this batch shows'), ...showsIn]; // in Simple it waits behind its heading: the report of a first batch was three screens long on a phone
    // one line and one button for the step after this. It stays in sight at the foot of the report until the reader has come to it
    // while a cause is open, what would give it away waits: which check would have found it, the lesson about it, and the notes on an order of the campaign
    const wait = shut.length > 0, tells = (to: Place) => hooks.design(advice, to), counsel = wait && !took ? `Which check would have found ${shut.length > 1 ? 'them' : 'it'}, and what to change, is told with the cause.` : advice;
    const step = out.next((wait ? [] : lost).map((q) => (q.end === 'short' || q.end === 'undelivered' ? q.end : stories[q.i]!.cause))), stay = step.go === 'improve', on = stay ? button(step.button, () => hooks.design(advice), 'b-improve', true) : button(step.button, () => hooks.next(step), 'b-next', true);
    // after the first contract of all: the sample with the cracked charge teaches what an inspection is for, by fire, and nobody was sent to it
    const sample = lot.order.code === CONTRACT.code ? [h('p', { className: 'hint to-sample', 'data-k': 'sample' }, `${SAMPLES.cracked.see}: `, h('button', { type: 'button', className: 'textual', id: 'b-sample', textContent: SAMPLES.cracked.key, onclick: (e: Event) => e.currentTarget!.dispatchEvent(new CustomEvent(ASK_SAMPLE, { detail: 'cracked', bubbles: true })) }), `. ${AT_STAKE}`)] : [];
    const acts = h('div', { className: 'next' }, h('p', { id: 'next-t' }, h('b', {}, 'What next? '), step.text), h('div', { className: 'row acts' }, on, stay ? button('All contracts', () => hooks.next(null), 'b-next') : button('Improve this design', () => hooks.design(advice), 'b-improve'), button('Data sheet', hooks.sheet, 'b-sheet'), ...(out.share ? [copy] : []), ...(out.duel?.button ? [out.duel.button] : [])), ...sample); on.setAttribute('aria-describedby', 'next-t');
    const sign = (m: Moment['mark']) => (m === 'company' ? firm().logo(28) : 'medal' in m ? medal(m.medal, 28) : badge(m.customer, 28)), news = out.moments.length ? [h('ul', { className: 'moments', 'aria-label': 'What it means for the company' }, ...out.moments.map((m) => h('li', {}, sign(m.mark), h('div', {}, h('b', {}, m.head), h('small', {}, m.text)))))] : [];
    const notes = !out.mission ? [] : wait ? [h('p', { className: 'hint' }, 'The notes on this contract speak of the motors that were lost, so they open with the cause.')] : out.mission;
    // the one line that decided it stands right under the medal, with its word: the rest of the story is further down, and a button goes there. While a cause is open it would give that away
    const dec = out.decided, more = () => { const e = (took ? ['#mission-t', '.scores'] : ['.losses', '#mission-t']).map((q) => debrief.querySelector<HTMLElement>(q)).find(Boolean); if (!e) return; e.tabIndex = -1; e.scrollIntoView({ block: 'start' }); e.focus({ preventScroll: true }); };
    const decided = dec && !(wait && dec.more) ? [h('p', { className: 'decided', 'data-k': 'decided' }, h('b', {}, 'What decided it: '), ...termAs(dec.what, dec.word), '. ', ...(dec.mark ? [h('span', { className: dec.mark === 'ok' ? 'ok' : 'bad' }, dec.mark === 'ok' ? '✓ ' : '', dec.say)] : [dec.say]), ...(dec.more && (out.mission || !took) ? [' ', h('button', { type: 'button', className: 'textual', id: 'b-decided', textContent: took ? 'Read how' : 'See them', onclick: more })] : []))] : [];
    // the first contract of all: what went right stands before what decided it. Who did as the strip said has met every line, and should read that first
    const right = took && lot.order.code === CONTRACT.code && best === null ? [h('p', { className: 'went-right', 'data-k': 'right' }, h('b', {}, 'What went right: '), `every line of the contract is met, and ${lost.length ? `${lot.order.qty - lost.length} of the ${lot.order.qty} motors held` : lot.order.qty === 1 ? 'the motor held' : `all ${lot.order.qty} motors held`}.`)] : [];
    const ahead = took ? medalAhead(s.total) : null; // the next medal, in sight under the one that was won
    const strict = took ? strictSays(lot.order, s, lost.length) : null; // at level 4 the medal follows more than the points: what held it back, and what the next one takes
    const goal = strict ? (strict.ahead && !strict.held /* the line below the medal says it then, with the reason */ ? [h('p', { className: 'ahead', 'data-k': 'ahead' }, strict.ahead)] : []) : ahead ? [h('p', { className: 'ahead' }, `${ahead.left} more for ${ahead.name.toLowerCase()}`)] : [], held = strict?.held ? [h('p', { className: 'decided held', 'data-k': 'held' }, strict.held)] : [];
    const table = h('p', { id: 'b-table', role: 'status', hidden: true }); void out.league?.then((text) => { table.textContent = text ?? ''; table.hidden = !text; }); // the weekly table answers when it has worked the motor out
    debrief.className = `sheet ${took ? 'won' : 'returned'}`; debrief.replaceChildren(h('div', { className: 'num' }, h('span', {}, 'Report on the batch'), h('span', {}, `Contract ${lot.order.code}`)), h('div', { className: 'by' }, letterhead(lot.order.customer, 34)),
      ...(took ? [reportScale(s.total, who, s.medal, rivalName(lot.order.code))] : []), took ? h('div', { className: 'prize' }, medal(s.medal, 64), h('div', {}, h('p', { className: 'over' }, `Accepted by ${who}`), h('p', { className: 'total' }, h('b', {}, String(s.total)), ' of 100'), h('p', {}, h('b', {}, nameOf(s.medal!)), best === null ? '' : best < s.total ? `. Your best was ${best}.` : `. Your best stays ${best}.`), ...goal), h('p', { className: 'stamp yes', 'aria-hidden': 'true' }, 'Accepted')) : h('div', { className: 'prize' }, h('div', {}, h('p', { className: 'stamp' }, 'Sent back'), h('p', {}, h('i', {}, out.quip)))),
      ...right, ...held, ...decided, firm().line(lot.order, out.money, s.lines.find((l) => l.key === 'cost')?.yours), // right under the medal: a batch can be taken and still lose money
      ...(out.machines ? [h('p', { className: 'hint own-shop', 'data-k': 'own-shop' }, out.machines)] : []),
      ...news, ...(took && out.rank ? [h('p', { className: 'hint rank-on', 'data-k': 'rank-on' }, out.rank)] : []), ...(out.duel?.lines ?? []), h('p', {}, took ? s.verdict : `${who} did not take this batch. ${s.verdict} A batch that is sent back scores nothing.`),
      ...(took ? [h('table', { className: 'scores' }, h('tr', {}, h('th', {}, h('span', { className: 'sr' }, 'Line')), h('th', {}, ...firm().tag()), h('th', {}, ...term('Rival')), h('th', {}, ...term('Points'))), ...s.lines.flatMap((l) => [h('tr', {}, h('th', { scope: 'row' }, ...term(l.name), h('small', {}, ` ${l.weight}%`)), h('td', { className: l.better ? 'ok' : '' }, l.said.yours.replace(' lost', '').replace('fewer than ', '< ')), h('td', {}, l.said.rivals.replace(' lost', '').replace('fewer than ', '< ')), h('td', { className: 'n' }, l.points.toFixed(0))), h('tr', { className: 'bar-row' }, h('td', { colSpan: 4 }, bar(l.points, l.weight * (1 - CALL_SHARE), most, true), ...(l.note ? [h('small', {}, l.note)] : [])))]), h('tr', {}, h('th', { scope: 'row' }, ...term('Your call'), h('small', {}, ` ${call}% of all`)), h('td', {}), h('td', {}), h('td', { className: 'n' }, s.call.toFixed(0))), h('tr', { className: 'bar-row' }, h('td', { colSpan: 4 }, bar(s.call, call, most, false)))),
        h('p', { className: 'hint' }, 'A bar is as long as its line counts, and as full as its points. The mark is the rival, at 50 points. The four lines share ', `${100 - call}%.`)] : []),
      ...(out.league ? [table] : []), ...(took ? [...(wait ? losses : []), ...notes, h('p', { className: wait && !took ? 'hint' : 'why' }, ...adviceBits(counsel, tells)), acts, ...(wait ? [] : losses)] : [...losses, ...notes, h('p', { className: wait && !took ? 'hint' : 'why' }, ...adviceBits(counsel, tells)), acts]), ...shows);
  };

  const leave = () => { hide(); hooks.left(); }; box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !(e.target as HTMLElement).closest('.q')) leave(); });
  const show = () => { box.hidden = false; box.dataset.done = out ? 'yes' : ''; document.body.dataset.batch = 'yes'; hooks.shown(true); if (phone()) box.scrollIntoView({ block: 'start' }); };
  const hide = () => { if (box.hidden) return; box.hidden = true; document.body.dataset.batch = ''; hooks.shown(false); };
  return {
    get on() { return !box.hidden; }, get done() { return !!out; }, show() { show(); title.focus({ preventScroll: true }); }, hide, pick,
    /** Is the cause of this motor still open? Then the card on the range does not tell it either. */ sealed: (i: number) => !!out && sealed(i), /** The story of this motor was told on the range, so it is no question any more. */ knows(l: Lot, i: number) { known.set(l, (known.get(l) ?? new Set()).add(i)); if (lot === l) files[i] = null; },
    holds: (l: Lot) => lot === l && !!out, /** The motors of the batch that has ended, as they were fired. */ get shots() { return out ? (shots as Shot[]) : null; },
    /** Fire a batch in the rack. `end` gets all the shots, says what they come to, and is called once. */
    run(l: Lot, end: (all: Shot[]) => Outcome) {
      const mine = ++job, n = l.made.units.length, calm = hooks.calm(); lot = l; shots = Array(n).fill(null); stories = Array(n).fill(null); files = Array(n).fill(null); said = Array(n).fill(null); opened.clear(); out = null; cells.length = 0; title.textContent = `The batch for ${CUSTOMERS[l.order.customer as CustomerKey].name}`;
      rack.style.setProperty('--u', `${n <= 8 ? 6 : n <= 16 ? 5.6 : n <= 36 ? 4.8 : n <= 72 ? 3.8 : 3}rem`); rack.setAttribute('aria-label', n === 1 ? 'One motor.' : `${n} motors. The arrow keys move from one to the next.`); rack.classList.toggle('dense', n > 72);
      for (let i = 0; i < n; i++) { const c = h('button', { type: 'button', className: 'cell', tabIndex: i ? -1 : 0, onclick: () => pick(i) }); cells.push(c); } rack.replaceChildren(...cells); cells.forEach((_, i) => light(i, 'wait')); unit.replaceChildren(); key.replaceChildren(); debrief.className = ''; debrief.replaceChildren(h('h3', {}, 'From the shop'), ...l.made.reports.map((r) => h('p', {}, r)), h('p', { className: 'hint' }, `Now each motor is fired once, at its own temperature between ${degrees(l.order.tCold)} and ${degrees(l.order.tHot)}. The first one keeps the temperature of the first firing.`)); shop.replaceChildren(); shop.hidden = true; show(); tell(); title.focus({ preventScroll: true });
      // each flame burns for a moment before the result shows. A tube starts every `gap` ms, so that the whole rack takes one to four seconds
      const gap = Math.max(1300, Math.min(4200, 190 * n)) / n, burn = Math.max(260, gap); let started = 0; const t0 = performance.now(), due: { i: number; t: number }[] = [];
      const over = () => { const all = shots as Shot[]; tell(); out = end(all); key.replaceChildren(...ORDER.filter((e) => sum(e)).map((e) => { const li = h('li', {}); li.dataset.end = e; li.append(tube(e), h('span', {}, ENDS[e][0])); return li; })); shop.hidden = false; shop.replaceChildren(h('summary', {}, 'What the shop reported'), ...l.made.reports.map((r) => h('p', {}, r))); const first = all.find((s) => !s.ok) ?? all[0]; pick(first.i); finish(); box.dataset.done = 'yes'; const won = out.score.state === 'accepted'; cue(won ? 'accepted' : 'returned', { wait: 0.05 }); if (won && out.score.medal) cue('medal', { wait: 0.6 }); { const net = out.money ? netOf(out.money) : 0; if (net) cue(net > 0 ? 'money-in' : 'money-out', { wait: 1.1 }); if (out.decided?.mark === 'ok') cue('answered', { wait: 1.5 }); if (out.moments.some((m) => m.key === 'rank' || m.key === 'size')) cue('rank-up', { wait: 1.9 }); } /* after the stamp and the medal: the money, the decision of a campaign contract, and a rank or a size gained. They have names, and voices when the sound engineer has made them */ if (phone() && !box.hidden) box.scrollIntoView({ block: 'start' }); };
      const settle = (i: number) => { const s = fireOne(l, i); shots[i] = s; if (s.end === 'burst' || s.end === 'burned') { stories[i] = explain(l.design, s.unit, s.result!, l.basis); if (!known.get(l)?.has(i)) files[i] = askable(l, s, stories[i]!); } light(i, s.end); if (!calm) cue(s.end, { pan: n > 1 ? (1.2 * i) / (n - 1) - 0.6 : 0, many: n }); };
      const step = () => {
        if (mine !== job) return; const now = performance.now(), until = now + 14;
        if (calm) { while (started < n && performance.now() < until) settle(started++); tell(); if (started < n) return void setTimeout(step); return over(); }
        while (started < n && now - t0 >= started * gap) { if (l.made.units[started].delivered) light(started, 'fire'); due.push({ i: started, t: now + burn }); started++; }
        while (due.length && due[0].t <= now && performance.now() < until) settle(due.shift()!.i); tell(); if (started < n || due.length) requestAnimationFrame(step); else setTimeout(() => { if (mine === job) over(); }, 450);
      };
      if (calm) setTimeout(step); else requestAnimationFrame(step);
    },
    /** Nothing of a batch is left: another order has come. */
    clear() { job++; lot = null; out = null; hide(); },
  };
}
