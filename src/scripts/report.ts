// The box behind "Report an error". It shows the whole text of the report, the reader changes it, and a link opens it as a new issue on
// GitHub. Loaded at the first click. The rules for the text are in src/lib/report.ts.
import { bodyOf, issueUrl, titleOf, type Report } from '../lib/report';

const CSS = `
.rep { width: min(40rem, calc(100vw - 2rem)); max-height: calc(100dvh - 2rem); margin: auto; padding: 0; overflow: auto; color: var(--sl-color-gray-2); background: var(--hud-solid); border: 1px solid var(--hud-edge-strong); border-radius: var(--r3); font: 400 0.95rem/1.55 var(--sl-font); }
.rep::backdrop { background: rgb(0 0 0 / 0.55); }
.rep form { display: grid; gap: 0.9rem; padding: 1.25rem; }
.rep :is(h2, p) { margin: 0; }
.rep h2 { font-size: 1.15rem; font-weight: 600; line-height: 1.3; color: var(--sl-color-white); }
.rep label { display: grid; gap: 0.3rem; font-size: 0.85rem; }
.rep :is(input, textarea) { width: 100%; padding: 0.55rem 0.7rem; font: 400 0.95rem/1.5 var(--sl-font); color: var(--sl-color-white); background: var(--hud-raise); border: 1px solid var(--hud-edge-strong); border-radius: var(--r1); }
.rep textarea { height: min(20rem, 45dvh); resize: vertical; }
.rep :is(input, textarea, a, button):focus-visible { outline: 2px solid var(--rd-blue); outline-offset: 1px; }
.rep-go { display: flex; flex-wrap: wrap; gap: 0.6rem; }
.rep-go > * { display: inline-flex; align-items: center; min-height: 2.5rem; padding: 0 1rem; font: 500 0.9rem/1 var(--sl-font); color: var(--sl-color-white); background: none; border: 1px solid var(--hud-edge-strong); border-radius: var(--r1); text-decoration: none; cursor: pointer; }
.rep-go > :hover { background: var(--hud-raise2); }
.rep-go > a { color: var(--sl-color-black); background: var(--sl-color-white); border-color: var(--sl-color-white); font-weight: 600; }
.rep-go > a:hover { background: color-mix(in srgb, var(--sl-color-white) 86%, var(--sl-color-black)); }
.rep-go > [data-shut] { margin-left: auto; }
.rep [data-told]:empty { display: none; }
@media (max-width: 50rem) { .rep-go > * { min-height: 2.75rem; } .rep :is(input, textarea) { font-size: 1rem; } }`;

let box: HTMLDialogElement | undefined;
const build = () => {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const d = document.createElement('dialog'); d.className = 'rep not-content'; d.setAttribute('aria-labelledby', 'rep-h');
  d.innerHTML = `<form method="dialog"><h2 id="rep-h">Report an error</h2>
    <p>Nothing has been sent. The button opens this text as a new issue on GitHub, where you can read it again before you submit it. You need a GitHub account. An issue is public: take out what is not for others.</p>
    <label>Title<input type="text" maxlength="160" autocomplete="off" data-title /></label>
    <label>Text<textarea data-text spellcheck="true"></textarea></label>
    <p role="status" data-told></p>
    <div class="rep-go"><a target="_blank" rel="noopener noreferrer" data-open-issue>Open on GitHub</a><button type="button" data-copy-text>Copy the text</button><button type="button" data-shut>Close</button></div></form>`;
  document.body.append(d);
  const $ = <T extends HTMLElement>(k: string) => d.querySelector<T>(`[data-${k}]`)!, title = $<HTMLInputElement>('title'), text = $<HTMLTextAreaElement>('text'), go = $<HTMLAnchorElement>('open-issue'), told = $('told');
  const aim = () => { const to = issueUrl(title.value.trim() || 'Error', text.value); go.href = to.url; told.textContent = to.whole ? '' : 'The text is too long for a link. Copy it first, then paste it on GitHub.'; };
  d.addEventListener('input', aim); d.addEventListener('rep-new', aim);
  d.querySelector('form')!.addEventListener('submit', (e) => e.preventDefault()); // Enter in the title does not close the box
  $('copy-text').addEventListener('click', async () => { try { await navigator.clipboard.writeText(`${title.value}\n\n${text.value}`); told.textContent = 'Copied.'; } catch { text.focus(); text.select(); told.textContent = 'The browser did not permit the copy. The text is selected: copy it with the keyboard.'; } });
  $('shut').addEventListener('click', () => d.close());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // the dark area round the box
  return d;
};

export function openReport(r: Report) {
  box ??= build();
  const text = box.querySelector<HTMLTextAreaElement>('[data-text]')!;
  box.querySelector<HTMLInputElement>('[data-title]')!.value = titleOf(r); text.value = bodyOf(r); // values, never markup
  box.dispatchEvent(new Event('rep-new'));
  if (!box.open) box.showModal();
  const at = text.value.indexOf('\n') + 1; text.focus(); text.setSelectionRange(at, at); text.scrollTop = 0; // the line below the first question
}
