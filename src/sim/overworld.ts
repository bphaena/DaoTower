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
import type { Cast } from './cast';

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
export interface Camp { since: number; size: number; name?: string; back?: true; chest?: number[]; watch?: number; own?: true; mine?: number[]; siege?: Siege; yours?: { pack?: Record<string, number>; items?: import('./types').Item[] } } // since: the day it appeared; size: how many bandits; name: it has stood long enough to be a stronghold with a name; back: the band had a lair before, which was stormed, and has come back; chest: what its band has taken on the roads and not yet spent: food, ore, wood, luxuries, gems (src/sim/parties.ts); own: the party took it over and is its chief (one in a world: src/sim/outlaw.ts); mine: the chief's share of what its band took, waiting at the fire; siege: a settlement's soldiers have reached it while the party stands in it (src/sim/battle.ts)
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
  burnt?: number; // how often its Town Hall has fallen, and
  scars?: number; // how many beast tides and awakenings it has lived through (owner, archive N124: they count toward its earned name too)
  books?: number[]; // what each good did here in the season now running or just turned: six numbers a good, the four goods in a row (read through `bookOf`, src/sim/economy.ts). The reasons for a price are read from it
  short?: Good[]; // the goods it has been told to be short of (ECON.shortAt), until each is told as eased
  counter?: Counter; // this season's dealings with the party at its market (src/sim/market.ts): gone a season after
  demand?: Partial<Record<Good, number>>; // what the party bought here, in units, fading over a year: weighed when the place next builds (`nextBuilding`)
  home?: true; // the home village: where a new life begins, out of the way (owner, archive N117). The Tower is a place of its own (N120)
  deeds?: Record<number, Deed>; // the buildings the party owns here, by slot (its place in `buildings`): src/sim/buildings.ts. The world's, so the next life born here owns them (the owner, archive N130)
  ruined?: BuildingId[]; // buildings that fell with a tier it lost: they can be raised again, for less (src/sim/buildings.ts)
  steward?: true; // FOUNDED BY THE PARTY, which is its steward (Phase 2, piece 6; src/sim/founding.ts). One a world. The world's, so the next life's too
  order?: BuildingId; // what its steward has ordered built next: it takes the place of what the settlement would choose itself
  due?: Partial<Record<Good, number>>; // the steward's share of its spare, waiting at its Town Hall (FOUNDING.keep seasons of it at most)
  claim?: Claim; // a kingdom's claim on it that waits for its steward's answer
  siege?: Siege; // a host at its gates, with the party inside (Phase 3, piece 3)
  came?: { n: number; from: number }; // the people who came to it last season, and the settlement most of them left
  heard?: Word[]; // WHAT IT HAS HEARD (Phase 3; src/sim/parties.ts): the newest word of each kind about each subject, brought by a party that had been there. Phase 3 has one kind, the prices of a place it trades with
  road?: number[]; // its dealings on the roads in the season now running: bought, sold and lost of each good (twelve numbers), written into its books when the season turns (src/sim/economy.ts)
}
/** A building the party owns: the day it became theirs; what waits in it for them, by good (two seasons of its share at most); a market stall also holds what was left to be sold, and the gems it took. `built`: the party raised it. */
/** A kingdom's claim on the party's free settlement: the settlement that makes it, its kingdom, the day it was made, how many times the place's people the claimant had. */
export interface Claim { by: number; k: number; day: number; m: number; host?: true } // host: it was refused, and the claimant's host is on the road (Phase 3; src/sim/battle.ts)
/** Why a host marches (Phase 3, piece 3): a refused claim, a war's army, a camp's raid; `k`: the kingdom it marches for; and what the war's weights were told of it (a far march, the king's own host, how far it reached, arms without ore). */
export interface HostWhy { c: 'claim' | 'war' | 'raid' | 'camp'; k?: number; far?: 1; king?: 1; roads?: number; blunt?: 1; test?: 1; t?: number; left?: number } // test: sent by hand (the inspector, the test room): it comes whether or not there is a war on. c 'camp': soldiers sent to storm the party's own camp (t: how many other places mustered with them)
/** A host that has reached a place while the party stands in it: whose it is, the day it came, the place next door it came from (its gate), and why. It waits to be fought (src/sim/siege.ts); nobody there, the weights settle it. */
export interface Siege { by: Ref; day: number; from: number; h: HostWhy; p?: number } // p: the id of the party that marched (its bodies on the land become the host at the gate: src/sim/siege.ts)
export interface Deed { since: number; wait?: Partial<Record<Good, number>>; stock?: Record<string, number>; pure?: Record<string, number>; gems?: number; built?: true } // pure: how pure each thing left at a stall is (it comes back as pure as it was left)
/** A market's dealings with the party in one season (src/sim/market.ts): the units of each good the party has put into the place's stores (taken out: below zero), and the gems the place has paid the party beyond what the party paid it. `last`: the units of the season before, kept for the reasons of a price. */
export interface Counter { season: number; net: Record<Good, number>; out: number; last?: Record<Good, number>; wares?: Record<string, number> } // wares: how many of each thing come down from the Tower the party has bought here this season (src/sim/climb.ts)
/**
 * A WORD THAT TRAVELS (Phase 3, piece 1; the owner's check, archive N141): its kind (a row of WORDS in
 * src/data/parties.ts), whom or what it is about, its numbers, and the day it was true. A place keeps the newest of
 * each kind about each subject (`Settlement.heard`), and it comes only with a party that has been where it was true.
 * Phase 3 writes one kind, `prices` (the four prices of a settlement, each in hundredths of the usual price). A rumour
 * of the player's fame or threat (Phases 4 and 5) is another row, carried the same way.
 */
export interface Word { k: string; of: Ref; v: number[]; day: number }
/**
 * A PARTY ON A ROAD (Phase 3, piece 1): one shape for everything that moves (a caravan, a carriage, a patrol, a band
 * of bandits, a host). Its kind is a row of PARTY_KINDS (src/data/parties.ts). WHERE IT IS ON A GIVEN DAY IS WORKED
 * OUT from the day it left and its road (`whereIs`, src/sim/parties.ts): never stored.
 */
export interface Party {
  id: number; // never used twice in one world
  kind: string; // a row of PARTY_KINDS
  of: Ref; // whose it is: a settlement, a camp's place, later a named person
  from: number; to: number; via: number[]; // the places it sets out from and is bound for, and those between
  left: number; // the day it sets out
  days: number; // how long its road takes it, one way (a band: how long it lies in wait)
  n?: number; // how many times it walks its road there and back (a patrol): once, if not said
  at: number; // how many of its stops are behind it
  aim: Ref; // what it is for, and at what: the market it is bound for, the place a host marches on, later a person it seeks
  guards: number; // how many fight for it
  level?: number; // how strong each of them is (piece 2)
  cargo?: number[]; // what it carries to sell: food, ore, wood, luxuries
  got?: number[]; // what it has bought and carries home
  gems?: number; // a strongbox
  word?: Word[]; // the word it carries
  hit?: number; // the place of the camp whose band last stopped it
  host?: HostWhy; // a host: why it marches (piece 3)
  paid?: number; // a band: the day the party of players last paid its toll (it lets them by for MUSTER.band.paidDays)
  noLead?: true; // its leader (a captain, a chief) fell to the party of players: nobody leads it when it is met again
}
/** Who passed along a road: between two places (the smaller id first), what kind of party, whose, and the day. Kept a few days (PARTIES.passedDays). */
export interface Passed { a: number; b: number; k: string; of: Ref; day: number }
/** A thing that happened on a road, for the inspector's ticker and the boards: a band (of the camp at `by`) stopped a party of a kind, whose it was and where it was bound, and what it took (food, ore, wood, luxuries, gems). */
export interface RoadNote { day: number; by: number; k: string; of: Ref; to: number; took: number[] }
/** A good's line in a settlement's books for a season: made, used, bought, sold, dues (tribute: got from vassals +, sent to a liege -), taken (by raiders or bandits). */
export type Book = [number, number, number, number, number, number];
/** What moved between two settlements in a season (their ids): so much of a good, by a wild place between them (`via`), or from further off at twice the price (`far`). */
export interface Flow { from: number; to: number; g: Good; n: number; via?: number; far?: 1 }
/** A shortage told: it began (`on`) or eased, in a settlement, of a good, on a day. */
export interface MarketNote { day: number; s: number; g: Good; on: boolean }
export interface Faction {
  id: number;
  kind: 'kingdom' | 'free' | 'bandits';
  name: string;
  color: number;
  capital: number | null; // a kingdom's capital (a settlement's id); null once a kingdom has fallen
  since?: number; // a kingdom that rose after the first day: the day it was proclaimed
  fell?: number; // a kingdom that has fallen: the day
}
/**
 * The ids of the factions every world begins with: its two seed kingdoms, the free settlements and the bandits.
 * KINGDOMS RISE AND FALL (owner, 2026-12-23, archive N124): a kingdom that rises later has an id of its own, from 4
 * up, or takes the place in the list of one that fell so long ago that nothing speaks of it any more (so the list
 * stays short over thousands of years). So never ask "is it kingdom A or B": ask `isKingdom` and `kingdomsOf`.
 */
export const KINGDOM_A = 0, KINGDOM_B = 1, FREE = 2, BANDITS = 3;
/**
 * HOW TWO KINGDOMS STAND WITH EACH OTHER: there is one of these for every pair of living kingdoms (`a` is the smaller
 * id). Diplomacy is no more than this in Phase 1 (owner, archive N124: "pair-wise tension/wars between active
 * kingdoms; save deep diplomacy/alliances for Phases 4–5").
 */
export interface Feud {
  a: number; b: number;
  tension: number; // 0 to 1: at 1 it is war. Never a die: it is the sum of `grudge`
  grudge?: Partial<Record<WhyKind, number>>; // what the tension is made of, since the last truce: how much each cause has added (owner, archive N118: "WHY are they tense?")
  warSince: number | null; // the day the war now on began
  warName?: string; // the name of the war now on (`Why.name` of its declaration)
  wars: number; // how many wars these two have fought
  truce?: number; // the day of their last truce
  gain?: [number, number]; // in the war now on: the day `a`, and the day `b`, last landed a blow (struck, felled or took a place). A side with none for long sends its king's host
  took?: [number, number]; // in the war now on: the places `a` has taken from `b`, and `b` from `a`
}

/**
 * A FACT: who did what to whom, where, when. The chronicle is a list of these, and later phases use the same shape
 * for what people know and say (the plan, piece 2). The words are made from it when it is shown (src/sim/inspect.ts),
 * never stored.
 */
export type FactKind =
  | 'founded' // who: the new settlement; whom: the settlement that sent its settlers (or nobody), or the party, which founded it (why.k 'charter', s: the town whose charter it was; or 'own')
  | 'claimed' // who: the settlement of a kingdom that lays claim to the party's free settlement (whom); n: the kingdom. Nothing has happened yet: it waits for an answer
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
  | 'broke' // who: the settlement; whom: the faction it left. why.k 'crisis': a succession crisis where no more crowns could stand; n: the places that went with it, itself counted
  | 'swore' // who: the settlement; whom: the settlement it swore to
  | 'famine' // who: the settlement
  | 'drought' // a year of bad harvests, everywhere
  | 'rebuilt' // who: the settlement (its Town Hall); whom: the liege that paid for it, or the party, which raised it at once
  | 'built' // who: the settlement; whom: the party, which built it there; why.name: the building
  | 'camp' // bandits made a camp; where
  | 'robbed' // who: the camp's place; whom: the settlement
  | 'cleared' // who: the settlement that cleared a camp; where: the camp; n: the years it had stood (a stronghold: why.name, and it is one of the big facts)
  | 'overrun' // who: the camp's place; whom: the settlement the bandits overran (it is abandoned)
  | 'crowned' // who: the new capital; whom: its kingdom
  | 'proclaimed' // a new kingdom: who: its capital; whom: the kingdom; n: the places that follow it. why.k 'crisis': it split from the kingdom why.x in a succession crisis
  | 'annexed' // who: the settlement of a kingdom that marched in; whom: the free settlement it claimed
  | 'withered' // a bandit camp is no more, and nobody cleared it; where; n: the years it had stood (a stronghold: why.name, and it is one of the big facts)
  | 'fell' // who: the kingdom
  | 'home'; // who: the home village
export interface Ref { kind: 'settlement' | 'faction' | 'place' | 'party'; id: number } // party: the player's own party, on foot (id 0). (Later: a named person)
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
  | 'hero' // a bandit camp broken by the player's party on foot (m: the band the world counted)
  | 'relief' | 'walls' | 'numbers' // why a defence held
  | 'fought' // ...the battle at its gate was fought, and its defenders broke the host (Phase 3; src/sim/siege.ts)
  | 'war' | 'dwindled' // why a place shrank that was not hungry
  | 'border' | 'belt' | 'near' | 'rivalry' // what set the two kingdoms against each other
  | 'tired' // why a war ended
  | 'back' | 'finish' | 'rich' | 'weak' | 'reach' // why an army chose this place
  | 'taken' | 'far' | 'hungry' | 'broken' // why a vassal broke away
  | 'shelter' // why a free place swore itself to a kingdom
  | 'crisis' | 'split' // a succession crisis: why a kingdom was proclaimed, and what set it and the kingdom it left against each other
  | 'risen' // why a free place proclaimed itself a kingdom: it had grown, and others followed it
  | 'claim' // why a kingdom marched into a free place: it could
  | 'charter' | 'own' // how the party founded its settlement: under a kingdom's charter, or answering to nobody
  | 'chose' // why the party's free settlement swore itself to a kingdom: its steward chose to
  | 'prey' | 'settled' // why a bandit camp withered: nobody was left to rob; a settlement stands there now
  | 'hunger' | 'quiet' | 'grown'; // why bandits came, and how they overran a place
export interface Why { k: WhyKind; k2?: WhyKind; s?: number; t?: number; x?: number; at?: number; g?: Good; n?: number; m?: number; y?: number; parts?: [WhyKind, number][]; name?: string; far?: 1; alone?: 1; host?: 1; hit?: number[]; gone?: number[] } // host: the king's own host marched; hit: the settlements a tide, an awakening or a blight struck that lived (their ids), gone: those it emptied // name: a war's own name, given from its greatest cause when it is declared // parts: a war's causes, each with its share in percent, the greatest first
export interface Fact { day: number; what: FactKind; who: Ref | null; whom: Ref | null; where: number | null; n?: number; why?: Why }
/** The facts that shaped the world; the rest are small and are forgotten sooner (CHRONICLE). */
export const BIG_FACTS: FactKind[] = ['founded', 'grew', 'shrank', 'abandoned', 'overrun', 'war', 'truce', 'struck', 'sacked', 'took', 'defected', 'stronghold', 'blight', 'awakening', 'tide', 'broke', 'swore', 'crowned', 'proclaimed', 'annexed', 'fell', 'home'];
/** Is this one of the facts that shaped the world? (A place growing into a village is a small thing; into a town or a city, a big one.) */
export const isBig = (f: Fact): boolean => (f.what === 'held' ? f.why?.k === 'relief' : f.what === 'cleared' || f.what === 'withered' ? !!f.why?.name : BIG_FACTS.includes(f.what) && !(f.what === 'grew' && (f.n ?? 0) < 3)); // (a defence is told with the big things when a relief army won it; a camp cleared, when it was a stronghold with a name: owner, archive N120)
/**
 * THE FACTS THAT CHANGE THE MAP (owner, archive N124: "the world stayed like this for like 300 years in this run,
 * only bandits changed"): a place founded or lost, a place that changed hands or sides, a Town Hall that rose or
 * fell a tier, a kingdom risen or fallen. Bandits coming and going, wars declared and blows struck are not among them.
 * A world in which none of these happens for a long time has gone still: the rare shocks count their quiet years
 * from the last of them (src/sim/omens.ts), and the long tests fail a world without them (tests/longevity.test.ts).
 */
export const SHIFT_FACTS: FactKind[] = ['founded', 'abandoned', 'overrun', 'took', 'annexed', 'defected', 'broke', 'swore', 'sacked', 'shrank', 'crowned', 'proclaimed', 'fell'];
export const isShift = (f: Fact): boolean => SHIFT_FACTS.includes(f.what) || (f.what === 'grew' && (f.n ?? 0) >= 3);
/** A settlement that is no more: its name, for as long as the chronicle speaks of it. */
export interface Gone { id: number; name: string; node: number; day: number }

/**
 * A WORLD'S LASTING STATE: everything about the overworld that is not one life's. It is kept with the world, by the
 * world's seed, and outlives a life (owner, 2026-12-23, archive N104: "a world keeps its history across lives").
 * Plain JSON, saved whole (src/sim/save.ts).
 */
/** A price on the party's head: who set it (a kingdom, or a free settlement for itself), how many gems, and the day it was last added to. */
export interface Wanted { by: Ref; gems: number; day: number }

export interface Overworld {
  seed: number; // the world it belongs to (Run.seed)
  day: number; // the clock: days since the first day of year 1, with a fraction (src/sim/clock.ts)
  made: number; // the version of worldgen that made it (WORLDGEN.version)
  born: number; // the day its pre-run ended: the first day anyone could live in it
  nodes: MapNode[];
  edges: Edge[];
  settlements: Settlement[]; // the living ones
  factions: Faction[];
  feuds: Feud[]; // how each pair of living kingdoms stands: their tension, and their war if there is one
  blight?: { at: number; until: number }; // a blight on the fields: the place it began, and the day it ends
  wars: number; // how many wars there have been, between any two kingdoms
  risen?: number; // how many kingdoms have been proclaimed since the first day, and
  fallen?: number; // how many have fallen
  shift?: number; // the day of the last thing that changed the map (`isShift`): the rare shocks count their quiet years from it
  home: number; // the place of the home village
  lairs?: string[]; // every name a bandit stronghold of this world has had: none is given twice (owner, archive N120)
  flows?: Flow[]; // what moved along the roads in the last season (Phase 2, piece 1): shown by the inspector
  moving?: Flow[]; // what has moved along the roads in the season now running: it becomes `flows` when the season turns
  parties?: Party[]; // EVERYTHING ON THE ROADS (Phase 3, piece 1; src/sim/parties.ts)
  partySeq?: number; // the next party's id
  passed?: Passed[]; // who passed along each road in the last few days: the thin first transit log (the owner's standing rule B1)
  wanted?: Wanted[]; // the prices on the party's head, by who set each (src/sim/wanted.ts)
  roadNotes?: RoadNote[]; // what happened on the roads of late, the newest (PARTIES.notesKept)
  notes?: MarketNote[]; // shortages begun and eased, the newest (ECON.notesKept)
  fields?: Record<string, Plot>; // WHAT IS PLANTED (Phase 2, piece 4; src/sim/farming.ts): by place and plot ("12:3"; "12:in" is the planter in the house there), the crop and the day it went in. Everything else about a plot is worked out from the days gone by.
  climb?: number[]; // THE WORLD REMEMBERS THE CLIMB (Phase 2, piece 3; src/sim/climb.ts): for each step of the climb, the day its land was first cleared, by the party, in any life. What its markets sell follows
  founder?: string; // the name of the settlement the party founded here (kept when it is gone): the party is its Founder in this world's chronicle from then on (src/sim/founding.ts)
  charter?: { s: number; day: number }; // a charter to found a settlement, bought at this town of a kingdom, not yet used
  cast?: Cast; // ITS PEOPLE (Phase 4, piece 1; src/sim/cast.ts): made on the day its history ends, and living a season at a time after
  chronicle: Fact[]; // oldest first
  gone: Gone[];
  nextId: number;
}

/** A planted plot: what, and the day it was planted (src/sim/farming.ts). */
export interface Plot { crop: string; day: number }
/** A world a save remembers only by its seed and its date: it is made again from them (src/sim/worlds.ts). */
export interface WorldStub { seed: number; day: number; climb?: number[]; fields?: Record<string, Plot>; made?: number } // climb: the party's mark on it that is never lost (the plan's hole 3): the days its lands were cleared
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
interface Graph { edges: number; roads: Road[][]; hops: (number[] | undefined)[]; days: (number[] | undefined)[]; ways: Map<number, number[]> }
const graphs = new WeakMap<Edge[], Graph>();
function graphOf(o: Overworld): Graph {
  let g = graphs.get(o.edges);
  if (!g || g.edges !== o.edges.length || g.roads.length !== o.nodes.length) {
    const roads: Road[][] = o.nodes.map(() => []);
    for (const e of o.edges) { roads[e.a]?.push({ to: e.b, days: e.days }); roads[e.b]?.push({ to: e.a, days: e.days }); }
    g = { edges: o.edges.length, roads, hops: [], days: [], ways: new Map() };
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
/** The same, remembered beside the roads (which never change): for what asks it of the same place every season. Not to be changed by the caller. */
export function daysTable(o: Overworld, from: number): readonly number[] {
  const g = graphOf(o);
  return (g.days[from] ??= daysFrom(o, from));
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
  // (the roads never change: a way once found is remembered beside them, and a copy handed out)
  const g = graphOf(o), key = from * 4096 + to, known = g.ways.get(key);
  if (known) return known.slice();
  const found = findWay(o, from, to);
  g.ways.set(key, found);
  return found.slice();
}
function findWay(o: Overworld, from: number, to: number): number[] {
  const dist = daysTable(o, to);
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
/** Is this faction a kingdom (living or fallen)? */
export const isKingdom = (o: Overworld, faction: number): boolean => o.factions[faction]?.kind === 'kingdom';
/** The kingdoms that stand: each has a capital. */
export const kingdomsOf = (o: Overworld): number[] => o.factions.filter((f) => f.kind === 'kingdom' && f.capital !== null).map((f) => f.id);
/** How two kingdoms stand with each other, if both live. */
export const feudOf = (o: Overworld, a: number, b: number): Feud | undefined => o.feuds.find((f) => (f.a === a && f.b === b) || (f.a === b && f.b === a));
/** The wars now on, the oldest first. */
export const warsOn = (o: Overworld): Feud[] => o.feuds.filter((f) => f.warSince !== null).sort((x, y) => x.warSince! - y.warSince! || x.a - y.a || x.b - y.b);
/** Is there a war on anywhere? */
export const atWar = (o: Overworld): boolean => o.feuds.some((f) => f.warSince !== null);
/** Is this kingdom at war with anybody? */
export const warring = (o: Overworld, faction: number): boolean => o.feuds.some((f) => f.warSince !== null && (f.a === faction || f.b === faction));
/** Are these two factions fighting each other? (Only kingdoms make war on each other, in Phase 1.) */
export const enemies = (o: Overworld, a: number, b: number): boolean => a !== b && o.feuds.some((f) => f.warSince !== null && ((f.a === a && f.b === b) || (f.a === b && f.b === a)));
/** How many people a faction has, and how many settlements. */
export const headsOf = (o: Overworld, faction: number): number => o.settlements.reduce((n, s) => n + (s.faction === faction ? s.people : 0), 0);
export const holdingsOf = (o: Overworld, faction: number): Settlement[] => o.settlements.filter((s) => s.faction === faction);
