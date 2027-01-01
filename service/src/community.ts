// The motors that players share with each other: who shared what, who likes it, who built on it, and what was reported. The rules are in src/lib/game/community.ts, which the page reads too; this file keeps the books.
// Like the table it knows nothing of Cloudflare: `sql` runs one statement, so that the tests can use the database of Node. It lives in the store of the table, in tables of its own, so the service needs no second store.
// Every list is read through an index and a limit, never the whole shelf: the free plan counts each row that is read.
import { cleanName, readMark, weekOf } from '../../src/lib/game/company.ts';
import { readDesign } from '../../src/lib/game/contract.ts';
import { A_DAY, HELD_SAYS, MOST_KEPT, MOST_NAME, PAGE, PAGES, bestOf, byNewest, codeOf, heldUntil, hiddenBy, isId, over, ranked, rawOf, shelfId, weekStart, type Card, type Deed, type Listing, type Sort } from '../../src/lib/game/community.ts';
import { LATER, NEVER, listed } from '../../src/lib/game/league.ts';
import { FLY_HELD_SAYS, flyWeek, mayAnswer, purposeFor, readPurpose, waitsUntil } from '../../src/lib/game/purpose.ts';
import { badMark, folded, mixed, rude } from './names.ts';
import { No, hash, type Sql } from './table.ts';

const DAY = 864e5, dateOf = (t: number) => new Date(t).toISOString().slice(0, 10), isKey = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v);
/** The browser behind a secret: its hash, as for the table. No address, no mail, nothing else about a person. */
const keyOf = (token: unknown) => { if (!isKey(token)) throw new No(NEVER, 'This browser has no key for the community.'); return hash(token); };
const idIn = (v: unknown) => { if (!isId(v)) throw new No(NEVER, 'The service could not read this.'); return v; };
const GONE = 'This design is not in the community any more.';
/** Why a design is not taken today. */
const FULL = { browser: `That is ${A_DAY.share.browser} designs today. Tomorrow you can share more.`, line: 'Many designs have come from your network today. Tomorrow there is room again.', all: 'The community has taken as many designs as it can today. Please try again tomorrow.' };
/** A card with the motor that it was built on, if that one is still there and may be seen. */
const COLS = 's.id, s.name, s.company, s.mark, s.code, s.likes, s.built, s.at, s.after, s.purpose, o.name AS oname, o.company AS oby', FROM = 'FROM shared s LEFT JOIN shared o ON o.id = s.after AND o.hidden = 0', BY = (index: string) => FROM.replace(' s ', ` s INDEXED BY ${index} `); // the index is named, so that no change of the planner ever makes a page read the whole shelf
type Row = Record<string, unknown>;
const cardOf = (r: Row): Card => ({ id: String(r.id), name: String(r.name), company: String(r.company), mark: JSON.parse(String(r.mark)), code: String(r.code), likes: Number(r.likes), built: Number(r.built), at: Number(r.at), ...(r.oname != null ? { after: { id: String(r.after), name: String(r.oname), company: String(r.oby) } } : {}), ...(readPurpose(r.purpose) ? { for: String(r.purpose) } : {}) });
const placed = (r: Row) => ({ id: String(r.id), likes: Number(r.likes), at: Number(r.at) }), marks = (n: number) => Array(n).fill('?').join(', ');
const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map((v) => (v % 36).toString(36)).join('');

export class Shelf {
  sql: Sql; salt = ''; lists = new Map<string, { at: number; l: Listing }>(); best: { week: string; at: number; card: Card | null } | null = null;
  constructor(sql: Sql) {
    this.sql = sql; // `key`: the hash of the browser's secret. `motor`: a hash of the motor itself, so that the same one is not shared twice. `hidden`: 1 after reports, 2 by the owner. `cleared`: the owner has looked, and reports hide it no more
    sql('CREATE TABLE IF NOT EXISTS shared (id TEXT PRIMARY KEY, key TEXT NOT NULL, name TEXT NOT NULL, company TEXT NOT NULL, mark TEXT NOT NULL, code TEXT NOT NULL, motor TEXT NOT NULL UNIQUE, after TEXT, at INTEGER NOT NULL, likes INTEGER NOT NULL DEFAULT 0, built INTEGER NOT NULL DEFAULT 0, reports INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, cleared INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID');
    try { sql('ALTER TABLE shared ADD COLUMN purpose TEXT'); } catch { /* it is there already */ } // what a motor answers: the code of a contract, or f- and the Monday of a fly-off (purpose.ts). NULL for a free design, and for all that were shared before
    sql('CREATE INDEX IF NOT EXISTS shared_new ON shared (at)'); sql('CREATE INDEX IF NOT EXISTS shared_liked ON shared (likes, at)'); sql('CREATE INDEX IF NOT EXISTS shared_for ON shared (purpose, at)');
    sql('CREATE TABLE IF NOT EXISTS sign (id TEXT, what TEXT, key TEXT, line TEXT NOT NULL, PRIMARY KEY (id, what, key)) WITHOUT ROWID'); // one like ("l"), one report ("r") and one copy ("c") of each browser for each design
    sql('CREATE TABLE IF NOT EXISTS quota (day TEXT, who TEXT, n INTEGER NOT NULL, PRIMARY KEY (day, who)) WITHOUT ROWID'); // how often something was done today. It goes the day after
    sql('CREATE TABLE IF NOT EXISTS note (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID'); // "n": how many designs there are. "salt": see lineOf
  }

  /**
   * The address of a caller as one of 65,536 numbers, worked out from the address and a random word that only this store has. Some 65,000 addresses of the internet share each number, so it says nothing about who called,
   * and it is still good enough to count: two callers seldom share one. `from`: the line of the caller, as the front door works it out.
   */
  async lineOf(from: string) {
    if (!this.salt) { const had = this.sql("SELECT v FROM note WHERE k = 'salt'")[0]; this.salt = had ? String(had.v) : [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, '0')).join(''); if (!had) this.sql("INSERT OR IGNORE INTO note VALUES ('salt', ?)", this.salt); }
    return (await hash(`${this.salt} ${from}`)).slice(0, 4);
  }
  /** One more of today, if it may still be done: then '' and it is counted. Else who has done too much. */
  spend(what: Deed, now: number, line: string, browser = ''): ReturnType<typeof over> {
    const day = dateOf(now), who = { browser: `${what} b ${browser}`, line: `${what} l ${line}`, all: `${what} *` }, names = [...(browser ? [who.browser] : []), who.line, who.all], had = new Map(this.sql(`SELECT who, n FROM quota WHERE day = ? AND who IN (${marks(names.length)})`, day, ...names).map((r) => [String(r.who), Number(r.n)]));
    const full = over(what, { browser: had.get(who.browser) ?? 0, line: had.get(who.line) ?? 0, all: had.get(who.all) ?? 0 }); if (full) return full;
    for (const w of names) this.sql('INSERT INTO quota VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1', day, w); return '';
  }
  /** How many designs there are, after `by` more. Counting them all reads them all, so the number is written down. */
  count(by = 0) { const had = this.sql("SELECT v FROM note WHERE k = 'n'")[0], n = Math.max(0, had ? Number(had.v) + by : Number(this.sql('SELECT COUNT(*) AS n FROM shared')[0].n)); this.sql("INSERT INTO note VALUES ('n', ?) ON CONFLICT DO UPDATE SET v = excluded.v", String(n)); return n; }
  remove(id: string) { this.sql('DELETE FROM shared WHERE id = ?', id); this.sql('DELETE FROM sign WHERE id = ?', id); this.count(-1); }
  forget() { this.lists.clear(); this.best = null; }
  /** Once a day: the counts of the days before go, and the number of designs is counted afresh. */
  daily(now: number) { this.sql('DELETE FROM quota WHERE day < ?', dateOf(now)); this.sql("DELETE FROM note WHERE k = 'n'"); this.count(); this.forget(); }

  /** One page of cards. `from`: how many cards are before it. A page is kept for half a minute while the server is awake. */
  list(sort: Sort, from: number, now: number): Listing {
    const at = Number.isFinite(from) ? Math.min((PAGES - 1) * PAGE, Math.max(0, Math.floor(from / PAGE) * PAGE)) : 0, k = `${sort} ${at}`, had = this.lists.get(k), week = weekOf(dateOf(now)); if (had && now - had.at < 30_000 && had.l.week === week) return had.l;
    let rows: Row[];
    if (sort === 'week') { // those of this week are few: they are put in order here, by the rule that the tests know
      const ids = ranked(this.sql('SELECT id, likes, at FROM shared INDEXED BY shared_new WHERE at >= ? AND hidden = 0', weekStart(now)).map(placed), 'week', now).slice(at, at + PAGE + 1).map((r) => r.id), by = new Map<string, Row>((ids.length ? this.sql(`SELECT ${COLS} ${FROM} WHERE s.id IN (${marks(ids.length)})`, ...ids) : []).map((r) => [String(r.id), r])); rows = ids.flatMap((id): Row[] => { const r = by.get(id); return r ? [r] : []; });
    } else if (sort === 'fly') rows = this.sql(`SELECT ${COLS} ${BY('shared_for')} WHERE s.purpose >= 'f-' AND s.purpose < 'f.' AND s.hidden = 0 ORDER BY s.purpose DESC, s.at DESC, s.id DESC LIMIT ? OFFSET ?`, PAGE + 1, at); // those that answer a fly-off: the last week first, as the index has them. None of them is of a week that still runs
    else rows = this.sql(`SELECT ${COLS} ${BY(sort === 'liked' ? 'shared_liked' : 'shared_new')} WHERE s.hidden = 0 ORDER BY ${sort === 'liked' ? 's.likes DESC, s.at DESC, s.id DESC' : 's.at DESC, s.id DESC'} LIMIT ? OFFSET ?`, PAGE + 1, at);
    const l: Listing = { week, best: this.bestNow(now), rows: rows.slice(0, PAGE).map(cardOf), more: rows.length > PAGE && at < (PAGES - 1) * PAGE }; if (this.lists.size > 60) this.lists.clear(); this.lists.set(k, { at: now, l }); return l;
  }
  /** The design of the week that is over. A like of today can still change it, so it is looked up again every five minutes. */
  bestNow(now: number): Card | null {
    const to = weekStart(now), week = dateOf(to); if (this.best && this.best.week === week && now - this.best.at < 3e5) return this.best.card;
    const top = bestOf(this.sql('SELECT id, likes, at FROM shared INDEXED BY shared_new WHERE at >= ? AND at < ? AND likes > 0 AND hidden = 0', to - 7 * DAY, to).map(placed), now), r = top && this.sql(`SELECT ${COLS} ${FROM} WHERE s.id = ?`, top.id)[0]; this.best = { week, at: now, card: r ? cardOf(r) : null }; return this.best.card;
  }
  /** What this browser has shared, hidden ones too: only their maker is told that they are. `ids`: those that the browser remembers. */
  async mine(q: Row): Promise<{ rows: Card[] }> {
    const key = await keyOf(q.token), ids = [...new Set((Array.isArray(q.ids) ? q.ids : []).filter(isId))].slice(0, 60); if (!ids.length) return { rows: [] };
    return { rows: this.sql(`SELECT ${COLS}, s.hidden ${FROM} WHERE s.id IN (${marks(ids.length)}) AND s.key = ?`, ...ids, key).map((r): Card => ({ ...cardOf(r), ...(r.hidden ? { hidden: true } : {}) })).sort(byNewest) };
  }

  /** A motor with a name, under the name and the logo of a company. Nothing that is sent is believed: the names go through the filter, the logo and the motor through their readers, and the numbers on the card are worked out by whoever looks at it. */
  async share(q: Row, from: string, now: number): Promise<{ id: string }> {
    const key = await keyOf(q.token), name = cleanName(q.name, MOST_NAME), company = cleanName(q.company), { tag: _, ...logo } = readMark(q.mark), letters = logo.art ? '' : logo.text, mark = JSON.stringify(logo.art ? { ...logo, text: 'RM' } : logo); // the line under a name is not shown here, so it is not kept
    if (!folded(name)) throw new No(422, 'The motor needs a name with a letter or a number in it.'); if (!folded(company)) throw new No(422, 'Your company needs a name before it can share a motor.');
    if (mixed(name) || mixed(company)) throw new No(422, 'A word of a name mixes the letters of two alphabets. Please write it in one.'); if (badMark(letters)) throw new No(422, 'The community takes letters and digits in a logo, and nothing else.');
    if (rude(company) || rude(letters)) throw new No(422, 'The community does not take the name of this company. Please choose another one.'); if (rude(name) || rude(`${name} ${company}`) || rude(`${company} ${name}`)) throw new No(422, 'The community does not take this name for a motor. Please choose another one.');
    const raw = rawOf(q.code), d = readDesign(raw); if (!d) throw new No(NEVER, 'This is not a motor that the community can read.'); if (!listed(raw)) throw new No(LATER, 'The community is being updated now. Please try again in a few minutes.'); // a material that is on no list here: the page was published first
    const asked = readPurpose(q.for), mine = asked && !flyWeek(asked) ? asked : purposeFor([], d, now); if (waitsUntil(mine, now)) throw new No(409, FLY_HELD_SAYS); // a motor of the class of the fly-off that runs waits until Monday, whatever the page says it is for, unless it lies on a contract: nobody is given a motor that can still be entered
    const purpose = asked && mayAnswer(asked, d, now) ? asked : null; if (purpose && heldUntil([purpose], now)) throw new No(409, HELD_SAYS); // an answer to a contract of the running week waits, as on the page; a purpose that the motor cannot have is left out, and the motor is shared as a free one
    const table = isKey(q.table) ? await hash(q.table) : '', motor = (await hash(shelfId(d))).slice(0, 24), line = await this.lineOf(from); // every wait is over here: from now on the books are read and written in one go, so two calls at once cannot both find room
    // a company of the weekly table keeps its name: only the browser with its key shares under it. One that the owner took off the table does not come back here
    const firm = this.sql('SELECT key, hidden FROM company WHERE folded = ?', folded(company))[0]; if (firm?.hidden) throw new No(422, 'The community does not take the name of this company. Please choose another one.');
    if (firm && firm.key !== table) throw new No(409, 'A company of the weekly table has this name, and only its own browser shares under it. Please choose another name for yours.');
    const same = this.sql('SELECT name, company, key, hidden FROM shared WHERE motor = ?', motor)[0];
    if (same) throw new No(409, same.key === key ? `You have shared this motor already, as ${same.name}.` : same.hidden ? 'This motor is in the community already.' : `This motor is in the community already, as ${same.name} by ${same.company}.`);
    const full = this.spend('share', now, line, key.slice(0, 16)); if (full) throw new No(429, FULL[full]);
    const after = isId(q.after) && this.sql('SELECT 1 FROM shared WHERE id = ?', q.after).length ? q.after : null, id = newId(); // the motor that it was built on is named by its id only: its name and its maker are read from the books
    this.sql('INSERT INTO shared (id, key, name, company, mark, code, motor, after, at, purpose) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', id, key, name, company, mark, codeOf(d), motor, after, now, purpose);
    const n = this.count(1); if (n > MOST_KEPT) for (const r of this.sql('SELECT id FROM shared INDEXED BY shared_liked WHERE id <> ? ORDER BY likes ASC, at ASC, id ASC LIMIT ?', id, n - MOST_KEPT)) this.remove(String(r.id)); // dropped() of the rules, through the index
    this.forget(); return { id };
  }
  /** A like, or one taken back. One for each browser and design, and none for one's own. */
  async like(q: Row, from: string, now: number): Promise<{ likes: number }> {
    const key = await keyOf(q.token), id = idIn(q.id), line = await this.lineOf(from), s = this.sql('SELECT key, likes, hidden FROM shared WHERE id = ?', id)[0]; if (!s || s.hidden) throw new No(404, GONE); if (s.key === key) throw new No(NEVER, 'A like for your own design does not count.');
    const has = this.sql("SELECT 1 FROM sign WHERE id = ? AND what = 'l' AND key = ?", id, key).length > 0; let likes = Number(s.likes);
    if (q.on !== false && !has) {
      const full = this.spend('like', now, line); if (full) throw new No(429, full === 'all' ? 'The community has taken as many likes as it can today. Please try again tomorrow.' : 'That is a lot of likes from your network today. Tomorrow there is room again.');
      this.sql("INSERT INTO sign VALUES (?, 'l', ?, '')", id, key); this.sql('UPDATE shared SET likes = likes + 1 WHERE id = ?', id); likes++;
    } else if (q.on === false && has) { this.sql("DELETE FROM sign WHERE id = ? AND what = 'l' AND key = ?", id, key); this.sql('UPDATE shared SET likes = MAX(0, likes - 1) WHERE id = ?', id); likes = Math.max(0, likes - 1); }
    return { likes };
  }
  /** Somebody opened a copy to build on. It counts once for each browser, and not for the maker. Over the limit of a day the copy still opens: only the count stays. */
  async copy(q: Row, from: string, now: number): Promise<{ built: number }> {
    const key = await keyOf(q.token), id = idIn(q.id), line = await this.lineOf(from), s = this.sql('SELECT key, built, hidden FROM shared WHERE id = ?', id)[0]; if (!s || s.hidden) throw new No(404, GONE); let built = Number(s.built);
    if (s.key !== key && !this.sql("SELECT 1 FROM sign WHERE id = ? AND what = 'c' AND key = ?", id, key).length && !this.spend('copy', now, line)) { this.sql("INSERT INTO sign VALUES (?, 'c', ?, '')", id, key); this.sql('UPDATE shared SET built = built + 1 WHERE id = ?', id); built++; }
    return { built };
  }
  /** A report. The answer is always the same, so that nobody learns what it did: whether the design was there, whether it counted, whether it is hidden now. */
  async report(q: Row, from: string, now: number): Promise<Record<string, never>> {
    const key = await keyOf(q.token), id = idIn(q.id), line = await this.lineOf(from), s = this.sql('SELECT key, hidden, cleared FROM shared WHERE id = ?', id)[0];
    if (!s || s.key === key || s.hidden || this.sql("SELECT 1 FROM sign WHERE id = ? AND what = 'r' AND key = ?", id, key).length) return {};
    if (this.spend('report', now, line)) return {};
    this.sql("INSERT INTO sign VALUES (?, 'r', ?, ?)", id, key, line); this.sql('UPDATE shared SET reports = reports + 1 WHERE id = ?', id);
    if (!s.cleared && hiddenBy(this.sql("SELECT key, line FROM sign WHERE id = ? AND what = 'r'", id).map((r) => ({ key: String(r.key), line: String(r.line) })))) { this.sql('UPDATE shared SET hidden = 1 WHERE id = ?', id); this.forget(); }
    return {};
  }
  /** The maker takes a design back. Its likes go with it, and copies of it no longer name it. */
  async withdraw(q: Row): Promise<Record<string, never>> { const key = await keyOf(q.token), id = idIn(q.id); if (this.sql('SELECT 1 FROM shared WHERE id = ? AND key = ?', id, key).length) { this.remove(id); this.forget(); } return {}; }

  /** For the owner of the site. Without an id: what was reported or is hidden. With one: hide it, or with `hidden` false show it again for good, whatever is reported after that. `maker`: the same for everything that its browser has shared. */
  tend(q: Row) {
    if (!isId(q.id)) return { rows: this.sql('SELECT id, name, company, reports, hidden, cleared FROM shared WHERE hidden <> 0 OR reports > 0 ORDER BY at DESC LIMIT 200') };
    const s = this.sql('SELECT key FROM shared WHERE id = ?', q.id)[0]; if (!s) throw new No(404, 'No design has this id.'); const hide = q.hidden !== false;
    this.sql(`UPDATE shared SET hidden = ?, cleared = ? WHERE ${q.maker === true ? 'key' : 'id'} = ?`, hide ? 2 : 0, hide ? 0 : 1, q.maker === true ? String(s.key) : q.id); this.forget();
    return { rows: this.sql(`SELECT id, name, company, reports, hidden, cleared FROM shared WHERE ${q.maker === true ? 'key' : 'id'} = ?`, q.maker === true ? String(s.key) : q.id) };
  }
}
