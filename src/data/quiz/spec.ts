// The questions of the section Release (src/data/zones.mjs). Each answer stands on the page that the question names. The form: src/lib/quiz/types.ts.
import type { Quiz } from '../../lib/quiz/types.ts';

export const QUIZ: Quiz = { phase: 'spec', questions: [
  {
    id: 'r-bare-callout', kind: 'many', page: 'matspec', at: 'the-three-part-rule', level: 1,
    ask: 'The drawing says “Material: 6082-T6”, and nothing more. What must the supplier guess?',
    options: [
      { t: 'The alloy', no: 'This is the one thing that is clear: 6082.' },
      { t: 'The product form', right: true },
      { t: 'The temper', no: 'The T6 gives it.' },
      { t: 'The finish', right: true },
    ],
    why: 'Bar, plate and extrusion have different properties and tolerances, and each has its own standard. A complete callout has three parts: the alloy with its condition, the form with its standard, and the finish with its specification.',
  },
  {
    id: 'r-bush-in-store', kind: 'one', page: 'matspec', at: 'stress-corrosion-from-a-fit', level: 3,
    ask: 'A steel bush is pressed into a lug of thick 7075-T651 plate. Months later the lug is cracked. It was in a damp store all the time, with no load on it. What went wrong?',
    options: [
      { t: 'The fit was too loose, and the bush worked in its hole', no: 'For this, something must move. In the store, nothing did.' },
      { t: 'The fit pulls on the plate in its weakest direction', right: true },
      { t: 'The steel and the aluminium corroded each other away', no: 'A bad pair eats the aluminium round the bush. A crack also needs a pull, and it was there from the first day.' },
      { t: 'The plate had a crack before the bush was pressed in', no: 'Possible, but not necessary. In salt water, sound samples of this plate crack at the stress of a tight fit.' },
    ],
    why: 'Stress corrosion needs a susceptible metal, damp air and a stress that stays. A press fit gives the stress for ever, here through the thickness of the plate. The T7351 temper resists it much better.',
  },
  {
    id: 'r-copied-note', kind: 'one', page: 'matspec', at: 'peripheral-coarse-grain', level: 2,
    ask: 'The drawing of an extruded part says: machine the outer skin off on all sides. Somebody copies the note to a part of clad 2024 sheet. What does it do there?',
    options: [
      { t: 'It takes off a weak layer, as on the extrusion', no: 'The weak layer of coarse grains comes from extrusion, forging and heat treatment. The skin of clad sheet is there on purpose.' },
      { t: 'It costs machining time, but it does no harm', no: 'On this sheet, the skin is the part that you paid extra for.' },
      { t: 'It makes the sheet stronger for its weight', no: 'Perhaps by a little. But a sheet that corrodes does not stay strong for long.' },
      { t: 'It takes off the protection against corrosion', right: true },
    ],
    why: 'On an extrusion, the skin can be the weakest part. On clad sheet, it protects the rest. A note belongs to a product form, so look at the form before you copy it.',
  },
  {
    id: 'r-who-governs', kind: 'order', page: 'standards', at: 'order-of-precedence', level: 1,
    ask: 'Four documents say four different things about the same weld. In which order do they govern?',
    ends: ['Governs first', 'Governs last'],
    items: ['The contract', 'The programme specification', 'The company standard', 'The international standard'],
    why: 'A standard has no force of its own. It applies because a contract, a specification or a drawing invokes it, and only as far as they say. The contract usually gives the order: read it there.',
  },
  {
    id: 'r-replaced', kind: 'one', page: 'standards', at: 'withdrawn-standards-that-still-turn-up', level: 2,
    ask: 'You must make a spare part to a released drawing from 2005. It names an edition of a standard that has been replaced. Which edition do you work to?',
    options: [
      { t: 'To the one that the drawing names', right: true },
      { t: 'To the one that replaced it', no: 'The new one can have other values, or mean something else by the same symbol. The drawing did not ask for it.' },
      { t: 'To none: the drawing is not valid now', no: 'A replaced standard on an old drawing is not an error. It is only harder to find.' },
      { t: 'To the stricter one of the two', no: 'This sounds safe, but it is a requirement that nobody decided. It can cost much and still not fit.' },
    ],
    why: 'A released drawing keeps the document that it names, until somebody revises it. So you need the old edition to read the old drawing.',
  },
  {
    id: 'r-two-dowels', kind: 'one', page: 'guides', at: 'limits-fits-and-dowels', level: 2,
    ask: 'Two dowel pins locate a cover, and both go into round H7 holes of the cover. Every third cover does not go on. What do you change?',
    options: [
      { t: 'A finer tolerance for the distance of the holes', no: 'It helps until the next batch, and you pay for it each time. It does not solve the problem.' },
      { t: 'Thinner pins, so that the cover goes on easily', no: 'Then it goes on, but the pins do not locate it now, and this was their only task.' },
      { t: 'A slot for the second hole, in line with the first', right: true },
      { t: 'Pins that are pressed into both of the parts', no: 'Press a pin into one part and let it slip in the other. If it is tight in both, the cover does not come off again.' },
    ],
    why: 'The first pin holds the place, and the second only has to stop the rotation. Along the line of the two pins, the slot takes up the error of the distance. A diamond pin does the same.',
  },
  {
    id: 'r-longer-lap', kind: 'guess', page: 'guides', at: 'adhesive-bonding', level: 3,
    ask: 'Two sheets of aluminium, each 2 mm thick, are bonded with an overlap of 25 mm. You make the overlap twice as long. How much can the joint carry then, compared with before? (Elastic, until the adhesive at the ends gets to its strength.)',
    from: 50, to: 250, unit: '%', answer: 100, within: 15,
    why: 'The adhesive carries the load near the two ends of the overlap, and the middle has almost nothing to do. In the example of the page, the second 25 mm add 0.2%. Twice the width gives twice the load: make a lap wider, not longer.',
  },
  {
    id: 'r-anodised-bore', kind: 'one', page: 'guides', at: 'surface-treatments-and-plating', level: 2,
    ask: 'A pin slides in its aluminium bore. The bore then gets a hard anodised layer of 50 µm, and the pin does not go in any more. What should the drawing have said?',
    options: [
      { t: 'That the layer must not grow into the bore', no: 'It always does. About half of the thickness grows outward, whatever the note says.' },
      { t: 'Whether the size applies before or after the treatment', right: true },
      { t: 'That the pin must be anodised in the same bath', no: 'Then the pin is larger as well, and it fits even less.' },
      { t: 'That the bore must be reamed after the treatment', no: 'This takes off the hard layer that you wanted. Leave room for it before the treatment.' },
    ],
    why: 'About 25 µm grow out of each side of the bore, so its diameter gets smaller by about 50 µm. A close sliding fit usually has less than this in reserve. The note also names the masking and the specification.',
  },
  {
    id: 'r-no-tolerance-given', kind: 'spot', page: 'drawing', at: 'general-tolerances', level: 1,
    ask: 'On the full drawing, the thickness of the flange has no tolerance beside it. Which place here says how far it may be off?',
    art: 'frame', alt: 'A drawing of a flange with a spigot: six holes with their size and a frame for the position tolerance, two datums, a boxed bolt circle, a texture symbol and a title block.',
    spots: [
      { x: 8.8, y: 60, name: 'the boxed diameter of the bolt circle', no: 'A dimension in a box is exact. It says where a tolerance zone lies, and has no tolerance itself.' },
      { x: 60.5, y: 33.3, name: 'the ⌀0.2 in the frame', no: 'This is the zone for the axis of a hole, and for nothing else on the part.' },
      { x: 39.8, y: 44.3, name: 'the texture symbol', no: 'It says how rough the spigot may be, not how large the part is.' },
      { x: 77, y: 76.7, name: 'the title block', right: true },
    ],
    why: 'The general tolerances in the title block apply to every dimension without a tolerance of its own. They are for features without a function. On a seal groove or a pilot, they are a requirement that nobody decided.',
  },
  {
    id: 'r-half-a-note', kind: 'match', page: 'drawing', at: 'notes-that-do-not-work', level: 1,
    ask: 'No inspector can say yes or no to these notes. What does each of them need?',
    pairs: [
      ['Break all sharp edges', 'A size'],
      ['Tighten to 60 N·m', 'The lubricant'],
      ['Clean before assembly', 'A level and a method'],
      ['Wall approximately 1.4 mm', 'A tolerance'],
    ],
    extra: ['A signature'],
    why: 'A note is a requirement: it gives a value, a level or a class, and an inspector can check it. “Tighten to 60 N·m” looks complete. But with another lubricant, the same torque gives a very different preload.',
  },
  {
    id: 'r-bent-shaft', kind: 'one', page: 'drawing', at: 'iso-and-asme-read-size-differently', level: 2,
    ask: 'Every diameter of a shaft is inside its limits. But the shaft is so bent that it does not go through a perfect tube of its own length, with the largest permitted size as its bore. The drawing gives only the size. Does the shaft pass?',
    options: [
      { t: 'No, in both systems: a shaft must be straight', no: 'It should be. But by ISO, a size is only a size, and the drawing did not ask for more.' },
      { t: 'Yes, in both systems: every diameter is in size', no: 'By ASME, the size also limits the form. The shaft must fit into the perfect tube.' },
      { t: 'Yes by ASME, no by ISO, which is the stricter one', no: 'It is the other way round: Rule #1, which ties the form to the size, is the one of ASME.' },
      { t: 'Yes by ISO, no by ASME, so the title block decides', right: true },
    ],
    why: 'ISO keeps size and form apart, unless the size has the envelope sign Ⓔ. ASME asks for a perfect form at the largest size. The same drawing can thus give two different parts, and the title block must name the system.',
  },
  {
    id: 'r-old-one-fits', kind: 'one', page: 'release', at: 'revision-or-new-part-number', level: 3,
    ask: 'An O-ring groove gets deeper, because the old closure leaks in the cold. Old and new closures bolt to the case equally well. How do you release the change?',
    options: [
      { t: 'As a revision, because all the interfaces are the same', no: 'This is only the fit. The old closure fits and does not seal, so its function is not the same.' },
      { t: 'As a new part number, because the old one still goes in', right: true },
      { t: 'As a revision, with a note to use the old ones in summer', no: 'The note is on the drawing, and the closures are in a bin. There, both have the same number.' },
      { t: 'As a new part number, because every change must have one', no: 'Not every change. A clearer note or a wider tolerance can be a revision.' },
    ],
    why: 'A change of function without a change of fit is the dangerous one: nothing at assembly stops the wrong part. Ask in both directions: can the old part replace the new one?',
  },
  {
    id: 'r-only-a-revision', kind: 'many', page: 'release', at: 'revision-or-new-part-number', level: 2,
    ask: 'Which of these changes can keep the part number, as a revision?',
    options: [
      { t: 'A note gets clearer, and the part stays the same', right: true },
      { t: 'The part is now of another steel, just as strong', no: 'Usually not. Strength is only one property, and as long as you are not sure, the answer is no.' },
      { t: 'A tolerance gets wider, and all parts still fit and work', right: true },
      { t: 'The part has a new boss for a sensor', no: 'The new part can replace the old one, but not the other way round. It must work in both directions.' },
    ],
    why: 'A part number is a promise that every part with this number fits and works wherever it is called up. A change that keeps the promise is a revision. One that breaks it needs a new number.',
  },
  {
    id: 'r-who-signs', kind: 'match', page: 'release', at: 'the-sign-off-route', level: 1,
    ask: 'Each signature on a drawing stands for one check. Which one?',
    pairs: [
      ['Checked', 'Every feature is defined once'],
      ['Stress', 'Every margin has a released analysis'],
      ['Manufacturing', 'The process and the tools can make it'],
      ['Quality', 'Every requirement can be measured'],
    ],
    extra: ['The price is inside the budget'],
    why: 'If two people check the same thing, some other thing has no check. And each of them must sign the release copy, not the live CAD model, because the shop gets the copy.',
  },
  {
    id: 'r-in-25-years', kind: 'one', page: 'export', at: 'archive-formats', level: 1,
    ask: 'In 25 years, somebody will need the 3D model of this closure. Which file do you release as the record?',
    options: [
      { t: 'The native CAD file, because nothing is lost in it', no: 'Nothing is lost while the software still exists. Keep it as a help for the next change.' },
      { t: 'A PDF that shows the model from all of its sides', no: 'You can look at it, but no machine can measure or inspect a part with it.' },
      { t: 'A STEP AP242 file that has the tolerances in it', right: true },
      { t: 'All of the files together, and the newest one counts', no: 'Then the record is what somebody saved last. One master must be named, and frozen.' },
    ],
    why: 'STEP AP242 is neutral, and it carries the geometry with its tolerances and notes. For the drawing it is PDF/A. A record that only one program can open is not a record.',
  },
  {
    id: 'r-is-it-export', kind: 'many', page: 'export', at: 'export-control', level: 2,
    ask: 'A drawing is on the export control list. Which of these can be an export of it?',
    options: [
      { t: 'A shared screen in a call with a partner abroad', right: true },
      { t: 'A drive in your luggage on a business trip', right: true },
      { t: 'The checksum of the file, sent to an auditor', no: 'Nobody can make a closure from a checksum. It shows only if the file has changed.' },
      { t: 'A cloud folder that a supplier abroad can open', right: true },
    ],
    why: 'It counts that the technology gets out, not how. The sender is responsible, not the recipient. So ask your export compliance team before you share, and not after.',
  },
] };
