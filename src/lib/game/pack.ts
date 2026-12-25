// A short text made as short as it goes, in letters and digits only: for a link that has to live in a chat. Pure, and at once: no stream and no promise.
//
//   pack(text, primer)     the text, packed
//   unpack(packed, primer) the text again, or null
//
// How it works: each bit of the text is guessed from the letters before it, and only what the guess got wrong costs room (arithmetic coding). The guesses are counts of what followed the same letters before. Both
// sides first read the same primer, a few texts of the kind that will come, so they know its words from the start. Every step is one of whole numbers, so all browsers guess alike.
// Letters and digits only, because a chat program may end a link at a sign, make two dashes one, or take a _ for the start of slanted type.
// A packed text holds as long as its primer and this file do not change. Whoever changes one of them gives the links that come from it another first letter (duel.ts).

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', DEEP = 5, TOP = 2 ** 32 - 1, MOST = 24000; // MOST: bytes of a text, or a broken link could keep the page busy
/** How much the counts of the last 0, 1 … 5 letters weigh. A longer match says more. */
const WEIGHT = [1, 5, 14, 38, 100, 260];

/** What the next bit will be, from everything that has been read. `ones()`: the chance of a 1 in 65,536. `learn(bit)`: what it was. */
function reader() {
  const seen = new Map<number, [number, number]>(); let last = 0, part = 1, now: [number, number][] = [];
  const look = () => { now = WEIGHT.map((_, k) => { const key = ((last % 256 ** k) * 512 + part) * 8 + k; let c = seen.get(key); if (!c) seen.set(key, (c = [0, 0])); return c; }); }; look();
  return {
    ones() { let a = 0, b = 0; now.forEach((c, k) => { const w = WEIGHT[k] * (c[0] && c[1] ? 1 : 3); a += w * c[0]; b += w * c[1]; }); return Math.min(65500, Math.max(36, Math.floor((65536 * (5 * b + 2)) / (5 * (a + b) + 4)))); }, // what was always so before is worth three times as much
    /** The byte that is full now, or −1. */
    learn(bit: 0 | 1): number { for (const c of now) { if (c[bit] < 250) c[bit]++; const other = c[1 - bit]; if (other > 2) c[1 - bit] = (other >> 1) + 1; } part = 2 * part + bit; let full = -1; if (part > 255) { full = part - 256; last = (last % 256 ** (DEEP - 1)) * 256 + full; part = 1; } look(); return full; },
  };
}
const bitsOf = (byte: number) => Array.from({ length: 8 }, (_, i) => ((byte >> (7 - i)) & 1) as 0 | 1), bytesOf = (text: string) => [...new TextEncoder().encode(text), 0]; // a 0 is the end
const taught = (primer: string) => { const r = reader(); for (const byte of bytesOf(primer).slice(0, -1)) for (const bit of bitsOf(byte)) r.learn(bit); return r; };
const middle = (lo: number, hi: number, ones: number) => lo + Math.floor((hi - lo) / 65536) * ones + Math.floor((((hi - lo) % 65536) * ones) / 65536);

/** Packs a text without a 0 in it. In a primer a 0 ends each text, so that the end is no surprise. */
export function pack(text: string, primer = ''): string {
  const r = taught(primer), out = [1]; let lo = 0, hi = TOP; // the 1 in front keeps the zeros behind it
  for (const byte of bytesOf(text.replace(/\0/g, ''))) for (const bit of bitsOf(byte)) { const m = middle(lo, hi, r.ones()); if (bit) hi = m; else lo = m + 1; r.learn(bit); while (Math.floor(lo / 2 ** 24) === Math.floor(hi / 2 ** 24)) { out.push(Math.floor(lo / 2 ** 24)); lo = (lo % 2 ** 24) * 256; hi = (hi % 2 ** 24) * 256 + 255; } }
  for (let i = 1, step = 2 ** 24; i <= 4; i++, step /= 256) { const v = Math.ceil(lo / step) * step; if (v <= hi) { for (let k = 0, rest = v; k < i; k++) { out.push(Math.floor(rest / 2 ** 24)); rest = (rest % 2 ** 24) * 256; } break; } } // the fewest bytes that still say where it ends
  let n = 0n, s = ''; for (const b of out) n = n * 256n + BigInt(b); for (; n > 0n; n /= 62n) s = DIGITS[Number(n % 62n)] + s; return s;
}
/** The text again. Null if it holds other signs, or never ends. A text that was changed gives another one, so whoever needs to know has to add a sum. */
export function unpack(packed: string, primer = ''): string | null {
  if (!/^[0-9A-Za-z]+$/.test(packed) || packed.length > 2 * MOST) return null; let n = 0n; for (const c of packed) n = n * 62n + BigInt(DIGITS.indexOf(c)); const from: number[] = []; for (; n > 0n; n /= 256n) from.unshift(Number(n % 256n)); if (from.shift() !== 1) return null;
  const r = taught(primer), bytes: number[] = []; let lo = 0, hi = TOP, at = 0, v = 0; const next = () => from[at++] ?? 0; for (let i = 0; i < 4; i++) v = v * 256 + next();
  while (bytes.length < MOST) { const m = middle(lo, hi, r.ones()), bit = v <= m ? 1 : 0; if (bit) hi = m; else lo = m + 1; const full = r.learn(bit); while (Math.floor(lo / 2 ** 24) === Math.floor(hi / 2 ** 24)) { lo = (lo % 2 ** 24) * 256; hi = (hi % 2 ** 24) * 256 + 255; v = (v % 2 ** 24) * 256 + next(); }
    if (full === 0) { try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes)); } catch { return null; } } if (full > 0) bytes.push(full); if (at > from.length + 400) return null; /* far behind its end */ }
  return null;
}
