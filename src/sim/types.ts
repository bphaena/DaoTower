// The shapes of everything in the game world. No drawing or input code in here:
// this folder (src/sim) is pure game rules so it can later run on a server, or under a 3D screen.

import type { AreaActivity } from '../data/areas';
import type { TrialKind } from '../data/trials';
import type { DifficultyId } from '../data/balance';
import type { FloorDef } from '../data/floors';
import type { StatLine } from '../data/weapons';
import type { EffectId, Element } from '../data/elements';
import type { Good } from '../data/overworld';

export const T_FLOOR = 0;
export const T_WALL = 1;
export const T_LOW = 2; // low obstacle: blocks walking, but shots fly over it
export const T_SOLID = 5; // invisible solid under a tall prop (furnace, pillar, market stall...)
export const T_BOSS = 6; // guardian room floor
export const T_PATH = 7; // a road: walkable, and kept clear of obstacles
export const T_POOL = 8; // water, lava or bog: blocks walking, shots fly over it
export const T_ALT = 9; // a place's second open ground (a field, a meadow, bare rock, snow): walked on like the floor

/** A trait in one of a part's slots (src/data/weapons.ts, TRAITS). */
export interface Trait {
  id: string;
  tier: number; // its own, never higher than its part's: how strong it is
  off?: boolean; // a passive that can be toggled, switched off: it does nothing and costs no strain (src/sim/passives.ts)
}

/** One part of a weapon (src/data/weapons.ts, PART_SLOTS). */
/** What a bind slot can hold: one of the skills of the weapon in your hands (by its place among them), your robe's art, or your transformation. */
export type Bind = 'skill1' | 'skill2' | 'skill3' | 'art' | 'form';
/** One set of binds. slots: one for each key of BINDS.keys (null: nothing on that key). passives: which toggled passives are on in this set, by a key of the item and the place (src/sim/binds.ts). */
export interface BindSet { slots: (Bind | null)[]; passives: Record<string, boolean> }

/** What a part's skill place holds: a piece of a weapon skill (three matching ones make it), or the whole of one (src/data/mastery.ts, PART_SKILLS). */
/** What a pull of the slot machine offers: for each reel that spun, a new part, and the stat lines it would bring. Nothing of it is on the weapon until it is taken (owner's brief, archive N92: "Keep Old vs. Take New"). */
export interface SpinOffer { gearId: number; parts: (Part | null)[]; rolls: Record<string, number> }

/** A part that is on no weapon, in your bag of parts (src/sim/smithing.ts): the part, the stat lines it carries, and the kind of weapon (or of robe, or of boots) it was made for or taken from. A robe's Lining carries its extra stat (Part.stat) and a Sash or a Binding its art (Part.skill). */
export interface LoosePart { part: Part; rolls: Record<string, number>; baseId: string }
/** What a cultivator keeps across lives besides the true form (owner, archive N96, "A"). smith: Blacksmithing experience for each player, by id (absent or below 0: never taught). */
export interface Kept { smith: number[]; wiki?: Record<string, number>[] } // wiki: what each player knows, as counts (src/sim/wiki.ts)

export interface PartSkill { id: string } // a whole ability (owner's brief, archive N92: no pieces of skills on weapons)

export interface Part {
  slot: string; // 'blade', 'hilt', 'handle'...
  skill?: PartSkill | null; // its skill place, beside its trait slots (null or absent: empty). A weapon's skills are read through weaponSkills (src/sim/partskills.ts)
  rarity: number; // its own: this is what multiplies the stat lines the part carries
  land: string | null; // the land it was found in
  plain?: true; // forged of a material of the overworld, which is no land's (src/sim/smithing.ts): it sells for scrap, loose or fitted (lootWorth, src/sim/market.ts)
  els?: Partial<Record<Element, number>>; // its elemental rolls: how good it is at each element it is made of (src/sim/elements.ts, weaponElements turns them into the weapon's numbers). Absent or empty: none
  stat?: string | null; // a robe's Lining, while it is OFFERED by the slot machine or lies loose in your bag of parts: the extra stat it would bring (on the robe itself the stat is Armor.stat)
  traits?: (Trait | null)[]; // its trait slots, null = empty. Always read through traitsOf (src/sim/gear.ts), which keeps it the right size for the part's tier
}

export interface Gear {
  id: number;
  baseId: string;
  rarity: number; // index into RARITIES
  rolls: Record<StatLine, number>; // the "lines": multiplier per stat
  breakthroughs: number;
  durability: number;
  parts?: Part[]; // any number, and they hold the weapon's traits. A weapon from before there were parts has none, and reads as every part being of the weapon's own rarity
  aff?: number; // affinity: how much this one weapon has been used (src/data/mastery.ts)
  spun?: number; // how many pulls it has had at a slot machine (its first is free: src/sim/machine.ts)
  // qi travels with the weapon (so a weapon in your second slot, in storage or on the floor keeps what it had)
  mag: number;
  reserve: number;
}

// Robes and boots: worn, not held. They soak up damage, add a stat, and sometimes carry an art.
export type ArmorSlot = 'robe' | 'boots';
export interface Armor {
  id: number;
  slot: ArmorSlot;
  baseId: string;
  rarity: number;
  roll: number; // how good this one's armour is (like a weapon's lines)
  stat: string | null; // robes: the extra stat it gives (see ROBE_STATS)
  statRoll: number;
  art: string | null; // the art woven into it, if any (see ARTS)
  artOff?: boolean; // boots: their art is a passive, and it is switched off (src/sim/passives.ts)
  durability: number;
  parts?: Part[]; // its three parts (src/data/armor.ts, ARMOR_SLOTS), each with a tier and a material of its own. Always read through armorParts (src/sim/gear.ts): one from before they had parts reads as all of its own rarity
  spun?: number; // pulls of the slot machine it has had (absent = 0: its first is free)
  locks?: string[]; // (from before robes and boots went to the slot machine: dropped when a save is loaded)
  breakthroughs?: number; // absent = 0
}
export type Item = Gear | Armor;

// D-custom — how your cultivator looks. Indexes into the lists in src/data/looks.ts.
export interface PlayerLook { hair: number; hairColor: number; band: number; skin: number; robe: number }

/** One piece of furniture in your house. */
export interface Furniture { id: string; tx: number; ty: number; solid: boolean }

export type MenuKind = 'furnace' | 'healer' | 'shop' | 'merchant' | 'smith' | 'storage' | 'tower' | 'waystone' | 'road' | 'inn' | 'carriage' | 'market' | 'hall' | 'camp' | 'found' | 'ascend' | 'stele' | 'rebirth' | 'decorate' | 'furniture' | 'mirror' | 'altar' | 'craft' | 'way' | 'plot' | 'worldMap' | 'meet' | 'talk' | 'parley' | 'held' | 'prelude' | 'mark'; // meet: stopped on a road, and asked for a toll or the price on your head; wait: lying in wait, somebody comes (src/sim/travel.ts): neither has a prop. worldMap: the map of the world (src/sim/atlas.ts): it has no prop, and is opened by a key
/** what lies in the furnace: the weapon in your hands, or the robe or boots you wear */
export type FurnaceItem = 'weapon' | 'robe' | 'boots';
export type MenuState = null | { kind: MenuKind; propId: number; tx?: number; ty?: number; item?: FurnaceItem; party?: number; who?: string; talk?: TalkState };
/** A conversation with one of the world's people (src/sim/dialogue.ts): what has been said, and the topic he has asked "why do you want to know?" about. Never saved. */
export interface TalkLine { you: string; narr: string; says: string }
export interface TalkState { log: TalkLine[]; n: number; ask?: string; offer?: true; bout?: 'trial' | 'practice' } // offer: he has said what he would be hired as, and waits for the answer (src/sim/hire.ts) // party: the menu 'meet': which party of the roads asks (src/sim/roads.ts)

export interface Player {
  id: number;
  x: number; y: number;
  aim: number; // radians
  // dash (Shift) and parry (Space)
  dashT: number; dashCd: number; dashX: number; dashY: number;
  dashN: number; // dashes ready to use (boots can give a second one)
  parryT: number; parryCd: number;
  parryMult: number; // the parry chain: what a parry gives back is multiplied by this
  parryChainT: number; // the chain is lost when this runs out
  parryCaught: boolean; // this press of parry caught something
  parryNext: number; // what the chain becomes when this press is over
  parryFlash: number; // counts down after a successful parry (for the screen)
  slowT: number; weakT: number; // debuffs
  tickT: number; // time until a pool / cloud can hurt again
  // two weapon slots. null in your hands = bare fists
  weapon: Gear | null;
  offhand: Gear | null;
  // what you wear
  robe: Armor | null;
  boots: Armor | null;
  artCd: number; // time until your robe's art can be used again
  look: PlayerLook;
  switchT: number;
  burstLeft: number; burstT: number; // burst weapons
  charge: number; // charge weapons: how long the button has been held
  bloom: number; // extra spread built up by holding the button
  reloadT: number;
  drawing: boolean; // recharging with no spare qi (slow, free)
  fireCd: number;
  kickCd: number;
  prof: Record<string, number>; // proficiency: practice with each kind of weapon (src/data/mastery.ts)
  machines: string[]; // the slot machines pulled at in this life (the first pull at each is free: src/sim/machine.ts)
  offer: SpinOffer | null; // the new parts of the last pull, waiting to be taken or left (src/sim/machine.ts). Not saved: a reloaded game kept the old parts
  heat: Record<string, number>; // how warm each slot machine is, for this player, in this life (src/sim/machine.ts)
  leans: Record<string, number>; // the tier each machine leans toward: the last weapon fed to it, until its feature next wakes
  fed: Record<string, string[]>; // what was fed to each machine since its last pull: the material of each fed part (a land's id). They skew what the NEXT pull's parts are made of, then are used up (src/sim/machine.ts)
  parts: LoosePart[]; // loose parts, forged or taken off a weapon, waiting to be fitted (src/sim/smithing.ts)
  purity: Record<string, number>; // how pure each material in the pack is, 0 to 1: a stack holds one blended purity (owner, archive N96, N97)
  lessons: number; // free Blacksmithing lessons owed by a smith: one for every floor cleared since you were taught (owner, archive N95)
  spares: Gear[]; // spare weapons, carried in the pack and not fought with (src/sim/spares.ts)
  sheathed?: boolean; ground?: string; // the weapon is put up, on the ground of a settlement, a room or your house (src/sim/reach.ts; never saved)
  holdE: { id: number; t: number } | null; // E is down on a weapon on the ground while both hands are full: let go to pack it, keep holding to swap (not saved)
  skillUsed?: Record<string, number>; // how many charges of each weapon skill are spent and resting (never saved; none: one, while it rests). A skill you have twice over has two charges: src/sim/abilities.ts
  skillRest: Record<string, number>; flurryT: number; // each weapon skill's rest, by the skill's id (never saved); daggers cutting for free
  binds: { set: number; sets: BindSet[] }; // your bind slots: which set is up, and what each set holds (src/sim/binds.ts)
  practice: Record<string, number>; // practice with each row of the table of skills that has a rest time, for this life (src/sim/practice.ts)
  fireHeld: boolean; swingBuf: number; rootT: number; // melee: was the button down last step; a press waiting to swing; held still by a swing
  // STRAIN (src/sim/strain.ts; none of it is saved). `strain` rises with everything you do and falls by itself.
  strain: number;
  pushes: number; // timed presses left to push past your tolerance with
  over: number; // pushes made with none left, since strain last fully recovered (0: the next one is a faint)
  push: { row: string; t: number; ring: number; rings: number } | null; // a ring is closing on you: press the same key again as it meets its mark
  pushGo: { row: string; t: number; rings: number; stun: boolean } | null; // the press was passed: that one thing may go, this step
  price: { kind: 'faint' | 'health' | 'stun'; t: number } | null; // what the push costs your body, a moment after the thing itself
  stunT: number; stunKind: 'miss' | 'faint' | 'health' | 'super' | null; // still, and without controls
  maxedT: number; // you held a key at your limit and nothing happened (for the screen)
  linger: number; // how much of your strain is WEARINESS, the slow kind (0 to strain); the rest is the sudden kind (src/sim/strain.ts)
  quiet: number; // seconds since you last spent strain: the sudden kind drains once you have recovered (STRAIN.recoverHold)
  dashWarm: number; // seconds left in which another dash costs strain (0: the next dash is free, STRAIN.dashChain)
  kickHeld: boolean; // was the kick key down last step
  swingT: number; // counts down after a melee swing, punch or kick (for the screen)
  riposteT: number; // counts down after a blade's swing: an enemy's melee blow that lands in this time is turned aside
  moving: boolean;
  hp: number; maxHp: number;
  gems: number;
  level: number; xp: number; // cultivation
  boon: number; // the true form's gift to this life: this much more strain tolerance (0.16 = +16%; it was health and damage before N76)
  frail?: boolean; // Broken: lighter blows, less health, slower (set each step from Run.broken: src/sim/broken.ts; never saved)
  rested?: number; // a night in your own bed: this much more strain tolerance while it lasts (set each step from Run.rested: src/sim/farming.ts; never saved)
  boostT: number; boostStacks: number; // battle momentum
  invuln: number;
  hurtT: number;
  dead: boolean;
  deathX: number; deathY: number;
  menu: MenuState;
  kills: number;
  blood2: Record<string, number[]>; // elder (tier 2) blood drunk, the same way
  blood: Record<string, number[]>; // monster blood drunk: for each land, which floors' potions (src/sim/blood.ts)
  form: string | null; // the true monster you have become (a land's theme); one a life for now
  bloodAsk: { id: string; t: number } | null; // a potion that would end your other blood has asked: press again to drink it (never saved)
  formT: number; formCd: number; webT: number; // transformed for this long; ready again in this long
  belt: (string | null)[]; // three kinds of thing to eat, on keys 1 to 3 (src/sim/belt.ts)
  beltCd: number;
  buffs: { might: number; swift: number; guard: number }; // seconds left of each (from qi fruits)
  pack: Record<string, number>; // what you have gathered: a count for each resource id (src/sim/inventory.ts)
}

// A friendly fighter called up by an art. It fights beside you for a while, then fades.
export interface Ally {
  id: number;
  ownerId: number;
  kind: string;
  x: number; y: number;
  life: number;
  cd: number;
  damage: number;
  facing: number;
  moving: boolean;
  dead: boolean;
  // A DEFENDER OF A PLACE (a militiaman, a wall's archer: src/sim/siege.ts): he has a post instead of an owner, no time
  // that runs out, and health; an archer has a range and does not leave his post
  post?: { x: number; y: number };
  hp?: number; maxHp?: number;
  range?: number;
  // A FIGHTER OF THE PARTY'S HOUSEHOLD who walks with it (src/sim/hire.ts): which hand he is, and his name. He has health; nothing of him is kept here
  hand?: number; name?: string;
}

/**
 * A BATTLE AT A GATE, while it is fought (src/sim/siege.ts; never saved, never on a `Floor`): the place; how many the
 * host is, how many have come in and how many are down; the seconds fought, when the next wave comes, and how long
 * they have held the square; where they come in and where the square is; who they are.
 */
export interface Battle {
  node: number; total: number; sent: number; fell: number; t: number; next: number; hold: number;
  gx: number; gy: number; sx: number; sy: number;
  level: number; blade: string; archer: string; lead?: string; leadId?: number; by: string;
  militia: number; walls: number;
  camp?: true; // fought at the fire of the party's own camp (src/sim/outlaw.ts), not on a settlement's square
  held?: number[]; // the soldiers who marched here in the party's sight and stand before the gate (their ids): they come in with the first wave, or the moment one of them is struck
}

export interface Enemy {
  id: number;
  host?: true; // one of a host at a gate (src/sim/siege.ts)
  runs?: number; // running from a fight (the last of a robbed cart's people: src/sim/roads.ts): he fights nobody and makes for his home spot, at this share of his speed
  march?: number; // on the march: idle, it walks to its home round the walls at this share of its speed, instead of milling about where it was placed
  slot?: number; // a tower floor's own: its place in the floor's first filling, the same on every visit (src/sim/refill.ts)
  place?: number; // on the land: the wild place it was set down in (src/sim/wild.ts). Its `slot` is counted within that place
  pack?: number; // on the land between the places: the chunk whose pack it is one of (src/sim/wildland.ts)
  party?: number; // on the land: one of a party of the roads made bodies (src/sim/muster.ts): the party's id. Its `slot` is its place in the column
  spar?: true; // he is faced in a bout on a school's mats: a blow on him is a touch, and does no harm (src/sim/schools.ts)
  peace?: true; // ...while nobody has drawn steel on that party: it fights nobody, notices nobody, and walks where its column walks
  who?: string; // one of the world's people seen as a body (src/sim/presence.ts): a named person 'p<id>', or a resident 'f<settlement>:<row>'. He is at peace until struck
  walk?: { x: number; y: number; back?: true }; // ...the far end of his stroll
  look?: string; // the picture he is drawn with, when it is not his row's own (one of the world's people: his row is how he fights, his look who he is)
  rung?: number; // THE SPINE: the rung of the Tower one of the world's people stands on (src/sim/spine.ts). A body with none is a beast, or of the Tower: no rung weighs on it
  told?: true; // ...the party has been told he stands above it (once a body)
  led?: { x: number; y: number }; // an archer who leads: where his mark stood when he began to draw (src/sim/enemies.ts)
  rush?: number; // a spearman of the watch: the seconds he has been kept out of his spear's reach (src/sim/enemies.ts: then he runs you down)
  comes?: { x: number; y: number; back?: true; lane?: number; tiles?: number }; // ...he answers a place's alarm: he walks to where the blow was struck, and draws when he sees the party (src/sim/alarm.ts)
  cart?: true; // ...its cart or coach: a body that rolls with the column, with a lock for health (src/sim/carts.ts). Broken open (health 0) it still stands
  stuck?: number; // ...seconds a body at peace has pushed at something in its way (then it finds the way round)
  leaves?: true; // one of a host that broke on the road: he runs, and is gone once nobody is near
  back?: true; // on the land: it has strayed too far from where it lives, or onto settled ground, and is walking home; it notices nobody until it is there (src/sim/window.ts)
  burnT?: number; burnDps?: number; burnTick?: number; // set alight by a demon form
  // A RUNE WORLD'S OWN (the `rune-tower` branch; never saved). A sparring partner's mind (src/sim/fighter.ts); footing (src/sim/poise.ts); venom and bleeding (src/sim/runeExec.ts)
  fighter?: import('./fighter').Mind;
  poise?: number; poiseMax?: number; poiseT?: number; crackT?: number; airT?: number;
  venomT?: number; venomDps?: number; bleedT?: number; bleedDps?: number; dotTick?: number;
  burnBy?: number; // the id of the player who lit it: a kill by the fire is theirs (enemies are never saved)
  webbed?: boolean; // standing in a web this step
  type: string;
  level: number;
  x: number; y: number;
  hp: number; maxHp: number;
  state: string;
  stateT: number;
  cd: number; // attack cooldown
  cd2: number; // second cooldown (rally, counter...)
  dirX: number; dirY: number;
  homeX: number; homeY: number;
  spawnX: number; spawnY: number; // where it was placed (it goes back here when the floor resets after a death)
  facing: number; // -1 or 1
  moving: boolean;
  hurtT: number;
  buffT: number;
  stunT: number; // parried or kicked: cannot act, takes extra damage
  frozenT: number; // frozen by an art: cannot act
  // what an element has done to it (src/sim/elements.ts). A burn uses burnT above
  chillT?: number; rootT?: number; sunderT?: number; dazeT?: number;
  elCd?: Partial<Record<EffectId, number>>; // seconds before each effect can take hold of it again
  aff?: Partial<Record<Element, number>>; // how much of it is each of its elements, rolled once (enemyAffinity)
  resRoll?: number; // how much above or below its kind's its resistances are, rolled once (plainResist)
  champion: boolean; // a mini boss leading its pack
  kx: number; ky: number; // knockback speed
  n: number; // shots fired so far in the current attack
  a: number; // spare angle (spirals)
  atk: number; // attacks made so far (to cycle through patterns)
  angry: boolean;
  seed: number;
  phase: number;
  bossRoom: boolean; // belongs to the guardian room: must be beaten to open the way up
  area: number; // which key area of the floor it belongs to (-1 = none: a wanderer, or the guardian room)
  risen: boolean; // has already come back from the dead once (the undead lands)
  called: boolean; // a guardian that has already called its guards back
  mods: { speed: number; damage: number }; // what its area and its land change about it
  dead: boolean;
}

export interface Projectile {
  id: number;
  kind: 'bolt' | 'shell' | 'beam' | 'reflect';
  look: string; // which picture to draw (proj_<look>)
  spin: boolean; // tumbles as it flies (otherwise it points the way it is going)
  fromPlayer: boolean;
  ownerId: number;
  gearId?: number; // the weapon a player's shot came from (for practice with it)
  elem?: Partial<Record<Element, number>>; // the elemental numbers of the weapon a player's shot came from (src/sim/elements.ts)
  x: number; y: number;
  vx: number; vy: number;
  damage: number;
  radius: number;
  life: number;
  pierce: number;
  bounces: number;
  charged: boolean;
  homing: number; // radians per second it steers toward the nearest player
  explode: number; // blast radius when it lands (0 = none)
  knockback: number;
  critBonus: number;
  lifesteal: number;
  effect: '' | 'slow' | 'weak'; // debuff applied to a player it hits
  effectTime: number; // how long that lasts (0 = the usual time)
  leave: number; // radius of the burning ground it leaves where it lands (0 = none)
  through?: number; // sky piercer: it flies through walls, and past its first wall it deals this share of its damage (0 = walls stop it)
  walled?: boolean; // ...it has been through a wall already
  unblockable: boolean; // cannot be parried
  parried: boolean; // an enemy shot the player sent back
  hit: number[]; // enemy ids already hit (for piercing)
  dead: boolean;
}

export interface Pickup {
  id: number;
  kind: 'gems' | 'qi' | 'health' | 'gear' | 'armor' | 'res' | 'pack' | 'load'; // res = one gathered thing; pack = a whole pack left by a death on Hard; load = a piece of a cart's load, fallen on the road (src/sim/carts.ts)
  good?: number; party?: number; // kind 'load': which good (0 food, 1 ore, 2 wood, 3 luxuries, 4 a strongbox's gems), and whose cart it fell from: it is that party's until it is picked up
  x: number; y: number;
  vx: number; vy: number;
  value: number;
  gear?: Gear;
  armor?: Armor;
  res?: string; // kind 'res': which resource
  pack?: Record<string, number>; // kind 'pack': what is in the bundle
  keep?: boolean; // dropped by a death on Hard: it stays put, and is remembered by the save
  said?: number; // kind 'load': when it last said that your pack is full
  age: number;
  dead: boolean;
}

export interface Shockwave {
  id: number;
  x: number; y: number;
  r: number; maxR: number; speed: number;
  damage: number;
  color: number;
  hit: number[];
  dead: boolean;
}

// A circle on the floor: first a warning, then it goes off, then (optionally) it lingers as a hazard.
export interface Zone {
  id: number;
  x: number; y: number; r: number;
  delay: number; // warning time left before it goes off
  life: number; // how long it lingers after going off
  damage: number; // when it goes off
  tick: number; // damage per second while standing in the lingering hazard
  effect: '' | 'slow' | 'weak';
  effectTime: number;
  look: 'blast' | 'pool' | 'cloud';
  color: number;
  dead: boolean;
}

// A beam that turns. First a thin warning line, then it burns.
export interface Beam {
  id: number;
  ownerId: number;
  angle: number; turn: number; // radians, radians per second
  delay: number; life: number;
  width: number; length: number; reach: number; // reach = where it currently hits a wall
  damage: number;
  color: number;
  dead: boolean;
}

export type PropKind =
  | 'portal' // the way up, inside a guardian room (or out of the tower from a ruler's throne room)
  | 'dojoBench' | 'dojoRack' | 'dojoDoor' | 'dojoGong' // the rune dojo's stations (src/sim/dojo.ts)
  | 'arrival' // where you arrive on a floor
  | 'furnace' // refining furnace
  | 'decor' // tall scenery
  | 'sealSign' // marks a guardian room's door
  | 'towerGate' | 'healer' | 'shop' | 'smith' | 'storage' // the overworld
  | 'inn' // a town's or a city's inn: a bed for the night (src/sim/rest.ts)
  | 'carriage' // a town's or a city's carriage post: a ride to another town or city (src/sim/travel.ts)
  | 'roadGate' // a road's gate in a place's edge (to: the place it leads to; days: the road's length on foot)
  | 'signpost' // beside a road's gate: it names the place the road leads to, and the party learns of it by coming near
  | 'waystone' // a temporary stone between your home and the Tower (src/sim/travel.ts)
  | 'plot' // a plot of tilled earth in the yard of your house: a picture of what the world holds planted there (src/sim/farming.ts)
  | 'board' // a market's board and counter, on the square of a settlement that trades (src/sim/market.ts)
  | 'stake' // a surveyor's stake on wild ground that can be settled: found a settlement of your own here (src/sim/founding.ts)
  | 'building' // a settlement's Town Hall or one of its buildings (look: 'hall', 'hallRuin', or a building of BUILDINGS): to look at
  | 'house' | 'npc' // overworld scenery
  | 'folk' // somebody in a settlement's streets, or a guard: to look at only (look: the character picture; walk: where their stroll ends)
  | 'rampart' // a corner tower of a settlement's heavy wall: to look at
  | 'chest' // treasure, out on a tower floor
  | 'shrine' // the sealed shrine of a key area
  | 'workbench' // in town: turns what you gathered into food and qi fruits
  | 'node' // a gathering spot in a key area (look = the resource; open = gathered)
  | 'brazier' | 'chime' | 'rune' | 'stone' | 'plate' // the pieces of a puzzle room's puzzle (open = lit / the stone rests on the plate)
  | 'towerSmith' | 'towerShop' // the hidden market: a blacksmith and a merchant inside the tower
  | 'home' | 'door' | 'mirror' | 'furniture' // your house (a door is also the way out of a room: src/sim/rooms.ts)
  | 'entry' // the door of a building you can walk into (look: which room of ROOMS; name: the school's own name)
  | 'fitting' // a thing that stands in a room (look: which, src/data/rooms.ts; use: the screen it opens)
  | 'stele' | 'worldGate' | 'altar'; // the Heavenly Realm

export interface Prop {
  id: number;
  kind: PropKind;
  x: number; y: number;
  open?: boolean; // portal, chest, shrine. node: gathered. decor: already shaken by a kick
  fruit?: boolean; // decor: holds its land's fruit (shown on it) until a kick knocks it down
  locked?: boolean; // a chest that will not open until its area is cleared
  area?: number; // the key area this belongs to
  rich?: boolean; // a vault's chest: luckier
  grand?: boolean; // the chest behind a puzzle room's warden: luckier still, and it may hold a tier the floor cannot drop
  look?: string; // npc: which character picture. furniture: which piece. node: which resource
  name?: string; // building: the name written over it, when it has one of its own (a stronghold, a landmark)
  walk?: { x: number; y: number }; // folk: the far end of their stroll (the screen walks them there and back); none = they stand
  plot?: number; // plot: which of the yard's plots it is (what grows in it is the world's: Overworld.fields)
  to?: number; days?: number; // a road's gate and its signpost: the place the road leads to, and its length in days on foot
  node?: number; // on the land (src/sim/window.ts): the place this stands in. The map under the party's feet may hold several places
  use?: 'inn' | 'hall'; // fitting: the screen of today's it opens (the inn's counter, the Hall's desk)
}

// The puzzle of a puzzle room (src/sim/trials.ts). Plain numbers, like everything on a floor.
export interface TrialState {
  kind: TrialKind;
  solved: boolean;
  pieces: number[]; // prop ids, in order: the braziers, the chimes, or the rune tiles
  seq: number[]; // chimes: the tune (which chime, by its place in `pieces`)
  at: number; // chimes: how many notes have been struck right so far
  showI: number; // chimes: the next note of the tune to play (-1 = it is not playing)
  showT: number; // chimes: time until that note
  heard: boolean; // chimes: the tune has played for whoever is standing there
  stood: boolean[]; // runes: is someone standing on each tile (so a step counts once)
  stone: number; plate: number; // stone: prop ids of the stone and of the mark (-1 = none)
  stoneAt: number; // stone: the tile it rests on, or is sliding to
  ice: number[]; // stone: the tiles it can slide over
}

// A key area of a tower floor: a hand-designed place with something to do in it (V3 stage 1).
export interface AreaState {
  id: number; // its place in floor.areas
  kind: string; // which entry of the land's set (src/data/areas.ts)
  name: string;
  activity: AreaActivity;
  hidden: boolean; // the hidden market, a puzzle room: not on the map until someone walks in
  tx: number; ty: number; w: number; h: number; // in tiles
  x: number; y: number; // its middle, in world pixels
  state: 'untouched' | 'entered' | 'cleared'; // stories attach to this (stage 7)
  spots: { x: number; y: number; leader: boolean }[]; // where its enemies stand
  nodes: { x: number; y: number }[]; // where resources will be (stage 2)
  chests: number[]; // prop ids
  shrine: number; // prop id, or -1
  door: number[]; // tile indexes of a vault's door, or a puzzle room's
  marks: { c: string; tx: number; ty: number }[]; // the lettered spots of a puzzle room's puzzle
  trial?: TrialState; // a puzzle room: its puzzle
  doorOpen: boolean;
  wave: number; // ambush: waves sent so far
  waveT: number; // ambush: time until the next wave
}

/**
 * A PARTY OF THE ROADS MADE BODIES on the land (src/sim/muster.ts), for as long as it is near the party of players.
 * Never saved: what happened to it is written back to the party itself as it leaves (src/sim/roads.ts, `noteMeet`).
 */
export interface Muster {
  party: number; // the id of the party (Overworld.parties)
  a: number; b: number; // the road it walks: from the place `a` to the place `b`
  s: number; // how far along that road's own line its head walks, in thousandths of a tile from the lower-numbered place's gate
  stood: number; // how many of its people have been set down
  carts: number; // ...and how many carts roll with them
  fell: number; // ...and how many of its people have fallen (a cart is no person)
  lead?: true; leadFell?: true; // one leads it (a captain, a chief), set down at its head; and he has fallen
  each: number; // how many of the party's people each of them stands for
  took: number; // the worth, in gems at the usual prices, of what you took from it
  peace: boolean; // nobody has drawn steel
  fought?: boolean; // steel was drawn, at some time
  ask?: 'toll' | 'price'; // what it asks of you: bandits a toll, a patrol the price on your head
  asked?: boolean; // ...and the question has been put
  paid?: boolean; // ...and you paid
  out?: boolean; // a band: it has stepped out of the trees onto the road; a patrol: it has left its road to come for you
  quiet: number; // seconds since any of you was near it, or in its sight (a band goes back to its trees, a patrol gives you up, a party you ran from walks on)
  t: number; // seconds since its question was closed unanswered (a patrol's patience)
  ran?: true; // the last of a cart's people has broken and run (once)
  runner?: number; // ...the id of his body, while he runs
  fled?: number; // ...and so many got away: gone from the map, and alive to tell
  halt: number; // seconds it stands still yet (a band has stopped it, as the world's dice decided: shown, not fought); a band: seconds it stands out on the road for that
  shown?: number; // ...and that has been shown, on this stop of its road
  home?: true; // its people are walking back to their column after a fight or a chase: they notice nobody
  host?: { total: number; full: number; lead?: string; level: number; blade: string; archer: string; by: string }; // a host: how many soldiers march now, how many it was sent with, who leads them, and the rows of its soldiers
  broke?: true; // a host: it has broken and runs (src/sim/battle.ts, `routHost`)
}

export interface Floor {
  def: FloorDef;
  dealt?: number[]; // the ids of the vault and the puzzle rooms that were emptied before you left this floor and came back (Run.reach.taken)
  band?: number; // a wild place, for this visit only: how many bandits of its camp stood there when you arrived and still stand (src/sim/wild.ts)
  slots?: number[]; roomSlots?: number[]; // a tower floor, for this visit only: the numbers of the enemies that were there when you arrived, and of those of the guardian's room (src/sim/refill.ts)
  again?: boolean; // you have cleared this floor before in this climb and walked back down: its chests are already empty
  w: number; h: number;
  /**
   * THE LAND (the continuous world, archive N145; src/sim/window.ts): the tile of the land this map's top left corner
   * lies on. Everything that stands or moves is at its TRUE spot on the land, and the map under the party's feet is a
   * window that slides with it. Every other map (a floor of the tower, your house, a place built by itself) begins at 0, 0.
   * READ A TILE ONLY THROUGH `tileAt` (src/sim/map.ts), which knows of the corner: tests/window.test.ts fails on any other read.
   */
  ox: number; oy: number;
  land?: LandWindow; // the window on the land: what it is made of now (never saved; laid again whenever the party crosses into another chunk)
  tiles: Uint8Array;
  props: Prop[];
  bossRoom?: { tx: number; ty: number; tw: number; th: number; doorX: number; doorY: number }; // interior, in tiles; door in world pixels
  gate: number[]; // tile indexes of the guardian room doorway
  gateClosed: boolean; // the doorway is sealed while the fight is on
  fightT: number; // seconds since the fight started
  spawn: { x: number; y: number };
  time: number;
  mercyT: number;
  objectiveDone: boolean;
  bossAwake: boolean; // has the guardian room fight started
  areas: AreaState[];
  keys: number; // vault keys the party holds on this floor
  webs: { id: number; x: number; y: number; life: number }[]; // left by a spider form: enemies in one are slowed
  risers: { type: string; level: number; x: number; y: number; t: number; area: number }[]; // the dead, about to rise again
  stock: ShopItem[]; // what the hidden merchant of this floor has for sale (empty when there is none)
}

/**
 * The window on the land under the party's feet (src/sim/window.ts): the chunk in its middle, the chunks it is laid from
 * (the screen paints them), which ground each of its tiles is, the places set into it (each still built by
 * src/sim/nodes.ts), and a number that goes up each time it is laid again.
 */
export interface LandWindow {
  cx: number; cy: number; chunks: Chunk[]; ground: Uint8Array; stands: Stand[]; rev: number;
  /** the land between the places, chunk by chunk (src/sim/wildland.ts): how many beasts of its pack were set down, and its thing to gather */
  wild: Map<number, ChunkWild>; /** the day the map last looked at what the world has changed on it */ day: number;
  /** the parties of the roads that are bodies on this map now, by party (src/sim/muster.ts). (Nothing lasting: a toll paid is the band's own memory, `Party.paid`) */
  musters: Map<number, Muster>; /** the first load picked up on this map has said where it goes */ loadTold?: boolean;
}

// Where the party is.
export type Location =
  | { kind: 'overworld'; nodeId: number } // a place of the world's graph (Overworld.nodes): built from the world's state each time you arrive (src/sim/nodes.ts)
  | { kind: 'land'; near: number } // on the land between the places (the continuous world: src/sim/window.ts). near: the place whose country this is (the nearest)
  | { kind: 'tower'; segment: number; floor: number } // segment = how far up the climb (0 = the first land of this world)
  | { kind: 'house' }
  | { kind: 'room'; node: number; room: string } // inside a building of the place `node` (a row of ROOMS: src/sim/rooms.ts). Never saved: a save made in a room wakes in its place
  | { kind: 'test' } // the test room: a world of its own, never saved (src/sim/testroom.ts)
  | { kind: 'heaven' };

// One thing for sale, in the overworld shop or at a hidden merchant's.
export interface ShopItem { item: Item; price: number }

// A finished journey, kept for good (D47, D42: V2 turns these into the true form).
export interface RunRecord {
  outcome: 'ascended' | 'fallen';
  difficulty: DifficultyId;
  seed: number;
  level: number;
  kills: number;
  deaths: number;
  seconds: number;
  segmentsCleared: number;
  year: number;
  weapon: string; // the weapon in hand at the end
  // V2: what the life was worth to the true form (D52), and the deeds that made it so
  value: number;
  champions: number; chests: number; breakthroughs: number;
  areas: number; // key areas cleared (V3)
  lands: string[]; // the order this world's lands came in
  imprint: string | null; // what was copied to the true form from this life (D51)
  where: string; // where it ended
  at: number | null; // real-world time it ended (ms since 1970); stamped by whoever saves it
}

// The journey in progress: everything about it that is not on the current floor.
export interface Run {
  seed: number; // decides the layout of every floor of this world, and the order of its lands
  order: number[]; // which land (index into SEGMENTS) stands at each step of the climb
  incarnation: number; // 1 = your first life
  boon: number; // the true form's gift to this life: this much more strain tolerance (0.16 = +16%; it was health and damage before N76)
  imprinted: boolean; // has this life's one copy to the true form been made (D51)
  house: Furniture[]; // D10
  champions: number; chests: number;
  areas: number; // key areas cleared in this life (V3)
  gathered: number; // things gathered in this life (V3 stage 2)
  /** the highest floor reached in the land being climbed (kept in the overworld, so you can leave part way and come back; null once a land is finished): floors below it have been cleared before. taken: what you took from that floor before leaving it, down or out (the spots of the chests you opened, the vault and the puzzle rooms you emptied), so that coming back does not fill them again */
  reach: { segment: number; floor: number; taken?: { chests: string[]; rooms: number[] }; floors?: Record<number, FloorMemo> } | null;
  difficulty: DifficultyId;
  segmentsCleared: number;
  year: number;
  storage: Item[];
  shop: ShopItem[];
  ascended: boolean;
  kills: number; deaths: number; seconds: number; refines: number; breakthroughs: number; parries: number; gemsEarned: number;
  /** which making of its world this life last stood in (Overworld.made). A world made again by a newer worldgen is another world under the same seed: the life then wakes at its (new) home (src/sim/save.ts) */
  made?: number;
  /** the places this life has learned of: stood in, or named by a signpost it came near (beside what every life knows: src/sim/atlas.ts). Kept with the life, so it outlives a world made again from its seed and date */
  seen?: number[];
  /** the shelves of the shops of other places this season, by place (src/sim/shops.ts): the home's shop is `shop` */
  stock?: Record<number, { season: number; items: ShopItem[] }>;
  /** the place of the last bed slept in: where this life wakes after a death (src/sim/rest.ts). None: its home */
  bed?: number;
  /** The day the party last woke from a bed (src/sim/rest.ts): it lies down again only after half a day awake (the owner, archive N130, answer 7). */
  woke?: number;
  /** Perception and Presence, and the marks toward the next step of each (src/sim/pillars.ts): the life's. */
  pillars?: { per: number; pre: number; perMarks: number; preMarks: number };
  /** BROKEN (src/sim/broken.ts): the party fell on the land, and is weak until this day. eased: the day what was left was last cut in half (a bed, a sacred peak). */
  broken?: { until: number; eased?: number };
  /** The day the party last sat at a sacred peak (src/sim/peak.ts): once a day. */
  sat?: number;
  /** Floors of the Tower this life has cleared: its rung (src/sim/spine.ts). */
  seals?: number;
  /** A night in your own bed leaves the party rested until this day: a little more strain tolerance (src/sim/rest.ts). */
  rested?: number;
  /** What lies in the larder of your house: food kept out of the pack (src/sim/farming.ts). */
  larder?: Record<string, number>;
  /** How many dishes each inn's kitchen has sold the party, and on which day (a kitchen has only so many a day). By place. */
  kitchen?: Record<number, { day: number; n: number }>;
  /** what this life remembers of the wild places it fought in, by place (src/sim/wild.ts): who is beaten and when each is back */
  wilds?: Record<number, WildMemo>;
  /** what this life remembers of the land between the places (src/sim/wildland.ts): packs beaten, spots gathered. A short list with a top */
  land?: LandMemo[];
  /** on Hard: what a death dropped on floors the party is not on, by place (src/sim/left.ts) */
  left?: { at: string; drops: FloorDrop[] }[];
}
/**
 * What the climb remembers of a floor of the tower it has fought on (src/sim/refill.ts). day: when the party left it.
 * away: for each enemy beaten (by its place in the floor's first filling), the day it is back. hurt: the health left
 * to each enemy that was wounded and lives (0 to 1). cleared: for each key area cleared, the day until which it stays so.
 */
export interface FloorMemo { day: number; away: Record<number, number>; hurt?: Record<number, number>; cleared?: Record<number, number> }
/** What a life remembers of a wild place (src/sim/wild.ts): as a floor's, and `band`: the day the bandit camp it remembers was made (another camp is another band). */
export interface WildMemo { day: number; away: Record<number, number>; hurt?: Record<number, number>; band?: number; got?: Record<number, number> } // got: for each gathering spot emptied (by the tile it stands on, x + y * the map's width), the day it has grown back
/** A thing a death left on a floor: a piece of gear, or a whole pack. */
export interface FloorDrop { x: number; y: number; item?: Item; pack?: Record<string, number> }

import type { ChunkWild } from './wildland';
import type { Chunk } from './chunks';
import type { LandMemo } from './wildland';
import type { Stand } from './land';
// A world's lasting state (the overworld: its clock, places, settlements, factions and chronicle) is src/sim/overworld.ts.
export type { Overworld, ShelvedWorld } from './overworld';
import type { Overworld, ShelvedWorld } from './overworld';

// Things that happened this step, for the screen and speakers to react to.
export type SimEvent =
  | { type: 'rune'; what: string; x: number; y: number; a?: number; b?: number; c?: number; text?: string; runes?: string[]; color?: number; id?: number } // everything a rune world shows and sounds (src/game/runeView.ts reads `what`)
  | { type: 'shot'; x: number; y: number; weapon: string }
  | { type: 'arrow'; x: number; y: number; tx: number; ty: number } // a defender's arrow, from a wall's archer to whom it struck (src/sim/siege.ts)
  | { type: 'swing'; x: number; y: number; aim: number; range: number; arc: number; kind: 'weapon' | 'punch' | 'kick' }
  | { type: 'damage'; x: number; y: number; amount: number; crit: boolean; toPlayer: boolean; el?: Element; match?: number } // el: the element the hit is shown as; match: 1 the target is weak to it, -1 it resists it or stopped all of it
  | { type: 'element'; effect: EffectId; el: Element; x: number; y: number } // an element's effect took hold of an enemy
  | { type: 'kill'; x: number; y: number; enemy: string }
  | { type: 'pickup'; kind: string; value: number; playerId: number }
  | { type: 'spin'; gearId: number; landings: ('locked' | 'same' | 'up')[]; jackpot: boolean; free: boolean; feature: boolean; all: boolean; landed: (number | null)[]; from: number[]; playerId: number }
  | { type: 'smith'; what: 'learned' | 'lesson' | 'done' | 'level'; level: number; gained: number; playerId: number } // Blacksmithing: taught for the first time, a free lesson, nothing left to teach here, a level from your own work
  | { type: 'fitted'; playerId: number } // a loose part was fitted onto a weapon
  | { type: 'forged'; tier: number; land: string | null; paid: boolean; playerId: number } // a part was forged
  | { type: 'extract'; ok: boolean; tier: number; paid: boolean; playerId: number } // a part was taken off a weapon: whole, or shattered
  | { type: 'took'; gearId: number; taken: number; playerId: number } // the offer of a pull was answered: how many new parts were taken
  | { type: 'feed'; tier: number | null; mats: string[]; playerId: number } // a spare weapon was fed to the slot machine: its tier, and what its parts were made of. A gathered material: no tier
  | { type: 'counter'; x: number; y: number }
  | { type: 'counterStance'; x: number; y: number }
  | { type: 'text'; x: number; y: number; text: string; color: number }
  | { type: 'notice'; text: string; color: number } // a short line for the party that belongs to no spot in the world (a new page in the wiki, a place put on your map): the screen shows it in a lane of its own, clear of the big words in the middle
  | { type: 'sound'; name: string }
  | { type: 'floor'; same?: true } // same: the place the party stands in was drawn again (something was built in it): no arrival
  | { type: 'land' } // on the land: the map under the party's feet was laid again round it (src/sim/window.ts). Nothing moved; the screen makes pictures for what came onto it
  | { type: 'arrive'; node?: number; left?: number } // on the land: the party walked onto the ground of the place `node` (its name is said), or off the ground of `left` into the open land
  | { type: 'shockwave'; x: number; y: number }
  | { type: 'dash'; x: number; y: number }
  | { type: 'parry'; x: number; y: number; melee: boolean }
  | { type: 'explosion'; x: number; y: number; r: number }
  | { type: 'zone'; x: number; y: number; look: string; color: number }
  | { type: 'levelUp'; x: number; y: number; level: number }
  | { type: 'death'; playerId: number }
  | { type: 'strain'; what: 'ring' | 'pass' | 'miss' | 'faint' | 'health' | 'super' | 'rested'; playerId: number } // src/sim/strain.ts
  | { type: 'respawn'; mode: 'wear' | 'drop' | 'kept'; at?: number; fell?: true } // at: the place of the bed you wake in (none: the start of the floor) // kept: the test rule that death costs nothing
  | { type: 'segmentCleared'; segment: number }
  | { type: 'ascended' }
  | { type: 'bossRoomCleared' }
  | { type: 'bossRoomEntered'; boss: string }
  | { type: 'art'; x: number; y: number; art: string; r: number }
  | { type: 'chest'; x: number; y: number }
  | { type: 'cut'; x: number; y: number } // a blade cut a shot out of the air
  | { type: 'riposte'; x: number; y: number }
  | { type: 'area'; id: number; what: 'entered' | 'cleared' | 'ambush' | 'key' | 'vault' | 'warden' }
  | { type: 'puzzle'; what: 'brazier' | 'chime' | 'wrong' | 'rune' | 'stone' | 'thud' | 'solved'; x: number; y: number; n?: number; of?: number } // a puzzle room's puzzle
  | { type: 'gather'; id: string; n: number; x: number; y: number; playerId: number } // something went into a pack
  | { type: 'trueMonster'; theme: string; playerId: number; tier?: number } // tier 2 = all of its elder blood is drunk
  | { type: 'form'; theme: string; x: number; y: number; playerId: number }
  | { type: 'bloodAsk'; id: string; lost: string[]; playerId: number } // drinking this ends the blood of these lands: asked once, before it is drunk
  | { type: 'bloodLost'; lost: string[]; x: number; y: number; playerId: number }
  | { type: 'mastery'; what: 'prof' | 'aff'; baseId: string; level: number; playerId: number }
  | { type: 'skill'; baseId: string; skill: string; x: number; y: number; playerId: number } // a weapon skill was used: the weapon's kind, the skill, and whether it was the weaker version
  | { type: 'bindSet'; set: number; on: number; off: number; playerId: number } // you went to your other set of binds: how many of your toggled passives it has on and off
  | { type: 'practice'; row: string; level: number; playerId: number } // a skill's practice reached a new level: it rests less
  | { type: 'eat'; id: string; x: number; y: number; playerId: number }
  | { type: 'shake'; x: number; y: number } // a kick shook a piece of scenery
  | { type: 'props' } // the furniture changed: redraw it
  | { type: 'imprint'; name: string }
  | { type: 'travel'; to: number; days: number; by?: 'carriage' } // the party walked a road to this place, in this many days, or rode there in a hired carriage (src/sim/travel.ts)
  | { type: 'camp'; name: string | null; x: number; y: number; beaten?: true; kept?: true } // the party beat the last bandit of the camp where it stands: the camp is gone from the world (name: a stronghold's)
  | { type: 'siege'; what: 'begun' | 'held' | 'lost'; title: string; sub: string } // a battle at a gate has begun or is over, in the screen's biggest words (src/sim/siege.ts)
  | { type: 'calendar'; year: number; season: number; newYear: boolean } // the clock passed into a new season (src/sim/calendar.ts)
  | { type: 'save' }; // a good moment to write the save

export type Action =
  | { type: 'rune'; op: string; n?: number; id?: string; value?: number; runes?: string[] } // everything a rune world's screens ask for (src/sim/dojo.ts)
  | { type: 'feed'; spare: number } // the slot machine: feed it spare weapon number `spare`
  | { type: 'takeParts'; reels: boolean[] } // the slot machine: of the new parts the last pull offered, take these (true) and leave the rest as they were
  | { type: 'feedMaterial'; id: string } // the slot machine: feed it one of a material from the pack
  | { type: 'spin'; locked: boolean[] } // the slot machine: spin every part of the weapon in the furnace that is not locked
  | { type: 'furnaceItem'; item: FurnaceItem }
  | { type: 'heal' }
  | { type: 'buy'; index: number } // from the stock of the shop (or hidden merchant) you are standing at
  | { type: 'buyQi' }
  | { type: 'repair' }
  | { type: 'forge'; hand: 'weapon' | 'offhand' | 'robe' | 'boots'; slot: string; id: string; paid: boolean } // the blacksmith: forge a part of this kind, for the weapon in that hand (or the robe or boots you wear), of this material (paid: he does it, at his level)
  | { type: 'fitPart'; hand: 'weapon' | 'offhand' | 'robe' | 'boots'; loose: number } // the blacksmith: fit loose part number `loose` onto the weapon in that hand, or onto the robe or boots you wear
  | { type: 'scrapPart'; loose: number } // the blacksmith: throw a loose part away
  | { type: 'extract'; spare: number; part: number; paid: boolean; worn?: 'robe' | 'boots' } // the blacksmith: take a part off a spare weapon, which is lost in the doing (worn: off the robe or the boots you wear instead, lost the same way)
  | { type: 'craft'; id: string } // at the workbench; a dish: at the stove in your house, or by an inn's kitchen for a fee
  | { type: 'plant'; crop: string } // a plot of your yard, or the planter in your house: one handful from your pack goes in
  | { type: 'harvest' } // the same plot: cut what is ripe, or clear what winter took
  | { type: 'larder'; id: string; out: boolean } // the larder in your house: all of one food in, or back out
  | { type: 'buyDish'; id: string } // an inn's kitchen: bread or a sandwich, made of the place's food
  | { type: 'store'; slot: 'weapon' | 'offhand' | 'robe' | 'boots' }
  | { type: 'take'; index: number }
  | { type: 'enterTower'; segment?: number } // segment: only in a world you have already ascended from, where any land can be climbed again
  | { type: 'ascend' }
  | { type: 'returnTown' }
  | { type: 'waystone' } // at a waystone: step through (src/sim/travel.ts)
  | { type: 'sleep' } // at an inn: sleep until morning (src/sim/rest.ts)
  | { type: 'buyGood'; g: Good; n: number } // at a market's board: buy so many of a good (src/sim/market.ts)
  | { type: 'sellGood'; id: string; n: number } // at a market's board: sell so many of a thing from your pack
  | { type: 'buyWare'; id: string; n: number } // at a market's board: buy so many of one of its other things (hemp cloth; what came down from the Tower)
  | { type: 'sellLoot'; ref: import('./market').LootRef; for?: Good } // at a market's board: sell a spare weapon, what you wear or a loose part for gems; or, with `for`, trade it for that good
  | { type: 'smelt'; n: number } // at a blacksmith of the overworld: so many Iron Ingots from your ironstone
  | { type: 'deed'; slot: number } // at a Town Hall's ledger: buy the building in this slot (src/sim/buildings.ts)
  | { type: 'collect'; slot?: number } // ...take what waits for you in one building you own here, or in all of them
  | { type: 'build'; b: import('../data/overworld').BuildingId } // ...build one in a free slot: it is yours
  | { type: 'give'; g: Good } // ...give all you carry of a good to the place's stores (toward a fallen Town Hall)
  | { type: 'raise' } // ...raise the fallen Town Hall, out of the place's stores
  | { type: 'found'; own: boolean; name: string } // at a stake on wild ground: found a settlement of this name, on your own or under the charter you hold (src/sim/founding.ts)
  | { type: 'charter' } // at the Town Hall of a kingdom's town or city: buy a charter to found a settlement near it
  | { type: 'order'; b: import('../data/overworld').BuildingId | null } // at the Town Hall of your own settlement: what it builds next (null: let it choose)
  | { type: 'claim'; yield: boolean } // ...answer the claim a kingdom has laid on it: yield, or refuse
  | { type: 'swear'; town: number } // ...swear it to the kingdom of this town
  | { type: 'stall'; id: string; out: boolean } // ...leave all of one thing at your market stall here to be sold, or take it back
  | { type: 'ride'; to: number } // at a carriage post: hire a carriage to this town or city (src/sim/travel.ts)
  | { type: 'travel'; to: number } // on the world map (a place you know): walk there, the quick way (src/sim/travel.ts)
  | { type: 'lieInWait'; to: number } // at a road's signpost: watch that road until somebody comes (src/sim/travel.ts)
  | { type: 'voice' } // V: call out to the one who speaks for those you fight (src/sim/parley.ts)
  | { type: 'parley'; id: string } // an answer on the strip of words in a fight: a row of parleyRows
  | { type: 'meetFace' } // asked for a toll or a price: face them down (src/sim/parley.ts)
  | { type: 'rise' } // the dark screen of a fall on the land is closed: the party gets up (src/sim/fall.ts)
  | { type: 'mend' } // at a healer: what is Broken is mended, for gems (src/sim/fall.ts)
  | { type: 'prelude'; pick: number } // the Fate Prelude's card in hand: 0 or 1 a choice, -1 skip it, -2 skip all (src/sim/prelude.ts)
  | { type: 'held'; what: string } // held in a cell or a camp: serve, pay, break out, slip away (src/sim/defeat.ts)
  | { type: 'meetChoice'; pay: boolean } // asked for a toll or a price on the road: pay it, or draw steel (src/sim/roads.ts)
  | { type: 'camp'; what: 'break' | 'keep' | 'take' | 'sleep' | 'leave' } // at a camp's fire: break a beaten camp or keep it; as its chief, take your share, sleep, or send the band away (src/sim/outlaw.ts)
  | { type: 'payPrice' } // at a Town Hall: pay the price on your head there (src/sim/wanted.ts)
  | { type: 'leave'; to: 'down' | 'town' } // at the pad you arrive on: back down a floor, or out of the tower to the overworld (the way back up is the tower gate)
  | { type: 'rebirth'; difficulty: DifficultyId; echo: number } // a new incarnation. echo = which vault item to bring (-1 = none)
  | { type: 'revisit' } // from the Heavenly Realm, back to the world you left
  | { type: 'toHeaven' } // and back again
  | { type: 'imprint'; from: 'weapon' | 'offhand' | 'robe' | 'boots' | 'storage'; index: number }
  | { type: 'place'; id: string }
  | { type: 'removeFurniture' }
  | { type: 'rest' }
  | { type: 'setLook'; look: PlayerLook }
  | { type: 'cheat'; which: 'god' | 'kill' | 'keep'; on: boolean }
  | { type: 'steel' } // H: draw your weapon, or put it up (src/sim/reach.ts)
  | { type: 'spare'; i: number; hand: 'weapon' | 'offhand' } // the pack: spare weapon number `i` into that hand (src/sim/spares.ts)
  | { type: 'hand'; hand: 'weapon' | 'offhand'; to: 'pack' | 'ground' } // a weapon you carry ready: into the pack, or onto the ground
  | { type: 'dropSpare'; i: number } // the pack: leave spare number `i` on the ground
  | { type: 'roster'; id: number; what: 'follow' | 'wait' | 'yield' | 'refuse' | 'noword' | 'dismiss' } // HOUSEHOLD: a word to one of your hands (src/sim/hire.ts)
  | { type: 'meditate' } // at a sacred peak: sit (src/sim/peak.ts)
  | { type: 'say'; what: string } // to the one you speak with: one of talkOptions (src/sim/dialogue.ts)
  | { type: 'closeMenu' };

// What one player wants to do this step. The simulation only ever sees these.
export interface InputCmd {
  moveX: number; moveY: number;
  aimX: number; aimY: number; // world position being aimed at
  fire: boolean;
  kick: boolean;
  art: boolean; // use your robe's art
  dash: boolean;
  parry: boolean;
  switchWeapon: boolean;
  form: boolean; // transform into your true monster
  skill: number; // 1, 2 or 3 = use that skill of the weapon in your hands (in the order weaponSkills gives); 0 = nothing
  slot: number; // 1 to 4 = the key of that bind slot was pressed: it does whatever your set has bound to it (src/sim/binds.ts); 0 = none
  swapSet: boolean; // go to your other set of binds
  belt: number; // 1, 2 or 3 = eat what is in that place on your belt; 0 = nothing
  reload: boolean;
  map: boolean; // the map key was pressed this turn: open the world map, or close it (src/sim/atlas.ts)
  interact: boolean; // E was pressed this turn
  click?: boolean; // the left button went down this turn, on the world and under no screen (sheathed: it is E on what it points at, src/sim/reach.ts)
  interactHeld: boolean; // E is down
  rune?: number; // A RUNE WORLD: 1 to 4 = that technique's key was pressed this turn (src/sim/runePlay.ts)
  guard?: boolean; // ...the Qi Shield is held (src/sim/shield.ts)
  wskill?: boolean; // ...the weapon's own skill was pressed this turn
  actions: Action[];
}

export function emptyInput(): InputCmd {
  return { moveX: 0, moveY: 0, aimX: 0, aimY: 0, fire: false, kick: false, art: false, dash: false, parry: false, switchWeapon: false, form: false, skill: 0, slot: 0, swapSet: false, belt: 0, reload: false, map: false, interact: false, interactHeld: false, actions: [] };
}

export interface World {
  rune?: import('./runes').RuneState; // A RUNE WORLD (the dojo of the `rune-tower` branch): its techniques, shields and clashes. Never saved
  time: number;
  nextId: number;
  seed: number; // seeds the fight randomness (loot, crits, enemy choices); floor layouts come from run.seed instead
  loc: Location;
  floor: Floor;
  run: Run;
  records: RunRecord[]; // every finished journey on this save, oldest first
  vault: Item[]; // D51: what your true form holds, one thing copied from each life that ascended
  kept: Kept; // what is kept across lives besides the true form: the Blacksmithing level
  overworld: Overworld; // the lasting state of the world this life is lived in: it outlives the life (src/sim/clock.ts)
  shelf: ShelvedWorld[]; // the other worlds this save has known, the last lived in first: each waits for a life to come back to it (src/sim/worlds.ts)
  players: Player[]; // never assume there is exactly one
  enemies: Enemy[];
  allies: Ally[];
  /** Test switches (owner, 2026-12-18). Never saved: they are off again whenever the game is loaded. */
  cheats: { god: boolean; kill: boolean; keep: boolean; calm: boolean; lore?: boolean; map?: boolean; roads?: boolean; enemyHp: number; loot: number; time: number }; // test rules: never saved (src/sim/testrules.ts)
  projectiles: Projectile[];
  pickups: Pickup[];
  shockwaves: Shockwave[];
  zones: Zone[];
  beams: Beam[];
  events: SimEvent[];
  status: 'playing' | 'lost'; // lost = a Hardcore death: the journey is over
  parley?: import('./parley').Parley; // words in a fight: while it is set the world stands still (src/sim/parley.ts). Never saved
  fallen?: import('./fall').Fallen; // the party has fallen on the land and reads what was done with it: the world stands still (src/sim/fall.ts). Never saved
  fellTo?: { party?: number; who?: string }; // whose blow felled the last of the party, if it was one of the world's people (src/sim/defeat.ts). Never saved
  spar?: import('./schools').Spar; // a bout on a school's mats (src/sim/schools.ts). Never saved
  alarm?: import('./alarm').Alarm; // a place's alarm is raised (src/sim/alarm.ts). Never saved
  battle?: Battle; // a host is being fought at the gate of the place the party stands in (src/sim/siege.ts). Never saved
  test?: string; // this world is the test room, playing this scenario (src/data/testroom.ts). Never saved.
  testPeople?: true; // ...a scene of it in a place of the test world (Phase 4, piece 7): its people are bodies, can be hired, and can hold you, as in a life
  testDay?: number; // ...how many days a scene of it on a road has run (the test world's own clock stands still): the roads' people walk by it (src/sim/muster.ts)
  testT?: number; // the test room: how long its enemies have all been down
  deathT: number; // counts down after the whole party has fallen
  endT: number; // countdown before the end screen shows
}
