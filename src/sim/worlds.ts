// THE WORLDS A SAVE HAS KNOWN (Phase 1 of the overworld). "A world keeps its history across lives" (owner,
// 2026-12-23, archive N104): a `Run` is one life, and the world it is lived in is `World.overworld`, kept by the
// world's seed. The worlds this save has known and is not in wait on `World.shelf`. A life that begins in a world
// finds it as the last life left it. This file is the one place a world goes onto the shelf or comes off it, and it
// sits above the overworld's layers (it calls worldgen).
//
// THE OWNER'S RULE B5 (prune the save from day one, behind named constants; WORLDS in src/data/overworld.ts): the
// newest few worlds are kept whole; an older one is remembered by its seed and its date alone, and is made again
// from them when a life comes back to it (src/sim/worldgen.ts: a world nobody has acted in is its seed and its date).

import { BUILDINGS, GOODS, GRAPH, GROUNDS, TIER_MAX, WORLDGEN, WORLDS, YEAR_DAYS } from '../data/overworld';
import { cleanDeeds } from './buildings';
import { cleanClimb } from './climb';
import { cleanFields } from './farming';
import { cleanSteward } from './founding';
import { cleanMarkets } from './market';
import { BANDITS, FREE, type Fact, type Overworld, type ShelvedWorld, type WorldStub } from './overworld';
import { cleanParties, restRoads } from './parties';
import { cleanCast } from './people';
import { cleanHands } from './hire';
import { cleanSchools } from './schools';
import { cleanDefeat } from './defeat';
import { cleanPrelude } from './prelude';
import { cleanWanted } from './wanted';
import { cleanHosts } from './battle';
import type { World } from './types';
import { makeWorld, worldAt } from './worldgen';

/** Is this a whole world, or only the memory of one (its seed and its date)? */
export const isWhole = (x: ShelvedWorld): x is Overworld => Array.isArray((x as Overworld).nodes);

/**
 * A life begins in the world of this seed (or a save of one is loaded): that world's lasting state comes off the
 * shelf, and the world the last life was lived in, if it was another, goes onto it. A world this save has never
 * known is made, with its history, from the seed.
 */
export function openOverworld(w: World, seed: number): Overworld {
  if (w.overworld && w.overworld.seed === seed) return w.overworld;
  if (w.overworld) { restRoads(w.overworld); w.shelf.unshift(w.overworld); } // (a world nobody is living in rests with its roads empty: src/sim/parties.ts)
  const at = w.shelf.findIndex((o) => o.seed === seed);
  const known = at >= 0 ? w.shelf.splice(at, 1)[0] : null;
  w.overworld = !known ? makeWorld(seed) : isWhole(known) ? known : remade(known);
  return w.overworld;
}

/**
 * A world remembered by its seed and its date, made again. THE PARTY'S MARK ON IT THAT IS NEVER LOST (the plan's hole
 * 3: "a world you have changed cannot be made again from its seed and its date"): the days its lands were cleared,
 * so its markets are still the ones the climb opened. (What else the party did there, a camp broken, a building
 * owned, is gone with the whole world: so a world is kept whole for as long as the save has the room.)
 */
function remade(known: WorldStub): Overworld {
  const o = worldAt(known.seed, known.day), climb = cleanClimb(known.climb, o.day);
  if (climb) o.climb = climb;
  // (and what stands in its fields: the plots are places of this making of the world, or they are forgotten)
  const fields = known.made === o.made ? cleanFields(known.fields, o) : undefined;
  if (fields) o.fields = fields;
  return o;
}
/** What is kept of a world remembered by its seed and its date alone. */
const stubOf = (o: ShelvedWorld): WorldStub => ({ seed: o.seed, day: o.day, ...(o.climb?.length ? { climb: o.climb } : {}), ...(o.fields && o.made !== undefined ? { fields: o.fields, made: o.made } : {}) });

/** The worlds to write into a save, the one being lived in first: WORLDS.kept of them whole, the rest by seed and date. */
export function worldsToSave(w: World): ShelvedWorld[] {
  // (a world in which the party owns something is the last to be kept by its seed and date alone: the plan's hole 3)
  const held = (o: ShelvedWorld): boolean => isWhole(o) && o.settlements.some((s) => !!s.deeds || !!s.steward);
  const shelf = [...w.shelf.filter(held), ...w.shelf.filter((o) => !held(o))];
  const all: ShelvedWorld[] = [w.overworld, ...shelf].filter((o) => !!o);
  return all.slice(0, WORLDS.kept + WORLDS.remembered).map((o, i) => (i < WORLDS.kept ? o : stubOf(o)));
}

/** The most factions a sound world lists: the four it begins with, the kingdoms that may stand at once, and the fallen ones its chronicle can still speak of. */
const FACTIONS_MOST = 64;
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const whole = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
/** Is a saved world's state whole and sensible? (One that is not is made again from its seed and its date: never is a save refused for it.) */
export function soundWorld(o: Overworld): boolean {
  const N = GRAPH.cols * GRAPH.rows;
  if (o.made !== WORLDGEN.version || !num(o.born) || !num(o.wars) || !whole(o.nextId, 1, 1e9)) return false;
  if (!Array.isArray(o.nodes) || o.nodes.length !== N || !Array.isArray(o.edges) || !Array.isArray(o.settlements) || !Array.isArray(o.factions) || o.factions.length < 4 || o.factions.length > FACTIONS_MOST || !Array.isArray(o.feuds) || !Array.isArray(o.chronicle) || !Array.isArray(o.gone)) return false;
  if (!whole(o.home, 0, N - 1)) return false;
  const goods = (r: unknown): boolean => !!r && typeof r === 'object' && GOODS.every((g) => num((r as Record<string, unknown>)[g]) && (r as Record<string, number>)[g] >= 0);
  for (let i = 0; i < N; i++) {
    const n = o.nodes[i];
    if (!n || n.id !== i || typeof n.name !== 'string' || !(n.ground in GROUNDS) || !num(n.x) || !num(n.y) || !goods(n.rich) || typeof n.belt !== 'boolean' || !Array.isArray(n.ruins)) return false;
    if (!(n.camp === null || (n.camp && num(n.camp.since) && num(n.camp.size)))) return false;
    if (!n.ruins.every((r) => r && typeof r.name === 'string' && num(r.day))) return false;
  }
  if (!o.edges.every((e) => e && whole(e.a, 0, N - 1) && whole(e.b, 0, N - 1) && num(e.days) && e.days > 0)) return false;
  if (!o.factions.every((f, i) => f && f.id === i && typeof f.name === 'string' && num(f.color) && (f.capital === null || num(f.capital)) && (i === FREE ? f.kind === 'free' : i === BANDITS ? f.kind === 'bandits' : f.kind === 'kingdom'))) return false;
  // (how every two kingdoms stand: each a pair of kingdoms that stand, the smaller id first, and no pair twice)
  const stands = (k: unknown): boolean => whole(k, 0, o.factions.length - 1) && o.factions[k as number].kind === 'kingdom' && o.factions[k as number].capital !== null;
  const pairs = new Set<string>();
  for (const f of o.feuds) {
    if (!f || !stands(f.a) || !stands(f.b) || f.a >= f.b || pairs.has(`${f.a}:${f.b}`) || !num(f.tension) || !(f.warSince === null || num(f.warSince)) || !num(f.wars)) return false;
    pairs.add(`${f.a}:${f.b}`);
  }
  const seen = new Set<number>(), on = new Set<number>();
  for (const s of o.settlements) {
    if (!s || !whole(s.id, 1, o.nextId - 1) || seen.has(s.id) || !whole(s.node, 0, N - 1) || on.has(s.node) || typeof s.name !== 'string') return false;
    seen.add(s.id); on.add(s.node);
    if (!whole(s.tier, 1, TIER_MAX) || !whole(s.faction, 0, o.factions.length - 1) || s.faction === BANDITS || !(s.liege === null || num(s.liege)) || !num(s.people) || s.people < 1 || !goods(s.stores)) return false;
    if (typeof s.hall !== 'boolean' || !Array.isArray(s.buildings) || !s.buildings.every((b) => b in BUILDINGS) || !num(s.loyalty) || !num(s.founded) || !num(s.hungry) || !(s.spared === undefined || num(s.spared))) return false;
  }
  if (!o.settlements.some((s) => s.home && s.node === o.home)) return false;
  if (!o.gone.every((g) => g && num(g.id) && typeof g.name === 'string' && num(g.node) && num(g.day))) return false;
  const ref = (r: unknown): boolean => r === null || (!!r && typeof r === 'object' && typeof (r as { kind: unknown }).kind === 'string' && num((r as { id: unknown }).id));
  return o.chronicle.every((f: Fact) => f && num(f.day) && typeof f.what === 'string' && ref(f.who) && ref(f.whom) && (f.where === null || whole(f.where, 0, N - 1)));
}

/** Worlds out of a save: each seed once, with a sensible date; a world whose state is not whole and sound is kept by its seed and date alone. */
export function cleanWorlds(raw: unknown): ShelvedWorld[] {
  const out: ShelvedWorld[] = [], seen = new Set<number>();
  if (!Array.isArray(raw)) return out;
  for (const o of raw as ShelvedWorld[]) {
    if (!o || typeof o !== 'object' || !num(o.seed) || seen.has(o.seed)) continue;
    seen.add(o.seed);
    const day = num(o.day) && o.day >= 0 ? Math.min(o.day, WORLDS.farthest * YEAR_DAYS) : 0;
    let ok = false;
    try { ok = isWhole(o) && soundWorld(o); } catch { ok = false; }
    const climb = cleanClimb(o.climb, day);
    if (ok) {
      const whole = { ...(o as Overworld), day }, fields = cleanFields(whole.fields, whole);
      for (const s of whole.settlements) cleanDeeds(s);
      cleanSteward(whole);
      cleanMarkets(whole);
      cleanParties(whole);
      cleanWanted(whole);
      cleanHosts(whole);
      cleanCast(whole); // (a world made before Phase 4 gets its people now: src/sim/people.ts)
      cleanSchools(whole); // (and its schools' standings and the party's rank: src/sim/schools.ts)
      cleanPrelude(whole); // (and what the Fate Prelude dealt: src/sim/prelude.ts)
      cleanDefeat(whole); // (and a captivity, the lives owed and a school's mark: src/sim/defeat.ts)
      cleanHands(whole); // (and the party's household in it is made sound: src/sim/hire.ts)
      if (climb) whole.climb = climb; else delete whole.climb;
      if (fields) whole.fields = fields; else delete whole.fields;
      out.push(whole);
    } else out.push({ seed: o.seed, day, ...(climb ? { climb } : {}), ...(o.fields && typeof o.fields === 'object' && num(o.made) ? { fields: o.fields, made: o.made } : {}) });
    if (out.length >= WORLDS.kept + WORLDS.remembered) break;
  }
  return out;
}
