// The shapes of everything in the game world. No drawing or input code in here:
// this folder (src/sim) is pure game rules so it can later run on a server, or under a 3D screen.

import type { DifficultyId } from '../data/balance';
import type { FloorDef } from '../data/floors';
import type { StatLine } from '../data/weapons';

export const T_FLOOR = 0;
export const T_WALL = 1;
export const T_LOW = 2; // low obstacle: blocks walking, but shots fly over it
export const T_SOLID = 5; // invisible solid under a tall prop (furnace, pillar, market stall...)
export const T_BOSS = 6; // guardian room floor

export interface Gear {
  id: number;
  baseId: string;
  rarity: number; // index into RARITIES
  slots: (string | null)[]; // inscription (trait) ids, null = empty slot
  rolls: Record<StatLine, number>; // the "lines": multiplier per stat
  breakthroughs: number;
  durability: number;
  // qi travels with the weapon (so a weapon in your second slot, in storage or on the floor keeps what it had)
  mag: number;
  reserve: number;
  // refining furnace seals: sealed inscriptions / lines are not re-rolled, but each seal makes refining cost more
  lockSlots: boolean[];
  lockLines: StatLine[];
}

export type MenuKind = 'furnace' | 'healer' | 'shop' | 'smith' | 'storage' | 'tower' | 'ascend' | 'stele' | 'rebirth';
export type MenuState = null | { kind: MenuKind; propId: number };

export interface Player {
  id: number;
  x: number; y: number;
  aim: number; // radians
  // dash (Shift) and parry (Space)
  dashT: number; dashCd: number; dashX: number; dashY: number;
  parryT: number; parryCd: number;
  parryFlash: number; // counts down after a successful parry (for the screen)
  slowT: number; weakT: number; // debuffs
  tickT: number; // time until a pool / cloud can hurt again
  // two weapon slots. null in your hands = bare fists
  weapon: Gear | null;
  offhand: Gear | null;
  switchT: number;
  burstLeft: number; burstT: number; // burst weapons
  charge: number; // charge weapons: how long the button has been held
  bloom: number; // extra spread built up by holding the button
  reloadT: number;
  drawing: boolean; // recharging with no spare qi (slow, free)
  fireCd: number;
  kickCd: number;
  swingT: number; // counts down after a melee swing, punch or kick (for the screen)
  moving: boolean;
  hp: number; maxHp: number;
  gems: number;
  level: number; xp: number; // cultivation
  boostT: number; boostStacks: number; // battle momentum
  invuln: number;
  hurtT: number;
  dead: boolean;
  deathX: number; deathY: number;
  menu: MenuState;
  kills: number;
}

export interface Enemy {
  id: number;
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
  kx: number; ky: number; // knockback speed
  n: number; // shots fired so far in the current attack
  a: number; // spare angle (spirals)
  atk: number; // attacks made so far (to cycle through patterns)
  angry: boolean;
  seed: number;
  phase: number;
  bossRoom: boolean; // belongs to the guardian room: must be beaten to open the way up
  dead: boolean;
}

export interface Projectile {
  id: number;
  kind: 'bolt' | 'shell' | 'beam' | 'reflect';
  look: string; // which picture to draw (proj_<look>)
  spin: boolean; // tumbles as it flies (otherwise it points the way it is going)
  fromPlayer: boolean;
  ownerId: number;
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
  unblockable: boolean; // cannot be parried
  parried: boolean; // an enemy shot the player sent back
  hit: number[]; // enemy ids already hit (for piercing)
  dead: boolean;
}

export interface Pickup {
  id: number;
  kind: 'gems' | 'qi' | 'health' | 'gear';
  x: number; y: number;
  vx: number; vy: number;
  value: number;
  gear?: Gear;
  keep?: boolean; // gear dropped by a death on Hard: it stays put, and is remembered by the save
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

export interface RefineResult {
  slots: (string | null)[];
  rolls: Record<StatLine, number>;
  breakthrough: boolean;
  newRarity: number;
}

export type PropKind =
  | 'portal' // the way up, inside a guardian room (or out of the tower from a ruler's throne room)
  | 'arrival' // where you arrive on a floor
  | 'furnace' // refining furnace
  | 'decor' // tall scenery
  | 'sealSign' // marks a guardian room's door
  | 'towerGate' | 'healer' | 'shop' | 'smith' | 'storage' // the overworld
  | 'house' | 'npc' // overworld scenery
  | 'stele' | 'worldGate'; // the Heavenly Realm

export interface Prop {
  id: number;
  kind: PropKind;
  x: number; y: number;
  open?: boolean; // portal
  look?: string; // npc: which character picture
  // refining furnace state
  refineT?: number;
  refinePlayer?: number;
  pending?: RefineResult | null;
  lastBreakthrough?: boolean;
}

export interface Floor {
  def: FloorDef;
  w: number; h: number;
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
}

// Where the party is.
export type Location =
  | { kind: 'town' }
  | { kind: 'tower'; segment: number; floor: number }
  | { kind: 'heaven' };

// One weapon for sale in the overworld shop.
export interface ShopItem { gear: Gear; price: number }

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
  where: string; // where it ended
  at: number | null; // real-world time it ended (ms since 1970); stamped by whoever saves it
}

// The journey in progress: everything about it that is not on the current floor.
export interface Run {
  seed: number; // decides the layout of every floor of this world
  difficulty: DifficultyId;
  segmentsCleared: number;
  year: number;
  storage: Gear[];
  shop: ShopItem[];
  ascended: boolean;
  kills: number; deaths: number; seconds: number; refines: number; breakthroughs: number; parries: number; gemsEarned: number;
}

// Things that happened this step, for the screen and speakers to react to.
export type SimEvent =
  | { type: 'shot'; x: number; y: number; weapon: string }
  | { type: 'swing'; x: number; y: number; aim: number; range: number; arc: number; kind: 'weapon' | 'punch' | 'kick' }
  | { type: 'damage'; x: number; y: number; amount: number; crit: boolean; toPlayer: boolean }
  | { type: 'kill'; x: number; y: number; enemy: string }
  | { type: 'pickup'; kind: string; value: number; playerId: number }
  | { type: 'refineStart'; propId: number }
  | { type: 'refineEnd'; propId: number; breakthrough: boolean }
  | { type: 'counter'; x: number; y: number }
  | { type: 'counterStance'; x: number; y: number }
  | { type: 'text'; x: number; y: number; text: string; color: number }
  | { type: 'sound'; name: string }
  | { type: 'floor' }
  | { type: 'shockwave'; x: number; y: number }
  | { type: 'dash'; x: number; y: number }
  | { type: 'parry'; x: number; y: number; melee: boolean }
  | { type: 'explosion'; x: number; y: number; r: number }
  | { type: 'zone'; x: number; y: number; look: string; color: number }
  | { type: 'levelUp'; x: number; y: number; level: number }
  | { type: 'death'; playerId: number }
  | { type: 'respawn'; mode: 'wear' | 'drop' }
  | { type: 'segmentCleared'; segment: number }
  | { type: 'ascended' }
  | { type: 'bossRoomCleared' }
  | { type: 'bossRoomEntered'; boss: string }
  | { type: 'save' }; // a good moment to write the save

export type Action =
  | { type: 'refine' }
  | { type: 'seal'; what: 'slot' | 'line'; index: number }
  | { type: 'heal' }
  | { type: 'buy'; index: number } // a weapon from the shop's stock
  | { type: 'buyQi' }
  | { type: 'repair' }
  | { type: 'store'; slot: 'weapon' | 'offhand' }
  | { type: 'take'; index: number }
  | { type: 'enterTower' }
  | { type: 'ascend' }
  | { type: 'returnTown' }
  | { type: 'rebirth'; difficulty: DifficultyId }
  | { type: 'closeMenu' };

// What one player wants to do this step. The simulation only ever sees these.
export interface InputCmd {
  moveX: number; moveY: number;
  aimX: number; aimY: number; // world position being aimed at
  fire: boolean;
  kick: boolean;
  dash: boolean;
  parry: boolean;
  switchWeapon: boolean;
  reload: boolean;
  interact: boolean;
  actions: Action[];
}

export function emptyInput(): InputCmd {
  return { moveX: 0, moveY: 0, aimX: 0, aimY: 0, fire: false, kick: false, dash: false, parry: false, switchWeapon: false, reload: false, interact: false, actions: [] };
}

export interface World {
  time: number;
  nextId: number;
  seed: number; // seeds the fight randomness (loot, crits, enemy choices); floor layouts come from run.seed instead
  loc: Location;
  floor: Floor;
  run: Run;
  records: RunRecord[]; // every finished journey on this save, oldest first
  players: Player[]; // never assume there is exactly one
  enemies: Enemy[];
  projectiles: Projectile[];
  pickups: Pickup[];
  shockwaves: Shockwave[];
  zones: Zone[];
  beams: Beam[];
  events: SimEvent[];
  status: 'playing' | 'lost'; // lost = a Hardcore death: the journey is over
  deathT: number; // counts down after the whole party has fallen
  endT: number; // countdown before the end screen shows
}
