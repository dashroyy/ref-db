// Race day: luck and tactics in the weekly fly-off. The motor decides most, the rocket body around it decides some, and the day decides the rest. It is a game on top of the flight on paper (flyoff.ts), and not physics: the page says so (RACE_SAYS).
// The page and the service both run these rules. Pure: no page, no store, no clock, and no luck of its own: the same seed gives the same race everywhere, so only + − × ÷ and whole numbers are used for what is drawn.
//
//   Forecast   forecastOf(week): how likely each weather is, the same for everybody from Monday on. weatherOf(week, seed): the weather of the day itself
//   Body       BODY_PARTS: fins, nose and igniter in three steps each, chosen with the entry. traitsOf(body): the three meters on the card. bodyOn(key, body): what the body makes of one happening
//   Race       raceOf(week, field, seed, practice): what happens to each rocket, and its flight of the day. A flight of the day is a Flight like any other, so the film, the staging and the ranking work with it
//   Field      raceField(week, rows, seed, practice): the same for the rows of a field, in the order of the day, with the bodies of the rivals drawn
//
// What a rocket gains or loses is a share of its height on paper. Nothing takes more than MOST.one of it at once, or MOST.all together, and nothing ever makes a motor fail. A motor that fails on paper fails on the day, and has no luck to wait for.
import { ranked, type Flight, type Placed, type Row } from './flyoff.ts';
import { stream } from './make.ts';

const thousandth = (v: number) => Math.round(v * 1000) / 1000;
export type Weather = 'calm' | 'breezy' | 'gusty';
export type Fins = 3 | 4 | 6;
export type Nose = 'round' | 'pointed' | 'needle';
export type Igniter = 'gentle' | 'standard' | 'punchy';
/** The body of the rocket that carries the motor. Every motor on paper is flown in the plain one; the others change the height on race day alone. */
export interface Body { fins: Fins; nose: Nose; igniter: Igniter }
/** Something that happens to a rocket. `t`: s after lift-off; 0 is on the pad. `key`: of HAPPENINGS. `gain`: the share of its height on paper that it brings, e.g. −0.04, the body counted in. */
export interface Happening { t: number; key: string; gain: number }
/** A rocket of a race. `paper`: its height on paper, m. `paperPlace`: its place there, with ties as in ranked(). `shape`: what the air does with its body on every day, a share of the height like a gain. `flight`: that of the day, which the film draws and the ranking goes by. */
export interface Raced { id: string; body: Body; paper: number; paperPlace: number; shape: number; flight: Flight; happened: Happening[] }
/** `rows`: in the order of the day. */
export interface Race { week: string; seed: string; weather: Weather; practice: boolean; rows: Raced[] }

/** The first week that has a race day. Weeks before it keep the old rules: their finals go by the paper. Whoever releases this may set it to a later Monday, never to an earlier one. */
export const RACE_FROM = '2026-12-28';
export const hasRace = (week: string) => week >= RACE_FROM;
export const RACE_SAYS = 'The luck on race day is a game, not physics.';

export const BODY_SAYS = 'What each part does is true in kind. How much it does is made up for the game.';

// ---- the body ----

/** The one that everybody begins with. It has no effect at all. */
export const PLAIN_BODY: Body = { fins: 4, nose: 'pointed', igniter: 'standard' };
/** One step of a part. `says`: what it gives and what it costs. */
export interface Step { v: Fins | Nose | Igniter; name: string; says: string }
export const BODY_PARTS: { key: keyof Body; name: string; steps: Step[] }[] = [
  { key: 'fins', name: 'Fins', steps: [{ v: 3, name: '3 fins', says: 'Less drag, but every knock counts more.' }, { v: 4, name: '4 fins', says: 'The usual set: no gain, no loss.' }, { v: 6, name: '6 fins', says: 'Steady through knocks, but more drag.' }] },
  { key: 'nose', name: 'Nose', steps: [{ v: 'round', name: 'Round', says: 'Side gusts matter less, but more drag.' }, { v: 'pointed', name: 'Pointed', says: 'The usual nose: no gain, no loss.' }, { v: 'needle', name: 'Needle', says: 'Less drag, but side gusts push it more.' }] },
  { key: 'igniter', name: 'Igniter', steps: [{ v: 'gentle', name: 'Gentle', says: 'The pad counts less, but wind turns it more.' }, { v: 'standard', name: 'Standard', says: 'The usual start: no gain, no loss.' }, { v: 'punchy', name: 'Punchy', says: 'Wind turns it less, but the pad counts more.' }] },
];
const LETTER = { round: 'r', pointed: 'p', needle: 'n', gentle: 'g', standard: 's', punchy: 'p' };
/** A body as it is sent and kept: the fins, and the first letters of the nose and the igniter, e.g. '4ps'. */
export const bodyCode = (b: Body): string => `${b.fins}${LETTER[b.nose]}${LETTER[b.igniter]}`;
/** All 27 of them. */
export const BODIES: Body[] = ([3, 4, 6] as Fins[]).flatMap((fins) => (['round', 'pointed', 'needle'] as Nose[]).flatMap((nose) => (['gentle', 'standard', 'punchy'] as Igniter[]).map((igniter) => ({ fins, nose, igniter }))));
const BY_CODE = new Map(BODIES.map((b) => [bodyCode(b), b]));
/** A body out of a code or out of an object, or undefined: for whoever has to know that there was none. */
export function asBody(x: unknown): Body | undefined { if (typeof x === 'string') return BY_CODE.get(x); const o = (x && typeof x === 'object' ? x : {}) as Partial<Body>; return BODIES.find((b) => b.fins === o.fins && b.nose === o.nose && b.igniter === o.igniter); }
/** The same, and the plain one for anything else. */
export const readBody = (x: unknown): Body => asBody(x) ?? PLAIN_BODY;
export const sameBody = (a: Body, b: Body) => bodyCode(a) === bodyCode(b);

/** What can happen, and its caption. `where`: on the pad, or in the climb; none: it has a part of its own in the rules below. `gain`: the share of the height, from and to, before the body is counted in. `often`: how often, against the others of its kind. */
// The captions keep to what the parts can do in a real rocket: a hard start makes a jerk worse and frees a sticky rail, and fins help through rough air and not through rain or sinking air.
interface Rule { says: string; good: boolean; where?: 'pad' | 'climb'; often?: number }
const RULES: Record<string, Rule> = {
  clean: { says: 'A clean start off the rail', good: true, where: 'pad', often: 4 }, crew: { says: 'The launch team had a good breakfast', good: true, where: 'pad', often: 1 },
  sticky: { says: 'A jerk on the launch rail', good: false, where: 'pad', often: 3 }, seagull: { says: 'A seagull sits on the pad and stays there', good: false, where: 'pad', often: 1 }, hat: { says: 'Somebody left a hat on the launch rail', good: false, where: 'pad', often: 1 },
  lift: { says: 'A lift of warm air', good: true, where: 'climb', often: 4 }, still: { says: 'A layer of still air', good: true, where: 'climb', often: 3 }, straight: { says: 'It flies as straight as a ruler', good: true, where: 'climb', often: 3 }, goose: { says: 'A goose flies ahead and shows the way', good: true, where: 'climb', often: 1 },
  wobble: { says: 'A slow wobble', good: false, where: 'climb', often: 4 }, cloud: { says: 'Through a rough, bumpy cloud', good: false, where: 'climb', often: 3 }, sink: { says: 'A patch of rough air', good: false, where: 'climb', often: 3 }, wasp: { says: 'A wasp among the instruments', good: false, where: 'climb', often: 1 },
  gust: { says: 'A gust from the side', good: false }, turn: { says: 'The wind turns on the way up', good: false },
};
export const HAPPENINGS: Record<string, { says: string; good: boolean }> = Object.fromEntries(Object.entries(RULES).map(([k, { says, good }]) => [k, { says, good }]));

/** GAME: the numbers of race day, all of them shares of the height on paper. They were set by measuring (tests/game-raceday.test.ts holds them to it).
 *  `luck`: a happening of the day, from and to. `pad`: how often there is one on the pad. `third`: how often there is a third one on a day on which the wind does not come. `fair`: how often one is a good one: on the pad, and in the climb in each weather. `wind`: what the wind takes, and how often it comes in each weather. */
export const ODDS = {
  luck: [0.045, 0.06] as [number, number], pad: 0.65, third: 0.9, fair: { pad: 0.3, calm: 0.78, breezy: 0.5, gusty: 0.2 } as Record<Weather | 'pad', number>, wind: { gain: [0.045, 0.075] as [number, number], often: { calm: 0.05, breezy: 0.5, gusty: 1 } as Record<Weather, number> },
};
/* Measured on 2 January 2027: 30,000 races for each weather, among the rivals of real weeks, with the bodies of the others by lot. "Place" is the mean place, "wins" how often it is first. The best of the 27 by its mean place, what that is worth
 * against a body by lot in places, and the one that wins most often (a code is fins, nose, igniter: 3ng = 3 fins, needle, gentle):
 *
 *   calm/breezy/gusty   5% ahead of the rivals      10% behind the best         eight equal motors
 *   70/20/10            4ng +0.23   3ng wins 62%    3ng +0.39   3np wins 16%    3ng +0.60   3np wins 24%
 *   50/35/15            6ng +0.20   3ng      58%    3ng +0.24   3np      15%    3ng +0.37   3np      22%
 *   45/10/45            6ng +0.18   4pp      55%    4pp +0.16   3pp      15%    4pp +0.25   3pp      21%
 *   30/50/20            6ng +0.17   4ng      54%    4ng +0.14   3np      15%    4ng +0.18   3np      20%
 *   20/50/30            6ng +0.16   6pp      54%    4pp +0.17   3pp      15%    4pp +0.26   3pp      20%
 *   15/35/50            6rs +0.18   6pp      57%    6pp +0.28   3pp      15%    6rp +0.44   3pp      20%
 *   10/20/70            6rs +0.24   6rp      61%    6rp +0.42   3rp      16%    6rp +0.70   3rp      21%
 *   a body by lot       wins 50 to 53%              wins 8 to 9%                wins 12.5%
 *
 * 25% behind the best wins under 1% in every body. The best of twenty wins 33 to 36% by lot, and up to 48% with a body for the day. Larger numbers than these run into MOST.one, and then one body (needle, gentle) is the best nearly always. */
/** GAME: what the body does. `shape`: what its drag brings or takes on every day, a share of the height. `knocks`: how much of each bad thing in the climb counts. `wind`: how much of a push from the side counts; the nose and the igniter together, see timesOf(). `pad`: how much of what happens on the pad counts, good and bad.
 *  True in kind: fins steady a rocket that was knocked, and have drag. They do not help against steady wind, because a very steady rocket turns into it: what helps there is to be fast when it leaves the rail, which is the work of the igniter. */
export const SHAPE = {
  fins: { 3: { shape: 0.038, knocks: 1.9 }, 4: { shape: 0, knocks: 1 }, 6: { shape: -0.039, knocks: 0.2 } } as Record<Fins, { shape: number; knocks: number }>,
  nose: { round: { shape: -0.02, wind: 0.45 }, pointed: { shape: 0, wind: 1 }, needle: { shape: 0.022, wind: 1.9 } } as Record<Nose, { shape: number; wind: number }>,
  igniter: { gentle: { wind: 1.5, pad: 0.45 }, standard: { wind: 1, pad: 1 }, punchy: { wind: 0.55, pad: 1.55 } } as Record<Igniter, { wind: number; pad: number }>,
};
/** What the drag of a body brings or takes on every day. */
export const shapeOf = (b: Body) => thousandth(SHAPE.fins[b.fins].shape + SHAPE.nose[b.nose].shape);
/** Which parts of a body change a happening, and by how much: 0.5 is half of it. Empty for a plain body, and for what no part acts on. */
export function bodyOn(key: string, b: Body): { part: keyof Body; times: number }[] {
  const q = RULES[key], all: { part: keyof Body; times: number }[] = !q ? [] : q.where === 'pad' ? [{ part: 'igniter', times: SHAPE.igniter[b.igniter].pad }] : q.where === 'climb' ? (q.good ? [] : [{ part: 'fins', times: SHAPE.fins[b.fins].knocks }]) : [{ part: 'nose', times: SHAPE.nose[b.nose].wind }, { part: 'igniter', times: SHAPE.igniter[b.igniter].wind }]; return all.filter((p) => p.times !== 1);
}
/** How much of a happening counts with this body, all its parts together. Two parts that act on the same thing add up, so that each is worth the same whatever the other is: a round nose saves as much beside a punchy igniter as beside a gentle one. A tenth is always left. */
export const timesOf = (key: string, b: Body) => Math.max(0.1, bodyOn(key, b).reduce((v, p) => v + p.times - 1, 1));
const among = (v: number, all: number[]) => (v - Math.min(...all)) / (Math.max(...all) - Math.min(...all));
/** The three meters of the card, 0 to 1. `slip`: how well it slips through the air. `steady`: how little knocks and side wind do to it, by its fins and its nose. `start`: how fast it is when it leaves the rail. */
export const traitsOf = (b: Body): { slip: number; steady: number; start: number } => ({
  slip: among(shapeOf(b), BODIES.map(shapeOf)), steady: 1 - 0.5 * among(SHAPE.fins[b.fins].knocks, Object.values(SHAPE.fins).map((q) => q.knocks)) - 0.5 * among(SHAPE.nose[b.nose].wind, Object.values(SHAPE.nose).map((q) => q.wind)), start: 1 - among(SHAPE.igniter[b.igniter].wind, Object.values(SHAPE.igniter).map((q) => q.wind)),
});
/** GAME: the most that one happening and all of them together, with the drag of the body, may change, as a share of the height. */
export const MOST = { one: 0.11, all: 0.25 };

// ---- the forecast and the weather ----

const DAY = 864e5;
/** The forecasts that a week can have, in % for calm, breezy, gusty. */
const FORECASTS: [number, number, number][] = [[70, 20, 10], [50, 35, 15], [45, 10, 45], [30, 50, 20], [20, 50, 30], [15, 35, 50], [10, 20, 70]];
/** How likely each weather is in a week: shares that make 1. The same for everybody, from its Monday on. The last number only picks the series: with this one the first weeks differ. */
export function forecastOf(week: string): { share: Record<Weather, number> } { const f = FORECASTS[Math.floor(stream(Math.round(Date.parse(week) / DAY), 2027, 909)() * FORECASTS.length)]; return { share: { calm: f[0] / 100, breezy: f[1] / 100, gusty: f[2] / 100 } }; }
const hashOf = (s: string) => { let v = 2166136261; for (let i = 0; i < s.length; i++) v = Math.imul(v ^ s.charCodeAt(i), 16777619) >>> 0; return v; };
/** An own stream of numbers for each rocket of a race: so its luck depends on nobody else. */
const luckOf = (seed: string, ...k: string[]) => stream(hashOf(seed), hashOf(`${seed} 2`), ...k.map(hashOf));
export function weatherOf(week: string, seed: string): Weather { const { share } = forecastOf(week), u = luckOf(seed, 'weather')(); return u < share.calm ? 'calm' : u < share.calm + share.breezy ? 'breezy' : 'gusty'; }
/** The body of a company whose body nobody knows, drawn by the seed: that of a rival of the game in every race, and that of everybody else in a practice race. */
export const bodyFrom = (seed: string, id: string): Body => BODIES[Math.floor(luckOf(seed, 'body', id)() * BODIES.length)];

// ---- what happens to one rocket ----

/** The moment at which a flight has reached a share of its height, s, to a tenth. */
function whenAt(f: Flight, share: number): number { const want = share * f.top, n = f.h.length - 1; let i = 1; while (i < n && f.h[i] < want) i++; const t0 = (i - 1) * f.dt, t1 = i >= n ? f.at : i * f.dt, up = f.h[i] - f.h[i - 1]; return Math.round(10 * (t0 + (up > 0 ? (Math.max(0, want - f.h[i - 1]) / up) * (t1 - t0) : 0))) / 10; }
/** What happens to a rocket on the day: two or three things, in the order of their moments. The body changes how much each of them counts, and never what happens. */
function happenings(f: Flight, id: string, body: Body, weather: Weather, seed: string): Happening[] {
  const r = luckOf(seed, 'day', id), out: Happening[] = [], had = new Set<string>(), within = ([a, b]: [number, number], u: number) => a + (b - a) * u;
  const add = (key: string, gain: number, high: number) => { had.add(key); const g = thousandth(Math.max(-MOST.one, Math.min(MOST.one, gain * timesOf(key, body)))); if (g) out.push({ t: high > 0 ? Math.max(0.5, whenAt(f, high)) : 0, key, gain: g }); };
  /** One thing out of its kind, good or bad. */
  const draw = (where: 'pad' | 'climb', from: number, to: number) => { const good = r() < ODDS.fair[where === 'pad' ? 'pad' : weather], all = Object.entries(RULES).filter(([k, q]) => q.where === where && q.good === good && !had.has(k)); let u = r() * all.reduce((s, [, q]) => s + q.often!, 0), key = all[all.length - 1][0]; for (const [k, q] of all) if ((u -= q.often!) < 0) { key = k; break; } add(key, (good ? 1 : -1) * within(ODDS.luck, r()), where === 'pad' ? 0 : from + (to - from) * r()); };
  const blown = r() < ODDS.wind.often[weather], push = within(ODDS.wind.gain, r()), high = 0.15 + 0.3 * r(), turns = r() < 0.4, pad = r() < ODDS.pad, third = r() < ODDS.third;
  draw('climb', 0.45, 0.7); draw(pad ? 'pad' : 'climb', 0.06, 0.16); if (!blown && third) draw('climb', 0.22, 0.4); if (blown) add(turns ? 'turn' : 'gust', -push, high); // never more than three
  const shape = shapeOf(body), sum = out.reduce((s, q) => s + q.gain, 0), all = sum + shape, cut = Math.abs(all) > MOST.all ? (Math.sign(all) * MOST.all - shape) / sum : 1; return out.map((q) => (cut < 1 ? { ...q, gain: Math.trunc(q.gain * cut * 1000) / 1000 } : q)).sort((a, b) => a.t - b.t);
}
/**
 * The flight of the day: the flight on paper, bent from the moment of each happening on. From there the rocket climbs faster or slower than on paper, by the same share up to its top, and the change comes on softly over `SOFT` of the flight. So the heights still only
 * rise, the top is still the last, it is reached at the same moment, and it lies exactly as much higher or lower as the happenings say.
 * `shape`: what the drag of the body brings or takes: that is there from the first moment on.
 */
const SOFT = 0.05;
export function bent(f: Flight, happened: readonly Happening[], shape = 0): Flight {
  if ((!happened.length && !shape) || f.top <= 0) return f; const n = f.h.length - 1, when = (i: number) => (i >= n ? f.at : i * f.dt), soft = Math.max(0.5, SOFT * f.at), rises = Array.from({ length: n }, (_, i) => f.h[i + 1] - f.h[i]), k = rises.map(() => 1 + shape);
  for (const q of happened) { const on = rises.map((_, i) => { const s = q.t <= 0 ? 1 : Math.max(0, Math.min(1, ((when(i) + when(i + 1)) / 2 - q.t) / soft)); return s * s * (3 - 2 * s); }), left = rises.reduce((s, d, i) => s + d * on[i], 0), a = left > 0 ? (q.gain * f.top) / left : 0; on.forEach((s, i) => { k[i] += a * s; }); }
  const low = 0.1, top = Math.max(1, Math.round(f.top * (1 + happened.reduce((s, q) => s + q.gain, shape)))), up = rises.map((d, i) => Math.max(0, d) * Math.max(low, k[i])), all = up.reduce((s, d) => s + d, 0) || 1; let sum = 0; // `low`: it never stands still, whatever comes together
  const h = [0, ...up.map((d) => Math.round((top * (sum += d)) / all))]; h[n] = top; const most = (ds: number[]) => Math.max(...ds.map((d, i) => d / Math.max(0.01, when(i + 1) - when(i)))), was = most(rises);
  return { ...f, top, fast: was > 0 ? Math.round((f.fast * most(up) * top) / (was * all)) : f.fast, h };
}

// ---- the race ----

/** The order of a field, as ranked() of the fly-off has it, for what is known here. */
const order = <T extends { id: string; flight: Flight; at: number }>(all: readonly T[]) => ranked(all as unknown as Row[]) as unknown as (T & { place: number })[];
/** One race. `field`: the flights on paper, with the body of each. `seed`: that of the service for a real race, or any text. The order of the field makes no difference. */
export function raceOf(week: string, field: { id: string; flight: Flight; body: Body; at: number }[], seed: string, practice = false): Race {
  const weather = weatherOf(week, seed), rows = order(field).map(({ id, body, flight, at, place }) => { const fails = !!flight.fail, happened = fails ? [] : happenings(flight, id, body, weather, seed), shape = fails ? 0 : shapeOf(body); return { id, body, paper: flight.top, paperPlace: place, shape, flight: bent(flight, happened, shape), happened, at }; });
  return { week, seed, weather, practice, rows: order(rows).map(({ at: _, place: __, ...r }): Raced => r) };
}
/**
 * The race of a field of rows, as the page has them: the rows come back in the order of the day, each with its place, its flight of the day, and how it stood on paper. A rival's body is drawn. Of a company that says none: in a real race it has the plain one; in a practice race, where
 * the bodies of the others are secret, it is drawn too.
 */
export function raceField(week: string, rows: readonly Row[], seed: string, practice = false): { race: Race; all: Placed[] } {
  const race = raceOf(week, rows.map((r) => ({ id: r.id, flight: r.flight, at: r.at, body: r.body ?? (r.rival || (practice && !r.own) ? bodyFrom(seed, r.id) : PLAIN_BODY) })), seed, practice), by = new Map(rows.map((r) => [r.id, r]));
  const all = ranked(race.rows.map(({ id, ...day }) => ({ ...by.get(id)!, ...day }))); all.forEach((r, i) => { if (r.stands && !practice) [r.place, r.paperPlace] = r.stands; else if (!practice && i && all[i - 1].stands) r.place = Math.max(r.place, all[i - 1].place); }); return { race, all }; // more companies than were sent: the service has counted them all
}
/** A seed: 128 random bits after the letter b. In a real race it is the service that draws it, once; the page draws its own for practice, and for a final without a service.
 *  The letter says that the race goes by the bodies. A page that was opened before them (2 January 2027) and is still open when the week ends flies other rules: it reads only a seed without the letter, so it waits to be loaded again and does not settle another race than everybody else. Whoever changes the rules of a race again takes another letter. */
export const newSeed = () => 'b' + [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join('');
export const isSeed = (v: unknown): v is string => typeof v === 'string' && /^b?[0-9a-f]{32}$/.test(v);
