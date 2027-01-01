// The order on the desk and its first draft, kept for the next visit. An order is made again from its code, which takes from a third of a second to more than one, four times that on a phone, and nothing on the page answers before it is there.
// It is kept only for the build of the page that made it: `BUILD` is the name of the file that this code came in, and it changes with every change of the code. So what is read here is what this page would work out itself.
import { CAMPAIGN_KEY, withCampaign } from '../lib/game/campaign.ts';
import { CAREER_KEY, readCareer } from '../lib/game/career.ts';
import type { Order } from '../lib/game/contract.ts';
import type { Desk } from '../lib/game/desk.ts';
import { DRAWN_KEY, earlier, keepDrawn, onDesks, openCodes } from '../lib/game/drawn.ts';
import { DUELS_KEY, readDuels } from '../lib/game/duel.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { holdAs, keepDraft, startFor, versionNow } from '../lib/game/orders.ts';

const KEY = 'refdb-motor-order';
// @ts-ignore: `env` comes from Vite, whose types not every check loads. In development and in the tests there is no name to go by, and nothing is kept
const BUILD: string = import.meta.env?.PROD ? import.meta.url : '';
interface Kept { build: string; n: number; o: Order; d: MotorDesign }
/** The order of this code as an earlier visit made it, and the number of its draw. Null: it has to be made. */
export function keptOrder(code: string): { o: Order; n: number } | null {
  if (BUILD) try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null; if (s?.build === BUILD && s.o?.code === code && s.d) { keepDraft(s.o, s.d); return { o: s.o, n: s.n }; } } catch { /* it is made again */ }
  return null;
}
let soon = 0;
/** Keep this one, when the page has a moment. */
export function keepOrder(o: Order, n: number) {
  clearTimeout(soon); if (!BUILD || !o.level || o.was) return;
  soon = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify({ build: BUILD, n, o, d: startFor(o) } satisfies Kept)); } catch { /* private window, or no room */ } }, 1500);
}

// ---- every open contract as it was drawn (drawn.ts), so that a later version can let the player finish it ----
const textAt = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } }, careerNow = () => withCampaign(readCareer(textAt(CAREER_KEY)), readCareer(textAt(CAMPAIGN_KEY)));
/** The open contracts from an earlier version. From here on each of them stands in the place of the one of today with its code. Called once, before anything else is read. */
export function heldOrders(): Order[] { let all: Order[] = []; try { all = earlier(textAt(DRAWN_KEY), careerNow()); } catch { /* then every contract is one of today */ } holdAs(all); return all; }
/** No room for the player's own designs: these go first, and do not come back on this visit. */
let noRoom = false; export const dropDrawn = () => { noRoom = true; try { if (localStorage.getItem(DRAWN_KEY) === null) return false; localStorage.removeItem(DRAWN_KEY); return true; } catch { return false; } };
interface Maker { known: Map<string, Order>; beside(): boolean; quiet(code: string, then: () => void): void }
/** They never take the last room of the browser's store: so much has to be free beside them, or they go. */
const ROOM = 60_000, PROBE = 'refdb-game-room', LAB_KEY = 'refdb-motor-lab';
let due = 0, at: { desk: Desk; orders: Maker; more: (o: Order) => number } | null = null, asking = false; const gaveUp = new Set<string>();
function write() {
  clearTimeout(due); due = 0; if (!at || noRoom) return; const { desk, orders, more } = at;
  try {
    const now = localStorage.getItem(DRAWN_KEY), c = careerNow(), { text, missing } = keepDrawn(now, openCodes(onDesks(desk, localStorage.getItem(LAB_KEY)), readDuels(textAt(DUELS_KEY)), c, versionNow), c, (code) => orders.known.get(code), more);
    if (text !== (now ?? '{}')) { localStorage.setItem(DRAWN_KEY, text); localStorage.setItem(PROBE, ' '.repeat(ROOM)); localStorage.removeItem(PROBE); }
    const code = missing.find((q) => !gaveUp.has(q)); if (!code || asking || !orders.beside()) return; asking = true; gaveUp.add(code); orders.quiet(code, () => { asking = false; keepOpen(at!.desk, at!.orders, at!.more); });
  } catch { dropDrawn(); /* private window, or no room: the contracts of today do not need it */ }
}
/** Write the open contracts down, when the page has a moment, or when it is left. What this page has not worked out yet, as on the first visit since they are kept, it asks for one by one, and only where that is done beside the page. */
export function keepOpen(desk: Desk, orders: Maker, more: (o: Order) => number, wait = 800) {
  if (!at) document.addEventListener('visibilitychange', () => { if (document.hidden) write(); }); at = { desk, orders, more }; clearTimeout(due); due = window.setTimeout(write, wait);
}
