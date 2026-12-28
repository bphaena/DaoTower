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
