// The weekly fly-off: who has entered which motor, and how it flew. The rules are in src/lib/game/flyoff.ts, which the page reads too; this file keeps the books.
// Like the table and the community it knows nothing of Cloudflare: `sql` runs one statement, so that the tests can use the database of Node. It lives in the store of the table, in a table of its own:
// no second store, no new binding and nothing to set up. A page from before the fly-off never asks for it, and a service from before it answers "not found", which the page takes as "no service".
// Nothing that is sent is believed: the names go through the filter of the table, the logo and the motor through their readers, and the motor is checked and flown here, by the code of the game.
// Nobody is sent a motor: only how it flew. So nobody copies one while its week still runs.
import { cleanName, readMark } from '../../src/lib/game/company.ts';
import { codeOf, rawOf } from '../../src/lib/game/community.ts';
import { idOf, readDesign } from '../../src/lib/game/contract.ts';
import { A_DAY, MOST_SENT, check, classOf, endOf, readFlight, weekAt, type Flight, type Listing, type Sent } from '../../src/lib/game/flyoff.ts';
import { LATER, NEVER, listed, pastWeeks } from '../../src/lib/game/league.ts';
import { GENERATOR } from '../../src/lib/game/orders.ts';
import { badMark, folded, mixed, rude } from './names.ts';
import { No, hash, type Sql } from './table.ts';

const DAY = 864e5, dateOf = (t: number) => new Date(t).toISOString().slice(0, 10), isKey = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v), KEPT = 5 * 7 * DAY;
type Row = Record<string, unknown>;
/** What the service answers to an entry. `place`, `count`: among the companies alone; the page adds the rivals. `top`: the greatest height, m. `fail`: the motor failed in flight. */
export interface Entered { top: number; fail: boolean; place: number; count: number }
const sentOf = (r: Row): Sent | null => { let flight: Flight | null = null, mark: unknown = null; try { flight = readFlight(JSON.parse(String(r.flight))); mark = JSON.parse(String(r.mark)); } catch { /* a row that cannot be read is left out */ } return flight ? { tag: String(r.tag), name: String(r.name), mark: readMark(mark), flight, at: Number(r.at) } : null; };
const ORDER = 'failed ASC, top DESC, at ASC, tag ASC'; // as ranked() of the rules has it

export class Pad {
  sql: Sql; line: (from: string) => Promise<string>; counts = new Map<string, number>(); lists = new Map<string, { at: number; l: Listing }>();
  /** `line`: the address of a caller as a number that says nothing about who called (the community works it out). */
  constructor(sql: Sql, line: (from: string) => Promise<string>) {
    this.sql = sql; this.line = line; // `key`: the hash of the browser's secret. `motor`: a hash of the motor itself. `failed`: 1 if it failed in flight. `flight`: how it flew, as the page reads it. `hidden`: 1 by the owner of the site
    sql('CREATE TABLE IF NOT EXISTS flyoff (week TEXT, key TEXT, tag TEXT NOT NULL, name TEXT NOT NULL, mark TEXT NOT NULL, code TEXT NOT NULL, motor TEXT NOT NULL, top INTEGER NOT NULL, failed INTEGER NOT NULL, flight TEXT NOT NULL, at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (week, key)) WITHOUT ROWID');
    sql('CREATE INDEX IF NOT EXISTS flyoff_order ON flyoff (week, hidden, failed, top DESC, at, tag)'); sql('CREATE INDEX IF NOT EXISTS flyoff_tag ON flyoff (tag)');
    sql('CREATE TABLE IF NOT EXISTS quota (day TEXT, who TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, who)) WITHOUT ROWID'); // the same one as the community's: how often something was done today
  }
  forget(week?: string) { if (week === undefined) { this.counts.clear(); this.lists.clear(); return; } this.counts.delete(week); for (const k of [...this.lists.keys()]) if (k.startsWith(week)) this.lists.delete(k); }
  /** Once a day: what is older than the weeks that are kept goes. */
  daily(now: number) { this.sql('DELETE FROM flyoff WHERE week < ?', dateOf(now - KEPT)); this.forget(); }
  /** How many companies have entered in a week. Counting reads every row, so the number is held until something changes. */
  count(week: string) { let n = this.counts.get(week); if (n === undefined) { n = Number(this.sql('SELECT COUNT(*) AS n FROM flyoff INDEXED BY flyoff_order WHERE week = ? AND hidden = 0', week)[0].n); this.counts.set(week, n); } return n; }
  /** One more of today, if it may still be done: then '' and it is counted. Else who has done too much. */
  spend(now: number, line: string, browser: string): '' | 'browser' | 'line' | 'all' {
    const day = dateOf(now), who = { browser: `fly b ${browser}`, line: `fly l ${line}`, all: 'fly *' }, names = [who.browser, who.line, who.all], had = new Map(this.sql('SELECT who, n FROM quota WHERE day = ? AND who IN (?, ?, ?)', day, ...names).map((r) => [String(r.who), Number(r.n)]));
    for (const k of ['browser', 'line', 'all'] as const) if ((had.get(who[k]) ?? 0) >= A_DAY[k]) return k;
    for (const w of names) this.sql('INSERT INTO quota VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', day, w); return '';
  }

  /**
   * A motor for the fly-off of this week, under the name and the logo of a company; or, with `off`, the entry of this browser taken back. A company has one motor in a week: a new one takes the place of the one before.
   * The motor is checked by every check of a contract and by the class of the week, and flown, here. What does not pass is refused with the line that it misses.
   */
  async enter(q: Row, from: string, now: number): Promise<Entered | Record<string, never>> {
    if (!isKey(q.token)) throw new No(NEVER, 'This browser has no key for the fly-off.'); const key = await hash(q.token), tag = key.slice(0, 12), week = weekAt(now);
    if (q.off === true) { if (this.sql('SELECT 1 FROM flyoff WHERE week = ? AND key = ?', week, key).length) { this.sql('DELETE FROM flyoff WHERE week = ? AND key = ?', week, key); this.forget(week); } return {}; }
    if (q.week !== undefined && q.week !== week) throw new No(NEVER, 'The week of this fly-off is over. The next one has begun.'); // the page was open over midnight on Sunday
    if (q.v !== GENERATOR) throw typeof q.v === 'number' && q.v > GENERATOR ? new No(LATER, 'The fly-off is being updated now. Please try again in a few minutes.') : new No(NEVER, 'The game has been updated since this page was loaded. Load the page again, and enter the motor once more.');
    const name = cleanName(q.name), { tag: _, ...logo } = readMark(q.mark), letters = logo.art ? '' : logo.text, mark = JSON.stringify(logo.art ? { ...logo, text: 'RM' } : logo);
    if (!folded(name)) throw new No(422, 'Your company needs a name before it can enter a motor.'); if (mixed(name)) throw new No(422, 'A word of this name mixes the letters of two alphabets. Please write it in one.');
    if (badMark(letters)) throw new No(422, 'The fly-off takes letters and digits in a logo, and nothing else.'); if (rude(name) || rude(letters)) throw new No(422, 'The fly-off does not take the name of this company. Please choose another one.');
    const raw = rawOf(q.code), d = readDesign(raw); if (!d) throw new No(NEVER, 'This is not a motor that the fly-off can read.'); if (!listed(raw)) throw new No(LATER, 'The fly-off is being updated now. Please try again in a few minutes.'); // a material that is on no list here: the page was published first
    const table = isKey(q.table) ? await hash(q.table) : '', motor = (await hash(idOf(d))).slice(0, 24), line = await this.line(from); // every wait is over here: from now on the books are read and written in one go
    // a company of the weekly table keeps its name: only the browser with its key flies under it. One that the owner took off the table does not come back here, and neither does a browser whose entry the owner has hidden
    const firm = this.sql('SELECT key, hidden FROM company WHERE folded = ?', folded(name))[0], no = 'The fly-off does not take the name of this company. Please choose another one.'; if (firm?.hidden) throw new No(422, no);
    if (firm && firm.key !== table) throw new No(409, 'A company of the weekly table has this name, and only its own browser flies under it. Please choose another name for yours.');
    if (this.sql('SELECT 1 FROM flyoff INDEXED BY flyoff_tag WHERE tag = ? AND hidden <> 0 LIMIT 1', tag).length) throw new No(422, no);
    const other = this.sql('SELECT 1 FROM flyoff WHERE week = ? AND name = ? AND key <> ? LIMIT 1', week, name, key).length; if (other) throw new No(409, 'Another company in this fly-off has this name. Please choose another one for yours.');
    const was = this.sql('SELECT motor, name, mark FROM flyoff WHERE week = ? AND key = ?', week, key)[0], n = this.count(week) + (was ? 0 : 1); // it is counted on, not counted anew: each entry would else read the whole field
    if (was?.motor !== motor) { // another motor: it is checked and flown, which takes a moment, so it is counted
      const full = this.spend(now, line, key.slice(0, 16)); if (full) throw new No(429, full === 'browser' ? `That is ${A_DAY.browser} motors today. Tomorrow you can enter another one.` : full === 'line' ? 'Many motors have come from your network today. Tomorrow there is room again.' : 'The fly-off has taken as many motors as it can today. Please try again tomorrow.');
      const c = classOf(week), seen = check(c, raw); if (!seen.fits || !seen.flight) throw new No(NEVER, `This motor cannot be entered. ${seen.why || 'It does not hold on a day at +20 °C.'}`);
      this.sql('INSERT INTO flyoff (week, key, tag, name, mark, code, motor, top, failed, flight, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET name = excluded.name, mark = excluded.mark, code = excluded.code, motor = excluded.motor, top = excluded.top, failed = excluded.failed, flight = excluded.flight, at = excluded.at', week, key, tag, name, mark, codeOf(d), motor, seen.flight.top, seen.flight.fail ? 1 : 0, JSON.stringify(seen.flight), now);
    } else if (was.name !== name || was.mark !== mark) this.sql('UPDATE flyoff SET name = ?, mark = ? WHERE week = ? AND key = ?', name, mark, week, key); // the same motor under a new name: nothing is flown again, and its turn stays
    this.forget(week); this.counts.set(week, n); const mine = this.sql('SELECT top, failed, at FROM flyoff WHERE week = ? AND key = ?', week, key)[0], top = Number(mine.top), failed = Number(mine.failed);
    const ahead = Number(this.sql('SELECT COUNT(*) AS n FROM flyoff INDEXED BY flyoff_order WHERE week = ? AND hidden = 0 AND (failed < ? OR (failed = ? AND top > ?))', week, failed, failed, top)[0].n);
    return { top, fail: failed === 1, place: ahead + 1, count: this.count(week) };
  }

  /** The field of a week: the best companies, the highest first, and the row of whoever asks if it is further down. `week`: '' for the running one, or the Monday of one that is over and still kept. A list is held for half a minute. */
  list(week: unknown, tag: unknown, now: number): Listing {
    const running = weekAt(now), w = week === '' || week === undefined || week === running ? running : typeof week === 'string' && pastWeeks(now).includes(week) ? week : null; if (!w) throw new No(404, 'That week is not over, or it is not kept any more.');
    const t = typeof tag === 'string' && /^[0-9a-f]{12}$/.test(tag) ? tag : '', k = `${w} ${t}`, had = this.lists.get(k); if (had && now - had.at < 30_000 && had.l.final === (now >= endOf(w))) return had.l;
    const all = t ? this.list(w, '', now).rows : null, rows = all ?? this.sql(`SELECT tag, name, mark, flight, at FROM flyoff INDEXED BY flyoff_order WHERE week = ? AND hidden = 0 ORDER BY ${ORDER} LIMIT ?`, w, MOST_SENT).flatMap((r) => sentOf(r) ?? []);
    const own = t && !rows.some((r) => r.tag === t) ? this.sql('SELECT tag, name, mark, flight, at FROM flyoff INDEXED BY flyoff_tag WHERE tag = ? AND week = ? AND hidden = 0', t, w)[0] : undefined, mine = own ? sentOf(own) : null;
    const l: Listing = { week: w, ends: endOf(w), count: this.count(w), rows, ...(mine ? { mine } : {}), final: now >= endOf(w) }; if (this.lists.size > 200) this.lists.clear(); /* the best are read once for everyone who asks, and the row of each on top */ this.lists.set(k, { at: now, l }); return l;
  }
  /** For the owner of the site: every entry of a browser, by its tag, is taken out of the fly-offs, or put back. */
  hide(tag: string, hidden: boolean) { if (!/^[0-9a-f]{12}$/.test(tag)) return null; this.sql('UPDATE flyoff SET hidden = ? WHERE tag = ?', hidden ? 1 : 0, tag); this.forget(); return this.sql('SELECT tag, name, hidden FROM flyoff INDEXED BY flyoff_tag WHERE tag = ? LIMIT 1', tag)[0] ?? null; }
}
