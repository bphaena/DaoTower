// THE WORLD'S ECONOMY: prices, wants, and trade along the roads (Phase 2 of the overworld, piece 1, "a world with
// prices"; the plan is docs/OVERWORLD_PHASE2.md, approved by the owner on 2026-12-24, archive N130). With
// src/sim/settlements.ts this is the second layer (the owner's standing rule A5): it reads the graph and the clock
// below it, and knows nothing of events, people or screens. Every number is in src/data/economy.ts.
//
// THE FOUR BUCKETS (the owner's decision, archive N129): a settlement keeps Food, Ore, Wood and Luxuries, and nothing
// finer. Until Phase 2 they had no price: goods were made and eaten, a hungry place bartered at a fixed 3 for 1, and
// going without cost nothing.
//
// WHAT IS HERE:
//   useOf       what a place uses up of a good in a season: its people by the tier of the place (the sinks), a
//               capital's court, a kingdom's arms in a war
//   wantsOf     what a place wants to hold: so many seasons of that use, and what it is saving for (its next
//               building, its Town Hall's next tier, a fallen Town Hall)
//   priceOf     THE PRICE: the base price times (wanted / held) to a power, between a floor and a ceiling. A pure
//               function of what the place holds and wants on the day it is asked: NOTHING IS SAVED FOR IT
//   priceParts  the named terms behind a price (as tension has its parts): what it wants and for what, what it made,
//               used, bought, sold and lost last season, and what stands in the way. A reason is only ever a term a
//               rule weighed: none is made up afterwards (the owner, archive N117 and N118)
//   loadCart, swapCart   A SEASON'S TRADE, CARRIED (Phase 3): every two settlements a road or two apart trade by a
//               caravan (src/sim/parties.ts). It is loaded at home with what is cheap there and, BY WHAT ITS TOWN HAS
//               HEARD, dear at the other end; there it swaps value for value at the true prices of the day, and it
//               carries home what it bought and what was not worth selling. TRADE MOVES GOODS AND NEVER MAKES ANY
//   imports     a place still short of food after that buys from further off, at twice the price (the market makers
//               of the owner's brief): never a closed door, and still real food from a real place
//   marketNotes a shortage that begins or ends is written down (for the inspector's ticker, and later the headlines)
//
// WARS, BLIGHTS, RAIDS AND BANDITS have no number of their own here. A war shuts the roads between enemies, a raid
// carries stores off, a blight cuts the harvest, a camp's band robs the caravans on the road it watches: all of that
// already happens, and the prices follow.
//
// SETTLEMENTS HOLD NO GEMS (said to the owner in the plan, hole 5): the world trades goods for goods. The player's
// gems come in with the counter, in piece 2.
//
// WHAT MOVED ALONG EACH ROAD LAST SEASON is kept (`Overworld.flows`): the inspector shows it. Since Phase 3 the goods
// ride in caravans that take the road's days and can be stopped on the way (rule A4: the same thing on and off the
// screen): what has moved in the season now running is `Overworld.moving`, and a settlement's dealings on the road
// are kept beside its books (`Settlement.road`) until the season turns.

import { ECON } from '../data/economy';
import { BUILDINGS, GOODS, RULES, TIERS, TIER_MAX, type BuildingId, type Good } from '../data/overworld';
import { dateOf, seasonCount } from './clock';
import { enemies, headsOf, roadsFrom, roadsOf, settlementAt, warring, type Book, type Flow, type Overworld, type Settlement } from './overworld';
import { blighted, droughtYear, foodNeed, isCapital, madeOf, nextBuilding, tierCeiling } from './settlements';
import { orderOf } from './founding';

const OTHERS = ['ore', 'wood', 'lux'] as const;
const count = (s: Settlement, b: BuildingId): number => s.buildings.reduce((n, x) => n + (x === b ? 1 : 0), 0);

// ------------------------------------------------------------------ the books
// What each good did in a settlement in the season now running (and, once it has turned, in the last one): the
// numbers the reasons for a price are read from. Kept with the settlement, whole numbers, six a good.
export const MADE = 0, USED = 1, BOUGHT = 2, SOLD = 3, DUES = 4, TAKEN = 5; // DUES: tribute, got from vassals (+) or sent to a liege (-); TAKEN: carried off by raiders or bandits
/** A settlement's line in the books for a good. */
const ROW: Record<Good, number> = { food: 0, ore: 6, wood: 12, lux: 18 };
/** Write into a settlement's books: so much more of a good in one of the six columns. */
export function book(s: Settlement, g: Good, col: number, n: number): void {
  (s.books ?? (s.books = new Array<number>(24).fill(0)))[ROW[g] + col] += n;
}
/** A settlement's line in the books for a good (null before its first season). */
export function bookOf(s: Settlement, g: Good): Book | null {
  return s.books && s.books.length === 24 ? (s.books.slice(ROW[g], ROW[g] + 6) as Book) : null;
}
/**
 * A new season: every book is opened at nothing, and what each place bought, sold and lost on the roads in the
 * season that has ended is written into it (so the books of a season hold the trade of the caravans that came home
 * before it, whole). What moved in that season becomes "last season's loads".
 */
export function openBooks(o: Overworld): void {
  for (const s of o.settlements) {
    if (s.books && s.books.length === 24) s.books.fill(0); else s.books = new Array<number>(24).fill(0);
    if (s.road && s.road.length === 12) GOODS.forEach((g, k) => { book(s, g, BOUGHT, s.road![k * 3]); book(s, g, SOLD, s.road![k * 3 + 1]); book(s, g, TAKEN, s.road![k * 3 + 2]); });
    delete s.road;
  }
  o.flows = o.moving ?? [];
  delete o.moving;
}
/** A settlement's dealings on the road in the season now running: so much more of a good bought (0), sold (1) or lost to bandits (2). */
export function dealt(s: Settlement, k: number, col: 0 | 1 | 2, n: number): void {
  (s.road ?? (s.road = new Array<number>(12).fill(0)))[k * 3 + col] += n;
}

// ------------------------------------------------------------------ what a place uses and wants
/** What a place uses up of a good in a season. Food: what its people eat. The rest: its people by the tier they live in, a capital's court, a kingdom's arms in a war. */
export function useOf(o: Overworld, s: Settlement, g: Good): number {
  if (g === 'food') return foodNeed(s);
  return s.people * (ECON.use[s.tier]?.[g] ?? 0) + crownOf(o, s, g);
}
/**
 * What a capital uses of a good in a season beside what its people use: its court (the grander the kingdom, the
 * grander the court) and, while its kingdom is at war, arms and bread for its host. Nothing for any other place.
 * (Its food is the court's table and the host's rations: taken after everybody has eaten.)
 */
export function crownOf(o: Overworld, s: Settlement, g: Good): number {
  if (!isCapital(o, s)) return 0;
  const perHead = ECON.courtHead[g] + (warring(o, s.faction) ? ECON.levy[g] : 0);
  return ECON.court[g] + (perHead > 0 ? headsOf(o, s.faction) * perHead : 0);
}

/** What a want is for: its people's use, its court, its arms, the building it means to raise, its Town Hall's next tier, a fallen Town Hall, the wood its settlers take when it founds an outpost. */
export type WantKind = 'use' | 'court' | 'arms' | 'build' | 'rise' | 'mend' | 'settlers';
export interface Wants { all: Record<Good, number>; parts: Record<Good, [WantKind, number][]>; build?: BuildingId }
/**
 * What a place wants to hold of each good, and what for: so many seasons of its own use (ECON.cover), and what it
 * is saving for. Worked out from the place as it stands today: nothing is kept.
 */
export function wantsOf(o: Overworld, s: Settlement): Wants {
  const parts: Wants['parts'] = { food: [], ore: [], wood: [], lux: [] };
  const add = (g: Good, k: WantKind, n: number): void => { if (n > 0) parts[g].push([k, n]); };
  const crown = isCapital(o, s), C = ECON.cover;
  const heads = crown ? headsOf(o, s.faction) : 0, war = crown && warring(o, s.faction);
  let build: BuildingId | undefined;
  add('food', 'use', C.food * foodNeed(s));
  for (const g of OTHERS) add(g, 'use', C[g] * s.people * (ECON.use[s.tier]?.[g] ?? 0));
  if (crown) for (const g of GOODS) {
    add(g, 'court', C[g] * (ECON.court[g] + heads * ECON.courtHead[g]));
    if (war) add(g, 'arms', C[g] * heads * ECON.levy[g]);
  }
  if (!s.hall) { add('wood', 'mend', RULES.repair.wood * s.tier); add('ore', 'mend', RULES.repair.ore * s.tier); }
  else {
    if (s.buildings.length < TIERS[s.tier].slots) {
      const b = orderOf(s) ?? nextBuilding(o, s); // (a steward's order is what the place saves for: src/sim/founding.ts)
      if (b) { build = b; add('wood', 'build', BUILDINGS[b].wood); add('ore', 'build', BUILDINGS[b].ore); }
    }
    if (s.tier < TIER_MAX && s.spared === undefined && s.tier < tierCeiling(o, s)) {
      const up = TIERS[s.tier + 1].needs;
      if (s.people >= up.people * ECON.riseAt) { add('wood', 'rise', up.wood); add('ore', 'rise', up.ore); add('lux', 'rise', up.lux); }
    }
  }
  if (sendsSettlers(o, s)) add('wood', 'settlers', RULES.found.wood);
  const all = { food: 0, ore: 0, wood: 0, lux: 0 };
  for (const g of GOODS) all[g] = Math.max(ECON.wantLeast, parts[g].reduce((n, p) => n + p[1], 0));
  return build ? { all, parts, build } : { all, parts };
}

/** Is this a place that sends out settlers (a village or more, of a kingdom)? It keeps the wood they take. */
const sendsSettlers = (o: Overworld, s: Settlement): boolean => s.tier >= RULES.found.tier && o.factions[s.faction]?.kind === 'kingdom';
/** What a place wants of each good: the sums of `wantsOf`, without what each is for (asked every season of every place). `save`, if given, is filled with what of it is set aside for a building, a tier or a fallen Town Hall. */
export function wantAll(o: Overworld, s: Settlement, save?: Record<Good, number>): Record<Good, number> {
  const crown = isCapital(o, s), C = ECON.cover, U = ECON.use[s.tier], L = ECON.wantLeast;
  let food = C.food * foodNeed(s), ore = C.ore * s.people * (U?.ore ?? 0), wood = C.wood * s.people * (U?.wood ?? 0), lux = C.lux * s.people * (U?.lux ?? 0);
  if (crown) { food += C.food * crownOf(o, s, 'food'); ore += C.ore * crownOf(o, s, 'ore'); wood += C.wood * crownOf(o, s, 'wood'); lux += C.lux * crownOf(o, s, 'lux'); }
  let sWood = 0, sOre = 0, sLux = 0;
  if (!s.hall) { sWood += RULES.repair.wood * s.tier; sOre += RULES.repair.ore * s.tier; }
  else {
    if (s.buildings.length < TIERS[s.tier].slots) { const b = orderOf(s) ?? nextBuilding(o, s); if (b) { sWood += BUILDINGS[b].wood; sOre += BUILDINGS[b].ore; } }
    if (s.tier < TIER_MAX && s.spared === undefined) { const up = TIERS[s.tier + 1].needs; if (s.people >= up.people * ECON.riseAt && s.tier < tierCeiling(o, s)) { sWood += up.wood; sOre += up.ore; sLux += up.lux; } }
  }
  if (sendsSettlers(o, s)) sWood += RULES.found.wood;
  wood += sWood; ore += sOre; lux += sLux;
  if (save) { save.food = 0; save.ore = sOre; save.wood = sWood; save.lux = sLux; }
  return { food: Math.max(L, food), ore: Math.max(L, ore), wood: Math.max(L, wood), lux: Math.max(L, lux) };
}
/** The most a place keeps of a good: food, its storehouses (as ever); the rest, so many times what it wants. */
export function keepOf(s: Settlement, g: Good, want: number): number {
  return g === 'food' ? RULES.storeFlat + s.people * (RULES.storeFood + RULES.granaryFood * count(s, 'granary')) : ECON.keep * want;
}

// ------------------------------------------------------------------ the price
/** How many times the base price a good costs where so much is held and so much wanted: never under the floor, never over the ceiling, never anything but a number. */
export function multOf(have: number, want: number): number {
  const q = scarceOf(have, want);
  return q >= Q_HIGH ? ECON.ceiling : q <= Q_LOW ? ECON.floor : Math.pow(q, ECON.curve); // (the bounds by name: a power does not come back to the digit)
}
// (The season's rules ask which of two prices is the higher a great many times, and a power is slow to work out: so
// they compare how SCARCE a good is, wanted over held, kept within the bounds that give the price its floor and its
// ceiling. The price is that number to the power ECON.curve, so whatever is scarcer is dearer, and by as much.)
const Q_LOW = Math.pow(ECON.floor, 1 / ECON.curve), Q_HIGH = Math.pow(ECON.ceiling, 1 / ECON.curve);
/** The share of what it wants that a place never sells below: there its own price would pass ECON.trade.sellUnder. */
const SELL_FLOOR = Math.pow(ECON.trade.sellUnder, -1 / ECON.curve);
/** The same for food, which is eaten a season at a time after the selling: the share of its want below which food is dear. A place keeps that and what it eats this season. */
const FOOD_FLOOR = Math.pow(ECON.dear, -1 / ECON.curve);
const Q_MARGIN = Math.pow(1 + ECON.trade.margin, 1 / ECON.curve), Q_SHORT = Math.pow(ECON.shortAt, 1 / ECON.curve), Q_EASED = Math.pow(ECON.easedAt, 1 / ECON.curve);
/** How scarce a good is where so much is held and so much wanted: wanted over held, within the bounds of the price's floor and ceiling, and never anything but a number. */
export function scarceOf(have: number, want: number): number {
  if (!(have > 0)) return Q_HIGH;
  const q = Math.max(want, 0) / have;
  return q >= Q_LOW ? Math.min(Q_HIGH, q) : Q_LOW; // (anything that is not a number falls to the floor)
}
/** THE PRICE of one unit of a good in a settlement today, in gems. */
export const priceOf = (o: Overworld, s: Settlement, g: Good): number => ECON.base[g] * multOf(s.stores[g], wantsOf(o, s).all[g]);
/** All four prices of a settlement today, each as so many times its base. */
export function multsOf(o: Overworld, s: Settlement, w: Wants = wantsOf(o, s)): Record<Good, number> {
  return { food: multOf(s.stores.food, w.all.food), ore: multOf(s.stores.ore, w.all.ore), wood: multOf(s.stores.wood, w.all.wood), lux: multOf(s.stores.lux, w.all.lux) };
}

// ------------------------------------------------------------------ who trades with whom
export interface Route { a: Settlement; b: Settlement; via: number | null; days: number; camp: boolean; shut: boolean } // a has the smaller id; camp: the band of a camp on the wild place between them lies in wait on one of the way's two roads this season; via: the wild place between them, if they are two roads apart; shut: they are enemies in a war
/**
 * Every two settlements that can trade: joined by one road, or by two with a wild place between them (a settlement
 * between them trades with each). A war shuts the way between enemies; the band of a bandit camp on the wild place
 * robs the caravans on the one road it watches (`Camp.watch`: src/sim/parties.ts).
 */
export function routesOf(o: Overworld): Route[] {
  // (who lies a road or two from whom changes only when a settlement is founded or lost: the pairs are remembered
  // beside the list of settlements while it is the same list of the same length; camps and wars are asked each time)
  let known = paired.get(o.settlements);
  if (!known || known.n !== o.settlements.length || known.edges !== o.edges) { known = { n: o.settlements.length, edges: o.edges, pairs: pairsOf(o) }; paired.set(o.settlements, known); }
  for (const p of known.pairs) { const camp = p.via === null ? null : o.nodes[p.via].camp; p.camp = !!camp && (camp.watch === p.a.node || camp.watch === p.b.node); p.shut = p.a.faction !== p.b.faction && enemies(o, p.a.faction, p.b.faction); }
  return known.pairs;
}
const paired = new WeakMap<Settlement[], { n: number; edges: unknown; pairs: Route[] }>();
function pairsOf(o: Overworld): Route[] {
  const found = new Map<number, Route>();
  const put = (a: Settlement, b: Settlement, via: number | null, days: number): void => {
    const key = a.id * 1_000_000 + b.id, old = found.get(key);
    if (old && (old.via === null || (via !== null && old.days <= days))) return;
    found.set(key, { a, b, via, days, camp: false, shut: false });
  };
  for (const a of o.settlements) for (const r of roadsOf(o, a.node)) {
    const n = settlementAt(o, r.to);
    if (n) { if (n.id > a.id) put(a, n, null, r.days); continue; }
    if (ECON.trade.roads < 2) continue;
    for (const r2 of roadsOf(o, r.to)) { const m = settlementAt(o, r2.to); if (m && m.id > a.id) put(a, m, r.to, r.days + r2.days); }
  }
  return [...found.values()].sort((x, y) => x.a.id - y.a.id || x.b.id - y.b.id);
}
/** The ways a settlement trades by, each seen from its own side. */
export const routesFrom = (o: Overworld, s: Settlement): { with: Settlement; via: number | null; camp: boolean; shut: boolean }[] =>
  routesOf(o).filter((r) => r.a === s || r.b === s).map((r) => ({ with: r.a === s ? r.b : r.a, via: r.via, camp: r.camp, shut: r.shut }));

// ------------------------------------------------------------------ trade
/** What a place's wants hang on beside its people: its tier, its Town Hall, what it has built, whether armies spare it. When this is the same, so (nearly) are its wants. */
export const standOf = (s: Settlement): number => s.tier * 1000 + s.buildings.length * 4 + (s.hall ? 2 : 0) + (s.spared === undefined ? 0 : 1);
/** What a place wants at the end of a season: what was worked out at its start, unless the place has changed since (it built, rose, fell or was struck) or is new. */
export const wantNow = (o: Overworld, s: Settlement, desks: Desks): Record<Good, number> => { const d = desks.get(s.id); return d && d.as === standOf(s) ? d.want : wantAll(o, s); };
/** A settlement's desk for the season's trade: what it wants, what it holds back whatever is offered (so many seasons of its own use), and the most it keeps. Worked out once a season. */
export interface Desk { want: Record<Good, number>; use: Record<Good, number>; save: Record<Good, number>; hold: Record<Good, number>; firm: Record<Good, number>; keep: Record<Good, number>; as: number } // use: what it uses up in a season; save: what it has set aside for a building, a tier or a fallen Town Hall; hold: what it holds back whatever is offered, as it stood when this was worked out; firm: the same for a place that is not starving (a caravan asks `holdNow`, on the day it loads); as: what the place was when this was worked out (`standOf`)
export type Desks = Map<number, Desk>;
export function desksOf(o: Overworld): Desks {
  const desks: Desks = new Map();
  for (const s of o.settlements) {
    const save = { food: 0, ore: 0, wood: 0, lux: 0 }, want = wantAll(o, s, save), use = { food: 0, ore: 0, wood: 0, lux: 0 }, hold = { food: 0, ore: 0, wood: 0, lux: 0 }, firm = { food: 0, ore: 0, wood: 0, lux: 0 }, keep = { food: 0, ore: 0, wood: 0, lux: 0 };
    // (a seller holds back so many seasons of its own use, and all it has set aside. But a place with less food than
    // its people eat this season holds nothing back: it gives its last timber for grain)
    const starving = s.stores.food < foodNeed(s);
    for (const g of GOODS) { use[g] = useOf(o, s, g); firm[g] = Math.max(ECON.trade.hold[g] * use[g] + save[g], g === 'food' ? want[g] * FOOD_FLOOR + use[g] + crownOf(o, s, g) : want[g] * SELL_FLOOR); hold[g] = starving && g !== 'food' ? 0 : firm[g]; keep[g] = keepOf(s, g, want[g]); }
    desks.set(s.id, { want, use, save, hold, firm, keep, as: standOf(s) });
  }
  return desks;
}
/** So much of a good goes from one settlement to another: out of one store and into the other, into both their books, and onto the list of what moved (`since`: where this road's own entries begin on that list, so that one road's steps add up to one entry a good and a direction). */
function move(o: Overworld, from: Settlement, to: Settlement, g: Good, n: number, via: number | null, since: number, far = false): void {
  if (!(n > 0)) return;
  from.stores[g] -= n; to.stores[g] += n;
  book(from, g, SOLD, n); book(to, g, BOUGHT, n);
  const flows = (o.flows ??= []);
  for (let i = since; i < flows.length; i++) { const f = flows[i]; if (f.from === from.id && f.to === to.id && f.g === g) { f.n += n; return; } }
  const f: Flow = { from: from.id, to: to.id, g, n };
  if (via !== null) f.via = via;
  if (far) f.far = 1;
  flows.push(f);
}

/** What a place holds back of a good today, whatever is offered: so many seasons of its own use and all it has set aside; but a place with less food than its people eat in a season holds nothing back, and gives its last timber for grain. (Asked on the day a cart is loaded or a caravan buys: a desk is worked out once a season.) */
export const holdNow = (s: Settlement, d: Desk, g: Good): number => (g !== 'food' && s.stores.food < d.use.food ? 0 : d.firm[g]);
/** How scarce a good is where it costs so many times the usual price (what a trader works out from a price he has heard). */
export const scarceAt = (mult: number): number => Math.min(Q_HIGH, Math.max(Q_LOW, Math.pow(Math.max(mult, 1e-6), 1 / ECON.curve)));
/** What a way between two settlements carries each way in a season, in gems' worth: by the tiers of the two places, and more with a market at either end. */
export const roomOf = (a: Settlement, b: Settlement): number => ECON.trade.load * (a.tier + b.tier) * (a.buildings.includes('market') || b.buildings.includes('market') ? ECON.trade.market : 1);
/** So much of a good has gone from one settlement to another in the season now running: onto the list of what moved (one entry a good and a direction between two places). */
function moved(o: Overworld, from: Settlement, to: Settlement, g: Good, n: number, via: number | null): void {
  const flows = (o.moving ??= []);
  for (const f of flows) if (f.from === from.id && f.to === to.id && f.g === g && !f.far) { f.n += n; return; }
  const f: Flow = { from: from.id, to: to.id, g, n };
  if (via !== null) f.via = via;
  flows.push(f);
}

/**
 * A CARAVAN IS LOADED at home (Phase 3, piece 1; the owner, archive N139: traders "act on delayed intel they
 * actually gathered"). Its town knows its own stores; of the other end it knows only what it has heard: `theirs` is
 * how scarce it believes each good to be there. Of all its goods, the one it believes dearest there, measured against
 * the one it believes cheapest there, goes onto the cart, in a few steps, until nothing looks worth the road, the
 * cart is full, or the town is down to what it keeps for itself. Whole units: THE GOODS LEAVE ITS STORES NOW. What it
 * will bring back is settled at the other end, by the true prices there (`swapCart`). Returns the cart: food, ore,
 * wood, luxuries.
 */
export function loadCart(a: Settlement, d: Desk, theirs: number[], room: number): number[] {
  const T = ECON.trade, N = GOODS.length, cart = [0, 0, 0, 0], hoped = [0, 0, 0, 0], went = [0, 0, 0, 0], sa = a.stores;
  const step = room / T.steps;
  for (let i = 0; i < T.steps && room > 0.5; i++) {
    let out = -1, back = -1, most = 0, least = Infinity, qOut = 1, qBack = 1;
    for (let k = 0; k < N; k++) {
      const g = GOODS[k], q = scarceOf(sa[g] + hoped[k], d.want[g]), r = theirs[k] / q;
      if (went[k] >= 0 && sa[g] - holdNow(a, d, g) >= 1 && r > most) { most = r; out = k; qOut = q; }
      if (went[k] <= 0 && r < least) { least = r; back = k; qBack = q; }
    }
    if (out < 0 || back < 0 || out === back || most / least <= Q_MARGIN) break;
    const gOut = GOODS[out], gBack = GOODS[back];
    const vOut = ECON.base[gOut] * Math.pow(qOut * theirs[out], ECON.curve / 2), vBack = ECON.base[gBack] * Math.pow(qBack * theirs[back], ECON.curve / 2);
    const worth = Math.min(step, room, (sa[gOut] - holdNow(a, d, gOut)) * vOut * 0.5, d.want[gBack] * T.gulp * vBack);
    const n = Math.floor(worth / vOut);
    if (n < 1) break;
    sa[gOut] -= n; cart[out] += n; hoped[back] += (n * vOut) / vBack;
    went[out] = 1; went[back] = -1;
    room -= n * vOut;
  }
  return cart;
}

/**
 * A CARAVAN TRADES at the far end of its road: what is on its cart for what it wants to bring home, value for value
 * at the price between the two places ON THIS DAY, in a few steps, until no good is worth its carrying, the cart has
 * done its season's worth, or the seller there is down to what it keeps for itself. (It is the swap that every road
 * made at once until Phase 3; the caravan's side is its cart, not its town's whole stores.) Whole units. What it
 * sells goes into that place's stores now; what it buys goes onto the cart (`got`) and reaches home when it does.
 */
export function swapCart(o: Overworld, a: Settlement, dA: Desk, b: Settlement, dB: Desk, cart: number[], got: number[], room: number, via: number | null): void {
  const T = ECON.trade, N = GOODS.length, sa = a.stores, sb = b.stores, went = [0, 0, 0, 0], qa = [0, 0, 0, 0], qb = [0, 0, 0, 0];
  const step = room / T.steps;
  for (let i = 0; i < T.steps && room > 0.5; i++) {
    // how many times scarcer each good is there than at home: the one that is most so is sold, the one least so
    // comes back (goods each taker has room for come first; if there are none, a place takes in payment what the
    // other has, even more than its storehouses hold: settlements have no coin)
    let out = -1, back = -1, most = 0, least = Infinity, out2 = -1, back2 = -1, most2 = 0, least2 = Infinity;
    for (let k = 0; k < N; k++) {
      const g = GOODS[k];
      qa[k] = scarceOf(sa[g] + cart[k] + got[k], dA.want[g]); qb[k] = scarceOf(sb[g], dB.want[g]);
      const r = qb[k] / qa[k];
      if (went[k] >= 0 && cart[k] >= 1) { if (r > most2) { most2 = r; out2 = k; } if (r > most && dB.keep[g] - sb[g] >= 1) { most = r; out = k; } }
      if (went[k] <= 0 && sb[g] - holdNow(b, dB, g) >= 1) { if (r < least2) { least2 = r; back2 = k; } if (r < least && dA.keep[g] - sa[g] - got[k] >= 1) { least = r; back = k; } }
    }
    let fits = true;
    if (out < 0 || back < 0 || out === back || most / least <= Q_MARGIN) { fits = false; out = out2; back = back2; most = most2; least = least2; }
    if (out < 0 || back < 0 || out === back || most / least <= Q_MARGIN) break;
    const gOut = GOODS[out], gBack = GOODS[back];
    const vOut = ECON.base[gOut] * Math.pow(qa[out] * qb[out], ECON.curve / 2), vBack = ECON.base[gBack] * Math.pow(qa[back] * qb[back], ECON.curve / 2);
    let worth = Math.min(step, room, cart[out] * vOut, (sb[gBack] - holdNow(b, dB, gBack)) * vBack * 0.5, dB.want[gOut] * T.gulp * vOut, dA.want[gBack] * T.gulp * vBack);
    if (fits) worth = Math.min(worth, (dB.keep[gOut] - sb[gOut]) * vOut, (dA.keep[gBack] - sa[gBack] - got[back]) * vBack);
    // (whole units, and the caravan never gets more than it gave: what is left of a unit stays where it is)
    const nBack = Math.floor(worth / vBack), nOut = Math.min(cart[out], Math.ceil((nBack * vBack) / vOut));
    if (nBack < 1 || nOut < 1) break;
    cart[out] -= nOut; sb[gOut] += nOut; sb[gBack] -= nBack; got[back] += nBack;
    dealt(a, out, 1, nOut); dealt(b, out, 0, nOut); dealt(b, back, 1, nBack);
    moved(o, a, b, gOut, nOut, via); moved(o, b, a, gBack, nBack, via);
    went[out] = 1; went[back] = -1;
    room -= nOut * vOut;
  }
}

/**
 * THE MARKET MAKERS ON THE MAP (the owner's brief, archive N129). A place that still has less food than its people
 * eat this season, after its own roads have traded and its liege has given, buys from the nearest places with food
 * to spare within ECON.far.roads, and pays ECON.far.times the price for it, in whatever it wants least. A famine is
 * rarer and dearer for it, and still possible: where nobody has food to spare, nobody sells.
 */
export function imports(o: Overworld, desks: Desks): void {
  const A = ECON.far;
  for (const s of o.settlements) {
    let short = foodNeed(s) - s.stores.food;
    if (short < 1 || s.hungry < A.after) continue;
    const hops = roadsFrom(o, s.node), ws = desks.get(s.id)!.want;
    const givers = o.settlements.filter((n) => n !== s && hops[n.node] <= A.roads && !enemies(o, n.faction, s.faction) && n.stores.food - foodNeed(n) * RULES.reserve >= 1)
      .sort((x, y) => hops[x.node] - hops[y.node] || (y.stores.food - foodNeed(y) * RULES.reserve) - (x.stores.food - foodNeed(x) * RULES.reserve) || x.id - y.id);
    for (const n of givers) {
      if (short < 1) break;
      const wn = desks.get(n.id)!.want;
      const want = Math.min(short, n.stores.food - foodNeed(n) * RULES.reserve);
      const price = ECON.base.food * multOf(n.stores.food, wn.food) * A.times; // (a unit, at the seller's price, doubled)
      // it pays in what it wants least, good by good, at what the seller would give for each
      const pay = [...OTHERS].sort((x, y) => multOf(s.stores[x], ws[x]) - multOf(s.stores[y], ws[y]));
      let owed = want * price, paid = 0;
      const gave: [Good, number][] = [];
      for (const g of pay) {
        if (owed <= 0.01) break;
        const worth = ECON.base[g] * multOf(n.stores[g], wn[g]), units = Math.min(s.stores[g], owed / worth);
        if (units <= 0) continue;
        gave.push([g, units]); owed -= units * worth; paid += units * worth;
      }
      const got = paid / price;
      if (got < 1) continue;
      const since = (o.flows ??= []).length;
      for (const [g, units] of gave) move(o, s, n, g, units, null, since, true);
      move(o, n, s, 'food', got, null, since, true);
      short -= got;
    }
  }
}

// ------------------------------------------------------------------ shortages, told
/** A shortage that begins or ends is written down, once (ECON.shortAt and ECON.easedAt lie apart, so that a price on the line does not flicker). */
export function marketNotes(o: Overworld, s: Settlement, want: Record<Good, number>): void {
  const day = Math.floor(o.day);
  for (const g of GOODS) {
    const q = scarceOf(s.stores[g], want[g]), was = !!s.short && s.short.includes(g);
    if (!was && q >= Q_SHORT) { (s.short ??= []).push(g); (o.notes ??= []).push({ day, s: s.id, g, on: true }); }
    else if (was && q <= Q_EASED) { s.short = s.short!.filter((x) => x !== g); if (!s.short.length) delete s.short; (o.notes ??= []).push({ day, s: s.id, g, on: false }); }
  }
}
/** The season's trade, in whole numbers, and the notes within what a world remembers. */
export function closeBooks(o: Overworld): void {
  if (o.flows) { for (const f of o.flows) f.n = Math.round(f.n); o.flows = o.flows.filter((f) => f.n >= 1); }
  if (o.notes && o.notes.length > ECON.notesKept) o.notes = o.notes.slice(-ECON.notesKept);
}

// ------------------------------------------------------------------ the reasons behind a price
/**
 * What stands behind a price, beside what the place wants. Each is a thing a rule of the season weighed:
 *   ground / rich  how rich its ground is in the good (what it makes is its people times this)
 *   hall           its Town Hall is broken (it makes a share of everything)
 *   blight / drought  on its fields, this year (food)
 *   taken          carried off by raiders or bandits last season (n)
 *   dues           sent to its liege last season (n), or got from its vassals (n < 0)
 *   sold           what it sold to its neighbours last season beyond what it bought of them (n), or bought beyond
 *                  what it sold (n < 0): named when it is a tenth or more of a season's use
 *   shut           the settlements it would trade with and cannot: they are enemies in a war (s)
 *   camp           the band of a bandit camp lies in wait on the road its caravans take to a place it trades with
 *                  (at: the camp's place)
 *   full           it holds all it keeps: what more comes is not kept
 *   alone          no settlement lies within a road or two: it trades with nobody
 */
/** What the party took out of a place's stores (+) or put into them (-) across its counter, of a good: this season (`at` 0) or the last (`at` 1). */
export function partyTook(o: Overworld, s: Settlement, g: Good): { n: number; at: 0 | 1 } | null {
  const c = s.counter, season = seasonCount(o.day);
  if (!c) return null;
  if (c.season === season && c.net[g] !== 0) return { n: -c.net[g], at: 0 };
  const last = c.season === season - 1 ? c.net[g] : c.season === season ? (c.last?.[g] ?? 0) : 0;
  return last !== 0 ? { n: -last, at: 1 } : null;
}
export type CauseKind = 'ground' | 'rich' | 'hall' | 'blight' | 'drought' | 'taken' | 'dues' | 'relief' | 'sold' | 'party' | 'shut' | 'camp' | 'full' | 'alone';
export interface Cause { k: CauseKind; n?: number; s?: number[]; at?: number }
export interface PriceParts {
  g: Good;
  price: number; // gems a unit, today
  mult: number; // how many times the base price that is
  have: number; want: number;
  wants: [WantKind, number][]; // what the want is made of
  build?: BuildingId; // the building it is saving for, if it is
  book: Book | null; // what the good did here last season: made, used, bought, sold, dues, taken (null before a first season)
  makes: number; uses: number; // what it makes and uses in an average season, as it stands today
  from: Flow[]; to: Flow[]; // last season's trade in this good: what came from whom, what went to whom
  causes: Cause[];
}
/** THE NAMED TERMS BEHIND A PRICE (the owner, archive N118: never a number without what it is made of). */
export function priceParts(o: Overworld, s: Settlement, g: Good, w: Wants = wantsOf(o, s)): PriceParts {
  const have = s.stores[g], want = w.all[g], mult = multOf(have, want), node = o.nodes[s.node];
  const causes: Cause[] = [];
  const rich = node.rich[g];
  if (rich <= ECON.poorGround) causes.push({ k: 'ground', n: rich });
  else if (rich >= ECON.richGround) causes.push({ k: 'rich', n: rich });
  if (!s.hall) causes.push({ k: 'hall' });
  if (g === 'food' && blighted(o, s)) causes.push({ k: 'blight' });
  if (g === 'food' && droughtYear(o, dateOf(o.day).year)) causes.push({ k: 'drought' });
  const line = bookOf(s, g);
  if (line && line[TAKEN] >= 1) causes.push({ k: 'taken', n: Math.round(line[TAKEN]) });
  if (line && Math.abs(line[DUES]) >= 1) {
    // (food also goes the other way: a liege provisions its vassals, and places with food to spare feed the hungry.
    // So a place with no liege that sent food away, or one with no vassals that was sent food, paid or took no tribute)
    const n = -Math.round(line[DUES]), liege = s.liege === null || s.liege === undefined ? undefined : o.settlements.find((v) => v.id === s.liege);
    const relief = g === 'food' && (n > 0 ? !(liege && liege.faction === s.faction) : !o.settlements.some((v) => v.liege === s.id && v.faction === s.faction));
    causes.push({ k: relief ? 'relief' : 'dues', n });
  }
  // (what went out along the roads beyond what came in, or came in beyond what went out: a place that mines much
  // and sells more is dear in ore all the same)
  const net = line ? Math.round(line[SOLD] - line[BOUGHT]) : 0;
  if (Math.abs(net) >= 1 && Math.abs(net) >= ECON.soldNamed * useOf(o, s, g)) causes.push({ k: 'sold', n: net });
  // (and what the party itself bought or sold at the counter here, this season or the last: src/sim/market.ts)
  const party = partyTook(o, s, g);
  if (party && Math.abs(party.n) >= ECON.soldNamed * useOf(o, s, g)) causes.push({ k: 'party', n: Math.round(party.n), at: party.at });
  const ways = routesFrom(o, s);
  const shut = ways.filter((r) => r.shut).map((r) => r.with.id);
  if (shut.length) causes.push({ k: 'shut', s: shut });
  for (const r of ways) if (r.camp && !r.shut && r.via !== null && !causes.some((c) => c.k === 'camp' && c.at === r.via)) causes.push({ k: 'camp', at: r.via });
  if (!ways.length) causes.push({ k: 'alone' });
  if (have >= keepOf(s, g, want) - 1) causes.push({ k: 'full' });
  const flows = o.flows ?? [];
  return {
    g, price: ECON.base[g] * mult, mult, have, want, wants: w.parts[g], ...(w.build && w.parts[g].some((p) => p[0] === 'build') ? { build: w.build } : {}),
    book: line, makes: madeOf(o, s, g), uses: useOf(o, s, g) + (g === 'food' ? crownOf(o, s, g) : 0),
    from: flows.filter((f) => f.to === s.id && f.g === g), to: flows.filter((f) => f.from === s.id && f.g === g), causes,
  };
}
/** The goods a place is short of today (its price for them is ECON.dear or over), the dearest first. */
export function shortOf(o: Overworld, s: Settlement): Good[] {
  const m = multsOf(o, s);
  return GOODS.filter((g) => m[g] >= ECON.dear).sort((x, y) => m[y] - m[x]);
}
