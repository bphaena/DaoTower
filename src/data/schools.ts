// SCHOOLS (Phase 4 of the overworld; the owner, archive N135, N141, N148: "One `School` system: Dojos, Sects, Ascetic
// Caves & Knight Orders"). Piece 1 makes them and names their masters and first disciples; ranks, trials and a sect's
// standing toward the kingdoms near it are piece 5. No technique is taught in Phase 4 (the owner, archive N149).
//
// A kind of school is a row: where it stands, how many a world has, how strong its master is (in hundredths of the
// Tower's peak: the owner's "70 to 90%" for a sect's terrifying master), and how its name is made.

export interface SchoolKind {
  name: string;
  /** Where one stands: on each landmark of a sect; in the home village; in each capital; in one wild place; one for each kingdom, in its capital. */
  seat: 'mark' | 'home' | 'capital' | 'wild' | 'kingdom';
  might: [number, number];
  /** Its name: `{place}` is the name of the settlement or the ground it stands on, `{realm}` the first word of its kingdom's name, `{word}` one of `words`. */
  title: string;
  words?: string[];
}
export const SCHOOL_KINDS: Record<string, SchoolKind> = {
  sect: { name: 'sect', seat: 'mark', might: [70, 90], title: '{mark}' }, // (it has the name its landmark was given when the world was made)
  hall: { name: 'branch hall', seat: 'home', might: [30, 50], title: 'the {word} Hall of {place}', words: ['Plain Fist', 'Open Hand', 'Low Stance', 'First Step', 'Quiet Breath'] },
  dojo: { name: 'dojo', seat: 'capital', might: [30, 50], title: 'the {word} Dojo', words: ['Red Pillar', 'Nine Steps', 'Stone Lion', 'Tiger Gate', 'Long River', 'Bright Mirror', 'Iron Bell', 'Falling Leaf'] },
  cave: { name: "ascetic's cave", seat: 'wild', might: [70, 90], title: 'the Cave of {word}', words: ['the Unspoken Vow', 'Ten Thousand Breaths', 'the Sleeping Sage', 'the Last Lamp', 'Bare Stone'] },
  order: { name: 'knight order', seat: 'kingdom', might: [50, 70], title: 'the Order of the {realm} {word}', words: ['Banner', 'Shield', 'Lance', 'Oath', 'Gate'] },
};
export const SCHOOLS = {
  /** The grounds an ascetic's cave is looked for on, the best first; it never shares a place with a settlement, a landmark or a camp. */
  caveGrounds: ['ridge', 'pass', 'forest'],
  /** A first disciple is this strong beside his master (from, to). */
  disciple: [0.5, 0.75] as [number, number],
  /** A school whose seat is gone is closed; a kingdom or a capital without its school raises one after so many years of standing. */
  raiseYears: 3,
};

// ------------------------------------------------------------------ piece 5: standings, ranks, the trial
/** A SCHOOL'S STANDING TOWARD A KINGDOM NEAR IT (the plan: "within four roads"): the chance, in a hundred, that it is allied or hostile when it is first weighed; else neutral. A knight order is allied to its own kingdom and hostile to whoever that kingdom is at war with. */
export const STANDING = {
  roads: 4,
  allied: 30, hostile: 20,
  /** A patron's tie between a master and the ruler he serves, both ways (TIES.patron). */
  tie: 40,
  words: { '1': 'allied to', '0': 'neutral toward', '-1': 'hostile to' } as Record<string, string>,
};
/** THE RANKS OF A SCHOOL, the lowest first, in words; what each opens is told by `opens`. */
export interface RankDef { name: string; opens: string }
export const RANKS: RankDef[] = [
  { name: 'outsider', opens: 'nothing: the court is for its own' },
  { name: 'student', opens: 'the court: a bout for practice with anyone of the school, any day' },
  { name: 'disciple', opens: "the master's ear, and the school's standing with its patron counted as yours" },
];
/**
 * THE TRIAL FOR A RANK (the plan: "the court's drill and a spar to three touches with the school's own fighter"; it is
 * SOFT: it gives a rank, and closes nothing). `you`, `him`: the touches each needs. `with`: whose post you face.
 * `days`: how long you must have held the rank below. `time`: the bout's limit, in seconds. `drill`: the first seconds,
 * in which he only shows the form and does not strike. A bout lost is tried again the next day.
 */
export const TRIAL = {
  ranks: [null, { you: 3, him: 3, with: 'disciple', days: 0 }, { you: 5, him: 3, with: 'master', days: 5 }] as (null | { you: number; him: number; with: string; days: number })[],
  time: 75, drill: 4,
  /**
   * THE TRIAL UNDER THE SPINE (docs/ACT1_RESET_PLAN.md, 5.1): against one who stands a floor of the Tower or more above
   * you, you need this many touches and he this few. Level with him or above, the rank's own count stands, and he
   * turns aside a shot while he is not winding up or striking: touch him with a blade, or shoot into his blow.
   */
  need: { below: { you: 5, him: 2 } },
  /** A practice bout: three touches each, nothing at stake. */
  practice: { you: 3, him: 3 },
  /** What rank does to how the school's own people hear you (trust), a step; and, a disciple's, what the patron's people and those hostile to the school make of you. */
  trust: 12, patron: 12, hostile: -12,
  /** Passing a trial is a mark of Presence. */
  marks: 1,
};
