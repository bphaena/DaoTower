// A HOST AT YOUR GATES: every number (Phase 3 of the overworld, piece 3; the plan is docs/OVERWORLD_PHASE3.md,
// section 5). The rules that read these: src/sim/battle.ts (a host on the road, and the weights that settle it when
// nobody watches) and src/sim/siege.ts (the battle you fight). Every number is a first guess of Fable's.

export const BATTLE = {
  /** A host musters for this many days before it sets out; then its road takes the road's days. */
  muster: 5,
  /** A camp's raiders are quicker: so many days. */
  raidMuster: 2,
  /** A host that found the party inside but nobody came out to fight it within this many days is settled by the weights. */
  wait: 1,
  /**
   * THE HOST ON THE SCREEN: `base` soldiers, `perTimes` more for each time its place outnumbers yours, `most` at
   * most; `onScreen` at once. Every third is an archer. A captain comes with the last of them. A soldier's level is
   * the place's, `tierLevel` more for each tier of the attacker above a village.
   */
  host: { base: 8, perTimes: 6, most: 44, onScreen: 12, pace: 0.7, archerEvery: 3, tierLevel: 1 },
  /** A camp's raid: this share of the camp marches; one bandit on the ground for every `per` of them, `least` to `most`; a chief leads a stronghold's. */
  raid: { share: 0.25, per: 3, least: 3, most: 12 },
  /** They come in by the gate in waves: so many at a time, so many seconds apart. Each wall holds the gate this long before the first are through. */
  wave: { size: 4, every: 9, first: 4, gateSeconds: 15 },
  /**
   * YOUR SIDE. A militia of one for each `per` of the place's people, `least` to `most`: each has `hp` and strikes
   * for `damage`, more for each level of the place; when a militiaman strikes, the one he struck strikes back this
   * often. Archers on the wall, `perWall` for each wall: they do not leave their post, and shoot this far (tiles).
   */
  militia: { per: 20, least: 3, most: 12, hp: 70, hpPerLevel: 25, damage: 9, damagePerLevel: 4, hitBack: 0.6, hurt: 10, hitEvery: 0.9, speed: 150, sight: 420, leash: 520 },
  archers: { perWall: 2, range: 8, every: 1.5, damage: 7, damagePerLevel: 3 },
  /** HOW IT ENDS. They break when their captain falls or this share of them is down. */
  breakAt: 0.5,
  /** They win when they have held the square for this many seconds with no defender in it (the square: so many tiles round its middle). */
  hold: { seconds: 20, tiles: 4 },
  /** After so many minutes they withdraw. */
  minutes: 6,
};
