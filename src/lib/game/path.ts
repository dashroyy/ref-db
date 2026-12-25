// The path of a first contract: seven steps from the order to the delivered batch, and one sentence that says what to do now. It is no script: the page says how the game stands (Here), and pathOf
// answers with the step, the words and the thing to press. So it is right wherever the player goes, also backwards. No page in here. The strip and the pointer are in src/game/path.ts.
//
//   STEPS          the seven steps, in their order
//   pathOf(here)   the step that is due, which ones are behind, what to say, and where the pointer goes
//   followed(...)  whether the strip is there: until the first batch is accepted, unless it was closed, and later for who asks for it
//
// A line that is missed never gets a direction or an amount here: the words say what the line is about and where the rows are that move it. What a row does stands under the row.

export type Step = 'order' | 'check' | 'change' | 'make' | 'call' | 'fire' | 'deliver';
/** `at`: the place that a press on the step shows, whether it is due or not. */
export const STEPS: { key: Step; name: string; what: string; at: string[] }[] = [
  { key: 'order', name: 'Order', what: 'Read what the customer wants', at: ['#card .lines', '#m-contract', '[data-go=studio]'] }, { key: 'check', name: 'Check', what: 'Set the motor against the order', at: ['#b-check', '[data-go=studio]'] }, { key: 'change', name: 'Change', what: 'Put right what it misses', at: ['#props', '[data-go=studio]'] }, { key: 'make', name: 'Make', what: 'Choose how it is made and inspected', at: ['#making', '[data-go=make]'] },
  { key: 'call', name: 'Call', what: 'Say what the gauges will read', at: ['#call', '[data-go=range]'] }, { key: 'fire', name: 'Fire', what: 'Fire the first motor', at: ['#b-fire', '[data-go=range]'] }, { key: 'deliver', name: 'Deliver', what: 'Fire the batch for the customer', at: ['#b-batch', '[data-go=range]'] },
];

/** How the game stands. `missed`: the lines that the last check found missing, the first to read first, or null before any check. `stale`: the design has changed since that check. `row`: the row that the player has
 * been led to, and whether a line under it says what it does (Simple has one). `list`: a list of options lies over the rows. `tries`: how many checks in a row have missed the same line first. `made`: Make has been open for this order. `call`: which of its three boxes are
 * still empty, or 'locked' after the first firing. `gone`: what has become of the motor on the stand. `batch`: null as long as the rack is not on the screen. */
export interface Here {
  tab: 'design' | 'make' | 'fire'; bench: 'contract' | 'sandbox' | 'lesson'; who: string; qty: number; lines: number; read: boolean; missed: { key: string; label: string }[] | null; stale: boolean; row: { key: string; label: string; told?: boolean } | null; list: boolean; tries: number; made: boolean;
  call: string[] | 'locked'; own: boolean; gone: 'no' | 'count' | 'burning' | 'held' | 'lost'; batch: null | 'firing' | 'taken' | 'back'; goals?: boolean;
}
/** `say`: one sentence or two short ones. `at`: where the pointer goes, the first of these that is on the page. `over`: what it passes on its way, to show what the words speak of. `sweep`: it runs down the thing, line by line, and does not press. `next`: a button of the strip itself, for a deed that is only reading. */
export interface Now { step: Step | null; done: Step[]; say: string; at: string[]; over?: string; sweep?: boolean; next?: string }

/** What a missed line means, for somebody who meets it for the first time. It names no direction and no amount. */
export const MEANS: Record<string, string> = {
  impulse: 'It pushes too little in all.', area: 'Its push is too uneven.', burst: 'The case is too weak for the pressure.', heat: 'The case gets too hot.', nozzle: 'The jet comes off the cone.', port: 'The hole is too tight for the gas.', length: 'It is too long.', ash: 'Its smoke is too thick.',
  burnMin: 'It burns out too soon.', burnMax: 'It burns for too long.', wear: 'The throat wears too much.', skin: 'Its outside gets too hot.', boost: 'The start is too weak against the rest.', sustain: 'The second part of the push is uneven.', tail: 'The tail is too short.', thrust: 'It pushes too hard.',
};
const before = (s: Step) => STEPS.slice(0, STEPS.findIndex((q) => q.key === s)).map((q) => q.key), one = (n: number, a: string) => `${n} ${a}${n === 1 ? '' : 's'}`;

export function pathOf(h: Here): Now {
  const to = (step: Step, say: string, at: string[] = [], o: Partial<Now> = {}): Now => ({ step, done: before(step).filter((s) => (s !== 'make' || h.made) && (s !== 'change' || !h.missed?.length) && (s !== 'check' || (!!h.missed && !h.stale))), say, at, ...o });
  if (h.bench === 'sandbox' && h.tab !== 'fire') return { step: null, done: [], say: 'The sandbox has no order: build any motor and try it. Your contract waits behind this tab.', at: ['#m-contract'] };
  if (h.bench === 'lesson') return { step: null, done: [], say: h.goals ? 'Every goal is met. Go on with the next lesson, or leave for your contract.' : 'A lesson: change the motor until its goals are ticked. Leave brings you back.', at: h.goals ? ['#b-check', '#card .head button:last-child'] : ['#card .goals', '#card .head button:last-child'] };
  if (h.batch === 'firing') return to('deliver', `All ${h.qty} motors are fired, one after the other.`);
  if (h.batch === 'taken') return { step: null, done: STEPS.map((s) => s.key), say: `${h.who} has taken the batch. That is the whole game. The next contract waits.`, at: ['#b-next'] };
  if (h.batch === 'back') return to('make', 'Sent back: too many motors were lost. Read what broke them, then improve the motor.', ['#b-improve', '#b-next', '#debrief .acts button']);
  if (h.tab === 'fire') return onRange(h, to);
  const miss = h.missed, first = miss?.[0], range = ['#b-range'];
  if (h.list) return to('change', 'Point at an option to see your motor with it. Press it to take it.', ['#pick-l [role=option]:not([aria-selected=true])', '#pick-l']);
  if (!miss) return h.read ? to('check', 'Does this first draft do what the order asks? Check it.', ['#b-check']) : to('order', `${h.who} wants ${one(h.qty, 'motor')}. These ${h.lines} lines say what each has to do.`, ['#card .lines'], { over: '#order-t', sweep: true, next: 'Next' });
  if (h.stale) return to('check', miss.length ? 'The motor has changed. Check it again: are the red lines met now?' : 'The motor has changed. Check it again.', ['#b-check']);
  if (first) {
    if (h.row) return to('change', `This is ${h.row.label}. ${h.row.told ? 'The line under it says what it does. ' : ''}Change it, then check again.`, [`#f-${CSSkey(h.row.key)}`, `#c-${CSSkey(h.row.key)}`]);
    const ways = [`#card [data-k='cure-${first.key}'] button:not(.ask)`, `#card [data-k='cure-${first.key}-burst'] button`, `#card details[data-k='${first.key}'] summary`, '#card .checks .bad summary'];
    if (h.tries >= 3) return to('change', 'Still missed. “Is one change enough?” tries one change after another for you.', [`#card [data-k='ask-${first.key}']`, ...ways]);
    return to('change', `${MEANS[first.key] ?? `It misses ${one(miss.length, 'line')}.`} After “Change” stand the rows that move it. Press one.`, ways, { over: `#card details[data-k='${first.key}'] summary` });
  }
  if (h.call === 'locked') return to('deliver', 'Every line is met, and your call stands. Go to the range and deliver the batch.', range);
  if (h.tab === 'make') return to('make', 'Each row shows its price, its days and the motors lost. Choose, then go to the range.', range, { over: '#making .choice .on, #making .choice' });
  return h.made ? to('call', 'Every line is met. Take the motor to the range.', range) : to('make', 'Every line is met. Next: how the motors are made and inspected.', ['[data-go=make]'], { over: '#state' });
}
/** A key such as rear.share in a selector. */
const CSSkey = (k: string) => k.replace(/\./g, '\\.');

function onRange(h: Here, to: (step: Step, say: string, at?: string[], o?: Partial<Now>) => Now): Now {
  if (h.bench !== 'contract' || !h.own) { const say = h.gone === 'no' ? 'Fire it and watch the gauges. Nothing is at stake here.' : h.gone === 'count' ? 'The siren sounds, and then it burns.' : h.gone === 'burning' ? 'The two curves are what the gauges read.' : 'Fire it again, or go back.'; return { step: null, done: [], say, at: h.gone === 'no' ? ['#b-fire'] : h.gone === 'held' || h.gone === 'lost' ? (h.bench === 'contract' ? ['#s-own'] : ['[data-go=studio]']) : [] }; }
  if (h.gone === 'count') return to('fire', 'The siren sounds. In a few seconds it burns.');
  if (h.gone === 'burning') return to('fire', 'It burns from the hole outwards. The curves are what the gauges read.');
  const miss = h.missed?.length ?? 0, open = !h.missed || h.stale;
  if (open) return h.call === 'locked' || h.gone !== 'no' ? to('check', 'This motor has changed since its check. Go back and check it before the batch.', ['[data-go=studio]']) : to('check', 'This motor is not checked. Check it before you fire: a missed line means no delivery.', ['#call-warn button', '[data-go=studio]']);
  if (miss) return to('change', `It misses ${one(miss, 'line')} of the order, so the customer will not take it. Put that right first.`, ['#call-warn .missed button', '[data-go=studio]']);
  if (h.gone === 'lost') return to('deliver', `This one was lost, and the report says why. The customer still takes the batch if few are lost.`, ['#b-batch']);
  if (h.call === 'locked') return to('deliver', h.gone === 'held' ? `It held. Now deliver: all ${h.qty} motors are fired for the customer.` : `Your call stands. Deliver the batch: all ${h.qty} motors are fired.`, ['#b-batch']);
  if (h.call.length) return to('call', h.call.length === 3 ? 'Make your call: what will the gauges read? The numbers for 20 °C stand under the boxes.' : `${h.call.length === 2 ? 'Two boxes are' : 'One box is'} left. An empty box brings no points.`, h.call.map((id) => `#${id}`), h.call.length === 3 ? { over: '#call-note' } : {});
  return to('fire', 'The call is ready. Fire the first motor.', ['#b-fire']);
}

/** Is the strip on the page? `delivered`: the contracts that are finished. `kept`: what the player has said about it: 'off' closed it, 'on' asked for it from Guide. */
export const followed = (delivered: number, kept: 'on' | 'off' | null) => (kept ? kept === 'on' : delivered === 0);
