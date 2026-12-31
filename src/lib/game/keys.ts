// The keys of the game for a player at a keyboard: the list that the card of keys shows ("?"), and the rule that says what a plain key does where. Pure.
// A letter never acts while a text or a number is being typed, never with Ctrl, Alt or the command key, and never on a drawing board, which has keys of its own.

export type KeyAct = 'contracts' | 'learn' | 'guide' | 'keys' | 'history' | 'tab-before' | 'tab-after';
/** Where the key was pressed. `typing`: in a box for text or numbers. `window`: a window is open over the page. `board`: that window is a drawing board. */
export interface KeyAt { typing: boolean; mods: boolean; window: boolean; board: boolean }
const PLAIN: Record<string, KeyAct> = { c: 'contracts', l: 'learn', g: 'guide', h: 'history' };
/** What a key does there, or null: then it is left to whoever else wants it. */
export function keyAct(key: string, at: KeyAt): KeyAct | null {
  if (at.typing || at.mods || at.board) return null;
  if (key === '[' || key === ']') return at.window ? (key === '[' ? 'tab-before' : 'tab-after') : null;
  if (at.window) return null; // Esc closes it first: a letter must not open a second window over the first
  return key === '?' ? 'keys' : (PLAIN[key.toLowerCase()] ?? null);
}
/** Every key, for the card. `touch`: false for those that need a keyboard's pointer or picture. */
export const KEYS: { group: string; rows: [keys: string, does: string][] }[] = [
  { group: 'Go to', rows: [['1, 2, 3', 'Design, Make, Fire'], ['C', 'Contracts'], ['L', 'Learn'], ['G', 'Guide'], ['[ and ]', 'In a window: the tab before, the tab after'], ['Esc', 'Close a window or a list'], ['?', 'This card']] },
  { group: 'Design and Make', rows: [['Ctrl + Enter', 'The blue key: check, go on'], ['Ctrl + Z', 'Undo a change'], ['Ctrl + Shift + Z', 'Do it again'], ['H', 'History of checks of this contract'], ['Ctrl + S', 'Save the design on your shelf'], ['/', 'Find a choice or a size'], ['↑ and ↓', 'In a size: a step more or less. Shift: ten']] },
  { group: 'The picture', rows: [['Arrows', 'Turn the picture that you clicked'], ['+ and −', 'Zoom it'], ['0', 'Go back to its first view']] },
  { group: 'The range', rows: [['Space', 'Fire. Again: skip the count']] },
];
/** The next tab of a row of tabs, round the ends. */
export const tabStep = (n: number, at: number, by: 1 | -1) => (n ? (Math.max(0, at) + by + n) % n : -1);
