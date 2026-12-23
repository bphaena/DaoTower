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
//   found     a full village or more sends settlers to the best free place beside it
//   feud      the two kingdoms grow tense where they touch, and tension becomes war; an old war may end in a truce
//   raids     in a war, each kingdom raids across the border: stores are looted, Town Halls broken, small places taken
//   camps     bandits make camps in wild places beside settlements when times are hard, rob them, and are cleared
//
// Every die is thrown from the world's seed and the number of the season (`seasonDice`), so the same world on the
// same day is always the same world: one can be made again from its seed and its date (src/sim/worlds.ts).

import { BUILDINGS, CHRONICLE, GOODS, NAMES, RULES, TIERS, TIER_MAX, WORLDGEN, YEAR_DAYS, type BuildingId, type Good } from '../data/overworld';
import { dateOf, seasonCount } from './clock';
import { BANDITS, FREE, isBig, KINGDOM_A, KINGDOM_B, atWar, enemies, headsOf, holdingsOf, roadsFrom, roadsOf, settlementAt, settlementOf, type Fact, type FactKind, type MapNode, type Overworld, type Ref, type Settlement } from './overworld';
import { Rng } from './rng';

// ------------------------------------------------------------------ small things
const S = (s: Settlement): Ref => ({ kind: 'settlement', id: s.id });
const F = (id: number): Ref => ({ kind: 'faction', id });
/** Write a fact into the chronicle: who did what to whom, where, today. */
export function note(o: Overworld, what: FactKind, who: Ref | null, whom: Ref | null, where: number | null, n?: number): void {
  o.chronicle.push(n === undefined ? { day: Math.floor(o.day), what, who, whom, where } : { day: Math.floor(o.day), what, who, whom, where, n });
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
const isKingdom = (f: number): boolean => f === KINGDOM_A || f === KINGDOM_B;
/** The settlements at the other end of a place's roads. */
const neighbours = (o: Overworld, node: number): Settlement[] => roadsOf(o, node).map((r) => settlementAt(o, r.to)).filter((n): n is Settlement => !!n);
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
export function withinReach(o: Overworld, a: Settlement, roads: number, want: (n: Settlement) => boolean): Settlement[] {
  const out: Settlement[] = [], seen = new Set<number>([a.node]);
  let edge = [a.node];
  for (let step = 0; step < roads && edge.length; step++) {
    const next: number[] = [];
    for (const at of edge) for (const r of roadsOf(o, at)) {
      if (seen.has(r.to)) continue;
      seen.add(r.to);
      const n = settlementAt(o, r.to);
      if (!n || n.faction === a.faction) next.push(r.to);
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
function ruin(o: Overworld, s: Settlement, why: 'abandoned' | 'sacked' | 'taken'): void {
  const list = o.nodes[s.node].ruins;
  list.push({ name: s.name, day: Math.floor(o.day), why });
  while (list.length > RULES.ruinsKept) list.shift();
}

// ------------------------------------------------------------------ the season
/** One season of the world's rules. `prerun`: the world's history is being made (capitals cannot die, a war is sparked: WORLDGEN). */
export function tickSeason(o: Overworld, prerun = false): void {
  const rng = seasonDice(o), season = dateOf(o.day).season;
  const aided = new Set<number>();
  make(o, season, rng);
  feed(o, aided);
  eat(o);
  tribute(o);
  build(o);
  grow(o);
  decline(o, prerun);
  loyalty(o, rng, aided, prerun);
  found(o, rng);
  feud(o, rng, prerun);
  if (atWar(o)) raids(o, rng, prerun, season);
  camps(o, rng, season);
  tidy(o);
}

function make(o: Overworld, season: number, rng: Rng): void {
  const year = dateOf(o.day).year, dry = droughtYear(o, year);
  if (dry && season === 0) note(o, 'drought', null, null, null, year);
  for (const s of o.settlements) {
    const harvest = RULES.seasonFood[season] * rng.range(RULES.harvest[0], RULES.harvest[1]) * (dry ? RULES.drought.food : 1);
    for (const g of GOODS) s.stores[g] += madeOf(o, s, g) * (g === 'food' ? harvest : 1);
  }
}

function feed(o: Overworld, aided: Set<number>): void {
  for (const s of o.settlements) {
    let short = foodNeed(s) - s.stores.food;
    if (short <= 0) continue;
    const givers = neighbours(o, s.node).filter((n) => !enemies(o, n.faction, s.faction))
      .map((n) => ({ n, spare: n.stores.food - foodNeed(n) * RULES.reserve })).filter((x) => x.spare > 0)
      .sort((a, b) => b.spare - a.spare || a.n.id - b.n.id);
    for (const { n, spare } of givers) {
      if (short <= 0) break;
      let give = Math.min(spare, short);
      if (n.id === s.liege || s.id === n.liege) { if (n.id === s.liege) aided.add(s.id); } // (a liege feeds its vassal, and a vassal its liege, for nothing)
      else {
        const purse = s.stores.ore + s.stores.wood + s.stores.lux;
        give = Math.min(give, purse * RULES.barter);
        if (give <= 0) continue;
        const cost = give / RULES.barter;
        for (const g of ['ore', 'wood', 'lux'] as Good[]) { const part = (s.stores[g] / purse) * cost; s.stores[g] -= part; n.stores[g] += part; }
      }
      n.stores.food -= give; s.stores.food += give; short -= give;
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
    aided.add(s.id);
  }
}

function eat(o: Overworld): void {
  for (const s of o.settlements) {
    const need = foodNeed(s);
    if (s.stores.food >= need) { s.stores.food -= need; s.hungry = 0; continue; }
    const missing = 1 - s.stores.food / Math.max(1, need);
    s.stores.food = 0;
    s.people -= s.people * RULES.starve * missing;
    s.hungry++;
    if (s.hungry === RULES.famineAt) note(o, 'famine', S(s), null, s.node);
  }
  // and they use up tools, firewood and comforts, of what there is
  for (const s of o.settlements) for (const g of GOODS) if (RULES.use[g] > 0) s.stores[g] = Math.max(0, s.stores[g] - s.people * RULES.use[g]);
}

function tribute(o: Overworld): void {
  for (const s of o.settlements) {
    const liege = settlementOf(o, s.liege);
    if (!liege || liege.faction !== s.faction || s.hungry > 0) continue;
    const food = (s.stores.food - foodNeed(s) * RULES.reserve) * RULES.tribute;
    if (food > 0) { s.stores.food -= food; liege.stores.food += food; }
    for (const g of ['ore', 'wood', 'lux'] as Good[]) { const part = s.stores[g] * RULES.tribute; s.stores[g] -= part; liege.stores[g] += part; }
  }
}

/** Is an enemy settlement within an army's reach of this one, or a bandit camp beside it? */
const threatened = (o: Overworld, s: Settlement): boolean => roadsOf(o, s.node).some((r) => !!o.nodes[r.to].camp) || withinReach(o, s, RULES.war.reach, (n) => enemies(o, n.faction, s.faction)).length > 0;
/** What a settlement would build next in a free slot. */
export function nextBuilding(o: Overworld, s: Settlement): BuildingId {
  const rich = o.nodes[s.node].rich;
  if (threatened(o, s)) {
    if (count(s, 'wall') < (s.tier >= 3 ? 2 : 1)) return 'wall';
    if (s.tier >= 2 && count(s, 'barracks') < 1) return 'barracks';
  }
  if ((s.hungry > 0 || madeOf(o, s, 'food') < foodNeed(s) * 1.15) && count(s, 'farm') < 4) return 'farm';
  if (s.tier >= 2 && s.buildings.length >= 2 && count(s, 'granary') < 1) return 'granary';
  if (s.tier >= 3 && count(s, 'market') < 1) return 'market';
  let best: Good = 'food', worth = -1;
  for (const g of GOODS) { const v = rich[g] / (1 + count(s, MAKER[g])); if (v > worth) { worth = v; best = g; } }
  return MAKER[best];
}
function build(o: Overworld): void {
  for (const s of o.settlements) {
    if (!s.hall) {
      const wood = RULES.repair.wood * s.tier, ore = RULES.repair.ore * s.tier;
      if (s.spared === undefined && s.hungry === 0 && s.stores.wood >= wood && s.stores.ore >= ore) { s.stores.wood -= wood; s.stores.ore -= ore; s.hall = true; note(o, 'rebuilt', S(s), null, s.node); }
      continue;
    }
    if (s.buildings.length >= TIERS[s.tier].slots) continue;
    const b = nextBuilding(o, s), cost = BUILDINGS[b];
    if (s.stores.wood < cost.wood || s.stores.ore < cost.ore) continue;
    s.stores.wood -= cost.wood; s.stores.ore -= cost.ore;
    s.buildings.push(b);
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
    note(o, 'grew', S(s), null, s.node, s.tier);
  }
}

/** A settlement is no more: its people are gone, and its ruins stay. */
function abandon(o: Overworld, s: Settlement, told = false): void {
  o.settlements = o.settlements.filter((x) => x !== s);
  o.gone.push({ id: s.id, name: s.name, node: s.node, day: Math.floor(o.day) });
  ruin(o, s, 'abandoned');
  if (!told) note(o, 'abandoned', S(s), null, s.node);
  for (const v of o.settlements) if (v.liege === s.id) v.liege = s.liege;
  if (isCapital(o, s)) loseCapital(o, s.faction);
}
/** A kingdom has lost its capital: its biggest settlement is crowned, or, with none left, the kingdom falls. */
function loseCapital(o: Overworld, faction: number): void {
  const left = holdingsOf(o, faction).sort((a, b) => b.people - a.people || a.id - b.id);
  if (left.length) {
    const c = left[0];
    o.factions[faction].capital = c.id; c.liege = null; c.loyalty = 1;
    note(o, 'crowned', S(c), F(faction), c.node);
    return;
  }
  o.factions[faction].capital = null;
  note(o, 'fell', F(faction), null, null);
  if (atWar(o)) { o.warSince = null; o.tension = 0; }
}
function decline(o: Overworld, prerun: boolean): void {
  for (const s of [...o.settlements]) {
    const safe = prerun && isCapital(o, s); // (in a world's pre-run a capital cannot die: the owner's rule B4)
    const floor = safe ? WORLDGEN.capitalFloor : 1;
    if (s.tier > floor && s.people < TIERS[s.tier].needs.people * RULES.shrinkBelow) {
      s.tier--;
      s.buildings.length = Math.min(s.buildings.length, TIERS[s.tier].slots);
      note(o, 'shrank', S(s), null, s.node, s.tier);
    }
    if (s.people >= RULES.abandonBelow) continue;
    if (safe || s.home) s.people = RULES.abandonBelow; // (the home village is never abandoned altogether: Fable's pick, the plan's piece 2)
    else abandon(o, s);
  }
}

function loyalty(o: Overworld, rng: Rng, aided: Set<number>, prerun: boolean): void {
  const L = RULES.loyalty;
  for (const k of [KINGDOM_A, KINGDOM_B]) {
    const cap = settlementOf(o, o.factions[k].capital);
    if (!cap) { for (const s of holdingsOf(o, k)) { s.faction = FREE; s.liege = null; } continue; } // (a fallen kingdom's places are free)
    const roads = roadsFrom(o, cap.node);
    cap.liege = null; cap.loyalty = 1;
    for (const s of holdingsOf(o, k)) {
      if (s === cap) continue;
      const liege = settlementOf(o, s.liege);
      if (!liege || liege.faction !== k) s.liege = cap.id;
      const far = Number.isFinite(roads[s.node]) ? Math.max(0, roads[s.node] - 1) : 6;
      const aim = L.base - L.perRoad * far - (atWar(o) ? L.war : 0) - (s.hungry > 0 ? L.hungry : 0) - (s.hall ? 0 : L.broken) + (aided.has(s.id) ? L.aided : 0) + L.market * count(s, 'market');
      s.loyalty += (Math.max(0, Math.min(1, aim)) - s.loyalty) * L.drift;
      if (s.loyalty < L.breakBelow && rng.chance(L.breakChance)) breakAway(o, s, k);
    }
  }
  // the free: a free settlement beside a far bigger town of a kingdom may swear to it (never in the middle of a pre-run's last war: borders stand as they are handed over)
  for (const s of holdingsOf(o, FREE)) {
    const lord = settlementOf(o, s.liege);
    if (lord && lord.faction === FREE) continue; // (it follows a free settlement)
    s.liege = null; s.loyalty = 1;
    if (s.home && prerun) continue;
    const great = neighbours(o, s.node).filter((n) => isKingdom(n.faction) && n.tier >= RULES.swear.tier && n.people >= s.people * RULES.swear.times).sort((a, b) => b.people - a.people || a.id - b.id)[0];
    if (!great || !rng.chance(RULES.swear.chance)) continue;
    join(o, s, great.faction, great.id, RULES.loyalty.start);
    note(o, 'swore', S(s), S(great), s.node);
  }
}
/** A settlement and all that answer to it change faction. */
function join(o: Overworld, s: Settlement, faction: number, liege: number | null, loyal: number): void {
  const old = s.faction;
  s.faction = faction; s.liege = liege; s.loyalty = loyal;
  const follow = (lord: Settlement): void => { for (const v of o.settlements) if (v.liege === lord.id && v.faction === old && v !== s) { v.faction = faction; v.loyalty = loyal; follow(v); } };
  follow(s);
}
function breakAway(o: Overworld, s: Settlement, from: number): void {
  join(o, s, FREE, null, 1);
  note(o, 'broke', S(s), F(from), s.node);
}

function found(o: Overworld, rng: Rng): void {
  const R = RULES.found;
  for (const s of [...o.settlements]) {
    if (s.tier < R.tier || s.hungry > 0 || s.people < peopleCap(o, s) * R.full) continue;
    if (s.stores.food < foodNeed(s) * RULES.reserve + R.food || s.stores.wood < R.wood) continue;
    if (!rng.chance(R.chance)) continue;
    if (!isKingdom(s.faction)) continue; // (the free do not send out settlers: they are places that broke away, and the home village)
    { const cap = settlementOf(o, o.factions[s.faction].capital); if (holdingsOf(o, s.faction).length >= R.holdBase + R.holdPerTier * (cap?.tier ?? 1)) continue; }
    const free = roadsOf(o, s.node).map((r) => o.nodes[r.to]).filter((n) => !settlementAt(o, n.id) && !n.camp).sort((a, b) => landWorth(b) - landWorth(a) || a.id - b.id);
    if (!free.length) continue;
    const child = addSettlement(o, free[0].id, freshName(o, rng), s.faction, s.faction === FREE ? (s.liege ?? s.id) : s.id, 1, R.people, { food: R.food, wood: R.wood });
    s.people -= R.people; s.stores.food -= R.food; s.stores.wood -= R.wood;
    note(o, 'founded', S(child), S(s), child.node);
  }
}

/** How the two kingdoms touch: roads that join a settlement of each, and belt places both can reach. */
export function borders(o: Overworld): { contact: number; near: number; belt: number } {
  const sides = o.nodes.map(() => -1);
  for (const s of o.settlements) sides[s.node] = s.faction;
  const side = (node: number): number => sides[node];
  let contact = 0, near = 0, belt = 0;
  for (const e of o.edges) { const a = side(e.a), b = side(e.b); if ((a === KINGDOM_A && b === KINGDOM_B) || (a === KINGDOM_B && b === KINGDOM_A)) contact++; }
  // within two roads of a place: on it, beside it, or beside a place beside it
  const reach = (k: number, n: MapNode): boolean => side(n.id) === k || roadsOf(o, n.id).some((r) => side(r.to) === k || roadsOf(o, r.to).some((r2) => side(r2.to) === k));
  for (const n of o.nodes) {
    if (n.belt && reach(KINGDOM_A, n) && reach(KINGDOM_B, n)) belt++;
    if (side(n.id) < 0 && roadsOf(o, n.id).some((r) => side(r.to) === KINGDOM_A) && roadsOf(o, n.id).some((r) => side(r.to) === KINGDOM_B)) near++; // (a wild place with a settlement of each beside it)
  }
  return { contact, near, belt };
}
function feud(o: Overworld, rng: Rng, prerun: boolean): void {
  if (o.factions[KINGDOM_A].capital === null || o.factions[KINGDOM_B].capital === null) { o.warSince = null; o.tension = 0; return; }
  const T = RULES.tension, year = dateOf(o.day).year;
  if (!atWar(o)) {
    const b = borders(o);
    o.tension = Math.max(0, Math.min(1, o.tension + T.rivalry + b.contact * T.contact + b.near * T.near + b.belt * T.belt));
    if (prerun && year >= WORLDGEN.sparkYear) o.tension = 1; // (the owner's rule B4: a war sparked by about year 180 if peace holds)
    if (o.tension < 1) return;
    o.warSince = Math.floor(o.day); o.wars++;
    const first = headsOf(o, KINGDOM_A) >= headsOf(o, KINGDOM_B) ? KINGDOM_A : KINGDOM_B; // (the stronger declares)
    note(o, 'war', F(first), F(first === KINGDOM_A ? KINGDOM_B : KINGDOM_A), null, o.wars);
    return;
  }
  const W = RULES.war, age = (o.day - o.warSince!) / YEAR_DAYS;
  if (age < W.truceAfterYears || (prerun && year >= WORLDGEN.minYears - W.truceAfterYears) || !rng.chance(W.truceChance)) return; // (a pre-run's last war is handed over still on)
  o.warSince = null; o.tension = T.truce;
  note(o, 'truce', F(KINGDOM_A), F(KINGDOM_B), null, o.wars);
}

/** The enemy settlements a settlement can march on (one that was sacked or taken lately is left alone). */
const targetsOf = (o: Overworld, a: Settlement): Settlement[] => withinReach(o, a, RULES.war.reach, (n) => enemies(o, n.faction, a.faction) && !(n.spared !== undefined && n.spared > o.day));
function raids(o: Overworld, rng: Rng, prerun: boolean, season: number): void {
  const W = RULES.war;
  if (season !== W.campaign) return; // (armies march in summer)
  const spare = Math.floor(o.day) + W.spareYears * YEAR_DAYS;
  const order = dateOf(o.day).year % 2 === 0 ? [KINGDOM_A, KINGDOM_B] : [KINGDOM_B, KINGDOM_A];
  for (const k of order) {
    if (!atWar(o)) return;
    const tries = W.raidsBase + Math.floor(holdingsOf(o, k).length / W.raidsPer);
    for (let t = 0; t < tries; t++) {
      const ready = holdingsOf(o, k).filter((s) => s.people >= 60 && targetsOf(o, s).length > 0);
      if (!ready.length) break;
      const a = rng.weighted(ready, (s) => s.people), d = rng.pick(targetsOf(o, a));
      const attack = a.people * W.march * (1 + W.barracks * count(a, 'barracks')) * rng.range(W.luck[0], W.luck[1]);
      const defence = d.people * W.march * (1 + W.wall * count(d, 'wall')) * W.homeGround * (d.hall ? 1 : RULES.brokenHall) * rng.range(0.8, 1.2);
      const ratio = attack / Math.max(1, defence);
      if (ratio < W.raid) { a.people *= 1 - W.lossRepelled; continue; }
      const safe = prerun && isCapital(o, d); // (in the pre-run a capital is raided, never broken below its floor or taken)
      for (const g of GOODS) { const loot = d.stores[g] * W.loot; d.stores[g] -= loot; a.stores[g] += loot; }
      const takes = !safe && ((ratio >= W.take && d.tier <= W.takeTier) || (ratio >= W.sack && d.tier === 1));
      if (takes) {
        const from = d.faction, wasCapital = isCapital(o, d);
        d.people *= 1 - W.lossRaided;
        for (const v of o.settlements) if (v.liege === d.id) v.liege = null; // (those that answered to it answer to their capital again: loyalty() sets it)
        d.faction = k; d.liege = a.id; d.loyalty = RULES.loyalty.taken; d.hungry = 0; d.spared = spare;
        note(o, 'took', S(a), S(d), d.node, from);
        if (wasCapital) loseCapital(o, from);
      } else if (ratio >= W.sack && d.tier > (safe ? WORLDGEN.capitalFloor : 1)) {
        ruin(o, d, 'sacked');
        d.people *= 1 - W.lossSacked; d.hall = false; d.tier--; d.spared = spare;
        d.buildings.length = Math.min(d.buildings.length, TIERS[d.tier].slots);
        note(o, 'sacked', S(a), S(d), d.node, d.tier);
      } else {
        d.people *= 1 - W.lossRaided;
        note(o, 'raided', S(a), S(d), d.node);
      }
    }
  }
}

function camps(o: Overworld, rng: Rng, season: number): void {
  const C = RULES.camp;
  let have = o.nodes.reduce((n, x) => n + (x.camp ? 1 : 0), 0);
  for (const n of o.nodes) {
    const near = neighbours(o, n.id);
    if (!n.camp) {
      if (settlementAt(o, n.id) || !near.length || have >= C.most) continue;
      const hard = near.filter((s) => s.hungry > 0).length * C.hungry + (atWar(o) ? C.war : 0);
      if (!rng.chance(C.chance * (1 + hard))) continue;
      n.camp = { since: Math.floor(o.day), size: C.start }; have++;
      note(o, 'camp', null, null, n.id);
      continue;
    }
    if (settlementAt(o, n.id)) { n.camp = null; have--; continue; } // (a settlement stands here now)
    if (!near.length) { n.camp.size -= C.grow * 2; if (n.camp.size <= 0) { n.camp = null; have--; } continue; } // (nobody left to rob: the camp withers)
    // it robs the weakest place beside it...
    const prey = [...near].sort((a, b) => a.people - b.people || a.id - b.id)[0];
    for (const g of ['food', 'lux'] as Good[]) prey.stores[g] -= Math.min(prey.stores[g] * C.rob, n.camp.size * 2);
    if (season === 2) note(o, 'robbed', { kind: 'place', id: n.id }, S(prey), n.id); // (told once a year, after the harvest)
    n.camp.size = Math.min(C.max, n.camp.size + C.grow);
    // ...until a strong place beside it marches on it
    // a big camp may overrun a small settlement beside it: its people flee, and its ruins stay
    if (n.camp.size >= C.overrunAt && prey.tier === 1 && !prey.home && prey.people < n.camp.size * C.overrunTimes && rng.chance(C.overrunChance)) {
      note(o, 'overrun', { kind: 'place', id: n.id }, S(prey), prey.node);
      abandon(o, prey, true);
      n.camp.size = Math.round(n.camp.size / 2);
      continue;
    }
    const roads = roadsFrom(o, n.id);
    const guard = o.settlements.filter((s) => roads[s.node] <= C.clearRoads).sort((a, b) => b.people - a.people || a.id - b.id)[0];
    if (guard.people * C.guard * (1 + RULES.war.barracks * count(guard, 'barracks')) > n.camp.size * C.clearTimes && rng.chance(C.clearChance)) {
      n.camp = null; have--;
      note(o, 'cleared', S(guard), null, n.id);
    }
  }
}

/** Numbers kept tidy and small, stores within what can be kept, and the chronicle within what a world remembers. */
function tidy(o: Overworld): void {
  for (const s of o.settlements) {
    if (s.spared !== undefined && s.spared <= o.day) delete s.spared;
    s.people = Math.max(1, Math.round(s.people));
    const keep = (g: Good): number => RULES.storeFlat + s.people * (g === 'food' ? RULES.storeFood + RULES.granaryFood * count(s, 'granary') : RULES.storeOther);
    for (const g of GOODS) s.stores[g] = Math.max(0, Math.min(Math.round(keep(g)), Math.round(s.stores[g])));
    s.loyalty = Math.round(Math.max(0, Math.min(1, s.loyalty)) * 1000) / 1000;
  }
  for (const n of o.nodes) if (n.camp) n.camp.size = Math.round(n.camp.size);
  o.tension = Math.round(o.tension * 10000) / 10000;
  prune(o);
}
/** The owner's rule B5: the chronicle keeps the newest of its big facts and of its small ones, and no more. */
export function prune(o: Overworld): void {
  let big = 0, small = 0;
  for (const f of o.chronicle) if (isBig(f)) big++; else small++;
  if (big > CHRONICLE.big || small > CHRONICLE.small) {
    let dropBig = Math.max(0, big - CHRONICLE.big), dropSmall = Math.max(0, small - CHRONICLE.small);
    // (the oldest go first; but how a place that still stands was founded is never forgotten, nor where the tower stands)
    const standing = new Set(o.settlements.map((s) => s.id));
    const kept = (f: Fact): boolean => f.what === 'home' || (f.what === 'founded' && f.who !== null && standing.has(f.who.id));
    o.chronicle = o.chronicle.filter((f) => { if (isBig(f)) { if (dropBig > 0 && !kept(f)) { dropBig--; return false; } } else if (dropSmall > 0) { dropSmall--; return false; } return true; });
  }
  if (o.gone.length > CHRONICLE.gone) o.gone = o.gone.slice(-CHRONICLE.gone);
}
