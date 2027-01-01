// Rocket Engineer Simulator: a motor to design in the studio and to fire on the range, to judge the graphics and the ideas before the
// game is built. Step 0 of docs/game-plan.md. The page is src/pages/game/index.astro.
import './swapcompany.ts'; // first: a company that the player chose to load is put into the store before anything reads it
import { reqIdOf } from '../lib/game/contractwords.ts';
import { NO_RUSH, sameName, sayLimit } from '../lib/game/linenames.ts';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GLOW, makeBloom } from './bloom.ts';
import { makeMaterials } from './materials.ts';
import { makeStudio, studioEnvironment, turbo, type FlowOf } from './studio.ts';
import { makeWearView } from './wearview.ts';
import { makeStress } from './stress.ts';
import { makeStrainView } from './strainview.ts';
import { makeLiveView, type LiveKind } from './liveview.ts';
import { SENSOR, VIEW_ID, applyView, coolSpan, iron, onScale, scaleAt, type View } from './views.ts';
import { emissivity, reads, seenAs, surfaceOf } from '../lib/game/radiate.ts';
import { makePanel, h, type Item } from './panel.ts';
import { addIcons, icon, label } from './icons.ts';
import { makeCube } from './cube.ts';
import { makeSpot } from './spot.ts';
import { phone, px, startSize } from './size.ts';
import { makeReading } from './reading.ts';
import { explain, saysOf, startWords, term } from './words.ts';
import { PARTS } from '../lib/game/words.ts';
import { costOf, type Masses } from '../lib/game/cost.ts';
import { massOf } from '../lib/game/mass.ts';
import { PART_NAMES, choiceOf, choicesOf, optionOf, type Part } from '../lib/game/options.ts';
import { bandSay, gridPart } from '../lib/game/freewords.ts';
import { mountName, mountPart, mountStuff } from '../lib/game/mountwords.ts';
import { isLoose } from '../lib/game/free.ts';
import { waysOf } from '../lib/game/grid.ts';
import { makeFind } from './find.ts';
import type { Tried } from './picker.ts';
import { makeShelf } from './saved.ts';
import { makeCompanyFile } from './companyfile.ts';
import { makeChip } from './chip.ts';
import { makeKeys } from './keys.ts';
import { makeBack } from './backkey.ts';
import { calmNow } from './dom.ts';
import { copyDue } from '../lib/game/companyfile.ts';
import { sayChecked } from '../lib/game/checks.ts';
import { makeStart } from './start.ts';
import { makeStudy } from './study.ts';
import { makeGuide } from './guide.ts';
import { makeHowto, point as showAt } from './howto.ts';
import { mayFire, warnOf } from '../lib/game/beforefire.ts';
import { makeTips } from './tips.ts';
import { makeMini } from './mini.ts';
import { makePath } from './path.ts';
import type { Way } from '../lib/game/begin.ts';
import { makeReport } from './report.ts';
import { doneLessons, makeLearn } from './learn.ts';
import { makeFiles } from './failcard.ts';
import { failureAt, lessonAt } from '../lib/game/failures.ts';
import { makeSince } from './since.ts';
import { BACK, makeNews } from './news.ts';
import { afterBatch, momentsOf, onBench, rankAhead, type Step } from '../lib/game/next.ts';
import { seen, type Seen } from '../lib/game/lessons.ts';
import { hearProps } from './props/cue.ts';
import { hearFilm } from '../lib/game/filmcues.ts';
import { hallThings } from './hall/scene.ts';
import { thingsOf } from '../lib/game/workshop.ts';
import { rangeSteps } from './props/yard.ts'; // the range (range.ts), with the things that stand round its stand
import { startEggs } from './eggs/index.ts'; // small surprises, found by chance
import type { Steps } from './steps.ts';
import { twice as doubleTap, type Tap } from '../lib/game/finger.ts';
import { aimIn, keepIn, type At } from '../lib/game/keepin.ts';
import { startOverKeys } from './overkeys.ts';
import { startSlides } from './slides.ts';
import { following, LENS, LONG_LENS, makeCamera, rangePlace, type Place } from './camera.ts';
import { makeNames } from './callouts.ts';
import { makePrintBox } from './printbox.ts';
import { makeSheet } from './datasheet.ts';
import { makeDims } from './dims.ts';
import { bandOf, behind, fitView, freeParts, makePace, secs, sizeLines, smoothed, STEPS, thinned, topStep, type Inset, type Rect, type V3 } from '../lib/game/view.ts';
import { nearer, standScale, wantsFigure } from '../lib/game/site.ts';
import { onShow, staysWide } from '../lib/game/theatre.ts';
import { SEEN, exposureAt, seatLook } from '../lib/game/seen.ts';
import { amount } from '../lib/game/span.ts';
import { sayWhy, whyItBurst, type Why } from '../lib/game/repair.ts';
import { burnedMass } from '../lib/game/results.ts';
import { makeSound } from './sound.ts';
import { makeReel } from './sound/reel.ts';
import { cue, feel } from './sound/cue.ts';
import { makeFall } from './sound/fall.ts';
import { LAST, LEAD, LONG, mayRunThrough, paceAt, VOLUME_KEY, jetMix, loudOf, readVolumes, riseTime, type Volumes } from '../lib/game/acoustics.ts';
import { makeFlow } from './flow.ts';
import { makeFlowPanel, CODE, QUANTITIES, type Quantity } from './flowpanel.ts';
import { airAt, jetOf, loudness, noiseOf, pitchTo, smokeOf } from '../lib/game/exhaust.ts';
import { domeOf, nozzlePath, nozzleStations, overall, piecesOf, wallAt, type PartKey } from './geometry.ts';
import { madeBy, setMaker, whenLettered } from './livery.ts';
import { onAddress, setAddress } from './stencil.ts';
import { sayGuest, type Guest } from './past.ts';
import { caseOf } from '../lib/game/shell.ts';
import { makeShape } from './shape.ts';
import { makeInsidePanel, portAt, swing, PROFILE, type See } from './insidepanel.ts';
import { makeMaking } from './makepage.ts';
import { makeHallView } from './hall/view.ts';
import { makeOf } from '../lib/game/make.ts';
import { QTY, knownPlan, planOf, termsOf } from '../lib/game/making.ts';
import { afterFirst, deliverBlue, keyToPress, lostOf, sentAt } from '../lib/game/path.ts';
import { termsFor } from '../lib/game/helper.ts';
import type { BurnBack } from '../lib/grain.ts';
import { LOOK_MOTOR, P_AMB, caseRi, closureOf, coneOf, fire, frameAt, grainOd, insertOf, insulOf, isPlain, liningOd, metalOf, propOf, sealOf, segmentsOf, strengths, threadLength, type Weak, type Firing, type FiringConditions, type Frame, type MotorDesign } from '../lib/game/motor.ts';
import { CONTRACT, burnBackOf, callScore, caseLimit, degrees, deliver as makeBatch, evaluate, fireOne, firstOf, idOf, maxExpected, review, tempOf, tubeMass, type Lot, type Order, type Review, type Shot as Fired } from '../lib/game/contract.ts';
import { explain as explainLoss } from '../lib/game/make.ts';
import { buildOf, problemUrl } from '../lib/game/problem.ts';
import { GENERATOR, CUSTOMERS, readCode, type CustomerKey } from '../lib/game/orders.ts';
import { makeShade, type Shade } from './shade.ts';
import { EFFECTS } from '../lib/game/bounce.ts';
import { TONE_GLSL } from '../lib/game/tone.ts';
import { CALL_SHARE, compare, faulty, sayLine, scoreOf, tally, weighed as pointsOf, inFirstLot } from '../lib/game/score.ts';
import { makeDealer } from '../lib/game/deal.ts';
import { dayOf, holds, resultOf, sameOrder, sentOf, shareText } from '../lib/game/career.ts';
import { curveIn } from '../lib/game/daycurve.ts';
import { shop } from './workshop.ts';
import { missionOf } from '../lib/game/missions.ts';
import { ASK_CAMPAIGN, ASK_COPY, ASK_LESSON, ASK_SAMPLE } from '../lib/game/schools.ts';
import { makeRangeFold } from './rangefold.ts';
import { isSimple } from './depth.ts';
import type { Plan } from '../lib/game/plan.ts';
import { aheadOf, lossAhead } from '../lib/game/ahead.ts';
import { lossLine, profitLine } from './lossline.ts';
import { swapped } from './swapcompany.ts';
import { paysAtOnce, paysNow } from './payways.ts';
import { paidSays } from '../lib/game/pays.ts';
import { growthOf, moneyOf, netOf, payOf, pounds, sayWeek, weekOf } from '../lib/game/company.ts';
import { readMark } from '../lib/game/mark.ts';
import { roomOn } from '../lib/game/livery.ts';
import { firm } from './company.ts';
import { startAwards } from './awards.ts';
import * as found from './found.ts';
import { deedsOf, sightsOf } from '../lib/game/awards.ts';
import { CALLING_KEY, callingOf, keepCalling, readCall } from '../lib/game/desk.ts';
import { makeBoard, makeOrders } from './board.ts';
import { decisionOf, lessonOf } from './campaign.ts';
import { DECISIONS, decidedOf } from '../lib/game/decided.ts';
import { MACHINES, sameShop, savedBy, withMachines } from '../lib/game/workshop.ts';
import { burstIn } from '../lib/game/burstfirst.ts';
import { chiefsOf } from '../lib/game/chiefs.ts';
import { makeChiefSide } from './chiefside.ts';
import { makeDuel } from './duel.ts';
import { slotFor } from '../lib/game/league.ts';
import { sameMotor } from '../lib/game/link.ts';
import { SERVICE } from '../data/league.ts';
import { member } from './league.ts';
import { makeCommunity, shareIcon } from './community.ts';
import { makeFlyoff } from './flyoff.ts';
import type { RangeStage, ShowSound } from './flyoffscene.ts';
import { logo } from './logo.ts';
import { online, sayOthers, watchOnline } from './online.ts';
import { ENDS, makeRack, shortStory, storyNodes } from './rack.ts';
import type { Place as Goal } from '../lib/game/places.ts';
import { callFilm, callHelp, callIs, ruleHere, tellRule } from './callhelp.ts';
import { boxSays, madeSays, offBy, ruleOpen } from '../lib/game/callrule.ts';
import { mistakeOf, movedBy, signed, stepped } from '../lib/game/callsaid.ts';
import { callSays, tempSays } from '../lib/game/callrule.ts';
import { fillFigures } from './figures.ts';
import { besideGauges, heatPairs, lowerSay } from './twonumbers.ts';
import { sayFar, sayKinds, strayOf } from '../lib/game/stray.ts';
import { LOOKS, axisOf, explained, foreseen, gapOf, lastOf, lineOf, marksOf, meterAt, pathOf, readFor, runs, spanOf, standOf, whyApart, windowOf, type Line, type Look, type Stand as Taken } from './trace.ts';
import { fileName, traceFile, type Source } from '../lib/game/files.ts';
import { sealOutside } from '../lib/game/usual.ts';
import { DELIVERED_KEY, allDelivered, putDelivered, readDelivered, type Delivered } from '../lib/game/delivered.ts';
import { saveFile } from './savefile.ts';
import { lotReport, lotRows } from '../lib/game/lot.ts';
import { hotWall, sayLost, type HotWall } from '../lib/game/hotwall.ts';
import { COOL, DEPTHS, STATIONS, bareCase, gasTemp, heatOf, webToCase, type Heat } from '../lib/game/heat.ts';
import { wearIndex } from '../lib/game/erosion.ts';

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
/** One calm message with a way on, for what the game cannot get past by itself. It stands in the page (index.astro), where it works also when this file does not come. */
const mishap = (kind: 'load' | 'card' | 'start' | 'stuck', e?: unknown) => (window as unknown as { mishap(kind: string, detail?: unknown): void }).mishap(kind, e);

const QUALITY = {
  low: { px: 1, samples: 0, bloom: true, ao: false, mirror: false, mirrorSize: 256, steps: 18, density: 0.6, fireShadow: false, shadow: false, ...EFFECTS.low },
  medium: { px: 1, samples: 4, bloom: true, ao: false, mirror: true, mirrorSize: 640, steps: 30, density: 0.7, fireShadow: false, shadow: true, ...EFFECTS.medium },
  high: { px: 1.5, samples: 4, bloom: true, ao: true, mirror: true, mirrorSize: 1024, steps: 44, density: 1, fireShadow: true, shadow: true, ...EFFECTS.high },
  ultra: { px: 2, samples: 8, bloom: true, ao: true, mirror: true, mirrorSize: 1600, steps: 80, density: 1.3, fireShadow: true, shadow: true, ...EFFECTS.ultra },
};
type Q = keyof typeof QUALITY;
type Yard = ReturnType<typeof rangeSteps> extends Steps<infer T> ? T : never; // the range

// The end of the picture: the air shakes behind and above the jet (uA to uB is the jet on the screen), a soft vignette, the tone curve (tone.ts) and a little grain
const FINISH = {
  uniforms: { tDiffuse: { value: null }, uA: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector2() }, uHaze: { value: 0 }, uT: { value: 0 }, uAsp: { value: 1.6 }, uExp: { value: 1 }, uVig: { value: 0.75 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `${TONE_GLSL} uniform sampler2D tDiffuse; uniform vec2 uA, uB; uniform float uHaze, uT, uAsp, uExp, uVig; varying vec2 vUv;
    void main(){ vec2 k = vec2(uAsp, 1.0), p = vUv * k, a = uA * k, ab = uB * k - a; float len = max(length(ab), 0.05), along = dot(p - a, ab) / (len * len), s = clamp(along, 0.0, 1.7); vec2 off = (p - a - ab * s) / len - vec2(0.0, 0.05 * s); // in lengths of the jet, so that it is as strong from near and from far
      float m = uHaze * exp(-dot(off, off) / (0.004 + 0.011 * s)) * smoothstep(0.0, 0.12, along) * smoothstep(1.7, 1.1, along); vec2 g = (p - a) / len;
      vec2 w = vec2(sin(g.y * 95.0 + g.x * 31.0 - uT * 23.0) + sin(g.x * 71.0 - g.y * 40.0 - uT * 47.0), cos(g.x * 88.0 + g.y * 23.0 - uT * 41.0) + sin(g.y * 63.0 - g.x * 50.0 - uT * 19.0)) * 0.0008 * len * m;
      vec3 c = texture2D(tDiffuse, vUv + w / k).rgb; vec2 v = vUv - 0.5; c *= 1.0 - dot(v, v) * uVig;
      gl_FragColor = vec4(toned(c * uExp) + (fract(sin(dot(gl_FragCoord.xy + fract(uT) * 91.7, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.006, 1.0); }`, // the grain is about one step of the screen, at any brightness
};

function start() {
  const canvas = $<HTMLCanvasElement>('view'), stage = $('stage'), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, manual = location.hash === '#still'; // `#still`: see the last lines
  THREE.ColorManagement.enabled = true;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; /* the last pass does it */ renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.debug.checkShaderErrors = manual; // to ask each of some hundred programs for its errors makes the page wait for the graphics card, at the first picture of the bench and of the range. The tests with `#still` ask
  const M = makeMaterials(), env = studioEnvironment(renderer), studio = makeStudio(LOOK_MOTOR, M, env), sound = makeSound(readVolumes((() => { try { return localStorage.getItem(VOLUME_KEY); } catch { return null; } })())), stress = makeStress(studio.root, $('marks'));
  // the stress and the strain of the solid model: on the bench under a pressure that the player sets, and on the range live with the firing
  const strain = makeStrainView(studio.root, $('marks'), document.body.dataset.site ?? '/', () => refit()), fea = () => stress.on || strain.on, inMetal = makeLiveView(stage, document.body.dataset.site ?? '/', { parts: (k) => yard?.setModel(inMetal.group, k), wake: () => { if (mode === 'range') wake(1); }, fits: () => { if (mode === 'range') refit(); } });
  const gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown', highest: Q = topStep(gpu, innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches), weak = highest === 'low';
  // the range is built when something first asks for it, or bit by bit while the player rests at the bench: all of it at once holds the page for half a second on a good computer, and for some seconds on a phone
  let yard: Yard | null = null, ready = false, working = false, rising: Steps<void> | null = null; // ready: all of it stands. working: one of its steps is running, and may ask for the range itself
  const raise = function* (): Steps<void> {
    const y = yard = yield* rangeSteps(shotDesign(), M, renderer, weak); yield; if (!manual) { y.people.luck = Math.floor(1e6 * Math.random()); y.people.dealer = acts; y.people.exits = exits; } /* who is there and what they do, dealt anew each time */ y.people.eye = cam; y.people.ear = (kind, x, z) => { const p = new THREE.Vector3(x, 0.2, z); sound.feet(kind, cam.position.distanceTo(p), panOf(p)); }; yield; y.smoke.bake(renderer, weak ? 96 : 256); yield; y.setOpen(opened); y.quality(QUALITY[q]); signIt(); yield; world(); seeing(); if (QUALITY[q].ao) shadeOf('range')!.ready();
  };
  const raiseMore = () => { working = true; try { ready = (rising ??= raise()).next().done!; } catch (e) { rising = yard = null; throw e; } finally { working = false; } };
  const theRange = () => { while (!ready && !working) raiseMore(); return yard!; }, signIt = () => { const c = firm().company; yard?.sign(c?.name ? { name: c.name, mark: c.mark } : null); dressIt(); };
  /** What the company bought to be looked at (THINGS of workshop.ts) stands there from the moment it is bought: the van and the flag at the range, its floodlights, the plant in the hall. */
  const WARM = 0xffd8a8, dressIt = () => { const c = firm().company, t = thingsOf(shop().all); hallThings(t); if (!yard) return; if (yard.props.dress({ van: t.includes('van'), flag: t.includes('flag'), who: c?.name ? { name: c.name, mark: c.mark } : null }, () => { yard?.touch(); wake(4); })) yard.touch(); yard.lights(t.includes('lights') ? WARM : null); wake(4); };
  /** The range cannot be built without the graphics card. The message over the picture says what is wrong. */
  const noCard = () => !ready && gl.isContextLost();
  /** Its shaders, one object after the other, for the graphics card to compile beside the page. Objects with a lamp in them are left for the first picture, or the lamp would count twice. */
  const compiling = function* (): Steps<void> { const { scene } = theRange(); for (const o of [...scene.children]) { let lamp = false; o.traverse((q) => { lamp ||= (q as THREE.Light).isLight; }); if (lamp) continue; renderer.setRenderTarget(composer.renderTarget1); renderer.compile(o, cam, scene); renderer.setRenderTarget(null); yield; } }; let compiled: Steps<void> | null = null, done = false;
  const range = new Proxy({} as Yard, { get: (_, k) => Reflect.get(theRange(), k), set: (_, k, v) => Reflect.set(theRange(), k, v) });
  const cam = new THREE.PerspectiveCamera(LENS, 1, 0.03, 400), ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = 0.07;
  const eggs = startEggs({ canvas, stage, cam, range: () => (ready && mode === 'range' ? yard!.eggs : null), hall: () => (hallView.on ? hallView.hall : null), plain: () => view === 'normal', calm: () => calm });
  // At the bench a picture is drawn only when something has changed. Any code can ask for the next few frames with wake(), and a
  // frame a second is drawn in any case. What the player does, and what moves by itself, asks without help.
  let asked = 20, turning = 0, stale = true, touched = performance.now(); const wake = (frames = 4) => { asked = Math.max(asked, frames); };
  for (const e of ['input', 'change', 'click', 'keydown', 'pointerup', 'pointerdown', 'wheel']) addEventListener(e, () => { touched = performance.now(); wake(6); }, { capture: true, passive: true }); canvas.addEventListener('pointermove', () => { touched = performance.now(); wake(2); });

  // ---- the design on the bench. Its curve is for a case that cannot burst, so that all of the burn can be studied ----
  let D: MotorDesign = LOOK_MOTOR, bb: BurnBack = burnBackOf(D), ref!: Firing, bench!: Heat, burstAt: number | null = null, coarse = false; // coarse: worked out in haste
  const heatFor = (d: MotorDesign, f: Firing) => heatOf(d, f, nozzleStations(d), metalOf(d).heat);
  const strength = () => { const real = fire(D, { tempC: 20 }, bb); burstAt = real.burst ? real.burst.t : null; ref.burstPressure = real.burstPressure; ref.weakest = real.weakest; }, /* While a size is dragged, a charge that changes along the way is worked out in fewer lengths, and once more in full when the hand lets go */ lengths = (d: MotorDesign) => ([d.rear, d.draft, d.hotInsulation, d.grooves, choiceOf('tips').now(d) === 'wide'].filter(Boolean).length > 2 ? 24 : 32), solve = (rough = false) => { coarse = rough && !isPlain(D); bb = burnBackOf(D, 240, coarse ? lengths(D) : 96); ref = fire(D, { tempC: 20, holds: true }, bb); strength(); };
  let own: { D: MotorDesign; bb: BurnBack; ref: Firing; burstAt: number | null; known: Seen | null } | null = null, tried: Tried | null = null; // while the picker tries a motor: the one of the player, put aside
  let weighed: { d: MotorDesign; m: Masses } | null = null; const masses = () => (weighed?.d === D ? weighed.m : (weighed = { d: D, m: massOf(D, 0).parts }).m);
  const WEAK: Record<Weak, string> = { case: 'case', dome: 'front dome', closure: 'aft closure' }, went = (f: Firing) => ({ case: 'The case burst', dome: 'The front dome burst', closure: 'The aft closure blew off' })[f.weakest], when = (f: Firing) => (f.burst!.t < 0.01 ? 'ignition' : `${f.burst!.t.toFixed(2)} s`);
  /** The highest pressure of the hottest firing of this design, which the case has to hold. */
  /** Whose temperatures and limits count: those of the order that is worked on, and in a lesson or the sandbox those of the demonstration. */
  const terms = (): Order => (panel.sandbox ? failureAt(panel.lesson)?.order ?? panel.asked?.order ?? CONTRACT : panel.order); let hottest = { d: null as MotorDesign | null, T: 0, p: 0 }; const hotPeak = () => { const T = terms().tHot; if (hottest.d !== D || hottest.T !== T) hottest = { d: D, T, p: fire(D, { tempC: T, holds: true }, bb).frames.reduce((m, g) => Math.max(m, g.pHead), 0) }; return hottest.p; };
  const tests = () => ({ d: D, hot: hotPeak, hotC: terms().tHot, burst: () => ref.burstPressure });
  let known: Seen | null = null; const seenNow = () => (known?.d === D ? known : (known = seen(D, ref, bb)));
  solve();

  /** Where a place in the scene is heard, from −1 at the left to 1 at the right. */
  const panOf = (p: THREE.Vector3) => { const m = cam.matrixWorld.elements, q = cam.position; return ((p.x - q.x) * m[0] + (p.y - q.y) * m[1] + (p.z - q.z) * m[2]) / Math.max(0.5, q.distanceTo(p)); }, fall = makeFall((kind, v, at, turf) => sound.land(kind, v, cam.position.distanceTo(at), panOf(at), turf));
  // the things that move, on the range and in the hall: each comes from where it stands. The room is told first which station is looked at, or it would end the first sound of a new one
  const reel = makeReel(() => hallView.film), roomIs = () => sound.room(hallView.on ? 'hall' : 'bench', hallView.on ? reel.machine(hallView.hall!.works) : '', hallView.on ? reel.seat(hallView.hall!.now) : '');
  hearFilm((name) => { const q = reel.asks(name); roomIs(); if (q) sound.thing(q, 1, 0); });
  hearProps((name, at) => { if (mode !== 'range') roomIs(); const p = at ? new THREE.Vector3(...at) : ctl.target; sound.thing(name, cam.position.distanceTo(p), panOf(p)); });

  // ---- the firings ----
  type Shot = 'sound' | 'cracked' | 'weld' | 'own' | 'guest';
  /** The motor of another company that stands at the range: from a week of the table that is over. */
  let guest: Guest & { bb: BurnBack } | null = null; const bbOf = () => (shot === 'own' ? bb : shot === 'guest' ? guest!.bb : bbS);
  const bbS = bb, FIXED: Record<Exclude<Shot, 'own'>, FiringConditions> = { guest: { tempC: 20 }, sound: { tempC: 20 }, cracked: { tempC: -40, cracks: { count: 6, depth: 26 } }, weld: { tempC: 20, weldFlaw: 0.65 } };
  const cache = new Map<string, Firing>(), sample = (s: Exclude<Shot, 'own'>, T: number) => { const k = `${s}${T}`; let f = cache.get(k); if (!f) { f = fire(s === 'guest' ? guest!.d : LOOK_MOTOR, { ...FIXED[s], tempC: T }, s === 'guest' ? guest!.bb : bbS); if (cache.size > 60) cache.clear(); cache.set(k, f); } return f; }, at20 = sample('sound', 20);
  const topF = (f: Firing) => Math.max(1, ...f.frames.map((v) => v.F)), sampleF = topF(at20), Fref = () => (shot === 'own' ? topF(ref) : shot === 'guest' ? topF(sample('guest', 20)) : sampleF);
  const val = (id: string) => +$<HTMLInputElement>(id).value;
  /** The batch of the order, as the shop made it for this design. The acceptance firing is that of the first motor that was delivered, and after it any other can be watched. `unit` is the one on the stand. */
  let made: Lot | null = null, watched: number | null = null, unit: Fired | null = null; const lot = () => (made?.design === D && made.order === panel.order && made.basis.floor?.key === ownFloor()?.key ? made : (made = makeBatch(D, panel.order, bb, undefined, ownFloor())));
  /** For the page of the workshop: the motor on the bench, and where the machines do not work for it. */
  const benchMotor = () => { const t = batchOf(), o = panel.order, lesson = panel.lesson; return { d: D, bb, t, what: lesson ? `The motor of the ${failureAt(lesson) ? 'file' : 'lesson'}, ${t.qty.toLocaleString('en-GB')} of them` : panel.sandbox ? `${D.name ? `“${D.name}”` : 'The motor'} in the sandbox, ${t.qty.toLocaleString('en-GB')} of them` : `${o.title}, ${t.qty === 1 ? 'one motor' : `${t.qty.toLocaleString('en-GB')} motors`}`, note: lesson || (!panel.sandbox && missionOf(o.code)) ? `${lesson ? 'A lesson is' : 'The campaign is'} worked out in the standard shop. In other contracts the machine would do this.` : '', points: !panel.sandbox && panel.misses === 0 ? (p: Plan) => (1 - CALL_SHARE) * pointsOf(compare(o, { mass: massOf(D, 0).total + ref.propMass, cost: p.cost, days: p.days, lost: p.risk.lost + p.risk.short + p.risk.undelivered })) : null }; };
  /** The machines of the player that make the motors of the order on the bench (workshop.ts). */
  const ownFloor = () => shop().floorFor(panel.order.code);
  /** The air round the stand. In the sandbox the player chooses the height that it belongs to, km; everywhere else it is that of sea level. */
  const height = () => { const v = $<HTMLSelectElement>('x-air').value; return v === 'any' ? val('x-km') : +v; }, air = () => (shot === 'own' && panel.sandbox ? airAt(height()).p : P_AMB), aired = new WeakMap<Firing, number>(), airOf = (f: Firing) => aired.get(f) ?? P_AMB, inAir = (c: FiringConditions) => { const f = fire(D, c, bb); aired.set(f, c.outside ?? P_AMB); return f; };
  const sandboxFiring = (): FiringConditions => ({ tempC: temp(), outside: air(), cracks: val('x-cracks') ? { count: val('x-cracks'), depth: val('x-depth') } : undefined, weldFlaw: (val('x-weld') / 100) * D.wall, wear: val('x-wear'), erosion: val('x-erosion') });
  const heats = new WeakMap<Firing, Heat | null>(), heatOfFiring = (d: MotorDesign, f: Firing) => { if (!heats.has(f)) heats.set(f, f.burnTime > 0.05 ? heatFor(d, f) : null); return heats.get(f)!; };
  const NOBODYS = { ...LOOK_MOTOR, name: '' }, shotDesign = () => (shot === 'own' ? D : shot === 'guest' ? guest!.d : NOBODYS), shotFiring = () => (shot === 'own' ? (firing ?? ref) : (firing ?? sample(shot, temp()))), predicted = () => (shot === 'own' ? ref : shot === 'guest' ? sample('guest', 20) : at20);
  /** The conditioning temperature of the motor, °C. Each kind of motor keeps its own. */
  const temp = () => val('x-temp'), temps: Record<string, number> = { sandbox: 20, sound: 20, cracked: -40, weld: 20, guest: 20 }, whose = () => (shot === 'own' ? (panel.sandbox ? 'sandbox' : 'contract') : shot), deg = (v: number) => `${v} °C`.replace('-', '−');
  /** What to expect at that temperature. In a contract that is for the player to call. */
  let hoped: { d: MotorDesign; T: number; out: number; f: Firing } | null = null; const drawnAt = (T: number, out = P_AMB): Firing => { if (T === 20 && out === P_AMB) return ref; if (hoped?.d !== D || hoped.T !== T || hoped.out !== out) hoped = { d: D, T, out, f: inAir({ tempC: T, holds: true, outside: out }) }; return hoped.f; };
  const drawnSo = (): Firing => (shot !== 'own' ? sample(shot === 'guest' ? shot : 'sound', temp()) : drawnAt(temp(), air())), expected = (): Firing => (mode !== 'range' ? ref : whose() === 'contract' ? predicted() : drawnSo()), firedSo = () => `${deg(temp())}${air() === P_AMB ? '' : `, ${height()} km`}`;
  /**
   * What the stand wrote down of the firing that is on it, and the same record of the motor as it is drawn, fired as warm and in the same air. Both are made when the motor is fired, once.
   * `burn`: what the heat did to its case, if it held the pressure; `gone`: the moment at which the case was lost to it.
   */
  let taken: Taken | null = null, plan: Taken | null = null, burn: HotWall | null = null, shots = 0; const gone = () => (burn?.lost?.how === 'through' ? burn.lost : null);
  const measure = (f: Firing) => {
    const own_ = shot === 'own', b = bbOf(), d = shotDesign(), outside = airOf(f); taken = { ...standOf(d, f, b, { seed: unit ? 1000 * panel.order.seed + unit.i + 1 : ++shots, outside }), drawn: own_ ? panel.sandbox && !cond.cracks && !cond.weldFlaw && val('x-wear') === +$<HTMLInputElement>('x-wear').defaultValue && val('x-erosion') === 1 : shot === 'sound' || shot === 'guest' }; plan = standOf(d, drawnSo(), b, { outside });
    taken.far = strayOf(d, plan.report.peak.v, taken.report.peak.v); taken.meant = !unit;
    const open = !!cond.cracks && cond.cracks.depth >= 0.999 * bb.web; /* a crack through to the insulation leaves it bare from ignition */ burn = !own_ || f.burst || f.burnTime < 0.05 ? null : ((unit?.result?.heat as { wall?: HotWall } | null | undefined)?.wall ?? hotWall(D, f, open ? bb.web : 0, caseLimit(D, terms()), strengths(D, cond.built, cond.weldFlaw ?? 0)));
  };
  let warned: MotorDesign | null = null; // the design whose missed lines the player has read over the Fire button
  let mode: 'studio' | 'range' = 'studio', q: Q = 'high', shot: Shot = 'own', t = -1e9, firing: Firing | null = null, speed = 1, speedTo = 1, shake = 0, clock = 0, expo = 1, calm = reduce, playing = false, webT = 0;
  let view: View = 'normal', sensors = false, wide = true, scaled = false /* the player has set the scale of the infrared camera */, asRead = false, camE = 0.95 /* the infrared camera shows what it reads, and the emissivity that is set in it */, skip = false, heat: Heat | null = null, layer: 'none' | 'flow' | 'map' | 'wear' | 'stress' | 'strain' = 'none', flowOf: FlowOf = 'mach', fan: Firing[] = [];

  // ---- the picture ----
  let composer!: EffectComposer, renderPass!: RenderPass, finish!: ShaderPass, shade: Shade | null = null, sensor: ShaderPass | null = null, bloom: ReturnType<typeof makeBloom> | null = null;
  // The quality of the picture: chosen by the player and remembered, or automatic. Then it starts high and steps down while the frames are slow
  const Q_KEY = 'refdb-motor-picture', kept_ = (() => { try { return localStorage.getItem(Q_KEY); } catch { return null; } })(), names = { low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra' };
  let pace: ReturnType<typeof makePace> | null = null;
  // What Automatic has come down to on this graphics card is where the next visit begins, or each one would start with some slow seconds. After two weeks it tries again from the top, and so it does when the player chooses Automatic, or with a much larger or smaller window
  const LOW_KEY = 'refdb-motor-pace', span_ = () => Math.round(Math.log2(Math.max(1, innerWidth * innerHeight * devicePixelRatio ** 2))), noteLow = (v: Q | null) => { try { if (v) localStorage.setItem(LOW_KEY, JSON.stringify({ q: v, rough, slow: lagged, gpu, wide: span_(), at: Date.now() })); else localStorage.removeItem(LOW_KEY); } catch { /* private window */ } };
  const lowered = (): Q | null => { try { const s = JSON.parse(localStorage.getItem(LOW_KEY) ?? 'null'); if (!s || !(s.q in QUALITY) || s.gpu !== gpu || s.wide !== span_() || Math.abs(Date.now() - s.at) > 14 * 864e5) return null; rough = !!s.rough; lagged = rough ? Number(s.slow) || 0 : 0; return STEPS[Math.min(STEPS.indexOf(s.q), STEPS.indexOf(highest))]; } catch { return null; } };
  // The picture of a phone is small, and at one pixel to a point it is blurred three times over. So Automatic gives a small picture more pixels, up to what the lowest quality draws in a laptop's window. rough: that was too much for this one
  let rough = false, lagged = 0 /* how slow the lowest quality was when it was too much, ms a frame */; const SMALL = 5e5, sharp = (w: number, h: number, most: number) => thinned(pace && rough ? lagged : 0, w, h) * Math.min(devicePixelRatio || 1, pace && !rough ? Math.max(most, Math.min(2, Math.sqrt(SMALL / Math.max(1, w * h)))) : most);
  const tellQuality = () => { $<HTMLSelectElement>('quality').value = pace ? 'auto' : q; num('q-auto', pace ? `Automatic (${names[q]})` : 'Automatic'); num('q-note', !pace ? 'Your choice is kept for the next visit.' : pace.heldAt ? `Your screen draws about ${Math.round(1000 / pace.heldAt)} pictures a second, whatever the quality.` : q !== pace.first ? `Lowered from ${names[pace.first]}, because the picture was not smooth. Choose another quality to keep it.` : 'Automatic lowers the quality when the picture is not smooth.'); };
  const setQuality = (v: string | null, remember = false) => { const own_ = v && v in QUALITY; const top = highest, low = own_ || remember ? null : lowered(); if (remember) { noteLow(null); rough = false; lagged = 0; } pace = own_ || manual ? null : makePace(low ?? top, 60, top); q = own_ ? (v as Q) : manual ? top : (low ?? top); if (remember) try { if (own_) localStorage.setItem(Q_KEY, q); else localStorage.removeItem(Q_KEY); } catch { /* private window */ } tellQuality(); };
  /** Shade close to things (shade.ts), for the two higher qualities: at the bench the contact only, at the range the soft shadows too. */
  const shades: { studio?: Shade; range?: Shade; hall?: Shade } = {}, shadeOf = (m: typeof mode | 'hall'): Shade | null => { const on = QUALITY[q].ao; if (on) shades[m] ??= m === 'hall' ? makeShade(hallView.hall!.scene, hallView.hall!, true) : m === 'studio' ? makeShade(studio.scene) : makeShade(theRange().scene, theRange(), true); for (const s of Object.values(shades)) s.setOn(on); return on ? shades[m]! : null; };
  // The buffers and the effects of the picture are made once and stay. At Ultra on a wide screen one set takes several hundred MB on the graphics card, so nothing of it may be left behind when the tab, the size or the quality changes.
  // Only the scene is drawn with several samples for each pixel and with depth. What comes after it covers the whole picture, so its buffer (the first of the two) has neither
  const effects = { finish: new ShaderPass(FINISH), sensor: new ShaderPass(SENSOR), bloom: makeBloom(8, 8), smaa: new SMAAPass(8, 8) }; let madeFor = '';
  const buffers = (w: number, h: number, px: number, samples: number) => {
    const key = [w, h, px, samples].join(); if (key === madeFor) return; madeFor = key; renderer.setPixelRatio(px); renderer.setSize(w, h, false);
    composer ??= new EffectComposer(renderer, new THREE.WebGLRenderTarget(8, 8)); for (const p of Object.values(effects)) p.setSize(8, 8); /* frees their buffers. One that is used gets its size when it is added */ composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); const kind = { type: THREE.HalfFloatType };
    composer.renderTarget1 = new THREE.WebGLRenderTarget(w * px, h * px, { ...kind, depthBuffer: false }); composer.renderTarget2 = new THREE.WebGLRenderTarget(w * px, h * px, { ...kind, samples, resolveDepthBuffer: false }); composer.passes = []; composer.setPixelRatio(px); composer.setSize(w, h);
  };
  /** Draws all passes. The composer changes its two buffers over after each effect, and an uneven number of them would leave the scene the wrong one next time. */
  const compose = () => { composer.writeBuffer = composer.renderTarget1; composer.readBuffer = composer.renderTarget2; composer.render(); };
  const build = () => {
    const c = QUALITY[q], w = stage.clientWidth, h = stage.clientHeight, px = sharp(w, h, c.px);
    buffers(w, h, px, c.samples); eye.size(w, h); stale = true; pace?.rest(); refit();
    const inHall = hallView.on, scene = inHall ? hallView.hall!.scene : mode === 'studio' ? studio.scene : range.scene; if (inHall) hallView.hall!.quality(c); composer.passes = []; renderPass = new RenderPass(scene, cam); composer.addPass(renderPass);
    shade = shadeOf(inHall ? 'hall' : mode); shade?.size(w * px, h * px, q === 'ultra', mode === 'studio' && !inHall ? 0.14 : 0.5); if (mode === 'range') range.quality(c); studio.shadows(c.shadow); shade?.ready();
    finish = effects.finish; finish.uniforms.uAsp.value = w / h; sensor = bloom = null; yard?.bounce.show(view === 'normal'); hallView.hall?.bounce.show(view === 'normal'); // the views of a sensor are without bounced light
    if (view !== 'normal') { sensor = effects.sensor; sensor.uniforms.uMode.value = VIEW_ID[view]; sensor.uniforms.uPx.value.set(1 / (w * px), 1 / (h * px)); composer.addPass(sensor); return; }
    if (shade && c.ssr) composer.addPass(shade.keep); // the picture as the scene left it, for the reflections of the next one (shade.ts)
    if (c.bloom) composer.addPass((bloom = Object.assign(effects.bloom, GLOW))); // the range sets its own, by the time of day
    composer.addPass(finish); if (smoothed(c.samples, matchMedia('(pointer: coarse)').matches, rough)) composer.addPass(effects.smaa);
    if (gl.isContextLost()) return; // it is built again when the card is back
    // compile every effect now, the hidden ones too, so that nothing stutters at ignition
    renderer.setRenderTarget(composer.renderTarget1); renderer.compile(scene, cam); renderer.setRenderTarget(null);
  };

  /** Camera and target of each view. For a view that is fitted (see `shown`) only the direction counts. */
  const angleOf = (name: string): [number[], number[]] => {
    const range = name.startsWith('range') ? theRange() : { exit: new THREE.Vector3(0.711, 1.24, 0), size: 1 }; // the views of the bench do without the range
    const { throatX } = nozzlePath(D), nx = studio.axisAt(throatX), nk = Math.max(0.4, (D.caseOd / 200) * studio.fitTo), dx = range.exit.x - 0.711, hy = range.exit.y, tiny = nearer(shotDesign().caseOd), Lm = overall(shotDesign()).length / 1000, k = Math.min(3, Math.max(0.8 * tiny, (Lm + 0.058) / 1.31, range.size)), wide_ = 1.02 * Lm + 0.35 * (shotDesign().caseOd / 200), near = Math.min(2.2, Math.max(0.65 * tiny, shotDesign().caseOd / 200, (Lm + 0.058) / 2.6));
    const tubeR = (D.caseOd / 2000) * studio.fitTo, domeAt = studio.axisAt(domeOf(D).x), jointAt = studio.axisAt(D.grainLength / 2 + 0.24 * D.caseOd);
    return ({
      'studio.iso': [[-0.62, 0.66, 1.5], [0.03, -0.03, 0]], 'studio.side': [[0, 0.0001, 1], [0, 0, 0]], 'studio.nozzle': [[nx - 0.015 + 0.51 * nk, -0.01 + 0.43 * nk, 0.78 * nk], [nx - 0.015, -0.01, 0]],
      'studio.wear': [[0.1, 0.24, 1], [0, 0, 0]], 'studio.case': [[-0.18, 0.66, 1.3], [0, 0, 0]], 'studio.seam': [[-0.1 * nk, 0.2 * nk + 0.557 * tubeR, 0.3 * nk + 0.83 * tubeR], [0, 0.557 * tubeR, 0.83 * tubeR]],
      'studio.dome': [[domeAt - 0.13 * nk, 0.2 * nk, 0.38 * nk], [domeAt - 0.012 * nk, 0.066 * nk, 0]], 'studio.joint': [[jointAt + 0.13 * nk, 0.21 * nk, 0.34 * nk], [jointAt + 0.02 * nk, 0.082 * nk, 0]],
      'range.wide': [[1.55 + dx - 2.05 * k, hy + 0.17 + 0.08 * k, 5.6 * k], [1.55 + dx, hy + 0.17, 0]], 'range.motor': [[range.exit.x - 0.46 * Lm, range.exit.y + 0.2 * wide_, 1.28 * wide_], [range.exit.x - 0.46 * Lm, range.exit.y - 0.02 * Lm, 0]], 'range.close': [[0.72 + dx - 1.07 * near, hy + 0.36 * near, 2.3 * near], [0.72 + dx, hy, 0]], 'range.down': [[0.3 + dx + 7.9 * k, hy - 0.3 * tiny, 4 * k], [0.3 + dx, hy + 0.25 * tiny, 0]], 'range.far': [[5.5 + dx - 9 * k, 2.6, 17 * k], [5.5 + dx, 3.4, 0]],
      'studio.map': [[1.25, 0.62, 1.15], [0, 0, 0]], 'range.stand': [[range.exit.x - 0.46 * Lm - 0.5, range.exit.y + 0.12, 1.28 * wide_ + 1], [range.exit.x - 0.46 * Lm, range.exit.y - 0.1, 0]], 'range.after': [[2.2 + dx - 3.4 * k, hy + 0.85, 9.4 * k], [2.2 + dx, hy + 0.25, 0]],
    } as Record<string, [number[], number[]]>)[name];
  };
  const at3v = (v: THREE.Vector3): At => [v.x, v.y, v.z];
  const eye = makeCamera(cam, ctl, { wake: () => { turning = 2; }, taken: () => { seat = ''; hallView.film.let(); marks(); }, back: () => refit(), jump: reduce || manual, keep: (at, aim) => { if (mode !== 'range') return false; const r = range.roof, t = aimIn(at3v(aim), r); if (t) { at.set(at.x + t[0] - aim.x, at.y + t[1] - aim.y, at.z + t[2] - aim.z); aim.set(...t); } const p = keepIn(at3v(at), at3v(aim), r, range.middle); if (p) at.set(...p); return !!(t || p); } });
  // `seat` is the view in use. It is fitted again when the motor, the picture or a card over it changes. '' when the player has turned it
  let seat = '', fitSoon = false, hereDir = [0, 0, 1], hereLens = LENS; const refit = () => { fitSoon = true; wake(); }, marks = () => { for (const b of document.querySelectorAll<HTMLButtonElement>('[data-view]')) b.setAttribute('aria-pressed', String(b.dataset.view === (wish || seat))); };
  /** What a view has to show, as points in the scene, and the room that it leaves round them, px. Null for a view with a place of its own. */
  const shown = (name: string, toward: V3): { points: V3[]; room: Inset } | null => {
    const W = stage.clientWidth, small = W < px(560), out = exploded ? 1 : 0, lines = plain() && lined() && !studio.beside, all = (e: number, x = e): Inset => ({ l: x, r: x, t: e, b: e }), d = shotDesign();
    if (name === 'studio.nozzle') return { points: studio.around(out, ['closure', 'throat', 'cone', 'bolts'], lines ? toward : null), room: lines ? { l: px(30), r: px(58), t: px(26), b: px(20) } : all(small ? 18 : 44) };
    if (name === 'studio.wear') return { points: studio.wallAround(), room: all(small ? 8 : 18) };
    if (name === 'studio.map' || name === 'studio.case') return { points: studio.around(0, ['case'], null), room: all(small ? 14 : 34) };
    if (/^studio.(iso|side|here)$/.test(name)) return { points: studio.around(out, null, lines ? toward : null), room: out ? all(small ? 30 : 52, small ? 12 : 30) : lines ? { l: px(52), r: px(58), t: px(30), b: px(24) } : all(small ? 16 : 34) };
    if (!/^range.(motor|close)$/.test(name)) return null;
    const R = d.caseOd / 2000, x1 = range.exit.x, x0 = x1 - overall(d).length / 1000, y = range.exit.y, K = range.size, ring = (x: number, r: number): V3[] => Array.from({ length: 8 }, (_, i) => [x, y + r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4)]);
    if (name === 'range.close') return { points: [...ring(x1 - 0.42 * Math.max(0.5 * Math.min(1, d.caseOd / 100), d.caseOd / 200), R * 1.18), ...ring(x1 + 0.55 * K, 0.16 * K)], room: all(small ? 8 : 20) };
    const sz = standScale(d.caseOd), motor = [...ring(x0 - 0.06 * sz, R * 0.6), ...ring(x0 + 0.1 * sz, R), ...ring(x1, Math.max(R, d.exitD / 2000))]; if (name === 'range.motor') return { points: motor, room: all(small ? 14 : 34) };
    const floor = Math.max(0.05, y - Math.max(0.95 * (x1 - x0), K)); return { points: [...motor, [x0 - Math.min(0.35, 0.3 * (x1 - x0)), floor, 0.3], [x1, floor, 0.3], ...(name === 'range.wide' ? ring(x1 + 3.3 * K, 0.42 * K) : [])], room: all(small ? 8 : 24) };
  };
  /** The cards that lie over the picture now, px. */
  const cards = (all = '#legend, #verdict, #wall, #beside, #reel, [data-playing="yes"] #hall-say'): Rect[] => { const s = stage.getBoundingClientRect(); return [...document.querySelectorAll<HTMLElement>(all)].flatMap((e) => { if (e.offsetParent === null) return []; const r = e.getBoundingClientRect(); return r.height && r.top < s.bottom - 4 && r.bottom > s.top + 4 && r.left < s.right && r.right > s.left ? [{ x0: r.left - s.left, x1: r.right - s.left, y0: r.top - s.top, y1: r.bottom - s.top }] : []; }); };
  /** Where the camera must stand for a view, with the motor as large as the free part of the picture allows. */
  const viewOf = (name: string): Place => {
    if (name.startsWith('hall.')) { const W = stage.clientWidth, H = stage.clientHeight, all = freeParts(W, H, cards()), q = all.reduce((a, b) => ((W - a.l - a.r) * (H - a.t - a.b) >= (W - b.l - b.r) * (H - b.t - b.b) ? a : b)), e = px(10); return hallView.hall!.place(name === 'hall.close' ? 'close' : name === 'hall.wide' ? 'wide' : name === 'hall.screen' ? 'screen' : 'near', LENS, W, H, { l: q.l + e, r: q.r + e, t: q.t + e, b: q.b + e }); }
    if (name === 'range.auto') name = autoOf(); const [p, to] = name === 'studio.here' ? [hereDir, [0, 0, 0]] : angleOf(name), W = stage.clientWidth, H = stage.clientHeight, free = freeParts(W, H, cards()), see = shown(name, [p[0] - to[0], p[1] - to[1], p[2] - to[2]]), mid = (q: Inset) => [(q.l - q.r) / 2, (q.t - q.b) / 2];
    if (!see) { const q = free.reduce((a, b) => ((W - a.l - a.r) * (H - a.t - a.b) >= (W - b.l - b.r) * (H - b.t - b.b) ? a : b)), k = Math.max(1, (1.25 * H) / (W - q.l - q.r), (0.8 * H) / (H - q.t - q.b)); const d = shotDesign(); return (name.startsWith('range') ? rangePlace(name, { exit: range.exit, head: range.exit.x - overall(d).length / 1000, R: d.caseOd / 2000, K: range.size, near: nearer(d.caseOd), also: range.person ? [0, 1.75].flatMap((y) => [-0.3, 0.3].map((x): V3 => [range.person!.x + x, y, range.person!.z])) : [] }, LENS, W, H, q) : null) ?? [p.map((v, i) => to[i] + k * (v - to[i])), to, mid(q)]; }
    const lens = name === 'studio.side' ? LONG_LENS : name === 'studio.here' ? hereLens : LENS; // Side is an elevation, as on a drawing: with the motor cut open, half a section above and the outside below
    const fits = free.map((q) => { const keep = { l: q.l + see.room.l, r: q.r + see.room.r, t: q.t + see.room.t, b: q.b + see.room.b }; return { keep, ...fitView(see.points, [p[0] - to[0], p[1] - to[1], p[2] - to[2]], lens, W, H, keep) }; }), best = fits.reduce((a, b) => (b.size > a.size ? b : a));
    const at = mid(best.keep); if (lens !== LONG_LENS) return [best.pos, best.target, at, lens];
    // an elevation looks along or across the axis itself, or a long motor would be seen a little from the side: what the fit asks for beside it is done by moving the picture on the film
    const f = best.pos.map((v, i) => best.target[i] - v), far = Math.hypot(...f), n = f.map((v) => v / far), along = n[1] * best.target[1] + n[2] * best.target[2], d = [0, 1, 2].map((i) => (i ? best.target[i] : 0) - along * n[i]), px_ = H / (2 * far * Math.tan((lens * Math.PI) / 360)), r = Math.hypot(n[0], n[2]) || 1, right = [-n[2] / r, 0, n[0] / r], up = [right[1] * n[2] - right[2] * n[1], right[2] * n[0] - right[0] * n[2], right[0] * n[1] - right[1] * n[0]], dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    return [best.pos.map((v, i) => v - d[i]), best.target.map((v, i) => v - d[i]), [at[0] - px_ * dot(d, right), at[1] + px_ * dot(d, up)], lens];
  };
  const look = (v: Place, time = 0.5) => { seat = ''; marks(); eye.go(v, time); };
  /** Take a view by name, and stay fitted to it. */
  let wish = ''; // the view of the workshop that was asked for before the workshop stands
  const aimAt = (name: string, time = 0.5) => { wish = ''; if (name.startsWith('hall.') && !hallView.hall) { wish = name; return marks(); } if (name === 'studio.here') { const v = cam.position.clone().sub(ctl.target); hereDir = v.toArray(); hereLens = eye.lens; } eye.go(viewOf(name), time); seat = name; marks(); };
  /** The camera that follows the firing: the motor on its stand, back for the flame, and further back after a burst. */
  let cooling = 0; // how much the air over the hot nozzle shimmers after the burn, 0 to 0.5
  const lensNow = { hold: 0, strength: 1, radius: 1, threshold: 1 }; // the camera of the seat, as it is now: it follows a new seat within half a second
  const autoOf = () => { const f = firing; return !f || t < -0.6 ? (stage.clientWidth < px(560) ? 'range.motor' : 'range.stand') : f.burst && t > f.burst.t + 0.36 ? 'range.after' : !staysWide(t, f.burnTime) ? 'range.motor' : following(Math.min(t, f.burnTime), f.burnTime); };
  let autoWas = '', lensSeat = '', lensWas = ''; // lensSeat: the seat whose camera is set (seatLook in lib/game/seen.ts). A hand that turns the picture keeps the camera of the seat it came from
  /** Once in each frame: follow the firing, and fit again if something has asked for it. */
  const keepSeat = () => {
    if (seat === 'range.auto') { const n = autoOf(); if (n !== autoWas) { const first = !autoWas; autoWas = n; eye.go(viewOf(n), first ? 0 : n === 'range.wide' ? 0.9 : calm ? 3 : 2); fitSoon = false; } } else autoWas = '';
    if (mode === 'range' && seat) lensSeat = seat === 'range.auto' ? autoWas : seat;
    if (fitSoon && !eye.held && !shape?.busy) { fitSoon = false; if (seat) { const p = viewOf(seat); if (eye.off(p) > 0.012) eye.go(p, 0.45); } }
  };
  const tips = makeTips();
  // Make is the bench with other panes round it: the motor is closed there and without paint, so that the seam or the marks of the route can be seen
  // The machine hall of the page Make (hall/view.ts). It is built when Make is opened for the first time
  const hallView = makeHallView({ renderer, materials: M, design: () => D, making: () => making && mode === 'studio', calm: reduce, changed: (on) => { limits(on); build(); if (!on && making && mode === 'studio') aimAt('studio.case', 0); wake(20); }, aim: (time, view = 'near') => { const w = wish; aimAt(w || `hall.${view}`, time); if (!document.body.dataset.hallReady) wish = w; }, plan: () => making_.shown, mark: (day) => making_.mark(day), moved: refit, place: (look) => viewOf(`hall.${look}`), put: (p) => eye.go(p, 0), held: () => eye.held, low: () => phone() || q === 'low', ready: (o, hall) => { renderer.setRenderTarget(composer.renderTarget1); renderer.compile(o, cam, hall.scene); renderer.setRenderTarget(null); },
    compile: function* (hall) { hall.quality(QUALITY[q]); for (const o of [...hall.scene.children]) { let lamp = false; o.traverse((v) => { lamp ||= (v as THREE.Light).isLight; }); if (lamp || (o as THREE.Object3D & { camera?: unknown }).camera) continue; for (const part of o.children.length ? [...o.children] : [o]) { renderer.setRenderTarget(composer.renderTarget1); renderer.compile(part, cam, hall.scene); renderer.setRenderTarget(null); yield; } } } });
  const limits = (on: boolean) => { if (mode !== 'studio') return; eye.limits(on ? 0.45 : fea() ? 0.07 : 0.25, on ? 24 : 9); ctl.maxPolarAngle = Math.PI * (on ? 0.495 : 0.62); };
  let making = false, openWas: boolean | null = null; const worn = () => (making ? { ...D, paint: undefined, name: '' } : D);
  const setMaking = (v: boolean) => { if (v === making) return; if (v) { show(''); if (exploded) setExplode(false); } making = v; document.body.dataset.make = v ? 'yes' : ''; if (v) { openWas = studio.section; setSection(false); } else { if (openWas && !studio.section) setSection(true); openWas = null; } if (D.paint || D.name || firm().name) studio.restyle(worn()); select(v ? null : item); };
  /** Expert is on (depth.ts): only then the page has anything about the resonance of the chamber. */
  const deep = () => document.body.dataset.depth !== 'simple'; let inMotor = () => {}; // inMotor: the choices under Show that look inside the motor
  let rangeFold: ReturnType<typeof makeRangeFold> | null = null;
  const go = (tab: typeof mode | 'make') => {
    if (tab === 'range' && noCard()) return; if (tab === 'range') inMotor(); if (tab !== 'studio') panel.away(); /* a note on where the design came from has done its work */
    const m = tab === 'make' ? 'studio' : tab; panel.picker.leave(); endLost(); rack.hide(); watched = null; cue('tab'); sound.at(m === 'range'); setMaking(tab === 'make'); if (mode === 'studio' && view !== 'normal') { setView('normal', false); home(false); }
    mode = m; document.body.dataset.mode = m; document.body.dataset.show = ''; stats.hidden = m === 'range' && shot !== 'own'; for (const b of document.querySelectorAll<HTMLButtonElement>('[data-go]')) b.setAttribute('aria-pressed', String(b.dataset.go === tab));
    eye.limits(m === 'studio' ? (fea() ? 0.07 : 0.25) : 0.45 * nearer(shotDesign().caseOd), m === 'studio' ? 9 : 60); ctl.maxPolarAngle = m === 'studio' ? Math.PI * 0.62 : Math.PI * 0.492;
    autoScale(false); if (m === 'range') { warned = null; sound.still(0.12); fall.clear(); range.setDesign(shotDesign()); range.people.enter(); firing = null; t = -1e9; fan = []; heat = null; skip = false; resetReadout(); if (whose() === 'contract') setTemp(temps.contract = tempOf(panel.order, 0)); tellCall(); rangeFold?.enter(whose() === 'contract'); } verdict('', '');
    if (!document.activeElement?.getClientRects().length || (m === 'range' && document.activeElement.matches('[data-go=range]')) /* the space bar fires after the tab as it does after “Take it to the range”: on the tab it would only press the tab again */ || (document.body.dataset.ready && document.activeElement === document.body)) $(m === 'range' ? 'b-fire' : 'b-check').focus({ preventScroll: true }); // the button that was pressed has gone
    setView('normal', false); build(); chart(); legend(); tellStats(); if (m === 'studio') setBurn(webT); /* the readings are those of the slider again */ autoWas = ''; tips.close(); making_.show(making); hallView.tell(); if (making) hallView.hall?.folk.enter(); hallView.follow(); limits(hallView.on); if (making) setTimeout(() => tips.tell('make'), 400); aimAt(hallView.on ? 'hall.near' : making ? 'studio.case' : m === 'studio' ? (layer === 'map' ? 'studio.map' : 'studio.iso') : 'range.auto', 0); wake(20);
  };

  // ---- panels ----
  const mm = (v: number, d = 1) => `${v.toFixed(d)} mm`, site = document.body.dataset.site ?? '/';
  /** What makes the largest diameter of the motor: the flange, the ring of a threaded closure, or the lip of the cone. */
  const widest = (dia: number) => (Math.abs(dia - D.exitD - 11 * (D.caseOd / 200)) < 1e-6 ? 'exit cone' : D.joint === 'thread' ? 'end ring' : D.joint === 'pins' ? 'pin ring' : 'flange');
  /** The few words beside a part in the list: what it is made of, and each choice that is not the plain one. */
  const brief = (): Record<Item, string> => {
    const b = D.bolts ?? { n: 24, size: 8, cls: '10.9' }, o = overall(D), n = segmentsOf(D).n, more = (part: 'charge' | 'insulation' | 'cone' | 'closure') => choicesOf(part, D).filter((c) => !/Mat$|^insul$|^joint$/.test(c.key)).map((c) => optionOf(c, D)).map((q) => q.short ?? q.name).filter(Boolean), list = (...q: string[]) => q.join(', '), metal = closureOf(D).name.split(' ')[0];
    return { grid: D.mount ? mountStuff(D) : 'Steel', motor: `⌀ ${D.caseOd.toFixed(0)} × ${o.length.toFixed(0)} mm`, plug: metal, case: optionOf(choiceOf('caseMat'), D).name.split(',')[0], insulation: list(insulOf(D).name.split(',')[0], ...more('insulation')), charge: list(...more('charge'), ...(n > 1 ? [`${n} segments`] : [])), propellant: D.mixName ?? `${propOf(D).name.split(' ').pop()}${D.burn || D.mix ? ', changed' : ''}`, closure: list(metal, ...more('closure')), bolts: D.joint === 'thread' ? 'Thread' : D.joint === 'pins' ? `${D.pins?.n ?? ''} pins`.trim() : `${b.n} × M${b.size}`, seal: sealOf(D).name.split(' ')[0], throat: insertOf(D).name, cone: list(coneOf(D).name, ...more('cone')) };
  }, held_ = (): string => ({ thread: 'Closure thread', pins: 'Closure pins' })[D.joint as string] ?? 'Closure bolts';
  /** For each part: name, topic page and results. The results leave out what the summary under them says. */
  const parts = (): Record<Item, { name: string; page: string; rows: [string, string][] }> => {
    const { exitX, throatX } = nozzlePath(D), o = overall(D), P = propOf(D), dry = Object.values(masses()).reduce((a, b) => a + b, 0), total = dry + ref.propMass, S = strengths(D), max = Math.max(...ref.frames.map((f) => f.hoop)), thread = D.joint === 'thread', kg = (v: number) => `${v.toFixed(v < 10 ? 2 : 1)} kg`, mpa = (v: number) => `${v.toFixed(1)} MPa`, metal = metalOf(D), seal = sealOf(D), size = 3.9 * (D.caseOd / 200), segs = segmentsOf(D), deg = (v: number) => `${v} °C`.replace('-', '−');
    const held: [string, string][] = Number.isFinite(S.closure) ? [['Closure blows off at', mpa(S.closure)], ['Peak pressure', mpa(ref.peak)]] : [['Status', 'Drawn only, not checked']];
    return {
      grid: D.mount ? mountPart(D, studio.mass.grid ?? 0) : gridPart(D, studio.mass.grid ?? 0),
      motor: { name: 'Whole motor', page: 'motor/charge-design', rows: [['Case diameter', mm(D.caseOd, 0)], [`Widest, at the ${widest(o.dia)}`, mm(o.dia, 0)], ['Overall length', mm(o.length, 0)], ['Propellant share', `${((100 * ref.propMass) / total).toFixed(0)}%`], ['Weakest part', `${WEAK[ref.weakest]}, ${mpa(ref.burstPressure)}`]] },
      case: { name: 'Case', page: metal.look === 'wound' ? 'motor/composite-cases' : 'motor/case-sizing', rows: [[metal.look === 'wound' ? 'Strength round the case' : 'Ultimate strength', `${D.uts} MPa`], ['Joint efficiency', String(D.jointEff)], ['Hoop stress at peak', `${max.toFixed(0)} MPa`], ['Tube bursts at', mpa(S.case)], ['Domes burst at', mpa(S.dome)], ['Case tube', kg(tubeMass(D, 0).shell)], ...(stress.on && stress.first ? [[metal.look === 'wound' ? 'First fibres break at' : 'First yield at', mpa(stress.first.p)]] as [string, string][] : []), ['Mass, with domes and ends', kg(studio.mass.case)]] },
      insulation: { name: 'Insulation', page: 'motor/insulation', rows: [['Inner diameter', mm(liningOd(D))], ...heatPairs(bench.bond, panel.sandbox ? seenNow().bond.peak : panel.checked ? panel.review().checks.find((c) => c.key === 'heat')!.is : null, terms().tHot, caseLimit(D, terms())), ['Charred behind the charge', mm(bench.char)], ['Charred at the ends', mm(bench.bond.ends.char)], ...(D.hotInsulation ? [] : [['Insulation on the tube', kg(tubeMass(D, 0).liner)] as [string, string]]), ['Mass, with the ends', kg(studio.mass.insulation)]] },
      charge: { name: 'Charge', page: 'motor/propellant-grain', rows: [...(segs.n > 1 ? [['Each segment', mm(segs.each, 0)]] as [string, string][] : []), ['Web', mm(bb.web)], ['Mass', kg(ref.propMass)], ['Burning area, max ÷ min', ref.areaRatio.toFixed(2)]] },
      propellant: { name: 'Propellant', page: 'motor/propellant', rows: [['Peak pressure', mpa(ref.peak)], ['Burn law measured', `${P.range[0]} to ${P.range[1]} MPa`], ['Note', 'Invented for this game']] },
      throat: { name: 'Nozzle throat', page: 'motor/nozzle', rows: [['After the burn', mm(ref.frames[ref.frames.length - 1].throat, 2)], ['Wear, graphite is 1', `${+wearIndex(insertOf(D)).toPrecision(2)}`], ['Mass', kg(studio.mass.throat)]] },
      cone: { name: 'Exit cone', page: 'motor/nozzle', rows: [['Area ratio', ((D.exitD / D.throatD) ** 2).toFixed(1)], ['Exit Mach number', studio.machMax.toFixed(2)], ['Throat to exit', mm(exitX - throatX, 0)], ['Mass', kg(studio.mass.cone)]] },
      closure: { name: 'Aft closure', page: 'motor/closures', rows: [['Seal diameter', mm(2 * caseRi(D))], ...(thread ? [['Thread length', mm(threadLength(D))]] as [string, string][] : []), ...held, ['Mass', kg(studio.mass.closure)]] },
      seal: { name: 'O-ring', page: 'seals/o-ring-design', rows: [['Section', mm(size)], ['Usual range', `${deg(seal.min)} to ${deg(seal.max)}`], ['Status', 'Drawn only, not checked']] },
      bolts: { name: held_(), page: 'joints/bolted-joints', rows: held },
      plug: { name: 'Front plug', page: 'motor/closures', rows: [['Bolts', '8'], ['Load path', 'Pushes on the load cell'], ['Mass', kg(studio.mass.plug)]] },
    };
  };
  // ---- the summary beside the picture: always there, with the change from the design before ----
  const stats = $<HTMLDetailsElement>('stats'); if (phone()) stats.open = false; let last: number[] | null = null, base: number[] | null = null, sandboxWas: boolean | null = null;
  /** The cost of one motor of the batch, as in its plan. A plan takes some 40 ms, so while a size is dragged the quick sum stands in for it, times what the plan came to against it the last time. */
  let again = 1; const costNow = (settled: boolean) => { const quick = costOf(D, masses(), ref.propMass, batchOf().qty).total; if (settled) again = planOf(D, bb, batchOf()).cost / quick; return quick * again; };
  /** On a phone the sizes stand far under the picture: a small motor stays with them. */
  const mini = makeMini(stage, document.querySelector<HTMLElement>('.right-pane.studio')!, { wanted: () => mode === 'studio' && !making && !document.body.dataset.pick, up: () => stage.scrollIntoView({ block: 'end', behavior: calm ? 'auto' : 'smooth' }) }), KEEN = ['Peak pressure', 'Impulse', 'Total mass'], PAID = ['Cost of one motor', 'Impulse', 'Total mass']; // on a contract the first number is the cost beside the pay: the pressure is told by the line of the strength, and the cost was told nowhere near the sizes
  const simple_ = () => isSimple();
  new MutationObserver(() => { if (document.body.dataset.ready) summary(true); }).observe(document.body, { attributes: true, attributeFilter: ['data-depth'] }); // Simple and Expert name the numbers differently: the summary follows the switch at once
  const summary = (settled: boolean) => {
    const sb = panel.sandbox, total = Object.values(masses()).reduce((a, b) => a + b, 0) + ref.propMass, g = 9.80665, two = (v: number) => v.toFixed(Math.abs(v) < 10 ? 2 : 1), money = (v: number) => sayLine('cost', v), num = (t: string) => +t.replace(/[^\d.]/g, ''); // a change is the difference of the two numbers as they stand on the screen
    const rows: [string, number, (v: number) => string][] = [['Total mass', total, (v) => `${v < 1000 ? two(v) : amount(v)} kg`], ...(panel.lesson === 'whole' ? [['Tube, liner, charge', tubeMass(D, ref.propMass).total, (v: number) => `${two(v)} kg`] as [string, number, (v: number) => string]] : []), ['Cost of one motor', Math.round((tried ? (tried.cost ?? costNow(false)) : costNow(settled)) / 10) * 10, money], ['Impulse', ref.impulse / 1e3, (v) => `${amount(v)} kN·s`], ['Specific impulse', ref.impulse / ref.propMass / g, (v) => `${v.toFixed(0)} s`], ['Peak pressure', ref.peak, (v) => `${v.toFixed(1)} MPa`], ['Action time', ref.action, (v) => `${v.toFixed(1)} s`]];
    const now = rows.map((r) => r[1]); if (sandboxWas !== sb) { last = base = null; sandboxWas = sb; mini.fresh(); }
    if (!own && last && now.some((v, i) => Math.abs(v - last![i]) > 1e-9 * Math.abs(v))) base ??= last; const from = own ? last : base; // a motor that is tried stands against the one on the bench
    stats.querySelector('summary')!.firstChild!.textContent = `${D.name ?? 'Motor summary'} `;
    const called = (a: string) => sameName(a, simple_()); // one name for one thing: in Simple the contract's word (linenames.ts)
    stats.querySelector('dl')!.replaceChildren(...rows.flatMap(([a, v, f], i) => { const was = from ? f(from[i]) : f(v), text = f(v), up = num(text) - num(was), places = /\.(\d+)/.exec(text)?.[1].length ?? 0, by = text[0] === '£' ? f(Math.abs(up)) : Math.abs(up).toLocaleString('en-GB', { minimumFractionDigits: places, maximumFractionDigits: places }); return [h('div', {}, h('dt', {}, called(a)), h('dd', {}, text), h('dd', { className: 'ch' }, was === text ? '' : `${up > 0 ? '+' : '−'}${by}`))]; }));
    const told = [...stats.querySelectorAll('dl > div')].map((e) => [...e.children].map((q) => q.textContent ?? '')); if (!own) mini.set(D, settled, (sb ? KEEN : PAID).map((name) => told.find((q) => q[0] === called(name))).flatMap((q) => (q ? [{ name: q[1][0] === '£' ? `Cost, pays ${pounds(payOf(panel.order))}` : q[0].replace('Total mass', 'Mass'), value: q[1], by: q[2], warn: q[1][0] === '£' && num(q[1]) > payOf(panel.order) }] : []))); if (settled && !own) { last = now; base = null; } for (const e of stats.querySelectorAll('dt')) explain(e); told_ = false; tellStats();
    if (settled && !own && stats.querySelector('dd.ch:not(:empty)')) { tips.done('missed'); if (tips.on === 'changed') tips.done('changed'); /* read, or not wanted */ else setTimeout(() => tips.tell('changed'), 500); }
  };
  // Over the range the same box tells how the firing went, once it has ended. At the bench it warns of a peak that the motor cannot hold
  let told_ = false;
  const tellStats = () => {
    const f = mode === 'range' && shot === 'own' && ended() ? firing : null, m = f && taken!.report, w = f && plan!.report, head = stats.querySelector('summary')!, dl = stats.querySelector('dl')!, small = head.querySelector('small')!, title = (a: string, b: string) => { head.firstChild!.textContent = `${a} `; small.textContent = b; };
    svg.setAttribute('aria-label', `Chamber pressure and thrust against time. ${f ? 'This firing' : 'Predicted at 20 °C'}: peak ${(m?.peak.v ?? ref.peak).toFixed(1)} MPa, ${f?.burst ? `burst after ${f.burst.t.toFixed(2)}` : (m?.action.v ?? ref.action).toFixed(1)} s, ${amount(m?.impulse.v ?? ref.impulse / 1000)} kN·s.`);
    if (f && m && w) {
      const row = (a: string, v: string, was: string, bad = false) => h('div', { className: bad ? 'bad' : '' }, h('dt', {}, a), h('dd', {}, v), h('dd', { className: 'ch' }, was)), burned = burnedMass(D, f), s = (v: number) => `${v.toFixed(v < 1 ? 2 : 1)} s`;
      title('This firing', `measured at ${firedSo()}`); dl.replaceChildren(row(sameName('Impulse', simple_()), `${amount(m.impulse.v)} kN·s`, `predicted ${amount(w.impulse.v)}`), row(sameName('Peak pressure', simple_()), `${m.peak.v.toFixed(1)} MPa`, `predicted ${w.peak.v.toFixed(1)}`, !!f.burst), f.burst || !Number.isFinite(m.action.v) ? row('Burst after', s(f.burst?.t ?? 0), `burn time predicted ${w.action.v.toFixed(1)}`, true) : row(sameName('Action time', simple_()), s(m.action.v), `predicted ${w.action.v.toFixed(1)}`),
        row('Specific impulse', !f.burst ? `${m.isp.v.toFixed(0)} s` : burned > 0 ? `${(f.impulse / burned / 9.80665).toFixed(0)} s` : '–', f.burst ? 'of what burned' : `predicted ${w.isp.v.toFixed(0)}`), row('Throat', mm(m.dPost.v, 2), `new ${m.dPre.v.toFixed(2)}`), row('Holds, as built', `${f.burstPressure.toFixed(1)} MPa`, `drawn ${ref.burstPressure.toFixed(1)}`)); told_ = true; for (const e of stats.querySelectorAll('dt')) explain(e); return;
    }
    if (told_) { summary(true); return; } // the box still holds a firing
    besideGauges(dl, mode === 'range' && !own ? standOf(D, ref, bb).report : null);
    if (!f) title(D.name ?? 'Motor summary', own ? 'and the change from now' : mode === 'range' ? 'at 20 °C, and on the gauges' : 'at 20 °C');
    const peak = [...dl.children].find((e) => /^Peak/.test(e.firstChild!.textContent!)); peak?.classList.toggle('bad', panel.sandbox && burstAt !== null); if (peak && panel.sandbox && burstAt !== null) peak.lastChild!.textContent = burstAt < 0.01 ? 'Bursts at ignition' : `Bursts at ${burstAt.toFixed(1)} s`;
  };
  /** The parts as they hang together: what stands under a part is held by it. */
  const ITEMS: [key: Item, depth: number][] = [['motor', 0], ['plug', 1], ['case', 1], ['insulation', 2], ['charge', 2], ['grid', 3], ['propellant', 3], ['closure', 1], ['bolts', 2], ['seal', 2], ['throat', 2], ['cone', 2]]; let item: Item = 'motor', sizes = true;
  /** What holds the charge is a part of its own only when the charge stands free, or was put into its case in whole. */
  const gridRow = () => { const li = document.querySelector<HTMLElement>('#tree button[data-part="grid"]')?.parentElement, on = isLoose(D) || !!D.mount; if (li) li.hidden = !on; if (item === 'grid' && !on) queueMicrotask(() => select('charge')); };
  const listParts = () => { gridRow(); const all = brief(); for (const b of document.querySelectorAll<HTMLButtonElement>('#tree button')) { const k = b.dataset.part as Item, p = { name: k === 'bolts' ? held_() : k === 'motor' ? 'Whole motor' : k === 'grid' && D.mount ? mountName(D) : PART_NAMES[k as Part], short: all[k] }; b.setAttribute('aria-pressed', String(b.dataset.part === item)); const [, name, short, mark] = b.children; if (name.textContent !== p.name) name.textContent = b.dataset.word = p.name; if (short.textContent !== p.short) short.textContent = p.short; const bad = burstAt !== null && b.dataset.part === (ref.weakest === 'closure' ? 'closure' : 'case') ? 'fails' : ''; if (mark.textContent !== bad) mark.textContent = bad; } if (!$('tree').contains(document.activeElement)) stopAt(partKeys().find((b) => b.dataset.part === item) ?? partKeys()[0]); };
  /** Room for the size lines and for every handle. On a phone the handles would lie over each other. */
  const lined = () => stage.clientWidth >= px(phone() ? 560 : 340);
  const showSizes = () => { const on = plain(); $('dims').hidden = !on; $('b-sizes').setAttribute('aria-pressed', String(on)); }; // the button is lit only while the handles are there. A press then brings the plain motor back with them
  /** The motor as it is, without a layer, another camera or an explosion: only then its sizes are drawn. */
  const plain = () => sizes && !making && !exploded && layer === 'none' && view === 'normal';
  /** The player picks a part. One that lies inside the case opens the motor. */
  const pick = (k: Item | null) => { if (k && ['charge', 'propellant', 'insulation', 'grid'].includes(k) && !studio.section) setSection(true); select(k); };
  const select = (k: Item | null) => {
    panel.picker.leave(); item = k ?? 'motor'; studio.select(item === 'motor' ? null : item === 'propellant' ? 'charge' : item); mini.part(item === 'motor' ? null : item === 'propellant' ? 'charge' : item); const p = parts()[item]; listParts(); showSizes(); panel.show(item, p.name, p.rows, p.page); $('to-rows').replaceChildren(h('small', {}, p.name), h('span', {}, 'Choices and sizes'));
  };
  /** On a phone the rows of a part lie a screen under the list of parts, so a tap on a part goes there. `quiet`: without the focus, for what opens next. */
  const toRows = (quiet = false) => { if (!phone()) return; document.querySelector('.right-pane.studio')!.scrollIntoView({ block: 'start' }); if (!quiet) $('part-t').focus({ preventScroll: true }); };
  $('part-t').tabIndex = -1; $('to-parts').onclick = () => { $('model').scrollIntoView({ block: 'start' }); ($('model') as HTMLDetailsElement).open = true; document.querySelector<HTMLElement>('#tree [aria-pressed=true]')?.focus({ preventScroll: true }); };
  $('tree').append(...ITEMS.map(([k, deep], i) => { const b = h('button', { type: 'button', onclick: () => { pick(item === k && !phone() ? null : k); toRows(); } }, icon(`p-${k}`), h('span'), h('small'), h('em')), li = h('li', {}, b), rest = ITEMS.slice(i + 1), next = rest.findIndex((q) => q[1] <= deep), more = next >= 0 && rest[next][1] === deep; b.style.setProperty('--d', String(deep)); b.dataset.part = k; b.dataset.say = PARTS[k]; if (deep && !more) li.className = 'last'; if (deep > 1 && rest.some((q) => q[1] === 1)) li.dataset.run = ''; return li; }));
  // the list is one stop of the Tab key, and the arrow keys go from part to part
  const partKeys = () => [...document.querySelectorAll<HTMLButtonElement>('#tree button')].filter((b) => !b.parentElement!.hidden), stopAt = (at: HTMLElement) => { for (const b of partKeys()) b.tabIndex = b === at ? 0 : -1; }; $('tree').setAttribute('aria-label', 'Parts of the motor. The arrow keys move from one to the next.'); $('tree').addEventListener('focusin', (e) => stopAt(e.target as HTMLElement));
  $('tree').addEventListener('keydown', (e) => { const all = partKeys(), i = all.indexOf(e.target as HTMLButtonElement), to = all[{ ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key] ?? -1]; if (!to) return; e.preventDefault(); e.stopPropagation(); to.focus(); });
  const ray = new THREE.Raycaster(); let down = [0, 0];
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  // at the range a double tap of a finger brings the usual view back, as the key 0 does
  let tapped: Tap | null = null; canvas.addEventListener('pointerup', (e) => { if (mode !== 'range' || e.pointerType === 'mouse' || !e.isPrimary || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) { tapped = null; return; } const q = { x: e.clientX, y: e.clientY, when: e.timeStamp }; if (doubleTap(tapped, q)) { tapped = null; borrowed = false; aimAt('range.auto'); } else tapped = q; });
  canvas.addEventListener('pointerup', (e) => {
    if (mode !== 'studio' || making || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam);
    const hit = fea() ? null : ray.intersectObject(studio.pickable(), true)[0], told = strain.on ? strain : stress; if (told.on) told.point(ray); if (told.on) select(told.under(ray)?.part ?? null); else pick((hit?.object.userData.part as PartKey) ?? null);
  });
  // the stress under the pointer
  const toRay = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam); };
  let aimed: PointerEvent | null = null; canvas.addEventListener('pointermove', (e) => { if (mode === 'studio' && fea() && !e.buttons) aimed = e; }); canvas.addEventListener('pointerleave', (e) => { aimed = null; if (fea() && e.pointerType === 'mouse') { stress.point(null); strain.point(null); } }); // read once for each picture

  // ---- the chart: pressure, drawn as the motor burns ----
  const svg = $<SVGSVGElement>('chart'), NS = 'http://www.w3.org/2000/svg';
  let cursor: SVGLineElement, dot: SVGCircleElement, sx = (v: number) => v, sy = (v: number) => v;
  /** The time axis when cooling is shown: the burn takes 60% of the width, and the cooling after it is squeezed. */
  const end = () => (mode === 'range' && firing ? firing.burnTime : ref.burnTime), uOf = (v: number, e = end()) => (v <= e ? (0.6 * v) / (e || 1) : 0.6 + 0.4 * Math.sqrt(Math.min(1, (v - e) / COOL))), tOf = (u: number, e = end()) => (u <= 0.6 ? (u / 0.6) * e : e + COOL * ((u - 0.6) / 0.4) ** 2);
  const nice = (v: number) => { const p = 10 ** Math.floor(Math.log10(v)); return p * [1, 2, 3, 4, 5, 10].find((q) => q * p >= v * 0.999)!; };
  let pin: { name: string; f: Firing } | null = null; // a saved design, drawn behind this one
  let calmGas: { of: Firing; f: Firing } | null = null; /** The same firing with no erosive burning, when the gas is fast enough for a clear difference. */
  const slowGas = () => { if (ref.frames[0].eta < 1.25) return null; if (calmGas?.of !== ref) calmGas = { of: ref, f: fire(D, { tempC: 20, holds: true, erosion: 0 }, bb) }; return calmGas.f; };
  let which = 0, looking: Look = 'whole', marked = false; // the plot that is shown where only one fits; the part of a measured trace that is looked at, and are its constructions drawn?
  let twice = false; const chart = () => {
    const u = px(1), W = svg.clientWidth / u || 600, slim = !sensors && phone(), one = !sensors && !slim && W < 540; svg.style.height = slim ? (!sensors && mode === 'range' && firing && taken && !fan.length ? '46rem' : '25rem') : ''; $('which').hidden = !one; const tallAt = svg.clientHeight, H = tallAt / u || 120; // all of it is drawn in px of the size 100%, and the view box scales it
    const ranged = mode === 'range', sent = ranged ? fan : [] /* the batch belongs to the range: on the bench stands the next motor */, got = ranged && firing && !sent.length ? taken : null, done = !!got && t >= lastOf(got.record), cur = ranged ? shotFiring() : ref, pre = ranged ? predicted() : ref, l = 38, r = 12, top = 17, b = 20;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.replaceChildren();
    const el = (n: string, a: Record<string, string | number>, txt?: string) => { const e = document.createElementNS(NS, n); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); if (txt) e.textContent = txt; svg.append(e); return e; };
    /** The frame of a plot, with its marks on the inside. */
    const box_ = (x0: number, x1: number, y0: number, y1: number, xs: number[], ys: number[]) => el('path', { d: `M${x0} ${y0}H${x1}V${y1}H${x0}Z${xs.map((x) => `M${x} ${y1}v-5M${x} ${y0}v4`).join('')}${ys.map((y) => `M${x0} ${y}h5M${x1} ${y}h-4`).join('')}`, class: 'axis' });
    const key = (lead: string, all: [cls: string, name: string][]) => $('chart-t').replaceChildren(lead, ...all.map(([c, n]) => h('span', { className: `k ${c}` }, n)));
    const hot = sensors ? (mode === 'studio' ? bench : heat) : null; if (sensors) { key('Temperature, °C. The cooling after the burn is squeezed.', []); }
    for (const id of ['b-csv', 'b-marks', 'looks']) $(id).hidden = !done || sensors; $('chart-s').hidden = !ranged || sensors; $('chart-m').hidden = !done || sensors || !marked; for (const b of $('looks').children as unknown as HTMLButtonElement[]) { b.setAttribute('aria-pressed', String(b.dataset.look === looking)); b.disabled = !!got && !windowOf(b.dataset.look as Look, got); }
    if (sensors) {
      cursor = el('line', { y1: top, y2: H - b, class: 'cursor' }) as SVGLineElement; dot = el('circle', { r: 4, class: 'dot' }) as SVGCircleElement; const hide = (v: boolean) => { cursor.style.display = v ? 'none' : ''; }, R = r + 18; chart.at = () => null;
      const e = hot ? hot.end : end(); sx = (v) => l + (W - l - R) * uOf(v, e); sy = (v) => { const s: [number, number] = [Math.min(-20, soak() - 20), 3000], low = onScale(Math.min(10, soak() - 10), s, true, 40); return H - b - (H - top - b) * Math.max(0, (onScale(v, s, true, 40) - low) / (1 - low)); };
      const ys = [...(soak() < -15 ? [-20] : []), 20, 100, 300, 1000, 3000]; for (const v of ys) { el('line', { x1: l, x2: W - R, y1: sy(v), y2: sy(v), class: 'grid' }); el('text', { x: l - 6, y: sy(v) + 4, 'text-anchor': 'end' }, deg(v).slice(0, -3)); }
      const none = mode === 'range' && firing && !hot ? el('text', { x: (l + W - R) / 2, y: (top + H - b) / 2 + 4, 'text-anchor': 'middle', class: 'name' }, 'It burst at ignition, so there is nothing to read.') : null;
      if (!none) for (const v of [0, 0.5, 1]) el('text', { x: sx(e * v), y: H - 5, 'text-anchor': 'middle' }, `${(e * v).toFixed(1)} s`); for (const v of [30, 100, 300]) el('text', { x: Math.min(W - R - 14, sx(e + v)), y: H - 5, 'text-anchor': 'middle' }, `+${v} s`);
      box_(l, W - R, top, H - b, [0, e / 2, e, e + 30, e + 100].map(sx), ys.map(sy)); el('line', { x1: sx(e), x2: sx(e), y1: top, y2: H - b, class: 'grid' });
      const lines = probes.map((p) => el('path', { d: 'M0 0', class: `t ${p.key}` })), names_ = probes.map((p) => el('text', { class: 'end' }, p.key.toUpperCase())), pts: number[] = Array.from({ length: 90 }, (_, i) => tOf(i / 89, e));
      const rows = hot ? pts.map((v) => { const n = hot.nozzleAt(v); return probes.map((p) => p.read(hot, v, n)); }) : [];
      // the hottest moment of the case: under the insulation, so above the lines of T1 and T2
      const pk = hot ? peakOf() : null, inX = !!pk && pk.t - e <= COOL, dotAt = pk ? [sx(Math.min(pk.t, e + COOL)), sy(pk.peak)] : [0, 0], pkEls = pk && inX ? [el('circle', { cx: dotAt[0], cy: dotAt[1], r: 4, class: 'hot-p' }), el('text', { x: dotAt[0] + (dotAt[0] > l + 0.6 * (W - l - R) ? -8 : 8), y: dotAt[1] - 7, 'text-anchor': dotAt[0] > l + 0.6 * (W - l - R) ? 'end' : 'start', class: 'hot-t' }, `Case at its hottest, ${pk.peak.toFixed(0)} °C`)] : [];
      const lostT = mode === 'range' ? gone() : null, lostEls = lostT ? [el('line', { x1: sx(lostT.t), x2: sx(lostT.t), y1: top, y2: H - b, class: 'thru' }), el('text', { x: sx(lostT.t) + 5, y: top + 12, class: 'thru-t' }, 'Burned through')] : [];
      chart.tick = (at) => {
        for (const v of pkEls) (v as SVGElement).style.display = mode === 'studio' || at >= pk!.t ? '' : 'none'; for (const v of lostEls) (v as SVGElement).style.display = at >= lostT!.t ? '' : 'none';
        if (none) (none as SVGElement).style.display = at < 0 ? 'none' : ''; hide(at < 0 || !hot); cursor.setAttribute('x1', String(sx(Math.max(0, at)))); cursor.setAttribute('x2', String(sx(Math.max(0, at)))); dot.style.display = 'none'; const upTo = mode === 'studio' ? rows.length : pts.filter((v) => v <= at).length; lines.forEach((q, j) => q.setAttribute('d', rows.slice(0, upTo).map((w, i) => `${i ? 'L' : 'M'}${sx(pts[i]).toFixed(1)} ${sy(w[j]).toFixed(1)}`).join('') || 'M0 0'));
        const last = rows[upTo - 1]; const order = probes.map((_, j) => j).sort((a, c) => (last ? last[c] - last[a] : 0)), low = order.map(() => 0); if (last) { order.forEach((j, i) => { low[i] = Math.max(i ? low[i - 1] + 11 : -99, sy(last[j]) + 4); }); for (let i = low.length - 1, b = sy(20) + 4; i >= 0; i--, b -= 11) low[i] = Math.min(low[i], b); /* cold ones are pushed up, so that they stay off the times below */ } order.forEach((j, i) => { names_[j].style.display = last ? '' : 'none'; if (!last) return; const y = low[i]; names_[j].setAttribute('x', String(sx(pts[upTo - 1]) + 4)); names_[j].setAttribute('y', String(y)); }); // each line has its name at its end
      };
      chart.tick(mode === 'range' ? t : webT); return;
    }
    // the plots share their time axis: beside each other, or one above the other on a phone and on a very wide screen. With room for a third, the stress in the case. Without room for two, one at a time
    const tall = slim || H > 320, apart = !!got && !!plan && !one && (tall ? H > 400 : W > 740), N = one ? 1 : apart ? 3 : tall ? (H > 460 ? 3 : 2) : W > 1500 ? 3 : 2, /* apart: the third plot is the gap between the measured line and the drawn one */ cond = got ? drawnSo() : expected(), kept = mode !== 'studio' ? null : own ? { name: 'Now', f: own.ref } : pin, plain = mode === 'studio' && !own ? slowGas() : null, all = [pre, cur, cond, ...(kept ? [kept.f] : []), ...(plain ? [plain] : []), ...sent], gap = 54, w = tall ? W - l - r : Math.min(1000, (W - l - r - gap * (N - 1)) / N), h2 = tall ? H / N : H, most = (of: (g: Frame) => number) => Math.max(...all.map((f) => f.frames.reduce((m, g) => Math.max(m, of(g)), 0)));
    // a part of a measured trace from near has its own times, and there the drawn line and the measured one are alone
    const part = done && looking !== 'whole' ? windowOf(looking, got!) : null, look: Look = part ? looking : 'whole', drawnLine = (f: Firing): Line => foreseen(f)?.record ?? lineOf(f), last = Math.max(...all.map((f) => f.burnTime), got ? lastOf(got.record) : 0), [tA, tB] = part ? axisOf(...part) : [0, nice(Math.max(0.5, last) / 5) * 5], tMax = tB - tA;
    // what each line is: at the ends of the lines if there is room after the burn, or else over the plots
    const labels: [cls: string, name: string][] = ranged ? (sent.length ? [['ghost', 'Predicted, 20 °C'], ['fan', `The batch of ${sent.length}`]] : [...(part || (got && cond === pre) ? [] : [[cond === pre ? 'ghost' : 'ghost far', 'Predicted, 20 °C'] as [string, string]]), ...(got || cond !== pre ? [['cond', got ? `Predicted${cond === pre ? '' : `, ${firedSo()}`}` : `At ${firedSo()}`] as [string, string]] : []), ['live', got ? 'Measured' : 'The firing, when you start it']]) : [['live', tried ? `Trying: ${tried.name}` : 'This design'], ...(kept ? [['ghost', kept.name] as [string, string]] : []), ...(plain ? [['cond', simple_() ? NO_RUSH.plain : NO_RUSH.term] as [string, string]] : [])];
    const fits = !part && labels.length > 1 && (w * (tMax - last)) / tMax > 34 + 5.8 * Math.max(...labels.map((q) => q[1].length)); key(ranged ? '' : 'Predicted at 20 °C', labels.length > 1 && !fits ? labels : []);
    const peak = most((g) => g.pHead), pMax = Math.max(peak * 1.12, Math.min(cur.burstPressure * 1.12, peak * 2.4)), ratio = cur.frames[0].hoop / (cur.frames[0].pHead || 1), plots = [{ name: w < 330 ? 'Pressure, MPa' : 'Pressure at the front, MPa', of: (g: Frame) => g.pHead, max: pMax, unit: 'MPa', c: 'pp', k: 1, v: 'p' as const, by: 1 }, { name: 'Thrust, kN', of: (g: Frame) => g.F / 1000, max: Math.max(0.01, most((g) => g.F / 1000), got ? got.report.thrustPeak.v : 0) * 1.12, unit: 'kN', c: 'pf', k: 1, v: 'F' as const, by: 1 }, { name: 'Hoop stress in the case, MPa', of: (g: Frame) => g.hoop, max: Math.max(1, most((g) => g.hoop)) * 1.12, unit: 'MPa', c: 'ph', k: 0, v: 'p' as const, by: ratio }].map((q, i) => (i === 2 && apart ? { ...q, name: w < 330 ? 'Measured − predicted, %' : 'Measured − predicted, % of the peak', unit: '% of the peak', c: 'pg', k: 1, by: 1, gap: gapOf(got!, plan!) } : { ...q, gap: null as ReturnType<typeof gapOf> | null })).slice(one ? which : 0, one ? which + 1 : N).map((q, i) => {
      const first = q.c === 'pp', x0 = l + (tall ? 0 : i * (w + gap)), y1 = (tall ? (i + 1) * h2 : H) - b, y0 = y1 + b - h2 + top + 2; let lo = 0, hi = q.max;
      if (q.gap) { hi = 1.25 * (part ? Math.max(0.5, ...spanOf([q.gap], tA, tB).map(Math.abs)) : q.gap.most); lo = -hi; }
      else if (part) { const [a, z] = spanOf([got!.record, drawnLine(cond)].map((v) => ({ t: v.t, v: v[q.v], k: q.by })), tA, tB); if (look === 'main') { lo = a - 0.2 * (z - a || 1); hi = z + 0.2 * (z - a || 1); } else hi = Math.max(1e-3, z) * 1.1; } // the axis of the main burn does not start at zero, or the noise would not show
      const X = (v: number) => x0 + (w * (v - tA)) / tMax, Y = (v: number) => y1 - ((y1 - y0) * (v - lo)) / (hi - lo), step = nice((hi - lo) / (y1 - y0 > 200 ? 6 : 4)), d = (f: Firing) => f.frames.map((g, j) => `${j ? 'L' : 'M'}${X(g.t).toFixed(1)} ${Y(q.of(g)).toFixed(1)}`).join('') || 'M0 0', path = (v: Line, k = q.by) => pathOf(v.t, v[q.v], X, Y, tA, tB, k), ys: number[] = [], xs = Array.from({ length: 11 }, (_, j) => X(tA + (tMax * j) / 10));
      for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi; v += step) { ys.push(Y(v)); el('line', { x1: x0, x2: x0 + w, y1: Y(v), y2: Y(v), class: 'grid' }); el('text', { x: x0 - 6, y: Y(v) + 4, 'text-anchor': 'end' }, String(+v.toFixed(step < 0.01 ? 4 : 3)).replace('-', '−')); }
      for (let j = 0; j <= 5; j++) { if (j && j < 5) el('line', { x1: xs[2 * j], x2: xs[2 * j], y1: y0, y2: y1, class: 'grid' }); el('text', { x: xs[2 * j], y: y1 + 15, 'text-anchor': j === 5 ? 'end' : 'middle' }, `${+(tA + (tMax * j) / 5).toFixed(part ? 4 : 1)}${j === 5 ? ' s' : ''}`); } el('text', { x: x0, y: y0 - 6, class: 'name' }, q.name); const note = el('text', { x: x0 + w, y: y0 - 6, 'text-anchor': 'end', class: 'note' });
      const boxOf = (id: string) => { const c = el('clipPath', { id }), k = document.createElementNS(NS, 'rect'); for (const [n, v] of Object.entries({ x: x0, y: y0 - 2, width: w, height: y1 - y0 + 2 })) k.setAttribute(n, String(v)); c.append(k); return k; }; boxOf(`in-${i}`); const shown = boxOf(`by-${i}`), inside_ = { 'clip-path': `url(#in-${i})` }; // the plot, and as much of it as has been measured: the trace is drawn once, and then uncovered
      const [low, high] = propOf(ranged ? shotDesign() : D).range, wild = !first || part ? '' : cur.peak < 1 ? 'Too low: a real motor may not keep burning' : cur.peak > high ? `Above ${high} MPa the burn law is a guess` : cur.peak < low ? `Below ${low} MPa the burn law is a guess` : '';
      let guess: Element | null = null; if (wild) { const at = cur.peak > high ? [y0, Y(high)] : [Math.max(y0, Y(Math.max(1, low))), y1]; el('rect', { x: x0, y: at[0], width: w, height: Math.max(0, at[1] - at[0]), class: 'beyond' });
        const yb = cur.burstPressure > pMax ? y0 - 5 : Y(cur.burstPressure), from = tMax * (1 - (5.4 * wild.length) / w), free = (y: number) => (y < yb - (yb + 14 > y1 ? 16 : 0) || y > yb + 27) && !all.some((f) => f.frames.some((g) => g.t > from && Math.abs(Y(q.of(g)) - y + 4) < 10)); /* the first height that is clear of the burst line, its label and the curves */ let y = y0 + 13; const foot = fits ? y1 - 26 - 15 * (labels.length - 1) : y1 - 7; /* above the names of the lines, where they stand in the plot */ while (y < foot && !free(y)) y += 7; if (y >= foot) y = yb + 14 > y1 ? yb - 20 : yb + 28 > foot ? yb - 6 : fits ? yb + 28 : foot; /* or else clear of the line and its label */ guess = el('text', { x: x0 + w - 8, y, 'text-anchor': 'end', class: 'limit-t' }, wild); }
      if (first && !part) { const over = cur.burstPressure > pMax, yb = over ? y0 : Y(cur.burstPressure); if (!over) el('line', { x1: x0, x2: x0 + w, y1: yb, y2: yb, class: 'limit' }); el('text', { x: x0 + w - 8, y: over ? y0 + 13 : yb + 14 > y1 ? yb - 5 : yb + 14, 'text-anchor': 'end', class: 'limit-t' }, `${ranged && shot === 'weld' ? 'Strength of the case as built' : `${ranged && unit && firing ? 'As built, the' : 'The'} ${WEAK[cur.weakest]} fails ${over ? 'at' : 'here'}`}${over ? ` ${cur.burstPressure.toFixed(0)} MPa, above this chart` : !ranged && burstAt !== null ? `, at ${burstAt.toFixed(1)} s` : ''}`); }
      if (plain) { // what the fast gas adds at the start
        el('path', { d: d(plain), class: 'cond' }); const a = ref.frames[0], b = plain.frames[0], up = ref.frames.findIndex((g) => q.of(g) <= q.of(frameAt(plain, g.t))), n = up < 0 ? ref.frames.length : up;
        if (first && n > 1) { const part = ref.frames.slice(0, n), T = part[n - 1].t; el('path', { d: `${part.map((g, j) => `${j ? 'L' : 'M'}${X(g.t).toFixed(1)} ${Y(g.pHead).toFixed(1)}`).join('')}${plain.frames.filter((g) => g.t <= T).reverse().map((g) => `L${X(g.t).toFixed(1)} ${Y(g.pHead).toFixed(1)}`).join('')}Z`, class: 'jump' });
          const word = sameName('Erosive start', simple_()), said = `${word}: ${b.pHead.toFixed(b.pHead < 1 ? 2 : 1)} → ${a.pHead.toFixed(b.pHead < 1 ? 2 : 1)} MPa`, wide = (tMax * (7 * said.length)) / w, free = all.every((f) => f.frames.every((g) => g.t > wide || g.t < 0.04 * tMax || Y(q.of(g)) > Y(a.pHead) + 6)); /* beside the start if no curve runs there, or else under the curves */ el('text', { x: X(0) + 11, y: free ? Math.max(y0 + 26, Y(a.pHead) + 4) : y1 - 7, class: 'jump-t', ...saysOf('Erosive start') }, said); }
      }
      if (fits) labels.forEach(([c, name], j) => { const y = y1 - 14 - 15 * (labels.length - 1 - j), x = X(last) + 10; el('path', { d: `M${x} ${y}h16`, class: c === 'live' ? `live ${q.c}` : c }); el('text', { x: x + 21, y: y + 4, class: 'end' }, name); });
      if (kept) el('path', { d: d(kept.f), class: 'ghost' }); for (const f of sent) el('path', { d: d(f), class: f.burst ? 'fan bad' : 'fan' }); if (!q.gap && (!ranged || !(part || (got && cond === pre)))) el('path', { d: ranged && !got && cond === pre ? path(drawnLine(pre), first || q.v === 'F' ? 1 : pre.frames[0].hoop / (pre.frames[0].pHead || 1)) : d(pre), class: ranged ? (cond === pre ? 'ghost' : 'ghost far') : `live ${q.c}` });
      // the measured line under the drawn one: thin, with every reading in it
      const live = el('path', { d: q.gap ? pathOf(q.gap.t, q.gap.v, X, Y, tA, tB) : got ? path(got.record) : 'M0 0', class: `live ${q.c}${got ? ' raw' : ''}`, ...(got ? { 'clip-path': `url(#by-${i})` } : {}) }); /* measured */ if (ranged && (got || cond !== pre)) el('path', { d: q.gap ? `M${x0} ${Y(0)}H${x0 + w}` : path(drawnLine(cond), q.by === 1 ? 1 : cond.frames[0].hoop / (cond.frames[0].pHead || 1)), class: 'cond', ...inside_ });
      const lost_ = part ? null : ranged ? gone() : lostOnBench(), hole = lost_ ? [el('line', { x1: X(lost_.t), x2: X(lost_.t), y1: y0, y2: y1, class: 'thru' }), ...(first ? [el('text', { x: X(lost_.t) + (X(lost_.t) > x0 + 116 ? -5 : 5), y: y1 - 0.18 * (y1 - y0), 'text-anchor': X(lost_.t) > x0 + 116 ? 'end' : 'start', class: 'thru-t' }, `Burned through, ${lost_.t.toFixed(1)} s`)] : [])] : [];
      if (first && done && marked) for (const m of marksOf(got!.report, X, Y, [x0, x0 + w, y0, y1], tA, tB)) { if (m.d) el('path', { d: m.d, class: m.cls, ...inside_ }); if (m.at && m.at[0] >= x0 && m.at[0] <= x0 + w && m.at[1] >= y0 && m.at[1] <= y1) { el('circle', { cx: m.at[0], cy: m.at[1], r: 3.2, class: m.cls }); el('text', { x: m.at[0] + (m.end === 'end' ? -7 : 7), y: m.at[1] + (m.end === 'end' ? 12 : -6), 'text-anchor': m.end ?? 'start', class: 'mk-n' }, m.text); } }
      if (guess) svg.append(guess); /* over the curves, which it may have to cross */ const line = el('line', { y1: y0, y2: y1, class: 'cursor' }), spot = el('circle', { r: 3.5, class: 'dot' }); box_(x0, x0 + w, y0, y1, xs, ys); return { ...q, X, Y, x0, y0, y1, d, live, line, spot, note, shown, hole };
    });
    chart.at = (x, y) => { const q = plots.find((v) => x >= v.x0 - 4 && x <= v.x0 + w + 4 && y > v.y0 - 20 && y < v.y1 + 20); return q ? Math.max(0, tA + ((x - q.x0) / w) * tMax) : null; };
    if (ranged) {
      const lost_ = gone(), later = got && lost_ ? ` The case burned through at ${lost_.t.toFixed(1)} s. From there on this is the trace of a case that had held.` : '';
      num('chart-s', sent.length ? 'The firings of the batch, as the model gives them, without the errors of the gauges.' : !got ? 'The dashed line is the motor as it is drawn. Fire it to see what the stand reads.' : got.record.burst && done ? `The case burst, and the trace ends there. The dashed line is the motor as it is drawn, in a case that holds.` : done ? whyApart(look, got, plan!, apart) + later : `The coloured line is what the gauges write down, ${got.record.hz.toLocaleString('en-GB')} readings a second. The dashed line is the motor as it is drawn.`);
      if (done && marked) $('chart-m').replaceChildren(...explained(got!.report).map(([n, name, text]) => h('li', {}, h('b', { className: 'n' }, n), h('span', {}, h('b', {}, name), ` ${text}`))));
      if (!firing && !foreseen(cond)) { clearTimeout(ahead); ahead = window.setTimeout(() => { if (mode !== 'range' || firing || sensors || expected() !== cond) return; standOf(shotDesign(), cond, bbOf(), { outside: airOf(cond) }); chart(); }, 250); } // the record of the prediction, once the slider rests
    }
    chart.tick = (at) => {
      const f = ranged ? (firing ?? cond) : ref, stop = got ? lastOf(got.record) : f.burnTime, seen = !ranged || !firing || t > stop ? stop : Math.max(0, t), v = over !== null && over <= seen ? over : Math.min(at, got ? stop : Infinity), on = v >= tA && v <= Math.min(stop, tB) && !sent.length && !(done && over === null), g = frameAt(f, Math.min(Math.max(v, 0), Math.max(0, f.burnTime - 1e-6))), m = got && on ? meterAt(got.record, v) : null;
      for (const q of plots) {
        const now = q.gap ? (() => { const i = Math.round(v * got!.record.hz), a = Math.max(0, i - 10), z = q.gap.v.slice(a, i + 11); return z.length ? Math.max(1.05 * -q.max, z.reduce((x, y) => x + y, 0) / z.length) : 0; })() : m ? m[q.v] * q.by : q.of(g); for (const e of [q.line, q.spot]) (e as SVGElement).style.display = on ? '' : 'none'; if (on) { q.line.setAttribute('x1', String(q.X(v))); q.line.setAttribute('x2', String(q.X(v))); q.spot.setAttribute('cx', String(q.X(v))); q.spot.setAttribute('cy', String(q.Y(now))); } if (ranged && got) { q.shown.setAttribute('width', String(Math.max(0, Math.min(w, q.X(Math.min(at, stop)) - q.x0 + (at >= stop ? w : 0))))); for (const e of q.hole) (e as SVGElement).style.display = at >= gone()!.t ? '' : 'none'; }
        const top_ = ranged ? null : f.frames.reduce((m, c) => (q.of(c) > q.of(m) ? c : m)), r_ = done ? got!.report : null, s = on && over !== null && v === over ? `${now.toFixed(q.gap ? 1 : m && q.v === 'p' && q.by === 1 ? 2 : q.k).replace('-', '−')} ${q.unit} at ${v.toFixed(part && tMax < 0.6 ? 3 : 2)} s` : r_ && !part ? (q.gap ? '' : q.v === 'F' ? `Peak ${amount(r_.thrustPeak.v)} kN` : `Peak ${(r_.peak.v * q.by).toFixed(q.by === 1 ? 2 : 0)} MPa at ${got!.record.t[r_.read.iMax].toFixed(1)} s`) : top_ ? `Peak ${q.v === 'F' ? amount(q.of(top_)) : q.of(top_).toFixed(q.k)} ${q.unit} at ${top_.t.toFixed(1)} s` : ''; if (q.note.textContent !== s) q.note.textContent = s;
      }
    };
    chart.tick(mode === 'range' ? t : webT); if (svg.clientHeight !== tallAt && !twice) { twice = true; chart(); twice = false; } // the words under the plots have changed how much room is left for them
  };
  chart.tick = (_: number): void => {}; chart.at = (_x: number, _y: number): number | null => null; let over: number | null = null, ahead = 0;
  const point = (e: PointerEvent | null) => { const c = svg.getBoundingClientRect(); over = e ? chart.at((e.clientX - c.left) / px(1), (e.clientY - c.top) / px(1)) : null; chart.tick(mode === 'range' ? (firing ? t : -1) : webT); };
  [...$('which').children].forEach((b, i, all) => { (b as HTMLButtonElement).onclick = () => { which = i; all.forEach((q, j) => q.setAttribute('aria-pressed', String(i === j))); chart(); }; });
  svg.addEventListener('pointermove', point); svg.addEventListener('pointerdown', point); svg.addEventListener('pointerleave', () => point(null));
  /** Where the numbers of a file come from: the motor, and how it was fired. `f`: null for the prediction. A sample motor is nobody's. */
  const sourceOf = (f: Firing | null): Source => { const s = f && shot !== 'own' ? shot : null, o = panel.order, day = new Date(), two = (v: number) => String(v).padStart(2, '0'); return { d: s ? shotDesign() : D, motor: s === 'guest' ? `Motor of ${guest!.day}, ${guest!.name}` : s ? 'Sample motor' : (D.name ?? ''), company: s === 'guest' ? guest!.name : s ? '' : firm().name, whose: s === 'guest' ? `Contract ${guest!.code}` : s ? 'None' : panel.sandbox ? 'Sandbox' : `${o.code}, ${o.title}`, which: !f ? 'As drawn' : s ? { guest: 'As designed', sound: 'As designed', cracked: 'With a cracked charge', weld: 'With a missed weld flaw' }[s] : unit ? `No. ${unit.i + 1} of the batch, as built` : 'As built in the sandbox', day: `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`, site: site.startsWith('http') ? site : location.origin + site, tempC: f ? f.tempC : 20, outside: f ? airOf(f) : P_AMB, cond: s ? { ...FIXED[s], tempC: f!.tempC } : f ? cond : undefined, told: !!s || panel.sandbox }; };
  $('b-csv').onclick = () => saveTrace(); const saveTrace = () => { if (!taken || !firing) return; const s = sourceOf(firing); saveFile(fileName(s, unit ? `No${unit.i + 1}_trace` : 'trace', s.tempC), traceFile(s, taken.record, taken.report)); };
  $('looks').replaceChildren(...LOOKS.map(([k, name, title]) => { const b = h('button', { type: 'button', title, onclick: () => { looking = k; chart(); } }, name); b.dataset.look = k; return b; })); $('b-marks').onclick = () => { marked = !marked; $('b-marks').setAttribute('aria-pressed', String(marked)); if (marked) which = 0; [...$('which').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === which))); chart(); refit(); };
  const num = (id: string, v: string) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  /** Is the record of the firing on the stand complete? The chamber empties for a moment after the last of the charge. */
  const ended = () => !!firing && !!taken && t >= Math.max(firing.burnTime, lastOf(taken.record));
  const readout = (p: number, F: number, hoop: number) => { num('r-p', p.toFixed(1)); num('r-f', amount(F / 1000)); num('r-h', hoop.toFixed(0)); }, resetReadout = () => { readout(0, 0, 0); num('count', ''); };

  // ---- controls ----
  const press = (id: string, on: (v: boolean) => void, v = false) => { const b = $<HTMLButtonElement>(id); b.setAttribute('aria-pressed', String(v)); b.onclick = () => { const n = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(n)); on(n); }; return (n: boolean) => { b.setAttribute('aria-pressed', String(n)); on(n); }; };
  /** Who goes to the range before it is built waits for it, on a phone for some seconds: a word says so first, for while it is built the page cannot show anything. */
  let rises = false; const built = (then: () => void) => { if (ready || manual) return then(); if (rises) return; rises = true; const word = h('p', { id: 'raising', role: 'status', textContent: 'Preparing the range …' }); document.body.append(word); requestAnimationFrame(() => setTimeout(() => { rises = false; try { then(); } finally { word.remove(); } }, 20)); };
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-go]')) b.onclick = () => { const to = b.dataset.go as typeof mode | 'make'; if (to === 'range') built(() => go(to)); else go(to); };
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-view]')) b.onclick = () => { borrowed = false; aimAt(b.dataset.view!); };
  canvas.addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === '0') aimAt(hallView.on ? 'hall.near' : making ? 'studio.case' : mode === 'studio' ? 'studio.iso' : 'range.auto'); else if (!eye.key(e.key, e.shiftKey && e.key.startsWith('Arrow') ? 3 : 1)) return; e.preventDefault(); });
  // one layer at a time on the cutaway, and one camera at a time
  const setLayer = (v: typeof layer) => { layer = v; if (v !== 'none') { setSection(true); if (view !== 'normal') setView('normal'); if (v !== 'wear' && $('b-explode').getAttribute('aria-pressed') === 'true') setExplode(false); } studio.setFlow(v === 'flow'); studio.setBurnMap(v === 'map'); studio.setWear(v === 'wear'); document.body.dataset.wear = v === 'wear' ? 'yes' : ''; setModel(v === 'stress' ? 'stress' : v === 'strain' ? 'strain' : null); if (v === 'flow') studio.refreshFlow(); menus(); legend(); showSizes(); setBurn(webT); refit(); };
  const setModel = (v: 'stress' | 'strain' | null) => { const was = stress.on ? 'stress' : strain.on ? 'strain' : null; if (v === was) return; studio.setBare(!!v); document.body.dataset.fea = v ? 'yes' : ''; document.body.dataset.strain = v === 'strain' ? 'yes' : ''; if (mode === 'studio') eye.limits(v ? 0.07 : 0.25); if (was === 'stress') stress.show(false); if (was === 'strain') strain.show(false); if (v && !(v === 'stress' ? stress : strain).show(true)) { setLayer('none'); return; } if (!v && /dome|joint/.test(seat)) aimAt('studio.iso'); if (v && item === 'motor') select('case'); };
  const vs = $<HTMLSelectElement>('v-studio'), vr = $<HTMLSelectElement>('v-range'), menus = () => { vs.value = layer !== 'none' ? layer : view === 'uv' ? '' : view === 'normal' ? '' : view; vr.value = inMetal.kind ? `fea-${inMetal.kind}` : view === 'ir' || view === 'uv' ? view : cfd ? `cfd-${exhaust.quantity}` : inside.see !== 'gas' ? `see-${inside.see}` : ''; };
  let cfd = false, cfdEnds: string[] = [], pointed = ''; const groups = vr.querySelectorAll('optgroup'); inMotor = () => { groups[0].replaceChildren(h('option', { value: 'see-press' }, 'Pressure in the chamber'), ...(deep() ? [h('option', { value: 'see-wave' }, 'Resonance')] : [])); if (!deep() && inside.see === 'wave') { setSee('gas'); menus(); legend(); } }; groups[0].replaceChildren(h('option', { value: 'see-press' }, 'Pressure in the chamber')); groups[1].replaceChildren(...QUANTITIES.map(([v, n]) => h('option', { value: `cfd-${v}` }, n)));
  /** The solid model in the place of the metal of the motor on the stand, or null for the motor as it is. */
  const setLive = (k: LiveKind | null) => { if (k === inMetal.kind) return; if (k) { if (cfd) setCfd(null); if (view !== 'normal') setView('normal'); } const first = !inMetal.on; inMetal.set(k); document.body.dataset.live = k ? 'yes' : ''; if (!k) yard?.setModel(null, []); seeing(); shownAt = -1; menus(); legend(); if (k && first) aimAt('range.motor'); /* clear of the card that has just come */ };
  /** What stands there: the motor as it was made, and in one sentence what of it the model leaves out. */
  const subject = () => { const c: FiringConditions = shot === 'own' ? (firing ? cond : { tempC: 20 }) : FIXED[shot], b = firing ? c.built : undefined; return { d: shotDesign(), f: firing, built: b && { wall: b.wall, strength: b.strength }, outside: firing ? airOf(firing) : undefined, heat, deep: firing ? c.weldFlaw : undefined, hot: firing ? gone() : null, open: !!unit?.result?.lost && rack.holds(lot()) && rack.sealed(unit.i), flaw: c.cracks && c.weldFlaw ? 'This motor has a flaw in its weld and cracks in its charge. The pressure of the cracks is in the picture, the flaw is not: at its tip the stress is far higher.' : c.weldFlaw ? 'This motor has a flaw in its weld that the picture leaves out. At the tip of a flaw the stress is far higher than round it, and that is where such a case breaks.' : c.cracks ? 'The charge of this motor has cracks. The picture shows the higher pressure that they make, not the cracks.' : undefined }; };
  const keepLive = () => { if (!inMetal.on || !yard) return; inMetal.look(yard.open, phone() || q === 'low', deep()); if (!inMetal.bring(subject())) { setLive(null); menus(); legend(); return; } inMetal.gain(1 / Math.max(0.3, expo)); inMetal.tick(firing ? t : -1, clock); };
  /** The solved flow, drawn over the motor and the jet in place of the flame. */
  const setCfd = (of: Quantity | null) => { cfd = !!of; if (of && inMetal.on) setLive(null); if (of) { exhaust.quantity = of; setSee('gas'); } range.cut(cfd); $('b-cut').setAttribute('aria-pressed', String(cfd)); };
  /** What the section shows inside the motor. The pressure and the waves need the motor to be open, and they take the place of the CFD view. */
  const setSee = (v: See) => { const was = inside.see; inside.see = v; if (v !== 'gas') { if (cfd) setCfd(null); if (inMetal.on) setLive(null); setOpen(true); if (was === 'gas') aimAt('range.motor'); } pointed = ''; shownAt = -1; seeing(); };
  const seeing = () => yard?.see(inside.see === 'press' ? 1 : inside.see === 'wave' ? 2 : opened && !inMetal.on ? 3 : 0 /* the glow of the gas would change the colours of the stress */);
  let opened = false; const setOpen = press('b-open', (v) => { opened = v; yard?.setOpen(v); if (!v && inside.see !== 'gas') { inside.see = 'gas'; menus(); legend(); } seeing(); });
  const inside = makeInsidePanel(site, { see: (v) => { setSee(v); if (view !== 'normal') setView('normal'); menus(); legend(); }, mode: () => { shownAt = -1; legend(); } }); inside.see = 'gas';
  // What a layer or a camera changes by itself is put back when the player returns to the plain motor, unless the player has changed it since
  interface Stand { section: boolean; item: Item; webT: number; seat: string; place: Place }
  const stand = (): Stand => ({ section: studio.section, item, webT, seat, place: eye.place() }); let before: Stand | null = null, left: Stand | null = null;
  const home = (move = true): Stand | null => {
    if (!before || !left) return null; const a = before, b = left, turned = seat !== b.seat; before = left = null;
    if (studio.section === b.section && a.section !== b.section) setSection(a.section); if (webT === b.webT && a.webT !== b.webT && !playing) setBurn(a.webT); if (item === b.item && a.item !== b.item) select(a.item);
    if (move && !turned && a.seat !== b.seat) { if (a.seat) aimAt(a.seat); else look(a.place); } return turned ? null : a;
  };
  const show = (v: string) => {
    if (view !== 'normal') setView('normal'); if (layer !== 'none') setLayer('none'); const a = home(); if (!v) return; const now = stand(); before = a ? { ...now, seat: a.seat, place: a.place } : now;
    if (v === 'ir' || v === 'lamp') setView(v); else setLayer(v as typeof layer);
    if ((v === 'ir' || v === 'wear') && webT <= 0 && !playing) setBurn(ref.burnTime); // at the start there is no heat and no wear to see
    if (v === 'map') { select('charge'); aimAt('studio.map'); } else if (v === 'wear') aimAt('studio.wear'); else if (v === 'stress' || v === 'strain') aimAt('studio.iso'); left = stand();
  };
  for (const id of ['b-section', 'b-explode', 'b-sizes']) $(id).addEventListener('click', () => { before = left = null; });
  vs.onchange = () => show(vs.value); vr.onchange = () => { const v = vr.value, of = v.startsWith('cfd-') ? (v.slice(4) as Quantity) : null, k = v.startsWith('fea-') ? (v.slice(4) as LiveKind) : null; if (!k) setLive(null); setCfd(of); setSee(v.startsWith('see-') ? (v.slice(4) as See) : 'gas'); setView((of || k || v.startsWith('see-') ? 'normal' : v || 'normal') as View); if (k) setLive(k); };
  const setSection = press('b-section', (v) => { studio.setSection(v); if (!v && layer !== 'none') setLayer('none'); if (v && view === 'lamp') setView('normal'); refit(); }, true);
  const setExplode = press('b-explode', (v) => { studio.setExplode(v, reduce || manual); exploded = v; if (v && layer !== 'none') setLayer('none'); showSizes(); const keep = seat === 'studio.iso' || seat === 'studio.side' ? seat : 'studio.here'; if (mode === 'studio') aimAt(keep, 0.9); });
  const setView = (v: View, rebuild = true) => {
    if (v === 'ir' && view !== 'ir') found.tally('infrared');
    if (v !== 'normal' && cfd) setCfd(null); if (v !== 'normal' && inMetal.on) setLive(null); if (v !== 'normal' && inside.see !== 'gas') setSee('gas');
    if (v !== view) { applyView(studio.scene, 'normal', studio.field, { ground: 20, lamp: 20 }); if (ready) applyView(range.scene, 'normal', range.field, { ground: 14, lamp: 20 }); view = v; studio.setTrace(v === 'ir'); dev = 0; if (v !== 'normal' && layer !== 'none') setLayer('none'); if (v === 'lamp') setSection(false); if (rebuild) build(); }
    menus(); legend(); showSizes(); refit();
  };
  press('b-sizes', (v) => { sizes = v; if (v) { setExplode(false); if (layer !== 'none') setLayer('none'); if (view !== 'normal') setView('normal'); } showSizes(); refit(); }, true);
  // The figure of a person: beside a large motor by itself, beside any motor when it is asked for. It goes before a firing, and other cameras, the stress model and the views close to one end do without it
  let person: boolean | null = null, personWas = '', sizedFor: MotorDesign | null = null, large = false; const personOn = () => { const d = mode === 'range' ? shotDesign() : D; if (d !== sizedFor) { sizedFor = d; large = wantsFigure(d.caseOd, overall(d).length / 1000); } return person ?? large; };
  const tellPerson = () => {
    const on = personOn(), seen = on && view === 'normal' && !making && !fea() && !(mode === 'range' && firing) && !(mode === 'range' && inMetal.on) && !/^studio\.(nozzle|dome|joint|wear)$/.test(seat), s = `${mode} ${on} ${seen} ${!!yard}`; if (s === personWas) return; personWas = s;
    for (const b of document.querySelectorAll('[data-person]')) b.setAttribute('aria-pressed', String(on)); studio.setFigure(mode === 'studio' && seen, reduce || manual); if (ready) range.setFigure(mode === 'range' && seen); showSizes(); tellBar(); refit();
  };
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-person]')) b.onclick = () => { person = !personOn(); tellPerson(); wake(5); };
  // The people in the background (people.ts): a tick in Settings, fewer where the picture is small or simple, and none where it is too slow
  const FOLK_KEY = 'refdb-motor-people'; let folk = (() => { try { const v = localStorage.getItem(FOLK_KEY); if (v === null) localStorage.setItem(FOLK_KEY, BACK ? 'no' : 'yes'); return v === null ? !BACK : v === 'yes'; } catch { return true; } })(); // somebody new starts with them on (the owner's wish of 29 December 2026); whoever had the game open before and never chose keeps them off; the switch decides after that
  // what the people have played lately, so that it does not come again soon: the names of the last 24 acts, the latest first
  const ACTS_KEY = 'refdb-motor-acts', [wasAct, wasExit] = (() => { try { return (localStorage.getItem(ACTS_KEY) ?? '').split(' - ').map((q) => q.split(' ').filter((s) => /^[a-z]{1,16}$/.test(s))); } catch { return []; } })(), keepActs = () => { try { localStorage.setItem(ACTS_KEY, `${acts.last.join(' ')} - ${exits.last.join(' ')}`); } catch { /* private window */ } }, acts = makeDealer(wasAct, keepActs), exits = makeDealer(wasExit, keepActs); // the acts, and after a dash the ways in at the siren
  let peopled: typeof hallView.hall = null;
  const folkMany = () => (!folk || rough ? 0 : phone() ? 2 : { low: 3, medium: 3, high: 4, ultra: 4 }[q]), shopMany = () => (!folk || rough ? 0 : phone() ? 3 : { low: 4, medium: 5, high: 6, ultra: 7 }[q]); // at the range, and in the middle of the hall
  press('b-people', (v) => { folk = v; try { localStorage.setItem(FOLK_KEY, v ? 'yes' : 'no'); } catch { /* private window */ } wake(20); }, folk);
  const toggleSensors = (v: boolean) => { sensors = v; for (const b of document.querySelectorAll('[data-sensors]')) b.setAttribute('aria-pressed', String(v)); chart(); };
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-sensors]')) b.onclick = () => toggleSensors(!sensors);
  /** The colours of a scale in steps, as a post-processor prints them. A camera has a scale without steps. */
  const steps = (f: (x: number) => number[]) => { const n = f === iron ? 60 : 12; return Array.from({ length: n }, (_, i) => `rgb(${f((i + 0.5) / n).map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255)).join(',')}) ${((100 * i) / n).toFixed(1)}% ${((100 * (i + 1)) / n).toFixed(1)}%`).join(','); };
  const CFD_NOTE = 'Solved for this motor. Point at the flow to read it.';
  const seeEnds = () => { if (inside.p < 0.05) return ['–', '–']; const p = inside.p, k = inside.top - inside.low < 0.01 ? 3 : 2; const low = (p * inside.low).toFixed(k), top = (p * inside.top).toFixed(k); return low === top ? ['', `${top} MPa throughout`] : [low, `${top} MPa`]; };
  /** When and where the case is hottest, for the infrared camera, and the moment that the sensor plot marks. */
  const peakOf = () => { const x = mode === 'studio' ? bench : heat; return x && x.bond.peak > x.tempC + 5 ? { ...x.bond, t: x.bond[x.bond.at].when, end: x.end } : null; };
  const caseSays = () => { const q = peakOf(); if (!q) return ''; const by = q.t - q.end; return ` The case is hottest ${q.at === 'ends' ? 'at the ends' : 'behind the charge'}, under its insulation: ${q.peak.toFixed(0)} °C, ${by > 1 ? `${by.toFixed(0)} s after the burn` : `at ${q.t.toFixed(1)} s`}. A dot marks it on the sensor plot.`; };
  /** The two pictures of the infrared camera: the temperature itself, or what a camera makes of it that has one emissivity set for all that it sees. */
  const irChoice = () => {
    const pick = h('select', { 'aria-label': 'Shown by the infrared camera' }, ...([['', 'Temperature'], ['1', 'What the camera reads']] as const).map(([v, n]) => h('option', { value: v, selected: !!v === asRead }, n))); pick.onchange = () => { asRead = !!pick.value; legend(); wake(20); };
    if (!asRead) return h('div', { className: 'ir' }, pick); const set = h('input', { type: 'text', id: 'ir-e', inputMode: 'decimal', autocomplete: 'off', value: camE.toFixed(2) }); set.onchange = () => { const v = Number(set.value.replace(',', '.')); if (set.value.trim() && Number.isFinite(v)) camE = Math.min(1, Math.max(0.1, v)); set.value = camE.toFixed(2); wake(20); };
    return h('div', { className: 'ir' }, pick, h('label', { htmlFor: 'ir-e' }, 'Emissivity set'), set, h('p', {}, 'A shiny case can be hot and look cold: bare metal sends out little heat and mirrors the cold things round it. Paint and carbon tell nearly the truth. A rough printed skin lies between. ', h('a', { href: `${site}motor/transient-thermal/#what-an-infrared-camera-reads`, target: '_blank', rel: 'noopener' }, 'Emissivity')));
  };
  /** What the infrared picture holds at the place under the pointer. */
  const irAt = (name: string, hit: THREE.Intersection): string => {
    if (hit.object.userData.part === 'grid') return `${name}: its glow is drawn. No model calculates how hot it gets.`;
    const F = (mode === 'studio' ? studio : range).field, m = hit.object as THREE.Mesh, has = m.userData.part === 'charge' ? 'charge' : F.stuff.get((m.userData.plain ?? m.material) as THREE.Material); if (!has) return ''; const part = m.userData.part as string | undefined, [T, top] = F.at(m.worldToLocal(hit.point.clone()), has, part), s = F.skins[has].surface, e = emissivity(s, 'camera', top), why = seenAs(e), still = part === 'plug' || part === 'charge';
    return `${name}, ${s.name.replace(/^[A-Z](?=[a-z]+[ ,-]|[a-z]+$)/, (c) => (s.name.startsWith('Inconel') ? c : c.toLowerCase()))}: ${deg(Math.round(T))}${still ? ' as before the firing, for the model leaves its heating out' : ''}, reads ${deg(Math.round(reads(T, e, camE)))} (emissivity ${e.toFixed(2)}, ${camE.toFixed(2)} set).${why ? ` ${why}.` : ''}`;
  };
  const irTold = { studio: !phone(), range: false }; // whether the words of the infrared camera are open
  const legend = () => {
    const box = $('legend'); box.hidden = true; const Q5 = [0, 0.25, 0.5, 0.75, 1]; /** The key of a plot: its name, what is shown for which case, the colours with their numbers from low to high, and a note. */
    const put = (title: string, of: string, scale: ((x: number) => number[]) | null, ends: string[], note: string, ...more: Node[]) => { box.hidden = false; box.replaceChildren(h('b', {}, title), ...(of ? [h('div', { className: 'case' }, of)] : []), ...(scale ? [h('div', { className: 'plot-key' }, h('div', { className: 'bar' }), h('div', { className: 'ends' }, ...ends.map((e) => h('span', {}, e))))] : []), h('small', { id: 'l-note' }, note), ...more); if (scale) (box.querySelector('.bar') as HTMLElement).style.setProperty('--steps', steps(scale)); };
    if (view === 'ir') { put('Infrared camera', `${asRead ? 'What the camera reads' : 'Temperature'}, ${mode === 'studio' ? 'firing at 20 °C' : `motor at ${deg(soak())}`}`, iron, Q5.map((x) => `${scaleAt(x, span(), wide && !cool())}${x === 1 ? ' °C' : ''}`), asRead ? 'Worked out from the calculated temperatures. What bare metal mirrors is drawn.' : `${mode === 'studio' ? `Calculated for a firing at 20 °C. ${making ? 'In Design you can move the time and see' : 'Move the time to see'} the heat soak through.` : 'Case and nozzle are calculated. The exhaust reads as its own particles show it between 8 and 14 µm: a thin, clean jet is nearly clear to the camera and reads far below its gas. The ground is drawn.'}${bandSay(mode === 'studio' ? D : shotDesign())}${caseSays()}`, irChoice());
      // the card is a slim bar over the picture: its words and its settings open under it. At the bench, where the picture has room, they are open from the start
      const about = h('details', { className: 'ir-more', open: irTold[mode] }, h('summary', {}, 'About it')); about.append(...box.querySelectorAll('.case, #l-note, .ir')); about.ontoggle = () => { if (about.open === irTold[mode]) return; irTold[mode] = about.open; refit(); }; box.append(h('button', { type: 'button', title: wide ? 'Narrow the scale to the case' : 'The scale of the flame', textContent: wide ? 'Case scale' : 'Full scale', onclick: () => { wide = !wide; scaled = true; legend(); } }), about); }
    else if (view === 'uv') put('Ultraviolet camera', '', (x) => [x * x * 0.8 + 0.1 * x, x * x * 0.7, x], ['Dark', 'Bright'], 'Drawn. The flame is bright in UV, and cool smoke does not hide it here.');
    else if (view === 'lamp') put('UV lamp and penetrant', '', null, [], 'Example: a case with a missed weld flaw, not your motor. Dye bleeds out of the flaw and glows green. It only finds flaws that are open to the surface.', h('a', { href: `${site}make/ndt/`, target: '_blank', rel: 'noopener' }, 'NDT'));
    else if (mode === 'range' && cfd) put(QUANTITIES.find(([v]) => v === exhaust.quantity)![1], 'CFD of this motor', turbo, cfdEnds, pointed || CFD_NOTE);
    else if (mode === 'range' && inside.see === 'press') put('Pressure in the chamber', 'From the nozzle end to the front', turbo, seeEnds(), pointed);
    else if (mode === 'range' && inside.see === 'wave') put(`Resonance ${inside.mode?.key ?? ''}`, 'Pressure against its mean', swing, ['Below', 'No change', 'Above'], pointed);
    else if (mode === 'studio' && layer === 'flow') { const s = h('select', { 'aria-label': 'Flow quantity' }, ...([['mach', 'Mach number'], ['temp', 'Gas temperature'], ['press', 'Pressure ÷ chamber']] as const).map(([v, n]) => h('option', { value: v, selected: v === flowOf }, n))); s.onchange = () => { flowOf = s.value as FlowOf; studio.setFlowOf(flowOf); legend(); }; const m = studio.machMax; put('Flow', '1D solution drawn in 3D', turbo, flowOf === 'mach' ? Q5.map((x) => `${x === 1 ? 'Mach ' : ''}${(m * x * x).toFixed(1)}`) : flowOf === 'temp' ? Q5.map((x) => `${(gasTemp(m, propOf(D)) * (1 - x) + gasTemp(0, propOf(D)) * x).toFixed(0)}${x === 1 ? ' °C' : ''}`) : Q5.map(String), flowOf === 'mach' ? 'Square-root scale' : 'Linear scale', s); }
    else if (mode === 'studio' && layer === 'map') put('When the flame arrives', 'Firing at 20 °C', (x) => turbo(0.06 + 0.88 * x), Q5.map((x) => `${(ref.burnTime * x).toFixed(1)}${x === 1 ? ' s' : ''}`), `One band is ${secs(bandOf(ref.burnTime))} of burning. Wide bands burn fast.`);
    else if (mode === 'studio' && layer === 'stress') { box.hidden = false; box.replaceChildren(stress.panel); }
    else if (mode === 'studio' && layer === 'strain') { box.hidden = false; box.replaceChildren(strain.panel); }
    else if (mode === 'range' && inMetal.on) { box.hidden = false; box.replaceChildren(inMetal.panel); }
    else if (mode === 'studio' && layer === 'wear') { box.hidden = false; showWear(); box.replaceChildren(wearing.panel); }
  };
  /** The wall of the nozzle at the time of the slider, while the picture shows its wear, and the moment at which the throat starts to open, on the slider. */
  const wearing = makeWearView(), showWear = () => { const on = layer === 'wear' && mode === 'studio'; if (on) { wearing.set(D, ref, deep(), studio.tones); studio.wear(wearing.wall(webT)); wearing.tick(webT); } const at = on ? wearing.opens : null; if (at !== null) slider.style.setProperty('--opens', `${100 * uOf(at, ref.burnTime)}%`); else slider.style.removeProperty('--opens'); };

  /** The temperature of the motor before ignition, and the ends of the colour scale of the infrared camera, °C. The scale opens for a cold motor and for a hot case. */
  /** The full scale is for the flame. When it is out, the camera goes to the scale of the case by itself, or one would hardly see the heat soak through: the case gains a hundred degrees on a scale of three thousand. A scale that the player has set stays. */
  const autoScale = (out: boolean) => { if (scaled || wide !== out) return; wide = !out; if (view === 'ir') legend(); };
  // before the ignition nothing in the picture is hot. With people in the yard the camera takes the scale that shows them, up to the last moment, unless the player has set one
  const cool = () => mode === 'range' && wide && !scaled && t < -0.3 && folkMany() > 0;
  const soak = () => (mode === 'studio' ? 20 : (heat?.tempC ?? temp())), span = (): [number, number] => cool() ? coolSpan(soak()) : [Math.min(wide ? -20 : mode === 'range' ? 0 : 10, soak() - (wide || mode === 'range' ? 20 : 10)) /* the case scale begins below the air on the range, or the yard is black */, wide ? 3000 : Math.max(150, 50 * Math.ceil(((mode === 'studio' ? bench : heat)?.bondPeak ?? 0) / 50))];
  // ---- sensors: places on the motor where the computed temperature is read ----
  interface Probe { key: string; name: string; x: number; r: number; th: number; read(h: Heat, t: number, n: Readonly<Float32Array>): number }
  let probes: Probe[] = [], probesOf: MotorDesign | null = null;
  const setProbes = (d: MotorDesign) => {
    if (probesOf === d) return; probesOf = d; const deg = Array.from({ length: 56 }, (_, i) => 118 + i), w = webToCase(d.port, grainOd(d) / 2, deg.map((a) => (a * Math.PI) / 180)), tip = deg[w.indexOf(Math.min(...w))], gap = d.port.kind === 'circular' ? tip + 30 : deg[w.indexOf(Math.max(...w))], { path, throatX, exitX } = nozzlePath(d), x0 = path[0][0];
    const noz = nozzleStations(d), row = (x: number) => Math.round(((x - x0) / (exitX - x0)) * (STATIONS - 1)), inNozzle = (x: number, deep: number) => { const v = Math.min(DEPTHS - 1, (deep / 60) * (DEPTHS - 1)), i = Math.min(DEPTHS - 2, Math.floor(v)), j = row(x) * DEPTHS + i; return (_: Heat, _t: number, n: Readonly<Float32Array>) => n[j] + (v - i) * (n[j + 1] - n[j]); }, rad = (a: number) => (a * Math.PI) / 180, star = d.port.kind !== 'circular' && !isLoose(d), points = d.port.kind === 'slots' ? ['over a slot', 'between slots'] : d.port.kind === 'drawn' ? ['over an arm', 'between arms'] : ['over a tip', 'between tips'];
    const s = segmentsOf(d), half = d.grainLength / 2, dome = domeOf(d), nearest = (a: number[], x: number) => a.reduce((p, q) => (Math.abs(q - x) < Math.abs(p - x) ? q : p)), piece = (i: number) => -half + i * (s.each + s.gap), on = (key: string, name: string, x: number, r: number, th: number): Probe => ({ key, name, x, r, th, read: (h, t) => h.outside(t, x, th) });
    const x1 = nearest(Array.from({ length: s.n }, (_, i) => piece(i) + s.each / 2), 0.2 * half), x2 = s.n > 1 ? nearest(Array.from({ length: s.n - 1 }, (_, i) => piece(i + 1) - s.gap / 2), -0.29 * half) : s.ends ? half - 4 * (d.caseOd / 200) : -0.29 * half; // T2 is where the insulation is bare, if there is such a place
    const deep = Math.max(1, Math.min(8, Math.floor(0.6 * noz[row(throatX)].layers[0].t))), xc = exitX - 14 * (d.caseOd / 200), skin = noz[row(xc)].layers.reduce((a, l) => a + l.t, 0); // small motors have thin inserts, and large ones thick cones
    probes = [
      on('t1', `T1 case${star ? `, ${points[0]}` : s.n > 1 ? ', over the charge' : ''}`, s.n > 1 ? x1 : (s.ends ? -0.2 : 0.2) * half, d.caseOd / 2, rad(tip)), on('t2', `T2 case${s.n > 1 ? ', over a gap' : s.ends && d.port.kind !== 'sticks' ? ', at the burning end' : star ? `, ${points[1]}` : ''}`, x2, d.caseOd / 2, rad(gap)),
      { key: 't3', name: `T3 throat insert, ${deep} mm deep`, x: throatX, r: d.throatD / 2 + deep, th: rad(100), read: inNozzle(throatX, deep) }, { key: 't4', name: 'T4 exit cone, outside', x: xc, r: wallAt(path, xc) + skin, th: rad(125), read: inNozzle(xc, skin) }, on('t5', 'T5 front dome', dome.x - dome.depth * Math.sin(0.5), (d.caseOd / 2) * Math.cos(0.5), rad(98)),
      // in one dimension, from the throat outwards; nothing loads this metal while it is hottest, so it is only told
      { key: 't6', name: 'T6 closure, behind the throat', x: throatX, r: noz[row(throatX)].r! + noz[row(throatX)].layers.slice(0, -1).reduce((a, l) => a + l.t, 0), th: rad(112), read: (h, t) => h.behind?.at(t) ?? h.tempC },
    ];
  };
  const cube = makeCube($('cube'), (from) => { hereDir = from; hereLens = LONG_LENS; eye.go(viewOf('studio.here'), 0.5); seat = 'studio.here'; marks(); });
  // ---- the bar along the foot of the window: what the pointer is on, or else what can be done here; the state of the models; the picture ----
  let room = true /* until the browser refuses to store a design */, hinted = () => '' /* asked again each time: the title of a button may change under the pointer */, onPart = '', resting = 0; const keeps = (() => { try { localStorage.setItem('refdb-motor-try', '1'); localStorage.removeItem('refdb-motor-try'); return true; } catch { return false; } })();
  const hint = (t: EventTarget | null) => { const e = (t as Element | null)?.closest?.<HTMLElement>('[title], [data-say]:not(.q)'); hinted = () => (!e ? '' : e.dataset.say ? `${e.dataset.word}: ${e.dataset.say}` : e.title); wake(1); };
  document.addEventListener('pointerover', (e) => hint(e.target)); document.addEventListener('focusin', (e) => hint(e.target)); canvas.addEventListener('pointerleave', () => { clearTimeout(resting); onPart = ''; });
  canvas.addEventListener('pointermove', (e) => { clearTimeout(resting); if (view === 'ir' && !making && !e.buttons) resting = window.setTimeout(() => { toRay(e); const q = ray.intersectObjects((mode === 'studio' ? studio : range).field.parts, false).find((v) => v.object.visible && v.object.parent?.visible !== false), k = q?.object.userData.part as PartKey | undefined; onPart = q && k ? irAt(parts()[k]?.name ?? '', q) : ''; wake(1); }, 90); else if (mode === 'range' && inMetal.on && !e.buttons) resting = window.setTimeout(() => { toRay(e); onPart = inMetal.under(ray); wake(1); }, 90); else if (mode === 'studio' && !making && !fea() && !e.buttons) resting = window.setTimeout(() => { toRay(e); const k = ray.intersectObject(studio.pickable(), true)[0]?.object.userData.part as PartKey | undefined, p = k && parts()[k]; onPart = p ? `${p.name}: ${brief()[k]}. Click to select it.` : ''; wake(1); }, 90); });
  /** A word on what has just been done, in the bar at the bottom and for a screen reader. */
  let spoken = { s: '', until: 0 }; const say = (s: string) => { num('said', s); spoken = { s, until: performance.now() + 6000 }; wake(1); };
  /** The same, and on a phone, which has no line at the foot, over the page for a moment. */
  let telling = 0; const tell = (s: string) => { say(s); const e = $('said'); e.classList.add('shown'); clearTimeout(telling); telling = window.setTimeout(() => e.classList.remove('shown'), 5000); };
  /** The company, with what its contracts have earned. It changes with a delivery, with another name and in another tab. */
  /** For whom the motors are and who makes them, on the crates and on the sheet at the stand. */
  const addressNow = () => { const c = firm().company; setAddress(panel.sandbox ? null : panel.order.customer, c?.name ? { name: c.name, mark: c.mark } : null); }; onAddress(() => wake(4));
  const chip = makeChip($<HTMLButtonElement>('b-firm'), { name: () => firm().name, logo: (size) => firm().logo(size), cash: () => firm().cash(), contracts: () => board.career().done.length, open: () => board.open('company') });
  const tellFirm = () => { $('st-firm').replaceChildren(...firm().foot()); chip.paint(); };
  const tellBar = () => {
    if (phone()) return; const turn = 'Drag to turn, scroll to zoom, right-drag to move.', o = panel.order, own_ = mode === 'studio' || shot === 'own';
    num('st-hint', (spoken.until > performance.now() ? spoken.s : panel.picker.trying ? `Trying ${panel.picker.trying}. Click or press Enter to use it, Esc to go back.` : panel.picker.key ? 'Rest the pointer on an option to try it, or use the arrow keys. Click or press Enter to use it.' : '') || hinted() || (rack.on ? 'Choose a motor to read what became of it. The arrow keys go to the next one.' : '') || onPart || (making ? 'Choose how the case is made and what is inspected. The plan and the schedule follow.' : mode === 'range' ? (firing && t < firing.burnTime ? `Firing at ${deg(firing.tempC)}.` : `Space bar: fire. ${turn}`) : stress.on ? `Point at the wall to read the stress. ${turn}` : layer === 'map' ? `The colour is the time at which the flame arrives. ${turn}` : plain() ? `Drag a white handle to change a size, or beside the motor to turn it. Scroll to zoom, right-drag to move.` : `${turn} Click a part to select it.`));
    { const g = studio.grid, there = mode === 'range' ? !!yard && !!range.person : studio.person; num('st-scale', rack.on ? '' : [mode === 'studio' && !fea() ? `Grid ${g < 1000 ? `${g} mm` : `${g / 1000} m`}` : '', there ? 'Person 1.75 m' : ''].filter(Boolean).join(' · ')); }
    num('st-run', rack.on ? `Batch of ${o.qty.toLocaleString('en-GB')}` : mode === 'range' ? (inMetal.on ? (inMetal.course?.done ? 'Finite elements, solved' : inMetal.course ? 'Working out the stress' : 'Finite elements') : exhaust.solved ? 'Flow solved' : 'Solving the flow') : strain.on ? 'Finite elements, metal can yield' : stress.on ? 'Finite elements, linear' : 'Pressure model: 20 °C, case held'); num('st-pic', `${names[q]}${fps ? `, ${fps.toFixed(0)} fps` : ''}`); num('st-kept', !keeps ? 'Private window: nothing is saved' : panel.full || !room ? 'Nothing is saved now' : 'Saved in this browser');
    const [a, b] = !own_ && shot === 'guest' ? [guest!.name, `Contract ${guest!.code}, ${guest!.points.toFixed(1)} points`] : !own_ ? ['Sample motor', shot === 'sound' ? 'as designed' : shot === 'cracked' ? 'cracked charge' : 'missed weld flaw'] : panel.lesson ? [lessonAt(panel.lesson)?.title ?? '', failureAt(panel.lesson) ? 'File of a lost motor' : 'Lesson'] : panel.sandbox ? [D.name ?? 'Sandbox motor', 'Sandbox'] : [o.title, `Contract ${o.code}${D.name ? `, ${D.name}` : ''}`], doc = $('doc'); if (doc.dataset.s !== a + b) { doc.dataset.s = a + b; doc.replaceChildren(h('b', {}, a), b); }
  };
  let shape: ReturnType<typeof makeShape> | null = null, exploded = false; const lines_ = makeDims($('dims')), eyeAt = new THREE.Vector3();
  const drawDims = () => {
    if ($('dims').hidden) return; const W = stage.clientWidth, H = stage.clientHeight; studio.root.updateMatrixWorld(); const E = studio.root.worldToLocal(eyeAt.setFromMatrixPosition(cam.matrixWorld)), at = (x: number, y: number, z: number): [number, number] | null => { at3.set(x, y, z); studio.toWorld(at3).project(cam); return at3.z > 1 ? null : [(at3.x / 2 + 0.5) * W, (0.5 - at3.y / 2) * H]; };
    (shape ??= makeShape($('dims'), { design: () => D, can: (k) => panel.canShape(k) && (lined() || (GRIPS[item] ?? []).includes(k)), inside: () => studio.section, hold: studio.hold, move: panel.shape, drop: panel.shaped, draw: () => { pick('charge'); panel.sketcher.open(); }, canDraw: () => lined() || item === 'charge', bend: () => panel.bender.open(), canBend: () => (item === 'cone' || item === 'throat') && !making, screen: (x, r) => onScreen(x / 1000, r / 1000, 0), seen: (x, along) => { const v = eyeAt, a = v.x - x / 1000; return Math.abs(along ? a : v.y) < 0.966 * Math.hypot(a, v.y, v.z) && !behind(studio.body, [v.x, v.y, v.z], [x / 1000, 0, 0]); } })).place(W, H);
    lines_.place(lined() && !studio.beside ? sizeLines(studio.body, [E.x, E.y, E.z]) : [], (k) => { const o = overall(D); return k === 'length' ? mm(o.length, 0) : k === 'case' ? `case ⌀ ${mm(D.caseOd, 0)}` : `${widest(o.dia)} ⌀ ${mm(o.dia, 0)}`; }, (p) => at(...(p as [number, number, number])), W, H);
  };
  // on a phone the handles would lie over each other, so only those of the chosen part are there
  const OF_CHARGE = ['boreD', 'rodD', 'stickD', 'stickBore'], GRIPS: Partial<Record<Item, string[]>> = { motor: ['caseOd', 'grainLength'], case: ['caseOd', 'dome'], charge: ['grainLength', 'rear.share', 'grooves.d', ...OF_CHARGE], throat: ['throatD'], cone: ['exitD', 'coneDeg', 'contour', 'profile.len'], closure: ['tubeL'] };
  // ---- the names beside the exploded motor, and the times on the lines of the burn map ----
  const CALLED: Partial<Record<PartKey, string>> = { plug: 'Front plug', case: 'Case', insulation: 'Insulation', charge: 'Charge', grid: 'Support grid', seal: 'O-ring', throat: 'Throat insert', closure: 'Aft closure', bolts: 'Bolts', cone: 'Exit cone' }, named = makeNames($('names'), (k) => pick(k as Item)), timeEls: HTMLElement[] = [];
  const onScreen = (x: number, y: number, z: number): [number, number] => { at3.set(x, y, z); studio.toWorld(at3).project(cam); return [(at3.x / 2 + 0.5) * stage.clientWidth, (0.5 - at3.y / 2) * stage.clientHeight]; };
  const drawNames = () => {
    const all = exploded && studio.explosion > 0.5 ? Object.entries(studio.spans()) as [PartKey, { x0: number; x1: number; r: number }][] : [], inner: Partial<Record<PartKey, number>> = { charge: grainOd(D) * 0.43, insulation: liningOd(D) / 2 + D.insulation / 2, ...(D.mount ? { grid: (grainOd(D) + liningOd(D)) / 4 } : {}) }, called = (k: PartKey) => (k === 'bolts' && D.joint === 'pins' ? 'Pins' : k === 'grid' && D.mount ? mountName(D) : CALLED[k]!); studio.root.updateMatrixWorld();
    named.place(all.filter(([k]) => CALLED[k] && (studio.section || !(k in inner))).map(([k, s]) => {
      if (k in inner) { const p = onScreen((k === 'charge' ? -0.12 : k === 'grid' ? -0.32 : 0.22) * (D.grainLength / 1000), inner[k]! / 1000, 0); return { key: k, name: called(k), over: p, under: p }; } // on the cut
      const ring = Array.from({ length: 24 }, (_, i) => onScreen(D.tubeL && k === 'closure' ? s.x0 + 0.02 : D.tubeL && k === 'throat' ? s.x1 - 0.02 : (s.x0 + s.x1) / 2 - (k === 'case' ? 0.3 * (s.x1 - s.x0) : 0), s.r * Math.cos((i * Math.PI) / 12), s.r * Math.sin((i * Math.PI) / 12))); return { key: k, name: called(k), over: ring.reduce((a, b) => (b[1] < a[1] ? b : a)), under: ring.reduce((a, b) => (b[1] > a[1] ? b : a)) };
    }).sort((a, b) => a.over[0] - b.over[0]), stage.clientWidth, stage.clientHeight, all.length ? cards('#legend, #verdict, #wall, #beside, #cube') : [], studio.selected);
    const times: { t: number; x: number; y: number }[] = []; for (const { t: v, at } of stage.clientWidth < px(560) ? [] : [...studio.marks].reverse()) { const [x, y] = onScreen(at.x, at.y, at.z), l = times.at(-1); if (!l || Math.abs(y - l.y) > px(17) || Math.abs(x - l.x) > px(42)) times.push({ t: v, x, y }); } // from the case inwards, and only as many as stand clear of each other
    times.forEach(({ t: v, x, y }, i) => { const e = (timeEls[i] ??= $('names').appendChild(h('span', { className: 'n' }))), s = secs(v); e.hidden = false; if (e.textContent !== s) e.textContent = s; e.style.transform = `translate(${(x + px(4)).toFixed(1)}px, ${(y - px(8)).toFixed(1)}px)`; }); for (let i = times.length; i < timeEls.length; i++) timeEls[i].hidden = true;
  };
  // on the Make tab, what the route leaves on the case has a name, on the side where the seam is
  const routeTag = $('route-tag'), TOLD = { weld: 'Weld seam', flow: 'Marks of the rollers, no seam', bar: 'Turned from bar, no seam', wound: 'Wound fibres, no seam', lpbf: 'Printed in layers, no seam', waam: 'Deposited and turned, no seam' };
  const drawRoute = () => {
    const x = -0.06 * D.grainLength / 1000, r = D.caseOd / 2000, a = 0.98; let on = making && layer === 'none' && view === 'normal' && !exploded && !studio.section; if (!on && routeTag.hidden) return;
    at3.set(x, 1.1 * r * Math.cos(a), 1.1 * r * Math.sin(a)); studio.toWorld(at3).project(cam); const near = at3.z, [at_, py] = onScreen(x, r * Math.cos(a), r * Math.sin(a)); on &&= near < at3.z && py > 20 && at_ > 20 && at_ < stage.clientWidth - 20; // not from behind
    routeTag.hidden = !on; if (!on) return; routeTag.style.transform = `translate(${at_.toFixed(1)}px, ${py.toFixed(1)}px)`; routeTag.classList.toggle('left', at_ > stage.clientWidth - px(230)); const s = TOLD[makeOf(D).route]; if (routeTag.lastChild!.textContent !== s) routeTag.lastChild!.textContent = s;
  };
  const tags = $('tags'), tagEls = ['t1', 't2', 't3', 't4', 't5', 't6'].map((k) => { const e = h('div', { className: `tag ${k}` }, h('i'), h('span')); tags.append(e); return e; }), at3 = new THREE.Vector3();
  const drawTags = () => {
    tags.hidden = !sensors; if (!sensors) return; setProbes(mode === 'studio' ? D : shotDesign()); const F = mode === 'studio' ? studio : range, hot = mode === 'studio' ? bench : heat, at = mode === 'studio' ? webT : Math.max(0, t), n = F.field.nozzle, W = stage.clientWidth, H = stage.clientHeight; if (mode === 'studio') studio.root.updateMatrixWorld(); const laid: number[][] = []; // where the words of the others stand
    probes.forEach((p, i) => { at3.set(p.x / 1000, (p.r / 1000) * Math.cos(p.th), (p.r / 1000) * Math.sin(p.th)); F.toWorld(at3).project(cam); const e = tagEls[i], off = at3.z > 1 || Math.abs(at3.x) > 1.05 || (mode === 'range' && range.burst); e.style.display = off ? 'none' : ''; if (off) return; const x = (at3.x / 2 + 0.5) * W, y = (0.5 - at3.y / 2) * H; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; const s = `${p.name} `, v = `${(hot ? p.read(hot, at, n) : temp()).toFixed(0)} °C`.replace('-', '−'), left = x > W - px(p.key === 't3' ? 250 : 215); e.classList.toggle('left', left);
      const w = px(22 + 6.7 * (s + v).length), beside = left || p.key === 't2' ? x - px(14) - w : x + px(14), x0 = Math.max(px(4), Math.min(W - w - px(4), beside)); e.style.setProperty('--dx', `${(x0 - beside).toFixed(0)}px`); // the words stay in the picture
      if (p.key !== 't3') { const y0 = y + px(12); let y1 = y0; for (const [a, b, c] of [...laid].sort((m, k) => m[2] - k[2])) if (x0 < b && x0 + w > a && y1 < c + px(26) && y1 + px(26) > c) y1 = c + px(26); laid.push([x0, x0 + w, y1]); e.style.setProperty('--dy', `${(y1 - y0).toFixed(0)}px`); }
      const q = e.lastChild as HTMLElement; if (q.textContent !== s + v) q.replaceChildren(s, h('b', { className: 'n' }, v)); });
  };

  /** The coloured part of a slider follows its value. */
  const fill = (e: HTMLInputElement) => { const a = +e.min || 0, b = e.max === '' ? 100 : +e.max; e.style.setProperty('--at', `${(100 * (+e.value - a)) / (b - a || 1)}%`); };
  addEventListener('input', (e) => { const q = e.target as HTMLInputElement; if (q.type === 'range') fill(q); });
  /** The same loss in the 20 °C firing of the bench, for the slider and the plot. In a contract it shows once the design is checked, as the margins do. */
  let holeFor: MotorDesign | null = null, lostSaid = false, benchLost: { t: number } | null = null; const lostOnBench = () => { const say = panel.sandbox || panel.checked; if (holeFor !== D || lostSaid !== say) { holeFor = D; lostSaid = say; const q = say && ref.burnTime > 0.05 ? hotWall(D, ref, 0, caseLimit(D, terms())).lost : null; benchLost = q?.how === 'through' ? q : null; if (benchLost) slider.style.setProperty('--lost', `${100 * uOf(benchLost.t, ref.burnTime)}%`); else slider.style.removeProperty('--lost'); } return benchLost; };
  // the motor of the chief engineer beside the one on the bench, once a contract of the campaign has been delivered
  const chief_ = makeChiefSide($<HTMLDetailsElement>('beside'), $('names'), { now: () => D, here: () => `${panel.sandbox ? 'sandbox' : panel.order.code} ${panel.lesson ?? ''}`, done: () => board.career().done, bench: () => { toBench(); setLayer('none'); if (view !== 'normal') setView('normal'); if (exploded) setExplode(false); aimAt('studio.iso'); }, set: studio.setBeside, burn: studio.burnBeside, pin: (p, old) => { if (!p && pin !== old) return; pin = p; report.pinned(p ? chief_.code : ''); chart(); }, compare: (code) => report.withChief(code), moved: () => { chief_.tick(webT); refit(); } });
  /** The picture shows both motors only when it shows them as they are: a layer, a camera and an exploded view are about the one on the bench. */
  const pairUp = () => { const v = chief_.on && !making && !exploded && layer === 'none' && view === 'normal' && !fea(); if (studio.pairUp(v)) { chief_.show(v); refit(); } };
  const slider = $<HTMLInputElement>('burn'), setBurn = (v: number) => { { const was = benchLost; if (lostOnBench() !== was && mode === 'studio') chart(); } webT = v; const e = ref.burnTime, on = v < e, live = on && v > 0, g = frameAt(ref, Math.min(v, e - 1e-6)); studio.setWeb(v > 0 ? g.y + (v >= e ? 1 : 0) : 0, live ? 1 : 0, v > 0 ? g.webs : undefined); studio.setNow(v); chief_.tick(v); studio.field.set(bench, v); panel.at(Math.min(v, e)); stress.slide(v, on ? g.pHead : 0, on ? `20 °C firing at ${v.toFixed(1)} s` : 'After the burn'); readout(on ? g.pHead : 0, on ? g.F : 0, on ? g.hoop : 0); num('r-when', v <= 0 ? 'at ignition' : on ? (benchLost && v >= benchLost.t ? 'burned through' : 'in the burn') : 'burned out'); chart.tick(v); showWear(); num('burn-t', v <= e ? `${v.toFixed(1)} s` : `+${(v - e).toFixed(0)} s`); if (document.activeElement !== slider || playing) slider.value = String(uOf(v, e) * 100); fill(slider); };
  slider.oninput = () => { playing = false; label($('b-play'), 'Play', 'play'); setBurn(tOf(+slider.value / 100, ref.burnTime)); };
  $('b-play').onclick = () => { playing = !playing; if (playing && webT >= ref.burnTime + COOL - 1) webT = 0; label($('b-play'), playing ? 'Pause' : 'Play', playing ? 'pause' : 'play'); };
  // ---- the failure screen: a big title over a grey picture, then the card with the reason ----
  let lostIn = 0, lostFor = 0, lostText: string[] = [], after: (() => void) | null = null;
  /** A dry last line. Each list is used in turn, so that it does not repeat at once. */
  const QUIPS = {
    ignition: ['The igniter did its job. The case took it personally.', 'Shortest firing of the day. Shortest possible, in fact.', 'The countdown lasted longer than the motor.'],
    burst: ['The nozzle has been reassigned to down range.', 'The stand has asked for a transfer.', 'One motor went in. Several came out.', 'Good data, right up to the point where it was not.', 'Please return all parts of the case to the design office.'],
    contract: ['They sent the drawings back with a sad face on them.', 'They have stopped answering the phone.', 'They would like their diameter back.'],
  }, turn = { ignition: 0, burst: 0, contract: 0 };
  const quip = (k: keyof typeof QUIPS) => QUIPS[k][turn[k]++ % QUIPS[k].length];
  const showLost = (on: boolean) => { stage.classList.toggle('lost', on); stage.classList.toggle('calm', calm); const e = $('lost'); e.replaceChildren(); e.hidden = !on; e.classList.toggle('top', !after); if (on) { e.append(h('b', {}, lostText[0]), h('span', {}, lostText[1]), h('em', {}, lostText[2])); sound.lost(); } };
  const endLost = () => { lostIn = lostFor = 0; after = null; if (!$('lost').hidden) showLost(false); };
  /** Show the title after `wait` s. With `then`, it closes itself after 3.4 s; without it, the next card closes it. */
  const lose = (title: string, why: string, kind: keyof typeof QUIPS, wait: number, then: (() => void) | null = null) => { lostText = [title, why, quip(kind)]; lostIn = wait; lostFor = then ? 3.4 : 0; after = then; if (!wait) showLost(true); };
  const stepLost = (dt: number) => { if (lostIn > 0) { lostIn -= dt; if (lostIn <= 0) showLost(true); } else if (lostFor > 0) { lostFor -= dt; if (lostFor <= 0) { const f = after; endLost(); f?.(); } } };
  const redesign = (text: string, part: Item | null = null) => h('button', { type: 'button', className: `wide${part ? ' main' : ''}`, textContent: text, onclick: () => { go('studio'); if (part) pick(part); } });
  let hotWas = ''; const blueBatch = () => $('b-batch').classList.toggle('main', deliverBlue({ burning: document.body.dataset.hot === 'yes', verdict: !$('verdict').hidden })); /* the next step stands in the report while it is open, and while a motor burns the next step is to watch it */
  const verdict = (title: string, text: string | Node, ...more: Node[]) => { endLost(); const v = $('verdict'), had = document.activeElement; v.replaceChildren(); v.hidden = !title; if (title) v.append(h('h2', {}, title), typeof text === 'string' ? h('p', {}, text) : text, ...more); if (title) toStage(); blueBatch(); if (had !== document.body && !had?.getClientRects().length) $('b-fire').focus({ preventScroll: true }); /* the button that had the focus has gone */ refit(); };
  /** On a phone the page goes to the picture. */
  const toStage = () => { if (!phone() || manual) return; const r = stage.getBoundingClientRect(), head = document.querySelector('header')!, over = getComputedStyle(head).position === 'fixed' ? head.offsetHeight : 0; if (r.top < over - 4 || r.top > innerHeight * 0.25) scrollTo({ top: scrollY + r.top - over, behavior: reduce ? 'auto' : 'smooth' }); };
  const pageLink = (p: string, text: string) => h('a', { href: `${site}${p}/`, target: '_blank', rel: 'noopener' }, text);
  let again_ = false, rush = false, borrowed = false, cond: FiringConditions = { tempC: 20 }; // borrowed: the slow replay of a burst has taken the camera from its automatic place
  let locking: Firing | null = null, pending = ''; // the firing that the call was made for, and its order until that firing has come to its end: who leaves during the count has measured nothing yet
  /** The motor of the order that goes on the stand: the one that is watched, or else the first one that was delivered. Null if the shop delivered none. */
  const onStand = (): Fired | null => { const l = lot(), i = watched ?? firstOf(l); return i < 0 ? null : fireOne(l, i); };
  /** How loud a firing is at its highest thrust, from where the wide view stands, LUFS, which the siren goes by, and how long the core of its jet is, m. */
  const loudAhead = (d: MotorDesign, f: Firing) => { const g = f.frames.reduce((a, b) => (b.F > a.F ? b : a)), n = noiseOf(d, jetOf(d, Math.max(0.3, g.p), g.throat)), v = new THREE.Vector3(...viewOf('range.wide')[0]).sub(range.exit), dist = Math.max(0.3, v.length()), angle = (Math.acos(v.x / dist) * 180) / Math.PI;
    return { core: n.core, loud: loudOf(jetMix({ dB: loudness(n, dist, angle), hz: n.peakHz * pitchTo(angle), core: n.core, dist, share: 1, slow: 1, humidity: val('w-wet'), inside: false })) }; };
  /** A long burn is run through at the pace that `paceAt` gives. The button is there while it burns. */
  const setRush = (v: boolean) => { rush = v; if (!v && !skip && !range.burst) speedTo = 1; $('b-hurry').setAttribute('aria-pressed', String(v)); label($('b-hurry'), v ? 'Back to normal speed' : 'Run through the burn'); };
  const watched_ = new Set<string>(); /* contracts of which a firing was watched to its end */ const rushable = () => !!firing && mayRunThrough(firing.burnTime, shot === 'own' && !panel.sandbox && watched_.has(panel.order.code)) && t > 0 && t < firing.burnTime - 2 && !range.burst;
  const launch = (again = false) => {
    rack.hide(); again_ = again; told = false; lastLive = null; firedAt = performance.now(); let lead = LEAD; const contract = shot === 'own' && !panel.sandbox;
    if (!again || !firing) {
      if (contract) { unit = onStand(); if (!unit?.result) return noneToFire(); cond = unit.result.conditions; firing = unit.result.firing; setTemp(temps.contract = unit.tempC); } else { unit = null; firing = shot === 'own' ? inAir((cond = sandboxFiring())) : sample(shot, temp()); }
      measure(firing);
    }
    // the first firing of an order takes the call, and keeps it. It is locked before the countdown, so that nobody can stop the firing and call again
    if (!again && contract && watched === null && !panel.call) { const f = firing, call = callNow(), read = readFor(call, f, taken!.report), bad = faulty(D, unit!.unit, unit!.result!, lot().basis, taken!.far ?? null), so = bad ? readFor(call, drawnSo(), plan!.report) : null; panel.lockCall({ call, was: read.was, points: callScore(call, (so ?? read).scored), ...(so ? { drawn: so.was } : { plan: readFor(call, drawnSo(), plan!.report).was }), at20: (([peak, time, impulse]) => ({ peak, time, impulse }))(gauges()) }); calling(null); locking = f; pending = panel.order.code; cue('lock'); lead = LEAD + 0.4; } // the bolt lands first, and then the siren starts
    else if (!again && contract && watched === null && pending === panel.order.code) locking = firing;
    sound.wake(); range.reset(); fall.clear(); fan = []; skip = false; verdict('', ''); quiet(); $('b-skip').hidden = true; setRush(false);
    heat = heatOfFiring(shotDesign(), firing); setProbes(shotDesign());
    { const q = gone(), p = q && probes[q.where === 'ends' ? 4 : bareCase(D) ? 1 : 0]; range.leak(q && p ? { t: q.t, at: new THREE.Vector3(p.x / 1000, (p.r / 1000) * Math.cos(p.th), (p.r / 1000) * Math.sin(p.th)) } : null); }
    if (again && firing.burst) { t = firing.burst.t - 0.35; speed = speedTo = 0.12; borrowed ||= seat === 'range.auto'; aimAt('range.close', 0); range.step(0.3, t - 0.05, firing, Fref(), calm, heat); } else { t = again ? 0 : -lead; speed = speedTo = again && firing.burnTime <= LONG ? 0.25 : 1; if (borrowed) { borrowed = false; aimAt('range.auto'); } }
    { const d = shotDesign(), b = bbOf(); sound.launch({ f: firing, rise: riseTime(d, portAt(b, 0)), litres: (portAt(b, firing.burst?.y ?? 0) * d.grainLength) / 1e6, gamma: propOf(d).gamma, ...loudAhead(d, firing) }, t); }
    chart(); $<HTMLButtonElement>('b-replay').disabled = true; tellStats(); tellCall(); toStage(); if (firing.burst && shot === 'own') setTimeout(reason, 400); // worked out during the countdown, where nothing moves
  };
  /** Why the player's motor burst, and what would hold. Worked out once for each firing. */
  let why: Why | null = null, whyOf: Firing | null = null; const reason = () => { if (firing?.burst && whyOf !== firing) { whyOf = firing; why = whyItBurst(D, cond, bb, terms().burstFactor); } return why!; };
  let firedAt = -1e9, litAt = -1e9, cameAt = -1e9; // when a count began, when one ended, and when "Take it to the range" was pressed: the buttons change with them, and the second press of a double one, or a late one, is not meant for what they say now
  let counted = false; const counting = () => mode === 'range' && !!firing && !again_ && t < 0; // `counted`: what the buttons say now. The replay of a burst at ignition starts before 0 too, but it is no count
  /** Fire, or while the siren wails for that: go to the last second at once. Who fires twenty motors does not want to wait for each of them. */
  /** The first firing takes the call. For a design that misses a line the first press only says so, over the button, and the next one fires. */
  const askFirst = () => { if (shot !== 'own' || panel.sandbox || panel.call) return false; if (callEmpty()) return true; const missed = panel.review().checks.filter((c) => !c.pass).length; if (mayFire({ locked: false, missed, asked: warned === D })) return false; warned = D; cue('fail'); tellCall(); const w = $('call-warn'); w.scrollIntoView({ block: 'nearest' }); w.focus({ preventScroll: true }); showAt(w); return true; };
  const fireOrHurry = () => { const now = performance.now(); if (counting()) { if (now - firedAt > 800) t = Math.max(t, -LAST); return; } if (now - litAt < 800) return; if (askFirst()) return void (litAt = now); watched = null; launch(); };
  $('b-fire').onclick = (e) => { if (e.timeStamp - cameAt >= 800) fireOrHurry(); /* else it would lock an empty call */ }; $('b-fire').onkeydown = (e) => { if (e.repeat && e.key === 'Enter') e.preventDefault(); }; /* an Enter that is still down from a box does not fire */ $('b-replay').onclick = () => { launch(true); $('b-fire').focus({ preventScroll: true }); };
  const clear = () => { sound.still(0.12); fall.clear(); firing = null; autoScale(false); taken = plan = burn = null; unit = null; watched = null; heat = null; fan = []; skip = false; t = -1e9; range.setDesign(shotDesign()); verdict('', ''); resetReadout(); chart(); tellStats(); $<HTMLButtonElement>('b-replay').disabled = true; $('b-skip').hidden = true; tellCall(); };
  const setShot = (v: Shot) => { shot = v; $<HTMLInputElement>(`s-${v}`).checked = true; $('guest-more').hidden = v !== 'guest'; $('own').hidden = v !== 'own'; stats.hidden = mode === 'range' && v !== 'own'; setTemp(temps[whose()]); clear(); };
  /** A motor of another company comes to the range, under its maker's name, and the countdown begins. It stays on the list of motors until the next one comes. */
  const invite = (g: Guest) => {
    if (noCard()) return; for (const k of [...cache.keys()]) if (k.startsWith('guest')) cache.delete(k); const d = madeBy({ ...g.d }, { name: g.name, mark: readMark(g.mark) }); guest = { ...g, d, bb: burnBackOf(d) }; temps.guest = 20; $('guest').hidden = false; $('guest-name').textContent = g.name; $('guest-as').textContent = g.duel ? 'Your duel' : `${g.place ? `Place ${g.place}, ` : ''}week of ${sayWeek(weekOf(g.day))}`; $('b-guest-list').textContent = g.duel ? 'Back to the duel' : 'Back to the list'; $('b-guest-copy').hidden = !!g.duel && !!slotFor(g.code, Date.now()); /* its points still count */ $('guest-say').textContent = sayGuest(g);
    setShot('guest'); if (mode !== 'range') go('range'); else autoWas = ''; /* the picture is set up anew for a motor of another size */ launch(); $('b-fire').focus({ preventScroll: true });
    found.tally('guest');
  };
  const guestText = (f: Firing) => {
    const g = guest!, m = taken!.report; if (f.burst) return verdict('Motor lost', `At ${f.burst.t.toFixed(2)} s the pressure reached ${f.burst.p.toFixed(1)} MPa, more than the ${WEAK[f.weakest]} can take.${temp() === 20 ? '' : ` It was fired at ${deg(temp())}. At 20 °C the motor holds.`}`, pageLink('verify/static-firing', 'Static firing'));
    verdict('Firing complete', `Peak ${m.peak.v.toFixed(1)} MPa and ${amount(m.impulse.v)} kN·s in ${m.action.v.toFixed(1)} s. ${g.name} took ${g.points.toFixed(1)} points with this motor.`, pageLink('verify/static-firing', 'Static firing'));
  };
  const copyGuest = (g: Guest) => { panel.toSandbox({ ...g.d }, `This is a motor of ${g.name}, from contract ${g.code}.`); if (mode !== 'studio' || making) go('studio'); select(null); };
  $('b-guest-copy').onclick = () => guest && copyGuest(guest); $('b-guest-list').onclick = () => guest && (guest.duel ? guest.duel() : board.visit(guest));
  for (const r of document.querySelectorAll<HTMLInputElement>('input[name=shot]')) r.onchange = () => setShot(r.value as Shot);
  $('b-hurry').onclick = () => setRush(!rush);
  $('b-skip').onclick = () => { skip = true; range.settle(); $('b-fire').focus({ preventScroll: true }); $('b-skip').hidden = true; verdict('', ''); wide = false; if (view !== 'ir') setView('ir'); legend(); aimAt('range.close'); if (!sensors) toggleSensors(true); };
  const showVal = (id: string, f: (v: number) => string) => { const e = $<HTMLInputElement>(id), out = $(`${id}-o`), go = () => { out.textContent = f(+e.value); }; e.addEventListener('input', go); go(); return go; };
  let rainy = false; const world = () => { const w = { hour: +$<HTMLSelectElement>('w-hour').value, wind: val('w-wind'), rain: $<HTMLSelectElement>('w-sky').value === '1' }; rainy = w.rain; yard?.setWorld(w); sound.world(w.hour, w.wind, w.rain); };
  /** The words under the number boxes go with the next thing that is done. */
  const quiet = () => { for (const e of document.querySelectorAll('.left .held')) e.remove(); };
  /** A row with a slider and a number box: each follows the other. A typed number moves the slider, which then tells everything that listens to it. `k` is what one step of the slider's scale is worth in the box. */
  const showBox = (id: string, places = 0, k: () => number = () => 1) => {
    const e = $<HTMLInputElement>(id), box = $<HTMLInputElement>(`${id}-o`), row = box.parentElement!, go = () => { row.querySelector('.held')?.remove(); box.value = (+e.value * k()).toFixed(places).replace('-', '−'); }, stop = (text: string) => row.append(h('p', { className: 'held', role: 'status' }, text));
    const to = (v: number) => { const was = e.value; e.value = String(v / k()); if (e.value !== was) for (const n of ['input', 'change']) e.dispatchEvent(new Event(n, { bubbles: true })); go(); return +e.value * k(); };
    box.onchange = () => { quiet(); const n = evaluate(box.value); if (Number.isNaN(n)) { go(); stop('Type a number'); return; } const [lo, hi] = [+e.min * k(), +e.max * k()], got = to(n); if (n < lo - 1e-9 || n > hi + 1e-9) stop(`${n > hi ? 'Not more' : 'Not less'} than ${got.toFixed(places).replace('-', '−')} ${row.children[2].textContent}`); };
    box.onkeydown = (v) => { const s = { ArrowUp: 1, ArrowDown: -1 }[v.key]; if (v.key === 'Escape') go(); if (s) { quiet(); v.preventDefault(); to((+e.value + s * +e.step * (v.shiftKey ? 10 : 1)) * k()); } }; e.addEventListener('input', go); go(); return go;
  };
  showBox('w-wind', 1); showBox('w-wet'); const tempText = showBox('x-temp'); showBox('x-cracks'); showBox('x-depth'); const weldText = showBox('x-weld', 2, () => D.wall / 100); showBox('x-wear', 2); showBox('x-erosion', 1);
  /** Condition the motor to a temperature. The old firing goes, and the prediction follows. */
  const setTemp = (v: number | null) => { const e = $<HTMLInputElement>('x-temp'); if (v !== null) e.value = String(v); temps[whose()] = +e.value; tempText(); fill(e); for (const b of document.querySelectorAll<HTMLButtonElement>('[data-temp]')) b.setAttribute('aria-pressed', String(+b.dataset.temp! === +e.value)); };
  // ---- the call of an order: three numbers before its first firing, and then what became of them ----
  const boxes: [id: string, name: string, unit: string][] = [['c-peak', 'Pressure', 'MPa'], ['c-time', 'Time', 's'], ['c-imp', 'Total push', 'kN·s']], callNow = () => { const v = (id: string) => readCall(document.querySelector<HTMLInputElement>(`#${id}`)?.value ?? ''); return { peak: v('c-peak'), time: v('c-time'), impulse: v('c-imp') }; };
  /** What stands in the boxes of a call is kept for the visit until the call is locked, so that a reload does not empty them. `null`: it is locked, or of no use any more. */
  const calling = (texts: string[] | null) => { try { sessionStorage.setItem(CALLING_KEY, keepCalling(sessionStorage.getItem(CALLING_KEY), panel.order.code, texts)); } catch { /* a private window: they last as long as the page */ } }, typed = () => calling(boxes.map(([id]) => document.querySelector<HTMLInputElement>(`#${id}`)?.value ?? '')), typedFor = (code: string) => { try { return callingOf(sessionStorage.getItem(CALLING_KEY), code); } catch { return null; } };
  /** The prediction as the stand would read it, which is what a call is scored on. A little below the numbers of the design, because the chamber has to fill and to empty. */
  const gauges = () => { const q = standOf(D, ref, bb).report; return [q.peak.v, q.action.v, q.impulse.v]; }, stood = () => { const [p, a, i] = gauges(); return phone() ? 'In grey: what the gauges read at 20 °C. − and + move a number from there, 1% a press. ' : `At 20 °C the gauges should read ${p.toFixed(1)} MPa, ${a.toFixed(2)} s and ${amount(i)} kN·s. ${lowerSay(ref.peak, p)}`; };
  const callNote = () => { const e = document.getElementById('call-note'); if (!e) return; tellRule($('call'), D, bb, tempOf(panel.order, 0)); const texts = boxes.map(([id]) => $<HTMLInputElement>(id).value), wrong = boxSays(texts, texts.map(readCall), gauges()); e.className = wrong ? 'caution' : ''; e.textContent = `${wrong ? `${wrong} ` : ''}${stood()}Only the first firing of this contract counts.`; const g = gauges(), shown = [g[0].toFixed(1), g[1].toFixed(2), amount(g[2])]; boxes.forEach(([id], i) => { $<HTMLInputElement>(id).placeholder = shown[i]; const by = movedBy(texts[i], g[i]); $(`${id}-by`).textContent = by === null ? '' : signed(by); }); const rule = document.getElementById('call-rule'), grey = document.getElementById('call-grey'); if (rule) rule.textContent = ruleHere(D, bb, tempOf(panel.order, 0)); if (grey) grey.hidden = texts.every((q) => readCall(q)); foldCall(); warnCall(); };
  /** On a phone the call is folded until it is wanted: its three boxes and the Fire button, so that the stand stays in sight. A box that is entered, or “More”, opens it: then each box has − and + and the rule of thumb. */
  let callOpen = false, callAsked = ''; const foldCall = () => { const box = $('call'), fold = box.querySelector<HTMLElement>('.call-fold'); box.classList.toggle('folded', !callOpen); if (fold) { fold.textContent = callOpen ? 'Less ▴' : 'More ▾'; fold.setAttribute('aria-expanded', String(callOpen)); } }, openCall = (to = true) => { if (callOpen === to) return; callOpen = to; foldCall(); };
  /** Fire was pressed on a phone with the call folded and all three boxes empty: once for each contract the call opens instead, because an empty call brings no points and cannot be made later. */
  const callEmpty = () => { const code = panel.order.code; if (!phone() || callOpen || callAsked === code || !document.getElementById('c-peak') || boxes.some(([id]) => readCall($<HTMLInputElement>(id).value))) return false; callAsked = code; openCall(); cue('fail'); $('c-peak').focus({ preventScroll: true }); return true; };
  /** Over the Fire button, until the call is locked: which lines the design misses, each with its way there. */
  const warnCall = () => { const box = $('call-warn'), r = panel.checked ? panel.review() : null, miss = r && panel.missed(), w = warnOf(miss, r?.checks.length ?? 0, warned === D), key = JSON.stringify([w, miss?.map((c) => [c.key, c.value])]); box.hidden = !w; label($('b-fire'), counting() ? 'Fire now' : (w?.fire ?? 'Fire the first motor')); $('b-fire').classList.toggle('wary', !!miss?.length); if (box.dataset.state === key) return; box.dataset.state = key; box.replaceChildren(...(w ? [h('h3', {}, w.title), ...(miss ? [missedList(miss)] : []), h('p', {}, w.text), ...(miss ? [] : [h('button', { type: 'button', textContent: 'Check it now', onclick: () => { cue(panel.review().pass ? 'pass' : 'fail'); tellCall(); $(panel.misses ? 'call-warn' : 'b-fire').focus({ preventScroll: true }); } })])] : [])); };
  /** The lines that a check found missing. Each name leads to its line on the card of the order. */
  const reqs = () => reqIdOf(panel.order), missedList = (miss: Review['checks']) => h('div', {}, missedRows(miss), ...[burstIn(panel.review())].flatMap((b) => (b ? [h('p', {}, b.says)] : []))), missedRows = (miss: Review['checks']) => h('ul', { className: 'missed' }, ...miss.map((c) => h('li', {}, h('button', { type: 'button', className: 'textual', textContent: `${reqs().get(c.key) ?? ''} ${c.label}`.trim(), title: 'Goes to this line of the contract', onclick: () => toLine(c.key) }), h('span', { className: 'n' }, c.value, h('small', {}, sayLimit(c.limit)))))), toLine = (key: string) => { go('studio'); panel.toLine(key); };
  /** Where Enter goes from a box: to the next empty one, and from a box that is filled also back to one before it. After that to the Fire button, which it never presses. */
  const nextBox = (id: string) => { const all = boxes.map(([k]) => k), i = all.indexOf(id), empty = (k: string) => !readCall($<HTMLInputElement>(k).value); return all.slice(i + 1).find(empty) ?? (empty(id) ? null : all.slice(0, i).find(empty)) ?? 'b-fire'; };
  /** What the gauges read of the first motor of the design on the desk, once it was fired. */
  let reading: { code: string; d: MotorDesign; q: Taken['report'] } | null = null;
  let helped: MotorDesign | null = null; // the design that the help of the call was written for
  /** The batch would lose money: the amber line of Design and Make stands at the range too, over “Fire the first motor” and “Deliver the batch”, until the batch is made. */
  const tellLoss = () => { const box = $('range-loss'), says = mode === 'range' && shot === 'own' && !panel.sandbox && !panel.misses && !rack.on && watched === null && !(made?.design === D && rack.holds(made)) ? lossLine(D, panel.order, planOf(D, bb, batchOf()), batchOf(), undefined, firm().more(panel.order)) : []; box.hidden = !says.length; box.replaceChildren(...says); };
  const tellCall = () => {
    tellLoss();
    if (firing && firing === locking && t >= firing.burnTime) pending = '';
    const own_ = shot === 'own' && !panel.sandbox, o = panel.order, T = tempOf(o, 0), c = own_ ? panel.call : null, first = !!c && pending === o.code, fire_ = $('b-fire'), all = $('b-batch'), box = $('call'), wait = (counted = counting()), ours = !c || (wait && watched === null) || (first && !firing); box.hidden = !own_; all.hidden = ours || rack.on; fire_.classList.toggle('main', ours); fire_.classList.remove('wary'); label(fire_, wait ? 'Fire now' : !own_ ? 'Fire' : c && !(first && !firing) ? 'Fire the first motor again' : 'Fire the first motor'); if (c) label(all, rack.holds(lot()) ? 'See the batch again' : `Deliver the batch of ${o.qty.toLocaleString('en-GB')}`);
    $('temp-free').hidden = own_; $('air-free').hidden = whose() !== 'sandbox'; $('temp-set').hidden = !own_; $('call-help').hidden = true; if (!own_) return; const mean = Math.abs(T - 20);
    if (watched !== null && unit) return $('temp-set').replaceChildren(h('b', {}, `Motor ${watched + 1} of the batch`), `, fired at ${degrees(unit.tempC)}.`);
    $('temp-set').replaceChildren(h('b', {}, ...term('First firing')), ': the customer has set it to ', h('b', {}, degrees(T)), `. The predictions are for 20 °C${mean ? `. ${tempSays(T)} Your call has to count that in` : ' too'}.${o.qty > 1 ? ` The rest of the batch is fired from ${degrees(o.tCold).replace(' °C', '')} to ${degrees(o.tHot)}.` : ''}`);
    if (!c) {
      const help = $('call-help'), learning = ruleOpen(panel.bestCall), key = `${o.code} ${panel.checked} ${D.propellant} ${learning}`; help.hidden = false; if (help.dataset.state !== key || helped !== D) { help.dataset.state = key; helped = D; help.replaceChildren(...callHelp(D, bb, T, learning, site, panel.checked, () => report.open('results', 'temp'))); fillFigures(help); }
      if (box.dataset.state === o.code) return callNote(); box.dataset.state = o.code; callOpen = false; const before = typedFor(o.code), stepKey = (id: string, name: string, i: number, by: number) => h('button', { type: 'button', className: 'step', textContent: by > 0 ? '+' : '−', 'aria-label': `${name}: 1% ${by > 0 ? 'more' : 'less'}`, onclick: () => { const q = $<HTMLInputElement>(id); q.value = stepped(q.value, gauges()[i], by, i); typed(); callNote(); } });
      box.replaceChildren(h('h2', {}, ...term('Your call', callSays(T), { tempC: T }), h('span', { className: 'n' }, `at ${degrees(T)}`), h('button', { type: 'button', className: 'quiet call-fold', 'aria-controls': 'call-more', onclick: () => openCall(!callOpen) })), callIs(), h('div', { className: 'boxes', ...callFilm(!board.career().done.length, T) }, ...boxes.map(([id, name, unit_], i) => h('div', {}, h('label', { htmlFor: id }, `${name}, ${unit_}`), h('input', { type: 'text', id, inputMode: 'decimal', autocomplete: 'off', onfocus: () => openCall(), value: before?.[i] ?? '', oninput: () => { typed(); callNote(); }, onchange: (e: Event) => { const q = e.target as HTMLInputElement, v = readCall(q.value); if (v && !/^[\d.,]+$/.test(q.value.trim())) { q.value = String(+v.toPrecision(4)); typed(); callNote(); } } /* a sum gives way to what it comes to, as in the boxes of the sizes */, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) $(nextBox(id)).focus(); } } }), h('div', { className: 'steps' }, stepKey(id, name, i, -1), h('small', { id: `${id}-by`, className: 'n', title: 'How far this number is from the one for 20 °C' }), stepKey(id, name, i, 1))))), h('p', { id: 'call-grey' }, 'In grey: what the gauges read at 20 °C. Tap a box to make your call.'), h('div', { id: 'call-more' }, h('p', { id: 'call-note', role: 'status' }), h('details', { className: 'call-rule', open: ruleOpen(panel.bestCall) }, h('summary', {}, 'How to work it out'), h('p', { id: 'call-rule' }))), h('div', { id: 'call-warn', role: 'group', 'aria-label': 'Before you fire', tabIndex: -1, hidden: true })); callNote(); return;
    }
    const was_ = box.querySelector('details'), key = `${o.code} locked`, open = box.dataset.state === key && was_ ? was_.open : !phone(); box.dataset.state = key; /* on a phone the numbers are folded, since these buttons stay over the page */ const said = (v: number, k: number) => (v > 0 ? v.toFixed(k) : '–'), k = [1, 2, 1], call = [c.call.peak, c.call.time, c.call.impulse], was = [c.was.peak, c.was.time, c.was.impulse], aim = !first && c.drawn ? [c.drawn.peak, c.drawn.time, c.drawn.impulse] : null;
    // the first motor may be another one by now: then the page says which firing each number is from
    if (!first && watched === null && unit && firing && !firing.burst && ended()) reading = { code: o.code, d: D, q: taken!.report };
    const reads = !first && reading?.code === o.code && reading.d === D ? reading.q : null, other = !!reads && reads.peak.v !== c.was.peak;
    const miss = first ? null : offBy(call, aim ?? was), drawn_ = first || aim || !c.plan ? null : [c.plan.peak, c.plan.time, c.plan.impulse], made = drawn_ ? madeSays(was, drawn_) : '', /* the motor on the stand was not its drawing (callrule.ts): then the player's mistake is what the call missed of the drawing, which is all that could be known, and the motor's part is said after it */ wrong = !first && c.at20 ? mistakeOf(call, [c.at20.peak, c.at20.time, c.at20.impulse], aim ?? (made ? drawn_! : was), T) : null, pct = (v: number | null) => (v === null ? '–' : `${v < -0.05 ? '−' : v > 0.05 ? '+' : ''}${Math.abs(v).toFixed(1)}%`);
    box.classList.remove('folded'); box.replaceChildren(h('details', { open }, h('summary', {}, h('b', {}, 'Your call'), ...(wrong?.head ? [h('small', { className: 'call-head' }, wrong.head)] : []), h('span', { className: 'n' }, first ? 'locked' : `${c.points.toFixed(0)} of 100`)), table(['', 'Called', ...(aim ? ['As drawn'] : []), other ? 'Read then' : 'Measured', ...(miss ? ['Off by'] : [])], boxes.map(([, name, unit_], i) => [`${name}, ${unit_}`, said(call[i], k[i]), ...(aim ? [aim[i].toFixed(k[i])] : []), first ? '–' : was[i].toFixed(k[i]), ...(miss ? [pct(miss.off[i])] : [])])), ...(wrong?.says ? [h('p', { className: 'call-wrong' }, h('b', {}, wrong.says))] : miss?.says ? [h('p', {}, h('b', {}, miss.says))] : []), ...(made ? [h('p', { className: 'made' }, made, wrong?.kind === 'near' ? ' For the motor as drawn your call was near.' : '')] : []), h('p', {}, first ? 'It is locked. The points come when the firing is over.' : `Locked at the first firing of this contract. A call inside the ± of a reading counts as exact. ${c.drawn ? 'The first motor had a fault from the shop, so the points are those against the motor as you drew it. ' : ''}To fire again, or to change the design, does not change it.`), ...(other ? [h('p', { className: 'then' }, `That was an earlier design. The first motor of this one reads ${reads!.peak.v.toFixed(1)} MPa, ${reads!.action.v.toFixed(2)} s and ${amount(reads!.impulse.v)} kN·s.`)] : [])));
  };
  $('x-temp').addEventListener('input', () => { setTemp(null); if (firing) clear(); else chart(); }); for (const b of document.querySelectorAll<HTMLButtonElement>('[data-temp]')) b.onclick = () => { setTemp(+b.dataset.temp!); clear(); };
  { let was = ''; $('w-sky').addEventListener('input', () => { const on = $<HTMLSelectElement>('w-sky').value === '1', q = $<HTMLInputElement>('w-wet'); if (on !== q.disabled) { if (on) was = q.value; q.value = on ? '95' : was || '50'; q.disabled = $<HTMLInputElement>('w-wet-o').disabled = on; for (const n of ['input', 'change']) q.dispatchEvent(new Event(n, { bubbles: true })); } world(); }); } // in the rain the air is damp: the smoke model reads it from there. Afterwards the player's own value comes back
  for (const id of ['w-hour', 'w-wind']) $(id).addEventListener('input', world); rangeFold = makeRangeFold(); rangeFold.restore(); /* the weather of the last visit, and the folds of the range */ for (const id of ['x-cracks', 'x-depth', 'x-weld', 'x-wear', 'x-erosion']) $(id).addEventListener('change', () => { if (firing) clear(); });
  const kmText = showBox('x-km', 1), airText = () => { const p = airAt(height()).p; $('air-any').hidden = $<HTMLSelectElement>('x-air').value !== 'any'; num('air-says', `${p < 0.01 ? (1000 * p).toFixed(p < 0.001 ? 2 : 1) + ' kPa' : `${p.toFixed(3)} MPa`} outside.${height() ? ' The jet swells and the thrust grows. A real stand does this in a chamber that is pumped down. The picture around it stays the same.' : ''}`); }; kmText(); airText(); document.querySelector('label[for=x-air]')!.replaceChildren(...term('Outside pressure', 'The pressure of the air around the motor. High up it is lower, so the jet pushes harder and spreads wider. The chamber pressure hardly changes.'));
  $('x-air').addEventListener('change', () => { airText(); if (firing) clear(); else { chart(); tellStats(); } }); $('x-km').addEventListener('input', () => { airText(); if (firing) clear(); else chart(); });
  $('b-range').onclick = () => { if (noCard()) return; built(() => { go('range'); setShot('own'); cameAt = performance.now(); toStage(); }); };
  $<HTMLSelectElement>('quality').onchange = (e) => { setQuality((e.target as HTMLSelectElement).value, true); build(); acc = n = 0; };
  // the motor comes to the stand whole, with the name of its maker on it. Whoever wants to see into it presses Section, and finds it open the next time too
  const OPEN_KEY = 'refdb-motor-open'; setOpen((() => { try { return localStorage.getItem(OPEN_KEY) === '1'; } catch { return false; } })()); $('b-open').addEventListener('click', () => { try { localStorage.setItem(OPEN_KEY, opened ? '1' : '0'); } catch { /* private window */ } });
  press('b-calm', (v) => { calm = sound.calm = v; }, calm); sound.calm = calm;
  // the volumes are kept for the next visit
  const setVolumes = (v: Volumes) => { sound.volumes = v; $('volumes').hidden = !v.on; try { localStorage.setItem(VOLUME_KEY, JSON.stringify(v)); } catch { /* private window */ } };
  press('b-sound', (on) => setVolumes({ ...sound.volumes, on }), sound.volumes.on); $('volumes').hidden = !sound.volumes.on;
  for (const [id, k] of [['vol-all', 'all'], ['vol-range', 'range'], ['vol-place', 'place'], ['vol-tools', 'tools']] as const) { const e = $<HTMLInputElement>(id); e.value = String(sound.volumes[k]); showVal(id, (v) => `${v}%`); e.addEventListener('input', () => setVolumes({ ...sound.volumes, [k]: +e.value })); }
  document.addEventListener('input', (e) => { const q = e.target; if (q instanceof HTMLInputElement && q.type === 'range') feel(q.id, +q.value, +q.min, +q.max, +q.step || 1); });
  // Ctrl + Enter (⌘ on a Mac) presses the blue key of the bench (keyToPress of lib/game/path.ts). A number that is being typed is taken first, as if the field had been left.
  addEventListener('keydown', (e) => { const at = e.target as HTMLElement; if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.repeat || mode === 'range' || at.closest('dialog,#guide,#settings')) return; e.preventDefault(); if (at.matches('input, select')) at.blur();
    setTimeout(() => { const keys = [...document.querySelectorAll<HTMLButtonElement>('aside.left.studio button')].filter((b) => b.getClientRects().length), b = keyToPress(keys.map((key) => ({ key, blue: key.classList.contains('main'), off: key.disabled || key.getAttribute('aria-disabled') === 'true', check: key.id === 'b-check' }))); if (b) { b.focus({ preventScroll: true }); b.click(); } }); });
  addEventListener('keydown', (e) => { const at = e.target as HTMLElement; if (e.ctrlKey || e.metaKey || e.altKey || at.closest('input:not([type=radio], [type=checkbox], [type=range]),select,dialog,#guide')) return; const tab = ({ 1: 'studio', 2: 'make', 3: 'range' } as const)[e.key as '1' | '2' | '3']; if (tab) go(tab); if (at.closest('input,button,a,summary')) return; if (e.key === ' ' && mode === 'range' && !rack.on) { e.preventDefault(); if (!e.repeat) fireOrHurry(); } });

  const finishText = () => {
    const f = firing!; if (shot === 'own' && !panel.sandbox) watched_.add(panel.order.code); chart(); tellCall(); $<HTMLButtonElement>('b-replay').disabled = false; $('b-skip').hidden = !!f.burst || !heat || unit?.end === 'burned'; label($('b-replay'), f.burnTime > LONG && !f.burst ? 'Replay' : 'Replay in slow motion'); tellStats();
    if (shot === 'own') return ownText(f); if (shot === 'guest') return guestText(f);
    const T = temp(), m = taken!.report, w = plan!.report, sum = `${m.peak.v.toFixed(1)} MPa and ${amount(m.impulse.v)} kN·s in ${m.action.v.toFixed(1)} s`;
    if (f.burst) { const why = shot === 'weld' ? `the strength of the wall left under a 0.65\u00a0mm weld flaw. The seam was not X-rayed or proof tested.` : `more than the ${WEAK[f.weakest]} can take. ${shot === 'cracked' ? 'The cracks added burning surface, and a warm charge burns faster still.' : ''}`; verdict('Motor lost', `At ${f.burst.t.toFixed(2)} s the pressure reached ${f.burst.p.toFixed(1)} MPa, ${why}`, shot === 'weld' ? pageLink('make/ndt', 'NDT') : pageLink('make/grain-flaws', 'Grain flaws')); }
    else if (shot === 'sound') verdict('Firing complete', `Peak ${sum}.${T === 20 ? ' The curve followed the prediction.' : ` At 20 °C the peak is ${at20.peak.toFixed(1)} MPa in ${at20.action.toFixed(1)} s: a ${T < 20 ? 'cold charge burns slower' : 'warm charge burns faster'}.`}`, pageLink('verify/static-firing', 'Static firing'));
    else if (shot === 'cracked') verdict('It held, but only on margin', `Cracks in the charge added burning surface: the peak was ${m.peak.v.toFixed(1)} MPa, not the ${w.peak.v.toFixed(1)} MPa expected at ${deg(T)}. The spare strength that the contract asks for saved the case.`, pageLink('make/grain-flaws', 'Grain flaws'));
    else verdict('It held, by luck', `Peak ${sum}. The wall left under the 0.65 mm weld flaw takes ${f.burstPressure.toFixed(1)} MPa, and ${T < 20 ? 'the cold charge stayed' : 'this firing stayed'} just below it.`, pageLink('make/ndt', 'NDT'));
  };
  const table = (head: string[], rows: string[][]) => h('table', {}, h('tr', {}, ...head.map((c) => h('th', {}, c))), ...rows.map((r) => h('tr', {}, ...r.map((c, i) => h('td', { className: i ? 'n' : '' }, c)))));
  /** A remark when the motor was fired outside the usual range of its O-ring. The firing itself does not depend on it. */
  const cold = () => { const s = sealOf(D), T = val('x-temp'); return sealOutside(D, T) ? ` At ${T} °C the ${s.name.split(' ')[0]} O-ring was outside its usual range. That is not simulated, but a real one could have leaked.`.replace('-', '−') : ''; };
  const PAGES: Record<string, string> = { 'motor/case-sizing': 'Case sizing', 'motor/composite-cases': 'Composite cases', 'motor/closures': 'Closures', 'make/grain-flaws': 'Grain flaws', 'make/ndt': 'NDT' };
  /** The batch would lose money: said once more over “Deliver the batch”, the last place where the motor can still be changed. */
  const lossHere = (): Node[] => { const l = lot(), t = batchOf(), p = panel.sandbox || panel.misses ? null : planOf(l.design, l.basis.bb, t); return p ? lossLine(l.design, l.order, p, t, undefined, firm().more(l.order)) : []; };
  const ownText = (f: Firing) => {
    const was = f.burst ? `${went(f)} at ${when(f)}, at ${f.burst.p.toFixed(1)} MPa.` : `${gone() ? 'As if the case had held' : 'Measured'}: a peak of ${taken!.report.peak.v.toFixed(1)} MPa and ${amount(taken!.report.impulse.v)} kN·s in ${taken!.report.action.v.toFixed(1)} s.`;
    const T = f.burst ? 0 : (heat?.bond.peak ?? 0), limit = caseLimit(D, terms()), hot = T > limit ? ` The case ${heat!.bond.at === 'ends' ? 'at the ends' : 'behind the charge'} reached ${T.toFixed(0)}\u00a0°C. Its limit is ${limit}\u00a0°C.` : '', through = gone() ? sayLost(burn!)! : null, told = !f.burst && burn ? sayLost(burn) : null, held = told ? told.title : hot ? 'It held, but the case got too hot' : 'Firing complete', heatSays = through ? ` ${through.say} The pressure and the thrust on the plots run on as if the case had held, and in 3D only a glow marks the place.` : told ? ` ${told.say}` : hot;
    const more = f.burst ? reason() : null, page = more && pageLink(more.page, PAGES[more.page] ?? 'Read more');
    if (panel.sandbox) return verdict(f.burst ? 'Motor lost' : held, `${was}${heatSays}${more ? ` ${sayWhy(more)}` : heat ? ` The throat wore to ${f.frames[f.frames.length - 1].throat.toFixed(2)}\u00a0mm, and ${heat.char.toFixed(1)} of ${D.insulation}\u00a0mm of insulation charred.` : ''}${cold()}`, h('div', { className: 'row' }, ...(more ? [page!] : []), h('button', { type: 'button', textContent: 'Test report', onclick: () => report.open('test') }), h('button', { type: 'button', textContent: 'Full results', onclick: () => report.open('results') }), h('button', { type: 'button', textContent: 'Losses', onclick: () => report.open('losses') }), ...(community.on && !f.burst ? [h('button', { type: 'button', id: 'b-post2', title: 'Share this design with other players', onclick: () => community.share() }, 'Share')] : []), ...(more ? [redesign('Change the design', more.part)] : [])));
    // a motor of the order: the first one with the call, or another one of the batch that is watched again
    const u = unit!, end = u.end, i = u.i + 1, l = lot(), c = panel.call, ended = rack.holds(l), open_ = ended && rack.sealed(u.i), story = u.result!.lost && !open_ ? explainLoss(D, u.unit, u.result!, l.basis) : null, thin = story && ['thin', 'dome', 'closure'].includes(story.cause), name = end === 'burst' ? 'Case burst' : end === 'good' ? held : ENDS[end][0];
    // a motor that is far from its drawing is looked into: that is not the fault of the call, and no scatter. Which cause it was is not told before the batch
    const out = f.burst ? null : taken!.far, far = out ? [h('p', {}, h('b', {}, 'This motor is not like its drawing. '), `${sayFar(out, u.tempC)} ${sayKinds(out)} ${ended ? 'The batch report says what it was.' : 'A test engineer would look into this motor first. The batch report will say what it was.'}`)] : [];
    const asDrawn = c?.drawn && c.was.peak === taken!.report.peak.v ? ' It counts against the motor as you drew it, because this one had a fault from the shop.' : '';
    const oddsNow = () => { const p = panel.misses === 0 ? knownPlan(D, batchOf()) : undefined; return p ? lostOf(D, p) : null; }; /* as the strip has them */
    const on = h('button', { type: 'button', className: ended || afterFirst({ held: end === 'good' || end === 'short', pass: !(panel.checked && !panel.review().pass), back: oddsNow()?.back }) === 'deliver' ? 'main' : '', textContent: ended ? 'Back to the batch' : l.order.qty === 1 ? 'Deliver the motor' : `Deliver the batch of ${l.order.qty.toLocaleString('en-GB')}`, onclick: () => deliver() }), back = redesign('Change the design', more && !open_ ? more.part : 'motor'); if (story && !ended) rack.knows(l, u.i); back.className = on.className ? '' : 'main';
    verdict(watched === null ? name : `Motor ${i}: ${name.toLowerCase()}`, `${watched === null ? '' : `Fired at ${degrees(u.tempC)}. `}${was}${end === 'good' ? heatSays : end === 'short' ? ` ${shortStory(l, u)[0]}${heatSays}` : end === 'burned' ? heatSays || ' The case was lost to the heat.' : ''}${cold()}`, ...far, ...(watched === null && c ? [h('p', {}, 'Your call is worth ', h('b', {}, `${c.points.toFixed(0)} of 100 points`), `. It was locked at the first firing of this contract.${asDrawn}`)] : []),
      ...(open_ ? [h('p', {}, h('b', {}, 'Its cause is still open. '), 'The evidence lies in the report of the batch. Name the cause there, or let the report tell it.')] : []), ...(!ended && end === 'good' ? lossHere() : []),
      ...(story ? [...storyNodes({ ...story, what: story.what.filter((w) => !w.startsWith('It burst')) }, site, true), ...(thin ? [h('p', {}, sayWhy(more!, true, l.order.burstFactor))] : [])] : []), h('div', { className: 'row' }, on, back));
  };
  /** Nothing of the batch left the shop, so nothing can be fired. */
  const noneToFire = () => { const o = lot(); verdict('No motor to fire', 'None of the cases that were made for this batch passed, so the shop has nothing to deliver.', ...o.made.reports.map((r) => h('p', {}, r)), redesign('Change the design', 'case')); };
  // ---- the batch: every motor is fired, and then the customer decides ----
  /** The motors that customers have taken, for Compare. */
  const readTaken = () => { try { return readDelivered(localStorage.getItem(DELIVERED_KEY)); } catch { return []; } }, keepTaken = (m: Delivered) => { try { localStorage.setItem(DELIVERED_KEY, JSON.stringify(putDelivered(readTaken(), m))); } catch { /* private window */ } };
  const deliver = () => {
    sound.still(); if (rack.holds(lot())) { if (counting()) clear(); /* or it would go on without its siren when the player comes back */ return rack.show(); } const r = panel.review(), o = panel.order, who = CUSTOMERS[o.customer as CustomerKey].name; clear();
    if (!r.pass) { // a gate: nothing is made, and nothing is scored
      cue('fail');
      const miss = panel.missed(); return verdict('Not ready to deliver', `${who} takes only a motor that meets every requirement. This one misses ${miss.length === 1 ? 'one' : miss.length} of the ${r.checks.length} that a check covers, so the batch is not made and there is no score yet.`, missedList(miss), h('div', { className: 'row' }, h('button', { type: 'button', className: 'main', textContent: miss.length === 1 ? 'Go to the missed line' : 'Go to the first missed line', onclick: () => toLine(miss[0].key) }), h('button', { type: 'button', textContent: 'Back to the design', onclick: () => go('studio') })));
    }
    const bid = panel.bid(), points = panel.call?.points ?? 0, batch = lot(), own = D, back = bb, side = { ...bid, d: own, r, plan: planOf(own, back, batchOf()), basis: batch.basis }; pending = ''; // the design as it was delivered: the player can change it while the motors are still being fired
    const forThis = batchOf(); paysNow(own, back, forThis); // what would bring this motor points, for the advice of the report: worked out while the batch is fired
    rack.run(batch, (all) => {
      const lost = all.filter((v) => !v.ok).length, ways = paysAtOnce(own, back, forThis), score = tally(o, { pass: true, bid, call: points, paid: (key) => paidSays(key, ways), ended: { lost, qty: all.length, first: all.filter((v) => !v.ok && inFirstLot(v.i, all.length)).length } }, own), before = board.career().done.find((d) => d.code === o.code && holds(d))?.total ?? null, when = Date.now(), money = moneyOf(o, batch.made.bill, lost, score, when, firm().more(o)), done = resultOf(o, score, when, board.dailyDate(o.code), money), past = board.career(), career = board.keep(done ?? sentOf(o, money)); if (done) keepTaken({ code: o.code, title: o.title, total: done.total, d: own, made: { qty: o.qty, cost: bid.cost, days: bid.days }, v: GENERATOR }); if (done) panel.history.drop(o.code); /* the batch is taken: its row of checks has done its work */ greet.shut(); tellFirm();
      if (done) range.people.cheer(); // a medal: they hear of it too
      for (const k of deedsOf(o, score)) found.tally(k);
      if (rack.on) { fan = all.flatMap((v) => (v.result ? [v.result.firing] : [])); chart(); } /* or another motor has come to the stand meanwhile */
      const one = all[firstOf(batch)]; if (one?.result && !one.result.firing.burst) reading = { code: o.code, d: own, q: standOf(own, one.result.firing, back, { seed: 1000 * o.seed + one.i + 1 }).report }; tellCall(); const risk = side.plan.risk, shows = lotRows(lotReport(all, o, maxExpected(own, fire(own, { tempC: o.tHot, holds: true }, back)).p), risk.lost + risk.short); return { score, money, ...(done && netOf(money) < 0 && lossAhead(aheadOf(o, side.plan, firm().more(o))) ? { loss: profitLine(own, o, side.plan, batchOf(), (to) => lead(to), firm().more(o)) } : {}) /* a loss by bad luck alone has no cause in the motor */, shows, best: before, share: done ? shareText(done, score, firm().name, side.basis.floor?.key.split(',').length) : null, quip: done ? '' : quip('contract'), league: done ? board.league(o.code, own, side.basis.floor ? () => { const s = scoreOf(o, own, null); return s.state === 'accepted' ? s.lines : null; } : score.lines) : null, duel: duel.inReport(o, own, !!done), decided: decidedOf(score, decisionOf(o.code, side, all)), machines: missionOf(o.code) ? (withMachines(batch, o.qty, lost, shop().owned)?.says ?? '') : '' + (sameShop(o.code) ? (withMachines(batch, o.qty, lost, shop().owned, 'Level 4')?.says ?? '') : side.basis.floor ? (savedBy(batch, o.qty, lost, shop().owned)?.says ?? '') : '') /* level 4 is made in the standard shop like the campaign, and says the same of it; a batch that the player's machines made says what they saved */, mission: lessonOf(o.code, side, all, site, { won: career.done.some((q) => q.code === o.code), see: () => chief_.open(o.code), compare: () => report.withChief(o.code) }),
        rank: done ? rankAhead(past, career) : '', moments: [...momentsOf(past, career, done, money, { deals: shop().all.deals.length, cheapest: Math.min(...MACHINES.map((m) => m.price)), other: firm().beside() }), ...(done && career.done.length > past.done.length && copyDue(career.done.length) ? [{ key: 'copy', mark: 'company' as const, head: 'Keep a copy of your company', text: `${career.done.length} contracts delivered, all kept in this browser only. Settings saves the company as one file.` }] : [])], next: (causes) => afterBatch({ o, took: !!done, causes, called: !!panel.call && Object.values(panel.call.call).some(Boolean), career, day: dayOf(), lessons: doneLessons() }) };
    });
  };
  $('b-batch').onclick = (e) => { if (e.timeStamp - Math.max(firedAt, litAt) > 800) { deliver(); cameAt = performance.now(); } }; // the two buttons come in each other's place, under the second press of a double one
  const toCurve = (date: string, said = '') => { if (mode !== 'studio') go('studio'); setTimeout(() => panel.sketcher.open(date, said)); };
  /** A result that a friend sent: the address has the day of its curve. It opens the drawing board, and leaves the address. */
  const byLink = () => { const its = curveIn(location.hash, dayOf()), date = its ?? (location.hash.startsWith('#curve=') ? dayOf() : null); if (!date) return false; try { history.replaceState(null, '', location.pathname + location.search); } catch { /* the address stays */ } for (const w of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) w.close(); toCurve(date, its ? '' : 'The link names no day that has a curve, so this is the curve of today.'); return true; };
  addEventListener('hashchange', () => { if (!byLink()) duel.link(); });
  // what players share with each other (community.ts): its page is in the company window, and Share stands beside Save. Without a service there is neither
  const community = makeCommunity({ service: SERVICE, company: () => ({ name: firm().name, mark: firm().company?.mark ?? readMark(null) }), found: (then) => firm().edit(then), mark: (m, size) => logo(m, size), bench: () => ({ d: panel.design, codes: !panel.sandbox ? [panel.order.code] : panel.lesson ? [] : panel.jobs().filter((j) => sameMotor(j.d, panel.design)).map((j) => j.code), after: panel.after }), table: () => member().token, show: () => board.open('community'),
    title: (code) => orders.known.get(code)?.title ?? board.career().done.find((q) => q.code === code)?.title ?? '',
    open: (d, c, code) => { for (const w of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) w.close(); const put = (to = '') => { panel.toSandbox(d, to ? `This is a copy of ${c.name}, shared for contract ${to}. “Send to contract ${to}” puts it there.` : `This is a copy of ${c.name}.`, undefined, c); if (mode !== 'studio' || making) go('studio'); select(null); }, q = code && panel.order.code !== code ? readCode(code) : null; if (!q) return put(code && panel.order.code === code ? code : ''); orders.ask(q.level, q.seed, (o) => { panel.take(o); put(o.code); }, true, true); } }); // a copy of an answer to a contract brings that contract to the bench with it
  // the weekly fly-off (flyoff.ts): its card is on the board, and its cut scene has a picture of its own. Its sound is made of the voices of the range (`film` in sound.ts): the jet is that of the player's own motor, or of the one on
  // the bench, as many times as rockets burn. With less movement the chart stands in for the film, and only the knock for the podium is heard
  const flySound = (own: MotorDesign | null, less: boolean): ShowSound | undefined => {
    if (less) return { start() {}, frame() {}, pop() {}, stop() {}, sting: (place) => sound.film.sting(place) };
    const d = own ?? panel.design, b = burnBackOf(d), f = fire(d, { tempC: 20 }, b), top = f.frames.reduce((x, y) => (y.F > x.F ? y : x)), most = noiseOf(d, jetOf(d, Math.max(0.3, top.p), top.throat)); let going = false, rockets = 1, lifted = false;
    return {
      count() { sound.at(true); sound.film.count(); }, start(n) { rockets = n; lifted = false; going = true; sound.at(true); },
      frame(t, _pace, dist, now) { if (!going) return; if (!lifted) { lifted = true; if (t < 0.6) sound.film.lift(rockets); } /* only at lift-off: a film that is taken up later has no ignitions */ sound.film.frame({ dB: loudness(most, dist, 60), hz: most.peakHz * pitchTo(60), core: most.core, dist, wet: val('w-wet'), ...now }); },
      pop(pan) { if (going) sound.film.fail(pan); }, drop(pan) { if (going) sound.film.drop(pan); }, stop() { if (!going) return; going = false; sound.film.stop(); sound.at(mode === 'range'); }, sting: (place) => sound.film.sting(place),
    };
  };
  /** The cut scene of the fly-off is filmed at the range itself: it gets the scene, the camera and the picture for as long as it runs, and the loop of the page draws nothing of its own meanwhile. Afterwards everything is as it was. */
  const flyStage = (): RangeStage | null => { try {
    const tab = making ? 'make' : mode, was_ = { fov: cam.fov, near: cam.near, far: cam.far }; go('range'); frame(0.02, true); /* one picture as always: the light and the exposure of this hour are set */ const r = theRange(), fog = r.scene.fog as THREE.FogExp2, dens = fog.density; document.body.dataset.fly = 'yes'; r.people.many = 0; /* nobody stands on the apron when rockets lift off from it: the crew is back with the next picture of the range itself */
    return { scene: r.scene, cam, guests: r.guests, box: stage, low: q === 'low' || phone(), run: (f) => { flyFrame = f; }, step: (dt) => { r.step(dt, -1e9, null, 1, reduce || calm, null, dt); }, haze: (k) => { fog.density = dens * k; },
      draw: () => { renderer.shadowMap.needsUpdate = true; if (shade) shade.draw(renderer, cam, true); r.draw(cam, canvas.height); compose(); },
      leave: () => { flyFrame = null; delete document.body.dataset.fly; fog.density = dens; Object.assign(cam, was_); cam.updateProjectionMatrix(); r.setDesign(shotDesign()); go(tab); wake(20); } };
  } catch (e) { console.error(e); return null; } };
  const flyoff = makeFlyoff({ stage: flyStage, service: SERVICE, company: () => ({ name: firm().name, mark: firm().company?.mark ?? readMark(null) }), found: (then) => firm().edit(then), logo: (m, size) => logo(m, size), bench: () => panel.design, table: () => member().token, low: () => q === 'low' || phone(), calm: () => reduce || calm, sound: flySound, board: () => board.open('contracts', 'fly') /* at the row of the fly-off, open to its card */, again: () => panel.again(), inSandbox: () => (panel.sandbox && !panel.lesson ? panel.design : null), show: () => { for (const w of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) w.close(); if (mode !== 'studio' || making) go('studio'); },
    open: (d, say) => { for (const w of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) w.close(); panel.toSandbox(d, say); if (mode !== 'studio' || making) go('studio'); select(null); } });
  const orders = makeOrders(), board = makeBoard({ site, orders, now: () => panel.order, take: (o) => panel.take(o), has: (code) => panel.has(code), codes: () => panel.codes(), bench: () => ({ own: D.name ?? '', room: roomOn(D) }), motor: benchMotor, watch: invite, copy: copyGuest, curve: (date) => toCurve(date), duel: () => duel.row(), community: (into) => community.page(into), flyoff: { card: () => flyoff.card(), career: () => flyoff.career() } }); $('b-board').onclick = () => board.open();
  watchOnline(SERVICE, () => { num('st-online', online ? `${online.toLocaleString('en-GB')} online` : ''); const e = document.getElementById('lg-online'); if (e) e.textContent = sayOthers(); }, () => member().token); // in the bar along the foot, and in words above the weekly table
  /** Go where the next step leads: to the design, a lesson, the campaign, or the board with today's order. */
  const follow = (s: Step) => { if (s.go === 'improve') { go('studio'); $('order-t').focus({ preventScroll: true }); } else if (s.go === 'lesson') { go('studio'); panel.learn(s.key!); } else board.open(s.go === 'campaign' ? 'campaign' : 'contracts', s.go === 'daily' ? s.key : ''); };
  /** The duels by link (duel.ts). To see the other motor in 3D the player's own one has to be on the bench: if another one is there, it goes to the sandbox, where Undo brings back what was there. */
  const duel = makeDuel({ orders, career: board.career, now: () => panel.order, codes: () => panel.codes(), take: (o, head, text) => panel.take(o, head, text), watch: invite, copy: (g) => { chief_.close(); copyGuest(g); }, free: () => guide.first(),
    motor: (code) => { const m = readTaken().find((q) => q.code === code); return m ? { d: m.d, total: m.total, now: m.v === GENERATOR } : null; },
    beside: (other, you) => { toBench(); if (!sameMotor(D, you)) panel.toSandbox({ ...you }, 'This is your motor of the duel.'); chief_.stand(other); } });
  const greet = makeSince($('since'), { table: board.back, career: board.career, code: () => panel.order.code, follow, moved: () => { refit(); wake(4); } });
  const rack = makeRack($('batch'), { site, read: (l, s) => { if (!s.result || s.result.firing.burst) return null; const q = standOf(l.design, s.result.firing, burnBackOf(l.design), { seed: 1000 * l.order.seed + s.i + 1 }).report; return { q, first: panel.call?.was.peak === q.peak.v, earlier: !!panel.call && panel.call.was.peak !== q.peak.v && s.i === firstOf(l) }; }, calm: () => reduce || calm, watch: (i) => { watched = i; launch(); $('b-batch').focus({ preventScroll: true }); }, design: (advice, to) => { if (to) { panel.advise(advice); return lead(to); } go('studio'); panel.advise(advice, true); $('order-t').focus({ preventScroll: true }); }, next: (s) => (s ? follow(s) : board.open()), table: () => board.open('week'), sheet: () => sheet.open(), shown: (v) => { if (!v) { wake(20); refit(); } tellCall(); tellBar(); }, left: () => $('b-batch').focus({ preventScroll: true }) });
  // ---- the exhaust: flow, smoke and noise, from the motor on the stand ----
  const flow = makeFlow(), exhaust = makeFlowPanel($('exhaust'), flow, site, (of, low, top, ends) => { const u = range.cutU; u.uOf.value = CODE[of]; u.uLow.value = low; u.uTop.value = top; if (ends.join() !== cfdEnds.join() || vr.value !== `cfd-${of}`) { cfdEnds = ends; if (cfd) { menus(); legend(); } } }, inside.root, inside.waves), TO = new THREE.Vector3(); let exhaustOf: MotorDesign | null = null, exhaustFor: Firing | null = null, shownAt = -1;
  $('b-cut').onclick = () => { const on = !cfd; setCfd(on ? exhaust.quantity : null); setView('normal'); };
  // the pointer reads the flow in the 3D view, on the upright plane through the axis
  const aim = new THREE.Raycaster(), wall0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), spot = new THREE.Vector3(), at2 = new THREE.Vector2(); let hover: [number, number] | null = null; const meter = makeSpot(stage, renderer);
  canvas.addEventListener('pointermove', (e) => { hover = [e.offsetX, e.offsetY]; }); canvas.addEventListener('pointerdown', (e) => { hover = [e.offsetX, e.offsetY]; }); canvas.addEventListener('pointerleave', () => { hover = null; });
  const NO_FLOW = 'At every pressure of this burn the flow would leave the nozzle wall, so there is nothing to solve. Make the exit smaller or the pressure higher.';
  const readFlow = (p: number, showing: boolean) => {
    let s = ''; if (hover && showing) { at2.set((hover[0] / canvas.clientWidth) * 2 - 1, 1 - (hover[1] / canvas.clientHeight) * 2); aim.setFromCamera(at2, cam); if (aim.ray.intersectPlane(wall0, spot)) { const d = shotDesign(), re = d.exitD / 2000, x = (spot.x - range.exit.x) / re, r = (spot.y - range.exit.y) / re; s = exhaust.readAt(x, r); if (!s && x < exhaust.nozzleFrom && x > -(d.grainLength + 400 * (d.caseOd / 200)) / 1000 / re && Math.abs(r) < d.caseOd / d.exitD) s = `Chamber: ${p.toFixed(2)} MPa, ${Math.round(propOf(d).tFlame - 273)} °C`; } }
    pointed = s || (range.burst ? 'The motor has burst, so no flow is left. Fire it again to see the flow before that.' : !flow.state.n ? NO_FLOW : !exhaust.solved ? 'Solving the flow. The flame shows until it is ready.' : held ? `The burn is over. This is the flow at the highest pressure, ${sayTop(held)}.` : !firing ? 'The flow just after ignition. Fire the motor to see it change.' : CFD_NOTE); num('l-note', pointed);
  };
  /** The same for the pressure in the chamber and for the waves. */
  const readInside = (idle: boolean) => {
    let s = ''; if (hover) { at2.set((hover[0] / canvas.clientWidth) * 2 - 1, 1 - (hover[1] / canvas.clientHeight) * 2); aim.setFromCamera(at2, cam); if (aim.ray.intersectPlane(wall0, spot)) { const d = shotDesign(), y = spot.y - range.exit.y, r = Math.abs(y) * 1000, { path, exitX } = nozzlePath(d), x = (spot.x - range.exit.x) * 1000 + exitX, port = isLoose(d) ? grainOd(d) / 2 : range.bore(y > 0) * 1000, L = d.grainLength / 2, web = held ? held.y : mode === 'range' && firing && t > 0 ? (lastLive ?? firing.frames[0]).y : 0, wall = Math.abs(x) <= L ? (piecesOf(d, web).some(([a, b]) => x >= a && x <= b) ? port : liningOd(d) / 2) : x > path[0][0] ? wallAt(path, x) : liningOd(d) / 2; if (r <= wall && (!isLoose(d) || Math.abs(x) > L || waysOf(d, web).some(([a, b, u, v]) => x >= a && x <= b && y * 1000 >= u && y * 1000 <= v))) s = inside.readAt(x, r, port); } }
    const m = inside.mode; pointed = s || (inside.see === 'wave' ? `${m.f < 1000 ? `${Math.round(m.f)} Hz` : `${(m.f / 1000).toFixed(1)} kHz`}, slowed down ${(+(m.f / beat()).toPrecision(1)).toLocaleString('en-GB')} times. Drawn at full size: the real size is not known.${held ? ` The burn is over: this is the moment of the highest pressure, ${sayTop(held)}.` : ''}` : held ? `The burn is over. This is the moment of the highest pressure, ${sayTop(held)}. Point at the gas to read it.` : idle ? 'Just after ignition. Point at the gas to read it, or fire the motor to see it change.' : inside.see === 'press' && inside.p < 0.05 ? 'The motor has burned out, so no gas is left in it.' : 'Point at the gas to read it. The colours always span the chamber.'); num('l-note', pointed); if (inside.see === 'press') { const e = seeEnds(); document.querySelectorAll('#legend .ends span').forEach((q, i) => { if (q.textContent !== e[i]) q.textContent = e[i]; }); }
  };
  let lastLive: Frame | null = null; // after a burst the panel keeps its last values
  // After the burn nothing leaves the nozzle. The CFD view, the pressure and the waves then hold the moment of the highest pressure, with the charge as it was, and the panels hold it too
  let held: Frame | null = null; const sayTop = (g: Frame) => (g.t < 0.05 ? 'just after ignition' : `at ${g.t.toFixed(1)} s`), tops = new WeakMap<Firing, Frame>(), topOf = (f: Firing) => { let g = tops.get(f); if (!g) tops.set(f, (g = f.frames.reduce((a, v) => (v.p > a.p ? v : a)))); return g; };
  const beat = () => (calm ? 0.25 : 0.7); // swings per second on the screen
  const wantFlow = (d: MotorDesign, f: Firing, early = false) => { const ig = f.frames.find((v) => v.t > 0.05) ?? f.frames[0]; flow.want(d, f.frames.reduce((m, v) => Math.max(m, v.p), 0), ig.p, early, airOf(f)); }; // the pressures at the nozzle
  /** Everything that leaves the nozzle at this instant. Returns what the camera hears, dB, and the pitch. */
  const breathe = () => {
    const d = shotDesign(), f = firing ?? expected(), out = airOf(f); if (d !== exhaustOf || f !== exhaustFor) { if (d !== exhaustOf) exhaust.design = d; exhaust.outside = out; exhaustOf = d; exhaustFor = f; exhaust.quiet(); inside.bring(d, f, bbOf()); wantFlow(d, f); shownAt = -1; }
    const live = !!firing && t >= 0 && t < firing.burnTime && !range.burst, top = firing && !firing.burst && !range.burst && t >= firing.burnTime ? topOf(firing) : null, g = live ? frameAt(firing!, t) : top ?? (f.frames.find((v) => v.t > 0.05) ?? f.frames[0]), jet = jetOf(d, g.p, g.throat, out, g.cEff), sm = smokeOf(d, jetOf(d, Math.max(0.3, g.p), g.throat), val('w-wet'), (heatOfFiring(d, f)?.char ?? 0), f.burnTime), noise = noiseOf(d, jet);
    held = top && (cfd || inside.see !== 'gas') ? top : null; range.hold(held); TO.copy(cam.position).sub(range.exit); const dist = Math.max(0.3, TO.length()), angle = (Math.acos(Math.max(-1, Math.min(1, TO.x / dist))) * 180) / Math.PI;
    if (Math.abs(clock - shownAt) > 0.12 || shownAt < 0) { shownAt = clock; exhaust.show(g.p, live && range.power > 0.05, jet, sm, noise, { dist, angle }, !!firing && t > 0 && !live, top ? `The burn is over. The picture holds the flow at the highest pressure, ${sayTop(top)}.` : ''); if (live) lastLive = g; const after = !live && t > 0 ? firing : null, last = after?.burst ? after.frames[after.frames.length - 1] : top ?? (after && lastLive); range.profile(inside.show(last || g, live, live ? '' : after?.burst ? `Just before the burst at ${when(after)}` : top ? `The burn is over. This is the highest pressure, ${sayTop(top)}` : last ? 'The motor has burned out' : `Just after ignition${firing ? '' : `, as predicted at ${deg(f.tempC)}`}`, !!last && !after?.burst && !top), PROFILE); range.gasU.uLow.value = inside.low; range.gasU.uTop.value = inside.top; range.gasU.uSide.value = inside.mode.alpha ? (inside.mode.m % 2 ? -1 : 1) : 0; }
    range.gasU.uPhase.value = Math.cos(2 * Math.PI * beat() * clock); if (cfd) readFlow(g.p, !firing || live || !!held); else if (inside.see !== 'gas') readInside(!firing);
    range.setExhaust(flow.at(g.p), range.power > 0 ? sm : null, g.p, out, val('w-wet')); range.cutU.uGain.value = 1 / Math.max(0.3, expo); range.gasU.uGain.value = range.cutU.uGain.value; return { dist, dB: loudness(noise, dist, angle), hz: noise.peakHz * pitchTo(angle), pan: panOf(range.exit), wet: val('w-wet'), modes: deep() ? inside.modes : [] }; // the notes of the chamber are heard where they are shown: in Expert
  };
  /** Another order: its temperature, and a call of its own. */
  let orderIs = ''; const newOrder = () => { const o = panel.order; firm().agree(o); /* what its customer pays is settled on the day it is taken */ addressNow(); temps.contract = tempOf(o, 0); watched = null; if (o.code === orderIs) return; orderIs = o.code; $('call').dataset.state = ''; rack.clear(); if (whose() === 'contract') setTemp(temps.contract); };

  // ---- the loop ----
  let dev = 0, acc = 0, n = 0, fps = 0, was = performance.now(), told = false, flyFrame: ((dt: number) => void) | null = null; // flyFrame: the cut scene of the fly-off has the picture
  const A = new THREE.Vector3(), B = new THREE.Vector3(), off = new THREE.Vector3();
  let drawn = 0, since = 0;
  /** One step of everything, and the picture of it. With `draw` null the picture is left as it is when nothing in it has changed. Returns true if it was drawn. */
  const frame = (dt: number, draw: boolean | null = true): boolean => {
    tellPerson(); clock += dt; ctl.update(); eye.keep(); stepLost(dt); eggs.frame(dt); if (mode === 'studio') pairUp(); keepSeat(); eye.step(dt); let busy = playing || eye.moving;
    if (mode === 'range' && !firing) range.field.rest(temp());
    if (mode === 'range') { range.people.many = folkMany(); range.people.quiet = reduce && calm; }
    if (making && hallView.raise()) { busy = true; since = 0; }
    if (mode === 'studio') roomIs();
    if (hallView.on) { hallView.follow(); hallView.tick(dt); if (hallView.hall!.step(dt)) busy = true; if (peopled !== hallView.hall) { peopled = hallView.hall; if (!manual) { peopled!.folk.luck = Math.floor(1e6 * Math.random()); peopled!.folk.dealer = acts; } peopled!.folk.eye = cam; } hallView.hall!.folk.many = shopMany(); hallView.hall!.folk.quiet = reduce && calm; hallView.hall!.people(dt, !!hallView.playing); if (Math.abs(1 - expo) > 2e-3) { expo += (1 - expo) * 0.2; busy = true; } } else if (mode === 'studio') {
      if (aimed) { toRay(aimed); (strain.on ? strain : stress).point(ray); aimed = null; }
      if (playing) { const e = ref.burnTime; let v = webT < e ? webT + dt : tOf(uOf(webT, e) + dt * 0.055, e); if (v >= e + COOL) { v = e + COOL; playing = false; label($('b-play'), 'Play', 'play'); } setBurn(v); }
      if (studio.step(dt)) busy = true; if (Math.abs(1.05 - expo) > 2e-3) { expo += (1.05 - expo) * 0.2; busy = true; }
    } else {
      if (skip && firing) { speedTo = t < firing.burnTime + COOL ? 1 + 14 * Math.min(1, (t - firing.burnTime) / 12) : 0; }
      const hot = firing && t > -20 && !ended() ? 'yes' : ''; if ((document.body.dataset.hot ?? '') !== hot) document.body.dataset.hot = hot; if (hotWas !== hot) { hotWas = hot; blueBatch(); } const canRush = rushable(); if ($('b-hurry').hidden === canRush) { $('b-hurry').hidden = !canRush; if (!canRush && rush) setRush(false); } if (rush && !skip) speedTo = paceAt(firing!, t, gone() ? [gone()!.t] : []);
      speed += (speedTo - speed) * (1 - Math.exp(-dt * 6)); const h = dt * speed, fast = !skip && speed > 1.05; t += h; if (firing) autoScale(!!heat && !firing.burst && t > firing.burnTime + 1);
      const heard = breathe(), dist = heard.dist, before = range.scene.children.length, hit = range.step(h, t, firing, Fref(), calm, heat, fast ? dt : h);
      if (hit) { shake = calm ? 0 : 1; speed = speedTo = 0.12; fall.take(range.scene.children.slice(before)); told = false; if (!again_) lose('Motor lost', `${went(firing!)} at ${when(firing!)}, at ${firing!.burst!.p.toFixed(1)} MPa`, firing!.burst!.t < 0.05 ? 'ignition' : 'burst', 3.4); }
      if (hit && !again_ && shot === 'own') found.tally('lost');
      if (firing?.burst && t > firing.burst.t + 0.42) speedTo = 1;
      const m = firing && taken && t >= 0 && !range.burst && t < lastOf(taken.record) ? meterAt(taken.record, t) : null, g0 = firing?.frames[0]; readout(m ? Math.max(0, m.p) : firing ? airOf(firing) : air(), m && t < firing!.burnTime ? 1000 * Math.max(0, m.F) : 0, m && g0 ? (Math.max(0, m.p) * g0.hoop) / (g0.pHead || 1) : 0); // what the gauges read; the pressure is absolute, so it never falls to nothing
      if (counted !== counting()) { if (counted && firing) litAt = performance.now(); tellCall(); }
      num('count', firing && t < 0 && t > -LEAD - 1 ? `T − ${Math.min(LEAD, Math.ceil(-t))}` : firing && (t < firing.burnTime || (skip && t < 1e6)) ? `T + ${t.toFixed(skip ? 0 : 1)} s${!skip && speed > 1.5 ? ` × ${Math.round(speed)}` : ''}` : '');
      sound.frame({ ...heard, t: firing ? t : -1e9, speed: Math.min(1, speed), inside: opened || seat === 'range.close', hit, gone: range.burst }); fall.step(h);
      const last = firing ? Math.max(firing.burnTime, taken ? lastOf(taken.record) : 0) : Infinity, over = last + (firing?.burst ? 1.6 : 0.8); if (firing && t > over && !told) { told = true; finishText(); if (shot === 'own') for (const k of sightsOf({ again: again_, hour: range.hour, rain: rainy })) found.tally(k); } if (t < 0) told = false;
      { const show = onShow({ firing: !!firing, t, end: last, skip }) ? 'yes' : ''; if ((document.body.dataset.show ?? '') !== show) document.body.dataset.show = show; } // the picture has the window (lib/game/theatre.ts): the stage gets another size, and the observer below builds the picture anew
      keepLive(); if (draw !== false) range.draw(cam, canvas.height); if (Math.abs(t - drawn) > (skip ? 0.4 : 0.03)) { drawn = t; chart.tick(firing ? t : -1); }
      shake *= Math.exp(-dt * 2.2); const k = calm ? 0 : (0.007 * range.power * Math.min(1, 5 / dist) + 0.075 * shake); off.set(Math.sin(clock * 71) + Math.sin(clock * 113), Math.sin(clock * 83) + Math.sin(clock * 127), Math.sin(clock * 97)).multiplyScalar(k * 0.5); cam.position.add(off);
      // the eye adapts: the picture darkens a little when the plume lights up
      const lens = seatLook(range.hour, lensSeat, calm), want = exposureAt(range.hour, lensSeat, range.power, range.flash, calm), jump = manual && lensSeat !== lensWas; lensWas = lensSeat; expo = jump ? want : expo + (want - expo) * (1 - Math.exp(-dt * 7)); // in a still for a test the camera of a new seat is set at once
      { const e = jump ? 1 : 1 - Math.exp(-dt * 5), b = lens.bloom; lensNow.hold += (lens.hold - lensNow.hold) * e; lensNow.strength += (b.strength / range.lens.bloom.strength - lensNow.strength) * e; lensNow.radius += (b.radius / range.lens.bloom.radius - lensNow.radius) * e; lensNow.threshold += (b.threshold / SEEN[range.hour].bloom.threshold - lensNow.threshold) * e; range.flameHold = lensNow.hold; }
      cooling = firing && !firing.burst && !range.burst && t > firing.burnTime ? 0.5 * Math.exp(-(t - firing.burnTime) / 9) : 0; if (cooling < 0.02) cooling = 0; const rises = cooling > range.power; // after the burn the hot nozzle makes the air over it shimmer for half a minute: the same haze as that of the jet, now straight up
      A.copy(range.exit).project(cam); B.copy(range.exit).add(rises ? off.clone().set(0.2 * range.size, 0.9 * range.size, 0) : off.clone().set(range.reach, 0, 0)).project(cam); finish.uniforms.uA.value.set(A.x / 2 + 0.5, A.y / 2 + 0.5); finish.uniforms.uB.value.set(B.x / 2 + 0.5, B.y / 2 + 0.5);
    }
    finish.uniforms.uHaze.value = mode === 'range' && !calm && A.z < 1 && B.z < 1 ? Math.max(range.power, cooling) : 0; finish.uniforms.uT.value = (mode === 'range' ? t + 60 : clock) % 100; finish.uniforms.uExp.value = expo; /* no dark corners and no haze of light over false colours: they are to be read against a legend */ if (mode === 'studio') { const plain = layer === 'none' || layer === 'wear'; finish.uniforms.uVig.value = plain ? 0.75 : 0; if (bloom) bloom.enabled = plain; } if (mode === 'range') { const l = range.lens; const plain = !cfd && !inMetal.on && inside.see === 'gas'; finish.uniforms.uVig.value = plain ? l.vignette : 0; if (bloom) { bloom.strength = l.bloom.strength * lensNow.strength; bloom.radius = Math.min(1, l.bloom.radius * lensNow.radius); bloom.threshold = l.bloom.threshold * lensNow.threshold; bloom.enabled = plain; } }
    if (hallView.on) { finish.uniforms.uVig.value = 0.42; if (bloom) Object.assign(bloom, { strength: 0.16, radius: 0.7, threshold: 1.9, enabled: true }); } else if (mode === 'studio' && bloom) Object.assign(bloom, { strength: GLOW.strength, radius: GLOW.radius, threshold: GLOW.threshold });
    since += dt; draw ??= mode === 'range' || busy || asked > 0 || turning > 0 || (view !== 'normal' && dev < 1) || since > 1;
    if (view !== 'normal' && draw) {
      dev = Math.min(1, dev + dt / 3); const F = mode === 'studio' ? studio : range; F.field.u.uDev.value = dev * dev * (3 - 2 * dev); applyView(F.scene, view, F.field, { ground: mode === 'studio' ? 20 : 13, sky: mode === 'studio' ? 20 : -5, lamp: 70, read: asRead ? camE : 0 });
      const s = sensor!.uniforms, [lo, hi] = span(); if (s.uSpan.value.x !== lo || s.uSpan.value.y !== hi) { s.uSpan.value.set(lo, hi); legend(); } s.uLog.value = wide && !cool() ? 1 : 0; s.uT.value = clock % 10;
    }
    if (draw) { since = 0; if (studio.takeFresh() || stale || busy || asked > 0 || mode === 'range') renderer.shadowMap.needsUpdate = true; stale = false; if (hallView.on) hallView.hall!.draw(renderer, cam); if (shade) { if (mode === 'range') { const L = overall(shotDesign()).length / 1000; shade.round(range.exit.x - 0.45 * L, range.exit.y - 0.3, 0, Math.max(1.6, 0.6 * L + 0.5)); } shade.draw(renderer, cam, view === 'normal'); } compose(); meter.show(view === 'ir' ? hover : null, composer.renderTarget2, stage.clientWidth, stage.clientHeight); drawTags(); tellBar(); if (mode === 'studio' && !hallView.on) { cube.turn(cam); drawDims(); drawNames(); chief_.label(studio.beside, studio.body.x0, D.caseOd / 2000, (x, y) => onScreen(x, y, 0)); drawRoute(); stress.mark(cam, stage.clientWidth, stage.clientHeight); strain.mark(cam, stage.clientWidth, stage.clientHeight); } if (mode === 'range') inMetal.mark(cam, stage.clientWidth, stage.clientHeight); } if (mode === 'range') cam.position.sub(off); // a turn of the camera alone keeps the shadows
    if (asked) asked--; if (turning) turning--; return !!draw;
  };
  let stuck = 0, stuckAt = 0; const tick = () => { try { pulse(); stuck = 0; } catch (e) { was = performance.now(); if (!stuck++) { stuckAt = was; console.error(e); } if (stuck > 3 && was - stuckAt > 1500) { stuckAt = Infinity; mishap('stuck', e); } } }; // one fault must not end the loop, as it would inside three.js: most pass with the next picture. If they do not, the player is told
  const pulse = () => {
    if (flyFrame) { const now = performance.now(), dt = Math.min(0.1, (now - was) / 1000); was = now; drew = false; if (!document.hidden) flyFrame(dt); return; }
    if (rack.on || guide.film.on) { tellBar(); was = performance.now(); drew = false; pace?.rest(); return; } // the batch covers the picture
    const now = performance.now(), ms = now - was, dt = Math.min(0.1, ms / 1000), run = drew; was = now; drew = false; if (document.hidden) { pace?.rest(); return; }
    drew = frame(dt, null); num('fps-now', drew ? '' : ', resting now');
    // only pictures that follow each other tell how fast this computer draws them
    if (drew && run) { acc += dt; n++; if (acc >= 1) { fps = n / acc; acc = n = 0; num('fps', `${fps.toFixed(0)} fps`); tellBar(); } if (pace) { const held = pace.heldAt, to = pace.frame(ms); if (to) { q = to; noteLow(q === pace.first ? null : q); build(); } else if (q === 'low' && pace.done && !pace.heldAt && !rough) { rough = true; lagged = pace.last; noteLow(q); build(); } if (to || pace.heldAt !== held) tellQuality(); } } else pace?.rest(2, true);
    if (!done && !soon && mode === 'studio' && !gl.isContextLost() && now - touched > (rising ? 700 : 2500)) { soon = true; rest_((d) => { soon = false; do { if (performance.now() - touched < 400 || document.hidden) return; if (!ready) raiseMore(); else done = (compiled ??= compiling()).next().done!; pace?.rest(10, true); } while (!done && d && d.timeRemaining() > 10); was = performance.now(); }); }
  };
  // The graphics card can take the picture away: when its driver has hung, when a laptop wakes, or when a phone needs the memory. The browser gives it back, mostly within a second, but empty. three.js loads what it knows again. What was worked out on the card itself is made here
  let losses = 0, waits = 0; const sorry = h('div', { id: 'gone', role: 'status', hidden: true }); stage.append(sorry);
  canvas.addEventListener('webglcontextlost', () => {
    losses++; clearTimeout(waits); sorry.hidden = false; sorry.replaceChildren(h('p', {}, 'The graphics card has stopped the picture. It should be back in a moment. Your design is kept.'));
    waits = window.setTimeout(() => sorry.append(h('button', { type: 'button', textContent: 'Load the page again', onclick: () => location.reload() })), 5000);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(waits); sorry.hidden = true; for (const s of Object.values(shades)) s.setOn(false); studio.scene.environment = studioEnvironment(renderer); hallView.hall?.relight(renderer);
    if (ready) { range.forget(); range.smoke.bake(renderer, weak ? 96 : 256); world(); } else { setLive(null); menus(); rising = yard = null; } compiled = null;
    if (losses > 1 && pace && q !== 'low') { const steps = Object.keys(QUALITY) as Q[]; q = steps[steps.indexOf(q) - 1]; pace = makePace(q, 60, pace.first as Q); tellQuality(); } // twice in one visit: this quality is too much for it
    build(); was = performance.now(); wake(20);
  });
  let drew = false, soon = false; const rest_ = (f: (d?: IdleDeadline) => void) => ('requestIdleCallback' in window ? requestIdleCallback(f) : setTimeout(f, 30)); // Safari has no idle time to ask for
  let sized = ''; new ResizeObserver(() => { const s = `${stage.clientWidth} ${stage.clientHeight} ${devicePixelRatio}`; if (s === sized || !stage.clientWidth || !stage.clientHeight) return; const first = !sized; sized = s; if (!first) { build(); showSizes(); chart(); } }).observe(stage);
  makeReading(); // the card and the tree in the left pane
  const resized = () => { named.fresh(); lines_.fresh(); showSizes(); panel.resized(); making_.update(); chart(); legend(); refit(); wake(20); }; startSize(resized); void document.fonts?.ready.then(resized); // what is drawn by code follows the size, and the letters when they have come
  $('b-copy').onclick = async () => { const text = `Rocket Engineer Simulator: ${fps.toFixed(0)} fps, ${mode}, ${q}, ${canvas.width}×${canvas.height} px, ${gpu}, ${navigator.userAgent}, pictures taken away ${losses}, shaders that failed ${(renderer.info.programs ?? []).filter((v) => gl.isProgram((v as unknown as { program: WebGLProgram }).program) && !gl.getProgramParameter((v as unknown as { program: WebGLProgram }).program, gl.LINK_STATUS)).map((v) => v.name || '?').join(' ') || 'none'}${(window as unknown as { mishap: { noted: string[] } }).mishap.noted.map((s) => `\n${s}`).join('')}`; try { await navigator.clipboard.writeText(text); num('b-copy', 'Copied'); } catch { num('b-copy', text); } setTimeout(() => num('b-copy', 'Copy speed report'), 4000); };
  setQuality(kept_);
  // ---- the design changes: redraw what depends on it. During a drag the 3D follows a moment later ----
  let later = 0; const timeOf = (y: number, cell = -1) => { const f = ref.frames, of = (g: Frame) => (cell < 0 ? g.y : (g.webs?.[cell] ?? g.y)); let a = 0, b = f.length - 1; if (y >= of(f[b])) return f[b].t; while (b - a > 1) { const m = (a + b) >> 1; if (of(f[m]) <= y) a = m; else b = m; } const u = of(f[a]); return f[a].t + ((y - u) / (of(f[b]) - u || 1)) * (f[b].t - f[a].t); }; // cell: in one length of a charge that changes along the way
  /** Everything that the 3D picture shows of the design D, and how long that took. `load`: its parts are made again too. */
  let slow = 0, turned = false; const remodel = (load = true) => {
    const t0 = performance.now(); if (load) { bench = heatFor(D, ref); studio.load(worn()); } if (!stress.load({ d: D, hot: hotPeak, hotC: terms().tHot })) setLayer('none'); strain.load(tests()); studio.setMap(timeOf, ref.burnTime, bb.map ?? null, ref); if (layer === 'flow') studio.setFlow(true); setBurn(Math.min(webT, ref.burnTime + COOL)); if (load) slow = performance.now() - t0; turned = !!own; wake();
  };
  /** The motor of the player is back in every variable, and nothing is drawn yet. */
  const untry = () => { clearTimeout(soonModel); if (own) ({ D, bb, ref, burstAt, known } = own); own = tried = null; }; let soonModel = 0;
  /** The picker tries a motor, or ends that (null). The charts, the numbers and the tree follow at once; the model does too if it is quick on this machine, and else when the pointer has rested. On a phone the picker covers it. */
  const trial = (t: Tried | null) => {
    if (!t && !own) return; const again_ = !!t && D === t.d; if (!t) untry(); else { clearTimeout(soonModel); own ??= { D, bb, ref, burstAt, known }; tried = t; if (!again_) { D = t.d; bb = t.facts.bb; ref = { ...t.facts.f }; known = null; strength(); } }
    summary(!t); chart(); listParts(); $('trying').hidden = !t; num('trying', t ? `Trying: ${t.name}` : ''); if (again_ && turned) return; if (phone() || (!t && !turned)) return; if (slow < 40) remodel(); else soonModel = window.setTimeout(remodel, 150);
  };
  const redraw = (settled = true, same = false) => { // same: no part and no firing has changed
    clearTimeout(later); later = 0; const was = view; if (was !== 'normal') applyView(studio.scene, 'normal', studio.field, { ground: 20, lamp: 20 });
    if (same) studio.restyle(worn()); remodel(!same); chief_.changed();
    select(item); summary(settled); probesOf = null; setProbes(D); weldText(); chart(); legend(); if (firing && shot === 'own') { firing = null; taken = plan = burn = null; } if (settled) wantFlow(D, ref, true); pace?.rest(); refit();
  };
  const bare = ({ name: _n, paint: _p, make: _m, ...d }: MotorDesign) => JSON.stringify(d), sends = (d: MotorDesign) => surfaceOf(d, 'case').fresh.camera;
  let blue: ReturnType<typeof makePath>['blue'] = () => null; const panel = makePanel({ fly: (d, checked, sound) => flyoff.bench(d, checked, sound),
    blue: () => blue(), beside: (c) => report.withCheck(c.n), delivered: () => { const s = onBench(board.career(), panel.order.code, dayOf()); return s && { say: s.say, button: s.step.button, go: () => follow(s.step) }; },
    site, timeOf, end: () => ref.burnTime, select: (p) => { if (item !== p) pick(p); }, seen: seenNow, lessons: (to) => learn.open(to ? 'files' : 'lessons'), file: (key) => files.open(key), board: () => board.open(), tab: (v) => { if (v !== making || mode !== 'studio') go(v ? 'make' : 'studio'); }, bench: () => { if (mode !== 'studio' || making) go('studio'); } /* from Make too: a contract begins on Design */, called: () => { if (mode === 'range') tellCall(); },
    mode: (v) => { last = base = null; /* another motor on the bench: no changes against the one before */ $('own-sandbox').hidden = !v; if (!v) newOrder(); addressNow(); num('own-name', v ? 'Your sandbox motor' : 'Your contract motor'); if (shot === 'own') setTemp(temps[v ? 'sandbox' : 'contract']); making_.update(true); },
    trial, done: () => board.career().done.length, lead: (to) => lead(to), facts: () => { const p = parts()[item]; panel.show(item, p.name, p.rows, p.page); making_.update(); }, batch: () => batchOf(), say, start: (t) => start_.open(t),
    look: (quiet) => toRows(quiet), tell: (k, done) => (done ? tips.done(k) : tips.tell(k)),
    change: (d, dragging) => {
      const was = turned; if (own) { untry(); $('trying').hidden = true; turned = false; } // was: the model still shows the motor that was tried
      // another name, or another colour of paint, leaves the motor, the firing and every number as they are (paint on bare metal does not: the case stays cooler). So does another way to make it, if its joint efficiency (a number of its own in the design) and the surface that it leaves on the case are the same
      if (d !== D && !was && !dragging && !later && !firing && bare(d) === bare(D) && sends(d) === sends(D)) { D = d; known = null; studio.restyle(worn()); summary(true); making_.update(); listParts(); probesOf = null; setProbes(D); wake(); return; }
      const other = d !== D, same = other && !coarse && !was && !later && bare({ ...d, jointEff: 1 }) === bare({ ...D, jointEff: 1 }), fresh = other || (coarse && !dragging); D = d; if (fresh) { known = hottest.d = null; solve(dragging); panel.burned(bb); chart(); } if (dragging) { if (!later) later = window.setTimeout(() => redraw(false), 160); } else redraw(true, same); making_.update(); wake();
    },
  });
  // the Make tab. In a lesson the batch is that of the contract
  const benchFloor = () => (!panel.sandbox ? ownFloor() : panel.lesson ? undefined : shop().floorFor('sandbox')), batchOf = () => (panel.asked ? termsFor(panel.asked.q, panel.qty, benchFloor()) /* a draft of the helper is planned for what it was asked for */ : termsOf(panel.sandbox && !failureAt(panel.lesson) ? (panel.lesson ? lessonAt(panel.lesson)?.qty ?? QTY.start : panel.qty) : null, terms(), benchFloor())), making_ = makeMaking({ site, now: () => ({ d: D, bb, t: batchOf(), own: panel.sandbox && !panel.lesson, ...(!panel.sandbox && panel.misses === 0 ? { charge: ref.propMass } : {}) }), set: panel.remake, setQty: (n) => { panel.setQty(n); told_ = true; /* the summary is out of date */ }, moved: () => refit(), lead: (to) => lead(to) });
  // saved designs, the motors to start from, and the search
  const shelf = makeShelf((d) => { if (panel.sandbox || d !== panel.design) return null; const c = panel.checkedAs; return { code: panel.order.code, title: panel.order.title, ...(c ? { check: c } : {}) }; }); shelf.changed(() => { room = shelf.kept; tellBar(); }); const start_ = makeStart({ shelf, terms: () => termsOf(panel.qty, undefined, shop().floorFor('sandbox')), now: () => panel.design, order: () => panel.order, sandbox: () => panel.sandbox, site, load: (d, head, asked) => { panel.toSandbox(d, head, asked); if (mode !== 'studio' || making) go('studio'); select(null); }, use: (d, head) => { if (mode !== 'studio' || making) go('studio'); select(null); panel.toOrder(d, head); } });
  if (community.on) { const b = h('button', { type: 'button', id: 'b-post', title: 'Share this design with other players. It goes on the page Community of the company window', onclick: () => community.share() }, shareIcon(), 'Share'); $('b-shelf').after(b); }
  $('b-start').onclick = () => start_.open(); $('b-save').onclick = () => { const name = shelf.add(panel.design, massOf(panel.design, 0).parts); if (name) panel.keepCredit(); tell(name ? (shelf.kept ? `Saved as ${name}. It is on the shelf “Your designs”, beside Save.` : `${name} is kept until you close this page: the browser has no room for it.`) : 'The shelf of your designs is full. Delete one there, or save over one.'); };
  $('b-shelf').onclick = () => start_.open('saved');
  // Ctrl + S saves the motor on the bench, as the key Save does. The browser's own "save this page" is of no use here, so it never opens.
  addEventListener('keydown', (e) => { if (e.key.toLowerCase() !== 's' || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return; e.preventDefault(); if (e.repeat || mode !== 'studio' || document.querySelector('dialog[open], #guide:not([hidden])')) return; const at = e.target as HTMLElement; if (at.matches?.('input, select')) at.blur(); /* a size that is being typed counts first */ setTimeout(() => $('b-save').click()); });
  // the design studies (study.ts). They ask the same day of the shop, the same batch and the same lines as Make and the check
  const study = makeStudy({ now: () => ({ d: panel.design, sandbox: panel.sandbox, order: terms(), asked: panel.asked?.q ?? null, terms: batchOf(), mixes: panel.mixes.all, called: panel.sandbox || !!panel.call }), use: (d, said) => { if (mode !== 'studio' || making) go('studio'); panel.set(d); tell(`On the bench: ${said}. Undo brings the last one back.`); }, source: () => sourceOf(null), done: (said) => tell(`The design study is ready: ${said}. Study shows it.`) }); $('b-study').onclick = () => study.open();
  const print = makePrintBox(() => D); $('b-print').onclick = () => print.open();
  // the data sheet shows no more than the page does: in a contract the margins come with the check, and the cold and the hot firing with the call
  const sheet = makeSheet({ growth: () => growthOf(board.career()), now: () => ({ d: D, bb, order: terms(), sandbox: panel.sandbox, review: panel.sandbox ? review(D, bb, terms()) : panel.checked ? panel.review() : null, called: panel.sandbox || !!panel.call, shots: !panel.sandbox && rack.holds(lot()) ? rack.shots : null }) });
  /** To the choice, the size or the page that a piece of advice speaks of. */
  const lead = (to: Goal) => {
    if (to.call) return void (mode !== 'range' && go('range')); if (to.make) { if (mode !== 'studio' || !making) go('make'); if (to.make === 'plan' || to.make === 'dates') document.body.dataset.makeAll = 'yes'; /* in Simple they wait behind a key: a hint that leads there opens it */ if (to.make === 'plan') { const toBill = (n = 0) => { const t = document.getElementById('bill-t'); if (!t) return void (n < 60 && setTimeout(() => toBill(n + 1), 50)); /* the plan is still being worked out */ if (phone()) t.scrollIntoView({ block: 'start' }); else { let p = t.parentElement; while (p && !(p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement; if (p) p.scrollTop += t.getBoundingClientRect().top - p.getBoundingClientRect().top; } /* its own column scrolls: 'start' would move the whole page */ t.focus({ preventScroll: true }); showAt(document.getElementById('bill')); }; return toBill(); } /* the cost of one motor: the table whose rows lead to what sets each */ const page = to.make === 'dates', e = document.querySelector<HTMLDetailsElement>(page ? `#${to.make}` : `.choice[data-k=${to.make}]`); if (!e) return; if (page) (e.querySelector<SVGElement>('.gantt') ?? e).focus({ preventScroll: true }); else { e.open = true; e.querySelector('summary')?.focus({ preventScroll: true }); showAt(e); } e.scrollIntoView({ block: phone() ? 'start' : 'nearest' }); if (!page) making_.aim(to.make); /* the row that gains most, once it is known */ return; }
    if (mode !== 'studio' || making) go('studio'); if (to.part) pick(to.part); if (to.choice) panel.picker.open(to.choice); else if (to.size) panel.toSize(to.size);
  };
  const toPlace = makeFind({ now: () => ({ d: panel.design, order: panel.sandbox ? null : panel.order, mixes: panel.mixes.all }), go: (hit, picked) => { if (hit.helper) return start_.open('helper'); if (hit.study) return study.open(); if (hit.print) return print.open(); if (hit.sheet) return sheet.open(); if (hit.firm) return firm().edit(); if (hit.duel) return duel.open(); if (mode !== 'studio' || making) go('studio'); pick(hit.part); if (hit.draw) return (hit.draw === 'nozzle' ? panel.bender : panel.sketcher).open(); if (hit.choice) { if (picked && hit.v) panel.pickOption(hit.choice, hit.v); /* an option named in the find box is taken */ else panel.picker.open(hit.choice, hit.v); } else if (hit.size) panel.toSize(hit.size); else document.querySelector<HTMLElement>(`#tree [data-part=${hit.part}]`)?.focus(); } });
  // the full results: of the firing that has just ended, or else of the prediction
  const report = makeReport({
    site, delivered: () => allDelivered(readTaken(), board.career().done, panel.jobs()).map((q) => { const order = missionOf(q.code)?.order ?? orders.known.get(q.code); return order ? { ...q, order } : q; }), chiefs: () => chiefsOf(board.career().done), checks: () => panel.history.list().map((c) => ({ n: c.n, d: c.d, say: sayChecked(c) })), shelfOpen: () => start_.open('saved'), beside: (code) => chief_.open(code), load: (d, head) => { panel.toSandbox(d, head); if (mode !== 'studio') go('studio'); }, shelf, pinned: (p) => { pin = p; chart(); }, sheet: () => sheet.open(),
    now: () => { const own_ = mode === 'range' && shot === 'own' && ended() ? firing : null, mass = { ...studio.mass }, as_ = own_ ? plan! : standOf(D, ref, bb); return { d: D, f: own_ ?? ref, bb, tempC: own_ ? temp() : 20, cond: own_ ? cond : undefined, order: terms(), dry: Object.values(mass).reduce((a, b) => a + b, 0), mass, when: own_ ? `This firing, at ${firedSo()}` : 'Predicted at 20 °C', plan: as_, report: as_.report, taken: own_ ? taken : null, outside: own_ ? airOf(own_) : P_AMB, motor: unit && own_ ? `No. ${unit.i + 1} of the batch, as built` : own_ ? 'As built in the sandbox' : 'As drawn', save: saveTrace, src: sourceOf(own_), no: unit && own_ ? unit.i + 1 : 0, burn: own_ ? burn : null, sandbox: panel.sandbox, checked: panel.checked, called: panel.sandbox || !!panel.call, sealed: !!unit && !!own_ && (!rack.holds(lot()) || rack.sealed(unit.i)), made: { p: planOf(D, bb, batchOf()), t: batchOf() } }; },
  }), toLesson = (key: string, from = '') => { if (mode !== 'studio') go('studio'); panel.learn(key, from); }, files = makeFiles({ bench: (key) => toLesson(key) }), learn = makeLearn((key) => toLesson(key), files.open);
  // the three schools point to each other (schools.ts): a card of the campaign asks for its lesson, and a finished lesson for the campaign
  document.addEventListener(ASK_LESSON, (e) => { const from = (e.target as HTMLElement).closest?.<HTMLElement>('.deal[data-code]')?.dataset.code; /* the card in the campaign that the lesson was opened from: its contract follows the lesson */ for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) d.close(); toLesson((e as CustomEvent<string>).detail, from); }); document.addEventListener(ASK_CAMPAIGN, () => board.open('campaign'));
  // “kept in this browser only” leads to where a copy is made: Settings, Your company (companyfile.ts)
  document.addEventListener(ASK_COPY, () => { for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) d.close(); $('settings').setAttribute('open', ''); const e = document.getElementById('cf-save') ?? document.getElementById('companyfile'); e?.scrollIntoView({ block: 'center' }); e?.focus({ preventScroll: true }); showAt(e); });
  document.addEventListener(ASK_SAMPLE, (e) => { const v = (e as CustomEvent<string>).detail; if (v !== 'cracked' && v !== 'weld') return; for (const d of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) d.close(); if (mode !== 'range') go('range'); if (mode !== 'range') return; rack.hide(); rangeFold?.sample(); setShot(v); $('b-fire').focus({ preventScroll: true }); say(`The ${v === 'cracked' ? 'sample with the cracked charge' : 'sample with the missed weld flaw'} stands on the range. Nothing is at stake.`); });
  shop().on(() => { dressIt(); known = null; tellFirm(); panel.priced(); summary(true); making_.update(); if (mode === 'range') tellCall(); }); // a machine more or less, or the switch in the sandbox: another price, other days, the same motor
  $('b-report').onclick = () => report.open('results'); $('b-compare').onclick = () => report.open('compare'); $('b-learn').onclick = () => learn.open();
  { const a = $<HTMLAnchorElement>('b-problem'), fill = () => { a.href = problemUrl({ rules: GENERATOR, build: buildOf(import.meta.url), browser: navigator.userAgent, window: `${innerWidth} × ${innerHeight}`, contract: panel.sandbox ? 'sandbox' : panel.order.code }); }; for (const e of ['pointerdown', 'focus', 'click']) a.addEventListener(e, fill); } // filled in when it is asked for. Nothing goes out before the player sends the form on GitHub
  // the first visit: the tour, then the bench with its order and one blue key. The hints come later, one at a time, each at its place
  const toBench = () => { $('settings').removeAttribute('open'); panel.picker.leave(); if (mode !== 'studio' || making) go('studio'); };
  // while the tour is open, the motor does what the card speaks of. Afterwards the picture is as the player had it
  let toured: { apart: boolean; cut: boolean; web: number } | null = null, soonWhole = 0;
  const live = (k: 'apart' | 'burn' | null | undefined) => {
    clearTimeout(soonWhole); if (!k && !toured) return; toured ??= { apart: exploded, cut: studio.section, web: webT }; playing = false; label($('b-play'), 'Play', 'play');
    if (k && layer !== 'none') setLayer('none'); if (k && !studio.section) setSection(true); if ((k === 'apart') !== exploded) setExplode(k === 'apart'); if (k === 'apart') { setBurn(0); if (!reduce) soonWhole = window.setTimeout(() => setExplode(false), 5200); } if (k === 'burn') { setBurn(reduce ? 0.45 * ref.burnTime : 0); if (!reduce) $('b-play').click(); }
    if (!k) { const w = toured; toured = null; if (exploded !== w.apart) setExplode(w.apart); if (studio.section !== w.cut) setSection(w.cut); setBurn(w.web); } wake(20);
  };
  const sixPictures = () => howto.open('works'); // “How a motor works”, for who asks for it at the end of the film or at the first step of the strip. Nothing opens by itself after the tour
  const guide = makeGuide(toBench, () => panel.sandbox, () => { tips.begin(); setTimeout(() => path.show(), 700); }, live, () => board.career().done.length > 0, () => sixPictures()), at = (sel: string, block: ScrollLogicalPosition = 'nearest') => { const e = document.querySelector<HTMLElement>(sel); e?.scrollIntoView({ block: phone() ? 'center' : block }); e?.focus({ preventScroll: true }); showAt(e); };
  const ways: Record<Way, () => void> = {
    order: () => { toBench(); if (panel.sandbox) $('m-contract').click(); $('card').scrollIntoView({ block: 'start' }); $('order-t').focus({ preventScroll: true }); showAt($('card')); }, check: () => { toBench(); if (panel.sandbox) $('m-contract').click(); at('#b-check'); },
    part: () => { toBench(); pick('case'); toRows(); if (!phone()) $('props').querySelector<HTMLElement>('input, .open')?.focus({ preventScroll: true }); showAt($('props')); }, port: () => { toBench(); pick('charge'); toRows(true); panel.picker.open('port'); }, inside: () => { toBench(); at('#v-studio'); }, make: () => go('make'), range: () => go('range'),
    study: () => study.open('move'), numbers: () => report.open('results'), start: () => start_.open(), board: () => board.open(), learn: () => learn.open(), find: () => { toBench(); at('#find'); }, tour: () => guide.open(), film: () => guide.film.open(), path: () => { toBench(); path.open(); },
    works: () => toBench(), shop: () => board.open('workshop'), duel: () => duel.open(), cost: () => lead({ make: 'plan' }),
  }, howto = makeHowto((way) => ways[way](), { site, lesson: toLesson, place: toPlace, tab: (page) => board.open(page), now: () => ({ bench: !panel.sandbox ? 'contract' : panel.lesson ? 'lesson' : 'sandbox', found: panel.sandbox ? null : panel.found, done: !panel.sandbox && board.career().done.some((q) => q.code === panel.order.code) }) }); $('b-guide').onclick = () => howto.open(); howto.box.addEventListener('close', () => guide.began());
  // the strip that says what to do now. It reads how the game stands, and never presses anything
  /** The points of the order on the bench, if this very motor has been delivered for it. The books are read again only when the motor or the delivery is another one. */
  let gave: { d: MotorDesign; when: string; same: boolean } | null = null, took: MotorDesign | null = null, sentD: MotorDesign | null = null;
  const wonBy = () => { if (panel.sandbox) return null; const code = panel.order.code, q = board.career().done.find((r) => sameOrder(r, { code, v: GENERATOR })); if (!q) return null; if (took === D) return q.total; if (gave?.d !== D || gave.when !== q.when) { const m = readTaken().find((r) => r.code === code); gave = { d: D, when: q.when, same: !m || idOf(m.d) === idOf(D) }; } return gave.same ? q.total : null; };
  const path = makePath($('path'), { found: () => (panel.sandbox ? null : panel.found), code: () => panel.order.code, delivered: () => board.career().done.length, works: sixPictures, worked: () => !!howto.works, blue: panel.again, moved: () => { refit(); wake(4); }, say, go: (to) => { if (to === (mode === 'range' ? mode : making ? 'make' : 'studio')) return false; go(to); return true; }, now: () => {
    const o = panel.order, decision = panel.sandbox ? undefined : DECISIONS[missionOf(o.code)?.phase ?? 'none'], plan = !panel.sandbox && (making || panel.misses === 0) ? knownPlan(D, batchOf()) : undefined, taken_ = !!rack.on && rack.done && $('debrief').classList.contains('won'); if (taken_) took = D; if (!!rack.on && rack.done && !taken_) sentD = D; /* this very motor was sent back: until it is changed the strip does not lead it to the range again */ const on = mode === 'range' && !!firing, f = firing, over = on && (range.burst || t >= (f!.burst?.t ?? Math.max(f!.burnTime, taken ? lastOf(taken.record) : 0)));
    return { tab: mode === 'range' ? 'fire' : making ? 'make' : 'design', bench: !panel.sandbox ? 'contract' : panel.lesson ? 'lesson' : 'sandbox', goals: !!panel.lesson && $('b-check').classList.contains('main'), home: panel.home, who: CUSTOMERS[o.customer as CustomerKey].name, qty: o.qty, lines: $('card').querySelectorAll('.lines details').length, row: panel.row && { ...panel.row, told: !!document.getElementById(`d-${panel.row.key}`) }, list: !!document.body.dataset.pick, own: shot === 'own',
      call: panel.call ? 'locked' : boxes.map(([id]) => id).filter((id) => !readCall(document.querySelector<HTMLInputElement>(`#${id}`)?.value ?? '')), gone: !on ? 'no' : counting() ? 'count' : !over ? 'burning' : f!.burst || (unit && unit.end !== 'good' && unit.end !== 'short') || gone() ? 'lost' : 'held', batch: !rack.on ? null : !rack.done ? 'firing' : taken_ ? 'taken' : 'back', won: wonBy(), draft: panel.draft, lost: plan ? lostOf(D, plan) : null, bid: panel.worth, just: panel.just, ...(sentD === D && !panel.sandbox ? { sent: { at: sentAt(plan ? lostOf(D, plan) : null, D) } } : {}), ...(plan ? { price: { cost: plan.cost, pays: payOf(o), loss: lossAhead(aheadOf(o, plan, firm().more(o)))?.head } } : {}), ...(decision ? { decision: { what: decision.what, ...(decision.choice ? { choice: decision.choice, at: [`#c-${decision.choice}`] } : {}), ...(decision.make ? { make: true } : {}) } } : {}) };
  } }); tips.hush = () => path.on || howto.noted; blue = path.blue;
  // a toolbar with no room for all of its tools (a phone, a tablet, a small window) says that it goes on: an arrow in a fade at its cut edge, until the end is reached. And the find box, which stood at its far end, opens from a key in the header over the full width
  for (const bar of document.querySelectorAll<HTMLElement>('.tools')) { const more = h('button', { type: 'button', className: 'tools-more', textContent: '›', 'aria-label': 'More tools: scroll on', tabIndex: -1, onclick: () => bar.scrollBy({ left: 0.7 * bar.clientWidth, behavior: calmNow() ? 'auto' : 'smooth' }) }), at = () => bar.classList.toggle('at-end', bar.scrollLeft + bar.clientWidth >= bar.scrollWidth - 6); bar.append(more); bar.addEventListener('scroll', at, { passive: true }); addEventListener('resize', at); new MutationObserver(at).observe(document.body, { attributes: true, attributeFilter: ['data-mode', 'data-make', 'data-hall', 'data-hall-ready'] }); at(); setTimeout(at, 500); }
  { const box = $<HTMLInputElement>('find'), root = document.documentElement; $('b-find').onclick = () => { root.classList.add('finding'); box.focus(); box.select(); }; box.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== box) root.classList.remove('finding'); }, 150)); }
  const keys = makeKeys({ contracts: () => $('b-board').click(), learn: () => $('b-learn').click(), guide: () => $('b-guide').click(), history: () => { if (mode === 'studio') $('b-history').click(); } }); $('b-keys').onclick = () => { $('settings').removeAttribute('open'); keys.open(); };
  const back = makeBack({ picking: () => !!panel.picker.key, leavePicker: () => panel.picker.leave(), away: () => mode !== 'studio' || making, toDesign: () => go('studio'), endTour: () => guide.close(), stopFilm: () => hallView.stop(), tell: (s) => tell(s) });
  const companyFile = makeCompanyFile($('cf'), { tell: (s) => tell(s), shut: () => $('settings').removeAttribute('open') });
  document.addEventListener('pointerdown', (e) => { if (!$('settings').contains(e.target as Node)) $('settings').removeAttribute('open'); });
  $('settings').addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('settings').hasAttribute('open')) { $('settings').removeAttribute('open'); $('settings').querySelector('summary')!.focus(); } });
  $('settings').addEventListener('focusout', (e) => { if (e.relatedTarget && !$('settings').contains(e.relatedTarget as Node)) $('settings').removeAttribute('open'); });
  startWords(); startSlides(); startOverKeys(); whenLettered(() => { studio.touch(); yard?.touch(); wake(4); }); firm().on((c) => { tellFirm(); setMaker(c?.name ? c : null); signIt(); addressNow(); /* the range is not made only for this */ studio.restyle(worn()); wake(); });
  orders.keep(panel.order); newOrder(); stress.load({ d: D, hot: hotPeak, hotC: terms().tHot }); strain.load(tests()); bench = heatFor(D, ref); panel.burned(bb); panel.start(); world();
  addIcons(); for (const e of document.querySelectorAll<HTMLInputElement>('input[type=range]')) fill(e); go('studio'); studio.settle(); select(null); setBurn(0); if (swapped?.what === 'again') { /* the saved design first: it is the one on the bench until the new start */ const old = panel.sandbox || panel.draft ? '' : (shelf.add(panel.design, massOf(panel.design, 0).parts, 'Before the new start') ?? ''); panel.startAgain(old); } const uncover = () => { document.body.dataset.ready = 'yes'; };
  // The graphics card gets time to compile the first picture, and the page can be used meanwhile. Without that wait the first frame stops everything for about a second
  // what is new in the game, for a player who comes back: each line leads to its thing. Settings opens with the switch for the people in sight
  makeNews($('news'), { go: (to) => { if (to === 'files') print.open(); else if (to === 'guide') howto.open(); else if (to === 'lines') { if (mode !== 'studio' || making) go('studio'); panel.sandboxOff(); at('#card'); } else if (to === 'make') { if (mode !== 'studio' || !making) go('make'); } else if (to === 'wear') { if (mode !== 'studio' || making) go('studio'); const v = $<HTMLSelectElement>('v-studio'); v.value = 'wear'; v.dispatchEvent(new Event('change')); } else if (to === 'career') board.open('career'); else if (to === 'community') board.open('community'); else if (to === 'board') board.open('contracts'); else { $('settings').setAttribute('open', ''); at('#b-people'); } }, moved: () => { refit(); wake(4); } }).look();
  greet.look();
  flyoff.start(); // the weekly fly-off: a final that is owed is settled, and a notice offers its cut scene
  startAwards(); // the achievements: what the stores prove already is counted quietly, and from then on each new one is told
  if (!manual && !location.hash) guide.first(); // the film begins at once, and the workshop is prepared behind it
  if (manual) uncover(); else { renderer.setRenderTarget(composer.renderTarget1); const made = renderer.compileAsync(studio.scene, cam); renderer.setRenderTarget(null); let on = false; const go_ = () => { if (on) return; on = true; was = performance.now(); uncover(); renderer.setAnimationLoop(tick); if (!byLink() && !duel.link()) guide.first(); setTimeout(() => caseOf(D), 1500); }; made.then(go_, go_); setTimeout(go_, 5000); } // the first answer of the stress view is slow, because its code is not compiled yet
  // For screenshots: `#still` stops the clock, and this advances it
  Object.assign(window, { lookTest: { runs, eggs, flyoff, companyFile, back, /** For the checks: one step of the film of the fly-off by hand, s. */ fly: (dt: number) => flyFrame?.(dt), hall: hallView, get info() { return renderer.info; }, get stand() { return { taken, plan, burn }; }, get shade() { return shade; }, sound, cue, board, rack, orders, deliver, aimAt, wake, eye, show, pick, get seat() { return seat; }, get yard() { return ready; }, report, sheet, study, learn, flow, frame, go, look, viewOf, launch, guide, howto, tips, path, studio, range, setBurn, setLayer, setExplode, setView, toggleSensors, setShot, select, panel, world, stress, strain, inMetal, get quality() { return q; }, set quality(v: Q) { setQuality(v); build(); }, get t() { return t; }, cam } });
}

// The page shows an outline of the motor first, and then the work starts
const begin = () => {
  if (!getComputedStyle(document.documentElement).getPropertyValue('--app')) { document.body.dataset.ready = 'failed'; return mishap('load'); } // the sheet has not come. Without it the picture and its box make each other larger without end, until the browser closes the page
  try { start(); } catch (e) { const card = /WebGL/i.test(String(e)) || !document.createElement('canvas').getContext('webgl2'); document.body.dataset.ready = 'failed'; mishap(card ? 'card' : 'start', e); } };
if (document.hidden) begin(); else requestAnimationFrame(() => setTimeout(begin, 0));
