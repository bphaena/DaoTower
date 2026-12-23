// THE SLOT MACHINE, the rules, second version (owner, 2026-12-20 and 2026-12-21). A weapon's parts are its reels.
// What a pull can do, what it costs and what it did. No screen code: the menu that shows it is in src/game/menus/.
// Numbers: src/data/machine.ts.
//
// EACH REEL LANDS ON A WHOLE NAMED PART (owner, 2026-12-22, archive N84: "I agree with A"). A pull gives every part
// that is not locked a NEW part of the same tier: what it is made of, its numbers, its passives, and its ability or a
// piece of one. You lock the parts you like and spin the rest. It costs gems and
// durability. The pull that takes the weapon to 0 durability BREAKS it: each spinning part may drop a tier, and
// no more pulls until it is mended. A weapon's first pull is free and safe, and so is your first pull at each
// machine you find (owner, 2026-12-21: "C both").
//
// WHAT A NEW PART IS MADE OF (owner, 2026-12-22, archive N88: "A agree, though feeding the machine the right items can
// skew that to roll other things"). The land the machine stands in: MACHINE.placeChance of the time the new part is
// of that land's material, otherwise it keeps what the old part was made of. A machine in no land (the overworld)
// leaves the material alone. What you FEED the machine skews the next pull: every part of a fed weapon adds
// MACHINE.fedPerPart to the chance that a reel lands on one of the fed materials instead, picked evenly among them
// ("when multiple things are feed in at once they each contribute to the next roll"). The pull uses them up.
// (Feeding it things that are not weapons is the owner's idea of the same day, not built.)
//
// HEAT (owner, 2026-12-20). Every pull warms the machine, and so does feeding it a spare weapon, more for a rarer
// one. The heat is the player's, for each machine, and is kept for the whole life (owner, 2026-12-21: "A"). How
// full the bar is depends on the weapon in the machine: a better weapon needs more heat. The warmer, the likelier
// a pull wakes THE FEATURE (the furnace's is the True Fire), and at a full bar much likelier. Parts rise ONLY in
// the feature. First a reel says which spinning part it takes: one of them, or (more rarely) all (owner,
// 2026-12-21: "a certain reel causes one or all of the parts to upgrade"; how: "A is good for now"). Then each
// part taken lands on a tier and takes it if it is better than its own, so it can rise several tiers at once and
// never falls. Then the machine is cold again.
// A fed weapon also makes the machine LEAN toward its tier until the next feature: that tier is landed on more
// often, which crowds better tiers out ("It ups the odds of red parts but not just generally better rolls").
//
// Every question here can be asked with the player who is pulling. Without one, only the weapon is looked at.

import { takeFromPack } from './inventory';
import { materialLand } from './materials';
import { MACHINE } from '../data/machine';
import { RARITIES, RARITY_MAX } from '../data/rarities';
import { GEAR_TUNING } from '../data/weapons';
import { MATERIALS } from '../data/materials';
import { rollPartElements } from './elements';
import { artsFor } from './worn';
import { ARMOR_SLOTS, ARTS, ROBE_STATS } from '../data/armor';
import { armorParts, artChanceAt, effectiveStats, isArmor, overallRarity, partSlots, partsOf, rollArmorLine, rollLine, rollTrait, traitSlots, traitsOf } from './gear';
import { rollReelSkill } from './partskills';
import type { Rng } from './rng';
import type { Armor, Gear, Part, Player, SpinOffer, Trait } from './types';

/** What the machine takes: a weapon, a robe or a pair of boots (owner, archive N89: "I want robes and boots to spin the same as weapons"). Each is made of three parts, and each part is a reel. */
export type Spun = Gear | Armor;
/** The kinds of part it is made of, and the rolled numbers each carries. */
export const spunKinds = (g: Spun): { slot: string; name: string; lines: readonly string[] }[] => (isArmor(g) ? ARMOR_SLOTS[g.slot] : partSlots(g.baseId));
/** Its parts, in order. */
export const spunParts = (g: Spun): Part[] => (isArmor(g) ? armorParts(g) : partsOf(g));
/** Its rolled numbers, by line: a weapon's four stat lines; a robe's armour and extra stat; boots' armour and speed. */
export const lineRolls = (g: Spun): Record<string, number> => (isArmor(g) ? { armor: g.roll, [g.slot === 'robe' ? 'stat' : 'speed']: g.statRoll } : { ...g.rolls });
function setLine(g: Spun, line: string, v: number): void {
  if (!isArmor(g)) (g.rolls as Record<string, number>)[line] = v;
  else if (line === 'armor') g.roll = v;
  else g.statRoll = v;
}

export type Landing = 'locked' | 'down' | 'same' | 'up';
export interface SpinResult {
  landings: Landing[]; // one for each part, in order
  rolls: Record<string, number>; // its rolled numbers afterwards, by line (lineRolls)
  tiers: number[]; // each part's tier afterwards
  parts: (Part | null)[]; // the new part each spinning reel landed on (null: locked, the part stays as it is)
  feature: boolean; // this pull woke the feature
  all: boolean; // ...and it took every spinning part (else one of them)
  landed: (number | null)[]; // ...the tier each part it took landed on (null: not taken). The part has it if it is better than its own
  from: number[]; // each part's tier before the pull
  heat: number; // the machine's heat afterwards (cold again after the feature)
  jackpot: boolean; // every reel spun and every one came up better: a breakthrough
  free: boolean; // the weapon's first pull: nothing paid, nothing worn, nothing risked
  wear: number; // the durability this pull costs
  broke: boolean; // this pull took the weapon to 0 durability
}

const GOLD = RARITIES.findIndex((r) => r.id === 'gold');
const spinning = (g: Spun, locked: boolean[]): number => spunParts(g).filter((_, i) => !locked[i]).length;

/** A weapon with no parts yet (from before there were any) gets them the first time it meets the machine. */
export function ensureParts(g: Spun): Part[] { if (!g.parts) g.parts = spunParts(g); return g.parts; }

/** "The first roll should always be free and have no chance of regression": a weapon that has never been pulled,
 *  or a machine this player has never pulled at in this life. One free pull uses up both. */
export const freeSpin = (g: Spun, p?: Player): boolean => MACHINE.firstFree && (!(g.spun ?? 0) || (!!p && !p.machines.includes(MACHINE.id)));
/** A broken weapon cannot be pulled again until it is mended (a first, free pull always can). */
export const canSpin = (g: Spun, p?: Player): boolean => freeSpin(g, p) || g.durability > 0;

// ---- heat
/** The machine's heat, as this player left it. */
export const heatOf = (p?: Player): number => p?.heat[MACHINE.id] ?? 0;
/** How much heat fills the bar for this weapon: more for a better one. */
export const heatFull = (g: Spun): number => MACHINE.heatFull * (1 + MACHINE.heatHarder * g.rarity);
/** How full the bar is, 0 to 1, with this weapon in the machine. */
export const heatShare = (g: Spun, heat: number): number => Math.max(0, Math.min(1, heat / heatFull(g)));
/** Heat with some added: never past a full bar for the weapon in the machine, and never less than there was. */
const warmed = (g: Spun, heat: number, by: number): number => Math.max(heat, Math.min(heatFull(g), heat + by));
/** The machine's heat after a pull of these reels. */
export const heatAfterPull = (g: Spun, locked: boolean[], p?: Player): number => (p ? warmed(g, heatOf(p), spinning(g, locked) * MACHINE.heatPerReel) : 0);
/** How much a fed weapon warms the machine: more for a rarer one. */
export const feedHeat = (spare: Gear): number => MACHINE.feedHeat + MACHINE.feedHeatPerTier * spare.rarity;
/** The chance a pull wakes the feature, by how full the bar is. */
export const featureChance = (share: number): number => (share >= 1 ? MACHINE.featureFull : MACHINE.featureCold + (MACHINE.featureWarm - MACHINE.featureCold) * Math.max(0, share));
/** The tier this machine leans toward for this player (the last weapon fed), or null. */
export const leanOf = (p?: Player): number | null => p?.leans[MACHINE.id] ?? null;
/** The weight of each tier a part can land on in the feature. */
export const featureWeights = (lean: number | null): number[] => RARITIES.map((_, t) => (MACHINE.featureTiers[t] ?? 0) * (t === lean ? MACHINE.leanMult : 1));
/** The chance a part rises if the feature wakes. */
export function riseChance(q: Part, lean: number | null): number {
  const ws = featureWeights(lean), all = ws.reduce((s, x) => s + x, 0);
  return all > 0 ? ws.reduce((s, x, t) => s + (t > q.rarity ? x : 0), 0) / all : 0;
}
function landOn(rng: Rng, lean: number | null): number {
  const ws = featureWeights(lean);
  let x = rng.next() * ws.reduce((s, y) => s + y, 0);
  for (let t = 0; t < ws.length; t++) { x -= ws[t]; if (x < 0) return t; }
  return 0;
}

/** Feed spare weapon number `i` to the machine: it is gone, the machine is warmer, it leans toward that weapon's
 *  tier, and what its parts were made of skews the next pull. The weapon in your hands is the one in the machine.
 *  Null if there is no such spare. */
export function feedSpare(p: Player, i: number, g: Spun | null = p.weapon): { tier: number; heat: number; mats: string[] } | null {
  const spare = p.spares[i];
  if (!spare || !g) return null;
  p.spares.splice(i, 1);
  p.heat[MACHINE.id] = warmed(g, heatOf(p), feedHeat(spare));
  p.leans[MACHINE.id] = spare.rarity;
  const mats = partsOf(spare).map((q) => q.land).filter((m): m is string => !!m && !!MATERIALS[m]);
  if (mats.length) p.fed[MACHINE.id] = [...fedOf(p), ...mats];
  return { tier: spare.rarity, heat: p.heat[MACHINE.id], mats };
}

/**
 * A material you gathered is given to the machine (owner, archive N88: "I'll change the idea of JUST feeding guns to
 * allow you to feed anything"; N89, "that works for me"): it skews the next pull toward its land's material as one
 * part of a fed weapon does, and adds a little heat. It leans the True Fire toward no tier.
 */
export function feedMaterial(p: Player, id: string, g: Spun | null = p.weapon): { heat: number; mats: string[] } | null {
  const land = materialLand(id);
  if (!land || !g || !takeFromPack(p, id, 1)) return null;
  p.heat[MACHINE.id] = warmed(g, heatOf(p), MACHINE.feedHeatMaterial);
  p.fed[MACHINE.id] = [...fedOf(p), land];
  return { heat: p.heat[MACHINE.id], mats: [land] };
}

// ---- what a new part is made of
/** The materials fed to this machine since its last pull, one for each fed part. */
export const fedOf = (p?: Player): string[] => p?.fed[MACHINE.id] ?? [];
/** The chance a reel of the next pull lands on one of the fed materials. */
export const fedChance = (p?: Player): number => Math.min(MACHINE.fedMost, fedOf(p).length * MACHINE.fedPerPart);
/** The material of the land a machine stands in, if it stands in one. */
export const placeMaterial = (place: string | null | undefined): string | null => (place && MATERIALS[place] ? place : null);
/** The chance of each material for the new part on this reel (null: plain), adding up to 1: for the screen, and what the roll follows. */
export function materialOdds(q: Part, place: string | null | undefined, p?: Player): { mat: string | null; chance: number }[] {
  const odds = new Map<string | null, number>(), add = (m: string | null, c: number) => { if (c > 0) odds.set(m, (odds.get(m) ?? 0) + c); };
  const fed = fedOf(p), f = fedChance(p), here = placeMaterial(place), own = q.land && MATERIALS[q.land] ? q.land : null;
  for (const m of fed) add(m, f / fed.length);
  if (here) add(here, (1 - f) * MACHINE.placeChance);
  add(own, (1 - f) * (here ? 1 - MACHINE.placeChance : 1));
  return [...odds.entries()].map(([mat, chance]) => ({ mat, chance })).sort((a, b) => b.chance - a.chance);
}
type MatOdds = { mat: string | null; chance: number }[];
function rollMaterial(rng: Rng, odds: MatOdds): string | null {
  let x = rng.next();
  for (const o of odds) { x -= o.chance; if (x < 0) return o.mat; }
  return odds[0]?.mat ?? null;
}
/** A whole new part for this reel, at this tier: its material and elemental rolls, its passives, its ability if it comes with one. (Its numbers are the weapon's stat lines, rolled by the pull.) */
export function reelPart(rng: Rng, g: Spun, q: Part, tier: number, odds: MatOdds): Part {
  const land = rollMaterial(rng, odds);
  if (isArmor(g)) {
    // a robe's or boots' part: its material; a Lining brings an extra stat; a Sash or a Binding brings an art, or none
    const kind = ARMOR_SLOTS[g.slot].find((k) => k.slot === q.slot), part: Part = { slot: q.slot, rarity: tier, land, els: rollPartElements(land, rng) };
    if (kind?.holds === 'stat') part.stat = rng.pick(Object.keys(ROBE_STATS));
    // (an art the new part's material can hold: its element must not conflict with the material's)
    const arts = artsFor(g.slot, land);
    if (kind?.holds === 'art') part.skill = rng.chance(artChanceAt(tier)) && arts.length ? { id: rng.pick(arts) } : null;
    return part;
  }
  const traits: (Trait | null)[] = Array.from({ length: traitSlots(tier) }, () => (rng.chance(GEAR_TUNING.blankSlotChance) ? null : rollTrait(rng, g.baseId, tier)));
  return { slot: q.slot, rarity: tier, land, els: rollPartElements(land, rng), traits, skill: rollReelSkill(rng, g.baseId) };
}

/** The chance a spinning part drops a tier when a pull breaks the weapon: clearly higher above gold. */
export const dropChance = (q: Part): number => (q.rarity <= 0 ? 0 : q.rarity > GOLD ? MACHINE.dropAboveGold : MACHINE.drop);

/** How much dearer the heat makes a pull: 1 on a cold machine, 1 + MACHINE.heatPrice at a full bar. So each pull costs a bit more than the last, until the feature wakes and the machine is cold again. */
export const heatPriceMult = (g: Spun, p?: Player): number => 1 + MACHINE.heatPrice * (p ? heatShare(g, heatOf(p)) : 0);
/** What a pull costs in gems: each spinning reel, by its part's rarity, and more the hotter the machine is. */
export function spinCost(g: Spun, locked: boolean[], p?: Player): number {
  if (freeSpin(g, p)) return 0;
  const plain = spunParts(g).reduce((s, q, i) => s + (locked[i] ? 0 : GEAR_TUNING.baseRefineCost * RARITIES[q.rarity].refineCostMult * MACHINE.costPerReel), 0);
  return Math.round(plain * heatPriceMult(g, p));
}
/** What a pull costs in durability: each spinning reel. */
export const spinWear = (g: Spun, locked: boolean[], p?: Player): number => (freeSpin(g, p) ? 0 : spinning(g, locked) * MACHINE.wearPerReel);
/** Would this pull take the weapon to 0 durability? */
export const spinBreaks = (g: Spun, locked: boolean[], p?: Player): boolean => { const wear = spinWear(g, locked, p); return wear > 0 && g.durability - wear <= 0; };

/** Roll a pull. Nothing is changed until it is applied (so the screen can show the reels turning first). */
export function rollSpin(g: Spun, locked: boolean[], rng: Rng, p?: Player, place?: string | null): SpinResult {
  const parts = spunParts(g), kinds = spunKinds(g);
  const was = lineRolls(g), rolls = { ...was };
  const free = freeSpin(g, p), wear = spinWear(g, locked, p), broke = spinBreaks(g, locked, p);
  // the pull warms the machine first, then the feature is rolled for (never on the pull that breaks the weapon)
  const warm = heatAfterPull(g, locked, p), lean = leanOf(p);
  const feature = !!p && !broke && spinning(g, locked) > 0 && rng.chance(featureChance(heatShare(g, warm)));
  const from = parts.map((q) => q.rarity), tiers = [...from];
  // which spinning parts the feature takes: all of them, or one
  const free2 = parts.map((_, i) => i).filter((i) => !locked[i]);
  const all = feature && free2.length > 1 && rng.chance(MACHINE.featureAll);
  const one = feature && !all ? free2[Math.min(free2.length - 1, Math.floor(rng.next() * free2.length))] : -1;
  const landed: (number | null)[] = parts.map(() => null);
  const landings: Landing[] = parts.map((q, i) => {
    if (locked[i]) return 'locked';
    // a spinning part's stat lines are rolled afresh (the new part itself is made below, once its tier is known)
    for (const line of kinds.find((k) => k.slot === q.slot)?.lines ?? []) rolls[line] = isArmor(g) ? rollArmorLine(rng) : rollLine(rng);
    if (broke && rng.chance(dropChance(q))) { tiers[i] = q.rarity - 1; return 'down'; }
    // a regular pull is numbers only; in the feature the part lands on a tier and takes it if it is better
    if (feature && (all || one === i)) { const t = landOn(rng, lean); landed[i] = t; if (t > q.rarity) { tiers[i] = t; return 'up'; } }
    // ...and outside it, once in a long while, a reel lands on a part one tier better (somebody must be pulling, as for the feature)
    if (!!p && !feature && !broke && q.rarity < RARITY_MAX && rng.chance(MACHINE.riseOnPull)) { tiers[i] = q.rarity + 1; return 'up'; }
    return 'same';
  });
  // each spinning reel lands on a whole new part, at the tier the pull left it
  const fresh = parts.map((q, i) => (locked[i] ? null : reelPart(rng, g, q, Math.max(0, Math.min(RARITY_MAX, tiers[i])), materialOdds(q, place, p))));
  const spun = landings.filter((l) => l !== 'locked');
  const jackpot = spun.length === parts.length && parts.length > 0 && spun.every((l) => l === 'up');
  // a breakthrough never makes a line worse
  if (jackpot) for (const k of Object.keys(rolls)) rolls[k] = Math.max(rolls[k], was[k] ?? rolls[k]);
  return { landings, tiers, parts: fresh, feature, all, landed, from, heat: feature ? 0 : warm, rolls, jackpot, free, wear, broke };
}

/**
 * A pull has been rolled: what it COSTS happens now, whatever is chosen afterwards (the owner's brief, archive N92:
 * "Gems, durability wear, and Heat are still spent/gained either way"): the machine's heat, the wear, the break and
 * the tier it takes from a part (from the part held now, and the new part was rolled a tier lower too: a break
 * cannot be refused), a breakthrough's mending. What it OFFERS is returned, and kept on the player if there is one:
 * the new part of each spun reel and the stat lines it would bring. Nothing of that is on the weapon until takeSpin.
 */
export function settleSpin(g: Spun, r: SpinResult, p?: Player): SpinOffer {
  const parts = ensureParts(g);
  if (p && !p.machines.includes(MACHINE.id)) p.machines.push(MACHINE.id);
  if (p) { p.heat[MACHINE.id] = r.heat; if (r.feature) delete p.leans[MACHINE.id]; delete p.fed[MACHINE.id]; } // (the feature uses up the tier the machine leaned toward; any pull uses up the materials fed to it)
  // (the offer first, from the parts as they were; a result that names no new part for a spun reel offers the part it held, at the tier it landed on)
  const offer: SpinOffer = { gearId: g.id, rolls: { ...r.rolls }, parts: parts.map((q, i) => (r.landings[i] === 'locked' || r.landings[i] === undefined ? null : r.parts[i] ? copyPart(r.parts[i]!) : { ...copyPart(q), rarity: Math.max(0, Math.min(RARITY_MAX, r.tiers[i] ?? q.rarity)) })) };
  r.landings.forEach((l, i) => { if (parts[i] && l === 'down') { parts[i].rarity = Math.max(0, parts[i].rarity - 1); if (!isArmor(g)) traitsOf(parts[i]); } });
  g.spun = (g.spun ?? 0) + 1;
  g.rarity = overallRarity(parts);
  // a pull wears the weapon and never mends it (mending is the blacksmith's); only a breakthrough comes out whole
  g.durability = Math.max(0, g.durability - r.wear);
  if (r.jackpot) { g.breakthroughs = (g.breakthroughs ?? 0) + 1; g.durability = GEAR_TUNING.maxDurability; }
  if (!isArmor(g)) g.mag = Math.min(g.mag, effectiveStats(g).magSize);
  if (p) p.offer = offer;
  return offer;
}
const copyPart = (q: Part): Part => ({ ...q, els: q.els ? { ...q.els } : undefined, traits: (q.traits ?? []).map((t) => (t ? { ...t } : null)), skill: q.skill ? { ...q.skill } : null });
/** Is this offer for this weapon as it stands (the same weapon, with as many parts)? */
export const offerFor = (g: Spun | null | undefined, o: SpinOffer | null | undefined): o is SpinOffer => !!g && !!o && o.gearId === g.id && o.parts.length === spunParts(g).length && o.parts.some((q) => q !== null);
/** Take the offered new part of each reel marked true (with the stat lines it brings); every other part stays exactly as it is. Returns how many were taken. */
export function takeSpin(g: Spun, o: SpinOffer, reels: boolean[]): number {
  const parts = ensureParts(g), kinds = spunKinds(g);
  let taken = 0;
  o.parts.forEach((q, i) => {
    if (!q || !reels[i] || !parts[i]) return;
    const rarity = Math.max(0, Math.min(RARITY_MAX, q.rarity));
    if (isArmor(g)) {
      // a robe's or boots' part is its tier and what it is made of; the stat or the art it brings becomes the robe's or the boots' own
      const kind = ARMOR_SLOTS[g.slot].find((k) => k.slot === parts[i].slot);
      parts[i] = { slot: parts[i].slot, rarity, land: q.land, els: q.els ? { ...q.els } : undefined };
      if (kind?.holds === 'stat' && q.stat && ROBE_STATS[q.stat]) g.stat = q.stat;
      if (kind?.holds === 'art') g.art = q.skill && ARTS[q.skill.id]?.slot === g.slot ? q.skill.id : null;
    } else {
      parts[i] = copyPart(q);
      parts[i].rarity = rarity;
      traitsOf(parts[i]); // (the right number of trait slots for its tier, and no trait above it)
    }
    for (const line of kinds.find((k) => k.slot === parts[i].slot)?.lines ?? []) if (typeof o.rolls[line] === 'number') setLine(g, line, o.rolls[line]);
    taken++;
  });
  g.rarity = overallRarity(parts);
  if (!isArmor(g)) g.mag = Math.min(g.mag, effectiveStats(g).magSize);
  return taken;
}
/** The weapon as it would be with those reels taken: a copy, for the screen to show before you choose. */
export function previewTake<T extends Spun>(g: T, o: SpinOffer, reels: boolean[]): T {
  const copy = JSON.parse(JSON.stringify(g)) as T;
  takeSpin(copy, o, reels);
  return copy;
}
/** The pull settled and every new part taken at once: what a pull was before there was a choice (the tests' shorthand, and the automated player's). */
export function applySpin(g: Spun, r: SpinResult, p?: Player): void {
  const offer = settleSpin(g, r, p);
  takeSpin(g, offer, offer.parts.map((q) => q !== null));
  if (p) p.offer = null;
}

