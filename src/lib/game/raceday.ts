// Race day: luck and tactics in the weekly fly-off. The motor decides most, the plan decides some, and the day decides the rest. It is a game on top of the flight on paper (flyoff.ts), and not physics: the page says so (RACE_SAYS).
// The page and the service both run these rules. Pure: no page, no store, no clock, and no luck of its own: the same seed gives the same race everywhere, so only + − × ÷ and whole numbers are used for what is drawn.
//
//   Forecast   forecastOf(week): how likely each weather is, the same for everybody from Monday on. weatherOf(week, seed): the weather of the day itself
//   Plan       PLANS: four ways to go about the day, one of them chosen with the entry
//   Race       raceOf(week, field, seed, practice): what happens to each rocket, and its flight of the day. A flight of the day is a Flight like any other, so the film, the staging and the ranking work with it
//   Field      raceField(week, rows, seed, practice): the same for the rows of a field, in the order of the day, with the plans of the rivals drawn
//
// What a rocket gains or loses is a share of its height on paper. Nothing takes more than MOST.one of it at once, or MOST.all together, and nothing ever makes a motor fail. A motor that fails on paper fails on the day, and has no luck to wait for.
import { ranked, type Flight, type Placed, type Row } from './flyoff.ts';
import { stream } from './make.ts';

export type PlanKey = 'safe' | 'bold' | 'early' | 'follow';
export type Weather = 'calm' | 'breezy' | 'gusty';
/** Something that happens to a rocket. `t`: s after lift-off; 0 is on the pad. `key`: of HAPPENINGS. `gain`: the share of its height on paper that it brings, e.g. −0.04, the plan counted in. */
export interface Happening { t: number; key: string; gain: number }
/** A rocket of a race. `paper`: its height on paper, m. `paperPlace`: its place there, with ties as in ranked(). `flight`: that of the day, which the film draws and the ranking goes by. */
export interface Raced { id: string; plan: PlanKey; paper: number; paperPlace: number; flight: Flight; happened: Happening[] }
/** `rows`: in the order of the day. */
export interface Race { week: string; seed: string; weather: Weather; practice: boolean; rows: Raced[] }

/** The first week that has a race day. Weeks before it keep the old rules: their finals go by the paper. Whoever releases this may set it to a later Monday, never to an earlier one. */
export const RACE_FROM = '2026-12-28';
export const hasRace = (week: string) => week >= RACE_FROM;
export const RACE_SAYS = 'The luck on race day is a game, not physics.';

export const PLAN_KEYS: PlanKey[] = ['safe', 'bold', 'early', 'follow'];
export const PLANS: Record<PlanKey, { name: string; says: string }> = {
  safe: { name: 'Play it safe', says: 'Whatever happens counts half, good and bad.' },
  bold: { name: 'Go for it', says: 'Whatever happens counts double, good and bad.' },
  early: { name: 'Go early', says: 'Up before the wind: good on a gusty day, a little weak on a calm, cold morning.' },
  follow: { name: 'Follow the leader', says: 'The further the best motor is ahead of yours on paper, the more you gain.' },
};
/** A plan out of anything, or undefined: one that nobody chose is "Play it safe", which is for the reader to fill in. */
export const readPlan = (v: unknown): PlanKey | undefined => PLAN_KEYS.find((k) => k === v);

/** What can happen, and its caption. `where`: on the pad, or in the climb; none: it has a part of its own in the rules below. `gain`: the share of the height, from and to, before the plan is counted in. `often`: how often, against the others of its kind. */
interface Rule { says: string; good: boolean; where?: 'pad' | 'climb'; often?: number }
const RULES: Record<string, Rule> = {
  clean: { says: 'A clean start off the rail', good: true, where: 'pad', often: 4 }, crew: { says: 'The launch team had a good breakfast', good: true, where: 'pad', often: 1 },
  sticky: { says: 'The rail is sticky and holds on', good: false, where: 'pad', often: 3 }, seagull: { says: 'A seagull sits on the pad and stays there', good: false, where: 'pad', often: 1 }, hat: { says: 'Somebody left a hat on the launch rail', good: false, where: 'pad', often: 1 },
  lift: { says: 'A lift of warm air', good: true, where: 'climb', often: 4 }, still: { says: 'A layer of still air', good: true, where: 'climb', often: 3 }, straight: { says: 'It flies as straight as a ruler', good: true, where: 'climb', often: 3 }, goose: { says: 'A goose flies ahead and shows the way', good: true, where: 'climb', often: 1 },
  wobble: { says: 'A slow wobble', good: false, where: 'climb', often: 4 }, cloud: { says: 'Through a wet, heavy cloud', good: false, where: 'climb', often: 3 }, sink: { says: 'A patch of sinking air', good: false, where: 'climb', often: 3 }, wasp: { says: 'A wasp among the instruments', good: false, where: 'climb', often: 1 },
  gust: { says: 'A gust from the side', good: false }, turn: { says: 'The wind turns on the way up', good: false },
  before: { says: 'Up before the wind', good: true }, cold: { says: 'Cold, thick morning air', good: false }, track: { says: 'In the track of the leader', good: true },
};
export const HAPPENINGS: Record<string, { says: string; good: boolean }> = Object.fromEntries(Object.entries(RULES).map(([k, { says, good }]) => [k, { says, good }]));

/** GAME: the numbers of race day, all of them shares of the height on paper. They were set by measuring (tests/game-raceday.test.ts holds them to it).
 *  `luck`: a happening of the day, good or bad alike, from and to. `third`: how often there is a third one on a day on which neither the wind nor the plan brings one. `wind`: what the wind takes, and how often it comes in each weather. `early`: what "Go early" brings instead of the wind. `follow`: the share of the gap to the best motor that "Follow the leader" closes, and at most.
 *  `times`: how much of each happening counts with a plan.
 *
 *  Measured on 1 January 2027, 20,000 races for each number; the seven rivals are those of 16 real weeks, and whoever has no plan named here draws one by lot:
 *                                                       wins    first three   mean place
 *    a motor 5% above seven rivals                      51%         89%          2.0      (2% above: 42%, 84%; 10% above: 66%, 93%)
 *    the best of seven rivals, with a player behind     47%         84%
 *    a motor 10% below the best of them                  9%         45%          3.9      (Go for it 14 to 19%, Go early 6 to 12%, Follow the leader 6 to 10%, Play it safe 2%)
 *    a motor 25% below                                   0.1%        4%          6.3
 *    the best of twenty players                         36%         70%          3.1      (one 10% below: 5%, 22%)
 *  Best plan by mean place: for the leader "Play it safe", and "Go early" when the forecast is half gusty or more; for a motor 10% below "Follow the leader", and "Go early" from 30% gusty; for one 25% below "Follow the leader"; to win from behind, "Go for it" in a calm week.
 *  A good plan is worth 0.3 to 0.5 places over one by lot among the rivals, and up to a whole place among equals or twenty players. The order of the first three changes during the climb in 84 of 100 races (on paper in 13). */
export const ODDS = {
  luck: [0.045, 0.055] as [number, number], third: 0.9, wind: { gain: [0.02, 0.05] as [number, number], often: { calm: 0.1, breezy: 0.55, gusty: 1 } as Record<Weather, number> },
  early: { calm: -0.02, breezy: 0.01, gusty: 0.03 } as Record<Weather, number>, follow: { share: 0.3, most: 0.08 }, times: { safe: 0.5, bold: 2, early: 1, follow: 1 } as Record<PlanKey, number>,
};
/** GAME: the most that one happening and all of them together may change, as a share of the height. */
export const MOST = { one: 0.11, all: 0.25 };

// ---- the forecast and the weather ----

const DAY = 864e5;
/** The forecasts that a week can have, in % for calm, breezy, gusty. */
const FORECASTS: [number, number, number][] = [[70, 20, 10], [50, 35, 15], [45, 10, 45], [30, 50, 20], [20, 50, 30], [15, 35, 50], [10, 20, 70]];
/** How likely each weather is in a week: shares that make 1. The same for everybody, from its Monday on. The last number only picks the series: with this one the first weeks leave the choice of a plan open. */
export function forecastOf(week: string): { share: Record<Weather, number> } { const f = FORECASTS[Math.floor(stream(Math.round(Date.parse(week) / DAY), 2027, 909)() * FORECASTS.length)]; return { share: { calm: f[0] / 100, breezy: f[1] / 100, gusty: f[2] / 100 } }; }
const hashOf = (s: string) => { let v = 2166136261; for (let i = 0; i < s.length; i++) v = Math.imul(v ^ s.charCodeAt(i), 16777619) >>> 0; return v; };
/** An own stream of numbers for each rocket of a race: so its luck depends on nobody else. */
const luckOf = (seed: string, ...k: string[]) => stream(hashOf(seed), hashOf(`${seed} 2`), ...k.map(hashOf));
export function weatherOf(week: string, seed: string): Weather { const { share } = forecastOf(week), u = luckOf(seed, 'weather')(); return u < share.calm ? 'calm' : u < share.calm + share.breezy ? 'breezy' : 'gusty'; }
/** The plan of a company whose plan nobody knows, drawn by the seed: that of a rival of the game in every race, and that of everybody else in a practice race. */
export const planFrom = (seed: string, id: string): PlanKey => PLAN_KEYS[Math.floor(luckOf(seed, 'plan', id)() * PLAN_KEYS.length)];

// ---- what happens to one rocket ----

const thousandth = (v: number) => Math.round(v * 1000) / 1000;
/** The moment at which a flight has reached a share of its height, s, to a tenth. */
function whenAt(f: Flight, share: number): number { const want = share * f.top, n = f.h.length - 1; let i = 1; while (i < n && f.h[i] < want) i++; const t0 = (i - 1) * f.dt, t1 = i >= n ? f.at : i * f.dt, up = f.h[i] - f.h[i - 1]; return Math.round(10 * (t0 + (up > 0 ? (Math.max(0, want - f.h[i - 1]) / up) * (t1 - t0) : 0))) / 10; }
/** What happens to a rocket on the day: two or three things, in the order of their moments. `lead`: the height of the best motor on paper, m. */
function happenings(f: Flight, id: string, plan: PlanKey, weather: Weather, seed: string, lead: number): Happening[] {
  const r = luckOf(seed, 'day', id), out: Happening[] = [], had = new Set<string>(), times = ODDS.times[plan], within = ([a, b]: [number, number], u: number) => a + (b - a) * u;
  const add = (key: string, gain: number, high: number, k = times) => { had.add(key); const g = thousandth(Math.max(-MOST.one, Math.min(MOST.one, gain * k))); if (g) out.push({ t: high > 0 ? Math.max(0.5, whenAt(f, high)) : 0, key, gain: g }); };
  /** One thing out of its kind, good or bad alike. */
  const draw = (where: 'pad' | 'climb', from: number, to: number) => { const good = r() < 0.5, all = Object.entries(RULES).filter(([k, q]) => q.where === where && q.good === good && !had.has(k)); let u = r() * all.reduce((s, [, q]) => s + q.often!, 0), key = all[all.length - 1][0]; for (const [k, q] of all) if ((u -= q.often!) < 0) { key = k; break; } add(key, (good ? 1 : -1) * within(ODDS.luck, r()), where === 'pad' ? 0 : from + (to - from) * r()); };
  const windy = r(), push = within(ODDS.wind.gain, r()), high = 0.15 + 0.3 * r(), turns = r() < 0.4, blown = plan !== 'early' && windy < ODDS.wind.often[weather], pad = r() < 0.5, third = r() < ODDS.third; // drawn for everybody in the same order
  const early = plan === 'early' ? ODDS.early[weather] : 0, track = plan === 'follow' ? thousandth(Math.min(ODDS.follow.most, ODDS.follow.share * Math.max(0, 1 - f.top / (lead || 1)))) : 0;
  draw('climb', 0.45, 0.7); if (!blown || !track) draw(pad ? 'pad' : 'climb', 0.06, 0.16); if (!blown && !early && !track && third) draw('climb', 0.22, 0.4); // never more than three
  if (blown) add(turns ? 'turn' : 'gust', -push, high); if (early) add(early > 0 ? 'before' : 'cold', early, 0.03, 1); if (track) add('track', track, 0.35, 1);
  const sum = Math.abs(out.reduce((s, q) => s + q.gain, 0)), cut = sum > MOST.all ? MOST.all / sum : 1; return out.map((q) => (cut < 1 ? { ...q, gain: Math.trunc(q.gain * cut * 1000) / 1000 } : q)).sort((a, b) => a.t - b.t);
}
/**
 * The flight of the day: the flight on paper, bent from the moment of each happening on. From there the rocket climbs faster or slower than on paper, by the same share up to its top, and the change comes on softly over `SOFT` of the flight. So the heights still only
 * rise, the top is still the last, it is reached at the same moment, and it lies exactly as much higher or lower as the happenings say.
 */
const SOFT = 0.05;
export function bent(f: Flight, happened: readonly Happening[]): Flight {
  if (!happened.length || f.top <= 0) return f; const n = f.h.length - 1, when = (i: number) => (i >= n ? f.at : i * f.dt), soft = Math.max(0.5, SOFT * f.at), rises = Array.from({ length: n }, (_, i) => f.h[i + 1] - f.h[i]), k = rises.map(() => 1);
  for (const q of happened) { const on = rises.map((_, i) => { const s = q.t <= 0 ? 1 : Math.max(0, Math.min(1, ((when(i) + when(i + 1)) / 2 - q.t) / soft)); return s * s * (3 - 2 * s); }), left = rises.reduce((s, d, i) => s + d * on[i], 0), a = left > 0 ? (q.gain * f.top) / left : 0; on.forEach((s, i) => { k[i] += a * s; }); }
  const low = 0.1, top = Math.max(1, Math.round(f.top * (1 + happened.reduce((s, q) => s + q.gain, 0)))), up = rises.map((d, i) => Math.max(0, d) * Math.max(low, k[i])), all = up.reduce((s, d) => s + d, 0) || 1; let sum = 0; // `low`: it never stands still, whatever comes together
  const h = [0, ...up.map((d) => Math.round((top * (sum += d)) / all))]; h[n] = top; const most = (ds: number[]) => Math.max(...ds.map((d, i) => d / Math.max(0.01, when(i + 1) - when(i)))), was = most(rises);
  return { ...f, top, fast: was > 0 ? Math.round((f.fast * most(up) * top) / (was * all)) : f.fast, h };
}

// ---- the race ----

/** The order of a field, as ranked() of the fly-off has it, for what is known here. */
const order = <T extends { id: string; flight: Flight; at: number }>(all: readonly T[]) => ranked(all as unknown as Row[]) as unknown as (T & { place: number })[];
/** One race. `field`: the flights on paper, with the plan of each. `seed`: that of the service for a real race, or any text. The order of the field makes no difference. */
export function raceOf(week: string, field: { id: string; flight: Flight; plan: PlanKey; at: number }[], seed: string, practice = false): Race {
  const weather = weatherOf(week, seed), paper = order(field), lead = paper.length && !paper[0].flight.fail ? paper[0].flight.top : 0;
  const rows = paper.map(({ id, plan, flight, at, place }) => { const happened = flight.fail ? [] : happenings(flight, id, plan, weather, seed, lead); return { id, plan, paper: flight.top, paperPlace: place, flight: bent(flight, happened), happened, at }; });
  return { week, seed, weather, practice, rows: order(rows).map(({ at: _, place: __, ...r }): Raced => r) };
}
/**
 * The race of a field of rows, as the page has them: the rows come back in the order of the day, each with its place, its flight of the day, and how it stood on paper. A rival's plan is drawn. Of a company that says none: in a real race it plays it safe; in a practice race, where
 * the plans of the others are secret, it is drawn too.
 */
export function raceField(week: string, rows: readonly Row[], seed: string, practice = false): { race: Race; all: Placed[] } {
  const race = raceOf(week, rows.map((r) => ({ id: r.id, flight: r.flight, at: r.at, plan: r.plan ?? (r.rival || (practice && !r.own) ? planFrom(seed, r.id) : 'safe') })), seed, practice), by = new Map(rows.map((r) => [r.id, r]));
  const all = ranked(race.rows.map(({ id, plan, paper, paperPlace, flight, happened }) => ({ ...by.get(id)!, flight, plan, paper, paperPlace, happened }))); all.forEach((r, i) => { if (r.stands && !practice) [r.place, r.paperPlace] = r.stands; else if (!practice && i && all[i - 1].stands) r.place = Math.max(r.place, all[i - 1].place); }); return { race, all }; // more companies than were sent: the service has counted them all
}
/** A seed: 128 random bits. In a real race it is the service that draws it, once; the page draws its own for practice, and for a final without a service. */
export const newSeed = () => [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join('');
export const isSeed = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v);
