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

import { RARITIES, RARITY_MAX } from '../data/rarities';
import { SEGMENTS } from '../data/floors';
import { SLOT_FORM, SMITHING } from '../data/smithing';
import { GEAR_TUNING } from '../data/weapons';
import { rollPartElements } from './elements';
import { effectiveStats, overallRarity, partSlots, partsOf, rarityCap, rollLine, rollTrait, traitSlots, traitsOf } from './gear';
import { packCount, takeFromPack } from './inventory';
import { formsOf, materialLand } from './materials';
import { rollReelSkill, skillFits } from './partskills';
import type { Rng } from './rng';
import type { Hand } from './spares';
import type { Gear, LoosePart, Part, Player, Trait, World } from './types';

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
export const smithLevel = (w: World, p: Player): number => { const x = xpOf(w, p); return x === null ? 0 : levelOfXp(x); };
/** How far along the present level, 0 to 1 (1 at the top). */
export function smithAlong(w: World, p: Player): number {
  const x = xpOf(w, p) ?? 0, l = levelOfXp(x);
  return l >= SMITHING.top ? 1 : (x - smithXpFor(l)) / (smithXpFor(l + 1) - smithXpFor(l));
}
/** The level of the smith on this floor: the one in town, or one hidden in the tower, who is better the higher he hides. */
export function keeperLevel(w: World): number {
  if (w.loc.kind !== 'tower') return SMITHING.townLevel;
  return hiddenSmithLevel(w.loc.segment, w.loc.floor);
}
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

// ------------------------------------------------------------------ purity
/**
 * How pure the materials of this floor are, 0 to 1. THE FORGE KEEPS PACE WITH THE LOOT (owner, 2026-12-23, archive
 * N108: "Go with A, let them keep pace ... making the forge run about even with the loot you can find"): a floor's
 * material is as pure as it takes to be forged into the best tier that floor DROPS (rarityCap). It still rises with
 * every floor (owner, N96: "the purity of materials increases as you go up"), a little within the floors that drop
 * the same best tier and a step where the drops step, to 1 on the last floor of the last land.
 */
export function floorPurity(w: World): number {
  if (w.loc.kind === 'test') return 1;
  if (w.loc.kind !== 'tower') return SMITHING.purityLeast;
  return purityAt(w.run.order, w.loc.segment, w.loc.floor);
}
/** The same for any floor of a climb through these lands in this order: the land at step `segment`, its floor `floor`. */
export function purityAt(order: number[], segment: number, floor: number): number {
  let below = 0, all = 0;
  order.forEach((land, step) => { const n = SEGMENTS[land].floors.length; all += n; if (step < segment) below += n; });
  const n = below + floor + 1, cap = rarityCap(n);
  // the floors of this climb that drop the same best tier: this one is number `at` of `band` of them
  let band = 0, at = 0;
  for (let k = 1; k <= Math.max(all, n); k++) if (rarityCap(k) === cap) { band++; if (k <= n) at++; }
  return Math.max(SMITHING.purityLeast, Math.min(1, (cap - SMITHING.purityBand * (1 - at / band)) / RARITY_MAX));
}
/** How pure your stack of this material is, 0 to 1 (a stack holds one purity: what goes in is blended with what was there). */
export const purityOf = (p: Player, id: string): number => Math.max(0, Math.min(1, p.purity[id] ?? SMITHING.purityLeast));
/** The best tier a material this pure can become. */
export const purityCap = (purity: number): number => Math.max(0, Math.min(RARITY_MAX, Math.round(purity * RARITY_MAX)));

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
export const forgeFee = (w: World, p: Player, id: string): number => fee(SMITHING.forgeFee, Math.min(purityCap(purityOf(p, id)), Math.floor(keeperLevel(w) / SMITHING.perTier)));
/** Why a part cannot be forged, or null when it can. */
export function forgeBlock(w: World, p: Player, baseId: string, slot: string, id: string, paid: boolean): string | null {
  if (!knowsSmithing(w, p) && !paid) return 'the blacksmith has not taught you yet';
  if (!partSlots(baseId).some((k) => k.slot === slot)) return 'that weapon has no such part';
  if (!materialLand(id)) return 'that is not a material';
  if (packCount(p, id) < SMITHING.cost) return `it takes ${SMITHING.cost} of one material`;
  if (p.parts.length >= SMITHING.bag) return 'your bag of parts is full';
  if (paid && p.gems < forgeFee(w, p, id)) return 'not enough gems';
  return null;
}
/**
 * Forge a part of this kind, for this kind of weapon, from a material in the pack. It goes into your bag of loose
 * parts. `paid`: the smith does it at his level, for gems, and you learn nothing. Null, and nothing spent, when it cannot be done.
 */
export function forgePart(w: World, p: Player, rng: Rng, baseId: string, slot: string, id: string, paid: boolean): LoosePart | null {
  if (forgeBlock(w, p, baseId, slot, id, paid)) return null;
  const level = paid ? keeperLevel(w) : smithLevel(w, p), purity = purityOf(p, id), cost = paid ? forgeFee(w, p, id) : 0;
  takeFromPack(p, id, SMITHING.cost); p.gems -= cost;
  const tier = rollForgeTier(rng, level, purity, favoured(slot, id)), land = materialLand(id);
  const traits: (Trait | null)[] = Array.from({ length: traitSlots(tier) }, () => (rng.chance(GEAR_TUNING.blankSlotChance) ? null : rollTrait(rng, baseId, tier)));
  const part: Part = { slot, rarity: tier, land, els: rollPartElements(land, rng), traits, skill: rollReelSkill(rng, baseId) };
  const rolls: Record<string, number> = {};
  for (const line of partSlots(baseId).find((k) => k.slot === slot)?.lines ?? []) rolls[line] = rollLine(rng);
  const loose: LoosePart = { part, rolls, baseId };
  p.parts.push(loose);
  if (!paid) gain(w, p, SMITHING.forgeXp * (tier + 1));
  w.events.push({ type: 'forged', tier, land, paid, playerId: p.id });
  return loose;
}

// ------------------------------------------------------------------ loose parts: fitting one, throwing one away
const copyPart = (q: Part): Part => ({ ...q, els: q.els ? { ...q.els } : undefined, traits: (q.traits ?? []).map((t) => (t ? { ...t } : null)), skill: q.skill ? { ...q.skill } : null });
/** Lift a weapon's part number `i` out as a loose part (a copy: the weapon is not changed). */
function lift(g: Gear, i: number): LoosePart | null {
  const q = partsOf(g)[i];
  if (!q) return null;
  const rolls: Record<string, number> = {};
  for (const line of partSlots(g.baseId).find((k) => k.slot === q.slot)?.lines ?? []) rolls[line] = g.rolls[line];
  return { part: copyPart(q), rolls, baseId: g.baseId };
}
/** Which of a weapon's parts a loose part would replace, or -1 when it does not fit that kind of weapon. */
export const fitsAt = (g: Gear | null | undefined, l: LoosePart | null | undefined): number => (g && l ? partsOf(g).findIndex((q) => q.slot === l.part.slot) : -1);
/** Would the part's ability be lost on this weapon (its kind cannot use it)? */
export const abilityLost = (g: Gear, l: LoosePart): boolean => !!l.part.skill && !skillFits(l.part.skill.id, g.baseId);
/**
 * Fit loose part number `i` onto the weapon in that hand, in place of its part of the same kind, which comes off
 * whole and takes the loose part's place in the bag. Nothing is risked. An ability the weapon's kind cannot use is lost.
 */
export function fitPart(p: Player, hand: Hand, i: number): boolean {
  const g = p[hand], l = p.parts[i], at = fitsAt(g, l);
  if (!g || !l || at < 0) return false;
  const old = lift(g, at)!;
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
export const extractFee = (tier: number): number => fee(SMITHING.extractFee, tier);
/** Why a part cannot be taken off spare weapon number `spare`, or null when it can. */
export function extractBlock(w: World, p: Player, spare: number, part: number, paid: boolean): string | null {
  const g = p.spares[spare], q = g ? partsOf(g)[part] : undefined;
  if (!knowsSmithing(w, p) && !paid) return 'the blacksmith has not taught you yet';
  if (!g || !q) return 'no such part';
  if (p.parts.length >= SMITHING.bag) return 'your bag of parts is full';
  if (paid && p.gems < extractFee(q.rarity)) return 'not enough gems';
  return null;
}
/**
 * Take part number `part` off spare weapon number `spare`. The weapon is lost in the doing. The part comes off
 * whole into your bag, or shatters. `paid`: the smith does it, at his level and with his surer hands, for gems.
 * Returns whether it came off whole, or null (and nothing lost) when it cannot be tried.
 */
export function extractPart(w: World, p: Player, rng: Rng, spare: number, part: number, paid: boolean): boolean | null {
  if (extractBlock(w, p, spare, part, paid)) return null;
  const g = p.spares[spare], l = lift(g, part)!, tier = l.part.rarity;
  const ok = rng.chance(extractChance(paid ? keeperLevel(w) : smithLevel(w, p), tier, paid));
  if (paid) p.gems -= extractFee(tier);
  p.spares.splice(spare, 1);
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
