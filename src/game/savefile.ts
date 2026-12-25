// Hands a text to the browser as a file to keep. src/lib/game/files.ts writes the text and the name.
import { h } from './dom.ts';

export function saveFile(name: string, text: string) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000); // some browsers fetch it a moment later
}
/** The same for a picture that is made already. */
export function saveBlob(name: string, b: Blob) { const a = h('a', { href: URL.createObjectURL(b), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000); }
