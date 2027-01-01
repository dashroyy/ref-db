// What a contract says, in words that somebody understands who knows nothing about rocket motors, and in the form of a requirement document. Every contract is written after one pattern: who wants the motor and what for
// (at most two short sentences); then the requirements, each one sentence with one “shall”, a number and its unit, and its own number (R1, R2 …); then the goals, each with “should”: what wins the job; then notes.
// “shall” binds: the motor has to meet it for the batch to be taken. “should” is wanted, and scored. “will” says what the customer does, “may” what the supplier is free to do. The reason of a requirement stands
// apart from it, as a note. Customers and uses are invented, and all of them are peaceful.
//
//   USES              the three uses of each kind of drawn order (BRIEFS in orders.ts): title, text, and why the customer asks for what it asks
//   letterOf(order)   the whole contract in this pattern. Every number in it comes from the order itself, so the words and the lines cannot differ
//   reqIdOf(order)    the number of the requirement that belongs to a line of the bench, by the key of the line
//   goalsOf(weights)  the four goals, the heaviest first, each with what it counts
//   plainText(order)  the same as plain text, for a screen reader, a test, or whoever wants to read it without the page
//
// The rules for all of it, which a test holds (game-plainwords.test.ts): no word of the trade, at most about 16 words a sentence, and no text longer than a glance. The names of the lines are in linenames.ts.

import { RING, type Extra, type Order, type Weights } from './contract.ts';
import type { BriefKey } from './orders.ts';
import { LINE_NAMES } from './linenames.ts';

/** The points of a contract that can have a reason. `fits`: what the motor has to fit into, after “fits”. `wins`: a sentence of its own under what wins the job. `count`: another one after the number of motors. `print`: the end of what is said about a 3D-printed case; the reason, if the customer takes none. All others are the end of a sentence: “because …”, “so that …”. */
export type Why = Partial<Record<Extra['key'] | 'impulse' | 'area' | 'burst' | 'temps' | 'heat' | 'ring' | 'fits' | 'wins' | 'count' | 'print', string>>;
export interface Use { title: string; text: string[]; why: Why }

const SAME = 'to keep all runs alike', FLIGHT = 'to keep all flights alike', PAINT = 'because the rocket’s paint touches it', CLAMPS = 'because rubber clamps hold it', CABLES = 'because cables run along it';
const ROCKET: Why = { fits: 'the rocket', heat: PAINT, skin: 'because cables run along it', thrust: 'because the rocket can take no more', wear: FLIGHT }, SLED: Why = { fits: 'the sled', heat: CLAMPS, skin: CABLES, thrust: 'because the sled can take no more', wear: SAME }, GAS: Why = { fits: 'our test stand', heat: CLAMPS, skin: CABLES, thrust: 'because its stand can take no more', wear: SAME };
const NEAR = 'because people work beside it'; // whoever asks for much strength has a reason
const kind = (all: Why, ...uses: [title: string, text: string[], why: Why][]): [Use, Use, Use] => uses.map(([title, text, why]) => ({ title, text, why: { ...all, ...why } })) as [Use, Use, Use];
/** For each kind of order: three uses, and what holds for all of them. */
export const USES: Record<BriefKey, [Use, Use, Use]> = {
  demonstration: kind({ wins: 'We need them soon, because our test day is already booked.' },
    ['Motor for a test rocket', ['We launch small test rockets from a rail.', 'Your motor pushes the rocket off that rail and into the air.'], ROCKET],
    ['Motor for a test sled', ['We test equipment on a sled that runs on rails.', 'Your motor pushes the sled along the track.'], SLED],
    ['Motor for a weather rocket', ['We send weather instruments high into the air.', 'Your motor lifts the rocket off the ground.'], ROCKET]),
  production: kind({ wins: 'We order a lot of motors, so every pound counts.' },
    ['Motors for a weekly weather rocket', ['We launch a small weather rocket every week.', 'Your motor gives it its first push.'], ROCKET],
    ['A year of motors for test sleds', ['We have three test tracks with sleds that run on rails.', 'Your motors push these sleds for a whole year.'], SLED],
    ['Motors that fill a wind tunnel', ['Our wind tunnel needs a strong blast of gas for each test.', 'Your motor makes that gas.'], GAS]),
  lightweight: kind({ wins: 'Every kilogram you save is one more for our instruments.' },
    ['Upper motor for a weather rocket', ['Our weather rocket has two motors, one above the other.', 'Yours is the upper one, and it lights high in the air.'], { ...ROCKET, fits: 'the top of the rocket' }],
    ['First motor for a research rocket', ['We launch a small research rocket.', 'Your motor gives it the first push off the ground.'], { ...ROCKET, fits: 'between fins and instruments' }],
    ['Last push for a high-flying probe', ['Our probe measures the air at a great height.', 'Another motor carries it up, and yours gives it the last push.'], { ...ROCKET, fits: 'under the probe' }]),
  coldstore: kind({ print: 'people stand nearby', wins: 'When somebody needs this motor, it has to work the first time.', burst: 'because people stand close to it', temps: 'because our store has no heating' },
    ['Rescue rope motor from a cold store', ['When a ship is in trouble, your motor carries a rescue rope out to it.', 'Until then it waits in a store without heating.'], { ...ROCKET, fits: 'the launch box', heat: 'because the launch box touches it', skin: 'because the rescue rope lies against it', thrust: 'because the rescue rope tears above that' }],
    ['Weather rocket motor for the far north', ['Your motor lifts a weather rocket in the far north.', 'It lies in a cold shed all winter, and flies in summer.'], ROCKET],
    ['Rescue rope motor that waits for years', ['Your motor carries a rescue rope from the shore to a ship.', 'It may wait for years before anybody needs it.'], { ...ROCKET, fits: 'the launch box', heat: 'because the launch box touches it', skin: 'because the rescue rope lies against it', thrust: 'because the rescue rope tears above that' }]),
  clean: kind({ wins: 'We use a lot of motors, so the price matters to us.' },
    ['Low-smoke motor for a filmed sled', ['High-speed cameras film our test sled as it races past.', 'Your motor pushes the sled.'], { ...SLED, ash: 'because the cameras have to see the sled' }],
    ['Low-smoke motor for a filmed launch', ['We film every launch of our rocket from behind.', 'Your motor pushes the rocket.'], { ...ROCKET, ash: 'because smoke would hide the rocket' }],
    ['Clean gas for our instruments', ['Your motor blows hot gas past our instruments.', 'We measure what the gas does to them.'], { ...GAS, ash: 'because particles scratch the instruments' }]),
  longburn: kind({ print: 'people carry it', wins: 'People lift each motor into place by hand, so a light one helps.' },
    ['Long push for a test sled', ['We keep a test sled at one speed while we measure it.', 'Your motor pushes it all that time.'], { ...SLED, burnMin: 'because the measuring takes that long' }],
    ['Gentle motor for a weather rocket', ['A hard push would break the instruments in our weather rocket.', 'Your motor has to push gently, for a longer time.'], { ...ROCKET, burnMin: 'because a short push would be too hard' }],
    ['Long blast of gas for a turbine', ['Hot gas from your motor turns a test turbine.', 'We measure for as long as the motor burns.'], { ...GAS, burnMin: 'because each test takes that long' }]),
  shortpulse: kind({ wins: 'A lighter motor gets up to speed faster.' },
    ['Short, hard push for a test sled', ['Our test sled has to be at full speed before the first gate.', 'Your motor gets it there.'], { ...SLED, burnMax: 'because the first gate comes then' }],
    ['Short, hard push for a rocket', ['Our small rocket needs all its push at the start of the flight.', 'After that it flies on without a motor.'], { ...ROCKET, burnMax: 'because the rocket then flies on alone' }],
    ['Short push for a drop test', ['We drop equipment from a tower and test how it lands.', 'Your motor makes it fall faster for a moment.'], { ...SLED, fits: 'the frame that falls', thrust: 'because the frame can take no more', burnMax: 'because the fall is soon over' }]),
  rush: kind({ wins: 'Our last supplier let us down, and the date has not moved.' },
    ['Replacement motor for a rocket', ['Our rocket is ready, but its motor never came.', 'Yours has to fit into the space that is waiting for it.'], ROCKET],
    ['Sled motor that we need soon', ['We have a test track for one week, and the week is fixed.', 'Your motor pushes our sled along it.'], SLED],
    ['Weather rocket motor that we need soon', ['Our weather rocket can launch on a few days of the year only.', 'Your motor has to be there in time.'], ROCKET]),
  boost: kind({ wins: 'The less the motor weighs, the more equipment we can carry.' },
    ['One motor, two pushes: heavy sled', ['Our test sled is heavy and hard to get moving.', 'Your motor gets it moving, and then holds its speed.'], { ...SLED, boost: 'to get the heavy sled moving', sustain: 'because we measure at one speed' }],
    ['One motor, two pushes: rocket', ['Our rocket has to leave its rail fast, and then climb steadily.', 'One motor has to do both.'], { ...ROCKET, boost: 'to leave the rail fast', sustain: 'so that the rocket climbs smoothly' }],
    ['One motor, two pushes: towed float', ['We pull a float across the water to test it.', 'Your motor jerks it off the ramp, and then tows it along.'], { ...SLED, fits: 'the tow frame', thrust: 'because the tow frame can take no more', boost: 'to jerk the float off its ramp', sustain: 'so that the float runs smoothly' }]),
  endurance: kind({ print: 'we use only proven ways', wins: 'Take your time: we would rather wait than lose a test.' },
    ['Slow burner for a test turbine', ['Hot gas from your motor keeps a small turbine turning.', 'Meanwhile we measure everything on it.'], { ...GAS, burnMin: 'because the measuring takes that long' }],
    ['Slow burner for a weather balloon', ['Our balloon carries instruments high into the air.', 'Your motor holds it against the wind while they measure.'], { ...ROCKET, fits: 'under the balloon', heat: 'because the frame touches it', skin: 'because the instruments hang beside it', thrust: 'because the frame can take no more', burnMin: 'because the measuring takes that long' }],
    ['Slow burner for a heat test', ['We blow hot gas over a piece of material and see what it stands.', 'Your motor makes that gas.'], { ...GAS, burnMin: 'because the piece has to get hot right through' }]),
  tail: kind({ wins: 'The less the motor weighs, the more equipment we can carry.' },
    ['Rocket motor with fins round its tail', ['Your motor pushes our rocket up.', 'The fins of the rocket are fixed round the back of the motor.'], { ...ROCKET, tail: 'because the fins sit round it' }],
    ['Sled motor that reaches past an axle', ['Your motor pushes our test sled.', 'An axle runs right behind the motor, and the hot jet must not hit it.'], { ...SLED, tail: 'to reach past the axle' }],
    ['Upper motor with a parachute round it', ['Our rocket has two motors, and yours is the upper one.', 'The parachute is packed round the tail of the motor.'], { ...ROCKET, skin: 'because the parachute lies against it', tail: 'because the parachute sits there' }]),
  first: kind({ print: 'if that is quicker', wins: 'We have nothing yet, so every day of waiting counts.', count: 'No more will follow, so a costly tool would never pay.' },
    ['First motor for a new weather rocket', ['We have built a new weather rocket, but it has never flown.', 'Your motor takes it up for the first time.'], ROCKET],
    ['First motor for a new test sled', ['Our new test sled has never moved.', 'Your motor pushes it along the track for the first time.'], SLED],
    ['First blast for a new wind tunnel', ['Our new wind tunnel has never run.', 'Your motor makes the gas for its first test.'], GAS]),
};

// ---- the letter ----
/**
 * One requirement: one sentence with one “shall”. `id`: its number in this contract (R1 …), which the lines of the bench, the advice and the report can name. `name`: the plain name of the line that checks it.
 * `brief`: the number alone, for a list of several contracts side by side. `why`: the reason of this customer as a note, without “because”, or ''. The key is that of the line; `fits` is the width of the case,
 * `temps` the days, `print` a case that may not be printed, `count` the number of motors.
 */
export interface Demand { key: Extra['key'] | 'impulse' | 'area' | 'burst' | 'heat' | 'fits' | 'temps' | 'port' | 'nozzle' | 'print' | 'count'; id: string; name: string; shall: string; brief: string; why: string }
/** One goal: what is wanted and scored. `counts`: its share of the score, in words. */
export interface Goal { key: keyof Weights; id: string; should: string; counts: string }
/** `may`: what the supplier is free to do. `notes`: what holds for the whole contract: the customer's own word on what wins, and what the customer will do with the motors. `wins`: the goals in two short sentences, for a row of a list. */
export interface Letter { who: string[]; must: Demand[]; may: string[]; goals: Goal[]; notes: string[]; wins: string[]; /** The requirement on the number of motors, as it stands in `must`. */ count: string }

/** A number stays on one line with its unit, and with the sign in front of it. */
const tie = (t: string) => t.replace(/(\d) (?=(?:mm|s|m|kg|kN|MPa|°C|days|times|tonnes|kilograms|motors)(?![a-z]))/g, '$1\u00a0');
const num = (v: number) => (+v.toFixed(4)).toLocaleString('en-GB', { maximumFractionDigits: 4 }), deg = (t: number) => `${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(t)}`;
/** What such a push would hold up for one second, rounded down to two figures: something to imagine for kN·s. */
export const holdsUp = (impulse: number) => { const kg = impulse / 9.80665, v = kg >= 1000 ? kg / 1000 : kg, step = 10 ** (Math.floor(Math.log10(v)) - 1), two = +(Math.floor(v / step + 1e-9) * step).toFixed(2); return kg >= 1000 ? `${num(two)} ${two === 1 ? 'tonne' : 'tonnes'}` : `${num(two)} kilograms`; };
const list = (all: string[]) => (all.length < 2 ? all[0] ?? '' : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`);
const MOST: Record<keyof Weights, string> = { mass: 'the lightest motor', cost: 'the lowest cost', days: 'the earliest delivery', reliability: 'the fewest failed motors' }, THEN: Record<keyof Weights, string> = { mass: 'a light motor', cost: 'a low cost', days: 'an early delivery', reliability: 'few failed motors' };
/** What wins the job, out of the weights of the customer: what counts most, and then the rest in its order. Two short sentences, for a row of a list: the contract itself has the four goals (goalsOf). */
export function winsOf(w: Weights): string[] {
  const keys = (Object.keys(MOST) as (keyof Weights)[]).sort((a, b) => w[b] - w[a]), top = keys.filter((k) => w[k] === w[keys[0]]), rest = keys.filter((k) => !top.includes(k));
  const next = rest.filter((k) => w[k] === w[rest[0]]), last = rest.filter((k) => !next.includes(k)), few = (keys: (keyof Weights)[]) => list(keys.map((k) => THEN[k])), big = (s: string) => s[0].toUpperCase() + s.slice(1);
  // the rest in its order, and it is said which of them count the same
  const then = rest.length < 2 ? `After that, ${few(rest)}.` : !last.length ? `The other ${rest.length === 2 ? 'two' : 'three'} count the same: ${few(rest)}.` : last.length > 1 && w[last[0]] !== w[last[1]] || rest.length === 2 ? `After that, in this order: ${few(rest)}.` : `After that, ${few(next)}. ${big(few(last))} count${last.length > 1 || last[0] === 'reliability' ? '' : 's'} least.`;
  return !rest.length ? [`All four count the same: ${list(keys.map((k) => THEN[k]))}.`] : [`Above all, ${list(top.map((k) => MOST[k]))}.`, then];
}
/** The four goals of every contract, each one sentence with “should”, and the name under which the score counts it (NAMES in score.ts). */
export const SHOULD: Record<keyof Weights, string> = { mass: 'The motor should be as light as possible.', cost: 'The motor should cost as little as possible.', days: 'The supplier should deliver as early as possible.', reliability: 'As few motors as possible should fail.' }, COUNTED: Record<keyof Weights, string> = { mass: 'Weight', cost: 'Cost', days: 'Delivery', reliability: 'Failures' };
/** The goals, the heaviest first; of two that count the same, in the order of the score's table. G1 is what counts most. */
export const goalsOf = (w: Weights): Goal[] => (Object.keys(SHOULD) as (keyof Weights)[]).map((key, i) => ({ key, i })).sort((a, b) => w[b.key] - w[a.key] || a.i - b.i).map(({ key }, n) => ({ key, id: `G${n + 1}`, should: SHOULD[key], counts: `${COUNTED[key]} ${key === 'reliability' ? 'count' : 'counts'} ${w[key]}%.` }));
/** GAME: the limits of the two checks that are the same for every motor, as linesOf in contract.ts has them (a test holds them together). */
export const ROOM_MIN = 2, FIT_MIN = 0.4;
/** What the customer says about a 3D-printed case, from powder or from wire: the supplier may, or the case shall not be, with the reason. Who allows none asks for an extra strong motor, because people work beside it (NEAR). '' for an order that is made by the four usual routes and says no more. */
export const printOf = (o: Pick<Order, 'level' | 'added' | 'noPrint' | 'why'>): string => (o.noPrint ? `${NO_PRINT}: ${o.why?.print ?? 'people work beside it'}.` : o.level > 0 || o.added ? `The supplier may 3D-print the case${o.why?.print ? ` ${o.why.print}` : ''}.` : '');
const NO_PRINT = 'The case shall not be 3D-printed';
/** The names of the requirements that no line of the bench checks by that name. */
const OWN_NAMES: Partial<Record<Demand['key'], string>> = { fits: 'Width of the case', temps: 'Cold and heat', print: 'Printed case', count: 'Number of motors' };
/** A reason as a note: without its “because”, and without a full stop of its own. */
const reason = (t: string | undefined) => (t ?? '').replace(/^because /, '').replace(/\.$/, '').replace(/^[A-Z](?=[a-z]* )/, (c) => c.toLowerCase());
export function letterOf(o: Order): Letter {
  const why: Why = o.why ?? {}, x = (k: Extra['key']) => o.extra.find((e) => e.key === k)?.limit, out: Demand[] = [], may: string[] = [], has = <T,>(v: T | undefined, f: (v: T) => void) => { if (v !== undefined) f(v); };
  const put = (key: Demand['key'], shall: string, brief: string, because = why[key as keyof Why]) => { out.push({ key, id: `R${out.length + 1}`, name: OWN_NAMES[key] ?? (LINE_NAMES as Record<string, { name: string }>)[key].name, shall: tie(shall), brief: tie(brief), why: tie(reason(because)) }); };
  // what is special about this one comes first, and then what every order asks
  has(x('burnMax'), (v) => put('burnMax', `The motor shall finish its push within ${num(v)} s.`, `within ${num(v)} s`));
  has(x('burnMin'), (v) => put('burnMin', `The motor shall push for at least ${num(v)} s.`, `at least ${num(v)} s`));
  has(x('boost'), (v) => put('boost', `The motor shall start at least ${num(v)} times as hard as the push that follows.`, `at least ${num(v)} times the push that follows`));
  has(x('sustain'), (v) => put('sustain', `After the start, the push shall be at most ${num(v)} times its weakest.`, `at most ${num(v)} times its weakest push`));
  if (o.areaRatio < 9) put('area', `The burning surface inside shall grow to at most ${num(o.areaRatio)} times its smallest.`, `at most ${num(o.areaRatio)} times its smallest`, why.area ?? 'more fire gives more push');
  put('impulse', `The motor shall give a total push of at least ${num(o.impulse / 1e3)} kN·s.`, `at least ${num(o.impulse / 1e3)} kN·s`, why.impulse ?? `enough to hold up ${holdsUp(o.impulse)} for one second`);
  has(x('thrust'), (v) => put('thrust', `The motor shall push with at most ${num(v)} kN, the weight of ${holdsUp(1000 * v)}.`, `at most ${num(v)} kN`));
  const L = x('length'); put('fits', `The case shall be exactly ${num(o.od)} mm wide.`, `exactly ${num(o.od)} mm wide`, `it has to fit ${why.fits ?? 'its place'}`);
  if (L === undefined) may.push('The supplier may choose the length.'); else put('length', `The motor shall be at most ${num(L)} mm long.`, `at most ${num(L)} mm long`, '');
  has(x('tail'), (v) => put('tail', `The motor shall have a thin back end at least ${num(v)} mm long.`, `at least ${num(v)} mm long`));
  put('burst', `The motor shall hold ${num(o.burstFactor)} times the highest gas pressure inside it.`, `${num(o.burstFactor)} times the highest gas pressure`, why.burst ?? (o.burstFactor >= 1.6 ? NEAR : 'some motors come out weaker'));
  // two places, two reasons: what touches the tube, and what sits in the ring. Where less is allowed in the ring than usual, something is glued to it there
  const touch = x('skin') === undefined ? (why.heat ?? 'a hot tube is weaker') : 'a hot tube is weaker' /* what touches the motor is then the reason of the next requirement */, both = o.tRing === undefined ? touch : `${touch}${/^to /.test(touch) ? ' and ' : ', and '}${o.tRing < RING ? (why.ring ?? 'our bracket is glued to that ring') : /^to /.test(touch) ? 'the rubber seal in the ring' : 'a rubber seal sits in the ring'}`;
  put('heat', o.tRing === undefined ? `The tube round the fuel shall reach at most ${num(o.tCase)} °C.` : o.tRing === o.tCase ? `The case shall reach at most ${num(o.tCase)} °C, also at its nozzle end.` : `The case shall reach at most ${num(o.tCase)} °C round the fuel, and at its nozzle end at most ${num(o.tRing)} °C.`, o.tRing === undefined ? `at most ${num(o.tCase)} °C` : `at most ${num(o.tCase)} °C, and ${num(o.tRing)} °C at the nozzle end`, both);
  has(x('skin'), (v) => put('skin', `The outside of that tube shall reach at most ${num(v)} °C.`, `at most ${num(v)} °C`));
  has(x('ash'), (v) => put('ash', `The exhaust shall hold at most ${num(100 * v)}% fine dust.`, `at most ${num(100 * v)}% fine dust`));
  has(x('wear'), (v) => put('wear', `The gas shall widen the nozzle’s opening by at most ${num(v)}% in area.`, `at most ${num(v)}% wider`));
  put('temps', `The motor shall work at every temperature from ${deg(o.tCold)} to ${deg(o.tHot)} °C.`, `from ${deg(o.tCold)} to ${deg(o.tHot)} °C`);
  // the two checks that are the same for every motor are requirements like the others: each line of the bench has its number
  put('port', `The hole through the fuel shall have at least ${num(ROOM_MIN)} times the area of the nozzle’s opening.`, `at least ${num(ROOM_MIN)} times the nozzle’s opening`, 'the gas inside has to flow out freely');
  put('nozzle', `At the nozzle’s end the jet shall keep at least ${num(FIT_MIN)} times the pressure of the air.`, `at least ${num(FIT_MIN)} times the pressure of the air`, 'a jet that is thinner comes off the wall');
  if (o.noPrint) put('print', `${NO_PRINT}.`, 'no 3D-printed case', why.print ?? 'people work beside it'); else if (printOf(o)) may.push(printOf(o));
  put('count', `The supplier shall deliver ${o.qty > 1 ? `${o.qty.toLocaleString('en-GB')} motors` : 'one motor'}.`, o.qty > 1 ? `${o.qty.toLocaleString('en-GB')} motors` : 'one motor', why.count);
  return { who: o.text, must: out, may, goals: goalsOf(o.weights), notes: [...(why.wins ? [why.wins] : []), tie(`The customer will fire every motor once, between ${deg(o.tCold)} and ${deg(o.tHot)} °C.`)], wins: winsOf(o.weights), count: out[out.length - 1].shall };
}
/** The number of the requirement that a line of the bench belongs to, by the key of the line. */
export const reqIdOf = (o: Order): Map<string, string> => new Map(letterOf(o).must.flatMap((d) => [d.key as string, ...(d.key === 'heat' && o.tRing !== undefined ? ['ring'] : [])].map((k) => [k, d.id]))); // the case and the ring at its nozzle end are two places of one requirement
/** One requirement as it is read. `short`: its name and its number alone, where several contracts stand side by side. */
export const sayDemand = (d: Demand, short = false) => (short ? `${d.name}: ${d.brief}` : d.shall);
/** The note under a requirement: “Why: …”, or '' where the customer gives no reason. */
export const sayWhy = (d: Pick<Demand, 'why'>) => (d.why ? `Why: ${d.why}.` : '');
export const DESIGN = 'Requirements', WINS = 'Goals', NOTES = 'Notes';
/** What the four words mean, for the head of a contract and for Guide. */
export const WORDS_SAY = '“shall” is binding: the customer takes no motor that misses it. “should” is wanted, and scored.';
export function plainText(o: Order): string { const l = letterOf(o); return [o.title, l.who.join(' '), DESIGN, ...l.must.map((d) => `${d.id} ${d.name}. ${d.shall}${d.why ? ` ${sayWhy(d)}` : ''}`), ...l.may, WINS, ...l.goals.map((g) => `${g.id} ${g.should} ${g.counts}`), NOTES, ...l.notes].join('\n'); }
