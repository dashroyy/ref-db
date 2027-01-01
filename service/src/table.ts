// The table itself: who is on it and with what. It knows nothing of Cloudflare: `sql` runs one statement, so that the tests can use the database of Node.
import { cleanName, readMark, weekOf } from '../../src/lib/game/company.ts';
import { drawOrder } from '../../src/lib/game/desk.ts';
import { idOf, readDesign } from '../../src/lib/game/contract.ts';
import type { Order } from '../../src/lib/game/contract.ts';
import { GENERATOR, codeFor, dailyOf } from '../../src/lib/game/orders.ts';
import { KEPT_WEEKS, LATER, NEVER, SHOWN, daysOf, endOf, judge, listed, motorFor, pastWeeks, placed, slotNear, sumOf, type Here, type Place, type Present, type Row, type Slot, type Table, type Told, type Visit } from '../../src/lib/game/league.ts';
import { badMark, folded, mixed, rude } from './names.ts';

export type Sql = (query: string, ...values: (string | number | null)[]) => Record<string, unknown>[];
/** A refusal, in words that the page can show. The status tells the page what to do with a motor: see NEVER in league.ts. */
export class No extends Error { status: number; constructor(status: number, text: string) { super(text); this.status = status; } }
const DAY = 864e5, NAMES_A_DAY = 40, dateOf = (t: number) => new Date(t).toISOString().slice(0, 10), hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
export const hash = async (text: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const keyOf = (token: unknown) => { if (typeof token !== 'string' || !/^[0-9a-f]{32}$/.test(token)) throw new No(NEVER, 'This browser has no key for the table.'); return hash(token); };
/** What stays of a company that was taken off by hand and has gone: only its tag and its name, in the form in which names are compared, so that the next one cannot bring it back. */
const BARE = "UPDATE company SET key = 'gone ' || tag, name = '', mark = '{}', seen = 0 WHERE hidden = 1 AND name <> ''";

const shown = (all: readonly Place[]) => all.slice(0, SHOWN.sent).map(({ at: _, ...r }) => r);
/** The Monday of a week that is over and still kept. Any other is refused. */
const overOf = (week: unknown, now: number): string => { if (typeof week !== 'string' || !pastWeeks(now).includes(week)) throw new No(404, 'That week is not over, or it is not kept any more.'); return week; };

export class League {
  sql: Sql; build: string; judged = new Map<string, number[]>(); named = new Map<string, number[]>(); held = new Map<string, Row[]>(); books: Map<string, { name: string; mark: unknown }> | null = null; ended: { now: string; weeks: string[] } | null = null;
  /** `build`: the version of the service that runs. An order belongs to the code that drew it, so each version draws its own: the game that is published with it has the same. */
  constructor(sql: Sql, build = '') {
    this.sql = sql; this.build = build; // `key` is the hash of a secret that only the player's browser has. No address, no mail, nothing else about a person
    sql('CREATE TABLE IF NOT EXISTS company (key TEXT PRIMARY KEY, tag TEXT NOT NULL, name TEXT NOT NULL, folded TEXT NOT NULL UNIQUE, mark TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL)');
    sql('CREATE TABLE IF NOT EXISTS result (week TEXT, key TEXT, day INTEGER, points REAL NOT NULL, motor TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, key, day)) WITHOUT ROWID');
    sql('CREATE TABLE IF NOT EXISTS motor (week TEXT, key TEXT, day INTEGER, design TEXT NOT NULL, PRIMARY KEY (week, key, day)) WITHOUT ROWID'); // the motor behind each result. Nobody else sees it before its week is over
    sql('CREATE TABLE IF NOT EXISTS drawn (code TEXT, build TEXT, text TEXT NOT NULL, PRIMARY KEY (code, build)) WITHOUT ROWID');
  }

  /** The order of a contract. To draw one takes up to some seconds, so each version of the service draws it once and keeps it. */
  order(s: Pick<Slot, 'level' | 'seed' | 'code'>): Order {
    const known = this.sql('SELECT text FROM drawn WHERE code = ? AND build = ?', s.code, this.build)[0]; if (known) return JSON.parse(String(known.text)) as Order;
    const o = drawOrder(s.level, s.seed).o; this.sql('INSERT OR REPLACE INTO drawn VALUES (?, ?, ?)', s.code, this.build, JSON.stringify(o)); return o;
  }
  /** This version has drawn nothing yet. */
  get blank() { return !this.sql('SELECT 1 FROM drawn WHERE build = ? LIMIT 1', this.build).length; }
  /** Once a day, and when a new version starts: the order of today and of tomorrow are drawn before anyone asks, and what is old goes. */
  daily(now: number) {
    for (const t of [now, now + DAY]) { const { level, seed } = dailyOf(dateOf(t)); this.order({ level, seed, code: codeFor(level, seed) }); }
    const from = dateOf(Date.parse(weekOf(dateOf(now))) - (KEPT_WEEKS - 1) * 7 * DAY); for (const kept of ['result', 'motor']) this.sql(`DELETE FROM ${kept} WHERE week < ?`, from); this.sql('DELETE FROM drawn WHERE build <> ?', this.build);
    for (const c of this.sql("SELECT key, name, folded FROM company WHERE name <> ''")) { const like = folded(String(c.name)); if (like !== c.folded) this.sql('UPDATE OR IGNORE company SET folded = ? WHERE key = ?', like, String(c.key)); } // this version may compare names in another way
    const idle = 'seen < ? AND key NOT IN (SELECT key FROM result)', then = now - 7 * DAY; this.sql(`DELETE FROM company WHERE hidden = 0 AND ${idle}`, then); this.sql(`${BARE} AND ${idle}`, then); this.forget(); // a company without a result keeps its name from the others for a week
  }

  /** The companies of a week. They stay in memory until something changes, because the free plan counts every row that is read. */
  rows(week: string): Row[] {
    const held = this.held.get(week); if (held) return held; const by = new Map<string, Row>(); for (const q of this.sql('SELECT c.tag, c.name, c.mark, r.day, r.points, r.at FROM result r JOIN company c ON c.key = r.key WHERE r.week = ? AND c.hidden = 0', week)) {
      const tag = String(q.tag), r = by.get(tag) ?? { tag, name: String(q.name), mark: JSON.parse(String(q.mark)), days: Array<number | null>(7).fill(null), at: 0 }; r.days[Number(q.day)] = Number(q.points); r.at = Math.max(r.at, Number(q.at)); by.set(tag, r);
    } const all = [...by.values()]; this.held.set(week, all); return all;
  }
  table(now: number): Table {
    const week = weekOf(dateOf(now)), before = dateOf(Date.parse(week) - 7 * DAY), all = placed(this.rows(week)), old = placed(this.rows(before)).filter((r) => r.place <= 3).slice(0, 5);
    return { week, ends: endOf(week), count: all.length, rows: shown(all), before: (this.ended?.now === week ? this.ended : (this.ended = { now: week, weeks: pastWeeks(now).filter((w) => this.sql('SELECT 1 FROM result WHERE week = ? LIMIT 1', w).length) })).weeks, last: old.length ? { week: before, rows: old.map(({ place, name, mark, points, tag }) => ({ place, name, mark, points, tag })) } : null };
  }

  /** The table of a week that is over. */
  past(week: unknown, now: number): Table { const w = overOf(week, now), all = placed(this.rows(w)); return { week: w, ends: endOf(w), count: all.length, rows: shown(all), last: null }; }
  /** The motors of a company in a week that is over. Before that nobody sees them, so that nobody can copy one while its points still count. */
  visit(week: unknown, tag: unknown, now: number): Visit {
    const w = overOf(week, now), t = typeof tag === 'string' && /^[0-9a-f]{12}$/.test(tag) ? tag : '', c = t ? this.sql('SELECT key, name, mark FROM company WHERE key >= ? AND key < ? AND hidden = 0', t, `${t}g`)[0] : undefined; /* a tag is the start of the key, and no digit of a key comes after "f" */
    const motors = c ? this.sql('SELECT m.day, m.design, r.points FROM motor m JOIN result r ON r.week = m.week AND r.key = m.key AND r.day = m.day WHERE m.week = ? AND m.key = ? ORDER BY m.day', w, String(c.key)) : []; if (!c || !motors.length) throw new No(404, 'This company has no motors here for that week.');
    const p = placed(this.rows(w)).find((r) => r.tag === t); return { week: w, tag: t, name: String(c.name), mark: JSON.parse(String(c.mark)), place: p?.place ?? 0, points: p?.points ?? 0, motors: motors.map((m) => ({ day: Number(m.day), points: Number(m.points), design: JSON.parse(String(m.design)) as unknown })) };
  }

  /** A better motor goes into the week that is held, so that it need not be read again: on a busy day each motor would else read every result of the week, and the rows of a day would be used up by some hundred players. */
  raise(week: string, key: string, day: number, points: number, at: number) {
    const all = this.held.get(week); if (!all) return; const tag = key.slice(0, 12); let r = all.find((q) => q.tag === tag);
    if (!r) { const c = this.sql('SELECT name, mark, hidden FROM company WHERE key = ?', key)[0]; if (!c || c.hidden) return; r = { tag, name: String(c.name), mark: JSON.parse(String(c.mark)), days: Array<number | null>(7).fill(null), at: 0 }; all.push(r); } r.days[day] = points; r.at = at;
  }
  /** What is held in memory is read again. */
  forget() { this.held.clear(); this.books = this.ended = null; }
  /** The tag of the company behind a secret, if everyone may see it on the table. */
  async tagOf(token: unknown, now = Date.now()): Promise<string | null> { /* it is here, so its name is not given away */ const key = await keyOf(token), c = this.sql('SELECT tag, seen FROM company WHERE key = ? AND hidden = 0', key)[0]; if (c && Number(c.seen) < now - DAY) this.sql('UPDATE company SET seen = ? WHERE key = ?', now, key); return c ? String(c.tag) : null; }
  /** The companies behind some tags, as everyone may see them: first those with a place this week, then the others by name. One that has left or was taken off is not among them. */
  here(tags: readonly string[], now: number): Omit<Present, 'count'> {
    const books = (this.books ??= new Map(this.sql("SELECT tag, name, mark FROM company WHERE hidden = 0 AND name <> ''").map((c) => [String(c.tag), { name: String(c.name), mark: JSON.parse(String(c.mark)) as unknown }]))), places = new Map(placed(this.rows(weekOf(dateOf(now)))).map((r) => [r.tag, r]));
    const all = [...new Set(tags)].flatMap((tag): Here[] => { const c = books.get(tag), r = places.get(tag); return c ? [{ tag, ...c, place: r?.place ?? 0, points: r?.points ?? 0 }] : []; }).sort((a, b) => (a.place || Infinity) - (b.place || Infinity) || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1)); return { companies: all.length, rows: all.slice(0, SHOWN.sent) };
  }

  /** The company behind a secret, put on the books or with its new name. `may`: asked before a new one goes on the books; it throws if there are too many today. */
  async company(q: Record<string, unknown>, now: number, may?: () => void) {
    const key = await keyOf(q.token), tag = key.slice(0, 12), name = cleanName(q.name), like = folded(name), logo = readMark(q.mark), mark = JSON.stringify(logo.art ? { ...logo, text: 'RM' } : logo), known = this.sql('SELECT name, mark FROM company WHERE key = ?', key)[0];
    if (!like) throw new No(422, 'The company needs a name with a letter or a number in it.'); if (mixed(name)) throw new No(422, 'A word of this name mixes the letters of two alphabets. Please write it in one.'); const letters = logo.art ? '' : logo.text; if (badMark(letters)) throw new No(422, 'The table takes letters and digits in a logo, and nothing else.'); if (rude(name) || rude(letters)) throw new No(422, 'The table does not take this name. Please choose another one.');
    if (this.sql('SELECT 1 FROM company WHERE folded = ? AND key <> ?', like, key).length) throw new No(409, 'Another company on the table has this name. Please choose another one.');
    if (logo.tag && (rude(logo.tag) || mixed(logo.tag) || rude(`${name} ${logo.tag}`))) throw new No(422, 'The table does not take the line under the name. Please choose another one, or none.'); /* it is read like the name, and with it */ const line = folded(logo.tag ?? ''); if (line && this.sql('SELECT 1 FROM company WHERE folded = ? AND key <> ?', line, key).length) throw new No(409, 'The line under the name is the name of another company on the table. Please choose another one, or none.');
    if (known) { const lately = (this.named.get(key) ?? []).filter((t) => t > now - DAY); if (lately.length >= NAMES_A_DAY) throw new No(429, 'This company has had many names and logos today. Tomorrow it can have another one.'); if (this.named.size > 5000) this.named.clear(); this.named.set(key, [...lately, now]); this.sql('UPDATE company SET name = ?, folded = ?, mark = ?, seen = ? WHERE key = ?', name, like, mark, now, key); } else { may?.(); this.sql('INSERT INTO company (key, tag, name, folded, mark, seen) VALUES (?, ?, ?, ?, ?, ?)', key, tag, name, like, mark, now); }
    if (!known) this.books?.set(tag, { name, mark: JSON.parse(mark) as unknown }); else if (known.name !== name || known.mark !== mark) { const now_ = { name, mark: JSON.parse(mark) as unknown }; for (const all of this.held.values()) for (const r of all) if (r.tag === tag) Object.assign(r, now_); if (this.books?.has(tag)) this.books.set(tag, now_); } /* a new company has no row yet, and the others need not be read again. Of one with a new name the rows stay, so that nobody can use up the day by naming a company again and again */ return { key, tag };
  }
  /** A motor for one of the contracts of this week. The service works its points out itself and believes no number that is sent. */
  async result(q: Record<string, unknown>, now: number, may?: () => void): Promise<Told> {
    if (q.v !== GENERATOR) throw typeof q.v === 'number' && q.v > GENERATOR ? new No(LATER, 'The table is being updated now.') /* the page was published first */ : new No(NEVER, 'The game has been updated since this motor was made. Load the page again, and deliver the batch once more.');
    const slot = slotNear(q.code, now); if (!slot) throw new No(NEVER, 'This contract is not one of this week.'); if (!slot.open) throw Date.parse(slot.date) > now ? new No(LATER, 'This contract is not open yet.') /* a clock that is ahead */ : new No(NEVER, 'The week of this contract is over.');
    if (readDesign(q.design) && !listed(q.design)) throw new No(LATER, 'The table is being updated now.'); // a material that is on no list here: the page was published first, too
    const o = this.order(slot), d = motorFor(o, q.design); if (!d) throw new No(NEVER, 'This motor does not fit the contract.');
    // a company on the books keeps the name that it has there. A new one comes on its own, and if the table refuses it, no motor is refused with it
    const key = await keyOf(q.token), tag = key.slice(0, 12), known = this.sql('SELECT seen FROM company WHERE key = ?', key)[0]; if (!known) await this.company(q, now, may); else if (Number(known.seen) < now - DAY) this.sql('UPDATE company SET seen = ? WHERE key = ?', now, key);
    const week = weekOf(dateOf(now)), day = daysOf(week).indexOf(slot.date), was = this.sql('SELECT points, motor FROM result WHERE week = ? AND key = ? AND day = ?', week, key, day)[0], id = (await hash(this.build + idOf(d))).slice(0, 24); /* another version can give the same motor other points */ let points = Number(was?.points ?? 0);
    if (was?.motor !== id) {
      const lately = (this.judged.get(key) ?? []).filter((t) => t > now - 36e5); if (lately.length >= 60) throw new No(429, 'That is a lot of motors in one hour. Please try again later.'); this.judged.set(key, [...lately, now]); if (this.judged.size > 5000) this.judged.clear();
      points = judge(o, d); if (points > Number(was?.points ?? 0)) { this.sql('INSERT INTO result VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET points = excluded.points, motor = excluded.motor, at = excluded.at WHERE excluded.points > points', week, key, day, points, id, now); /* only ever upwards */ const { name: _, mixName: _m, ...bare } = d; if (this.sql('SELECT motor FROM result WHERE week = ? AND key = ? AND day = ?', week, key, day)[0]?.motor === id) this.sql('INSERT OR REPLACE INTO motor VALUES (?, ?, ?, ?)', week, key, day, JSON.stringify(bare)); /* the one that the points are for, without the player's own words */ this.raise(week, key, day, points, now); }
    }
    const all = placed(this.rows(week)), mine: Place | undefined = all.find((r) => r.tag === tag); return { points, best: Math.max(points, Number(was?.points ?? 0)), total: mine?.points ?? sumOf([]), place: mine?.place ?? 0, count: all.length };
  }
  /** The company leaves the table, and all that was kept of it is deleted. */
  async leave(q: Record<string, unknown>) {
    const key = await keyOf(q.token), known = this.sql('SELECT hidden FROM company WHERE key = ?', key)[0]; if (!known) return; // nobody: the results of the others need not be read again
    for (const kept of ['result', 'motor']) for (let w = ''; (w = String(this.sql(`SELECT MIN(week) AS w FROM ${kept} WHERE week > ?`, w)[0]?.w ?? '')); ) this.sql(`DELETE FROM ${kept} WHERE week = ? AND key = ?`, w, key); /* week by week, as the index has them: without the week it would read every row of everybody */ this.sql(known.hidden ? `${BARE} AND key = ?` : 'DELETE FROM company WHERE key = ?', key); this.judged.delete(key); this.ended = null; const tag = key.slice(0, 12); this.books?.delete(tag); for (const [week, all] of this.held) this.held.set(week, all.filter((r) => r.tag !== tag)); // the others stay as they are held: whoever joins and leaves again and again makes nobody read the books
  }
  /** For the owner of the site: take a company off the table, or put it back. */
  hide(tag: string, hidden: boolean) { this.sql('UPDATE company SET hidden = ? WHERE tag = ?', hidden ? 1 : 0, tag); this.forget(); return this.sql('SELECT tag, name, hidden FROM company WHERE tag = ?', tag)[0] ?? null; }
}
