// Gear: weapons made of parts, each with a rarity, stat "lines" and trait slots; robes and boots, and the refining
// furnace that re-rolls those two. (Weapons are re-rolled at the slot machine: src/sim/machine.ts.)

import type { Element } from '../data/elements';
import { landElement } from './elements';
import { RARITIES, RARITY_MAX } from '../data/rarities';
import { bloodHealth } from './blood';
import { PASSIVES } from '../data/skilltable';
import { GEAR_TUNING, STAT_LINES, TRAITS, TRAIT_IDS, TRAIT_TUNING, WEAPON_BASES, type StatLine } from '../data/weapons';
import type { Rng } from './rng';
import { ownSkill, rollFoundSkills } from './partskills';
import { ARMOR_BASES, ARMOR_TUNING, ARTS, ROBE_STATS } from '../data/armor';
import { CULTIVATION, DROPS, PLAYER, WEAPON_SLOTS } from '../data/balance';
import { PART_SLOTS } from '../data/weapons';
import type { Armor, ArmorSlot, Gear, Item, Part, Player, RefineResult, Trait } from './types';

export const isMelee = (baseId: string): boolean => !!WEAPON_BASES[baseId].melee;

/** The traits that can appear on this kind of weapon. */
export function traitPool(baseId: string): string[] {
  const kind = isMelee(baseId) ? 'melee' : 'ranged';
  return TRAIT_IDS.filter((id) => !TRAITS[id].only || TRAITS[id].only === kind);
}

/** The kinds of part a weapon of this kind is made of. */
export const partSlots = (baseId: string) => PART_SLOTS[isMelee(baseId) ? 'melee' : 'ranged'];
/** A fresh set of parts, all of one rarity. */
export const makeParts = (baseId: string, rarity: number, land: string | null = null, el: Element | null = null): Part[] => partSlots(baseId).map((s) => ({ slot: s.slot, rarity, land, ...(el ? { el } : {}), traits: emptySlots(rarity) }));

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
  return { id, tier: rng.weighted(tiers, (t) => Math.pow(TRAIT_TUNING.tierFall, t - min)) };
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
  return Math.round((g.rollMin + (g.rollMax - g.rollMin) * Math.pow(rng.next(), g.rollSkew)) * 100) / 100;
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
  return rng.weighted(idx, (i) => RARITIES[i].dropWeight * Math.pow(luck, i / 3));
}

/**
 * What a weapon of mixed parts is called and coloured by: the average of its parts (owner, 2026-12-19: "B").
 * A half rounds up.
 */
export const overallRarity = (parts: Part[]): number => (parts.length ? Math.round(parts.reduce((s, q) => s + q.rarity, 0) / parts.length) : 0);

/** A found weapon: every part rolls its own rarity ("a grey handle blue hilt and red blade"). `land` = where it was found. */
export function rollGear(id: number, rng: Rng, luck = 1, cap = RARITY_MAX, land: string | null = null): Gear {
  const base = rng.weighted(Object.values(WEAPON_BASES), (b) => b.dropWeight);
  // its element is its land's; in a land of two, one of them for the whole weapon (its id says which, so no dice are thrown for it)
  const el = landElement(land, id);
  const parts: Part[] = partSlots(base.id).map((s) => ({ slot: s.slot, rarity: rollRarity(rng, luck, cap), land, ...(el ? { el } : {}) }));
  return makeGear(id, base.id, overallRarity(parts), rng, parts);
}

export function gearName(g: Gear | null): string {
  return g ? `${RARITIES[g.rarity].name} ${WEAPON_BASES[g.baseId].name}` : 'Fists';
}

// ------------------------------------------------------------------ robes and boots

export const isArmor = (it: Item): it is Armor => 'slot' in it;

export function makeArmor(id: number, baseId: string, rarity: number, rng?: Rng): Armor {
  const base = ARMOR_BASES[baseId], t = ARMOR_TUNING;
  const roll = () => (rng ? Math.round(rng.range(t.rollMin, t.rollMax) * 100) / 100 : 1);
  const arts = Object.values(ARTS).filter((a) => a.slot === base.slot).map((a) => a.id);
  return {
    id, slot: base.slot, baseId, rarity, roll: roll(),
    stat: base.slot === 'robe' ? (rng ? rng.pick(Object.keys(ROBE_STATS)) : 'health') : null,
    statRoll: roll(),
    art: rng && rng.chance(t.artChance + t.artChancePerRarity * rarity) ? rng.pick(arts) : null,
    durability: GEAR_TUNING.maxDurability,
  };
}
export function rollArmor(id: number, rng: Rng, luck = 1, cap = RARITY_MAX, slot?: ArmorSlot): Armor {
  const base = rng.weighted(Object.values(ARMOR_BASES).filter((b) => !slot || b.slot === slot), (b) => b.dropWeight);
  return makeArmor(id, base.id, rollRarity(rng, luck, cap), rng);
}
/** A weapon, or now and then a robe or a pair of boots. */
export function rollItem(id: number, rng: Rng, luck = 1, cap = RARITY_MAX, land: string | null = null): Item {
  return rng.chance(DROPS.armorShare) ? rollArmor(id, rng, luck, cap) : rollGear(id, rng, luck, cap, land);
}

export function armorName(a: Armor): string {
  return `${RARITIES[a.rarity].name} ${ARMOR_BASES[a.baseId].name}`;
}
export const itemName = (it: Item): string => (isArmor(it) ? armorName(it) : gearName(it));

export interface ArmorStats { armor: number; speed: number; stat: { id: string; value: number } | null; art: string | null; broken: boolean }
export function armorStats(a: Armor): ArmorStats {
  const base = ARMOR_BASES[a.baseId], t = ARMOR_TUNING, mult = RARITIES[a.rarity].statMult;
  const broken = a.durability <= 0, k = broken ? t.brokenMult : 1;
  return {
    armor: base.armor * mult * a.roll * k,
    speed: (base.speed ?? 0) * (1 + (mult - 1) * t.bootSpeedRarity) * k,
    stat: a.stat ? { id: a.stat, value: ROBE_STATS[a.stat].per * (base.statMult ?? 1) * mult * a.statRoll * k } : null,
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
  return Math.round((PLAYER.maxHp + (p.level - 1) * CULTIVATION.hpPerLevel) * (1 + wornStats(p).health) * bloodHealth(p));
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
  for (const q of (c as Gear).parts ?? []) { q.rarity = Math.max(0, q.rarity - ARMOR_TUNING.echoTiers); traitsOf(q); } // every part of a weapon is weaker too, and its traits with it
  // and the weapon is what its lowered parts average, as a found one is (lowering each by two apart can disagree:
  // outside review, 2026-12-20, bug 7). Its bond and its pulls at the machine are left alone: questions for the owner
  if (!isArmor(c) && c.parts?.length) c.rarity = overallRarity(c.parts);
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

// ---- robes and boots at the furnace (owner, 2026-12-18: "I want a way to roll gear")
/** The three things a refining re-rolls on a robe or boots. Boots have no stat. */
export const ARMOR_LINES = ['armor', 'stat', 'art'] as const;
export const armorLines = (a: Armor): string[] => ARMOR_LINES.filter((l) => l !== 'stat' || a.slot === 'robe');
export const armorSeals = (a: Armor): number => (a.locks ?? []).filter((l) => armorLines(a).includes(l)).length;
export function toggleArmorSeal(a: Armor, index: number): void {
  const l = ARMOR_LINES[index];
  if (!l || !armorLines(a).includes(l)) return;
  const locks = a.locks ?? [];
  a.locks = locks.includes(l) ? locks.filter((x) => x !== l) : [...locks, l];
}
/** What a refining of a robe or boots costs (base x rarity x 1.5 for every sealed line), and its chance of a breakthrough. */
export function refineCostOf(a: Armor): number {
  return Math.round(GEAR_TUNING.baseRefineCost * RARITIES[a.rarity].refineCostMult * Math.pow(GEAR_TUNING.sealCostMult, armorSeals(a)));
}
export function breakthroughChanceOf(a: Armor): number {
  return GEAR_TUNING.breakthroughChance * Math.pow(GEAR_TUNING.breakthroughDecay, a.breakthroughs ?? 0);
}
export function rollArmorRefine(a: Armor, rng: Rng, forceBreakthrough = false): RefineResult {
  const t = ARMOR_TUNING, locks = a.locks ?? [];
  const roll = () => Math.round(rng.range(t.rollMin, t.rollMax) * 100) / 100;
  const arts = Object.values(ARTS).filter((x) => x.slot === a.slot).map((x) => x.id);
  const out = { roll: a.roll, stat: a.stat, statRoll: a.statRoll, art: a.art };
  if (!locks.includes('armor')) out.roll = roll();
  if (a.slot === 'robe' && !locks.includes('stat')) { out.stat = rng.pick(Object.keys(ROBE_STATS)); out.statRoll = roll(); }
  if (!locks.includes('art')) out.art = rng.chance(t.artChance + t.artChancePerRarity * a.rarity) ? rng.pick(arts) : null;
  const breakthrough = forceBreakthrough || rng.chance(breakthroughChanceOf(a));
  let newRarity = a.rarity;
  if (breakthrough) {
    // a breakthrough never makes it worse, and never takes an art away
    out.roll = Math.max(out.roll, a.roll);
    if (out.stat === a.stat) out.statRoll = Math.max(out.statRoll, a.statRoll);
    if (!out.art) out.art = a.art;
    if (a.rarity < RARITY_MAX) newRarity = a.rarity + 1;
  }
  return { breakthrough, newRarity, repair: armorSeals(a) === 0, armor: out };
}
export function applyArmorRefine(a: Armor, r: RefineResult): void {
  if (!r.armor) return;
  a.roll = r.armor.roll; a.stat = r.armor.stat; a.statRoll = r.armor.statRoll; a.art = r.armor.art;
  if (r.breakthrough) { a.breakthroughs = (a.breakthroughs ?? 0) + 1; a.rarity = r.newRarity; }
  if (r.breakthrough || r.repair) a.durability = GEAR_TUNING.maxDurability;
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
