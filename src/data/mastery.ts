// PROFICIENCY AND AFFINITY (owner, 2026-12-19): "weapons/skills ... where each one you pick up levels as you
// use it and hitting level milestones unlocks new abilities"; "you have your sword proficiency (general skill
// with a sword) and your sword affinity (skill with a particular sword). A low level sword to a master is
// instantly unlocked".
//
//   proficiency  your skill with a KIND of weapon (every Iron Sword, every Spirit Bow...). It stays with you
//                for the life, whatever you are holding. More damage with each level, and at skillAt the kind's
//                own skill, with any weapon of the kind (owner, 2026-12-22, archive N86: "there will be skill trees
//                where you can unlock sword skills"; taken away the day before, N73, and given back). A weapon's
//                PARTS can carry skills too, as abilities: see PART_SKILLS and ABILITY_NEEDS below.
//   affinity     your bond with ONE weapon. It stays with that weapon.
//
// Both grow from hits that land and from kills made with the weapon. Every number here is a first guess.

// A SKILL YOU HAVE TWICE (owner, 2026-12-22, archive N100: "a weapon having a the skill on its self that you already
// unlocked should give you another charge of that skill and a slight bump to each casts power and strain"). Each
// copy past the first is one more charge (a use before the skill must rest), and makes every use a little stronger
// and a little dearer in strain. A copy is: a part of the weapon in your hands that carries it, or your own practice
// having opened it. The numbers are Fable's first guesses.
export const REPEAT = {
  most: 3, // charges of one skill at most
  power: 0.1, // each copy past the first: this much more power to every use
  strain: 0.1, // ...and this much more strain
};

export const MASTERY = {
  xpHit: 1, xpKill: 3, // what a landed hit and a kill are worth, to both
  // proficiency: the total needed to BE each level (level 1 is where you start)
  profLevels: [0, 30, 80, 150, 250, 380, 540, 740, 980, 1260],
  profDamage: 0.015, // more damage with that kind, for each level above the first
  // affinity: the same, for one weapon
  affLevels: [0, 50, 130, 260, 450],
  affDamage: 0.02, // more damage with that weapon, for each level above the first
  affPerProf: 3, // a master knows any weapon of the kind at once: every this many proficiency levels counts as one affinity level
  // the milestones of proficiency (a skill's own practice shortens its rest: owner, 2026-12-21, archive N70)
  skillAt: 3, // the kind's own skill is yours, with any weapon of the kind (until skill trees are built: Fable's reading of N86)
  mightAt: 10, might: 1.5, // the kind's own skill hits this much harder
  flurryTime: 3, // daggers: how long cuts cost no strain
};

/**
 * A weapon skill, named for the kind of weapon it comes from (its id is that kind's). Three shapes cover all twelve:
 *   strike  one big melee blow (and perhaps a lunge forward)
 *   volley  a spread of the weapon's own shots, costing no qi
 *   flurry  the daggers: for a few seconds cuts cost no strain
 */
export interface SkillDef {
  name: string;
  short?: string; // a name that fits a small reel, where the whole one does not
  desc: string; // told to the player
  cooldown: number; // seconds
  /** how good it is as an ability on a weapon: what bond and proficiency it needs there (ABILITY_NEEDS). Not given: 1 on its own kind of weapon, 2 on another */
  grade?: number;
  strike?: { damage: number; range: number; arc?: number; knockback: number; stun: number; lunge: number }; // damage, range and knockback multiply the weapon's own; arc (radians) replaces it; lunge = seconds of a dash forward
  volley?: { count: number; spread: number; damage: number; pierce?: number; full?: boolean }; // spread = the whole fan in radians (6.283 = all around)
  flurry?: true;
}

export const SKILLS: Record<string, SkillDef> = {
  sword: { name: 'Lunging Slash', desc: 'leap forward and cut wide, twice as hard', cooldown: 6, strike: { damage: 2, range: 1.7, knockback: 1.5, stun: 0.3, lunge: 0.12 } },
  saber: { name: 'Mountain-Splitting Spin', short: 'Mountain Spin', desc: 'one cut all the way around you that stuns', cooldown: 9, strike: { damage: 1.6, range: 1.15, arc: 6.283, knockback: 1.6, stun: 0.8, lunge: 0 } },
  spear: { name: 'Dragon Thrust', desc: 'a charging thrust twice as long and twice as hard', cooldown: 7, strike: { damage: 2, range: 2, knockback: 2, stun: 0.5, lunge: 0.16 } },
  daggers: { name: 'Shadow Flurry', desc: 'for 3 seconds your cuts cost no strain', cooldown: 12, flurry: true },
  dart: { name: 'Needle Fan', desc: 'seven darts in a fan, for no qi', cooldown: 6, volley: { count: 7, spread: 0.7, damage: 1 } },
  seal: { name: 'Heavenly Thunder', short: 'Thunder', desc: 'one bolt three times as strong that goes through everything', cooldown: 9, volley: { count: 1, spread: 0, damage: 3, pierce: 99 } },
  needles: { name: 'Needle Ring', desc: 'twenty needles in every direction, for no qi', cooldown: 7, volley: { count: 20, spread: 6.283, damage: 1 } },
  breath: { name: 'Dragon Roar', desc: 'a wide blast of twenty embers, for no qi', cooldown: 8, volley: { count: 20, spread: 1.6, damage: 1 } },
  bow: { name: 'Arrow Rain', desc: 'nine arrows in a tight fan, for no qi', cooldown: 7, volley: { count: 9, spread: 0.5, damage: 1 } },
  lotus: { name: 'Triple Lotus', desc: 'three lotuses at once, for no qi', cooldown: 9, volley: { count: 3, spread: 0.6, damage: 1 } },
  talisman: { name: 'Talisman Ring', desc: 'ten talismans in every direction, for no qi', cooldown: 8, volley: { count: 10, spread: 6.283, damage: 1 } },
  intent: { name: 'Instant Intent', desc: 'a full blade of qi at once, with no gathering', cooldown: 8, volley: { count: 1, spread: 0, damage: 1, full: true } },
};

// AN ABILITY ON A WEAPON NEEDS YOU TO KNOW THE WEAPON (owner, 2026-12-22, archive N87: "Skill on weapons should
// require certain bond and proficiency levels that scales based on how good the skill (or I guess ability since it's
// on a weapon) is."). By grade, the first row for grade 1: the bond with that weapon and the proficiency with its
// kind. Grade 1 needs nothing (the kind's own skill, on a weapon that carries it: "letting you use a skill before
// you've technically unlocked it", N86). First guesses (Fable); the rules are in src/sim/abilities.ts.
export const ABILITY_NEEDS: { bond: number; prof: number }[] = [
  { bond: 1, prof: 1 },
  { bond: 2, prof: 2 }, // a skill borrowed from another kind of weapon
  { bond: 3, prof: 4 }, // (kept for the special abilities to come)
];

// ABILITIES SIT ON PARTS (the owner's brief of 2026-12-22: "Abilities sit on parts"; archive N73: "we need to really
// make sure the odds are good on rolling complete skills and occasionally weapons with multiple!"; N74: a place of
// its own on each part, beside the trait slots). Every part has ONE place, and it holds a WHOLE ability or nothing:
// the thirds of skills that the first version had are gone (the owner's brief on step 2's refinements, archive N92:
// they "feel weird and random on weapons"). A weapon can carry an ability of another kind, if it fits: any blade
// can strike, any ranged weapon can loose a volley. Every number here is a first guess (Fable).
export const PART_SKILLS = {
  // --- a found weapon: about 6 in 10 carry an ability, about 1 in 10 carry two
  foundTwo: 0.1, // two abilities, on two of its parts
  foundOne: 0.5, // ...or one, on one part
  ownChance: 0.6, // an ability is of the weapon's own kind this often; else of another kind that fits
  // --- the slot machine: a new part comes with an ability this often (three spinning reels: about 6 pulls in 10 bring one)
  reelAbility: 0.25,
  // a volley borrowed from another kind of weapon is worth the same seconds of shooting, never more shots than this
  volleyMost: 24,
};
