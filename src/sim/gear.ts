// Gear: weapons made of parts, each with a rarity, stat "lines" and trait slots; robes and boots, made of three
// parts too. (All of them are re-rolled at the slot machine: src/sim/machine.ts.)

import { rollElements, rollPartElements } from './elements';
import { artsFor } from './worn';
import { RARITIES, RARITY_MAX } from '../data/rarities';
import { bloodHealth } from './blood';
import { PASSIVES } from '../data/skilltable';
import { GEAR_TUNING, STAT_LINES, TRAITS, TRAIT_IDS, TRAIT_TUNING, WEAPON_BASES, type StatLine } from '../data/weapons';
import type { Rng } from './rng';
import { ownSkill, rollFoundSkills } from './partskills';
import { ARMOR_BASES, ARMOR_SLOTS, ARMOR_TUNING, ARTS, ROBE_STATS } from '../data/armor';
import { CULTIVATION, DROPS, PLAYER, WEAPON_SLOTS } from '../data/balance';
import { BROKEN } from '../data/defeat';
import { PART_SLOTS } from '../data/weapons';
import type { Armor, ArmorSlot, Gear, Item, Part, Player, Trait } from './types';
import { pow } from './steady';

export const isMelee = (baseId: string): boolean => !!WEAPON_BASES[baseId].melee;

/** The traits that can appear on this kind of weapon. */
export function traitPool(baseId: string): string[] {
  const kind = isMelee(baseId) ? 'melee' : 'ranged';
  return TRAIT_IDS.filter((id) => !TRAITS[id].only || TRAITS[id].only === kind);
}

/** The kinds of part a weapon of this kind is made of. */
export const partSlots = (baseId: string) => PART_SLOTS[isMelee(baseId) ? 'melee' : 'ranged'];
/** A fresh set of parts, all of one rarity. */
export const makeParts = (baseId: string, rarity: number, land: string | null = null): Part[] => partSlots(baseId).map((s) => ({ slot: s.slot, rarity, land, traits: emptySlots(rarity) }));

// ------------------------------------------------------------------ traits: on parts, each with a tier of its own
/** How many trait slots a part of this tier has ("Only heavenly and above parts can have 2 or more trait slots"). */
export const traitSlots = (tier: number): number => TRAIT_TUNING.slots[tier] ?? 1;
const emptySlots = (tier: number): (Trait | null)[] => Array.from({ length: traitSlots(tier) }, () => null);
const traitMin = (id: string): number => TRAITS[id]?.min ?? 0;
/**
 * A part's trait slots, kept as its tier allows: the right number of slots (a part that drops below Radiant loses
 * its second), and no trait of a higher tier than the part (owner, 2026-12-21: "A"; a trait that does not exist
 * that low is gone). Every reader goes through here, so the rule holds however the part's tier was changed.
 */
export function traitsOf(q: Part): (Trait | null)[] {
  const n = traitSlots(q.rarity), ts = (q.traits ??= []);
  if (ts.length > n) ts.length = n;
  while (ts.length < n) ts.push(null);
  for (let i = 0; i < n; i++) {
    const t = ts[i];
    if (!t) continue;
    if (!TRAITS[t.id] || q.rarity < traitMin(t.id)) ts[i] = null;
    else t.tier = Math.max(traitMin(t.id), Math.min(q.rarity, t.tier));
  }
  return ts;
}
/** Is this trait doing anything? One that can be toggled may be switched off (src/sim/passives.ts). */
export const traitOn = (t: Trait): boolean => !(t.off && PASSIVES[t.id]?.kind === 'toggle');
/** How strong a trait is: what it is at Gold, scaled by its tier (or its own table). */
export const traitPower = (t: Trait): number => { const d = TRAITS[t.id]; return d.per ? d.per[t.tier] ?? d.at : d.at * (TRAIT_TUNING.tierMult[t.tier] ?? 1); };
/** What a trait is called: from Radiant up it carries its grander name. */
export const traitName = (t: Trait): string => { const d = TRAITS[t.id]; return t.tier >= TRAIT_TUNING.grandFrom && d.grand ? d.grand : d.name; };
/** Its tier and its name: "Gold Might". */
export const traitLabel = (t: Trait): string => `${RARITIES[t.tier].name} ${traitName(t)}`;
/** What it does, in words, on this kind of weapon. */
export const traitText = (t: Trait, baseId: string): string => TRAITS[t.id].say(traitPower(t), isMelee(baseId));
/** Every trait a weapon holds, on all its parts. */
export const gearTraits = (g: Gear): Trait[] => (g.parts ?? []).flatMap((q) => traitsOf(q).filter((t): t is Trait => t !== null));
/** How many trait slots a weapon has in all. */
export const gearTraitSlots = (g: Gear): number => partsOf(g).reduce((s, q) => s + traitsOf(q).length, 0);
/** A fresh trait for a part of this tier: one that exists that low, at a tier from the lowest it can be up to the part's own, lower ones likelier. */
export function rollTrait(rng: Rng, baseId: string, tier: number): Trait {
  const id = rng.weighted(traitPool(baseId).filter((x) => traitMin(x) <= tier), (x) => TRAITS[x].weight ?? 1);
  const min = traitMin(id), tiers: number[] = [];
  for (let t = min; t <= tier; t++) tiers.push(t);
  return { id, tier: rng.weighted(tiers, (t) => pow(TRAIT_TUNING.tierFall, t - min)) };
}
/** A weapon's parts (one from before there were parts reads as all of its own rarity). */
export const partsOf = (g: Gear): Part[] => g.parts ?? makeParts(g.baseId, g.rarity);
/** The rarity that multiplies this stat line: that of the part which carries the line. */
export function lineRarity(g: Gear, line: StatLine): number {
  if (!g.parts) return g.rarity;
  const slot = partSlots(g.baseId).find((s) => s.lines.includes(line))?.slot;
  return g.parts.find((q) => q.slot === slot)?.rarity ?? g.rarity;
}

/** A weapon. With an rng it is a found one: its lines are rolled, some trait slots are filled, and its skill places are rolled. Without, it is a made one, and carries its kind's own skill, whole. `parts`: its parts, if they are not all of one rarity. */
export function makeGear(id: number, baseId: string, rarity: number, rng?: Rng, parts: Part[] = makeParts(baseId, rarity)): Gear {
  // found gear comes with some traits already; the starting weapon has none
  if (rng) for (const q of parts) { const ts = traitsOf(q); for (let i = 0; i < ts.length; i++) ts[i] = rng.chance(GEAR_TUNING.traitChance) ? rollTrait(rng, baseId, q.rarity) : null; }
  const rolls = { damage: 1, fireRate: 1, magSize: 1, reloadTime: 1 } as Record<StatLine, number>;
  if (rng) for (const s of STAT_LINES) rolls[s] = rollLine(rng);
  // its skills sit on its parts (src/sim/partskills.ts). Parts that already say what they hold are left as they are
  if (parts.every((q) => q.skill === undefined)) { if (rng) rollFoundSkills(rng, baseId, parts); else ownSkill(parts, baseId); }
  const g: Gear = { id, baseId, rarity, rolls, breakthroughs: 0, durability: GEAR_TUNING.maxDurability, parts, mag: 0, reserve: WEAPON_BASES[baseId].startReserve };
  g.mag = effectiveStats(g).magSize;
  return g;
}

export function rollLine(rng: Rng): number {
  const g = GEAR_TUNING;
  return Math.round((g.rollMin + (g.rollMax - g.rollMin) * pow(rng.next(), g.rollSkew)) * 100) / 100;
}

/** The best rarity that can turn up on a floor of this level: the rarest tiers wait higher in the climb. */
export function rarityCap(level: number): number {
  return Math.max(0, Math.min(RARITY_MAX, DROPS.rarityCapBase + Math.floor((level - 1) / DROPS.rarityCapEvery)));
}
/** How lucky drops are on a floor of this level, times whatever luck the source has. */
export const levelLuck = (level: number, luck = 1) => luck * (1 + (level - 1) * DROPS.luckPerLevel);

export function rollRarity(rng: Rng, luck = 1, cap = RARITY_MAX): number {
  // luck > 1 makes the rarer tiers more likely
  const idx = RARITIES.map((_, i) => i).filter((i) => i <= cap);
  return rng.weighted(idx, (i) => RARITIES[i].dropWeight * pow(luck, i / 3));
}

/**
 * What a weapon of mixed parts is called and coloured by: the average of its parts (owner, 2026-12-19: "B").
 * A half rounds up.
 */
export const overallRarity = (parts: Part[]): number => (parts.length ? Math.round(parts.reduce((s, q) => s + q.rarity, 0) / parts.length) : 0);

/** A found weapon: every part rolls its own rarity ("a grey handle blue hilt and red blade"). `land` = where it was found. */
export function rollGear(id: number, rng: Rng, luck = 1, cap = RARITY_MAX, land: string | null = null): Gear {
  const base = rng.weighted(Object.values(WEAPON_BASES), (b) => b.dropWeight);
  const parts: Part[] = partSlots(base.id).map((s) => ({ slot: s.slot, rarity: rollRarity(rng, luck, cap), land }));
  const g = makeGear(id, base.id, overallRarity(parts), rng, parts);
  // its elemental rolls are its land's (they are rolled with dice of the weapon's own, so the world's dice fall as they always did)
  rollElements(g, land);
  return g;
}

export function gearName(g: Gear | null): string {
  return g ? `${RARITIES[g.rarity].name} ${WEAPON_BASES[g.baseId].name}` : 'Fists';
}

// ------------------------------------------------------------------ robes and boots

export const isArmor = (it: Item): it is Armor => 'slot' in it;

/** A fresh set of parts for a robe or boots, all of one rarity. */
export const makeArmorParts = (slot: ArmorSlot, rarity: number, land: string | null = null, rng?: Rng): Part[] =>
  ARMOR_SLOTS[slot].map((s) => ({ slot: s.slot, rarity, land, els: rng ? rollPartElements(land, rng) : undefined }));
/** A robe's or boots' parts (one from before they had parts reads as all of its own rarity). */
export const armorParts = (a: Armor): Part[] => a.parts ?? makeArmorParts(a.slot, a.rarity);
/** The tier of the part that holds this: what multiplies it. */
export function armorTier(a: Armor, holds: 'armor' | 'stat' | 'speed' | 'art'): number {
  const kind = ARMOR_SLOTS[a.slot].find((k) => k.holds === holds), q = kind && a.parts?.find((x) => x.slot === kind.slot);
  return q ? Math.max(0, Math.min(RARITY_MAX, q.rarity)) : a.rarity;
}
/** The chance a Sash or a Binding of this tier comes with an art. */
export const artChanceAt = (tier: number): number => ARMOR_TUNING.artChance + ARMOR_TUNING.artChancePerRarity * tier;
/**
 * A whole new part for a robe or boots, of this kind, at this tier, of this material: a Lining brings an extra stat;
 * a Sash or a Binding brings an art its material can hold, or none. (What the slot machine lands a reel on, and what
 * the blacksmith forges: src/sim/machine.ts, src/sim/smithing.ts.)
 */
export function rollArmorPart(rng: Rng, slot: ArmorSlot, part: string, tier: number, land: string | null): Part {
  const kind = ARMOR_SLOTS[slot].find((k) => k.slot === part), q: Part = { slot: part, rarity: tier, land, els: rollPartElements(land, rng) };
  if (kind?.holds === 'stat') q.stat = rng.pick(Object.keys(ROBE_STATS));
  // (an art the new part's material can hold: its element must not conflict with the material's)
  const arts = artsFor(slot, land);
  if (kind?.holds === 'art') q.skill = rng.chance(artChanceAt(tier)) && arts.length ? { id: rng.pick(arts) } : null;
  return q;
}
/** One roll of a robe's or boots' number. */
export const rollArmorLine = (rng: Rng): number => Math.round(rng.range(ARMOR_TUNING.rollMin, ARMOR_TUNING.rollMax) * 100) / 100;

/** `land`: what its parts are made of (the land it was found in). */
export function makeArmor(id: number, baseId: string, rarity: number, rng?: Rng, land: string | null = null): Armor {
  const base = ARMOR_BASES[baseId];
  const roll = () => (rng ? rollArmorLine(rng) : 1);
  const arts = artsFor(base.slot, land); // (the arts its Sash or its Binding, made of this land's material, can hold)
  return {
    id, slot: base.slot, baseId, rarity, roll: roll(),
    stat: base.slot === 'robe' ? (rng ? rng.pick(Object.keys(ROBE_STATS)) : 'health') : null,
    statRoll: roll(),
    art: rng && rng.chance(artChanceAt(rarity)) && arts.length ? rng.pick(arts) : null,
    durability: GEAR_TUNING.maxDurability,
    parts: makeArmorParts(base.slot, rarity, land, rng),
  };
}
export function rollArmor(id: number, rng: Rng, luck = 1, cap = RARITY_MAX, slot?: ArmorSlot, land: string | null = null): Armor {
  const base = rng.weighted(Object.values(ARMOR_BASES).filter((b) => !slot || b.slot === slot), (b) => b.dropWeight);
  return makeArmor(id, base.id, rollRarity(rng, luck, cap), rng, land);
}
/** A weapon, or now and then a robe or a pair of boots. */
export function rollItem(id: number, rng: Rng, luck = 1, cap = RARITY_MAX, land: string | null = null): Item {
  return rng.chance(DROPS.armorShare) ? rollArmor(id, rng, luck, cap, undefined, land) : rollGear(id, rng, luck, cap, land);
}

export function armorName(a: Armor): string {
  return `${RARITIES[a.rarity].name} ${ARMOR_BASES[a.baseId].name}`;
}
export const itemName = (it: Item): string => (isArmor(it) ? armorName(it) : gearName(it));

export interface ArmorStats { armor: number; speed: number; stat: { id: string; value: number } | null; art: string | null; broken: boolean }
export function armorStats(a: Armor): ArmorStats {
  // each number is multiplied by the tier of the part that carries it (N91): the Cloth or the Upper its armour, the Lining its extra stat, the Sole its speed
  const base = ARMOR_BASES[a.baseId], t = ARMOR_TUNING, mult = (holds: 'armor' | 'stat' | 'speed') => RARITIES[armorTier(a, holds)].statMult;
  const broken = a.durability <= 0, k = broken ? t.brokenMult : 1;
  return {
    armor: base.armor * mult('armor') * a.roll * k,
    speed: (base.speed ?? 0) * (1 + (mult('speed') - 1) * t.bootSpeedRarity) * (a.slot === 'boots' ? 1 + (a.statRoll - 1) * t.bootSpeedRoll : 1) * k,
    stat: a.stat ? { id: a.stat, value: ROBE_STATS[a.stat].per * (base.statMult ?? 1) * mult('stat') * a.statRoll * k } : null,
    art: broken ? null : a.art,
    broken,
  };
}

/** Everything the player's robe and boots add up to. */
export interface WornStats { armor: number; speed: number; health: number; damage: number; crit: number; regen: number; robeArt: string | null; bootsArt: string | null }
export function wornStats(p: Player): WornStats {
  const out: WornStats = { armor: 0, speed: 0, health: 0, damage: 0, crit: 0, regen: 0, robeArt: null, bootsArt: null };
  for (const a of [p.robe, p.boots]) {
    if (!a) continue;
    const st = armorStats(a);
    out.armor += st.armor; out.speed += st.speed;
    if (st.stat) out[st.stat.id as 'speed' | 'health' | 'damage' | 'crit' | 'regen'] += st.stat.value;
    if (a.slot === 'robe') out.robeArt = st.art; else out.bootsArt = a.artOff ? null : st.art; // (the art of boots is a passive that can be switched off)
  }
  out.armor = Math.min(ARMOR_TUNING.cap, out.armor);
  return out;
}

/** The most health this player can have: cultivation level and a robe's bonus. */
export function maxHpOf(p: Player): number {
  return Math.round((PLAYER.maxHp + (p.level - 1) * CULTIVATION.hpPerLevel) * (1 + wornStats(p).health) * bloodHealth(p) * (p.frail ? BROKEN.health : 1));
}
/** Call after anything that changes it (new robe, level up, loading). Never heals. */
export function refreshMaxHp(p: Player): void {
  p.maxHp = maxHpOf(p);
  p.hp = Math.min(p.hp, p.maxHp);
}

/** D50 — a weaker copy of something the true form holds, to carry into a new life. */
export function echoOf(it: Item, id: number): Item {
  const c = JSON.parse(JSON.stringify(it)) as Item;
  c.id = id;
  c.rarity = Math.max(0, c.rarity - ARMOR_TUNING.echoTiers);
  for (const q of c.parts ?? []) { q.rarity = Math.max(0, q.rarity - ARMOR_TUNING.echoTiers); if (!isArmor(c)) traitsOf(q); } // every part is weaker too, and a weapon's traits with it
  // and the weapon is what its lowered parts average, as a found one is (lowering each by two apart can disagree:
  // outside review, 2026-12-20, bug 7). Its bond and its pulls at the machine are left alone: questions for the owner
  if (c.parts?.length) c.rarity = overallRarity(c.parts);
  c.durability = GEAR_TUNING.maxDurability;
  if (!isArmor(c)) {
    c.breakthroughs = 0;
    c.reserve = WEAPON_BASES[c.baseId].startReserve;
    c.mag = effectiveStats(c).magSize;
  }
  return c;
}
export const itemValue = (it: Item): number => Math.round(RARITIES[it.rarity].gemValue * (isArmor(it) ? 0.7 : 1));

export interface EffectiveStats {
  melee: boolean;
  damage: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  pellets: number;
  spread: number;
  bulletSpeed: number;
  range: number;
  knockback: number;
  bulletRadius: number;
  explodeRadius: number;
  critBonus: number;
  pierce: number;
  bounces: number;
  lifesteal: number;
  gemBonus: number;
  wearMult: number;
  split: number; // split shot: two more shots fly out to the sides, each for this share of the damage (0 = none)
  twin: number; // double shot: every shot has a twin beside it, for this share of the damage (0 = none)
  through: number; // sky piercer: shots fly through everything, and deal this share past a wall; a melee swing fires a beam for this share (0 = none)
  reach: number; // melee: how far the swing reaches, in pixels
  arc: number; // melee: how wide the swing is, in radians
  broken: boolean;
}

// The numbers the weapon actually fights with: base x rarity x lines x breakthroughs x traits.
export function effectiveStats(g: Gear): EffectiveStats {
  const b = WEAPON_BASES[g.baseId];
  // each stat line is multiplied by the rarity of the part that carries it
  const mult = (line: StatLine) => RARITIES[lineRarity(g, line)].statMult;
  const brk = 1 + g.breakthroughs * GEAR_TUNING.breakthroughStatBonus;
  // what its traits add up to: most add together; the two that take a share away (recharge time, wear) multiply
  const sum: Record<string, number> = {}, keep: Record<string, number> = {};
  for (const q of g.parts ?? []) for (const tr of traitsOf(q)) if (tr && traitOn(tr)) { const v = traitPower(tr); sum[tr.id] = (sum[tr.id] ?? 0) + v; keep[tr.id] = (keep[tr.id] ?? 1) * Math.max(0, 1 - v); }
  const tp = (id: string) => sum[id] ?? 0, tk = (id: string) => keep[id] ?? 1;
  const broken = g.durability <= 0;
  const melee = !!b.melee;
  let damage = b.damage * mult('damage') * brk * g.rolls.damage * (1 + tp('might'));
  if (broken) damage *= GEAR_TUNING.brokenDamageMult;
  return {
    melee,
    damage,
    fireRate: b.fireRate * (1 + (mult('fireRate') - 1) * 0.25) * (1 + (brk - 1) * 0.5) * g.rolls.fireRate * (1 + tp('swift')),
    magSize: Math.max(1, Math.round(b.magSize * (1 + (mult('magSize') - 1) * 0.4) * brk * g.rolls.magSize * (1 + tp('deepwell')))),
    // for recharge a HIGHER line is better, so it divides the time (and so does a better Grip on a ranged weapon)
    reloadTime: (b.reloadTime / (g.rolls.reloadTime * (1 + (brk - 1) * 0.5) * (melee ? 1 : 1 + (mult('reloadTime') - 1) * GEAR_TUNING.gripRecharge))) * tk('flow'),
    pellets: b.pellets,
    spread: b.spread,
    bulletSpeed: b.bulletSpeed,
    range: b.range,
    // melee: the fourth line is FORCE (knockback), and a better Handle throws harder
    knockback: (b.knockback ?? 0) * (melee ? g.rolls.reloadTime * (1 + tp('force')) * (1 + (mult('reloadTime') - 1) * GEAR_TUNING.handleForce) : 1),
    bulletRadius: b.bulletRadius ?? 4,
    explodeRadius: b.explode?.radius ?? 0,
    critBonus: (b.critBonus ?? 0) + tp('insight'),
    pierce: (b.pierce ?? 0) + Math.round(tp('piercing')),
    bounces: (b.bounces ?? 0) + Math.round(tp('rebound')),
    lifesteal: tp('lifesteal'),
    gemBonus: tp('fortune'),
    wearMult: tk('tempered'),
    split: melee ? 0 : Math.min(1, tp('split')),
    twin: melee ? 0 : Math.min(1, tp('double')),
    through: Math.min(1, tp('beam')),
    // melee: the third line is REACH, and a better Handle reaches further
    reach: (b.melee?.range ?? 0) * (1 + (g.rolls.magSize - 1) * GEAR_TUNING.meleeReachPerLine) * (1 + tp('reach')) * (1 + (mult('magSize') - 1) * GEAR_TUNING.handleReach),
    arc: b.melee?.arc ?? 0,
    broken,
  };
}

// ------------------------------------------------------------------ putting things in hands and on backs

/** Put a weapon in the player's hands (or empty them), ready after the usual moment it takes to switch. */
export function equip(p: Player, g: Gear | null): void {
  p.weapon = g;
  if (g) g.mag = Math.min(g.mag, effectiveStats(g).magSize);
  p.reloadT = 0; p.drawing = false; p.charge = 0; p.bloom = 0; p.burstLeft = 0;
  p.switchT = WEAPON_SLOTS.switchTime;
}

/** Put a weapon into the player's hands if they are empty, else the other slot. False if both are full. */
export function giveGear(p: Player, g: Gear): boolean {
  if (!p.weapon) { equip(p, g); return true; }
  if (!p.offhand) { p.offhand = g; return true; }
  return false;
}

/** Put a robe or boots on. Returns what was being worn there before (or null). */
export function wear(p: Player, a: Armor | null, slot: 'robe' | 'boots' = a?.slot ?? 'robe'): Armor | null {
  const old = p[slot];
  p[slot] = a;
  refreshMaxHp(p);
  return old;
}
