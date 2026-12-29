// REST (Phase 1 of the overworld, piece 4): beds. Sleeping in a bed (your own, in your house; an inn's, in a town or
// a city) mends everybody, lets the night go by, and makes that bed the one you wake in after a death
// (the owner, archive N124: "the spawn point is the last bed slept in"). Where a life sleeps is kept with the life
// (`Run.bed`, a place of the world; none: its home).

import { FARM } from '../data/farming';
import { FURNITURE } from '../data/house';
import { REST } from '../data/overworld';
import { brokenWords, easeBroken } from './broken';
import { passTime } from './calendar';
import { healPlayer } from './core';
import { settlementAt } from './overworld';
import { restStrain } from './strain';
import type { World } from './types';
import { enterPlace, standAt } from './world';
import { hereFloor } from './here';

/** The place of the bed this life wakes in: the last one slept in, as long as it still stands; else the home's. */
export function bedOf(w: World): number {
  const o = w.overworld, at = w.run.bed;
  if (at === undefined || at === o.home || !o.nodes[at]) return o.home;
  // THE OWNER'S GUARD (archive N126): an inn that is gone (its settlement abandoned or overrun, or shrunk below a
  // town, so that it keeps no inn) is no bed to wake in: "fall back safely to my home bed"
  const s = settlementAt(o, at);
  if (o.nodes[at].camp?.own) return at; // (the fire of a camp of your own: src/sim/outlaw.ts)
  return s && (s.tier >= 3 || s.steward) ? at : o.home; // (a settlement of your own has a bed for you at any size: src/sim/founding.ts)
}

/** Whether the place the party stands in has a bed to sleep in for it: an inn (a town's or a city's). */
export const innHere = (w: World): boolean => (w.loc.kind === 'overworld' && hereFloor(w).props.some((q) => q.kind === 'inn')) || (w.loc.kind === 'room' && w.loc.room === 'inn'); // (or at the counter inside it: src/sim/rooms.ts)

/** Whether the party stands in the settlement it founded: its Town Hall keeps a bed for its steward, free. */
export const ownHallHere = (w: World): boolean => w.loc.kind === 'overworld' && !!settlementAt(w.overworld, w.loc.nodeId)?.steward;

/** Whether the party stands in the camp it took over: its fire keeps a bed for its chief, free (src/sim/outlaw.ts). */
export const ownCampHere = (w: World): boolean => w.loc.kind === 'overworld' && !!w.overworld.nodes[w.loc.nodeId]?.camp?.own;

/** How long the night is from now: until the next morning (a day begins in the morning). Never less than a quarter of a day. */
export function nightLeft(w: World): number {
  const left = Math.ceil(w.overworld.day + 1e-9) - w.overworld.day;
  return left < REST.nightMin ? left + 1 : left;
}

/**
 * HALF A DAY AWAKE (the owner, archive N130, answer 7: "you can lie down again only after half a day awake"): how
 * many days must still go by before the party can sleep again. A bed lets the night go by; it is no way to wind the
 * clock on from harvest to harvest without living the days between.
 */
export const awakeLeft = (w: World): number => Math.max(0, (w.run.woke ?? -Infinity) + FARM.awake - w.overworld.day);

/**
 * Sleep in the bed where the party is: an inn's, or the one in your house. Everybody is mended, the night goes by
 * (the world lives it), and this is the bed you wake in from now on.
 */
export function sleep(w: World): boolean {
  const at = w.loc.kind === 'house' ? w.overworld.home : w.loc.kind === 'room' && innHere(w) ? w.loc.node : (innHere(w) || ownHallHere(w) || ownCampHere(w)) && w.loc.kind === 'overworld' ? w.loc.nodeId : -1;
  // (nobody sleeps while a host is in the streets, or waits at the gate of the place the bed is in: the owner's guard, archive N142)
  if (at < 0 || w.status !== 'playing' || awakeLeft(w) > 0 || w.battle) return false;
  if (settlementAt(w.overworld, at)?.siege || w.overworld.nodes[at]?.camp?.siege) { w.events.push({ type: 'notice', text: 'A host is at the gate: nobody sleeps.', color: 0xff6a5a }); return false; }
  passTime(w, nightLeft(w));
  // (BROKEN: a night in a bed halves what is left of it, once a day between a bed and a sacred peak. src/sim/broken.ts)
  if (easeBroken(w)) w.events.push({ type: 'notice', text: `A night in a bed: you will be whole in ${brokenWords(w)}.`, color: 0x8ae86a });
  for (const p of w.players) { if (p.dead) continue; healPlayer(p, p.maxHp); restStrain(p); }
  w.run.bed = at;
  w.run.woke = w.overworld.day;
  // a night in your own bed leaves you rested for a day: a little more strain tolerance; twice as long with incense burning
  if (w.loc.kind === 'house') w.run.rested = w.overworld.day + FARM.restedDays * (w.run.house.some((h) => FURNITURE[h.id]?.use === 'incense') ? FARM.incense : 1);
  return true;
}

/**
 * A DEATH ANYWHERE IN THE WORLD (the owner, archive N115, N124): the clock moves on a day, which the world lives, and
 * the party wakes at the bed it last slept in: before its house, or before the inn. The bed is looked up after the
 * day has passed, so an inn lost in that very day already falls back to the home (the guard: `bedOf`). Returns the
 * place it woke in.
 */
export function wakeInBed(w: World): number {
  // (the day a death costs is cut short by a host that reaches the place your bed is in: you wake for your own battle)
  passTime(w, REST.deathDays, bedOf(w));
  const at = bedOf(w), home = at === w.overworld.home;
  if (home) delete w.run.bed; // (a lost inn is forgotten: the home's bed is the one from now on)
  enterPlace(w, at, home ? 'home' : 'inn');
  if (!home && !innHere(w)) standAt(w, 'building'); // (a settlement of your own, too small for an inn: before its Town Hall)
  return at;
}
