// PARTIES ON THE ROADS: every number and every kind (Phase 3 of the overworld, piece 1; the plan is
// docs/OVERWORLD_PHASE3.md, the owner's go is archive N142). The rules that read these are in src/sim/parties.ts.
// Every number is a first guess of Fable's.
//
// A KIND OF PARTY IS A ROW OF `PARTY_KINDS`, AND A KIND OF WORD IS A ROW OF `WORDS` (the owner's check, archive
// N141): Phases 4 and 5 add `enforcers`, `thugs`, `couriers` and rumours of the player as rows here, with no change
// to the rules. A row says how the kind travels, what it does where it stops, who stops it and whom it stops; the
// rules never ask a party for its kind's name.

/** How a kind of party travels: there and back (so many times), there only, or standing on its road for its days. */
export type Travel = 'round' | 'trip' | 'watch';
export interface PartyKindDef {
  /** As it is said: "a caravan"; several: "caravans"; who goes with it: "guards". */
  name: string;
  many: string;
  crew: string;
  /** How it is drawn on a map of the roads: its mark and its colour. */
  mark: 'cart' | 'coach' | 'shield' | 'blade' | 'banner';
  color: number;
  travel: Travel;
  /** Its road's days are multiplied by this (a carriage covers a road in a third of the days on foot). */
  pace: number;
  /** What it does at its stops: the key of a function in src/sim/parties.ts (`DOES`). */
  does: string;
  /** Bandits on a road stop it. */
  prey?: true;
  /** It stops prey on the road it stands on (a band). */
  stops?: true;
  /** No band stops anything on a road it walks that day (a patrol). */
  wards?: true;
  /** The kinds of word it carries from each place it stops at to the next (rows of `WORDS`). */
  word: string[];
  /**
   * WHO STANDS ON THE ROAD WHEN YOU MEET IT (piece 2; rows of ENEMIES): its fighters, one in three an archer, and a
   * leader if it has one. `per`: how many of its people one fighter on the ground stands for; never fewer than
   * `least` or more than `most` on the ground. A kind without this row cannot be met on a road.
   */
  fighters?: { blade: string; archer: string; lead?: string; per: number; least: number; most: number };
  /** What its goods ride in, on the road: a cart or a coach, a body with a lock (src/sim/carts.ts). None: it carries nothing you could take. */
  wagon?: 'cart' | 'coach';
}
export const PARTY_KINDS: Record<string, PartyKindDef> = {
  caravan: { name: 'a caravan', many: 'caravans', crew: 'guards', mark: 'cart', color: 0xffd23e, travel: 'round', pace: 1, does: 'trade', prey: true, word: ['prices', 'fame', 'threat'], fighters: { blade: 'guard', archer: 'guardarcher', per: 1, least: 1, most: 8 }, wagon: 'cart' },
  carriage: { name: 'a carriage', many: 'carriages', crew: 'guards', mark: 'coach', color: 0xf2eee6, travel: 'trip', pace: 1 / 3, does: 'ride', prey: true, word: ['fame', 'threat'], fighters: { blade: 'guard', archer: 'guardarcher', per: 1, least: 1, most: 8 }, wagon: 'coach' },
  patrol: { name: 'a patrol', many: 'patrols', crew: 'soldiers', mark: 'shield', color: 0x6ab8ff, travel: 'round', pace: 1, does: 'none', wards: true, word: ['fame', 'threat'], fighters: { blade: 'soldier', archer: 'soldierarcher', lead: 'captain', per: 1, least: 2, most: 8 } },
  band: { name: 'a band of bandits', many: 'bands of bandits', crew: 'bandits', mark: 'blade', color: 0xff6a5a, travel: 'watch', pace: 1, does: 'none', stops: true, word: [], fighters: { blade: 'bandit', archer: 'banditarcher', lead: 'banditchief', per: 3, least: 3, most: 8 } },
  // (Phase 4, piece 4: a hand of the party's household who robbed it and ran. His loot rides in a cart; he is nobody's but his own, so no law sets a price for stopping him)
  runaway: { name: 'a runaway', many: 'runaways', crew: 'thieves', mark: 'blade', color: 0xc0a0ff, travel: 'trip', pace: 1, does: 'none', word: [], fighters: { blade: 'bandit', archer: 'banditarcher', per: 1, least: 1, most: 1 }, wagon: 'cart' },
  host: { name: 'a host', many: 'hosts', crew: 'soldiers', mark: 'banner', color: 0xff4a3a, travel: 'trip', pace: 1, does: 'assault', word: [] },
};

/** A kind of word that travels: how many days a place remembers it, and whether a place passes on what it has heard (a price is known only to who went there; a rumour is passed on). */
export interface WordDef { name: string; keep: number; passes: boolean }
export const WORDS: Record<string, WordDef> = {
  prices: { name: 'prices', keep: 120, passes: false }, // (two years: after that a trader goes by the usual prices again)
  // WORD OF THE PARTY (Phase 4, piece 1; the owner's pipe B): what its deeds add up to, as the place nearest each deed heard it. A rumour: passed on from place to place, by whoever travels
  fame: { name: 'your fame', keep: 480, passes: true },
  threat: { name: 'the fear of you', keep: 480, passes: true },
};

export const PARTIES = {
  /** A world holds at most this many parties at once (a test; a season's caravans, carriages, patrols and bands are about 80). */
  most: 220,
  /** A place remembers at most this many words. */
  heardMost: 24,
  caravan: {
    /** A caravan leaves in the first so many days of the season (and never so late that it is not home before the season ends). */
    window: 8,
    /** The season's last day and a half are kept free: every caravan is home by then. */
    homeBy: 1.5,
    /** Its guards: so many, one more for each so many gems' worth of cargo (at the usual prices), more from a place with a barracks, and never more than `most`. */
    guards: 2, perWorth: 150, barracks: 2, most: 8,
    /** How far a trader trusts old word: word this many days old counts in full, and it fades to the usual prices by the time it is forgotten (WORDS.prices.keep). */
    fresh: 30,
  },
  carriage: {
    /** Each post sends a carriage to its nearest post every so many days. */
    every: 5, guards: 2,
    /** Its strongbox, in gems. */
    box: [40, 120] as [number, number],
  },
  patrol: {
    /** A patrol: so many soldiers, a captain among them. One for each barracks. */
    guards: 6,
    /** It sets out this many days into the season. */
    leaves: 0.5,
  },
  band: {
    /** Of a camp's bandits, this share lies in wait on the road it watches (3 at least). */
    share: 0.25, least: 3,
    /** A band stops what comes by with a chance of its strength over its strength and the guards' times this. */
    guard: 1.5,
    /** What it takes of a stopped load (a strongbox it takes whole). */
    take: 0.5,
    /** Of what lies in its camp's chest, this share is eaten, sold and spent each season: so a chest holds about a year's takings. */
    spend: 0.25,
  },
  /** Each road remembers who passed for this many days (the owner's standing rule B5: "expire Transit Logs after ~2–3 days"). */
  passedDays: 3,
  /** A world remembers at most this many passings... */
  passedMost: 60,
  /** ...and this many things that happened on its roads (for the inspector's ticker and the boards). */
  notesKept: 24,
};
