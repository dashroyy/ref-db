// The achievements: a record of what a player has done, and a reason to try a part of the game that they have not seen. They give no points and no money. Pure: no page and no store.
//
//   AWARDS, awardsOf(eggs)   the list: a name, how it is earned in one plain sentence, its group, its patch (awardpatch.ts) and a rule over what the browser keeps anyway
//   stateOf(get)             all that the rules read, out of the stores of the browser. It takes anything and never throws
//   readHeld, grant(...)     what is held, and what a new look at the stores adds to it. The first look of all counts earlier work quietly
//   deedsOf, sightsOf        what a delivery and a firing are worth telling: the counts for `tally` of src/game/found.ts, for what no store keeps. COUNTS: every count that a rule reads
//   notesOf(look)            the notices of a look: ONE for all earlier work, and from then on one for each new achievement
//   hotNow, mayShow          how many notices may come up now: none while a count or a firing has the picture, and never more than two
//   noteSpot                 where they stand: never on the medal of a report, and not on the buttons of a small window
//   noPlace                  whether what the player has just opened leaves no place for them: then they wait
//
// A rule reads a store that is there already wherever one is. Only what nothing records (a firing watched, the infrared view, a film of the plan) is counted, by found.ts.
// The hidden ones come from EGGS (eggs.ts): one for each, with the egg's own name and sentence, and one for all of them. Two more are hidden because they would give away the 3D-print files.
// A hidden one shows as "?", with no name and no sentence, until it is earned.
// None rewards doing the same thing many times, and none needs a look at the clock. What is held stays held, also when its rule holds no longer (a machine that was sold again).

import { CAMPAIGN_KEY, withCampaign } from './campaign.ts';
import { CAREER_KEY, newCareer, readCareer, type Career } from './career.ts';
import { CAUSES_KEY, readTally as readCauses } from './cause.ts';
import { COMPANY_KEY, growthOf, netOf, readCompany, type Company, type Money } from './company.ts';
import type { Order } from './contract.ts';
import { DAYS_KEY, readDays, type Days } from './daycurve.ts';
import { DELIVERED_KEY, readDelivered } from './delivered.ts';
import { DUELS_KEY, readDuels } from './duel.ts';
import { EGGS, EGG_KEY, TALLY_KEY, readEggs, readTally, type Egg, type Tally } from './eggs.ts';
import { FLYOFF_KEY, PODIUM_OPENS, WINNER_OPENS, readStore as readFlyoff, standingOf as flownOf } from './flyoff.ts';
import { LESSONS } from './lessons.ts';
import { makeOf, type RouteKey } from './make.ts';
import type { FillKey, ShapeKey } from './mark.ts';
import { MISSIONS, SPECIALS } from './missions.ts';
import { opensFinish, opensPattern } from './rocketpaint.ts';
import type { Score } from './score.ts';
import { ARTS, type ArtKey } from './signs.ts';
import { HALLS, WORKSHOP_KEY, machineOf, newWorkshop, ownedOf, readWorkshop, type Workshop } from './workshop.ts';

// ---- what the rules read ----

/** The stores of the page that have no key in src/lib: the lessons (learn.ts) and the weekly table (league.ts). */
export const LESSONS_KEY = 'refdb-motor-lessons', LEAGUE_KEY = 'refdb-motor-league';
/** `routes`: the ways in which the cases of delivered motors were made. `near`: the nearest that a drawn charge came to a curve of the day, 1 if none was drawn. `duels`: sent or answered. `table`: the company is on the weekly table. `flyoff`: the finals of the weekly fly-off that this browser was in, and its best place in one (0: none). */
export interface State { career: Career; company: Company | null; shop: Workshop; lessons: string[]; right: number; routes: RouteKey[]; near: number; duels: number; table: boolean; eggs: string[]; tally: Tally; flyoff: { finals: number; best: number } }
export const noState = (): State => ({ career: newCareer(), company: null, shop: newWorkshop(), lessons: [], right: 0, routes: [], near: 1, duels: 0, table: false, eggs: [], tally: {}, flyoff: { finals: 0, best: 0 } });
/** The keys that stateOf reads: when none of their texts has changed, neither has the state. */
export const STATE_KEYS = [CAREER_KEY, CAMPAIGN_KEY, COMPANY_KEY, WORKSHOP_KEY, LESSONS_KEY, CAUSES_KEY, DELIVERED_KEY, DAYS_KEY, DUELS_KEY, LEAGUE_KEY, EGG_KEY, TALLY_KEY, FLYOFF_KEY];
/** The state out of the stores. `get` gives the text under a key, or null. A store that is broken, or written by a later page, counts for what can be read of it. */
export function stateOf(get: (key: string) => string | null): State {
  const text = (k: string) => { try { const v = get(k); return typeof v === 'string' ? v : null; } catch { return null; } }, or = <T>(f: () => T, none: T): T => { try { return f(); } catch { return none; } }, list = (k: string): unknown[] => or(() => { const v: unknown = JSON.parse(text(k) ?? '[]'); return Array.isArray(v) ? v : []; }, []);
  const days: Days = or(() => readDays(text(DAYS_KEY)), {}), table = or(() => { const v = JSON.parse(text(LEAGUE_KEY) ?? 'null') as { joined?: unknown; token?: unknown } | null; return v?.joined === true && typeof v.token === 'string' && v.token.length > 0; }, false);
  return {
    career: or(() => withCampaign(readCareer(text(CAREER_KEY)), readCareer(text(CAMPAIGN_KEY))), newCareer()), company: or(() => readCompany(text(COMPANY_KEY)), null), shop: or(() => readWorkshop(text(WORKSHOP_KEY)), newWorkshop()),
    lessons: list(LESSONS_KEY).filter((k): k is string => typeof k === 'string' && LESSONS.some((l) => l.key === k)), right: or(() => readCauses(text(CAUSES_KEY)).right, 0),
    routes: or(() => routesIn(text(DELIVERED_KEY)), []), near: Math.min(1, ...Object.values(days).map((q) => q.off)), duels: or(() => readDuels(text(DUELS_KEY)).filter((q) => q.role !== 'r').length, 0), table,
    eggs: or(() => readEggs(text(EGG_KEY)), []), tally: or(() => readTally(text(TALLY_KEY)), {}), flyoff: or(() => flownOf(readFlyoff(text(FLYOFF_KEY))), { finals: 0, best: 0 }),
  };
}

/** The ways in which the cases of the delivered motors were made. Reading sixty designs takes a moment, and the list seldom changes: the last answer is kept with its text. */
let routesOf: { text: string | null; routes: RouteKey[] } | null = null;
const routesIn = (text: string | null): RouteKey[] => { if (routesOf?.text !== text) routesOf = { text, routes: [...new Set(readDelivered(text).map((q) => makeOf(q.d).route))] }; return [...routesOf.routes]; };

// ---- the list ----

export const GROUPS = { first: 'First steps', engineering: 'Engineering', campaign: 'Campaign', company: 'Workshop and company', range: 'Range', hidden: 'Hidden' };
export type GroupKey = keyof typeof GROUPS;
/** How a patch looks: a frame and a symbol of the logo maker (mark.ts, signs.ts), and at most two words on its ribbon. `thread`: another colour than that of its group, #rrggbb. `size`, `dy`: the symbol in per cent, and how far it is moved, in 36ths. */
export interface Patch { shape: ShapeKey; art: ArtKey; words: string; fill?: FillKey; thread?: string; size?: number; dy?: number; turn?: number }
/** A thing for the look of a company that an achievement opens: a pair of colours, a symbol, or something that goes round the frame, for the logo maker (those of the weekly fly-off, flyoff.ts); a pattern or a finish for the paint of its rocket (rocketpaint.ts). */
export interface Opens { kind: 'colours' | 'symbol' | 'rim' | 'pattern' | 'finish'; key: string; name: string }
/** `name`: two to four words. `how`: one plain sentence. `hidden`: name, sentence and patch show only once it is earned. */
export interface Award { key: string; name: string; how: string; group: GroupKey; patch: Patch; has(s: State): boolean; hidden?: true; opens?: Opens | readonly Opens[] }

const done = (s: State, code: string) => s.career.done.some((r) => r.code === code), steps = (s: State) => MISSIONS.filter((m) => done(s, m.code)).length, paid = (s: State, f: (m: Money) => boolean) => s.career.done.some((r) => !!r.money?.taken && f(r.money)), n = (s: State, what: string) => s.tally[what] ?? 0;
/** GAME: the batch that has to come through whole, the points of a call, and how near a drawn charge has to come to the curve of the day. */
export const WHOLE = 200, CALLED = 90, NEAR = 0.03;
const a = (group: GroupKey, key: string, name: string, how: string, patch: Patch, has: (s: State) => boolean): Award => ({ key, name, how, group, patch, has });
const FIXED: Award[] = [
  a('first', 'fired', 'Smoke test', 'Watch a firing of your motor to its end.', { shape: 'disc', art: 'fire', words: 'Smoke test' }, (s) => n(s, 'fired') > 0 || s.career.done.length > 0 || !!s.career.back?.length),
  a('first', 'delivered', 'Signed for', 'Deliver a batch that the customer takes.', { shape: 'plate', art: 'train', words: 'Delivered' }, (s) => s.career.done.length > 0),
  a('first', 'named', 'Name on the door', 'Give your company a name.', { shape: 'arch', art: 'bell', words: 'Open' }, (s) => !!s.company?.name),
  a('first', 'logo', 'Brand new', 'Draw a logo with a symbol for your company.', { shape: 'diamond', art: 'dividers', words: 'Own mark' }, (s) => !!s.company?.name && !!s.company.mark.art),
  a('first', 'lesson', 'Bench marks', 'Finish a lesson at the bench.', { shape: 'home', art: 'bench', words: 'Lesson one' }, (s) => s.lessons.length > 0),
  a('first', 'silver', 'Silver lining', 'Score 60 points or more on a contract.', { shape: 'hex', art: 'star', words: '60 points', thread: '#c9d0d4' }, (s) => s.career.done.some((r) => r.medal !== 'bronze')),

  { ...a('engineering', 'gold', 'Gold standard', 'Score 80 points or more on a contract.', { shape: 'shield', art: 'crown', words: '80 points', thread: '#dfb24a' }, (s) => s.career.done.some((r) => r.medal === 'gold' || r.medal === 'platinum')), opens: opensPattern('sunburst') },
  { ...a('engineering', 'platinum', 'Platinum standard', 'Win a platinum medal on a contract.', { shape: 'nose', art: 'shock', words: '94 points', thread: '#dfe6ea' }, (s) => s.career.done.some((r) => r.medal === 'platinum')), opens: opensFinish('chrome') },
  a('engineering', 'twice', 'Twice as strong', 'Deliver a motor that can hold 2.0 × its highest pressure and is lighter than the rival’s.', { shape: 'diamond', art: 'feather', words: '2.0 ×' }, (s) => n(s, 'twice-light') > 0),
  a('engineering', 'weathers', 'All weathers', 'Deliver a motor that meets every line at −40 and +60 °C.', { shape: 'disc', art: 'mountains', words: '−40 +60' }, (s) => n(s, 'cold-hot') > 0 || MISSIONS.some((m) => wide(m.order) && done(s, m.code))),
  { ...a('engineering', 'clean', 'Not one lost', `Deliver a large batch, of ${WHOLE} or more, without losing a motor.`, { shape: 'bolt', art: 'flange', words: `All ${WHOLE}` }, (s) => paid(s, (m) => m.qty >= WHOLE && m.lost === 0)), opens: opensFinish('copper') },
  a('engineering', 'sweep', 'Clean sweep', 'Beat the rival on weight, cost, days and failures in one contract.', { shape: 'crest', art: 'diamonds', words: 'All four' }, (s) => n(s, 'all-four') > 0),
  a('engineering', 'called', 'Called it', `Score ${CALLED} points or more with your call of a firing.`, { shape: 'gear', art: 'gauge', words: 'Called it' }, (s) => n(s, 'called') > 0),
  a('engineering', 'cause', 'Case closed', 'Lose a motor, and name the cause before the report does.', { shape: 'round', art: 'beetle', words: 'Bug found' }, (s) => s.right > 0),
  a('engineering', 'routes', 'Another way round', 'Deliver motors whose cases were made in two different ways.', { shape: 'speed', art: 'forward', words: 'Two ways' }, (s) => s.routes.length >= 2),
  a('engineering', 'printed', 'Hot off the printer', 'Deliver a motor whose case was printed or built up from wire.', { shape: 'plate', art: 'steps', words: 'Printed' }, (s) => s.routes.some((r) => r === 'lpbf' || r === 'waam')),
  a('engineering', 'curve', 'Steady hand', `Draw a charge that follows the curve of the day within ${Math.round(100 * NEAR)}%.`, { shape: 'arch', art: 'curve', words: `Within ${Math.round(100 * NEAR)}%` }, (s) => s.near < NEAR),
  a('engineering', 'study', 'Homework done', 'Run a study of your motor to its end.', { shape: 'home', art: 'atom', words: 'Study' }, (s) => n(s, 'study') > 0),
  // level 4, for experts (orders.ts, score.ts): to be there, and to win gold where one lost motor costs it. Platinum there is one of the hidden ones
  { ...a('engineering', 'expert', 'Among experts', 'Deliver a contract of level 4.', { shape: 'hex', art: 'compass', words: 'Level 4' }, (s) => s.career.done.some((r) => r.level === 4)), opens: opensPattern('flames') },
  a('engineering', 'expert-gold', 'Hard-won gold', 'Win gold on a contract of level 4.', { shape: 'octagon', art: 'keystone', words: 'Expert gold', thread: '#dfb24a' }, (s) => s.career.done.some((r) => r.level === 4 && (r.medal === 'gold' || r.medal === 'platinum'))),

  a('campaign', 'c-first', 'Day one', 'Deliver the first contract of the campaign.', { shape: 'flag', art: 'sunrise', words: 'Day one' }, (s) => done(s, MISSIONS[0].code)),
  // three steps on the way: each opens a pattern for the paint of the rocket
  { ...a('campaign', 'c-three', 'Three signed off', 'Deliver three contracts of the campaign.', { shape: 'disc', art: 'clover', words: 'Three done' }, (s) => steps(s) >= 3), opens: opensPattern('pins') },
  { ...a('campaign', 'c-five', 'Past the middle', 'Deliver five contracts of the campaign.', { shape: 'hex', art: 'mullet', words: 'Five done' }, (s) => steps(s) >= 5), opens: opensPattern('chequers') },
  { ...a('campaign', 'c-seven', 'Two to go', 'Deliver seven contracts of the campaign.', { shape: 'arch', art: 'tower', words: 'Seven done' }, (s) => steps(s) >= 7), opens: opensPattern('spiral') },
  { ...a('campaign', 'c-all', 'The full set', 'Deliver every contract of the campaign.', { shape: 'nose', art: 'rocket', words: 'Campaign' }, (s) => MISSIONS.every((m) => done(s, m.code))), opens: opensFinish('gold') },
  a('campaign', 'special', 'Just in time', 'Deliver a special contract.', { shape: 'speed', art: 'lightning', words: 'In time' }, (s) => SPECIALS.some((q) => done(s, q.code))),
  a('campaign', 'lessons', 'Top of the class', 'Finish every lesson at the bench.', { shape: 'shield', art: 'column', words: 'All lessons' }, (s) => LESSONS.every((l) => s.lessons.includes(l.key))),

  a('company', 'machine', 'Tooling up', 'Buy a machine for your workshop.', { shape: 'gear', art: 'wrench', words: 'Machine' }, (s) => s.shop.deals.some((d) => d.what === 'buy')),
  a('company', 'halls', 'Four roofs', 'Own a machine in every hall of the workshop.', { shape: 'plate', art: 'works', words: 'Every hall' }, (s) => { const own = ownedOf(s.shop).map((k) => machineOf(k)?.hall); return HALLS.every((q) => own.includes(q.key)); }),
  a('company', 'sold', 'Buyer’s remorse', 'Sell a machine again.', { shape: 'octagon', art: 'hammer', words: 'Sold' }, (s) => s.shop.deals.some((d) => d.what === 'sell')),
  a('company', 'grow', 'Out of the shed', 'Grow the company from a small firm into a works.', { shape: 'home', art: 'pine', words: 'A works' }, (s) => growthOf(s.career).index >= 1),
  a('company', 'profit', 'In the black', 'Earn more with a contract than its motors cost to make.', { shape: 'disc', art: 'acorn', words: 'Profit' }, (s) => paid(s, (m) => netOf(m) > 0)),
  a('company', 'loss', 'Expensive lesson', 'Deliver a batch that cost more to make than it paid.', { shape: 'hex', art: 'anchor', words: 'Red ink', thread: '#e58a72' }, (s) => paid(s, (m) => netOf(m) < 0)),
  a('company', 'league', 'On the table', 'Put your company on the weekly table.', { shape: 'crest', art: 'bars', words: 'Listed' }, (s) => s.table),
  a('company', 'duel', 'Friendly rivalry', 'Send a friend a duel by link, or answer one.', { shape: 'shield', art: 'brackets', words: 'Duel' }, (s) => s.duels > 0),
  a('company', 'shared', 'Show your work', 'Share a motor of your own design with other players.', { shape: 'arch', art: 'dart', words: 'Shared' }, (s) => n(s, 'shared') > 0),

  a('range', 'lost', 'Louder than planned', 'Lose a motor on the test stand.', { shape: 'triangle', art: 'fan', words: 'Motor lost' }, (s) => n(s, 'lost') > 0 || s.career.done.some((r) => (r.money?.lost ?? 0) > 0) || !!s.career.back?.some((r) => r.money.lost > 0)),
  a('range', 'nightday', 'Night and day', 'Watch one firing at night and one by day.', { shape: 'disc', art: 'halves', words: 'Night day' }, (s) => n(s, 'night') > 0 && n(s, 'day') > 0),
  a('range', 'rain', 'Wet test', 'Fire a motor in the rain.', { shape: 'nose', art: 'drop', words: 'Wet test' }, (s) => n(s, 'rain') > 0),
  a('range', 'infrared', 'Seeing red', 'Look at your motor through the infrared camera.', { shape: 'hex', art: 'iris', words: 'Infrared', thread: '#e86f55' }, (s) => n(s, 'infrared') > 0),
  a('range', 'film', 'Director’s cut', 'Play the plan on Make, and watch the film to its end.', { shape: 'plate', art: 'turbine', words: 'The film' }, (s) => n(s, 'film') > 0),
  a('range', 'back', 'Return to sender', 'Have a batch sent back by the customer.', { shape: 'diamond', art: 'parachute', words: 'Sent back' }, (s) => !!s.career.back?.length),
  a('range', 'guest', 'Looking over the fence', 'Watch the motor of another company at the range.', { shape: 'arch', art: 'swift', words: 'Visitor' }, (s) => n(s, 'guest') > 0),
  // the weekly fly-off (flyoff.ts): they are for the final of a week, never for a run "so far". The first three open something for the logo maker, and the winner the most
  { ...a('range', 'flown', 'Off the pad', 'Have a motor in the final of a weekly fly-off.', { shape: 'flag', art: 'delta', words: 'Flown' }, (s) => s.flyoff.finals > 0), opens: opensFinish('metallic') },
  { ...a('range', 'podium', 'On the podium', 'Finish a weekly fly-off among the first three.', { shape: 'shield', art: 'rings', words: 'Top three', thread: '#c9d0d4' }, (s) => s.flyoff.best >= 1 && s.flyoff.best <= 3), opens: [...PODIUM_OPENS, opensPattern('dazzle')] },
  { ...a('range', 'champion', 'Highest of all', 'Win a weekly fly-off.', { shape: 'crest', art: 'summit', words: 'Champion', thread: '#dfb24a' }, (s) => s.flyoff.best === 1), opens: WINNER_OPENS },
];
/** Three that are hidden although no easter egg stands behind them. Two because the 3D-print files are for those who find their window, and an achievement that named them would give them away; and platinum at level 4. They have the cloth and the thread of the hidden ones. */
const SECRET: Award[] = [
  a('hidden', 'keyring', 'Pocket sized', 'Download your logo as a key ring to print.', { shape: 'round', art: 'key', words: 'Key ring' }, (s) => n(s, 'keyring') > 0),
  a('hidden', 'model', 'Desk model', 'Download your motor as a 3D model.', { shape: 'bolt', art: 'motor', words: '3D model' }, (s) => n(s, 'model') > 0),
  a('hidden', 'expert-platinum', 'Nothing left over', 'Win platinum on a contract of level 4.', { shape: 'pennant', art: 'prism', words: 'Platinum' }, (s) => s.career.done.some((r) => r.level === 4 && r.medal === 'platinum')), // hidden because few will ever see it: it takes the points, all four lines and a whole batch
].map((q) => ({ ...q, hidden: true as const }));
/** A contract that asks for the cold and for the heat. */
function wide(o: Pick<Order, 'tCold' | 'tHot'>) { return o.tCold <= -40 && o.tHot >= 60; }

/** The symbol that fits an egg, by its key: the test rocket, the gnome in his garden, the falling star, the fireworks, the cat, the duck, the arrows of the cheat code, the cube, and something hot for "kaboom". */
const FITS: Record<string, ArtKey> = { dashlabs: 'liftoff', gnome: 'flower', star: 'comet', newyear: 'sun', cat: 'cat', duck: 'duck', cheat: 'chevrons', cube: 'cube', word: 'chilli' };
/** For an egg that is not in FITS: one whose key is the name of a free symbol takes that one, and every other takes one of these by its key, so the same egg has the same patch on every visit. When these are used up, any symbol that is free. */
const ODD: ArtKey[] = ['kettle', 'carrot', 'robot', 'hare', 'tea', 'butterfly', 'fish', 'clover', 'horse', 'bull', 'tractor', 'spiral', 'bird', 'beetle', 'planet', 'leaf'];
const hash = (s: string) => { let v = 2166136261; for (const c of s) v = Math.imul(v ^ c.codePointAt(0)!, 16777619) >>> 0; return v; };
/** The words on the ribbon of an egg: its own if it has some here, its name if that is short, else its key. */
const RIBBON: Record<string, string> = { newyear: 'New Year' }, wordsOf = (e: Egg) => RIBBON[e.key] ?? (e.name.length <= 11 && e.name.split(' ').length <= 2 ? e.name : e.key.length <= 9 ? e.key : 'Found');
/** The list with the hidden ones of these eggs: one for each, in their order and with their own words, and one for finding them all. The two of SECRET come last. No two of the list have one symbol, as long as there are symbols. */
export function awardsOf(eggs: readonly Egg[] = EGGS): Award[] {
  const every: Award = { key: 'eggs', name: 'Nothing gets past you', how: 'Find every small surprise that hides in the game.', group: 'hidden', hidden: true, patch: { shape: 'seal', art: 'north', words: 'All found' }, has: (s) => eggs.every((e) => s.eggs.includes(e.key)) };
  const taken = new Set<ArtKey>([...FIXED, ...SECRET, every].map((q) => q.patch.art)), free = (k: ArtKey) => !taken.has(k), given = new Map<string, ArtKey>(), give = (key: string, art: ArtKey) => { given.set(key, art); taken.add(art); };
  for (const e of eggs) { const fit = FITS[e.key] ?? (Object.hasOwn(ARTS, e.key) ? (e.key as ArtKey) : undefined); if (fit && free(fit) && !given.has(e.key)) give(e.key, fit); } // those that have a symbol of their own first, so that no other egg takes it
  for (const e of eggs) { if (given.has(e.key)) continue; const pool = ODD.filter(free), any = pool.length ? pool : (Object.keys(ARTS) as ArtKey[]).filter(free), all = any.length ? any : ODD; give(e.key, all[hash(e.key) % all.length]); }
  const each = eggs.map((e): Award => ({ key: `egg-${e.key}`, name: e.name, how: e.say, group: 'hidden', hidden: true, patch: { shape: 'seal', art: given.get(e.key)!, words: wordsOf(e) }, has: (s) => s.eggs.includes(e.key) }));
  return [...FIXED, ...each, ...(eggs.length ? [every] : []), ...SECRET];
}
export const AWARDS = awardsOf();

// ---- what is held ----

export const AWARDS_KEY = 'refdb-motor-awards';
/** `day`: the day on which it was earned, YYYY-MM-DD in UTC. `early`: it was earned before there were achievements, and `day` is the day on which that was counted. */
export interface Held { key: string; day: string; early?: true }
const DAY = /^\d{4}-\d\d-\d\d$/;
/** What is held, out of the store. Null if there is nothing that can be read: then the next look is the first one. A key that this page does not know stays, because a later page may have written it. */
export function readHeld(text: string | null | undefined): Held[] | null {
  let v: unknown; try { v = JSON.parse(text ?? ''); } catch { return null; } const all = (v && typeof v === 'object' ? (v as { held?: unknown }).held : null); if (!Array.isArray(all)) return null; const out: Held[] = [];
  for (const q of all.slice(0, 500)) { const r = (q && typeof q === 'object' ? q : {}) as Record<string, unknown>; if (typeof r.key === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(r.key) && typeof r.day === 'string' && DAY.test(r.day) && !out.some((h) => h.key === r.key)) out.push({ key: r.key, day: r.day, ...(r.early === true ? { early: true as const } : {}) }); }
  return out;
}
export const heldText = (held: readonly Held[]) => JSON.stringify({ v: 1, held });
/** A new look at the stores. `fresh`: what it adds. `first`: there was nothing held and no store yet, so all of `fresh` is earlier work: it is granted quietly, and the page says so once, in one notice. */
export function grant(held: readonly Held[] | null, s: State, day: string, all: readonly Award[] = AWARDS): { held: Held[]; fresh: Award[]; first: boolean } {
  const first = held === null, had = held ?? [], fresh = all.filter((q) => !had.some((h) => h.key === q.key) && rules(q, s));
  return { held: fresh.length || first ? [...had, ...fresh.map((q): Held => ({ key: q.key, day, ...(first ? { early: true as const } : {}) }))] : (had as Held[]), fresh, first };
}
/** A rule never stops the page: one that throws has not been met. */
const rules = (q: Award, s: State) => { try { return q.has(s) === true; } catch { return false; } };
/** What stands over the list, and the one notice for earlier work. */
export const sayHeld = (held: number, of: number) => `Achievements, ${held} of ${of}`, sayEarly = (k: number) => `You already hold ${k === 1 ? 'one achievement' : `${k} achievements`}`;
/** The day under a patch. */
export const sayDay = (h: Held) => { const d = new Date(`${h.day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); return h.early ? `Before ${d}` : d; };
/** What the held ones open for the look of a company. */
export const opensOf = (held: readonly Held[], all: readonly Award[] = AWARDS): Opens[] => all.flatMap((q) => (q.opens && held.some((h) => h.key === q.key) ? [q.opens].flat() : []));
/** What an achievement opens, in words: ["for the logo maker: …", "for the paint of your rocket: …"]. `names`: as they are, or in small letters. */
export const opensSays = (a: Pick<Award, 'opens'>): { where: 'in the logo maker' | 'for the paint of your rocket'; names: string }[] => { const all = a.opens ? [a.opens].flat() : [], paint = (o: Opens) => o.kind === 'pattern' || o.kind === 'finish', of = (q: Opens[]) => q.map((o) => o.name.toLowerCase()).join(', '); return ([['in the logo maker', all.filter((o) => !paint(o))], ['for the paint of your rocket', all.filter(paint)]] as const).flatMap(([where, q]) => (q.length ? [{ where, names: of(q) }] : [])); };
/** The achievement that opens a thing, for the sentence beside its lock. */
export const openedBy = (kind: Opens['kind'], key: string, all: readonly Award[] = AWARDS): Award | undefined => all.find((q) => q.opens && [q.opens].flat().some((o) => o.kind === kind && o.key === key));

// ---- what is told to found.ts ----

/** What a delivery that the customer took is worth counting, as names for `tally`. `lines`: of its score. */
export function deedsOf(o: Pick<Order, 'burstFactor' | 'tCold' | 'tHot'>, s: Pick<Score, 'state' | 'lines' | 'call'>): string[] {
  if (s.state !== 'accepted') return []; const better = (k: string) => s.lines.find((l) => l.key === k)?.better === true;
  return [...(o.burstFactor >= 2 && better('mass') ? ['twice-light'] : []), ...(wide(o) ? ['cold-hot'] : []), ...(s.lines.length > 0 && s.lines.every((l) => l.better) ? ['all-four'] : []), ...(s.call >= CALLED ? ['called'] : [])];
}
/** What a firing that was watched to its end is worth counting. `hour`: 0 night, 1 dusk, 2 day, as the range has it. A replay in slow motion is the same firing once more, and counts for nothing. */
export const sightsOf = (v: { again: boolean; hour: number; rain: boolean }): string[] => (v.again ? [] : ['fired', ['night', 'dusk', 'day'][v.hour] ?? 'night', ...(v.rain ? ['rain'] : [])]);

/** Every count that a rule reads, by the name that `tally` is told. 'keyring' and 'shared' are told by the logo maker and by the page that shares a design. 'dusk' is counted with the other hours, and no rule asks for it yet. */
export const COUNTS = ['fired', 'lost', 'night', 'dusk', 'day', 'rain', 'infrared', 'film', 'study', 'model', 'guest', 'twice-light', 'cold-hot', 'all-four', 'called', 'keyring', 'shared'];

// ---- the notices ----

/** A notice: the patches that it shows, a name and a sentence. */
export interface Note { of: Award[]; name: string; say: string }
/** The notices of a look. Earlier work gets ONE for all of it, however much it is, with a patch of up to three of its groups. After that each new achievement has its own, and it says what it opens. */
export function notesOf(g: { fresh: Award[]; first: boolean }): Note[] {
  if (!g.first) return g.fresh.map((q) => ({ of: [q], name: q.name, say: [q.how, ...opensSays(q).map((o) => `Opens ${o.names} ${o.where}.`)].join(' ') })); const groups = new Map(g.fresh.map((q) => [q.group, q]));
  return g.fresh.length ? [{ of: [...groups.values()].slice(0, 3), name: sayEarly(g.fresh.length), say: 'For what you did before. They are under Contracts, on the page Company.' }] : [];
}
/** How many notices are on the screen at most, and how long one stays, s. */
export const MOST_NOTES = 2, NOTE_S = 6;
/** Does a count, a firing or the firing of a batch have the picture? `hot`, `show`, `batch`: what the page writes on its body (looktest.ts, rack.ts). `rack`: the box of the batch, which says when its last motor has been fired. */
export const hotNow = (b: { hot?: string; show?: string; batch?: string }, rack?: { hidden: boolean; done?: string } | null) => (b.batch === 'yes' && !!rack && !rack.hidden ? rack.done !== 'yes' /* the report of a batch covers the stand: only its own firing counts */ : b.hot === 'yes' || b.show === 'yes');
/** The edges of a box on the page, px. */
export interface Edges { left: number; top: number; right: number; bottom: number }
/**
 * Where the notices stand, px from the edges of the page (null: not set). They never lie on what they are about:
 * beside a small window they stand under it, or over it, and only in a window that fills the page in its lower corner; with the report of a batch on the page at the foot of
 * the rack (`floor`), because the head of the customer's letter beside it has the medal and the stamp; otherwise in the upper corner of the picture, under the strip that says what to do.
 * `w`, `h`: the page. `under`: the lower edge of that strip, or 0. `tall`: the height of the notices. On a phone they take the width.
 */
export function noteSpot(v: { w: number; h: number; stage: Edges; win?: Edges | null; floor?: Edges | null; under: number; phone: boolean; tall: number }): { left: number | null; right: number; top: number | null; bottom: number | null } {
  const gap = v.phone ? 8 : 12, box = v.win ?? v.floor ?? v.stage, left = v.phone ? Math.max(8, box.left + 8) : null, right = Math.max(8, v.w - box.right + gap);
  if (v.win) {
    const out = { left: v.phone ? Math.max(8, v.win.left) : null, right: Math.max(8, v.w - v.win.right) }, need = v.tall + 2 * gap;
    if (v.h - v.win.bottom >= need) return { ...out, top: v.win.bottom + gap, bottom: null };
    if (v.win.top - v.under >= need) return { ...out, top: null, bottom: v.h - v.win.top + gap };
    return { left, right, top: null, bottom: Math.max(8, v.h - v.win.bottom + gap) };
  }
  if (v.floor) return v.phone ? { left: 8, right: 8, top: null, bottom: 8 } : { left, right, top: null, bottom: Math.max(8, v.h - Math.min(v.floor.bottom, v.h) + gap) };
  return { left, right, top: Math.max(8, v.under + 8, Math.min(v.stage.top + gap, v.h - 160)), bottom: null };
}
/**
 * On a phone a notice covered the choices that one came to read: it is nearly as wide as the page. There it stands only where it lies on nothing that can be pressed: at its usual height, or the nearest one inside
 * `room` (the 3D picture, or the free strip beside a small window). Null where there is no such place: then it waits. `taken`: every key, row and box on the screen. Lengths in px, `top` the one it would have.
 */
export function clearTop(v: { top: number; tall: number; left: number; right: number; room: { top: number; bottom: number }; taken: readonly Edges[] }): number | null {
  const free = (y: number) => y >= v.room.top && y + v.tall <= v.room.bottom && !v.taken.some((q) => q.left < v.right && q.right > v.left && q.top < y + v.tall && q.bottom > y); for (let d = 0; d < 2000; d += 8) for (const y of d ? [v.top + d, v.top - d] : [v.top]) if (free(y)) return y; return null;
}
/** GAME: about the height of one notice, px, before it is on the page. */
export const NOTE_TALL = 96;
/**
 * Is there no place for a notice that is free of what the player has just opened? Then it waits until that is shut, and one that is up goes and comes again. A notice lay on the first block of Settings on a phone, on the
 * first rows of a list of options, and on a key of a window that fills the page: in its lower corner, where noteSpot puts it when nothing else is free. `win`: the window that is open, `settings`: the list of
 * Settings is open, `list`: a list of options lies over the rows. On a wide screen neither of the two lists is where the notices stand. The report of a batch is no such thing: what it earned is told while it is read.
 */
export function noPlace(v: { h: number; under: number; tall: number; phone: boolean; win?: Edges | null; settings?: boolean; list?: boolean }): boolean {
  if (v.phone && (v.settings || v.list)) return true; if (!v.win) return false; const need = v.tall + 2 * (v.phone ? 8 : 12); return v.h - v.win.bottom < need && v.win.top - v.under < need;
}
/**
 * On a phone the report of a batch is one long page that is read from top to bottom, and a notice at the foot of the screen lay over its sentences: two of them covered the lower fifth, on the line about the money.
 * So there the notices have a room of their own at the end of the report, as high as one notice: they wait until that room has come into sight (the report has been read) or the report is shut,
 * and then they come one at a time and stand in the room, on nothing. What a delivery earned is still told with its report, and never on its medal. On a wide screen nothing changes: there they stand at the foot of the rack.
 * `report`: the report of a batch is on the page. `room`: its room is in sight, whole.
 */
export const waitsForReport = (v: { phone: boolean; report: boolean; room: boolean }) => v.phone && v.report && !v.room;
/** How many notices may be up at once: two, and one in the room of a report on a phone. */
export const mostNotes = (v: { phone: boolean; report: boolean }) => (v.phone && v.report ? 1 : MOST_NOTES);
/** The height of that room, px: one notice and the gaps round it. */
export const roomTall = (note = NOTE_TALL) => Math.round(note) + 16;
/** How many of those that wait may come up now. `hot`: something has the picture, and nothing may lie on it; they wait until it is over. */
export const mayShow = (v: { waiting: number; shown: number; hot: boolean }) => (v.hot ? 0 : Math.max(0, Math.min(v.waiting, MOST_NOTES - v.shown)));
