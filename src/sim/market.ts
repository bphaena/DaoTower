// THE MARKET'S COUNTER (Phase 2 of the overworld, piece 2: "The market: buying, selling, shortages you can cause";
// the owner's go, archive N134; the plan is docs/OVERWORLD_PHASE2.md). The numbers: MARKET in src/data/economy.ts.
//
// A settlement with a counter (your home, every town and city, a village with a `market`) sells and buys the four
// goods across it, as things in your pack (GOODS_OF). What you buy leaves the place's storehouse and what you sell
// goes into it: so what the party does is in the world's numbers when the season turns.
//
// THE SHELF AND THE STOREHOUSE ARE TWO NUMBERS (the plan's hole 6). The place's own price follows its whole
// storehouse, which a pack cannot move. The counter's price starts at the place's price and moves as if each unit
// that crosses it were five in the storehouse (one over MARKET.shelf): every unit you buy costs more than the last
// and every unit you sell pays less. So a shelf can be bought out, and seen to be.
//
// WHAT STOPS FREE MONEY: the spread (you pay over the price and are paid under it); the price moving by the unit;
// the shelf (past it a good comes from further off at twice the usual, the most it ever costs: never a closed door);
// the purse (a place pays the party no more in a season than half a gem a head beyond what the party paid it);
// and the room in your pack (MARKET.stack). Gems are counted whole, always against the party: a sum paid is rounded
// up and a sum received down.
//
// WHAT IS KEPT (with the world, rule A2; never on a Floor): `Settlement.counter`, the season's dealings with the
// party (how many units of each good it has put in or taken out, and the gems the place has paid it beyond what it
// paid the place), gone a season after; and `Settlement.demand`, what the party bought there, fading over a year,
// which the place weighs when it next builds (`nextBuilding`). A price is never kept: it is worked out each time.
//
// SERVICES FOLLOW THE BUCKETS (`serviceMult`): the healer and a bed follow food; the smith and a shop's weapons
// follow ore; robes, boots and spare qi follow luxuries; each between half and twice what it cost before. Inside the
// tower nothing follows a market.

import { TOWN } from '../data/balance';
import { COUNTER_WARES, PLENTY_WARES, ECON, FORM_GOOD, FRUIT_WARE, GOODS_OF, GOOD_THING, MARKET, SERVICE_GOOD, type Service } from '../data/economy';
import { GOODS, PLACES, type Good } from '../data/overworld';
import { RARITIES, RARITY_MAX } from '../data/rarities';
import { SMITHING } from '../data/smithing';
import { LAND_FRUIT } from '../data/resources';
import { landsHeard, towerWares } from './climb';
import { seasonCount } from './clock';
import { crownOf, multOf, useOf, wantAll } from './economy';
import { armorParts, isArmor, itemValue, partsOf, wear } from './gear';
import { addToPack, packCount, takeFromPack } from './inventory';
import { formsOf, isMaterial } from './materials';
import { settlementAt, type Counter, type Flow, type MarketNote, type Overworld, type Settlement } from './overworld';
import { ownsStall } from './buildings';
import { groundPurity, purityAt, purityCap, purityOf } from './purity';
import type { ArmorSlot, Item, LoosePart, Player, World } from './types';
import { hereFloor } from './here';

const none = (): Record<Good, number> => ({ food: 0, ore: 0, wood: 0, lux: 0 });

/**
 * Does this settlement keep a counter: every settlement does (the owner, 2026-12-25, archive N138: "Yeah do A", after
 * walking wood to a village whose price they could see and finding nowhere to sell it). A plain village's is a TRADE
 * BOARD: the four goods' own things, both ways, out of its own small purse and shelf.
 */
export const hasCounter = (s: Settlement | null | undefined): s is Settlement => !!s;
/**
 * Does a MARKET stand here: your home, a town or a city, a village that has built one. Only a market deals in what is
 * not one of the four goods' own things: the wares that came down from the Tower, cloth, materials and made things,
 * and gear, sold or traded (the owner, N138: "I want to keep the market as a building for SOMETHING tho. Maybe like
 * auctions or gear or something?"; gear and wares are Fable's pick of those, auctions are written down only). A
 * market building also has the better spread, and its deed is the stall (src/sim/buildings.ts).
 */
export const hasMarket = (s: Settlement | null | undefined): boolean => !!s && (!!s.home || s.tier >= PLACES.townTier || s.buildings.includes('market'));
/** Is this thing one of the four goods' own (what any board trades)? */
export const isGoodThing = (id: string): boolean => (Object.values(GOOD_THING) as string[]).includes(id);

/** The settlement whose counter the party stands at (a place with a market's board in it), or null. */
export function counterAt(w: World): Settlement | null {
  if (w.loc.kind !== 'overworld' || !hereFloor(w).props.some((q) => q.kind === 'board')) return null;
  const s = settlementAt(w.overworld, w.loc.nodeId);
  return hasCounter(s) ? s : null;
}

/** This season's dealings between a place and the party, to read (nothing is written: a season with none reads as nothing). */
export function counterOf(o: Overworld, s: Settlement): Counter {
  const season = seasonCount(o.day);
  return s.counter && s.counter.season === season ? s.counter : { season, net: none(), out: 0 };
}
/** The same to write to: begun afresh when the season has turned (last season's units are kept one season more, for the reasons of a price). */
function openCounter(o: Overworld, s: Settlement): Counter {
  const season = seasonCount(o.day), was = s.counter;
  if (was && was.season === season) return was;
  const last = was && was.season === season - 1 && GOODS.some((g) => was.net[g] !== 0) ? { ...was.net } : undefined;
  return (s.counter = { season, net: none(), out: 0, ...(last ? { last } : {}) });
}

/** What a place needs of a good for one season: what its people (and its court, and its host) use. */
const needOf = (o: Overworld, s: Settlement, g: Good): number => useOf(o, s, g) + (g === 'food' ? crownOf(o, s, g) : 0);
/** Has a `market` been built here (a smaller spread). At a stall of your own you sell at the full price (src/sim/buildings.ts). */
const spreadOf = (s: Settlement) => (ownsStall(s) ? { buy: MARKET.spreadMarket.buy, sell: 1 } : s.buildings.includes('market') ? MARKET.spreadMarket : MARKET.spread);
/** The most a unit of anything costs at this counter, as a share of the usual: what it comes in for from further off; less at your home (the owner, archive N130). */
export const capOf = (s: Settlement): number => (s.home ? Math.min(MARKET.homeCap, MARKET.importMult) : MARKET.importMult);

/**
 * A market's purse for the season, in gems: what it can pay the party beyond what the party has paid it. Half a gem
 * a head, times one more for each land of the Tower the place has heard was cleared (the owner, archive N130, fix 2:
 * "richer Tower trade brings richer markets"; src/sim/climb.ts).
 */
export const purseOf = (o: Overworld, s: Settlement): number => Math.floor(s.people * MARKET.purseHead * (1 + landsHeard(o, s)));
/** What is left of it. */
export const purseLeft = (o: Overworld, s: Settlement): number => Math.max(0, purseOf(o, s) - counterOf(o, s).out);

/** What a place held of a good as the season opened for the party: its stores without what the party has since put in or taken out. */
const openStore = (o: Overworld, s: Settlement, g: Good): number => s.stores[g] - counterOf(o, s).net[g];
/** The shelf as the season opened: a share of what the place held above one season of its own need, in whole units. */
export const shelfOpen = (o: Overworld, s: Settlement, g: Good): number => Math.floor(MARKET.shelf * Math.max(0, openStore(o, s, g) - needOf(o, s, g)));
/** What is on the shelf now: what it opened with, less what the party bought, and what the party sold on top. */
export const shelfLeft = (o: Overworld, s: Settlement, g: Good): number => Math.max(0, shelfOpen(o, s, g) + counterOf(o, s).net[g]);

/**
 * The counter's price for a unit of a good, in gems, before the spread, when the party has put `net` units in (taken
 * out: below zero) this season: the place's own price where nothing has crossed the counter, and from there as if
 * each unit were five in the storehouse. Never over what the good comes in for from further off, never under the
 * least a full shelf pays.
 */
export function midPrice(o: Overworld, s: Settlement, g: Good, net: number, want: number = wantAll(o, s)[g]): number {
  const mult = multOf(openStore(o, s, g) + net / MARKET.shelf, want);
  return ECON.base[g] * Math.max(MARKET.glutMult, Math.min(capOf(s), mult));
}

export interface Deal { n: number; gems: number; shelf: number } // so many things; so many gems for them all; of them, so many units off the shelf (the rest from further off)

/**
 * What buying `n` things of a good would cost here: unit by unit, each dearer than the last; past the shelf at the
 * price of what comes from further off. No more than the buyer can pay for, and no more than fit in the pack
 * (`room`). Gems are rounded up.
 */
export function buyDeal(o: Overworld, s: Settlement, g: Good, n: number, gems = Infinity, room = Infinity, ware?: Ware): Deal { // ware: a thing other than the good's own (hemp cloth for luxuries): its units and how fine it is
  const want = wantAll(o, s)[g], sp = spreadOf(s).buy * (ware?.fine ?? 1), units = ware?.units ?? GOODS_OF[GOOD_THING[g]].units, far = ECON.base[g] * capOf(s);
  let net = counterOf(o, s).net[g], left = shelfLeft(o, s, g), sum = 0;
  const deal: Deal = { n: 0, gems: 0, shelf: 0 };
  for (let i = 0; i < Math.min(n, room); i++) {
    let cost = 0, off = 0;
    for (let u = 0; u < units; u++) {
      if (left - off >= 1) { off++; cost += sp * midPrice(o, s, g, net - off, want); } else cost += sp * far;
    }
    if (Math.ceil(sum + cost - 1e-9) > gems) break;
    sum += cost; net -= off; left -= off;
    deal.n++; deal.shelf += off; deal.gems = Math.ceil(sum - 1e-9);
  }
  return deal;
}
/**
 * What selling `n` of a thing would bring here: unit by unit, each for less than the last, and no more in all than
 * the market's purse still holds. Gems are rounded down.
 */
export function sellDeal(o: Overworld, s: Settlement, id: string, n: number, purity?: number): Deal { // purity: of the stack sold, for a material (a purer one is worth more)
  const def = wareOf(id, purity), deal: Deal = { n: 0, gems: 0, shelf: 0 };
  if (!def) return deal;
  // A THING MADE OF A COUNTER'S OWN GOODS (an ingot, a jar of resin) is worth more than what went into it, but never
  // more than those goods cost to buy at this same counter: else, where the spread is small (a market, a stall of
  // your own), buying wood, boiling it down and selling the resin back would empty the purse every season. (Found by
  // the audit of Phase 2: docs/REVIEW_LOG.md.)
  const spread = spreadOf(s), made = (GOODS_OF[id]?.fine ?? 1) > 1;
  const want = wantAll(o, s)[def.g], sp = made ? Math.min(spread.sell * def.fine, spread.buy) : spread.sell * def.fine, purse = purseLeft(o, s);
  let net = counterOf(o, s).net[def.g], sum = 0;
  for (let i = 0; i < n; i++) {
    let pay = 0;
    for (let u = 1; u <= def.units; u++) pay += sp * midPrice(o, s, def.g, net + u, want);
    if (Math.floor(sum + pay + 1e-9) > purse) break;
    sum += pay; net += def.units;
    deal.n++; deal.shelf += def.units; deal.gems = Math.floor(sum + 1e-9);
  }
  return deal;
}

/** The room a pack has for more of the thing a counter hands over for this good. */
export const packRoom = (p: Player, g: Good): number => Math.max(0, MARKET.stack - packCount(p, GOOD_THING[g]));

/**
 * Buy up to `n` of a good at the counter the party stands at: as many as the buyer can pay for and carry. They come
 * out of the place's stores as far as its shelf goes. Returns how many were bought.
 */
export function buyGood(w: World, p: Player, g: Good, n: number): number {
  const s = counterAt(w), o = w.overworld;
  if (!s || !(n >= 1) || !GOODS.includes(g)) return 0;
  const deal = buyDeal(o, s, g, Math.floor(n), p.gems, packRoom(p, g));
  if (deal.n < 1) return 0;
  takeOff(o, s, g, deal, deal.n * GOODS_OF[GOOD_THING[g]].units);
  p.gems -= deal.gems;
  addToPack(p, GOOD_THING[g], deal.n, groundPurity(o, s.node, g)); // (what a place sells is as pure as its ground gives it: piece 3)
  return deal.n;
}
/** A deal struck: the units leave the place's stores as far as its shelf went, the gems are counted into its purse, and what the party asked for is remembered. */
function takeOff(o: Overworld, s: Settlement, g: Good, deal: Deal, units: number): void {
  const c = openCounter(o, s);
  s.stores[g] = Math.max(0, s.stores[g] - deal.shelf);
  c.net[g] -= deal.shelf; c.out -= deal.gems;
  (s.demand ??= {})[g] = (s.demand[g] ?? 0) + units; // (what the party asks for is remembered: `nextBuilding`)
}
/**
 * Sell up to `n` of a thing from the pack at the counter the party stands at: as many as the purse still pays for.
 * They go into the place's stores. Returns how many were sold.
 */
export function sellGood(w: World, p: Player, id: string, n: number): number {
  const s = counterAt(w), o = w.overworld, def = wareOf(id, purityOf(p, id));
  if (!s || !def || !(n >= 1)) return 0;
  if (!hasMarket(s) && !isGoodThing(id)) return 0; // (a plain trade board buys the four goods' own things only)
  const deal = sellDeal(o, s, id, Math.min(Math.floor(n), packCount(p, id)), purityOf(p, id));
  if (deal.n < 1 || !takeFromPack(p, id, deal.n)) return 0;
  const c = openCounter(o, s);
  s.stores[def.g] += deal.shelf;
  c.net[def.g] += deal.shelf; c.out += deal.gems;
  p.gems += deal.gems;
  return deal.n;
}

/**
 * A sale with nobody standing at the counter (what the party left at a stall of its own: src/sim/buildings.ts): the
 * same deal out of the same purse, and the things go into the place's stores. Answers the deal struck.
 */
export function sellAway(o: Overworld, s: Settlement, id: string, n: number): Deal {
  const def = wareOf(id), deal = sellDeal(o, s, id, Math.floor(n));
  if (!def || deal.n < 1) return deal;
  const c = openCounter(o, s);
  s.stores[def.g] += deal.shelf;
  c.net[def.g] += deal.shelf; c.out += deal.gems;
  return deal;
}

// ------------------------------------------------------------------ what a thing is to a market (Phase 2, piece 3)
/** A thing a counter trades: the good it belongs to, how many units of it one is, and how many times its units' price it sells for. */
export interface Ware { g: Good; units: number; fine: number }
/**
 * What a material of the Tower this pure is worth, in gems, where its bucket costs the usual: a share
 * (MARKET.materialShare) of what a weapon of the best tier it can be forged into is worth. So a counter pays for
 * purity by the tier it opens, and bought materials always cost more than what is forged of them sells for.
 */
export const materialWorth = (purity: number): number => MARKET.materialShare * RARITIES[purityCap(purity)].gemValue;
const FRUITS = new Set(Object.values(LAND_FRUIT));
/**
 * What this thing is to a market, or null when no counter trades it: one of the four goods' own things; a thing of
 * the overworld made of them (an ingot, resin, hemp cloth), which trades as the goods it is; a land's fruit; or a
 * material of the Tower, which goes into the bucket of its form and is worth more the purer it is (`purity`: of
 * the stack it comes from).
 */
export function wareOf(id: string, purity = 0): Ware | null {
  const d = GOODS_OF[id];
  if (d) return { g: d.g, units: d.units, fine: d.fine ?? 1 };
  if (FRUITS.has(id)) return { g: FRUIT_WARE.g, units: FRUIT_WARE.units, fine: FRUIT_WARE.fine ?? 1 };
  if (isMaterial(id)) { const f = FORM_GOOD[formsOf(id)[0]]; return { g: f.g, units: f.units, fine: Math.max(1, materialWorth(purity) / (f.units * ECON.base[f.g])) }; }
  return null;
}

/** One more thing on a market's board beside the four goods: what it is, how pure, how many are left this season (Infinity: off the shelf of its good), and whether it came down from the Tower. */
export interface WareRow { id: string; purity: number; left: number; tower: boolean; step: number }
/**
 * WHAT ELSE THIS MARKET SELLS: hemp cloth, off its shelf of luxuries; and what has come down from the Tower (the
 * materials and the fruit of each land the place has heard was cleared: src/sim/climb.ts), a few of each a season,
 * as pure as that land's first floor gives them. `order`: the order this world's lands stand in.
 */
export function waresOf(o: Overworld, s: Settlement, order: number[]): WareRow[] {
  const c = counterOf(o, s);
  const want = wantAll(o, s);
  const own = COUNTER_WARES.filter((id) => !PLENTY_WARES.includes(id) || multOf(s.stores[GOODS_OF[id].g], want[GOODS_OF[id].g]) <= 1).map((id): WareRow => ({ id, purity: groundPurity(o, s.node, GOODS_OF[id].g), left: Infinity, tower: false, step: -1 }));
  const tower = towerWares(o, s, order).map((x): WareRow => ({ id: x.id, purity: x.fruit ? 0 : purityAt(order, x.step, 0), left: Math.max(0, x.stock - (c.wares?.[x.id] ?? 0)), tower: true, step: x.step }));
  return [...own, ...tower];
}
/** The room a pack has for more of a thing. */
export const roomFor = (p: Player, id: string): number => Math.max(0, MARKET.stack - packCount(p, id));
/**
 * What buying `n` of one of those would cost here. Hemp cloth comes off the shelf of luxuries like the good itself.
 * A thing of the Tower is not the place's own: it costs what it is worth at the counter's price of its bucket as it
 * stands (never under the usual: what comes down from the Tower is never cheap), the same for each, and there are
 * only so many a season. Buying one moves no price; so one bought can never be sold back here for more.
 */
export function wareDeal(o: Overworld, s: Settlement, row: WareRow, n: number, gems = Infinity, room = Infinity): Deal {
  const ware = wareOf(row.id, row.purity);
  if (!ware) return { n: 0, gems: 0, shelf: 0 };
  if (!row.tower) return buyDeal(o, s, ware.g, n, gems, room, ware);
  const mid = midPrice(o, s, ware.g, counterOf(o, s).net[ware.g], wantAll(o, s)[ware.g]); // (the counter's price right now, as the party's own dealings this season have left it)
  const each = ware.fine * ware.units * spreadOf(s).buy * Math.max(ECON.base[ware.g], Math.min(ECON.base[ware.g] * capOf(s), mid));
  const most = Math.max(0, Math.min(Math.floor(n), row.left, room, Math.floor((gems + 1e-9) / Math.max(1e-9, each))));
  return { n: most, gems: Math.ceil(most * each - 1e-9), shelf: 0 };
}
/** Buy up to `n` of one of the other things on the board the party stands at. Returns how many were bought. */
export function buyWare(w: World, p: Player, id: string, n: number): number {
  const s = counterAt(w), o = w.overworld;
  if (!s || !hasMarket(s) || !(n >= 1)) return 0;
  const row = waresOf(o, s, w.run.order).find((r) => r.id === id), ware = row ? wareOf(id, row.purity) : null;
  if (!row || !ware) return 0;
  const deal = wareDeal(o, s, row, Math.floor(n), p.gems, roomFor(p, id));
  if (deal.n < 1) return 0;
  if (row.tower) { const c = openCounter(o, s); c.out -= deal.gems; (c.wares ??= {})[id] = (c.wares[id] ?? 0) + deal.n; }
  else takeOff(o, s, ware.g, deal, deal.n * ware.units);
  p.gems -= deal.gems;
  addToPack(p, id, deal.n, row.tower && FRUITS.has(id) ? undefined : row.purity);
  return deal.n;
}
/** What in this pack a counter would buy, beside the four goods' own things: materials, fruit, things made of goods. In the order of the pack. */
export const packWares = (p: Player): { id: string; n: number }[] => Object.keys(p.pack).filter((id) => packCount(p, id) > 0 && !Object.values(GOOD_THING).includes(id) && !!wareOf(id)).map((id) => ({ id, n: packCount(p, id) }));

// ------------------------------------------------------------------ selling loot, and trading it for goods (Phase 2, piece 3)
/**
 * SELLING GEAR (the owner, archive N130, answer 2: "Yes ... at ~1/3 shop value inside the purse"; fix 2: "gear can
 * be traded straight for goods"). What can be sold at a counter: a spare weapon from the pack, the robe or the boots
 * you wear, a loose part from your bag. (The weapons in your hands are not: move one TO PACK first, on the pause
 * screen. A sale is one click, and nobody should sell the blade they fight with by a slip.)
 */
export type LootRef = { kind: 'spare'; i: number } | { kind: 'worn'; slot: ArmorSlot } | { kind: 'part'; i: number };
/** The thing a reference points at, or null. */
export function lootAt(p: Player, ref: LootRef): Item | LoosePart | null {
  if (ref.kind === 'spare') return p.spares[ref.i] ?? null;
  if (ref.kind === 'worn') return ref.slot === 'robe' || ref.slot === 'boots' ? p[ref.slot] : null;
  return p.parts[ref.i] ?? null;
}
const isLoose = (x: Item | LoosePart): x is LoosePart => 'part' in x && 'baseId' in x && !('durability' in x);
/** What a counter gives for a loose part of plain material: the pinewood of one part at the lowest price wood ever has, rounded down. Never more than its makings cost anywhere. */
export const PLAIN_PART = Math.max(1, Math.floor(SMITHING.cost * ECON.base.wood * MARKET.glutMult));
/** What a counter gives for it, in gems: a third of what a shop would ask; a loose part, a third of that again (a plain one: scrap). */
export function lootWorth(x: Item | LoosePart): number {
  // (A PART FORGED OF PLAIN MATERIAL, `Part.plain`, is worth scrap whatever its tier: what the wood in it costs where
  // wood is cheapest. Forging at your own level is free, so a part priced by its tier turned pinewood bought at the
  // board into gems, at the same town's blacksmith. Fitted onto a weapon, a robe or boots it is scrap still: the
  // thing is worth its parts one by one, and never more than its tier makes it. The audit of Phase 2.)
  const tierWorth = (tier: number, armor: boolean): number => RARITIES[Math.max(0, Math.min(RARITY_MAX, tier))].gemValue * (armor ? 0.7 : 1) * TOWN.shopPriceMult * MARKET.gearShare;
  if (isLoose(x)) return x.part.plain ? PLAIN_PART : Math.max(1, Math.round(tierWorth(x.part.rarity, false) / 3));
  const whole = Math.max(1, Math.round(itemValue(x) * TOWN.shopPriceMult * MARKET.gearShare)), parts = isArmor(x) ? armorParts(x) : partsOf(x);
  if (!parts.some((q) => q.plain)) return whole;
  return Math.max(1, Math.min(whole, Math.round(parts.reduce((n, q) => n + (q.plain ? PLAIN_PART : tierWorth(q.rarity, isArmor(x)) / parts.length), 0))));
}
/** Everything this player could sell at a counter, in a fixed order: spare weapons, what is worn, loose parts. */
export function lootOf(p: Player): { ref: LootRef; worth: number }[] {
  const out: { ref: LootRef; worth: number }[] = [];
  p.spares.forEach((g, i) => out.push({ ref: { kind: 'spare', i }, worth: lootWorth(g) }));
  for (const slot of ['robe', 'boots'] as const) { const a = p[slot]; if (a) out.push({ ref: { kind: 'worn', slot }, worth: lootWorth(a) }); }
  p.parts.forEach((l, i) => out.push({ ref: { kind: 'part', i }, worth: lootWorth(l) }));
  return out;
}
function takeLoot(p: Player, ref: LootRef): void {
  if (ref.kind === 'spare') p.spares.splice(ref.i, 1);
  else if (ref.kind === 'worn') wear(p, null, ref.slot);
  else p.parts.splice(ref.i, 1);
}
/** Can this be sold here for gems: only when the purse still holds all it is worth (a market never pays a part of a price). */
export const canSellLoot = (o: Overworld, s: Settlement, worth: number): boolean => worth <= purseLeft(o, s);
/** Sell a piece of gear or a loose part at the counter the party stands at, for gems out of the purse. Returns the gems paid (0: not sold). */
export function sellLoot(w: World, p: Player, ref: LootRef): number {
  const s = counterAt(w), o = w.overworld, x = lootAt(p, ref);
  if (!s || !hasMarket(s) || !x) return 0;
  const worth = lootWorth(x);
  if (!canSellLoot(o, s, worth)) return 0;
  takeLoot(p, ref);
  openCounter(o, s).out += worth;
  p.gems += worth;
  return worth;
}
/** What a piece of loot worth so many gems brings when it is traded for a good: so many of the good's thing, off the shelf only, and the change in gems as far as the purse goes (what is beyond both is lost). */
export interface Barter { n: number; cost: number; change: number; lost: number }
export function barterDeal(o: Overworld, s: Settlement, worth: number, g: Good, room = Infinity): Barter {
  // as many as the worth pays for, at the counter's own prices, and no more than the shelf holds: a place cannot hand over more than it has to spare
  const units = GOODS_OF[GOOD_THING[g]].units, most = Math.min(room, Math.floor(shelfLeft(o, s, g) / units));
  let deal = buyDeal(o, s, g, most, worth, most);
  while (deal.n > 0 && deal.shelf < deal.n * units) deal = buyDeal(o, s, g, deal.n - 1, worth, most); // (never a unit from afar)
  const over = Math.max(0, worth - deal.gems), change = Math.min(over, purseLeft(o, s));
  return { n: deal.n, cost: deal.gems, change, lost: over - change };
}
/**
 * TRADE a piece of gear or a loose part straight for a good, OUTSIDE THE PURSE (the owner, archive N130, fix 2:
 * "great for funding a Town Hall!"): its worth in the good's thing off the shelf, at the counter's prices; the change
 * comes in gems as far as the purse goes. Returns how many things were handed over (0: no trade).
 */
export function barterLoot(w: World, p: Player, ref: LootRef, g: Good): number {
  const s = counterAt(w), o = w.overworld, x = lootAt(p, ref);
  if (!s || !hasMarket(s) || !x || !GOODS.includes(g)) return 0;
  const worth = lootWorth(x), b = barterDeal(o, s, worth, g, packRoom(p, g));
  if (b.n < 1) return 0;
  const units = b.n * GOODS_OF[GOOD_THING[g]].units, c = openCounter(o, s);
  takeLoot(p, ref);
  s.stores[g] = Math.max(0, s.stores[g] - units);
  c.net[g] -= units; c.out += b.change; // (the goods are paid for with the gear: they do not fill the purse, and only the change is drawn from it)
  (s.demand ??= {})[g] = (s.demand[g] ?? 0) + units;
  p.gems += b.change;
  addToPack(p, GOOD_THING[g], b.n, groundPurity(o, s.node, g));
  return b.n;
}

/** One line of a market's board: a good, what it costs here today and at the counter, and what the party could do. */
export interface BoardRow {
  g: Good; thing: string;
  price: number; mult: number; // the place's own price today, and as a share of the usual
  buy: number; sell: number; // the next one at the counter: to buy, to sell (gems, not rounded)
  shelf: number; open: number; // on the shelf now, and as the season opened
  far: boolean; // the shelf is empty: what you buy comes from further off
}
/** The board of the settlement's market: the four goods. */
export function boardOf(o: Overworld, s: Settlement): BoardRow[] {
  const want = wantAll(o, s), c = counterOf(o, s), sp = spreadOf(s);
  return GOODS.map((g) => {
    const mult = multOf(s.stores[g], want[g]), shelf = shelfLeft(o, s, g), units = GOODS_OF[GOOD_THING[g]].units;
    let buy = 0, sell = 0;
    for (let u = 1; u <= units; u++) {
      buy += sp.buy * (shelf >= u ? midPrice(o, s, g, c.net[g] - u, want[g]) : ECON.base[g] * capOf(s));
      sell += sp.sell * midPrice(o, s, g, c.net[g] + u, want[g]);
    }
    return { g, thing: GOOD_THING[g], price: ECON.base[g] * mult, mult, buy, sell, shelf, open: shelfOpen(o, s, g), far: shelf < 1 };
  });
}

/**
 * SERVICES FOLLOW THE BUCKETS: what a service costs where the party stands, as a share of what it cost before
 * prices. By the place's own price of the good it follows, never under half and never over twice; at your home
 * never over one and a half times (the owner, archive N130). Inside the tower, in your house and in the wilds: 1.
 */
export function serviceMult(w: World, what: Service): number {
  if (w.loc.kind !== 'overworld' || w.floor.def.kind !== 'place') return 1;
  const s = settlementAt(w.overworld, w.loc.nodeId);
  return s ? serviceAt(w.overworld, s, what) : 1;
}
/** The same for any settlement (the tests and the board read it). */
export function serviceAt(o: Overworld, s: Settlement, what: Service): number {
  const g = SERVICE_GOOD[what], m = multOf(s.stores[g], wantAll(o, s)[g]);
  return Math.max(MARKET.service.least, Math.min(s.home ? MARKET.homeCap : MARKET.service.most, m));
}
/** An inn's bed for the night, in gems, where the party stands. */
export const bedPrice = (w: World): number => Math.max(1, Math.round(MARKET.innBed * serviceMult(w, 'bed')));

/**
 * When a season turns: what the party bought in each place fades (and is forgotten under one unit), and dealings
 * older than last season's are forgotten. Called from `tickSeason`.
 */
export function marketSeason(o: Overworld): void {
  const season = seasonCount(o.day);
  for (const s of o.settlements) {
    if (s.counter && s.counter.season < season - 1) delete s.counter;
    if (!s.demand) continue;
    let any = false;
    for (const g of GOODS) {
      const n = (s.demand[g] ?? 0) * MARKET.demandFade;
      if (n >= 1) { s.demand[g] = n; any = true; } else delete s.demand[g];
    }
    if (!any) delete s.demand;
  }
}

/** The good the party has asked a place for most, measured against what the place itself uses of it in a season, if that is enough to build for (MARKET.demandBuilds); else null. */
export function askedFor(o: Overworld, s: Settlement): Good | null {
  if (!s.demand) return null;
  let best: Good | null = null, top = MARKET.demandBuilds;
  for (const g of GOODS) {
    const share = (s.demand[g] ?? 0) / Math.max(1, needOf(o, s, g));
    if (share >= top) { top = share; best = g; }
  }
  return best;
}

// ------------------------------------------------------------------ out of a save
/**
 * A LOADED WORLD'S MARKETS, MADE SOUND (the audit of Phase 2, docs/REVIEW_LOG.md): a season's dealings at a counter,
 * what the party asked for, the shortages told and the loads on the roads are optional fields a damaged save could
 * hold as anything. Whatever is not what it should be is dropped (each of them is made again by the next season),
 * so no board, ledger or turn of a season can meet a thing it cannot read, and no purse is without a bottom.
 */
export function cleanMarkets(o: Overworld): void {
  const fin = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
  const MOST = 1e6; // more units or gems than any season moves across one counter
  const units = (r: unknown): Record<Good, number> => { const out = none(); if (obj(r)) for (const g of GOODS) { const n = r[g]; if (fin(n)) out[g] = Math.max(-MOST, Math.min(MOST, n)); } return out; };
  const ids = new Set(o.settlements.map((s) => s.id));
  const good = (g: unknown): g is Good => GOODS.includes(g as Good);
  for (const s of o.settlements) {
    const c = s.counter as unknown;
    delete s.counter;
    if (obj(c) && Number.isInteger(c.season)) {
      const counter: Counter = { season: c.season as number, net: units(c.net), out: fin(c.out) ? Math.max(-MOST, Math.min(MOST, c.out)) : 0 };
      if (obj(c.last)) counter.last = units(c.last);
      if (obj(c.wares)) for (const [id, n] of Object.entries(c.wares)) if (Number.isInteger(n) && (n as number) > 0) (counter.wares ??= {})[id] = Math.min(n as number, MOST);
      s.counter = counter;
    }
    const d = s.demand as unknown;
    delete s.demand;
    if (obj(d)) for (const g of GOODS) { const n = d[g]; if (fin(n) && n > 0) (s.demand ??= {})[g] = Math.min(n, MOST); }
    const short = Array.isArray(s.short) ? [...new Set((s.short as unknown[]).filter(good))] : []; // (in the order they were told)
    if (short.length) s.short = short; else delete s.short;
  }
  const flows = Array.isArray(o.flows) ? (o.flows as unknown[]).filter((f): f is Flow => obj(f) && ids.has(f.from as number) && ids.has(f.to as number) && good(f.g) && fin(f.n) && f.n > 0 && f.n <= MOST && (f.via === undefined || (Number.isInteger(f.via) && (f.via as number) >= 0 && (f.via as number) < o.nodes.length)) && (f.far === undefined || f.far === 1)) : null;
  if (flows) o.flows = flows; else delete o.flows;
  const notes = Array.isArray(o.notes) ? (o.notes as unknown[]).filter((n): n is MarketNote => obj(n) && fin(n.day) && fin(n.s) && good(n.g) && typeof n.on === 'boolean').slice(-ECON.notesKept) : [];
  if (notes.length) o.notes = notes; else delete o.notes;
}
