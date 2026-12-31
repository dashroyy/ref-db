# Graphite in the game: what was applied, and how to keep it

The owner chose direction A (see `DIRECTIONS.md`). It now stands in the game's own stylesheet, `src/pages/game/index.astro`: the tokens at its head, the rules of keys and fields under them, the motion in one block at its end. The comment at the head of the sheet is the system's short text; this file is the record.

## The measure, before and after

| What | Before | After |
|---|---|---|
| Greys named by hand in a rule | 135 (437 places) | 0: every grey is one of 21 steps, `--g0` to `--g20`; paper has 9, `--w0` to `--w8` |
| Other colours named by hand | 89 | 52, all of them drawings (the fly-off's picture, material keys, the drawing board, batch cells) or a part's own data colours |
| Sizes of text | 46 `font-size` values and 59 `font:` lines, 26 sizes by hand | 9 steps: `--label` 11, `--small` 12, `--text` 13.5, `--big` 16.5, `--lead` 20, `--read` 24, `--show` 32, `--huge` 44, `--giant` 64. Left by hand: text inside drawings (their own units), two fluid sizes of the film and the LOST banner, the countdown |
| Corners | 0, 1, 2, 3 px, 50% | 0, `--rad` (2 px), `--rad-win` (3 px), 50% for dots |
| Drop shadows | 9 depths | 2: `--lift-1` (a menu, a note), `--lift-2` (a window) |
| Focus | one ring, 7 offsets | one ring, 2 px outside a thing or 2 px inside a row |
| "Cannot act" | 4 opacities | 1 (`--off`) |
| Durations | 11 by hand | 6 tokens; 3 loops keep a period of their own (the waiting shimmer, a cell's flame, the pointing ring) |
| Things that ease | 4 transitions | every key, tab, row, field, link; windows, row sheets, menus, option lists, notes; the result |
| Text below WCAG AA (22 screens, 1,827 texts) | 1 | 0 |

**Pressable things.** The audit counted 36 looks. They are now eleven named kinds, each with one look per state: the four keys (secondary, primary `.main`, quiet `.quiet`, danger `.danger`) and the key that fires; and a tool of the ribbon, a tab, a step of the strip, a row, the head of a section, a link, a sign that opens a picture, a field, a face of the view cube. A count by drawn signature still gives 36, because it counts every state and size of tabs, rows and links; what changed is that none of them is a one-off.

**Solid blue** is on `.main` and nowhere else: a tool that is on is lit and underlined, the key that plays the plan lights up in slate, a − or + that is held is dark, a tick is the accent.

## Contrast, measured

`tools/contrast.js` runs in the page and measures every visible text against the ground it stands on, and the rim and face of every field and key (WCAG 2 relative luminance); `tools/contrast.py` sums it up.

| What | Before | After |
|---|---|---|
| Lowest text | 4.02 (the number of a lost motor in the batch) | 4.83 |
| The blue key against a panel, and its words on it | 2.86 and 5.17 | 3.06 and 4.84 (`--sel` #2f6fb5 → #3274ba) |
| The red key against a panel, and its words | 2.89 and 5.11 | 3.06 and 4.84 (`--fire` #c93a1f → #cf3d21) |
| Rim of a field on a panel | 3.38 | 3.67 |
| Rim of a key on paper | 2.44 | 3.95 |
| Focus ring on a panel | 7.2 | 7.4 |
| Rim of a grey key on a dark panel | 3.38 | **1.32** |

The last line is the one thing that went down, and on purpose: the owner chose the key cap with a dark rim, and a dark rim on a dark panel cannot reach 3 to 1. The key is known by its words (9 to 1), its face and its sheen; WCAG 1.4.11 does not ask for a boundary on a key that has a label. If the rim is wanted at 3 to 1 after all, it is one token: `--edge: var(--g12)` gives 3.7 to 1 on every grey key at once.

## On a phone

Keys take the phone's own heights (44 px for anything that can be set or pressed). Measured on five screens at 390 × 844: of 234 keys, 22 were smaller than a thumb before and 20 are now. What is left is by design or not this job's: the seven thin segments of the strip's progress bar, the faces of the view cube, two lists at 43 px, the strip's close key (36 px wide) and one link inside a sentence. A rule written for the phone keeps the size it had on the phone: the tool maps it by the phone's steps.

## Not done here

- The next step is still drawn in more than one way (the blue key, the ring, "Next" in the strip): that is the work of another builder at this time, so only its colours and timing were brought onto the tokens.
- A note that leaves goes at once; only arriving is animated.
- Spacing has its five steps named in the head of the sheet, but paddings and gaps stay written as lengths.

## How to keep it

- A new rule uses tokens. `python3 docs/design-directions/tools/onto-tokens.py --check src/pages/game/index.astro` lists every grey, every colour with a job and every size of text that a rule names by hand; without `--check` it brings them onto the tokens. It can be run after any merge.
- A new key is one of the four kinds. A new thing that opens gets its animation on the thing that opens (the `open` or `rise` keyframes), never on lines that are written again when a number changes.
- A new duration is one of the six tokens, so that "Less shake and flash" covers it without another line.
- Colours that pictures take in TypeScript (charts drawn on a canvas, the 3D scene) were not touched: they are close to the ramp but are not tokens yet.
