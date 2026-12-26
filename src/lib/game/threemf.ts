// Writes a 3MF file: solids in millimetres, each with a name and a colour of its own, for a 3D printer or a viewer. A 3MF file is a zip archive with three small texts in it, and the
// model is one of them, in XML (the 3MF Core Specification, 1.3). Nothing here knows what a motor is. No DOM and no three.js.

/** One solid. `v`: x, y, z of its corners, mm. `t`: three corners to a triangle, anticlockwise from outside. `at`: where each copy of it stands: a turn, by its three rows, and a shift. */
export interface Solid { name: string; color: string; v: number[]; t: number[]; at: Placed[] }
export type Placed = { turn?: readonly number[]; shift: readonly [number, number, number] };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!).replace(/[\u0000-\u001f]/g, ' '), num = (v: number) => String(+v.toFixed(4));
/** The model as XML. `about`: names and texts that a viewer shows, such as Title and Description. */
export function modelXml(solids: Solid[], about: Record<string, string> = {}): string {
  const colors = [...new Map(solids.map((s) => [`${s.color} ${s.name}`, s])).values()], out: string[] = ['<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-GB" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n'];
  for (const [k, v] of Object.entries(about)) out.push(`<metadata name="${esc(k)}">${esc(v)}</metadata>\n`);
  out.push('<resources>\n<basematerials id="1">', ...colors.map((s) => `<base name="${esc(s.name)}" displaycolor="${s.color.toUpperCase()}"/>`), '</basematerials>\n');
  solids.forEach((s, i) => {
    out.push(`<object id="${i + 2}" type="model" name="${esc(s.name)}" pid="1" pindex="${colors.findIndex((c) => c.color === s.color && c.name === s.name)}"><mesh><vertices>\n`);
    for (let j = 0; j < s.v.length; j += 3) out.push(`<vertex x="${num(s.v[j])}" y="${num(s.v[j + 1])}" z="${num(s.v[j + 2])}"/>`);
    out.push('\n</vertices><triangles>\n'); for (let j = 0; j < s.t.length; j += 3) out.push(`<triangle v1="${s.t[j]}" v2="${s.t[j + 1]}" v3="${s.t[j + 2]}"/>`); out.push('\n</triangles></mesh></object>\n');
  });
  // the format multiplies a point, as a row, from the left: so the rows of the file are the columns of the turn
  out.push('</resources>\n<build>\n', ...solids.flatMap((s, i) => s.at.map(({ turn: m, shift }) => `<item objectid="${i + 2}" transform="${[...(m ? [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]] : [1, 0, 0, 0, 1, 0, 0, 0, 1]), ...shift].map(num).join(' ')}"/>\n`)), '</build>\n</model>\n'); return out.join('');
}

const TYPES = '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
const RELS = '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>';

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
/** Pressed as a zip archive wants it, or null in a browser that cannot. */
async function deflate(b: Uint8Array): Promise<Uint8Array | null> { try { return new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch { return null; } }
/** A zip archive of a few files, texts or bytes. */
export async function zip(files: [name: string, body: string | Uint8Array][]): Promise<Uint8Array> {
  const parts: Uint8Array[] = [], list: Uint8Array[] = [], text = new TextEncoder(); let at = 0;
  for (const [name, body] of files) {
    const n = text.encode(name), raw = typeof body === 'string' ? text.encode(body) : body, small = await deflate(raw), data = small ?? raw, head = new DataView(new ArrayBuffer(30)), entry = new DataView(new ArrayBuffer(46));
    const same = (v: DataView, o: number) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 4, small ? 8 : 0, true); v.setUint16(o + 6, 0, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, crc32(raw), true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, raw.length, true); v.setUint16(o + 22, n.length, true); }; // no time in it: the same motor gives the same file
    head.setUint32(0, 0x04034b50, true); same(head, 4); entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true); same(entry, 6); entry.setUint32(42, at, true);
    const h = new Uint8Array(head.buffer); parts.push(h, n, data); list.push(new Uint8Array(entry.buffer), n); at += h.length + n.length + data.length;
  }
  const size = list.reduce((s, b) => s + b.length, 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  const out = new Uint8Array(at + size + 22); let o = 0; for (const b of [...parts, ...list, new Uint8Array(end.buffer)]) { out.set(b, o); o += b.length; } return out;
}
export const threeMf = (solids: Solid[], about?: Record<string, string>) => zip([['[Content_Types].xml', TYPES], ['_rels/.rels', RELS], ['3D/3dmodel.model', modelXml(solids, about)]]);
