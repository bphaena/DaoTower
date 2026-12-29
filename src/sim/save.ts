// Saving (D5). Turns a world into plain data and back. Pure: this file never touches the browser,
// so in V4 the same data can be moved to a server (D58). Where it is stored is src/game/storage.ts.
//
// What is kept: the records of every finished journey, and the journey in progress: who you are, what
// you carry, your storage, the shop, where you are. A journey saved inside the tower continues from
// the start of the floor you were on. And the lasting state of every world this save has known (version 13: a
// world keeps its history across lives; src/sim/clock.ts), which is kept whether or not a journey is in progress.

import { sealsOf } from './spine';
import { cleanPartElements, isElement, rollElements } from './elements';
import { ARMOR_BASES, ARMOR_SLOTS, ARTS, ROBE_STATS } from '../data/armor';
import { DIFFICULTIES, SAVE, type DifficultyId } from '../data/balance';
import { SEGMENTS } from '../data/floors';
import { MACHINES } from '../data/machine';
import { MATERIALS } from '../data/materials';
import { RARITY_MAX } from '../data/rarities';
import { STAT_LINES, TRAITS, WEAPON_BASES } from '../data/weapons';
import { isArmor, makeArmorParts, makeParts, refreshMaxHp, traitsOf } from './gear';
import { FORMS, bloodCount } from '../data/blood';
import { cleanBelt } from './belt';
import { hasAllBlood } from './blood';
import { cleanPack, type Pack } from './inventory';
import { cleanSpares } from './spares';
import { cleanLoose, smithXpFor } from './smithing';
import { SMITHING } from '../data/smithing';
import { cleanPartSkill, ownSkill, settlePieces } from './partskills';
import { practised } from './practice';
import { cleanBinds } from './binds';
import { blankWorld, cleanLook, landOrder, loadFloor, makePlayer, type FloorDrop } from './world';
import { lifeValue } from './trueform';
import { cleanLore } from './wiki';
import { dateOf } from './clock';
import { cleanWorlds, worldsToSave } from './worlds';
import { RESOURCES } from '../data/resources';
import type { ShelvedWorld } from './overworld';
import type { Armor, FloorMemo, Gear, Item, Kept, Location, LoosePart, Part, PlayerLook, Run, RunRecord, Trait, World } from './types';
import { TILE } from '../data/balance';
import { footOf, planOf } from './continent';
import { cleanLandMemo } from './wildland';
import { noteLand, partySpot } from './window';
import { cleanTallies, pendingMeets, settlePending, type Tally } from './roads';
import { cleanPillars } from './pillars';

export interface SavedPlayer {
  weapon: Gear | null; offhand: Gear | null;
  robe: Armor | null; boots: Armor | null; look: PlayerLook; boon: number;
  hp: number; maxHp: number; gems: number; level: number; xp: number; kills: number;
  pack: Pack; // what you have gathered
  belt: (string | null)[];
  blood: Record<string, number[]>; blood2: Record<string, number[]>; form: string | null;
  prof?: Record<string, number>;
  practice?: Record<string, number>;
  binds?: unknown;
  machines?: string[];
  heat?: Record<string, number>;
  leans?: Record<string, number>;
  fed?: Record<string, string[]>;
  spares?: Gear[];
  parts?: LoosePart[]; purity?: Record<string, number>; lessons?: number; // the forge (version 10)
}
export interface SavedRun {
  run: Run;
  loc: Location;
  players: SavedPlayer[];
  drops: FloorDrop[]; // what a death left on the current floor (Hard)
  nextId: number;
  /**
   * THE LAND (the continuous world, archive N145; src/sim/window.ts). `at`: where the party stands on the land, in
   * pixels of the land: the two numbers that are all of the land a save holds (never a chunk, a tile or a body).
   * `land`: this save was written on the land, so what lies on the ground (`drops`, `Run.left`) is at its true spot
   * there. A save from before has neither: the party wakes on the square of the place it stood in, and what lay in a
   * place is moved to where that place lies (the owner, N146, question 7).
   */
  at?: [number, number];
  land?: 1;
  /**
   * THE MEETINGS GOING ON as the game was saved (the continuous world, piece 3; src/sim/roads.ts): for each party of
   * the roads that was bodies on the land and had been fought or robbed, its tally. A loaded game settles them at
   * once: whoever stood then lived to tell. (Leaving a meeting by a save writes it back once, like every other way.)
   */
  meets?: Tally[];
}
export interface SaveData {
  version: number;
  records: RunRecord[];
  vault: Item[]; // D51: what the true form holds
  kept?: Kept; // what is kept across lives besides the true form (version 10: the Blacksmithing level)
  worlds?: ShelvedWorld[]; // the lasting state of every world this save has known, the last lived in first (version 13)
  run: SavedRun | null; // null = no journey in progress
}

const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function emptySave(): SaveData {
  return { version: SAVE.version, records: [], vault: [], kept: { smith: [] }, worlds: [], run: null };
}

export function toSave(w: World): SaveData {
  const records = copy(w.records).slice(-SAVE.maxRecords);
  const vault = copy(w.vault), kept = copy(w.kept), worlds = copy(worldsToSave(w));
  if (w.status !== 'playing') return { version: SAVE.version, records, vault, kept, worlds, run: null }; // (the life is over; its world is not)
  // (on the land: what the life remembers of the wilds on the map under its feet is written down now, so that a loaded game finds them as they were left)
  noteLand(w);
  const meets = pendingMeets(w);
  const onLand = !!w.floor.land && (w.loc.kind === 'overworld' || w.loc.kind === 'land'), spot = onLand ? partySpot(w) : null;
  return {
    version: SAVE.version,
    records, vault, kept, worlds,
    run: copy({
      run: w.run,
      loc: w.loc.kind === 'room' ? { kind: 'overworld', nodeId: w.loc.node } : w.loc, // (a room is never saved: the game wakes in the place it is in. src/sim/rooms.ts)
      players: w.players.map((p) => ({
        weapon: p.weapon, offhand: p.offhand, robe: p.robe, boots: p.boots, look: p.look, boon: p.boon,
        hp: p.dead ? p.maxHp : p.hp, maxHp: p.maxHp, gems: p.gems, level: p.level, xp: p.xp, kills: p.kills, pack: p.pack, belt: p.belt, blood: p.blood, blood2: p.blood2, form: p.form, prof: p.prof, practice: p.practice, binds: p.binds, machines: p.machines, heat: p.heat, leans: p.leans, fed: p.fed, parts: p.parts, purity: p.purity, lessons: p.lessons, spares: p.spares,
      })),
      drops: w.pickups.filter((k) => k.keep && (k.gear || k.armor || k.pack) && !k.dead).map((k) => (k.pack ? { x: k.x, y: k.y, pack: k.pack } : { x: k.x, y: k.y, item: (k.armor ?? k.gear)! })),
      nextId: w.nextId,
      ...(spot ? { at: [Math.round(spot.x), Math.round(spot.y)] as [number, number] } : {}),
      land: 1 as const,
      ...(meets.length ? { meets } : {}),
    }),
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Version 1 (two lands, no robes, no true form) -> version 2. */
function v1to2(d: any): void {
  d.vault = [];
  for (const r of Array.isArray(d.records) ? d.records : []) {
    if (!r || typeof r !== 'object') continue;
    r.champions = 0; r.chests = 0; r.breakthroughs = 0; r.lands = ['demons', 'undead']; r.imprint = null;
    r.value = r.difficulty in DIFFICULTIES ? lifeValue(r) : 0;
  }
  const s = d.run;
  if (!s || !s.run || typeof s.run.seed !== 'number') return;
  const run = s.run;
  // the old world had Demons then Undead. A world already ascended from stays as it was;
  // one still being climbed gets the three new lands after them, in this world's own order.
  run.order = run.ascended ? [0, 1] : [0, 1, ...landOrder(run.seed).filter((i) => i > 1)];
  run.incarnation = 1 + (Array.isArray(d.records) ? d.records.filter((r: any) => r?.outcome === 'ascended').length : 0) - (run.ascended ? 1 : 0);
  run.boon = 0; run.imprinted = false; run.house = []; run.champions = 0; run.chests = 0;
  if (Array.isArray(run.shop)) run.shop = run.shop.map((e: any) => ({ item: e.gear, price: e.price }));
  if (Array.isArray(s.drops)) s.drops = s.drops.map((e: any) => ({ x: e.x, y: e.y, item: e.gear }));
  for (const p of Array.isArray(s.players) ? s.players : []) if (p) { p.robe = null; p.boots = null; p.boon = 0; }
}

/** Version 2 (V2.1) -> version 3 (V3 stage 1: key areas). Each life now counts the areas it cleared. */
function v2to3(d: any): void {
  for (const r of Array.isArray(d.records) ? d.records : []) if (r && typeof r === 'object' && typeof r.areas !== 'number') r.areas = 0;
  const run = d.run?.run;
  if (run && typeof run === 'object' && typeof run.areas !== 'number') run.areas = 0;
}

/** Monster blood as it was saved, made safe: for each real land, real floor numbers, once each. */
function cleanBlood(raw: unknown): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [theme, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!FORMS[theme] || !Array.isArray(list)) continue;
    const ok = [...new Set(list.filter((i) => Number.isInteger(i) && i >= 0 && i < bloodCount(theme)))].sort((a, b) => a - b);
    if (ok.length) out[theme] = ok;
  }
  return out;
}

/** Version 3 (V3 stage 1) -> version 4 (V3 stage 2: things to gather). Everyone gains an empty pack. */
function v3to4(d: any): void {
  const s = d.run;
  if (!s || typeof s !== 'object') return;
  for (const p of Array.isArray(s.players) ? s.players : []) if (p && typeof p === 'object' && (!p.pack || typeof p.pack !== 'object')) p.pack = {};
  if (s.run && typeof s.run === 'object' && typeof s.run.gathered !== 'number') s.run.gathered = 0;
  if (s.run && typeof s.run === 'object' && s.run.reach === undefined) s.run.reach = null;
}

/** Version 4 -> version 5 (tier 2 blood). Nobody has drunk any elder blood yet. */
function v4to5(d: any): void {
  const s = d.run;
  if (!s || typeof s !== 'object') return;
  for (const p of Array.isArray(s.players) ? s.players : []) if (p && typeof p === 'object' && (!p.blood2 || typeof p.blood2 !== 'object')) p.blood2 = {};
}

/** Bring older save formats up to date. Returns null if the data cannot be used. */
export function migrate(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = copy(raw) as any;
  if (typeof d.version !== 'number' || d.version > SAVE.version || d.version < 1) return null;
  // one step for each version, in order: a save from any earlier version walks up through all of them
  if (d.version < 2) v1to2(d);
  if (d.version < 3) v2to3(d);
  if (d.version < 4) v3to4(d);
  if (d.version < 5) v4to5(d);
  // version 15 (Phase 1 of the overworld, piece 4: a place you stand in): the one fixed town is gone. A journey saved
  // standing in it wakes in its home's place, which fromSave finds once the world is open (a place of -1 is "home").
  if (d.version < 15 && d.run && typeof d.run === 'object' && d.run.loc && d.run.loc.kind === 'town') d.run.loc = { kind: 'overworld', nodeId: -1 };
  // (version 6, proficiency: nothing to change. A save without any reads as no practice, below)
  // version 7 (skills sit on parts; each skill has a practice level): a weapon from before carries its kind's own
  // skill, whole, so nobody loses the skill they had (validGear, below). Nobody has practised anything yet.
  oldSkills = d.version < 7;
  // version 9 (a part holds a whole ability or nothing: archive N92): a weapon saved with thirds of skills keeps
  // every skill it could use, as a whole ability on one part; a lone piece is gone (settlePieces, in validGear below).
  oldPieces = d.version < 9;
  // version 11 (robes and boots are made of three parts and go to the slot machine): one from before gets parts all of
  // its own rarity, of no material; boots' speed did not use their roll, so it reads as 1 and they are as fast as they were;
  // what was sealed at the old furnace is forgotten (validArmor, below)
  oldArmor = d.version < 11;
  // version 8 (each reel of the slot machine lands on a whole named part; what was fed to a machine skews its next
  // pull): nothing to change. A part's material is the land it was found in, which was always saved; a save from
  // before has fed nothing (below).
  const records: RunRecord[] = Array.isArray(d.records) ? d.records.filter((r: any) => r && typeof r === 'object' && r.difficulty in DIFFICULTIES) : [];
  const vault: Item[] = Array.isArray(d.vault) ? d.vault.filter((it: any) => validItem(it) && it !== null) : [];
  let run: SavedRun | null = d.run ?? null;
  if (run && !validRun(run)) run = null;
  oldSkills = false; oldPieces = false; oldArmor = false;
  // version 12 (the in-game wiki): what each player knows, kept across lives beside the Blacksmithing level
  // (cleanKept, below). A save from before knows nothing yet: nothing to change.
  // version 10 (the forge): the Blacksmithing level, kept across lives; loose parts, the purity of materials and the
  // lessons a smith owes, with each player (below). A save from before has none of them.
  // version 13 (the overworld's clock; a world keeps its history across lives): the lasting state of every world this
  // save has known. A save from before has none: the world of a journey in progress is made from its seed, with its
  // history, the first time it loads (fromSave, below), and so is every other world when a life first comes to it.
  // version 14 (a world has places, settlements, factions and a chronicle): a world saved with a clock alone, or made
  // by an older worldgen, is made again from its seed and its date (cleanWorlds).
  return { version: SAVE.version, records, vault, kept: cleanKept(d.kept), worlds: cleanWorlds(d.worlds), run };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const validRarity = (r: unknown) => Number.isInteger(r) && (r as number) >= 0 && (r as number) <= RARITY_MAX;
const validNumber = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
let oldPieces = false; // migrate() is bringing up a save from when a part could hold a third of a skill
let oldSkills = false; // migrate() is bringing up a save from before skills sat on parts
let oldArmor = false; // migrate() is bringing up a save from before robes and boots had parts
function validGear(g: Gear | null): boolean {
  if (g === null) return true;
  if (typeof g !== 'object' || !(g.baseId in WEAPON_BASES) || !g.rolls || typeof g.rolls !== 'object') return false;
  if (!validRarity(g.rarity) || !validNumber(g.durability) || !validNumber(g.id)) return false;
  // parts: a weapon from before there were parts has none (it reads as all of its own rarity); nonsense is dropped the same way
  if (g.parts !== undefined && !(Array.isArray(g.parts) && g.parts.length > 0 && g.parts.every((q) => q && typeof q === 'object' && typeof q.slot === 'string' && validRarity(q.rarity) && (q.land === null || typeof q.land === 'string')))) delete g.parts;
  // a part's elemental rolls: real elements with sensible numbers, or none ({}). A part with no "els" at all was saved before
  // elements were numbers: one with the single mark of the alpha of 2026-12-22 morning becomes a plain roll of that element,
  // and a weapon with nothing gets its land's, rolled with the weapon's own dice (so the same weapon always gets the same)
  {
    const parts = (g.parts ?? []) as (Part & { el?: unknown })[];
    let fresh = parts.length > 0;
    for (const q of parts) {
      const mark = isElement(q.el) ? q.el : null;
      delete q.el;
      if (q.els !== undefined) { q.els = cleanPartElements(q.els) ?? {}; fresh = false; } else if (mark) { q.els = { [mark]: 1 }; fresh = false; }
    }
    if (fresh) rollElements(g, parts.find((q) => q.land)?.land ?? null);
  }
  // the machine's first version counted pulls on each part; the second counts them on the weapon (its first is free)
  for (const q of (g.parts ?? []) as (Part & { pulls?: number })[]) { if ((q.pulls ?? 0) > 0) g.spun = Math.max(g.spun ?? 0, 1); delete q.pulls; }
  if (g.spun !== undefined && !(validNumber(g.spun) && g.spun >= 0)) delete g.spun;
  oldTraits(g);
  // its skill places: a weapon from before version 7 gets its kind's own skill in three pieces; after that, a place
  // holds a skill this game knows that fits the weapon, or nothing (the weapon is kept either way)
  if (oldSkills) ownSkill((g.parts ??= makeParts(g.baseId, g.rarity)), g.baseId);
  else if (oldPieces) settlePieces(g.parts ?? [], g.baseId);
  else for (const q of g.parts ?? []) q.skill = cleanPartSkill(q.skill, g.baseId);
  // a part's traits: a trait this game does not know (renamed, or from a newer game), or one that is not a trait at all,
  // becomes an empty slot: the weapon is kept, never the save refused (outside review, 2026-12-20, bug 10). Then
  // traitsOf holds each part to its rules (the number of slots, no trait above its part)
  for (const q of g.parts ?? []) {
    const raw: unknown[] = Array.isArray(q.traits) ? q.traits : [];
    q.traits = raw.map((t) => { const x = t as Trait | null; return x && typeof x === 'object' && knownTrait(x.id) && validRarity(x.tier) ? { id: x.id, tier: x.tier } : null; });
    traitsOf(q);
  }
  return STAT_LINES.every((k) => validNumber((g.rolls as Record<string, unknown>)[k]));
}
const knownTrait = (id: unknown): id is string => typeof id === 'string' && Object.prototype.hasOwnProperty.call(TRAITS, id);
/**
 * Before traits had tiers they belonged to the whole weapon, as a list of ids (`slots`). They move onto its parts,
 * the first to the first part and so on round, each at its part's own tier: the best a trait may be there (owner,
 * 2026-12-21: "A"). One that finds no free slot is lost. The old seals go: a weapon's reels are locked on the
 * machine's own screen.
 */
function oldTraits(g: Gear): void {
  const old = g as Gear & { slots?: unknown; lockSlots?: unknown; lockLines?: unknown };
  const ids = Array.isArray(old.slots) ? old.slots.map((t) => (knownTrait(t) ? t : null)) : [];
  delete old.slots; delete old.lockSlots; delete old.lockLines;
  if (!ids.some(Boolean)) return;
  const parts = (g.parts ??= makeParts(g.baseId, g.rarity));
  ids.forEach((id, s) => {
    if (!id) return;
    for (let k = 0; k < parts.length; k++) {
      const q = parts[(s + k) % parts.length], ts = traitsOf(q), free = ts.indexOf(null);
      if (free < 0 || q.rarity < (TRAITS[id].min ?? 0)) continue;
      ts[free] = { id, tier: q.rarity };
      return;
    }
  });
}
function validArmor(a: Armor | null | undefined, slot?: string): boolean {
  if (a === null || a === undefined) return true;
  if (typeof a !== 'object' || !(a.baseId in ARMOR_BASES) || (slot && a.slot !== slot)) return false;
  if (a.slot !== ARMOR_BASES[a.baseId].slot || !validRarity(a.rarity) || !validNumber(a.durability) || !validNumber(a.id) || !validNumber(a.roll)) return false;
  if (a.art !== null && a.art !== undefined && !(a.art in ARTS)) return false;
  if (!(a.stat === null || a.stat === undefined || a.stat in ROBE_STATS)) return false;
  if (!validNumber(a.statRoll)) a.statRoll = 1;
  // its three parts: the right kinds in the right order, each with a tier and a material; else it is given plain ones of its own rarity
  const kinds = ARMOR_SLOTS[a.slot];
  if (Array.isArray(a.parts) && a.parts.length === kinds.length && a.parts.every((q, i) => q && typeof q === 'object' && q.slot === kinds[i].slot && validRarity(q.rarity) && (q.land === null || typeof q.land === 'string')))
    a.parts = a.parts.map((q) => ({ slot: q.slot, rarity: q.rarity, land: q.land, els: cleanPartElements(q.els), ...(q.plain ? { plain: true as const } : {}) }));
  else { a.parts = makeArmorParts(a.slot, a.rarity); if (oldArmor && a.slot === 'boots') a.statRoll = 1; }
  delete a.locks;
  if (a.spun !== undefined && !(validNumber(a.spun) && a.spun >= 0)) delete a.spun;
  return true;
}
function validItem(it: Item | null): boolean {
  return it === null || (typeof it === 'object' && (isArmor(it) ? validArmor(it) : validGear(it)));
}
function validRun(s: SavedRun): boolean {
  const run = s.run;
  if (!run || !(run.difficulty in DIFFICULTIES) || typeof run.seed !== 'number') return false;
  if (!Array.isArray(run.order) || run.order.length < 1 || !run.order.every((i) => !!SEGMENTS[i])) return false;
  if (!Array.isArray(s.players) || s.players.length < 1) return false;
  if (!s.players.every((p) => p && validGear(p.weapon) && validGear(p.offhand) && validArmor(p.robe, 'robe') && validArmor(p.boots, 'boots') && p.maxHp > 0)) return false;
  if (!Array.isArray(run.storage) || !Array.isArray(run.shop) || !Array.isArray(run.house)) return false;
  if (!run.storage.every(validItem) || !run.shop.every((e) => e && e.item && validItem(e.item))) return false;
  if (s.drops && !s.drops.every((e) => e && ((e.item && validItem(e.item)) || (!e.item && e.pack && typeof e.pack === 'object')))) return false;
  const loc = s.loc;
  if (!loc) return false;
  if (loc.kind === 'tower') return !!SEGMENTS[run.order[loc.segment]]?.floors[loc.floor];
  if (loc.kind === 'overworld') return typeof loc.nodeId === 'number'; // (which place, and whether it still is one: fromSave)
  if (loc.kind === 'land') return typeof loc.near === 'number'; // (the same)
  return loc.kind === 'heaven' || loc.kind === 'house';
}

/**
 * Rebuild the world of the journey in progress, or null if there is none.
 * fightSeed seeds the fight randomness for this sitting (floor layouts come from the saved world seed).
 */
/** What is kept across lives, with only sensible numbers in it. */
export function cleanKept(raw: unknown): Kept {
  const smith: number[] = [], top = smithXpFor(SMITHING.top), list = (raw as Kept | undefined)?.smith;
  if (Array.isArray(list)) list.slice(0, 8).forEach((x, i) => { smith[i] = typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.min(top, Math.floor(x)) : -1; });
  return { smith, wiki: cleanLore((raw as Kept | undefined)?.wiki) };
}

export function fromSave(data: SaveData, fightSeed: number): World | null {
  const s = data.run;
  if (!s) return null;
  const c = copy(s);
  const w = blankWorld(fightSeed, c.run.difficulty as DifficultyId, copy(data.records), copy(data.vault ?? []), cleanKept(data.kept), cleanWorlds(copy(data.worlds ?? [])), c.run.seed);
  w.run = c.run;
  w.run.year = dateOf(w.overworld.day).year; // (the year is the clock's)
  // Where the life stands in its world. A world keeps its places for as long as it is the same making of it; one made
  // again by a newer worldgen is another world under the same seed, and the life wakes at its (new) home, never at a
  // place that is gone (Phase 1, piece 4). So does a journey from before places could be stood in.
  if (c.loc.kind === 'overworld' && (w.run.made !== w.overworld.made || !Number.isInteger(c.loc.nodeId) || !w.overworld.nodes[c.loc.nodeId])) { c.loc = { kind: 'overworld', nodeId: w.overworld.home }; delete c.at; }
  if (c.loc.kind === 'land' && (w.run.made !== w.overworld.made || !Number.isInteger(c.loc.near) || !w.overworld.nodes[c.loc.near])) { c.loc = { kind: 'overworld', nodeId: w.overworld.home }; delete c.at; }
  // (the meetings that were going on as it was saved are settled now: src/sim/roads.ts)
  if (w.run.made === w.overworld.made && c.meets !== undefined) settlePending(w, cleanTallies(c.meets));
  // THE SPOT ON THE LAND: two whole numbers inside the land, or the party wakes on the square of its place
  let at: { x: number; y: number } | undefined;
  if (c.loc.kind === 'overworld' || c.loc.kind === 'land') {
    const plan = planOf(w.overworld), a = c.at as unknown;
    if (c.land === 1 && Array.isArray(a) && a.length === 2 && a.every((v) => typeof v === 'number' && Number.isFinite(v)) && a[0] >= 0 && a[1] >= 0 && a[0] < plan.w * TILE && a[1] < plan.h * TILE) at = { x: a[0], y: a[1] };
  }
  // A SAVE FROM BEFORE THE LAND WAS ONE: what lay on the ground of a place was counted from that place's own corner.
  // It is moved to where the place lies now. (WHEREVER THE SAVE WAS MADE: one made in the Tower or in your house has
  // what a death left in a place too, and once those were left at the land's far corner for good.)
  {
    if (c.land !== 1) {
      const plan = planOf(w.overworld);
      const move = (node: number, list: FloorDrop[] | undefined): void => { const f = w.overworld.nodes[node] ? footOf(w.overworld, plan, node) : null; if (f) for (const d of list ?? []) if (d && Number.isFinite(d.x) && d.x >= 0) { d.x += f.x * TILE; d.y += f.y * TILE; } };
      if (c.loc.kind === 'overworld') move(c.loc.nodeId, c.drops);
      for (const e of Array.isArray(c.run.left) ? c.run.left : []) if (e && typeof e.at === 'string' && e.at.startsWith('o') && Array.isArray(e.drops)) move(+e.at.slice(1), e.drops);
    }
  }
  // (what the life had learned of the map: places of this making of the world only, each once)
  w.run.seen = w.run.made === w.overworld.made && Array.isArray(w.run.seen) ? [...new Set(w.run.seen.filter((id) => Number.isInteger(id) && !!w.overworld.nodes[id]))] : [];
  // (the shelves of other places' shops, and the bed this life wakes in: of this making of the world only)
  { const st = w.run.stock, same = w.run.made === w.overworld.made, ok: NonNullable<Run['stock']> = {};
    if (same && st && typeof st === 'object') for (const [id, e] of Object.entries(st)) if (w.overworld.nodes[+id] && e && Number.isInteger(e.season) && Array.isArray(e.items) && e.items.every((x) => x && x.item && validItem(x.item) && Number.isFinite(x.price))) ok[+id] = e;
    w.run.stock = ok;
    if (!same || !Number.isInteger(w.run.bed) || !w.overworld.nodes[w.run.bed!]) delete w.run.bed;
    // (what a death left on other floors: only lists that can be laid out again; a place of the overworld only in this making of the world)
    const left = (Array.isArray(w.run.left) ? w.run.left : []).filter((e) => e && typeof e.at === 'string' && (same || !e.at.startsWith('o')) && Array.isArray(e.drops)
      && e.drops.every((d) => d && Number.isFinite(d.x) && Number.isFinite(d.y) && ((d.item && validItem(d.item)) || (!d.item && d.pack && typeof d.pack === 'object'))));
    if (left.length) w.run.left = left.map((e) => ({ at: e.at, drops: e.drops.map((d) => (d.pack ? { ...d, pack: cleanPack(d.pack) } : d)) })); else delete w.run.left; }
  // (the household: when it last woke and until when it is rested are days; the larder is a pack; a kitchen's count is by place)
  cleanPillars(w.run);
  if (!Number.isFinite(w.run.woke)) delete w.run.woke; else w.run.woke = Math.min(w.run.woke!, w.overworld.day);
  if (!Number.isFinite(w.run.rested)) delete w.run.rested;
  // (Reset Pass 1: the day last sat at a sacred peak; being Broken, until a day; the floors cleared. All optional: a save from before has none)
  if (!Number.isFinite(w.run.sat)) delete w.run.sat;
  { const b = w.run.broken as unknown as { until?: unknown; eased?: unknown } | undefined; if (b !== undefined && !(b && typeof b === 'object' && Number.isFinite(b.until))) delete w.run.broken; else if (b && !Number.isFinite(b.eased)) delete w.run.broken!.eased; }
  if (!(Number.isInteger(w.run.seals) && w.run.seals! >= 0)) delete w.run.seals;
  // (a life from before the spine: its rung is counted from what it remembers of its climb. src/sim/spine.ts)
  if (w.run.seals === undefined) { const n = sealsOf(w.run); if (n > 0) w.run.seals = n; }
  { const larder = cleanPack(w.run.larder); if (Object.keys(larder).length) w.run.larder = larder; else delete w.run.larder; }
  { const k = w.run.kitchen as unknown, ok: NonNullable<Run['kitchen']> = {};
    if (w.run.made === w.overworld.made && k && typeof k === 'object') for (const [id, e] of Object.entries(k as NonNullable<Run['kitchen']>))
      if (Number.isInteger(+id) && w.overworld.nodes[+id] && e && Number.isFinite(e.day) && Number.isFinite(e.n)) ok[+id] = { day: e.day, n: e.n };
    if (Object.keys(ok).length) w.run.kitchen = ok; else delete w.run.kitchen; }
  // (what the life remembers of the wild places it fought in: numbers only, of this making of the world, or it is forgotten)
  { const wl = w.run.wilds as unknown, ok: NonNullable<Run['wilds']> = {};
    const nums = (o: unknown): boolean => !o || (typeof o === 'object' && Object.entries(o as object).every(([k, v]) => Number.isInteger(+k) && Number.isFinite(v)));
    if (w.run.made === w.overworld.made && wl && typeof wl === 'object') for (const [k, m] of Object.entries(wl as NonNullable<Run['wilds']>))
      if (Number.isInteger(+k) && w.overworld.nodes[+k] && m && Number.isFinite(m.day) && m.away && typeof m.away === 'object' && nums(m.away) && nums(m.hurt) && nums(m.got) && (m.band === undefined || Number.isFinite(m.band))) ok[+k] = m;
    if (Object.keys(ok).length) w.run.wilds = ok; else delete w.run.wilds; }
  // (and of the land between them: a short list of whole numbers, of this making of the world)
  { const lm = w.run.made === w.overworld.made ? cleanLandMemo(w.run.land) : undefined; if (lm) w.run.land = lm; else delete w.run.land; }
  w.run.made = w.overworld.made;
  { const r = w.run.reach as unknown; if (!r || typeof r !== 'object' || !Number.isInteger((r as { segment: unknown }).segment) || !Number.isInteger((r as { floor: unknown }).floor)) w.run.reach = null; }
  // (what the climb remembers of its floors: numbers only, or it is forgotten and the floors are full again)
  if (w.run.reach?.floors !== undefined) {
    const nums = (o: unknown): boolean => !o || (typeof o === 'object' && Object.entries(o as object).every(([k, v]) => Number.isInteger(+k) && Number.isFinite(v)));
    const fl = w.run.reach.floors, ok: Record<number, FloorMemo> = {};
    if (fl && typeof fl === 'object') for (const [k, m] of Object.entries(fl)) if (Number.isInteger(+k) && m && Number.isFinite(m.day) && m.away && typeof m.away === 'object' && nums(m.away) && nums(m.hurt) && nums(m.cleared)) ok[+k] = m;
    if (Object.keys(ok).length) w.run.reach.floors = ok; else delete w.run.reach.floors;
  }
  // (what was taken from that floor: two plain lists, or nothing)
  { const t = w.run.reach?.taken as unknown as { chests?: unknown; rooms?: unknown } | undefined; if (t && w.run.reach) { if (!t || typeof t !== 'object' || !Array.isArray(t.chests) || !Array.isArray(t.rooms)) delete w.run.reach.taken; else w.run.reach.taken = { chests: t.chests.filter((x): x is string => typeof x === 'string'), rooms: t.rooms.filter((x): x is number => Number.isInteger(x)) }; } }
  w.nextId = Math.max(1, c.nextId | 0);
  c.players.forEach((sp, i) => {
    const p = makePlayer(w, i);
    Object.assign(p, sp);
    p.look = cleanLook(sp.look);
    p.robe = sp.robe ?? null; p.boots = sp.boots ?? null; p.boon = sp.boon ?? 0;
    p.pack = cleanPack(sp.pack);
    p.belt = cleanBelt(sp.belt);
    p.blood = cleanBlood(sp.blood);
    p.form = typeof sp.form === 'string' && FORMS[sp.form] && hasAllBlood(p, sp.form) ? sp.form : null;
    // elder blood only counts for the true monster you are
    const elder = cleanBlood(sp.blood2);
    p.blood2 = p.form && elder[p.form] ? { [p.form]: elder[p.form] } : {};
    p.formT = 0; p.formCd = 0; p.webT = 0; p.bloodAsk = null;
    // practice: only whole numbers for kinds of weapon that exist
    p.prof = {};
    if (sp.prof && typeof sp.prof === 'object') for (const [id, xp] of Object.entries(sp.prof)) if (WEAPON_BASES[id] && typeof xp === 'number' && Number.isFinite(xp) && xp > 0) p.prof[id] = Math.floor(xp);
    // the machines already pulled at in this life: only ones that exist (a save from before has none, so each gives its free pull)
    p.machines = Array.isArray(sp.machines) ? [...new Set(sp.machines.filter((id) => typeof id === 'string' && id in MACHINES))] : [];
    // spare weapons: only real weapons, no more than fit (a save from before has none)
    p.spares = cleanSpares(sp.spares, validGear); p.holdE = null;
    // the forge (a save from before version 10 has none of these): loose parts, checked like any weapon's part; how pure
    // each material is; the lessons a smith owes
    p.parts = cleanLoose(sp.parts, validGear);
    p.purity = {};
    if (sp.purity && typeof sp.purity === 'object') for (const [id, x] of Object.entries(sp.purity)) if (id in RESOURCES && typeof x === 'number' && Number.isFinite(x)) p.purity[id] = Math.max(0, Math.min(1, x));
    p.lessons = typeof sp.lessons === 'number' && Number.isFinite(sp.lessons) && sp.lessons > 0 ? Math.min(999, Math.floor(sp.lessons)) : 0;
    // each machine's heat and what it leans toward: only machines that exist, only sensible numbers (a save from before has neither)
    p.heat = {}; p.leans = {}; p.fed = {};
    for (const id of Object.keys(MACHINES)) {
      const h = sp.heat?.[id], l = sp.leans?.[id];
      if (typeof h === 'number' && Number.isFinite(h) && h > 0) p.heat[id] = h;
      if (typeof l === 'number' && Number.isInteger(l) && l >= 0 && l <= RARITY_MAX) p.leans[id] = l;
      // (what was fed since the last pull: only materials this game knows, and no endless list. A save from before version 8 has none)
      const f = sp.fed?.[id];
      if (Array.isArray(f)) { const ok = f.filter((x): x is string => typeof x === 'string' && x in MATERIALS).slice(0, 30); if (ok.length) p.fed[id] = ok; }
    }
    p.skillRest = {}; p.skillUsed = {}; p.flurryT = 0;
    p.binds = cleanBinds(sp.binds); // your bind slots (a save from before has none: the defaults)
    // practice with each skill: only rows of the table that practice shortens, only sensible numbers (a save from before has none)
    p.practice = {};
    if (sp.practice && typeof sp.practice === 'object') for (const [id, xp] of Object.entries(sp.practice)) if (practised(id) && typeof xp === 'number' && Number.isFinite(xp) && xp > 0) p.practice[id] = xp;
    refreshMaxHp(p);
    p.hp = Math.max(1, Math.min(p.maxHp, sp.hp));
    w.players.push(p);
  });
  loadFloor(w, c.loc, (c.drops ?? []).map((d) => (d.pack ? { ...d, pack: cleanPack(d.pack) } : d)), at);
  return w;
}
