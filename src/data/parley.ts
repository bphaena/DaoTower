// WORDS IN A FIGHT (Phase 4 of the overworld, piece 6: docs/OVERWORLD_PHASE4.md). The rules: src/sim/parley.ts.
// Every number here is Fable's pick (docs/DECISIONS.md, "Phase 4, piece 6").

/** A temper, as a person's sliders read (-100 to 100): how bold, how greedy, how honest. */
export interface Temper { bold: number; greed: number; honor: number }

export const PARLEY = {
  reach: 6, // tiles: how near the speaker you must stand to be heard
  shown: 2.6, // seconds the answer stays on the strip before the world moves again
  halt: { hp: 0.5, side: 0.5 }, // a leader calls the halt when first under this share of his health, or when this share of his side is down
  pass: 50, // a thing said works when its sum and the dice reach this
  dice: 15, // ...the dice, either way (from the world's seed)
  level: 6, // the most levels of difference that are counted, either way
  threat: 100, // the most the fear of you is counted for
  /** the temper of a party with no named leader, by its kind (a row of PARTY_KINDS) */
  kinds: {
    band: { bold: 25, greed: 70, honor: -50 },
    patrol: { bold: 35, greed: -10, honor: 45 },
    caravan: { bold: -25, greed: 30, honor: 20 },
    carriage: { bold: -35, greed: 10, honor: 20 },
    runaway: { bold: -45, greed: 60, honor: -40 },
    host: { bold: 60, greed: 0, honor: 30 },
  } as Record<string, Temper>,
  other: { bold: 10, greed: 0, honor: 0 } as Temper,
  /**
   * What each thing said is weighed on: a start, then so much for each point of your Presence, for the share of his
   * side that is down, for the share of his health that is gone, for each level you stand above him, for each point
   * of the fear of you (as far as the word of you has gone), and for each point of his boldness.
   */
  taunt: { base: 38, presence: 6, down: 0, hurt: 0, level: 0, fear: 0, bold: 0.25, stun: 3, lead: 0.8 }, // stun: seconds his people stand and stare; lead: ...and he himself
  mercy: { base: 5, presence: 8, down: 50, hurt: 30, level: 4, fear: 0.2, bold: -0.2, recruit: 78 }, // recruit: at this sum one of them asks to walk with you
  surrender: { base: -15, presence: 8, down: 60, hurt: 35, level: 5, fear: 0.3, bold: -0.3, purse: 0.5 }, // purse: the share of their chest's gems they throw down
  face: { base: 0, presence: 10, down: 0, hurt: 0, level: 5, fear: 0.3, bold: -0.3 }, // (asked for a toll or a price, with no steel drawn yet: you face them down)
  /** how a sum reads on the strip, before you say it */
  odds: [[70, 'it should work'], [45, 'it could go either way'], [-999, 'he will not have it']] as [number, string][],
};

/** What is said, by whom. `{name}`: the speaker. */
export const PARLEY_LINES = {
  open: 'You call out over the steel.',
  halt: { yield: '"Enough! Hold. We are done. Let us walk away."', purse: '"Hold! Take what we carry and let us go."', none: '"Hold. One breath. Then we finish it."' },
  challenge: '"Put up your steel. You go to the cell, or you pay what is on your head, or you fall here."',
  taunt: { ok: 'His people stare. He comes on alone, white with it.', no: 'He laughs. It does not touch him.' },
  mercy: { ok: 'He looks at what is left of his side, and lowers his blade. They go.', no: '"Mercy? From you?" The steel comes up again.' },
  surrender: { ok: 'The blades go down in the dirt. They are done.', no: '"Not to you." They come on.' },
  face: { ok: 'He looks you over, and steps aside without a word.', no: 'He spits. Steel is drawn.' },
  recruit: 'One of them stays behind, and asks to walk with you.',
  strike: 'Words are done.',
};
