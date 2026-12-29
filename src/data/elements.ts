// ELEMENTS (the owner's brief of 2026-12-22, step 2; archive N67, N81, N82). All data: every number here is a first guess.
//
// AN ELEMENT IS A STAT (owner, 2026-12-22: "An element is just another stats, weapons and enemies roll elemental
// stats based on the underlying elements").
// - A WEAPON has a number for each of its elements, beside its damage ("wood 20 fire 35"). The numbers are rolled.
//   A thing of two elements rolls two numbers, each at about half the potency of a thing of one.
// - An ENEMY has a RESISTANCE to each of the five, rolled from the elements it is made of.
// - What of the weapon's number is MORE than the enemy's resistance gets through, and is added ON TOP of the hit
//   (the owner's "A"). Nothing gets through a resistance that is higher.
// - Each element also has an EFFECT, which takes hold only when some of it got through (owner, 2026-12-19:
//   "elements have effects that only trigger if the elemental damage exceeds the elemental resistance of the target").
//
// The five classic elements each OVERCOME one other, round the classic cycle:
//   wood breaks earth, earth dams water, water quenches fire, fire melts metal, metal cuts wood.
// A thing resists the element its own overcomes, and has little resistance to the element that overcomes its own.
// Each land is made of one or two of them (the owner's table, confirmed in the brief): LAND_ELEMENTS.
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

// WHAT EACH ENEMY IS MADE OF. In a land of one element everything is that element. In a land of two, every enemy
// is made of both, and each KIND LEANS toward one of them: the one written FIRST here. (Without a lean every enemy
// of such a land would be the same even mix, and what breaks its earth would be cut by its metal: nothing would be
// good against it.) A land's ruler is an even mix (EnemyDef.ruler). A kind not listed here has no element.
const of = (el: Element[], ...ids: string[]): [string, Element[]][] => ids.map((id) => [id, el]);
export const ENEMY_ELEMENTS: Record<string, Element[]> = Object.fromEntries([
  ...of(['fire'], 'imp', 'hellhound', 'cultist', 'witch', 'brute', 'fiendling', 'chieftain', 'crimsonblade', 'hellpriest', 'general', 'demonking'),
  ...of(['wood'], 'spitter', 'cavespider', 'weaver', 'venomsac', 'silkguard', 'spiderling', 'broodwarden', 'silkdancer', 'venomseer', 'broodmother'),
  // the Lands of the Dead: bone and rot lean to earth; arrowheads, plate and cold blades to metal
  ...of(['earth', 'metal'], 'bonehound', 'ghoul', 'plaguebearer', 'skeleton', 'gravewarden', 'colossus', 'lichking'),
  ...of(['metal', 'earth'], 'bonearcher', 'wraith', 'deathknight', 'wraithblade'),
  // the Black Spire: made things lean to metal; spells and potions to water
  ...of(['metal', 'water'], 'armor', 'golem', 'homunculus', 'spellblade', 'ironcolossus', 'archmage'),
  ...of(['water', 'metal'], 'apprentice', 'hexer', 'alchemist', 'headmaster', 'grandalchemist'),
  // the Sunken Mire: goblins of the bog lean to water; beasts and clubs to wood
  ...of(['water', 'wood'], 'slinger', 'shaman', 'sapper', 'boghag', 'orcwarlord'),
  ...of(['wood', 'water'], 'warg', 'crusher', 'runt', 'goblinking', 'blademaster'),
  // the wilds of the overworld: a beast is of its ground, and bandits of the steel they carry
  ...of(['earth'], 'jackal', 'boar', 'stalker', 'cliffspitter'),
  ...of(['wood'], 'wolf', 'thicketspider'),
  ...of(['water'], 'frosthound', 'fenlurker'),
  ...of(['water', 'wood'], 'mirecrawler'),
  ...of(['metal'], 'bandit', 'banditarcher', 'banditbrute', 'banditchief'),
  // the people of the roads (Phase 3, piece 2): steel, as the bandits who rob them
  ...of(['metal'], 'guard', 'guardarcher', 'soldier', 'soldierarcher', 'captain', 'watch_spear', 'watch_bow', 'swordsman', 'swordmaster'),
]);

export interface EffectDef {
  id: EffectId;
  name: string; // what floats up when it takes hold
  about: string; // for the card
  time: number; // seconds it lasts
}

export const EFFECTS: Record<EffectId, EffectDef> = {
  burn: { id: 'burn', name: 'BURNING', about: 'sets it alight: it burns for 3 seconds, harder the more fire got through', time: 3 },
  chill: { id: 'chill', name: 'CHILLED', about: 'chills it: it moves at half speed for 3 seconds', time: 3 },
  root: { id: 'root', name: 'ROOTED', about: 'roots it: it cannot move for 1.6 seconds', time: 1.6 },
  sunder: { id: 'sunder', name: 'SUNDERED', about: 'sunders it: it takes 25% more damage for 4 seconds', time: 4 },
  stagger: { id: 'stagger', name: 'STAGGERED', about: 'staggers it: it cannot act for 0.7 seconds', time: 0.7 },
};

// The knobs.
export const ELEMENT_TUNING = {
  // ---- a weapon's numbers. Each PART holds a roll for each of its elements; the weapon's number for an element is
  // weaponBase x the average over its parts of (the part's roll x the part's rarity)
  weaponBase: 20, // a Grey weapon of one element with average rolls: FIRE 20. Gold: 35. Dark Matter: 62
  rollMin: 0.7, rollMax: 1.3, // how good a part's roll is
  twoShare: 0.5, // a part of two elements: each is rolled at about this share ("half the potency of a single element sword")
  twoSplit: 0.25, // ...give or take this much, taken from one and given to the other (so the two numbers differ)
  perPoint: 0.01, // each point that gets past the resistance adds this share of the hit, as elemental damage on top
  // ---- an enemy's resistances. Against an element that has nothing to do with its own: resBase at level 1
  resBase: 8,
  resPerLevel: 0.1, // ...and this much more for each level above 1
  resStrong: 2.2, // against the element its own overcomes: this many times as much
  resWeak: 0.3, // against the element that overcomes its own
  resOwn: 1.5, // against its own element
  resBoss: 1.4, // a guardian resists everything this much more
  resChampion: 1.2, // ...and a champion this much
  resRoll: 0.15, // one enemy's resistances are this much above or below its kind's, as a whole
  // in a land of two: how much of an enemy is the element its kind leans to (the rest is the other). Strong on purpose: in every
  // such land the second element resists what the first is weak to, so at two thirds the weakness would be all but gone
  lean: [0.75, 0.95],
  rulerLean: [0.4, 0.6], // ...and of a land's ruler
  // ---- the effects
  again: 6, // seconds before the same effect can take hold of the same enemy again
  bossTime: 0.4, // on a guardian an effect that stops it moving or acting lasts this share of its time
  burnPerPoint: 0.02, // burn: for each point of fire that got through, this share of the hit, spread over the burn
  chillSpeed: 0.5, // chill: what is left of its speed
  sunderTaken: 0.25, // sunder: this much more damage taken
  // ---- what you wear (src/sim/worn.ts). A robe and boots are six parts; each part made of an element counts a sixth
  worn: 0.3, // a whole outfit of one element: this much less from a hit of the element its own overcomes, and this much more from the one that overcomes it
  wornPlaces: 6,
  wornLeast: 0.4, // what you wear never takes a hit below this share of itself
  wornSaid: 0.05, // a hit moved by less than this is not marked as resisted or weak on the screen
  // ---- arts
  artFire: 30, // Fire Blast: its FIRE number, times its robe's rarity like a weapon's part
};
