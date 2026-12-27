// AN OUTLAW'S CAMP: every number (Phase 3 of the overworld, piece 5; the plan is docs/OVERWORLD_PHASE3.md, section 6;
// the owner, archive N141: "small and gives a fun outlaw payoff right away"). The rules that read these:
// src/sim/outlaw.ts (taking a beaten camp over, the chief's share, giving it up), src/sim/parties.ts (what its band
// takes), src/sim/siege.ts (who stands with you when it is stormed). Every number is a first guess of Fable's.

export const OUTLAW = {
  /** The beaten who yield to you: a camp you keep keeps this share of its size, and never fewer than `least`. */
  yield: 0.5, least: 10,
  /** THE CHIEF'S SHARE: of what your band takes on its road, this share is put by for you at the fire. The rest is the band's own (the camp's chest, as with any camp). */
  share: 0.5,
  /** What your band takes is on your head with whoever's law the cart kept: this share of its worth at the usual prices. */
  blame: 0.5,
  /** At its fire: one of your band for each `per` of the camp's size (`least` to `most`). They stand with you when it is stormed. */
  folk: { per: 8, least: 2, most: 8 },
};
