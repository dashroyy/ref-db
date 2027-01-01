import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { ends, progress, stageAt, nextStop, prevStop, stageStart, ease, seg, attrs } from '../src/lib/explainer.ts';
import { STATES, CYL, PCG, HBAKE, LBB, cylinder, pcg, hbake, lbb, lbDepth, lbHalf, LB_TAU_B, stageOf } from '../src/lib/explainers.ts';
import { BOLT, OR, GALV, bolt, oring, galv, boltForces, boltLoad, oringShape, oringLoad, polyArea, gamma, kappa, galvCurrent, galvCharge } from '../src/lib/explainers.ts';
import { MMC, INS, VIB, mmc, insul, vib, mmcAt, insulModel, insulAt, insulLimit, charDepth, transmissibility, vibAt } from '../src/lib/explainers.ts';
import { LOOSE, SHELL, REC, loose, shell, recov, looseAt, preloadLeft, knockdown, shellAt, recovery, recoveryTime, recAt, recSeal } from '../src/lib/explainers.ts';
import { PLUME, GOOD, LIFT, plume, goodman, lift, plumeAt, goodAt, goodmanAmp, liftAt } from '../src/lib/explainers.ts';
import { TAYLOR, MODES, COOL, taylor, modes, cool, taylorAt, ringStop, ringSpread, f1L, f1T, portPx, coolAt, coolStrain, ignStrain } from '../src/lib/explainers.ts';
import { PROOF, NET, WELD, proof, net, weld, critDepth, proofAt, proofCeil, proofFail, netRatio, netSize, weldPeak, weldRadius, weldCross, t85en } from '../src/lib/explainers.ts';
import { QUENCH, RAIN, LAG, quench, rain, lag, quenchModel, quenchCut, quenchYield, rainModel, rainDamage, lagSolve, lagEnds, lagBeta } from '../src/lib/explainers.ts';
import { EDGE, LEAK, HARDEN, edge, leak, harden, edgeRing, edgeDome, edgePeak, edgeStress, edgeGrowth, edgeDomeGrowth, edgeDomeIn } from '../src/lib/explainers.ts';
import { leakResult, leakP, leakGas, leakAllowDrop, hardenBar, hardenCct, hardenFrac } from '../src/lib/explainers.ts';
import { HEAD, SLIVER, SHIFT, SHIFT_NAMED, head, sliver, shift, headAt, headAxial, headGrowth, headCylGrowth } from '../src/lib/explainers.ts';
import { sliverAt, sliverCurve, shiftResult, shiftRoom, shiftDot } from '../src/lib/explainers.ts';
import { MKT, LAY, LAY_DOTS, GRID, mkt, lay, grid, mktModel, mktAgeing, layModel, gridStrain, gridRead, ggNum } from '../src/lib/explainers.ts';
import { R, kelvin } from '../src/lib/ageing.ts';
import { turnedRoughness } from '../src/lib/surface.ts';
import { ALLOW, OVER, GUARD, allow, overage, guard, allowModel, alC4, overModel, overAt, overParticles, guardCount, guardParts, gbRisk } from '../src/lib/explainers.ts';
import { sampleStats, toleranceFactor } from '../src/lib/allowables.ts';
import { HOTCOLD, FEL, PORT, hotcold, felicity, port, hotColdModel, hcBurn, hcPressure, felHits, felRatio, felLoad, portStage, portRing } from '../src/lib/explainers.ts';
import { TRUESS, STAND, FLAWS, truess, stand, flaws, trueModel, tsEng, tsTrue, standFiring, standFn, standK, standRing } from '../src/lib/explainers.ts';
import { flawsModel, flawsWeb, flawsVoids } from '../src/lib/explainers.ts';
import { rampOvershoot } from '../src/lib/firing.ts';
import { rainflow } from '../src/lib/duty.ts';
import { bondedOverlap } from '../src/lib/expansion.ts';
import { webOf } from '../src/lib/massprops.ts';
import { CLOSURE_HOLES } from '../src/lib/datums.ts';
import { TORQ, GIRTH, RAYS, torq, girth, rays, torqModel, torqF, tqPreload, girthModel, girthHub, raysContrast, raysLimit, raysFlaw } from '../src/lib/explainers.ts';
import { THREADS, torquePreload, boltStiffness, memberStiffness } from '../src/lib/bolts.ts';
import { SHARE, FLAP, SEAT, share, flap, seat, threadLoads, flapModel, seatWalls, seatGap, seatSqueeze, seatZero } from '../src/lib/explainers.ts';
import { INSERT, PTZ, PSHOCK, insert, ptz, pshock, insertModel, insertAt, insertZero, ptzNoP, ptzTop, ptzTouch, ptzPlot, pshockModel } from '../src/lib/explainers.ts';
import { halfSineResponse } from '../src/lib/handling.ts';
import { SLIP, POTBOX, HIP, slip, potbox, hip, slipModel, slipMS, slipJoin, potFree, potConfined, potTempAt, hipRatio, hipGasD, hipAt } from '../src/lib/explainers.ts';
import { tubeStiffness, axialGrowth, mismatchForce } from '../src/lib/loadpath.ts';
import { elastomer, pottingStress } from '../src/lib/elastomers.ts';
import { material } from '../src/lib/materials.ts';
import { SETTLE, ALMEN, FLIM, settle, almen, flimit, settleModel, settleKb, settleKm, settlePreload, settleTri } from '../src/lib/explainers.ts';
import { almenArc, almenCover, almenDentCount, almenStrip, flimModel, flimC2, flimT } from '../src/lib/explainers.ts';
import { CROOK, SCC, HOTFIT, crook, scc, hotfit, crookStress, crookLoadAt, crookMS, crookStressMS, crookBow, crookEuler, crookRod } from '../src/lib/explainers.ts';
import { sccFit, sccHoopRatio, sccCrack, hotfitRun, hotfitAt, hotfitGap } from '../src/lib/explainers.ts';
import { FLANGE, POE, ROLL, prying, impact, rolled, flangeModel, flangeRun, flangeB } from '../src/lib/explainers.ts';
import { hitTau, hitPeak, hitContact, hitPc, hitBand, hitStart, rollSV, rollSG, rollClosure, rollProfile, rollDie } from '../src/lib/explainers.ts';
import { CURL, WETF, FRET, curl, wetface, fretting, curlBuild, curlFree, curlScale, wetAt, wetMean, wetPly, wetTg } from '../src/lib/explainers.ts';
import { fretHertz, fretStick, fretDelta, fretLoop, fretShear, fretWidth } from '../src/lib/explainers.ts';
import { PINS, pins, pinK, pinYield, pinEnd, pinGaps, pinLoads, pinFirstYield, pinPeak } from '../src/lib/explainers.ts';
import { ANOD, anod, anodDebit, anodFaces } from '../src/lib/explainers.ts';
import { CREV, crev, crevO2, crevPH, crevInit } from '../src/lib/explainers.ts';
import { VENT, vent, ventFactor, ventGap, ventPlot, GRIND, grind, grindT, grindAbove, grindLoss, grindStress, LOBE, lobe, lobeK, lobeW, lobeForm, lobeRange, lobeTwo, lobeThree } from '../src/lib/explainers.ts';
import { IPULSE, ipulse, iplCoef, iplRoots, iplTimes, iplAmp, iplReach, iplSummary, SLOCK, slock, slkShear, slkStudies } from '../src/lib/explainers.ts';
import { DISH, dish, dshArm, dshCap, dshTurn, dshMove, dshGroove } from '../src/lib/explainers.ts';
import { RDOWN, ringdown, rdnBack, rdnFront, rdnTrip, rdnRatio, rdnDb, rdnEcho, WPATH, wetpath, wpD, wpBubble, wpLeak, wpProofFlow, wpDryTime, wpClear, wpSlot, wpSlotBubble } from '../src/lib/explainers.ts';
import { CHILL, chill, chlC, chlKb, chlKm, chlK, chlF, chlCross, chlSpring, chlSpacer } from '../src/lib/explainers.ts';
import { SWEAT, sweat, swModel, swRun, swAt, swCross, swDew, swTau, swBareTime, swVap } from '../src/lib/explainers.ts';
import { CURE, cure, cureX, cureYp, cureYt, cureAt, cureNm } from '../src/lib/explainers.ts';
import { MELT, melt, mltA, mltY, mltSw, mltRatio, mltXs, mltXc } from '../src/lib/explainers.ts';
import { BLIS, blister, blK, blGas, blDp, blCrit, blDpc, blX, blY, blDome, blShape, blShapeMean, blKeepP, blFit, blPsat, blWet, blKept, blClosedGap } from '../src/lib/explainers.ts';
import { WEDGE, wedge, wgG, wgStop } from '../src/lib/explainers.ts';
import { caseHeating as blCaseHeating, atmosphere as blAtmosphere } from '../src/lib/aeroheating.ts';
import { DEFAULTS as blDefaults } from '../src/lib/materials.ts';
import { CHAT, chatter, chLim, chT, chRuns, chRatio, chOut, chArc, chWallDeg, chZero, chCornerRatio, chFrame } from '../src/lib/explainers.ts';
import { beam } from '../src/lib/handcalc.ts';
import { contraction as cryoContraction, balancingSpacer as cryoSpacer, preloadShift as cryoShift } from '../src/lib/cryogenic.ts';
import { THREADS as boltThreads, boltStiffness as boltKb, memberStiffness as boltKm } from '../src/lib/bolts.ts';
import { MATERIALS as matList } from '../src/lib/materials.ts';
import { viscousDiameter as lkDiameter, toSI as lkToSI, gas as lkGasKey, P_ATM as lkAtm } from '../src/lib/leak.ts';
import { cantileverQ4 } from '../src/lib/fea.ts';
import { column, section, secantLoadAt } from '../src/lib/handcalc.ts';
import { isoFit } from '../src/lib/fits.ts';
import { metricThread } from '../src/lib/bolts.ts';
import { grms, sdofResponse, trans2 } from '../src/lib/vibration.ts';
import { TSTEP, tstep, stpHist, stpLowest, stpLowOf, stpExact, stpErr, stpGuide, stpIts, stpStop, stpGrid, stpX, stpY, stpDip2, stpDeg, stpSec, stpAlpha, stpFieldMin } from '../src/lib/explainers.ts';
import { solve as thermalSolve } from '../src/lib/thermal.ts';
import { HELIUM, helium, hlGeom, hlSteady, hlRise, hlCum, hlHood, hlRes, hlLag, hlLagMin, hlVentAbove, hlRate, hlPpm, hlSturmF, hlTimeTo, hlM } from '../src/lib/explainers.ts';
import { accumulation as hlAccumulation } from '../src/lib/leak.ts';
import { FREEZE, freeze, fzrX, fzrBelow, fzrHum, fzrExtra } from '../src/lib/explainers.ts';
import { FILMSCAN, filmscan, fscCv, fscC, fscUm, fscSeems, fscLoss, fscAge, fscWhen, fscProfile, fscX, fscX3, fscXt, fscY3, fscY4 } from '../src/lib/explainers.ts';
import { SLOTP, slotport, sptAsrm, sptGrow, sptMPa, sptY } from '../src/lib/explainers.ts';
import { UPTAKE, uptake, ruArea, ruFall, ruRead, ruUnc, ruDepth, ruFkm, ruAllow, ruTaken, ruMove } from '../src/lib/explainers.ts';
import { R as lkR } from '../src/lib/leak.ts';
import { ONEBURN } from '../src/lib/ex/oneburn.ts';
import { CARTFIRE } from '../src/lib/ex/cartfire.ts';
import { CHARGESPRING } from '../src/lib/ex/chargespring.ts';
import { SKIRT } from '../src/lib/ex/skirt.ts';
import { GEODESIC } from '../src/lib/ex/geodesic.ts';
import { LOOP } from '../src/lib/ex/loop.ts';
import { BEACH } from '../src/lib/ex/beach.ts';
import { RANK } from '../src/lib/ex/rank.ts';
import { THERMWAVE } from '../src/lib/ex/thermwave.ts';
import { DASHPOT } from '../src/lib/ex/dashpot.ts';
import { DDOF } from '../src/lib/ex/datumdof.ts';
import { UNTEST } from '../src/lib/ex/untested.ts';
import { INDEX } from '../src/lib/ex/index.ts';
import { CORNER } from '../src/lib/ex/corner.ts';
import { BURNBACK } from '../src/lib/ex/burnback.ts';
import * as explainersAll from '../src/lib/explainers.ts';

const MS = {
  cartfire: CARTFIRE.ms,
  chargespring: CHARGESPRING.ms,
  oneburn: ONEBURN.ms,
  skirt: SKIRT.ms,
  geodesic: GEODESIC.ms,
  loop: LOOP.ms,
  beach: BEACH.ms,
  rank: RANK.ms,
  thermwave: THERMWAVE.ms,
  dashpot: DASHPOT.ms,
  datumdof: DDOF.ms,
  untested: UNTEST.ms,
  index: INDEX.ms,
  corner: CORNER.ms,
  burnback: BURNBACK.ms,
  cylinder: CYL.ms,
  pcg: PCG.ms,
  hbake: HBAKE.ms,
  lbb: LBB.ms,
  bolt: BOLT.ms,
  oring: OR.ms,
  galv: GALV.ms,
  mmc: MMC.ms,
  insul: INS.ms,
  vib: VIB.ms,
  loose: LOOSE.ms,
  shell: SHELL.ms,
  recov: REC.ms,
  plume: PLUME.ms,
  goodman: GOOD.ms,
  lift: LIFT.ms,
  taylor: TAYLOR.ms,
  modes: MODES.ms,
  cool: COOL.ms,
  proof: PROOF.ms,
  net: NET.ms,
  weld: WELD.ms,
  quench: QUENCH.ms,
  rain: RAIN.ms,
  lag: LAG.ms,
  edge: EDGE.ms,
  leak: LEAK.ms,
  harden: HARDEN.ms,
  head: HEAD.ms,
  sliver: SLIVER.ms,
  shift: SHIFT.ms,
  mkt: MKT.ms,
  lay: LAY.ms,
  grid: GRID.ms,
  allow: ALLOW.ms,
  overage: OVER.ms,
  guard: GUARD.ms,
  hotcold: HOTCOLD.ms,
  felicity: FEL.ms,
  port: PORT.ms,
  truess: TRUESS.ms,
  stand: STAND.ms,
  flaws: FLAWS.ms,
  torq: TORQ.ms,
  girth: GIRTH.ms,
  rays: RAYS.ms,
  share: SHARE.ms,
  flap: FLAP.ms,
  seat: SEAT.ms,
  insert: INSERT.ms,
  ptz: PTZ.ms,
  pshock: PSHOCK.ms,
  slip: SLIP.ms,
  potbox: POTBOX.ms,
  hip: HIP.ms,
  settle: SETTLE.ms,
  almen: ALMEN.ms,
  flimit: FLIM.ms,
  crook: CROOK.ms,
  scc: SCC.ms,
  hotfit: HOTFIT.ms,
  prying: FLANGE.ms,
  impact: POE.ms,
  rolled: ROLL.ms,
  curl: CURL.ms,
  wetface: WETF.ms,
  fretting: FRET.ms,
  pins: PINS.ms,
  anod: ANOD.ms,
  crev: CREV.ms,
  vent: VENT.ms,
  grind: GRIND.ms,
  lobe: LOBE.ms,
  ipulse: IPULSE.ms,
  slock: SLOCK.ms,
  dish: DISH.ms,
  ringdown: RDOWN.ms,
  wetpath: WPATH.ms,
  chill: CHILL.ms,
  sweat: SWEAT.ms,
  cure: CURE.ms,
  melt: MELT.ms,
  blister: BLIS.ms,
  wedge: WEDGE.ms,
  chatter: CHAT.ms,
  tstep: TSTEP.ms,
  helium: HELIUM.ms,
  freeze: FREEZE.ms,
  filmscan: FILMSCAN.ms,
  slotport: SLOTP.ms,
  uptake: UPTAKE.ms,
};
const FILES = {
  cartfire: 'CartridgeFiring',
  chargespring: 'ChargeSpring',
  oneburn: 'OneBurn',
  skirt: 'LoadPathDiagram',
  geodesic: 'WindingFigure',
  loop: 'StackLoop',
  beach: 'FatigueStages',
  rank: 'RankReversal',
  thermwave: 'ThermalWave',
  dashpot: 'ViscoModels',
  datumdof: 'DatumDof',
  untested: 'SealTest',
  index: 'IndexShapes',
  corner: 'FeaConvergence',
  burnback: 'GrainProfiles',
  cylinder: 'CylinderSplit',
  pcg: 'PcgGrowth',
  hbake: 'HydrogenBake',
  lbb: 'LeakOrBurst',
  bolt: 'BoltPreload',
  oring: 'ORingSqueeze',
  galv: 'GalvanicJoint',
  mmc: 'MmcBonus',
  insul: 'InsulSoak',
  vib: 'VibSweep',
  loose: 'LooseNut',
  shell: 'ShellBuckle',
  recov: 'SealRecovery',
  plume: 'NozzlePlume',
  goodman: 'GoodmanMean',
  lift: 'LiftSlings',
  taylor: 'TaylorPrinciple',
  modes: 'ChamberModes',
  cool: 'BoreCrack',
  proof: 'ProofCeiling',
  net: 'NetAngle',
  weld: 'WeldCycle',
  quench: 'QuenchStress',
  rain: 'RainflowLoops',
  lag: 'BondShearLag',
  edge: 'EdgeBending',
  leak: 'LeakDecay',
  harden: 'HardenDepth',
  head: 'DomeKnuckle',
  sliver: 'BoreSliver',
  shift: 'DatumShift',
  mkt: 'MktAgeing',
  lay: 'SealLay',
  grid: 'GaugeGrid',
  allow: 'BasisSampling',
  overage: 'OverAgeing',
  guard: 'GuardDecision',
  hotcold: 'HotColdMotors',
  felicity: 'FelicityRatio',
  port: 'SealDirection',
  truess: 'NeckingStress',
  stand: 'StandReading',
  flaws: 'FlawBurn',
  torq: 'PreloadBand',
  girth: 'GirthShrink',
  rays: 'RayAngle',
  share: 'ThreadShare',
  flap: 'ReliefFlap',
  seat: 'SealSeat',
  insert: 'ThroatShock',
  ptz: 'ProjectedZone',
  pshock: 'PartShock',
  slip: 'SkirtSlip',
  potbox: 'PottingBox',
  hip: 'HipPores',
  settle: 'BoltSettle',
  almen: 'AlmenStrip',
  flimit: 'ForceLimit',
  crook: 'CrookedRod',
  scc: 'StressCorrosion',
  hotfit: 'ShrinkWindow',
  prying: 'FlangePry',
  impact: 'HiddenImpact',
  rolled: 'RolledThread',
  curl: 'PlateCurl',
  wetface: 'WetFace',
  fretting: 'FrettingEdge',
  pins: 'PinShare',
  anod: 'AnodiseFatigue',
  crev: 'CreviceCell',
  vent: 'BarrierVent',
  grind: 'GrindBurn',
  lobe: 'ChuckLobes',
  ipulse: 'InstabilityPulse',
  slock: 'ShearLocking',
  dish: 'RingDish',
  ringdown: 'RingDown',
  wetpath: 'WetPath',
  chill: 'ChillBolt',
  sweat: 'ColdSweat',
  cure: 'ThreadCure',
  melt: 'MeltVolume',
  blister: 'GasBlister',
  wedge: 'WedgeTest',
  chatter: 'ToothWave',
  tstep: 'SmallStep',
  helium: 'HeliumHood',
  freeze: 'SiliconeFreeze',
  filmscan: 'FilmScan',
  slotport: 'SlotSwing',
  uptake: 'RingUptake',
};
const num = (v: string | number | undefined) => Number(v);

test('timeline: stage ends, progress and the stops', () => {
  const ms = [1000, 2000, 500];
  assert.deepEqual(ends(ms), [1000, 3000, 3500]);
  assert.deepEqual(progress(ms, 0), [0, 0, 0]);
  assert.deepEqual(progress(ms, 2000), [1, 0.5, 0]);
  assert.deepEqual(progress(ms, 3500), [1, 1, 1]);
  // a stage end belongs to that stage, because the player stops there
  assert.equal(stageAt(ms, 0), 0);
  assert.equal(stageAt(ms, 1000), 0);
  assert.equal(stageAt(ms, 1001), 1);
  assert.equal(stageAt(ms, 3500), 2);
  assert.equal(nextStop(ms, 0), 1000);
  assert.equal(nextStop(ms, 1000), 3000);
  assert.equal(nextStop(ms, 3500), 3500);
  assert.equal(prevStop(ms, 3500), 3000);
  assert.equal(prevStop(ms, 1500), 1000);
  assert.equal(prevStop(ms, 1000), 0);
  assert.equal(prevStop(ms, 0), 0);
  assert.equal(stageStart(ms, 0), 0);
  assert.equal(stageStart(ms, 2), 3000);
  assert.equal(ease(0), 0);
  assert.equal(ease(1), 1);
  assert.equal(ease(0.5), 0.5);
  assert.equal(seg(0.5, 0.25, 0.75), 0.5);
  assert.equal(seg(0.1, 0.25, 0.75), 0);
  assert.deepEqual(attrs({ text: 'a', x: 1 }), { x: 1 });
  assert.deepEqual(stageOf([1, 1, 0, 0]), 1);
  assert.deepEqual(stageOf([0, 0, 0]), 0);
});

test('every state is finite at all times, and its opacities are between 0 and 1', () => {
  for (const [name, fn] of Object.entries(STATES)) {
    const ms = MS[name as keyof typeof MS];
    const total = ends(ms)[ms.length - 1];
    for (let t = 0; t <= total; t += total / 97) {
      const s = fn(progress(ms, t));
      for (const [k, a] of Object.entries(s)) {
        for (const [n, v] of Object.entries(a)) {
          const txt = String(v);
          assert.doesNotMatch(txt, /NaN|Infinity|undefined/, `${name} ${k}.${n} at ${t}`);
          if (n === 'opacity') assert.ok(num(v) >= 0 && num(v) <= 1, `${name} ${k}.opacity ${v}`);
          if (n === 'width' || n === 'height') assert.ok(num(v) >= 0, `${name} ${k}.${n} ${v}`);
        }
      }
    }
    // the animation changes the picture: the start and the end are different
    assert.notDeepEqual(fn(progress(ms, 0)), fn(progress(ms, total)), name);
  }
});

test('every state key has its element in the component, and the server renders the end state', () => {
  for (const [name, fn] of Object.entries(STATES)) {
    const src = readFileSync(new URL(`../src/components/${FILES[name as keyof typeof FILES]}.astro`, import.meta.url), 'utf8');
    assert.match(src, new RegExp(`<Explainer name="${name}"`), name);
    assert.match(src, new RegExp(`const S = ${name}\\(\\[1(, 1)*\\]\\)`), `${name} renders the end state`);
    const ms = MS[name as keyof typeof MS];
    assert.equal(fn(ms.map(() => 1)) !== undefined, true);
    // a key is written out, or made by a template such as data-k={`ha${i}`} or data-k={`hsg${pn.key}`}
    const prefixes = [...src.matchAll(/data-k=\{`([a-zA-Z]+)\$\{/g)].map((m) => m[1]);
    for (const k of Object.keys(fn(ms.map(() => 1)))) {
      const templated = prefixes.some((pre) => k.startsWith(pre) && /^[A-Z0-9]+$/.test(k.slice(pre.length)));
      const keyed = src.includes(`data-k="${k}"`) || (src.includes('data-k={pn.n}') && /^n[AB]$/.test(k));
      assert.ok(templated || keyed, `${name}: no element for ${k}`);
    }
  }
});

test('cylinder: the hoop stress is two times the axial stress, and gets to the strength', () => {
  const end = cylinder([1, 1, 1, 1]);
  assert.equal(num(end.hbar.width), CYL.bar.w);
  assert.equal(num(end.hbar.width), 2 * num(end.abar.width));
  assert.equal(end.hval.text, 'σh = 100 % of the strength');
  assert.equal(end.aval.text, 'σa = 50 % of the strength');
  assert.equal(end.slim.stroke, 'var(--rd-accent)');
  const mid = cylinder([1, 1, 0, 0]);
  assert.equal(mid.pval.text, '55 % of burst');
  assert.equal(mid.slim.stroke, 'var(--rd-muted)');
  assert.equal(num(mid.crack.opacity), 0, 'no crack before burst');
  // the arrows on the wall element: the hoop arrow is two times the axial arrow
  const h = CYL.cy - CYL.el.half - num(end.eh1.y2);
  const a = CYL.el.x - CYL.el.half - num(end.ea1.x2);
  assert.ok(Math.abs(h - 2 * a) < 0.02, `${h} vs ${a}`);
});

test('PCG: the machined surface is deeper than the deepest coarse grain', () => {
  assert.ok(PCG.stock > PCG.deepest + 5, `${PCG.stock} vs ${PCG.deepest}`);
  assert.ok(PCG.cells.length >= 6);
  const end = pcg([1, 1, 1, 1]);
  assert.ok(90 + num(end.reveal.height) - 2 >= PCG.deepest, 'all the coarse grains have grown in');
  assert.equal(num(end.tool.opacity), 0, 'the tool has gone at the end');
  assert.ok(num(end.cutR.x) <= 440 && num(end.cutR.x) + num(end.cutR.width) >= 840, 'all the skin is machined off');
  const start = pcg([0, 0, 0, 0]);
  assert.equal(num(start.det.opacity), 0);
  assert.equal(num(start.reveal.height), 0);
});

test('hydrogen: the bake removes it, and without the bake it goes to the notch root', () => {
  const end = hbake([1, 1, 1, 1]);
  const lit = Array.from({ length: HBAKE.atoms }, (_, i) => end[`ha${i}`]).filter((a) => num(a.opacity) > 0);
  assert.equal(lit.length, 3, 'three atoms stay in the baked part');
  const { cx, tip } = HBAKE.bar;
  for (let i = 0; i < HBAKE.atoms; i++) {
    const a = end[`hb${i}`];
    const d = Math.hypot(num(a.cx) - (cx + 430), num(a.cy) - tip);
    assert.ok(d < 30, `atom ${i} is ${d.toFixed(1)} from the notch root`);
  }
  assert.equal(end.statA.text, 'Baked: no crack');
  assert.equal(end.statB.text, 'Not baked: cracked, later');
  assert.equal(num(end.wholeB.opacity), 0, 'part B has come apart');
  const loaded = hbake([1, 1, 1, 0]);
  assert.equal(num(loaded.wholeB.opacity), 1, 'part B is whole before it cracks');
  assert.equal(num(loaded.crack.opacity), 0);
});

test('leak before break: the crack grows faster as it grows, and A leaks while B bursts', () => {
  assert.ok(Math.abs(lbDepth(0) - 12) < 1e-9);
  assert.ok(Math.abs(lbDepth(1) - 100) < 1e-9);
  assert.ok(Math.abs(lbDepth(LB_TAU_B) - 55) < 1e-9);
  assert.ok(LB_TAU_B > 0.5 && LB_TAU_B < 1);
  const gaps = LBB.marks.map((m, i) => m.a - (i ? LBB.marks[i - 1].a : 12));
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] > gaps[i - 1], 'the beach marks get further apart');
  assert.ok(lbHalf(100) > lbHalf(50) && lbHalf(50) > lbHalf(12));
  // the through crack is shorter than the critical length
  assert.ok(LBB.through < LBB.critLen);
  const end = lbb([1, 1, 1, 1]);
  assert.equal(end.nA.text, '2000 cycles');
  assert.equal(end.nB.text, `${Math.round(2000 * LB_TAU_B)} cycles`);
  assert.equal(num(end.presB.width), 0, 'B lost all its pressure');
  assert.ok(num(end.presA.width) > 0 && num(end.presA.width) < 120, 'A loses its pressure slowly');
  assert.equal(num(end.critB.opacity), 0);
  const before = lbb([1, 1, 0, 0]);
  assert.equal(num(before.burst.opacity), 0);
  assert.equal(num(before.ffB.opacity), 0);
});

test('bolted joint: only the load factor share of the load gets to the bolt, until the joint opens', () => {
  const { phi, p1, psep } = BOLT;
  assert.ok(Math.abs(psep - 1.25) < 1e-12);
  const w = boltForces(1, p1);
  assert.ok(Math.abs(w.fb - (1 + phi * p1)) < 1e-12 && Math.abs(w.fc - (1 - (1 - phi) * p1)) < 1e-12 && !w.open);
  // while the joint is closed, the bolt force and the clamp force differ by the load
  assert.ok(Math.abs(w.fb - w.fc - p1) < 1e-12);
  const o = boltForces(1, 1.5);
  assert.deepEqual([o.fb, o.fc, o.open], [1.5, 0, true]);
  // during the load cycles the bolt force changes by phi P1 only, and the clamp force by (1 - phi) P1
  const fb: number[] = [];
  const fc: number[] = [];
  for (let u = 0; u <= 1.0001; u += 0.01) {
    const { s, P } = boltLoad([1, 1, u, 0]);
    const f = boltForces(s, P);
    fb.push(f.fb);
    fc.push(f.fc);
  }
  assert.ok(Math.abs(Math.max(...fb) - Math.min(...fb) - phi * p1) < 1e-3);
  assert.ok(Math.abs(Math.max(...fc) - Math.min(...fc) - (1 - phi) * p1) < 1e-3);
  const end = bolt([1, 1, 1, 1]);
  assert.equal(end.stat.text, 'Joint open');
  assert.equal(end.fcLab.text, '0.00'); // in units of Fi
  assert.equal(end.fbLab.text, '1.50');
  assert.equal(num(end.sepLab.opacity), 1);
  const work = bolt([1, 1, 0, 0]);
  assert.equal(work.fbLab.text, '1.16');
  assert.equal(num(work.sepLab.opacity), 0);
});

test('O-ring: the rubber keeps its volume, stays in its groove, and only ring A extrudes', () => {
  assert.ok(Math.abs(gamma(0.5) ** 2 - Math.PI) < 1e-9 && Math.abs(gamma(5) - 24) < 1e-9);
  assert.ok(Math.abs(kappa(2) - Math.PI / 2) < 1e-9);
  const area = Math.PI * OR.r ** 2;
  const total = ends(OR.ms)[OR.ms.length - 1];
  for (let t = 0; t <= total; t += total / 61) {
    const { yb, push } = oringLoad(progress(OR.ms, t));
    const sh = oringShape(yb, push);
    assert.ok(Math.abs(polyArea(sh.pts) / area - 1) < 0.01, `area at ${t}`);
    for (const [x, y] of sh.pts) {
      assert.ok(x >= OR.left - 0.01 && x <= OR.wall + 0.01, `x ${x} at ${t}`);
      assert.ok(y >= Math.min(yb, OR.bottom - 2 * OR.r) - 0.01 && y <= OR.bottom + 0.01, `y ${y} at ${t}`);
    }
  }
  const closed = oringShape(oringLoad([1, 0, 0, 0]).yb, 0);
  assert.ok(Math.abs(closed.squeeze - 0.2) < 1e-9, 'a squeeze of 20 % after assembly');
  const end = oring([1, 1, 1, 1]);
  assert.equal(num(end.flake0.opacity), 1);
  assert.equal(num(end.flake1.opacity), 1);
  assert.equal(end.statA.text, 'Nibbled: it will leak');
  assert.equal(end.statB.text, 'Sealed');
  assert.ok(num(end.csA.width) > num(end.prA.width), 'the contact stress stays above the pressure');
  const half = oring([1, 1, 0, 0]);
  assert.equal(half.tongue.d, 'M0,0 Z', 'no extrusion at half pressure');
  assert.equal(num(half.flake0.opacity), 0);
});

test('galvanic cell: no current when dry, four times the current with four times the wet cathode, none when sealed', () => {
  assert.equal(galvCurrent([1, 0, 0, 0]), 0);
  assert.equal(galvCurrent([1, 1, 0, 0]), 1);
  assert.equal(galvCurrent([1, 1, 1, 0]), 4);
  assert.equal(galvCurrent([1, 1, 1, 1]), 0);
  // the loss only grows, and it stops when the joint is sealed
  const total = ends(GALV.ms)[GALV.ms.length - 1];
  let last = -1;
  for (let t = 0; t <= total; t += total / 200) {
    const q = galvCharge(progress(GALV.ms, t));
    assert.ok(q >= last - 1e-9, `loss decreased at ${t}`);
    last = q;
  }
  assert.ok(Math.abs(galvCharge([1, 1, 1, 0.6]) - galvCharge([1, 1, 1, 1])) < 1e-9);
  assert.ok(Math.abs(galvCharge([1, 1, 1, 1]) - GALV.qmax) < 1e-9);
  const dry = galv([1, 0, 0, 0]);
  assert.equal(num(dry.curBar.width), 0);
  assert.equal(num(dry.film.opacity), 0);
  assert.equal(num(dry.e0.opacity), 0);
  const end = galv([1, 1, 1, 1]);
  assert.equal(end.stat.text, 'Sealed: no current');
  assert.equal(num(end.curBar.width), 0);
  assert.equal(num(end.lossBar.width), 220);
});

test('MMC: the zone with its bonus and the gauge pin at the virtual condition give the same answer', () => {
  const total = ends(MMC.ms)[MMC.ms.length - 1];
  for (let t = 0; t <= total; t += total / 157) {
    const a = mmcAt(progress(MMC.ms, t));
    // the pin of diameter VC fits when the axis offset is not more than (d - VC) / 2
    const pinFits = a.e <= (a.d - MMC.vc) / 2 + 1e-9;
    assert.equal(a.ok, pinFits, `at ${t}`);
    assert.ok(Math.abs(a.allowed - (MMC.t + a.d - MMC.mmc)) < 1e-12);
  }
  const end = mmc([1, 1, 1, 1]);
  assert.equal(end.verdict.text, 'CONFORMS');
  assert.equal(end.holeLab.text, 'hole ⌀11.15');
  assert.equal(end.readout.text, 'bonus 0.15  ·  axis ⌀0.553');
  assert.equal(mmc([1, 1, 1, 0]).verdict.text, 'REJECT', 'the same error in a hole at MMC');
  const lmc = mmcAt([1, 1, 0, 0]);
  assert.ok(Math.abs(lmc.d - 11.2) < 1e-12 && Math.abs(lmc.allowed - 0.7) < 1e-12);
});

test('insulation: the bondline is cool at burnout and peaks long after it, below the limit', () => {
  const m = insulModel();
  const atBurnout = insulAt(INS.tb).bond;
  assert.ok(atBurnout < 0.1 * m.peak.th, `${atBurnout} vs ${m.peak.th}`);
  assert.ok(m.peak.t > 3 * INS.tb, `peak at ${m.peak.t}`);
  assert.ok(m.peak.th < insulLimit());
  // soak-back moves the char front a little deeper, and the char never gets to the bondline
  const c1 = charDepth(insulAt(INS.tb).mx);
  const c2 = charDepth(insulAt(INS.tEnd).mx);
  assert.ok(c2 > c1 && c2 < 0.6, `${c1} ${c2}`);
  // the char front is behind the eroded surface
  assert.ok(c1 > INS.v * INS.tb);
  const end = insul([1, 1, 1, 1]);
  assert.equal(num(end.peak.opacity), 1);
  assert.equal(num(end.flame.opacity), 0);
  assert.equal(num(insul([1, 0, 0, 0]).flame.opacity), 1);
});

test('sine sweep: Q at the natural frequency, one at root two, and less isolation with more damping', () => {
  assert.ok(Math.abs(transmissibility(1, 0.05) - 10) < 0.1);
  assert.ok(Math.abs(transmissibility(Math.SQRT2, 0.05) - 1) < 1e-12);
  assert.ok(Math.abs(transmissibility(Math.SQRT2, 1 / 6) - 1) < 1e-12);
  assert.ok(transmissibility(3, 1 / 6) > transmissibility(3, 0.05));
  assert.ok(Math.abs(transmissibility(0.1, 0.05) - 1) < 0.02);
  const atFn = vibAt([1, 1, 0, 0]);
  assert.equal(atFn.r, 1);
  assert.equal(vib([1, 1, 0, 0]).tLab.text, 'response ÷ input = 10.0');
  const end = vib([1, 1, 1, 1]);
  assert.equal(end.stat.text, 'Q = 3: lower and wider');
  assert.equal(num(end.curveB.opacity), 1);
  assert.equal(num(end.q3.opacity), 1);
  assert.equal(num(vib([1, 0, 0, 0]).curveB.opacity), 0);
});

test('loosening: nothing turns below the slip load, the loss accelerates above it, a dowel keeps the preload', () => {
  assert.equal(preloadLeft(0), 1);
  assert.equal(preloadLeft(LOOSE.start), 1);
  assert.ok(Math.abs(preloadLeft(LOOSE.nMax) - 0.08) < 1e-9);
  // equal steps in cycles lose more and more preload
  const steps = [0.2, 0.45, 0.7, 0.95, 1.2].map(preloadLeft);
  const losses = steps.slice(1).map((x, i) => steps[i] - x);
  for (let i = 1; i < losses.length; i++) assert.ok(losses[i] > losses[i - 1]);
  const below = looseAt([1, 0, 0, 0]);
  assert.equal(below.x, 1);
  assert.equal(below.theta, 0);
  // the slip grows as the preload falls
  assert.ok(looseAt([1, 1, 0.5, 0]).amp > looseAt([1, 0.2, 0, 0]).amp);
  const run = loose([1, 1, 1, 0]);
  assert.equal(run.fLab.text, 'preload 8%');
  assert.equal(run.tLab.text, `nut turned back ${Math.round(0.92 * LOOSE.theta)}°`);
  const end = loose([1, 1, 1, 1]);
  assert.equal(end.fLab.text, 'preload 100%');
  assert.equal(num(end.dowel.opacity), 1);
  // the tilted bolt stays inside its clearance holes: half of the slip at the interface
  assert.ok(looseAt([1, 1, 1, 0]).amp / 2 < (LOOSE.joint.hole - LOOSE.joint.d) / 2);
});

test('shell buckling: the perfect shell gets to the classical load, a dented one collapses above the knockdown', () => {
  // the SP-8007 table on the page
  assert.equal(knockdown(50).toFixed(2), '0.68');
  assert.equal(knockdown(100).toFixed(2), '0.58');
  assert.equal(knockdown(300).toFixed(2), '0.40');
  assert.equal(knockdown(1000).toFixed(2), '0.22');
  const top = shellAt([1, 0, 0, 0]);
  assert.ok(Math.abs(top.q - 1) < 1e-9 && !top.buckled);
  assert.ok(shellAt([1, 1, 0, 0]).buckled && shellAt([1, 1, 0, 0]).q < 0.4);
  // the dented shell peaks at SHELL.peak, below the classical load and above the knockdown, like the tests
  let peak = 0;
  for (let u = 0; u <= 1.0001; u += 0.01) peak = Math.max(peak, shellAt([1, 1, u, 0]).q);
  assert.ok(Math.abs(peak - SHELL.peak) < 0.01 && peak < 1 && peak > SHELL.gamma);
  for (const q of SHELL.tests) assert.ok(q > SHELL.gamma && q < 1);
  const end = shell([1, 1, 1, 1]);
  assert.equal(num(end.kd.opacity), 1);
  assert.equal(num(end.dent.opacity), 1);
});

test('seal recovery: the worked-example points, and only the cold seal leaves a gap', () => {
  assert.ok(Math.abs(recovery(0.1, REC.tauWarm) - 0.632) < 0.001);
  assert.ok(Math.abs(recovery(0.1, REC.tauCold) - 0.064) < 0.0005);
  assert.ok(Math.abs(REC.tauCold / REC.tauWarm - 32000) < 1e-6);
  assert.ok(recoveryTime(0.5, REC.tauWarm) < 0.05);
  assert.ok(recoveryTime(0.5, REC.tauCold) > 600);
  const total = ends(REC.ms)[REC.ms.length - 1];
  for (let t = 0; t <= total; t += total / 131) {
    const s = recov(progress(REC.ms, t));
    // a seal is never higher than the gap, and it is drawn at that height (the path is rounded to 0.1)
    const { gap, lt } = recAt(progress(REC.ms, t));
    for (const [k, tau] of [['W', REC.tauWarm], ['C', REC.tauCold]] as const) {
      const h = recSeal(gap, lt, tau);
      assert.ok(h <= gap + 1e-9);
      const [, , y0] = /^M([\d.]+),([\d.]+)/.exec(String(s[`seal${k}`].d))!;
      assert.ok(Math.abs(REC.base - num(y0) - h) < 0.11, `${k}: ${y0} against ${h}`);
    }
  }
  // the groove is as deep as the squeezed ring, and the free ring stands out of it
  assert.ok(REC.Hs < REC.H0 && Math.abs(REC.open - (REC.H0 - REC.Hs) / 2) < 1e-9);
  const lag = recov([1, 1, 1, 0]);
  assert.equal(lag.stW.text, 'sealing');
  assert.equal(lag.stC.text, 'gap: gas gets past');
  assert.equal(num(lag.gasC.opacity), 1);
  assert.equal(num(lag.gasW.opacity), 0);
  const end = recov([1, 1, 1, 1]);
  assert.equal(num(end.mkC.opacity), 1);
});

test('nozzle: over, matched and underexpanded in turn, and separation only at low chamber pressure', () => {
  assert.ok(plumeAt([1, 0, 0, 0]).R < 1);
  assert.ok(Math.abs(plumeAt([1, 1, 0, 0]).R - 1) < 1e-12);
  assert.ok(plumeAt([1, 1, 1, 0]).R > 1);
  // the Summerfield screen of the page (0.4): the attached steps are above it, the last step is below it
  assert.ok(plumeAt([1, 0, 0, 0]).R > 0.4 && plumeAt([1, 1, 1, 1]).R < 0.4);
  const sep = plume([1, 1, 1, 1]);
  assert.equal(num(sep.sepLab.opacity), 1);
  assert.equal(num(sep.side.opacity), 1);
  const alt = plume([1, 1, 1, 0]);
  assert.equal(num(alt.side.opacity), 0);
  // shock cells: strong in the overexpanded plume, none at the design altitude, faint in the underexpanded plume
  const over = num(plume([1, 0, 0, 0]).dia0.opacity);
  assert.ok(over > 0);
  assert.equal(num(plume([1, 1, 0, 0]).dia0.opacity), 0);
  assert.ok(num(alt.dia0.opacity) > 0 && num(alt.dia0.opacity) < over);
});

test('Goodman: the point crosses the line where sa = Se (1 - sm / Sut), and peening brings it back', () => {
  assert.ok(Math.abs(goodmanAmp(GOOD.sa, 0.4) - GOOD.se) < 1e-12, 'the crossing at a mean of 0.4 Sut');
  assert.ok(goodAt([1, 0, 0, 0]).ok);
  assert.ok(goodAt([1, 1, 0, 0]).ok);
  assert.ok(!goodAt([1, 1, 1, 0]).ok);
  const end = goodAt([1, 1, 1, 1]);
  assert.ok(end.ok && Math.abs(end.sm - (0.45 - GOOD.res)) < 1e-12);
  assert.equal(goodman([1, 1, 1, 0]).stat.text, 'Over the line: finite life');
  assert.equal(num(goodman([1, 1, 1, 1]).peen.opacity), 1);
});

test('lifting: T = Q / sin β, the push is Q / tan β, and the motor tilts until the CG is below the hook', () => {
  const cases: [number[], number][] = [
    [[1, 0, 0, 0], 90],
    [[1, 1, 0, 0], 60],
    [[1, 1, 1, 0], 30],
  ];
  for (const [p, beta] of cases) {
    const a = liftAt(p);
    const b = (beta * Math.PI) / 180;
    assert.ok(Math.abs(a.ang - beta) < 1e-9, `${a.ang} vs ${beta}`);
    assert.ok(Math.abs(a.T - 1 / Math.sin(b)) < 1e-9);
    assert.ok(Math.abs(a.push - Math.cos(b) / Math.sin(b)) < 1e-9);
  }
  const tilt = liftAt([1, 1, 1, 1]);
  const dy = LIFT.ly + 28 - tilt.hookY;
  assert.ok(Math.abs(tilt.tilt - (Math.atan2(LIFT.cgShift, dy) * 180) / Math.PI) < 1e-9);
  // rotated about the hook by the tilt, the centre of gravity is directly below the hook
  const t = (tilt.tilt * Math.PI) / 180;
  const cx = LIFT.cgShift * Math.cos(t) - dy * Math.sin(t);
  assert.ok(Math.abs(cx) < 1e-9);
  assert.equal(num(lift([1, 0, 0, 0]).beam.opacity), 1);
  assert.equal(num(lift([1, 1, 1, 1]).beam.opacity), 0);
  assert.equal(lift([1, 1, 1, 0]).tLab.text, 'leg tension T = 2.00 Q');
  // with the tilt, the two legs and the weight balance at the hook, and the aft leg carries more
  const f = ((tilt.ang - tilt.tilt) * Math.PI) / 180, a = ((tilt.ang + tilt.tilt) * Math.PI) / 180;
  assert.ok(Math.abs(tilt.Tf * Math.cos(f) - tilt.Ta * Math.cos(a)) < 1e-9);
  assert.ok(Math.abs(tilt.Tf * Math.sin(f) + tilt.Ta * Math.sin(a) - 2) < 1e-9);
  assert.ok(tilt.Ta > 2 && tilt.Tf < 2);
  assert.equal(lift([1, 1, 1, 1]).tLab.text, `aft leg T = ${tilt.Ta.toFixed(2)} Q`);
  assert.equal(lift([1, 1, 1, 1]).fLab.text, `forward leg T = ${tilt.Tf.toFixed(2)} Q`);
});

test("Taylor: a short GO ring goes over the bent shaft, and only a straight shaft takes the full GO ring", () => {
  // the full ring jams on the bent shaft before the middle, and goes the full length on a straight one
  const bent = ringStop(TAYLOR.bow);
  const straight = ringStop(0);
  assert.ok(bent + TAYLOR.ringL < TAYLOR.x0 + 0.5 * (TAYLOR.x1 - TAYLOR.x0), `bent stop ${bent}`);
  assert.ok(straight >= TAYLOR.x1, `straight stop ${straight}`);
  // the short ring tilts along the chord of the shaft and never uses its clearance
  assert.ok(ringStop(TAYLOR.bow, TAYLOR.shortL) >= TAYLOR.x1);
  assert.ok(Math.abs(ringSpread(TAYLOR.x0 + 10, TAYLOR.bow, TAYLOR.shortL).slope) > 0.1);
  assert.equal(taylor([1, 1, 0, 0]).verdict.text, 'THE BAD SHAFT PASSES');
  assert.ok(ringSpread(bent, TAYLOR.bow).spread > 2 * TAYLOR.clear);
  assert.equal(ringSpread(straight, 0).spread, 0);
  assert.ok(taylorAt([1, 1, 1, 0]).jam);
  assert.equal(taylor([1, 1, 1, 0]).verdict.text, 'REJECT');
  assert.equal(taylor([1, 1, 1, 1]).verdict.text, 'ACCEPT');
  assert.equal(taylorAt([1, 1, 1, 1]).bow, 0);
});

test('acoustic modes: 1L = a/2L, 1T = 1.84 a/(pi D), and 1T falls into the band as the port burns out', () => {
  assert.ok(Math.abs(f1L() - MODES.a / (2 * MODES.L)) < 1e-9);
  const start = f1T(portPx([1, 0, 0, 0]));
  const end = f1T(portPx([1, 1, 1, 1]));
  assert.ok(start > MODES.band[1] && end < MODES.band[1] && end > MODES.band[0], `${start} ${end}`);
  // the frequency is inversely proportional to the port diameter
  assert.ok(Math.abs(f1T(60) / f1T(120) - 2) < 1e-12);
  assert.equal(num(modes([1, 1, 1, 1]).grow.opacity), 1);
  assert.equal(num(modes([1, 1, 0, 0]).grow.opacity), 0);
  // the 1T pressure is zero at the centre and has its maximum at the wall (J1' = 0 at 1.841)
  assert.equal(explainersAll.modeT(0), 0);
  assert.ok(Math.abs(explainersAll.modeT(1) - 1) < 1e-12 && Math.abs(explainersAll.modeT(0.999) - 1) < 1e-5);
  assert.ok(Math.abs(explainersAll.modeT(1 / 1.841) - 0.44005 / 0.58187) < 1e-4, 'J1(1) = 0.44005');
});

test('bore strain: the formulas of the page, m squared, and the cold firing over the allowable', () => {
  // 1.5 (ap - ac) |dT| (m^2 - 1)
  assert.ok(Math.abs(coolStrain(2, -80) - 1.5 * (1e-4 - 1.2e-5) * 80 * 3) < 1e-15);
  assert.ok(Math.abs(coolStrain(3, -80) / coolStrain(2, -80) - 8 / 3) < 1e-12);
  assert.ok(Math.abs(ignStrain(3) - (9 * COOL.eCase + 4 * (COOL.eZ + COOL.pK))) < 1e-15);
  assert.ok(!coolAt([1, 1, 1, 0]).crack, 'cold storage alone stays under the allowable');
  assert.ok(coolAt([1, 1, 1, 1]).crack, 'the cold firing goes over it');
  assert.equal(coolAt([1, 0, 0, 0]).total, 0);
  assert.equal(num(cool([1, 1, 1, 1]).crack.opacity), 1);
});

test('proof: a pass rules out cracks deeper than the depth at proof; NDE sets the starting crack; a cold day takes the margin', () => {
  const aM = critDepth(PROOF.K, PROOF.sMeop);
  const aS = critDepth(PROOF.K, PROOF.R * PROOF.sMeop);
  const aC = critDepth(PROOF.K * PROOF.cold, PROOF.sMeop);
  // the numbers of the worked example on the page
  assert.ok(Math.abs(aM - 1.04) < 0.005 && Math.abs(aS - 0.86) < 0.005, `${aM} ${aS}`);
  assert.ok(Math.abs(aM / aS - PROOF.R ** 2) < 1e-12);
  // the critical depth along the plot: the proof limit at the hold, the MEOP depth in service
  assert.ok(Math.abs(proofCeil(0.36) - aS) < 1e-12);
  assert.ok(Math.abs(proofCeil(0.9) - aM) < 1e-12);
  assert.ok(Math.abs(proofCeil(0.9, PROOF.cold) - aC) < 1e-12);
  // a crack deeper than the proof limit would run in the proof ramp, at the depth where the red region meets it
  for (const d of [0.9, 1.2, 1.5]) {
    const t = proofFail(d);
    assert.ok(t > 0 && t < PROOF.tl.ramp && Math.abs(proofCeil(t) - d) < 1e-9, `${d}`);
  }
  assert.equal(proofFail(0.8), Infinity, 'a shallower crack passes');
  // the NDE crack of the example is deeper than the critical depth at MEOP: no safe life from NDE
  assert.ok(PROOF.ndt > aM);
  // on a cold day, the critical depth at MEOP is less than even the proof limit
  assert.ok(aC < aS && Math.abs(aC - 0.66) < 0.005);
  assert.equal(proof([1, 0, 0, 0]).count.text, 'the case held proof: no leak, no deformation');
  assert.equal(proof([1, 1, 0, 0]).count.text, 'a pass rules out any crack deeper than 0.86 mm');
  assert.equal(proof([1, 1, 1, 0]).count.text, 'from NDE (1.27 mm): no life · from the proof limit: ≈ 105 pressurisations');
  assert.equal(proof([1, 1, 1, 1]).count.text, 'cold: 0.66 mm critical, below the 0.86 mm proof limit');
  assert.equal(num(proof([1, 1, 1, 0]).room.opacity), 1);
  assert.equal(num(proof([1, 1, 1, 0]).ndeMark.opacity), 1);
  assert.equal(proofAt([1, 1, 1, 1]).kS, PROOF.cold);
});

test('net: tan²α = 2 at 54.7°, the fibres keep their length, and the volume is largest there', () => {
  assert.ok(Math.abs(netRatio(NET.magic) - 2) < 1e-12);
  assert.ok(Math.abs(netRatio(30) - 1 / 3) < 1e-12);
  const vol = (a: number) => {
    const { L, D } = netSize(a);
    return D * D * L;
  };
  for (const a of [20, 30, 45, NET.magic, 65]) {
    const { L, D } = netSize(a);
    const r = (a * Math.PI) / 180;
    // the fibre length: the axial length and the circumference that one fibre covers stay the same
    assert.ok(Math.abs(L / Math.cos(r) - NET.L0 / Math.cos(Math.PI / 6)) < 1e-9);
    assert.ok(Math.abs(D / Math.sin(r) - NET.D0 / Math.sin(Math.PI / 6)) < 1e-9);
  }
  // pressure opens the net to the angle of the largest volume
  assert.ok(vol(NET.magic) > vol(NET.magic - 1) && vol(NET.magic) > vol(NET.magic + 1));
  const end = net([1, 1, 1, 1]);
  assert.equal(num(end.barA.width), 2 * NET.bar.k);
  assert.equal(end.valC.text, '0.33 + 1.67');
  assert.equal(end.subC.text, 'pressurised: no change');
  // the case does not move: tube C keeps its 30° geometry
  assert.equal(net([1, 1, 1, 0]).netCp.d, end.netCp.d);
});

test('weld: the peaks set the bands, t8/5 agrees with EN 1011-2, and preheat slows the cooling', () => {
  const T0 = WELD.T0;
  const T1 = WELD.Tpre;
  // on the weld line, the cooling of the model is the thick-plate equation of the page
  for (const t of [T0, T1]) {
    const c = weldCross(0.05, 500, t) - weldCross(0.05, 800, t);
    assert.ok(Math.abs(c / t85en(1.5, t) - 1) < 0.005, `${c} vs ${t85en(1.5, t)}`);
  }
  // at point 1, within 4 %
  const t85 = (t: number) => weldCross(WELD.pts[0], 500, t) - weldCross(WELD.pts[0], 800, t);
  assert.ok(Math.abs(t85(T0) / t85en(1.5, T0) - 1) < 0.04);
  assert.ok(Math.abs(t85(T1) / t85en(1.5, T1) - 1) < 0.04);
  assert.ok(t85(T1) > 1.7 * t85(T0));
  // the band edges are where the peak is the transformation temperature
  for (const Tp of [WELD.Tm, WELD.Tcg, WELD.Ac3, WELD.Ac1]) assert.ok(Math.abs(weldPeak(weldRadius(Tp, T0), T0).T - Tp) < 0.5);
  const band = (r: number, t: number) => {
    const T = weldPeak(r, t).T;
    return T >= WELD.Tm ? 'melted' : T >= WELD.Tcg ? 'coarse' : T >= WELD.Ac3 ? 'fine' : T >= WELD.Ac1 ? 'intercritical' : 'below Ac1';
  };
  assert.deepEqual(WELD.pts.map((r) => band(r, T0)), ['coarse', 'fine', 'intercritical']);
  assert.deepEqual(WELD.pts.map((r) => band(r, T1)), ['coarse', 'coarse', 'fine']);
  // the peaks fall with distance and come later
  const [a, b, c] = WELD.pts.map((r) => weldPeak(r, T0));
  assert.ok(a.T > b.T && b.T > c.T && a.t < b.t && b.t < c.t);
  const end = weld([1, 1, 1, 1]);
  assert.equal(end.bLab.text, 't8/5 = 14.5 s');
  assert.equal(weld([1, 1, 1, 0]).bLab.text, 't8/5 = 8.2 s');
  assert.equal(end.pLab.text, 'plate at 200 °C');
});

test('quench: the surfaces yield in tension first, then the stresses reverse and balance, and one machined face bends the plate', () => {
  const m = quenchModel();
  const n = QUENCH.n;
  const w = (i: number) => (i === 0 || i === n ? 0.5 : 1) / n;
  // early: the surface in tension and yielding, the core in compression
  const early = m.t.findIndex((t) => t >= 0.3);
  assert.ok(m.s[early][n] > 30 && m.s[early][0] < 0, `${m.s[early][n]} ${m.s[early][0]}`);
  assert.ok(m.t.some((t, i) => t < QUENCH.t1 && m.y[i][n] === 1), 'the surface yields in tension during the quench');
  // the reversal: the surface stress goes through zero after about 3 s
  const zero = m.t.find((t, i) => i > 0 && m.s[i - 1][n] > 0 && m.s[i][n] <= 0) ?? NaN;
  assert.ok(zero > 2 && zero < 4, `${zero}`);
  // at the end: cold, the surfaces in compression at the yield, the core in tension, and no net force at any time
  const last = m.s.length - 1;
  assert.ok(Math.abs(m.T[last][0] - QUENCH.Tw) < 1);
  assert.ok(Math.abs(m.s[last][n] + quenchYield(QUENCH.Tw)) < 2);
  assert.ok(m.s[last][0] > 150 && m.s[last][0] < 175);
  for (const i of [early, Math.floor(last / 2), last]) {
    const F = Array.from(m.s[i]).reduce((a, s, j) => a + w(j) * s, 0);
    assert.ok(Math.abs(F) < 1e-3, `net force ${F} at ${m.t[i]}`);
  }
  // machining: one face bends the plate (the machined face concave), the two faces leave it flat, and the stresses that
  // stay still balance, in force and in moment
  const one = quenchCut(QUENCH.cut, 0);
  const two = quenchCut(QUENCH.cut, QUENCH.cut);
  assert.ok(Math.abs(one.bow - 2.0) < 0.05 && one.kz > 0, `${one.bow}`);
  assert.ok(Math.abs(two.bow) < 1e-6);
  for (const c of [one, two]) {
    const N = 300;
    const tr = c.z1 - c.z0;
    const zc = (c.z0 + c.z1) / 2;
    let F = 0;
    let M = 0;
    for (let j = 0; j <= N; j++) {
      const z = c.z0 + (tr * j) / N;
      const wt = ((j === 0 || j === N ? 0.5 : 1) * tr) / N;
      F += wt * c.s(z);
      M += wt * c.s(z) * (z - zc);
    }
    assert.ok(Math.abs(F) < 2 && Math.abs(M) < 50, `${F} ${M}`);
  }
  assert.equal(quench([1, 1, 1, 0]).rd.text, 'bow 2.0 mm over 500 mm');
  assert.equal(quench([1, 1, 1, 1]).rd.text, 'bow 0.0 mm over 500 mm');
  assert.equal(quench([1, 1, 0, 0]).lA.text, 'surface −200 MPa');
  assert.equal(quench([1, 1, 0, 0]).lB.text, 'middle +162 MPa');
});

test('rainflow: the closed loops of the metal are the cycles that rainflow counts, and pairing neighbours loses the large one', () => {
  const { pts, cyc } = rainModel();
  // the same cycles as the counter of the duty-cycle calculator (ASTM E1049), where two half cycles of 10 make one
  const astm = rainflow(RAIN.hist);
  const byRange = (r: number) => astm.filter((c) => Math.abs(c.range - r) < 1e-9).reduce((a, c) => a + c.count, 0);
  assert.deepEqual(cyc.map((c) => c.range), [4, 3.5, 10]);
  for (const c of cyc) assert.equal(byRange(c.range), 1, `range ${c.range}`);
  assert.equal(astm.reduce((a, c) => a + c.count, 0), 3);
  // memory: each small loop closes at its first reversal, and the path has no jumps
  for (const c of cyc.slice(0, 2)) {
    const a = pts[c.i0];
    const b = pts[c.i1];
    assert.ok(Math.abs(a.e - b.e) < 1e-9 && Math.abs(a.s - b.s) < 1e-9, `the loop of ${c.range} closes`);
  }
  for (let i = 1; i < pts.length; i++) assert.ok(Math.abs(pts[i].s - pts[i - 1].s) < 0.12, `a jump at ${i}`);
  // the large loop closes where the history started
  assert.ok(Math.abs(pts[pts.length - 1].s - pts[0].s) < 1e-9);
  // the damage: the large cycle, and simple range counting
  const d3 = rainDamage(3);
  const d8 = rainDamage(8);
  assert.ok(Math.abs(d3.share.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  assert.equal(Math.round(100 * d3.share[2]), 90);
  assert.ok(d8.share[2] > 0.999);
  assert.equal(Math.round(100 * d3.ratio), 65);
  assert.equal(Math.round(100 * d8.ratio), 12);
  const end = rain([1, 1, 1, 1]);
  assert.equal(end.nbVal.text, '65%');
  assert.equal(end.bv2.text, '90%');
  assert.equal(rain([1, 0.5, 0, 0]).row2.opacity, 0);
  assert.equal(rain([1, 0, 0, 0]).row0.opacity, 1);
});

test('shear lag: the solver matches the closed form, a longer overlap does not help, a thicker bondline and a taper do', () => {
  const { E1, t1, E2, t2, G, dAlpha, dT, ta, L, taper } = LAG;
  for (const [l, a] of [[L[0], ta[0]], [L[1], ta[0]], [L[1], ta[1]]]) {
    const cf = Math.abs(bondedOverlap(E1, t1, E2, t2, G, a, l, dAlpha, dT).tauMax);
    assert.ok(Math.abs(lagSolve(l, a, t1).peak / cf - 1) < 0.003, `${l} ${a}`);
  }
  const [p50, p100, pThick, pTaper] = lagEnds().peaks;
  // the worked example of the page: 12.2 MPa, the same for two times the overlap, √2 less for two times the bondline
  assert.equal(p50.toFixed(1), '12.2');
  assert.ok(Math.abs(p100 / p50 - 1) < 0.002);
  assert.ok(Math.abs(p50 / pThick - Math.SQRT2) < 0.01);
  assert.equal(pTaper.toFixed(1), '6.3');
  // the middle of a long overlap carries no shear, and 3/β from an end the shear is small
  const s = lagSolve(L[1], ta[0], t1);
  const at = (x: number) => s.tau[Math.round(((x + L[1] / 2) / L[1]) * LAG.n)];
  assert.ok(Math.abs(at(0)) < 0.01);
  assert.ok(Math.abs(at(L[1] / 2 - 3 / lagBeta(ta[0]))) < 0.06 * p100);
  // the two ends shear in opposite directions
  assert.ok(s.tau[0] < 0 && s.tau[LAG.n] > 0);
  assert.equal(Math.round(3 / lagBeta(ta[0])), 15);
  const end = lag([1, 1, 1, 1]);
  assert.equal(end.bv3.text, '6.3');
  assert.equal(end.tLab.text, 'joint at −40 °C');
  assert.equal(lag([0, 0, 0, 0]).tLab.text, 'joint at 20 °C');
  assert.equal(taper.len, 20);
});

test('edge: a stiff ring bends a thin wall past yield; a land and a dome bring it back near the membrane stress', () => {
  const { t, r, p, nu, E, Fty, land } = EDGE;
  const D = (tt: number) => (E * tt ** 3) / (12 * (1 - nu * nu));
  // the free wall: the membrane growth and stresses
  assert.ok(Math.abs(edgeGrowth(t) - ((p * r * r) / (E * t)) * (1 - nu / 2)) < 1e-12);
  const memb = edgeStress(() => ({ w: [edgeGrowth(t), 0, 0, 0], t }), 50);
  const sx = (p * r) / (2 * t);
  const sth = (p * r) / t;
  assert.ok(Math.abs(memb.inner - Math.sqrt(sx * sx - sx * sth + sth * sth)) < 1e-6);
  // the clamped edge: no growth, no rotation, and the edge bending of the hand-calcs page, E·w/r·√(3/(1 − ν²))
  const ring = edgeRing(t);
  const at0 = ring(0);
  assert.ok(Math.abs(at0.w[0]) < 1e-9 && Math.abs(at0.w[1]) < 1e-9);
  const sb = (6 * D(t) * at0.w[2]) / (t * t);
  assert.ok(Math.abs(sb / (((E * edgeGrowth(t)) / r) * Math.sqrt(3 / (1 - nu * nu))) - 1) < 1e-6);
  const pkRing = edgePeak(ring).s;
  assert.ok(pkRing > Fty && Math.round(pkRing) === 1988, `${pkRing}`);
  // far from the ring the wall is free again
  assert.ok(Math.abs(ring(EDGE.xMax).w[0] / edgeGrowth(t) - 1) < 1e-3);
  // the land: growth, rotation, moment and shear are continuous at its end, and the peak is near the membrane stress
  const lf = edgeRing(land.t);
  const a = lf(land.L - 1e-9);
  const b = lf(land.L + 1e-9);
  assert.ok(Math.abs(a.w[0] - b.w[0]) < 1e-9 && Math.abs(a.w[1] - b.w[1]) < 1e-9);
  assert.ok(Math.abs(D(land.t) * a.w[2] - D(t) * b.w[2]) < 1e-6 && Math.abs(D(land.t) * a.w[3] - D(t) * b.w[3]) < 1e-6);
  assert.ok(edgePeak(lf).s < 1.05 * memb.inner, `${edgePeak(lf).s}`);
  // the dome: it grows less, the two meet halfway with no edge moment, and the peak is near the membrane stress
  const dm = edgeDome();
  assert.ok(Math.abs(dm(0).w[0] - (edgeGrowth(t) + edgeDomeGrowth()) / 2) < 1e-9);
  assert.ok(Math.abs(dm(0).w[2]) < 1e-12);
  assert.ok(edgePeak(dm).s < 1.05 * memb.inner);
  // the dome and the cylinder have one slope at the joint, in the theory and as drawn, and far from it the dome is free
  assert.ok(Math.abs((edgeDomeIn(1e-6) - edgeDomeIn(0)) / 1e-6 - dm(0).w[1]) < 1e-6);
  assert.ok(Math.abs(dm(0).w[0] - edgeDomeIn(200) - edgeDomeGrowth()) < 1e-6);
  for (const u of [0.5, 0.7, 1]) {
    const s = edge([1, 1, 1, u]);
    const pt = (d: unknown, i: number) => String(d).slice(1).split(' L')[i].split(',').map(Number);
    const [d0, w0, w1] = [pt(s.domeO.d, 0), pt(s.wallO.d, 0), pt(s.wallO.d, 1)];
    const ty = +String(s.dome.transform).match(/ (-?[\d.]+)\)/)![1];
    assert.ok(Math.abs(d0[0] - w0[0]) < 0.02 && Math.abs(d0[1] + ty - w0[1]) < 0.03, `the outer surfaces meet, ${u}`);
    const d1 = pt(s.domeO.d, 1);
    assert.ok(Math.abs((d1[1] - d0[1]) / (d1[0] - d0[0]) - (w1[1] - w0[1]) / (w1[0] - w0[0])) < 0.05, `one slope at the joint, ${u}`);
  }
  assert.equal(edge([1, 1, 0, 0]).rd.text, 'p = 10.0 MPa · peak 1988 MPa');
  assert.equal(edge([1, 1, 1, 1]).rd.text, `p = 10.0 MPa · peak ${Math.round(edgePeak(dm).s)} MPa`);
});

test('leak: the decay test of the worked example, the temperature correction, and the hold that can pass the joint', () => {
  const r10 = leakResult(LEAK.hold);
  // the page: 150 Pa and 0.05 K in 600 s give 3.0e-5 without the correction, and 2.6e-6 ± 1.6e-5 with it
  assert.ok(Math.abs(leakP(LEAK.hold).total + LEAK.drop) < 1e-9);
  assert.ok(Math.abs(leakGas(LEAK.hold) + LEAK.cool) < 1e-12);
  assert.ok(Math.abs(leakP(LEAK.hold).thermal + 136.7) < 0.1);
  assert.equal(r10.raw.toExponential(1), '3.0e-5');
  assert.equal(r10.q.toExponential(1), '2.6e-6');
  assert.equal(r10.dq.toExponential(1), '1.6e-5');
  assert.ok(r10.q + r10.dq > LEAK.allow && r10.q - r10.dq < LEAK.allow);
  // the uncertainty falls as 1/t: half the allowable after 33 minutes, and the joint passes
  const r33 = leakResult(LEAK.long);
  assert.ok(Math.abs(r33.dq * LEAK.long - r10.dq * LEAK.hold) < 1e-15);
  assert.ok(Math.abs(r33.dq / LEAK.allow - 0.5) < 0.02);
  assert.ok(Math.abs(r33.q - r10.q) < 1e-12 && r33.q + r33.dq < LEAK.allow);
  // the soak: a large fall with no leak, and none left at the start of the hold
  assert.ok(leakP(-LEAK.soak).total > 10000);
  assert.ok(Math.abs(leakP(0).total) < 1e-9);
  assert.equal(leakAllowDrop(LEAK.hold).toFixed(1), '50.7');
  const end = leak([1, 1, 1, 1]);
  assert.equal(end.v1.text, 'inconclusive');
  assert.equal(end.v2.text, 'pass');
  assert.equal(end.l2.text, 'corrected, 33 min');
  assert.equal(leak([1, 1, 1, 0]).v2.text, 'inconclusive');
});

test('hardenability: carbon sets the hardness, alloying sets the depth, and each steel has a largest section', () => {
  const N = HARDEN.N;
  const [thin, thick, alloy] = HARDEN.cases.map((c) => hardenBar(c.d, c.s, c.q));
  assert.deepEqual(HARDEN.cases.map((c) => c.d), [12, 50, 50]);
  // the centre of the thin bar and of the 4340 bar passes before the drawn start curve; the centre of the thick bar crosses it
  const crosses = HARDEN.cases.map((c, i) => {
    const bar = [thin, thick, alloy][i];
    const pts = hardenCct().start.map(([lt, T]) => [lt + Math.log10(HARDEN.steel[c.s].tn), T]);
    const tip = pts[pts.length - 1][0] < pts[0][0] ? pts : [...pts].reverse();
    return bar.t.some((t, j) => {
      const T = bar.Tc[j];
      const q = tip.findIndex((pt, m) => m > 0 && (pt[1] - T) * (tip[m - 1][1] - T) <= 0);
      return t > 0 && q > 0 && Math.log10(t) > Math.max(tip[q][0], tip[q - 1][0]);
    });
  });
  assert.deepEqual(crosses, [false, true, false]);
  const big = hardenBar(HARDEN.dMax, 1, 1);
  // martensite of 0.4 % C is 35 + 50·C = 55 HRC, in both steels
  assert.equal(HARDEN.hrcM, 35 + 50 * 0.4);
  assert.ok(thin.f.every((f) => f < 0.01) && Math.round(thin.hrc[0]) === 55);
  // the thick bar of the same steel: a soft core and a hard surface, and the hardness rises from the centre out
  assert.ok(thick.hrc[0] < 30 && thick.hrc[N] > 50, `${thick.hrc[0]} ${thick.hrc[N]}`);
  for (let i = 1; i <= N; i++) assert.ok(thick.hrc[i] >= thick.hrc[i - 1] - 1e-9);
  // 4340 in oil: the same bar hardens through; a 160 mm bar does not
  assert.ok(alloy.f[0] < 0.1 && Math.round(alloy.hrc[0]) >= 54);
  assert.ok(big.f[0] > 0.3 && big.hrc[0] < 50);
  assert.ok(thick.tEnd > thin.tEnd && big.tEnd > alloy.tEnd);
  // the additivity rule: nothing changes below I = 1, all of it at I = 10
  assert.equal(hardenFrac(0.99), 0);
  assert.equal(hardenFrac(10), 1);
  // on continuous cooling the change starts later and lower than at the nose of the isothermal curve
  const nose = hardenCct().start.reduce((m, pt) => (pt[0] < m[0] ? pt : m));
  assert.ok(nose[0] > 0 && nose[1] < HARDEN.Tn);
  assert.equal(harden([1, 1, 1, 1]).hc.text, `centre ${Math.round(big.hrc[0])} HRC · surface ${Math.round(big.hrc[N])} HRC`);
  assert.equal(harden([1, 1, 0, 0]).hc.text, `centre ${Math.round(thick.hrc[0])} HRC · surface ${Math.round(thick.hrc[N])} HRC`);
});

test('head: a flatter head raises the crown stress, and past √2:1 its knuckle is in hoop compression', () => {
  const { a, t, p } = HEAD;
  const pat = (p * a) / t;
  // a hemisphere: pa/2t in both directions at every point
  for (const phi of [0, 0.4, 0.9, Math.PI / 2]) {
    const h = headAt(1, phi);
    assert.ok(Math.abs(h.sth - pat / 2) < 1e-9 && Math.abs(h.sphi - pat / 2) < 1e-9);
  }
  // the crown carries (a/b)·pa/2t; the equator carries pa/t·(1 − (a/b)²/2) in the hoop direction, zero at √2:1, and
  // the meridional stress there meets the axial stress of the cylinder
  for (const k of [Math.SQRT2, 2, 2.5]) {
    assert.ok(Math.abs(headAt(k, 0).sth - (k * pat) / 2) < 1e-6);
    assert.ok(Math.abs(headAt(k, Math.PI / 2).sth - pat * (1 - (k * k) / 2)) < 1e-6);
    assert.ok(Math.abs(headAt(k, Math.PI / 2).sphi - pat / 2) < 1e-9);
  }
  assert.ok(Math.abs(headAt(Math.SQRT2, Math.PI / 2).sth) < 1e-6);
  // the geometry: the equator at the radius of the cylinder, and the pole at the depth b on the axis
  assert.ok(Math.abs(headAt(2, Math.PI / 2).r - a) < 1e-9 && Math.abs(headAt(2, 0).z - a / 2) < 1e-9);
  // the growth: the knuckle of the 2:1 head moves in, and the gap at the junction is four times that of a hemisphere
  const gap = (k: number) => headCylGrowth() - headGrowth(k, Math.PI / 2);
  assert.ok(headGrowth(2, Math.PI / 2) < 0);
  assert.ok(Math.abs(gap(2) / gap(1) - 4) < 1e-9);
  assert.equal(head([1, 1, 1, 0]).rd.text, `a/b = 2.00 · crown +${Math.round(pat)} MPa · equator −${Math.round(pat)} MPa`);
  assert.equal(head([1, 1, 1, 1]).gapLab.text, `gap ${gap(2).toFixed(2)} mm`);
  // the crown moves out: a hemisphere grows the same in all directions, and a 2:1 head gets rounder
  assert.ok(Math.abs(headAxial(1, 400)[0] - headGrowth(1, Math.PI / 2)) < 1e-4);
  assert.ok(Math.abs(headAxial(2)[0] - 2.62) < 0.01 && Math.abs(headAxial(2, 2000)[0] - 2.617) < 1e-3);
  const x0 = (d: unknown) => +String(d).slice(1).split(',')[0];
  const end = head([1, 1, 1, 1]);
  assert.ok(Math.abs(x0(end.wall.d) - x0(end.gHead.d) - headAxial(2)[0] * HEAD.draw.amp) < 0.02, 'the crown moves out in the drawing');
});

test('sliver: the lateral offset of the CG grows as the bore burns open, peaks at web burnout and goes with the sliver', () => {
  const { web, burnout } = webOf(SLIVER.grain);
  const ig = sliverAt(0);
  const wo = sliverAt(web);
  // the worked example of the mass-properties page
  assert.ok(Math.abs(ig.motor + 0.0504) < 1e-4 && Math.abs(wo.motor + 2.264) < 1e-3 && Math.abs(wo.vehicle + 0.802) < 1e-3);
  assert.ok(Math.abs(wo.m - 0.833) < 1e-3 && Math.abs(wo.gy + 74.63) < 0.01);
  assert.ok(Math.abs(sliverAt(burnout).motor) < 1e-9);
  // the largest offset of the whole burn is at web burnout
  const pk = sliverCurve().reduce((m, q) => (Math.abs(q.motor) > Math.abs(m.motor) ? q : m));
  assert.equal(pk.y, web);
  // before the web burns through, the propellant's first moment is the hole's, with the other sign: −ρ·L·π·a²·e
  const { rho, L, a0, e } = SLIVER.grain;
  const s = sliverAt(50);
  assert.ok(Math.abs(s.m * s.gy + rho * 1e-9 * L * Math.PI * (a0 + 50) ** 2 * e) < 1e-9);
  assert.ok(Math.abs(wo.vehicle) < SLIVER.limit);
  assert.equal(sliver([1, 1, 1, 0]).rd.text, `${(100 * (1 - wo.m / ig.m)).toFixed(2)}% burned · motor 2.264 mm · vehicle 0.802 mm`);
});

test('datum shift: three holes fail in the fixed frame; the pattern moved within the room puts them all in their zones', () => {
  const res = shiftResult();
  assert.ok(Math.abs(shiftRoom() - 0.09) < 1e-9);
  assert.equal(res.failsFixed, 3);
  assert.deepEqual(res.fixed.map((h, i) => (h.pos > h.allowed ? i : -1)).filter((i) => i >= 0), SHIFT_NAMED);
  assert.ok(Math.hypot(...res.shifted.s) <= shiftRoom() / 2 + 1e-9);
  assert.ok(res.shifted.worst < 0.88);
  // the target shows the deviation over the radius of the zone: the same ratio as the check
  const d = shiftDot(9, 0, 0);
  assert.ok(Math.abs(Math.hypot(d.nx, d.ny) - res.fixed[9].pos / res.fixed[9].allowed) < 1e-12);
  // the shared data is the CMM report of the calculator and of the datums tests
  assert.equal(CLOSURE_HOLES.length, 30);
  assert.deepEqual(CLOSURE_HOLES[7], { dx: 0.261, dy: 0.042, size: 11.02 });
  assert.deepEqual(CLOSURE_HOLES[29], { dx: 0.126, dy: -0.091, size: 11.02 });
  assert.equal(shift([1, 1, 1, 1]).rd.text, 'the part moves (−0.042, 0.015) mm · 0 of 30 outside · worst 87 %');
  // the readout gives the move that the drawing shows: the end view and the dots both move left and up
  assert.match(String(shift([1, 1, 1, 1]).part.transform), /^translate\(-[\d.]+ -[\d.]+\)$/);
  assert.ok(num(shift([1, 1, 1, 1]).d9.cx) < num(shift([1, 0, 0, 0]).d9.cx) && num(shift([1, 1, 1, 1]).d9.cy) < num(shift([1, 0, 0, 0]).d9.cy));
  assert.equal(shift([1, 0, 0, 0]).rd.text, 'held to the axis of the pilot · 3 of 30 outside · worst 103 %');
});

test('mkt: the hot store ages 44 % faster than its mean; the MKT and the lives of the worked example', () => {
  const m = mktModel();
  assert.ok(Math.abs(m.ea - 79.2) < 0.05);
  assert.equal(m.mean, 23.5);
  assert.equal(m.mkt.toFixed(1), '26.9');
  assert.ok(m.mkt >= m.mean);
  // the MKT is the constant temperature with the same total ageing: its rate is the mean of the rates
  const B = (m.ea * 1000) / R;
  assert.ok(Math.abs(Math.exp(B * (1 / kelvin(m.mean) - 1 / kelvin(m.mkt))) - m.total) < 1e-9);
  assert.equal(Math.round(m.hotCold), 16);
  assert.equal(m.lifeMkt.toFixed(1), '18.9');
  assert.equal(m.lifeMean.toFixed(1), '27.2');
  assert.equal(Math.round(100 * (m.lifeMean / m.lifeMkt - 1)), 44);
  // the ageing of one day, added up reading by reading
  assert.ok(Math.abs(mktAgeing(24) - m.total) < 1e-12);
  assert.ok(Math.abs(mktAgeing(12) - (m.rates[0] + m.rates[1] + m.rates[2] + m.rates[3]) / 8) < 1e-12);
  assert.equal(mkt([1, 1, 1, 1]).rd.text, 'MKT 26.9 °C · life 18.9 years, not 27.2');
  assert.equal(mkt([1, 1, 1, 0]).rd.text, 'one day: 1.44 days of the mean store, 44 % more');
  assert.equal(mkt([1, 1, 0, 0]).rd.text, '1 h at 38 °C ages as much as 16 h at 12 °C');
});

test('lay: the radial trace passes the face; a radial scratch moves Rt, not Ra, and it lets the gas through', () => {
  const md = layModel();
  // the worked example: a feed of 0.08 mm/rev and a 0.8 mm nose give the kinematic Ra 0.0321 f²/r
  assert.equal(md.across.Ra.toFixed(2), '0.26');
  assert.ok(Math.abs(md.across.Ra - turnedRoughness(LAY.feed, LAY.nose).Ra) < 0.01);
  assert.ok(md.across.Ra < LAY.limit);
  // along the lay, the trace reads much too low
  assert.ok(md.along.Ra < md.across.Ra / 5);
  // the scratch: Rt shows it, and Ra stays far below the limit
  assert.ok(md.scratched.Rt > 4 * md.across.Rt);
  assert.ok(md.scratched.Ra < LAY.limit / 2);
  assert.ok(Math.min(...md.scratched.z) < -0.8 * LAY.scratch.depth);
  const s = lay([1, 1, 1, 1]);
  assert.equal(s.rd.text, `along the lay: Ra ${md.scratched.Ra.toFixed(2)} µm · Rt ${md.scratched.Rt.toFixed(1)} µm`);
  assert.equal(lay([1, 0, 0, 0]).rd.text, 'Ra 0.26 µm · Rt 1.2 µm · limit Ra 0.4: pass');
  // the gas stays inside the O-ring in step 2, and goes along the scratch in steps 3 and 4
  const inner = LAY.sq.y0 - LAY.band[0] * LAY.sq.k;
  const s2 = lay([1, 1, 0, 0]);
  for (let i = 0; i < LAY_DOTS; i++) {
    assert.ok(num(s2[`gd${i}`].cy) > inner, `dot ${i} stays inside the O-ring`);
    assert.equal(num(s[`gd${i}`].cx), LAY.sq.x0 + LAY.scratch.at * LAY.sq.k);
  }
});

test('grid: a gauge in the gradient at a stiff ring reads the mean over its grid, well below the model peak', () => {
  const peak = gridStrain(0);
  assert.ok(Math.abs(peak + 203.3) < 0.1);
  // far from the ring and the land, the membrane strain of the 1.37 mm wall: (pr/t)(1/2 − ν)/E
  const { r, t, nu, E } = EDGE;
  assert.ok(Math.abs(gridStrain(150) - ((r / t) * (0.5 - nu) * 1e6) / E) < 1);
  // Simpson's rule agrees with a fine trapezoid sum
  let tz = 0;
  for (let i = 0; i <= 4000; i++) tz += (i === 0 || i === 4000 ? 0.5 : 1) * gridStrain(1 + (6.4 * i) / 4000);
  assert.ok(Math.abs(gridRead(1, 7.4) - tz / 4000) < 1e-3);
  const r1 = gridRead(GRID.gap, GRID.gap + GRID.long);
  const r2 = gridRead(GRID.gap + GRID.move, GRID.gap + GRID.move + GRID.long);
  const r3 = gridRead(GRID.gap, GRID.gap + GRID.short);
  assert.ok(Math.abs(r1) < Math.abs(r3) && Math.abs(r3) < Math.abs(peak) && Math.abs(r2) < Math.abs(r1));
  assert.equal((r1 / peak).toFixed(2), '0.51');
  assert.equal(grid([1, 1, 0, 0]).rd.text, '6.4 mm grid at 1.0–7.4 mm · reads −104 · test/model 0.51');
  assert.equal(grid([1, 1, 1, 0]).rd.text, '3.2 mm grid at 1.0–4.2 mm · reads −137 · test/model 0.67');
  assert.equal(grid([1, 1, 1, 1]).rd.text, 'gauge −104 · model over the grid −104 · test/model 1.00');
  assert.equal(ggNum(-0.4), '0');
  assert.equal(ggNum(-3.6), '−4');
});

test('allow: about one programme in twenty overstates the B-basis, and thirty tests raise it by about 13 MPa', () => {
  const { p10, sets } = allowModel();
  const [s5, s30] = sets;
  assert.ok(Math.abs(p10 - 448.47) < 0.01);
  // the factors of the table on the page
  assert.ok(Math.abs(s5.k - 3.407) < 0.003 && Math.abs(s30.k - 1.778) < 0.003);
  assert.ok(s5.runs.length === ALLOW.runs && s5.runs.every((q) => q.xs.length === 5) && s30.runs.every((q) => q.xs.length === 30));
  // each basis value is x̄ − k·s of its own coupons
  const q = s5.runs[3];
  const st = sampleStats(q.xs);
  assert.ok(Math.abs(q.basis - (st.mean - s5.k * st.sd)) < 1e-9);
  assert.equal(s5.above, 1);
  assert.equal(s30.above, 1);
  // the expected basis value is μ − k·c4·σ
  assert.ok(Math.abs(alC4(5) - 0.94) < 1e-4 && Math.abs(alC4(30) - 0.99142) < 1e-4);
  assert.ok(Math.abs(s30.expect - s5.expect - 13) < 0.1);
  assert.ok(Math.abs(s5.meanBasis - s5.expect) < 1 && Math.abs(s30.meanBasis - s30.expect) < 0.5);
  // many programmes of 5: the share above the true 10th percentile is the 5 % of the confidence
  let seed = 7;
  const uni = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const nrm = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, uni()))) * Math.cos(2 * Math.PI * uni());
  const k5 = toleranceFactor(5, 0.9);
  let over = 0;
  for (let i = 0; i < 4000; i++) {
    const s = sampleStats(Array.from({ length: 5 }, () => ALLOW.mu + ALLOW.sd * nrm()));
    if (s.mean - k5 * s.sd > p10) over++;
  }
  assert.ok(Math.abs(over / 4000 - 0.05) < 0.012, `share above ${over / 4000}`);
  assert.equal(allow([1, 0, 0, 0]).rd.text, `B-basis = x̄ − 3.41 s = ${s5.runs[0].basis.toFixed(1)} MPa`);
  assert.equal(allow([1, 1, 1, 1]).rd.text, `mean basis ${s5.meanBasis.toFixed(1)} → ${s30.meanBasis.toFixed(1)} MPa with 25 more tests`);
});

test('over-ageing: the strength rises while the precipitates are cut, peaks, and falls when they are bowed round', () => {
  const { tPeak, t73 } = overModel();
  assert.ok(tPeak > 20 && tPeak < 28);
  const pk = overAt(tPeak);
  assert.ok(Math.abs(pk.s - 100) < 1e-6);
  assert.ok(overAt(3).s < overAt(10).s && overAt(10).s < pk.s && overAt(200).s < pk.s && overAt(1000).s < overAt(200).s);
  // before the peak the smaller stress is to cut; past T73 it is to bow round
  const a3 = overAt(3);
  const a73 = overAt(t73);
  assert.ok(a3.dCut < a3.dOro && a73.dOro < a73.dCut);
  assert.ok(Math.abs(a73.s - OVER.s73) < 1e-6 && t73 > 3 * tPeak);
  // at full fraction, the stress to bow round falls as 1/r
  const b1 = overAt(500);
  const b2 = overAt(1000);
  assert.ok(Math.abs(b1.dOro / b2.dOro - (b2.r / b1.r) * Math.sqrt(b1.f / b2.f)) < 1e-9);
  // coarsening: fewer precipitates in the row
  const count = (t: number) => overParticles(t).filter((q) => q.v > 0.5).length;
  assert.ok(count(0.01) === 0 && count(3) > count(tPeak) && count(tPeak) > count(t73));
  // the dislocation cuts in step 2 and leaves loops in step 4
  const on = (s: Record<string, Record<string, unknown>>, pre: string) => Object.keys(s).filter((k) => k.startsWith(pre) && s[k].opacity === 1).length;
  const s2 = overage([1, 1, 0, 0]);
  const s4 = overage([1, 1, 1, 1]);
  assert.ok(on(s2, 'sh') > 0 && on(s2, 'lp') === 0 && on(s4, 'lp') > 0 && on(s4, 'sh') === 0);
  assert.equal(overage([1, 0, 0, 0]).rd.text, 'quenched · strength 33% of the peak');
  // each step ends with a dislocation held at the row: a shallow bow, a deeper one at the peak, the deepest at T73
  const bow = (q: number[]) => Math.max(...[...String(overage(q).disl.d).matchAll(/A([\d.]+),[\d.]+ 0 0 1/g)].map((m) => 1 / Number(m[1])));
  assert.ok(bow([1, 1, 0, 0]) < bow([1, 1, 1, 0]) && bow([1, 1, 1, 1]) > 0);
  for (const q of [[1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]]) assert.equal(num(overage(q).disl.opacity), 1);
});

test('guard: simple acceptance passes bad bores, guarded acceptance stops them at the cost of good ones', () => {
  const U = 2 * GUARD.uc;
  // the worked example of the page, centred at 31.5 µm
  const cs = guardCount(GUARD.centre, 0, 63);
  const cg = guardCount(GUARD.centre, U, 63 - U);
  assert.equal(Math.round(cs.risk.pfa * 1e6), 119);
  assert.equal(Math.round(cg.risk.pfa * 1e6), 3);
  assert.equal((100 * cg.risk.pfr).toFixed(2), '0.47');
  // the drifted process
  const s = guardCount(GUARD.drift, 0, 63);
  const g = guardCount(GUARD.drift, U, 63 - U);
  assert.ok(s.fa > 0 && g.fa === 0 && g.fr > s.fr && g.risk.pfa < s.risk.pfa / 10 && g.risk.pfr > s.risk.pfr);
  assert.equal(s.okA + s.fr + s.fa + s.badR, GUARD.n);
  assert.ok(Math.abs(s.fa / GUARD.n - s.risk.pfa) < 0.01 && Math.abs(g.fr / GUARD.n - g.risk.pfr) < 0.03);
  // the gauge error does not depend on where the process is
  const a = guardParts(GUARD.drift);
  const b = guardParts(GUARD.centre);
  assert.ok(Math.abs(a[17].y - a[17].x - (b[17].y - b[17].x)) < 1e-12);
  assert.equal(gbRisk(0.0001191), '119 ppm');
  assert.equal(gbRisk(0.0472), '4.72%');
  assert.equal(guard([1, 1, 1, 1]).rd.text, 'process at 31.5 µm · false accept 3 ppm · false reject 0.47%');
});

test('hot and cold motors: the MEOP worked example, the same impulse, and MEOP from the hot peak', () => {
  const m = hotColdModel();
  const { inp } = HOTCOLD;
  // the worked example of the propellant page
  assert.equal(m.pHot.toFixed(2), '9.53');
  assert.equal(m.pCold.toFixed(2), '7.80');
  assert.equal(m.meop.toFixed(2), '10.02');
  assert.equal(m.pMin.toFixed(2), '7.41');
  assert.equal((100 * (1 - m.burnTimeHot)).toFixed(1), '7.7');
  assert.equal((100 * (m.burnTimeCold - 1)).toFixed(1), '12.7');
  assert.equal(Math.round((100 * (m.pHot - inp.pNom)) / (m.meop - inp.pNom)), 60);
  // the traces: the nominal peak is the nominal pressure; every trace has the same area
  const [cold, nom, hot] = [inp.tCold, inp.tRef, inp.tHot].map(hcBurn);
  assert.ok(Math.abs(nom.peak - inp.pNom) < 1e-9 && Math.abs(hot.peak - m.pHot) < 1e-9);
  assert.ok(Math.abs(hot.impulse - nom.impulse) < 1e-9 && Math.abs(cold.impulse - nom.impulse) < 1e-9);
  assert.ok(Math.abs(hot.time / nom.time - m.burnTimeHot) < 1e-12);
  // pressure and time scale together: the hot trace at its own time is the nominal one, scaled
  const f = m.pHot / inp.pNom;
  assert.ok(Math.abs(hcPressure(inp.tHot, 3 / f) - f * hcPressure(inp.tRef, 3)) < 1e-9);
  assert.equal(hotcold([1, 1, 1, 1]).rd.text, 'MEOP 10.02 MPa · the hot day is 60% of the margin');
  // each trace is drawn to its own burn time
  const endX = (d: unknown) => Number(String(d).split('L').pop()!.split(',')[0]);
  const x = (t: number) => HOTCOLD.plot.x0 + (t / HOTCOLD.plot.tMax) * (HOTCOLD.plot.x1 - HOTCOLD.plot.x0);
  const all = hotcold([1, 1, 1, 1]);
  for (const [key, b] of [['nomLine', nom], ['hotLine', hot], ['coldLine', cold]] as const) assert.ok(Math.abs(endX(all[key].d) - x(b.time)) < 0.02, key);
});

test('felicity: a sound case is quiet to its previous maximum, a damaged one makes noise from 80 % and in the hold', () => {
  const { good, bad } = felHits();
  const { tl } = FEL;
  // the first load makes noise from the onset, in both cases
  const first = (h: { tau: number }[]) => h.filter((x) => x.tau < tl.up1)[0].tau;
  assert.ok(Math.abs(felLoad(first(good)) - FEL.onset1) < 0.01);
  // Kaiser: no hit from the sound case on the second load or in its hold
  assert.equal(good.filter((x) => x.tau > tl.up2).length, 0);
  assert.equal(felRatio(false), 1);
  // Felicity: the damaged case starts at 80 % of the previous maximum, and keeps making noise in the hold
  assert.ok(Math.abs(felRatio(true) - FEL.felicity) < 0.005);
  assert.ok(bad.filter((x) => x.tau > tl.top2).length > 20);
  assert.ok(good.every((x) => x.amp > 0 && x.amp <= 1) && bad.every((x) => x.amp > 0 && x.amp <= 1));
  assert.equal(felicity([1, 1, 1, 0]).rd.text, 'noise from 80%: Felicity ratio 0.80');
});

test('port: the leak check puts the primary on the chamber-side wall, the plug keeps it there, ignition moves it across', () => {
  const { a, g1, g2 } = PORT;
  const at = (p: number[]) => portStage(p);
  assert.deepEqual([at([1, 0, 0, 0]).pos1, at([1, 0, 0, 0]).pos2], [0, 0]);
  const test = at([1, 1, 0, 0]);
  assert.deepEqual([test.pos1, test.pos2], [-1, 1]);
  // on the chamber-side wall: the ring touches the wall nearest the chamber
  assert.equal(portRing(g1, -1).cx - a, g1[0]);
  assert.equal(portRing(g2, 1).cx + a, g2[1]);
  // plugged: still on the wrong wall, the test gas gone
  const plugged = at([1, 1, 1, 0]);
  assert.deepEqual([plugged.pos1, plugged.test, plugged.plug], [-1, 0, 1]);
  // ignition: across the groove, and the blow-by only while it travels
  const end = at([1, 1, 1, 1]);
  assert.deepEqual([end.pos1, end.blow], [1, 0]);
  assert.ok(at([1, 1, 1, 0.4]).blow > 0);
  assert.equal(port([1, 1, 1, 1]).rd.text, 'the primary is pressed into the gap: it seals');
});

test('truess: true stress is σ(1 + ε) to necking, the card runs from 1394 to 1596 MPa, and the curves part after it', () => {
  const { E, Fty, Ftu, eu, ef } = TRUESS;
  const m = trueModel();
  assert.ok(Math.abs(m.n - 64.87) < 0.01);
  // the fit goes through the 0.2 % yield and the ultimate at the uniform elongation
  assert.ok(Math.abs(tsEng(Fty / E + 0.002) - Fty) < 0.5);
  assert.ok(Math.abs(tsEng(eu) - Ftu) < 0.5);
  for (const e of [0.002, 0.01, 0.03, eu]) assert.ok(Math.abs(tsTrue(e) - tsEng(e) * (1 + e)) < 1e-9);
  const first = m.table[0];
  const last = m.table[m.table.length - 1];
  assert.deepEqual([first.trueStress.toFixed(0), first.truePlastic, last.trueStress.toFixed(0), (100 * last.truePlastic).toFixed(2)], ['1394', 0, '1596', '4.10']);
  // the curves agree at the necking point, then the load falls while the true stress in the neck rises (schematic)
  assert.ok(Math.abs(tsTrue(eu + 1e-9) - Ftu * (1 + eu)) < 0.01);
  assert.ok(tsEng(ef) < tsEng(0.06) && tsEng(0.06) < tsEng(eu));
  assert.ok(tsTrue(ef) > tsTrue(0.06) && tsTrue(0.06) > tsTrue(eu));
  assert.equal(truess([1, 1, 1, 1]).rd.text, 'card: 1394 MPa at 0 to 1596 MPa at 4.10% plastic');
  assert.equal(truess([1, 0.5, 0, 0]).trueDot.opacity, 1);
  assert.equal(truess([1, 1, 1, 0.5]).trueDot.opacity, 0);
});

test('stand: 187.5 kN/mm, 171 Hz to 319 Hz, the ringing of the page formula, and 1.13 kN of weight', () => {
  const fir = standFiring();
  assert.ok(Math.abs(standK() - 187.5) < 1e-9);
  assert.equal(standFn(0).toFixed(0), '171');
  assert.equal(standFn(fir.mass).toFixed(0), '319');
  assert.ok(Math.abs(fir.mass - 115.2) < 0.05);
  // the undamped response after the rise rings about the step by the amount of the formula of the page
  const fn = standFn(0);
  for (const [tr, pct] of [[STAND.tr, '1.5'], [STAND.trFast, '14.6']] as const) {
    let peak = 0;
    for (let i = 0; i <= 2000; i++) {
      const t = tr + (2 / fn) * (i / 2000);
      peak = Math.max(peak, Math.abs(standRing(t, tr, 1) - 1));
    }
    assert.ok(Math.abs(peak - rampOvershoot(fn, tr)) < 1e-4, `tr ${tr}: ${peak}`);
    assert.equal((100 * peak).toFixed(1), pct);
  }
  // before the rise there is no force, and during it the force follows the ramp on average
  assert.equal(standRing(0, STAND.tr, 1), 0);
  const w = fir.mass * 9.80665e-3;
  assert.equal(w.toFixed(2), '1.13');
  assert.equal(((100 * w) / fir.Fmax).toFixed(1), '5.1');
  // the burned mass rises from zero to the propellant mass
  assert.equal(fir.burned[0], 0);
  assert.ok(Math.abs(fir.burned[fir.burned.length - 1] - fir.mass) < 1e-9);
  assert.equal(stand([1, 1, 1, 0]).rd.text, 'the weight falls by 1.13 kN: 5.1% of the peak thrust');
  assert.equal(stand([1, 0, 0, 0]).rd.text, '187.5 kN/mm · 161.8 kg · fn 171 Hz, 319 Hz at burnout');
  // step 4: one name for the thrust line at a time, and the vertical reading stays visible under its label
  for (let u = 0; u <= 1; u += 0.01) { const s = stand([1, 1, 1, u]); assert.ok(num(s.thrLab.opacity) === 0 || num(s.corrLab.opacity) === 0); assert.ok(num(s.vertLine.opacity) >= 0.5); }
});

test('flaws: the worked example of the page, and the three columns burn to their own stops', () => {
  const m = flawsModel();
  const v = flawsVoids();
  assert.equal(v.dA.toFixed(0), '785');
  assert.equal((100 * v.share).toFixed(2), '0.16');
  assert.equal((100 * v.rise).toFixed(2), '0.25');
  assert.equal(m.voids.exposure[0].toFixed(2), '0.58');
  assert.equal((100 * (m.crack.ign / m.crack.ign0 - 1)).toFixed(2), '0.49');
  assert.equal(FLAWS.crackMS.toFixed(2), '-0.71');
  assert.deepEqual([m.unbond.ign0.toFixed(2), m.unbond.ign.toFixed(2), m.unbond.peak.toFixed(2), m.unbond.exposure[0].toFixed(1)], ['1.62', '2.01', '8.13', '14.7']);
  assert.deepEqual(flawsWeb([1, 0, 0, 0]), [97, 0, 0]);
  assert.deepEqual(flawsWeb([1, 1, 1, 1]), [97, 40, 60]);
  // the trough of the crack: the tip leads the front by c, and it meets the front where the circle round the tip does
  const trough = String(flaws([1, 1, 0, 0]).cFront.d).slice(1).split(' L').map((q) => q.split(',').map(Number));
  const mid = FLAWS.cols[1] + FLAWS.w / 2;
  assert.ok(Math.abs(Math.max(...trough.map((q) => q[1])) - (FLAWS.top + 45 * FLAWS.k)) < 0.05);
  const half = Math.max(...trough.filter((q) => q[1] > FLAWS.top + 40 * FLAWS.k + 0.05).map((q) => q[0])) - mid;
  assert.ok(Math.abs(half - FLAWS.k * Math.sqrt(2 * 40 * 5 - 5 * 5)) < 1.5);
  // the web only grows: no column burns backwards
  let prev = [0, 0, 0];
  for (let i = 0; i <= 400; i++) {
    const x = (4 * i) / 400;
    const p = [0, 1, 2, 3].map((k) => Math.max(0, Math.min(1, x - k)));
    const now = flawsWeb(p);
    now.forEach((wv, j) => assert.ok(wv >= prev[j] - 1e-9));
    prev = now;
  }
  const end = flaws([1, 1, 1, 1]);
  // the voids are open, their bumps touch the insulation; the crack has not reached it; the unbond slice has gone
  assert.deepEqual([end.void0.opacity, end.vIns.opacity, end.cIns.opacity, end.uIns.opacity, end.slice.opacity, end.uFront.opacity], [0, 1, 0, 1, 1, 0]);
  // a void stays closed until the front reaches it, then opens
  assert.ok(flawsWeb([0.1, 0, 0, 0])[0] < v.open && flaws([0.1, 0, 0, 0]).void1.opacity === 1);
  assert.equal(flaws([1, 0, 0, 0]).void1.opacity, 0);
  assert.ok(flaws([1, 1, 0, 0]).rd.text.endsWith('MS −0.71'));
  assert.equal(end.rd.text, 'voids: accept · crack: reject (structure) · unbond: reject (insulation)');
});

test('torq: one torque gives a band of preloads, and the copied sizes match the bolts library', () => {
  const M10 = THREADS.find((q) => q.name === 'M10')!;
  assert.ok(TORQ.thread.d === M10.d && TORQ.thread.P === M10.P && Math.abs(TORQ.thread.d2 - M10.d2) < 1e-6 && Math.abs(TORQ.thread.As - M10.As) < 1e-6);
  const kb = boltStiffness(M10, 205000, 24, 16);
  const km = memberStiffness(10, 15, 24, 205000);
  assert.ok(Math.abs(TORQ.phi - kb / (kb + km)) < 1e-4);
  for (const [mt, mh] of [[0.12, 0.12], [0.1, 0.14], [0.16, 0.09]]) {
    assert.ok(Math.abs(tqPreload(60000, mt, mh).F - torquePreload(60000, M10, mt, mh, 15, 11).F) < 1e-9);
  }
  // the worked example of the page
  const md = torqModel();
  assert.equal(md.nom.toFixed(1), '36.5');
  assert.equal(Math.round(100 * md.split.pitch), 15);
  assert.equal(md.lo.toFixed(1), '27.4');
  assert.equal(md.hi.toFixed(1), '45.6');
  assert.equal(md.msSep.toFixed(2), '0.51');
  assert.equal(md.msYld.toFixed(2), '0.30');
  // bolt 1 is nominal, every bolt of the draw is inside the band, and more friction gives less preload
  const Fs = Array.from({ length: TORQ.n }, (_, i) => torqF(i));
  assert.ok(Math.abs(Fs[0] - md.nom) < 1e-9);
  assert.ok(Fs.every((F) => F > md.lo && F < md.hi));
  assert.ok(Fs.every((F, i) => torqF(i, 1, TORQ.muDry - TORQ.mu) < F));
  assert.equal(torq([1, 1, 1, 0]).rd.text, 'band 27.4 to 45.6 kN · separation MS +0.51 · yield MS +0.30');
});

test('girth: the worked example shrinks 1.6 mm per weld, and the drawing moves the flange by that much', () => {
  const { aw, s } = girthModel();
  assert.equal(aw.toFixed(0), '88');
  assert.equal(s.toFixed(1), '1.6');
  assert.equal((GIRTH.welds * s).toFixed(1), '3.1');
  // the hub after cooling is the hub before, moved toward the tube by s at the scale of the section
  const pts = (d: string) => [...d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const a = pts(girthHub(0));
  const b = pts(girthHub(s * GIRTH.k));
  assert.equal(a.length, b.length);
  a.forEach(([x, y], i) => assert.ok(Math.abs(b[i][0] - (x - s * GIRTH.k)) < 0.011 && b[i][1] === y));
  assert.equal(girth([1, 1, 1, 1]).rd.text, 'two girth welds: 3.1 mm shorter · cut the tube long');
});

test('rays: a planar flaw shows only when the beam runs near it, and the side wall of a 60° groove is 30° off', () => {
  assert.equal(raysContrast(0).toFixed(0), '25');
  assert.ok(raysContrast(RAYS.bevel) < 100 * RAYS.sens);
  assert.ok(Math.abs(raysContrast(raysLimit()) - 100 * RAYS.sens) < 1e-9);
  assert.equal(raysLimit().toFixed(1), '24.6');
  assert.equal(raysLimit(RAYS.wTight).toFixed(1), '2.4');
  // the flaws lie on the side walls: a beam at +30° runs along the left one, at −30° along the right one
  const L = raysFlaw(-1);
  const R = raysFlaw(1);
  assert.ok(Math.abs((Math.atan2(L.x2 - L.x1, L.y2 - L.y1) * 180) / Math.PI - 30) < 1e-9);
  assert.ok(Math.abs((Math.atan2(R.x2 - R.x1, R.y2 - R.y1) * 180) / Math.PI + 30) < 1e-9);
  assert.equal(rays([1, 0, 0, 0]).seen.text, 'seen');
  assert.equal(rays([1, 1, 0, 0]).seen.text, 'not seen');
  assert.equal(rays([1, 1, 1, 1]).seen.text, 'seen');
  // as the beam swings across the side wall, the tight crack shows only for a moment
  let shown = 0;
  for (let i = 0; i <= 100; i++) if (rays([1, 1, i / 100, 0]).seen.text === 'seen') shown++;
  assert.ok(shown > 0 && shown < 25, `shown ${shown}`);
});

test('share: the first of seven threads carries 38 %, a longer nut does not change that, and at stripping all share', () => {
  const s7 = threadLoads(7, 1).f;
  assert.equal((100 * s7[0]).toFixed(1), '38.0');
  assert.ok(s7[6] < 0.05, 'the seventh thread carries almost nothing');
  assert.ok(Math.abs(s7.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  // elastic: the shares do not depend on the load
  threadLoads(7, 3.7).f.forEach((f, i) => assert.ok(Math.abs(f / 3.7 - s7[i]) < 1e-9));
  const s12 = threadLoads(12, 1).f;
  assert.equal((100 * s12[0]).toFixed(1), '37.9');
  assert.equal((100 * s12.slice(7).reduce((a, b) => a + b, 0)).toFixed(1), '3.5');
  // the first thread yields at 22 % of the stripping load of twelve threads
  assert.equal((100 / s12[0] / 12).toFixed(0), '22');
  // at the stripping load every thread carries the same load: the uniform shear of the formula of the page
  threadLoads(12, 12, 1).f.forEach((f) => assert.ok(f > 0.999));
  const end = share([1, 1, 1, 1]);
  assert.equal(end.rd.text, 'load 100% of the stripping load · 12 of 12 threads yielded');
  assert.equal(end.lab0.text, '8.3%');
  assert.equal(share([1, 1, 1, 0]).lab0.text, '38%');
  assert.equal(share([1, 1, 1, 0]).rd.text, '12 threads · thread 1: 37.9% of the load');
});

test('flap: the worked example of the bondlines page, and an end face that turns about the edge of the bond', () => {
  const m = flapModel();
  assert.equal((100 * m.eps).toFixed(2), '2.19');
  assert.equal(m.uEnd.toFixed(2), '3.55');
  assert.equal(m.len.toFixed(0), '163');
  assert.equal(m.tau.toFixed(3), '0.129');
  assert.equal(m.sigma.toFixed(2), '0.25');
  assert.equal((FLAP.kt * m.sigma).toFixed(2), '0.76');
  assert.equal((FLAP.kt * m.tau).toFixed(2), '0.39');
  assert.equal(m.msCyl.toFixed(2), '0.58');
  assert.equal(m.msT.toFixed(2), '-0.47');
  assert.equal(m.msS.toFixed(2), '-0.14');
  assert.equal(flap([1, 0.5, 0, 0]).rd.text, '−40 °C · end of the bond: MS −0.47 tension, −0.14 shear');
  // on the left the end face turns about the edge of the bond; on the right the flap opens and the whole end moves
  const pts = (d: string) => [...d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((x) => [Number(x[1]), Number(x[2])]);
  const warm = flap([0, 0, 0, 0]);
  const cold = flap([1, 1, 1, 1]);
  const [a0, b0] = pts(warm.endL.d as string);
  const [a1, b1] = pts(cold.endL.d as string);
  assert.deepEqual(a0, a1);
  assert.ok(Math.abs(b0[0] - b1[0] - FLAP.U) < 0.011);
  const [c0, d0] = pts(warm.endR.d as string);
  const [c1, d1] = pts(cold.endR.d as string);
  assert.ok(Math.abs(Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) - FLAP.G) < 0.02, 'the tip of the flap moves out by the gap');
  assert.ok(Math.abs(d0[0] - d1[0] - FLAP.U) < 0.011);
});

test('seat: the worked example of the sealing page, and a joint ring that the seal sets', () => {
  const W = seatWalls();
  assert.equal(W[2].toFixed(1), '16.3');
  assert.ok(seatSqueeze(SEAT.meop, W[0]) < 0);
  assert.equal(seatZero(W[0]).toFixed(1), '8.6');
  assert.equal(seatGap(SEAT.meop, W[0]).toFixed(2), '0.66');
  assert.equal(seatGap(SEAT.meop, W[1]).toFixed(3), '0.073');
  assert.equal((100 * seatSqueeze(SEAT.meop, W[1])).toFixed(1), '9.3');
  assert.ok(Math.abs(seatSqueeze(SEAT.meop, W[2]) - SEAT.floor) < 1e-9);
  assert.ok(seatSqueeze(SEAT.meop, SEAT.ring) > SEAT.floor);
  // to scale: at MEOP in the membrane the ring is round again, and the gas gets past it
  const m = seat([1, 0, 0, 0]);
  assert.ok(Math.abs(num(m.ring.ry) - (SEAT.cs * SEAT.px) / 2) < 0.011);
  assert.equal(m.sqLab.text, 'no squeeze');
  assert.equal(num(m.leak.opacity), 1);
  assert.equal(seat([1, 1, 0, 0]).sqLab.text, 'squeeze 9.3%');
  assert.equal(seat([1, 1, 1, 0]).sqLab.text, 'squeeze 10.0%');
  assert.equal(seat([1, 1, 1, 1]).rd.text, 'at MEOP: membrane 1095 MPa · joint ring 91 MPa');
});

test('insert: the graphite of the materials library, 18.9 MPa on the cold outside at 1.44 s, and a bore in compression', () => {
  const lib = JSON.parse(readFileSync(new URL('../src/data/materials.json', import.meta.url), 'utf8'));
  const g = lib.materials.find((x: { name: string }) => x.name === 'Bulk graphite (ATJ)');
  assert.equal(INSERT.k, g.k);
  assert.equal(INSERT.rho, 1000 * g.density);
  assert.ok(INSERT.cp > g.cp, 'a warm mean value: the library holds the room-temperature value'); assert.equal(INSERT.cp, 1000);
  // the one value that is not that of the library is named in the caption
  assert.match(readFileSync(new URL('../src/components/ThroatShock.astro', import.meta.url), 'utf8'), /Only the specific heat is a warm mean value, \{INSERT\.cp\} J\/kg·K/);
  assert.equal(INSERT.E, 1000 * g.E);
  // expansion and strength in the same direction, along the grain: the note of the library entry has both expansions, its text both strengths
  const note = JSON.parse(readFileSync(new URL('../src/data/matdetail.json', import.meta.url), 'utf8')).detail[g.name].note as string;
  assert.ok(note.includes(`${(INSERT.alpha * 1e6).toFixed(1)} µm/m·K along the grain and ${(INSERT.acrossGrain.alpha * 1e6).toFixed(1)} across it`), note);
  assert.equal(INSERT.ft, g.uts); assert.ok((g.spec as string).includes(`${INSERT.ft} MPa along the grain`) && (g.spec as string).includes(`${INSERT.acrossGrain.ft} MPa across it`));
  const m = insertModel();
  const n = m.r.length;
  assert.equal(m.peak.s.toFixed(1), '18.9');
  assert.equal(m.peak.t.toFixed(2), '1.44');
  assert.equal(((100 * m.peak.s) / INSERT.ft).toFixed(0), '70');
  assert.equal(((100 * m.peak.s * INSERT.acrossGrain.alpha) / INSERT.alpha / INSERT.acrossGrain.ft).toFixed(0), '131', 'cut the other way it is above its strength');
  assert.equal(Math.max(...m.sb), m.peak.s);
  assert.ok(m.sa.every((s) => s <= 0), 'the bore stays in compression');
  assert.equal(Math.min(...m.sa).toFixed(0), '-55');
  // at a surface the hoop stress is Eα/(1 − ν) times the mean temperature less the temperature there
  const K = (INSERT.E * INSERT.alpha) / (1 - INSERT.nu);
  const q = insertAt(m.peak.t);
  assert.ok(Math.abs(q.sg[n - 1] - K * (q.mean - q.T[n - 1])) < 0.05);
  assert.ok(Math.abs(q.sg[0] - K * (q.mean - q.T[0])) < 0.05);
  assert.equal(insertZero(q.sg, m.r).toFixed(0), '33');
  // the stresses balance across the wall: no net hoop force
  let f = 0;
  for (let i = 1; i < n; i++) f += ((q.sg[i] + q.sg[i - 1]) / 2) * (m.r[i] - m.r[i - 1]);
  assert.ok(Math.abs(f) < 0.5, `net ${f}`);
  assert.equal(insert([1, 0, 0, 0]).rd.text, '0.30 s · bore 1419 °C, −51 MPa · outside 21 °C, +8.8 MPa');
  assert.equal(insert([1, 1, 0, 0]).rd.text, '1.44 s · bore 1929 °C, −52 MPa · outside 273 °C, +18.9 MPa');
  assert.equal(insert([1, 1, 1, 1]).rd.text, 'the outside: 18.9 MPa at 1.44 s, 70% of the strength');
});

test('ptz: the fixed fasteners of the GD&T page, a bolt that touches the hole 7.5 mm above the face, and Ⓟ 24', () => {
  assert.equal((PTZ.F + PTZ.T + PTZ.T * (1 + (2 * PTZ.P) / PTZ.D)).toFixed(1), '12.6');
  assert.equal(ptzNoP().toFixed(2), '0.12');
  assert.equal(ptzTop(PTZ.T).toFixed(2), '1.05');
  assert.equal(ptzTouch().toFixed(1), '7.5');
  // with a projected zone the two zones share the clearance: T1 + T2 = H − F
  assert.ok(Math.abs(2 * PTZ.T - (PTZ.H - PTZ.F)) < 1e-12);
  const page = readFileSync(new URL('../src/content/docs/drawing/gdt.mdx', import.meta.url), 'utf8');
  for (const t of ['M10 bolts go in ⌀11.0', 'the 24 mm closure', 'projected tolerance zone 24 mm high', '15 mm of thread engagement', '⌀0.12', '⌀12.6']) assert.ok(page.includes(t), t);
  const s1 = ptz([1, 0, 0, 0]);
  assert.equal(s1.rd.text, 'axis at the thread end −0.25 mm, at the face +0.25 mm · zone ±0.25');
  assert.equal(num(s1.passLab.opacity), 1);
  assert.equal(num(s1.clash.opacity), 0);
  const s2 = ptz([1, 1, 0, 0]);
  assert.equal(s2.rd.text, 'at 24.0 mm: axis 1.05 mm off · room in the hole ±0.50');
  assert.equal(num(s2.clash.opacity), 1);
  assert.equal(num(s2.axOut.opacity), 1);
  assert.equal(num(s2.axOut.y1), ptzPlot.Y(ptzTouch()));
  assert.equal(num(s2.axOut.y2), ptzPlot.Y(PTZ.P));
  // the same hole fails the projected zone; a hole that passes it lets the bolt in, with the closure hole off the other way
  const s3 = ptz([1, 1, 0.3, 0]);
  assert.equal(num(s3.axOut.opacity), 1);
  const s4 = ptz([1, 1, 1, 1]);
  assert.equal(num(s4.clash.opacity), 0);
  assert.equal(num(s4.axOut.opacity), 0);
  assert.equal(s4.topLab.text, '0.25 mm');
  assert.equal(s4.rd.text, '⌀0.5 Ⓜ Ⓟ 24 · without Ⓟ: ⌀0.12 or ⌀12.6 holes');
});

test('pshock: the drop of the handling page, 103 g on the part at 80 Hz, and a soft mount that moves 28 mm', () => {
  const M = pshockModel();
  const { A, tau, fn, limit } = PSHOCK;
  // the calculation of the Shock response tab
  M.peaks.forEach((r, j) => assert.equal(r, halfSineResponse(fn[j], tau, 0)));
  assert.deepEqual(M.peaks.map((r) => (A * r).toFixed(0)), ['61', '103', '45']);
  assert.equal(M.peaks[1].toFixed(2), '1.77');
  assert.equal((A * M.damped).toFixed(0), '96');
  assert.equal((limit / (A * M.peaks[1]) - 1).toFixed(2), '-0.03');
  assert.equal((limit / (A * M.damped) - 1).toFixed(2), '0.04');
  assert.equal(M.iso.toFixed(0), '27');
  assert.ok(Math.abs(halfSineResponse(M.iso, tau, 0) - 1) < 1e-6);
  // the traces of the animation agree with the library, and peak where the text says
  M.traces.forEach((t, j) => assert.ok(Math.abs(Math.max(...t.a.map(Math.abs)) / M.peaks[j] - 1) < 0.01, `part ${j}`));
  assert.deepEqual(M.traces.map((t) => (1000 * t.tPeak).toFixed(1)), ['4.8', '7.7', '17.5']);
  assert.ok(M.traces[1].tPeak < tau && M.traces[2].tPeak > tau);
  // the soft mount: the travel of an impulse is ΔV/ω, with ΔV = 2Aτ/π
  assert.equal(M.traces[2].travel.toFixed(0), '28');
  const dv = (2 * A * 9.80665 * tau) / Math.PI;
  assert.ok(Math.abs(M.traces[2].travel / ((1000 * dv) / (2 * Math.PI * fn[2])) - 1) < 0.1);
  const page = readFileSync(new URL('../src/content/docs/verify/handling-and-transport.mdx', import.meta.url), 'utf8');
  for (const t of ['58.3 g for 10 ms', 'a part at 80 Hz', '**103 g**', 'over its 100 g limit (MS = −0.03)', '96 g (MS = +0.04)', 'below 27 Hz']) assert.ok(page.includes(t), t);
  // at the start of each step the parts come back to rest from where the drop before left them, with no jump
  const steps: number[][][] = [
    [[1, 0, 0, 0], [1, 1e-6, 0, 0]],
    [[1, 1, 0, 0], [1, 1, 1e-6, 0]],
    [[1, 1, 1, 0], [1, 1, 1, 1e-6]],
  ];
  for (const [a, b] of steps) {
    const sa = pshock(a);
    const sb = pshock(b);
    [0, 1, 2].forEach((j) => assert.ok(Math.abs(num(sb[`blk${j}`].y) - num(sa[`blk${j}`].y)) < 0.01, `part ${j}`));
  }
  const end = pshock([1, 1, 1, 1]);
  assert.equal(end.rd.text, 'part at 80 Hz: 103 g with no damping, 96 g with 5%');
  assert.equal(end.pk1.fill, 'var(--rd-accent)');
  assert.equal(end.pk0.fill, 'var(--rd-ink)');
  assert.equal(pshock([1, 0.3, 0, 0]).pk1.text, '103 g');
});

test('slip: the redundant attachment of the load-paths example, 107 kN warm, 172 kN cold, and none with a slip joint', () => {
  const M = slipModel();
  // the stiffnesses, the growth and the forces of the calculator
  assert.equal(M.kC, tubeStiffness(205000, 301.377, 1.377, 1000));
  assert.equal(M.grow, axialGrowth(10, 150, 1.377, 205000, 0.29, 1000));
  assert.deepEqual([M.kC, M.kA, M.kS].map((k) => (k / 1000).toFixed(1)), ['267.3', '148.7', '95.5']);
  assert.equal(M.grow.toFixed(4), '1.1159');
  assert.equal(M.coldMeop, mismatchForce(M.grow + SLIP.cold, { k: M.kC }, { k: M.kA }));
  assert.deepEqual([M.warm, M.coldOnly, M.coldMeop].map((f) => (f / 1000).toFixed(1)), ['106.6', '65.3', '171.9']);
  assert.deepEqual([slipMS(M.warm), slipMS(M.coldMeop)].map((v) => v.toFixed(2)), ['-0.10', '-0.44']);
  assert.equal((M.thrust / 1000).toFixed(1), '29.5');
  // the two joined ends: the case gives 0.40 mm and the tube stretches 0.72 mm, with one force in both
  const j = slipJoin(M.grow, 0);
  assert.deepEqual([M.grow - j.u, j.u].map((v) => v.toFixed(2)), ['0.40', '0.72']);
  assert.ok(Math.abs(j.f - M.warm) < 1e-6 && Math.abs(slipJoin(M.grow, -SLIP.cold).f - M.coldMeop) < 1e-6);
  // the slip joint takes the whole mismatch inside its travel
  assert.ok(M.grow + SLIP.cold < SLIP.travel);
  const page = readFileSync(new URL('../src/content/docs/joints/load-paths.mdx', import.meta.url), 'utf8');
  for (const t of ['**107 kN**', '0.68 mm more than the steel', 'total is 1.80 mm', '**172 kN**', '**MS = −0.44**', 'with 2 mm of travel', '<SkirtSlip />']) assert.ok(page.includes(t), t);
  const rd = [[1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]].map((p) => slip(p).rd.text);
  assert.deepEqual(rd, [
    '10.0 MPa · the aft skirt moves +1.12 mm · no force',
    'MEOP: 107 kN in each attachment · MS −0.10',
    '−40 °C, MEOP: mismatch 1.80 mm · 172 kN · MS −0.44',
    '−40 °C · 10.0 MPa · it slides 1.80 of 2 mm · no force',
  ]);
  const cold = slip([1, 1, 1, 0]);
  assert.equal(cold.fb.fill, 'var(--rd-accent)');
  assert.equal(num(cold.mkC.transform.split(/[( ]/)[1]), num(cold.mkA.transform.split(/[( ]/)[1]), 'the two ends are joined');
  const end = slip([1, 1, 1, 1]);
  assert.equal(num(end.fb.height), 0);
  assert.equal(num(end.slot.opacity), 1);
  assert.equal(num(end.brk.opacity), 0);
});

test('potbox: the junction box of the silicone page, 0.065 MPa free, 10.9 MPa in epoxy, 50 MPa filled to the lid', () => {
  const si = elastomer('si-add');
  const ep = elastomer('epoxy');
  for (const k of ['E', 'K', 'nu', 'cte'] as const) {
    assert.equal(POTBOX.si[k], si[k], `silicone ${k}`);
    assert.equal(POTBOX.ep[k], ep[k], `epoxy ${k}`);
  }
  assert.deepEqual(POTBOX.strength, si.tensile);
  assert.ok(Math.abs(material('Al 6061-T6')!.alpha! - POTBOX.aHousing) < 1e-12);
  // the copies agree with the calculator
  const { aHousing, tCure, tCold } = POTBOX;
  const ps = pottingStress(si, aHousing, tCure, tCold);
  const pe = pottingStress(ep, aHousing, tCure, tCold);
  assert.ok(Math.abs(potFree(POTBOX.si, tCold) - Math.abs(ps.free)) < 1e-9);
  assert.ok(Math.abs(potFree(POTBOX.ep, tCold) - Math.abs(pe.free)) < 1e-9);
  assert.ok(Math.abs(potConfined(POTBOX.si, tCold) - ps.confined) < 1e-9);
  assert.deepEqual([potFree(POTBOX.si, tCold).toFixed(3), potFree(POTBOX.ep, tCold).toFixed(1), potConfined(POTBOX.si, tCold).toFixed(0)], ['0.065', '10.9', '50']);
  // the confined silicone gets to 3 MPa only 3.9 °C below its cure, and to 10 MPa at 12 °C
  assert.deepEqual([potTempAt(3), potTempAt(10)].map((t) => t.toFixed(1)), ['21.1', '12.0']);
  assert.ok(Math.abs(potConfined(POTBOX.si, potTempAt(3)) - 3) < 1e-9);
  const page = readFileSync(new URL('../src/content/docs/materials/silicone-and-pu.mdx', import.meta.url), 'utf8');
  for (const t of ['0.065 MPa', '**50 MPa**', '3–10 MPa', '**10.9 MPa**', 'A confined rubber is not soft.', '<PottingBox />']) assert.ok(page.includes(t), t);
  const rd = [[1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]].map((p) => potbox(p).rd.text);
  assert.deepEqual(rd, [
    '−40 °C · silicone, free surface: 0.065 MPa',
    '−40 °C · epoxy, free surface: 10.9 MPa on the parts',
    '−40 °C · filled to the lid: 50 MPa of tension',
    '−40 °C · silicone with an air space: 0.065 MPa',
  ]);
  const torn = potbox([1, 1, 1, 0]);
  assert.equal(num(torn.v0.opacity), 1);
  assert.equal(num(torn.peel.height), 4);
  assert.equal(num(potbox([1, 1, 0, 0]).crk.opacity), 1, 'the epoxy cracks the glass diode');
  const end = potbox([1, 1, 1, 1]);
  assert.equal(num(end.peel.height), 0);
  assert.equal(num(end.crk.opacity), 0);
  assert.ok(num(end.b0.width) < num(end.b1.width) && num(end.b1.width) < num(end.b2.width));
  assert.deepEqual([end.bv0.text, end.bv1.text, end.bv2.text], ['0.065 MPa', '10.9 MPa', '50 MPa']);
});

test('hip: HIP shrinks the 53 µm pore to 4.5 µm, a hotter anneal grows it to 19 µm, and the better order leaves none', () => {
  // the ideal gas law: 1 bar at the melt to 100 MPa at the HIP
  assert.equal(hipRatio().toFixed(4), '0.0853');
  assert.equal(hipGasD(53, 1, 0).toFixed(1), '4.5');
  assert.ok(hipGasD(53, 1, 0) < HIP.ct, 'below the CT limit after the HIP');
  assert.equal(hipGasD(53, 1, 1).toFixed(2), '18.55');
  // the growth back is that of Tammas-Williams et al.: 53.3 to 18.6 µm
  assert.ok(Math.abs(53.3 * HIP.back - 18.6) < 0.1);
  HIP.gas.forEach((g) => assert.ok(hipGasD(g.d, 1, 1) < g.d && hipGasD(g.d, 1, 0) < HIP.ct, `pore ${g.d}`));
  // the processes: the HIP at 920 °C and 100 MPa, the anneal at 1035 °C with no pressure
  assert.deepEqual(hipAt(HIP.A, 0.2), { T: 920, p: 100 });
  assert.deepEqual(hipAt(HIP.A, 0.8), { T: 1035, p: 0 });
  assert.deepEqual(hipAt(HIP.B, 0.23), { T: 1035, p: 0 });
  assert.deepEqual(hipAt(HIP.B, 0.8), { T: 920, p: 100 });
  // the machining takes the open pore off and leaves the other flaws inside
  assert.ok(HIP.open.y + HIP.open.d / 2 < HIP.cut);
  HIP.gas.forEach((g) => assert.ok(g.y - g.d / 2 > HIP.cut));
  HIP.lof.forEach((f) => assert.ok(f.y - f.h / 2 > HIP.cut));
  const page = readFileSync(new URL('../src/content/docs/make/process-and-am.mdx', import.meta.url), 'utf8');
  for (const t of ['18.6 µm (53.3 µm as built)', 'Flaws connected to the surface stayed open', 'Scripta Materialia* 122 (2016) 72–76', '<HipPores />']) assert.ok(page.includes(t), t);
  const rd = [[1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]].map((p) => hip(p).rd.text);
  assert.deepEqual(rd, [
    'CT sees 8 pores · the largest is 53 µm',
    '20 °C · CT sees 1 · the 53 µm pore: 4.5 µm',
    '20 °C · CT sees 4 · the 53 µm pore: 19 µm',
    '130 µm machined off · CT sees 0 pores',
  ]);
  // the open pore does not change in the HIP, and it is gone at the end
  const hot = hip([1, 1, 0, 0]);
  assert.equal(hot.ps.stroke, 'var(--rd-accent)');
  assert.equal(hot.l0.stroke, 'var(--rd-muted)');
  const end = hip([1, 1, 1, 1]);
  assert.equal(end.ps.stroke, 'var(--rd-muted)');
  assert.equal(num(end.tB.opacity), 1);
  assert.equal(num(end.tA.opacity), 0);
});

test('settle: 11 µm of embedding takes 3.4 kN from the closure, 21.6 % from a short M6, and the margin to +0.32', () => {
  // the copied formulas are those of the bolts library
  SETTLE.joints.forEach((j) => {
    const t = metricThread(`M${j.d}`, j.d, j.P);
    assert.ok(Math.abs(settleKb(j) - boltStiffness(t, SETTLE.E, j.grip, j.shank)) < 1e-6);
    assert.ok(Math.abs(settleKm(j) - memberStiffness(j.d, j.dw, j.grip, SETTLE.E)) < 1e-6);
    assert.ok(Math.abs(settlePreload(j) - torquePreload(1000 * j.T, t, SETTLE.mu, SETTLE.mu, j.dw, j.dh).F) < 1e-6);
  });
  // VDI 2230 table 5, Rz 10 to 40 µm, axial load: 3 µm in the thread, under the head and under the nut, 2 µm inside
  const M = settleModel();
  assert.equal(M.fz, 11);
  const [lng, c, m6] = M.joints;
  // the closure is that of the worked example and of the torque animation
  assert.equal((c.F / 1000).toFixed(1), '36.5');
  assert.deepEqual([c.kb, c.km].map((k) => (k / 1000).toFixed(0)), ['362', '2097']);
  assert.ok(Math.abs(M.phi - TORQ.phi) < 1e-4);
  assert.equal(M.msBefore.toFixed(2), torqModel().msSep.toFixed(2));
  // the loss is a length: the same 11 µm takes a larger share of a shorter joint
  assert.ok(Math.abs(c.loss - ((M.fz / 1000) * c.kb * c.km) / (c.kb + c.km)) < 1e-9);
  assert.deepEqual([lng, c, m6].map((j) => (100 * j.share).toFixed(1)), ['4.7', '9.3', '21.6']);
  assert.deepEqual([lng, c, m6].map((j) => j.stretch.toFixed(0)), ['234', '118', '51']);
  assert.deepEqual([(c.loss / 1000).toFixed(1), ((M.lo - c.loss) / 1000).toFixed(1), M.msAfter.toFixed(2)], ['3.4', '24.0', '0.32']);
  // the joint diagram: the foot of the line of the parts moves back by the settling
  const before = settleTri(1, c.F);
  const after = settleTri(1, c.F - c.loss);
  assert.ok(Math.abs(before.fx - after.fx - M.fz * SETTLE.dia.sx) < 1e-9);
  // the magnified face: apart at the start, then more and more high points cut flat on the contact line
  const flat = (d: string) => [...d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].filter((m) => Number(m[2]) === SETTLE.rough.yc).length;
  assert.deepEqual([settle([0, 0, 0, 0]), settle([1, 0, 0, 0]), settle([1, 1, 1, 1])].map((q) => flat(q.rU.d)), [0, 4, 8]);
  const page = readFileSync(new URL('../src/content/docs/joints/bolted-joints.mdx', import.meta.url), 'utf8');
  for (const t of ['## Embedding', '$F_Z = 3.4$ kN', '**+0.32**', '21.6%', '<BoltSettle />']) assert.ok(page.includes(t), t);
  const rd = [[1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]].map((p) => settle(p).rd.text);
  assert.deepEqual(rd, [
    '60 N·m · 36.5 kN · stretch 101 + 17 µm',
    '11 µm settled · 33.1 kN · −3.4 kN, 9.3 %',
    'M6, 8 mm grip: 11 of 51 µm · −2.6 kN, 21.6 %',
    'closure: minimum preload 24.0 kN · separation MS +0.32',
  ]);
  const end = settle([1, 1, 1, 1]);
  assert.equal(num(end.bud.opacity), 1);
  assert.ok(Math.abs(num(end.budC.width) - (c.loss * SETTLE.bud.s) / 1000) < 0.01);
  assert.equal(num(settle([1, 1, 0.5, 0]).pull.opacity), 0, 'the load pulses only in step 2');
});

test('almen: the strip saturates at T = 8 s, twice the time adds 10 %, and the part is only 79 % covered at T', () => {
  const { T, times, c98, strip, span, bow } = ALMEN;
  // SAE J443: T is the earliest time at which twice the time adds no more than 10 %
  assert.equal(almenArc(T).toFixed(3), '0.250');
  assert.ok(Math.abs(almenArc(2 * T) / almenArc(T) - 1.1) < 1e-12);
  assert.ok(almenArc(1.8 * T) / almenArc(0.9 * T) > 1.1);
  assert.deepEqual(times.map((t) => almenArc(t).toFixed(3)), ['0.122', '0.190', '0.250', '0.275', '0.278']);
  // the bowed strip is a parabola that touches the line of the balls 31.75 mm apart, and rises h at the centre
  const h = almenArc(times[1]);
  const [p0, pc, p1] = [...almenStrip(h).matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const yAt = (tt: number) => (1 - tt) ** 2 * p0[1] + 2 * tt * (1 - tt) * pc[1] + tt ** 2 * p1[1];
  assert.ok(Math.abs(yAt(0.5 - span / strip.len / 2) - strip.y) < 0.02 && Math.abs(yAt(0.5 + span / strip.len / 2) - strip.y) < 0.02);
  assert.ok(Math.abs(yAt(0.5) - (strip.y - h * bow)) < 0.02);
  // the coverage of the part, and the dents of the patch that follow it
  assert.deepEqual([4, T, c98].map((t) => (100 * almenCover(t)).toFixed(0)), ['54', '79', '98']);
  assert.deepEqual([4, T, c98].map(almenDentCount), [24, 48, ALMEN.patch.n]);
  const page = readFileSync(new URL('../src/content/docs/materials/residual-stress.mdx', import.meta.url), 'utf8');
  for (const t of ['## Shot peening: intensity and coverage', '0.25 mm A', 'approximately 98% dented', 'Saturation is not coverage.', 'SAE J2277', '<AlmenStrip />']) assert.ok(page.includes(t), t);
  const rd = [[1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]].map((p) => almen(p).rd.text);
  assert.deepEqual(rd, [
    '4 s of shot · the strip is held flat',
    'arc height 0.190 mm after 4 s',
    'T = 8 s: 0.25 mm A · twice the time: 0.275 mm (+10 %)',
    'the part: 79 % covered at 8 s, 98 % at 20 s',
  ]);
  // the strip is flat while it is held, and the screws go before it bows
  assert.equal(almen([1, 0, 0, 0]).strip.d, almenStrip(0));
  const end = almen([1, 1, 1, 1]);
  assert.equal(num(end.left.opacity), 0);
  assert.deepEqual([end.patch, end.note, end.tline, end.cv8, end.cv20].map((q) => num(q.opacity)), [1, 1, 1, 1, 1]);
  assert.ok([0, 1, 2, 3, 4].every((i) => num(end[`pt${i}`].opacity) === 1));
});

test('flimit: the hard mount puts 13.5 dB more force on the unit than flight, and force limiting notches 13.5 dB', () => {
  const M = flimModel();
  // the unit and the profile of the worked example: the calculator's exact integral, 9.66 g and 1137 N at 3σ
  for (const f of [60, 120, 149.6, 150, 205, 400]) {
    const t = flimT(f);
    assert.ok(Math.abs(t[0] ** 2 + t[1] ** 2 - trans2(f, FLIM.f0, FLIM.Q)) < 1e-9);
  }
  assert.equal(grms(FLIM.spec).toFixed(2), '6.79');
  assert.ok(Math.abs(M.g.test - sdofResponse(FLIM.spec, FLIM.f0, FLIM.Q).grms) < 0.002);
  assert.deepEqual([M.g.test.toFixed(2), (3 * M.rms.test).toFixed(0), M.ms.test.toFixed(2)], ['9.66', '1137', '0.41']);
  // NASA-HDBK-7004C appendix B: C² for m2/m1 = 0.4 and Q = 10, against the force at the lower coupled mode
  assert.equal(M.c2.toFixed(2), '4.57');
  assert.ok(flimC2(0.1, 10) > flimC2(0.4, 10) && flimC2(0.4, 10) > flimC2(1, 10), 'a heavier unit on its mount gets a lower C²');
  assert.ok(Math.abs(M.fn.limit(M.peakFlight.f) / M.peakFlight.F - 1) < 0.02, 'the limit is at the flight peak');
  // in flight the skirt dips 31 dB at the resonance of the unit, with two coupled modes in its place
  assert.deepEqual([M.dip.db.toFixed(0), M.modes.map((f) => f.toFixed(0)).join(' ')], ['31', '110 205']);
  assert.ok(Math.abs(Math.max(M.fn.acc(M.modes[0]), M.fn.acc(M.modes[1])) - 0.04) < 1e-4, 'the specification envelopes the flight peaks');
  // the over-test, the notch and the result
  assert.equal((10 * Math.log10(M.peakTest.F / M.peakFlight.F)).toFixed(1), '13.5');
  assert.deepEqual([M.notch.db.toFixed(1), M.g.lim.toFixed(2), (3 * M.rms.lim).toFixed(0), (3 * M.rms.flight).toFixed(0), M.ms.lim.toFixed(2)], ['13.5', '4.67', '550', '184', '1.91']);
  // NASA-HDBK-7004C 6.3: at least 6 dB of resonance after the notch, and no counsel needed below 14 dB
  assert.ok(10 * Math.log10(FLIM.Q ** 2 + 1) - M.notch.db >= 6 && M.notch.db <= 14);
  const page = readFileSync(new URL('../src/content/docs/verify/random-vibration.mdx', import.meta.url), 'utf8');
  for (const t of ['## Force-limited testing', '$C^2 = 4.57$', 'from 9.66 to 4.67 g rms', 'Flight gives 184 N', 'NASA-HDBK-7004C', '<ForceLimit />']) assert.ok(page.includes(t), t);
  const rd = [[1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]].map((p) => flimit(p).rd.text);
  assert.deepEqual(rd, [
    'hard mount: unit 9.66 g rms · 3σ force 1137 N',
    'flight: the skirt dips 31 dB at 150 Hz · unit 1.57 g rms',
    'peak force PSD: 6232 against 279 N²/Hz · ×22',
    'force limited: 13.5 dB notch · unit 4.67 g rms · 3σ 550 N',
  ]);
  // the drawings stand still at the end of each step, and the curves of each step are shown in full
  const end = flimit([1, 1, 1, 1]);
  assert.equal(end.tUnit.transform, 'translate(0 0)');
  assert.deepEqual([end.c1w, end.c2w, end.c4w].map((q) => num(q.width)), [FLIM.px.w, FLIM.px.w, FLIM.px.w]);
  assert.equal(num(flimit([1, 0, 0, 0]).c2w.width), 0);
});

test('crook: the factor on the stress gives +0.56, the margin on the load is +0.35, and L/250 does not pass', () => {
  const { P, fy, Fty, e, L, E, rod } = CROOK;
  // the thrust rod of the hand-calcs page: the same tube, Euler load and secant stress
  const s = section('tube', 25, 2.5)!;
  assert.ok(Math.abs(crookEuler() - column(s, L, 1, E, Fty).PcrEuler) < 1e-6);
  assert.equal(crookStress(P, e[0]).toFixed(1), '207.2');
  assert.equal(crookStress(fy * P, e[0]).toFixed(1), '232.7');
  // the factor on the stress, and the stress ratio at the factored load
  assert.equal(crookStressMS(e[0]).toFixed(2), '0.56');
  assert.equal((Fty / crookStress(fy * P, e[0]) - 1).toFixed(2), '0.53');
  // first yield and the margin on the load, for L/1000, L/500 and L/250
  assert.deepEqual(e.map((x) => (crookLoadAt(x) / 1000).toFixed(1)), ['43.6', '37.7', '31.0']);
  assert.deepEqual(e.map((x) => crookMS(x).toFixed(2)), ['0.35', '0.16', '-0.04']);
  e.forEach((x) => assert.ok(Math.abs(crookStress(crookLoadAt(x), x) - Fty) < 1e-6, `first yield at ${x} mm`));
  assert.equal(crookLoadAt(e[0]), secantLoadAt(s, L, 1, E, e[0], Fty), 'the same load as the calculator');
  // the stress grows faster than the load, so the margin on the load is the smallest of the three
  assert.ok(crookMS(e[0]) < Fty / crookStress(fy * P, e[0]) - 1 && Fty / crookStress(fy * P, e[0]) - 1 < crookStressMS(e[0]));
  // the bow: e with no load, e·sec(kL/2) at the limit load; the middle of the rod is b px from the line of the thrust
  assert.equal(crookBow(0, e[0]), e[0]);
  assert.equal(crookBow(P, e[0]).toFixed(2), '1.25');
  const [p0, pc, p1] = [...crookRod(20).matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.equal(0.25 * p0[1] + 0.5 * pc[1] + 0.25 * p1[1], rod.y + 20);
  // the readouts of the four stages
  const rd = [[1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]].map((p) => crook(p).rd.text);
  assert.equal(rd[0], 'limit load 29.5 kN · peak stress 207.2 MPa');
  assert.equal(rd[1], '1.10 × 207.2 = 227.9 MPa · 355/227.9 − 1 = +0.56');
  assert.equal(rd[2], 'first yield at 43.6 kN · 43.6/32.4 − 1 = +0.35');
  assert.equal(rd[3], 'straightness ⌀0.6 on the drawing · MS +0.35');
  assert.equal(crook([1, 1, 0.3, 0]).rd.text, '32.4 kN: 232.7 MPa · 355/232.7 − 1 = +0.53');
  assert.equal(crook([1, 1, 1, 0.7]).rd.text, 'L/250 (2.4 mm): first yield at 31.0 kN · MS −0.04');
  assert.deepEqual([crook([1, 1, 0, 0]).stat.text, crook([1, 1, 1, 0]).stat.text], ['Multiply the stress by the factor: MS +0.56', 'Multiply the load instead: MS +0.35']);
  // at L/250 the rod yields below the factored load; at the end it is back at L/1000 and does not yield
  assert.equal(num(crook([1, 1, 1, 0.7]).yld.opacity), 1);
  assert.equal(num(crook([1, 1, 1, 0]).yld.opacity), 1, 'first yield at the end of step 3');
  const end = crook([1, 1, 1, 1]);
  assert.equal(num(end.yld.opacity), 0);
  assert.deepEqual([end.note, end.row0, end.row1, end.row2, end.c1, end.c2].map((q) => num(q.opacity)), [1, 1, 1, 1, 1, 1]);
  assert.deepEqual([end.lin, end.brS, end.brL, end.ptB, end.sect].map((q) => num(q.opacity)), [0, 0, 0, 0, 0]);
  assert.equal(num(crook([0, 0, 0, 0]).c0.opacity), 0);
});

test('scc: the fit puts 28 to 98 MPa across the grains, all T651 rings crack at 69 MPa, and no T7351 ring cracks', () => {
  const { fit, t651, t7351, ksi, R, Ro, lug } = SCC;
  // ⌀20 H7/s6, and the hoop stress of the fit at the bore (Lamé)
  const iso = isoFit(20, 'H', 7, 's', 6);
  assert.deepEqual(fit, [-iso.cMax, -iso.cMin]);
  assert.deepEqual(fit.map((d) => sccFit(d).hoop.toFixed(0)), ['28', '98']);
  assert.ok(Math.abs(sccFit(fit[1]).hoop / sccFit(fit[1]).p - (Ro * Ro + R * R) / (Ro * Ro - R * R)) < 1e-12);
  assert.ok(Math.abs(sccHoopRatio(R) - 1) < 1e-12);
  assert.ok(Math.abs(sccHoopRatio(Ro) - 0.4) < 1e-12);
  // the T651 threshold is between 5 and 10 ksi (Helfrich 1967), and the tolerance of the fit spans it
  assert.deepEqual(t651.map((q) => q[1]), [9, 9, 9, 9, 9, 9, 0]);
  assert.ok(sccFit(fit[0]).hoop < t651[6][0] * ksi && sccFit(fit[1]).hoop > t651[5][0] * ksi);
  assert.deepEqual(t7351.map((q) => q[1]), [3, 0, 0, 0, 0]);
  // the cracks: none at the start; at the end the 3 o'clock crack goes from the bore to the outside of the lug
  const pts = (d: string) => [...d.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const start = pts(sccCrack(0));
  assert.ok(start.every(([x]) => x === start[0][0] || x === start[start.length - 1][0]));
  const full = pts(sccCrack(1));
  const three = full.filter(([x]) => x > lug.cx);
  assert.equal(Math.min(...three.map(([x]) => x)), lug.cx + R * lug.k);
  assert.equal(Math.max(...three.map(([x]) => x)), lug.cx + Ro * lug.k);
  assert.ok(full.every(([, y]) => Math.abs(y - lug.cy) <= 2), 'along the grain boundary at the middle');
  // the readouts
  const rd = [[1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]].map((p) => scc(p).rd.text);
  assert.deepEqual(rd, [
    'hoop stress at the bore: 28 to 98 MPa, in ST',
    'no load: the crack has gone through the lug',
    'T651: 9 of 9 cracked at 69 MPa, none at 34 MPa',
    'T7351: none of 9 cracked at 207 to 310 MPa',
  ]);
  const end = scc([1, 1, 1, 1]);
  assert.deepEqual([end.crack, end.mat0, end.damp].map((q) => num(q.opacity)), [0, 0, 0]);
  assert.deepEqual([end.mat1, end.note, end.pa6, end.pb4, end.colB].map((q) => num(q.opacity)), [1, 1, 1, 1, 1]);
  assert.equal(num(scc([1, 1, 0, 0]).pa0.opacity), 0, 'no test points before step 3');
});

test('hotfit: at 35 K the ring grips 4.4 mm short of the shoulder; at 75 K it is home in 7.5 s and grips at 61 s', () => {
  const { heat, len, v, D, aAl, dMax } = HOTFIT;
  // the tight end of ⌀310 H7/s6, and the heat that only just lets the ring slide on
  assert.equal(-isoFit(310, 'H', 7, 's', 6).cMin, dMax);
  assert.equal((dMax / (D * aAl)).toFixed(1), '27.8');
  assert.equal(hotfitGap(0).toFixed(0), '-101');
  assert.equal(hotfitGap(heat[0]).toFixed(1), '25.9');
  const r35 = hotfitRun(heat[0]);
  const r75 = hotfitRun(heat[1]);
  assert.equal(r35.g0, hotfitGap(heat[0]));
  assert.equal(r75.g0.toFixed(0), '171');
  assert.deepEqual([r35.tGrip.toFixed(1), r35.xGrip.toFixed(1), (len - r35.xGrip).toFixed(1)], ['6.4', '25.6', '4.4']);
  assert.deepEqual([r75.xGrip, r75.tGrip.toFixed(0)], [len, '61']);
  assert.ok(r75.tGrip - len / v > 50, 'home, with more than 50 s to spare');
  // at the grip the gap is zero, but the temperatures are far from equal
  const at = hotfitAt(r35, r35.tGrip);
  assert.equal(at.g, 0);
  assert.ok(at.ta - at.ts > 15);
  // and the temperatures at the grip give a closed gap: the last step does not overshoot
  for (const r of [r35, r75]) {
    const end = hotfitAt(r, r.tGrip);
    assert.ok(Math.abs((1000 * (D * (aAl * end.ta - HOTFIT.aSt * end.ts) - dMax)) / 2) < 0.5);
  }
  // the gap only closes, and the ring only moves on
  for (let i = 1; i < r75.g.length; i++) assert.ok(r75.g[i] <= r75.g[i - 1] + 1e-9 && r75.x[i] >= r75.x[i - 1]);
  // pushed at 10 mm/s, the ring at 35 K is home only 1.3 s before it grips
  const fast = hotfitRun(heat[0], 10);
  assert.deepEqual([fast.xGrip, (fast.tGrip - len / 10).toFixed(1)], [len, '1.3']);
  // the readouts
  const rd = [[1, 0, 0, 0], [1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]].map((p) => hotfit(p).rd.text);
  assert.deepEqual(rd, [
    '+35 K: the bore grows 0.254 mm · gap 26 µm a side',
    'gripped at 6.4 s, 25.6 of 30 mm on: 4.4 mm short',
    'home at 7.5 s · grips at 61.1 s',
    '35 K: grips at 6.4 s · 75 K: grips at 61 s',
  ]);
  // the ring that grips short stops 4.4 mm (22 px) before the shoulder; the 75 K ring is home
  const ringX = (p: number[]) => Number(/translate\(([-\d.]+) /.exec(String(hotfit(p).ring.transform))![1]);
  assert.ok(Math.abs(ringX([1, 1, 0, 0]) + len * HOTFIT.draw.k - (HOTFIT.draw.seat + r35.xGrip * HOTFIT.draw.k)) < 0.01);
  assert.equal(ringX([1, 1, 1, 1]), HOTFIT.draw.seat);
  assert.equal(hotfit([1, 0.2, 0, 0]).gapT.text.startsWith('gap '), true);
  assert.equal(hotfit([0.05, 0, 0, 0]).gapT.text, '101 µm too small');
  assert.equal(hotfit([1, 1, 1, 1]).gapT.text, 'gripped: no gap');
  assert.equal(num(hotfit([1, 1, 1, 1]).note.opacity), 1);
});

test('prying: a rigid flange gives the concentric model of the bolted-joints page', () => {
  const { Fp, phi } = FLANGE;
  const rigid = flangeModel(400);
  for (const T of [0, 10, 25.4]) assert.ok(Math.abs(rigid.at(T * 1000).B / 1000 - (Fp / 1000 + phi * T)) < 0.02, `${T} kN`);
  // the face opens all at once, at Fp/(1 − Φ) = 32.1 kN
  assert.ok(Math.abs(flangeRun(400).heel - Fp / 1000 / (1 - phi)) < 0.1);
});

test('prying: the contact is in balance, it only pushes, and an open face is not in the closure', () => {
  for (const t of FLANGE.t) {
    const mdl = flangeModel(t);
    for (let T = 0; T <= 26000; T += 1000) {
      const st = mdl.at(T);
      const n = st.v.length - 1;
      const sum = st.p.reduce((acc, p, i) => acc + p * (i === 0 || i === n ? mdl.h / 2 : mdl.h), 0);
      assert.ok(Math.abs(sum - st.Q) < 0.5, `${t} mm at ${T} N: ${sum} against ${st.Q}`);
      st.p.forEach((p, i) => {
        assert.ok(p >= 0, `${t} mm at ${T} N, node ${i}: pulls`);
        if (p > 0) assert.ok(st.v[i] <= 1e-9, `${t} mm at ${T} N, node ${i}: pushes but is open`);
        else assert.ok(st.v[i] >= -1e-9, `${t} mm at ${T} N, node ${i}: in the closure but no force`);
      });
    }
  }
});

test('prying: the 8 mm flange opens at the wall at 7.7 kN; past the bolt it levers on its edge', () => {
  const { meop, ult, sep, Fp, phi } = FLANGE;
  const thin = flangeRun(8);
  const thick = flangeRun(24);
  assert.equal(thin.heel.toFixed(1), '7.7');
  assert.equal(((100 * thin.heel) / meop).toFixed(0), '44');
  const m = flangeModel(8).at(meop * 1000);
  assert.equal((1000 * m.v[0]).toFixed(0), '32');
  assert.equal(m.open.toFixed(1), '13.0');
  assert.equal(thin.past.toFixed(1), '20.6');
  const u = flangeModel(8).at(ult * 1000);
  assert.equal((u.B / 1000).toFixed(1), '37.5');
  assert.equal((u.Q / 1000).toFixed(1), '12.1');
  assert.equal((Fp / 1000 + phi * ult).toFixed(1), '31.1');
  // past the bolt each kN of load adds 0.85 kN to the bolt: almost six times the concentric 0.147
  const rise = (flangeB(thin, ult) - flangeB(thin, thin.past)) / (ult - thin.past);
  assert.equal(rise.toFixed(2), '0.85');
  assert.ok(rise > 5 * phi);
  // the thick flange stays shut past the separation load of the page, and stays on the concentric line
  assert.equal(thick.heel.toFixed(1), '24.3');
  assert.ok(thick.heel > sep);
  assert.ok(Math.abs(flangeModel(24).at(ult * 1000).B / 1000 - (Fp / 1000 + phi * ult)) < 0.1);
  // the thinner the flange, the sooner the wall side opens
  assert.ok(flangeRun(8).heel < flangeRun(24).heel && flangeRun(24).heel < flangeRun(400).heel);
  assert.equal(prying([1, 0, 0, 0]).rd.text, '7.7 kN: the wall side opens · bolt 28.2 kN');
  assert.equal(prying([1, 1, 0, 0]).rd.text, 'T 17.7 kN · gap 32 µm, 13.0 of 15 mm to the bolt');
  assert.equal(prying([1, 1, 1, 0]).rd.text, 'T 25.4 kN · bolt 37.5 kN, concentric 31.1 · Q 12.1 kN');
  assert.equal(prying([1, 1, 1, 1]).rd.text, '24 mm flange: shut to 24.3 kN · bolt 31.1 kN');
  assert.equal(num(prying([1, 1, 0, 0]).qArrow.opacity), 0);
  assert.equal(num(prying([1, 1, 1, 0]).qArrow.opacity), 1);
  assert.equal(num(prying([1, 1, 1, 1]).lgThick.opacity), 1);
});

test('impact: Hertz contact and Love give Poe\'s 490 MPa at 0.48 of the contact radius', () => {
  assert.equal(hitPeak.z.toFixed(2), '0.48');
  assert.equal(hitPeak.tau.toFixed(3), '0.310');
  assert.equal(hitStart().toFixed(0), '490');
  // on the axis at the surface σr = −0.8 p0 and σz = −p0, so the shear is 0.1 p0; deep down it goes to zero
  assert.ok(Math.abs(hitTau(0) - 0.1) < 1e-6);
  assert.ok(hitTau(20) < 0.01);
  assert.equal(hitBand(hitStart() - 1), null);
});

test('impact: the energies of Poe\'s thresholds for the two hemispheres', () => {
  const [big, small] = POE.D.map((d) => d / 2);
  assert.equal(hitContact(big, hitStart()).E.toFixed(1), '17.0');
  assert.equal((hitContact(big, hitStart()).F / 1000).toFixed(1), '28.8');
  assert.equal(hitContact(big, POE.pVis).E.toFixed(1), '104.6');
  assert.equal((hitContact(big, POE.pVis).F / 1000).toFixed(1), '85.8');
  assert.equal(hitContact(small, hitStart()).E.toFixed(1), '2.1');
  assert.equal(hitContact(small, POE.pVis).E.toFixed(1), '13.1');
  // the energy goes as pc⁵ and as R³
  assert.ok(Math.abs(hitPc(big, hitContact(big, 600).E) - 600) < 1e-6);
  assert.ok(Math.abs(hitContact(big, 600).E / hitContact(small, 600).E - 8) < 1e-9);
  // Poe's limit is above the energies at which the larger hemisphere hides its damage
  assert.ok(POE.protect > hitContact(big, POE.pVis).E);
});

test('impact: at the same energy both hemispheres damage as deep, but only the smaller one leaves a mark', () => {
  const e = hitContact(POE.D[0] / 2, POE.pVis).E;
  const depth = (d: number) => {
    const pc = hitPc(d / 2, e);
    return hitBand(pc)![1] * hitContact(d / 2, pc).rc;
  };
  assert.equal(depth(25.4).toFixed(1), '6.9');
  assert.equal(depth(12.7).toFixed(1), '7.5');
  assert.equal(impact([1, 0, 0, 0]).rd.text, '17 J · 28.8 kN · pc 490 MPa · damage starts 2.1 mm deep');
  assert.equal(impact([1, 1, 0, 0]).rd.text, '⌀25.4 mm, 105 J: damage 0.9–6.9 mm deep · no mark');
  assert.equal(impact([1, 1, 1, 0]).rd.text, '⌀12.7 mm, 105 J: damage 0.2–7.5 mm deep · a dent');
  assert.equal(impact([1, 1, 0, 0]).surfT.text, 'no mark on the surface');
  assert.equal(impact([1, 1, 1, 0]).surfT.text, 'a dent: you can see it');
  assert.equal(num(impact([0.5, 0, 0, 0]).dmg.opacity), 0, 'below 17 J: no damage');
  assert.equal(num(impact([1, 1, 1, 1]).prot.opacity), 1);
  assert.equal(impact([1, 1, 1, 1]).rd.text, '⌀12.7 mm: damage 0.2–7.5 mm deep at 105 J');
});

test('rolled: VDI 2230 endurance limits for the M10 bolt of the aft closure', () => {
  assert.equal(metricThread('M10', 10, 1.5).As.toFixed(1), String(ROLL.As.toFixed(1)));
  assert.equal(rollSV(10).toFixed(1), '51.0');
  assert.equal(rollSG(10, 0).toFixed(1), '102.0'); // up to twice at a low mean load
  assert.equal(rollSG(10, 0.3).toFixed(1), '86.7');
  assert.equal(rollSG(10, 1).toFixed(1), '51.0'); // no gain at yield
  const steel = rollClosure(0);
  const alu = rollClosure(1);
  assert.equal(steel.amp.toFixed(1), '22.4'); // the ±22 MPa of the bolted-joints page
  assert.equal(alu.amp.toFixed(1), '50.4'); // the ±50 MPa of the aluminium closure
  assert.equal((100 * steel.x).toFixed(0), '59');
  assert.equal((2 - steel.x).toFixed(2), '1.41');
  assert.equal((rollSV(10) / alu.amp).toFixed(2), '1.01');
  assert.equal((rollSG(10, alu.x) / alu.amp).toFixed(2), '1.40');
  assert.equal(rolled([1, 1, 1, 1]).rd.text, 'aluminium closure ±50 MPa: A 1.01 ×, B 1.40 ×');
  // A loses the layer in the furnace, B keeps it, and the preload takes it at yield
  assert.equal(num(rolled([1, 0, 0, 0]).layA.opacity), 0);
  assert.equal(rolled([1, 0, 0, 0]).layAT.text, 'no compression');
  assert.ok(num(rolled([1, 0, 0, 0]).layB.opacity) > 0.5);
  assert.equal(num(rolled([1, 1, 1, 0]).layB.opacity), 0);
});

test('rolled: the root is an arc tangent to the 60° flanks, and the die fits it', () => {
  const { cx, yr, r, depth } = ROLL.draw;
  const path = rollProfile(cx[0]);
  const pts = [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const [t1, t2] = [pts[3], pts[5]]; // the ends of the root arc (pts[4] is the radius of the arc)
  const c = [cx[0], yr - r];
  for (const t of [t1, t2]) assert.ok(Math.abs(Math.hypot(t[0] - c[0], t[1] - c[1]) - r) < 0.02);
  // the flank is at 30° to the axis of the thread and square to the radius at the tangent point
  const crest = pts[6];
  const fl = [crest[0] - t2[0], crest[1] - t2[1]];
  assert.ok(Math.abs(Math.atan2(fl[0], -fl[1]) - Math.PI / 6) < 1e-3);
  assert.ok(Math.abs(fl[0] * (t2[0] - c[0]) + fl[1] * (t2[1] - c[1])) < 0.5);
  assert.ok(Math.abs(crest[1] - (yr - depth)) < 0.01);
  // the crest is flat, and the die has the same root
  assert.ok(pts[7][0] > crest[0]);
  const arc = path.slice(path.indexOf(' A'), path.indexOf(' L', path.indexOf(' A')));
  assert.ok(rollDie(cx[0]).includes(arc));
});

test('curl: the layer stresses balance the plate, and the free part keeps no force or moment', () => {
  const { n, hb, relief, nist, len, draw } = CURL;
  for (const [done, f] of [[3, 0.4], [7, 0], [n, 0]] as const) {
    const { layers, plate } = curlBuild(done, f);
    const net = layers.reduce((a, s) => a + s / n, 0) + plate * hb;
    assert.ok(Math.abs(net) < 1e-12, `force balance at ${done} layers`);
  }
  const { layers, plate } = curlBuild(n);
  // the top has the most tension, each layer more than the one below it, and the plate is in compression
  for (let i = 1; i < n; i++) assert.ok(layers[i] > layers[i - 1]);
  assert.ok(layers[n - 1] > 0.9 && plate < -0.8);
  const fr = curlFree(layers);
  let N = 0;
  let M = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 20; j++) {
      const z = (i + (j + 0.5) / 20) / n;
      N += fr.at(z, i) / (20 * n);
      M += (fr.at(z, i) * (z - 0.5)) / (20 * n);
    }
  }
  assert.ok(Math.abs(N) < 1e-9 && Math.abs(M) < 1e-5); // the midpoint rule is exact for N, nearly so for M
  assert.ok(fr.kappa > 0); // the top shortens: the free end rises
  // cut free, the free end rises ten times the mean NIST deflection, drawn to the scale of the 75 mm bridge
  const rise = 10 * ((nist[0] + nist[1]) / 2) * ((draw.x1 - draw.x0) / len);
  const end = (s: ReturnType<typeof curl>) => Number(s.part.d.split(' L')[38].split(',')[1]);
  assert.ok(Math.abs(draw.yb - end(curl([1, 1, 1, 0])) - rise) < 0.02);
  assert.ok(Math.abs(curlScale() * fr.kappa * 0.5 * (draw.x1 - draw.xa) ** 2 - rise) < 1e-9);
  // stress relieved first, it rises by the stress that is left
  assert.ok(Math.abs(draw.yb - end(curl([1, 1, 1, 1])) - relief * rise) < 0.02);
  assert.equal(curl([1, 1, 1, 0]).rd.text, 'drawn 10 × larger · NIST: 1.17 to 1.28 mm');
  assert.equal(curl([1, 1, 1, 1]).rd.text, 'then cut: nearly flat, drawn 10 × larger');
  assert.equal(curl([0.5, 0, 0, 0]).rd.text, 'layer 6 of 10: the laser melts it');
});

test('wetface: Fick in a wall wet on one face, and the Tg that the FAA measured', () => {
  const { h, D, sat, year } = WETF;
  // the surface is saturated at once, and the series for the mean is the integral of the profile
  assert.equal(wetAt(0, 1000), 1);
  assert.ok(wetAt(h, 0.1 * year) < 1e-6);
  for (const t of [0.02 * year, year, 10 * year]) {
    let sum = 0;
    const m = 600;
    for (let j = 0; j <= m; j++) sum += (j === 0 || j === m ? 1 : j % 2 ? 4 : 2) * wetAt((h * j) / m, t);
    assert.ok(Math.abs(sum / (3 * m) - wetMean(t)) < 2e-4, `mean at ${t / year} years`);
  }
  // after a year: a quarter of the water on the mean, and the outer ply nearly saturated
  assert.equal(wetMean(year).toFixed(3), '0.236');
  assert.equal(wetPly(0, year).toFixed(3), '0.888');
  // NASA CR-3189: 0.67 L²/D to 99.9 % for a plate L thick wet on both faces (here L = 2h)
  assert.ok(Math.abs(wetMean((0.67 * (2 * h) ** 2) / D) - 0.999) < 2e-4);
  // the FAA points: 321 °F dry, 243.5 °F at 0.85 %, 227.75 °F at 1.31 %
  assert.equal(wetTg(0).toFixed(2), '160.56');
  assert.equal(wetTg(0.85).toFixed(2), '117.50');
  assert.equal(wetTg(sat).toFixed(2), '108.75');
  assert.equal(wetface([1, 0, 0, 0]).rd.text, 'dry: Tg 161 °C, limit 133 °C, face 90 °C');
  assert.equal(wetface([1, 1, 0, 0]).rd.text, '1 year · wall average 0.31% · limit 117 °C');
  assert.equal(wetface([1, 1, 1, 0]).rd.text, 'outer ply 1.16%: Tg 112 °C, limit 84 °C');
  assert.equal(wetface([1, 1, 1, 0]).barB.fill, 'var(--rd-accent)');
  assert.equal(wetface([1, 1, 1, 0]).barA.fill, 'var(--rd-ok)');
  assert.equal(wetface([1, 1, 1, 1]).rd.text, 'face 75 °C, limit 81 °C');
  assert.equal(wetface([1, 1, 1, 1]).barB.fill, 'var(--rd-ok)');
});

test('fretting: Hertz and Mindlin, the shear carries Q, and the loop closes', () => {
  const { P, mu, Qa } = FRET;
  const h1 = fretHertz(P[0]);
  assert.equal(h1.a.toFixed(3), '0.699');
  assert.equal(h1.p0.toFixed(0), '978');
  // the pressure carries P
  let F = 0;
  const N = 4000;
  for (let i = 0; i < N; i++) {
    const r = ((i + 0.5) * h1.a) / N;
    F += h1.p0 * Math.sqrt(1 - (r / h1.a) ** 2) * 2 * Math.PI * r * (h1.a / N);
  }
  assert.ok(Math.abs(F - P[0]) < 0.5);
  // the shear carries Q, rising and on the way down, and it is never more than μp
  const shearSum = (q: (r: number) => number, a: number) => {
    let S = 0;
    for (let i = 0; i < N; i++) {
      const r = ((i + 0.5) * a) / N;
      S += q(r) * 2 * Math.PI * r * (a / N);
    }
    return S;
  };
  assert.ok(Math.abs(shearSum((r) => fretShear(r, Qa, P[0]), h1.a) - Qa) < 0.5);
  const down = (r: number) => fretShear(r, Qa, P[0]) - 2 * fretShear(r, (Qa - 100) / 2, P[0]);
  assert.ok(Math.abs(shearSum(down, h1.a) - 100) < 0.5);
  for (let i = 0; i < 200; i++) {
    const r = ((i + 0.5) * h1.a) / 200;
    assert.ok(Math.abs(down(r)) <= mu * h1.p0 * Math.sqrt(1 - (r / h1.a) ** 2) + 1e-6);
  }
  // the stick radius and the area that slips
  assert.equal(fretStick(Qa, P[0]).toFixed(3), '0.794');
  assert.equal((100 * (1 - fretStick(Qa, P[0]) ** 2)).toFixed(0), '37');
  assert.equal((100 * (1 - fretStick(Qa, P[1]) ** 2)).toFixed(0), '17');
  // the loop closes at both ends
  const d = fretDelta(Qa, P[0]);
  assert.equal(d.toFixed(2), '2.63');
  assert.ok(Math.abs(fretLoop(-Qa, Qa, P[0], -1) + d) < 1e-9 && Math.abs(fretLoop(-Qa, Qa, P[0], 1) + d) < 1e-9);
  assert.ok(Math.abs(fretLoop(Qa, Qa, P[0], 1) - d) < 1e-9);
  assert.equal(fretWidth(Qa, P[0]).toFixed(2), '0.30');
  assert.equal((fretWidth(Qa, P[0]) / fretWidth(Qa, P[1])).toFixed(1), '3.2');
  // the drawn curves: smooth at the edge of the contact, with the shear peak exactly at the edge of the stick zone
  const curve = (d: unknown) => String(d).slice(1).split(' L').map((q) => q.split(',').map(Number));
  const st2 = fretting([1, 1, 0, 0]);
  const pr = curve(st2.pres.d);
  assert.ok(Math.max(...pr.slice(1).map((q, i) => Math.abs(q[1] - pr[i][1]))) < 0.08 * FRET.trac.s * h1.p0, 'no long straight step');
  const top = curve(st2.shear.d).reduce((m, q) => (q[1] < m[1] ? q : m));
  assert.ok(Math.abs(Math.abs(top[0] - FRET.side.cx) - FRET.side.a * fretStick(Qa, P[0])) < 0.02);
  assert.equal(fretting([1, 1, 0, 0]).rd.text, 'Q 300 N = 0.50 μP: 37 % of the area slips');
  assert.equal(fretting([1, 1, 1, 0]).rd.text, 'Q ±300 N: δ ±2.63 µm, open by 0.30 µm');
  assert.equal(fretting([1, 1, 1, 1]).rd.text, '2 × clamp: 17 % slips, open by 0.09 µm, p0 1232 MPa');
});

test('radial pins: each pin carries load only after its gap closes, and the first pin yields before the F/n check', async () => {
  const { radialPins } = await import('../src/lib/closures.ts');
  // the constants are the materials of the closure calculator's default joint
  const d6ac = material('D6AC (AMS 6431)')!;
  const al = material('Al 7075-T73')!;
  const pin = material('4340, example parts (illustrative)')!;
  assert.equal(PINS.E1, d6ac.E);
  assert.equal(PINS.E2, al.E);
  assert.equal(PINS.Ef, pin.E);
  assert.equal(PINS.fty, pin.Fty);
  // Hart-Smith (NASA CR-3710, p. 10), single shear, β = 1 for a simple shear pin
  const Gb = 205000 / (2 * 1.29);
  const Ab = (Math.PI * 100) / 4;
  const C = (2 * 26.5) / (3 * Gb * Ab) + ((2 * 26.5) / (16.5 * 10 * 205000) + 1 / (16.5 * 205000) + 1 / (10 * 72000)) * 4;
  assert.ok(Math.abs(pinK() - 1 / C) < 1e-6);
  assert.equal((pinK() / 1000).toFixed(0), '63');
  assert.equal(PINS.nuF, pin.nu);
  // the shear yield of a pin and the F/n pressure agree with the calculator's pin shear check
  const jm = (m: { Ftu: number; Fty: number }) => ({ uts: m.Ftu, yield: m.Fty });
  const j = radialPins({ ds: 300, D: 300, t: 16.5, caseMat: jm(d6ac), closureMat: jm(al), n: 24, d: 10, e: 20, t2: 10, e2: 20, pinMat: jm(pin) });
  const pinCheck = j.checks.find((c) => c.key === 'pin')!;
  const pAll = (PINS.n * pinYield()) / pinEnd(PINS.p);
  assert.ok(Math.abs(pinCheck.allow.y / pinCheck.s / PINS.p - pAll) < 1e-9);
  assert.equal(pAll.toFixed(2), '1.82');
  // the gaps: within the tolerances, and match drilling keeps only the clearances
  const gA = pinGaps(false);
  const gM = pinGaps(true);
  assert.equal(Math.min(...gA), 0);
  // every pin goes in: the floating fastener formula T = H - F
  assert.ok(PINS.hole[0] - PINS.pin[1] >= PINS.pos);
  // a gap is at most R + the axial offset; the smallest is at least sqrt(Rmin² - pos²) - pos
  const Rmax = PINS.hole[1] - PINS.pin[0];
  const Rmin = PINS.hole[0] - PINS.pin[1];
  assert.ok(Math.max(...gA) <= Rmax + PINS.pos - (Math.sqrt(Rmin ** 2 - PINS.pos ** 2) - PINS.pos));
  // match drilled: only the H7/g6 clearance
  assert.ok(Math.max(...gM) <= PINS.holeM[1] - PINS.pin[0] - (PINS.holeM[0] - PINS.pin[1]));
  assert.equal((1000 * Math.max(...gA)).toFixed(0), '137');
  assert.equal((1000 * Math.max(...gM)).toFixed(0), '15');
  // equilibrium, the gaps and the cap
  for (const pr of [0.05, 0.4, 1, 1.6]) {
    const F = pinEnd(PINS.p) * pr;
    const L = pinLoads(gA, F);
    assert.ok(Math.abs(L.f.reduce((a, b) => a + b, 0) - F) < 1e-3 * F, `sum at ${pr}`);
    L.f.forEach((f, i) => {
      assert.ok(f <= pinYield() + 1e-6);
      if (gA[i] >= L.u) assert.equal(f, 0);
      else if (f < pinYield()) assert.ok(Math.abs(f - pinK() * (L.u - gA[i])) < 1e-6);
    });
  }
  // the numbers of the steps
  assert.equal(pinLoads(gA, 0.1 * pinEnd(PINS.p)).f.filter((f) => f > 0).length, 22);
  assert.equal(pinPeak(gA, 0.1).toFixed(1), '2.4');
  assert.equal(pinPeak(gA, 1).toFixed(2), '1.14');
  assert.equal(pinFirstYield(gA).toFixed(2), '1.67');
  assert.equal(pinPeak(gM, 1).toFixed(2), '1.02');
  assert.equal(pinFirstYield(gM).toFixed(2), '1.80');
  assert.ok(pinFirstYield(gA) < pinFirstYield(gM) && pinFirstYield(gM) < pAll);
  // the readouts
  assert.match(pins([1, 0, 0, 0]).rd.text, /gaps 0 to 137 µm/);
  assert.match(pins([1, 1, 0, 0]).rd.text, /1\.00 × MEOP · 24 of 24 pins touch · the most loaded pin: 1\.14 × F\/n/);
  assert.match(pins([1, 1, 1, 0]).rd.text, /the first pin yields at 1\.67 × MEOP · the F\/n check: 1\.82/);
  const end = pins([1, 1, 1, 1]);
  assert.match(end.rd.text, /match drilled: 1\.02 × F\/n at MEOP · first yield at 1\.80/);
  assert.equal(end.fyMT.opacity, 1);
  assert.equal(Object.keys(end).filter((k) => /^pb\d+$/.test(k) && end[k].fill === 'var(--rd-accent)').length >= 1, true);
});

test('anodise: the coat grows half outward, cracks under load, and the endurance limits are those of Su et al.', () => {
  // a 30 µm hard coat, about half outward (MIL-A-8625 Type III)
  const f = anodFaces(20, 1, 1);
  assert.ok(Math.abs((f.inner - f.outer) / ANOD.s - 30) < 1e-9);
  assert.ok(Math.abs((ANOD.y0 - f.outer) / ANOD.s - 15) < 1e-9);
  // the pits are under the coat: the interface is deepest over the deepest pit
  const deepest = ANOD.pits.reduce((a, b) => (b.d > a.d ? b : a));
  assert.ok(anodFaces(deepest.x, 1, 1).inner > anodFaces(20, 1, 1).inner + ANOD.s * 19);
  // Su et al. (2023), 7075-T6, rotating bending, 10^7 cycles
  assert.deepEqual(ANOD.end, { bare: 275, anod: 180, lowPeen: 300, highPeen: 400 });
  assert.equal((100 * anodDebit()).toFixed(0), '35');
  // the steps
  assert.equal(anod([0, 0, 0, 0]).coat.opacity, 0);
  const s1 = anod([1, 0, 0, 0]);
  assert.match(s1.rd.text, /30 µm of oxide, about half outward/);
  for (let i = 0; i < ANOD.cracks.length; i++) assert.equal(s1[`fc${i}`].opacity, 0);
  const s2 = anod([1, 1, 0, 0]);
  for (let i = 0; i < ANOD.cracks.length; i++) assert.equal(s2[`fc${i}`].opacity, 1);
  assert.equal(s2.deep.opacity, 0);
  const s3 = anod([1, 1, 1, 0]);
  assert.match(s3.rd.text, /a crack 104 µm into the metal · endurance 275 → 180 MPa/);
  assert.equal(s3.bAT.text, '180');
  const s4 = anod([1, 1, 1, 1]);
  assert.match(s4.rd.text, /about 300 and 400 MPa/);
  assert.equal(s4.peen.opacity, 0.9);
  // the crack in the peened part is short
  assert.ok(s4.deep.d.split(' L').length < s3.deep.d.split(' L').length);
  // it stops at a corner of the zigzag, and the tip never jumps sideways while the crack grows
  assert.equal(s4.deep.d.split(' L').length, 2);
  const tipX = (u: number) => num(anod([1, 1, u, 0]).deep.d.split(' L').at(-1)!.split(',')[0]);
  for (let u = 0.2; u < 0.9; u += 0.002) assert.ok(Math.abs(tipX(u + 0.002) - tipX(u)) < 0.6, `${u}`);
});

test('crevice: the tight gap reaches the critical pH of 316 after its oxygen is gone; the wider gap levels off above it', () => {
  // Kain, Lee and Scully (1984): critical pH about 1.7 for 316; ATI AL-6XN data book Table 2 (ASTM G48 B)
  assert.equal(CREV.ccs, 1.7);
  assert.deepEqual(CREV.cct.map((c) => [c.a, c.t]), [['316', -3], ['317', 2], ['904L', 15], ['2205', 20], ['625', 38], ['AL-6XN', 43]]);
  assert.equal(CREV.ksc, 35);
  const tI = crevInit(CREV.tight) as number;
  assert.ok(tI > CREV.t2 && tI < 1);
  assert.ok(Math.abs(crevPH(CREV.tight, tI) - CREV.ccs) < 1e-9);
  assert.equal(crevInit(CREV.wide), null);
  assert.ok(crevPH(CREV.wide, 1) > CREV.ccs + 0.5);
  // the pH stays at that of seawater until the oxygen is nearly gone (stage I, then stage II)
  assert.equal(crevPH(CREV.tight, CREV.t2), CREV.pH0);
  assert.ok(crevO2(CREV.tight, CREV.t2) < 0.05);
  assert.ok(crevO2(CREV.wide, CREV.t2) > crevO2(CREV.tight, CREV.t2));
  // only the alloys at or above the KSC test temperature pass
  assert.deepEqual(CREV.cct.filter((c) => c.t >= CREV.ksc).map((c) => c.a), ['625', 'AL-6XN']);
  // the steps
  const s1 = crev([1, 0, 0, 0]);
  assert.match(s1.rd.text, /about 7 ppm oxygen, pH about 8/);
  assert.equal(s1.oi7.opacity, 1);
  const s2 = crev([1, 1, 0, 0]);
  assert.match(s2.rd.text, /the open surface is the cathode/);
  assert.ok(s2.oi7.opacity < 0.01 && s2.oi0.opacity > 0.3);
  assert.equal(s2.active.opacity, 0);
  const s3 = crev([1, 1, 1, 0]);
  assert.match(s3.rd.text, /pH 1.7 reached: the film on 316 breaks/);
  assert.equal(s3.active.opacity, 1);
  assert.equal(s3.film.opacity, 0);
  const s4 = crev([1, 1, 1, 1]);
  assert.match(s4.rd.text, /316 about −3 °C, AL-6XN about 43 °C/);
  assert.equal(s4.seal.opacity, 1);
  assert.equal(s4.active.opacity, 0);
  assert.equal(s4.ksc.opacity, 1);
});

test('joint barrier: the putty holds the pressure, one blowhole focuses the gas, a rope vents all round', () => {
  // Rogers Commission Vol. 1 Ch. 4: 0.029 in opening complete at 600 ms, ideally 100 to 200 ms, 530 ms putty delay
  assert.equal(VENT.gap, 0.74);
  assert.equal(VENT.delay, 530);
  assert.deepEqual(VENT.ideal, [100, 200]);
  assert.ok(Math.abs(ventGap(600) - 0.74) < 1e-9);
  // πD ÷ 2.03 mm (the 0.08 in jet of the NASA Glenn requirement)
  assert.ok(Math.abs(ventFactor(0.3) - 464.3) < 0.1);
  assert.ok(Math.abs(ventFactor(3.7) - 5726) < 1);
  // the putty curve stays at zero until the delay
  assert.equal(ventPlot.putty(529), 0);
  assert.ok(ventPlot.putty(700) > 5);
  const s1 = vent([1, 0, 0, 0]);
  assert.match(s1.rd.text, /t = 600 ms · gap 0\.74 mm · pressure at the ring 6\.2 MPa/);
  assert.ok(num(s1.oring.cx) > VENT.oring.x);
  const s2 = vent([1, 1, 0, 0]);
  assert.match(s2.rd.text, /530 ms: the putty still holds the pressure/);
  assert.equal(num(s2.oring.cx), VENT.oring.x);
  assert.equal(num(s2.segC['fill-opacity']), 0);
  const s3 = vent([1, 1, 1, 0]);
  assert.match(s3.rd.text, /×460 per mm here, ×5700 on a 3\.7 m case/);
  assert.equal(s3.erode.opacity, 1);
  assert.equal(s3.stripG.opacity, 1);
  const s4 = vent([1, 1, 1, 1]);
  assert.match(s4.rd.text, /J-leg: the pressure closes it all round/);
  assert.equal(s4.putty.opacity, 0);
  assert.equal(s4.ropeG.opacity, 1);
  assert.equal(s4.jleg.opacity, 1);
  assert.equal(num(s4.upper.y), VENT.top);
});

test('grinding burn: a few milliseconds above austenite, the same finish, 39 % less endurance', () => {
  // Metcut (AFML-TR-70-11, Field 1973): 102, 70, 62 and 92 ksi for 4340 at 50 HRC
  assert.deepEqual(GRIND.end, { gentle: 703, conv: 483, abusive: 427, peened: 634 });
  assert.equal(Math.round(100 * grindLoss()), 39);
  assert.ok(GRIND.end.peened < GRIND.end.gentle && GRIND.end.peened > GRIND.end.abusive);
  // the thermal sketch: 900 °C at the end of the 16 ms contact, about 2.9 ms above 820 °C, about 380 °C one contact later
  assert.equal(grindT(16), 900);
  assert.equal(GRIND.Taus, 820);
  assert.ok(Math.abs(grindAbove(GRIND.Taus) - 2.92) < 0.05);
  assert.ok(Math.abs(grindT(32) - 385) < 2);
  assert.equal(grindStress(0.013, true), 690);
  assert.equal(grindStress(0, false), -190);
  // the finishes are about the same
  assert.ok(Math.abs(GRIND.ra.abusive - GRIND.ra.gentle) <= 0.3);
  const s1 = grind([1, 0, 0, 0]);
  assert.match(s1.rd.text, /under the wheel for 16 ms/);
  assert.equal(s1.wheel.opacity, 0);
  const s2 = grind([1, 1, 0, 0]);
  assert.match(s2.rd.text, /60 HRC skin, 46 HRC below it, up to \+690 MPa/);
  const s3 = grind([1, 1, 1, 0]);
  assert.match(s3.rd.text, /703 → 427 MPa, 39 % less/);
  assert.equal(s3.etchG.opacity, 0);
  assert.equal(s3.faceG.opacity, 1);
  const s4 = grind([1, 1, 1, 1]);
  assert.match(s4.rd.text, /shot peened: 634 MPa/);
  assert.equal(s4.etchG.opacity, 1);
  assert.equal(s4.crack.opacity, 0);
});

test('chuck lobing: three lobes after release, a two-point gauge hardly sees them, a three-point gauge does', () => {
  // the Fourier method gives Roark's two-load value: the load-line diameter change 0.1488 PR^3/EI
  const K = lobeK(1000);
  const d2 = -(lobeW(LOBE.jaw0, 1000, 2) * 2);
  assert.ok(Math.abs(d2 / K - 0.1488) < 0.0005);
  assert.ok(Math.abs(K - 1.4445) < 0.0005);
  const f = lobeForm();
  assert.equal(Math.round(f.rIn), 23);
  assert.equal(Math.round(f.rOut), 21);
  assert.ok(Math.abs(f.oor - 43.6) < 0.1);
  assert.equal(f.plug.toFixed(3), '149.991');
  assert.ok(f.plug < LOBE.plug, 'the GO plug does not enter');
  // the bore is largest at the jaws
  assert.ok(Math.abs(lobeThree(0) - Math.max(lobeThree(0), lobeThree(60))) < 1e-12);
  const two = lobeRange((a) => lobeTwo(a));
  const three = lobeRange((a) => lobeThree(a));
  assert.ok(two.range < LOBE.U, 'the two-point change is inside the gauge uncertainty');
  assert.ok(Math.abs(three.range - 87.2) < 0.2);
  assert.ok(Math.abs(lobeForm(LOBE.light).oor - 5.2) < 0.05);
  assert.ok(Math.abs(lobeForm(LOBE.P / 2, 6).oor - 2.3) < 0.05);
  const s1 = lobe([1, 0, 0, 0]);
  assert.match(s1.rd.text, /in 23 µm at a jaw, out 21 µm between/);
  const s2 = lobe([1, 1, 0, 0]);
  assert.match(s2.rd.text, /⌀150\.031 in every direction/);
  const s3 = lobe([1, 1, 1, 0]);
  assert.match(s3.rd.text, /two-point: 150\.032 ± 2\.3 µm · three-point: 87 µm/);
  const s4 = lobe([1, 1, 1, 1]);
  assert.match(s4.rd.text, /light clamp, 120 N: 5\.2 µm/);
  assert.equal(s4.callG.opacity, 1);
  assert.equal(s4.barsG.opacity, 1);
});

test('instability pulse: stable to small waves, a late 5% pulse grows to the limit cycle and shifts the mean', () => {
  // the cubic model: the late threshold and limit are 1.3% and 33% at the late decay rate of 40 per second
  assert.ok(Math.abs(iplCoef.c2 - 3198.1) < 0.1);
  assert.ok(Math.abs(iplCoef.c3 + 9324.0) < 0.1);
  const e = iplRoots(IPULSE.tEarly);
  const l = iplRoots(IPULSE.tLate);
  assert.ok(Math.abs(e.thr - 0.0823) < 0.0005);
  assert.ok(Math.abs(l.thr - 0.013) < 1e-9);
  assert.ok(Math.abs(l.lim - 0.33) < 1e-9);
  const t = iplTimes();
  assert.ok(t.te > IPULSE.tLate + 1 && t.tEnd > t.te);
  // the early 5% pulse decays to a tenth in about 18 ms; late pulses of 2, 5 and 20% reach the limit, 1% decays
  assert.equal(Math.round(iplReach(IPULSE.tEarly, IPULSE.pulse, IPULSE.pulse / 10, true) * 1000), 18);
  const rise = [0.02, 0.05, 0.2].map((a) => Math.round(iplReach(IPULSE.tLate, a, 0.9 * l.lim, false) * 1000));
  assert.deepEqual(rise, [31, 11, 2]);
  assert.ok(iplAmp(IPULSE.tLate, 0.01, 0.1) < 0.002, 'the 1% pulse decays');
  // the DC shift: the mean passes MEOP, the crests pass proof but not burst
  const m = iplSummary();
  assert.ok(Math.abs(m.mean - 10.16) < 0.005 && m.mean > IPULSE.meop);
  assert.ok(Math.abs(m.crest - 11.84) < 0.005 && m.crest > IPULSE.proof && m.crest < IPULSE.burst);
  assert.ok(Number.isNaN(m.tBurst), 'the crests do not reach burst');
  assert.match(ipulse([1, 0, 0, 0]).rd.text, /mean peak 9\.53 MPa < MEOP 10\.02/);
  assert.match(ipulse([1, 1, 0, 0]).rd.text, /below the 8\.2% threshold · a tenth in 18 ms/);
  assert.match(ipulse([1, 1, 1, 0]).rd.text, /33% p-p · mean 10\.16 > MEOP 10\.02 · crests 11\.8 > proof 11\.0 MPa/);
  assert.match(ipulse([1, 1, 1, 1]).rd.text, /1% decays · 2, 5, 20% reach 90% of 33% p-p in 31, 11, 2 ms/);
});

test('shear locking: the plane-stress Q4 model gives Abaqus Table 4-1, and refining only the depth looks converged', () => {
  const meshes = SLOCK.meshes.map(([ny, nx]) => cantileverQ4(ny, nx));
  meshes.forEach((m, i) => assert.ok(Math.abs(m.tip - SLOCK.cps4[i]) < 0.0005, `mesh ${i}`));
  assert.ok(Math.abs(meshes[0].sig - SLOCK.sig1) < 0.0005);
  assert.ok(Math.abs(cantileverQ4(8, 12).tip - SLOCK.depth[0]) < 0.0005);
  assert.ok(Math.abs(cantileverQ4(4, 24).tip - SLOCK.uniform[1]) < 0.0005);
  assert.ok(Math.abs(cantileverQ4(8, 48).tip - SLOCK.uniform[2]) < 0.0005);
  assert.equal(slkShear(25, 5), 12.5);
  const st = slkStudies();
  assert.equal(st.depth.kind, 'converged');
  assert.equal(st.uniform.kind, 'monotonic');
  assert.ok(Math.abs(st.uniform.p - 0.21) < 0.005);
  assert.ok(Math.abs(st.uniform.asymptotic - 1.49) < 0.005);
  assert.match(slock([1, 1, 0, 0]).rd.text, /CPS4 1×6: tip 0\.074 × beam theory · root stress 0\.070 ×/);
  assert.match(slock([1, 1, 1, 0]).rd.text, /0\.242 → 0\.242 \(Table 4-1\) · uniform study: p = 0\.21/);
  assert.match(slock([1, 1, 1, 1]).rd.text, /CPS4 0\.074 · CPS4R 20\.3 · CPS8 0\.994/);
});

test('retaining ring: a 2 mm chamfer lengthens the lever arm 5.5 times and the ring turns as far at 5.55 kN as at 30.8 kN', () => {
  // Seeger's lever arms and catalogue values for DIN 471 35 × 1.5
  assert.ok(Math.abs(dshArm() - 0.37) < 1e-9);
  assert.ok(Math.abs(dshArm(DISH.g) - 2.05) < 1e-9);
  assert.ok(Math.abs(dshArm(DISH.g) / dshArm() - 5.54) < 0.005);
  // the same moment, so the same turn of about 11 degrees
  assert.ok(Math.abs(DISH.FR * dshArm() - DISH.FRg * dshArm(DISH.g)) / (DISH.FR * dshArm()) < 0.002);
  assert.equal(Math.round(dshTurn(DISH.FR, dshArm())), 11);
  assert.equal(Math.round(dshTurn(DISH.FRg, dshArm(DISH.g))), 11);
  assert.ok(Math.abs(dshCap(1) - 11.1) < 1e-9);
  assert.equal(dshCap(0.3), DISH.FR, 'a small chamfer does not reduce the rating');
  assert.ok(Math.abs((DISH.FRg * DISH.g) / DISH.FR - 0.36) < 0.005);
  assert.ok(Math.abs(dshGroove(DISH.edge) - 12.46) < 1e-9);
  assert.ok(Math.abs(dshMove(DISH.FR, dshArm()) - 0.07) < 0.001);
  assert.ok(Math.abs(dshMove(DISH.FRg, dshArm(DISH.g)) - 0.39) < 0.005);
  assert.match(dish([1, 0, 0, 0]).rd.text, /lever arm 0\.37 mm · ring 30\.8 kN · groove 17\.8 kN/);
  assert.match(dish([1, 1, 0, 0]).rd.text, /F = 30\.8 kN · moment 11\.4 N·m · ring turns 10\.9°/);
  assert.match(dish([1, 1, 1, 0]).rd.text, /load above 5\.55 kN: not given by the catalogue/);
  assert.equal(dish([1, 1, 0, 0]).loadT.x, dish([1, 1, 0, 0]).loadL.x1, 'the name of the load moves with its line');
  assert.match(dish([1, 1, 1, 1]).rd.text, /groove 17\.8 kN governs · 0\.3 mm edge break: 12\.5 kN/);
  assert.equal(dish([1, 1, 1, 1]).washG.opacity, 1);
});

test('shear locking and retaining ring: the drawing does not jump where a step starts', () => {
  const e = 1e-9;
  for (const [a, b] of [[[1, 0, 0, 0], [1, e, 0, 0]], [[1, 1, 0, 0], [1, 1, e, 0]], [[1, 1, 1, 0], [1, 1, 1, e]]]) {
    assert.equal(dish(a).ring.transform, dish(b).ring.transform);
    assert.equal(dish(a).part.points, dish(b).part.points);
  }
  assert.deepEqual(slock([1, 1, 0, 0]).cb0, slock([1, 1, e, 0]).cb0);
  assert.equal(slock([1, 1, 0, 0]).enG.opacity, slock([1, 1, e, 0]).enG.opacity);
  assert.equal(slock([1, 1, 1, 0]).studyG.opacity, slock([1, 1, 1, e]).studyG.opacity);
  assert.equal(slock([1, 1, 1, 0]).flagG.opacity, slock([1, 1, 1, e]).flagG.opacity);
  // the instability zoom fades its old trace out before it draws the new one
  for (const [a, b] of [[[1, 0, 0, 0], [1, e, 0, 0]], [[1, 1, 0, 0], [1, 1, e, 0]]]) {
    for (const key of ['zw', 'zm', 'zs']) assert.deepEqual(ipulse(a)[key], ipulse(b)[key], key);
  }
  for (let u = 0; u <= 1.0001; u += 0.01) assert.doesNotMatch(dish([1, 1, 1, u]).rd.text, /support washer · lever arm 2\.05/);
  // the washer readout does not pair the washer with the chamfer arm
  assert.match(dish([1, 1, 1, 0.1]).rd.text, /a support washer slides in/);
});

test('ultrasound ring-down: the first echo differs by 0.7 dB and the tenth by 6.7 dB', () => {
  assert.ok(Math.abs(rdnBack(true) + 0.926) < 0.0005);
  assert.ok(Math.abs(rdnBack(false) + 1) < 0.0001);
  assert.ok(Math.abs(rdnFront() + 0.938) < 0.0005);
  assert.ok(Math.abs(rdnTrip() - 0.471) < 0.0005);
  assert.ok(Math.abs(1 - rdnBack(true) ** 2 - 0.143) < 0.001, 'about 14% of the energy goes into the rubber');
  const db = [1, 5, 10, 20].map((n) => Number(rdnDb(n).toFixed(2)));
  assert.deepEqual(db, [-0.67, -3.35, -6.7, -13.4]);
  assert.ok(Math.abs(rdnRatio(10) - 0.462) < 0.001);
  assert.ok(Math.abs(rdnEcho(10, false) - 0.56) < 0.002);
  assert.ok(Math.abs(rdnEcho(10, true) - 0.259) < 0.002);
  assert.equal(RDOWN.tr.x0 + RDOWN.tr.sx * RDOWN.n * rdnTrip() < RDOWN.tr.x0 + RDOWN.tr.sx * 10, true, 'echo 20 is on the time axis');
  assert.match(ringdown([1, 0, 0, 0]).rd.text, /wall 1\.38 mm · EPDM 2 mm · round trip 0\.47 µs/);
  assert.match(ringdown([1, 1, 0, 0]).rd.text, /bonded R = −0\.93 · unbond R = −1\.00 · 0\.7 dB \(7%\)/);
  assert.match(ringdown([1, 1, 0.45, 0]).rd.text, /echo 10 · bonded 0\.46 × unbond · −6\.7 dB/);
  assert.match(ringdown([1, 1, 1, 0]).rd.text, /echo 20 · bonded 0\.21 × unbond · −13\.4 dB/);
});

test('wet leak path: the bubble point, the drying time and the slot', () => {
  const d = lkDiameter(lkToSI(1e-5, 'atmccs'), 3e-3, 700e3 + lkAtm, lkAtm, lkGasKey('he'));
  assert.ok(Math.abs(wpD() - d) < 1e-15, 'the allowable path of the leak-testing page');
  assert.ok(Math.abs(wpD() * 1e6 - 1.665) < 0.001);
  assert.ok(Math.abs(wpBubble(0) / 1000 - 174.8) < 0.1);
  assert.ok(Math.abs(wpBubble(WPATH.thetaLo) / 1000 - 57.6) < 0.1);
  assert.ok(Math.abs(wpProofFlow() - 5.4) < 0.05);
  assert.ok(Math.abs(wpLeak(0.1) / 1.04e-6 - 1) < 0.01);
  assert.ok(Math.abs(wpLeak(0.1) / wpLeak(0.1, WPATH.Lseal) - 2.18) < 0.01, 'the wall path leaks 2.2 times the allowable path');
  assert.ok(Math.abs(wpLeak(0.7) / 2.18e-5 - 1) < 0.01);
  assert.ok(Math.abs(wpDryTime(WPATH.L) - 1.35) < 0.005);
  assert.ok(Math.abs(wpDryTime(WPATH.L10) - 71.1) < 0.1);
  assert.ok(Math.abs(wpDryTime(WPATH.L / 2, WPATH.purge) * 60 - 3.0) < 0.05);
  assert.ok(Math.abs(wpDryTime(WPATH.L10 / 2, WPATH.purge) - 2.63) < 0.01);
  assert.ok(Math.abs(wpClear(0.7) * 1000 - 20.9) < 0.1);
  assert.ok(Math.abs(wpSlot() * 1e6 - 0.131) < 0.001);
  assert.ok(Math.abs(wpSlotBubble(0) / 1e6 - 1.108) < 0.002);
  assert.ok(wpBubble(0) > WPATH.test * 1e6 && wpBubble(WPATH.thetaLo) < WPATH.test * 1e6, 'the 100 kPa check holds only for small contact angles');
  assert.match(wetpath([1, 0, 0, 0]).rd.text, /drained · the path stays full/);
  assert.match(wetpath([0.3, 0, 0, 0]).rd.text, /proof 11 MPa · 5\.4 µL\/h through the path · 0\.09 µL in a 1 min hold/);
  assert.match(wetpath([1, 1, 0, 0]).rd.text, /bubble point 175 kPa \(θ = 0\) · flow 0 · pass/);
  assert.match(wetpath([1, 1, 0.7, 0]).rd.text, /t = 1\.35 h · path empty · He 1\.0 × 10⁻⁶ std cm³\/s · 2\.2 × the limit/);
  assert.match(wetpath([1, 1, 1, 0]).rd.text, /water goes out in 21 ms/);
  assert.match(wetpath([1, 1, 1, 0.3]).rd.text, /3 min for the wall path/);
  assert.match(wetpath([1, 1, 1, 1]).rd.text, /0\.13 µm or less · holds 1\.1 MPa or more/);
});

test('chilldown: the cold check passes, warm bolts make the joint slack, and a soft joint keeps 6 kN', () => {
  for (const key of ['al', 'aus', 'invar']) for (const T of [90.2, 120, 200, 250, 292]) assert.ok(Math.abs(chlC(key, T) - cryoContraction(key, T).value) < 1e-12, key + ' ' + T);
  const t8 = boltThreads.find((x) => x.name === 'M8');
  const A = matList.find((m) => m.name === 'A286 (Fe-Ni-Cr)');
  const Al = matList.find((m) => m.name === 'Al 6061-T6');
  assert.ok(Math.abs(chlKb() - boltKb(t8, A.E, 20, 0)) < 1e-6);
  assert.ok(Math.abs(chlKm() - boltKm(t8.d, 1.5 * t8.d, 20, Al.E)) < 1e-6);
  assert.equal(CHILL.Eb, A.E);
  assert.equal(CHILL.Em, Al.E);
  assert.ok(Math.abs(chlK() / 1000 - 162.6) < 0.05);
  const cold = 12000 + cryoShift(20, cryoContraction('aus', 90.2).value, cryoContraction('al', 90.2).value, chlKb(), chlKm());
  assert.ok(Math.abs(chlF(90.2, 90.2) - cold) < 1e-6);
  assert.ok(Math.abs(chlF(90.2, 90.2) / 1000 - 8.54) < 0.005);
  assert.ok(Math.abs(chlF(90.2, 293) / 1000 + 0.23) < 0.005, 'warm bolts: slack');
  assert.ok(Math.abs(chlCross() - 208.9) < 0.1);
  assert.ok(chlF(90.2, 293, CHILL.kSoft) >= 6000 && chlF(90.2, 293, CHILL.kSoft) < 6010);
  assert.ok(Math.abs(chlF(90.2, 90.2, CHILL.kSoft) / 1000 - 10.3) < 0.01);
  assert.equal(Math.round(chlSpring() / 1000), 156);
  const sp = chlSpacer();
  assert.ok(Math.abs(sp.s - cryoSpacer(20, cryoContraction('aus', 90.2).value, cryoContraction('al', 90.2).value, cryoContraction('invar', 90.2).value)) < 1e-9);
  assert.ok(Math.abs(sp.bound / 1000 - 2.14) < 0.01, 'the spacer as cold as the flange');
  assert.ok(Math.abs(sp.warm / 1000 - 2.58) < 0.01, 'the spacer at 293 K');
  assert.match(chill([1, 0, 0, 0]).rd.text, /grip 75\.2 µm, bolt 54\.0 µm · difference 21\.3 µm · 8\.54 kN \(−29%\)/);
  assert.match(chill([1, 1, 0, 0]).rd.text, /flange 209 K, 84 K colder · 6\.0 kN/);
  assert.match(chill([1, 1, 0.6, 0]).rd.text, /flange 90\.2 K · grip 75\.2 µm shorter · 0 kN: slack/);
  assert.match(chill([1, 1, 1, 0.45]).rd.text, /joint 79\.7 kN\/mm · warm bolts 6\.0 kN · cold 10\.3 kN/);
  assert.match(chill([1, 1, 1, 1]).rd.text, /spring stack · joint 79\.7 kN\/mm · warm bolts 6\.0 kN · cold 10\.3 kN/);
  for (let u = 0; u <= 1.0001; u += 0.005) for (const q of [[1, 1, u, 0], [1, 1, 1, u]]) assert.doesNotMatch(chill(q).rd.text, /−|-\d/, 'no negative preload');
  assert.match(wetpath([1, 1, 0.3, 0]).rd.text, /water still in the path · can open earlier/);
  assert.equal(wetpath([1, 1, 0.9, 0]).heP.text, '700 kPa');
  assert.equal(wetpath([1, 1, 1, 0.1]).heG.opacity, 0);
});

test('ring-down, wet path and chilldown: the drawing does not jump where a step starts', () => {
  const e = 1e-9;
  const strip = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'stat' && k !== 'rd'));
  for (const fn of [ringdown, wetpath, chill]) {
    for (const [a, b] of [[[1, 0, 0, 0], [1, e, 0, 0]], [[1, 1, 0, 0], [1, 1, e, 0]], [[1, 1, 1, 0], [1, 1, 1, e]]]) {
      assert.deepEqual(strip(fn(b)), strip(fn(a)), fn.name + ' ' + JSON.stringify(b));
    }
  }
});

test('cold motor: the bonded case stays below the dew point for hours', () => {
  const D = material('D6AC (AMS 6431)');
  const E = material('EPDM insulation (aramid filled)');
  const P = material('Composite propellant, HTPB type (illustrative)');
  assert.deepEqual(SWEAT.steel, [D.k, D.rho, D.cp]);
  assert.deepEqual(SWEAT.epdm, [E.k, E.rho, E.cp]);
  assert.deepEqual(SWEAT.prop, [P.k, P.rho, P.cp]);
  assert.ok(Math.abs(swDew() - 9.255) < 0.002, 'Magnus, WMO constants');
  assert.ok(Math.abs(swDew(20, 0.3) - 1.882) < 0.002);
  assert.ok(Math.abs(swTau() - 649) < 0.5, 'the page: 649 s');
  assert.ok(Math.abs(swBareTime(0) / 60 - 11.88) < 0.01 && Math.abs(swBareTime(swDew()) / 60 - 18.59) < 0.01);
  assert.ok(Math.abs(swVap() * SWEAT.bag * 1000 - 4.3) < 0.1, 'about 4 g in the bag');
  const m = swModel();
  assert.ok(Math.abs(m.slow.zero / 3600 - 4.93) < 0.02 && Math.abs(m.slow.dew / 3600 - 10.67) < 0.02);
  assert.ok(Math.abs(m.fast.zero / 3600 - 1.15) < 0.02 && Math.abs(m.fast.dew / 3600 - 4.5) < 0.02);
  assert.ok(Math.abs(swAt(m.slow.Ts, 3600) + 16.1) < 0.05 && Math.abs(swAt(m.slow.Tb, 3600) + 39.87) < 0.05);
  assert.ok(Math.abs(swAt(m.fast.dep, m.fast.dew) - 0.54) < 0.01, 'water by the dew point, none runs off');
  const sl = swRun(8, true);
  assert.ok(swAt(sl.dep, sl.dew) > 0.7, 'still air with latent heat collects more: the 0.54 is not a band bound');
  // the same model at dt 10 s and 100 cells (convergence)
  const fs = swRun(8, false, 0.5, 10, 100);
  const ff = swRun(15, true, 0.5, 10, 100);
  for (let t = 600; t <= 12 * 3600; t += 300) {
    assert.ok(Math.abs(swAt(m.slow.Ts, t) - swAt(fs.Ts, t)) < 0.3);
    assert.ok(Math.abs(swAt(m.fast.Ts, t) - swAt(ff.Ts, t)) < 0.5);
  }
  // the semi-infinite bound with no wall: warmer than the model at 1 h
  const K = 0.4 / Math.sqrt(Math.PI * (0.4 / (1770 * 1300)) * 3600);
  assert.ok((8 * 20 - 40 * K) / (8 + K) > swAt(m.slow.Ts, 3600));
  // the drier hall
  assert.ok(Math.abs(swRun(15, true, 0.3).dew / 3600 - 2.02) < 0.02);
  assert.ok(Math.abs(swCross(m.slow.Ts, swDew(20, 0.3)) / 3600 - 5.81) < 0.02);
  assert.match(sweat([1, 0, 0, 0]).rd.text, /0 °C at 11\.9 min · dew point 9\.3 °C at 18\.6 min · τ = 649 s/);
  assert.match(sweat([1, 1, 0, 0]).rd.text, /after 1 h · case −16\.1 °C · bore −39\.9 °C/);
  assert.match(sweat([1, 1, 1, 0]).rd.text, /dew point after 4\.5 to 10\.7 h · water by then in moving air: 0\.54 kg\/m²/);
  assert.match(sweat([1, 1, 1, 0.2]).rd.text, /0\.5 m³ of air holds about 4 g of water/);
  assert.match(sweat([1, 1, 1, 1]).rd.text, /hall at 30% RH · dew point 1\.9 °C · still air: 5\.8 h below it/);
  for (let u = 0; u <= 1.0001; u += 0.01) for (const q of [[u, 0, 0, 0], [1, u, 0, 0], [1, 1, u, 0], [1, 1, 1, u]]) assert.doesNotMatch(sweat(q).rd.text, /-0\.0|−0\.0|NaN/);
});

test('thread cure: data-sheet strength, NESC torques and the direct check', () => {
  assert.ok(Math.abs(CURE.nm - 4.4482216152605 * 0.0254) < 1e-12);
  assert.equal(cureNm(7.4), '0.84');
  assert.equal(cureNm(CURE.hold), '0.45');
  assert.equal(cureNm(CURE.inst + CURE.hold), '4.52');
  assert.equal(cureNm(CURE.blind078[2]), '0.42');
  assert.equal(cureNm(CURE.flood078[2]), '0.82');
  for (const a of [CURE.b3, CURE.b4, CURE.b5, CURE.b7, CURE.b8, CURE.blind078, CURE.flood078]) assert.ok(a[0] <= a[2] && a[2] <= a[1] && a[3] > 0);
  assert.ok(Math.abs(cureX(0.25) - 520) < 1e-9 && Math.abs(cureX(504) - 840) < 1e-9 && Math.abs(cureX(72) - 758.2) < 0.1);
  assert.equal(cureYt(0), 250);
  assert.equal(cureYt(1.25), 90);
  assert.equal(cureYp(100), 90);
  assert.equal(cureAt(CURE.steel, 1), 67);
  assert.equal(cureAt(CURE.stainless, 24), 31);
  assert.ok(cureYt(CURE.b7[1] * CURE.nm) > 90, 'the highest bar fits the axis');
  assert.match(cure([1, 0, 0, 0]).rd.text, /078 lot limits: 3\/8-24 zinc-plated steel, 24 h, 1\.13 to 2\.82 N·m/);
  assert.equal(cure([1, 0.4, 0, 0]).curT.text, '48 h');
  assert.match(cure([1, 0.5, 0, 0]).rd.text, /48 h · 17 µL on bolt · mean 0\.84 N·m · 0\.45 N·m hold: 2 of 10 moved/);
  assert.equal(cure([1, 0.65, 0, 0]).curT.text, '72 h');
  assert.match(cure([1, 0.68, 0, 0]).rd.text, /72 h · 25 µL in nut, or 35 \+ 25 µL · means 0\.97, 0\.88 N·m · none moved/);
  assert.match(cure([1, 1, 0.45, 0]).rd.text, /16 bolts, 0\.23 to 0\.73 N·m · most roots wet/);
  assert.match(cure([1, 1, 0.6, 0]).rd.text, /0\.51 to 1\.02 N·m · not fully cured/);
  assert.equal(cure([1, 1, 1, 0]).curT.text, '16 d');
  assert.equal(cure([1, 1, 1, 0]).hold.opacity, 0.25);
  assert.match(cure([1, 1, 1, 1]).rd.text, /hold 4\.07 \+ 0\.45 = 4\.52 N·m for 2 s/);
  assert.equal(cure([1, 1, 1, 1]).dvAdd.width, 27.12);
});

test('melt: Furuya\'s extreme-value lines and Murakami\'s equation at the same hardness', () => {
  assert.ok(Math.abs(mltY(781) - -Math.log(-Math.log(0.5))) < 1e-12, 'T = 2 at V0');
  assert.ok(Math.abs(mltA('dbl', 1.9e7) - 47) < 1 && Math.abs(mltA('one', 1.9e7) - 138) < 1, 'Furuya: 47 and 138 µm at 150 kg');
  assert.ok(Math.abs(mltA('dbl', MELT.Vs) - mltA('one', MELT.Vs)) < 1.5, 'the coupon cannot tell them apart');
  assert.equal(Math.round(mltA('dbl', MELT.Vl)), 16);
  assert.equal(Math.round(mltA('one', MELT.Vl)), 28);
  const r = mltRatio(1.9e7);
  assert.ok(r > 0.83 && r < 0.84);
  assert.ok(Math.abs(mltSw(611, 47) / mltSw(611, 138) - (47 / 138) ** -(1 / 6)) < 1e-12);
  assert.ok(Math.abs(mltXs(10) - MELT.strip.x0) < 1e-9 && Math.abs(mltXc(1e8) - (MELT.chart.x0 + MELT.chart.w)) < 1e-9);
  assert.match(melt([1, 1, 0, 0]).ringAT.text, /^11 to 12 µm$/);
  assert.match(melt([1, 1, 0, 0]).ringBT.text, /^11 to 12 µm$/);
  assert.match(melt([1, 0.8, 0, 0]).rd.text, /almost identical/);
  assert.match(melt([1, 1, 1, 0]).rd.text, /47 µm against 138 µm · Murakami: 16% lower/);
  assert.match(melt([1, 1, 1, 1]).rd.text, /attachments/);
  const end = melt([1, 1, 1, 0]);
  assert.ok((Number(end.ringB.r) - 3) / (Number(end.ringA.r) - 3) > 2.5, 'the single-melt record is much larger');
  for (let k = 0; k < 4; k++) for (let u = 0; u <= 1.0001; u += 0.02) {
    const s = melt([0, 1, 2, 3].map((i) => (i < k ? 1 : i === k ? u : 0)));
    assert.ok(s.stat.text.length + s.rd.text.length <= 105, s.rd.text);
  }
});

test('cold motor, thread cure and melt: the drawing does not jump where a step starts', () => {
  const e = 1e-9;
  const strip = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'stat' && k !== 'rd'));
  for (const fn of [sweat, cure, melt]) {
    for (const [a, b] of [[[1, 0, 0, 0], [1, e, 0, 0]], [[1, 1, 0, 0], [1, 1, e, 0]], [[1, 1, 1, 0], [1, 1, 1, e]]]) {
      assert.deepEqual(strip(fn(b)), strip(fn(a)), fn.name + ' ' + JSON.stringify(b));
    }
  }
});

test('blister: the copied temperatures and pressures match aeroheating.ts on the worked example', () => {
  assert.ok(Math.abs(blAtmosphere(6).p / 1000 - BLIS.burn.pa) < 0.001);
  assert.ok(Math.abs(blAtmosphere(12).p / 1000 - BLIS.coast.pa) < 0.001);
  assert.ok(Math.abs(blAtmosphere(0).p / 1000 - BLIS.pS) < 0.001);
  const m = (key: string) => matList.find((x: any) => x.key === key) as any;
  const cf = m(blDefaults.cfrpCase);
  const ck = m('cork-phenolic-norcoat-type');
  const flight = [{ duration: 9, mach: 2.5, hKm: 6 }, { duration: 20, mach: 3, hKm: 12 }];
  const wall = { mat: { k: cf.kz, rho: cf.rho, cp: cf.cp }, thickness: 1.196e-3 };
  const tl = 0.002;
  const tps = { mat: { k: ck.k, rho: ck.rho, cp: 1700 }, thickness: tl };
  const r: any = blCaseHeating({ phases: flight, x: 1.5, laminar: false, wall, tps, t0: 20, limit: 120 });
  const at = (ts: number) => r.caseHot[r.t.findIndex((v: number) => v >= ts - 1e-9)];
  assert.ok(Math.abs(at(9) - BLIS.burn.t) < 0.01, `${at(9)}`);
  assert.ok(Math.abs(at(29) - BLIS.coast.t) < 0.01, `${at(29)}`);
  // the harmonic mean (in K) of the layer profile at the end of the flight, in °C
  const harmonic = (run: any) => {
    const pEnd = run.r.profiles.find((q: any) => q.label === 'end');
    assert.ok(Math.abs(pEnd.t - 29) < 1e-6);
    const s = pEnd.s.filter((x: number) => x < tl);
    let w = 0, inv = 0;
    for (let i = 0; i < s.length; i++) {
      const a = i === 0 ? 0 : (s[i - 1] + s[i]) / 2, b = i === s.length - 1 ? tl : (s[i] + s[i + 1]) / 2;
      w += b - a;
      inv += (b - a) / (pEnd.T[i] + 273.15);
    }
    return w / inv - 273.15;
  };
  // the worst case: pores connected, gas at the harmonic mean of the layer at the end of the coast
  const harm = harmonic(r);
  assert.ok(Math.abs(harm - BLIS.worst.t) < 0.1, `harmonic mean ${harm}`);
  assert.ok(BLIS.worst.t > cf.maxT, 'the connected-pore gas is hotter than the bond limit');
  // the cold case of the text: the example flight from a -40 °C start, pores at ground pressure at -40 °C: about 7 mm
  const rc: any = blCaseHeating({ phases: flight, x: 1.5, laminar: false, wall, tps, t0: -40, limit: 120 });
  const gasCold = (101.325 * (harmonic(rc) + 273.15)) / 233.15;
  assert.equal(Math.round(blCrit(gasCold)), 7, `cold case ${gasCold} kPa`);
  // if the layer comes off at any time in the flight, the bare case passes 120 °C within about 2.5 s
  let slowest = 0;
  for (let tL = 1; tL <= 28; tL++) {
    const rest = tL < 9 ? [{ duration: 9 - tL, mach: 2.5, hKm: 6 }, { duration: 20, mach: 3, hKm: 12 }] : [{ duration: 29 - tL, mach: 3, hKm: 12 }];
    const q: any = blCaseHeating({ phases: rest, x: 1.5, laminar: false, wall, tps: null, t0: at(tL), limit: 120 });
    assert.ok(q.tCross !== null, `loss at ${tL} s`);
    slowest = Math.max(slowest, q.tCross);
  }
  // the texts give the next half second above the slowest case (2.45 s, for a loss at 9 s)
  const within = (Math.ceil(slowest * 2 - 1e-9) / 2).toFixed(1);
  assert.equal(within, '2.5', `slowest ${slowest}`);
  // the cork surface passes 200 °C within 2 s
  const t200 = r.t[r.surface.findIndex((v: number) => v >= 200)];
  assert.ok(t200 > 1 && t200 < 2, `surface at 200 °C at ${t200} s`);
  // these numbers as the component and the state function write them
  const one = readFileSync(new URL('../src/components/GasBlister.astro', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  for (const txt of [
    `From a −40 °C start, with the pores at ground pressure there, it is about ${Math.round(blCrit(gasCold))} mm (computed here)`,
    `passes 120 °C within about ${within} s (computed here)`,
    `the cork surface of the example passes 200 °C within ${Math.ceil(t200)} s (computed here)`,
    `a mean of the layer temperatures, ${harm.toFixed(1)} °C at the end of the coast`,
    `That is ${harm.toFixed(1)} °C at the end of the coast`,
  ]) assert.ok(one.includes(txt), txt);
  assert.equal(blister([1, 1, 1, 1]).rd.text, `if the layer comes off: bare case at 120 °C within ${within} s (example)`);
});

test("blister: Cruse's Table I, the states and the crack order", () => {
  // the printed products, and the mean and range in kPa√m
  for (const q of BLIS.t1) assert.ok(Math.abs(q.dp * Math.sqrt(q.a) - q.k) <= 0.11, `${q.a} ${q.dp}`); // D2 is printed 8.7 for 8.8
  assert.ok(Math.abs(blK.mean - 10.946) < 0.002 && Math.abs(blK.lo - 9.56) < 0.01 && Math.abs(blK.hi - 12.94) < 0.01);
  assert.ok(Math.abs(blGas(BLIS.coast.t) - 128.18) < 0.01);
  const dB = blDp(BLIS.burn.pa, BLIS.burn.t), dC = blDp(BLIS.coast.pa, BLIS.coast.t);
  assert.ok(Math.abs(dB - 59.22) < 0.01 && Math.abs(dC - 108.85) < 0.01);
  assert.equal(Math.round(blCrit(dB)), 68);
  assert.equal(Math.round(blCrit(dC)), 20);
  assert.ok(Math.abs((dC / dB) ** 2 - 3.379) < 0.001, 'the shrink does not depend on K');
  // the drawn disbonds: 100 mm cracks by burnout and 40 mm by the end of the coast for every K of Table I; 12 mm holds
  assert.ok(blDpc(100, blK.hi) < dB && blDpc(40, blK.lo) > dB && blDpc(40, blK.hi) < dC && blDpc(12, blK.lo) > dC);
  const s2 = blister([1, 1, 0, 0]), s3 = blister([1, 1, 1, 0]);
  assert.deepEqual([0, 1, 2].map((i) => s2[`ck${i}`]['fill-opacity']), [1, 0, 0]);
  assert.deepEqual([0, 1, 2].map((i) => s3[`ck${i}`]['fill-opacity']), [1, 1, 0]);
  assert.match(String(blister([1, 0.95, 0, 0]).rd.text), /^end of burn: 47\.2 kPa, 34\.7 °C · Δp 59\.2 kPa · cracks above 68 mm$/);
  assert.match(String(blister([1, 1, 0.9, 0]).rd.text), /^end of coast: 19\.3 kPa, 97\.7 °C · Δp 108\.9 kPa · cracks above 20 mm$/);
  assert.match(String(s3.rd.text), /^end of coast, altitude alone: Δp 82\.0 kPa · heat adds 26\.9 kPa$/);
  // the worst case: a vacuum with the gas of connected pores. Its line is inside the chart, above the 150 tick
  const dW = blDp(BLIS.worst.pa, BLIS.worst.t);
  assert.ok(Math.abs(dW - 152.38) < 0.05 && Math.round(blCrit(dW)) === 10);
  assert.ok(blDpc(12) < dW, 'on the mean line, the 12 mm disbond would crack in the worst case');
  assert.ok(blY(dW) >= blY(160) && blY(dW) <= blY(150), 'the worst line is inside the chart, above the 150 tick');
  assert.equal(BLIS.ch.pMax * BLIS.ch.sy, 180);
  assert.match(String(blister([1, 1, 1, 0.1]).rd.text), /^dashed: vacuum, gas at 167\.7 °C · Δp 152\.4 kPa · cracks above 10 mm$/);
  assert.ok(blister([1, 1, 1, 0.1]).worst.opacity === 1);
  assert.match(String(blister([1, 1, 1, 1]).rd.text), /^if the layer comes off: bare case at 120 °C within 2\.5 s \(example\)$/);
  assert.equal(blister([1, 1, 1, 0.7]).rd.text, 'sealed-edge panel test: as USBI tested MSA-1 · no standard cited');
  // the gauge and the chart labels name the same state as the readout
  assert.equal(blister([1, 1, 0, 0]).gauge.text, '47.2 kPa · 34.7 °C');
  assert.equal(blister([1, 1, 0, 0]).cdT.text, 'critical 68 mm');
  assert.equal(blister([1, 1, 1, 1]).cdT.text, 'critical 20 mm');
  assert.equal(blister([1, 1, 1, 1]).dpT.text, 'Δp 108.9 kPa');
  // the sealed panel never shows a negative lift or pressure difference, and the open panel shows no dome
  assert.equal(blister([1, 0, 0, 0]).dpT.text, 'Δp 0.0 kPa');
  assert.equal(blDome(0, 0).fn, blister([1, 0, 0, 0]).fn0.d);
  // the panels stay in step 4 with their cracks; the callout comes after the section label has gone
  for (let u = 0; u <= 1.0001; u += 0.01) {
    const s = blister([1, 1, 1, u]);
    assert.equal(s.pan.opacity, 1, `step 4 at ${u}`);
    assert.ok(num(s.secL.opacity) * num(s.call.opacity) === 0, `step 4 at ${u}`);
    for (const i of [0, 1, 2]) assert.equal(s[`ck${i}`]['fill-opacity'], s3[`ck${i}`]['fill-opacity'], `crack ${i} in step 4`);
  }
  assert.equal(s3.lim.opacity, 0);
  assert.equal(blister([1, 1, 1, 1]).lim.opacity, 1);
});

test('blister: readouts fit, nothing reads -0.0 or NaN, and the labels stay inside the drawing', () => {
  const ms = BLIS.ms, total = ends(ms)[ms.length - 1];
  for (let t = 0; t <= total; t += total / 400) {
    const s = blister(progress(ms, t));
    const n = String(s.stat.text).length + String(s.rd.text).length;
    assert.ok(n <= 105, `${n}: ${s.stat.text} | ${s.rd.text}`);
    for (const [k, a] of Object.entries(s)) for (const v of Object.values(a)) assert.doesNotMatch(String(v), /NaN|Infinity|undefined|-0\.0|−0\.0/, `${k} at ${t}`);
    // the critical-size label (about 6.7 units a character) ends inside the 860 unit drawing
    assert.ok(num(s.cdT.x) + 6.7 * String(s.cdT.text).length <= 850, `${s.cdT.text} at x ${s.cdT.x}`);
    assert.ok(num(s.dpL.y1) <= BLIS.ch.y0 && num(s.dpL.y1) >= blY(BLIS.ch.pMax));
  }
});

test('blister: the drawing does not jump where a step starts', () => {
  const e = 1e-9;
  const strip = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'stat' && k !== 'rd'));
  for (const [a, b] of [[[1, 0, 0, 0], [1, e, 0, 0]], [[1, 1, 0, 0], [1, 1, e, 0]], [[1, 1, 1, 0], [1, 1, 1, e]]]) {
    assert.deepEqual(strip(blister(b)), strip(blister(a)), JSON.stringify(b));
  }
});

test('external heating page: the gas animation, its texts and its sources', () => {
  const page = readFileSync(new URL('../src/content/docs/motor/external-heating.mdx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(page, /\n### When the finish seals gas into the layer\n/);
  assert.match(page, /\n<GasBlister \/>\n/);
  assert.ok(page.includes('(#when-the-finish-seals-gas-into-the-layer)'), 'the bond bullet links to the animation');
  assert.ok(!page.includes('A disbond lets the hot surface reach the case.'));
  for (const ref of ['NASA CR-192522 (1993)', 'https://ntrs.nasa.gov/citations/19930011723', 'HAER No. TX-116', '[ ] mm across']) assert.ok(page.includes(ref), ref);
  // the numbers written in the component are the numbers of the model
  const src = readFileSync(new URL('../src/components/GasBlister.astro', import.meta.url), 'utf8');
  const f = (x: number) => x.toFixed(1);
  const dB = blDp(BLIS.burn.pa, BLIS.burn.t), dC = blDp(BLIS.coast.pa, BLIS.coast.t), dW = blDp(BLIS.worst.pa, BLIS.worst.t), dA = blDp(BLIS.coast.pa, BLIS.tS);
  for (const txt of [
    `${f(BLIS.burn.pa)} kPa, with the gas at the bond temperature, ${f(BLIS.burn.t)} °C. Δp is ${f(dB)} kPa, so disbonds over about ${Math.round(blCrit(dB))} mm across crack (${Math.round(blCrit(dB, blK.lo))} to ${Math.round(blCrit(dB, blK.hi))} mm;`,
    `the air is at ${f(BLIS.coast.pa)} kPa and the bond at ${f(BLIS.coast.t)} °C. The gas is at ${f(blGas(BLIS.coast.t))} kPa, and Δp is ${f(dC)} kPa`,
    `Disbonds over about ${Math.round(blCrit(dC))} mm across crack (${Math.round(blCrit(dC, blK.lo))} to ${Math.round(blCrit(dC, blK.hi))} mm;`,
    `The altitude alone gives ${f(dA)} kPa. The heat adds ${f(dC - dA)} kPa`,
    `${f(BLIS.worst.t)} °C at the end of the coast. In a vacuum, Δp is then ${f(dW)} kPa, and disbonds over about ${Math.round(blCrit(dW))} mm crack (${Math.round(blCrit(dW, blK.lo))} to ${Math.round(blCrit(dW, blK.hi))} mm;`,
    `the mean of Table I (${f(blK.lo)} to ${f(blK.hi)} kPa√m)`,
  ]) assert.ok(src.includes(txt), txt);
  assert.ok(blCrit(dC) / blCrit(dB) < 1 / 3, 'less than a third of the burnout size');
  assert.doesNotMatch(src, /<p>|—/);
  // every other number that the texts give and the model can compute
  const one = src.replace(/\s+/g, ' ');
  const as = BLIS.t1.map((q) => 50.8 * q.a), ps = BLIS.t1.flatMap((q: any) => [q.lo ?? q.dp, q.hi ?? q.dp]).map((x: number) => x * BLIS.psi);
  const range = `${Math.round(Math.min(...as))} to ${Math.round(Math.max(...as))} mm`;
  const c1 = BLIS.t1[1], fit = blFit(), wet = blWet();
  const kB = blKept(blGas(BLIS.burn.t), BLIS.burn.pa, 10e-6, 40), kC = blKept(blGas(BLIS.coast.t), BLIS.coast.pa, 10e-6, 40);
  assert.ok(Math.abs(blShapeMean() - 1 / 3) < 1e-6 && Math.abs(blKeepP(3) - 0.5) < 1e-6, 'a lift of three gaps halves the pressure');
  assert.equal(blShape(0), 1);
  assert.equal(blShape(1), 0);
  assert.ok(Math.abs(blPsat(100) - 101.418) < 0.001 && Math.abs(blPsat(20) - 2.3392) < 0.0001, 'IAPWS-IF97 region 4');
  assert.ok(Math.abs(wet.add - 90.4) < 0.1 && Math.abs(wet.crit - 6.03) < 0.01);
  assert.ok(Math.abs(fit.n - 0.3166) < 0.0001);
  const cork: any = matList.find((x: any) => x.key === 'cork-phenolic-norcoat-type');
  assert.equal(cork.E, 200, 'the modulus of the closed-disbond plate is the library value, in MPa');
  for (const txt of [
    `which gives about ${blCrit(blDp(BLIS.coast.pa, BLIS.worst.t)).toFixed(1)} mm (computed here)`,
    `It is ${f(dB)} kilopascals at the end of the burn and ${f(dC)} at the end of the coast. The critical size moves from about ${Math.round(blCrit(dB))} to ${Math.round(blCrit(dC))} millimetres. A dashed line shows ${f(dA)} kilopascals`,
    `a vacuum with the pore gas at ${f(BLIS.worst.t)} °C`,
    `meets the crack line at about ${Math.round(blCrit(dW))} millimetres`,
    `In Table I, test C1 cracked a ${Math.round(50.8 * c1.a)} mm disbond at ${f(c1.dp * BLIS.psi)} kPa`,
    `Table I covers ${range} and ${Math.round(Math.min(...ps))} to ${Math.round(Math.max(...ps))} kPa, so ${Math.round(blCrit(dC))} mm is an extrapolation`,
    `The heat adds ${f(dC - dA)} kPa, a third more`,
    `A lift of three times the gap halves its pressure (computed here)`,
    `sealed at ${f(BLIS.pS)} kPa and ${BLIS.tS} °C (assumed)`,
    `at about the ground pressure, here ${f(BLIS.pS)} kPa and ${BLIS.tS} °C (assumed)`,
    `raise the end-of-coast gas pressure by about ${Math.round(wet.add / 10) * 10} kPa and give about ${Math.round(wet.crit)} mm (computed here)`,
    `Δp ∝ a<sup>−${fit.n.toFixed(2)}</sup>. It gives about ${Math.round(fit.crit(dC))} mm at the end of the coast and ${Math.round(fit.crit(dW))} mm in step 4 (computed here)`,
    `Under ${1000 * 0.002} mm of cork phenolic, a closed 40 mm disbond with a 10 µm gap keeps ${Math.round(100 * kB)} to ${Math.round(100 * kC)}% of Δp`,
    `A gap of about ${blClosedGap().toFixed(2)} mm could still crack a closed disbond (computed here; clamped plate, E ${cork.E} MPa and ν 0.3 assumed)`,
    `K = ${f(blK.mean)} kPa√m`,
    'Historic American Engineering Record, HAER No. TX-116, Part V',
  ]) assert.ok(one.includes(txt), txt);
  assert.ok((dC - dA) / dA > 0.3 && (dC - dA) / dA < 0.36, 'the heat adds a third');
  assert.ok(!one.includes('HAER No. TX-116, NASA') && !one.includes("USBI's practice") && !one.includes('as a bound') && !one.includes('traced the disbonds'));
  // the labels of the chart at rest: the critical-size label is clear of the marker lines and of the Δp label
  for (const p of [[1, 1, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1]]) {
    const st = blister(p);
    const x0 = num(st.cdT.x), x1 = x0 + 6.7 * String(st.cdT.text).length, y1 = num(st.cdT.y), y0 = y1 - 10;
    for (const d of BLIS.d) assert.ok(blX(d) < x0 - 3 || blX(d) > x1 + 3 || blY(blDpc(d)) > y1 + 3, `the ${d} mm marker line crosses "${st.cdT.text}"`);
    const dpx1 = BLIS.ch.x0 + BLIS.ch.w - 24, dpx0 = dpx1 - 6.7 * String(st.dpT.text).length, dpy1 = num(st.dpT.y);
    assert.ok(x1 < dpx0 - 3 || y1 < dpy1 - 11, 'the two labels of the level line are apart');
    assert.ok(y1 <= num(st.dpL.y1) - 5 && y0 > blY(BLIS.ch.pMax), 'the critical-size label is above the level line and inside the chart');
  }
  assert.match(src, /<text data-k="dpT" class="halo" x=\{H\.x0 \+ H\.w - 24\}/);
  // the static labels of parts that come later are in the groups of those parts
  assert.match(src, /<g data-k="edge"[^>]*>(?:(?!<\/g>\s*<path data-k="vent")[\s\S])*edges sealed<\/text>/);
  assert.match(src, /<g data-k="ptfe"[^>]*>(?:(?!<!-- the finish)[\s\S])*100 mm/);
  for (const u of [0.2, 0.5]) assert.equal(blister([u, 0, 0, 0]).secT.opacity, 0);
  assert.equal(blister([0.8, 0, 0, 0]).secT.opacity, 1);
});

test('chatter: one mode cuts its own wave; the Schmitz depths; the corner wrap', () => {
  assert.ok(Math.abs(chLim() - 0.105) < 1e-12, 'eq. 27');
  assert.ok(Math.abs(chT() - 16.5201) < 1e-4, 'eq. 28, lobe 3');
  const [lo, hi] = chRuns();
  assert.equal(lo.per[1].hlo.toFixed(2), '0.62');
  assert.equal(lo.per[1].hhi.toFixed(2), '1.42');
  assert.equal(chRatio(lo, 2, 16).toFixed(2), '0.86');
  assert.equal(chRatio(hi, 2, 10).toFixed(2), '1.15');
  assert.ok(lo.per.every((q) => q.out === 0));
  assert.equal(hi.per.findIndex((q) => q.out > 0) + 1, 11);
  assert.equal((hi.per[15].pp / hi.per[0].pp).toFixed(1), '3.8');
  assert.equal(10 * Math.round(10 * hi.per[15].out), 40);
  assert.equal(chOut(hi.per[15].out), 40);
  // stiffness exponents from the site library
  const sec = (d: number) => section('round', d, 0)!.I;
  assert.ok(Math.abs(beam('cant-point', 1, 2, sec(1)).delta / beam('cant-point', 1, 1, sec(1)).delta - 8) < 1e-12);
  assert.ok(Math.abs(beam('cant-point', 1, 1, sec(0.5)).delta / beam('cant-point', 1, 1, sec(1)).delta - 16) < 1e-12);
  // the published depths and their ratios
  assert.deepEqual(CHAT.sz.a, [0.95, 0.78]);
  assert.equal(Math.round(100 * (CHAT.sz.L[1] / CHAT.sz.L[0] - 1)), 10);
  assert.equal(Math.round(100 * (1 - CHAT.sz.a[1] / CHAT.sz.a[0])), 18);
  assert.equal(Math.round(100 * (CHAT.sz.a[0] / CHAT.sz.a[1] - 1)), 22);
  // the corner (closed forms)
  assert.ok(Math.abs(chArc(1, -2.6).deg - chWallDeg()) < 0.3 && Math.abs(chWallDeg() - 25.84) < 0.01);
  assert.ok(Math.abs(chArc(1, 0).deg - (90 + chWallDeg())) < 0.3);
  assert.ok(Math.abs(chArc(1.04, 0).deg - (90 + (Math.acos(0.94) * 180) / Math.PI)) < 0.3);
  assert.ok(Math.abs(chArc(1.34, 0.27).deg - 51.64) < 0.3);
  assert.ok(Math.abs(chArc(1.22, 0).deg - 62) < 0.5);
  // readouts and labels
  assert.match(chatter([0.5, 0, 0, 0]).chPass.text, /^pass 1 of 16 done/);
  assert.match(chatter([0.3, 0, 0, 0]).chPass.text, /^pass 1 of 16 · depth 0\.7 × the limit$/);
  assert.match(chatter([1, 0, 0, 0]).rd.text, /pass 2 · chip 0\.62 to 1\.42 × feed · wave left 0\.38/);
  assert.match(chatter([1, 0.44, 0, 0]).rd.text, /0\.7 × limit · pass 16 left 0\.05: 7% of pass 1/);
  assert.match(chatter([1, 1, 0, 0]).rd.text, /pass 16 left 2\.49: 3\.8 × pass 1 · out about 40%/);
  assert.match(chatter([1, 1, 0.3, 0]).rd.text, /112\.5 mm: 0\.95 mm at 23,190 rpm/);
  assert.match(chatter([1, 1, 0.58, 0]).rd.text, /124 mm: 0\.78 mm at 19,310 rpm · \+10% length, −18% depth/);
  assert.match(chatter([1, 1, 0.7, 0]).rd.text, /1\.22 × the layers/);
  assert.match(chatter([1, 1, 1, 0]).rd.text, /their 20,000 rpm spindle: predicted best stick-out near 122 mm/);
  assert.match(chatter([1, 1, 1, 0.1]).rd.text, /^on the wall: 26° of the cutter cuts$/);
  assert.match(chatter([1, 1, 1, 0.28]).rd.text, /R5 corner: 116°/);
  assert.match(chatter([1, 1, 1, 0.34]).rd.text, /R5\.2: 110°/);
  assert.match(chatter([1, 1, 1, 0.5]).rd.text, /R6\.7.*52°/);
  assert.equal(chatter([1, 1, 1, 1]).rd.text, 'size the common radius for the deepest pocket');
  // the rests of step 1 and the 1.4 run of step 2 (n = the last pass done)
  assert.match(String(chatter([0.5, 0, 0, 0]).rd.text), /^pass 1 · chip 0\.57 to 1\.24 × feed · wave left 0\.67$/);
  const at14 = (n: number) => String(chatter([1, 0.5 + (0.46 * (n + 0.5)) / 16, 0, 0]).rd.text);
  assert.match(at14(0), /^1\.4 × limit · pass 1 cuts a flat face$/);
  assert.match(at14(2), /pass 2 left 0\.53 · the knock dies away first$/);
  assert.match(at14(10), /pass 10 left 1\.64 · × 1\.15 a pass from pass 2$/);
  assert.match(at14(15), /pass 15 left 2\.48 · out of the cut about 40%$/);
  assert.deepEqual([11, 12, 13, 14, 15].map((n) => at14(n).match(/about (\d+)%/)?.[1]), ['10', '20', '20', '30', '40']);
  const at07 = (n: number) => String(chatter([1, (0.42 * (n - 2 + 0.5)) / 14, 0, 0]).rd.text);
  assert.match(at07(15), /^0\.7 × limit · pass 15 left 0\.06 · × 0\.86 a pass from pass 2$/);
  // the growth after pass 10 slows and almost stops: the mean ratio on the chart label holds only to pass 10
  const step = (n: number) => hi.per[n - 1].pp / hi.per[n - 2].pp;
  assert.ok(step(11) > 1.1 && step(16) < 1.01 && [12, 13, 14, 15, 16].every((n) => step(n) < step(n - 1) + 0.005 && step(n) > 1), 'growth slows');
  // the numbers that the step texts, the desc, the labels and the caption state
  const tw = readFileSync(new URL('../src/components/ToothWave.astro', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const mm = (v: number) => String(v);
  const arc = (Rr: number, s: number) => Math.round(chArc(Rr, s).deg);
  const [R0, R1, R2] = CHAT.cut.Rr;
  for (const t of [
    `the points fall to ${lo.per[15].pp.toFixed(2)}`,
    `they rise to ${hi.per[15].pp.toFixed(2)}`,
    `From pass ${hi.per.findIndex((q) => q.out > 0) + 1} the tooth turns orange`,
    `grows from ${mm(CHAT.sz.L[0])} to ${mm(CHAT.sz.L[1])} millimetres`,
    `stable depths, ${mm(CHAT.sz.a[0])} and ${mm(CHAT.sz.a[1])} millimetres`,
    `a ${CHAT.cut.D} millimetre cutter and a band of ${(CHAT.cut.ae * CHAT.cut.D) / 2} millimetres of stock`,
    `${Math.round(chWallDeg())} degrees on the wall and ${arc(R0, 0)} degrees in an R${((CHAT.cut.D / 2) * R0).toFixed(0)} corner`,
    `${arc(R1, 0)} degrees in an R${((CHAT.cut.D / 2) * R1).toFixed(1)} corner`,
    `${arc(R2, ((R2 - 1) * Math.PI) / 4)} degrees in an R${((CHAT.cut.D / 2) * R2).toFixed(1)} corner`,
    `The damping ratio is ${CHAT.z}, at the worst speed of lobe ${CHAT.lobe}`,
    `The ${Math.round(100 * (1 - CHAT.sz.a[1] / CHAT.sz.a[0]))}% and the ${Math.round(100 * (CHAT.sz.a[0] / CHAT.sz.a[1] - 1))}% are computed here`,
    '} to pass 10</text>',
    '>old surface</text>',
    'each tooth starts at the left (schematic)',
    'bend and depth of cut: not to scale',
    'Protolabs Network gives a corner radius of a third of the cavity depth or more',
    'Sandvik Coromant gives a diameter of 1.5 R or less',
  ]) assert.ok(tw.includes(t), t);
  assert.ok(!tw.includes('common shop guidance (Protolabs Network)') && !tw.includes('surface left by pass 1'));
  assert.equal(chRatio(hi, 2, 10).toFixed(2), '1.15'); // the chart label names the passes of this mean
  // the corner against the wall (computed here): the zero-order solution and the average angle
  // the limits of an independent script of the source check, for two teeth (× 2π ÷ 2): wall and R5 corner, Kr 0.3 and 0.6
  for (const [deg, Kr, lim] of [[25.84, 0.3, 3.3672], [115.84, 0.3, 0.172], [51.64, 0.3, 0.7588], [25.84, 0.6, 1.3063], [115.84, 0.6, 0.1661]]) {
    assert.ok(Math.abs(chZero(deg, Kr).min * Math.PI - lim) < 2e-4, `zero-order ${deg} ${Kr}: ${chZero(deg, Kr).min * Math.PI}`);
  }
  // the limit at one speed is never below the smallest limit, and reaches it at some speed
  const zs = chZero(115.84, 0.3, Array.from({ length: 141 }, (_, i) => 0.2 + 0.01 * i));
  assert.ok(zs.at.every((v) => Number.isFinite(v) && v >= zs.min - 1e-9) && Math.min(...zs.at) < 1.02 * zs.min);
  const cr = chCornerRatio();
  assert.deepEqual(cr.mins.map((v) => v.toFixed(3)), ['0.051', '0.127']);
  assert.equal(cr.angle.toFixed(3), '0.223');
  assert.ok(cr.same > 0.15 && cr.same <= 0.25, `same speed ${cr.same}`);
  const lowHigh = [Math.min(...cr.mins, cr.angle), Math.max(...cr.mins, cr.angle)].map((v) => v.toFixed(2));
  assert.ok(tw.includes(`give ${lowHigh[0]} to ${lowHigh[1]} of the wall value`), lowHigh.join());
  assert.ok(tw.includes('the zero-order ratio is a quarter or less') && tw.includes('at a quarter of the wall value or less, at the same speed'));
  assert.ok(tw.includes('K<sub>r</sub> is 0.3 or 0.6') && tw.includes('tooth frequencies of 0.2 to 1.6 times the natural frequency'));
  // the tooth does not jump across the strip: it is hidden at the end of a pass and at the start of the next one
  for (const q of [1, 2, 7, 15]) {
    assert.ok(chFrame(lo, q - 1e-9).toolO < 1e-6);
    assert.equal(chFrame(lo, q).toolO, 0);
    assert.equal(chFrame(lo, q + 0.5).toolO, 1);
  }
  let a = chFrame(hi, 0);
  for (let i = 1; i <= 8000; i++) {
    const b = chFrame(hi, i / 500);
    assert.ok(Math.abs(a.tx - b.tx) < 2 || a.toolO * b.toolO < 1e-6, `tooth jump at pass ${i / 500}`);
    assert.ok(Math.abs(a.toolO - b.toolO) < 0.15, `tooth pop at pass ${i / 500}`);
    a = b;
  }
  assert.equal(chFrame(lo, 0).toolO, 1);
  // the bars: 150 px per mm; no third bar
  const end3 = chatter([1, 1, 1, 0]);
  assert.equal(end3.bar1.y, 107.5);
  assert.equal(end3.bar2.y, 133);
  assert.equal(end3.ghost, undefined);
  // the readout names the arc that is drawn, at every position of step 4 before the list
  for (let u = 0.08; u < 0.55; u += 0.002) {
    const s = chatter([1, 1, 1, u]);
    assert.ok(String(s.rd.text).includes(String(s.arcT.text)), `${u}: ${s.rd.text} against ${s.arcT.text}`);
  }
  // the hollow points start at the first pass with the tooth out of the cut
  assert.equal(String(chatter([1, 1, 0, 0]).dot14o.d).split('M').length - 1, 6);
  assert.equal(String(chatter([1, 1, 0, 0]).dot14.d).split('M').length - 1, 10);
  assert.equal(String(chatter([1, 1, 0, 0]).dot07.d).split('M').length - 1, 16);
  for (let k = 0; k < 4; k++) for (let u = 0; u <= 1.0001; u += 0.005) {
    const s = chatter([0, 1, 2, 3].map((i) => (i < k ? 1 : i === k ? u : 0)));
    assert.ok(String(s.stat.text).length <= 40 && String(s.stat.text).length + String(s.rd.text).length <= 105, String(s.rd.text));
    assert.doesNotMatch(String(s.rd.text), /NaN|undefined|-0\.0/);
    // crossfades are sequential: the strip and the chart, the tool view and the corner view never show together
    const o = (key: string) => Number(s[key].opacity);
    assert.ok(o('stripG') * o('toolG') === 0 && o('chartG') * o('szG') === 0 && o('toolG') * o('cornG') === 0 && o('szG') * o('lev') === 0, `step ${k + 1} at ${u}`);
  }
});

test('chatter: the drawing does not jump where a step starts', () => {
  const e = 1e-9;
  const strip = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'stat' && k !== 'rd'));
  for (const [a, b] of [[[1, 0, 0, 0], [1, e, 0, 0]], [[1, 1, 0, 0], [1, 1, e, 0]], [[1, 1, 1, 0], [1, 1, 1, e]]]) {
    assert.deepEqual(strip(chatter(b)), strip(chatter(a)), JSON.stringify(b));
  }
});

test('cost page: the chatter animation is inside an ADVANCED block, with its sources', () => {
  const page = readFileSync(new URL('../src/content/docs/make/cost.mdx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(page, /<Adv label="Animation: why a long, thin cutter chatters">\n\n<ToothWave \/>\n\n<\/Adv>/);
  assert.match(page, /Common internal radii\*\*, sized for the deepest pocket/);
  const flat = page.replace(/\s+/g, ' ');
  assert.ok(flat.includes('Then the cutter moves on an arc and does not stop in the corner.'));
  assert.ok(flat.includes('A longer tool is a softer spring. It usually chatters at a smaller depth of cut, and then it must cut in more layers.'));
  assert.ok(flat.includes('**The chatter animation (in ADVANCED) has one tool mode.**'));
  assert.ok(flat.includes('It is predicted from the measured response at the tool point, or found by test cuts.'));
  for (const ref of ['Altintas', 'Tool length-dependent stability', 'Tyler', 'Protolabs Network', 'Sandvik Coromant']) assert.ok(page.includes(ref), ref);
});

test("wedge: Mazza's readings, beam theory with a + 0.64h, and every readout names the time on the strip", () => {
  // the copied constants are the library's (the state function cannot import materials.ts)
  assert.equal(WEDGE.E, material('Al 2024-T3')!.E);
  assert.equal(WEDGE.c, 0.64);
  assert.ok(Math.abs(wgStop(1) - 43.81) < 0.02, `${wgStop(1)}`);
  assert.ok(Math.abs(wgStop(0.5) - 52.48) < 0.02, `${wgStop(0.5)}`);
  assert.ok(Math.abs(wgG(30.682) - 3.856) < 0.005, `${wgG(30.682)}`);
  // "about the fourth power ... about one sixteenth": with a + 0.64h it is 1/14 to 1/15 for the cracks at insertion
  for (const a of [...WEDGE.a49.map((q) => q[0]), ...WEDGE.a60.map((q) => q[0]), wgStop(1)]) {
    const r = wgG(2 * a) / wgG(a);
    assert.ok(r > 1 / 16 && r < 1 / 13.9, `${a}: 1/${1 / r}`);
  }
  assert.ok(Math.abs(wgG(60) / wgG(30) - 0.0711) < 0.0001 && Math.abs(wgG(2 * wgStop(1)) / wgG(wgStop(1)) - 0.0684) < 0.0001);
  assert.equal(wedge([1, 0, 0, 0]).stat.text, 'Dry lap shear: almost the same');
  assert.ok(Math.max(...WEDGE.lap) / Math.min(...WEDGE.lap) < 1.05, 'almost the same: within 5%');
  assert.match(String(wedge([1, 0, 0, 0]).rd.text), /^dry peel: 0\.9 · 11\.3 · 10\.4 N\/mm: it finds the sanded joint$/);
  // insertion: the wedge goes in, the arms open only when it is in the coupon, and no crack length shows before it is home
  assert.equal(wedge([1, 0.05, 0, 0]).rd.text, 'a 3.2 mm wedge, driven into one end of each coupon');
  for (let u = 0; u <= 0.1; u += 0.001) {
    const s = wedge([1, u, 0, 0]);
    const tipX = 58 + Number(String(s.wg1.transform).match(/translate\(([-\d.]+)/)![1]); // the load point is at x 58
    for (const i of [0, 1, 2]) {
      assert.equal(num(s[`tipT${i}`].opacity), 0, `tip label ${i} at ${u}`);
      assert.equal(num(s[`eT${i}`].opacity), 0, `share label ${i} at ${u}`);
      if (tipX <= WEDGE.x0) assert.equal(num(s[`bl${i}`].x), 58, `no crack before the wedge is in the coupon, ${u}`);
      else if (tipX > WEDGE.x0 + 0.5) assert.ok(num(s[`bl${i}`].x) > 58, `the crack opens with the wedge, ${u}`);
    }
  }
  assert.deepEqual([0, 1, 2].map((i) => num(wedge([1, 0.13, 0, 0])[`tipT${i}`].opacity)), [1, 1, 1]);
  assert.deepEqual([0, 1, 2].map((i) => wedge([1, 0.13, 0, 0])[`tipT${i}`].text), ['52.1 mm', '30.7 mm', '32.0 mm']);
  // the exact start of each hop: the readout names the next reading (not the last one)
  assert.equal(wedge([1, 0.28, 0, 0]).rd.text, '49 °C, 98% RH: to ≈1 h');
  assert.equal(wedge([1, 0.45, 0, 0]).rd.text, '49 °C, 98% RH, first reading: sanded 130 mm · others 32.5, 32.3');
  assert.equal(wedge([1, 0.62, 0, 0]).rd.text, '49 °C, 98% RH, ≈2 h: sanded crack 134 mm, its last reading');
  assert.equal(wedge([1, 0.78, 0, 0]).rd.text, '49 °C, 672 h: silane +3.8, PAA +1.8 mm · energy held 64%, 81%');
  assert.equal(wedge([1, 1, 0.2, 0]).rd.text, '60 °C, 98% RH, 0 h: silane 27.5 mm · PAA 28.5 mm');
  assert.equal(wedge([1, 1, 0.4, 0]).rd.text, '60 °C, 98% RH, 24 h: silane 31.2 mm · PAA 29.5 mm');
  // the shares of the energy at each reading, from the model
  const shr = (a: number[], j: number) => (100 * wgG(a[j])) / wgG(a[0]);
  assert.deepEqual([shr(WEDGE.a49[0], 1).toFixed(1), Math.round(shr(WEDGE.a49[1], 1)), Math.round(shr(WEDGE.a49[2], 1))].map((x) => `${x}%`), ['2.8%', '81%', '97%']);
  assert.deepEqual([0, 1, 2].map((i) => wedge([1, 0.4, 0, 0])[`eT${i}`].text), ['2.8%', '81%', '97%']);
  assert.equal(`${shr(WEDGE.a49[0], 2).toFixed(1)}%`, '2.5%');
  assert.equal(wedge([1, 0.55, 0, 0]).eT0.text, '2.5%');
  assert.deepEqual([Math.round(shr(WEDGE.a49[1], 5)), Math.round(shr(WEDGE.a49[2], 5))], [64, 81]);
  assert.deepEqual([1, 2].map((i) => wedge([1, 1, 0, 0])[`eT${i}`].text), ['64%', '81%']);
  assert.deepEqual([Math.round(shr(WEDGE.a60[0], 3)), Math.round(shr(WEDGE.a60[1], 3))], [62, 88]);
  assert.deepEqual([1, 2].map((i) => wedge([1, 1, 0.34, 0])[`eT${i}`].text), ['62%', '88%']);
  assert.match(String(wedge([1, 1, 0.15, 0]).rd.text), /^60 °C set at insertion: silane 27\.5 mm · PAA 28\.5 mm$/);
  assert.match(String(wedge([1, 0.2, 0, 0]).rd.text), /at insertion: 52\.1 · 30\.7 · 32\.0 mm · G ≈ 0\.51 · 3\.9 · 3\.3 kJ\/m²/);
  assert.match(String(wedge([1, 0.4, 0, 0]).rd.text), /first reading: sanded 130 mm · others 32\.5, 32\.3/);
  assert.match(String(wedge([1, 0.55, 0, 0]).rd.text), /≈2 h: sanded crack 134 mm, its last reading/);
  assert.match(String(wedge([1, 1, 0, 0]).rd.text), /\+3\.8, PAA \+1\.8 mm · energy held 64%, 81%/);
  assert.match(String(wedge([1, 1, 0.34, 0]).rd.text), /24 h: silane 31\.2 mm · PAA 29\.5 mm/);
  assert.match(String(wedge([1, 1, 0.6, 0]).rd.text), /672 h: silane 35\.6 mm · PAA 31\.0 mm/);
  assert.match(String(wedge([1, 1, 0.7, 0]).rd.text), /^split open after 672 h: silane 0% cohesive · PAA 100% cohesive$/);
  assert.equal(wedge([1, 1, 1, 0]).eT1.text, '38%');
  assert.equal(wedge([1, 1, 1, 0]).eT2.text, '73%');
  assert.equal(wedge([1, 1, 1, 0]).tipT0.text, '134 mm');
  assert.equal(wedge([1, 1, 0.5, 0]).stat.text, '60 °C: one crack runs at the interface');
  assert.equal(wedge([1, 1, 1, 0.4]).rd.text, 'a wedge coupon, prepared and bonded with the part');
  // every scrub position of a 0.0025 grid, and the exact edges of every phase (a float grid does not land on them)
  const edges = [[1, [0.05, 0.1, 0.12, 0.13, 0.24, 0.28, 0.33, 0.45, 0.49, 0.55, 0.62, 0.78]], [2, [0.03, 0.06, 0.12, 0.14, 0.2, 0.22, 0.28, 0.3, 0.4, 0.52, 0.6, 0.64, 0.66, 0.72, 0.84]], [0, [0.15, 0.5, 0.55, 0.8]], [3, [0.06, 0.14, 0.15, 0.27, 0.3, 0.55, 0.8]]] as [number, number[]][];
  const grid: [number, number][] = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i <= 400; i++) grid.push([k, i / 400]);
  for (const [k, us] of edges) for (const u of us) grid.push([k, u], [k, u - 1e-9], [k, u + 1e-9]);
  for (const [k, u] of grid) {
    const s = wedge([0, 1, 2, 3].map((i) => (i < k ? 1 : i === k ? u : 0)));
    const at = `step ${k + 1} at ${u}`;
    // stat + readout fit in one line
    assert.ok(String(s.stat.text).length <= 40 && String(s.stat.text).length + String(s.rd.text).length <= 105, at);
    for (const [key, a] of Object.entries(s)) assert.doesNotMatch(String(a.text ?? ''), /NaN|Infinity|undefined|(^|[ (])[-−]\d/, `${key} ${at}`); // no negative length, growth or share
    assert.doesNotMatch(String(s.rd.text), /\+0\.0|held 100%|: 0\.0 /, `${at} ${s.rd.text}`); // no growth of zero given as a result
    // a crack length or a share shows only while the time on the strip stands still, and never above 100%
    for (const i of [0, 1, 2]) assert.ok(parseFloat(String(s[`eT${i}`].text)) <= 100 && parseFloat(String(s[`tipT${i}`].text)) <= 134, at);
    // the water dots of the close-up stay on the drawn crack: at the mouth, on the riser or at the interface
    if (num(s.mag.opacity) > 0) for (let j = 0; j < 7; j++) {
      const [x, y] = [num(s[`dot${j}`].cx), num(s[`dot${j}`].cy)];
      const M = WEDGE.mag;
      assert.ok(x <= M.cx - 14 ? Math.abs(y - (M.cy + 14)) <= 2 : x <= M.cx - 10 ? y <= M.cy + 14 && y >= M.cy - 2.6 : Math.abs(y - (M.cy - 2)) <= 0.6, `dot${j} ${at}: ${x}, ${y}`);
      assert.ok(num(s[`dot${j}`].opacity) >= 0 && num(s[`dot${j}`].opacity) <= 1, at);
    }
    // a hold readout names the time on the strip
    const m = String(s.rd.text).match(/(≈?\d+ h):/);
    if (m && num(s.strip.opacity) * num(s.main.opacity) > 0.5) assert.equal(m[1], s.tTxt.text, `${at} ${s.rd.text}`);
    // the swap in step 3: the strip fades out at 672 h and never runs back
    if (k === 2 && u < 0.06) assert.equal(s.tTxt.text, '672 h', at);
    // a crack never closes, and the energy share is never above 100%
    for (const i of [0, 1, 2]) assert.ok(num(s[`eB${i}`].width) <= 240 && num(s[`bl${i}`].width) >= 0, at);
    // crossfades are sequential: parts that share a place never show together
    const o = (key: string) => num(s[key].opacity);
    assert.ok(o('lap') * o('en') === 0 && o('tag49') * o('tag60') === 0 && o('cham49') * o('cham60') === 0 && o('pre') * o('cham49') === 0, at);
    assert.ok(o('under') * o('box') === 0, `${at}: the note covers the drawing only after it is gone`);
    assert.ok(o('mag') === 0 || o('row0') <= 0.15, `${at}: the close-up sits over the dimmed sanded row`);
  }
  assert.equal(num(wedge([1, 1, 0.06, 0]).strip.opacity), 0);
  // the dots do not jump across the adhesive: between two near scrub positions a visible dot moves less than 3 px
  for (let i = 0; i < 20000; i++) {
    const [a, b] = [wedge([1, 1, i / 20000, 0]), wedge([1, 1, (i + 1) / 20000, 0])];
    if (num(a.mag.opacity) > 0) for (let j = 0; j < 7; j++) if (num(a[`dot${j}`].opacity) > 0.05 && num(b[`dot${j}`].opacity) > 0.05) {
      assert.ok(Math.hypot(num(b[`dot${j}`].cx) - num(a[`dot${j}`].cx), num(b[`dot${j}`].cy) - num(a[`dot${j}`].cy)) < 3, `dot${j} at ${i / 20000}`);
    }
  }
  // the close-up: the crack runs between the hydroxide and the adhesive (the oxide band is cy − 8 to cy − 3)
  const mc = String(wedge([1, 1, 0.58, 0]).magCrack.d).split(' Z ')[1].match(/-?[\d.]+,-?[\d.]+/g)!.map((q) => q.split(',').map(Number));
  for (const [, y] of mc.slice(1)) assert.ok(y >= WEDGE.mag.cy - 3.5 && y <= WEDGE.mag.cy, `${y}`);
  // the figure's callout is the page's callout
  const page = readFileSync(new URL('../src/content/docs/drawing/design-guides.mdx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  for (const line of WEDGE.callout) assert.ok(page.includes(line), line);
  assert.ok(page.includes('```text wrap\n' + WEDGE.callout.join('\n') + '\n```'), 'the whole callout, in order');
});

test('wedge: the drawing does not jump where a step starts', () => {
  const e = 1e-9;
  const strip = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'stat' && k !== 'rd'));
  for (const [a, b] of [[[1, 0, 0, 0], [1, e, 0, 0]], [[1, 1, 0, 0], [1, 1, e, 0]], [[1, 1, 1, 0], [1, 1, 1, e]]]) {
    assert.deepEqual(strip(wedge(b)), strip(wedge(a)), JSON.stringify(b));
  }
});

test('design guides page: the wedge animation is inside an ADVANCED block, with its texts and sources', () => {
  const page = readFileSync(new URL('../src/content/docs/drawing/design-guides.mdx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(page, /\n```\n\n<Adv label="Animation: the wedge test for a surface preparation">\n\n<WedgeTest \/>\n\n<\/Adv>\n\n### Springs and preload\n/);
  assert.equal(page.split('<WedgeTest />').length - 1, 1);
  assert.ok(!page.includes('TRAVELLER COUPON PER BATCH') && !page.includes('degrease again') && !page.includes('an etch or a conversion coating is much better'));
  for (const txt of [
    'and prime or bond within the',
    'Davis and Tomblin (FAA) warn that a solvent degrease after this step',
    'only a fair base\n  for bonding. The NASA JSC process removes it',
    'use it for electrical bond, earth and EMC faces',
    'On aluminium, test the\n  surface preparation with a hot, wet wedge test (ASTM D3762).',
    'ASTM D3762-24', 'DOT/FAA/AR-TN06/57', 'DOT/FAA/AR-03/53', 'Mazza, J.', 'Adams, D., DeVries, L. and Child, C.', 'US Patent 4,308,079', 'PRC-5005 Rev. D',
  ]) assert.ok(page.includes(txt), txt);
  // the tool writes the wedge lines only for two aluminium adherends: ASTM D3762 is a test for aluminium
  const calc = readFileSync(new URL('../src/components/GuidesCalc.astro', import.meta.url), 'utf8');
  assert.ok(calc.includes("const alu = m1?.family === 'al' && m2?.family === 'al';"));
  assert.equal(material('Al 2024-T3')!.family, 'al');
  assert.ok(calc.includes("${alu ? 'TRAVELLER: [5] WEDGE COUPONS PER BATCH TO [ASTM D3762]' : 'TRAVELLER: [5] [COUPON TYPE] PER BATCH TO [TEST METHOD]'}, PREPARED AND BONDED WITH THE PART:"));
  assert.ok(calc.includes('On aluminium, a dry lap-shear test can pass a poor surface.') && !calc.includes('TRAVELLER COUPON PER BATCH'));
  for (const i of [0, 1, 2, 3, 5, 6]) assert.ok(calc.includes(WEDGE.callout[i].replace('BONDLINE 0.15 ±0.05, OVERLAP [25] MIN', 'BONDLINE ${j.ta} ±0.05, OVERLAP ${j.L} MIN')), WEDGE.callout[i]);
  // the component: the texts of the source check, no paragraph tags, no em dash, and the corrected labels
  const src = readFileSync(new URL('../src/components/WedgeTest.astro', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /<p>|—|bare metal|along the metal|a \+ 0\.6h|passes all three|not in the 60 °C set/);
  for (const txt of [
    'to scale, bondline thicker', 'beam theory with a + 0.64h, for illustration only', '>no adhesive<', 'id="wg-desc"', 'id="wg-clip"',
    '<b>Dry lap shear does not separate the three preparations.</b>', 'A dry lap-shear coupon gives almost the same strength for all three preparations.',
    'Animation · the hot, wet wedge test finds a weak bond',
    '>sanded: no reading after ≈2 h<', '>sanded: not in this set<',
    'the crack ran at the interface', 'so the close-up is a schematic', 'The site does not supply them.',
    'G = 3EΔ²h³ / [16(a + 0.64h)⁴], from DOT/FAA/AR-03/53',
    'ASTM D3762 is primarily qualitative and is not a quantitative fracture test',
  ]) assert.ok(src.includes(txt), txt);
  // the numbers that the step texts and the description take from the model
  const last = (a: number[]) => a[a.length - 1];
  assert.deepEqual([wgStop(1), wgStop(0.5), WEDGE.a49[0][0], WEDGE.a49[1][0], WEDGE.a49[2][0], WEDGE.a49[0][1], WEDGE.a49[0][2]].map(Math.round), [44, 52, 52, 31, 32, 130, 134]);
  assert.deepEqual([last(WEDGE.a49[1]) - WEDGE.a49[1][0], last(WEDGE.a49[2]) - WEDGE.a49[2][0], last(WEDGE.a60[0]) - WEDGE.a60[0][0], last(WEDGE.a60[1]) - WEDGE.a60[1][0]].map((x) => x.toFixed(1)), ['3.8', '1.8', '8.1', '2.5']);
  assert.deepEqual([WEDGE.a60[0], WEDGE.a60[1]].map((a) => Math.round((100 * wgG(last(a))) / wgG(a[0]))), [38, 73]);
  // the numbers typed in the description and the caption are the model's
  const flatSrc = src.replace(/\s+/g, ' ');
  const [W, f1] = [WEDGE, (x: number) => x.toFixed(1)];
  const grow = (a: number[]) => f1(last(a) - a[0]);
  for (const txt of [
    `strength, ${f1(W.lap[0])}, ${f1(W.lap[1])} and ${f1(W.lap[2])} megapascals`,
    `peel strength, ${f1(W.peel[0])}, ${f1(W.peel[1])} and ${f1(W.peel[2])} newtons per millimetre`,
    `opens a crack of ${Math.round(W.a49[0][0])}, ${Math.round(W.a49[1][0])} and ${Math.round(W.a49[2][0])} millimetres`,
    `the sanded crack reaches ${Math.round(W.a49[0][1])} millimetres by the first reading. It reaches ${Math.round(W.a49[0][2])} at about ${W.tS[2]} hours`,
    `other two grow ${grow(W.a49[1])} and ${grow(W.a49[2])} millimetres in ${last(W.t)} hours`,
    `The silane crack grows ${grow(W.a60[0])} millimetres and the anodised crack ${grow(W.a60[1])}.`,
    `the silane surface ${W.coh60[0]}% cohesive, with no adhesive on one face, and the anodised surface ${W.coh60[1]}% cohesive`,
    'falls with about the fourth power of the crack length: at twice the length, it is about one sixteenth.',
    'Both lengths are computed here, for illustration only.', 'The TTCP AG13 procedure (The Technical Cooperation Program)',
    `so E = ${W.E / 1000} GPa (2024-T3) is assumed`, `It uses h = Δ = ${W.h} mm`, `a + ${W.c}h`,
    `aluminium arms and wedge ${f1(W.h)} mm (ASTM D3762)`, `Each coupon has two ${f1(W.h)} mm aluminium arms`,
    `in ${last(W.t) / 24} days`, `In ${last(W.t) / 24} days`,
  ]) assert.ok(flatSrc.includes(txt), txt);
  assert.equal(String(wedge([1, 0.05, 0, 0]).rd.text).slice(2, 5), f1(W.D));
  assert.ok(page.replace(/\s+/g, ' ').includes('On aluminium, an anodise or an etch with a bond primer is usual, for example phosphoric acid anodise. Other preparations, such as grit blast and silane, are in use for repairs.'));
  assert.ok(!page.includes('On aluminium, use an anodise'));
});

test('chatter: the tooth is drawn at every stop of steps 1 and 2', () => {
  const o = (p: number[]) => (chatter(p as [number, number, number, number]) as Record<string, { opacity: number }>).chTool.opacity;
  assert.equal(o([1, 0, 0, 0]), 1, 'end of step 1');
  assert.equal(o([0.51, 0, 0, 0]), 1, 'rest after pass 1');
  assert.equal(o([1, 1, 0, 0]), 1, 'end of step 2');
  assert.equal(o([1, 0.44, 0, 0]), 1, 'end of the 0.7 run');
});

test('tstep: the library values, the exact solution and the first increment of each run', () => {
  // the copied constants are the library's (the state function cannot import materials.ts)
  const lib = JSON.parse(readFileSync(new URL('../src/data/materials.json', import.meta.url), 'utf8')).materials.find((m: { name: string }) => m.name === 'EPDM insulation (aramid filled)');
  assert.equal(TSTEP.k, lib.k);
  assert.equal(TSTEP.rho / 1000, lib.density);
  assert.equal(TSTEP.cp, lib.cp);
  const ins = readFileSync(new URL('../src/content/docs/motor/insulation.mdx', import.meta.url), 'utf8');
  for (const txt of ['**8.9 mm**', 'surface temperature is 1200 °C', '(450 - 20)/(1200 - 20)']) assert.ok(ins.includes(txt), txt);
  const { L } = TSTEP;
  const h = L / 9;
  assert.ok(Math.abs(stpExact(h / 2, 1.45) - 479.1) < 0.05);
  assert.ok(Math.abs(stpExact(L, 20) - 20.0705) < 0.001);
  assert.ok(Math.abs(stpExact(1e-3, 3) - 286.529) < 0.01);
  const B1 = stpHist(9, 2, 0.01, 1)[1];
  [-141.46, 210.41, -6.05, 50.73].forEach((v, i) => assert.ok(Math.abs(B1[i + 1] - v) < 0.05, `node ${i + 1}: ${B1[i + 1]}`));
  const A1 = stpHist(9, 2, 1.45, 1)[1];
  assert.ok(Math.abs(A1[1] - 365.1) < 0.05);
  assert.ok(stpLowOf(A1).lo >= 20 - 1e-6);
});

test('tstep: the counts and the end of the 0.01 s run, the sweep and the guidelines', () => {
  const { L, nB } = TSTEP;
  const h = L / 9;
  const B = stpHist(9, 2, 0.01, nB);
  const idx = (v: number) => B.map((q, i) => (i > 0 && stpLowOf(q).lo < v ? i : 0)).filter((i) => i > 0);
  for (const [v, n] of [[0, 15], [-40, 11], [19.99, 162]]) assert.deepEqual(idx(v), Array.from({ length: n }, (_, i) => i + 1), `below ${v}`);
  assert.ok(Math.max(...B.slice(1).map((q) => stpLowOf(q).hi)) < 1200);
  assert.ok(Math.abs(Math.max(...B.slice(1).map((q) => stpLowOf(q).hi)) - 983.6) < 0.05);
  assert.ok(Math.abs(stpErr(B[nB], 20) - -0.107) < 0.01);
  assert.ok(Math.abs(B[nB][18] - 20.0807) < 0.001);
  [[0.002, -150.494], [0.01, -141.463], [0.05, -100.781], [0.2, 11.0], [1.45, 20.0]].forEach(([dt, v]) => assert.ok(Math.abs(stpLowest(dt) - v) < 0.01, `${dt}: ${stpLowest(dt)}`));
  // the stop is rounded up, so the shown value meets the 0.01 K rule
  assert.equal(stpStop(), 0.3887);
  assert.ok(stpLowest(stpStop()) >= 19.99);
  assert.ok(Math.abs(stpStop() / stpGuide(h) - 0.271) < 0.001);
  const g = stpGrid();
  for (let i = 1; i < g.length; i++) assert.ok(stpLowest(g[i]) >= stpLowest(g[i - 1]) - 1e-3, `${g[i]}`);
  assert.ok(Math.abs(stpGuide(h) - 1.434) < 0.001);
  assert.ok(Math.abs(stpIts(h) - 2.151) < 0.001);
  assert.ok(Math.abs(stpIts(h) / stpGuide(h) - 1.5) < 1e-12);
  assert.ok(Math.abs(stpGuide(1e-4) - 0.0147) < 1e-4);
});

test('tstep: the cures, the second dip and the lumped fine mesh', () => {
  const { L } = TSTEP;
  const F = stpHist(89, 2, 0.01, 100);
  const Lm = stpHist(9, 1, 0.01, 100);
  const low = (H: Float64Array[]) => Math.min(...H.slice(1).map((q) => stpLowOf(q).lo));
  assert.ok(Math.abs(low(F) - 20) < 0.001);
  assert.ok(Math.abs(low(Lm) - 20) < 0.001);
  const B = stpHist(9, 2, 0.01, 2000);
  assert.ok(Math.abs(stpErr(B[100], 1) - -16.15) < 0.05);
  assert.ok(Math.abs(stpErr(F[100], 1) - -1.62) < 0.05);
  assert.ok(Math.abs(stpErr(Lm[100], 1) - 77.59) < 0.05);
  // after the first node recovers, the undershoot moves deeper (the step 2 text)
  const d = stpDip2();
  assert.ok(Math.abs(d.lo - 9.177) < 0.01);
  assert.ok(Math.abs(d.t - 0.53) < 1e-9);
  assert.ok(Math.abs(d.x - L / 9) < 1e-9);
  let drops = 0;
  for (let i = 18; i <= 200; i++) if (stpLowOf(B[i]).lo < stpLowOf(B[i - 1]).lo) drops++;
  assert.ok(drops > 0, 'the lowest node goes down again after increment 17');
  assert.ok(Math.abs(stpErr(stpHist(89, 1, 0.01, 100)[100], 1) - -2.12) < 0.05);
  assert.equal(stpGuide(L / 89).toFixed(3), '0.015');
  assert.equal((0.01 / stpGuide(L / 89)).toFixed(2), '0.68');
});

test('tstep: the band solver agrees with a dense solve, and the first increment keeps the energy balance', () => {
  const { k, rho, cp, L, T0, TF } = TSTEP;
  const ne = 9, n = 2 * ne + 1, h = L / ne;
  const K = Array.from({ length: n }, () => new Array(n).fill(0));
  const C = Array.from({ length: n }, () => new Array(n).fill(0));
  const ke = [[7, -8, 1], [-8, 16, -8], [1, -8, 7]];
  const ce = [[4, 2, -1], [2, 16, 2], [-1, 2, 4]];
  for (let e = 0; e < ne; e++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
    K[2 * e + a][2 * e + b] += (ke[a][b] * k) / (3 * h);
    C[2 * e + a][2 * e + b] += (ce[a][b] * rho * cp * h) / 30;
  }
  for (const dt of [0.01, 1.45]) {
    // the free nodes 1..n-1, the face node at TF: Gauss elimination with partial pivoting
    const m = n - 1;
    const A = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => K[i + 1][j + 1] + C[i + 1][j + 1] / dt));
    const r = Array.from({ length: m }, (_, i) => {
      let s = -(K[i + 1][0] + C[i + 1][0] / dt) * TF;
      for (let j = 0; j < n; j++) s += (C[i + 1][j] / dt) * T0;
      return s;
    });
    for (let c = 0; c < m; c++) {
      let p = c;
      for (let i = c + 1; i < m; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
      [A[c], A[p]] = [A[p], A[c]];
      [r[c], r[p]] = [r[p], r[c]];
      for (let i = c + 1; i < m; i++) {
        const f = A[i][c] / A[c][c];
        for (let j = c; j < m; j++) A[i][j] -= f * A[c][j];
        r[i] -= f * r[c];
      }
    }
    const x = new Array(m).fill(0);
    for (let i = m - 1; i >= 0; i--) {
      let s = r[i];
      for (let j = i + 1; j < m; j++) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    const T1 = stpHist(9, 2, dt, 1)[1];
    x.forEach((v, i) => assert.ok(Math.abs(v - T1[i + 1]) < 1e-9, `dt ${dt} node ${i + 1}: ${v} ${T1[i + 1]}`));
    if (dt === 1.45) {
      // the heat stored in the increment equals dt times the heat that enters at the face (the reaction of row 0)
      let stored = 0;
      let R0 = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) stored += C[i][j] * (T1[j] - T0);
      for (let j = 0; j < n; j++) R0 += (C[0][j] * (T1[j] - T0)) / dt + K[0][j] * T1[j];
      assert.ok(Math.abs(stored - dt * R0) < 1e-6 * Math.abs(stored), `${stored} ${dt * R0}`);
    }
  }
});

test('tstep: the readouts', () => {
  const rd = (p: number[]) => String(tstep(p).rd.text);
  assert.equal(rd([1, 0, 0, 0]), '0.49 mm node 365 °C, exact 479 °C · no node below 20 °C');
  assert.match(rd([1, 0.3, 0, 0]), /after 0\.01 s: 0\.49 mm node −141\.5 °C, next 210\.4 °C · exact 20\.0 °C/);
  assert.equal(rd([1, 0.6, 0, 0]), 't = 0.15 s: lowest node −6.9 °C · 15 increments below 0 °C');
  assert.equal(rd([1, 1, 0, 0]), 't = 20 s: worst node error 0.1 K · bondline 20.08 °C, exact 20.07 °C');
  assert.equal(rd([1, 1, 0.15, 0]), 'increment 0.002 s: lowest node of the run −150.5 °C');
  assert.equal(rd([1, 1, 0.7, 0]), 'from 0.39 s: no node below 20 °C · 0.27 × the Abaqus guideline');
  assert.equal(rd([1, 1, 1, 0]), 'guidelines for 0.99 mm elements: Abaqus 1.43 s · ANSYS 2.15 s');
  assert.equal(rd([1, 1, 1, 0.8]), 't = 1.00 s, worst node error: −16 K · −2 K · +78 K');
  assert.equal(rd([1, 1, 1, 1]), 'check each increment: no node below the start temperature');
  assert.equal(tstep([1, 0.3, 0, 0]).rT.text, '0.01 s: lowest −141.5 °C');
  assert.equal(tstep([1, 0.3, 0, 0]).tT.text, 'increment 0.01 s · t = 0.01 s');
});

test('tstep: readouts fit, nothing reads -0.0 or NaN, and the swaps are sequential', () => {
  const ms = TSTEP.ms, total = ends(ms)[ms.length - 1];
  for (let t = 0; t <= total; t += total / 400) {
    const s = tstep(progress(ms, t));
    const n = String(s.stat.text).length + String(s.rd.text).length;
    assert.ok(n <= 105, `${n}: ${s.stat.text} | ${s.rd.text}`);
    for (const [k, a] of Object.entries(s)) for (const v of Object.values(a)) assert.doesNotMatch(String(v), /NaN|Infinity|undefined|-0\.0|−0\.0/, `${k} at ${t}`);
    assert.ok(632 + 6.6 * String(s.rT.text).length < 846, String(s.rT.text));
    assert.ok(250 + 6.6 * String(s.tT.text).length < 524, String(s.tT.text));
  }
  for (let i = 0; i <= 400; i++) {
    const u = i / 400;
    const s4 = tstep([1, 1, 1, u]);
    assert.equal(num(s4.rcG.opacity) * num(s4.tabG.opacity), 0, `step 4 at ${u}`);
    if (num(s4.tE.opacity) > 0) assert.match(String(s4.tT.text), /t = 1\.00 s$/, `step 4 at ${u}`);
    const s2 = tstep([1, u, 0, 0]);
    assert.equal(num(s2.aL.opacity) * num(s2.bL.opacity), 0, `step 2 at ${u}`);
  }
  // step 2: the exact curve fades out at 1.45 s and in at 0.01 s; it never runs back in time
  const pA = tstep([1, 0.04, 0, 0]).exP.d;
  const pB = tstep([1, 0.2, 0, 0]).exP.d;
  for (let i = 0; i < 200; i++) {
    const s = tstep([1, 0.05 + (0.06 * i) / 200, 0, 0]);
    assert.ok(s.exP.d === pA || s.exP.d === pB, `u ${0.05 + (0.06 * i) / 200}`);
    assert.ok(s.tT.text === 'increment 1.45 s · t = 1.45 s' || s.tT.text === 'increment 0.01 s · t = 0.01 s', String(s.tT.text));
  }
});

test('tstep: the drawing does not jump where a step starts, and the drawn node is the readout node', () => {
  const e = 1e-9;
  const strip = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'stat' && k !== 'rd'));
  for (const [a, b] of [[[1, 0, 0, 0], [1, e, 0, 0]], [[1, 1, 0, 0], [1, 1, e, 0]], [[1, 1, 1, 0], [1, 1, 1, e]]]) {
    assert.deepEqual(strip(tstep(b)), strip(tstep(a)), JSON.stringify(b));
  }
  const h = TSTEP.L / 9;
  const m = String(tstep([1, 0.3, 0, 0]).feD.d).match(/M-?[\d.]+,-?[\d.]+/g)!;
  const [x, y] = m[1].slice(1).split(',').map(Number);
  assert.ok(Math.abs(x + 3 - stpX(h / 2)) < 0.05 && Math.abs(y - stpY(-141.46)) < 0.05, `${x},${y}`);
  assert.ok(y > stpY(20));
});

test("tstep: the site's finite-volume calculator does not undershoot with small steps", () => {
  for (const [steps, cells] of [[500, 9], [5, 9], [500, 50], [5, 50]]) {
    const r = thermalSolve({ geometry: 'slab', layers: [{ mat: { k: TSTEP.k, rho: TSTEP.rho, cp: TSTEP.cp }, thickness: TSTEP.L }], t0: 20, phases: [{ duration: 0.01, h: 1e9, tEnv: 1200 }], stepsPerPhase: steps, cellsPerLayer: cells, snapshotTimes: [0.005] });
    for (const p of [...r.profiles, ...r.snapshots]) assert.ok(Math.min(...p.T) >= 20 - 1e-9, `${steps} steps, ${cells} cells: ${Math.min(...p.T)}`);
    assert.ok(Math.min(...r.back) >= 20 - 1e-9);
  }
});

test('fea-and-test page: the time-increment animation is inside an ADVANCED block, with its texts and sources', () => {
  const page = readFileSync(new URL('../src/content/docs/verify/fea-and-test.mdx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(page.split('<SmallStep />').length - 1, 1);
  const open = page.indexOf('<Adv label="Time increments in a transient thermal run">');
  const at = page.indexOf('<SmallStep />');
  assert.ok(open >= 0 && at > open && page.indexOf('</Adv>', open) > at && page.indexOf('<Adv', open + 5) > page.indexOf('</Adv>', open));
  assert.match(page, /\n## Time increments in transient runs\n/);
  const flat = page.replace(/\s+/g, ' ');
  for (const txt of ["Abaqus Analysis User's Guide (2016)", 'Thermal Analysis Guide', 'ITS = $\\Delta^2/(4\\alpha)$', 'no node should be outside the range of the start and prescribed temperatures', 'this range goes from the start temperature to the boundary temperature', 'Abaqus 2025 documentation', '(the 2025 guide says "by default")', 'in particular near boundaries with rapid temperature changes']) assert.ok(flat.includes(txt), txt);
  assert.ok(!flat.includes('no node should be above the boundary temperature'));
  const tt = readFileSync(new URL('../src/content/docs/motor/transient-thermal.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  assert.ok(tt.includes('fea-and-test/#time-increments-in-transient-runs'));
  assert.ok(tt.includes('a lumped capacity'));
  assert.ok(!tt.includes('This statement is for the calculator.'));
  // the component: numbers come from the model, no paragraph tags, the corrected texts
  const src = readFileSync(new URL('../src/components/SmallStep.astro', import.meta.url), 'utf8');
  for (const lit of ['−141.5', '210.4', '1.43', '0.39', '<p>', '—']) assert.ok(!src.includes(lit), lit);
  for (const txt of [
    'id="stp-desc"', 'Then the undershoot moves deeper: the node at ${(dip.x * 1e3).toFixed(2)} mm goes down to ${stpDeg(dip.lo)} °C at ${stpSec(dip.t)} s.',
    'The left chart shows the first increment of each run.', 'ANSYS states that in regions of severe thermal gradients, more substeps on the same mesh often give worse results.',
    'The ANSYS minimum time step for elements with midside nodes, Δ²/(4α), is {stpSec(its)} s.', 'the diffusion length √(αt) is ${diff} mm',
    'warns that the result can be locally inaccurate at small increments.', 'The wall starts at one temperature and only receives heat',
    'The two checks are for a part that starts at one temperature and is only heated through a prescribed boundary temperature, with no heat source.',
    'the general limits are the lowest and highest of the start and prescribed temperatures.', 'the limits are the lowest and highest of the start and prescribed temperatures. Make sure that no node goes outside these limits.',
    'the dots at {n1} and {n2} millimetres go to', 'the ANSYS minimum time step at {stpSec(its)} seconds.', 'in a run of at least {T.sweep.tRun} s.', 'stpFieldMin(B[1])',
    'the undershoot moves deeper and becomes smaller.', 'A table replaces the right chart.',
  ]) assert.ok(src.includes(txt), txt);
  // the numbers that the texts take from the model
  const { L, dtB, fine, nel } = TSTEP;
  const h = L / nel;
  const d = stpDip2();
  assert.equal(`the node at ${(d.x * 1e3).toFixed(2)} mm goes down to ${stpDeg(d.lo)} °C at ${stpSec(d.t)} s`, 'the node at 0.99 mm goes down to 9.2 °C at 0.53 s');
  assert.equal((Math.sqrt(stpAlpha() * dtB) * 1e3).toFixed(2), '0.03');
  assert.equal(`${(dtB / stpGuide(L / fine)).toFixed(2)} times the Abaqus guideline for these elements (${stpGuide(L / fine).toFixed(3)} s)`, '0.68 times the Abaqus guideline for these elements (0.015 s)');
  assert.deepEqual([stpErr(stpHist(nel, 1, dtB, 100)[100], 1), stpErr(stpHist(fine, 1, dtB, 100)[100], 1), stpErr(stpHist(fine, 2, dtB, 100)[100], 1), stpErr(stpHist(nel, 2, dtB, 100)[100], 1)].map((v) => Math.round(v)), [78, -2, -2, -16]);
  assert.equal(Math.round(stpExact(h / 2, 1.45) - stpHist(nel, 2, 1.45, 1)[1][1]), 114);
  // the caption: the field of the first second-order element between its nodes after the first 0.01 s increment
  assert.ok(Math.abs(stpFieldMin(stpHist(nel, 2, dtB, 1)[1]) - -213.75) < 0.05, String(stpFieldMin(stpHist(nel, 2, dtB, 1)[1])));
  assert.equal(String(Math.round(stpFieldMin(stpHist(nel, 2, dtB, 1)[1])) + 0).replace('-', '−'), '−214');
  assert.ok(stpFieldMin(stpHist(nel, 2, dtB, 1)[1]) < stpLowOf(stpHist(nel, 2, dtB, 1)[1]).lo);
  assert.deepEqual([stpDeg(stpLowest(0.002)), stpDeg(stpLowest(0.05)), stpDeg(stpLowest(0.2)), stpSec(stpStop()), (stpStop() / stpGuide(h)).toFixed(2), stpSec(stpGuide(h)), stpSec(stpIts(h))], ['−150.5', '−100.8', '11.0', '0.39', '0.27', '1.43', '2.15']);
});

test('helium: a hood at the fill passes a perfect FKM ring, and the steady rate is several times the allowable', () => {
  const rings = JSON.parse(readFileSync(new URL('../src/data/as568.json', import.meta.url), 'utf8')).rings;
  const r379 = rings.find((r: { dash: string }) => r.dash === '-379');
  assert.equal(HELIUM.ring.id, r379.id);
  assert.equal(HELIUM.ring.cs, r379.cs);
  const g = hlGeom();
  assert.ok(Math.abs(g.S - 0.1808) < 5e-4 && Math.abs(g.w - 4.998) < 1e-3 && Math.abs(g.st - 0.0455) < 1e-4);
  // the hood resolution is the leak.ts accumulation limit, 12 times below the allowable
  const acc = hlAccumulation({ V: 5e-3, t: 600, dC: 0, resC: 0.1e-6, frac: 1 }).minTotal / (lkAtm * 1e-6);
  assert.ok(Math.abs(hlRes() / acc - 1) < 1e-9);
  assert.ok(Math.abs(HELIUM.allow / hlRes() - 12) < 1e-9);
  // Parker: 10.8 x dry, 5.6 x greased, butyl 5.5 x; all above 1 even at -50 %
  assert.ok(Math.abs(hlSteady() / HELIUM.allow - 10.81) < 0.01);
  assert.ok(Math.abs(hlSteady(HELIUM.F, HELIUM.Qlub) / HELIUM.allow - 5.58) < 0.01);
  assert.ok((1 - HELIUM.tol) * hlSteady(HELIUM.F, HELIUM.Qlub) > HELIUM.allow);
  // the two forms of the rise agree at the switch, and the cumulative integral tends to tau - 1/6
  assert.ok(Math.abs(hlRise(0.049999) - hlRise(0.05)) < 1e-5);
  assert.ok(Math.abs(hlCum(1) - (1 - 1 / 6)) < 1e-4);
  // Sturm et al. (2004) p. 3 [10]: K 15.1e-15 m2/(s hPa), S 2.3e-5 /hPa; D = K/S (eq. 9) on all three curves
  for (const c of HELIUM.cases) assert.equal(c.D, HELIUM.sturm.K / HELIUM.sturm.S);
  assert.deepEqual([HELIUM.sturm.K, HELIUM.sturm.S, HELIUM.sturmD], [15.1e-15, 2.3e-5, 1.7]);
  assert.equal((HELIUM.cases[1].D * 1e10).toFixed(1), '6.6');
  assert.deepEqual(HELIUM.cases.map((c) => c.k), [0.8, 0.9, 1.0]);
  // Sturm's K in Parker's unit (converted here): 15.1e-8 std cm3 cm/(cm2 s bar)
  assert.ok(Math.abs(hlSturmF() / 15.1e-8 - 1) < 1e-12);
  // Sturm's own ring (about 1.7 mm): the slab with this D reaches 99 % of steady at about 39 min ('steady state ... in about 40 min')
  assert.ok(Math.abs(hlTimeTo(0.99, HELIUM.sturmD * 1e-3) / 60 - 39.4) < 0.2);
  // lag 68 / 86 / 106 min; the hood at the fill reads less than 0.001 ppm on every curve; 30-40 min reads 0.6 to 2.3 x
  assert.deepEqual([0, 1, 2].map((i) => Math.round(hlLag(i) / 60)), [68, 86, 106]);
  // the lags are shown in minutes: 1.76 h is too near the 1.75 h rounding edge to show as hours
  assert.deepEqual([0, 1, 2].map(hlLagMin), ['68 min', '86 min', '106 min']);
  for (let i = 0; i < 3; i++) assert.ok(hlPpm(hlHood(i)) < 0.001 && hlHood(i) < hlRes());
  assert.ok(Math.abs(hlHood(0, HELIUM.hold) / HELIUM.allow - 2.29) < 0.01);
  assert.ok(Math.abs(hlHood(2, HELIUM.hold) / HELIUM.allow - 0.575) < 0.002);
  assert.deepEqual([0, 1, 2].map((i) => Math.round(hlVentAbove(i) / 60)), [126, 160, 197]);
  assert.ok(hlRate(2, 30 * 3600) / hlSteady() > 0.99);
  // readouts at the holds
  assert.equal(helium([1, 0, 0, 0]).rd.text, 'hood 0 to 10 min: 0.00× the allowable on every curve · pass');
  assert.equal(helium([1, 0.7, 0, 0]).rd.text, 'steady, dry: 10.8× the allowable · Parker ±50%: 5.4 to 16.2×');
  assert.equal(helium([1, 1, 0, 0]).rd.text, 'greased: 5.6× · butyl, dry: 5.5× · both above the allowable');
  assert.equal(helium([1, 1, 1, 0]).rd.text, 'above the allowable for 2.1 h to 3.3 h after the vent');
  assert.equal(helium([1, 1, 1, 0.6]).rd.text, 'hood 30 to 40 min, perfect ring: 0.6 to 2.3× the allowable');
  assert.equal(helium([1, 1, 0.05, 0]).rd.text, 'vent 30 h after the fill: the ring is full of helium');
  assert.equal(helium([1, 1, 1, 0.05]).rd.text, 'fill again: hold 30 min first (NASA-STD-7012A)');
  assert.equal(helium([1, 0, 0, 0]).hlGasP.text, '801 kPa abs');
  // the page numbers: 'approximately 3 to 16 times' (greased -50 % to dry +50 %)
  assert.equal(Math.round(((1 - HELIUM.tol) * hlSteady(HELIUM.F, HELIUM.Qlub)) / HELIUM.allow), 3);
  assert.equal(Math.round(((1 + HELIUM.tol) * hlSteady()) / HELIUM.allow), 16);
});

test('helium: the constants are the values of the leak-testing worked example and the o-ring-design gland', () => {
  // LeakCalc 'Load worked example': allowable 1e-5 std cm3/s, 700 kPa gauge, a 5 L hood for 600 s at 0.1 ppm
  const calc = readFileSync(new URL('../src/components/LeakCalc.astro', import.meta.url), 'utf8');
  const ex = calc.match(/values: \{([^}]*)\}/)![1];
  const val = (k: string) => Number(ex.match(new RegExp(`\\b${k}: '([^']*)'`))![1]);
  assert.equal(HELIUM.allow, val('allow'));
  assert.equal(HELIUM.pg, val('pg'));
  assert.equal(HELIUM.pHe, (val('pg') * 1e3 + lkAtm) / 1e3);
  assert.equal(HELIUM.hood.V, val('hv') * 1e3);
  assert.equal(HELIUM.hood.t, val('ht'));
  assert.equal(HELIUM.hood.res, val('rc') * 1e-6);
  const lt = readFileSync(new URL('../src/content/docs/make/leak-testing.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  assert.ok(lt.includes('The requirement for this example only is $1 \\times 10^{-5}$ std cm³/s of helium at 700 kPa gauge between the seals.'));
  assert.ok(lt.includes('a 5 L hood collects for 10 minutes'));
  assert.ok(lt.includes('less than $8.3 \\times 10^{-7}$ std cm³/s: **12 times below**'));
  const od = readFileSync(new URL('../src/content/docs/seals/o-ring-design.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  assert.ok(od.includes(`The gland depth is $(150.03 - 141.50)/2 = ${HELIUM.gland}$ mm.`));
  assert.ok(od.includes(`compound ${HELIUM.Fname}`) && HELIUM.Fname === 'V0747-75 at 25 °C');
  // the hood note of the calculator and the link from sealing-strategy (LC1, SS1)
  assert.ok(calc.includes('State the read window, and measure a known-good joint with the same timing.'));
  const ss = readFileSync(new URL('../src/content/docs/seals/sealing-strategy.mdx', import.meta.url), 'utf8');
  assert.ok(ss.includes('../o-ring-design/#helium-goes-through-a-perfect-o-ring'));
  assert.equal(Math.round(((150.03 - 141.5) / 2) * 100) / 100, HELIUM.gland);
});

test('helium: readouts fit, read no -0.0, name the time at the cursor, and the drawing does not jump', () => {
  const ms = HELIUM.ms, total = ends(ms)[ms.length - 1];
  for (let t = 0; t <= total; t += total / 400) {
    const s = helium(progress(ms, t));
    const n = String(s.stat.text).length + String(s.rd.text).length;
    assert.ok(n <= 105, `${n}: ${s.stat.text} | ${s.rd.text}`);
    for (const [k, a] of Object.entries(s)) for (const v of Object.values(a)) assert.doesNotMatch(String(v), /NaN|Infinity|undefined|-0\.0|−0\.0/, `${k} at ${t}`);
    // the labels above the plot never show together
    assert.equal(num(s.hlWin1T.opacity) * num(s.hlBandT.opacity), 0, `at ${t}`);
    assert.equal(num(s.hlWin1T.opacity) * num(s.hlWin2T.opacity), 0, `at ${t}`);
  }
  // no jump at a step start (only the stat and the readout change there)
  for (let k = 1; k < 4; k++) {
    const a = helium([0, 1, 2, 3].map((i) => (i < k ? 1 : 0)));
    const b = helium([0, 1, 2, 3].map((i) => (i < k ? 1 : i === k ? 1e-9 : 0)));
    for (const key of Object.keys(a)) for (const at of Object.keys(a[key])) {
      if (['stat', 'rd'].includes(key)) continue;
      const va = a[key][at], vb = b[key][at];
      if (typeof va === 'number') assert.ok(Math.abs(va - Number(vb)) <= 0.011, `helium ${key}.${at} at step ${k + 1}`);
      else assert.equal(va, vb, `helium ${key}.${at} at step ${k + 1}`);
    }
  }
  // inside a step: no strip pops, and a time in the readout is the time at the cursor (to its rounding)
  const C = HELIUM.chart, tOf = (x: number) => C.t0 * (C.t1 / C.t0) ** ((x - C.x0) / (C.x1 - C.x0));
  for (let k = 0; k < 4; k++) for (let j = 1; j <= 200; j++) {
    const pa = helium([0, 1, 2, 3].map((i) => (i < k ? 1 : i === k ? Math.max(1e-9, (j - 1) / 200) : 0)));
    const pb = helium([0, 1, 2, 3].map((i) => (i < k ? 1 : i === k ? j / 200 : 0)));
    for (let i = 0; i < HELIUM.draw.n; i++) assert.ok(Math.abs(num(pa['hlS' + i]['stop-opacity']) - num(pb['hlS' + i]['stop-opacity'])) < 0.2, `helium hlS${i} pops in step ${k + 1} at ${j / 200}`);
    const m = String(pb.rd.text).match(/^(?:t = )?([0-9.]+) (min|h)(?: after the vent| ·)/);
    if (m && num(pb.hlCur.opacity) > 0.5) {
      const tR = Number(m[1]) / (m[2] === 'min' ? 60 : 1);
      assert.ok(Math.abs(tR - tOf(num(pb.hlCur.x1))) <= (m[2] === 'min' ? 0.51 / 60 : 0.051), String(pb.rd.text));
    }
  }
});

test('o-ring-design page: the helium animation is inside an ADVANCED block, with its texts, numbers and sources', () => {
  const page = readFileSync(new URL('../src/content/docs/seals/o-ring-design.mdx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(page.split('<HeliumHood />').length - 1, 1);
  const open = page.indexOf('<Adv label="Helium permeation and the leak test">');
  const at = page.indexOf('<HeliumHood />');
  const next = page.indexOf('<Adv', open + 5);
  assert.ok(open >= 0 && at > open && page.indexOf('</Adv>', open) > at && (next < 0 || next > page.indexOf('</Adv>', open)));
  assert.match(page, /\n### Helium goes through a perfect O-ring\n/);
  const flat = page.replace(/\s+/g, ' ');
  const lo = Math.round(((1 - HELIUM.tol) * hlSteady(HELIUM.F, HELIUM.Qlub)) / HELIUM.allow);
  const hi = Math.round(((1 + HELIUM.tol) * hlSteady()) / HELIUM.allow);
  for (const txt of [
    `the ring passes approximately ${lo} to ${hi} times the allowable (computed here)`,
    `a diffusion coefficient of approximately ${(HELIUM.cases[1].D * 1e10).toFixed(1)} × 10⁻¹⁰ m²/s (computed here)`,
    `ring thickness of ${HELIUM.sturmD} mm is an estimate, so this value is approximate`,
    `converted here to Parker's units, is ${(hlSturmF() * 1e8).toFixed(1)} × 10⁻⁸, near Parker's ${(HELIUM.F * 1e8).toFixed(1)} × 10⁻⁸`,
    'Parker gives no diffusion coefficient.', '$D$ is the inside diameter of the O-ring in inches',
    'P. Sturm et al., *Permeation of atmospheric gases through polymer O-rings used in flasks for air sampling*',
    'NASA-STD-7012A, *Leak Test Requirements*, NASA (2023), 5.2',
  ]) assert.ok(flat.includes(txt), txt);
  // the diffusion coefficient is named in words, never by the symbol of the ring ID
  assert.ok(!/\$D\$ is the diffusion/.test(flat) && !/diffusion coefficient \$D\$/.test(flat));
  const lt = readFileSync(new URL('../src/content/docs/make/leak-testing.mdx', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  for (const txt of [
    `this perfect FKM ring passes approximately ${lo} to ${hi} times the allowable (computed here`,
    'After the 30 minute hold of NASA-STD-7012A, the same hood can read above the allowable on a perfect ring.',
    '**Permeation is a rough estimate.**', '**Liquid in a leak path** is shown only in the animation',
    'o-ring-design/#helium-goes-through-a-perfect-o-ring',
  ]) assert.ok(lt.includes(txt), txt);
  assert.ok(!lt.includes('**No permeation**') && !lt.includes('After some minutes'));
  // the component: no paragraph tags, no em dash, and the numbers of its desc are the model's
  const src = readFileSync(new URL('../src/components/HeliumHood.astro', import.meta.url), 'utf8');
  for (const lit of ['<p>', '—']) assert.ok(!src.includes(lit), lit);
  // the numbers of the steps come from HELIUM, not from literals
  const stepSrc = src.split('const steps = [')[1].split('];')[0];
  for (const lit of ['12.7', '700 kPa', '5 L', '10 minutes', '0.1 ppm', '30 minutes', '30 to 40', 'V0747', '1.8 h', '30 h']) assert.ok(!stepSrc.includes(lit), lit);
  for (const ex of ['${H.pg} kPa gauge', '${H.hood.V / 1000} L hood', '${H.hood.t / 60} minutes', '${ppmRes} ppm', 'compound ${H.Fname}', '${(H.F * 1e8).toFixed(1)} × 10⁻⁸', 'at least ${hM} minutes', '${hlLagMin(0)} to ${hlLagMin(2)}', 'vented after several hours under helium', 'the vent is ${C.t1} h after the fill']) assert.ok(stepSrc.includes(ex), ex);
  assert.equal(Math.round(HELIUM.hood.res * 1e8) / 100, 0.1);
  assert.ok(src.includes('shade in the ring is for 0.9w ({wC} mm)') && src.includes('w = ${wT} mm'));
  assert.equal((HELIUM.cases[1].k * hlGeom().w).toFixed(1), '4.5');
  assert.ok(flat.includes('A ring that held helium for hours gives it back for hours.'));
  assert.ok(flat.includes('Greene Tweed reports helium through an O-ring with a 3.53 mm cross-section after approximately 30 seconds.'));
  assert.ok(src.includes('id="hl-desc"') && src.replace(/\s+/g, ' ').includes('computed here from the permeability and solubility of Sturm et al.'));
  const desc = src.split('<desc id="hl-desc">')[1].split('</desc>')[0].replace(/\s+/g, ' ');
  const A = HELIUM.allow, q = hlSteady();
  for (const txt of [
    `a steady rate of ${hlM(q / A)} times the allowable, with a band from ${hlM(((1 - HELIUM.tol) * q) / A)} to ${hlM(((1 + HELIUM.tol) * q) / A)} times`,
    `above the allowable for ${(hlVentAbove(0) / 3600).toFixed(1)} to ${(hlVentAbove(2) / 3600).toFixed(1)} hours`,
    `It reads ${(hlHood(2, HELIUM.hold) / A).toFixed(1)} to ${(hlHood(0, HELIUM.hold) / A).toFixed(1)} times the allowable.`,
    `Their ring thickness of ${HELIUM.sturmD} mm is an estimate`,
    `which is one twelfth of the allowable`,
  ]) assert.ok(desc.includes(txt), txt);
  assert.equal(Math.round(A / hlRes()), 12);
});

test("freeze: Larson's cooling tests, the shrinkage equivalent and the constants", () => {
  // the time below the melting point in each cooling test: (−40 − Tf) × minutes per °C, computed here
  [0, 1, 2, 3].map(fzrBelow).forEach((t, i) => assert.ok(Math.abs(t - [3.9, 31, 270, 43200][i]) < 1e-9, `${i}: ${t}`));
  assert.deepEqual([3.9, 31, 270, 43200].map(fzrHum), ['3.9 min', '31 min', '4.5 h', '30 d']);
  // the format switches where the rounded value reaches the next format: no '90 min', '10.0 h' or '10.0 d'
  assert.deepEqual([9.94, 9.96, 89.4, 89.7, 596, 598, 14320, 14390].map(fzrHum), ['9.9 min', '10 min', '89 min', '1.5 h', '9.9 h', '10 h', '9.9 d', '10 d']);
  for (let m = 1; m < 50000; m *= 1.0005) assert.ok(!/^(10\.0 min|90 min|10\.0 h|10\.0 d)$/.test(fzrHum(m)), `${m}: ${fzrHum(m)}`);
  // 0.9% of shrinkage at the CTE of the same adhesive (Larson Figure 1, 270 ppm/K) is 33 K of more cooling
  assert.equal(FREEZE.cte, 270e-6);
  assert.equal(Math.round(fzrExtra()), 33);
  assert.equal(FREEZE.tStore, -54);
  assert.equal(FREEZE.tMelt, -40);
  assert.deepEqual(FREEZE.soak, [240, 4320]);
  assert.deepEqual(FREEZE.shore, { rt: 54, cold: 50, hard: 70 });
  assert.ok(FREEZE.dwell < FREEZE.lanl.t && FREEZE.lanl.t < FREEZE.soak[0]);
  // the calculator marks the figure's case: −54 °C is below the typical minimum of the standard silicones
  assert.ok(elastomer('si-add').tmin > FREEZE.tStore && elastomer('si-rtv').tmin > FREEZE.tStore);
  for (const k of ['fvmq', 'pu-pot', 'epoxy']) assert.equal(elastomer(k).tmin, -55, `${k} keeps −55 °C`);
  assert.deepEqual([elastomer('pu-ether').tmin, elastomer('pu-ester').tmin], [-40, -30]);
  // Larson gives "no significant transition": the readout and the tag keep "significant"; the four test points are the only open circles
  assert.equal(freeze([1, 1, 1, 0.3]).rd.text, 'special grades: no significant transition to −80 °C (Larson)');
  const sfz = readFileSync(new URL('../src/components/SiliconeFreeze.astro', import.meta.url), 'utf8');
  assert.ok(sfz.includes('low-temperature grade: no significant</text>') && !sfz.includes('no transition to'));
  assert.equal((sfz.match(/<circle[^>]*stroke="var\(--rd-warn\)"/g) ?? []).length, 4);
  // no hold time is derived from a cooling test: no crossing function, no line, no 2.4 d result
  assert.equal('fzrCross' in explainersAll, false);
});

test('freeze: readouts, the gauge and the dot agree, and no readout runs ahead of the drawing', () => {
  const P = (k: number, u: number) => [0, 1, 2, 3].map((i) => (i < k ? 1 : i === k ? u : 0));
  const edges = [[0, [0.2, 0.23, 0.45, 0.5, 0.7, 0.85, 0.9]], [1, [0.01, 0.05, 0.25, 0.45, 0.65, 0.72, 0.8, 0.82]], [2, [0.01, 0.03, 0.12, 0.24, 0.28, 0.3, 0.34, 0.38, 0.4, 0.46, 0.56, 0.64, 0.7, 0.8, 0.82, 0.86, 0.87]], [3, [0.01, 0.02, 0.12, 0.2, 0.45, 0.7]]] as [number, number[]][];
  const grid: [number, number][] = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i <= 2000; i++) grid.push([k, i / 2000]);
  for (const [k, us] of edges) for (const u of us) grid.push([k, u], [k, u - 1e-9], [k, u + 1e-9]);
  const lg = Math.log10;
  const tAt = (x: number) => 10 ** (((x - FREEZE.chart.x0) * lg(FREEZE.chart.tMax)) / (FREEZE.chart.x1 - FREEZE.chart.x0));
  for (const [k, u] of grid) {
    const s = freeze(P(k, u));
    const at = `step ${k + 1} at ${u}`;
    const rd = String(s.rd.text);
    assert.ok(String(s.stat.text).length <= 40 && String(s.stat.text).length + rd.length <= 105, `${at}: ${rd}`);
    for (const [key, a] of Object.entries(s)) for (const v of Object.values(a)) assert.doesNotMatch(String(v), /NaN|Infinity|undefined|-0\.0|−0\.0/, `${key} ${at}`);
    assert.ok(!('lLine' in s), at);
    assert.doesNotMatch(rd, /line through|computed here/, at);
    // the only "2.4 d" is the moving store time at the dot, never a result
    if (/2\.4 d/.test(rd)) assert.match(rd, /^cold store, −54 °C: 2\.4 d$/, at);
    // a Shore A number in the readout is the number on the gauge (the gels row is about other materials)
    const sh = rd.match(/(\d+) Shore A/);
    if (sh && !rd.startsWith('gels')) assert.equal(sh[1], String(s.gV.text), `${at}: ${rd}`);
    if (k === 2) {
      // the moving store time is the time at the dot
      const m = rd.match(/^cold store, −54 °C: ([\d.]+) (min|h|d)$/);
      if (m) {
        const t = Number(m[1]) * { min: 1, h: 60, d: 1440 }[m[2] as 'min' | 'h' | 'd'];
        assert.ok(Math.abs(lg(t) - lg(tAt(num(s.dB.cx)))) < 0.05, `${at}: ${rd} against the dot at ${s.dB.cx}`);
        assert.ok(num(s.dB.opacity) > 0.5, at);
      }
      if (rd.startsWith('about 2 h')) assert.equal(num(s.dB.cx), fzrX(FREEZE.lanl.t), at);
      if (rd.startsWith('72 h')) assert.equal(num(s.dB.cx), fzrX(FREEZE.soak[1]), at);
      // the gauge moves only while the dot stands still at 2 h, or on the warm-up
      if (num(s.gV.text) > FREEZE.shore.cold && num(s.gV.text) < FREEZE.shore.hard && u > 0.2 && u < 0.7) assert.equal(num(s.dB.cx), fzrX(FREEZE.lanl.t), at);
      // crystals and the hard gauge go together
      if (num(s.xtl.opacity) > 0.5) assert.ok(num(s.gV.text) > FREEZE.shore.rt, at);
    }
    // the shock test never hardens the gauge
    if (k === 0) assert.ok(num(s.gV.text) <= FREEZE.shore.rt && num(s.xtl.opacity) === 0 && num(s.crk.opacity) === 0, at);
    // the store path never runs back to the left
    if (k === 2 && u > 0) {
      const b = freeze(P(k, Math.min(1, u + 0.001)));
      assert.ok(num(b.dB.cx) >= num(s.dB.cx) - 1e-9, at);
    }
  }
  assert.equal(freeze([0.6, 0, 0, 0]).gV.text, '50');
  assert.match(String(freeze([0.6, 0, 0, 0]).rd.text), /\(assumed\)/);
  assert.match(String(freeze([0.78, 0, 0, 0]).rd.text), /^out of the chamber: still soft, no crystals formed$/);
  assert.match(String(freeze([1, 0, 0, 0]).rd.text), /54 Shore A · the test passes/);
  assert.match(String(freeze([1, 1, 0, 0]).rd.text), /melt between −46 °C and −37 °C/);
  assert.match(String(freeze([1, 1, 0.27, 0]).rd.text), /^about 2 h: DC745U/);
  const hard = freeze([1, 1, 0.37, 0]);
  assert.equal(hard.gV.text, '70');
  assert.match(String(hard.rd.text), /70 Shore A · shrinks about 0\.9%/);
  assert.match(String(freeze([1, 1, 0.66, 0]).rd.text), /^72 h/);
  assert.equal(freeze([1, 1, 1, 0]).gV.text, '54');
  assert.ok(num(freeze([1, 1, 1, 0]).crk.opacity) === 1, 'the gel cracks stay after the warm-up');
  const end = freeze([1, 1, 1, 1]);
  assert.equal(num(end.crk.opacity), 0);
  assert.equal(num(end.xtl.opacity), 0);
  for (const key of ['box', 'nA', 'nB', 'nC', 'low', 'mil']) assert.equal(num(end[key].opacity), 1, key);
});

test('freeze: the drawing does not jump where a step starts, or where the held frame ends', () => {
  const e = 1e-9;
  const strip = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'stat' && k !== 'rd'));
  for (const [a, b] of [[[1, 0, 0, 0], [1, e, 0, 0]], [[1, 1, 0, 0], [1, 1, e, 0]], [[1, 1, 1, 0], [1, 1, 1, e]]]) {
    assert.deepEqual(strip(freeze(b)), strip(freeze(a)), JSON.stringify(b));
  }
  for (const k of [1, 2, 3]) {
    const p = (u: number) => [0, 1, 2, 3].map((i) => (i < k ? 1 : i === k ? u : 0));
    assert.deepEqual(strip(freeze(p(0.01))), strip(freeze(p(0.01 - e))), `step ${k + 1} at u = 0.01`);
  }
});

test('silicone page: the cold-soak animation, its texts and its sources', () => {
  const page = readFileSync(new URL('../src/content/docs/materials/silicone-and-pu.mdx', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(page.split('<SiliconeFreeze />').length - 1, 1);
  assert.ok(page.indexOf('<PottingBox />') < page.indexOf('### A long cold soak hardens a standard silicone') && page.indexOf('### A long cold soak hardens a standard silicone') < page.indexOf('<SiliconeFreeze />'));
  const flat = page.replace(/\s+/g, ' ');
  for (const txt of ['false positive', '72 hours', '−45 °C', '0.079 MPa', 'Procedure II', 'Set **Coldest** to −54 °C', 'LA-UR-13-25885', 'MIL-STD-810H, Method 502.7', 'Form No. 06-1009-01', 'so a check of hardness or function at room temperature cannot find the change']) assert.ok(flat.includes(txt), txt);
  for (const txt of ['phenyl grades to', '(phenyl)', '−55 °C for standard silicone', 'silicone works from about −55 °C', 'silicone works from approximately −55 °C']) assert.ok(!flat.includes(txt), txt);
  // the free-surface stress of the worked example at −54 °C, as the calculator prints it
  const ps = pottingStress(elastomer('si-add'), 23.6e-6, 25, -54);
  assert.equal(ps.free.toFixed(3), '0.079');
  assert.equal(ps.belowRated, true);
  // the component: computed numbers come from the model, the texts are the corrected ones
  const src = readFileSync(new URL('../src/components/SiliconeFreeze.astro', import.meta.url), 'utf8');
  for (const lit of ['<p>', '—', '2.4 d', '2.4 days', 'fzrCross', 'lLine', 'can thus find a part that looks correct']) assert.ok(!src.includes(lit), lit);
  for (const txt of ['id="sfz-desc"', 'aria-labelledby="sfz-desc"', '${tb[0]}, ${tb[1]}, ${tb[2]} and ${tb[3]} (computed here)', 'that equals ${extra} K of more cooling (computed here)', 'A check of hardness or function at room temperature cannot find the hardening.', 'Its value after a short dwell at ${deg(F.tStore)} is assumed.', 'Analytical methods can give −35 to −45 °C.', 'A long store at ${deg(F.tStore)} goes below the transition of the slowest test.', 'for most nonhazardous materiel, if no other value is available', 'Procedure II operates it cold', 'the 50 Shore A in the short dwell is assumed', 'The times below −40 °C are computed here.']) assert.ok(src.includes(txt), txt);
  const desc = src.match(/<desc[^>]*>([\s\S]*?)<\/desc>/)![1];
  const cap = src.match(/<Fragment slot="caption">([\s\S]*?)<\/Fragment>/)![1];
  for (const t of [desc, cap]) assert.ok(!t.includes('{'), 'static text');
});

test('filmscan: the fit, the film thickness, the distance error, the age and the profile', () => {
  const near = (a: number, b: number, e: number, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} against ${b}`);
  // Mattes equation 2, and its inverse
  assert.equal(Math.round(fscCv(10)), 414);
  near(fscCv(5), 480.9, 0.1);
  near(fscCv(30), 307.1, 0.1);
  for (const c of [5, 10, 20, 30]) near(fscC(fscCv(c)), c, 1e-9);
  // 1 mg/ft² is 10.76 mg/m², which is 10.76 nm at 1 g/cm³: Gause gives about 108 angstroms
  near(fscUm(10), 0.108, 1e-9);
  near(fscUm(100), 1.08, 1e-9);
  near(FILMSCAN.nm / (1 / 0.09290304), 1, 0.01);
  // the distance error of 0.005 in at the rate of Mattes
  near(fscSeems(10, -FILMSCAN.gap.err), 8.08, 0.01);
  near(fscSeems(10, FILMSCAN.gap.err), 12.38, 0.01);
  near((FILMSCAN.gap.err / FILMSCAN.gap.per) * FILMSCAN.gap.pc, 5, 1e-9);
  // grease against age
  near(fscLoss(5, 10), 0.14, 0.001);
  near(fscAge(24), 0.54, 0.001);
  assert.equal(fscAge(1.5), 1);
  for (let t = 1.6; t <= 48; t += 0.1) assert.ok(fscAge(t) < fscAge(t - 0.1), `the reading falls at ${t} h`);
  near(fscWhen(1 - fscLoss(5, 10)), 3.54, 0.01);
  for (const p of [0.9, 0.7, 0.5]) near(fscAge(fscWhen(p)), p, 1e-9);
  // each bond has its own limit
  const peel = (c: number) => FILMSCAN.peel.find(([q]) => q === c)![1];
  assert.ok(peel(5) > FILMSCAN.need && peel(10) < FILMSCAN.need);
  assert.deepEqual(FILMSCAN.limit, [5, 10]);
  assert.ok(FILMSCAN.pull[1][1] / FILMSCAN.pull[0][1] < 0.6, 'the tension is under 60% near 5 mg/ft²');
  assert.deepEqual([FILMSCAN.seen, ...FILMSCAN.osee], [100, 0.25, 50]);
  // the profile has the finish of the plates
  const n = fscProfile.length;
  near(fscProfile.reduce((s, z) => s + z, 0) / n, 0, 1e-9);
  near(fscProfile.reduce((s, z) => s + Math.abs(z), 0) / n, FILMSCAN.Ra, 0.001);
});

test('filmscan: readouts, lengths and the picture agree, and no step starts with a jump', () => {
  const P = (k: number, u: number) => [0, 1, 2, 3].map((i) => (i < k ? 1 : i === k ? u : 0));
  const xs = (d: unknown) => [...String(d).matchAll(/[ML ]*([\d.]+),[\d.]+/g)].map((m) => Number(m[1]));
  for (let k = 0; k < 4; k++) for (let i = 0; i <= 1000; i++) {
    const s = filmscan(P(k, i / 1000));
    const at = `step ${k + 1} at ${i / 1000}`;
    const rd = String(s.rd.text);
    assert.ok(String(s.stat.text).length + rd.length <= 105, `${at}: ${rd}`);
    assert.doesNotMatch(rd, /NaN|Infinity|undefined|-0\.0|−0\.0/, at);
    // the fit is never drawn outside its range of 5 to 30 mg/ft²
    for (const x of xs(s.fit.d)) assert.ok(x >= fscX3(5) && x <= fscX3(30), `${at}: ${x}`);
    // the film shows only while the readout does not say that nothing shows
    if (/nothing/.test(rd)) assert.equal(num(s.glow.opacity) + num(s.seen.opacity), 0, at);
    // the time in the readout is the time at the dot
    const m = rd.match(/^([\d.]+) h after the blast: (\d+)%/);
    if (m && k === 3 && i > 10) {
      assert.ok(Math.abs(fscXt(Number(m[1])) - num(s.tDot.cx)) < 3.5, `${at}: ${rd}`);
      assert.ok(Math.abs(fscY4(Number(m[2]) / 100) - num(s.tDot.cy)) < Math.abs(fscY4(0.5) - fscY4(0.51)) / 2 + 0.1, `${at}: ${rd}`); // half of 1%
    }
    // the sensor never touches the steel, also when it is nearest
    const peak = FILMSCAN.sec.y - Math.max(...fscProfile) * FILMSCAN.sec.px;
    const dy = Number(String(s.probe.transform).match(/,(-?[\d.]+)\)/)![1]);
    assert.ok(dy + FILMSCAN.probe.foot + 2 < peak, at);
    // a sensor that is too far (up) reads less, and the ring on the chart shows it
    const y10 = fscY3(fscCv(10));
    if (dy < -0.5) assert.ok(num(s.rdDot.cy) > y10, at);
    else if (dy > 0.5) assert.ok(num(s.rdDot.cy) < y10, at);
    if (dy === 0) assert.ok(Math.abs(num(s.rdDot.cy) - y10) < 0.2, at);
    // the calibration line is complete before the scan starts
    if (k === 2 && i > 0 && !String(s.probe.transform).startsWith(`translate(${FILMSCAN.probe.x0},`)) assert.equal(s.fit.d, filmscan(P(2, 1)).fit.d, at);
    // the mark of the film stands at the film of the readout
    const mg = k === 0 && rd.match(/^the degreaser .*: (\d+) mg/);
    if (mg) assert.ok(Math.abs(fscX(10) + Number(String(s.c10.transform).match(/\((-?[\d.]+),/)![1]) - fscX(Number(mg[1]))) < 3, at);
  }
  assert.match(String(filmscan(P(0, 0.2)).stat.text), /shows heavy grease/);
  assert.match(String(filmscan(P(0, 0.6)).stat.text), /looks clean/);
  for (const [k, u, txt] of [
    [0, 0, '100 mg/ft² of grease: an even film of 1.1 µm, seen in black light'],
    [0, 0.6, '10 mg/ft²: 0.11 µm of grease, and black light shows nothing'],
    [0, 1, 'a film that weakens the bond can be too thin for black light'],
    [1, 0.2, 'case insulation bond: 10 mg/ft² leaves 61% of the peel strength'],
    [1, 0.4, 'it must hold 150 lbf/in: the tests gave a limit of 5 mg/ft²'],
    [1, 0.6, 'nozzle epoxy bond: 10 mg/ft² leaves 46% in tension · limit 10 mg/ft²'],
    [1, 1, 'silicone, 10 mg/ft²: 75% lost on bare steel, no loss on painted steel'],
    [2, 0.5, '10 mg/ft² is expected to read 414 CV'],
    [2, 0.7, 'the sensor 0.13 mm off its distance: the reading moves by 5%'],
    [2, 1, '10 mg/ft² can now look like 8.1 to 12.4 mg/ft²'],
    [3, 0.4, '24 h after the blast: 54% of the first reading'],
    [3, 0.6, 'grease, 5 to 10 mg/ft²: 14% lost · age, 1.5 to 3.5 h: 14% lost'],
    [3, 1, 'put the times and the limit in the specification'],
  ] as [number, number, string][]) assert.equal(filmscan(P(k, u)).rd.text, txt, `step ${k + 1} at ${u}`);
  // continuity: the end of a step is the start of the next one, also where the figure hands over at 1%
  const e = 1e-9;
  const strip = (s) => Object.fromEntries(Object.entries(s).filter(([q]) => q !== 'stat' && q !== 'rd'));
  for (const k of [1, 2, 3]) {
    assert.deepEqual(strip(filmscan(P(k, e))), strip(filmscan(P(k - 1, 1))), `start of step ${k + 1}`);
    assert.deepEqual(strip(filmscan(P(k, 0.01))), strip(filmscan(P(k, 0.01 - e))), `step ${k + 1} at u = 0.01`);
  }
});

test('filmscan: the component draws the numbers of the model, and its texts are the corrected ones', () => {
  const src = readFileSync(new URL('../src/components/FilmScan.astro', import.meta.url), 'utf8');
  const flat = src.replace(/\s+/g, ' ');
  const pc = (x: number) => `${Math.round(100 * x)}%`;
  const F = FILMSCAN;
  const tEq = fscWhen(1 - fscLoss(5, 10));
  for (const txt of [
    `the expected reading is ${Math.round(fscCv(10))} centivolts`,
    `look like ${fscSeems(10, -F.gap.err).toFixed(1)} to ${fscSeems(10, F.gap.err).toFixed(1)} mg/ft²`,
    `takes ${pc(fscLoss(5, 10))} off the reading`,
    `${pc(1 - fscLoss(5, 10))} left`,
    `and about ${tEq.toFixed(1)} h after the blast (computed here`,
    `is ${pc(F.pull[1][1] / F.pull[0][1])} at 5 and ${pc(F.pull[2][1] / F.pull[0][1])} at 10`,
    `150 lbf/in (${Math.round((F.need * 4.448222) / 25.4)} N/mm)`,
    `OSEE = −${-F.fit[0]} ln c + ${F.fit[1]}`,
    'The paper does not name the metal.',
    'The surface profile is made up.',
    'black light: 100 and more (Gause)',
    `it was ${pc(fscAge(24))} of the first reading`,
    `measured ${pc(F.peel[3][1] / F.peel[0][1])} of the peel strength`,
    `the film is ${fscUm(10).toFixed(2)} µm thick`,
    `from ${Math.round(fscCv(5))} to ${Math.round(fscCv(30))} centivolts`,
    'The paper gives neither the metal nor the sensor settings of that study.',
  ]) assert.ok(flat.includes(txt), txt);
  for (const lit of ['36%', 'by Thiokol', '<p>', '—', 'F22']) assert.ok(!src.includes(lit), lit);
  assert.ok(src.includes('id="fsc-desc"') && src.includes('aria-labelledby="fsc-desc"'));
  const desc = src.match(/<desc[^>]*>([\s\S]*?)<\/desc>/)![1];
  const cap = src.match(/<Fragment slot="caption">([\s\S]*?)<\/Fragment>/)![1];
  for (const t of [desc, cap]) assert.ok(!t.includes('{'), 'static text');
  // the fixed marks of the drawing stand where the functions put them
  const group = (key: string) => src.split(`<g data-k="${key}"`)[1].split(/\n {4}<\/g>/)[0];
  const attr = (el: string, n: string) => Number(el.match(new RegExp(` ${n}="([-\\d.]+)"`))![1]);
  const els = (key: string, tag: string) => [...group(key).matchAll(new RegExp(`<${tag} [^>]*>`, 'g'))].map((m) => m[0]);
  const near = (a: number, b: number, m: string) => assert.ok(Math.abs(a - b) <= 0.1, `${m}: ${a} against ${b}`);
  const yS = (f: number) => F.plot.y1 - f * (F.plot.y1 - F.plot.y0);
  for (const [key, rows] of [['pl', F.peel], ['pn', F.pull]] as const) {
    const dots = els(key, 'circle');
    assert.equal(dots.length, rows.length, key);
    rows.forEach(([c, v], i) => { near(attr(dots[i], 'cx'), fscX(c), `${key} ${c}`); near(attr(dots[i], 'cy'), yS(v / rows[0][1]), `${key} ${c}`); });
  }
  near(attr(els('lim5', 'line')[0], 'y1'), yS(F.need / F.peel[0][1]), 'the strength needed');
  near(attr(els('lim5', 'line')[1], 'x1'), fscX(F.limit[0]), 'case limit');
  near(attr(els('lim10', 'line')[0], 'x1'), fscX(F.limit[1]), 'nozzle limit');
  near(attr(els('d10', 'circle')[0], 'cx'), fscX3(10), '10 mg/ft²');
  near(attr(els('d10', 'circle')[0], 'cy'), fscY3(fscCv(10)), '414 CV');
  const band = els('band', 'rect')[0];
  near(attr(band, 'x'), fscX3(fscSeems(10, -F.gap.err)), 'band, left');
  near(attr(band, 'x') + attr(band, 'width'), fscX3(fscSeems(10, F.gap.err)), 'band, right');
  near(attr(els('gr', 'line')[0], 'y1'), fscY4(1 - fscLoss(5, 10)), 'grease line');
  near(attr(els('gr', 'circle')[0], 'cx'), fscXt(tEq), 'age dot');
  near(attr(els('gr', 'circle')[0], 'cy'), fscY4(1 - fscLoss(5, 10)), 'age dot');
  // the range bars, the mark of this film and the ticks of the three axes
  near(attr(els('rBl', 'rect')[0], 'x'), fscX(F.seen), 'black light');
  near(attr(els('rOs', 'rect')[0], 'x'), fscX(F.osee[0]), 'OSEE left');
  near(attr(els('rOs', 'rect')[0], 'x') + attr(els('rOs', 'rect')[0], 'width'), fscX(F.osee[1]), 'OSEE right');
  near(attr(els('c10', 'line')[0], 'x1'), fscX(10), 'this film');
  [1, 5, 10, 50, 100].forEach((c, i) => near(attr(els('axL', 'line')[i + 1], 'x1'), fscX(c), `tick ${c}`));
  [300, 400, 500].forEach((v, i) => near(attr(els('ax3', 'line')[i + 2], 'y1'), fscY3(v), `tick ${v}`));
  [0, 10, 20, 30].forEach((v, i) => near(attr(els('ax3', 'line')[i + 5], 'x1'), fscX3(v), `tick ${v}`));
  [0.4, 0.6, 0.8, 1].forEach((v, i) => near(attr(els('ax4', 'line')[i + 2], 'y1'), fscY4(v), `tick ${v}`));
  [0, 12, 24, 36, 48].forEach((v, i) => near(attr(els('ax4', 'line')[i + 6], 'x1'), fscXt(v), `tick ${v} h`));
  near(attr(src.match(/<circle data-k="rdDot"[^>]*>/)![0], 'cx'), fscX3(10), 'the reading at 10 mg/ft²');
  const bars = els('sil', 'rect').map((r) => attr(r, 'width'));
  assert.deepEqual(bars.map((w) => Math.round((100 * w) / bars[2])), F.sil);
});

test('hardware page: the surface check, its place, its links and its sources', () => {
  const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const page = read('content/docs/motor/hardware.mdx');
  assert.equal(page.split('<FilmScan />').length - 1, 1);
  const block = page.split('<Adv label="Animation: measure the bond surface before the primer">')[1].split('</Adv>')[0];
  assert.ok(block.indexOf('### Measure the bond surface before the primer') >= 0 && block.indexOf('### Measure the bond surface before the primer') < block.indexOf('<FilmScan />'));
  assert.ok(page.indexOf('<FilmScan />') < page.indexOf('## References and further reading'));
  const flat = page.replace(/\s+/g, ' ');
  for (const txt of ['Also require a check of the bare surface before the primer.', 'A limit from a different bond does not apply.', 'external thermal protection of the Shuttle boosters', 'more than half of the break was at the metal surface.', 'Up to 50 mg/ft², the break was in the rubber.', 'The paper does not say how that number was chosen.', 'NASA-TM-100361 (1989)', 'N95-31799', '20080023444', '20030064092', 'N95-31807']) assert.ok(flat.includes(txt), txt);
  for (const f of ['insulation', 'bondlines']) assert.ok(read(`content/docs/motor/${f}.mdx`).includes('../hardware/#measure-the-bond-surface-before-the-primer'), f);
  // no file under src says that silicone always destroys a bond: the effect depends on the bond (Stanley, Caldwell)
  const root = new URL('../src/', import.meta.url);
  for (const f of readdirSync(root, { recursive: true }) as string[]) {
    if (!/\.(mdx?|astro|json|ts|mjs)$/.test(f)) continue;
    const txt = readFileSync(new URL(f.replace(/\\/g, '/'), root), 'utf8').replace(/\s+/g, ' ');
    for (const bad of ['destroys adhesive bonds', 'destroys adjacent adhesive bonds', 'destroys bonds', 'ruins bonding']) assert.ok(!txt.includes(bad), `${f}: ${bad}`);
  }
});

test('slotport: the report values, the step ratios and the readouts', () => {
  const P = SLOTP;
  const at = (k: number, u: number) => slotport([0, 1, 2, 3].map((j) => (j < k ? 1 : j === k ? u : 0)));
  assert.deepEqual(P.dp, [131, 126, 167, 385]); // psi, NASA-CR-203932
  assert.deepEqual([0, 1, 2, 3].map(sptMPa), ['0.90', '0.87', '1.15', '2.65']);
  assert.ok(Math.abs(P.psi - 4.4482216152605 / 0.0254 ** 2 / 1e6) < 1e-9);
  assert.deepEqual(P.asrm, [1.054, 1.75, 1.977, 2.076, 2.164, 2.213, 2.286]); // in, Table 3
  assert.deepEqual(sptAsrm.map((v) => v.toFixed(2)), ['1.00', '1.66', '1.88', '1.97', '2.05', '2.10', '2.17']);
  assert.deepEqual([1, 2].map((i) => sptGrow(i).step.toFixed(2)), ['1.55', '1.83']);
  assert.deepEqual([1, 2].map((i) => sptGrow(i).drop.toFixed(2)), ['1.33', '2.31']);
  // after one pass the grain that converges has the larger growth; after two passes, the other one
  assert.ok(sptAsrm[1] > P.srmu[1] && sptAsrm[2] < P.srmu[2]);
  // the last three ASRM changes are below 0.1 in, and the SRMU change grows
  P.asrm.slice(4).forEach((v, i) => assert.ok(v - P.asrm[3 + i] > 0 && v - P.asrm[3 + i] < 0.1));
  assert.ok(P.srmu[2] - P.srmu[1] > P.srmu[1] - P.srmu[0]);
  assert.equal(sptY(1), P.ch.y0);
  assert.equal(sptY(3), P.ch.y1);
  // the corner radii of the report (in, Figures 3 to 6) give the steps and the movements
  const cr = [[21.91, 19.73], [22.066, 19.547], [22.066, 18.156], [23.9781, 16.8267]];
  const st = cr.map(([c, a]) => c - a);
  P.srmu.forEach((v, i) => assert.ok(Math.abs(v - st[i + 1] / st[1]) < 0.001, `step ${i}`));
  cr.forEach(([c, a], i) => {
    assert.ok(Math.abs(P.aftIn[i] - (19.73 - a) / 1.4) < 0.001, `aft corner ${i}`);
    assert.ok(Math.abs(P.cenOut[i] - (c - 21.91) / 1.4) < 0.001, `centre corner ${i}`);
  });
  // the drawn step grows by the same ratios as the text says, from the shape as drawn on
  const h = ([[0, 1], [1, 0.3], [1, 1], [2, 1]] as const).map(([k, u]) => { const l = at(k, u).stepL; return Number(l.y2) - Number(l.y1); });
  [1.156, 1.552, 1.829].forEach((v, i) => assert.ok(Math.abs(h[i + 1] / h[i] - v) < 0.005, `drawn step ${i + 1}: ${h[i + 1] / h[i]}`));
  // the slot is wider after the cure and the first pass, and narrower after the last one
  const gap = P.aft.map((v, i) => P.cx + v - 200 - P.fwd[i]);
  assert.ok(gap[1] > gap[0] && gap[2] > gap[1] && gap[3] < gap[2] && gap[3] > gap[0]);
  const corner = (k: number) => [...String(at(k, 1).aftG.d).matchAll(/Q([\d.]+),([\d.]+)/g)].map((q) => [Number(q[1]), Number(q[2])])[1];
  const edge = (k: number) => [...String(at(k, 1).cen.d).matchAll(/Q([\d.]+),([\d.]+)/g)].map((q) => [Number(q[1]), Number(q[2])])[1];
  assert.ok(corner(2)[0] - edge(2)[0] < corner(1)[0] - edge(1)[0], 'the drawn slot');
  for (const k of [0, 1, 2]) assert.deepEqual([edge(k)[1], corner(k)[1]], [at(k, 1).stepL.y1, at(k, 1).stepL.y2], 'the mark is at the two corners');
  // the bars, and the readouts of steps 1 to 3
  P.dp.forEach((v, i) => assert.ok(Math.abs(Number(at(2, 1)[`bar${i}`].width) - P.bar.k * v) < 0.01));
  assert.equal(at(0, 1).rd.text, 'as drawn: 131 psi (0.90 MPa) down the slot face');
  assert.equal(at(1, 0.3).rd.text, 'flow run on this shape: 126 psi (0.87 MPa)');
  assert.equal(at(1, 1).rd.text, 'next flow run: 167 psi (1.15 MPa), a rise of 41 psi');
  assert.equal(at(2, 0.6).rd.text, 'next flow run: 385 psi (2.65 MPa), a rise of 218 psi');
  assert.equal(at(2, 1).rd.text, 'last pass: the step grew to 1.83 times, the drop to 2.31 times');
  assert.equal(at(3, 0.3).rd.text, 'pass 1: step SRMU 1.55 times, ASRM 1.66 times');
  assert.equal(at(3, 0.4).rd.text, 'pass 2: step SRMU 2.84 times, ASRM 1.88 times');
  assert.equal(at(3, 0.5).rd.text, 'pass 3: step ASRM 1.97 times; the SRMU has no more runs');
  assert.deepEqual(at(3, 0.5).dS, at(3, 1).dS); // no SRMU point after its last run
  for (let k = 0; k < 4; k++)
    for (let i = 1; i <= 200; i++) {
      const s = at(k, i / 200);
      assert.ok([...String(s.stat.text)].length + [...String(s.rd.text)].length <= 105);
    }
  // nothing jumps where a step starts
  const body = ({ stat: _a, rd: _b, ...r }: Record<string, unknown>) => r;
  for (let k = 1; k < 4; k++) assert.deepEqual(body(at(k, 1e-9)), body(at(k - 1, 1)));
});

test('slotport: the fixed text and the chart ticks of the drawing agree with the data', () => {
  const src = readFileSync(new URL('../src/components/SlotSwing.astro', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const flat = src.replace(/\s+/g, ' ');
  const [a, b] = [1, 2].map(sptGrow);
  assert.ok(src.includes(`>step: ${a.step.toFixed(2)} times, then ${b.step.toFixed(2)} times</text>`));
  assert.ok(src.includes(`>SRMU: ${SLOTP.srmu[2].toFixed(2)},</text>`) && src.includes(`>ASRM: ${sptAsrm[6].toFixed(2)},</text>`));
  assert.ok(src.includes('>if they do not become small</text>') && !src.includes('if the changes grow'));
  assert.ok(src.includes(`>pressure drop: ${a.drop.toFixed(2)} times, then ${b.drop.toFixed(2)} times</text>`));
  SLOTP.dp.forEach((v, i) => assert.ok(src.includes(`>${v} psi (${sptMPa(i)} MPa)</text>`), `bar ${i}`));
  for (const v of [1, 1.5, 2, 2.5, 3]) assert.ok(src.includes(`y1="${sptY(v)}" y2="${sptY(v)}"`), `tick ${v}`);
  // the numbers of the description
  assert.ok(flat.includes(`${SLOTP.dp.slice(0, 3).join(', ')} and ${SLOTP.dp[3]} psi.`));
  assert.ok(flat.includes(`the step grows to ${a.step.toFixed(2)} and ${b.step.toFixed(2)} times its last value, and the drop to ${a.drop.toFixed(2)} and ${b.drop.toFixed(2)} times.`));
  assert.ok(flat.includes(`The SRMU line rises to ${SLOTP.srmu[2].toFixed(2)} in two passes`));
  assert.ok(flat.includes(`rises to ${sptAsrm[1].toFixed(2)} in one pass`) && flat.includes(`ends at ${sptAsrm[6].toFixed(2)} after six passes`));
});

test('erosive burning page: the slot section, its links and its scope', () => {
  const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const page = read('content/docs/motor/erosive-burning.mdx');
  assert.equal(page.split('<SlotSwing />').length - 1, 1);
  assert.ok(!page.includes('<Adv')); // only ADVANCED lists this page, so it has no hidden block
  const head = '### A slot in fast gas: the grain can narrow its own port';
  assert.equal(page.split(head).length - 1, 1);
  assert.equal(page.split('](#a-slot-in-fast-gas-the-grain-can-narrow-its-own-port)').length - 1, 2);
  const section = page.split(head)[1].split('\n## ')[0];
  assert.ok(section.includes('<SlotSwing />'));
  for (const w of ['hinge', 'gimbal', 'inches']) for (const [n, s] of [['page', section], ['component', read('components/SlotSwing.astro')]]) assert.ok(!s.toLowerCase().includes(w), `${n}: ${w}`);
  assert.ok(page.split('## References and further reading')[1].includes('NASA-CR-203932'));
});

test('uptake: nitrogen in NBR rings reads as many times the allowable, and a longer hold does not remove it', () => {
  assert.equal(UPTAKE.R, lkR);
  assert.equal((UPTAKE.S * 1e6 * UPTAKE.D * 1e10).toFixed(2), '1.25'); // the permeability that Jung et al. print
  assert.ok(Math.abs(ruArea() * 1e4 - 79.34) < 0.01);
  assert.equal(Math.round(ruFall(LEAK.hold)), 480);
  assert.equal(Math.round(ruFall(LEAK.long)), 1243);
  assert.equal(ruRead(LEAK.hold).toFixed(1), '9.5');
  assert.equal(ruRead(LEAK.long).toFixed(1), '7.4');
  assert.equal(ruUnc(LEAK.hold).toFixed(1), '1.6');
  assert.equal(ruUnc(LEAK.long).toFixed(1), '0.5');
  assert.equal(Math.round(UPTAKE.leak * ruAllow(LEAK.long)), 334);
  assert.equal(Math.round(ruAllow(LEAK.hold)), 51);
  assert.equal(ruDepth(LEAK.soak).toFixed(2), '0.19');
  assert.equal((Math.SQRT2 * ruUnc(LEAK.long)).toFixed(1), '0.7');
  assert.ok(UPTAKE.leak - Math.SQRT2 * ruUnc(LEAK.long) > 1, 'the difference still rejects the second joint');
  // sealing-strategy item 4: 2 cm³, a 200 s hold after a 10 min soak
  assert.ok(Math.abs(ruFall(200, 600, 2e-6) - 1075) < 1);
  assert.equal(Math.round(ruRead(200, 600, 2e-6)), 11);
  // the skin is thin against the ring, so the semi-infinite solution holds
  assert.ok(ruDepth(LEAK.soak + LEAK.long) < 0.1 * HELIUM.gland);
  // ring to ring: 10% is as large as the reading error of the difference, and the result is then not certain
  const dif = UPTAKE.dif * ruRead(LEAK.long), both = Math.SQRT2 * ruUnc(LEAK.long);
  assert.equal(dif.toFixed(1), '0.7');
  assert.ok(UPTAKE.leak - Math.hypot(both, dif) < 1);
  // read as a leak rate, the uptake does not depend on the test volume
  assert.ok(Math.abs(ruRead(600, 600, 2e-6) - ruRead(600)) < 1e-9);
  assert.equal((ruRead(600) * LEAK.allow * 1e5).toFixed(1), '9.5');
  assert.equal(Math.round(ruMove(1e-9)), 67);
  assert.ok(ruMove(1e-9) > ruAllow(600));
  // the uptake rate gets to the allowable after about one day
  const rate = (t: number) => (ruTaken(t + 60) - ruTaken(t)) / ruAllow(60);
  assert.ok(rate(20 * 3600) > 1 && rate(24 * 3600) < 1);
  // FKM: a lower bound, with the helium diffusion coefficient as the upper limit
  assert.equal((ruFkm(600) / ruAllow(600)).toFixed(1), '1.2');
  assert.equal((ruFkm(600, 600, LEAK.V, 0.05e-15) / ruAllow(600)).toFixed(1), '0.2');
  // steps join without a jump
  for (let k = 1; k < 4; k++) {
    const a = uptake([0, 1, 2, 3].map((j) => (j < k ? 1 : 0))), b = uptake([0, 1, 2, 3].map((j) => (j < k ? 1 : j === k ? 1e-6 : 0)));
    for (const q of Object.keys(a)) if (q !== 'stat' && q !== 'rd') assert.deepEqual(a[q], b[q], q);
  }
  assert.equal(uptake([1, 1, 1, 1]).rd.text, 'difference 2.0 ± 0.7× the allowable: reject');
  // the readout gives the full time only with the final fall
  assert.equal(uptake([1, 0.69, 0, 0]).rd.text, 'hold 9 min · fall 473 Pa · no leak path');
  assert.equal(uptake([1, 0.72, 0, 0]).rd.text, 'hold 10 min · fall 480 Pa · no leak path');
  assert.equal(uptake([1, 1, 0.72, 0]).rd.text, 'hold 33 min · fall 1243 Pa · no leak path');
  assert.equal(uptake([1, 1, 1, 0.7]).rd.text, 'second joint, hold 33 min · fall 1578 Pa');
  // the stat and the readout fit on one line at every scrub position
  for (let k = 0; k < 4; k++)
    for (let i = 0; i <= 200; i++) {
      const s = uptake([0, 1, 2, 3].map((j) => (j < k ? 1 : j === k ? i / 200 : 0)));
      assert.ok([...String(s.stat.text)].length + [...String(s.rd.text)].length <= 105);
      for (let q = 0; q < UPTAKE.skin.n; q++) { const o = Number(s[`ruG${q}`]['stop-opacity']); assert.ok(o >= 0 && o <= 1); }
      // one curve has one name at a time
      assert.ok(Number(s.ruNo1.opacity) * Number(s.ruNo.opacity) === 0 && Number(s.ruNo.opacity) * Number(s.ruGood.opacity) === 0);
    }
  // the shade starts at zero, comes up slowly at the face, and goes deeper with time
  const shade = (p: number[], q: number) => Number(uptake(p)[`ruG${q}`]['stop-opacity']);
  assert.equal(shade([0.12, 0, 0, 0], 0), 0);
  assert.ok(shade([0.125, 0, 0, 0], 0) < 0.1);
  assert.ok(shade([1, 1, 1, 0], 2) > shade([1, 0, 0, 0], 2));
});

test('uptake: the pages and the component give the numbers of the model', () => {
  const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const comp = readFileSync(new URL('../src/components/RingUptake.astro', import.meta.url), 'utf8');
  const lt = read('src/content/docs/make/leak-testing.mdx'), ss = read('src/content/docs/seals/sealing-strategy.mdx'), ld = read('src/components/LeakDecay.astro');
  for (const t of ['take approximately 480 Pa out of this volume', 'reads at least 1.2 times the allowable', 'limit is 0.2 times', 'approximately one day under pressure', 'it is only 0.1 times the allowable', 'lowers the pressure by 67 Pa', 'A smaller test volume does not help.', '## Rubber seals absorb the test gas', '*Sensors* 22 (2022) 1141']) assert.ok(lt.includes(t), t);
  for (const t of ['approximately 1.1 kPa of nitrogen', 'approximately 11 times the permitted leak', '#rubber-seals-absorb-the-test-gas']) assert.ok(ss.includes(t), t);
  assert.ok(!ss.includes('a 200 s hold is sufficient'));
  assert.ok(ld.includes('If the seals absorb no gas, the test passes the joint.') && ld.includes('The example leaves out the gas that rubber seals absorb.'));
  assert.ok(lt.indexOf('<RingUptake />') > lt.indexOf('<Adv label="Gas uptake of rubber seals') && lt.indexOf('<RingUptake />') < lt.indexOf('</Adv>'));
  const desc = comp.split('<desc id="ru-desc">')[1].split('</desc>')[0].replace(/\s+/g, ' ');
  for (const t of [`falls ${Math.round(ruFall(600))} pascals in 10 minutes and ${Math.round(ruFall(1980))} pascals in 33 minutes`, `as ${ruRead(600).toFixed(1)} and then ${ruRead(1980).toFixed(1)} times`, `falls ${Math.round(2 * ruAllow(1980))} pascals more`, 'plus or minus 0.7']) assert.ok(desc.includes(t), t);
  for (const t of ['51 Pa in 10 minutes', '9.5 times the allowable with no leak path', '$9.5 \\times 10^{-5}$', 'For FKM rings, as in item 4, there is only an estimated lower limit: 0.2 to 1.2 times the allowable.']) assert.ok(lt.includes(t), t);
  const cap = comp.split('slot="caption">')[1].replace(/\s+/g, ' ');
  assert.ok(cap.includes(`${HELIUM.gland} mm gland of the ${HELIUM.bore} mm bore`) && cap.includes(`leaks ${UPTAKE.leak} times the allowable`));
  // the drawing: the gland and the ring to one scale, and the shade 3 times deeper than to scale, inside the round face
  assert.ok(comp.includes('const px = h / HELIUM.gland;') && comp.includes('const w = HELIUM.ring.cs * px') && comp.includes('(3 * U.skin.mm * px)'));
  assert.ok(3 * UPTAKE.skin.mm < HELIUM.gland / 2);
  // a comparison needs new rings of the same type, never the same rings again
  for (const [n, t] of [['leak-testing', lt], ['sealing-strategy', ss], ['component', comp]]) assert.ok(!/the same (rings|seals) and/.test(t), n);
  // both calculators say that they leave the uptake out
  for (const f of ['LeakCalc', 'SealCalc']) assert.ok(read(`src/components/${f}.astro`).includes('Rubber seals absorb the test gas, and the'), f);
  for (const t of ['<p>', '—']) assert.ok(!comp.includes(t));
});
