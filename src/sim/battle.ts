// A HOST ON THE ROAD, AND THE WEIGHTS THAT SETTLE IT (Phase 3 of the overworld, piece 3; docs/OVERWORLD_PHASE3.md).
// Until Phase 3 an army was a sum worked out the moment a season's step picked its target. An army bound for the
// PARTY'S HOME, or for A SETTLEMENT THE PARTY FOUNDED, now MARCHES: it is a party on the roads like any other (a row
// of PARTY_KINDS, `host`; made by `sendParty`, moved by `stepRoads`), it musters, it takes its road's days, and it is
// seen coming. Three things send one:
//   a refused claim     the claimant's host (src/sim/founding.ts)
//   a war's army        whose target is one of those two places (src/sim/settlements.ts, `strike`)
//   a camp's raid       on one of those two places (src/sim/settlements.ts, `campRob`)
// Every other army of the world stays a sum.
//
// ONE FUNCTION SETTLES IT, WATCHED OR NOT (`settleSiege`). When the host reaches the gate and no player stands in
// the place, the same weights that would have settled it on the spot settle it now. When the party stands there, it
// WAITS AT THE GATE (`Settlement.siege`) and is fought (src/sim/siege.ts, the layer above); how the fight went is
// then handed to the same weights. Nothing here knows of a screen, a player or a `Floor`: who "stands in a place" is
// told to this file from above (`standIn`), and is never saved.

import { BATTLE } from '../data/battle';
import { RULES } from '../data/overworld';
import { claimStands, settleClaim, type Fought } from './founding';
import { enemies, isKingdom, settlementAt, settlementOf, wayBetween, type HostWhy, type Overworld, type Party, type Ref, type Settlement } from './overworld';
import { DOES, endOf, kindOf, sendParty } from './parties';
import { Rng } from './rng';
import { campRob, note, robbedNote, strike } from './settlements';

const S = (s: Settlement): Ref => ({ kind: 'settlement', id: s.id });

// ------------------------------------------------------------------ who stands where (told from above; never saved)
const stands = new WeakMap<Overworld, number>();
/** The party of players stands in this place (-1: in none). Told by whoever moves the clock (src/sim/calendar.ts). */
export function standIn(o: Overworld, node: number): void { if (node >= 0) stands.set(o, node); else stands.delete(o); }
/** The place the party of players stands in, as this file was last told (-1: none). */
export const standsIn = (o: Overworld): number => stands.get(o) ?? -1;

/** A host's own dice: the world's seed, the host, and the day. */
const diceOf = (o: Overworld, id: number, day: number): Rng => new Rng(((Math.imul(o.seed ^ 0x51e9e, 0x9e3779b1) + Math.imul(id + 1, 0x85ebca6b) + Math.imul(Math.floor(day * 100), 0xc2b2ae35)) >>> 0) || 1);

// ------------------------------------------------------------------ a host is sent
/** The hosts on the road to a settlement, the soonest first, with the day each reaches its gate. */
export function hostsOn(o: Overworld, s: Settlement): { p: Party; day: number }[] {
  const out: { p: Party; day: number }[] = [];
  for (const p of o.parties ?? []) if (p.host && p.aim.kind === 'settlement' && p.aim.id === s.id) out.push({ p, day: endOf(o, p) });
  return out.sort((x, y) => x.day - y.day || x.p.id - y.p.id);
}
/**
 * A HOST IS SENT MARCHING on a settlement: from a settlement, or from the place of a bandit camp. It musters
 * (BATTLE.muster days; a camp's raiders BATTLE.raidMuster), then walks the shortest way. One host of one sender
 * marches on a place at a time, and none on a place with a host at its gate. False: none could be sent (no way
 * there, the roads full), and the caller settles the matter by the weights at once.
 */
export function launchHost(o: Overworld, from: Settlement | number, d: Settlement, h: HostWhy, muster?: number): boolean {
  const node = typeof from === 'number' ? from : from.node, of: Ref = typeof from === 'number' ? { kind: 'place', id: from } : S(from);
  const way = wayBetween(o, node, d.node);
  if (d.siege) return true; // (a host is at its gate already: whoever would have marched finds it there, and nothing is settled over the battle's head)
  if (way.length < 2) return false;
  if (hostsOn(o, d).some((x) => x.p.of.kind === of.kind && x.p.of.id === of.id)) return h.c !== 'claim'; // (it is on its way already: nothing more is sent, and nothing is settled twice)
  const size = typeof from === 'number' ? Math.round((o.nodes[from]?.camp?.size ?? 0) * BATTLE.raid.share) : Math.round(from.people);
  return !!sendParty(o, 'host', of, way, o.day + (muster ?? (h.c === 'raid' ? BATTLE.raidMuster : BATTLE.muster)), S(d), size, { host: h });
}

// ------------------------------------------------------------------ a host reaches the gate
/** Who sent a host, if they still stand: the settlement, or the place of the camp. */
function senderOf(o: Overworld, by: Ref): { a?: Settlement; camp?: number } | null {
  if (by.kind === 'settlement') { const a = settlementOf(o, by.id); return a ? { a } : null; }
  if (by.kind === 'place' && o.nodes[by.id]?.camp) return { camp: by.id };
  return null;
}
/** Does the reason a host marched still hold when it arrives? (A war ended in a truce, a claim was yielded to, the place has changed hands: it turns for home.) */
function stillDue(o: Overworld, d: Settlement, by: Ref, h: HostWhy): boolean {
  const who = senderOf(o, by);
  if (!who) return false;
  if (h.c === 'raid') return who.camp !== undefined;
  if (!who.a) return false;
  if (h.c === 'claim') return !!d.claim && d.claim.by === who.a.id && !!claimStands(o, d, d.claim);
  return h.k !== undefined && who.a.faction === h.k && isKingdom(o, h.k) && d.faction !== h.k && (!!h.test || enemies(o, h.k, d.faction));
}
/**
 * THE HOST IS AT THE GATE. If the party of players stands in the place, it waits there to be fought
 * (`Settlement.siege`; src/sim/siege.ts). Otherwise the weights settle it at once.
 */
function reachGate(o: Overworld, p: Party, node: number, day: number): void {
  const d = settlementAt(o, node), h = p.host;
  if (!d || !h || p.aim.kind !== 'settlement' || p.aim.id !== d.id) return;
  if (!stillDue(o, d, p.of, h)) { if (h.c === 'claim' && d.claim?.host) delete d.claim; return; }
  if (d.siege) return; // (one host at a gate at a time: a second finds the first there and turns back)
  d.siege = { by: p.of, day: Math.round(day * 100) / 100, from: p.via.length ? p.via[p.via.length - 1] : p.from, h };
  if (standsIn(o) !== node) settleSiege(o, d);
}
DOES.assault = (o, p, _i, node, day, last) => { if (last) reachGate(o, p, node, day); };

/**
 * A HOST AT A GATE IS SETTLED, by the weights the world has always used: a refused claim (held, or taken), a war's
 * assault (thrown back, raided, struck, sacked, taken), a camp's raid (robbed, or not). `live`: the battle was
 * fought, and this is what was left of the host and how it ended. Returns what the chronicle was told, for whoever
 * fought it: 'held', 'taken', 'raided' or '' (nothing came of it).
 */
export function settleSiege(o: Overworld, d: Settlement, live?: Fought): 'held' | 'taken' | 'raided' | '' {
  const sg = d.siege;
  if (!sg) return '';
  delete d.siege;
  const h = sg.h, who = senderOf(o, sg.by), rng = diceOf(o, d.id, sg.day);
  if (!who || !stillDue(o, d, sg.by, h)) { if (h.c === 'claim' && d.claim?.host) delete d.claim; return ''; }
  if (h.c === 'raid') {
    const camp = o.nodes[who.camp!].camp!;
    // (thrown back at the gate: the raiders do not come back to their camp, and the chronicle says who held)
    if (live?.held) { camp.size = Math.max(1, camp.size * (1 - BATTLE.raid.share)); note(o, 'held', S(d), { kind: 'place', id: who.camp! }, d.node, undefined, { k: 'fought', ...(camp.name ? { name: camp.name } : {}) }); return 'held'; }
    campRob(d, camp.size * (live ? Math.max(0.25, live.share) : 1));
    robbedNote(o, who.camp!, d);
    return 'raided';
  }
  const a = who.a!, faction = d.faction, facts = o.chronicle.length;
  if (h.c === 'claim') return settleClaim(o, d, a, d.claim!, rng, live) ? 'held' : 'taken';
  strike(o, rng, a, d, h.k!, { far: !!h.far, host: !!h.king, roads: h.roads ?? RULES.war.reach, blunt: !!h.blunt, sent: new Set(), live });
  if (d.faction !== faction) return 'taken';
  return o.chronicle.slice(facts).some((f) => f.what === 'held') ? 'held' : 'raided';
}
/** Every host that waits at a gate with nobody inside to fight it is settled (a safety: a siege never outlives the party's leaving). */
export function settleLeft(o: Overworld): void {
  for (const s of o.settlements) if (s.siege && standsIn(o) !== s.node) settleSiege(o, s);
}

// ------------------------------------------------------------------ what is told of a host that is coming
/** A host on the road to the party's home or to a settlement the party founded: the soonest. `days`: until it reaches the gate; `out`: it has set out (before that it musters). */
export interface HostAlert { s: Settlement; p: Party; by: string; days: number; out: boolean; c: HostWhy['c'] }
export function hostAlert(o: Overworld): HostAlert | null {
  let best: HostAlert | null = null;
  for (const s of o.settlements) {
    if (!s.home && !s.steward) continue;
    for (const { p, day } of hostsOn(o, s)) {
      if (!kindOf(p)) continue;
      const who = senderOf(o, p.of), by = who?.a ? who.a.name : who?.camp !== undefined ? (o.nodes[who.camp].camp?.name ?? `the bandits of ${o.nodes[who.camp].name}`) : '';
      if (!by) continue;
      const days = Math.max(0, day - o.day);
      if (!best || days < best.days) best = { s, p, by, days, out: p.left <= o.day, c: p.host!.c };
    }
  }
  return best;
}
/** A host that is coming, in one red line for the screens that told the waiting claim (null: none). */
export function hostLine(o: Overworld): string | null {
  const a = hostAlert(o);
  if (!a) return null;
  const d = Math.max(1, Math.ceil(a.days)), days = `${d} DAY${d === 1 ? '' : 'S'}`;
  return a.out ? `THE HOST OF ${a.by.toUpperCase()} MARCHES ON ${a.s.name.toUpperCase()}: AT ITS GATE IN ${days}` : `A HOST MUSTERS IN ${a.by.toUpperCase()} AGAINST ${a.s.name.toUpperCase()}: AT ITS GATE IN ${days}`;
}
/** The day the first host reaches the gate of the place at `node`, if one does after `from` and no later than `to` (the clock stops there when the party stands in it: src/sim/calendar.ts). */
export function hostDay(o: Overworld, node: number, from: number, to: number): number | null {
  const d = settlementAt(o, node);
  if (!d) return null;
  for (const { day } of hostsOn(o, d)) if (day > from && day <= to) return day;
  return null;
}

/** A loaded world's sieges and refused claims: whole, by somebody who stands (src/sim/worlds.ts). */
export function cleanHosts(o: Overworld): void {
  const N = o.nodes.length, fin = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  for (const s of o.settlements) {
    const g = s.siege as unknown;
    if (g !== undefined) {
      const x = g as { by?: Ref; day?: unknown; from?: unknown; h?: HostWhy };
      const ok = !!x && typeof x === 'object' && !!x.by && (x.by.kind === 'settlement' || x.by.kind === 'place') && fin(x.by.id) && fin(x.day) && Number.isInteger(x.from) && (x.from as number) >= 0 && (x.from as number) < N
        && !!x.h && typeof x.h === 'object' && ['claim', 'war', 'raid'].includes(x.h.c);
      if (!ok) delete s.siege;
    }
    if (s.claim && s.claim.host !== undefined && s.claim.host !== true) delete s.claim.host;
  }
}
