// THE PEOPLE OF A WORLD (Phase 4 of the overworld, piece 1; docs/OVERWORLD_PHASE4.md, sections 5 and 6). Every count,
// row and number of the cast. The rules that read them are src/sim/people.ts (making a cast, and a season of
// everyone's lives), src/sim/kin.ts (families and ties) and src/sim/acts.ts (the six changes to the world).
//
// THE OWNER'S THREE TIERS (archive N141, N143): a few CONTINENT MOVERS and the LOCAL NOTABLES of each place are named
// people (a name, a post, wants, sliders, tags, kin, ties); RESIDENTS AND GRUNTS are packed (a seed, a job, a wage,
// loyalty, strength, a trait or two); everyone else is a number (`Settlement.people`). A resident becomes a named
// person only by the owner's three triggers, inside the six changes.
//
// EVERY KIND IS A ROW (the builder's rule, docs/V3_PLAN.md 9.15): a post, a want, a tag, a tie. Nothing here is keyed
// to "48 places" or "two kingdoms": the counts are by a place's tier and by what stands in the world.

/** What a person wants most (one or two of the six: the owner, archive N141; `legacy` is the plan's sixth). */
export const WANTS = ['status', 'wealth', 'safety', 'power', 'loyalty', 'legacy'] as const;
export type Want = (typeof WANTS)[number];
export const WANT_WORDS: Record<Want, string> = { status: 'to be looked up to', wealth: 'to be rich', safety: 'to be safe', power: 'to command', loyalty: 'to keep faith', legacy: 'to leave a name behind' };

/** The four sliders, each from -100 to 100 (the owner, archive N141): how far a person leans to the second word of each pair. */
export const SLIDERS = ['honor', 'greed', 'boldness', 'cunning'] as const;
export type Slider = (typeof SLIDERS)[number];
/** How a slider reads, from its low end to its high end (five words: under -60, under -20, between, over 20, over 60). */
export const SLIDER_WORDS: Record<Slider, [string, string, string, string, string]> = {
  honor: ['faithless', 'slippery', 'fair enough', 'honest', 'bound by his word'],
  greed: ['open-handed', 'easy with money', 'careful with money', 'grasping', 'greedy to the bone'],
  boldness: ['timid', 'cautious', 'steady', 'bold', 'reckless'],
  cunning: ['guileless', 'plain', 'shrewd enough', 'sharp', 'a schemer'],
};

/**
 * The tags (two a person, of twelve). The first five are the owner's (archive R6); `bold`, `vengeful` and
 * `martial_talent` are the owner's three "sparks" (N143): only a resident with one of them can be the one standout
 * survivor of a razed place.
 */
export const TAGS = ['hates_small_talk', 'loyal_to_family', 'holds_grudges', 'vain', 'bloodthirsty', 'bold', 'vengeful', 'martial_talent', 'pious', 'gossip', 'drunkard', 'soft_hearted'] as const;
export type Tag = (typeof TAGS)[number];
export const TAG_WORDS: Record<Tag, string> = {
  hates_small_talk: 'hates small talk', loyal_to_family: 'loyal to family', holds_grudges: 'holds grudges', vain: 'vain', bloodthirsty: 'bloodthirsty', bold: 'bold',
  vengeful: 'vengeful', martial_talent: 'a born fighter', pious: 'pious', gossip: 'a gossip', drunkard: 'a drunkard', soft_hearted: 'soft-hearted',
};
export const SPARKS: readonly Tag[] = ['bold', 'vengeful', 'martial_talent'];

/**
 * WANTS THAT FIT (Reset Pass 1, piece 1A; the owner, archive N153: "Wants to be rich" with greed -62. The rules:
 * src/sim/fit.ts). WANT_LEANS: the slider a want leans on, and which way: it is drawn more often by one who leans
 * so. CONTRA: what cannot meet in one person. `wants`: a want with a slider under or over a line, or with a tag
 * (rich with the open-handed; safe with the reckless, or with the bold; to command with the timid; to keep faith
 * with the faithless). `tags`: two tags. `tagSliders`: a tag with a slider under a line (bold, yet cautious).
 */
export const WANT_LEANS: Partial<Record<Want, { s: Slider; sign: 1 | -1 }>> = { wealth: { s: 'greed', sign: 1 }, power: { s: 'boldness', sign: 1 }, safety: { s: 'boldness', sign: -1 }, loyalty: { s: 'honor', sign: 1 } };
export const CONTRA: {
  wants: { want: Want; s?: Slider; under?: number; over?: number; tag?: Tag }[];
  tags: [Tag, Tag][];
  tagSliders: { tag: Tag; s: Slider; under: number }[];
} = {
  wants: [
    { want: 'wealth', s: 'greed', under: -20 },
    { want: 'safety', s: 'boldness', over: 60 },
    { want: 'safety', tag: 'bold' },
    { want: 'power', s: 'boldness', under: -60 },
    { want: 'loyalty', s: 'honor', under: -60 },
  ],
  tags: [['bloodthirsty', 'soft_hearted']],
  tagSliders: [{ tag: 'bold', s: 'boldness', under: -20 }],
};

/** Kin (the owner, archive N141, fix 4): what the other is to this person. Both ends always agree (src/sim/kin.ts). */
export const KIN_ROLES = ['spouse', 'parent', 'child', 'concubine'] as const;
export type KinRole = (typeof KIN_ROLES)[number];
/** The ties that are not kin. `back`: what the other end holds, if the tie is held from both ends. */
export const TIES = {
  master: { name: 'master', back: 'disciple' }, // the one who teaches him
  disciple: { name: 'disciple', back: 'master' },
  patron: { name: 'patron', back: 'client' }, // the one he serves or owes
  client: { name: 'follower', back: 'patron' },
  rival: { name: 'rival', back: 'rival' },
  friend: { name: 'friend', back: 'friend' },
  grudge: { name: 'grudge', back: null }, // held from one end only: the other may never know
} as const;
export type TieKind = keyof typeof TIES;

/**
 * A POST: what a named person is in the world. `seat`: what it belongs to (a settlement, a kingdom, a school, a
 * bandit stronghold, or nothing: he lives in a settlement and answers to nobody). `mover`: a continent mover.
 * `might`: his strength, in hundredths of the Tower's peak, from and to. `age`: how old one newly named is, from and
 * to. `gems`: his purse, from and to. `wants`: what such a person most often wants (drawn from these two times in
 * three). `lean`: where his sliders lean (added to the dice, then held to -100..100).
 */
export interface PostDef {
  name: string; seat: 'place' | 'kingdom' | 'school' | 'lair' | 'none'; mover?: true;
  might: [number, number]; age: [number, number]; gems: [number, number]; wants: Want[];
  lean?: Partial<Record<Slider, number>>;
  /** A resident's job that a holder of this post is most often raised from (a row of JOBS), when a resident takes it. */
  from?: string;
}
export const POSTS: Record<string, PostDef> = {
  // a kingdom's three
  ruler: { name: 'ruler', seat: 'kingdom', mover: true, might: [25, 55], age: [30, 58], gems: [4000, 9000], wants: ['power', 'legacy'], lean: { boldness: 15 } },
  heir: { name: 'heir', seat: 'kingdom', mover: true, might: [15, 40], age: [16, 30], gems: [800, 2500], wants: ['status', 'power'] },
  marshal: { name: 'marshal', seat: 'kingdom', mover: true, might: [35, 60], age: [30, 55], gems: [900, 2500], wants: ['loyalty', 'status'], lean: { boldness: 30, honor: 10 } },
  // a school's two (the master's might is his school's: SCHOOL_KINDS in src/data/schools.ts)
  master: { name: 'master', seat: 'school', mover: true, might: [30, 90], age: [45, 80], gems: [600, 3000], wants: ['legacy', 'status'], lean: { honor: 10 } },
  disciple: { name: 'first disciple', seat: 'school', mover: true, might: [20, 60], age: [18, 34], gems: [50, 400], wants: ['status', 'loyalty'], lean: { boldness: 20 } },
  // the rich and the gifted
  magnate: { name: 'merchant prince', seat: 'none', mover: true, might: [4, 14], age: [32, 60], gems: [6000, 16000], wants: ['wealth', 'status'], lean: { greed: 35, cunning: 25 } },
  prodigy: { name: 'prodigy', seat: 'none', mover: true, might: [35, 65], age: [16, 24], gems: [60, 500], wants: ['status', 'power'], lean: { boldness: 35 } },
  chief: { name: 'bandit chief', seat: 'lair', mover: true, might: [30, 55], age: [26, 50], gems: [500, 3000], wants: ['wealth', 'power'], lean: { honor: -50, boldness: 30, greed: 30 } },
  // a place's own, in the order a place of each size has them (PEOPLE.notables)
  head: { name: 'elder', seat: 'place', might: [5, 20], age: [38, 66], gems: [300, 1500], wants: ['safety', 'status'], lean: { honor: 10 } },
  innkeeper: { name: 'innkeeper', seat: 'place', might: [3, 12], age: [26, 58], gems: [200, 900], wants: ['wealth', 'safety'], lean: { cunning: 10 }, from: 'server' },
  captain: { name: 'captain of the watch', seat: 'place', might: [18, 38], age: [26, 50], gems: [100, 500], wants: ['loyalty', 'safety'], lean: { boldness: 25, honor: 15 }, from: 'guard' },
  smith: { name: 'smith', seat: 'place', might: [10, 24], age: [26, 60], gems: [200, 900], wants: ['wealth', 'legacy'], from: 'hand' },
  trader: { name: 'trader', seat: 'place', might: [3, 12], age: [24, 58], gems: [600, 2500], wants: ['wealth', 'status'], lean: { greed: 25, cunning: 15 }, from: 'porter' },
  healer: { name: 'healer', seat: 'place', might: [3, 14], age: [28, 66], gems: [150, 700], wants: ['loyalty', 'safety'], lean: { greed: -25, honor: 15 } },
  priest: { name: 'keeper of the shrine', seat: 'place', might: [5, 22], age: [34, 70], gems: [80, 400], wants: ['legacy', 'loyalty'], lean: { greed: -20 } },
  scribe: { name: 'scribe', seat: 'place', might: [2, 10], age: [24, 60], gems: [150, 700], wants: ['status', 'safety'], lean: { cunning: 30 } },
  steward: { name: 'steward of the granary', seat: 'place', might: [3, 12], age: [30, 62], gems: [300, 1200], wants: ['wealth', 'loyalty'], lean: { cunning: 15 } },
};
/** What the head of a place is called, by its tier (1 to 4) and whether it is a capital. */
export const HEAD_NAMES = ['elder', 'elder', 'elder', 'magistrate', 'lord'];
export const HEAD_CAPITAL = 'lord warden';

export const PEOPLE = {
  /** The posts of a place, in the order they are filled, and how many of them a place of each tier has (index: its tier; a capital has `capital`). The owner's later dial: 5 to 10 and 10 to 20. */
  placePosts: ['head', 'innkeeper', 'captain', 'smith', 'trader', 'healer', 'priest', 'scribe', 'steward'],
  notables: [0, 3, 3, 5, 7], capital: 9,
  /** Residents and grunts of a place, by its tier, and of a capital (Reset Pass 1, piece 1B: they rose with the watch, from 4, 4, 8, 12 and 16). */
  residents: [0, 6, 7, 11, 16], residentsCapital: 22,
  /** THE WATCH, COUNTED (the plan, 5.1): so many of a place's residents are its guards, by its tier, and of a capital; BESIDES its captain. Never more, never fewer once the season has turned. */
  watch: [0, 2, 3, 5, 8], watchCapital: 12,
  /** Movers that belong to no kingdom, school or stronghold: so many merchant princes and rival prodigies a world. */
  magnates: 3, prodigies: 2,
  /** THE OWNER'S CAP (archive N149): kin and ties together, a person. Kin first; the weakest tie gives way to a new one. */
  ties: 20,
  /** A tie's strength runs from 1 to this. */
  tieMost: 100,
  /** A year of a life: grown, may wed from and to, old from, and nobody lives past `most`. */
  grown: 16, wed: [18, 46] as [number, number], old: 60, most: 104,
  /** Past `old`, the chance each season that a person dies of age: so much for each year past it. A strong cultivator's `old` comes later: a year for every so many hundredths of might. */
  agePerYear: 0.006, mightYears: 3,
  /** Each season an unwed person of an age to wed looks once: the chance, and how many of the people of his own place he weighs at most. */
  wedChance: 0.05, wedLooks: 6,
  /** A ruler, an heir or a merchant prince may look in one more place of his own kingdom. */
  wedAfar: 0.5,
  /** A ruler or a merchant prince who is wed and wants status may take a concubine: the chance a season, and never more than so many. */
  concubineChance: 0.01, concubines: 1,
  /** Each season a person may make one friend or one rival among the people of his place: the chance. */
  tieChance: 0.04,
  /** A tie that is not kept up fades by so much a year, and is gone at nothing (a master's and a patron's never fade). */
  tieFade: 4,
  /** WHAT BEFALLS A PLACE BEFALLS ITS PEOPLE: the chance that each named person of it dies, by what the chronicle says happened there. */
  fall: { sacked: 0.25, took: 0.12, struck: 0.04, abandoned: 0.3, overrun: 0.45, famine: 0.05, tide: 0.5 } as Record<string, number>,
  /** ...and so much more for the captain of its watch, who stood on the wall. */
  fallCaptain: 0.25,
  /** When a place changes hands, the chance that its head is turned out for a man of the new masters. */
  ousted: 0.7,
  /** An empty post is taken by the late holder's grown child so often; else by someone of the place without a post; else by a resident so often; else by someone new. */
  heirChance: 0.45, risenChance: 0.4,
  /** The seasons a place's door stays shut when the one who kept it was killed by the party (never at home, never the home's four services: the plan's answer 4). */
  shutSeasons: 1,
  /** A named person with no post, no kin among the living named, no grudge and no dealings with the party fades back among the residents after so many years. */
  fadeYears: 2,
  /** THE DEAD (the owner, archive N143): a dead person is kept whole until nobody living holds a grudge over him, or so many years; then he is a gravestone. */
  mournYears: 5,
  /** So many gravestones a world keeps, the newest. Its rulers and masters are the last to be forgotten: so many of the stones may be theirs (about 500 years of them). */
  stones: 400, crowned: 240,
  /** The annals: the newest facts of people's lives that are kept (rule B5). */
  annals: 220,
  /** THE LINEAGE PASS: a kingdom's dead rulers are named back so many reigns, each of so many years (from, to). */
  reigns: 3, reignYears: [14, 34] as [number, number],
  /** THE OWNER'S THREE TRIGGERS (archive N143): a resident is named when hired as a lieutenant or steward or raised to a post; when the party's bond with him is this warm, or he becomes kin; or when the party ruined his life. Of a razed place, at most this many, and only one with a spark. */
  bond: 60, standouts: 1,
  /** A new person's feelings toward the party begin here; each runs from -100 to 100. */
  mind: { trust: 0, fear: 0, aff: 0 },
  /** What the death of kin by the party's hand does to a mind: affection and trust fall by so much, and the grudge is this strong. */
  grief: { aff: -70, trust: -50, grudge: 90, grudgeKinOfKin: 50 },
  /** WORD OF YOU (the owner's pipe B): what each deed adds to the party's fame or threat, as a place hears it. */
  word: { camp: 6, lair: 20, land: 12, price: 1 / 50, kill: 8, ruin: 30 },
  /** Word of the party this many days old counts in full; it has faded to nothing when the place forgets it (WORDS in src/data/parties.ts). */
  wordFresh: 60,
  /** A resident: his wage is his job's, more or less by so much; loyalty and strength are diced in these bounds. */
  wageSpread: 0.25, loyalty: [30, 90] as [number, number], strength: [4, 22] as [number, number],
  /** Each season one resident in so many moves on, and another comes. */
  churn: 40,
  /** THE LINES (docs/OVERWORLD_PHASE4.md, section 7): named people in a world, over a thousand years; the cast's share of the save; and how long a cast may take to make and a season to live. */
  lines: { named: [120, 260] as [number, number], bytes: 150_000, makeMs: 60, seasonMs: 5, emptySeasons: 1 },
};

// ------------------------------------------------------------------ names
/** A person's name: a family's name and a given name of one or two parts. Made up for this world; none is a real person's. */
export const PERSON_NAMES = {
  clans: ['Lin', 'Shen', 'Bai', 'Mo', 'Yun', 'Gu', 'Xue', 'Feng', 'Tang', 'Lu', 'Qin', 'Su', 'Han', 'Wei', 'Zhao', 'Ye', 'Luo', 'Jiang', 'Hua', 'Song', 'Duan', 'Meng', 'Yan', 'Ning', 'Rong', 'Shi', 'Cao', 'Fu', 'Hong', 'Jin', 'Kong', 'Lei', 'Mu', 'Pei', 'Qiu', 'Ren', 'Sang', 'Tao', 'Wen', 'Xiao', 'Yue', 'Zhuo', 'Ouyang', 'Murong', 'Shangguan', 'Dugu'],
  // (a given name is one of `one`, or a first part and a second: the lists by whether the bearer is a man or a woman)
  first: [
    ['Tian', 'Zhen', 'Hao', 'Jun', 'Wu', 'Long', 'Shan', 'Qing', 'Bo', 'Kang', 'Rui', 'Cheng', 'Yi', 'Heng', 'Zhi', 'De', 'Guo', 'Ming', 'Yu', 'Chang'],
    ['Xiu', 'Mei', 'Lan', 'Yue', 'Qing', 'Rou', 'Hui', 'Zhi', 'Su', 'Ling', 'Yan', 'Xia', 'Shu', 'Ning', 'Wan', 'Jing', 'Fei', 'Xue', 'Chun', 'Ai'],
  ],
  second: [
    ['feng', 'hu', 'lei', 'shan', 'yang', 'hai', 'jian', 'ren', 'song', 'tao', 'wei', 'gang', 'hong', 'kun', 'lin', 'peng', 'quan', 'sheng', 'xiong', 'zhou'],
    ['er', 'hua', 'ying', 'lan', 'yu', 'zhu', 'xin', 'yun', 'lian', 'mei', 'yao', 'ping', 'rong', 'xian', 'juan', 'qiu', 'he', 'yi', 'na', 'wen'],
  ],
  /** How often a given name has two parts. */
  two: 0.7,
};
