// The fly-off: one competition a week, the same for everybody. Every company enters one motor, each motor carries the same plain test rocket straight up, and the highest flight wins.
// The page (src/game/flyoff.ts), the cut scene (src/game/flyoffscene.ts) and the service (service/src/flyoff.ts) all read these rules, so that neither takes the other's word. Pure: no page, no store, no clock.
// The rocket carries instruments and nothing else. Companies, rivals and motors are invented; £ and prizes are game values.
//
//   Week      classOf(week): the class of a week (case diameter, greatest length, greatest loaded mass) and its test rocket. orderOf(class): the same as the lines of a contract, for the checks. asksOf(class): the same as numbered requirements, for the card
//   Entry     checkSteps(class, design): may this motor be entered, line by line, and how it would fly. A motor passes every check that a contract's motor passes, or it is not entered
//   Flight    fly(push, rocket): height and speed over time, the moment the motor is spent, the greatest height. flightOf(...): the same from a firing of the game. heightAt, speedAt: read a flight
//   Field     RIVALS, rivalSteps(class): seven invented firms with motors of three strengths. fieldOf(entries, rivals): the companies, filled up to eight. ranked(rows): the order, with ties. stageOf(...): the eight of the cut scene
//   Bench     starterOf(class): a plain motor to begin with. standingIn(flight, others, rivals): where the motor on the bench would stand. enterKey(...): the key that enters it, and whether it is the blue one
//   Rewards   rewardOf(place): money, a patch, and what opens in the logo maker. They are for the final of a week alone: settle(store, final, now) is the only way to one
//   Race day  what the day does to the flights on paper is in raceday.ts. Here it is only carried: the body of the rocket with an entry, and how each rocket stood on paper and what happened to it with a final
//   Store     readStore(text), storeText: what a browser keeps: its entry of the week, and the finals of past weeks
//
// THE FLIGHT, as a textbook has it. The rocket goes straight up, as one point mass:  m dv/dt = F − m g − ½ ρ v |v| C_d A,  dh/dt = v.
//   F      the thrust of the motor over time, as the game fires it on the stand at 20 °C at sea level
//   m      the rocket (the same for all) and the motor, which gets lighter by the gas that has left it
//   g      9.80665 m/s², the same at every height
//   ρ      the density of the air at the height h, from the International Standard Atmosphere (three layers to 32 km, and thinning on above that as in the last of them)
//   C_d A  one drag coefficient for the whole flight, on the cross-section of the rocket's body
// On the pad the rocket stands on its rail: it does not move until the thrust is more than its weight. It is followed in steps of 0.01 s (Runge-Kutta, fourth order) to the top of its flight.
// Left out: the thrust that a nozzle gains in thin air; the rise of drag near the speed of sound; wind, the rail, and any turn away from straight up; the weakening of gravity with height (1% at 32 km);
// the heating of the nose. So a height here is good for telling two motors apart, and it is not a prediction for a real rocket.

import { TENFOLD, weekOf } from './company.ts';
import { CONTRACT, bidOf, burnBackOf, idOf, readDesign, reviewSteps, toContract, type Check, type Order, type Review } from './contract.ts';
import { letterOf, type Demand } from './contractwords.ts';
import { PROOFS, stream } from './make.ts';
import { readMark, type Mark } from './mark.ts';
import type { Firing, MotorDesign } from './motor.ts';
import { cleanName } from './naming.ts';
import { sizeMotor, type Idea } from './orders.ts';
import { HAPPENINGS, PLAIN_BODY, asBody, bodyCode, isSeed, readBody, sameBody, weatherOf, type Body, type Happening, type Weather } from './raceday.ts'; // raceday.ts reads ranked() here: neither of the two uses the other while it is being loaded

const DAY = 864e5, dayAt = (t: number) => new Date(t).toISOString().slice(0, 10), isWeek = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && dayAt(Date.parse(v)) === v && weekOf(v) === v;
/** The Monday of the week of a moment, and the moment at which that week is over. */
export const weekAt = (now: number) => weekOf(dayAt(now)), endOf = (week: string) => Date.parse(week) + 7 * DAY;
/** The Monday before a Monday. */
export const weekBefore = (week: string) => dayAt(Date.parse(week) - 7 * DAY);

// ---- the flight ----

export const G0 = 9.80665;
/** The density of the air, kg/m³, at a height in m: the International Standard Atmosphere. 1.225 at the ground, about a third of that at 11 km, a hundredth at 32 km. */
export function airDensity(h: number): number {
  const R = 287.053, z = Math.max(0, h); let T: number, p: number;
  if (z <= 11000) { T = 288.15 - 0.0065 * z; p = 101325 * (T / 288.15) ** 5.25588; } // the lowest layer gets colder by 6.5 K for each km
  else if (z <= 20000) { T = 216.65; p = 22632.1 * Math.exp((-G0 * (z - 11000)) / (R * T)); } // then it stays at −56.5 °C
  else { T = 216.65 + 0.001 * (z - 20000); p = 5474.89 * (T / 216.65) ** -34.1632; } // and gets warmer by 1 K for each km
  return p / (R * T);
}
/** The test rocket without its motor: kg, the diameter of its body in m, and its drag coefficient on that cross-section. */
export interface Rocket { mass: number; d: number; cd: number }
/** What a motor does over time: `t` s, `F` the thrust in N, `m` the mass of the motor in kg, at the same moments. After the last moment it gives nothing and weighs what it weighed then. */
export interface Push { t: number[]; F: number[]; m: number[] }
/**
 * A flight, short enough to send and to keep. `top`: the greatest height, whole m. `at`: when it is reached, s. `out`: the moment the motor is spent, s. `fast`: the greatest speed, m/s.
 * `fail`: the moment at which the motor failed in flight, s, or 0. `dt`, `h`: the height in whole m at 0, dt, 2 dt … up to the top; the last one is the top itself.
 */
export interface Flight { top: number; at: number; out: number; fast: number; fail: number; dt: number; h: number[] }
const STEP = 0.01, LONGEST = 600, MOST_POINTS = 80;
const lerp = (xs: number[], ys: number[], x: number) => { if (!xs.length || x <= xs[0]) return ys[0] ?? 0; const n = xs.length - 1; if (x >= xs[n]) return ys[n]; let i = 1; while (xs[i] < x) i++; const k = (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1); return ys[i - 1] + k * (ys[i] - ys[i - 1]); };
/**
 * Flies a rocket with a motor, straight up, to the top of its flight. `air: false`: no air at all, for the check against the textbook. `failAt`: the motor goes out at this moment, s.
 * The same numbers in always give the same flight out.
 */
export function fly(push: Push, rocket: Rocket, o: { air?: boolean; failAt?: number } = {}): Flight {
  const end = push.t.length ? push.t[push.t.length - 1] : 0, cut = o.failAt !== undefined && o.failAt < end ? Math.max(0, o.failAt) : Infinity, spent = Math.min(end, cut), area = (Math.PI * rocket.d ** 2) / 4, air = o.air !== false;
  const F = (t: number, on: boolean) => (on ? Math.max(0, lerp(push.t, push.F, Math.min(t, spent))) : 0), mass = (t: number) => rocket.mass + lerp(push.t, push.m, Math.min(t, spent));
  /** The acceleration at a moment, a height and a speed. `on`: the motor still pushes in this step. */
  const acc = (t: number, h: number, v: number, on: boolean) => { const m = mass(t), drag = air ? 0.5 * airDensity(h) * v * Math.abs(v) * rocket.cd * area : 0, a = (F(t, on) - drag) / m - G0; return h <= 0 && v <= 0 && a < 0 ? 0 : a; }; // it stands on the pad until it is pushed harder than it weighs
  /** One step of Runge-Kutta, from a height and a speed. */
  const step = (t: number, h: number, v: number, dt: number, on: boolean): [number, number] => {
    const a1 = acc(t, h, v, on), v2 = v + (dt / 2) * a1, a2 = acc(t + dt / 2, h + (dt / 2) * v, v2, on), v3 = v + (dt / 2) * a2, a3 = acc(t + dt / 2, h + (dt / 2) * v2, v3, on), v4 = v + dt * a3, a4 = acc(t + dt, h + dt * v3, v4, on);
    return [h + (dt / 6) * (v + 2 * v2 + 2 * v3 + v4), v + (dt / 6) * (a1 + 2 * a2 + 2 * a3 + a4)];
  };
  const hs: number[] = [0]; let t = 0, h = 0, v = 0, fast = 0, top = 0, at = 0;
  for (let n = 0; n < LONGEST / STEP; n++) {
    let h1: number, v1: number; const next = (n + 1) * STEP; // the moment at which the motor is spent falls inside one step: that step is taken in two parts, so that no part of it has half a push
    if (t < spent && next > spent) { [h1, v1] = step(t, h, v, spent - t, true); [h1, v1] = step(spent, Math.max(0, h1), v1, next - spent, false); } else [h1, v1] = step(t, h, v, STEP, t < spent);
    if (t >= spent && v1 <= 0) { const k = v > 0 ? v / (v - v1) : 0, here = h + k * (h1 - h) + (k * (1 - k) * STEP * (v - v1)) / 2; if (here > top) { top = here; at = t + k * STEP; } break; } // the top lies inside this step: where the speed is nought, on the parabola through both ends
    t = next; h = Math.max(0, h1); v = h <= 0 && v1 < 0 ? 0 : v1; hs.push(h); if (v > fast) fast = v; if (h > top) { top = h; at = t; }
  }
  const dt = Math.max(0.25, Math.ceil((4 * at) / MOST_POINTS) / 4), k = Math.round(dt / STEP), sent: number[] = []; for (let i = 0; i * dt < at - 1e-9; i++) sent.push(Math.round(hs[Math.min(hs.length - 1, i * k)])); sent.push(Math.round(top)); if (sent.length < 2) sent.unshift(0); // one that never left the pad
  return { top: Math.round(top), at: +at.toFixed(2), out: +spent.toFixed(2), fast: Math.round(fast), fail: cut < Infinity ? +cut.toFixed(2) : 0, dt, h: sent };
}
/** When the samples of a flight were taken, s: every `dt`, and the last one at the top. */
const whenOf = (f: Flight, i: number) => (i >= f.h.length - 1 ? f.at : i * f.dt);
/** The height of a flight at a moment, m: a smooth line through what is kept of it. After the top the rocket falls freely; that part is for the picture alone. */
export function heightAt(f: Flight, t: number): number {
  if (t <= 0) return 0; if (t >= f.at) return Math.max(0, f.top - (G0 * (t - f.at) ** 2) / 2); const n = f.h.length - 1; let i = Math.min(n - 1, Math.floor(t / f.dt)); while (i > 0 && whenOf(f, i) > t) i--;
  const t0 = whenOf(f, i), t1 = whenOf(f, i + 1), slope = (j: number) => (j <= 0 ? 0 : j >= n ? 0 : (f.h[j + 1] - f.h[j - 1]) / (whenOf(f, j + 1) - whenOf(f, j - 1))), w = t1 - t0, s = (t - t0) / (w || 1), s2 = s * s, s3 = s2 * s; // it starts from rest and ends at rest: a cubic through two heights and two speeds
  return Math.max(0, (2 * s3 - 3 * s2 + 1) * f.h[i] + (s3 - 2 * s2 + s) * w * slope(i) + (-2 * s3 + 3 * s2) * f.h[i + 1] + (s3 - s2) * w * slope(i + 1));
}
/** The speed of a flight at a moment, m/s, upwards. */
export const speedAt = (f: Flight, t: number) => (t <= 0 ? 0 : t >= f.at ? -G0 * (t - f.at) : (heightAt(f, Math.min(f.at, t + 0.05)) - heightAt(f, Math.max(0, t - 0.05))) / (Math.min(f.at, t + 0.05) - Math.max(0, t - 0.05)));
/** A flight out of anything, or null: what a service or a store says is read here, and never believed further than its numbers go. */
export function readFlight(v: unknown): Flight | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, num = (q: unknown, most: number) => (typeof q === 'number' && Number.isFinite(q) && q >= 0 && q <= most ? q : NaN), top = num(o.top, 5e6), at = num(o.at, LONGEST + 1), out = num(o.out, LONGEST + 1), fast = num(o.fast, 2e4), fail = num(o.fail, LONGEST + 1), dt = num(o.dt, 60);
  if ([top, at, out, fast, fail, dt].some(Number.isNaN) || !(dt >= 0.1) || !Array.isArray(o.h) || o.h.length < 2 || o.h.length > 4 * MOST_POINTS) return null; const h = o.h.map((q) => num(q, 5e6)); if (h.some(Number.isNaN) || (h.length - 2) * dt > at + 1e-6) return null;
  return { top: Math.round(top), at, out, fast, fail, dt, h: h.map(Math.round) };
}

// ---- the class of a week ----

/** The class of a week. `od`: the outside diameter of the case, mm. `length`: the greatest length of the motor, mm, from the front plug to the end of the nozzle. `mass`: the greatest mass of the loaded motor, kg. `least`: the push that it must give at least, N·s. */
export interface FlyClass { week: string; seed: number; od: number; length: number; mass: number; least: number; rocket: Rocket }
/** GAME: the diameters that a week can have, mm; how many diameters long the motor may be; what the hardest-packed motor of that size would weigh, as a share of a solid bar of propellant; the rocket without its motor as a share of the heaviest motor; its body against the case; its drag. */
export const DIAMETERS = [100, 120, 140, 160, 180, 200, 220, 250], SLENDER: [number, number] = [6, 9], FULL = 0.86, ROCKET = { share: 0.6, wider: 1.25, cd: 0.45 };
const seedOf = (week: string) => { if (!isWeek(week)) throw new RangeError(`"${week}" is no Monday`); return Math.floor(stream(Math.round(Date.parse(week) / DAY), 2027)() * 2 ** 31); };
/** The class of the week that begins on a Monday, the same for everybody. It takes no time: nothing is fired for it. */
export function classOf(week: string): FlyClass {
  const seed = seedOf(week), r = stream(seed, 1), od = DIAMETERS[Math.floor(r() * DIAMETERS.length)], length = Math.round((od * (SLENDER[0] + (SLENDER[1] - SLENDER[0]) * r())) / 50) * 50;
  const bar = 1750 * (Math.PI / 4) * (od / 1000) ** 2 * ((length - 1.4 * od) / 1000), mass = +(FULL * bar).toPrecision(2), least = +(0.2 * bar * 2000).toPrecision(2); // kg of a solid bar as long as the charge can be; a fifth of it at 2,000 N·s for each kg is easy to give
  return { week, seed, od, length, mass, least, rocket: { mass: +(ROCKET.share * mass).toPrecision(2), d: (ROCKET.wider * od) / 1000, cd: ROCKET.cd } };
}
/** GAME: what the checks ask of every motor, as a contract does: it holds 1.5 × its highest pressure, its case stays under 180 °C, and it is checked for a day at 0 °C and one at +40 °C. */
export const ASKS = { burstFactor: 1.5, tCase: 180, tCold: 0, tHot: 40 };
/** The class as the lines of a contract, so that a motor for the fly-off is checked by the same checks, and so that nothing is allowed here that no contract allows. It has no customer and no rival: nothing of it is ever scored. */
export const orderOf = (c: FlyClass): Order => ({ ...CONTRACT, code: `f-${c.week}`, seed: c.seed, level: 1, title: 'Weekly fly-off', text: [], why: undefined, od: c.od, qty: 80, ...ASKS, impulse: c.least, areaRatio: 9, extra: [{ key: 'length', limit: c.length }] });
/** One requirement of the class, in the form of a contract's: `key` is that of its line in the check. */
export type FlyDemand = Pick<Demand, 'id' | 'name' | 'shall' | 'why'> & { key: string };
/** The class in the form of a requirement document: what a motor shall do to be entered, in the words of a contract (contractwords.ts) and in the order of a contract, with the greatest mass, which only the fly-off asks for. */
export function asksOf(c: FlyClass): FlyDemand[] {
  const all = letterOf({ ...orderOf(c), why: { fits: 'the test rocket' } }).must.filter((d) => d.key !== 'count').flatMap(({ key, name, shall, why }) => [{ key: key === 'fits' ? 'od' : (key as string), name, shall, why }, ...(key === 'length' ? [{ key: 'mass', name: 'Weight when loaded', shall: `The motor shall weigh at most ${c.mass}\u00a0kg when loaded.`, why: 'to keep the contest fair' }] : [])]);
  return all.map((d, i) => ({ id: `R${i + 1}`, ...d }));
}
/** The two sentences of the card: what every motor does, and the goal that wins. */
export const sayClass = (c: FlyClass) => [`Every motor carries the same test rocket of ${c.rocket.mass}\u00a0kg straight up.`, 'The motor should take it as high as possible: the highest flight wins.'];

// ---- may it be entered, and how would it fly ----

/** One line of the check. `is`, `limit`: as they are shown. */
export interface Asked { key: string; label: string; is: string; limit: string; pass: boolean }
/** `fits`: every line is met, so it may be entered. `why`: in one sentence, if it may not. `lost`: the share of such motors that its own batch numbers say would be lost, 0 to 1. `flight`: how it flies if it holds. */
export interface Checked { fits: boolean; why: string; lines: Asked[]; lost: number; flight: Flight | null }
/** The motor as the fly-off takes it, or null: a motor of the class's diameter with nothing that a contract does not allow (a propellant with values of the player's own, a proof test that there is not). */
export function motorFor(c: FlyClass, v: unknown): MotorDesign | null { const d = readDesign(v); return d && d.caseOd === c.od && PROOFS.some((p) => p.factor === (d.make?.proof ?? 0)) && idOf(toContract(d, orderOf(c)).design) === idOf(d) ? d : null; }
/** What the motor does over time, out of a firing of the game: its thrust, and its mass as the gas leaves it. `loaded`: the whole motor before ignition, kg. */
export function pushOf(f: Firing, loaded: number): Push {
  const t: number[] = [], F: number[] = [], m: number[] = []; let gone = 0; f.frames.forEach((q, i) => { if (i) gone += ((q.mdot + f.frames[i - 1].mdot) / 2) * (q.t - f.frames[i - 1].t); t.push(q.t); F.push(q.F); m.push(Math.max(loaded - f.propMass, loaded - gone)); }); return { t, F, m };
}
const hashOf = (s: string) => { let v = 2166136261; for (let i = 0; i < s.length; i++) v = Math.imul(v ^ s.charCodeAt(i), 16777619) >>> 0; return v; };
/**
 * Does this motor fail in the flight of this week, and when? Its own batch numbers say what share of such motors is lost (`lost`, 0 to 1); the week draws one number for each motor, the same for everybody,
 * and the motor fails if that number is below its share. So a motor that loses one in a hundred nearly always flies, and one that loses every second motor is a gamble. Returns the moment as a share of its burn, or 0.
 */
export function failsAt(c: FlyClass, d: MotorDesign, lost: number): number { const r = stream(c.seed, hashOf(idOf(d)), 7), u = r(), when = r(); return u < lost ? 0.2 + 0.6 * when : 0; }
/** The flight of a motor that was checked. `seen`: its review against the class. */
export function flightOf(c: FlyClass, d: MotorDesign, seen: Pick<Review, 'nominal' | 'mass'>, lost: number): Flight {
  const f = seen.nominal, fails = failsAt(c, d, lost); return fly(pushOf(f, seen.mass.total), c.rocket, fails ? { failAt: fails * f.action } : {});
}
const fixed = (v: number, k = 0) => (Number.isFinite(v) ? v.toLocaleString('en-GB', { minimumFractionDigits: k, maximumFractionDigits: k }) : '–');
/** The check of a motor, in small steps for a page that must not stall (some 150 ms in all): after each firing it yields. The lines are those of a contract with the class in it, and the mass. */
export function* checkSteps(c: FlyClass, v: unknown): Generator<void, Checked> {
  const none = (why: string, lines: Asked[] = []): Checked => ({ fits: false, why, lines, lost: 0, flight: null }), raw = readDesign(v); if (!raw) return none('This is not a motor.');
  const size: Asked = { key: 'od', label: 'Case diameter', is: `${fixed(raw.caseOd)} mm`, limit: `${c.od} mm`, pass: raw.caseOd === c.od }; if (!size.pass) return none(`The class of this week is ${c.od} mm, and this motor has a case of ${fixed(raw.caseOd)} mm.`, [size]);
  const d = motorFor(c, v); if (!d) return none(raw.burn || raw.mix ? 'A propellant with values of your own stays in the sandbox. The fly-off takes the listed ones.' : 'This motor has something that no contract allows.', [size]);
  const o = orderOf(c), bb = burnBackOf(d), steps = reviewSteps(d, bb, o); let seen: Review; for (;;) { const s = steps.next(); if (s.done) { seen = s.value; break; } yield; }
  const line = (q: Check): Asked => ({ key: q.key, label: q.label, is: q.value, limit: q.limit, pass: q.pass }), mass: Asked = { key: 'mass', label: 'Mass when loaded', is: `${fixed(seen.mass.total, 1)} kg`, limit: `≤ ${c.mass} kg`, pass: seen.mass.total <= c.mass };
  const lines = [size, ...seen.checks.filter((q) => q.key === 'length').map(line), mass, ...seen.checks.filter((q) => q.key !== 'length').map(line)], bad = lines.find((q) => !q.pass); yield;
  const lost = bad ? 0 : (({ risk }) => risk.lost)(bidOf(d, o, bb).plan); if (!bad) yield;
  return { fits: !bad, why: bad ? `${bad.label}: ${bad.is}, and the class asks for ${bad.limit}.` : '', lines, lost, flight: bad || seen.nominal.burst ? null : flightOf(c, d, seen, lost) };
}
/** The same in one go, for the service and the tests. */
export function check(c: FlyClass, v: unknown): Checked { const s = checkSteps(c, v); for (;;) { const r = s.next(); if (r.done) return r.value; } }

// ---- the rivals ----

/** How strong the motor of a rival is: what share of the class it fills. */
export type Strength = 'strong' | 'fair' | 'modest';
/** An invented firm that flies in every fly-off that has room for it. Its logo is made of the logo maker's parts, like a player's. `say`: a few words about it for the ranking. */
export interface Firm { key: string; name: string; mark: Mark; say: string }
const firm = (key: string, name: string, say: string, mark: Partial<Mark>): Firm => ({ key, name, say, mark: readMark({ text: 'RM', ...mark }) });
export const FIRMS: Firm[] = [
  firm('kestrel', 'Kestrel Reach', 'Flies light and fast', { art: 'swift', shape: 'shield', fill: 'solid', hue: 228, two: 363, face: 'italic', caps: true }),
  firm('ironbark', 'Ironbark Motors', 'Thick walls, steady hands', { art: 'pine', shape: 'hex', fill: 'edge', hue: 160, two: 362, face: 'slab' }),
  firm('pellow', 'Pellow & Finch', 'A family firm since somebody’s grandfather', { text: 'PF', shape: 'round', fill: 'base', hue: 14, two: 362, face: 'roman', duo: 'step' }),
  firm('halcyon', 'Halcyon Thrust', 'New, well funded, in a hurry', { art: 'delta', shape: 'bare', fill: 'solid', hue: 196, two: 228, face: 'wide', caps: true }),
  firm('orrery', 'Orrery Works', 'Measures everything twice', { art: 'planet', shape: 'disc', fill: 'ring', hue: 270, two: 363, face: 'fine', caps: true }),
  firm('tarn', 'Tarn Valley Rocketry', 'Builds in a shed, wins now and then', { art: 'mountains', shape: 'arch', fill: 'solid', hue: 82, two: 363, face: 'plain' }),
  firm('quickmatch', 'Quickmatch', 'Burns short and bright', { art: 'lightning', shape: 'diamond', fill: 'solid', hue: 50, two: 360, face: 'heavy', caps: true }),
  firm('saltmarsh', 'Saltmarsh Propulsion', 'Slow, careful, never late', { art: 'anchor', shape: 'crest', fill: 'halves', hue: 175, two: 363, face: 'plain', caps: true }),
  firm('bellweather', 'Bellweather Aero', 'Rings a bell at every lift-off', { art: 'bell', shape: 'octagon', fill: 'solid', hue: 4, two: 363, face: 'square' }),
  firm('umber', 'Umber & Ash', 'Their smoke can be seen from the next valley', { text: 'UA', shape: 'plate', fill: 'slant', hue: 22, two: 360, face: 'stencil', duo: 'cut' }),
];
/** A rival of a week: a firm, the strength of its motor, the motor itself and its flight. */
export interface Rival { firm: Firm; strength: Strength; design: MotorDesign; flight: Flight }
/** GAME: the room for rivals in a field (a field of eight, and the player), in the order in which they are left out as more companies enter: so that a small field still has motors of all three strengths. */
export const FIELD = 8, STRENGTHS: Strength[] = ['strong', 'modest', 'fair', 'fair', 'modest', 'strong', 'fair'];
/** GAME: what share of the class's greatest mass a motor of each strength aims to fill with propellant, and the kinds of motor that such a firm builds. `p20`: the pressure at 20 °C, MPa. All of them are plain motors of the usual routes. */
const AIMS: Record<Strength, [number, number]> = { strong: [0.64, 0.68], fair: [0.5, 0.55], modest: [0.36, 0.42] }, SMALLER = 0.94, TRIES = 4;
const IDEAS: Record<Strength, Idea[]> = {
  strong: [{ caseMat: 'maraging', make: { route: 'flow' }, propellant: 'b', port: { kind: 'star', points: 6, tipD: 116, valleyD: 60 }, p20: 9.5, joint: 'thread' }, { caseMat: 'titanium', make: { route: 'weld' }, propellant: 'g', port: { kind: 'slots', slots: 8, coreD: 66, slotW: 10, slotD: 116 }, p20: 9, joint: 'thread' }, { caseMat: 'd6ac', make: { route: 'flow' }, propellant: 'b', port: { kind: 'star', points: 7, tipD: 120, valleyD: 62 }, p20: 10, joint: 'flange' }],
  fair: [{ caseMat: 'd6ac', make: { route: 'weld' }, propellant: 'a', port: { kind: 'star', points: 6, tipD: 118, valleyD: 58 }, p20: 8, joint: 'flange' }, { caseMat: 'al2219', make: { route: 'weld' }, propellant: 'a', port: { kind: 'slots', slots: 7, coreD: 70, slotW: 10, slotD: 120 }, p20: 8.5, joint: 'thread' }, { caseMat: 'd6ac', make: { route: 'flow' }, propellant: 'j', port: { kind: 'star', points: 5, tipD: 122, valleyD: 64 }, p20: 7.5, joint: 'flange' }],
  modest: [{ caseMat: 's4130', make: { route: 'weld' }, propellant: 'l', port: { kind: 'star', points: 6, tipD: 124, valleyD: 66 }, p20: 6.5, joint: 'flange' }, { caseMat: 'aluminium', make: { route: 'bar' }, propellant: 'a', port: { kind: 'slots', slots: 6, coreD: 76, slotW: 10, slotD: 126 }, p20: 6, joint: 'flange' }, { caseMat: 's4130', make: { route: 'bar' }, propellant: 'd', port: { kind: 'star', points: 5, tipD: 120, valleyD: 62 }, p20: 6, joint: 'flange' }],
};
/** The firms of a week, in the order of STRENGTHS: seven of the ten, drawn by the week. */
export function firmsOf(c: FlyClass): Firm[] { const r = stream(c.seed, 3), all = [...FIRMS]; for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; } return all.slice(0, STRENGTHS.length); }
/**
 * The seven rivals of a week, one at a time: each is sized like the rival of a contract, checked like a player's motor, and flown. It yields after each try (some 100 to 300 ms), and returns them in the order of STRENGTHS.
 * A motor that does not fit the class is tried again a little smaller, and then as another kind; in the end every firm has a motor that may be entered. The same week always gives the same seven.
 */
export function* rivalSteps(c: FlyClass): Generator<void, Rival[]> {
  const o = orderOf(c), firms = firmsOf(c), out: Rival[] = [], r = stream(c.seed, 4), nth: Partial<Record<Strength, number>> = {}, from = Math.floor(r() * 3);
  for (let i = 0; i < STRENGTHS.length; i++) {
    const strength = STRENGTHS[i], kinds = IDEAS[strength], [low, high] = AIMS[strength], share = low + (high - low) * r(), first = from + (nth[strength] = (nth[strength] ?? -1) + 1); let made: Rival | null = null; // two firms of one strength build two kinds of motor
    for (let go = 0; go < TRIES * kinds.length && !made; go++) {
      const idea = kinds[(first + Math.floor(go / TRIES)) % kinds.length], impulse = share * SMALLER ** (go % TRIES) * c.mass * 2150, d = sizeMotor(idea, { od: c.od, impulse, tCold: o.tCold, tHot: o.tHot, burstFactor: 1.04 * o.burstFactor, tCase: 0.9 * o.tCase, exit: 0.5, liner: 0.0075 * c.od }); yield;
      const seen = d && check(c, d); if (d && seen?.fits && seen.flight) made = { firm: firms[i], strength, design: d, flight: seen.flight }; yield;
    }
    if (made) out.push(made);
  }
  return out;
}
/** GAME: what share of the class's greatest mass the starter aims to fill: a little more than a modest rival does (AIMS), so that it begins ahead of two of the field and has the fair and the strong ones still to catch. The smaller ones are for a class in which the first does not fit. */
export const STARTER = [0.44, 0.41, 0.38, 0.34, 0.3, 0.27, 0.24, 0.2];
/** A plain motor of the class to begin with: one that may be entered as it is, holds in this week's flight, is not last, and leaves a lot to gain. It is sized for the days of the usual limits (−40 to +60 °C), which are harder than those
 *  of the class, so that the sandbox finds nothing wrong with it either. Null if none can be sized, which has not happened. */
export function starterOf(c: FlyClass): MotorDesign | null {
  const o = orderOf(c); let first: MotorDesign | null = null;
  for (const share of STARTER) { const d = sizeMotor(IDEAS.modest[0], { od: c.od, impulse: share * c.mass * 2150, tCold: CONTRACT.tCold, tHot: CONTRACT.tHot, burstFactor: 1.04 * o.burstFactor, tCase: 0.9 * o.tCase, exit: 0.5, liner: 0.0075 * c.od }), seen = d && check(c, d); if (d && seen?.fits && seen.flight) { if (!seen.flight.fail) return d; first ??= d; } }
  return first; // every size fails in this week's draw: the largest of them, and the bench says so
}
/** The same in one go. */
export function rivalsOf(c: FlyClass): Rival[] { const s = rivalSteps(c); for (;;) { const r = s.next(); if (r.done) return r.value; } }

// ---- the field and its order ----

/** Somebody in a field. `id`: the tag of a company, or `rival:` and the key of a firm. `at`: when it entered, ms (0 for a rival). `own`: the company of this browser.
 *  `body`: of its rocket on race day (raceday.ts), if it is known. After the race `flight` is that of the day, and `paper`, `paperPlace`, `shape`, `happened` say how high it flies on paper, its place there, what its body brings on every day, and what happened. `paint`: the code of the paint of its rocket, for the eyes alone; without one it is painted from the logo. `stands`: as the service says it, see Sent. */
export interface Row { id: string; name: string; mark: Mark; flight: Flight; at: number; rival?: true; own?: true; say?: string; paint?: string; body?: Body; paper?: number; paperPlace?: number; shape?: number; happened?: Happening[]; stands?: [day: number, paper: number] }
export interface Placed extends Row { place: number }
/** The rivals as rows. */
export const rivalRows = (all: readonly Rival[]): Row[] => all.map((q) => ({ id: `rival:${q.firm.key}`, name: q.firm.name, mark: q.firm.mark, flight: q.flight, at: 0, rival: true as const, say: q.firm.say }));
/** The field of a week: every company that entered, and as many rivals as it takes to make eight. With eight companies or more there is no rival. `rivals`: in the order of STRENGTHS. */
export const fieldOf = (entries: readonly Row[], rivals: readonly Row[]): Row[] => [...entries, ...rivals.slice(0, Math.max(0, FIELD - entries.length))];
/**
 * The order of a field. The greatest height wins. A motor that failed in flight stands behind every motor that held, whatever height it reached, and among those that failed the greater height stands first.
 * Two with the same height, to the metre, share a place, and the next place is left out: 1, 2, 2, 4. In the list the one that entered first stands first.
 */
export function ranked(rows: readonly Row[]): Placed[] {
  const all = rows.map((r) => ({ ...r, place: 0 })).sort((a, b) => (a.flight.fail ? 1 : 0) - (b.flight.fail ? 1 : 0) || b.flight.top - a.flight.top || a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  all.forEach((r, i) => { const p = all[i - 1]; r.place = p && p.flight.top === r.flight.top && !p.flight.fail === !r.flight.fail ? p.place : i + 1; }); return all;
}
/** Where a motor would stand. `near`: the company next to it: the one just ahead, or for a leader the one just behind; `by`: how far apart the two tops are, m. */
export interface Standing { place: number; of: number; top: number; fail: number; near: { name: string; by: number; ahead: boolean } | null }
/**
 * Where a motor that is on the bench would stand in the field as it is now, if it were entered at this moment. `others`: the companies that have entered; this browser's own entry is left out, because this motor would take its place.
 * `rivals`: those of the week, in the order of STRENGTHS. A motor that fails in the flight has nobody near it: it stands behind all that hold.
 */
export function standingIn(flight: Flight, others: readonly Row[], rivals: readonly Row[]): Standing {
  const all = ranked(fieldOf([...others.filter((r) => !r.own), { id: 'bench', name: 'bench', mark: readMark(null), flight, at: Number.MAX_SAFE_INTEGER, own: true }], rivals)), i = all.findIndex((r) => r.own), me = all[i], up = all[i - 1], down = all[i + 1];
  const near = flight.fail ? null : up ? { name: up.name, by: up.flight.top - flight.top, ahead: false } : down && !down.flight.fail ? { name: down.name, by: flight.top - down.flight.top, ahead: true } : null;
  return { place: me.place, of: all.length, top: flight.top, fail: flight.fail, near };
}
/** The same in a few words, for the line under a check: "7th of 8, 620 m behind Orrery Works". */
export const sayStanding = (s: Standing) => `${nth(s.place)} of ${s.of}${s.near ? (s.near.by ? `, ${metres(s.near.by)} ${s.near.ahead ? 'ahead of' : 'behind'} ${s.near.name}` : `, level with ${s.near.name}`) : ''}`;
/**
 * The key that enters the motor on the bench, once it was checked against the class. `main`: it is the next step, so it is the blue one: the motor may be entered, holds in the flight, and flies higher than the entry of this browser, if there is one.
 * `off`: it is the entry already. Null: it may not be entered.
 */
export function enterKey(v: { fits: boolean; top: number; fail: number; same: boolean; entry: number | null }): { text: string; main: boolean; off: boolean } | null {
  if (!v.fits) return null; if (v.same) return { text: 'This motor is entered', main: false, off: true };
  return { text: v.entry === null ? 'Enter this motor' : 'Enter it in place of yours', main: !v.fail && (v.entry === null || v.top > v.entry), off: false };
}
/** The rockets of the cut scene, out of a field in its order: the first eight, and the player's own among them wherever it ended: then it takes the eighth place of the picture. */
export function stageOf(all: readonly Placed[], most = FIELD): Placed[] { const top = all.slice(0, most), own = all.find((r) => r.own); return own && !top.includes(own) ? [...top.slice(0, most - 1), own] : top; }

// ---- the cut scene: who drops off when ----

/** What becomes of one rocket in the picture. `out`: the moment its motor is spent and its smoke stops, s of the flight. `drop`: the moment at which it leaves the picture. `how`: it has reached its top and tips away; its motor failed; it is far behind and still climbing; or it is the one that flies on alone. */
export interface Cue { out: number; drop: number; how: 'top' | 'fail' | 'behind' | 'wins' }
/** `end`: the flight is shown up to the top of the winner, s. `split`: up to here it is the climb, shown fast; after it the rockets reach their tops one by one, shown slowly. `cues`: one for each row. */
export interface Staging { end: number; split: number; cues: Cue[] }
/** GAME: the parts of the cut scene, in seconds on the screen: the row on the ground with the count; the climb; the last part, in which they drop off; the winner alone. The first `liftoff[0]` s of the flight take `liftoff[1]` s. */
export const SHOW = { intro: 3.6, climb: 11, last: 15, hold: 3.6, liftoff: [2, 2.6] as [number, number] }, SOON = 1.5;
/**
 * The plan of a cut scene, from the rockets in the order of their places. They drop off in that order, the last place first, so that the winner is the one left. A rocket drops off at the top of its own flight, where it has no more height to gain.
 * Where a rocket of a worse place would still climb after a better one has dropped off (a long, slow burn can do that), it leaves the picture a moment before that one instead, far below and still climbing: the order of the places is what the picture
 * has to tell. A motor that fails goes at the moment it fails. Every moment is one of the flights themselves, and the picture runs through them in one direction, so their order and the gaps between them are true.
 */
export function stagingOf(rows: readonly Pick<Placed, 'flight'>[]): Staging {
  if (!rows.length) return { end: 0, split: 0, cues: [] }; const end = Math.max(rows[0].flight.at, 1), gap = 0.02 * end, cues: Cue[] = []; let before = end, first = end;
  rows.forEach((r, i) => { const f = r.flight; if (!i) return void cues.push({ out: Math.min(f.out, end), drop: end, how: 'wins' }); if (f.fail) return void cues.push({ out: f.fail, drop: Math.min(f.fail, 0.97 * end), how: 'fail' });
    const drop = Math.max(0.2 * end, Math.min(f.at, before - gap)); before = drop; first = Math.min(first, drop); cues.push({ out: Math.min(f.out, drop), drop, how: f.at - drop <= SOON ? 'top' : 'behind' }); });
  return { end, split: Math.max(0.45 * end, Math.min(0.9 * end, first - 0.06 * end)), cues };
}
/** The moment of the flight that is on the screen `s` seconds after lift-off: the first two seconds nearly as they are, the climb fast, the last part slowly. It only ever goes forward, and ends at the top of the winner. */
export function flightTime(p: Staging, s: number): number {
  const [real, shown] = SHOW.liftoff, a = Math.min(real, 0.5 * p.split); if (s <= 0) return 0; if (s < shown) return (a * s) / shown; if (s < SHOW.climb) return a + ((p.split - a) * (s - shown)) / (SHOW.climb - shown);
  return s >= SHOW.climb + SHOW.last ? p.end : p.split + ((p.end - p.split) * (s - SHOW.climb)) / SHOW.last;
}
/** The other way round: when a moment of the flight is on the screen, in seconds after lift-off. */
export function shownAt(p: Staging, t: number): number {
  const [real, shown] = SHOW.liftoff, a = Math.min(real, 0.5 * p.split); if (t <= 0) return 0; if (t < a) return (shown * t) / a; if (t < p.split) return shown + ((SHOW.climb - shown) * (t - a)) / (p.split - a); return t >= p.end ? SHOW.climb + SHOW.last : SHOW.climb + (SHOW.last * (t - p.split)) / (p.end - p.split);
}

// ---- the rewards ----

/** What opens in the logo maker. `kind`: a pair of colours, or something that goes round the frame of a logo. `key`: of PAIRS, or of RIMS in mark.ts. */
export interface Opened { kind: 'colours' | 'rim'; key: string; name: string }
/** GAME: the colour pairs of the fly-off: the first and the second colour of a logo, #rrggbb. They are colours of a player's own, which every page and the service have always drawn. */
export const PAIRS: Record<string, { name: string; one: string; two: string }> = { 'white-gold': { name: 'White and gold', one: '#f3f1ea', two: '#b8891f' }, 'black-gold': { name: 'Black and gold', one: '#1b1e20', two: '#d4a936' }, 'champion-red': { name: 'Champion’s red', one: '#a3121e', two: '#e9c46a' } };
/** GAME: the prize money of the first three, £; what the first three open; and what the winner opens on top of it. */
export const PRIZES = [250_000, 100_000, 50_000]; // ten times those before version 8 of the contracts, as all money is
export const PODIUM_OPENS: Opened[] = [{ kind: 'colours', key: 'white-gold', name: PAIRS['white-gold'].name }];
export const WINNER_OPENS: Opened[] = [{ kind: 'colours', key: 'black-gold', name: PAIRS['black-gold'].name }, { kind: 'colours', key: 'champion-red', name: PAIRS['champion-red'].name }, { kind: 'rim', key: 'laurel', name: 'Laurel wreath' }, { kind: 'rim', key: 'stars', name: 'Ring of stars' }, { kind: 'rim', key: 'ribbon', name: 'Champion’s ribbon' }];
/** What a place in a final brings. Everyone who entered gets the patch of the fly-off; the first three get money and a pair of colours; the winner gets the trophy and the rest. */
export const rewardOf = (place: number): { prize: number; opens: Opened[] } => ({ prize: place >= 1 && place <= 3 ? PRIZES[place - 1] : 0, opens: place === 1 ? [...PODIUM_OPENS, ...WINNER_OPENS] : place >= 1 && place <= 3 ? [...PODIUM_OPENS] : [] });
/** A place in words: 1st, 2nd, 3rd, 11th, 22nd. */
export const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
/** A height as it is shown: 12,340 m. */
export const metres = (m: number) => `${Math.round(m).toLocaleString('en-GB')} m`;

// ---- what a browser keeps ----

export const FLYOFF_KEY = 'refdb-motor-flyoff';
/** The motor that this browser has entered. `code`: the design as a short text (community.ts). `at`: when, ms. `sent`: the service has it. `top`: what it reached when it was checked here, m. `body`: of its rocket on race day; without one it is the plain one. `told`: the body that the service has said it has. `paint`: the code of its paint, and `worn`: the paint that the service has said it has ('' for none).
 *  `doubt`: something was sent this week and no answer has come: the service may have it, or not. */
export interface Entry { week: string; code: string; at: number; sent?: true; top: number; body?: Body; told?: Body; paint?: string; worn?: string; doubt?: true }
/** What race day adds to a rocket of a final: its body, its height and its place on paper, what the body brings on every day, and what happened to it. All of them, or none in a final of before race day. */
export interface OnTheDay { body?: Body; paper?: number; paperPlace?: number; shape?: number; happened?: Happening[] }
/** One rocket of a final as it is kept, so that the cut scene can be played again. */
export interface KeptRow extends OnTheDay { id: string; name: string; mark: Mark; paint?: string; place: number; flight: Flight; rival?: true; own?: true }
/** The final of a week that this browser was in. `of`: how many flew. `prize`: £, that went to the accounts. `rows`: the rockets of its cut scene. `seen`: the player has watched it, or closed its notice.
 *  With a race day, `place` and `top` are those of the day, and `race` says the rest: the seed and the weather, the player's own place and height on paper, and the company whose motor was the best on paper, with its height there and its place on the day. */
export interface Final { week: string; place: number; of: number; top: number; prize: number; rows: KeptRow[]; seen?: true; race?: { seed: string; weather: Weather; paper: number; paperPlace: number; best: Best } }
export interface Best { name: string; mark: Mark; paper: number; place: number; own?: true }
/** `key`: the random secret of this browser for the service: only it can replace its entry. */
export interface Store { key: string; entry: Entry | null; finals: Final[] }
export const KEPT_FINALS = 26, REPLAYS = 6;
const text = (v: unknown, most: number) => (typeof v === 'string' ? v.slice(0, most) : '');
const isCount = (v: unknown, most: number): v is number => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= most;
/** What race day adds to a row, out of anything: all of it, or nothing. */
const readDay = (o: Record<string, unknown>): OnTheDay => { if (!isCount(o.paper, 5e6) || !isCount(o.paperPlace, 1e6) || !Array.isArray(o.happened)) return {}; return { body: readBody(o.body), paper: o.paper, paperPlace: o.paperPlace, shape: typeof o.shape === 'number' && Math.abs(o.shape) <= 1 ? o.shape : 0, happened: o.happened.slice(0, 6).flatMap((v): Happening[] => { const q = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>; return typeof q.key === 'string' && Object.hasOwn(HAPPENINGS, q.key) && typeof q.t === 'number' && q.t >= 0 && q.t <= LONGEST && typeof q.gain === 'number' && Math.abs(q.gain) <= 1 ? [{ t: q.t, key: q.key, gain: q.gain }] : []; }) }; };
const readRace = (v: unknown): Final['race'] | undefined => { const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, b = (o.best && typeof o.best === 'object' ? o.best : {}) as Record<string, unknown>, name = cleanName(b.name); return isSeed(o.seed) && (o.weather === 'calm' || o.weather === 'breezy' || o.weather === 'gusty') && isCount(o.paper, 5e6) && isCount(o.paperPlace, 1e6) && name && isCount(b.paper, 5e6) && isCount(b.place, 1e6) ? { seed: o.seed, weather: o.weather, paper: o.paper, paperPlace: o.paperPlace, best: { name, mark: readMark(b.mark), paper: b.paper, place: b.place, ...(b.own === true ? { own: true as const } : {}) } } : undefined; };
/** The code of a paint (rocketpaint.ts), or undefined. Only its form is looked at here; what it means is for whoever draws it, and nothing in a flight or a race reads it. */
export const readCoat = (v: unknown): string | undefined => (typeof v === 'string' && /^[0-9a-z.-]{1,48}$/.test(v) ? v : undefined);
const coatOf = (v: unknown): { paint?: string } => { const paint = readCoat(v); return paint ? { paint } : {}; };
const readRow = (v: unknown): KeptRow | null => { const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, flight = readFlight(o.flight), id = text(o.id, 40), name = cleanName(o.name); return flight && id && name && Number.isInteger(o.place) && (o.place as number) >= 1 ? { id, name, mark: readMark(o.mark), ...coatOf(o.paint), place: o.place as number, flight, ...(o.rival === true ? { rival: true as const } : {}), ...(o.own === true ? { own: true as const } : {}), ...readDay(o) } : null; };
/** What a browser keeps, out of anything. It never throws; what cannot be read is left out. */
export function readStore(textIn: string | null | undefined): Store {
  let v: unknown; try { v = JSON.parse(textIn ?? ''); } catch { v = null; } const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>, e = (o.entry && typeof o.entry === 'object' ? o.entry : null) as Record<string, unknown> | null, whole = (q: unknown, most: number) => (typeof q === 'number' && Number.isFinite(q) && q >= 0 && q <= most ? Math.round(q) : -1);
  const entry: Entry | null = e && isWeek(e.week) && typeof e.code === 'string' && /^[\w-]{1,4000}$/.test(e.code) && whole(e.at, 2.5e14) >= 0 ? { week: e.week, code: e.code, at: whole(e.at, 2.5e14), ...(e.sent === true ? { sent: true as const } : {}), top: Math.max(0, whole(e.top, 5e6)), ...(asBody(e.body) ? { body: asBody(e.body)! } : {}), ...(asBody(e.told) ? { told: asBody(e.told)! } : {}), ...coatOf(e.paint), ...(readCoat(e.worn) ? { worn: readCoat(e.worn)! } : {}), ...(e.doubt === true ? { doubt: true as const } : {}) } : null, finals: Final[] = [];
  for (const q of Array.isArray(o.finals) ? o.finals.slice(0, 200) : []) { const f = (q && typeof q === 'object' ? q : {}) as Record<string, unknown>, race = readRace(f.race), place = whole(f.place, 1e6), of = whole(f.of, 1e6), top = whole(f.top, 5e6), prize = whole(f.prize, 1e7); if (!isWeek(f.week) || place < 1 || of < place || top < 0 || prize < 0 || finals.some((x) => x.week === f.week)) continue; finals.push({ week: f.week, place, of, top, prize: prize === rewardOf(place).prize || TENFOLD * prize === rewardOf(place).prize ? rewardOf(place).prize : 0, /* a prize from before version 8 was a tenth of it, and is read as today's */ rows: (Array.isArray(f.rows) ? f.rows.slice(0, FIELD) : []).flatMap((r) => readRow(r) ?? []), ...(f.seen === true ? { seen: true as const } : {}), ...(race ? { race } : {}) }); }
  return { key: /^[0-9a-f]{32}$/.test(text(o.key, 32)) ? text(o.key, 32) : '', entry, finals: finals.sort((a, b) => (a.week < b.week ? 1 : -1)).slice(0, KEPT_FINALS) };
}
/** The store as text. The rockets of the last few finals are kept for a replay; older finals keep their place and their prize. */
export const storeText = (s: Store) => JSON.stringify({ v: 1, key: s.key, entry: s.entry, finals: s.finals.slice(0, KEPT_FINALS).map((f, i) => (i < REPLAYS ? f : { ...f, rows: [] })) }, (k, v) => ((k === 'body' || k === 'told') && asBody(v) ? bodyCode(asBody(v)!) : v));
/** A motor is entered for the week of `now`, in place of the one before. The body and the paint of the rocket stay as they were chosen. The service may still have the one before, until it has answered to this one. */
export const withEntry = (s: Store, code: string, top: number, now: number, sent = false): Store => { const was = entryNow(s, now); return { ...s, entry: { week: weekAt(now), code, at: now, top: Math.round(top), ...(sent ? { sent: true as const } : {}), ...(was?.body ? { body: was.body } : {}), ...(was?.told ? { told: was.told } : {}), ...(was?.paint ? { paint: was.paint } : {}), ...(was?.worn ? { worn: was.worn } : {}), ...(was && mayHave(was) ? { doubt: true as const } : {}) } }; };
/** Another body for the rocket of the entry of the running week. */
export const withBody = (s: Store, body: Body, now: number): Store => (entryNow(s, now) ? { ...s, entry: { ...s.entry!, body } } : s);
/** The same for its paint: a code, or nothing for the paint that is made from the logo. */
export const withPaint = (s: Store, paint: string | undefined, now: number): Store => { if (!entryNow(s, now)) return s; const { paint: _, ...e } = s.entry!; return { ...s, entry: { ...e, ...coatOf(paint) } }; };
export const bodyOf = (e: Entry | null): Body => e?.body ?? PLAIN_BODY;
/** The service has still to be told of this entry, of its body or of its paint. A service from before them takes the motor and never says that it has them: then they are sent again later, when there is one that does. */
export const unsent = (e: Entry) => !e.sent || !!e.doubt || !sameBody(bodyOf(e), e.told ?? PLAIN_BODY) || (e.paint ?? '') !== (e.worn ?? '');
/** The service has something of this browser for the week, or may have it: then it must hear of it when the entry is taken back, and its word on the final is waited for. */
export const mayHave = (e: Entry) => !!(e.sent || e.doubt);
/** An entry goes out. It is written down before the answer comes, because a telephone can lose the answer after the service has taken the body: the body that the player then goes back to would else never be sent. */
export const sending = (s: Store, e: Entry): Store => (s.entry?.code === e.code && s.entry.week === e.week ? { ...s, entry: { ...s.entry, doubt: true } } : s);
/** The service has taken what was sent: the motor, and the body and the paint that it says it has (none, if it is from before them; '' is a rocket without a paint of its own). Unless the player has entered another motor meanwhile. */
export const taken = (s: Store, sent: Entry, body: unknown, paint?: unknown): Store => { if (s.entry?.code !== sent.code || s.entry.week !== sent.week) return s; const { doubt: _, worn, ...e } = s.entry, now = paint === '' ? undefined : readCoat(paint) ?? worn; return { ...s, entry: { ...e, sent: true, ...(asBody(body) ? { told: asBody(body)! } : {}), ...(now ? { worn: now } : {}) } }; };
/** The entry of this browser that still flies "so far": that of the running week. */
export const entryNow = (s: Store, now: number): Entry | null => (s.entry && s.entry.week === weekAt(now) ? s.entry : null);
/** The week whose final this browser is still owed: it entered, the week is over, and no final of it is kept. Null if there is none. An entry of long ago is owed nothing: only the last week can still be settled. */
export const owed = (s: Store, now: number): string | null => (s.entry && endOf(s.entry.week) <= now && !s.finals.some((f) => f.week === s.entry!.week) ? s.entry.week : null);
/**
 * The final of a week is written down, and with it the reward. This is the only way to a reward: it takes a field in its order with the player's own rocket in it, and a week that is over.
 * A run "so far" is never settled: before the end of its week this returns the store as it was. A week that is settled already stays as it was settled.
 * `seed`: that of the race day, if the week had one: then `all` is the field as raceField() of raceday.ts gives it back, and the places, the heights and the prize are those of the day.
 * `count`: how many companies entered, if that is more than the service sent.
 */
export function settle(s: Store, week: string, all: readonly Placed[], now: number, seed?: string, count = 0): Store {
  const own = all.find((r) => r.own); if (!own || !isWeek(week) || now < endOf(week) || s.finals.some((f) => f.week === week)) return s;
  const rows = stageOf(all).map((r): KeptRow => ({ id: r.id, name: r.name, mark: r.mark, ...coatOf(r.paint), place: r.place, flight: r.flight, ...(r.rival ? { rival: true as const } : {}), ...(r.own ? { own: true as const } : {}), ...(r.paper ? { body: r.body, paper: r.paper, paperPlace: r.paperPlace, shape: r.shape, happened: r.happened } : {}) })), best = all.find((r) => r.paperPlace === 1);
  const race = seed && best && own.paper && own.paperPlace ? { seed, weather: weatherOf(week, seed), paper: own.paper, paperPlace: own.paperPlace, best: { name: best.name, mark: best.mark, paper: best.paper!, place: best.place, ...(best.own ? { own: true as const } : {}) } } : undefined;
  return { ...s, entry: s.entry?.week === week ? null : s.entry, finals: [{ week, place: own.place, of: Math.max(all.length, count, own.place), top: own.flight.top, prize: rewardOf(own.place).prize, rows, ...(race ? { race } : {}) }, ...s.finals].sort((a, b) => (a.week < b.week ? 1 : -1)).slice(0, KEPT_FINALS) };
}
/** The player has seen the final of a week. */
export const seenFinal = (s: Store, week: string): Store => ({ ...s, finals: s.finals.map((f) => (f.week === week ? { ...f, seen: true as const } : f)) });
/** All the prize money of the finals, £: it stands in the accounts of the company. */
export const prizesOf = (s: Store) => s.finals.reduce((sum, f) => sum + f.prize, 0);
/** What the achievements read: how many finals this browser was in, and its best place in one (0 if none). */
export const standingOf = (s: Store) => ({ finals: s.finals.length, best: s.finals.reduce((b, f) => (b && b <= f.place ? b : f.place), 0) });
/** Everything that the finals have opened for the logo maker. */
export const openedBy = (s: Store): Opened[] => { const best = standingOf(s).best; return best ? rewardOf(best).opens : []; };

// ---- what the service says ----

/** One company of a field as the service sends it. `tag`: the public tag of its browser's key. The motor itself is not sent: nobody copies one while its week still runs. `flight`: always the one on paper. `paint`: the code of its paint, which everybody may see at any time.
 *  `body`: the code of its body (raceday.ts), in the final of a week with a race day, and never before. `stands`: its place on the day and on paper, in a final of more companies than are sent. */
export interface Sent { tag: string; name: string; mark: Mark; flight: Flight; at: number; paint?: string; body?: string; stands?: [day: number, paper: number] }
/** The field of a week. `count`: how many companies entered. `rows`: the best of them, at most MOST_SENT, the highest first. `mine`: the row of the browser that asked, if it is further down. `final`: the week is over, and nothing changes any more.
 *  `seed`: of the race day, in a final alone: with it and the bodies every page flies the same race (raceday.ts). The rows are then the best of the day, and `best` is the best motor on paper, if it is not among them. */
export interface Listing { week: string; ends: number; count: number; rows: Sent[]; mine?: Sent; final: boolean; seed?: string; best?: Sent }
export const MOST_SENT = 50;
const readSent = (v: unknown, final: boolean): Sent | null => { const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, flight = readFlight(o.flight), name = cleanName(o.name), tag = text(o.tag, 12); return flight && name && /^[0-9a-f]{12}$/.test(tag) ? { tag, name, mark: readMark(o.mark), flight, at: typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : 0, ...coatOf(o.paint), ...(final && asBody(o.body) ? { body: bodyCode(asBody(o.body)!) } : {}), ...(final && Array.isArray(o.stands) && isCount(o.stands[0], 1e6) && isCount(o.stands[1], 1e6) ? { stands: [o.stands[0], o.stands[1]] as [number, number] } : {}) } : null; };
/** A listing out of whatever the service says, or null. A row with something wrong in it is left out whole. */
export function readListing(v: unknown): Listing | null {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>; if (!isWeek(o.week) || !Array.isArray(o.rows)) return null; const final = o.final === true, rows = o.rows.slice(0, MOST_SENT).flatMap((r) => readSent(r, final) ?? []), mine = readSent(o.mine, final), best = final ? readSent(o.best, final) : null;
  return { week: o.week, ends: endOf(o.week), count: typeof o.count === 'number' && o.count >= rows.length ? Math.round(o.count) : rows.length, rows, ...(mine ? { mine } : {}), final, ...(final && isSeed(o.seed) ? { seed: o.seed } : {}), ...(best ? { best } : {}) };
}
/** The rows of a listing as rows of a field. `tag`: of this browser, whose row is marked as its own. */
export const sentRows = (l: Listing, tag: string): Row[] => [l.mine, l.best].reduce<Sent[]>((all, q) => (q && !all.some((r) => r.tag === q.tag) ? [...all, q] : all), l.rows).map((r) => ({ id: r.tag, name: r.name, mark: r.mark, flight: r.flight, at: r.at, ...coatOf(r.paint), ...(r.tag === tag ? { own: true as const } : {}), ...(r.body ? { body: readBody(r.body) } : {}), ...(r.stands ? { stands: r.stands } : {}) }));
/** GAME: how often a browser, a line of the network and everyone together may enter or replace a motor in one day. A motor is checked and flown by the service each time, which takes it a moment. */
export const A_DAY = { browser: 12, line: 150, all: 2400 };
/** GAME: how often in one day another body or paint alone may be sent. It costs no check and no flight, but each is written down. `line`: a class of 20 behind one line, who all use up their own. */
export const BODIES_A_DAY = { browser: 25, line: 500, all: 1300 };
/** How long the hand has to rest before a change of body or paint is sent, ms, after `n` sendings of this visit: 5 s, and from the third on twice as long each time, up to two minutes. Somebody who looks at each colour for some seconds would else use up the day in a few minutes; when a window or the page closes, what waits is sent at once. `left`: ms until the week ends; what waits goes out twenty seconds before that at the latest, also if nobody closes anything. */
export const restFor = (n: number, left = Infinity) => Math.max(5000, Math.min(120_000, 5000 * 2 ** Math.max(0, n - 2), left - 20_000));
