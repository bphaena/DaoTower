// A VOICE (Phase 4 of the overworld, piece 3): the numbers of a conversation, the three pillars, and the words the
// voice has to choose from. WHAT is said is always the rules' own (src/sim/dialogue.ts puts facts into sentences);
// these tables only decide HOW it is said: the narrator's line before an answer, by the person's mood toward you and
// by what his hands are busy with.
//
// The words in braces are filled in for the person: {He} {he} {his} {him} {what} (what he is seen to be: "the
// innkeeper", "a porter").

import type { Tag } from './people';

/** THE THREE PILLARS (the owner, archive N141 fix 3: "do NOT build a bloated RPG stat sheet"). Might is the level, said as a word; these two belong to the life. */
export const PILLARS = {
  /** A new life begins with so much of each, and neither goes past `most`. */
  start: 2, most: 10,
  /** To rise from one step to the next takes so many marks for each step already held (from 2 to 3: 8). */
  marks: 4,
  /** PERCEPTION, on the road: a party's label over its head (what it is: a caravan, a patrol, a band lying in wait) is read from so many tiles off, and so many more for each step. */
  readTiles: 6, readPer: 2,
  /** PERCEPTION, of a person: from this step his page in PEOPLE tells what he wants; from this one, his temper. */
  seesWants: 3, seesTemper: 5,
  /** What earns a mark. Perception (things noticed): a named person met for the first time; what he tells of himself, and of his kin, the first time. Presence: a named person warmed to you; a resident who became somebody to you; a threat that made one afraid. */
  met: 1, learned: 1, warmed: 2, friend: 3, cowed: 1,
};

/** The things that can be asked about, in the order the screen shows them, and how touchy each is (the brief's sum: trust + Presence + warmth + the situation >= this). */
export const TOPICS = {
  place: { label: 'THIS PLACE', you: 'You ask about the place.', touch: -10 },
  roads: { label: 'THE ROADS', you: 'You ask about the roads out of here.', touch: -10 },
  news: { label: 'THE NEWS', you: 'You ask what has been happening.', touch: 5 },
  tower: { label: 'THE TOWER', you: 'You ask about the Tower.', touch: 0 },
  you: { label: 'YOURSELF', you: 'You ask what is said of you.', touch: 10 },
  self: { label: 'THEM', you: 'You ask who {he} is, and what {he} wants of life.', touch: 30 },
  kin: { label: 'THEIR PEOPLE', you: 'You ask about {his} family, and who stands with {him}.', touch: 45 },
} as const;
export type Topic = keyof typeof TOPICS;

/** The things that can be done. */
export const DEEDS = {
  talk: { label: 'SMALL TALK', you: 'You talk of the weather, and of nothing.' },
  flatter: { label: 'FLATTER', you: 'You say something handsome about {him}.' },
  give: { label: 'GIVE', you: 'You hold out a purse.' },
  threaten: { label: 'THREATEN', you: 'You let your hand rest where your weapon is.' },
  service: { label: 'THEIR SERVICE', you: 'You ask for what {he} keeps.' },
  hire: { label: 'HIRE', you: 'You ask whether {he} would work for you.' },
  learn: { label: 'LEARN TECHNIQUE', you: 'You ask to be taught.' },
  spar: { label: 'SPAR', you: 'You ask for a bout.' },
  // (to one of your own hands: src/sim/hire.ts)
  follow: { label: 'FOLLOW ME', you: 'You tell {him} to take up {his} blade and come.' },
  dismiss: { label: 'DISMISS', you: 'You tell {him} that {his} service is over.' },
} as const;
export type Deed = keyof typeof DEEDS;

/** The three answers to "why do you want to know?". */
export const WHYS = {
  truth: { label: 'ANSWER PLAINLY', you: 'You tell {him} plainly why you ask.' },
  aside: { label: 'TURN IT ASIDE', you: 'You shrug, and let it go.' },
  lie: { label: 'LIE', you: 'You give a reason that is not the true one.' },
} as const;
export type Why = keyof typeof WHYS;

export const TALK = {
  /** THE SUM: each step of Presence counts for so much trust. */
  presence: 6,
  /** Warmth: half his affection, and so much for his temper (a gossip talks, the soft-hearted are kind, one who hates small talk is short). */
  gossip: 15, soft: 8, curt: -10,
  /** The situation: a price on your head here; a grudge he holds against you; word of your fame; his fear of you (the frightened answer). */
  price: -15, grudge: -80, fame: 10, fearful: 15,
  /** "Why do you want to know?": a plain answer adds so much to the sum; a lie that holds, so much. */
  truth: 20, lie: 45,
  /** A LIE IS WEIGHED AGAINST HOW SHARP HE IS: the chance he catches it, at a cunning of nothing; so much more for each point of cunning; so much less for each step of your Presence; held between these. */
  caught: 0.35, perCunning: 1 / 250, perPresence: 0.03, caughtLeast: 0.05, caughtMost: 0.9,
  /** A resident who catches a lie: the bond falls by so much. */
  caughtBond: -15,
  /** WARMING SOMEONE (small talk, flattery, a gift): so many times a day a person; past it he has had enough. */
  aDay: 2,
  /** Small talk: affection and trust; to a gossip; to one who hates it. */
  talk: { aff: 2, trust: 1 }, talkGossip: { aff: 4, trust: 1 }, talkHated: { aff: -3, trust: 0 },
  /** Flattery: to the vain; to the sharp (cunning at or over `sharp`: seen through); to anyone else. */
  flatterVain: { aff: 8, trust: 0 }, flatterSharp: { aff: 0, trust: -4 }, flatter: { aff: 3, trust: 0 }, sharp: 40,
  /** A gift: so many gems; affection, and so much more for each point of greed; trust. One of honor at or over `proud` who does not trust you pushes it back. */
  gift: 20, giftAff: 5, giftPerGreed: 1 / 12, giftTrust: 2, proud: 60,
  /** A threat tells when your level is his and so many more (a bold one counts as so many levels stronger), or the fear of you his place has heard is this much. It makes him afraid, and he thinks worse of you; one that does not tell only makes him think worse. */
  threatOver: 2, boldLevels: 3, threatWord: 30, threat: { fear: 25, aff: -20, trust: -10 }, threatFails: { fear: 0, aff: -15, trust: -10 }, threatBond: -20,
  /** A mood, from his mind: warm at this affection, cold at minus this; afraid at this fear; wary at minus this trust. */
  warm: 40, afraid: 40, wary: 15, heard: 20,
  /** A conversation keeps so many exchanges on the screen's memory. */
  keeps: 6,
  /** The news: so many of the newest things a place's people remember. */
  news: 3,
};

export type Mood = 'hostile' | 'afraid' | 'wary' | 'warm' | 'curious' | 'plain';
/** How he is, as the narrator opens: by his mood toward you. */
export const LEADS: Record<Mood, string[]> = {
  hostile: ['Stiff with a hatred {he} does not trouble to hide', 'With a look that would curdle milk', 'Jaw set, eyes hard', 'As if the words cost {him} blood'],
  afraid: ['Not quite meeting your eye', 'With a glance at the door', 'Careful as one who steps round a sleeping dog', 'Swallowing first'],
  wary: ['Wary of a stranger', 'Weighing you before the words', 'Slow to it', 'With one eye on your hands'],
  warm: ['Glad of the company', 'With an easy smile', 'As to an old friend', 'Warmly'],
  curious: ['Looking you over with open interest', 'Curious about the one the talk is of', 'With a tilt of the head', 'Studying your face'],
  plain: ['Unhurried', 'Evenly', 'With a small shrug', 'After a moment'],
};
/** The same, on a day a price is on your head in his place (the plan's own example). */
export const LEADS_PRICE = ['Wary of a stranger with a price on {his} head', 'With a glance at the notice by the gate', 'Lowering {his} voice'];
/** What his hands are busy with, by what he is (a post or a job), and for anyone. */
export const GESTURES: Record<string, string[]> = {
  innkeeper: ['wipes the same cup twice', 'sets down a jug', 'leans on the counter'],
  server: ['balances a tray on one hip', 'wipes {his} hands on {his} apron'],
  smith: ['turns the tongs in {his} hand', 'wipes soot from {his} brow'],
  trader: ['runs a thumb along the ledger', 'counts something on {his} fingers'],
  healer: ['goes on grinding a root', 'rinses {his} hands'],
  priest: ['folds {his} hands in {his} sleeves', 'touches the beads at {his} wrist'],
  scribe: ['sets down the brush', 'blots a line'],
  steward: ['closes the tally book on a finger', 'looks up from the grain count'],
  head: ['straightens {his} sash', 'folds {his} arms'],
  captain: ['rests a hand on {his} sword hilt', 'looks you up and down'],
  guard: ['shifts {his} grip on the spear', 'looks past you down the street'],
  grunt: ['spits to one side', 'thumbs the edge of {his} blade'],
  master: ['lets the silence sit a while', 'looks at you as at a stance to be corrected'],
  disciple: ['bows, a hand over a fist', 'stands very straight'],
  ruler: ['lifts one finger, and the room is quiet', 'does not rise'],
  heir: ['glances at those who watch', 'smooths a sleeve'],
  marshal: ['squares {his} shoulders', 'measures you like a wall to be taken'],
  farmer: ['scratches at the dirt under a nail', 'looks at the sky'],
  porter: ['eases the load off {his} shoulder', 'rubs {his} neck'],
  any: ['thinks it over', 'scratches {his} chin', 'looks you in the face', 'takes {his} time', 'clears {his} throat'],
};

/**
 * THE SHAPES OF THE NARRATOR'S LINE (the owner, archive N150: "almost every stage direction ended with '... before
 * he/she answers'": vary or trim it). {lead} is how he is, {gesture} what his hands do, {what}/{What} what he is seen to
 * be. Most shapes simply stop; one in eight keeps the old ending.
 */
export const SHAPES = [
  '{lead}, {what} {gesture}.',
  '{What} {gesture}.',
  '{lead}, {what} {gesture}.',
  '{What} {gesture}. {lead}, {he} answers.',
  '{lead}, {what} answers.',
  '{What} {gesture}, and then speaks.',
  '{lead}, {what} {gesture} before {he} answers.',
  '{What} {gesture}.',
];

/**
 * A TEMPER, SAID (the owner, archive N150: "They call me hates small talk" broke the grammar). A tag is said as a whole
 * sentence of its own, never glued after "They call me": `i` in the person's own mouth, `of` by the narrator about him.
 * (`TAG_WORDS` of src/data/people.ts stays the short label for the inspector's lists.)
 */
export const TAG_SAID: Record<Tag, { i: string; of: string }> = {
  hates_small_talk: { i: 'I have no patience for small talk.', of: '{He} has no patience for small talk.' },
  loyal_to_family: { i: 'My family comes before anything.', of: '{He} puts {his} family before anything.' },
  holds_grudges: { i: 'I do not forget a wrong.', of: '{He} does not forget a wrong.' },
  vain: { i: 'They call me vain. Let them.', of: 'They call {him} vain.' },
  bloodthirsty: { i: 'They say I like blood too well.', of: 'They say {he} likes blood too well.' },
  bold: { i: 'They call me bold.', of: 'They call {him} bold.' },
  vengeful: { i: 'What I am owed, I collect.', of: 'What {he} is owed, {he} collects.' },
  martial_talent: { i: 'They call me a born fighter.', of: 'They call {him} a born fighter.' },
  pious: { i: 'I keep the rites.', of: '{He} keeps the rites.' },
  gossip: { i: 'They call me a gossip, and they are right.', of: 'They call {him} a gossip.' },
  drunkard: { i: 'I drink more than I should.', of: '{He} drinks more than {he} should.' },
  soft_hearted: { i: 'They call me soft-hearted.', of: 'They call {him} soft-hearted.' },
};

/** A hostile person's answer to anything. */
export const REFUSALS = ['"I have nothing to say to you."', '"Ask someone who does not know what you are."', '"Go."'];
/** One who will not answer, after "why". */
export const DECLINES = ['"That is no reason to tell you."', '"Then it is none of your concern."', '"Ask me when I know you better."'];
/** "Why do you want to know?" */
export const ASKS_WHY = ['"Why do you want to know?"', '"And why would you want to know that?"', '"What is it to you?"'];

/** THE OWNER'S WORDS (archive N149): what a master answers to "Learn Technique" until the combat pass. */
/** Said under a bout offered by one who stands above you (src/sim/schools.ts, `boutNeed`). */
export const ABOVE_BOUT = 'He stands above you on the Tower\'s floors: it is harder for you, and he needs fewer touches.';
export const NO_TECHNIQUES = 'Techniques are not yet added — coming in the combat pass';
/** The same honesty for the two acts whose rules are later pieces of this phase. */
