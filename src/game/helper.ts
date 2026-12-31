// The design helper in the window "Start from": what the motor has to do, and drafts that do it in different ways. Each draft is a row like those of the ready-made motors, with what
// it misses and why it looks like it does. It opens in the sandbox, and from there it can be sent to the contract.
import { sameName } from '../lib/game/linenames.ts';
import { sayLimit } from '../lib/game/linenames.ts';
import type { Order } from '../lib/game/contract.ts';
import { cue } from './sound/cue.ts';
import { askOf, askOfOrder, besideOf, burnWords, doesAll, draftFor, FAMILY, headOf, LIMITS, nameOfDraft, search, sizesFor, wantOf, WANTS, whyOf, wrong, type Answer, type Ask, type Step, type Want } from '../lib/game/helper.ts';
import { QTY, oneIn, pounds, sayDays } from '../lib/game/making.ts';
import type { Floor } from '../lib/game/floor.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { toScale, trace } from '../lib/game/sketch.ts';
import { amount } from '../lib/game/span.ts';
import { factsOf } from '../lib/game/swap.ts';
import { h, morph } from './dom.ts';
import { phone } from './size.ts';

/** `batch`: how many the sandbox makes, and the machines that it makes them with. */
export interface HelperHooks { now(): MotorDesign; order(): Order; sandbox(): boolean; batch(): { qty: number; floor?: Floor }; load(d: MotorDesign, head: string, asked: Ask): void; /** Puts a draft on the contract on the bench and checks it. */ use?(d: MotorDesign, head: string): void; site: string }
const whole = (v: number) => Math.round(v).toLocaleString('en-GB');
const COLS = ['Draft', 'Cut open, all to one scale', 'Thrust, wanted dashed', 'Size', 'Mass', 'Cost each', 'Batch', 'Lost', 'Impulse', 'Burn', 'Peak'];
const FIELDS: [keyof typeof LIMITS, string, string, string][] = [
  ['od', 'Case diameter', 'mm', 'Outside of the case, from 40 to 1,000 mm.'], ['impulse', 'Total impulse', 'kN·s', 'Thrust × time: how much push the motor gives in all.'], ['time', 'Burn time', 's', 'How long it pushes. The drafts keep to it within 8%.'], ['longest', 'Longest', 'mm', 'The whole motor. Leave it empty if it may have any length.'],
  ['cold', 'Coldest day', '°C', 'In the cold it burns slower.'], ['hot', 'Hottest day', '°C', 'In the heat the pressure is highest.'], ['factor', 'Burst factor', '×', 'What the case must hold ÷ the highest pressure it will see.'], ['qty', 'Motors', '', 'How many are made. Tools and drawings are shared by all of them, so a larger batch is cheaper for each.'],
];
export function makeHelper(hooks: HelperHooks) {
  let ask: Ask | null = null, answers: Answer[] = [], asked: Ask | null = null, state: 'new' | 'busy' | 'done' | 'stopped' = 'new', done = 0, of = 1, bad: { key: string; text: string } | null = null, worker: Worker | null = null, run = 0, why: Step['why'] | null = null, wider = 0, own = 0;
  const box = h('div', { className: 'help' }), typed = new Map<string, string>();
  const stop = (to: typeof state = 'stopped') => { run++; worker?.terminate(); worker = null; if (state === 'busy') state = to; };
  const got = (m: Step | null) => { if (!m) { state = 'done'; worker = null; cue('ready'); /* the search is through: the player may be looking elsewhere */ } else ({ done, of, answers, why = null, wider = 0, own = done } = m); paint(); };
  /** On the page, in small steps, where there is no worker. */
  const here = (q: Ask, mine: number) => { const s = search(q), step = () => { if (mine !== run) return; const n = s.next(); got(n.done ? null : n.value); if (!n.done) setTimeout(step, 20); }; setTimeout(step, 20); };
  const find = () => {
    const q = { ...ask!, floor: hooks.batch().floor }; for (const [k, t] of typed) (q as Record<string, unknown>)[k] = !t.trim() && k === 'longest' ? null : t.trim() ? Number(t.replace(/[\s,](?=\d{3}(\D|$))/g, '').replace(',', '.').replace('−', '-')) : NaN;
    q.qty = q.qty === undefined || Number.isNaN(q.qty) ? q.qty : Math.round(q.qty); bad = wrong(q) ?? (q.longest !== null && q.longest < 1.5 * q.od ? { key: 'longest', text: 'A motor is at least one and a half times as long as it is wide.' } : null); if (bad) { paint(); box.querySelector<HTMLElement>(`#hp-${bad.key}`)?.focus(); return; }
    typed.clear(); ask = q; stop(); asked = q; answers = []; done = 0; why = null; wider = 0; state = 'busy'; const mine = ++run; paint(); if (phone()) box.querySelector('.ask-s')?.scrollIntoView({ block: 'start' }); // on a phone the form fills the window
    try { worker = new Worker(new URL('./helper.worker.ts', import.meta.url), { type: 'module' }); worker.onmessage = (e) => { if (mine === run) got(e.data); }; worker.onerror = () => { if (mine !== run) return; worker?.terminate(); worker = null; here(q, mine); }; worker.postMessage(q); } catch { worker = null; here(q, mine); }
  };
  /** The numbers of the motor on the bench, for as many as the sandbox makes. */
  /** The numbers of the contract on the bench, with what matters most set to the line of the contract that counts most. */
  const ofOrder = (): Ask => ({ ...askOfOrder(hooks.order(), hooks.now()), want: wantOf(hooks.order()) });
  const ofBench = (want?: Want): Ask => ({ ...askOf(hooks.now(), want), qty: hooks.batch().qty }), batchOf = (q: Ask) => `Batch of ${q.qty ?? QTY.start}`;
  const fill = (q: Ask) => { typed.clear(); bad = null; ask = q; paint(); };
  const form = () => {
    const q = ask!, text = (v: number | null) => (v === null ? '' : String(v).replace('-', '−'));
    return h('form', { className: 'ask', noValidate: true, 'data-k': 'ask', onsubmit: (e: Event) => { e.preventDefault(); find(); } },
      ...FIELDS.map(([k, name, unit, tip]) => h('label', { 'data-k': `l-${k}`, title: tip }, h('span', {}, sameName(name, document.body.dataset.depth === 'simple')), h('span', { className: 'in' }, h('input', { type: 'text', id: `hp-${k}`, inputMode: 'decimal', autocomplete: 'off', defaultValue: typed.get(k) ?? text(q[k] ?? null), ...(k === 'longest' ? { placeholder: 'any' } : {}), ...(bad?.key === k ? { 'aria-invalid': 'true', 'aria-describedby': 'hp-bad' } : {}), oninput: (e: Event) => typed.set(k, (e.currentTarget as HTMLInputElement).value) }), h('small', {}, unit)))),
      h('label', { 'data-k': 'l-want', title: 'The helper looks hardest for the best motor in this. It shows the best in the others too.' }, h('span', {}, 'What matters most'), h('select', { id: 'hp-want', onchange: (e: Event) => { ask = { ...ask!, want: (e.currentTarget as HTMLSelectElement).value as Want }; } }, ...(Object.keys(WANTS) as Want[]).map((w) => h('option', { value: w, selected: w === q.want }, WANTS[w].name)))),
      h('div', { className: 'ask-b', 'data-k': 'ask-b' }, h('button', { type: 'submit', className: 'main', id: 'hp-go' }, state === 'new' ? 'Find motors' : 'Find again'), ...(state === 'busy' ? [h('button', { type: 'button', id: 'hp-stop', onclick: () => { stop(); paint(); box.querySelector<HTMLElement>('#hp-go')?.focus(); } }, 'Stop')] : []),
        h('button', { type: 'button', id: 'hp-bench', className: 'quiet', title: 'Its diameter, impulse and burn time, and the batch of the sandbox', onclick: () => fill(ofBench(ask!.want)) }, 'Numbers of the motor on the bench'), h('button', { type: 'button', id: 'hp-order', className: 'quiet', title: `${hooks.order().code}: its diameter, impulse, temperatures, limits and number of motors`, onclick: () => fill(ofOrder()) }, 'Numbers of the contract')),
      ...(q.rest ? [h('p', { className: 'ask-r', 'data-k': 'rest' }, `With the other limits of ${q.rest.code} too. ${burnWords(q) ?? 'The burn time is yours now, within 8%.'} `, h('button', { type: 'button', className: 'textual', id: 'hp-free', onclick: () => { const { rest: _, ...free } = ask!; ask = free; paint(); } }, 'Leave them out'))] : []));
  };
  const rows = () => {
    const q = asked!, T = 1.12 * Math.max(q.time, ...answers.map((a) => a.draft.time)), want = q.impulse / q.time, F = 1.15 * Math.max(want, ...answers.map((a) => factsOf(a.draft.d).thrust)), span = Math.max(...answers.map((a) => a.draft.length)) * 1.04;
    const code = hooks.order().code, direct = !!hooks.use && draftFor(q, code); // a draft for the contract on the bench goes straight to it: one press, where the way through the sandbox took four
    return h('ul', { className: 'motors drafts', 'data-k': 'drafts' }, ...answers.map((a) => {
      const x = a.draft, name = headOf(a), f = factsOf(x.d), dash = `<path class="k-want" d="M0.5 34V${(34 - (32 * want) / F).toFixed(1)}H${((80 * q.time) / T).toFixed(1)}V34"/></svg>`, pic = h('span', { className: 'pic', innerHTML: toScale(x.d, span, 1.05 * q.od) }), line = h('span', { className: 'curve', innerHTML: trace(f.f, T, F, 80, 34).replace('</svg>', dash) }), id = JSON.stringify(x.d).length + x.mass.toFixed(4) + x.cost.toFixed(0);
      const nums = [`⌀ ${whole(x.d.caseOd)} × ${whole(x.length)} mm`, `${amount(x.mass, x.mass < 10 ? 1 : 0)} kg`, pounds(x.cost), sayDays(x.days), oneIn(x.lost), `${amount(x.impulse, x.impulse < 20 ? 1 : 0)} kN·s`, `${x.time.toFixed(1)} s`, `${x.peak.toFixed(1)} MPa`], beside = besideOf(a, answers, q);
      return h('li', { 'data-k': id }, h('button', { type: 'button', className: 'mot', title: 'Put it on the bench, in the sandbox', onclick: () => hooks.load({ ...x.d, name: nameOfDraft(x.family) }, `${name}: this draft is on the bench.`, q) }, h('span', { className: 'what' }, h('b', {}, name), h('span', {}, `${FAMILY[x.family][0].toUpperCase()}${FAMILY[x.family].slice(1)}, ${whyOf(x.d).slice(1).map((w) => w.name).join(', ')}`), ...(beside ? [h('small', {}, beside)] : []), ...x.misses.map((m) => h('small', { className: 'miss' }, `Misses: ${m.label.toLowerCase()} ${m.is}, asked ${sayLimit(m.limit)}`)), ...(x.left.length ? [h('small', {}, `Left to you: ${x.left.map((m) => m.label.toLowerCase()).join(', ')}`)] : [])), pic, line, ...nums.map((t, i) => h('span', { className: 'n', 'data-t': COLS[i + 3] === 'Batch' ? batchOf(q) : COLS[i + 3] }, t))),
        ...(direct ? [h('div', { className: 'take' }, h('button', { type: 'button', className: 'use', title: 'Puts it on the contract and checks it. Undo brings back the design that you had', onclick: () => hooks.use!({ ...x.d, name: nameOfDraft(x.family) }, `${name}: this draft is on the contract.`) }, `Use for contract ${code}`), h('button', { type: 'button', className: 'quiet', onclick: () => hooks.load({ ...x.d, name: nameOfDraft(x.family) }, `${name}: this draft is on the bench.`, q) }, 'Open in the sandbox'))] : []),
        h('details', { className: 'why' }, h('summary', {}, 'Why it looks like this'), h('dl', {}, ...[...sizesFor(x.d, x.family), ...whyOf(x.d)].flatMap((w) => [h('dt', {}, w.name), h('dd', {}, `${w.why} `, h('a', { href: `${hooks.site}${w.page}/`, target: '_blank', rel: 'noopener' }, 'Read more'))]))));
    }));
  };
  const say = () => {
    if (bad) return [h('p', { id: 'hp-bad', className: 'bad', role: 'alert', 'data-k': 'bad' }, bad.text)]; if (state === 'new') return [h('p', { className: 'hint', 'data-k': 'say' }, 'Say what the motor has to do. The helper sizes about thirty motors with the rules of the game, looks further where none of them does it, and shows up to five that differ. They are drafts with some room in them: there is work left for you. They open in the sandbox, and Send to the contract takes one from there.')];
    const plain = answers.filter((a) => !a.draft.misses.length), fit = plain.filter((a) => doesAll(a.draft)).length, n = answers.length;
    if (state === 'busy' && wider) return [h('p', { className: 'hint busy', 'data-k': 'say' }, h('progress', { 'aria-label': 'Looking for a diameter' }), ` None of the ${own} motors does it. Looking for a diameter at which one does: ${whole(wider)} mm.`)];
    if (state === 'busy') return [h('p', { className: 'hint busy', 'data-k': 'say' }, h('progress', { max: of, value: done, 'aria-label': 'Motors tried' }), ` Motor ${Math.min(done + 1, of)} of ${of}. ${n ? 'You can take one now, or wait for better ones.' : ''}`)];
    const on = `${state === 'stopped' ? `Stopped after ${done} motors. ` : ''}`; if (fit) return [h('p', { className: 'hint', role: 'status', 'data-k': 'say' }, `${on}${fit === 1 ? 'One draft does' : `${fit} drafts do`} what you asked. ${draftFor(asked, hooks.order().code) && hooks.use ? `“Use for contract ${hooks.order().code}” puts one on the contract and checks it.` : 'Click one to put it on the bench.'} They are the best of the ${done} tried and not the best there is: another metal or another size may still beat them.`)]; if (state === 'stopped') return [h('p', { className: 'hint', role: 'status', 'data-k': 'say' }, `${on}None of them does what you asked yet.`)];
    if (plain.length) return [h('p', { className: 'lead', role: 'status', 'data-k': 'say' }, `${plain.length === 1 ? 'One draft does' : `${plain.length} drafts do`} all but what stands under them as left to you. None of the ${done} motors that were tried does that too.`)];
    const ob = why ?? { text: '', od: null }; return [h('p', { className: 'lead', role: 'status', 'data-k': 'say' }, `None of the ${own} motors that were tried does all of this${n ? '. The nearest are below' : ''}. ${ob.text}`), ...(ob.od ? [h('button', { type: 'button', id: 'hp-try', 'data-k': 'try', onclick: () => { typed.clear(); ask = { ...asked!, od: ob.od! }; find(); } }, `Try ${whole(ob.od)} mm`)] : [])];
  };
  const paint = () => { ask ??= ofBench(); morph(box, [form(), h('div', { className: 'ask-s', 'data-k': 'ask-s' }, ...say()), ...(answers.length ? [h('div', { className: 'mot-h drafts-h', 'aria-hidden': 'true', 'data-k': 'cols' }, ...COLS.map((c) => h('span', {}, c === 'Batch' ? batchOf(asked!) : c))), rows()] : [])]); };
  return { box, open() { if (state === 'new' && !typed.size) ask = hooks.sandbox() ? ofBench(ask?.want) : ofOrder(); paint(); }, close: () => stop() };
}
