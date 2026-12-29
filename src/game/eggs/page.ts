// Three eggs on the page itself, each a listener that does nothing until its moment. 'cheat': the old cheat code on the keyboard (up, up, down, down, left, right, left, right, B, A), typed
// anywhere but in a box for text. 'cube': the view cube turned eight times within six seconds. 'word': "kaboom" typed into the Find box. None of them changes anything.
const CODE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'], TURNS = 8, WITHIN = 6000, WORD = 'kaboom';

export function startPageEggs(tell: (key: string) => void) {
  let at = 0; addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]')) { at = 0; return; } const k = e.key.toLowerCase(); at = k === CODE[at] ? at + 1 : k === CODE[0] ? (at === 2 ? 2 : 1) : 0; if (at === CODE.length) { at = 0; tell('cheat'); } });
  const times: number[] = []; document.getElementById('cube')?.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) return; times.push(e.timeStamp); while (times.length && e.timeStamp - times[0] > WITHIN) times.shift(); if (times.length >= TURNS) { times.length = 0; tell('cube'); } });
  const find = document.getElementById('find') as HTMLInputElement | null; let said = false; find?.addEventListener('input', () => { const hit = find.value.trim().toLowerCase() === WORD; if (hit && !said) tell('word'); said = hit; });
}
