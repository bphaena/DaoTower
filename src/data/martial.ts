// A PERSON IS A PEER, NOT FODDER (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, 5.1). One of the world's people
// who fights is built from WHAT A FIRST LIFE IS WORTH ON HIS RUNG (`heroAt`, src/sim/ceiling.ts: its damage a second
// and its health), times his row here. The rule: src/sim/martial.ts.
//
// - `type`: the row of ENEMIES he fights by (how he moves and strikes). '' : his own look's row (a townsman fights as
//   a townsman does). His picture is always his own look's.
// - `fell`: the seconds of that first life's fire it takes to fell him, AT HIS RUNG (every shot landing).
// - `blows`: how many of his main blows fell that first life.
// A rung apart, the spine's pressure does the rest (src/data/spine.ts): a village's spearman is 8 seconds of a peer's
// fire, and about 25 of a fresh mortal's.
export interface MartialRow { type: string; fell: number; blows: number }
export const MARTIAL: Record<string, MartialRow> = {
  folk: { type: '', fell: 3, blows: 8 }, // a townsman with nerve, a farmhand, anyone who is no fighter: militia
  spear: { type: 'watch_spear', fell: 8, blows: 4.6 }, // the watch: his spear levelled as he comes (your blows are worth six in ten till he strikes); kept at arm's length, he runs you down
  bow: { type: 'watch_bow', fell: 6, blows: 5 }, // the watch, one in three: keeps his distance, and shoots where you are walking to
  sword: { type: 'swordsman', fell: 14, blows: 3.3 }, // a captain, a marshal, a first disciple, anyone named who fights: a cut, and one told heavy blow
  master: { type: 'swordmaster', fell: 22, blows: 3 }, // a school's master: the cut, the heavy blow and the sweep
};
/** One in so many of a place's watch carries a bow. */
export const WATCH_BOW = 3;
/** The posts whose holders fight with a master's kit; every other named fighter has the sword's. */
export const MASTER_POSTS: readonly string[] = ['master'];
