// How many people have the game open now. Each page holds a line (a WebSocket) to the service (service/, class Room), and the service counts the lines.
// Nothing goes over it but a dot now and then, which says that the page is still there: no name, no number, nothing of the game. A page that nobody looks at lets go after a minute.
const BEAT = 50_000, REST = 60_000, SOON = 3000, LATE = 600_000, HOLD = 15_000;
/** The count as it is now, with this page in it, or null while it is not known. */
export let online: number | null = null;
export const sayOnline = () => (online === null ? '' : online === 1 ? 'Nobody else has the game open now.' : `${online.toLocaleString('en-GB')} people have the game open now, you included.`);

/** `changed` is called with each new count. Without the address of a service nothing is sent, and there is no count. */
export function watchOnline(service: string, changed: () => void) {
  if (!service || typeof WebSocket === 'undefined') return; const to = `${service.replace(/^http/, 'ws')}/here`, set = (n: number | null) => { if (n === online) return; online = n; changed(); };
  let line: WebSocket | null = null, wait = SOON, answered = true, again = 0, beat = 0, rest = 0, blank = 0;
  const end = () => { clearInterval(beat); clearTimeout(again); const l = line; line = null; if (l) { l.onmessage = l.onclose = null; l.close(); } };
  /** The line is gone: a new version of the service, or no network. The count stays for a moment, so that it does not blink, and each try waits longer than the one before. */
  const lost = () => { end(); clearTimeout(blank); blank = window.setTimeout(() => set(null), HOLD); if (document.hidden) return; again = window.setTimeout(open, wait * (0.5 + Math.random())); wait = Math.min(2 * wait, LATE); };
  const open = () => {
    if (line || document.hidden) return; clearTimeout(again); answered = true; const l = (line = new WebSocket(to));
    l.onmessage = (e) => { if (e.data === '.') { answered = true; return; } const n = Number(e.data); if (Number.isInteger(n) && n > 0) { clearTimeout(blank); wait = SOON; set(n); } };
    l.onclose = lost; beat = window.setInterval(() => { if (l.readyState !== 1) return; if (!answered) { lost(); return; } answered = false; l.send('.'); }, BEAT);
  };
  document.addEventListener('visibilitychange', () => { clearTimeout(rest); if (document.hidden) rest = window.setTimeout(end, REST); else open(); }); addEventListener('pagehide', end); addEventListener('pageshow', open); open();
}
