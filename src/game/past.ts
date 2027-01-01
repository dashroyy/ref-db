// The weeks of the weekly table that are over: the table as it ended, and the motors with which a company stood on it, to look at, to watch at the range or to open on the bench.
// Before its week is over the service gives no motor out, so nobody can copy one while its points still count. What comes from there is read like any other design from outside.
import { sayDay, sayWeek } from '../lib/game/company.ts';
import { readDesign } from '../lib/game/contract.ts';
import { SHOWN, slotsOf, type Shown, type Table, type Visit } from '../lib/game/league.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { toScale, trace } from '../lib/game/sketch.ts';
import { factsOf } from '../lib/game/swap.ts';
import { h, idle } from './dom.ts';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], NAMES = DAYS.map((d) => d.slice(0, 3)), pts = (v: number) => v.toFixed(1);
/** A motor of another company, with what is said of it. `mark` is its logo, still to be read. */
export interface Guest { d: MotorDesign; tag: string; name: string; mark: unknown; code: string; level: number; day: string; points: number; place: number;
  /** The other motor of a duel (duel.ts), which comes from a link and from no week: the way back to its report. */ duel?: () => void }
/** `ask`: one question to the service; it throws a refusal in words. `changed`: something here is new, and the page has to be painted. */
export interface PastHooks { ask<T>(what: string): Promise<T>; mark(v: unknown, size: number): Node; own(): string; watch(g: Guest): void; bench(g: Guest): void; changed(): void }

/** The companies with their points for each day. `open`: what a click on a name does; without it the names are plain. */
export const tableOf = (rows: readonly Shown[], caption: string, own: string, mark: PastHooks['mark'], open?: (r: Shown) => void) => h('div', { className: 'league-t' }, h('table', {}, h('caption', { className: 'sr' }, caption), h('thead', {}, h('tr', {}, ...['Place', 'Company', ...NAMES, 'Points'].map((n, i) => h('th', { scope: 'col', className: i > 1 && i < 9 ? 'day' : '' } as never, n)))),
  h('tbody', {}, ...rows.map((r) => h('tr', { className: r.tag === own ? 'own' : '' }, h('td', { className: 'n' }, `${r.place}${rows.some((q) => q !== r && q.place === r.place) ? '=' : ''}`), h('th', { scope: 'row' } as never, h('span', {}, mark(r.mark, 22), open ? h('button', { type: 'button', className: 'textual co', id: `lg-of-${r.tag}`, title: 'Its motors of that week', onclick: () => open(r) }, h('bdi', {}, r.name)) : h('b', {}, r.name), ...(r.tag === own ? [h('small', {}, 'you')] : []))), ...r.days.map((p) => h('td', { className: 'n day' }, p === null ? '–' : pts(p))), h('td', { className: 'n sum' }, pts(r.points)))))));
/** The rows that stand on the page: the first ones, and the player's own from further down. And what is said of the others. */
export const firstOf = (rows: readonly Shown[], own: string) => rows.filter((r, i) => i < SHOWN.seen || r.tag === own);
export const sayRest = (count: number, seen: number) => (count > seen ? [h('p', { className: 'hint' }, `The first ${SHOWN.seen} of ${count} companies${seen > SHOWN.seen ? ', and yours' : ''}.`)] : []);

const COLS = ['Size', 'Mass', 'Impulse', 'Burn', 'Peak thrust'], HEAD = () => h('div', { className: 'visit-h', 'aria-hidden': 'true' }, ...['Motor', 'Cut open, all to one scale', 'Thrust', ...COLS, ''].map((c) => h('span', {}, c)));

export function makePast(hooks: PastHooks) {
  let week = '', table: Table | null = null, who = '', visit: Visit | null = null, list: HTMLElement | null = null, wrong = '', nth = 0, focus = '';
  /** An answer for another week, or one without its list, is none. */
  const right = <T extends { week: string }>(v: T, all: unknown): T => { if (v.week !== week || !Array.isArray(all)) throw new TypeError('not what was asked for'); return v; };
  /** Go to a week that is over, or to a company in it. '' is this week, which is not shown here. */
  const go = async (to: string, tag = '') => {
    const n = ++nth, was = who; if (to !== week) table = null; week = to; who = tag; visit = list = null; wrong = ''; focus = tag ? '#lg-back' : was ? `#lg-of-${was}` : '#lg-week'; hooks.changed(); if (!week) return;
    try { if (!table) { const t = await hooks.ask<Table>(`week?of=${week}`); if (n !== nth) return; table = right(t, t.rows); } if (tag) { const v = await hooks.ask<Visit>(`motors?week=${week}&tag=${tag}`); if (n !== nth) return; visit = right(v, v.motors); list = motorsOf(v); } } catch (e) { if (n !== nth) return; wrong = e instanceof TypeError ? 'The table is not available now.' : (e as Error).message; } hooks.changed();
  };
  /** The motors of a company, each with its section, its thrust and its numbers. They are drawn one after the other, when the page has a moment. */
  const motorsOf = (v: Visit) => {
    const slots = slotsOf(v.week, 0), fill: (() => void)[] = [], cell = (c: string) => h('span', { className: c }), ul = h('ul', { className: 'visit' }, ...v.motors.flatMap((m) => {
      const read = readDesign(m.design), s = slots[m.day]; if (!read || !s) return []; const { name: _n, mixName: _m, ...d } = read, g: Guest = { d, tag: v.tag, name: v.name, mark: v.mark, code: s.code, level: s.level, day: s.date, points: m.points, place: v.place }, day = DAYS[m.day], pic = cell('pic'), line = cell('curve'), nums = COLS.map((t) => h('span', { className: 'n', 'data-t': t }, '…'));
      fill.push(() => { const f = factsOf(d); pic.innerHTML = toScale(d); line.innerHTML = trace(f.f, 1.04 * f.f.burnTime, 1.1 * f.thrust, 80, 34); [`⌀ ${Math.round(d.caseOd)} × ${Math.round(f.length)} mm`, `${f.mass.toFixed(f.mass < 10 ? 1 : 0)} kg`, `${f.impulse.toFixed(f.impulse < 20 ? 1 : 0)} kN·s`, `${f.time.toFixed(1)} s`, `${f.thrust.toFixed(1)} kN`].forEach((t, i) => { nums[i].textContent = t; }); });
      return [h('li', {}, h('span', { className: 'what' }, h('b', {}, `${day}: ${pts(m.points)} points`), h('small', {}, `Contract ${s.code}, level ${s.level}`)), pic, line, ...nums, h('span', { className: 'acts' }, h('button', { type: 'button', className: 'main', textContent: 'Watch it fire', 'aria-label': `Watch it fire: motor of ${day}`, onclick: () => hooks.watch(g) }), h('button', { type: 'button', textContent: 'Open in the sandbox', 'aria-label': `Open in the sandbox: motor of ${day}`, onclick: () => hooks.bench(g) })))];
    }));
    let i = 0; const next = () => { if (list !== ul || i >= fill.length) return; fill[i++](); idle(next); }; idle(next); return ul;
  };
  const back = (text: string, to: () => void) => h('button', { type: 'button', id: 'lg-back', textContent: text, onclick: to });
  return {
    /** Is a week that is over on the page? */ get on() { return !!week; }, go,
    /** The list of the weeks, for the head of the page. */
    pick(before: readonly string[]) {
      const all = week && !before.includes(week) ? [week, ...before] : before; if (!all.length) return []; const s = h('select', { id: 'lg-week', onchange: (e: Event) => void go((e.currentTarget as HTMLSelectElement).value) }, h('option', { value: '' }, 'This week'), ...all.map((w) => h('option', { value: w }, sayWeek(w)))); s.value = week; return [h('label', { className: 'when' }, 'Week', s)];
    },
    /** The page of that week: the table, or one company. */
    page(before: readonly string[]): Node[] {
      const own = hooks.own(), rows = firstOf(table?.rows ?? [], own), r = table?.rows.find((q) => q.tag === who), name = visit?.name ?? r?.name ?? '', head = who ? h('div', { className: 'lead firm' }, ...(visit || r ? [hooks.mark((visit ?? r)!.mark, 34)] : []), h('h3', {}, h('bdi', {}, name)), back('All companies of that week', () => void go(week))) : h('div', { className: 'lead' }, h('h3', {}, 'Weekly table'), ...this.pick(before));
      return [head, ...(wrong && !(who ? r : table) ? [] : [h('p', {}, who ? `${r ? `Place ${r.place} with ${pts(r.points)} points in the` : 'The'} week of ${sayWeek(week)}. These are the motors that the company delivered. Watch one at the range, under the name of its maker, or open it in the sandbox and see how it is built.` : `This is how the week of ${sayWeek(week)} ended. Pick a company to look at its motors and to watch them fire.`)]),
        ...(who ? (list ? (list.childElementCount ? [HEAD(), list] : [h('p', { className: 'hint' }, 'The motors of this company cannot be shown any more.')]) : wrong ? [] : [h('p', { className: 'hint' }, 'Asking for the motors …')]) : rows.length ? [tableOf(rows, `The companies of the week of ${sayWeek(week)}, with their points for each day`, own, hooks.mark, (q) => void go(week, q.tag)), ...sayRest(table!.count, rows.length)] : wrong ? [] : [h('p', { className: 'hint' }, table ? 'No company of that week is on the table any more.' : 'Asking for the table …')]),
        h('div', { role: 'status', className: 'said' }, ...(wrong ? [h('p', {}, wrong)] : [])), h('div', { className: 'ways' }, ...(wrong ? [h('button', { type: 'button', id: 'lg-again', textContent: 'Try again', onclick: () => void go(week, who) })] : []), ...(who ? [] : [back('Back to this week', () => void go(''))]))];
    },
    /** After the page has been painted: the button that was pressed has gone, so its focus goes on to where the player goes on. */
    settle(box: HTMLElement) { if (!focus) return; const to = box.querySelector<HTMLElement>(focus); if (to) { focus = ''; to.focus({ preventScroll: true }); } },
  };
}
/** What is said of a motor that stands at the range as a guest. */
export const sayGuest = (g: Guest) => (g.duel ? `Contract ${g.code}, in the duel: ${pts(g.points)} points.` : `Contract ${g.code}, level ${g.level}, of ${sayDay(g.day)}: ${pts(g.points)} points.`);
