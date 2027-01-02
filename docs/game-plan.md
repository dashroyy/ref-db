# Rocket Engineer Simulator: plan

Status: December 2026. Live at `/game/`. Steps 0 to 6 of the build order have a first full version: design, stress view, making and
inspection, contracts at three levels with a rival's bid, a contract of the day, a campaign, firing, batch and debrief. The weekly
table of companies and the count of the people online run on Cloudflare.

## The idea

You are a motor engineer. A contract arrives. You design a solid rocket motor on a 3D workstation that feels like CAD,
FEA and CFD software, choose how it is made and inspected, and then watch it fire. The physics decides what happens.

**The rule that everything serves: every failure traces back to a decision the player made, and the website explains it.**

## Decisions made

| Question | Decision |
|---|---|
| Player | Working engineers. Dense and realistic, with little hand-holding |
| Modes | One-off contracts, a guided campaign and a daily challenge |
| Design tools | A 3D cutaway bench with a CAD feature tree, typed dimensions and drag handles |
| Analysis | A real 2D finite-element solver for stress and heat; 1D gas flow shown in the style of CFD |
| Warnings | The game shows only the margins the player chose to check |
| Big moment | A static firing, with a slow-motion replay |
| Length | 20 to 30 minutes for one contract |
| Look | Dark studio for design. A test range in a wooded valley for the firing, at night at first; dusk and day can be chosen |
| Score | Hard requirements are pass or fail; then the design stands against a rival's bid, with the weights of the customer |
| Money | Pounds, to match the cost page. Everything costs twice its material, hours and tools (`PRICE` in `cost.ts`), for the rival too |
| Customers | Fictional missile manufacturers |
| Motor size | 40 to 1,000 mm diameter in the sandbox; the customer sets it in a contract |
| Devices | Desktop first, with quality settings for ordinary laptops |
| Leaderboard | A shared weekly table of companies that starts again every Monday, invented names only, no account |
| Company | The player names and runs a rocket motor company. It grows with its record, and nothing is ever locked |
| Technology | Three.js in the browser, on the existing site. Every shape and texture is made in code |
| First build | One complete contract, polished to near-final quality |

## One contract, start to finish

| Stage | Time | What the player does | What makes it interesting |
|---|---|---|---|
| 1. Contract | 2 min | Reads the specification, the score weights, the budget and the deadline | Requirements pull against each other |
| 2. Design | 10–12 min | Shapes the charge, case, insulation, nozzle, closures and seals | Thrust, pressure and mass update live |
| 3. Analyse | 4–6 min | Chooses which checks to run and reads the results | Unchecked items stay unknown, with no warning |
| 4. Make | 3–4 min | Picks process, tolerance, finish and inspection for each part | Sets cost, lead time and the chance of a hidden flaw |
| 5. Fire | 1–2 min | Picks the firing temperature, arms the stand and fires | The motor built is not quite the motor drawn |
| 6. Debrief | 3 min | Replays the firing, sees the cause and the score, redesigns or submits | Links to the exact page behind each result |

### The demonstration contract

> **Halden Dynamics: boost motor, demonstration batch**
> 8 motors, 200 mm in diameter, that work from −40 °C to +60 °C. Weights: days 35%, cost 25%, mass 20%, motors lost 20%.
> The rival bids 53.5 kg, £17,060 a motor, 83 days and 1 motor in 69 lost.

## The workstation

One screen, laid out like the software these engineers use every day.

- **Left:** a feature tree (case, insulation, charge, nozzle, closures, seals), with rollback and suppress.
- **Centre:** the 3D motor. Orbit, pan, section plane, exploded view, standard views and a measure tool.
- **Right:** properties of the selected feature: typed dimensions, material, process, tolerance.
- **Bottom:** live thrust and pressure curves, mass, cost and lead time.
- **Top:** the modes DESIGN, STRUCTURE, THERMAL, FLOW, MAKE and TEST. The motor stays in place and its view changes.

| Mode | Inspired by | What the player sees |
|---|---|---|
| Design | CAD | Metal, section view, drag handles, dimensions in space |
| Structure | FEA | Mesh, stress contours, exaggerated deformation, probes, load cases |
| Thermal | FEA | Temperature through the insulation and wall, with a time slider |
| Flow | CFD | Streamlines, Mach and pressure colour, burn-back animation |

Rules for the first ten minutes:

- The film, then the bench with the order, the draft, the path and one blue key. No other window opens by itself. Blue is always the next step: check, then repair, then range.
- The first visit: the opening film (`opening.ts`, `scenes/open.ts`), then the path, a strip that says what to do now, with "Show me" (`path.ts`; its rules in `lib/game/path.ts`). The tour is only behind Guide.
- The path names what a missed line means and which rows move it, never the direction or the amount. The film may only show a line that the first draft does not miss.
- The strip stays until the second accepted batch. On Make it names the largest cause of loss and its rows, never the row to take. From the second contract on it gives the bid's points on paper against the rival's.
- The call may name a direction and a rule of thumb in whole per cent (`lib/game/callrule.ts`), never the answer.
- Blue is always the next step: check, repair, Make until it has been seen, then range (`blueOf` in `lib/game/path.ts`); no key at the foot is blue while the strip has its own Next.
- A batch that would hardly be taken gets a caution in the place of "Every line is met" (`cautionOf`, `metBox`). One rule sets the blue key with or without the strip (`blueOf`, `blueAlone`). A check counts once (`counter`).
- A lesson opened from a contract ends at "Back to your contract". Every lesson has `showed`, one sentence without direction or amount, which stands under its missed line once done (`taught.ts`, `taughtOf`).
- The cost is "Cost of one motor" (`COST`). Its rows stand largest first and lead to what sets them (`leversOf`); `savingSteps` names the choice that saves most. Guide: `way: 'cost'`.
- Machines never count in the campaign, lessons or weekly table: `COUNTS` says so, `withMachines` gives the campaign report its figure. `lossOf` softens an early loss; `batchPays` is on the board. The report has "What decided it" under the medal (`lib/game/decided.ts`), hidden while a cause is sealed.
- One scale for the chance to lose a motor (`chanceWord`: under 10, 25, 50%, above). The call's rule stays open below 80 points (`ruleOpen`). A material that moves the heat limit says so (`limitSays`). Phone: `unfold`, "Back to the lines", a key to the rows in a lesson. Words: `lettered` for a letter, `named` for a name without a row, `PHASE_SAYS` for the campaign.
- The solid blue belongs to the main key alone. What is picked is slate with a light edge (`--pick`); what is switched on is `--on`.
- What is new in the game is told once to a player who comes back, never at a first visit: at most three lines under the toolbar, each with one key (`src/lib/game/news.ts`, `src/game/news.ts`). A new thing goes on top of `NEWS` with its day, 70 characters at most, and its place in `NEWS_TO`.
- The money line of the report is in whole £10 and says by how much the batch cost more or less than its motors × the cost of one (`broughtOf`). The boxes of the call are kept for the visit until the lock (`keepCalling` in `desk.ts`).
- "Is one change enough?" says why not in one sentence (`whyNot`), without number or direction. A hint stands over the picture, on no chart and no key (`spotFor`). A name under a missed line, a word of the chart and an option of Make bring their meaning (`saysOf`, `ask`, `termAs` in `words.ts`).
- When more motors are lost on average than the customer takes, the strip says so first, with the card's number, and the range is not blue.
- With several missed lines only the first shows its rows. On a later contract the strip returns after three checks that miss a line, unless it was closed.
- The boxes of the call take a sum, ask about a number far from the prediction (`boxSays`), and after the firing the page says which number cost the most (`offBy`). While a design misses lines, every list shows how many each option would miss.
- The rest is told once at its place (`tips.ts`). Guide is a book of moving pictures (`howto.ts`): chapters in three groups, each with a film of the thing done and a way there. The first, "How a motor works", has six pictures in which the player moves one thing. The words are in `src/lib/game/begin.ts`, and tests hold them to the page.
- Guide finds words and units as well as chapters. A new label in `words.ts` is found by itself; its other names, picture and place go in `glossary.ts`. Every way of Guide ends at something that can be done or seen now (`ends.ts`). A missed line gets no direction and no amount there either.
- A question that finds nothing in Guide is mended with other names in `glossary.ts` (`ALSO`) or `begin.ts` (`also`), never in the search (`lib/game/asking.ts`), and goes into the list of questions in `tests/game-guidebook.test.ts`.
- Every line of an order, every size of Simple, the score, the call and the batch have a small moving picture where the word stands (`figures.ts`, `lib/game/figureof.ts`, `scenes/line*.ts`, `scenes/size*.ts`). A film sign marks such a word. It never lies on a number. A new line or size gets its picture in `figureof.ts` and `SCENES`.
- The box of a word stands beside its list, and never on a label. A picture is made only when its frame can be seen.
- A missed line names the rows that move it, never the direction or the amount. How it is scored is a table (`scored.ts`), with the rules behind it.
- After a check, the player's own change shows what the lines would read with it, a moment later and without a press (`lib/game/forecast.ts`, `src/game/live.ts`, `forecast.worker.ts`): the new number with that of the last check, and "was met" on a line that was met and would be missed. It is the check itself (`reviewSteps`), worked out beside the page, one question at a time. Nothing of it is kept or sent, and whatever counts (delivery, the call, the table, the strip, the blue key) asks for a real check. The words still never name the direction or the amount: the player moves a size and reads the number.
- A forecast speaks of the lines alone. How many motors the batch would lose is worked out with the check: under a forecast the caution of the last check stays, marked "Last check", no green stands beside it, and the foot says that the check decides whether the batch would be taken. The recipe of a lesson that is done stays under its line too.
- A forecast carries the risk of the batch: the worker works out the plan with it (the same 2,500 motors on paper as after a check, 25 to 45 ms), so a caution in a forecast is the caution of the check, and none is none. Without a worker the risk comes when the hand has let go.
- A line that is met with too little spare for the scatter of its batch is marked "only just", in the card, in the row of a size and at the foot (`justOf`, `sayJust`): from the share of motors at which the chance that one of the batch misses the line is high. It says what spare such a batch needs: a property of the batch, never a row or a direction.
- A line within 0.2% of its limit is shown as "on its limit", on either side (`EDGE`): one mark and one sentence, so nothing flickers while another size is dragged. The tick or cross of the line in hand, and the check, stay exact.
- Rows that go together are moved as one step (`lib/game/pairs.ts`): all of the insulation by the same share, the throat with the exit, and on a contract the charge length with the nozzle. An answer has the key "As one step", which sets the tick under the row. Where no single change is enough and none comes near, the search names the two rows that come nearest together, if a pair really closes more than either alone.
- A row of a list says how far the line in hand moves, with the numbers of a forecast, also for a motor that has changed since its check. A material that moves the limit of the heat line says so in its row, and under the list why the heat jumps.
- On Make the row that gains most points is marked and named at the head of its group, the hint about losses names that option (`risk.ts`), and it comes into sight when a hint leads there. A contract that is decided on Make says so at the head of the page (`ON_MAKE`).
- Every forecast line of the heat says where. A row of the insulation that does not reach the hot place names the row that does.
- The card keeps the places of the last check while it shows a forecast. A line that would break stands under the lines that were met, with the rows that move it, and one line over the bid names it however far the card is scrolled. What the last check was told ("Is one change enough?", "Put this right first") stays, marked "Last check", until the next check, and the name that led to the row in hand stays marked.
- The row of a size shows the line that its name stood under, with its number moving, and under it every other line that the change would turn. These two lines are there from the moment the row is opened, so the slider never moves under the hand.
- A row of a list says what follows, in few words (`lib/game/listed.ts`). Its count of missed lines comes from the check of the card, never from the quick burn-back that draws its curves. An option that misses lines names the rows that move them, and is red only if no other row does. No points for a gain that holds only until something else is mended: not with a line missed, and not when the batch may be sent back.
- An option that is picked in the find box is taken, as one step of Undo. A list that opens at an option (Guide) shows the key that takes it. A check right after a trial says that the option was only tried, with a key to use it.
- An answer of "Is one change enough?" is the row, then a small mark for each other line: met too, was met, further off, stays missed, each with the short name of the line (`shortOf` in `forecast.ts`: a new line needs one). Words only where a mark cannot say it.

After a delivery the report ends with one line and one button for the next step (`src/lib/game/next.ts`): the campaign, the contract of the day, the lesson about what most motors were lost to, or the design again. On a later day a quiet
line under the toolbar says what is new since the last visit (`src/game/since.ts`). Milestones of the company stand in the report and on the career page.

Rules for a phone on its side (`<html class="low">`): one row of head, call and keys beside the picture. No solid box over the full width of the picture there: Chromium left the rest of the picture empty.

Rules for the results:

- The sandbox has a check without an order (`src/lib/game/usual.ts`): the limits of the demonstration order and of the results, never an impulse and never a score.
- Usual figures are game values from the design helper (`src/lib/game/usualbands.ts`): the middle four fifths of its sound drafts, for 18 pairs of diameter and burn time (a pair whose motors are all alike is left out). `scripts/usual-bands.ts` works them out again
  when the helper, prices or materials change.
- One quantity with two honest numbers is named at both places (`src/game/twonumbers.ts`): the heat of the case at 20 °C and on the hottest day, and the design and the gauges.
- An option that is taken again brings back the motor of before (`src/lib/game/goback.ts`). A metal that cannot be welded moves the route only while it is there. The offer to scale belongs to a diameter that was changed by hand.
- A draft of the design helper keeps its question (`refdb-motor-asked`): check, price, plan and results use it until "Take the usual limits".
- A line on heat names its place. No advice for thinner insulation while a heat line is missed. A ratio shows its length in mm, and a rounded number says its steps.
- Motors that customers took are kept for Compare (`src/lib/game/delivered.ts`, `refdb-motor-delivered`: the best for each order, 24 at most). Compare draws all to one scale, or each as large as it fits with the factor written under it.
- The check remarks when the O-ring is outside its usual range on the days of the order. It is no line: the game has no leak.
- A first motor more than 3 standard deviations (motors and gauge) from its prediction is called unlike its drawing (`src/lib/game/stray.ts`). The cause stays sealed until the batch is fired.
- The hint about a loss before the range (`src/lib/game/risk.ts`) comes from a chance of 50%, or from 25% when one new motor costs more than the contract leaves.
- Before the call the page Temperature shows only the coldest and the hottest day. Sandbox, lessons and the time after the call are open.
- The report of a batch says first what happened, then what it proves. "Read then" marks the reading of an earlier design. Lessons that weigh the tube say "tube".
- "Is one change enough?" under a missed line tries the rows on this motor (`src/lib/game/advice.ts`, `src/game/advise.ts`, in a worker). It names the rows that are enough and the other lines that they cost or meet, never the direction or the amount. Without such a row it names the nearest or the lesson. A new line of the check needs its way in `measure()` of `advice.ts`; a test holds the two together.
- A new phrase in the advice of `score.ts` needs its place in `src/lib/game/places.ts`; a test fails if an advice leads nowhere.
- A lost motor shows its evidence first: trace, pieces or hot case, numbers and inspection record. The player names one of four causes, or presses "Show me", and then the story opens (`src/lib/game/cause.ts`, `src/game/causecard.ts`). A motor whose evidence is unclear is not asked about. The career page counts the causes that were named; it gives no points.
- After a check that meets every line, one sentence says where most points are left (`src/lib/game/most.ts`), from the same functions as the advice of the report.
- With a line missed, the first press on Fire names the lines and the second fires (`src/lib/game/beforefire.ts`), because a locked call cannot be taken back.
- The thrust curve of the day stands on the drawing board (`src/lib/game/daycurve.ts`, `src/game/daycard.ts`). The day is that of UTC. Throat, length and propellant are fixed. A change of the shapes in `STARTS`, of the sandbox motor or of the burn model changes the curves. A result can be copied; its link (`#curve=date`) opens the curve of that day.
- Random gives a motor that does not burst at 20 °C and stays below 15 MPa (`goodMotor` in `options.ts`). The curves of a batch are drawn only at the range. The foot shows what is in hand after the machines.
- The flame lights the wood, the bushes and the meadow in the colour of its temperature, and the first row of trees throws moving shadows (`src/lib/game/flamelamp.ts`). Smoke goes with the wind that is set and round the shelter and the stand (`around.ts`).
- It can rain at the range (`src/game/rain.ts`): wet concrete, steam under the jet, a quieter wood. Rain sets the humidity to 95 % for the smoke and changes nothing in the motor.
- Contour plots always show a legend, units and the load case.
- The flow view states that it is a 1D solution drawn in 3D. It is not CFD, and engineers will notice if we claim it is.
- Stress at a sharp corner depends on the mesh. The game shows this, because it is a real lesson
  (see `verify/fea-and-test`).

## The physics

### Already in `src/lib` and tested

Charge burn-back and thrust curves, erosive burning, flaws in the charge, case sizing, composite cases, closures,
bolts, O-rings, insulation, nozzle, buckling, leak before break, proof testing, probability of detection, reliability,
process capability and part cost. There are 474 materials with a price per kilogram.

Measured in this environment: burn-back about 70 ms; the full design chain about 200 ms. Both go in a web worker so
that the 3D view never stutters. `burn1D` still has to be timed with valid inputs.

### Models made for the game

| Model | What it does | How it is checked |
|---|---|---|
| Burn-back | Exact front of a tube, star or slot at any depth, in place of a grid | Closed forms; burned volume against area |
| Erosive burning | Pressure and speed along the port at each moment | The model of the erosive burning page |
| Case stress | Finite elements over the length of the case, domes and closure (`fem.ts`, `shell.ts`) | Thick-cylinder and thin-shell theory |
| Heat | Conduction through insulation and wall, at the tube and at the ends, for 300 s after the burn, and longer behind thick insulation | One-dimensional conduction |
| As-built motor | Real sizes, properties and hidden flaws from the route and the inspections (`make.ts`) | The same seed gives the same motor |
| Batch, cost and days | Every motor of a batch, with work done again; a network of steps, whose longest path sets the date (`plan.ts`, `cost.ts`) | Worked examples by hand |
| Contracts | Made backwards from a rival whose design meets every line (`orders.ts`) | A test makes orders of every level and checks the rival |
| How sure a number is | Each input that is not known exactly is moved by one standard deviation, and the changes add up as the root of the sum of their squares (`sure.ts`) | 300 firings with every input at random; the table of real motors in NASA SP-8039 |
| Predicted against measured | One step for each reason, from the motor on the bench to what the gauges read (`apart.ts`) | The steps add up to the reading, as they are printed |
| Glow and infrared | Emissivity of each surface in red light and in the band of an infrared camera (`radiate.ts`) | Planck's law; the table of the transient thermal page |
| Light in smoke and haze | Light that is scattered many times diffuses like heat (`scatter.ts`) | The closed form for a line of light; what is scattered is swallowed or leaves |

Not built: strain in the charge at star tips and slots. Propellant is almost incompressible, so that needs a mixed formulation.
The site has no data on lead times, so every duration is a game value and the page says so. So are flaw rates, tooling and work.

### What can go wrong on the stand

| Failure | Decision behind it | Page |
|---|---|---|
| Case burst | Wall, material, weld or pressure build-up | Case sizing |
| Seal leak, then a jet through the joint | Gland, squeeze at low temperature, joint opening | O-ring design |
| Burn-through | Insulation too thin or exposed too early | Insulation & liners |
| Pressure spike | Cracked charge, usually cold | Propellant grain, Grain flaws |
| Early high pressure | Port too small for the throat | Erosive burning |
| Closure lost | Bolts, pins or ring undersized | Case closures |
| Low impulse | Eroded throat or wrong expansion | Nozzle design |

## Cost, lead time and inspection

Each part gets a process, a material, a tolerance, a finish and an inspection. For example:

- **Flow-formed case:** no longitudinal weld and good unit cost, but it needs tooling and a minimum batch.
- **Machined from bar:** quick to start, but slow and wasteful for each unit.
- **Rolled and welded:** cheap and quick, but the weld lowers strength and may hide a flaw.
- **Wound composite:** lightest, with a longer development and different joints.

Inspection buys information. It takes money and days, and it finds a flaw only with the probability of detection that the
site already teaches. Proof testing screens large flaws but uses some life.

## Fair scoring

1. **Lines.** Every line of the order must be met before anything can be delivered.
2. **Rival.** Mass, cost, days and motors lost are compared with the bid of a rival. As good as the rival is 50 points; 100 points
   take 12% less mass, 20% less cost, 20% fewer days, or no more than 1 motor in 250 lost. The customer sets the weights.
   The bid of the rival is worked out like that of a player, so the rival's own motor has exactly 50 points. Until version 6 of the
   orders a rival whose charge has two shapes was bid from a quicker burn-back: 16 of the first 360 orders gave its own motor 44.4 to 49.5 points.
3. **Call.** The peak pressure, action time and impulse of the first firing, called before it, are 10% of the total. If a fault from the shop was in its charge or ended it, the call counts against the motor as drawn.
4. **Batch.** Every motor of the batch is fired. The customer takes one lost motor for every 20. More sends the batch back.
5. **Medals.** Bronze for an accepted batch, silver from 60 points, gold from 80, platinum from 94.

The seed belongs to the order, so everyone has the same luck: a flaw waits in the same motor until an inspection looks for it.
Balance is searched each time the stock grows. The last count was over 60 orders with everything that can be chosen, one pass over all
choices from the best design of an older search, so it is no proven optimum. A case of aluminium 6061 is in 43% of the best designs, EPDM
insulation in 47%, a graphite throat in 53%, propellant A in 33% and a closure of 7075 in 63%. No material that came later is in more than 27%
(the cotton phenolic tube). A few win nothing, such as 300M, aluminium-lithium 2195 and carbon/bismaleimide. They stay as tempting choices, and
their words say what they cost. That count is from before version 5 of the orders, in which a wound case
that nobody inspects counts for 0.85 of its strength. A test holds 29 best designs with the options that win and lose in them.

Reading the website never costs points.

## Modes

- **Contracts:** eight invented customers, each with a kind of motor of its own, at three levels. The code of an order, or a link with
  `#c=`, gives the same order to everyone.
- **Contract of the day:** the same for everyone, changed at 00:00 UTC, with a streak.
- **Weekly table:** the seven contracts of the day of a week, the best five count, empty again every Monday. It needs the small service in
  `service/`, whose address stands in `src/data/league.ts`. Without an address the game shows neither the table nor the count. The page “Online now” beside it shows
  which companies of the table have the game open. Once a week is over, a click on a company shows its motors: each can be watched at the range,
  with the name and the logo of its maker on it, or opened in the sandbox.
- **People online:** the bar along the foot and the page “This week” say how many people have the game open now. The same service counts them.
- **Duel by link** (`#duel=`): two people, the same contract, no server. The whole duel is in the link, and every number is worked out again from the design in it. The other motor opens only
  after an accepted batch of one's own, and opening it fixes one's own motor. No points, money or place on the weekly table. It is packed and not locked, and the page says so. The form of the link
  (`pack.ts` with its primer) is frozen: a change needs a new sign for the form, and a link kept in the tests guards that. At most 40 duels stay in the browser (`refdb-motor-duels`). A higher `GENERATOR`
  puts open duels to rest, except those on the campaign and the demonstration contract.
- **Company:** a name and a logo, a fixed price for each order, accounts, a standing with each customer, five sizes.
- **Logo:** one of 72 symbols or two letters, 19 frames, 11 finishes, two colours of 20, ten letterings, and suggestions that fit the
  name. Name and logo stand on every motor by themselves, on both sides, and on the boards of the range.
- **Career:** medals and five ranks, kept in the browser.
- **Workshop:** fourteen machines, each a set of factors on numbers that exist: cost, days, flaws, scatter. They are bought from what the contracts brought in, never on
  credit, and sold for 60%. Nothing is unlocked by them. The rival, the weekly table, the campaign and the lessons always have the standard shop. In the code the floor is an
  optional value in `Terms`: without it every number is that of the standard shop to the last bit, and a link, a design or a code never carries one.
- **Sandbox** and twenty-two **lessons**.
- **Campaign:** nine contracts written by hand. Eight follow the phases of the site: Select, Design, Size, Join, Verify, Detail, Make and
  Release. Each turns on one decision of its phase, and the finale needs all of them. They can be played in any order. The debrief says what
  decided the order, what a chief engineer would have done, and where to read on.

## The look

- **Studio:** near-black, large soft lights, brushed and machined metal, composite weave, shallow depth of field when idle
  and full sharpness when working.
- **Range:** a clear day in a wooded valley: blue sky, white clouds, a dense wood behind a concrete apron, an open shelter. By day the
  jet is short, white and very bright, with little smoke unless the propellant makes it. At night the plume is the main light.
- **Firing effects:** the flame runs from a white core to an orange rim and ends in its own smoke, which it lights; smoke is never brighter than the flame; puddles show the flame, and the noise of a large motor makes them glitter.
  Also: layered plume with shock diamonds, rolling smoke lit from inside, sparks, heat shimmer, nozzle glow,
  dust, camera shake and sound that arrives late from distance.
- **Light:** the flame lights the place as a glowing line. Its light diffuses in the smoke (computed). Shafts and halos follow the humidity,
  with a strength set by eye. Hot parts glow by their computed temperature and the emissivity of their surface.
- **Picture:** one tone curve for the scene and the legends (`tone.ts`), so a flame goes from orange over yellow to white. High and Ultra add
  shade where parts meet and shadows that widen with distance (`shade.ts`).
- **Failures:** debris with rigid-body physics, a jet from the joint, a flash, then a slow replay with the case cut away
  and the stress and temperature drawn on it.
- **Interface:** docked panels in neutral greys, as in engineering software: Barlow type, tables of name, value and unit,
  square corners, hairlines. One colour marks what is selected, and only firing is red.

| Target | Value |
|---|---|
| Laptop with its own graphics chip, 1080p | 60 frames per second |
| Office laptop, Low setting | 30 frames per second |
| First download | 30 MB or less |

Settings are Low, Medium, High and Ultra, with an automatic choice that starts at Ultra and steps down where the picture is not smooth, less shake and flash, and sound on or off with four volumes. The build
container has no graphics card. On one real card (RTX 5070 Ti, with another program running) the version before this one drew more
than 140 frames per second at 1920×1080 on every setting, and more than 80 at 5120×1440. Slow laptops are not measured.

## Technology

| Part | Choice | Reason |
|---|---|---|
| 3D | Three.js | Already in the site; uses the tested physics without a rewrite |
| Shapes and textures | Generated in code | The motor must change as the player edits, and the download stays small |
| Heavy maths | Web workers for the flow and the orders, small steps for the rest | Keeps the view smooth |
| Page | `/game/`, with code in `src/game/` and physics in `src/lib/` | One source of truth for every formula |
| Saves | Browser storage, with export to a file | No account |
| Weekly table | A small separate service on Cloudflare, in `service/` | GitHub Pages cannot store scores |

**Why not Unreal?** It has no official browser export now. Running it on a website means streaming video from a rented
graphics server for each player.

**Hosting.** GitHub Pages is enough to begin with. Its soft limit is about 100 GB a month, or about 3,000 first-time loads
of 30 MB. If the game outgrows that, move the large files or the whole site to a host with a bigger allowance.

**Weekly table.** The browser sends the design, never the score. The service runs the same code and works out the points
itself, which stops most cheating. No email address or other personal detail is kept.

- **Nothing is lost on the way.** A delivered motor goes on a waiting list in the browser first (`waiting.ts`). It leaves the list only when the
  service has taken it or says never. The page tries again every 15 minutes until the week is over, and “This week” names what will never be taken.
- **What the service answers.** Status 400 means never, everything else means later. The site and the service are published apart. If the page is
  newer, with a higher `GENERATOR` or a material that the service does not know, the motor waits. A page that is older is told to load again. So
  publish the service whenever the page is published.
- **Names.** `service/src/names.ts` refuses obscene names, with a short list of its own for moved letters and a list of exceptions. Names that look
  alike count as one. Greek letters may stand as symbols. The owner hides the rest by hand (`service/README.md`). A refused name stops no motor, and
  a company on the books keeps its name until the table takes a new one.
- **How long things stay.** A company without results goes after a week, results after five weeks, the host's backups after 30 days.
- **Limits.** 60 calls in ten minutes for each address (IPv6 by its /64). The service sends 200 rows; the page shows 50 and the player's own.

**No code from other hosts.** `tests/outside.test.ts` holds that no page of the site loads a script, a frame, a style sheet or a module from another host.

**Visits.** A small count of the visits of the last seven days at the foot of each page, by GoatCounter, without cookies. It
is off until its site code stands in `src/data/visits.ts`.

## Content boundaries

The missile setting needs more care than a civil one, because this is a public site.

- Customers are invented, with their own names and logos. Nothing copies a real company's branding or implies a link.
- Contracts stop at the motor: no warheads, guidance, targets or use in combat, and no figures from a real missile.
- Propellants are invented, with textbook-level properties. No ingredients, mixing, curing or igniter detail.
- The rules in `CONTRIBUTING.md` still apply: nothing from an employer or customer, and nothing export-controlled.
- **Before public release:** anyone on the project who works in the defence industry should clear it with their employer
  and an export control officer.

## Build order

Each step ends with something to play or look at, and a reason to stop if it is not good enough.

| Step | Build | Finished when |
|---|---|---|
| 0. Look test | One motor in the studio and one firing at night | It looks stunning and runs smoothly on your PC |
| 1. Physics core | Motor model, failure sequence, cost, lead time, scoring; no graphics | The sample contract can be won and lost from tests |
| 2. Design bench | Feature tree, handles, section view, live curves | You can design a motor without instructions |
| 3. Analysis | Both solvers and the Structure, Thermal and Flow views | Results match hand calculations |
| 4. Make, fire, debrief | Processes, inspection, firing, failures, replay, score | **First complete contract: engineers play it** |
| 5. Contracts | Generator, difficulty levels, more materials and routes | Thousands of random contracts all have a solution |
| 6. Campaign | Hand-made contracts and links to the pages | Each phase has its contract |
| 7. Weekly table | The service and share card | Scores are checked by the service |

### What it holds now

The page is `/game/`, reached from the flame icon beside the star map. Search engines are asked to skip it, and it is not
in the sitemap. To run it here: `npm run dev`, then `http://localhost:4321/game/`.

| File in `src/lib/game/` | Holds |
|---|---|
| `motor.ts`, `chamber.ts`, `portburn.ts` | Motor design, firing with erosive burning, throat wear, defects, resonance |
| `stock.ts` | 21 case materials, 6 insulations, 9 throat inserts, 6 exit cones, 7 closures, 7 O-ring rubbers and twelve invented propellants. A test compares the values with the site's library, and a number that the library does not give is marked as a game value |
| `outline.ts`, `mass.ts` | The outline of every part. The picture, the mass and the mesh all use it |
| `heat.ts` | Temperatures of the case and the nozzle, in the burn and for 300 s or more after it |
| `fem.ts`, `shell.ts` | The finite-element model of the case, domes and closure |
| `cfd.ts`, `exhaust.ts` | The flow solver for the nozzle and the jet; smoke and noise |
| `make.ts`, `plan.ts`, `cost.ts`, `making.ts` | Routes, inspections, hidden flaws, proof test; the batch, its bill and its days; what the Make tab shows |
| `contract.ts`, `orders.ts`, `score.ts`, `career.ts`, `desk.ts` | The lines of an order and their checks; the generator; the score; the career; the designs kept for each order |
| `results.ts`, `repair.ts`, `words.ts` | Every result with its meaning and working; why a case burst and what would mend it; the explained words |
| `lessons.ts`, `view.ts`, `link.ts` | The lessons, camera places, the link that holds a design |
| `helper.ts` | The design helper: from what a motor should do to at most five drafts that differ. It sizes them with `sizeMotor`, as the orders are, and checks them with `review` |
| `helpdeep.ts` | The helper's search on paper, used when none of the first plain drafts meets every line. Paper only chooses: `sizeMotor` and `review` decide. Another diameter is named only after a motor of it has passed |
| `borescope.ts` | What a look into the port finds in this motor, and whether it pays (4 of 1,000 motors, a game value) |
| `failures.ts`, `src/game/failcard.ts` | Six lost motors to investigate: each a good motor with four changes, one of them wrong. The closed files stand in `refdb-motor-failures` |
| `flamelamp.ts`, `fireball.ts`, `around.ts`, `src/game/rain.ts` | The flame as a lamp for the wood, the fire of a burst, smoke round things, rain |
| `options.ts`, `nozzleset.ts`, `nozzlepath.ts`, `pins.ts`, `templates.ts` | The choices of the motor with their prices, several nozzles, the bell and the tube, the pinned joint, the motors to start from |
| `company.ts`, `league.ts` | The player's company and its books; the rules of the weekly table, which the service runs too |
| `naming.ts`, `mark.ts`, `signs.ts`, `livery.ts` | Names that people type; the logo as data and the layers to draw; its symbols; where name and logo stand on a motor |
| `mount.ts`, `mountwords.ts` | How the charge is held in the case, and the words for it |
| `depth.ts` | What Simple shows of the properties, with a line for each row; what is set beyond it; what a lesson or an order needs. The switch itself is `src/game/depth.ts` |
| `span.ts`, `site.ts` | The two ends of the sandbox: the rules for motors under 80 mm and over 400 mm, the steps and the smallest sizes; the place on the range for a motor of each size, and when the figure of a person shows by itself |
| `free.ts`, `grid.ts`, `freemake.ts`, `freewords.ts` | A charge in pieces, a rod in a tube or a bundle of sticks: where each piece stands and what is left of it; the grid that holds it; tools, work, days and flaws; the words for it |
| `handport.ts` | The rules of the drawing board: points in order and in range, snapping, undo, shapes to start from, the live numbers, why a shape burns level |
| `threemf.ts`, `stl.ts` | The files for a 3D printer: 3MF with colours, binary STL; the zip writer |
| `brep.ts` | Solids with true faces: outlines turned about the axis, layers along it, smooth lines |
| `step.ts` | Writes them as a STEP assembly (AP214). Checked with OpenCascade on 490 motors |
| `missions.ts`, `campaign.ts` | The nine orders of the campaign; what the debrief says about the decision on which each one turned |
| `sure.ts`, `apart.ts`, `sweep.ts` | How sure each result is; where a firing and its prediction part; the motor from its coldest to its hottest day |
| `sheet.ts`, `drawing.ts`, `files.ts` | The data sheet, its drawing to scale, the tables that can be saved |
| `ownmix.ts`, `ashby.ts` | A propellant with the player's own numbers; the options of a list as points on a chart |
| `radiate.ts`, `nozzleread.ts`, `scatter.ts`, `tone.ts`, `seen.ts`, `leftover.ts` | Glow and emissivity, reading the nozzle's temperatures, light in smoke and haze, the tone curve, the camera of the range, what a firing leaves behind |
| `works.ts` | The numbers behind "How a motor works", from the functions of the bench |
| `path.ts`, `figureof.ts`, `scenery.ts` | What the strip says at each moment; which word has which picture; the shapes of charge, flame and gas for the drawings |
| `study.ts` | A design study: the sizes and results that can be run through, each step, the best that passes, contour lines and bars |
| `duel.ts`, `pack.ts` | What a duel holds and who may see what; a short link that holds two motors |
| `waiting.ts` | Motors on their way to the weekly table, until the service has taken them or says that it never will |

| File in `src/game/` | Holds |
|---|---|
| `looktest.ts` | The page: tabs, quality levels, chart, sensors, the firing |
| `panel.ts`, `makepage.ts`, `board.ts`, `rack.ts` | The Design pane, the Make tab, the contract board, the batch with its debrief |
| `report.ts`, `learn.ts`, `words.ts` | Results and Compare, the lessons, the small ? |
| `opening.ts`, `path.ts`, `guide.ts`, `tips.ts`, `scored.ts` | The film of a first visit, the strip that says what to do now, the tour, the hints that come once, how it is scored |
| `howto.ts`, `works.ts`, `scenes/how.ts`, `scenes/works.ts`, `scenes/how-kit.ts` | The window behind Guide, the frame of the six pictures, the films of the chapters, the six pictures, the pens they share |
| `scene.ts`, `figures.ts` | The sheet, the pens and the player of every animated drawing; the small pictures beside the words |
| `picker.ts`, `cross.ts`, `find.ts`, `start.ts`, `saved.ts`, `compare.ts` | The list of options tried live, the section, the search, the window to start from, saved designs, the comparison |
| `helper.ts`, `helper.worker.ts` | The design helper in that window: its form, its drafts, and the search beside the page |
| `company.ts`, `league.ts`, `past.ts` | The company's windows and papers, the weekly table, its weeks that are over and their motors |
| `maker.ts`, `logo.ts`, `livery.ts` | The window that makes a logo; the logo as SVG and on a canvas; name and logo on the motors and the boards |
| `steps.ts`, `kept.ts` | Long building work in steps: the range is made while the player rests at the bench, and long loops stand in functions of their own, or they are slow. The order on the desk as worked out, kept for the same build only |
| `online.ts` | How many people have the game open now, counted by the service |
| `study.ts`, `studyrun.ts`, `studydraw.ts`, `study.worker.ts` | The window of the design study, its workers, its plots |
| `duel.ts` | The pages of a duel: the challenge, the invitation, the report of both motors |
| `sketcher.ts` | The window "Draw the port": the section with one arm picked out, its points, the burn in steps, the numbers against the motor on the bench |
| `freemesh.ts`, `freeprint.ts` | The skins of a rod and of sticks, moved with the flame; their pieces and holders in the display model |
| `figure.ts`, `site.ts` | The figure of a person that shows how large a motor is; the thrust block, the bench and the lamps of the range for very small and very large motors |
| `print.ts`, `printbox.ts`, `cad.ts` | The motor as a display model, never above half size, as 3MF, STL or STEP, behind a small button by the summary; `cad.ts` loads only for STEP |
| `studio.ts`, `geometry.ts`, `chargemesh.ts`, `materials.ts`, `joints.ts`, `stress.ts`, `views.ts`, `shape.ts`, `callouts.ts` | The bench, the 3D motor and its textures, the stress view, the infrared, ultraviolet and UV-lamp views, handles and labels |
| `range.ts`, `ground.ts`, `stand.ts`, `smoke.ts`, `plume.ts`, `particles.ts` | The range, the stand, and what comes out of the motor |
| `campaign.ts`, `overtemp.ts`, `datasheet.ts`, `savefile.ts` | The campaign's list and debrief, the page Temperature, the data sheet to print, saving a file |
| `pickchart.ts`, `mixes.ts` | The chart of the picker, the player's own propellants |
| `air.ts`, `firelight.ts`, `shade.ts`, `bloom.ts`, `leftover.ts` | Light in the air, the flame as a lamp, shade close to things, the glow round bright parts, soot and leaves |
| `sound.ts`, `sound/*` (numbers in `src/lib/game/acoustics.ts`) | The firing, the siren, the place, the small sounds of the page |
| `flow.worker.ts`, `orders.worker.ts` | Solving the flow and making the orders beside the page |
| `camera.ts`, `icons.ts`, `dom.ts`, `flow.ts`, `flowpanel.ts`, `insidepanel.ts` | Camera, icons, small helpers, the panels beside the range |

- **Learn:** twenty-two lessons at the bench, from the throat and the port to throat wear read from the trace, which check finds what, size, a wide cone at sea level, and the chain of steps that sets the date. Each opens a motor with a fault in the sandbox and measures the goals while the player
  works. The player's own design is kept and comes back.
- **Full results:** each number opens to its meaning, its working and the page of the site. Then the losses, from a perfect
  nozzle at the peak pressure down to this motor; what 5% more on each size does; and up to four of 24 saved designs side by
  side on one chart. In a contract the margins stay hidden until the design is checked. The main numbers carry a ±, two standard
  deviations, and say what it comes from and which test would make it smaller.
- **Temperature:** peak pressure, thrust, action time and impulse from the coldest to the hottest day, with the limits of the order.
- **Test report:** what the gauges read in a firing, where it parts from the prediction and why, one step for each reason.
- **Data sheet:** two printed pages with a drawing to scale, the parts and their masses, the performance and the lines of the order. It says
  that nothing on it was measured on a real motor or is a design to build from. Traces and results can be saved as tables (CSV).
- **Charge:** one to eight segments, with no, one or two burning ends on each. The gaps leave the insulation bare from the
  start, and the heat model takes that into account. The resonance and the gas speed still use one port.
- **Ways to build it:** a second port shape at the nozzle end, grooves, a tapered core, open or rounded star tips, zones of insulation,
  bolts, a thread or a row of pins, one to six nozzles, a nozzle inside the case, a bell, a slim tail tube, and the materials
  of every part. Each choice opens a list that tries an option live on the motor and says what it costs. The
  materials and the propellants also stand on a chart with two axes that the player picks, among them the mass and the cost of this motor with
  each. A search over many orders holds that none always wins. Left out: a ring joint.
- **A charge in pieces:** a rod in a tube, or a bundle of up to seven sticks, between a grid at the nozzle and a spider in front. The gas passes the bare wall through the
  room that the sticks leave, so it wears the insulation there as it does at the ends. Sticks are made beside the cases. A stick can crack but has no bond to fail, and only
  the cracked one is made again. The sizes and the price of the grid are game values; its strength, its heating and its loss of pressure are not worked out, and the page says so.
- **Drawing board:** the player draws one half of an arm of the port, and the rest is its mirror image. The window opens from the choice "Port shape", the section, the pencil
  on the charge and the search. It shows the flame fronts, the burning edge and the thrust while a point moves, and says why the shape burns level or not: the round parts gain
  edge, the ridges between the arms lose it, and at the end the flame runs once round the case. The price and the days of a drawn core are game values (`HAND` in `cost.ts`).
- **Simple and Expert:** a switch over the properties. Simple shows the twelve or so rows that decide most of a motor, each with a line on what it does; which ones was
  measured (`depth.ts`). What a motor has set beyond them stands there by name, and what a lesson, an order or the search needs gets its row. Expert shows everything. A new visitor
  starts in Simple, whoever has played before in Expert. The motor, the check, links and Undo know nothing of the switch.
- **How the charge is held:** cast in the case; loose in a sleeve of its own, with a gap round it, between two rings; or potted, with a soft filler round it. The
  last two are made beside the case, so they save days and lose propellant. What they do to heat, cracks, inspection, cost and days are game values (`HOLD` in
  `mount.ts`), and the page says so. What the rings, the filler or the bond have to carry is not worked out.
- **Look:** nine paints, and a name for the motor. The name and the logo of the company stand on the case, straight on the paint, on a
  plate where the metal is bare, or on a band in the company's colour. The motor's own name stands under them in small.
- **Contract:** the lines of the order, checked with their working on demand. The customer sets the diameter; the shape, the
  materials, the closure, the propellant and the making are the player's. Each order keeps its own design and its own locked call.
- **Make:** route of the case (rolled and welded, flow formed, from bar, wound), its inspection, a proof test, the inspection of the
  charge. The page shows cost, days and motors lost for each choice, the wall with the flaw that is found and the flaw that
  bursts it, and the schedule with its longest path.
- **Batch:** every motor of the order is fired at its own temperature and stands in a rack with its result. A lost motor opens to its
  story: what broke, which decision let it through, what would have found it, and the page about it. Any motor can be watched in 3D.
- **Failure:** a burst is a body of fire that cools, darkens, rolls up and lights the range until it is out (`fireball.ts`). It plays in slow motion, the picture turns grey and "Motor lost" appears with the time and the pressure. The card
  that follows says why.
- **Sandbox:** everything can be changed. Size: case diameter 40 to 1,000 mm and charge length; the nozzle can follow, to
  keep the pressure. A figure of a person beside the motor says how large it is. Fifteen ready-made motors show what can be built. Handles on the motor change its shape by dragging: diameter, length, dome, throat, exit and cone.
  The contract has every handle but the diameter. A design sent there from another diameter is scaled, and its charge gets
  the length that holds the same propellant. Case: sixteen metals and five wound composites, wall, dome depth,
  a bolted or threaded closure, number, size and class of the bolts. Materials of the insulation (6), throat (9), cone (6), closures (7)
  and O-ring (7). Twelve invented propellants, described by performance numbers only. Each number can be changed, and the set can be
  kept under a name of the player's own, at most twelve in this browser. It travels with a saved design and a link. Contracts and the weekly
  table allow only the listed ones. On the range: temperature, cracks, a flaw in the case, wear, time of day, wind, humidity. A random design, and a link that holds
  the design.
- **Studio layers:** stress, burn map, 1D flow (Mach number, temperature, pressure), throat wear drawn larger than it is, as many times as fits (the page says how many),
  infrared, sensors, and a UV lamp with penetrant.
- **Computed:** burn-back, pressure, thrust, hoop stress, burst of the tube, the domes and the closure (the weakest goes
  first), mass of the parts as drawn, throat wear, Mach number, the temperatures of the case
  tube and the nozzle, the flow in the nozzle and the jet (below), smoke and loudness.
- **Flow in the firing:** solved for the player's nozzle at up to about eight chamber pressures, one after the other in a
  background worker, about 3 s each on the machine used here. The flame, its bright cells and the false-colour section are
  drawn from it. The tests hold the thrust coefficient to 1.5% of 1D theory and the shock spacing to 15% of Prandtl and
  Pack. Left out: boundary layer, separation (below 0.4 of the outside pressure the last case is held), burning in the
  air, particle drag, throat wear.
- **CFD view:** in the camera menu, or by its button: Mach number, pressure in the jet, pressure from the chamber to the
  jet (log scale), temperature or share of exhaust, drawn over the motor and the jet. The pointer reads the values. After the burn this view, the
  pressure and the resonance hold the moment of the highest pressure, with the charge as it was then.
- **Section on the range:** the motor comes to the stand whole, with the name of its maker on it, and the page remembers who likes it open. It is cut on the upright plane, and stays cut through the firing and the replay. The
  charge burns back in it. The space inside shows the hot gas (drawn), the pressure, or a resonance.
- **Traces:** pressure and thrust against time, with the prediction at 20 °C dashed and the prediction at the chosen
  temperature dotted. Pointing reads a value, and a finished trace can be saved as CSV. The thrust is one-dimensional.
  At a low pressure the jet leaves the wall of the cone (Kalt and Badal, in NASA SP-8039), and it pushes until the pressure is that outside.
- **Conditioning:** every motor can be fired from −60 to 80 °C. The burn rate changes by the temperature coefficient of
  the propellant; the strength of the charge and of the case does not change. A contract starts at the temperature that
  the customer asks for, and its prediction at that temperature is not drawn, because calling it is the game.
- **Pressure in the chamber:** gas added evenly along a port of constant area, no friction, then isentropic to the throat
  (the model of the erosive burning page). The front of a tight port sees more than the nozzle. The case is checked at the
  front pressure, and the charge burns faster where the gas is fast (erosive burning).
  The flat ends of segments burn at the rate of still gas, because hardly any gas streams over them (until version 4 of the orders
  they burned as fast as the bore, 3 to 6% too much pressure at ignition). The thicker insulation of two takes its room from the gas.
  The march stops a hair before each length of the charge burns out (3 parts in 10,000 of the web), so a pressure that rises to the end
  is read at its top, within 0.05%. Until version 6 of the orders the last frame with all of the charge alight could lie a step of the
  table earlier: a round bore that burns out all at once peaked up to 1.2% low. The very last frame lies where the rest of the charge has burned
  (`restOf` in `portburn.ts`). Until version 7 of the orders it could be a whole step of the table late, which moved the total time and the heat that follows
  it. Over 1,000 firings the end is now off by 0.02% at the median and 0.2% in 95 of 100, where it was 0.19% and 0.49% (measured against steps 16 times as fine).
  Every length of a charge burns with its own port, also where the numbers of arms differ (five arms drawn by hand before seven slots): between
  every two axes each port takes its own slice (`frontHere` in `grain3d.ts`, and `ringsOf` in `heat.ts` for the case). Until 26 December 2026 the smaller
  sector was used for both, so the length with fewer arms had a wrong area: in the 3 of 180 random motors with two numbers the peak read 1.2, 1.5 and 35% high,
  and the impulse 1.8% and 0.2% high and 12% low. Only a hand-drawn port with a star or slots behind it can be such a charge, and the button Random gives one now and
  then. No order, rival, lesson or template has one, so the orders stay at version 6, and every other motor is the same to the last bit. Its burn-back takes about four times as long (0.1 to 0.6 s, and 2 s with
  a smooth line). The first arm of both ports always points up: one port cannot be turned against the other.
- **Resonance:** the three first waves along the chamber, with the real lengths and port area, and 1T, 2T and 1R for a round
  port of the same area. Linear growth: fed by the burning surface with a two-parameter response function (A = 14,
  B = 0.8, the same for every propellant), lost at a short nozzle, in flow turning and to particles of one size. The
  player can change the strength of the response and the size of the particles. It is an estimate, and it does not
  change the firing. The wave is drawn at full size and slowed down.
- **Smoke:** particles from the propellant, droplets in air above 50% humidity, and soot from the charred insulation. The
  shares of each propellant are game values. The optical depth across the jet sets how much the drawn smoke hides.
- **Loudness:** 0.5% of the power of the jet as sound, spread over hard ground, with a lobe at 50° from the jet and the
  loudest pitch at a Strouhal number of 0.02. Good to about 5 dB. It also drives the sound. Beside the motor the loudest pitch is up to 1.6 times higher than down the range (game value).
  The noise of the jet is made at 75, 300 and 1,200 Hz and the nearest is played, so that a big motor keeps its shocks. A larger motor is played louder: about 8 LU from 40 mm to a metre.
  The siren stands 1 LU under a firing of 200 mm and 3 LU under one of a metre.
- **Drawn only:** the streaks and tongues of the flame, the lumps of the smoke, the rooms behind the windows, soot, baked concrete, blown leaves and the bending of the trees, the ragged edge of the plume and the heat where it burns with the air, the drift of the smoke, the exhaust and the ground in infrared, all of the ultraviolet view,
  the debris, and the O-ring, which only has its usual temperature range as a remark.
- **Simple checks:** a dome flatter than 2:1 loses strength in proportion (membrane theory); bolts in tension, and a thread by
  its shear and by the ring round it (net section), without bending, prying or preload; a wound case as one strength from netting
  analysis. The stress view adds bending and prying, and takes no points.
- **Heat:** the motor starts at the temperature of its conditioning, and an order judges the case on its hottest day, at the
  hotter of two places: behind the charge, and at the ends, where the insulation is bare from ignition. The insulation wears
  at the rate of the material library, a quarter of it along the tube (illustrative). Insulation behind the charge meets the
  flame in the last 2% of the burn at the latest (a game value), and then the chamber empties.
- **The two ends** are solved apart since version 7 of the orders, and the hotter one counts. At the nozzle end the gas is faster: by the law of the film
  the heat and the wear there are 1.07 to 1.35 times those at the front. The case there is 1 to 3 °C hotter in most motors. In a very long burn it is the
  cooler end by a degree or two, because what wears away takes its heat along. A thickness of its own for that end is in Expert only (`aftInsulation`);
  without it that end is as thick as the front.
- **The glow of the gas** (`CLOUD` in `heat.ts`, since version 7). Emissivity 1 − exp(−3.47 × (share of particles + 0.1) × mean pressure in MPa × bore in m),
  a form of NASA SP-8093 (pp. 34 and 35). It gives 0.80 in the sample motor, the value that the nozzle page takes, so the sample motor stays as it was. Only the
  difference to it counts: film × (h + ε·R) ÷ (h + 0.8·R), with h the film of the flow and R that of a black cloud above a char at 1,500 K. The wear goes with
  the heat. A clean propellant in a small chamber gets about half the heat of the sample motor's gas, and a smoky one in a wide chamber a fifth more. In the nozzle it counts in front of
  the throat only, below about Mach 0.8. The 0.1 for the gas itself is our estimate. Neither is checked against a firing: the free temperature readings
  that we found (NASA TN D-3428, fig. 7) lie behind a throat, where the glow does not count.
- **Motors of one drawing** do not hold the heat back equally well: ± 10% (two standard deviations, a game value). One standard deviation of the temperature that the
  case gains is then about 6%, or 5 to 7 °C. A case that stays 10% under its limit on the hottest day is hardly ever lost to heat (0.1% of the motors at the most), at 3% under
  it 1 to 4% are, and at the limit itself 4 to 10%; where all motors of an order are fired on the same hot day it is 5, 25 and 40%. The advice asks for the 10% (`CALM` in `score.ts`).
  The scatter of the burn rate, 1%, is split: 0.8 of it is that of the lot, which a batch shares, and 0.6 that of the motor (the squares add up to 1).
- **Left out of the heat model:** conduction along the wall (it would blur the hot stripes and bands), and the heat that charring absorbs.
  The outside of the case is always in air at 20 °C.
- **Infrared on the range:** the full scale is for the flame. A second after burnout the camera goes to the scale of the case by itself, unless the player has set the scale. The table of the graphics card holds two
  numbers for each place (now, and the hottest so far), so anything else reads `field.nozzle` or `field.at()` (`tests/game-soak.test.ts`).
- **People** (`src/game/crew.ts`, `people.ts`, rules in `src/lib/game/crew.ts`): plain figures without faces at the range and in the hall, seeded per firing and per visit, so `#still` pictures stay the same. Everybody is inside and the doors are shut before ignition; a joke that does not fit the count is left out. In the hall one or two are silly at a time, never in front of the station, and nobody is in the X-ray room while it is on. They are off until the player turns on "People in the scene" in Settings (`refdb-motor-people`); with reduced motion they walk in and nobody clowns.
- **The people's acts:** they are dealt anew at each visit and firing: 71 short acts, rare among plain work, by weather, hour and result. `refdb-motor-acts` keeps the last 24, so none comes twice in a row. Acts: `skits.ts`; dealing: `deal.ts`; engine: `stage.ts`. The middle of the hall has things to work at (`isles.ts`), placed where no station view has them before its machine. They go with the switch, and so does the cat.
- **People on or off:** somebody new starts with the people on (the owner's wish of 29 December 2026); a browser that had the game open before and never used the switch keeps them off; "People in the scene" in Settings decides after that.
- **How many people, and how they leave:** at the range 2 (phone) / 3 / 3 / 4 / 4 by quality, in the middle of the hall 3 / 4 / 5 / 6 / 7: they make the scene a little more alive, no more. When the motor lights, nobody is in the yard. The panic is a cartoon (`toon.ts`): a star jump, legs that whirl on the spot, six runs (`LEGS`), and in a firing at most one big gag (`exits.ts`; the jet pack in about one firing of ten, never twice in a row) and one small one (`SMALL`). It is only drawn: `crew.ts` settles where they are and when they are inside. The calm walk has none of it (the system's reduced motion together with “less shake and flash”). `tests/game-cartoon.test.ts`; `DEALS=6 FROM=1000` for a long run. In infrared people are warm (`WARM` in `crew.ts`); before ignition, with people out, the scale is 0–50 °C (`coolSpan`), unless the player has set one.
- **The exhaust follows the numbers.** The flame is as long as the solved jet, to an exhaust share of 0.355 on its axis (`reachOf`), at most 88 exit radii. The second flame lights between 850 and 1,250 K at the exit (an estimate, `flameOf`); below that the pane says why the flame is faint. Loudness: core and pitch from the fully expanded jet (NASA SP-8072 §2.1.4); air below 0.02 MPa counts as 0.02; the safe distance and the words are in dBA (third-octave bands, ISO 9613-1 air loss, A curve; the spectrum's shape is assumed). The exhaust in infrared is the band formula with a layer emissivity of 1 − exp(−(40 × particle share + 0.6) m²/kg × density × thickness), game values. Smoke rises by Briggs's law from the motor's heat flow, capped at 9 m/s, still air counting as 3 m/s; a bank of at most 150 parcels stays for 45–75 s with a last puff, and is cleared for the next firing, the heat soak and the sensor views.
- **Resonance is out of the way** (the owner's decision of 26 December 2026): Expert only, folded and last in the range's right pane; no lesson, contract, hint, Guide chapter, strip or news names it. Its physics is unchanged.
- **The sound of the jet:** its noise has the spectrum of NASA SP-8072 (fig. 5); at least a third of it is torn, in bunches for small motors; the pitch is held as the thrust dies; bass below 170 Hz stays in the middle.
- **The count and the places:** a horn sounds at T−3, −2 and −1. Rain has two sides, gusts and single drops. Bench and hall have a room tone (`src/game/sound/hall.ts`) with the machine that works (`Station.works`).
- **Volumes and devices:** a first visit starts at 100/100/90/75; stored volumes are kept. On an iPhone the audio session is "playback" while the sound is on, so that the silent switch does not mute the game. Things that move are heard through `sound.thing(name, distance, pan)`; an unknown name is silent.
- **Two young routes for the case:** printed in a powder bed (`lpbf`, up to 380 mm) and wire arc deposited, then turned (`waam`, from 200 mm), with a CT scan (printed cases only) and hot isostatic pressing. Open in the drawn orders whose customer takes such a case, the special contracts, the lessons and the sandbox; not in the campaign, where Make says so and the service refuses such a motor. Every flaw rate, strength factor, price and day of them is a game value, and the page says that no public data on printed motor cases were found.
- **The first motors of a new design** (kind `first` in `orders.ts`, customer Larkmoor Shed): one to three motors of 110 to 200 mm, and the date counts 55%. One drawn order in twelve is of this kind; it has a stream of its own, so no other code changed its kind. A search over every metal and route with everything sized anew (200 orders, on the joined physics of version 7): the printed case is best in 32%, the deposited one in 14%, a usual one in 54% (always turned from bar). In 79 of the 200 the two are within 3 points. At 110 to 140 mm the print wins 5 in 10, at 150 to 170 mm 4 in 10, at 180 to 190 mm 1 in 4, and at 200 mm the deposited case nearly always; with one motor an added case wins 6 in 10, with two 5 in 10, with three 1 in 3. Before throat wear and the heat scatter came in, the shares were 28, 15 and 58%: the scatter costs the usual cases a little more, most of all where the insulation is sized close to the limit. With four motors or more the print was best in no drawn order (searched before the join).
- **Who takes a printed or deposited case:** `Order.noPrint`. Kinds near whose motors people stand, or in which nothing may fail (cold store, long burn, endurance), and every order for a case of 1.6 or more, refuse. The card, the letter and Make say it in one sentence with the reason (`printOf` in `contractwords.ts`); Make shows a refused route closed; `addedOpen` in `contract.ts` is the one rule for Study, helper, duel and service. The rival never prints, so its motor always passes. The nine and the demonstration say nothing and are made as before.
- **A contract for one motor:** the one may not be lost (`mayLose`), and the warning that a batch may come back begins at a chance of one in four, as for larger batches (`tooMany` in `score.ts`).
- **Contracts outside the nine** stand in `SPECIALS` (`missions.ts`), and all ask when a case is best 3D-printed: x-1, two small motors against the clock (the print wins); x-2, one motor of 600 mm (the deposited case wins, because rings and tools take months); x-3, twenty-four small motors (the first draft is printed and loses to a turned one). Each has a motor of the chief engineer, and the report says what the contract showed (`debriefOfSpecial` in `campaign.ts`). `tests/game-added.test.ts` holds both routes, `tests/game-first.test.ts` the orders.
- **Things round the stand** (`src/game/props/`, places and times in `src/lib/game/props.ts`): the barrier, flag, beacon, trolley, hoist, tripods, van, blast wall and birds are registered by one import in `looktest.ts`. Low and phones leave the small things out whole. Their sounds are asked for with `propCue` (`cue.ts` says what each is like).
- **Corner machines and the crane of the hall:** a new machine goes into `CORNERS` in `hall/corners.ts` (printer, wire arc cell, scanner, hot press: the stations `lpbf`, `waam`, `ct`, `hip`); `apart` keeps neighbours out of each other. `hall/drive.ts` gives every station `work(part)`, its anchors and `swap`. The crane's trips are in `src/lib/game/hallcrane.ts`.
- **The picture while a motor burns:** it has the window; each seat has its own exposure (`seen.ts`), and Auto stays wide for 4 s after burn-out (`theatre.ts`). Side and the faces of the cube are elevations through a long lens (`camera.ts`); the infrared view has a spot meter (`spot.ts`). Rain far off is a curtain in the lit air, at High and Ultra only (`air.ts`); a wreck smokes for 26 s (`fireball.ts`). The flame of the film and the Guide is worked out once as eight pictures (`jetdraw.ts`); Low smooths edges on touch screens only (`smoothed` in `view.ts`).
- **To decide:** the day graded like a photograph, `DAY_GRADE` in `seen.ts`, off until the owner has compared the pair.
- **The film of “Play the plan”:** its story and captions are in `src/lib/game/film.ts`, the scenes on the stage in `src/game/hall/film/`, its sound cues in `src/lib/game/filmcues.ts`. A new scene is an entry in `filmOf` plus an act in `ACTS`, or a station with `done` or `film`. Captions: one short sentence, no trade words. The charge is only ever a drawing of the result, with “This is done in another building”.
- **The company's logo** (`src/lib/game/mark.ts`; the maker is `src/game/maker.ts`, loaded when it is opened): in `src/lib/game`, `lockup.ts` sets the name with the emblem, `styles.ts` makes the suggestions, `signwords.ts` is the search; in `src/game`, `outlines.ts` makes the downloads (SVG with outlined letters, PNG), `mockups.ts` the sign and crate pictures. New fields of a logo are optional, and the first nine always hold a look that older pages and an older service can draw. The service knows every field and its values: a new one goes out with the service first, then the page. `tests/game-lockup.test.ts`.
- **After the whole-game review of 30 December 2026** (three reviews: `new`, `ease`, `design`; what they found and what was built is in the commits of 31 December):
  - *The board* (`src/lib/game/home.ts`: `placeOf`, `folded`, `CHIEFS`, `sumOf`, `closingOf`, `goalOf`, `partsOf`): four pages, Contracts, Campaign, Company, Community; every contract a row that opens in place; Company says where the player stands and holds Career, Achievements, Accounts, Workshop and This week as parts; older page names still lead to their part; the duel, the code box, the special contracts and the puzzle wait under "More" until three contracts are delivered; the campaign has a total against the chief engineers and a closing page, shown once (`refdb-motor-campaign-end`).
  - *Level 4* (`orders.ts`: `sharper`, `alsoMeets`, `expertOf`; `score.ts`: `isStrict`, `medalOf`, `strictSays`, `STRICT_RULES`; `workshop.ts`: `sameShop`): a rival that takes its own best plain case and checks; a lost motor keeps the medal at silver; platinum takes 94 points, the rival beaten on all four and no motor lost; bought machines do not count. Levels 1 to 3 draw and score as before. Aim, by the scripts in the scratch folder of the measuring run: a skilled search of 600 designs has a median near 80 and gold on half.
  - *Keeping work* (`lib/game/checks.ts` and `game/history.ts`, store `refdb-motor-checks`; `lib/game/companyfile.ts` and `game/companyfile.ts`; `game/swapcompany.ts` must stay the first import of the page; `lib/game/link.ts`: `Saved.from`, `Saved.at`; `game/backkey.ts`; `lib/game/keys.ts`; `game/chip.ts`): the company as a file, a history of checks per contract, Back on a phone, keys for regulars, money in the header.
  - *Understanding* (`versus.ts`, `scalebar.ts`: one scale with the rival at 50; `decided.ts` `DECISIONS`: a campaign contract names its one choice; `callrule.ts`: the rule in half per cents over the whole step, `madeSays`; `schools.ts`: lessons and campaign point to each other; `glossary.ts` `GAME_WORDS`; `near.ts`, `families.ts`, `linenames.ts`; `making.ts` `openInSimple`; `rangefold.ts`).
  - *The fly-off on the bench* (`flyoff.ts` `bench()` through the panel's `fly` hook; `starterOf`, `standingIn`, `enterKey` in `lib/game/flyoff.ts`), the call's sheet and what it says afterwards (`lib/game/callsaid.ts`), and what a shared motor answers (`lib/game/purpose.ts`); a motor that this week's class would take cannot be shared until the week is over.
  - *After a newcomer played that release* (31 December): a line met only just turns the foot amber and the next step is its row with a target, never "Go to Make" or "Deliver" (`advise.ts`, `path.ts`); one key sets two rows that trade the hottest place; the rival stands at 50 everywhere; on a phone − and + have a row of their own under the name, a held key runs on, and a row being changed keeps its place in Simple (`tests/game-stepkeys.test.ts`); notices wait at the end of a report on a phone.
  - Still to build from the reviews (wave 2): pay that follows difficulty and offers that cannot be dealt again without end, a first contract that does not lose money, machines that are felt at the cheap end, ranks that give something, named house firms as rivals and on the weekly table, things to buy that show, the puzzle of the day as a habit.
- **The fly-off's sound**: `sound.film` in `src/game/sound.ts`, its numbers in `FLIGHT` in `src/lib/game/acoustics.ts`; the scene asks through `ShowSound` in `flyoffscene.ts`; the rows `sting`, `thud` and `breath` are in the loudness plan. With less movement only the podium's knock is heard.
- **The weekly fly-off** (the owner's competition contract): rules in `src/lib/game/flyoff.ts` (class, flight, rivals, ranking, staging, rewards, store `refdb-motor-flyoff`), the page part in `src/game/flyoff.ts`, the cut scene in `src/game/flyoffscene.ts`, the service in `service/src/flyoff.ts` (`GET`/`POST /flyoff`, one table, no binding or migration). The full system is a plain test rocket flown for height; no weapon, target or payload in pictures or words. Rewards come only from `settle()`, after the week has ended; unlocks are the `opens` of the achievements `podium` and `champion`; the new rims are `laurel`, `stars`, `ribbon` in `mark.ts`. The cut scene borrows the range through `guests` in `range.ts` and `flyStage` in `looktest.ts`, in the game's own realistic look (the owner's choice of 30 December 2026).
- **Play, after a play-through as three players** (30 December 2026): `lib/game/path.ts` (`deliverBlue`, `metMoment`, `LANDING`, `blueInSandbox`, `keyToPress`): blue is always the next step, never "deliver" during a burn, and Ctrl + Enter presses it; `lib/game/helper.ts` (`draftFor`, `wantOf`): a draft for the bench's contract skips the sandbox; `lib/game/next.ts` (`onBench`, `rankAhead`, `medalAhead`); `lib/game/awards.ts` (`noteSpot`, `hotNow`): notices keep off the medal and the keys of small windows; `src/game/dom.ts` (`calmNow`, `countTo`) is asked by everything that moves; `src/game/sound/cue.ts` (`WANTED`, `STAND_IN`) names moments that still want a voice.
- **The mix** (30 December 2026): the loudness plan and its measure (BS.1770) are in `src/lib/game/loudness.ts`; `tests/game-mix.test.ts` holds every single sound inside its row. Wind and rain go through one bed in `sound/place.ts` that steps back 8 dB under a count and a firing (`UNDER`); drips after rain follow `wetter()`. A new small sound is a name in `Cue` (`sound/cue.ts`), a row in `CUES` (`sound.ts`) and a voice in `SOUNDS` (`sound/make.ts`). Waiting on the owner: `CHOICES` in `acoustics.ts` (the siren runs down or drops at ignition, the lost tune comic or grave, a phone's session playback or ambient); `sound.choose()` switches them, today's are the defaults.
- **Bounced light and wet ground** (30 December 2026): `src/lib/game/bounce.ts` (pure) and `src/game/bounce.ts` hold probes of bounced light for the range and the hall, worked out on change, never per frame; a bounce returns at most colour × light. `src/game/wetlook.ts` with the mirror in `ground.ts` draws streaks on wet ground; `shade.ts` has reflections of the screen (High and Ultra, below roughness 0.42); `wetter()` sets how wet things are, and a material that defines `OWN_WET` draws its own water. `EFFECTS` in `src/lib/game/bounce.ts` says which level has what; Low is unchanged. Speed on a real graphics card was not measured: Ultra at 5120×1440 in a night firing in rain is the case for the owner to try.
- **Key rings** (hidden, on the owner's wish, with the motor's 3D model: the second tab of the window that `printbox.ts` opens, loaded on demand; no pointer to it anywhere else): `src/lib/game/keyring.ts` (pure: label map → plate, lug, hole, print check, closed solids, 3MF and STL) and `src/game/keyring.ts` (canvas label map, 3D view, choices). Size is the longest side with the lug; plate 3 mm, 0.6 mm per colour, at most 4 colours; hole 4.5 mm, wall 2 mm, margin 2 mm; lines under 0.8 mm and gaps under 0.5 mm are reported; what is under 0.2 mm is left out.
- **Community:** rules in `src/lib/game/community.ts` and `communitycard.ts`, the page part in `src/game/community.ts` (tab in `board.ts`, credit line in `panel.ts` and `goback.ts`), the service in `service/src/community.ts`. Only the design, a name and the company's name and logo are sent; cards are drawn and worked out on the device. No chat and no free text beyond names (the owner, 29 December 2026). A motor for a contract of the running week cannot be shared until that week is over. Limits and hiding after reports as in `service/README.md`; no new binding, secret or migration. The service goes live first; against an old service the tab says "The community opens shortly."
- **Easter eggs:** the list in `src/lib/game/eggs.ts` (key, name, sentence, where); each hides in `src/game/eggs/`, registered in `index.ts` (`HIDES`), and every one ends in `tell` of `card.ts`, the only way to `found.ts`. Range eggs are built with the range (`props/yard.ts` → `eggs/range.ts`), workshop eggs when the welding station is first shown; none can be found from the siren until the range reopens, and no writer of reports or files can reach the folder (tested). The DashLabs lettering is paths only (`dashlogo.ts`: `DASH_LOOK` for the look, `PIECES` for the licks); the owner chose its look on 29 December 2026.
- **Achievements:** the list and its rules in `src/lib/game/awards.ts`, the patches in `src/lib/game/awardpatch.ts`, the page part in `src/game/awards.ts`; held ones are kept under `refdb-motor-awards`. A rule reads an existing store where there is one; otherwise `tally()` (`src/game/found.ts`) counts it where it happens. Held stays held. Hidden ones follow `EGGS` (`src/lib/game/eggs.ts`), and the two that name the 3D-print features are hidden as well. No points, no money, nothing in the share text or the weekly table; `opens` is kept for the competition.
- **The customers' logos** are drawn in `src/lib/game/brands.ts` (outlines of open typefaces, named in `public/licences.txt`) and shown by `src/game/brand.ts` and `stencil.ts` on the board, the order, the career, the accounts, duels, the crates and the stand. A new customer needs one there; `tests/game-brands.test.ts` holds it.
- **The machine hall** (`src/game/hall/`): Make opens on it. One station for each route, each inspection and the proof test, with a case of the player's diameter, length, wall and metal on it. It is built in steps when Make is
  first opened, and each machine shows fewer small parts with distance (`detail` in `kit.ts`). A new station goes into `MAKERS` in `scene.ts`. `src/lib/game/hallplan.ts` holds the places and how the
  bill is spread over the steps (game value). The motor with its wall and flaws is one switch away (`refdb-motor-hall`). The charge is not made in the hall, and the page says that this is done in another building.
- **Drawn in proportion:** what has no dimension of its own, such as the nozzle housing, grows with the diameter.
- **A drawn nozzle:** the way in, two radii at the throat and points on the wall, smooth or straight, kept as shares of length and radius (`src/lib/game/profile.ts`). It takes the place of the cone angle and the contour. The board solves the flow
  (`nozzleflow.ts`: a settled throat, then a march down the supersonic part), good to 0.3% of the push. It refuses walls over 45°, walls too flat at the throat, and a pressure that climbs to twice its lowest value (game value). A refused shape that comes by a link loses 15% of its push (game value).
  The bench still counts a straight cone by the formula, so a steep cone differs a little (20°: 3.0% against 3.4%), and the board says so. The film at the throat goes with the radius of the wall before it, (D/r)^0.1, and the wear goes with the film. Price (`DRAWN_CONE`, game values): the work of the cone × (1.6 + 0.1 a point + 0.4 if smooth), a gauge once a batch,
  and 6 days + 0.5 a point + 1 if smooth. The design helper and the advice never propose one. The points are shares of length and radius, so another throat or exit can put the first of them
  into the round behind the throat. Then the points go along with the end of that round (`followed`), on the bench and in a study; old designs, links and stores are never changed by it.
- **Design study** (`study.ts` in both folders, `studyrun.ts`, `studydraw.ts`): one size, two sizes as a map, the options of a list, and what moves a result. Every step is a real firing, check and plan with the
  functions of the bench. It runs only on its button, because it is the player's own check. The side that fails is always hatched or ticked, never told by colour alone. A line that a motor misses is never
  told with the step that would meet it. The rival's numbers are not shown. Open idea: a true carpet plot, with results as axes and lines of constant size.
- **Cost** uses library prices per kg, with game values for tools, waste, work, bolts and threads, inspection and propellant. The bill
  of the batch is scored, and the bench, the Make tab, the results and Compare all show the same cost of one motor.
- "Copy speed report" in Settings gives the frame rate and the graphics card.

### The wear of the throat (version 7 of the contracts)

The throat waits until its surface is hot, and then it wears. The model is `src/lib/game/erosion.ts`, the walls of the whole nozzle are in `liner.ts`. An estimate, good to a factor of 2 to 3 for a new size or exhaust. Short burns of graphite are the weak spot, because there the start counts most.

- **The wall** is heated in one dimension by the Bartz film. A metal or a graphite has the conductivity and the heat that it has when hot (a graphite conducts half as well at 1,700 °C and takes 2.4 times the heat of the library's room-temperature value). The cells move with the surface, so the colder material behind it has to be heated too. Within 3% of a mesh three times as fine.
- **Carbon** goes by its chemistry while it is cool and by the supply of oxidising gas once it is hot. **Silica and glass** go as the heat allows, once their surface lets go. **Metals** oxidise slowly and melt at their melting point. **Particles** freeze on a cool wall and strike a wall that faces the flow; none strike the throat.
- **Pressure:** where the supply sets the pace the wear goes with the pressure to the power 0.8, as the film does. Over a whole burn of graphite it is about 1.4, because a stronger film also heats the wall sooner. In throats so small that the boundary layer is not turbulent (about 6 to 19 mm at 7 MPa) the power is 1.85 (NTRS 19690030691, fig. 26).
- **Fitted once, not case by case:** the share of the supply that arrives, to three carbon phenolic throats; the heat that takes silica away, 8.1 MJ/kg; how fast bulk graphite reacts, twice the published dense graphite; tungsten and molybdenum; the frozen layer. All are game values.
- **“Wear starts”** means that the first 0.01 mm is gone.

The firings that it is checked against (`tests/game-erosion.test.ts`). “Not fitted” means that no number was set by it.

| Firing | Report | Published | Model |
| --- | --- | --- | --- |
| a. Graphite, 9 mm, 19 to 14.5 MPa, clean, 4 s. Not fitted alone | NTRS 20170005288, fig. 7 | starts at 0.5 s, 0.30 mm/s, 0.92 mm | 0.60 s, 0.34 mm/s, 1.09 mm |
| b. Graphite, 7.3 mm, 6.9 MPa falling, cool and clean, 28 s | NASA TN D-3428, table III | 0.77 mm, ends at 3.2 MPa | 0.51 mm, 4.2 MPa |
| b with dense graphite | the same | 0.24 mm | 0.31 mm |
| c. Graphite, 7.3 mm, hottest, many particles | the same | 1.02 mm, ends at 2.8 MPa | 0.68 mm, 3.5 MPa |
| c with dense graphite | the same | 0.46 mm | 0.52 mm |
| d. Graphite, 7.3 mm, particles, fewest oxidising gases | the same | no loss, a layer of 0.04 mm (0.13 on dense graphite) | 0.15 mm lost, a layer of 0.13 mm (0.16) |
| d with tungsten, with molybdenum | the same | layers of 0.23 to 0.27 and 0.23 mm | 0.19 and 0.19 mm |
| c with tungsten | the same | a layer of 0.12 to 0.15 mm | 0.13 mm |
| e. Carbon phenolic, 44 mm, 3.2 MPa, 33 s | NASA CR-72641 | 0.10 to 0.16 mm/s, entrance 0.06 to 0.15 | 0.15 and 0.12 mm/s |
| f. Silica phenolic, 36 mm, 3.1 MPa, 33 s | NASA CR-72641 | 0.40 to 0.46 mm/s, entrance 0.42 | 0.43 and 0.31 mm/s |
| g. Dense tungsten, 7.3 mm, 6.9 MPa, clean | NASA TN D-3428 | 0.09 mm in 13.5 s and 0.13 mm in 28 s; a billet with loose grains 0.67 mm | 0.11 mm |
| h. Molybdenum, 7.3 mm, hottest | the same | 1.24 mm | 0.73 mm |
| b with molybdenum | the same | none | 0.25 mm |
| i. Carbon phenolic, 1.80 m, 3.7 MPa, 114 s | NASA CR-72080, p. 32 | 0.156 mm/s (0.19 is the peak of a curve) | 0.138 mm/s |
| j. Carbon phenolic, 0.77 m, 3.6 MPa, 74 s | the same, p. 33 | 0.113 to 0.191 mm/s round the throat | 0.141 mm/s |
| k. Graphite phenolic, 0.96 m, 3.6 MPa, 109 s. Not fitted | the same, p. 34 | 0.130 mm/s | 0.140 mm/s |

The temperature 1.27 mm behind the throat of the small motor, in kelvin, measured and (model). NASA TN D-1658 and TN D-3428, fig. 7 of both:

| Insert and exhaust | 2.5 s | 5 s | 10 s | 15 s | 19 to 25 s |
| --- | --- | --- | --- | --- | --- |
| Graphite, b | 1,061 (1,088) | 1,344 (1,299) | 1,644 (1,594) | 1,716 (1,780) | |
| Molybdenum, b | 1,022 (895) | 1,255 (1,144) | 1,528 (1,525) | 1,666 (1,810) | 1,691 (1,987) |
| Molybdenum, d | 1,066 (804) | 1,322 (1,033) | 1,622 (1,417) | 1,839 (1,736) | 2,133 (2,186) |
| Dense graphite, d | 1,478 (963) | 1,866 (1,171) | 2,161 at 8.3 s (1,400) | | |
| Dense graphite, c | 2,255 (1,164) | | | | |
| Tungsten, c | 2,478 at 2.3 s (933) | | | | |

What the model does not do, and why it was left so:

- **The hottest exhaust (c) heated the wall three to four times as fast as the other two did at the same throat and pressure.** A separate sum in two dimensions, with the insert as it was drawn, needs a film of 0.8 to 1.3 times Bartz there, and of 0.3 to 0.5 in b and d. The hotter gas explains a factor of 1.4 of it, the depth nothing, and the figure is read right (the report itself draws the same conclusion from it). The published lines for a small throat give 0.3 to 0.4. No film that goes by size and pressure alone gives both, and a film for one exhaust would be tuning. The readings also clash with the layer of particles that the same report found on that tungsten at the end: nothing freezes on a wall that is hotter than the oxide melts.
- **In b and c the wear is fast in the first 5 to 10 s and then nearly stops, although the wall is hottest then.** No chemistry that only climbs with the temperature does that. The model has it the other way round, so only the totals can be compared.
- **The frozen layer** was there within seconds in d, and took 20 s to build up on tungsten in c. No simple law gives both. The model lets it grow slowly, up to 0.27 mm, and melts it when the wall is hot; in the report it is still there at the end.
- **The end of a long burn in a very small insert** comes out too hot, because heat also leaves lengthways there.
- Open: the frozen layer on small throats, a throat with a straight length, and the angle of the entrance (a film a quarter stronger before the throat would add 40% to the loss there and nothing at the throat).

## Next

Only the owner can give the site code of GoatCounter (`CODE` in `src/data/visits.ts`). The count of visits is off until then.

Not yet looked at: Firefox and Safari, a real phone, a slow laptop, a screen reader.

Ideas, not agreed: events in the middle of a contract (a late supplier, a part out of tolerance), a failure-investigation mode, drawing
sign-off.

Left out: a propellant whose rate hardly changes between two pressures. The site's functions for the port and the chamber, and the reduction of
the test record, all assume one power law.

## Risks

| Risk | What we do |
|---|---|
| The look falls short in a browser | Every round is looked at in pictures, and on a real graphics card |
| It feels like homework | Play-test it with real engineers |
| A failure feels unfair | Every failure has a visible cause and a page |
| One design always wins | A search over many orders counts which materials and routes win |
| Too much scope | Each round is finished, checked and live before the next one starts |

## Still to decide

1. Can the player fire a cheap development motor before the scored one? (Suggested: yes, at a cost in money and days.)
2. Which engineers will play-test it?

## Next batch, from 30 December 2026

In this order; each part goes live by itself when its tests pass.

1. **New name: "Rocket Engineer Simulator"** (the owner dropped the year on 29 December) on the page, the home page's button, link previews, reports, shared pictures and the docs. The address stays `/game/`, and saved companies stay.
2. **Key rings:** the player's logo as a 3D model to print at full size, from the logo maker. A live 3D picture; 40, 50 or 60 mm; a hole for the ring; the logo raised, in one colour (STL) or in its own colours (3MF, one body per colour); a check that no line is too thin to print.
3. **Achievements:** about 40, drawn as mission patches, in groups (first steps, engineering, campaign, workshop, range, hidden). They give no points or money. Shown in Career, with a small notice when one is earned; earlier work counts.
4. **Easter eggs:** a failed test rocket with the DashLabs logo in the ground at the range, and about eight smaller ones; finding one earns a hidden achievement. None in the way of the work, none in reports.
5. **Community:** a tab "Community" where players share a motor with its name and company: newest, most liked, design of the week. Open a copy in the sandbox ("built on … by …"), like, report. No chat and no free text; names go through the same filter as companies. It runs on the service of the weekly table, within its free limits.
6. **Version 7 of the contracts** (live since 30 December 2026: the owner dropped the fixed date), page and service together: throat wear, heat corrections, small orders of 1 to 3 motors where a printed case can win, who accepts a printed case, two special contracts.

Where the unfinished parts of version 7 stand (all in the history of this branch): throat wear `9729b09` (built; the points of the independent check are begun), heat `3b054f3` (scatter and last frame done, aft end begun, particle radiation open), small orders `306b756` (joined with the plain words and the throat wear; the new kind of order is not begun).

**The look, Graphite** (chosen by the owner on 31 December 2026 from three directions): one system in `src/pages/game/index.astro`, its tokens at the head of the styles and all motion in one block at the end. `docs/design-directions/APPLIED.md` is its record. After every merge that touches the page, run `python3 docs/design-directions/tools/onto-tokens.py --check src/pages/game/index.astro`: it names each colour or size that is set by hand. `ringOf`, `blueOf` and `afterFirst` in `src/lib/game/path.ts` decide which step is next; the styles only draw it.

**Game and website in step:** `tests/in-step.test.ts` compares the numbers and models that both have, and lists by name what differs on purpose. A new shared number goes into that test; `src/lib/hotstrength.ts` is the one table of strength when hot.

**Contracts as requirement documents** (the owner asked for it on 31 December 2026): each requirement has a number, one "shall", one limit with its unit, and its reason apart as a note; what is wanted and scored is a "should". No "must". The words are in `src/lib/game/contractwords.ts` (`letterOf`, `reqIdOf`), those of level 4 in `score.ts` (`STRICT_SHALL`), of the fly-off in `flyoff.ts` (`asksOf`), and the page in `src/game/letter.ts`; `tests/game-plainwords.test.ts` holds the rule.

**Infrared** follows the material and the making of each part: `src/lib/game/radiate.ts` holds each surface with its source or the mark GAME, `tests/game-radiate.test.ts` that no choice falls back on another material's surface and that no score reads it. A printed skin radiates 1.5 times a turned one, rolled sheet 0.79 times. Open: the case's own cooling still takes 0.85 for every surface; its correction moves contracts and comes with version 8.

**Stress and plastic strain** (the owner asked for it on 31 December 2026): `src/lib/game/solid.ts` is the solver (rings, von Mises yield, hardening, heat, contact), `solidstuff.ts` the materials, `plastic.ts` the motor; `src/game/soliddesk.ts`, `strainview.ts`, `liveview.ts` and `whylost.ts` show it on the bench and in the firing. For show only: no score, burst rule or code reads it. The metal has its real strength, without the allowance for flaws of the burst rule; a flaw is never in the model. Checked twice against a second program. Open: a finer mesh at the corners between nozzle parts, a tensile strength for fine graphite, frame times on a real graphics card and a real phone.

The closure's heat spreads along it since the release of 1 January 2027 (see below).

Open in the heat of the case, for the next version of the contracts: the judged temperature at the end of the case (`bondOf().ends`) leaves out the heat that the nozzle and the closure store in the burn and send into the case afterwards. An independent 2-D check found eight motors 44 to 166 °C hotter there, and a few with a heavy closure or a large steel case cooler. Counting it moves 4 of the 9 campaign rivals and most drawn orders, so version 8 only says it in words (`STORED` in `src/lib/game/linenames.ts`, and the pages on insulation and transient heat).

**Version 8 of the contracts and the first players** (1 January 2027): ten times the motors and ten times the money in every contract, pay that follows the level, the corrected heat and hot-strength values, and one judgement for the weekly table, duel, fly-off and campaign without the player's machines. With it: limits, waits and a page for the owner in the service (`service/src/owner.ts`, `pause()` in `src/lib/game/waiting.ts`; limits and costs in `service/README.md`), the privacy page (every number on it is held by `tests/privacy.test.ts`), a line that says that game and site are for learning, "Report a problem", decimals with a comma in the calculators, and a preview for a shared link. The owner expects 10 to 20 players from about 3 January; from the evening of 2 January (UTC) only mends go live.

Next after the start: the heat of the nozzle and the closure in the judged temperature of the end of the case, as a contract version of its own, with the new materials of the game.

**Money a company starts with, better offers and bankruptcy** (the owner asked for them on 1 January 2027): every company has a starting capital of £500,000 (`CAPITAL`, added wherever money in hand is worked out and never stored, so that it counts once); a customer who has given medals pays 10 to 40% more of the design fee, fixed when the contract is taken (`src/lib/game/terms.ts`); below zero a player may go on, or close the company and start again (`bankruptcy.ts`, `src/game/bankrupt.ts`, `swapcompany.ts`). Nothing that plays is locked, and no money counts for points.

**Devices:** `#mishap` in `index.astro` is the one message for a fault, in plain script so that it works when the game does not (`tests/game-mishap.test.ts`). No regular expression of the game looks back, for Safari 16.0 to 16.3 (`tests/game-oldbrowsers.test.ts`). `topStep` in `view.ts` sets the quality a device starts with: computers Ultra, tablets High or Medium, phones Low.

**After two first-time players, a group of four and a review of the balance** (1 and 2 January 2027): a loss is said before the batch is made (`src/lib/game/ahead.ts`, `src/game/lossline.ts`: the average as the books count it, silent below £50 a motor); advice for points names only what is worth more than it costs on this motor, and a pair of inspections where they pay only together; words between players (the gap on the table, the end of a week, texts for a chat, who has passed you) are in `src/lib/game/group.ts`, and `league.row()` feeds the row on Contracts. Advice for points carries what it does to the money of the batch. The warning of a batch that comes back starts at a chance of 15%. For the next version of the contracts, by what players would feel: the second campaign contract (c-2) is a wall for newcomers; c-1, c-6 and c-7 pay an expert design too little; cheaper special throats and metals, which never improve a finished design today.

**Kept contracts, first drafts, closure heat, materials** (release of 1 January 2027, evening): an open contract is stored as it was drawn, with its version (`src/lib/game/drawn.ts`, `src/game/kept.ts`), so that version 9 lets a player finish it under its old lines; the physics is not kept. The first drafts of c-2, c-3 and c-6 are easier, the contracts unchanged; c-9 is the next wall for newcomers. In the strain views the closure's heat spreads along it, bolts warm with the flange, and nozzle wall and closure are solved together behind bare graphite and carbon-carbon cones and in titanium and steel; checked by an independent two-dimensional program (within about 13% of its rise in 17 motors). The website's materials: 8 corrections and 12 new ones, each value read again by a second person; what has no open source says so.

Version 9 of the contracts is planned for Monday 11 January 2027, 00:00 UTC, if everything is checked by then. For it, or later: graphite expansion 3.1 along and 4.3 across the grain (WANL-TME-956) in the library and the game together, and the cold limits of the seals against SAND94-2207, Table 3.

**What a player on a small laptop found** (same release): advice on a size names the way and the value, and one key sets it (`payways.ts`); `pays.ts` tries all rows before it says that none helps; `bigstep.ts` holds the big steps of contracts 1 and 7, where one change alone breaks a line; a changed size says what it brings before the check; the report always says what decided the contract; `paysSays` in `ahead.ts` words the money on Make; Motor summary folds while a list is open on a low window. The strip says so when the rival is ahead on paper and the call is locked. The strain view reads the surface of a part through `sendsOf` in `heat.ts`, so `radiate.ts` stays closed to everything else.

**Race day in the weekly fly-off** (the owner asked for luck and tactics on 1 January 2027; release of 2 January): the rules and the measured odds are in `src/lib/game/raceday.ts`, the books in `service/src/flyoff.ts`. The motor decides most, the rocket body that the player shapes (fins, nose, igniter) decides some, and the day the rest. The body took the place of four plans on 2 January: the owner did not like them. It is free until Sunday night and secret until the race; the paint of the rocket is public and only for looks. The service draws the seed after the week; no running list may carry a body or a seed. The luck is a game and not physics, and the page says so. What the page shows is in `src/lib/game/raceshow.ts` (captions, overtakings, clock, report), its card in `src/game/racecard.ts`, the film in `src/game/flyoffscene.ts` (`ShowDay`). A practice race never settles or stores anything. A new happening needs its short words in `WORDS`. After a change of `ODDS` run `tests/game-raceday.test.ts`, and never change them between a race and its final being watched. An entry whose answer was lost carries `doubt` until the service confirms it.

**What the players of contracts 5 to 9 found** (same release): going back to a contract reads its own motor (`makeBurns` in `contract.ts`); contracts that were begun stand at the top of the board until they are delivered, also after their day; the big step stays in sight, part by part, while lines are red; advice no longer contradicts itself, and names a check that is not worth its price. Contract 9 opens with three red lines and its big step is named (`first` and `parts` in `bigstep.ts`); its lines, pay and rival are as they were.

**Paint for the rockets** (the owner asked for it on 2 January 2027): patterns, finishes, colours, logo and name in `src/lib/game/rocketpaint.ts`; one painter for the film and for the drawing on the card in `src/game/rocketcoat.ts`; the editor in `src/game/paintshop.ts`. Looks only: no flight, score or price may read it. Some open by merit, through the achievements: gold for the whole campaign. The service keeps the paint as one short code and checks only its form.
