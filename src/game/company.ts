// The player's company on the page: the small window in which it is founded, its letterhead, its accounts, a statement for each contract, and
// the best results of the week. What the numbers mean is in src/lib/game/company.ts. Everything a person typed goes in as text, never as HTML.
//
//   firm()              the one company of the page. The rest are its members:
//   name, on(f)         the name, '' if it has none; f gets the company now and after each change
//   first(), edit()     the window for the name and the logo (maker.ts): once, before the first contract, and at any time
//   head(box), tag()    the title bar of the contract board; the player's side in a table of bids
//   letterhead()        for a sheet of paper, or null without a name
//   page(tab, body)     two parts of the page “Company” of the board: 'accounts' and 'week'. cash(): the money in hand, for the head of that page
//   line(order, money, one)  what a delivery came to, for the debrief, with a button for its statement
import { dayOf, holds, type Career } from '../lib/game/career.ts';
import { knownTo } from '../lib/game/next.ts';
import { againstOf, sayRecord } from '../lib/game/rivals.ts';
import { spentOnThings } from '../lib/game/workshop.ts';
import { TERMS_KEY, agree, readTerms, termOf, termsText, type Terms } from '../lib/game/terms.ts';
import { askBankruptcy } from './bankrupt.ts';
import { sizeGift } from '../lib/game/gifts.ts';
import { CAPITAL, COMPANY_KEY, cleanName, ROWS, SIZES, EARLY_LOSS, IN_DEBT, tenfoldSays, batchPays, bankSays, bestOf, booksOf, broughtOf, countAt, feeOf, fundsOf, lossOf, growthOf, incomeOf, ledgerOf, madeFor, netOf, pounds, readCompany, readMark, sayFounded, sayMore, sayWeek, standingOf, standings, STANDINGS, titleOf, weekOf, type Best, type Company, type Entry, type Money, keptOf } from '../lib/game/company.ts';
import type { Order } from '../lib/game/contract.ts';
import type { Room } from '../lib/game/livery.ts';
import { oneIn } from '../lib/game/making.ts';
import { isNew } from '../lib/game/lockup.ts';
import { PANEL, PAPER, type Mark } from '../lib/game/mark.ts';
import { CUSTOMERS, readCode, type CustomerKey } from '../lib/game/orders.ts';
import { medal, nameOf, type makeOrders } from './board.ts';
import { badge, letterhead } from './brand.ts';
import { countTo, h } from './dom.ts';
import { logo, named, whole } from './logo.ts';
import { makeWindow } from './report.ts';
import { shop } from './workshop.ts';
import { cashOf, machineOf, soldFor, spentOn, type Deal } from '../lib/game/workshop.ts';
import { prizes } from './flyoff.ts'; // the prize money of the weekly fly-offs: it is in the accounts, and in the cash that buys machines

/** What the board lends to the pages of the company. `codes`: the orders on the player's desk, the one on the bench first. */
export interface FirmHooks { career(): Career; orders: ReturnType<typeof makeOrders>; codes(): string[]; kept(): boolean; /** The motor on the bench: its own name, and the room for a name on its case. */ bench(): { own: string; room: Room } }
export type FirmTab = 'accounts' | 'week';
type Agreed = Pick<Order, 'code' | 'extra' | 'customer' | 'was'>;

const bdi = (name: string) => h('bdi', {}, name), many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, minus = (v: number) => pounds(-v), nameFor = (key: string) => CUSTOMERS[key as CustomerKey]?.name ?? 'Customer', short = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
/** A small line of a few facts. It breaks between them, and not inside an order number. */
const small = (...facts: string[]) => h('small', {}, ...facts.flatMap((f, i) => [...(i ? [', '] : []), h('span', { className: 'whole' }, f)]));
const copyKey = (text: () => string, name: string) => h('button', { type: 'button', textContent: name, onclick: async (e: Event) => { const b = e.currentTarget as HTMLElement; try { await navigator.clipboard.writeText(text()); b.textContent = 'Copied'; } catch { prompt('Copy this', text()); } setTimeout(() => { b.textContent = name; }, 2500); } });

let one: ReturnType<typeof makeFirm> | null = null; export const firm = () => (one ??= makeFirm());
function makeFirm() {
  // read again before each change, because another tab may have changed it too
  let co: Company | null = null, hooks: FirmHooks | null = null, seenAt = -1e9, seenIn: Career | null = null; const told: ((c: Company | null) => void)[] = [], read = () => { try { const s = localStorage.getItem(COMPANY_KEY); if (s !== null) co = readCompany(s) ?? co; } catch { /* private window: the company lives as long as the page */ } return co; }, tell = () => { for (const f of told) f(co); };
  const keep = (c: Company) => { co = c; try { localStorage.setItem(COMPANY_KEY, JSON.stringify(c)); } catch { /* private window */ } }, put = (c: Company) => { keep(c); tell(); }; read(); addEventListener('storage', (e) => { if (e.key === COMPANY_KEY) { read(); tell(); } });
  const career = (): Career => hooks?.career() ?? { done: [], streak: { n: 0, best: 0, last: '' } }, window_ = (id: string, title: string) => { document.body.append(h('dialog', { id, className: 'win' })); return makeWindow(id, title); };

  /** What was agreed with the customers, read again each time: another tab may have taken a contract. */
  let agreed: Terms = {}; const terms = (): Terms => { try { const s = localStorage.getItem(TERMS_KEY); agreed = s === null ? {} : readTerms(s); } catch { /* private window */ } return agreed; }, more = (o: Agreed) => termOf(terms(), career(), o);

  // ---- the name and the logo ----
  let naming: ReturnType<typeof makeWindow> | null = null, settle: () => void = () => {}; const since = () => [dayOf(), ...career().done.map((r) => r.when.slice(0, 10)).filter((d) => d > '2000')].sort()[0]; // a player from before the companies has had one all along
  /** Said over the window when the game opens it before the first contract of a company without a name, as after “Begin the campaign”. */
  const WHY_NAME = 'First a name for your company. It starts with £500,000, and its name stands on your motors and the weekly table. Skip it, and you can name it later under Contracts.';
  /** The same for a company without a name that has played already: with the sum that it has, and not the one that it began with. */
  const whyName = () => { const cash = cashOf(fundsOf(career(), prizes()), shop().all); return cash === CAPITAL ? WHY_NAME : WHY_NAME.replace(`It starts with ${pounds(CAPITAL)},`, cash < 0 ? `It is ${pounds(-cash)} below zero,` : `It has ${pounds(cash)} in hand,`); };
  /** What was typed in the window before it was closed without a name: Back and Skip must not lose it. It stays until this tab closes. */
  const LEFT_KEY = 'refdb-game-naming'; let left: { name: string; mark: Mark } | null = (() => { try { const q = JSON.parse(sessionStorage.getItem(LEFT_KEY) ?? 'null'), name = cleanName(String(q?.name ?? '')); return name ? { name, mark: readMark(q.mark) } : null; } catch { return null; } })();
  const leave = (q: typeof left) => { left = q; try { if (q) sessionStorage.setItem(LEFT_KEY, JSON.stringify(q)); else sessionStorage.removeItem(LEFT_KEY); } catch { /* private window: as long as the page */ } };
  const ask = (first: boolean, then?: () => void) => {
    if (!naming) { naming = window_('firm', ''); naming.box.addEventListener('close', () => settle()); } const win = naming, was = read(), founded = was?.founded || since(); let saved = false, form: { left(): typeof left } | null = null; win.box.querySelector('h2')!.textContent = was?.name ? 'Name and logo' : 'Your company';
    settle = () => { settle = () => {}; if (saved) leave(null); else if (!was?.name) leave(form?.left() ?? left); if (!saved && !read()) put(blank(since())); then?.(); }; const wait = h('p', { className: 'hint mk-wait', role: 'status' }, 'One moment …'); win.body.replaceChildren(wait); win.open(); // skipped, or closed: it is not asked again
    void import('./maker.ts').then(({ makeMaker }) => { // it is large, and most visits do without it: so it is fetched when it is wanted
      if (!wait.isConnected || !win.box.open) return; const made = makeMaker({ start: was?.name ? was : left, known: !!was?.name, first, blank: titleOf(null), year: founded.slice(0, 4), paper: (name, m) => paper({ name, mark: m, founded, ...(was?.again ? { again: was.again } : {}) }), bench: () => hooks?.bench() ?? null, save: (name, m) => { saved = true; const now = read(); put({ ...now, name, mark: m, founded: now?.founded || founded }); /* read again: another tab may have closed the company meanwhile */ win.close(); }, cancel: () => win.close() }); form = made; win.body.replaceChildren(...(first ? [h('p', { className: 'hint mk-why' }, whyName())] : []), made.form); made.shown(); // opened by the game and not by the player: one line says why
    }, () => { wait.textContent = 'This window could not be loaded. Load the page again, and open it once more.'; });
  };

  // ---- the paper ----
  /** The letterhead. It grows with the company: a rule from Works on, the customers from Supplier on, and a second rule for a group. */
  const paper = (c: Pick<Company, 'name' | 'mark' | 'founded' | 'again'>) => { const g = growthOf(career()); return h('div', { className: `letterhead s${g.index}` }, ...(isNew(c.mark) ? [h('div', { className: 'lead-in' }, whole(c.name || titleOf(null), c.mark, ...(({ ring: [104, 104], banner: [216, 96], above: [210, 84], plate: [270, 72] } as Record<string, [number, number]>)[c.mark.lay!] ?? [270, 58]), PAPER), h('small', {}, g.trade))] : [logo(c.mark, 44, PAPER), h('div', {}, h('b', {}, named(c.name || titleOf(null), c.mark)), h('small', {}, g.trade))]), h('small', { className: 'at' }, h('span', {}, g.place), ...(g.supplies.length ? [h('span', {}, `Suppliers to ${g.supplies.join(', ').replace(/, ([^,]*)$/, ' and $1')}`)] : []), ...(sayFounded(c) ? [h('span', {}, sayFounded(c))] : []))); };
  const blank = (founded = ''): Company => ({ name: '', mark: readMark({ text: 'YC' }), founded });

  // ---- the statement of a contract ----
  let sheet: ReturnType<typeof makeWindow> | null = null;
  const statement = (e: Entry & { money: Money }, note = '') => {
    const win = (sheet ??= window_('statement', 'Contract statement')), m = e.money, net = netOf(m), income = incomeOf(m), fact = (a: string, b: Node | string) => h('div', {}, h('dt', {}, a), h('dd', {}, b)), row = (a: string, b: string, v: string, cls = '') => h('tr', { className: cls }, h('th', { scope: 'row', colSpan: b ? 1 : 2 }, a), ...(b ? [h('td', {}, b)] : []), h('td', { className: 'n' }, v)), one_ = m.lost ? m.again / m.lost : 0;
    const rows = Object.entries(m.bill).map(([k, v]) => row(ROWS[k], '', pounds(v), 'part')), text = () => [`${titleOf(read())}: statement for contract ${e.code}, ${e.title}`, `Income: ${pounds(income)}`, `Cost of the batch: ${pounds(madeFor(m))}`, ...(keptOf(m) ? [`Good motors kept for the next batch: ${pounds(keptOf(m))}`] : []), ...(m.again ? [`Replacing lost motors: ${pounds(m.again)}`] : []), `Result: ${pounds(net)}`].join('\n');
    win.body.replaceChildren(h('article', { className: 'sheet statement' }, paper(read() ?? blank()), h('div', { className: 'num' }, h('span', {}, 'Contract statement'), h('span', {}, `Contract ${e.code}`)),
      h('dl', { className: 'facts' }, fact('Customer', letterhead(e.customer, 24)), fact('Contract', e.title), fact(m.taken ? 'Delivered' : 'Sent back', short(m.when)), fact('Motors', `${m.qty.toLocaleString('en-GB')}, ${m.lost ? `${m.lost} lost` : 'none lost'}`), ...(m.taken ? [fact('Score', `${m.total} of 100`)] : [])),
      h('table', { className: 'money' }, h('tbody', {}, row('Income', m.taken ? `${many(m.qty, 'motor')} at ${pounds(m.pays)}` : `Nothing: the batch was sent back. It would have been ${pounds(m.pays * m.qty + (m.extra ?? 0))}`, pounds(income), 'sum'), ...(m.extra && m.taken ? [row('Of it, more for the design', 'The customer knows your company', pounds(m.extra), 'part')] : [])), h('tbody', {}, row('Cost of the batch', `${pounds(madeFor(m) / m.qty)} for each motor`, minus(madeFor(m)), 'sum'), ...rows), h('tbody', {}, row('Replacing lost motors', m.again ? `${many(m.lost, 'motor')} at ${pounds(one_)}, without new tooling` : m.lost ? 'None were asked for' : 'None were lost', m.again ? minus(m.again) : '£0', 'sum')), ...(keptOf(m) ? [h('tbody', {}, row('Good motors, kept for the next batch', `${many(m.qty - m.lost, 'motor')} of ${m.qty.toLocaleString('en-GB')}`, pounds(keptOf(m)), 'sum'))] : []),
        h('tbody', {}, row('Result', income ? `${(100 * net / income).toFixed(1).replace('-', '−')}% of the income` : '', pounds(net), `total${net < 0 ? ' bad' : ''}`))), ...(m.taken ? [] : [h('p', { className: 'stamp', 'aria-hidden': 'true' }, 'Sent back')]),
      ...(note ? [h('p', { className: 'why' }, note)] : []), h('p', { className: 'hint' }, 'The price for each motor belongs to the contract: what the rival’s motor costs, and a margin that is smaller for a customer who looks hard at the price. The cost is the bill of the shop for this batch, with all that was done again. Every £ is a game value.'), h('div', { className: 'row acts' }, copyKey(text, 'Copy as text')))); win.open();
  };
  /** GAME: how many delivered contracts count as the first ones of a company. */
  const EARLY = 2;
  /** What a delivery came to, for the debrief. `one`: the cost of one motor as the bid said it, which the batch seldom costs to the pound. */
  const line = (o: Pick<Order, 'code' | 'title' | 'customer' | 'level'>, m: Money, one?: number, told = false) => {
    const books = ledgerOf(career()).find((e) => e.code === o.code)?.money, stands = !books || books.when === m.when, net = netOf(m), brought = broughtOf(m, one), note = stands ? (m.taken ? '' : 'This loss stays in the books, also when the contract is delivered after all.') : `The books keep one delivery for each contract, the one with the best score. For this contract that is the one of ${short(books!.when)}, with a result of ${pounds(netOf(books!))}.`;
    const loss = lossOf(m, career().done.length <= EARLY); // the first orders of a company are small, and a loss there is normal: the line is not red, and says what brings a profit
    const sum = /^(.*?)(£[\d,]+)(.*)$/.exec(brought.head), fig = h('span', { className: 'n' }, sum?.[2] ?? ''); if (sum && net) countTo(fig, 0, Math.abs(net), (v) => (v === Math.abs(net) ? sum[2] : pounds(10 * Math.round(v / 10))), countAt); // the result runs up as it is read: money that arrives, or goes
    return h('div', { className: 'co-line' }, h('p', {}, h('b', { className: net < 0 && !loss.mild ? 'bad' : '' }, ...(sum ? [sum[1], fig, sum[3]] : [brought.head])), ` ${brought.why}`, ...(told && loss.tip ? [loss.mild ? ` ${EARLY_LOSS}` : ''] : loss.tip ? [h('span', { className: 'profit', 'data-k': 'profit' }, ` ${loss.tip}`)] : []), ...(net < 0 && cashOf(fundsOf(career(), prizes()), shop().all) < 0 ? [` ${IN_DEBT}`] : []), ...(note ? [` ${note}`] : [])), h('button', { type: 'button', textContent: 'Statement', onclick: () => statement({ code: o.code, title: o.title, customer: o.customer, level: o.level, when: m.when, money: m, total: m.total, medal: null }, note) }));
  };

  // ---- the accounts ----
  const accounts = (body: HTMLElement) => {
    const c = career(), b = booksOf(c), g = growthOf(c), all = ledgerOf(c), row = (a: string, v: string, cls = '') => h('tr', { className: cls }, h('th', { scope: 'row' }, a), h('td', { className: 'n' }, v)), codes = (hooks?.codes() ?? []).filter((k) => !c.done.some((r) => r.code === k && (r.money || holds(r)))), book = h('td', { className: 'n' }, codes.length ? '…' : '£0'), count = h('small', {}, many(codes.length, 'contract')), FIRST = 12;
    // the orders in hand are made again to know what they pay: one after the other, beside the page
    let sum = 0, motors = 0, known = 0; const some = codes.slice(0, FIRST); for (const code of some) { const q = readCode(code); if (q) hooks!.orders.ask(q.level, q.seed, (o) => { sum += batchPays(o, more(o)); motors += o.qty; if (++known < some.length) return; book.textContent = `${codes.length > FIRST ? 'over ' : ''}${pounds(sum)}`; count.textContent = `${many(codes.length, 'contract')}, ${codes.length > FIRST ? 'over ' : ''}${many(motors, 'motor')}`; }); }
    const w = shop().all, won = prizes(), cash = cashOf(fundsOf(c, won), w), bank = bankSays(b, cash), book_ = [...all.map((e) => ({ when: e.when, e, deal: null as Deal | null })), ...w.deals.map((deal) => ({ when: deal.when, e: null, deal }))].sort((x, y) => (x.when < y.when ? 1 : x.when > y.when ? -1 : 0)); // what was bought and sold for the workshop stands between the contracts, by its date
    const need = !g.next ? '' : [g.next.contracts ? many(g.next.contracts, 'more contract') : '', g.next.customers ? `${many(g.next.customers, 'more customer')}` : ''].filter(Boolean).join(' and ');
    body.replaceChildren(h('article', { className: 'sheet accounts' }, paper(read() ?? blank()),
      h('div', { className: 'co-two' }, h('section', {}, h('h3', {}, 'Accounts'), h('table', { className: 'money' }, h('tbody', { 'data-k': 'capital' }, row('Starting capital', pounds(CAPITAL))), h('tbody', {}, row('Turnover', pounds(b.turnover)), row('Cost of the batches', b.made ? minus(b.made) : '£0'), row('Replacing lost motors', b.again ? minus(b.again) : '£0')), h('tbody', {}, row('Result of the contracts', pounds(b.result), `sum${b.result < 0 ? ' bad' : ''}`)), h('tbody', {}, ...(won ? [row('Prize money, weekly fly-offs', pounds(won))] : []), ...(w.deals.length ? [row('Machines bought', minus(spentOn(w))), ...(soldFor(w) ? [row('Machines sold', pounds(soldFor(w)))] : [])] : []), ...(spentOnThings(w) ? [row('For the range and the hall', minus(spentOnThings(w)))] : []), row('In hand', pounds(cash), `total${cash < 0 ? ' bad' : ''}`)), h('tbody', {}, row('Motors delivered', b.delivered.toLocaleString('en-GB')), row('Motors lost', b.lost ? `${b.lost.toLocaleString('en-GB')} (${oneIn(b.lost / Math.max(1, all.reduce((s, e) => s + (e.money?.qty ?? 0), 0)))})` : '0'), h('tr', {}, h('th', { scope: 'row' }, 'Contract book', count), book))),
        ...((was) => (was ? [h('p', { className: 'hint', 'data-k': 'tenfold' }, was)] : []))(tenfoldSays(c)),
        ...(bank ? [h('p', { className: 'bank' }, h('small', {}, 'From the bank'), `“${bank}”`), h('div', { className: 'bank-end', 'data-k': 'bankrupt' }, h('p', {}, `Your company is below zero. You can go on as before: every contract is still open to you. Or close it, and start again with ${pounds(CAPITAL)}.`), h('button', { type: 'button', id: 'b-bankrupt', textContent: 'Close and start again …', onclick: () => askBankruptcy() }))] : []),
        h('h3', {}, 'Size'), h('ol', { className: 'sizes' }, ...SIZES.map((s, i) => h('li', { className: i < g.index ? 'was' : i === g.index ? 'now' : '', ...(i === g.index ? { 'aria-current': 'step' } : {}) }, s.name))), h('p', { className: 'hint' }, `${g.next ? `${need[0].toUpperCase()}${need.slice(1)}, and the company is a ${g.next.name.toLowerCase()}.${sizeGift(g.index + 1) ? ` That opens the colours “${sizeGift(g.index + 1)!.name}” for your logo.` : ''}` : 'There is no larger size.'} The size changes the letterhead. It never decides what you may build.`)),
      ...((met) => (met.length ? [h('section', { 'data-k': 'rivals' }, h('h3', {}, 'Against the rivals'), h('table', { className: 'who' }, h('tbody', {}, ...met.map((a) => h('tr', {}, h('td', {}, logo(a.firm.mark, 30)), h('th', { scope: 'row' }, a.firm.name, h('small', {}, `${a.firm.say}.`)), h('td', { className: 'n' }, sayRecord(a)))))), h('p', { className: 'hint' }, 'Each contract has a rival, another company that wants the same job. Won: more points than its 50. Lost: fewer, or a batch that came back.'))] : []))(againstOf(c)),
      h('section', {}, h('h3', {}, 'Customers'), h('table', { className: 'who' }, h('tbody', {}, ...standings(c).map((s) => h('tr', { className: s.level || s.back ? '' : 'none' }, h('td', {}, badge(s.key, 30)), h('th', { scope: 'row' }, s.name, h('small', {}, `${s.say}${sayMore(s.level) ? `: ${sayMore(s.level)}` : ''}`)), h('td', { className: 'n' }, s.n ? many(s.n, 'contract') : '–'))))), h('p', { className: 'hint', 'data-k': 'more-say' }, 'Medals count with the customer who gave the contract: bronze 1, silver 2, gold 3, platinum 4. With 1, 3, 7 and 14 of them a customer pays 10, 20, 30 and 40% more for the design, in the contracts of level 1 to 4. It is money only: points, medals and rivals stay as they are.'))),
      h('h3', {}, w.deals.length ? 'Contracts and machines' : 'Contracts'), book_.length ? h('table', { className: 'ledger' }, h('thead', {}, h('tr', {}, ...[['Date', 'far'], ['Contract', ''], ['Motors', 'n far'], ['Lost', 'n far'], ['Income', 'n far'], ['Cost', 'n far'], ['Result', 'n']].map(([t, k]) => h('th', { scope: 'col', className: k }, t)))), h('tbody', {}, ...book_.slice(0, 200).map(({ e, deal: q }) => { const cell = (v: string, cls = 'n far') => h('td', { className: cls }, v); if (!e) return h('tr', {}, cell(short(q!.when), 'far'), h('th', { scope: 'row' }, machineOf(q!.key)?.name ?? 'A machine', small('Workshop', q!.what === 'buy' ? 'bought' : 'sold')), h('td', { className: 'n far', colSpan: 4 }), cell(q!.what === 'buy' ? minus(q!.sum) : pounds(q!.sum), 'n')); const m = e.money, net = m ? netOf(m) : 0, what = small(nameFor(e.customer), `contract ${e.code}`, e.medal ? nameOf(e.medal).toLowerCase() : 'sent back');
          return h('tr', {}, cell(short(e.when), 'far'), h('th', { scope: 'row' }, m ? h('button', { type: 'button', className: 'textual', textContent: e.title, 'aria-label': `Statement: ${e.title}`, onclick: () => statement({ ...e, money: m }, m.taken ? (e.medal && e.total > m.total ? `Your best score for this contract is ${e.total}, from before the books were opened.` : '') : 'This loss stays in the books, also when the contract is delivered after all.') }) : e.title, what), ...(m ? [cell(String(m.qty)), cell(m.lost ? String(m.lost) : '–'), cell(pounds(incomeOf(m))), cell(pounds(madeFor(m) + m.again)), cell(pounds(net), `n${net < 0 ? ' bad' : ''}`)] : [h('td', { className: 'n far', colSpan: 4 }), cell('before the books', 'n prior')])); }))) : h('p', { className: 'hint' }, 'None yet. When a batch has been fired, its contract stands here with what it came to.'),
      ...(book_.length > 200 ? [h('p', { className: 'hint' }, `And ${book_.length - 200} older ones. The sums above count them all.`)] : []),
      h('p', { className: 'hint' }, `A contract counts once, with the delivery that scored best. A batch that was sent back stays as a loss, also when its contract is delivered after all.${b.before ? ` ${many(b.before, 'contract is', 'contracts are')} from before the books were opened: nobody wrote down what ${b.before === 1 ? 'it' : 'they'} came to.` : ''} Prices and costs are game values.${hooks?.kept() === false ? ' This browser window keeps nothing, so the books close with the page.' : ' The books are kept in this browser only.'}`)));
  };

  // ---- this week ----
  const week = (body: HTMLElement) => {
    const c = career(), monday = weekOf(dayOf()), table = (title: string, about: string, all: Best[], none: string) => h('section', {}, h('h3', {}, title), h('p', { className: 'hint' }, about), all.length ? h('table', { className: 'best-five' }, h('thead', { className: 'sr' }, h('tr', {}, ...['Place', 'Medal', 'Contract', 'Score'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', {}, ...all.map((b, i) => h('tr', {}, h('td', { className: 'at' }, String(i + 1)), h('td', {}, medal(b.medal, 24), h('span', { className: 'sr' }, nameOf(b.medal))), h('th', { scope: 'row' }, b.title, small(nameFor(b.customer), `contract ${b.code}`, short(b.when))), h('td', { className: 'n' }, String(b.total)))))) : h('p', {}, none));
    body.replaceChildren(h('section', { id: 'league', hidden: true }), h('article', { className: 'sheet accounts' }, paper(read() ?? blank()), h('div', { className: 'co-two' }, table('This week', `Monday to Sunday, ${sayWeek(monday)} (UTC)`, bestOf(c, monday), 'No batch has been accepted this week yet.'), table('Best of all time', 'Since the first contract', bestOf(c), 'No batch has been accepted yet.')), h('p', { className: 'hint' }, 'These are your own results in this browser. A contract counts once in each list.')));
  };

  return {
    get name() { return read()?.name ?? ''; }, get company() { return read(); }, wire: (k: FirmHooks) => { hooks = k; }, on(f: (c: Company | null) => void) { told.push(f); f(co); },
    /** Before the first contract, once: the player founds the company, or leaves it without a name. */
    first(then?: () => void) { if (read()) then?.(); else ask(true, then); }, edit(then?: () => void) { ask(false, then); },
    /** The rocket of the weekly fly-off is painted: the code of its paint (rocketpaint.ts), or nothing for the one made from the logo. Nobody is told: only the card of the fly-off shows it, and it knows already; the whole page need not be lettered anew for a colour. */
    paint(code: string | undefined) { const { paint: _, ...c } = read() ?? blank(since()); keep({ ...c, ...(code ? { paint: code } : {}) }); },
    /** The title bar of a window becomes that of the company. */
    head(box: HTMLElement, title: string) { const c = read(), h2 = box.querySelector('.win-t h2')!; h2.classList.add('co-head'); h2.replaceChildren(...(c?.name ? [logo(c.mark, 24, PANEL), bdi(c.name), h('small', {}, growthOf(career()).trade), h('span', { className: 'sr' }, `: ${title}`)] : [title])); let b = box.querySelector<HTMLElement>('.co-edit'); if (!b) { b = h('button', { type: 'button', className: 'co-edit', onclick: () => ask(false) }); h2.after(b); } b.textContent = c?.name ? 'Name and logo' : 'Name your company'; },
    /** The player's side in a narrow table: the mark, or "Yours". With `wide` the name stands beside it. */
    tag(wide = false): (Node | string)[] { const c = read(); return c?.name ? [h('span', { className: 'co-tag', title: c.name }, logo(c.mark, 20), wide ? bdi(c.name) : h('span', { className: 'sr' }, `Yours, ${c.name}`))] : ['Yours']; },
    /** What a customer thinks of the company, for the card of an order, or ''. The card is drawn with every step of a drag, so the career is read once a second at most. */
    known(key: string) { if (performance.now() - seenAt > 1000) { seenAt = performance.now(); seenIn = career(); } return knownTo(seenIn!, key); },
    /** The company in the bar along the foot: its size, its contracts and what they have earned. */
    foot(): (Node | string)[] { const c = read(), q = career(), n = q.done.length; if (!c?.name) return []; return [bdi(c.name), `: ${growthOf(q).name.toLowerCase()}, ${n ? `${n} ${n === 1 ? 'contract' : 'contracts'}, ${pounds(cashOf(fundsOf(q, prizes()), shop().all))} in hand` : 'no contract yet'}`]; }, // as the accounts: what was spent on machines is gone
    /** The money in hand, £: the starting capital and what the contracts and the fly-offs have brought, less what the machines cost. As the accounts say it. */
    cash: () => cashOf(fundsOf(career(), prizes()), shop().all),
    /** What of that is neither starting capital nor from contracts, £: prize money, less what was bought. */
    beside: () => cashOf(prizes(), shop().all),
    /** A contract has come to the bench: what its customer pays on top for the design is settled now, and stays (terms.ts). */
    agree(o: Agreed) { const t = terms(), n = agree(t, career(), o); if (n === t) return; agreed = n; try { localStorage.setItem(TERMS_KEY, termsText(n)); } catch { /* private window: it holds as long as the page */ } },
    /** What the customer pays on top for the design of this contract, £: as agreed, or as it would be agreed now. */
    more,
    /** The same in words, for the row of a contract: "Counts on you: pays 30% more for the design", and with `who` as a sentence of its card: "Corrow & Vale counts on you: …". '' where there is nothing on top. */
    sayMore(o: Agreed, who = ''): string { const v = more(o), s = standingOf(career(), o.customer as CustomerKey), fee = feeOf(o), pct = fee ? Math.round((10 * v) / fee) * 10 : 0; return !pct ? '' : sayMore(s.level) === `pays ${pct}% more for the design` ? `${who ? `${who} ${STANDINGS[s.level].say[0].toLowerCase()}${STANDINGS[s.level].say.slice(1)}` : STANDINGS[s.level].say}: pays ${pct}% more for the design` : `${who ? `${who}, agreed` : 'Agreed'} when you took it: ${pct}% more for the design`; },
    /** The logo alone, for a line about the company. */
    logo: (size: number) => logo(read()?.mark ?? readMark(null), size),
    letterhead: () => { const c = read(); return c?.name ? paper(c) : null; }, line, page: (tab: FirmTab, body: HTMLElement) => (tab === 'week' ? week : accounts)(body),
  };
}
