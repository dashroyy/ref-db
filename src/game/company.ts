// The player's company on the page: the small window in which it is founded, its letterhead, its accounts, a statement for each contract, and
// the best results of the week. What the numbers mean is in src/lib/game/company.ts. Everything a person typed goes in as text, never as HTML.
//
//   firm()              the one company of the page. The rest are its members:
//   name, on(f)         the name, '' if it has none; f gets the company now and after each change
//   first(), edit()     the window for the name and the mark: once, before the first contract, and at any time
//   head(box), tag()    the title bar of the contract board; the player's side in a table of bids
//   letterhead()        for a sheet of paper, or null without a name
//   page(tab, body)     the pages of the board: 'accounts' and 'week'
//   line(order, money)  what a delivery came to, for the debrief, with a button for its statement
import { dayOf, holds, type Career } from '../lib/game/career.ts';
import { COMPANY_KEY, HUES, LONGEST, ROWS, SHAPES, SIZES, bankSays, bestOf, booksOf, cleanLetters, cleanName, growthOf, ideaFor, incomeOf, ledgerOf, lettersOf, madeFor, netOf, payOf, pounds, readCompany, readMark, sayDay, sayWeek, standings, titleOf, weekOf, type Best, type Company, type Entry, type Mark, type Money, type ShapeKey } from '../lib/game/company.ts';
import type { Order } from '../lib/game/contract.ts';
import { oneIn } from '../lib/game/making.ts';
import { CUSTOMERS, readCode, type CustomerKey } from '../lib/game/orders.ts';
import { badge, medal, nameOf, svg, type makeOrders } from './board.ts';
import { h } from './dom.ts';
import { makeWindow } from './report.ts';

/** What the board lends to the pages of the company. `codes`: the orders on the player's desk, the one on the bench first. */
export interface FirmHooks { career(): Career; orders: ReturnType<typeof makeOrders>; codes(): string[]; kept(): boolean }
export type FirmTab = 'accounts' | 'week';

/** The mark of the company, in the style of the customers' marks: an outline and two letters in one colour. `size`: px at 100%. */
export function mark(m: Mark, size = 36) {
  const s = SHAPES[m.shape]; return svg('svg', { viewBox: '0 0 36 36', class: 'co-mark', style: `--h: ${m.hue}; width: ${size / 10}rem; height: ${size / 10}rem`, 'aria-hidden': 'true' }, svg('path', { d: s.d }), svg('text', { x: 18, y: s.y, 'text-anchor': 'middle', 'dominant-baseline': 'central', style: `font-size: ${(16 * s.k).toFixed(1)}px` }, m.text));
}
const bdi = (name: string) => h('bdi', {}, name), many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, minus = (v: number) => pounds(-v), nameFor = (key: string) => CUSTOMERS[key as CustomerKey]?.name ?? 'Customer', short = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
/** A small line of a few facts. It breaks between them, and not inside an order number. */
const small = (...facts: string[]) => h('small', {}, ...facts.map((f, i) => h('span', { className: 'whole' }, `${f}${i < facts.length - 1 ? ', ' : ''}`)));
const copyKey = (text: () => string, name: string) => h('button', { type: 'button', textContent: name, onclick: async (e: Event) => { const b = e.currentTarget as HTMLElement; try { await navigator.clipboard.writeText(text()); b.textContent = 'Copied'; } catch { prompt('Copy this', text()); } setTimeout(() => { b.textContent = name; }, 2500); } });

let one: ReturnType<typeof makeFirm> | null = null; export const firm = () => (one ??= makeFirm());
function makeFirm() {
  // read again before each change, because another tab may have changed it too
  let co: Company | null = null, hooks: FirmHooks | null = null; const told: ((c: Company | null) => void)[] = [], read = () => { try { const s = localStorage.getItem(COMPANY_KEY); if (s !== null) co = readCompany(s) ?? co; } catch { /* private window: the company lives as long as the page */ } return co; }, tell = () => { for (const f of told) f(co); };
  const put = (c: Company) => { co = c; try { localStorage.setItem(COMPANY_KEY, JSON.stringify(c)); } catch { /* private window */ } tell(); }; read(); addEventListener('storage', (e) => { if (e.key === COMPANY_KEY) { read(); tell(); } });
  const career = (): Career => hooks?.career() ?? { done: [], streak: { n: 0, best: 0, last: '' } }, window_ = (id: string, title: string) => { document.body.append(h('dialog', { id, className: 'win' })); return makeWindow(id, title); };

  // ---- the name and the mark ----
  let naming: ReturnType<typeof makeWindow> | null = null, settle: () => void = () => {};
  const ask = (first: boolean, then?: () => void) => {
    if (!naming) { naming = window_('firm', ''); naming.box.addEventListener('close', () => settle()); } const win = naming, was = read(), idea = ideaFor(Math.random), start = was?.name ? { name: was.name, mark: was.mark } : idea; let shape = start.mark.shape, hue = start.mark.hue, saved = false;
    win.box.querySelector('h2')!.textContent = was?.name ? 'Name and mark of the company' : 'Your company';
    const name = h('input', { type: 'text', id: 'co-name', autocomplete: 'off', spellcheck: false, value: start.name, 'aria-describedby': 'co-said' }), text = h('input', { type: 'text', id: 'co-text', autocomplete: 'off', spellcheck: false, value: was?.name && was.mark.text !== lettersOf(was.name) ? was.mark.text : '' }), said = h('p', { id: 'co-said', className: 'hint', role: 'status' }), view = h('div', { className: 'sheet co-view' });
    const now = () => { const n = cleanName(name.value); return { name: n, mark: readMark({ text: cleanLetters(text.value) || lettersOf(n || titleOf(null)), shape, hue }) }; };
    const draw = () => { const n = now(), all = Array.from(name.value.trim()).length; view.replaceChildren(paper({ ...n, founded: was?.founded || since() })); text.placeholder = lettersOf(n.name || titleOf(null)); said.className = 'hint'; said.textContent = all > LONGEST && n.name.length < name.value.trim().length ? `The first ${LONGEST} characters count.` : ''; name.removeAttribute('aria-invalid'); for (const m of win.body.querySelectorAll<SVGElement>('.co-shapes .co-mark')) m.style.setProperty('--h', String(n.mark.hue)); };
    const since = () => [dayOf(), ...career().done.map((r) => r.when.slice(0, 10)).filter((d) => d > '2000')].sort()[0]; // a player from before the companies has had one all along
    const radios = <T,>(group: string, title: string, all: [string, T][], is: (v: T) => boolean, face: (v: T) => Node, pick: (v: T) => void) => h('fieldset', { className: `co-${group}` }, h('legend', {}, title), h('div', {}, ...all.map(([label, v]) => h('label', { title: label }, h('input', { type: 'radio', name: `co-${group}`, checked: is(v), 'aria-label': label, onchange: () => { pick(v); draw(); } }), face(v)))));
    const save = (n: string) => { saved = true; put({ ...now(), name: n, founded: was?.founded || since() }); win.close(); };
    const form = h('form', { className: 'found', noValidate: true, onsubmit: (e: Event) => { e.preventDefault(); const n = now().name; if (n) return save(n); name.setAttribute('aria-invalid', 'true'); said.className = 'hint bad'; said.textContent = 'A name needs at least one letter or number.'; name.focus(); } }, view,
      h('div', { className: 'co-row' }, h('label', { htmlFor: 'co-name' }, 'Name'), name, h('button', { type: 'button', textContent: 'Another', 'aria-label': 'Suggest another name and mark', onclick: () => { const i = ideaFor(Math.random); name.value = i.name; text.value = ''; shape = i.mark.shape; hue = i.mark.hue; for (const [g, k] of [['shapes', Object.keys(SHAPES).indexOf(shape)], ['hues', HUES.findIndex((q) => q[1] === hue)]] as const) form.querySelectorAll<HTMLInputElement>(`.co-${g} input`)[k].checked = true; draw(); } })), said,
      h('div', { className: 'co-row' }, h('label', { htmlFor: 'co-text' }, 'Letters'), text, h('span', { className: 'hint' }, 'One or two, for the mark')),
      radios('shapes', 'Shape', (Object.keys(SHAPES) as ShapeKey[]).map((k) => [SHAPES[k].name, k]), (k) => k === shape, (k) => mark({ text: '', shape: k, hue }, 26), (k) => { shape = k; }), radios('hues', 'Colour', HUES, (v) => v === hue, (v) => { const i = h('i', {}); i.style.setProperty('--h', String(v)); return i; }, (v) => { hue = v; }),
      h('p', { className: 'hint' }, 'It stands on your bids, your test reports and the range, and on the side of each motor that has no name of its own. It is kept in this browser, and you can change it at any time.'),
      h('div', { className: 'row' }, h('button', { type: 'button', textContent: first ? 'Skip' : 'Cancel', onclick: () => win.close() }), h('button', { type: 'submit', className: 'main', textContent: was?.name ? 'Save' : 'Found the company' })));
    settle = () => { settle = () => {}; if (!saved && !read()) put({ name: '', mark: readMark({ text: 'YC' }), founded: since() }); then?.(); }; // skipped, or closed: it is not asked again
    name.oninput = text.oninput = draw; win.body.replaceChildren(form); draw(); win.open(); name.focus(); name.select();
  };

  // ---- the paper ----
  /** The letterhead. It grows with the company: a rule from Works on, the customers from Supplier on, and a second rule for a group. */
  const paper = (c: Pick<Company, 'name' | 'mark' | 'founded'>) => { const g = growthOf(career()); return h('div', { className: `letterhead s${g.index}` }, mark(c.mark, 44), h('div', {}, h('b', {}, bdi(c.name || titleOf(null))), h('small', {}, g.trade)), h('small', { className: 'at' }, h('span', {}, g.place), ...(g.supplies.length ? [h('span', {}, `Suppliers to ${g.supplies.join(', ').replace(/, ([^,]*)$/, ' and $1')}`)] : []), ...(c.founded ? [h('span', {}, `Founded ${sayDay(c.founded)}`)] : []))); };
  const blank = (): Company => ({ name: '', mark: readMark({ text: 'YC' }), founded: '' });

  // ---- the statement of a contract ----
  let sheet: ReturnType<typeof makeWindow> | null = null;
  const statement = (e: Entry & { money: Money }, note = '') => {
    const win = (sheet ??= window_('statement', 'Contract statement')), m = e.money, net = netOf(m), income = incomeOf(m), fact = (a: string, b: Node | string) => h('div', {}, h('dt', {}, a), h('dd', {}, b)), row = (a: string, b: string, v: string, cls = '') => h('tr', { className: cls }, h('th', { scope: 'row', colSpan: b ? 1 : 2 }, a), ...(b ? [h('td', {}, b)] : []), h('td', { className: 'n' }, v)), one_ = m.lost ? m.again / m.lost : 0;
    const rows = Object.entries(m.bill).map(([k, v]) => row(ROWS[k], '', pounds(v), 'part')), text = () => [`${titleOf(read())}: statement for order ${e.code}, ${e.title}`, `Income: ${pounds(income)}`, `Cost of the batch: ${pounds(madeFor(m))}`, ...(m.again ? [`Replacing lost motors: ${pounds(m.again)}`] : []), `Result: ${pounds(net)}`].join('\n');
    win.body.replaceChildren(h('article', { className: 'sheet statement' }, paper(read() ?? blank()), h('div', { className: 'num' }, h('span', {}, 'Contract statement'), h('span', {}, `Order ${e.code}`)),
      h('dl', { className: 'facts' }, fact('Customer', nameFor(e.customer)), fact('Contract', e.title), fact(m.taken ? 'Delivered' : 'Sent back', short(m.when)), fact('Motors', `${m.qty}, ${m.lost ? `${m.lost} lost` : 'none lost'}`), ...(m.taken ? [fact('Score', `${m.total} of 100`)] : [])),
      h('table', { className: 'money' }, h('tbody', {}, row('Income', m.taken ? `${many(m.qty, 'motor')} at ${pounds(m.pays)}` : `Nothing: the batch was sent back. It would have been ${pounds(m.pays * m.qty)}`, pounds(income), 'sum')), h('tbody', {}, row('Cost of the batch', `${pounds(madeFor(m) / m.qty)} for each motor`, minus(madeFor(m)), 'sum'), ...rows), h('tbody', {}, row('Replacing lost motors', m.again ? `${many(m.lost, 'motor')} at ${pounds(one_)}, without new tooling` : m.lost ? 'None were asked for' : 'None were lost', m.again ? minus(m.again) : '£0', 'sum')),
        h('tbody', {}, row('Result', income ? `${(100 * net / income).toFixed(1).replace('-', '−')}% of the income` : '', pounds(net), `total${net < 0 ? ' bad' : ''}`))), ...(m.taken ? [] : [h('p', { className: 'stamp', 'aria-hidden': 'true' }, 'Sent back')]),
      ...(note ? [h('p', { className: 'why' }, note)] : []), h('p', { className: 'hint' }, 'The price for each motor belongs to the order: what the rival’s motor costs, and a margin that is smaller for a customer who looks hard at the price. The cost is the bill of the shop for this batch, with all that was done again. Every £ is a game value.'), h('div', { className: 'row acts' }, copyKey(text, 'Copy as text')))); win.open();
  };
  /** What a delivery came to, for the debrief. */
  const line = (o: Pick<Order, 'code' | 'title' | 'customer' | 'level'>, m: Money) => {
    const books = ledgerOf(career()).find((e) => e.code === o.code)?.money, stands = !books || books.when === m.when, net = netOf(m), note = stands ? (m.taken ? '' : 'Deliver the order after all, and this loss goes out of the books.') : `The books keep one delivery for each order, the one with the best score. For this order that is the one of ${short(books!.when)}, with a result of ${pounds(netOf(books!))}.`;
    return h('div', { className: 'co-line' }, h('p', {}, m.taken ? `This contract paid ${pounds(incomeOf(m))}. The batch cost ${pounds(madeFor(m))}${m.again ? `, and ${many(m.lost, 'new motor')} ${pounds(m.again)}` : ''}. ` : `A batch that is sent back pays nothing, and this one cost ${pounds(madeFor(m))}. `, h('b', { className: net < 0 ? 'bad' : '' }, `Result: ${pounds(net)}.`), ...(note ? [` ${note}`] : [])), h('button', { type: 'button', textContent: 'Statement', onclick: () => statement({ code: o.code, title: o.title, customer: o.customer, level: o.level, when: m.when, money: m, total: m.total, medal: null }, note) }));
  };

  // ---- the accounts ----
  const accounts = (body: HTMLElement) => {
    const c = career(), b = booksOf(c), g = growthOf(c), all = ledgerOf(c), bank = bankSays(b), row = (a: string, v: string, cls = '') => h('tr', { className: cls }, h('th', { scope: 'row' }, a), h('td', { className: 'n' }, v)), codes = (hooks?.codes() ?? []).filter((k) => !c.done.some((r) => r.code === k && (r.money || holds(r)))), book = h('td', { className: 'n' }, codes.length ? '…' : '£0'), count = h('small', {}, many(codes.length, 'contract')), FIRST = 12;
    // the orders in hand are made again to know what they pay: one after the other, beside the page
    let sum = 0, motors = 0, known = 0; const some = codes.slice(0, FIRST); for (const code of some) { const q = readCode(code); if (q) hooks!.orders.ask(q.level, q.seed, (o) => { sum += payOf(o) * o.qty; motors += o.qty; if (++known < some.length) return; book.textContent = `${codes.length > FIRST ? 'over ' : ''}${pounds(sum)}`; count.textContent = `${many(codes.length, 'contract')}, ${codes.length > FIRST ? 'over ' : ''}${many(motors, 'motor')}`; }); }
    const need = !g.next ? '' : [g.next.contracts ? many(g.next.contracts, 'more contract') : '', g.next.customers ? `${many(g.next.customers, 'more customer')}` : ''].filter(Boolean).join(' and ');
    body.replaceChildren(h('article', { className: 'sheet accounts' }, paper(read() ?? blank()),
      h('div', { className: 'co-two' }, h('section', {}, h('h3', {}, 'Accounts'), h('table', { className: 'money' }, h('tbody', {}, row('Turnover', pounds(b.turnover)), row('Cost of the batches', b.made ? minus(b.made) : '£0'), row('Replacing lost motors', b.again ? minus(b.again) : '£0')), h('tbody', {}, row('Result', pounds(b.result), `total${b.result < 0 ? ' bad' : ''}`)), h('tbody', {}, row('Motors delivered', b.delivered.toLocaleString('en-GB')), row('Motors lost', b.lost ? `${b.lost.toLocaleString('en-GB')} (${oneIn(b.lost / Math.max(1, all.reduce((s, e) => s + (e.money?.qty ?? 0), 0)))})` : '0'), h('tr', {}, h('th', { scope: 'row' }, 'Order book', count), book))),
        ...(bank ? [h('p', { className: 'bank' }, h('small', {}, 'From the bank'), `“${bank}”`)] : []),
        h('h3', {}, 'Size'), h('ol', { className: 'sizes' }, ...SIZES.map((s, i) => h('li', { className: i < g.index ? 'was' : i === g.index ? 'now' : '', ...(i === g.index ? { 'aria-current': 'step' } : {}) }, s.name))), h('p', { className: 'hint' }, `${g.next ? `${need[0].toUpperCase()}${need.slice(1)}, and the company is a ${g.next.name.toLowerCase()}.` : 'There is no larger size.'} The size changes the letterhead. It never decides what you may build.`)),
      h('section', {}, h('h3', {}, 'Customers'), h('table', { className: 'who' }, h('tbody', {}, ...standings(c).map((s) => h('tr', { className: s.level || s.back ? '' : 'none' }, h('td', {}, badge(s.key)), h('th', { scope: 'row' }, s.name, h('small', {}, s.say)), h('td', { className: 'n' }, s.n ? many(s.n, 'contract') : '–'))))))),
      h('h3', {}, 'Contracts'), all.length ? h('table', { className: 'ledger' }, h('thead', {}, h('tr', {}, ...[['Date', 'far'], ['Contract', ''], ['Motors', 'n far'], ['Lost', 'n far'], ['Income', 'n far'], ['Cost', 'n far'], ['Result', 'n']].map(([t, k]) => h('th', { scope: 'col', className: k }, t)))), h('tbody', {}, ...all.slice(0, 200).map((e) => { const m = e.money, cell = (v: string, cls = 'n far') => h('td', { className: cls }, v), net = m ? netOf(m) : 0, what = small(nameFor(e.customer), `order ${e.code}`, e.medal ? nameOf(e.medal).toLowerCase() : 'sent back');
          return h('tr', {}, cell(short(e.when), 'far'), h('th', { scope: 'row' }, m ? h('button', { type: 'button', className: 'textual', textContent: e.title, 'aria-label': `Statement: ${e.title}`, onclick: () => statement({ ...e, money: m }, m.taken ? (e.medal && e.total > m.total ? `Your best score for this order is ${e.total}, from before the books were opened.` : '') : 'Deliver the order after all, and this loss goes out of the books.') }) : e.title, what), ...(m ? [cell(String(m.qty)), cell(m.lost ? String(m.lost) : '–'), cell(pounds(incomeOf(m))), cell(pounds(madeFor(m) + m.again)), cell(pounds(net), `n${net < 0 ? ' bad' : ''}`)] : [h('td', { className: 'n far', colSpan: 4 }), cell('before the books', 'n old')])); }))) : h('p', { className: 'hint' }, 'None yet. When a batch has been fired, its contract stands here with what it came to.'),
      ...(all.length > 200 ? [h('p', { className: 'hint' }, `And ${all.length - 200} older ones. The sums above count them all.`)] : []),
      h('p', { className: 'hint' }, `An order counts once, with the delivery that scored best. A batch that was sent back stays as a loss until its order is delivered after all.${b.before ? ` ${many(b.before, 'contract is', 'contracts are')} from before the books were opened: nobody wrote down what ${b.before === 1 ? 'it' : 'they'} came to.` : ''} Prices and costs are game values.${hooks?.kept() === false ? ' This browser window keeps nothing, so the books close with the page.' : ' The books are kept in this browser only.'}`)));
  };

  // ---- this week ----
  const week = (body: HTMLElement) => {
    const c = career(), monday = weekOf(dayOf()), table = (title: string, about: string, all: Best[], none: string) => h('section', {}, h('h3', {}, title), h('p', { className: 'hint' }, about), all.length ? h('table', { className: 'best-five' }, h('thead', { className: 'sr' }, h('tr', {}, ...['Place', 'Medal', 'Contract', 'Score'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, ...all.map((b, i) => h('tr', {}, h('td', { className: 'at' }, String(i + 1)), h('td', {}, medal(b.medal, 24), h('span', { className: 'sr' }, nameOf(b.medal))), h('th', { scope: 'row' }, b.title, small(nameFor(b.customer), `order ${b.code}`, short(b.when))), h('td', { className: 'n' }, String(b.total)))))) : h('p', {}, none));
    body.replaceChildren(h('section', { id: 'league', hidden: true }), h('article', { className: 'sheet accounts' }, paper(read() ?? blank()), h('div', { className: 'co-two' }, table('This week', `Monday to Sunday, ${sayWeek(monday)} (UTC)`, bestOf(c, monday), 'No batch has been accepted this week yet.'), table('Best of all time', 'Since the first contract', bestOf(c), 'No batch has been accepted yet.')), h('p', { className: 'hint' }, 'These are your own results in this browser. An order counts once in each list.')));
  };

  return {
    get name() { return read()?.name ?? ''; }, get company() { return read(); }, wire: (k: FirmHooks) => { hooks = k; }, on(f: (c: Company | null) => void) { told.push(f); f(co); },
    /** Before the first contract, once: the player founds the company, or leaves it without a name. */
    first(then?: () => void) { if (read()) then?.(); else ask(true, then); }, edit(then?: () => void) { ask(false, then); },
    /** The title bar of a window becomes that of the company. */
    head(box: HTMLElement, title: string) { const c = read(), h2 = box.querySelector('.win-t h2')!; h2.classList.add('co-head'); h2.replaceChildren(...(c?.name ? [mark(c.mark, 24), bdi(c.name), h('small', {}, growthOf(career()).trade), h('span', { className: 'sr' }, `: ${title}`)] : [title])); let b = box.querySelector<HTMLElement>('.co-edit'); if (!b) { b = h('button', { type: 'button', className: 'co-edit', onclick: () => ask(false) }); h2.after(b); } b.textContent = c?.name ? 'Name and mark' : 'Name your company'; },
    /** The player's side in a narrow table: the mark, or "Yours". With `wide` the name stands beside it. */
    tag(wide = false): (Node | string)[] { const c = read(); return c?.name ? [h('span', { className: 'co-tag', title: c.name }, mark(c.mark, 20), wide ? bdi(c.name) : h('span', { className: 'sr' }, `Yours, ${c.name}`))] : ['Yours']; },
    letterhead: () => { const c = read(); return c?.name ? paper(c) : null; }, line, page: (tab: FirmTab, body: HTMLElement) => (tab === 'week' ? week : accounts)(body),
  };
}
