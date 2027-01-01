// The campaign on the page: its list in the contracts window, and what the report of a batch says about the decision on which its order turned. What it says is worked out in src/lib/game/campaign.ts.
//
//   campaignPage(body, hooks)         the page of the board: nine rows, in the order in which they are best played, and none is locked. A row opens to the paper of its order. Over them the total against
//                                     the chief engineers (lib/game/home.ts), and once all nine are delivered the page that closes the campaign: nine customers, nine medals, a letter, and the goal of a second pass
//   fold(key, cls, cells, inside, …)  a row that opens in place, for this page and for the other pages of the board
//   letterOf(mission, site, …)        what stands under the contract itself (letter.ts): the first draft, and what to read
//   reads(word, pages, site)          links to sections of the site, also for the card in the panel (panel.ts)
//   lessonOf(code, side, shots, site) the debrief of a batch, for its report (rack.ts), of the campaign or of a special contract, or null for another order
import { DECISIONS } from '../lib/game/decided.ts';
import { ASK_LESSON, practiceOf } from '../lib/game/schools.ts';
import { leadTo, type Lead } from './chiefside.ts';
import { debriefOf, debriefOfSpecial, stagesOf, type Debrief, type Side, type Stage } from '../lib/game/campaign.ts';
import type { Career } from '../lib/game/career.ts';
import type { Shot } from '../lib/game/contract.ts';
import { MISSIONS, anchorOf, missionOf, specialOf, type Mission, type Page } from '../lib/game/missions.ts';
import { CUSTOMERS } from '../lib/game/orders.ts';
import { medal, nameOf } from './board.ts';
import { badge } from './brand.ts';
import { firm } from './company.ts';
import { batchPays, pounds } from '../lib/game/company.ts';
import { h } from './dom.ts';
import { named } from './words.ts';
import { PHASE_SAYS } from '../lib/game/missions.ts';
import { AHEAD_SAY, CHIEFS, CHIEFS_SAY, closingOf, saySum, sumOf, type Sum } from '../lib/game/home.ts';

/** What a phase of the campaign is, for the box of its name. */
export const phaseSays = (name: string) => { const s = PHASE_SAYS[name] ?? ''; return `${s[0].toUpperCase()}${s.slice(1)}. This is what the contract is about. The website around this game has pages on it.`; };

/** "Read first: Trade study, “Musts and wants”; …", each page a link to that section of the site. */
export const reads = (word: string, pages: Page[], site: string) => h('p', { className: 'pages' }, h('b', {}, `${word}: `), ...pages.flatMap((p, i) => [i ? '; ' : '', h('a', { href: `${site}${p.slug}/#${anchorOf(p.part)}`, target: '_blank', rel: 'noopener' }, `${p.title}, “${p.part}”`)]), '.');
/** `fresh`: the player has no design for it yet, so the first draft would come on the bench. `done`: a customer has taken a batch. */
/** “Practise first: lesson 5, Strength for its weight (about 3 minutes)”: the lesson of Learn that teaches the decision of this contract (schools.ts). The page opens it. */
const practise = (m: Mission): Node[] => { const p = practiceOf(m); return p ? [h('p', { className: 'pages practise', 'data-k': 'practise' }, h('b', {}, 'Practise first: '), h('button', { type: 'button', className: 'textual', textContent: p.says, onclick: (e: Event) => e.currentTarget!.dispatchEvent(new CustomEvent(ASK_LESSON, { detail: p.lesson.key, bubbles: true })) }), '.')] : []; };
export const letterOf = (m: Mission, site: string, fresh: boolean, done: boolean): Node[] => [...(fresh ? [h('p', { className: 'bench' }, m.bench)] : []), ...practise(m), reads('Read first', m.before, site), ...(done ? [reads('Read on', m.after, site)] : [])];

/** A row that opens in place. `cells`: what stands in the row. `inside`: puts into the row what it opens to, when somebody looks at it. `open`: the keys of the rows that are open, so that they stay so when the page is drawn again. */
export function fold(key: string, cls: string, cells: (Node | string)[], inside: (box: HTMLDetailsElement) => void, open: Set<string>, toggled?: (box: HTMLDetailsElement) => void) {
  const box = h('details', { className: `stage ${cls}`, 'data-k': key, open: open.has(key) }, h('summary', {}, ...cells)), fill = () => { if (box.open && box.childElementCount === 1) inside(box); }; fill();
  box.ontoggle = () => { fill(); open[box.open ? 'add' : 'delete'](key); toggled?.(box); }; return box;
}
/** Two bars on one scale: the player's points of the campaign, and those of the chief engineers. */
const versus = (s: Sum) => { const bar = (name: string | (Node | string)[], v: number, cls: string) => { const i = h('i'); i.style.width = `${(100 * v) / s.of}%`; return h('div', { className: cls }, h('span', {}, ...(typeof name === 'string' ? [name] : name)), h('div', { className: 'meter' }, i), h('b', { className: 'n' }, String(v))); }; return h('div', { className: 'versus', role: 'img', 'aria-label': saySum(s) }, bar([firm().logo(18), ' Your company'], s.yours, 'vs-mine'), bar('Chief engineers', s.chiefs, 'vs-theirs')); };
/** The page that closes the campaign: the nine customers with the nine medals and their points beside the chief engineers’, a letter, and the goal of a second pass. `fresh`: nobody has seen it yet, so it stands open. */
function closing(c: Career, s: Sum, fresh: boolean, seen: () => void) {
  const l = closingOf(s), all = stagesOf(c), box = h('details', { className: 'closing', open: fresh },
    h('summary', {}, h('b', {}, 'The campaign is complete'), h('span', {}, `${s.yours} of ${s.of} points, and a letter from the chief engineers`)),
    h('article', { className: 'sheet' }, h('div', { className: 'num' }, h('span', {}, 'The campaign'), h('span', {}, 'All nine delivered')), h('h3', {}, l.head),
      h('ol', { className: 'nine' }, ...all.map((q) => h('li', { title: `${q.m.order.title}, for ${CUSTOMERS[q.m.order.customer].name}` }, badge(q.m.order.customer, 34), medal(q.done!.medal, 26), h('b', { className: 'n' }, String(q.done!.total)), h('small', {}, s.ahead.includes(q.m.code) ? h('span', { className: 'ok' }, `✓ chief ${CHIEFS[q.m.code]}`) : `chief ${CHIEFS[q.m.code]}`), h('span', { className: 'sr' }, `${q.m.order.title}: ${q.done!.total} points, ${nameOf(q.done!.medal).toLowerCase()}. The chief engineer has ${CHIEFS[q.m.code]}.`)))),
      ...l.text.map((t) => h('p', {}, t)), h('p', { className: 'cl-from' }, l.from), h('p', { className: 'cl-goal' }, h('b', {}, l.goal), s.beaten ? '' : ` ${AHEAD_SAY}`)));
  if (fresh) seen(); else box.ontoggle = () => { if (box.open) seen(); }; return box;
}

/** `paper`: the card of an order as on the other page of the board. `now`: the code of the order on the bench. `open`: the rows that are open, so that they stay so when the page is drawn again. `fresh`: the page that closes the
 * campaign has not been seen yet; `seen` says that it has. */
export interface CampaignHooks { career: Career; now: string; open: Set<string>; has(code: string): boolean; paper(m: Mission): HTMLElement; fresh?: boolean; seen?(): void }
export function campaignPage(body: HTMLElement, q: CampaignHooks) {
  const all = stagesOf(q.career), won = all.filter((s) => s.done).length, sum = sumOf(q.career); if (!q.open.size) { const s = all.find((x) => x.m.code === q.now && !x.done && !x.back) ?? all.find((x) => x.next); if (s) q.open.add(s.m.code); } // the one that is worked on, or the next one
  const words = (s: Stage) => { const so = s.back ? 'Sent back' : q.now === s.m.code ? 'On the bench' : q.has(s.m.code) ? 'Begun' : ''; return s.done ? `${s.done.total} ${nameOf(s.done.medal).toLowerCase()}` : !s.next ? so || 'Not started' : `Next${so ? `, ${so.toLowerCase()}` : ''}`; };
  const state = (s: Stage): Node[] => (s.done ? [medal(s.done.medal, 22), h('span', {}, h('b', { className: 'n' }, String(s.done.total)), words(s).replace(/^\d+/, ''))] : [h('span', { className: s.back ? 'bad' : s.next ? 'next' : '' }, words(s))]);
  /** Beside a delivered contract: what the chief engineer's motor is worth, and a tick where the player has more. */
  const chief = (s: Stage) => { const p = CHIEFS[s.m.code], ahead = sum.ahead.includes(s.m.code); return s.done && p ? h('small', { className: `chief${ahead ? ' ok' : ''}`, title: ahead ? `You are ahead of the chief engineer, whose motor is worth ${p} points` : `The chief engineer’s motor is worth ${p} points` }, `${ahead ? '✓ ' : ''}chief ${p}`) : h('small', { className: 'chief' }); };
  const row = (s: Stage) => {
    const { m } = s, who = CUSTOMERS[m.order.customer].name, paid = pounds(batchPays(m.order)), p = CHIEFS[m.code], box = h('details', { className: `stage${s.next ? ' at' : ''}`, 'data-k': m.code, open: q.open.has(m.code) }, h('summary', { 'aria-label': `${m.n}, ${m.name}, about ${DECISIONS[m.phase]?.what ?? 'its phase'}: ${m.order.title}. ${who}. A delivery pays ${paid}. ${words(s)}${s.done && p ? `. The chief engineer has ${p}${sum.ahead.includes(m.code) ? ', and you are ahead' : ''}` : ''}` }, h('span', { className: 'n' }, String(m.n)), h('b', {}, ...named(m.name, phaseSays(m.name))), h('span', {}, m.order.title, h('small', { className: 'turns' }, `about ${DECISIONS[m.phase]?.what ?? 'its phase'}`)), h('small', { className: 'for' }, badge(m.order.customer, 18), who), h('small', { className: 'pays', title: `A delivery pays ${paid} for the whole batch of ${m.order.qty.toLocaleString('en-GB')}` }, `pays ${paid}`), ...(won ? [chief(s)] : []), h('span', { className: 'state' }, ...state(s))));
    const fill = () => { if (box.open && box.childElementCount === 1) box.append(q.paper(m)); }; fill(); box.ontoggle = () => { fill(); q.open[box.open ? 'add' : 'delete'](m.code); }; return box; // the paper is made when somebody looks at it
  };
  body.replaceChildren(h('p', {}, 'Nine contracts, from easy to hard. Each one is about one decision in the making of a motor, and the last one needs all of them. You can take them in any order.'),
    ...(sum.all ? [closing(q.career, sum, !!q.fresh, () => q.seen?.())] : []),
    h('div', { className: 'lead' }, h('h3', {}, 'The campaign'), h('p', { className: 'hint' }, won === all.length ? 'All nine are delivered. Each keeps your best score, and can be taken again.' : `${won} of ${all.length} delivered.`), h('ol', { className: 'steps', 'aria-hidden': 'true' }, ...all.map((s) => h('li', { className: s.done ? 'done' : s.next ? 'at' : '' })))),
    ...(won ? [h('div', { className: 'cg-total' }, versus(sum), h('p', { className: 'hint' }, `${CHIEFS_SAY} ${AHEAD_SAY}`))] : []),
    h('div', { className: `stages${won ? ' vs' : ''}` }, ...all.map(row)), h('p', { className: 'hint' }, 'The results count in your career and in the books of your company, like those of every other contract. Customers and rivals are invented. Costs, days and points are game values.'));
}

/** The decision of an order of the campaign in short, for the line at the top of the report (lib/game/decided.ts), or null for another order. */
export const decisionOf = (code: string, you: Side, shots: Shot[]) => { const m = missionOf(code); if (!m) return null; const d = debriefOf(m, you, shots); return { phase: m.phase, what: d.what, answered: d.answered }; };
/** What decided it, the numbers that show it, how a chief engineer would have done it, and the pages to read. */
export const lessonOf = (code: string, you: Side, shots: Shot[], site: string, lead?: Lead): Node[] | null => { const m = missionOf(code), s = specialOf(code), to = (chief: Side['d']) => (lead ? leadTo(you.d, chief, lead) : []); return m ? nodesOf(debriefOf(m, you, shots), `Campaign, ${m.n} of ${MISSIONS.length}: ${m.name}`, 'What decided it: ', site, to(m.chief)) : s ? nodesOf(debriefOfSpecial(s, you), 'Special contract', 'What it shows: ', site, to(s.chief)) : null; };
function nodesOf(d: Debrief, head: string, title: string, site: string, lead: Node[]): Node[] {
  const asked = d.facts.some((f) => f.need), row = (f: Debrief['facts'][number]) => h('tr', { className: f.key ? 'turn' : '' }, h('th', { scope: 'row' }, ...(f.ok === undefined ? [] : [h('span', { className: `ck ${f.ok ? 'ok' : 'bad'}`, role: 'img', 'aria-label': f.ok ? 'stands' : 'still open' }, f.ok ? '✓' : '✕'), ' ']), f.name, ...(f.about ? [h('small', {}, f.about)] : [])), h('td', {}, f.yours), h('td', {}, f.chief), ...(asked ? [h('td', {}, f.need)] : []));
  return [h('section', { className: 'lesson', 'aria-labelledby': 'mission-t' }, h('div', { className: 'num' }, h('span', {}, head), h('span', { className: d.answered ? 'ok' : 'bad' }, d.answered ? '✓ Answered' : 'Still open')), h('h3', { id: 'mission-t' }, `${title}${d.what}`), ...d.said.map((t) => h('p', {}, t)),
    h('table', { className: `facts${asked ? ' asked' : ''}` }, h('thead', {}, h('tr', {}, h('th', {}, h('span', { className: 'sr' }, 'Number')), h('th', { scope: 'col' }, ...firm().tag()), h('th', { scope: 'col' }, 'Chief engineer'), ...(asked ? [h('th', { scope: 'col' }, 'Asked')] : []))), h('tbody', {}, ...d.facts.map(row))),
    h('h4', {}, 'How a chief engineer would have done it'), ...d.chief.map((t) => h('p', {}, t)), ...lead, reads('Read on', d.pages, site), h('p', { className: 'hint' }, 'Costs, days and what counts as answered are game values. The other numbers are worked out from the two designs.'))];
}
