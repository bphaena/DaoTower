// KINGDOMS RISE AND FALL (the owner, 2026-12-23, archive N124: "it's ok for third nations to pop up, and other
// nations to fall. ... Third nations could be a good part of testing the social simulation"). Part of the second
// layer, beside the season's rules (src/sim/settlements.ts), which call `realms` once a season; it reads the graph
// and the settlements and knows nothing of people or screens.
//
// A world begins with its two seed kingdoms (the owner's rule B4) and no more than that is fixed:
//
//   A CLAIM        a kingdom marches into a free place that one of its own, within an army's march, dwarfs. No battle:
//                  the free place has nobody to call on. (So no free place sits grey for ever beside a kingdom.)
//   A NEW KINGDOM  a free town, or a free place that others follow, proclaims itself a kingdom: it is its capital, the
//                  smaller free places near it join, and it has a name and a colour of its own.
//   A CRISIS       a succession crisis splits a large kingdom: its strongest place far from the capital takes every
//                  place nearer to itself, and the two halves begin as rivals. Rare while the world moves; the longer
//                  nothing has changed the map, the likelier by far (so an empire that has won everything does not
//                  stand for ever).
//   A FALL         a kingdom that loses its last place has fallen (`loseCapital`, src/sim/settlements.ts).
//
// Never more than RULES.realms.most kingdoms at one time. How any two of them stand with each other is a `Feud`
// (src/sim/overworld.ts), kept by `feud` in src/sim/settlements.ts: that, and no more, is diplomacy in Phase 1.
//
// THE LIST OF FACTIONS STAYS SHORT over thousands of years: a kingdom that fell keeps its place in the list only for
// as long as something still speaks of it (a fact in the chronicle, a place that was taken from it). After that a
// new kingdom takes its place, or the list is cut back (`tidyFactions`).

import { NAMES, RULES, YEAR_DAYS } from '../data/overworld';
import { FREE, holdingsOf, kingdomsOf, roadsFrom, settlementOf, type Faction, type Overworld, type Settlement } from './overworld';
import type { Rng } from './rng';
import { answerClaims, claimOn, type SendHost } from './founding';
import { join, note, withinReach } from './settlements';

const S = (s: Settlement) => ({ kind: 'settlement' as const, id: s.id });
const F = (id: number) => ({ kind: 'faction' as const, id });

/** Does anything in this world still speak of this faction? (A fallen kingdom nothing speaks of gives up its place in the list.) */
export function spokenOf(o: Overworld, id: number): boolean {
  if (o.settlements.some((s) => s.faction === id || s.lost?.from === id)) return true;
  return o.chronicle.some((f) => (f.who?.kind === 'faction' && f.who.id === id) || (f.whom?.kind === 'faction' && f.whom.id === id)
    || ((f.what === 'took' || f.what === 'defected' || f.what === 'annexed') && f.n === id) || ((f.what === 'defected' || f.what === 'proclaimed') && f.why?.x === id));
}
/** The fallen kingdoms nothing speaks of any more are cut from the end of the list (never the four every world begins with). */
export function tidyFactions(o: Overworld): void {
  while (o.factions.length > 4) {
    const last = o.factions[o.factions.length - 1];
    if (last.capital !== null || spokenOf(o, last.id)) break;
    o.factions.pop();
  }
}

const rgb = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const apart = (a: number, b: number): number => { const x = rgb(a), y = rgb(b); return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]); };
/** A new kingdom's colour: of NAMES.risenColors, the one least like the colours of the kingdoms that stand (and of the free). */
function realmColor(o: Overworld): number {
  const taken = [...kingdomsOf(o).map((k) => o.factions[k].color), o.factions[FREE].color];
  return [...NAMES.risenColors].sort((a, b) => Math.min(...taken.map((t) => apart(b, t))) - Math.min(...taken.map((t) => apart(a, t))))[0];
}
/** A new kingdom's name, for its capital ("Loom Brook": the Loom Kingdom), and never one a kingdom of this world's list has. */
function realmName(o: Overworld, capital: Settlement): string {
  const used = new Set(o.factions.map((f) => f.name)), words = capital.name.split(' ');
  for (const crown of NAMES.crown) for (const w of words) if (!used.has(`the ${w} ${crown}`)) return `the ${w} ${crown}`;
  return `the ${words[0]} Kingdom of Year ${Math.floor(o.day / YEAR_DAYS) + 1}`;
}
/** A kingdom is proclaimed, with this settlement for its capital. Returns its id. (Who follows it is the caller's to say.) */
export function newKingdom(o: Overworld, capital: Settlement): number {
  const dead = o.factions.find((f) => f.kind === 'kingdom' && f.capital === null && !spokenOf(o, f.id));
  const f: Faction = { id: dead ? dead.id : o.factions.length, kind: 'kingdom', name: realmName(o, capital), color: realmColor(o), capital: capital.id, since: Math.floor(o.day) };
  o.factions[f.id] = f;
  o.risen = (o.risen ?? 0) + 1;
  return f.id;
}

/** A free settlement that answers to nobody (one that follows another free settlement is not its own master). */
const ownMaster = (o: Overworld, s: Settlement): boolean => s.faction === FREE && settlementOf(o, s.liege)?.faction !== FREE;
const standsAlone = (o: Overworld, s: Settlement): boolean => s.freeUntil !== undefined && s.freeUntil > o.day; // (it broke away to stand alone, and means it)

/** A kingdom marches into a free place within reach of one of its own that dwarfs it. Once a summer, with a chance, for each kingdom. */
function claims(o: Overworld, rng: Rng): void {
  const C = RULES.realms.claim;
  for (const k of kingdomsOf(o)) {
    if (!rng.chance(C.chance)) continue;
    const able = holdingsOf(o, k).filter((s) => s.people >= 60 && s.hall && s.hungry === 0).sort((x, y) => y.people - x.people || x.id - y.id);
    for (const a of able) {
      const d = withinReach(o, a, RULES.war.reach, (n) => n.faction === FREE && !standsAlone(o, n) && !n.claim && a.people >= n.people * C.times).sort((x, y) => y.people - x.people || x.id - y.id)[0];
      if (!d) continue;
      const times = Math.round((a.people / Math.max(1, d.people)) * 10) / 10;
      // (the party's own settlement is not marched into at once: the claim waits a season for its steward's answer. The owner, archive N130)
      if (d.steward) { claimOn(o, d, a, k, times); break; }
      join(o, d, k, a.id, RULES.loyalty.taken);
      delete d.lost;
      note(o, 'annexed', S(a), S(d), d.node, k, { k: 'claim', m: times });
      break;
    }
  }
}

/** A free town, or a free place that others follow, proclaims itself a kingdom. */
function proclaim(o: Overworld, rng: Rng): void {
  const P = RULES.realms.proclaim;
  for (const s of holdingsOf(o, FREE).sort((x, y) => x.id - y.id)) {
    if (kingdomsOf(o).length >= RULES.realms.most) return;
    if (s.faction !== FREE || !ownMaster(o, s)) continue; // (it may have joined a kingdom proclaimed a moment ago)
    if (s.steward) continue; // (the party's settlement cannot crown itself in Phase 2: the plan's pick)
    const followers = o.settlements.filter((v) => v.faction === FREE && v.liege === s.id);
    const led = s.people + followers.reduce((n, v) => n + v.people, 0);
    if (!(s.tier >= P.tier || followers.length >= P.followers || led >= P.people)) continue;
    if (!rng.chance(P.chance)) continue;
    const roads = roadsFrom(o, s.node);
    const near = holdingsOf(o, FREE).filter((x) => x !== s && !x.steward && ownMaster(o, x) && roads[x.node] <= P.roads && x.people < s.people && !standsAlone(o, x)); // (the party's settlement follows nobody unasked)
    if (!followers.length && !near.length) continue; // (one place alone is no kingdom)
    const id = newKingdom(o, s);
    join(o, s, id, null, 1);
    delete s.freeUntil; delete s.lost;
    for (const x of near) { join(o, x, id, s.id, RULES.loyalty.start); delete x.lost; }
    const mine = holdingsOf(o, id);
    note(o, 'proclaimed', S(s), F(id), s.node, mine.length, { k: 'risen', n: Math.round(mine.reduce((n, v) => n + v.people, 0)), m: s.tier });
  }
}

/** How many years it is since anything changed the map (`isShift`, src/sim/overworld.ts). */
export const stillYears = (o: Overworld): number => Math.max(0, Math.floor((o.day - (o.shift ?? 0)) / YEAR_DAYS));
/** How much likelier a rare shock is for the quiet: 1 while the world moves, and far more for every stretch of years in which nothing changed the map. */
export function calmOf(o: Overworld): number {
  const quiet = 1 + Math.floor(stillYears(o) / RULES.omens.calmYears);
  return Math.min(RULES.omens.calmMost, quiet * quiet);
}

/**
 * A succession crisis: a large kingdom splits in two. Once a year, in spring. WHERE THE LAND ALREADY HAS AS MANY
 * CROWNS AS IT BEARS (RULES.realms.most), the pretender raises none: his side BREAKS AWAY and stands free behind
 * him (Phase 3: a kingdom of nineteen places stood a century beside three crowns of one town each, which no rule
 * could split while they stood: the long run's line "no place changes hands"). It comes only out of a long quiet
 * (`crisis.quiet` years in which nothing changed the map). He may proclaim a kingdom like any free town once a crown
 * has fallen.
 */
function crisis(o: Overworld, rng: Rng): void {
  const X = RULES.realms.crisis, still = stillYears(o), calm = calmOf(o);
  for (const k of kingdomsOf(o)) {
    const full = kingdomsOf(o).length >= RULES.realms.most;
    if (full && still < X.quiet) return; // (while the map still changes, four crowns are left to their wars)
    const hold = holdingsOf(o, k), cap = settlementOf(o, o.factions[k].capital);
    if (!cap || hold.length < X.holdings) continue;
    if (!rng.chance(Math.min(1, X.chance * (hold.length / X.holdings) * calm * (kingdomsOf(o).length === 1 ? X.alone : 1)))) continue;
    const fromCap = roadsFrom(o, cap.node);
    // the pretender: the strongest place far from the capital THAT ANOTHER WOULD FOLLOW (each half keeps two places or
    // more). The strongest alone was asked until Phase 3: where nobody lay nearer to it than to the capital, an empire
    // that held everything could never split, whatever its size (world 23757 stood so for four centuries)
    let pretender: Settlement | undefined, side: Settlement[] = [];
    for (const s of hold.filter((x) => x !== cap && x.tier >= 2 && fromCap[x.node] >= X.roads).sort((x, y) => y.people - x.people || x.id - y.id)) {
      const fromHim = roadsFrom(o, s.node), his = hold.filter((x) => x !== cap && (x === s || fromHim[x.node] < fromCap[x.node]));
      if (his.length >= 2 && hold.length - his.length >= 2) { pretender = s; side = his; break; }
    }
    if (!pretender) continue;
    if (full) {
      const lords = side.map((s) => settlementOf(o, s.liege));
      side.forEach((s, i) => {
        s.faction = FREE; s.loyalty = RULES.loyalty.start;
        s.liege = s === pretender ? null : lords[i] && side.includes(lords[i]!) ? lords[i]!.id : pretender.id;
      });
      pretender.loyalty = 1;
      pretender.freeUntil = Math.floor(o.day) + rng.int(RULES.free.years[0], RULES.free.years[1]) * YEAR_DAYS; // (it means it: it swears itself to nobody for some years)
      note(o, 'broke', S(pretender), F(k), pretender.node, side.length, { k: 'crisis', n: hold.length, m: fromCap[pretender.node], ...(still >= RULES.omens.calmYears ? { y: still } : {}) });
      continue;
    }
    const id = newKingdom(o, pretender);
    for (const s of side) {
      const liege = settlementOf(o, s.liege);
      s.faction = id; s.loyalty = RULES.loyalty.start;
      s.liege = s === pretender ? null : liege && side.includes(liege) ? liege.id : pretender.id;
      if (s.lost?.from === k) delete s.lost;
    }
    pretender.loyalty = 1;
    // the two halves begin as rivals: what split them is the first of what stands between them
    const T = RULES.tension.split;
    o.feuds.push({ a: Math.min(k, id), b: Math.max(k, id), tension: T, grudge: { split: T }, warSince: null, wars: 0 });
    note(o, 'proclaimed', S(pretender), F(id), pretender.node, side.length, { k: 'crisis', x: k, n: hold.length, m: fromCap[pretender.node], ...(still >= RULES.omens.calmYears ? { y: still } : {}) });
  }
}

/** The season's step: claims in summer, a crisis in spring, a proclamation in any season. */
export function realms(o: Overworld, rng: Rng, season: number, host?: SendHost): void {
  answerClaims(o, rng, host); // (a claim on the party's settlement that has waited its season: its steward answers. src/sim/founding.ts)
  if (season === RULES.war.campaign) claims(o, rng);
  proclaim(o, rng);
  if (season === 0) crisis(o, rng);
}
