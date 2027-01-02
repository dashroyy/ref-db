// The balance of the choices: what each one gains and what it costs, on fixed motors. The long search over 120 orders is run by hand after a change of the prices.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SANDBOX, bidOf, burnBackOf, maxExpected, review, setField, setPort, twoLevels, type Order } from '../src/lib/game/contract.ts';
import { LESSONS } from '../src/lib/game/lessons.ts';
import { setMake } from '../src/lib/game/make.ts';
import { planOf, shareLost, termsOf } from '../src/lib/game/making.ts';
import { massOf } from '../src/lib/game/mass.ts';
import { fire, type MotorDesign } from '../src/lib/game/motor.ts';
import { choiceOf } from '../src/lib/game/options.ts';
import { boltsFor, makeOrder, pinsFor, readCode } from '../src/lib/game/orders.ts';
import { overall } from '../src/lib/game/outline.ts';
import { compare, weighed } from '../src/lib/game/score.ts';

const set = (d: MotorDesign, key: string, v: string) => choiceOf(key).set(d, v);

test('the numbers on the hardware page are those of the model', () => {
  const page = readFileSync(new URL('../src/content/docs/motor/hardware.mdx', import.meta.url), 'utf8'), row = (name: string) => { const r = page.split('\n').find((l) => l.startsWith(`| ${name} |`)); assert.ok(r, name); return r; }, says = (name: string, ...v: string[]) => { for (const q of v) assert.ok(row(name).includes(q), `${name}: ${q}`); };
  const lesson = (key: string) => LESSONS.find((l) => l.key === key)!, look = (d: MotorDesign) => { const bb = burnBackOf(d), f = fire(d, { tempC: 20, holds: true }, bb); return { f, bb, long: overall(d).length, mass: massOf(d, f.propMass).total, across: overall(d).dia }; }, S = look(SANDBOX), kns = S.f.impulse / 1e3; assert.ok(Math.abs(kns - 79) < 1 && SANDBOX.caseOd === 200);
  const area = (d: MotorDesign) => look(d).f.areaRatio.toFixed(2), end = lesson('endburner').answer; says('Grain shape', `${area(setPort(SANDBOX, 'circular'))} times the smallest with a round bore`, `${area(SANDBOX)} times with a star`, `${area(lesson('segments').answer)} times with a round bore in three segments`, `${twoLevels(look(lesson('levels').answer).f).boost.toFixed(1)} times the sustain`, `burns for ${Math.round(look(end).f.action)} s, not ${S.f.action.toFixed(1)} s`, `${end.insulation} mm of insulation`);
  const four = look(set(SANDBOX, 'nozzles', '4')), bell = look(set(SANDBOX, 'contour', 'bell')); says('Number of nozzles', `${Math.round(S.long - four.long)} mm shorter (${Math.round(100 * (1 - four.long / S.long))}%)`, `${(100 * (1 - four.f.impulse / S.f.impulse)).toFixed(1)}% lower`); says('Contoured exit cone', 'At 80%', `${Math.round(S.long - bell.long)} mm shorter`); assert.equal((100 * (bell.f.impulse / S.f.impulse - 1)).toFixed(1), '0.2', 'the same total impulse, as the page has it: within 0.2%');
  const z = lesson('zones'), more = look(z.answer).f.propMass - look(z.start).f.propMass, thin: MotorDesign = { ...setField(z.answer, 'insulation', 2, true), hotInsulation: z.answer.hotInsulation }, lost = (d: MotorDesign) => `${(100 * shareLost(planOf(d, burnBackOf(d), termsOf(120)))).toFixed(1)}%`; says('Insulation in two thicknesses', `${z.answer.hotInsulation} mm at the gaps`, `${z.answer.insulation} mm behind the grain`, `${more.toFixed(1)} kg more propellant (${Math.round((100 * more) / look(z.start).f.propMass)}%)`, `${lost(thin)} of the motors`, `${lost(setMake(thin, { charge: 'xray' }))} after an X-ray`);
  const cost = (d: MotorDesign) => planOf(d, burnBackOf(d), termsOf(120)).cost, more_ = (d: MotorDesign, than: MotorDesign) => `${Math.round(100 * (cost(d) / cost(than) - 1))}% `; says('Grain shape', `adds ${more_(lesson('levels').answer, setPort(SANDBOX, 'circular'))}to the cost`); for (const [name, d, than] of [['Number of nozzles', set(SANDBOX, 'nozzles', '4'), SANDBOX], ['Contoured exit cone', set(SANDBOX, 'contour', 'bell'), SANDBOX], ['Insulation in two thicknesses', z.answer, z.start]] as const) says(name, `The cost is ${more_(d, than)}higher`);
  // the three joints, each as strong as the case needs
  const p = 1.5 * maxExpected(SANDBOX, fire(SANDBOX, { tempC: 60, holds: true })).p, with_ = [boltsFor(SANDBOX, p), set(SANDBOX, 'joint', 'thread'), pinsFor(set(SANDBOX, 'joint', 'pins'), p)], [flange, thread, pins] = with_.map(look); assert.ok(Math.abs(cost(with_[1]) / cost(with_[0]) - 1) < 0.005); says('Aft joint: threaded closure', 'The cost is approximately the same as with the flange'); /* 2% higher before version 9 gave the flange bolts for what it adds by prying */ says('Aft joint: radial pins', `The cost is ${more_(with_[2], with_[0])}higher`); says('Aft joint: bolted flange', `${Math.round(flange.across)} mm across on a 200 mm case`); says('Aft joint: threaded closure', `${(flange.mass - thread.mass).toFixed(1)} kg less mass than the flange (${Math.round((100 * (flange.mass - thread.mass)) / flange.mass)}% of the motor), and ${Math.round(thread.across)} mm across`); says('Aft joint: radial pins', `${(flange.mass - pins.mass).toFixed(1)} kg less mass than the flange, and ${Math.round(pins.across)} mm across`);
});

// ---- the balance: best designs of a long search, one for each kind of thing that can win ----
// To make them again: search the best design of orders 1 to 120, change one choice at a time, and keep a design for each option below.
const BEST = JSON.parse(readFileSync(new URL('./game-balance.json', import.meta.url), 'utf8')) as { code: string; design: MotorDesign }[];
const orders = new Map<string, Order>(), orderOf = (code: string) => { const c = readCode(code)!; return orders.get(code) ?? orders.set(code, makeOrder(c.level, c.seed)).get(code)!; };
/** Points of a design for its order, 0 if it misses a line. */
const points = (d: MotorDesign, o: Order) => { const bb = burnBackOf(d, 40, 32); return review(d, bb, o).pass ? weighed(compare(o, bidOf(d, o, bb, undefined, 500))) : 0; };

test('each choice that is new wins somewhere: it is in the best design of an order, and that design misses a line or has fewer points without it', () => {
  const WINS: [key: string, option: string, plain: string][] = [['zones', 'two', 'one'], ['tips', 'wide', 'sharp'], ['rear', 'slots', 'same'], ['grooves', 'cut', 'none'], ['joint', 'pins', 'flange'], ['joint', 'thread', 'flange'], ['nozzles', '2', '1'], ['contour', 'bell', 'cone'], ['seat', 'inside', 'behind'], ['rear', 'star', 'same'], ['draft', 'taper', 'straight'], ['nozzles', '3', '1'], ['insert', 'tungsten', 'graphite'], ['insert', 'fine', 'graphite'], ['closureMat', 'steel', 'al'], ['insul', 'epdmc', 'epdm'],
    // the materials and propellants that came later, from a second search with all of them
    ['caseMat', 'hp9430', 'd6ac'], ['caseMat', 'ph174', 'cdv'], ['caseMat', 'mg', 'al6061'], ['insul', 'cork', 'epdm'], ['insul', 'cotton', 'epdm'], ['insert', 'moulded', 'graphite'], ['insert', 'wcu', 'tungsten'], ['insert', 'moly', 'tungsten'], ['coneMat', 'cotton', 'cphen'], ['coneMat', 'ldphen', 'cphen'], ['closureMat', 'mg', 'al'], ['closureMat', 'al6082', 'al'], ['propellant', 'g', 'b'], ['propellant', 'h', 'c'], ['propellant', 'i', 'd'], ['propellant', 'k', 'b'], ['propellant', 'l', 'a'],
    // how the charge is held
    ['mount', 'loose', 'bonded'], ['mount', 'potted', 'bonded']], used = new Set<string>();
  for (const [key, v, plain] of WINS) {
    const c = choiceOf(key), with_ = BEST.filter((b) => c.now(b.design) === v); assert.ok(with_.length, `${key} ${v} is in no best design`);
    const gains = with_.map((b) => { const o = orderOf(b.code); return points(b.design, o) - points(c.set(b.design, plain), o); }); assert.ok(Math.max(...gains) > 0.3, `${key} ${v}: ${gains.map((g) => g.toFixed(1)).join()}`); used.add(`${key}.${v}`);
  }
  assert.equal(used.size, WINS.length);
});

test('no choice always wins: for each one that is new there is an order whose best design is better without it', () => {
  const LOSES: [key: string, option: string][] = [['zones', 'two'], ['tips', 'wide'], ['rear', 'slots'], ['rear', 'star'], ['grooves', 'cut'], ['draft', 'taper'], ['joint', 'pins'], ['joint', 'thread'], ['joint', 'flange'], ['nozzles', '2'], ['nozzles', '4'], ['contour', 'bell'], ['contour', 'cone'], ['seat', 'inside'], ['insert', 'cc'], ['insert', 'tungsten'], ['insert', 'graphite'], ['coneMat', 'cc'], ['closureMat', 'steel'], ['insul', 'silicone'], ['insul', 'epdm'],
    ['caseMat', 'hp9430'], ['caseMat', 'ph174'], ['caseMat', 'mg'], ['caseMat', 't800'], ['caseMat', 'bmi'], ['insul', 'cork'], ['insul', 'cotton'], ['insert', 'moulded'], ['insert', 'wcu'], ['insert', 'moly'], ['coneMat', 'cotton'], ['coneMat', 'ldphen'], ['coneMat', 'block'], ['closureMat', 'mg'], ['closureMat', 'al6082'], ['closureMat', 'al7068'], ['propellant', 'g'], ['propellant', 'h'], ['propellant', 'i'], ['propellant', 'j'], ['propellant', 'k'], ['propellant', 'l'], ['mount', 'loose'], ['mount', 'potted']];
  for (const [key, v] of LOSES) { const c = choiceOf(key); assert.ok(BEST.some((b) => { if (c.now(b.design) === v) return false; const d = c.set(b.design, v); if (c.now(d) !== v) return false; const o = orderOf(b.code); return points(d, o) < points(b.design, o) - 0.1; }), `${key} ${v} is never worse`); }
  for (const c of ['caseMat', 'propellant', 'port', 'joint', 'insul'] as const) { const n = new Map<string, number>(); for (const b of BEST) { const v = String(choiceOf(c).now(b.design)); n.set(v, (n.get(v) ?? 0) + 1); } assert.ok(n.size >= 3 && Math.max(...n.values()) <= 0.6 * BEST.length, `${c}: ${[...n].join(' ')}`); }
});
