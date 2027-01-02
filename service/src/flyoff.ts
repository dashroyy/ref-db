// The weekly fly-off: who has entered which motor, and how it flew. The rules are in src/lib/game/flyoff.ts, which the page reads too; this file keeps the books.
// Like the table and the community it knows nothing of Cloudflare: `sql` runs one statement, so that the tests can use the database of Node. It lives in the store of the table, in a table of its own:
// no second store, no new binding and nothing to set up. A page from before the fly-off never asks for it, and a service from before it answers "not found", which the page takes as "no service".
// Nothing that is sent is believed: the names go through the filter of the table, the logo and the motor through their readers, and the motor is checked and flown here, by the code of the game.
// Nobody is sent a motor: only how it flew. So nobody copies one while its week still runs.
// Race day (src/lib/game/raceday.ts): an entry has the body of its rocket (fins, nose, igniter). While the week runs no list has a body in it, not even that of whoever asks, because anybody can ask with any tag; only the answer to the browser that sent a body repeats it. The paint of a rocket is for the eyes alone: everybody may see it at any time, only the form of its code is looked at here, and no race reads it. The luck of a race is its seed. It is
// drawn here with the random numbers of the platform, once, at the first question after the week is over, and kept. So nobody can know it before, not even from the code, and everybody sees the same race.
import { cleanName, readMark } from '../../src/lib/game/company.ts';
import { codeOf, rawOf } from '../../src/lib/game/community.ts';
import { idOf, readDesign } from '../../src/lib/game/contract.ts';
import { A_DAY, MOST_SENT, BODIES_A_DAY, check, classOf, endOf, ranked, readCoat, readFlight, weekAt, type Flight, type Listing, type Sent } from '../../src/lib/game/flyoff.ts';
import { LATER, NEVER, listed, pastWeeks } from '../../src/lib/game/league.ts';
import { GENERATOR } from '../../src/lib/game/orders.ts';
import { asBody, bodyCode, hasRace, newSeed, raceOf, readBody } from '../../src/lib/game/raceday.ts';
import { badMark, folded, mixed, rude } from './names.ts';
import { No, hash, type Sql } from './table.ts';

const DAY = 864e5, dateOf = (t: number) => new Date(t).toISOString().slice(0, 10), isKey = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v), KEPT = 5 * 7 * DAY;
type Row = Record<string, unknown>;
/** What the service answers to an entry. `place`, `count`: among the companies alone; the page adds the rivals. `top`: the greatest height, m. `fail`: the motor failed in flight. `body`: the code of the one that the service has now: so the page knows that it has arrived. `paint`: the same for the paint, '' for none. */
export interface Entered { top: number; fail: boolean; place: number; count: number; body: string; paint: string }
const sentOf = (r: Row): Sent | null => { let flight: Flight | null = null, mark: unknown = null; try { flight = readFlight(JSON.parse(String(r.flight))); mark = JSON.parse(String(r.mark)); } catch { /* a row that cannot be read is left out */ } return flight ? { tag: String(r.tag), name: String(r.name), mark: readMark(mark), flight, at: Number(r.at), ...(readCoat(r.paint) ? { paint: readCoat(r.paint)! } : {}) } : null; };
const ORDER = 'failed ASC, top DESC, at ASC, tag ASC'; // as ranked() of the rules has it

/** The race of a week that is over. `rows`: every company, the best of the day first, each with its flight on paper, its body and its two places. */
interface Run { seed: string; rows: Sent[] }

export class Pad {
  sql: Sql; line: (from: string) => Promise<string>; counts = new Map<string, number>(); lists = new Map<string, { at: number; l: Listing }>(); runs = new Map<string, Run>();
  /** `line`: the address of a caller as a number that says nothing about who called (the community works it out). */
  constructor(sql: Sql, line: (from: string) => Promise<string>) {
    this.sql = sql; this.line = line; // `key`: the hash of the browser's secret. `motor`: a hash of the motor itself. `failed`: 1 if it failed in flight. `flight`: how it flew, as the page reads it. `hidden`: 1 by the owner of the site
    sql('CREATE TABLE IF NOT EXISTS flyoff (week TEXT, key TEXT, tag TEXT NOT NULL, name TEXT NOT NULL, mark TEXT NOT NULL, code TEXT NOT NULL, motor TEXT NOT NULL, top INTEGER NOT NULL, failed INTEGER NOT NULL, flight TEXT NOT NULL, at INTEGER NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (week, key)) WITHOUT ROWID');
    // `body`: the code of the rocket body for race day; NULL is the plain one. The table on the live store is older than this column, and gets it here, once: nothing in its rows is touched, and an older service goes on working with it. That store also has a column `plan`, which nothing reads any more
    try { sql('SELECT body FROM flyoff LIMIT 0'); } catch { sql('ALTER TABLE flyoff ADD COLUMN body TEXT'); }
    try { sql('SELECT paint FROM flyoff LIMIT 0'); } catch { sql('ALTER TABLE flyoff ADD COLUMN paint TEXT'); } // the code of its paint; NULL is the one made from the logo
    sql('CREATE TABLE IF NOT EXISTS race (week TEXT PRIMARY KEY, seed TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID'); // the luck of each race day that is over
    sql('CREATE INDEX IF NOT EXISTS flyoff_order ON flyoff (week, hidden, failed, top DESC, at, tag)'); sql('CREATE INDEX IF NOT EXISTS flyoff_tag ON flyoff (tag)');
    sql('CREATE TABLE IF NOT EXISTS quota (day TEXT, who TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, who)) WITHOUT ROWID'); // the same one as the community's: how often something was done today
  }
  forget(week?: string) { if (week === undefined) { this.counts.clear(); this.lists.clear(); this.runs.clear(); return; } this.counts.delete(week); this.runs.delete(week); for (const k of [...this.lists.keys()]) if (k.startsWith(week)) this.lists.delete(k); }
  /** Once a day: what is older than the weeks that are kept goes. */
  daily(now: number) { this.sql('DELETE FROM flyoff WHERE week < ?', dateOf(now - KEPT)); this.sql('DELETE FROM race WHERE week < ?', dateOf(now - KEPT)); this.forget(); }
  /** How many companies have entered in a week. Counting reads every row, so the number is held until something changes. */
  count(week: string) { let n = this.counts.get(week); if (n === undefined) { n = Number(this.sql('SELECT COUNT(*) AS n FROM flyoff INDEXED BY flyoff_order WHERE week = ? AND hidden = 0', week)[0].n); this.counts.set(week, n); } return n; }
  /** One more of today, if it may still be done: then '' and it is counted. Else who has done too much. `what`: a motor ("fly"), or another body or paint alone ("body"). */
  spend(now: number, line: string, browser: string, what: 'fly' | 'body' = 'fly'): '' | 'browser' | 'line' | 'all' {
    const day = dateOf(now), most = what === 'fly' ? A_DAY : BODIES_A_DAY, who = { browser: `${what} b ${browser}`, line: `${what} l ${line}`, all: `${what} *` }, names = [who.browser, who.line, who.all], had = new Map(this.sql('SELECT who, n FROM quota WHERE day = ? AND who IN (?, ?, ?)', day, ...names).map((r) => [String(r.who), Number(r.n)]));
    for (const k of ['browser', 'line', 'all'] as const) if ((had.get(who[k]) ?? 0) >= most[k]) return k;
    for (const w of names) this.sql('INSERT INTO quota VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', day, w); return '';
  }

  /**
   * A motor for the fly-off of this week, under the name and the logo of a company; or, with `off`, the entry of this browser taken back. A company has one motor in a week: a new one takes the place of the one before.
   * The motor is checked by every check of a contract and by the class of the week, and flown, here. What does not pass is refused with the line that it misses.
   * `body`: the code of the rocket body for race day. A page that says none (an older one) leaves the body as it is, and without any it is the plain one.
   * `paint`: the code of its paint; '' takes it off again. One of another form counts as not said.
   */
  async enter(q: Row, from: string, now: number): Promise<Entered | Record<string, never>> {
    if (!isKey(q.token)) throw new No(NEVER, 'This browser has no key for the fly-off.'); const key = await hash(q.token), tag = key.slice(0, 12), week = weekAt(now);
    const open = () => { if (this.sql('SELECT 1 FROM race WHERE week = ?', week).length) throw new No(NEVER, 'The week of this fly-off is over. The next one has begun.'); }; // a call that came in the last moment of a week and waited here while the luck of its race was drawn
    if (q.off === true) { open(); if (this.sql('SELECT 1 FROM flyoff WHERE week = ? AND key = ?', week, key).length) { this.sql('DELETE FROM flyoff WHERE week = ? AND key = ?', week, key); this.forget(week); } return {}; }
    if (q.week !== undefined && q.week !== week) throw new No(NEVER, 'The week of this fly-off is over. The next one has begun.'); // the page was open over midnight on Sunday
    if (q.v !== GENERATOR) throw typeof q.v === 'number' && q.v > GENERATOR ? new No(LATER, 'The fly-off is being updated now. Please try again in a few minutes.') : new No(NEVER, 'The game has been updated since this page was loaded. Load the page again, and enter the motor once more.');
    const name = cleanName(q.name), { tag: _, ...logo } = readMark(q.mark), letters = logo.art ? '' : logo.text, mark = JSON.stringify(logo.art ? { ...logo, text: 'RM' } : logo);
    if (!folded(name)) throw new No(422, 'Your company needs a name before it can enter a motor.'); if (mixed(name)) throw new No(422, 'A word of this name mixes the letters of two alphabets. Please write it in one.');
    if (badMark(letters)) throw new No(422, 'The fly-off takes letters and digits in a logo, and nothing else.'); if (rude(name) || rude(letters)) throw new No(422, 'The fly-off does not take the name of this company. Please choose another one.');
    const raw = rawOf(q.code), d = readDesign(raw); if (!d) throw new No(NEVER, 'This is not a motor that the fly-off can read.'); if (q.body !== undefined && !asBody(q.body)) throw new No(LATER, 'The fly-off is being updated now. Please try again in a few minutes.'); /* a body that is not known here: the page was published first */ if (!listed(raw)) throw new No(LATER, 'The fly-off is being updated now. Please try again in a few minutes.'); // a material that is on no list here: the page was published first
    const table = isKey(q.table) ? await hash(q.table) : '', motor = (await hash(idOf(d))).slice(0, 24), line = await this.line(from), said = asBody(q.body); open(); // every wait is over here: from now on the books are read and written in one go
    // a company of the weekly table keeps its name: only the browser with its key flies under it. One that the owner took off the table does not come back here, and neither does a browser whose entry the owner has hidden
    const firm = this.sql('SELECT key, hidden FROM company WHERE folded = ?', folded(name))[0], no = 'The fly-off does not take the name of this company. Please choose another one.'; if (firm?.hidden) throw new No(422, no);
    if (firm && firm.key !== table) throw new No(409, 'A company of the weekly table has this name, and only its own browser flies under it. Please choose another name for yours.');
    if (this.sql('SELECT 1 FROM flyoff INDEXED BY flyoff_tag WHERE tag = ? AND hidden <> 0 LIMIT 1', tag).length) throw new No(422, no);
    const other = this.sql('SELECT 1 FROM flyoff WHERE week = ? AND name = ? AND key <> ? LIMIT 1', week, name, key).length; if (other) throw new No(409, 'Another company in this fly-off has this name. Please choose another one for yours.');
    const was = this.sql('SELECT motor, name, mark, body, paint FROM flyoff WHERE week = ? AND key = ?', week, key)[0], had = bodyCode(readBody(was?.body)), body = said ? bodyCode(said) : had, wore = readCoat(was?.paint) ?? '', paint = q.paint === '' ? '' : readCoat(q.paint) ?? wore, n = this.count(week) + (was ? 0 : 1); // it is counted on, not counted anew: each entry would else read the whole field
    if (was?.motor !== motor) { // another motor: it is checked and flown, which takes a moment, so it is counted
      const full = this.spend(now, line, key.slice(0, 16)); if (full) throw new No(429, full === 'browser' ? `That is ${A_DAY.browser} motors today. Tomorrow you can enter another one.` : full === 'line' ? 'Many motors have come from your network today. Tomorrow there is room again.' : 'The fly-off has taken as many motors as it can today. Please try again tomorrow.');
      const c = classOf(week), seen = check(c, raw); if (!seen.fits || !seen.flight) throw new No(NEVER, `This motor cannot be entered. ${seen.why || 'It does not hold on a day at +20 °C.'}`);
      this.sql('INSERT INTO flyoff (week, key, tag, name, mark, code, motor, top, failed, flight, at, body, paint) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET name = excluded.name, mark = excluded.mark, code = excluded.code, motor = excluded.motor, top = excluded.top, failed = excluded.failed, flight = excluded.flight, at = excluded.at, body = excluded.body, paint = excluded.paint', week, key, tag, name, mark, codeOf(d), motor, seen.flight.top, seen.flight.fail ? 1 : 0, JSON.stringify(seen.flight), now, body, paint || null);
    } else if (was.name !== name || was.mark !== mark || body !== had || paint !== wore) { // the same motor under a new name, in another body or in another paint: nothing is flown again, and its turn stays. Bodies and paints have a limit of their own, so that nobody writes the day full with them
      const full = (body !== had || paint !== wore) && this.spend(now, line, key.slice(0, 16), 'body'); if (full) throw new No(429, full === 'browser' ? 'You have changed your rocket many times today. The one that you had before this counts. Tomorrow you can change it again.' : 'The fly-off has taken as many changes of rockets as it can today. The one that you had before counts. Please try again tomorrow.');
      this.sql('UPDATE flyoff SET name = ?, mark = ?, body = ?, paint = ? WHERE week = ? AND key = ?', name, mark, body, paint || null, week, key);
    }
    this.forget(week); this.counts.set(week, n); const mine = this.sql('SELECT top, failed, at FROM flyoff WHERE week = ? AND key = ?', week, key)[0], top = Number(mine.top), failed = Number(mine.failed);
    const ahead = Number(this.sql('SELECT COUNT(*) AS n FROM flyoff INDEXED BY flyoff_order WHERE week = ? AND hidden = 0 AND (failed < ? OR (failed = ? AND top > ?))', week, failed, failed, top)[0].n);
    return { top, fail: failed === 1, place: ahead + 1, count: this.count(week), body, paint };
  }

  /** The race of a week that is over: its seed is drawn at the first question and kept, and the race is flown once and held in memory, for every list of it. Only the companies are in it: the rivals that fill a small field are added by every page, and change nothing for a field of eight or more. */
  run(week: string, now: number): Run {
    const held = this.runs.get(week); if (held) return held; const seedOf = () => this.sql('SELECT seed FROM race WHERE week = ?', week)[0]?.seed; if (!seedOf()) this.sql('INSERT OR IGNORE INTO race VALUES (?, ?, ?)', week, newSeed(), now); const seed = String(seedOf());
    const all = this.sql('SELECT tag, name, mark, flight, at, paint, body FROM flyoff INDEXED BY flyoff_order WHERE week = ? AND hidden = 0', week).flatMap((r) => { const s = sentOf(r); return s ? [{ ...s, body: bodyCode(readBody(r.body)) }] : []; }), by = new Map(all.map((r) => [r.tag, r])), race = raceOf(week, all.map((r) => ({ id: r.tag, flight: r.flight, body: readBody(r.body), at: r.at })), seed);
    const day = ranked(race.rows.map((r) => ({ id: r.id, name: '', mark: by.get(r.id)!.mark, flight: r.flight, at: by.get(r.id)!.at, paperPlace: r.paperPlace }))), run: Run = { seed, rows: day.map((r) => ({ ...by.get(r.id)!, stands: [r.place, r.paperPlace!] as [number, number] })) }; if (this.runs.size > 8) this.runs.clear(); this.runs.set(week, run); return run;
  }

  /** The field of a week: the best companies, the highest first, and the row of whoever asks if it is further down. `week`: '' for the running one, or the Monday of one that is over and still kept. A list is held for half a minute.
   *  A week that is over and had a race day comes with its seed and the bodies, and the best of the day come first. Before that no list has any of the three. */
  list(week: unknown, tag: unknown, now: number): Listing {
    const running = weekAt(now), w = week === '' || week === undefined || week === running ? running : typeof week === 'string' && pastWeeks(now).includes(week) ? week : null; if (!w) throw new No(404, 'That week is not over, or it is not kept any more.');
    const t = typeof tag === 'string' && /^[0-9a-f]{12}$/.test(tag) ? tag : '', k = `${w} ${t}`, had = this.lists.get(k); if (had && now - had.at < 30_000 && had.l.final === (now >= endOf(w))) return had.l;
    if (now >= endOf(w) && hasRace(w)) return this.final(w, t, k, now);
    const all = t ? this.list(w, '', now).rows : null, rows = all ?? this.sql(`SELECT tag, name, mark, flight, at, paint FROM flyoff INDEXED BY flyoff_order WHERE week = ? AND hidden = 0 ORDER BY ${ORDER} LIMIT ?`, w, MOST_SENT).flatMap((r) => sentOf(r) ?? []);
    const own = t && !rows.some((r) => r.tag === t) ? this.sql('SELECT tag, name, mark, flight, at, paint FROM flyoff INDEXED BY flyoff_tag WHERE tag = ? AND week = ? AND hidden = 0', t, w)[0] : undefined, mine = own ? sentOf(own) : null;
    const l: Listing = { week: w, ends: endOf(w), count: this.count(w), rows, ...(mine ? { mine } : {}), final: now >= endOf(w) }; if (this.lists.size > 200) this.lists.clear(); /* the best are read once for everyone who asks, and the row of each on top */ this.lists.set(k, { at: now, l }); return l;
  }
  final(w: string, t: string, k: string, now: number): Listing {
    const { seed, rows: all } = this.run(w, now), whole = all.length <= MOST_SENT, out = (r: Sent): Sent => { if (!whole) return r; const { stands: _, ...rest } = r; return rest; }; /* who has all of them counts the places himself, with the rivals among them */
    const rows = all.slice(0, MOST_SENT), mine = t && !rows.some((r) => r.tag === t) ? all.find((r) => r.tag === t) : undefined, best = all.find((r) => r.stands![1] === 1), l: Listing = { week: w, ends: endOf(w), count: this.count(w), rows: rows.map(out), ...(mine ? { mine: out(mine) } : {}), final: true, seed, ...(best && !rows.includes(best) ? { best: out(best) } : {}) };
    if (this.lists.size > 200) this.lists.clear(); this.lists.set(k, { at: now, l }); return l;
  }
  /** For the owner of the site: every entry of a browser, by its tag, is taken out of the fly-offs, or put back. */
  hide(tag: string, hidden: boolean) { if (!/^[0-9a-f]{12}$/.test(tag)) return null; this.sql('UPDATE flyoff SET hidden = ? WHERE tag = ?', hidden ? 1 : 0, tag); this.forget(); return this.sql('SELECT tag, name, hidden FROM flyoff INDEXED BY flyoff_tag WHERE tag = ? LIMIT 1', tag)[0] ?? null; }
}
