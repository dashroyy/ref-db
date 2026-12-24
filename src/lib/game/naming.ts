// A name as a person may type it, made fit to show, and the letters that it suggests for a logo. Pure, and used by the service for the weekly table too.
//
//   cleanName(text)      one line of at most 28 characters without anything unseen, or ''
//   cleanLetters(text)   one or two letters in capitals, or ''
//   lettersOf(name)      the letters that a name suggests

export const LONGEST = 28;
/** The characters of a text as a reader counts them: a letter with its accents is one, and so is an emoji of several parts. */
const letters = (s: string): string[] => (typeof Intl !== 'undefined' && 'Segmenter' in Intl ? Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s), (q) => q.segment) : Array.from(s));
/** What nobody can see, or what turns the text around it: control, private and direction characters, blanks that count as letters, and halves of a character. */
const UNSEEN = /[\p{Cc}\p{Co}\p{Cs}\p{Cn}\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\u2800\u3164\ufeff\uffa0\ufff9-\ufffc\u{e0000}-\u{e0fff}]/gu, JOINED = /^[\p{L}\p{M}\p{Extended_Pictographic}\p{Emoji_Modifier}]/u;
/** A name as a person may type it, made fit to show: one line, at most 28 characters, nothing unseen. '' if nothing is left. It is still only text, and never HTML. */
export function cleanName(text: unknown, most = LONGEST): string {
  if (typeof text !== 'string') return ''; let s = text.slice(0, 4000).normalize('NFC').replace(/\s+/gu, ' ').replace(UNSEEN, '').replace(/((?:[\u200c\u200d]*\p{M}){3})(?:[\u200c\u200d]*\p{M})+/gu, '$1'); // no towers of accents
  s = s.replace(/[\u200c\u200d]/g, (m, at: number) => (at && JOINED.test(s.slice(at + 1)) ? m : '')).replace(/ +/g, ' ').trim(); // a joiner stays only where it joins
  let room = 5 * most + 20; s = letters(s).slice(0, most).filter((q) => (room -= q.length) >= 0).join('').replace(/[\u200c\u200d\s]+$/u, ''); // what counts as one character can be made of thousands, joined, so its parts are counted too: five for each, which is an emoji of two
  return /[\p{L}\p{N}\p{S}\p{P}]/u.test(s) ? s : '';
}
/** One or two letters for the logo, in capitals. */
export const cleanLetters = (text: unknown) => (typeof text === 'string' ? cleanName(cleanName(text.replace(/\s/gu, ''), 2).toLocaleUpperCase('en'), 2) : '');
/** Pairs that nobody would choose for a logo. Whoever wants one can still type it. */
const UNLUCKY = /^(SS|KZ|KK|BS|WC|VD|FU|BO|PU)$/;
/** The letters that a name suggests: the first of its first two words, or the first two of its only one. */
export function lettersOf(name: string): string { const words = cleanName(name).split(/[^\p{L}\p{N}\p{M}\u200c\u200d]+/u).filter(Boolean), two = words.length > 1 ? cleanLetters(letters(words[0])[0] + letters(words[1])[0]) : ''; return (two && !UNLUCKY.test(two) ? two : cleanLetters(words[0] ?? '')) || 'RM'; }
