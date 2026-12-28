// BUILDINGS YOU OWN, AND REBUILDING (Phase 2 of the overworld, piece 5; docs/OVERWORLD_PHASE2.md). The numbers are
// DEEDS in src/data/buildings.ts.
//
// A DEED IS THE WORLD'S (standing rule A2; the owner, archive N130, answer 4: "owned buildings ... belong to my
// house/lineage and carry over across lives"): who owns the building in a settlement's slot is kept with the
// settlement (`Settlement.deeds`, by slot), so it outlives a life and the next life born into that world owns it.
// Nothing of it is on a `Floor`: the field behind a farm you own and the workbench beside your workshop are drawn
// from the deed each time the place is walked into (src/sim/nodes.ts).
//
// WHAT OWNING GIVES. Each season a fifth of what the building adds to what the place makes is set aside for you, in
// the building's own good, less a tenth kept back for upkeep (the owner, N130, fix 1). It comes out of what the place
// made: nothing is minted. It waits in the building, two seasons of it at most, until you collect it at the Town
// Hall's ledger. A market stall makes no good: its share is of what came in by road.
//
// WHAT IT COSTS: six seasons of what it would bring you there at the day's prices, so it pays for itself in about a
// year and a half wherever it stands, and a building that brings little costs little (the owner, N130, fix 1).
//
// The settlements' own rules never ask who owns what: a season makes, trades and builds as it always did. They call
// in here at three points only: `ownerShare` where a good is made, `fallTo` where a tier is lost, `raisedAgain` where
// the place builds.

import { DEEDS } from '../data/buildings';
import { ECON, GOODS_OF, GOOD_THING, MARKET } from '../data/economy';
import { FARM } from '../data/farming';
import { BUILDINGS, GOODS, RULES, TIERS, TIER_MAX, type BuildingId, type Good } from '../data/overworld';
import { priceOf } from './economy';
import { addToPack, packCount, takeFromPack } from './inventory';
import { roomFor, sellAway } from './market';
import { settlementAt, type Deed, type Overworld, type Settlement } from './overworld';
import { groundPurity, purityOf } from './purity';
import { MAKER, note } from './settlements';
import type { Player, World } from './types';

const count = (s: Settlement, b: BuildingId): number => s.buildings.reduce((n, x) => n + (x === b ? 1 : 0), 0);
const PARTY = { kind: 'party' as const, id: 0 };
/** What an owner gets of a share: the share, less the upkeep. */
const NET = DEEDS.share * (1 - DEEDS.upkeep);

// ------------------------------------------------------------------ who owns what
export type { Deed };
export const deedOf = (s: Settlement | null | undefined, slot: number): Deed | undefined => s?.deeds?.[slot];
/** The first slot of this settlement in which the party owns a building of this kind, or -1. */
export function ownedSlot(s: Settlement | null | undefined, b: BuildingId): number {
  if (!s?.deeds) return -1;
  for (let i = 0; i < s.buildings.length; i++) if (s.buildings[i] === b && s.deeds[i]) return i;
  return -1;
}
/** Does the party own a market stall here (so it sells at the full price)? */
export const ownsStall = (s: Settlement | null | undefined): boolean => ownedSlot(s, 'market') >= 0;
/** Every building the party owns in this world: where, in which slot, what. */
export function holdings(o: Overworld): { s: Settlement; slot: number; b: BuildingId; deed: Deed }[] {
  const out: { s: Settlement; slot: number; b: BuildingId; deed: Deed }[] = [];
  for (const s of o.settlements) for (const [k, deed] of Object.entries(s.deeds ?? {})) if (s.buildings[+k]) out.push({ s, slot: +k, b: s.buildings[+k], deed });
  return out;
}
/** The settlement whose Town Hall the party stands in the place of. */
export const hallAt = (w: World): Settlement | null => (w.loc.kind === 'overworld' ? settlementAt(w.overworld, w.loc.nodeId) ?? null : w.loc.kind === 'room' && w.loc.room === 'hall' ? settlementAt(w.overworld, w.loc.node) ?? null : null); // (or at the desk inside it: src/sim/rooms.ts)

// ------------------------------------------------------------------ what a building brings, and what it costs
const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
/** The units one building of this kind adds to what a place makes of its good in a season, on a year's average. */
export function addsOf(o: Overworld, s: Settlement, b: BuildingId): number {
  const g = BUILDINGS[b].good;
  return g ? s.people * o.nodes[s.node].rich[g] * RULES.make[g] * RULES.perBuilding * (g === 'food' ? mean(RULES.seasonFood) : 1) : 0;
}
/** What owning one would bring its owner here in a season, by good, in units: a maker by what it adds; a market stall by what came in by road last season. */
export function bringsOf(o: Overworld, s: Settlement, b: BuildingId): Partial<Record<Good, number>> {
  const out: Partial<Record<Good, number>> = {};
  if (b === 'market') { for (const f of o.flows ?? []) if (f.to === s.id) out[f.g] = (out[f.g] ?? 0) + f.n * DEEDS.stall.trade * NET; return out; }
  const g = BUILDINGS[b].good;
  if (g) out[g] = addsOf(o, s, b) * NET;
  return out;
}
/** What so many units of goods are worth here today, in gems. */
export const worthHere = (o: Overworld, s: Settlement, goods: Partial<Record<Good, number>>): number => GOODS.reduce((n, g) => n + (goods[g] ?? 0) * priceOf(o, s, g), 0);
/** A deed's price here today: so many seasons of what the building would bring (DEEDS.priceSeasons). */
export function deedPrice(o: Overworld, s: Settlement, b: BuildingId): number {
  const price = Math.ceil(DEEDS.priceSeasons * worthHere(o, s, bringsOf(o, s, b)) - 1e-9);
  return b === 'market' ? Math.max(DEEDS.stall.least, price) : price;
}
/** How a building in a slot stands for a buyer: yours; for sale; the place's own; too poor here to be worth a deed; or no Town Hall to sell it. */
export type SaleState = 'yours' | 'sale' | 'own' | 'poor' | 'closed';
export function saleOf(o: Overworld, s: Settlement, slot: number): SaleState {
  const b = s.buildings[slot];
  if (s.deeds?.[slot]) return 'yours';
  if (!b || !DEEDS.forSale.includes(b)) return 'own';
  if (!s.hall) return 'closed';
  return deedPrice(o, s, b) < DEEDS.priceLeast ? 'poor' : 'sale';
}

/** Buy the deed of the building in this slot of the settlement the party stands in. '' when it is bought, else why not. */
export function buyDeed(w: World, p: Player, slot: number): string {
  const o = w.overworld, s = hallAt(w);
  if (!s) return 'no Town Hall here';
  const state = saleOf(o, s, slot);
  if (state !== 'sale') return state === 'yours' ? 'it is yours already' : state === 'closed' ? 'its Town Hall has fallen' : state === 'poor' ? 'it brings too little here' : 'it is not for sale';
  const price = deedPrice(o, s, s.buildings[slot]);
  if (p.gems < price) return 'not enough gems';
  p.gems -= price;
  (s.deeds ??= {})[slot] = { since: Math.floor(o.day) };
  return '';
}

// ------------------------------------------------------------------ the season
/** Lay so much of a good aside in a deed: never past two seasons of it (DEEDS.keep). Answers how much was laid aside. */
function lay(d: Deed, g: Good, part: number): number {
  if (!(part > 0)) return 0;
  const had = d.wait?.[g] ?? 0, now = Math.min(had + part, Math.max(had, DEEDS.keep * part));
  if (now > had) (d.wait ??= {})[g] = now;
  return now - had;
}
/**
 * A settlement has just made so much of a good (src/sim/settlements.ts, `make`): the owner's share of what each owned
 * building added is laid aside. Answers how much of what was made that is: the place stores the rest. A hungry place
 * keeps all its food.
 */
export function ownerShare(s: Settlement, g: Good, made: number): number {
  if (!s.deeds || !(made > 0) || (g === 'food' && s.hungry > 0)) return 0;
  const kind = MAKER[g], n = count(s, kind);
  if (!n) return 0;
  const each = ((made * RULES.perBuilding) / (1 + RULES.perBuilding * n)) * NET;
  let taken = 0;
  for (const [slot, d] of Object.entries(s.deeds)) if (s.buildings[+slot] === kind) taken += lay(d, g, each);
  return Math.min(made, taken);
}
/** What the party's household adds to a stall (filled by src/sim/hire.ts, a layer above: a stallkeeper). `more`: so much more of the trade that comes in by road. */
export const STALL: { more?: (o: Overworld, s: Settlement) => number } = {};
/** After the season's trade: a market stall's share of what came in by road, out of the place's stores. */
export function stallShares(o: Overworld): void {
  for (const s of o.settlements) {
    const slot = ownedSlot(s, 'market');
    if (slot < 0) continue;
    const came: Partial<Record<Good, number>> = {};
    for (const f of o.flows ?? []) if (f.to === s.id) came[f.g] = (came[f.g] ?? 0) + f.n;
    for (const g of GOODS) {
      if (g === 'food' && s.hungry > 0) continue;
      const got = lay(s.deeds![slot], g, Math.min((came[g] ?? 0) * DEEDS.stall.trade * (1 + (STALL.more?.(o, s) ?? 0)) * NET, s.stores[g]));
      s.stores[g] -= got;
    }
  }
}
/**
 * As a season opens: what was left at a stall of your own is sold across the place's counter, at the full price,
 * as far as its purse for the new season goes (so a stall never pays more than the place could have paid you in
 * person). The gems wait in the stall.
 */
export function stallSeason(o: Overworld): void {
  for (const s of o.settlements) {
    const slot = ownedSlot(s, 'market'), d = slot >= 0 ? s.deeds![slot] : undefined;
    if (!d?.stock) continue;
    for (const id of Object.keys(d.stock).sort()) {
      const deal = sellAway(o, s, id, d.stock[id]);
      if (deal.n < 1) continue;
      d.gems = (d.gems ?? 0) + deal.gems;
      d.stock[id] -= deal.n;
      if (d.stock[id] < 1) { delete d.stock[id]; if (d.pure) delete d.pure[id]; }
    }
    if (!Object.keys(d.stock).length) { delete d.stock; delete d.pure; }
  }
}

// ------------------------------------------------------------------ collecting
/** What waits for you in a deed, in whole things: by good, and the gems a stall has taken. */
export function waiting(d: Deed | undefined): { goods: Partial<Record<Good, number>>; gems: number; any: boolean } {
  const goods: Partial<Record<Good, number>> = {};
  for (const g of GOODS) { const n = Math.floor((d?.wait?.[g] ?? 0) + 1e-9); if (n >= 1) goods[g] = n; }
  const gems = Math.floor(d?.gems ?? 0);
  return { goods, gems, any: gems > 0 || Object.keys(goods).length > 0 };
}
/**
 * Take what waits in one building you own here (or in all of them: no slot) into this player's pack: the goods as
 * the things a counter hands over, as pure as this ground gives them, and a stall's gems. What the pack has no room
 * for stays. Answers how many things and gems were taken.
 */
export function collect(w: World, p: Player, slot?: number): number {
  const o = w.overworld, s = hallAt(w);
  if (!s?.deeds) return 0;
  let got = 0;
  for (const [k, d] of Object.entries(s.deeds)) {
    if (slot !== undefined && +k !== slot) continue;
    for (const g of GOODS) {
      const n = Math.min(Math.floor((d.wait?.[g] ?? 0) + 1e-9), roomFor(p, GOOD_THING[g]));
      if (n < 1) continue;
      addToPack(p, GOOD_THING[g], n, groundPurity(o, s.node, g));
      d.wait![g] = Math.max(0, d.wait![g]! - n);
      got += n;
    }
    if (d.wait && GOODS.every((g) => !((d.wait![g] ?? 0) > 1e-9))) delete d.wait;
    const gems = Math.floor(d.gems ?? 0);
    if (gems > 0) { p.gems += gems; got += gems; delete d.gems; }
  }
  return got;
}

// ------------------------------------------------------------------ a stall's shelf of your own
/** Can this thing be left at a stall: a plain good a counter trades by the unit (never a material of the Tower, which is sold in person for its purity). */
export const canLeave = (id: string): boolean => !!GOODS_OF[id];
/** What lies at your stall here. */
export const stallStock = (s: Settlement | null | undefined): Record<string, number> => { const slot = ownedSlot(s, 'market'); return (slot >= 0 && s!.deeds![slot].stock) || {}; };
/** Leave all of one thing from this player's pack at your stall here, or take all of it back. */
export function stallMove(w: World, p: Player, id: string, out: boolean): boolean {
  const s = hallAt(w), slot = ownedSlot(s, 'market');
  if (!s || slot < 0 || !canLeave(id)) return false;
  const d = s.deeds![slot], stock = (d.stock ??= {});
  const n = out ? Math.min(stock[id] ?? 0, roomFor(p, id)) : Math.min(packCount(p, id), MARKET.stack - (stock[id] ?? 0));
  if (n >= 1) {
    // (a thing comes back as pure as it was left: else a poor stack left here and taken back onto one pure stone would come out pure. The audit of Phase 2.)
    const pure = (d.pure ??= {});
    if (out) { const was = pure[id]; stock[id] -= n; if (stock[id] < 1) { delete stock[id]; delete pure[id]; } addToPack(p, id, n, was ?? purityOf(p, id)); }
    else { const mine = purityOf(p, id), had = stock[id] ?? 0; takeFromPack(p, id, n); pure[id] = Math.round((((pure[id] ?? mine) * had + mine * n) / (had + n)) * 1000) / 1000; stock[id] = had + n; }
  }
  if (!Object.keys(stock).length) delete d.stock;
  for (const k of Object.keys(d.pure ?? {})) if (!stock[k]) delete d.pure![k];
  if (d.pure && !Object.keys(d.pure).length) delete d.pure;
  return n >= 1;
}

// ------------------------------------------------------------------ what the settlements' own rules call
/**
 * A place has lost a tier: what stood past its new number of slots is left as ruins (a wall is no building in a
 * lot), and a deed on it is gone with it.
 */
export function fallTo(s: Settlement, slots: number): void {
  const past = s.buildings.slice(slots).filter((b) => b !== 'wall');
  if (past.length) s.ruined = [...(s.ruined ?? []), ...past].slice(-DEEDS.ruinsKept);
  s.buildings.length = Math.min(s.buildings.length, slots);
  if (!s.deeds) return;
  for (const k of Object.keys(s.deeds)) if (+k >= s.buildings.length) delete s.deeds[+k];
  if (!Object.keys(s.deeds).length) delete s.deeds;
}
/** The place has built this again: it is no ruin any more. */
export function raisedAgain(s: Settlement, b: BuildingId): void {
  const i = s.ruined?.indexOf(b) ?? -1;
  if (i < 0) return;
  s.ruined!.splice(i, 1);
  if (!s.ruined!.length) delete s.ruined;
}
/** The last building of this kind here that nobody has a deed to (the place pulls down only what is its own), or -1. */
export function lastOwn(s: Settlement, b: BuildingId): number {
  for (let i = s.buildings.length - 1; i >= 0; i--) if (s.buildings[i] === b && !s.deeds?.[i]) return i;
  return -1;
}

// ------------------------------------------------------------------ giving, raising, building
/** How many units of a good this player carries, in plain things a counter trades (three to an ingot, four to a jar of resin). */
export const unitsCarried = (p: Player, g: Good): number => Object.keys(GOODS_OF).reduce((n, id) => n + (GOODS_OF[id].g === g ? packCount(p, id) * GOODS_OF[id].units : 0), 0);
/** Take so many units of a good out of a pack: the good's own thing first, then bigger things, whole (so the last may give a little over). False, and nothing taken, when there is not enough. */
export function payUnits(p: Player, g: Good, need: number): boolean {
  if (need <= 0) return true;
  if (unitsCarried(p, g) < need) return false;
  const ids = Object.keys(GOODS_OF).filter((id) => GOODS_OF[id].g === g).sort((a, b) => (a === GOOD_THING[g] ? -1 : b === GOOD_THING[g] ? 1 : GOODS_OF[a].units - GOODS_OF[b].units || a.localeCompare(b)));
  for (const id of ids) {
    const n = Math.min(packCount(p, id), Math.ceil(need / GOODS_OF[id].units));
    if (n < 1) continue;
    takeFromPack(p, id, n); need -= n * GOODS_OF[id].units;
    if (need <= 0) break;
  }
  return true;
}
/** Give everything of a good this player carries to the place's stores (a gift: no gems, no counter). Answers the units given. */
export function giveGoods(w: World, p: Player, g: Good): number {
  const s = hallAt(w), n = unitsCarried(p, g);
  if (!s || n < 1 || !canGive(s, g)) return 0;
  payUnits(p, g, n);
  s.stores[g] += n;
  return n;
}
/** May goods be given here: wood and ore toward a fallen Town Hall. (A settlement of your own takes all four: piece 6.) */
export const canGive = (s: Settlement, g: Good): boolean => (!s.hall && (g === 'wood' || g === 'ore')) || !!s.steward;

/** What raising a fallen Town Hall takes, of the place's stores. */
export const hallCost = (s: Settlement): { wood: number; ore: number } => ({ wood: RULES.repair.wood * s.tier, ore: RULES.repair.ore * s.tier });
/**
 * Raise the fallen Town Hall of the place the party stands in, at once, out of the place's stores (give it what it
 * lacks first). By the world's own rule it would wait a year and for its liege. '' when it is raised, else why not.
 */
export function raiseHall(w: World): string {
  const o = w.overworld, s = hallAt(w);
  if (!s) return 'no Town Hall here';
  if (s.hall) return 'its Town Hall stands';
  const cost = hallCost(s);
  if (s.stores.wood < cost.wood || s.stores.ore < cost.ore) return 'the place has not the wood and the ore yet';
  s.stores.wood -= cost.wood; s.stores.ore -= cost.ore;
  s.hall = true;
  note(o, 'rebuilt', { kind: 'settlement', id: s.id }, PARTY, s.node, undefined, { k: 'hero' });
  return '';
}

/** How many of a kind a settlement may hold (the world's own bound: RULES.mostAlike; one market). */
const mostOf = (s: Settlement, b: BuildingId): number => (b === 'market' ? 1 : s.tier >= TIER_MAX ? RULES.mostAlikeCity : RULES.mostAlike);
/** The free building slots of a settlement. */
export const freeSlots = (s: Settlement): number => Math.max(0, TIERS[s.tier].slots - s.buildings.length);
export interface BuildCost { wood: number; ore: number; gems: number; ruin: boolean }
/**
 * What building one here yourself takes: its wood and ore out of your pack (half of them where its ruin still
 * stands), and in gems the rest of its deed's price, so that a building you raise pays for itself no sooner than one
 * you buy (Fable's pick: else a mine on rich ground would be yours for 25 logs).
 */
export function buildCost(o: Overworld, s: Settlement, b: BuildingId): BuildCost {
  const ruin = !!s.ruined?.includes(b), k = ruin ? DEEDS.ruin : 1;
  const wood = Math.ceil(BUILDINGS[b].wood * k), ore = Math.ceil(BUILDINGS[b].ore * k);
  return { wood, ore, ruin, gems: Math.max(0, deedPrice(o, s, b) - Math.round(wood * ECON.base.wood + ore * ECON.base.ore)) };
}
/** Why this player cannot build one here now, in a few words; '' when they can. */
export function buildBlock(o: Overworld, s: Settlement, p: Player, b: BuildingId): string {
  if (!DEEDS.forSale.includes(b)) return 'not a building you can own';
  if (!s.hall) return 'its Town Hall has fallen';
  if (freeSlots(s) < 1) return 'no free slot';
  if (count(s, b) >= mostOf(s, b)) return b === 'market' ? 'it has a market' : `it has ${count(s, b)} already`;
  const g = BUILDINGS[b].good;
  if (g && !(o.nodes[s.node].rich[g] > 0)) return 'the ground gives none';
  const c = buildCost(o, s, b);
  if (unitsCarried(p, 'wood') < c.wood) return 'not enough wood';
  if (unitsCarried(p, 'ore') < c.ore) return 'not enough ore';
  if (p.gems < c.gems) return 'not enough gems';
  return '';
}
/** Build one in a free slot of the place the party stands in: it is yours. '' when it is built, else why not. */
export function buildOwn(w: World, p: Player, b: BuildingId): string {
  const o = w.overworld, s = hallAt(w);
  if (!s) return 'no Town Hall here';
  const why = buildBlock(o, s, p, b);
  if (why) return why;
  const c = buildCost(o, s, b);
  payUnits(p, 'wood', c.wood); payUnits(p, 'ore', c.ore);
  p.gems -= c.gems;
  s.buildings.push(b);
  (s.deeds ??= {})[s.buildings.length - 1] = { since: Math.floor(o.day), built: true };
  raisedAgain(s, b);
  note(o, 'built', { kind: 'settlement', id: s.id }, PARTY, s.node, undefined, { k: 'hero', name: BUILDINGS[b].name });
  return '';
}

// ------------------------------------------------------------------ the field behind a farm
/** The numbers of the plots of a farm's field: after the yard's own (so a home with a farm has both). */
export const fieldPlots = (): number[] => Array.from({ length: FARM.farm }, (_, k) => FARM.yard + k);

// ------------------------------------------------------------------ loading a save
/** Only deeds on buildings that stand and can be owned, with sensible numbers; only ruins of real buildings. */
export function cleanDeeds(s: Settlement): void {
  const raw = s.deeds as unknown;
  delete s.deeds;
  if (raw && typeof raw === 'object') {
    const out: Record<number, Deed> = {};
    for (const [k, d] of Object.entries(raw as Record<string, Deed>)) {
      const slot = +k, b = s.buildings[slot];
      if (!Number.isInteger(slot) || !b || !DEEDS.forSale.includes(b) || !d || typeof d !== 'object') continue;
      const deed: Deed = { since: Number.isFinite(d.since) ? d.since : 0 };
      if (d.built) deed.built = true;
      for (const g of GOODS) { const n = d.wait?.[g]; if (typeof n === 'number' && Number.isFinite(n) && n > 0) (deed.wait ??= {})[g] = Math.min(n, 1e6); }
      if (typeof d.gems === 'number' && Number.isFinite(d.gems) && d.gems > 0) deed.gems = Math.min(Math.floor(d.gems), 1e9);
      if (b === 'market' && d.stock && typeof d.stock === 'object') for (const [id, n] of Object.entries(d.stock)) if (canLeave(id) && Number.isInteger(n) && n > 0) (deed.stock ??= {})[id] = Math.min(n, MARKET.stack);
      if (deed.stock && d.pure && typeof d.pure === 'object') for (const id of Object.keys(deed.stock)) { const x = (d.pure as Record<string, unknown>)[id]; if (typeof x === 'number' && Number.isFinite(x)) (deed.pure ??= {})[id] = Math.max(0, Math.min(1, x)); }
      out[slot] = deed;
    }
    if (Object.keys(out).length) s.deeds = out;
  }
  const ruined = Array.isArray(s.ruined) ? s.ruined.filter((b) => b in BUILDINGS).slice(-DEEDS.ruinsKept) : [];
  if (ruined.length) s.ruined = ruined; else delete s.ruined;
}
