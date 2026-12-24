// The table itself: who is on it and with what. It knows nothing of Cloudflare: `sql` runs one statement, so that the tests can use the database of Node.
import { cleanName, readMark, weekOf } from '../../src/lib/game/company.ts';
import { drawOrder } from '../../src/lib/game/desk.ts';
import { idOf } from '../../src/lib/game/contract.ts';
import type { Order } from '../../src/lib/game/contract.ts';
import { GENERATOR, codeFor, dailyOf } from '../../src/lib/game/orders.ts';
import { KEPT_WEEKS, SHOWN, daysOf, endOf, judge, motorFor, placed, slotFor, sumOf, type Place, type Row, type Slot, type Table, type Told } from '../../src/lib/game/league.ts';
import { badMark, mixed, rude } from './names.ts';

export type Sql = (query: string, ...values: (string | number | null)[]) => Record<string, unknown>[];
/** A refusal, in words that the page can show. */
export class No extends Error { status: number; constructor(status: number, text: string) { super(text); this.status = status; } }
const DAY = 864e5, dateOf = (t: number) => new Date(t).toISOString().slice(0, 10), hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
const hash = async (text: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
/** Names that look alike count as the same name. */
const folded = (name: string) => name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

export class League {
  sql: Sql; build: string; judged = new Map<string, number[]>(); held = new Map<string, Row[]>();
  /** `build`: the version of the service that runs. An order belongs to the code that drew it, so each version draws its own: the game that is published with it has the same. */
  constructor(sql: Sql, build = '') {
    this.sql = sql; this.build = build; // `key` is the hash of a secret that only the player's browser has. No address, no mail, nothing else about a person
    sql('CREATE TABLE IF NOT EXISTS company (key TEXT PRIMARY KEY, tag TEXT NOT NULL, name TEXT NOT NULL, folded TEXT NOT NULL UNIQUE, mark TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL)');
    sql('CREATE TABLE IF NOT EXISTS result (week TEXT, key TEXT, day INTEGER, points REAL NOT NULL, motor TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (week, key, day)) WITHOUT ROWID');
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
    const from = dateOf(Date.parse(weekOf(dateOf(now))) - (KEPT_WEEKS - 1) * 7 * DAY); this.sql('DELETE FROM result WHERE week < ?', from); this.sql('DELETE FROM drawn WHERE build <> ?', this.build);
    this.sql('DELETE FROM company WHERE hidden = 0 AND seen < ? AND key NOT IN (SELECT key FROM result)', Date.parse(from)); this.held.clear();
  }

  /** The companies of a week. They stay in memory until something changes, because the free plan counts every row that is read. */
  rows(week: string): Row[] {
    const held = this.held.get(week); if (held) return held; const by = new Map<string, Row>(); for (const q of this.sql('SELECT c.tag, c.name, c.mark, r.day, r.points, r.at FROM result r JOIN company c ON c.key = r.key WHERE r.week = ? AND c.hidden = 0', week)) {
      const tag = String(q.tag), r = by.get(tag) ?? { tag, name: String(q.name), mark: JSON.parse(String(q.mark)), days: Array<number | null>(7).fill(null), at: 0 }; r.days[Number(q.day)] = Number(q.points); r.at = Math.max(r.at, Number(q.at)); by.set(tag, r);
    } const all = [...by.values()]; this.held.set(week, all); return all;
  }
  table(now: number): Table {
    const week = weekOf(dateOf(now)), before = dateOf(Date.parse(week) - 7 * DAY), all = placed(this.rows(week)), old = placed(this.rows(before)).filter((r) => r.place <= 3).slice(0, 5);
    return { week, ends: endOf(week), count: all.length, rows: all.slice(0, SHOWN), last: old.length ? { week: before, rows: old.map(({ place, name, mark, points, tag }) => ({ place, name, mark, points, tag })) } : null };
  }

  /** The company behind a secret, put on the books or with its new name. */
  async company(q: Record<string, unknown>, now: number) {
    if (typeof q.token !== 'string' || !/^[0-9a-f]{32}$/.test(q.token)) throw new No(400, 'This browser has no key for the table.');
    const key = await hash(q.token), tag = key.slice(0, 12), name = cleanName(q.name), like = folded(name), logo = readMark(q.mark), mark = JSON.stringify(logo.art ? { ...logo, text: 'RM' } : logo), known = this.sql('SELECT name, mark FROM company WHERE key = ?', key)[0];
    if (!like) throw new No(422, 'The company needs a name with a letter or a number in it.'); if (mixed(name)) throw new No(422, 'The table takes names in one alphabet only. This one mixes two.'); const letters = logo.art ? '' : logo.text; if (badMark(letters)) throw new No(422, 'The table takes letters and digits in a logo, and nothing else.'); if (rude(name) || rude(letters)) throw new No(422, 'The table does not take this name. Please choose another one.');
    if (this.sql('SELECT 1 FROM company WHERE folded = ? AND key <> ?', like, key).length) throw new No(409, 'Another company on the table has this name. Please choose another one.');
    if (known) this.sql('UPDATE company SET name = ?, folded = ?, mark = ?, seen = ? WHERE key = ?', name, like, mark, now, key); else this.sql('INSERT INTO company (key, tag, name, folded, mark, seen) VALUES (?, ?, ?, ?, ?, ?)', key, tag, name, like, mark, now);
    if (known?.name !== name || known.mark !== mark) this.held.clear(); return { key, tag };
  }
  /** A motor for one of the contracts of this week. The service works its points out itself and believes no number that is sent. */
  async result(q: Record<string, unknown>, now: number): Promise<Told> {
    if (q.v !== GENERATOR) throw new No(409, 'The game has been updated. Load the page again, then deliver the batch once more.');
    const slot = slotFor(q.code, now); if (!slot) throw new No(400, 'This contract is not one of this week.');
    const { key, tag } = await this.company(q, now), week = weekOf(dateOf(now)), day = daysOf(week).indexOf(slot.date), was = this.sql('SELECT points, motor FROM result WHERE week = ? AND key = ? AND day = ?', week, key, day)[0];
    const o = this.order(slot), d = motorFor(o, q.design); if (!d) throw new No(400, 'This motor does not fit the contract.'); const id = (await hash(idOf(d))).slice(0, 24); let points = Number(was?.points ?? 0);
    if (was?.motor !== id) {
      const lately = (this.judged.get(key) ?? []).filter((t) => t > now - 36e5); if (lately.length >= 60) throw new No(429, 'That is a lot of motors in one hour. Please try again later.'); this.judged.set(key, [...lately, now]); if (this.judged.size > 5000) this.judged.clear();
      points = judge(o, d); if (points > 0) this.sql('INSERT INTO result VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET points = excluded.points, motor = excluded.motor, at = excluded.at WHERE excluded.points > points', week, key, day, points, id, now); /* only ever upwards */ this.held.clear();
    }
    const all = placed(this.rows(week)), mine: Place | undefined = all.find((r) => r.tag === tag); return { points, best: Math.max(points, Number(was?.points ?? 0)), total: mine?.points ?? sumOf([]), place: mine?.place ?? 0, count: all.length };
  }
  /** The company leaves the table, and all that was kept of it is deleted. A hidden one stays hidden: only its results go. */
  async leave(q: Record<string, unknown>) { const key = await hash(String(q.token)); this.sql('DELETE FROM result WHERE key = ?', key); this.sql('DELETE FROM company WHERE key = ? AND hidden = 0', key); this.held.clear(); }
  /** For the owner of the site: take a company off the table, or put it back. */
  hide(tag: string, hidden: boolean) { this.sql('UPDATE company SET hidden = ? WHERE tag = ?', hidden ? 1 : 0, tag); this.held.clear(); return this.sql('SELECT tag, name, hidden FROM company WHERE tag = ?', tag)[0] ?? null; }
}
