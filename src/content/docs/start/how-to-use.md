---
title: How to use this site
description: How the key topics and ADVANCED work, how topic pages are arranged, how to search, and how to read the numbers.
---

## Two ways in

- **Do you want to learn a topic?** Start at the top of a page and read down. All topics have the same sequence.
  After you read one page, you know where to find all the items on the other pages.
- **Do you need a number or a tool?** Push <kbd>/</kbd> or <kbd>Ctrl</kbd>+<kbd>K</kbd> to search. The search finds the
  words of the pages, and it also gives values: type *M10 tap drill*, *6082-T6*, *25 H7/g6*, *60 ksi* or *K_IC*. The
  [list of calculators](../calculators/) has every tool, and the **Calculator** button at the top of a page goes straight
  to the one on that page.
- **Do you need a formula?** The [formula finder](../formulas/) has the display formulas of the pages. Search for a symbol
  or a name, or say what you look for and what you know. It copies a formula for a spreadsheet, as Python or as LaTeX.
- **Do you write a report?** **Add to design note**, below each calculator, collects the calculations. The
  [design note](../design-note/) puts them in order and prints one document with a contents page and all the margins.

## Finding your way

- **Key topics first.** The rail (the list on the left; the ☰ menu on a phone) shows the key topics: how a solid motor
  works and its parts, the propellant, the grain, the case, the insulation and the nozzle, the materials, the margins,
  the FEA and the tests, the drawing (GD&T, fits, stacks and surface finish), threads, bolted joints and seals, and how
  a part is made, inspected and released. Read these pages first. Most design work also starts on them.
- **ADVANCED**, at the top of the rail, shows all the topics. These include the specialised topics, such as bondlines,
  combustion instability, thrust vector control, welding and galvanic corrosion. Push it again to show only the key topics. The
  button at the end of the rail does the same. The site remembers your selection. Search always finds every page, and
  the page that you are on always shows in the rail.
- **Simple pages first.** With ADVANCED off, a key topic page shows the main ideas, the rules and what goes on the
  drawing. Its calculators, tools, worked examples and deeper sections are behind buttons marked *Show in Advanced*. Push one
  of these buttons, or the ADVANCED switch, to show them all. A link to a hidden section also turns ADVANCED on.
- **The phases.** The topics are in nine phases, in the sequence that a part is designed: learn the basics, choose the
  materials, design the motor, size the structure, design the joints and seals, prove that it survives, define the
  drawing, make and inspect it, and release it. Each phase has its own colour and icon.
- **The rail** gives each topic its place in its phase, its icon and the title of its page. The numbers count only
  the topics that are shown, so they have no gaps. The [site map](../site-map/) lists every topic, phase by phase.
- **The orbit map** at the top of the rail shows the phases as planets, with the icon of your current topic in the
  sun. Select a planet to go to that phase in the list.
- **The topic banner** at the top of each page shows your location. When ADVANCED is off, it shows the number of the
  key topic, for example *Size · Key topic 16 of 42*. Then **Previous / Next** go through the key topics. When ADVANCED
  is on, it shows the phase and the topic, for example *Size · Topic 1 of 8*. Then **Previous / Next** go
  through all the pages. The same links are also at the bottom of each page.
- **The star map** shows the route as a solar system, with the same topics as the rail. Open it with the planet at the
  top of the page.
- **Motor game**, at the top of the page, opens Rocket Engineer Simulator: design a motor, have it made and fire it.
- **The sun** at the top of the page changes the dark view (the default) to a light view, and the moon changes it back.
  **The pause sign** beside them stops the background and all animations. On a phone, these buttons are at the foot of
  the ☰ menu. The site remembers your selection, and it always obeys the reduced-motion setting of your system.

## How every topic page is laid out

1. **At a glance:** the idea in one line, and what to read first.
2. **Why it matters:** what goes wrong on real hardware if this is incorrect.
3. **Intuition:** an analogy from daily life (the blue *Think of it like…* boxes) and a diagram.
4. **The physics:** the equations, each one explained in words.
5. **The tool:** an interactive calculator that uses the same equations. *Copy link* shares your exact inputs.
6. **Worked example:** the result of the tool calculated by hand, step by step, so that you can check the two.
   Ten pages have [problems to solve](../problems/) next to it, with new numbers each time and a check of your answer.
   Each section has a [quiz](../quiz/) of eight questions, and the line at the foot of its pages leads to it.
7. **Where this stops:** the limits of the method, and the errors that experienced engineers look for.
8. **On the drawing:** how to specify and verify the result.
9. **References:** open literature and the standards that control the real design.

## Reading the numbers

- **Units.** SI on all pages: MPa, mm, kg, °C. Some pages also show pressures in bar or psi.
- **Margin of safety.** $MS = \dfrac{\text{allowable}}{\text{applied}} - 1$. Zero means exactly at the limit. A
  negative value means that it does not meet the requirement.
- **You enter the factors.** Safety, proof, burst and life factors come from the requirements of your programme. Thus
  the calculators start with these fields empty, and show all the results that do not need them. **Load worked
  example** enters the example of the page, with its factors. These factors are there only to give the same result as
  the hand calculation.
- **Material data** are typical or minimum published data for early design, the same as in REF·DB v1. Fracture
  toughness ($K_{IC}$) changes much with heat treatment, orientation, thickness and temperature. The site always shows
  it as indicative.
- **Corrections.** [What changed](../changes/) lists each number, formula or statement that was corrected, with the old
  value. A page with corrections has a link to them at its foot. If you find an error, use **Report an error** at the
  calculator, the table or the foot of the page: it opens a text on GitHub that you can read and change before you send it.

:::caution[Screening values, not design allowables]
Before you build anything, verify the content against the current issue of the applicable standard, the design rules
of your organisation and approved allowables. The responsible authority must approve the analysis. All the content is
for learning and early sizing.
:::
