// Quiz of the phase Join: threads, bolts, seals and pairs of metals. Each answer stands on the page that the question names. What a question is:
// src/lib/quiz/types.ts. The places of the drawings "joint" and "gland" come from src/components/quizart/places.ts.
import type { Quiz } from '../../lib/quiz/types.ts';

export const QUIZ: Quiz = {
  phase: 'feature',
  questions: [
    {
      kind: 'guess', id: 'join-torque-share', page: 'bolts', at: 'worked-example-the-aft-closure', level: 1,
      ask: 'You tighten an M10 bolt with a little oil on it. Which share of your torque stretches the bolt?',
      from: 0, to: 100, unit: '%', answer: 15, within: 7,
      why: 'The rest goes into the friction of the thread and of the head. So a little more or less friction moves the preload a lot. The drawing needs both, the torque and the lubricant.',
    },
    {
      kind: 'spot', id: 'join-where-it-opens', page: 'bolts', at: 'prying-the-flange-opens-and-levers', level: 2,
      ask: 'The bolt is tight. The load P pulls at the wall, and the flanges are thin. Where does this joint open first?',
      art: 'joint', alt: 'Two flanges in section, held by one bolt with a nut. A wall stands on the left end of each flange, and the load P pulls the two walls apart.',
      spots: [
        { x: 16, y: 50, name: 'the contact under the wall', right: true },
        { x: 65, y: 50, name: 'the contact beside the bolt', no: 'Here the clamp is at its strongest. The gap gets here late, if at all.' },
        { x: 82, y: 50, name: 'the outer edge of the flanges', no: 'Here they press on each other all the harder. The flange turns on this edge, and the bolt has to pay for that force too.' },
        { x: 60.2, y: 67.9, name: 'the washer under the nut', no: 'The load squeezes this washer between the flange and the nut. It is pressed harder, not opened.' },
      ],
      why: 'A thin flange bends, so its wall side lifts long before the simple calculation says that the joint opens. A face seal between the wall and the bolts sits in that gap. A stiffer flange is the cure.',
    },
    {
      kind: 'spot', id: 'join-where-it-cracks', page: 'bolts', at: 'fatigue', level: 1,
      ask: 'The load P comes and goes many thousand times. Where does the bolt usually crack?',
      art: 'joint', alt: 'Two flanges in section, held by one bolt with a nut. A wall stands on the left end of each flange, and the load P pulls the two walls apart.',
      spots: [
        { x: 47.5, y: 31.2, name: 'the fillet under the head', no: 'It is a notch as well, but a rounder one. The root of a thread is sharper, and one thread gets a larger share of the load than any other.' },
        { x: 52, y: 41, name: 'the plain shank', no: 'It carries the full force, but it is thicker than the core of the thread and it has no notch.' },
        { x: 47.6, y: 70.5, name: 'the first engaged thread', right: true },
        { x: 56.5, y: 79.5, name: 'the last thread in the nut', no: 'Hardly any load is left here. The threads before it have taken nearly all of it.' },
      ],
      why: 'The first engaged thread is a sharp notch, and it takes more load than any other thread. A high preload protects it, because then only a small part of each load cycle gets to the bolt.',
    },
    {
      kind: 'guess', id: 'join-first-thread', page: 'threads', at: 'thread-stripping', level: 2,
      ask: 'A steel nut turns on a steel bolt, with seven threads or so in contact. How much of the load does the first engaged thread carry?',
      from: 0, to: 100, unit: '%', answer: 38, within: 10,
      why: 'In tests, the first thread carried 38%, the second 25%, the third 18% and the seventh none. So a longer nut does not help against fatigue: the first thread carries just as much.',
    },
    {
      kind: 'many', id: 'join-stripped-aluminium', page: 'threads', at: 'thread-stripping', level: 2,
      ask: 'An overtightened class 10.9 bolt has pulled the thread out of an aluminium bracket. Next time, the bolt should break first. What helps?',
      options: [
        { t: 'A bolt of a higher strength class', no: 'It takes even more load before it breaks. The thread in the aluminium has not changed, so it goes first again.' },
        { t: 'A longer engagement, 1.5 to 2 d', right: true },
        { t: 'A fine thread of the same diameter', no: 'Its threads are shallower, so in a soft material they strip more easily.' },
        { t: 'A wire insert in the tapped hole', right: true },
      ],
      why: 'The aluminium thread is the weak part. Give it more length, or a larger diameter to shear on, as an insert does. A broken bolt is easy to see and to replace, but a stripped thread can hide until the joint fails.',
    },
    {
      kind: 'one', id: 'join-rolled-when', page: 'threads', at: 'rolled-or-cut', level: 2,
      ask: 'Two batches of bolts have the same steel, strength and thread. Batch A was rolled before the heat treatment, batch B after it. Does that matter?',
      options: [
        { t: 'Yes: batch B lasts longer in fatigue', right: true },
        { t: 'Yes: batch A lasts longer, as the heat heals the cold work', no: 'The heat does undo the cold work, and the compression at the root goes with it. That was the useful part.' },
        { t: 'No: the heat treatment alone sets the strength', no: 'For one pull, yes. In fatigue, the stress that is locked into the root counts as well.' },
        { t: 'No: the inspection would show a difference', no: 'The order leaves no trace on the part. If you need it, it has to stand on the drawing.' },
      ],
      why: 'Rolling leaves the root of the thread in compression, and heat takes that away. The gain is large at a moderate mean load. In a bolt that is tightened near its yield, little of it is left.',
    },
    {
      kind: 'match', id: 'join-which-thread', page: 'primer-threaddata', at: 'which-thread-for-which-job', level: 1,
      ask: 'Five jobs, five threads. Which one do you take for what?',
      pairs: [
        ['Clamp two parts together', 'ISO metric, coarse'],
        ['Clamp under a high fatigue load', 'MJ or UNJ'],
        ['Move a load to and fro', 'Trapezoidal or Acme'],
        ['Hold a very large load in one direction', 'Buttress'],
        ['Join a tube to a port', 'Straight thread with an O-ring'],
      ],
      why: 'MJ has a larger root radius on the bolt. A buttress thread has a steep load flank, so it hardly pushes the nut open. At a port, the ring seals, so the torque does not have to.',
    },
    {
      kind: 'one', id: 'join-loose-again', page: 'locking', at: 'the-first-lock-is-preload', level: 2,
      ask: 'After a vibration test, a bracket rattles. Its four screws sit in locking inserts. All of them have turned back a little, and none has fallen out. What do you change first?',
      options: [
        { t: 'The inserts: take some with more running torque', no: 'They did what they can do: no screw fell out. A slipping joint turns a screw back with several times the torque that an insert resists.' },
        { t: 'The heads: put a split washer under each one', no: 'It is flat at a small part of the preload. After that, it is an expensive flat washer.' },
        { t: 'The clamp: enough preload to stop the slip', right: true },
        { t: 'The pitch: a finer thread does not turn back', no: 'Its ramp is less steep, but a joint that slides to and fro turns it back all the same.' },
      ],
      why: 'A screw turns back because the joint slips sideways: during the slip, friction no longer holds it. Enough clamp force stops the slip, and dowels can take the shear. The locking feature is the second line.',
    },
    {
      kind: 'match', id: 'join-what-a-lock-does', page: 'locking', at: 'what-locking-features-actually-do', level: 2,
      ask: 'All of these are sold as locks. What does each one do when the joint starts to slip?',
      pairs: [
        ['Safety wire', 'Lets the part turn a little, then stops it'],
        ['Thread locker, well cured', 'Holds the preload better than the others'],
        ['Insert with prevailing torque', 'Keeps the screw captive, but not its preload'],
        ['Jam nut', 'Works only as long as its own preload lasts'],
        ['Split washer', 'Little or nothing: it is flat already'],
      ],
      why: 'The wire, the thread locker and the insert work without preload. A locking feature is there for the day on which the preload has failed, so a feature that needs preload is a poor second line.',
    },
    {
      kind: 'one', id: 'join-flange-that-lifts', page: 'sealstrat', at: 'seal-types', level: 2,
      ask: 'A closure lifts a little on its bolts at proof pressure, and you cannot make it stiffer. Its bore hardly grows. Which O-ring takes this better?',
      options: [
        { t: 'A face seal, as the bolts press on it', no: 'They do, until the flange lifts. Then the gap opens exactly in the direction in which the ring is squeezed.' },
        { t: 'A face seal with a back-up ring beside it', no: 'A back-up ring closes the clearance against extrusion. It does not give back the squeeze that the lift takes away.' },
        { t: 'Either one, if its groove is a little less deep', no: 'More squeeze helps both a little. But the lift takes squeeze from the face seal only.' },
        { t: 'A bore seal, as the lift only slides it along', right: true },
      ],
      why: 'A bore seal sits on a spigot, so movement along the axis does not change its squeeze. Its weak side is a bore that grows. Each type is the better one where the other one is weak.',
    },
    {
      kind: 'many', id: 'join-two-copies', page: 'sealstrat', at: 'redundancy-that-is-real', level: 1,
      ask: 'Two equal O-rings sit side by side in one joint, “for redundancy”. Which of these can defeat both of them at once?',
      options: [
        { t: 'A very cold morning', right: true },
        { t: 'A joint that opens under pressure', right: true },
        { t: 'A void in the rubber of one ring', no: 'That is one ring. This is the case for which you have the second one.' },
        { t: 'Dirt that got in at assembly', right: true },
        { t: 'A cut from a sharp edge in one ring', no: 'One cut ring is one lost ring. The other one still seals, if somebody has shown that it does.' },
      ],
      why: 'Two equal rings in the same place are two copies of one seal. What takes out one by the cold, the gap or the dirt takes out the other one too. A second seal of another type or in another direction is worth more.',
    },
    {
      kind: 'one', id: 'join-leak-check-passed', page: 'sealstrat', at: 'leak-check-ports', level: 3,
      ask: 'You put pressure into the space between two O-rings, and it holds. What has this leak check not shown?',
      options: [
        { t: 'That the outer ring seals, as only the inner one is tested', no: 'Both are tested, as the pressure pushes on both. The outer ring is even pushed in the direction of its duty.' },
        { t: 'That the inner ring seals when the gas comes from its side', right: true },
        { t: 'That both rings are in place, as one alone would hold it too', no: 'It would not. The space has two sides, so a missing ring shows at once.' },
        { t: 'That the grooves are smooth, as a scratch leaks only when hot', no: 'A scratch across the path of a ring leaks cold as well. It is one of the things that such a check can find.' },
      ],
      why: 'The check pushes the inner ring from its back, onto the wrong wall of its groove. At ignition, it has to cross the groove before it seals. Where you can, test in the direction of the duty.',
    },
    {
      kind: 'spot', id: 'join-where-rubber-is-cut', page: 'oring', at: 'the-four-numbers', level: 1,
      ask: 'The clearance is too wide for this pressure and this rubber. Where does the ring get damaged?',
      art: 'gland', alt: 'An O-ring in the groove of a piston, in section. The pressure comes from the left and has pushed the ring against the right wall of the groove.',
      spots: [
        { x: 24, y: 39.8, name: 'the gap on the pressure side', no: 'The gas comes in here and pushes the ring away from this gap.' },
        { x: 51.3, y: 70, name: 'the floor of the groove', no: 'The ring is pressed flat here, but it has nowhere to go.' },
        { x: 66.3, y: 39.8, name: 'the gap beside the ring, on the low-pressure side', right: true },
        { x: 88.6, y: 34.6, name: 'the chamfer at the open end', no: 'A sharp edge here can cut the ring at assembly. The pressure has no part in that.' },
      ],
      why: 'The pressure pushes the ring into the corner on the low-pressure side. If the gap there is too wide, rubber goes into it, and the edge cuts off small pieces. A harder compound, a closer fit or a back-up ring stops that.',
    },
    {
      kind: 'one', id: 'join-gap-that-opens', page: 'oring', at: 'the-challenger-lesson-the-seal-must-follow-the-joint', level: 3,
      ask: 'Under pressure, a joint opens by 0.25 mm. In the cold, the squeeze of its O-ring then falls below the 10% that you want. What is the best cure?',
      options: [
        { t: 'A stiffer joint, so that the gap does not open so far', right: true },
        { t: 'A softer compound, as it follows the gap more easily', no: 'Near its cold limit, all rubber is slow, and this gap opens in milliseconds. Do not build on its spring.' },
        { t: 'A second ring of the same kind behind the first one', no: 'It sits in the same cold and at the same gap. That is a second copy of the same problem.' },
        { t: 'More pressure on the ring, which pushes it into the gap', no: 'Pressure helps a ring that already seals. If the first gas gets past it, the help comes too late.' },
      ],
      why: 'Change the joint, not the seal: a ring does best at a gap that does not move. After Challenger, the new field joint did get a third ring. But it also got heaters, and a feature that limits how far it rotates.',
    },
    {
      kind: 'one', id: 'join-almost-the-same-ring', page: 'primer-oringdata', at: 'which-size-standard', level: 2,
      ask: 'The store is out of rings with a 5.33 mm section. A 5.7 mm ring of the right inside diameter goes into the same groove without trouble. What is the catch?',
      options: [
        { t: 'None: more squeeze always seals better', no: 'More squeeze is welcome in the cold. But the rubber needs space as well, and this ring has taken it.' },
        { t: 'It has much less room to grow when it is hot', right: true },
        { t: 'It has too little squeeze when it is cold', no: 'It has more than the right ring: 24% in place of 18%. The trouble is at the other end of the range.' },
        { t: 'It is too long, so it folds in the groove', no: 'The two sizes differ in the section. The inside diameter is right, so the length is right too.' },
      ],
      why: 'It fills 81% of the groove, against 71% for the right ring. Rubber hardly changes its volume under load, but it grows about ten times as much as steel when it gets hot. A near section is not the same section.',
    },
    {
      kind: 'order', id: 'join-noble-to-base', page: 'galvanic', at: 'the-anodic-index', level: 1,
      ask: 'In a wet joint, the less noble metal gives itself up. Put these in order.',
      ends: ['most noble', 'dissolves first'],
      items: ['Carbon-fibre composite', 'Titanium', 'Stainless steel, 300 series', 'Low-alloy steel', 'Zinc plate'],
      why: 'Carbon fibre is as noble as gold, and it conducts. So every metal that touches it in the wet is on the losing side. Zinc is at the other end, and that is its job: it goes first and saves the steel.',
    },
    {
      kind: 'guess', id: 'join-swap-the-areas', page: 'galvanic', at: 'worked-example-the-closure-bolts-and-the-composite-skirt', level: 2,
      ask: 'A steel bolt head of 1 cm² sits in 100 cm² of wet aluminium. Now swap the metals: an aluminium rivet head of 1 cm² in 100 cm² of steel. How many times faster is the aluminium eaten away?',
      from: 1, to: 1000000, log: true, unit: '×', answer: 10000, by: 5,
      why: 'About ten thousand times. The large cathode collects a hundred times the current, and the small anode takes it on a hundredth of the area. So a small part should never be the less noble one.',
    },
    {
      kind: 'one', id: 'join-one-pot-of-paint', page: 'galvanic', at: 'coatings-platings-and-carbon-fibre', level: 3,
      ask: 'An aluminium bracket sits on a large carbon-fibre skirt, outdoors. You have time to coat only one of the two. Which one do you coat?',
      options: [
        { t: 'The skirt, as it is the noble one of the two', right: true },
        { t: 'The bracket, as it is the part that corrodes', no: 'Then the first scratch is a tiny bare spot that faces the whole skirt. All of the attack goes into that spot.' },
        { t: 'Either one, as one coating breaks the circuit', no: 'It does, until the first scratch. From then on, it matters on which side the scratch is.' },
        { t: 'Neither, as half a protection is worse than none', no: 'That is true for a coating on the wrong side only. On the other side, it helps even when it is damaged.' },
      ],
      why: 'The area of the noble side sets the current. Coat it, and a scratch leaves only a small cathode against a large anode, which is mild. Best is to coat both and to keep a glass ply between them.',
    },
  ],
};
