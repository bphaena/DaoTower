// A HOST ON THE ROAD, AND THE WEIGHTS THAT SETTLE IT (Phase 3 of the overworld, piece 3; docs/OVERWORLD_PHASE3.md).
// Until Phase 3 an army was a sum worked out the moment a season's step picked its target. An army bound for the
// PARTY'S HOME, or for A SETTLEMENT THE PARTY FOUNDED, now MARCHES: it is a party on the roads like any other (a row
// of PARTY_KINDS, `host`; made by `sendParty`, moved by `stepRoads`), it musters, it takes its road's days, and it is
// seen coming. Three things send one:
//   a refused claim     the claimant's host (src/sim/founding.ts)
//   a war's army        whose target is one of those two places (src/sim/settlements.ts, `strike`)
//   a camp's raid       on one of those two places (src/sim/settlements.ts, `campRob`)
// And one thing more marches, on a place that is no settlement (Phase 3, piece 5):
//   a storming          the soldiers a settlement sends to clear THE PARTY'S OWN CAMP (src/sim/settlements.ts, `camps`)
// Every other army of the world stays a sum.
//
// ONE FUNCTION SETTLES IT, WATCHED OR NOT (`settleSiege`). When the host reaches the gate and no player stands in
// the place, the same weights that would have settled it on the spot settle it now. When the party stands there, it
// WAITS AT THE GATE (`Settlement.siege`) and is fought (src/sim/siege.ts, the layer above); how the fight went is
// then handed to the same weights. Nothing here knows of a screen, a player or a `Floor`: who "stands in a place" is
// told to this file from above (`standIn`), and is never saved.
//
// "STANDS IN" IS "IN SIGHT OF" (Phase 4, piece 0; the owner, archive N148: a host vanished in front of them as they
// stood a step outside their wall). What this file is told from above is every place the party of players is in
// sight of (src/sim/sight.ts): a host that reaches the gate of any of them waits there to be fought.

import { BATTLE } from '../data/battle';
import { RULES } from '../data/overworld';
import { claimStands, settleClaim, type Fought } from './founding';
import { enemies, isKingdom, settlementAt, settlementOf, wayBetween, type Camp, type HostWhy, type Overworld, type Party, type Ref, type Settlement, type Siege } from './overworld';
import { DOES, endOf, kindOf, sendParty } from './parties';
import { Rng } from './rng';
import { campRob, note, robbedNote, stormCamp, strike } from './settlements';

const S = (s: Settlement): Ref => ({ kind: 'settlement', id: s.id });
const P = (id: number): Ref => ({ kind: 'place', id });

/** WHAT A HOST MARCHES ON: a settlement, or (a number) the place of the party's own camp. */
export type Target = Settlement | number;
const nodeOf = (d: Target): number => (typeof d === 'number' ? d : d.node);
const aimOf = (d: Target): Ref => (typeof d === 'number' ? P(d) : S(d));
/** The party's own camp at a place, if one stands there. */
export const ownCampAt = (o: Overworld, node: number): Camp | null => (o.nodes[node]?.camp?.own ? o.nodes[node].camp! : null);
/** Whatever a host waits at the gate of: the settlement, or the camp. */
const holder = (o: Overworld, d: Target): { siege?: Siege } | null => (typeof d === 'number' ? ownCampAt(o, d) : d);
/** What a host can wait at the gate of in this place: the settlement there, or the party's own camp. */
export const targetAt = (o: Overworld, node: number): Target | null => settlementAt(o, node) ?? (ownCampAt(o, node) ? node : null);

// ------------------------------------------------------------------ who stands where (told from above; never saved)
const stands = new WeakMap<Overworld, readonly number[]>();
/** The party of players stands in this place, or is in sight of these (the one it stands in first; -1 or none: in none). Told by whoever moves the clock (src/sim/calendar.ts). */
export function standIn(o: Overworld, node: number | readonly number[]): void {
  const all = (typeof node === 'number' ? [node] : node).filter((n) => n >= 0);
  if (all.length) stands.set(o, all); else stands.delete(o);
}
/** The place the party of players stands in (the first it is in sight of), as this file was last told (-1: none). */
export const standsIn = (o: Overworld): number => stands.get(o)?.[0] ?? -1;
/** Is the party of players in sight of this place, as this file was last told? */
export const watched = (o: Overworld, node: number): boolean => !!stands.get(o)?.includes(node);

/** A host's own dice: the world's seed, the host, and the day. */
const diceOf = (o: Overworld, id: number, day: number): Rng => new Rng(((Math.imul(o.seed ^ 0x51e9e, 0x9e3779b1) + Math.imul(id + 1, 0x85ebca6b) + Math.imul(Math.floor(day * 100), 0xc2b2ae35)) >>> 0) || 1);

// ------------------------------------------------------------------ a host is sent
/** The hosts on the road to a settlement (or to the party's own camp), the soonest first, with the day each reaches its gate. */
export function hostsOn(o: Overworld, s: Target): { p: Party; day: number }[] {
  const out: { p: Party; day: number }[] = [], aim = aimOf(s);
  for (const p of o.parties ?? []) if (p.host && p.aim.kind === aim.kind && p.aim.id === aim.id) out.push({ p, day: endOf(o, p) });
  return out.sort((x, y) => x.day - y.day || x.p.id - y.p.id);
}
/**
 * A HOST IS SENT MARCHING on a settlement: from a settlement, or from the place of a bandit camp. It musters
 * (BATTLE.muster days; a camp's raiders BATTLE.raidMuster), then walks the shortest way. One host of one sender
 * marches on a place at a time, and none on a place with a host at its gate. False: none could be sent (no way
 * there, the roads full), and the caller settles the matter by the weights at once.
 */
export function launchHost(o: Overworld, from: Settlement | number, d: Target, h: HostWhy, muster?: number): boolean {
  const node = typeof from === 'number' ? from : from.node, of: Ref = typeof from === 'number' ? { kind: 'place', id: from } : S(from);
  const way = wayBetween(o, node, nodeOf(d));
  if (holder(o, d)?.siege) return true; // (a host is at its gate already: whoever would have marched finds it there, and nothing is settled over the battle's head)
  if (way.length < 2) return false;
  if (hostsOn(o, d).some((x) => x.p.of.kind === of.kind && x.p.of.id === of.id)) return h.c !== 'claim'; // (it is on its way already: nothing more is sent, and nothing is settled twice)
  const size = typeof from === 'number' ? Math.round((o.nodes[from]?.camp?.size ?? 0) * BATTLE.raid.share) : Math.round(from.people);
  return !!sendParty(o, 'host', of, way, o.day + (muster ?? (h.c === 'raid' ? BATTLE.raidMuster : BATTLE.muster)), aimOf(d), size, { host: h });
}

// ------------------------------------------------------------------ a host reaches the gate
/** Who sent a host, if they still stand: the settlement, or the place of the camp. */
function senderOf(o: Overworld, by: Ref): { a?: Settlement; camp?: number } | null {
  if (by.kind === 'settlement') { const a = settlementOf(o, by.id); return a ? { a } : null; }
  if (by.kind === 'place' && o.nodes[by.id]?.camp) return { camp: by.id };
  return null;
}
/** Does the reason a host marched still hold when it arrives? (A war ended in a truce, a claim was yielded to, the place has changed hands: it turns for home.) */
function stillDue(o: Overworld, d: Target, by: Ref, h: HostWhy): boolean {
  const who = senderOf(o, by);
  if (!who) return false;
  // (soldiers sent to storm the party's own camp: as long as it is still the party's, and they still have a home)
  if (typeof d === 'number' || h.c === 'camp') return typeof d === 'number' && h.c === 'camp' && !!who.a && !!ownCampAt(o, d);
  // (raiders of a camp that has become the party's own since they set out do not rob the party's home, nor a settlement it founded)
  if (h.c === 'raid') return who.camp !== undefined && !(o.nodes[who.camp]?.camp?.own && (d.home || d.steward));
  if (!who.a) return false;
  if (h.c === 'claim') return !!d.claim && d.claim.by === who.a.id && !!claimStands(o, d, d.claim);
  return h.k !== undefined && who.a.faction === h.k && isKingdom(o, h.k) && d.faction !== h.k && (!!h.test || enemies(o, h.k, d.faction));
}
/**
 * THE HOST IS AT THE GATE. If the party of players is in sight of the place, it waits there to be fought
 * (`Settlement.siege`; src/sim/siege.ts). Otherwise the weights settle it at once.
 */
function reachGate(o: Overworld, p: Party, node: number, day: number): void {
  const h = p.host, s = settlementAt(o, node);
  const d: Target | null = p.aim.kind === 'place' ? (p.aim.id === node && ownCampAt(o, node) ? node : null) : s && p.aim.kind === 'settlement' && p.aim.id === s.id ? s : null;
  const at = d === null ? null : holder(o, d);
  if (d === null || !at || !h) return;
  if (!stillDue(o, d, p.of, h)) { if (typeof d !== 'number' && h.c === 'claim' && d.claim?.host) delete d.claim; return; }
  if (at.siege) return; // (one host at a gate at a time: a second finds the first there and turns back)
  at.siege = { by: p.of, day: Math.round(day * 100) / 100, from: p.via.length ? p.via[p.via.length - 1] : p.from, h, p: p.id };
  if (!watched(o, node)) settleSiege(o, d);
}
DOES.assault = (o, p, _i, node, day, last) => { if (last) reachGate(o, p, node, day); };

/**
 * A HOST LOST SOLDIERS ON THE ROAD to the party of players (the owner, N146, question 3 of the continuous world: "each
 * soldier felled is his share off the host"). `left`: the share of those it was sent with that still march. It is
 * carried with the host's reason (`HostWhy.left`), so the battle at the gate is fought against that many
 * (src/sim/siege.ts). The weights, when nobody is at the gate to fight, are the world's own and are not moved by it.
 */
export function hostLost(o: Overworld, p: Party, left: number): void {
  const h = p.host;
  if (!h) return;
  // (IT CAME TO ITS GATE WHILE ITS SOLDIERS WERE STILL BEING FOUGHT ON THE ROAD: the host that waits there is this one,
  // with this very reason, and those who fell on the road are not at the gate. A host the world has settled already,
  // or one that turned back, is past writing to.)
  const on = (o.parties ?? []).includes(p);
  if (!on && !o.settlements.some((s) => s.siege?.h === h) && !o.nodes.some((n) => n.camp?.siege?.h === h)) return;
  const was = h.left ?? 1, now = Math.max(0.01, Math.min(was, left));
  if (on) p.guards = Math.max(1, Math.round((p.guards * now) / was));
  h.left = Math.round(now * 1000) / 1000;
}
/**
 * A HOST IS BROKEN ON THE ROAD by the party of players, before it reached its gate: it is thrown back, by the very
 * rule that throws a host back at a gate (`settleSiege` with a battle fought and held), and it marches no further.
 * `left`: the share of it that still stood. Returns what the chronicle was told.
 */
export function routHost(o: Overworld, p: Party, left: number): 'held' | 'taken' | 'raided' | '' {
  const h = p.host, node = p.to, s = settlementAt(o, node);
  if (!h || !(o.parties ?? []).includes(p)) return '';
  o.parties = (o.parties ?? []).filter((x) => x !== p);
  const d: Target | null = p.aim.kind === 'place' ? (p.aim.id === node && ownCampAt(o, node) ? node : null) : s && p.aim.kind === 'settlement' && p.aim.id === s.id ? s : null;
  const at = d === null ? null : holder(o, d);
  if (d === null || !at) return '';
  if (!stillDue(o, d, p.of, h)) { if (typeof d !== 'number' && h.c === 'claim' && d.claim?.host) delete d.claim; return ''; }
  if (at.siege) return ''; // (another host is at that gate already: this one simply never comes)
  at.siege = { by: p.of, day: Math.round(o.day * 100) / 100, from: p.via.length ? p.via[p.via.length - 1] : p.from, h };
  return settleSiege(o, d, { share: Math.max(0, Math.min(1, left)), held: true });
}

/**
 * A HOST AT A GATE IS SETTLED, by the weights the world has always used: a refused claim (held, or taken), a war's
 * assault (thrown back, raided, struck, sacked, taken), a camp's raid (robbed, or not). `live`: the battle was
 * fought, and this is what was left of the host and how it ended. Returns what the chronicle was told, for whoever
 * fought it: 'held', 'taken', 'raided' or '' (nothing came of it).
 */
export function settleSiege(o: Overworld, d: Target, live?: Fought): 'held' | 'taken' | 'raided' | '' {
  const at = holder(o, d), sg = at?.siege;
  if (!at || !sg) return '';
  delete at.siege;
  const h = sg.h, who = senderOf(o, sg.by);
  if (!who || !stillDue(o, d, sg.by, h)) { if (typeof d !== 'number' && h.c === 'claim' && d.claim?.host) delete d.claim; return ''; }
  if (typeof d === 'number') {
    // THE PARTY'S OWN CAMP, STORMED. Held at its fire by a battle fought: it stands, and the chronicle says so. Any
    // other way (nobody of the party's was there, they lost the fire, they fell or walked out) it is cleared, as the
    // rule of camps had already weighed when it sent the soldiers (src/sim/settlements.ts, `camps`)
    const camp = o.nodes[d].camp!;
    if (live?.held) { note(o, 'held', P(d), S(who.a!), d, undefined, { k: 'fought', ...(camp.name ? { name: camp.name } : {}) }); return 'held'; }
    stormCamp(o, d, who.a!, h.t ?? 0, !!h.far);
    return 'taken';
  }
  const rng = diceOf(o, d.id, sg.day);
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
/** Every host that waits at a gate with nobody in sight of it to fight it is settled (a safety: a siege never outlives the party's leaving). */
export function settleLeft(o: Overworld): void {
  for (const s of o.settlements) if (s.siege && !watched(o, s.node)) settleSiege(o, s);
  for (const n of o.nodes) if (n.camp?.siege && !watched(o, n.id)) { if (n.camp.own) settleSiege(o, n.id); else delete n.camp.siege; }
}

// ------------------------------------------------------------------ what is told of a host that is coming
/** A host on the road to the party's home, to a settlement the party founded, or to its own camp: the soonest. `s`: the settlement (none: the camp); `name`: of the place it marches on; `days`: until it reaches the gate; `out`: it has set out (before that it musters). */
export interface HostAlert { s?: Settlement; node: number; name: string; p: Party; by: string; days: number; out: boolean; c: HostWhy['c'] }
export function hostAlert(o: Overworld): HostAlert | null {
  let best: HostAlert | null = null;
  const mine: { d: Target; s?: Settlement; name: string }[] = [];
  for (const s of o.settlements) if (s.home || s.steward) mine.push({ d: s, s, name: s.name });
  for (const n of o.nodes) if (n.camp?.own) mine.push({ d: n.id, name: n.camp.name ?? 'your camp' });
  for (const { d, s, name } of mine) {
    for (const { p, day } of hostsOn(o, d)) {
      if (!kindOf(p)) continue;
      const who = senderOf(o, p.of), by = who?.a ? who.a.name : who?.camp !== undefined ? (o.nodes[who.camp].camp?.name ?? `the bandits of ${o.nodes[who.camp].name}`) : '';
      if (!by) continue;
      const days = Math.max(0, day - o.day);
      if (!best || days < best.days) best = { ...(s ? { s } : {}), node: nodeOf(d), name, p, by, days, out: p.left <= o.day, c: p.host!.c };
    }
  }
  return best;
}
/** A host that is coming, in one red line for the screens that told the waiting claim (null: none). */
export function hostLine(o: Overworld): string | null {
  const a = hostAlert(o);
  if (!a) return null;
  const d = Math.max(1, Math.ceil(a.days)), days = `${d} DAY${d === 1 ? '' : 'S'}`;
  const gate = a.s ? 'GATE' : 'FIRE';
  return a.out ? `THE HOST OF ${a.by.toUpperCase()} MARCHES ON ${a.name.toUpperCase()}: AT ITS ${gate} IN ${days}` : `A HOST MUSTERS IN ${a.by.toUpperCase()} AGAINST ${a.name.toUpperCase()}: AT ITS ${gate} IN ${days}`;
}
/** The day the first host reaches the gate of the place at `node`, if one does after `from` and no later than `to` (the clock stops there when the party stands in it: src/sim/calendar.ts). */
export function hostDay(o: Overworld, node: number, from: number, to: number): number | null {
  const d = targetAt(o, node);
  if (d === null) return null;
  for (const { day } of hostsOn(o, d)) if (day > from && day <= to) return day;
  return null;
}

/** A loaded world's sieges and refused claims: whole, by somebody who stands (src/sim/worlds.ts). */
export function cleanHosts(o: Overworld): void {
  const N = o.nodes.length, fin = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
  const whole = (g: unknown, kinds: string[]): boolean => {
    const x = g as { by?: Ref; day?: unknown; from?: unknown; h?: HostWhy };
    return !!x && typeof x === 'object' && !!x.by && (x.by.kind === 'settlement' || x.by.kind === 'place') && fin(x.by.id) && fin(x.day) && Number.isInteger(x.from) && (x.from as number) >= 0 && (x.from as number) < N
      && !!x.h && typeof x.h === 'object' && kinds.includes(x.h.c) && !!senderOf(o, x.by);
  };
  // (soldiers at the party's own camp: only at a camp that is the party's, and only sent by a settlement)
  for (const n of o.nodes) if (n.camp && n.camp.siege !== undefined && !(n.camp.own && whole(n.camp.siege, ['camp']) && n.camp.siege.by.kind === 'settlement')) delete n.camp.siege;
  for (const s of o.settlements) {
    if (s.siege !== undefined && !whole(s.siege, ['claim', 'war', 'raid'])) delete s.siege;
    if (s.siege && s.siege.p !== undefined && !fin(s.siege.p)) delete s.siege.p;
    if (s.claim && s.claim.host !== undefined && s.claim.host !== true) delete s.claim.host;
  }
}
