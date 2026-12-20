// PROFICIENCY AND AFFINITY (owner, 2026-12-19): "weapons/skills ... where each one you pick up levels as you
// use it and hitting level milestones unlocks new abilities"; "you have your sword proficiency (general skill
// with a sword) and your sword affinity (skill with a particular sword). A low level sword to a master is
// instantly unlocked".
//
//   proficiency  your skill with a KIND of weapon (every Iron Sword, every Spirit Bow...). It stays with you
//                for the life, whatever you are holding. Its milestones unlock that kind's skill.
//   affinity     your bond with ONE weapon. It stays with that weapon.
//
// Both grow from hits that land and from kills made with the weapon. Every number here is a first guess.

export const MASTERY = {
  xpHit: 1, xpKill: 3, // what a landed hit and a kill are worth, to both
  // proficiency: the total needed to BE each level (level 1 is where you start)
  profLevels: [0, 30, 80, 150, 250, 380, 540, 740, 980, 1260],
  profDamage: 0.015, // more damage with that kind, for each level above the first
  // affinity: the same, for one weapon
  affLevels: [0, 50, 130, 260, 450],
  affDamage: 0.02, // more damage with that weapon, for each level above the first
  affPerProf: 3, // a master knows any weapon of the kind at once: every this many proficiency levels counts as one affinity level
  // the milestones of proficiency
  skillAt: 3, // the kind's skill, on its own key
  quickAt: 6, quick: 0.7, // the skill is ready again in this much of the time
  mightAt: 10, might: 1.5, // the skill hits this much harder
  flurryTime: 3, // daggers: how long cuts cost no stamina
};

/**
 * A kind of weapon's skill. Three shapes cover all twelve:
 *   strike  one big melee blow (and perhaps a lunge forward)
 *   volley  a spread of the weapon's own shots, costing no qi
 *   flurry  the daggers: full stamina, and for a few seconds cuts cost none
 */
export interface SkillDef {
  name: string;
  desc: string; // told to the player
  cooldown: number; // seconds
  strike?: { damage: number; range: number; arc?: number; knockback: number; stun: number; lunge: number }; // damage, range and knockback multiply the weapon's own; arc (radians) replaces it; lunge = seconds of a dash forward
  volley?: { count: number; spread: number; damage: number; pierce?: number; full?: boolean }; // spread = the whole fan in radians (6.283 = all around)
  flurry?: true;
}

export const SKILLS: Record<string, SkillDef> = {
  sword: { name: 'Lunging Slash', desc: 'leap forward and cut wide, twice as hard', cooldown: 6, strike: { damage: 2, range: 1.7, knockback: 1.5, stun: 0.3, lunge: 0.12 } },
  saber: { name: 'Mountain-Splitting Spin', desc: 'one cut all the way around you that stuns', cooldown: 9, strike: { damage: 1.6, range: 1.15, arc: 6.283, knockback: 1.6, stun: 0.8, lunge: 0 } },
  spear: { name: 'Dragon Thrust', desc: 'a charging thrust twice as long and twice as hard', cooldown: 7, strike: { damage: 2, range: 2, knockback: 2, stun: 0.5, lunge: 0.16 } },
  daggers: { name: 'Shadow Flurry', desc: 'full stamina, and for 3 seconds cuts cost none', cooldown: 12, flurry: true },
  dart: { name: 'Needle Fan', desc: 'seven darts in a fan, for no qi', cooldown: 6, volley: { count: 7, spread: 0.7, damage: 1 } },
  seal: { name: 'Heavenly Thunder', desc: 'one bolt three times as strong that goes through everything', cooldown: 9, volley: { count: 1, spread: 0, damage: 3, pierce: 99 } },
  needles: { name: 'Needle Ring', desc: 'twenty needles in every direction, for no qi', cooldown: 7, volley: { count: 20, spread: 6.283, damage: 1 } },
  breath: { name: 'Dragon Roar', desc: 'a wide blast of twenty embers, for no qi', cooldown: 8, volley: { count: 20, spread: 1.6, damage: 1 } },
  bow: { name: 'Arrow Rain', desc: 'nine arrows in a tight fan, for no qi', cooldown: 7, volley: { count: 9, spread: 0.5, damage: 1 } },
  lotus: { name: 'Triple Lotus', desc: 'three lotuses at once, for no qi', cooldown: 9, volley: { count: 3, spread: 0.6, damage: 1 } },
  talisman: { name: 'Talisman Ring', desc: 'ten talismans in every direction, for no qi', cooldown: 8, volley: { count: 10, spread: 6.283, damage: 1 } },
  intent: { name: 'Instant Intent', desc: 'a full blade of qi at once, with no gathering', cooldown: 8, volley: { count: 1, spread: 0, damage: 1, full: true } },
};
