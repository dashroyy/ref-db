// Hands a text to the browser as a file to keep. src/lib/game/files.ts writes the text and the name of a table, src/lib/game/companyfile.ts those of a company's copy.
import { h } from './dom.ts';

export function saveFile(name: string, text: string, type = 'text/csv') {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 300_000); // an iPhone asks first whether to download it, and fetches it only after the answer
}
/** The same for a picture that is made already. */
export function saveBlob(name: string, b: Blob) { const a = h('a', { href: URL.createObjectURL(b), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 300_000); }
