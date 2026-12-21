// Gear: weapons with a rarity, inscription slots and stat "lines", and the refining furnace that re-rolls them.

import { RARITIES, RARITY_MAX } from '../data/rarities';
import { bloodHealth } from './blood';
import { GEAR_TUNING, STAT_LINES, TRAITS, TRAIT_IDS, TRAIT_TUNING, WEAPON_BASES, type StatLine } from '../data/weapons';
import type { Rng } from './rng';
import { ARMOR_BASES, ARMOR_TUNING, ARTS, ROBE_STATS } from '../data/armor';
import { CULTIVATION, DROPS, PLAYER, WEAPON_SLOTS } from '../data/balance';
import { PART_SLOTS } from '../data/weapons';
import type { Armor, ArmorSlot, Gear, Item, Part, Player, RefineResult } from './types';

export const isMelee = (baseId: string): boolean => !!WEAPON_BASES[baseId].melee;

/** The inscriptions that can appear on this kind of weapon. */
export function traitPool(baseId: string): string[] {
  const kind = isMelee(baseId) ? 'melee' : 'ranged';
  return TRAIT_IDS.filter((id) => !TRAITS[id].only || TRAITS[id].only === kind);
}

/** The kinds of part a weapon of this kind is made of. */
export const partSlots = (baseId: string) => PART_SLOTS[isMelee(baseId) ? 'melee' : 'ranged'];
/** A fresh set of parts, all of one rarity. */
export const makeParts = (baseId: string, rarity: number, land: string | null = null): Part[] => partSlots(baseId).map((s) => ({ slot: s.slot, rarity, land, pulls: 0 }));
/** A weapon's parts (one from before there were parts reads as all of its own rarity). */
export const partsOf = (g: Gear): Part[] => g.parts ?? makeParts(g.baseId, g.rarity);
/** The rarity that multiplies this stat line: that of the part which carries the line. */
export function lineRarity(g: Gear, line: StatLine): number {
  if (!g.parts) return g.rarity;
  const slot = partSlots(g.baseId).find((s) => s.lines.includes(line))?.slot;
  return g.parts.find((q) => q.slot === slot)?.rarity ?? g.rarity;
}

export function makeGear(id: number, baseId: string, rarity: number, rng?: Rng): Gear {
  const pool = traitPool(baseId);
  const slots: (string | null)[] = [];
  for (let i = 0; i < RARITIES[rarity].slots; i++) {
    // found gear comes with some inscriptions already; the starting weapon is blank
    slots.push(rng && rng.chance(GEAR_TUNING.traitChance) ? rng.pick(pool) : null);
  }
  const rolls = { damage: 1, fireRate: 1, magSize: 1, reloadTime: 1 } as Record<StatLine, number>;
  if (rng) for (const s of STAT_LINES) rolls[s] = rollLine(rng);
  const g: Gear = { id, baseId, rarity, slots, rolls, breakthroughs: 0, durability: GEAR_TUNING.maxDurability, parts: makeParts(baseId, rarity), mag: 0, reserve: WEAPON_BASES[baseId].startReserve, lockSlots: slots.map(() => false), lockLines: [] };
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
  const parts: Part[] = partSlots(base.id).map((s) => ({ slot: s.slot, rarity: rollRarity(rng, luck, cap), land, pulls: 0 }));
  const g = makeGear(id, base.id, overallRarity(parts), rng);
  g.parts = parts;
  g.mag = effectiveStats(g).magSize;
  return g;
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
    if (a.slot === 'robe') out.robeArt = st.art; else out.bootsArt = st.art;
  }
  out.armor = Math.min(ARMOR_TUNING.cap, out.armor);
  return out;
}

/** The most health this player can have: cultivation level, the true form's boon, and a robe's bonus. */
export function maxHpOf(p: Player): number {
  return Math.round((PLAYER.maxHp + (p.level - 1) * CULTIVATION.hpPerLevel) * (1 + p.boon) * (1 + wornStats(p).health) * bloodHealth(p));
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
  for (const q of (c as Gear).parts ?? []) q.rarity = Math.max(0, q.rarity - ARMOR_TUNING.echoTiers); // every part of a weapon is weaker too
  // and the weapon is what its lowered parts average, as a found one is (lowering each by two apart can disagree:
  // outside review, 2026-12-20, bug 7). Its bond and its parts' pulls are left alone: questions for the owner
  if (!isArmor(c) && c.parts?.length) c.rarity = overallRarity(c.parts);
  c.durability = GEAR_TUNING.maxDurability;
  if (!isArmor(c)) {
    c.breakthroughs = 0;
    c.slots = c.slots.slice(0, Math.max(1, RARITIES[c.rarity].slots));
    c.lockSlots = c.slots.map(() => false); c.lockLines = [];
    c.reserve = WEAPON_BASES[c.baseId].startReserve;
    c.mag = effectiveStats(c).magSize;
  }
  return c;
}
export const itemValue = (it: Item): number => Math.round(RARITIES[it.rarity].gemValue * (isArmor(it) ? 0.7 : 1));

function countTrait(g: Gear, id: string): number {
  let n = 0;
  for (const s of g.slots) if (s === id) n++;
  return n;
}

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
  reach: number; // melee: how far the swing reaches, in pixels
  arc: number; // melee: how wide the swing is, in radians
  broken: boolean;
}

// The numbers the weapon actually fights with: base x rarity x lines x breakthroughs x inscriptions.
export function effectiveStats(g: Gear): EffectiveStats {
  const b = WEAPON_BASES[g.baseId];
  // each stat line is multiplied by the rarity of the part that carries it
  const mult = (line: StatLine) => RARITIES[lineRarity(g, line)].statMult;
  const brk = 1 + g.breakthroughs * GEAR_TUNING.breakthroughStatBonus;
  const t = TRAIT_TUNING;
  const broken = g.durability <= 0;
  const melee = !!b.melee;
  let damage = b.damage * mult('damage') * brk * g.rolls.damage * (1 + t.mightDamage * countTrait(g, 'might'));
  if (broken) damage *= GEAR_TUNING.brokenDamageMult;
  return {
    melee,
    damage,
    fireRate: b.fireRate * (1 + (mult('fireRate') - 1) * 0.25) * (1 + (brk - 1) * 0.5) * g.rolls.fireRate * (1 + t.swiftFireRate * countTrait(g, 'swift')),
    magSize: Math.max(1, Math.round(b.magSize * (1 + (mult('magSize') - 1) * 0.4) * brk * g.rolls.magSize * (1 + t.deepwellMag * countTrait(g, 'deepwell')))),
    // for recharge a HIGHER line is better, so it divides the time (and so does a better Grip on a ranged weapon)
    reloadTime: (b.reloadTime / (g.rolls.reloadTime * (1 + (brk - 1) * 0.5) * (melee ? 1 : 1 + (mult('reloadTime') - 1) * GEAR_TUNING.gripRecharge))) * Math.pow(1 - t.flowReload, countTrait(g, 'flow')),
    pellets: b.pellets,
    spread: b.spread,
    bulletSpeed: b.bulletSpeed,
    range: b.range,
    // melee: the fourth line is FORCE (knockback), and a better Handle throws harder
    knockback: (b.knockback ?? 0) * (melee ? g.rolls.reloadTime * (1 + t.forceKnockback * countTrait(g, 'force')) * (1 + (mult('reloadTime') - 1) * GEAR_TUNING.handleForce) : 1),
    bulletRadius: b.bulletRadius ?? 4,
    explodeRadius: b.explode?.radius ?? 0,
    critBonus: (b.critBonus ?? 0) + t.insightCrit * countTrait(g, 'insight'),
    pierce: (b.pierce ?? 0) + countTrait(g, 'piercing'),
    bounces: (b.bounces ?? 0) + countTrait(g, 'rebound'),
    lifesteal: t.lifestealHeal * countTrait(g, 'lifesteal'),
    gemBonus: t.fortuneBonus * countTrait(g, 'fortune'),
    wearMult: Math.pow(t.temperedWear, countTrait(g, 'tempered')),
    // melee: the third line is REACH, and a better Handle reaches further
    reach: (b.melee?.range ?? 0) * (1 + (g.rolls.magSize - 1) * GEAR_TUNING.meleeReachPerLine) * (1 + t.reachBonus * countTrait(g, 'reach')) * (1 + (mult('magSize') - 1) * GEAR_TUNING.handleReach),
    arc: b.melee?.arc ?? 0,
    broken,
  };
}

export function sealCount(g: Gear): number {
  return g.lockSlots.filter(Boolean).length + g.lockLines.length;
}

/** Price of one refining: base x rarity x 1.5 for every sealed inscription or line. */
export function refineCost(g: Gear): number {
  return Math.round(GEAR_TUNING.baseRefineCost * RARITIES[g.rarity].refineCostMult * Math.pow(GEAR_TUNING.sealCostMult, sealCount(g)));
}

export function breakthroughChance(g: Gear): number {
  return GEAR_TUNING.breakthroughChance * Math.pow(GEAR_TUNING.breakthroughDecay, g.breakthroughs);
}

/** Seal or unseal one inscription slot or stat line. */
export function toggleSeal(g: Gear, what: 'slot' | 'line', index: number): void {
  if (what === 'slot') {
    if (index >= 0 && index < g.slots.length) g.lockSlots[index] = !g.lockSlots[index];
  } else {
    const s = STAT_LINES[index];
    if (!s) return;
    if (g.lockLines.includes(s)) g.lockLines = g.lockLines.filter((x) => x !== s); else g.lockLines.push(s);
  }
}

// Work out what one refining does to a weapon.
export function rollRefine(g: Gear, rng: Rng, forceBreakthrough = false): RefineResult {
  const gt = GEAR_TUNING;
  const pool = traitPool(g.baseId);
  // sealed inscriptions and lines keep what they have
  const slots: (string | null)[] = g.slots.map((cur, i) => (g.lockSlots[i] ? cur : rng.chance(gt.blankSlotChance) ? null : rng.pick(pool)));
  const rolls = {} as Record<StatLine, number>;
  for (const s of STAT_LINES) rolls[s] = g.lockLines.includes(s) ? g.rolls[s] : rollLine(rng);
  const breakthrough = forceBreakthrough || rng.chance(breakthroughChance(g));
  let newRarity = g.rarity;
  if (breakthrough) {
    // a breakthrough never makes a line worse or empties a slot
    for (const s of STAT_LINES) rolls[s] = Math.max(rolls[s], g.rolls[s]);
    for (let i = 0; i < slots.length; i++) if (slots[i] === null) slots[i] = g.slots[i] ?? rng.pick(pool);
    if (slots.length < gt.maxSlots) slots.push(rng.pick(pool));
    if (g.rarity < RARITY_MAX) newRarity = g.rarity + 1;
  }
  return { slots, rolls, breakthrough, newRarity, repair: sealCount(g) === 0 };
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
/** Anything that can go in the furnace: what a refining costs, and its chance of a breakthrough. */
export function refineCostOf(it: Item): number {
  return isArmor(it) ? Math.round(GEAR_TUNING.baseRefineCost * RARITIES[it.rarity].refineCostMult * Math.pow(GEAR_TUNING.sealCostMult, armorSeals(it))) : refineCost(it);
}
export function breakthroughChanceOf(it: Item): number {
  return isArmor(it) ? GEAR_TUNING.breakthroughChance * Math.pow(GEAR_TUNING.breakthroughDecay, it.breakthroughs ?? 0) : breakthroughChance(it);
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
  return { slots: [], rolls: {} as Record<StatLine, number>, breakthrough, newRarity, repair: armorSeals(a) === 0, armor: out };
}
export function applyArmorRefine(a: Armor, r: RefineResult): void {
  if (!r.armor) return;
  a.roll = r.armor.roll; a.stat = r.armor.stat; a.statRoll = r.armor.statRoll; a.art = r.armor.art;
  if (r.breakthrough) { a.breakthroughs = (a.breakthroughs ?? 0) + 1; a.rarity = r.newRarity; }
  if (r.breakthrough || r.repair) a.durability = GEAR_TUNING.maxDurability;
}

export function applyRefine(g: Gear, r: RefineResult): void {
  g.slots = r.slots.slice();
  g.rolls = { ...r.rolls };
  while (g.lockSlots.length < g.slots.length) g.lockSlots.push(false);
  if (r.breakthrough) {
    g.breakthroughs += 1;
    for (const q of g.parts ?? []) q.rarity = Math.min(RARITY_MAX, q.rarity + (r.newRarity - g.rarity)); // every part rises with the weapon
    g.rarity = g.parts ? Math.max(r.newRarity, overallRarity(g.parts)) : r.newRarity;
  }
  // a breakthrough, or a refining with nothing sealed, makes it whole again
  if (r.breakthrough || r.repair) g.durability = GEAR_TUNING.maxDurability;
  g.mag = Math.min(g.mag, effectiveStats(g).magSize);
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
