// The player's workshop on the page: what stands there, kept in this browser, and for whom it works. The page of the contract board with its floor plan is in shopfloor.ts.
//
//   shop()            the one workshop of the page. The rest are its members:
//   all, owned        what was bought and sold; the keys of the machines that stand there
//   floorFor(what)    the machines that make a motor: for the code of an order, or for 'sandbox'. Undefined is the standard shop
//   choice(what)      for the Make tab: which shop makes this motor, and in the sandbox the switch between the two. Nothing for a player without a machine
//   change(f)         a purchase, a sale or the switch of the sandbox. The store is read again first, because another tab may have bought something too
//   on(f)             f is called after each change, also after one in another tab
import type { Floor } from '../lib/game/floor.ts';
import { WORKSHOP_KEY, floorOf, newWorkshop, ownedOf, readWorkshop, sameShop, working, type Workshop } from '../lib/game/workshop.ts';
import { missionOf } from '../lib/game/missions.ts';
import { h } from './dom.ts';

let one: ReturnType<typeof makeShop> | null = null; export const shop = () => (one ??= makeShop());
function makeShop() {
  let w = newWorkshop(), text: string | null = null, kept = true, floor: Floor | undefined; const told: (() => void)[] = [], tell = () => { for (const f of told) f(); };
  const take = (v: Workshop) => { w = v; const f = floorOf(ownedOf(v)); if (f?.key !== floor?.key) floor = f; }; // the same machines are the same floor
  const read = () => { if (kept) try { const s = localStorage.getItem(WORKSHOP_KEY); if (s !== text) { text = s; take(readWorkshop(s)); } } catch { kept = false; /* private window: the workshop lives as long as the page */ } return w; };
  if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if (e.key === WORKSHOP_KEY || e.key === null) { read(); tell(); } });
  return {
    get all() { return read(); }, get owned() { return ownedOf(read()); }, get kept() { return kept; }, on(f: () => void) { told.push(f); },
    /** The campaign and the lessons are made in the standard shop: there the motor of the player stands beside that of the chief engineer. In the sandbox the player decides. */
    floorFor(what: string): Floor | undefined { const v = read(); if (sameShop(what)) return undefined; /* level 4: equal equipment */ return what === 'sandbox' ? (v.trial ? floor : undefined) : missionOf(what) ? undefined : floor; },
    choice(what: string): Node[] {
      const all = working(ownedOf(read())), n = all.length === 1 ? 'one machine' : `${all.length} machines`; if (!all.length || !what) return []; const names = all.map((m) => m.name).join(', ');
      return what === 'sandbox' ? [h('label', { className: 'check shop-in', 'data-k': 'shop', title: names }, h('input', { type: 'checkbox', id: 'm-shop', checked: read().trial, onchange: (e: Event) => { const trial = (e.currentTarget as HTMLInputElement).checked; this.change((v) => ({ ...v, trial })); } }), `With your workshop, ${n}`)]
        : [h('p', { className: 'hint', 'data-k': 'shop', title: names }, sameShop(what) ? 'Level 4 is made in the standard shop, like the motor of the rival. Your own machines work at the other levels.' : missionOf(what) ? 'The campaign is made in the standard shop, like the motor of the chief engineer. Your own machines work in the other contracts.' : `Made in your workshop, with ${n}.`)];
    },
    change(f: (now: Workshop) => Workshop): boolean {
      const was = read(), v = f(was); if (v === was) return false; const s = JSON.stringify(v); take(v); try { localStorage.setItem(WORKSHOP_KEY, s); text = s; kept = true; } catch { kept = false; } tell(); return true;
    },
  };
}
