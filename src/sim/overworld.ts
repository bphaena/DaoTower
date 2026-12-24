// THE OVERWORLD'S GRAPH: the shape of a world's lasting state, and the roads between its places (Phase 1 of the
// overworld, piece 2). With the clock (src/sim/clock.ts) this is the lowest layer (the owner's standing rule A5): it
// knows what a place, a road, a settlement, a faction and a fact ARE, and nothing of what they do. What they do each
// season is src/sim/settlements.ts; how a world comes to be is src/sim/worldgen.ts.
//
// THE OWNER'S RULES KEPT HERE (archive N111). A3: about 24 places on a graph, apart from every tile map; only the
// place the party stands in is ever drawn (piece 4), and everything else lives and moves here. A2: all of it is plain
// JSON kept with the world (`World.overworld`), nothing of it on a `Floor`. A4: a settlement, a camp, and later a
// named person, is one and the same thing on and off the screen, known by its id.

import type { BuildingId, Good, GroundId, MarkKind } from '../data/overworld';

/** A place on the map. With no settlement in it, it is wild. */
export interface MapNode {
  id: number; // its place in `Overworld.nodes`
  name: string; // of the ground itself ("Grey Fen"): a settlement there has a name of its own
  ground: GroundId;
  x: number; y: number; // where it sits on the world map (map units)
  rich: Record<Good, number>; // how rich it is in each good (1 = rich)
  belt: boolean; // one of the rich places between the two kingdoms
  camp: Camp | null; // a bandit camp, in a wild place
  ruins: Ruin[]; // what once stood here, the newest last
  mark?: Landmark; // a landmark of the cultivation world on this place (owner, archive N119): a tag, with no map of its own yet
  quiet?: number; // after a settlement here was abandoned: the day until which nobody settles its ruins (RULES.ruin)
}
/** A landmark: a spirit vein, a peak, a monsters' deep, an ancient temple, or the seat of a small sect or clan (LANDMARKS). */
export interface Landmark { kind: MarkKind; name: string }
/** A road between two places, with its length in days on foot. */
export interface Edge { a: number; b: number; days: number }
export interface Camp { since: number; size: number; name?: string; back?: true } // since: the day it appeared; size: how many bandits; name: it has stood long enough to be a stronghold with a name; back: the band had a lair before, which was stormed, and has come back
export interface Ruin { name: string; day: number; why: 'abandoned' | 'sacked' | 'taken'; by?: string; cause?: WhyKind } // by: who did it, by the name they had then (a settlement, or a bandit stronghold); cause: why a place was abandoned

/** People living in a place, around a Town Hall. Tier 1 Settlement, 2 Village, 3 Town, 4 City (TIERS). */
export interface Settlement {
  id: number; // never used twice in one world
  node: number;
  name: string;
  tier: number;
  faction: number; // its place in `Overworld.factions`
  liege: number | null; // the settlement it answers to (a capital and a free settlement answer to none)
  people: number;
  stores: Record<Good, number>;
  hall: boolean; // is its Town Hall standing (a broken one is mended in time)
  buildings: BuildingId[]; // what stands in its building slots, in the order built
  loyalty: number; // to its liege, 0 to 1
  founded: number; // the day
  hungry: number; // seasons in a row without enough food
  spared?: number; // after it was struck, sacked or taken: the day until which armies leave it alone
  blows?: number[]; // the days its Town Hall was struck, of late (RULES.war.blowYears): at RULES.war.blows of them it falls (owner, archive N117)
  lost?: { from: number; day: number }; // it changed hands (taken by force, or it went over): the faction that had it, and the day (gone when that faction has it back)
  freeUntil?: number; // it broke away to stand alone: the day until which it swears itself to nobody (RULES.free)
  alone?: number; // the day it was struck with no help from its liege or capital: it weighs on its loyalty for some years
  storms?: number; // how often it has been stormed in all (struck, felled or taken), and
  stood?: number; // how often it threw an army back: together its earned name (`epithetOf`, src/sim/inspect.ts)
  home?: true; // the home village: where a new life begins, out of the way (owner, archive N117). The Tower is a place of its own (N120)
}
export interface Faction {
  id: number;
  kind: 'kingdom' | 'free' | 'bandits';
  name: string;
  color: number;
  capital: number | null; // a kingdom's capital (a settlement's id); null once a kingdom has fallen
}
/** The ids of the factions every world has. */
export const KINGDOM_A = 0, KINGDOM_B = 1, FREE = 2, BANDITS = 3;

/**
 * A FACT: who did what to whom, where, when. The chronicle is a list of these, and later phases use the same shape
 * for what people know and say (the plan, piece 2). The words are made from it when it is shown (src/sim/inspect.ts),
 * never stored.
 */
export type FactKind =
  | 'founded' // who: the new settlement; whom: the settlement that sent its settlers (or nobody)
  | 'grew' | 'shrank' // who: the settlement; n: its new tier
  | 'abandoned' // who: the settlement
  | 'war' | 'truce' // who and whom: the two factions
  | 'held' // who: the settlement that threw an army back; whom: the attacker. why: relief (s: who came), its walls, or its numbers
  | 'defected' // who: the settlement; whom: the settlement of the other kingdom it now answers to; n: the faction it left
  | 'stronghold' // a bandit camp has stood long enough to be a stronghold with a name; where
  | 'blight' // a blight on the fields, for some years; where: the place it began
  | 'awakening' // the beasts of a monsters' deep come out; where: the deep; n: the settlements they emptied
  | 'tide' // a tide of beasts pours out of the Tower; where: the Tower; n: the settlements it emptied
  | 'raided' | 'struck' | 'sacked' | 'took' // who: the attacking settlement; whom: the one attacked. struck: a blow to its Town Hall, n: how many now; sacked: the blow that fells it, n: its new tier; took: n: the faction it was taken from
  | 'broke' // who: the settlement; whom: the faction it left
  | 'swore' // who: the settlement; whom: the settlement it swore to
  | 'famine' // who: the settlement
  | 'drought' // a year of bad harvests, everywhere
  | 'rebuilt' // who: the settlement (its Town Hall)
  | 'camp' // bandits made a camp; where
  | 'robbed' // who: the camp's place; whom: the settlement
  | 'cleared' // who: the settlement that cleared a camp; where: the camp; n: the years it had stood (a stronghold: why.name, and it is one of the big facts)
  | 'overrun' // who: the camp's place; whom: the settlement the bandits overran (it is abandoned)
  | 'crowned' // who: the new capital; whom: its kingdom
  | 'fell' // who: the kingdom
  | 'home'; // who: the home village
export interface Ref { kind: 'settlement' | 'faction' | 'place'; id: number } // (later: a named person)
/**
 * WHY a thing happened (owner, archive N117: "it's hard to judge it by reading a list of WHAT happened with zero on WHY").
 * The rules know the reason at the moment they act, and write it down with the fact: `k` says which reason, the rest
 * is whatever its sentence needs (settlements `s` and `t`, a place `at`, a good `g`, numbers `n` and `m`, a year `y`, a
 * second reason `k2`). The sentence is made in src/sim/inspect.ts (`whyWords`).
 */
export type WhyKind =
  | 'full' | 'tribute' | 'land' // a place sends settlers because it is full; a place grows on its vassals' tribute, or on its own ground
  | 'drought' | 'blight' | 'bandits' | 'looted' | 'poor' | 'harvest' // why people went hungry
  | 'monsters' | 'tide' // why a place was emptied: the beasts of a monsters' deep; a beast tide from the Tower
  | 'vein' // a spirit vein: a cause of tension, the reason for a march, the reason settlers came
  | 'defect' // a cause of tension: a place that went over to the other kingdom
  | 'alone' // what weighed on a vassal: it was attacked and no help came
  | 'relief' | 'walls' | 'numbers' // why a defence held
  | 'war' | 'dwindled' // why a place shrank that was not hungry
  | 'border' | 'belt' | 'near' | 'rivalry' // what set the two kingdoms against each other
  | 'tired' // why a war ended
  | 'back' | 'finish' | 'rich' | 'weak' | 'reach' // why an army chose this place
  | 'taken' | 'far' | 'hungry' | 'broken' // why a vassal broke away
  | 'shelter' // why a free place swore itself to a kingdom
  | 'hunger' | 'quiet' | 'grown'; // why bandits came, and how they overran a place
export interface Why { k: WhyKind; k2?: WhyKind; s?: number; t?: number; x?: number; at?: number; g?: Good; n?: number; m?: number; y?: number; parts?: [WhyKind, number][]; name?: string; far?: 1; alone?: 1 } // name: a war's own name, given from its greatest cause when it is declared // parts: a war's causes, each with its share in percent, the greatest first
export interface Fact { day: number; what: FactKind; who: Ref | null; whom: Ref | null; where: number | null; n?: number; why?: Why }
/** The facts that shaped the world; the rest are small and are forgotten sooner (CHRONICLE). */
export const BIG_FACTS: FactKind[] = ['founded', 'grew', 'shrank', 'abandoned', 'overrun', 'war', 'truce', 'struck', 'sacked', 'took', 'defected', 'stronghold', 'blight', 'awakening', 'tide', 'broke', 'swore', 'crowned', 'fell', 'home'];
/** Is this one of the facts that shaped the world? (A place growing into a village is a small thing; into a town or a city, a big one.) */
export const isBig = (f: Fact): boolean => (f.what === 'held' ? f.why?.k === 'relief' : f.what === 'cleared' ? !!f.why?.name : BIG_FACTS.includes(f.what) && !(f.what === 'grew' && (f.n ?? 0) < 3)); // (a defence is told with the big things when a relief army won it; a camp cleared, when it was a stronghold with a name: owner, archive N120)
/** A settlement that is no more: its name, for as long as the chronicle speaks of it. */
export interface Gone { id: number; name: string; node: number; day: number }

/**
 * A WORLD'S LASTING STATE: everything about the overworld that is not one life's. It is kept with the world, by the
 * world's seed, and outlives a life (owner, 2026-12-23, archive N104: "a world keeps its history across lives").
 * Plain JSON, saved whole (src/sim/save.ts).
 */
export interface Overworld {
  seed: number; // the world it belongs to (Run.seed)
  day: number; // the clock: days since the first day of year 1, with a fraction (src/sim/clock.ts)
  made: number; // the version of worldgen that made it (WORLDGEN.version)
  born: number; // the day its pre-run ended: the first day anyone could live in it
  nodes: MapNode[];
  edges: Edge[];
  settlements: Settlement[]; // the living ones
  factions: Faction[];
  tension: number; // between the two kingdoms, 0 to 1: at 1 it is war. Never a die: it is the sum of `grudge`
  warName?: string; // the name of the war now on (`Why.name` of its declaration)
  blight?: { at: number; until: number }; // a blight on the fields: the place it began, and the day it ends
  grudge?: Partial<Record<WhyKind, number>>; // what the tension is made of, since the last truce: how much each cause has added (owner, archive N118: "WHY are they tense?")
  warSince: number | null; // the day the war now on began
  wars: number; // how many wars there have been
  home: number; // the place of the home village
  lairs?: string[]; // every name a bandit stronghold of this world has had: none is given twice (owner, archive N120)
  chronicle: Fact[]; // oldest first
  gone: Gone[];
  nextId: number;
}

/** A world a save remembers only by its seed and its date: it is made again from them (src/sim/worlds.ts). */
export interface WorldStub { seed: number; day: number }
export type ShelvedWorld = Overworld | WorldStub;

// ------------------------------------------------------------------ reading the graph
// (Which settlement stands on a place is asked thousands of times a season: the answer is remembered beside the
// list of settlements for as long as that list is the same list of the same length. A settlement never moves.)
const standing = new WeakMap<Settlement[], { n: number; at: Map<number, Settlement> }>();
export function settlementAt(o: Overworld, node: number): Settlement | undefined {
  let ix = standing.get(o.settlements);
  if (!ix || ix.n !== o.settlements.length) {
    const at = new Map<number, Settlement>();
    for (const s of o.settlements) if (s && !at.has(s.node)) at.set(s.node, s);
    ix = { n: o.settlements.length, at };
    standing.set(o.settlements, ix);
  }
  return ix.at.get(node);
}
export const settlementOf = (o: Overworld, id: number | null): Settlement | undefined => (id === null ? undefined : o.settlements.find((s) => s.id === id));
/** The name of a settlement, living or gone. */
export const nameOf = (o: Overworld, id: number): string => settlementOf(o, id)?.name ?? o.gone.find((g) => g.id === id)?.name ?? 'a lost place';
// A world's roads never change once it is made, and the season's rules ask about them thousands of times in a
// world's history: so what is worked out from a list of roads is remembered beside that list while the game runs
// (never saved, and gone with the world).
interface Road { to: number; days: number }
const graphs = new WeakMap<Edge[], { edges: number; roads: Road[][]; hops: (number[] | undefined)[] }>();
function graphOf(o: Overworld): { edges: number; roads: Road[][]; hops: (number[] | undefined)[] } {
  let g = graphs.get(o.edges);
  if (!g || g.edges !== o.edges.length || g.roads.length !== o.nodes.length) {
    const roads: Road[][] = o.nodes.map(() => []);
    for (const e of o.edges) { roads[e.a]?.push({ to: e.b, days: e.days }); roads[e.b]?.push({ to: e.a, days: e.days }); }
    g = { edges: o.edges.length, roads, hops: [] };
    graphs.set(o.edges, g);
  }
  return g;
}
const NO_ROADS: readonly Road[] = [];
/** The roads out of a place: where each leads and how many days it is. (Not to be changed by the caller.) */
export function roadsOf(o: Overworld, node: number): readonly Road[] {
  return graphOf(o).roads[node] ?? NO_ROADS;
}
/** Days on foot from one place to every other, by the shortest roads (Infinity: no road leads there). */
export function daysFrom(o: Overworld, from: number): number[] {
  const dist = o.nodes.map(() => Infinity), done = o.nodes.map(() => false);
  dist[from] = 0;
  for (;;) {
    let at = -1;
    for (let i = 0; i < dist.length; i++) if (!done[i] && dist[i] < Infinity && (at < 0 || dist[i] < dist[at])) at = i;
    if (at < 0) return dist;
    done[at] = true;
    for (const r of roadsOf(o, at)) if (dist[at] + r.days < dist[r.to]) dist[r.to] = dist[at] + r.days;
  }
}
/** How many roads lie between one place and every other (Infinity: none lead there). */
export function roadsFrom(o: Overworld, from: number): readonly number[] {
  const g = graphOf(o), known = g.hops[from];
  if (known) return known;
  const hops = o.nodes.map(() => Infinity);
  hops[from] = 0;
  const queue = [from];
  for (let q = 0; q < queue.length; q++) for (const r of roadsOf(o, queue[q])) if (hops[r.to] === Infinity) { hops[r.to] = hops[queue[q]] + 1; queue.push(r.to); }
  g.hops[from] = hops;
  return hops;
}
/** The places along the shortest way from one place to another, both ends included (empty: no road leads there). */
export function wayBetween(o: Overworld, from: number, to: number): number[] {
  const dist = daysFrom(o, to);
  if (dist[from] === Infinity) return [];
  const way = [from];
  for (let at = from; at !== to;) {
    let next = -1;
    for (const r of roadsOf(o, at)) if (Math.abs(dist[r.to] + r.days - dist[at]) < 1e-9 && (next < 0 || r.to < next)) next = r.to;
    if (next < 0) return [];
    way.push(next); at = next;
  }
  return way;
}
/** The place the Tower stands on (owner, archive N120: "its own landmark node in the MIDDLE of the map"), or -1 in a world without one. */
export const towerOf = (o: Overworld): number => o.nodes.findIndex((n) => n.mark?.kind === 'tower');
/** Is the war between the two kingdoms on? */
export const atWar = (o: Overworld): boolean => o.warSince !== null;
/** Are these two factions fighting each other? (Only the two kingdoms make war on each other, in Phase 1.) */
export const enemies = (o: Overworld, a: number, b: number): boolean => atWar(o) && a !== b && a <= KINGDOM_B && b <= KINGDOM_B;
/** How many people a faction has, and how many settlements. */
export const headsOf = (o: Overworld, faction: number): number => o.settlements.reduce((n, s) => n + (s.faction === faction ? s.people : 0), 0);
export const holdingsOf = (o: Overworld, faction: number): Settlement[] => o.settlements.filter((s) => s.faction === faction);
