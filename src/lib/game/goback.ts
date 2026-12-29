// What the player had before. A choice can take more along than itself: a metal that cannot be welded takes the route of the case, another port its sizes. Whoever goes back to the
// option of before expects the motor of before, not one that only looks like it. And an offer that speaks of the last change has to know that the hand made it.
// All of it hangs on the designs themselves, so it stays right with Undo and Redo, which put the same ones on the bench again. Nothing of it is part of a design, a link or an order.
import type { Credit } from './community.ts';
import { setField } from './contract.ts';
import { sameDesign } from './link.ts';
import { ROUTES, LOOKS, addedFor, makeOf, routesFor, type Make } from './make.ts';
import type { MotorDesign } from './motor.ts';
import type { Ask } from './helper.ts';
import { PART_NAMES, wordsOf, type Choice } from './options.ts';

/** From this step on the length of the motor often no longer fits its diameter: a tenth. */
const STEP = Math.log(1.1) - 1e-9;
/** `d` is `was` with another diameter and nothing else that a hand has moved. The nozzle follows the diameter or stays, as the player likes. */
const onlyWider = (was: MotorDesign, d: MotorDesign) => was.caseOd !== d.caseOd && [true, false].some((steady) => sameDesign(setField(was, 'caseOd', d.caseOd, true, steady), d));
/** The motor from which the diameter alone was changed, in one step or several, up to the one on the bench. Null if the last step did anything else, such as open another motor, or if the change is small. `past`: what Undo brings back, the newest last. */
export function widerFrom(past: readonly MotorDesign[], d: MotorDesign): MotorDesign | null {
  let from = d; for (let i = past.length - 1; i >= 0 && onlyWider(past[i], from); i--) from = past[i];
  return Math.abs(Math.log(d.caseOd / from.caseOd)) >= STEP ? from : null;
}

const KEYS = ['route', 'look', 'proof', 'charge', 'hip'] as const, body = ({ name: _n, paint: _p, ...d }: MotorDesign) => d as MotorDesign;
/** Which motor came from which. */
export function makeMemory() {
  const came = new WeakMap<MotorDesign, { from: MotorDesign; key: string }>(), wish = new WeakMap<MotorDesign, Make>(), asks = new WeakMap<MotorDesign, Ask>(), afters = new WeakMap<MotorDesign, Credit>(), seen = new WeakSet<MotorDesign>();
  const wants = (d: MotorDesign, m: Make) => { const now = makeOf(d); if (KEYS.some((k) => m[k] !== now[k])) wish.set(d, m); };
  /** How the player wants it made: as it is, but for what a material has forced since. */
  const makeFor = (d: MotorDesign): Make => wish.get(d) ?? makeOf(d);
  const asked = (from: MotorDesign, d: MotorDesign) => { const q = asks.get(from); if (q) asks.set(d, q); const c = afters.get(from); if (c) afters.set(d, c); };
  return {
    makeFor, /** Another motor altogether: nothing of the one before it goes on. */ start(d: MotorDesign) { seen.add(d); },
    /** The question to the design helper that this motor, or the draft it began as, is an answer to. */
    ask: (d: MotorDesign) => asks.get(d) ?? null, askFor(d: MotorDesign, q: Ask | null) { if (q) asks.set(d, q); else asks.delete(d); },
    /** Whose motor this one began as, if it is a copy from the community (community.ts). The line goes along to every motor that is made of it, like the question above. */
    after: (d: MotorDesign) => afters.get(d) ?? null, afterFor(d: MotorDesign, c: Credit | null) { if (c) afters.set(d, c); else afters.delete(d); },
    /** `d` came out of the list of a choice while `from` was on the bench. */
    took(from: MotorDesign, d: MotorDesign, key: string) { seen.add(from); if (seen.has(d)) return; seen.add(d); asked(from, d); came.set(d, { from, key }); if (from.make || wish.has(from) || !routesFor(d.caseMat ?? 'd6ac').includes(makeOf(from).route)) wants(d, makeFor(from)); /* the usual way of a metal is no wish of the player */ },
    /** `d` came from `from` in any other way. What the player chose for the making counts from now on, and what a material forced does not. */
    changed(from: MotorDesign, d: MotorDesign) {
      seen.add(from); if (seen.has(d)) return; seen.add(d); asked(from, d); if (from.caseMat !== d.caseMat) return;
      const a = makeOf(from), b = makeOf(d); wants(d, { ...makeFor(from), ...Object.fromEntries(KEYS.filter((k) => a[k] !== b[k]).map((k) => [k, b[k]])) }); if (came.has(from) && sameDesign(body(from), body(d))) came.set(d, came.get(from)!); // another name or paint
    },
    /** The motor that the player had with this option, if nothing but this choice has changed since. It keeps the name and the paint of now. */
    before(d: MotorDesign, c: Choice, v: string): MotorDesign | null {
      for (let q = came.get(d); q && q.key === c.key; q = came.get(q.from)) if (c.now(q.from) === v) { if (q.from.name === d.name && q.from.paint === d.paint) return q.from; const e = body(q.from); if (d.name !== undefined) e.name = d.name; if (d.paint !== undefined) e.paint = d.paint; return e; }
      return null;
    },
  };
}

const low = (s: string) => (/^([A-Z]-|CT )/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
/** What another material does to the route of the case, in one sentence, or ''. `want`: the route that the player had before a material forced another one. */
export function routeWords(d: MotorDesign, e: MotorDesign, want: Make = makeOf(d)): string {
  const a = makeOf(d), b = makeOf(e), is = low(ROUTES[b.route].name); if (a.route === b.route) return '';
  const again = a.route !== want.route && b.route === want.route, forced = a.route !== 'wound' && !routesFor(e.caseMat ?? 'd6ac').includes(a.route) && !addedFor(e.caseMat ?? 'd6ac', e.caseOd).includes(a.route), look = a.look === b.look ? '' : ` Its inspection is ${again ? 'again' : 'now'}: ${low(LOOKS[b.look].name)}.`;
  if (b.route === 'wound') return `The case is filament wound.${look}`; if (again) return `The case is ${is} again, as you had it.${look}`;
  return `The case is ${is}, ${forced ? `because this metal ${a.route === 'weld' ? 'cannot be welded' : a.route === 'lpbf' ? 'is not printed here' : a.route === 'waam' ? 'is not deposited here' : 'is not flow formed here'}` : 'the usual way for this metal'}.${look}`;
}
/** What comes back with an option that the player had before. */
export function backWords(d: MotorDesign, p: MotorDesign, c: Choice): string {
  const own = `${c.look === 'stock' && c.label === 'Material' ? `${PART_NAMES[c.part]}, material` : c.label}: `, all = wordsOf(d, p).filter((w) => !w.startsWith(own)); if (!all.length) return 'As you had it.';
  return `As you had it. ${all.slice(0, 3).join('. ')}${all.length > 3 ? `, and ${all.length - 3} more` : ''}.`;
}
