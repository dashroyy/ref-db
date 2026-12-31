// The choices of the range that every contract showed again: before each first firing the page listed three sample motors and then the weather, and for a contract only the call matters. On a contract both
// are folded behind their headings, which say what is chosen; in the sandbox and in a lesson they stand open as before. What the player opens or shuts by hand stays so for this visit. The weather that was
// chosen is kept by the browser for the next visit: it changes the look and the smoke, and no result.
//
//   makeRangeFold()   enter(contract): the range opens. sample(): a sample motor is asked for, so its list opens. restore(): the weather of the last visit
const KEY = 'refdb-motor-weather', IDS = ['w-hour', 'w-sky', 'w-wind', 'w-wet'] as const;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export function makeRangeFold() {
  const shots = $<HTMLDetailsElement>('shots-fold'), weather = $<HTMLDetailsElement>('weather-fold'), now = $('shots-now'), sky = $('weather-now'); let own = false; // own: the player has opened or shut a fold by hand
  for (const d of [shots, weather]) d.querySelector('summary')!.addEventListener('click', () => { own = true; });
  const tell = () => { const on = shots.querySelector<HTMLInputElement>('input[name=shot]:checked'), name = on?.parentElement?.querySelector('span')?.firstChild?.textContent ?? ''; now.textContent = name; const h = $<HTMLSelectElement>('w-hour'), s = $<HTMLSelectElement>('w-sky'); sky.textContent = `${h.selectedOptions[0]?.textContent ?? ''}, ${(s.selectedOptions[0]?.textContent ?? '').toLowerCase()}`; };
  shots.addEventListener('change', tell); weather.addEventListener('change', tell);
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(IDS.map((id) => [id, $<HTMLInputElement>(id).value])))); } catch { /* a private window: it holds for this visit */ } };
  for (const id of IDS) $(id).addEventListener('change', keep);
  return {
    /** The range opens. `contract`: the motor of a contract stands there, so only the call matters. */
    enter(contract: boolean) { if (!own) shots.open = weather.open = !contract; tell(); },
    sample() { shots.open = true; tell(); },
    /** The weather of the last visit, set as the player would set it, so that the page follows. A value that the page does not have is left out. */
    restore() {
      let v: Record<string, unknown> | null = null; try { v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* not ours */ } if (!v || typeof v !== 'object') return tell();
      for (const id of IDS) { const e = $<HTMLInputElement | HTMLSelectElement>(id), to = v[id]; if (typeof to !== 'string' || e.disabled || e.value === to) continue; if (e instanceof HTMLSelectElement ? ![...e.options].some((o) => o.value === to) : !Number.isFinite(+to) || +to < +e.min || +to > +e.max) continue; e.value = to; for (const n of ['input', 'change']) e.dispatchEvent(new Event(n, { bubbles: true })); }
      tell();
    },
  };
}
