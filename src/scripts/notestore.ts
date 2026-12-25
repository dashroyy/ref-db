// The design note in the storage of this browser. Two pages can be open at the same time, so each change starts from what is stored.
import { clean, type Note } from '../lib/designnote';

const KEY = 'refdb-note';
export const load = (): Note => { try { return clean(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return clean(null); } };
/** Writes the note. False: there is no storage, or no room in it. */
export const save = (n: Note): boolean => { try { localStorage.setItem(KEY, JSON.stringify(n)); return true; } catch { return false; } };
export const edit = (change: (n: Note) => Note): boolean => save(change(load()));
/** Another page of the site has changed the note. */
export const onOther = (f: () => void) => addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) f(); });
export const notePage = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}start/design-note/`;
