// “Copy link” of a motor. A motor that still counts this week, on a contract of the weekly table or in the running fly-off, is given away by its link. So the first press says that and copies nothing,
// and the same key then does it: the choice is the player's own. Any other motor is copied at once. When a motor counts is in givesAway of src/lib/game/group.ts.
import { codeOf } from '../lib/game/community.ts';
import { DELIVERED_KEY, readDelivered } from '../lib/game/delivered.ts';
import { FLYOFF_KEY, entryNow, readStore } from '../lib/game/flyoff.ts';
import { givesAway } from '../lib/game/group.ts';
import { sameMotor } from '../lib/game/link.ts';
import type { MotorDesign } from '../lib/game/motor.ts';
import { h } from './dom.ts';

const kept = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
/** The line for this motor, or ''. `codes`: the contracts that the page knows it is for. What the player has delivered and entered is looked up here, so a copy of it in the sandbox is known too. */
export function gives(d: MotorDesign, codes: readonly string[], now = Date.now()): string {
  const e = entryNow(readStore(kept(FLYOFF_KEY)), now); return givesAway([...codes, ...readDelivered(kept(DELIVERED_KEY)).filter((m) => sameMotor(m.d, d)).map((m) => m.code)], !!e && e.code === codeOf(d), now);
}
/** What the key does when it is pressed. `copied`: for a sound. The line stands under the row of the key until the link is copied, or the row is drawn again. */
export async function copyLink(b: HTMLElement, link: string, line: string, copied: () => void = () => {}) {
  const row = b.parentElement!, next = row.nextElementSibling, old = next?.classList.contains('gives') ? next : null; if (line && !old) { row.after(h('p', { className: 'hint warn gives', role: 'status' }, line)); b.textContent = 'Copy it all the same'; return; }
  old?.remove(); try { await navigator.clipboard.writeText(link); b.textContent = 'Copied'; copied(); } catch { prompt('Copy this link', link); } setTimeout(() => (b.textContent = 'Copy link'), 2500);
}
