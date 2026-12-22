// ELEMENTS (the owner's brief of 2026-12-22, step 2; archive N67). All data: every number here is a first guess.
//
// The five classic elements. Each one OVERCOMES one other, round the classic cycle:
//   wood breaks earth, earth dams water, water quenches fire, fire melts metal, metal cuts wood.
// - A hit of an element does more to something of the element it overcomes, and less to something of the element
//   that overcomes it. The two are the same size, so matchups move damage around and add none overall (the brief:
//   "a weakness is paired with a resistance so the average stays about even").
// - Each element also has an EFFECT, which happens only when the elemental damage of the hit is more than the
//   target's resistance to that element (owner, 2026-12-19: "elements have effects that only trigger if the
//   elemental damage exceeds the elemental resistance of the target").
// - Each land is made of one or two of them (the owner's table, confirmed in the brief): LAND_ELEMENTS.
//
// The rules are in src/sim/elements.ts.

export type Element = 'wood' | 'fire' | 'earth' | 'metal' | 'water';
export type EffectId = 'burn' | 'chill' | 'root' | 'sunder' | 'stagger';

export interface ElementDef {
  id: Element;
  name: string;
  color: number;
  beats: Element; // the one it overcomes
  how: string; // ...in a word, for the card: "melts METAL"
  effect: EffectId;
}

export const ELEMENTS: Record<Element, ElementDef> = {
  wood: { id: 'wood', name: 'WOOD', color: 0x6ad84a, beats: 'earth', how: 'breaks', effect: 'root' },
  fire: { id: 'fire', name: 'FIRE', color: 0xff6a2e, beats: 'metal', how: 'melts', effect: 'burn' },
  earth: { id: 'earth', name: 'EARTH', color: 0xd8a85a, beats: 'water', how: 'dams', effect: 'stagger' },
  metal: { id: 'metal', name: 'METAL', color: 0xd0d8e8, beats: 'wood', how: 'cuts', effect: 'sunder' },
  water: { id: 'water', name: 'WATER', color: 0x4ab0ff, beats: 'fire', how: 'quenches', effect: 'chill' },
};
export const ELEMENT_IDS = Object.keys(ELEMENTS) as Element[];
/** The element that overcomes this one. */
export const beatenBy = (el: Element): Element => ELEMENT_IDS.find((o) => ELEMENTS[o].beats === el)!;

/** What each land is made of (the owner's table: "Demon = fire; Silk = wood; Death = earth + metal; Arcane = metal + water; Mire = water + wood"). */
export const LAND_ELEMENTS: Record<string, Element[]> = {
  demons: ['fire'],
  spiders: ['wood'],
  undead: ['earth', 'metal'],
  spire: ['metal', 'water'],
  swamp: ['water', 'wood'],
};

// WHAT EACH ENEMY IS. In a land of one element everything is that element. In a land of two, each kind of enemy is
// ONE of the two (Fable's first guess, so that a matchup is plain to see: this foe is METAL, that one EARTH), and
// the land's ruler is both. A kind not listed here has no element.
const of = (el: Element[], ...ids: string[]): [string, Element[]][] => ids.map((id) => [id, el]);
export const ENEMY_ELEMENTS: Record<string, Element[]> = Object.fromEntries([
  ...of(['fire'], 'imp', 'hellhound', 'cultist', 'witch', 'brute', 'fiendling', 'chieftain', 'crimsonblade', 'hellpriest', 'general', 'demonking'),
  ...of(['wood'], 'spitter', 'cavespider', 'weaver', 'venomsac', 'silkguard', 'spiderling', 'broodwarden', 'silkdancer', 'venomseer', 'broodmother'),
  // the Lands of the Dead: bone and rot are earth; arrowheads, plate and cold blades are metal
  ...of(['earth'], 'bonehound', 'ghoul', 'plaguebearer', 'skeleton', 'gravewarden', 'colossus'),
  ...of(['metal'], 'bonearcher', 'wraith', 'deathknight', 'wraithblade'),
  ...of(['earth', 'metal'], 'lichking'),
  // the Black Spire: made things are metal; spells and potions are water
  ...of(['metal'], 'armor', 'golem', 'homunculus', 'spellblade', 'ironcolossus'),
  ...of(['water'], 'apprentice', 'hexer', 'alchemist', 'headmaster', 'grandalchemist'),
  ...of(['metal', 'water'], 'archmage'),
  // the Sunken Mire: goblins of the bog are water; beasts and clubs are wood
  ...of(['water'], 'slinger', 'shaman', 'sapper', 'boghag'),
  ...of(['wood'], 'warg', 'crusher', 'runt', 'goblinking', 'blademaster'),
  ...of(['water', 'wood'], 'orcwarlord'),
]);

export interface EffectDef {
  id: EffectId;
  name: string; // what floats up when it takes hold
  about: string; // for the card
  time: number; // seconds it lasts
}

export const EFFECTS: Record<EffectId, EffectDef> = {
  burn: { id: 'burn', name: 'BURNING', about: 'sets it alight: it burns for 40% of the hit over 3 seconds', time: 3 },
  chill: { id: 'chill', name: 'CHILLED', about: 'chills it: it moves at half speed for 3 seconds', time: 3 },
  root: { id: 'root', name: 'ROOTED', about: 'roots it: it cannot move for 1.6 seconds', time: 1.6 },
  sunder: { id: 'sunder', name: 'SUNDERED', about: 'sunders it: it takes 25% more damage for 4 seconds', time: 4 },
  stagger: { id: 'stagger', name: 'STAGGERED', about: 'staggers it: it cannot act for 0.7 seconds', time: 0.7 },
};

// The knobs.
export const ELEMENT_TUNING = {
  strong: 0.3, // a hit of the element that overcomes the target's: this much more...
  weak: 0.3, // ...and of the element the target's overcomes: this much less (the same, so nothing is added overall)
  // RESISTANCE: the elemental damage one hit must be MORE than for the effect to take hold, as a share of the
  // target's full health. So a small fast weapon marks weak things, and it takes a heavy blow to mark a strong one.
  resist: 0.08,
  resistBoss: 0.012, // a guardian's health is very large, so its share is small
  resistStrong: 2.5, // against the element it resists (the one its own overcomes): this many times harder to mark
  resistWeak: 0.4, // against the element that overcomes it: this many times easier
  again: 6, // seconds before the same effect can take hold of the same enemy again
  bossTime: 0.4, // on a guardian an effect that stops it moving or acting lasts this share of its time
  burnShare: 0.4, // burn: this share of the hit's fire damage, spread over the burn
  chillSpeed: 0.5, // chill: what is left of its speed
  sunderTaken: 0.25, // sunder: this much more damage taken
};
