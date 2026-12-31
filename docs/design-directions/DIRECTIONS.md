# Rocket Engineer Simulator: the look of the interface, three directions

Step 1 of 2: an audit of the present look, where to learn from, and three design systems shown on the real game. Nothing in the game is changed. The owner chooses; step 2 applies the chosen system to the whole game.

All paths below start at `S=/tmp/claude-0/s/851447446026/scratchpad/w79/ux`.

## How the pictures were made

Every picture is the real built page (`wt/ux` at commit 8ab4a7a, one-file bundle in `$S/page`), driven by Playwright. A direction is three stylesheets that the picture script loads after the game's own: `dir/base.css` (what all three share: the four speeds of motion, focus), `dir/gen-<x>.css` (made by `tools/compile.py`: every rule of the game that names a colour by hand, written again with the colour snapped to the direction's ramp) and `dir/<x>.css` (the direction's own tokens and parts, by hand). `fonts-b.css` and `fonts-c.css` carry the new faces. No file of the game is touched; `git status` in `wt/ux` is clean.

For the owner, in `$S/show/`:

| Picture | What it shows |
|---|---|
| `compare-bench-desktop.png`, `compare-bench-phone.png`, `compare-bench-wide.png` | the design bench: present, A, B, C (1600×900, 390×844, 5120×1440) |
| `compare-board-desktop.png`, `compare-board-phone.png` | the Contracts board |
| `compare-report-desktop.png`, `compare-report-phone.png` | a contract's report (level 4, 36 motors, one lost, silver) |
| `components-A-graphite.png`, `components-B-console.png`, `components-C-works.png` | every part in every state, built from the game's own parts |
| `motion-A.png`, `motion-B.png`, `motion-C.png` | frames: a key pressed, a row opening, a result arriving |
| `result-A.gif`, `result-B.gif`, `result-C.gif` | the report's bar filling and its stamp, as a short film |

The audit's own pictures of six screens (bench, Contracts, report, Make, range before a firing, Settings; desktop and phone) are `pic/now-d-*.png` and `pic/now-p-*.png`. In the comparison pictures the achievement notes are hidden in all four columns, because they lie over the screens (see the audit).

## 1. The audit: what is there now

The base is better than most: 39 tokens that are used 2,182 times, square corners, one icon stroke, lengths in rem, paper sheets with a stamp, a rule that solid blue means the next step. What makes it read as home-made is that the rules stop half-way: beside the tokens stand hundreds of values set by hand.

### Numbers (from `src/pages/game/index.astro`, 332 KB of styles, about 4,050 rules; `tools/audit.py`, `looks.cjs`)

| What | Count | Remark |
|---|---|---|
| Looks of things that can be pressed | **36** on five screens | 12 grounds, 18 edges, 22 heights (14 to 72 px at 100%) |
| Colours named by hand | **251**, beside the tokens | 141 greys (89 dark, 52 light), 43 blues, 34 reds and oranges, 14 ambers, 5 greens |
| Greys used as hairlines alone | more than 20 | `#111213`, `#1d1e1f`, `#323436`, `#4b4d4f`, `#63666a`, `#797c7f` … though two tokens exist for it |
| Sizes of text | **47** declared values, 59 `font:` lines | 4 tokens carry 320 of 395 uses; on screen at 100%: 8.9, 11, 11.6, 12, 13.5, 15.1, 16.5, 18, 24 px and the large ones of results |
| Weights | 3 (400, 500, 600) | sound |
| Letter-spacing | 12 values | 0 to 0.12em |
| Radii | 5 values | 0 nearly everywhere; 2 px on keys; 1, 3 px and 50% in a few places. Sound, keep square |
| Border declarations | 87 different | 1 px solid in 30 greys; 2, 3, 4 and 5 px rules; dashed in 6 places |
| Shadows | 33 different | drop shadows of windows, menus and notes at 9 depths; the rest are lines drawn as shadows |
| Spacing | 56 steps of rem in padding, margin and gap; 295 different paddings | 0.8, 1.2, 0.6, 1.0, 0.4 carry most; 0.12, 0.18, 0.24, 0.35, 0.45, 0.75 are noise |
| Heights | 160 different values | three tokens exist (22, 26, 32 px) |
| Motion | **4** transitions, 10 keyframes, 11 durations (0.12 s to 1.6 s) | see below |
| States | 88 rules for the pointer, 15 for pressed, 43 for keyboard focus (7 offsets), disabled at 4 opacities (0.35, 0.4, 0.45, 0.5) | |
| `!important` | 104 | a sign of rules fighting each other |

### Where the hierarchy is unclear

- **Primary.** The next step is drawn three ways: a solid blue key (`.main`), a glowing ring laid round a grey key (`#glow`), and "Next" in the strip over the picture. On the first screen a newcomer sees a solid blue "Next" in the strip and a ring round "Check the design" in the corner: two candidates. On a phone, "Fire the first motor" is a dark key with a red edge while a caution stands, so the reddest thing on the screen is not the key.
- **Blue does four jobs.** Solid blue is the next step, but a tool that is on in the ribbon is a filled slate-blue box (three of them stand beside "Next"), a tab carries a light-blue line, and links are light blue.
- **Secondary and quiet** are not kept apart: a grey key with a light edge, a key with no edge, and an underlined link are used for actions of the same weight ("Statement", "Read the contract", "Back to the stand").
- **Dangerous.** "Start a new company" and deleting a design look like any other grey key. Only firing is red.
- **Heads.** A section's head is 13.5 px at weight 600, the same size as the rows under it; only its band ranks it.
- **Notices** come in three idioms: a box with a full amber edge, a box with a grey edge, and a strip with a rule on its left.

### What moves, and what does not

Moves now: the stamp of a lost motor (0.45 s), the ticks of the steps (0.5 s), lines that turn green after a check (0.7 s, staggered by 90 ms), the ring (1.5 s, three times), a waiting shimmer, the flame of a cell, and two fades of whole panes (0.4 s, 0.12 s). Eleven durations for nine things.

Does not move and should: a key under the pointer and under the finger (it switches at once; 4 transitions in the whole sheet); a window opening; a row or a section opening; a menu; a value that has just changed; the report's bar and its number; a tab changing. "Less shake and flash" exists and must go on switching all of it off.

### States

- **Pointer:** present nearly everywhere (88 rules), but as a jump, and in greys set by hand beside the one token for it.
- **Pressed:** one rule with `!important` paints most bare keys `#1b1d1e`; boxed keys get a darker face. Nothing moves.
- **Keyboard focus:** a 2 px light-blue ring exists everywhere (good), with seven different offsets.
- **Disabled:** opacity only, at four strengths. The rule "does not change when it cannot act" is sound; it needs one strength.

### What reads as home-made

1. Keys are grey boxes with a *light* 1 px edge: the look of a wireframe. Professional dark suites give a key a *darker* edge, or no edge.
2. Paragraphs in a condensed face at 12 to 13.5 px (contracts, lessons, the report): right for labels, tiring to read.
3. Hairlines of twenty brightnesses; panels that differ by two or three steps of grey that nobody chose.
4. The achievement note lies on the picture and on the report's "What next?": a note that covers the next step.
5. Nothing eases; and what does move uses eleven durations.
6. Three blues, four heights of a key in one row, four opacities for "cannot act".

## 2. Where to look

Principles only; no brand's look, colour or mark is taken.

- **CAD and simulation suites** (parametric CAD, FEA and CFD pre-processors): a property grid of label, value, unit on one line; a ribbon whose tools are quiet until used; docked panels that meet at one hairline; a status bar that always says the units. Taken: density with order, and that selection is a quiet state, not a colour event.
- **3D and film tools with dark interfaces** (modelling, compositing, grading): keys with a dark edge and a faint sheen, wells darker than their panel, one accent. Taken: the anatomy of a key for direction A.
- **Avionics and cockpit displays, and the typeface made for them** (B612): labels in small capitals, figures that never jump, a colour is a lamp with one fixed meaning, nothing decorative. Taken: direction B's rule that capitals name and figures are an instrument's.
- **Mission-control and telemetry displays** (open-source ground software, launch broadcasts): blue-black ground, segmented level bars, status in three colours, values in white. Taken: B's ground, bars and motion that switches instead of easing.
- **Data sheets, technical reports and engineering drawings**: a title block with a number, ruled tables, one stamp, ink on paper, figures in a mono face. Taken: direction C's windows and documents, and the title block of a window.
- **Technical standards for controls** (human-factors guides for control rooms): red, amber and green are reserved for states; an action is never coloured like an alarm. Taken, for all three: the one blue is an action, the three state colours are never keys (firing is the single, deliberate exception).
- **Games that pass for software** (flight and space simulators, orbital mechanics games, train and air-traffic simulators): the interface *is* the fiction, so it is drawn as the real tool would be, and humour stays in the world, not in the buttons. Taken: no game-like chrome anywhere.

## 3. The three directions

Common to all three (in `dir/base.css`): four speeds with one job each (press, state, open, result); a 2 px focus ring at 2 px offset; tabular figures everywhere; a key goes down while it is held; a window rises 8 px, a row's content comes from 4 px above; a result arrives in order (bar, marks, number, stamp); all motion off under reduce-motion. Spacing in all three is the game's own five steps: 0.4, 0.6, 0.8, 1.2, 1.6 rem (4, 6, 8, 12, 16 px at 100%), `--pad` 1 rem in a panel; heights 22 (read), 26 (set), 32 (key), 44 px (finger).

**How the one blue keeps its meaning, in all three.** Solid blue is only on the key of the next step (`.main`). Nothing else is filled blue: a tool that is on is lit and underlined, a tab carries a line, a link is text. Green, amber and red stay "met, close, missed" and are never the ground of a key, except the one red key that fires.

### A · Graphite

The present dark engineering suite, with every decision made once. Neutral graphite in six steps under two hairlines and two inks; Barlow as now, with the heads of sections in Barlow Condensed capitals. A key is a key cap, with a dark edge and a faint sheen, never a wire box.

| Token | Value | Meaning |
|---|---|---|
| stage / well / panel / head | `#17181a` / `#1c1d1f` / `#26282a` / `#313437` | deepest to lightest ground |
| key / under the pointer | `#383b3e` / `#474a4e` | face of a key |
| hairline / rule | `#3d4043` / `#5f6367` | the only two lines |
| ink / quiet ink | `#e9eae7` / `#b4b7ba` | |
| next step | `#2f6fb5` (pointer `#3b80c9`, held `#245a94`) | the one solid blue |
| link, focus, chosen edge | `#86bdee` | |
| met / close / missed / fire | `#83c795` / `#e8b14a` / `#ff927c` / `#c93a1f` | as now |
| paper (documents only) | as now (`#eeece6`, ink `#1c1d1e`) | contracts, reports, letters |

- **Greys:** 141 by hand become 20 steps (`dir/a.py`).
- **Type:** Barlow Semi Condensed (text), Barlow Condensed (titles), both bundled. Scale 12 / 13.5 / 16.5 / 24 px; section heads 13 px capitals, tracking 0.07em.
- **Radii:** 2 px keys and fields, 3 px windows, 0 panels. **Borders:** 1 px. **Elevation:** a window has one edge and one shadow (0 16 48 at 60%); nothing else floats.
- **Keys:** secondary is the grey cap; primary the blue cap; quiet has no cap until the pointer is on it; danger is red text with a dark-red edge; disabled is a flat face with grey ink.
- **Fields:** a well darker than its panel, hairline; the rule under the pointer; light-blue edge and halo on focus.
- **Tabs, rows:** as now (slate with a light-blue line), from the tokens. **Notices:** a well with a 3 px rule in the state's colour on the left.
- **Motion:** press 70 ms, state 110 ms, open 180 ms, result 600 ms (bar), then number 260 ms, stamp 320 ms. One curve: `cubic-bezier(0.2, 0, 0, 1)`; landings `cubic-bezier(0.16, 1, 0.3, 1)`.

### B · Console

A control room. Blue-black glass and no paper anywhere: a contract or a report is a read-out on the same glass. A label that only names is in small capitals, every digit is a figure of the cockpit face, and a colour is a lamp with one meaning.

| Token | Value | Meaning |
|---|---|---|
| stage / well / panel / head | `#070d13` / `#0a1118` / `#0e1620` / `#16212d` | |
| key / under the pointer | `#111c27` / `#1d2b39` | a key is an outline on the glass |
| hairline / rule | `#213040` / `#3d5266` | |
| ink / quiet ink | `#e1e9ee` / `#9fb0bd`; a read-out is `#ffffff` | |
| next step | `#1769c8` (pointer `#2380e6`, held `#0f4f9c`) | the one solid blue |
| chosen | a white line or edge | never blue |
| link | `#8fc7f5` | |
| met / close / missed / fire | `#5fdc8f` / `#ffb92e` / `#ff6b5e` / `#d93a1f` | brighter: lamps |

- **Greys:** 141 become 18 steps; light grounds of documents fold to dark (`dir/b.py`).
- **Type:** Titillium Web 400, 600, 700 for words; B612 Mono 400, 700 for every digit (through `unicode-range`, so figures are tabular everywhere without touching the markup). Scale 11.2 / 12.5 / 16 / 23 px; labels 10.5 to 11 px capitals, tracking 0.09em. Both SIL OFL 1.1; 76 KB together.
- **Radii:** 0 everywhere. **Borders:** 1 px; a window has a brighter line and **no shadow**. **Elevation:** none; the veil behind a window is darker (80%).
- **Keys:** outline at rest; the face lights under the pointer and flashes brighter when held; primary solid blue with a light edge; quiet has no edge and quiet ink; danger a red edge and red ink; disabled at 40%.
- **Fields:** a well with the rule; white figures; white edge on focus. **Tabs:** capitals, the chosen one with a white line. **Rows:** as the game's, from the tokens.
- **Notices:** a 2 px line of the lamp's colour on the left, no box. **Bars:** segmented (5 px on, 1 px off), filled in steps. **Stamp:** not a rubber stamp but a boxed word in capitals, upright.
- **Motion:** press 50 ms, state 70 ms, open 120 ms, linear; the result's bar fills in 24 steps over 720 ms and the word blinks on once. Nothing eases: things switch.

### C · Works

An official aerospace product. The works are dark (the stage, the bench, the range); everything that comes from the office is paper and ink: every window, every document, the contract card on the bench, the menu of Settings. The firm's colours are ink and paper themselves, so the one blue stays the next step.

| Token | In the works | On paper |
|---|---|---|
| stage / well / panel / head | `#0d141b` / `#111a22` / `#18222c` / `#212e3b` | `#e9e6de` / `#fbfaf7` / `#f4f2ec` / `#e6e2d9` |
| key / under the pointer | `#293746` / `#33465a` | `#fbfaf7` / `#ffffff`, hairline `#b9b4a8` |
| hairline / rule | `#2f3f50` / `#506478` | `#d6d2c7` / `#8a867c` |
| ink / quiet ink | `#efede7` / `#b3bfc9` | `#1a1c1f` / `#55565a` |
| next step | `#2468b0` | the same `#2468b0` |
| chosen | a paper-white line | an ink line |
| link | `#8cc0ee` | `#1b5a94` |
| met / close / missed | `#86c99a` / `#e9b44c` / `#f58f7a` | `#1f6b36` / `#8a5a00` / `#a8301b` |

- **Greys:** 141 become 19 in the works and 18 on paper; inside a window the whole ramp is turned over (`dir/c.py`).
- **Type:** IBM Plex Sans Condensed 400, 500, 600 for panels; IBM Plex Sans for reading in windows and documents; IBM Plex Mono for a document's numbers and codes. All SIL OFL 1.1. The website already ships Plex Sans and Plex Mono, so game and site share a face; only the condensed cut is new (68 KB). Scale 11.5 / 13 / 17 / 26 px (on a phone 12.2 / 14 / 16.5 px).
- **Radii:** 3 px keys and fields, 6 px windows. **Borders:** 1 px; a window's title block is ruled with 2 px of ink. **Elevation:** a window is a sheet laid on the bench: a real shadow (0 24 70 at 60%).
- **Keys:** a slate cap in the works; on paper a white card with a hairline and a 1 px shadow; primary the same blue on both; quiet bare; danger red ink and edge.
- **Fields:** wells in the works, white on paper. **Tabs:** the chosen one is the ground of its panel with an ink line. **Notices:** a 3 px rule on the left, round 3 px. **Bars:** round ends.
- **Motion:** press 80 ms, state 140 ms, open 240 ms with a soft landing, result 800 ms; the slowest and softest of the three.

### Typefaces and the lines for `public/licences.txt`

All from Google Fonts or already bundled, all under the SIL Open Font License 1.1 (packages `@fontsource/…`). A needs nothing new. For B add:

    B612 Mono. Copyright 2012 The B612 Project Authors (https://github.com/polarsys/b612)
    Titillium Web. Copyright (c) 2009-2011 by Accademia di Belle Arti di Urbino and students of MA course of Visual design. Some rights reserved.

For C the present line "IBM Plex Sans and IBM Plex Mono. Copyright 2017, 2019 IBM Corp. All rights reserved." becomes "IBM Plex Sans, IBM Plex Sans Condensed and IBM Plex Mono. …".

Checked with fontTools: Barlow has tabular figures (`tnum`); IBM Plex Sans Condensed and Titillium Web have figures of one width by default; B612 Mono is monospaced. Saira, Rajdhani, Chakra Petch and Quantico were looked at for B and dropped: their figures are proportional and have no tabular set.

## 4. My judgement

| | A · Graphite | B · Console | C · Works |
|---|---|---|---|
| Looks like a product a company would ship | Yes, and it is the present one, tidied. The gain is real on the sheet of components and small on a whole screen | Yes: the most designed of the three. Nearest to a film's idea of a control room; the capitals carry it | Yes: the most official. Windows read as a firm's documents, the bench as its works |
| A newcomer finds the next step in one second | Good: blue against neutral grey | Good: the only filled thing on the glass, though blue on blue-black has the least contrast of hue | Best on paper (the only saturated thing on a light sheet); good in the works |
| Calm enough for hours | Calmest: low contrast, nothing new to learn | Darkest, but white on near-black and capitals are harder to read for long | Reading contracts, lessons and reports is easiest here (a reading face, ink on paper); the jump from a dark bench to a bright window is the price |
| Phone and very wide screen | Holds; nothing changes in width | Holds; the wider face needed smaller sizes, capitals cost width in the header | Holds; on the wide screen the paper card is one bright column at the far left |
| Keeps the colours' meanings | Yes; light blue still marks what is chosen | Yes, and stricter: chosen is white, never blue | Yes, and stricter: chosen is ink, never blue |
| Work in step 2 | Smallest: the same faces, no layout moves | Middle: every screen checked for capitals and width; every document re-toned dark, but printing a data sheet still wants paper | Largest: every window on paper means every picture drawn for a dark ground inside a window (charts in Study, films in Guide) needs a paper version or a dark plate |

**I would choose C · Works**, for three reasons. It builds on what is already the game's most distinctive part, the paper contracts and reports with their stamp, and makes it the rule instead of the exception. It serves the owner's own complaint best, that newcomers do not understand what to do: the places where a newcomer reads (Contracts, Guide, Learn, the report) become ink on paper in a face made for reading, while the engineer's bench stays dark and dense. And it shares its typeface with the website, so the game and the site look like one firm's products.

Two cautions go with it. The paper should be a step dimmer than in these pictures for a dark room and a 5120 px screen (and the card on the bench may stay dark; that is one line). And it is the most work.

If the owner wants the darkest and most instrument-like look, B is the honest alternative and the one that differs most from today. A is the choice if the present look is liked and only the finish is wanted; much of A (one grey ramp, the four ranks of keys, the motion) is the discipline that B or C needs anyway.

## 5. What step 2 needs that a stylesheet cannot do

1. **The next-step key.** Make the key the ring points at solid blue itself, and keep the ring for a first visit only: this is in the page's code (the `main` class is set in `src/game/panel.ts` and `src/game/looktest.ts`, the ring in `src/game/path.ts`), not in styles.
2. **A fourth rank.** A class for dangerous keys ("Start a new company", delete); the sheets show it as `.x-danger`.
3. **Values that change.** A flash on a value that has just changed and a number that counts up in the report need a few lines of code; and panes that are written again on every change would run an opening animation each time, so opening motion must be tied to the act of opening.
4. **The achievement note** must not cover the picture or "What next?": dock it in the status bar's corner, or queue it until the report is read.
5. **Pictures drawn in code** (charts, heat maps, lesson figures) take their colours in TypeScript: they follow the tokens in A and B with a small change, and need a paper set in C.
6. **Replace, not override.** The 251 colours and 47 sizes by hand should become tokens in the game's own sheet; the compiler's output (`dir/gen-*.css`) is the list of the 317 to 704 rules to rewrite.

## 6. Not checked, and known flaws of the pictures

- Three screens per direction (bench, Contracts, report) on 1600×900 and 390×844, and the bench on 5120×1440. Make, the range, Settings, Guide, Learn, the workshop and the smaller windows were not looked at in the three directions.
- Software drawing at low picture quality: the 3D picture is coarser than on a graphics card. Sound was not part of this job.
- Motion was captured as frozen frames; the feel at 240 Hz is for the owner's own screen.
- B: the customer's mark stands on a light plate, because marks are drawn for paper. B and C: the view cube and a few drawn parts took the direction's ramp by the compiler, not by a designer's eye. These are small.
- Contrast was judged by eye; no numbers were measured.
