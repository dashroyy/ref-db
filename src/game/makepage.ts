// The Make tab: how the case is made, what is inspected, and what that costs in money, days and lost motors. The choices are
// on the left, the wall with its flaws under the motor, the plan on the right and the schedule at the foot. The sums are in
// src/lib/game/making.ts and run in small jobs: a value that is not ready yet stays as it was, in grey.
import { ASK_SAMPLE, AT_STAKE, SAMPLES } from '../lib/game/schools.ts';
import { worstOf } from '../lib/game/score.ts';
import type { BurnBack } from '../lib/grain.ts';
import { degrees } from '../lib/game/contract.ts';
import { printOf } from '../lib/game/contractwords.ts';
import { ADDED_ALL, ADDED_SHUT, CHARGE_LOOKS, GAME_NOTE, ROUTES, addedFor, isAdded, makeOf, setMake, usualShape, isWound, type Make } from '../lib/game/make.ts';
import { DAYS_NOTE, type Choice, type Plan, type Slot } from '../lib/game/plan.ts';
import { QTY, addedIn, chanceOf, inALot, lotsSay, causesOf, changeOf, choicesOf, first, firstSays, knownFit, knownPlan, LONG, madeBy, oneIn, percent, pounds, readQty, sayAdded, sayDays, sayPrints, sayFit, sayKnock, sayLeak, sayLong, sayStep, sayWall, shareLost, soundOf, work, type Terms, ALL_OF_MAKING, openInSimple } from '../lib/game/making.ts';
import { sayBore } from '../lib/game/borescope.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { spread } from '../lib/game/view.ts';
import { h, held, morph, off } from './dom.ts';
import { phone, px } from './size.ts';
import { saysOf, term } from './words.ts';
import { shop } from './workshop.ts';
import { sharper } from '../lib/game/workshop.ts';
import { bidFrom, breaks, points, sayWorth, worthOf } from '../lib/game/worth.ts';
import { linesFor } from '../lib/game/swap.ts';
import { massOf } from '../lib/game/mass.ts';
import { CONTRACT, idOf } from '../lib/game/contract.ts';
/** On the first contract the key offers no thinner wall, because the steps have just made it thicker. But a case that holds more than twice what is asked for (a first player had 8.5 for 1.5, at £2,300 more than the pay) is no step of the strip. */
const farTooThick = (factor: number, asked: number) => factor > 2 * asked;
const FIRST_CODE = CONTRACT.code; // the first contract of all, whose steps are told by the strip
import { aheadOf, paysSays } from '../lib/game/ahead.ts';
import { firm } from './company.ts';
import { tradeOf } from '../lib/game/trade.ts';
import { lostOf } from '../lib/game/path.ts';
import { wouldLose } from './lossline.ts';
import { COST, leversOf, ranked, savingSteps, saysSaving, type Saving } from '../lib/game/costways.ts';
import type { Place } from '../lib/game/places.ts';
import { textLink } from './usualcard.ts';
import { ON_MAKE } from '../lib/game/decided.ts';
import { missionOf, specialOf } from '../lib/game/missions.ts';
import { CASE_METALS } from '../lib/game/stock.ts';
import { point as pointAt } from './howto.ts';

/** `now`: the motor on the bench, and the batch that it is planned for; `own`: the player chooses the batch. `set`: one change, one step to undo. `moved`: the card over the picture has another size. */
export interface MakeHooks { site: string; now(): { d: MotorDesign; bb: BurnBack; t: Terms; own: boolean; /** The propellant in the motor, kg, while its design is checked and meets every line of the order: then each option shows its points. */ charge?: number; /** The lines of the order that its check missed; null: it is not checked. */ missed?: number | null }; set(d: MotorDesign): void; setQty(n: number): void; moved(): void; /** To the choice or the size that sets a row of the cost. */ lead?(to: Place): void }

const byId = (id: string) => document.getElementById(id)!, NS = 'http://www.w3.org/2000/svg';
const draw = (n: string, a: Record<string, string | number>, ...kids: (Node | string)[]) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); e.append(...kids); return e; };
const mm = (v: number) => `${v.toFixed(2)} mm`, tens = (v: number) => `£${(v < 995 ? Math.round(v) : Math.round(v / 10) * 10).toLocaleString('en-GB')}`, days = sayDays;

export function makeMaking(hooks: MakeHooks) {
  const left = byId('making'), right = byId('plan'), foot = byId('dates'), card = byId('wall') as HTMLDetailsElement; let on = false, timer = 0, late = 0, shut = phone() ? ['proof', 'charge'] : [] as string[];
  /** What is on the page now: the last plan that was ready, and the one before it, for the changes in blue. */
  let shown: { d: MotorDesign; t: Terms; p: Plan; missed: number | null } | null = null, before: Plan | null = null, painted = false, job: ReturnType<typeof work> | null = null, aimed = ''; /* aimed: the group that a hint has led to: its row with the most points is brought into sight once it is known */ const said = new Map<string, { cost: string; days: string; lost: string }>();
  if (!phone() && innerWidth < px(1180)) card.open = false; // there it would hide the motor
  const terms = () => hooks.now().t;

  // ---- the jobs ----
  const stop = () => { clearTimeout(timer); clearTimeout(late); job = null; };
  /** The motor, the batch or the order has changed. What is known shows at once; the rest follows in jobs of some 10 to 40 ms. `other`: another motor comes to the bench. It is not there yet, and the call without `other` follows with it: to work out the one that leaves would put it up as “Before”. */
  const update = (other = false) => { stop(); if (other) { shown = before = null; return; } if (!on) return; const { d, bb } = hooks.now(); job = all(d, bb, terms()); refresh(); late = window.setTimeout(() => grey(true), 140); timer = window.setTimeout(step, 0); };
  /** After the plans the lines of the order, where an option changes the strength of the case: one that breaks a line has no points. */
  function* all(d: MotorDesign, bb: BurnBack, t: Terms): ReturnType<typeof work> { yield* work(d, bb, t); const charge = hooks.now().charge; if (charge === undefined || !t.order) return; for (const c of choicesOf(d, addedIn(t))) for (const o of c.options) if (broken(d, o.design, t) === undefined) { bad.set(key(o.design, t), breaks(linesFor(o.design, t.order))); yield 'option'; } yield* cheaper(d, bb, t, charge); }
  const bad = new Map<string, string | null>(), key = (d: MotorDesign, t: Terms) => `${t.order?.code} ${t.order?.seed} ${idOf(d)}`;
  /** Last of all, the single choice that would save most on this motor (costways.ts): a few motors tried in earnest, one in each step. Null: none saves anything without a price elsewhere. */
  const saved = new Map<string, Saving | null>(), saveKey = (d: MotorDesign, t: Terms) => `${key(d, t)} ${t.qty.toLocaleString('en-GB')} ${t.floor?.key ?? ''}`;
  function* cheaper(d: MotorDesign, bb: BurnBack, t: Terms, charge: number): ReturnType<typeof work> { const k = saveKey(d, t); if (saved.has(k)) return; const g = savingSteps(d, bb, t, charge); for (;;) { const q = g.next(); if (q.done) { if (saved.size > 40) saved.clear(); saved.set(k, q.value); painted = false; break; } yield 'rest'; } yield 'option'; }
  /** What an option breaks, null when it breaks nothing, undefined while that is not known. The rest of a choice on this page leaves the lines as they are, as in `remake` of panel.ts. */
  const broken = (d: MotorDesign, to: MotorDesign, t: Terms) => (to.jointEff === d.jointEff && to.wall === d.wall ? null : bad.get(key(to, t)));
  const step = () => { if (!job) return; const from = performance.now(); let done = false, news = false; while (!done && performance.now() - from < 10) { const s = job.next(); done = !!s.done; if (!s.done && s.value !== 'rest') news = true; } if (done) stop(); if (news || done) refresh(); if (!done) timer = window.setTimeout(step, 0); };
  const grey = (v: boolean) => { for (const e of [right, foot, card]) e.classList.toggle('old', v); };
  const refresh = () => {
    const { d, missed = null } = hooks.now(), t = terms(), p = knownPlan(d, t); choices(); if (!p) return; clearTimeout(late); grey(false); if (shown?.p === p && shown.missed === missed && painted) return;
    if (shown && shown.p !== p) before = same(shown.d, d) ? shown.p : null; shown = { d, t, p, missed }; painted = true; plan(); wall(); dates();
  };
  /** Is it the same motor, made in another way? Only then is a change worth showing. */
  const same = (a: MotorDesign, b: MotorDesign) => a.caseOd === b.caseOd && a.grainLength === b.grainLength && a.caseMat === b.caseMat;

  // ---- left: the choices ----
  const small = phone, pick = (what: Choice, value: Make[Choice] | false) => { const { d } = hooks.now(), to = value === false ? undefined : value; if (makeOf(d)[what] !== to) hooks.set(setMake(d, { [what]: to })); }; // false: a printed case without the pressing, which a design does not write down
  const lost = (l: string) => (l === '…' ? l : l === 'same' ? 'same losses' : `${l.replace('fewer than', '<')} lost`);
  const link = (page: string, text: string) => h('a', { href: `${hooks.site}${page}/`, target: '_blank', rel: 'noopener' }, text);
  /** Under an inspection: the sample motor of the range that shows by fire what it looks for (schools.ts). The page brings it to the range. */
  const toSample = (v: keyof typeof SAMPLES) => h('p', { className: 'hint to-sample', 'data-k': `sample-${v}` }, `${SAMPLES[v].see}: `, h('button', { type: 'button', className: 'textual', textContent: SAMPLES[v].key, onclick: (e: Event) => e.currentTarget!.dispatchEvent(new CustomEvent(ASK_SAMPLE, { detail: v, bubbles: true })) }), `. ${AT_STAKE}`);
  /** A contract whose one decision is made on this page: what it is about. There every group stays open. */
  const decided = (t: Terms): string | undefined => (t.order ? (specialOf(t.order.code) ? 'the way in which the case is made' : ON_MAKE[missionOf(t.order.code)?.phase ?? '']) : undefined); let simpleFor = '';
  const choices = () => {
    const { d, t, own, charge } = hooks.now(), qty = t.qty, now = knownPlan(d, t), fit = knownFit(d, t), knock = sayKnock(d, t), bore = sayBore(d, t);
    // in Simple, once for each order: only the group that the motors are mostly lost to stands open (openInSimple). What the player opens or shuts after that stays
    const all = choicesOf(d, addedIn(t)), code = t.order?.code ?? (own ? 'sandbox' : 'lesson'); if (document.body.dataset.depth === 'simple' && now && simpleFor !== code && !decided(t)) { simpleFor = code; const keep = openInSimple(worstOf(now.risk)); shut = all.map((c) => c.key as string).filter((k) => k !== keep); }
    if (aimed) shut = shut.filter((k) => k !== aimed); // a hint has led to a group: it opens
    const groups = all.map((c) => {
      const chosen = c.options.find((o) => o.chosen)!, rows = c.options.map((o) => {
        const key = `${c.key}-${o.value}`, to = knownPlan(o.design, t); if (now && to) said.set(key, changeOf(now, to)); const say = said.get(key), fresh = !!(now && to), id = `m-${key}`, p = shown?.p;
        const [a, b, l] = o.chosen ? (p ? [pounds(p.cost), days(p.days), oneIn(shareLost(p), p.risk.n)] : ['…', '…', '…']) : say ? [say.cost, say.days, say.lost] : ['…', '…', '…'], words = o.chosen ? `Now: ${a} for one, ${b}, motors lost: ${l}.` : `Change: ${a} for one, ${b}. Motors lost: ${p ? `${oneIn(shareLost(p), p.risk.n)} now, then ` : ''}${l}.`;
        const no = broken(d, o.design, t), bid = (e: MotorDesign, q: Plan) => bidFrom(massOf(e, charge!).total, q), gain = charge === undefined || !t.order || !now || !to || no === undefined ? undefined : o.chosen || no ? null : worthOf(t.order, bid(o.design, to)) - worthOf(t.order, bid(d, now)), worth = charge === undefined || !t.order ? null : !now || !to || no === undefined ? '…' : o.chosen ? points(worthOf(t.order, bid(d, now))) : (no ?? sayWorth(t.order, bid(d, now), bid(o.design, to)).short); // the route moves the mass a little
        return { gain, by: typeof gain === 'number' ? sayWorth(t.order!, bid(d, now!), bid(o.design, to!)).by : 0 /* as the row says it */, name: o.name, id, ...(t.order && to ? { a: aheadOf(t.order, to, firm().more(t.order)), back: !!lostOf(o.design, to).back } : {}), el: h('label', { className: `opt${o.chosen ? ' on' : ''}`, htmlFor: id, 'data-k': key }, h('input', { type: 'radio', id, name: `m-${c.key}`, value: String(o.value), checked: o.chosen, 'aria-describedby': `${id}-s`, onchange: () => pick(c.key, o.value) }),
          h('span', { className: 'what' }, h('b', saysOf(o.name), o.name), h('small', {}, `${o.chosen ? o.about : first(o.about)}${c.key === 'look' && t.floor && !isWound(d) && sharper(String(o.value), t.floor) ? ` ${sharper(String(o.value), t.floor)}` : ''}`), ...(o.note ? [h('small', { className: 'young' }, o.note)] : [])), h('span', { className: `by n${(o.chosen ? !now : !fresh) ? ' old' : ''}`, 'aria-hidden': 'true' }, h('i', {}, a === 'same' ? 'same cost' : a), h('i', {}, b === 'same' ? 'same days' : b), h('i', {}, lost(l)), ...(worth ? [h('i', { className: `pts${no ? ' bad' : ''}` }, worth)] : [])), h('span', { className: 'sr', id: `${id}-s` }, `${words}${worth && worth !== '…' ? ` ${no ? `It ${no} of the contract.` : `${o.chosen ? 'Worth' : 'In the bid'}: ${worth}.`}` : ''}`)) };
      });
      // the row that gains most points in the bid: marked, named at the head of its group, and brought into sight when a hint has led here. It is the option that the hint names (risk.ts)
      // beside its points stands what it does to the money of the batch, and the row with the most money where that is another one (trade.ts): the line named a row that lost half a million, and said nothing of it
      const known = rows.every((r) => r.gain !== undefined), trade = known && t.order && now ? tradeOf(aheadOf(t.order, now, firm().more(t.order)), rows.flatMap((r) => (r.a && typeof r.gain === 'number' ? [{ ...r, a: r.a, back: !!r.back }] : []))) : null, best = trade?.best ?? undefined, rich = trade?.rich ?? undefined, toRow = (id: string) => { const e = document.getElementById(id), row = e?.closest<HTMLElement>('.opt'); if (!row) return; if (phone()) row.scrollIntoView({ block: 'center' }); else { let q = row.parentElement; while (q && !(q.scrollHeight > q.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(q).overflowY))) q = q.parentElement; if (q) { const a = row.getBoundingClientRect(), b = q.getBoundingClientRect(); q.scrollTop += a.top - b.top - (q.clientHeight - a.height) / 2; } } /* up and down only: the column must not slide sideways */ e!.focus({ preventScroll: true }); pointAt(row); }, toBest = () => toRow(best!.id);
      // a customer who takes no printed case: its routes stand there, closed, with the reason
      const no = c.key === 'route' && t.order?.noPrint ? printOf(t.order) : '', closed = no ? (['lpbf', 'waam'] as const).filter((v) => Object.keys(CASE_METALS).some((mat) => addedFor(mat, d.caseOd).includes(v))).map((v) => h('label', { className: 'opt shut', 'data-k': `shut-${v}` }, h('input', { type: 'radio', name: `m-${c.key}`, disabled: true }), h('span', { className: 'what' }, h('b', saysOf(ROUTES[v].name), ROUTES[v].name), h('small', {}, `Closed. ${no}`)))) : [];
      if (best) { best.el.classList.add('gains'); /* not `best`: that is the name of another thing on the page */ best.el.querySelector('.by')?.append(h('i', { className: 'most' }, 'most points')); } if (aimed === c.key && known) { aimed = ''; if (best) setTimeout(toBest, 60); }
      return h('details', { className: 'part choice', 'data-k': c.key, open: !shut.includes(c.key), ontoggle: (e: Event) => { const v = (e.currentTarget as HTMLDetailsElement).open; shut = shut.filter((k) => k !== c.key); if (!v) shut.push(c.key); } }, h('summary', {}, h('h2', {}, ...term(c.title)), h('small', {}, chosen.name)), ...(best ? [h('p', { className: `hint best-says${trade!.warn ? ' warn' : ''}`, 'data-k': `best-${c.key}` }, 'Most points here: ', textLink(best.name, toBest), `, ${trade!.say}.`)] : []), ...(rich ? [h('p', { className: 'hint best-says', 'data-k': `rich-${c.key}` }, 'Most money here: ', textLink(rich.name, () => toRow(rich.id)), `, ${trade!.richSays}.`)] : []), h('fieldset', { role: 'radiogroup', 'aria-label': c.title }, ...rows.map((r) => r.el), ...closed), ...(c.key === 'route' ? [...sayAdded(d, addedIn(t)), sayPrints(d, addedIn(t))].filter(Boolean).map((s, i) => h('p', { className: 'hint', 'data-k': `added${i}` }, s)) : []), ...(c.key === 'route' && t.order && !no && !addedIn(t) ? [h('p', { className: 'hint', 'data-k': 'usual' }, ADDED_SHUT)] : []), ...(c.key === 'look' && knock ? [h('p', { className: 'hint', 'data-k': 'knock' }, knock)] : []), ...(c.key === 'charge' && bore ? [h('p', { className: 'hint', 'data-k': 'bore' }, bore)] : []), ...(c.key === 'charge' || c.key === 'look' ? [toSample(c.key === 'charge' ? 'cracked' : 'weld')] : []), link(chosen.page, 'Read about it'));
    });
    const size = !own ? h('p', { className: 'hint', 'data-k': 'size' }, `${t.impulse ? 'The contract asks for' : 'This lesson plans'} ${t.qty === 1 ? 'one motor that works' : `${t.qty.toLocaleString('en-GB')} motors that work`} from ${degrees(t.cold).replace(' °C', '')} to ${degrees(t.hot)}.`) : h('div', { className: 'field', 'data-k': 'size' }, h('div', { className: 'lab' }, h('label', { htmlFor: 'm-qty' }, 'Motors in the batch')),
      h('input', { type: 'text', id: 'm-qty', inputMode: 'numeric', autocomplete: 'off', defaultValue: String(qty), onchange: (e: Event) => { const q = e.currentTarget as HTMLInputElement, n = Number(q.value.trim() || NaN); if (!Number.isFinite(n)) { q.setAttribute('aria-invalid', 'true'); return; } q.removeAttribute('aria-invalid'); batch(readQty(n)); q.value = q.defaultValue = String(readQty(n)); } }), h('span', {}, ''), range(qty));
    // the first contract of all: its steps had the player make the wall thicker until the motor held, and here a key offered to make it thinner again. There the key offers no thinner wall: the words still say that one would do
    const kept = !!fit && fit.to < fit.from && t.order?.code === FIRST_CODE && !farTooThick(fit.factor, t.factor);
    const wallBox = h('div', { className: 'fit', 'data-k': 'fit' }, h('h2', {}, 'The wall'), h('p', {}, fit ? sayFit(d, fit, t) : 'Working out the wall.'), h('button', { type: 'button', className: 'wide', id: 'm-fit', onclick: () => { const q = hooks.now().d, f = knownFit(q, terms()); if (f && f.to !== f.from && !(f.to < f.from && terms().order?.code === FIRST_CODE && !farTooThick(f.factor, terms().factor))) hooks.set(f.design); } }, fit ? (fit.to === fit.from || kept ? (fit.factor < t.factor ? 'No other wall helps' : `The wall ${kept ? 'holds' : 'fits'}: ${mm(fit.from)}`) : `Fit the wall: ${fit.from.toFixed(2)} → ${mm(fit.to)}`) : 'Fit the wall'));
    off(wallBox.querySelector('button')!, !fit || fit.to === fit.from || kept);
    // a contract of the campaign whose one decision is made here says so at the head of the page
    const about = !own && t.order ? decided(t) : undefined, decides = about ? [h('p', { className: 'hint decides', 'data-k': 'decides' }, h('b', {}, 'This contract is decided on this page. '), `It is about ${about}. Each row says what it costs, what it finds, and what it brings in points.`)] : [];
    morph(left, [...decides, size, ...shop().choice(own ? 'sandbox' : t.order?.code ?? ''), ...groups.slice(0, 2), wallBox, ...groups.slice(2)]);
  };
  let soon = 0; const batch = (n: number) => { clearTimeout(soon); hooks.setQty(n); update(); };
  const range = (qty: number) => {
    const e = h('input', { type: 'range', id: 'm-many', min: String(QTY.min), max: String(QTY.max), step: '1', defaultValue: String(qty), 'aria-label': 'Motors in the batch', oninput: (v: Event) => { const q = v.currentTarget as HTMLInputElement, n = +q.value; held.add(q); q.style.setProperty('--at', `${at(n)}%`); (byId('m-qty') as HTMLInputElement).value = q.value; clearTimeout(soon); soon = window.setTimeout(() => batch(n), 160); }, onchange: (v: Event) => { const q = v.currentTarget as HTMLInputElement; held.delete(q); batch(+q.value); } });
    e.style.setProperty('--at', `${at(qty)}%`); return e;
  }, at = (n: number) => (100 * (n - QTY.min)) / (QTY.max - QTY.min);

  // ---- right: the plan in numbers ----
  const plan = () => {
    const { d, t, p, missed } = shown!, share = shareLost(p), was = before, tile = (name: string, value: string) => h('div', { 'data-k': name }, h('span', {}, ...term(name)), h('b', { className: 'n' }, value)), money = t.order ? aheadOf(t.order, p, firm().more(t.order)) : null;
    const causes = causesOf(d, p), top = Math.max(0.004, ...causes.map((c) => c.share)), rows = ranked(p.bill, t.qty), again = p.bill.rework / t.qty, big = Math.max(...rows.map((r) => r.one)), go = hooks.lead;
    // a row leads to what sets it: the cost has its levers on Make and in the motor, and the table is the way in. The largest row stands first
    const cells = (key: string, name: string, once: number, each: number) => { const to = go ? leversOf(key, d) : []; return h('tr', { 'data-k': key }, h('td', {}, name, h('div', { className: 'two-bar', 'aria-hidden': 'true' }, h('i', { className: 'each', style: `width:${(100 * each) / big}%` }), h('i', { className: 'once', style: `width:${(100 * once) / t.qty / big}%` })), ...(to.length ? [h('div', { className: 'levers' }, h('span', { className: 'sr' }, 'Set by: '), ...to.flatMap((l, i) => [...(i ? [' · '] : []), textLink(l.word, () => go!(l.to))]))] : [])), h('td', { className: 'n' }, once >= 0.5 ? tens(once) : ''), h('td', { className: 'n' }, tens(each))); };
    const charge = hooks.now().charge, known = saved.has(saveKey(d, t)), best = saysSaving(saved.get(saveKey(d, t)) ?? null), found = saved.get(saveKey(d, t));
    const save = !go || !t.order ? [] : [h('p', { className: 'hint saves', 'data-k': 'saves', role: 'status' }, ...(charge === undefined ? ['Each row leads to what sets it. Once the design is checked and meets every line, this also says which single choice saves most.'] : !known ? ['Each row leads to what sets it. Looking for the single choice that saves most…'] : [best.head, ...(found ? [textLink(best.link, () => go(found.to))] : []), best.tail]))];
    morph(right, [h('h2', {}, 'The plan'), h('p', { className: 'hint' }, `${madeBy(d)}${t.floor ? ', in your own workshop' : ''}. Charge ${makeOf(d).charge === 'none' ? 'not inspected' : `inspected by ${CHARGE_LOOKS[makeOf(d).charge].name.replace(/^[BC]/, (v) => v.toLowerCase())}`}.`),
      h('div', { className: 'tiles' }, tile('Cost of one motor', pounds(p.cost)), tile('Working days', Math.round(p.days) > LONG ? `over ${LONG}` : String(Math.round(p.days))), tile('Motors lost', oneIn(share, p.risk.n).replace('fewer than', '<'))), ...(money ? [h('p', { className: `one-pays${wouldLose(money) || missed ? ' warn' : ''}`, 'data-k': 'pays' }, paysSays(money, missed, lostOf(d, p).back))] : []), h('p', { className: 'was', 'data-k': 'was' }, was ? `Before: ${pounds(was.cost)}, ${days(was.days)}, ${lost(oneIn(shareLost(was), was.risk.n))}` : ''),
      ...[sayLong(p, hooks.now().own)].filter(Boolean).map((w) => h('p', { className: 'caution', 'data-k': 'long' }, w)), ...p.warnings.map((w, i) => h('p', { className: 'caution', 'data-k': `w${i}` }, w)),
      h('h2', {}, 'What motors are lost to'), h('ul', { className: 'bars' }, ...causes.map((c) => h('li', { 'data-k': c.key }, h('b', {}, c.name), h('span', { className: 'n' }, percent(c.share)), h('div', {}, h('i', { style: `width:${Math.max(c.share > 0 ? 1 : 0, (100 * c.share) / top)}%` }))))),
      h('p', { className: 'hint' }, p.risk.undelivered > 0.995 ? 'No case passes its tests, so no motor is delivered.' : `Of ${p.risk.n.toLocaleString('en-GB')} motors made and fired on paper, from ${degrees(t.cold).replace(' °C', '')} to ${degrees(t.hot)}. ${t.qty > 1 ? `${lotsSay(t.qty)}The chance to lose ${inALot(t.qty)}` : 'The chance to lose this one'} is ${chanceOf(p)}. ${firstSays(t.qty)}`),
      h('button', { type: 'button', className: 'wide', id: 'b-make-all', 'data-k': 'all', 'aria-expanded': String(document.body.dataset.makeAll === 'yes'), textContent: document.body.dataset.makeAll === 'yes' ? ALL_OF_MAKING.less : ALL_OF_MAKING.more, onclick: () => { document.body.dataset.makeAll = document.body.dataset.makeAll === 'yes' ? '' : 'yes'; plan(); hooks.moved(); } }),
      h('h2', { id: 'bill-t', tabIndex: -1 }, `${COST}, row by row`), ...save, h('table', { className: 'bill', id: 'bill' }, h('tr', {}, h('th', {}, h('span', { className: 'sr' }, 'Part')), h('th', { className: 'k-once' }, 'Paid once'), h('th', { className: 'k-each' }, 'Each motor')), ...rows.map((r) => cells(r.key, r.name.replace(/^Inspection of the c(.*)$/, 'C$1 inspection'), r.once, r.each)),
        h('tr', { className: 'sum' }, h('td', {}, t.qty > 1 ? `One of ${t.qty.toLocaleString('en-GB')}` : 'This motor'), h('td', { className: 'n' }, tens(p.bill.once)), h('td', { className: 'n' }, tens(p.bill.each + again)))),
      h('p', { className: 'hint' }, `${tens(p.bill.once)} ÷ ${t.qty.toLocaleString('en-GB')} + ${tens(p.bill.each + again)} = ${tens(p.cost)}.`), ...(isAdded(makeOf(d).route) ? [h('p', { className: 'hint', 'data-k': 'young' }, ADDED_ALL)] : []), h('p', { className: 'hint' }, GAME_NOTE), h('p', { className: 'hint' }, DAYS_NOTE)]);
  };

  // ---- middle: the wall, drawn to scale ----
  const pic = draw('svg', { role: 'img', class: 'section' }) as SVGSVGElement, text = h('div', { className: 'say' }); card.append(h('div', { className: 'in' }, pic, text)); card.addEventListener('toggle', () => { if (on) hooks.moved(); if (card.open) wall(); });
  const wall = () => {
    if (!shown || !on) return; const { d, t, p } = shown, b = soundOf(d, hooks.now().bb, t).b, /* it is known, unless a list has tried many motors since */ wound = isWound(d), seam = makeOf(d).route === 'weld', weak = p.critical !== null && p.critical < 0.05; card.querySelector('summary small')!.textContent = wound ? 'a knock, as an example' : `${mm(d.wall)}, drawn to scale`;
    morph(text, [h('p', {}, `${sayWall(d, p, b)} ${sayLeak(d, b, p.critical)}`), h('p', { className: 'links' }, link(wound ? 'motor/composite-cases' : 'make/ndt', wound ? 'Composite cases' : 'NDT'), link('verify/proof-testing', 'Proof testing'), link('verify/leak-before-break', 'Leak before break'))]);
    if (!card.open) return; const W = Math.max(260, pic.clientWidth / px(1) || 420), below = W < 480 && !wound, side = below ? 6 : Math.min(190, 0.5 * W), x0 = 30, x1 = W - side, mid = (x0 + x1) / 2, ac = usualShape(makeOf(d)), deepest = Math.max(p.critical ?? 0, p.missed ?? 0, p.leaves ?? 0, 0.25 * d.wall), tall = small() || innerHeight >= px(850) ? 72 : innerHeight < px(750) ? 38 : 46, k = wound ? tall / d.wall : Math.min(tall / d.wall, (0.94 * (x1 - x0)) / ((2 * deepest) / ac)), T = k * d.wall, top = 20, y1 = top + T, H = below ? top + T + 26 + 19 * [p.missed, p.critical !== null && p.critical < d.wall && !weak ? 1 : null, p.leaves].filter((v) => v !== null).length : Math.max(top + T + 21, 74);
    pic.setAttribute('viewBox', `0 0 ${W} ${H}`); pic.style.height = `${H / 10}rem`; const out: Node[] = [draw('defs', {}, draw('pattern', { id: 'hatch', width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, draw('line', { x1: 0, x2: 0, y1: 0, y2: 7, class: 'ruled' }))), draw('rect', { x: x0, y: top, width: x1 - x0, height: T, class: 'metal' }), draw('rect', { x: x0, y: top, width: x1 - x0, height: T, fill: 'url(#hatch)' }),
      draw('text', { x: x0, y: top - 6 }, 'Outside'), draw('text', { x: x0, y: y1 + 15 }, 'Inside, hot gas'), draw('path', { d: `M${x0 - 9} ${top}h6M${x0 - 6} ${top}V${y1}M${x0 - 9} ${y1}h6`, class: 'size' }), draw('text', { x: x0 - 12, y: (top + y1) / 2, 'text-anchor': 'middle', transform: `rotate(-90 ${x0 - 12} ${(top + y1) / 2})` }, T > 46 ? mm(d.wall) : d.wall.toFixed(1))];
    if (wound) { for (let i = 1; i < 8; i++) out.push(draw('line', { x1: x0, x2: x1, y1: top + (T * i) / 8, y2: top + (T * i) / 8, class: 'ply' })); out.push(draw('path', { d: `M${mid - 60} ${top + 0.5 * T}q60 -${0.3 * T} 120 0q-60 ${0.3 * T} -120 0`, class: 'crit' }), draw('text', { x: x1 + 12, y: top + 0.5 * T - 4 }, 'Broken fibres under'), draw('text', { x: x1 + 12, y: top + 0.5 * T + 11 }, 'a smooth surface')); pic.setAttribute('aria-label', 'The wall of a wound case with broken fibres under a smooth surface, as an example.'); pic.replaceChildren(...out); return; }
    // the flaw as a half ellipse in its own plane, from the inside, in the usual shape for this route
    const marks: { a: number; cls: string; name: string }[] = [...(p.missed !== null ? [{ a: p.missed, cls: 'seen', name: p.missed >= d.wall ? 'any depth can be missed' : 'found 9 in 10' }] : []), ...(p.critical !== null && p.critical < d.wall && !weak ? [{ a: p.critical, cls: 'crit', name: 'bursts the case' }] : []), ...(p.leaves !== null ? [{ a: p.leaves, cls: 'left', name: 'left by the test' }] : [])].sort((a, b) => b.a - a.a);
    const heights = spread(marks.map((m) => ({ at: y1 - k * m.a, w: 15 })), 6, H - 4, 1).map((y) => y + 7.5);
    marks.forEach((m, i) => { const a = k * m.a, c = Math.min(a / ac, (x1 - x0) / 2), y = below ? y1 + 35 + 19 * i : heights[i], x = below ? x0 + 26 : x1 + 25; out.push(draw('path', { d: `M${mid - c} ${y1}A${c} ${a} 0 0 1 ${mid + c} ${y1}`, class: m.cls }), draw('path', { d: below ? `M${x0} ${y}h18` : `M${mid} ${y1 - a}H${x1 + 3}L${x1 + 14} ${y}h7`, class: below ? m.cls : `to ${m.cls}` }), draw('text', { x, y: y + 4 }, draw('tspan', { class: 'v' }, `${m.a >= d.wall ? '' : `${m.a.toFixed(2)} mm `}`), m.name)); });
    const one = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20].filter((v) => v * k < 0.3 * (x1 - x0)).pop() ?? 0.1; out.push(draw('path', { d: `M${x1 - one * k} ${y1 + 6}v5h${one * k}v-5`, class: 'size' }), draw('text', { x: x1 - one * k - 6, y: y1 + 15, 'text-anchor': 'end' }, `${one} mm`));
    pic.setAttribute('aria-label', `Section along the ${seam ? 'seam' : 'wall'}, ${mm(d.wall)} thick. ${marks.map((m) => `${m.a >= d.wall ? 'A flaw of' : `${mm(m.a)}:`} ${m.name}.`).join(' ')}`); pic.replaceChildren(...out);
  };

  // ---- foot: the dates ----
  const head = h('div', { className: 'plot-t' }), svg = draw('svg', { tabindex: 0, class: 'gantt' }) as SVGSVGElement, line = h('p', { className: 'step', role: 'status' }), table = h('div', { className: 'sr away' }); foot.append(head, svg, line, table);
  let over = -1, slots: Slot[] = [], rowAt = (_y: number) => -1, toX = (_day: number) => 0; const today = draw('path', { class: 'today' });
  const dates = () => {
    if (!shown || !on) return; slots = shown.p.slots; const total = shown.p.days, W = Math.max(280, svg.clientWidth / px(1) || 700), n = slots.length, rh = small() ? 24 : Math.max(12.5, Math.min(19, (0.28 * (innerHeight / px(1)) - 22) / n)), slim = W < 620, names = slim ? 132 : Math.min(200, 0.27 * W), x0 = names + 10, x1 = W - 14, H = n * rh + 22, X = (v: number) => x0 + ((x1 - x0) * v) / total, Y = (i: number) => (i + 0.5) * rh, bar = Math.min(10, rh - 4);
    const gap = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((v) => total / v <= (slim ? 5 : 11)) ?? 10000, out: Node[] = [];
    for (let v = 0; v <= total + 1e-6; v += gap) out.push(draw('line', { x1: X(v), x2: X(v), y1: 0, y2: n * rh, class: 'grid' }), ...(X(total) - X(v) > 34 ? [draw('text', { x: X(v), y: H - 6, 'text-anchor': 'middle' }, v ? String(v) : 'Day 0')] : [])); out.push(draw('text', { x: x1, y: H - 6, 'text-anchor': 'end', class: 'end' }, String(Math.round(total))), draw('line', { x1: X(total), x2: X(total), y1: 0, y2: n * rh, class: 'goal' }));
    slots.forEach((s, i) => { for (const k of s.after) { const j = slots.findIndex((q) => q.key === k), a = slots[j]; if (a && s.critical && a.critical && Math.abs(a.end - s.start) < 1e-6) out.push(draw('path', { d: `M${X(a.end) - 0.75} ${Y(j)}V${Y(i)}`, class: 'tie' })); } });
    slots.forEach((s, i) => { const y = Y(i), a = X(s.start), b = Math.max(a + 2, X(s.end)); out.push(draw('g', { class: `row${s.critical ? ' path' : ''}${i === over ? ' on' : ''}`, 'data-i': i }, draw('rect', { x: 0, y: y - rh / 2, width: W, height: rh, class: 'hit' }), draw('text', { x: names, y: y + 4, 'text-anchor': 'end' }, slim ? short(s.name) : s.name), ...(s.slack > 0.5 ? [draw('path', { d: `M${b} ${y}H${X(s.end + s.slack)}m0 -3v6`, class: 'slack' })] : []), draw('rect', { x: a, y: y - bar / 2, width: b - a, height: bar, class: 'bar' }))); });
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = `${H / 10}rem`; svg.classList.toggle('dense', rh < 14.5); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', `Schedule: ${days(total)}. These steps set the date: ${slots.filter((s) => s.critical).map((s) => s.name).join(', ')}. The arrow keys read each step.`); svg.replaceChildren(...out); toX = X; rowAt = (y) => { const i = Math.floor((y * H) / (svg.clientHeight || H) / rh); return i >= 0 && i < n ? i : -1; };
    const batch = shown.t.qty; morph(head, [h('b', {}, `${days(total).replace(/^a/, 'A')} for ${batch > 1 ? `${batch} motors` : 'one motor'}`), h('span', { className: 'hint' }, h('span', { className: 'up' }, 'Sets the date'), h('span', { className: 'rest' }, 'Has time to spare'), h('span', { className: 'thin' }, 'The time to spare'))]);
    morph(table, [h('table', {}, h('caption', {}, `Schedule in working days, ${days(total)} in all`), h('tr', {}, ...['Step', 'From day', 'To day', 'Days to spare'].map((s) => h('th', { scope: 'col' }, s))), ...slots.map((s) => h('tr', { 'data-k': s.key }, h('td', {}, s.name), h('td', {}, String(Math.round(s.start))), h('td', {}, String(Math.round(s.end))), h('td', {}, s.critical ? 'none, it sets the date' : String(Math.round(s.slack))))))]); tell();
  };
  const short = (s: string) => s.replace(/^Cases: .*/, 'Make the cases').replace('Inspection of the', 'Inspect the').replace('Drawings and orders', 'Drawings, orders').replace('Papers and delivery', 'Papers, delivery').replace('Cut from the plate, turn the ends', 'Cut off, turn the ends');
  const tell = () => { const s = slots[over]; line.textContent = s ? sayStep(s) : `Every number of days is a game value. ${small() ? 'Touch' : 'Point at'} a step to read about it.`; for (const g of svg.querySelectorAll('.row')) g.classList.toggle('on', +g.getAttribute('data-i')! === over); }, point = (i: number) => { if (i === over) return; over = i; tell(); };
  svg.addEventListener('pointermove', (e) => point(rowAt(e.clientY - svg.getBoundingClientRect().top))); svg.addEventListener('pointerdown', (e) => point(rowAt(e.clientY - svg.getBoundingClientRect().top))); svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && document.activeElement !== svg) point(-1); }); svg.addEventListener('blur', () => point(-1)); svg.addEventListener('focus', () => { if (over < 0 && svg.matches(':focus-visible')) point(0); });
  svg.addEventListener('keydown', (e) => { const to = { ArrowDown: over + 1, ArrowUp: over - 1, Home: 0, End: slots.length - 1 }[e.key]; if (to === undefined || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); point(Math.max(0, Math.min(slots.length - 1, to))); });
  let wide = 0; new ResizeObserver(() => { const w = foot.clientWidth + innerHeight / 1e4 + px(1e5); if (!on || !shown || w === wide) return; wide = w; dates(); wall(); }).observe(foot);

  return {
    update, /** Open or leave the tab. */ show(v: boolean) { if (v === on) return; on = v; if (v) { before = null; painted = false; update(); } else stop(); }, get open() { return on; },
    /** The plan that is on the page now. */ get shown() { return shown; }, /** A line at this day of the schedule, or none. */ mark(day: number | null) { if (day === null) { today.remove(); return; } today.setAttribute('d', `M${toX(day)} 0V${svg.viewBox.baseVal.height - 22}`); if (!today.isConnected) svg.append(today); },
    /** Do all that is waiting at once: for the tests of the page. */ finish() { while (job) step(); },
    /** A hint has led to this group: once its numbers are known, the row with the most points comes into sight. */ aim(key: string) { aimed = key; if (on) choices(); },
  };
}
