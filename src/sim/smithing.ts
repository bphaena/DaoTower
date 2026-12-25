// BLACKSMITHING: the rules (owner, 2026-12-22, archive N95 to N97; the forge of the owner's brief, archive N92,
// section 3). A level from 1 to 99 that a cultivator KEEPS across lives (it lives on the world beside the true
// form: World.kept). The blacksmith gives it the first time you talk to him, and a free level for every floor you
// have cleared since, while you are below his own level. With it you
//   - FORGE a part from a material: the material decides what the part is (its element, its frame); its PURITY
//     caps the tier; your level decides how close to that cap it comes; luck decides the rest;
//   - FIT a loose part onto a weapon you carry ready, in place of the part of that kind (which comes off whole);
//   - TAKE A PART OFF a spare weapon, which is lost in the doing: at a low level, or from a high tier, the part
//     often shatters.
// The smith will forge or take a part off for you at HIS level, for gems. The numbers: src/data/smithing.ts.
//
// ROBES AND BOOTS TOO (owner, 2026-12-23, archive N110: "Yes we can add them to the forge"). A part can be forged
// for the robe or the boots you WEAR (a Cloth, a Lining, a Sash; a Sole, an Upper, a Binding), fitted onto them, and
// taken off them: what you wear is then lost, as a spare weapon is. A Lining carries the robe's extra stat with it
// and a Sash or a Binding its art, so both travel with the part.

import { RARITIES, RARITY_MAX } from '../data/rarities';
import { SEGMENTS } from '../data/floors';
import type { Good } from '../data/overworld';
import { RESOURCES, WILD_RESOURCE } from '../data/resources';
import { ARMOR_BASES, ARMOR_SLOTS, ARTS, ROBE_STATS } from '../data/armor';
import { SLOT_FORM, SMITHING } from '../data/smithing';
import { GEAR_TUNING, WEAPON_BASES } from '../data/weapons';
import { cleanPartElements, rollPartElements } from './elements';
import { armorParts, effectiveStats, isArmor, overallRarity, partSlots, partsOf, rarityCap, refreshMaxHp, rollArmorLine, rollArmorPart, rollLine, rollTrait, traitSlots, traitsOf, wear } from './gear';
import { addToPack, packCount, takeFromPack } from './inventory';
import { landsHeard } from './climb';
import { groundPurity, purityAt, purityCap, purityOf } from './purity';
export { groundPurity, purityAt, purityCap, purityOf } from './purity';
import { formsOf, isMaterial, isPlainMaterial, materialLand } from './materials';
import { settlementAt, type Overworld } from './overworld';
import { serviceMult } from './market';
import { rollReelSkill, skillFits } from './partskills';
import type { Rng } from './rng';
import type { Hand } from './spares';
import type { Armor, ArmorSlot, Gear, LoosePart, Part, Player, Trait, World } from './types';

// ------------------------------------------------------------------ what lies on the anvil
/** What a part is forged for and fitted onto: a weapon you carry ready, or the robe or the boots you wear. */
export type Anvil = Hand | ArmorSlot;
/** Is this the kind of a robe or of boots (and which), and not of a weapon? */
export const wornKind = (baseId: string): ArmorSlot | null => ARMOR_BASES[baseId]?.slot ?? null;
/** The kinds of part a thing of this kind is made of, with the rolled numbers each carries (none: no such kind). */
export function kindsOf(baseId: string): { slot: string; name: string; lines: readonly string[] }[] {
  const worn = wornKind(baseId);
  return worn ? ARMOR_SLOTS[worn] : WEAPON_BASES[baseId] ? partSlots(baseId) : [];
}
/** The parts of a weapon, a robe or boots, in order. */
const partsIn = (g: Gear | Armor): Part[] => (isArmor(g) ? armorParts(g) : partsOf(g));

// ------------------------------------------------------------------ the level
/** Experience needed, in all, to be this level. */
export function smithXpFor(level: number): number {
  const l = Math.max(1, Math.min(SMITHING.top, Math.floor(level))) - 1; // steps climbed
  return SMITHING.xpBase * l + (SMITHING.xpStep * l * (l + 1)) / 2;
}
const levelOfXp = (xp: number): number => { let l = 1; while (l < SMITHING.top && xp >= smithXpFor(l + 1)) l++; return l; };
const xpOf = (w: World, p: Player): number | null => { const x = w.kept.smith[p.id]; return typeof x === 'number' && x >= 0 ? x : null; };
/** Has this cultivator been taught? */
export const knowsSmithing = (w: World, p: Player): boolean => xpOf(w, p) !== null;
/** Your Blacksmithing level: 1 to 99, or 0 before the blacksmith has taught you. */
export const smithLevel = (w: World, p: Player): number => { const x = xpOf(w, p); return x === null ? 0 : Math.min(levelOfXp(x), vesselCap(w, p)); };
/** How far along the present level, 0 to 1 (1 at the top). */
export function smithAlong(w: World, p: Player): number {
  const x = xpOf(w, p) ?? 0, l = levelOfXp(x);
  return l >= SMITHING.top ? 1 : (x - smithXpFor(l)) / (smithXpFor(l + 1) - smithXpFor(l));
}
/**
 * The level of the smith on this floor: one hidden in the tower, who is better the higher he hides; or a blacksmith
 * of the overworld, who forges what the Tower's first floor drops at a world's start and a tier better for each
 * land his place has heard was cleared (Phase 2, piece 3; the owner's decision 2, archive N129).
 */
export function keeperLevel(w: World): number {
  if (w.loc.kind === 'tower') return hiddenSmithLevel(w.loc.segment, w.loc.floor);
  return townSmithLevel(w.loc.kind === 'overworld' ? landsHeard(w.overworld, settlementAt(w.overworld, w.loc.nodeId)) : 0);
}
/** The level of a blacksmith of the overworld whose place has heard of so many cleared lands. */
export const townSmithLevel = (heard: number): number => Math.min(SMITHING.top, SMITHING.townLevel + SMITHING.townPerLand * Math.max(0, heard));
/**
 * HOW MUCH OF A BLACKSMITHING LEVEL A BODY CAN USE: all of it, today. THE HOOK for the owner's forging-strain dial
 * (archive N96, N98: after a first incarnation, a level you SET against the body's strain; parked until the
 * overworld is built): it plugs in here, and nothing else has to change.
 */
export const vesselCap = (_w: World, _p: Player): number => SMITHING.top;
/** The level of a smith hidden in the tower: by the step of the climb his land stands at, and the floor of it he hides on. */
export const hiddenSmithLevel = (segment: number, floor: number): number => Math.min(SMITHING.top, SMITHING.hiddenLevel + SMITHING.hiddenPerLand * segment + SMITHING.hiddenPerFloor * floor);
function gain(w: World, p: Player, xp: number): void {
  const had = xpOf(w, p);
  if (had === null || xp <= 0) return;
  const before = levelOfXp(had);
  w.kept.smith[p.id] = Math.min(smithXpFor(SMITHING.top), had + xp);
  const now = smithLevel(w, p);
  if (now > before) w.events.push({ type: 'smith', what: 'level', level: now, gained: now - before, playerId: p.id });
}

/** A floor has been cleared: everyone who has been taught is owed one more free lesson. */
export function lessonEarned(w: World): void {
  for (const p of w.players) if (knowsSmithing(w, p)) p.lessons++;
}
/**
 * You walk up to a blacksmith. The first time ever, he teaches you (level 1). After that he gives every lesson you
 * are owed, one level each, while you are below his own level: there is nothing to press (the owner on the bloods,
 * archive N55: "an extra button you have to press after beating a boss"). Lessons he cannot give wait for a better smith.
 */
export function visitSmith(w: World, p: Player): void {
  if (!knowsSmithing(w, p)) {
    w.kept.smith[p.id] = 0; p.lessons = 0;
    w.events.push({ type: 'smith', what: 'learned', level: 1, gained: 1, playerId: p.id });
    return;
  }
  const his = keeperLevel(w), before = smithLevel(w, p);
  let level = before;
  while (p.lessons > 0 && level < his && level < SMITHING.top) { level++; p.lessons--; }
  if (level > before) {
    w.kept.smith[p.id] = Math.max(xpOf(w, p) ?? 0, smithXpFor(level));
    w.events.push({ type: 'smith', what: 'lesson', level, gained: level - before, playerId: p.id });
  } else if (p.lessons > 0) w.events.push({ type: 'smith', what: 'done', level, gained: 0, playerId: p.id });
}

// ------------------------------------------------------------------ purity (the sums are src/sim/purity.ts)
/**
 * How pure the materials of this floor are, 0 to 1. THE FORGE KEEPS PACE WITH THE LOOT (owner, 2026-12-23, archive
 * N108: "Go with A, let them keep pace ... making the forge run about even with the loot you can find"): a floor's
 * material is as pure as it takes to be forged into the best tier that floor DROPS (rarityCap). It still rises with
 * every floor (owner, N96: "the purity of materials increases as you go up"), a little within the floors that drop
 * the same best tier and a step where the drops step, to 1 on the last floor of the last land.
 */
export function floorPurity(w: World, id?: string): number {
  if (w.loc.kind === 'test') return 1;
  if (w.loc.kind === 'overworld') return groundPurity(w.overworld, w.loc.nodeId, goodOfThing(id));
  if (w.loc.kind !== 'tower') return SMITHING.purityLeast;
  return purityAt(w.run.order, w.loc.segment, w.loc.floor);
}
/** The good a thing of the overworld is gathered as (ironstone and an ingot: ore; pinewood and resin: wood; ...): ore when it is none of them. */
function goodOfThing(id?: string): Good {
  if (id === 'ironingot') return 'ore';
  if (id === 'pineresin') return 'wood';
  if (id === 'hempcloth') return 'lux';
  for (const g of Object.keys(WILD_RESOURCE) as Good[]) if (WILD_RESOURCE[g] === id) return g;
  return 'ore';
}

// ------------------------------------------------------------------ forging
/** Does this kind of part like this material's form best? */
export const favoured = (slot: string, id: string): boolean => formsOf(id).includes(SLOT_FORM[slot]);
/** The chances of each tier for a part forged at this level, of a material this pure. */
export function forgeOdds(level: number, purity: number, liked: boolean): { tier: number; chance: number }[] {
  const cap = purityCap(purity), v = (Math.max(1, level) + (liked ? SMITHING.favoured : 0)) / SMITHING.perTier;
  const low = Math.floor(v), up = v - low, odds = new Map<number, number>();
  const add = (tier: number, chance: number) => { const t = Math.max(0, Math.min(cap, tier)); if (chance > 0) odds.set(t, (odds.get(t) ?? 0) + chance); };
  add(low, (1 - up) * (1 - SMITHING.lucky)); add(low + 1, (1 - up) * SMITHING.lucky + up * (1 - SMITHING.lucky)); add(low + 2, up * SMITHING.lucky);
  return [...odds.entries()].map(([tier, chance]) => ({ tier, chance })).sort((a, b) => a.tier - b.tier);
}
function rollForgeTier(rng: Rng, level: number, purity: number, liked: boolean): number {
  let x = rng.next();
  const odds = forgeOdds(level, purity, liked);
  for (const o of odds) { x -= o.chance; if (x < 0) return o.tier; }
  return odds[odds.length - 1].tier;
}
/** What the smith on this floor asks for a part of about this tier. */
const fee = (base: number, tier: number): number => Math.round(base * RARITIES[Math.max(0, Math.min(RARITY_MAX, tier))].refineCostMult);
/** What he asks to forge a part of this material for you: by the tier his level gives as a rule (never above what the material can bear). */
export const forgeFee = (w: World, p: Player, id: string): number => Math.round(fee(SMITHING.forgeFee, Math.min(purityCap(purityOf(p, id)), Math.floor(keeperLevel(w) / SMITHING.perTier))) * serviceMult(w, 'smith')); // (a smith's fees follow the price of ore where he works: src/sim/market.ts)
/** Why a part cannot be forged, or null when it can. */
export function forgeBlock(w: World, p: Player, baseId: string, slot: string, id: string, paid: boolean): string | null {
  if (!knowsSmithing(w, p) && !paid) return 'the blacksmith has not taught you yet';
  if (!kindsOf(baseId).some((k) => k.slot === slot)) return 'it has no such part';
  if (!isMaterial(id)) return 'that is not a material';
  if (packCount(p, id) < SMITHING.cost) return `it takes ${SMITHING.cost} of one material`;
  if (p.parts.length >= SMITHING.bag) return 'your bag of parts is full';
  if (paid && p.gems < forgeFee(w, p, id)) return 'not enough gems';
  return null;
}
/**
 * Forge a part of this kind, for this kind of weapon (or of robe, or of boots), from a material in the pack. It goes
 * into your bag of loose parts. `paid`: the smith does it at his level, for gems, and you learn nothing. Null, and nothing spent, when it cannot be done.
 */
export function forgePart(w: World, p: Player, rng: Rng, baseId: string, slot: string, id: string, paid: boolean): LoosePart | null {
  if (forgeBlock(w, p, baseId, slot, id, paid)) return null;
  const level = paid ? keeperLevel(w) : smithLevel(w, p), purity = purityOf(p, id), cost = paid ? forgeFee(w, p, id) : 0;
  takeFromPack(p, id, SMITHING.cost); p.gems -= cost;
  const tier = rollForgeTier(rng, level, purity, favoured(slot, id)), land = materialLand(id);
  const worn = wornKind(baseId);
  let part: Part;
  if (worn) part = rollArmorPart(rng, worn, slot, tier, land); // a Lining with its extra stat; a Sash or a Binding with an art, or none
  else {
    const traits: (Trait | null)[] = Array.from({ length: traitSlots(tier) }, () => (rng.chance(GEAR_TUNING.blankSlotChance) ? null : rollTrait(rng, baseId, tier)));
    part = { slot, rarity: tier, land, els: rollPartElements(land, rng), traits, skill: rollReelSkill(rng, baseId) };
  }
  if (isPlainMaterial(id)) part.plain = true; // (it sells for scrap: the audit of Phase 2)
  const rolls: Record<string, number> = {};
  for (const line of kindsOf(baseId).find((k) => k.slot === slot)?.lines ?? []) rolls[line] = worn ? rollArmorLine(rng) : rollLine(rng);
  const loose: LoosePart = { part, rolls, baseId };
  p.parts.push(loose);
  // (YOU LEARN NOTHING FROM PLAIN STUFF BENEATH YOU: a part of the overworld's own materials teaches only while it
  // comes out at least as good as your level makes as a rule. Plain wood is bought at any board for a few gems, and
  // forging is free: without this, gems bought Blacksmithing 99 with no floor of the Tower climbed. So the
  // overworld's forge teaches up to about the level of its own blacksmith. The Tower's materials teach as before. The audit of Phase 2.)
  const learns = !paid && (!isPlainMaterial(id) || tier >= Math.floor(level / SMITHING.perTier));
  if (learns) gain(w, p, SMITHING.forgeXp * (tier + 1));
  w.events.push({ type: 'forged', tier, land, paid, playerId: p.id });
  return loose;
}

// ------------------------------------------------------------------ smelting (Phase 2, piece 3)
/** What a blacksmith asks to smelt one Iron Ingot, where he works (his fees follow the price of ore). Inside the tower nobody smelts. */
export const smeltFee = (w: World): number => Math.max(1, Math.round(SMITHING.smeltFee * serviceMult(w, 'smith')));
/** How many ingots this player could have smelted right now: by the ironstone carried and the gems. */
export const smeltMost = (w: World, p: Player): number => (w.loc.kind === 'tower' || !RESOURCES.ironingot ? 0 : Math.min(Math.floor(packCount(p, 'ironstone') / SMITHING.smelt), Math.floor(p.gems / smeltFee(w))));
/**
 * Have ironstone smelted into Iron Ingots at a blacksmith of the overworld: SMITHING.smelt of it for each, and a
 * small fee. An ingot is as pure as the ironstone it came from. Returns how many were made.
 */
export function smelt(w: World, p: Player, n: number): number {
  const made = Math.min(Math.floor(n), smeltMost(w, p));
  if (!(made >= 1)) return 0;
  const purity = purityOf(p, 'ironstone');
  takeFromPack(p, 'ironstone', made * SMITHING.smelt);
  p.gems -= made * smeltFee(w);
  addToPack(p, 'ironingot', made, purity);
  return made;
}

// ------------------------------------------------------------------ loose parts: fitting one, throwing one away
const copyPart = (q: Part): Part => ({ ...q, els: q.els ? { ...q.els } : undefined, traits: (q.traits ?? []).map((t) => (t ? { ...t } : null)), skill: q.skill ? { ...q.skill } : null });
/** Lift part number `i` of a weapon, a robe or boots out as a loose part (a copy: the thing itself is not changed). */
export function liftPart(g: Gear | Armor, i: number): LoosePart | null {
  if (isArmor(g)) {
    // a robe's or boots' part: its tier and material; a Lining takes the extra stat with it, a Sash or a Binding the art
    const q = armorParts(g)[i], kind = ARMOR_SLOTS[g.slot].find((k) => k.slot === q?.slot);
    if (!q || !kind) return null;
    const part: Part = { slot: q.slot, rarity: q.rarity, land: q.land, els: q.els ? { ...q.els } : undefined, ...(q.plain ? { plain: true as const } : {}) };
    if (kind.holds === 'stat') part.stat = g.stat;
    if (kind.holds === 'art') part.skill = g.art ? { id: g.art } : null;
    const lines: Record<string, number> = {};
    for (const line of kind.lines) lines[line] = line === 'armor' ? g.roll : g.statRoll;
    return { part, rolls: lines, baseId: g.baseId };
  }
  const q = partsOf(g)[i];
  if (!q) return null;
  const rolls: Record<string, number> = {};
  for (const line of partSlots(g.baseId).find((k) => k.slot === q.slot)?.lines ?? []) rolls[line] = g.rolls[line];
  return { part: copyPart(q), rolls, baseId: g.baseId };
}
/** Which part of a weapon, a robe or boots a loose part would replace, or -1 when it does not fit that kind of thing. */
export const fitsAt = (g: Gear | Armor | null | undefined, l: LoosePart | null | undefined): number => (g && l ? partsIn(g).findIndex((q) => q.slot === l.part.slot) : -1);
/** Would the part's ability be lost on this weapon (its kind cannot use it)? (A Sash's or a Binding's art is never lost: it fits every robe, or every pair of boots.) */
export const abilityLost = (g: Gear | Armor, l: LoosePart): boolean => !isArmor(g) && !!l.part.skill && !skillFits(l.part.skill.id, g.baseId);
/**
 * Fit loose part number `i` onto the weapon in that hand, or onto the robe or the boots you wear, in place of its part
 * of the same kind, which comes off whole and takes the loose part's place in the bag. Nothing is risked. An ability
 * the weapon's kind cannot use is lost.
 */
export function fitPart(p: Player, hand: Anvil, i: number): boolean {
  const g = p[hand], l = p.parts[i], at = fitsAt(g, l);
  if (!g || !l || at < 0) return false;
  const old = liftPart(g, at)!;
  if (isArmor(g)) {
    // (as a reel of the slot machine is taken: the part is its tier and its material; the stat or the art it brings becomes the robe's or the boots' own)
    const parts = (g.parts ??= armorParts(g)), kind = ARMOR_SLOTS[g.slot].find((k) => k.slot === parts[at].slot)!;
    parts[at] = { slot: parts[at].slot, rarity: Math.max(0, Math.min(RARITY_MAX, l.part.rarity)), land: l.part.land, els: l.part.els ? { ...l.part.els } : undefined, ...(l.part.plain ? { plain: true as const } : {}) };
    if (kind.holds === 'stat' && l.part.stat && ROBE_STATS[l.part.stat]) g.stat = l.part.stat;
    if (kind.holds === 'art') g.art = l.part.skill && ARTS[l.part.skill.id]?.slot === g.slot ? l.part.skill.id : null;
    for (const line of kind.lines) { const v = l.rolls[line]; if (typeof v === 'number') { if (line === 'armor') g.roll = v; else g.statRoll = v; } }
    g.rarity = overallRarity(parts);
    refreshMaxHp(p); // (a new Lining can change your health)
    p.parts[i] = old;
    return true;
  }
  if (!g.parts) g.parts = partsOf(g);
  const q = copyPart(l.part);
  if (q.skill && !skillFits(q.skill.id, g.baseId)) q.skill = null;
  q.rarity = Math.max(0, Math.min(RARITY_MAX, q.rarity));
  g.parts[at] = q; traitsOf(q);
  for (const [line, v] of Object.entries(l.rolls)) if (typeof v === 'number' && line in g.rolls) (g.rolls as Record<string, number>)[line] = v;
  g.rarity = overallRarity(g.parts);
  g.mag = Math.min(g.mag, effectiveStats(g).magSize);
  p.parts[i] = old;
  return true;
}
/** Throw loose part number `i` away, to make room. */
export function scrapPart(p: Player, i: number): boolean {
  if (!p.parts[i]) return false;
  p.parts.splice(i, 1);
  return true;
}

// ------------------------------------------------------------------ taking a part off a weapon
/** The chance a part of this tier comes off whole, at this level. A smith's hands (`paid`) are surer than his level alone. */
export function extractChance(level: number, tier: number, paid = false): number {
  const e = SMITHING.extract;
  return Math.max(e.least, Math.min(e.most, e.even + e.perLevel * (level - tier * SMITHING.perTier) + (paid ? SMITHING.edge : 0)));
}
/** What the smith on this floor asks to take a part of this tier off. */
export const extractFee = (tier: number, w?: World): number => Math.round(fee(SMITHING.extractFee, tier) * (w ? serviceMult(w, 'smith') : 1)); // (with a world: by the price of ore where the smith works)
/** Why a part cannot be taken off spare weapon number `spare` (or, with `worn`, off the robe or the boots you wear), or null when it can. */
export function extractBlock(w: World, p: Player, spare: number, part: number, paid: boolean, worn?: ArmorSlot): string | null {
  const g = worn ? p[worn] : p.spares[spare], q = g ? partsIn(g)[part] : undefined;
  if (!knowsSmithing(w, p) && !paid) return 'the blacksmith has not taught you yet';
  if (!g || !q) return 'no such part';
  if (p.parts.length >= SMITHING.bag) return 'your bag of parts is full';
  if (paid && p.gems < extractFee(q.rarity, w)) return 'not enough gems';
  return null;
}
/**
 * Take part number `part` off spare weapon number `spare`. The weapon is lost in the doing. The part comes off
 * whole into your bag, or shatters. `paid`: the smith does it, at his level and with his surer hands, for gems.
 * `worn`: off the robe or the boots you are wearing instead, which are lost the same way (there are no spare robes
 * in the pack). Returns whether it came off whole, or null (and nothing lost) when it cannot be tried.
 */
export function extractPart(w: World, p: Player, rng: Rng, spare: number, part: number, paid: boolean, worn?: ArmorSlot): boolean | null {
  if (extractBlock(w, p, spare, part, paid, worn)) return null;
  const g = worn ? p[worn]! : p.spares[spare], l = liftPart(g, part)!, tier = l.part.rarity;
  const ok = rng.chance(extractChance(paid ? keeperLevel(w) : smithLevel(w, p), tier, paid));
  if (paid) p.gems -= extractFee(tier, w);
  if (worn) wear(p, null, worn); else p.spares.splice(spare, 1);
  if (ok) p.parts.push(l);
  if (!paid) gain(w, p, (ok ? SMITHING.extractXp : SMITHING.shatterXp) * (tier + 1));
  w.events.push({ type: 'extract', ok, tier, paid, playerId: p.id });
  return ok;
}

// ------------------------------------------------------------------ loading a save
/** A bag with only real loose parts in it, no more than fit (for loading saves). `ok` checks a weapon (src/sim/save.ts). */
export function cleanLoose(raw: unknown, ok: (g: Gear) => boolean): LoosePart[] {
  if (!Array.isArray(raw)) return [];
  const out: LoosePart[] = [];
  for (const l of raw as LoosePart[]) {
    if (!l || typeof l !== 'object' || !l.part || typeof l.part !== 'object' || typeof l.baseId !== 'string') continue;
    if (out.length >= SMITHING.bag) break;
    const worn = wornKind(l.baseId);
    if (worn) {
      // a robe's or boots' part: a real kind of part, a real tier, a material or none; the stat and the art it carries must be real ones
      const kind = ARMOR_SLOTS[worn].find((k) => k.slot === l.part.slot), q = l.part;
      if (!kind || !Number.isInteger(q.rarity) || q.rarity < 0 || q.rarity > RARITY_MAX || !(q.land === null || typeof q.land === 'string')) continue;
      const part: Part = { slot: q.slot, rarity: q.rarity, land: q.land, els: cleanPartElements(q.els), ...(q.plain ? { plain: true as const } : {}) };
      if (kind.holds === 'stat') part.stat = typeof q.stat === 'string' && ROBE_STATS[q.stat] ? q.stat : 'health';
      if (kind.holds === 'art') part.skill = q.skill && typeof q.skill === 'object' && ARTS[q.skill.id]?.slot === worn ? { id: q.skill.id } : null;
      const lines: Record<string, number> = {};
      for (const line of kind.lines) { const v = (l.rolls as Record<string, unknown> | undefined)?.[line]; lines[line] = typeof v === 'number' && Number.isFinite(v) ? v : 1; }
      out.push({ part, rolls: lines, baseId: l.baseId });
      continue;
    }
    const kind = (() => { try { return partSlots(l.baseId).find((k) => k.slot === l.part.slot); } catch { return undefined; } })();
    if (!kind) continue;
    // (checked as the one part of a weapon of its kind: the same rules as any weapon's part)
    const rolls: Record<string, number> = { damage: 1, fireRate: 1, magSize: 1, reloadTime: 1 };
    const g = { id: 0, baseId: l.baseId, rarity: l.part.rarity, rolls, durability: GEAR_TUNING.maxDurability, mag: 0, parts: [l.part] } as unknown as Gear;
    if (!ok(g) || !g.parts || g.parts.length !== 1) continue;
    const kept: Record<string, number> = {};
    for (const line of kind.lines) { const v = (l.rolls as Record<string, unknown> | undefined)?.[line]; kept[line] = typeof v === 'number' && Number.isFinite(v) ? v : 1; }
    out.push({ part: g.parts[0], rolls: kept, baseId: l.baseId });
    if (out.length >= SMITHING.bag) break;
  }
  return out;
}
