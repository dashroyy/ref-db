// What a contract says, in words that somebody understands who knows nothing about rocket motors. Every contract is written after one pattern: who wants the motor and what for (at most two short sentences), then
// “Design a motor that …” with one point for each demand, then what wins the job, and how many motors there are to make. Customers and uses are invented, and all of them are peaceful.
//
//   USES              the three uses of each kind of drawn order (BRIEFS in orders.ts): title, text, and why the customer asks for what it asks
//   letterOf(order)   the whole contract in this pattern. Every number in it comes from the order itself, so the words and the lines cannot differ
//   plainText(order)  the same as plain text, for a screen reader, a test, or whoever wants to read it without the page
//
// The rules for all of it, which a test holds (game-plainwords.test.ts): no word of the trade, at most about 16 words a sentence, and no text longer than a glance. The names of the lines are in linenames.ts.

import type { Extra, Order, Weights } from './contract.ts';
import type { BriefKey } from './orders.ts';
import { LINE_NAMES } from './linenames.ts';

/** The points of a contract that can have a reason. `fits`: what the motor has to fit into, after “fits”. `wins`: a sentence of its own under what wins the job. `count`: another one after the number of motors. `print`: the end of what is said about a 3D-printed case; the reason, if the customer takes none. All others are the end of a sentence: “because …”, “so that …”. */
export type Why = Partial<Record<Extra['key'] | 'impulse' | 'area' | 'burst' | 'temps' | 'heat' | 'fits' | 'wins' | 'count' | 'print', string>>;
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
    ['Slow burner for a heat test', ['We blow hot gas over a piece of material and see what it stands.', 'Your motor makes that gas.'], { ...GAS, burnMin: 'because the piece must get hot right through' }]),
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
/** One demand. `lead` is read alone by somebody in a hurry, and `say` has the number. `why`: the reason of this customer, or ''. The key is that of the line, `fits` for the size and `temps` for the days. */
export interface Demand { key: Extra['key'] | 'impulse' | 'area' | 'burst' | 'heat' | 'fits' | 'temps'; lead: string; say: string; why: string; /** The number alone, for a list of several contracts side by side. */ brief?: string }
export interface Letter { who: string[]; must: Demand[]; /** Whether the case may be 3D-printed, or '' where the order says nothing about it. */ print: string; /** The checks that no customer asks for by name. */ basic: string; wins: string[]; count: string }

/** A number stays on one line with its unit, and with the sign in front of it. */
const tie = (t: string) => t.replace(/(\d) (?=(?:mm|s|m|kg|kN|MPa|°C|days|times|tonnes|kilograms|motors)(?![a-z]))/g, '$1\u00a0');
const num = (v: number) => (+v.toFixed(4)).toLocaleString('en-GB', { maximumFractionDigits: 4 }), deg = (t: number) => `${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(t)}`;
/** What such a push would hold up for one second, rounded down to two figures: something to imagine for kN·s. */
export const holdsUp = (impulse: number) => { const kg = impulse / 9.80665, v = kg >= 1000 ? kg / 1000 : kg, step = 10 ** (Math.floor(Math.log10(v)) - 1), two = +(Math.floor(v / step + 1e-9) * step).toFixed(2); return kg >= 1000 ? `${num(two)} ${two === 1 ? 'tonne' : 'tonnes'}` : `${num(two)} kilograms`; };
const list = (all: string[]) => (all.length < 2 ? all[0] ?? '' : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`);
const MOST: Record<keyof Weights, string> = { mass: 'the lightest motor', cost: 'the lowest cost', days: 'the earliest delivery', reliability: 'the fewest failed motors' }, THEN: Record<keyof Weights, string> = { mass: 'a light motor', cost: 'a low cost', days: 'an early delivery', reliability: 'few failed motors' };
/** What wins the job, out of the weights of the customer: what counts most, and then the rest in its order. */
export function winsOf(w: Weights): string[] {
  const keys = (Object.keys(MOST) as (keyof Weights)[]).sort((a, b) => w[b] - w[a]), top = keys.filter((k) => w[k] === w[keys[0]]), rest = keys.filter((k) => !top.includes(k));
  const next = rest.filter((k) => w[k] === w[rest[0]]), last = rest.filter((k) => !next.includes(k)), few = (keys: (keyof Weights)[]) => list(keys.map((k) => THEN[k])), big = (s: string) => s[0].toUpperCase() + s.slice(1);
  // the rest in its order, and it is said which of them count the same
  const then = rest.length < 2 ? `After that, ${few(rest)}.` : !last.length ? `The other ${rest.length === 2 ? 'two' : 'three'} count the same: ${few(rest)}.` : last.length > 1 && w[last[0]] !== w[last[1]] || rest.length === 2 ? `After that, in this order: ${few(rest)}.` : `After that, ${few(next)}. ${big(few(last))} count${last.length > 1 || last[0] === 'reliability' ? '' : 's'} least.`;
  return !rest.length ? [`All four count the same: ${list(keys.map((k) => THEN[k]))}.`] : [`Above all, ${list(top.map((k) => MOST[k]))}.`, then];
}
/** What the customer says about a 3D-printed case, from powder or from wire: yes, or no with the reason. Who gives none asks for an extra strong motor, because people work beside it (NEAR). '' for an order that is made by the four usual routes and says no more. */
export const printOf = (o: Pick<Order, 'level' | 'added' | 'noPrint' | 'why'>): string => (o.noPrint ? `No 3D-printed case: ${o.why?.print ?? 'people work beside it'}.` : o.level > 0 || o.added ? `You may 3D-print the case${o.why?.print ? ` ${o.why.print}` : ''}.` : '');
export function letterOf(o: Order): Letter {
  const why: Why = o.why ?? {}, x = (k: Extra['key']) => o.extra.find((e) => e.key === k)?.limit, out: Demand[] = [], put = (key: Demand['key'], lead: string, say: string, reason = why[key as keyof Why], brief?: string) => { out.push({ key, lead, say: tie(say), why: tie(key === 'fits' ? '' : (reason ?? '')), ...(brief ? { brief: tie(brief) } : {}) }); }, has = <T,>(v: T | undefined, f: (v: T) => void) => { if (v !== undefined) f(v); };
  // what is special about this one comes first, and then what every order asks
  has(x('burnMax'), (v) => put('burnMax', 'pushes short and hard', `all over within ${num(v)} s`));
  has(x('burnMin'), (v) => put('burnMin', 'pushes for a long time', `at least ${num(v)} s`));
  has(x('boost'), (v) => put('boost', 'starts hard', `at least ${num(v)} times the push that follows`));
  has(x('sustain'), (v) => put('sustain', 'then pushes fairly steadily', `from then on, at most ${num(v)} times its weakest push`));
  if (o.areaRatio < 9) put('area', 'pushes evenly', `the burning surface inside grows to at most ${num(o.areaRatio)} times its smallest`, why.area ?? 'because more fire gives more push');
  put('impulse', 'gives enough push', `at least ${num(o.impulse / 1e3)} kN·s`, why.impulse ?? `enough to hold up ${holdsUp(o.impulse)} for one second`);
  has(x('thrust'), (v) => put('thrust', 'never pushes too hard', `at most ${num(v)} kN, the weight of ${holdsUp(1000 * v)}`, why.thrust, `at most ${num(v)} kN`));
  const L = x('length'); put('fits', `fits ${why.fits ?? 'its place'}`, `exactly ${num(o.od)} mm wide${L === undefined ? '; you choose the length' : `, at most ${num(L)} mm long`}`);
  has(x('tail'), (v) => put('tail', 'has a slim tail', `a thin back end, at least ${num(v)} mm long`));
  put('burst', o.burstFactor >= 1.6 ? 'is extra strong' : 'is strong enough', `it can hold ${num(o.burstFactor)} times the highest gas pressure inside`, why.burst ?? (o.burstFactor >= 1.6 ? NEAR : 'because some motors come out weaker'));
  put('heat', o.tCase >= 200 ? 'may have a hot case' : 'keeps its case cool', `${o.tCase >= 200 ? 'up to' : 'at most'} ${num(o.tCase)} °C in the tube round the fuel`, x('skin') === undefined ? why.heat : 'because a hot tube is weaker' /* what touches the motor is then the reason of the next line */, `${o.tCase >= 200 ? 'up to' : 'at most'} ${num(o.tCase)} °C`);
  has(x('skin'), (v) => put('skin', 'stays cool outside', `at most ${num(v)} °C on the outside of that tube`, why.skin, `at most ${num(v)} °C`));
  has(x('ash'), (v) => put('ash', 'makes little smoke', `at most ${num(100 * v)}% of its exhaust is fine dust`));
  has(x('wear'), (v) => put('wear', v > 10 ? 'wears its nozzle slowly' : 'wears its nozzle little', `the gas widens its opening by at most ${num(v)}% in area`));
  put('temps', o.tHot <= 0 ? 'works in the cold' : 'works in cold and heat', `at any temperature from ${deg(o.tCold)} to ${deg(o.tHot)} °C`, why.temps, `from ${deg(o.tCold)} to ${deg(o.tHot)} °C`);
  return { who: o.text, must: out, print: printOf(o), basic: `Two checks are the same for every motor. “${LINE_NAMES.port.name}”: the gas inside can flow out freely. “${LINE_NAMES.nozzle.name}”: the opening at the back has the right size for the jet of gas.`, wins: [...winsOf(o.weights), ...(why.wins ? [why.wins] : [])], count: tie(`We need ${o.qty > 1 ? `${o.qty} motors` : 'one motor'}.${why.count ? ` ${why.count}` : ''}`) };
}
/** One demand as a sentence. `short`: without the reason, where several contracts stand side by side. */
export const sayDemand = (d: Demand, short = false) => (short ? d.brief ?? d.say : `${d.say}${d.why ? `, ${d.why}` : ''}`);
export const DESIGN = 'Design a motor that …', WINS = 'What wins the job';
export function plainText(o: Order): string { const l = letterOf(o); return [o.title, l.who.join(' '), DESIGN, ...l.must.map((d) => `• ${d.lead}: ${sayDemand(d)}`), `• ${l.basic}`, ...(l.print ? [l.print] : []), `${WINS}: ${l.wins.join(' ')}`, l.count].join('\n'); }
