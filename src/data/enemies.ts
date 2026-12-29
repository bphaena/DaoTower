// Enemy types. THEMES ARE DATA: an enemy is a name, a look (src/assets/manifest.ts), a few colours and
// one of ten BEHAVIOURS. The behaviours themselves are coded once in src/sim/enemies.ts, so a new
// theme's enemies are new entries in this file and nothing else.

export type Behavior =
  | 'lobber' // slow, keeps its distance and throws single shots (three at a time on later floors)
  | 'lunger' // staggers in, winds up, lunges hard, is dazed afterwards. Parry the lunge
  | 'fanner' // strafes at range and throws fans of shots; every third attack is a sweeping stream
  | 'bomber' // quick; lobs something that lands where you stand and leaves a slowing pool
  | 'ringer' // a tough elite that throws rings of shots in every direction
  | 'swarmer' // fast pack that circles in and hits. Comes with a warlord
  | 'warlord' // guardian: cone sprays, bouncing shots, a walking barrage, rallies the warband; at half health its guards return and it spins and sprays
  | 'duelist' // guardian: never walks, it darts. Fans, a parryable slash, crossing lines of blade strikes, a spiral of shots
  | 'sorcerer' // guardian: debuffs, homing shots, lingering clouds, a closing cage, teleports; second form with sweeping beams
  | 'swordsman' // one of the world's people who has learned the sword (a captain of the watch, a hall's master): a cut that can be parried, and a told heavy blow that cannot
  | 'tyrant'; // guardian: shockwave stomp, bouncing fan, an unparryable charge, falling fire, a great leap, a counter stance

export interface EnemyDef {
  id: string;
  name: string;
  behavior: Behavior;
  hp: number;
  speed: number;
  radius: number;
  scale: number; // sprite size multiplier
  gems: number; // average gem drop at level 1 (0 = never drops gems)
  xp: number; // cultivation xp at level 1
  boss?: boolean; // leads a guardian room: cannot be shoved around, has the big health bar
  ruler?: boolean; // the last boss of a segment
  spawnWeight: number; // 0 = never placed in ordinary packs
  minLevel?: number; // only appears in packs from this floor level up
  shot: string; // picture its shots use (proj_<shot>)
  color: number; // its accent colour: warning circles, pools, beams, shockwaves
  lines?: Record<string, string>; // what it shouts (see the behaviours for which lines each one uses)
  hint?: string; // shown when its guardian room seals
  thing?: boolean; // not a creature: a cart of the roads (src/sim/carts.ts). It is in no pack and on no page of the wiki
  kit?: Kit; // the land whose own moves it fights with, on top of its behaviour (LAND_KITS below; the moves are coded in src/sim/enemies.ts)
  ai: Record<string, number>; // the numbers that drive its behaviour
}

// What each enemy level above 1 adds. A world is about 22 floors tall, and the level is the floor number.
export const LEVEL_SCALING = { hpPerLevel: 0.26, damagePerLevel: 0.085, gemsPerLevel: 0.2 };

// A champion leads one pack on most floors: a mini boss. Much tougher, hits harder, always leaves gear.
export const CHAMPION = { hp: 4, damage: 1.3, scale: 1.35, xp: 6, gems: 6, luck: 2.5, levels: 1 };

// ------------------------------------------------------------------ the ten behaviours' default numbers

type Base = Pick<EnemyDef, 'hp' | 'speed' | 'radius' | 'scale' | 'gems' | 'xp' | 'spawnWeight' | 'ai'> & Partial<EnemyDef>;

const BASE: Record<Behavior, Base> = {
  lobber: {
    hp: 34, speed: 62, radius: 13, scale: 1, gems: 10, xp: 6, spawnWeight: 4,
    ai: { range: 290, windup: 0.5, cooldown: 1.8, shotSpeed: 250, shotDamage: 10, tripleFromLevel: 3, tripleArc: 0.5 },
  },
  lunger: {
    hp: 48, speed: 104, radius: 13, scale: 1, gems: 12, xp: 7, spawnWeight: 4,
    ai: { lungeRange: 185, windup: 0.42, lungeSpeed: 420, lungeTime: 0.42, dazedTime: 0.9, lungeDamage: 16, wobble: 0.9 },
  },
  fanner: {
    hp: 40, speed: 92, radius: 12, scale: 1, gems: 14, xp: 8, spawnWeight: 3,
    ai: { range: 330, windup: 0.45, cooldown: 2.2, fanCount: 5, fanArc: 0.7, shotSpeed: 250, shotDamage: 8, streamCount: 9, streamGap: 0.09, streamSweep: 0.7, streamSpeed: 300 },
  },
  bomber: {
    hp: 38, speed: 118, radius: 12, scale: 1, gems: 14, xp: 8, spawnWeight: 3, minLevel: 2,
    ai: { range: 300, windup: 0.4, cooldown: 2.6, lobDelay: 0.85, splashRadius: 62, splashDamage: 12, poolTime: 4, poolTick: 4 },
  },
  ringer: {
    hp: 150, speed: 66, radius: 15, scale: 1.2, gems: 70, xp: 24, spawnWeight: 1, minLevel: 3,
    ai: { range: 380, windup: 0.6, cooldown: 2.8, ringCount: 14, ringSpeed: 190, ringDamage: 9, ringWaves: 2, ringGap: 0.35 },
  },
  swarmer: {
    hp: 40, speed: 136, radius: 12, scale: 1, gems: 12, xp: 6, spawnWeight: 0,
    ai: { punchRange: 36, windup: 0.28, cooldown: 0.9, punchDamage: 9, rallySpeed: 1.4, avengeSpeed: 1.25 },
  },
  warlord: {
    hp: 700, speed: 76, radius: 17, scale: 1.4, gems: 140, xp: 90, boss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 2.2, phase2Cooldown: 1.5,
      sprayRange: 480, sprayWindup: 0.6, sprayCount: 9, sprayArc: 1.0, spraySpeed: 290, sprayDamage: 10,
      boltWindup: 0.5, boltCount: 3, boltArc: 0.5, boltSpeed: 340, boltDamage: 13, boltBounces: 3,
      rallyCooldown: 8, rallyTime: 4,
      guardsAt: 0.5, // its guards come back when it falls to this share of its health
      barrageWindup: 0.6, barrageCount: 6, barrageStep: 92, barrageRadius: 56, barrageDelay: 0.5, barrageGap: 0.13, barrageDamage: 15, barrageSplay: 0.5,
      spinWindup: 0.8, spinTime: 3.2, spinGap: 0.085, spinTurn: 0.26, spinArms: 2, spinSpeed: 230, spinDamage: 9,
    },
  },
  duelist: {
    hp: 950, speed: 250, radius: 15, scale: 1.3, gems: 180, xp: 110, boss: true, spawnWeight: 0,
    ai: {
      dartSpeed: 780, dartMin: 200, dartMax: 340, dartPause: 0.28, phase2Pause: 0.16, phase2At: 0.4,
      fanCount: 7, fanArc: 0.9, shotSpeed: 330, shotDamage: 10,
      slashRange: 150, slashWindup: 0.3, slashSpeed: 900, slashTime: 0.28, slashDamage: 16,
      crossEvery: 5, crossWindup: 0.45, crossReach: 4, crossStep: 62, crossRadius: 34, crossDelay: 0.6, crossDamage: 14,
      spiralEvery: 4, spiralWindup: 0.6, spiralTime: 2.6, spiralGap: 0.07, spiralTurn: 0.4, spiralSpeed: 240, spiralDamage: 9,
    },
  },
  sorcerer: {
    hp: 1050, speed: 60, radius: 18, scale: 1.5, gems: 180, xp: 120, boss: true, spawnWeight: 0,
    ai: {
      castCooldown: 1.7, phase2Cooldown: 1.3, blinkEvery: 6, blinkTime: 0.5,
      orbWindup: 0.5, orbBursts: 3, orbGap: 0.4, orbCount: 5, orbArc: 1.1, orbSpeed: 180, orbHoming: 1.3, orbDamage: 9, orbLife: 3.6,
      cloudWindup: 0.5, cloudCount: 3, cloudDelay: 0.9, cloudRadius: 74, cloudTime: 5.5, cloudTick: 5, cloudDamage: 6,
      curseWindup: 0.45, curseSpeed: 460, curseDamage: 8,
      cageWindup: 0.5, cageCount: 10, cageRadius: 185, cageCloud: 50, cageDelay: 0.7, cageTime: 3.2, cageTick: 6, cageBlast: 118, cageFuse: 1.9, cageDamage: 22,
      morphTime: 1.6, giantScale: 1.7, giantSpeed: 44,
      beamWindup: 1.0, beamTime: 2.8, beamSpread: 0.85, beamTurn: 0.55, beamDamage: 20, beamWidth: 26, beamLength: 1000,
      sweepTime: 4.4, sweepTurn: 1.45, ringCount: 12, ringSpeed: 170, ringEvery: 1.1,
    },
  },
  swordsman: {
    hp: 120, speed: 150, radius: 14, scale: 1.1, gems: 0, xp: 0, spawnWeight: 0,
    ai: {
      // THE CUT: he closes, winds up and cuts through you. It can be parried. `rest`: seconds before his next move.
      slashRange: 175, slashWindup: 0.4, slashSpeed: 620, slashTime: 0.26, slashDamage: 16, rest: 0.75,
      // THE HEAVY BLOW (every so many moves): he raises his blade, told in the one sign for "move" (crimson and gold),
      // then comes straight on. IT CANNOT BE PARRIED: dash aside. He is open for `heavyRest` seconds after.
      heavyEvery: 3, heavyWindup: 0.85, heavySpeed: 560, heavyTime: 0.42, heavyDamage: 26, heavyRest: 1.2,
      // THE SWEEP (a master's second told move; 0: never): a ring of blade-light with ONE gap, which cannot be parried.
      sweepEvery: 0, sweepWindup: 0.75, sweepCount: 18, sweepGap: 4, sweepSpeed: 215, sweepDamage: 12,
    },
  },
  tyrant: {
    hp: 1400, speed: 84, radius: 26, scale: 2.1, gems: 220, xp: 140, boss: true, spawnWeight: 0,
    ai: {
      attackCooldown: 2.0, phase2Cooldown: 1.2,
      stompWindup: 0.7, stompSpeed: 330, stompRadius: 520, stompDamage: 16, stomp2Delay: 0.45,
      fanWindup: 0.5, fanCount: 9, fanArc: 1.3, fanSpeed: 310, fanDamage: 10, fanBounces: 1,
      chargeWindup: 0.6, chargeSpeed: 520, chargeTime: 0.75, chargeDamage: 22, wallDaze: 1.3,
      leapWindup: 0.55, leapAir: 0.75, leapRadius: 128, leapDamage: 20, leapRing: 12, leapRingSpeed: 215,
      rainWindup: 0.5, rainCount: 7, rainDelay: 0.95, rainRadius: 66, rainDamage: 16, rainSpread: 190,
      counterTime: 1.2, counterCooldown: 4.5, counterSightRange: 620, randomCounterEvery: 9, counterWindupThreshold: 0.25,
      reflectDamage: 14, reflectChargedDamage: 32, reflectSpeed: 640,
    },
  },
};

/** THE ONE SIGN FOR "MOVE" (docs/ACT1_RESET_PLAN.md, 5.4): a crimson core in a gold rim, on every shot that cannot be parried and over whoever is about to throw one. */
export const NO_PARRY = { core: 0xff2a3c, rim: 0xffd24a, words: "!! CAN'T PARRY — MOVE !!" };
/** THE PEOPLE'S OWN KITS (Reset Pass 1, piece 1B): which of a behaviour's numbers is its MAIN BLOW. src/sim/martial.ts sets a body's blow by it ("so many blows of his to fell you"). */
export const MAIN_BLOW: Partial<Record<Behavior, string>> = { lunger: 'lungeDamage', lobber: 'shotDamage', swordsman: 'slashDamage' };

type Over = Partial<Omit<EnemyDef, 'ai' | 'id' | 'name' | 'behavior'>> & { ai?: Record<string, number> };
function enemy(id: string, name: string, behavior: Behavior, shot: string, color: number, over: Over = {}): EnemyDef {
  const b = BASE[behavior];
  return { ...b, ...over, id, name, behavior, shot, color, ai: { ...b.ai, ...(over.ai ?? {}) } } as EnemyDef;
}

const list: EnemyDef[] = [
  // ================================================================== DEMONS (super red)
  enemy('imp', 'Imp', 'lobber', 'fireball', 0xff5a2e),
  enemy('hellhound', 'Hellhound', 'lunger', '', 0xff3b3b),
  enemy('cultist', 'Flame Cultist', 'fanner', 'ember', 0xff8a2e),
  enemy('witch', 'Brimstone Witch', 'bomber', '', 0xff6a1e),
  enemy('brute', 'Infernal Brute', 'ringer', 'fireball', 0xff3b3b),
  enemy('fiendling', 'Fiendling', 'swarmer', '', 0xff3b3b),
  enemy('chieftain', 'The Horned Chieftain', 'warlord', 'ember', 0xff5a2e, {
    lines: { phase2: 'BURN THEM ALL!', rally: 'TEAR THEM APART!', death: 'THE WARBAND IS BROKEN!' },
    hint: 'The way is sealed. Kill the chieftain and his warband!',
  }),
  enemy('crimsonblade', 'The Crimson Blade', 'duelist', 'bloodblade', 0xff2e4a, {
    lines: { phase2: 'NO MORE GAMES.' },
    hint: 'She never walks, she darts. Parry her slash and she is wide open.',
  }),
  enemy('hellpriest', 'The Hellfire Priest', 'sorcerer', 'hexfire', 0xff6a1e, {
    hp: 950,
    lines: { morph1: 'THE FLAME TAKES ME...', morph2: '...AND I BECOME THE FLAME.' },
    hint: 'Pillars block his spells... and his fire beams.',
  }),
  enemy('general', 'The Demon General', 'warlord', 'ember', 0xff3b3b, {
    hp: 780, scale: 1.55,
    lines: { phase2: 'FOR THE KING!', rally: 'HOLD THE PALACE!', death: 'THE PALACE GUARD HAS FALLEN!' },
    hint: 'The palace guard stands with him. Thin them out first.',
  }),
  enemy('demonking', 'THE DEMON KING', 'tyrant', 'fireball', 0xff2e2e, {
    ruler: true, gems: 600, xp: 320,
    lines: { phase2: 'YOU DARE?!', crash: 'CRASH!' },
    hint: 'His charge cannot be parried. Make him hit a wall!',
  }),

  // ================================================================== UNDEAD (dark with glowing green)
  enemy('bonearcher', 'Bone Archer', 'lobber', 'bone', 0x6aff8a),
  enemy('bonehound', 'Bone Hound', 'lunger', '', 0x6aff8a),
  enemy('ghoul', 'Ghoul', 'lunger', '', 0x6aff8a, { hp: 56, speed: 96, ai: { lungeDamage: 18 } }),
  enemy('wraith', 'Wraith', 'fanner', 'soulfire', 0x4aff9a),
  enemy('plaguebearer', 'Plague Bearer', 'bomber', '', 0x9aff3a),
  enemy('deathknight', 'Death Knight', 'ringer', 'soulfire', 0x4aff9a),
  enemy('skeleton', 'Skeleton Soldier', 'swarmer', '', 0x6aff8a),
  enemy('gravewarden', 'The Grave Warden', 'warlord', 'soulfire', 0x6aff8a, {
    lines: { phase2: 'RISE! ALL OF YOU, RISE!', rally: 'DIG THEIR GRAVE!', death: 'THE DEAD LIE STILL AGAIN.' },
    hint: 'The way is sealed. Put the warden and his dead back in the ground!',
  }),
  enemy('wraithblade', 'The Wraith Blade', 'duelist', 'ghostblade', 0x4aff9a, {
    lines: { phase2: 'JOIN US.' },
    hint: 'It is faster than your eyes. Parry the slash.',
  }),
  enemy('colossus', 'The Bone Colossus', 'tyrant', 'bone', 0x9aff6a, {
    hp: 1250,
    lines: { phase2: 'GRRRAAAAH!', crash: 'CRASH!' },
    hint: 'Its charge cannot be parried. Make it hit a pillar!',
  }),
  enemy('lichking', 'THE LICH KING', 'sorcerer', 'skull', 0x4aff6a, {
    ruler: true, hp: 1150, gems: 700, xp: 360,
    lines: { morph1: 'DEATH IS ONLY A DOOR...', morph2: '...AND I HOLD THE KEY.' },
    hint: 'Pillars block his curses... and his death gaze.',
  }),

  // ================================================================== THE SUNKEN MIRE (orcs and goblins)
  enemy('slinger', 'Goblin Slinger', 'lobber', 'stone', 0xd8c832),
  enemy('warg', 'Warg', 'lunger', '', 0xd8c832),
  enemy('shaman', 'Goblin Shaman', 'fanner', 'bogfire', 0x9ad832),
  enemy('sapper', 'Goblin Sapper', 'bomber', '', 0xd88a32),
  enemy('crusher', 'Orc Crusher', 'ringer', 'stone', 0xd8c832),
  enemy('runt', 'Goblin Runt', 'swarmer', '', 0xd8c832),
  enemy('goblinking', 'The Goblin King', 'warlord', 'stone', 0xd8c832, {
    lines: { phase2: 'GET THEM! GET THEM ALL!', rally: 'STAB! STAB! STAB!', death: 'THE GOBLINS SCATTER!' },
    hint: 'The way is sealed. Bring down the king and his mob!',
  }),
  enemy('boghag', 'The Bog Hag', 'sorcerer', 'bogfire', 0x9ad832, {
    hp: 980,
    lines: { morph1: 'THE MIRE REMEMBERS...', morph2: '...AND THE MIRE RISES.' },
    hint: 'Pillars block her curses... and her marsh lights.',
  }),
  enemy('blademaster', 'The Orc Blademaster', 'duelist', 'bloodblade', 0xd88a32, {
    lines: { phase2: 'NOW I AM ANGRY.' },
    hint: 'He closes the gap in a blink. Parry the slash and he is wide open.',
  }),
  enemy('orcwarlord', 'THE ORC WARLORD', 'tyrant', 'stone', 0xd8a032, {
    ruler: true, gems: 600, xp: 320,
    lines: { phase2: 'WAAAAAGH!', crash: 'CRASH!' },
    hint: 'His charge cannot be parried. Make him hit a wall!',
  }),

  // ================================================================== THE SILK DEEPS (spiders and the half-spider folk)
  enemy('spitter', 'Spitting Spider', 'lobber', 'venom', 0xc84dff),
  enemy('cavespider', 'Cave Spider', 'lunger', '', 0xc84dff),
  enemy('weaver', 'Silk Weaver', 'fanner', 'silk', 0xe8e4f4),
  enemy('venomsac', 'Venom Tender', 'bomber', '', 0xa0ff4a),
  enemy('silkguard', 'Silk Guard', 'ringer', 'venom', 0xc84dff),
  enemy('spiderling', 'Spiderling', 'swarmer', '', 0xc84dff, { scale: 0.75 }),
  enemy('broodwarden', 'The Brood Warden', 'warlord', 'venom', 0xc84dff, {
    lines: { phase2: 'FEED, MY CHILDREN!', rally: 'SWARM!', death: 'THE BROOD IS ORPHANED!' },
    hint: 'The way is sealed. Kill the warden and every spiderling!',
  }),
  enemy('silkdancer', 'The Silk Dancer', 'duelist', 'silk', 0xe8e4f4, {
    lines: { phase2: 'DANCE WITH ME.' },
    hint: 'Eight legs, never still. Parry her slash.',
  }),
  enemy('venomseer', 'The Venom Seer', 'sorcerer', 'venom', 0xa0ff4a, {
    hp: 1000,
    lines: { morph1: 'I HAVE SEEN YOUR END...', morph2: '...IT HAS EIGHT EYES.' },
    hint: 'Pillars block her venom... and her gaze.',
  }),
  enemy('broodmother', 'THE BROODMOTHER', 'tyrant', 'venom', 0xc84dff, {
    ruler: true, gems: 650, xp: 340,
    lines: { phase2: 'SKREEEEEE!', crash: 'CRASH!' },
    hint: 'Her charge cannot be parried. Make her hit a wall!',
  }),

  // ================================================================== THE BLACK SPIRE (a dark wizard's tower)
  enemy('apprentice', 'Apprentice', 'lobber', 'frostbolt', 0x5ac8ff),
  enemy('armor', 'Living Armour', 'lunger', '', 0x8ab4d8, { hp: 58, speed: 92 }),
  enemy('hexer', 'Hexer', 'fanner', 'arcane', 0x8a6aff),
  enemy('alchemist', 'Alchemist', 'bomber', '', 0x4affc8),
  enemy('golem', 'Rune Golem', 'ringer', 'arcane', 0x5ac8ff),
  enemy('homunculus', 'Homunculus', 'swarmer', '', 0x4affc8),
  enemy('headmaster', 'The Headmaster', 'warlord', 'arcane', 0x5ac8ff, {
    lines: { phase2: 'CLASS IS IN SESSION!', rally: 'ATTACK, YOU DULLARDS!', death: 'CLASS DISMISSED.' },
    hint: 'The way is sealed. Deal with the Headmaster and his creations!',
  }),
  enemy('spellblade', 'The Spellblade', 'duelist', 'frostbolt', 0x5ac8ff, {
    lines: { phase2: 'ENOUGH PLAY.' },
    hint: 'She steps through the air itself. Parry the slash.',
  }),
  enemy('ironcolossus', 'The Iron Librarian', 'tyrant', 'arcane', 0x8ab4d8, {
    hp: 1250,
    lines: { phase2: 'SILENCE!', crash: 'CRASH!' },
    hint: 'Its charge cannot be parried. Make it hit a pillar!',
  }),
  enemy('grandalchemist', 'The Grand Alchemist', 'warlord', 'arcane', 0x4affc8, {
    hp: 820, scale: 1.5,
    lines: { phase2: 'A LITTLE MORE OF THIS...', rally: 'DRINK UP, MY PETS!', death: 'THE EXPERIMENT IS OVER.' },
    hint: 'His creations fight for him. Thin them out first.',
  }),
  enemy('archmage', 'THE ARCHMAGE', 'sorcerer', 'arcane', 0x5ac8ff, {
    ruler: true, hp: 1200, gems: 700, xp: 360,
    lines: { morph1: 'YOU FIGHT A MAN...', morph2: '...NOW FIGHT A STORM.' },
    hint: 'Pillars block his spells... and his lightning.',
  }),
  // ================================================================== THE WILDS of the overworld (Phase 1, piece 5; owner, archive N128)
  // Beasts, by the ground they live on (WILDS.beasts in src/data/overworld.ts), and the bandits of the camps. They are
  // in no land's pool: they are met in the wild places of the world, never in the tower. A beast carries little.
  enemy('jackal', 'Plains Jackal', 'swarmer', '', 0xd8b450, { gems: 4 }),
  enemy('boar', 'Tusked Boar', 'lunger', '', 0xc87a3a, { gems: 5, hp: 56 }),
  enemy('wolf', 'Grey Wolf', 'swarmer', '', 0xb8b8c8, { gems: 4, hp: 44 }),
  enemy('thicketspider', 'Thicket Spider', 'lobber', 'silk', 0x9ad832, { gems: 5 }),
  enemy('stalker', 'Ridge Stalker', 'lunger', '', 0x7affc8, { gems: 5, speed: 116 }),
  enemy('cliffspitter', 'Cliff Spitter', 'lobber', 'stone', 0xc8c8d4, { gems: 5 }),
  enemy('frosthound', 'Frost Hound', 'swarmer', '', 0x5ac8ff, { gems: 4 }),
  enemy('fenlurker', 'Fen Lurker', 'lunger', '', 0xd8ff6a, { gems: 5 }),
  enemy('mirecrawler', 'Mire Crawler', 'bomber', '', 0x9aff3a, { gems: 5, minLevel: 1 }),
  enemy('bandit', 'Bandit Cutthroat', 'lunger', '', 0xff8a7a, { gems: 16 }),
  enemy('banditarcher', 'Bandit Archer', 'lobber', 'arrow', 0xe8d09a, { gems: 16, ai: { shotSpeed: 320, range: 330 } }),
  enemy('banditbrute', 'Bandit Bruiser', 'ringer', 'stone', 0xc8a06a, { minLevel: 1, hp: 120, gems: 40 }),
  // THE PEOPLE OF THE ROADS (Phase 3 of the overworld, piece 2): a caravan's hired guards and a kingdom's soldiers.
  // Met on a road (src/sim/roads.ts), never in the tower; which party has which is a row of PARTY_KINDS.
  enemy('guard', 'Road Guard', 'lunger', '', 0x8aa0b8, { gems: 6 }),
  enemy('guardarcher', 'Guard Archer', 'lobber', 'arrow', 0xa8b8c8, { gems: 6, ai: { shotSpeed: 320, range: 330 } }),
  enemy('soldier', 'Soldier', 'lunger', '', 0x6ab8ff, { gems: 8 }),
  enemy('soldierarcher', 'Soldier Archer', 'lobber', 'arrow', 0x9ad0ff, { gems: 8, ai: { shotSpeed: 340, range: 340 } }),
  enemy('captain', 'Captain', 'fanner', 'arrow', 0xffe08a, { hp: 80, gems: 30, xp: 20, scale: 1.1, lines: { death: 'FALL BACK!' } }),
  // THE PEOPLE OF A PLACE (Phase 4 of the overworld, piece 2; src/sim/presence.ts): the bodies its own people are seen
  // as. At peace until struck; most of them only run. They give nothing, and are no page of the wiki (`thing`): who
  // each of them is, is the cast's to say. (A place's guard fights as a Road Guard does.)
  enemy('townsman', 'Townsman', 'lunger', '', 0xc8b090, { gems: 0, xp: 0, spawnWeight: 0, thing: true }),
  enemy('townswoman', 'Townswoman', 'lunger', '', 0xd8a0b0, { gems: 0, xp: 0, spawnWeight: 0, thing: true }),
  enemy('farmer', 'Farmhand', 'lunger', '', 0xb8a060, { gems: 0, xp: 0, spawnWeight: 0, thing: true }),
  enemy('villager', 'Villager', 'lunger', '', 0xa8b8a0, { gems: 0, xp: 0, spawnWeight: 0, thing: true }),
  enemy('merchant', 'Merchant', 'lunger', '', 0xe8c860, { gems: 0, xp: 0, spawnWeight: 0, thing: true }),
  enemy('elder', 'Elder', 'lunger', '', 0xb090e0, { gems: 0, xp: 0, spawnWeight: 0, thing: true }),
  // THE WATCH AND THE SWORDS OF A PLACE (Reset Pass 1, piece 1B: docs/ACT1_RESET_PLAN.md, 5.1). A person is a peer, not
  // fodder: src/sim/martial.ts gives each his health and his blow by the rung he stands on (the numbers here are only
  // his kit: how he moves and strikes). Their pictures are their own looks' (`Enemy.look`): these rows are behaviour.
  // `guard`: the share your blow is worth while a spearman walks at you with his spear levelled (src/sim/spine.ts).
  enemy('watch_spear', 'Spearman of the Watch', 'lunger', '', 0x8aa0b8, { gems: 0, xp: 0, spawnWeight: 0, thing: true, ai: { lungeRange: 200, windup: 0.4, lungeSpeed: 460, dazedTime: 0.8, wobble: 0.45, guard: 0.6, rushEvery: 2.5, rushRange: 520, rushWind: 0.55, rushSpeed: 440, rushTime: 1.1, rushCommit: 90, rushReach: 46 } }),
  enemy('watch_bow', 'Archer of the Watch', 'lobber', 'arrow', 0xa8b8c8, { gems: 0, xp: 0, spawnWeight: 0, thing: true, speed: 96, ai: { shotSpeed: 360, range: 360, cooldown: 1.0, tripleFromLevel: 99, tripleArc: 0.44, lead: 1 } }), // (lead: he shoots where you are walking to)
  enemy('swordsman', 'Swordsman', 'swordsman', 'arrow', 0xffe08a, { thing: true }),
  enemy('swordmaster', 'Master of the Sword', 'swordsman', 'arrow', 0xd8b8ff, { thing: true, speed: 165, ai: { sweepEvery: 4, slashWindup: 0.34 } }),
  // THE CARTS OF THE ROADS (src/sim/carts.ts): bodies that roll with their column and have a lock for health. They do
  // nothing by themselves, give nothing when the lock breaks but their real load, and are no page of the wiki (`thing`)
  enemy('cart', 'Caravan Cart', 'lunger', '', 0xc8a878, { hp: 90, gems: 0, xp: 0, radius: 20, scale: 1, speed: 0, thing: true }),
  enemy('coach', 'Carriage', 'lunger', '', 0xb8302a, { hp: 90, gems: 0, xp: 0, radius: 20, scale: 1, speed: 0, thing: true }),
  enemy('banditchief', 'Bandit Chief', 'fanner', 'arrow', 0xffd23e, { hp: 70, gems: 60, xp: 20, scale: 1.1, lines: { death: 'THE BAND IS BROKEN!' } }),
];

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(list.map((e) => [e.id, e]));

// ------------------------------------------------------------------ THE LANDS' OWN MOVES (the Tower's lands 2 to 5)
//
// The ten behaviours above are the demons' way of fighting. Every other land of the Tower adds moves of its own to
// them: an ordinary enemy uses its land's move on every third attack, and a guardian or a ruler picks one of its
// land's three big moves now and then in place of one of its own. Every move shows itself first: a "!" over the
// enemy while it winds up, then warning circles on the floor or a thin warning line, then the hit.
//
//   silk   (the Silk Deeps)         webs strung behind you, leaps through the air, rings of snares, eggs that hatch
//   grave  (the Lands of the Dead)  walls of bone, a wall of soulfire with one gap, a second lunge, the dead raised
//   arcane (the Black Spire)        prisms that split, runes that go off late, lances of light that cannot be parried
//   mire   (the Sunken Mire)        bog puddles that stay, a hook that drags you in, pods that burst into spores
//
// Which enemy has which kit is the list at the bottom. The beasts and people of the overworld have none.
export type Kit = 'silk' | 'grave' | 'arcane' | 'mire';

export const LAND_KITS = {
  every: 3, // an ordinary enemy uses its land's move on every third attack
  bossChance: 0.35, // a guardian uses one of its land's three big moves this often, in place of one of its own
  summonsMost: 2, // a guardian hatches or raises helpers at most this many times in a fight
  silk: {
    color: 0xe8e4f4,
    // a line of sticky web strung across the ground BEHIND you, then the usual shots drive you back into it
    web: { windup: 0.5, count: 5, step: 46, radius: 30, behind: 78, delay: 0.75, damage: 5, life: 4.5, slow: 0.9, bossCount: 7, bossLines: 3, bossGap: 112, bossStagger: 0.16 },
    // a leap through the air, over low cover: a circle shows where it comes down. It cannot be parried: step out of the circle
    pounce: { windup: 0.5, min: 150, max: 360, air: 0.55, radius: 46, damage: 15, bossRadius: 86, bossDamage: 15, bossRing: 8, bossRingSpeed: 190, bossRingDamage: 7 },
    // rings of snares that ripple outward from it, one after another
    ripple: { windup: 0.6, rings: 3, count: 8, more: 3, first: 92, step: 72, radius: 30, delay: 0.6, gap: 0.34, damage: 8, slow: 1.4 },
    // an egg sac thrown near you: a spiderling hatches from it (it gives nothing). Kill the tender first and it never hatches
    eggs: { windup: 0.45, delay: 1.1, radius: 34, damage: 6, hp: 0.5, at: [2, 6], bossCount: 3, bossSpread: 110, hatch: 'spiderling' },
  },
  grave: {
    color: 0xc8c8b0,
    // a wall of bone spikes erupts between you and the archer, and stands a while
    wall: { windup: 0.5, count: 6, step: 44, radius: 26, front: 74, delay: 0.8, damage: 7, life: 3, tick: 3, bossRows: 3, bossCount: 7, bossStep: 52, bossFirst: 120, bossAdvance: 84, bossGap: 0.42, bossLife: 1.2, bossDamage: 10 },
    // a wall of soulfire, side by side, rolling at you with ONE gap in it
    wave: { windup: 0.6, count: 9, spacing: 30, gap: 2, speed: 180, life: 2.6, damage: 8, bossCount: 11, bossSpacing: 32, bossWaves: 2, bossEvery: 0.8, bossDamage: 8 },
    // the dead do not lunge once: a second lunge straight after the first
    relunge: { windup: 0.3 },
    // it calls the dead up out of the floor (they give nothing)
    raise: { windup: 0.8, delay: 1.0, radius: 30, damage: 6, near: 80, far: 170, hp: 0.4, count: 2, at: [3], bossCount: 3, raise: 'skeleton' },
    // a plague cloud weakens the blows of whoever stands in it
    plague: { weak: 0.9 },
  },
  arcane: {
    color: 0xc8e8ff,
    // one slow prism that flies true and bursts into shards just short of you (parry it or cut it and it never splits)
    prism: { windup: 0.6, speed: 200, radius: 9, damage: 11, short: 96, minLife: 0.35, maxLife: 1.4, shards: 6, shardSpeed: 1.1, shardDamage: 0.6, shardLife: 1.1, bossCount: 3, bossArc: 0.8 },
    // runes drawn on the floor that go off LATE: one under you, then one to each side
    runes: { windup: 0.5, radius: 44, side: 96, delay: 1.1, gap: 0.25, damage: 12, weak: 3, bossCell: 86, bossRadius: 40, bossFirst: 1.0, bossSecond: 1.7 },
    // a lance of light: a thin warning line, then it burns. It cannot be parried or cut: step off the line
    lance: { warn: 0.9, burn: 0.8, width: 20, length: 540, damage: 10, bossCount: 3, bossEvery: 0.55, bossWarn: 0.7, bossBurn: 0.5, bossLength: 900, bossDamage: 12 },
    // a flask whose pool goes off a second time before it fades
    reblast: { after: 2.2, grow: 1.25 },
  },
  mire: {
    color: 0x9ad832,
    // bog puddles spat all round you: they hurt, they slow, and they stay a long time
    puddles: { windup: 0.5, count: 4, near: 40, far: 150, radius: 42, delay: 0.8, gap: 0.1, damage: 7, life: 7, tick: 5, slow: 0.5, bossCount: 6, bossFar: 230, bossLife: 9 },
    // a hook on a chain: a warning line, then whoever still stands on it is dragged in (parry it and the thrower is stunned)
    hook: { warn: 0.7, time: 0.22, min: 110, reach: 330, width: 16, damage: 4, pull: 150, keep: 56, slow: 1.0, bossReach: 460, bossPull: 240, slamRadius: 118, slamDelay: 0.75, slamDamage: 14 },
    // spore pods: where one lands, a ring of slow spores bursts out
    spores: { windup: 0.5, count: 8, speed: 150, life: 1.3, damage: 6, shot: 'bogfire', bossPods: 3, bossSpread: 120, bossRadius: 46, bossDelay: 0.9, bossDamage: 9, bossCount: 8 },
    // a slung stone skips off the walls
    ricochet: { bounces: 2 },
  },
};

// Which enemies fight with which land's moves (the Tower's lands 2 to 5: every one of their enemies, guardians and rulers).
const KIT_OF: Record<Kit, string[]> = {
  grave: ['bonearcher', 'bonehound', 'ghoul', 'wraith', 'plaguebearer', 'deathknight', 'skeleton', 'gravewarden', 'wraithblade', 'colossus', 'lichking'],
  mire: ['slinger', 'warg', 'shaman', 'sapper', 'crusher', 'runt', 'goblinking', 'boghag', 'blademaster', 'orcwarlord'],
  silk: ['spitter', 'cavespider', 'weaver', 'venomsac', 'silkguard', 'spiderling', 'broodwarden', 'silkdancer', 'venomseer', 'broodmother'],
  arcane: ['apprentice', 'armor', 'hexer', 'alchemist', 'golem', 'homunculus', 'headmaster', 'spellblade', 'ironcolossus', 'grandalchemist', 'archmage'],
};
for (const kit of Object.keys(KIT_OF) as Kit[]) for (const id of KIT_OF[kit]) ENEMIES[id].kit = kit;

// ------------------------------------------------------------------ A GUARDIAN'S TRAIT OF THE DAY
//
// Every guardian and ruler, of every land, wakes with ONE of these on top of everything else it does. Which one is
// rolled from the world's own dice when the floor is made: so the same guardian fights differently on another floor,
// on a floor walked back down to, and in another world, and the same world always gives the same fight. The trait is
// shouted over its head when the fight starts.
export interface BossTrait {
  id: 'swift' | 'frenzy' | 'nova' | 'hunter' | 'wake' | 'pack';
  shout: string; // what is shown over the guardian as the fight starts
  not?: Behavior[]; // the behaviours that never roll it
}
export const BOSS_TRAITS: BossTrait[] = [
  { id: 'swift', shout: 'SWIFT: IT MOVES AND STRIKES FASTER' },
  { id: 'frenzy', shout: 'FRENZIED: IT RAGES WHEN NEARLY BEATEN' },
  { id: 'nova', shout: 'STORM-CROWNED: RINGS OF SHOTS BURST FROM IT' },
  { id: 'hunter', shout: 'MARKSMAN: THE GROUND UNDER YOU IS MARKED' },
  { id: 'wake', shout: 'TRAIL-BLAZER: ITS FOOTSTEPS BURN' },
  { id: 'pack', shout: 'PACK-CALLER: IT CALLS FOR HELP WHEN HURT', not: ['warlord'] }, // (a warlord has its warband already)
];
export const BOSS_TRAIT_TUNING = {
  swift: { speed: 1.15, haste: 0.12 }, // it walks this much faster, and its rests between attacks are this much shorter
  frenzy: { below: 0.3, haste: 0.35 }, // under this share of its health its rests are this much shorter
  nova: { every: 8, count: 10, speed: 150, damage: 6, life: 3 },
  hunter: { every: 6, radius: 56, delay: 1.1, damage: 10 },
  wake: { every: 0.7, radius: 30, life: 2.5, tick: 3 },
  pack: { at: 0.6, count: 3 }, // at this share of its health, this many of the land's pack enemies come (they give nothing)
};
