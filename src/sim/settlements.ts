// THE RULES OF THE WORLD, season by season (Phase 1 of the overworld, piece 2). The second layer (the owner's
// standing rule A5): it reads the graph and the clock below it and knows nothing of events, people or screens.
// `tickSeason` is the whole of it: called once for every season that turns, the same rules in a world's pre-run
// (src/sim/worldgen.ts) and while a life is lived in it (src/sim/calendar.ts). It runs on the graph alone: no map is
// ever built for it, so a hundred years of twenty worlds cost a test a moment (the plan's hole 5).
//
// This is the COARSE form of the economy (the plan's hole 2): goods made and eaten by the season, moved by road
// between neighbours, no prices. Phase 2 puts prices and trade by the day on top of the same stores.
//
// WHAT A SEASON DOES, in this order:
//   make      every settlement makes the four goods from its ground, its people and its buildings
//   feed      a hungry one draws food from its neighbours by road: from its liege or vassal for nothing, from others for goods
//   eat       people eat; where there is not enough, some leave or die, and hunger is counted
//   tribute   a vassal sends a share of what it can spare to its liege
//   build     a broken Town Hall is mended, or one building is raised in a free slot
//   grow      the fed grow, and with enough people and goods raise their Town Hall a tier
//   decline   the shrunken drop a tier; the emptied are abandoned and leave ruins
//   loyalty   vassals far from their capital, hungry or broken grow disloyal, and may break away; the free may swear to a kingdom
//   realms    kingdoms rise: a kingdom claims a free place, a free town proclaims itself a kingdom, a succession crisis
//             splits a large one (src/sim/realms.ts; owner, archive N124)
//   found     a full village or more sends settlers to the best free place beside it
//   feud      every two kingdoms grow tense where they touch, and tension becomes war; an old war may end in a truce
//   raids     in a war, each kingdom raids across the border: stores are looted, Town Halls struck (the third blow in a few
//             years fells one: owner, archive N117), small places taken. An army picks its target for a reason (`lure`).
//             A kingdom whose war brings it nothing sends its capital's own host (owner, archive N124)
//   camps     bandits make camps in wild places beside settlements when times are hard, rob them, and are cleared
//
// WHY: each rule knows its reason when it acts, and writes it down with the fact (`Why`, src/sim/overworld.ts; owner,
// archive N117). Nothing is made up afterwards: a reason is one of the terms the rule itself weighed.
//
// THE WAR'S STEPS STAY APART (the owner, archive N120: "keep NPC warfare rules cleanly structured so they can later
// expand into a light command system"): who marches, on what and why (`targetsOf`, `lure`); how strong it arrives; who
// comes to help (`reliefFor`); the outcome. One day a player's order takes the place of the first step.
//
// Every die is thrown from the world's seed and the number of the season (`seasonDice`), so the same world on the
// same day is always the same world: one can be made again from its seed and its date (src/sim/worlds.ts).

import { BUILDINGS, CHRONICLE, EPITHET, GOODS, LANDMARKS, NAMES, RULES, TIERS, TIER_MAX, WORLDGEN, YEAR_DAYS, type BuildingId, type Good } from '../data/overworld';
import { ECON } from '../data/economy';
import { fallTo, lastOwn, ownerShare, raisedAgain, stallSeason, stallShares } from './buildings';
import { FOUNDING } from '../data/founding';
import { drawSettlers, layDue, orderDone, orderOf } from './founding';
import { askedFor, marketSeason } from './market';
import { DUES, MADE, TAKEN, USED, book, closeBooks, crownOf, desksOf, imports, keepOf, marketNotes, openBooks, useOf, wantNow, type Desks } from './economy';
import { omens } from './omens';
import { dateOf, seasonCount } from './clock';
import { FREE, isBig, isKingdom, isShift, atWar, enemies, feudOf, headsOf, holdingsOf, kingdomsOf, nameOf, roadsFrom, roadsOf, settlementAt, settlementOf, warring, type Fact, type FactKind, type Feud, type HostWhy, type MapNode, type Overworld, type Ref, type Settlement, type Why, type WhyKind } from './overworld';
import { realms, tidyFactions } from './realms';
import { Rng } from './rng';
import { pow } from './steady';

// ------------------------------------------------------------------ small things
const S = (s: Settlement): Ref => ({ kind: 'settlement', id: s.id });
const F = (id: number): Ref => ({ kind: 'faction', id });
/** Write a fact into the chronicle: who did what to whom, where, today. */
export function note(o: Overworld, what: FactKind, who: Ref | null, whom: Ref | null, where: number | null, n?: number, why?: Why): void {
  const f: Fact = { day: Math.floor(o.day), what, who, whom, where };
  if (n !== undefined) f.n = n;
  if (why) f.why = why;
  o.chronicle.push(f);
  if (isShift(f)) o.shift = f.day; // (the map changed today: the rare shocks count their quiet years from here)
}
/** The dice of one season of one world. */
export const seasonDice = (o: Overworld): Rng => new Rng(((Math.imul(o.seed ^ 0x6f2d, 0x9e3779b1) + Math.imul(seasonCount(o.day), 0x85ebca6b)) >>> 0) || 1);
const count = (s: Settlement, b: BuildingId): number => s.buildings.reduce((n, x) => n + (x === b ? 1 : 0), 0);
/** The food a settlement eats in a season. */
export const foodNeed = (s: Settlement): number => s.people * RULES.eat;
/** The building that helps make each good. */
export const MAKER: Record<Good, BuildingId> = { food: 'farm', ore: 'mine', wood: 'sawmill', lux: 'workshop' };
/** What a settlement makes of a good in an average season. */
export const madeOf = (o: Overworld, s: Settlement, g: Good): number => s.people * o.nodes[s.node].rich[g] * RULES.make[g] * (1 + RULES.perBuilding * count(s, MAKER[g])) * (s.hall ? 1 : RULES.brokenHall);
export const isCapital = (o: Overworld, s: Settlement): boolean => o.factions[s.faction]?.capital === s.id;
/** The settlements at the other end of a place's roads. */
const neighbours = (o: Overworld, node: number): Settlement[] => roadsOf(o, node).map((r) => settlementAt(o, r.to)).filter((n): n is Settlement => !!n);
/** What a place's ground is richest in. */
export const bestGood = (n: MapNode): Good => GOODS.reduce((b, g) => (n.rich[g] > n.rich[b] ? g : b), GOODS[0]);
const yearOf = (day: number): number => dateOf(day).year;
const campBeside = (o: Overworld, s: Settlement): boolean => roadsOf(o, s.node).some((r) => !!o.nodes[r.to].camp);
/** Was this settlement raided, struck, sacked or taken within the last year? */
const attackedLately = (o: Overworld, s: Settlement): boolean => o.chronicle.some((f) => f.day > o.day - YEAR_DAYS && f.whom?.kind === 'settlement' && f.whom.id === s.id && (f.what === 'raided' || f.what === 'struck' || f.what === 'sacked' || f.what === 'took'));
/** Is this settlement within a blight on the fields? */
export const blighted = (o: Overworld, s: Settlement): boolean => !!o.blight && roadsFrom(o, o.blight.at)[s.node] <= RULES.omens.blight.roads;
/** Why a settlement goes hungry: the first of these that is true. */
export function hungerWhy(o: Overworld, s: Settlement): Why {
  if (blighted(o, s)) return { k: 'blight' };
  if (droughtYear(o, yearOf(o.day))) return { k: 'drought' };
  if (attackedLately(o, s)) return { k: 'looted' };
  if (campBeside(o, s)) return { k: 'bandits' };
  if (madeOf(o, s, 'food') < foodNeed(s)) return { k: 'poor', n: Math.round(s.people) };
  return { k: 'harvest' };
}
/** Why a settlement loses its people. */
const lossWhy = (o: Overworld, s: Settlement): Why => (s.hungry > 0 ? hungerWhy(o, s) : s.blows?.length || s.spared !== undefined || attackedLately(o, s) ? { k: 'war' } : campBeside(o, s) ? { k: 'bandits' } : { k: 'dwindled' });
/** How much a place is worth settling. */
export const landWorth = (n: MapNode): number => n.rich.food * 2 + n.rich.ore + n.rich.wood + n.rich.lux;

/**
 * How high a settlement's Town Hall may rise: only a capital becomes a city; a vassal stays a tier below its liege
 * (so a kingdom is a city over towns over villages over settlements); a free place that answers to nobody becomes a
 * town at most.
 */
export function tierCeiling(o: Overworld, s: Settlement): number {
  if (isCapital(o, s)) return TIER_MAX;
  const liege = settlementOf(o, s.liege);
  if (!liege || liege.faction !== s.faction) return RULES.freeTier;
  const top = Math.max(1, liege.tier - 1);
  // (of a liege's vassals only so many stand just below it)
  const peers = o.settlements.filter((v) => v !== s && v.liege === liege.id && v.faction === s.faction && v.tier >= top).length;
  return s.tier >= top || peers < RULES.peers ? top : Math.max(1, top - 1);
}
/** Is this year a year of drought, in this world? */
export const droughtYear = (o: Overworld, year: number): boolean => new Rng(((Math.imul(o.seed ^ 0x0d27, 0x9e3779b1) + Math.imul(year, 0xc2b2ae35)) >>> 0) || 1).chance(RULES.drought.chance);

/** The most people a settlement holds: its tier's cap, more on ground that feeds well and less on ground that does not. */
export const peopleCap = (o: Overworld, s: Settlement): number => Math.round(TIERS[s.tier].cap * Math.min(RULES.capByFood[2], RULES.capByFood[0] + RULES.capByFood[1] * o.nodes[s.node].rich.food));
/** The settlements of this one's enemies that lie within so many roads, by ways through wild places and its own kingdom's (never through another's). */
export function withinReach(o: Overworld, a: Settlement, roads: number, want: (n: Settlement) => boolean, pastFree = false): Settlement[] {
  const out: Settlement[] = [], seen = new Set<number>([a.node]);
  let edge = [a.node];
  for (let step = 0; step < roads && edge.length; step++) {
    const next: number[] = [];
    for (const at of edge) for (const r of roadsOf(o, at)) {
      if (seen.has(r.to)) continue;
      seen.add(r.to);
      const n = settlementAt(o, r.to);
      if (!n || n.faction === a.faction || (pastFree && n.faction === FREE)) next.push(r.to); // (pastFree: free settlements are no kingdom's, and let an army by)
      else if (want(n)) out.push(n);
    }
    edge = next;
  }
  return out.sort((x, y) => x.id - y.id);
}

/** A new settlement on a place. */
export function addSettlement(o: Overworld, node: number, name: string, faction: number, liege: number | null, tier: number, people: number, stores: Partial<Record<Good, number>> = {}): Settlement {
  const s: Settlement = { id: o.nextId++, node, name, tier, faction, liege, people, stores: { food: 0, ore: 0, wood: 0, lux: 0, ...stores }, hall: true, buildings: [], loyalty: liege === null ? 1 : RULES.loyalty.start, founded: Math.floor(o.day), hungry: 0 };
  o.settlements.push(s);
  return s;
}
/** A name no settlement of this world has had. */
export function freshName(o: Overworld, rng: Rng, first: readonly string[] = NAMES.first, last: readonly string[] = NAMES.last): string {
  const used = new Set([...o.settlements.map((s) => s.name), ...o.gone.map((g) => g.name)]);
  const words = new Set([...used].flatMap((n) => n.split(' ')));
  // (first a name that shares no word with a name already taken; then any name not taken)
  for (let i = 0; i < 60; i++) { const a = rng.pick(first), b = rng.pick(last); if (!words.has(a) && !words.has(b)) return `${a} ${b}`; }
  for (let i = 0; i < 200; i++) { const name = `${rng.pick(first)} ${rng.pick(last)}`; if (!used.has(name)) return name; }
  return `${rng.pick(first)} ${rng.pick(last)} ${o.nextId}`;
}
function ruin(o: Overworld, s: Settlement, why: 'abandoned' | 'sacked' | 'taken', by?: string, cause?: WhyKind): void {
  const list = o.nodes[s.node].ruins;
  list.push({ name: s.name, day: Math.floor(o.day), why, ...(by ? { by } : {}), ...(cause ? { cause } : {}) });
  while (list.length > RULES.ruinsKept) list.shift();
}

// ------------------------------------------------------------------ the season
/** One season of the world's rules. `prerun`: the world's history is being made (capitals cannot die, a war is sparked: WORLDGEN). */
/**
 * THE ROADS' PART OF A SEASON (Phase 3): what is still on the roads arrives before the season's rules begin, and the
 * new season's parties are launched as they end. The roads are a layer above this one (the owner's standing rule A5:
 * the lower layers never call up), so whoever conducts the season hands their steps over (src/sim/seasons.ts).
 */
export interface Roads {
  arrive(o: Overworld): void; launch(o: Overworld, desks: Desks): void;
  /** A host is sent marching on a place, from a settlement or from the place of a camp. False: none was sent (the caller settles it by the weights at once). */
  host(o: Overworld, from: Settlement | number, d: Settlement | number, h: HostWhy): boolean; // (d a number: the place of the party's own camp)
}
export function settleSeason(o: Overworld, prerun: boolean, roads: Roads): void {
  roads.arrive(o); // (last season's caravans are home, and what they dealt goes into the books that open next)
  const rng = seasonDice(o), season = dateOf(o.day).season;
  const aided = new Set<number>();
  openBooks(o);
  marketSeason(o); // (what the party bought fades; old dealings at the counters are forgotten: src/sim/market.ts)
  stallSeason(o); // (what the party left at a stall of its own is sold, within the new season's purse: src/sim/buildings.ts)
  omens(o, rng, season);
  make(o, season, rng);
  const desks = desksOf(o); // (what each place wants, holds back and keeps this season: worked out once)
  // (goods for goods along the roads: since Phase 3 they ride in caravans, which set out as this season's rules end
  // and are home before the next turns: src/sim/parties.ts, src/sim/economy.ts)
  stallShares(o); // (a market stall somebody owns: its share of what came in)
  feed(o, aided);
  imports(o, desks); // (a place still short of food buys from further off, at twice the price)
  const without = eat(o, desks);
  tribute(o, desks);
  build(o);
  grow(o);
  drawSettlers(o); // (people come to a free settlement the party founded, from places near that are badly off: src/sim/founding.ts)
  decline(o, prerun);
  loyalty(o, rng, aided, prerun, without);
  if (!prerun) realms(o, rng, season, roads.host); // (a world is handed over with its two seed kingdoms: the owner's rule B4; others rise once it is lived in)
  found(o, rng);
  feud(o, rng, prerun);
  if (atWar(o)) raids(o, rng, prerun, season, without, roads);
  camps(o, rng, season, prerun, roads);
  tidy(o, desks);
  roads.launch(o, desks); // (this season's caravans, carriages, patrols and bands: each has its day to set out; they deal by this season's desks)
}

function make(o: Overworld, season: number, rng: Rng): void {
  const year = dateOf(o.day).year, dry = droughtYear(o, year);
  if (dry && season === 0) note(o, 'drought', null, null, null, year);
  for (const s of o.settlements) {
    const harvest = RULES.seasonFood[season] * rng.range(RULES.harvest[0], RULES.harvest[1]) * (dry ? RULES.drought.food : 1);
    const rot = blighted(o, s) ? RULES.omens.blight.food : 1; // (a blight on the fields, for some years, near where it began)
    // (of what a building somebody owns adds, the owner's share is laid aside in it, and the place stores the rest: src/sim/buildings.ts)
    for (const g of GOODS) { const all = madeOf(o, s, g) * (g === 'food' ? harvest * rot : 1), made = all - ownerShare(s, g, all); s.stores[g] += made; book(s, g, MADE, made); }
  }
}

function feed(o: Overworld, aided: Set<number>): void {
  for (const s of o.settlements) {
    let short = foodNeed(s) - s.stores.food;
    if (short <= 0) continue;
    // (a liege feeds its vassal, and a vassal its liege, for nothing. What others sell is trade: src/sim/economy.ts)
    const givers = neighbours(o, s.node).filter((n) => n.faction === s.faction && (n.id === s.liege || s.id === n.liege))
      .map((n) => ({ n, spare: n.stores.food - foodNeed(n) * RULES.reserve })).filter((x) => x.spare > 0)
      .sort((a, b) => b.spare - a.spare || a.n.id - b.n.id);
    for (const { n, spare } of givers) {
      if (short <= 0) break;
      const give = Math.min(spare, short);
      if (n.id === s.liege) aided.add(s.id);
      n.stores.food -= give; s.stores.food += give; short -= give;
      book(n, 'food', DUES, -give); book(s, 'food', DUES, give);
    }
  }
  // a liege provisions its vassals: of what it can spare, a share goes to each one short of its reserve (so a city's
  // fields feed the mining village in the hills, and the village grows)
  for (const s of o.settlements) {
    const liege = settlementOf(o, s.liege);
    if (!liege || liege.faction !== s.faction) continue;
    const want = foodNeed(s) * (RULES.reserve + 1) - s.stores.food, spare = (liege.stores.food - foodNeed(liege) * (RULES.reserve + 1)) * RULES.provision;
    if (want <= 0 || spare <= 0) continue;
    const give = Math.min(want, spare);
    liege.stores.food -= give; s.stores.food += give;
    book(liege, 'food', DUES, -give); book(s, 'food', DUES, give);
    aided.add(s.id);
  }
}

/** People eat, and use up what else they use. Answers who went without what: "<settlement's id>:<good>" for each that had less than ECON.without of its use. */
function eat(o: Overworld, desks: Desks): Set<string> {
  const without = new Set<string>();
  for (const s of o.settlements) {
    const need = foodNeed(s);
    if (s.stores.food >= need) { s.stores.food -= need; s.hungry = 0; book(s, 'food', USED, need); continue; }
    const missing = 1 - s.stores.food / Math.max(1, need);
    book(s, 'food', USED, s.stores.food);
    s.stores.food = 0;
    s.people -= s.people * RULES.starve * missing;
    s.hungry++;
    if (s.hungry === RULES.famineAt) note(o, 'famine', S(s), null, s.node, undefined, hungerWhy(o, s));
  }
  // and they use up tools, firewood and comforts, of what there is: more of the fine goods the bigger the place, with
  // a capital's court and a kingdom's arms on top (the sinks: ECON.use, ECON.court, ECON.levy). A court's table is
  // laid after everybody has eaten: it never starves a city
  for (const s of o.settlements) for (const g of GOODS) {
    const d = desks.get(s.id);
    const need = g === 'food' ? (s.hungry === 0 ? crownOf(o, s, g) : 0) : (d?.use[g] ?? useOf(o, s, g));
    if (need <= 0) continue;
    // (what a place has set aside for its Town Hall or its next building is not burnt as firewood: its people go without first)
    const free = s.stores[g] - (g === 'food' ? foodNeed(s) * RULES.reserve : (d?.save[g] ?? 0));
    // PEOPLE MAKE DO, AND LIVE WELL: they use less of what is scarce and more of what is plentiful, by what they hold
    // against what they would hold if they had all they want (ECON.thrift). So a place that makes half of what it
    // uses does not run dry and stay there: it settles where it uses what it makes, and its price says how far
    // short that is
    const ease = g === 'food' ? 1 : Math.max(ECON.thrift.least, Math.min(ECON.thrift.most, pow(Math.max(0, free) / (ECON.cover[g] * need), ECON.thrift.give)));
    const used = Math.max(0, Math.min(free, need * ease));
    s.stores[g] -= used; book(s, g, USED, used);
    if (g !== 'food' && free < ECON.cover[g] * need * ECON.without) without.add(`${s.id}:${g}`);
    // (a host goes ill armed only when its capital has not this one season's ore for it: with the wartime levy a
    // capital at war is short of ore by the year's measure almost as soon as the war begins)
    if (g === 'ore' && free < need) without.add(`${s.id}:arms`);
  }
  return without;
}

function tribute(o: Overworld, desks: Desks): void {
  for (const s of o.settlements) {
    const liege = settlementOf(o, s.liege);
    if (!liege || liege.faction !== s.faction || s.hungry > 0) continue;
    const food = (s.stores.food - foodNeed(s) * RULES.reserve) * RULES.tribute;
    if (food > 0) { s.stores.food -= food; liege.stores.food += food; book(s, 'food', DUES, -food); book(liege, 'food', DUES, food); }
    for (const g of ['ore', 'wood', 'lux'] as Good[]) { const part = Math.max(0, s.stores[g] - (desks.get(s.id)?.hold[g] ?? useOf(o, s, g))) * RULES.tribute; s.stores[g] -= part; // (of what it holds past a season of its own use and what it has set aside: Phase 2)
      liege.stores[g] += part; book(s, g, DUES, -part); book(liege, g, DUES, part); }
  }
  // THE STEWARD'S SHARE (Phase 2, piece 6; src/sim/founding.ts): of what a settlement the party founded holds past its
  // own needs, after its liege has had its tribute. Laid aside at its Town Hall; the place holds that much less
  for (const s of o.settlements) {
    if (!s.steward || s.hungry > 0) continue;
    for (const g of GOODS) {
      const spare = g === 'food' ? s.stores.food - foodNeed(s) * RULES.reserve : s.stores[g] - (desks.get(s.id)?.hold[g] ?? useOf(o, s, g));
      const part = layDue(s, g, Math.max(0, spare) * FOUNDING.share);
      if (part > 0) { s.stores[g] -= part; book(s, g, DUES, -part); }
    }
  }
}

/** Is an enemy settlement within an army's reach of this one, or a bandit camp beside it? */
/** A place in danger: bandits camp beside it, it has been stormed before, or a place of the other kingdom lies within an army's march (in peace too: a border is a border). */
export const threatened = (o: Overworld, s: Settlement): boolean => roadsOf(o, s.node).some((r) => !!o.nodes[r.to].camp) || !!s.storms || !!s.blows?.length
  || (isKingdom(o, s.faction) && withinReach(o, s, RULES.war.reach, (n) => isKingdom(o, n.faction) && n.faction !== s.faction).length > 0);
/**
 * What a settlement would build next in a free slot, or nothing. Never more than a few of one kind (RULES.mostAlike:
 * the owner, archive N119), and by what the place is: a place in danger walls itself in; a hungry one farms; then its
 * ground's own work (a ridge mines, a forest saws); a town or a capital wants a market, a granary, a wall, a barracks.
 */
export function nextBuilding(o: Overworld, s: Settlement): BuildingId | null {
  const rich = o.nodes[s.node].rich, most = s.tier >= TIER_MAX ? RULES.mostAlikeCity : RULES.mostAlike;
  const room = (b: BuildingId, cap = most): boolean => count(s, b) < Math.min(cap, most);
  const want: [BuildingId, number][] = [];
  if (threatened(o, s)) { want.push(['wall', s.tier >= 3 ? 2 : 1]); if (s.tier >= 2) want.push(['barracks', 1]); }
  if (s.hungry > 0 || madeOf(o, s, 'food') < foodNeed(s) * 1.15) want.push(['farm', most]);
  // (what the party keeps buying here, the place builds for: "what you buy shapes what gets built". Nobody acting: nothing changes)
  const asked = askedFor(o, s);
  if (asked && rich[asked] > 0) want.push([MAKER[asked], most]);
  want.push([MAKER[bestGood(o.nodes[s.node])], 1]);
  if (s.tier >= 3) want.push(['market', 1], ['granary', 1], ['wall', 1], ['barracks', 1]);
  else if (s.tier >= 2 && s.buildings.length >= 2) want.push(['granary', 1]);
  for (const [b, cap] of want) if (room(b, cap)) return b;
  // then whatever its ground gives most of, of what it has least
  let best: BuildingId | null = null, worth = -1;
  for (const g of GOODS) { const b = MAKER[g]; if (!room(b)) continue; const v = rich[g] / (1 + count(s, b)); if (v > worth) { worth = v; best = b; } }
  if (best) return best;
  if (s.tier >= 3) for (const b of ['wall', 'barracks', 'granary'] as BuildingId[]) if (room(b)) return b;
  return null;
}
function build(o: Overworld): void {
  for (const s of o.settlements) {
    if (!s.hall) {
      const wood = RULES.repair.wood * s.tier, ore = RULES.repair.ore * s.tier;
      // (mended once a year has passed since it fell, by a place that is fed and has the wood and the ore)
      const fresh = s.spared !== undefined && s.spared - o.day > (RULES.war.spareYears - RULES.repair.afterYears) * YEAR_DAYS;
      // (...or by its liege, which pays for what the place cannot)
      const liege = settlementOf(o, s.liege), helper = liege && liege.faction === s.faction && liege.hall ? liege : null;
      const lackW = Math.max(0, wood - s.stores.wood), lackO = Math.max(0, ore - s.stores.ore);
      const can = lackW + lackO === 0 || (!!helper && helper.stores.wood >= lackW * 2 && helper.stores.ore >= lackO * 2);
      if (!fresh && s.hungry === 0 && can) {
        if (helper) { helper.stores.wood -= lackW; helper.stores.ore -= lackO; }
        s.stores.wood = Math.max(0, s.stores.wood - wood); s.stores.ore = Math.max(0, s.stores.ore - ore); s.hall = true;
        note(o, 'rebuilt', S(s), lackW + lackO > 0 && helper ? S(helper) : null, s.node);
      }
      continue;
    }
    if (s.buildings.length >= TIERS[s.tier].slots) {
      // a place in danger with no room and no wall pulls down the second of something for one (a border village is walled: the owner, archive N119)
      const wall = BUILDINGS.wall;
      if (s.tier < 2 || count(s, 'wall') > 0 || s.stores.wood < wall.wood || s.stores.ore < wall.ore || !threatened(o, s)) continue;
      const twice = (['sawmill', 'mine', 'workshop', 'farm'] as BuildingId[]).filter((x) => count(s, x) >= 2)
        .find((x) => x !== 'farm' || (s.hungry === 0 && s.people * o.nodes[s.node].rich.food * RULES.make.food * (1 + RULES.perBuilding * (count(s, 'farm') - 1)) >= foodNeed(s) * 1.15));
      // (it pulls down only what is its own: never a building somebody holds the deed to)
      const mine = twice ? lastOwn(s, twice) : -1;
      if (!twice || mine < 0) continue;
      s.buildings[mine] = 'wall';
      s.stores.wood -= wall.wood; s.stores.ore -= wall.ore;
      continue;
    }
    const b = orderOf(s) ?? nextBuilding(o, s); // (a steward's order takes the place of what the place would choose: src/sim/founding.ts)
    if (!b) continue;
    const cost = BUILDINGS[b];
    if (s.stores.wood < cost.wood || s.stores.ore < cost.ore) continue;
    s.stores.wood -= cost.wood; s.stores.ore -= cost.ore;
    s.buildings.push(b);
    raisedAgain(s, b); // (if its ruin stood here, it stands again)
    orderDone(s, b);
  }
}

function grow(o: Overworld): void {
  for (const s of o.settlements) {
    if (s.hungry > 0 || s.stores.food < foodNeed(s) * RULES.reserve) continue;
    s.people = Math.max(Math.min(s.people, TIERS[s.tier].cap), Math.min(peopleCap(o, s), s.people * (1 + RULES.grow)));
    if (s.tier >= tierCeiling(o, s) || !s.hall || s.spared !== undefined) continue; // (a place that was sacked or taken lately does not raise its Town Hall yet)
    const up = TIERS[s.tier + 1].needs;
    if (s.people < up.people || s.stores.wood < up.wood || s.stores.ore < up.ore || s.stores.lux < up.lux) continue;
    s.stores.wood -= up.wood; s.stores.ore -= up.ore; s.stores.lux -= up.lux;
    s.tier++;
    const vassals = o.settlements.filter((v) => v.liege === s.id).length;
    note(o, 'grew', S(s), null, s.node, s.tier, vassals >= 2 ? { k: 'tribute', n: vassals } : { k: 'land', g: bestGood(o.nodes[s.node]) });
  }
}

/** A settlement is no more: its people are gone, and its ruins stay. */
export function abandon(o: Overworld, s: Settlement, why: Why, told = false, by?: string): void {
  o.settlements = o.settlements.filter((x) => x !== s);
  // (its ruins are left alone for some years: nobody settles them, and bandits may: the owner, archive N119)
  { const [lo, hi] = RULES.ruin.years; o.nodes[s.node].quiet = Math.floor(o.day) + (lo + ((s.id * 7 + yearOf(o.day)) % (hi - lo + 1))) * YEAR_DAYS; }
  o.gone.push({ id: s.id, name: s.name, node: s.node, day: Math.floor(o.day) });
  ruin(o, s, 'abandoned', by, why.k);
  if (!told) note(o, 'abandoned', S(s), null, s.node, undefined, why);
  for (const v of o.settlements) if (v.liege === s.id) v.liege = s.liege;
  if (isCapital(o, s)) loseCapital(o, s.faction);
}
/**
 * A kingdom has lost its capital: its biggest settlement is crowned, or, with none left, the kingdom falls. And a
 * kingdom whose capital was TAKEN (`by`: the kingdom that took it) and whose other places are few beside its
 * conqueror's people does not crown another: it falls, and what it still held stands alone (RULES.realms.yield).
 */
function loseCapital(o: Overworld, faction: number, by?: number): void {
  const left = holdingsOf(o, faction).sort((a, b) => b.people - a.people || a.id - b.id);
  const yields = by !== undefined && left.length < holdingsOf(o, by).length * RULES.realms.yield;
  if (yields) for (const s of left) { s.faction = FREE; s.liege = null; s.loyalty = 1; }
  if (left.length && !yields) {
    const c = left[0];
    o.factions[faction].capital = c.id; c.liege = null; c.loyalty = 1;
    note(o, 'crowned', S(c), F(faction), c.node);
    return;
  }
  // (it holds no place any more: it has fallen, and its wars and its grudges end with it)
  o.factions[faction].capital = null;
  o.factions[faction].fell = Math.floor(o.day);
  o.fallen = (o.fallen ?? 0) + 1;
  o.feuds = o.feuds.filter((f) => f.a !== faction && f.b !== faction);
  note(o, 'fell', F(faction), by !== undefined ? F(by) : null, null, Math.floor((o.day - (o.factions[faction].since ?? 0)) / YEAR_DAYS), yields ? { k: 'claim', n: left.length } : undefined); // (n: the years it stood; whom: its conqueror; why.n: the places it still held, which stand alone now)
}
function decline(o: Overworld, prerun: boolean): void {
  for (const s of [...o.settlements]) {
    const safe = prerun && isCapital(o, s); // (in a world's pre-run a capital cannot die: the owner's rule B4)
    const floor = safe ? WORLDGEN.capitalFloor : 1;
    if (s.tier > floor && s.people < TIERS[s.tier].needs.people * RULES.shrinkBelow) {
      s.tier--;
      fallTo(s, TIERS[s.tier].slots); // (what stood past its new slots is left as ruins, and a deed on it is gone: src/sim/buildings.ts)
      note(o, 'shrank', S(s), null, s.node, s.tier, lossWhy(o, s));
    }
    if (s.people >= RULES.abandonBelow) continue;
    if (safe || s.home) s.people = RULES.abandonBelow; // (the home village is never abandoned altogether: Fable's pick, the plan's piece 2)
    else abandon(o, s, lossWhy(o, s));
  }
}

function loyalty(o: Overworld, rng: Rng, aided: Set<number>, prerun: boolean, without: Set<string>): void {
  const L = RULES.loyalty;
  for (const k of o.factions.filter((f) => f.kind === 'kingdom').map((f) => f.id)) {
    const cap = settlementOf(o, o.factions[k].capital), war = warring(o, k);
    if (!cap) { for (const s of holdingsOf(o, k)) { s.faction = FREE; s.liege = null; } continue; } // (a fallen kingdom's places are free)
    const roads = roadsFrom(o, cap.node);
    cap.liege = null; cap.loyalty = 1;
    for (const s of holdingsOf(o, k)) {
      if (s === cap) continue;
      const liege = settlementOf(o, s.liege);
      if (!liege || liege.faction !== k) s.liege = cap.id;
      const far = Number.isFinite(roads[s.node]) ? Math.max(0, roads[s.node] - 1) : 6;
      const alone = s.alone !== undefined && o.day - s.alone < L.aloneYears * YEAR_DAYS; // (it was struck, and no help came)
      const aim = L.base - L.perRoad * far - (war ? L.war : 0) - (s.hungry > 0 ? L.hungry : 0) - (s.hall ? 0 : L.broken) - (alone ? L.alone : 0) + (aided.has(s.id) ? L.aided : 0) + L.market * count(s, 'market') - (s.tier >= 3 && without.has(`${s.id}:lux`) ? ECON.dullLoyalty : 0); // (a town that went without its comforts: Phase 2)
      s.loyalty += (Math.max(0, Math.min(1, aim)) - s.loyalty) * L.drift;
      if (s.loyalty < L.breakBelow && rng.chance(L.breakChance)) {
        // (why: taken by force and never won over; or the heaviest of what weighed on its loyalty, and the next)
        const terms = ([['far', L.perRoad * far], ['hungry', s.hungry > 0 ? L.hungry : 0], ['alone', alone ? L.alone : 0], ['broken', s.hall ? 0 : L.broken], ['war', war ? L.war : 0]] as [WhyKind, number][]).filter((t) => t[1] > 0).sort((x, y) => y[1] - x[1]);
        const why: Why = s.lost && s.lost.from !== k ? { k: 'taken', y: yearOf(s.lost.day) } : { k: terms[0]?.[0] ?? 'far' };
        const next = terms.find((t) => t[0] !== why.k);
        if (next) why.k2 = next[0];
        if (why.k === 'far' || why.k2 === 'far') why.n = far + 1;
        if (why.k === 'alone' || why.k2 === 'alone') why.m = yearOf(s.alone!);
        // TWO WAYS OUT (the owner, archive N119). A place that is starving, without a Town Hall or was left alone, with a
        // bigger, fed place of another kingdom at the end of one of its roads, goes over to it: a DEFECTION. Any other
        // stands alone, and swears itself to nobody for some years: INDEPENDENCE.
        const wretched = s.hungry > 0 || !s.hall || alone;
        const patron = wretched ? neighbours(o, s.node).filter((n) => n.faction !== k && isKingdom(o, n.faction) && n.hall && n.hungry === 0 && n.people >= s.people).sort((x, y) => y.people - x.people || x.id - y.id)[0] : undefined;
        if (patron) defect(o, s, k, patron, why);
        else { breakAway(o, s, k, why); s.freeUntil = Math.floor(o.day) + rng.int(RULES.free.years[0], RULES.free.years[1]) * YEAR_DAYS; }
      }
    }
  }
  // the free: a free settlement within a few roads of a far bigger town of a kingdom may swear to it (owner, archive
  // N124: no free place "sitting grey forever because its only neighbor was Tier-1")
  for (const s of holdingsOf(o, FREE)) {
    const lord = settlementOf(o, s.liege);
    if (lord && lord.faction === FREE) continue; // (it follows a free settlement)
    s.liege = null; s.loyalty = 1;
    if (s.home && prerun) continue;
    if (s.steward) continue; // (a settlement the party founded swears itself to a kingdom only when its steward chooses: src/sim/founding.ts)
    if (s.freeUntil !== undefined && s.freeUntil > o.day) continue; // (it broke away to stand alone, and means it)
    const roads = roadsFrom(o, s.node);
    const great = o.settlements.filter((n) => roads[n.node] <= RULES.swear.roads && isKingdom(o, n.faction) && n.tier >= RULES.swear.tier && n.people >= s.people * RULES.swear.times).sort((a, b) => roads[a.node] - roads[b.node] || b.people - a.people || a.id - b.id)[0];
    if (!great || !rng.chance(RULES.swear.chance)) continue;
    const fear: WhyKind | undefined = campBeside(o, s) ? 'bandits' : s.hungry > 0 ? 'hungry' : atWar(o) ? 'war' : undefined;
    join(o, s, great.faction, great.id, RULES.loyalty.start);
    delete s.lost; // (it chose its lord: what was taken from whom is history)
    note(o, 'swore', S(s), S(great), s.node, undefined, { k: 'shelter', n: Math.round(great.people / Math.max(1, s.people)), ...(fear ? { k2: fear } : {}) });
  }
}
/** A settlement and all that answer to it change faction. */
export function join(o: Overworld, s: Settlement, faction: number, liege: number | null, loyal: number): void {
  const old = s.faction;
  s.faction = faction; s.liege = liege; s.loyalty = loyal;
  if (s.lost?.from === faction) delete s.lost; // (it is back with those it was taken from)
  const follow = (lord: Settlement): void => { for (const v of o.settlements) if (v.liege === lord.id && v.faction === old && v !== s) { v.faction = faction; v.loyalty = loyal; follow(v); } };
  follow(s);
}
/** A settlement goes over to the other kingdom, under a place of theirs beside it. The kingdom it left will want it back, and in peace it is a grievance. */
function defect(o: Overworld, s: Settlement, from: number, patron: Settlement, why: Why): void {
  join(o, s, patron.faction, patron.id, RULES.loyalty.start);
  s.lost = { from, day: Math.floor(o.day) };
  delete s.alone;
  note(o, 'defected', S(s), S(patron), s.node, from, { ...why, x: patron.faction }); // (x: the kingdom it went over to)
  const f = feudOf(o, from, patron.faction);
  if (!f || f.warSince !== null) return;
  const add = RULES.tension.defect, grudge = (f.grudge ??= { rivalry: f.tension });
  grudge.defect = Math.round(((grudge.defect ?? 0) + add) * 10000) / 10000;
  f.tension = Math.min(1, f.tension + add);
}
function breakAway(o: Overworld, s: Settlement, from: number, why: Why): void {
  join(o, s, FREE, null, 1);
  note(o, 'broke', S(s), F(from), s.node, undefined, why);
}

/** May settlers make a home on this place? Not where a settlement or a camp is, not in ruins still left alone, not on a landmark nobody settles. */
export const canSettle = (o: Overworld, n: MapNode): boolean => !settlementAt(o, n.id) && !n.camp && !(n.quiet !== undefined && n.quiet > o.day) && !(n.mark && !LANDMARKS[n.mark.kind].settled);
/** How many roads a place lies from the rich belt. */
const toBelt = (o: Overworld, node: number): number => Math.min(...o.nodes.filter((n) => n.belt).map((n) => roadsFrom(o, n.id)[node]));
function found(o: Overworld, rng: Rng): void {
  const R = RULES.found;
  for (const s of [...o.settlements]) {
    if (s.tier < R.tier || s.hungry > 0 || s.people < peopleCap(o, s) * R.full) continue;
    if (s.stores.food < foodNeed(s) * RULES.reserve + R.food || s.stores.wood < R.wood) continue;
    if (!rng.chance(R.chance)) continue;
    if (!isKingdom(o, s.faction)) continue; // (the free do not send out settlers: they are places that broke away, and the home village)
    if (o.settlements.length >= R.most * o.nodes.length) continue; // (the wilds stay wild: with most of the map lived in, nobody founds)
    { const cap = settlementOf(o, o.factions[s.faction].capital); if (holdingsOf(o, s.faction).length >= R.holdBase + R.holdPerTier * (cap?.tier ?? 1)) continue; }
    // what draws settlers: good ground, a spirit vein, and the rich belt itself (a kingdom grows toward it, so the two always meet: the owner, archive N119)
    const here = toBelt(o, s.node);
    const want = (n: MapNode): number => landWorth(n) + (n.mark?.kind === 'vein' ? R.vein : 0) + R.toBelt * (here - toBelt(o, n.id));
    let free = roadsOf(o, s.node).map((r) => o.nodes[r.to]).filter((n) => canSettle(o, n)).sort((a, b) => want(b) - want(a) || a.id - b.id);
    // (with no free place beside it, its settlers go a road further: a kingdom is never bottled up by one bandit camp)
    if (!free.length) { const roads = roadsFrom(o, s.node); free = o.nodes.filter((n) => roads[n.id] === 2 && canSettle(o, n)).sort((a, b) => want(b) - want(a) || a.id - b.id); }
    if (!free.length) continue;
    const child = addSettlement(o, free[0].id, freshName(o, rng), s.faction, s.faction === FREE ? (s.liege ?? s.id) : s.id, 1, R.people, { food: R.food, wood: R.wood });
    s.people -= R.people; s.stores.food -= R.food; s.stores.wood -= R.wood;
    note(o, 'founded', S(child), S(s), child.node, undefined, free[0].mark?.kind === 'vein' ? { k: 'vein', at: free[0].id, n: Math.round(s.people + R.people) } : { k: 'full', g: bestGood(free[0]), n: Math.round(s.people + R.people) });
  }
}

/**
 * How two kingdoms touch: roads that join a settlement of each, wild places with one of each beside them, and belt
 * places both can reach. And one of each to name when a war is told: `pair`, the two settlements on the road that
 * became a border last (the first kingdom's first); `between`, a wild place between them; `prize`, the richest belt place both reach.
 */
export function borders(o: Overworld, KINGDOM_A: number, KINGDOM_B: number): { contact: number; near: number; belt: number; pair: [number, number] | null; between: number | null; prize: number | null; vein: number | null } {
  const sides = o.nodes.map(() => -1);
  for (const s of o.settlements) sides[s.node] = s.faction;
  const side = (node: number): number => sides[node];
  let contact = 0, near = 0, belt = 0, pair: [number, number] | null = null, newest = -1, between: number | null = null, prize: number | null = null, vein: number | null = null;
  const since = (s: Settlement): number => Math.max(s.founded, s.lost?.day ?? 0); // (the day it became this kingdom's)
  for (const e of o.edges) {
    const a = side(e.a), b = side(e.b);
    if (!((a === KINGDOM_A && b === KINGDOM_B) || (a === KINGDOM_B && b === KINGDOM_A))) continue;
    contact++;
    const x = settlementAt(o, a === KINGDOM_A ? e.a : e.b)!, y = settlementAt(o, a === KINGDOM_A ? e.b : e.a)!, when = Math.max(since(x), since(y));
    if (when > newest) { newest = when; pair = [x.id, y.id]; }
  }
  // within two roads of a place: on it, beside it, or beside a place beside it
  const reach = (k: number, n: MapNode): boolean => side(n.id) === k || roadsOf(o, n.id).some((r) => side(r.to) === k || roadsOf(o, r.to).some((r2) => side(r2.to) === k));
  for (const n of o.nodes) {
    if (n.mark?.kind === 'vein' && reach(KINGDOM_A, n) && reach(KINGDOM_B, n)) vein = n.id; // (a spirit vein both can reach)
    if (n.belt && reach(KINGDOM_A, n) && reach(KINGDOM_B, n)) { belt++; if (prize === null || landWorth(n) > landWorth(o.nodes[prize])) prize = n.id; }
    if (side(n.id) < 0 && roadsOf(o, n.id).some((r) => side(r.to) === KINGDOM_A) && roadsOf(o, n.id).some((r) => side(r.to) === KINGDOM_B)) { near++; between ??= n.id; } // (a wild place with a settlement of each beside it)
  }
  return { contact, near, belt, pair, between, prize, vein };
}
/** The places one of two kingdoms holds that it took by force from the other, the newest loss first: each is a grievance. */
export const heldByForce = (o: Overworld, a: number, b: number): Settlement[] => o.settlements.filter((s) => s.lost && ((s.faction === a && s.lost.from === b) || (s.faction === b && s.lost.from === a))).sort((x, y) => y.lost!.day - x.lost!.day || x.id - y.id);
/**
 * WHAT THE TENSION IS MADE OF (owner, archive N118: "What is the 'tension %' even based on? A dice roll?"). Never a
 * die. Each season of peace every cause adds a fixed amount (RULES.tension): each road where the two kingdoms' lands
 * touch; each place of the rich belt both can reach; a spirit vein both can reach; each wild place with one of each
 * beside it; each place one holds that the other had; and two crowns merely sharing a land (far less of that for two
 * that touch nowhere). (A place that goes over to the other kingdom adds its share at once: `defect`; two halves of
 * a kingdom begin with what split them: `split`.) At 1 it is war, and the stronger declares.
 */
export function tensionParts(o: Overworld, f: Feud, b = borders(o, f.a, f.b)): [WhyKind, number][] {
  const T = RULES.tension, touch = b.contact + b.near + b.belt > 0 || b.vein !== null;
  return [['vein', b.vein !== null ? T.vein : 0], ['belt', b.belt * T.belt], ['border', b.contact * T.contact], ['back', heldByForce(o, f.a, f.b).length * T.lost], ['near', b.near * T.near], ['rivalry', T.rivalry * (touch ? 1 : T.apart)]];
}
/**
 * A WAR'S NAME, from what did most to bring it (the owner, archive N119): the War of the Jade Spirit Vein; the Thorn
 * Ford War (the belt's richest place); a Border War, named for the place on the road where the two lands last met;
 * the Reckoning of a place that changed hands. A name used before gets a number ("the Second ...").
 */
/** A war's name without its number, from the cause it is named for. */
function warBase(o: Overworld, why: Why): string {
  const vein = o.nodes.find((n) => n.mark?.kind === 'vein');
  const younger = why.s !== undefined && why.t !== undefined ? [settlementOf(o, why.s), settlementOf(o, why.t)].sort((x, y) => (y?.founded ?? 0) - (x?.founded ?? 0))[0] : undefined;
  return why.k === 'vein' && vein ? `War of the ${vein.mark!.name}`
    : why.k === 'belt' && why.at !== undefined ? `${o.nodes[why.at].name} War`
    : why.k === 'border' && younger ? `${younger.name} Border War`
    : why.k === 'back' && why.x !== undefined ? `Reckoning of ${nameOf(o, why.x)}`
    : why.k === 'defect' ? 'War of the Turned Banners' : why.k === 'near' ? 'War of the Empty Marches' : why.k === 'split' ? 'War of the Sundered Crown' : 'War of Two Crowns';
}
const warsNamed = (o: Overworld, base: string): number => o.chronicle.filter((f) => f.what === 'war' && f.why?.name?.endsWith(base)).length;
/** A war's name, from the cause it is named for (`why.k`): "the War of the Dragon Vein", and "the Second ..." when there was one before. */
export function warName(o: Overworld, why: Why): string {
  const base = warBase(o, why), before = warsNamed(o, base);
  return before ? `the ${['Second', 'Third', 'Fourth', 'Fifth', 'Sixth'][before - 1] ?? 'Last'} ${base}` : `the ${base}`;
}
/**
 * HOW EVERY TWO KINGDOMS STAND (owner, archive N124: "pair-wise tension/wars between active kingdoms"). There is a
 * `Feud` for every pair of kingdoms that stand, and none for one that fell. Each is stepped by itself: its tension
 * grows from its own causes, becomes its own war, and that war ends in its own truce.
 */
function feud(o: Overworld, rng: Rng, prerun: boolean): void {
  const live = kingdomsOf(o), year = dateOf(o.day).year;
  o.feuds = o.feuds.filter((f) => live.includes(f.a) && live.includes(f.b));
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) if (!feudOf(o, live[i], live[j])) o.feuds.push({ a: live[i], b: live[j], tension: 0, warSince: null, wars: 0 });
  o.feuds.sort((x, y) => x.a - y.a || x.b - y.b);
  // (the owner's rule B4: a war sparked by about year 180 if peace holds everywhere: the tensest two go to war; its causes are the same ones, come to a head sooner)
  const spark = prerun && year >= WORLDGEN.sparkYear && !atWar(o) ? [...o.feuds].sort((x, y) => y.tension - x.tension || x.a - y.a || x.b - y.b)[0] : undefined;
  for (const f of [...o.feuds]) feudStep(o, f, rng, prerun, f === spark);
}
function feudStep(o: Overworld, f: Feud, rng: Rng, prerun: boolean, spark: boolean): void {
  const T = RULES.tension, year = dateOf(o.day).year, KINGDOM_A = f.a, KINGDOM_B = f.b;
  if (f.warSince === null) {
    const b = borders(o, f.a, f.b);
    const parts = tensionParts(o, f, b), grudge = (f.grudge ??= { rivalry: f.tension });
    for (const [k, add] of parts) if (add > 0) grudge[k] = Math.round(((grudge[k] ?? 0) + add) * 10000) / 10000;
    f.tension = Math.max(0, Math.min(1, f.tension + parts.reduce((n, p) => n + p[1], 0)));
    if (spark) f.tension = 1;
    if (f.tension < 1) return;
    f.warSince = Math.floor(o.day); f.wars++; o.wars++;
    const first = headsOf(o, KINGDOM_A) >= headsOf(o, KINGDOM_B) ? KINGDOM_A : KINGDOM_B; // (the stronger declares)
    // why: everything the tension was made of, as shares, the greatest first, with a place to name for each; and how long the peace had held
    const sum = Object.values(grudge).reduce((n, v) => n + (v ?? 0), 0) || 1;
    const shares = (Object.entries(grudge) as [WhyKind, number][]).map(([k, v]) => [k, Math.round((v / sum) * 100)] as [WhyKind, number]).filter((p) => p[1] >= 5).sort((x, y) => y[1] - x[1]);
    // (how long the peace held: since their last truce, or since the younger of the two was proclaimed)
    const peace = f.truce ?? Math.max(o.factions[f.a].since ?? 0, o.factions[f.b].since ?? 0), held = heldByForce(o, f.a, f.b);
    const why: Why = { k: shares[0]?.[0] ?? 'rivalry', y: Math.floor((o.day - peace) / YEAR_DAYS), parts: shares, n: b.contact, m: held.length };
    if (b.pair) { why.s = b.pair[0]; why.t = b.pair[1]; }
    if (b.prize !== null) why.at = b.prize;
    if (held.length) why.x = held[0].id;
    // (a war is named for what set THIS one off: the greatest cause that is not the old rivalry, which every war has)
    // (and of those causes, the greatest that no earlier war is named for: five Wars of the Dragon Vein in a row tell nothing)
    const leads = shares.filter((p) => p[0] !== 'rivalry' && p[1] >= RULES.tension.nameAt).map((p) => p[0]);
    const lead = leads.find((k) => warsNamed(o, warBase(o, { ...why, k })) === 0) ?? leads[0] ?? why.k;
    why.name = f.warName = warName(o, { ...why, k: lead });
    delete f.grudge; delete f.gain; delete f.took;
    note(o, 'war', F(first), F(first === KINGDOM_A ? KINGDOM_B : KINGDOM_A), null, f.wars, why);
    return;
  }
  const W = RULES.war, age = (o.day - f.warSince) / YEAR_DAYS;
  if (age < W.truceAfterYears || (prerun && year >= WORLDGEN.minYears - W.truceAfterYears) || !rng.chance(W.truceChance)) return; // (a pre-run's last war is handed over still on)
  // A WAR'S END MAY BE A KINGDOM'S (owner, archive N124: "allow existing kingdoms to fall completely"): a kingdom far
  // weaker than an enemy that has landed a blow on it in this war gets no truce. It yields: all it holds is the
  // victor's, and it is no more. (Never in a world's pre-run: its two seed kingdoms are handed over standing.)
  if (!prerun) {
    const ha = holdingsOf(o, f.a).length, hb = holdingsOf(o, f.b).length, Y = RULES.realms.yield;
    const weak = ha <= hb * Y ? f.a : hb <= ha * Y ? f.b : -1, victor = weak === f.a ? f.b : f.a;
    if (weak >= 0 && (f.took?.[victor === f.a ? 0 : 1] ?? 0) > 0) { yieldTo(o, weak, victor, { k: 'tired', y: Math.round(age), m: Math.max(ha, hb), t: f.took![victor === f.a ? 0 : 1], ...(f.warName ? { name: f.warName } : {}) }); return; }
  }
  // why: the years it lasted, and the places each kingdom lost in it
  const why: Why = { k: 'tired', y: Math.round(age), n: f.took?.[1] ?? 0, m: f.took?.[0] ?? 0, ...(f.warName ? { name: f.warName } : {}) };
  delete f.warName; delete f.gain; delete f.took;
  f.warSince = null; f.tension = T.truce; f.grudge = { rivalry: T.truce }; f.truce = Math.floor(o.day); // (what a war leaves behind is counted as old rivalry)
  note(o, 'truce', F(KINGDOM_A), F(KINGDOM_B), null, f.wars, why);
}
/** A beaten kingdom yields to its victor: every place it holds is the victor's now, taken and not won over, and the kingdom has fallen. */
function yieldTo(o: Overworld, weak: number, victor: number, why: Why): void {
  const today = Math.floor(o.day), crown = settlementOf(o, o.factions[victor].capital), old = settlementOf(o, o.factions[weak].capital);
  const mine = holdingsOf(o, weak);
  for (const s of mine) {
    s.faction = victor; s.loyalty = RULES.loyalty.taken; s.lost = { from: weak, day: today };
    if (s === old || settlementOf(o, s.liege)?.faction !== victor) s.liege = crown?.id ?? null;
    delete s.alone;
  }
  o.factions[weak].capital = null;
  o.factions[weak].fell = today;
  o.fallen = (o.fallen ?? 0) + 1;
  o.feuds = o.feuds.filter((x) => x.a !== weak && x.b !== weak);
  note(o, 'fell', F(weak), F(victor), old?.node ?? null, Math.floor((o.day - (o.factions[weak].since ?? 0)) / YEAR_DAYS), { ...why, n: mine.length });
}
/** In the war between them, this kingdom has landed a blow on that one today (and, with `took`, taken a place from it). */
function gained(o: Overworld, k: number, from: number, took = false): void {
  const f = feudOf(o, k, from);
  if (!f || f.warSince === null) return;
  const side = f.a === k ? 0 : 1;
  (f.gain ??= [f.warSince, f.warSince])[side] = Math.floor(o.day);
  if (took) (f.took ??= [0, 0])[side]++;
}
/** Has one of this kingdom's wars brought it nothing for too long? Then its capital's own host marches (owner, archive N124). */
export function hostDue(o: Overworld, k: number): boolean {
  return o.feuds.some((f) => f.warSince !== null && (f.a === k || f.b === k) && o.day - (f.gain?.[f.a === k ? 0 : 1] ?? f.warSince) > RULES.war.hostAfter * YEAR_DAYS);
}

/**
 * Why an army would march on a place, and how much more it wants it for that (RULES.war.lure): a place its kingdom
 * lost, to win it back; one whose Town Hall it has already struck, to finish it; one on a spirit vein; one in the
 * rich belt; one with no wall. The strongest reason is the one told with what the army does there.
 */
export function lure(o: Overworld, a: Settlement, d: Settlement): { k: WhyKind; weight: number } {
  const L = RULES.war.lure;
  if (d.lost && d.lost.from === a.faction) return { k: 'back', weight: L.back };
  if (d.blows?.length) return { k: 'finish', weight: L.finish };
  if (o.nodes[d.node].mark?.kind === 'vein') return { k: 'vein', weight: L.vein };
  if (o.nodes[d.node].belt) return { k: 'rich', weight: L.rich };
  if (!count(d, 'wall')) return { k: 'weak', weight: L.weak };
  return { k: 'reach', weight: 1 };
}
/** The enemy settlements a settlement can march on (one whose Town Hall fell, or that was taken, lately is left alone). */
const targetsOf = (o: Overworld, a: Settlement, roads: number = RULES.war.reach, pastFree = false): Settlement[] => withinReach(o, a, roads, (n) => enemies(o, n.faction, a.faction) && !(n.spared !== undefined && n.spared > o.day) && a.people >= n.people * RULES.war.dare, pastFree); // (and not one far stronger than itself)
/**
 * WHO COMES TO HELP a place that is attacked (the owner, archive N119): its liege, or else its capital, if it is
 * within marching range, stronger than the place, fed, its own Town Hall unharmed, and has not marched already this
 * summer. Help always comes to a place already struck, in the rich belt or on a landmark; to any other, sometimes.
 */
function reliefFor(o: Overworld, d: Settlement, sent: Set<number>, rng: Rng): Settlement | null {
  const R = RULES.war.relief, roads = roadsFrom(o, d.node);
  const able = [settlementOf(o, d.liege), settlementOf(o, o.factions[d.faction]?.capital ?? null)]
    .filter((h): h is Settlement => !!h && h !== d && h.faction === d.faction && h.hall && !h.blows?.length && h.hungry === 0 && !sent.has(h.id) && h.people > d.people && roads[h.node] <= R.reach);
  if (!able.length) return null;
  const sure = !!d.blows?.length || o.nodes[d.node].belt || !!o.nodes[d.node].mark;
  return sure || rng.chance(R.chance) ? able[0] : null;
}
/**
 * ONE ARMY MARCHES ON ONE PLACE, and the war's weights settle it: thrown back, raided, its Town Hall struck or
 * sacked, or taken. This is every assault of a war, whether it is settled the moment the summer's step picks it or
 * days later when its host reaches the gate (an army bound for the party's home or for a settlement the party
 * founded marches as a host: src/sim/battle.ts). `X`: how it marched (far, the king's own host, how far it reached,
 * arms without ore), who has already marched to someone's relief, and, when the battle was fought, how it went.
 */
export interface Strike { far?: boolean; host?: boolean; roads: number; blunt?: boolean; prerun?: boolean; sent: Set<number>; live?: { share: number; won?: boolean; held?: boolean } }
export function strike(o: Overworld, rng: Rng, a: Settlement, d: Settlement, k: number, X: Strike): void {
  const W = RULES.war, { far = false, host = false, prerun = false, sent } = X, farRoads = X.roads;
  const today = Math.floor(o.day), spare = today + W.spareYears * YEAR_DAYS;
  // why: the army's reason for this place, and how the two stood (the walls it met, how many times the place's people it had)
  const why: Why = { k: lure(o, a, d).k, n: count(d, 'wall'), m: Math.round(((a.people + (host ? (headsOf(o, k) - a.people) * W.hostLevy : 0)) / Math.max(1, d.people)) * 10) / 10 };
  if (why.k === 'back') why.y = yearOf(d.lost!.day);
  if (why.k === 'rich') why.g = bestGood(o.nodes[d.node]);
  if (why.k === 'vein') why.at = d.node;
  if (far || (host && farRoads > W.reach)) why.far = 1;
  if (host) why.host = 1;
  const helper = reliefFor(o, d, sent, rng);
  // (the king's host is the capital's own people and a levy of every other place of the kingdom)
  const levy = host ? (headsOf(o, k) - a.people) * W.hostLevy : 0;
  const attack = (a.people + levy) * W.march * (1 + W.barracks * count(a, 'barracks')) * rng.range(W.luck[0], W.luck[1]) * (far ? W.farMarch : host && farRoads > W.reach ? W.hostMarch : 1) * (X.blunt ? ECON.bluntArms : 1); // (a kingdom whose capital had no ore for its arms strikes weaker: Phase 2)
  const own = d.people * W.march * (1 + W.wall * count(d, 'wall')) * W.homeGround * (d.hall ? 1 : RULES.brokenHall) * rng.range(0.8, 1.2);
  const relief = helper ? helper.people * W.march * (1 + W.barracks * count(helper, 'barracks')) * W.relief.share : 0;
  // (A BATTLE THAT WAS FOUGHT, src/sim/siege.ts: what was left of the army when the fighting stopped, and how it ended.
  // Thrown back by the defenders, nothing of it is left; having held the square, it at least raids)
  const live = X.live, left = live ? (live.held ? 0 : live.share) : 1;
  const ratio = live?.won ? Math.max(W.raid, (attack * left) / Math.max(1, own + relief)) : (attack * left) / Math.max(1, own + relief);
  if (ratio < W.raid) {
    // thrown back: by the relief army if the place would not have held without it, else by its walls or its numbers
    a.people *= 1 - W.lossRepelled;
    const saved = !!helper && (attack * left) / Math.max(1, own) >= W.raid;
    if (saved) { sent.add(helper!.id); d.spared = Math.max(d.spared ?? 0, today + W.spareRelief * YEAR_DAYS); }
    d.stood = (d.stood ?? 0) + 1;
    note(o, 'held', S(d), S(a), d.node, undefined, live?.held ? { k: 'fought' } : saved ? { k: 'relief', s: helper!.id } : count(d, 'wall') > 0 ? { k: 'walls', n: count(d, 'wall') } : { k: 'numbers' });
    return;
  }
  if (helper) { sent.add(helper.id); why.s = helper.id; } // (help came, and was beaten with the place)
  const safe = prerun && isCapital(o, d); // (in the pre-run a capital is raided, never broken below its floor or taken)
  for (const g of GOODS) { const loot = d.stores[g] * W.loot; d.stores[g] -= loot; a.stores[g] += loot; book(d, g, TAKEN, loot); }
  const takes = !safe && ((ratio >= W.take && d.tier <= (host ? W.hostTakeTier : W.takeTier)) || (ratio >= W.sack && d.tier === 1));
  const stormed = takes || (ratio >= W.sack && d.tier > (safe ? WORLDGEN.capitalFloor : 1));
  if (stormed) d.storms = (d.storms ?? 0) + 1;
  // a place stormed with no help from a liege that it has: it does not forget (it weighs on its loyalty for years)
  if (stormed && !helper && d.liege !== null) { why.alone = 1; if (!takes) { d.alone = today; d.loyalty = Math.max(0, d.loyalty - RULES.loyalty.aloneHit); } }
  if (takes) {
    const from = d.faction, wasCapital = isCapital(o, d);
    d.people *= 1 - W.lossRaided;
    for (const v of o.settlements) if (v.liege === d.id) v.liege = null; // (those that answered to it answer to their capital again: loyalty() sets it)
    d.faction = k; d.liege = a.id; d.loyalty = RULES.loyalty.taken; d.hungry = 0; d.spared = today + W.spareTaken * YEAR_DAYS;
    delete d.blows; delete d.alone;
    if (d.lost?.from === k) delete d.lost; else if (isKingdom(o, from)) d.lost = { from, day: today }; // (who it was taken from: they will want it back)
    gained(o, k, from, true);
    note(o, 'took', S(a), S(d), d.node, from, why);
    if (wasCapital) loseCapital(o, from, k);
  } else if (stormed) {
    // a blow to its Town Hall. One blow fells nothing: the Town Hall falls, and the place drops a tier, at the
    // third within a few years (the owner, archive N117: "3 times in 5 years or something like that")
    const blows = [...(d.blows ?? []).filter((x) => x > o.day - W.blowYears * YEAR_DAYS), today];
    gained(o, k, d.faction);
    if (blows.length >= W.blows) {
      ruin(o, d, 'sacked', a.name);
      d.people *= 1 - W.lossSacked; d.hall = false; d.tier--; d.spared = spare;
      d.burnt = (d.burnt ?? 0) + 1;
      delete d.blows;
      fallTo(d, TIERS[d.tier].slots); // (what stood past its new slots lies in ruins, and a deed on it is gone)
      note(o, 'sacked', S(a), S(d), d.node, d.tier, why);
    } else {
      d.blows = blows;
      d.people *= 1 - W.lossStruck;
      if (W.spareBlow > 0) d.spared = today + W.spareBlow * YEAR_DAYS;
      note(o, 'struck', S(a), S(d), d.node, blows.length, why);
    }
  } else {
    d.people *= 1 - W.lossRaided;
    note(o, 'raided', S(a), S(d), d.node, undefined, why);
  }
}
/** The year's robbery is told: the camp of a place robbed a settlement. */
export function robbedNote(o: Overworld, node: number, prey: Settlement): void {
  const camp = o.nodes[node]?.camp;
  note(o, 'robbed', { kind: 'place', id: node }, S(prey), node, undefined, camp?.name ? { k: 'grown', name: camp.name } : undefined);
}
/** A camp robs a place beside it of food and luxuries, by its size. */
export function campRob(prey: Settlement, size: number): void {
  const C = RULES.camp;
  for (const g of ['food', 'lux'] as Good[]) { const robbed = Math.min(prey.stores[g] * C.rob, size * 2); prey.stores[g] -= robbed; book(prey, g, TAKEN, robbed); }
}
function raids(o: Overworld, rng: Rng, prerun: boolean, season: number, without: Set<string>, send: Roads): void {
  const W = RULES.war;
  if (season !== W.campaign) return; // (armies march in summer)
  // (every kingdom that is at war marches, and who marches first turns with the years)
  const warriors = kingdomsOf(o).filter((k) => warring(o, k)), turn = dateOf(o.day).year % Math.max(1, warriors.length);
  const order = [...warriors.slice(turn), ...warriors.slice(0, turn)];
  const sent = new Set<number>(); // (those whose soldiers have already marched to someone's relief this summer)
  for (const k of order) {
    if (!warring(o, k)) continue;
    const tries = W.raidsBase + Math.floor(holdingsOf(o, k).length / W.raidsPer);
    for (let t = 0; t < tries; t++) {
      let ready = holdingsOf(o, k).filter((s) => s.people >= 60 && targetsOf(o, s).length > 0), far = false, farRoads = W.reach, host = false, past = false;
      // THE KING'S HOST (owner, archive N124): a war that has brought this kingdom nothing for a year and more is not
      // left to its border villages. Its capital's own host marches, as far as it must (W.hostReach), and is the
      // first army of the summer. Walls and a relief army that turn a village back do not turn back a city
      const crown = settlementOf(o, o.factions[k].capital);
      if (t === 0 && crown && crown.people >= 60 && crown.hall && crown.hungry === 0 && hostDue(o, k)) {
        for (let roads = 1; roads <= W.hostReach && !host; roads++) if (targetsOf(o, crown, roads).length > 0) { ready = [crown]; host = true; farRoads = roads; }
      }
      if (!ready.length && t === 0) {
        // no enemy within reach of any of its places: its strongest makes one long march, and arrives the weaker for it
        // (a war is never without a battle: the owner, archive N119)
        const able = holdingsOf(o, k).filter((s) => s.people >= 60).sort((x, y) => y.people - x.people || x.id - y.id);
        for (let roads = W.reach + 1; roads <= W.farReach && !far; roads++) { const lead = able.find((s) => targetsOf(o, s, roads).length > 0); if (lead) { ready = [lead]; far = true; farRoads = roads; } }
        // (and where free settlements stand between it and every enemy, it marches past them. Added with Phase 2, when a
        // world was found whose two kingdoms, walled off from each other by free towns, were at war for seventy years
        // without a battle)
        for (let roads = 1; roads <= W.farReach && !far; roads++) { const lead = able.find((s) => targetsOf(o, s, roads, true).length > 0); if (lead) { ready = [lead]; far = true; past = true; farRoads = roads; } }
      }
      if (!ready.length) break;
      const a = far || host ? ready[0] : rng.weighted(ready, (s) => s.people), d = rng.weighted(targetsOf(o, a, farRoads, past), (x) => lure(o, a, x).weight);
      const X: Strike = { far, host, roads: farRoads, blunt: !!(crown && without.has(`${crown.id}:arms`)), prerun, sent };
      // (AN ARMY BOUND FOR THE PARTY'S HOME, or for a settlement the party founded, MARCHES: it is a host on the road,
      // seen coming, and fought at the gate if the party stands there. Phase 3, piece 3; src/sim/battle.ts)
      if (!prerun && (d.home || d.steward) && send.host(o, a, d, { c: 'war', k, ...(far ? { far: 1 as const } : {}), ...(host ? { king: 1 as const } : {}), roads: farRoads, ...(X.blunt ? { blunt: 1 as const } : {}) })) continue;
      strike(o, rng, a, d, k, X);
    }
  }
}

/**
 * A CAMP IS STORMED AND CLEARED by a settlement's soldiers: it is gone, and the chronicle says who did it. (Who broke
 * a stronghold is one of the things that shaped the world, told with how the two stood: the owner, archive N120.)
 */
export function stormCamp(o: Overworld, node: number, guard: Settlement, with_: number, afar: boolean): void {
  const n = o.nodes[node], c = n?.camp, L = RULES.lair;
  if (!n || !c) return;
  const stood = Math.floor((o.day - c.since) / YEAR_DAYS), wrath = c.name ? Math.min(L.wrathMost, 1 + L.wrathMore * Math.floor(stood / L.wrathYears)) : 1;
  n.camp = null;
  note(o, 'cleared', S(guard), null, node, stood, c.name ? { k: 'grown', name: c.name, n: Math.round(guard.people), m: Math.round(c.size), x: count(guard, 'barracks'), t: with_, ...(afar ? { far: 1 } : {}), ...(wrath > 1 ? { y: stood } : {}) } : undefined);
}
/** Is a place's ground rugged: a pass, a marsh, a forest? A camp hides well there. */
export const rugged = (n: MapNode): boolean => RULES.rugged.includes(n.ground);
function camps(o: Overworld, rng: Rng, season: number, prerun: boolean, send: Roads): void {
  const C = RULES.camp, L = RULES.lair;
  let have = o.nodes.reduce((n, x) => n + (x.camp ? 1 : 0), 0);
  for (const n of o.nodes) {
    const near = neighbours(o, n.id);
    if (!n.camp) {
      // (never on a sect's own ground, and never on a road into a capital: a king's own guard keeps those, and a
      // kingdom is not to be strangled in its cradle by a camp at its only gate)
      if (settlementAt(o, n.id) || !near.length || have >= C.most || n.mark?.kind === 'sect' || n.mark?.kind === 'deep' || n.mark?.kind === 'tower' || near.some((s) => isCapital(o, s))) continue; // (nor where the beasts breed, nor at the Tower's foot: its gate is never closed)
      const war = near.some((s) => warring(o, s.faction));
      const hard = near.filter((s) => s.hungry > 0).length * C.hungry + (war ? C.war : 0);
      // (likelier in rugged ground, and in the ruins of a place that was abandoned)
      // (and the roads are never without bandits for long: with no camp anywhere, one comes far sooner)
      if (!rng.chance(C.chance * (have === 0 ? C.none : 1) * (1 + hard) * (rugged(n) ? L.come : 1) * (n.ruins.some((r) => r.why === 'abandoned') ? RULES.ruin.camp : 1))) continue;
      n.camp = { since: Math.floor(o.day), size: C.start }; have++;
      const starving = near.filter((s) => s.hungry > 0).sort((a, b) => b.hungry - a.hungry || a.id - b.id)[0];
      note(o, 'camp', null, null, n.id, undefined, starving ? { k: 'hunger', s: starving.id } : war ? { k: 'war' } : { k: 'quiet' });
      continue;
    }
    // NO CAMP VANISHES UNTOLD (owner, archive N124: two strongholds "vanished before Year 171 with no History entry"):
    // one that withers because nobody is left to rob, or because a settlement stands on its ground, is written down,
    // and the end of a named stronghold is one of the things that shaped the world
    const wither = (k: WhyKind): void => {
      const c = n.camp!;
      note(o, 'withered', { kind: 'place', id: n.id }, null, n.id, Math.floor((o.day - c.since) / YEAR_DAYS), { k, ...(c.name ? { name: c.name } : {}) });
      n.camp = null; have--;
    };
    if (settlementAt(o, n.id)) { wither('settled'); continue; } // (a settlement stands here now)
    if (!near.length) { n.camp.size -= C.grow * 2; if (n.camp.size <= 0) wither('prey'); continue; } // (nobody left to rob: the camp withers)
    // it robs the weakest place beside it...
    const prey = [...near].sort((a, b) => a.people - b.people || a.id - b.id)[0];
    // (ON THE PARTY'S HOME, or a settlement the party founded, THE RAID OF THE YEAR MARCHES: after the harvest its raiders
    // are a host on the road, and rob the place when they reach it unless they are thrown back at its gate. The other
    // seasons' pilfering stays a sum. Phase 3, piece 3; src/sim/battle.ts, which then tells the year's robbery itself)
    // (THE PARTY'S OWN CAMP robs neither the party's home nor a settlement it founded: src/sim/outlaw.ts)
    const friend = !!n.camp.own && (prey.home || !!prey.steward);
    if (friend) { /* its chief's own place */ }
    else if (season === 2 && !prerun && (prey.home || prey.steward) && send.host(o, n.id, prey, { c: 'raid' })) { /* on the road */ }
    else {
      campRob(prey, n.camp.size);
      if (season === 2) robbedNote(o, n.id, prey); // (told once a year, after the harvest)
    }
    n.camp.size = Math.min(n.camp.name ? L.holdMax : C.max, n.camp.size + C.grow);
    // a camp that has stood for years and grown is a STRONGHOLD, with a name (the owner, archive N119)
    if (!n.camp.name && o.day - n.camp.since >= L.holdYears * YEAR_DAYS && n.camp.size >= L.holdAt) {
      // (no two lairs of one world, standing or fallen, share a band's name: never a Broken Oath Den beside a Broken
      // Oath Lair, and never a second Iron Wolf Lair fifty years after the first was stormed: the owner, archive N120.
      // Only when every band has had its lair does one that was broken come back, and it is told as that)
      const bandOf = (name: string): string => name.split(' ').slice(0, -1).join(' ');
      const had = (o.lairs ??= []), bands = new Set(had.map(bandOf));
      const fresh = NAMES.lairFirst.filter((x) => !bands.has(x));
      const standing = new Set(o.nodes.filter((x) => x.camp?.name).map((x) => bandOf(x.camp!.name!)));
      const fallen = NAMES.lairFirst.filter((x) => !standing.has(x));
      const band = rng.pick(fresh.length ? fresh : fallen.length ? fallen : NAMES.lairFirst);
      const lasts = NAMES.lairLast.filter((x) => !had.includes(`${band} ${x}`));
      n.camp.name = `${band} ${rng.pick(lasts.length ? lasts : NAMES.lairLast)}`;
      if (!fresh.length) n.camp.back = true;
      had.push(n.camp.name);
      note(o, 'stronghold', { kind: 'place', id: n.id }, null, n.id, Math.floor((o.day - n.camp.since) / YEAR_DAYS), { k: 'grown', name: n.camp.name, ...(n.camp.back ? { m: 1 } : {}) });
    }
    // a big camp may overrun a small settlement beside it: its people flee, and its ruins stay
    if (!friend && n.camp.size >= C.overrunAt && prey.tier === 1 && !prey.home && prey.people < n.camp.size * C.overrunTimes && rng.chance(C.overrunChance)) {
      note(o, 'overrun', { kind: 'place', id: n.id }, S(prey), prey.node, undefined, { k: 'grown', n: n.camp.size, m: Math.round(prey.people), y: Math.floor((o.day - n.camp.since) / YEAR_DAYS), ...(n.camp.name ? { name: n.camp.name } : {}) });
      abandon(o, prey, { k: 'bandits' }, true, n.camp.name ?? `the camp on the ${n.name}`);
      n.camp.size = Math.round(n.camp.size / 2);
      continue;
    }
    // ...until someone marches on it: far harder in rugged ground, and harder still against a stronghold.
    // WHO MAY MARCH (owner, archive N124: no stronghold four roads from a capital is "mathematically unkillable
    // forever"): any place within a few roads; a capital from farther off; and, on a stronghold that has stood a
    // generation, the capital of the kingdom it robs, from anywhere on the map. The other places of the marcher's
    // kingdom near the camp muster with it. And the longer a stronghold has stood, the more march on it (its wrath)
    const roads = roadsFrom(o, n.id), stood = Math.floor((o.day - n.camp.since) / YEAR_DAYS);
    const wrath = n.camp.name ? Math.min(L.wrathMost, 1 + L.wrathMore * Math.floor(stood / L.wrathYears)) : 1;
    const might = (s: Settlement): number => s.people * C.guard * (1 + RULES.war.barracks * count(s, 'barracks'));
    const robbed = settlementOf(o, o.factions[prey.faction]?.capital ?? null);
    let guard: Settlement | null = null, force = 0, with_ = 0, afar = false;
    for (const s of o.settlements) {
      const far = roads[s.node] > C.clearRoadsCapital;
      if (!(roads[s.node] <= C.clearRoads || (isCapital(o, s) && (!far || (wrath > 1 && s === robbed))))) continue;
      const others = s.faction === FREE ? [] : o.settlements.filter((x) => x !== s && x.faction === s.faction && roads[x.node] <= C.clearRoads);
      const f = (might(s) * (far ? RULES.war.farMarch : 1) + others.reduce((sum, x) => sum + might(x), 0) * C.muster) * wrath;
      if (f > force) { guard = s; force = f; with_ = others.length; afar = roads[s.node] > C.clearRoads; }
    }
    const needs = n.camp.size * C.clearTimes * (rugged(n) ? L.clear : 1) * (n.camp.name ? L.holdClear : 1);
    if (guard && force > needs && rng.chance(Math.min(1, C.clearChance * (n.camp.name ? L.holdChance : 1) * wrath))) { // (and a stronghold is not stormed lightly: it stands for a generation)
      // (THE PARTY'S OWN CAMP is not cleared by a sum: the soldiers march, and are met at its fire if its chief is there.
      // Phase 3, piece 5; src/sim/battle.ts, which then clears it by `stormCamp` or tells that it held)
      if (n.camp.own && !prerun && send.host(o, guard, n.id, { c: 'camp', ...(afar ? { far: 1 } : {}), ...(with_ ? { t: with_ } : {}) })) continue;
      stormCamp(o, n.id, guard, with_, afar); have--;
    }
  }
}

/** Numbers kept tidy and small, stores within what can be kept, and the chronicle within what a world remembers. */
function tidy(o: Overworld, desks: Desks): void {
  const d = dateOf(o.day);
  for (const s of o.settlements) {
    // (what earned a place its name fades with living memory: EPITHET.fade)
    if (d.season === 0 && d.year % EPITHET.fade === s.id % EPITHET.fade) for (const k of ['storms', 'stood', 'burnt', 'scars'] as const) { if (s[k]) s[k]!--; if (!s[k]) delete s[k]; }
    if (s.spared !== undefined && s.spared <= o.day) delete s.spared;
    if (s.freeUntil !== undefined && s.freeUntil <= o.day) delete s.freeUntil;
    if (s.alone !== undefined && o.day - s.alone >= RULES.loyalty.aloneYears * YEAR_DAYS) delete s.alone;
    if (s.lost && o.day - s.lost.day > RULES.grudgeYears * YEAR_DAYS) delete s.lost; // (a generation on, nobody marches to win it back)
    if (s.blows) { s.blows = s.blows.filter((x) => x > o.day - RULES.war.blowYears * YEAR_DAYS); if (!s.blows.length) delete s.blows; } // (an old blow is mended)
    s.people = Math.max(1, Math.round(s.people));
    // (what a place keeps: food, its storehouses; the rest, so many times what it wants: ECON.keep)
    const want = wantNow(o, s, desks);
    for (const g of GOODS) s.stores[g] = Math.max(0, Math.min(Math.round(keepOf(s, g, want[g])), Math.round(s.stores[g])));
    if (s.books) for (let i = 0; i < s.books.length; i++) s.books[i] = Math.round(s.books[i]) || 0; // (never a minus nought: a saved world must read back the same)
    marketNotes(o, s, want); // (a shortage that begins or ends is written down)
    s.loyalty = Math.round(Math.max(0, Math.min(1, s.loyalty)) * 1000) / 1000;
  }
  for (const n of o.nodes) { if (n.camp) n.camp.size = Math.round(n.camp.size); if (n.quiet !== undefined && n.quiet <= o.day) delete n.quiet; }
  for (const f of o.feuds) f.tension = Math.round(f.tension * 10000) / 10000;
  closeBooks(o);
  prune(o);
  tidyFactions(o); // (after the chronicle is cut: a fallen kingdom nothing speaks of any more leaves the list)
}
/** The owner's rule B5: the chronicle keeps the newest of its big facts and of its small ones, and no more. */
export function prune(o: Overworld): void {
  let big = 0, small = 0;
  for (const f of o.chronicle) if (isBig(f)) big++; else small++;
  if (big > CHRONICLE.big || small > CHRONICLE.small) {
    let dropBig = Math.max(0, big - CHRONICLE.big), dropSmall = Math.max(0, small - CHRONICLE.small);
    // (the oldest go first; but how a place that still stands was founded is never forgotten, nor which place is home)
    const standing = new Set(o.settlements.map((s) => s.id));
    const kept = (f: Fact): boolean => f.what === 'home' || (f.what === 'founded' && f.who !== null && standing.has(f.who.id));
    o.chronicle = o.chronicle.filter((f) => { if (isBig(f)) { if (dropBig > 0 && !kept(f)) { dropBig--; return false; } } else if (dropSmall > 0) { dropSmall--; return false; } return true; });
  }
  if (o.gone.length > CHRONICLE.gone) o.gone = o.gone.slice(-CHRONICLE.gone);
  if (o.lairs && o.lairs.length > CHRONICLE.lairs) o.lairs = o.lairs.slice(-CHRONICLE.lairs); // (over thousands of years the strongholds' names would be a list without end)
}
