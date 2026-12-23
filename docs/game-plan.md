# Rocket Design Simulator: plan

Status: December 2026. A first version of step 0, the look test, is built and waits for a check on a real graphics card.
Nothing else is built. The name is **Rocket Design Simulator**.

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
| Look | Dark studio for design, night test range for the firing |
| Score | Hard requirements are pass or fail; each contract then sets its own weights |
| Customers | Fictional missile manufacturers |
| Motor size | About 100 to 500 mm diameter |
| Devices | Desktop first, with quality settings for ordinary laptops |
| Leaderboard | Online daily ranking, nickname only, no account |
| Technology | Three.js in the browser, models from Blender, on the existing site |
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

### Sample contract (for the first build)

> **Halden Dynamics: boost motor, demonstration batch**
> Case outside diameter 200 mm or less. Total impulse 75 kN·s or more. Largest burning area no more than 1.5 times the
> smallest during the main burn. Fires from −40 °C to +60 °C. 12 units.
> Weights: lead time 35%, unit cost 30%, robustness 20%, mass 15%.

Checked against `src/lib/grain.ts` with illustrative propellant values and a 900 mm charge: a plain round bore meets the
impulse but fails the burning-area limit (3.1), while a star port meets both. The case, seals, thermal design, cost and
schedule are **not** checked yet. The budget and deadline need the new cost and schedule models before they get numbers.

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

Rules for the results:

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

### New work

| Model | What it does | How we prove it |
|---|---|---|
| Lengthwise FEA | Stress and heat in the case, closures and nozzle (axisymmetric) | Thick-cylinder theory; `edgeExact` in `fea.ts` |
| Cross-section FEA | Strain in the charge at star tips and slots, which are not axisymmetric | Published circular-bore and notch solutions |
| As-built motor | Draws real dimensions, properties and flaws from the chosen processes | Same seed gives the same motor |
| Failure sequence | Decides what fails first and when, during the burn | One test for each failure type |
| Whole-motor cost | Adds parts, tooling, tests and batch learning | Worked example by hand |
| Lead time | A network of steps with queues; the longest path sets the date | Worked example by hand |
| Contract generator | Random contracts that always have a solution | Solve thousands automatically |

Two points need care. Propellant is almost incompressible, so ordinary elements give wrong stresses and the solver needs a
mixed formulation. The site has no lead-time data, so every duration will be an illustrative game value and labelled so.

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

1. **Gates.** Every hard requirement must be met, or the contract is failed. The player still gets a full debrief.
2. **Categories.** Mass, unit cost, lead time, performance and robustness each score 0 to 100 against a reference design
   that the generator found.
3. **Weights.** The contract sets them and shows them from the start.
4. **Robustness** comes from many simulated firings of the same design. The firing the player watches is one of them, so a
   lucky or unlucky run cannot decide the score.

Reading the website never costs points. Pages open in a side panel without leaving the game.

## Modes

- **Contracts:** random customer, requirements and weights, in three difficulty levels.
- **Campaign:** hand-made contracts that follow the site's phases: Select, Design, Size, Join, Verify, Detail, Make and
  Release. Each one makes one phase decisive. The finale uses all of them.
- **Daily:** the same contract for everyone, changed at 00:00 UTC, with an online ranking.

## The look

- **Studio:** near-black, large soft lights, brushed and machined metal, composite weave, shallow depth of field when idle
  and full sharpness when working.
- **Range:** night, wet concrete, floodlights, haze. When the motor lights, the plume becomes the main light source.
- **Firing effects:** layered plume with shock diamonds, rolling smoke lit from inside, sparks, heat shimmer, nozzle glow,
  dust, camera shake and sound that arrives late from distance.
- **Failures:** debris with rigid-body physics, a jet from the joint, a flash, then a slow replay with the case cut away
  and the stress and temperature drawn on it.
- **Interface:** the site's IBM Plex type and colours, thin lines, no toy-like buttons.

| Target | Value |
|---|---|
| Laptop with its own graphics chip, 1080p | 60 frames per second |
| Office laptop, Low setting | 30 frames per second |
| First download | 30 MB or less |

Settings are Low, Medium, High and Ultra, plus reduced motion, reduced flashing and separate volume controls. The build
container has no graphics card, so smoothness must be checked on real computers.

## Technology

| Part | Choice | Reason |
|---|---|---|
| 3D | Three.js | Already in the site; uses the tested physics without a rewrite |
| Models | Blender, scripted, exported as compressed glTF | Checked: modelling, rendering and export work here |
| Motor shapes | Generated in code from the dimensions | They must change as the player edits |
| Debris | Rapier physics library | Runs in the browser |
| Heavy maths | Web workers | Keeps the view smooth |
| Page | `/game/`, with code in `src/game/` and physics in `src/lib/` | One source of truth for every formula |
| Saves | Browser storage, with export to a file | No account |
| Leaderboard | A small separate service | GitHub Pages cannot store scores |

**Why not Unreal?** It has no official browser export now. Running it on a website means streaming video from a rented
graphics server for each player.

**Hosting.** GitHub Pages is enough to begin with. Its soft limit is about 100 GB a month, or about 3,000 first-time loads
of 30 MB. If the game outgrows that, move the large files or the whole site to a host with a bigger allowance.

**Leaderboard.** The browser sends the design and the seed, never the score. The service runs the same physics code and
works out the score itself, which stops most cheating. Nicknames are filtered, and no email address or other personal
detail is collected.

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
| 7. Daily | Leaderboard service and share card | Scores are checked by the service |

### What step 0 holds now

The page is `/game/`, reached from the flame icon beside the star map. Search engines are asked to skip it, and it is not
in the sitemap. To run it here: `npm run dev`, then `http://localhost:4321/game/`.

| File | Holds |
|---|---|
| `src/lib/game/motor.ts` | Motor design, firing, throat wear, defects, Mach number |
| `src/lib/game/stock.ts` | The materials and the invented propellants to choose from; a test compares the values with the site's library |
| `src/lib/game/heat.ts` | Temperatures of the case and the nozzle, in the burn and for 300 s after it |
| `src/lib/game/cfd.ts` | The flow solver: nozzle and jet, axisymmetric Euler equations with an eddy viscosity |
| `src/lib/game/exhaust.ts` | Smoke and noise from the motor, the cases for the solver, its results packed for the graphics card |
| `src/lib/game/contract.ts` | The sample contract, its checks with their working, the batch, the score, the sandbox ranges |
| `src/lib/game/results.ts` | Every result with its meaning and working, where the specific impulse goes, and what a change of 5% does |
| `src/lib/game/lessons.ts` | The ten lessons: a motor with a fault, goals that are measured, a hint, an answer. A test checks both ends |
| `src/game/report.ts`, `learn.ts` | The window with the results, losses, what if and saved designs, and the list of lessons |
| `src/game/panel.ts` | Contract or sandbox, dimensions and materials, undo, the cross-section with handles |
| `src/game/guide.ts` | The pop-up guide for a first visit. The Guide button opens it again |
| `src/game/geometry.ts`, `materials.ts` | The 3D motor, built from the design, and every texture, made in code |
| `src/game/studio.ts`, `range.ts` | The two scenes |
| `src/game/views.ts` | Infrared, ultraviolet and UV-lamp views |
| `src/game/flow.ts`, `flow.worker.ts`, `flowpanel.ts` | Solving in the background, and the panel beside the range |
| `src/game/smoke.ts`, `plume.ts`, `particles.ts`, `sound.ts` | Smoke, exhaust, sparks and debris, sound |
| `src/game/looktest.ts` | Camera, controls, chart, sensors, quality levels |

- **Learn:** ten lessons at the bench. Each opens a motor with a fault in the sandbox and measures the goals while the player
  works. The player's own design is kept and comes back.
- **Full results:** each number opens to its meaning, its working and the page of the site. Then the losses, from a perfect
  nozzle at the peak pressure down to this motor; what 5% more on each size does; and up to eight saved designs side by
  side, one of them on the chart. In a contract the margins stay hidden until the design is checked.
- **Charge:** one to eight segments, with no, one or two burning ends on each. The gaps leave the insulation bare from the
  start, and the heat model takes that into account. The resonance and the gas speed still use one port.
- **Look:** a name on the case and nine paints.
- **Contract:** six lines to meet at the lowest mass, a prediction before the firing, a batch of 12, a score. The customer
  sets the diameter; the shape, the materials, the closure and the propellant type are the player's. The case may get to
  180 °C, or to the limit of its own material if that is lower. The best design found by a search weighs 29.1 kg (tube,
  liner and charge: wound carbon, propellant B) and marks 100 points for mass. The steel sample is 43.8 kg. Cost is not
  scored, so nothing yet speaks against the dear materials.
- **Failure:** a burst plays in slow motion, the picture turns grey and "Motor lost" appears with the time and the pressure.
  A batch that misses a line gives "Contract lost". The card that follows says why.
- **Sandbox:** everything can be changed. Size: case diameter 80 to 400 mm and charge length; the nozzle can follow, to
  keep the pressure. Handles on the motor change its shape by dragging: diameter, length, dome, throat, exit and cone.
  The contract has every handle but the diameter. A design sent there from another diameter is scaled, and its charge gets
  the length that holds the same propellant. Case: seven metals and three wound composites, wall, dome depth,
  a bolted or threaded closure, number, size and class of the bolts. Materials of the insulation, throat, cone, closures
  and O-ring. Six invented propellants, described by performance numbers only, and each number can be changed. On the
  range: temperature, cracks, a flaw in the case, wear, time of day, wind, humidity. A random design, and a link that holds
  the design.
- **Studio layers:** burn map, 1D flow (Mach number, temperature, pressure), throat wear drawn 8 times too large,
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
  jet (log scale), temperature or share of exhaust, drawn over the motor and the jet. The pointer reads the values.
- **Section on the range:** the motor is cut on the upright plane, and stays cut through the firing and the replay. The
  charge burns back in it. The space inside shows the hot gas (drawn), the pressure, or a resonance.
- **Traces:** pressure and thrust against time, with the prediction at 20 °C dashed and the prediction at the chosen
  temperature dotted. Pointing reads a value, and a finished trace can be saved as CSV. The thrust is one-dimensional,
  and is set to 0 below four times the outside pressure.
- **Conditioning:** every motor can be fired from −60 to 80 °C. The burn rate changes by the temperature coefficient of
  the propellant; the strength of the charge and of the case does not change. A contract starts at the temperature that
  the customer asks for, and its prediction at that temperature is not drawn, because calling it is the game.
- **Pressure in the chamber:** gas added evenly along a port of constant area, no friction, then isentropic to the throat
  (the model of the erosive burning page). The front of a tight port sees more than the nozzle. The case is still checked
  at the pressure at the nozzle, and erosive burning is not in the firing.
- **Resonance:** the three first waves along the chamber, with the real lengths and port area, and 1T, 2T and 1R for a round
  port of the same area. Linear growth: fed by the burning surface with a two-parameter response function (A = 14,
  B = 0.8, the same for every propellant), lost at a short nozzle, in flow turning and to particles of one size. The
  player can change the strength of the response and the size of the particles. It is an estimate, and it does not
  change the firing. The wave is drawn at full size and slowed down.
- **Smoke:** particles from the propellant, droplets in air above 50% humidity, and soot from the charred insulation. The
  shares of each propellant are game values. The optical depth across the jet sets how much the drawn smoke hides.
- **Loudness:** 0.5% of the power of the jet as sound, spread over hard ground, with a lobe at 55° from the jet and the
  loudest pitch at a Strouhal number of 0.02. Good to about 5 dB. It also drives the sound.
- **Drawn only:** the ragged edge of the plume and the heat where it burns with the air, the drift of the smoke, the exhaust and the ground in infrared, all of the ultraviolet view,
  the debris, and the O-ring, which only has its usual temperature range as a remark.
- **Simple checks:** a dome flatter than 2:1 loses strength in proportion (membrane theory); bolts in tension and threads
  in shear, without bending, prying or preload; a wound case as one strength from netting analysis. In the contract the
  closure is not checked.
- **Heat:** the motor starts at the temperature of its conditioning, and the contract judges the case at +60 °C, at the
  hotter of two places: behind the charge, and at the ends, where the insulation is bare from ignition. The insulation wears
  at the rate of the material library, a quarter of it along the tube (illustrative). Insulation behind the charge meets the
  flame in the last 2% of the burn at the latest (a game value), and then the chamber empties.
- **Left out of the heat model:** conduction along the wall (it would blur the hot stripes and bands), radiation from the
  gas, and the heat that charring absorbs. The outside of the case is always in air at 20 °C.
- **Drawn in proportion:** what has no dimension of its own, such as the nozzle housing, grows with the diameter.
- **Cost** is a rough estimate: library prices per kg, with game values for waste, work and propellant. It is not scored.
- Speed on a real graphics card is **not known**. The button "Copy speed report" gives the numbers.

## Suggested additions (not agreed yet)

First versions of "call your shot", "show the working", "fire the batch" and the CAD controls are in step 0, to try.

Later: events in the middle of a contract (a late supplier, a part out of tolerance), a failure-investigation mode, drawing
sign-off, a mass-against-cost chart of all valid designs, cost and lead time in the score, contracts for other diameters, and a one-page
design report.

## Risks

| Risk | What we do |
|---|---|
| The look falls short in a browser | Step 0 tests it before anything else is built |
| It feels like homework | Play-test step 4 with real engineers before adding content |
| A failure feels unfair | Every failure has a visible cause and a page |
| One design always wins | The automatic solver looks for it across thousands of contracts |
| Too much scope | Steps 5 to 7 wait until step 4 is fun |

## Still to decide

1. The name of the game.
2. Daily challenge: one scored attempt, or best of several?
3. Real pounds, or a fictional currency? (The summary uses pounds, to match the cost page.)
4. Can the player fire a cheap development motor before the scored one? (Suggested: yes, at a cost in money and days.)
5. Sound: free licensed recordings, or generated in code?
6. Which engineers will play-test step 4?

## Ready for the first session at the PC

- The graphics card and screen resolution of the PC, and the slowest laptop the game must run on.
- Two or three screenshots of games or engineering software with the right look.
- Permission to install Blender on the PC, if you want to edit the models yourself. It is optional.
- Start with step 0.
