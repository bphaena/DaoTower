// THE TOWER-FLOOR POWER SPINE (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, 5.1; the owner, archive N153:
// "You start WEAK (town guards wreck a fresh mortal). Clearing Tower Floor 1 makes you the strongest fighter in your
// starting village, and every Tower floor after that unlocks the next overworld NPC tier.") The rules: src/sim/spine.ts.
//
// A RUNG IS A FLOOR OF THE TOWER. The party stands on as many rungs as this life has cleared floors (`Run.seals`);
// every person of the world stands on one, from his might, his watch or the party he walks with. BETWEEN PEOPLE a
// rung weighs: never against beasts, never inside the Tower. Every number is Fable's first pick (the plan, 5.1).

export const SPINE = {
  /** The Tower's floors: the top rung, and what might is counted out of. */
  top: 22, might: 100,
  /** HE STANDS ABOVE YOU by 1, 2, 3 rungs or more: what your blow on him is worth (`yours`), and his on you (`his`). */
  above: [{ yours: 0.4, his: 1.75 }, { yours: 0.15, his: 3 }, { yours: 0.05, his: 5 }],
  /** HE STANDS BELOW YOU by 1, 2, 3 rungs or more. */
  below: [{ yours: 1.25, his: 0.8 }, { yours: 1.5, his: 0.6 }, { yours: 1.5, his: 0.6 }],
  /** A parry of a blow from above takes only this share off it: it stuns nobody and sends nothing back. */
  parry: 0.5,
  /** THE WATCH of a place stands on this rung, by the place's tier (wild, settlement, village, town, city), and a capital's. */
  watch: [0, 1, 1, 2, 4], watchCapital: 6,
  /** A sword for hire stands here (never above a rung over the place's own watch). */
  grunt: 2,
  /** THE PEOPLE OF THE ROADS, by the kind of party they walk with; the one who leads them stands `lead` above. A kind with no row has no rung: the old sums hold (a host at a gate: the siege is the fight pass's). */
  party: { runaway: 0, band: 2, patrol: 3, caravan: 3, carriage: 3 } as Record<string, number>,
  lead: 1,
};

/**
 * THE ELITE OF A CAVE (the plan, section 7, line 23; the owner, archive N154: "Rung 0 elite mini-bosses (~12-15s
 * solo, ~8s with a friend)"). The caves themselves are piece 4: these are the numbers they will be built from, and
 * `npm run feel:report` prints them. `rung`: by a village or settlement, by a town, by the roads far from either.
 * `fell`: the seconds of a first life's fire, at his rung, that fell him. `friend`: what a friend's fire adds to yours.
 */
export const CAVE_ELITE = { rung: [0, 1, 2], fell: 13.5, friend: 0.7 };

/**
 * MIGHT BY THE SIZE OF THE PLACE (the plan, 5.1: "Might is re-based by post and the size of the place"). By the
 * place's tier (settlement, village, town, city) and a capital's: from and to. `captain` and `head` are those posts'
 * own; `civil` is the most any other post of a place holds (an innkeeper, a smith, a healer: common folk, however
 * long they have lived), so a village's captain is the strongest of his village. A school's branch hall in a place
 * of tier 2 or less is a VILLAGE HALL: its master and first disciple stand at `hall`.
 */
export const PLACE_MIGHT = {
  captain: [[3, 5], [3, 5], [12, 15], [21, 24]] as [number, number][], captainCapital: [28, 36] as [number, number],
  head: [[0, 2], [0, 2], [4, 8], [8, 13]] as [number, number][], headCapital: [12, 20] as [number, number],
  civil: [2, 2, 6, 11], civilCapital: 15,
  hall: { tier: 2, master: [8, 10] as [number, number], disciple: [4, 5] as [number, number] },
};

/**
 * WHO ANSWERS A BLOW, AND THE ALARM (the plan, 5.2; the owner, archive N153: "Real Town Defense"). The rules:
 * src/sim/alarm.ts. `militia`: so many townsfolk with nerve take up what is to hand (`nerve`: a resident's strength,
 * or one of the three sparks). `shout`: seconds from a blow that was seen to the alarm. `lasts`: how long it rings.
 * `door`: the watch comes into a room through its door so many seconds after (from, to). `onSight`: a price of so
 * many gems or more is challenged by the watch of that law wherever it sees the party.
 */
export const ALARM = {
  militia: 4, nerve: 12, shout: 2, lasts: 90, door: [4, 8] as [number, number], onSight: 200, hail: 420,
  /**
   * THE WATCH COMES AT A RUN: `runs` times its walk. One posted across the town is not watched running its streets:
   * `lane` seconds at most after he is called (sooner, if his run to there is shorter) he is on his own way in,
   * `edge` pixels from the spot, and runs the rest (never set down within `unseen` pixels of one of the party: then he runs all of it). Come to the spot and
   * seeing nobody, he makes for whoever of the party is within `edge` of him.
   */
  runs: 1.8, edge: 760, lane: 3, unseen: 640,
};
