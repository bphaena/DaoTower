// A PRICE ON YOUR HEAD (Phase 3 of the overworld, piece 2; the plan is docs/OVERWORLD_PHASE3.md, sections 5 and 6).
// Rob a kingdom's caravan, or cut down its people, and let one of them get away: that kingdom puts a price on the
// party's head. Nobody who lived to tell, no price (the seed of Phase 5's witnesses and rumours).
//
// THE LAYER (the owner's standing rule A5): events and traces. It reads the graph and the settlements below it.
//
// WHAT IT DOES, AND NEVER DOES. That kingdom's patrols stop you on its roads (pay, or fight: src/sim/travel.ts), and
// its carriage posts and its Town Halls' ledgers are shut to you until it is paid. IT NEVER SHUTS A SHOP, A BOARD, A
// HEALER, AN INN OR YOUR HOME: the soft floor of Phase 2 holds (a test walks it). It is paid at any Town Hall of that
// kingdom, and forgotten after WANTED.years.
//
// WHOSE LAW: a kingdom's, for every place of it; a free settlement keeps its own, and it ends at its walls.
//
// The numbers: WANTED in src/data/roads.ts. Kept with the world (`Overworld.wanted`), plain JSON, cleaned on load.

import { YEAR_DAYS } from '../data/overworld';
import { WANTED } from '../data/roads';
import { isKingdom, settlementAt, settlementOf, type Overworld, type Ref, type Settlement, type Wanted } from './overworld';
import type { Player, World } from './types';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const same = (a: Ref, b: Ref): boolean => a.kind === b.kind && a.id === b.id;

/** Whose law a settlement keeps: its kingdom's; a free settlement keeps its own. */
export const lawOf = (o: Overworld, s: Settlement): Ref => (isKingdom(o, s.faction) ? { kind: 'faction', id: s.faction } : { kind: 'settlement', id: s.id });
/** Does whoever set a price still stand? A kingdom with a capital, a settlement that is on the map. */
const stands = (o: Overworld, by: Ref): boolean => (by.kind === 'faction' ? isKingdom(o, by.id) && o.factions[by.id].capital !== null : by.kind === 'settlement' && !!settlementOf(o, by.id));
/** The name of whoever set a price: "the Dragon Kingdom", "Amber Ford". */
export const lawName = (o: Overworld, by: Ref): string => (by.kind === 'faction' ? o.factions[by.id]?.name ?? 'a kingdom' : settlementOf(o, by.id)?.name ?? 'a place that is gone'); // (a kingdom's name has its "the")

/** The prices that stand today: one that is old is forgotten, and one set by a kingdom that fell or a place that is gone went with it. */
export function pricesOn(o: Overworld): Wanted[] {
  if (!o.wanted) return [];
  o.wanted = o.wanted.filter((x) => x.gems > 0 && o.day - x.day <= WANTED.years * YEAR_DAYS && stands(o, x.by));
  if (!o.wanted.length) { delete o.wanted; return []; }
  return o.wanted;
}
/** The price a law has on the party's head (0: none). */
export const priceBy = (o: Overworld, by: Ref): number => pricesOn(o).find((x) => same(x.by, by))?.gems ?? 0;
/** The price on the party's head in a settlement, by the law it keeps (0: none, and in no settlement). */
export const priceAt = (o: Overworld, s: Settlement | undefined | null): number => (s ? priceBy(o, lawOf(o, s)) : 0);
/** Is the party wanted in the place it stands in? (What that shuts: its carriage post and its Town Hall's ledger.) */
export const wantedHere = (w: World): number => (w.loc.kind === 'overworld' ? priceAt(w.overworld, settlementAt(w.overworld, w.loc.nodeId)) : 0);

/** A law puts so many gems on the party's head, on top of what it had: the whole price is returned. */
export function setPrice(o: Overworld, by: Ref, gems: number): number {
  const add = Math.max(0, Math.round(gems));
  if (!add || !stands(o, by)) return priceBy(o, by);
  const list = pricesOn(o), had = list.find((x) => same(x.by, by));
  if (had) { had.gems += add; had.day = o.day; return had.gems; }
  (o.wanted ??= []).push({ by: { kind: by.kind, id: by.id }, gems: add, day: o.day });
  return add;
}
/** A law's price is paid, or forgiven. */
export function clearPrice(o: Overworld, by: Ref): void {
  if (!o.wanted) return;
  o.wanted = o.wanted.filter((x) => !same(x.by, by));
  if (!o.wanted.length) delete o.wanted;
}
/** The price that shuts the ledger of the Town Hall the party stands at (0: it is open). A settlement of your own never shuts its hall to you. */
export function ledgerShut(w: World): number {
  const s = w.loc.kind === 'overworld' ? settlementAt(w.overworld, w.loc.nodeId) : undefined;
  return s && !s.steward ? priceAt(w.overworld, s) : 0;
}
/** `p` pays the price on the party's head at the Town Hall of the settlement the party stands in, to the law that place keeps. */
export function payPrice(w: World, p: Player): boolean {
  const o = w.overworld, s = w.loc.kind === 'overworld' ? settlementAt(o, w.loc.nodeId) : undefined, price = priceAt(o, s);
  if (!s || !price || p.gems < price) return false;
  p.gems -= price;
  clearPrice(o, lawOf(o, s));
  w.events.push({ type: 'notice', text: `Paid: ${lawName(o, lawOf(o, s))} has no more quarrel with you.`, color: 0x8affc8 });
  return true;
}

/** What is said of a price where it matters: as you arrive in a place that keeps that law (`short`), and on the map's card of it. Null: none. */
export function wantedLine(o: Overworld, s: Settlement | undefined | null, short = false): string | null {
  const price = priceAt(o, s);
  if (!s || !price) return null;
  const by = lawOf(o, s);
  const said = `${cap(lawName(o, by))} has a price of ${price.toLocaleString('en-US')} gems on your head`;
  return short ? `${said}.` : `${said}: it is paid at ${by.kind === 'faction' ? 'any of its Town Halls' : 'its Town Hall'}.`;
}

/** A loaded world's prices: only whole ones, set by somebody who stands. */
export function cleanWanted(o: Overworld): void {
  const raw = o.wanted as unknown;
  if (!Array.isArray(raw)) { delete o.wanted; return; }
  const ok: Wanted[] = [];
  for (const x of raw as Wanted[]) {
    if (!x || typeof x !== 'object' || !x.by || (x.by.kind !== 'faction' && x.by.kind !== 'settlement') || !Number.isInteger(x.by.id)) continue;
    if (!Number.isFinite(x.gems) || x.gems <= 0 || !Number.isFinite(x.day) || !stands(o, x.by) || ok.some((y) => same(y.by, x.by))) continue;
    ok.push({ by: { kind: x.by.kind, id: x.by.id }, gems: Math.round(x.gems), day: x.day });
  }
  if (ok.length) o.wanted = ok; else delete o.wanted;
}
