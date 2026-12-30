// The company as one file: everything that a player owns in this browser (career, money, machines, campaign, saved designs, achievements, patches) as a copy to keep, to carry
// to another device, and to put back. Pure: the page reads the browser's store into a plain record of texts and hands it over; what comes back from a file goes through the same
// readers that the store goes through at every start, so a file from an older version loads as an old store does, and a file made by hand can break nothing.
// What belongs to the device and not to the company stays out: the picture's quality, the size of the page, the pace, the sound, and what was only kept to start faster.
import { CAREER_KEY, readCareer } from './career.ts';
import { COMPANY_KEY, booksOf, pounds, readCompany, titleOf } from './company.ts';
import { FLYOFF_KEY, prizesOf, readStore } from './flyoff.ts';
import type { Mark } from './mark.ts';
import { WORKSHOP_KEY, cashOf, readWorkshop } from './workshop.ts';

export const FILE_KIND = 'rocket-engineer-simulator company', FILE_VERSION = 1, FILE_END = '.rocket.json';
/** The file is at most this long (bytes of text): a full company is a few hundred thousand. */
export const MOST_FILE = 6_000_000;
/** Of the device, not of the company. `refdb-motor-order` is an order kept for the build of the page that made it. */
export const OF_DEVICE = ['refdb-motor-picture', 'refdb-motor-size', 'refdb-motor-pace', 'refdb-motor-sound', 'refdb-motor-people', 'refdb-motor-order'];
/** Does this entry of the browser's store belong to the company? All of the game's own, and what the player has found (which the achievements count). */
export const ofCompany = (key: string) => (/^refdb-motor-[a-z0-9-]{1,40}$/.test(key) || key === 'refdb-found') && !OF_DEVICE.includes(key);

export interface CompanyFile { kind: string; version: number; saved: string; name: string; entries: Record<string, string> }
/** What a card says of a company before anything is replaced. `mark`: null for a company without a logo yet. */
export interface Summary { name: string; mark: Mark | null; contracts: number; cash: number; designs: number; founded: string }

/** The part of a store that is the company's. */
export const companyIn = (store: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(store).filter(([k, v]) => ofCompany(k) && typeof v === 'string'));
export function summaryOf(entries: Record<string, string>): Summary {
  const co = readCompany(entries[COMPANY_KEY]), career = readCareer(entries[CAREER_KEY]); let prizes = 0, designs = 0;
  try { prizes = prizesOf(readStore(entries[FLYOFF_KEY] ?? null)); } catch { /* no fly-off yet */ } try { const s = JSON.parse(entries['refdb-motor-saved'] ?? '[]'); designs = Array.isArray(s) ? s.length : 0; } catch { /* none */ }
  return { name: titleOf(co), mark: co?.mark ?? null, contracts: career.done.length, cash: cashOf(booksOf(career).result + prizes, readWorkshop(entries[WORKSHOP_KEY])), designs, founded: co?.founded ?? '' };
}
/** "3 contracts delivered · £16,240 in hand · 5 saved designs". */
export const saySummary = (s: Summary) => `${s.contracts === 1 ? '1 contract' : `${s.contracts} contracts`} delivered · ${pounds(s.cash)} in hand · ${s.designs === 1 ? '1 saved design' : `${s.designs} saved designs`}`;

/** The text of the file, of the company in this store, as it is at `when`. */
export function fileOf(store: Record<string, string>, when: Date): string {
  const entries = companyIn(store), f: CompanyFile = { kind: FILE_KIND, version: FILE_VERSION, saved: when.toISOString(), name: summaryOf(entries).name, entries };
  return JSON.stringify(f, null, 1);
}
/** Its name: the company's, in letters that every system takes, and the day. "skerrow-thrust-co-2026-12-30.rocket.json". */
export function fileName(name: string, when: Date): string {
  const s = name.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `${s || 'company'}-${when.toISOString().slice(0, 10)}${FILE_END}`;
}
/** A file as it was read, or the reason in plain words why it is none. Only the company's own entries are taken, each a text; anything else in the file is left where it is. */
export function readFile(text: string): { file: CompanyFile; summary: Summary } | { error: string } {
  if (text.length > MOST_FILE) return { error: 'This file is too large to be a copy of a company.' };
  let v: unknown; try { v = JSON.parse(text); } catch { return { error: 'This file cannot be read: it is not a copy of a company, or it was cut short.' }; }
  const o = v as Partial<CompanyFile> | null; if (!o || typeof o !== 'object' || o.kind !== FILE_KIND || !o.entries || typeof o.entries !== 'object' || Array.isArray(o.entries)) return { error: 'This file is not a copy of a company from this game.' };
  if (typeof o.version !== 'number' || o.version > FILE_VERSION) return { error: 'This copy was made by a newer version of the game. Load the game again to get that version, then load the copy.' };
  const entries = companyIn(o.entries as Record<string, string>), saved = typeof o.saved === 'string' && !Number.isNaN(Date.parse(o.saved)) ? new Date(Date.parse(o.saved)).toISOString() : '';
  if (!Object.keys(entries).length) return { error: 'This copy is empty: it holds no company.' };
  return { file: { kind: FILE_KIND, version: o.version, saved, name: String(o.name ?? '').slice(0, 60), entries }, summary: summaryOf(entries) };
}
/** The store after a file is loaded into it, or after a new company is started (no file): the company's entries go, those of the file come, and the device's own stay. */
export function withCompany(store: Record<string, string>, entries: Record<string, string> = {}): Record<string, string> {
  return { ...Object.fromEntries(Object.entries(store).filter(([k]) => !ofCompany(k))), ...companyIn(entries) };
}
/** After how many deliveries the report reminds the player once to keep a copy: every tenth. */
export const copyDue = (delivered: number) => delivered > 0 && delivered % 10 === 0;
