// THE TEST ROOM (the owner's brief of 2026-12-22: "a test room: a screen behind the same test switch as GOD MODE";
// built first, with the first piece of step 1: owner, "A", archive N77). One room, a set-up character and a few
// enemies that come back, in a throwaway world: nothing in it is saved and the journey in progress is not touched.
// Every piece of the work adds a scenario here. The rules are in src/sim/testroom.ts.

import type { Element } from './elements';
import type { FloorDef } from './floors';

export const TEST_FLOOR: FloorDef = {
  kind: 'test', theme: 'overworld', tileset: 'house', title: 'The Test Room',
  objective: 'Nothing here is saved  ·  ESC to leave, or to change the rules', width: 24, height: 14, // (the whole room fits on the screen)
};

/** traits: one for each trait slot, part by part. skills: the ability each part holds: a skill's id, or null for nothing (said nothing: the kind's own skill, on the first part). */
export interface ScenarioWeapon { base: string; rarity: number; traits?: string[]; skills?: (string | null)[]; els?: Element[]; mats?: (string | null)[] } // els: the element of each part, in order (one: all of them), each at a plain roll

/** `mats`: what its three parts are made of, by land (said nothing: plain). `tiers`: a tier for each part (said nothing: all of `rarity`). */
export interface ScenarioArmor { base: string; rarity: number; art: string | null; mats?: string[]; tiers?: number[] }
export interface ScenarioDef {
  id: string;
  name: string;
  blurb: string; // on the list
  lines: string[]; // what to try, shown on the screen while you are in it: at most six lines of at most 46 letters (they stand beside the warnings in the middle of the screen)
  level: number; // your cultivation level
  boon?: number; // a true form's gift, as if you had ascended before (0.16 = +16% strain tolerance)
  weapon: ScenarioWeapon | null;
  offhand: ScenarioWeapon | null;
  pack?: Record<string, number>; // gathered things you start with
  gems?: number; // gems you start with (said nothing: none)
  smith?: number; // your Blacksmithing level (said nothing: the blacksmith has not taught you)
  purity?: Record<string, number>; // how pure each material in the pack is, 0 to 1 (said nothing: 100%)
  spares?: ScenarioWeapon[]; // spare weapons in the pack
  practice?: Record<string, number>; // practice LEVELS you start with, by row of the table of skills ('dash', 'skill:saber'...)
  robe: ScenarioArmor | null;
  boots: ScenarioArmor | null;
  prof: number; // proficiency level with the weapons you are given
  bond?: number; // bond level with each of them (said nothing: 1)
  enemies: { type: string; n: number }[];
  enemyLevel: number;
  again: number; // seconds after the last one falls before they are back
  /** A scene on a road of the world (Phase 3, piece 2): a party of this kind (a row of PARTY_KINDS) is met there, so many strong, at `enemyLevel`. A band asks its toll; a caravan carries `cargo` (food, ore, wood, luxuries). Nobody comes back: pick the scene again. */
  road?: { kind: string; guards: number; cargo?: number[] };
  /** A host at the gate of a settlement (Phase 3, piece 3): so many strong, at `enemyLevel`, fought with the place's own militia and wall (src/sim/siege.ts). */
  siege?: { host: number };
  /** A scene in a room of a settlement of the test world (Phase 4, piece 7): you stand inside it among its people, who speak, hire, spar and hold as in a life. `held`: you begin in its cell. */
  place?: { room: 'inn' | 'school' | 'hall'; held?: true };
}

export const SCENARIOS: ScenarioDef[] = [
  {
    id: 'strain', name: 'STRAIN',
    blurb: 'A sword, daggers and a Fire Blast robe at level 1. Fill the strain bar, push past it, faint, and pay in health.',
    lines: [
      'Q: the daggers. Hold ATTACK to fill the bar',
      'At the limit, let go and press again: a ring',
      'Press once more as it closes: PUSH BEYOND',
      '2 pushes, then a faint, then half your health',
      'An empty bar brings the pushes back',
      'SPACE, kick, C and G cost strain too',
    ],
    level: 1,
    weapon: { base: 'sword', rarity: 0 }, offhand: { base: 'daggers', rarity: 0 }, // (Grey: the tier that suits level 1, so nothing here is heavy)
    robe: { base: 'daoist', rarity: 2, art: 'fire' }, boots: null,
    prof: 3,
    enemies: [{ type: 'hellhound', n: 2 }, { type: 'cultist', n: 1 }],
    enemyLevel: 1, again: 3,
  },
  {
    id: 'passives', name: 'PASSIVES',
    blurb: 'A dart and a sword full of traits, and Wind Step boots, at level 16. Traits are passives now: each holds the strain bar up, spikes it, or can be switched off.',
    lines: [
      'The dark end of the bar is held by passives',
      'Shoot: Split and Double make each shot dear',
      'ESC, then click a passive marked [ON]',
      'Pierced enemies, bounces and heals spike it',
      'Q: a sword whose every swing fires a beam',
      'The boots give a second dash, for strain',
    ],
    level: 16, // (the level a Radiant weapon suits: below it the weapons would be heavy, src/sim/heft.ts)
    weapon: { base: 'dart', rarity: 5, traits: ['might', 'piercing', 'split', 'lifesteal', 'double', 'rebound'] },
    offhand: { base: 'sword', rarity: 5, traits: ['might', 'insight', 'beam', 'lifesteal', 'reach', 'force'] },
    robe: null, boots: { base: 'leather', rarity: 3, art: 'windstep' },
    prof: 3,
    enemies: [{ type: 'hellhound', n: 3 }, { type: 'cultist', n: 1 }],
    enemyLevel: 1, again: 3,
  },
  {
    id: 'skills', name: 'ABILITIES ON PARTS',
    blurb: 'A sword whose parts carry two abilities, and a dart that carries a bow\'s. A part holds a whole ability or nothing. Every use is practice, and practice shortens the rest.',
    lines: [
      'C and X: this sword carries two abilities',
      'X is well practised: it barely rests',
      'Q: a dart whose part carries Arrow Rain',
      'Dash 7 times: practice grows, the rest shrinks',
      'ESC, then SKILLS: every skill, strain and rest',
      'A part holds a whole ability, or nothing',
    ],
    level: 10, // (the level a Red weapon suits)
    weapon: { base: 'sword', rarity: 3, skills: ['sword', 'saber', null] },
    offhand: { base: 'dart', rarity: 3, skills: [null, 'bow', null] },
    robe: { base: 'daoist', rarity: 2, art: 'fire' }, boots: null,
    prof: 2, bond: 2, practice: { 'skill:saber': 9 }, // (a skill borrowed from another kind of weapon needs bond 2 and proficiency 2: ABILITY_NEEDS)
    enemies: [{ type: 'hellhound', n: 3 }, { type: 'cultist', n: 1 }],
    enemyLevel: 1, again: 3,
  },
  {
    id: 'binds', name: 'BIND SETS',
    blurb: 'Four keys (X, C, V, G) in two sets, swapped with T. A dart with passives to switch, and a sword with three skills for the keys.',
    lines: [
      'T: your other set. Watch the strain bar',
      'Set 2 starts with every switched passive off',
      'Each set remembers what you switch on or off',
      'Q: a sword with three skills, and two keys',
      'ESC, SKILLS: click a key box to give it one',
      'X, C, V and G can hold any skill or art',
    ],
    level: 16, // (the level a Radiant weapon suits)
    weapon: { base: 'dart', rarity: 5, traits: ['might', 'piercing', 'split', 'lifesteal', 'double', 'rebound'] },
    offhand: { base: 'sword', rarity: 3, skills: ['sword', 'saber', 'spear'] }, // (bond 2 and proficiency 2 below: what its borrowed skills need)
    robe: { base: 'daoist', rarity: 2, art: 'fire' }, boots: { base: 'leather', rarity: 3, art: 'windstep' },
    prof: 2, bond: 2,
    enemies: [{ type: 'hellhound', n: 3 }, { type: 'cultist', n: 1 }],
    enemyLevel: 1, again: 3,
  },
  {
    id: 'sums', name: 'THE TWO SUMS',
    blurb: 'A skill is your body\'s and an ability is the item\'s. Level 10, a Grey sword and a Dark Matter sword, a Red robe with Fire Blast.',
    lines: [
      'Right click: a kick is your body\'s own',
      'Q: the Dark Matter sword. Kick again: +50%',
      'A sword\'s hit is the sword\'s: you add less',
      'G: Fire Blast is the robe\'s own',
      'ESC, SKILLS: point at a row to see its sum',
    ],
    level: 10,
    weapon: { base: 'sword', rarity: 0 },
    offhand: { base: 'sword', rarity: 7 },
    robe: { base: 'daoist', rarity: 3, art: 'fire' }, boots: null,
    prof: 1,
    enemies: [{ type: 'golem', n: 3 }],
    enemyLevel: 12, again: 3,
  },
  {
    id: 'elements', name: 'ELEMENTS',
    blurb: 'A WATER 30 sword and a FIRE 30 dart against fire imps, a metal golem, a water goblin and a wood warg. Level 6.',
    lines: [
      'Water sword on the red imps: WEAK TO WATER',
      'Q: the fire dart. The golem is WEAK TO FIRE',
      'Fire on the goblin (WATER): RESISTS FIRE',
      'What gets past a resistance leaves its effect',
      'ESC, YOUR GEAR: a weapon\'s element is a number',
      'The squares by a foe: what it is made of',
    ],
    level: 6,
    weapon: { base: 'sword', rarity: 3, els: ['water'] },
    offhand: { base: 'dart', rarity: 3, els: ['fire'] },
    robe: { base: 'daoist', rarity: 2, art: 'fire' }, boots: null,
    prof: 1,
    enemies: [{ type: 'imp', n: 2 }, { type: 'golem', n: 1 }, { type: 'slinger', n: 1 }, { type: 'warg', n: 1 }],
    enemyLevel: 6, again: 4,
  },
  {
    // (owner, 2026-12-22, archive N84: a weapon above you is heavy; strain falls slowly, then fast; the first dash is
    // free; a passed push leaves you at half)
    id: 'heavy', name: 'HEAVY WEAPONS',
    blurb: 'Level 1 with an all Gold sword and a Radiant sword: weapons far above you. The two kinds of strain, the free dash, and what a passed push leaves you with.',
    lines: [
      'ESC: the Gold sword\'s card says HEAVY x6.3',
      'Each swing: part weariness, part sudden strain',
      'Stop: the sudden part drains, weariness stays',
      'SHIFT: a first dash is free and holds strain',
      'Q: Radiant. One swing nearly fills the bar',
      'The next is a ring. Pass it: back to half',
    ],
    level: 1,
    weapon: { base: 'sword', rarity: 4 }, offhand: { base: 'sword', rarity: 5 },
    robe: null, boots: null,
    prof: 1,
    enemies: [{ type: 'brute', n: 1 }, { type: 'imp', n: 2 }],
    enemyLevel: 1, again: 3,
  },
  {
    // (owner, 2026-12-22, archive N83, N86 and N87: a part is a named thing made of a land's material; elements that
    // conflict on one weapon wash out; a weapon kind's own skill comes from your practice; an ability on a weapon needs
    // bond and proficiency)
    id: 'parts', name: 'NAMED PARTS',
    blurb: 'A sword of two Demon parts and a Mire part, with a borrowed skill you do not know it well enough for yet, and an all Silk dart. Level 10.',
    lines: [
      'ESC: a weapon is MADE OF its parts\' materials',
      'Demon is fire, Mire is water: they clash,',
      'and the card says how much washed out',
      'Its Mountain Spin needs bond 2, proficiency 2',
      'Hit things: at proficiency 3 the sword\'s',
      'own Lunging Slash is yours, on any sword',
    ],
    level: 10,
    weapon: { base: 'sword', rarity: 3, skills: [null, 'saber', null], mats: ['demons', 'demons', 'swamp'] },
    offhand: { base: 'dart', rarity: 3, mats: ['spiders'] },
    robe: null, boots: null,
    prof: 1,
    enemies: [{ type: 'brute', n: 1 }, { type: 'imp', n: 3 }],
    enemyLevel: 4, again: 3,
  },
  {
    id: 'materials', name: 'MATERIALS',
    blurb: 'A Demon sword, gems, and a pack of things gathered in three lands. Feed the furnace a material and the next pull leans to that land.',
    lines: [
      'The furnace stands bottom left: press E',
      'FEED, then give it Raw Silk a few times',
      'Each one adds 15% to SILK on the next pull',
      'and a little heat. No tier lean',
      'A pull uses up what was fed',
      'Unfed, a part keeps its material here',
    ],
    level: 8,
    weapon: { base: 'sword', rarity: 2, mats: ['demons'] }, offhand: null,
    pack: { rawsilk: 6, gravemoss: 4, quicksilver: 4, demonfruit: 2 }, gems: 9000,
    robe: null, boots: null,
    prof: 1,
    enemies: [{ type: 'hellhound', n: 1 }],
    enemyLevel: 1, again: 60,
  },
  {
    id: 'forge', name: 'THE FORGE',
    blurb: 'A blacksmith, Blacksmithing level 20, materials of three purities, and two spare swords to take apart: one Gold, one Grey.',
    lines: [
      'The blacksmith stands bottom right: press E',
      'FORGE: pick a part and a material',
      'Pure Brimstone can be any tier; your level',
      'decides. Bog Reed is 15% pure: Blue at most',
      'TAKE APART: a part off a spare, at a risk',
      'FIT A PART: put it on your sword',
    ],
    level: 10,
    weapon: { base: 'sword', rarity: 2, mats: ['demons'] }, offhand: { base: 'dart', rarity: 1 },
    pack: { brimstone: 12, rawsilk: 9, bogreed: 9, quicksilver: 6 }, purity: { brimstone: 1, rawsilk: 0.45, bogreed: 0.15, quicksilver: 0.7 }, gems: 9000,
    smith: 20,
    spares: [{ base: 'saber', rarity: 4, mats: ['undead'], traits: ['might', 'insight', 'flow'] }, { base: 'sword', rarity: 0 }],
    robe: null, boots: null,
    prof: 1,
    enemies: [{ type: 'hellhound', n: 1 }],
    enemyLevel: 1, again: 60,
  },
  {
    id: 'worn', name: 'ROBES AND BOOTS',
    blurb: 'A Demon robe with Fire Blast and Silk boots, each of three parts, with gems and silk to feed. They go in the furnace like a weapon, and what they are made of changes which hits hurt.',
    lines: [
      'The furnace stands bottom left: press E',
      'Press T: your robe lies in it, then your boots',
      'Each reel: keep the old part or take the new',
      'A new Sash brings an art, or none: G uses it',
      'Your Demon robe is weak to WATER: slingers',
      'Your Silk boots resist EARTH: bone hounds',
    ],
    level: 8,
    weapon: { base: 'sword', rarity: 2, mats: ['demons'] }, offhand: null,
    pack: { rawsilk: 6, brimstone: 4 }, gems: 9000,
    robe: { base: 'battle', rarity: 2, art: 'fire', mats: ['demons'], tiers: [2, 1, 3] },
    boots: { base: 'leather', rarity: 2, art: 'windstep', mats: ['spiders'] },
    prof: 1,
    enemies: [{ type: 'slinger', n: 2 }, { type: 'bonehound', n: 2 }],
    enemyLevel: 2, again: 8,
  },
  {
    // a skill you have twice (owner, 2026-12-22, archive N100: "another charge of that skill and a slight bump to
    // each casts power and strain")
    id: 'charges', name: 'A SECOND CHARGE',
    blurb: 'A sword that carries Lunging Slash, which your practice has also opened: two charges. And a saber with Mountain Spin on two parts: three.',
    lines: [
      'C: Lunging Slash. Press it again at once:',
      'you have it twice, so it has 2 charges',
      'Each use is 10% stronger and 10% dearer',
      'The charges come back one at a time',
      'Q: the saber has Mountain Spin on two parts',
      'and it is yours by practice too: 3 charges',
    ],
    level: 10,
    weapon: { base: 'sword', rarity: 3, skills: ['sword', null, null] },
    offhand: { base: 'saber', rarity: 3, skills: ['saber', 'saber', null] },
    robe: null, boots: null,
    prof: 3,
    enemies: [{ type: 'brute', n: 2 }, { type: 'imp', n: 3 }],
    enemyLevel: 4, again: 3,
  },
  {
    // robes and boots at the forge (owner, 2026-12-23, archive N110: "Yes we can add them to the forge")
    id: 'wornforge', name: 'THE FORGE: ROBES AND BOOTS',
    blurb: 'A blacksmith, Blacksmithing level 20, a Demon robe with Fire Blast, Silk boots, and materials. A part can be forged for what you wear, fitted onto it, and taken off it.',
    lines: [
      'The blacksmith stands bottom right: press E',
      'FORGE: pick your robe or your boots,',
      'then a part: a Lining brings an extra stat,',
      'a Sash or a Binding an art, or none',
      'FIT A PART: it goes onto what you wear',
      'TAKE APART: what you wear is lost for a part',
    ],
    level: 10,
    weapon: { base: 'sword', rarity: 2, mats: ['demons'] }, offhand: null,
    pack: { brimstone: 12, rawsilk: 12, bogreed: 9, quicksilver: 6 }, purity: { brimstone: 1, rawsilk: 0.6, bogreed: 0.15, quicksilver: 0.7 }, gems: 9000,
    smith: 20,
    robe: { base: 'battle', rarity: 2, art: 'fire', mats: ['demons'], tiers: [2, 1, 3] },
    boots: { base: 'leather', rarity: 2, art: 'windstep', mats: ['spiders'] },
    prof: 1,
    enemies: [{ type: 'hellhound', n: 1 }],
    enemyLevel: 1, again: 60,
  },
  {
    // Phase 3, piece 2 (the owner, archive N142: "the test-room scenes THE ROAD: AN AMBUSH and THE SIEGE")
    id: 'ambush', name: 'THE ROAD: AN AMBUSH',
    blurb: 'A loaded caravan is coming up the road to where you wait. Its guards are nobody\'s enemy until steel is drawn. Rob it, or let it pass.',
    lines: [
      'They walk by in peace: watch, or strike',
      'A blow on a cart\'s lock draws their steel',
      'Break the lock and its load falls out',
      'Walk over a piece to take it to your pack',
      'The last guard runs for the gate: in the',
      'world, one who gets away means a price',
    ],
    level: 6,
    weapon: { base: 'saber', rarity: 2, skills: ['saber', null, null] },
    offhand: { base: 'bow', rarity: 2 },
    gems: 200,
    robe: { base: 'battle', rarity: 2, art: 'fire' }, boots: { base: 'leather', rarity: 2, art: 'windstep' },
    prof: 3,
    enemies: [],
    enemyLevel: 4, again: 0,
    road: { kind: 'caravan', guards: 5, cargo: [30, 60, 40, 12] },
  },
  {
    id: 'toll', name: 'THE ROAD: A TOLL',
    blurb: 'Bandits lie in the trees a little way up the road. Walk on: they step out and ask a toll, a fifth of your gems. Pay, fight, or turn back.',
    lines: [
      'Walk up the road: they step out and ask',
      '1: pay the toll, and they stand aside',
      '2: draw steel',
      'Closed the question? Press E beside them',
      'Turn back, and they do not follow',
      'In the world, a beaten band is off its road',
    ],
    level: 6,
    weapon: { base: 'saber', rarity: 2, skills: ['saber', null, null] },
    offhand: { base: 'bow', rarity: 2 },
    gems: 400,
    robe: { base: 'battle', rarity: 2, art: 'fire' }, boots: { base: 'leather', rarity: 2, art: 'windstep' },
    prof: 3,
    enemies: [],
    enemyLevel: 4, again: 0,
    road: { kind: 'band', guards: 15 },
  },
  {
    // Phase 3, piece 3 (the owner, archive N139: "physically stand on your walls and fight them back")
    id: 'siege', name: 'THE SIEGE',
    blurb: 'A host is at the gate of a town, and you are inside it. The militia stands with you. Break the host, or lose the square.',
    lines: [
      'They come in by one gate, in waves',
      'A wall holds it a while; its archers shoot',
      'The militia fights beside you',
      'They break when half are down,',
      'or when their captain falls',
      'Leave them the square 20 seconds: you lose',
    ],
    level: 6,
    weapon: { base: 'saber', rarity: 2, skills: ['saber', null, null] },
    offhand: { base: 'bow', rarity: 2 },
    gems: 0,
    robe: { base: 'battle', rarity: 2, art: 'fire' }, boots: { base: 'leather', rarity: 2, art: 'windstep' },
    prof: 3,
    enemies: [],
    enemyLevel: 4, again: 0,
    siege: { host: 20 },
  },
  // ---- Phase 4, piece 7: four scenes of people (the plan's names)
  {
    id: 'stranger', name: 'THE INN: A STRANGER',
    blurb: 'An inn of the test world, with its people in it. Speak to one, learn who they are, and hire a fighter if one will have you.',
    // (these four scenes' lines are short: indoors a room's own sign stands beside them)
    lines: [
      'E beside someone: a first glance',
      'E again: speak. Ask, answer, or act',
      'It is kept under PEOPLE (pause)',
      'For hire? I when you speak',
      'A hired fighter follows you out',
      'The south door leads to the street',
    ],
    level: 6,
    weapon: { base: 'saber', rarity: 2, skills: ['saber', null, null] },
    offhand: { base: 'bow', rarity: 2 },
    gems: 600,
    robe: { base: 'battle', rarity: 2, art: 'fire' }, boots: { base: 'leather', rarity: 2, art: 'windstep' },
    prof: 3,
    enemies: [],
    enemyLevel: 4, again: 0,
    place: { room: 'inn' },
  },
  {
    id: 'trial', name: 'THE SCHOOL: A TRIAL',
    blurb: 'A school\'s court, with its first disciple waiting. Ask for the trial and stand to it: touches, not wounds.',
    lines: [
      'E by the first disciple: speak',
      'P: SPAR. Then 1: stand to the trial',
      'First he shows the form',
      'Then each blow that lands: a touch',
      'Nobody is hurt in a bout',
      'Won: you are a student here',
    ],
    level: 6,
    weapon: { base: 'saber', rarity: 2, skills: ['saber', null, null] },
    offhand: { base: 'bow', rarity: 2 },
    gems: 0,
    robe: { base: 'battle', rarity: 2, art: 'fire' }, boots: { base: 'leather', rarity: 2, art: 'windstep' },
    prof: 3,
    enemies: [],
    enemyLevel: 4, again: 0,
    place: { room: 'school' },
  },
  {
    id: 'parley', name: 'THE ROAD: A PARLEY',
    blurb: 'Bandits bar the road. Face them down at their toll, or draw steel and speak in the fight: taunt, offer mercy, demand surrender.',
    lines: [
      'Walk up the road: they step out and ask',
      '3: face them down. 2: draw steel',
      'In the fight: V near the one marked SPEAK',
      'Each answer says how likely it is, and why',
      'Cut half of them down: he calls a halt',
      'Words work once on a band. Then steel',
    ],
    level: 8,
    weapon: { base: 'saber', rarity: 2, skills: ['saber', null, null] },
    offhand: { base: 'bow', rarity: 2 },
    gems: 400,
    robe: { base: 'battle', rarity: 2, art: 'fire' }, boots: { base: 'leather', rarity: 2, art: 'windstep' },
    prof: 3,
    enemies: [],
    enemyLevel: 4, again: 0,
    road: { kind: 'band', guards: 8 },
  },
  {
    id: 'cell', name: 'THE HALL: A CELL',
    blurb: 'You wake on a cell\'s straw in a Town Hall, your purse in its chest. Serve the days, pay, or break out past the guards.',
    lines: [
      '1: serve the days (they pass at once)',
      '2: pay, from your purse in the chest',
      '3: break out. The guards draw steel',
      'Through the south door you are free',
      'Or wait: the days pass',
      'Felled breaking out: it starts over',
    ],
    level: 6,
    weapon: { base: 'saber', rarity: 2, skills: ['saber', null, null] },
    offhand: { base: 'bow', rarity: 2 },
    gems: 300,
    robe: { base: 'battle', rarity: 2, art: 'fire' }, boots: { base: 'leather', rarity: 2, art: 'windstep' },
    prof: 3,
    enemies: [],
    enemyLevel: 4, again: 0,
    place: { room: 'hall', held: true },
  },
];
