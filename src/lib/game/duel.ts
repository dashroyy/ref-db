// A duel by link: two players build a motor for one contract, and neither sees that of the other before a customer has taken a batch of their own. There is no server: all of it is in the links. Pure.
//
//   Letters   letterText(letter): the end of a link, from the #. readLetter(hash): the letter in it, or what is wrong with it. sayTrouble(q): that in words
//   Judging   judging(order, motor): a generator that works out one motor from nothing, in small steps. The numbers of the other player are never in a link, and nothing that a link says about them is believed
//             versus(order, a, b): the four lines side by side: who has the better of each, by how much, and what that is worth. sayWhy, sayLuck: the same in sentences
//   Keeping   readDuels, arrived, asked, opened, sentOn: the duels of this browser. replyOf(duel): the letter that goes back
//
// `a` is the player who asks and `b` the one who answers. One challenge can go to a whole office: each answer has a number of its own (`j`), and is a duel of its own.
// The points are those of the weekly table: the four lines against the rival, with the standard shop and without the call, which nobody but the player's own browser saw.

import { bidOf, burnBackOf, deliver, idOf, readDesign, review, type Order, type Shot, quickOne } from './contract.ts';
import { tidyCode, versionOf } from './desk.ts';
import { listed, motorFor, worth } from './league.ts';
import { oneIn } from './making.ts';
import { readMark, type Mark } from './mark.ts';
import { fire, type Firing, type MotorDesign } from './motor.ts';
import { cleanName } from './naming.ts';
import { GENERATOR, readCode, versionNow } from './orders.ts';
import { pack, unpack } from './pack.ts';
import { tally, type Ended, type LineKey, type Score, type ScoreLine } from './score.ts';
import { apart, tens, tenths, wholes } from './shown.ts';

// ---- the letters ----

/** One of the two players, as they have made their company. `name`: '' if it has none. `d`: the motor, or null as long as there is none. */
export interface Party { name: string; mark: Mark; d: MotorDesign | null }
/** What a link holds. `v`: the version of the orders (GENERATOR), because another version draws another contract under the same code. */
export interface Letter { id: string; j: string; code: string; v: number; a: Party; b: Party | null }
const sorted = (v: unknown) => JSON.stringify(v, (_, q) => (q && typeof q === 'object' && !Array.isArray(q) ? Object.fromEntries(Object.entries(q).sort(([a], [b]) => (a < b ? -1 : 1))) : q));
/** The first sign of a letter. It says how the rest is packed, so change it with PRIMER or pack.ts, and the links from before are told apart instead of misread. */
const FORM = '1';
/** Letters as they look, for pack.ts: both sides know these words before they start. Frozen with FORM. */
const PRIMER = [
  '{"a":{"d":{"bolts":{"cls":"10.9","n":24,"size":8},"caseMat":"d6ac","caseOd":200,"caseRho":7850,"closureMat":"al","coneDeg":15,"coneMat":"cphen","dome":0.5,"endInsulation":7.4,"ends":0,"exitD":114.6,"grainLength":870,"insert":"graphite","insul":"epdm","insulation":5.2,"joint":"thread","jointEff":0.9,"make":{"charge":"xray","look":"both","proof":0,"route":"weld"},"port":{"halfWidth":5.5,"kind":"slots","n":6,"tipD":118},"propellant":"a","segments":1,"throatD":39.8,"uts":1520,"wall":1.25},"m":{"hue":205,"shape":"plate","text":"RM"},"n":"Rocket Works"},"b":{"d":{"bolts":{"cls":"12.9","n":20,"size":6},"caseMat":"maraging","caseOd":160,"caseRho":8000,"closureMat":"ti","coneDeg":15,"coneMat":"sphen","dome":0.7,"endInsulation":6.5,"ends":2,"exitD":127.3,"grainLength":915,"hotInsulation":7.1,"insert":"tungsten","insul":"nbr","insulation":2.8,"joint":"flange","jointEff":1,"make":{"charge":"both","look":"ut","proof":1.1,"route":"flow"},"port":{"fillet":2,"kind":"star","open":0.2,"points":7,"tipD":96,"valleyD":53},"propellant":"d","segments":2,"throatD":43.7,"uts":1900,"wall":0.95},"m":{"art":"comet","caps":true,"face":"serif","fill":"full","hue":28,"shape":"shield","text":"SM","two":220,"wear":"worn"},"n":"Motor Company"},"c":"2-0k3f9","i":"k39x7q","j":"p2m8vd","v":4}',
  '{"a":{"d":{"bolts":{"cls":"8.8","n":16,"size":10},"caseMat":"al2219","caseOd":240,"caseRho":2840,"closureMat":"steel","coneDeg":15,"coneMat":"gphen","contour":0.8,"dome":1,"draft":2,"endInsulation":9.6,"ends":1,"exitD":148.2,"grainLength":1060,"grooves":{"d":131,"n":2,"width":12},"insert":"cc","insul":"cork","insulation":6.4,"joint":"pins","jointEff":0.8,"make":{"charge":"none","look":"pt","proof":1.25,"route":"bar"},"mount":{"gap":1.5,"kind":"loose","sleeve":2},"nozzles":4,"paint":"white","pins":{"n":18,"size":10},"port":{"d":82,"kind":"circular"},"propellant":"b","rear":{"port":{"halfWidth":6,"kind":"slots","n":4,"tipD":124},"share":0.3},"sealMat":"fkm","segments":3,"throatD":51.6,"uts":440,"wall":3.6},"m":{"hue":150,"shape":"gear","text":"BR"},"n":""},"c":"c-3","i":"0h4wza","v":4}',
  '{"a":{"d":{"bolts":{"cls":"10.9","n":12,"size":5},"caseMat":"glass","caseOd":130,"caseRho":1950,"closureMat":"al","coneDeg":15,"coneMat":"cphen","dome":0.5,"endInsulation":5.8,"ends":2,"exitD":88.5,"grainLength":645,"insert":"graphite","insul":"epdm","insulation":3.5,"joint":"thread","jointEff":0.75,"make":{"charge":"bore","look":"none","proof":1.05,"route":"wound"},"name":"Mk 2","port":{"arms":5,"curve":true,"kind":"drawn","pts":[[0,64.2],[0.306,51.7],[0.653,38.4],[1,24.9]],"round":1.5},"profile":{"curve":true,"deg":45,"in":1.5,"len":0.8,"out":0.4,"pts":[[0.3,0.4128],[0.65,0.7356]]},"propellant":"c","segments":1,"submerged":0.15,"throatD":27.4,"tubeA":2.5,"tubeL":0.8,"uts":900,"wall":2.15},"m":{"hue":0,"shape":"disc","text":"KT"},"n":"Propulsion"},"c":"3-","i":"q"}',
].map((s) => `${s}\0`).join('');
/** A sum over the signs of a text, seven signs long (FNV-1a). It tells a slip of the pen or of a mail program, not a forger: whoever wants to can write a new letter. That is why the motor in it is worked out again. */
const sum = (s: string) => { let n = 0x811c9dc5; for (let i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 0x01000193) >>> 0; return n.toString(36).padStart(7, '0'); };
const toParty = (p: Party) => ({ n: p.name, m: p.mark, ...(p.d ? { d: p.d } : {}) });
/** Anything as the end of a link: the form, the length in three signs, the packed text, and the sum. Only letters and digits. */
export const wrapped = (v: object): string => { const body = pack(sorted(v), PRIMER), head = `${FORM}${(body.length + 11).toString(36).padStart(3, '0')}${body}`; return `#duel=${head}${sum(head)}`; };
/** A letter as the end of a link: about 200 signs with one motor, and 300 with two. */
export const letterText = (l: Letter): string => wrapped({ i: l.id, ...(l.j ? { j: l.j } : {}), c: l.code, v: l.v, a: toParty(l.a), ...(l.b ? { b: toParty(l.b) } : {}) });
/** `none`: no link to a duel. `cut`: only `got` of its `of` signs came. `changed`: it is not what was sent. `newer`: a newer page has made it. `old`: its contract is drawn otherwise today. */
export type Read = { is: 'none' } | { is: 'cut'; got: number; of: number } | { is: 'changed' } | { is: 'newer' } | { is: 'old'; letter: Letter } | { is: 'ok'; letter: Letter };
const ID = /^[0-9a-z]{4,12}$/;
/** No letter that this page writes is nearly as long. */
export const MOST_SIGNS = 6000;
export function readLetter(hash: string): Read {
  const m = /^#duel(?:=([0-9A-Za-z]*))?/i.exec(hash); if (!m) return { is: 'none' }; const all = m[1] ?? '', of = parseInt(all.slice(1, 4), 36); if (all && all[0] !== FORM) return { is: /[2-9]/.test(all[0]) ? 'newer' : 'changed' };
  if (all.length < 4 || all.length < of) return { is: 'cut', got: all.length, of: all.length < 4 ? 0 : of }; const s = all.slice(0, of); /* what a chat has glued to its end does not count */ if (of < 12 || of > MOST_SIGNS || sum(s.slice(0, -7)) !== s.slice(-7)) return { is: 'changed' };
  let o: Record<string, unknown>; try { o = JSON.parse(unpack(s.slice(4, -7), PRIMER) ?? ''); } catch { return { is: 'changed' }; } if (!o || typeof o !== 'object') return { is: 'changed' };
  const v = versionOf(o), code = tidyCode(o.c), sign = (q: unknown) => (typeof q === 'string' ? q : ''), id = sign(o.i), j = o.j === undefined ? '' : sign(o.j) || '?', party = (q: unknown) => readParty(q, true); if (v > GENERATOR) return { is: 'newer' }; if (!code || !ID.test(id) || (j && !ID.test(j))) return { is: 'changed' };
  const a = party(o.a), b = o.b === undefined ? null : party(o.b); if (a === 'unknown' || b === 'unknown') return { is: 'newer' }; if (!a || (o.b !== undefined && (!b || !b.d || !j))) return { is: 'changed' };
  const letter: Letter = { id, j, code, v, a, b }; return { is: stands(letter) ? 'ok' : 'old', letter };
}
/** Is the contract of a letter still the same one? Those of the campaign and the demonstration are written by hand, so no version changes them. */
export const stands = (l: Pick<Letter, 'code' | 'v'>) => l.v === versionNow(l.code) || readCode(l.code)?.level === 0;
/** A player out of anything. The name goes through the filter of all names, the logo through that of all logos, and every size of the motor is held in its range. 'unknown': a motor with a material that this page does not have. */
function readParty(v: unknown, strict = false): Party | null | 'unknown' {
  if (!v || typeof v !== 'object') return null; const q = v as Record<string, unknown>, raw = q.d, d = raw === undefined || raw === null ? null : readDesign(raw); if (raw && !d) return null; if (strict && d && !listed(raw)) return 'unknown'; return { name: cleanName(q.n), mark: readMark(q.m), d };
}
/** What is wrong with a link, for the player. */
export function sayTrouble(q: Exclude<Read, { is: 'none' } | { is: 'ok' }>): { head: string; text: string } {
  if (q.is === 'cut') return { head: 'The link was cut short.', text: `${q.of ? `Only ${q.got} of its ${q.of} characters arrived` : 'Hardly anything of it arrived'}. Some mail programs break a long line, and the rest is lost. Copy the whole link, or ask for it again.` };
  if (q.is === 'changed') return { head: 'The link was changed on the way.', text: 'Its check sum does not belong to what is in it, so nothing of it is used. Copy it once more, or ask for it again.' };
  if (q.is === 'newer') return { head: 'The link comes from a newer version of the game.', text: 'This page cannot read it yet. Load the page again, and then open the link once more.' };
  return { head: 'This duel was meant for an earlier version of the contracts.', text: `Since then the contracts have been drawn up again, and ${q.letter.code} is another contract now. Two motors for two contracts cannot be compared, so this duel has to rest. A new challenge is sent in a moment.` };
}
/** What stands beside a link in a chat. */
export const message = (l: Letter, title: string, link: string) => `${l.b ? `${l.b.name || 'We'} ${l.b.name ? 'has' : 'have'} answered the duel over ${title} (${l.code}).` : `${l.a.name ? `${l.a.name} asks` : 'I ask'} you to a duel: ${title} (${l.code}). The same contract for both, and the better motor wins. It is a free game in the browser: Rocket Engineer Simulator.`}\n${link}`;

// ---- the judging ----

/** One motor as this page works it out. `points`: 0 to 100 with one decimal, 0 if no customer would take the batch. `firing`: as drawn, at 20 °C. */
export interface Judged { d: MotorDesign; state: Score['state']; missed: string[]; lines: ScoreLine[]; points: number; ended: Ended; firing: Firing; ends: Shot['end'][] }
/** Checks, plans, makes and fires a motor for an order, a few milliseconds at a time. It yields how much of the work is done. The seed of the batch is that of the order, so both players have the same luck. */
export function* judging(o: Order, d: MotorDesign): Generator<number, Judged> {
  const bb = burnBackOf(d); yield 0.05; const r = review(d, bb, o), firing = fire(d, { tempC: 20, holds: true }, bb); yield 0.1; const bid = bidOf(d, o, bb), ends: Shot['end'][] = []; yield 0.3; let ended: Ended = { lost: 0, qty: o.qty };
  if (r.pass) { const lot = deliver(d, o, bb), n = lot.made.units.length; yield 0.35; for (let i = 0; i < n; i++) { ends.push(quickOne(lot, i).end); yield 0.35 + (0.65 * (i + 1)) / n; } ended = { lost: ends.filter((e) => e !== 'good').length, qty: n }; }
  const s = tally(o, { pass: r.pass, bid, call: 0, ...(r.pass ? { ended } : {}) }, d); return { d, state: s.state, missed: r.checks.filter((c) => !c.pass).map((c) => c.label), lines: s.lines, points: s.state === 'accepted' ? worth(s.lines) : 0, ended, firing, ends };
}
export const judged = (o: Order, d: MotorDesign): Judged => { const g = judging(o, d); for (;;) { const s = g.next(); if (s.done) return s.value; } };
/** Can the motor of a link stand for its contract? 'other': it is none that the contract allows. 'misses': it does not meet its lines. Either way nobody has delivered it like this. About 60 ms. */
export type Fit = 'ok' | 'other' | 'misses';
export const fits = (o: Order, d: MotorDesign): Fit => (!motorFor(o, d) ? 'other' : review(d, burnBackOf(d), o).pass ? 'ok' : 'misses');

export type Side = 'a' | 'b';
/** One line for both. `said`: the two values. `won`: who has the better one, or '' if they are as good. `by`: how much better, in words. `points`: 0 to 100 for each. `gain`: what the line gives `a` more than `b` in the end, in points of the total. */
export interface Row { key: LineKey; name: string; weight: number; said: Record<Side, string>; won: Side | ''; by: string; points: Record<Side, number>; gain: number }
/** `lead`: the points of `a` less those of `b`, as they stand on the page. The gains of the rows add up to it. */
export interface Versus { rows: Row[]; points: Record<Side, number>; lead: number; won: Side | '' }
const shortly = (l: ScoreLine) => l.said.yours.replace(' lost', '').replace('fewer than ', '< '), one = (v: number, what: string) => `${v} ${what}${v === 1 ? '' : 's'}`;
/** Two values that look the same in print, and still differ in the points. */
const HAIR: Record<LineKey, string> = { mass: 'less than 0.1 kg lighter', cost: 'less than £10 cheaper', days: 'less than a day sooner', reliability: 'fewer lost, by less than 1 in 1,000' };
/** How much better the smaller value of a line is. Both as they are printed, or a player who takes one from the other finds the page wrong. `gain`: what the line gives `a` in the end. */
function better(key: LineKey, a: number, b: number, gain: number): { won: Side | ''; by: string } {
  const by = key === 'mass' ? apart(b, a, tenths) : key === 'cost' ? apart(b, a, tens) : key === 'days' ? apart(b, a, wholes) : apart(1000 * b, 1000 * a, wholes), won: Side | '' = by > 0 ? 'a' : by < 0 ? 'b' : '', n = Math.abs(by); if (!by && gain) return { won: gain > 0 ? 'a' : 'b', by: HAIR[key] };
  return { won, by: !won ? 'the same' : key === 'mass' ? `${n.toFixed(1)} kg lighter` : key === 'cost' ? `£${n.toLocaleString('en-GB')} cheaper` : key === 'days' ? `${one(n, 'day')} sooner` : `${n} fewer lost in 1,000` };
}
/** Where one side has lost more motors of the batch than the other, the points say who has the better of the line, and if both have the same (as none at all), whoever lost fewer. `more`: how many more `a` lost, never 0. */
const byChance = (a: ScoreLine, b: ScoreLine, more: number): { won: Side; by: string } => { const won: Side = a.points > b.points ? 'a' : a.points < b.points ? 'b' : more < 0 ? 'a' : 'b'; return { won, by: (won === 'a') === more < 0 ? `${one(Math.abs(more), 'motor')} fewer lost` : 'fewer lost on paper' }; };
/** Rounds to a tenth so that the parts still add up to the whole. */
export function shared(parts: number[], whole: number): number[] {
  const out = parts.map((v) => Math.round(10 * v)); let left = Math.round(10 * whole) - out.reduce((a, b) => a + b, 0); while (left) { const s = Math.sign(left), i = parts.map((v, k) => (v ? s * (10 * v - out[k]) : -9)).reduce((best, v, k, all) => (v > all[best] ? k : best), 0); out[i] += s; left -= s; } return out.map((v) => v / 10 + 0);
}
export function versus(a: Judged, b: Judged): Versus {
  const lead = tenths(a.points - b.points), counts = a.state === 'accepted' && b.state === 'accepted', gains = counts ? shared(a.lines.map((l, i) => (l.weight * (l.points - b.lines[i].points)) / 100), lead) : a.lines.map(() => 0);
  const rows = a.lines.map((l, i): Row => { const m = b.lines[i]; return { key: l.key, name: l.name, weight: l.weight, said: { a: shortly(l), b: shortly(m) }, ...(counts && l.key === 'reliability' && a.ended.lost !== b.ended.lost ? byChance(l, m, a.ended.lost - b.ended.lost) : better(l.key, l.yours, m.yours, gains[i])), points: { a: l.points, b: m.points }, gain: gains[i] }; });
  return { rows, points: { a: a.points, b: b.points }, lead, won: lead > 0 ? 'a' : lead < 0 ? 'b' : '' };
}
const LINE: Record<LineKey, string> = { mass: 'mass', cost: 'cost', days: 'date', reliability: 'reliability' }, tenth = (v: number) => Math.abs(v).toFixed(1);
/** Where the duel was won, and what went the other way. */
export function sayWhy(v: Versus): string {
  const for_ = (s: Side) => v.rows.filter((r) => (s === 'a' ? r.gain > 0 : r.gain < 0)).sort((p, q) => Math.abs(q.gain) - Math.abs(p.gain)), say = (r: Row) => `${r.by}, worth ${tenth(r.gain)} points`;
  if (!v.won) return v.rows.some((r) => r.gain) ? 'What one side gains on a line it gives back on the others.' : 'No line makes a difference.'; const [top] = for_(v.won), back = for_(v.won === 'a' ? 'b' : 'a').find((r) => Math.abs(r.gain) >= 0.5); /* less is not worth a sentence */ if (!top) return '';
  return `The ${LINE[top.key]} decides it: ${say(top)}.${back ? ` The ${LINE[back.key]} goes the other way: ${say(back)}.` : ''}`;
}
/** What chance had to do with it. `names`: of `a` and `b`, as the subject of a sentence; `you`: which of them is the reader. */
export function sayLuck(o: Pick<Order, 'qty'>, a: Judged, b: Judged, names: Record<Side, string>, you: Side | ''): string {
  const lost = ([['a', a], ['b', b]] as const).filter(([, q]) => q.ended.lost), cut = (q: Judged) => q.lines.find((l) => l.key === 'reliability')!.note.match(/(\d+)%/)?.[1] ?? '0';
  return `Both batches were made and fired with the same luck, because the seed of the ${o.qty.toLocaleString('en-GB')} motors belongs to the contract. So chance is not the difference, only what each design makes of it. ${lost.length ? `${lost.map(([s, q]) => `${names[s]} lost ${q.ended.lost} of ${q.ended.qty.toLocaleString('en-GB')}, and that took ${cut(q)}% of ${s === you ? 'your' : 'its'} points for motors lost`).join('. ')}. A motor that is lost counts as in the contract, also when it was bad luck.` : 'No motor was lost on either side.'}`;
}
/** Why a motor of the duel has no points, or ''. */
export const sayOut = (q: Judged) => (q.state === 'accepted' ? '' : q.state === 'misses' ? `misses ${q.missed.length === 1 ? 'a line' : `${q.missed.length} lines`} of the contract as this page works it out (${q.missed.join(', ').toLowerCase()})` : `lost ${q.ended.lost} of ${q.ended.qty.toLocaleString('en-GB')} motors, so the customer would send the batch back`);
export const sayPaper = (q: Judged) => oneIn(q.lines.find((l) => l.key === 'reliability')!.yours);

// ---- the duels of this browser ----

export const DUELS_KEY = 'refdb-motor-duels', MOST_DUELS = 40;
/** `role`: is the player `a`, who asked, or `b`, who answers? 'r' only reads: an answer came to a browser that knows nothing of the challenge. `me`, `them`: the two sides. `them` is null for a challenge that is still out; its answers stand in entries of their own, with the same `id`.
 * `open`: both motors may be seen, and from then on that of the player is fixed. `owe`: the other side has not got the player's motor yet. `points`: the player's and the other's, once they have been worked out. `title`: of the contract, '' until it has been drawn up.
 * `gone`: the player has taken it off the list. It is kept as long as it holds a fixed motor of theirs, so that the same link cannot be answered again with a better one. */
export interface Duel { id: string; j: string; code: string; title: string; v: number; role: Side | 'r'; me: Party; them: Party | null; open: boolean; owe: boolean; when: string; points?: [number, number]; gone?: true }
const isWhen = (v: unknown): v is string => typeof v === 'string' && Number.isFinite(Date.parse(v)), mine = (p: Party) => ({ n: p.name, m: p.mark, ...(p.d ? { d: p.d } : {}) });
/** The list as text. */
export const duelsText = (all: readonly Duel[]) => JSON.stringify(all.map(({ me, them, ...q }) => ({ ...q, me: mine(me), them: them && mine(them) })));
/** The duels out of the store, the newest first. Whatever is broken is left out. */
export function readDuels(text: string | null): Duel[] {
  let all: unknown; try { all = JSON.parse(text ?? '[]'); } catch { return []; } if (!Array.isArray(all)) return [];
  return all.slice(0, 200).flatMap((v: unknown): Duel[] => {
    const q = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, code = tidyCode(q.code), me = readParty(q.me), them = q.them === null ? null : readParty(q.them), p = q.points; if (!code || !ID.test(String(q.id)) || (q.j !== '' && !ID.test(String(q.j))) || !['a', 'b', 'r'].includes(q.role as string) || !me || me === 'unknown' || them === 'unknown' || (!them && (q.them !== null || q.role !== 'a')) || !isWhen(q.when)) return [];
    const open = q.open === true && !!me.d && !!them?.d; return [{ id: String(q.id), j: String(q.j), code, title: typeof q.title === 'string' ? cleanName(q.title, 60) : '', v: versionOf(q), role: q.role as Duel['role'], me, them, open, owe: q.owe === true, when: new Date(q.when).toISOString(), ...(open && Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= 0 && n <= 100) ? { points: [p[0], p[1]] as [number, number] } : {}), ...(q.gone === true && me.d ? { gone: true as const } : {}) }];
  }).filter(kept());
}
/** Both the list and what was taken off it end somewhere. */
const kept = () => { const n = [0, 0]; return (q: Duel) => ++n[+!!q.gone] <= MOST_DUELS; };
export const onList = (all: readonly Duel[]) => all.filter((q) => !q.gone);
export const sameDuel = (a: Pick<Duel, 'id' | 'j'>, b: Pick<Duel, 'id' | 'j'>) => a.id === b.id && a.j === b.j;
const put = (all: readonly Duel[], { gone: _, ...q }: Duel): Duel[] => { const i = all.findIndex((p) => sameDuel(p, q)); return i < 0 ? [q, ...all].filter(kept()) : all.map((p, k) => (k === i ? q : p)); };
/** A new challenge is on its way. */
export const asked = (all: readonly Duel[], l: Letter, when: string, title = ''): Duel[] => put(all, { id: l.id, j: '', code: l.code, title, v: l.v, role: 'a', me: l.a, them: null, open: false, owe: false, when });
/** What became of a letter. `at`: its duel. `own`: the player has opened a link of their own, which is meant for the other one. `odd`: the letter gives another motor as that of the player than the one that was sent, so that one counts. `of`: it is the answer of this other player to a challenge that the player has not answered yet, and both motors are in it, so it stays closed. `at` is then the player's own duel. */
export interface Arrival { all: Duel[]; at: Duel; own: boolean; odd: boolean; of?: Party }
/** A letter comes in. `j`: the number for a new answer. `me`: the player as their company stands today. */
export function arrived(all: readonly Duel[], l: Letter, j: string, me: Omit<Party, 'd'>, when: string): Arrival {
  const out = (at: Duel, own = false, odd = false): Arrival => ({ all: put(all, at), at, own, odd }), base = { id: l.id, code: l.code, title: all.find((q) => q.code === l.code && q.title)?.title ?? '', v: l.v, open: false, when };
  if (!l.b) { // a challenge
    const sent = all.find((q) => q.id === l.id && q.role === 'a' && !q.j); if (sent) return out(sent, true); const had = all.find((q) => q.id === l.id && q.role === 'b');
    if (had) return out(had.them?.d ? had : { ...had, them: l.a }); return out({ ...base, j, role: 'b', me: { ...me, d: null }, them: l.a, owe: true });
  }
  const had = all.find((q) => sameDuel(q, l)), sent = all.find((q) => q.id === l.id && q.role === 'a' && !q.j);
  if (had?.role === 'b') return had.them?.d || !l.a.d ? out(had, true) : out({ ...had, them: l.a }); // the last letter of a duel that began without the motor of the one who asked
  if (had) return out(had, false, !!l.a.d && !!had.me.d && idOf(l.a.d) !== idOf(had.me.d));
  if (sent) return out({ ...base, j: l.j, role: 'a', me: sent.me, them: l.b, owe: !l.a.d }, false, !!l.a.d && !!sent.me.d && idOf(l.a.d) !== idOf(sent.me.d));
  const mine = all.find((q) => q.id === l.id && q.role === 'b' && !q.me.d); if (mine && l.a.d) return { ...out(mine), of: l.b };
  return out({ ...base, j: l.j, role: 'r', me: l.a, them: l.b, owe: !l.a.d });
}
/** Both motors are seen now. From here on the player's own one is fixed, also in the other answers to the same challenge. */
export function opened(all: readonly Duel[], q: Duel, d: MotorDesign, me: Omit<Party, 'd'> = q.me): Duel[] { const fix = (p: Duel): Duel => ({ ...p, me: { ...me, d } }); return all.map((p) => (sameDuel(p, q) ? { ...fix(p), open: true } : p.id === q.id && p.role === q.role && !p.me.d ? fix(p) : p)); }
export const scored = (all: readonly Duel[], q: Duel, points: [number, number]): Duel[] => all.map((p) => (sameDuel(p, q) ? { ...p, points } : p));
/** The contract has been drawn up, so its title is known. */
export const titled = (all: readonly Duel[], code: string, title: string): Duel[] => all.map((p) => (p.code === code && p.title !== title ? { ...p, title } : p));
/** The letter of the player has been copied. A motor that goes out is fixed, whether or not the other one has been seen. */
export const sentOn = (all: readonly Duel[], q: Duel): Duel[] => all.map((p) => (sameDuel(p, q) ? { ...p, me: q.me, owe: false } : p));
/** The letter that the player sends: the challenge, or the answer with both motors, so that the other page knows them even in another browser. */
export const replyOf = (q: Duel): Letter => { const [a, b] = q.role === 'b' ? [q.them!, q.me] : [q.me, q.them]; return { id: q.id, j: q.j, code: q.code, v: q.v, a, b }; };
/** How a duel stands, in one line for the list. `n`: the answers that have come to a challenge. */
export const sayState = (q: Duel, n = 0): string => (!stands(q) ? 'From an earlier version of the contracts' : !q.them ? (n ? `${n} ${n === 1 ? 'answer has' : 'answers have'} come` : 'Sent. No answer yet') : q.role === 'r' ? (q.points && q.open ? `${tenth(q.points[0])} to ${tenth(q.points[1])}` : 'A duel of two others') : q.points && q.open ? (q.points[0] === q.points[1] ? `Level, ${tenth(q.points[0])} each` : `${q.points[0] > q.points[1] ? 'Won' : 'Lost'}, ${tenth(q.points[0])} to ${tenth(q.points[1])}`) : q.open ? 'Open' : q.them.d ? 'Their motor is here, and still closed' : 'Waiting for your motor');
/** The challenge that went out for this contract with this motor, or without one: the same link serves for the next colleague. */
export const sentBefore = (all: readonly Duel[], code: string, d: MotorDesign | null) => all.find((q) => q.role === 'a' && !q.j && !q.gone && q.code === code && stands(q) && q.v === versionNow(code) && (d ? !!q.me.d && idOf(q.me.d) === idOf(d) : !q.me.d));
export const without = (all: readonly Duel[], q: Duel): Duel[] => all.flatMap((p) => (!sameDuel(p, q) ? [p] : p.me.d ? [{ ...p, gone: true as const }] : []));
/** The duels that a delivery for this contract could open now. */
export const waitingFor = (all: readonly Duel[], code: string) => all.filter((q) => !q.gone && q.code === code && stands(q) && !q.open && !!q.them && q.role !== 'r');
/** A number for a duel or an answer: seven signs. `dice`: 0 to 1. */
export const newId = (dice: () => number = Math.random) => Array.from({ length: 7 }, () => Math.floor(36 * dice()).toString(36)).join('');
